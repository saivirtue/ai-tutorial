// 畫面上的字：對話泡泡、旁白、面板、黑底字
import { project, view } from './world.js';
import { sfx } from './audio.js';
export const $ = id => document.getElementById(id);
export const Q = new URLSearchParams(location.search);
export const FF = +(Q.get('ff') || 1); // 測試用：加速
export const wait = s => new Promise(r => setTimeout(r, s * 1000 / FF));
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// 放在別的網頁裡玩的時候，量不到手機最下面那條橫線有多高：自己留一點空間
if (window.top !== window && /iPhone|iPad|Android/.test(navigator.userAgent)) document.documentElement.style.setProperty('--sb', 'max(env(safe-area-inset-bottom, 0px), 18px)');

// ---------- 點一下繼續 ----------
let tapCb = null;
$('tap').addEventListener('pointerup', e => { e.preventDefault(); if (tapCb) tapCb(); });
addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && tapCb && !$('tap').hidden) { e.preventDefault(); tapCb(); } });
const type = (el, text) => new Promise(done => { // 一個字一個字出來；點一下就全部出來
  const cs = [...text]; let i = 0, t = null; $('tap').hidden = false; const born = performance.now(); el.textContent = '';
  const shown = document.createElement('span'), rest = document.createElement('span'); rest.style.opacity = 0; el.append(shown, rest); rest.textContent = text; // 先佔好位置，字出來的時候泡泡不會跳
  const end = () => { clearInterval(t); shown.textContent = text; rest.textContent = ''; i = cs.length; };
  t = setInterval(() => { i++; shown.textContent = cs.slice(0, i).join(''); rest.textContent = cs.slice(i).join(''); if (i >= cs.length) end(); }, 26 / FF);
  tapCb = () => { if (i < cs.length) { if (performance.now() - born > 90 / FF) end(); return; } tapCb = null; clearInterval(t); $('tap').hidden = true; done(); };
});
let bubA = null;
export async function bubble(actor, name, color, text, quiet) {
  $('bubN').textContent = name; $('bubN').style.color = shade(color); $('bub').className = quiet ? 'whisper' : ''; $('bub').hidden = false; $('cap').hidden = true; bubA = actor; const p = type($('bubT'), text); placeBub(); await p; $('bub').hidden = true; bubA = null;
}
const shade = c => { const n = parseInt(c.slice(1), 16), f = 0.55; return `rgb(${(n >> 16) * f | 0},${((n >> 8) & 255) * f * 0.95 | 0},${(n & 255) * f * 0.85 | 0})`; };
export async function caption(text) { $('bub').hidden = true; $('cap').hidden = false; await type($('cap'), text); $('cap').hidden = true; }
export function placeBub() {
  if (!bubA) return; const el = $('bub'), p = project(bubA.g.position.x, bubA.top(), bubA.g.position.z), w = el.offsetWidth, h = el.offsetHeight, x = Math.max(12, Math.min(view.w - w - 12, p.x - w / 2)), y = Math.max(70, Math.min(view.h - h - 120, p.y - h - 14));
  const off = !p.front || p.x < -10 || p.x > view.w + 10 || p.y < -10 || p.y > view.h - 40; el.lastElementChild.style.display = off ? 'none' : ''; if (off) { el.style.transform = `translate(${(view.w - w) / 2 | 0}px,${view.h - h - 130 | 0}px)`; return; }
  el.style.transform = `translate(${x | 0}px,${y | 0}px)`; el.lastElementChild.style.left = Math.max(20, Math.min(w - 20, p.x - x)) + 'px';
}
// 孩子們自己說的：不擋操作
const amb = [];
export function murmur(actor, text, sec = 3) { const d = document.createElement('div'); d.className = 'ab'; d.textContent = text; document.body.appendChild(d); const o = { d, actor, t: sec }; amb.push(o); requestAnimationFrame(() => d.classList.add('on')); actor.talk(1); return o; }
export function clearMurmur() { for (const a of amb.splice(0)) a.d.remove(); }
export function stepMurmur(dt) { for (let i = amb.length - 1; i >= 0; i--) { const a = amb[i]; a.t -= dt; if (a.t <= 0) { a.d.classList.remove('on'); if (a.t < -0.3) { a.d.remove(); amb.splice(i, 1); } } const p = project(a.actor.g.position.x, a.actor.top(), a.actor.g.position.z), w = a.d.offsetWidth; a.d.style.transform = `translate(${Math.max(8, Math.min(view.w - w - 8, p.x - w / 2)) | 0}px,${Math.max(60, p.y - a.d.offsetHeight - 6) | 0}px)`; } }
export const murmuring = () => amb.length;

