// 餘燼帝國：操作、介面、主迴圈。規則在 rules.js，畫面在 view.js，電腦對手在 ai.js。
import * as R from './rules.js';
import { View, FIRE, RING } from './view.js';
import { WALL, wallAt, wallsOf, canWall, closest, mid } from './walls.js';
import { newMind, think, MOODS } from './ai.js';
import { patrol, assign, isAuto, canRoam, stateOf, known } from './auto.js';
import { sound } from './sound.js';
import { createDuo } from './duo.js';
import { createLog, KEEP, ALL } from './log.js';
const $ = id => document.getElementById(id), VERSION = '0.31';
const KEY = 'ember-empire-save-v1', PREF = 'ember-empire-pref', store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { const txt = JSON.stringify(v); for (;;) try { return localStorage.setItem(k, txt); } catch { if (!log.room()) return; /* 滿了：先刪最舊的遊玩紀錄，存檔比較重要；真的存不了也能玩 */ } }, del(k) { try { localStorage.removeItem(k); } catch { /* 沒差 */ } } };
const pref = { me: 'keep', foe: 'bone', map: 0, diff: 1, snd: true, q: 2, taught: false, ...store.get(PREF) }, savePref = () => store.set(PREF, pref);
const I = { // 線條圖示
  wood: '<path d="M4 8h12a3 3 0 0 1 0 6H4zM8 14h11M4 14v5h12a3 3 0 0 0 3-3v-2"/><circle cx="16" cy="11" r=".6"/>', iron: '<path d="M7 9h10l3 8H4zM9 9l2-4h4l2 4"/>', ember: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 3 2 3 4 1-2 2-5 1-9z"/>',
  shield: '<path d="M12 3l7 2.5V11c0 5-3.5 8-7 10-3.500-2-7-5-7-10V5.500zM12 3v18M5 10h14"/>', bow: '<path d="M4 6c5-2 11-2 16 0M4 6l8 7 8-7M12 3v18M9.500 18h5"/>', axe: '<path d="M7 21L16 5M12 4c3-2 7-1 8 3-2 0-4 1-5 4-3-1-5-3-3-7z"/>', snuff: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11zM9 15a3 3 0 0 0 3 3"/>',
  lumber: '<path d="M3 20L12 9l9 11M7.500 14.500h9M12 9V4M9 6l3-2 3 2"/>', forge: '<path d="M4 8h13c0 3-2 5-5 5v3h3v4H7v-4h2v-3c-3 0-5-2-5-5zM17 8h3"/>', barracks: '<path d="M3 20L12 5l9 15zM12 5V2h5M10 20l2-6 2 6"/>', tower: '<path d="M8 21l1-11h6l1 11M7 10h10V6H7zM7 6V3M12 6V3M17 6V3M9 15h6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4l12 8-12 8z"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', all: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1 1M17 17l1 1M18 6l-1 1M7 17l-1 1"/>', moon: '<path d="M19 14A8 8 0 1 1 10 5a6 6 0 0 0 9 9z"/>',
  beacon: '<path d="M9 21l1-12h4l1 12zM8 9h8M12 6V3M6 5L4 4M18 5l2-1M6 21h12"/>',
  shrine: '<path d="M4 21h16M6 21v-8h12v8M4 13l8-6 8 6M12 6c1.500-1 1.500-2.500 0-4-1.500 1.500-1.500 3 0 4zM12 20c1.800-1.200 1.800-3 0-4.500-1.800 1.500-1.800 3.300 0 4.500z"/>', crypt: '<path d="M5 21V10a7 7 0 0 1 14 0v11zM3 21h18M12 8v7M9.500 10.500h5"/>', warcamp: '<path d="M3 21L12 7l9 14zM12 7V2M12 2l6 2-6 2M9 21l3-6 3 6M2 16l3 1M22 16l-3 1"/>',
  saw: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.500"/><path d="M12 6V2l3 4M18 12h4l-4 3M12 18v4l-3-4M6 12H2l4-3"/>', cellar: '<path d="M3 20v-6a9 9 0 0 1 18 0v6zM3 20h18"/><circle cx="9" cy="16.500" r="2"/><circle cx="15" cy="16.500" r="2"/><circle cx="12" cy="12.500" r="2"/>',
  bellows: '<path d="M3 7l12 3v4L3 17zM15 11h6v2h-6M7 8v8M11 9v6"/>', armory: '<path d="M8 3L3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c-1 3-7 3-8 0zM12 11v6M9 14h6"/>', drill: '<circle cx="12" cy="11" r="8"/><circle cx="12" cy="11" r="4"/><path d="M12 11l8-8M8 18l-2 4M16 18l2 4"/>', veteran: '<path d="M12 3l2.600 5.600 6 .700-4.500 4.100 1.300 6.100L12 16.400 6.600 19.500l1.300-6.100L3.400 9.300l6-.700z"/>',
  ballista: '<path d="M3 15c3-9 15-9 18 0M3 15h18M12 21V3M9 6l3-3 3 3"/>', lens: '<path d="M8 21l1-9h6l1 9M8 12V7h8v5zM7 7l5-4 5 4M4 8L1 7M4 11l-3 1M20 8l3-1M20 11l3 1"/>',
  wall: '<path d="M3 20V8h3v3h3V8h6v3h3V8h3v12zM3 15h18M8 15v5M14 15v5M11 11v4"/>',
  far: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', keep: '<path d="M12 21a5 5 0 0 1-5-5c0-3 2-4 3-7 1 1.500 2 2 2 4 1-1 1.500-2 1.500-3.500 2 2 3.500 4 3.500 6.500a5 5 0 0 1-5 5zM12 2v3M4 6l2 2M20 6l-2 2"/>', bone: '<path d="M19 14A8 8 0 1 1 10 5a6 6 0 0 0 9 9zM16 4h4M18 2v4"/>', orc: '<path d="M8 21l3-10M8 11h6M11 10c-3-2-2-5 0-8 1 2 4 4 3 6-.500 1.500-1.500 2-3 2zM16 14h5M15 18h6"/>',
  long: '<path d="M12 4v10M8 20h8M12 14a3 3 0 1 0 0 6M5 9l2 1M19 9l-2 1"/>', temper: '<path d="M5 19L17 7l2-3-3 2L4 18zM8 13l3 3"/>', blaze: '<path d="M7 20c-3-3-2-7 1-10 0 2 1 3 2 3 0-4 1-7 4-10 0 5 5 7 4 13-1 3-3 4-5 4"/>', heir: '<circle cx="8" cy="7" r="3"/><circle cx="17" cy="9" r="2.500"/><path d="M3 20c0-5 2-7 5-7s5 2 5 7M14 14c4-1 6 2 6 6"/>',
}, ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
// 兵種徽章：地圖上、隊伍列、練兵選單都用同一個圖和顏色，和模型背的大裝備一致
const UI = { shield: ['#3f7fe8', 'M12 2L20 5V11C20 17 16 20.500 12 22.500C8 20.500 4 17 4 11V5Z'], bow: ['#c98a08', 'M12 .5L16 6H13.200V13H19C18 10.500 16.500 8.500 14.500 7.500L16.500 5.500C20 7.500 22 11 22.500 15.300H13.200V23.500H10.800V15.300H1.500C2 11 4 7.500 7.500 5.500L9.500 7.500C7.500 8.500 6 10.500 5 13H10.800V6H8Z'], axe: ['#d93a26', 'M4.800 23L2 20.300L14 6L17 8.700ZM10.500 5C13.500 .5 19 .3 23.500 5C24.500 10 23 14.500 19.500 18C19.300 13.500 16.500 10 10.500 9Z'], snuff: ['#12a5c8', 'M12 1.500C16 7 20 11 20 15.500A8 7.500 0 0 1 4 15.500C4 11 8 7 12 1.500Z'], hkeep: ['#e08a10', 'M9 1H15V4H17L19 8V18L17 21H7L5 18V8L7 4H9ZM12 7.5C13 10 15.500 11.500 15.500 14.500A3.500 3.500 0 0 1 8.500 14.500C8.500 12.500 10.500 11 12 7.500Z'], hbone: ['#1f7a45', 'M2 8L6 12L9 3L12 10L15 3L18 12L22 8L20 17H4ZM4 19H20V22H4Z'], horc: ['#c22a78', 'M3 3H21V12H14V23H10V12H3Z'],
  tall: ['#3f7fe8', 'M5 0H19L20.500 2V22L19 24H5L3.500 22V2ZM10.800 4V10H7V12.500H10.800V20H13.200V12.500H17V10H13.200V4Z'], spike: ['#3f7fe8', 'M12 -1L14.500 5L21 2L18.500 8.500L25 12L18.500 15.500L21 22L14.500 19L12 25L9.500 19L3 22L5.500 15.500L-1 12L5.500 8.500L3 2L9.500 5Z'],
  fire: ['#c98a08', 'M12 -1C13 3 18.500 5 18.500 10.500A6.500 6.500 0 0 1 5.500 10.500C5.500 7.500 7.500 6 8.500 3.500C10 4.500 10.800 5.500 11 7C12 5 12.500 2 12 -1ZM10.700 17H13.300V25H10.700Z'], multi: ['#c98a08', 'M6 0L10 6.500H7.400V24H4.600V6.500H2ZM18 0L22 6.500H19.400V24H16.600V6.500H14Z'],
  ram: ['#d93a26', 'M1 21L9.500 12.500L12 15L3.500 23.500ZM6.500 6.500L8.500 4.500L20 16L18 18ZM10 3L13.500 -.5L24.500 10.500L21 14Z'], whirl: ['#d93a26', 'M4 -1C1 2 1 7 4 10C6 8 8.500 7 10.700 6.700V17.300C8.500 17 6 16 4 14C1 17 1 22 4 25C7 22 17 22 20 25C23 22 23 17 20 14C18 16 15.500 17 13.300 17.300V6.700C15.500 7 18 8 20 10C23 7 23 2 20 -1C17 2 7 2 4 -1Z'] };
// 進化過的兵：同一個底色，圖案換成新武器。arm＝這一隊現在該畫哪一種；kn＝兵種叫什麼
const arm = q => R.look(S, q), now = (own, k) => S.form?.[own]?.[k] || k, kn = q => R.UNIT[q.k].n + (arm(q) !== q.k ? '・' + R.EVO[q.k][arm(q)].n : '');
const ub = (k, c = '') => `<svg class="ub ${c}" viewBox="-5 -5 34 34" aria-hidden="true" style="background:${UI[k][0]}"><path d="${UI[k][1]}"/></svg>`, UP = {}; for (const k in UI) UP[k] = new Path2D(UI[k][1]); // h 開頭的是三族英雄

let S = null, mind = null, V = null, paused = true, playing = false, open = null, W = 0, H = 0, uiT = 0, saveT = 0, seen = {}, bubbles = [], msgs = [], auto = '', rush = null, barT = null, shown = '';
const ui = { sel: new Set(), glow: [], marks: [], slot: new Map(), pos: new Map(), multi: false, aim: null, touch: null, last: new Set(), shift: false }, me = () => S.side[0], ov = $('ov'), cx = ov.getContext('2d'), mini = $('mini'), mc = mini.getContext('2d');
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, mySq = () => S.squads.filter(q => q.own === 0), hex = c => '#' + c.toString(16).padStart(6, '0'), foeN = () => R.FACTION[S.fac[1]].n, color = (own, a) => '#' + FIRE[S.fac[own]][a].toString(16).padStart(6, '0');
const place = R.postName;
// 每一隊有固定的號碼：地圖上的徽章、下方隊伍列、訊息、鍵盤都用同一個。有人倒下就空著，不會重排
const num = id => { if (S.squads.some(q => q.id === id && R.isHero(q))) return '★'; if (!ui.slot.has(id)) { const used = new Set(ui.slot.values()); let i = 0; while (used.has(i)) i++; ui.slot.set(id, i); } return ui.slot.get(id) + 1; }, who = q => q.trait === 'lead' || R.UNIT[q.k]?.hero ? q.name : `${num(q.id)} 號${q.name}`;
// 遊玩紀錄（log.js）：rec＝遊戲裡發生的事，did＝遊戲怎麼理解玩家剛才那一下
const log = createLog({ version: VERSION, ls: () => localStorage, state: () => ({ t: S?.t || 0, sel: S ? [...ui.sel].filter(i => R.squad(S, i)).map(num).sort() : [], cam: { x: V.at.x, z: V.at.z, q: V.zoom } }) }), rec = log.line, did = log.did;
const sid = s => `${s.id} ${s.own < 0 ? '冷火堆（' + R.LAND[s.land] + '）' : (s.own ? '對方的' : '我的') + place(s)}`, nums = ids => { const H = ids.map(i => R.squad(S, i)).find(q => q && R.isHero(q)), N = ids.filter(i => i !== H?.id).map(num).sort(); return [H && H.name, N.length && N.join(',') + ' 號'].filter(Boolean).join('和'); };
let sumT = 0; // 每半分鐘記一次兩邊的狀況
const summary = () => { sumT = S.t; const p = me(); rec(`狀況：木柴 ${Math.floor(p.wood)}、鐵 ${Math.floor(p.iron)}、餘燼 ${Math.floor(p.ember)}；` + [0, 1].map(o => `${o ? '對方' : '我方'} ${R.lit(S, o).length} 座 ${S.squads.filter(q => q.own === o).length} 隊 第 ${S.side[o].age + 1} 階`).join('，')); smooth(); };
// 順不順也記下來，玩家說會卡時才分得出是手機畫不動還是網路停頓
let lag = { n: 0, t: 0, big: 0, max: 0 }, woke = false;
const stall = raw => { lag.n++; lag.t += raw; if (raw > .1) lag.big++; lag.max = Math.max(lag.max, raw); };
function smooth() { const L = lag; lag = { n: 0, t: 0, big: 0, max: 0 }; if (L.n < 30) return; rec(`順不順：每秒 ${Math.round(L.n / L.t)} 格，頓 ${L.big} 次，最久 ${L.max.toFixed(2)} 秒，畫質 ${V.q}${duo.on ? `，${duo.lag()}` : ''}`); }
// 撞到才說的規則：同一句一場只說一次
const tip = (k, t, at, kind = 'bad') => { if (seen['tip_' + k]) return; seen['tip_' + k] = 1; toast(t, kind, at); rec('提示：' + t); };

// ---------- 開局、存檔 ----------
function start(saved, given, rest) { // given：連線對戰的局面；rest：接回打到一半的那場
  fightT = -9; outro = null; document.body.classList.remove('over', 'told'); ui.sel.clear(); ui.slot = new Map(saved?.slot); ui.multi = false; ui.touch = null; ui.aim = undo = null; bubbles = []; msgs = []; rush = barT = null; open = null;
  if (saved) { S = saved.S; seen = saved.seen || {}; S.ev = []; S.shots = []; } else if (given) { S = given; seen = {}; } else { S = R.newGame((Date.now() ^ Math.random() * 1e9) >>> 0, pref.diff, { map: pref.map, fac: [pref.me, pref.foe] }); S.mood = any(Object.keys(MOODS).filter(k => k !== pref.mood)); pref.mood = S.mood; savePref(); seen = {}; }
  sumT = S.t; log.begin(duo.on ? 'g' + duo.gid : saved?.log || Date.now().toString(36), `${duo.on ? `連線對戰（${duo.host ? '房主' : '客人'}）` : '跟電腦打'}：${R.FACTION[S.fac[0]].n}對${foeN()}，${R.MAPS[S.map].n}${duo.on ? '' : `，${['輕鬆', '普通', '困難'][S.diff]}，對手${MOODS[S.mood]?.n || ''}`}　畫面 ${innerWidth}×${innerHeight}，${matchMedia('(pointer:coarse)').matches ? '手指' : '滑鼠'}`, saved?.hist?.slice());
  sound.begin(S.fac[0], S.fac[1], !saved && !rest); V.reset(); document.documentElement.style.setProperty('--foe', hex(FIRE[S.fac[1]][1]));
  mind = newMind('smart', S.mood); mind.t = S.t; mind.next = S.t + 1; mind.wait = S.t + (saved ? 15 : [130, 85, 55][S.diff]);
  look(); zoomTo = 0; $('far').innerHTML = ic('far'); playing = true; document.body.classList.remove('menu'); for (const k of ['title', 'menu', 'end', 'pick']) $(k).classList.remove('on'); setPause(false, true); shown = ''; refresh(true); if (!saved && !rest) opening();
}
const save = () => { if (playing && S && !S.over && !duo.on) store.set(KEY, { S: { ...S, ev: [], shots: [] }, log: log.cur?.id, seen, slot: [...ui.slot] }); };
function toTitle(keep) { log.end('中途離開'); if (keep !== true) duo.quit(); sound.title(); endCine(); outro = null; document.body.classList.remove('over', 'told'); playing = false; paused = true; document.body.classList.add('menu'); for (const k of ['menu', 'end', 'pick']) $(k).classList.remove('on'); $('title').classList.add('on'); const s = store.get(KEY); $('bCont').hidden = !(s && s.S && [1, 2, 3].includes(s.S.v)); logBtn(); demo(); }
// 平常的起始視角。獸人的前線離家遠，要一次看到兩邊
function look() { const f = S.fac[0] === 'orc' && S.t < 5; V.at.set(0, 0, homeZ() - (f ? 11 : 6)); V.zoom = f ? 1.6 : 1.22; }
const homeZ = () => R.site(S, 'h').z;
// 片頭：先看對方的英雄，再看自己的英雄，各說一句他怎麼打；碰一下就跳過
let cine = null, outro = null;
function opening() { cine = { t: 0, side: -1 }; document.body.classList.add('cine'); film(0); }
function heroCard(own) { const u = R.UNIT['h' + S.fac[own]]; $('card').innerHTML = `<span><i style="color:${own ? 'var(--foe)' : color(0, 0)}">${own ? '對手' : '你'}　${R.FACTION[S.fac[own]].n}${own && MOODS[S.mood] ? '・' + MOODS[S.mood].n : ''}</i></span><b>${u.n}</b><span class="call">${own ? u.d : u.call}</span>`; }
function endCine() { if (!cine) return; cine = null; document.body.classList.remove('cine'); look(); if (MOODS[S.mood]) toast(`這次的對手${MOODS[S.mood].n}：${MOODS[S.mood].d}`, 'bad', R.site(S, 'H')); }
function film(dt) {
  if (cine) { cine.t += dt; const t = cine.t, f = R.hero(S, 1), m = R.hero(S, 0), e = (a, b) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, k = e(2.3, 4), z = e(6.3, 7.5), side = t < 3.1 ? 1 : 0; if (cine.side !== side) { cine.side = side; heroCard(side); }
    const hx = f.x + (m.x - f.x) * k, hz = f.z + (m.z - f.z) * k + .5; look(); const L = { x: V.at.x, z: V.at.z, q: V.zoom }; V.at.set(hx + (L.x - hx) * z, 0, hz + (L.z - hz) * z); V.zoom = .42 + Math.sin(k * Math.PI) * .7 + (L.q - .42) * z; if (t > 7.6) endCine(); }
  if (outro) { outro.t += dt; const k = Math.min(1, outro.t / 11), e = 1 - (1 - k) ** 3; V.zoom = outro.z + (1.7 - outro.z) * e; V.at.z = outro.at + (outro.to - outro.at) * e; // 片尾：鏡頭慢慢拉遠，贏家的火一座座噴出火星
    if ((outro.n += dt) > .45 && outro.t < 14) { outro.n = 0; const L = R.lit(S, S.over.win), s = L[Math.random() * L.length | 0]; if (s) V.burst(s.x, 2.5, s.z, 16, FIRE[S.fac[S.over.win]][S.side[S.over.win].age], 6, 1); } }
}
function demo(fac = [pref.me, pref.foe], map = pref.map) { S = R.newGame(4, 1, { fac, map }); V.reset(); ui.glow = []; ui.sel.clear(); // 選陣營時，兩邊的英雄就站在標題上面
  S.squads = [0, 1].map(o => Object.assign(R.hero(S, o), { x: o ? 2.6 : -3.2, z: homeZ() - 9, face: o ? -.35 : .35 })); V.at.set(0, 0, homeZ() - 2.5); V.zoom = .52; }
