// PROTOTYPE - NOT FOR PRODUCTION
// Every figure, vehicle, room and prop, drawn in code: a bright toy model with its roof off.
'use strict';
const HW = 32, HH = 16; // half a tile, in world pixels
const ix = (x, y) => (x - y) * HW, iy = (x, y) => (x + y) * HH;
const TAU = Math.PI * 2;
function rgb(h) { if (h[0] !== '#') return h.match(/\d+/g).map(Number); const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
function sh(h, k) { // lights go warm, shadows go cool
  const c = rgb(h), t = k > 1 ? [255, 250, 232] : [38, 48, 92], a = k > 1 ? Math.min(1, k - 1) : 1 - k;
  return `rgb(${c.map((v, i) => Math.round(v + (t[i] - v) * a)).join(',')})`;
}
function pg(c, fill, p, stroke, lw) {
  c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = lw || 1; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); }
}
function ln(c, col, w, p) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
function rr(c, fill, x, y, w, h, r, stroke, lw) { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1.2; c.stroke(); } }
function el(c, fill, x, y, a, b, stroke, lw) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1.2; c.stroke(); } }
function pt(x, y, z) { return [ix(x, y), iy(x, y) - (z || 0)]; }
function bx(c, x0, y0, x1, y1, z0, z1, col, top) { // an iso block, tiles by tiles by pixels
  pg(c, sh(col, 0.86), [...pt(x0, y1, z0), ...pt(x1, y1, z0), ...pt(x1, y1, z1), ...pt(x0, y1, z1)]);
  pg(c, sh(col, 0.68), [...pt(x1, y0, z0), ...pt(x1, y1, z0), ...pt(x1, y1, z1), ...pt(x1, y0, z1)]);
  pg(c, top || sh(col, 1.18), [...pt(x0, y0, z1), ...pt(x1, y0, z1), ...pt(x1, y1, z1), ...pt(x0, y1, z1)]);
}

