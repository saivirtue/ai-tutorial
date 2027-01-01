// 規則：沒有畫面、沒有聲音，瀏覽器和背景模擬共用。每一步固定 1/60 秒。
import * as M from './map.js'; import * as Y from './ferryfoes.js';
const { T, CELL, GW } = M, TAU = Math.PI * 2, hypot = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const DT = 1 / 60;
export const XP = [0, 0, 30, 84, 160, 260, 380, 520, 680, 860, 1060, 1280], maxLv = S => S.flag.boss2 ? 11 : S.flag.boss ? 8 : 5;
export const hpOf = l => 10 + Math.round(10 * ((l - 1) / 19) ** .7), atkOf = l => 10 * (1 + (l - 1) * .035); // 血量單位是半顆心。20 級約 2 倍血、1.6 倍攻擊
export const P = { r: 5, sp: 76, reach: 21, lunge: 20, cd: .4, dodge: .3, dsp: 205, dcd: .62, cry: 7, sink: 5, rise: 3 };
export const KIND = {
  soot: { hp: 24, r: 6, xp: 3, see: 74 }, weasel: { hp: 34, r: 6, xp: 5, see: 40 }, crow: { hp: 22, r: 6, xp: 4, see: 92 }, pump: { hp: 62, r: 8, xp: 7, see: 44 }, scare: { hp: 70, r: 8, xp: 10, see: 40 }, lurk: { hp: 34, r: 6, xp: 6, see: 46 }, cock: { hp: 680, r: 17, xp: 0, see: 999 }, ...Y.KIND2
};
export const fresh = () => ({ v: 1, lv: 1, xp: 0, fire: 'start', bread: 1, flag: {}, hold: null, home: {}, chicks: [0, 0, 0], beat: [], deaths: 0, rests: 0, time: 0, meal: 0 });

let seed = 1; export const setSeed = s => { seed = s >>> 0 || 1; };
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, rr = (a, b) => a + rnd() * (b - a);

export function make(S) {
  const G = { S, t: 0, nx: 0, ev: [], foes: [], shots: [], rings: [], drops: [], bubs: [], logs: [], tide: null, boss: null, wheat: M.wheat(), grid: null, cut: 0, still: 0, p: null, chicks: [] };
  G.wi = new Map(); G.wheat.forEach(w => { const k = (w.y >> 4) * 200 + (w.x >> 4); if (!G.wi.has(k)) G.wi.set(k, []); G.wi.get(k).push(w); });
  regrid(G); const f = M.FIRES.find(q => q.id === S.fire) || M.FIRES[0];
  G.p = { x: f.x, y: f.y + 17, vx: 0, vy: 0, fx: 0, fy: 1, hp: hpOf(S.lv) + S.meal, st: 'idle', tm: 0, cd: 0, dcd: 0, inv: 0, heavy: 0, cry: 0, sink: 0, deep: false, flash: 0, walk: 0, hit: null, kx: 0, ky: 0 };
  spawn(G); placeChicks(G); return G;
}
export const regrid = G => { const f = G.S.flag; const o = G.open = { gate: f.gate, arena: f.arena || f.boss, lane: f.boss, bridge: f.bridge, pier: f.bridge || f.boss2 }; if (G.boss && !G.boss.dead) G.boss.k === 'toad' ? o.pier = 0 : o.arena = 0; G.grid = M.solids(o); };
export const maxHp = G => hpOf(G.S.lv) + G.S.meal;
export const maxBread = S => 1 + (S.flag.pouch ? 1 : 0) + (S.flag.bells3 ? 1 : 0);
export function spawn(G) {
  const S = G.S; G.foes = []; G.shots = []; G.rings = []; G.drops = []; G.bubs = []; G.logs = []; G.tide = null;
  M.FOES.forEach((f, i) => { if (S.beat.includes(i)) return; if (f.g === 'mill' && S.flag.mill) return; if (f.g === 'lock' && S.flag.wheel) return; if (f.z === 0 && S.home.cock || f.z === 2 && S.home.toad) return; G.foes.push(foe(f.k, f.x, f.y, i, f.g)); });
}
function foe(k, x, y, i = -1, g) { const K = KIND[k]; return { k, x, y, hx: x, hy: y, i, g, hp: K.hp, max: K.hp, r: K.r, st: k === 'crow' ? 'perch' : k === 'weasel' || k === 'lurk' ? 'hide' : k === 'pump' || k === 'scare' ? 'sleep' : 'idle', tm: rr(0, 1), fx: rnd() < .5 ? 1 : -1, fy: 0, z: 0, kx: 0, ky: 0, flash: 0, tele: null, n: 0, tx: 0, ty: 0, vx: 0, vy: 0, seen: 0 }; }
function placeChicks(G) { G.chicks = M.CHICKS.map((c, i) => ({ i, x: c.x, y: c.y, st: G.S.chicks[i] === 2 ? 'home' : G.S.chicks[i] ? 'follow' : 'sleep', walk: 0, fx: 1 })); for (const c of G.chicks) if (c.st === 'follow') { c.x = G.p.x - 8 - c.i * 5; c.y = G.p.y + 4; } }

