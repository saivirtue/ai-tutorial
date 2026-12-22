// 卡牌戰鬥草稿：3D 場景、角色、特效、音效（由第一章的引擎複製）。
import * as THREE from '../../vendor/three.bundle.js';
export { THREE };
const { GLTFLoader, cloneSkinned } = THREE;

export const $ = id => document.getElementById(id);
export const rand = (a, b) => a + Math.random() * (b - a), irand = (a, b) => Math.floor(rand(a, b + 1)), pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); };
export const T = 40, U = 0.1;
export const S = { time: 0, shake: 0, parts: [], fxs: [], texts: [], W: 0, H: 0, dpr: 1 };

// ---------- 音效 ----------
// 三條匯流：音效 / 配樂 / 環境。配樂與環境聲都是「L 秒 + 尾段」，每 L 秒重疊排下一段，所以循環沒有縫。
let actx = null, master = null, muted = false, BUS = {}, BANK = null;
try { muted = localStorage.getItem('ember-v2-mute') === '1'; } catch (e) { /* 沒差 */ }
const SMP = {}, SMPN = { hit: 3, crit: 2, bones: 3, swing: 2, coin: 2, step: 3, boom: 3, hurt: 2, card: 3, chest: 3, gate: 3, block: 2 };
const SND = '../cards/snd/', LOOPBUF = {}, VOL = { sfx: 0.9, mus: 0.42, amb: 0.5 };
const getBuf = url => fetch(url).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && new Promise((ok, no) => actx.decodeAudioData(b, ok, no)));
export function audioInit() {
  if (actx) { if (actx.state !== 'running') actx.resume().catch(() => {}); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)(); master = actx.createGain(); master.gain.value = muted ? 0 : 0.9;
    const comp = actx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; master.connect(comp); comp.connect(actx.destination);
    for (const k in VOL) { BUS[k] = actx.createGain(); BUS[k].gain.value = VOL[k]; BUS[k].connect(master); }
    for (const k in SMPN) for (let i = 0; i < SMPN[k]; i++) getBuf(`../../sfx/${k}${i}.mp3`).then(buf => { if (buf) (SMP[k] = SMP[k] || []).push(buf); }).catch(() => {});
    fetch(SND + 'bank.json').then(r => r.json()).then(j => { BANK = j;
      for (const k in j.bank) for (let i = 0; i < j.bank[k]; i++) getBuf(`${SND}${k}${i}.mp3`).then(buf => { if (buf) (SMP[k] = SMP[k] || []).push(buf); }).catch(() => {});
      setScene(want, true); }).catch(() => {});
    setInterval(pump, 700);
  } catch (e) { actx = null; }
}
let lastV = {};
export function smp(k, vol = 0.5, rate = 1, delay = 0) { if (!actx || !SMP[k]) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = pick(SMP[k]); s.playbackRate.value = rate * rand(0.95, 1.05); g.gain.value = vol; s.connect(g); g.connect(BUS.sfx); s.start(actx.currentTime + delay); }
// 人聲：同一個人 0.5 秒內不重複，避免吵
export function voice(k, vol = 0.6, p = 1) { if (!actx || Math.random() > p) return; const t = actx.currentTime; if (lastV[k[0]] && t - lastV[k[0]] < 0.5) return; lastV[k[0]] = t; smp(k, vol); }
// 配樂與環境：ch = mus / amb / amb2
const CHN = {};
function loopOn(ch, name, vol) {
  const c = CHN[ch];
  if (c && c.name === name) { c.g.gain.setTargetAtTime(vol, actx.currentTime, 0.6); return; }
  if (c) { c.g.gain.setTargetAtTime(0, actx.currentTime, 0.5); const old = c; setTimeout(() => { for (const s of old.srcs) try { s.stop(); } catch (e) { /* 已停 */ } old.g.disconnect(); }, 2600); delete CHN[ch]; }
  if (!name) return;
  const L = BANK && (BANK.music[name] || BANK.amb[name]); if (!L) return;
  const g = actx.createGain(); g.gain.value = 0; g.connect(BUS[ch === 'mus' ? 'mus' : 'amb']); g.gain.setTargetAtTime(vol, actx.currentTime + 0.1, 0.7);
  const n = { name, g, L, next: 0, srcs: [] }; CHN[ch] = n;
  (LOOPBUF[name] = LOOPBUF[name] || getBuf(SND + name + '.mp3')).then(buf => { if (CHN[ch] !== n || !buf) return; n.buf = buf; n.next = actx.currentTime + 0.05; pump(); }).catch(() => {});
}
function pump() {
  if (!actx) return; const now = actx.currentTime;
  for (const ch in CHN) { const n = CHN[ch]; if (!n.buf) continue;
    if (n.next < now) n.next = now + 0.05;
    while (n.next < now + 3) { const s = actx.createBufferSource(); s.buffer = n.buf; s.connect(n.g); s.start(n.next); n.srcs.push(s); s.onended = () => { const i = n.srcs.indexOf(s); if (i >= 0) n.srcs.splice(i, 1); }; n.next += n.L; } }
}
// 場景：title / camp / fight / gate / off（舊名 calm 等同 camp）
const SCENE = { title: [null, 0, 'amb_fire', 0.5, 'amb_night', 0.35], camp: [null, 0, 'amb_fire', 0.7, 'amb_night', 0.4], fight: [null, 0, 'amb_cave', 0.5, null, 0], gate: [null, 0, 'amb_cave', 0.45, null, 0], explore: ['m_descent', 0.5, 'amb_cave', 0.7, null, 0], quiet: [null, 0, 'amb_cave', 0.8, null, 0], off: [null, 0, null, 0, null, 0] };
let want = 'title';
export function setScene(mode, force) { mode = mode === 'calm' ? 'camp' : mode; if (mode === want && !force) return; want = mode; if (!actx || !BANK) return; const S0 = SCENE[mode] || SCENE.off;
  loopOn('mus', S0[0], S0[1]); loopOn('amb', S0[2], S0[3]); loopOn('amb2', S0[4], S0[5]); boxOn(mode === 'title' || mode === 'camp'); }
