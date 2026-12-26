// 難度模擬：node sim.mjs [場數]。兩邊都由電腦打，看勝率、時間、有沒有事發生
import * as R from './rules.js'; import { newMind, think } from './ai.js';
const N = +process.argv[2] || 40, ONLY = process.argv[3]; // 第二個參數只跑一種打法，可以分開同時跑
export function play(seed, diff, style, max = 1800) {
  const S = R.newGame(seed, diff), A = newMind(style), B = newMind('smart'), log = {};
  while (!S.over && S.t < max) { think(S, 0, A, 0.1); think(S, 1, B, 0.1); R.step(S, 0.1); S.shots.length = 0; for (const e of S.ev) { const k = e.t + (e.own ?? ''); log[k] = (log[k] || 0) + 1; } S.ev.length = 0; }
  return { S, log };
}
for (const style of ['smart', 'casual', 'mash'].filter(x => !ONLY || x === ONLY)) for (const diff of [0, 1, 2]) {
  let w = 0, un = 0; const T = [], sum = {};
  for (let i = 0; i < N; i++) { const { S, log } = play(i * 7919 + 13, diff, style); if (!S.over) un++; else { T.push(S.t / 60); if (S.over.win === 0) w++; } for (const k in log) sum[k] = (sum[k] || 0) + log[k] / N; }
  T.sort((a, b) => a - b); console.log(style.padEnd(7), ['輕鬆', '普通', '困難'][diff], '勝率', Math.round(w / N * 100) + '%', '未分', un, '分鐘 10/50/90%', [0.1, .5, .9].map(q => T[Math.floor(q * T.length)]?.toFixed(1)).join('/'),
    ['out0', 'out1', 'cut0', 'cut1', 'die0', 'die1', 'age0', 'age1', 'relic0', 'relic1', 'gnaw0', 'night', 'lit0'].map(k => k + ':' + (sum[k] || 0).toFixed(1)).join(' '));
}
