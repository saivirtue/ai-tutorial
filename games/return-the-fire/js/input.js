// 單手操作：拇指放哪裡都能拖著走，快速一撥是閃開，放開就會打旁邊的敵人。電腦用鍵盤。
import { noIn } from './rules.js';
export const inp = { ...noIn(), stick: null, tap: 0, key: 0, n: { flick: 0, tap: 0, key: 0 } }; const K = new Set(), R = 26, P = new Map(); let lead = null, cool = 0;
const vib = n => { try { navigator.vibrate?.(n); } catch { /* 有的瀏覽器不給 */ } };
export function init(el) {
  const at = e => e.timeStamp > 0 && Math.abs(performance.now() - e.timeStamp) < 2000 ? e.timeStamp : performance.now(); // 手指真的動的時間。畫面頓一下的時候，才不會把很快的一撥算成慢的
  const dodge = (dx, dy, t) => { const d = Math.hypot(dx, dy) || 1; inp.dodge = 1; inp.dx = dx / d; inp.dy = dy / d; inp.n.flick++; cool = t + 320; vib(8); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* 模擬的觸控沒有編號 */ } const q = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: at(e), far: 0, h: [[at(e), e.clientX, e.clientY]] }; P.set(e.pointerId, q); if (lead === null) { lead = e.pointerId; inp.stick = q; } });
  const mv = e => { const q = P.get(e.pointerId); if (!q) return; const t = at(e); q.x = e.clientX; q.y = e.clientY; q.h.push([t, q.x, q.y]); while (q.h.length > 2 && t - q.h[0][0] > 85) q.h.shift(); const [t0, a, b] = q.h[0], dx = q.x - a, dy = q.y - b, d = Math.hypot(dx, dy); q.far = Math.max(q.far, Math.hypot(q.x - q.x0, q.y - q.y0));
    if (t > cool && d > 34 && d / Math.max(24, t - t0) > .62) { dodge(dx, dy, t); q.h = [[t, q.x, q.y]]; }
    const ox = q.x - q.x0, oy = q.y - q.y0; if (d > 8 && Math.hypot(ox, oy) > 5 && ox * dx + oy * dy < -.25 * d * Math.hypot(ox, oy)) { q.x0 = q.x - dx / d * 15; q.y0 = q.y - dy / d * 15; } // 拇指一回頭，人就跟著回頭，不用推回中心
    const sx = q.x - q.x0, sy = q.y - q.y0, s = Math.hypot(sx, sy); if (s > R) { q.x0 = q.x - sx / s * R; q.y0 = q.y - sy / s * R; } };
  el.addEventListener('pointermove', mv);
  const up = e => { const q = P.get(e.pointerId); if (!q) return; P.delete(e.pointerId); const t = at(e), [t0, a, b] = q.h[0], fd = Math.hypot(q.x - a, q.y - b); if (t > cool && t - t0 < 130 && fd > 24 && fd / Math.max(24, t - t0) > .42) dodge(q.x - a, q.y - b, t); else if (q.far < 12 && t - q.t < 260) { inp.n.tap++; inp.swing = 1; inp.tap = 1; } if (lead === e.pointerId) { lead = null; inp.stick = null; for (const [k, v] of P) { lead = k; inp.stick = v; v.x0 = v.x; v.y0 = v.y; break; } } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
  const M = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  addEventListener('keydown', e => { if (e.target.tagName === 'TEXTAREA') return; const k = M[e.code]; if (k) { K.add(k); inp.key = 1; e.preventDefault(); } if (e.repeat) return; if (e.code === 'Space') { e.preventDefault(); inp.dodge = 1; inp.dx = inp.dy = 0; inp.tap = 1; inp.key = 1; inp.n.key++; } if (e.code === 'KeyJ') inp.cry = 1; if (e.code === 'KeyK') inp.swing = 1; if (e.code === 'KeyQ') inp.eat = 1; if (e.code === 'KeyE' || e.code === 'Enter') { inp.act = 1; inp.tap = 1; } });
  addEventListener('keyup', e => { const k = M[e.code]; if (k) K.delete(k); }); addEventListener('blur', () => { K.clear(); drop(); });
}
export const drop = () => { P.clear(); lead = null; inp.stick = null; K.clear(); };
export function read() { if (inp.bot) return Object.assign(inp, inp.bot()); let x = (K.has('r') ? 1 : 0) - (K.has('l') ? 1 : 0), y = (K.has('d') ? 1 : 0) - (K.has('u') ? 1 : 0); const d = Math.hypot(x, y); if (d) { x /= d; y /= d; } else if (inp.stick) { const q = inp.stick, a = q.x - q.x0, b = q.y - q.y0, s = Math.hypot(a, b); if (s > 4) { const m = Math.min(1, .55 + (s - 4) / 18); x = a / s * m; y = b / s * m; } } inp.mx = x; inp.my = y; return inp; }
export const clear = () => { inp.dodge = inp.swing = inp.cry = inp.eat = inp.act = inp.tap = 0; inp.dx = inp.dy = 0; };