function setPause(p, quiet) { if (!quiet && duo.on) return p !== paused && duo.pause(p); paused = p; // 連線時由房主決定，等他回話
  $('bPause').innerHTML = ic(p ? 'play' : 'pause'); $('bPause').setAttribute('aria-label', p ? '繼續' : '暫停'); }

// ---------- 事件：提示、泡泡、聲音、紀錄 ----------
// 上方只有一條。toast＝排隊說一句；玩家自己按出來的（auto 是空的）馬上說，遊戲自己發生的只說要緊的和第一次遇到的
// ids＝寫著「點這裡」的訊息，點了會直接選到那幾隊
const SAY = new Set(['evolve', 'evoturn', 'out', 'raiseb', 'shine', 'power', 'weak', 'grow', 'age', 'relic', 'turn', 'fade', 'next', 'spy2']);
function toast(t, kind = '', at, ids) { if (auto && !auto.ok && Object.keys(seen).length === auto.n) return; const m = { t, kind, at, ids, left: auto ? 3.5 : 4, old: 0, now: !auto }; if (m.now) msgs = [m, ...msgs.filter(o => !o.now)]; else msgs.push(m); while (msgs.length > 3) msgs.splice(msgs[0].now ? 1 : 0, 1); drawBar(); }
// 現在最要緊的是什麼：大篝火或燈塔被打＞現在可以打＞別的據點被打＞斷線＞訊息＞燈塔倒數
const day = () => !S.cyc.night && !S.cyc.warned, fitN = () => mySq().filter(q => !R.isHero(q) && !q.rest && q.hp > q.max * .5).length;
function rushing() { // 對方剛倒兩隊以上、天還亮著、自己有四隊以上能打，才叫人出門；出現之後撐到時間到
  const c = !S.over && day() && R.chance(S, 0); if (!c || c.left < 2) return rush = null; if (!rush && (c.left < 8 || fitN() < 4)) return null;
  const mine = R.lit(S, 0), d = s => Math.min(...mine.map(m => R.dist(m, s))), L = R.lit(S, 1).filter(s => s.type !== 'home'), keep = rush && L.find(s => s.id === rush.id), t = keep || L.sort((a, b) => d(a) + (a.type === 'tower') * 8 - d(b) - (b.type === 'tower') * 8)[0] || R.site(S, 'H');
  if (!rush) { sound.play('good0', .7); rec(`現在可以打：對方剛倒 ${c.n} 隊，建議 ${sid(t)}`); } return rush = { id: t.id, left: c.left, max: Math.max(rush?.max || 0, c.left), n: R.waits(S, 1).length };
}
// 火夠旺、材料也夠，卻還沒蓋大燈塔：平常沒事時提醒，點了直接打開那座塔
function lightUp() { const B = R.BEACON, p = me(); if (p.age < B.age || R.beacon(S, 0) || p.wood < B.wood || p.iron < B.iron || p.ember < B.ember) return null; const h = R.site(S, 'h'), s = R.lit(S, 0).filter(s => R.canBeacon(S, 0, s)).sort((a, b) => R.dist(a, h) - R.dist(b, h))[0]; return s && { k: 'good', t: `可以蓋大燈塔了，守 ${mmss(B.hold)} 就贏`, at: s, open: s.id }; }
function drawBar() {
  if (!playing || !S || S.over) return; const w = rushing(), c = S.cyc, bc = S.sites.filter(s => s.type === 'beacon').sort((a, b) => b.own - a.own)[0], big = s => s.type === 'home' || s.type === 'beacon';
  const hit = R.lit(S, 0).filter(s => S.t - s.hurt < 4 && s.hurt > 0).sort((a, b) => big(b) - big(a) || a.fire / R.fireMax(S, a) - b.fire / R.fireMax(S, b)), cut = R.lit(S, 0).filter(s => !s.linked && !s.solo && s.type !== 'warcamp' && s.busy <= 0), m = msgs[0];
  const A = hit[0] && { k: 'bad', t: `${place(hit[0])}被打${hit.length > 1 ? `　另 ${hit.length - 1} 座` : ''}`, at: hit[0], p: hit[0].fire / R.fireMax(S, hit[0]) }, N = w && { k: 'now', t: '現在可以打' + (A ? '' : `　對方少 ${w.n} 隊`), at: R.site(S, w.id), p: w.left / w.max, rush: 1 }, M = m && { k: m.kind, t: m.t, at: m.at, ids: m.ids, m };
  const foeP = S.side[1].powT > 0, B = bc && { k: bc.own ? 'bad' : 'good', t: `${bc.own ? foeN() : '你'}的燈塔　${bc.busy > 0 ? `蓋 ${Math.ceil(bc.busy)} 秒` : mmss(Math.max(0, R.BEACON.hold - (bc.hold || 0)))}${bc.busy <= 0 && (R.contested(S, bc) || !bc.linked) ? '　停住了' : ''}`, at: bc }, P = foeP && { k: 'bad', t: `${foeN()}${R.POWER[S.fac[1]].n}　${Math.ceil(S.side[1].powT)} 秒` };
  const top = (m?.now && M) || (hit[0] && big(hit[0]) && A) || N || A || (cut[0] && { k: 'bad', t: `${cut.length > 1 ? ` ${cut.length} 座據點` : place(cut[0])}斷線了`.trim(), at: cut[0] }) || M || P || B || lightUp() || null;
  const say = $('say'), side = $('side'); if (M && top === M) m.on = true; else if (m) m.on = false;
  say.hidden = !top; if (top) { if (say.className !== top.k) say.className = top.k || ''; if (say.children[1].textContent !== top.t) say.children[1].textContent = top.t; say.children[0].style.width = top.p === undefined ? '0' : top.p * 100 + '%'; }
  // 右邊的小格：要緊的事沒排上左邊時放這裡，再來是燈塔，平常是日夜
  const z = top && top.rush && A ? { k: 'bad', i: 'ember', t: place(hit[0]) + '被打', at: hit[0] } : bc && top !== B ? { k: bc.own ? 'bad' : 'good', i: 'beacon', t: bc.busy > 0 ? Math.ceil(bc.busy) + ' 秒' : mmss(Math.max(0, R.BEACON.hold - (bc.hold || 0))), at: bc } : { k: c.night ? 'night' : c.warned ? 'warn' : '', i: c.night ? 'moon' : 'sun', t: (c.night ? '天亮 ' : '入夜 ') + mmss(Math.max(0, c.next - S.t)) };
  if (side.className !== z.k) side.className = z.k; still(side, ic(z.i) + '<span></span>', [z.t]); barT = { say: top, side: z };
}
// 點這一條只會移動鏡頭（或選到訊息裡說的隊伍），絕不會點到後面的地圖。按下去那一刻寫的是什麼，就照什麼做
let barDown = null; $('bar').addEventListener('pointerdown', () => { barDown = barT; });
for (const k of ['say', 'side']) $(k).onclick = () => { const o = (barDown || barT)?.[k]; barDown = null; if (!o || !playing || S.over) return; const at = o.at; if (at) { pan = null; zoomTo = 0; vel.x = vel.z = 0; V.at.x = at.x; V.at.z = at.z + 4; did(`鏡頭到「${o.t}」`); sound.play('click0', .4); } if (o.ids && !ui.sel.size) { close(); for (const i of o.ids) if (R.squad(S, i)) ui.sel.add(i); } if (o.open) { open = { id: o.open }; shown = ''; } if (o.m) msgs = msgs.filter(x => x !== o.m); refresh(); };
const LINE = { retreat: ['先退一下！', '撐不住了，回火邊', '活著才有下一次'], back: ['我好了，再來', '暖和多了'], chase: ['別跑！', '追上去！', '一個都別放過'], help: ['撐住，我來了！', '有人在打他們！'], greed: ['地上那個，我要', '別浪費了'], patrol: ['這邊沒事了，我去巡邏'], post: ['打完了，我回去守著'], next: ['下一座！', '順路，再來一座'], bring: ['我帶水過去！'], scout: ['我去看看他們在幹嘛'] };
const LINEO = { chase: ['吼！追！'], retreat: ['痛！退！'], back: ['再打！'], help: ['吼——！'], greed: ['我的！'], patrol: ['沒架打，走走'], post: ['打完，回去站'], next: ['還沒搶夠！'], bring: ['水來了！'], scout: ['去偷看！'] }, talk = q => q.fac === 'orc' ? LINEO : q.fac === 'bone' ? LINE1 : LINE;
const LINE1 = { chase: ['喀喀喀！'], retreat: ['火……'], back: ['喀。'], help: ['喀喀！'], greed: ['亮亮的……'], patrol: ['喀，巡邏'], post: ['喀，回去守'], next: ['喀，下一座'], bring: ['水……喀'], scout: ['喀……偷看'] }, any = a => a[Math.random() * a.length | 0];
function events() {
  duo.tap(S);
  const list = S.ev; S.ev = []; const bunch = (t, own) => list.filter(o => o.t === t && o.own === own); for (const e of list) try { // 先清空：有一件出錯也不會每一格都卡在同一件
    const s = e.id && S.idx[e.id] !== undefined ? R.site(S, e.id) : null, q = typeof e.id === 'number' ? R.squad(S, e.id) : null, mine = e.own === 0;
    auto = { ok: SAY.has(e.t) || e.t === 'born' && !seen.born || e.t === 'die' && mine && R.UNIT[e.k].hero || e.t === 'hero' && mine || e.t === 'cut' && !mine, n: Object.keys(seen).length };
    switch (e.t) {
      case 'send': if (mine) { sound.play('chop0', .5); rec(`派人去點 ${s.id}（${R.POST[e.type].n}）`); } break;
      case 'lit': if (mine) { sound.play('ignite', .6); sound.jing('lit', .6); toast(`${place(s)}點起來了`, 'good', s); rec(`${s.id} 點亮：${place(s)}`); } else if (!seen.foeLit) { seen.foeLit = 1; toast(`遠處亮起${foeN()}的火`, '', s); } break;
      case 'wall': if (mine) { sound.play('chop0', .5); rec(`${s.id} 築牆`); } break;
      case 'walled': if (mine) { sound.play('thud0', .5); toast(`${place(s)}前面的牆築好了`, 'good', s); } else if (!seen.wall) { seen.wall = 1; toast(`${foeN()}築牆了。可以從後面繞進去，或派巨斧去拆`, '', s); } break;
      case 'ram': if (mine) { sound.play('clash0', .5); toast(`${place(s)}的牆正在被拆！`, 'bad', e); } break;
      case 'breach': V.burst(e.x, 1, e.z, 34, 0xb09a80, 6, .7); if (e.broke) { sound.play('thud0', .7); toast(mine ? '牆被打破了' : `打破${foeN()}的牆了`, mine ? 'bad' : 'good', e); rec(`${mine ? '我方' : foeN()} ${e.id} 的牆被打破`); } break;
      case 'loot': if (mine) toast(`遺跡裡找到 ${e.n} 餘燼`, 'good', s); break;
      case 'convert': if (mine) { sound.play('chop0', .5); rec(`${s.id} 改成 ${R.POST[e.type].n}`); } break;
      case 'upgrade': if (mine) { sound.play('chop0', .5); rec(`${s.id} 升級：${R.UPGRADE[s.type]?.[e.up]?.n}`); } break;
      case 'upgraded': if (mine) { sound.play('good0', .5); V.burst(s.x, 2, s.z, 22, FIRE[S.fac[0]][1], 5, .4); toast(`${place(s)}蓋好了`, 'good', s); } else if (!seen.foeUp && R.seen(S, 0, s)) { seen.foeUp = 1; toast(`${foeN()}把據點升級成${place(s)}了`, '', s); } break;
      case 'evolve': { const E = R.EVO[e.k][e.o]; if (mine) { sound.play('anvil0', .6); sound.jing('age', .6); for (const q of mySq()) if (q.k === e.k) V.burst(q.x, 2, q.z, 16, FIRE[S.fac[0]][1], 4, .35); toast(`${R.UNIT[e.k].n}換上${E.n}：${E.d}`, 'good'); rec(`進化：${R.UNIT[e.k].n}換${E.n}`); } break; }
      case 'evoturn': if (mine) { const n = R.EVO[e.k][e.o].n; toast(e.on ? `鐵礦接回來了，${R.UNIT[e.k].n}又拿起${n}` : `少了一座鐵礦，${R.UNIT[e.k].n}的${n}暫時不能用`, e.on ? 'good' : 'bad'); rec(`${n}${e.on ? '恢復' : '失效'}`); } break;
      case 'train': if (mine) { sound.play('anvil0', .35); rec('練 ' + R.UNIT[e.k].n); } break;
      case 'born': if (mine && q) { sound.jing('born', .6); toast(`${who(q)}帶${R.UNIT[q.k].n}報到，${seen.born ? `個性${R.TRAIT[q.trait].n}` : '會自己去巡邏；點他可以改派，或改成駐守'}`, 'good', q); seen.born = 1; } break;
      case 'quench': if (mine) { const g = S.fac[0] === 'keep' && R.hero(S, 0), ok = g && R.warded(S, s); sound.play('hiss', .55, 1, 3); sound.jing('alarm', .7, 14); toast(ok ? `${place(s)}被潑水，${g.name}擋著，火滅得很慢` : `${place(s)}的火被潑水了！${g ? isAuto(g) ? `${g.name}趕過去了` : `快請${g.name}過去` : ''}`, ok ? 'good' : 'bad', s); }
        else if (R.warded(S, s) && !seen.gran) { seen.gran = 1; toast(`${R.UNIT.hkeep.n}守著那座，火滅得很慢。先打倒她，或換一座打`, 'bad', s); } break;
      case 'gnaw': if (mine) { sound.play('whisper0', .5, 1, 3); toast(`黑影在啃${place(s)}的火`, 'night', s); } break;
      case 'out': { if (!e.dark) V.gags.won(S, 1 - e.own, s); const n = place({ type: e.type }); V.burst(s.x, 1, s.z, 26, 0x8898a8, 4, .8); sound.play('hiss', .6); if (mine) { sound.jing('lost', .8); V.shake = .4; toast(`${n}熄了`, 'bad', s); } else { sound.play('good0', .5); toast(`滅掉${foeN()}的${n}`, 'good', s); } rec(`${mine ? '我方' : foeN()} ${s.id} ${n} 熄滅`); break; }
      case 'cut': { const L = bunch('cut', e.own), many = L.length > 1 ? ` ${L.length} 座據點` : place(s); rec(`${mine ? '我方' : foeN()} ${s.id} 斷線`); if (L[0] === e) toast(mine ? `${many.trim()}斷線了，那邊的兵會變弱` : `${foeN()}的${many}斷線了，趁現在打`, mine ? 'bad' : 'good', s); break; }
      case 'relink': { const L = bunch('relink', e.own); rec(`${mine ? '我方' : foeN()} ${s.id} 接回`); if (mine && L[0] === e) toast(L.length > 1 ? `${L.length} 座據點接回來了` : `${place(s)}接回來了`, 'good', s); break; }
      case 'wdie': if (mine) toast('點火人在路上被殺了', 'bad', s); break;
      case 'giveup': if (mine) toast('那裡接不過去了，點火人回來了，拿回 25 木柴', '', s); break;
      case 'dusk': sound.jing('dusk', .85); if (!seen.dusk) seen.dusk = 1, toast('天快黑了，把人叫回火邊', 'night'); break;
      case 'night': sound.play('doom0', .6, .8); toast(`第 ${e.n} 個長夜`, 'night'); rec(`第 ${e.n} 個長夜`); break;
      case 'dawn': sound.jing('dawn', .8); toast('天亮了', 'good'); break;
      case 'grow': sound.play('power1', .5); if (mine) { rec('開始升級：' + R.AGE[e.age].opts[e.opt][0]); toast('火暗下來了，守住這一段', 'night'); } else { toast(`${foeN()}的火變暗了，現在正好打過去！`, 'good', R.site(S, 'H')); rec(foeN() + '開始升級'); } break;
      case 'age': if (mine) { sound.jing('age', .9); toast(`火變成${R.AGE[e.age].n}了`, 'good'); V.burst(0, 3, homeZ(), 40, FIRE[S.fac[0]][e.age], 9, .5); if (e.age === 2) toast(`另一種贏法：把地圖中段的瞭望塔改建成大燈塔，守滿 ${mmss(R.BEACON.hold)}`, 'good'); } else sound.play('power1', .5), toast(`${foeN()}的火變亮了`, 'bad'); rec(`${mine ? '我方' : foeN()}升到第 ${e.age + 1} 階`); break;
      case 'next': if (mine) { toast(`順路再打${place(s)}。不想打就點隊伍改派`, 'good', s); rec(`自己接著打 ${s.id}`); } break;
      case 'weak': if (mine && q) { sound.play('no0', .4); toast(`${who(q)}駐守中，快撐不住了。點這裡改派`, 'bad', q, [q.id]); rec(`${q.name}駐守中，快撐不住`); } break;
      case 'idle': if (mine) { const L = e.ids.filter(i => R.squad(S, i)); if (L.length) { toast(`${L.map(num).sort().join('、')} 號守了很久都沒事。想改成巡邏，點這裡`, '', R.squad(S, L[0]), L); rec(`提醒：${L.map(num).join('、')} 號駐守很久`); } } break;
      case 'spy': if (mine) { const [n, d] = R.AGE[e.age].opts[e.opt]; toast(`看清楚了，${foeN()}選了「${n}」：${d}`, 'bad', R.site(S, 'H')); rec(`偵察到${foeN()}的${n}`); } break;
      case 'spy2': if (mine) { toast(`${foeN()}快要升級了。等他們的火一變暗，就打過去`, 'good', R.site(S, 'H')); rec(`偵察到${foeN()}快升級`); } break;
      case 'carry': if (mine && q) toast(`${who(q)}扛起古老火種，正往家裡搬`, 'good', q); else toast(`${foeN()}搬走了一顆古老火種`, 'bad', q); rec((mine ? '我方' : foeN()) + '扛起火種'); break;
      case 'relic': mine ? sound.jing('relic', .85) : sound.play('power1', .5); toast(mine ? '古老火種到家了，會一直產出餘燼' : `${foeN()}把古老火種搬回家了`, mine ? 'good' : 'bad'); rec((mine ? '我方' : foeN()) + '火種到家'); break;
      case 'drop': toast('古老火種掉在地上了', ''); break;
      case 'pick': if (mine) { sound.play('coins0', .3); bubbles.push({ x: e.x, z: e.z, txt: `+${e.n} 餘燼`, t: 1.6, up: 1 }); } break;
      case 'chat': if (q && (e.own === 0 || R.visible(S, q))) bubbles = bubbles.filter(b => b.id !== q.id).concat({ id: q.id, txt: any(talk(q)[e.k]), t: 2.8 }); if (mine && q) rec(`${q.name}（${R.TRAIT[q.trait].n}）自己決定：${{ retreat: '撤退', back: '歸隊', chase: '追擊', help: '去幫忙', greed: '去撿餘燼', patrol: '去巡邏', post: '回去駐守', scout: '去偵察', next: '打下一座', bring: '去滅火' }[e.k]}`); break;
      case 'die': sound.play(mine ? 'thud0' : 'bone0', .5); if (R.UNIT[e.k].hero) { sound.jing(mine ? 'lost' : 'join', .8); toast(mine ? `${e.name}倒下了，${Math.ceil(me().back || R.REFILL)} 秒後回來` : `打倒${e.name}了！他們暫時用不了${R.POWER[S.fac[1]].n}`, mine ? 'bad' : 'good', e); if (mine) { ui.sel.delete(e.id); if (!ui.sel.size) unsel(); } rec(`${e.name}倒下`); } else if (mine) { toast(`${who(e)}那隊沒了`, 'bad', e); ui.sel.delete(e.id); if (!ui.sel.size) unsel(); rec(`${e.name}（${R.UNIT[e.k].n}）倒下`); } break;
      case 'power': { const P = R.POWER[e.f], at = { own: e.own }; sound.play(e.f === 'bone' ? 'doom0' : 'power1', .7); if (R.visible(S, { ...at, own: e.own, x: e.x, z: e.z }) || mine) { V.burst(e.x, 3, e.z, 40, FIRE[e.f][1], 9, .5); V.wave(e.x, e.z, 34, FIRE[e.f][1], 1.4); V.shake = .5; } bubbles.push({ id: R.hero(S, e.own)?.id, txt: P.n + '！', t: 2.8 }); toast(mine ? `${P.n}！${{ keep: '所有的火都旺起來了', bone: '對手的火光縮小了，快打過去', orc: '每一隊都扛起火來了' }[e.f]}` : `${foeN()}用了${P.n}：${{ keep: '他們的火現在很難滅', bone: '你的火光縮小了，先把人叫回來', orc: '他們帶著火衝過來了' }[e.f]}`, mine ? 'good' : 'bad'); rec(`${mine ? '我方' : foeN()}用${P.n}`); break; }
      case 'smash': if (R.visible(S, { own: e.own, x: e.x, z: e.z })) { V.wave(e.x, e.z, 4.5, 0xff8ac0, .35); V.burst(e.x, .4, e.z, 5, 0xc8a090, 4, .3); } break;
      case 'drain': if (mine) { sound.jing('alarm', .7, 14); toast(`${R.UNIT.hbone.n}在吸${place(s)}的火！`, 'bad', s); } else if (!seen.drain) { seen.drain = 1; toast(`${R.UNIT.hbone.n}在吸他們的火了`, 'good', s); } break;
      case 'hero': toast(mine ? `${q.name}回來了` : `${foeN()}的${q.name}回來了`, mine ? 'good' : 'bad', mine ? q : undefined); break;
      case 'rise': V.gags.rise(e.id); V.burst(R.site(S, e.at2).x, 1, R.site(S, e.at2).z, 22, 0x54e07a, 4, .4); if (mine && q) toast(`${who(q)}從墓穴爬起來了`, 'good', q); else if (!seen.rise) { seen.rise = 1; toast('敵人的墓穴會讓倒下的人爬起來，先滅掉它', 'bad', R.site(S, e.at2)); } break;
      case 'raise': V.burst(e.x, .5, e.z, 14, 0x54e07a, 3, .4); if (!seen.raise) { seen.raise = 1; toast(`${S.fac[0] === 'bone' ? '你的骷髏' : '骷髏'}把倒下的人補進隊伍了`, '', e); } break;
      case 'fade': toast('燒太久了，兩邊的大篝火都會越來越弱，黑影也會來啃', 'night'); rec('大篝火開始變弱'); break;
      case 'loot2': if (mine) toast('獸人搶到一批木柴、鐵和餘燼', 'good', s); break;
      case 'raiseb': mine ? sound.play('power1', .6) : sound.jing('alarm', .85); toast(mine ? `大燈塔動工了。點亮後守滿 ${mmss(R.BEACON.hold)} 就贏` : `${foeN()}在蓋大燈塔！亮滿 ${mmss(R.BEACON.hold)} 他們就贏了`, mine ? 'good' : 'bad', s); rec((mine ? '我方' : foeN()) + `在 ${s.id} 蓋大燈塔`); break;
      case 'shine': sound.jing(mine ? 'age' : 'alarm', .9); toast(mine ? '大燈塔亮了，守住它就贏' : `${foeN()}的大燈塔亮了，快帶人去滅掉它`, mine ? 'good' : 'bad', s); rec((mine ? '我方' : foeN()) + '大燈塔點亮'); break;
      case 'kneel': toast(mine ? `${e.name}還活著，快派人去接他` : `${e.name}跪下了，可以去勸降`, mine ? 'bad' : 'good', e); break;
      case 'leave': if (mine) toast(`沒等到人，${e.name}走了`, 'bad'); break;
      case 'turn': if (mine) { sound.jing('join', .8); toast(e.same ? `${who(q)}歸隊了` : `${who(q)}願意跟你走了`, 'good', q); rec(`${e.same ? '接回' : '勸降'} ${q.name}`); } else { toast(e.same ? `${foeN()}救回了${q.name}` : `${q.name}被${foeN()}帶走了`, 'bad', q); rec(`${foeN()}${e.same ? '救回' : '帶走'} ${q.name}`); } break;
      case 'free': if (mine) toast(`隊伍滿了或餘燼不夠，放${e.name}走，他留下 8 餘燼`, '', e); break;
      case 'over': finish(); break;
    }
  } catch (x) { console.error(x); } finally { auto = ''; }
}
function finish() {
  const w = S.over.win === 0, a = S.side[0].stat, b = S.side[1].stat; summary(); log.end(w ? S.over.by ? '獲勝（守住大燈塔）' : '獲勝（滅掉大篝火）' : S.over.by ? '落敗（對方守住大燈塔）' : '落敗（大篝火熄了）'); const kept = log.cur; if (!duo.on) store.del(KEY); sound.end(w); V.shake = .8; const h = S.over.by && R.beacon(S, S.over.win) || R.site(S, w ? 'H' : 'h'); V.at.set(h.x, 0, h.z + (w ? 6 : 0)); close(); const head = S.over.by ? w ? '大燈塔照亮了整片大地' : '他們的大燈塔照亮了一切' : w ? '他們的火熄了' : '大篝火熄了'; document.body.classList.add('over'); $('card').innerHTML = `<b>${head}</b>`; outro = { t: 0, n: 0, z: V.zoom = 1, at: V.at.z, to: w ? 14 : -10 };
  if (w) { pref.taught = true; savePref(); }
  const mine = S; setTimeout(() => { if (S !== mine || !playing) return; const row = (n, x, y) => `<dt>${n}</dt><dd>${x}</dd><dd style="color:var(--foe)">${y}</dd>`;
    $('end').firstElementChild.innerHTML = `<h2>${head}</h2><p>${w ? `${MOODS[S.mood] ? `打贏了${MOODS[S.mood].n}的${foeN()}。` : ''}花了 ${mmss(S.t)}，撐過 ${S.cyc.n} 個長夜。` : `撐了 ${mmss(S.t)}。${a.cut > b.cut ? '你切得不錯，' : '試試先滅掉他們中間的據點，'}${b.cut ? '也記得派人守住自己連線的地方。' : '下次守住一波之後，馬上反攻看看。'}`}</p><dl>${row('', '你', foeN())}${row('點亮據點', a.lit, b.lit)}${row('讓對方斷線', a.cut, b.cut)}${row('打倒隊伍', a.kill, b.kill)}${row('火被滅掉', a.out, b.out)}${row('勸降隊長', a.turn || 0, b.turn || 0)}</dl><button class="go" id="eAgain">再來一場</button>${logRow(kept)}<p class="small">${log.ok ? '這場已經自動存好，之後在標題畫面的「遊玩紀錄」也拿得到。' : '這支手機存不下紀錄，想分享的話現在就要按。'}</p><button class="sec" id="eHome">回標題</button>`;
    document.body.classList.add('told'); $('end').classList.add('on'); $('eAgain').onclick = () => duo.on ? duo.lobby() : duo.left ? toTitle() : start(); endWait(); $('eHome').onclick = () => toTitle(); }, 4600);
}
// 打完之後：讓人知道對方在等他，或已經走了
function endWait() { const b = $('eAgain'), t = duo.left ? '對方離開了，回標題' : duo.waiting ? '再來一場（對方在等你）' : '再來一場'; if (b && b.textContent !== t) b.textContent = t; }
// 遊玩紀錄：複製成文字，或用手機的分享選單傳檔案。結算、選單、標題畫面都從這裡走
const logFile = r => { const d = new Date(r.at), two = n => String(n).padStart(2, '0'); return new File([log.text(r, Infinity)], `ember-${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.txt`, { type: 'text/plain' }); };
const canSend = (() => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] }); } catch { return false; } })();
const logRow = r => `<div class="logrow" data-id="${r.id}"><button class="sec" data-l="copy">複製遊玩紀錄</button>${canSend ? '<button class="sec" data-l="send">傳檔案</button>' : ''}</div>`;
async function shareLog(b, how, r) {
  if (!r) return; let ok = false; if (how === 'send') { try { await navigator.share({ files: [logFile(r)] }); ok = true; } catch (e) { if (e.name !== 'AbortError') b.textContent = '傳不出去，改用複製'; } } else { ok = await copy(log.text(r)); b.textContent = ok ? '複製好了，貼給 Claude' : '這個瀏覽器不給複製'; }
  if (ok) { log.shared(r.id); if (!playing) logBtn(); }
}
addEventListener('click', e => { const b = e.target.closest?.('[data-l]'); if (!b) return; const id = b.parentNode.dataset.id; shareLog(b, b.dataset.l, log.cur?.id === id ? log.cur : log.list().find(r => r.id === id)); });
function logBtn() { const n = log.list(), w = n.filter(r => !r.shared).length; $('bLogs').hidden = !n.length; $('bLogs').innerHTML = `遊玩紀錄${w ? `<b class="no">${w}</b>` : ''}`; $('bLogs').setAttribute('aria-label', `遊玩紀錄${w ? `，${w} 場還沒分享` : ''}`); }
function showLogs() { const L = log.list(); $('logs').firstElementChild.innerHTML = `<h2>遊玩紀錄</h2><p>每場自動存在這支手機，不會上傳。留最近 ${KEEP} 場，滿了先刪最舊的。</p><p class="tip">想給人看的話早點分享：iPhone 的 Safari 大約七天沒打開這個網站，可能會自己把它清掉。</p>${L.map(r => { const d = new Date(r.at); return `<div class="logone"><b>${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}　${(r.end || '還沒打完').replace(/（.*/, '')}　${mmss(r.dur || 0)}　<i>${r.shared ? '分享過' : '還沒分享'}</i></b><span>${r.head.split('　')[0]}</span>${logRow(r)}</div>`; }).join('')}<p class="small">用了 ${(log.used() / 1e6).toFixed(2)} MB，最多約 ${ALL * 2 / 1e6} MB。</p><button class="go" id="lBack">回標題</button>`; $('logs').scrollTop = 0; $('logs').classList.add('on'); $('lBack').onclick = () => { $('logs').classList.remove('on'); logBtn(); }; }

