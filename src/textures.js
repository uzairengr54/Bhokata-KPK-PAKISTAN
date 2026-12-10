import * as THREE from 'three';
import { mulberry32 } from './util.js';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, { repeat = false, aniso = 8, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function speckle(ctx, w, h, n, rnd, alpha = 0.05) {
  for (let i = 0; i < n; i++) {
    const v = rnd() < 0.5 ? 0 : 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${rnd() * alpha})`;
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
  }
}

/** 2x2 atlas of facade cells: 0 arched window, 1 shutters, 2 plain wall, 3 shop front */
export function makeFacadeAtlas() {
  const S = 1024, C = S / 2;
  const c = canvas(S, S), ctx = c.getContext('2d');
  const rnd = mulberry32(99);
  const cell = (cx, cy, draw) => {
    ctx.save(); ctx.translate(cx * C, cy * C); ctx.beginPath(); ctx.rect(0, 0, C, C); ctx.clip();
    // plaster base
    ctx.fillStyle = '#ece5d8'; ctx.fillRect(0, 0, C, C);
    for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(120,100,80,${rnd() * 0.07})`; ctx.fillRect(rnd() * C, rnd() * C, 30 + rnd() * 120, 20 + rnd() * 90); }
    draw();
    // grime streaks from top
    const g = ctx.createLinearGradient(0, 0, 0, C);
    g.addColorStop(0, 'rgba(60,45,35,0.30)'); g.addColorStop(0.12, 'rgba(60,45,35,0.0)'); g.addColorStop(1, 'rgba(60,45,35,0.10)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, C, C);
    for (let i = 0; i < 14; i++) { ctx.fillStyle = `rgba(50,40,30,${0.04 + rnd() * 0.06})`; ctx.fillRect(rnd() * C, 0, 3 + rnd() * 8, 60 + rnd() * 240); }
    speckle(ctx, C, C, 900, rnd, 0.10);
    // floor slab / cornice band at the top
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, C, 14);
    ctx.fillStyle = 'rgba(40,30,20,0.45)'; ctx.fillRect(0, 14, C, 5);
    ctx.restore();
  };
  // 0 arched window
  cell(0, 0, () => {
    const x = C * 0.31, y = C * 0.27, w = C * 0.38, h = C * 0.52;
    ctx.fillStyle = '#6b4a2b'; ctx.beginPath(); ctx.moveTo(x - 10, y + h + 8); ctx.lineTo(x - 10, y + 50); ctx.arc(x + w / 2, y + 50, w / 2 + 10, Math.PI, 0); ctx.lineTo(x + w + 10, y + h + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1f2b3a'; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + 50); ctx.arc(x + w / 2, y + 50, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(160,200,230,0.25)'; ctx.fillRect(x + 8, y + 40, w * 0.4, h * 0.4);
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x + w / 2 - 3, y, 6, h); ctx.fillRect(x, y + h * 0.55, w, 6);
    ctx.fillStyle = '#c9bfae'; ctx.fillRect(x - 18, y + h + 8, w + 36, 12);
  });
  // 1 shutters (green)
  cell(1, 0, () => {
    const x = C * 0.24, y = C * 0.2, w = C * 0.52, h = C * 0.58;
    ctx.fillStyle = '#2d3b2f'; ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
    const col = rnd() < 0.5 ? '#2f7d5a' : '#3a6fb0';
    for (let k = 0; k < 2; k++) {
      const sx = x + k * w / 2;
      ctx.fillStyle = col; ctx.fillRect(sx + 2, y, w / 2 - 4, h);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (let yy = y + 8; yy < y + h; yy += 14) ctx.fillRect(sx + 6, yy, w / 2 - 12, 3);
    }
    ctx.fillStyle = '#c9bfae'; ctx.fillRect(x - 16, y + h + 8, w + 32, 12);
  });
  // 2 plain wall w/ small vent + wires
  cell(0, 1, () => {
    ctx.fillStyle = '#4b3b30'; ctx.fillRect(C * 0.6, C * 0.35, 40, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i < 4; i++) ctx.fillRect(C * 0.6 + 4, C * 0.35 + 4 + i * 5, 32, 2);
    ctx.strokeStyle = 'rgba(20,20,20,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, C * 0.55); ctx.quadraticCurveTo(C / 2, C * 0.62, C, C * 0.5); ctx.stroke();
    ctx.fillStyle = 'rgba(200,60,50,0.18)'; ctx.fillRect(C * 0.1, C * 0.55, C * 0.35, C * 0.2);
  });
  // 3 shop front
  cell(1, 1, () => {
    const signCols = ['#d63b3b', '#2b8f5b', '#f0b429', '#2c6fd6', '#ffffff', '#c04aa5'];
    ctx.fillStyle = signCols[Math.floor(rnd() * signCols.length)];
    ctx.fillRect(C * 0.06, C * 0.12, C * 0.88, C * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 6; i++) ctx.fillRect(C * 0.12 + i * 58, C * 0.2, 36, 8);
    ctx.fillStyle = '#7d8189'; ctx.fillRect(C * 0.08, C * 0.38, C * 0.84, C * 0.58);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = C * 0.4; y < C * 0.95; y += 9) ctx.fillRect(C * 0.08, y, C * 0.84, 2);
    ctx.fillStyle = '#1c1c20'; ctx.fillRect(C * 0.55, C * 0.42, C * 0.3, C * 0.5);
    ctx.fillStyle = 'rgba(255,200,120,0.6)'; ctx.fillRect(C * 0.58, C * 0.47, C * 0.24, C * 0.15);
  });
  return tex(c, { aniso: 8 });
}

