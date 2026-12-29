// 沒派工作的隊伍自己會做的事：新兵集合、巡邏、守據點、養傷、偵察。用跟玩家一樣的指令下令，不碰規則。
// q.duty＝玩家交代的事：home 回家休息、job 去打、去拆或去搬、stay 守在那裡（守自己的據點就一直守）。沒有 duty＝自己巡邏。
// 交代的事做完之後由 work() 接手：順路再打一座、叫熄火隊來、沒熄火隊就回來，不會站在原地。t＝最後一次有事做的時間
// 英雄不自己出門，等玩家下令，打完會跟著隊伍打下一座或回到最近的據點；只有燭婆婆沒事時會自己去救火（電腦的本來就會）。連線對戰時兩邊各呼叫一次 patrol(S, own, dt)。
import * as R from './rules.js';
const { dist, site } = R, IDLE = 12, SPY_R = 14, DONE = 3, WAIT = 10, HOLD = 30, NEXT_R = 24, BY = 10;
export const isAuto = q => !q.duty && !q.carry && (!R.isHero(q) || q.k === 'hkeep');
const mem = (S, own) => S.side[own].auto ||= { t: 0, spy: 140, seen: -99, opts: [], near: -1 };
const sees = (S, own, e) => R.seen(S, own, e);

// 玩家下令之後呼叫：記住這是哪一種交代
export function assign(S, own, ids, to) {
  const s = to.site && site(S, to.site), k = to.relic || to.cap || to.wall || (s && s.own === 1 - own) ? 'job' : to.site === R.homeId(own) ? 'home' : 'stay';
  for (const q of S.squads) if (q.own === own && ids.includes(q.id)) { q.duty = { k, own: s ? s.own : -1, t: S.t }; q.heal = false; }
}
// 對手選了什麼：要有人靠近他們的據點才看得到。age＝看過的升級，還沒看到的回傳 null
export const known = (S, own) => S.side[1 - own].opts.map((o, i) => mem(S, own).opts[i] || null);

