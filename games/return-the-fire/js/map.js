// 第一區的地圖：純資料，沒有畫面，規則和背景模擬共用。第二區在 ferrymap.js，接在右邊
import { T, MW, MH, CELL, GW, GH, CELLAR, FERRY, POST, hash, noise, sdRect, sdSeg, zone } from './mapbase.js'; import * as Y from './ferrymap.js'; import * as Z from './postmap.js';
export const FLOWS2 = Y.FLOWS, current = Y.current; export { ALTAR2, EXIT2, IN2, DOCK, ISLE, TICKET, WHEEL, ARENA2, BELLS, JAM, STAKES, BOOM, RAFT, board, land, kind } from './ferrymap.js'; export { ALTAR3, IN3, EXIT3, ARENA3, SIGS, DOCKS, GATE3, WINCH, OFFICE, HUT, land3, board3, at3 } from './postmap.js';
export { T, MW, MH, CELL, GW, GH, CELLAR, FERRY, POST, hash, noise, zone }; const t = a => a.map(v => v * T);

// ---------- 走得到的地方（其他都是樹林） ----------
const OPEN = [[18, 67, 30, 82.5], [8, 54, 40, 72], [10, 42, 40, 60], [36, 50, 47.6, 55], [40, 29, 46, 47], [33, 39, 46, 47], [3, 27, 13, 49], [15, 19, 37, 46], [13, 3, 35, 21.5], [3, 9, 8, 30], [3, 9, 15, 13.5]].map(t);
const ROOM = [[54, 32, 66, 40], [58, 40, 62, 46], [53, 46, 67, 56]].map(t);
export const edge = (x, y) => { let m = 1e9; if (x >= FERRY) return 99; if (x >= CELLAR) { for (const r of ROOM) m = Math.min(m, sdRect(x, y, r)); return m; } for (const r of OPEN) m = Math.min(m, sdRect(x, y, r)); return m + (noise(x / 23, y / 23) - .5) * 15 + 2; };
// ---------- 路 ----------
export const PATHS = [
  { w: 11, p: [[24, 84], [24, 75], [20, 69], [27, 62], [24, 56], [24, 51]] }, { w: 11, p: [[24, 47], [24, 42], [24, 38], [21, 31], [27, 25], [24, 20], [24, 15]] },
  { w: 9, p: [[26, 49], [33, 46.5], [39, 43], [42, 37]] }, { w: 9, p: [[22, 50], [14, 48], [8, 42], [7, 34]] }, { w: 8, p: [[14, 11.5], [6, 12], [5, 20], [6, 29], [7, 34]] }, { w: 10, p: [[26, 51], [36, 52.5], [48, 53]] }].map(q => ({ w: q.w, p: q.p.map(t) }));
export const road = (x, y) => { let m = 1e9; for (const q of PATHS) for (let i = 1; i < q.p.length; i++) m = Math.min(m, sdSeg(x, y, q.p[i - 1], q.p[i]) - q.w); return Math.min(m, Math.hypot(x - 24 * T, (y - 49 * T) * 1.25) - 46) + (noise(x / 11, y / 11) - .5) * 9; };
// ---------- 麥田 ----------
export const FIELDS = [[10, 58, 38.5, 70.5], [16, 21, 36, 35.5], [34, 40, 38, 44]].map(t);
export const inField = (x, y) => { for (const r of FIELDS) { const d = sdRect(x, y, r) + (noise(x / 17 + 9, y / 17) - .5) * 20; if (d < 0) return road(x, y) > 5; } return false; };

