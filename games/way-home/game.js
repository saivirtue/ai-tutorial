// 回家的路：畫面和操作。規則在 sim.js，關卡在 levels.js
import { load, start, tick, lit, nearGoose, ITEMS, KIDS, GOOSE_D } from './sim.js?v=4';
import { LEVELS } from './levels.js?v=4';
const $ = id => document.getElementById(id);
const cv = $('cv'); let g = cv.getContext('2d');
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
  sel = Object.keys(L.items).find(k => L.items[k] > 0) || null; resize(); flies = mkFlies(); setPlan(); buildTray(); levelCard(); }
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
let ts = 40, ox = 0, oy = 0;
function resize() { DPR = Math.min(2.5, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!M) return; const top = 86, bot = 172; ts = Math.floor(Math.min((W - 24) / M.C, (H - top - bot) / M.R)); ox = Math.round((W - ts * M.C) / 2); oy = Math.round(top + (H - top - bot - ts * M.R) / 2); }
addEventListener('resize', resize);
const sx = c => ox + (c + 0.5) * ts, sy = r => oy + (r + 0.5) * ts;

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
function buildTray() { bar.innerHTML = ''; for (const k of Object.keys(L.items)) { if (!L.items[k]) continue; const b = document.createElement('div'); b.className = 'tray'; b.dataset.k = k; const c = document.createElement('canvas'); c.width = c.height = 68; iconDraw(c.getContext('2d'), k); b.appendChild(c); const s = document.createElement('span'); b.appendChild(s);
  b.addEventListener('click', () => { if (phase !== 'plan') return; sel = k; trayUi(); tell(hintFor()); }); bar.appendChild(b); } trayUi(); }
function trayUi() { for (const b of bar.children) { const k = b.dataset.k, left = L.items[k] - place[k].length; b.classList.toggle('on', phase === 'plan' && sel === k); b.classList.toggle('used', left <= 0); b.querySelector('span').textContent = bar.children.length >= 3 ? `×${left}` : `${ITEMS[k].n} ×${left}`; } }

// ---------- 介紹卡：這一關有誰 ----------
function levelCard(force) { const who = [...new Set(L.kids.map(k => k.t))], fresh = who.filter(t => !SV.met[t]), goose = (L.geese || []).length && !SV.met.goose, itemsNew = Object.keys(L.items).filter(k => L.items[k] && !SV.met['i_' + k]);
  if (!force && !fresh.length && !goose && !itemsNew.length) return; const el = $('card');
  el.querySelector('.in').innerHTML = `<h3>第 ${LV + 1} 關・${L.name}</h3>` + who.map(t => `<div class="who"><canvas data-t="${t}" width="120" height="120"></canvas><div><b>${KIDS[t].n}${fresh.includes(t) ? '<em>新</em>' : ''}</b><p>${KIDS[t].d}${(L.geese || []).length ? KIDS[t].g : ''}</p></div></div>`).join('') +
    ((L.geese || []).length ? `<div class="who"><canvas data-t="goose" width="120" height="120"></canvas><div><b>大鵝${goose ? '<em>新</em>' : ''}</b><p>${GOOSE_D.replace('大鵝：', '')}</p></div></div>` : '') +
    `<div class="its">${Object.keys(L.items).filter(k => L.items[k]).map(k => `<span><canvas data-i="${k}" width="68" height="68"></canvas>${ITEMS[k].n} ×${L.items[k]}<small>${{ lamp: '照亮周圍一圈', bread: '饅頭和大鵝都想吃', plank: '放在水上，可以走過去', fence: '擋住路' }[k]}</small></span>`).join('')}</div><button>好</button>`;
  for (const c of el.querySelectorAll('canvas[data-t]')) portrait(c, c.dataset.t); for (const c of el.querySelectorAll('canvas[data-i]')) iconDraw(c.getContext('2d'), c.dataset.i);
  el.classList.remove('hide'); el.querySelector('button').onclick = () => { el.classList.add('hide'); for (const t of who) SV.met[t] = 1; if ((L.geese || []).length) SV.met.goose = 1; for (const k of itemsNew) SV.met['i_' + k] = 1; save(); }; }

