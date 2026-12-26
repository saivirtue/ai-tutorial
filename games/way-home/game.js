// 回家的路：畫面和操作。規則在 sim.js，關卡在 levels.js
import { load, start, tick, run, lit, shyOk, nearGoose, ITEMS, KIDS, GOOSE_D } from './sim.js?v=14';
import { LEVELS, END, MORNINGS, CHAPTERS } from './levels.js?v=14';
import { createView } from './view3d.js?v=14';
import * as ART from './art.js?v=14';
import { openCrayon } from './crayon.js?v=12';
const HOUSE_IN = 7; // 第八晚的獵人小屋：可以進屋玩「大家畫的地圖」
const $ = id => document.getElementById(id);
const cv = $('cv'); const g = cv.getContext('2d'); const view = createView($('gl'));
let W = 0, H = 0, DPR = 1;

// ---------- 存檔 ----------
const KEY = 'way-home-road1'; // 一條連著的路（舊的十二關存檔不再用）
const SV = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || { done: [], at: 0, met: {}, place: {} }; } catch (e) { return { done: [], at: 0, met: {}, place: {} }; } })(); SV.place = SV.place || {}; SV.mdone = SV.mdone || [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) { /* 沒差 */ } };

// ---------- 一關的狀態 ----------
let hintN = 0, villageOn = false, justLit = -1;
let LV = 0, L = null, M = null, place = null, sel = null, S = null, phase = 'plan', phaseT = 0, tries = 0, tickT = 0, outcome = null;
const TICK = 0.36; let loopFrom = Infinity; // 輸的時候如果是在繞圈圈，繞圈那段快轉
let vk = [], vg = []; // 畫面上的小傢伙、大鵝（位置會內插）
// 畫面上的地圖：這一段 8 排，下面接著前一晚走過的路（前一段的第 2～7 排）
const ROOF = [0xc0503e, 0x4e7ec0, 0x6aa050, 0xc08a3a, 0x9a5ab0, 0x3aa0a0];
function shown() { if (!LV) return { M, opts: { roofs: { 0: ROOF[0] } } }; const P = load(LEVELS[LV - 1]), sh = (l, r0 = 2) => (l || []).filter(p => p.r >= r0).map(p => ({ r: p.r + 6, c: p.c }));
  const prevPlace = SV.place[LV - 1] || LEVELS[LV - 1].sol, extra = {}; for (const k of ['lamp', 'fence', 'plank']) extra[k] = [...sh(prevPlace[k]), ...sh(LEVELS[LV - 1].fixed?.[k], 2)];
  return { M: { ...M, R: 14, at: (r, c) => r < 8 ? M.at(r, c) : r < 14 ? P.at(r - 6, c) : '#', posts: [...M.posts, ...sh(P.posts)], lights: [...M.lights, ...sh(P.lights)] }, opts: { extra, roofs: { 0: ROOF[LV % 6], 6: ROOF[(LV - 1) % 6] } } }; }
let MO = -1, TR = null, missAt = null, swapSel = []; // swapSel：吃換換菇的兩個小傢伙（編號） // MO：現在是第幾個「早上的腳印」（-1＝晚上走路）
function setLevel(i, scroll) { if (villageOn) closeVillage(); MO = -1; missAt = null; LV = Math.max(0, Math.min(LEVELS.length - 1, i)); L = LEVELS[LV]; M = load(L); place = { lamp: [], bread: [], plank: [], fence: [] }; swapSel = []; tries = 0; hintN = 0; SV.at = LV; save(); hintUi();
  sel = Object.keys(L.items).find(k => L.items[k] > 0) || null; const d = shown(); view.build(d.M, L, d.opts); resize(); if (scroll) view.scrollFrom(6); setPlan(); buildTray(); levelCard(); if (!$('card').classList.contains('hide')) return; tell(L.story, 0); }
// 早上的腳印：只給腳印，猜昨晚東西放在哪
function setMorning(j) { if (villageOn) closeVillage(); MO = j; missAt = null; L = MORNINGS[j]; LV = L.after; M = load(L); place = { lamp: [], bread: [], plank: [], fence: [] }; swapSel = []; tries = 0; hintN = 0; hintUi();
  sel = Object.keys(L.items).find(k => L.items[k] > 0) || null; view.build(M, L, { roofs: { 0: ROOF[LV % 6] } }); resize(); const sol = {}; for (const k in L.sol) sol[k] = L.sol[k].map(([r, c]) => ({ r, c })); TR = trail(sol); setPlan(); buildTray(); }
function trail(pl) { const S2 = start(M, pl), st = []; const snap = () => st.push({ k: S2.kids.map(k => [k.r, k.c]), g: S2.geese.map(q => [q.r, q.c]) }); snap(); while (!S2.done) { tick(S2); snap(); } return { st, done: S2.done }; }
const pendingMorning = () => MORNINGS.findIndex((m, j) => m.after === LV && !SV.mdone.includes(j));
function nextLabel() { if (LV === LEVELS.length - 1) return '看看走過的路'; if (CHAPTERS[chapterOf(LV) + 1]?.from === LV + 1) return CHAPTERS[chapterOf(LV)].go; if (LV === HOUSE_IN && !SV.crayon) return '進屋看看'; if (pendingMorning() >= 0) return '天亮了'; return '隔天出發'; }
const fixedAt = (r, c) => Object.values(M.fixed).flat().some(p => p.r === r && p.c === c);
function withFixed(o) { const out = {}; for (const k in o) out[k] = [...o[k], ...(M.fixed[k] || [])]; return out; }
function placedAll() { const o = {}; for (const k in place) o[k] = place[k].map(p => ({ r: p.r, c: p.c })); if (swapSel.length === 2) o.swap = swapSel.slice(); return o; }
const placedN = k => k === 'swap' ? (swapSel.length === 2 ? 1 : 0) : place[k].length;
const chapterOf = i => CHAPTERS.filter(c => i >= c.from).length - 1;
const nm = k => KIDS[k.who || k.t].n;
function setPlan() { phase = 'plan'; phaseT = 0; outcome = null; S = start(M, placedAll());
  vk = S.kids.map(k => ({ k, x: k.c, y: k.r, fx: k.c, fy: k.r, mood: 'calm', say: null, sayT: 0, blink: 1 + Math.random() * 2, look: { x: 0, y: -1 }, step: 0, hop: 0, inH: 0, wet: 0, chew: 0 }));
  vg = S.geese.map(q => ({ q, x: q.c, y: q.r, fx: q.c, fy: q.r, peck: 0, honk: 0 }));
  go.textContent = MO >= 0 ? '對對看' : '出發'; go.classList.remove('calm'); trayUi(); $('sub').textContent = MO >= 0 ? `第 ${LV + 1} 晚之後的早上・${L.name}` : `${CHAPTERS[chapterOf(LV)].name}・第 ${LV + 1} 晚・走到${L.name}`;
  tell(tries || phaseT ? hintFor() : (L.story + leftNote() + '<br><small style="opacity:.7">' + hintFor().replace(/<br>.*/, '') + '</small>')); }
