// 地圖上的擺設：砍、滾過去撞、跑過去撞、被南瓜撞、抱著火走近，都會有反應。這裡只有規則，樣子和聲音在 main.js、draw.js
import * as M from './map.js';
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// hp 幾下會壞；roll 會滾走；m 掉什麼屑；s 什麼聲音；near 抱著火靠近就有反應
const K = { crate: { hp: 2, m: 'wd', s: 'crate' }, sacks: { hp: 2, m: 'str', s: 'hay' }, barrel: { roll: 1, m: 'wd', s: 'crate' }, pump: { hp: 1, m: 'or', s: 'squash', flat: 1 }, radish: { hp: 1, m: 'leaf', s: 'pluck', flat: 1 }, carrot: { hp: 1, m: 'leaf', s: 'pluck', flat: 1 },
  hay: { m: 'str', s: 'hayup' }, bale: { m: 'str', s: 'hayup' }, bush0: { m: 'leaf', s: 'rustle', soft: 1 }, tree0: { m: 'leaf', s: 'rustle' }, tree1: { m: 'leaf', s: 'rustle' }, tree2: { m: 'or', s: 'rustle', fruit: 1 }, willow: { m: 'leaf', s: 'rustle', fruit: 1 }, dead: { m: 'soot', s: 'caw' },
  rock0: { m: 'wht', s: 'clunk' }, rock1: { m: 'wht', s: 'clunk' }, well: { m: 'ash', s: 'plop' }, laundry: { m: 'wht', s: 'flap', soft: 1 }, cart: { m: 'wd', s: 'creak' }, lamp: { m: 'gold', s: 'ting', near: 1 }, table: { m: 'wht', s: 'ting' }, stump: { m: 'wd', s: 'chop' }, sign: { m: 'wd', s: 'creak' }, stove: { m: 'ash', s: 'clunk' },
  signal: { m: 'gold', s: 'ting' }, bench: { m: 'wd', s: 'creak' }, rack: { m: 'bl', s: 'flap', fruit: 1 }, boat: { m: 'bl', s: 'plop', rad: 20 }, bellpost: { m: 'gold', s: 'bell' }, post: { m: 'wd', s: 'chop' }, house: { m: 'dust', s: 'knock' }, house2: { m: 'dust', s: 'knock' }, stilt: { m: 'dust', s: 'knock' }, stilt2: { m: 'dust', s: 'knock' }, mill: { m: 'dust', s: 'knock' }, office: { m: 'dust', s: 'knock' }, hut: { m: 'dust', s: 'knock' }, mailbox: { m: 'wht', s: 'ting', fruit: 1 }, heap: { m: 'wht', s: 'flap', soft: 1, fruit: 1 }, parcels0: { hp: 2, m: 'wd', s: 'crate' }, parcels1: { hp: 3, m: 'wd', s: 'crate' }, pine0: { m: 'leaf', s: 'rustle' }, pine1: { m: 'leaf', s: 'rustle', fruit: 1 }, clock: { m: 'gold', s: 'ting' }, winch: { m: 'wd', s: 'creak' } };
