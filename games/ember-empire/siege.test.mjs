// 前排擋火、據點多隊伍就多：node siege.test.mjs
import * as R from './rules.js'; import { assign } from './auto.js'; import assert from 'node:assert/strict';
const on = (S, ids, own, type = 'lumber') => { for (const id of ids) Object.assign(R.site(S, id), { own, type, linked: true, fire: 100 }); };
// 沒有守軍的大篝火，外面還有八座據點；我方從 20 外一起出發
function siege(kinds, late = [], seed = 1) {
  const S = R.newGame(seed, 1, { map: 0, fac: ['keep', 'bone'], pvp: true }), base = S.squads.find(q => q.own === 0 && q.k === 'shield'), H = R.site(S, 'H'); S.cyc.next = 1e9; S.side[0].back = S.side[1].back = 1e9;
  on(S, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'J'], 1); const put = (k, i, z) => Object.assign(structuredClone(base), { id: S.nid++, k, trait: 'kind', hp: R.UNIT[k].hp, max: R.UNIT[k].hp, x: H.x + (i % 6 - 2.5) * 2, z: H.z + z + Math.floor(i / 6) * 2 });
  S.squads = kinds.map((k, i) => put(k, i, 20)); R.step(S, .05); H.fire = R.fireMax(S, H); const go = L => { const ids = L.map(q => q.id); R.order(S, 0, ids, { site: 'H' }); assign(S, 0, ids, { site: 'H' }); }; go(S.squads);
  const run = sec => { for (const end = S.t + sec; S.t < end && !S.over;) { R.step(S, .05); S.ev.length = S.shots.length = 0; } }; if (late.length) { run(14); const L = late.map((k, i) => put(k, i, 20)); S.squads.push(...L); go(L); } run(75); return S;
}
const men = n => Array.from({ length: n }, (_, i) => ['shield', 'axe', 'bow'][i % 3]);
for (const seed of [1, 2, 3]) {
  assert.equal(siege(['snuff', ...men(5)], [], seed).over?.win, 0, '有人擋，一隊熄火隊就滅得了沒有守軍的大篝火');
  assert.ok(!siege(['snuff'], [], seed).over, '熄火隊單獨去還是會倒');
  assert.equal(siege(['snuff', 'snuff', ...men(10)], [], seed).over?.win, 0, '十二隊一起去不會互相擋住');
  assert.equal(siege(men(11), ['snuff'], seed).over?.win, 0, '熄火隊晚到，也擠得進去滅火');
}
{ // 敵兵也先打旁邊的別隊；只剩熄火隊才打他
  const S = R.newGame(3, 1, { map: 0, fac: ['keep', 'orc'], pvp: true }), base = S.squads.find(q => q.k === 'shield'), put = (own, k, x, z) => { const q = Object.assign(structuredClone(base), { id: S.nid++, own, k, trait: 'kind', hp: 1e5, max: 1e5, x, z, to: { x, z }, slot: 0 }); S.squads.push(q); return q; }; S.squads = []; S.side[0].back = S.side[1].back = S.cyc.next = 1e9;
  const sn = put(0, 'snuff', 0, 8), sh = put(0, 'shield', 2, 9), e = put(1, 'bow', 0, 4); R.step(S, .05); assert.equal(e.foe, sh.id); sh.x = sh.to.x = 25; R.step(S, .05); assert.equal(e.foe, sn.id);
}
{ // 隊伍上限
  const S = R.newGame(3, 1, { map: 0, fac: ['orc', 'bone'], pvp: true }); for (const s of S.sites) if (s.type !== 'home') Object.assign(s, { own: -1, type: null, fire: 0, linked: false }); const all = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'i', 'j', 'k', 'l', 'm', 'o'];
  assert.equal(R.cap(S, 0), 4); on(S, all.slice(0, 3), 0); assert.equal(R.cap(S, 0), 4); on(S, all.slice(0, 4), 0); assert.equal(R.cap(S, 0), 5); on(S, all.slice(0, 8), 0); assert.equal(R.cap(S, 0), 6);
  R.site(S, 'a').linked = false; assert.equal(R.cap(S, 0), 5, '斷線的不算'); on(S, all, 0, 'barracks'); assert.equal(R.cap(S, 0), R.CAP_MAX);
}
console.log('全部通過');
