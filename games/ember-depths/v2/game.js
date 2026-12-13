// 餘燼地城 v2・原型 0「燈芯村」
// 只驗證一件事：派一個村民下去，可能就再也回不來。
// 結構：工具 → 音效 → 資料（村民、祝福、敵人） → 存檔 → 地城生成 → 3D → 遠征 → 戰鬥 → 村子 → 介面 → 輸入 → 主迴圈
// 遊戲邏輯在 2D 平面上以「像素」計算（1 格 = 40px），繪圖時換成 3D（1 格 = 4 單位）。
import * as THREE from '../vendor/three.bundle.js';
const { GLTFLoader, cloneSkinned } = THREE;

// ---------- 工具 ----------
const $ = id => document.getElementById(id);
const VQ = new URL(import.meta.url).searchParams, VERSION = VQ.get('v') || '開發版';
const rand = (a, b) => a + Math.random() * (b - a), irand = (a, b) => Math.floor(rand(a, b + 1)), pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const T = 40, U = 0.1;
const cv = $('cv'), ov = $('ov'), octx = ov.getContext('2d'), mini = $('mini'), mctx = mini.getContext('2d');

let state = 'load', paused = false, time = 0, slow = 1, slowT = 0, shake = 0;
let MW = 44, MH = 34, map = new Uint8Array(MW * MH), seen = new Uint8Array(MW * MH);
let rooms = [], blk = [], props = [], enemies = [], shots = [], eshots = [], motes = [], parts = [], texts = [], corpses = [], inter = [], fxs = [];
let p = null, hero = null, curV = null, W = 0, H = 0, dpr = 1, touchMode = false;