// ---------- 輸入 ----------
function tileAt(px, py) { const c = Math.floor((px - ox) / ts), r = Math.floor((py - oy) / ts); return r >= 0 && c >= 0 && r < M.R && c < M.C ? { r, c } : null; }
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
let flies = [], last = performance.now(), T = 0;
function mkFlies() { const src = [M.home, ...M.posts]; return Array.from({ length: 6 + src.length * 5 }, () => ({ s: src[Math.floor(Math.random() * src.length)], a: Math.random() * 7, r: 0.3 + Math.random() * 0.9, sp: 0.3 + Math.random() * 0.6, ph: Math.random() * 7 })); }
function update(dt) { T += dt; phaseT += dt;
  if (phase === 'run' && (tickT -= dt) <= 0) { tickT += TICK; doTick(); }
  const p = phase === 'run' ? Math.min(1, 1 - tickT / TICK) : 1, e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
  for (const v of vk) { const k = v.k; v.x = v.fx + (k.c - v.fx) * e; v.y = v.fy + (k.r - v.fy) * e; if (phase !== 'plan') { v.fx = v.x === k.c ? k.c : v.fx; } v.step += dt * (Math.abs(k.c - v.fx) + Math.abs(k.r - v.fy) > 0 && p < 1 ? 5 : 0);
    if (v.sayT > 0 && (v.sayT -= dt) <= 0) v.say = null; if ((v.blink -= dt) < -0.12) v.blink = 2 + Math.random() * 2.5; v.chew = Math.max(0, v.chew - dt * 1.2); v.wet = Math.max(0, v.wet - dt * 0.15);
    if (k.home) v.inH = Math.min(1, v.inH + dt * (p >= 1 ? 2.5 : 0));
    if (phase !== 'end') { const dark = k.t === 'shy' && [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => M.at(k.r + a, k.c + b) === '.' && !lit(S, k.r + a, k.c + b)), goose = nearGoose(S, k.r - 1, k.c) || nearGoose(S, k.r + 1, k.c) || nearGoose(S, k.r, k.c - 1) || nearGoose(S, k.r, k.c + 1);
      v.mood = k.stuck ? 'afraid' : (dark || (goose && k.t !== 'dash')) ? 'worried' : k.t === 'bun' && S.items.bread.length ? 'hungry' : 'calm'; }
    if (phase === 'end' && outcome === 'win') v.hop = Math.abs(Math.sin(phaseT * 6)) * (phaseT < 1.6 ? 1 : 0); else v.hop = 0; }
  for (const v of vg) { v.x = v.fx + (v.q.c - v.fx) * e; v.y = v.fy + (v.q.r - v.fy) * e; v.peck = Math.max(0, v.peck - dt * 1.5); v.honk = Math.max(0, v.honk - dt * 0.8); }
  if (phase === 'plan' && phaseT > 7 && Math.random() < dt * 0.12) { const v = vk[Math.floor(Math.random() * vk.length)]; if (v && !v.say) bubble(v, IDLE[v.k.t][Math.floor(Math.random() * 3)], 1.8); }
}
const IDLE = { shy: ['好黑……', '那邊有東西嗎……', '想回家……'], bun: ['肚子餓了……', '有麵包嗎？', '家裡有晚餐嗎……'], dash: ['快點啦！', '我要衝了喔！', '還不走嗎？'] };