// ---------- 面板 ----------
const close = () => { open = null; $('sheet').classList.remove('on'); shown = ''; };
const costTxt = c => [c.wood ? `木柴 ${c.wood}` : '', c.iron ? `鐵 ${c.iron}` : ''].filter(Boolean).join('　'), can = c => me().wood >= (c.wood || 0) && me().iron >= (c.iron || 0);
const opt = (k, icon, name, tag, d, c, ok, rec2) => `<button class="opt${rec2 ? ' rec' : ''}${UI[icon] ? ' unit' : ''}" data-k="${k}" ${ok ? '' : 'aria-disabled="true"'}>${UI[icon] ? ub(icon) : ic(icon)}<div><b>${name}${tag ? `<em>${tag}</em>` : ''}</b><span>${d}</span>${c ? `<span class="cost${can(c) ? '' : ' no'}">${costTxt(c)}</span>` : ''}${ok ? '' : whyTxt(k)}</div></button>`;
function beaconInfo(s) { const left = Math.max(0, R.BEACON.hold - (s.hold || 0)); return s.busy > 0 ? `還要 ${Math.ceil(s.busy)} 秒才蓋好。` : !s.linked ? '斷線了，倒數停住。' : R.contested(S, s) ? `有${s.own ? '你的人' : '敵人'}靠近，倒數停在 ${mmss(left)}。` : `再亮 ${mmss(left)} 就${s.own ? '輸' : '贏'}了。`; }
// 按了灰的選項：直接在那一格寫為什麼不行
const whyTxt = k => open?.why === k ? `<span class="why">${why(k, R.site(S, open.id))}</span>` : '', short = c => { const L = [['木柴', 'wood'], ['鐵', 'iron'], ['餘燼', 'ember']].filter(([, k]) => (c[k] || 0) > me()[k]).map(([n, k]) => `${Math.ceil(c[k] - me()[k])} ${n}`); return L.length ? `還差 ${L.join('、')}` : ''; };
const slotWait = () => R.army(S, 0) >= R.cap(S, 0) && R.army(S, 0) < R.capAll(S, 0) ? Math.ceil(R.waits(S, 0)[0] || 1) : 0;
function why(k, s) {
  const a = k.slice(1), stop = s.busy > 0 ? '還在施工，蓋好才能用' : !s.linked ? '這座斷線了，先把中間的據點接回來' : '';
  if (k === 'B') return !R.midland(s) ? '這座離中央太遠' : me().age < R.BEACON.age ? '火要先燒成白焰' : R.beacon(S, 0) ? '一次只能有一座' : stop || short(R.BEACON) || '現在還不行';
  if (k === 'W') return wallsOf(S, 0).length >= WALL.max ? '最多三道，已經滿了' : stop || short(WALL) || '現在還不行';
  if (k[0] === 't') return stop || (slotWait() ? `剛倒下的位子，再 ${slotWait()} 秒才能補` : R.army(S, 0) >= R.cap(S, 0) ? `隊伍滿了（${R.cap(S, 0)} 隊）${R.cap(S, 0) < R.CAP_MAX ? `，多蓋一座兵營或再連上 ${moreLand()} 座據點` : ''}` : s.queue.length >= 3 ? '一次最多排三隊，等前面的練好' : short(R.unitCost(S, 0, a))) || '現在還不行';
  if (k[0] === 'e') return evoStop(s) || '現在還不行';
  if (k[0] === 'u') return stop || short(R.UP_COST) || '現在還不行';
  return R.postFull(S, 0, a) ? '這種最多兩座' : short({ wood: k[0] === 'b' ? R.buildCost(S, 0) : 40 }) || '現在還不行';
}
// 進化：在鐵礦上的鐵匠鋪選。先挑兵種，再二選一
const evoStop = s => s.busy > 0 && !s.up ? '還在施工，蓋好才能用' : !s.linked ? '這座斷線了，先把中間的據點接回來' : me().age < R.EVO_AGE ? `火要先燒成${R.AGE[R.EVO_AGE].n}` : R.mines(S, 0) <= (me().evo || []).length ? '一座鐵礦只能撐一種，要再佔一座鐵礦' : short({ iron: R.EVO_COST });
function evoUI(s) {
  if (!R.isMine(s)) return ''; const K = Object.keys(R.EVO), C = { wood: 0, iron: R.EVO_COST }, no = evoStop(s), had = K.map(k => [k, R.evoOf(S, 0, k)]).filter(([, e]) => e), left = K.filter(k => !R.evoOf(S, 0, k)), at = open.evo = left.includes(open.evo) ? open.evo : '';
  let h = had.map(([k, e]) => `<p style="margin-top:8px">${ub(e.o, 's')}<b>${R.UNIT[k].n}・${R.EVO[k][e.o].n}</b>：${e.on ? R.EVO[k][e.o].d : '<span style="color:var(--bad)">少了一座鐵礦，暫時不能用</span>'}。</p>`).join(''); if (!left.length) return h;
  if (at) return h + `<p style="margin-top:8px"><b>${R.UNIT[at].n}進化</b>，這種兵全部換，以後練的也是。只能選一個，不能再改。一座鐵礦撐一種，鐵礦丟了就先變回去：</p><div class="opts" style="margin-bottom:8px">${Object.entries(R.EVO[at]).map(([o, E]) => opt('e' + o, o, E.n, '', E.d, C, !no)).join('')}</div><button class="sec" data-k="f">換別的兵種</button>`;
  return h + `<p style="margin-top:8px"><b>兵種進化</b>：${no ? `<span style="color:var(--bad)">${no}。</span>` : '挑一種兵換新武器。'}</p><div class="opts evo" style="margin-bottom:8px">${left.map(k => `<button class="opt unit" data-k="f${k}">${ub(k)}<div><b>${R.UNIT[k].n}</b></div></button>`).join('')}</div>`;
}
function sheet() { // 依照點到的地方決定內容；內容沒變就不重畫，才不會吃掉手指的點擊
  const el = $('sheet'); if (!open) return; if (open.cap) return capSheet(el); const s = R.site(S, open.id); let h = ''; const head = t => `<h2>${t}<button data-k="x" aria-label="關閉">${ic('x')}</button></h2>`;
  if (s.own < 0) {
    const cost = { wood: R.buildCost(S, 0) }, busy = S.workers.some(w => w.own === 0 && w.to === s.id), link = R.canLight(S, 0, s), ok = link || R.canCamp(S, 0, s), sug = { wood: 'lumber', iron: 'forge' }[s.land];
    h = head(R.LAND[s.land] + '旁的冷火堆');
    if (busy) h += '<p>點火人已經在路上了。</p>'; else if (!ok) h += '<p>離你的火太遠。據點要一座接一座連過來才點得起來。' + (S.fac[0] === 'orc' ? '不過派一隊人站到旁邊，就能直接蓋戰營。' : '') + '</p>';
    else h += `<p>${s.land === 'ruin' ? `遺跡：點亮拿 <b>${s.loot} 餘燼</b>，之後還會慢慢產出。` : link ? '選一種用途，之後可以改。' : '這裡沒有連線，只能靠旁邊的隊伍蓋<b>戰營</b>。'}</p><div class="opts">` + R.postsOf(S, 0).filter(k => link || k === 'warcamp').map(k => { const p = R.POST[k], full = R.postFull(S, 0, k); return opt('b' + k, k, p.n, sug === k ? '產量加倍' : full ? '最多兩座' : p.fac ? R.FACTION[p.fac].n + '專屬' : '', p.d, cost, can(cost) && !full, sug === k).replace('class="opt', p.fac ? 'class="opt own' : 'class="opt'); }).join('') + '</div>';
  } else if (s.own === 0) {
    const home = s.type === 'home', b = R.behind(S, s.id).length; h = head(place(s));
    if (s.type === 'beacon') h += `<p><b>${beaconInfo(s)}</b>黑影和敵人都會衝著它來。</p>`;
    h += home ? `<p>外面連著 <b>${R.lit(S, 0).filter(x => x.linked).length - 1}</b> 座據點，連得越多，這堆火越難滅。</p>` : `<p>${s.linked ? b ? `這座熄了，後面會<b>斷掉 ${b} 座</b>。` + (s.solo ? '和大篝火斷了，靠薪火堂撐著。' : '') : s.type === 'warcamp' ? '戰營不用連線，自己就燒得下去，不過很容易被滅。' : s.solo ? '和大篝火斷了，靠薪火堂撐著。' : '後面沒有接別的據點。' : `<b>斷線了。</b>旁邊的兵打得弱。${Math.max(0, Math.ceil(R.REWIRE - (s.cutT || 0))) ? `再撐 ${Math.ceil(R.REWIRE - (s.cutT || 0))} 秒，會改接旁邊亮著的據點。` : '旁邊沒有亮著的據點可以接，把中間的點回來。'}`}</p>`;
    const E = evoUI(s); if (open.evo && E) h = head(place(s)) + E; else { h += E; // 正在二選一時只留這一件事
    if (R.POST[s.type]?.fac) h += `<p>${R.POST[s.type].d}。</p>`;
    if (S.fac[0] === 'keep' && !home) { // 守火人的兩個長處平常看不出來：連線加成、燭婆婆站在旁邊
      const g = R.hero(S, 0), here = R.warded(S, s); if (['lumber', 'forge'].includes(s.type) && s.linked) h += `<p>${R.ring(S, s) ? `連著兩座以上，產量<b>多 ${Math.round(R.netBonus(S) * 100)}%</b>。` : `再連一座，產量就多 ${Math.round(R.netBonus(S) * 100)}%。`}</p>`;
      h += here ? `<p><b>${g.name}守在這裡</b>，火被滅的速度只剩三成。</p>` : g && !g.carry ? g.to.site === s.id ? `<p>${g.name}正在趕過來。</p>` : `<button class="opt own unit" style="width:100%;margin-bottom:8px" data-k="G">${ub('hkeep')}<div><b>請${g.name}來守這座</b><span>火被滅的速度只剩三成。她會一直守著，按「巡邏」才會再自己去救火</span></div></button>` : '';
    }
    const w = wallAt(S, s.id); // 築牆
    if (w) h += `<p>${w.busy > 0 ? '正在築牆。' : `前面有牆，還剩 <b>${Math.ceil(w.hp / w.max * 10) * 10}%</b>。背後是開口，敵人會從那裡繞進來。`}</p>`;
    else { const n = wallsOf(S, 0).length, ok = canWall(S, 0, s.id); h += opt('W', 'wall', '在前面築牆', `${n}/${WALL.max} 道`, n >= WALL.max ? '最多三道。' : S.fac[1] === 'bone' ? '敵人要繞到背後或拆掉它。火光照不到牆時，骷髏會直接穿過來。' : '敵人要繞到背後，或停下來拆掉它。', WALL, ok && can(WALL)).replace('class="opt', 'style="width:100%;margin-bottom:8px" class="opt'); }
    if (home || s.type === 'barracks' || s.type === 'warcamp') {
      if (s.queue.length) h += `<div class="qrow">練兵中：${s.queue.map((q, i) => ub(q.k, 's') + (i ? '' : `${Math.floor(q.t / R.UNIT[q.k].time * 10) * 10}%`)).join(' ')}</div>`;
      const full = R.army(S, 0) >= R.cap(S, 0); if (slotWait()) h += `<p>剛倒下的位子，再 <b>${slotWait()} 秒</b>才能補。對方也一樣。</p>`; else if (full) h += `<p>隊伍滿了（${R.cap(S, 0)} 隊）。${R.cap(S, 0) < R.CAP_MAX ? `多蓋一座兵營，或再連上 ${moreLand()} 座據點，就能多帶一隊。` : '這已經是最多了。'}</p>`;
      h += '<div class="opts">' + R.TROOPS.map(k => { const u = R.UNIT[k], c = R.unitCost(S, 0, k); return opt('t' + k, now(0, k), u.n, now(0, k) !== k ? R.EVO[k][now(0, k)].n : '', u.beats ? `<i class="vs">剋${ub(u.beats)}怕${ub(Object.keys(R.UNIT).find(j => R.UNIT[j].beats === k))}</i>` : '滅火最快', c, can(c) && !full && s.queue.length < 3 && s.linked && s.busy <= 0); }).join('') + '</div>';
    }
    const U = R.UPGRADE[s.type], C = R.UP_COST; // 升級：只能升一次、二選一
    if (U && s.up) h += `<p style="margin-top:8px">${s.busy > 0 ? `升級中，還要 ${Math.ceil(s.busy)} 秒：` : '已升級：'}<b>${U[s.up].n}</b>，${U[s.up].d}。</p>`;
    else if (U && s.busy <= 0) h += `<p style="margin-top:8px"><b>升級</b>，只能選一個，選了不能換：</p><div class="opts" style="margin-bottom:8px">${Object.entries(U).map(([k, u]) => opt('u' + k, k, u.n, '', u.d, C, can(C) && s.linked)).join('')}</div>`;
    if (s.type === 'tower' && s.busy <= 0) { const B = R.BEACON, ok = R.canBeacon(S, 0, s), pay = me().wood >= B.wood && me().iron >= B.iron && me().ember >= B.ember;
      h += `<button class="opt beacon" data-k="B" ${ok && pay ? '' : 'aria-disabled="true"'}>${ic('beacon')}<div><b>改建成大燈塔</b><span>${!R.midland(s) ? '這座離中央太遠，燈塔要蓋在地圖中段。' : me().age < B.age ? '火燒成白焰之後才能蓋。' : R.beacon(S, 0) ? '你已經有一座了。' : `照亮全地圖，守住 ${mmss(B.hold)} 就贏。敵人靠近時倒數會停。`}</span><span class="cost${pay ? '' : ' no'}">木柴 ${B.wood}　鐵 ${B.iron}　餘燼 ${B.ember}</span>${ok && pay ? '' : whyTxt('B')}</div></button>`; }
    if (!home && s.type !== 'beacon') { if (s.busy > 0) h += s.up ? '' : '<p>改建中。</p>'; else if (!open.more) h += '<button class="sec" style="margin:8px 0 0" data-k="m">改成別的用途</button>'; else h += `<p style="margin-top:8px">改成別的用途，要 40 木柴${s.up ? '，<b>升級會不見</b>' : ''}：</p><div class="opts">` + R.postsOf(S, 0).filter(k => k !== s.type).map(k => opt('c' + k, k, R.POST[k].n, R.postFull(S, 0, k) ? '最多兩座' : '', '', null, me().wood >= 40 && !R.postFull(S, 0, k))).join('') + '</div>'; } }
  } else {
    const b = R.behind(S, s.id).length, wl = wallAt(S, s.id), G = S.squads.filter(q => q.own === 1 && R.dist(q, s) < 12 && R.visible(S, q)), g = G.length, sn = mySq().some(q => q.k === 'snuff' || q.k === 'hbone'), gran = R.warded(S, s) && G.some(R.isHero), go = troops().length;
    h = head(`${foeN()}的${place(s)}`) + `<p>${s.type === 'beacon' ? `<b>${beaconInfo(s)}</b>` : ''}${s.type === 'home' ? `滅掉它就贏了，<b>守住大燈塔</b>也能贏。他們外面還有 ${R.lit(S, 1).filter(x => x.linked).length - 1} 座據點撐著。${rival()}` : b ? `滅掉它，後面會<b>斷掉 ${b} 座</b>。` : '滅掉它，不會影響別座。'}${g ? `守軍：<i class="vs">${G.map(q => ub(arm(q))).join('')}</i>` : '目前看不到守軍。'}${s.up && s.busy <= 0 ? `<br><b>${R.UPGRADE[s.type][s.up].n}</b>：${R.UPGRADE[s.type][s.up].d}。` : ''}${s.type === 'tower' ? '瞭望塔會射人。' : R.POST[s.type]?.fac ? `<br>${R.POST[s.type].n}：${R.POST[s.type].d}。` : ''}</p>${sn ? '' : '<p>每一隊都能滅火，有熄火隊會更快。</p>'}${gran ? `<p style="color:var(--bad)">${R.UNIT.hkeep.n}站在旁邊，火被滅的速度只剩三成。先打倒她，或改打她不在的那座。</p>` : ''}${wl && wl.busy <= 0 ? `<p>正面有牆，還剩 <b>${Math.ceil(wl.hp / wl.max * 10) * 10}%</b>。隊伍會自己挑繞過去或拆掉，巨斧拆得最快。</p>${go ? `<button class="wide" data-k="R">${allTxt()}先去拆牆</button>` : ''}` : ''}${go ? `<button class="wide" data-k="go">${allTxt()}都去打這座</button>` : TRAIN}`;
  }
  if (h !== shown && !hold) { el.innerHTML = h; shown = h; } el.classList.add('on');
}
// 對手的火燒到哪、選了什麼（要有人看過才知道）、是什麼性格
const rival = () => { const k = known(S, 0), F = S.side[1], m = MOODS[S.mood]; return `<br>他們的火：<b>${R.AGE[F.age].n}</b>${k.map((o, i) => o ? `，${R.AGE[i + 1].opts[o][0]}（${R.AGE[i + 1].opts[o][1]}）` : '，選了什麼還不知道，有隊伍靠近他們的據點就看得到').join('')}。${m ? `<br><b>${m.n}</b>：${m.d}。${m.tip}。` : ''}<br>`; };
// 按「全部」去進攻時，燭婆婆留在家：她的本事是守據點，跟著出門就沒用了。要帶她去，直接點她再點地圖
const moreLand = () => R.LAND_PER - R.land(S, 0) % R.LAND_PER; // 再連上幾座據點，隊伍上限會加 1
const troops = () => mySq().filter(q => !q.carry && q.k !== 'hkeep'), allTxt = () => S.fac[0] === 'keep' && R.hero(S, 0) ? `${R.UNIT.hkeep.n}留守，其他人` : '全部的人';
const TRAIN = '<p style="color:var(--bad)">目前沒有隊伍可以派，先練一隊。</p><button class="wide" data-k="train">去大篝火練兵</button>'; // 不能做的時候要說原因，並帶人去下一步
function capSheet(el) { const c = S.caps.find(c => c.id === open.cap); if (!c) return close(); const mine = c.own === 0, full = R.army(S, 0) >= R.capAll(S, 0), poor = !mine && me().ember < R.TALK_COST;
  const h = `<h2><span>${ub(c.k, 's')}${c.name}</span><button data-k="x" aria-label="關閉">${ic('x')}</button></h2><p>${R.FACTION[c.fac].n}的${R.UNIT[c.k].n}隊長，個性<b>${R.TRAIT[c.trait].n}</b>：${R.TRAIT[c.trait].d}。再 ${Math.ceil(c.t)} 秒就會離開。</p>${full || poor ? `<p style="color:var(--bad)">${full ? '你的隊伍滿了' : '你的餘燼不夠'}，只能放他走，換 8 餘燼。</p>` : ''}${mySq().length ? `<button class="wide" data-k="cap">${full || poor ? '派最近的一隊去放他走' : mine ? '派最近的一隊去接他' : `派最近的一隊去勸降（${R.TALK_COST} 餘燼）`}</button>` : TRAIN}`;
  if (h !== shown && !hold) { el.innerHTML = h; shown = h; } el.classList.add('on'); }
