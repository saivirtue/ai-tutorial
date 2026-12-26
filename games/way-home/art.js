// 回家的路：平面畫的角色、大鵝、東西的小圖示（3D 場景裡用這些當立牌）
export const LOOK = {
  shy: { c: ['#d6e8ff', '#9cc4f2', '#6a94d0'], f: '#4f72a8', w: 1 },
  bun: { c: ['#fff3d0', '#f6c66a', '#d4943a'], f: '#a8702a', w: 1.18 },
  dash: { c: ['#ffd8d0', '#f27a6a', '#c84a3a'], f: '#8a2e24', w: 0.95 },
  moth: { c: ['#f8ffe6', '#d8ec9e', '#9cba5c'], f: '#6a8a3a', w: 0.9 },
};
// v：{ mood, look:{x,y}, blink, step, chew, wet, walking }
export function kid(g, x, y, s, t, v, T) {
  const P = LOOK[t], walking = v.walking, ph = v.step * Math.PI, mood = v.mood, afraid = mood === 'afraid' || mood === 'cry', worried = mood === 'worried';
  if (afraid) x += Math.sin(T * 47) * s * 0.015; else if (worried) x += Math.sin(T * 31) * s * 0.006;
  const sq = (walking ? 1 + Math.sin(ph * 2) * 0.05 : 1 + Math.sin(T * 2.4 + (v.seed || 0)) * 0.025) * (1 - v.chew * Math.abs(Math.sin(T * 18)) * 0.06), bw = s * 0.5 * P.w / sq, bh = s * 0.46 * sq;
  // 腳（衝衝穿球鞋）
  for (const k of [-1, 1]) { const lift = walking ? Math.max(0, Math.sin(ph + (k > 0 ? Math.PI : 0))) * s * 0.07 : 0, fx = x + k * s * 0.17 * P.w, fy = y + bh * 0.88 - lift;
    g.fillStyle = t === 'dash' ? '#fafafa' : P.f; g.beginPath(); g.ellipse(fx, fy, s * 0.12, s * 0.075, 0, 0, 7); g.fill();
    if (t === 'dash') { g.fillStyle = '#e04a3a'; g.fillRect(fx - s * 0.1, fy - s * 0.01, s * 0.2, s * 0.025); } }
  if (t === 'moth') { const fl = Math.sin(T * (walking ? 22 : 6)) * 0.25; for (const k of [-1, 1]) { g.save(); g.translate(x + k * bw * 0.7, y - bh * 0.15); g.rotate(k * (0.5 + fl)); g.fillStyle = 'rgba(230,250,200,.55)'; g.strokeStyle = 'rgba(120,150,80,.6)'; g.lineWidth = s * 0.012; g.beginPath(); g.ellipse(k * s * 0.14, -s * 0.05, s * 0.2, s * 0.13, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,230,120,.7)'; g.beginPath(); g.arc(k * s * 0.17, -s * 0.07, s * 0.035, 0, 7); g.fill(); g.restore(); } }
  const body = g.createRadialGradient(x - bw * 0.35, y - bh * 0.45, s * 0.05, x, y, s * 0.62 * P.w); body.addColorStop(0, P.c[0]); body.addColorStop(0.55, P.c[1]); body.addColorStop(1, P.c[2]);
  g.fillStyle = body; g.beginPath(); g.ellipse(x, y, bw, bh, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,40,80,.3)'; g.lineWidth = s * 0.016; g.stroke();
  if (v.wet > 0) { g.fillStyle = `rgba(120,190,255,${0.5 * v.wet})`; g.beginPath(); g.ellipse(x, y, bw, bh, 0, 0, 7); g.fill(); }
  // 頭頂
  if (t === 'shy') { g.strokeStyle = '#5aa05a'; g.lineWidth = s * 0.024; g.beginPath(); g.moveTo(x, y - bh * 0.95); g.quadraticCurveTo(x + s * 0.02, y - bh * 1.2, x + s * 0.06, y - bh * 1.28); g.stroke(); g.fillStyle = '#7cc46a'; g.beginPath(); g.ellipse(x + s * 0.12, y - bh * 1.3, s * 0.09, s * 0.045, -0.5 + (afraid ? Math.sin(T * 30) * 0.3 : Math.sin(T * 2) * 0.15), 0, 7); g.fill(); }
  if (t === 'bun') { // 小廚師帽
    g.fillStyle = '#fffdf6'; g.strokeStyle = 'rgba(120,100,70,.35)'; g.lineWidth = s * 0.012; g.beginPath(); g.roundRect(x - s * 0.16, y - bh * 1.05, s * 0.32, s * 0.1, s * 0.03); g.fill(); g.stroke();
    for (const [dx, r] of [[-0.11, 0.1], [0, 0.12], [0.11, 0.1]]) { g.beginPath(); g.arc(x + dx * s, y - bh * 1.05 - s * 0.07, r * s, 0, 7); g.fill(); g.stroke(); } }
  if (t === 'dash') { g.fillStyle = P.c[2]; for (const d of [-1, 0, 1]) { g.beginPath(); g.moveTo(x + d * s * 0.1 - s * 0.06, y - bh * 0.9); g.lineTo(x + d * s * 0.13 + Math.sin(T * 9) * s * 0.015, y - bh * 1.28 - (d ? 0 : s * 0.06)); g.lineTo(x + d * s * 0.1 + s * 0.06, y - bh * 0.9); g.fill(); }
    // 頭帶，後面兩條飄
    const hy = y - bh * 0.62; g.fillStyle = '#ffd23a'; g.beginPath(); g.ellipse(x, hy, bw * 0.98, s * 0.06, 0, Math.PI * 1.05, Math.PI * 1.95); g.ellipse(x, hy + s * 0.05, bw * 0.98, s * 0.06, 0, Math.PI * 1.95, Math.PI * 1.05, true); g.fill();
    const fl = Math.sin(T * (walking ? 16 : 5)) * s * 0.03; g.beginPath(); g.moveTo(x + bw * 0.9, hy); g.quadraticCurveTo(x + bw * 1.2, hy - s * 0.02 + fl, x + bw * 1.38, hy + s * 0.04 + fl); g.lineTo(x + bw * 1.3, hy + s * 0.09 + fl); g.quadraticCurveTo(x + bw * 1.12, hy + s * 0.06, x + bw * 0.92, hy + s * 0.06); g.fill(); }
  // 臉
  const L2 = Math.hypot(v.look.x, v.look.y) || 1, lx = v.look.x / L2, ly = v.look.y / L2, ey = y - bh * 0.12, blink = v.blink < 0;
  g.fillStyle = 'rgba(255,140,160,.45)'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(x + k * bw * 0.6, ey + s * 0.12, s * (t === 'bun' ? 0.09 : 0.07), s * 0.04, 0, 0, 7); g.fill(); }
  const lw = s * 0.026;
  if (mood === 'happy') { g.strokeStyle = '#26324e'; g.lineWidth = lw * 1.2; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * s * 0.13, ey + s * 0.02, s * 0.06, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } g.fillStyle = '#7a2e3a'; g.beginPath(); g.arc(x, ey + s * 0.12, s * 0.08, 0, Math.PI); g.fill(); }
  else {
    const er = afraid ? 1.12 : 1; for (const k of [-1, 1]) { const ex = x + k * s * 0.13; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, s * 0.085 * er, s * 0.1 * er * (blink ? 0.12 : 1), 0, 0, 7); g.fill();
      if (!blink) { g.fillStyle = '#1d2238'; g.beginPath(); g.arc(ex + lx * s * 0.03, ey + ly * s * 0.035, s * (afraid ? 0.032 : 0.045), 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + lx * s * 0.03 - s * 0.015, ey + ly * s * 0.035 - s * 0.018, s * 0.012, 0, 7); g.fill(); } }
    g.strokeStyle = '#2b3a5e'; g.lineWidth = lw; const up = t === 'dash' && !afraid ? -0.04 : afraid ? 0.07 : worried ? 0.05 : 0.025; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x + k * s * 0.2, ey - s * 0.12); g.lineTo(x + k * s * 0.07, ey - s * (0.12 + up)); g.stroke(); }
    g.beginPath();
    if (mood === 'cry') { g.arc(x, ey + s * 0.2, s * 0.06, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.fillStyle = 'rgba(150,210,255,.9)'; for (const k of [-1, 1]) { const tt = (T * 1.6 + (k > 0 ? 0.5 : 0)) % 1; g.beginPath(); g.ellipse(x + k * s * 0.15, ey + s * 0.08 + tt * s * 0.22, s * 0.022, s * 0.038, 0, 0, 7); g.fill(); } }
    else if (afraid) { g.ellipse(x, ey + s * 0.15, s * 0.03, s * 0.04, 0, 0, 7); g.stroke(); }
    else if (v.chew > 0) { g.ellipse(x, ey + s * 0.15, s * 0.05, s * 0.03 + Math.abs(Math.sin(T * 18)) * s * 0.03, 0, 0, 7); g.fillStyle = '#7a2e3a'; g.fill(); }
    else if (mood === 'hungry') { g.arc(x, ey + s * 0.12, s * 0.06, 0.1, Math.PI - 0.1); g.stroke(); g.fillStyle = 'rgba(170,220,255,.9)'; g.beginPath(); g.ellipse(x + s * 0.05, ey + s * 0.2 + Math.sin(T * 3) * s * 0.015, s * 0.015, s * 0.03, 0, 0, 7); g.fill(); }
    else if (t === 'dash') { g.moveTo(x - s * 0.07, ey + s * 0.14); g.quadraticCurveTo(x, ey + s * 0.2, x + s * 0.08, ey + s * 0.12); g.stroke(); }
    else { const w2 = s * 0.08; g.moveTo(x - w2, ey + s * 0.15); for (let i = 1; i <= 4; i++) g.lineTo(x - w2 + i * w2 / 2, ey + s * 0.15 + (i % 2 ? -1 : 1) * s * (worried ? 0.018 : 0.006)); g.stroke(); }
    if (afraid || (worried && Math.sin(T * 1.7) > 0.3)) { g.fillStyle = 'rgba(170,220,255,.9)'; const dx2 = x + bw * 0.85, dy2 = y - bh * 0.6 + (T * 18 % 8) * s * 0.01; g.beginPath(); g.moveTo(dx2, dy2 - s * 0.07); g.quadraticCurveTo(dx2 + s * 0.05, dy2, dx2, dy2 + s * 0.03); g.quadraticCurveTo(dx2 - s * 0.05, dy2, dx2, dy2 - s * 0.07); g.fill(); }
  }
  // 螢螢：兩根會發光的觸角
  if (t === 'moth') { for (const k of [-1, 1]) { const tx = x + k * s * 0.16 + Math.sin(T * 3 + k) * s * 0.02, ty = y - bh * 1.35; g.strokeStyle = '#6a8a3a'; g.lineWidth = s * 0.02; g.beginPath(); g.moveTo(x + k * s * 0.06, y - bh * 0.9); g.quadraticCurveTo(x + k * s * 0.08, y - bh * 1.25, tx, ty); g.stroke();
    const gl = g.createRadialGradient(tx, ty, 0, tx, ty, s * 0.12); gl.addColorStop(0, 'rgba(255,240,140,.95)'); gl.addColorStop(1, 'rgba(255,240,140,0)'); g.fillStyle = gl; g.beginPath(); g.arc(tx, ty, s * 0.12, 0, 7); g.fill(); g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(tx, ty, s * 0.035, 0, 7); g.fill(); } }
  // 身上的東西：小怯的條紋圍巾、饅頭的格子餐巾
  if (t === 'shy') { const ny = y + bh * 0.42, fl = Math.sin(T * (walking ? 14 : 3)) * s * 0.025;
    g.save(); g.beginPath(); g.ellipse(x, y, bw * 1.02, bh * 1.02, 0, 0, 7); g.clip(); g.fillStyle = '#e8574a'; g.beginPath(); g.ellipse(x, ny, bw, s * 0.075, 0, 0, 7); g.fill();
    g.fillStyle = '#fff3e8'; for (let i = -3; i <= 3; i++) { g.fillRect(x + i * s * 0.11 - s * 0.025, ny - s * 0.07, s * 0.045, s * 0.14); } g.restore();
    g.fillStyle = '#e8574a'; g.beginPath(); g.moveTo(x - bw * 0.45, ny); g.lineTo(x - bw * 0.62 + fl, ny + s * 0.26); g.lineTo(x - bw * 0.36 + fl, ny + s * 0.27); g.lineTo(x - bw * 0.25, ny + s * 0.02); g.fill();
    g.fillStyle = '#fff3e8'; g.fillRect(x - bw * 0.55 + fl * 0.6, ny + s * 0.12, s * 0.1, s * 0.035); }
  if (t === 'bun') { const ny = y + bh * 0.34; g.save(); g.beginPath(); g.moveTo(x - s * 0.2, ny); g.lineTo(x + s * 0.2, ny); g.lineTo(x, ny + s * 0.26); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.clip();
    g.fillStyle = 'rgba(220,60,60,.75)'; for (let i = 0; i < 6; i++) { g.fillRect(x - s * 0.2 + i * s * 0.08, ny, s * 0.04, s * 0.3); g.fillRect(x - s * 0.2, ny + i * s * 0.06, s * 0.4, s * 0.03); } g.restore(); }
}