// ---------- 畫 ----------
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function drawBoard() {
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2a2552'); sky.addColorStop(1, '#141225'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const x = (i * 97.3 % 1) * W, y = (i * 53.7 % 1) * 70 + 10; g.fillStyle = `rgba(255,240,210,${0.25 + 0.25 * Math.sin(T * 1.3 + i)})`; g.fillRect(x, y, 1.6, 1.6); }
  rr(ox - 8, oy - 8, ts * M.C + 16, ts * M.R + 16, 18); g.fillStyle = '#1b3324'; g.fill();
  for (let r = 0; r < M.R; r++) for (let c = 0; c < M.C; c++) { const t = M.at(r, c), x = ox + c * ts, y = oy + r * ts;
    if (t === '~') { water(x, y, r, c); continue; }
    if (t === '#') continue;
    const v = ((r * 7 + c * 13) % 5) / 5; rr(x + 1.5, y + 1.5, ts - 3, ts - 3, ts * 0.18); g.fillStyle = `hsl(${118 + v * 10},${38 + v * 8}%,${40 + v * 5}%)`; g.fill();
    g.fillStyle = 'rgba(20,60,25,.35)'; for (let k = 0; k < 4; k++) { const px = x + ((k * 37 + r * 11 + c * 23) % 100) / 100 * ts * 0.8 + ts * 0.1, py = y + ((k * 53 + r * 29 + c * 7) % 100) / 100 * ts * 0.8 + ts * 0.1; g.fillRect(px, py, 2, 3.5); } }
  for (let r = 0; r < M.R; r++) for (let c = 0; c < M.C; c++) if (M.at(r, c) === '#') bush(sx(c), sy(r), r * 7 + c);
  for (const l of M.lights) mushroom(ox + l.c * ts + ts * 0.18, oy + l.r * ts + ts * 0.8);
}
function water(x, y, r, c) { g.fillStyle = '#2b5a8a'; g.fillRect(x, y, ts, ts); g.strokeStyle = 'rgba(180,220,255,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 2; i++) { const yy = y + ts * (0.35 + i * 0.32), ph = T * 1.5 + r + c * 0.7 + i; g.beginPath(); for (let k = 0; k <= 8; k++) { const xx = x + ts * (0.15 + k * 0.0875); g[k ? 'lineTo' : 'moveTo'](xx, yy + Math.sin(ph + k * 0.9) * 2); } g.stroke(); } }
function mushroom(x, y) { const k = ts * 0.13, b = 0.75 + Math.sin(T * 2.2) * 0.15; g.fillStyle = '#e8e0c8'; g.fillRect(x - k * 0.25, y - k * 0.6, k * 0.5, k * 0.8); g.fillStyle = `rgba(140,230,255,${b})`; g.beginPath(); g.ellipse(x, y - k * 0.6, k * 0.75, k * 0.5, 0, Math.PI, 0); g.fill(); const gr = g.createRadialGradient(x, y - k, 1, x, y - k, ts * 0.6); gr.addColorStop(0, `rgba(140,230,255,${0.25 * b})`); gr.addColorStop(1, 'rgba(140,230,255,0)'); g.fillStyle = gr; g.fillRect(x - ts, y - ts, ts * 2, ts * 2); }
function bush(x, y, s) { const k = ts * 0.24; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + s, px = x + Math.cos(a) * k * 0.9, py = y + Math.sin(a) * k * 0.7; g.beginPath(); g.arc(px, py, k * 1.05, 0, 7); g.fillStyle = i % 2 ? '#1f4a2a' : '#26592f'; g.fill(); }
  g.beginPath(); g.arc(x - k * 0.3, y - k * 0.4, k * 0.9, 0, 7); g.fillStyle = '#2f6b38'; g.fill(); }
function house() { const x = sx(M.home.c), y = sy(M.home.r) + ts * 0.18, w = ts * 0.9, h = ts * 0.62, win = phase === 'end' && outcome === 'win', glow = win ? 0.6 + 0.4 * Math.min(1, phaseT) : 0.35;
  rr(x - ts / 2 + 1.5, sy(M.home.r) - ts / 2 + 1.5, ts - 3, ts - 3, ts * 0.18); g.fillStyle = '#3e6b3a'; g.fill();
  const gl = g.createRadialGradient(x, y, 2, x, y, ts * 1.6); gl.addColorStop(0, `rgba(255,200,110,${0.35 * glow})`); gl.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gl; g.fillRect(x - ts * 2, y - ts * 2, ts * 4, ts * 4);
  rr(x - w / 2, y - h / 2, w, h, 6); g.fillStyle = '#8a5a3c'; g.fill();
  g.beginPath(); g.moveTo(x - w * 0.62, y - h / 2 + 2); g.lineTo(x, y - h / 2 - ts * 0.42); g.lineTo(x + w * 0.62, y - h / 2 + 2); g.closePath(); g.fillStyle = '#b5483a'; g.fill();
  rr(x - w * 0.3, y - h * 0.18, w * 0.22, h * 0.26, 3); g.fillStyle = `rgba(255,214,120,${0.6 + glow * 0.4})`; g.fill();
  rr(x + w * 0.06, y - h * 0.05, w * 0.26, h * 0.55, 4); g.fillStyle = vk.some(v => v.k.home) ? '#ffd27a' : '#4a2e20'; g.fill(); }
