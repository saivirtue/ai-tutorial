// 回家的路：樣子測試（一個角色、一個房間）
// 你不能牽他們走，只能放東西；他們照自己的個性決定怎麼走。
const $ = id => document.getElementById(id);
const cv = $('cv'), g = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;

// ---------- 房間 ----------
// # 樹叢  . 草地（沒光就是暗的）  H 家  S 出發的地方  f 路燈
const MAP = [
  '##H###',
  '.....#',
  '.#....',
  '...#.f',
  'f.....',
  '..#...',
  '....#.',
  '#.S..#',
];
const R = MAP.length, C = MAP[0].length;
const at = (r, c) => (r < 0 || c < 0 || r >= R || c >= C) ? '#' : MAP[r][c];
const find = ch => { for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (MAP[r][c] === ch) return { r, c }; };
const HOME = find('H'), START = find('S');
const POSTS = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (MAP[r][c] === 'f') POSTS.push({ r, c });
const walkable = (r, c) => { const t = at(r, c); return t === '.' || t === 'H' || t === 'S'; };

let lamp = null; // 你放的燈 {r,c}
const sources = () => [HOME, START, ...POSTS, ...(lamp ? [lamp] : [])];
const lit = (r, c) => sources().some(s => Math.abs(s.r - r) <= 1 && Math.abs(s.c - c) <= 1);

// ---------- 小怯：只走有光的地方 ----------
const D4 = [[-1, 0], [0, -1], [0, 1], [1, 0]];
function bfs(from, ok) { const key = (r, c) => r * C + c, prev = new Map([[key(from.r, from.c), null]]), q = [from], dist = new Map([[key(from.r, from.c), 0]]);
  while (q.length) { const p = q.shift(); for (const [dr, dc] of D4) { const r = p.r + dr, c = p.c + dc, k = key(r, c); if (prev.has(k) || !walkable(r, c) || !ok(r, c)) continue; prev.set(k, p); dist.set(k, dist.get(key(p.r, p.c)) + 1); q.push({ r, c }); } }
  return { prev, dist, key }; }
function pathTo(B, to) { const out = []; let p = to; while (p) { out.unshift(p); p = B.prev.get(B.key(p.r, p.c)); } return out; }
function decide() { // 先看有沒有一路有光的路回家；沒有，就走到最靠近家、還亮著的地方
  const B = bfs(START, lit); if (B.prev.has(B.key(HOME.r, HOME.c))) return { path: pathTo(B, HOME), home: true };
  const toHome = bfs(HOME, () => true); let best = START, bd = 1e9;
  for (const k of B.prev.keys()) { const r = Math.floor(k / C), c = k % C, d = toHome.dist.get(k) ?? 1e9; if (d < bd || (d === bd && B.dist.get(k) < B.dist.get(B.key(best.r, best.c)))) { bd = d; best = { r, c }; } }
  return { path: pathTo(B, best), home: false }; }

const kid = { x: START.c, y: START.r, path: [], i: 0, mood: 'calm', t: 0, step: 0, look: { x: 0, y: -1 }, blink: 2, say: null, sayT: 0, hop: 0, inHouse: 0 };
let phase = 'plan', phaseT = 0, result = null, tries = 0;

// ---------- 畫面大小 ----------
let ts = 40, ox = 0, oy = 0;
function resize() { DPR = Math.min(2.5, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const top = 86, bot = 168; ts = Math.floor(Math.min((W - 24) / C, (H - top - bot) / R)); ox = Math.round((W - ts * C) / 2); oy = Math.round(top + (H - top - bot - ts * R) / 2); }
addEventListener('resize', resize); resize();
const sx = c => ox + (c + 0.5) * ts, sy = r => oy + (r + 0.5) * ts;

// ---------- 聲音（程式合成，很小聲） ----------
let ac = null; const vol = 0.18;
function tone(f, d = 0.12, type = 'sine', v = 1, slide = 0, delay = 0) { if (!ac) return; const t0 = ac.currentTime + delay, o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f * slide), t0 + d);
  a.gain.setValueAtTime(0.0001, t0); a.gain.exponentialRampToValueAtTime(vol * v, t0 + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(a).connect(ac.destination); o.start(t0); o.stop(t0 + d + 0.05); }
