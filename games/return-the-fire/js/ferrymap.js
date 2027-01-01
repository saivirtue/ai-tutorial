// 第二個地方的地圖：淹水的渡口。位置寫「格」，從渡口自己的左上角算起
import { T, CELL, GW, GH, FERRY, POST, MH, hash, noise, sdRect, sdSeg } from './mapbase.js';
const O = 70, X = x => (x + O) * T, r4 = a => a.map(([a, b, c, d]) => [X(a), b * T, X(c), d * T]), inR = (x, y, r) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3];
export const at = (x, y) => [X(x), y * T];
// ---------- 地 ----------
const LAND = r4([[3, 53, 21, 74], [29, 57, 43, 72], [28, 28, 45, 41.6], [4.6, 29, 17, 43.6], [47, 46, 52.4, 55], [29, 9, 39.6, 23.5], [46.8, 9.6, 53.5, 22.8], [19.4, 45.2, 24.6, 50]]);
export const land = (x, y) => { let m = 1e9; for (const r of LAND) { const k = r[2] - r[0] > 110 ? 62 : 36; m = Math.min(m, sdRect(x, y, [r[0] + k, r[1] + k, r[2] - k, r[3] - k]) - k); } return m + (noise(x / 30, y / 27) - .5) * 24 + 2; };
const BOARD = r4([[.2, 61.9, 5, 64.3], [19, 61.9, 24, 64.3], [26.6, 61.9, 31, 64.3], [16, 34.8, 30, 37.4], [9.4, 22.6, 12.6, 30.6], [2, 7, 24, 23], [43, 33, 53.6, 35.4], [5.4, 72, 7.8, 78], [35.6, 22.2, 37.8, 29.6]]);
export const GAP = { up: 0, x0: X(21.2), y0: 34 * T, x1: X(25.2), y1: 39 * T }; // 吊橋那一段：吊起來的時候底下是水
export const board = (x, y) => { if (GAP.up && x > X(21.4) && x < X(25) && y > 34 * T && y < 39 * T) return false; for (const r of BOARD) if (inR(x, y, r)) return true; return false; };
export const PIER = { x0: X(3), y0: 8.6 * T, x1: X(23), y1: 22.2 * T }; // 頭目的大平台
export const ARENA2 = { x0: X(3), y0: 9 * T, x1: X(23), y1: 22.4 * T, cx: X(13), cy: 11.6 * T, gate: [X(11), 23.6 * T] };
// ---------- 淺水：走得過去，水會推人 ----------
export const FLOWS = [{ r: r4([[23, 60, 27.6, 66.4]])[0], vx: 0, vy: 34, log: 0 }, { r: r4([[31, 40, 42, 58.4]])[0], vx: -38, vy: 0, log: 2.3 }, { r: r4([[37.6, 12.4, 48, 19.6]])[0], vx: -30, vy: 0, log: 0 }];
// 水底的急流：只推得動走在水底的人
export const EDDY = [{ r: r4([[12, 50.9, 30, 53.2]])[0], vx: 44, vy: 0 }, { r: r4([[43.4, 55, 46.8, 72]])[0], vx: 0, vy: -40 }, { r: r4([[25.4, 41, 27.8, 58]])[0], vx: 0, vy: 42 }]; export const eddy = (x, y) => { for (const f of EDDY) if (inR(x, y, f.r)) return f; return null; };
export const JAM = { x: X(46), cy: 16 * T, y0: 12 * T, y1: 20 * T }, STAKES = [[50.4, 18.4], [22.2, 48], [48.9, 49.6]].map(([x, y]) => ({ x: X(x), y: y * T })), BOOM = { x0: X(46.6), x1: X(50), y: 34.3 * T };
export const RAFT = { w: 42, h: 27, v: 9.6, path: [[19.9, 42], [27.4, 43.2], [27.8, 50], [27, 54], [23.9, 56.9]].map(([x, y]) => [X(x), y * T]), end: [X(19.5), 58.8 * T] };
const flowAt = (x, y) => { for (const f of FLOWS) if (inR(x, y, f.r)) return f; return null; };
export const current = (x, y) => { const f = flowAt(x, y); return f && !board(x, y) && land(x, y) > -2 ? f : null; };
// 0 陸地 1 木板 2 淺水 3 深水
export const kind = (x, y) => board(x, y) ? 1 : land(x, y) < 0 ? 0 : flowAt(x, y) ? 2 : 3;
export const ALTAR2 = { x: X(12), y: 62 * T }, EXIT2 = { x: X(52.6), y: 34.2 * T }, IN2 = { x: X(2.4), y: 63.2 * T }, DOCK = { x: X(6.6), y: 77 * T }, ISLE = { x: X(49.4), y: 52 * T }, TICKET = { x: X(50), y: 48.6 * T }, WHEEL = { x: X(39), y: 31.6 * T };
export const PATH2 = [[[3, 63.1], [12, 63.3], [21, 63.1]], [[12, 62], [8, 58.5]], [[12, 64], [7, 70], [6.6, 74]], [[30, 63.1], [35, 62.5], [36.6, 57]], [[36.6, 42], [36, 38], [29, 36.1]], [[36, 38], [39, 34]], [[38, 35], [44, 34.2]], [[17, 36.1], [11, 36], [11, 30]]].map(p => p.map(([x, y]) => at(x, y)));
const road = (x, y) => { let m = 1e9; for (const p of PATH2) for (let i = 1; i < p.length; i++) m = Math.min(m, sdSeg(x, y, p[i - 1], p[i]) - 9); return Math.min(m, Math.hypot(x - ALTAR2.x, (y - ALTAR2.y) * 1.25) - 40) + (noise(x / 11, y / 11) - .5) * 9; };
export const road2 = road;
// ---------- 東西 ----------
export const PROPS2 = [], FENCES2 = []; const put = (n, x, y, w = 0, d = 0, o = {}) => PROPS2.push({ n, x: Math.round(X(x)), y: Math.round(y * T), w, d, z: 2, ...o });
put('altar', 12, 62, 24, 12, { id: 'altar2' }); put('stilt', 7.6, 57, 54, 20, { id: 'stilt' }); put('stilt2', 17, 58.4, 54, 20, { id: 'stilt2' }); put('stilt', 16.6, 70.6, 54, 20, { id: 'stilt3' }); put('signal', 5.4, 66.8, 26, 5, { id: 'signal' }); put('bench', 10.4, 71.6, 24, 7, { id: 'bench' }); put('rack', 12.4, 68.2, 32, 4);
put('lamp', 9.4, 64.8, 4, 4, { id: 'lamp2' }); put('lamp', 14.8, 60.2, 4, 4, { id: 'lamp2' }); put('lamp', 18.6, 65, 4, 4, { id: 'lamp2' }); put('lamp', 8.2, 72.4, 4, 4, { id: 'lamp2' });
put('barrel', 19.4, 60.9, 12, 7); put('crate', 4.9, 60.6, 13, 8); put('sacks', 13.8, 72.6, 20, 8); put('boat', 22.2, 68.6, 0, 0); put('boat', 1.6, 69.6, 0, 0);
put('bellpost', 20, 65.6, 5, 4, { id: 'bell0' }); put('bellpost', 41, 61, 5, 4, { id: 'bell1' }); put('bellpost', 30.6, 33.6, 5, 4, { id: 'bell2' });
put('willow', 32, 68.5, 9, 7); put('willow', 41, 66, 9, 7); put('willow', 15.4, 32, 9, 7); put('willow', 42.6, 38.4, 9, 7); put('willow', 4.6, 54.6, 9, 7); put('stilt2', 37.4, 69.6, 54, 20, { id: 'stilt4' }); put('crate', 33, 70, 13, 8); put('rock1', 39.4, 58.8, 17, 8); put('boat', 44.8, 66, 0, 0);
put('sluice0', 39, 30.8, 28, 9, { id: 'wheel' }); put('rock1', 33.4, 31, 17, 8); put('crate', 43, 31.6, 13, 8); put('barrel', 31.6, 39.6, 12, 7); put('rock0', 35.4, 32.6, 9, 5); put('sign', 37.6, 59.6, 8, 4, { id: 'sign4' }); put('sign', 41.4, 36.6, 8, 4, { id: 'sign5' }); put('sign', 7.4, 62, 8, 4, { id: 'sign6' });
put('stump', 7, 40.4, 11, 7); put('barrel', 14.6, 39.6, 12, 7); put('crate', 7.4, 34, 13, 8); put('rack', 13.6, 42, 32, 4);
put('willow', 51.2, 50.6, 9, 7); put('crate', 50, 48, 13, 8, { id: 'ticket' }); put('rock1', 48.4, 54, 17, 8);
for (const [x, y] of [[2.3, 7.2], [13, 7.2], [23.7, 7.2], [2.3, 15], [23.7, 15], [2.3, 22.8], [23.7, 22.8], [8.8, 23], [13.2, 23]]) put('post', x, y, 5, 4);
for (const [x, y] of [[.4, 62], [.4, 64.4], [19.4, 64.4], [23.9, 62], [26.7, 64.4], [16.4, 37.5], [29.6, 37.5], [5.4, 77.8], [7.8, 77.8], [43.4, 35.5], [53.4, 33.1], [53.4, 35.5]]) put('post', x, y);
STAKES.forEach((s, i) => PROPS2.push({ n: 'stake0', x: s.x, y: s.y, w: 11, d: 7, z: 2, id: 'stake', i }));
put('willow', 31.4, 13, 9, 7); put('crate', 33.6, 11.4, 13, 8); put('rock1', 31, 20, 17, 8); put('stump', 36.4, 11.8, 11, 7); put('stump', 33.2, 21.4, 11, 7); put('stilt2', 50.4, 13, 54, 20, { id: 'stilt5' }); put('rack', 51.4, 20.8, 32, 4); put('barrel', 48.6, 20.8, 12, 7); put('sign', 38.2, 28.9, 8, 4, { id: 'sign7' }); put('rock0', 20.6, 46.6, 9, 5);
put('bridge_up', 24.9, 36.2, 0, 0, { id: 'bridge' });
export const FIRES2 = [{ id: 'dock', x: X(8), y: 61 * T, n: '渡口的火堆' }, { id: 'isle', x: X(33.6), y: 59.6 * T, n: '柳樹下的火堆' }, { id: 'lock', x: X(32.4), y: 37.4 * T, n: '水門的火堆' }, { id: 'pier', x: X(8), y: 31.8 * T, n: '棧橋邊的火堆' }];
export const BELLS = [{ x: X(25), y: 54 * T }, { x: X(10), y: 48.4 * T }, { x: X(46), y: 60 * T }]; // 沉在水底的鈴
export const FOES2 = [
  ['crab', 30.8, 66], ['soot', 31.6, 62], ['soot', 33, 65.6], ['crab', 38, 65], ['frog', 41, 69], ['frog', 41.8, 62.6],
  ['frog', 33.4, 50.4], ['frog', 40, 46],
  ['crab', 33, 34.4], ['frog', 43.4, 40], ['jelly', 37, 35.4, 'lock'], ['jelly', 41.4, 35.2, 'lock'], ['frog', 41.4, 32, 'lock'], ['crab', 37.6, 33.4, 'lock'],
  ['jelly', 15, 37.6], ['crab', 12.4, 40], ['frog', 6.4, 42], ['crab', 8.4, 36.8], ['frog', 15.8, 34.4],
  ['soot', 34, 18], ['soot', 36, 20], ['frog', 32.6, 15], ['crab', 51, 16], ['jelly', 23.4, 47], ['crab', 21, 48.6], ['frog', 51, 53]].map(([k, x, y, g]) => ({ k, x: X(x), y: y * T, g, z: 2 }));
