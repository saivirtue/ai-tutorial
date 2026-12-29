// 打完之後會不會自己接手：node auto.test.mjs
import * as R from './rules.js'; import { patrol, assign } from './auto.js';
import assert from 'node:assert/strict';
const run = (S, sec, on) => { for (let i = 0; i < sec * 20 && !S.over; i++) { S.cyc.next = S.t + 99; patrol(S, 0, .05); R.step(S, .05); on?.(); S.ev.length = S.shots.length = 0; } };
// 敵方從大篝火一路連到 M、L，沒有守軍；我方只留要測的隊伍，站在目標前面
function field(fac, kinds) {
  const S = R.newGame(5, 1, { map: 0, fac: [fac, fac === 'orc' ? 'bone' : 'orc'], pvp: true }), t = S.sites.filter(s => s.own < 0 && s.z < 0).sort((a, b) => b.z - a.z || a.x - b.x)[0];
  const from = { [t.id]: null }, L = [t.id]; for (let i = 0; i < L.length; i++) for (const n of R.NEI[L[i]]) if (!(n in from) && n !== 'h') { from[n] = L[i]; L.push(n); } for (let c = 'H'; c; c = from[c]) if (c !== 'H') Object.assign(R.site(S, c), { own: 1, type: 'lumber', fire: 100, linked: true });
  const base = S.squads.find(q => q.own === 0 && q.k === 'shield'), hero = R.hero(S, 0); S.squads = kinds.map((k, i) => Object.assign(structuredClone(k === 'hero' ? hero : base), k === 'hero' ? {} : { k, trait: 'kind' }, { id: S.nid++, x: t.x + (i - 1) * 2, z: t.z + 13 })); return { S, t };
}
const send = (S, L, to) => { const ids = L.map(q => q.id); R.order(S, 0, ids, to); assign(S, 0, ids, to); };
for (const fac of ['keep', 'bone', 'orc']) {
  { const { S, t } = field(fac, ['shield', 'bow', 'snuff']); send(S, S.squads, { site: t.id }); run(S, 90); assert.ok(S.side[1].stat.out >= 2, fac + '：打完一座要接著打下一座'); }
  { const { S, t } = field(fac, ['shield', 'bow']); let said = 0; send(S, S.squads, { site: t.id }); run(S, 60, () => { said += S.ev.filter(e => e.t === 'nosnuff').length; }); assert.equal(said, 1); assert.ok(S.squads.every(q => !q.duty && R.site(S, q.to.site).own === 0), fac + '：沒有熄火隊就回來，不站著'); }
  { const { S, t } = field(fac, ['shield', 'bow', 'snuff']), sn = S.squads[2]; Object.assign(sn, { x: 0, z: R.site(S, 'h').z - 5, to: { site: 'h' } }); send(S, S.squads.slice(0, 2), { site: t.id }); run(S, 80); assert.notEqual(t.own, 1, fac + '：家裡的熄火隊要自己跟上'); }
  { const { S, t } = field(fac, ['shield', 'bow', 'snuff']); send(S, S.squads, { x: t.x, z: t.z + 7 }); run(S, 60); assert.notEqual(t.own, 1, fac + '：點偏到據點旁的空地，也要打那座'); }
  { const { S, t } = field(fac, ['shield', 'axe', 'bow', 'snuff']); for (const q of S.squads.slice(0, 3)) send(S, [q], { site: t.id }); run(S, 5); S.squads[3].z = t.z + 13; send(S, [S.squads[3]], { site: t.id }); run(S, 45); assert.notEqual(t.own, 1, fac + '：晚到的熄火隊不能被隊友擋住'); }
  { const { S } = field(fac, ['shield']); S.squads[0].x = 0; S.squads[0].z = 40; send(S, S.squads, { site: 'h' }); send(S, S.squads, { site: 'a' }); Object.assign(R.site(S, 'a'), { own: 0, type: 'lumber', fire: 100, linked: true }); run(S, 60); assert.equal(S.squads[0].to.site, 'a', fac + '：派去守的要一直守'); }
}
for (const fac of ['bone', 'orc']) { const { S, t } = field(fac, ['hero']); t.fire = 1; if (fac === 'orc') t.linked = false; send(S, S.squads, { site: t.id }); run(S, 40); assert.equal(R.site(S, S.squads[0].to.site || 'H').own, 0, fac + '：英雄打完要回來'); }
console.log('全部通過');