export const setDrone = setScene;
// ---------- 現做的配樂：不再是同一首循環 ----------
// 冬至的歌（五聲音階的級數）。戰鬥裡：葛倫敲鐵＝鼓，每拍換和弦；喊在拍上的時候，唱出歌的下一個音
const PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22], SONG = [4, 3, 2, 0, 1, 2, 3, 1, 4, 5, 4, 3, 2, 1, 0, 0, 2, 3, 4, 6, 5, 4, 3, 2, 1, 2, 0, 0];
const CHORDS = [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], KEYS = { hall: 220, lib: 196, forge: 164.8, ember: 185, river: 174.6, gate2: 155.6, echo: 207.7, core: 146.8 };
let fx = null, noiseB = null, songI = 0;
function fxBus() { if (fx || !actx) return fx; const d = actx.createDelay(1), fb = actx.createGain(), wet = actx.createGain(); d.delayTime.value = 0.29; fb.gain.value = 0.32; wet.gain.value = 0.28; d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(BUS.mus);
  noiseB = actx.createBuffer(1, actx.sampleRate * 0.3, actx.sampleRate); const ch = noiseB.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; return (fx = d); }
// 一個音：type＝pluck（撥弦）/ bell（鐘、音樂盒）/ bass / pad
function nt(f, t, dur, type, vol) { if (!actx || muted) return; fxBus(); const g = actx.createGain(), lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = type === 'bass' ? 500 : type === 'pad' ? 900 : 2600;
  const os = type === 'bell' ? [[f, 'sine', 1], [f * 2.76, 'sine', 0.25], [f * 5.4, 'sine', 0.08]] : type === 'pluck' ? [[f, 'triangle', 1], [f * 2, 'sine', 0.3]] : type === 'pad' ? [[f, 'sawtooth', 0.35], [f * 1.005, 'sawtooth', 0.35]] : [[f, 'sine', 1], [f * 2, 'triangle', 0.25]];
  const att = type === 'pad' ? dur * 0.4 : 0.006; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const [ff, ty, k] of os) { const o = actx.createOscillator(), og = actx.createGain(); o.type = ty; o.frequency.value = ff; og.gain.value = k; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
  lp.connect(g); g.connect(BUS.mus); g.connect(fx); }
function shk(t, vol) { if (!actx || muted || !noiseB) return; const s = actx.createBufferSource(), g = actx.createGain(), hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6000; s.buffer = noiseB; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); s.connect(hp); hp.connect(g); g.connect(BUS.mus); s.start(t); s.stop(t + 0.08); }
// 每一拍呼叫一次：P＝這一拍到下一拍的真實秒數；heat＝0～1 戰況多緊
export function musBeat(n, P, region, heat = 0.3, boss = false, hum = false) {
  if (!actx || muted) return; fxBus(); const t = actx.currentTime + 0.01, K = KEYS[region] || 196, C = CHORDS[n % 4], fast = region === 'forge' || boss;
  nt(K / 4 * 2 ** (C[0] / 12), t, P * 0.95, 'bass', 0.32);
  if (n % 4 === 0) nt(K / 2 * 2 ** (C[0] / 12), t, P * 3.6, 'pad', 0.05);
  const sub = fast ? 6 : 4, arp = [C[0], C[1], C[2], C[1] + 12, C[2], C[1]];
  for (let i = 1; i < sub; i++) if (i % 2 || heat > 0.35 || region === 'lib') nt(K * 2 ** (arp[i % arp.length] / 12), t + P * i / sub, P / sub * 1.6, region === 'lib' ? 'bell' : 'pluck', 0.05 + heat * 0.05);
  if (heat > 0.5) for (let i = 0; i < sub * 2; i++) shk(t + P * i / (sub * 2), i % 2 ? 0.05 : 0.09);
  if (hum) { const d = SONG[n % SONG.length]; nt(K * 2 ** (PENTA[d] / 12), t + 0.02, P * 0.9, 'bell', 0.05); }
}
// 在拍上喊到人：唱出冬至的歌的下一個音
export function musSing(region) { if (!actx || muted) return; const K = KEYS[region] || 196, d = SONG[songI++ % SONG.length]; nt(K * 2 * 2 ** (PENTA[d] / 12), actx.currentTime + 0.01, 1.1, 'bell', 0.13); }
// 村子、營火：一個有點壞的音樂盒，慢慢轉冬至的歌。每次來的調子、快慢都不太一樣
let box = null;
function boxOn(on) { if (!on) { box = null; return; } if (box) return; const keys = [262, 247, 294, 233, 277], K = keys[(Math.random() * keys.length) | 0];
  box = { K, step: 0.62 + Math.random() * 0.14, i: 0, next: 0, rest: 0 }; }