// ---------- 東西 ----------
// [圖, x, y(格), 擋路的寬, 擋路的深]
const P = [], F = []; const put = (n, x, y, w = 0, d = 0, o = {}) => P.push({ n, x: Math.round(x * T), y: Math.round(y * T), w, d, ...o });
put('house', 16.5, 48, 62, 20, { id: 'house' }); put('house2', 32.5, 45.2, 62, 20, { id: 'house2' }); put('well', 19.6, 53.4, 20, 11); put('stove', 12.3, 50, 22, 9, { id: 'stove' }); put('table', 14.6, 51.6, 26, 9, { id: 'table' });
put('altar', 24, 49, 24, 12, { id: 'altar' }); put('laundry', 36.4, 48.6, 46, 4); put('cart', 31.4, 55.4, 30, 9); put('lamp', 21, 47, 4, 4, { id: 'lamp' }); put('lamp', 27.6, 47.2, 4, 4, { id: 'lamp' }); put('lamp', 20.6, 55.4, 4, 4, { id: 'lamp' }); put('lamp', 34.8, 51.4, 4, 4, { id: 'lamp' });
put('barrel', 20.3, 47.6, 12, 7); put('crate', 28.8, 45.4, 13, 8); put('sacks', 37.4, 45.8, 20, 8); put('bush0', 13, 46.6, 18, 6); put('bush0', 36.8, 50.4, 18, 6); put('bale', 11.6, 54.6, 18, 9); put('bale', 13.1, 55.3, 18, 9); put('stump', 38.5, 48.4, 11, 7);
for (let i = 0; i < 12; i++) put(i % 3 ? 'radish' : 'carrot', 29.8 + (i % 6) * .85, 48 + Math.floor(i / 6) * .8);
put('sign', 26, 73.6, 8, 4, { id: 'sign0' }); put('sign', 39.4, 51.2, 8, 4, { id: 'sign1' }); put('sign', 22.2, 39.4, 8, 4, { id: 'sign2' }); put('sign', 37.4, 42.6, 8, 4, { id: 'sign3' });
put('mill', 42.6, 34.2, 38, 22, { id: 'mill' }); put('sacks', 45, 35, 20, 8); put('hay', 40.9, 31.6, 24, 12); put('cart', 44.4, 44.4, 30, 9); put('crate', 40.4, 33.9, 13, 8);
put('coop', 24, 7.4, 90, 24, { id: 'coop' }); put('nest', 31, 7.4, 0, 0); put('hay', 16, 6.2, 24, 12); put('bale', 18, 6.6, 18, 9); put('barrel', 33.4, 7, 12, 7);
put('hatch', 5.2, 32.4, 0, 0, { id: 'hatch' }); put('barrel', 11, 30, 12, 7, { id: 'kidbarrel' }); put('crate', 11.9, 29.6, 13, 8); put('stump', 9.2, 36, 11, 7);
for (const [x, y, k] of [[5, 29.6, 2], [9, 31.6, 2], [4.6, 36, 2], [8.9, 39, 2], [5, 41, 2], [11.6, 35.4, 2], [11.8, 41.4, 2], [5.2, 45.4, 2], [10.2, 45, 0]]) put('tree' + k, x, y, 9, 7);
for (const [x, y] of [[17.6, 76], [30.4, 79], [18.4, 81], [38, 57], [9.6, 57.4]]) put('dead', x, y, 7, 5);
for (const [x, y, k] of [[21, 78, 0], [28, 77, 1], [39.2, 55, 1], [45, 51, 0], [44.5, 54.7, 1], [6, 20, 1], [4.3, 15, 0], [34, 12, 0], [14.4, 15, 1], [45, 39.4, 1]]) put('rock' + k, x, y, k ? 17 : 9, k ? 8 : 5);
put('crate', 55, 47.6, 13, 8); put('barrel', 66, 47.5, 12, 7); put('barrel', 65, 47.2, 12, 7); put('sacks', 54.6, 55, 20, 8); put('crate', 65.5, 55.2, 13, 8); put('barrel', 55.4, 33.4, 12, 7); put('table', 60, 33.6, 26, 9, { id: 'wick' }); put('sacks', 64.5, 33.4, 20, 8);
// 柵欄：一段一段
const fenceRow = (x0, x1, y, skip = []) => { for (let x = x0; x <= x1; x++) { if (skip.some(([a, b]) => x > a && x < b)) continue; const has = q => q >= x0 && q <= x1 && !skip.some(([a, b]) => q > a && q < b); F.push({ x: x * T, y: y * T, l: +has(x - 1), r: +has(x + 1), v: 0 }); } };
export const COW = [43 * T, 53.6 * T]; // 睡在往東的路中間
const fenceCol = (x, y0, y1) => { for (let y = y0; y <= y1; y++) F.push({ x: x * T, y: y * T, l: 0, r: 0, v: +(y > y0) }); };
fenceRow(13, 39, 38, [[22.6, 25.4]]); fenceRow(13, 35, 18.4, [[22.6, 25.4]]); fenceCol(13.2, 13.9, 17.9); fenceCol(34.8, 4, 17.9); fenceCol(13.2, 4, 9.4);
for (const [a, b] of [[49, 51], [55, 57]]) fenceCol(COW[0] / T + .4, a, b);
for (const [x, y] of [[19.6, 42.6], [20.5, 43.1], [28.6, 42.9], [29.5, 42.4]]) put('pump', x, y, 0, 0); put('crate', 22.6, 45, 13, 8); put('crate', 21.7, 45.3, 13, 8); put('crate', 25.9, 44.9, 13, 8); put('barrel', 27.2, 41.4, 12, 7); put('gate', 24, 38, 62, 5, { id: 'gate' }); put('gate', 24, 18.4, 62, 5, { id: 'arena' });
const FARM = [...P]; export const PROPS = [...P, ...Y.PROPS2, ...Z.PROPS3], FENCES = [...F, ...Z.FENCES3];
export const FIRES = [{ id: 'start', x: 24 * T, y: 75.2 * T, n: '路口的火堆' }, { id: 'village', x: 28.4 * T, y: 51.8 * T, n: '農場的火堆' }, { id: 'mill', x: 39.6 * T, y: 39.5 * T, n: '風車下的火堆' }, { id: 'yard', x: 26.6 * T, y: 20.4 * T, n: '雞舍外的火堆' }, ...Y.FIRES2, ...Z.FIRES3];
export const ALTAR = { x: 24 * T, y: 49 * T }, ARENA = { x0: 14 * T, y0: 7.8 * T, x1: 34.2 * T, y1: 17.8 * T }, HAY = [[18, 14.4], [30.4, 14.8], [29, 10.4]].map(([x, y]) => ({ x: x * T, y: y * T })), DOOR = { x: 24 * T, y: 38 * T }, TUB = [3.8 * T, 28 * T, 12.2 * T, 46 * T], HATCH = { x: 5.2 * T, y: 32.4 * T }, LADDER = { x: 56.8 * T, y: 47.3 * T }, EXIT = { x: 46.8 * T, y: 52.9 * T };