$('sheet').onclick = e => { const b = e.target.closest('[data-k]'); if (!b || b.disabled || !open) return; const k = b.dataset.k, id = open.id; let ok = true; if (b.getAttribute('aria-disabled') === 'true') { open.why = k; did('不行：' + why(k, R.site(S, id))); sound.play('no0', .5); return refresh(true); } open.why = null;
  if (k === 'x') { did('關掉面板'); close(); } else if (k === 'm') { open.more = true; shown = ''; } else if (k === 'train') { open = { id: 'h' }; shown = ''; } else if (k === 'cap') { const c = S.caps.find(c => c.id === open.cap), q = c && mySq().filter(q => !q.carry).sort((a, b) => R.dist(a, c) - R.dist(b, c))[0]; if (q) send([q.id], { cap: c.id }); close(); } else if (k === 'B') { ok = duo.act('raiseBeacon', id); if (ok) close(); } else if (k === 'W') { ok = duo.act('buildWall', id); if (ok) close(); } else if (k === 'R') { const w = wallAt(S, id); if (w) send(troops().map(q => q.id), { wall: w.id }); close(); } else if (k === 'G') { const g = R.hero(S, 0); if (g) send([g.id], { site: id }); close(); } else if (k === 'go') { send(troops().map(q => q.id), { site: id }); close(); }
  else if (k[0] === 'f') { open.evo = k.slice(1); shown = ''; } else if (k[0] === 'e') { const o = k.slice(1); ok = duo.act('evolve', Object.keys(R.EVO).find(k => R.EVO[k][o]), o); open.evo = ''; } else if (k[0] === 'b') { ok = duo.act('light', id, k.slice(1)); if (ok) close(); } else if (k[0] === 't') ok = duo.act('train', id, k.slice(1)); else if (k[0] === 'c') { ok = duo.act('convert', id, k.slice(1)); if (ok) close(); } else if (k[0] === 'u') { ok = duo.act('upgrade', id, k.slice(1)); if (ok) close(); }
  if (k !== 'x' && k !== 'm' && k !== 'train' && 'bcuteBW'.includes(k[0]) && id) did(`${ok === false ? '沒成功' : '好'}，在 ${id}`); sound.play(ok ? 'click0' : 'no0', .5); events(); refresh(true); };