// 前一晚留下來的東西：開場講一聲
function leftNote() { const ks = Object.keys(M.fixed).filter(k => M.fixed[k].length); return ks.length ? `<br><small style="color:#ffd27a">昨晚放的${ks.map(k => ITEMS[k].n).join('、')}還留在下面</small>` : ''; }
function hintFor() { const k = sel && ITEMS[sel]; if (!sel) return '按「出發」'; const left = L.items[sel] - placedN(sel);
  if (sel === 'swap' && left > 0) return swapSel.length === 1 ? `再點另一個小傢伙，跟${nm(S.kids[swapSel[0]])}交換個性` : '點兩個小傢伙，讓他們吃換換菇<br><small style="opacity:.7">這一晚兩個人交換個性；再點一次可以取消</small>';
  if (Object.keys(L.items).every(x => placedN(x) >= L.items[x])) return MO >= 0 ? '東西都放好了，按「對對看」，看腳印對不對得上' : '東西都放好了，按「出發」看他們怎麼走';
  return left > 0 ? `點一格${k.on === '~' ? '水' : '草地'}，放下${k.n}<br><small style="opacity:.7">再點一次可以拿起來</small>` : `${k.n}放完了；點已經放的${k.n}可以拿起來`; }

// ---------- 畫面大小 ----------
const TOP = 86, BOT = 172;
function resize() { DPR = Math.min(2.5, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); view.resize(W, H, TOP, BOT); }
addEventListener('resize', resize);

// ---------- 聲音 ----------
let ac = null; const vol = 0.18;
function tone(f, d = 0.12, type = 'sine', v = 1, slide = 0, delay = 0) { if (!ac || SV.mute) return; const t0 = ac.currentTime + delay, o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f * slide), t0 + d);
  a.gain.setValueAtTime(0.0001, t0); a.gain.exponentialRampToValueAtTime(vol * v, t0 + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(a).connect(ac.destination); o.start(t0); o.stop(t0 + d + 0.05); }
