// 地面：開場時一格一格畫好，整張地圖只畫一次。大塊的深淺畫底，再放上草叢、石子、麥梗
import * as M from './map.js'; export { ferryGround } from './ferryground.js'; export { postGround } from './postground.js'; import * as B from './blades.js'; import { RAMP, TONES, D } from '../assets/atlas.js';
const { T, MW, MH } = M, I = (r, t) => RAMP[r] * TONES + t + 1, n = M.noise, h = M.hash;
export function ground(tall) {
  const W = MW * D, H = MH * D, A = new Uint8Array(W * H), R5 = r => [0, 1, 2, 3, 4].map(t => I(r, t)), g = R5('grass'), d = R5('dirt'), s = R5('stone'), sw = R5('straw'), dk = I('leaf', 0), ink = I('soot', 0), ink2 = I('soot', 1), AR = M.ARENA;
  // 慢的先算粗的格子，中間補起來
  const q = 4, GW = MW / q + 2 | 0, GH = MH / q + 2 | 0, E = new Float32Array(GW * GH), R = new Float32Array(GW * GH), V = new Float32Array(GW * GH), F = new Float32Array(GW * GH), O = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = i * q, y = j * q, e = M.edge(x, y), k = j * GW + i; E[k] = e; R[k] = 99; if (e < 16 && x < M.CELLAR + 8) { R[k] = M.road(x, y); F[k] = M.inField(x, y) ? 1 : 0; } V[k] = n(x / 30, y / 24) * .62 + n(x / 11 + 40, y / 9) * .38; O[k] = (n(x / 13, y / 13) - .5) * 16; }
  const L = (B, k, a, b) => (B[k] * (1 - a) + B[k + 1] * a) * (1 - b) + (B[k + GW] * (1 - a) + B[k + GW + 1] * a) * b;
  for (let Y = 0; Y < H; Y++) { const y = (Y + .5) / D, gj = y / q | 0, fb = y / q - gj; for (let X = 0; X < M.FERRY * D; X++) {
    const x = (X + .5) / D, gi = x / q | 0, fa = x / q - gi, k = gj * GW + gi, e = L(E, k, fa, fb), r = h(X, Y), v = L(V, k, fa, fb) + (r - .5) * .035; let c;
    if (x >= M.CELLAR) {
      if (e > 0) c = e < 14 && M.edge(x, y + 13) <= 0 ? s[(Y % 9 === 0 || (X + (Y / 9 | 0) % 2 * 8) % 16 === 0) ? 0 : (X + (Y / 9 | 0) % 2 * 8) % 16 === 1 || Y % 9 === 1 ? 2 : 1] : ink; else { const o = (Y / 14 | 0) % 2 * 11, a = (X + o) % 22, b = Y % 14, z = h((X + o) / 22 | 0, Y / 14 | 0); c = a === 0 || b === 0 ? s[0] : a === 1 || b === 1 ? s[z < .35 ? 3 : 2] : s[z < .35 ? 2 : 1]; if (e > -3) c = s[0]; }
    } else if (e > 3) c = e > 30 ? ink2 : dk;
    else if (e > -2) c = g[0]; else if (e > -3.2) c = g[1];
    else {
      const ro = L(R, k, fa, fb), wb = L(O, k, fa, fb), yard = x > AR.x0 - 8 + wb && x < AR.x1 + 8 + wb && y > 4.6 * T + wb && y < AR.y1 + 6;
      if (ro < 0 || yard) { c = v < .29 ? d[1] : v > .66 ? d[3] : d[2]; if (!yard) { if (ro > -1.2) c = d[0]; else if (ro > -2.6) c = d[1]; } else if (v > .5 && n(x / 15, y / 12 + 70) > .74 && (X + Y * 2) % 5 < 2) c = sw[1 + (r > .6)]; }
      else if (L(F, k, fa, fb) > .5) { const w = (Y + (n(x / 20, y / 20) * 5 | 0)) % 12; c = w < 4 ? d[0] : w === 4 ? d[2] : d[1]; }
      else { c = v < .3 ? g[1] : v > .68 ? g[3] : g[2]; if (ro < 1.4) c = g[0]; else if (ro < 2.6) c = g[1]; }
      if (e > -6 && e + 6 > (((X & 1) + (Y & 1) * 2) % 4 + .5) * 1.5) c = g[0];
    }
    A[Y * W + X] = c;
  } }
  // 泥地、稻草、草：都是一根一根、一顆一顆畫上去的
  const at = (x, y) => (y / q | 0) * GW + (x / q | 0), C = M.CELLAR * D, yard = (x, y) => Math.min(x - AR.x0 + 8, AR.x1 + 8 - x, y - 4.6 * T, AR.y1 + 6 - y) + O[at(x, y)], road = (x, y) => x < M.CELLAR - 10 && E[at(x, y)] < -3 && (R[at(x, y)] < -3 || yard(x, y) > 4);
  B.dirt(A, W, 0, C, 0, H, road); B.straw(A, W, 0, C, 0, AR.y1 * D + 60 | 0, (x, y) => { const k = at(x, y); if (E[k] > -3) return 0; const e = yard(x, y); return e < -2 ? 0 : .16 + .62 * Math.max(0, 1 - e / 46) + .55 * Math.max(0, n(x / 26, y / 20 + 70) - .5) * 2; });
  B.straw(A, W, 0, C, AR.y1 * D | 0, H, (x, y) => R[at(x, y)] < -4 && E[at(x, y)] < -4 ? .05 : 0, .8);
  for (const _ of B.grass(A, tall, W, 0, C - 10, 4, H - 2, (x, y) => { const k = at(x, y), e = E[k]; if (e > 26 || x > M.CELLAR - 14) return 0; if (e > 1) return 2; if (e > -2) return 1; const ro = R[k]; return F[k] && ro > 3 ? 0 : yard(x, y) > -3 + O[k] * .2 ? 0 : ro < .6 ? 0 : 1; }));
  return A;
}
