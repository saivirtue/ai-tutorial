// 規則：沒有畫面、沒有聲音，瀏覽器和背景模擬共用。每一步固定 1/60 秒。
import * as M from './map.js'; import * as Y from './ferryfoes.js'; import * as Rv from './river.js'; import * as Ty from './toys.js'; import * as Z from './postfoes.js'; import * as Lf from './lift.js';
const { T, CELL, GW } = M, TAU = Math.PI * 2, hypot = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const DT = 1 / 60;
export const XP = [0, 0, 30, 84, 160, 260, 380, 520, 680, 860, 1060, 1280, 1520, 1780, 2060], maxLv = S => S.flag.boss3 ? 14 : S.flag.boss2 ? 11 : S.flag.boss ? 8 : 5;
export const hpOf = l => 10 + Math.round(10 * ((l - 1) / 19) ** .7), atkOf = (l, S) => 10 * (1 + (l - 1) * .035) * (S?.flag.whet ? 1.1 : 1); // 血量單位是半顆心。20 級約 2 倍血、1.6 倍攻擊
export const P = { r: 5, sp: 86, run: 154, reach: 21, lunge: 20, cd: .4, dodge: .3, dsp: 205, dcd: .62, cry: 7, sink: 4.2, rise: 6 };
export const KIND = {
  soot: { hp: 24, r: 6, xp: 3, see: 74 }, weasel: { hp: 34, r: 6, xp: 5, see: 40 }, crow: { hp: 22, r: 6, xp: 4, see: 92 }, pump: { hp: 62, r: 8, xp: 7, see: 44 }, scare: { hp: 70, r: 8, xp: 10, see: 40 }, lurk: { hp: 34, r: 6, xp: 6, see: 46 }, cock: { hp: 680, r: 17, xp: 0, see: 999 }, ...Y.KIND2, ...Z.KIND3
};
export const fresh = () => ({ v: 1, lv: 1, xp: 0, fire: 'start', bread: 1, flag: {}, hold: null, home: {}, chicks: [0, 0, 0], beat: [], deaths: 0, rests: 0, time: 0, meal: 0 });

let seed = 1; export const setSeed = s => { seed = s >>> 0 || 1; };
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, rr = (a, b) => a + rnd() * (b - a);

export function make(S) {
  const G = { S, t: 0, nx: 0, ev: [], foes: [], shots: [], rings: [], drops: [], bubs: [], logs: [], waves: [], quills: [], hay: [], sun: null, door: S.door ?? 2, tide: null, boss: null, wheat: M.wheat(), grid: null, cut: 0, still: 0, p: null, chicks: [] };
  G.wi = new Map(); G.wheat.forEach(w => { const k = (w.y >> 4) * 200 + (w.x >> 4); if (!G.wi.has(k)) G.wi.set(k, []); G.wi.get(k).push(w); });
  regrid(G); const f = M.FIRES.find(q => q.id === S.fire) || M.FIRES[0];
  G.p = { x: f.x, y: f.y + 17, vx: 0, vy: 0, fx: 0, fy: 1, hp: hpOf(S.lv) + S.meal, st: 'idle', tm: 0, cd: 0, dcd: 0, inv: 0, heavy: 0, echo: 0, brace: 0, th: 0, rx: 0, ry: 0, cry: 0, sink: 0, deep: false, flash: 0, walk: 0, hit: null, kx: 0, ky: 0 };
  spawn(G); placeChicks(G); return G;
}
export const regrid = G => { const f = G.S.flag; const o = G.open = { gate: f.gate, arena: f.arena || f.boss, lane: f.boss, bridge: f.bridge, cow: f.cow, kidbarrel: 1, pier: f.bridge || f.boss2, jam: f.jam, road: f.road || f.end2, gate3: f.gate3, winch: f.winch, way3: f.way3, peak: 1 }; if (G.boss && !G.boss.dead) G.boss.k === 'toad' ? o.pier = 0 : G.boss.k === 'moth' ? o.peak = 0 : o.arena = o.lane = 0; G.grid = M.solids(o); };
export const noisy = (G, x, y, r) => { for (const f of G.foes) if (!f.dead && f.st === 'sleep' && Math.hypot(f.x - x, f.y - y) < r) wake(G, f); }; // 大聲響會吵醒睡著的
export const maxHp = G => hpOf(G.S.lv) + G.S.meal;
export const maxBread = S => 1 + (S.flag.pouch ? 1 : 0) + (S.flag.bells3 ? 1 : 0);
export function spawn(G) {
  const S = G.S; Ty.reset(G, { regrid }); G.foes = []; G.shots = []; G.rings = []; G.drops = []; G.bubs = []; G.logs = []; G.waves = []; G.quills = []; G.hay = []; G.sun = null; G.tide = null; Lf.reset(G);
  M.FOES.forEach((f, i) => { if (S.beat.includes(i)) return; if (f.g === 'mill' && S.flag.mill) return; if (f.g === 'lock' && S.flag.wheel) return; if (f.z === 0 && S.home.cock || f.z === 2 && S.home.toad || f.z === 3 && S.home.moth) return; G.foes.push(foe(f.k, f.x, f.y, i, f.g)); });
}
function foe(k, x, y, i = -1, g) { const K = KIND[k]; return { k, x, y, hx: x, hy: y, i, g, hp: K.hp, max: K.hp, r: K.r, st: k === 'crow' ? 'perch' : k === 'weasel' || k === 'lurk' || k === 'crane' ? 'hide' : k === 'pump' || k === 'scare' ? 'sleep' : 'idle', tm: rr(0, 1), fx: rnd() < .5 ? 1 : -1, fy: 0, z: 0, kx: 0, ky: 0, flash: 0, tele: null, n: 0, tx: 0, ty: 0, vx: 0, vy: 0, seen: 0 }; }
function placeChicks(G) { G.chicks = M.CHICKS.map((c, i) => ({ i, x: c.x, y: c.y, st: G.S.chicks[i] === 2 ? 'home' : G.S.chicks[i] ? 'follow' : 'sleep', walk: 0, fx: 1 })); for (const c of G.chicks) if (c.st === 'follow') { c.x = G.p.x - 8 - c.i * 5; c.y = G.p.y + 4; } }

// ---------- 碰撞 ----------
let onp = false; export const wall = (G, x, y, r = 4) => { const a = (x - r) / CELL | 0, b = (x + r) / CELL | 0, c = (y - r * .7) / CELL | 0, d = (y + r * .7) / CELL | 0; const sink = r === 4.1; if (G.raft && Math.abs(x - G.raft.x) < M.RAFT.w - r && Math.abs(y - G.raft.y) < M.RAFT.h - r * .7) return false; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const g = G.grid[j * GW + i]; if (g && !(sink && g === 3) && !(g === 5 && onp && Lf.under(G, i * CELL + 2, j * CELL + 2))) return true; } return false; }; // 4.1：變重的人，深水也走得下去
// 撞到樹、火堆這種小東西，會自己貼著邊滑過去，不會整個人卡住
function slip(G, o, a, b, r) { for (const d of [4, 8, 12, 15]) for (const s of [-1, 1]) { const x = a ? 0 : s * d, y = a ? s * d : 0; if (!wall(G, o.x + a + x, o.y + b + y, r) && !wall(G, o.x + x, o.y + y, r)) { const v = d < 5 ? .6 : 1.1, X = o.x + Math.sign(x) * v, Y = o.y + Math.sign(y) * v; if (!wall(G, X, Y, r)) { o.x = X; o.y = Y; } return; } } }
function move(G, o, dx, dy, r = o.sink > 0 ? 4.1 : 4) { let hit = false; onp = o === G.p; const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2)); for (let k = 0; k < n; k++) { const a = dx / n, b = dy / n; if (a) { if (!wall(G, o.x + a, o.y, r)) o.x += a; else { hit = true; if (Math.abs(b) < Math.abs(a) * .5 && o === G.p) { slip(G, o, a, 0, r); } } } if (b) { if (!wall(G, o.x, o.y + b, r)) o.y += b; else { hit = true; if (Math.abs(a) < Math.abs(b) * .5 && o === G.p) { slip(G, o, 0, b, r); } } } } onp = false; return hit; }
const in2 = (x, y, r) => x * x + y * y * 1.5625 < r * r; // 地上的圈是扁的，打到人的範圍也一樣扁：畫多大就是多大
const near = (G, x, y, r, f) => { for (let j = (y - r) >> 4; j <= (y + r) >> 4; j++) for (let i = (x - r) >> 4; i <= (x + r) >> 4; i++) { const a = G.wi.get(j * 200 + i); if (a) for (const w of a) if (!w.cut && hypot(w.x - x, w.y - y) < r) f(w); } };
export const inWheat = (G, x, y) => { let n = 0; near(G, x, y, 9, () => n++); return n > 1; };
const hidden = f => f.st === 'hide';
const ev = (G, k, o = {}) => G.ev.push({ k, ...o });