function noise(d = 0.25, v = 0.5, f = 2500) { if (!ac || SV.mute) return; const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n); const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), a = ac.createGain(); src.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; a.gain.value = vol * v; src.connect(fl).connect(a).connect(ac.destination); src.start(); }
const PENTA = [523, 587, 659, 784, 880, 1046, 1175, 1318];
let ambT = 2, musT = 1, lastNote = 3;
function ambience(dt) { if (!ac || SV.mute || document.hidden) return;
  if ((ambT -= dt) <= 0) { ambT = 1.4 + Math.random() * 3; const f = 4200 + Math.random() * 800, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(f, 0.035, 'sine', 0.08, 1, i * 0.07); }
  if ((musT -= dt) <= 0) { musT = 1.6 + Math.random() * 1.4; lastNote = Math.max(0, Math.min(PENTA.length - 1, lastNote + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); tone(PENTA[lastNote], 1.6, 'triangle', 0.16); if (Math.random() < 0.3) tone(PENTA[lastNote] / 2, 2, 'sine', 0.12, 1, 0.02); } }
const sfx = {
  rustle: () => noise(0.35, 0.9, 3000),
  boop: (t) => { const f = t === 'bun' ? 330 : t === 'dash' ? 620 : 470; tone(f, 0.12, 'sine', 0.5, 1.5); tone(f * 1.5, 0.12, 'sine', 0.3, 1.3, 0.08); },
  chime: () => { tone(1046, 0.5, 'triangle', 0.4); tone(1318, 0.6, 'triangle', 0.3, 1, 0.1); },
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
function trayUi() { for (const b of bar.children) { const k = b.dataset.k, left = L.items[k] - placedN(k); b.classList.toggle('on', phase === 'plan' && sel === k); b.classList.toggle('used', left <= 0); b.querySelector('span').textContent = bar.children.length >= 3 ? `×${left}` : `${ITEMS[k].n} ×${left}`; } }

// ---------- 介紹卡：這一關有誰 ----------
function revealMoth() { const el = $('card'); el.querySelector('.in').innerHTML = `<h3>螢螢的秘密</h3><p class="story">你看出螢螢是怎麼走的了嗎？</p><div class="who grow"><canvas data-t="moth" width="120" height="120"></canvas><div><b>螢螢<em>知道了</em></b><p>${KIDS.moth.d2}</p></div></div><button>原來如此</button>`;
  for (const c of el.querySelectorAll('canvas[data-t]')) portrait(c, c.dataset.t); el.classList.remove('hide'); el.querySelector('button').onclick = () => el.classList.add('hide'); }
function levelCard(force) { const who = [...new Set(L.kids.map(k => k.t))], fresh = who.filter(t => !SV.met[t]), goose = (L.geese || []).length && !SV.met.goose, itemsNew = Object.keys(L.items).filter(k => L.items[k] && !SV.met['i_' + k]);
  const grown = who.filter(t => M.grow[t]), growNew = grown.filter(t => !SV.met['grow_' + t]);
  if (!force && !fresh.length && !goose && !itemsNew.length && !growNew.length) return; const el = $('card');
  el.querySelector('.in').innerHTML = `<h3>${MO >= 0 ? `早上・${L.name}` : `第 ${LV + 1} 晚・走到${L.name}`}</h3>` + (L.story ? `<p class="story">${L.story}${M.grow.shy && !SV.met.grow_shy ? '<br>（半暗的格子：長大的小怯敢走過去）' : ''}</p>` : '') + who.map(t => `<div class="who${growNew.includes(t) ? ' grow' : ''}"><canvas data-t="${t}" width="120" height="120"></canvas><div><b>${KIDS[t].n}${fresh.includes(t) ? '<em>新</em>' : growNew.includes(t) ? '<em>長大了</em>' : ''}</b><p>${t === 'moth' ? (SV.met.moth_known ? KIDS.moth.d2 : KIDS.moth.d) : grown.includes(t) ? KIDS[t].d2 : KIDS[t].d}${(L.geese || []).length ? KIDS[t].g : ''}</p></div></div>`).join('') +
    ((L.geese || []).length ? `<div class="who"><canvas data-t="goose" width="120" height="120"></canvas><div><b>大鵝${goose ? '<em>新</em>' : ''}</b><p>${GOOSE_D.replace('大鵝：', '')}</p></div></div>` : '') +
    `<div class="its">${Object.keys(L.items).filter(k => L.items[k]).map(k => `<span><canvas data-i="${k}" width="68" height="68"></canvas>${ITEMS[k].n} ×${L.items[k]}<small>${{ lamp: '照亮周圍一圈', bread: '饅頭和大鵝都想吃', plank: '放在水上，可以走過去', fence: '擋住路', swap: '點兩個小傢伙，這一晚交換個性' }[k]}</small></span>`).join('')}</div><button>好</button>`;
  for (const c of el.querySelectorAll('canvas[data-t]')) portrait(c, c.dataset.t); for (const c of el.querySelectorAll('canvas[data-i]')) ART.icon(c.getContext('2d'), c.dataset.i, 68);
  el.classList.remove('hide'); el.querySelector('button').onclick = () => { el.classList.add('hide'); for (const t of who) SV.met[t] = 1; if ((L.geese || []).length) SV.met.goose = 1; for (const k of itemsNew) SV.met['i_' + k] = 1; for (const t of growNew) SV.met['grow_' + t] = 1; save(); tell(hintFor()); }; }

// ---------- 輸入 ----------
const tileAt = (px, py) => view.tileAt(px, py);
const POKE = { moth: ['嘻嘻，好癢', '有光嗎？', '我會飛喔！', '亮晶晶～'], shy: ['嗚哇！', '不、不要嚇我……', '嘿嘿……', '這裡好暗喔'], bun: ['嗯？有吃的嗎？', '肚子咕嚕咕嚕', '呼～飽飽', '我不胖！'], dash: ['衝啊！', '幹嘛幹嘛？', '我最快！', '嘿！'] };
function poke(t) { // 點到小傢伙、大鵝、房子、樹：有反應就回傳 true
  const v = vk.find(v => !v.k.home && Math.round(v.x) === t.c && Math.round(v.y) === t.r); if (v) { v.jump = 1; sfx.boop(v.k.who === 'moth' ? 'dash' : v.k.who); if (phase !== 'run') bubble(v, POKE[v.k.who][Math.floor(Math.random() * 4)], 1.3); return true; }
  const q = vg.find(q => Math.round(q.x) === t.c && Math.round(q.y) === t.r); if (q) { q.honk = 1; sfx.honk(); return true; }
  const tt = M.at(t.r, t.c); if (tt === 'H' || tt === 'h') { view.poke(t.r, t.c); sfx.chime(); return true; } if (tt === '#' || tt === 'f') { view.poke(t.r, t.c); tt === '#' ? sfx.rustle() : sfx.chime(); return true; } return false; }
cv.addEventListener('pointerdown', e => { if (!$('card').classList.contains('hide') || villageOn) return; const t = tileAt(e.clientX, e.clientY); if (!t) return;
  if (phase === 'plan' && (sel === 'swap' || swapSel.length === 2)) { const v = vk.find(v => Math.round(v.x) === t.c && Math.round(v.y) === t.r); if (v && (sel === 'swap' || swapSel.includes(v.k.i))) { if (sel !== 'swap') { sel = 'swap'; trayUi(); } swapTap(v.k.i); return; } }
  if (poke(t) || phase !== 'plan') return;
  if (sel === 'swap') { tell(hintFor(), 0); return; }
  for (const k in place) { const i = place[k].findIndex(p => p.r === t.r && p.c === t.c); if (i >= 0) { place[k].splice(i, 1); sel = k; sfx.take(); lookAll(t); setPlan(); return; } }
  if (!sel) return; const it = ITEMS[sel], occ = L.kids.some(k => k.r === t.r && k.c === t.c) || (L.geese || []).some(q => q.r === t.r && q.c === t.c) || (L.lights || []).some(q => q.r === t.r && q.c === t.c);
  if (fixedAt(t.r, t.c)) { sfx.no(); tell('這是前一晚留下來的，拿不走了', 1800); return; }
  if (M.at(t.r, t.c) !== it.on || occ) { sfx.no(); tell(it.on === '~' ? '木板只能放在水上' : `${it.n}要放在空的草地上`, 1800); return; }
  if (place[sel].length >= L.items[sel]) place[sel].shift(); place[sel].push({ r: t.r, c: t.c, born: performance.now() }); sfx.place(); lookAll(t); react(sel, t);
  const nx = Object.keys(L.items).find(k => placedN(k) < L.items[k]); if (place[sel].length >= L.items[sel] && nx) sel = nx; setPlan(); });
function swapTap(i) { const at = swapSel.indexOf(i);
  if (at >= 0) { swapSel = swapSel.length === 2 ? [] : swapSel.filter(x => x !== i); sfx.take(); setPlan(); tell(hintFor()); return; }
  if (swapSel.length === 2) swapSel = []; if (swapSel.length === 1 && S.kids[swapSel[0]].t === S.kids[i].t) { sfx.no(); return; }
  swapSel.push(i); sfx.place(); setPlan();
  if (swapSel.length === 2) { swapSel.forEach((j, n) => { const v = vk[j]; v.jump = 1; if (!n) bubble(v, `我們換個性了！`, 1.8); }); const nx = Object.keys(L.items).find(k => placedN(k) < L.items[k]); if (nx) sel = nx; trayUi(); }
  tell(hintFor()); }
function lookAll(t) { for (const v of vk) v.look = { x: t.c - v.x, y: t.r - v.y }; }
function react(k, t) { const v = k === 'bread' ? vk.find(v => v.k.t === 'bun') : k === 'lamp' ? vk.find(v => v.k.t === 'shy') : null; if (v) bubble(v, k === 'bread' ? '麵、麵包！' : '亮、亮了……', 1.3); const m = k === 'lamp' && vk.find(v => v.k.t === 'moth'); if (m) bubble(m, '亮亮的！', 1.3); }
go.addEventListener('click', () => {
  if (phase === 'plan') { if (!$('card').classList.contains('hide')) return; phase = 'run'; phaseT = 0; tickT = 0.15; tries++; const pre = run(M, withFixed(placedAll())); loopFrom = pre.loopFrom ?? Infinity; go.textContent = '…'; go.classList.add('calm'); tell(''); trayUi(); return; }
  if (phase === 'end') { if (outcome === 'win' || outcome === 'match') { const t = go.textContent; if (t === '進屋看看') enterHouse(); else if (t === '天亮了') setMorning(pendingMorning()); else if (LV < LEVELS.length - 1) setLevel(LV + 1, true); else openVillage(); } else setPlan(); } });
function enterHouse(fromMap) { sfx.chime(); return window.__cr = openCrayon({ ART, sfx, onDone: done => { if (done) { SV.crayon = 1; save(); } if (!fromMap && phase === 'end') { go.textContent = nextLabel(); tell(done ? '爺爺把真正的地圖收好了。明天繼續走！' : '想玩的時候，路的地圖上點爺爺家的紙就能再進來'); } } }); }
function hintList() { const out = []; for (const k in L.sol) { if (k === 'swap') { out.push({ k, i: L.sol.swap[0], j: L.sol.swap[1], r: -9, c: -9 }); continue; } for (const [r, c] of L.sol[k]) out.push({ k, r, c }); } return out; }
const hintDone = h => h.k === 'swap' ? swapSel.length === 2 && swapSel.includes(h.i) && swapSel.includes(h.j) : place[h.k].some(p => p.r === h.r && p.c === h.c);
function hintUi() { $('hint').classList.toggle('hide', !(tries >= 1 && !SV.done.includes(LV) && hintN < hintList().length)); }
$('hint').addEventListener('click', () => { if (phase === 'run') return; const list = hintList(); const right = hintDone;
  while (hintN < list.length && right(list[hintN])) hintN++; if (hintN < list.length) hintN++; const h = list[hintN - 1];
  if (phase === 'end') setPlan(); tell(h && h.k === 'swap' ? `提示：讓${nm(S.kids[h.i])}和${nm(S.kids[h.j])}吃換換菇` : h ? `提示：${ITEMS[h.k].n}放在發光的那一格<br><small style="opacity:.7">一次只給一個，不夠再按</small>` : '', 3500); hintUi(); });
$('again').addEventListener('click', () => { if (phase === 'run') return; setPlan(); });
$('info').addEventListener('click', () => levelCard(true));
$('vil').addEventListener('click', () => { if (phase !== 'run') openVillage(); });
$('snd').addEventListener('click', () => { SV.mute = !SV.mute; save(); sndUi(); });
function sndUi() { $('snd').textContent = SV.mute ? '🔇' : '🔈'; }
sndUi();
$('start').addEventListener('click', () => { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } $('cover').classList.add('hide'); setLevel(SV.done.length ? Math.min(LEVELS.length - 1, Math.max(...SV.done) + 1) : 0); });
if (SV.done.length) $('start').textContent = '繼續走';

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
    if (e === 'stuck' && v) bubble(v, a.t === 'shy' ? '好黑……' : a.t === 'moth' ? '看不到光了……' : '過、過不去……', 1.6);
    if (e === 'move' && v && a.t === 'moth' && Math.random() < 0.18) bubble(v, '亮亮的！', 0.9); }
  if (S.t === loopFrom) { const d = vk.find(v => v.k.t === 'dash' && !v.k.home); if (d) bubble(d, '咦？又繞回來了？', 1.6); }
  if (S.done) finish(); }
