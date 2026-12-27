// 據點升級的規則測試：node upgrades.test.mjs
import assert from 'node:assert';
import * as R from './rules.js'; import { flip, run as remote } from './duo.js';
const mk = (type, land) => { const S = R.newGame(3, 1, { fac: ['bone', 'orc'], pvp: true }); S.squads = []; S.cyc.next = 1e9; S.side[0].wood = S.side[0].iron = 300; const s = R.site(S, 'a'); Object.assign(s, { own: 0, type, fire: 100, linked: true }); if (land) s.land = land; return [S, s]; };
const run = (S, t) => { for (let i = 0; i < t * 20; i++) { S.side[0].back = S.side[1].back = 0; S.side[0].wood = Math.max(S.side[0].wood, 100); R.step(S, .05); } };
const near = (a, b, e = .02) => assert(Math.abs(a - b) < e, `${a} 應該接近 ${b}`);

// 每種據點都是二選一；付錢、施工、只能一次、施工中還沒有效果
for (const [type, U] of Object.entries(R.UPGRADE)) { assert.equal(Object.keys(U).length, 2); for (const k in U) { const [S, s] = mk(type); assert(R.upgrade(S, 0, 'a', k)); assert.equal(S.side[0].wood, 300 - R.UP_COST.wood); assert.equal(S.side[0].iron, 300 - R.UP_COST.iron); assert(!R.up(s, k)); assert(!R.upgrade(S, 0, 'a', k)); run(S, R.UP_T + .2); assert(R.up(s, k)); assert(S.ev.some(e => e.t === 'upgraded')); assert(R.postName(s).includes(U[k].n)); assert(!R.upgrade(S, 0, 'a', Object.keys(U).find(o => o !== k))); } }
{ const [S, s] = mk('lumber'); assert(!R.upgrade(S, 0, 'a', 'bellows')); assert(!R.upgrade(S, 0, 'a', 'constructor')); assert(!R.upgrade(S, 1, 'a', 'saw')); assert(!R.upgrade(S, 0, 'h', 'saw')); S.side[0].iron = 0; assert(!R.upgrade(S, 0, 'a', 'saw')); assert.equal(S.side[0].wood, 300); assert(!s.up); }
// 改用途、熄火就沒了，之後可以重新選
{ const [S, s] = mk('lumber'); R.upgrade(S, 0, 'a', 'saw'); run(S, 11); assert(R.convert(S, 0, 'a', 'forge')); assert(!s.up); run(S, 9); assert(R.upgrade(S, 0, 'a', 'armory')); run(S, 11); s.fire = -1; run(S, .1); assert(!s.up && s.own < 0); }
// 產量多六成
for (const [type, k, r, land] of [['lumber', 'saw', 'wood', 'wood'], ['forge', 'bellows', 'iron', 'iron']]) { const [S, s] = mk(type, land), base = R.income(S, 0)[r]; s.type = null; const none = R.income(S, 0)[r]; s.type = type; s.up = k; near(R.income(S, 0)[r] - none, (base - none) * 1.6); }
// 柴窖：斷線照樣產，撐三倍久
{ const last = k => { const [S, s] = mk('lumber'); s.id = 'a'; s.up = k; s.fire = R.fireMax(S, s); for (const o of S.sites) if (o !== s && o.own === 0) o.type === 'home' || Object.assign(o, { own: -1, type: null, fire: 0 }); s.linked = false; if (k) assert(R.income(S, 0).wood > .9 + .2); let t = 0; while (s.own === 0 && t < 200) { s.linked = false; R.step(S, .05); t += .05; } return t; }; near(last('cellar') / last(null), 3, .1); }
// 補甲棚：回血快三倍；老兵營：血多兩成，火升級後還是多兩成；練兵場：快一倍；高燈：領土更大
{ const heal = k => { const [S, s] = mk('forge'); s.up = k; R.train(S, 0, 'h', 'shield'); run(S, 12); const q = S.squads.find(q => q.own === 0); Object.assign(q, { x: s.x, z: s.z + 4, to: { x: s.x, z: s.z + 4 }, slot: 0, hp: 20 }); run(S, 4); return q.hp - 20; }; near(heal('armory') / heal(null), 3, .1); }
{ const born = k => { const [S, s] = mk('barracks'); s.up = k; assert(R.train(S, 0, 'a', 'shield')); let t = 0; while (!S.squads.some(q => q.own === 0) && t < 30) { run(S, .05); t += .05; } return [S, S.squads.find(q => q.own === 0), t]; }, [S, v] = born('veteran'), [, n, t] = born(null); assert.equal(v.max, Math.round(n.max * 1.2)); near(t / born('drill')[2], 2, .1); S.side[0].ember = 60; R.grow(S, 0, 'long'); run(S, R.GROW_T + 1); assert.equal(v.max, Math.round(170 * 1.12 * 1.2)); }
{ const [S, s] = mk('tower'); const r = R.radius(S, s); s.up = 'lens'; assert(R.radius(S, s) > r * 1.3); }
// 連線：客人下的指令房主收得到；轉半圈後升級不變；存檔往返
{ const [S] = mk('lumber'), H = R.site(S, 'A'); Object.assign(H, { own: 1, type: 'forge', fire: 100, linked: true }); S.side[1].wood = S.side[1].iron = 200; assert(remote(S, flip({ k: 'upgrade', a: ['a', 'bellows'] }))); assert.equal(H.up, 'bellows'); assert.equal(flip(S).sites.find(s => s.id === 'a').up, 'bellows'); assert(!remote(S, { k: 'upgrade', a: ['a', null] })); const Z = R.restore(JSON.parse(JSON.stringify(S))); run(Z, 11); assert(R.up(R.site(Z, 'A'), 'bellows')); }
console.log('全部通過');