// ---------- 玩家 ----------
const BRACE = new Set(['stomp', 'run', 'peck', 'hop', 'tongue', 'crab', 'weasel', 'pump', 'scare', 'swallow', 'tail', 'dive', 'stamp', 'crane']); // 撞得上來的，才頂得住
export function hurt(G, n, x, y, why) {
  const p = G.p; if (p.deep || G.boss && G.boss.hp <= 0) return false; if (p.st === 'down' || p.inv > 0 || p.st === 'dodge' || p.st === 'zip' || p.flash > 0) { if (p.st === 'dodge' && !p.slip) { p.slip = 1; ev(G, 'slip', { x: p.x, y: p.y }); } return false; }
  if (p.sink > 0) { if (p.brace > 0 && BRACE.has(why)) { p.brace = 0; p.inv = .7; p.held = 1; ev(G, 'brace', { x: p.x, y: p.y }); return false; } n = Math.ceil(n / 2); } p.hp -= n; p.flash = .9; p.st = 'hurt'; p.tm = .12; const d = hypot(p.x - x, p.y - y) || 1, kb = p.sink > 0 ? 0 : 150; p.kx = (p.x - x) / d * kb; p.ky = (p.y - y) / d * kb; p.hit = null; ev(G, 'hurt', { n, x: p.x, y: p.y, why });
  if (p.hp <= 0) { p.hp = 0; p.st = 'down'; p.tm = 0; G.S.deaths++; ev(G, 'down', { why }); } return true;
}
function strike(G) {
  const p = G.p, big = p.hit.big, kind = p.hit.k, slam = kind === 'slam', R = P.reach + (slam ? 15 : big ? 7 : 0), a = Math.atan2(p.fy, p.fx), A = slam ? 3.2 : big ? 2.3 : 1.25; let n = 0;
  const inArc = (x, y, r) => { const d = hypot(x - p.x, y - p.y); if (d > R + r) return false; if (d < r + 5) return true; let q = Math.abs(Math.atan2(y - p.y, x - p.x) - a) % TAU; if (q > Math.PI) q = TAU - q; return q < A + r / d * .6; };
  for (const f of G.foes) if (!f.dead && f.z < 14 && inArc(f.x, f.y, f.r) && !p.hit.done.includes(f)) { p.hit.done.push(f); damage(G, f, atkOf(G.S.lv, G.S) * (slam ? 1.6 : big ? 2 : kind === 'thrust' ? 1.3 : 1), p.x, p.y, big, kind); n++; }
  near(G, p.x + p.fx * 9, p.y + p.fy * 9, big ? 24 : 17, w => { w.cut = 1; G.cut++; if (!(G.cut % 3)) ev(G, 'chaff', { x: w.x, y: w.y }); n = n || .1; });
  for (const s of G.shots) if (!s.dead && !s.back && inArc(s.x, s.y, 7)) { back(G, s); n++; }
  for (const l of G.logs) if (!l.back && inArc(l.x, l.y, 15)) { knock(G, l); n++; }
  for (const b of G.bubs) if (!b.back && inArc(b.x, b.y, b.r)) { b.back = 1; b.t = 3; ev(G, 'pong', { x: b.x, y: b.y }); n++; }
  return n;
}
const knock = (G, l) => { l.back = 1; l.t = Math.max(l.t, 2.6); l.vx = -Math.sign(l.vx) * 150; ev(G, 'pong', { x: l.x, y: l.y, log: l }); };
const back = (G, s) => { if (s.own) { s.back = 1; s.t = 3; ev(G, 'pong', { x: s.x, y: s.y }); return; } s.dead = 1; ev(G, 'chop', { x: s.x, y: s.y }); stick(G, s.x + G.p.fx * 12, s.y + G.p.fy * 10); }, stick = (G, x, y) => { const A = M.ARENA; if (!G.boss || G.boss.k !== 'cock' || x < A.x0 || x > A.x1 || y < A.y0 || y > A.y1) return; G.quills.push({ x, y, t: 15 }); if (G.quills.length > 7) G.quills.shift(); ev(G, 'stick', { x, y }); }; // 羽毛不管打到還是落空，都會插在地上
export const BOSS = new Set(['cock', 'toad', 'moth']), OPEN = new Set(['stuck', 'dizzy']); // 露出空檔：這時候打特別痛
// 頭目會看穿：同一種打法連著中幾下，就把那一邊護起來。換個方向、重重一下、或用火，才打得進去
const SEE = { cock: [0, 9, 5, 4], toad: [0, 6, 4, 3], moth: [0, 7, 5, 4] };
export function breakGuard(G, b, t = 1.7) { b.g = 0; b.sk = 0; b.rain = null; if (['air', 'run', 'tongue', 'fly', 'fall', 'perch'].includes(b.st)) return; b.tele = null; b.z = 0; b.st = 'dizzy'; b.tm = b.D = t; b.c = 9; ev(G, 'crack', { x: b.x, y: b.y }); }
const facing = (b, x, y) => { let q = Math.abs(Math.atan2(y - b.y, x - b.x) - b.ga) % TAU; if (q > Math.PI) q = TAU - q; return q; };
function read(G, b, x, y, big, kind) { // 回傳這一下打進去幾成
  if (kind === 'slam' || big || kind === 'pong') { if (b.g) breakGuard(G, b); b.sk = 0; b.k0 = kind; return 1; }
  if (b.g && facing(b, x, y) < 1.35) { b.gh = (b.gh || 0) + 1; b.gf = .25; const p = G.p, d = hypot(p.x - b.x, p.y - b.y) || 1; p.kx = (p.x - b.x) / d * 120; p.ky = (p.y - b.y) / d * 120; return .08; }
  const a = Math.atan2(y - b.y, x - b.x), side = kind === 'thrust' ? -1 : 1; if (b.k0 === side) b.sk = (b.sk || 0) + 1; else { b.k0 = side; b.sk = 1; }
  if (b.sk >= SEE[b.k][b.ph || 1] && !OPEN.has(b.st)) { b.g = side; b.ga = side > 0 ? a : a + Math.PI; b.sk = 0; b.gf = .4; ev(G, 'guard', { x: b.x, y: b.y }); }
  return 1;
}
export function guard(G, b) { b.gf = (b.gf || 0) - DT; if (!b.g) return; const p = lure(G, b), w = Math.atan2(p.y - b.y, p.x - b.x) + (b.g > 0 ? 0 : Math.PI); let q = (w - b.ga) % TAU; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; b.ga += clamp(q, -2 * DT, 2 * DT); }
function damage(G, f, n, x, y, big, kind) {
  let hard = false; if (BOSS.has(f.k)) { const k = read(G, f, x, y, big, kind); n *= k; hard = k < 1; } if (f.k === 'pump' && f.st !== 'dizzy' && kind !== 'slam') { n *= .4; hard = true; } if (f.k === 'pump' && f.st === 'dizzy') n *= 1.4; if (BOSS.has(f.k) && OPEN.has(f.st)) n *= 1.5; if (f.k === 'crab') { if (f.st === 'stuck' || f.st === 'stun' || kind === 'slam') n *= 1.4; else { n *= .35; hard = true; } }
  if (f.k === 'stamp' && f.st === 'stuck') n *= 1.5; f.hp -= n; f.flash = .1; f.bar = 3; const d = hypot(f.x - x, f.y - y) || 1, k = BOSS.has(f.k) || f.k === 'crab' || f.k === 'stamp' ? 0 : f.k === 'scare' ? (big ? 110 : 30) : f.k === 'pump' ? (f.st === 'roll' ? 0 : 50) : big ? 210 : 120; f.kx = (f.x - x) / d * k; f.ky = (f.y - y) / d * k;
  ev(G, hard ? 'clunk' : 'hit', { x: f.x, y: f.y - f.z, big: big || kind === 'slam', f: f.k, kind, g: f.g, past: !hard && kind === 'thrust' && f.g > 0 && BOSS.has(f.k) });
  if (f.hp <= 0) return kill(G, f);
  if (f.st === 'sleep') wake(G, f); if (hidden(f)) pop(G, f);
  if (big && !BOSS.has(f.k) && f.k !== 'pump' && !(f.k === 'stamp' && f.st === 'stuck') && !hard) { f.tele = null; f.st = 'stun'; f.tm = .5; f.z = 0; }
}
function gain(G, n) { const S = G.S; if (S.lv >= maxLv(S)) { S.xp = Math.min(S.xp + n, XP[S.lv + 1] || 1e9); return; } S.xp += n; while (S.lv < maxLv(S) && S.xp >= XP[S.lv + 1]) { S.lv++; G.p.hp = Math.min(maxHp(G), G.p.hp + 3); ev(G, 'level', { lv: S.lv }); } }
function kill(G, f) {
  f.dead = 1; f.tele = null; if (BOSS.has(f.k)) return fell(G, f); ev(G, 'kill', { x: f.x, y: f.y, f: f.k }); if (f.i >= 0) G.S.beat.push(f.i); if (f.g !== 'jam' && !(f.g === 'door' && f.i < 0)) gain(G, KIND[f.k].xp);
  if (f.g === 'mill' && !G.S.flag.mill && !G.foes.some(q => q.g === 'mill' && !q.dead)) { G.S.flag.mill = 1; ev(G, 'mill'); }
  if (f.g === 'lock' && !G.S.flag.wheel && !G.foes.some(q => q.g === 'lock' && !q.dead)) { G.S.flag.wheel = 1; ev(G, 'wheel'); }
}
const wake = (G, f) => { f.st = f.k === 'pump' ? 'aim' : 'rouse'; f.tm = f.k === 'pump' ? .7 : .55; ev(G, 'wake', { x: f.x, y: f.y, f: f.k }); };
const pop = (G, f) => { f.st = 'stun'; f.tm = .5; f.seen = 1; ev(G, 'pop', { x: f.x, y: f.y }); };