// ---- People: feet at 0,0, about 46 px tall, big round heads ---------------------------------
const KINDS = ['atendente', 'perito', 'detetive', 'carcereiro', 'patrulheiro', 'cozinheiro', 'medico', 'delegado', 'ladrao', 'assaltante', 'traficante', 'quadrilha', 'chefao'];
const KIND_LABEL = { atendente: 'Atendente', perito: 'Perito', detetive: 'Detetive', carcereiro: 'Carcereiro', patrulheiro: 'Patrulheiro', cozinheiro: 'Cozinheiro', medico: 'Médico', delegado: 'Chefe', ladrao: 'Ladrão', assaltante: 'Assaltante', traficante: 'Traficante', quadrilha: 'Capanga', chefao: 'O Chefão' };
const TIER_KIND = ['ladrao', 'assaltante', 'traficante', 'quadrilha', 'chefao'];
function figure(c, kind, back, g, look) { // look: a named agent's own colours and one extra piece
  // g: gait in radians, null when standing
  const sit = g === 'sit'; if (sit) g = null; const K = '#27304f', w = g === null ? 0 : Math.sin(g), bob = g === null ? 0 : Math.abs(Math.cos(g)) * 1.8;
  const D = {
    atendente: { leg: '#3c5a93', top: '#7db8f2', skin: '#f2c39c', bw: 8 }, perito: { leg: '#4d6188', top: '#f4f8ff', skin: '#c98d62', bw: 8 },
    detetive: { leg: '#6b5a4a', top: '#c79a5e', skin: '#f0bd92', bw: 8.5 }, carcereiro: { leg: '#2c4274', top: '#3f6cc0', skin: '#8f5f42', bw: 11 },
    patrulheiro: { leg: '#253a6b', top: '#2f5fb8', skin: '#e6b088', bw: 8.5 }, ladrao: { leg: '#5b5470', top: '#ff9a3d', skin: '#f0bd92', bw: 7 },
    assaltante: { leg: '#4c4a63', top: '#f47b2a', skin: '#b97d56', bw: 8 }, traficante: { leg: '#7a4a35', top: '#ffb52e', skin: '#8f5f42', bw: 9 },
    quadrilha: { leg: '#54443f', top: '#e8641f', skin: '#eab48c', bw: 13 }, cozinheiro: { leg: '#6b6f86', top: '#fbfcff', skin: '#e6b088', bw: 9.5 }, medico: { leg: '#2f8f8a', top: '#54c4bb', skin: '#f0bd92', bw: 8 },
    delegado: { leg: '#1d2b52', top: '#22397a', skin: '#e6b088', bw: 9.5 },
    chefao: { leg: '#9c3f16', top: '#d9571a', skin: '#f3c6a2', bw: 13 },
  }[kind], b = D.bw, big = b > 10; Object.assign(D, look);
  el(c, 'rgba(35,45,90,.24)', 0, 0, b + 5, 5);
  if (D.ex === 'cape') pg(c, '#d23c48', [-b - 1, -27, b + 1, -27, b + 6, -3 + (w || 0) * 2, 0, -1, -b - 7, -3], K, 1.4);
  if (sit) for (const s of [-1, 1]) { const x = s * b * 0.45; for (const [col, wd] of [[K, 8], [D.leg, 5.6]]) ln(c, col, wd, [x, -10, x + 6, -8, x + 6.5, -1]); }
  else for (const s of [-1, 1]) { const x = s * b * 0.45, a = s * w; ln(c, K, 8, [x, -11, x + a * 3, -2.5 - Math.max(0, a) * 3]); ln(c, D.leg, 5.6, [x, -11, x + a * 3, -2.5 - Math.max(0, a) * 3]); }
  c.save(); c.translate(0, -bob);
  const th = big ? 21 : 17, ty = -9 - th, arm = s => { const x = s * (b + 1), a = -s * w * 4; ln(c, K, 7, [x, ty + 6, x + s * 1.5 + a * 0.6, ty + 15]); ln(c, D.top, 4.8, [x, ty + 6, x + s * 1.5 + a * 0.6, ty + 14]); el(c, D.skin, x + s * 1.5 + a * 0.6, ty + 15.4, 2.5, 2.5); };
  arm(-1);
  if (kind === 'detetive') pg(c, D.top, [-b, ty + 8, b, ty + 8, b + 4, -4, -b - 4, -4], K, 1.4); // long coat
  const gr = c.createLinearGradient(-b, 0, b, 0); gr.addColorStop(0, sh(D.top, 1.22)); gr.addColorStop(1, sh(D.top, 0.86));
  rr(c, gr, -b, ty, b * 2, th + 1, 6, K, 1.4);
  if (kind === 'perito') { rr(c, sh('#ffffff', 0.94), -b - 1.5, ty + 9, b * 2 + 3, 12, 3, K, 1.2); if (!back) { ln(c, '#7aa7d8', 1.4, [0, ty + 3, 0, ty + 20]); rr(c, '#ffd45e', 2.5, ty + 5, 4, 5, 1); } }
  if (kind === 'ladrao') for (let i = 0; i < 3; i++) ln(c, '#fff0dc', 2, [-b + 2, ty + 4 + i * 5, b - 2, ty + 4 + i * 5]);
  if (kind === 'traficante' && !back) { ln(c, '#fff3a8', 2, [-5, ty + 2, 0, ty + 10, 5, ty + 2]); el(c, '#fff3a8', 0, ty + 11, 2.4, 2.4); }
  if (kind === 'chefao' && !back) { pg(c, '#fff8ea', [-5, ty + 1, 5, ty + 1, 0, ty + 15]); ln(c, '#8f1f2e', 2.8, [0, ty + 3, 0, ty + 12]); }
  if (kind === 'delegado' && !back) { pg(c, '#f4f8ff', [-4.5, ty + 1, 4.5, ty + 1, 0, ty + 13]); ln(c, '#c8453f', 2.6, [0, ty + 3, 0, ty + 11]); for (const x of [-7, 7]) ln(c, '#ffd45e', 2.4, [x - 2, ty + 3, x + 2, ty + 3]); pg(c, '#ffd45e', [4, ty + 7, 8, ty + 7, 6, ty + 12]); }
  if (kind === 'quadrilha') { ln(c, D.skin, 5, [-b, ty + 4, -b - 1, ty + 9]); ln(c, D.skin, 5, [b, ty + 4, b + 1, ty + 9]); if (!back) ln(c, '#a83f0e', 1.6, [-6, ty + 9, 6, ty + 9]); }
  if (['atendente', 'carcereiro', 'patrulheiro'].includes(kind)) { ln(c, '#1c2c55', 2.6, [-b + 1, -11, b - 1, -11]); if (!back) { pg(c, '#ffd45e', [2, ty + 5, 6, ty + 5, 4, ty + 10]); } }
  if (kind === 'patrulheiro') { rr(c, '#1d2b52', -b + 0.6, ty + 3, b * 2 - 1.2, 10, 3); if (!back) rr(c, '#8fd0ff', -5, ty + 6, 6, 2.4, 1); }
  if (kind === 'carcereiro') { ln(c, '#ffd45e', 1.6, [b - 3, -10, b - 1, -5]); el(c, null, b - 1, -3, 2.4, 2.4, '#ffd45e', 1.6); }
  if (kind === 'cozinheiro' && !back) { rr(c, '#e8505b', -b + 2, ty + 1, b * 2 - 4, 4, 2); for (const x of [-3, 3]) el(c, '#8b95ad', x, ty + 9, 1.2, 1.2); }
  if (kind === 'medico' && !back) { ln(c, '#f4f8ff', 1.8, [-4, ty + 1, -3, ty + 8, 3, ty + 9]); rr(c, '#fff', 1, ty + 9, 6, 6, 1); ln(c, '#d23c48', 1.6, [4, ty + 10.4, 4, ty + 13.6]); ln(c, '#d23c48', 1.6, [2.4, ty + 12, 5.6, ty + 12]); }
  arm(1);
  const hy = ty - 7, hr = 9; // head
  const hg = c.createRadialGradient(-3, hy - 3, 1, 0, hy, 11); hg.addColorStop(0, sh(D.skin, 1.25)); hg.addColorStop(1, sh(D.skin, 0.93));
  el(c, hg, 0, hy, hr, hr * 0.96, K, 1.4);
  const eyes = () => { if (back) return; el(c, K, -0.5, hy + 1, 1.2, 1.7); el(c, K, 5, hy + 1, 1.2, 1.7); ln(c, sh(D.skin, 0.7), 1.2, [1, hy + 5, 4, hy + 5]); };
  if (kind === 'atendente') { pg(c, (D.hair || '#6b3f2a'), [-9.5, hy + 1, -8, hy - 8, 0, hy - 11, 8, hy - 8, 9, hy - 2, 2, hy - 5, -5, hy - 3], K, 1.2); el(c, (D.hair || '#6b3f2a'), -9, hy + 3, 4, 6, K, 1.2); if (back) el(c, (D.hair || '#6b3f2a'), 0, hy - 1, 8.6, 8.4); eyes(); if (!back) ln(c, '#2f5fb8', 1.6, [8, hy, 9, hy + 5, 5, hy + 6]); }
  if (kind === 'perito') { pg(c, (D.hair || '#2b2233'), [-9, hy, -9, hy - 7, -3, hy - 11, 6, hy - 10, 9, hy - 4, 3, hy - 5], K, 1); if (back) el(c, (D.hair || '#2b2233'), 0, hy - 2, 8.4, 7.8); eyes(); if (!back) { rr(c, 'rgba(190,235,255,.7)', -3.6, hy - 2, 5.6, 5.4, 2, K, 1.2); rr(c, 'rgba(190,235,255,.7)', 3, hy - 2, 5, 5.4, 2, K, 1.2); } }
  if (kind === 'detetive') { eyes(); if (!back) ln(c, '#6b4a30', 2, [0, hy + 4, 5, hy + 4]); el(c, '#a87a42', 0, hy - 4, 14, 4, K, 1.4); rr(c, '#b88a50', -7.5, hy - 14, 15, 10, 4, K, 1.4); ln(c, '#5a3d24', 2.6, [-7, hy - 6, 7, hy - 6]); }
  if (kind === 'carcereiro') { eyes(); if (!back) ln(c, '#3a2620', 2.6, [-1, hy + 4, 5.5, hy + 4]); pg(c, '#25407c', [-10, hy - 3, -8, hy - 10, 6, hy - 11, 9, hy - 4], K, 1.4); if (!back) pg(c, '#16264d', [1, hy - 4, 13, hy - 2, 4, hy - 1]); }
  if (kind === 'patrulheiro') { eyes(); pg(c, '#1f3f86', [-11, hy - 6, -9, hy - 13, 9, hy - 14, 12, hy - 7, 8, hy - 3.6, -9, hy - 3], K, 1.4); if (!back) { pg(c, '#14264f', [0, hy - 4, 11, hy - 3.4, 4, hy - 1]); pg(c, '#ffd45e', [2, hy - 11, 6, hy - 11, 4, hy - 6.6]); } }
  if (kind === 'ladrao') { eyes(); pg(c, '#c9571a', [-9.5, hy - 2, -8, hy - 9, 0, hy - 12, 8, hy - 9, 9.5, hy - 2.4], K, 1.4); el(c, '#ffd9a8', 0, hy - 13, 3, 3, K, 1); }
  if (kind === 'assaltante') { eyes(); pg(c, '#f7e3c8', [-9, hy + 2, 9, hy + 1.6, 7, hy + 9, 1, hy + 13, -6, hy + 9], K, 1.3); pg(c, '#3a2620', [-9, hy - 1, -10, hy - 8, -5, hy - 13, -2, hy - 9, 1, hy - 15, 4, hy - 9, 8, hy - 12, 9, hy - 3], K, 1.2); }
  if (kind === 'traficante') { eyes(); el(c, '#2b1d1a', 0, hy - 6, 12.5, 9, K, 1.4); if (!back) { rr(c, '#1f1a26', -4.5, hy - 1.4, 12, 4, 1.6); } }
  if (kind === 'quadrilha') { eyes(); if (!back) { ln(c, '#7a4a35', 1.4, [-2, hy - 3, 1, hy - 2]); ln(c, '#7a4a35', 1.4, [7, hy - 3, 4, hy - 2]); ln(c, '#b3522e', 1.2, [-6, hy - 5, -4, hy + 3]); } ln(c, K, 1.6, [-3, hy - 9, 4, hy - 9.2]); }
  if (kind === 'chefao') { eyes(); if (!back) { ln(c, '#4a2d20', 2.6, [-1, hy + 3.6, 6, hy + 3.4]); ln(c, '#7a4a28', 2.2, [6, hy + 5.6, 13, hy + 4.6]); } el(c, '#7d2a12', 0, hy - 5, 13, 3.6, K, 1.4); rr(c, '#8f3416', -8, hy - 21, 16, 16, 2, K, 1.4); ln(c, '#ffd45e', 3, [-7, hy - 8, 7, hy - 8]); }
  if (kind === 'cozinheiro') { eyes(); rr(c, '#ffffff', -7.5, hy - 11, 15, 6, 2, K, 1.3); for (const [x, r] of [[-6, 5], [6, 5], [0, 6.5]]) el(c, '#ffffff', x, hy - 15, r, r * 0.9, K, 1.2); rr(c, '#ffffff', -6, hy - 15, 12, 7, 2); }
  if (kind === 'medico') { eyes(); pg(c, '#3aa79e', [-10, hy - 2, -9, hy - 9, 0, hy - 12, 8, hy - 9, 9.5, hy - 3.4], K, 1.4); if (!back) rr(c, '#e9fbf9', -2, hy + 1.6, 9, 6, 2.4, K, 1); }
  if (kind === 'delegado') { eyes(); if (!back) ln(c, '#8b95ad', 2.8, [-1, hy + 3.8, 5.5, hy + 3.8]); pg(c, '#8b95ad', [-9.4, hy + 2, -9, hy - 4, -6, hy - 4, -6, hy + 1], K, 1); pg(c, '#16264d', [-11, hy - 5, -10, hy - 14, 0, hy - 16, 10, hy - 14, 12, hy - 6, 8, hy - 3.4, -9, hy - 3], K, 1.4); ln(c, '#ffd45e', 2, [-9, hy - 5.4, 9, hy - 6]); if (!back) pg(c, '#ffd45e', [2, hy - 13, 7, hy - 13, 4.5, hy - 8]); }
  const e = D.ex, hc = D.hair || '#4a2f22';
  if (e === 'beard' && !back) pg(c, hc, [-6, hy + 2, 0, hy + 3.4, 7.5, hy + 2, 5, hy + 9, 0, hy + 10.5, -4, hy + 8], K, 1);
  if (e === 'bow') { pg(c, '#ff6f91', [-9, hy - 13, -2, hy - 9, -9, hy - 5], K, 1.1); pg(c, '#ff6f91', [5, hy - 13, -2, hy - 9, 5, hy - 5], K, 1.1); }
  if (e === 'pony') { pg(c, hc, [-8, hy - 4, -16, hy - 2, -17, hy + 9, -11, hy + 6, -8, hy + 3], K, 1.2); }
  if (e === 'scarf') { rr(c, '#ffb52e', -8, ty - 1.5, 16, 5, 2.4, K, 1.1); pg(c, '#ffb52e', [-6, ty + 2, -1, ty + 2, -4, ty + 12, -8, ty + 11], K, 1.1); }
  c.restore();
}