function growPick() { const a = R.AGE[me().age + 1]; if (!a) return; const was = paused; if (!duo.on) setPause(true);
  $('pick').firstElementChild.innerHTML = `<h2>燒成${a.n}</h2><p>花 ${a.cost} 餘燼。接下來 ${R.GROW_T} 秒你的火會變暗，領土縮小、據點更容易被滅。選一種能力：</p>${Object.entries(a.opts).map(([k, [n, d]]) => `<button class="opt" data-o="${k}" ${me().ember >= a.cost ? '' : 'disabled'}>${ic(k)}<div><b>${n}</b><span>${d}</span></div></button>`).join('')}${me().ember >= a.cost ? '' : `<p>還差 ${Math.ceil(a.cost - me().ember)} 餘燼。遺跡、古老火種和戰場上都有。</p>`}<button class="sec" data-o="x">先不要</button>`;
  $('pick').classList.add('on'); $('pick').onclick = e => { const b = e.target.closest('[data-o]'); if (!b || b.disabled) return; if (b.dataset.o !== 'x') did(duo.act('grow', b.dataset.o) === false ? '沒升級成功' : '開始升級'); $('pick').classList.remove('on'); if (!duo.on) setPause(was); events(); refresh(true); }; }

// ---------- 教學：看局面決定下一句，不照時間走 ----------
// 現在用招式有沒有用：齊燃要等火被打，黑幕和扛火要等隊伍到了對方據點旁。教學只在有用的時候叫人按，不然餘燼白花
const powNow = () => S.fac[0] === 'keep' ? R.lit(S, 0).some(s => S.t - s.hurt < 3 && s.fire < R.fireMax(S, s) * .7) : mySq().filter(q => R.lit(S, 1).some(s => R.dist(s, q) < 14)).length > 1;
function hint() {
  const idle = duo.on && S.t - Math.max(duo.acted || 0, 0) > 30; if (pref.taught && !idle || S.over) return null; const L = R.lit(S, 0), has = t => L.some(s => s.type === t) || S.workers.some(w => w.own === 0 && w.type === t), sn = mySq().some(q => q.k === 'snuff') || L.some(s => s.queue.some(q => q.k === 'snuff')), free = S.sites.filter(s => R.canLight(S, 0, s) && !S.workers.some(w => w.own === 0 && w.to === s.id)).map(s => s.id), land = l => free.filter(i => R.site(S, i).land === l);
  if (S.cyc.night && S.cyc.n === 1) return ['長夜來了。黑影會啃落單的據點，巡邏中的隊伍會自己去守，你也可以點隊伍再點據點，讓他在那裡駐守。', []];
  for (const [t, l, a, b] of [['lumber', 'wood', '點樹林旁發亮的圈，蓋一座伐木場。火要靠木柴養。', '樹林'], ['forge', 'iron', '再到鐵礦旁蓋鐵匠鋪，有鐵才能練兵。', '鐵礦']]) { if (has(t)) seen['h' + t] = 1; if (seen['h' + t]) continue; const g = land(l); return g.length ? [a, g] : [`先往${b}的方向點火，一座接一座連過去。`, free]; } // 教過的不再重複；附近沒有就別叫人去找
  if (L.length < 4) return ['繼續往前點火。遺跡有餘燼，可以讓火升級。', free];
  if (!sn) return [`點大篝火，練一隊熄火隊。每隊都能滅掉對方的火，他們最快。`, ['h']];
  if (me().age === 0 && !me().grow && me().ember >= R.AGE[1].cost) return ['餘燼夠了，點右邊的升級。火會暗一陣子，先確定附近沒有敵人。', []];
  if (!seen.pow && me().age > 0 && R.canPower(S, 0) && powNow()) return [`按右邊的「${R.POWER[S.fac[0]].n}」：${R.POWER[S.fac[0]].d}。`, []];
  if (!S.side[1].stat.out) return ['先守住對方一波。上方亮起「現在可以打」，就按「全部」，再點發亮的那座。', []];
  if (idle) return ['點下面的隊伍，再點對方的據點去打。有鐵就點大篝火多練幾隊。', []]; // 對打時發呆太久，再提醒一次能做什麼
  pref.taught = true; savePref(); return null;
}
$('hint').lastElementChild.onclick = () => { pref.taught = true; duo.acted = S.t; savePref(); refresh(true); };

// 剛下的命令四秒內可以收回，點錯了不用再重選一次
const SOFT = 4000; // 下令後這段時間：可以收回，也可以直接再點一次空地或敵人，改派同一隊
let undo = null; const softIds = () => undo?.again && undo.S === S && !ui.sel.size && !open && !S.over && performance.now() - undo.t < SOFT ? undo.L.map(o => o.id).filter(i => R.squad(S, i)) : [];
// 改派同一隊：先收回上一個命令再下新的，「出發前的狀態」才不會變成點錯的那個地方；收回也是一次收回到最前面
function resend(to) { const was = undo, ids = softIds(); duo.act('recall', was.L); send(ids, to); undo.L = was.L; }
// 切換巡邏、駐守。選取不取消，馬上看得到變成哪一種
function setStance(v) { const ids = [...ui.sel].filter(i => { const q = R.squad(S, i); return q && canRoam(q); }); if (!ids.length) return; undo = { S, t: performance.now(), L: ids.map(i => snap(R.squad(S, i))), txt: (ids.length > 1 ? `${ids.map(num).sort().join('、')} 號` : who(R.squad(S, ids[0]))) + (v === 'guard' ? '，改成駐守' : '，改成巡邏') }; duo.act('stance', ids, v); sound.play('click0', .5); did(`${nums(ids)}改成${v === 'guard' ? '駐守' : '巡邏'}`); refresh(); }
const doing = q => { const g = q.guard, back = g || !canRoam(q) ? '回去駐守' : q.k === 'hkeep' ? '自己去救火' : '回去巡邏'; if (q.carry) return `正在搬火種回家，之後${back}。`; if (q.rest) return '受傷了，先回火邊休息，好了再去。'; if (q.duty) return `${q.to.site ? '去打' + goal(q.to) : q.to.relic ? '去搬古老火種' : q.to.wall ? '去拆牆' : q.to.cap ? '去找' + goal(q.to) : '在路上'}，好了就${back}。`; return isAuto(q) ? q.k === 'hkeep' ? '會自己去救火。' : q.k === 'snuff' ? '巡邏：在前線待命。' : '自己巡邏中。' : !canRoam(q) && !g ? '只聽你的命令，敵人靠近才打。' : `駐守${g ? g.site ? goal(g) : '在空地' : '原地'}，敵人靠近才打。`; };
const snap = q => ({ id: q.id, to: q.to, slot: q.slot, sp: q.sp, obey: q.obey, mode: q.mode, rest: q.rest, duty: q.duty && { ...q.duty }, guard: q.guard && { ...q.guard } });
const goal = to => to.site ? place(R.site(S, to.site)) : to.relic ? '古老火種' : to.wall ? '拆牆' : to.cap ? S.caps.find(c => c.id === to.cap)?.name : '空地';
function send(ids, to) { undo = { S, t: performance.now(), L: ids.map(i => R.squad(S, i)).filter(Boolean).map(snap), txt: (ids.length > 1 ? `${ids.map(num).sort().join('、')} 號` : who(R.squad(S, ids[0]))) + (to.site && R.site(S, to.site).own === 1 ? '，去打' + goal(to) : '，去' + goal(to) + (to.site || to.x !== undefined ? '駐守' : '')), again: true }; duo.act('order', ids, to); sound.play('whoosh0', .4); const t = to.site ? R.site(S, to.site) : to.relic ? S.relics.find(r => r.id === to.relic) : to.cap ? S.caps.find(c => c.id === to.cap) : to.wall ? mid(S.walls.find(w => w.id === to.wall)) : to; ui.marks.push({ x: t.x, z: t.z, t: 0 }); did(`派 ${nums(ids)}去${to.site ? (t.own === 1 ? '打 ' : ' ') + sid(t) : to.relic ? '搬古老火種' : to.wall ? '拆牆' : to.cap ? '找' + t.name : `空地(${t.x.toFixed(1)},${t.z.toFixed(1)})`}`); if (to.site && t.own === 1) attackTip(ids, t); }
// 派去打據點時，碰到會白跑的情況先說
const quench = q => q.k === 'snuff' || q.k === 'hbone';
function attackTip(ids, s) {
  const go = ids.map(i => R.squad(S, i)).filter(Boolean);
  if (go.some(q => q.k === 'snuff') && !S.squads.some(q => q.own === 0 && q.k !== 'snuff' && (ids.includes(q.id) || q.to.site === s.id))) tip('alone', '熄火隊單獨去很快就倒了。帶別隊一起去，他們會幫忙擋', s);
  const n = R.lit(S, 1).filter(x => x.linked).length - 1; if (s.type === 'home' && n > 2) tip('home', `外面還有 ${n} 座據點撐著，大篝火很難滅。先滅外面的`, s);
}
// 大燈塔亮著時倒數停住，要說為什麼
function ruleTip() { for (const s of S.sites) if (s.type === 'beacon' && s.busy <= 0 && s.linked && R.contested(S, s)) s.own ? tip('stop1', '有你的人在旁邊，他們的倒數停住了。把火滅掉就解除了', s, 'good') : tip('stop0', '敵人靠近燈塔，倒數停住了。趕走他們才會繼續', s); }
let chipKey = '';
// 第一次有餘力升級時說一次，點訊息就會看到那座
function upTip() { if (seen.upTip || S.t < 90 || !can({ wood: R.UP_COST.wood + 40, iron: R.UP_COST.iron + 30 })) return; const L = R.lit(S, 0); if (L.length < 4) return; const s = L.find(s => R.canUpgrade(S, 0, s) && (s.type === 'lumber' || s.type === 'forge')); if (s) { seen.upTip = 1; if (!L.some(s => s.up)) toast(`有剩的木柴和鐵了，點${place(s)}可以升級`, 'good', s); } }
// 進化的提示，各說一次：鐵多卻沒有鐵礦據點、可以進化了、第一次看到對方進化
const freeMine = () => S.sites.filter(s => s.land === 'iron' && (R.canLight(S, 0, s) && !S.workers.some(w => w.own === 0 && w.to === s.id) || s.own === 0 && s.linked && s.type !== 'forge' && s.busy <= 0))[0];
function evoTip() {
  const p = me(); if (p.age >= R.EVO_AGE && p.iron >= R.EVO_COST) { const k = Object.keys(R.EVO).find(k => R.canEvolve(S, 0, k)), s = k ? S.sites.find(s => s.own === 0 && R.isMine(s) && s.linked && s.busy <= 0) : (p.evo || []).length < 3 && freeMine(), t = 'evo' + (k ? 'Do' : 'Get') + (p.evo || []).length; if (s && !seen[t]) { seen[t] = 1; toast(k ? '鐵夠了，點鐵礦旁的鐵匠鋪，讓一種兵進化' : `鐵有剩。佔這座鐵礦、蓋鐵匠鋪，${(p.evo || []).length ? '可以再進化一種兵' : '就能讓兵種進化'}`, 'good', s); } }
  for (const q of S.squads) if (q.own === 1 && arm(q) !== q.k && !seen['foe' + arm(q)] && R.visible(S, q)) { const E = R.EVO[q.k][arm(q)]; seen['foe' + arm(q)] = 1; toast(`${foeN()}的${R.UNIT[q.k].n}換上${E.n}了：${E.d}`, 'bad', q); }
}
const LANDTIP = [['woods', R.inWoods, '進到密林了：走得比較慢，但敵人要靠很近才看得到你'], ['stones', R.onStones, '站上石陣了：看得更遠、打得更痛，弩手也射得更遠']]; // 第一次走進去時說明
// 倒數這類一直變的字：只換字，不重做按鈕。iPhone 在手指點下去的期間看到冒出新按鈕，就不會送出那一下點擊
function still(el, html, txt) { if (el._h !== html) { el._h = html; el.innerHTML = html; } const L = el.querySelectorAll('span'); txt.forEach((t, i) => { if (L[i].textContent !== t) L[i].textContent = t; }); }
function refresh(force) { auto = { ok: true, n: 0 }; if (playing && !S.over) { upTip(); evoTip(); if (S.t - sumT >= 30) summary(); ruleTip(); } if (playing && !S.over) for (const [k, on, t] of LANDTIP) { if (seen[k]) continue; const q = mySq().find(on); if (q) { seen[k] = 1; toast(t, 'good', q); } }
  auto = ''; for (const id of ui.sel) if (!R.squad(S, id)) ui.sel.delete(id); // 選到的人已經不在了
  const p = me(), r = R.income(S, 0), res = (id, icon, n, v, rate) => { const h = `${ic(icon)}<div>${Math.floor(v)}<small>${rate >= 0 ? '+' : ''}${rate.toFixed(1)}/秒</small></div>`; if ($(id)._h !== h) { $(id).innerHTML = h; $(id)._h = h; } $(id).classList.toggle('low', rate < 0 || (id === 'rw' && v < 1)); $(id).title = n; };
  res('rw', 'wood', '木柴', p.wood, r.wood); res('ri', 'iron', '鐵', p.iron, r.iron); res('re', 'ember', '餘燼', p.ember, r.ember);
  drawBar();
  const a = R.AGE[p.age + 1], g = $('grow'); g.className = !p.grow && a && p.ember >= a.cost ? 'ok' : ''; g.disabled = !a && !p.grow; g.children[0].style.height = (p.grow ? 100 - p.grow / R.GROW_T * 100 : a ? Math.min(100, p.ember / a.cost * 100) : 0) + '%'; g.children[1].textContent = p.grow ? '升級中' : a ? '燒成' + a.n : R.AGE[p.age].n; g.children[2].textContent = p.grow ? Math.ceil(p.grow) + ' 秒' : a ? `${Math.min(a.cost, Math.floor(p.ember))}/${a.cost}` : '最旺了';
  const P = R.POWER[S.fac[0]], pw = $('pow'), H0 = R.hero(S, 0), lack = Math.max(0, Math.ceil(R.POW_COST - p.ember)); pw.className = p.powT > 0 ? 'run' : R.canPower(S, 0) ? 'ok' : ''; pw.children[0].style.height = (p.powT > 0 ? p.powT / P.time : p.powCd > 0 ? 1 - p.powCd / R.POW_CD : 1) * 100 + '%'; if (pw._f !== P.n) { pw._f = P.n; pw.children[1].innerHTML = ic(S.fac[0]) + P.n; } pw.children[2].textContent = p.powT > 0 ? `還有 ${Math.ceil(p.powT)} 秒` : !H0 ? '英雄倒下' : p.powCd > 0 ? `等 ${Math.ceil(p.powCd)} 秒` : lack ? `差 ${lack} 餘燼` : `${R.POW_COST} 餘燼`;
  const H = R.hero(S, 0), L = mySq().filter(q => q !== H), sl = ui.slot; for (const id of sl.keys()) if (!L.some(q => q.id === id)) sl.delete(id); for (const q of L) num(q.id);
  const wt = R.waits(S, 0), n0 = Math.max(R.capAll(S, 0), ...[...sl.values()].map(i => i + 1)), at = i => L.find(q => sl.get(q.id) === i), can0 = Math.max(0, R.cap(S, 0) - L.length), key = n0 + '/' + can0 + ':' + L.map(q => q.id + '.' + sl.get(q.id) + arm(q)).join() + (H ? 'H' + H.id : 'h');
  if ((key !== chipKey || force) && !hold) { chipKey = key; const n = n0 + 2, hk = 'h' + S.fac[0]; $('chips').style.gridTemplateColumns = `repeat(${n > 6 ? Math.ceil(n / 2) : n},minmax(0,1fr))`; let e = 0; $('chips').innerHTML = (H ? `<button class="chip hero" data-q="${H.id}" aria-label="英雄${H.name}">${ub(hk)}<small>${H.name}</small><s></s><u><i></i></u></button>` : `<button class="chip hero gone" data-q="wait">${ub(hk)}<small>${Math.ceil(p.back || 0)} 秒</small></button>`) + Array.from({ length: n0 }, (_, i) => { const q = at(i); return q ? `<button class="chip" data-q="${q.id}" aria-label="${who(q)}，${kn(q)}"><b class="no">${num(q.id)}</b>${ub(arm(q))}<small>${q.name}</small><s></s><u><i></i></u></button>` : e++ < can0 ? '<button class="chip none" data-q="new" aria-label="空位，去練兵">＋<small>練兵</small></button>' : '<button class="chip none wait" data-q="rest" aria-label="剛倒下，還不能補"><b></b><small>再等</small></button>'; }).join('') + `<button class="chip all" data-q="all">${ic('all')}全部</button>`; }
  $('chips').querySelectorAll('.wait b').forEach((b, i) => { const t = wt.length ? Math.ceil(wt[Math.min(i, wt.length - 1)]) + ' 秒' : ''; if (b.textContent !== t) b.textContent = t; });
  if (!H) { const e = $('chips').querySelector('.gone small'), t = `${Math.ceil(p.back || 0)} 秒`; if (e && e.textContent !== t) e.textContent = t; }
  for (const q of H ? [H, ...L] : L) { const b = $('chips').querySelector(`[data-q="${q.id}"]`); if (!b) continue; b.classList.toggle('on', ui.sel.has(q.id)); { const st = stateOf(q); if (b._st !== st) { b._st = st; b.dataset.st = st; b.querySelector('s').textContent = { patrol: '巡', guard: '守', job: '派' }[st]; b.setAttribute('aria-label', `${who(q)}，${kn(q)}，${{ patrol: '巡邏中', guard: '駐守中', job: '派出去了' }[st]}`); } } b.classList.toggle('fight', q.act === 'hit' || q.act === 'cast' || S.t - (q.hurt ?? -9) < 2); const i = b.querySelector('i'); i.style.width = q.hp / q.max * 100 + '%'; i.style.background = q.hp < q.max * .35 ? '#ff6a4d' : '#7fc46a'; }
  const n = ui.sel.size, one = n === 1 && R.squad(S, [...ui.sel][0]); const un = !n && !open && undo && undo.S === S && !S.over && performance.now() - undo.t < SOFT ? undo : null; document.body.classList.toggle('sel', n > 0); $('act').classList.toggle('on', n > 0 || !!un); $('modes').hidden = !n; $('bMulti').classList.toggle('on', ui.multi); $('bNo').textContent = un ? '收回' : '取消'; if (un) $('act').firstElementChild.innerHTML = un.txt + (un.again ? '<br><small>點錯了？再點一次地圖就能改派</small>' : ''); if (n) stanceUI(); if (n) $('act').firstElementChild.innerHTML = one ? `<b class="no">${num(one.id)}</b>${ub(arm(one), 's')}${one.name}・${R.isHero(one) ? R.UNIT[one.k].d : kn(one) + '・' + R.TRAIT[one.trait].n}<br><small>${doing(one)}${ui.multi ? '可再加別隊，點地圖派出去' : '點地圖派過去'}</small>` : `${n > 5 ? '' : [...ui.sel].map(i => num(i)).sort().map(i => `<b class="no">${i}</b>`).join('')}共 ${n} 隊<br><small>${mixTxt()}${ui.multi ? '可再加別隊，點地圖派出去' : '點地圖派過去'}</small>`;
  const h = open || n || un ? null : hint(); $('hint').classList.toggle('on', !!h); if (h) $('hint').firstElementChild.textContent = h[0]; ui.glow = rush && !open ? [rush.id] : h ? h[1] : [];
  sheet(); drawMini();
}
// 手指按著面板或隊伍列時先不重畫，不然按下去和放開時是不同的按鈕，那一下就白點了
let hold = false; $('dock').addEventListener('pointerdown', () => { hold = true; }); $('dock').addEventListener('click', () => { hold = false; }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { hold = false; }, 60));
// 按下的地方和放開後收到點擊的地方不是同一個按鈕時不算：點地圖時剛冒出來的面板或訊息，不會被同一下順便按到
// 每一下都記進遊玩紀錄：按到什麼、地圖哪裡。放在最前面，才會早於各個按鈕自己的反應
const nameOf = el => { const b = el.closest?.('button,#mini,[data-k]'); if (!b) return el.closest?.('.full,#sheet,#card') ? '空白處' : el.id === 'cv' ? undefined : '沒有作用的地方'; return b.id === 'mini' ? '小地圖' : (b.getAttribute('aria-label') || b.querySelector('b:not(.no)')?.firstChild?.textContent || b.textContent).trim() + (b.disabled || b.getAttribute('aria-disabled') === 'true' ? '・灰的' : ''); };
let downAt = null; addEventListener('pointerdown', e => { if (!playing) return; if (!e.isPrimary) return log.pinch(); downAt = { x: e.clientX, y: e.clientY }; const w = nameOf(e.target); log.down(e.clientX, e.clientY, w, w === undefined ? V.pick(e.clientX, e.clientY) : null); }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (!playing || !e.isPrimary || !downAt) return; log.up(!!drag?.moved && e.target === cv || t === 'pointercancel' || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 14); const near = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) <= 14; downAt = null;
  if (native) return; touchT = performance.now(); const b = downOn?.closest?.('button'); if (!fastOn || t === 'pointercancel' || !near || !b) return;
  if (slip) did('沒有算：面板剛跳出來，當成誤觸'); else if (!b.isConnected) did('沒有算：按鈕剛好換掉了'); else if (b.disabled) did('沒有算：這顆現在不能按'); else b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY })); }, true);