function post(p) { const x = sx(p.c), y = sy(p.r); g.fillStyle = '#3a3a48'; g.fillRect(x - 2.5, y - ts * 0.3, 5, ts * 0.62); g.beginPath(); g.ellipse(x, y + ts * 0.32, ts * 0.16, ts * 0.06, 0, 0, 7); g.fill();
  const f = 0.85 + Math.sin(T * 3 + p.c) * 0.08; rr(x - ts * 0.11, y - ts * 0.46, ts * 0.22, ts * 0.2, 4); g.fillStyle = `rgba(255,220,140,${f})`; g.fill(); }
const grow = p => p.born ? Math.min(1, (performance.now() - p.born) / 260) : 1;
function itemDraw(k, p) { const x = sx(p.c), y = sy(p.r), s = 0.6 + 0.4 * grow(p);
  if (k === 'lamp') { const q = ts * 0.32 * s; g.fillStyle = '#5a4630'; rr(x - q * 0.55, y + q * 0.55, q * 1.1, q * 0.25, 3); g.fill(); g.fillStyle = `rgba(255,214,120,${0.85 + Math.sin(T * 4) * 0.1})`; rr(x - q * 0.42, y - q * 0.5, q * 0.84, q * 1.05, q * 0.3); g.fill(); g.strokeStyle = '#5a4630'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - q * 0.5, q * 0.3, Math.PI, 0); g.stroke(); g.fillStyle = '#fff3c8'; g.beginPath(); g.ellipse(x, y + q * 0.02, q * 0.13, q * 0.24, 0, 0, 7); g.fill(); }
  if (k === 'bread') { const q = ts * 0.26 * s; g.fillStyle = '#c98a3e'; g.beginPath(); g.ellipse(x, y + q * 0.1, q, q * 0.62, 0, 0, 7); g.fill(); g.fillStyle = '#e8b062'; g.beginPath(); g.ellipse(x, y - q * 0.05, q * 0.85, q * 0.45, 0, 0, 7); g.fill(); g.strokeStyle = '#a86a28'; g.lineWidth = 1.6; for (const d of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo(x + q * d - q * 0.12, y - q * 0.25); g.lineTo(x + q * d + q * 0.12, y + q * 0.1); g.stroke(); } }
  if (k === 'plank') { const q = ts * 0.46; g.fillStyle = '#9a6a3a'; rr(x - q, y - q * 0.42, q * 2, q * 0.84, 4); g.fill(); g.strokeStyle = '#6a4424'; g.lineWidth = 1.5; for (const d of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x + q * d, y - q * 0.4); g.lineTo(x + q * d, y + q * 0.4); g.stroke(); } }
  if (k === 'fence') { const q = ts * 0.36 * s; g.fillStyle = '#c8a06a'; for (const d of [-0.6, 0, 0.6]) { g.beginPath(); g.moveTo(x + q * d - q * 0.16, y + q * 0.6); g.lineTo(x + q * d - q * 0.16, y - q * 0.4); g.lineTo(x + q * d, y - q * 0.62); g.lineTo(x + q * d + q * 0.16, y - q * 0.4); g.lineTo(x + q * d + q * 0.16, y + q * 0.6); g.fill(); } g.fillStyle = '#a07a46'; g.fillRect(x - q * 0.85, y - q * 0.2, q * 1.7, q * 0.16); g.fillRect(x - q * 0.85, y + q * 0.2, q * 1.7, q * 0.16); } }
function iconDraw(o, k) { o.save(); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, 68, 68); const gg = g; const keep = { ts, ox, oy }; ts = 68; ox = 0; oy = 0; g = o; itemDraw(k, { r: 0, c: 0 }); g = gg; ({ ts, ox, oy } = keep); o.restore(); }
const shade = []; let shadeL = -1;
function darkness(dt) { const dark = L.kids.some(k => k.t === 'shy'); if (shadeL !== LV) { shade.length = 0; for (let i = 0; i < M.R * M.C; i++) shade.push(0.8); shadeL = LV; }
  for (let r = 0; r < M.R; r++) for (let c = 0; c < M.C; c++) { const k = r * M.C + c, t = M.at(r, c), want = !dark ? (t === '#' ? 0.22 : 0.1) : lit(S, r, c) ? 0 : t === '#' || t === 'f' ? 0.55 : t === '~' ? 0.62 : 0.78; shade[k] += (want - shade[k]) * Math.min(1, dt * 6);
    if (shade[k] < 0.01) continue; g.fillStyle = `rgba(10,10,32,${shade[k]})`; rr(ox + c * ts, oy + r * ts, ts, ts, ts * 0.12); g.fill(); }
  for (const s of [M.home, ...M.posts, ...S.items.lamp]) { const x = sx(s.c), y = sy(s.r), gr = g.createRadialGradient(x, y, 2, x, y, ts * 1.6); gr.addColorStop(0, 'rgba(255,200,110,.20)'); gr.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gr; g.fillRect(x - ts * 2, y - ts * 2, ts * 4, ts * 4); } }