const sfx = {
  place: () => { tone(880, 0.25, 'triangle', 0.8); tone(1320, 0.35, 'sine', 0.5, 0, 0.06); },
  take: () => tone(660, 0.14, 'triangle', 0.6, 0.7),
  step: () => tone(300 + Math.random() * 60, 0.06, 'sine', 0.35, 0.8),
  gulp: () => { tone(520, 0.18, 'sine', 0.5, 1.6); },
  cry: () => { for (let i = 0; i < 3; i++) tone(520 - i * 40, 0.28, 'sine', 0.45, 0.82, i * 0.3); },
  home: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.6, 0, i * 0.11)),
  no: () => tone(200, 0.12, 'square', 0.25, 0.8),
};

// ---------- 文字 ----------
const sub = $('sub'), sayEl = $('say'), go = $('go'), tray = $('tray'), trayT = $('trayT');
let sayTimer = 0; function tell(s, t = 0) { sayEl.innerHTML = s; sayEl.classList.toggle('on', !!s); clearTimeout(sayTimer); if (t) sayTimer = setTimeout(() => sayEl.classList.remove('on'), t); }
function bubble(s, t = 2.2) { kid.say = s; kid.sayT = t; }
function setPlan() { phase = 'plan'; phaseT = 0; result = null; Object.assign(kid, { x: START.c, y: START.r, path: [], i: 0, mood: 'calm', hop: 0, inHouse: 0, say: null });
  go.textContent = '出發'; go.classList.remove('calm'); trayUi();
  sub.textContent = '小怯怕黑，只走有光的地方'; tell(lamp ? '按「出發」，看他怎麼走' : '點一格草地，放下燈<br><small style="opacity:.7">再點一次可以拿起來</small>'); }
function trayUi() { tray.classList.toggle('used', !!lamp); tray.classList.toggle('on', !lamp && phase === 'plan'); trayT.textContent = lamp ? '燈 ×0' : '燈 ×1'; }

// ---------- 輸入 ----------
function tileAt(px, py) { const c = Math.floor((px - ox) / ts), r = Math.floor((py - oy) / ts); return r >= 0 && c >= 0 && r < R && c < C ? { r, c } : null; }
cv.addEventListener('pointerdown', e => { if (phase !== 'plan') return; const t = tileAt(e.clientX, e.clientY); if (!t) return;
  if (lamp && lamp.r === t.r && lamp.c === t.c) { lamp = null; sfx.take(); kid.look = { x: t.c - kid.x, y: t.r - kid.y }; bubble('咦……', 1.2); setPlan(); return; }
  if (at(t.r, t.c) !== '.') { sfx.no(); return; }
  const had = !!lamp; lamp = { r: t.r, c: t.c, born: performance.now() }; sfx.place(); kid.look = { x: t.c - kid.x, y: t.r - kid.y }; bubble(had ? '換到那邊？' : '亮、亮了……', 1.4); setPlan(); });
tray.addEventListener('click', () => { if (phase !== 'plan') return; if (lamp) { lamp = null; sfx.take(); setPlan(); } else tell('點一格草地，放下燈'); });
go.addEventListener('click', () => {
  if (phase === 'plan') { const d = decide(); kid.path = d.path; kid.i = 0; result = d.home ? 'home' : 'stuck'; phase = 'walk'; phaseT = 0; tries++; go.textContent = '…'; go.classList.add('calm'); tell(''); trayUi(); bubble(d.path.length > 1 ? '走、走了喔……' : '……', 1.2); return; }
  if (phase === 'done' || phase === 'stuck') setPlan(); });
$('start').addEventListener('click', () => { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } $('cover').classList.add('hide'); setPlan(); bubble('好、好黑……', 2); });

