// 回家的路：畫面和操作。規則在 sim.js，關卡在 levels.js
import { load, start, tick, lit, nearGoose, ITEMS, KIDS, GOOSE_D } from './sim.js?v=6';
import { LEVELS } from './levels.js?v=6';
import { createView } from './view3d.js?v=6';
import * as ART from './art.js?v=6';
const $ = id => document.getElementById(id);
const cv = $('cv'); const g = cv.getContext('2d'); const view = createView($('gl'));
let W = 0, H = 0, DPR = 1;

// ---------- 存檔 ----------
const KEY = 'way-home-save';
const SV = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || { done: [], at: 0, met: {} }; } catch (e) { return { done: [], at: 0, met: {} }; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) { /* 沒差 */ } };

// ---------- 一關的狀態 ----------
let LV = 0, L = null, M = null, place = null, sel = null, S = null, phase = 'plan', phaseT = 0, tries = 0, tickT = 0, outcome = null;
const TICK = 0.4;
let vk = [], vg = []; // 畫面上的小傢伙、大鵝（位置會內插）
function setLevel(i) { LV = Math.max(0, Math.min(LEVELS.length - 1, i)); L = LEVELS[LV]; M = load(L); place = { lamp: [], bread: [], plank: [], fence: [] }; tries = 0; SV.at = LV; save();
  sel = Object.keys(L.items).find(k => L.items[k] > 0) || null; view.build(M, L); resize(); setPlan(); buildTray(); levelCard(); }
function placedAll() { const o = {}; for (const k in place) o[k] = place[k].map(p => ({ r: p.r, c: p.c })); return o; }
function setPlan() { phase = 'plan'; phaseT = 0; outcome = null; S = start(M, placedAll());
  vk = S.kids.map(k => ({ k, x: k.c, y: k.r, fx: k.c, fy: k.r, mood: 'calm', say: null, sayT: 0, blink: 1 + Math.random() * 2, look: { x: 0, y: -1 }, step: 0, hop: 0, inH: 0, wet: 0, chew: 0 }));
  vg = S.geese.map(q => ({ q, x: q.c, y: q.r, fx: q.c, fy: q.r, peck: 0, honk: 0 }));
  go.textContent = '出發'; go.classList.remove('calm'); trayUi(); $('sub').textContent = `第 ${LV + 1} 關・${L.name}`;
  tell(hintFor()); }
function hintFor() { const k = sel && ITEMS[sel]; if (!sel) return '按「出發」'; const left = L.items[sel] - place[sel].length;
  if (Object.keys(L.items).every(x => place[x].length >= L.items[x])) return '東西都放好了，按「出發」看他們怎麼走';
  return left > 0 ? `點一格${k.on === '~' ? '水' : '草地'}，放下${k.n}<br><small style="opacity:.7">再點一次可以拿起來</small>` : `${k.n}放完了；點已經放的${k.n}可以拿起來`; }

// ---------- 畫面大小 ----------
const TOP = 86, BOT = 172;
function resize() { DPR = Math.min(2.5, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); view.resize(W, H, TOP, BOT); }
addEventListener('resize', resize);

// ---------- 聲音 ----------
let ac = null; const vol = 0.18;
function tone(f, d = 0.12, type = 'sine', v = 1, slide = 0, delay = 0) { if (!ac) return; const t0 = ac.currentTime + delay, o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f * slide), t0 + d);
  a.gain.setValueAtTime(0.0001, t0); a.gain.exponentialRampToValueAtTime(vol * v, t0 + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(a).connect(ac.destination); o.start(t0); o.stop(t0 + d + 0.05); }
const sfx = {
  place: () => { tone(880, 0.25, 'triangle', 0.8); tone(1320, 0.35, 'sine', 0.5, 0, 0.06); },
  take: () => tone(660, 0.14, 'triangle', 0.6, 0.7),
  step: (k) => tone((k === 'bun' ? 230 : k === 'dash' ? 380 : 310) + Math.random() * 40, 0.06, 'sine', 0.3, 0.8),
  eat: () => { tone(420, 0.08, 'square', 0.25); tone(500, 0.08, 'square', 0.25, 0, 0.12); tone(460, 0.1, 'square', 0.25, 0, 0.24); },
  honk: () => { tone(330, 0.22, 'sawtooth', 0.5, 0.8); tone(300, 0.26, 'sawtooth', 0.5, 0.75, 0.25); },
  splash: () => { for (let i = 0; i < 6; i++) tone(700 + Math.random() * 900, 0.08, 'sine', 0.3, 0.5, i * 0.03); },
  turn: () => tone(520, 0.05, 'triangle', 0.3, 1.3),
  cry: () => { for (let i = 0; i < 3; i++) tone(520 - i * 40, 0.28, 'sine', 0.45, 0.82, i * 0.3); },
  home: () => tone(784, 0.2, 'triangle', 0.5, 1.2),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.6, 0, i * 0.11)),
  no: () => tone(200, 0.12, 'square', 0.25, 0.8),
};

