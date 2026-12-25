// 背景試玩：機器人一有火就點燈，看一趟要多久、每次要等多久。用法：node tools/simulate.mjs
import { Sim } from '../sim.js';
const rows = [];
for (let s = 1; s <= 200; s++) {
  const g = new Sim(null, s * 77); let last = 0, waits = [], combos = 0, dead = 0, lit = 0;
  while (g.t < 2400) {
    g.step(.1);
    for (const e of g.out.splice(0)) {
      if (e.type === 'arrive') { if (g.cells[e.k].find === 'gate') { rows.push({ t: g.t / 60, waits, combos, lamp: g.memory.lamp, folk: g.folk.length, lit }); dead = 1; break; } g.found(e.k); for (const p of g.folk) if (g.bag.length && !p.item) g.give(g.bag[0], p.id); const o = g.offer(e.k); if (o.length < 3 && g.dug < 9) throw 'offer'; g.build(e.k, o[g.r() * o.length | 0]); last = g.t; }
      if (e.type === 'combo') combos++; if (e.type === 'out') lit++;
      if (e.type === 'visit') g.visit(g.canLamp() ? 'lamp' : 'stay', '冬瓜');
    }
    if (dead) break;
    const d = g.diggable(); if (d.length && !g.busyDig) { const k = d[g.r() * d.length | 0]; if (g.dig(k)) waits.push(g.t - last); }
    if (!d.length && !g.busyDig) throw 'stuck';
  }
  if (!dead) console.log('沒走完', s * 77, g.dug, g.fire);
}
const q = (a, p) => a.sort((x, y) => x - y)[a.length * p | 0], f = x => x.toFixed(1);
console.log('走到門前（分鐘，不含讀字）', f(q(rows.map(r => r.t), .1)), f(q(rows.map(r => r.t), .5)), f(q(rows.map(r => r.t), .9)));
console.log('每次點燈前等多久（秒，中位數）', rows[0].waits.map((_, i) => f(q(rows.map(r => r.waits[i] ?? 0), .5))).join(' '));
console.log('組合', q(rows.map(r => r.combos), .5), '留下的影子', q(rows.map(r => r.lamp), .5), '居民', q(rows.map(r => r.folk), .5), '熄燈', q(rows.map(r => r.lit), .5));