// ---------- 更新 ----------
const flies = Array.from({ length: 16 }, () => ({ s: POSTS.concat([HOME])[Math.floor(Math.random() * (POSTS.length + 1))], a: Math.random() * 7, r: 0.3 + Math.random() * 0.9, sp: 0.3 + Math.random() * 0.6, ph: Math.random() * 7 }));
let last = performance.now(), T = 0;
function update(dt) { T += dt; phaseT += dt; kid.t += dt; if (kid.sayT > 0 && (kid.sayT -= dt) <= 0) kid.say = null;
  if ((kid.blink -= dt) < -0.12) kid.blink = 2 + Math.random() * 2.5;
  const nearDark = D4.some(([dr, dc]) => walkable(Math.round(kid.y) + dr, Math.round(kid.x) + dc) && !lit(Math.round(kid.y) + dr, Math.round(kid.x) + dc));
  if (phase === 'plan') { kid.mood = nearDark ? 'worried' : 'calm'; if (phaseT > 6 && !lamp && !kid.say && Math.random() < dt * 0.15) bubble(['好黑……', '那邊有東西嗎……', '想回家……'][Math.floor(Math.random() * 3)], 1.8); }
  if (phase === 'walk') { const n = kid.path[kid.i + 1];
    if (!n) { if (result === 'home') { phase = 'done'; phaseT = 0; kid.mood = 'happy'; sfx.home(); bubble('到家了！', 2.5); sub.textContent = '到家了'; tell(`${tries === 1 ? '一次就成功。' : `試了 ${tries} 次。`}<br><small style="opacity:.75">這是一個角色、一個房間的樣子。之後會有不同個性的小傢伙，<br>他們的個性就是謎題的解法。</small>`); go.textContent = '再看一次'; go.classList.remove('calm'); }
      else { phase = 'stuck'; phaseT = 0; kid.mood = 'afraid'; bubble('好黑……', 1.6); setTimeout(() => { if (phase === 'stuck') { kid.mood = 'cry'; sfx.cry(); bubble('我、我不敢走……', 2.6); tell('他走到最後一塊亮的地方，就不敢再往前了<br><small style="opacity:.75">把燈拿起來，換個地方試試</small>'); go.textContent = '再試一次'; go.classList.remove('calm'); } }, 1500); }
      return; }
    const sp = 2.1 * (nearDark ? 1.25 : 1), dx = n.c - kid.x, dy = n.r - kid.y, d = Math.hypot(dx, dy); kid.look = { x: dx, y: dy }; kid.mood = nearDark ? 'worried' : 'calm';
    const m = Math.min(d, sp * dt); kid.x += dx / (d || 1) * m; kid.y += dy / (d || 1) * m; kid.step += dt * sp * 2;
    if (d - m < 0.001) { kid.i++; sfx.step(); if (n.r === HOME.r && n.c === HOME.c) kid.inHouse = 0.001; } }
  if (phase === 'done') { kid.hop = Math.abs(Math.sin(phaseT * 6)) * (phaseT < 1.6 ? 1 : 0); if (phaseT > 1.6) kid.inHouse = Math.min(1, kid.inHouse + dt * 1.5); }
}

