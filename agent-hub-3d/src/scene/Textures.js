import * as THREE from 'three';

export function createWoodFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#c49d72';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  const tones = ['#c49d72', '#b98f64', '#cba57b', '#b2875b', '#c7a076'];
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      ctx.fillStyle = tones[(row * 3 + col + 4) % tones.length];
      ctx.fillRect(x, y, 254, plankH - 2);
      ctx.strokeStyle = 'rgba(120, 82, 45, 0.12)';
      ctx.lineWidth = 1.2;
      for (let g = 0; g < 5; g++) {
        ctx.beginPath();
        ctx.moveTo(x, y + 8 + g * 11);
        ctx.bezierCurveTo(x + 80, y + 6 + g * 11, x + 170, y + 12 + g * 11, x + 254, y + 8 + g * 11);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(92, 64, 38, 0.22)';
    ctx.fillRect(0, y + plankH - 2, 512, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

export function createNeonTextTexture(text) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 640, 320);

  const lines = String(text || 'AGENT\nHUB').split('\n');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 96px "Space Grotesk", sans-serif';

  const lineHeight = 104;
  const startY = 160 - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, idx) => {
    const y = startY + idx * lineHeight;
    ctx.shadowColor = '#0284c7';
    ctx.shadowBlur = 24;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0369a1';
    ctx.strokeText(line, 320, y);

    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(line, 320, y);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f0f9ff';
    ctx.fillText(line, 320, y);
  });

  return new THREE.CanvasTexture(c);
}

export function createChatMonitorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 300);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 120, 300);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(14, 18, 92, 12);

  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === 0 ? '#334155' : '#293548';
    ctx.fillRect(10, 48 + i * 48, 100, 38);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(28, 67 + i * 48, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(46, 61 + i * 48, 52, 6);
    ctx.fillRect(46, 71 + i * 48, 36, 4);
  }

  const bubbles = [
    { x: 145, y: 38, w: 220, h: 42, color: '#e2e8f0', text: 'Halo! Butuh bantuan intake brief.' },
    { x: 240, y: 98, w: 245, h: 42, color: '#0369a1', text: 'Siap, sedang kami triase.', light: true },
    { x: 145, y: 158, w: 195, h: 42, color: '#e2e8f0', text: 'Terima kasih responsnya.' },
    { x: 265, y: 218, w: 220, h: 42, color: '#047857', text: 'Brief diteruskan ke tim.', light: true }
  ];
  bubbles.forEach((b) => {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.fillStyle = b.light ? '#ffffff' : '#334155';
    ctx.font = '600 13px sans-serif';
    ctx.fillText(b.text, b.x + 14, b.y + 25);
  });

  return new THREE.CanvasTexture(c);
}

export function createDashboardMonitorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 300);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 36);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('ANALITIK AGENT HUB', 18, 23);

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(18, 52, 300, 125, 10);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(32, 155);
  ctx.lineTo(80, 120);
  ctx.lineTo(130, 132);
  ctx.lineTo(185, 88);
  ctx.lineTo(240, 105);
  ctx.lineTo(300, 68);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(334, 52, 160, 125, 10);
  ctx.fill();
  const colors = ['#38bdf8', '#22d3ee', '#34d399', '#fbbf24', '#fb923c'];
  const heights = [45, 72, 58, 92, 78];
  heights.forEach((h, i) => {
    ctx.fillStyle = colors[i];
    ctx.fillRect(352 + i * 26, 160 - h, 16, h);
  });

  const cards = [
    { label: 'QC GATE', val: 'PASS', col: '#34d399' },
    { label: 'GUARDRAIL', val: 'ON', col: '#38bdf8' },
    { label: 'AGEN', val: '4', col: '#fbbf24' }
  ];
  cards.forEach((cd, i) => {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(18 + i * 162, 194, 150, 86, 10);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(cd.label, 34 + i * 162, 222);
    ctx.fillStyle = cd.col;
    ctx.font = '800 24px sans-serif';
    ctx.fillText(cd.val, 34 + i * 162, 260);
  });

  return new THREE.CanvasTexture(c);
}

export function createSmileCupTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(128, 64, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(116, 56, 4.5, 0, Math.PI * 2);
  ctx.arc(140, 56, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 65, 16, 0.2, Math.PI - 0.2);
  ctx.stroke();
  return new THREE.CanvasTexture(c);
}

export function createCodeMonitorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 300);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 32);
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('agent_hub_core.js · TERMINAL', 16, 20);
  const lines = [
    { col: '#38bdf8', w: 180 },
    { col: '#22d3ee', w: 260 },
    { col: '#34d399', w: 140 },
    { col: '#94a3b8', w: 290 },
    { col: '#fbbf24', w: 210 },
    { col: '#22d3ee', w: 320 },
    { col: '#fb923c', w: 160 },
    { col: '#34d399', w: 250 }
  ];
  lines.forEach((l, i) => {
    ctx.fillStyle = '#334155';
    ctx.font = '12px monospace';
    ctx.fillText(String(i + 1).padStart(2, '0'), 14, 58 + i * 26);
    ctx.fillStyle = l.col;
    ctx.beginPath();
    ctx.roundRect(46, 46 + i * 26, l.w, 12, 4);
    ctx.fill();
  });
  return new THREE.CanvasTexture(c);
}

export function createCreativeMonitorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(0, 0, 512, 300);
  const grad = ctx.createLinearGradient(24, 24, 340, 175);
  grad.addColorStop(0, '#fb923c');
  grad.addColorStop(0.55, '#f59e0b');
  grad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(24, 24, 316, 152, 12);
  ctx.fill();
  ctx.fillStyle = '#292524';
  ctx.beginPath();
  ctx.roundRect(356, 24, 132, 152, 10);
  ctx.fill();
  ctx.fillStyle = '#292524';
  ctx.fillRect(24, 194, 464, 86);
  const trackCols = ['#fb923c', '#38bdf8', '#34d399'];
  trackCols.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(42 + i * 32, 206 + i * 22, 260 + (i % 2) * 80, 16, 5);
    ctx.fill();
  });
  return new THREE.CanvasTexture(c);
}
