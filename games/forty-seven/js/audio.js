// 聲音：音效、環境聲、冬至的歌（現場排出來的，認出越多人，歌越完整）
let ctx = null, master = null, muted = false, B = {};
try { muted = localStorage.getItem('forty-seven-mute') === '1'; } catch (e) { /* 沒差 */ }
const FILES = { anvil: 1, page: 1, door: 2, bell: 1, belld: 1, whisper: 1, cloth: 4, step: 5, click: 1, open: 1, no: 1, good: 1, thud: 3, heavy: 2, bone: 3, whoosh: 3, spell: 2, power: 1, chop: 1, flip: 2, doom: 1 }, S = {};
const pick = a => a[Math.floor(Math.random() * a.length)], R = (a, b) => a + Math.random() * (b - a);
const load = u => fetch(u).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)));
let noise = null, echo = null;
export function audioInit() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 4; master.connect(c); c.connect(ctx.destination);
    for (const [k, v] of [['sfx', 0.8], ['mus', 0.55], ['amb', 0.5]]) { B[k] = ctx.createGain(); B[k].gain.value = v; B[k].connect(master); }
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const dl = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(); dl.delayTime.value = 0.31; fb.gain.value = 0.34; wet.gain.value = 0.3; dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master); echo = dl;
    for (const k in FILES) for (let i = 0; i < FILES[k]; i++) load(`snd/${k}${i}.mp3`).then(b => (S[k] = S[k] || []).push(b)).catch(() => {});
    for (const k of ['amb_fire', 'amb_night', 'amb_cave']) load(`snd/${k}.mp3`).then(b => { S[k] = [b]; if (wantAmb) ambience(wantAmb, true); }).catch(() => {});
  } catch (e) { ctx = null; }
}
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.9; try { localStorage.setItem('forty-seven-mute', muted ? '1' : '0'); } catch (e) { /* 沒差 */ } return muted; }
function smp(k, vol, rate = 1, delay = 0) { if (!ctx || !S[k]) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = pick(S[k]); s.playbackRate.value = rate * R(0.96, 1.04); g.gain.value = vol; s.connect(g); g.connect(B.sfx); s.start(ctx.currentTime + delay); }
function hiss(dur, f, vol, type = 'bandpass', delay = 0) { if (!ctx) return; const t = ctx.currentTime + delay, s = ctx.createBufferSource(), g = ctx.createGain(), q = ctx.createBiquadFilter(); s.buffer = noise; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(q); q.connect(g); g.connect(B.sfx); s.start(t, Math.random() * 0.3, dur); }
// 一個音
function nt(f, t, dur, type, vol, bus = 'mus') {
  if (!ctx) return; const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = type === 'bass' ? 480 : type === 'pad' ? 850 : type === 'voice' ? 1500 : 2800;
  const os = type === 'bell' ? [[1, 'sine', 1], [2.76, 'sine', 0.22], [5.4, 'sine', 0.06]] : type === 'pluck' ? [[1, 'triangle', 1], [2, 'sine', 0.3]] : type === 'pad' ? [[1, 'sawtooth', 0.35], [1.005, 'sawtooth', 0.35]] : type === 'voice' ? [[1, 'sawtooth', 0.6], [1.01, 'triangle', 0.6]] : [[1, 'sine', 1], [2, 'triangle', 0.25]];
  const at = type === 'pad' ? dur * 0.4 : type === 'voice' ? 0.07 : 0.006; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const [k, ty, v] of os) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = ty; o.frequency.value = f * k; if (type === 'voice') { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.6; lg.gain.value = f * 0.025; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur); } og.gain.value = v; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
  lp.connect(g); g.connect(B[bus]); if (type !== 'bass') g.connect(echo);
}
// 冬至的歌：[第幾個音, 幾拍]
const SC = [0, 2, 4, 7, 9, 12, 14, 16], hz = (d, k = 220) => k * 2 ** (SC[d] / 12);
export const SONG = [[2, 1], [3, 1], [4, 2], [3, 1], [2, 1], [1, 2], [0, 1], [1, 1], [2, 1], [3, 1], [2, 4], [2, 1], [3, 1], [4, 2], [5, 1], [4, 1], [3, 2], [2, 1], [1, 1], [0, 1], [1, 1], [0, 4], [4, 1], [4, 1], [5, 2], [4, 1], [3, 1], [4, 2], [3, 1], [2, 1], [1, 1], [2, 1], [3, 4], [2, 1], [3, 1], [4, 2], [3, 1], [2, 1], [1, 2], [2, 1], [1, 1], [0, 2], [0, 4]];
const CH = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]];
let knockI = 0;
export function sfx(k, vol = 0.6, rate = 1) {
  if (!ctx) return; const t = ctx.currentTime;
  if (k === 'song') { let q = t + 0.1; SONG.slice(0, 11).forEach(([d, b]) => { nt(hz(d, 262), q, b * 0.36, 'voice', 0.05); nt(hz(d, 524), q, b * 0.36, 'bell', 0.05); q += b * 0.36; }); }
  else if (k === 'dora') { let q = t + 0.05; const off = pick([[0, 0], [11, 11]]); SONG.slice(off[0], off[0] + 8).forEach(([d, b]) => { nt(hz(d, 294) * 2 ** (R(-1.7, 1.4) / 12), q, b * 0.42, 'voice', 0.075 * vol * 2); q += b * 0.4 * R(0.8, 1.3); }); }
  else if (k === 'knock') { smp('thud', vol * 0.7, 2.2); smp('thud', vol * 0.7, 2.3, 0.22); }
  else if (k === 'soft') smp('cloth', vol); else if (k === 'hit') smp('thud', vol, 1.2); else if (k === 'slap') smp('chop', vol, 1.5);
  else if (k === 'write') for (let i = 0; i < 4; i++) hiss(0.09, 4200, vol * 0.25, 'bandpass', i * 0.13); else if (k === 'scratch') hiss(0.3, 3000, vol * 0.5);
  else if (k === 'water') hiss(0.4, 900, vol * 0.5, 'lowpass'); else if (k === 'fire') { hiss(1.8, 500, 0.9, 'lowpass'); hiss(1.4, 1600, 0.35); smp('heavy', 0.7, 0.6); }
  else if (k === 'clap') { hiss(0.08, 1900, 0.8); hiss(0.05, 1200, 0.6, 'bandpass', 0.012); } else if (k === 'far') { for (let i = 0; i < 3; i++) far(i * 0.55, 0.24); }
  else if (k === 'knockSong') { const [d] = SONG[knockI++ % SONG.length]; smp('anvil', 0.55, 1); nt(hz(d, 440), t, 1.6, 'bell', 0.16); }
  else if (k === 'name') { const [d] = SONG[vol % SONG.length]; nt(hz(d, 440), t, 1.8, 'bell', 0.13); nt(hz(d, 220), t, 1.2, 'pluck', 0.08); if (vol % 4 === 0) { const c = CH[(vol >> 2) % 4]; for (const n of c) nt(110 * 2 ** (n / 12), t, 2.4, 'pad', 0.03); } }
  else if (k === 'wake') { [0, 2, 3, 4, 5, 7].forEach((d, i) => nt(hz(d, 440), t + i * 0.11, 2.2, 'bell', 0.1)); smp('spell', 0.3, 1.2); }
  else if (k === 'lamp') { nt(hz(4, 440), t, 1.6, 'bell', 0.1); nt(hz(7, 440), t + 0.12, 1.8, 'bell', 0.08); } else if (k === 'lose') { [4, 3, 1, 0].forEach((d, i) => nt(hz(d, 220), t + i * 0.3, 1.8, 'bell', 0.09)); }
  else if (k === 'tap') smp('click', vol, 1.2); else if (k === 'note') smp('page', vol, 1.1); else smp(k, vol, rate);
}
export const resetKnock = () => { knockI = 0; };
// 遠遠的敲鐵聲
function far(delay, vol) { if (!S.anvil) return; const s = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); s.buffer = S.anvil[0]; s.playbackRate.value = 0.8; lp.type = 'lowpass'; lp.frequency.value = 700 + vol * 2600; g.gain.value = vol; s.connect(lp); lp.connect(g); g.connect(B.amb); g.connect(echo); s.start(ctx.currentTime + delay); }
let farV = 0, farT = 6; export const setFar = v => { farV = v; };
setInterval(() => { if (!ctx || !farV || (farT -= 1) > 0) return; farT = 9 + Math.random() * 5; for (let i = 0; i < 3; i++) far(i * 0.55, farV); }, 1000);