// 巨雞的火：放下一小團早晨。醒著的都往那裡看，睡著的醒過來，灰慢慢化掉。撲上去打的是火，不是你
export function dawn(G) { const p = G.p; p.cry = P.cry; p.st = 'cry'; p.tm = .22; p.hit = null; G.sun = { x: p.x, y: p.y + 2, t: 4, T: 4 }; ev(G, 'sun', { x: p.x, y: p.y }); for (const f of G.foes) if (!f.dead && f.st === 'sleep' && hypot(f.x - p.x, f.y - p.y) < 110) wake(G, f); }
export const lure = (G, f) => { const s = G.sun; return s && !f.dead && hypot(s.x - f.x, s.y - f.y) < (BOSS.has(f.k) ? 190 : 120) ? s : G.p; };
function sunStep(G) { const s = G.sun; if (!s) return; s.t -= DT; if (s.t <= 0) { G.sun = null; ev(G, 'sunset', { x: s.x, y: s.y }); return; } for (const f of G.foes) if (!f.dead && (f.k === 'soot' || f.k === 'lurk') && hypot(f.x - s.x, f.y - s.y) < 46) { f.hp -= 13 * DT; f.bar = 1; if (f.hp <= 0) kill(G, f); } }
export function sink(G) { // 蟾蜍的火：變得很重。水推不動、走得下深水，但是滾不動
  const p = G.p; p.sink = P.sink; p.brace = .75; p.st = 'cry'; p.tm = .3; p.hit = null; ev(G, 'sink', { x: p.x, y: p.y }); G.rings.push({ x: p.x, y: p.y, r: 4, v: 200, max: 56, mine: 1 }); { const b = G.boss, A2 = M.ARENA2; if (b && b.under && !b.dead) { b.under = b.again = 0; b.x = clamp(b.x, A2.x0 + 20, A2.x1 - 20); ev(G, 'splash', { x: b.x, y: b.y, big: 1 }); breakGuard(G, b, 2.4); } } // 在木板上重重一踩，水底下的牠會被震上來
  for (const f of G.foes) if (!f.dead && !BOSS.has(f.k) && f.z < 10 && !hidden(f) && f.st !== 'sleep' && hypot(f.x - p.x, f.y - p.y) < 54) { f.tele = null; f.st = 'stun'; f.tm = 1.2; f.z = 0; }
}
export function eat(G) { const p = G.p; if (G.S.bread < 1 || p.hp >= maxHp(G) || p.st === 'down') return false; G.S.bread--; p.hp = Math.min(maxHp(G), p.hp + 5); ev(G, 'eat', { x: p.x, y: p.y }); return true; }
export function rest(G, id) { const S = G.S; S.fire = id; S.beat = []; S.rests++; S.bread = maxBread(S); G.p.hp = maxHp(G); for (const w of G.wheat) w.cut = 0; spawn(G); ev(G, 'rest', { id }); }
export function revive(G) { const S = G.S; S.beat = []; if (G.boss && !G.boss.dead && !G.boss.re) S.tired = (S.tired || 0) + 1; S.bread = maxBread(S); S.meal = 0; if (S.home.cock) S.meal = 2; G.boss = G.raft = null; S.flag.arena = S.flag.pier = 0; for (const w of G.wheat) w.cut = 0; const f = M.FIRES.find(q => q.id === S.fire); Object.assign(G.p, { x: f.x, y: f.y + 17, hp: maxHp(G), st: 'idle', tm: 0, flash: 1, hit: null, kx: 0, ky: 0, fx: 0, fy: 1, cd: 0, dcd: 0, sink: 0, deep: false }); regrid(G); spawn(G); placeChicks(G); }