// ---------- 文字、托盤 ----------
const sayEl = $('say'), go = $('go'), bar = $('trays');
let sayTimer = 0; function tell(s, t = 0) { sayEl.innerHTML = s; sayEl.classList.toggle('on', !!s); clearTimeout(sayTimer); if (t) sayTimer = setTimeout(() => sayEl.classList.remove('on'), t); }
const bubble = (v, s, t = 2) => { v.say = s; v.sayT = t; };
function buildTray() { bar.innerHTML = ''; for (const k of Object.keys(L.items)) { if (!L.items[k]) continue; const b = document.createElement('div'); b.className = 'tray'; b.dataset.k = k; const c = document.createElement('canvas'); c.width = c.height = 68; ART.icon(c.getContext('2d'), k, 68); b.appendChild(c); const s = document.createElement('span'); b.appendChild(s);
  b.addEventListener('click', () => { if (phase !== 'plan') return; sel = k; trayUi(); tell(hintFor()); }); bar.appendChild(b); } trayUi(); }
function trayUi() { for (const b of bar.children) { const k = b.dataset.k, left = L.items[k] - place[k].length; b.classList.toggle('on', phase === 'plan' && sel === k); b.classList.toggle('used', left <= 0); b.querySelector('span').textContent = bar.children.length >= 3 ? `×${left}` : `${ITEMS[k].n} ×${left}`; } }

// ---------- 介紹卡：這一關有誰 ----------
function levelCard(force) { const who = [...new Set(L.kids.map(k => k.t))], fresh = who.filter(t => !SV.met[t]), goose = (L.geese || []).length && !SV.met.goose, itemsNew = Object.keys(L.items).filter(k => L.items[k] && !SV.met['i_' + k]);
  if (!force && !fresh.length && !goose && !itemsNew.length) return; const el = $('card');
  el.querySelector('.in').innerHTML = `<h3>第 ${LV + 1} 關・${L.name}</h3>` + who.map(t => `<div class="who"><canvas data-t="${t}" width="120" height="120"></canvas><div><b>${KIDS[t].n}${fresh.includes(t) ? '<em>新</em>' : ''}</b><p>${KIDS[t].d}${(L.geese || []).length ? KIDS[t].g : ''}</p></div></div>`).join('') +
    ((L.geese || []).length ? `<div class="who"><canvas data-t="goose" width="120" height="120"></canvas><div><b>大鵝${goose ? '<em>新</em>' : ''}</b><p>${GOOSE_D.replace('大鵝：', '')}</p></div></div>` : '') +
    `<div class="its">${Object.keys(L.items).filter(k => L.items[k]).map(k => `<span><canvas data-i="${k}" width="68" height="68"></canvas>${ITEMS[k].n} ×${L.items[k]}<small>${{ lamp: '照亮周圍一圈', bread: '饅頭和大鵝都想吃', plank: '放在水上，可以走過去', fence: '擋住路' }[k]}</small></span>`).join('')}</div><button>好</button>`;
  for (const c of el.querySelectorAll('canvas[data-t]')) portrait(c, c.dataset.t); for (const c of el.querySelectorAll('canvas[data-i]')) ART.icon(c.getContext('2d'), c.dataset.i, 68);
  el.classList.remove('hide'); el.querySelector('button').onclick = () => { el.classList.add('hide'); for (const t of who) SV.met[t] = 1; if ((L.geese || []).length) SV.met.goose = 1; for (const k of itemsNew) SV.met['i_' + k] = 1; save(); }; }

// ---------- 輸入 ----------
const tileAt = (px, py) => view.tileAt(px, py);
cv.addEventListener('pointerdown', e => { if (phase !== 'plan' || !$('card').classList.contains('hide')) return; const t = tileAt(e.clientX, e.clientY); if (!t) return;
  for (const k in place) { const i = place[k].findIndex(p => p.r === t.r && p.c === t.c); if (i >= 0) { place[k].splice(i, 1); sel = k; sfx.take(); lookAll(t); setPlan(); return; } }
  if (!sel) return; const it = ITEMS[sel], occ = L.kids.some(k => k.r === t.r && k.c === t.c) || (L.geese || []).some(q => q.r === t.r && q.c === t.c) || (L.lights || []).some(q => q.r === t.r && q.c === t.c);
  if (M.at(t.r, t.c) !== it.on || occ) { sfx.no(); tell(it.on === '~' ? '木板只能放在水上' : `${it.n}要放在空的草地上`, 1800); return; }
  if (place[sel].length >= L.items[sel]) place[sel].shift(); place[sel].push({ r: t.r, c: t.c, born: performance.now() }); sfx.place(); lookAll(t); react(sel, t);
  const nx = Object.keys(L.items).find(k => place[k].length < L.items[k]); if (place[sel].length >= L.items[sel] && nx) sel = nx; setPlan(); });