setInterval(() => { if (!box || !actx || muted) return; const now = actx.currentTime; if (box.next < now) box.next = now + 0.1;
  while (box.next < now + 0.8) { const b = box, i = b.i++, d = SONG[i % SONG.length], t = b.next;
    if (i % SONG.length === 0 && i) { b.next += b.step * 6; continue; } // 一輪轉完，停一下
    if (Math.random() > 0.06) nt(b.K * 2 ** (PENTA[d] / 12), t, 1.6, 'bell', 0.07); // 偶爾少一個音（舊了）
    if (i % 4 === 0) { const C = CHORDS[(i >> 2) % 4]; nt(b.K / 2 * 2 ** (C[0] / 12), t, b.step * 4.2, 'pad', 0.035); nt(b.K / 4 * 2 ** (C[0] / 12), t, b.step * 3, 'bass', 0.12); }
    b.next += b.step * (i % 8 === 7 ? 2 : 1); } }, 200);
// 回憶、重大時刻：配樂壓低一下
export function duck(sec = 3, to = 0.25) { if (!actx) return; const g = BUS.mus.gain, t = actx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(VOL.mus * to, t, 0.15); g.setTargetAtTime(VOL.mus, t + sec, 0.8); }
export function tone(f, dur, type = 'sine', vol = 0.05, slide = 0) {
  if (!actx) return; const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, f + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(BUS.sfx); o.start(t); o.stop(t + dur + 0.05);
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.9; try { localStorage.setItem('ember-v2-mute', muted ? '1' : '0'); } catch (e) { /* 沒差 */ } return muted; }
export const isMuted = () => muted;

// ---------- 3D ----------
const cv = $('cv');
export const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const BG = 0x040308;
export const scene = new THREE.Scene(); scene.background = new THREE.Color(BG); scene.fog = new THREE.Fog(BG, 30, 80);
export const camera = new THREE.PerspectiveCamera(40, 1, 1, 220); scene.add(camera);
export const hemi = new THREE.HemisphereLight(0x8890b8, 0x1a1410, 0.55); scene.add(hemi);
export const moon = new THREE.DirectionalLight(0xa8b8ff, 0.7); scene.add(moon, moon.target);
moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.04;
Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
export const torch = new THREE.PointLight(0xffb070, 55, 30, 1.6); scene.add(torch);
const wallLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff9a4a, 0, 18, 1.6); scene.add(l); return l; });
const fxLight = new THREE.PointLight(0xff8030, 0, 18, 1.8); scene.add(fxLight); fxLight.userData.t = 0;

export const A = {}, CLIPS = { hero: {}, skel: {} };
const ASSETS = ['knight', 'h_rogue', 'h_mage', 'h_barb', 'npc', 'skel_minion', 'skel_rogue', 'skel_warrior', 'skel_mage', 'm_orc', 'm_bluedemon', 'w_crossbow', 'w_axe', 'w_shield_large_a', 'w_staff', 'h_crossbow', 'h_staff', 'h_axe_1handed', 'h_dagger', 'h_shield_round',
  'wall', 'wall_cracked', 'floor_tile_large', 'floor_tile_large_rocks', 'floor_dirt_large', 'floor_dirt_large_rocky', 'floor_tile_big_grate_open', 'torch_mounted', 'pillar', 'column', 'rubble_half', 'barrel_large', 'barrel_small_stack', 'box_large', 'crates_stacked', 'keg',
  'banner_patternA_red', 'banner_patternB_blue', 'banner_shield_green', 'candle_triple', 'shelf_small_candles', 'table_medium', 'stool', 'chest'];
export async function loadAssets(onP) {
  const loader = new GLTFLoader(); let n = 0;
  await Promise.all(ASSETS.map(k => loader.loadAsync(`../../assets/${k}.glb`).then(g => {
    A[k] = g; n++; if (onP) onP(n / ASSETS.length);
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.metalness = Math.min(o.material.metalness, 0.3); } });
    g.scene.updateMatrixWorld(true);
  })));
  for (const c of A.knight.animations) CLIPS.hero[c.name] = c;
  for (const c of A.skel_warrior.animations) CLIPS.skel[c.name] = c;
  for (const k of ['m_orc', 'm_bluedemon']) { CLIPS[k] = {}; for (const c of A[k].animations) CLIPS[k][c.name] = c; }
}
export class Char {
  constructor(model, clips, tint) {
    this.root = cloneSkinned(A[model].scene); this.clips = clips; this.acts = {}; this.cur = null; this.curA = null; this.lock = 0; this.mats = [];
    this.mixer = new THREE.AnimationMixer(this.root); const cache = new Map();
    this.root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; if (!cache.has(o.material)) { const m = o.material.clone(); if (tint) m.color.multiply(new THREE.Color(tint)); cache.set(o.material, m); this.mats.push(m); } o.material = cache.get(o.material); });
    ents.add(this.root);
  }
  hold(bone, model, s = 1) { const b = this.root.getObjectByName(bone); if (!b) return; const w = A[model].scene.clone(); w.scale.setScalar(s); b.add(w); }
  play(name, loop = true, ts = 1, fade = 0.14) {
    const clip = this.clips[name]; if (!clip) return;
    if (loop && this.cur === name) { this.curA.timeScale = ts; return; }
    const a = this.acts[name] || (this.acts[name] = this.mixer.clipAction(clip));
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = ts; a.fadeIn(fade).play();
    if (this.curA && this.curA !== a) this.curA.fadeOut(fade); this.curA = a; this.cur = name;
  }
  once(name, ts = 1, lock, force) { const clip = this.clips[name]; if (!clip || (this.final && !force)) return; /* 倒下之後不再被別的動作叫起來 */ this.play(name, false, ts, 0.07); this.cur = null; this.lock = lock === undefined ? clip.duration / ts : lock; }
  has(name) { return !!this.clips[name]; }
  emissive(hex, k) { for (const m of this.mats) { m.emissive.setHex(hex); m.emissiveIntensity = k; } }
  place(x, y, face) { this.root.position.set(x * U, 0, y * U); if (face !== undefined) this.root.rotation.y = Math.PI / 2 - face; }
  dispose() { this.mixer.stopAllAction(); for (const m of this.mats) m.dispose(); this.root.removeFromParent(); }
}
export const ents = new THREE.Group(); scene.add(ents);
let lvl = new THREE.Group(); scene.add(lvl);
let torchSpots = [], flames = null;
export const kitClone = (k, s = 1) => { const o = A[k].scene.clone(); o.scale.setScalar(s); return o; };
const WHITE = new THREE.Color(0xffffff), YAXIS = new THREE.Vector3(0, 1, 0), tmpM = new THREE.Matrix4(), v3 = new THREE.Vector3();
const mat4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(YAXIS, ry), new THREE.Vector3(sx, sy, sz));
const hash = (x, y) => { let n = x * 374761393 + y * 668265263; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };
function inst(name, list) {
  if (!list.length) return; let src; A[name].scene.traverse(o => { if (o.isMesh && !src) src = o; });
  const im = new THREE.InstancedMesh(src.geometry, src.material, list.length);
  list.forEach((it, i) => { tmpM.multiplyMatrices(it.m, src.matrixWorld); im.setMatrixAt(i, tmpM); im.setColorAt(i, it.c || WHITE); });
  im.castShadow = im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); lvl.add(im);
}

