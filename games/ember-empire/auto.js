// 沒派工作的隊伍自己會做的事：新兵集合、巡邏、守據點、養傷、偵察。用跟玩家一樣的指令下令，不碰規則。
// 每隊只有兩種狀態：q.guard 有東西＝駐守（{site} 或 {x,z}，到了就不動，追遠了會回來），沒有＝巡邏。
// q.duty＝玩家派出去辦的事（打、拆、搬、勸降），辦完由 work() 接手：順路再打一座、叫熄火隊來，都沒有就 off()，回到出發前的狀態。t＝最後一次有事做的時間
// 英雄只有駐守，只有燭婆婆可以自己去救火（電腦的本來就會）。連線對戰時兩邊各呼叫一次 patrol(S, own, dt)。
import * as R from './rules.js';
const { dist, site } = R, IDLE = 120, NAG = 120, SPY_R = 14, DONE = 3, WAIT = 10, NEXT_R = 24, BY = 10, POST_R = 9;
export const canRoam = q => !R.isHero(q) || q.k === 'hkeep';
export const isAuto = q => !q.duty && !q.guard && !q.carry && canRoam(q);
export const stateOf = q => q.duty || q.carry ? 'job' : isAuto(q) ? 'patrol' : 'guard';
const mem = (S, own) => S.side[own].auto ||= { t: 0, spy: 140, seen: -99, opts: [], near: -1 };
const sees = (S, own, e) => R.seen(S, own, e);

// 玩家下令之後呼叫：派去打、去搬＝辦完會回到原本的狀態（guard 不動它）；派去別的地方＝駐守在那裡。點在敵方據點腳邊的空地，算是要打那座
export function assign(S, own, ids, to) {
  const L = S.squads.filter(q => q.own === own && ids.includes(q.id)), s = to.site && site(S, to.site);
  const foot = !to.site && !to.relic && !to.cap && !to.wall && R.lit(S, 1 - own).filter(s => dist(s, to) < BY).sort((a, b) => dist(a, to) - dist(b, to))[0], foe = s && s.own === 1 - own, van = L.filter(q => q.k !== 'snuff').map(q => q.id);
  for (const q of L) {
    q.heal = false; q.tail = foe && q.k === 'snuff' && van.length ? van : null; // 熄火隊跟在同行的人後面，走法在 rules.js
    if (to.relic || to.cap || to.wall || foe || foot) q.duty = { k: 'job', site: foot ? foot.id : null, t: S.t }; else { q.duty = null; q.guard = to.site ? { site: to.site, slot: q.slot, t: S.t } : { x: q.to.x, z: q.to.z, slot: q.slot, t: S.t }; }
  }
}
// 切換巡邏或駐守。駐守＝停在現在的地方，旁邊有自己的據點就守那座；巡邏＝馬上放下手邊的事
export function stance(S, own, ids, v) {
  const L = S.squads.filter(q => q.own === own && ids.includes(q.id) && canRoam(q)), posts = R.lit(S, own); if (!L.length) return false;
  for (const q of L) {
    q.duty = q.tail = null; q.heal = false; if (q.carry) { q.guard = v === 'guard' ? { site: R.homeId(own), slot: 1 + q.id % 6, t: S.t } : null; continue; }
    if (v === 'guard') { const s = posts.filter(s => dist(s, q) < POST_R).sort((a, b) => dist(a, q) - dist(b, q))[0]; post(S, own, q, s ? { site: s.id, slot: q.to.site === s.id ? q.slot : 1 + q.id % 6 } : { x: q.x, z: q.z, slot: 0 }); }
    else { q.guard = null; const t = q.to.site && site(S, q.to.site); if ((!t || t.own !== own) && posts.length) { R.order(S, own, [q.id], { site: R.mendAt(posts, q).id }); q.slot = 1 + q.id % 6; } }
  }
  return true;
}
function post(S, own, q, g) { R.order(S, own, [q.id], g.site ? { site: g.site } : { x: g.x, z: g.z }); q.slot = g.slot; q.guard = { ...g, t: S.t, told: false }; }
// 對手選了什麼：要有人靠近他們的據點才看得到。age＝看過的升級，還沒看到的回傳 null
export const known = (S, own) => S.side[1 - own].opts.map((o, i) => mem(S, own).opts[i] || null);

