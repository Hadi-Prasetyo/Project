import { formatPrice } from '../config/hubConfig.js';

export function buildWhatsAppMessage(order, config) {
  const tierLabel = order.tier === 'template' ? 'Template / Katalog' : 'Custom / Penuh';
  const planLines = (order.planSteps || []).map((step, idx) => `${idx + 1}. ${step}`);
  const modeLabel = order.executionMode === 'gemini' ? 'GEMINI AI LIVE' : 'SKILL RUNNER TERSTRUKTUR';

  return [
    `*ORDER BARU: ${config.agencyName}*`,
    `Brand: ${config.brandName}`,
    '----------------------------',
    `- Agen: ${order.agentName}`,
    `- Divisi: ${order.role}`,
    `- Pilihan Paket: ${tierLabel}`,
    `- Estimasi Harga: ${formatPrice(order.price, config.currency)}`,
    `- Estimasi Selesai: ${order.delivery}`,
    `- Status Validasi: LOLOS GUARDRAIL & ANTISLOP (${modeLabel})`,
    '----------------------------',
    '*Isi Brief:*',
    order.brief,
    ...(order.aiSummary ? ['----------------------------', '*Ringkasan Agen:*', order.aiSummary] : []),
    ...(planLines.length ? ['----------------------------', '*Rencana Skill Agen:*', ...planLines] : [])
  ].join('\n');
}

export function openWhatsAppOrder(order, config) {
  const msg = buildWhatsAppMessage(order, config);
  const cleanWa = String(config.whatsappNumber || '').replace(/[^0-9]/g, '');
  const url = `https://wa.me/${cleanWa}?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