function lookAll(t) { for (const v of vk) v.look = { x: t.c - v.x, y: t.r - v.y }; }
function react(k, t) { const v = k === 'bread' ? vk.find(v => v.k.t === 'bun') : k === 'lamp' ? vk.find(v => v.k.t === 'shy') : null; if (v) bubble(v, k === 'bread' ? '麵、麵包！' : '亮、亮了……', 1.3); }
go.addEventListener('click', () => {
  if (phase === 'plan') { if (!$('card').classList.contains('hide')) return; phase = 'run'; phaseT = 0; tickT = 0.15; tries++; go.textContent = '…'; go.classList.add('calm'); tell(''); trayUi(); return; }
  if (phase === 'end') { if (outcome === 'win' && LV < LEVELS.length - 1) setLevel(LV + 1); else setPlan(); } });
$('again').addEventListener('click', () => { if (phase === 'run') return; setPlan(); });
$('info').addEventListener('click', () => levelCard(true));
$('prev').addEventListener('click', () => { if (phase !== 'run' && LV > 0) setLevel(LV - 1); });
$('next').addEventListener('click', () => { if (phase !== 'run' && LV < LEVELS.length - 1 && (SV.done.includes(LV) || SV.done.includes(LV + 1))) setLevel(LV + 1); });
$('start').addEventListener('click', () => { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } $('cover').classList.add('hide'); setLevel(SV.at || 0); });
if (SV.at) $('start').textContent = `繼續（第 ${SV.at + 1} 關）`;

// ---------- 走一步 ----------
const WHY = { water: '掉進水裡了', goose: '衝到大鵝旁邊，被嚇回去了' };
function doTick() { const before = S.kids.map(k => ({ r: k.r, c: k.c })), gb = S.geese.map(q => ({ r: q.r, c: q.c })); tick(S);
  vk.forEach((v, i) => { v.fx = before[i].c; v.fy = before[i].r; }); vg.forEach((v, i) => { v.fx = gb[i].c; v.fy = gb[i].r; });
  for (const [e, a] of S.ev) { const v = vk.find(v => v.k === a), q = vg.find(v => v.q === a);
    if (e === 'move' && v) { sfx.step(a.t); v.look = { x: a.c - v.fx, y: a.r - v.fy }; }
    if (e === 'eat' && v) { sfx.eat(); v.chew = 1; bubble(v, ['好吃！', '嗯～', '還有嗎？'][a.ate % 3], 1.2); }
    if (e === 'gooseEat' && q) { q.peck = 1; sfx.eat(); }
    if (e === 'gooseMove' && q) { const v2 = vk.find(v => v.k.t === 'bun'); if (v2 && S.items.bread.length && Math.random() < 0.4) bubble(v2, '那是我的……', 1); }
    if (e === 'turn' && v) { sfx.turn(); v.look = { x: [0, 1, 0, -1][a.dir], y: [-1, 0, 1, 0][a.dir] }; if (Math.random() < 0.5) bubble(v, ['咦？', '這邊！', '換邊！'][Math.floor(Math.random() * 3)], 0.8); }
    if (e === 'home' && v) { sfx.home(); bubble(v, '到家了！', 1.4); }
    if (e === 'splash' && v) { sfx.splash(); v.wet = 1; }
    if (e === 'honk' && v) { sfx.honk(); const q2 = vg.find(x => Math.abs(x.q.r - a.r) + Math.abs(x.q.c - a.c) === 1); if (q2) q2.honk = 1; }
    if (e === 'stuck' && v) bubble(v, a.t === 'shy' ? '好黑……' : '過、過不去……', 1.6); }
  if (S.done) finish(); }