// ---------- 場地：一間方形的石室 ----------
export const M = { MW: 12, MH: 10, map: null, blk: [] };
export const solid = (tx, ty) => tx < 0 || ty < 0 || tx >= M.MW || ty >= M.MH || M.map[ty * M.MW + tx] === 1;
export function circleHits(x, y, r) {
  const x0 = Math.floor((x - r) / T), x1 = Math.floor((x + r) / T), y0 = Math.floor((y - r) / T), y1 = Math.floor((y + r) / T);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { if (!solid(tx, ty)) continue; const cx = clamp(x, tx * T, tx * T + T), cy = clamp(y, ty * T, ty * T + T); if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true; }
  for (const b of M.blk) if ((x - b.x) ** 2 + (y - b.y) ** 2 < (r + b.r) ** 2) return true;
  return false;
}
export function moveEnt(e, dx, dy) { let hit = false; if (!circleHits(e.x + dx, e.y, e.r)) e.x += dx; else hit = true; if (!circleHits(e.x, e.y + dy, e.r)) e.y += dy; else hit = true; return hit; }
// 三個區域長得不一樣：地板、牆上的東西、光的顏色
export const THEMES = {
  ash: { floor: ['floor_tile_large', 'floor_tile_large_rocks'], deco: ['banner_patternA_red', 'banner_patternB_blue'], tint: 0xffffff, cap: 0x5a5260, hemi: [0x8890b8, 0x1a1410, 0.55], moon: [0xa8b8ff, 0.7], torch: 0xffb070, wall: 0xff9a4a, bg: 0x040308 },
  lib: { floor: ['floor_dirt_large', 'floor_dirt_large_rocky'], deco: ['banner_shield_green', 'banner_patternB_blue'], tint: 0xc8d0e0, cap: 0x4a5266, hemi: [0x6a88c8, 0x10141c, 0.6], moon: [0x90b0ff, 0.85], torch: 0xd8c890, wall: 0x9ab8ff, bg: 0x03060c },
  forge: { floor: ['floor_tile_large', 'floor_tile_large_rocks'], deco: ['banner_patternA_red', 'banner_patternA_red'], tint: 0xffc8a8, cap: 0x5a3a34, hemi: [0xb8705a, 0x200a06, 0.5], moon: [0xff9a70, 0.6], torch: 0xff7a40, wall: 0xff5a2a, bg: 0x0a0302 },
  // 火裡、回聲
  ember: { floor: ['floor_dirt_large', 'floor_dirt_large_rocky'], deco: ['banner_patternA_red', 'banner_shield_green'], tint: 0xffb898, cap: 0x5a3028, hemi: [0xc8784a, 0x200806, 0.5], moon: [0xffa070, 0.65], torch: 0xff8a40, wall: 0xff6a30, bg: 0x0c0302 },
  river: { floor: ['floor_tile_large', 'floor_dirt_large_rocky'], deco: ['banner_patternB_blue', 'banner_patternB_blue'], tint: 0xd8b8b0, cap: 0x4a3040, hemi: [0x9a6a8a, 0x140608, 0.55], moon: [0xffb090, 0.7], torch: 0xffa060, wall: 0xff8a5a, bg: 0x080306 },
  frost: { floor: ['floor_tile_large', 'floor_tile_large_rocks'], deco: ['banner_patternB_blue', 'banner_patternB_blue'], tint: 0xd0e8ff, cap: 0x5a6a80, hemi: [0x9ac8ff, 0x0a1420, 0.7], moon: [0xd0ecff, 1.0], torch: 0xa8d8ff, wall: 0xa8d8ff, bg: 0x02060c },
  echo: { floor: ['floor_tile_large', 'floor_tile_large_rocks'], deco: ['banner_patternA_red', 'banner_patternB_blue'], tint: 0xe0d0c8, cap: 0x4a4048, hemi: [0x9a8aa8, 0x181010, 0.55], moon: [0xffc8a0, 0.6], torch: 0xffa060, wall: 0xffb070, bg: 0x060404 },
  core: { floor: ['floor_tile_large', 'floor_tile_large_rocks'], deco: ['banner_patternA_red', 'banner_patternA_red'], tint: 0xffa888, cap: 0x3a1a14, hemi: [0xff6a3a, 0x200402, 0.55], moon: [0xff7a40, 0.8], torch: 0xff5a20, wall: 0xff3a10, bg: 0x100200 },
};
let TH = THEMES.ash;
export function setTheme(k) { TH = THEMES[k] || THEMES.ash; hemi.color.setHex(TH.hemi[0]); hemi.groundColor.setHex(TH.hemi[1]); hemi.intensity = TH.hemi[2]; moon.color.setHex(TH.moon[0]); moon.intensity = TH.moon[1];
  torch.color.setHex(TH.torch); for (const l of wallLights) l.color.setHex(TH.wall); scene.background.setHex(TH.bg); scene.fog.color.setHex(TH.bg); }