addEventListener('click', e => { if (playing && e.target.closest?.('button')) log.ran(); }); // 按鈕真的執行了，紀錄才會有「→」
// 連點兩下也一樣：第二下若落在剛跳出來的面板上，同一個位置0.6 秒內不算，才不會沒看到選單就蓋下去
// 對戰中的按鈕，手指一放開就執行，不等瀏覽器補送的「點擊」：iPhone 忙的時候常常不送。瀏覽器之後若還是送來，就不算第二次
const FAST = '#dock,#right,#top,#bar,#pick', live = el => playing && !!el?.closest?.(FAST); let touchT = -9e9, native = true, fastOn = false;
let downOn = null, slip = false; const mapTap = { x: 0, y: 0, t: -9e9 }; addEventListener('pointerdown', e => { if (e.isPrimary) { native = e.pointerType === 'mouse'; fastOn = !native && live(e.target); } downOn = e.target; slip = !!e.target.closest('#sheet,#act') && performance.now() - mapTap.t < 600 && Math.hypot(e.clientX - mapTap.x, e.clientY - mapTap.y) < 44; }, true); addEventListener('click', e => { if (e.isTrusted && e.detail && !native && performance.now() - touchT < 2000 && (fastOn || live(e.target))) { e.stopPropagation(); return e.preventDefault(); } if (e.detail && (slip || downOn && downOn !== e.target && downOn.closest('button') !== e.target.closest('button'))) { e.stopPropagation(); e.preventDefault(); if (playing && downOn !== cv) did('沒有算：' + (slip ? '面板剛跳出來，當成誤觸' : '按下和放開不是同一顆')); } }, true);
// 點一隊＝只選這一隊；要一次帶幾隊就先按「多選」（電腦按住 Shift）。再點一次取消，快點兩下鏡頭跳過去
let chipTap = { t: 0, id: '' };
// 長按一隊＝直接進入多選。放開時那一下不算點擊
let press = null, pressed = false; const endPress = () => { clearTimeout(press?.timer); press = null; };
$('chips').addEventListener('pointerdown', e => { endPress(); pressed = false; const id = +e.target.closest('[data-q]')?.dataset.q; if (!id || !e.isPrimary) return; press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { press = null; if (!R.squad(S, id) || S.over) return; pressed = true; close(); ui.multi = true; ui.sel.add(id); did('進入多選'); sound.play('click0', .5); try { navigator.vibrate?.(15); } catch { /* 沒差 */ } refresh(); }, 480) }; });
addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 14) endPress(); }); for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, endPress); $('dock').addEventListener('contextmenu', e => e.preventDefault());
// 選到的人是哪種狀態；不一樣就是混合，按任一邊全部統一。英雄（燭婆婆除外）只聽命令，不算在內
const picked = () => [...ui.sel].map(i => R.squad(S, i)).filter(Boolean), mixTxt = () => { const c = { patrol: 0, guard: 0, job: 0 }; for (const q of picked()) if (canRoam(q)) c[stateOf(q)]++; const L = [['patrol', '巡邏'], ['guard', '駐守'], ['job', '派出去']].filter(([k]) => c[k]); return L.length > 1 ? `混合：${L.map(([k, t]) => `${c[k]} 隊${t}`).join('、')}。` : L[0] ? `都在${{ patrol: '巡邏', guard: '駐守', job: '外面辦事' }[L[0][0]]}。` : ''; };
const NEAR = 14, around = () => { const P = picked(); return troops().filter(q => !ui.sel.has(q.id) && !R.isHero(q) && P.some(p => R.dist(p, q) < NEAR)); };
function stanceUI() { const L = picked().filter(canRoam), st = new Set(L.map(stateOf)), one = st.size === 1 ? [...st][0] : ''; for (const [id, v] of [['bPatrol', 'patrol'], ['bGuard', 'guard']]) { $(id).classList.toggle('on', one === v); $(id).setAttribute('aria-pressed', one === v); $(id).classList.toggle('mix', st.size > 1); $(id).disabled = !L.length; } $('bNear').disabled = !around().length; $('bMulti').disabled = mySq().length < 2; }
$('bPatrol').onclick = () => setStance('patrol'); $('bGuard').onclick = () => setStance('guard'); $('bNear').onclick = () => { for (const q of around()) ui.sel.add(q.id); sound.play('click0', .4); refresh(); };
$('chips').onclick = e => { if (pressed) { pressed = false; return; } const b = e.target.closest('[data-q]'); if (!b) return; sound.play('click0', .4); close(); const L = mySq(), k = b.dataset.q, now = performance.now();
  if (k === 'wait') return toast(`${R.UNIT['h' + S.fac[0]].n}還在大篝火休息，${Math.ceil(me().back)} 秒後回來`);
  if (k === 'rest') return toast(`剛倒下的隊伍，位子還要 ${Math.ceil(R.waits(S, 0)[0] || 0)} 秒才能補`);
  if (k === 'new') { ui.sel.clear(); ui.multi = false; open = { id: 'h' }; return refresh(); }
  if (k === 'all') { const A = troops().length ? troops() : L, all = A.every(q => ui.sel.has(q.id)); ui.sel.clear(); if (!all) A.forEach(q => ui.sel.add(q.id)); ui.multi = false; did(all ? '取消選取' : `選了 ${nums([...ui.sel])}`); return refresh(); }
  const id = +k, q = R.squad(S, id); if (!q) return; if (chipTap.id === k && now - chipTap.t < 350) { V.at.x = q.x; V.at.z = q.z + 4; if (!ui.multi) ui.sel.clear(); ui.sel.add(id); } else if (ui.multi || e.shiftKey || ui.shift) ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id); else { const only = ui.sel.size === 1 && ui.sel.has(id); ui.sel.clear(); if (!only) ui.sel.add(id); } if (!ui.sel.size) ui.multi = false; did(ui.sel.size ? `選了 ${nums([...ui.sel])}` : '取消選取'); chipTap = { t: now, id: k }; refresh(); };
$('bNo').onclick = () => { if (ui.sel.size) { did('取消選取'); unsel(); } else if (undo) { duo.act('recall', undo.L); did('收回命令'); undo = null; } refresh(); };
$('bMulti').onclick = () => { ui.multi = !ui.multi; refresh(); }; const unsel = () => { ui.sel.clear(); ui.multi = false; ui.aim = null; };

// ---------- 地圖上的手指：點、拖、捏 ----------
const ptr = new Map(); let drag = null, vel = { x: 0, z: 0 };
const cv = $('cv');
cv.addEventListener('pointerdown', e => { sound.init(); if (cine) { did('跳過片頭'); return endCine(); } if (e.isPrimary) ptr.clear(); try { cv.setPointerCapture(e.pointerId); } catch { /* 模擬事件 */ } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); vel.x = vel.z = 0; if (ptr.size === 1) drag = { x: e.clientX, y: e.clientY, g: V.pick(e.clientX, e.clientY), moved: false }, ui.aim = playing && !S.over && !covered(e.clientY) ? ui.sel.size ? aim(e.clientX, e.clientY) : (drag.soft = soft(e.clientX, e.clientY)) : null, ui.touch = !ui.sel.size && !ui.aim && playing && !S.over && !covered(e.clientY) ? hit(e.clientX, e.clientY).q || null : null; else if (drag) { ui.aim = ui.touch = null; drag.moved = true; const [a, b] = [...ptr.values()]; drag.d = Math.hypot(a.x - b.x, a.y - b.y); drag.z = V.zoom; } });
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p || !drag || !playing) return; p.x = e.clientX; p.y = e.clientY;
  if (ptr.size >= 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (drag.d) zoomTo = 0, V.zoom = Math.min(FAR(), Math.max(.6, drag.z * drag.d / d)); return; }
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < (e.pointerType === 'mouse' ? 6 : 14)) return; if (!drag.moved) { drag.moved = true; ui.aim = ui.touch = null; drag.g = V.pick(e.clientX, e.clientY); return; }
  const g = V.pick(e.clientX, e.clientY), dx = drag.g.x - g.x, dz = drag.g.z - g.z; V.at.x += dx; V.at.z += dz; vel = { x: dx * 28, z: dz * 28 }; V.camera(); drag.g = V.pick(e.clientX, e.clientY); });
const up = e => { if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); if (ptr.size === 1 && drag) { const a = [...ptr.values()][0]; drag.g = V.pick(a.x, a.y); drag.d = 0; } if (!ptr.size) { if (drag && !drag.moved && e.type === 'pointerup') { Object.assign(mapTap, { x: drag.x, y: drag.y, t: performance.now() }); tap(drag.x, drag.y, drag.soft); } drag = null; ui.aim = ui.touch = null; } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { zoomTo = 0; V.zoom = Math.min(FAR(), Math.max(.6, V.zoom * (1 + e.deltaY * .001))); }, { passive: true });
const near = (L, x, y, r, h) => { let b = null, d = r; for (const o of L) { const p = V.proj(o.x, h(o), o.z), k = Math.hypot(p.x - x, p.y - y); if (k < d) { d = k; b = o; } } return b && { o: b, d }; };
// 據點：按在房子的任何一塊都算。房子蓋在火堆後面，畫面上比火堆高出一大截，只看火堆的位置會有一半按不到。p＝離火堆多遠
function nearSite(x, y) { let b = null; for (const o of S.sites) { const c = V.proj(o.x, o.type === 'home' ? 2.2 : 1, o.z), p = Math.hypot(c.x - x, c.y - y), r = V.box(o), k = r ? Math.hypot(Math.max(0, r.l - x, x - r.r), Math.max(0, r.t - y, y - r.b)) + 12 : 99, d = Math.min(p, k); if (d < (p < 52 ? 52 : 30) && (!b || d < b.d || d === b.d && p < b.p)) b = { o, d, p }; } return b; }
const things = (x, y) => [nearSite(x, y), near(S.relics.filter(r => r.home < 0 && !r.by), x, y, 40, () => 1), near(S.caps, x, y, 40, () => 1.2)];
// 已經選了人時，這一點會派去哪裡。自己的別隊不算目標：下令時絕不會改到選了誰
function aim(x, y) { const [s, r, c] = things(x, y), g0 = V.pick(x, y), wl = S.walls.map(w => ({ w, d: w.own === 1 && w.busy <= 0 ? closest(w, g0).d : 9 })).sort((a, b) => a.d - b.d)[0]; if (wl && wl.d < 1.5 && !(c && c.d < 26) && !(s && s.d < 26)) return { to: { wall: wl.w.id }, at: closest(wl.w, g0), foe: 1 }; if (c && (!s || c.d < s.d) && (!r || c.d < r.d)) return { to: { cap: c.o.id }, at: c.o, solo: 1 }; if (r && (!s || r.d < s.d)) return { to: { relic: r.o.id }, at: r.o, solo: 1 }; if (s) return { to: { site: s.o.id }, at: s.o, foe: s.o.own === 1 }; 
  const e = near(S.squads.filter(q => q.own === 1 && R.visible(S, q)), x, y, 34, () => 1.8), t = e && S.sites.filter(s => s.own === 1 && R.dist(s, e.o) < 12).sort((a, b) => R.dist(a, e.o) - R.dist(b, e.o))[0]; if (t) return { to: { site: t.id }, at: t, foe: 1 }; // 點到守軍＝打他守的那座
  const g = V.pick(x, y); return { to: g, at: g }; }