// ---------- 碰撞 ----------
export const wall = (G, x, y, r = 4) => { const a = (x - r) / CELL | 0, b = (x + r) / CELL | 0, c = (y - r * .7) / CELL | 0, d = (y + r * .7) / CELL | 0; const sink = r === 4.1; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const g = G.grid[j * GW + i]; if (g && !(sink && g === 3)) return true; } return false; }; // 4.1：變重的人，深水也走得下去
function move(G, o, dx, dy, r = o.sink > 0 ? 4.1 : 4) { let hit = false; const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2)); for (let k = 0; k < n; k++) { const a = dx / n, b = dy / n; if (a) { if (!wall(G, o.x + a, o.y, r)) o.x += a; else { hit = true; if (Math.abs(b) < Math.abs(a) * .5 && o === G.p) { if (!wall(G, o.x + a, o.y - 4, r)) o.y -= .6; else if (!wall(G, o.x + a, o.y + 4, r)) o.y += .6; } } } if (b) { if (!wall(G, o.x, o.y + b, r)) o.y += b; else { hit = true; if (Math.abs(a) < Math.abs(b) * .5 && o === G.p) { if (!wall(G, o.x - 4, o.y + b, r)) o.x -= .6; else if (!wall(G, o.x + 4, o.y + b, r)) o.x += .6; } } } } return hit; }
const near = (G, x, y, r, f) => { for (let j = (y - r) >> 4; j <= (y + r) >> 4; j++) for (let i = (x - r) >> 4; i <= (x + r) >> 4; i++) { const a = G.wi.get(j * 200 + i); if (a) for (const w of a) if (!w.cut && hypot(w.x - x, w.y - y) < r) f(w); } };
export const inWheat = (G, x, y) => { let n = 0; near(G, x, y, 9, () => n++); return n > 1; };
const hidden = f => f.st === 'hide';
const ev = (G, k, o = {}) => G.ev.push({ k, ...o });

// ---------- 玩家 ----------
export function hurt(G, n, x, y, why) {
  const p = G.p; if (p.deep) return false; if (p.st === 'down' || p.inv > 0 || p.st === 'dodge' || p.flash > 0) { if (p.st === 'dodge' && !p.slip) { p.slip = 1; ev(G, 'slip', { x: p.x, y: p.y }); } return false; }
  p.hp -= n; p.flash = .9; p.st = 'hurt'; p.tm = .12; const d = hypot(p.x - x, p.y - y) || 1, kb = p.sink > 0 ? 0 : 150; p.kx = (p.x - x) / d * kb; p.ky = (p.y - y) / d * kb; p.hit = null; ev(G, 'hurt', { n, x: p.x, y: p.y, why });
  if (p.hp <= 0) { p.hp = 0; p.st = 'down'; p.tm = 0; G.S.deaths++; ev(G, 'down', { why }); } return true;
}
function strike(G) {
  const p = G.p, big = p.hit.big, R = P.reach + (big ? 7 : 0), a = Math.atan2(p.fy, p.fx), A = big ? 2.3 : 1.25; let n = 0;
  const inArc = (x, y, r) => { const d = hypot(x - p.x, y - p.y); if (d > R + r) return false; if (d < r + 5) return true; let q = Math.abs(Math.atan2(y - p.y, x - p.x) - a) % TAU; if (q > Math.PI) q = TAU - q; return q < A + r / d * .6; };
  for (const f of G.foes) if (!f.dead && f.z < 14 && inArc(f.x, f.y, f.r) && !p.hit.done.includes(f)) { p.hit.done.push(f); damage(G, f, atkOf(G.S.lv) * (big ? 2 : 1), p.x, p.y, big); n++; }
  near(G, p.x + p.fx * 9, p.y + p.fy * 9, big ? 24 : 17, w => { w.cut = 1; G.cut++; if (!(G.cut % 3)) ev(G, 'chaff', { x: w.x, y: w.y }); n = n || .1; });
  for (const s of G.shots) if (!s.dead && inArc(s.x, s.y, 4)) { s.dead = 1; ev(G, 'chaff', { x: s.x, y: s.y }); }
  for (const b of G.bubs) if (!b.back && inArc(b.x, b.y, b.r)) { b.back = 1; b.t = 3; ev(G, 'pong', { x: b.x, y: b.y }); n++; }
  return n;
}
export const BOSS = new Set(['cock', 'toad']), OPEN = new Set(['stuck', 'dizzy']); // 露出空檔：這時候打特別痛
function damage(G, f, n, x, y, big) {
  let hard = false; if (f.k === 'pump' && f.st !== 'dizzy') { n *= .4; hard = true; } if (f.k === 'pump' && f.st === 'dizzy') n *= 1.4; if (BOSS.has(f.k) && OPEN.has(f.st)) n *= 1.5; if (f.k === 'crab') { if (f.st === 'stuck' || f.st === 'stun') n *= 1.4; else { n *= .35; hard = true; } }
  f.hp -= n; f.flash = .1; f.bar = 3; const d = hypot(f.x - x, f.y - y) || 1, k = BOSS.has(f.k) || f.k === 'crab' ? 0 : f.k === 'scare' ? (big ? 110 : 30) : f.k === 'pump' ? (f.st === 'roll' ? 0 : 50) : big ? 210 : 120; f.kx = (f.x - x) / d * k; f.ky = (f.y - y) / d * k;
  ev(G, hard ? 'clunk' : 'hit', { x: f.x, y: f.y - f.z, big, f: f.k });
  if (f.hp <= 0) return kill(G, f);
  if (f.st === 'sleep') wake(G, f); if (hidden(f)) pop(G, f);
  if (big && !BOSS.has(f.k) && f.k !== 'pump' && !hard) { f.tele = null; f.st = 'stun'; f.tm = .5; f.z = 0; }
}
function gain(G, n) { const S = G.S; if (S.lv >= maxLv(S)) { S.xp = Math.min(S.xp + n, XP[S.lv + 1] || 1e9); return; } S.xp += n; while (S.lv < maxLv(S) && S.xp >= XP[S.lv + 1]) { S.lv++; G.p.hp = Math.min(maxHp(G), G.p.hp + 3); ev(G, 'level', { lv: S.lv }); } }
function kill(G, f) {
  f.dead = 1; f.tele = null; if (BOSS.has(f.k)) return fell(G, f); ev(G, 'kill', { x: f.x, y: f.y, f: f.k }); if (f.i >= 0) G.S.beat.push(f.i); gain(G, KIND[f.k].xp);
  if (f.g === 'mill' && !G.S.flag.mill && !G.foes.some(q => q.g === 'mill' && !q.dead)) { G.S.flag.mill = 1; ev(G, 'mill'); }
  if (f.g === 'lock' && !G.S.flag.wheel && !G.foes.some(q => q.g === 'lock' && !q.dead)) { G.S.flag.wheel = 1; ev(G, 'wheel'); }
}
const wake = (G, f) => { f.st = f.k === 'pump' ? 'aim' : 'rouse'; f.tm = f.k === 'pump' ? .7 : .55; ev(G, 'wake', { x: f.x, y: f.y, f: f.k }); };
const pop = (G, f) => { f.st = 'stun'; f.tm = .5; f.seen = 1; ev(G, 'pop', { x: f.x, y: f.y }); };