function finish() { phase = 'end'; phaseT = 0; outcome = S.done;
  if (S.done === 'win') { for (const v of vk) v.mood = 'happy'; setTimeout(sfx.win, 350); if (!SV.done.includes(LV)) SV.done.push(LV); save();
    const last = LV === LEVELS.length - 1; tell(`${last ? '全部都回家了。' : '大家都到家了！'}${tries === 1 ? '一次就成功。' : `試了 ${tries} 次。`}${last ? '<br><small style="opacity:.75">目前就到這裡，更多關卡做好會再加進來</small>' : ''}`); go.textContent = last ? '再玩這關' : '下一關'; go.classList.remove('calm'); return; }
  setTimeout(sfx.cry, 300); const bad = []; for (const v of vk) { const k = v.k; if (k.home) continue; v.mood = 'cry';
    if (k.fail) { bad.push(`${KIDS[k.t].n}${WHY[k.fail]}`); bubble(v, k.fail === 'water' ? '咕嚕……' : '嗚哇！', 2.2); }
    else if (S.ev.some(e => e[0] === 'loop')) bad.push(`${KIDS[k.t].n}一直繞圈圈`);
    else bad.push(k.t === 'shy' ? '小怯走到最後一塊亮的地方，就不敢再往前了' : k.t === 'bun' ? '饅頭走不過去了' : '衝衝停住了'); }
  tell(`${bad.slice(0, 2).join('<br>')}<br><small style="opacity:.75">換個地方放，再試一次</small>`); go.textContent = '再試一次'; go.classList.remove('calm'); }

// ---------- 更新 ----------
let last = performance.now(), T = 0;
function update(dt) { T += dt; phaseT += dt;
  if (phase === 'run' && (tickT -= dt) <= 0) { tickT += TICK; doTick(); }
  const p = phase === 'run' ? Math.min(1, 1 - tickT / TICK) : 1, e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
  for (const v of vk) { const k = v.k; v.x = v.fx + (k.c - v.fx) * e; v.y = v.fy + (k.r - v.fy) * e; if (phase !== 'plan') { v.fx = v.x === k.c ? k.c : v.fx; } v.walking = phase === 'run' && p < 1 && (Math.abs(k.c - v.fx) + Math.abs(k.r - v.fy) > 0) && !k.home; v.step += dt * (v.walking ? 5 : 0); v.seed = k.i;
    if (v.sayT > 0 && (v.sayT -= dt) <= 0) v.say = null; if ((v.blink -= dt) < -0.12) v.blink = 2 + Math.random() * 2.5; v.chew = Math.max(0, v.chew - dt * 1.2); v.wet = Math.max(0, v.wet - dt * 0.15);
    if (k.home) v.inH = Math.min(1, v.inH + dt * (p >= 1 ? 2.5 : 0));
    if (phase !== 'end') { const dark = k.t === 'shy' && [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => M.at(k.r + a, k.c + b) === '.' && !lit(S, k.r + a, k.c + b)), goose = nearGoose(S, k.r - 1, k.c) || nearGoose(S, k.r + 1, k.c) || nearGoose(S, k.r, k.c - 1) || nearGoose(S, k.r, k.c + 1);
      v.mood = k.stuck ? 'afraid' : (dark || (goose && k.t !== 'dash')) ? 'worried' : k.t === 'bun' && S.items.bread.length ? 'hungry' : 'calm'; }
    if (phase === 'end' && outcome === 'win') v.hop = Math.abs(Math.sin(phaseT * 6)) * (phaseT < 1.6 ? 1 : 0); else v.hop = 0; }
  for (const v of vg) { v.x = v.fx + (v.q.c - v.fx) * e; v.y = v.fy + (v.q.r - v.fy) * e; v.peck = Math.max(0, v.peck - dt * 1.5); v.honk = Math.max(0, v.honk - dt * 0.8); }
  if (phase === 'plan' && phaseT > 7 && Math.random() < dt * 0.12) { const v = vk[Math.floor(Math.random() * vk.length)]; if (v && !v.say) bubble(v, IDLE[v.k.t][Math.floor(Math.random() * 3)], 1.8); }
}
const IDLE = { shy: ['好黑……', '那邊有東西嗎……', '想回家……'], bun: ['肚子餓了……', '有麵包嗎？', '家裡有晚餐嗎……'], dash: ['快點啦！', '我要衝了喔！', '還不走嗎？'] };

