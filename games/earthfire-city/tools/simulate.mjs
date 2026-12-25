// 背景試玩：機器人一有火就點燈，看一趟要多久、每次要等多久。用法：node tools/simulate.mjs
import { Sim } from '../sim.js';
import { PICK } from '../play-data.js';
const ACTIVE = +(process.argv[2] ?? 1); // 0＝只點房間，什麼都不幫忙；1＝大約每 4 秒動一次手
const rows = [];
for (let s = 1; s <= 200; s++) {
  const g = new Sim(null, s * 77); let hand = 0, acts = 0, idle = 0, last = 0, waits = [], combos = 0, dead = 0, lit = 0, first, knocks = [], bonds = 0;
  while (g.t < 2400) {
    g.step(.1);
    for (const e of g.out.splice(0)) {
      if (e.type === 'arrive') { if (g.cells[e.k].find === 'gate') { rows.push({ knocks, bonds,  t: g.t / 60, waits, combos, lamp: g.memory.lamp, folk: g.folk.length, lit, dug: g.dug, busy: acts / (acts + idle) }); dead = 1; break; } g.found(e.k); for (const p of g.folk) if (g.bag.length && !p.item) g.give(g.bag[0], p.id); const o = g.cells[e.k].room ? [g.cells[e.k].room] : g.offer(e.k); if (!o.length || (o.length < 2 && !g.cells[e.k].room)) throw 'offer ' + g.dug; g.build(e.k, o[g.r() * o.length | 0]); first ??= g.t; last = g.t; }
      if (e.type === 'knock') { knocks.push(g.t / 60); const h = g.homes(); g.answer(g.r() < .8 ? 'stay' : g.r() < .5 ? 'soup' : 'no', h[g.r() * h.length | 0]); } if (e.type === 'bond') bonds++;
      if (e.type === 'combo') combos++; if (e.type === 'out') lit++;
      if (e.type === 'visit') g.visit(g.canLamp() ? 'lamp' : 'stay', '冬瓜');
    }
    if (dead) break;
    if (g.t > hand) { hand = g.t + 4; let did = 0; if (ACTIVE) {
      const tr = g.trees.findIndex(t => g.t >= t), pk = Object.keys(g.cells).find(k => g.cells[k].stock), w = g.wishes[0], ing = Object.values(PICK).filter(i => g.basket[i] > 0);
      if (g.ready('kitchen') && ing.length) { const a = w?.x && g.basket[w.x] ? w.x : ing[0], d = g.cook(a, a !== 'flour' && ing[1] && ing[1] !== a ? ing[1] : 'flour'); g.grant('dish', g.folk.map(p => p.id), d.id); did = 1; }
      else if (w && w.type !== 'dish' && w.type !== 'wood' && g.ready(w.type === 'play' ? 'stage' : w.type === 'dream' ? 'bedroom' : w.type === 'color' ? 'tailor' : w.type)) { g.fire += 3; g.grant(w.type, g.folk.map(p => p.id)); g.used(w.type === 'play' ? 'stage' : w.type, 40); did = 1; }
      else if (pk) { g.pickup(pk); did = 1; } else if (tr >= 0) { g.chop(tr); did = 1; } }
      if (did) acts++; else idle++; }
    const d = g.diggable(); if (d.length && !g.busyDig) { const k = d[g.r() * d.length | 0]; if (g.dig(k)) waits.push(g.t - last); }
    if (!d.length && !g.busyDig) throw 'stuck';
  }
  if (!dead) console.log('沒走完', s * 77, g.dug, g.fire);
}
const q = (a, p) => a.sort((x, y) => x - y)[a.length * p | 0], f = x => x.toFixed(1);
console.log('走到門前（分鐘，不含讀字）', f(q(rows.map(r => r.t), .1)), f(q(rows.map(r => r.t), .5)), f(q(rows.map(r => r.t), .9)));
console.log('每次點燈前等多久（秒，中位數）', rows[0].waits.map((_, i) => f(q(rows.map(r => r.waits[i] ?? 0), .5))).join(' '));
console.log('組合', q(rows.map(r => r.combos), .5), '留下的影子', q(rows.map(r => r.lamp), .5), '居民', q(rows.map(r => r.folk), .5), '熄燈', q(rows.map(r => r.lit), .5));
console.log('有事可做的時間', (100 * q(rows.map(r => r.busy), .5)).toFixed(0) + '%', '走到門前點了幾間', q(rows.map(r => r.dug), .5));
console.log('敲門', q(rows.map(r => r.knocks.length), .5), '次，第一次在第', f(q(rows.map(r => r.knocks[0] || 0), .5)), '分鐘；變熟或鬥嘴', q(rows.map(r => r.bonds), .1), q(rows.map(r => r.bonds), .5), q(rows.map(r => r.bonds), .9), '對');
