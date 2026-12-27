// 難度模擬：node sim.mjs [場數] [打法] [難度 0-2] [我方陣營] [對手陣營] [地圖 0-2] [對手性格 sneak|wall|rich] [我方多一個自動巡邏 1]。沒寫的就全部跑過；可以拆開同時跑
import * as R from './rules.js'; import { newMind, think } from './ai.js'; import { patrol } from './auto.js';
const [, , N = 24, ONLY, DIFF, ME, FOE, MAP, MOOD, PATROL] = process.argv, all = (v, L) => v === undefined || v === '-' ? L : [v];
export function play(seed, diff, style, o, max = 1800) {
  const S = R.newGame(seed, diff, o), A = newMind(style), B = newMind('smart', MOOD), log = {};
  while (!S.over && S.t < max) { think(S, 0, A, 0.1); think(S, 1, B, 0.1); if (PATROL === '1') patrol(S, 0, 0.1); R.step(S, 0.1); S.shots.length = 0; for (const e of S.ev) { const k = e.t + (e.own ?? ''); log[k] = (log[k] || 0) + 1; } S.ev.length = 0; }
  return { S, log };
}
const F = Object.keys(R.FACTION);
for (const style of all(ONLY, ['smart', 'casual', 'mash'])) for (const diff of all(DIFF, [0, 1, 2])) for (const me of all(ME, F)) for (const foe of all(FOE, F)) for (const map of all(MAP, [0, 1, 2])) {
  if (me === foe) continue; let w = 0, un = 0, bw = 0; const T = [], sum = {};
  for (let i = 0; i < N; i++) { const { S, log } = play(i * 7919 + 13, +diff, style, { fac: [me, foe], map: +map }); if (!S.over) un++; else { T.push(S.t / 60); if (S.over.win === 0) w++; if (S.over.by) bw++; } for (const k in log) sum[k] = (sum[k] || 0) + log[k] / N; }
  T.sort((a, b) => a - b); console.log(style.padEnd(6), ['輕鬆', '普通', '困難'][diff], me.padEnd(4), foe.padEnd(4), '圖' + map, '勝率', (Math.round(w / N * 100) + '%').padEnd(4), '未分', un, '燈塔勝', bw, '分', [0.1, .5, .9].map(q => T[Math.floor(q * T.length)]?.toFixed(1)).join('/'),
    ['out0', 'out1', 'cut0', 'cut1', 'die0', 'die1', 'age0', 'age1', 'turn0', 'turn1', 'raiseb0', 'raiseb1', 'walled0', 'walled1', 'breach0', 'breach1', 'night'].map(k => k + ':' + (sum[k] || 0).toFixed(1)).join(' '));
}