// ---- Vehicles, heading along +x ----------------------------------------------------------
function busArt(c) { // the prison bus
  const L = 2.05, W = 0.56; pg(c, 'rgba(35,45,90,.28)', [...pt(-L - 0.1, -W, 0), ...pt(L, -W, 0), ...pt(L + 0.3, W + 0.2, 0), ...pt(-L, W + 0.25, 0)]);
  for (const x of [-1.35, 1.3]) { const [a, b] = pt(x, W, 5); el(c, '#2a2f45', a, b, 7.5, 9); el(c, '#c8d2e4', a + 0.8, b, 3, 4); }
  bx(c, -L, -W, L, W, 6, 20, '#41568c'); bx(c, -L, -W, L, W, 18, 50, '#f3f6fc', '#dfe7f5');
  const f = (a, b, z0, z1, k) => pg(c, k, [...pt(a, W, z0), ...pt(b, W, z0), ...pt(b, W, z1), ...pt(a, W, z1)]);
  f(-L, L, 21, 25, '#ff9a3d'); for (let i = 0; i < 5; i++) { const a = -1.9 + i * 0.66; f(a, a + 0.5, 31, 44, '#3b4a78'); for (let j = 1; j < 4; j++) ln(c, '#c8d2e4', 1.4, [...pt(a + j * 0.125, W, 31), ...pt(a + j * 0.125, W, 44)]); } f(1.45, 1.92, 9, 44, '#41568c');
  pg(c, '#bfe6ff', [...pt(L, -W + 0.08, 28), ...pt(L, W - 0.08, 28), ...pt(L, W - 0.08, 45), ...pt(L, -W + 0.08, 45)]);
  for (const y of [-0.36, 0.36]) el(c, '#fff6c9', ...pt(L, y, 13), 3, 3.4); bx(c, 1.2, -0.3, 1.45, 0.3, 50, 55, '#ff9a3d');
}
function carArt(c, kind) {
  if (kind === 'bus') return busArt(c);
  const V = { patrol: ['#f5f9ff', '#2f6fd0'], van: ['#2f5fb8', '#f5f9ff'], civA: ['#f2c14e', '#f2c14e'], civB: ['#7ccfa5', '#7ccfa5'], civC: ['#e98a8a', '#e98a8a'] }[kind];
  const L = kind === 'van' ? 1.35 : 1.05, W = kind === 'van' ? 0.5 : 0.45;
  pg(c, 'rgba(35,45,90,.28)', [...pt(-L - 0.1, -W, 0), ...pt(L, -W, 0), ...pt(L + 0.25, W + 0.15, 0), ...pt(-L, W + 0.2, 0)]);
  for (const x of [-L * 0.62, L * 0.62]) { const [a, b] = pt(x, W, 4); el(c, '#2a2f45', a, b, 6, 7.4); el(c, '#c8d2e4', a + 0.6, b, 2.6, 3.4); }
  bx(c, -L, -W, L, W, 5, 15, V[1] === V[0] ? V[0] : V[1]);
  bx(c, -L, -W, L, W, 13, 17, V[0]);
  if (kind === 'van') { bx(c, -L, -W + 0.02, L * 0.55, W - 0.02, 17, 38, V[0]); pg(c, '#bfe6ff', [...pt(L * 0.55, -W + 0.1, 20), ...pt(L * 0.55, W - 0.1, 20), ...pt(L * 0.55, W - 0.1, 33), ...pt(L * 0.55, -W + 0.1, 33)]); pg(c, '#f5f9ff', [...pt(-L, W - 0.02, 22), ...pt(L * 0.55, W - 0.02, 22), ...pt(L * 0.55, W - 0.02, 27), ...pt(-L, W - 0.02, 27)]); }
  else { bx(c, -0.62, -W + 0.07, 0.42, W - 0.07, 17, 28, '#a9dbf7', sh(V[0], 1.1)); const a = pt(-0.1, W - 0.07, 17), b = pt(-0.1, W - 0.07, 28); ln(c, V[0], 3, [...a, ...b]); }
  const h1 = pt(L, W * 0.6, 11), h2 = pt(L, -W * 0.6, 11); el(c, '#fff6c9', ...h1, 2.6, 3); el(c, '#fff6c9', ...h2, 2.6, 3);
  if (kind === 'patrol' || kind === 'van') { const z = kind === 'van' ? 38 : 28; bx(c, -0.2, -0.3, 0, 0, z, z + 5, '#e8484f'); bx(c, -0.2, 0, 0, 0.3, z, z + 5, '#3a86ff'); const o = pt(-0.35, W, 9); c.save(); c.transform(1, 0.5, 0, 1, o[0], o[1]); c.fillStyle = kind === 'van' ? '#2f5fb8' : '#fff'; c.font = '800 8px "Segoe UI",sans-serif'; c.textAlign = 'center'; c.fillText('POLÍCIA', 9, 1); c.restore(); }
}

