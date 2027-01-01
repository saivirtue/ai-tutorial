// 第三個地方的地圖：斷崖上的郵站。位置寫「格」，從自己的左上角算起。沒有地的地方是雲
import { T, CELL, GW, GH, POST, MW, MH, hash, noise, sdRect, sdSeg } from './mapbase.js';
const O = POST / T, X = x => (x + O) * T, r4 = a => a.map(([a, b, c, d]) => [X(a), b * T, X(c), d * T]), inR = (x, y, r) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3];
export const at3 = (x, y) => [X(x), y * T];
// ---------- 懸崖上的地 ----------
const LAND = r4([[-3, 70, 16, 81], [3.6, 44, 30, 60], [10.2, 32.4, 15.2, 36], [18, 34.4, 24, 40.4], [3.6, 16.2, 22.4, 28.2], [3.6, 2.4, 18.4, 9.4], [24, 3, 43.4, 20], [32.4, 46.8, 37.2, 53.2], [33.2, 55.7, 37, 58.7], [30.6, 62, 44.4, 73], [40, 44, 47, 54]]);
export const land3 = (x, y) => { let m = 1e9; for (const r of LAND) { const w = Math.min(r[2] - r[0], r[3] - r[1]), k = w > 120 ? 26 : 14; m = Math.min(m, sdRect(x, y, [r[0] + k, r[1] + k, r[2] - k, r[3] - k]) - k); } return m + (noise(x / 22, y / 19) - .5) * 9 + 1; };
// 木板：到頭目那邊的橋、放下來的長梯、最後接起來的路
const PLANK = [[...r4([[17, 5, 25, 7.2]])[0], 0], [...r4([[5.6, 27.2, 7.8, 45.2]])[0], 'winch'], [...r4([[28.6, 49.2, 33.6, 51]])[0], 'way3'], [...r4([[36, 49.2, 41, 51]])[0], 'way3']];
export const MADE = { winch: 0, way3: 0 }; // 哪些木板接好了，畫地面和擋路都看這裡
export const board3 = (x, y) => { for (const p of PLANK) if ((!p[4] || MADE[p[4]]) && inR(x, y, p)) return true; return false; };
export const PLANKS = PLANK;
// ---------- 號誌燈和蛾抬的木板 ----------
// g：同一組的燈歸同一塊木板管。dead：蓋子卡死了。dock：木板停在哪裡
export const SIGS = [[0, 7.9, 71], [0, 12.1, 59.4], [1, 10.1, 45.1], [1, 11.4, 34.9], [1, 18.9, 36.2], [1, 10.1, 27], [2, 14.6, 17.3], [2, 14.3, 8.8, 1], [9, 27.6, 9.2], [9, 39.8, 9.2], [9, 27.6, 16.8], [9, 39.8, 16.8]].map(([g, x, y, dead]) => ({ g, x: Math.round(X(x)), y: Math.round(y * T), dead }));
export const DOCKS = [[10, 69.5], [10, 60.5], [12.2, 43.5], [13.4, 36.5], [17.3, 37.4], [12.2, 28.7], [12.5, 15.7], [12.2, 9.9]].map(([x, y]) => at3(x, y));
export const LIFT = { w: 23, h: 15, v: 62 };
export const ALTAR3 = { x: X(15), y: 53 * T }, IN3 = { x: X(1.6), y: 76 * T }, EXIT3 = { x: X(45.2), y: 49.4 * T }, GATE3 = { x: X(13), y: 21 * T }, WINCH = { x: X(9.4), y: 26.6 * T }, OFFICE = { x: X(21.4), y: 49.4 * T }, HUT = { x: X(39), y: 66.6 * T };
export const ARENA3 = { x0: X(25.4), y0: 4.4 * T, x1: X(42), y1: 18.8 * T, cx: X(33.7), cy: 8.6 * T, gate: [X(24.6), 7.2 * T], in: [X(27.4), 12 * T] };
// 還會自己亮回來的紙燈籠：牠也是一盞燈
export const GLOWS = [{ id: 'n2', g: 2, x: X(11.4), y: 7 * T }, { id: 'hut', g: 8, x: X(34.2), y: 64.6 * T }];
export const PATH3 = [[[0, 76], [5, 76], [10, 75], [10, 71]], [[10, 59.6], [10.6, 56], [15, 53.6], [20, 53], [27, 52], [30, 50]], [[15, 53], [12.6, 48], [12.3, 44.6]], [[7, 45], [8, 50], [13, 53]], [[12.3, 27.6], [13, 24], [13, 20], [12.6, 16.6]], [[7, 27.6], [9, 25], [13, 24]], [[12.3, 9], [12, 6.4], [18, 6.1]], [[33, 50], [37, 50]], [[35, 51], [35, 53]], [[34.6, 62.6], [35, 67], [37, 68]], [[41, 50], [47, 49.4]]].map(p => p.map(([x, y]) => at3(x, y)));
export const road3 = (x, y) => { let m = 1e9; for (const p of PATH3) for (let i = 1; i < p.length; i++) m = Math.min(m, sdSeg(x, y, p[i - 1], p[i]) - 9); return Math.min(m, Math.hypot(x - ALTAR3.x, (y - ALTAR3.y) * 1.25) - 38) + (noise(x / 11, y / 11) - .5) * 9; };
// ---------- 東西 ----------
export const PROPS3 = []; const put = (n, x, y, w = 0, d = 0, o = {}) => PROPS3.push({ n, x: Math.round(X(x)), y: Math.round(y * T), w, d, z: 3, ...o });
SIGS.forEach((s, i) => PROPS3.push({ n: 'sig', x: s.x, y: s.y, w: 9, d: 6, z: 3, id: 'sig', i }));
put('altar', 15, 53, 24, 12, { id: 'altar3' }); put('office', 21.4, 49.4, 70, 22, { id: 'office' }); put('clock', 17, 50.6, 8, 5, { id: 'clock' }); put('mailbox', 17.4, 54.6, 10, 6, { id: 'mail0' }); put('heap', 25.2, 52, 30, 10, { id: 'heap' }); put('parcels0', 27.2, 49.6, 24, 9); put('parcels1', 24.6, 57.4, 28, 9); put('bench', 19, 56.6, 24, 7, { id: 'bench3' }); put('mailbox', 8.6, 57.4, 10, 6, { id: 'mail1' });
put('lamp', 12, 55.6, 4, 4, { id: 'lamp3' }); put('lamp', 18.6, 53, 4, 4, { id: 'lamp3' }); put('lamp', 23.4, 54.6, 4, 4, { id: 'lamp3' }); put('lamp', 9.4, 47.6, 4, 4, { id: 'lamp3' });
put('pine0', 5, 50.6, 9, 7); put('pine1', 6, 54.6, 9, 7); put('pine0', 28.6, 55.8, 9, 7); put('pine1', 27.4, 46.4, 9, 7); put('rock1', 20.4, 59, 17, 8); put('sign', 11.2, 50.8, 8, 4, { id: 'sign8' }); put('crate', 16.6, 46, 13, 8); put('barrel', 17.6, 46.2, 12, 7); put('sacks', 8.4, 52.4, 20, 8);
put('pine0', 2.2, 72.6, 9, 7); put('pine1', 14.4, 73.4, 9, 7); put('pine0', 13.6, 79.4, 9, 7); put('rock1', 5, 79.6, 17, 8); put('sign', 3.4, 74.4, 8, 4, { id: 'sign9' }); put('parcels0', 12.6, 76.6, 24, 9); put('rock0', 8.8, 78.4, 9, 5); put('mailbox', 6, 77.8, 10, 6, { id: 'mail2' });
put('parcels1', 22, 36.6, 28, 9); put('pine1', 22.8, 39.2, 9, 7); put('rock0', 19.4, 39.8, 9, 5);
put('gate', 13, 21, 62, 5, { id: 'gate3' }); put('winch', 9.4, 26.6, 22, 7, { id: 'winch' }); put('pine0', 20.4, 20, 9, 7); put('pine1', 5.4, 20, 9, 7); put('pine0', 20, 26.8, 9, 7); put('mailbox', 16.8, 23.4, 10, 6, { id: 'mail3' }); put('crate', 18.4, 24, 13, 8); put('sacks', 5.6, 25.6, 20, 8); put('rock1', 18.4, 18.2, 17, 8); put('parcels0', 7.4, 18.6, 24, 9);
put('pine1', 5.2, 5.6, 9, 7); put('rock1', 15.8, 4.6, 17, 8); put('barrel', 6.4, 8.4, 12, 7);
put('hut', 39, 66.6, 42, 16, { id: 'hut' }); put('lamp', 35.2, 68.4, 4, 4, { id: 'lampy' }); put('mailbox', 36.4, 67.2, 10, 6, { id: 'mail4' }); put('pine0', 43, 65, 9, 7); put('pine1', 32.4, 71, 9, 7); put('bench', 41.4, 69.8, 24, 7, { id: 'bench4' }); put('radish', 37.6, 70.6); put('radish', 38.5, 70.6); put('carrot', 39.4, 70.6); put('radish', 37.6, 71.4); put('carrot', 38.5, 71.4); put('radish', 39.4, 71.4);
put('sig9', 35, 48.4, 9, 6, { id: 'sigE', lit: 1 }); put('sig9', 35.2, 57.2, 9, 6, { id: 'sigS', lit: 1 }); put('rock0', 33.6, 52, 9, 5); put('pine1', 42.6, 46.6, 9, 7); put('rock1', 43.6, 53, 17, 8); put('sign', 42.4, 50.8, 8, 4, { id: 'sign10' });
export const FENCES3 = []; for (let x = 4; x <= 22; x++) if (x < 11.4 || x > 14.6) FENCES3.push({ x: X(x), y: 21 * T, l: +(x > 4 && x !== 15), r: +(x < 22 && x !== 11), v: 0 });
export const FIRES3 = [{ id: 'edge', x: X(5.4), y: 73.2 * T, n: '斷崖邊的火堆' }, { id: 'square', x: X(21), y: 55.2 * T, n: '郵站的火堆' }, { id: 'north', x: X(16.6), y: 25.6 * T, n: '北邊的火堆' }, { id: 'peak', x: X(7.6), y: 5 * T, n: '山頂的火堆' }];
export const FOES3 = [
  ['crane', 9, 77.4], ['soot', 12.6, 74.6], ['crane', 11.6, 72.4],
  ['stamp', 7, 48.4], ['crane', 9, 46], ['crane', 25.6, 54.8], ['soot', 23.6, 58.6], ['stamp', 15.6, 57.6], ['lant', 27, 58], ['crane', 20.6, 52],
  ['crane', 20.2, 35.6, 'isle'], ['stamp', 20.6, 38.8, 'isle'],
  ['crane', 9, 23.6], ['stamp', 18, 27], ['lant', 6.6, 23.4], ['stamp', 9, 18.6], ['crane', 17, 19.4],
  ['crane', 15.4, 6.6], ['stamp', 8.6, 7.8],
  ['crane', 34, 52], ['crane', 41.6, 71.6], ['soot', 33, 68.6], ['lant', 44, 47.6]].map(([k, x, y, g]) => ({ k, x: X(x), y: y * T, g, z: 3 }));