export function buildArena(w, h, tint = TH.tint) { // 內部 w×h 格，外圍一圈牆
  for (const o of [...ents.children]) o.removeFromParent();
  scene.remove(lvl); lvl.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.isMesh && o.userData.own) { o.geometry.dispose(); o.material.dispose(); } });
  lvl = new THREE.Group(); scene.add(lvl); torchSpots = []; M.blk = [];
  M.MW = w + 2; M.MH = h + 2; M.map = new Uint8Array(M.MW * M.MH).fill(1);
  for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) M.map[y * M.MW + x] = 0;
  const MW = M.MW, MH = M.MH, tc = new THREE.Color(tint);
  const L = { wall: [], wall_cracked: [], torch_mounted: [] }; for (const k of [...TH.floor, ...TH.deco]) L[k] = [];
  const LOW = 1.5, HI = 4, capPos = [], capNrm = [], capCol = []; let qc = [1, 1, 1];
  const quad = (a, b, c, d, n) => { const k = n[1] ? 1 : n[2] > 0 ? 0.62 : 0.78; for (const v of [a, b, c, a, c, d]) { capPos.push(v[0], v[1], v[2]); capNrm.push(n[0], n[1], n[2]); capCol.push(qc[0] * k, qc[1] * k, qc[2] * k); } };
  for (let y = -2; y < MH + 2; y++) for (let x = -2; x < MW + 2; x++) {
    const hh = hash(x + 5, y + 5), X = x * 4, Z = y * 4;
    if (x >= 0 && y >= 0 && x < MW && y < MH && M.map[y * MW + x] === 0) {
      L[hh > 0.85 ? TH.floor[1] : TH.floor[0]].push({ m: mat4(X + 2, 0, Z + 2, Math.floor(hh * 4) * Math.PI / 2), c: tc.clone().multiplyScalar(0.8 + hh * 0.3) });
      if (solid(x, y - 1)) L[hash(x, y) > 0.85 ? 'wall_cracked' : 'wall'].push({ m: mat4(X + 2, 0, Z) });
      if (solid(x, y + 1)) L.wall.push({ m: mat4(X + 2, 0, Z + 4, 0, 1, LOW / HI, 1) });
      if (solid(x - 1, y)) L.wall.push({ m: mat4(X, 0, Z + 2, Math.PI / 2) });
      if (solid(x + 1, y)) L.wall.push({ m: mat4(X + 4, 0, Z + 2, Math.PI / 2, 1, LOW / HI, 1) });
    } else {
      const back = !solid(x, y + 1) || !solid(x + 1, y) || !solid(x + 1, y + 1), front = !solid(x, y - 1) || !solid(x - 1, y);
      if (!back && !front) continue;
      const h2 = (back && !front ? HI : LOW) - 0.02, x0 = X, x1 = X + 4, z0 = Z, z1 = Z + 4; { const v = 0.7 + hh * 0.5; qc = [v, v * 0.97, v * 0.94]; }
      quad([x0, h2, z1], [x1, h2, z1], [x1, h2, z0], [x0, h2, z0], [0, 1, 0]); quad([x0, 0, z1], [x1, 0, z1], [x1, h2, z1], [x0, h2, z1], [0, 0, 1]);
      quad([x1, 0, z0], [x0, 0, z0], [x0, h2, z0], [x1, h2, z0], [0, 0, -1]); quad([x0, 0, z0], [x0, 0, z1], [x0, h2, z1], [x0, h2, z0], [-1, 0, 0]); quad([x1, 0, z1], [x1, 0, z0], [x1, h2, z0], [x1, h2, z1], [1, 0, 0]);
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(capNrm, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(capCol, 3));
  const cap = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ color: TH.cap, vertexColors: true })); cap.userData.own = true; cap.receiveShadow = cap.castShadow = true; lvl.add(cap);
  for (let x = 1; x <= w; x++) { const X = x * 4 + 2, Z = 4 + 0.5; if (x % 3 === 1) { L.torch_mounted.push({ m: mat4(X, 2.3, Z) }); torchSpots.push({ x: X, y: 3.1, z: Z + 0.45 }); } else if (x % 3 === 2) L[x % 2 ? TH.deco[0] : TH.deco[1]].push({ m: mat4(X, 0.2, 4) }); }
  for (const n in L) inst(n, L[n]);
  flames = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc080 }), Math.max(1, torchSpots.length));
  flames.frustumCulled = false; flames.userData.own = true; flames.count = torchSpots.length; lvl.add(flames);
  if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; }
}
export function addProp(k, x, y, s = 1, rot = 0, r = 0) { const o = kitClone(k, s); o.position.set(x * U, 0, y * U); o.rotation.y = rot; lvl.add(o); if (r) M.blk.push({ x, y, r }); return o; }
export function ownMesh(geo, mat, x, y, h, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x * U, h, y * U); m.userData.own = true; (parent || lvl).add(m); return m; }
export const levelGroup = () => lvl;

