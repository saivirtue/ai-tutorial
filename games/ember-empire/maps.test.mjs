// 地圖和地形的測試：node maps.test.mjs。改了地圖或繞路就跑一次
import assert from 'node:assert';
import * as M from './maps.js'; import * as R from './rules.js'; import { flip } from './duo.js'; import { patrol } from './auto.js';
const D = Math.hypot, onto = (S, own, k, x, z) => { const hp = R.UNIT[k].hp, q = { id: S.nid++, own, fac: S.fac[own], k, name: 't', trait: 'careful', x, z, hp, max: hp, to: { x, z }, slot: 0, sp: 3, mode: 'hold', cd: 0, obey: 0, rest: false, foe: 0, carry: null, face: 0, act: 'idle', kills: 0, chat: -99 }; S.squads.push(q); return q; };
const empty = (map, fac = ['keep', 'bone']) => { const S = R.newGame(5, 1, { map, fac, pvp: true }); S.squads = []; S.piles = []; return S; }, tick = S => { S.side[0].back = S.side[1].back = 0; S.cyc.next = 1e9; R.step(S, .05); }, inside = p => D(M.dry(p).x - p.x, M.dry(p).z - p.z) > .3;
M.MAPS.forEach((m, i) => { // ---- 擺設 ----
  M.useMap(i); const S = M.SITES, at = id => S.find(s => s.id === id); assert(m.d && S.length > 20);
  for (const a of S) for (const b of S) if (a.id < b.id) assert(D(a.x - b.x, a.z - b.z) > 10, `${m.n} ${a.id}${b.id} 太近`);
  for (const s of S) { assert(Math.abs(s.x) < M.W - 3 && Math.abs(s.z) < M.H - 6); for (const l of M.LINES) assert(M.offLine(s, l.pts).d - l.w > 5.4, `${m.n} ${s.id} 離地形太近`); for (const z of M.ZONES) assert(D(z.x - s.x, z.z - s.z) - z.r > 4, `${m.n} ${s.id} 離${z.k}太近`); }
  for (const e of M.EDGES) { const [a, b] = e.map(at); assert(!M.blocked(a, b), `${m.n} 路 ${e} 不通`); for (const s of S) if (!e.includes(s.id)) assert(M.offLine(s, [a, b]).d > 4.5, `${m.n} 路 ${e} 擦過 ${s.id}`); } // 點火人走直線
  assert(!inside({ x: m.relic[0], z: m.relic[1] })); assert([...'ab'].map(c => at(c).land).sort().join() === 'iron,wood'); // 守火人開局的兩座
  // 兩邊對稱：隨便兩點，轉半圈之後通不通要一樣
  let r = 9; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, pt = () => ({ x: (rnd() * 2 - 1) * M.W, z: (rnd() * 2 - 1) * M.H }), neg = p => ({ x: -p.x, z: -p.z });
  for (let n = 0; n < 4000; n++) { const a = pt(), b = pt(); assert.equal(M.blocked(a, b), M.blocked(neg(a), neg(b)), m.n); assert.equal(R.inWoods(a), R.inWoods(neg(a))); const d = M.dry(a); assert(Math.abs(d.x) <= M.W && Math.abs(d.z) <= M.H && !inside(d), `${m.n} 推不出去 ${JSON.stringify(a)}`); }
});
M.MAPS.forEach((m, i) => { // ---- 走路：從各處走到每座據點和亂點的地方，不卡住、不穿過地形 ----
  const S = empty(i); let r = 77 + i, worst = 0; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < 60; n++) { S.squads = []; S.t = 1; const a = M.dry({ x: (rnd() * 2 - 1) * M.W, z: (rnd() * 2 - 1) * M.H }), q = onto(S, 0, 'axe', a.x, a.z), site = n % 2 && M.SITES[n % M.SITES.length], g = site ? { site: site.id } : { x: (rnd() * 2 - 1) * M.W, z: (rnd() * 2 - 1) * M.H }, G = M.dry(site || g); for (const s of S.sites) if (s.type !== 'home') s.fire = 0; S.squads[0].hp = 1e6; R.order(S, 0, [q.id], g); let k = 0;
    while (D(q.x - G.x, q.z - G.z) > 6.4 && k++ < 2400) { const px = { x: q.x, z: q.z }; tick(S); if (S.over) S.over = null; q.hp = q.max = 1e6; assert(!inside(q), `${m.n} 走進地形`); assert(!M.blocked(px, q), `${m.n} 穿過地形`); } assert(k < 2400, `${m.n} 走不到 ${JSON.stringify(g)} 從 ${JSON.stringify(a)}，停在 ${q.x.toFixed(1)},${q.z.toFixed(1)}`); worst = Math.max(worst, k / 20); }
  // 八隊一起過橋或山口：都要到得了
  S.squads = []; const L = Array.from({ length: 8 }, (_, n) => onto(S, 0, 'shield', (n % 4 - 1.5) * 2.4, R.site(S, 'h').z - 6 - (n >> 2) * 2.4)); R.order(S, 0, L.map(q => q.id), { site: 'o' }); let k = 0; while (L.some(q => R.dist(q, { x: 0, z: 0 }) > 7) && k++ < 2400) { tick(S); for (const q of L) q.hp = q.max; } assert(k < 2400, m.n + ' 八隊過不去'); console.log(m.n, '最久走', worst.toFixed(0), '秒；八隊到中央', (k / 20).toFixed(0), '秒');
});
{ // ---- 密林、石陣、隔著溝 ----
  let S = empty(0); const w = M.ZONES.find(z => z.k === 'woods' && z.z > 0), me = onto(S, 0, 'bow', w.x + w.r + 5.5, w.z), foe = onto(S, 1, 'shield', w.x + w.r - 1, w.z); S.sites.forEach(s => { if (s.type !== 'home') Object.assign(s, { own: -1, type: null, fire: 0 }); });
  assert(!R.visible(S, foe)); me.x = foe.x + 4; assert(R.visible(S, foe)); me.x = foe.x + 7; foe.hurt = S.t; assert(R.visible(S, foe)); foe.hurt = -9; foe.x = w.x + w.r + 1; assert(R.visible(S, foe));
  S = empty(0); const st = M.ZONES.find(z => z.k === 'stones' && z.z > 0), b = onto(S, 0, 'bow', st.x, st.z), t = onto(S, 1, 'axe', st.x, st.z - 8.6); t.trait = 'kind'; assert(R.visible(S, t)); tick(S); assert(t.hp < t.max && b.act === 'hit', '石陣上的弩手要射得更遠');
  S = empty(1); const g = M.LINES.find(l => l.k === 'gully' && l.pts[0].z > 0), c = { x: 0, z: M.offLine({ x: 0, z: 12 }, g.pts).z }, A = onto(S, 0, 'axe', 0, c.z + 3), B = onto(S, 1, 'axe', 0, c.z - 3); for (let n = 0; n < 200; n++) tick(S); assert(A.hp === A.max && B.hp === B.max && D(A.x, A.z - c.z - 3) < .5, '隔著溝不會追過去'); const X = onto(S, 0, 'bow', 1, c.z + 2.8); for (let n = 0; n < 40; n++) tick(S); assert(B.hp < B.max, '弩手可以隔溝射'); assert(X);
}
{ // ---- 舊存檔接得回來；客人轉半圈後看到的地形一樣 ----
  const S = R.newGame(3, 1, {}); M.useMap(100); const O = { ...R.newGame(3, 1, { map: 100 }), v: 2, map: 0 }; M.useMap(1); const Z = R.restore(JSON.parse(JSON.stringify(O))); assert.equal(Z.map, 100); assert.equal(M.W, 24); assert.equal(Z.sites.length, M.SITES.length); for (let i = 0; i < 400; i++) { patrol(Z, 0, .05); R.step(Z, .05); }
  const Y = R.restore(JSON.parse(JSON.stringify(S))); assert.equal(Y.map, 0); assert.equal(M.W, 32); const F = flip(JSON.parse(JSON.stringify(S))); for (const s of F.sites) { const o = M.SITES.find(q => q.id === s.id); assert(D(o.x - s.x, o.z - s.z) < 1e-6 && o.land === s.land); }
}
console.log('全部通過');