function fireflies(dt) { for (const f of flies) { f.a += f.sp * dt; const x = sx(f.s.c) + Math.cos(f.a + f.ph) * f.r * ts, y = sy(f.s.r) + Math.sin(f.a * 1.3) * f.r * ts * 0.7 - ts * 0.2, b = 0.4 + 0.6 * Math.abs(Math.sin(T * 2 + f.ph));
  g.fillStyle = `rgba(230,255,150,${b})`; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); g.fillStyle = `rgba(230,255,150,${b * 0.15})`; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } }

// 小傢伙：同一個身體，顏色、頭頂、眉毛不一樣
const LOOK = { shy: { c: ['#d6e8ff', '#9cc4f2', '#6a94d0'], f: '#4f72a8', w: 1 }, bun: { c: ['#fff3d0', '#f6c66a', '#d4943a'], f: '#a8702a', w: 1.18 }, dash: { c: ['#ffd8d0', '#f27a6a', '#c84a3a'], f: '#8a2e24', w: 0.95 } };
function blob(x, y, s, t, v) { const P = LOOK[t], walking = phase === 'run' && v.step > 0 && !v.k.home, ph = v.step * Math.PI, mood = v.mood, afraid = mood === 'afraid' || mood === 'cry', worried = mood === 'worried';
  if (afraid) x += Math.sin(T * 47) * 1.4; else if (worried) x += Math.sin(T * 31) * 0.6;
  const sq = (walking ? 1 + Math.sin(ph * 2) * 0.05 : 1 + Math.sin(T * 2.4 + v.k.i) * 0.025) * (1 - v.chew * Math.abs(Math.sin(T * 18)) * 0.06), bw = s * 0.5 * P.w / sq, bh = s * 0.46 * sq;
  g.fillStyle = P.f; for (const k of [-1, 1]) { const lift = walking ? Math.max(0, Math.sin(ph + (k > 0 ? Math.PI : 0))) * s * 0.07 : 0; g.beginPath(); g.ellipse(x + k * s * 0.17 * P.w, y + bh * 0.88 - lift, s * 0.12, s * 0.075, 0, 0, 7); g.fill(); }
  const body = g.createRadialGradient(x - bw * 0.35, y - bh * 0.45, s * 0.05, x, y, s * 0.62 * P.w); body.addColorStop(0, P.c[0]); body.addColorStop(0.55, P.c[1]); body.addColorStop(1, P.c[2]);
  g.fillStyle = body; g.beginPath(); g.ellipse(x, y, bw, bh, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,40,80,.3)'; g.lineWidth = 1.5; g.stroke();
  if (v.wet > 0) { g.fillStyle = `rgba(120,190,255,${0.5 * v.wet})`; g.beginPath(); g.ellipse(x, y, bw, bh, 0, 0, 7); g.fill(); }
  if (t === 'shy') { g.strokeStyle = '#5aa05a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y - bh * 0.95); g.quadraticCurveTo(x + s * 0.02, y - bh * 1.2, x + s * 0.06, y - bh * 1.28); g.stroke(); g.fillStyle = '#7cc46a'; g.beginPath(); g.ellipse(x + s * 0.12, y - bh * 1.3, s * 0.09, s * 0.045, -0.5 + (afraid ? Math.sin(T * 30) * 0.3 : Math.sin(T * 2) * 0.15), 0, 7); g.fill(); }
  if (t === 'bun') { g.fillStyle = '#fff6e0'; g.beginPath(); g.ellipse(x - s * 0.05, y - bh * 0.98, s * 0.13, s * 0.07, -0.2, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + s * 0.08, y - bh * 1.02, s * 0.1, s * 0.06, 0.3, 0, 7); g.fill(); }
  if (t === 'dash') { g.fillStyle = P.c[2]; for (const d of [-1, 0, 1]) { g.beginPath(); g.moveTo(x + d * s * 0.1 - s * 0.06, y - bh * 0.9); g.lineTo(x + d * s * 0.13 + Math.sin(T * 9) * 1.5, y - bh * 1.28 - (d ? 0 : s * 0.06)); g.lineTo(x + d * s * 0.1 + s * 0.06, y - bh * 0.9); g.fill(); } }
  const L2 = Math.hypot(v.look.x, v.look.y) || 1, lx = v.look.x / L2, ly = v.look.y / L2, ey = y - bh * 0.12, blink = v.blink < 0;
  g.fillStyle = 'rgba(255,140,160,.45)'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(x + k * bw * 0.6, ey + s * 0.12, s * (t === 'bun' ? 0.09 : 0.07), s * 0.04, 0, 0, 7); g.fill(); }
  if (mood === 'happy') { g.strokeStyle = '#26324e'; g.lineWidth = 2.4; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * s * 0.13, ey + s * 0.02, s * 0.06, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } g.fillStyle = '#7a2e3a'; g.beginPath(); g.arc(x, ey + s * 0.12, s * 0.08, 0, Math.PI); g.fill(); return; }
  const er = afraid ? 1.12 : 1; for (const k of [-1, 1]) { const ex = x + k * s * 0.13; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, s * 0.085 * er, s * 0.1 * er * (blink ? 0.12 : 1), 0, 0, 7); g.fill();
    if (!blink) { g.fillStyle = '#1d2238'; g.beginPath(); g.arc(ex + lx * s * 0.03, ey + ly * s * 0.035, s * (afraid ? 0.032 : 0.045), 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + lx * s * 0.03 - s * 0.015, ey + ly * s * 0.035 - s * 0.018, s * 0.012, 0, 7); g.fill(); } }
  g.strokeStyle = '#2b3a5e'; g.lineWidth = 2; const up = t === 'dash' && !afraid ? -0.04 : afraid ? 0.07 : worried ? 0.05 : 0.025; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x + k * s * 0.2, ey - s * 0.12); g.lineTo(x + k * s * 0.07, ey - s * (0.12 + up)); g.stroke(); }
  g.beginPath();
  if (mood === 'cry') { g.arc(x, ey + s * 0.2, s * 0.06, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.fillStyle = 'rgba(150,210,255,.85)'; for (const k of [-1, 1]) { const tt = (T * 1.6 + (k > 0 ? 0.5 : 0)) % 1; g.beginPath(); g.ellipse(x + k * s * 0.15, ey + s * 0.08 + tt * s * 0.22, s * 0.02, s * 0.035, 0, 0, 7); g.fill(); } }
  else if (afraid) { g.ellipse(x, ey + s * 0.15, s * 0.03, s * 0.04, 0, 0, 7); g.stroke(); }
  else if (v.chew > 0) { g.ellipse(x, ey + s * 0.15, s * 0.05, s * 0.03 + Math.abs(Math.sin(T * 18)) * s * 0.03, 0, 0, 7); g.fillStyle = '#7a2e3a'; g.fill(); }
  else if (mood === 'hungry') { g.arc(x, ey + s * 0.12, s * 0.06, 0.1, Math.PI - 0.1); g.stroke(); g.fillStyle = 'rgba(170,220,255,.9)'; g.beginPath(); g.ellipse(x + s * 0.05, ey + s * 0.2 + Math.sin(T * 3) * 1.5, s * 0.015, s * 0.03, 0, 0, 7); g.fill(); }
  else if (t === 'dash') { g.moveTo(x - s * 0.07, ey + s * 0.14); g.quadraticCurveTo(x, ey + s * 0.2, x + s * 0.08, ey + s * 0.12); g.stroke(); }
  else { const w2 = s * 0.08; g.moveTo(x - w2, ey + s * 0.15); for (let i = 1; i <= 4; i++) g.lineTo(x - w2 + i * w2 / 2, ey + s * 0.15 + (i % 2 ? -1 : 1) * s * (worried ? 0.018 : 0.006)); g.stroke(); }
  if (afraid || (worried && Math.sin(T * 1.7) > 0.3)) { g.fillStyle = 'rgba(170,220,255,.9)'; const dx2 = x + bw * 0.85, dy2 = y - bh * 0.6 + (T * 18 % 8); g.beginPath(); g.moveTo(dx2, dy2 - s * 0.07); g.quadraticCurveTo(dx2 + s * 0.05, dy2, dx2, dy2 + s * 0.03); g.quadraticCurveTo(dx2 - s * 0.05, dy2, dx2, dy2 - s * 0.07); g.fill(); } }