function finish() { phase = 'end'; phaseT = 0; outcome = S.done; setTimeout(hintUi, 50);
  if (MO >= 0) { // 早上：比對腳印
    const mine = trail(withFixed(placedAll())), n = Math.max(mine.st.length, TR.st.length); let at = -1, who = null;
    for (let i = 0; i < n && at < 0; i++) { const a = mine.st[i], b = TR.st[i]; if (!a || !b) { at = Math.min(i, TR.st.length - 1); who = vk.find(v => !v.k.home)?.k.t || 'shy'; break; }
      a.k.forEach((p, j) => { if (at < 0 && (p[0] !== b.k[j][0] || p[1] !== b.k[j][1])) { at = i; who = S.kids[j].t; missAt = { r: b.k[j][0], c: b.k[j][1] }; } }); a.g.forEach((p, j) => { if (at < 0 && (p[0] !== b.g[j][0] || p[1] !== b.g[j][1])) { at = i; who = 'goose'; missAt = { r: b.g[j][0], c: b.g[j][1] }; } }); }
    if (at < 0) { outcome = 'match'; missAt = null; for (const v of vk) v.mood = 'happy'; setTimeout(sfx.win, 300); if (!SV.mdone.includes(MO)) SV.mdone.push(MO); save(); tell(`腳印全部對上了！昨晚就是這樣。${tries === 1 ? '一次就猜中。' : `猜了 ${tries} 次。`}`); go.textContent = '出發'; go.classList.remove('calm'); return; }
    outcome = 'miss'; setTimeout(sfx.no, 200); tell(`${who === 'goose' ? '大鵝' : KIDS[who].n}的腳印從紅圈那裡開始對不上<br><small style="opacity:.75">換個地方放，再對一次</small>`); go.textContent = '再試一次'; go.classList.remove('calm'); return; }
  if (S.done === 'win') { for (const v of vk) v.mood = 'happy'; setTimeout(sfx.win, 350); if (!SV.done.includes(LV)) { SV.done.push(LV); justLit = LV; } SV.place[LV] = placedAll(); save();
    const last = LV === LEVELS.length - 1, chEnd = CHAPTERS[chapterOf(LV) + 1]?.from === LV + 1; if (L.kids.some(k => k.t === 'moth') && !SV.met.moth_known) { SV.met.moth_known = 1; save(); setTimeout(revealMoth, 1400); }
    tell(last ? END : chEnd ? CHAPTERS[chapterOf(LV)].end : `大家在${L.name}過夜。${tries === 1 ? '一次就走到了。' : `試了 ${tries} 次。`}<br><small style="opacity:.75">你放的東西會留在路上</small>`); go.textContent = nextLabel(); go.classList.remove('calm'); if (go.textContent === '進屋看看') tell('獵人爺爺的桌上攤著幾張紙……<br><small style="opacity:.75">進屋看看</small>'); if (go.textContent === '天亮了') tell(`大家在${L.name}過夜。<br><small style="opacity:.75">早上起來，門口有一串腳印……</small>`); return; }
  setTimeout(sfx.cry, 300); const bad = []; for (const v of vk) { const k = v.k; if (k.home) continue; v.mood = 'cry';
    if (k.fail) { bad.push(`${nm(k)}${WHY[k.fail]}`); bubble(v, k.fail === 'water' ? '咕嚕……' : '嗚哇！', 2.2); }
    else if (k.t === 'dash' && S.ev.some(e => e[0] === 'loop')) bad.push(`${nm(k)}一直繞圈圈，停不下來，也回不了家`);
    else bad.push(k.t === 'shy' ? (M.grow.shy ? `${nm(k)}走到亮光旁邊，就不敢再往前了` : `${nm(k)}走到最後一塊亮的地方，就不敢再往前了`) : k.t === 'bun' ? `${nm(k)}走不過去了` : k.t === 'moth' ? `${nm(k)}三步內看不到光，停在原地了` : `${nm(k)}停住了`); }
  tell(`${bad.slice(0, 2).join('<br>')}<br><small style="opacity:.75">換個地方放，再試一次</small>`); go.textContent = '再試一次'; go.classList.remove('calm'); }