// ---------- 擋路的格子：3 是深水，只有變重的時候走得下去 ----------
let base = null; export function solids2(g, open) {
  if (!base) { base = new Uint8Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = FERRY / CELL; i < POST / CELL; i++) { const x = i * CELL + 2, y = j * CELL + 2; base[j * GW + i] = x < FERRY + 10 || x > POST - 8 || y < 90 || y > MH - 60 ? 1 : kind(x, y) === 3 ? 3 : 0; } }
  for (let j = 0; j < GH; j++) for (let i = FERRY / CELL; i < POST / CELL; i++) g[j * GW + i] = base[j * GW + i];
  const rect = (x0, y0, x1, y1, v) => { for (let j = Math.floor(y0 / CELL); j < Math.ceil(y1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i < Math.ceil(x1 / CELL); i++) g[j * GW + i] = v; };
  if (!open.bridge) rect(X(21.4), 34 * T, X(25), 38 * T, 3); if (!open.pier) rect(X(9), 23 * T, X(13), 24.4 * T, 1); if (!open.jam) rect(JAM.x - 11, JAM.y0 - 8, JAM.x + 11, JAM.y1 + 4, 1); if (!open.road) rect(BOOM.x0, 32.6 * T, BOOM.x1, 35.8 * T, 1);
  for (const p of PROPS2) if (p.w) rect(p.x - p.w / 2, p.y - p.d, p.x + p.w / 2, p.y, 2); for (const f of FIRES2) rect(f.x - 7, f.y - 6, f.x + 7, f.y + 3, 2); return g;
}
export function decor2() {
  const D = [], w = (x, y) => land(x, y);
  for (let y = 100; y < MH - 60; y += 11) for (let x = FERRY + 14; x < POST - 10; x += 13) {
    const a = Math.round(x + hash(x, y + 1) * 11), b = Math.round(y + hash(x + 1, y) * 9), h = hash(x + 5, y + 2), e = w(a, b), k = kind(a, b); if (board(a, b - 6) || board(a, b + 10) || board(a, b)) continue;
    if (k === 3) { if (e < 13 && h < .34) D.push({ n: 'reeds' + (h < .17 ? 0 : 1), x: a, y: b }); else if (e < 46 && h > .9 && !flowAt(a, b + 8)) D.push({ n: 'lily' + (h * 1000 % 3 | 0), x: a, y: b, flat: 1 }); }
    else if (k === 0 && e < -5 && road(a, b) > 3) { if (h < .22) D.push({ n: 'tuft', x: a, y: b }); else if (h < .27) D.push({ n: 'flower' + (h * 1000 % 4 | 0), x: a, y: b, fl: 1 }); else if (h < .3) D.push({ n: 'rock0', x: a, y: b }); }
  }
  return D;
}