// ---- Rooms -------------------------------------------------------------------------------
const TYPES = {
  rec: { name: 'Recepção', w: 3, col: '#8cc4f2', who: 'atendente', slot: 'atendente', max: 3, d: 'Recebe quem chega.' },
  fich: { name: 'Fichamento', w: 2, col: '#f6cf6b', who: 'perito', slot: 'perito', max: 2, d: 'Foto, digitais e ficha.' },
  inter: { name: 'Interrogatório', w: 2, col: '#b8a4ea', who: 'detetive', slot: 'detetive', max: 2, d: 'Casos de roubo para cima passam aqui.' },
  cela: { name: 'Cela', w: 3, col: '#bcc8d6', who: 'carcereiro', slot: 'vaga', max: 8, d: 'Segura o preso até o caso fechar.' },
  armas: { name: 'Arsenal', w: 2, col: '#f0a48c', who: 'patrulheiro', slot: '', max: 1, d: 'Armas melhores trazem casos maiores.' },
  copa: { name: 'Copa', w: 2, col: '#9ddcab', who: 'atendente', slot: '', max: 1, d: 'Café: salas perto dela trabalham mais rápido.' },
};
// What each room is for, in the player's words: the hover balloon and the information card
const INFO = {
  rec: { step: 'Etapa 1 de 4', is: 'A porta de entrada. O atendente recebe cada preso que a viatura traz.', tip: 'Perto da entrada, todos andam menos. Se a fila começa aqui, contrate outro atendente.' },
  fich: { step: 'Etapa 2 de 4', is: 'O perito tira a foto, colhe as digitais e abre a ficha do preso.', tip: 'É a etapa que mais atrasa no começo. Um segundo Fichamento divide a fila.' },
  inter: { step: 'Etapa 3 de 4', is: 'O detetive interroga quem cometeu roubo ou crime maior. Furto simples pula esta sala.', tip: 'Fica melhor no caminho entre o Fichamento e a Cela.' },
  cela: { step: 'Etapa 4 de 4', is: 'O preso espera aqui até o caso fechar. Cada vaga segura um preso por vez.', tip: 'Cela cheia trava a delegacia inteira. Aumente as vagas antes de a fila crescer.' },
  armas: { step: 'Apoio', is: 'Arma a patrulha. Cada nível permite prender criminosos mais perigosos, que pagam mais, e a sala libera o botão Operação.', tip: 'Casos maiores demoram mais em cada sala. Reforce as outras antes de subir o nível.' },
  copa: { step: 'Apoio', is: 'Não atende presos. O café faz as salas próximas trabalharem mais rápido.', tip: 'Toque nela para ver o alcance em verde e deixe as salas mais cheias lá dentro.' },
};
TYPES.cozi = { name: 'Cozinha', w: 3, col: '#ffc79a', who: 'cozinheiro', slot: '', max: 1, d: 'Comida quente: todos esperam mais na fila.' };
TYPES.enf = { name: 'Enfermaria', w: 2, col: '#9fe3dd', who: 'medico', slot: '', max: 1, d: 'Agentes feridos voltam mais cedo.' };
TYPES.acad = { name: 'Academia', w: 3, col: '#d8b6e8', who: 'patrulheiro', slot: '', max: 1, d: 'Treino: operações com mais chance.' };
INFO.cozi = { step: 'Apoio', is: 'Prepara a comida da delegacia. De barriga cheia, os presos aguentam mais tempo na fila antes de o caso se perder.', tip: 'Um cozinheiro alocado aqui aumenta o efeito.' };
INFO.enf = { step: 'Apoio', is: 'Cuida da equipe que volta machucada de uma operação que deu errado. Ela descansa bem menos tempo.', tip: 'Útil quando você arrisca operações com chance baixa.' };
INFO.acad = { step: 'Apoio', is: 'Aumenta a força dos agentes, e com ela a chance de sucesso das operações e das prisões de procurados.', tip: 'Construa antes de ir atrás dos procurados mais difíceis.' };
TYPES.chefe = { name: 'Sala do Chefe', w: 2, col: '#e9b7a0', who: 'delegado', slot: '', max: 1, d: 'Telefone e computador dos chamados.' };
INFO.chefe = { step: 'Comando', is: 'A sua sala. O telefone traz os chamados da cidade e o computador guarda o registro de cada um.', tip: 'Uma viatura num chamado para de trazer presos até voltar. Aproveite quando as filas estiverem cheias.' };
const STYLES = [{ name: 'Clássico', wall: '#eef3fa', trim: '#3f6cc0', wood: '#c08a55' }, { name: 'Moderno', wall: '#ffffff', trim: '#27c2a5', wood: '#e9eef5' }, { name: 'Detetive', wall: '#b98a62', trim: '#6b3d26', wood: '#7a4a2e' }];
const D2 = 2; // every room is two tiles deep; the door is on the front side
const dims = (type, rot) => rot ? [D2, TYPES[type].w] : [TYPES[type].w, D2];
const WALL = 32;
function faceY(c, x0, y, z, f) { c.save(); const o = pt(x0, y, z); c.transform(1, HH / HW, 0, 1, o[0], o[1]); f(c); c.restore(); } // paint on a wall that faces the viewer's left
function roomFloor(c, type, st, w, h) {
  const T = TYPES[type], S = STYLES[st], q = (x, y, a, b, f) => pg(c, f, [...pt(x, y), ...pt(a, y), ...pt(a, b), ...pt(x, b)]);
  q(0, 0, w, h, T.col);
  if (st === 0) for (let i = 0; i < w * 2; i++) for (let j = 0; j < h * 2; j++) if ((i + j) % 2) q(i / 2, j / 2, i / 2 + 0.5, j / 2 + 0.5, sh(T.col, 1.32));
  if (st === 1) { q(0, 0, w, h, sh(T.col, 1.55)); for (let i = 0; i <= w; i++) ln(c, T.col, 1.6, [...pt(i, 0), ...pt(i, h)]); for (let j = 0; j <= h; j++) ln(c, T.col, 1.6, [...pt(0, j), ...pt(w, j)]); q(0.3, 0.3, w - 0.3, h - 0.3, sh(T.col, 1.25)); }
  if (st === 2) { q(0, 0, w, h, '#a8714a'); for (let j = 0; j < h * 5; j++) { ln(c, '#8a5836', 1, [...pt(0, j / 5), ...pt(w, j / 5)]); for (let i = 0; i < w; i++) { const x = i + (j * 0.37) % 1; ln(c, '#8a5836', 1, [...pt(x, j / 5), ...pt(x, (j + 1) / 5)]); } } q(0.4, 0.5, w - 0.4, h - 0.4, T.col); q(0.52, 0.62, w - 0.52, h - 0.52, sh(T.col, 0.86)); }
}
function roomBack(c, type, st, w, h) { // floor, the two back walls and what hangs on them
  const S = STYLES[st], T = TYPES[type], t = 0.12;
  pg(c, 'rgba(35,45,90,.2)', [...pt(0, h), ...pt(w, h), ...pt(w, 0), ...pt(w + 0.28, 0.2), ...pt(w + 0.28, h + 0.28), ...pt(0.2, h + 0.28)]);
  roomFloor(c, type, st, w, h);
  pg(c, 'rgba(35,45,90,.13)', [...pt(t, t), ...pt(w, t), ...pt(w, 0.5), ...pt(0.5, 0.5), ...pt(0.5, h), ...pt(t, h)]);
  bx(c, 0, 0, t, h, 0, WALL, S.wall); bx(c, 0, 0, w, t, 0, WALL, S.wall);
  const stripe = (a, b, z0, z1, col) => pg(c, col, [...pt(...a, z0), ...pt(...b, z0), ...pt(...b, z1), ...pt(...a, z1)]);
  stripe([0, t], [w, t], 0, 6, S.trim); stripe([t, t], [t, h], 0, 6, sh(S.trim, 0.8)); stripe([t, t], [w, t], WALL - 3, WALL, sh(T.col, 0.92));
  faceY(c, 0.2, t, WALL, k => {
    const W = (w - 0.3) * HW;
    if (type === 'rec') { rr(k, '#2f6fd0', 4, 5, W - 8, 13, 3); k.fillStyle = '#fff'; k.font = '800 9px "Segoe UI",sans-serif'; k.textAlign = 'center'; k.fillText(w > 2 ? 'BEM-VINDO' : 'BALCÃO', W / 2, 15); }
    if (type === 'fich') { rr(k, '#fff', 4, 3, W - 8, 24, 1); for (let i = 0; i < 5; i++) ln(k, i % 2 ? '#9aa9c4' : '#4d6188', 1, [5, 6 + i * 4.6, W - 5, 6 + i * 4.6]); }
    if (type === 'inter') { rr(k, '#3b4a78', 4, 5, W - 8, 15, 2, '#27304f', 1.6); ln(k, 'rgba(255,255,255,.5)', 2, [10, 17, 19, 8]); ln(k, 'rgba(255,255,255,.3)', 1.4, [16, 17, 25, 8]); }
    if (type === 'cela') for (let j = 0; j < Math.floor(w); j++) { const x = 8 + j * 30; rr(k, '#9fdcff', x, 5, 15, 11, 1, '#5b6a86', 1.6); for (let i = 1; i < 4; i++) ln(k, '#5b6a86', 1.4, [x + i * 3.75, 5, x + i * 3.75, 16]); }
    if (type === 'armas') for (let i = 0; i < 3; i++) { ln(k, '#39415c', 3, [8, 8 + i * 6.5, W - 14, 7 + i * 6.5]); ln(k, '#c08a55', 3.4, [6, 9.6 + i * 6.5, 13, 8.4 + i * 6.5]); ln(k, '#39415c', 2, [22, 8 + i * 6.5, 21, 12 + i * 6.5]); }
    if (type === 'cozi') { ln(k, '#8b95ad', 2, [6, 7, W - 6, 7]); for (let i = 0; i < 4; i++) { const x = 14 + i * 19; ln(k, '#39415c', 1.6, [x, 7, x, 13]); el(k, i % 2 ? '#c8453f' : '#56637f', x, 17, 5, 4.4, '#39415c', 1); } }
    if (type === 'enf') { rr(k, '#ffffff', W / 2 - 11, 3, 22, 21, 4, '#d23c48', 1.6); ln(k, '#d23c48', 5, [W / 2, 8, W / 2, 19]); ln(k, '#d23c48', 5, [W / 2 - 5.5, 13.5, W / 2 + 5.5, 13.5]); }
    if (type === 'acad') { rr(k, '#bfe6ff', 6, 4, W - 12, 18, 2, '#56637f', 1.6); ln(k, '#ffffff', 2.4, [14, 18, 24, 8]); ln(k, '#ffffff', 1.6, [22, 18, 32, 8]); }
    if (type === 'chefe') { rr(k, '#fff6dc', 5, 4, W * 0.52, 18, 1.5, '#8a5a33', 1.6); ln(k, '#7fb3d8', 3, [8, 17, 16, 12, 24, 14, 32, 8]); ln(k, '#c8453f', 3, [20, 9, 20, 9.1]); pg(k, '#ffd45e', [W * 0.72, 5, W * 0.96, 5, W * 0.96, 14, W * 0.84, 22, W * 0.72, 14], '#8f5c00', 1.4); }
    if (type === 'copa') { rr(k, '#3d5a4b', 5, 4, W * 0.5, 17, 2, '#c08a55', 1.6); ln(k, '#eaf7ee', 1.4, [9, 9, 9 + W * 0.3, 9]); ln(k, '#eaf7ee', 1.4, [9, 13, 9 + W * 0.2, 13]); rr(k, '#ffd45e', W * 0.68, 6, 12, 12, 2, '#c08a55', 1.4); }
  });
}
function roomFront(c, type, st, w, h, rot) { // the low front walls, with the door's gap
  const S = STYLES[st], t = 0.12, H = 9, dw = Math.floor((rot ? h : w) / 2), bars = type === 'cela';
  const seg = (x0, y0, x1, y1) => { if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return; bx(c, x0, y0, x1, y1, 0, H, S.wall, sh(S.trim, 1.1)); };
  const bar = (x, y) => { const a = pt(x, y, H - 1), b = pt(x, y, WALL); ln(c, '#56637f', 2.4, [...a, ...b]); ln(c, '#a9b8d2', 1, [a[0] - 0.5, a[1], b[0] - 0.5, b[1]]); };
  const side = (len, gap, map) => {
    const P = gap === null ? [[0, len]] : [[0, gap + 0.12], [gap + 0.88, len]];
    for (const [a, b] of P) { seg(...map(a, b)); if (bars) { for (let u = a + 0.08; u <= b - 0.02; u += 0.2) bar(...map.at(u)); ln(c, '#56637f', 3, [...pt(...map.at(a), WALL), ...pt(...map.at(b), WALL)]); } }
  };
  const right = (a, b) => [w - t, a, w, b], left = (a, b) => [a, h - t, b, h]; right.at = u => [w - t / 2, u]; left.at = u => [u, h - t / 2];
  side(h, rot ? dw : null, right); side(w, rot ? null : dw, left);
}

