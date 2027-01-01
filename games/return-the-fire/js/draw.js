// 每一格要畫什麼：地上的東西、人、動物、敵人、火、飄的東西
import * as M from './map.js'; import * as V from './view.js'; import { F } from '../assets/atlas.js'; import { OPEN } from './rules.js'; import * as Y from './ferrydraw.js';
const { T } = M, { spr, put, top, shadow, cast, light, dot, I, view, seen } = V, sin = Math.sin, hyp = Math.hypot;
const C = { ash: I('stone', 2), ash2: I('stone', 3), gold: I('fire', 3), red: I('fire', 1), or: I('fire', 2), wht: I('fire', 4), dust: I('dirt', 3), dust2: I('dirt', 4), soot: I('soot', 1), soot2: I('soot', 2), str: I('wheat', 3), str2: I('wheat', 2), leaf: I('leaf2', 3), pk: I('pink', 3), pk2: I('pink', 4), wh: I('white', 3), wd: I('wood', 3), bl: I('blue', 3), ye: I('beak', 3) };
export const COL = C; let DEC = null; const FLAT = { dy: -30 }, LOW = { dy: -4 }, CUT = { dy: -6 }, BENT = { z: -11, dy: -11 }, WN = [0, 1, 2].map(k => [0, 1, 2].map(n => F[`wheat${k}${n}`])); const BIG = { house: 62, house2: 62, mill: 66, coop: 74 }, BIG2 = { stilt: 1, stilt2: 1 };
// ---------- 飄的東西 ----------
export const parts = [];
export function puff(x, y, n, o = {}) { for (let i = 0; i < n && parts.length < 420; i++) { const a = Math.random() * 6.283, s = (o.v || 40) * (.35 + Math.random() * .8); parts.push({ x: x + (Math.random() - .5) * (o.w || 6), y: y + (Math.random() - .5) * (o.w || 6) * .6, z: o.z ?? 4, vx: Math.cos(a) * s, vy: sin(a) * s * .7, vz: (o.vz ?? 40) * (.4 + Math.random() * .8), g: o.g ?? 140, t: (o.t || .5) * (.6 + Math.random() * .7), i: (o.c || [C.dust])[Math.random() * (o.c || [1]).length | 0], s: o.s && Math.random() < .5 ? o.s : 1, k: o.k, c: o.cc || 0, d: o.d ?? 2.2 }); } }
function stepParts(dt) { for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t -= dt; if (p.t <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } const k = Math.exp(-p.d * dt); p.vx *= k; p.vy *= k; p.vz -= p.g * dt; p.x += (p.vx + (p.sw ? sin(view.t * 3 + p.sw) * 9 : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz *= -.3; p.vx *= .5; p.vy *= .5; } } }
let am = 0;
function ambient(dt, lit) { // 沒亮的地方飄灰，亮了飄花瓣
  am += dt; if (am < .11 || parts.length > 300) return; am = 0; const x = view.cx + Math.random() * (view.w + 40) - 10, y = view.cy + Math.random() * view.h; if (M.zone(x) === 1) { if (Math.random() < .3) parts.push({ x, y, z: 20, vx: 0, vy: 0, vz: -3, g: 0, t: 3, i: C.ash, s: 1, d: 0, sw: x }); return; }
  const c = Math.hypot(x - view.hx, y - view.hy) < view.hue && lit; parts.push({ x, y, z: 30 + Math.random() * 30, vx: c ? -9 : -13, vy: 2, vz: c ? -9 : -7, g: 0, t: 4 + Math.random() * 2, i: c ? [C.pk, C.pk2, C.wh, C.ye][Math.random() * 4 | 0] : Math.random() < .5 ? C.ash : C.ash2, s: 1, d: 0, sw: 1 + Math.random() * 6 });
}
// ---------- 火 ----------
export const flame = (k, x, y, z = 0, o) => spr(k + ((view.t * 11 + x) % 6 | 0), x, y, { z, dy: 1, ...o });
const sunny = (x, y) => view.hue > 0 && hyp(x - view.hx, (y - view.hy) * 1.1) < view.hue ? 1 : 0;
// ---------- 人 ----------
const dir = (x, y) => Math.abs(x) > Math.abs(y) * .85 ? 'r' : y > 0 ? 'd' : 'u';
const LAN = { d: [-7, 6], r: [7, 6], u: [7, 7] };
function hero(G, W) {
  const p = G.p, t = view.t; let d = dir(p.fx, p.fy), fl = d === 'r' && p.fx < 0, k = `hero_${d}_idle${(t * 1.6 | 0) % 2}`, z = 0, lan = 1; if (t % 3.3 < .12) k = `hero_${d}_blink`;
  if (W.pose) { k = W.pose === 'hold' ? 'hero_d_hold' : W.pose === 'sit' ? 'hero_d_sit' : 'hero_d_down'; d = 'd'; fl = false; lan = 0; }
  else if (p.st === 'down') { k = p.tm > -.25 ? 'hero_d_hurt' : 'hero_d_down'; fl = false; lan = 0; }
  else if (p.st === 'dodge') { const q = 1 - p.tm / .3; k = `hero_${d}_roll${Math.min(4, q * 5 | 0)}`; z = sin(q * 3.14) * 5; lan = 0; }
  else if (p.st === 'hurt') k = `hero_${d}_hurt`;
  else if (p.st === 'cry') { k = 'hero_d_hold'; fl = false; lan = 0; }
  else if (p.hit) { const h = p.hit.t; k = `hero_${d}_swing${h < .05 ? 0 : h < .1 ? 1 : h < .17 ? 2 : 3}`; }
  else if (p.st === 'walk') k = `hero_${d}_walk${(p.walk / 5.2 | 0) % 6}`;
  shadow(p.x, p.y, 15); const blink = p.flash > 0 && p.st !== 'hurt' && p.st !== 'down' && (t * 16 | 0) % 2; if (p.sink > 0) z -= p.deep ? 3 : 0; if (p.deep && (t * 5 | 0) % 2 && Math.random() < .12) parts.push({ x: p.x + Math.random() * 6 - 3, y: p.y, z: 22, vx: 0, vy: 0, vz: 16, g: -8, t: .9, i: C.bl, s: 1, d: 0, sw: 2 }); if (!blink) { const o = { c: .72, f: fl, z, s: p.st === 'hurt' && p.tm > .1 ? 255 : p.deep ? 38 : 0 }; spr(k, p.x, p.y, o); cast(k, p.x, p.y, fl, sunny(p.x, p.y)); if (W.cover) top(k, p.x, p.y, { f: fl, z, s: 38 }); }
  const H = W.empty ? 0 : G.S.hold, L = LAN[d], lx = p.x + (fl ? -L[0] : L[0]), sw = p.st === 'walk' ? sin(p.walk * .6) * 1.1 : 0;
  if (lan && !blink) { const o = { z: L[1] + Math.abs(sw), dy: d === 'u' ? -1 : 2 }; spr('lantern', lx + sw, p.y, o); if (H) flame('fs', lx + sw, p.y, L[1] + Math.abs(sw) + 2, { dy: 3 }); }
  if (k === 'hero_d_hold' && (H || W.carry)) flame('fm', p.x, p.y, 22, { dy: 3 });
  if (p.hit && p.hit.t > .05 && p.hit.t < .2) { const a = (p.hit.t - .05) / .05 | 0, big = p.hit.big; spr(`arc_${d}${Math.min(2, a)}`, p.x, p.y, { f: fl, z: 6, dy: d === 'u' ? -2 : 4 }); if (big) spr(`arc_${d}${Math.min(2, a)}`, p.x + p.fx * 6, p.y + p.fy * 5, { f: fl, z: 6, dy: 5, s: 120 }); }
  if (p.sink > 0 && !p.deep) V.ring(p.x, p.y, 11 + sin(t * 8), 1.4, 125, .6); if (p.wet && p.st === 'walk' && Math.random() < .3) puff(p.x, p.y, 1, { c: [C.bl, C.wh], v: 20, vz: 34, t: .35, z: 1 });
  light(p.x, p.y - 8, H || W.carry ? 64 : 34, H || W.carry ? 1 : .8); if (p.slipT > 0) p.slipT -= 1 / 60;
}
export function person(r) { // 居民：r.n 誰、r.fx 面向、r.act 在忙、r.mv 在走
  const d = Math.abs(r.fx || 0) > .5 ? 'r' : 'd', t = view.t + (r.seed || 0); let k = `${r.n}_${d}_`; if (r.sit) k = `${r.n}_d_sit`; else if (r.mv) k += `walk${(r.walk / 6 | 0) % 4}`; else if (r.act) k += `act${(t * 5 | 0) % 4}`; else k += `idle${t % 3.7 < .14 ? 1 : 0}`;
  shadow(r.x, r.y, r.n === 'kid' ? 12 : 15); cast(k, r.x, r.y, d === 'r' && r.fx < 0, sunny(r.x, r.y)); spr(k, r.x, r.y, { f: d === 'r' && r.fx < 0, z: r.up ? 24 : 0, dy: r.up ? 12 : 0 }); if (r.candle) { spr('fs' + ((t * 11 | 0) % 6), r.x + (d === 'r' ? (r.fx < 0 ? -7 : 7) : 6), r.y, { z: 9, dy: 2 }); light(r.x, r.y, 26, .8); }
}
function chick(c) { const sl = c.st === 'sleep', mv = c.walk !== c.ow; c.ow = c.walk; shadow(c.x, c.y, 9); spr(sl ? 'chick_d_sleep' : mv ? `chick_r_walk${(c.walk / 3 | 0) % 4}` : 'chick_r_idle0', c.x, c.y, { f: !sl && c.fx < 0, z: mv ? Math.abs(sin(c.walk * .5)) * 2 : 0 }); if (sl) { const q = view.t * .6 % 1; spr('zz', c.x + 5 + q * 4, c.y, { z: 11 + q * 8, dy: 3 }); } }
export function cock(b, W) { // 巨雞。沒有懷著火的時候用另一套圖
  const g = b.glow !== 0, t = view.t, n = s => (g ? 'cock_' : F['cockb_' + s] ? 'cockb_' : 'cock_') + s; let k = `idle${(t * 2 | 0) % 2}`, D = b.D || 1, q = 1 - b.tm / D; if (t % 2.9 < .13) k = 'blink';
  switch (b.st) { case 'intro': k = b.tm > 1.5 ? 'sit' : b.tm > 1.1 ? 'cw' : `crow${(t * 12 | 0) % 2}`; break; case 'angry': k = b.tm > .7 ? 'hurt' : `crow${(t * 12 | 0) % 2}`; break; case 'walk': if (b.mv !== 0) k = `walk${((b.walk || 0) * 9 | 0) % 6}`; break; case 'run': k = `walk${((b.walk || 0) * 9 | 0) % 6}`; break; case 'pw': k = q < .45 ? 'pk0' : q < .86 ? 'pk0' : 'pk1'; break; case 'stuck': k = b.tm > 1.35 ? 'pk2' : (t * 5 | 0) % 2 ? 'pk2' : 'low'; break; case 'sw': k = 'low'; break; case 'air': k = `air${(t * 10 | 0) % 2}`; break; case 'tired': k = b.tm > .7 ? 'low' : 'idle1'; break; case 'rw': k = (t * 8 | 0) % 2 ? 'low' : 'walk1'; break; case 'dizzy': k = (t * 4 | 0) % 2 ? 'hurt' : 'low'; break; case 'cw': case 'fw': k = 'cw'; break; case 'crow': case 'rain': k = `crow${(t * 12 | 0) % 2}`; break; case 'gw': case 'gust': k = `fl${(t * 9 | 0) % 2}`; break; case 'sit': k = (t * .8 | 0) % 2 ? 'sit' : 'sit1'; break; case 'cry': k = `crow${(t * 12 | 0) % 2}`; break; case 'bow': k = 'cw'; }
  shadow(b.x, b.y, b.z > 20 ? 24 : 38); if (!(b.z > 4)) cast(n(k), b.x, b.y, b.fx < 0, sunny(b.x, b.y)); spr(n(k), b.x, b.y, { f: b.fx < 0, z: b.z || 0, s: b.flash > 0 ? 255 : 0 }); if (g) light(b.x, b.y - 16 - (b.z || 0), 74, 1); if (b.st === 'dizzy') for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; dot(b.x + b.fx * 14 + Math.cos(a) * 10, b.y + sin(a) * 4, C.gold, 2, 44); }
}
// ---------- 敵人 ----------
function foe(f, G, W) {
  const t = view.t, o = { f: f.fx < 0, z: f.z, s: f.flash > 0 ? 255 : 0 }; let k;
  if (f.k === 'cock') { cock(f, W); return; } if (f.k === 'toad') { Y.toad(f, W); return; } if (f.k === 'crab' || f.k === 'frog' || f.k === 'jelly') { Y.foe(f, o); return; }
  if (f.st === 'hide') { if (f.k === 'lurk' && (t * .7 + f.i) % 1 > .12) { dot(f.x - 3, f.y, C.or, 1, 7); dot(f.x + 2, f.y, C.or, 1, 7); } return; }
  shadow(f.x, f.y, f.k === 'weasel' || f.k === 'lurk' ? 20 : f.k === 'scare' || f.k === 'pump' ? 18 : 13);
  if (f.k === 'soot') { k = f.st === 'air' ? 'soot_0' : f.st === 'wind' ? 'soot_4' : f.st === 'rest' ? (f.tm > .6 ? 'soot_4' : 'soot_3') : f.st === 'hop' ? (f.tm % .46 > .18 ? 'soot_1' : 'soot_3') : f.st === 'stun' ? 'soot_3' : (t * 2 + f.i | 0) % 5 ? 'soot_2' : 'soot_sleep'; if (f.st === 'hop' && f.tm % .46 > .18) o.z = sin((f.tm % .46 - .18) / .28 * 3.14) * 6; }
  else if (f.k === 'weasel' || f.k === 'lurk') { k = f.st === 'dash' ? 'weasel_leap' : f.st === 'aim' || f.st === 'rest' || f.st === 'stun' ? 'weasel_low' : `weasel_run${(t * 12 | 0) % 4}`; if (f.st === 'aim' && f.tm < .24) o.x = (t * 30 | 0) % 2; if (f.k === 'lurk') o.c = .5; }
  else if (f.k === 'crow') k = f.st === 'perch' || f.st === 'rest' || f.st === 'stun' ? 'crow_perch' : f.st === 'dive' ? 'crow_dive' : `crow_fly${(t * (f.st === 'aim' ? 14 : 8) | 0) % 4}`;
  else if (f.k === 'pump') { k = f.st === 'sleep' ? 'pump_sleep' : f.st === 'aim' ? ((t * 14 | 0) % 2 ? 'pump_low' : 'pump_wake') : f.st === 'roll' ? `pump_roll${(f.n * 8 | 0) % 8}` : `pump_dizzy${(t * 4 | 0) % 2}`; }
  else k = f.st === 'sleep' ? 'scare_sleep' : f.st === 'wind' ? 'scare_wind' : f.st === 'sweep' ? (f.tm > .17 ? 'scare_hit0' : 'scare_hit1') : f.st === 'rest' ? 'scare_hit1' : f.st === 'stun' ? 'scare_hurt' : f.st === 'rouse' ? ((t * 16 | 0) % 2 ? 'scare_sleep' : 'scare_idle0') : `scare_idle${f.n % .5 > .2 ? 1 : 0}`;
  if (!(f.z > 4)) cast(k, f.x, f.y, f.fx < 0); spr(k, f.x, f.y, o); if (f.st === 'sleep') { const q = (t * .5 + f.i * .3) % 1; spr('zz', f.x + 6 + q * 4, f.y, { z: 18 + q * 9, dy: 3 }); } if (f.st === 'stun' && f.seen) spr('bang', f.x, f.y, { z: 26, dy: 4 });
}
// ---------- 整個畫面 ----------
export function draw(G, W, dt) {
  const t = view.t, S = G.S, p = G.p, lit = view.hue > 0, far = (x, y) => lit && hyp(x - view.hx, (y - view.hy) * 1.1) < view.hue, Z2 = M.zone(view.x) === 2; V.begin(); W.sunny = sunny; if (Z2) Y.water(G, lit); if (!W.still) { stepParts(dt); ambient(dt, lit); } DEC ||= M.decor(); W.cover = 0;
  for (const d of DEC) if (seen(d.x, d.y)) { put(F[d.n], d.x, d.y, d.flat ? FLAT : d.fl ? LOW : undefined); if (!d.flat && !d.fl && d.n !== 'tuft') cast(d.n, d.x, d.y, 0, sunny(d.x, d.y)), shadow(d.x + 3, d.y, d.n.startsWith('pop') ? 17 : d.n === 'dead' ? 14 : 27, 9); }
  for (const q of M.PROPS) { if (!seen(q.x, q.y, 110)) continue; let n = q.n, o; const L = far(q.x, q.y);
    if (BIG[n] && p.y < q.y - 2 && p.y > q.y - BIG[n] && Math.abs(p.x - q.x) < 36) W.cover = 1; else if (n.startsWith('tree') && p.y < q.y && p.y > q.y - 40 && Math.abs(p.x - q.x) < 18) W.cover = 1;
    if ((n === 'house' || n === 'house2') && L) { n += '_lit'; if (Math.random() < .05) parts.push({ x: q.x + 15, y: q.y - 1, z: 62, vx: -4, vy: 0, vz: 11, g: 0, t: 3, i: C.ash2, s: 2, d: 0, sw: 3 }); } else if (n === 'lamp' && W.lamps.has(q)) { n = 'lamp_lit'; light(q.x + 7, q.y - 12, 40, .9); } else if (n === 'gate') n = (q.id === 'gate' ? G.open.gate : G.open.arena) ? 'gate_open' : 'gate'; else if (n === 'coop') n = S.flag.boss ? 'coop_open' : 'coop'; else if (n === 'hatch') { n = S.flag.hatch ? 'hatch_open' : 'hatch'; o = { dy: -14 }; } else if (n === 'nest') o = { dy: -14 }; else if (q.id === 'kidbarrel' && !S.flag.pouch && t % 2.6 < .35) o = { f: (t * 18 | 0) % 2, z: 1 };
    if (q.z === 2) { if ((n === 'stilt' || n === 'stilt2') && L) n += '_lit'; else if (n === 'sluice0') n = 'sluice' + ((W.wheel || 0) % 3); else if (q.id === 'bridge') { if (G.open.bridge) continue; o = { dy: 8 }; } else if (n === 'boat') o = { z: sin(t * 1.3 + q.x) * .7 }; if ((n === 'willow' || BIG2[q.n]) && p.y < q.y - 2 && p.y > q.y - 54 && Math.abs(p.x - q.x) < 30) W.cover = 1; }
    if (q.w) shadow(q.x + 2, q.y - q.d * .35, q.w * 1.16 + 3, q.d * .8 + 5); put(n, q.x, q.y, o); if (q.w && n !== 'altar') cast(n, q.x, q.y, 0, sunny(q.x, q.y)); if (n === 'mill') put(`blades${(W.blade | 0) % 6}`, q.x, q.y, { dy: 2 }); if (q.id === 'stove' && L) light(q.x, q.y - 8, 34, .8); if (q.id === 'wick' && !S.flag.wick) { spr('stub', q.x, q.y, { z: 15, dy: 1 }); light(q.x, q.y - 14, 26 + sin(t * 2) * 3, .7); } }
  for (const f of M.FENCES) if (seen(f.x, f.y)) { const k = `fence${f.l}${f.r}${f.v}`; put(k, f.x, f.y); if (!f.v) cast(k, f.x, f.y, 0, sunny(f.x, f.y)); }
  for (const f of M.FIRES) if (seen(f.x, f.y)) { put('camp', f.x, f.y); flame('fm', f.x, f.y, 4); light(f.x, f.y - 4, 62, 1); if (Math.random() < .06) parts.push({ x: f.x, y: f.y, z: 16, vx: 0, vy: 0, vz: 16, g: -6, t: 1.1, i: C.or, s: 1, d: 0, sw: 4 }); }
  if (W.show) light(W.show.x, W.show.y - 6, 62, .7); if (Z2) { Y.things(G, W); if (G.boss && !G.boss.dead) for (let i = 0; i < 4; i++) put('fence110', M.ARENA2.gate[0] - 24 + i * 16, M.ARENA2.gate[1]); }
  for (const a of [S.home.cock && M.ALTAR, S.home.toad && M.ALTAR2]) if (a && seen(a.x, a.y, 110)) { flame('fb', a.x, a.y, 15); light(a.x, a.y - 12, 96, 1); if (Math.random() < .12) parts.push({ x: a.x, y: a.y, z: 34, vx: 0, vy: 0, vz: 20, g: -6, t: 1.4, i: C.gold, s: 1, d: 0, sw: 4 }); }
  // 麥子：風一陣一陣吹過去；人走過去會往兩邊倒
  const x0 = view.cx - 12, x1 = view.cx + view.w + 12, y0 = view.cy - 4, y1 = view.cy + view.h + 22, near = G.foes.filter(f => !f.dead && f.z < 8 && seen(f.x, f.y, 14));
  for (const w of G.wheat) { if (w.x < x0 || w.x > x1 || w.y < y0 || w.y > y1) continue; if (w.cut) { put(F.stub, w.x, w.y, CUT); continue; } w.p ??= M.noise(w.x / 34, w.y / 26); const a = sin(t * 1.5 - w.x * .045 - w.y * .02) + sin(t * .7 + w.y * .05) * .6; let n = a > .75 ? 2 : a < -.9 ? 0 : 1; const dx = w.x - p.x, dy = w.y - p.y; if (dx < 11 && dx > -11 && dy < 9 && dy > -9) n = dx < 0 ? 0 : 2; else for (const f of near) if (Math.abs(f.x - w.x) < 11 && Math.abs(f.y - w.y) < 9) { if (f.st === 'hide') { if ((t * 1.1 + f.i * .37) % 1 < .2) n = (t * 14 | 0) % 2 * 2; } else n = w.x < f.x ? 0 : 2; break; } put(WN[a > 1 ? 1 : w.p < .4 ? 2 : 0][n], w.x, w.y, dx < 10 && dx > -10 && dy > -2 && dy < 17 ? BENT : undefined); } // 擋在人前面的麥子壓低，才看得到自己
  for (const f of G.foes) { if (f.dead && f.k !== 'cock') continue; if (f.tele) V.tele(f.tele); if (seen(f.x, f.y, 90)) foe(f, G, W); if (f.rain) for (const r of f.rain) { V.tele({ t: 'c', x: r.x, y: r.y, r: 11, a: 1 - r.tm }); spr('feather', r.x, r.y, { z: r.tm * 150, dy: 9 }); flame('fs', r.x, r.y, r.tm * 150 + 2, { dy: 10 }); } }
  const A = G.aim; if (A && !A.dead && p.st !== 'down' && !W.lock) { const op = OPEN.has(A.st), r = A.r + 6 + (op ? Math.abs(sin(t * 9)) * 4 : 0); V.ring(A.x, A.y, r + 2, op ? 3.4 : 1.4, op ? 125 : 115, .7); if (op) for (let i = 0; i < 3; i++) { const q = (t * 1.6 + i / 3) % 1; dot(A.x + (i - 1) * (A.r + 3), A.y, C.wht, 1, 6 + q * 30); } } // 光圈：放開就打牠
  for (const f of G.foes) if (f.bar > 0 && !f.dead && f !== G.boss) { const w = f.k === 'scare' || f.k === 'pump' ? 20 : 14, x = f.x - w / 2, y = f.y - (f.k === 'scare' ? 36 : 24) - f.z; V.bar(x, y, w, Math.max(0, f.hp / f.max)); }
  for (const s of G.shots) { shadow(s.x, s.y + 4, 6); spr('feather', s.x, s.y, { z: 5, f: s.vx < 0, dy: 4 }); dot(s.x - s.vx * .03, s.y - s.vy * .03, C.or, 1, 6); }
  for (const r of G.rings) { V.ring(r.x, r.y, r.r, r.mine ? 5 : 6, r.mine ? 120 : 200); if (r.mine) V.ring(r.x, r.y, r.r * .7, 2, 120); }
  for (const c of G.chicks) if (seen(c.x, c.y)) chick(c);
  for (const r of W.res) if (!r.gone && seen(r.x, r.y, 70)) r.n === 'cock' ? cock(r, W) : r.n === 'toad' ? Y.toad(r, W) : person(r);
  if (W.fireAt) { flame('fm', W.fireAt.x, W.fireAt.y, W.fireAt.z || 0); light(W.fireAt.x, W.fireAt.y - 4, W.fireAt.r || 74, 1); }
  hero(G, W); for (const q of parts) { if (q.k) top(q.k, q.x, q.y, { z: q.z, c: q.c }); else dot(q.x, q.y, q.i, q.s, q.z, q.c); }
  if (!W.title && !(G.boss && !G.boss.dead) && W.way && (!W.lock || W.show) && W.aim) { const [x, y, z] = W.aim, b = Math.round(Math.abs(sin(t * 3)) * 5); if (seen(x, y)) for (let r = 0; r < 5; r++) for (let i = -r; i <= r; i++) dot(x + i * 1.3, y, r < 4 ? C.gold : C.or, 1.4, z + b + r * 1.3); }
  if (M.zone(view.x) !== 1) for (let i = 0; i < 11; i++) { // 最前面一層：離鏡頭近，飄得快、捲得也快
    const w = view.w + 60, h = view.h + 60, X = ((i * 97.3 - view.cx * .4 - t * (16 + i % 4 * 5)) % w + w) % w - 30, Y = ((i * 61.7 - view.cy * .4 + t * (7 + i % 3 * 4) + sin(t * 1.3 + i) * 5) % h + h) % h - 30, c = far(view.cx + X, view.cy + Y); dot(view.cx + X, view.cy + Y, c ? [C.pk, C.pk2, C.ye][i % 3] : C.ash2, 2 + i % 2); }
  for (const g of W.guide) dot(g.x, g.y, g.a ? C.wht : C.gold, 1, 8 + sin(t * 4 + g.q) * 2); V.end(p);
}