// ---------- 畫：3D 場景＋上面一層字（對話、名字、愛心） ----------
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function overlay() { g.clearRect(0, 0, W, H);
  for (let i = 0; i < 36; i++) { const x = (i * 97.3 % 1) * W, y = (i * 53.7 % 1) * 70 + 8; g.fillStyle = `rgba(255,240,210,${0.25 + 0.25 * Math.sin(T * 1.3 + i)})`; g.fillRect(x, y, 1.6, 1.6); }
  for (const v of vk) { if (v.inH >= 1 || !v.scr) continue; const s = v.scr, f = v.scrFoot;
    if (phase === 'plan') { g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.45)'; const tw = g.measureText(KIDS[v.k.t].n).width + 10; rr(f.x - tw / 2, f.y - 1, tw, 17, 8); g.fill(); g.fillStyle = '#fff6e8'; g.fillText(KIDS[v.k.t].n, f.x, f.y + 12);
      if (v.k.t === 'dash') { const d = v.k.dir, a = view.toScreen(v.x + [0, 0.7, 0, -0.7][d], v.y + [-1, 0, 0.7, 0][d], 0.02), b0 = view.toScreen(v.x, v.y, 0.1), ang = Math.atan2(a.y - b0.y, a.x - b0.x), bob = Math.sin(T * 5) * 2; g.save(); g.translate(a.x + Math.cos(ang) * bob, a.y + Math.sin(ang) * bob); g.rotate(ang); g.fillStyle = '#ff9a86'; g.strokeStyle = '#7a2a20'; g.lineWidth = 2; g.beginPath(); g.moveTo(9, 0); g.lineTo(-5, -7); g.lineTo(-5, 7); g.closePath(); g.stroke(); g.fill(); g.restore(); } }
    if (phase === 'end' && outcome === 'win' && phaseT < 2) for (let i = 0; i < 2; i++) { const tt = (phaseT * 0.8 + i * 0.5) % 1; g.fillStyle = `rgba(255,120,150,${1 - tt})`; ART.heart(g, s.x + (i - 0.5) * 18, s.y - tt * 30, 4); } }
  for (const v of vk) if (v.say && v.inH < 1 && v.scr) { const x = v.scr.x, y = v.scr.y - 8, fs = 15; g.font = `bold ${fs}px sans-serif`; const tw = g.measureText(v.say).width + 18, bx = Math.min(W - tw / 2 - 6, Math.max(tw / 2 + 6, x)), by = y - fs * 0.6;
    g.fillStyle = 'rgba(255,248,236,.96)'; rr(bx - tw / 2, by - fs, tw, fs * 1.6, 10); g.fill(); g.beginPath(); g.moveTo(x - 5, by + fs * 0.6 - 1); g.lineTo(x + 5, by + fs * 0.6 - 1); g.lineTo(x, by + fs * 0.6 + 6); g.fill(); g.fillStyle = '#3a2a40'; g.textAlign = 'center'; g.fillText(v.say, bx, by + fs * 0.28); } }
function hoverSet() { const h = new Set(); if (phase !== 'plan' || !sel || place[sel].length >= L.items[sel]) return h; const on = ITEMS[sel].on, used = Object.values(place).flat();
  for (let r = 0; r < M.R; r++) for (let c = 0; c < M.C; c++) if (M.at(r, c) === on && !used.some(p => p.r === r && p.c === c) && !L.kids.some(k => k.r === r && k.c === c) && !(L.geese || []).some(q => q.r === r && q.c === c) && !M.lights.some(q => q.r === r && q.c === c)) h.add(r * M.C + c); return h; }
function gooseZone() { const z = new Set(); if (phase !== 'plan') return z; for (const v of vg) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const r = v.q.r + a, c = v.q.c + b; if (r < 0 || c < 0 || r >= M.R || c >= M.C) continue; const t = M.at(r, c); if (t === '.' || t === '~') z.add(r * M.C + c); } return z; }
function portrait(c, t) { const o = c.getContext('2d'); o.clearRect(0, 0, 120, 120); if (t === 'goose') ART.goose(o, 60, 62, 90, { peck: 0, honk: 0 }, 0); else ART.kid(o, 60, 64, 88, t, { mood: 'calm', look: { x: 0.3, y: 0.2 }, blink: 1, step: 0, chew: 0, wet: 0 }, 0); }

function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; requestAnimationFrame(frame); if (!M) return; update(dt);
  const items = phase === 'plan' ? place : S.items;
  view.render({ T, dt, items, vk, vg, dark: L.kids.some(k => k.t === 'shy'), lit: (r, c) => lit(S, r, c), hover: hoverSet(), gooseZone: gooseZone(), win: phase === 'end' && outcome === 'win', homeCount: vk.filter(v => v.k.home).length });
  overlay(); }
requestAnimationFrame(frame);
window.__wh = { get S() { return S; }, scr: (r, c) => view.toScreen(c, r, 0), get phase() { return phase; }, setLevel, place: (k, r, c) => { place[k].push({ r, c }); setPlan(); }, go: () => go.click() };
