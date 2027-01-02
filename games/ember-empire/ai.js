// 電腦怎麼想：每隔一小段時間看一次局面，用跟玩家一樣的指令下令。
// style：'smart'＝電腦對手；模擬時也拿來代打玩家（'casual' 是比較散漫的打法，'mash' 是亂按）
import * as R from './rules.js';
import { WALL, canWall, buildWall } from './walls.js';
const { dist, site } = R;
const rand = Math.random;
// 對手的性格：每場抽一種，記在 S.mood。沒有性格＝照陣營的打法（模擬時代打玩家用）
export const MOODS = {
  sneak: { n: '愛偷襲', d: '小隊出門，專挑沒人守的據點', tip: '別讓據點落單，他們人少，擋得住' },
  wall: { n: '愛死守', d: '早早築牆蓋塔，很少出門，攢夠人才一次壓上來', tip: '先搶中間的遺跡和火種，別急著硬攻' },
  rich: { n: '愛升級', d: '先搶遺跡和火種，火升得特別快', tip: '看到他們的火變暗，馬上打過去' },
};
export function newMind(style = 'smart', mood = null) { return { style, mood: MOODS[mood] ? mood : null, t: 0, next: 0, plan: null, wait: 45 }; }

const counter = { shield: 'axe', bow: 'shield', axe: 'bow', snuff: 'axe' };
const power = L => L.reduce((n, q) => n + q.hp / 100 * (q.k === 'snuff' ? 0.3 : 1), 0);