// ---------- 畫 ----------
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function drawBoard() {
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2a2552'); sky.addColorStop(1, '#141225'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const x = (i * 97.3 % 1) * W, y = (i * 53.7 % 1) * 70 + 10; g.fillStyle = `rgba(255,240,210,${0.25 + 0.25 * Math.sin(T * 1.3 + i)})`; g.fillRect(x, y, 1.6, 1.6); }
  rr(ox - 8, oy - 8, ts * C + 16, ts * R + 16, 18); g.fillStyle = '#1b3324'; g.fill();
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const t = at(r, c), x = ox + c * ts, y = oy + r * ts;
    if (t === '#') continue;
    const v = ((r * 7 + c * 13) % 5) / 5; rr(x + 1.5, y + 1.5, ts - 3, ts - 3, ts * 0.18); g.fillStyle = `hsl(${118 + v * 10},${38 + v * 8}%,${40 + v * 5}%)`; g.fill();
    g.fillStyle = 'rgba(20,60,25,.35)'; for (let k = 0; k < 4; k++) { const px = x + ((k * 37 + r * 11 + c * 23) % 100) / 100 * ts * 0.8 + ts * 0.1, py = y + ((k * 53 + r * 29 + c * 7) % 100) / 100 * ts * 0.8 + ts * 0.1; g.fillRect(px, py, 2, 3.5); } }
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (at(r, c) === '#' && !(r === HOME.r && c === HOME.c)) bush(sx(c), sy(r), r * 7 + c);
  mushroom(ox + START.c * ts + ts * 0.18, oy + START.r * ts + ts * 0.8);
}
function mushroom(x, y) { const k = ts * 0.13, b = 0.75 + Math.sin(T * 2.2) * 0.15; g.fillStyle = '#e8e0c8'; g.fillRect(x - k * 0.25, y - k * 0.6, k * 0.5, k * 0.8); g.fillStyle = `rgba(140,230,255,${b})`; g.beginPath(); g.ellipse(x, y - k * 0.6, k * 0.75, k * 0.5, 0, Math.PI, 0); g.fill(); const gr = g.createRadialGradient(x, y - k, 1, x, y - k, ts * 0.6); gr.addColorStop(0, `rgba(140,230,255,${0.25 * b})`); gr.addColorStop(1, 'rgba(140,230,255,0)'); g.fillStyle = gr; g.fillRect(x - ts, y - ts, ts * 2, ts * 2); }
function bush(x, y, s) { const k = ts * 0.24; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + s, px = x + Math.cos(a) * k * 0.9, py = y + Math.sin(a) * k * 0.7; g.beginPath(); g.arc(px, py, k * 1.05, 0, 7); g.fillStyle = i % 2 ? '#1f4a2a' : '#26592f'; g.fill(); }
  g.beginPath(); g.arc(x - k * 0.3, y - k * 0.4, k * 0.9, 0, 7); g.fillStyle = '#2f6b38'; g.fill(); }
function house() { const x = sx(HOME.c), y = sy(HOME.r) + ts * 0.18, w = ts * 0.9, h = ts * 0.62, glow = phase === 'done' ? 0.6 + 0.4 * Math.min(1, phaseT) : 0.35;
  const gl = g.createRadialGradient(x, y, 2, x, y, ts * 1.6); gl.addColorStop(0, `rgba(255,200,110,${0.35 * glow})`); gl.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gl; g.fillRect(x - ts * 2, y - ts * 2, ts * 4, ts * 4);
  rr(x - w / 2, y - h / 2, w, h, 6); g.fillStyle = '#8a5a3c'; g.fill();
  g.beginPath(); g.moveTo(x - w * 0.62, y - h / 2 + 2); g.lineTo(x, y - h / 2 - ts * 0.42); g.lineTo(x + w * 0.62, y - h / 2 + 2); g.closePath(); g.fillStyle = '#b5483a'; g.fill();
  rr(x - w * 0.3, y - h * 0.18, w * 0.22, h * 0.26, 3); g.fillStyle = `rgba(255,214,120,${0.6 + glow * 0.4})`; g.fill();
  rr(x + w * 0.06, y - h * 0.05, w * 0.26, h * 0.55, 4); g.fillStyle = phase === 'done' && kid.inHouse > 0 ? '#ffd27a' : '#4a2e20'; g.fill(); }
function post(p) { const x = sx(p.c), y = sy(p.r); g.fillStyle = '#3a3a48'; g.fillRect(x - 2.5, y - ts * 0.3, 5, ts * 0.62); g.beginPath(); g.ellipse(x, y + ts * 0.32, ts * 0.16, ts * 0.06, 0, 0, 7); g.fill();
  const f = 0.85 + Math.sin(T * 3 + p.c) * 0.08; rr(x - ts * 0.11, y - ts * 0.46, ts * 0.22, ts * 0.2, 4); g.fillStyle = `rgba(255,220,140,${f})`; g.fill(); }