// ---------- 粒子 ----------
const PMAX = 700, pGeo = new THREE.BufferGeometry(), pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 4), pSize = new Float32Array(PMAX);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('pcolor', new THREE.BufferAttribute(pCol, 4)); pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
const pMat = new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { scale: { value: 1 } },
  vertexShader: 'attribute float size; attribute vec4 pcolor; varying vec4 vC; uniform float scale; void main(){ vC=pcolor; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=min(size*scale/(-mv.z),90.); gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.05,d)*vC.a; gl_FragColor=vec4(vC.rgb*a,a); }' });
const pPoints = new THREE.Points(pGeo, pMat); pPoints.frustumCulled = false; scene.add(pPoints);
const colCache = {}, colOf = c => colCache[c] || (colCache[c] = new THREE.Color(c));
export const mkPart = (x, y, h, vx, vy, vh, c, life, size, g = 0) => ({ x, y, h, vx, vy, vh, c, life, max: life, size, g });
export function burst(x, y, c, n, spd, life = 0.5, h = 1.2, up = 3) { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), v = rand(spd * 0.3, spd); S.parts.push(mkPart(x, y, h, Math.cos(a) * v, Math.sin(a) * v, rand(-1, up), c, rand(life * 0.5, life), rand(2, 5), 6)); } }
export function flash(x, y, col, dur = 0.25, peak = 140) { fxLight.color.setHex(col); fxLight.position.set(x * U, 2, y * U); fxLight.userData.t = dur; fxLight.userData.dur = dur; fxLight.userData.peak = peak; }
export function floatT(x, y, s, c, size = 13) { S.texts.push({ x, y, s: String(s), c, size, t: 0.9, max: 0.9 }); }

// ---------- 地上的預警與揮砍 ----------
const discGeo = (() => { const g = new THREE.CircleGeometry(1, 40); g.rotateX(-Math.PI / 2); return g; })();
const ringGeo = (() => { const g = new THREE.RingGeometry(0.92, 1, 48); g.rotateX(-Math.PI / 2); return g; })();
const arcGeo = th => { const g = new THREE.CircleGeometry(1, 24, -th / 2, th); g.rotateX(-Math.PI / 2); return g; };
const ARC = { 90: arcGeo(Math.PI / 2), 120: arcGeo(Math.PI * 0.67), 200: arcGeo(Math.PI * 1.1) };
const lineGeo = (() => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); g.translate(0.5, 0, 0); return g; })();
export const tileGeo = (() => { const g = new THREE.PlaneGeometry(3.7, 3.7); g.rotateX(-Math.PI / 2); return g; })();
const pool = [];
export function fxMesh(geo, col, op) {
  let m = pool.find(o => !o.visible && o.geometry === geo);
  if (!m) { m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; scene.add(m); pool.push(m); }
  m.material.color.setHex(col); m.material.opacity = op; m.visible = true; m.scale.set(1, 1, 1); m.rotation.set(0, 0, 0); return m;
}
export function hideFx() { for (const m of pool) m.visible = false; S.fxs.length = 0; }
export function teleFx(o) { const g1 = o.kind === 'disc' ? ringGeo : o.kind === 'arc' ? ARC[o.deg || 90] : lineGeo, g2 = o.kind === 'disc' ? discGeo : g1; o.m1 = fxMesh(g1, o.col || 0xff3020, 0.75); o.m2 = fxMesh(g2, o.col || 0xff3020, 0.25); S.fxs.push(o); return o; }
export function dropFx(o) { if (o.m1) o.m1.visible = false; if (o.m2) o.m2.visible = false; o.dead = true; }
export function slashFx(x, y, a, r, deg, col = 0xfff0d0) { return teleFx({ kind: 'arc', x, y, a, r, deg, t: 0.16, max: 0.16, col, slash: true }); }
export function ringFx(x, y, r, col = 0xffa040, t = 0.35) { return teleFx({ kind: 'disc', x, y, r, t, max: t, col, boom: true }); }
function drawFx(dt) {
  for (const o of S.fxs) {
    if (o.dead) continue; if (!o.hold) { o.t -= dt; if (o.t <= 0) { dropFx(o); continue; } }
    const k = o.hold ? 0.5 + Math.sin(S.time * 5) * 0.15 : 1 - o.t / o.max, X = o.x * U, Z = o.y * U;
    if (o.slash) { o.m1.position.set(X, 0.9, Z); o.m1.rotation.y = -o.a; o.m1.scale.setScalar(o.r * U); o.m1.material.opacity = 0.9 * (1 - k); o.m2.visible = false; continue; }
    if (o.boom) { const s = o.r * U * (0.4 + k * 0.7); o.m1.position.set(X, 0.12, Z); o.m1.scale.setScalar(s); o.m1.material.opacity = 0.9 * (1 - k); o.m2.position.set(X, 0.1, Z); o.m2.scale.setScalar(s); o.m2.material.opacity = 0.35 * (1 - k); continue; }
    const pulse = 0.55 + Math.sin(S.time * 30) * 0.2 * k;
    if (o.kind === 'disc') { o.m1.position.set(X, 0.1, Z); o.m1.scale.setScalar(o.r * U); o.m1.material.opacity = pulse; o.m2.position.set(X, 0.09, Z); o.m2.scale.setScalar(o.r * U * k); o.m2.material.opacity = 0.35; }
    else if (o.kind === 'arc') { for (const m of [o.m1, o.m2]) { m.position.set(X, 0.1, Z); m.rotation.y = -o.a; } o.m1.scale.setScalar(o.r * U); o.m1.material.opacity = 0.18 + 0.12 * k; o.m2.scale.setScalar(o.r * U * k); o.m2.material.opacity = 0.45; }
    else { for (const m of [o.m1, o.m2]) { m.position.set(X, 0.1, Z); m.rotation.y = -o.a; } o.m1.scale.set(o.len * U, 1, o.w * U * 0.35); o.m1.material.opacity = pulse; o.m2.scale.set(o.len * U * k, 1, o.w * U); o.m2.material.opacity = 0.3; }
  }
  for (let i = S.fxs.length - 1; i >= 0; i--) if (S.fxs[i].dead) S.fxs.splice(i, 1);
}
const ballGeo = new THREE.SphereGeometry(1, 10, 8), balls = [];
export function ball(col, s) { let m = balls.find(o => !o.visible); if (!m) { m = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: col })); m.frustumCulled = false; scene.add(m); balls.push(m); } m.material.color.setHex(col); m.scale.setScalar(s); m.visible = true; return m; }
export function hideBalls() { for (const m of balls) m.visible = false; }