export function cry(G) { // 雞鳴：躲著的現形、頓一下；睡著的也醒了
  const p = G.p; p.cry = P.cry; p.st = 'cry'; p.tm = .55; p.hit = null; ev(G, 'cry', { x: p.x, y: p.y }); G.rings.push({ x: p.x, y: p.y, r: 4, v: 330, max: 124, mine: 1 });
  for (const f of G.foes) { if (f.dead) continue; const d = hypot(f.x - p.x, f.y - p.y); if (d < 104 && !BOSS.has(f.k)) { if (f.st === 'sleep') wake(G, f); else { if (hidden(f)) ev(G, 'pop', { x: f.x, y: f.y }); f.seen = 1; f.tele = null; f.st = 'stun'; f.tm = 1.5; f.z = 0; } } else if (d < 150 && f.st === 'sleep') wake(G, f); }
  G.chicks.forEach(c => { if (c.st === 'sleep' && hypot(c.x - p.x, c.y - p.y) < 130) { c.st = 'follow'; G.S.chicks[c.i] = 1; ev(G, 'chick', { x: c.x, y: c.y, n: G.S.chicks.filter(Boolean).length }); } });
}
export function sink(G) { // 蟾蜍的火：變得很重。水推不動、走得下深水，但是滾不動
  const p = G.p; p.sink = P.sink; p.st = 'cry'; p.tm = .3; p.hit = null; ev(G, 'sink', { x: p.x, y: p.y }); G.rings.push({ x: p.x, y: p.y, r: 4, v: 200, max: 56, mine: 1 });
  for (const f of G.foes) if (!f.dead && !BOSS.has(f.k) && f.z < 10 && !hidden(f) && f.st !== 'sleep' && hypot(f.x - p.x, f.y - p.y) < 54) { f.tele = null; f.st = 'stun'; f.tm = 1.2; f.z = 0; }
}
export function eat(G) { const p = G.p; if (G.S.bread < 1 || p.hp >= maxHp(G) || p.st === 'down') return false; G.S.bread--; p.hp = Math.min(maxHp(G), p.hp + 5); ev(G, 'eat', { x: p.x, y: p.y }); return true; }
export function rest(G, id) { const S = G.S; S.fire = id; S.beat = []; S.rests++; S.bread = maxBread(S); G.p.hp = maxHp(G); for (const w of G.wheat) w.cut = 0; spawn(G); ev(G, 'rest', { id }); }
export function revive(G) { const S = G.S; S.beat = []; if (G.boss && !G.boss.dead) S.tired = (S.tired || 0) + 1; S.bread = maxBread(S); S.meal = 0; if (S.home.cock) S.meal = 2; G.boss = null; S.flag.arena = S.flag.pier = 0; for (const w of G.wheat) w.cut = 0; const f = M.FIRES.find(q => q.id === S.fire); Object.assign(G.p, { x: f.x, y: f.y + 17, hp: maxHp(G), st: 'idle', tm: 0, flash: 1, hit: null, kx: 0, ky: 0, fx: 0, fy: 1, cd: 0, dcd: 0, sink: 0, deep: false }); regrid(G); spawn(G); placeChicks(G); }