function drawKids() { const occ = {}; for (const v of vk) { if (v.inH >= 1) continue; const key = Math.round(v.x) + ',' + Math.round(v.y), n = occ[key] = (occ[key] || 0) + 1, off = (n - 1) * ts * 0.18;
  const s = ts * 0.62 * (1 - v.inH * 0.7), bx = sx(v.x) + off, by = sy(v.y) + ts * 0.08 - v.hop * ts * 0.22;
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(sx(v.x) + off, sy(v.y) + ts * 0.3, s * 0.36, s * 0.1, 0, 0, 7); g.fill();
  blob(bx, by, s, v.k.t, v);
  if (phase === 'plan') { g.font = `bold ${Math.max(11, Math.round(ts * 0.2))}px sans-serif`; g.textAlign = 'center'; g.fillStyle = 'rgba(255,246,232,.85)'; g.fillText(KIDS[v.k.t].n, bx, sy(v.y) + ts * 0.5);
    if (v.k.t === 'dash') { const d = v.k.dir, ax = bx + [0, 1, 0, -1][d] * ts * 0.42, ay = sy(v.y) + [-1, 0, 1, 0][d] * ts * 0.42 + Math.sin(T * 5) * 2; g.fillStyle = '#ffb0a0'; g.save(); g.translate(ax, ay); g.rotate(d * Math.PI / 2); g.beginPath(); g.moveTo(0, -6); g.lineTo(6, 3); g.lineTo(-6, 3); g.fill(); g.restore(); } }
  if (phase === 'end' && outcome === 'win' && v.inH < 1 && phaseT < 2) for (let i = 0; i < 2; i++) { const tt = (phaseT * 0.8 + i * 0.5) % 1; g.fillStyle = `rgba(255,120,150,${1 - tt})`; heart(bx + (i - 0.5) * s * 0.5, by - s * 0.4 - tt * s * 0.8, s * 0.08); } }
  for (const v of vk) if (v.say && v.inH < 1) { const x = sx(v.x), y = sy(v.y) - ts * 0.42, fs = Math.max(12, Math.round(ts * 0.24)); g.font = `bold ${fs}px sans-serif`; const tw = g.measureText(v.say).width + 16, bx = Math.min(W - tw / 2 - 6, Math.max(tw / 2 + 6, x)), by = y - fs * 0.6;
    g.fillStyle = 'rgba(255,248,236,.95)'; rr(bx - tw / 2, by - fs, tw, fs * 1.55, 9); g.fill(); g.beginPath(); g.moveTo(x - 5, by + fs * 0.55 - 1); g.lineTo(x + 5, by + fs * 0.55 - 1); g.lineTo(x, by + fs * 0.55 + 6); g.fill(); g.fillStyle = '#3a2a40'; g.textAlign = 'center'; g.fillText(v.say, bx, by + fs * 0.25); } }
