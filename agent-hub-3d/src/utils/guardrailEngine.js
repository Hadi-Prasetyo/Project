import { getAgentMap } from '../config/hubConfig.js';

export function detectBestAgent(text, agents) {
  const lower = text.toLowerCase();
  let bestId = null;
  let bestScore = 0;

  agents.forEach((profile) => {
    let score = 0;
    profile.keywords.forEach((kw) => {
      if (lower.includes(kw)) score += 1;
    });
    if (score > bestScore) {
      bestScore = score;
      bestId = profile.id;
    }
  });

  return { agentId: bestId, score: bestScore };
}

export function evaluateGuardrail(selectedAgent, text, agents) {
  const agentMap = getAgentMap(agents);
  const detected = detectBestAgent(text, agents);

  if (selectedAgent === 'auto') {
    const targetId = detected.agentId || 'lead';
    return {
      allowed: true,
      mode: 'auto',
      agent: agentMap[targetId],
      suggestedAgent: null
    };
  }

  const chosen = agentMap[selectedAgent] || agentMap.lead;
  const matchesChosen = chosen.keywords.some((kw) => text.toLowerCase().includes(kw));

  if (matchesChosen || (!detected.agentId && selectedAgent === 'lead')) {
    return {
      allowed: true,
      mode: 'manual',
      agent: chosen,
      suggestedAgent: null
    };
  }

  return {
    allowed: false,
    mode: 'blocked',
    agent: chosen,
    suggestedAgent: agentMap[detected.agentId || 'lead']
  };
}

export function buildLocalSkillPlan(profile, briefText, tier) {
  const lower = briefText.toLowerCase();
  const tierLabel = tier === 'template' ? 'Template / Katalog' : 'Custom / Penuh';

  if (profile.id === 'lead') {
    return {
      title: 'Rencana Intake & Triase (Clary)',
      summary: `Brief masuk dalam jalur intake ${tierLabel} dengan estimasi ${profile.pricing.deliveryEstimate}.`,
      steps: [
        `Skill aktif: Brief Intake & Triase, Estimasi Paket (${tierLabel}, ${profile.pricing.deliveryEstimate}).`,
        'Klarifikasi wajib sebelum produksi: target audiens, referensi visual, dan tenggat serah terima.',
        'Pemeriksaan Antislop: format proposal dan pesan WhatsApp tanpa buzzword atau angka fiktif.'
      ],
      deliverables: ['Ringkasan brief terstruktur', 'Rincian estimasi paket', 'Format handover WhatsApp']
    };
  }

  if (profile.id === 'tech') {
    const stackTags = ['react', 'vite', 'tailwind', 'supabase', 'api', 'sql', 'security', 'deploy']
      .filter((tag) => lower.includes(tag));
    const stackNote = stackTags.length > 0 ? stackTags.join(', ').toUpperCase() : 'Web Stack sesuai spesifikasi brief';
    return {
      title: 'Rencana Eksekusi Engineering (DEV-CORE)',
      summary: `Task teknis tervalidasi pada stack ${stackNote} sesuai batas spesifikasi brief.`,
      steps: [
        `Cakupan teknis terdeteksi: ${stackNote}.`,
        'Langkah RCA: reproduksi bug atau kontrak API, isolasi penyebab utama, lalu uji regresi di browser.',
        'Gate keamanan & Antislop Code: sanitasi input, zero dead controls, dan komentar kode ringkas.'
      ],
      deliverables: ['Laporan RCA teknis', 'Patch kode teruji', 'Checklist keamanan & regresi']
    };
  }

  if (profile.id === 'creative') {
    const formatNote =
      lower.includes('9:16') || lower.includes('video') || lower.includes('reels') || lower.includes('tiktok')
        ? 'Video vertikal 9:16 (Hook 0-3 detik, inti 4-20 detik, CTA spesifik)'
        : 'Aset visual dan copywriting terarah sesuai DESIGN.md';
    return {
      title: 'Blueprint Produksi Kreatif (Clarytha)',
      summary: `Konsep konten disusun untuk ${formatNote} dengan filter Antislop Copywriting.`,
      steps: [
        `Format keluaran: ${formatNote}.`,
        'Filter Antislop Copywriting: bebas em dash, bebas klise pembuka, dan CTA berbasis aksi nyata.',
        'Konsistensi visual: palet warna dan tipografi dikunci pada identitas brand tanpa testimoni karangan.'
      ],
      deliverables: ['Hook 3 detik', 'Naskah/storyboard 9:16', 'Variasi caption & CTA spesifik']
    };
  }

  return {
    title: 'Checklist Audit & QC Handover (Clare)',
    summary: 'Audit kualitas dan metrik disiapkan berdasarkan data aktual serta standar WCAG AA.',
    steps: [
      'Verifikasi data sumber: hanya metrik aktual yang masuk laporan; celah data ditandai [DATA AKTUAL DIBUTUHKAN].',
      'Audit Antislop Human & Mobile: kontras WCAG AA minimal 4.5:1, navigasi Tab/Escape, dan target sentuh 44px.',
      'Serah terima SOP: daftar periksa kelengkapan deliverable dan validasi kepatuhan ruang lingkup brief.'
    ],
    deliverables: ['Checklist aksesibilitas & mobile', 'Template audit KPI aktual', 'Dokumen QC handover']
  };
}

export async function executeAgentViaGemini({ agentId, brief, tier, config, sessionApiKey }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (sessionApiKey) headers['X-Gemini-Api-Key'] = sessionApiKey;
    const response = await fetch('/api/agent-run', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        agentId,
        brief,
        tier,
        brandName: config.brandName,
        agencyName: config.agencyName
      }),
      signal: controller.signal
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      return { ok: false, error: data?.error || `HTTP ${response.status}` };
    }
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err?.name === 'AbortError' ? 'Permintaan ke Gemini API melewati batas waktu.' : 'Backend Gemini API tidak aktif.'
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function checkGeminiBackendHealth(sessionApiKey = '') {
  try {
    const headers = {};
    if (sessionApiKey) headers['X-Gemini-Api-Key'] = sessionApiKey;
    const res = await fetch('/api/health', { headers });
    if (!res.ok) return { online: false, hasApiKey: false, apiReady: false, reason: '', model: null };
    const data = await res.json();
    return {
      online: true,
      hasApiKey: Boolean(data.hasApiKey),
      apiReady: Boolean(data.apiReady),
      reason: data.reason || '',
      model: data.model || null
    };
  } catch {
    return { online: false, hasApiKey: false, apiReady: false, reason: '', model: null };
  }
}