// ---------- 擋路的格子 ----------
let woods = null;
export function solids(open) { // open：已經打開的門
  if (!woods) { woods = new Uint8Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (edge(i * CELL + 2, j * CELL + 2) > 0) woods[j * GW + i] = 1; }
  const g = woods.slice();
  const rect = (x0, y0, x1, y1) => { for (let j = Math.max(0, Math.floor(y0 / CELL)); j < Math.min(GH, Math.ceil(y1 / CELL)); j++) for (let i = Math.max(0, Math.floor(x0 / CELL)); i < Math.min(GW, Math.ceil(x1 / CELL)); i++) g[j * GW + i] = 2; };
  for (const p of P) if (p.w && !(p.id && open[p.id])) rect(p.x - p.w / 2, p.y - p.d, p.x + p.w / 2, p.y);
  for (const f of F) { rect(f.x - (f.l ? 8 : 3), f.y - 4, f.x + (f.r ? 8 : 3), f.y + 1); if (f.v) rect(f.x - 3, f.y - 16, f.x + 3, f.y); }
  if (!open.cow) rect(COW[0] - 22, COW[1] - 32, COW[0] + 20, COW[1] + 12);
  for (const f of FIRES) rect(f.x - 7, f.y - 6, f.x + 7, f.y + 3);
  if (!open.lane) rect(12 * T, 9 * T, 13.4 * T, 14 * T); return Z.solids3(Y.solids2(g, open), open);
}
// ---------- 敵人一開始站哪 ----------
export const FOES = [
  ['soot', 22, 71], ['soot', 26.6, 66.6], ['soot', 21, 62], ['weasel', 14, 61], ['weasel', 32, 66.5], ['weasel', 20, 66], ['crow', 30, 59.6], ['soot', 35.4, 62], ['crow', 12, 66],
  ['weasel', 9, 47.4], ['soot', 6, 43], ['soot', 8.4, 42], ['crow', 9.4, 37.4], ['soot', 5, 33.6],
  ['soot', 31, 43.4], ['soot', 18.4, 44.4], ['pump', 21.6, 43.4, 'door'], ['pump', 26.8, 43.2, 'door'],
  ['crow', 41, 43], ['scare', 41, 38.4, 'mill'], ['crow', 44.4, 37.4, 'mill'], ['soot', 43, 36.6, 'mill'], ['soot', 42, 39, 'mill'],
  ['weasel', 30, 34], ['weasel', 19, 32.6], ['scare', 22, 31], ['crow', 28, 30], ['pump', 18, 28], ['soot', 24, 27.4], ['soot', 26, 28.4], ['weasel', 33, 27], ['weasel', 21, 23.6], ['pump', 32, 23], ['soot', 29, 22.6],
  ['soot', 5.4, 24], ['weasel', 7.4, 17], ['pump', 6, 12],
  ['lurk', 56, 53.4, 'cellar'], ['lurk', 63, 50, 'cellar'], ['lurk', 60, 53, 'cellar'], ['lurk', 57, 37, 'cellar'], ['lurk', 63, 37, 'cellar'], ['scare', 60, 36, 'cellar']].map(([k, x, y, g]) => ({ k, x: x * T, y: y * T, g, z: x >= 50 ? 1 : 0 })).concat(Y.FOES2, Z.FOES3);