export function toast(t) { for (const o of [...$('toast').children]) if (o.textContent === t) o.remove(); const d = document.createElement('div'); d.textContent = t; $('toast').appendChild(d); while ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => d.remove(), 3500); }

// ---------- 黑底字 ----------
export async function blackOn(see) { const b = $('black'); b.className = see ? 'see' : ''; $('blackT').className = ''; $('blackT').textContent = ''; $('blackC').innerHTML = ''; b.hidden = false; await wait(0.03); b.classList.add('on'); await wait(0.42); }
export async function blackOff() { const b = $('black'); $('blackT').className = ''; b.classList.remove('on'); await wait(0.42); b.hidden = true; $('blackC').innerHTML = ''; }
export async function blackSay(lines) { // 每行點一下
  for (const l of lines) { const T = $('blackT'); T.classList.remove('on'); await wait(0.28); T.textContent = l; T.classList.add('on'); sfx('page', 0.12); await new Promise(r => { const born = performance.now(); const h = () => { if (performance.now() - born < 420 / FF) return; $('black').removeEventListener('pointerup', h); removeEventListener('keydown', k); r(); }, k = e => { if (e.key === ' ' || e.key === 'Enter') h(); }; $('black').addEventListener('pointerup', h); addEventListener('keydown', k); }); }
  $('blackT').classList.remove('on'); await wait(0.25);
}
export function blackText(t) { const T = $('blackT'); T.textContent = t; T.classList.add('on'); }
// 選一個：回傳第幾個
export const blackChoose = (items, cls) => new Promise(r => { const C = $('blackC'); C.innerHTML = ''; let done = false; const born = performance.now(); items.forEach((t, i) => { const b = document.createElement('button'); b.className = cls; b.textContent = t; b.onclick = () => { if (done || performance.now() - born < 700 / FF) return; if (!b.classList.contains('sure')) { for (const c of C.children) c.classList.remove('sure'); b.classList.add('sure'); sfx('tap', 0.3); return; } done = true; b.classList.remove('sure'); [...C.children].forEach((c, j) => c.classList.add(j === i ? (cls === 'mem' ? 'gone' : 'keep') : 'keep')); r(i); }; C.appendChild(b); }); });

// ---------- 由下往上的紙 ----------
let sheetR = null;
$('sheet').addEventListener('pointerdown', e => { if (e.target === $('sheet')) closeSheet(null); });
export function closeSheet(v = null) { if (!sheetR) return; const r = sheetR; sheetR = null; $('sheet').hidden = true; r(v); }
export const sheetOpen = () => !!sheetR;
// html 裡有 data-k 的按鈕：點了就回傳。有 .yes 的列要先點開再確認，免得按錯
export function sheet(html, onOpen) {
  if (sheetR) closeSheet(null); const el = $('sheetIn'); el.innerHTML = '<button class="x" data-k="">✕</button>' + html; el.scrollTop = 0; $('sheet').hidden = false; sfx('flip', 0.3);
  el.onclick = e => { const y = e.target.closest('.yes'), b = e.target.closest('[data-k]'); if (!b) return; if (b.querySelector('.yes') && !y) { for (const o of el.querySelectorAll('.pick')) if (o !== b) o.classList.remove('pick'); b.classList.toggle('pick'); sfx('tap', 0.3); b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; } if (b.dataset.tab !== undefined) return; sfx('tap', 0.3); closeSheet(b.dataset.k || null); };
  return new Promise(r => { sheetR = r; if (onOpen) onOpen(el); });
}
