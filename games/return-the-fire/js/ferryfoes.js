// 渡口的敵人和頭目。規則檔把共用的小工具（h）傳進來
import * as M from './map.js'; import { ARENA2 as A } from './ferrymap.js';
const hypot = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sgn = v => Math.sign(v) || 1;
export const KIND2 = { crab: { hp: 78, r: 9, xp: 10, see: 78 }, frog: { hp: 40, r: 6, xp: 8, see: 128 }, jelly: { hp: 52, r: 7, xp: 9, see: 96 }, toad: { hp: 1040, r: 19, xp: 0, see: 999 } };
export function bubble(G, h, f, ax, ay, v, o = {}) { G.bubs.push({ x: f.x + ax * (f.r + 4), y: f.y + ay * (f.r + 2), vx: ax * v, vy: ay * v, r: 7, t: o.t || 4.2, own: f, n: 1, back: 0 }); h.ev(G, 'bub', { x: f.x, y: f.y }); }
// 夾到綁木頭的繩子就會斷
function snip(G, x, y, ev) { G.jam.rope.forEach((r, i) => { if (!r.cut && hypot(r.x - x, (r.y - y) * 1.1) < 29) { r.cut = 1; (G.S.cuts ||= [0, 0, 0])[i] = 1; G.jam.hp--; G.jam.sh = .6; ev(G, 'snip', { x: r.x, y: r.y, left: G.jam.hp }); } }); }
// 螃蟹：硬殼打不太痛，繞著你走。夾下來以後鉗子會卡住，那時候才軟
export function crab(G, f, h) {
  const { DT, turn, hurt, move, ev } = h, p = G.p, Lu = h.lure(G, f), [ux, uy, d] = h.aim(f, Lu), ok = Lu !== p || p.st !== 'down' && !p.deep, far = hypot(f.x - f.hx, f.y - f.hy) > 150, go = (x, y, s) => { f.walk = (f.walk || 0) + DT; return move(G, f, x * s * DT, y * s * DT, 6); };
  if (f.g === 'jam' && G.jam) { const r = G.jam.rope.filter(r => !r.cut).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0]; if (r) { f.hx = r.x - 15; f.hy = r.y + 5; } } // 老是窩在繩子旁邊
  if (f.st === 'goto') { const r = f.pick, a = hypot(r.x - 13 - f.x, r.y + 3 - f.y); if (a > 4 && f.tm > 0) go((r.x - 13 - f.x) / a, (r.y + 3 - f.y) / a, 84); else if (a > 12) { f.st = 'idle'; } else { f.st = 'pick'; f.tm = 1.3; f.tx = r.x; f.pn = 0; } return; }
  if (f.st === 'pick') { if (Math.floor((1.3 - f.tm) / .3) > f.pn) { f.pn++; f.pick.sh = .5; f.pick.fray = 1; ev(G, 'nip', { x: f.pick.x, y: f.pick.y }); } if (f.tm <= 0) { f.st = 'side'; f.tm = .6; } return; }
  if (f.st === 'idle') { const a = hypot(f.hx - f.x, f.hy - f.y); if (a > 8) go((f.hx - f.x) / a, (f.hy - f.y) / a, 38); if (ok && d < 78 && !far) { f.st = 'side'; f.tm = .8; f.c = h.rnd() < .5 ? 1 : -1; } }
  else if (f.st === 'side') { if (!ok || d > 150 || far) { f.st = 'idle'; return; } const k = d > 44 ? .9 : d < 30 ? -.7 : 0; if (go(-uy * f.c + ux * k, ux * f.c + uy * k, 46)) f.c *= -1; if (f.tm <= 0 && d < 62 && turn(G, f)) { f.st = 'wind'; f.tm = .66; } }
  else if (f.st === 'wind') { if (f.tm > .26) { const q = Math.min(d, 46); f.tx = f.x + ux * q; f.ty = f.y + uy * q; } f.tele = { t: 'c', x: f.tx, y: f.ty, r: 17, d: .66, a: 1 - f.tm / .66 }; if (f.tm <= 0) { f.tele = null; const e = hypot(f.tx - f.x, f.ty - f.y); if (e > 16) move(G, f, (f.tx - f.x) * (1 - 16 / e), (f.ty - f.y) * (1 - 16 / e), 6); ev(G, 'peck', { x: f.tx, y: f.ty }); if (G.jam && !G.S.flag.jam) snip(G, f.tx, f.ty, ev); if (hypot(p.x - f.tx, (p.y - f.ty) * 1.25) < 17) hurt(G, 2, f.x, f.y, 'crab'); f.st = 'stuck'; f.tm = 1.7; } }
  else if (f.tm <= 0) { f.st = 'side'; f.tm = 1.1; f.c *= -1; }
}
// 小蛙：鼓起來就要吐泡泡。泡泡打得回去
export function frog(G, f, h) {
  const { DT, turn, ev } = h, p = G.p, [ux, uy, d] = h.aim(f, h.lure(G, f)), ok = p.st !== 'down' && !p.deep;
  if (f.st === 'idle') { f.fx = sgn(ux); if (ok && d < 36 && f.tm <= 0) { let b = null, v = -1; for (let i = 0; i < 8; i++) { const a = i * .785, x = f.x + Math.cos(a) * 46, y = f.y + Math.sin(a) * 40, e = hypot(x - p.x, y - p.y) - hypot(x - f.hx, y - f.hy) * .5; if (!h.wall(G, x, y, 5) && !M.current(x, y) && e > v) { v = e; b = [x, y]; } } if (b) { f.st = 'air'; f.tm = .42; f.sx = f.x; f.sy = f.y; [f.tx, f.ty] = b; ev(G, 'jump', { x: f.x, y: f.y }); return; } } if (ok && d < 128 && f.tm <= 0 && turn(G, f)) { f.st = 'aim'; f.tm = .75; } }
  else if (f.st === 'aim') { f.fx = sgn(ux); if (f.tm > .2) { f.ax = ux; f.ay = uy; } f.tele = { t: 'l', x: f.x, y: f.y, ux: f.ax, uy: f.ay, len: 54, w: 6, d: .75, a: 1 - f.tm / .75 }; if (f.tm <= 0) { f.tele = null; bubble(G, h, f, f.ax, f.ay, 66); f.st = 'rest'; f.tm = .4; } }
  else if (f.st === 'air') { const k = 1 - f.tm / .42; f.x = f.sx + (f.tx - f.sx) * k; f.y = f.sy + (f.ty - f.sy) * k; f.z = Math.sin(Math.min(1, k) * 3.14) * 16; if (f.tm <= 0) { f.z = 0; f.x = f.tx; f.y = f.ty; f.st = 'idle'; f.tm = 1.3; ev(G, 'land', { x: f.x, y: f.y }); } }
  else if (f.tm <= 0) { f.st = 'idle'; f.tm = h.rr(1.1, 1.7); }
}
// 燈水母：慢慢飄過來，亮起來就電一圈。電完會暗一下
export function jelly(G, f, h) {
  const { DT, turn, hurt, ev } = h, p = G.p, [ux, uy, d] = h.aim(f, h.lure(G, f)), ok = p.st !== 'down' && !p.deep, s = f.st; if (s === 'idle') { f.n += DT; const a = hypot(f.hx - f.x, f.hy - f.y), on = ok && d < 110 && a < 150; const x = on ? ux : a > 6 ? (f.hx - f.x) / a : 0, y = on ? uy : a > 6 ? (f.hy - f.y) / a : 0; if (d > 15) { f.x += x * 24 * DT; f.y += y * 24 * DT; } if (on && d < 46 && f.tm <= 0 && turn(G, f)) { f.st = 'charge'; f.tm = .85; } }
  else if (s === 'charge') { f.tele = { t: 'c', x: f.x, y: f.y, r: 34, d: .85, a: 1 - f.tm / .85 }; if (f.tm <= 0) { f.tele = null; ev(G, 'zap', { x: f.x, y: f.y }); if (hypot(p.x - f.x, (p.y - f.y) * 1.25) < 34) hurt(G, 2, f.x, f.y, 'jelly'); f.st = 'rest'; f.tm = 1.5; } }
  else if (f.tm <= 0) { f.st = 'idle'; f.tm = .8; }
}
// ---------- 大蟾蜍 ----------
const PLAN = { 1: ['hop', 'tongue', 'bub', 'hop', 'tongue'], 2: ['dive', 'bub', 'hop', 'inhale', 'tide', 'tongue', 'dive', 'hop'], 3: ['dive', 'belly', 'bub', 'inhale', 'dive', 'tide', 'hop', 'tongue'] };
export function startToad(G, h, re) { const S = G.S, b = h.foe('toad', A.cx, A.cy); if (!S.flag.met2) S.tired = 0; b.hp = b.max * (1 - Math.min(.42, (S.tired || 0) * .07)); b.re = re; b.st = 'intro'; b.tm = G.fast ? 1 : 2.4; b.ph = 1; b.i = 0; b.fx = -1; G.foes.push(b); G.boss = b; S.flag.pier = 0; S.flag.met2 = 1; h.regrid(G); h.ev(G, 'boss'); return b; }
export function toad(G, b, h) {
  const { DT, hurt, ev } = h, p = G.p, Lu = h.lure(G, b); b.flash -= DT; b.tm -= DT; h.guard(G, b); const [ux, uy, d] = h.aim(b, Lu), ph = b.hp > b.max * .66 ? 1 : b.hp > b.max * .33 ? 2 : 3, q = ph === 3 ? .86 : 1, set = (s, t) => { b.st = s; b.tm = t; b.D = t; }, face = () => { if (Math.abs(ux) > .15) b.fx = Math.sign(ux); };
  if (ph > b.ph) { b.ph = ph; b.i = 0; b.tele = null; b.under = b.again = 0; b.x = clamp(b.x, A.x0 + 18, A.x1 - 18); b.z = 0; set('angry', 1.1); ev(G, 'phase2', { ph, x: b.x, y: b.y }); return; }
  if (p.st === 'down') { b.tele = null; G.tide = null; if (b.st !== 'idle') set('idle', 9); b.under = b.again = 0; b.x = clamp(b.x, A.x0 + 18, A.x1 - 18); b.z = 0; return; }
  const next = () => { b.tele = null; b.c = 0; set('walk', ph === 1 ? 1 : ph === 2 ? .8 : .62); };
  if (G.tide) { const t = G.tide; t.t -= DT; if (t.w > 0) t.w -= DT; else { t.l -= DT; if (t.l <= 0 && t.t > 1) { t.l = 1.25; const y = h.rr(A.y0 + 14, A.y1 - 14); G.logs.push({ x: t.vx > 0 ? A.x0 - 14 : A.x1 + 14, y: h.rnd() < .5 ? clamp(p.y, A.y0 + 10, A.y1 - 10) : y, vx: Math.sign(t.vx) * 84, vy: 0, t: 5.4, r: 8 }); } } if (t.t <= 0) G.tide = null; }
  switch (b.st) {
    case 'intro': case 'angry': case 'idle': if (b.tm <= 0) next(); break;
    case 'walk': face(); if (b.tm <= 0) { const L = PLAN[ph]; b.i = b.i || 0; const k = L[b.i++ % L.length]; b.c = 0; if (k === 'hop') set('hw', .6 * q); else if (k === 'tongue') set('tw', .8 * q); else if (k === 'bub') set('bw', .75); else if (k === 'tide') set('dw', .9); else if (k === 'inhale') set('iw', .7); else if (k === 'dive') set('pw', .6); else set('gw', 1); } break;
    case 'tw': face(); if (b.tm > .3) { b.tx = ux; b.ty = uy; } b.tele = { t: 'l', x: b.x, y: b.y - 4, ux: b.tx, uy: b.ty, len: 158, w: 12, d: b.D, a: 1 - b.tm / b.D }; if (b.tm <= 0) { b.tele = null; b.len = 0; b.got = 0; set('tongue', .2); ev(G, 'tongue', { x: b.x, y: b.y }); } break;
    case 'tongue': { b.len = 158 * (1 - Math.max(0, b.tm) / .2); const k = (p.x - b.x) * b.tx + (p.y - b.y + 4) * b.ty, o = Math.abs((p.x - b.x) * b.ty - (p.y - b.y + 4) * b.tx); if (!b.got && k > 6 && k < b.len + 5 && o < 12 && hurt(G, 2, b.x, b.y, 'tongue')) { b.got = 1; p.kx = -b.tx * 290; p.ky = -b.ty * 290; } if (b.tm <= 0) { b.c++; if (ph === 3 && b.c < 2) set('tw', .5); else set(b.got ? 'tired' : 'stuck', b.got ? .8 : 1.8); } break; }
    case 'stuck': case 'dizzy': case 'tired': if (b.tm <= 0) next(); break;
    // 翻下水，繞著棧橋游。看冒泡泡的地方：牠會從那裡撲上來，撲完下巴卡在木板上
    case 'pw': b.fx = b.again ? b.sd : b.x < A.cx ? -1 : 1; if (b.tm <= 0) { b.sx = b.x; b.sy = b.y; b.sd = b.again ? b.sd : b.fx; b.g = 0; b.sk = 0; set('plunge', .5); ev(G, 'bigjump', { x: b.x, y: b.y }); } break;
    case 'plunge': { const k = 1 - Math.max(0, b.tm) / .5; b.x = b.sx + ((b.sd > 0 ? A.x1 + 24 : A.x0 - 24) - b.sx) * k; b.z = 15 + Math.sin(k * Math.PI) * 40; if (b.tm <= 0) { b.under = 1; b.z = 60; b.c = b.again ? 1 : 0; set('swim', b.again ? .7 : h.rr(1.3, 1.9)); ev(G, 'splash', { x: b.x, y: b.y, big: 1 }); } break; }
    case 'swim': { const X = b.sd > 0 ? A.x1 + 20 : A.x0 - 20, v = Math.abs(X - b.x) > 30 ? 190 : 76; b.x += clamp(X - b.x, -v * DT, v * DT); b.y += clamp(clamp(Lu.y, A.y0 + 16, A.y1 - 14) - b.y, -78 * DT, 78 * DT); b.bb = (b.bb || 0) - DT; if (b.bb <= 0) { b.bb = .12; ev(G, 'bubbles', { x: b.x, y: b.y, in: Math.abs(X - b.x) > 30 }); } if (b.tm <= 0 && Math.abs(X - b.x) < 3) { b.fx = -b.sd; set('lw', b.c ? .62 : .8); ev(G, 'rumble', { x: b.x, y: b.y }); } break; }
    case 'lw': b.tele = { t: 'l', x: b.sd > 0 ? A.x1 : A.x0, y: b.y, ux: -b.sd, uy: 0, len: 132, w: 19, d: b.D, a: 1 - b.tm / b.D }; if (b.tm <= 0) { b.tele = null; b.under = 0; b.sx = b.x; b.got = 0; set('leap', .3); ev(G, 'splash', { x: b.x, y: b.y, big: 1 }); ev(G, 'bigjump', { x: b.x, y: b.y }); } break;
    case 'leap': { const k = 1 - Math.max(0, b.tm) / .3; b.x = b.sx - b.sd * 138 * k; b.z = Math.sin(k * Math.PI) * 16; if (!b.got && Math.abs(p.x - b.x) < 24 && Math.abs(p.y - b.y) < 19) b.got = hurt(G, 3, b.x + b.sd * 20, b.y, 'hop') ? 1 : 0; if (b.tm <= 0) { b.z = 0; ev(G, 'slam', { x: b.x, y: b.y }); b.c++; if (ph === 3 && b.c < 2) { b.sd *= -1; const c = b.c; set('pw', .5); b.c = c; b.again = 1; } else { b.again = 0; set('stuck', 2); } } break; }
    case 'hw': face(); if (b.tm <= 0) { set('air', .74); ev(G, 'bigjump', { x: b.x, y: b.y }); } break;
    case 'air': { const k = 1 - b.tm / .74; if (k < .5) { b.tx = clamp(Lu.x, A.x0 + 18, A.x1 - 18); b.ty = clamp(Lu.y, A.y0 + 12, A.y1 - 8); } const e = Math.min(1, DT / Math.max(.02, b.tm) * 1.2); b.x += (b.tx - b.x) * e; b.y += (b.ty - b.y) * e; b.z = Math.sin(Math.min(1, k) * Math.PI) * 62; b.tele = { t: 'c', x: b.tx, y: b.ty, r: 34, d: .74, a: k }; if (b.tm <= 0) { b.z = 0; b.tele = null; b.x = b.tx; b.y = b.ty; ev(G, 'slam', { x: b.x, y: b.y }); if (hypot(p.x - b.x, (p.y - b.y) * 1.25) < 34) hurt(G, 4, b.x, b.y, 'hop'); else G.rings.push({ x: b.x, y: b.y, r: 16, v: 92, max: ph === 1 ? 74 : 104, dmg: 1, why: 'ripple' }); b.c++; if (ph > 1 && b.c < 2) set('hw', .42); else set('tired', 1); } break; }
    case 'bw': face(); if (b.tm <= 0) { set('bub', ph === 3 ? 2 : 1.5); b.sh = 0; b.back = 0; } break;
    case 'bub': face(); b.sh -= DT; if (b.sh <= 0 && b.tm > .2) { b.sh = .46; const a = Math.atan2(uy, ux) + h.rr(-.35, .35); bubble(G, h, b, Math.cos(a), Math.sin(a), 64, { t: 5 }); } if (b.tm <= 0) set('tired', .5); break;
    case 'dw': if (b.tm <= 0) { const s = b.x > A.cx ? -1 : 1; G.tide = { vx: 40 * s, vy: 0, t: ph === 3 ? 7.5 : 6.5, w: .7, l: .2 }; ev(G, 'tide', { x: b.x, y: b.y }); next(); } break;
    case 'iw': face(); if (b.tm <= 0) { b.g = 0; b.sk = 0; b.sh = 0; set('inhale', 3); ev(G, 'inhale', { x: b.x, y: b.y }); } break;
    case 'inhale': { const my = b.y + 6, k = p.sink > 0 ? 0 : p.st === 'dodge' ? .3 : 1, dx = b.x + b.fx * 10 - p.x, dy = my - p.y, e = hypot(dx, dy) || 1; if (k) h.move(G, p, dx / e * 58 * k * DT, dy / e * 58 * k * DT); for (const o of [...G.bubs, ...G.logs]) { const a = b.x - o.x, c = b.y - o.y, z = hypot(a, c) || 1; if (o.own && !o.back) o.t = Math.max(o.t, .5); o.x += a / z * 30 * DT; o.y += c / z * 30 * DT; }
      if (G.sun) { const s = G.sun, a = b.x + b.fx * 10 - s.x, c = my - s.y, z = hypot(a, c) || 1; s.x += a / z * 80 * DT; s.y += c / z * 80 * DT; if (z < 14) { G.sun = null; ev(G, 'gulp', { x: b.x, y: b.y }); h.damage(G, b, h.atkOf(G.S.lv) * 3, b.x, b.y, true, 'pong'); if (!b.dead) { b.g = 0; h.breakGuard(G, b, 2.8); } break; } }
      if (e < 17 && p.st !== 'dodge' && p.inv <= 0) { if (p.sink > 0) { h.breakGuard(G, b, 2.2); break; } if (hurt(G, 3, b.x, b.y, 'swallow')) { p.kx *= 2; p.ky *= 2; set('tired', .7); break; } } if (b.tm <= 0) set('tired', .9); break; }
    case 'gw': if (b.tm <= 0) { set('belly', 2.1); b.sh = 0; } break;
    case 'belly': b.sh -= DT; if (b.sh <= 0 && b.tm > .5) { b.sh = .78; G.rings.push({ x: b.x, y: b.y, r: 18, v: 104, max: 230, dmg: 1, why: 'belly' }); ev(G, 'croak', { x: b.x, y: b.y }); } if (b.tm <= 0) set('dizzy', 1.8); break;
  }
}
// ---------- 泡泡、木頭、水流：每一步 ----------
export function water(G, h) {
  const { DT, hurt, ev } = h, p = G.p;
  for (const f of M.FLOWS2) if (f.log && hypot((f.r[0] + f.r[2]) / 2 - p.x, (f.r[1] + f.r[3]) / 2 - p.y) < 190 && !(G.S.home.toad)) { f.n = (f.n || 0) - DT; if (f.n <= 0) { f.n = f.log; G.logs.push({ x: f.r[2] + 10, y: h.rr(f.r[1] + 26, f.r[3] - 26), vx: -64, vy: 0, t: (f.r[2] - f.r[0] + 10) / 64, r: 8 }); } }
  for (const b of G.bubs) { b.t -= DT; if (b.t <= 0) { b.dead = 1; ev(G, 'bubpop', { x: b.x, y: b.y }); continue; }
    if (b.back) { const o = b.own; if (o.dead) { b.dead = 1; continue; } const d = hypot(o.x - b.x, o.y - o.r * .6 - b.y) || 1; b.vx = (o.x - b.x) / d * 210; b.vy = (o.y - o.r * .6 - b.y) / d * 210; if (d < o.r + 5) { b.dead = 1; ev(G, 'bubpop', { x: b.x, y: b.y, big: 1 }); if (o.k === 'toad') { if (o.st === 'inhale') o.back = 2; h.returned(G, o, b.x, b.y, 2); continue; } h.damage(G, o, h.atkOf(G.S.lv) * 3, b.x, b.y, false, 'pong'); if (o.dead) continue; { o.tele = null; o.st = 'stun'; o.tm = 1.4; } } }
    else { const c = G.tide && G.tide.w <= 0 ? G.tide : M.current(b.x, b.y); if (c) { b.x += c.vx * .6 * DT; b.y += c.vy * .6 * DT; } if (!p.deep && hypot(b.x - p.x, b.y - p.y + 3) < b.r + 4 && hurt(G, 1, b.x - b.vx, b.y - b.vy, 'bub')) { b.dead = 1; ev(G, 'bubpop', { x: b.x, y: b.y }); } }
    b.x += b.vx * DT; b.y += b.vy * DT; }
  for (const l of G.logs) { const B = G.boss; if (l.back) { l.t -= DT; if (B && !B.dead) { const d = hypot(B.x - l.x, B.y - l.y) || 1; l.vx = (B.x - l.x) / d * 190; l.vy = (B.y - l.y) / d * 190; if (d < 24 && B.z < 12) { l.t = 0; ev(G, 'bonk', { x: l.x, y: l.y, big: 1 }); h.returned(G, B, l.x, l.y, 2.5, 2); } } else for (const f of G.foes) if (!f.dead && f.z < 12 && hypot(f.x - l.x, f.y - l.y) < f.r + 11 && !(l.hit ||= []).includes(f)) { l.hit.push(f); h.damage(G, f, h.atkOf(G.S.lv) * 2.5, l.x - l.vx, l.y, true, 'pong'); } l.x += l.vx * DT; l.y += l.vy * DT; continue; } l.t -= DT; l.x += l.vx * DT; l.y += l.vy * DT; if (Math.abs(l.x - p.x) < 9 && Math.abs(l.y - p.y) < 15 && !p.deep && !(p.sink > 0)) hurt(G, 1, l.x - l.vx, l.y, 'log'); }
  G.bubs = G.bubs.filter(b => !b.dead); G.logs = G.logs.filter(l => l.t > 0);
}
