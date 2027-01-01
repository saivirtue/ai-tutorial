// 郵站的敵人和頭目：紙燈籠鬼、大郵戳、紙鶴、大飛蛾
import { ARENA3 as A } from './postmap.js'; import { toggle } from './lift.js';
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sgn = v => Math.sign(v) || 1, TAU = Math.PI * 2;
export const KIND3 = { lant: { hp: 74, r: 7, xp: 13, see: 132 }, stamp: { hp: 150, r: 9, xp: 18, see: 92 }, crane: { hp: 46, r: 6, xp: 12, see: 46 }, moth: { hp: 1500, r: 15, xp: 0, see: 999 } };
const shoot = (G, h, f, a, v, k, o = {}) => G.shots.push({ x: f.x + Math.cos(a) * (f.r + 3), y: f.y + Math.sin(a) * f.r, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 3.4, k, own: f, why: k, r: 5, ...o });
// 紙燈籠鬼：飄著，丟小火球。火球打得回去
export function lant(G, f, h) {
  const { DT, turn, ev } = h, p = G.p, [ux, uy, d] = h.aim(f, h.lure(G, f)), ok = p.st !== 'down', R = f.glow ? 20 : 70; f.fx = sgn(ux);
  if (f.st === 'idle') { f.n += DT; const a = Math.atan2(f.y - f.hy, f.x - f.hx), e = hyp(f.x - f.hx, f.y - f.hy), on = ok && d < 110 && e < R; const x = on ? (d < 54 ? -ux : d > 84 ? ux : -uy * .6) : e > 6 ? -Math.cos(a) : 0, y = on ? (d < 54 ? -uy : d > 84 ? uy : ux * .6) : e > 6 ? -Math.sin(a) : 0; h.move(G, f, x * 26 * DT, y * 26 * DT); if (ok && d < 132 && f.tm <= 0 && turn(G, f)) { f.st = 'aim'; f.tm = .8; } }
  else if (f.st === 'aim') { if (f.tm > .2) { f.ax = ux; f.ay = uy; } f.tele = { t: 'l', x: f.x, y: f.y, ux: f.ax, uy: f.ay, len: 50, w: 6, d: .8, a: 1 - f.tm / .8 }; if (f.tm <= 0) { f.tele = null; shoot(G, h, f, Math.atan2(f.ay, f.ax), 84, 'ember'); ev(G, 'ember', { x: f.x, y: f.y }); f.st = 'rest'; f.tm = .5; } }
  else if (f.tm <= 0) { f.st = 'idle'; f.tm = h.rr(1.3, 2); }
}
// 大郵戳：跳起來蓋下去。蓋完拔不起來，那時候打最痛
export function stamp(G, f, h) {
  const { DT, turn, hurt, ev } = h, p = G.p, [ux, uy, d] = h.aim(f, h.lure(G, f)), ok = p.st !== 'down', far = hyp(f.x - f.hx, f.y - f.hy) > 130, go = (x, y, s) => { f.walk = (f.walk || 0) + DT; if (Math.abs(x) > .2) f.fx = Math.sign(x); return h.move(G, f, x * s * DT, y * s * DT, 6); };
  if (f.st === 'idle') { const a = hyp(f.hx - f.x, f.hy - f.y); f.mv = a > 8; if (a > 8) go((f.hx - f.x) / a, (f.hy - f.y) / a, 36); if (ok && d < 92 && !far) { f.st = 'side'; f.tm = .6; } }
  else if (f.st === 'side') { f.mv = 1; if (!ok || d > 170 || far) { f.st = 'idle'; return; } if (d > 40) go(ux, uy, 44); if (f.tm <= 0 && d < 74 && turn(G, f)) { f.st = 'wind'; f.tm = .55; } }
  else if (f.st === 'wind') { f.fx = sgn(ux); if (f.tm <= 0) { f.st = 'air'; f.tm = .62; f.sx = f.x; f.sy = f.y; f.tx = f.x; f.ty = f.y; ev(G, 'jump', { x: f.x, y: f.y }); } }
  else if (f.st === 'air') { const k = 1 - f.tm / .62; if (k < .45) { const q = Math.min(1, 62 / (hyp(p.x - f.sx, p.y - f.sy) || 1)); f.tx = f.sx + (p.x - f.sx) * q; f.ty = f.sy + (p.y - f.sy) * q; } const x = f.x + (f.tx - f.x) * Math.min(1, DT / Math.max(.02, f.tm) * 1.2), y = f.y + (f.ty - f.y) * Math.min(1, DT / Math.max(.02, f.tm) * 1.2); if (!h.wall(G, x, y, 5)) { f.x = x; f.y = y; } f.z = Math.sin(Math.min(1, k) * 3.14) * 34; f.tele = { t: 'c', x: f.tx, y: f.ty, r: 19, d: .62, a: k }; if (f.tm <= 0) { f.z = 0; f.tele = null; f.st = 'stuck'; f.tm = 1.7; ev(G, 'stampdown', { x: f.x, y: f.y }); if (hyp(p.x - f.x, (p.y - f.y) * 1.25) < 19) hurt(G, 2, f.x, f.y, 'stamp'); } }
  else if (f.tm <= 0) { f.st = 'side'; f.tm = 1; }
}
// 紙鶴：攤在地上像一封信，有人靠近就自己折起來
export function crane(G, f, h) {
  const { DT, turn, hurt, ev } = h, p = G.p, Lu = h.lure(G, f), [ux, uy, d] = h.aim(f, Lu), ok = p.st !== 'down';
  if (f.st === 'hide') { f.z = 0; if (ok && d < 40) { f.st = 'fold'; f.tm = .55; f.seen = 1; ev(G, 'fold', { x: f.x, y: f.y }); } return; }
  if (f.st === 'fold') { if (f.tm <= 0) { f.st = 'up'; f.tm = .7; } return; }
  if (f.st === 'idle') { f.st = 'up'; f.tm = .4; }
  if (f.st === 'up') { f.z += (30 - f.z) * .12; const a = Math.atan2(f.y - Lu.y, f.x - Lu.x) - .024 * f.fx, x = Lu.x + Math.cos(a) * 58, y = Lu.y + Math.sin(a) * 47; f.x += clamp(x - f.x, -1.6, 1.6); f.y += clamp(y - f.y, -1.6, 1.6); if (d > 200 || !ok || hyp(f.x - f.hx, f.y - f.hy) > 230) { f.st = 'hide'; f.seen = 0; f.x = f.hx; f.y = f.hy; f.z = 0; return; } if (f.tm <= 0 && turn(G, f)) { f.st = 'aim'; f.tm = .56; f.len = 100; } }
  else if (f.st === 'aim') { if (f.tm > .2) { f.tx = ux; f.ty = uy; f.len = Math.min(128, d + 44); } f.fx = sgn(f.tx); f.tele = { t: 'l', x: f.x, y: f.y, ux: f.tx, uy: f.ty, len: f.len, w: 9, d: .56, a: 1 - f.tm / .56 }; if (f.tm <= 0) { f.st = 'dive'; f.tele = null; f.done = 0; f.go = 0; ev(G, 'dash', { x: f.x, y: f.y }); } }
  else if (f.st === 'dive') { const s = 262 * DT; f.go += s; f.x += f.tx * s; f.y += f.ty * s; f.z = 30 * Math.max(0, 1 - f.go / (f.len - 43)); if (!f.done && f.z < 16 && hyp(p.x - f.x, p.y - f.y) < 10) f.done = hurt(G, 2, f.x - f.tx * 9, f.y - f.ty * 9, 'crane') ? 1 : 0; if (f.go >= f.len) { f.st = 'rest'; f.tm = 1.25; f.z = 0; if (h.wall(G, f.x, f.y, 3)) { f.st = 'up'; f.tm = 1; f.z = 20; } } }
  else if (f.tm <= 0) { f.st = 'up'; f.tm = h.rr(.6, 1.2); ev(G, 'flap', { x: f.x, y: f.y }); }
}
// ---------- 大飛蛾 ----------
const PLAN = { 1: ['dust', 'dive', 'letters', 'dive'], 2: ['perch', 'letters', 'dive', 'dust', 'perch', 'dive'], 3: ['dark', 'dive', 'letters', 'dive', 'dust', 'letters'] }, posts = G => G.sig.filter(s => s.g === 9);
export function startMoth(G, h, re) { const S = G.S, b = h.foe('moth', A.cx, A.cy); if (!S.flag.met3) S.tired = 0; b.hp = b.max * (1 - Math.min(.42, (S.tired || 0) * .07)); b.re = re; b.st = 'intro'; b.tm = G.fast ? 1 : 2.4; b.ph = 1; b.i = 0; b.fx = -1; b.z = 6; for (const s of posts(G)) Object.assign(s, { open: 1, t: 0, broken: 0 }); G.foes = G.foes.filter(f => f.x < A.x0 - 20); G.foes.push(b); G.boss = b; S.flag.met3 = 1; h.regrid(G); h.ev(G, 'boss'); return b; }
// 牠停在燈上的時候，把燈關掉就會摔下來
function fall(G, b, h, s) { b.tele = null; b.rain = null; b.g = 0; b.sk = 0; b.shake = 0; b.sx = b.x; b.sy = b.y; b.sz = b.z; b.tx = b.x + sgn(A.cx - b.x) * 20; b.ty = clamp(b.y + 16, A.y0 + 14, A.y1 - 8); b.st = 'fall'; b.tm = b.D = .42; if (b.dark && s) s.broken = 1; h.ev(G, 'mothfall', { x: b.x, y: b.y }); }
export function moth(G, b, h) {
  const { DT, hurt, ev } = h, p = G.p, Lu = h.lure(G, b); b.flash -= DT; b.tm -= DT; h.guard(G, b); const [ux, uy, d] = h.aim(b, Lu), ph = b.hp > b.max * .68 ? 1 : b.hp > b.max * .34 ? 2 : 3, q = ph === 3 ? .86 : 1, set = (s, t) => { b.st = s; b.tm = t; b.D = t; }, face = () => { if (Math.abs(ux) > .15) b.fx = Math.sign(ux); }, keep = () => { b.x = clamp(b.x, A.x0 + 14, A.x1 - 14); b.y = clamp(b.y, A.y0 + 12, A.y1 - 6); };
  if (b.st === 'fall') { const k = 1 - Math.max(0, b.tm) / .42; b.x = b.sx + (b.tx - b.sx) * k; b.y = b.sy + (b.ty - b.sy) * k; b.z = b.sz * (1 - k * k); if (b.tm <= 0) { b.z = 0; ev(G, 'bonk', { x: b.x, y: b.y, big: 1 }); set('dizzy', 2.6); } return; }
  if (ph > b.ph) { b.ph = ph; b.i = 0; b.tele = null; b.rain = null; b.on = -1; keep(); b.z = 6; set('angry', 1.1); ev(G, 'phase3', { ph, x: b.x, y: b.y }); return; }
  if (p.st === 'down') { b.tele = null; b.rain = null; if (b.st !== 'idle') set('idle', 9); keep(); b.z = 6; return; }
  const next = () => { b.tele = null; b.c = 0; b.on = -1; b.z = 6; set('walk', ph === 1 ? 1 : ph === 2 ? .8 : .6); }, lamp = near => posts(G).filter(s => s.open && !s.broken).sort((a, c) => (hyp(c.x - p.x, c.y - p.y) - hyp(a.x - p.x, a.y - p.y)) * (near ? -1 : 1))[0], perch = s => { b.on = s.i; b.sx = b.x; b.sy = b.y; b.sz = b.z; b.g = 0; b.sk = 0; set('fly', .75); ev(G, 'bigjump', { x: b.x, y: b.y }); };
  switch (b.st) {
    case 'intro': case 'angry': case 'idle': b.z = 6; if (b.tm <= 0) next(); break;
    case 'walk': { face(); b.z += (6 - b.z) * .1; if (d > 50) { b.x += ux * 44 * DT; b.y += uy * 44 * DT; } keep(); if (b.tm > 0) break; const o = b.dark && lamp(1); if (o) { perch(o); break; } const L = PLAN[ph]; let k = L[b.i++ % L.length]; b.c = 0; if (k === 'dark' && b.dark) k = 'dive'; if (k === 'perch' && !lamp()) k = 'dive'; if (k === 'perch') perch(lamp()); else if (k === 'dust') set('uw', .78 * q); else if (k === 'dive') set('vw', .8 * q); else if (k === 'letters') set('ww', .6); else set('kw', 1.1); break; }
    // 拍翅膀：一整片鱗粉往前掃，把人推開
    case 'uw': face(); if (b.tm > .24) b.ang = Math.atan2(uy, ux); b.tele = { t: 'a', x: b.x, y: b.y, r: 74, ang: b.ang, w: .92, d: b.D, a: 1 - b.tm / b.D }; if (b.tm <= 0) { b.tele = null; ev(G, 'dust', { x: b.x, y: b.y, a: b.ang }); let w = Math.abs(Math.atan2(p.y - b.y, p.x - b.x) - b.ang) % TAU; if (w > Math.PI) w = TAU - w; const e = hyp(p.x - b.x, p.y - b.y); if (e < 74 && (w < .92 || e < 12) && hurt(G, 2, b.x, b.y, 'dust')) { p.kx *= 1.7; p.ky *= 1.7; } b.c++; if (ph > 1 && b.c < 2) set('uw', .5); else set('tired', .95); } break;
    // 直直撲過來：撞到燈柱會暈
    case 'vw': face(); b.z += (12 - b.z) * .15; if (b.tm > .26) { b.tx = ux; b.ty = uy; } b.tele = { t: 'l', x: b.x, y: b.y, ux: b.tx, uy: b.ty, len: 250, w: 17, d: b.D, a: 1 - b.tm / b.D }; if (b.tm <= 0) { b.tele = null; b.done = 0; b.go = 0; set('dive', 1.2); ev(G, 'mothdive', { x: b.x, y: b.y }); } break;
    case 'dive': { b.z += (4 - b.z) * .3; b.fx = sgn(b.tx); const v = 285 * DT; b.x += b.tx * v; b.y += b.ty * v; b.go += v; if (!b.done && hyp(p.x - b.x, (p.y - b.y) * 1.1) < 19) b.done = hurt(G, 3, b.x - b.tx * 12, b.y - b.ty * 12, 'dive') ? 1 : 0; const s = posts(G).find(s => hyp(s.x - b.x, (s.y - b.y) * 1.1) < 17 && b.go > 16); if (s) { s.sh = .7; b.x = s.x - b.tx * 16; b.y = s.y - b.ty * 14; b.z = 0; b.g = 0; ev(G, 'bonk', { x: s.x, y: s.y, big: 1, post: 1 }); set('dizzy', 2.7); break; } const x = b.x, y = b.y; keep(); if (x !== b.x || y !== b.y || b.go > 250) { b.c++; ev(G, 'land', { x: b.x, y: b.y }); if (b.c < (ph === 3 ? 3 : ph === 2 ? 2 : 1)) set('vw', .5); else set('tired', 1.05); } break; }
    case 'ww': face(); if (b.tm <= 0) { set('letters', ph === 3 ? 1.5 : .9); b.sh = 0; b.back = 0; } break;
    case 'letters': face(); b.sh -= DT; if (b.sh <= 0) { b.sh = .7; const a = Math.atan2(uy, ux); for (const o of ph === 1 ? [-.34, 0, .34] : [-.56, -.19, .19, .56]) shoot(G, h, b, a + o, 88, 'letter'); ev(G, 'flap', { x: b.x, y: b.y }); ev(G, 'letters', { x: b.x, y: b.y }); } if (b.tm <= 0) set('tired', .5); break;
    // 飛到燈上，往下撒信
    case 'fly': { const s = G.sig[b.on], k = 1 - Math.max(0, b.tm) / .75, e = k * k * (3 - 2 * k); b.x = b.sx + (s.x - b.sx) * e; b.y = b.sy + (s.y + 2 - b.sy) * e; b.z = b.sz + (37 - b.sz) * e + Math.sin(k * 3.14) * 16; b.fx = sgn(s.x - b.sx); if (!s.open) return fall(G, b, h, s); if (b.tm <= 0) { b.z = 37; b.sh = .5; b.rain = []; set('perch', 6); ev(G, 'perch', { x: b.x, y: b.y }); } break; }
    case 'perch': { const s = G.sig[b.on]; face(); if (!s.open || b.shake) { if (s.open) toggle(G, h, s); return fall(G, b, h, s); } b.sh -= DT; if (b.sh <= 0 && b.tm > .8) { b.sh = ph === 3 ? .34 : .46; const on = h.rnd() < .55; b.rain.push({ x: on ? p.x + h.rr(-8, 8) : h.rr(A.x0 + 12, A.x1 - 12), y: on ? p.y + h.rr(-6, 6) : h.rr(A.y0 + 10, A.y1 - 8), tm: 1, T: 1, k: 'letter' }); } if (b.tm <= 0) { if (b.dark) toggle(G, h, s, 1e9); keep(); b.rain = null; b.c = 0; b.z = 12; set('vw', .7); } break; }
    // 全部弄熄，只剩你手上的光
    case 'kw': b.z += (16 - b.z) * .08; if (b.tm <= 0) { b.dark = 1; for (const s of posts(G)) if (!s.broken) { s.open = 0; s.t = 1e9; s.sh = .5; } ev(G, 'dark', { x: b.x, y: b.y }); next(); } break;
    case 'stuck': case 'dizzy': case 'tired': b.z += ((b.st === 'tired' ? 3 : 0) - b.z) * .2; if (b.tm <= 0) next(); break;
  }
  if (b.rain) { for (const r of b.rain) { r.tm -= DT; if (r.tm <= 0) { ev(G, 'letterland', { x: r.x, y: r.y }); if (hyp(p.x - r.x, p.y - r.y) < 12) hurt(G, 1, r.x, r.y, 'rain'); } } b.rain = b.rain.filter(r => r.tm > 0); }
}