// ---------- 鏡頭 ----------
export const cam = { yaw: Math.PI / 4, pitch: 50, dist: 30, tx: 0, ty: 0, ready: false };
export function camUpdate(dt, tx, ty, yaw, pitch, d0, fitW) {
  const kk = cam.ready ? 1 - Math.pow(0.003, dt) : 1;
  cam.yaw += (yaw - cam.yaw) * kk; cam.pitch += (pitch - cam.pitch) * kk;
  let D = d0; const halfW = Math.tan(camera.fov * Math.PI / 360) * camera.aspect; if (fitW) D = Math.max(D, fitW / halfW);
  cam.dist += (D - cam.dist) * kk; const kt = cam.ready ? 1 - Math.pow(0.0008, dt) : 1; cam.tx += (tx - cam.tx) * kt; cam.ty += (ty - cam.ty) * kt; cam.ready = true;
  const pr = cam.pitch * Math.PI / 180;
  camera.position.set(cam.tx * U + Math.sin(cam.yaw) * Math.cos(pr) * cam.dist, Math.sin(pr) * cam.dist + 1.2, cam.ty * U + Math.cos(cam.yaw) * Math.cos(pr) * cam.dist);
  if (S.shake > 0) { camera.position.x += rand(-1, 1) * S.shake * 0.03; camera.position.y += rand(-1, 1) * S.shake * 0.03; }
  camera.lookAt(cam.tx * U, 1.2, cam.ty * U); scene.fog.near = cam.dist + 6; scene.fog.far = cam.dist + 50;
}
export function project(x, h, y) { v3.set(x * U, h, y * U).project(camera); return [(v3.x * 0.5 + 0.5) * S.W, (-v3.y * 0.5 + 0.5) * S.H, v3.z < 1]; }
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
export function screenToGround(sx, sy) { ndc.set(sx / S.W * 2 - 1, -(sy / S.H) * 2 + 1); ray.setFromCamera(ndc, camera); const hit = new THREE.Vector3(); if (!ray.ray.intersectPlane(ground, hit)) return null; return { x: hit.x / U, y: hit.z / U }; }
export function worldDir(sx, sy) { const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), wx = sx * c + sy * s, wy = -sx * s + sy * c, n = Math.hypot(wx, wy) || 1, m = Math.min(1, Math.hypot(sx, sy)); return [wx / n * m, wy / n * m]; }
const ov = $('ov'), octx = ov.getContext('2d');
export function resize() {
  S.W = innerWidth; S.H = innerHeight; S.dpr = Math.min(window.devicePixelRatio || 1, 2);
  ov.width = S.W * S.dpr; ov.height = S.H * S.dpr; camera.aspect = S.W / S.H; camera.fov = S.W < S.H ? 52 : 38; camera.updateProjectionMatrix();
  renderer.setPixelRatio(S.dpr); renderer.setSize(S.W, S.H, false); pMat.uniforms.scale.value = S.H * S.dpr / (2 * Math.tan(camera.fov * Math.PI / 360)) * 0.1;
}
addEventListener('resize', resize);