// ---- Furniture: small square pieces, so a turned room needs no second drawing ----------------
const PROPS = ['desk', 'counter', 'table', 'bunk', 'cabinet', 'camera', 'crate', 'sofa', 'coffee', 'plant', 'lamp'];
function prop(c, key, st) {
  const S = STYLES[st], w = S.wood;
  if (key === 'desk') { bx(c, -0.4, -0.2, 0.4, 0.2, 0, 13, w); bx(c, -0.2, -0.14, 0.12, -0.06, 13, 24, '#39415c'); bx(c, 0.2, 0, 0.34, 0.14, 13, 15, '#fff'); }
  if (key === 'chief') { bx(c, -0.62, -0.24, 0.62, 0.26, 0, 14, '#8a5a33'); bx(c, -0.66, -0.28, 0.66, 0.3, 14, 17, '#b57a48'); bx(c, -0.42, -0.14, -0.02, -0.06, 19, 34, '#39415c'); const m = pt(-0.38, -0.06, 32); pg(c, '#9fdcff', [m[0], m[1], m[0] + 10, m[1] + 5, m[0] + 10, m[1] + 16, m[0], m[1] + 11]); bx(c, 0.24, -0.08, 0.5, 0.16, 17, 22, '#d23c48'); const h = pt(0.37, 0.04, 26); ln(c, '#8f1f2e', 5, [h[0] - 6, h[1] - 3, h[0] + 6, h[1] + 3]); }
  if (key === 'counter') { bx(c, -0.46, -0.2, 0.46, 0.22, 0, 16, S.trim); bx(c, -0.5, -0.24, 0.5, 0.26, 16, 19, w); bx(c, -0.1, -0.1, 0.16, 0, 19, 27, '#39415c'); }
  if (key === 'table') { bx(c, -0.4, -0.22, 0.4, 0.22, 9, 13, w); const a = pt(0, 0.22, 0), b = pt(0, 0.22, 9); ln(c, '#56637f', 4, [...a, ...b]); const l = pt(0.24, 0, 13); ln(c, '#39415c', 2, [l[0], l[1], l[0] + 3, l[1] - 12, l[0] - 5, l[1] - 16]); pg(c, '#ffd45e', [l[0] - 10, l[1] - 11, l[0] - 5, l[1] - 18, l[0], l[1] - 11]); }
  if (key.startsWith('wait')) { // a waiting bench: wood, then a cushion, then a sofa; r turns it to the other wall
    const n = +key[4] || 0, B = (x0, y0, x1, y1, z0, z1, col) => key.endsWith('r') ? bx(c, y0, x0, y1, x1, z0, z1, col) : bx(c, x0, y0, x1, y1, z0, z1, col), seat = ['#e0a06a', '#4f8fe0', '#d2505a'][n], bk = ['#c98850', '#3a74c4', '#b03c48'][n];
    B(-0.27, -0.16, 0.27, -0.1, n > 1 ? 0 : 8, 21, bk); if (n > 1) B(-0.27, -0.1, 0.27, 0.13, 0, 7, bk); else for (const x of [-0.23, 0.17]) B(x, -0.08, x + 0.06, 0.1, 0, 7, '#56637f'); B(-0.27, -0.12, 0.27, 0.13, 7, 10, seat);
  }
  if (key === 'bunk') { bx(c, -0.3, -0.18, 0.3, 0.2, 5, 9, '#7c8aa8'); bx(c, -0.28, -0.16, 0.28, 0.18, 9, 12, '#eaf0fa'); bx(c, -0.28, -0.16, -0.12, 0.18, 12, 15, '#ffffff'); bx(c, -0.02, -0.17, 0.29, 0.19, 11, 13, S.trim); }
  if (key === 'cabinet') { bx(c, -0.2, -0.2, 0.2, 0.2, 0, 28, S.trim); for (const z of [9, 18]) { const a = pt(-0.2, 0.2, z), b = pt(0.2, 0.2, z); ln(c, 'rgba(255,255,255,.7)', 1.3, [...a, ...b]); } }
  if (key === 'camera') { for (const d of [-6, 0, 6]) ln(c, '#39415c', 2, [0, -18, d, d ? 0 : 2]); rr(c, '#39415c', -7, -28, 14, 10, 2); el(c, '#9fdcff', 3, -23, 3.4, 3.4, '#fff', 1); rr(c, '#fff6c9', -6, -33, 7, 5, 1, '#39415c', 1); }
  if (key === 'crate') { bx(c, -0.26, -0.22, 0.26, 0.22, 0, 14, '#7d9463'); const a = pt(-0.26, 0.22, 7), b = pt(0.26, 0.22, 7); ln(c, '#ffd45e', 2.4, [...a, ...b]); }
  if (key === 'sofa') { bx(c, -0.45, -0.25, 0.45, -0.08, 0, 19, S.trim); bx(c, -0.45, -0.25, 0.45, 0.22, 0, 10, sh(S.trim, 1.15)); bx(c, 0.35, -0.25, 0.46, 0.22, 0, 14, S.trim); }
  if (key === 'coffee') { bx(c, -0.26, -0.2, 0.26, 0.2, 0, 15, w); bx(c, -0.16, -0.12, 0.12, 0.1, 15, 30, '#c8453f'); const a = pt(-0.02, 0.1, 18); rr(c, '#fff', a[0] - 3, a[1] - 4, 6, 6, 1); }
  if (key === 'plant') { bx(c, -0.13, -0.13, 0.13, 0.13, 0, 9, '#d9835a'); for (const [x, y] of [[-10, -20], [-5, -28], [2, -31], [8, -26], [11, -17]]) { ln(c, '#3f9b62', 4.4, [0, -9, x * 0.6, y * 0.8, x, y]); ln(c, '#7fd08f', 1.6, [0, -9, x * 0.6, y * 0.8, x, y]); } }
  if (key === 'stove') { bx(c, -0.4, -0.2, 0.4, 0.22, 0, 16, '#c9d2e2'); const a = pt(-0.2, 0.22, 4), b = pt(0.2, 0.22, 4); pg(c, '#39415c', [...a, ...b, b[0], b[1] - 8, a[0], a[1] - 8]); const p = pt(-0.15, 0, 16); el(c, '#c8453f', p[0], p[1] - 4, 8, 5, '#39415c', 1.2); el(c, '#ffd9a8', p[0], p[1] - 7, 7, 3); const q = pt(0.22, 0, 16); el(c, '#39415c', q[0], q[1] - 1, 6, 3); }
  if (key === 'bag') { ln(c, '#56637f', 3, [-9, 0, -9, -46, 4, -48]); ln(c, '#8b95ad', 1.6, [4, -48, 4, -41]); rr(c, '#d23c48', -2, -41, 12, 26, 5, '#7d1f2a', 1.4); ln(c, '#ffffff', 2, [-1, -30, 9, -30]); }
  if (key === 'bench') { bx(c, -0.4, -0.12, 0.3, 0.12, 6, 10, '#39415c'); ln(c, '#56637f', 3, [...pt(-0.2, -0.35, 24), ...pt(-0.2, 0.35, 24)]); for (const y of [-0.35, 0.35]) { const p = pt(-0.2, y, 24); el(c, '#2a2f45', p[0], p[1], 4.4, 7.5, '#8b95ad', 1.2); } }
  if (key === 'lamp') { ln(c, '#56637f', 3, [0, 0, 0, -34]); rr(c, '#ffe9a8', -6, -42, 12, 9, 3, '#56637f', 1.4); }
}
// Where the pieces stand: u along the door side, v from the back wall
function roomProps(type, slots) {
  const o = [];
  if (type === 'rec') { for (let i = 0; i < slots; i++) o.push(['counter', 0.5 + i, 1]); if (slots < 3) o.push(['plant', 2.65, 0.4]); if (slots < 2) o.push(['sofa', 1.6, 0.42]); }
  if (type === 'fich') { for (let i = 0; i < slots; i++) o.push(['desk', 0.5 + i, 1]); if (slots < 2) o.push(['camera', 1.5, 1.05], ['cabinet', 1.6, 0.4]); }
  if (type === 'inter') { for (let i = 0; i < slots; i++) o.push(['table', 0.5 + i, 1]); if (slots < 2) o.push(['cabinet', 1.65, 0.4]); }
  if (type === 'chefe') o.push(['chief', 0.95, 1.05], ['plant', 1.72, 0.4]);
  if (type === 'cela') o.push(['bunk', 0.5, 0.36], ['bunk', 1.5, 0.36], ['bunk', 2.5, 0.36]);
  if (type === 'armas') o.push(['crate', 0.45, 0.42], ['desk', 1.35, 1], ['crate', 0.42, 1.3]);
  if (type === 'copa') o.push(['coffee', 0.45, 0.4], ['sofa', 1.45, 0.45], ['plant', 0.3, 1.6]);
  if (type === 'cozi') o.push(['stove', 0.55, 0.42], ['stove', 1.5, 0.42], ['counter', 1, 1.25], ['crate', 2.6, 0.45]);
  if (type === 'enf') o.push(['bunk', 0.5, 0.45], ['bunk', 0.5, 1.2], ['cabinet', 1.65, 0.4]);
  if (type === 'acad') o.push(['bag', 0.5, 0.6], ['bench', 1.5, 0.7], ['bench', 2.45, 0.7]);
  return o;
}
function treeArt(c, k) { el(c, 'rgba(35,45,90,.2)', 4, 1, 18, 8); ln(c, '#9a6a45', 6, [0, 0, 0, -16]); const g = k ? '#7fc48a' : '#62b487'; for (const [x, y, r] of [[-9, -24, 11], [9, -26, 11], [0, -37, 14]]) el(c, sh(g, 0.86), x, y, r, r * 0.92); for (const [x, y, r] of [[-11, -28, 7], [6, -31, 7], [-3, -42, 9]]) el(c, sh(g, 1.2), x, y, r, r * 0.85); }