// ---------- 更新 ----------
let last = performance.now(), T = 0;
function update(dt) { T += dt; phaseT += dt;
  const TK = S && S.t >= loopFrom ? 0.22 : TICK; if (phase === 'run' && (tickT -= dt) <= 0) { tickT += TK; doTick(); }
  const p = phase === 'run' ? Math.max(0, Math.min(1, 1 - tickT / TK)) : 1, e = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
  for (const v of vk) { const k = v.k; v.x = v.fx + (k.c - v.fx) * e; v.y = v.fy + (k.r - v.fy) * e; if (phase !== 'plan') { v.fx = v.x === k.c ? k.c : v.fx; } v.walking = phase === 'run' && p < 1 && (Math.abs(k.c - v.fx) + Math.abs(k.r - v.fy) > 0) && !k.home; v.step += dt * (v.walking ? 5 : 0); v.seed = k.i;
    if (v.sayT > 0 && (v.sayT -= dt) <= 0) v.say = null; if ((v.blink -= dt) < -0.12) v.blink = 2 + Math.random() * 2.5; v.chew = Math.max(0, v.chew - dt * 1.2); v.wet = Math.max(0, v.wet - dt * 0.15);
    if (k.home) v.inH = Math.min(1, v.inH + dt * (p >= 1 ? 2.5 : 0));
    if (phase !== 'end') { const dark = k.t === 'shy' && [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => M.at(k.r + a, k.c + b) === '.' && !shyOk(S, k.r + a, k.c + b)), goose = nearGoose(S, k.r - 1, k.c) || nearGoose(S, k.r + 1, k.c) || nearGoose(S, k.r, k.c - 1) || nearGoose(S, k.r, k.c + 1);
      v.mood = k.stuck ? 'afraid' : (dark || (goose && k.t !== 'dash')) ? 'worried' : k.t === 'bun' && S.items.bread.length ? 'hungry' : 'calm'; }
    if (phase === 'end' && outcome === 'win') v.hop = Math.abs(Math.sin(phaseT * 6)) * (phaseT < 1.6 ? 1 : 0); else v.hop = 0; if (v.jump > 0) { v.jump = Math.max(0, v.jump - dt * 2.6); v.hop = Math.max(v.hop, Math.sin((1 - v.jump) * Math.PI) * 0.9); } }
  for (const v of vg) { v.x = v.fx + (v.q.c - v.fx) * e; v.y = v.fy + (v.q.r - v.fy) * e; v.peck = Math.max(0, v.peck - dt * 1.5); v.honk = Math.max(0, v.honk - dt * 0.8); }
  if (phase === 'plan' && phaseT > 7 && Math.random() < dt * 0.12) { const v = vk[Math.floor(Math.random() * vk.length)]; if (v && !v.say) bubble(v, IDLE[v.k.who][Math.floor(Math.random() * 3)], 1.8); }
}
const IDLE = { moth: ['亮晶晶的在哪裡？', '我家有好多光喔', '飛～飛～'], shy: ['好黑……', '那邊有東西嗎……', '想回家……'], bun: ['肚子餓了……', '有麵包嗎？', '家裡有晚餐嗎……'], dash: ['快點啦！', '我要衝了喔！', '還不走嗎？'] };

