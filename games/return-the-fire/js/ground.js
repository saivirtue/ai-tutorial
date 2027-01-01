// 地面：開場時一格一格畫好，整張地圖只畫一次
import * as M from './map.js'; import { RAMP, TONES } from '../assets/atlas.js';
const { T, MW, MH } = M, I = (r, t) => RAMP[r] * TONES + t + 1, n = M.noise, h = M.hash;
export function ground() {
  const A = new Uint8Array(MW * MH), g = [1, 2, 3, 4].map(t => I('grass', t)), d = [1, 2, 3, 4].map(t => I('dirt', t)), s = [0, 1, 2, 3, 4].map(t => I('stone', t)), dk = I('leaf', 0), dk2 = I('grass', 0), ink = I('soot', 0), ink2 = I('soot', 1), w = [0, 1, 2].map(t => I('dwood', t)), st = [1, 2, 3].map(t => I('straw', t));
  const AR = M.ARENA; // 距離場算得慢，兩格算一次再補
  const q = 2, GW = MW / q | 0, GH = MH / q | 0, E = new Float32Array(GW * GH), R = new Float32Array(GW * GH), F = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = i * q + 1, y = j * q + 1, e = M.edge(x, y), k = j * GW + i; E[k] = e; if (e < 12 && x < M.CELLAR) { R[k] = M.road(x, y); F[k] = M.inField(x, y) ? 1 : 0; } else R[k] = 99; }
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const k = (y >> 1) * GW + (x >> 1), e = E[k], r = h(x, y), v = n(x / 29, y / 29) * .6 + n(x / 9 + 40, y / 9) * .4; let c;
    if (x >= M.CELLAR) { // 地窖：石板
      if (e > 0) c = e < 14 && M.edge(x, y + 13) <= 0 ? s[(y % 6 === 0 || (x + (y / 6 | 0) % 2 * 5) % 10 === 0) ? 0 : 1] : ink; else { const a = (x + ((y / 9 | 0) % 2) * 7) % 14, b = y % 9; c = a === 0 || b === 0 ? s[0] : s[h((x + ((y / 9 | 0) % 2) * 7) / 14 | 0, y / 9 | 0) < .35 ? 2 : 1]; if (e > -3) c = s[0]; }
    } else if (e > 2) c = e > 30 ? ink2 : r < .2 ? dk2 : dk;
    else if (e > -3) c = dk2;
    else {
      const ro = R[k], wb = (n(x / 13, y / 13) - .5) * 16, yard = x > AR.x0 - 8 + wb && x < AR.x1 + 8 + wb && y > 4.6 * T + wb && y < AR.y1 + 6;
      if (ro < 0 || yard) { const z = v + (r - .5) * .1; c = z < .36 ? d[1] : z > .66 ? d[3] : d[2]; if (r < .012) c = s[2]; else if (r < .03) c = d[0]; if (ro > -2 && !yard) c = d[0]; if (yard) { if (r > .965) c = st[1 + (r > .985)]; if (n(x / 15, y / 12 + 70) > .72 && r < .55) c = st[0]; } }
      else if (F[k]) { c = (y + (n(x / 20, y / 20) * 3 | 0)) % 8 < 3 ? d[0] : d[1]; if (r < .1) c = d[2]; }
      else { const z = v + (r - .5) * .16; c = z < .34 ? g[0] : z > .62 ? g[2] : g[1]; if (ro < 2.5) c = g[0]; if (r > .992) c = g[3]; }
      if (e > -7 && r < (e + 7) / 7) c = dk2;
    }
    A[y * MW + x] = c;
  }
  return A;
}
