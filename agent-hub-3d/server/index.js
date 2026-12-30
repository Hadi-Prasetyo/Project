import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_HUB_CONFIG, getAgentMap } from '../src/config/hubConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

// Load local .env file without overriding existing process.env variables.
function loadLocalEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadLocalEnv();

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-helium';
const AGENT_MAP = getAgentMap(DEFAULT_HUB_CONFIG.agents);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    allowed: {
      type: 'boolean',
      description: 'true jika brief sesuai domain agen; false jika melanggar guardrail.'
    },
    suggestedAgentId: {
      type: 'string',
      description: 'ID agen yang paling tepat jika allowed=false (lead, tech, creative, atau admin).'
    },
    title: {
      type: 'string',
      description: 'Judul singkat rencana kerja dalam bahasa Indonesia tanpa em dash.'
    },
    summary: {
      type: 'string',
      description: 'Ringkasan 1-2 kalimat konkret dan spesifik dalam bahasa Indonesia tanpa buzzword atau em dash.'
    },
    steps: {
      type: 'array',
      items: { type: 'string' },
      description: '3 sampai 4 langkah eksekusi konkret sesuai skill agen dan aturan Antislop.'
    },
    deliverables: {
      type: 'array',
      items: { type: 'string' },
      description: '2 sampai 3 output nyata yang akan diserahkan.'
    }
  },
  required: ['allowed', 'title', 'summary', 'steps', 'deliverables']
};

// Enforce Antislop R-02 on model output in case the LLM emits an em dash.
function stripEmDashes(value) {
  if (typeof value === 'string') return value.replace(/\s*—\s*/g, ', ').trim();
  if (Array.isArray(value)) return value.map(stripEmDashes);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = stripEmDashes(v);
    return out;
  }
  return value;
}

// Cache server API key validation so /api/health never falsely advertises Gemini Live when auth fails.
let cachedProbe = { checkedAt: 0, apiReady: false, reason: 'Belum diverifikasi' };

function resolveRequestApiKey(req) {
  const headerKey = String(req.headers['x-gemini-api-key'] || '').trim();
  if (headerKey) return { apiKey: headerKey, source: 'session' };
  const envKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (envKey && envKey !== 'your_gemini_api_key_here') return { apiKey: envKey, source: 'server' };
  return { apiKey: '', source: 'none' };
}

