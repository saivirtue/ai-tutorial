// 三種玩法各玩很多次：認真看／聽到第一個名字就叫／亂叫。看倒下幾次、米拉還記得幾件
import * as D from '../js/data.js'; import * as G from '../js/state.js';
const R = Math.random, pick = a => a[Math.floor(R() * a.length)], VS = { 1: ['tak', 'popo', 'mimi', 'he'], 2: ['tak', 'popo', 'mimi', 'he', 'mona', 'fia', 'al', 'rock'] };
function ask(S, p, v) { const names = []; for (const l of (D.ASK[p] || {})[v] || []) { if (l[2] && l[2].k) { G.learn(S, l[2].k); for (const k of [l[2].k].flat()) names.push(k.split('.')[0]); } const m = Object.keys(D.NAMES).find(n => l[1].includes(D.NAMES[n].n) && S.facts[n]); if (m) names.push(m); } return names; }
function play(kind, all) {
  const S = G.fresh(); S.poi = {}; let calls = 0, asks = 0; const fall = () => { S.fell++; if (S.mem.length) G.forget(S, pick(G.offer(S))); };
  const solve = p => {
    let heard = []; for (let t = 0; t < 60; t++) {
      let n; const V = VS[S.ch].filter(v => !(S.asked[p] || {})[v]);
      if (kind === 'mash') { if (!G.callable(S).filter(x => !(S.tries[p] || {})[x]).length || R() < 0.25) { if (V.length) { const v = pick(V); (S.asked[p] = S.asked[p] || {})[v] = 1; ask(S, p, v); asks++; } } n = pick(G.callable(S).filter(x => !(S.tries[p] || {})[x])); if (!n) continue; }
      else if (kind === 'first') { const v = V.length ? pick(V) : null; if (v) { (S.asked[p] = S.asked[p] || {})[v] = 1; asks++; heard = ask(S, p, v).filter(x => !S.awake[x] && !(S.tries[p] || {})[x]); if (!heard.length) continue; n = heard[0]; } else n = pick(G.callable(S).filter(x => !(S.tries[p] || {})[x])); }
      else { if (V.length && !(S.facts[p] && S.facts[p].length >= (p === 'oa' || p === 'dune' ? 1 : 2)) && !(R() < 0.04)) { const v = pick(V); (S.asked[p] = S.asked[p] || {})[v] = 1; ask(S, p, v); asks++; continue; } n = S.facts[p] && R() > 0.06 ? p : pick(G.callable(S)); }
      if (!n) continue; calls++; if (G.call(S, p, n, 0) === 'yes') return G.wake(S, p); fall(); } };
  solve('vik'); const rest = G.ACT1.slice(1).sort(() => R() - 0.5).slice(0, all ? 9 : 6); if (kind !== 'mash') G.learn(S, 'hack.cross'); rest.forEach(solve); G.wake(S, 'dune'); G.chapter2(S); G.learn(S, 'gavin.knife'); [...G.ACT2].sort(() => R() - 0.5).slice(0, 3).forEach(solve); return { fell: S.fell, mem: S.mem.length, asks, calls };
}
for (const [k, t] of [['care', '認真看'], ['first', '聽到就叫'], ['mash', '亂叫']]) { const N = 4000, a = Array.from({ length: N }, () => play(k, 1)), m = f => (a.reduce((s, x) => s + f(x), 0) / N).toFixed(1); console.log(t, '倒下', m(x => x.fell), '次；還記得', m(x => x.mem), '件；問了', m(x => x.asks), '次；記得 8 件以上', (a.filter(x => x.mem >= 8).length / N * 100).toFixed(0) + '%；全忘', (a.filter(x => !x.mem).length / N * 100).toFixed(0) + '%'); }
