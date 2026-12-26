// 聲音：短音效、環境聲，和這款遊戲自己的配樂（譜在 music/compose.py，來源見 snd/CREDITS.md）
// 配樂的每一層都同速度、從同一拍開始：day 底層、grow 據點變多、war_* 對手陣營的交戰、drum 戰鼓、night 長夜、beacon 大燈塔
let ac = null, out = null, mus = null, on = true, t0 = 0, hush = 0; const B = {}, L = {}, last = {}, wait = {};
const NAMES = ['amb_fire', 'amb_night', 'anvil0', 'bad0', 'bell0', 'belld0', 'bone0', 'chop0', 'clash0', 'click0', 'doom0', 'good0', 'power0', 'power1', 'spell0', 'sword0', 'sword1', 'thud0', 'whisper0', 'whoosh0', 'win0', 'no0', 'coins0'];
const LEN = { s_day: 80, s_grow: 80, s_war_keep: 80, s_war_bone: 80, s_war_orc: 80, s_drum: 40, s_night: 60, s_beacon: 40 }, PAD = .15; // 每輪幾秒；檔案頭尾各多留 PAD，循環點避開 mp3 的空白
const get = n => wait[n] ||= fetch(`snd/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((y, x) => ac.decodeAudioData(b, y, x))).then(b => { B[n] = b; if (LEN[n] || /^amb/.test(n)) loop(n); }).catch(() => { delete wait[n]; });
function loop(n) {
  const s = ac.createBufferSource(), g = ac.createGain(), len = LEN[n]; s.buffer = B[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(len ? mus : out); L[n] = { g, s, v: 0 };
  if (len) { const t = ac.currentTime + .05; s.loopStart = PAD; s.loopEnd = PAD + len; s.start(t, PAD + (t - t0) % len); } else s.start(); // 晚到的層也接在同一拍上
}
export const sound = {
  init() { // 要在手指碰到畫面時呼叫，iPhone 才肯出聲
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); mus = ac.createGain(); out.gain.value = mus.gain.value = on ? 1 : 0; t0 = ac.currentTime;
      out.connect(ac.createDynamicsCompressor()).connect(ac.destination); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 4; lim.ratio.value = 12; mus.connect(lim).connect(ac.destination);
      get('s_day').then(() => { for (const n of NAMES) get(n); for (const n of ['s_grow', 's_drum', 's_night', 's_win', 's_lose']) get(n); }); } catch (e) { ac = null; }
  },
  foe(k) { if (!ac) return; const n = 's_war_' + k; for (const o of ['s_war_keep', 's_war_bone', 's_war_orc']) if (o !== n && L[o]) { L[o].s.stop(); L[o].g.disconnect(); delete L[o]; delete B[o]; delete wait[o]; } get(n); }, // 只留這一場對手的交戰曲，省記憶體
  mix(v, sec = 1.2) { if (!ac) return; if (v.s_beacon) get('s_beacon'); if (ac.currentTime < hush) v = {}; for (const n in L) { const x = v[n] || 0, l = L[n]; if (l.v !== x) { l.v = x; l.g.gain.setTargetAtTime(x, ac.currentTime, sec); } } },
  end(w) { if (!ac) return; this.mix({}, .25); const n = w ? 's_win' : 's_lose'; hush = ac.currentTime + 16; if (!B[n] || !on) return; const s = ac.createBufferSource(); s.buffer = B[n]; s.connect(mus); s.start(ac.currentTime + .4); last.end = s; },
  calm() { if (last.end) { try { last.end.stop(); } catch { /* 已經播完 */ } last.end = null; } hush = 0; }, // 離開結算畫面：收掉勝敗曲
  play(n, v = .5, rate = 1, gap = .08) { if (!ac || !B[n] || !on) return; const t = ac.currentTime; if (t - (last[n] || -9) < gap) return; last[n] = t; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B[n]; s.playbackRate.value = rate * (.95 + Math.random() * .1); g.gain.value = v; s.connect(g).connect(out); s.start(); },
  set(v) { on = v; if (ac) for (const g of [out, mus]) g.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .05); }, sleep(v) { if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {}); },
};
