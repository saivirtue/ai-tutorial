// 郵站的地面：崖上的草和石板、往下看得到的岩壁、雲
import { T, MW, MH, POST, noise as n, hash as h } from './mapbase.js'; import { land3, board3, road3, ARENA3, PLANKS, MADE } from './postmap.js'; import * as Bl from './blades.js'; import { RAMP, TONES, D } from '../assets/atlas.js';
const I = (r, t) => RAMP[r] * TONES + t + 1; export const planks = []; // 後來才接起來的木板：沒接、接好兩種地面
export function* postGround(A, W, H, tall) {
  const R5 = r => [0, 1, 2, 3, 4].map(t => I(r, t)), g = R5('grass'), d = R5('dirt'), st = R5('stone'), wd = R5('wood'), dw = R5('dwood'), sk = R5('sky'), so = R5('soot'), bl = R5('blue');
  const q = 4, GW = (MW - POST) / q + 2 | 0, GH = MH / q + 2 | 0, mk = f => { const a = new Float32Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) a[j * GW + i] = f(POST + i * q, j * q); return a; };
  const L = mk(land3), R = mk((x, y) => land3(x, y) < 14 ? road3(x, y) : 99), V = mk((x, y) => n(x / 30, y / 24) * .62 + n(x / 11 + 40, y / 9) * .38), C = mk((x, y) => n(x / 74, y / 30) * .6 + n(x / 27 + 9, y / 12) * .4), AR = ARENA3, WALL = 30;
  const arena = (x, y) => Math.max(AR.x0 - 14 - x, x - AR.x1 - 14, AR.y0 - 16 - y, y - AR.y1 - 10);
  const paint = (A, Y, X0, X1, o) => { const y = (Y + .5) / D, gj = y / q | 0, fb = y / q - gj; for (let X = X0; X < X1; X++) {
    const x = (X + .5) / D, gx = (x - POST) / q, gi = gx | 0, fa = gx - gi, k = gj * GW + gi, B = (a, o = 0) => { const z = k - o * GW; return z < 0 ? 99 : (a[z] * (1 - fa) + a[z + 1] * fa) * (1 - fb) + (a[z + GW] * (1 - fa) + a[z + GW + 1] * fa) * fb; }; let c; const e = B(L), v = B(V) + (h(X, Y) - .5) * .035;
    if (e >= 0 && board3(x, y)) { const a = PLANKS.find(p => x >= p[0] && x < p[2] && y >= p[1] && y < p[3]), lg = a[3] - a[1] > a[2] - a[0], u = lg ? Y : X, b = lg ? X : Y, p = u % 9, z = u / 9 | 0; c = p === 0 ? dw[0] : wd[h(z, 5) < .3 ? 1 : p === 1 ? 3 : 2]; if (!board3(x, y + 1.4) || !board3(x - 1.2, y) || !board3(x + 1.2, y) || !board3(x, y - 1.2)) c = dw[2]; else if ((lg ? Math.min(x - a[0], a[2] - x) : Math.min(y - a[1], a[3] - y)) < 3.4 && p === 4) c = dw[1]; }
    else if (e < 0) { const ro = B(R), ar = arena(x, y); if (ar < 0 || ro < -5) { const s = 15, ow = (Y / 11 | 0) % 2 * 7, a = (X + ow) % s, b = Y % 11, z = h((X + ow) / s | 0, Y / 11 | 0); c = a === 0 || b === 0 ? st[1] : a === 1 || b === 1 ? st[z < .3 ? 4 : 3] : st[z < .3 ? 3 : z > .9 ? 1 : 2]; if (ar > -3 && ro > -5) c = g[1]; else if (ro > -6.4 && ar > 0) c = st[0]; if (z > .8 && v > .52) c = g[v > .6 ? 3 : 2]; }
      else if (ro < 0) { c = v < .29 ? d[1] : v > .66 ? d[3] : d[2]; if (ro > -1.2) c = d[0]; } else { c = v < .3 ? g[1] : v > .68 ? g[3] : g[2]; if (ro < 1.4) c = g[0]; else if (ro < 2.6) c = g[1]; }
      if (e > -1.6) c = st[4]; else if (e > -3) c = st[3]; else if (e > -4.4) c = g[0]; }
    else { // 往上找：離上面那塊地多遠，就是岩壁的哪一段
      let w = 0; for (let i = 1; i <= 9; i++) if (B(L, i) < 0) { w = i; break; } const cl = B(C), depth = w ? w * q + B(L, w - 1) * .5 : 99; const sh = y < AR.y1 + 60 && 0;
      if (w && depth < WALL + cl * 12 + sh) { const k2 = depth / (WALL + cl * 12), r = n(x / 7, y / 21) * .7 + n(x / 3.4, y / 6) * .3, t = r > .62 ? 3 : r > .42 ? 2 : 1; c = st[Math.max(0, t - (k2 > .45 ? 1 : 0) - (k2 > .75 ? 1 : 0))]; if (depth < 2.5) c = st[0]; if (k2 > .7 && ((X + Y) & 1) && h(X, Y) < (k2 - .6) * 2) c = sk[1]; if (k2 > .25 && k2 < .6 && r > .7 && h(X >> 2, Y >> 2) < .2) c = I('moss', 2); }
      else { const t = cl + (h(X, Y) - .5) * .02, b = ((X & 1) + (Y & 1) * 2) / 4 * .05; c = t + b > .68 ? sk[4] : t + b > .59 ? sk[3] : t + b > .49 ? sk[2] : t + b > .36 ? sk[1] : sk[0]; } }
    A[Y * W + X - o] = c; } };
  const X0 = POST * D | 0; for (let Y = 0; Y < H; Y++) { if (Y % 40 === 39) yield Y; paint(A, Y, X0, W, 0); }
  const on = (a, x, y) => a[(y / q | 0) * GW + ((x - POST) / q | 0)], clear = (x, y) => !PLANKS.some(p => x > p[0] - 5 && x < p[2] + 5 && y > p[1] - 4 && y < p[3] + 8);
  Bl.dirt(A, W, X0, W - 10, 0, H, (x, y) => on(L, x, y) < -6 && on(R, x, y) < -1 && on(R, x, y) > -4 && arena(x, y) > 2 && clear(x, y)); yield 0;
  yield* Bl.grass(A, tall, W, X0 + 6, W - 8, 8, H - 4, (x, y) => on(L, x, y) < -5.5 && on(R, x, y) > .6 && arena(x, y) > 2 && clear(x, y) ? 1 : 0);
  planks.length = 0; for (const p of PLANKS) { if (!p[4]) continue; const x = p[0] * D | 0, y = p[1] * D | 0, w = (p[2] - p[0]) * D | 0, hh = (p[3] - p[1]) * D + 4 | 0, was = MADE[p[4]], s = { k: p[4], x, y, w, h: hh, a: [] }; for (let u = 0; u < 2; u++) { MADE[p[4]] = u; const a = new Uint8Array(w * hh); for (let Y = 0; Y < hh; Y++) { const row = []; paint(row, y + Y, x, x + w, (y + Y) * W + x); a.set(row, Y * w); } s.a[u] = a; } MADE[p[4]] = was; planks.push(s); }
}