function player(G, I) {
  const p = G.p, S = G.S; p.cd -= DT; p.dcd -= DT; p.inv -= DT; p.flash -= DT; p.heavy -= DT; p.cry -= DT; p.tm -= DT;
  const c0 = G.grid[(p.y / CELL | 0) * GW + (p.x / CELL | 0)]; p.deep = c0 === 3 && p.sink > 0; if (p.sink > 0) { if (p.deep) p.sink = Math.max(p.sink, .6); else { p.sink -= DT; if (p.sink <= 0) { if (wall(G, p.x, p.y)) p.sink = .1; else { p.sink = 0; p.cry = P.rise; ev(G, 'rise', { x: p.x, y: p.y }); } } } }
  const cu = p.sink > 0 || p.st === 'dodge' || p.st === 'down' ? null : G.tide && G.tide.w <= 0 ? G.tide : M.current(p.x, p.y); p.wet = !!cu; if (cu) move(G, p, cu.vx * DT, cu.vy * DT);
  if (p.st === 'down') return; let m = hypot(I.mx, I.my), ux = 0, uy = 0; if (m > .12) { ux = I.mx / m; uy = I.my / m; m = Math.min(1, m); } else m = 0;
  if (Math.abs(p.kx) + Math.abs(p.ky) > 4) { move(G, p, p.kx * DT, p.ky * DT); p.kx *= .86; p.ky *= .86; }
  if (p.st === 'hurt' || p.st === 'cry') { if (p.tm > 0) return; p.st = 'idle'; }
  if (I.dodge && p.sink > 0 && p.dcd <= 0) { p.dcd = .5; ev(G, 'nododge', { x: p.x, y: p.y }); } else if (I.dodge && p.dcd <= 0 && p.st !== 'dodge') { let dx = I.dx || ux, dy = I.dy || uy; const d = hypot(dx, dy); if (d < .1) { dx = p.fx; dy = p.fy; } else { dx /= d; dy /= d; } p.st = 'dodge'; p.tm = P.dodge; p.dcd = P.dcd; p.slip = 0; p.hit = null; p.fx = dx; p.fy = dy; ev(G, 'dodge', { x: p.x, y: p.y }); }
  if (p.st === 'dodge') { move(G, p, p.fx * P.dsp * DT, p.fy * P.dsp * DT); if (p.tm <= 0) { p.st = 'idle'; p.inv = .08; if (p.slip) p.heavy = .9; } return; }
  if (I.cry && S.hold === 'cock' && p.cry <= 0) return cry(G); if (I.cry && S.hold === 'toad') { if (p.sink > 0) { if (!p.deep) p.sink = Math.min(p.sink, .01); } else if (p.cry <= 0) return sink(G); } if (I.eat) eat(G);
  // 打：走路的時候手完全聽你的；一放開，就打圈住的那一隻。差一點搆不到會自己跨一步
  const T0 = G.aim = target(G); if (p.hit) { p.hit.t += DT; if (p.hit.go > 0 && !m) { const q = p.hit.to, d = hypot(q.x - p.x, q.y - p.y); if (d > q.r + 11) move(G, p, (q.x - p.x) / d * 250 * DT, (q.y - p.y) / d * 250 * DT); p.hit.go -= DT; } if (p.hit.t > .07 && p.hit.t < .19) strike(G); if (p.hit.t > .28 || (m && p.hit.t > .19)) p.hit = null; }
  if (!p.hit && p.cd <= 0 && (I.swing || (!m && T0))) {
    const near1 = T0 && (!m || hypot(T0.x - p.x, T0.y - p.y) - T0.r < P.reach); if (near1) { const d = hypot(T0.x - p.x, T0.y - p.y) || 1; p.fx = (T0.x - p.x) / d; p.fy = (T0.y - p.y) / d; } else if (m) { p.fx = ux; p.fy = uy; } const big = p.heavy > 0 || (near1 && T0.st === 'sleep'); p.heavy = 0; p.hit = { t: 0, big, done: [], to: near1 ? T0 : null, go: near1 ? .09 : 0 }; p.cd = P.cd; ev(G, big ? 'swingb' : 'swing', { x: p.x, y: p.y }); }
  if (m) { const s = (p.sink > 0 ? p.deep ? 66 : 52 : P.sp) * m; move(G, p, ux * s * DT, uy * s * DT); if (!p.hit || p.hit.t > .12) { p.fx = ux; p.fy = uy; } p.walk += s * DT; p.st = 'walk'; } else p.st = 'idle';
}
// 現在放開會打到誰：最近的那一隻。睡著的要走到身邊才算
export function target(G) { const p = G.p; let b = null, bd = 1e9; for (const f of G.foes) { if (f.dead || hidden(f) || f.z > 14 || f.st === 'sit') continue; const d = hypot(f.x - p.x, f.y - p.y) - f.r; if (d < P.reach - 2 + (f.st === 'sleep' ? 0 : P.lunge) && d < bd) { b = f; bd = d; } } for (const q of G.bubs) if (!q.back) { const d = hypot(q.x - p.x, q.y - p.y) - q.r; if (d < P.reach - 2 && d < bd) { b = q; bd = d; } } return b; }
// ---------- 敵人 ----------
const BUSY = new Set(['wind', 'air', 'aim', 'dash', 'dive', 'roll', 'sweep', 'charge']);
const turn = (G, f) => { if (f.sum) return true; if (G.t < G.nx) return false; for (const q of G.foes) if (q !== f && !q.dead && BUSY.has(q.st) && hypot(q.x - G.p.x, q.y - G.p.y) < 170) return false; G.nx = G.t + .3; return true; }; // 一次只有一隻出手，才看得懂也閃得開
const aim = (f, p) => { const d = hypot(p.x - f.x, p.y - f.y) || 1; return [(p.x - f.x) / d, (p.y - f.y) / d, d]; };
function foeStep(G, f) {
  const p = G.p, K = KIND[f.k]; f.tm -= DT; f.flash -= DT; f.bar -= DT; if (Math.abs(f.kx) + Math.abs(f.ky) > 4) { move(G, f, f.kx * DT, f.ky * DT); f.kx *= .86; f.ky *= .86; }
  const [ux, uy, d] = aim(f, p), alive = p.st !== 'down' && !p.deep; if (d > 330 && f.st !== 'roll') return; const go = (s, x = ux, y = uy) => { if (Math.abs(x) > .2) f.fx = Math.sign(x); return move(G, f, x * s * DT, y * s * DT); };
  const home = () => { const h = hypot(f.hx - f.x, f.hy - f.y); if (h > 6) go(34, (f.hx - f.x) / h, (f.hy - f.y) / h); return h; }, far = hypot(f.x - f.hx, f.y - f.hy) > 190;
  if (f.st === 'stun') { if (f.tm <= 0) { f.st = f.k === 'weasel' || f.k === 'lurk' ? 'chase' : f.k === 'crow' ? 'up' : f.k === 'pump' ? 'aim' : 'idle'; f.tm = f.k === 'pump' ? .7 : .2; } return; }
  const w2 = F2[f.k]; if (w2) return w2(G, f, H);
  if (f.k === 'soot') {
    if (f.st === 'idle') { if (alive && d < K.see && !far) { f.st = 'hop'; f.tm = .2; } else { f.n = 0; home(); } }
    else if (f.st === 'hop') { if (d > K.see * 1.7 || far || !alive) { f.st = 'idle'; return; } const q = f.tm % .46; if (q > .18) go(52); if (f.tm <= 0) { if (d < 46 && turn(G, f)) { f.st = 'wind'; f.tm = .55; } else f.tm = .46; } }
    else if (f.st === 'wind') { f.fx = Math.sign(ux) || 1; if (f.tm <= .25 && !f.tele) { const q = Math.min(d, 52); f.tx = f.x + ux * q; f.ty = f.y + uy * q; f.tele = { t: 'c', x: f.tx, y: f.ty, r: 12, d: .62, a: 0 }; } if (f.tm <= 0) { f.st = 'air'; f.tm = .38; f.sx = f.x; f.sy = f.y; ev(G, 'jump', { x: f.x, y: f.y }); } }
    else if (f.st === 'air') { const k = 1 - f.tm / .38, x = f.sx + (f.tx - f.sx) * k, y = f.sy + (f.ty - f.sy) * k; f.z = Math.sin(Math.min(1, k) * Math.PI) * 20; if (!wall(G, x, y, 3)) { f.x = x; f.y = y; } if (f.tm <= 0) { f.z = 0; f.tele = null; f.st = 'rest'; f.tm = .85; ev(G, 'land', { x: f.x, y: f.y }); if (hypot(p.x - f.x, p.y - f.y) < 15) hurt(G, 1, f.x, f.y, f.k); } }
    else if (f.tm <= 0) { f.st = 'idle'; }
  } else if (f.k === 'weasel' || f.k === 'lurk') {
    const sp = f.k === 'lurk' ? 190 : 215;
    if (f.st === 'hide') { if (f.k === 'weasel' && !inWheat(G, f.x, f.y)) { f.seen = 1; f.st = 'chase'; f.tm = .5; return; } if (alive && d < K.see && turn(G, f)) { f.st = 'aim'; f.tm = .5; ev(G, 'rustle', { x: f.x, y: f.y }); } }
    else if (f.st === 'aim') { if (f.tm > .24) { f.tx = ux; f.ty = uy; f.fx = Math.sign(ux) || 1; } f.tele = { t: 'l', x: f.x, y: f.y, ux: f.tx, uy: f.ty, len: 72, w: 7, d: .5, a: 1 - f.tm / .5 }; if (f.tm <= 0) { f.st = 'dash'; f.tm = .33; f.tele = null; f.done = 0; f.seen = 1; ev(G, 'dash', { x: f.x, y: f.y }); } }
    else if (f.st === 'dash') { const h = move(G, f, f.tx * sp * DT, f.ty * sp * DT); if (!f.done && hypot(p.x - f.x, p.y - f.y) < 11) f.done = hurt(G, 2, f.x - f.tx * 9, f.y - f.ty * 9, f.k) ? 1 : 0; if (f.tm <= 0 || h) { f.st = 'rest'; f.tm = .8; } }
    else if (f.st === 'rest') { if (f.tm <= 0) { f.st = 'flee'; f.tm = 1.3; } }
    else if (f.st === 'flee') { const a = hypot(f.hx - f.x, f.hy - f.y); if (a > 8) go(84, (f.hx - f.x) / a, (f.hy - f.y) / a); if (a <= 8 || f.tm <= 0) { if (f.k === 'lurk' || inWheat(G, f.x, f.y)) { f.st = 'hide'; f.seen = 0; f.tm = .8; f.hx = f.x; f.hy = f.y; } else { f.st = 'chase'; f.tm = .6; } } }
    else if (f.st === 'chase') { if (d > 130) { f.st = 'flee'; f.tm = 2; } else if (d > 52) go(62); else if (d < 30) go(50, -ux, -uy); if (f.tm <= 0 && d < 66 && alive && turn(G, f)) { f.st = 'aim'; f.tm = .5; } }
  } else if (f.k === 'crow') {
    if (f.st === 'perch') { f.z = 0; if (alive && d < K.see) { f.st = 'up'; f.tm = .5; ev(G, 'caw', { x: f.x, y: f.y }); } }
    else if (f.st === 'up') { f.z += (34 - f.z) * .12; const a = Math.atan2(f.y - p.y, f.x - p.x) + .9 * f.fx * DT * 1.4, R = 64; const x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R * .8; f.x += clamp(x - f.x, -1.5, 1.5); f.y += clamp(y - f.y, -1.5, 1.5); if (d > 210 || !alive) { f.st = 'perch'; f.x = f.hx; f.y = f.hy; f.z = 0; } if (f.tm <= 0 && turn(G, f)) { f.st = 'aim'; f.tm = .62; } }
    else if (f.st === 'aim') { if (f.tm > .22) { f.tx = ux; f.ty = uy; f.len = Math.min(135, d + 46); } f.fx = Math.sign(f.tx) || 1; f.tele = { t: 'l', x: f.x, y: f.y, ux: f.tx, uy: f.ty, len: f.len, w: 7, d: .62, a: 1 - f.tm / .62 }; if (f.tm <= 0) { f.st = 'dive'; f.tele = null; f.done = 0; f.go = 0; ev(G, 'dash', { x: f.x, y: f.y }); } }
    else if (f.st === 'dive') { const s = 235 * DT; f.go += s; f.x += f.tx * s; f.y += f.ty * s; f.z = 34 * Math.max(0, 1 - f.go / (f.len - 46 + 1)); if (!f.done && f.z < 16 && hypot(p.x - f.x, p.y - f.y) < 11) f.done = hurt(G, 1, f.x - f.tx * 9, f.y - f.ty * 9, f.k) ? 1 : 0; if (f.go >= f.len) { f.st = 'rest'; f.tm = 1.15; f.z = 0; if (wall(G, f.x, f.y, 3)) { f.x = f.hx; f.y = f.hy; } } }
    else if (f.tm <= 0) { f.st = 'up'; f.tm = rr(.7, 1.3); ev(G, 'flap', { x: f.x, y: f.y }); }
  } else if (f.k === 'pump') {
    if (f.st === 'sleep') { if (alive && d < K.see) wake(G, f); }
    else if (f.st === 'aim') { if (f.tm > .2) { f.tx = ux; f.ty = uy; } f.fx = Math.sign(f.tx) || 1; f.tele = { t: 'l', x: f.x, y: f.y, ux: f.tx, uy: f.ty, len: 150, w: 10, d: .7, a: 1 - f.tm / .7 }; if (f.tm <= 0) { f.st = 'roll'; f.tm = .95; f.tele = null; f.done = 0; f.n = 0; ev(G, 'roll', { x: f.x, y: f.y }); } }
    else if (f.st === 'roll') { f.n += DT * 1.9; const h = move(G, f, f.tx * 162 * DT, f.ty * 162 * DT, 6); near(G, f.x, f.y, 9, w => { w.cut = 1; }); if (!f.done && hypot(p.x - f.x, p.y - f.y) < 14) f.done = hurt(G, 2, f.x - f.tx * 9, f.y - f.ty * 9, f.k) ? 1 : 0; if (f.tm <= 0 || h) { f.st = 'dizzy'; f.tm = h ? 1.9 : 1.35; ev(G, h ? 'bonk' : 'stop', { x: f.x, y: f.y }); } }
    else if (f.tm <= 0) { if (d < 170 && alive) { if (turn(G, f)) { f.st = 'aim'; f.tm = .7; } } else if (home() < 8) f.st = 'sleep'; }
  } else if (f.k === 'scare') {
    if (f.st === 'sleep') { if (alive && d < K.see) wake(G, f); }
    else if (f.st === 'rouse') { if (f.tm <= 0) f.st = 'walk'; }
    else if (f.st === 'idle' || f.st === 'walk') { f.st = 'walk'; if (d > 190 || far || !alive) { if (home() < 8) f.st = 'sleep'; return; } f.n += DT; if (f.n % .5 > .2) go(40); if (d < 36 && f.tm <= 0 && turn(G, f)) { f.st = 'wind'; f.tm = .78; f.c = 0; f.ang = Math.atan2(uy, ux); } }
    else if (f.st === 'wind') { const D = f.c ? .5 : .78; if (f.tm > .2) f.ang = Math.atan2(uy, ux); f.fx = Math.cos(f.ang) < 0 ? -1 : 1; f.tele = { t: 'a', x: f.x, y: f.y, r: 42, ang: f.ang, w: 1.25, d: D, a: 1 - f.tm / D }; if (f.tm <= 0) { f.st = 'sweep'; f.tm = .26; f.tele = null; ev(G, 'sweep', { x: f.x, y: f.y }); let q = Math.abs(Math.atan2(uy, ux) - f.ang) % TAU; if (q > Math.PI) q = TAU - q; if (d < 46 && (q < 1.4 || d < 13)) hurt(G, 2, f.x, f.y, f.k); } }
    else if (f.st === 'sweep') { if (f.tm <= 0) { if (!f.c && d < 60) { f.c = 1; f.st = 'wind'; f.tm = .5; } else { f.st = 'rest'; f.tm = 1.05; } } }
    else if (f.tm <= 0) { f.st = 'walk'; f.tm = .25; }
  }
}
// ---------- 巨雞 ----------
export function startBoss(G) { const A = M.ARENA, b = foe('cock', 24 * T, 9.6 * T); b.hp = b.max * (1 - Math.min(.42, (G.S.tired || 0) * .07)); b.st = 'intro'; b.tm = 2.4; b.ph = 1; b.last = ''; b.fx = -1; G.foes.push(b); G.boss = b; G.S.flag.arena = 0; G.S.flag.met = 1; regrid(G); ev(G, 'boss', { A }); return b; }
function fell(G, b) { b.st = 'sit'; b.tm = 0; G.rings = []; G.shots = []; for (const f of G.foes) if (f !== b && f.sum) f.dead = 1; G.bubs = []; G.logs = []; G.tide = null; G.S.tired = 0; if (b.k === 'toad') G.S.flag.boss2 = G.S.flag.pier = 1; else G.S.flag.boss = G.S.flag.arena = 1; regrid(G); G.p.hp = Math.max(G.p.hp, 4); ev(G, 'bossdown', { x: b.x, y: b.y }); }
const PLAN = { 1: ['peck', 'stomp', 'peck', 'run'], 2: ['crow', 'peck', 'stomp', 'gust', 'run', 'stomp'], 3: ['rain', 'peck', 'crow', 'stomp', 'run', 'gust'] };
function bossStep(G, b) {
  const p = G.p, A = M.ARENA; b.flash -= DT; b.tm -= DT; const [ux, uy, d] = aim(b, p), ph = b.hp > b.max * .66 ? 1 : b.hp > b.max * .33 ? 2 : 3, q = ph === 3 ? .84 : 1; b.n += DT;
  const keep = () => { b.x = clamp(b.x, A.x0 + 16, A.x1 - 16); b.y = clamp(b.y, A.y0 + 10, A.y1 - 6); }, face = () => { if (Math.abs(ux) > .15) b.fx = Math.sign(ux); }, set = (s, t) => { b.st = s; b.tm = t; b.D = t; };
  if (ph > b.ph) { b.ph = ph; b.i = 0; b.tele = null; b.z = 0; set('angry', 1.1); ev(G, 'phase', { ph, x: b.x, y: b.y }); return; }
  if (p.st === 'down') { b.tele = null; if (b.st !== 'idle') set('idle', 9); b.z = 0; return; }
  const next = () => { b.tele = null; b.c = 0; set('walk', ph === 1 ? 1.05 : ph === 2 ? .85 : .65); };
  switch (b.st) {
    case 'intro': case 'angry': case 'idle': if (b.tm <= 0) next(); break;
    case 'walk': { face(); if (d > 42) { b.x += ux * 46 * DT; b.y += uy * 46 * DT; b.walk = (b.walk || 0) + DT; } keep(); if (b.tm <= 0) { const L = PLAN[ph]; b.i = (b.i || 0); let k = L[b.i % L.length]; b.i++; if (k === 'peck') set('pw', .62 * q); else if (k === 'stomp') set('sw', .6 * q); else if (k === 'run') set('rw', .8 * q); else if (k === 'crow') set('cw', .95); else if (k === 'gust') set('gw', .6); else if (k === 'rain') set('fw', .7); b.c = 0; } break; }
    case 'pw': face(); if (b.tm > .36) { const m = Math.min(d, 62); b.tx = b.x + ux * m; b.ty = b.y + uy * m; } b.tele = { t: 'c', x: b.tx, y: b.ty, r: 14, d: b.D, a: 1 - b.tm / b.D }; if (b.tm <= 0) { const e = hypot(b.tx - b.x, b.ty - b.y); if (e > 30) { b.x += (b.tx - b.x) * (1 - 30 / e); b.y += (b.ty - b.y) * (1 - 30 / e); } keep(); ev(G, 'peck', { x: b.tx, y: b.ty }); if (hypot(p.x - b.tx, p.y - b.ty) < 16) hurt(G, 2, b.x, b.y, 'peck'); b.tele = null; b.c++; if (b.c < (ph === 3 ? 4 : 3)) set('pw', .52 * q); else set('stuck', 1.6); } break;
    case 'stuck': if (b.tm <= 0) next(); break;
    case 'sw': face(); if (b.tm <= 0) { b.sx = b.x; b.sy = b.y; set('air', .78); ev(G, 'bigjump', { x: b.x, y: b.y }); } break;
    case 'air': { const k = 1 - b.tm / .78; if (k < .5) { b.tx = clamp(p.x, A.x0 + 16, A.x1 - 16); b.ty = clamp(p.y, A.y0 + 10, A.y1 - 6); } b.x += (b.tx - b.x) * Math.min(1, DT / Math.max(.02, b.tm) * 1.2); b.y += (b.ty - b.y) * Math.min(1, DT / Math.max(.02, b.tm) * 1.2); b.z = Math.sin(Math.min(1, k) * Math.PI) * 74; b.tele = { t: 'c', x: k < .5 ? b.tx : b.tx, y: b.ty, r: 32, d: .78, a: k }; if (b.tm <= 0) { b.z = 0; b.tele = null; b.x = b.tx; b.y = b.ty; ev(G, 'slam', { x: b.x, y: b.y }); if (hypot(p.x - b.x, p.y - b.y) < 35) hurt(G, 3, b.x, b.y, 'stomp'); else G.rings.push({ x: b.x, y: b.y, r: 16, v: 100, max: ph === 1 ? 84 : 118, dmg: 2 }); b.c++; if (ph === 3 && b.c < 2) set('sw', .4); else set('tired', .95); } break; }
    case 'tired': if (b.tm <= 0) next(); break;
    case 'rw': face(); if (b.tm > .34) { b.tx = ux; b.ty = uy; } b.tele = { t: 'l', x: b.x, y: b.y, ux: b.tx, uy: b.ty, len: 260, w: 17, d: b.D, a: 1 - b.tm / b.D }; if (b.tm <= 0) { b.tele = null; b.done = 0; set('run', 1.7); ev(G, 'dash', { x: b.x, y: b.y, big: 1 }); } break;
    case 'run': { b.walk = (b.walk || 0) + DT * 2.4; b.fx = Math.sign(b.tx) || b.fx; const ox = b.x, oy = b.y; b.x += b.tx * 205 * DT; b.y += b.ty * 205 * DT; const x = b.x, y = b.y; keep(); if (!b.done && hypot(p.x - b.x, (p.y - b.y) * 1.1) < 24) b.done = hurt(G, 3, ox - b.tx * 9, oy - b.ty * 9, 'run') ? 1 : 0; if (x !== b.x || y !== b.y || b.tm <= 0) { b.c++; ev(G, 'bonk', { x: b.x, y: b.y, big: 1 }); if (ph === 3 && b.c < 2) set('rw', .5); else set('dizzy', 1.7); } break; }
    case 'dizzy': if (b.tm <= 0) next(); break;
    case 'cw': face(); if (b.tm <= 0) { set('crow', 1); ev(G, 'bosscry', { x: b.x, y: b.y }); G.rings.push({ x: b.x, y: b.y, r: 14, v: 100, max: 240, dmg: 2 }); const n = G.foes.filter(f => f.sum && !f.dead).length; for (let i = n; i < 2; i++) { const f = foe('soot', i ? A.x1 - 14 : A.x0 + 14, A.y0 + 50 + i * 30); f.sum = 1; f.hp = 16; G.foes.push(f); ev(G, 'pop', { x: f.x, y: f.y }); } } break;
    case 'crow': if (b.tm <= 0) next(); break;
    case 'gw': face(); if (b.tm <= 0) { set('gust', 1.7); b.sh = 0; ev(G, 'gust', { x: b.x, y: b.y }); } break;
    case 'gust': face(); if (p.st !== 'dodge' && d < 190) move(G, p, ux * 34 * DT, uy * 34 * DT); b.sh -= DT; if (b.sh <= 0) { b.sh = .5; const a = Math.atan2(uy, ux); for (const o of ph === 3 ? [-.5, -.17, .17, .5] : [-.36, 0, .36]) G.shots.push({ x: b.x + b.fx * 10, y: b.y - 6, vx: Math.cos(a + o) * 92, vy: Math.sin(a + o) * 92, t: 3 }); ev(G, 'flap', { x: b.x, y: b.y }); } if (b.tm <= 0) next(); break;
    case 'fw': if (b.tm <= 0) { set('rain', 2.2); b.sh = 0; b.rain = []; } break;
    case 'rain': b.sh -= DT; if (b.sh <= 0 && b.tm > 0) { b.sh = .38; const on = rnd() < .5; b.rain.push({ x: on ? p.x : rr(A.x0 + 12, A.x1 - 12), y: on ? p.y : rr(A.y0 + 8, A.y1 - 8), tm: 1 }); } if (b.tm <= 0 && !b.rain.length) next(); break;
  }
  if (b.rain) { for (const r of b.rain) { r.tm -= DT; if (r.tm <= 0) { ev(G, 'land', { x: r.x, y: r.y }); if (hypot(p.x - r.x, p.y - r.y) < 12) hurt(G, 1, r.x, r.y, 'rain'); } } b.rain = b.rain.filter(r => r.tm > 0); }
}
export const H = { DT, turn, hurt, move, ev, aim, rnd, rr, wall, damage, atkOf, regrid, foe }, F2 = { crab: Y.crab, frog: Y.frog, jelly: Y.jelly }; export const startToad = G => Y.startToad(G, H);
// ---------- 一步 ----------
export const noIn = () => ({ mx: 0, my: 0, dodge: 0, swing: 0, cry: 0, eat: 0, dx: 0, dy: 0 });
export function step(G, I) {
  G.t += DT; G.S.time += DT; player(G, I); const p = G.p;
  for (const f of G.foes) if (!f.dead) f.k === 'cock' ? bossStep(G, f) : f.k === 'toad' ? Y.toad(G, f, H) : foeStep(G, f); if (p.x > M.FERRY) Y.water(G, H);
  for (let i = 0; i < G.foes.length; i++) { const a = G.foes[i]; if (a.dead || hidden(a) || a.z > 6) continue; const d = hypot(a.x - p.x, a.y - p.y), m = a.r * .7 + 4; if (d < m && d > .01 && p.st !== 'dodge' && a.st !== 'roll' && a.st !== 'dash') move(G, p, (p.x - a.x) / d * .7, (p.y - a.y) / d * .7); for (let j = i + 1; j < G.foes.length; j++) { const b = G.foes[j]; if (b.dead || Math.abs(a.x - b.x) > 20 || Math.abs(a.y - b.y) > 20 || BOSS.has(a.k) || BOSS.has(b.k)) continue; const e = hypot(a.x - b.x, a.y - b.y), w = (a.r + b.r) * .8; if (e < w && e > .01) { const k = (w - e) * .25; move(G, a, (a.x - b.x) / e * k, (a.y - b.y) / e * k); move(G, b, (b.x - a.x) / e * k, (b.y - a.y) / e * k); } } }
  for (const s of G.shots) { s.x += s.vx * DT; s.y += s.vy * DT; s.t -= DT; if (s.t < 0) s.dead = 1; if (!s.dead && hypot(s.x - p.x, s.y - p.y) < 8 && hurt(G, 1, s.x - s.vx, s.y - s.vy, 'feather')) s.dead = 1; }
  for (const r of G.rings) { const o = r.r; r.r += r.v * DT; if (r.dmg && !r.hit) { const d = hypot(p.x - r.x, (p.y - r.y) * 1.15); if (d > o - 3 && d < r.r + 4 && hurt(G, r.dmg, r.x, r.y, r.why || 'ring')) r.hit = 1; } }
  G.shots = G.shots.filter(s => !s.dead); G.rings = G.rings.filter(r => r.r < r.max); G.foes = G.foes.filter(f => !f.dead || BOSS.has(f.k));
  G.chicks.forEach((c, i) => { if (c.st !== 'follow') return; const d = hypot(p.x - c.x, p.y - c.y), w = 15 + i * 8; if (d > 230) { c.x = p.x; c.y = p.y; } if (d > w) { const s = Math.min(1.6, d / 34) * 62 * DT; c.x += (p.x - c.x) / d * s; c.y += (p.y - c.y) / d * s; c.walk += s; if (Math.abs(p.x - c.x) > 2) c.fx = Math.sign(p.x - c.x); } });
}