// ---------- 擋路的格子：5 是懸空的地方，木板飄過來才站得上去 ----------
let base = null; export function solids3(g, open) {
  MADE.winch = open.winch ? 1 : 0; MADE.way3 = open.way3 ? 1 : 0; const I0 = POST / CELL;
  if (!base) { base = new Uint8Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = I0; i < GW; i++) { const x = i * CELL + 2, y = j * CELL + 2; base[j * GW + i] = x < POST + 6 || x > MW - 8 || y < 34 || y > MH - 40 ? 1 : land3(x, y) < -2 ? 0 : 5; } }
  for (let j = 0; j < GH; j++) for (let i = I0; i < GW; i++) { const v = base[j * GW + i]; g[j * GW + i] = v === 5 && board3(i * CELL + 2, j * CELL + 2) ? 0 : v; }
  const rect = (x0, y0, x1, y1, v) => { for (let j = Math.floor(y0 / CELL); j < Math.ceil(y1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i < Math.ceil(x1 / CELL); i++) g[j * GW + i] = v; };
  for (const p of PROPS3) if (p.w && !p.gone && !(p.id === 'gate3' && open.gate3)) rect(p.x - p.w / 2, p.y - p.d, p.x + p.w / 2, p.y, 2);
  for (const f of FENCES3) rect(f.x - (f.l ? 8 : 3), f.y - 4, f.x + (f.r ? 8 : 3), f.y + 1, 2); if (!open.peak) rect(X(24), 4.4 * T, X(24.8), 8 * T, 1);
  for (const f of FIRES3) rect(f.x - 7, f.y - 6, f.x + 7, f.y + 3, 2); return g;
}
export function decor3() {
  const D = []; for (let y = 40; y < MH - 44; y += 11) for (let x = POST + 10; x < MW - 12; x += 13) {
    const a = Math.round(x + hash(x, y + 1) * 11), b = Math.round(y + hash(x + 1, y) * 9), h = hash(x + 5, y + 2), e = land3(a, b); if (e > -7 || road3(a, b) < 3 || board3(a, b) || inR(a, b, [ARENA3.x0 - 20, 30, MW, ARENA3.y1 + 20])) continue;
    if (h < .2) D.push({ n: 'tuft', x: a, y: b }); else if (h < .25) D.push({ n: 'flower' + (h * 1000 % 4 | 0), x: a, y: b, fl: 1 }); else if (h < .28) D.push({ n: 'rock0', x: a, y: b });
  } return D; }