export function think(S, own, M, dt) {
  if (S.over) return; M.t += dt; if (M.t < M.next) return;
  const hard = own ? S.diff : 1; M.next = M.t + (M.style === 'smart' ? [3.2, 2, 1.3][hard] : M.style === 'casual' ? 4 : 3);
  if (M.style === 'mash') return mash(S, own);
  const sneak = M.mood === 'sneak', wall = M.mood === 'wall' && S.t < R.FADE + R.late(S), rich = M.mood === 'rich' && S.side[own].age < 2, pace = sneak ? 0.35 : wall ? 2.5 : rich ? 1.3 : 1;
  const p = S.side[own], foe = 1 - own, mine = R.lit(S, own), his = R.lit(S, foe), hr = R.hero(S, own), sq = S.squads.filter(q => q.own === own && !(q === hr && S.fac[own] === 'keep')), en = S.squads.filter(q => q.own === foe && (!R.inWoods(q) || R.seen(S, own, q))); if (!mine.length) return;
  const n = t => mine.filter(s => s.type === t).length + S.workers.filter(w => w.own === own && w.type === t).length, inc = R.income(S, own);
  const fac = S.fac[own], keep = fac === 'keep', bone = fac === 'bone', orc = fac === 'orc'; // 三個陣營打法不同：守火人圍成一片、骷髏等天黑、獸人小隊到處搶
  if (M.style === 'smart' || rand() < 0.4) cast(S, own, M, mine, sq, en);
  // 升級：餘燼夠、家附近沒有敵人、不是快天黑
  const a = R.AGE[p.age + 1];
  if (a && p.ember >= a.cost && !p.grow && !S.cyc.night && (rich || !S.cyc.warned) && !en.some(e => mine.some(s => dist(e, s) < (rich ? 7 : 12))) && (M.style === 'smart' || rand() < 0.3)) {
    const o = Object.keys(a.opts); R.grow(S, own, o[Math.floor(rand() * o.length)]);
  }
  // 蓋據點
  const maxPosts = M.style === 'smart' ? [6, 11, 14][hard] : 10;
  if (mine.length - 1 + S.workers.filter(w => w.own === own).length < maxPosts && p.wood >= R.buildCost(S, own) && S.workers.filter(w => w.own === own).length < 2) {
    const c = S.sites.filter(s => R.canLight(S, own, s) && !S.workers.some(w => w.own === own && w.to === s.id) && !en.some(e => dist(e, s) < 8))
      .map(s => ({ s, v: (s.land === 'ruin' ? (rich ? 15 : 9) : s.land === 'plain' ? 3 : 6) - dist(s, site(S, R.homeId(own))) * 0.16 + R.NEI[s.id].filter(x => site(S, x).own === own).length * (keep ? 3 : 1.5) + rand() * (M.style === 'smart' ? 1.5 : 6) })).sort((x, y) => y.v - x.v)[0];
    if (c) { const s = c.s; let t = s.land === 'wood' ? 'lumber' : s.land === 'iron' ? 'forge' : null;
      const front = his.some(h => R.NEI[s.id].includes(h.id)) || dist(s, site(S, R.homeId(foe))) < R.H * .94;
      if (wall && mine.length > 3 && n('barracks') > 0 && n('tower') < 4 && (front || !t)) t = 'tower';
      if (!t) t = n('barracks') < 1 ? 'barracks' : front && n('tower') < (sneak ? 1 : 3) ? 'tower' : inc.wood < 1.2 ? 'lumber' : inc.iron < 1.6 ? 'forge' : n('barracks') < 3 ? 'barracks' : 'tower';
      const sp = R.FACTION[fac].post; // 專屬據點：薪火堂放在家和前線之間，墓穴放在會打起來的地方；戰營在出征路上蓋
      if (!orc && s.land !== 'wood' && s.land !== 'iron' && n('barracks') > 0 && mine.length >= 4 && R.canPut(S, own, s, sp) && (keep ? n(sp) < 1 || front : front || n(sp) < 1)) t = sp;
      R.light(S, own, s.id, t); }
  }
  if (wall && n('barracks') > 0 && n('tower') < 3 && p.wood > 80 && S.walls.some(w => w.own === own)) { const s = mine.filter(s => s.linked && s.busy <= 0 && ['lumber', 'forge'].includes(s.type) && !s.up && n(s.type) > 1).sort((x, y) => dist(x, site(S, R.homeId(foe))) - dist(y, site(S, R.homeId(foe))))[0]; if (s) R.convert(S, own, s.id, 'tower'); } // 愛死守：重複的生產據點改成塔
  // 戰營：隊伍旁邊有冷火堆、離家又遠，就地蓋一座當前線
  if (orc && p.wood >= R.buildCost(S, own)) { const hm = site(S, R.homeId(own)), s = S.sites.filter(s => dist(s, hm) > R.H * .7 && R.canPut(S, own, s, 'warcamp') && !S.workers.some(w => w.to === s.id) && !en.some(e => dist(e, s) < 6)).sort((x, y) => dist(y, hm) - dist(x, hm))[0]; if (s) R.light(S, own, s.id, 'warcamp'); }
  // 築牆：木柴和鐵有剩，就護住最靠前、斷了最痛的那座
  if (M.style === 'smart' && S.t > (M.mood === 'wall' ? 75 : [240, 170, 110][hard]) && p.wood > (M.mood === 'wall' ? WALL.wood + 15 : R.buildCost(S, own) + WALL.wood * .6) && p.iron > WALL.iron + (M.mood === 'wall' ? 15 : 45) && !S.cyc.warned) {
    const w = mine.filter(s => canWall(S, own, s.id)).map(s => ({ s, v: R.behind(S, s.id).length * 2 + (s.type === 'beacon' ? 12 : s.type === 'home' ? S.t / 150 : 0) - Math.min(...his.map(h => dist(h, s))) * .12 + rand() })).sort((x, y) => y.v - x.v)[0]; if (w && w.v > 0) buildWall(S, own, w.s.id);
  }
  // 據點升級：先顧擴張和練兵，有剩才升；一次只蓋一座
  if (mine.length > 3 && S.t > (rich ? 60 : 100) && p.wood >= R.UP_COST.wood + R.buildCost(S, own) * (mine.length > maxPosts ? .2 : .6) && p.iron >= R.UP_COST.iron + 40 && !S.cyc.warned && !mine.some(s => s.up && s.busy > 0) && (M.style === 'smart' || rand() < 0.3)) {
    const s = mine.filter(s => R.canUpgrade(S, own, s) && !en.some(e => dist(e, s) < 12)).map(s => ({ s, v: (s.type === 'lumber' ? s.land === 'wood' ? 4 : 1 : s.type === 'forge' ? s.land === 'iron' ? 4.5 : 1 : 2.5) + R.behind(S, s.id).length * .4 + rand() * 2 })).sort((x, y) => y.v - x.v)[0]?.s;
    if (s) R.upgrade(S, own, s.id, pickUp(S, s, mine, his));
  }
  // 大燈塔：白焰、資源夠、局面穩就把最靠後的瞭望塔改建
  if (M.style !== 'mash' && p.age >= 2 && !R.beacon(S, own) && S.t > (wall ? 480 : 570) + R.late(S) && p.wood >= R.BEACON.wood && p.iron >= R.BEACON.iron && p.ember >= R.BEACON.ember && sq.length >= 4 && !S.cyc.night) {
    const hm = site(S, R.homeId(own)), t = mine.filter(s => R.canBeacon(S, own, s)).sort((x, y) => dist(x, hm) - dist(y, hm))[0];
    if (t) R.raiseBeacon(S, own, t.id); else if (p.wood > 190 && !mine.some(s => s.type === 'tower' && R.midland(s))) { const s = mine.filter(s => s.linked && R.midland(s) && s.type !== 'home' && s.busy <= 0).sort((x, y) => dist(x, hm) - dist(y, hm))[0]; if (s) R.convert(S, own, s.id, 'tower'); }
  }
  // 兵種進化：有鐵礦、鐵也夠，就讓自己最多的那種兵進化
  if (p.iron >= R.EVO_COST + 40 && sq.length && (p.evo || []).length < (own === 1 && !S.pvp ? [1, 2, 3][S.diff] : 3)) { const n = k => sq.filter(q => q.k === k).length + rand() * .5, k = Object.keys(R.EVO).filter(k => R.canEvolve(S, own, k)).map(k => [k, n(k)]).sort((x, y) => y[1] - x[1])[0]?.[0]; if (k) R.evolve(S, own, k, Object.keys(R.EVO[k])[rand() * 2 | 0]); }
  // 練兵：看到對方什麼就練剋他的；要進攻時保持一隊（後期兩隊）熄火隊
  if (R.army(S, own) < R.cap(S, own) && (mine.length > 2 || S.t > 60)) {
    const at = mine.filter(s => s.linked && ['barracks', 'home', 'warcamp'].includes(s.type) && s.queue.length < 2).sort((x, y) => (y.type === 'barracks') - (x.type === 'barracks') || x.queue.length - y.queue.length)[0];
    const sn = sq.filter(q => q.k === 'snuff').length + mine.reduce((k, s) => k + s.queue.filter(j => j.k === 'snuff').length, 0);
    let k; if (sq.length >= 3 && sn < (R.beacon(S, foe) || S.t > 420 || sq.length >= 6 ? 2 : 1)) k = 'snuff';
    else if (M.style === 'smart' && en.length && rand() < [0.35, 0.6, 0.85][hard]) k = counter[en[Math.floor(rand() * en.length)].k] || ['bow', 'axe'][Math.floor(rand() * 2)]; else k = ['shield', 'bow', 'axe'][Math.floor(rand() * 3)];
    if (at) R.train(S, own, at.id, k);
  }
  // 用兵
  const threat = mine.map(s => ({ s, e: [...en, ...S.shadows].filter(e => dist(e, s) < 11) })).filter(x => x.e.length).sort((x, y) => (y.s.type === 'home') - (x.s.type === 'home') || y.e.length - x.e.length)[0];
  // 燭婆婆不出征：哪座被攻擊就去哪座，平常站在斷了最痛的那座
  const dull = own === 1 && !S.pvp && S.diff < 2; // 輕鬆和普通的電腦反應慢：她幾乎都待在大篝火，據點被打不會趕去，不然太難打
  if (keep && hr && !hr.carry) { const s = threat && !dull ? threat.s : mine.map(s => ({ s, v: s.type === 'beacon' ? 99 : R.behind(S, s.id).length * 2 - dist(s, site(S, R.homeId(foe))) * 0.05 + (hr.to.site === s.id ? 0.5 : 0) })).sort((x, y) => y.v - x.v)[0].s; if (hr.to.site !== s.id) R.order(S, own, [hr.id], { site: s.id }); }
  if (!sq.length) return;
  const free = sq.filter(q => !q.rest && !q.carry), core = free.filter(q => q.k !== 'snuff'), hurt = free.filter(q => q.hp < q.max * 0.4);
  const go = (L, to) => { const I = L.filter(q => to.site ? q.to.site !== to.site : true).map(q => q.id); if (I.length) R.order(S, own, I, to); };
  const pl = M.plan;
  if (pl) {
    const s = site(S, pl.id), L = sq.filter(q => pl.ids.includes(q.id)), sn = true, dn = en.filter(e => dist(e, s) < 10);
    if (s.own !== foe || !sn || L.length < 2 || power(L) < power(dn) * (pl.raid ? 0.85 : 0.55) || (threat && threat.s.type === 'home' && power(threat.e.filter(e => e.k)) > 1.5)) {
      M.plan = null; M.wait = M.t + (s.own !== foe ? (wall ? 45 : 6) : [45, 28, 16][hard] * (orc ? 0.6 : 1) * pace); // 打下來就接著打，打不動就回家休息
      if (s.own === foe) go(L, { site: rally(S, own, mine, his).id });
    } else { if (M.t - pl.t > 70) M.plan = null; if (!pl.raid) return; }
  }
  const away = M.plan ? M.plan.ids : []; // 偷襲的小隊在外面時，其他人照樣守家
  if (away.length) { const home = q => !away.includes(q.id); for (const L of [free, core, hurt]) L.splice(0, L.length, ...L.filter(home)); }
  if (threat && core.length) { const need = Math.max(1, Math.ceil(threat.e.length * 1.3)); go(core.sort((x, y) => dist(x, threat.s) - dist(y, threat.s)).slice(0, M.style === 'casual' ? 1 + (rand() * 3 | 0) : need), { site: threat.s.id }); return; }
  for (const q of hurt) go([q], { site: R.mendAt(mine, q).id });
  const r = S.relics.filter(r => r.home < 0 && !r.by && dist(r, site(S, R.homeId(own))) < R.H * 1.3 && !en.some(e => dist(e, r) < 9)).sort((x, y) => dist(x, core[0] || sq[0]) - dist(y, core[0] || sq[0]))[0];
  if (r && S.t > (rich ? 20 : 100) && core.length > (rich ? 0 : 1) && !S.cyc.night && !sq.some(q => q.to.relic || q.carry)) { const q = core.filter(q => q.hp > q.max * 0.7).sort((x, y) => dist(x, r) - dist(y, r))[0]; if (q) { R.order(S, own, [q.id], { relic: r.id }); return; } }
  // 跪在地上的隊長：近的話派最近的一隊去談
  const cp = S.caps.filter(c => (c.own === own || p.ember >= R.TALK_COST) && !en.some(e => dist(e, c) < 9) && !sq.some(q => q.to.cap === c.id)).map(c => ({ c, q: core.filter(q => dist(q, c) < c.t * 2.2).sort((x, y) => dist(x, c) - dist(y, c))[0] })).find(x => x.q);
  if (cp && R.army(S, own) < R.cap(S, own)) { R.order(S, own, [cp.q.id], { cap: cp.c.id }); return; }
  // 進攻：挑「滅掉它，後面斷最多」而且守得最少的那一座；對方升級火變暗時特別想打
  const fit = free.filter(q => q.hp > q.max * (R.beacon(S, foe) ? 0.4 : 0.65) && !q.to.relic && !q.to.cap), dim = S.side[foe].grow > 8, sn = true, bc = R.beacon(S, foe);
  if (!M.plan && !(wall && S.t < 240 && !dim) && sn && fit.length >= (bc ? 2 : dim || sneak ? 3 : [5, 4, 4][hard] - (orc ? 1 : 0) + (wall ? 2 : 0)) && (!bone || sneak || S.cyc.night || M.t > M.wait + 25 || dim || bc) && (M.t > M.wait || dim || bc) && !(S.cyc.warned && own === 0)) {
    const reach = his.filter(h => h.type === 'home' ? S.t > (own ? [900, 420, 330][hard] : 360) + R.late(S) * .5 : true).map(h => {
      const g = en.filter(e => dist(e, h) < 12), d = Math.min(...mine.map(m => dist(m, h)));
      return { h, v: R.behind(S, h.id).length * 3 + (h.type === 'home' ? 12 - his.length * 1.2 + S.t / 200 + (S.faded ? 8 : 0) : 2) + (h.type === 'beacon' ? 25 : bc && R.behind(S, h.id).includes(bc.id) ? 18 : 0) - power(g) * (sneak && h.type !== 'home' ? 4 : orc ? 2.6 : 1.6) - d * (orc || sneak ? 0.05 : 0.14) - (h.type === 'tower' ? 2 : 0) + (h.fire < 60 ? 2 : 0) + rand() * (M.style === 'smart' ? 2 : 7), g };
    }).sort((x, y) => y.v - x.v)[0];
    const raid = sneak && reach && reach.h.type !== 'home' && reach.h.type !== 'beacon' && !bc, by = q => dist(q, reach.h), team = raid ? [...fit.filter(q => q.k === 'snuff').sort((x, y) => by(x) - by(y)).slice(0, 1), ...fit.filter(q => q.k !== 'snuff').sort((x, y) => by(x) - by(y)).slice(0, 2)] : fit; // 偷襲：一隊熄火隊配兩隊人，其他人留在家
    if (reach && power(team) > power(reach.g) * (bc ? 0.3 : wall ? 1.2 : 0.9)) { M.plan = { id: reach.h.id, ids: team.map(q => q.id), t: M.t, raid }; R.order(S, own, M.plan.ids, { site: reach.h.id }); return; }
  }
  if (M.t > (M.idle || 0)) { M.idle = M.t + 12; const b = rally(S, own, mine, his); go(free.filter(q => !q.to.relic && !q.to.cap), { site: b.id }); }
}
// 二選一：前線的顧耐打，後方的顧產量
function pickUp(S, s, mine, his) {
  const front = his.some(h => dist(h, s) < 24), one = k => mine.some(o => o.up === k);
  if (s.type === 'lumber') return front && R.behind(S, s.id).length ? 'cellar' : 'saw';
  if (s.type === 'forge') return front && !one('armory') ? 'armory' : 'bellows';
  if (s.type === 'barracks') return one('veteran') && rand() < .5 ? 'drill' : 'veteran';
  return front || rand() < .5 ? 'ballista' : 'lens';
}
// 招式：守火人等火快被滅、骷髏和獸人等打到對方據點旁邊
function cast(S, own, M, mine, sq, en) {
  const p = S.side[own], a = R.AGE[p.age + 1]; if (!R.canPower(S, own) || (a && !p.grow && p.ember >= a.cost && S.t < 540)) return;
  if (S.fac[own] === 'keep') { if (mine.some(s => S.t - s.hurt < 3 && s.fire < R.fireMax(S, s) * (s.type === 'home' || s.type === 'beacon' ? 0.6 : 0.45))) R.usePower(S, own); return; }
  const L = sq.filter(q => S.sites.some(s => s.own === 1 - own && s.fire > 0 && dist(s, q) < 14)); if (L.length >= 2 && (en.some(e => L.some(q => dist(e, q) < 10)) || L.some(q => q.act === 'cast'))) R.usePower(S, own);
}
function rally(S, own, mine, his) { const f = site(S, R.homeId(1 - own)); return mine.filter(s => s.linked).sort((a, b) => dist(a, f) - dist(b, f))[S.cyc.night ? 0 : Math.min(1, mine.length - 1)] || site(S, R.homeId(own)); }
function mash(S, own) { // 亂按：隨機蓋、隨機練、隨機派
  const pk = L => L[Math.floor(rand() * L.length)], c = S.sites.filter(s => R.canLight(S, own, s)), h = R.homeId(own);
  if (c.length && rand() < 0.5) R.light(S, own, pk(c).id, pk(R.postsOf(S, own)));
  if (rand() < 0.5) R.train(S, own, h, pk(R.TROOPS));
  const q = pk(S.squads.filter(q => q.own === own)); if (q && rand() < 0.4) R.order(S, own, [q.id], { site: pk(S.sites).id });
  if (rand() < 0.1) R.usePower(S, own);
  if (rand() < 0.1) { const s = pk(S.sites.filter(s => R.canUpgrade(S, own, s))); if (s) R.upgrade(S, own, s.id, pk(Object.keys(R.UPGRADE[s.type]))); }
  if (rand() < 0.1) R.grow(S, own, pk(['long', 'temper', 'blaze', 'heir']));
}