const SKIP = new Set(['kidbarrel', 'ticket', 'stake', 'wheel', 'bridge', 'hatch', 'gate', 'arena', 'wick', 'gate3', 'lampy']), TOYS = M.PROPS.filter(q => K[q.n] && !SKIP.has(q.id)); TOYS.forEach((q, i) => { q.toy = i; });
export const gone = () => TOYS.some(q => q.gone && q.w);
export function reset(G, h) { const g = gone(); for (const q of TOYS) { q.gone = 0; q.dmg = 0; q.sh = 0; q.cool = 0; q.fr = 0; } G.balls = []; G.drops = []; if (g && G.grid) h.regrid(G); }
// 點到這樣東西的邊有多遠
const gap = (q, x, y) => { const k = K[q.n]; if (!q.w) return hyp(x - q.x, y - q.y) - (k.rad || 5); const dx = Math.max(Math.abs(x - q.x) - q.w / 2, 0), dy = y > q.y ? y - q.y : y < q.y - q.d ? q.y - q.d - y : 0; return hyp(dx, dy); };
const crumb = (G, q, n = 1) => { for (let i = 0; i < n; i++) G.drops.push({ x: q.x + (i - (n - 1) / 2) * 12, y: q.y + 7, z: 12, vz: 60, t: 16, a: .35 }); };
function smash(G, h, q, a, b) { q.gone = 1; if (q.w) h.regrid(G); const r = M.hash(q.x, q.y + 5); if (r < (q.w ? .42 : .25)) crumb(G, q); h.ev(G, 'toy', { how: 'smash', q, x: q.x, y: q.y, s: K[q.n].s, m: K[q.n].m, a, b, mouse: q.w && r > .8 }); }
export function hit(G, h, q, pow, a, b) { // pow：1 砍一下 2 整個人撞上去 3 南瓜
  const k = K[q.n]; if (q.gone || q.cool > 0) return; q.cool = .3; q.sh = .45; q.n2 = (q.n2 || 0) + 1;
  if (k.roll && pow < 3) { q.gone = 1; h.regrid(G); const d = hyp(a, b) || 1; G.balls.push({ x: q.x, y: q.y - 2, vx: a / d * 165, vy: b / d * 165, t: 2.2, w: 0, hit: [] }); return h.ev(G, 'toy', { how: 'push', q, x: q.x, y: q.y, s: 'barrel', m: k.m }); }
  if (k.hp) { q.dmg += pow; if (q.dmg >= k.hp) return smash(G, h, q, a, b); } else if (k.roll) return smash(G, h, q, a, b);
  if (k.fruit && !q.fr && q.n2 % 2 === 0 && M.hash(q.x + 1, q.y) < .6) { q.fr = 1; crumb(G, q); }
  h.ev(G, 'toy', { how: 'hit', q, x: q.x, y: q.y, s: k.s, m: k.m, a, b, n: q.n2 });
}
export function step(G, h) {
  const p = G.p, { DT } = h, sw = p.hit && p.hit.t > .07 && p.hit.t < .19, ro = p.st === 'dodge', ru = p.st === 'walk' && p.run > .7, done = sw ? p.hit.toy ||= [] : null, ho = G.S.hold, rl = G.foes.filter(f => !f.dead && f.z < 8 && (f.st === 'roll' || f.k === 'pump' && f.st === 'dizzy' && f.tm > 1.86 || f.k === 'cock' && f.st === 'run'));
  for (const q of TOYS) { if (q.sh > 0) q.sh -= DT; if (q.cool > 0) q.cool -= DT; if (q.gone) continue; const dx = q.x - p.x, dy = q.y - p.y; if (dx < 70 && dx > -70 && dy < 60 && dy > -60) {
      if (sw && !done.includes(q) && gap(q, p.x + p.fx * 11, p.y + p.fy * 10) < (p.hit.k === 'slam' ? 24 : 9)) { done.push(q); hit(G, h, q, p.hit.big || p.hit.k === 'slam' ? 2 : 1, p.fx, p.fy); }
      else if (ro && gap(q, p.x + p.fx * 5, p.y + p.fy * 5) < 5) hit(G, h, q, 2, p.fx, p.fy);
      else if (ru && !(q.cool > 0) && gap(q, p.x + p.fx * 5, p.y + p.fy * 5) < 4 && (K[q.n].soft || dx * p.fx + dy * p.fy > 0)) { hit(G, h, q, K[q.n].flat ? 1 : .6, p.fx, p.fy); if (!K[q.n].soft && !K[q.n].flat) q.cool = 1.2; }
      if (K[q.n].near && ho && p.st !== 'down' && hyp(dx, dy) < 25) { q.lt = (q.lt || 0) + DT; if (q.lt > .12 && !q.on) { q.on = 1; h.ev(G, 'toy', { how: 'light', q, x: q.x, y: q.y, s: 'lamp', m: 'gold' }); } } }
    for (const f of rl) if (Math.abs(f.x - q.x) < 60 && Math.abs(f.y - q.y) < 50 && gap(q, f.x + f.tx * 6, f.y + f.ty * 6) < 6) hit(G, h, q, 3, f.tx, f.ty); }
  // 滾走的木桶：撞倒路上的，碰到牆就散開
  for (const b of G.balls) { b.t -= DT; b.w += DT * hyp(b.vx, b.vy); const k = h.move(G, b, b.vx * DT, b.vy * DT, 6); b.vx *= .992; b.vy *= .992; for (const f of G.foes) if (!f.dead && f.z < 14 && f.st !== 'hide' && !b.hit.includes(f) && hyp(f.x - b.x, f.y - b.y) < f.r + 8) { b.hit.push(f); h.damage(G, f, h.atkOf(G.S.lv) * 1.6, b.x, b.y, true, 'barrel'); } for (const q of TOYS) if (!q.gone && Math.abs(q.x - b.x) < 50 && Math.abs(q.y - b.y) < 40 && gap(q, b.x, b.y) < 8) hit(G, h, q, 2, b.vx, b.vy); if (k) h.doorHit(G, b.x, b.y); if (k || b.t <= 0) { b.dead = 1; const r = M.hash(b.x | 0, b.y | 0); if (r < .3) crumb(G, b); h.ev(G, 'toy', { how: 'smash', q: { n: 'barrel' }, x: b.x, y: b.y, s: 'crate', m: 'wd', a: b.vx, b: b.vy }); } } if (G.balls.length) G.balls = G.balls.filter(b => !b.dead);
  for (const d of G.drops) { d.t -= DT; d.a -= DT; d.vz -= 220 * DT; d.z += d.vz * DT; if (d.z < 0) { d.z = 0; d.vz *= -.4; } if (d.a <= 0 && p.st !== 'down' && p.hp < h.maxHp(G) && hyp(d.x - p.x, d.y - p.y) < 14) { d.t = 0; p.hp = Math.min(h.maxHp(G), p.hp + 1); h.ev(G, 'crumb', { x: d.x, y: d.y }); } } if (G.drops.length) G.drops = G.drops.filter(d => d.t > 0);
}