const covered = y => y > $('chips').getBoundingClientRect().top - 5; // 按鈕之間的縫：不要變成對後面的地圖下令
// 沒選人時，這一點點到的是誰。直接按在徽章上就是那一個；否則看腳下：跪下的人先（他會走），再來是自己人，敵人不能蓋過據點
function hit(x, y) {
  const mine = mySq(), foes = S.squads.filter(o => o.own === 1 && R.visible(S, o)); let b = null, bd = 24;
  for (const [k, L] of [['c', S.caps], ['q', mine], ['e', foes]]) for (const o of L) { const p = ui.pos.get(o.id), d = p ? Math.hypot(p.x - x, p.y - y) + (k === 'e' ? 5 : 0) : 99; if (d < bd) { bd = d; b = { [k]: o }; } }
  const [s, r, c] = things(x, y); if (b && !(b.e && s && s.d < 14 && bd > 13)) return b; const q = near(mine, x, y, 40, () => 1.2), e = near(foes, x, y, 40, () => 1.2), sd = s ? s.o.own === 0 ? s.p : s.d : 99; // 自己的據點旁常站著自己人，照舊看離火堆多遠，才點得到人
  if (c && c.d < sd && (!q || c.d < 26 || c.d < q.d)) return { c: c.o }; if (q && q.d < sd * .8) return { q: q.o }; if (r && r.d < sd) return { r: r.o }; if (s && (sd < 34 || !e || e.d > sd * .5)) return { s }; return e ? { e: e.o } : { s };
}
// 剛派出去的那幾秒，再點一次就改派同一隊。只認空地和敵人的據點：點自己人、自己的據點、冷火堆照常打開，不會誤派
function soft(x, y) { if (!softIds().length) return null; const h = hit(x, y); if (h.c || h.q || h.r || h.e || h.s && h.s.o.own !== 1) return null; const a = aim(x, y); return a.foe || a.to.x !== undefined ? a : null; }
function tap(x, y, re) {
  if (!playing || S.over || covered(y)) return; const ids = [...ui.sel].filter(i => R.squad(S, i));
  if (ids.length) { const a = aim(x, y); send(a.solo ? [ids.map(i => R.squad(S, i)).sort((p, q) => R.dist(p, a.at) - R.dist(q, a.at))[0].id] : ids, a.to); unsel(); return refresh(); }
  if (re && softIds().length) { did('改派剛才那隊'); resend(re.to); return refresh(); }
  const { s, r, c, q, e } = hit(x, y);
  if (c) { did(`看跪下的${c.name}`); sound.play('click0', .4); open = { cap: c.id }; shown = ''; return refresh(); }
  if (q) { close(); did(`選 ${who(q)}`); ui.sel.add(q.id); sound.play('click0', .4); return refresh(); }
  if (e) { close(); did(`看敵人的${kn(e)}`); sound.play('click0', .4); const u = R.UNIT[e.k], fear = Object.keys(R.UNIT).find(j => R.UNIT[j].beats === e.k); bubbles = bubbles.filter(b => b.id !== e.id).concat({ id: e.id, txt: u.hero ? `${u.n}：${u.d}` : `${R.FACTION[e.fac].n}的${kn(e)}${arm(e) !== e.k ? '，' + R.EVO[e.k][arm(e)].d : ''}${fear ? '，怕' + R.UNIT[fear].n : '，滅火最快'}`, t: 3 }); return refresh(); }
  if (r) { did('點古老火種，還沒選隊伍'); toast('古老火種：選一隊人再點它，他們會自己搬回家', '', r); return; }
  if (s) { did('打開 ' + sid(s.o)); sound.play('click0', .4); open = { id: s.o.id }; shown = ''; refresh(); const p = V.proj(s.o.x, 0, s.o.z), lim = H - $('dock').offsetHeight - 40; if (p.y > lim) { const a = V.pick(W / 2, p.y), b = V.pick(W / 2, lim - 30); pan = { x: 0, z: a.z - b.z }; } } else { const g = V.pick(x, y), m = [...S.sites].sort((a, b) => R.dist(a, g) - R.dist(b, g))[0]; did(`空地，${open ? '關掉面板' : '沒反應'}（最近的是 ${sid(m)}，差 ${R.dist(m, g).toFixed(1)}）`); close(); refresh(); }
}
let pan = null;
const miniW = () => R.W * 2 + 10, miniH = () => R.H * 2 + 4, miniGo = e => { const r = mini.getBoundingClientRect(); V.at.x = ((e.clientX - r.left) / r.width - .5) * miniW(); V.at.z = ((e.clientY - r.top) / r.height - .5) * miniH() + 4; }; mini.addEventListener('pointerdown', e => { try { mini.setPointerCapture(e.pointerId); } catch { /* 模擬事件 */ } miniGo(e); }); mini.addEventListener('pointermove', e => { if (e.buttons) miniGo(e); });
function drawMini() {
  const w = 148, h = 224, mw = miniW(), X = x => (x / mw + .5) * w, Z = z => (z / miniH() + .5) * h; mc.clearRect(0, 0, w, h);
  for (const l of R.LINES) { mc.lineWidth = l.w * 2 / mw * w; mc.strokeStyle = l.k === 'gully' ? '#4a3020' : '#8a8088'; mc.beginPath(); if (l.k === 'gully') for (const p of l.pts) mc.lineTo(X(p.x), Z(p.z)); else for (const s of R.BLOCK) if (s.k === l.k) { mc.moveTo(X(s.a.x), Z(s.a.z)); mc.lineTo(X(s.b.x), Z(s.b.z)); } mc.stroke(); }
  for (const s of R.ZONES) { mc.beginPath(); mc.arc(X(s.x), Z(s.z), s.r / mw * w, 0, 7); if (s.k === 'woods') { mc.fillStyle = '#3f6a3a'; mc.fill(); } else { mc.strokeStyle = '#d8ccb8'; mc.lineWidth = 2.5; mc.setLineDash([4, 4]); mc.stroke(); mc.setLineDash([]); } }
  for (const s of S.sites) if (s.own >= 0) { const r = R.radius(S, s) / mw * w, g = mc.createRadialGradient(X(s.x), Z(s.z), 0, X(s.x), Z(s.z), r), c = color(s.own, S.side[s.own].age); g.addColorStop(0, c + 'aa'); g.addColorStop(1, c + '00'); mc.fillStyle = g; mc.fillRect(X(s.x) - r, Z(s.z) - r, r * 2, r * 2); }
  mc.lineWidth = 2.5; for (const e of R.EDGES) { const a = R.site(S, e[0]), b = R.site(S, e[1]), k = a.own >= 0 && a.own === b.own; mc.strokeStyle = k ? (a.linked && b.linked ? color(a.own, S.side[a.own].age) : '#ff4020') : '#ffffff22'; mc.beginPath(); mc.moveTo(X(a.x), Z(a.z)); mc.lineTo(X(b.x), Z(b.z)); mc.stroke(); }
  for (const s of S.sites) { mc.fillStyle = s.own < 0 ? '#8a7f78' : color(s.own, S.side[s.own].age); mc.beginPath(); mc.arc(X(s.x), Z(s.z), s.land === 'home' ? 8 : 4.5, 0, 7); mc.fill(); if (S.t - s.hurt < 3 && s.own === 0 && S.t % .6 < .3) { mc.strokeStyle = '#ff5030'; mc.lineWidth = 4; mc.beginPath(); mc.arc(X(s.x), Z(s.z), 13, 0, 7); mc.stroke(); } }
  mc.lineWidth = 4; for (const w of S.walls) if (w.busy <= 0) { mc.strokeStyle = w.own ? hex(RING[S.fac[1]]) : '#fff0cf'; mc.beginPath(); for (const p of w.pts) mc.lineTo(X(p.x), Z(p.z)); mc.stroke(); }
  for (const q of S.squads) if (R.visible(S, q)) { mc.fillStyle = q.own ? hex(RING[S.fac[1]]) : '#fff'; mc.fillRect(X(q.x) - 3.5, Z(q.z) - 3.5, 7, 7); if (ui.sel.has(q.id)) { mc.strokeStyle = GOLD; mc.lineWidth = 4; mc.beginPath(); mc.arc(X(q.x), Z(q.z), 11, 0, 7); mc.stroke(); } } for (const r of S.relics) if (r.home < 0) { mc.fillStyle = '#ffe08a'; mc.save(); mc.translate(X(r.x), Z(r.z)); mc.rotate(.785); mc.fillRect(-4, -4, 8, 8); mc.restore(); }
  const a = V.pick(0, 60), b = V.pick(W, 60), c = V.pick(W, H), d = V.pick(0, H); mc.strokeStyle = '#ffffffb0'; mc.lineWidth = 2; mc.beginPath(); for (const p of [a, b, c, d]) mc.lineTo(X(p.x), Z(p.z)); mc.closePath(); mc.stroke();
}
// ---------- 疊在 3D 上面的字：血條、火力條、泡泡 ----------
const GOLD = '#ffd27a', FAR = () => 2.7 * Math.max(R.W / 24, R.H / 48); // 拉到最遠剛好看得到整張地圖
function badge(k, own, x, y, r, on) { // 我方是圓的、米色邊；敵方是菱形、對方火的顏色
  cx.save(); cx.translate(x, y); cx.beginPath(); if (own) { const d = r * 1.32; cx.moveTo(0, -d); cx.lineTo(d, 0); cx.lineTo(0, d); cx.lineTo(-d, 0); cx.closePath(); } else cx.arc(0, 0, r, 0, 7);
  cx.lineJoin = 'round'; cx.lineWidth = 6; cx.strokeStyle = '#0c0a10d8'; cx.stroke(); cx.lineWidth = 3; cx.strokeStyle = own ? hex(RING[S.fac[1]]) : on ? GOLD : '#fff0cf'; cx.stroke(); cx.fillStyle = UI[k][0]; cx.fill(); const s = r * (own ? 1.05 : 1.25) / 24; cx.scale(s, s); cx.translate(-12, -12); cx.fillStyle = '#fff'; cx.fill(UP[k]); cx.restore(); }
function overlay(dt) {
  const k = ov.width / W; cx.setTransform(k, 0, 0, k, 0, 0); cx.clearRect(0, 0, W, H); cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const F = (n, w = 600) => { cx.font = `${w} ${n}px "PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif`; }, bar = (x, y, w, v, c, h = 5) => { cx.fillStyle = '#0c0a10cc'; cx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); cx.fillStyle = c; cx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, v)), h); }, txt = (t, x, y, c) => { cx.lineWidth = 3.5; cx.lineJoin = 'round'; cx.strokeStyle = '#0c0a10d0'; cx.strokeText(t, x, y); cx.fillStyle = c; cx.fillText(t, x, y); };
  const pick = ui.aim?.foe && ui.aim.to.site || open?.id, tgt = pick && R.site(S, pick).own >= 0 && R.site(S, pick).type !== 'home' ? new Set(R.behind(S, pick)) : null; ui.doom = tgt; // 會跟著斷的那幾條線在地上變紅，不另外寫字
  const tail = s => ui.sel.size && s.own === 1 && s.type !== 'home' && R.behind(S, s.id).length; // 選了隊伍、正在挑目標時才標
  for (const s of S.sites) { const p = V.proj(s.x, 0, s.z + 2.6); if (p.x < -40 || p.x > W + 40 || p.y < 0 || p.y > H) continue; F(13);
    if (s.own < 0) { if ((R.canLight(S, 0, s) || R.canCamp(S, 0, s)) && !S.workers.some(w => w.own === 0 && w.to === s.id)) txt(R.LAND[s.land], p.x, p.y + 8, '#e8d6bd'); continue; }
    if (V.zoom < 1.9 || s.type === 'home' || s.type === 'beacon' || R.POST[s.type]?.fac) { const n = tail(s); txt(place(s) + (n ? `・斷 ${n} 座` : ''), p.x, p.y + 8, n ? '#ffb9a6' : hex(FIRE[S.fac[s.own]][2])); } const v = s.fire / R.fireMax(S, s); if (v < .98 || s.type === 'home') bar(p.x, p.y + 18, s.type === 'home' ? 64 : 42, v, s.linked ? color(s.own, S.side[s.own].age) : '#ff4a2c');
    if (!s.linked) txt('斷線', p.x, p.y + 34, '#ff8a70'); if (s.queue.length && s.own === 0) bar(p.x, p.y + 27, 42, s.queue[0].t / R.UNIT[s.queue[0].k].time, '#e8d6bd', 3); }
  if (V.zoom < 1.9) for (const z of R.ZONES) { const p = V.proj(z.x, 0, z.z + z.r); if (p.x > -30 && p.x < W + 30 && p.y > 0 && p.y < H) { F(12); txt(z.k === 'woods' ? '密林' : '石陣', p.x, p.y + 4, z.k === 'woods' ? '#a8c890' : '#d8ccb8'); } }
  for (const w of S.walls) if (w.busy > 0 ? w.own === 0 : w.hp < w.max * .98) { const m = mid(w), p = V.proj(m.x, 3, m.z); bar(p.x, p.y, 44, w.busy > 0 ? 1 - w.busy / WALL.time : w.hp / w.max, w.busy > 0 ? '#e8d6bd' : w.own ? hex(RING[S.fac[1]]) : '#d8c8a8'); }
  for (const w of S.workers) if (w.own === 0) { const p = V.proj(w.x, 2.8, w.z); F(12); txt('點火人', p.x, p.y - 9, '#ffd9a8'); if (w.prog) bar(p.x, p.y, 34, w.prog / R.BUILD_T, '#ffb060'); }
  const B = []; ui.pos.clear(); for (const q of S.squads) { if (!R.visible(S, q)) continue; const p = V.proj(q.x, R.isHero(q) ? 5 : 3.1, q.z); if (p.x > -30 && p.x < W + 30 && p.y > 0 && p.y < H) B.push({ q, x: p.x, y: p.y }); } for (const c of S.caps) { const p = V.proj(c.x, 3.1, c.z); if (p.x > -30 && p.x < W + 30 && p.y > 0 && p.y < H) B.push({ q: c, c, x: p.x, y: p.y }); }
  for (let k = 0; k < 12; k++) for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], dx = b.x - a.x; if (Math.abs(b.y - a.y) < 32 && Math.abs(dx) < 40) { const d = (40 - Math.abs(dx)) / 2 * (dx < 0 || (dx === 0 && a.q.id > b.q.id) ? -1 : 1); a.x -= d; b.x += d; } } // 幾隊擠在一起時把徽章推開，才看得清楚、點得準
  // 選到的那隊：放大、金邊、頭上掛名牌，其他自己人變淡。剛派出去的四秒內名牌還在，看得到是誰走了
  const hot = q => q.own === 0 && (ui.sel.has(q.id) || ui.touch === q), any1 = ui.sel.size || ui.touch, tagAt = (t, x, y, on) => { F(on ? 14 : 13, 700); const w = cx.measureText(t).width + 14, X = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, x)); cx.fillStyle = on ? GOLD : '#1f1719f2'; cx.beginPath(); cx.roundRect ? cx.roundRect(X - w / 2, y - 11, w, 22, 7) : cx.rect(X - w / 2, y - 11, w, 22); if (on) { cx.moveTo(x - 6, y + 10); cx.lineTo(x, y + 17); cx.lineTo(x + 6, y + 10); } cx.fill(); cx.fillStyle = on ? '#2b170b' : '#fff0cf'; cx.fillText(t, X, y + .5); };
  for (const { q, c, x, y } of B.sort((a, b) => hot(a.q) - hot(b.q))) { if (c) { ui.pos.set(c.id, { x, y: y - 14 }); badge(c.k, c.own, x, y - 15, 12); bar(x, y + 2, 36, c.talk ? c.talk / R.TALK_T : c.t / R.CAP_T, c.talk ? '#fff' : '#d8c8a8', 4); F(12); txt('跪下了', x, y - 38, '#fff0cf'); continue; } const on = hot(q), big = R.isHero(q), late = ui.last.has(q.id), r = (on ? 17 : 13.5) + (big ? 3.5 : 0); ui.pos.set(q.id, { x, y: y - 14 }); cx.globalAlpha = any1 && !on && q.own === 0 ? .5 : 1; bar(x, y, 36, q.hp / q.max, q.own ? hex(RING[S.fac[1]]) : q.hp < q.max * .35 ? '#ff6a4d' : '#ffc46a'); badge(arm(q), q.own, x, y - 17, r, on);
    if (big && !on) { F(13, 800); txt(q.name, x, y - 48, hex(FIRE[S.fac[q.own]][2])); }
    if (q.own === 0 && !big) { const X = x + r * .85, Y = y - 17 + r * .75; cx.beginPath(); cx.arc(X, Y, 8.5, 0, 7); cx.fillStyle = on ? GOLD : '#fff0cf'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = '#0c0a10'; cx.stroke(); F(12, 800); cx.fillStyle = '#2b170b'; cx.fillText(num(q.id), X, Y + .5); }
    cx.globalAlpha = 1; if (on || (late && !big)) tagAt(big || on && ui.sel.size > 1 ? q.name : `${num(q.id)} ${q.name}`, x, y - 54, on); }
  for (const id of ui.sel) { const q = R.squad(S, id); if (!q || B.some(b => b.q === q)) continue; // 選到的人在畫面外：在邊上指出他在哪個方向
    const dx = q.x - V.at.x, dz = q.z - V.at.z, t = 150, b = $('act').getBoundingClientRect().top - 40, mx = W / 2, my = (t + b) / 2, k = Math.min((W / 2 - 40) / Math.max(.01, Math.abs(dx)), (b - t) / 2 / Math.max(.01, Math.abs(dz))), x = Math.min(mx + dx * k, W - (my + dz * k < 250 ? 130 : 40)), y = my + dz * k, a = Math.atan2(dz, dx);
    cx.save(); cx.translate(x, y); cx.rotate(a); cx.fillStyle = GOLD; cx.beginPath(); cx.moveTo(33, 0); cx.lineTo(22, -9); cx.lineTo(22, 9); cx.fill(); cx.restore(); badge(q.k, 0, x, y, 15, true); tagAt(`${num(id)} ${q.name}`, x, y + (dz < 0 ? 32 : -32), false); }
  if (ui.aim && !drag?.moved) { const a = ui.aim, p = V.proj(a.at.x, .1, a.at.z), c = a.foe ? '#ff6a4d' : '#fff0cf'; for (const [w, k] of [[7, '#0c0a10b0'], [3.5, c]]) { cx.lineWidth = w; cx.strokeStyle = k; cx.beginPath(); cx.ellipse(p.x, p.y, 46, 30, 0, 0, 7); cx.stroke(); } F(16, 700); txt((a.foe && !a.to.wall ? '去打' : '去') + goal(a.to), p.x, p.y - 62, c); } // 手指按下就先看到會派去哪；滑開就不算
  bubbles = bubbles.filter(b => { b.t -= dt; const q = b.id && R.squad(S, b.id); if (b.t <= 0 || (b.id && !q)) return false; const o = q || b, p = V.proj(o.x, 3.1, o.z); F(b.up ? 14 : 13, 700); if (b.up) { cx.globalAlpha = Math.min(1, b.t); txt(b.txt, p.x, p.y - (1.6 - b.t) * 26, '#ffb060'); cx.globalAlpha = 1; return true; }
    const w = cx.measureText(b.txt).width + 18, x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, p.x)), y = p.y - (hot(q) || ui.last.has(q.id) ? 82 : 46); cx.fillStyle = q.own ? '#e4e4d8' : '#fbeed6'; cx.beginPath(); cx.roundRect ? cx.roundRect(x - w / 2, y - 13, w, 26, 9) : cx.rect(x - w / 2, y - 13, w, 26); cx.moveTo(p.x - 5, y + 12); cx.lineTo(p.x, y + 19); cx.lineTo(p.x + 5, y + 12); cx.fill(); cx.fillStyle = '#2b1a12'; cx.fillText(b.txt, x, y + .5); return true; });
  if (S.cyc.night || S.cyc.warned) { const a = S.cyc.night ? .55 : .25, g = cx.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, H * .75); g.addColorStop(0, '#0c041a00'); g.addColorStop(1, `rgba(16,4,36,${a})`); cx.globalCompositeOperation = 'destination-over'; cx.fillStyle = g; cx.fillRect(0, 0, W, H); cx.globalCompositeOperation = 'source-over'; }
}
// ---------- 主迴圈 ----------
let lastT = 0, acc = 0, slow = 0, frames = 0;
function advance(dt) { acc += dt; while (acc >= .05) { acc -= .05; if (S.pvp) patrol(S, 1, .05); else think(S, 1, mind, .05); patrol(S, 0, .05); R.step(S, .05); if (S.over) break; } events(); }
// 配樂跟著戰況疊：據點越多弦樂越滿，打起來加鼓和對手的樂器，入夜換長夜，我方大燈塔亮著就是大合奏
let fightT = -9, mixT = 0;
function music() {
  if (S.over) return sound.mix({ amb_fire: .08 }); const n = S.sites.filter(s => s.own === 0 && s.linked && s.busy <= 0).length, war = S.t < fightT, foe = 's_war_' + S.fac[1], day = 's_day_' + S.fac[0], more = 's_grow_' + S.fac[0], quiet = paused ? .5 : 1;
  const m = S.cyc.night ? { s_night: .8, s_drum: war ? .5 : 0, amb_night: .2, amb_fire: .06 } : R.shining(S, 0) ? { s_beacon: .7, amb_fire: .06 }
    : war || R.shining(S, 1) ? { [foe]: .75, amb_fire: .06 } : { [day]: .95, [more]: .8 * Math.max(0, Math.min(1, (n - 2) / 4)), amb_fire: .1 };
  for (const k in m) m[k] *= quiet; sound.mix(m, war ? .5 : 1.6);
}
let logT = 0;
function frame(dt) {
  if (!playing && (mixT += dt) > .3) { mixT = 0; sound.mix({ s_title: .9, amb_fire: .1 }); }
  film(dt); const guest = playing && duo.frame(dt), still = paused || duo.hold(); if (guest) events(); else if (playing && !still && !S.over && !cine) { advance(dt); saveT += dt; if (saveT > 5) { saveT = 0; save(); } } if (playing && (logT += dt) > 5) { logT = 0; log.save(); }
  if (!playing) V.at.x = Math.sin(performance.now() / 5000) * .5; descend();
  if (!drag && playing) { V.at.x += vel.x * dt; V.at.z += vel.z * dt; const k = Math.exp(-dt * 5); vel.x *= k; vel.z *= k; if (pan) { const f = Math.min(1, dt * 7); V.at.z += pan.z * f; pan.z *= 1 - f; if (Math.abs(pan.z) < .05) pan = null; } }
  if (playing && keys.size) { const v = dt * 26 * V.zoom; V.at.x += (keys.has('arrowright') - keys.has('arrowleft')) * v; V.at.z += (keys.has('arrowdown') - keys.has('arrowup')) * v; }
  if (zoomTo) { V.zoom += (zoomTo - V.zoom) * Math.min(1, dt * 7); if (Math.abs(zoomTo - V.zoom) < .01) { V.zoom = zoomTo; zoomTo = 0; } }
  ui.marks = ui.marks.filter(m => (m.t += dt) < .6);
  ui.last = new Set(undo && undo.S === S && performance.now() - undo.t < SOFT ? undo.L.map(o => o.id) : []);
  V.all = !!cine || !playing; V.frame(S, still && playing && !cine ? 0 : dt, ui); if (playing) { if (!cine && !outro) overlay(still ? 0 : dt); uiT += dt; if (uiT > .2) { uiT = 0; refresh(); if (S.over) endWait(); const f = S.squads.filter(q => q.act === 'hit' && R.visible(S, q) && V.on(q.x, q.z)); if (f.length && !paused) sound.play(any(['sword0', 'clash0', 'sword1']), .16, 1, .3); if (f.length > 1) fightT = S.t + 5; music(); } }
  for (const m of msgs) { m.old += dt; if (m.on) m.left -= dt; } const was = msgs.length; msgs = msgs.filter(m => m.left > 0 && m.old < 14); if (was !== msgs.length && playing) drawBar();
}
function loop(t) { requestAnimationFrame(loop); const raw = (t - lastT) / 1000; lastT = t; if (woke) woke = false; else if (playing && !paused && !cine && raw > 0) stall(raw); if (raw > 1 || raw <= 0) return; frame(Math.min(.1, raw)); // 跑不動就自動降畫質
  if (playing && !paused) { frames++; slow += raw; if (frames >= 150) { if (slow / frames > .036 && V.q > 0) { V.q--; V.resize(W, H); } frames = slow = 0; } } }
