// 快戰的電腦對手：看局面決定四隊各去哪。模擬時也拿來扮玩家。
import * as R from './rules.js';
// wait＝多久想一次、miss＝多常看漏、power＝打多痛
export const LEVEL = [{ n: '輕鬆', wait: 6, miss: .45, power: .8 }, { n: '普通', wait: 3.2, miss: .2, power: .95 }, { n: '困難', wait: 1.3, miss: 0, power: 1.15 }];
export const newMind = (own, lv, rnd = Math.random) => ({ own, lv, rnd, cd: 1 + rnd() * 2 });
const str = (q, foes) => q.hp / q.max * (q.k === 'hero' ? 1.1 : 1) * (foes.some(f => R.UNIT[q.k].beats === f.k) ? 1.3 : 1) * (foes.some(f => R.UNIT[f.k].beats === q.k) ? .8 : 1);
export function think(S, m, dt) {
  if ((m.cd -= dt) > 0 || S.over) return; const L = LEVEL[m.lv]; m.cd = L.wait * (.7 + m.rnd() * .6);
  const me = m.own, f = me ? -1 : 1, all = S.squads.filter(R.live), mine = all.filter(q => q.own === me && q.mode !== 'back' && q.hp > q.max * .45), foes = all.filter(q => q.own !== me && q.mode !== 'back'), have = R.ready(S, me), theirs = R.ready(S, 1 - me);
  if (!mine.length) return; const plan = new Map(), sent = id => [...plan].filter(([, v]) => v === id).map(([q]) => q);
  const jobs = S.sites.filter(s => s.k !== 'home').map(s => { const E = foes.filter(e => R.dist(e, s) < 6.5 || e.at === s.id && R.dist(e, s) < 12), need = E.reduce((a, e) => a + str(e, []), 0); let v;
    if (s.k === 'fire') v = s.own === me ? E.length ? 5 : 1.2 : 4.2 + (theirs >= 2 && s.own === 1 - me ? 2 : 0) + (have < 2 ? .8 : -.6);
    else if (s.own === 1 - me) v = s.z * f > 0 ? 3.6 : .9; else if (s.own < 0) v = s.z * f > 0 ? (S.t > 14 ? 2.2 : .6) : -1; else v = E.length ? 2.6 : -1;
    if (s.k === 'spot') v *= m.post ?? 1; // 模擬用：多愛蓋據點
    return { s, E, need, v: v + (m.rnd() - .5) * (L.miss * 5 + .4) }; }).filter(j => j.v > 0 && m.rnd() > L.miss * .5).sort((a, b) => b.v - a.v);
  for (const j of jobs) { const free = mine.filter(q => !plan.has(q)); if (!free.length) break; // 挑近的、剋得住的；打不贏就不送
    const pick = free.map(q => ({ q, c: R.dist(q, j.s) - (q.at === j.s.id ? 5 : 0) - (j.E.some(e => R.UNIT[q.k].beats === e.k) ? 4 : 0) - (q.k === 'hero' && j.s.k === 'fire' ? 2 : 0) })).sort((a, b) => a.c - b.c); let sum = 0; const grp = [];
    for (const { q } of pick) { if (grp.length && sum >= j.need * 1.15) break; grp.push(q); sum += str(q, j.E); }
    if (j.need && sum < j.need * .75 && m.lv) continue; if (j.s.k === 'spot' && j.s.own === me && grp.length > 1) grp.length = 1; for (const q of grp) plan.set(q, j.s.id); }
  for (const q of mine) if (!plan.has(q)) { const t = S.sites.filter(s => s.k === 'fire').sort((a, b) => (a.own === me) - (b.own === me) || R.dist(a, q) - R.dist(b, q))[0]; if (sent(t.id).length < 3) plan.set(q, t.id); }
  let n = 0; for (const [q, id] of plan) if (q.at !== id && n < [1, 2, 4][m.lv]) { R.order(S, me, [q.id], id); n++; } // 手速：簡單的一次只動一隊
}
