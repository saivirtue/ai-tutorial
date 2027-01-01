// 渡口多出來的三段：上游卡住的木頭、撐筏回家、拉住木頭的樁。這裡只有規則，流程在 ferry2.js
import * as M from './map.js'; import { JAM, STAKES, RAFT, eddy } from './ferrymap.js';
const hypot = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const LEN = RAFT.path.slice(1).map((p, i) => hypot(p[0] - RAFT.path[i][0], p[1] - RAFT.path[i][1])); export const ALL = LEN.reduce((a, b) => a + b, 0);
const on = d => { let i = 0; while (i < LEN.length - 1 && d > LEN[i]) d -= LEN[i++]; const q = Math.min(1, d / LEN[i]), a = RAFT.path[i], b = RAFT.path[i + 1]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; };
export const inRaft = (G, x, y, m = 0) => G.raft && Math.abs(x - G.raft.x) < RAFT.w - m && Math.abs(y - G.raft.y) < RAFT.h - m;
// 走到第幾成、來什麼
const WAVES = [[.05, 'soot', -1, 1], [.05, 'soot', -1, -1], [.2, 'log', 1], [.27, 'log', 1], [.33, 'frog', 1, -1], [.34, 'log', 1], [.41, 'jelly', -1, 0], [.48, 'log', -1], [.53, 'crab', 1, 1], [.55, 'log', -1], [.64, 'soot', -1, 1], [.66, 'frog', 1, 1], [.68, 'jelly', 1, 0], [.76, 'log', -1], [.82, 'log', 1], [.87, 'log', -1]];
export function launch(G) { const [x, y] = on(0); G.raft = { d: 0, x, y, i: 0 }; for (const f of G.foes) f.dead = 1; G.bubs = []; G.logs = []; Object.assign(G.p, { x: x - 6, y: y + 4, sink: 0, deep: false, hit: null }); }
export function step(G, h) {
  const { DT, ev } = h, p = G.p, S = G.S;
  if (p.deep) { const e = eddy(p.x, p.y); if (e) h.move(G, p, e.vx * DT, e.vy * DT); }
  // 上游：木頭堆被三條繩子綁著。打回去的木頭只會彈開，刀也割不斷；螃蟹夾得斷
  if (!S.flag.jam) { const J = G.jam ||= { hp: 3 - (S.cuts || []).filter(Boolean).length, n: 1, c: 1, sh: 0, mad: 0, rope: [-46, 0, 46].map((d, i) => ({ x: JAM.x - 40, y: JAM.cy + d, r: 4, cut: S.cuts?.[i] || 0, sh: 0 })) }; J.sh -= DT; J.mad -= DT; for (const r of J.rope) r.sh -= DT; const see = Math.abs(p.y - JAM.cy) < 130 && p.x > JAM.x - 190 && p.x < JAM.x; if (see && p.st !== 'down') { J.n -= DT; if (J.n <= 0) { J.n = 4.6; J.sh = .25; G.logs.push({ x: JAM.x - 16, y: clamp(p.y + h.rr(-14, 14), JAM.y0 + 14, JAM.y1 - 10), vx: -58, vy: 0, t: 2.9, r: 8 }); ev(G, 'logoff', { x: JAM.x - 14, y: p.y }); }
      if (!G.foes.some(f => f.g === 'jam' && !f.dead)) { J.c -= DT; if (J.c <= 0) { J.c = 4; const r = J.rope.filter(r => !r.cut).sort((a, b) => Math.abs(b.y - p.y) - Math.abs(a.y - p.y))[0] || J.rope[0], f = h.foe('crab', r.x - 15, r.y + 5, -1, 'jam'); f.sum = 1; f.st = 'stun'; f.tm = .6; G.foes.push(f); ev(G, 'splash', { x: f.x, y: f.y }); } } }
    for (const r of J.rope) if (!r.cut && p.hit && !p.hit.rope && p.hit.t > .05 && hypot(p.x + p.fx * 12 - r.x, p.y + p.fy * 12 - r.y) < 16) { p.hit.rope = 1; r.sh = .5; r.n = (r.n || 0) + 1; ev(G, 'twang', { x: r.x, y: r.y }); }
    if (p.hit && !p.hit.jam && p.x > JAM.x - 40 && p.x < JAM.x && p.y > JAM.y0 && p.y < JAM.y1 + 6 && p.fx > .3) { p.hit.jam = 1; J.sh = .2; ev(G, 'clunk', { x: p.x + 14, y: p.y }); }
    for (const l of G.logs) if (l.back && !l.gone && l.x > JAM.x - 18 && l.x < JAM.x + 12 && l.y > JAM.y0 - 8 && l.y < JAM.y1 + 8) { l.t = 0; l.gone = 1; J.sh = .6; for (const r of J.rope) if (!r.cut) r.sh = .9; S.thuds = (S.thuds || 0) + 1; ev(G, 'thud', { x: JAM.x - 30, y: l.y, n: S.thuds });
      if (J.mad <= 0) { const c = G.foes.find(f => f.g === 'jam' && !f.dead && (f.st === 'idle' || f.st === 'side')), r = c && J.rope.filter(r => !r.cut).sort((a, b) => hypot(a.x - c.x, a.y - c.y) - hypot(b.x - c.x, b.y - c.y))[0]; if (r) { J.mad = 6; c.st = 'goto'; c.tm = 2; c.pick = r; } } } // 繩子一抖，旁邊那隻就忍不住去夾
    if (J.hp <= 0 && !J.done) { J.done = .7; } if (J.done > 0 && (J.done -= DT) <= 0) { S.flag.jam = 1; h.regrid(G); for (const f of G.foes) if (f.g === 'jam') f.sum = 0; ev(G, 'jam', { x: JAM.x, y: JAM.cy }); } }
  // 樁：夠重的人踩上去才會下去
  if (S.hold === 'toad' && S.flag.lit2) STAKES.forEach((s, i) => { if (!S.stakes?.[i] && p.sink > 0 && !p.deep && hypot(p.x - s.x, p.y - s.y) < 30) { (S.stakes ||= [0, 0, 0])[i] = 1; if (S.stakes.every(Boolean)) S.flag.road = 1; h.regrid(G); ev(G, 'stake', { i, x: s.x, y: s.y }); } });
  for (const s of STAKES) if (p.hit && !p.hit.stake && p.hit.k !== 'slam' && hypot(p.x + p.fx * 12 - s.x, p.y + p.fy * 12 - s.y + 3) < 15) { p.hit.stake = 1; s.sh = .3; ev(G, 'clunk', { x: s.x, y: s.y }); }
  const r = G.raft; if (!r) return; if (p.st === 'down') return;
  const [x, y] = on(r.d += RAFT.v * DT), dx = x - r.x, dy = y - r.y; r.x = x; r.y = y; for (const o of [p, ...G.foes]) { o.x += dx; o.y += dy; if (o.hx) { o.hx = x; o.hy = y; } for (const [a, b] of [['tx', 'ty'], ['sx', 'sy']]) if (o[a]) { o[a] += dx; o[b] += dy; } } for (const g of G.rings) { g.x += dx; g.y += dy; }
  p.x = clamp(p.x, x - RAFT.w + 5, x + RAFT.w - 5); p.y = clamp(p.y, y - RAFT.h + 6, y + RAFT.h - 4); for (const f of G.foes) if (f.k !== 'jelly') { f.x = clamp(f.x, x - RAFT.w + 7, x + RAFT.w - 7); f.y = clamp(f.y, y - RAFT.h + 7, y + RAFT.h - 5); }
  while (r.i < WAVES.length && r.d / ALL > WAVES[r.i][0]) { const [, k, a, b] = WAVES[r.i++]; if (k === 'log') G.logs.push({ x: x + a * 150, y: clamp(p.y + h.rr(-8, 8), y - 20, y + 20), vx: -a * 78, vy: 0, t: 3.9, r: 8 }); else { const f = h.foe(k, x + a * (k === 'jelly' ? 96 : RAFT.w - 10), y + b * (RAFT.h - 9)); f.hx = x; f.hy = y; f.sum = 1; f.tm = .7; if (k !== 'jelly') f.st = 'stun'; G.foes.push(f); ev(G, 'splash', { x: f.x, y: f.y }); } }
  if (r.d >= ALL) { S.flag.raft = 1; G.raft = null; for (const f of G.foes) f.dead = 1; G.logs = []; G.bubs = []; Object.assign(p, { x: RAFT.end[0], y: RAFT.end[1], sink: 0, deep: false }); ev(G, 'landed', {}); }
}
