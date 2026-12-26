// 聲音：環境火聲、白天和長夜的配樂、幾個短音效。音檔沿用餘燼地城（來源見 snd/CREDITS.md）
let ac = null, out = null, on = true; const B = {}, L = {}, last = {};
const NAMES = ['amb_fire', 'amb_night', 'm_camp', 'm_descent', 'm_gate', 'anvil0', 'bad0', 'bell0', 'belld0', 'bone0', 'chop0', 'clash0', 'click0', 'doom0', 'good0', 'lose0', 'power0', 'power1', 'spell0', 'sword0', 'sword1', 'thud0', 'whisper0', 'whoosh0', 'win0', 'no0', 'coins0'];
export const sound = {
  init() { // 要在手指碰到畫面時呼叫，iPhone 才肯出聲
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? 1 : 0; const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination);
      for (const n of NAMES) fetch(`snd/${n}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((y, x) => ac.decodeAudioData(b, y, x))).then(b => { B[n] = b; if (/^amb|^m_/.test(n)) this.loop(n); }).catch(() => {}); } catch (e) { ac = null; }
  },
  loop(n) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(out); s.start(); L[n] = g; },
  mix(v) { if (ac) for (const n in L) L[n].gain.setTargetAtTime(v[n] || 0, ac.currentTime, 1.2); },
  play(n, v = .5, rate = 1, gap = .08) { if (!ac || !B[n] || !on) return; const t = ac.currentTime; if (t - (last[n] || -9) < gap) return; last[n] = t; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B[n]; s.playbackRate.value = rate * (.95 + Math.random() * .1); g.gain.value = v; s.connect(g).connect(out); s.start(); },
  set(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .05); }, sleep(v) { if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {}); },
};