export function goose(g, x, y, s, v, T) { const pk = v.peck * Math.abs(Math.sin(T * 14)), hk = v.honk;
  g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(x, y + s * 0.12, s * 0.42, s * 0.3, 0, 0, 7); g.fill(); g.fillStyle = '#ddd8cc'; g.beginPath(); g.ellipse(x + s * 0.08, y + s * 0.12, s * 0.24, s * 0.16, 0.2, 0, 7); g.fill();
  g.fillStyle = '#e8e2d4'; g.beginPath(); g.moveTo(x + s * 0.36, y + s * 0.02); g.lineTo(x + s * 0.52, y - s * 0.08); g.lineTo(x + s * 0.4, y + s * 0.14); g.fill();
  const hx = x - s * 0.22, hy = y - s * 0.32 + pk * s * 0.3 - hk * s * 0.08; g.strokeStyle = '#f4f1ea'; g.lineWidth = s * 0.14; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * 0.18, y); g.quadraticCurveTo(x - s * 0.32, y - s * 0.12, hx, hy); g.stroke(); g.lineCap = 'butt';
  // 藍色領結
  const bx = x - s * 0.24, by = y - s * 0.06 + pk * s * 0.1; g.fillStyle = '#3a6ad0'; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - s * 0.1, by - s * 0.06); g.lineTo(bx - s * 0.1, by + s * 0.06); g.closePath(); g.moveTo(bx, by); g.lineTo(bx + s * 0.1, by - s * 0.06); g.lineTo(bx + s * 0.1, by + s * 0.06); g.closePath(); g.fill(); g.beginPath(); g.arc(bx, by, s * 0.03, 0, 7); g.fillStyle = '#2a4ea0'; g.fill();
  g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(hx, hy, s * 0.12, 0, 7); g.fill(); g.fillStyle = '#f08a2a'; g.beginPath(); g.moveTo(hx - s * 0.1, hy - s * 0.03); g.lineTo(hx - s * 0.26 - hk * s * 0.04, hy + (hk ? -s * 0.05 : 0)); g.lineTo(hx - s * 0.1, hy + s * 0.05); g.fill();
  if (hk) { g.beginPath(); g.moveTo(hx - s * 0.1, hy + s * 0.02); g.lineTo(hx - s * 0.24, hy + s * 0.1); g.lineTo(hx - s * 0.1, hy + s * 0.06); g.fill(); g.strokeStyle = 'rgba(255,240,200,.85)'; g.lineWidth = s * 0.02; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(hx - s * 0.3, hy, s * (0.15 + i * 0.1) * (1 + (1 - hk)), Math.PI * 0.75, Math.PI * 1.25); g.stroke(); } }
  g.fillStyle = '#1d2238'; g.beginPath(); g.arc(hx - s * 0.03, hy - s * 0.03, s * 0.025, 0, 7); g.fill(); g.strokeStyle = '#1d2238'; g.lineWidth = s * 0.018; g.beginPath(); g.moveTo(hx - s * 0.08, hy - s * 0.1); g.lineTo(hx + s * 0.02, hy - s * 0.07); g.stroke(); }