// ---------- 音效（取樣＋即時合成的低鳴） ----------
let actx = null, master = null, drone = null, muted = false;
try { muted = localStorage.getItem('ember-v2-mute') === '1'; } catch (e) { /* 沒差 */ }
const SMP = {}, SMPN = { hit: 3, crit: 2, bones: 3, swing: 2, coin: 2, step: 3, boom: 3, hurt: 2, card: 3, chest: 3, gate: 3, block: 2 };
function audioInit() {
  if (actx) { if (actx.state !== 'running') actx.resume().catch(() => {}); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)(); master = actx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(actx.destination);
    for (const k in SMPN) for (let i = 0; i < SMPN[k]; i++) fetch(`../sfx/${k}${i}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Promise((ok, no) => actx.decodeAudioData(b, ok, no))).then(buf => { if (buf) (SMP[k] = SMP[k] || []).push(buf); }).catch(() => {});
    startDrone();
  } catch (e) { actx = null; }
}
function smp(k, vol = 0.5, rate = 1) { if (!actx || !SMP[k]) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = pick(SMP[k]); s.playbackRate.value = rate * rand(0.94, 1.06); g.gain.value = vol; s.connect(g); g.connect(master); s.start(); }
function tone(f, dur, type = 'sine', vol = 0.05, slide = 0) {
  if (!actx) return; const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, f + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function startDrone() { // 地底的低鳴：A 小調的空五度＋小三度，濾波器慢慢呼吸
  const g = actx.createGain(), lp = actx.createBiquadFilter(); g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 3; lp.connect(g); g.connect(master);
  const os = [[55, 'sawtooth', 0.2], [82.4, 'sawtooth', 0.14], [27.6, 'sine', 0.5], [65.4, 'triangle', 0.1], [77.8, 'triangle', 0]].map(([f, ty, v]) => { const o = actx.createOscillator(), og = actx.createGain(); o.type = ty; o.frequency.value = f; o.detune.value = rand(-7, 7); og.gain.value = v; o.connect(og); og.connect(lp); o.start(); return og; });
  const lfo = actx.createOscillator(), lg = actx.createGain(); lfo.frequency.value = 0.06; lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
  drone = { g, lp, os };
}
function setDrone(mode) { // village：溫一點、有小三度；dungeon：更暗；fight：濾波打開＋三全音陰影
  if (!drone) return; const t = actx.currentTime;
  drone.g.gain.setTargetAtTime(mode === 'off' ? 0 : mode === 'village' ? 0.13 : 0.17, t, 1.2);
  drone.lp.frequency.setTargetAtTime(mode === 'village' ? 520 : mode === 'fight' ? 760 : 300, t, 0.8);
  drone.os[3].gain.setTargetAtTime(mode === 'village' ? 0.12 : 0.02, t, 1.5);
  drone.os[4].gain.setTargetAtTime(mode === 'fight' ? 0.07 : 0, t, 0.6);
}
let crackT = 0, beatT = 0;
function ambience(dt) { // 村子的柴火聲、地城裡低血量的心跳
  if (!actx || muted) return;
  if (state === 'village' && (crackT -= dt) <= 0) { crackT = rand(0.05, 0.5); const n = actx.createBufferSource(), b = actx.createBuffer(1, 600, actx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 600; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / 600, 3); n.buffer = b; const g = actx.createGain(), f = actx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = rand(1200, 3500); g.gain.value = rand(0.02, 0.08) * (0.4 + save.fire / 100); n.connect(f); f.connect(g); g.connect(master); n.start(); }
  if (state === 'run' && p && p.hp < p.mhp * 0.3 && (beatT -= dt) <= 0) { beatT = 0.9; tone(52, 0.18, 'sine', 0.28); setTimeout(() => tone(46, 0.2, 'sine', 0.2), 180); }
}

// ---------- 資料：村民 ----------
const ROLE = {
  apprentice: { n: '鐵匠學徒', e: '🔨', model: 'knight', kind: 'melee', hp: 120, dmg: 14, aspd: 1.5, rng: 70, move: 150, sk: 'bash', ske: '🛡️', skn: '盾擊', skcd: 6, d: '近戰。拿得動盾牌，撐得比較久' },
  hunter: { n: '獵人', e: '🏹', model: 'h_rogue', w: 'h_crossbow', kind: 'bow', hp: 85, dmg: 11, aspd: 1.7, rng: 330, move: 160, sk: 'fan', ske: '🎯', skn: '散射', skcd: 6, d: '遠程。手弩，邊退邊打' },
  scribe: { n: '抄寫員', e: '📜', model: 'h_mage', w: 'h_staff', kind: 'orb', hp: 80, dmg: 17, aspd: 0.95, rng: 300, move: 150, sk: 'nova', ske: '🔥', skn: '火環', skcd: 7, d: '法術。火球會爆開，打一群' },
  woodcutter: { n: '伐木工', e: '🪓', model: 'h_barb', w: 'h_axe_1handed', kind: 'heavy', hp: 140, dmg: 24, aspd: 0.85, rng: 84, move: 140, sk: 'spin', ske: '🌀', skn: '旋斬', skcd: 7, d: '近戰。斧頭又慢又重' },
};
const TRAITS = {
  brave: { n: '膽大', d: '攻擊 +15%', f: s => { s.dmg *= 1.15; } },
  quick: { n: '手腳快', d: '移動 +12%', f: s => { s.move *= 1.12; } },
  tough: { n: '硬骨頭', d: '生命 +20%', f: s => { s.mhp *= 1.2; } },
  keen: { n: '好眼力', d: '暴擊 +12%', f: s => { s.crit += 0.12; } },
  medic: { n: '會包紮', d: '多帶一卷繃帶', f: s => { s.band += 1; } },
  nimble: { n: '身手靈活', d: '翻滾冷卻 −30%', f: s => { s.dcd *= 0.7; } },
  frail: { n: '體弱', d: '生命 −15%', bad: 1, f: s => { s.mhp *= 0.85; } },
  clumsy: { n: '笨手笨腳', d: '翻滾冷卻 +30%', bad: 1, f: s => { s.dcd *= 1.3; } },
  timid: { n: '怕黑', d: '攻擊 −10%', bad: 1, f: s => { s.dmg *= 0.9; } },
  limp: { n: '舊傷', d: '移動 −10%', bad: 1, f: s => { s.move *= 0.9; } },
  grief: { n: '悲痛', d: '攻擊 +20%、生命 −10%', grief: 1, f: s => { s.dmg *= 1.2; s.mhp *= 0.9; } },
  veteran: { n: '老手', d: '生命 +10%、攻擊 +5%', f: s => { s.mhp *= 1.1; s.dmg *= 1.05; } },
};
const GOOD = ['brave', 'quick', 'tough', 'keen', 'medic', 'nimble'], BAD = ['frail', 'clumsy', 'timid', 'limp'];
const NAMES = ['阿爾', '莉亞', '托比', '伊娜', '哈山', '小葵', '羅德', '麥穗', '艾薇', '丹恩', '蘿絲', '歐文', '小石', '菲雅', '巴克', '青禾'];
const PERS = { // 個性：出發時說的話、回來時說的話、寫在牆上的最後一句
  warm: { n: '溫和', go: ['我會把火種帶回來的。替我看著爐火。', '別擔心，我只是下去一下。'], back: ['火種在這裡。……下面好冷。', '我回來了。大家都還好嗎？'], last: ['告訴大家，不要等我吃飯。', '爐火要記得添柴。'] },
  stubborn: { n: '倔強', go: ['早該輪到我了。別那樣看我。', '我自己選的，不用你可憐。'], back: ['看吧，我說過我會回來。', '下一次，我要走得更遠。'], last: ['我沒有後悔。下一個人，會走得比我遠。', '別哭。我最討厭別人哭。'] },
  cheerful: { n: '愛笑', go: ['回來的時候，記得給我留一碗熱湯！', '這次換我當英雄啦。'], back: ['嘿嘿，我很厲害吧？', '湯呢？我的湯呢？'], last: ['原來這裡這麼冷啊。', '笑一個嘛。……我現在有點笑不出來。'] },
  quiet: { n: '沉默', go: ['……我走了。', '……嗯。'], back: ['……回來了。', '（他把火種放下，什麼也沒說。）'], last: ['……', '（牆上只刻了一個名字：{rel}。）'] },
};
const RELS = { sib: '手足', friend: '摯友', love: '戀人' };
const GRIEF = { // 伴侶死掉之後，留下來的人在村子裡說的話
  sib: ['{d}說過，要是沒回來，叫我別下去。……我會下去的。', '小時候都是{d}牽著我走夜路的。'],
  friend: ['{d}還欠我一壺酒。……他知道的。', '我們約好要一起看地表回暖的。'],
  love: ['{d}的外套還掛在門口。我不敢收。', '……他出發前，我連再見都沒有好好說。'],
};
const RELICS = [ // 每個人身上帶著的信物：死掉會留在地城，帶回來就供在名冊旁，之後下去的人都受到庇佑
  { n: '磨亮的鐵鎚', k: 'dmg', v: 0.06, d: '攻擊 +6%' }, { n: '母親的木梳', k: 'hp', v: 0.08, d: '生命 +8%' }, { n: '一雙舊草鞋', k: 'move', v: 0.06, d: '移動 +6%' },
  { n: '沒寄出的信', k: 'crit', v: 0.05, d: '暴擊 +5%' }, { n: '小木雕', k: 'aspd', v: 0.06, d: '攻速 +6%' }, { n: '褪色的髮帶', k: 'hp', v: 0.08, d: '生命 +8%' },
  { n: '缺角的骰子', k: 'crit', v: 0.05, d: '暴擊 +5%' }, { n: '半截蠟燭', k: 'dmg', v: 0.06, d: '攻擊 +6%' }, { n: '兒時的彈弓', k: 'aspd', v: 0.06, d: '攻速 +6%' }, { n: '縫補過的手套', k: 'move', v: 0.06, d: '移動 +6%' },
];

// ---------- 資料：餘燼的祝福（每趟重來，構築用） ----------
const BOONS = {
  ignite: { n: '燃燒之擊', e: '🔥', d: l => `攻擊點燃敵人：3 秒內每秒 ${25 * l}% 攻擊力` },
  heart: { n: '火焰之心', e: '❤️‍🔥', d: l => `打燃燒中的敵人傷害 +${30 * l}%`, need: 'ignite' },
  split: { n: '碎裂', e: '💠', d: l => `擊中時迸出 ${l + 1} 道碎片，打附近的敵人（40% 傷害）` },
  haste: { n: '疾行', e: '💨', d: l => `移動 +${12 * l}%、翻滾冷卻 −${15 * l}%` },
  echo: { n: '殘影', e: '👣', d: l => `翻滾的起點留下殘影，0.5 秒後爆炸（${100 + 60 * l}% 攻擊力）` },
  thirst: { n: '嗜血', e: '🩸', d: l => `擊殺回復 ${3 * l}% 生命` },
  iron: { n: '堅韌', e: '🛡️', d: l => `生命上限 +${20 * l}%，立刻回復 30%` },
  riposte: { n: '反擊', e: '⚡', d: l => `完美閃避後，下一擊 ×${2 + l}` },
  fury: { n: '連擊', e: '⚔️', d: l => `攻擊速度 +${15 * l}%` },
  reach: { n: '延伸', e: '📏', d: l => `攻擊範圍 +${15 * l}%，近戰揮砍更寬` },
};
const DUOS = [ // 共鳴：兩種祝福都拿到時多一個效果
  { a: 'ignite', b: 'split', n: '燎原', d: '燃燒中的敵人死掉時，火會跳到附近的敵人身上' },
  { a: 'echo', b: 'ignite', n: '灰燼殘影', d: '殘影的爆炸會點燃敵人' },
  { a: 'thirst', b: 'riposte', n: '血之反擊', d: '完美閃避回復 8% 生命' },
  { a: 'haste', b: 'echo', n: '風之殘響', d: '翻滾冷卻再 −25%' },
];
const duo = n => p && DUOS.some(d => d.n === n && p.boons[d.a] && p.boons[d.b]);
const bl = k => (p && p.boons[k]) || 0;

// ---------- 資料：敵人 ----------
const EN = {
  minion: { n: '骷髏', hp: 30, spd: 88, dmg: 12, r: 14, model: 'skel_minion', sc: 1 },
  archer: { n: '骷髏弓手', hp: 22, spd: 80, dmg: 10, r: 14, model: 'skel_rogue', sc: 1, w: 'w_crossbow' },
  brute: { n: '骷髏重兵', hp: 90, spd: 62, dmg: 26, r: 20, model: 'skel_warrior', sc: 1.28, w: 'w_axe', sh: 'w_shield_large_a' },
};

// ---------- 存檔 ----------
const SKEY = 'ember-v2-proto0';
let save = null;
let vid = 1;
function makeVillager(role, used) {
  const name = pick(NAMES.filter(n => !used.has(n))) || '無名'; used.add(name);
  const tr = [pick(GOOD)]; if (Math.random() < 0.6) tr.push(pick(BAD));
  return { id: vid++, name, role, traits: tr, pers: pick(Object.keys(PERS)), age: irand(15, 46), relic: { ...pick(RELICS) }, trips: 0, rel: null };
}
function newSave() {
  vid = 1; const used = new Set();
  const roles = ['apprentice', 'hunter', 'scribe', 'woodcutter', pick(['apprentice', 'hunter']), pick(['scribe', 'woodcutter'])];
  const vs = roles.map(r => makeVillager(r, used));
  const ids = shuffle(vs.map((v, i) => i)); // 兩對有關係的人
  const link = (a, b, t) => { vs[a].rel = { id: vs[b].id, t }; vs[b].rel = { id: vs[a].id, t }; };
  link(ids[0], ids[1], 'sib'); link(ids[2], ids[3], pick(['friend', 'love']));
  return { v: 1, day: 1, fire: 62, vs, dead: [], lost: [], mem: [], vid, flags: {}, runs: 0, deaths: 0 };
}
function load() { try { const s = JSON.parse(localStorage.getItem(SKEY)); if (s && s.v === 1) { vid = s.vid || 100; return s; } } catch (e) { /* 壞掉就重來 */ } return null; }
function store() { save.vid = vid; try { localStorage.setItem(SKEY, JSON.stringify(save)); } catch (e) { /* 沒差 */ } }
const vById = id => save.vs.find(v => v.id === id) || save.dead.find(v => v.id === id);
const alive = () => save.vs.filter(v => !v.dead);
const nameOf = v => `${ROLE[v.role].n} ${v.name}`;

// ---------- 地城生成 ----------
const solid = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || map[ty * MW + tx] === 1;
let hitBlk = null;
function circleHits(x, y, r) {
  hitBlk = null;
  const x0 = Math.floor((x - r) / T), x1 = Math.floor((x + r) / T), y0 = Math.floor((y - r) / T), y1 = Math.floor((y + r) / T);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!solid(tx, ty)) continue;
    const cx = clamp(x, tx * T, tx * T + T), cy = clamp(y, ty * T, ty * T + T);
    if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true;
  }
  for (const b of blk) if ((x - b.x) ** 2 + (y - b.y) ** 2 < (r + b.r) ** 2) { hitBlk = b; return true; }
  return false;
}
function moveEnt(e, dx, dy) {
  let hit = false;
  if (!circleHits(e.x + dx, e.y, e.r)) e.x += dx; else hit = true;
  if (!circleHits(e.x, e.y + dy, e.r)) e.y += dy; else hit = true;
  return hit;
}
function los(a, b) { const d = dist(a, b), n = Math.ceil(d / 14); for (let i = 1; i < n; i++) { const t = i / n; if (solid(Math.floor((a.x + (b.x - a.x) * t) / T), Math.floor((a.y + (b.y - a.y) * t) / T))) return false; } return true; }
const roomAt = (x, y) => { const tx = Math.floor(x / T), ty = Math.floor(y / T); return rooms.find(r => tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h); };
const rc = r => ({ x: (r.x + r.w / 2) * T, y: (r.y + r.h / 2) * T });
function carve(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i > 0 && j > 0 && i < MW - 1 && j < MH - 1) map[j * MW + i] = 0; }
function genDungeon() {
  MW = 46; MH = 36; map = new Uint8Array(MW * MH).fill(1); seen = new Uint8Array(MW * MH); rooms = [];
  for (let tries = 0; tries < 400 && rooms.length < 10; tries++) {
    const w = irand(7, 11), h = irand(6, 9), x = irand(2, MW - w - 2), y = irand(2, MH - h - 2);
    if (rooms.some(r => x < r.x + r.w + 3 && x + w + 3 > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y)) continue;
    rooms.push({ x, y, w, h });
  }
  for (const r of rooms) carve(r.x, r.y, r.w, r.h);
  // 走廊：每間房連到最近的已連通房間（寬 2 格）
  const done = [rooms[0]];
  for (const r of rooms.slice(1)) {
    const c = rc(r); let best = done[0], bd = 1e9; for (const o of done) { const d = Math.hypot(rc(o).x - c.x, rc(o).y - c.y); if (d < bd) { bd = d; best = o; } }
    const ax = Math.floor(r.x + r.w / 2), ay = Math.floor(r.y + r.h / 2), bx = Math.floor(best.x + best.w / 2), by = Math.floor(best.y + best.h / 2);
    if (Math.random() < 0.5) { carve(Math.min(ax, bx), ay, Math.abs(ax - bx) + 2, 2); carve(bx, Math.min(ay, by), 2, Math.abs(ay - by) + 2); }
    else { carve(ax, Math.min(ay, by), 2, Math.abs(ay - by) + 2); carve(Math.min(ax, bx), by, Math.abs(ax - bx) + 2, 2); }
    done.push(r);
  }
  // 起點＝第一間；終點＝離起點最遠的
  const s = rooms[0]; let far = rooms[1], fd = 0; for (const r of rooms.slice(1)) { const d = Math.hypot(rc(r).x - rc(s).x, rc(r).y - rc(s).y); if (d > fd) { fd = d; far = r; } }
  s.start = true; far.end = true;
  const pool = shuffle(['boon', 'boon', 'boon', 'heal', 'ember', 'elite', 'boon', 'ember', 'heal']);
  for (const r of rooms) {
    r.en = []; if (r.start) { r.reward = 'rope'; r.cleared = true; continue; }
    r.reward = r.end ? 'stairs' : pool.pop() || 'boon';
    const n = r.end ? 5 : r.reward === 'elite' ? 3 : irand(2, 4);
    for (let i = 0; i < n; i++) {
      const t = Math.random() < 0.5 ? 'minion' : Math.random() < 0.6 ? 'archer' : 'brute';
      const pt = spot(r, 18); if (pt) r.en.push(spawnEnemy(t, pt.x, pt.y, r, false));
    }
    if (r.reward === 'elite' || r.end) { const pt = spot(r, 22); if (pt) r.en.push(spawnEnemy(r.end ? 'brute' : pick(['minion', 'brute', 'archer']), pt.x, pt.y, r, true)); }
  }
}
function spot(r, rad, tries = 30) { for (let i = 0; i < tries; i++) { const x = (r.x + 1 + Math.random() * (r.w - 2)) * T, y = (r.y + 1 + Math.random() * (r.h - 2)) * T; if (!circleHits(x, y, rad) && !enemies.some(e => Math.hypot(e.x - x, e.y - y) < 40)) return { x, y }; } return null; }

// ---------- 3D ----------
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const BG = 0x040308, scene = new THREE.Scene(); scene.background = new THREE.Color(BG); scene.fog = new THREE.Fog(BG, 30, 80);
const camera = new THREE.PerspectiveCamera(40, 1, 1, 220); scene.add(camera);
const hemi = new THREE.HemisphereLight(0x8890b8, 0x1a1410, 0.5); scene.add(hemi);
const moon = new THREE.DirectionalLight(0xa8b8ff, 0.7); scene.add(moon, moon.target);
moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.04;
Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
const torch = new THREE.PointLight(0xffb070, 60, 26, 1.6); scene.add(torch);
const wallLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff9a4a, 0, 18, 1.6); scene.add(l); return l; });
const fireLight = new THREE.PointLight(0xff8a30, 0, 40, 1.4); scene.add(fireLight); // 村火／祭壇
const fxLight = new THREE.PointLight(0xff8030, 0, 18, 1.8); scene.add(fxLight); fxLight.userData.t = 0;
// 注意：戰鬥中不新增或移除燈，只調亮度（避免材質重新編譯造成卡頓）

const A = {}, CLIPS = { hero: {}, skel: {} };
const ASSETS = ['knight', 'h_rogue', 'h_mage', 'h_barb', 'npc', 'skel_minion', 'skel_rogue', 'skel_warrior', 'w_crossbow', 'w_axe', 'w_shield_large_a', 'h_crossbow', 'h_staff', 'h_axe_1handed',
  'wall', 'wall_cracked', 'floor_tile_large', 'floor_tile_large_rocks', 'floor_dirt_large', 'floor_dirt_large_rocky', 'floor_tile_big_grate_open', 'torch_mounted', 'pillar', 'rubble_half',
  'barrel_large', 'box_large', 'crates_stacked', 'keg', 'table_medium', 'stool', 'candle_triple', 'banner_patternA_red', 'banner_patternB_blue', 'column', 'chest', 'shelf_small_candles', 'barrel_small_stack'];
async function loadAssets() {
  const loader = new GLTFLoader(); let n = 0;
  await Promise.all(ASSETS.map(k => loader.loadAsync(`../assets/${k}.glb`).then(g => {
    A[k] = g; n++; $('loadBar').firstElementChild.style.width = (n / ASSETS.length * 100) + '%';
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.metalness = Math.min(o.material.metalness, 0.3); } });
    g.scene.updateMatrixWorld(true);
  })));
  for (const c of A.knight.animations) CLIPS.hero[c.name] = c;
  for (const c of A.skel_warrior.animations) CLIPS.skel[c.name] = c;
}
class Char { // 骨架動畫角色
  constructor(model, clips, tint) {
    this.root = cloneSkinned(A[model].scene); this.clips = clips; this.acts = {}; this.cur = null; this.curA = null; this.lock = 0; this.mats = [];
    this.mixer = new THREE.AnimationMixer(this.root); const cache = new Map();
    this.root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; if (!cache.has(o.material)) { const m = o.material.clone(); if (tint) m.color.multiply(new THREE.Color(tint)); cache.set(o.material, m); this.mats.push(m); } o.material = cache.get(o.material); });
  }
  hold(bone, model, s = 1) { const b = this.root.getObjectByName(bone); if (!b) return; const w = A[model].scene.clone(); w.scale.setScalar(s); b.add(w); }
  play(name, loop = true, ts = 1, fade = 0.14) {
    const clip = this.clips[name]; if (!clip) return;
    if (loop && this.cur === name) { this.curA.timeScale = ts; return; }
    const a = this.acts[name] || (this.acts[name] = this.mixer.clipAction(clip));
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = ts; a.fadeIn(fade).play();
    if (this.curA && this.curA !== a) this.curA.fadeOut(fade); this.curA = a; this.cur = name;
  }
  once(name, ts = 1, lock) { const clip = this.clips[name]; if (!clip) return; this.play(name, false, ts, 0.07); this.cur = null; this.lock = lock === undefined ? clip.duration / ts : lock; }
  emissive(hex, k) { for (const m of this.mats) { m.emissive.setHex(hex); m.emissiveIntensity = k; } }
  dispose() { this.mixer.stopAllAction(); for (const m of this.mats) m.dispose(); this.root.removeFromParent(); }
}
const ents = new THREE.Group(); scene.add(ents);
let lvl = new THREE.Group(); scene.add(lvl);
let torchSpots = [], flames = null;
const kitClone = (k, s = 1) => { const o = A[k].scene.clone(); o.scale.setScalar(s); return o; };
const WHITE = new THREE.Color(0xffffff), YAXIS = new THREE.Vector3(0, 1, 0), tmpM = new THREE.Matrix4(), v3 = new THREE.Vector3();
const mat4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(YAXIS, ry), new THREE.Vector3(sx, sy, sz));
const hash = (x, y) => { let n = x * 374761393 + y * 668265263; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };
function inst(name, list) {
  if (!list.length) return; let src; A[name].scene.traverse(o => { if (o.isMesh && !src) src = o; });
  const im = new THREE.InstancedMesh(src.geometry, src.material, list.length);
  list.forEach((it, i) => { tmpM.multiplyMatrices(it.m, src.matrixWorld); im.setMatrixAt(i, tmpM); im.setColorAt(i, it.c || WHITE); });
  im.castShadow = im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); lvl.add(im);
}
function clearLevel() {
  scene.remove(lvl); lvl.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.isMesh && o.userData.own) { o.geometry.dispose(); o.material.dispose(); } });
  lvl = new THREE.Group(); scene.add(lvl); torchSpots = [];
  for (const o of [...ents.children]) o.removeFromParent();
  if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; }
}
function buildLevel3D(th) { // th: { tint, hemi, torch, village }
  clearLevel();
  const tint = new THREE.Color(th.tint); hemi.color.setHex(th.hemi); for (const l of wallLights) l.color.setHex(th.torch);
  const L = { floor_tile_large: [], floor_tile_large_rocks: [], floor_dirt_large: [], floor_dirt_large_rocky: [], wall: [], wall_cracked: [], torch_mounted: [], banner_patternA_red: [], banner_patternB_blue: [] };
  const LOW = 1.5, HI = 4, capPos = [], capNrm = [], capCol = []; let qc = [1, 1, 1];
  const quad = (a, b, c, d, n) => { const k = n[1] ? 1 : n[2] > 0 ? 0.62 : 0.78; for (const v of [a, b, c, a, c, d]) { capPos.push(v[0], v[1], v[2]); capNrm.push(n[0], n[1], n[2]); capCol.push(qc[0] * k, qc[1] * k, qc[2] * k); } };
  const nearFloor = (x, y) => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (!solid(x + i, y + j)) return true; return false; };
  const inRoom = (x, y) => th.village || rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const h = hash(x, y), X = x * 4, Z = y * 4;
    if (map[y * MW + x] === 0) {
      const c = tint.clone().multiplyScalar(0.8 + h * 0.3);
      const nm = th.village ? (h > 0.75 ? 'floor_dirt_large_rocky' : 'floor_dirt_large') : inRoom(x, y) ? (h > 0.88 ? 'floor_tile_large_rocks' : 'floor_tile_large') : (h > 0.7 ? 'floor_dirt_large_rocky' : 'floor_dirt_large');
      L[nm].push({ m: mat4(X + 2, 0, Z + 2, Math.floor(h * 4) * Math.PI / 2), c });
      const wc = k => tint.clone().multiplyScalar(0.85 + hash(x * 3 + k, y * 7) * 0.25);
      if (solid(x, y - 1)) L[hash(x + 11, y + 5) > 0.9 ? 'wall_cracked' : 'wall'].push({ m: mat4(X + 2, 0, Z), c: wc(1) });
      if (solid(x, y + 1)) L.wall.push({ m: mat4(X + 2, 0, Z + 4, 0, 1, LOW / HI, 1), c: wc(2) });
      if (solid(x - 1, y)) L.wall.push({ m: mat4(X, 0, Z + 2, Math.PI / 2), c: wc(3) });
      if (solid(x + 1, y)) L.wall.push({ m: mat4(X + 4, 0, Z + 2, Math.PI / 2, 1, LOW / HI, 1), c: wc(4) });
    } else if (nearFloor(x, y)) { // 實心牆格的石頂：北、西側背牆全高，鏡頭這側矮
      const back = !solid(x, y + 1) || !solid(x + 1, y) || !solid(x + 1, y + 1), front = !solid(x, y - 1) || !solid(x - 1, y);
      const h2 = (back && !front ? HI : LOW) - 0.02, x0 = X, x1 = X + 4, z0 = Z, z1 = Z + 4; { const v = 0.7 + h * 0.5; qc = [v, v * 0.97, v * 0.94]; }
      quad([x0, h2, z1], [x1, h2, z1], [x1, h2, z0], [x0, h2, z0], [0, 1, 0]); quad([x0, 0, z1], [x1, 0, z1], [x1, h2, z1], [x0, h2, z1], [0, 0, 1]);
      quad([x1, 0, z0], [x0, 0, z0], [x0, h2, z0], [x1, h2, z0], [0, 0, -1]); quad([x0, 0, z0], [x0, 0, z1], [x0, h2, z1], [x0, h2, z0], [-1, 0, 0]); quad([x1, 0, z1], [x1, 0, z0], [x1, h2, z0], [x1, h2, z1], [1, 0, 0]);
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(capNrm, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(capCol, 3));
  const cap = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ color: new THREE.Color(0x5a5260).multiply(tint), vertexColors: true })); cap.userData.own = true; cap.receiveShadow = cap.castShadow = true; lvl.add(cap);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(MW * 4, MH * 4), new THREE.MeshBasicMaterial({ color: 0x020203 })); under.rotation.x = -Math.PI / 2; under.position.set(MW * 2, -0.12, MH * 2); under.userData.own = true; lvl.add(under);
  const rs = th.village ? [{ x: 1, y: 1, w: MW - 2, h: MH - 2 }] : rooms;
  for (const r of rs) { let k = 0;
    for (let x = r.x; x < r.x + r.w; x++) { if (!solid(x, r.y - 1)) continue; const X = x * 4 + 2, Z = r.y * 4 + 0.5;
      if ((x - r.x) % 3 === 1) { L.torch_mounted.push({ m: mat4(X, 2.3, Z) }); torchSpots.push({ x: X, y: 3.1, z: Z + 0.45 }); }
      else if ((x - r.x) % 3 === 2 && hash(x, r.y) > 0.4) L[k++ % 2 ? 'banner_patternA_red' : 'banner_patternB_blue'].push({ m: mat4(X, 0.2, r.y * 4) }); }
  }
  for (const n in L) inst(n, L[n]);
  flames = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(th.torch).lerp(WHITE, 0.35) }), Math.max(1, torchSpots.length));
  flames.frustumCulled = false; flames.userData.own = true; flames.count = torchSpots.length; lvl.add(flames);
}
function addProp(k, x, y, s = 1, rot = 0, r = 0) { const o = kitClone(k, s); o.position.set(x * U, 0, y * U); o.rotation.y = rot; lvl.add(o); if (r) blk.push({ x, y, r }); return o; }
function ownMesh(geo, mat, x, y, h) { const m = new THREE.Mesh(geo, mat); m.position.set(x * U, h, y * U); m.userData.own = true; lvl.add(m); return m; }

// 粒子（加色光點）
const PMAX = 800, pGeo = new THREE.BufferGeometry(), pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 4), pSize = new Float32Array(PMAX);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('pcolor', new THREE.BufferAttribute(pCol, 4)); pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
const pMat = new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { scale: { value: 1 } },
  vertexShader: 'attribute float size; attribute vec4 pcolor; varying vec4 vC; uniform float scale; void main(){ vC=pcolor; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=min(size*scale/(-mv.z),90.); gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.05,d)*vC.a; gl_FragColor=vec4(vC.rgb*a,a); }' });
const pPoints = new THREE.Points(pGeo, pMat); pPoints.frustumCulled = false; scene.add(pPoints);
const colCache = {}, colOf = c => colCache[c] || (colCache[c] = new THREE.Color(c));
const mkPart = (x, y, h, vx, vy, vh, c, life, size, g = 0) => ({ x, y, h, vx, vy, vh, c, life, max: life, size, g });
function burst(x, y, c, n, spd, life = 0.5, h = 1.2, up = 3) { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), v = rand(spd * 0.3, spd); parts.push(mkPart(x, y, h, Math.cos(a) * v, Math.sin(a) * v, rand(-1, up), c, rand(life * 0.5, life), rand(2, 5), 6)); } }
function flash(x, y, col, dur = 0.25, peak = 140) { fxLight.color.setHex(col); fxLight.position.set(x * U, 2, y * U); fxLight.userData.t = dur; fxLight.userData.dur = dur; fxLight.userData.peak = peak; }

// 預警圖形（地上的紅色圓、扇形、直線）＋揮砍的白光：全部用物件池
const discGeo = (() => { const g = new THREE.CircleGeometry(1, 40); g.rotateX(-Math.PI / 2); return g; })();
const ringGeo = (() => { const g = new THREE.RingGeometry(0.92, 1, 48); g.rotateX(-Math.PI / 2); return g; })();
const arcGeo = th => { const g = new THREE.CircleGeometry(1, 24, -th / 2, th); g.rotateX(-Math.PI / 2); return g; };
const ARC = { 90: arcGeo(Math.PI / 2), 110: arcGeo(Math.PI * 0.61), 140: arcGeo(Math.PI * 0.78), 200: arcGeo(Math.PI * 1.1) };
const lineGeo = (() => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); g.translate(0.5, 0, 0); return g; })();
const fxPool = [];
function fxMesh(geo, col, op) {
  let m = fxPool.find(o => !o.visible && o.geometry === geo);
  if (!m) { m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; scene.add(m); fxPool.push(m); }
  m.material.color.setHex(col); m.material.opacity = op; m.visible = true; m.scale.set(1, 1, 1); m.rotation.set(0, 0, 0); return m;
}
// 一個預警：{ kind:'disc'|'arc'|'line', x, y, a, r, len, w, t, max, col }
function teleFx(o) { o.m1 = fxMesh(o.kind === 'disc' ? ringGeo : o.kind === 'arc' ? ARC[o.deg || 90] : lineGeo, o.col || 0xff3020, 0.75); o.m2 = fxMesh(o.kind === 'disc' ? discGeo : o.kind === 'arc' ? ARC[o.deg || 90] : lineGeo, o.col || 0xff3020, 0.25); fxs.push(o); return o; }
function dropFx(o) { if (o.m1) o.m1.visible = false; if (o.m2) o.m2.visible = false; o.dead = true; }
function slashFx(x, y, a, r, deg, col = 0xfff0d0) { const o = teleFx({ kind: 'arc', x, y, a, r, deg, t: 0.16, max: 0.16, col, slash: true }); return o; }
function ringFx(x, y, r, col = 0xffa040, t = 0.35) { teleFx({ kind: 'disc', x, y, r, t, max: t, col, boom: true }); }
function drawFx(dt) {
  for (const o of fxs) {
    if (o.dead) continue;
    o.t -= dt; if (o.t <= 0) { dropFx(o); continue; }
    const k = 1 - o.t / o.max, X = o.x * U, Z = o.y * U;
    if (o.slash) { o.m1.position.set(X, 0.9, Z); o.m1.rotation.y = -o.a; o.m1.scale.setScalar(o.r * U); o.m1.material.opacity = 0.9 * (1 - k); o.m2.visible = false; continue; }
    if (o.boom) { o.m1.position.set(X, 0.12, Z); o.m1.scale.setScalar(o.r * U * (0.4 + k * 0.7)); o.m1.material.opacity = 0.9 * (1 - k); o.m2.position.set(X, 0.1, Z); o.m2.scale.setScalar(o.r * U * (0.4 + k * 0.7)); o.m2.material.opacity = 0.35 * (1 - k); continue; }
    const pulse = 0.55 + Math.sin(time * 30) * 0.2 * k;
    if (o.kind === 'disc') { o.m1.position.set(X, 0.1, Z); o.m1.scale.setScalar(o.r * U); o.m1.material.opacity = pulse; o.m2.position.set(X, 0.09, Z); o.m2.scale.setScalar(o.r * U * k); o.m2.material.opacity = 0.35; }
    else if (o.kind === 'arc') { for (const m of [o.m1, o.m2]) { m.position.set(X, 0.1, Z); m.rotation.y = -o.a; } o.m1.scale.setScalar(o.r * U); o.m1.material.opacity = 0.18 + 0.12 * k; o.m2.scale.setScalar(o.r * U * k); o.m2.material.opacity = 0.45; }
    else { for (const m of [o.m1, o.m2]) { m.position.set(X, 0.1, Z); m.rotation.y = -o.a; } o.m1.scale.set(o.len * U, 1, o.w * U * 0.35); o.m1.material.opacity = pulse; o.m2.scale.set(o.len * U * k, 1, o.w * U); o.m2.material.opacity = 0.3; }
  }
  fxs = fxs.filter(o => !o.dead);
}
// 子彈、火種的小球
const ballGeo = new THREE.SphereGeometry(1, 10, 8), ballPool = [];
function ball(col, s) { let m = ballPool.find(o => !o.visible); if (!m) { m = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: col })); m.frustumCulled = false; scene.add(m); ballPool.push(m); } m.material.color.setHex(col); m.scale.setScalar(s); m.visible = true; return m; }

// 鏡頭：斜角俯視，直式螢幕拉遠
const cam = { yaw: Math.PI / 4, pitch: 50, dist: 36, tx: 0, ty: 0, ready: false };
function camUpdate(dt, tx, ty, yaw, pitch, d0) {
  const kk = cam.ready ? 1 - Math.pow(0.003, dt) : 1;
  cam.yaw += (yaw - cam.yaw) * kk; cam.pitch += (pitch - cam.pitch) * kk;
  let D = d0; const halfW = Math.tan(camera.fov * Math.PI / 360) * camera.aspect; if (camera.aspect < 1) D = Math.max(D * 0.82, 8 / halfW);
  cam.dist += (D - cam.dist) * kk; cam.tx += (tx - cam.tx) * (cam.ready ? 1 - Math.pow(0.0008, dt) : 1); cam.ty += (ty - cam.ty) * (cam.ready ? 1 - Math.pow(0.0008, dt) : 1); cam.ready = true;
  const pr = cam.pitch * Math.PI / 180;
  camera.position.set(cam.tx * U + Math.sin(cam.yaw) * Math.cos(pr) * cam.dist, Math.sin(pr) * cam.dist + 1.2, cam.ty * U + Math.cos(cam.yaw) * Math.cos(pr) * cam.dist);
  if (shake > 0) { camera.position.x += rand(-1, 1) * shake * 0.03; camera.position.y += rand(-1, 1) * shake * 0.03; }
  camera.lookAt(cam.tx * U, 1.2, cam.ty * U); scene.fog.near = cam.dist + 4; scene.fog.far = cam.dist + 46;
}
function project(x, h, y) { v3.set(x * U, h, y * U).project(camera); return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H, v3.z < 1]; }
function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
  ov.width = W * dpr; ov.height = H * dpr; camera.aspect = W / H; camera.fov = W < H ? 52 : 38; camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); pMat.uniforms.scale.value = H * dpr / (2 * Math.tan(camera.fov * Math.PI / 360)) * 0.1;
}
addEventListener('resize', resize);

// ---------- 遠征 ----------
const DUNGEON = { tint: 0xffffff, hemi: 0x8890b8, torch: 0xff9a4a };
function stats(v) {
  const R = ROLE[v.role], s = { mhp: R.hp, dmg: R.dmg, aspd: R.aspd, rng: R.rng, move: R.move, crit: 0.08, dcd: 1.1, band: 1 };
  for (const t of v.traits) TRAITS[t].f(s);
  for (const m of save.mem) { const k = m.relic.k, val = m.relic.v; if (k === 'dmg') s.dmg *= 1 + val; if (k === 'hp') s.mhp *= 1 + val; if (k === 'move') s.move *= 1 + val; if (k === 'crit') s.crit += val; if (k === 'aspd') s.aspd *= 1 + val; }
  return s;
}
function applyBoons() { // 基礎數值＋這趟拿到的祝福
  const s = p.base, hpK = p.hp / p.mhp;
  p.mhp = Math.round(s.mhp * (1 + 0.2 * bl('iron'))); p.hp = Math.min(p.mhp, p.mhp * hpK);
  p.dmg = s.dmg; p.aspd = s.aspd * (1 + 0.15 * bl('fury')); p.rng = s.rng * (1 + 0.15 * bl('reach')); p.move = s.move * (1 + 0.12 * bl('haste'));
  p.dcd = s.dcd * (1 - 0.15 * bl('haste')) * (duo('風之殘響') ? 0.75 : 1); p.crit = s.crit;
  for (const r of p.carry) { if (r.relic.k === 'dmg') p.dmg *= 1 + r.relic.v; if (r.relic.k === 'aspd') p.aspd *= 1 + r.relic.v; if (r.relic.k === 'move') p.move *= 1 + r.relic.v; if (r.relic.k === 'crit') p.crit += r.relic.v; }
}
function startRun(v) {
  curV = v; save.runs++; enemies = []; shots = []; eshots = []; motes = []; parts = []; texts = []; corpses = []; blk = []; inter = []; for (const o of fxs) dropFx(o); fxs = [];
  for (const m of ballPool) m.visible = false;
  genDungeon(); buildLevel3D(DUNGEON);
  const R = ROLE[v.role], s = stats(v), st = rooms.find(r => r.start), c = rc(st);
  p = { x: c.x, y: c.y + 30, r: 14, face: -Math.PI / 2, base: s, hp: s.mhp, mhp: s.mhp, band: s.band, boons: {}, carry: [], emb: 0, kills: 0, atkT: 0.5, skT: 2, dT: 0, dodge: 0, iT: 0, rip: 0, pdT: 0, spin: 0, bash: 0, dead: false, hurtT: 0, R };
  applyBoons();
  hero = new Char(R.model, CLIPS.hero); if (R.w) hero.hold('handslotr', R.w); hero.play('Idle'); ents.add(hero.root);
  hero.root.position.set(p.x * U, 0, p.y * U);
  // 起點：一條往上的繩梯
  const rope = ownMesh(new THREE.CylinderGeometry(0.08, 0.08, 14, 6), new THREE.MeshLambertMaterial({ color: 0x8a6a40 }), c.x - 60, c.y - 70, 7);
  rope.userData.own = true; inter.push({ x: c.x - 60, y: c.y - 70, r: 70, label: '🪢 帶著火種回村子', icon: '🪢', fn: askReturn });
  // 終點：往下的階梯（原型只到第一層）
  const er = rooms.find(r => r.end), ec = rc(er);
  addProp('rubble_half', ec.x, ec.y, 1.4, 0.4); ownMesh(new THREE.CylinderGeometry(1.6, 1.6, 0.1, 20), new THREE.MeshBasicMaterial({ color: 0x050403 }), ec.x, ec.y, 0.06);
  inter.push({ x: ec.x, y: ec.y, r: 70, label: '⬇️ 往下的階梯', icon: '⬇️', fn: stairsMsg, room: er });
  // 房間裡的擺設
  for (const r of rooms) { if (r.start) continue; const n = irand(1, 3); for (let i = 0; i < n; i++) { const pt = spot(r, 30); if (pt) addProp(pick(['barrel_large', 'box_large', 'crates_stacked', 'pillar']), pt.x, pt.y, 1, rand(0, 6), 16); } }
  placeLost(); placeStory();
  for (const e of enemies) { e.v = null; }
  cam.ready = false; state = 'run'; paused = false; setDrone('dungeon'); showRunUI(true);
  explore(); banner(`${v.name} 下到了第一層`, '收集火種，從繩梯回去。走得越深，帶回去的越多');
  smp('gate', 0.4); fadeIn();
}
function placeLost() { // 以前死在這裡的人：信物、火種、牆上的最後一句
  const cand = shuffle(rooms.filter(r => !r.start));
  save.lost.slice(0, 3).forEach((L, i) => {
    const r = cand[i % cand.length], pt = spot(r, 24); if (!pt) return;
    const cnd = addProp('candle_triple', pt.x, pt.y, 1.2); cnd.userData.lost = L.id;
    const o = { x: pt.x, y: pt.y, r: 60, label: `🕯️ ${L.name}留下的東西`, icon: '🕯️', lost: L, fn: () => takeLost(o) };
    inter.push(o);
  });
}
function placeStory() { // 米拉的提燈：第一次下去一定會遇到
  if (save.flags.lantern) return;
  const r = rooms.filter(r => !r.start && !r.end).sort((a, b) => Math.hypot(rc(a).x - rc(rooms[0]).x, rc(a).y - rc(rooms[0]).y) - Math.hypot(rc(b).x - rc(rooms[0]).x, rc(b).y - rc(rooms[0]).y))[1] || rooms[1];
  const pt = spot(r, 24); if (!pt) return;
  const lamp = ownMesh(new THREE.CylinderGeometry(0.35, 0.45, 0.9, 8), new THREE.MeshLambertMaterial({ color: 0x3a3028 }), pt.x, pt.y, 0.45);
  const o = { x: pt.x, y: pt.y, r: 60, label: '🏮 熄掉的提燈', icon: '🏮', fn: () => { removeInter(o); lamp.material.color.setHex(0x221a14); save.flags.lantern = 1; store(); smp('chest', 0.4);
    say([[null, '一盞熄掉的提燈倒在牆邊。燈座上刻著兩個字：「米拉」。'], [null, '你把燈拿起來搖了搖。燈油還是滿的。'], [null, '她不是因為沒有油才停下來的。']]); } };
  inter.push(o);
}
function takeLost(o) {
  const L = o.lost; removeInter(o); save.lost = save.lost.filter(x => x.id !== L.id); p.emb += L.emb; p.carry.push(L); applyBoons(); smp('chest', 0.5); flash(o.x, o.y, 0xffc060, 0.5, 60);
  const msg = [[null, `牆上用炭寫著一行字，筆跡歪歪扭扭的。`], [`${L.name}`, L.words], [null, `你撿起「${L.relic.n}」和 ${L.emb} 個火種。`], [null, `帶著它的時候：${L.relic.d}。把它帶回村子，就能供在名冊旁。`]];
  say(msg); store();
}
function removeInter(o) { inter = inter.filter(x => x !== o); }
function stairsMsg() {
  say([[null, '往下的階梯被落石堵住了。'], [null, '石頭上有新的刮痕，像是有人從另一邊挖過。'], ['（原型 0）', '第二層還沒開放。帶著火種從繩梯回去吧。']]);
}
function askReturn() {
  ask('回村子？', `<p>帶著 <b style="color:var(--gold)">${p.emb}</b> 個火種回去。</p><p class="dim">還沒探索的房間就留到下次。</p>`, [['再看看', null], ['回去', returnHome, 'main']]);
}
function explore() { // 視野：自己所在的房間整間看見，走廊看見周圍 3 格
  const r = roomAt(p.x, p.y), tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
  if (r) { for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) if (x >= 0 && y >= 0 && x < MW && y < MH) seen[y * MW + x] = 1; }
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = tx + i, y = ty + j; if (x >= 0 && y >= 0 && x < MW && y < MH) seen[y * MW + x] = 1; }
}

// ---------- 敵人 ----------
function spawnEnemy(type, x, y, room, elite) {
  const d = EN[type], e = { type, x, y, r: d.r * (elite ? 1.2 : 1), hp: d.hp * (elite ? 2.6 : 1), dmg: d.dmg * (elite ? 1.3 : 1), spd: d.spd * (elite ? 1.08 : 1), elite, room, awake: false, st: 'idle', t: 0, cd: rand(0.4, 1.2), face: rand(0, 6.28), stun: 0, burn: 0, burnD: 0, flash: 0, kx: 0, ky: 0, v: null };
  e.mhp = e.hp; enemies.push(e); return e;
}
function enemyVis(e) {
  if (e.v) return e.v; const d = EN[e.type];
  const c = new Char(d.model, CLIPS.skel, e.elite ? 0xffd890 : null); c.root.scale.setScalar(d.sc * (e.elite ? 1.2 : 1));
  if (d.w) c.hold('handslotr', d.w); if (d.sh) c.hold('handslotl', d.sh); c.base = e.elite ? 0x553300 : 0; c.baseK = e.elite ? 0.9 : 0; c.emissive(c.base, c.baseK);
  c.root.position.set(e.x * U, 0, e.y * U); c.root.rotation.y = Math.PI / 2 - e.face; c.play('Idle'); ents.add(c.root); e.v = c; return c;
}
function wake(e) { if (e.awake) return; e.awake = true; e.cd = rand(0.5, 1.1); if (e.v) e.v.once('Spawn_Ground_Skeletons', 2.2, 0.4); }
function updEnemies(dt) {
  for (const e of enemies) {
    if (e.dead) continue;
    e.flash = Math.max(0, e.flash - dt); e.kx *= Math.pow(0.002, dt); e.ky *= Math.pow(0.002, dt); moveEnt(e, e.kx * dt, e.ky * dt);
    if (e.burn > 0) { e.burn -= dt; e.burnTick = (e.burnTick || 0) - dt; if (e.burnTick <= 0) { e.burnTick = 0.5; hitEnemy(e, e.burnD * 0.5, { dot: true }); if (Math.random() < 0.6) burst(e.x, e.y, '#ff7a20', 3, 40, 0.5, 1.5, 4); } if (e.dead) continue; }
    if (!e.awake) { if ((e.room && e.room.awake) || (dist(e, p) < 220 && los(e, p))) wake(e); continue; }
    if (e.stun > 0) { e.stun -= dt; if (e.tele) { dropFx(e.tele); e.tele = null; e.st = 'chase'; } continue; }
    const d = dist(e, p), a = Math.atan2(p.y - e.y, p.x - e.x); e.cd -= dt;
    if (e.st === 'wind') { // 預警中：鎖定方向，時間到才出手
      e.t -= dt;
      if (e.type === 'archer' && e.t > 0.3) { e.aim = a; e.face = a; if (e.tele) e.tele.a = a; }
      if (e.t <= 0) strike(e);
      continue;
    }
    if (e.st === 'rec') { e.t -= dt; if (e.t <= 0) e.st = 'chase'; continue; }
    if (p.dead) continue;
    let mx = 0, my = 0;
    if (e.type === 'archer') {
      const want = d < 170 ? -1 : d > 290 || !los(e, p) ? 1 : 0; mx = Math.cos(a) * want; my = Math.sin(a) * want;
      if (!want) { const s = Math.sin(time * 0.9 + e.x) > 0 ? 1 : -1; mx = Math.cos(a + Math.PI / 2) * s * 0.6; my = Math.sin(a + Math.PI / 2) * s * 0.6; }
      if (e.cd <= 0 && d < 380 && los(e, p)) { e.st = 'wind'; e.t = 0.85; e.aim = a; e.tele = teleFx({ kind: 'line', x: e.x, y: e.y, a, len: 420, w: 26, t: 0.85, max: 0.85 }); e.v && e.v.once('Spellcast_Shoot', 0.7, 0.85); }
    } else if (e.type === 'brute') {
      mx = Math.cos(a); my = Math.sin(a);
      if (e.cd <= 0 && d < 150) { e.st = 'wind'; e.t = e.elite ? 0.85 : 1.0; e.tx = p.x; e.ty = p.y; e.tele = teleFx({ kind: 'disc', x: p.x, y: p.y, r: 82, t: e.t, max: e.t }); e.v && e.v.once('2H_Melee_Attack_Chop', 0.8, e.t); }
    } else {
      mx = Math.cos(a); my = Math.sin(a);
      if (e.cd <= 0 && d < 52) { e.st = 'wind'; e.t = e.elite ? 0.48 : 0.58; e.aim = a; e.tele = teleFx({ kind: 'arc', x: e.x, y: e.y, a, r: 72, deg: 90, t: e.t, max: e.t }); e.v && e.v.once('1H_Melee_Attack_Chop', 0.9, e.t); }
    }
    if (e.st === 'chase' || e.st === 'idle') {
      e.st = 'chase';
      for (const o of enemies) { if (o === e || o.dead) continue; const dd = dist(e, o); if (dd < e.r + o.r && dd > 0.1) { mx += (e.x - o.x) / dd * 0.7; my += (e.y - o.y) / dd * 0.7; } }
      const n = Math.hypot(mx, my); if (n > 0.01 && (e.type === 'archer' || d > 40)) { moveEnt(e, mx / n * e.spd * dt, my / n * e.spd * dt); }
      e.face = a; e.moving = n > 0.01;
    }
  }
}
function strike(e) {
  if (e.tele) { dropFx(e.tele); e.tele = null; }
  e.st = 'rec';
  if (e.type === 'archer') { e.t = 0.5; e.cd = rand(1.6, 2.4); const s = { x: e.x + Math.cos(e.aim) * 18, y: e.y + Math.sin(e.aim) * 18, vx: Math.cos(e.aim) * 330, vy: Math.sin(e.aim) * 330, dmg: e.dmg, life: 1.6, m: ball(0xff5030, 0.28) }; eshots.push(s); smp('swing', 0.25, 1.4); return; }
  if (e.type === 'brute') { e.t = 0.9; e.cd = rand(1.8, 2.6); ringFx(e.tx, e.ty, 82, 0xff6030, 0.4); shake = 10; smp('boom', 0.5, 0.8); burst(e.tx, e.ty, '#c8a080', 18, 160, 0.6, 0.4, 3);
    if (Math.hypot(p.x - e.tx, p.y - e.ty) < 82 + p.r * 0.5) hurt(e.dmg, e); return; }
  e.t = 0.45; e.cd = rand(0.9, 1.4); slashFx(e.x, e.y, e.aim, 70, 90, 0xff8060); smp('swing', 0.3);
  if (dist(e, p) < 70 + p.r && angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.aim) < Math.PI / 4 + 0.2) hurt(e.dmg, e);
}

// ---------- 戰鬥 ----------
function hurt(d, src) {
  if (p.dead) return;
  if (p.iT > 0) { // 翻滾無敵中被打到＝完美閃避
    if (p.pdT <= 0) { p.pdT = 0.6; slowT = 0.35; floatT(p.x, p.y - 30, '完美閃避', '#9fe8ff', 18); tone(1400, 0.2, 'triangle', 0.06, 400); if (bl('riposte')) p.rip = 1; if (duo('血之反擊')) heal(p.mhp * 0.08); }
    return;
  }
  p.hp -= d; p.hurtT = 0.4; shake = Math.max(shake, 6); smp('hurt', 0.5); floatT(p.x, p.y - 26, Math.round(d), '#ff6050', 15);
  $('hurt').style.opacity = 1; setTimeout(() => $('hurt').style.opacity = 0, 140);
  if (src) { const a = Math.atan2(p.y - src.y, p.x - src.x); moveEnt(p, Math.cos(a) * 10, Math.sin(a) * 10); }
  if (hero) { hero.emissive(0xff2010, 0.7); setTimeout(() => hero && hero.emissive(0, 0), 90); if (!p.dodge && !p.spin) hero.once('Hit_A', 1.4, 0.2); }
  if (p.hp <= 0) die();
}
function heal(v) { p.hp = Math.min(p.mhp, p.hp + v); floatT(p.x, p.y - 30, '+' + Math.round(v), '#7aff8a', 14); }
function hitEnemy(e, dmg, o = {}) {
  if (e.dead) return; wake(e);
  let d = dmg; if (e.burn > 0 && bl('heart')) d *= 1 + 0.3 * bl('heart');
  const crit = !o.dot && Math.random() < p.crit; if (crit) d *= 1.8;
  e.hp -= d; e.flash = 0.1;
  if (!o.dot) { smp(crit ? 'crit' : 'hit', crit ? 0.5 : 0.35); burst(e.x, e.y, crit ? '#ffe080' : '#ffd0a0', crit ? 10 : 5, 120, 0.3); if (o.kb) { const a = Math.atan2(e.y - p.y, e.x - p.x); e.kx += Math.cos(a) * o.kb; e.ky += Math.sin(a) * o.kb; } }
  floatT(e.x + rand(-8, 8), e.y - 24, Math.round(d), o.dot ? '#ff9a40' : crit ? '#ffe060' : '#fff', crit ? 17 : o.dot ? 11 : 13);
  if (bl('ignite') && !o.dot && !o.shard) { e.burn = 3; e.burnD = p.dmg * 0.25 * bl('ignite'); }
  if (bl('split') && !o.dot && !o.shard) { const ns = enemies.filter(x => !x.dead && x !== e && dist(x, e) < 160).sort((a, b) => dist(a, e) - dist(b, e)).slice(0, bl('split') + 1);
    for (const t of ns) { const s = { x: e.x, y: e.y, tgt: t, vx: 0, vy: 0, spd: 520, dmg: p.dmg * 0.4, life: 0.6, shard: true, m: ball(0x9fe8ff, 0.14) }; shots.push(s); } }
  if (e.hp <= 0) kill(e);
}
function kill(e) {
  e.dead = true; if (e.tele) { dropFx(e.tele); e.tele = null; } p.kills++; smp('bones', 0.45);
  burst(e.x, e.y, '#ffb060', 14, 150, 0.6); flash(e.x, e.y, 0xffa040, 0.2, 60);
  const n = e.elite ? 4 : e.type === 'brute' ? 2 : 1; for (let i = 0; i < n; i++) motes.push({ x: e.x + rand(-12, 12), y: e.y + rand(-12, 12), h: 1, vx: rand(-60, 60), vy: rand(-60, 60), t: 0, m: ball(0xffb040, 0.16) });
  if (bl('thirst')) heal(p.mhp * 0.03 * bl('thirst'));
  if (duo('燎原') && e.burn > 0) for (const o of enemies) if (!o.dead && dist(o, e) < 130) { o.burn = 3; o.burnD = Math.max(o.burnD, e.burnD); burst(o.x, o.y, '#ff6a20', 6, 80, 0.4); }
  if (e.v) { const c = e.v; e.v = null; c.emissive(0, 0); c.once('Death_C_Skeletons', 1.4, 99); corpses.push({ c, t: 2.4 }); }
  const r = e.room; if (r && !r.cleared && r.en.every(x => x.dead)) roomClear(r);
}
function roomClear(r) {
  r.cleared = true; setDrone('dungeon'); const c = rc(r); smp('gate', 0.4, 1.2);
  if (r.reward === 'boon' || r.reward === 'elite') {
    const orb = ownMesh(new THREE.OctahedronGeometry(0.6), new THREE.MeshBasicMaterial({ color: r.reward === 'elite' ? 0xffd040 : 0xff8a3a }), c.x, c.y, 2.2); addProp('column', c.x, c.y, 0.5, 0, 0);
    const o = { x: c.x, y: c.y, r: 64, label: r.reward === 'elite' ? '✨ 餘燼的祝福（菁英：四選一）' : '🔥 餘燼的祝福', icon: '🔥', orb, fn: () => { removeInter(o); orb.visible = false; boonPick(r.reward === 'elite' ? 4 : 3); } };
    inter.push(o); banner('房間清空了', '中央的餘燼可以給你祝福');
  } else if (r.reward === 'heal') { const o = { x: c.x, y: c.y, r: 60, label: '❤️ 餘溫（回復 40%）', icon: '❤️', fn: () => { removeInter(o); heal(p.mhp * 0.4); smp('chest', 0.4); flash(c.x, c.y, 0xff6060, 0.4, 60); } }; inter.push(o); }
  else if (r.reward === 'ember') { for (let i = 0; i < 6; i++) motes.push({ x: c.x + rand(-30, 30), y: c.y + rand(-30, 30), h: 1, vx: rand(-80, 80), vy: rand(-80, 80), t: 0, m: ball(0xffb040, 0.16) }); banner('', '✨ 一堆火種'); }
  else if (r.reward === 'stairs') banner('', '最深處的房間清空了');
}
function boonPick(n) {
  const keys = Object.keys(BOONS).filter(k => bl(k) < 3 && (!BOONS[k].need || bl(BOONS[k].need)));
  const opts = shuffle(keys).slice(0, n); paused = true; smp('card', 0.5);
  const body = opts.map(k => { const l = bl(k) + 1, B = BOONS[k], dd = DUOS.find(d => (d.a === k && bl(d.b) && !bl(k)) || (d.b === k && bl(d.a) && !bl(k)));
    return `<button class="boon" data-boon="${k}"><b>${B.e} ${B.n}${l > 1 ? ` Lv${l}` : ''}</b><br>${B.d(l)}${dd ? `<br><span class="duo">✨ 共鳴「${dd.n}」：${dd.d}</span>` : ''}</button>`; }).join('');
  modal('餘燼的祝福', `<p class="dim">選一個。祝福只在這一趟有效。</p>${body}`, []);
  for (const b of document.querySelectorAll('[data-boon]')) b.onclick = () => { const k = b.dataset.boon; const before = DUOS.filter(d => duo(d.n)).length; p.boons[k] = bl(k) + 1; if (k === 'iron') { applyBoons(); heal(p.mhp * 0.3); } applyBoons(); closeModal(); paused = false; smp('chest', 0.5);
    const now = DUOS.filter(d => duo(d.n)); if (now.length > before) { const nd = now[now.length - 1]; banner(`✨ 共鳴：${nd.n}`, nd.d); } else banner(`${BOONS[k].e} ${BOONS[k].n}`, BOONS[k].d(bl(k))); };
}
function target() { let best = null, bd = 1e9; for (const e of enemies) { if (e.dead || !e.awake) continue; const d = dist(e, p); if (d < bd && d < p.rng + e.r + 10 && los(p, e)) { bd = d; best = e; } } return best; }
function attack(dt) {
  p.atkT -= dt; if (p.atkT > 0 || p.dodge > 0 || p.bash > 0) return;
  const t = target(); if (!t) return;
  const a = Math.atan2(t.y - p.y, t.x - p.x); p.face = a; p.atkT = 1 / p.aspd;
  let dmg = p.dmg; if (p.rip) { dmg *= 2 + bl('riposte'); p.rip = 0; floatT(p.x, p.y - 34, '反擊！', '#9fe8ff', 15); }
  const K = p.R.kind;
  if (K === 'melee' || K === 'heavy') {
    const deg = K === 'heavy' ? 140 : 110, half = (deg / 2) * Math.PI / 180 + 0.12 * bl('reach');
    slashFx(p.x, p.y, a, p.rng + 10, deg); smp('swing', 0.4, K === 'heavy' ? 0.8 : 1.1);
    hero.once(K === 'heavy' ? '1H_Melee_Attack_Chop' : '1H_Melee_Attack_Slice_Horizontal', K === 'heavy' ? 1.3 : 1.7, 0.25);
    for (const e of enemies) if (!e.dead && e.awake && dist(e, p) < p.rng + e.r && angDiff(Math.atan2(e.y - p.y, e.x - p.x), a) < half) hitEnemy(e, dmg, { kb: K === 'heavy' ? 260 : 140 });
  } else if (K === 'bow') {
    shots.push({ x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, dmg, life: p.rng / 560 + 0.1, m: ball(0xffe0a0, 0.16) }); smp('swing', 0.3, 1.5); hero.once(hero.clips['1H_Ranged_Shoot'] ? '1H_Ranged_Shoot' : 'Spellcast_Shoot', 1.6, 0.2);
  } else {
    shots.push({ x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, dmg, life: p.rng / 380 + 0.1, orb: true, m: ball(0xff7a20, 0.3) }); tone(220, 0.15, 'sawtooth', 0.03, -100); hero.once('Spellcast_Shoot', 1.5, 0.25);
  }
}
function skill() {
  if (p.skT > 0 || p.dead || paused) return; const R = p.R; p.skT = R.skcd; const t = target(), a = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.face; p.face = a;
  if (R.sk === 'bash') { p.bash = 0.2; p.bashA = a; p.iT = 0.25; p.bashHit = new Set(); smp('block', 0.5); hero.once('Dodge_Forward', 1.8, 0.2); }
  else if (R.sk === 'fan') { for (let i = -2; i <= 2; i++) { const b = a + i * 0.16; shots.push({ x: p.x, y: p.y, vx: Math.cos(b) * 600, vy: Math.sin(b) * 600, dmg: p.dmg * 1.1, life: 0.7, pierce: 2, m: ball(0xffe0a0, 0.16) }); } smp('swing', 0.5, 1.3); hero.once('Spellcast_Shoot', 1.6, 0.2); }
  else if (R.sk === 'nova') { ringFx(p.x, p.y, 125, 0xff7a20, 0.45); flash(p.x, p.y, 0xff6a20, 0.4); smp('boom', 0.5); shake = 7; hero.once('Spellcast_Raise', 1.5, 0.3);
    for (const e of enemies) if (!e.dead && dist(e, p) < 125 + e.r) { hitEnemy(e, p.dmg * 2, { kb: 380 }); e.burn = 3; e.burnD = Math.max(e.burnD, p.dmg * 0.3); } }
  else if (R.sk === 'spin') { p.spin = 1.3; p.spinT = 0; hero.play('2H_Melee_Attack_Spinning', true, 1.4); }
}
function dodge() {
  if (p.dT > 0 || p.dead || paused || p.bash > 0) return;
  let dx = joy.x, dy = joy.y; const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (kx || ky) { const w = worldDir(kx, ky); dx = w[0]; dy = w[1]; } if (Math.hypot(dx, dy) < 0.1) { dx = Math.cos(p.face); dy = Math.sin(p.face); }
  const n = Math.hypot(dx, dy); p.dA = Math.atan2(dy / n, dx / n); p.dodge = 0.26; p.iT = 0.34; p.dT = p.dcd; p.face = p.dA;
  hero.once('Dodge_Forward', 1.9, 0.26); smp('step', 0.5); burst(p.x, p.y, '#c8c0b0', 6, 60, 0.4, 0.3, 1);
  if (bl('echo')) { const ex = p.x, ey = p.y, dm = p.dmg * (1 + 0.6 * bl('echo')); teleFx({ kind: 'disc', x: ex, y: ey, r: 70, t: 0.5, max: 0.5, col: 0x80c8ff });
    setTimeout(() => { if (state !== 'run') return; ringFx(ex, ey, 70, 0x9fd8ff); smp('boom', 0.3, 1.4); for (const e of enemies) if (!e.dead && Math.hypot(e.x - ex, e.y - ey) < 70 + e.r) { hitEnemy(e, dm, { kb: 200 }); if (duo('灰燼殘影')) { e.burn = 3; e.burnD = Math.max(e.burnD, p.dmg * 0.3); } } }, 500); }
}
function useBand() { if (p.band <= 0 || p.dead || p.hp >= p.mhp) return; p.band--; heal(p.mhp * 0.35); smp('chest', 0.3, 1.3); }
function updShots(dt) {
  for (const s of shots) {
    if (s.dead) continue; s.life -= dt; if (s.life <= 0) { s.dead = true; if (s.orb) orbBoom(s); continue; }
    if (s.tgt) { if (s.tgt.dead) { s.dead = true; continue; } const a = Math.atan2(s.tgt.y - s.y, s.tgt.x - s.x); s.vx = Math.cos(a) * s.spd; s.vy = Math.sin(a) * s.spd; }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (solid(Math.floor(s.x / T), Math.floor(s.y / T))) { s.dead = true; if (s.orb) orbBoom(s); else burst(s.x, s.y, '#ffd0a0', 4, 60, 0.2); continue; }
    for (const e of enemies) { if (e.dead || (s.hit && s.hit.has(e))) continue; if ((e.x - s.x) ** 2 + (e.y - s.y) ** 2 < (e.r + 6) ** 2) {
      if (s.orb) { s.dead = true; orbBoom(s); break; }
      hitEnemy(e, s.dmg, { kb: 90, shard: s.shard }); if (s.pierce) { s.pierce--; (s.hit = s.hit || new Set()).add(e); } else { s.dead = true; break; } } }
  }
  for (const s of eshots) {
    if (s.dead) continue; s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.life <= 0 || solid(Math.floor(s.x / T), Math.floor(s.y / T))) { s.dead = true; continue; }
    if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 < (p.r + 6) ** 2) { if (p.iT > 0) { hurt(0, null); continue; } s.dead = true; hurt(s.dmg, s); }
  }
  for (const s of [...shots, ...eshots]) { if (s.dead && s.m) { s.m.visible = false; s.m = null; } else if (s.m) s.m.position.set(s.x * U, 1.3, s.y * U); }
  shots = shots.filter(s => !s.dead); eshots = eshots.filter(s => !s.dead);
}
function orbBoom(s) { ringFx(s.x, s.y, 58, 0xff7a20, 0.3); smp('boom', 0.25, 1.3); burst(s.x, s.y, '#ff8a30', 10, 120, 0.4); for (const e of enemies) if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) < 58 + e.r) hitEnemy(e, s.dmg, { kb: 160 }); }
function die() {
  p.dead = true; p.hp = 0; slowT = 1.2; shake = 12; hero.once('Death_A', 0.8, 99); smp('hurt', 0.6, 0.7); setDrone('off'); tone(110, 2.5, 'sine', 0.12, -60);
  const v = curV, P = PERS[v.pers], partner = v.rel ? vById(v.rel.id) : null;
  let words = pick(P.last).replace('{rel}', partner ? partner.name : '……');
  // 存檔：這個人真的不在了
  v.dead = true; v.deathDay = save.day; v.words = words; save.deaths++;
  save.vs = save.vs.filter(x => x !== v); save.dead.push(v);
  const lostEmb = Math.floor(p.emb * 0.6);
  save.lost.push({ id: v.id, name: v.name, relic: v.relic, words, emb: lostEmb });
  for (const r of p.carry) save.lost.push({ ...r, emb: 0 }); // 撿到的別人的信物也掉在這裡
  if (partner && !partner.dead && !partner.traits.includes('grief')) partner.traits.push('grief');
  save.pendingDeath = { name: v.name, role: v.role, words, relic: v.relic.n, emb: lostEmb, partner: partner && !partner.dead ? partner.id : null, rt: v.rel ? v.rel.t : null };
  save.day++; save.fire = Math.max(0, save.fire - 8); store();
  setTimeout(() => {
    modal(`${v.name} 沒有回來`, `<p class="dim">${nameOf(v)}，${v.age} 歲。第 ${v.deathDay} 天。</p><div class="words">「${words}」</div><p>「${v.relic.n}」和 ${lostEmb} 個火種留在了第一層。</p><p class="dim">下一個下去的人，也許會找到。</p>`, [['回到村子', () => { closeModal(); goVillage(); }, 'main']]);
  }, 2600);
}
function returnHome() {
  const v = curV; v.trips++; if (v.trips === 2 && !v.traits.includes('veteran')) v.traits.push('veteran');
  const got = p.emb, relics = p.carry; save.fire = clamp(save.fire + got * 2, 0, 100);
  for (const r of relics) save.mem.push({ id: r.id, name: r.name, relic: r.relic, words: r.words });
  save.pendingBack = { id: v.id, emb: got, relics: relics.map(r => r.name), kills: p.kills };
  save.day++; save.fire = Math.max(0, save.fire - 8); store();
  fadeOut(() => goVillage());
}

// ---------- 遠征的更新 ----------
function updRun(dt) {
  if (p.dead) { updCorpses(dt); updParts(dt); if (hero) hero.mixer.update(dt); return; }
  // 移動
  let mx = joy.x, my = joy.y; const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (kx || ky) { const w = worldDir(kx, ky); mx = w[0]; my = w[1]; }
  const mn = Math.hypot(mx, my); p.iT -= dt; p.dT -= dt; p.skT -= dt; p.pdT -= dt;
  if (p.dodge > 0) { p.dodge -= dt; moveEnt(p, Math.cos(p.dA) * 560 * dt, Math.sin(p.dA) * 560 * dt); }
  else if (p.bash > 0) { p.bash -= dt; moveEnt(p, Math.cos(p.bashA) * 650 * dt, Math.sin(p.bashA) * 650 * dt);
    for (const e of enemies) if (!e.dead && !p.bashHit.has(e) && dist(e, p) < e.r + 30) { p.bashHit.add(e); hitEnemy(e, p.dmg * 2.2, { kb: 420 }); e.stun = 1.1; floatT(e.x, e.y - 34, '暈眩', '#ffe080', 12); } }
  else if (mn > 0.08) { const sp = p.move * (p.spin > 0 ? 0.75 : 1) * Math.min(1, mn); moveEnt(p, mx / mn * sp * dt, my / mn * sp * dt); if (!p.atkFace || p.atkT < 1 / p.aspd - 0.25) p.face = Math.atan2(my, mx); }
  if (p.spin > 0) { p.spin -= dt; p.spinT -= dt; if (p.spinT <= 0) { p.spinT = 0.2; slashFx(p.x, p.y, rand(0, 6.28), 92, 200); smp('swing', 0.3, 1.2); for (const e of enemies) if (!e.dead && dist(e, p) < 92 + e.r) hitEnemy(e, p.dmg * 0.8, { kb: 120 }); } if (p.spin <= 0) hero.play('Idle'); }
  else attack(dt);
  // 房間：一進去就醒過來
  const r = roomAt(p.x, p.y); if (r && !r.awake && !r.cleared) { r.awake = true; if (r.en.some(e => !e.dead)) { setDrone('fight'); smp('gate', 0.3, 0.8); } }
  if (r !== p.lastRoom) { p.lastRoom = r; explore(); } if (Math.floor(time * 4) !== p.expT) { p.expT = Math.floor(time * 4); explore(); }
  updEnemies(dt); updShots(dt);
  // 火種：靠近會被吸過來
  for (const m of motes) { m.t += dt; m.vx *= Math.pow(0.05, dt); m.vy *= Math.pow(0.05, dt); m.x += m.vx * dt; m.y += m.vy * dt; const d = dist(m, p);
    if (m.t > 0.4 && d < 120) { const a = Math.atan2(p.y - m.y, p.x - m.x), s = 420 * (1 - d / 140) + 80; m.x += Math.cos(a) * s * dt; m.y += Math.sin(a) * s * dt; }
    if (m.t > 0.3 && d < 18) { m.dead = true; p.emb++; smp('coin', 0.25, 1.3); } m.m.position.set(m.x * U, 1 + Math.sin(time * 4 + m.x) * 0.2, m.y * U); if (m.dead) m.m.visible = false; }
  motes = motes.filter(m => !m.dead);
  updCorpses(dt); updParts(dt);
  // 互動
  let near = null, nd = 1e9; for (const o of inter) { const d = dist(o, p); if (d < o.r && d < nd) { nd = d; near = o; } }
  setAct(near);
  // 角色動畫
  hero.root.position.set(p.x * U, 0, p.y * U); hero.root.rotation.y = Math.PI / 2 - p.face; hero.lock -= dt;
  if (hero.lock <= 0 && p.spin <= 0) hero.play(mn > 0.08 && p.dodge <= 0 ? 'Running_A' : 'Idle', true, mn > 0.08 ? p.move / 150 : 1);
  hero.mixer.update(dt);
  for (const e of enemies) { if (e.dead) continue; const vis = seen[Math.floor(e.y / T) * MW + Math.floor(e.x / T)]; if (!vis && !e.v) continue; const c = enemyVis(e);
    c.root.position.set(e.x * U, 0, e.y * U); c.root.rotation.y = Math.PI / 2 - e.face; c.lock -= dt; if (c.lock <= 0) c.play(e.awake && e.moving && e.st === 'chase' ? 'Running_A' : 'Idle', true, e.spd / 90);
    if (e.flash > 0) c.emissive(0xffffff, 0.8); else if (e.stun > 0) c.emissive(0x6060ff, 0.5); else if (e.burn > 0) c.emissive(0xff4010, 0.35 + Math.sin(time * 12) * 0.15); else c.emissive(c.base, c.baseK); c.mixer.update(dt); }
  for (const o of inter) if (o.orb) { o.orb.rotation.y += dt * 1.5; o.orb.position.y = 2.2 + Math.sin(time * 2) * 0.2; }
}
function updCorpses(dt) { for (const c of corpses) { c.t -= dt; c.c.mixer.update(dt); if (c.t < 0.8) c.c.root.position.y = -(0.8 - c.t) * 1.5; if (c.t <= 0) { c.c.dispose(); c.dead = true; } } corpses = corpses.filter(c => !c.dead); }
function updParts(dt) { for (const q of parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.h += q.vh * dt * U * 10; q.vh -= q.g * dt; q.vx *= 0.94; q.vy *= 0.94; } parts = parts.filter(q => q.life > 0); if (parts.length > PMAX) parts.splice(0, parts.length - PMAX); }
function floatT(x, y, s, c, size = 13) { texts.push({ x, y, s: String(s), c, size, t: 0.9, max: 0.9 }); }

// ---------- 村子 ----------
let vChars = [], fireMesh = null, vSel = null;
function genVillage() {
  MW = 24; MH = 20; map = new Uint8Array(MW * MH).fill(1); rooms = []; blk = [];
  carve(1, 1, MW - 2, MH - 2);
  for (const [x, y, w, h] of [[2, 2, 4, 3], [17, 2, 5, 3], [2, 14, 3, 4], [19, 14, 3, 4], [9, 2, 6, 2]]) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) map[j * MW + i] = 1; // 房子
}
function goVillage() {
  state = 'village'; paused = false; showRunUI(false); for (const o of fxs) dropFx(o); fxs = []; for (const m of ballPool) m.visible = false; enemies = []; shots = []; eshots = []; motes = []; parts = []; texts = [];
  for (const c of corpses) c.c.dispose(); corpses = []; if (hero) { hero.dispose(); hero = null; } p = null;
  genVillage(); buildLevel3D({ tint: 0xe8d8c8, hemi: 0x7a6a90, torch: 0xffa050, village: true });
  const cx = 12 * T, cy = 10.5 * T;
  // 村火：石圈＋火焰
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; ownMesh(new THREE.DodecahedronGeometry(0.45), new THREE.MeshLambertMaterial({ color: 0x5a5250 }), cx + Math.cos(a) * 26, cy + Math.sin(a) * 26, 0.25); }
  fireMesh = ownMesh(new THREE.ConeGeometry(1.1, 2.4, 10), new THREE.MeshBasicMaterial({ color: 0xff7a20, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), cx, cy, 1.2);
  fireLight.position.set(cx * U, 3, cy * U);
  // 擺設
  addProp('table_medium', 7 * T, 8 * T, 1, 0.3); addProp('keg', 6 * T, 9.5 * T, 1); addProp('barrel_large', 16.5 * T, 6.5 * T, 1); addProp('crates_stacked', 18 * T, 11 * T, 1, 0.8);
  addProp('stool', 8 * T, 9 * T, 1); addProp('barrel_small_stack', 6 * T, 13 * T, 1); addProp('shelf_small_candles', 15 * T, 4.4 * T, 1);
  // 名冊：死去的人的蠟燭
  const n = save.dead.length; for (let i = 0; i < Math.min(n, 12); i++) addProp('candle_triple', (10 + (i % 6) * 0.8) * T, (4.6 + Math.floor(i / 6) * 0.7) * T, 0.9);
  // 每 4 天：被火光吸引來的旅人
  let newcomer = null;
  if (save.day > 1 && save.day % 4 === 0 && !save.flags['new' + save.day] && alive().length < 8) { save.flags['new' + save.day] = 1; const used = new Set([...save.vs, ...save.dead].map(v => v.name)); newcomer = makeVillager(pick(Object.keys(ROLE)), used); save.vs.push(newcomer); }
  // 村民
  for (const c of vChars) c.dispose(); vChars = [];
  const al = alive();
  al.forEach((v, i) => { const a = Math.PI * 1.08 + (i / Math.max(1, al.length - 1)) * Math.PI * 0.84 + (al.length === 1 ? Math.PI * 0.42 : 0), rr = 105; // 圍在火的後面，面向鏡頭這側
    const c = new Char(ROLE[v.role].model, CLIPS.hero); if (ROLE[v.role].w) c.hold('handslotr', ROLE[v.role].w); c.root.position.set((cx + Math.cos(a) * rr) * U, 0, (cy + Math.sin(a) * rr) * U);
    c.root.rotation.y = Math.PI / 2 - Math.atan2(cy - (cy + Math.sin(a) * rr), cx - (cx + Math.cos(a) * rr)); c.play('Idle', true, rand(0.8, 1.1)); c.v = v; ents.add(c.root); vChars.push(c); });
  const g = new Char('npc', CLIPS.hero); g.root.position.set(7.6 * T * U, 0, 9 * T * U); g.root.rotation.y = 0.8; g.play('Idle'); ents.add(g.root); vChars.push(g);
  cam.ready = false; setDrone('village'); fadeIn();
  // 這一天發生的事
  const lines = [];
  if (!save.flags.intro) { save.flags.intro = 1; lines.push(...INTRO); }
  if (save.pendingDeath) { const d = save.pendingDeath, pt = d.partner && vById(d.partner); save.pendingDeath = null;
    lines.push([null, `${d.name}沒有回來。村火旁空了一個位置。`]);
    if (pt) lines.push([pt.name, pick(GRIEF[d.rt]).replace('{d}', d.name)], [null, `${pt.name}的心裡多了一點什麼。（${TRAITS.grief.n}：${TRAITS.grief.d}）`]);
    else lines.push(['葛倫', pick(['……又一個。', '把名字刻上去吧。', '我去多打一副鎖鏈，掛蠟燭用。'])]); }
  if (save.pendingBack) { const b = save.pendingBack, v = vById(b.id); save.pendingBack = null;
    if (v) lines.push([v.name, pick(PERS[v.pers].back)]); lines.push([null, `帶回 ${b.emb} 個火種。村火 +${b.emb * 2}%。`]);
    for (const nm of b.relics) lines.push([null, `「${nm}」的東西被帶回來了。它被放在名冊旁邊。`], ['葛倫', `……${nm}，歡迎回家。`]);
    if (v && v.trips === 2) lines.push([null, `${v.name}下去過兩次了，變得沉穩一些。（老手：${TRAITS.veteran.d}）`]); }
  if (save.flags.lantern && !save.flags.lanternTold) { save.flags.lanternTold = 1; lines.push(['葛倫', '……米拉的提燈？燈油是滿的？'], ['葛倫', '那她為什麼停下來。'], [null, '葛倫把提燈抱在懷裡，很久都沒有說話。']); }
  if (newcomer) lines.push([null, `一個旅人被村火的光吸引過來。${nameOf(newcomer)}決定留下。`]);
  if (save.fire <= 20 && save.fire > 0) lines.push(['葛倫', '火快撐不住了。再不下去，大家今晚都會很冷。']);
  if (save.fire <= 0) lines.push([null, '村火熄了。夜裡很冷，大家擠在一起取暖。……還得有人下去。']);
  store(); drawVillage();
  if (lines.length) say(lines);
}
const INTRO = [
  [null, '地表已經冷了很多年。燈芯村靠著村子中央那盆火活下來。'],
  [null, '火要靠地底的「火種」餵養。每隔幾天，就要有人帶著提燈下去。'],
  [null, '決定誰下去的人，叫作守火人。現在，那個人是你。'],
  ['葛倫', '米拉下去三天了。……我知道規矩。'],
  ['葛倫', '挑下一個人吧，守火人。'],
  [null, '你低頭看自己的手。手背上有一道舊疤，像是被刀刻上去的數字。你想不起它是怎麼來的。'],
];
function drawVillage() {
  $('village').classList.remove('hide');
  $('vDay').textContent = `第 ${save.day} 天`; $('vFire').querySelector('i').style.width = save.fire + '%'; $('vFire').querySelector('span').textContent = `村火 ${Math.round(save.fire)}%`;
  const al = alive();
  $('vHint').textContent = al.length ? '點一個人，決定誰下去' : '村子裡已經沒有人可以下去了。';
  $('vRoll').innerHTML = al.map(v => `<button class="vc" data-v="${v.id}"><i>${ROLE[v.role].e}</i><b>${v.name}</b><small>${ROLE[v.role].n}・${v.age} 歲${v.trips ? `・下去過 ${v.trips} 次` : ''}</small>${v.traits.map(t => `<span class="chip ${TRAITS[t].bad ? 'bad' : TRAITS[t].grief ? 'grief' : ''}">${TRAITS[t].n}</span>`).join('')}</button>`).join('')
    + (al.length ? '' : `<button class="vc" id="vRestart"><i>🕯️</i><b>重新開始</b><small>原型 0 到這裡</small></button>`);
  for (const b of document.querySelectorAll('[data-v]')) b.onclick = () => villagerCard(save.vs.find(v => v.id === +b.dataset.v));
  if ($('vRestart')) $('vRestart').onclick = () => { save = newSave(); store(); goVillage(); };
}
function villagerCard(v) {
  vSel = v; smp('card', 0.4); const R = ROLE[v.role], P = PERS[v.pers], pt = v.rel ? vById(v.rel.id) : null, s = stats(v);
  modal(`${R.e} ${v.name}`, `<p class="dim">${R.n}・${v.age} 歲・${P.n}</p>
    <p>${R.d}</p>
    <p>${v.traits.map(t => `<span class="chip ${TRAITS[t].bad ? 'bad' : TRAITS[t].grief ? 'grief' : ''}">${TRAITS[t].n}</span> ${TRAITS[t].d}`).join('<br>')}</p>
    ${pt ? `<p>💞 ${RELS[v.rel.t]}：${pt.name}${pt.dead ? '（已不在了）' : ''}</p>` : ''}
    <p>🎒 信物：${v.relic.n}</p>
    <p class="dim">生命 ${Math.round(s.mhp)}・攻擊 ${Math.round(s.dmg)}・技能 ${R.ske} ${R.skn}</p>`,
    [['再想想', closeModal], ['派他下去', () => { closeModal(); sendOff(v); }, 'main']]);
}
function sendOff(v) {
  const P = PERS[v.pers], pt = v.rel ? vById(v.rel.id) : null, lines = [[v.name, pick(P.go)]];
  if (pt && !pt.dead) lines.push([pt.name, v.rel.t === 'love' ? '……你一定要回來。' : v.rel.t === 'sib' ? '我在這裡等你。' : '別逞強啊。']);
  $('village').classList.add('hide');
  say(lines, () => fadeOut(() => startRun(v)));
}
function updVillage(dt) {
  const k = save.fire / 100, fl = 1 + Math.sin(time * 9) * 0.08 + Math.sin(time * 23) * 0.05;
  fireLight.intensity = (20 + 140 * k) * fl; fireLight.distance = 22 + 30 * k;
  if (fireMesh) { fireMesh.scale.set(0.4 + k * 0.8, (0.4 + k * 0.9) * fl, 0.4 + k * 0.8); fireMesh.visible = save.fire > 0; }
  if (save.fire > 0 && Math.random() < 0.3 + k) parts.push(mkPart(12 * T + rand(-14, 14), 10.5 * T + rand(-14, 14), 1, rand(-10, 10), rand(-10, 10), rand(3, 8), Math.random() < 0.3 ? '#ffd080' : '#ff7a20', rand(0.6, 1.4), rand(2, 5), -2));
  updParts(dt); for (const c of vChars) c.mixer.update(dt);
}

// ---------- 介面 ----------
function showRunUI(on) { for (const id of ['hud', 'mini', 'btnDodge', 'btnSkill', 'btnBand', 'sndBtn']) $(id).classList.toggle('hide', !on); if (!on) $('act').classList.add('hide'); $('village').classList.toggle('hide', on || state !== 'village'); }
let actCur = null;
function setAct(o) { if (o === actCur) return; actCur = o; const el = $('act'); if (o && !paused) { el.textContent = o.label; el.classList.remove('hide'); } else el.classList.add('hide'); }
$('act').onclick = () => { if (actCur && !paused) { const o = actCur; actCur = null; $('act').classList.add('hide'); o.fn(); } };
let banT = null;
function banner(a, b) { const el = $('banner'); el.querySelector('b').textContent = a; el.querySelector('span').textContent = b; el.style.opacity = 1; clearTimeout(banT); banT = setTimeout(() => el.style.opacity = 0, 2600); }
function modal(title, body, btns) {
  $('mTitle').textContent = title; $('mBody').innerHTML = body; const bb = $('mBtns'); bb.innerHTML = '';
  for (const [t, fn, cls] of btns) { const b = document.createElement('button'); b.className = 'btn' + (cls ? ' ' + cls : ''); b.textContent = t; b.onclick = () => { smp('card', 0.3); if (fn) fn(); else closeModal(); }; bb.appendChild(b); }
  $('modal').classList.remove('hide');
}
function closeModal() { $('modal').classList.add('hide'); }
function ask(title, body, btns) { paused = true; modal(title, body, btns.map(([t, fn, c]) => [t, () => { closeModal(); paused = false; if (fn) fn(); }, c])); }
let dlgQ = [], dlgDone = null, dlgPrevPause = false;
function say(lines, done) { if (!dlgQ.length) dlgPrevPause = paused; dlgQ.push(...lines); if (done) dlgDone = done; paused = true; $('dlg').classList.remove('hide'); nextLine(); }
function nextLine() {
  const l = dlgQ.shift();
  if (!l) { $('dlg').classList.add('hide'); paused = dlgPrevPause && state === 'run' && !$('modal').classList.contains('hide'); if (state === 'run' && $('modal').classList.contains('hide')) paused = false; const f = dlgDone; dlgDone = null; if (f) f(); return; }
  $('dlgWho').textContent = l[0] || ''; $('dlgTxt').textContent = l[1]; $('dlgTxt').className = l[0] ? '' : 'nar';
  if (l[0]) tone(rand(300, 420), 0.05, 'triangle', 0.02);
}
$('dlg').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); audioInit(); nextLine(); }); // 用 click：不會穿透到下面的按鈕
function fadeIn() { requestAnimationFrame(() => { $('fade').style.opacity = 0; }); }
function fadeOut(fn) { $('fade').style.opacity = 1; setTimeout(fn, 800); }
$('vBook').onclick = () => {
  smp('card', 0.4);
  const dead = save.dead.slice().reverse().map(v => { const back = save.mem.find(m => m.id === v.id); return `<p><b>${v.name}</b> <span class="dim">${ROLE[v.role].n}・第 ${v.deathDay} 天</span><br><span class="dim">「${v.words}」</span><br>${back ? `🕯️ 「${v.relic.n}」已帶回：所有人 ${v.relic.d}` : `<span class="dim">「${v.relic.n}」還留在地底</span>`}</p>`; }).join('');
  modal('📜 名冊', dead || '<p class="dim">名冊上還沒有新的名字。</p>', [['關上', closeModal]]);
};
$('vMenu').onclick = () => modal('⚙️', `<p class="dim">原型 0・${VERSION}</p><p>第 ${save.day} 天・下去 ${save.runs} 次・失去 ${save.deaths} 人</p>`, [[muted ? '🔇 聲音：關' : '🔊 聲音：開', () => { toggleMute(); closeModal(); }], ['回到標題', () => location.reload()], ['關上', closeModal]]);
function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.8; $('sndBtn').textContent = muted ? '🔇' : '🔊'; try { localStorage.setItem('ember-v2-mute', muted ? '1' : '0'); } catch (e) { /* 沒差 */ } }
$('sndBtn').onclick = toggleMute; $('sndBtn').textContent = muted ? '🔇' : '🔊';
function drawHUD() {
  if (state !== 'run' || !p) return;
  $('hudName').innerHTML = `${ROLE[curV.role].e} <b>${curV.name}</b>`; $('hpBar').querySelector('i').style.width = clamp(p.hp / p.mhp * 100, 0, 100) + '%'; $('hpBar').querySelector('span').textContent = `${Math.max(0, Math.ceil(p.hp))} / ${p.mhp}`;
  $('hudEmb').textContent = `✨ 火種 ${p.emb}${p.carry.length ? `　🕯️ ${p.carry.map(c => c.relic.n).join('、')}` : ''}`;
  $('hudBoons').textContent = Object.keys(p.boons).map(k => BOONS[k].e + (p.boons[k] > 1 ? p.boons[k] : '')).join(' ') + DUOS.filter(d => duo(d.n)).map(d => ' ✨' + d.n).join('');
  $('btnSkill').querySelector('span').textContent = p.R.ske; $('btnSkill').querySelector('u').style.height = clamp(p.skT / p.R.skcd * 100, 0, 100) + '%';
  $('btnDodge').querySelector('u').style.height = clamp(p.dT / p.dcd * 100, 0, 100) + '%';
  $('btnBand').querySelector('em').textContent = p.band; $('btnBand').style.opacity = p.band > 0 ? 1 : 0.35;
}
const RICON = { boon: '🔥', elite: '💀', heal: '❤️', ember: '✨', stairs: '⬇️', rope: '🪢' };
function drawMini() {
  if (state !== 'run') return; const w = mini.width, h = mini.height, s = Math.min(w / MW, h / MH), ox = (w - MW * s) / 2, oy = (h - MH * s) / 2;
  mctx.clearRect(0, 0, w, h);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { if (map[y * MW + x]) continue; mctx.fillStyle = seen[y * MW + x] ? '#8a7a6a' : '#3a3230'; mctx.fillRect(ox + x * s, oy + y * s, s + 0.5, s + 0.5); }
  mctx.font = `${Math.round(s * 3)}px sans-serif`; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
  for (const r of rooms) { const c = rc(r); mctx.globalAlpha = r.cleared && !r.start && !r.end ? 0.35 : 1; mctx.fillText(RICON[r.reward] || '', ox + c.x / T * s, oy + c.y / T * s); }
  mctx.globalAlpha = 1; for (const o of inter) if (o.lost) mctx.fillText('🕯️', ox + o.x / T * s, oy + o.y / T * s);
  mctx.fillStyle = '#ffcf6b'; mctx.beginPath(); mctx.arc(ox + p.x / T * s, oy + p.y / T * s, s * 0.9, 0, 7); mctx.fill();
}
function drawOverlay() {
  octx.setTransform(dpr, 0, 0, dpr, 0, 0); octx.clearRect(0, 0, W, H);
  if (state === 'run') {
    octx.textAlign = 'center'; octx.textBaseline = 'middle';
    for (const o of inter) { const [x, y, ok] = project(o.x, 3.4, o.y); if (!ok || !seen[Math.floor(o.y / T) * MW + Math.floor(o.x / T)]) continue; octx.font = '22px sans-serif'; octx.globalAlpha = 0.85 + Math.sin(time * 3) * 0.15; octx.fillText(o.icon, x, y + Math.sin(time * 2.5) * 4); }
    octx.globalAlpha = 1;
    for (const e of enemies) { if (e.dead || !e.awake || e.hp >= e.mhp) continue; const [x, y, ok] = project(e.x, 3.2 * (e.type === 'brute' ? 1.2 : 1), e.y); if (!ok) continue; const bw = e.elite ? 44 : 30; octx.fillStyle = '#000a'; octx.fillRect(x - bw / 2, y, bw, 4); octx.fillStyle = e.elite ? '#ffc040' : '#e04030'; octx.fillRect(x - bw / 2, y, bw * clamp(e.hp / e.mhp, 0, 1), 4); }
    for (const t of texts) { const [x, y, ok] = project(t.x, 2.6, t.y); if (!ok) continue; const k = t.t / t.max; octx.globalAlpha = Math.min(1, k * 2); octx.font = `bold ${t.size}px sans-serif`; octx.lineWidth = 3; octx.strokeStyle = '#000'; const yy = y - (1 - k) * 30; octx.strokeText(t.s, x, yy); octx.fillStyle = t.c; octx.fillText(t.s, x, yy); }
    octx.globalAlpha = 1;
    if (joy.id !== null) { octx.strokeStyle = '#fff4'; octx.lineWidth = 2; octx.beginPath(); octx.arc(joy.ox, joy.oy, JOY_R, 0, 7); octx.stroke(); octx.fillStyle = '#fff5'; octx.beginPath(); octx.arc(joy.ox + joy.x * JOY_R, joy.oy + joy.y * JOY_R, 22, 0, 7); octx.fill(); }
  }
}

// ---------- 輸入 ----------
const keys = {}, joy = { id: null, ox: 0, oy: 0, x: 0, y: 0, sx: 0, sy: 0 }, JOY_R = 60;
function worldDir(sx, sy) { // 螢幕方向 → 地面方向（鏡頭轉了 45 度）
  const yaw = cam.yaw, c = Math.cos(yaw), s = Math.sin(yaw); const wx = sx * c + sy * s, wy = -sx * s + sy * c; const n = Math.hypot(wx, wy) || 1; return [wx / n * Math.min(1, Math.hypot(sx, sy)), wy / n * Math.min(1, Math.hypot(sx, sy))];
}
addEventListener('keydown', e => { audioInit(); const k = e.key.toLowerCase(); keys[k] = true; if (state !== 'run' || paused) return; if (k === ' ') { dodge(); e.preventDefault(); } if (k === 'q') skill(); if (k === 'e' && actCur) $('act').onclick(); if (k === 'r') useBand(); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
cv.addEventListener('pointerdown', e => {
  audioInit(); if (e.pointerType !== 'mouse') touchMode = true;
  if (state === 'run' && joy.id === null && e.clientX < W * 0.6) { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; }
});
addEventListener('pointermove', e => { if (e.pointerId !== joy.id) return; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const d = Math.hypot(dx, dy); if (d > JOY_R) { joy.ox += dx * (1 - JOY_R / d); joy.oy += dy * (1 - JOY_R / d); dx = e.clientX - joy.ox; dy = e.clientY - joy.oy; } const n = Math.hypot(dx, dy); if (n < 8) { joy.x = joy.y = 0; return; } const w = worldDir(dx / JOY_R, dy / JOY_R); joy.x = w[0]; joy.y = w[1]; });
const joyEnd = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; } };
addEventListener('pointerup', joyEnd); addEventListener('pointercancel', joyEnd);
const tapBtn = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audioInit(); if (state === 'run' && !paused) fn(); });
tapBtn('btnDodge', () => dodge()); tapBtn('btnSkill', () => skill()); tapBtn('btnBand', () => useBand());
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') store(); });

// ---------- 主迴圈 ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  if (slowT > 0) { slowT -= dt; dt *= 0.3; }
  shake = Math.max(0, shake - dt * 30); ambience(dt);
  if (state === 'run' && p) { if (!paused) updRun(dt); drawFx(paused ? 0 : dt);
    camUpdate(dt, p.x, p.y, Math.PI / 4, 50, 34);
    const fl = 1 + Math.sin(time * 11) * 0.06; torch.position.set(p.x * U, 4.4, p.y * U); torch.intensity = 60 * fl; torch.distance = 26; hemi.intensity = 0.45; moon.intensity = 0.6; fireLight.intensity = 0;
    moon.position.set(p.x * U - 14, 34, p.y * U + 12); moon.target.position.set(p.x * U, 0, p.y * U); drawHUD(); drawMini(); }
  else if (state === 'village') { updVillage(dt); const a = time * 0.04;
    camUpdate(dt, 12 * T + Math.sin(a) * 20, 10.5 * T + 60, Math.PI / 5 + Math.sin(a) * 0.25, 34, 24);
    torch.intensity = 0; hemi.intensity = 0.32 + save.fire / 400; moon.intensity = 0.35; moon.position.set(12 * T * U - 14, 34, 10.5 * T * U + 12); moon.target.position.set(12 * T * U, 0, 10.5 * T * U); }
  if (fxLight.userData.t > 0) { fxLight.userData.t -= dt; fxLight.intensity = Math.max(0, fxLight.userData.t / fxLight.userData.dur) * fxLight.userData.peak; } else fxLight.intensity = 0;
  if (state === 'run' || state === 'village') {
    torchSpots.sort((a, b) => ((a.x - cam.tx * U) ** 2 + (a.z - cam.ty * U) ** 2) - ((b.x - cam.tx * U) ** 2 + (b.z - cam.ty * U) ** 2));
    wallLights.forEach((l, i) => { const s = torchSpots[i]; if (s) { l.position.set(s.x, s.y, s.z + 0.5); l.intensity = 36 * (1 + Math.sin(time * 13 + s.x) * 0.1); } else l.intensity = 0; });
    torchSpots.forEach((s, i) => { const k = 1 + Math.sin(time * 17 + s.x * 3) * 0.2; tmpM.makeScale(k, k * 1.5, k).setPosition(s.x, s.y + 0.1, s.z); flames.setMatrixAt(i, tmpM); }); if (flames) flames.instanceMatrix.needsUpdate = true;
    for (const t of texts) t.t -= dt; texts = texts.filter(t => t.t > 0);
    // 粒子
    const n = Math.min(parts.length, PMAX); for (let i = 0; i < n; i++) { const q = parts[i], c = colOf(q.c), k = q.life / q.max; pPos[i * 3] = q.x * U; pPos[i * 3 + 1] = q.h; pPos[i * 3 + 2] = q.y * U; pCol[i * 4] = c.r; pCol[i * 4 + 1] = c.g; pCol[i * 4 + 2] = c.b; pCol[i * 4 + 3] = k; pSize[i] = q.size * (0.5 + k * 0.5); }
    pGeo.setDrawRange(0, n); pGeo.attributes.position.needsUpdate = pGeo.attributes.pcolor.needsUpdate = pGeo.attributes.size.needsUpdate = true;
    renderer.render(scene, camera); drawOverlay();
  }
}

// ---------- 開始 ----------
window.__v2 = { get joy() { return joy; }, get fxs() { return fxs; }, get save() { return save; }, get p() { return p; }, get state() { return state; }, get enemies() { return enemies; }, get rooms() { return rooms; }, get inter() { return inter; },
  startRun, goVillage, sendOff, updRun, die, returnHome, boonPick, hurt, kill, skill, dodge, nextLine, get paused() { return paused; }, set paused(v) { paused = v; }, newSave: () => { save = newSave(); store(); } };
(async () => {
  resize(); $('ver').textContent = `v${VERSION}`; fadeIn();
  try { await loadAssets(); } catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  save = load(); $('loadBar').classList.add('hide'); $('tBtns').classList.remove('hide');
  $('tCont').textContent = save ? `繼續（第 ${save.day} 天）` : '開始';
  if (!save) $('tNew').classList.add('hide');
  const go = () => { audioInit(); $('title').classList.add('hide'); goVillage(); };
  $('tCont').onclick = () => { if (!save) { save = newSave(); store(); } go(); };
  $('tNew').onclick = () => modal('重新開始？', '<p>村子、死去的人、名冊都會清空。</p>', [['取消', closeModal], ['重新開始', () => { closeModal(); save = newSave(); store(); go(); }, 'main']]);
  requestAnimationFrame(frame);
})();
