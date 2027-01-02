// 兵種進化的規則測試：node evolve.test.mjs
import assert from 'node:assert';
import * as R from './rules.js'; import { flip, run as remote, unpack } from './duo.js'; import { think, newMind } from './ai.js';
const MINES = S => S.sites.filter(s => s.land === 'iron' && s.id === s.id.toLowerCase()).map(s => s.id);
const mk = (n = 1) => { const S = R.newGame(3, 1, { fac: ['bone', 'orc'], pvp: true }); S.squads = []; S.cyc.next = 1e9; for (const p of S.side) { p.back = 1e9; p.age = 1; p.iron = 1000; p.wood = 500; } for (const s of S.sites) { s.par = null; if (s.type !== 'home') Object.assign(s, { own: s.id === 'o' ? -1 : +(s.id !== s.id.toLowerCase()), type: s.id === 'o' ? null : 'lumber', fire: s.id === 'o' ? 0 : 100, linked: true }); } R.restore(S); for (const id of MINES(S).slice(0, n)) put(S, id); return S; };
const put = (S, id, own = 0, type = 'forge') => Object.assign(R.site(S, id), { own, type, fire: 100, linked: true, busy: 0, up: null });
let nid = 5000; const sq = (S, own, k, x, z, o = {}) => { const q = { id: nid++, own, k, fac: S.fac[own], name: 'x', trait: 'calm', x, z, hp: 1000, max: 1000, to: { x, z }, slot: 0, mode: 'hold', sp: 1, cd: 0, obey: 0, face: 0, kills: 0, hurt: -99, act: 'idle', foe: 0, ...o }; S.squads.push(q); return q; };
const lost = (S, q, t = .1) => { const a = q.hp; R.step(S, t); return a - q.hp; };

// 每張圖、每一邊都有鐵礦可以佔
for (let m = 0; m < R.MAPS.length; m++) { const S = R.newGame(1, 1, { map: m, fac: ['keep', 'orc'] }); assert(MINES(S).length >= 3); }
// 條件：要有鐵礦上的鐵匠鋪、火燒到藍焰、鐵夠；一種兵只能選一次；亂送的指令不收
{ const S = mk(0); R.step(S, .05); assert(!R.evolve(S, 0, 'shield', 'tall')); put(S, MINES(S)[0], 0, 'tower'); assert(!R.evolve(S, 0, 'shield', 'tall')); put(S, MINES(S)[0]); S.side[0].age = 0; assert(!R.evolve(S, 0, 'shield', 'tall')); S.side[0].age = 1; S.side[0].iron = R.EVO_COST - 1; assert(!R.evolve(S, 0, 'shield', 'tall')); S.side[0].iron = 1000;
  for (const a of [['shield', 'fire'], ['snuff', 'x'], ['constructor', 'name'], ['shield', 'constructor']]) assert(!R.evolve(S, 0, ...a)); assert(R.evolve(S, 0, 'shield', 'tall')); assert.equal(S.side[0].iron, 1000 - R.EVO_COST); assert(!R.evolve(S, 0, 'shield', 'spike')); assert(!R.evolve(S, 0, 'bow', 'fire'), '一座鐵礦只撐一種'); put(S, MINES(S)[1]); assert(R.evolve(S, 0, 'bow', 'fire')); }
// 鐵礦丟了：最晚進化的先失效，搶回來就恢復；升級風箱時不會失效；說一次就好
{ const S = mk(2), [a, b] = MINES(S); S.pvp = true; R.evolve(S, 0, 'shield', 'tall'); R.evolve(S, 0, 'axe', 'ram'); R.step(S, .05); assert.equal(R.look(S, { own: 0, k: 'axe' }), 'ram'); S.ev = []; put(S, a, 0, 'lumber'); R.step(S, .05); R.step(S, .05); assert.equal(R.look(S, { own: 0, k: 'axe' }), 'axe'); assert.equal(R.look(S, { own: 0, k: 'shield' }), 'tall'); assert.deepEqual(S.ev.filter(e => e.t === 'evoturn').map(e => [e.k, e.on]), [['axe', false]]); assert.equal(R.evoOf(S, 0, 'axe').on, false);
  put(S, a); S.ev = []; R.step(S, .05); assert.equal(R.look(S, { own: 0, k: 'axe' }), 'ram'); assert(S.ev.some(e => e.t === 'evoturn' && e.on)); R.site(S, b).up = 'bellows'; R.site(S, b).busy = 8; R.step(S, .05); assert.equal(R.look(S, { own: 0, k: 'axe' }), 'ram'); }