function lampDraw(p, x = sx(p.c), y = sy(p.r), s = 1) { const age = p.born ? Math.min(1, (performance.now() - p.born) / 300) : 1, k = ts * 0.32 * s * (0.6 + 0.4 * age);
  g.fillStyle = '#5a4630'; rr(x - k * 0.55, y + k * 0.55, k * 1.1, k * 0.25, 3); g.fill();
  g.fillStyle = `rgba(255,214,120,${0.85 + Math.sin(T * 4) * 0.1})`; rr(x - k * 0.42, y - k * 0.5, k * 0.84, k * 1.05, k * 0.3); g.fill();
  g.strokeStyle = '#5a4630'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - k * 0.5, k * 0.3, Math.PI, 0); g.stroke();
  g.fillStyle = '#fff3c8'; g.beginPath(); g.ellipse(x, y + k * 0.02, k * 0.13, k * 0.24, 0, 0, 7); g.fill(); }
const shade = Array.from({ length: R * C }, () => 0.8);
function darkness(dt) { // 照規則畫：亮的格子就是亮的，暗的格子就是暗的（換燈時慢慢變）
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const k = r * C + c, want = lit(r, c) ? 0 : at(r, c) === '#' ? 0.55 : 0.78; shade[k] += (want - shade[k]) * Math.min(1, dt * 6);
    if (shade[k] < 0.01) continue; g.fillStyle = `rgba(10,10,32,${shade[k]})`; rr(ox + c * ts, oy + r * ts, ts, ts, ts * 0.12); g.fill(); }
  for (const s of sources()) { if (s === START) continue; const x = sx(s.c), y = sy(s.r), gr = g.createRadialGradient(x, y, 2, x, y, ts * 1.6); gr.addColorStop(0, 'rgba(255,200,110,.20)'); gr.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gr; g.fillRect(x - ts * 2, y - ts * 2, ts * 4, ts * 4); } }
function fireflies(dt) { for (const f of flies) { f.a += f.sp * dt; const x = sx(f.s.c) + Math.cos(f.a + f.ph) * f.r * ts, y = sy(f.s.r) + Math.sin(f.a * 1.3) * f.r * ts * 0.7 - ts * 0.2, b = 0.4 + 0.6 * Math.abs(Math.sin(T * 2 + f.ph));
  g.fillStyle = `rgba(230,255,150,${b})`; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); g.fillStyle = `rgba(230,255,150,${b * 0.15})`; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } }

