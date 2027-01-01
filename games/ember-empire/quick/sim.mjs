// 電腦對打：node quick/sim.mjs [場數] [扮玩家的程度 0-2] [對手程度]。看一場多久、有沒有翻盤
import * as R from './rules.js'; import { newMind, think, LEVEL } from './ai.js';
for (const a of (process.env.C || '').split(',').filter(Boolean)) { const [k, v] = a.split('='); R.C[k] = +v; } // C=charge=30,hits=3 試別的數值
const n = +process.argv[2] || 60, me = +(process.argv[3] ?? 1), med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
for (const foe of process.argv[4] ? [+process.argv[4]] : [0, 1, 2]) { let win = 0, T = [], back = 0, late = 0, caps = 0, posts = 0, kills = 0, left = [], ms = 0, max = 0;
  for (let i = 0; i < n; i++) { const rnd = rng(i * 77 + 5), S = R.newGame(i + 1, ['keep', 'bone'], { power: [1, LEVEL[foe].power] }), A = [Object.assign(newMind(0, me, rnd), { post: +(process.env.P ?? 1) }), newMind(1, foe, rnd)]; let lead = null, first = null; const t0 = performance.now();
    while (!S.over && S.t < 900) { for (const a of i % 2 ? A : [...A].reverse()) think(S, a, .05); R.step(S, .05); S.ev.length = S.shots.length = 0; const d = S.side[0].hits - S.side[1].hits; if (d && first === null) first = d > 0 ? 0 : 1; }
    ms += performance.now() - t0; const w = S.over?.win; win += w === 0; T.push(S.t); back += first !== w; late += S.late; caps += S.side[0].stat.cap + S.side[1].stat.cap; posts += S.side[0].stat.post + S.side[1].stat.post; kills += S.side[0].stat.kill + S.side[1].stat.kill; left.push(S.side[w ?? 0].hits); max = Math.max(max, S.t); }
  console.log(`${LEVEL[me].n} 對 ${LEVEL[foe].n}：玩家勝 ${(win / n * 100).toFixed(0)}%　中位 ${med(T).toFixed(0)} 秒（最短 ${Math.min(...T).toFixed(0)}、最長 ${max.toFixed(0)}）　先被燒的翻盤 ${(back / n * 100).toFixed(0)}%　打到時間到 ${(late / n * 100).toFixed(0)}%　每場換手 ${(caps / n).toFixed(1)}、據點 ${(posts / n).toFixed(1)}、擊倒 ${(kills / n).toFixed(1)}、勝方剩 ${med(left)}`); }