// 六種效果：和沒進化的比
const pair = (k, o, f) => [null, o].map(o => { const S = mk(1); if (o) assert(R.evolve(S, 0, k, o)); R.step(S, .001); return f(S); }), X = 0, Z = 20;
{ const [n, y] = pair('shield', 'tall', S => { const t = put(S, 'E', 1, 'tower'); return lost(S, sq(S, 0, 'shield', t.x, t.z + 8), .05); }); assert(n > 0); assert(Math.abs(y / n - .5) < .01, `大盾 ${y}/${n}`); }
{ const [n, y] = pair('shield', 'spike', S => { sq(S, 0, 'shield', X, Z, { cd: 9 }); return lost(S, sq(S, 1, 'axe', X, Z + 1), .05); }); assert.equal(n, 0); assert(y > 0, '刺盾'); const [, b] = pair('shield', 'spike', S => { sq(S, 0, 'shield', X, Z, { cd: 9 }); return lost(S, sq(S, 1, 'bow', X, Z + 5), .05); }); assert.equal(b, 0, '弩手站得遠，不會被刺到'); }
for (const [k, o, r] of [['bow', 'fire', 1.5], ['axe', 'ram', 2]]) { const [n, y] = pair(k, o, S => { const s = put(S, 'E', 1, 'lumber'); sq(S, 0, k, s.x, s.z + 5, { to: { site: 'E' } }); const a = s.fire; R.step(S, .05); return a - s.fire; }); assert(n > 0); assert(Math.abs(y / n - r) < .12, `${o} ${y / n}`); }
{ const [n, y] = pair('bow', 'multi', S => { sq(S, 0, 'bow', X, Z); sq(S, 1, 'shield', X, Z + 4, { cd: 9 }); return lost(S, sq(S, 1, 'shield', X + 1, Z + 6, { cd: 9 }), .05); }); assert.equal(n, 0); assert(y > 0, '連弩'); }
{ const [n, y] = pair('axe', 'whirl', S => { sq(S, 0, 'axe', X, Z); sq(S, 1, 'bow', X, Z + 1, { cd: 9 }); return lost(S, sq(S, 1, 'bow', X + 2, Z + 2, { cd: 9 }), .05); }); assert.equal(n, 0); assert(y > 0, '雙刃斧'); }
// 連線：客人下的指令房主收得到，換邊後兩邊看到的一樣；存檔往返；舊存檔沒有這些欄位也能接著玩
{ const S = mk(0); put(S, 'B', 1); const M = S.sites.find(s => s.land === 'iron' && s.id === s.id.toUpperCase()).id; put(S, M, 1); assert(remote(S, flip({ k: 'evolve', a: ['bow', 'multi'] }))); R.step(S, .05); assert(!remote(S, { k: 'evolve', a: ['bow', null] })); assert(!remote(S, { k: 'evolve', a: [{}, 'x'] })); const G = unpack(JSON.parse(JSON.stringify(S))); assert.equal(R.look(G, { own: 0, k: 'bow' }), 'multi'); assert.equal(R.look(G, { own: 1, k: 'bow' }), 'bow'); assert(R.evoOf(G, 0, 'bow').on); const e = flip(S.ev).find(e => e.t === 'evolve'); assert.deepEqual([e.own, e.k, e.o], [0, 'bow', 'multi']);
  const Z2 = R.restore(JSON.parse(JSON.stringify(S))); R.step(Z2, .05); assert.equal(R.look(Z2, { own: 1, k: 'bow' }), 'multi'); const old = R.restore(JSON.parse(JSON.stringify(mk(0)))); delete old.form; R.step(old, .05); assert.equal(R.look(old, { own: 0, k: 'bow' }), 'bow'); }
// 電腦也會進化
{ let n = 0; for (let i = 1; i < 5; i++) { const S = R.newGame(i, 2, { fac: ['bone', 'orc'] }), m = [newMind(), newMind()]; for (let t = 0; t < 900 * 20 && !S.over; t++) { for (const o of [0, 1]) think(S, o, m[o], .05); R.step(S, .05); S.ev = []; S.shots = []; } n += S.side.filter(p => p.evo?.length).length; } assert(n >= 4, `八邊只有 ${n} 邊進化`); }
console.log('全部通過');