export function makeBrickTexture(base = '#a8553f', mortar = '#d9cdb8', rows = 16) {
  const w = 512, h = 512, c = canvas(w, h), ctx = c.getContext('2d'), rnd = mulberry32(5);
  ctx.fillStyle = mortar; ctx.fillRect(0, 0, w, h);
  const bh = h / rows, bw = bh * 2.4;
  const col = new THREE.Color(base);
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * bw / 2;
    for (let x = -bw; x < w + bw; x += bw) {
      const k = 0.82 + rnd() * 0.3;
      ctx.fillStyle = `rgb(${Math.min(255, col.r * 255 * k) | 0},${Math.min(255, col.g * 255 * k) | 0},${Math.min(255, col.b * 255 * k) | 0})`;
      ctx.fillRect(x + off + 1.5, r * bh + 1.5, bw - 3, bh - 3);
    }
  }
  speckle(ctx, w, h, 1400, rnd, 0.12);
  return tex(c, { repeat: true });
}

export function makePlasterTexture(base = '#f3eee2') {
  const w = 256, h = 256, c = canvas(w, h), ctx = c.getContext('2d'), rnd = mulberry32(8);
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) { ctx.fillStyle = `rgba(120,100,70,${rnd() * 0.06})`; ctx.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 80, 10 + rnd() * 60); }
  speckle(ctx, w, h, 900, rnd, 0.1);
  return tex(c, { repeat: true });
}

export function makeStripeTexture(a = '#a63d2f', b = '#efe6d3') {
  const w = 64, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
  for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 2 ? b : a; ctx.fillRect(0, i * 16, w, 16); }
  speckle(ctx, w, h, 200, mulberry32(3), 0.15);
  return tex(c, { repeat: true });
}

export function makePakistanFlagTexture() {
  const w = 360, h = 240, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#01411C'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w / 4, h);
  const cx = 210, cy = 120;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 66, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#01411C'; ctx.beginPath(); ctx.arc(cx + 18, cy - 8, 56, 0, Math.PI * 2); ctx.fill();
  // star
  ctx.fillStyle = '#fff'; ctx.save(); ctx.translate(cx + 48, cy - 34); ctx.rotate(0.35); ctx.beginPath();
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); const b = a + Math.PI / 5; ctx.lineTo(Math.cos(b) * 10, Math.sin(b) * 10); }
  ctx.closePath(); ctx.fill(); ctx.restore();
  // cloth weave
  const rnd = mulberry32(12); speckle(ctx, w, h, 600, rnd, 0.08);
  return tex(c);
}

