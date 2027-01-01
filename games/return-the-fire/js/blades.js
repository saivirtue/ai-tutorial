// 草和稻草：一根一根畫。從上往下畫，前面的蓋住後面的。根暗、尖亮，所以看得出厚度
import { RAMP, TONES, D } from '../assets/atlas.js'; import { noise as n } from './mapbase.js';
const I = (r, t) => RAMP[r] * TONES + t + 1;
let s = 7; const rnd = () => { s = Math.imul(s, 1664525) + 1013904223 | 0; return (s >>> 8) / 16777216; };
const KIND = ['grass', 'leaf', 'leaf2', 'moss'].map(r => [0, 1, 2, 3, 4].map(t => I(r, t))), FLOW = [['pink', 3], ['white', 3], ['beak', 3], ['blue', 3], ['pink', 4], ['comb', 3]].map(([r, t]) => I(r, t));
// A：色號，H：離根多高（風吹的時候，高的地方才會亮、會動），W：整張寬度。ok(x, y) 回傳 0 不長、1 長、2 樹林裡（暗）
export function* grass(A, H, W, X0, X1, Y0, Y1, ok) {
  for (let Y = Y0; Y < Y1; Y += 2) { if (Y % 64 < 2) yield Y; const y = Y / D; for (let X = X0 + rnd() * 3; X < X1; X += 1.6 + rnd() * 2.2) {
    const x = X / D, k = ok(x, y); if (!k) continue; const a = n(x / 46, y / 34), b = n(x / 17 + 50, y / 13), c = n(x / 90 + 9, y / 70), dark = k === 2, thick = n(x / 9 + 7, y / 8);
    const K = KIND[dark ? 1 : c > .66 && b > .45 ? 2 : c < .3 && b > .4 ? 1 : a > .72 && b > .6 ? 3 : 0]; let h = dark ? 4 + rnd() * 3 : 3 + a * 3 + thick * 4 + rnd() * 2.5; const lean = (rnd() - .5) * 2.6 + (b - .5) * 2, lit = dark ? .05 : a * .55 + b * .35 + rnd() * .28, top = lit > .74 ? 4 : lit > .4 ? 3 : lit > .2 ? 2 : 1;
    const fl = !dark && n(x / 24 + 31, y / 20 + 11) > .62 && rnd() < .05 ? FLOW[(n(x / 60, y / 60 + 40) * 7.9 + rnd() * 1.2 | 0) % 6] : 0; if (fl) h += 2;
    for (let j = 0; j < h; j++) { const u = j / h, px = X + lean * u * u * 1.6 | 0, py = Y - j | 0; if (py < 0) break; const t = u < .22 ? 0 : u < .5 ? Math.max(1, top - 2) : u < .8 ? Math.max(1, top - 1) : top, o = py * W + px; A[o] = K[t]; H[o] = Math.min(9, j + 1) * 25; }
    if (fl) { const px = X + lean * 1.6 | 0, o = (Y - h | 0) * W + px; if (o > W) { A[o] = A[o + 1] = A[o + W] = fl; A[o + W + 1] = fl - 1; } } } }
}
// 一根一根的稻草，橫七豎八疊在一起。d(x, y) 回傳有多密 0–1
export function straw(A, W, X0, X1, Y0, Y1, d, q = 1) {
  const S = [0, 1, 2, 3, 4].map(t => I('straw', t)), E = [0, 1, 2, 3].map(t => I('dirt', t)), N = (X1 - X0) * (Y1 - Y0) / 11 * q;
  for (let i = 0; i < N; i++) { const X = X0 + rnd() * (X1 - X0), Y = Y0 + rnd() * (Y1 - Y0), k = d(X / D, Y / D), r = rnd(); if (r > k) continue; const an = (rnd() + rnd() - 1) * 1.9 + (rnd() < .5 ? 0 : Math.PI), L = 4 + rnd() * 9, cx = Math.cos(an), cy = Math.sin(an) * .75, hi = k > .6 ? 1 : 0, t = rnd(), c = t < .28 ? E[1] : t < .55 ? S[1] : t < .84 - hi * .2 ? S[2] : t < .96 - hi * .12 ? S[3] : S[4], bend = (rnd() - .5) * .5;
    for (let j = 0; j < L; j++) { const px = X + cx * j - cy * bend * j * j / L | 0, py = Y + cy * j + cx * bend * j * j / L | 0; if (px < X0 || px >= X1 || py < Y0 || py >= Y1 - 1 || d(px / D, py / D) <= 0) break; const o = py * W + px; A[o] = c; if (c !== E[1] && j > 0 && j < L - 1) A[o + W] = E[0]; } }
}
// 泥地：小石子、裂縫、被踩出來的淺痕
export function dirt(A, W, X0, X1, Y0, Y1, ok) {
  const E = [0, 1, 2, 3, 4].map(t => I('dirt', t)), G = [1, 2, 3].map(t => I('stone', t)), N = (X1 - X0) * (Y1 - Y0) / 26;
  for (let i = 0; i < N; i++) { const X = X0 + rnd() * (X1 - X0 - 8) | 0, Y = Y0 + rnd() * (Y1 - Y0 - 4) | 0; if (!ok(X / D, Y / D) || !ok((X + 6) / D, Y / D)) continue; const r = rnd(), o = Y * W + X;
    if (r < .42) { const L = 2 + rnd() * 6; for (let j = 0; j < L; j++) { A[o + j + (j > L / 2 ? W : 0)] = E[1]; } } else if (r < .72) { const L = 2 + rnd() * 5; for (let j = 0; j < L; j++) A[o + j] = E[3]; } else if (r < .86) { A[o] = A[o + 1] = E[4]; A[o + W] = E[3]; A[o + W + 1] = E[2]; A[o + 2 * W] = A[o + 2 * W + 1] = E[0]; } else if (r < .93) { A[o] = G[2]; A[o + 1] = A[o + W] = G[1]; A[o + W + 1] = G[0]; A[o + 2 * W + 1] = E[0]; } }
}