function drawKid() { if (kid.inHouse >= 1) return;
  const s = ts * 0.62 * (1 - kid.inHouse * 0.6), walking = phase === 'walk', ph = kid.step * Math.PI;
  let x = sx(kid.x), y = sy(kid.y) + ts * 0.08 - kid.hop * ts * 0.22 - (walking ? Math.abs(Math.sin(ph)) * ts * 0.05 : 0);
  const afraid = kid.mood === 'afraid' || kid.mood === 'cry', worried = kid.mood === 'worried';
  if (afraid) x += Math.sin(T * 47) * 1.4; else if (worried) x += Math.sin(T * 31) * 0.6;
  const sq = walking ? 1 + Math.sin(ph * 2) * 0.05 : 1 + Math.sin(T * 2.4) * 0.025, bw = s * 0.5 / sq, bh = s * 0.46 * sq;
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(sx(kid.x), sy(kid.y) + ts * 0.3, s * 0.36, s * 0.1, 0, 0, 7); g.fill();
  // 腳
  g.fillStyle = '#4f72a8'; for (const k of [-1, 1]) { const lift = walking ? Math.max(0, Math.sin(ph + (k > 0 ? Math.PI : 0))) * s * 0.07 : 0; g.beginPath(); g.ellipse(x + k * s * 0.17, y + bh * 0.88 - lift, s * 0.12, s * 0.075, 0, 0, 7); g.fill(); }
  // 身體
  const body = g.createRadialGradient(x - bw * 0.35, y - bh * 0.45, s * 0.05, x, y, s * 0.62); body.addColorStop(0, '#d6e8ff'); body.addColorStop(0.55, '#9cc4f2'); body.addColorStop(1, '#6a94d0');
  g.fillStyle = body; g.beginPath(); g.ellipse(x, y, bw, bh, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,60,110,.35)'; g.lineWidth = 1.5; g.stroke();
  // 頭上的小芽
  g.strokeStyle = '#5aa05a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y - bh * 0.95); g.quadraticCurveTo(x + s * 0.02, y - bh * 1.2, x + s * 0.06, y - bh * 1.28); g.stroke();
  g.fillStyle = '#7cc46a'; g.beginPath(); g.ellipse(x + s * 0.12, y - bh * 1.3, s * 0.09, s * 0.045, -0.5 + (afraid ? Math.sin(T * 30) * 0.3 : Math.sin(T * 2) * 0.15), 0, 7); g.fill();
  // 臉
  const L = Math.hypot(kid.look.x, kid.look.y) || 1, lx = kid.look.x / L, ly = kid.look.y / L, ey = y - bh * 0.12, blink = kid.blink < 0;
  g.fillStyle = 'rgba(255,140,160,.45)'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(x + k * bw * 0.6, ey + s * 0.12, s * 0.07, s * 0.04, 0, 0, 7); g.fill(); }
  if (kid.mood === 'happy') { g.strokeStyle = '#26324e'; g.lineWidth = 2.4; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * s * 0.13, ey + s * 0.02, s * 0.06, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    g.fillStyle = '#7a2e3a'; g.beginPath(); g.arc(x, ey + s * 0.12, s * 0.08, 0, Math.PI); g.fill(); }
  else { const er = afraid ? 1.12 : 1; for (const k of [-1, 1]) { const ex = x + k * s * 0.13; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, s * 0.085 * er, s * 0.1 * er * (blink ? 0.12 : 1), 0, 0, 7); g.fill();
      if (!blink) { g.fillStyle = '#1d2238'; g.beginPath(); g.arc(ex + lx * s * 0.03, ey + ly * s * 0.035, s * (afraid ? 0.032 : 0.045), 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + lx * s * 0.03 - s * 0.015, ey + ly * s * 0.035 - s * 0.018, s * 0.012, 0, 7); g.fill(); } }
    // 眉毛：怕的時候往中間翹
    g.strokeStyle = '#2b3a5e'; g.lineWidth = 2; const up = afraid ? 0.07 : worried ? 0.05 : 0.025; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x + k * s * 0.2, ey - s * 0.12); g.lineTo(x + k * s * 0.07, ey - s * (0.12 + up)); g.stroke(); }
    g.strokeStyle = '#2b3a5e'; g.lineWidth = 2; g.beginPath();
    if (kid.mood === 'cry') { g.arc(x, ey + s * 0.2, s * 0.06, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.fillStyle = 'rgba(150,210,255,.85)'; for (const k of [-1, 1]) { const tt = (T * 1.6 + (k > 0 ? 0.5 : 0)) % 1; g.beginPath(); g.ellipse(x + k * s * 0.15, ey + s * 0.08 + tt * s * 0.22, s * 0.02, s * 0.035, 0, 0, 7); g.fill(); } }
    else if (afraid) { g.ellipse(x, ey + s * 0.15, s * 0.03, s * 0.04, 0, 0, 7); g.stroke(); }
    else { const w2 = s * 0.08; g.moveTo(x - w2, ey + s * 0.15); for (let i = 1; i <= 4; i++) g.lineTo(x - w2 + i * w2 / 2, ey + s * 0.15 + (i % 2 ? -1 : 1) * s * (worried ? 0.018 : 0.006)); g.stroke(); } }
  if (afraid || (worried && Math.sin(T * 1.7) > 0.3)) { g.fillStyle = 'rgba(170,220,255,.9)'; const dx2 = x + bw * 0.85, dy2 = y - bh * 0.6 + (T * 18 % 8); g.beginPath(); g.moveTo(dx2, dy2 - s * 0.07); g.quadraticCurveTo(dx2 + s * 0.05, dy2, dx2, dy2 + s * 0.03); g.quadraticCurveTo(dx2 - s * 0.05, dy2, dx2, dy2 - s * 0.07); g.fill(); }
  if (phase === 'plan') { g.font = `bold ${Math.round(ts * 0.22)}px sans-serif`; g.textAlign = 'center'; g.fillStyle = 'rgba(255,246,232,.85)'; g.fillText('小怯', sx(kid.x), sy(kid.y) + ts * 0.5); }
  if (kid.say) { const fs = Math.max(13, Math.round(ts * 0.26)); g.font = `bold ${fs}px sans-serif`; const tw = g.measureText(kid.say).width + 18, bx = Math.min(W - tw / 2 - 6, Math.max(tw / 2 + 6, x)), by = y - bh - s * 0.55;
    g.fillStyle = 'rgba(255,248,236,.95)'; rr(bx - tw / 2, by - fs, tw, fs * 1.6, 10); g.fill(); g.beginPath(); g.moveTo(x - 5, by + fs * 0.6 - 1); g.lineTo(x + 5, by + fs * 0.6 - 1); g.lineTo(x, by + fs * 0.6 + 7); g.fill();
    g.fillStyle = '#3a2a40'; g.textAlign = 'center'; g.fillText(kid.say, bx, by + fs * 0.28); }
  if (phase === 'done' && phaseT < 2.2) for (let i = 0; i < 3; i++) { const tt = (phaseT * 0.8 + i * 0.33) % 1; g.fillStyle = `rgba(255,120,150,${1 - tt})`; heart(x + (i - 1) * s * 0.35, y - bh - tt * s * 0.9, s * 0.09); } }