// ---------- 畫：3D 場景＋上面一層字（對話、名字、愛心） ----------
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function overlay() { g.clearRect(0, 0, W, H);
  for (let i = 0; i < 36; i++) { const x = (i * 97.3 % 1) * W, y = (i * 53.7 % 1) * 70 + 8; g.fillStyle = `rgba(255,240,210,${0.25 + 0.25 * Math.sin(T * 1.3 + i)})`; g.fillRect(x, y, 1.6, 1.6); }
  for (const v of vk) { if (v.inH >= 1 || !v.scr) continue; const s = v.scr, f = v.scrFoot;
    if (phase === 'plan') { g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.45)'; const nmv = nm(v.k), tw = g.measureText(nmv).width + 10; rr(f.x - tw / 2, f.y - 1, tw, 17, 8); g.fill(); g.fillStyle = '#fff6e8'; g.fillText(nmv, f.x, f.y + 12);
      if (v.k.t !== v.k.who) { const s2 = `像${KIDS[v.k.t].n}`, tw2 = g.measureText(s2).width + 10; g.fillStyle = 'rgba(120,60,170,.85)'; rr(f.x - tw2 / 2, f.y + 18, tw2, 17, 8); g.fill(); g.fillStyle = '#fff6e8'; g.fillText(s2, f.x, f.y + 31); }
      if (sel === 'swap' && swapSel.length === 1 && swapSel[0] === v.k.i) { g.strokeStyle = `rgba(200,140,255,${0.6 + 0.4 * Math.sin(T * 6)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(f.x, f.y - 6, 26, 12, 0, 0, 7); g.stroke(); }
      if (v.k.t === 'dash') { const d = v.k.dir, a = view.toScreen(v.x + [0, 0.7, 0, -0.7][d], v.y + [-1, 0, 0.7, 0][d], 0.02), b0 = view.toScreen(v.x, v.y, 0.1), ang = Math.atan2(a.y - b0.y, a.x - b0.x), bob = Math.sin(T * 5) * 2; g.save(); g.translate(a.x + Math.cos(ang) * bob, a.y + Math.sin(ang) * bob); g.rotate(ang); g.fillStyle = '#ff9a86'; g.strokeStyle = '#7a2a20'; g.lineWidth = 2; g.beginPath(); g.moveTo(9, 0); g.lineTo(-5, -7); g.lineTo(-5, 7); g.closePath(); g.stroke(); g.fill(); g.restore(); } }
    if (phase === 'end' && outcome === 'win' && phaseT < 2) for (let i = 0; i < 2; i++) { const tt = (phaseT * 0.8 + i * 0.5) % 1; g.fillStyle = `rgba(255,120,150,${1 - tt})`; ART.heart(g, s.x + (i - 0.5) * 18, s.y - tt * 30, 4); } }
  if (MO >= 0 && TR) footprints();
  if (phase === 'plan') hintList().slice(0, hintN).forEach(x => { if (hintDone(x)) return; if (x.k === 'swap') { for (const j of [x.i, x.j]) { const v = vk[j]; if (!v || !v.scr) continue; const b = Math.sin(T * 3) * 4; g.globalAlpha = 0.85; g.fillStyle = 'rgba(140,240,255,.25)'; g.beginPath(); g.arc(v.scr.x, v.scr.y - 34 + b, 18, 0, 7); g.fill(); g.drawImage(iconCache('swap'), v.scr.x - 16, v.scr.y - 50 + b, 32, 32); g.globalAlpha = 1; } return; } const q = view.toScreen(x.c, x.r, 0.55), b = Math.sin(T * 3) * 4; g.globalAlpha = 0.85; g.fillStyle = 'rgba(140,240,255,.25)'; g.beginPath(); g.arc(q.x, q.y + b, 22, 0, 7); g.fill(); g.drawImage(iconCache(x.k), q.x - 20, q.y - 20 + b, 40, 40); g.globalAlpha = 1; });
  for (const v of vk) if (v.say && v.inH < 1 && v.scr) { const x = v.scr.x, y = v.scr.y - 8, fs = 15; g.font = `bold ${fs}px sans-serif`; const tw = g.measureText(v.say).width + 18, bx = Math.min(W - tw / 2 - 6, Math.max(tw / 2 + 6, x)), by = y - fs * 0.6;
    g.fillStyle = 'rgba(255,248,236,.96)'; rr(bx - tw / 2, by - fs, tw, fs * 1.6, 10); g.fill(); g.beginPath(); g.moveTo(x - 5, by + fs * 0.6 - 1); g.lineTo(x + 5, by + fs * 0.6 - 1); g.lineTo(x, by + fs * 0.6 + 6); g.fill(); g.fillStyle = '#3a2a40'; g.textAlign = 'center'; g.fillText(v.say, bx, by + fs * 0.28); } }
const PRINT = { shy: '#9fd0ff', bun: '#ffd27a', dash: '#ff9a86', goose: '#f4f4f4' };
function footprints() { const draw = (list, t, j) => { for (let i = 1; i < list.length; i++) { const [r0, c0] = list[i - 1][j], [r1, c1] = list[i][j]; if (r0 === r1 && c0 === c1) continue; if (M.at(r1, c1) === 'H') continue;
      const a = view.toScreen(c0, r0, 0.02), b = view.toScreen(c1, r1, 0.02), ang = Math.atan2(b.y - a.y, b.x - a.x), x = b.x - Math.cos(ang) * 4, y = b.y - Math.sin(ang) * 4;
      g.save(); g.translate(x, y); g.rotate(ang + Math.PI / 2); g.globalAlpha = 0.85; g.fillStyle = PRINT[t]; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
      if (t === 'goose') { for (const sx of [-5, 5]) { g.beginPath(); g.moveTo(sx, -6); g.lineTo(sx - 4, 3); g.lineTo(sx + 4, 3); g.closePath(); g.fill(); g.stroke(); } }
      else for (const [sx, sy] of [[-4, -3], [4, 3]]) { g.beginPath(); g.ellipse(sx, sy, 2.6, 4, 0, 0, 7); g.fill(); g.stroke(); }
      g.restore(); } };
  const ks = TR.st.map(s => s.k), gs = TR.st.map(s => s.g); S.kids.forEach((k, j) => draw(ks, k.t, j)); S.geese.forEach((q, j) => draw(gs, 'goose', j)); g.globalAlpha = 1;
  if (missAt && phase === 'end') { const q = view.toScreen(missAt.c, missAt.r, 0.02); g.strokeStyle = `rgba(255,80,70,${0.6 + 0.4 * Math.sin(T * 7)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(q.x, q.y, 22, 13, 0, 0, 7); g.stroke(); } }
const ICON = {}; function iconCache(k) { if (!ICON[k]) { const c = document.createElement('canvas'); c.width = c.height = 80; ART.icon(c.getContext('2d'), k, 80); ICON[k] = c; } return ICON[k]; }
function hoverSet() { const h = new Set(); if (phase !== 'plan' || !sel || sel === 'swap' || place[sel].length >= L.items[sel]) return h; const on = ITEMS[sel].on, used = Object.values(place).flat();
  for (let r = 0; r < M.R; r++) for (let c = 0; c < M.C; c++) if (M.at(r, c) === on && !used.some(p => p.r === r && p.c === c) && !L.kids.some(k => k.r === r && k.c === c) && !(L.geese || []).some(q => q.r === r && q.c === c) && !M.lights.some(q => q.r === r && q.c === c) && !fixedAt(r, c)) h.add(r * M.C + c); return h; }
function hintSet() { const h = new Set(); if (phase !== 'plan') return h; hintList().slice(0, hintN).forEach(x => { if (x.k !== 'swap' && !hintDone(x)) h.add(x.r * M.C + x.c); }); return h; }
function gooseZone() { const z = new Set(); if (phase !== 'plan') return z; for (const v of vg) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const r = v.q.r + a, c = v.q.c + b; if (r < 0 || c < 0 || r >= M.R || c >= M.C) continue; const t = M.at(r, c); if (t === '.' || t === '~') z.add(r * M.C + c); } return z; }
function portrait(c, t) { const o = c.getContext('2d'); o.clearRect(0, 0, 120, 120); if (t === 'goose') ART.goose(o, 60, 62, 90, { peck: 0, honk: 0 }, 0); else ART.kid(o, 60, 64, 88, t, { mood: 'calm', look: { x: 0.3, y: 0.2 }, blink: 1, step: 0, chew: 0, wet: 0 }, 0); }

function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; requestAnimationFrame(frame); ambience(dt); if (villageOn) { T += dt; drawVillage(dt); return; } if (!M) return; update(dt);
  const items = phase === 'plan' ? withFixed(place) : S.items;
  view.render({ T, dt, items, vk, vg, dark: L.kids.some(k => k.t === 'shy'), lit: (r, c) => lit(S, r, c), near: M.grow.shy ? (r, c) => shyOk(S, r, c) : null, hover: hoverSet(), gooseZone: gooseZone(), hint: hintSet(), win: phase === 'end' && outcome === 'win', homeCount: vk.filter(v => v.k.home).length });
  overlay(); }
requestAnimationFrame(frame);

// ---------- 小村子：選關，過一關亮一間 ----------
const vcv = $('vcv'), vx = vcv.getContext('2d'); let houses = [], vilT = 0, vilChimed = false, mapY = 0, mapMax = 0, drag = null;
// 地圖上房子旁邊的小入口（紙、太陽）：放在路的外面、跟名字相反的那一邊
const iconX = h => { const ts = MT(), x0 = (W - ts * 6) / 2; return h.x < W / 2 ? x0 - 20 : x0 + ts * 6 + 20; };
const unlocked = i => i === 0 || SV.done.includes(i) || SV.done.includes(i - 1); // 路是連著的：一晚一晚往前走
// 整條路：第 i 段第 r 排 → 全部的第 (N-1-i)*6+r 排（最下面是第一晚）
const MT = () => Math.min(26, (W - 150) / 6), MAPTOP = 190, gRow = (i, r) => (LEVELS.length - 1 - i) * 6 + r;
function layoutVillage() { vcv.width = W * DPR; vcv.height = H * DPR; vx.setTransform(DPR, 0, 0, DPR, 0, 0); const ts = MT(), x0 = (W - ts * 6) / 2;
  houses = LEVELS.map((lv, i) => { const M2 = load(lv); return { i, x: x0 + (M2.home.c + 0.5) * ts, gy: MAPTOP + (gRow(i, M2.home.r) + 0.5) * ts, kids: [...new Set(lv.kids.map(k => k.t))] }; });
  mapMax = Math.max(0, MAPTOP + (gRow(0, 7) + 1) * ts + 150 - H); }
function openVillage() { villageOn = true; vilT = 0; vilChimed = false; $('village').classList.remove('hide'); tell(''); layoutVillage(); const n = SV.done.length;
  const focus = houses[Math.min(LEVELS.length - 1, justLit >= 0 ? justLit : n)]; mapY = Math.max(0, Math.min(mapMax, focus.gy - H * 0.45));
  $('vsub').textContent = n >= LEVELS.length ? `走到河的盡頭了・往上看，整條路都是你點亮的` : `${CHAPTERS[chapterOf(Math.min(n, LEVELS.length - 1))].name}　走了 ${n} 晚・上下滑動看整條路`; }
function closeVillage() { villageOn = false; justLit = -1; $('village').classList.add('hide'); }
vcv.addEventListener('pointerdown', e => { drag = { y: e.clientY, m: mapY, moved: false }; });
vcv.addEventListener('pointermove', e => { if (!drag) return; const d = e.clientY - drag.y; if (Math.abs(d) > 6) drag.moved = true; if (drag.moved) mapY = Math.max(0, Math.min(mapMax, drag.m - d)); });
vcv.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.moved) return; const hp = houses[HOUSE_IN]; if (hp && SV.done.includes(HOUSE_IN) && Math.hypot(iconX(hp) - e.clientX, hp.gy - mapY - e.clientY) < 24) { closeVillage(); enterHouse(true); return; }
    const mj = MORNINGS.findIndex(m => { const hp2 = houses[m.after]; return hp2 && SV.done.includes(m.after) && Math.hypot(iconX(hp2) - e.clientX, hp2.gy - mapY - e.clientY) < 24; }); if (mj >= 0) { sfx.place(); setMorning(mj); return; } const h = houses.find(h => Math.hypot(h.x - e.clientX, h.gy - mapY - e.clientY) < 30); if (!h) return; if (!unlocked(h.i)) { sfx.no(); return; } sfx.place(); closeVillage(); setLevel(h.i); });