function gooseDraw(x, y, s, v) { const pk = v.peck * Math.abs(Math.sin(T * 14)), hk = v.honk;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y + s * 0.42, s * 0.42, s * 0.1, 0, 0, 7); g.fill();
  g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(x, y + s * 0.12, s * 0.42, s * 0.3, 0, 0, 7); g.fill(); g.fillStyle = '#ddd8cc'; g.beginPath(); g.ellipse(x + s * 0.08, y + s * 0.12, s * 0.24, s * 0.16, 0.2, 0, 7); g.fill();
  const hx = x - s * 0.22, hy = y - s * 0.32 + pk * s * 0.3 - hk * s * 0.08; g.strokeStyle = '#f4f1ea'; g.lineWidth = s * 0.14; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * 0.18, y); g.quadraticCurveTo(x - s * 0.32, y - s * 0.12, hx, hy); g.stroke(); g.lineCap = 'butt';
  g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(hx, hy, s * 0.12, 0, 7); g.fill(); g.fillStyle = '#f08a2a'; g.beginPath(); g.moveTo(hx - s * 0.1, hy - s * 0.03); g.lineTo(hx - s * 0.26 - hk * s * 0.04, hy + (hk ? -s * 0.05 : 0)); g.lineTo(hx - s * 0.1, hy + s * 0.05); g.fill();
  if (hk) { g.beginPath(); g.moveTo(hx - s * 0.1, hy + s * 0.02); g.lineTo(hx - s * 0.24, hy + s * 0.1); g.lineTo(hx - s * 0.1, hy + s * 0.06); g.fill(); g.strokeStyle = 'rgba(255,240,200,.8)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(hx - s * 0.3, hy, s * (0.15 + i * 0.1) * (1 + (1 - hk)), Math.PI * 0.75, Math.PI * 1.25); g.stroke(); } }
  g.fillStyle = '#1d2238'; g.beginPath(); g.arc(hx - s * 0.03, hy - s * 0.03, s * 0.025, 0, 7); g.fill(); g.strokeStyle = '#1d2238'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(hx - s * 0.08, hy - s * 0.1); g.lineTo(hx + s * 0.02, hy - s * 0.07); g.stroke(); }