export function makeClockTexture() {
  const s = 256, c = canvas(s, s), ctx = c.getContext('2d');
  const t = tex(c);
  t.userData = { draw(date = new Date()) {
    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = '#c9a24a'; ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2, 0, 7); ctx.fill();
    ctx.fillStyle = '#f7f1df'; ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2 - 12, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.font = 'bold 26px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const rom = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 - Math.PI / 2; ctx.fillText(rom[i], s / 2 + Math.cos(a) * 88, s / 2 + Math.sin(a) * 88); }
    const hh = (date.getHours() % 12) + date.getMinutes() / 60, mm = date.getMinutes() + date.getSeconds() / 60;
    const hand = (ang, len, wd) => { ctx.strokeStyle = '#111'; ctx.lineWidth = wd; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s / 2, s / 2); ctx.lineTo(s / 2 + Math.cos(ang) * len, s / 2 + Math.sin(ang) * len); ctx.stroke(); };
    hand(hh * Math.PI / 6 - Math.PI / 2, 56, 8); hand(mm * Math.PI / 30 - Math.PI / 2, 82, 5);
    t.needsUpdate = true;
  } };
  t.userData.draw();
  return t;
}

export function makeKiteTexture(style, colA, colB, colC) {
  const w = 256, h = 372, c = canvas(w, h), ctx = c.getContext('2d');
  // geometry mapping: uv = (x/2.2+0.5, y/3.2+0.5); canvas y flipped
  const P = (x, y) => [(x / 2.2 + 0.5) * w, (1 - (y / 3.2 + 0.5)) * h];
  const T = P(0, 1.6), R = P(1.1, 0.35), B = P(0, -1.6), L = P(-1.1, 0.35), Cn = P(0, 0.35);
  const tri = (a, b, d, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...d); ctx.closePath(); ctx.fill(); };
  ctx.fillStyle = colA; ctx.fillRect(0, 0, w, h);
  if (style === 'halves') { tri(T, L, B, colA); tri(T, R, B, colB); }
  else if (style === 'quarters') { tri(T, L, Cn, colA); tri(L, B, Cn, colB); tri(T, Cn, R, colB); tri(Cn, B, R, colA); }
  else if (style === 'stripes') { tri(T, L, B, colA); tri(T, R, B, colA); ctx.fillStyle = colB; ctx.fillRect(0, h * 0.38, w, h * 0.09); ctx.fillStyle = colC; ctx.fillRect(0, h * 0.55, w, h * 0.06); }
  else if (style === 'pak') { tri(T, L, B, '#ffffff'); tri(T, R, B, '#01411C'); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(w * 0.66, h * 0.45, 30, 0, 7); ctx.fill(); ctx.fillStyle = '#01411C'; ctx.beginPath(); ctx.arc(w * 0.7, h * 0.43, 25, 0, 7); ctx.fill(); }
  else { tri(T, L, Cn, colA); tri(L, B, Cn, colC); tri(T, Cn, R, colC); tri(Cn, B, R, colB); ctx.fillStyle = colB; ctx.beginPath(); ctx.arc(Cn[0], Cn[1], 26, 0, 7); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(...T); ctx.lineTo(...R); ctx.lineTo(...B); ctx.lineTo(...L); ctx.closePath(); ctx.stroke();
  speckle(ctx, w, h, 300, mulberry32(7), 0.12);
  const t = tex(c, { aniso: 4 });
  return t;
}

export function makeCloudTexture() {
  const s = 256, c = canvas(s, s), ctx = c.getContext('2d'), rnd = mulberry32(21);
  for (let i = 0; i < 40; i++) {
    const x = s * (0.2 + rnd() * 0.6), y = s * (0.35 + rnd() * 0.3), r = 24 + rnd() * 50;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  }
  return tex(c, { aniso: 1 });
}