function drawVillage(dt) { const g = vx, ts = MT(), x0 = (W - ts * 6) / 2, N = LEVELS.length; vilT += dt; g.clearRect(0, 0, W, H);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1c1a3c'); sky.addColorStop(1, '#14241f'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.save(); g.translate(0, -mapY);
  // 最上面：遠遠的村子（第二章）
  for (let k = 0; k < 7; k++) { const x = W * (0.12 + k * 0.13), y = MAPTOP - 40 - (k % 2) * 10; g.fillStyle = '#2a2650'; g.fillRect(x - 12, y - 12, 24, 14); g.beginPath(); g.moveTo(x - 15, y - 11); g.lineTo(x, y - 24); g.lineTo(x + 15, y - 11); g.fill(); g.fillStyle = `rgba(255,214,120,${0.5 + 0.2 * Math.sin(T * 2 + k)})`; g.fillRect(x - 4, y - 8, 7, 6); }
  g.font = '12px sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,246,232,.55)'; g.fillText(`村子（第${['一', '二', '三', '四'][CHAPTERS.length]}章）`, W / 2, MAPTOP - 70);
  // 兩邊的樹林
  for (let r = -3; r < gRow(0, 7) + 6; r++) for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const x = side < 0 ? x0 - 14 - k * 20 - (r * 7 % 5) : x0 + ts * 6 + 14 + k * 20 + (r * 5 % 7), y = MAPTOP + r * ts + (k * 9 % ts); g.fillStyle = ['#1d3a2e', '#24463a', '#1a3328'][(r + k) % 3]; g.beginPath(); g.arc(x, y, 11 + (r * k % 4), 0, 7); g.fill(); }
  const segOf = gr => { const out = []; for (let i = 0; i < N; i++) { const r = gr - gRow(i, 0); if (r >= 0 && r < 8) out.push([i, r]); } return out; };
  for (let gr = 0; gr <= gRow(0, 7); gr++) { const [i, r] = segOf(gr).sort((a, b) => a[0] - b[0])[0], lv = LEVELS[i], M2 = load(lv), seen = unlocked(i), y = MAPTOP + gr * ts;
    for (let c = 0; c < 6; c++) { const t = M2.at(r, c), x = x0 + c * ts; g.globalAlpha = seen ? 1 : 0.25;
      g.fillStyle = t === '~' ? '#2f5d8a' : t === '#' ? '#1c3a2c' : '#4c6a3c'; g.fillRect(x, y, ts + 0.5, ts + 0.5);
      if (t === '#') { g.fillStyle = (r + c) % 2 ? '#2c5a3c' : '#275034'; g.beginPath(); g.arc(x + ts / 2, y + ts / 2, ts * 0.42, 0, 7); g.fill(); }
      if (t === 'f') { g.fillStyle = '#6a4a30'; g.fillRect(x + ts / 2 - 1.5, y + 4, 3, ts - 8); g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(x + ts / 2, y + 5, 3, 0, 7); g.fill(); }
      g.globalAlpha = 1; } }
  // 光：走過的那幾晚，燈、路燈、住過的房子會亮
  g.globalCompositeOperation = 'lighter';
  const glow = (x, y, rad, a) => { const gl = g.createRadialGradient(x, y, 1, x, y, rad); gl.addColorStop(0, `rgba(255,200,110,${a})`); gl.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gl; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
  for (let i = 0; i < N; i++) { if (!SV.done.includes(i)) continue; const lv = LEVELS[i], M2 = load(lv), pl = SV.place[i] || {}, Y = r => MAPTOP + (gRow(i, r) + 0.5) * ts, Xc = c => x0 + (c + 0.5) * ts;
    for (const p of M2.posts) if (p.r < 6 || i === 0) glow(Xc(p.c), Y(p.r), ts * 1.6, 0.35);
    for (const p of pl.lamp || []) glow(Xc(p.c), Y(p.r), ts * 2, 0.5 + 0.08 * Math.sin(T * 3 + p.c)); }
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < N; i++) { if (!SV.done.includes(i)) continue; const pl = SV.place[i] || {}; for (const k of ['lamp', 'fence', 'plank']) for (const p of pl[k] || []) { const x = x0 + (p.c + 0.5) * ts, y = MAPTOP + (gRow(i, p.r) + 0.5) * ts; g.drawImage(iconCache(k), x - ts * 0.4, y - ts * 0.4, ts * 0.8, ts * 0.8); } }
  // 章節的小木牌
  CHAPTERS.forEach(ch => { const y = MAPTOP + (gRow(ch.from, 7) + 0.6) * ts, x = x0 + ts * 6 + 36; g.fillStyle = '#6a4a30'; g.fillRect(x - 2, y - 4, 4, 22); g.fillStyle = '#c8a06a'; g.beginPath(); g.roundRect(x - 30, y - 18, 60, 18, 4); g.fill(); g.fillStyle = '#3a2410'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(ch.name, x, y - 5); });
  // 每晚住的地方
  const next = Math.min(N - 1, SV.done.length);
  for (const h of houses) { const done = SV.done.includes(h.i), open = unlocked(h.i), x = h.x, y = h.gy + ts * 0.3, w = ts * 0.9, hh = ts * 0.6, burst = h.i === justLit ? Math.min(1, vilT / 1.2) : 1;
    if (h.i === justLit && vilT > 0.5 && !vilChimed) { vilChimed = true; sfx.win(); }
    if (done) { g.globalCompositeOperation = 'lighter'; glow(x, y - hh / 2, ts * 2.4 * (h.i === justLit ? 0.5 + burst * 0.5 : 1), 0.45 * burst); g.globalCompositeOperation = 'source-over'; }
    else if (open) { g.strokeStyle = `rgba(255,214,120,${0.4 + 0.3 * Math.sin(T * 3)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, ts * 0.9 + Math.sin(T * 3) * 2, ts * 0.35, 0, 0, 7); g.stroke(); }
    g.globalAlpha = open ? 1 : 0.4; g.fillStyle = '#8a5e40'; g.fillRect(x - w / 2, y - hh, w, hh); g.fillStyle = '#' + ROOF[h.i % 6].toString(16).padStart(6, '0'); g.beginPath(); g.moveTo(x - w * 0.65, y - hh + 1); g.lineTo(x, y - hh - ts * 0.45); g.lineTo(x + w * 0.65, y - hh + 1); g.fill();
    g.fillStyle = done ? `rgba(255,214,120,${0.6 + 0.4 * burst})` : '#1a1730'; g.fillRect(x - 3, y - hh * 0.6, 6, hh * 0.6); g.globalAlpha = 1;
    const right = h.x < W / 2; g.font = `bold 12px sans-serif`; g.textAlign = right ? 'left' : 'right'; g.fillStyle = open ? 'rgba(255,246,232,.92)' : 'rgba(255,246,232,.35)';
    const lx = right ? x0 + ts * 6 + 8 : x0 - 8; g.fillText(`第${h.i + 1}晚`, lx, h.gy - 2); g.font = '12px sans-serif'; g.fillText(LEVELS[h.i].name, lx, h.gy + 13); }
  { const hp = houses[HOUSE_IN]; if (hp && SV.done.includes(HOUSE_IN)) { const px = iconX(hp), py = hp.gy, b = Math.sin(T * 3) * 2; g.save(); g.translate(px, py + b); g.rotate(-0.12); g.fillStyle = '#f6efdf'; g.fillRect(-13, -10, 26, 20); g.strokeStyle = '#c0503e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-8, 4); g.lineTo(-2, -4); g.lineTo(4, 2); g.lineTo(9, -5); g.stroke(); g.restore(); if (!SV.crayon) { g.fillStyle = `rgba(255,214,120,${0.5 + 0.4 * Math.sin(T * 4)})`; g.beginPath(); g.arc(px + 12, py - 10, 4, 0, 7); g.fill(); } } }
  MORNINGS.forEach((m, j) => { const hp = houses[m.after]; if (!hp || !SV.done.includes(m.after)) return; const px = iconX(hp), py = hp.gy; g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(px, py, 7, 0, 7); g.fill(); g.strokeStyle = '#ffd24a'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + T * 0.4; g.beginPath(); g.moveTo(px + Math.cos(a) * 10, py + Math.sin(a) * 10); g.lineTo(px + Math.cos(a) * 13, py + Math.sin(a) * 13); g.stroke(); }
    if (!SV.mdone.includes(j)) { g.fillStyle = `rgba(255,255,255,${0.5 + 0.4 * Math.sin(T * 4)})`; g.beginPath(); g.arc(px + 12, py - 10, 3.5, 0, 7); g.fill(); } });
  // 小傢伙站在下一晚要出發的地方
  { const lv = LEVELS[next]; const kids = SV.done.length >= N ? [] : lv.kids; kids.forEach((k, j) => { const x = x0 + (k.c + 0.5) * ts, y = MAPTOP + (gRow(next, k.r) + 0.5) * ts, hop = Math.abs(Math.sin(T * 2.4 + j)) * 3; ART.kid(g, x, y - hop, ts * 1.1, k.t, { mood: 'calm', look: { x: 0, y: -1 }, blink: 1, step: 0, chew: 0, wet: 0, seed: j }, T); }); }
  if (SV.done.length >= N) { const h = houses[N - 1], who = LEVELS[N - 1].kids.map(k => k.t); who.forEach((t, j) => ART.kid(g, h.x + (j - (who.length - 1) / 2) * ts * 0.9, h.gy - ts * 1.2 - Math.abs(Math.sin(T * 3 + j)) * 4, ts * 1.1, t, { mood: 'happy', look: { x: 0, y: -1 }, blink: 1, step: 0, chew: 0, wet: 0, seed: j }, T)); }
  g.restore();
  // 上下的淡出
  const fade = (y0, y1, a0, a1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, `rgba(20,20,44,${a0})`); gr.addColorStop(1, `rgba(20,20,44,${a1})`); g.fillStyle = gr; g.fillRect(0, y0, W, y1 - y0); };
  fade(0, 110, 0.95, 0); }
addEventListener('resize', () => { if (villageOn) layoutVillage(); });
window.__wh = { get S() { return S; }, get village() { return villageOn; }, openVillage, houses: () => houses, enterHouse, setMorning, get MO() { return MO; }, get outcome() { return outcome; }, get LV() { return LV; }, L: () => L, scr: (r, c) => view.toScreen(c, r, 0), get phase() { return phase; }, setLevel, place: (k, r, c) => { place[k].push({ r, c }); setPlan(); }, go: () => go.click() };