export function patrol(S, own, dt) {
  const A = mem(S, own); if (S.over || (A.t -= dt) > 0) return; A.t = 1;
  const all = S.squads.filter(q => q.own === own && q.hp > 0), foes = [...S.squads.filter(q => q.own !== own && q.hp > 0), ...S.shadows].filter(e => sees(S, own, e)), hm = site(S, R.homeId(own)), fh = site(S, R.homeId(1 - own));
  for (const q of all) if (q.duty && q.duty.k !== 'job') { if (q.duty.k === 'stay') q.guard = { ...q.to, slot: q.slot, t: S.t }; q.duty = null; } // 0.22 的存檔
  spy(S, own, A, all);
  work(S, own, all, foes);
  nag(S, own, A, all);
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
  // 回到出發前的狀態。駐守的那座被搶走了，或英雄還沒有指定過位置，就守最近的一座
  const off = (q, say = true) => {
    q.duty = q.tail = null; let g = q.guard; const lost = g?.site && site(S, g.site).own === 1 - own;
    if ((lost || !g && !canRoam(q)) && posts.length) g = { site: R.mendAt(posts, q).id, slot: R.isHero(q) ? 4 : 1 + q.id % 6 };
    if (g) post(S, own, q, g); if (say) chat(q, g ? 'post' : 'patrol');
  };
  for (const q of all) {
    const d = q.duty; if (!d) { if (q.guard || !canRoam(q)) watch(S, own, q, foes, strike); continue; }
    const t = q.to.site && site(S, q.to.site), still = S.t - d.t;
    if (q.carry || q.mode === 'go' && !t || foes.some(e => dist(e, q) < 8)) { d.t = S.t; continue; }
    const foot = d.site && site(S, d.site); if (foot) { d.site = null; if (foot.own === 1 - own) { strike([q], foot); chat(q, 'next'); continue; } } // 派到敵人的據點腳邊了，就是要打它
    if (t && t.own === 1 - own) { // 正在打這座
      if (dist(q, t) > BY || all.some(o => quencher(o) && o.to.site === t.id)) { d.t = S.t; continue; }
      const sn = all.filter(o => o.k === 'snuff' && isAuto(o) && !o.rest && o.hp > o.max * 0.5).sort((a, b) => dist(a, t) - dist(b, t))[0];
      if (sn) { strike([sn], t); chat(sn, 'bring'); d.t = S.t; continue; }
      const wait = all.find(o => o.k === 'snuff' && o.guard && !o.duty && dist(o, t) < 30); // 熄火隊被叫去旁邊駐守：不擅自動他，提醒一次就等
      if (wait) { if (!d.told) { for (const o of all) if (o.duty && o.to.site === t.id) o.duty.told = true; S.ev.push({ t: 'asksnuff', at: S.t, own, id: wait.id }); } d.t = S.t; continue; }
      if (t.type === 'beacon' || S.sites.some(s => s.own === own && s.queue.some(j => j.k === 'snuff'))) { d.t = S.t; continue; } // 站在大燈塔旁能停住倒數；熄火隊練好就會自己來
      if (still > WAIT) { for (const o of all) if (o.duty && o.to.site === t.id) off(o, false); S.ev.push({ t: 'nosnuff', at: S.t, own, id: t.id }); } continue;
    }
    if (q.to.relic || q.to.cap || q.to.wall) { d.t = S.t; continue; }
    if (still <= DONE) continue;
    // 打完了：同一群人一起決定。還有力氣、有人能滅火、不是晚上，就順路打下一座；大篝火留給玩家決定
    const L = all.filter(o => o.duty && !o.carry && o.k !== 'hkeep' && dist(o, q) < 14 && (t ? o.to.site === t.id : o === q)), fit = L.filter(o => !o.rest && o.hp > o.max * 0.5);
    const s = !S.cyc.night && !S.cyc.warned && (t || by(q)) && fit.some(quencher) && fit.length > 1 && his.filter(s => s.type !== 'home' && dist(s, q) < NEXT_R && sum(fit) > sum(foes.filter(e => dist(e, s) < 12)) * 1.2).map(s => ({ s, v: dist(s, q) - R.behind(S, s.id).length * 2 })).sort((a, b) => a.v - b.v)[0]?.s;
    if (s) { strike(fit, s); S.ev.push({ t: 'next', at: S.t, own, id: s.id }); chat(fit[0], 'next'); if (!fit.includes(q)) off(q); }
    else if (!t && by(q)) { strike([q], by(q)); chat(q, 'next'); } // 牆拆掉了，接著打牆後面那座
    else off(q);
  }
}
// 駐守的人：不擅自撤退也不擅自換地方，快撐不住時只提醒一次；守的據點被敵人點走了才打回來
function watch(S, own, q, foes, strike) {
  const g = q.guard, near = foes.some(e => dist(e, q) < 12); if (g && (near || q.mode === 'go')) g.t = S.t;
  if (q.hp > q.max * 0.6) q.weak = false; else if (q.hp < q.max * 0.35 && near && !q.weak) { q.weak = true; S.ev.push({ t: 'weak', at: S.t, own, id: q.id }); }
  if (g && !q.carry && (g.site ? q.to.site !== g.site : q.to.x !== g.x || q.to.z !== g.z)) post(S, own, q, g); // 搬完火種之類的，目的地被改掉了，回原位
  if (g?.site && q.to.site === g.site && site(S, g.site).own === 1 - own) strike([q], site(S, g.site));
}
// 駐守很久沒事、又沒什麼人在巡邏時提醒一次，不替玩家改決定
function nag(S, own, A, all) {
  if (S.cyc.night || S.cyc.warned || S.t < (A.nag || 0)) return; const L = all.filter(q => q.guard && !q.duty && !q.guard.told && !R.isHero(q) && S.t - q.guard.t > IDLE); if (!L.length || L.length < all.filter(q => isAuto(q) && !R.isHero(q)).length) return;
  A.nag = S.t + NAG; for (const q of L) q.guard.told = true; S.ev.push({ t: 'idle', at: S.t, own, ids: L.map(q => q.id) });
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