export const CHICKS = [{ x: 12.4 * T, y: 68.6 * T }, { x: 64.6 * T, y: 52.2 * T }, { x: 4.9 * T, y: 11.4 * T }];
// 裝飾用的樹、草、花（沒有碰撞，或在樹林裡）
export function decor() {
  const D = [];
  for (let y = 10; y < MH + 24; y += 17) for (let x = 6; x < CELLAR - 40; x += 20) {
    const a = x + (hash(x, y) - .5) * 12 + (y % 2) * 8, b = y + (hash(y, x) - .5) * 9, e = edge(a, b); if (e < 9 || e > 96) continue; const h = hash(x + 3, y + 7);
    D.push({ n: h < .34 ? 'tree0' : h < .55 ? 'tree1' : h < .68 ? 'poplar0' : h < .8 ? 'poplar1' : h < .9 ? 'bush0' : 'dead', x: Math.round(a), y: Math.round(b) });
  }
  for (let y = 8; y < MH; y += 9) for (let x = 8; x < CELLAR - 20; x += 11) {
    const a = x + hash(x, y + 1) * 9, b = y + hash(x + 1, y) * 8; if (edge(a, b) > -4 || road(a, b) < 3 || inField(a, b)) continue; const h = hash(x + 5, y); if (b < 18 * T && b > 7 * T && a > 13 * T && a < 35 * T) { if (h < .05) D.push({ n: 'feather', x: a | 0, y: b | 0, flat: 1 }); continue; }
    if (h < .2) D.push({ n: 'tuft', x: a | 0, y: b | 0 }); else if (h < .28) D.push({ n: 'flower' + (hash(x, y + 9) * 4 | 0), x: a | 0, y: b | 0, fl: 1 });
  }
  return D.concat(Y.decor2(), Z.decor3());
}
let crop = null;
export function wheat() {
  if (crop) return crop.map(w => ({ ...w }));
  const A = []; for (const [x0, y0, x1, y1] of FIELDS) for (let y = y0 - 12; y < y1 + 12; y += 8) for (let x = x0 - 12 + ((y / 8 | 0) % 2) * 4; x < x1 + 12; x += 8) { const a = Math.round(x + (hash(x, y) - .5) * 4), b = Math.round(y + (hash(y, x) - .5) * 4); if (inField(a, b) && edge(a, b) < -5 && !P.some(p => p.w && Math.abs(p.x - a) < p.w / 2 + 5 && b > p.y - p.d - 4 && b < p.y + 5)) A.push({ x: a, y: b, k: hash(x + 1, y + 3) * 3 | 0, cut: 0 }); }
  crop = A; return A.map(w => ({ ...w }));
}