function drawGeese() { for (const v of vg) { const s = ts * 0.7, x = sx(v.x), y = sy(v.y) - ts * 0.05; if (M.at(Math.round(v.y), Math.round(v.x)) === '~') { g.strokeStyle = 'rgba(200,230,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y + s * 0.3, s * (0.45 + (T % 1) * 0.15), s * 0.1, 0, 0, 7); g.stroke(); } gooseDraw(x, y, s, v); }
  if (phase === 'plan') for (const v of vg) { g.strokeStyle = 'rgba(255,120,100,.35)'; g.setLineDash([4, 4]); g.lineWidth = 2; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const r = v.q.r + a, c = v.q.c + b; if (r < 0 || c < 0 || r >= M.R || c >= M.C || M.at(r, c) === '#') continue; rr(ox + c * ts + 5, oy + r * ts + 5, ts - 10, ts - 10, ts * 0.14); g.stroke(); } g.setLineDash([]); } }
function heart(x, y, k) { g.beginPath(); g.moveTo(x, y + k); g.bezierCurveTo(x - k * 2, y - k * 0.4, x - k * 0.6, y - k * 1.8, x, y - k * 0.6); g.bezierCurveTo(x + k * 0.6, y - k * 1.8, x + k * 2, y - k * 0.4, x, y + k); g.fill(); }
function hover() { if (phase !== 'plan' || !sel || place[sel].length >= L.items[sel]) return; const a = 0.2 + 0.18 * Math.sin(T * 3), on = ITEMS[sel].on;
  for (let r = 0; r < M.R; r++) for (let c = 0; c < M.C; c++) if (M.at(r, c) === on && !Object.values(place).flat().some(p => p.r === r && p.c === c) && !L.kids.some(k => k.r === r && k.c === c)) { g.strokeStyle = `rgba(255,210,122,${a * 0.6})`; g.lineWidth = 1.5; rr(ox + c * ts + 4, oy + r * ts + 4, ts - 8, ts - 8, ts * 0.16); g.stroke(); } }
function portrait(c, t) { const o = c.getContext('2d'), gg = g, keep = { ts, ox, oy }; g = o; o.clearRect(0, 0, 120, 120); if (t === 'goose') gooseDraw(60, 64, 90, { peck: 0, honk: 0 }); else blob(60, 66, 92, t, { k: { i: 0, home: false }, mood: 'calm', look: { x: 0.3, y: 0.2 }, blink: 1, step: 0, chew: 0, wet: 0 }); g = gg; ({ ts, ox, oy } = keep); }

function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; requestAnimationFrame(frame); if (!M) return; update(dt);
  g.clearRect(0, 0, W, H); drawBoard(); for (const p of S.items.plank) itemDraw('plank', p); house(); M.posts.forEach(post);
  const items = phase === 'plan' ? place : S.items; for (const k of ['bread', 'fence', 'lamp']) for (const p of items[k]) itemDraw(k, p);
  darkness(dt); hover(); fireflies(dt); for (const p of items.lamp) itemDraw('lamp', p); M.posts.forEach(post); drawGeese(); drawKids(); }
requestAnimationFrame(frame);
window.__wh = { get S() { return S; }, get phase() { return phase; }, setLevel, place: (k, r, c) => { place[k].push({ r, c }); setPlan(); }, go: () => go.click() };