// 環境聲
const loops = {}; let wantAmb = null;
const AMB = { village: { amb_night: 0.5, amb_fire: 0.4 }, cave: { amb_cave: 0.7 }, warm: { amb_cave: 0.4, amb_fire: 0.5 }, fire: { amb_fire: 1.0, amb_cave: 0.3 }, cold: { amb_night: 0.5, amb_cave: 0.3 }, home: { amb_fire: 0.8 }, off: {} };
export function ambience(k, force) { if (k === wantAmb && !force) return; wantAmb = k; if (!ctx) return; const W = AMB[k] || {}; for (const n of ['amb_fire', 'amb_night', 'amb_cave']) { const v = W[n] || 0; if (!loops[n] && v && S[n]) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = S[n][0]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(B.amb); s.start(); loops[n] = g; } if (loops[n]) loops[n].gain.setTargetAtTime(v, ctx.currentTime, 0.7); } }

// 配樂：level＝認出幾個人。0：只有零星的音；越多，旋律、和弦、低音、第二部一層一層加進來
const mu = { on: true, level: 0, i: 0, next: 0, beat: 0, key: 220, soft: 1 };
export function music(o) { Object.assign(mu, o); }
export function duck(sec = 3) { if (!ctx) return; const g = B.mus.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.12, t, 0.2); g.setTargetAtTime(0.55, t + sec, 1); }
setInterval(() => {
  if (!ctx || !mu.on || ctx.state !== 'running') return; const now = ctx.currentTime, P = 0.62; if (mu.next < now) mu.next = now + 0.2;
  while (mu.next < now + 1) {
    const [d, b] = SONG[mu.i % SONG.length], t = mu.next, L = mu.level, keep = L >= 9 ? 1 : 0.3 + L * 0.08, v = 0.055 * mu.soft; if (Math.random() < keep || b > 2) nt(hz(d, mu.key * 2), t, b * P + 1.1, 'bell', v);
    if (L >= 6 && b >= 2) nt(hz(Math.max(0, d - 2), mu.key * 2), t + 0.02, b * P + 0.6, 'pluck', v * 0.6);
    if (mu.beat % 4 === 0 || b >= 4) { const c = CH[Math.floor(mu.beat / 4) % 4]; if (L >= 2) nt(mu.key / 2 * 2 ** (c[0] / 12), t, P * 3.8, 'bass', 0.14 * mu.soft); if (L >= 4) for (const n of c) nt(mu.key * 2 ** (n / 12), t, P * 4.2, 'pad', 0.022 * mu.soft); }
    if (L >= 11) for (let k = 0; k < b; k++) { const c = CH[Math.floor(mu.beat / 4) % 4]; nt(mu.key * 2 ** (c[k % 3] / 12), t + k * P + P / 2, 0.7, 'pluck', 0.03 * mu.soft); }
    mu.beat += b; mu.i++; mu.next += b * P; if (mu.i % 11 === 0) mu.next += L < 4 ? P * 6 : P; if (mu.i % SONG.length === 0) mu.next += P * 8;
  }
}, 250);