// 每一幀：燈、粒子、特效、文字，最後畫出來。extra(octx) 讓各草圖畫自己的 2D 介面
export function render(dt, focus, extra) {
  S.time += dt; S.shake = Math.max(0, S.shake - dt * 30);
  const fl = 1 + Math.sin(S.time * 11) * 0.06; torch.position.set(focus.x * U, 4.6, focus.y * U); torch.intensity = 55 * fl;
  moon.position.set(focus.x * U - 14, 34, focus.y * U + 12); moon.target.position.set(focus.x * U, 0, focus.y * U);
  torchSpots.sort((a, b) => ((a.x - cam.tx * U) ** 2 + (a.z - cam.ty * U) ** 2) - ((b.x - cam.tx * U) ** 2 + (b.z - cam.ty * U) ** 2));
  wallLights.forEach((l, i) => { const s = torchSpots[i]; if (s) { l.position.set(s.x, s.y, s.z + 0.5); l.intensity = 34 * (1 + Math.sin(S.time * 13 + s.x) * 0.1); } else l.intensity = 0; });
  torchSpots.forEach((s, i) => { const k = 1 + Math.sin(S.time * 17 + s.x * 3) * 0.2; tmpM.makeScale(k, k * 1.5, k).setPosition(s.x, s.y + 0.1, s.z); flames.setMatrixAt(i, tmpM); }); if (flames) flames.instanceMatrix.needsUpdate = true;
  if (fxLight.userData.t > 0) { fxLight.userData.t -= dt; fxLight.intensity = Math.max(0, fxLight.userData.t / fxLight.userData.dur) * fxLight.userData.peak; } else fxLight.intensity = 0;
  drawFx(dt);
  for (const q of S.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.h += q.vh * dt * U * 10; q.vh -= q.g * dt; q.vx *= 0.94; q.vy *= 0.94; }
  for (let i = S.parts.length - 1; i >= 0; i--) if (S.parts[i].life <= 0) S.parts.splice(i, 1);
  const n = Math.min(S.parts.length, PMAX); for (let i = 0; i < n; i++) { const q = S.parts[i], c = colOf(q.c), k = q.life / q.max; pPos[i * 3] = q.x * U; pPos[i * 3 + 1] = q.h; pPos[i * 3 + 2] = q.y * U; pCol[i * 4] = c.r; pCol[i * 4 + 1] = c.g; pCol[i * 4 + 2] = c.b; pCol[i * 4 + 3] = k; pSize[i] = q.size * (0.5 + k * 0.5); }
  pGeo.setDrawRange(0, n); pGeo.attributes.position.needsUpdate = pGeo.attributes.pcolor.needsUpdate = pGeo.attributes.size.needsUpdate = true;
  renderer.render(scene, camera);
  octx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); octx.clearRect(0, 0, S.W, S.H); octx.textAlign = 'center'; octx.textBaseline = 'middle';
  if (extra) extra(octx);
  for (const t of S.texts) { t.t -= dt; const [x, y, ok] = project(t.x, 2.6, t.y); if (!ok) continue; const k = t.t / t.max; octx.globalAlpha = clamp(k * 2, 0, 1); octx.font = `bold ${t.size}px sans-serif`; octx.lineWidth = 3; octx.strokeStyle = '#000'; const yy = y - (1 - k) * 30; octx.strokeText(t.s, x, yy); octx.fillStyle = t.c; octx.fillText(t.s, x, yy); }
  octx.globalAlpha = 1; for (let i = S.texts.length - 1; i >= 0; i--) if (S.texts[i].t <= 0) S.texts.splice(i, 1);
}

// ---------- 對話、選項、橫幅、視窗 ----------
let dlgQ = [], dlgDone = null;
export const ui = { busy: false };
export function say(lines) { return new Promise(res => { dlgQ.push(...lines); dlgDone = res; ui.busy = true; $('dlg').classList.remove('hide'); $('dlgOpts').innerHTML = ''; nextLine(); }); }
function nextLine() {
  const l = dlgQ.shift();
  if (!l) { $('dlg').classList.add('hide'); ui.busy = false; const f = dlgDone; dlgDone = null; if (f) f(); return; }
  $('dlgWho').textContent = l[0] || ''; $('dlgTxt').textContent = l[1]; $('dlgTxt').className = l[0] ? '' : 'nar'; $('dlgNext').style.display = '';
  if (l[0]) tone(rand(300, 420), 0.05, 'triangle', 0.02);
}
$('dlg').addEventListener('click', e => { if (e.target.closest('#dlgOpts')) return; if ($('dlgOpts').childElementCount) return; e.preventDefault(); audioInit(); nextLine(); });
export function choose(who, prompt, opts) { // 回傳選了第幾個
  return new Promise(res => {
    ui.busy = true; $('dlg').classList.remove('hide'); $('dlgWho').textContent = who || ''; $('dlgTxt').textContent = prompt; $('dlgTxt').className = who ? '' : 'nar'; $('dlgNext').style.display = 'none';
    const box = $('dlgOpts'); box.innerHTML = '';
    opts.forEach((o, i) => { const b = document.createElement('button'); b.className = 'opt'; b.textContent = o; b.onclick = e => { e.stopPropagation(); box.innerHTML = ''; smp('card', 0.3); $('dlg').classList.add('hide'); ui.busy = false; res(i); }; box.appendChild(b); });
  });
}
let banT = null;
export function banner(a, b = '') { const el = $('banner'); el.querySelector('b').textContent = a; el.querySelector('span').textContent = b; el.style.opacity = 1; clearTimeout(banT); banT = setTimeout(() => el.style.opacity = 0, 2400); }
export function modal(title, body, btns) {
  $('mTitle').textContent = title; $('mBody').innerHTML = body; const bb = $('mBtns'); bb.innerHTML = '';
  for (const [t, fn, cls] of btns) { const b = document.createElement('button'); b.className = 'btn' + (cls ? ' ' + cls : ''); b.textContent = t; b.onclick = () => { smp('card', 0.3); $('modal').classList.add('hide'); if (fn) fn(); }; bb.appendChild(b); }
  $('modal').classList.remove('hide');
}
export const wait = ms => new Promise(r => setTimeout(r, ms));
export function fade(on) { $('fade').style.opacity = on ? 1 : 0; return wait(700); }
window.__aud = () => ({ st: actx && actx.state, smp: Object.keys(SMP).length, ch: Object.fromEntries(Object.entries(CHN).map(([k, n]) => [k, n.name + (n.buf ? '*' : '') + ' srcs' + n.srcs.length])) });