export function patrol(S, own, dt) {
  const A = mem(S, own); if (S.over || (A.t -= dt) > 0) return; A.t = 1;
  const all = S.squads.filter(q => q.own === own && q.hp > 0), foes = [...S.squads.filter(q => q.own !== own && q.hp > 0), ...S.shadows].filter(e => sees(S, own, e)), hm = site(S, R.homeId(own)), fh = site(S, R.homeId(1 - own));
  spy(S, own, A, all);
  work(S, own, all, foes);
  guard(S, own, all.find(q => q.k === 'hkeep' && isAuto(q)), foes, fh);
  const men = all.filter(q => isAuto(q) && !R.isHero(q) && !q.rest).sort((a, b) => a.id - b.id), posts = R.lit(S, own).filter(s => s.linked); if (!men.length || !posts.length) return;
  const go = (q, s) => { if (q.to.site === s.id) return; R.order(S, own, [q.id], { site: s.id }); q.slot = 1 + q.id % 6; };
  const pw = e => e.hp / 100 * (e.k === 'snuff' ? 0.3 : e.k ? 1 : 0.6), danger = s => foes.filter(e => dist(e, s) < 12), closest = (L, q) => [...L].sort((a, b) => dist(a, q) - dist(b, q))[0];
  const risk = posts.map(s => ({ s, e: danger(s) })).filter(x => x.e.length).map(x => ({ ...x, v: (x.s.type === 'home' ? 50 : x.s.type === 'beacon' ? 40 : 0) + R.behind(S, x.s.id).length * 3 + x.e.length })).sort((a, b) => b.v - a.v), safe = posts.filter(s => !risk.some(x => x.s === s));
  // 受傷的先到最近的安全據點養傷
  for (const q of men) q.heal = q.hp < q.max * (q.heal ? 0.85 : 0.5);
  for (const q of men) if (q.heal && safe.length) go(q, R.mendAt(safe, q));
  // 熄火隊很脆弱，待在最前面的安全據點等著出征
  const rally = [...(safe.length ? safe : [hm])].sort((a, b) => dist(a, fh) - dist(b, fh))[0]; for (const q of men) if (q.k === 'snuff' && !q.heal) go(q, rally);
  let free = men.filter(q => q.k !== 'snuff' && !q.heal);
  // 哪座被打就去哪座；明顯打不過就不去送死，除非是大篝火或大燈塔
  for (const { s, e } of risk) {
    const need = e.reduce((n, x) => n + pw(x), 0) * 1.3; let have = all.filter(q => !men.includes(q) && dist(q, s) < 9).reduce((n, q) => n + pw(q), 0); const L = [...free].sort((a, b) => dist(a, s) - dist(b, s));
    if (have + L.reduce((n, q) => n + pw(q), 0) < need * 0.4 && s.type !== 'home' && s.type !== 'beacon') continue;
    for (const q of L) { if (have >= need) break; have += pw(q); free = free.filter(o => o !== q); go(q, s); }
  }
  // 偵察：有還沒看清楚的升級，或太久沒去看了，派一隊到對方據點外面看一眼就回來
  const sc = A.id && free.find(q => q.id === A.id), F = S.side[1 - own], night = S.cyc.night || S.cyc.warned;
  if (A.id && (!sc || A.seen > A.from || S.t - A.from > 45 || night || risk.length || foes.some(e => dist(e, sc) < 8))) { A.id = 0; A.spy = S.t + 90; }
  else if (!A.id && !night && !risk.length && free.length > 2 && (S.t > A.spy || (F.opts.length > A.opts.length && S.t > A.spy - 60)) && F.age < 2 + (F.opts.length > A.opts.length)) {
    const t = R.lit(S, 1 - own).map(s => ({ s, m: closest(posts, s) })).sort((a, b) => dist(a.s, a.m) - dist(b.s, b.m))[0], q = t && [...free].sort((a, b) => b.hp / b.max - a.hp / a.max || dist(a, t.s) - dist(b, t.s))[0];
    if (q) { const d = dist(t.s, t.m), k = Math.min(1, (SPY_R - 1) / d); A.id = q.id; A.from = S.t; R.order(S, own, [q.id], { x: t.s.x + (t.m.x - t.s.x) * k, z: t.s.z + (t.m.z - t.s.z) * k }); S.ev.push({ t: 'chat', at: S.t, own, id: q.id, k: 'scout' }); }
  }
  free = free.filter(q => q.id !== A.id); if (!free.length) return;
  const out = posts.filter(s => s.type !== 'home'); if (!out.length) { for (const q of free) go(q, hm); return; }
  if (night) { // 長夜：各自守一座，先守斷了最痛、又沒人看著的
    const L = out.map(s => ({ s, v: R.behind(S, s.id).length * 2 + (s.type === 'beacon' ? 9 : 0) - (s.type === 'tower' ? 1 : 0) - (all.some(q => !men.includes(q) && dist(q, s) < 8) ? 8 : 0) })).sort((a, b) => b.v - a.v).slice(0, free.length).map(x => x.s);
    for (const s of L) { const q = closest(free, s); go(q, s); free = free.filter(o => o !== q); } for (const q of free) go(q, closest(L, q)); return;
  }
  // 白天：在靠前線的幾座據點之間輪流走
  const way = [...out].sort((a, b) => dist(a, fh) - dist(b, fh)).slice(0, Math.max(2, free.length + 1)).sort((a, b) => a.x - b.x || a.z - b.z), turn = Math.floor(S.t / 22);
  free.forEach((q, i) => go(q, way[(i + turn) % way.length]));
}
// 交代的事做到哪了。玩家下過令的人才會走到這裡，沒下過令的巡邏隊絕不自己進攻
const pow = e => e.hp / 100 * (e.k === 'snuff' ? 0.3 : e.k ? 1 : 0.6), sum = L => L.reduce((n, e) => n + pow(e), 0), quencher = q => q.k === 'snuff' || q.k === 'hbone';
function work(S, own, all, foes) {
  const his = R.lit(S, 1 - own), posts = R.lit(S, own).filter(s => s.linked), chat = (q, k) => S.ev.push({ t: 'chat', at: S.t, own, id: q.id, k });
  const strike = (L, s) => { const ids = L.map(q => q.id); R.order(S, own, ids, { site: s.id }); assign(S, own, ids, { site: s.id }); };
  const by = q => his.filter(s => dist(s, q) < BY).sort((a, b) => dist(a, q) - dist(b, q))[0];
  const off = q => { q.duty = null; if (R.isHero(q) && q.k !== 'hkeep' && posts.length) R.order(S, own, [q.id], { site: R.mendAt(posts, q).id }); }; // 其他人沒了交代就會去巡邏；英雄不巡邏，回最近的據點
  for (const q of all) {
    const d = q.duty; if (!d) continue; const t = q.to.site && site(S, q.to.site), still = S.t - d.t;
    if (q.carry || foes.some(e => dist(e, q) < 8)) { d.t = S.t; continue; }
    if (d.k === 'home') { if (dist(q, site(S, R.homeId(own))) < 9 && q.hp >= q.max * 0.8) q.duty = null; continue; }
    if (d.k === 'stay') {
      if (t && t.own === own) { d.own = own; d.t = S.t; continue; } // 守自己的據點：一直守
      if (q.mode === 'go') { d.t = S.t; continue; }
      const s = !t && by(q); if (s) { if (still > DONE) { strike([q], s); chat(q, 'next'); } continue; } // 站到敵人的據點腳邊了，就是要打它
      if (still > (d.own === own ? IDLE : HOLD) && !(!t && (R.inWoods(q) || R.onStones(q)))) { off(q); chat(q, 'patrol'); } continue; // 空地站久了沒事就回來；密林和石陣是埋伏的地方，不走
    }
    if (t && t.own === 1 - own) { // 正在打這座
      if (dist(q, t) > BY || all.some(o => quencher(o) && o.to.site === t.id)) { d.t = S.t; continue; }
      const sn = all.filter(o => o.k === 'snuff' && (isAuto(o) || o.duty?.k === 'stay' && !o.to.site && dist(o, t) < 20) && !o.rest && o.hp > o.max * 0.5).sort((a, b) => dist(a, t) - dist(b, t))[0];
      if (sn) { strike([sn], t); chat(sn, 'bring'); d.t = S.t; continue; }
      if (t.type === 'beacon' || S.sites.some(s => s.own === own && s.queue.some(j => j.k === 'snuff'))) { d.t = S.t; continue; } // 站在大燈塔旁能停住倒數；熄火隊練好就會自己來
      if (still > WAIT) { for (const o of all) if (o.duty?.k === 'job' && o.to.site === t.id) off(o); S.ev.push({ t: 'nosnuff', at: S.t, own, id: t.id }); } continue;
    }
    if (q.to.relic || q.to.cap || q.to.wall) { d.t = S.t; continue; }
    if (still <= DONE) continue;
    // 打完了：同一群人一起決定。還有力氣、有人能滅火、不是晚上，就順路打下一座；大篝火留給玩家決定
    const L = all.filter(o => o.duty?.k === 'job' && !o.carry && o.k !== 'hkeep' && dist(o, q) < 14 && (t ? o.to.site === t.id : o === q)), fit = L.filter(o => !o.rest && o.hp > o.max * 0.5);
    const s = !S.cyc.night && !S.cyc.warned && (t || by(q)) && fit.some(quencher) && fit.length > 1 && his.filter(s => s.type !== 'home' && dist(s, q) < NEXT_R && sum(fit) > sum(foes.filter(e => dist(e, s) < 12)) * 1.2).map(s => ({ s, v: dist(s, q) - R.behind(S, s.id).length * 2 })).sort((a, b) => a.v - b.v)[0]?.s;
    if (s) { strike(fit, s); S.ev.push({ t: 'next', at: S.t, own, id: s.id }); chat(fit[0], 'next'); if (!fit.includes(q)) off(q); }
    else if (!t && by(q)) { strike([q], by(q)); chat(q, 'next'); } // 牆拆掉了，接著打牆後面那座
    else { off(q); chat(q, 'patrol'); }
  }
}
// 燭婆婆：哪座的火正被滅就去哪座（大篝火優先，再挑近的），再來是敵人靠近的；平常站在外面斷了最痛的那座，離前線近才趕得上。傷重先去養傷
function guard(S, own, h, foes, fh) {
  const posts = h ? R.lit(S, own).filter(s => s.linked) : []; if (!posts.length) return;
  const near = L => L.sort((a, b) => (b.type === 'home') - (a.type === 'home') || (b.id === h.to.site) - (a.id === h.to.site) || dist(a, h) - dist(b, h))[0], calm = posts.filter(s => !foes.some(e => dist(e, s) < 12));
  h.heal = h.hp < h.max * (h.heal ? 0.7 : 0.3);
  const t = h.heal && calm.length ? R.mendAt(calm, h) : near(posts.filter(s => S.t - s.hurt < 3)) || near(posts.filter(s => !calm.includes(s)))
    || (posts.length > 1 ? posts.filter(s => s.type !== 'home') : posts).map(s => ({ s, v: s.type === 'beacon' ? 99 : R.behind(S, s.id).length * 2 - dist(s, fh) * 0.05 + (h.to.site === s.id ? 0.5 : 0) })).sort((a, b) => b.v - a.v)[0].s;
  if (h.to.site !== t.id) R.order(S, own, [h.id], { site: t.id });
}
// 看一眼：有人走到對方據點附近（或自己的大燈塔亮著），就知道他們升級選了什麼、是不是快要升級
function spy(S, own, A, all) {
  const F = S.side[1 - own]; if (!R.shining(S, own) && !R.lit(S, 1 - own).some(s => all.some(q => dist(q, s) < SPY_R))) return; A.seen = S.t;
  const now = F.grow > 0 ? [...F.opts, F.next] : [...F.opts]; for (let i = A.opts.length; i < now.length; i++) S.ev.push({ t: 'spy', at: S.t, own, opt: now[i], age: i + 1 }); A.opts = now;
  const a = R.AGE[F.age + 1]; if (a && !F.grow && F.ember >= a.cost * 0.75 && A.near !== F.age) { A.near = F.age; S.ev.push({ t: 'spy2', at: S.t, own, age: F.age + 1 }); }
}