function heart(x, y, k) { g.beginPath(); g.moveTo(x, y + k); g.bezierCurveTo(x - k * 2, y - k * 0.4, x - k * 0.6, y - k * 1.8, x, y - k * 0.6); g.bezierCurveTo(x + k * 0.6, y - k * 1.8, x + k * 2, y - k * 0.4, x, y + k); g.fill(); }
function hover() { if (phase !== 'plan' || lamp) return; const a = 0.25 + 0.2 * Math.sin(T * 3); for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (at(r, c) === '.' && !lit(r, c)) { g.strokeStyle = `rgba(255,210,122,${a * 0.5})`; g.lineWidth = 1.5; rr(ox + c * ts + 4, oy + r * ts + 4, ts - 8, ts - 8, ts * 0.16); g.stroke(); } }

// 托盤上的燈
(() => { const ic = $('lampIcon'), o = ic.getContext('2d'); o.scale(2, 2); const x = 17, y = 18, k = 12; o.fillStyle = '#5a4630'; o.fillRect(x - k * 0.55, y + k * 0.55, k * 1.1, k * 0.25); o.fillStyle = '#ffd678'; o.beginPath(); o.roundRect(x - k * 0.42, y - k * 0.5, k * 0.84, k * 1.05, k * 0.3); o.fill(); o.strokeStyle = '#5a4630'; o.lineWidth = 2; o.beginPath(); o.arc(x, y - k * 0.5, k * 0.3, Math.PI, 0); o.stroke(); o.fillStyle = '#fff3c8'; o.beginPath(); o.ellipse(x, y, k * 0.13, k * 0.24, 0, 0, 7); o.fill(); })();

function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt);
  g.clearRect(0, 0, W, H); drawBoard(); house(); POSTS.forEach(post); if (lamp) lampDraw(lamp); darkness(dt); hover(); fireflies(dt); if (lamp) lampDraw(lamp); POSTS.forEach(post); drawKid();
  requestAnimationFrame(frame); }
requestAnimationFrame(frame);
window.__wh = { kid, decide, get phase() { return phase; }, setLamp: (r, c) => { lamp = { r, c }; setPlan(); } };