const QUIET = new Set(['hide', 'sleep', 'perch', 'idle']);
// 麥田的門：夠重的東西正面撞上來才會裂，兩次才會開。撞到旁邊的柵欄不算
function doorHit(G, x, y) { if (G.open.gate || Math.abs(x - M.DOOR.x) > 44 || Math.abs(y - M.DOOR.y) > 24) return; G.S.door = --G.door; G.doorSh = .5; ev(G, 'door', { x: M.DOOR.x, y: M.DOOR.y, left: G.door }); if (G.door <= 0) { G.S.flag.gate = 1; regrid(G); } }
function player(G, I) {
  const p = G.p, S = G.S; p.cd -= DT; p.dcd -= DT; p.inv -= DT; p.flash -= DT; p.heavy -= DT; p.cry -= DT; p.tm -= DT; p.brace -= DT; p.th -= DT; if (p.st === 'zip') return Lf.zipping(G, H);
  const c0 = G.grid[(p.y / CELL | 0) * GW + (p.x / CELL | 0)]; p.deep = c0 === 3 && p.sink > 0 && !G.raft; if (p.sink > 0) { if (p.deep) p.sink = Math.max(p.sink, .6); else { p.sink -= DT; if (p.sink <= 0) { if (wall(G, p.x, p.y)) p.sink = .1; else { p.sink = 0; p.cry = P.rise; ev(G, 'rise', { x: p.x, y: p.y }); } } } }
  const cu = p.sink > 0 || p.st === 'dodge' || p.st === 'down' ? null : G.tide && G.tide.w <= 0 ? G.tide : M.current(p.x, p.y); p.wet = !!cu; if (cu) move(G, p, cu.vx * DT, cu.vy * DT);
  if (p.st === 'down') return; let m = hypot(I.mx, I.my), ux = 0, uy = 0; if (m > .12) { ux = I.mx / m; uy = I.my / m; m = Math.min(1, m); } else m = 0;
  if (Math.abs(p.kx) + Math.abs(p.ky) > 4) { move(G, p, p.kx * DT, p.ky * DT); p.kx *= .86; p.ky *= .86; }
  if (p.st === 'hurt' || p.st === 'cry') { if (p.tm > 0) return; p.st = 'idle'; }
  if (I.dodge && p.sink > 0 && p.dcd <= 0) { p.dcd = .5; ev(G, 'nododge', { x: p.x, y: p.y }); } else if (I.dodge && p.dcd <= 0 && p.st !== 'dodge') { let dx = I.dx || ux, dy = I.dy || uy; const d = hypot(dx, dy); if (d < .1) { dx = p.fx; dy = p.fy; } else { dx /= d; dy /= d; } p.st = 'dodge'; p.run = -.45; p.gl = 0; p.vx = p.vy = 0; p.tm = P.dodge; p.dcd = P.dcd + (!p.calm ? 0 : .12); p.slip = 0; p.hit = null; p.fx = p.rx = dx; p.fy = p.ry = dy; p.tq = thrustAt(G); if (p.tq) { const q = p.tq, e = hypot(q.x - p.x, q.y - p.y) || 1; p.tx = (q.x - p.x) / e; p.ty = (q.y - p.y) / e; } ev(G, 'dodge', { x: p.x, y: p.y }); }
  if (p.st === 'dodge') { move(G, p, p.fx * P.dsp * DT, p.fy * P.dsp * DT); for (const l of G.logs) if (!l.back && !l.free && Math.abs(l.y - p.y) < 17 && Math.abs(l.x - p.x) < 20 && Math.abs(p.fx) > .35 && p.fx * l.vx < 0) knock(G, l); /* 迎著木頭滾，也會把它撞回去 */ if (p.tm <= 0) { p.st = 'idle'; p.inv = .08; p.th = .45; if (p.slip) p.heavy = .9; } return; }
  if (I.cry && S.hold === 'cock' && p.cry <= 0) return dawn(G); if (I.cry && S.hold === 'moth' && p.cry <= 0) return Lf.zip(G, H); if (I.cry && S.hold === 'toad') { if (p.sink > 0) { if (!p.deep) p.sink = Math.min(p.sink, .01); } else if (p.cry <= 0) return sink(G); } if (I.eat) eat(G);
  // 打：走路的時候手完全聽你的；一放開，就打圈住的那一隻。差一點搆不到會自己跨一步
  if (p.held) { p.held = 0; const b = G.boss; if (b && !b.dead) breakGuard(G, b, 2); else for (const f of G.foes) if (!f.dead && hypot(f.x - p.x, f.y - p.y) < 30) { f.tele = null; f.st = 'stun'; f.tm = 1.5; } }
  const T0 = G.aim = target(G); if (p.hit && p.hit.k === 'thrust') { const h = p.hit; h.t += DT; if (h.t < .16) { move(G, p, h.ux * h.v * DT, h.uy * h.v * DT); p.inv = Math.max(p.inv, .1); } if (h.t > .14 && h.t < .25) { const q = h.to, d = hypot(q.x - p.x, q.y - p.y) || 1; p.fx = (q.x - p.x) / d; p.fy = (q.y - p.y) / d; strike(G); } if (h.t > .34 || m && h.t > .24) p.hit = null; } else if (p.hit) { p.hit.t += DT; if (p.hit.go > 0 && !m) { const q = p.hit.to, d = hypot(q.x - p.x, q.y - p.y); if (d > q.r + 11) move(G, p, (q.x - p.x) / d * 250 * DT, (q.y - p.y) / d * 250 * DT); p.hit.go -= DT; } if (p.hit.t > .07 && p.hit.t < .19) strike(G); if (p.hit && (p.hit.t > .28 || (m && p.hit.t > .19))) { p.hit = null; } }
  if (!p.hit && p.th > 0 && !m && p.cd <= .2 && !(p.sink > 0)) { const q = p.tq, gx = q ? q.x + p.tx * (q.r + 13) : 0, gy = q ? q.y + p.ty * (q.r + 13) : 0; if (q && !q.dead && !hidden(q) && q.z < 14 && hypot(gx - p.x, gy - p.y) < 86) { const d = hypot(gx - p.x, gy - p.y) || 1; p.th = 0; p.hit = { t: 0, k: 'thrust', big: p.heavy > 0, done: [], to: q, ux: (gx - p.x) / d, uy: (gy - p.y) / d, v: Math.min(430, d / .16) }; p.heavy = 0; p.fx = p.hit.ux; p.fy = p.hit.uy; p.cd = P.cd; ev(G, 'thrust', { x: p.x, y: p.y }); return; } }
  if (!p.hit && p.cd <= 0 && (I.swing || (!m && T0))) {
    const near1 = T0 && (!m || hypot(T0.x - p.x, T0.y - p.y) - T0.r < P.reach); if (near1) { const d = hypot(T0.x - p.x, T0.y - p.y) || 1; p.fx = (T0.x - p.x) / d; p.fy = (T0.y - p.y) / d; } else if (m) { p.fx = ux; p.fy = uy; } else if (G.p.x > M.POST) for (const s of G.sig) { const d = hypot(s.x - p.x, s.y - 3 - p.y); if (d < 27 && d > 1) { p.fx = (s.x - p.x) / d; p.fy = (s.y - 3 - p.y) / d; } } const big = p.heavy > 0 || (near1 && T0.st === 'sleep'); p.heavy = 0; if (!m) p.gl = 0; p.hit = { t: 0, big, k: p.sink > 0 ? 'slam' : 'cut', done: [], to: near1 ? T0 : null, go: near1 ? .09 : 0 }; p.cd = p.sink > 0 ? .85 : P.cd; ev(G, p.sink > 0 ? 'slamhit' : big ? 'swingb' : 'swing', { x: p.x, y: p.y }); }
  // 附近沒有醒著的，走一走就會跑起來；有東西靠近或要出手，才收回能精準閃躲的速度。中間留一段緩衝，不會忽快忽慢
  const wary = r => G.foes.some(f => !f.dead && !QUIET.has(f.st) && hypot(f.x - p.x, f.y - p.y) < (f.tele ? r + 24 : r));
  p.calm = !G.raft && !(G.boss && !G.boss.dead) && !wary(p.run > .4 ? 66 : 98); const free = p.calm && m > .6 && !(p.sink > 0) && !p.wet && !p.hit;
  p.run = m ? free ? Math.min(1, (p.run || 0) + DT / .45) : Math.max(Math.min(p.run || 0, 0), (p.run || 0) - DT / .35) : Math.min(p.run || 0, 0); const rn = Math.max(0, p.run), e = rn * rn * (3 - 2 * rn);
  if (m) {
    const s = p.sink > 0 ? (p.deep ? 66 : 52) * m : P.sp * m * (1 - e) + P.run * e, tx = ux * s, ty = uy * s, k = rn > .25 && p.gl !== undefined ? 1 - Math.exp(-DT * 20) : 1; // 跑起來以後，轉彎帶一點弧度
    p.vx += (tx - p.vx) * k; p.vy += (ty - p.vy) * k; const x0 = p.x, y0 = p.y; move(G, p, p.vx * DT, p.vy * DT); if (!p.hit || p.hit.t > .12) { p.fx = ux; p.fy = uy; }
    const real = hypot(p.x - x0, p.y - y0), went = Math.max(real, s * DT * .3); if (real < s * DT * .25 && p.run > 0) p.run = Math.max(0, p.run - DT * 5); p.walk += went * 31.2 / (35 + 37 * e); p.st = 'walk'; p.gl = rn > .5 ? 1 : 0; // 腳步跟真的走了多遠對上，跑的時候步子比較大
  } else if (p.gl && !T0 && !p.hit) { const v = hypot(p.vx, p.vy); p.vx *= 1 - DT * 15; p.vy *= 1 - DT * 15; move(G, p, p.vx * DT, p.vy * DT); if (v < 26) p.gl = 0; if (p.gl === 1) { p.gl = 2; ev(G, 'skid', { x: p.x, y: p.y }); } p.st = 'idle'; } // 放手時往前帶一小步再停，不會突然煞死
  else { p.st = 'idle'; p.gl = 0; p.vx = p.vy = 0; }
}
// 撥的方向大致對著牠就算：記住撥的那一刻對準誰，滾完放開就穿到牠背後。差個三、四十度、放得慢一點都沒關係
function thrustAt(G) { const p = G.p; let b = null, bd = 92; for (const f of G.foes) { if (f.dead || hidden(f) || f.z > 14 || f.st === 'sit' || f.st === 'sleep') continue; const d = hypot(f.x - p.x, f.y - p.y); if (d - f.r < bd && ((f.x - p.x) * p.rx + (f.y - p.y) * p.ry) / (d || 1) > .6) { b = f; bd = d - f.r; } } return b; }
// 現在放開會打到誰：最近的那一隻。睡著的要走到身邊才算
export function target(G) { const p = G.p; let b = null, bd = 1e9; for (const f of G.foes) { if (f.dead || hidden(f) || f.z > 14 || f.st === 'sit') continue; const d = hypot(f.x - p.x, f.y - p.y) - f.r; if (d < P.reach - 2 + (f.st === 'sleep' ? 0 : P.lunge) && d < bd) { b = f; bd = d; } } for (const q of G.bubs) if (!q.back) { const d = hypot(q.x - p.x, q.y - p.y) - q.r; if (d < P.reach - 2 && d < bd) { b = q; bd = d; } } if (!b && G.jam && !G.S.flag.jam) for (const q of G.jam.rope) if (!q.cut && (q.n || 0) < 3) { const d = hypot(q.x - p.x, q.y - p.y) - 4; if (d < P.reach - 2) { b = q; bd = d; } } if (G.boss && !G.boss.dead && G.boss.st === 'perch') { const q = G.sig[G.boss.on], d = hypot(q.x - p.x, q.y - p.y) - 5; if (d < P.reach && d < bd) { b = q; bd = d; } } for (const L of [G.shots, G.logs]) for (const q of L) if (!q.back && !q.free && (L !== G.shots || q.own || G.boss && !G.boss.dead)) { q.r ||= 4; const d = hypot(q.x - p.x, q.y - p.y) - q.r; if (d < P.reach - 1 + (q.r > 6 ? 12 : 3) && d < bd) { b = q; bd = d; } } return b; }
// ---------- 敵人 ----------
const BUSY = new Set(['wind', 'air', 'aim', 'dash', 'dive', 'roll', 'sweep', 'charge']);
const turn = (G, f) => { if (f.sum) return true; if (G.t < G.nx) return false; for (const q of G.foes) if (q !== f && !q.dead && BUSY.has(q.st) && hypot(q.x - G.p.x, q.y - G.p.y) < 170) return false; G.nx = G.t + .3; return true; }; // 一次只有一隻出手，才看得懂也閃得開
const aim = (f, p) => { const d = hypot(p.x - f.x, p.y - f.y) || 1; return [(p.x - f.x) / d, (p.y - f.y) / d, d]; };
function foeStep(G, f) {
  const p = G.p, K = KIND[f.k]; f.tm -= DT; f.flash -= DT; f.bar -= DT; if (Math.abs(f.kx) + Math.abs(f.ky) > 4) { move(G, f, f.kx * DT, f.ky * DT); f.kx *= .86; f.ky *= .86; }
  const Lu = lure(G, f), [ux, uy, d] = aim(f, Lu), alive = Lu !== p || p.st !== 'down' && !p.deep; if (d > 330 && f.st !== 'roll') return; const go = (s, x = ux, y = uy) => { if (Math.abs(x) > .2) f.fx = Math.sign(x); return move(G, f, x * s * DT, y * s * DT); };
  const home = () => { const h = hypot(f.hx - f.x, f.hy - f.y); if (h > 6) go(34, (f.hx - f.x) / h, (f.hy - f.y) / h); return h; }, far = hypot(f.x - f.hx, f.y - f.hy) > 190;
  if (f.st === 'stun') { if (f.tm <= 0) { f.st = f.k === 'weasel' || f.k === 'lurk' ? 'chase' : f.k === 'crow' ? 'up' : f.k === 'pump' ? 'aim' : 'idle'; f.tm = f.k === 'pump' ? .7 : .2; } return; }
  const w2 = F2[f.k]; if (w2) return w2(G, f, H);
  if (f.k === 'soot') {
    if (f.st === 'idle') { if (alive && d < K.see && !far) { f.st = 'hop'; f.tm = .2; } else { f.n = 0; home(); } }
    else if (f.st === 'hop') { if (d > K.see * 1.7 || far || !alive) { f.st = 'idle'; return; } const q = f.tm % .46; if (q > .18) go(52); if (f.tm <= 0) { if (d < 46 && turn(G, f)) { f.st = 'wind'; f.tm = .55; } else f.tm = .46; } }
    else if (f.st === 'wind') { f.fx = Math.sign(ux) || 1; if (f.tm <= .25 && !f.tele) { const q = Math.min(d, 52); f.tx = f.x + ux * q; f.ty = f.y + uy * q; f.tele = { t: 'c', x: f.tx, y: f.ty, r: 14, d: .62, a: 0 }; } if (f.tm <= 0) { f.st = 'air'; f.tm = .38; f.sx = f.x; f.sy = f.y; ev(G, 'jump', { x: f.x, y: f.y }); } }
    else if (f.st === 'air') { const k = 1 - f.tm / .38, x = f.sx + (f.tx - f.sx) * k, y = f.sy + (f.ty - f.sy) * k; f.z = Math.sin(Math.min(1, k) * Math.PI) * 20; if (!wall(G, x, y, 3)) { f.x = x; f.y = y; } if (f.tm <= 0) { f.z = 0; f.tele = null; f.st = 'rest'; f.tm = .85; ev(G, 'land', { x: f.x, y: f.y }); if (in2(p.x - f.x, p.y - f.y, 14)) hurt(G, 1, f.x, f.y, f.k); } }
    else if (f.tm <= 0) { f.st = 'idle'; }
  } else if (f.k === 'weasel' || f.k === 'lurk') {
    const sp = f.k === 'lurk' ? 190 : 215;
    if (f.st === 'hide') { if (f.k === 'weasel' && !inWheat(G, f.x, f.y)) { f.seen = 1; f.st = 'chase'; f.tm = .5; return; } if (alive && d < K.see && turn(G, f)) { f.st = 'aim'; f.tm = .5; ev(G, 'rustle', { x: f.x, y: f.y }); } }
    else if (f.st === 'aim') { if (f.tm > .24) { f.tx = ux; f.ty = uy; f.fx = Math.sign(ux) || 1; } f.tele = { t: 'l', x: f.x, y: f.y, ux: f.tx, uy: f.ty, len: 72, w: 10, d: .5, a: 1 - f.tm / .5 }; if (f.tm <= 0) { f.st = 'dash'; f.tm = .33; f.tele = null; f.done = 0; f.seen = 1; ev(G, 'dash', { x: f.x, y: f.y }); } }
    else if (f.st === 'dash') { const h = move(G, f, f.tx * sp * DT, f.ty * sp * DT); if (!f.done && hypot(p.x - f.x, p.y - f.y) < 10) f.done = hurt(G, 2, f.x - f.tx * 9, f.y - f.ty * 9, f.k) ? 1 : 0; if (f.tm <= 0 || h) { f.st = 'rest'; f.tm = .8; } }
    else if (f.st === 'rest') { if (f.tm <= 0) { f.st = 'flee'; f.tm = 1.3; } }
    else if (f.st === 'flee') { const a = hypot(f.hx - f.x, f.hy - f.y); if (a > 8) go(84, (f.hx - f.x) / a, (f.hy - f.y) / a); if (a <= 8 || f.tm <= 0) { if (f.k === 'lurk' || inWheat(G, f.x, f.y)) { f.st = 'hide'; f.seen = 0; f.tm = .8; f.hx = f.x; f.hy = f.y; } else { f.st = 'chase'; f.tm = .6; } } }
    else if (f.st === 'chase') { if (d > 130) { f.st = 'flee'; f.tm = 2; } else if (d > 52) go(62); else if (d < 30) go(50, -ux, -uy); if (f.tm <= 0 && d < 66 && alive && turn(G, f)) { f.st = 'aim'; f.tm = .5; } }
  } else if (f.k === 'crow') {
    if (f.st === 'perch') { f.z = 0; if (alive && d < K.see) { f.st = 'up'; f.tm = .5; ev(G, 'caw', { x: f.x, y: f.y }); } }
    else if (f.st === 'up') { f.z += (34 - f.z) * .12; const a = Math.atan2(f.y - Lu.y, f.x - Lu.x) + .9 * f.fx * DT * 1.4, R = 64; const x = Lu.x + Math.cos(a) * R, y = Lu.y + Math.sin(a) * R * .8; f.x += clamp(x - f.x, -1.5, 1.5); f.y += clamp(y - f.y, -1.5, 1.5); if (d > 210 || !alive) { f.st = 'perch'; f.x = f.hx; f.y = f.hy; f.z = 0; } if (f.tm <= 0 && turn(G, f)) { f.st = 'aim'; f.tm = .62; } }
    else if (f.st === 'aim') { if (f.tm > .22) { f.tx = ux; f.ty = uy; f.len = Math.min(135, d + 46); } f.fx = Math.sign(f.tx) || 1; f.tele = { t: 'l', x: f.x, y: f.y, ux: f.tx, uy: f.ty, len: f.len, w: 10, d: .62, a: 1 - f.tm / .62 }; if (f.tm <= 0) { f.st = 'dive'; f.tele = null; f.done = 0; f.go = 0; ev(G, 'dash', { x: f.x, y: f.y }); } }
    else if (f.st === 'dive') { const s = 235 * DT; f.go += s; f.x += f.tx * s; f.y += f.ty * s; f.z = 34 * Math.max(0, 1 - f.go / (f.len - 46 + 1)); if (!f.done && f.z < 16 && hypot(p.x - f.x, p.y - f.y) < 10) f.done = hurt(G, 1, f.x - f.tx * 9, f.y - f.ty * 9, f.k) ? 1 : 0; if (f.go >= f.len) { f.st = 'rest'; f.tm = 1.15; f.z = 0; if (wall(G, f.x, f.y, 3)) { f.x = f.hx; f.y = f.hy; } } }
    else if (f.tm <= 0) { f.st = 'up'; f.tm = rr(.7, 1.3); ev(G, 'flap', { x: f.x, y: f.y }); }
  } else if (f.k === 'pump') {
    if (f.st === 'sleep') { if (alive && d < K.see) wake(G, f); }
    else if (f.st === 'aim') { if (f.tm > .2) { f.tx = ux; f.ty = uy; } f.fx = Math.sign(f.tx) || 1; f.tele = { t: 'l', x: f.x, y: f.y, ux: f.tx, uy: f.ty, len: f.g === 'door' ? 205 : 150, w: 13, d: .7, a: 1 - f.tm / .7 }; if (f.tm <= 0) { f.st = 'roll'; f.tm = f.g === 'door' ? 1.35 : .95; f.tele = null; f.done = 0; f.n = 0; ev(G, 'roll', { x: f.x, y: f.y }); } }
    else if (f.st === 'roll') { f.n += DT * 1.9; const h = move(G, f, f.tx * 162 * DT, f.ty * 162 * DT, 6); near(G, f.x, f.y, 9, w => { w.cut = 1; }); if (!f.done && hypot(p.x - f.x, p.y - f.y) < 13) f.done = hurt(G, 2, f.x - f.tx * 9, f.y - f.ty * 9, f.k) ? 1 : 0; if (f.tm <= 0 || h) { f.st = 'dizzy'; f.tm = h ? 1.9 : 1.35; ev(G, h ? 'bonk' : 'stop', { x: f.x, y: f.y }); if (h) doorHit(G, f.x, f.y); } }
    else if (f.tm <= 0) { if (d < (f.g === 'door' && p.y < 41 * T ? 66 : 170) && alive) { if (turn(G, f)) { f.st = 'aim'; f.tm = .7; } } else if (home() < 8) f.st = 'sleep'; }
  } else if (f.k === 'scare') {
    if (f.st === 'sleep') { if (alive && d < K.see) wake(G, f); }
    else if (f.st === 'rouse') { if (f.tm <= 0) f.st = 'walk'; }
    else if (f.st === 'idle' || f.st === 'walk') { f.st = 'walk'; if (d > 190 || far || !alive) { if (home() < 8) f.st = 'sleep'; return; } f.n += DT; if (f.n % .5 > .2) go(40); if (d < 36 && f.tm <= 0 && turn(G, f)) { f.st = 'wind'; f.tm = .78; f.c = 0; f.ang = Math.atan2(uy, ux); } }
    else if (f.st === 'wind') { const D = f.c ? .5 : .78; if (f.tm > .2) f.ang = Math.atan2(uy, ux); f.fx = Math.cos(f.ang) < 0 ? -1 : 1; f.tele = { t: 'a', x: f.x, y: f.y, r: 45, ang: f.ang, w: 1.3, d: D, a: 1 - f.tm / D }; if (f.tm <= 0) { f.st = 'sweep'; f.tm = .26; f.tele = null; ev(G, 'sweep', { x: f.x, y: f.y }); let q = Math.abs(Math.atan2(uy, ux) - f.ang) % TAU; if (q > Math.PI) q = TAU - q; if (d < 45 && (q < 1.3 || d < 10)) hurt(G, 2, f.x, f.y, f.k); } }
    else if (f.st === 'sweep') { if (f.tm <= 0) { if (!f.c && d < 60) { f.c = 1; f.st = 'wind'; f.tm = .5; } else { f.st = 'rest'; f.tm = 1.05; } } }
    else if (f.tm <= 0) { f.st = 'walk'; f.tm = .25; }
  }
}
// ---------- 巨雞 ----------
export function startBoss(G, re) { const A = M.ARENA, b = foe('cock', 24 * T, 9.6 * T); b.re = re; b.hp = b.max * (1 - Math.min(.42, (G.S.tired || 0) * .07)); b.st = 'intro'; b.tm = G.fast ? 1 : 2.4; b.ph = 1; b.last = ''; b.fx = -1; G.hay = M.HAY.map(h => ({ ...h })); G.quills = []; G.foes.push(b); G.boss = b; G.S.flag.arena = 0; G.S.flag.met = 1; regrid(G); ev(G, 'boss', { A }); return b; }
// 同一刻一起倒下：算主角贏，留一口氣站著（不然勝利和倒下兩段戲會一起演，當掉）
function fell(G, b) { const P = G.p; if (P.hp <= 0) { P.hp = 1; P.st = 'idle'; P.tm = 0; G.S.deaths--; G.ev = G.ev.filter(e => e.k !== 'down'); } P.inv = Math.max(P.inv, 2); G.quills = []; b.st = 'sit'; b.tm = 0; G.rings = []; G.shots = []; for (const f of G.foes) if (f !== b && f.sum) f.dead = 1; G.bubs = []; G.logs = []; G.tide = null; G.S.tired = 0; if (b.k === 'moth') { G.S.flag.boss3 = 1; b.z = 0; b.rain = null; b.tele = null; for (const s of G.sig) if (s.g === 9) Object.assign(s, { open: 1, t: 0, broken: 0 }); } else if (b.k === 'toad') G.S.flag.boss2 = G.S.flag.pier = 1; else G.S.flag.boss = G.S.flag.arena = 1; regrid(G); G.p.hp = Math.max(G.p.hp, 4); ev(G, 'bossdown', { x: b.x, y: b.y }); }
const ROOF = { x: 24 * T, y: 7 * T, z: 42 };
const PLAN = { 1: ['gust', 'stomp', 'peck', 'run'], 2: ['roost', 'run', 'peck', 'gust', 'stomp', 'crow'], 3: ['gust', 'stomp', 'run', 'rain', 'peck', 'roost', 'crow'] };
const hayIn = (G, x, y, r) => G.hay.find(h => !h.dead && hypot(h.x - x, h.y - y) < r);
// 牠踩到自己掉的羽毛：會痛、會亂了手腳
function prick(G, b, r, k) { const L = G.quills.filter(q => hypot(q.x - b.x, (q.y - b.y) * 1.2) < r); if (!L.length) return 0; G.quills = G.quills.filter(q => !L.includes(q)); ev(G, 'prick', { x: b.x, y: b.y, n: L.length }); b.g = 0; damage(G, b, atkOf(G.S.lv, G.S) * k * Math.min(2, .7 + L.length * .3), b.x, b.y, false, 'pong0'); return L.length; }
function bossStep(G, b) {
  const p = G.p, Lu = lure(G, b), A = M.ARENA; b.flash -= DT; b.tm -= DT; guard(G, b); const [ux, uy, d] = aim(b, Lu), ph = b.hp > b.max * .66 ? 1 : b.hp > b.max * .33 ? 2 : 3, q = ph === 3 ? .84 : 1; b.n += DT;
  const keep = () => { b.x = clamp(b.x, A.x0 + 16, A.x1 - 16); b.y = clamp(b.y, A.y0 + 10, A.y1 - 6); }, face = () => { if (Math.abs(ux) > .15) b.fx = Math.sign(ux); }, set = (s, t) => { b.st = s; b.tm = t; b.D = t; };
  if (ph > b.ph) { b.ph = ph; b.i = 0; b.tele = null; b.z = 0; set('angry', 1.1); ev(G, 'phase', { ph, x: b.x, y: b.y }); for (const h of G.hay) if (h.dead) { h.dead = 0; ev(G, 'hayup', { x: h.x, y: h.y }); } return; }
  if (p.st === 'down') { b.tele = null; if (b.st !== 'idle') set('idle', 9); b.z = 0; return; }
  const next = () => { b.tele = null; b.c = 0; set('walk', ph === 1 ? 1.05 : ph === 2 ? .85 : .65); };
  switch (b.st) {
    case 'intro': case 'angry': case 'idle': if (b.tm <= 0) next(); break;
    case 'walk': { face(); if (d > 42) { b.x += ux * 46 * DT; b.y += uy * 46 * DT; b.walk = (b.walk || 0) + DT; } keep(); if (b.tm <= 0) { const L = PLAN[ph]; b.i = (b.i || 0); let k = L[b.i % L.length]; b.i++; if (k === 'peck') set('pw', .62 * q); else if (k === 'stomp') set('sw', .6 * q); else if (k === 'run') set('rw', .8 * q); else if (k === 'crow') set('cw', .95); else if (k === 'gust') set('gw', .6); else if (k === 'rain') set('fw', .7); else if (k === 'roost') { set('uw', .55); b.back = 0; } b.c = 0; } break; }
    case 'pw': face(); if (b.tm > .36) { const m = Math.min(d, 62); b.tx = b.x + ux * m; b.ty = b.y + uy * m; } b.tele = { t: 'c', x: b.tx, y: b.ty, r: 16, d: b.D, a: 1 - b.tm / b.D }; if (b.tm <= 0) { const e = hypot(b.tx - b.x, b.ty - b.y); if (e > 30) { b.x += (b.tx - b.x) * (1 - 30 / e); b.y += (b.ty - b.y) * (1 - 30 / e); } keep(); ev(G, 'peck', { x: b.tx, y: b.ty }); if (in2(p.x - b.tx, p.y - b.ty, 16)) hurt(G, 2, b.x, b.y, 'peck'); b.tele = null; b.c++; if (b.c < (ph === 3 ? 3 : 2)) set('pw', .52 * q); else set('kw', .66 * q); } break;
    case 'kw': b.tele = { t: 'c', x: b.x, y: b.y, r: 36, d: b.D, a: 1 - b.tm / b.D }; if (b.tm <= 0) { b.tele = null; ev(G, 'sweep', { x: b.x, y: b.y }); ev(G, 'land', { x: b.x, y: b.y }); if (in2(p.x - b.x, p.y - b.y, 36)) hurt(G, 2, b.x, b.y, 'kick'); set('tired', 1.15); } break; // 啄完往身邊掃一圈：貼著牠的人要先讓開
    case 'stuck': if (b.tm <= 0) next(); break;
    case 'sw': face(); if (b.tm <= 0) { b.sx = b.x; b.sy = b.y; set('air', .78); ev(G, 'bigjump', { x: b.x, y: b.y }); } break;
    case 'air': { const k = 1 - b.tm / .78; if (k < .5) { b.tx = clamp(Lu.x, A.x0 + 16, A.x1 - 16); b.ty = clamp(Lu.y, A.y0 + 10, A.y1 - 6); } b.x += (b.tx - b.x) * Math.min(1, DT / Math.max(.02, b.tm) * 1.2); b.y += (b.ty - b.y) * Math.min(1, DT / Math.max(.02, b.tm) * 1.2); b.z = Math.max(Math.sin(Math.min(1, k) * Math.PI) * 74, b.z > 30 && k < .3 ? 42 : 0); b.tele = { t: 'c', x: k < .5 ? b.tx : b.tx, y: b.ty, r: 35, d: .78, a: k }; if (b.tm <= 0) { b.z = 0; b.tele = null; b.x = b.tx; b.y = b.ty; ev(G, 'slam', { x: b.x, y: b.y }); if (in2(p.x - b.x, p.y - b.y, 35)) hurt(G, 3, b.x, b.y, 'stomp'); else G.rings.push({ x: b.x, y: b.y, r: 16, v: 100, max: ph === 1 ? 84 : 118, dmg: 2 }); b.c++; { const h = hayIn(G, b.x, b.y, 26); if (h) { h.dead = 1; ev(G, 'hay', { x: h.x, y: h.y }); } } if (prick(G, b, 27, 2)) { if (b.dead) return; set('dizzy', 2.3); } else if (ph === 3 && b.c < 2) set('sw', .4); else set('tired', .95); } break; }
    case 'tired': if (b.tm <= 0) next(); break;
    case 'rw': face(); if (b.tm > .34) { b.tx = ux; b.ty = uy; } b.tele = { t: 'l', x: b.x, y: b.y, ux: b.tx, uy: b.ty, len: 260, w: 22, d: b.D, a: 1 - b.tm / b.D }; if (b.tm <= 0) { b.tele = null; b.done = 0; set('run', 1.7); ev(G, 'dash', { x: b.x, y: b.y, big: 1 }); } break;
    case 'run': { b.walk = (b.walk || 0) + DT * 2.4; b.fx = Math.sign(b.tx) || b.fx; const ox = b.x, oy = b.y; b.x += b.tx * 205 * DT; b.y += b.ty * 205 * DT; const x = b.x, y = b.y; keep(); if (!b.done && hypot(p.x - b.x, (p.y - b.y) * 1.1) < 22) b.done = hurt(G, 3, ox - b.tx * 9, oy - b.ty * 9, 'run') ? 1 : 0; const hh = hayIn(G, b.x, b.y, 23); if (hh) { hh.dead = 1; b.x = hh.x; b.y = hh.y; b.g = 0; ev(G, 'hay', { x: hh.x, y: hh.y, in: 1 }); set('dizzy', 2.7); } else if (x !== b.x || y !== b.y || b.tm <= 0) { b.c++; ev(G, 'land', { x: b.x, y: b.y }); if (ph > 1 && b.c < 2) set('rw', .55); else set('tired', .6); } break; }
    case 'dizzy': if (b.tm <= 0) next(); break;
    case 'cw': face(); if (b.tm <= 0) { set('crow', 1); ev(G, 'bosscry', { x: b.x, y: b.y }); G.rings.push({ x: b.x, y: b.y, r: 14, v: 100, max: 240, dmg: 2 }); const n = G.foes.filter(f => f.sum && !f.dead).length; for (let i = n; i < 2; i++) { const f = foe('soot', i ? A.x1 - 14 : A.x0 + 14, A.y0 + 50 + i * 30); f.sum = 1; f.hp = 16; G.foes.push(f); ev(G, 'pop', { x: f.x, y: f.y }); } } break;
    case 'crow': if (b.tm <= 0) next(); break;
    case 'gw': face(); if (b.tm <= 0) { set('gust', ph === 1 ? 1.5 : 1.7); b.sh = 0; ev(G, 'gust', { x: b.x, y: b.y }); } break;
    case 'gust': face(); if (ph > 1 && p.st !== 'dodge' && d < 190) move(G, p, ux * 34 * DT, uy * 34 * DT); b.sh -= DT; if (b.sh <= 0) { const v = ph === 1 ? 58 : 92; b.sh = ph === 1 ? .7 : .5; const a = Math.atan2(uy, ux); for (const o of ph === 1 ? [0] : ph === 3 ? [-.5, -.17, .17, .5] : [-.36, 0, .36]) G.shots.push({ x: b.x + b.fx * 10, y: b.y - 6, vx: Math.cos(a + o) * v, vy: Math.sin(a + o) * v, t: Math.min(4, (d + 6 + rnd() * 12) / v) }); // 剛開始只飄一根、慢慢的：站著放開手指，自然會把它打回去
      ev(G, 'flap', { x: b.x, y: b.y }); } if (b.tm <= 0) next(); break;
    case 'uw': face(); if (b.tm <= 0) { b.sx = b.x; b.sy = b.y; b.g = 0; b.sk = 0; set('fly', .8); ev(G, 'bigjump', { x: b.x, y: b.y }); } break;
    case 'fly': { const k = 1 - Math.max(0, b.tm) / .8; b.x = b.sx + (ROOF.x - b.sx) * k; b.y = b.sy + (ROOF.y - b.sy) * k; b.z = ROOF.z * k + Math.sin(k * Math.PI) * 30; if (b.tm <= 0) { b.z = ROOF.z; set('roost', 5.2); b.sh = .7; } break; }
    case 'roost': face(); if (Lu !== p) b.tm = Math.min(b.tm, .5); b.sh -= DT; if (b.sh <= 0 && b.tm > .8) { b.sh = ph === 3 ? 1.15 : 1.4; const a = Math.atan2(Lu.y - b.y - 10, Lu.x - b.x); for (const o of ph === 3 ? [-.3, 0, .3] : [-.16, .16]) G.shots.push({ x: b.x, y: b.y + 8, vx: Math.cos(a + o) * 84, vy: Math.sin(a + o) * 84, t: d / 84 }); ev(G, 'flap', { x: b.x, y: b.y }); } if (b.tm <= 0) { b.c = 1; set('air', .78); ev(G, 'bigjump', { x: b.x, y: b.y }); } break;
    case 'fall': { const k = 1 - Math.max(0, b.tm) / .45; b.y = b.sy + (A.y0 + 30 - b.sy) * k; b.z = b.sz * (1 - k * k); if (b.tm <= 0) { b.z = 0; ev(G, 'bonk', { x: b.x, y: b.y, big: 1 }); set('dizzy', 2.4); } break; }
    case 'fw': if (b.tm <= 0) { set('rain', 2.2); b.sh = 0; b.rain = []; } break;
    case 'rain': b.sh -= DT; if (b.sh <= 0 && b.tm > 0) { b.sh = .38; const on = rnd() < .5; b.rain.push({ x: on ? p.x : rr(A.x0 + 12, A.x1 - 12), y: on ? p.y : rr(A.y0 + 8, A.y1 - 8), tm: 1 }); } if (b.tm <= 0 && !b.rain.length) next(); break;
  }
  if (b.rain) { for (const r of b.rain) { r.tm -= DT; if (r.tm <= 0) { ev(G, 'land', { x: r.x, y: r.y }); if (hypot(p.x - r.x, p.y - r.y) < 12) hurt(G, 1, r.x, r.y, 'rain'); } } b.rain = b.rain.filter(r => r.tm > 0); }
}
export const H = { lure, guard, returned, breakGuard, DT, turn, hurt, move, ev, aim, rnd, rr, wall, damage, atkOf, regrid, foe, maxHp, doorHit }, F2 = { crab: Y.crab, frog: Y.frog, jelly: Y.jelly, lant: Z.lant, stamp: Z.stamp, crane: Z.crane }; export const startToad = (G, re) => Y.startToad(G, H, re), startMoth = (G, re) => Z.startMoth(G, H, re);
// 打回頭目身上的東西：兩下就會讓牠失去平衡
export function returned(G, b, x, y, k = 1.4, n = 1) { damage(G, b, atkOf(G.S.lv) * k, x, y, false, b.g ? 'pong' : 'pong0'); if (b.dead) return; b.back = (b.back || 0) + n; if (b.back >= 2) { b.back = 0; if (b.st === 'roost') drop(G, b); else if (!['dizzy', 'fall', 'fly', 'air', 'run', 'tongue', 'angry', 'perch', 'dive'].includes(b.st)) breakGuard(G, b, 2); } }
// ---------- 一步 ----------
export const noIn = () => ({ mx: 0, my: 0, dodge: 0, swing: 0, cry: 0, eat: 0, dx: 0, dy: 0 });
export function step(G, I) {
  G.t += DT; G.S.time += DT; player(G, I); const p = G.p;
  for (const f of G.foes) if (!f.dead) f.k === 'cock' ? bossStep(G, f) : f.k === 'toad' ? Y.toad(G, f, H) : f.k === 'moth' ? Z.moth(G, f, H) : foeStep(G, f); if (p.x > M.POST || G.S.hold === 'moth') Lf.step(G, H); if (p.x > M.FERRY && p.x < M.POST) { Y.water(G, H); Rv.step(G, H); }
  for (let i = 0; i < G.foes.length; i++) { const a = G.foes[i]; if (a.dead || hidden(a) || a.z > 6) continue; const d = hypot(a.x - p.x, a.y - p.y), m = a.r * .7 + 4; if (d < m && d > .01 && p.st !== 'dodge' && a.st !== 'roll' && a.st !== 'dash') move(G, p, (p.x - a.x) / d * .7, (p.y - a.y) / d * .7); for (let j = i + 1; j < G.foes.length; j++) { const b = G.foes[j]; if (b.dead || Math.abs(a.x - b.x) > 20 || Math.abs(a.y - b.y) > 20 || BOSS.has(a.k) || BOSS.has(b.k)) continue; const e = hypot(a.x - b.x, a.y - b.y), w = (a.r + b.r) * .8; if (e < w && e > .01) { const k = (w - e) * .25; move(G, a, (a.x - b.x) / e * k, (a.y - b.y) / e * k); move(G, b, (b.x - a.x) / e * k, (b.y - a.y) / e * k); } } }
  for (const w of G.waves) { w.x += w.vx * DT; w.y += w.vy * DT; w.t -= DT; for (const f of G.foes) if (!f.dead && f.z < 40 && !w.done.includes(f) && hypot(f.x - w.x, f.y - f.z * .6 - w.y) < f.r + 9) { w.done.push(f); damage(G, f, atkOf(G.S.lv) * .5, w.x - w.vx * .1, w.y - w.vy * .1, false, 'echo'); } } G.waves = G.waves.filter(w => w.t > 0);
  for (const s of G.shots) { if (s.dead) continue; if (s.back && s.own) { const o = s.own, y = o.y - o.z * .6, d = hypot(o.x - s.x, y - s.y) || 1; if (o.dead) { s.dead = 1; continue; } s.vx = (o.x - s.x) / d * 230; s.vy = (y - s.y) / d * 230; if (d < o.r + 6) { s.dead = 1; if (BOSS.has(o.k)) { if (o.st !== 'perch' && o.st !== 'fly') returned(G, o, s.x, s.y, 1.3, .7); } else { damage(G, o, atkOf(G.S.lv) * 3, s.x, s.y, false, 'pong'); if (!o.dead) { o.tele = null; o.st = 'stun'; o.tm = 1.2; } } continue; } } s.x += s.vx * DT; s.y += s.vy * DT; s.t -= DT; if (s.t < 0 || hayIn(G, s.x, s.y, 9)) { s.dead = 1; stick(G, s.x, s.y); } if (!s.dead && !s.back && hypot(s.x - p.x, s.y - p.y) < 8 && hurt(G, 1, s.x - s.vx, s.y - s.vy, s.why || 'feather')) s.dead = 1; }
  for (const q of G.quills) q.t -= DT; if (G.quills.length) G.quills = G.quills.filter(q => q.t > 0); for (const h of G.hay) if (!h.dead) { const d = hypot(p.x - h.x, p.y - h.y) || 1; if (d < 14) move(G, p, (p.x - h.x) / d * (14 - d), (p.y - h.y) / d * (14 - d)); } sunStep(G); G.doorSh -= DT; if (!G.open.gate && hypot(p.x - M.DOOR.x, p.y - M.DOOR.y) < 200 && !G.foes.some(f => f.g === 'door' && !f.dead && hypot(f.x - M.DOOR.x, f.y - M.DOOR.y) < 130)) { G.pt = (G.pt || 0) + DT; if (G.pt > 5) { const f = foe('pump', p.x < M.DOOR.x ? 26.8 * T : 21.6 * T, 43.3 * T, -1, 'door'); if (hypot(f.x - p.x, f.y - p.y) > 46) { G.pt = 0; G.foes.push(f); ev(G, 'rustle', { x: f.x, y: f.y }); } } }
  Ty.step(G, H);
  for (const r of G.rings) { const o = r.r; r.r += r.v * DT; if (r.dmg && !r.hit) { const d = hypot(p.x - r.x, (p.y - r.y) * 1.15); if (d > o - 3 && d < r.r + 4 && hurt(G, r.dmg, r.x, r.y, r.why || 'ring')) r.hit = 1; } }
  G.shots = G.shots.filter(s => !s.dead); G.rings = G.rings.filter(r => r.r < r.max); G.foes = G.foes.filter(f => !f.dead || BOSS.has(f.k));
  G.chicks.forEach((c, i) => { if (c.st === 'sleep' && G.sun) { const s = G.sun, d = hypot(s.x - c.x, s.y - c.y); if (d < 100) { c.w = (c.w || 0) + DT; if (c.w > .5 && d > 13) { c.x += (s.x - c.x) / d * 40 * DT; c.y += (s.y - c.y) / d * 40 * DT; c.walk += 40 * DT; c.fx = Math.sign(s.x - c.x) || 1; } else if (d <= 13) { c.st = 'follow'; G.S.chicks[c.i] = 1; ev(G, 'chick', { x: c.x, y: c.y, n: G.S.chicks.filter(Boolean).length }); } } } if (c.st !== 'follow') return; const d = hypot(p.x - c.x, p.y - c.y), w = 15 + i * 8; if (d > 230) { c.x = p.x; c.y = p.y; } if (d > w) { const s = Math.min(1.6, d / 34) * 62 * DT; c.x += (p.x - c.x) / d * s; c.y += (p.y - c.y) / d * s; c.walk += s; if (Math.abs(p.x - c.x) > 2) c.fx = Math.sign(p.x - c.x); } });
}