export function icon(g, k, S) { g.clearRect(0, 0, S, S); const x = S / 2, y = S / 2;
  if (k === 'swap') { const q = S * 0.3; g.fillStyle = '#f4ecd8'; g.beginPath(); g.roundRect(x - q * 0.28, y - q * 0.1, q * 0.56, q * 0.9, q * 0.2); g.fill(); g.fillStyle = '#9a5ad0'; g.beginPath(); g.ellipse(x, y - q * 0.15, q * 0.85, q * 0.55, 0, Math.PI, 0); g.closePath(); g.fill(); g.fillStyle = '#ffe9a0';
    for (const [a, b, r] of [[-0.45, -0.4, 0.13], [0.2, -0.5, 0.11], [0.5, -0.25, 0.09], [-0.1, -0.25, 0.08]]) { g.beginPath(); g.arc(x + a * q, y + b * q, r * q, 0, 7); g.fill(); }
    g.strokeStyle = '#ffd27a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y + q * 0.2, q * 1.15, 0.3, 1.2); g.stroke(); g.beginPath(); g.arc(x, y + q * 0.2, q * 1.15, Math.PI + 0.3, Math.PI + 1.2); g.stroke(); return; }
  if (k === 'lamp') { const q = S * 0.32; g.fillStyle = '#5a4630'; g.beginPath(); g.roundRect(x - q * 0.55, y + q * 0.55, q * 1.1, q * 0.25, 3); g.fill(); g.fillStyle = '#ffd678'; g.beginPath(); g.roundRect(x - q * 0.42, y - q * 0.5, q * 0.84, q * 1.05, q * 0.3); g.fill(); g.strokeStyle = '#5a4630'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - q * 0.5, q * 0.3, Math.PI, 0); g.stroke(); g.fillStyle = '#fff3c8'; g.beginPath(); g.ellipse(x, y + q * 0.02, q * 0.13, q * 0.24, 0, 0, 7); g.fill(); }
  if (k === 'bread') { const q = S * 0.26; g.fillStyle = '#c98a3e'; g.beginPath(); g.ellipse(x, y + q * 0.1, q, q * 0.62, 0, 0, 7); g.fill(); g.fillStyle = '#e8b062'; g.beginPath(); g.ellipse(x, y - q * 0.05, q * 0.85, q * 0.45, 0, 0, 7); g.fill(); g.strokeStyle = '#a86a28'; g.lineWidth = 1.6; for (const d of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo(x + q * d - q * 0.12, y - q * 0.25); g.lineTo(x + q * d + q * 0.12, y + q * 0.1); g.stroke(); } }
  if (k === 'plank') { const q = S * 0.4; g.fillStyle = '#9a6a3a'; g.beginPath(); g.roundRect(x - q, y - q * 0.42, q * 2, q * 0.84, 4); g.fill(); g.strokeStyle = '#6a4424'; g.lineWidth = 1.5; for (const d of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x + q * d, y - q * 0.4); g.lineTo(x + q * d, y + q * 0.4); g.stroke(); } }
  if (k === 'fence') { const q = S * 0.36; g.fillStyle = '#c8a06a'; for (const d of [-0.6, 0, 0.6]) { g.beginPath(); g.moveTo(x + q * d - q * 0.16, y + q * 0.6); g.lineTo(x + q * d - q * 0.16, y - q * 0.4); g.lineTo(x + q * d, y - q * 0.62); g.lineTo(x + q * d + q * 0.16, y - q * 0.4); g.lineTo(x + q * d + q * 0.16, y + q * 0.6); g.fill(); } g.fillStyle = '#a07a46'; g.fillRect(x - q * 0.85, y - q * 0.2, q * 1.7, q * 0.16); g.fillRect(x - q * 0.85, y + q * 0.2, q * 1.7, q * 0.16); } }

export function heart(g, x, y, k) { g.beginPath(); g.moveTo(x, y + k); g.bezierCurveTo(x - k * 2, y - k * 0.4, x - k * 0.6, y - k * 1.8, x, y - k * 0.6); g.bezierCurveTo(x + k * 0.6, y - k * 1.8, x + k * 2, y - k * 0.4, x, y + k); g.fill(); }
