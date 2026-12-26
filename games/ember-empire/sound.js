// 聲音：短音效、環境聲，和這款遊戲自己的配樂（譜在 music/compose.py，來源見 snd/CREDITS.md）
// 會循環的每一層都是 100 拍、從同一拍開始：title 標題、day_* 我方平時、grow_* 據點變多、war_* 對手的交戰曲、drum 夜戰的鼓、night 長夜、beacon 大燈塔
let ac = null, out = null, mus = null, lay = null, on = true, t0 = 0, turn = 0, busy = 0, tail = null; const B = {}, L = {}, last = {}, wait = {};
const NAMES = ['amb_fire', 'amb_night', 'anvil0', 'bone0', 'chop0', 'clash0', 'click0', 'doom0', 'good0', 'power1', 'sword0', 'sword1', 'thud0', 'whisper0', 'whoosh0', 'no0', 'coins0', 'ignite', 'hiss'];
const JING = ['dusk', 'dawn', 'age', 'lit', 'lost', 'born', 'join', 'alarm', 'relic'].map(k => 's_j_' + k), INTRO = 7.2, PAD = .15; // PAD：檔案頭尾各多留的秒數，循環點避開 mp3 的空白
const LEN = { s_title: 38.4, s_drum: 38.4, s_night: 57.6, s_beacon: 38.4 }; for (const f of ['keep', 'orc', 'bone']) for (const k of ['day', 'grow', 'war']) LEN[`s_${k}_${f}`] = 76.8;
let want = new Set(['s_title']); // 只把這一場用得到的長曲子留在記憶體裡
const get = n => wait[n] ||= fetch(`snd/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((y, x) => ac.decodeAudioData(b, y, x))).then(b => { if (LEN[n] && !want.has(n)) { delete wait[n]; return; } B[n] = b; if (LEN[n] || /^amb/.test(n)) loop(n); }).catch(() => { delete wait[n]; });
function loop(n) {
  const s = ac.createBufferSource(), g = ac.createGain(), len = LEN[n], now = ac.currentTime + .05; s.buffer = B[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(len ? lay : out); L[n] = { g, s, v: 0 };
  if (len) { s.loopStart = PAD; s.loopEnd = PAD + len; now < t0 ? s.start(t0, PAD) : s.start(now, PAD + (now - t0) % len); } else s.start(); // 晚到的層也接在同一拍上
}
const stop = n => { if (L[n]) { L[n].s.stop(); L[n].g.disconnect(); delete L[n]; } };
function keep(list) { want = new Set(list); for (const n in LEN) if (!want.has(n)) { stop(n); delete B[n]; delete wait[n]; } for (const n of list) get(n); }
function once(n, v, to, at = 0) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B[n]; g.gain.value = v; s.connect(g).connect(to); s.start(at); return { s, g }; }
const hush = () => { if (tail) { const x = tail; tail = null; x.g.gain.setTargetAtTime(0, ac.currentTime, .15); x.s.stop(ac.currentTime + 1); } }; // 收掉開場號角或片尾曲
export const sound = {
  init(me = 'keep') { // 要在手指碰到畫面時呼叫，iPhone 才肯出聲
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); mus = ac.createGain(); lay = ac.createGain(); out.gain.value = mus.gain.value = on ? 1 : 0; t0 = ac.currentTime + .1; lay.connect(mus);
      out.connect(ac.createDynamicsCompressor()).connect(ac.destination); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 4; lim.ratio.value = 12; mus.connect(lim).connect(ac.destination);
      get('s_intro_' + me); for (const n of want) get(n); for (const n of [...NAMES, ...JING, 's_win', 's_lose']) get(n); } catch (e) { ac = null; }
  },
  pick(me) { if (ac) get('s_intro_' + me); },
  title() { if (!ac) return; turn++; hush(); t0 = ac.currentTime + .3; keep(['s_title']); },
  async begin(me, foe, intro) { // 開局：先吹開場號角，最後一拍接上平時的曲子
    if (!ac) return; const my = ++turn; hush(); this.mix({}, .15); if (intro) await Promise.race([get('s_intro_' + me), new Promise(y => setTimeout(y, 1200))]); if (my !== turn) return;
    for (const n in LEN) stop(n); const now = ac.currentTime + .1; t0 = now; if (intro && B['s_intro_' + me]) { t0 = now + INTRO; tail = once('s_intro_' + me, .85, mus, now); }
    const list = ['s_day_' + me, 's_grow_' + me, 's_war_' + foe, 's_drum', 's_night']; for (const n of list) if (B[n]) loop(n); keep(list);
  },
  mix(v, sec = 1.2) { if (!ac) return; if (v.s_beacon && !want.has('s_beacon')) { want.add('s_beacon'); get('s_beacon'); } for (const n in L) { const x = v[n] || 0, l = L[n]; if (l.v !== x) { l.v = x; l.g.gain.setTargetAtTime(x, ac.currentTime, sec); } } },
  end(w) { if (!ac) return; turn++; hush(); this.mix({}, .2); const n = w ? 's_win' : 's_lose'; if (B[n]) tail = once(n, .9, mus, ac.currentTime + .5); },
  jing(k, v = .8, gap = 0) { // 短樂句：響的時候把配樂壓低一下，兩句不會疊在一起
    const n = 's_j_' + k; if (!ac || !B[n] || !on) return; const t = ac.currentTime; if (t < busy || t - (last[n] ?? -99) < gap) return; last[n] = t; busy = t + 1.7; once(n, v, mus);
    lay.gain.cancelScheduledValues(t); lay.gain.setTargetAtTime(.45, t, .06); lay.gain.setTargetAtTime(1, t + 1.6, .5); },
  play(n, v = .5, rate = 1, gap = .08) { if (!ac || !B[n] || !on) return; const t = ac.currentTime; if (t - (last[n] || -9) < gap) return; last[n] = t; once(n, v, out).s.playbackRate.value = rate * (.95 + Math.random() * .1); },
  set(v) { on = v; if (ac) for (const g of [out, mus]) g.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .05); }, sleep(v) { if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {}); },
};