async function probeGeminiReadiness(req) {
  const { apiKey, source } = resolveRequestApiKey(req);
  if (!apiKey) {
    return { hasApiKey: false, apiReady: false, source: 'none', reason: 'Masukkan Gemini API Key di Mode Reseller atau konfigurasi server.' };
  }

  const now = Date.now();
  if (source === 'server' && now - cachedProbe.checkedAt < 60000) {
    return { hasApiKey: true, apiReady: cachedProbe.apiReady, source, reason: cachedProbe.reason };
  }

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(apiKey)}`);
    const ok = res.ok;
    const reason = ok ? 'Siap' : 'GEMINI_API_KEY tidak valid atau ditolak server.';
    if (source === 'server') {
      cachedProbe = { checkedAt: now, apiReady: ok, reason };
    }
    return { hasApiKey: true, apiReady: ok, source, reason };
  } catch {
    const reason = 'Endpoint Gemini API tidak terjangkau.';
    if (source === 'server') {
      cachedProbe = { checkedAt: now, apiReady: false, reason };
    }
    return { hasApiKey: true, apiReady: false, source, reason };
  }
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 32768) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf-8');
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleAgentRun(req, res) {
  const { apiKey } = resolveRequestApiKey(req);
  if (!apiKey) {
    return sendJson(res, 503, { error: 'GEMINI_API_KEY belum tersedia di server maupun sesi.' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const code = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
    return sendJson(res, code, { error: 'Format payload JSON tidak valid.' });
  }

  const agentId = String(body.agentId || '').trim();
  const brief = String(body.brief || '').trim();
  const tier = body.tier === 'custom' ? 'custom' : 'template';
  const brandName = String(body.brandName || DEFAULT_HUB_CONFIG.brandName).slice(0, 80);
  const agencyName = String(body.agencyName || DEFAULT_HUB_CONFIG.agencyName).slice(0, 80);

  const agent = AGENT_MAP[agentId];
  if (!agent) {
    return sendJson(res, 400, { error: 'ID agen tidak dikenal.' });
  }
  if (!brief || brief.length > 2000) {
    return sendJson(res, 400, { error: 'Brief harus diisi (maksimal 2000 karakter).' });
  }

  const skillsContext = agent.skillsPack
    .map((s) => `- ${s.title} (${s.id}): ${s.focus} Output: ${s.deliverable}`)
    .join('\n');
  const antislopContext = agent.antislopRules.map((r) => `- ${r}`).join('\n');

  const systemInstruction = [
    agent.systemPrompt,
    '',
    `Identitas Agensi: ${agencyName} (Brand: ${brandName}).`,
    `Batasan Guardrail Ketat: ${agent.guardrails}`,
    'Skill Tertanam:',
    skillsContext,
    'Aturan Antislop Wajib:',
    antislopContext,
    '- Jawab hanya dalam bahasa Indonesia yang ringkas, spesifik, dan lugas.',
    '- Dilarang keras memakai karakter em dash, emoji dekoratif, buzzword kosong, atau angka statistik fiktif.'
  ].join('\n');

  const userPrompt = [
    `Paket dipilih: ${tier === 'template' ? 'Template / Katalog' : 'Custom / Penuh'} (${agent.pricing.deliveryEstimate}).`,
    `Brief klien: ${brief}`,
    'Evaluasi apakah brief sesuai domain agen ini. Jika sesuai, susun rencana eksekusi konkret berdasarkan skill tertanam.'
  ].join('\n');

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: userPrompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RESPONSE_SCHEMA
      }
    });

    const rawText = interaction.output_text || '';
    const parsed = stripEmDashes(JSON.parse(rawText));

    return sendJson(res, 200, {
      agentId: agent.id,
      model: GEMINI_MODEL,
      allowed: parsed.allowed !== false,
      suggestedAgentId: parsed.suggestedAgentId || 'lead',
      title: parsed.title || `Rencana Eksekusi (${agent.shortName})`,
      summary: parsed.summary || '',
      steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 4) : [],
      deliverables: Array.isArray(parsed.deliverables) ? parsed.deliverables.slice(0, 4) : []
    });
  } catch (err) {
    console.error('Gemini API error:', err?.message || err);
    cachedProbe = { checkedAt: Date.now(), apiReady: false, reason: 'Koneksi Gemini API gagal.' };
    return sendJson(res, 502, {
      error: 'Gagal memperoleh respons dari Gemini API.'
    });
  }
}

function serveStaticDist(req, res) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Frontend belum di-build. Jalankan npm run build terlebih dahulu.');
    return;
  }

  const urlPath = (req.url || '/').split('?')[0];
  const safePath = path.normalize(urlPath === '/' ? '/index.html' : urlPath).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = path.join(DIST_DIR, safePath);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (urlPath === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Aset frontend tidak ditemukan.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const isHashedAsset = filePath.startsWith(path.join(DIST_DIR, 'assets'));
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache'
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  stream.on('error', (err) => {
    console.error('Static read error:', err?.message || err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Gagal membaca file statis.');
  });
  stream.pipe(res);
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && urlPath === '/api/health') {
    const probe = await probeGeminiReadiness(req);
    return sendJson(res, 200, {
      ok: true,
      hasApiKey: probe.hasApiKey,
      apiReady: probe.apiReady,
      source: probe.source,
      reason: probe.reason,
      model: GEMINI_MODEL
    });
  }

  if (req.method === 'POST' && urlPath === '/api/agent-run') {
    return handleAgentRun(req, res);
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    return serveStaticDist(req, res);
  }

  return sendJson(res, 405, { error: 'Method tidak didukung.' });
});

server.listen(PORT, HOST, () => {
  console.log(`AGENT HUB 3D server berjalan di http://${HOST}:${PORT} (model: ${GEMINI_MODEL})`);
});