function resize() { W = innerWidth; H = innerHeight; const k = Math.min(devicePixelRatio || 1, 2); ov.width = W * k; ov.height = H * k; V.q = pref.q; V.resize(W, H); }

$('bPause').onclick = () => { setPause(!paused); if (paused && !duo.on) toast('暫停中，還是可以下命令'); }; $('bMenu').onclick = () => { if (!duo.on) setPause(true); $('menu').querySelector('h2').textContent = duo.on ? '選單' : '暫停中'; $('menuNote').hidden = !duo.on; quitAsk = false; $('menu').scrollTop = 0; labels(); $('menu').classList.add('on'); $('menuLog').innerHTML = logRow(log.cur); }; $('bBack').onclick = () => { $('menu').classList.remove('on'); if (!duo.on) setPause(false); };
let quitAsk = false; // 離開要再按另一顆，免得亂點就結束
const labels = () => { $('bQuit2').hidden = !quitAsk; $('bQuit2').textContent = duo.on ? '真的離開，兩邊都會結束' : '真的放棄這場'; $('bQuit').textContent = quitAsk ? '先不要離開' : duo.on ? '離開對戰' : '放棄這場，回標題'; $('bSnd').textContent = '聲音：' + (pref.snd ? '開' : '關'); $('bQual').textContent = '畫質：' + ['省電', '一般', '細緻'][pref.q]; $('ver').textContent = document.querySelector('#title .v').textContent = 'v' + VERSION; for (const b of $('diff').children) b.classList.toggle('on', +b.dataset.d === pref.diff);
  const seg = (id, L, now) => { $(id).innerHTML = L.map(([k, n, off]) => `<button data-v="${k}" class="${k == now ? 'on' : ''}" ${off ? 'disabled' : ''}>${n}</button>`).join(''); }, F = Object.entries(R.FACTION);
  seg('me', F.map(([k, f]) => [k, f.n]), pref.me); seg('foe', F.map(([k, f]) => [k, f.n, k === pref.me]), pref.foe); seg('map', R.MAPS.map((m, i) => [i, m.n]), pref.map); const f = R.FACTION[pref.me], P = R.POWER[pref.me], X = R.POST[f.post]; const U = R.UNIT['h' + pref.me]; $('about').innerHTML = `<b>${f.s}</b>：${f.d}。<br><b>${U.n}</b>：${U.d}。<br><b>${X.n}</b>：${X.d}。<br><b>${P.n}</b>：${P.d}。<br>${R.MAPS[pref.map].n}：${R.MAPS[pref.map].d}。`; };
for (const id of ['me', 'foe', 'map']) $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.disabled) return; pref[id] = id === 'map' ? +b.dataset.v : b.dataset.v; if (id === 'me' && pref.me === pref.foe) pref.foe = Object.keys(R.FACTION).find(k => k !== pref.me); savePref(); labels(); demo(); if (id === 'me') sound.pick(pref.me); };
$('bSnd').onclick = () => { pref.snd = !pref.snd; sound.set(pref.snd); savePref(); labels(); }; $('bQual').onclick = () => { pref.q = (pref.q + 2) % 3; savePref(); resize(); labels(); }; $('bLogs').onclick = showLogs; $('bQuit').onclick = () => { quitAsk = !quitAsk; labels(); }; $('bQuit2').onclick = () => { if (!duo.on) store.del(KEY); toTitle(); }; $('bDuo').onclick = () => { sound.init(pref.me); duo.menu(); };
$('diff').onclick = e => { const b = e.target.closest('[data-d]'); if (b) { pref.diff = +b.dataset.d; savePref(); labels(); } }; $('bNew').onclick = () => { sound.init(pref.me); start(); $('bNew').blur(); }; $('bCont').onclick = () => { sound.init(); const s = store.get(KEY); if (!s || !R.restore(s.S)) { store.del(KEY); toTitle(); return; } start(s); setPause(true); toast('接回上一場，按右上角繼續'); }; $('grow').onclick = () => { if (!me().grow) growPick(); };
$('pow').onclick = () => { if (!playing || S.over) return; const p = me(), P = R.POWER[S.fac[0]]; if (duo.act('usePower')) { did('用招式'); seen.pow = 1; events(); } else { did('招式現在不能用'); sound.play('no0', .5); toast(p.powT > 0 ? `${P.n}正在生效` : !R.hero(S, 0) ? `${R.UNIT['h' + S.fac[0]].n}倒下了，回來才能用${P.n}` : p.powCd > 0 ? `${P.n}還要等 ${Math.ceil(p.powCd)} 秒` : `${P.n}要 ${R.POW_COST} 餘燼。${P.d}`); } refresh(true); };
// 一鍵拉遠看整張地圖，再按一次回到原本的距離；兩指捏合也可以
let zoomTo = 0, zoomWas = 1.22, atWas = null; $('far').onclick = () => { const f = (zoomTo || V.zoom) > FAR() - .5, A = V.at; pan = null; vel.x = vel.z = 0; if (!f) { zoomWas = V.zoom; atWas = { x: A.x, z: A.z }; A.x = 0; A.z = 4; } else if (atWas && !A.x && A.z === 4) { A.x = atWas.x; A.z = atWas.z; } zoomTo = f ? Math.min(zoomWas, FAR() - .6) : FAR(); };
// 電腦鍵盤：方向鍵移動、1～8 選隊伍、A 全選、H 回家、空白鍵暫停、Esc 取消
const keys = new Set(); addEventListener('keydown', e => { if (cine && playing) { e.preventDefault(); return endCine(); } if (!playing || e.metaKey || e.ctrlKey || e.altKey) return; const k = /^Digit\d$/.test(e.code) ? e.code[5] : e.key.toLowerCase(), blocked = ['menu', 'pick', 'end', 'duo'].some(i => $(i).classList.contains('on')); if (blocked) { if (k === 'escape' && $('menu').classList.contains('on')) $('bBack').click(); return; }
  if (k.startsWith('arrow')) { keys.add(k); e.preventDefault(); } else if (k === ' ') { e.preventDefault(); if (!e.repeat) $('bPause').click(); } else if (k === 'escape') { if (open || ui.sel.size) { close(); unsel(); refresh(); } else $('bMenu').click(); } else if ((k === 'p' || k === 'g') && ui.sel.size) setStance(k === 'p' ? 'patrol' : 'guard'); else if (k === 'n' && ui.sel.size) $('bNear').click(); else if (k === 'e') $('chips').querySelector('.hero')?.click(); else if (k === 'q') { if (!e.repeat) $('pow').click(); } else if (k === 'z') { if (!e.repeat) $('far').click(); } else if (k === 'a') $('chips').querySelector('.all')?.click(); else if (k === 'h') { V.at.set(0, 0, homeZ() - 6); } else if (+k >= 1 && +k <= 9) { const id = [...ui.slot].find(([, i]) => i === +k - 1)?.[0]; ui.shift = e.shiftKey; if (id) $('chips').querySelector(`[data-q="${id}"]`)?.click(); ui.shift = false; } });
$('title').addEventListener('pointerdown', () => sound.init(pref.me));
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); const lift = () => { keys.clear(); ptr.clear(); drag = null; hold = false; ui.aim = ui.touch = null; }; addEventListener('blur', lift); // 切走時手指放開的通知可能收不到
document.addEventListener('visibilitychange', () => { lift(); woke = true; if (document.hidden) { log.save(); save(); if (playing && !S.over && !duo.on) setPause(true); } sound.sleep(document.hidden); }); addEventListener('pagehide', () => { log.save(); save(); }); addEventListener('resize', () => V && resize());
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());

async function copy(txt) { try { await navigator.clipboard.writeText(txt); return true; } catch { const t = document.createElement('textarea'); t.value = txt; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* 回傳 false */ } t.remove(); return ok; } }
// 兩人連線（duo.js）：指令都走 duo.act，單機時就是直接呼叫規則
const duo = createDuo({ version: VERSION, pref, savePref, sound, toast, setPause, demo, copy, title: toTitle, start: (g, rest) => start(null, g, rest), get S() { return S; }, get cine() { return cine; }, get paused() { return paused; }, get playing() { return playing; } });

// 一打開遊戲的短片頭：遊戲名稱和版本號亮著，鏡頭從上空降到標題畫面。載入時點一下會先放標題曲，片頭時點一下就跳過
const SPLASH = 4.2; let splash = null; const load = $('load');
function descend() { if (!splash) return; const k = Math.min(1, (performance.now() - splash.t) / 1000 / SPLASH), e = 1 - (1 - k) ** 3; V.zoom = splash.zoom + (FAR() - splash.zoom) * (1 - e); V.at.z = splash.z - 22 * (1 - e); if (k === 1) landed(); }
function landed() { if (!splash) return; V.zoom = splash.zoom; V.at.z = splash.z; splash = null; document.body.classList.remove('splash'); load.classList.add('out'); setTimeout(() => load.remove(), 700); }
load.addEventListener('pointerdown', () => sound.init(pref.me)); load.addEventListener('click', () => { sound.init(pref.me); landed(); }); addEventListener('keydown', () => { if (splash) { sound.init(pref.me); landed(); } });

try {
  $('ver0').textContent = 'v' + VERSION; load.querySelector('span').textContent = '正在生火';
  V = new View(cv); V.gags.sfx = (n, v, r) => sound.play(n, v, r, .4); sound.set(pref.snd); labels(); resize(); setPause(true); $('bMenu').innerHTML = ic('menu');
  await V.load(k => { $('load').querySelector('b').style.width = k * 100 + '%'; });
  toTitle(); const back = duo.resume(); if (back || duo.invited() || location.hash === '#test' || matchMedia('(prefers-reduced-motion:reduce)').matches) load.remove(); else { setTimeout(landed, SPLASH * 1000 + 800); splash = { t: performance.now(), zoom: V.zoom, z: V.at.z }; document.body.classList.add('splash'); load.classList.add('film'); load.querySelector('span').textContent = '點一下跳過'; } if (!back && duo.invited()) duo.menu(); if (location.hash !== '#test') requestAnimationFrame(loop);
  if (location.hash === '#test' || globalThis.EMBER_BROKER) Object.assign(window, { T: { R, V, ui, frame, advance, refresh, tap, hit, start, think, newMind, send, patrol, get S() { return S; }, set S(v) { S = v; } } }); // 自動測試用：自己控制時間
} catch (e) { console.error(e); $('load').innerHTML = '<span>火生不起來：這個瀏覽器可能不支援 3D，或網路斷了。<br>重新整理試試。</span>'; }
