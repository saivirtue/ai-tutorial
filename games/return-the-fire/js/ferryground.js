// 渡口的地面：岸、淺水、深水、木板。岸邊和木板看得到側面，才有高低
import { T, MW, MH, FERRY, noise as n, hash as h } from './mapbase.js'; import { land, board, road2, current, FLOWS, GAP } from './ferrymap.js'; import { RAMP, TONES, D } from '../assets/atlas.js';
const I = (r, t) => RAMP[r] * TONES + t + 1;
export const strips = []; // 吊橋那一小塊的兩種地面：0 吊起來、1 放下來
export function* ferryGround(A, W, H) {
  const R5 = r => [0, 1, 2, 3, 4].map(t => I(r, t)), g = R5('grass'), d = R5('dirt'), w = R5('water'), wd = R5('wood'), dw = R5('dwood'), st = R5('stone'), ink = I('soot', 0);
  const q = 4, GW = (MW - FERRY) / q + 2 | 0, GH = MH / q + 2 | 0, mk = f => { const a = new Float32Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) a[j * GW + i] = f(FERRY + i * q, j * q); return a; };
  const L = mk(land), R = mk((x, y) => land(x, y) < 20 ? road2(x, y) : 99), V = mk((x, y) => n(x / 30, y / 24) * .62 + n(x / 11 + 40, y / 9) * .38), S = mk((x, y) => { let m = 99; for (const f of FLOWS) { const a = Math.max(f.r[0] - x, x - f.r[2]), b = Math.max(f.r[1] - y, y - f.r[3]); m = Math.min(m, Math.max(a, b)); } return m + (n(x / 17, y / 17) - .5) * 9; });
  const paint = (A, Y, X0, X1, o) => { const y = (Y + .5) / D, gj = y / q | 0, fb = y / q - gj; for (let X = X0; X < X1; X++) {
    const x = (X + .5) / D, gx = (x - FERRY) / q, gi = gx | 0, fa = gx - gi, k = gj * GW + gi, B = (a, o = 0) => { const z = k - o * GW; return z < 0 ? 99 : (a[z] * (1 - fa) + a[z + 1] * fa) * (1 - fb) + (a[z + GW] * (1 - fa) + a[z + GW + 1] * fa) * fb; }; let c; const e = B(L), v = B(V) + (h(X, Y) - .5) * .035;
    if (board(x, y)) { // 木板：一片一片，接縫錯開
      const lg = y < 24 * T && y > 6 * T || y > 71 * T || y > 22 * T && y < 31 * T, a = lg ? Y : X, b = lg ? X : Y, p = a % 9, z = a / 9 | 0, u = (b + (h(z, 3) * 60 | 0)) % 46; c = p === 0 ? dw[1] : u === 0 ? dw[1] : wd[h(z, b + (h(z, 3) * 60 | 0) - u) < .24 ? 1 : p === 1 ? 3 : 2]; if (u === 2 && (p === 3 || p === 6)) c = dw[0]; if (!board(x, y + 1.4) || !board(x - 1.2, y) || !board(x + 1.2, y)) c = dw[2];
    } else if (e < 0) { const ro = B(R); if (ro < 0) { c = v < .29 ? d[1] : v > .66 ? d[3] : d[2]; if (ro > -1.2) c = d[0]; else if (ro > -2.6) c = d[1]; } else { c = v < .3 ? g[1] : v > .68 ? g[3] : g[2]; if (ro < 1.4) c = g[0]; else if (ro < 2.6) c = g[1]; } if (e > -1.4) c = g[0]; else if (e > -5) c = e > -3.4 && (X + Y) % 3 ? d[2] : d[3]; }
    else { // 水
      const under = board(x, y - 7) && !board(x, y), bank = B(L, 2) < 0 || B(L, 1) < 0, sh = B(S); if (under) { const dy = board(x, y - 2.2) ? 0 : board(x, y - 3.6) ? 1 : 2; c = dy === 0 ? dw[1] : dy === 1 ? dw[0] : (X % 22 < 4 ? dw[1] : w[0]); }
      else if (bank) { c = B(L, 1) < 0 ? (h(X >> 1, Y >> 1) < .16 ? st[1] : d[1]) : d[0]; }
      else if (B(L, 3) < 0) c = (X + (Y >> 1)) % 7 < 5 ? w[3] : w[2];
      else { const r = n(x / 21, y / 9 + 7), o = n(x / 46 + 9, y / 40); if (sh < 0) c = r > .7 ? w[3] : r < .3 ? w[1] : w[2]; else if (sh < 2 || e < 5) c = w[2]; else if (e < 12) c = r > .6 ? w[2] : w[1]; else c = o > .6 && r > .5 ? w[1] : r > .78 ? w[1] : w[0]; if (sh < 0 && h(X >> 1, Y >> 1) < .018) c = st[2]; }
    }
    A[Y * W + X - o] = c; } };
  const gx = GAP.x0 * D | 0, gy = GAP.y0 * D | 0, gw = (GAP.x1 - GAP.x0) * D | 0, gh = (GAP.y1 - GAP.y0) * D | 0; for (let Y = 0; Y < H; Y++) { if (Y % 40 === 39) yield Y; paint(A, Y, FERRY * D | 0, W, 0); }
  const P = (x, y, rows, m) => rows.forEach((l, j) => { for (let i = 0; i < l.length; i++) { const c = m[l[i]]; if (c) A[((y * D | 0) + j) * W + (x * D | 0) + i] = c; } });
  for (let y = 90; y < MH - 60; y += 9) for (let x = FERRY + 12; x < MW - 12; x += 10) { const a = x + h(x, y) * 8, b = y + h(y, x) * 7, e = land(a, b), r = h(x + 9, y + 2); if (e > -7 || board(a, b) || board(a + 5, b + 3) || board(a + 5, b - 2)) continue; if (road2(a, b) < -3) { if (r < .2) P(a, b, ['.aa.', 'abba', '.cc.'], { a: d[4], b: d[3], c: d[1] }); else if (r < .5) P(a, b, ['aaa..', '..aaa'], { a: d[1] }); } else if (road2(a, b) > 4) { if (r < .36) P(a, b, ['a...b..', '.a.b..b', '.abb.b.', '..bcbc.'], { a: g[4], b: g[3], c: g[1] }); else if (r < .5) P(a, b, ['.a.', 'a.a', 'c.c'], { a: g[4], c: g[1] }); } }
  for (let u = 0; u < 2; u++) { const a = strips[u] = { a: new Uint8Array(gw * gh), x: gx, y: gy, w: gw, h: gh }; GAP.up = 1 - u; for (let Y = 0; Y < gh; Y++) { const row = []; paint(row, gy + Y, gx, gx + gw, (gy + Y) * W + gx); a.a.set(row, Y * gw); } GAP.up = 0; }
}
