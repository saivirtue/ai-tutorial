// 準時下班：17:45 從座位起跑，18:00 以前跳上捷運。
// 點一下跳（按久一點跳高一點），往下滑或按 ↓ 滑壘。踩信＝已讀不回，會彈起來。
// 座標：x 往右、y 往上，地板是 0。畫面大小會變，遊戲規則只用這裡的單位。
const cv = document.getElementById('c'), g = cv.getContext('2d');
const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';
const GOAL = 48, SCENES = [0, 16, 32], G = 3500, JUMP = 1180;
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const MAILS = ['臨時會議', '再改一版', '快速同步', '這個很急', '補個簡報', '幫看一下', '五分鐘就好'];
const ASKS = ['有空嗎？', '等一下！', '問個問題', '先別走'];

// 今晚的結局：由上往下找第一個符合的
const ENDINGS = [
  { id: 'legend', n: '傳說中的準時下班', d: '一次都沒被攔到。同事開始流傳你的故事。', f: r => r.win && r.hits === 0 && r.read >= 8 },
  { id: 'clean', n: '吃到熱的晚餐', d: '毫髮無傷。湯還在冒煙。', f: r => r.win && r.hits === 0 },
  { id: 'unread', n: '收件匣歸零', d: '已讀不回太多封，明天假裝沒收到。', f: r => r.win && r.read >= 12 },
  { id: 'boba', n: '喝太多珍奶', d: '躺在床上，眼睛很亮，凌晨兩點。', f: r => r.win && r.boba >= 2 },
  { id: 'cat', n: '貓在門口等你', d: '牠等的是罐頭，但還是很開心。', f: r => r.win && r.moons >= 105 },
  { id: 'seat', n: '捷運上有位子', d: '坐下來就睡著，過了兩站。', f: r => r.win && r.hits === 1 },
  { id: 'close', n: '夾著書包上車', d: '全車的人都看著你。值得。', f: r => r.win },
  { id: 'almost', n: '看著車門關上', d: '就差一點點。下一班十二分鐘後。', f: r => r.t > 38 },
  { id: 'lobby', n: '在大廳被叫回去', d: '電梯門都開了，又關起來。', f: r => r.t > 16 },
  { id: 'desk', n: '椅子還是熱的', d: '你根本沒離開過座位。', f: () => true },
];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('offwork-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('offwork-' + k, JSON.stringify(v)); } catch (e) {} } };
let seen = store.get('seen', []), mute = store.get('mute', false);

let state = 'title', T = 0, W = 720, H = 1200, S = 1, floorY = 800;
let r, me, obs, items, fx, words, spawnAt, shake = 0, stop = 0, wave = 0, endT = 0, ending = null, isNew = false, camX = 0, speed = 0, lastKind = '';

function resize() {
  const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2);
  cv.width = w * d; cv.height = h * d;
  W = Math.max(720, 900 * w / h); S = w * d / W; H = cv.height / S;
  floorY = H > W ? H * .7 : H - 170;
}
addEventListener('resize', resize); resize();
const PX = () => Math.min(W * .24, 300);

function reset() {
  r = { t: 0, hits: 0, read: 0, boba: 0, moons: 0, combo: 0, win: false };
  me = { y: 0, vy: 0, air: false, slide: 0, held: false, safe: 0, dash: 0, sq: 0, run: 0, tie: 0 };
  obs = []; items = []; fx = []; words = []; spawnAt = 1.3; shake = stop = 0; wave = 0; camX = 0; lastKind = '';
}
reset();

/* ---------- 聲音：全部現場合成 ---------- */
let ac = null, bus, step = 0, nextNote = 0;
function audio() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); bus = ac.createGain(); bus.connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume(); bus.gain.value = mute ? 0 : .8;
}
function tone(f, d, type, v, at = 0, to = 0) {
  if (!ac) return; const t = (at || ac.currentTime), o = ac.createOscillator(), a = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a).connect(bus); o.start(t); o.stop(t + d + .02);
}
let nb = null;
function hiss(d, v, hz, at = 0) {
  if (!ac) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const q = nb.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; }
  const t = at || ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = hz;
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f).connect(a).connect(bus); s.start(t); s.stop(t + d);
}
const hz = n => 440 * 2 ** ((n - 69) / 12);
// 四個和弦的走路貝斯；每換一個場景多一層
const CH = [[45, 60, 64, 67], [41, 57, 60, 65], [48, 60, 64, 67], [43, 59, 62, 67]], TUNE = [76, 0, 74, 76, 0, 72, 0, 69, 72, 0, 74, 72, 0, 69, 67, 0, 76, 0, 79, 76, 0, 74, 0, 72, 74, 0, 71, 74, 0, 79, 0, 0];
function music() {
  if (!ac || state !== 'play') { nextNote = 0; return; }
  if (!nextNote) { nextNote = ac.currentTime + .05; step = 0; }
  while (nextNote < ac.currentTime + .12) {
    const sc = scene(), c = CH[(step >> 4) % 4], q = step % 16, L = 60 / (124 + sc * 10) / 4;
    if (q % 4 === 0) tone(120, .12, 'sine', .3, nextNote, 45);
    if (q % 8 === 4) hiss(.12, .13, 1800, nextNote);
    if (q % 2 === 0) hiss(.03, .05, 7000, nextNote);
    if ([0, 3, 6, 8, 11, 14].includes(q)) tone(hz(c[0] + (q === 11 ? 7 : q === 6 ? 12 : 0) - 0), .16, 'triangle', .22, nextNote);
    if (sc > 0 && (q === 2 || q === 6 || q === 10 || q === 14)) for (const n of c.slice(1)) tone(hz(n), .09, 'square', .018, nextNote);
    const m = TUNE[(step >> 1) % 32]; if (step % 2 === 0 && m) tone(hz(m + (sc === 2 ? 12 : 0)), .15, 'square', .035, nextNote);
    nextNote += L; step++;
  }
}

/* ---------- 規則 ---------- */
const scene = () => r.t < SCENES[1] ? 0 : r.t < SCENES[2] ? 1 : 2;
const say = (s, x, y, c = '#fff', z = 34) => words.push({ s, x, y, c, z, t: 0 });
function puff(x, y, n, c, sp = 260, up = 200) { for (let i = 0; i < n; i++) fx.push({ x, y, vx: rnd(-sp, sp), vy: rnd(0, up), l: rnd(.25, .6), z: rnd(5, 12), c: Array.isArray(c) ? pick(c) : c, a: rnd(0, 6) }); }
function jump() {
  if (me.air) { me.buf = .13; return; }
  me.vy = JUMP; me.air = true; me.slide = 0; me.sq = -.25; me.held = true; puff(camX + PX() - 10, 4, 6, '#ffffff99', 150, 90); tone(330, .14, 'triangle', .16, 0, 720);
}
function duck() { if (me.air) me.vy = -1500; me.slide = .62; if (!me.air) { hiss(.25, .09, 900); } }
// 每一組障礙：最少要在第幾秒之後才出現、佔多少時間、放什麼
const SETS = [
  { k: 'chair', at: 0, w: 3, go: x => { ob('low', x); moonArc(x); } },
  { k: 'mail', at: 3, w: 3, go: x => ob('mail', x) },
  { k: 'boss', at: 6, w: 2.6, go: x => { ob('boss', x); row(x - 60, 34, 4); } },
  { k: 'tall', at: 5, w: 2, go: x => { ob('tall', x); moonArc(x); } },
  { k: 'chain', at: 10, w: 2.6, len: .75, go: x => { ob('mail', x); ob('mail', x + 230); ob('mail', x + 460); } },
  { k: 'two', at: 17, w: 2, len: .75, go: x => { ob('low', x); ob('boss', x + 440); } },
  { k: 'moving', at: 18, w: 2.2, go: x => ob('fast', x + 250) },
  { k: 'mix', at: 26, w: 2, len: .85, go: x => { ob('mail', x); ob('tall', x + 480); } },
];
const SIZE = { low: [64, 62], tall: [60, 98], mail: [92, 56], boss: [74, 170], fast: [100, 78] };
function ob(k, x) { const [w, h] = SIZE[k]; obs.push({ k, x, w, h, y: k === 'mail' ? 82 : k === 'boss' ? 84 : 0, sc: scene(), v: k === 'mail' ? 90 : k === 'fast' ? 170 : 0, s: pick(k === 'boss' ? ASKS : MAILS), a: rnd(0, 6), i: Math.random() }); }
function moonArc(x) { for (let i = -2; i <= 2; i++) items.push({ k: 'moon', x: x + i * 58 + 30, y: 200 - i * i * 20 }); }
function row(x, y, n) { for (let i = 0; i < n; i++) items.push({ k: 'moon', x: x + i * 48, y }); }
function spawn() {
  const x = camX + W + 120;
  if (r.t > 9 && r.t > (r.bobaAt || 0) && Math.random() < .3) { r.bobaAt = r.t + 11; items.push({ k: 'boba', x: x + 40, y: 150 }); spawnAt = r.t + .8; return; }
  let ok = SETS.filter(s => r.t >= s.at && s.k !== lastKind); if (!ok.length) ok = SETS.slice(0, 1); let n = Math.random() * ok.reduce((a, s) => a + s.w, 0), s = ok.find(q => (n -= q.w) <= 0) || ok[0];
  lastKind = s.k; s.go(x); spawnAt = r.t + (s.len || 0) + 1.36 - r.t / GOAL * .52;
}
function hurt(o) {
  o.off = true; r.combo = 0;
  if (me.dash > 0) { smash(o); return; }
  r.hits++; me.safe = 1.3; shake = 1; stop = .09; wave = 1; puff(camX + PX() + 20, 70, 14, ['#fff', '#ffd0c0']); tone(180, .3, 'sawtooth', .16, 0, 60); hiss(.2, .18, 600);
  say(['先等一下', '又來一件', '回來！'][Math.min(2, r.hits - 1)], camX + PX(), 190, '#ff9d8a', 40);
  if (r.hits >= 3) finish(false);
}
function smash(o) { o.off = true; shake = Math.max(shake, .35); puff(o.x + o.w / 2, o.y + 40, 16, ['#fff', '#ffc34d', '#e8b48a'], 420, 420); say('借過！', o.x, 190, '#ffc34d'); hiss(.18, .16, 700); tone(140, .16, 'square', .09, 0, 70); }
function finish(win) {
  r.win = win; state = 'end'; endT = 0; ending = ENDINGS.find(e => e.f(r)); isNew = !seen.includes(ending.id); if (isNew) { seen.push(ending.id); store.set('seen', seen); }
  (win ? [72, 76, 79, 84] : [64, 60, 57, 52]).forEach((n, i) => ac && tone(hz(n), .4, 'triangle', .2, ac.currentTime + i * .13));
}
function update(dt) {
  T += dt; for (const w of words) { w.t += dt; w.y += 70 * dt; } words = words.filter(w => w.t < .9);
  for (const p of fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 900 * dt; p.l -= dt; if (p.y < 0) { p.y = 0; p.vy *= -.3; } } fx = fx.filter(p => p.l > 0);
  shake = Math.max(0, shake - dt * 3);
  if (state === 'end') { endT += dt; if (!r.win) wave = Math.min(2, wave + dt * 2.4); return; }
  if (state !== 'play') { me.run += dt * 9; return; }
  if (stop > 0) { stop -= dt; return; }
  r.t += dt; me.safe -= dt; me.dash -= dt; me.slide -= dt; me.buf = (me.buf || 0) - dt; me.sq *= Math.exp(-dt * 11);
  const base = 450 + r.t / GOAL * 190; speed = base * (me.dash > 0 ? 1.45 : me.safe > .9 ? .55 : 1); camX += speed * dt; me.run += speed * dt / 42;
  wave += ((r.hits === 0 ? 0 : r.hits === 1 ? .35 : .75) + (me.safe > .5 ? .3 : 0) - wave) * Math.min(1, dt * 3);
  if (me.air) {
    me.vy -= G * (me.held || me.vy < 0 ? 1 : 1.9) * dt; me.y += me.vy * dt;
    if (me.y <= 0) { me.y = 0; me.vy = 0; me.air = false; me.sq = .3; r.combo = 0; puff(camX + PX(), 4, 5, '#ffffff88', 170, 70); if (me.buf > 0) jump(); }
  }
  const px = camX + PX(), top = me.y + (me.slide > 0 && !me.air ? 58 : 112);
  if (r.t >= spawnAt && r.t < GOAL - 3.4) spawn();
  for (const o of obs) {
    o.x -= o.v * dt; if (o.off) continue;
    const hit = px + 20 > o.x + 6 && px - 20 < o.x + o.w - 6 && top > o.y + 6 && me.y < o.y + o.h - 8;
    if (!hit) { if (!o.near && o.x + o.w < px - 22) { o.near = true; } continue; }
    if (o.k === 'mail' && me.vy < 0 && me.y > o.y + 8) {
      o.off = true; r.read++; r.combo++; me.vy = me.held ? 1060 : 860; me.sq = -.3; stop = .03; puff(o.x + 46, o.y + 40, 10, ['#fff', '#dfe6ff'], 260, 160);
      say(r.combo > 1 ? `已讀不回 ×${r.combo}` : '已讀不回', o.x + 40, o.y + 110, '#9ff0c8', 32 + Math.min(4, r.combo) * 4); tone(hz(72 + r.combo * 3), .16, 'square', .09); r.moons += r.combo; continue;
    }
    if (me.dash > 0) smash(o); else if (me.safe <= 0) { hurt(o); if (state !== 'play') return; }
  }
  for (const i of items) {
    if (me.dash > 0 && i.k === 'moon' && Math.abs(i.x - px) < 260) { i.x += (px - i.x) * dt * 9; i.y += (me.y + 60 - i.y) * dt * 9; }
    if (Math.abs(i.x - px) < 42 && i.y > me.y - 24 && i.y < top + 26) {
      i.off = true;
      if (i.k === 'moon') { r.moons++; tone(hz(84 + r.moons % 5 * 2), .08, 'sine', .08); fx.push({ x: i.x, y: i.y, vx: 0, vy: 160, l: .25, z: 14, c: '#ffe28a', a: 0 }); }
      else { r.boba++; me.dash = 3; stop = .07; say('珍奶衝刺！', px, 200, '#ffc34d', 44); puff(px, 70, 20, ['#ffc34d', '#fff', '#c98a5a'], 400, 380); [67, 72, 76, 79].forEach((n, k) => ac && tone(hz(n), .15, 'square', .07, ac.currentTime + k * .06)); }
    }
  }
  if (me.dash > 0 || (me.slide > 0 && !me.air)) if (Math.random() < dt * 40) puff(px - 24, me.y + 10, 1, me.dash > 0 ? ['#ffc34d', '#ff8a4c'] : '#ffffff88', 120, 80);
  obs = obs.filter(o => o.x > camX - 260 && !(o.off && o.k === 'mail')); items = items.filter(i => i.x > camX - 80 && !i.off);
  if (r.t >= GOAL) finish(true);
}

/* ---------- 畫圖 ---------- */
const box = (x, y, w, h, c, q = 0) => { g.fillStyle = c; if (q) { g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); } else g.fillRect(x, y, w, h); };
const disc = (x, y, q, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); };
function text(s, x, y, z, c, al = 'center', wt = 700) { g.font = `${wt} ${z}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); }
function limb(c, w, ...p) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }
function bubble(s, x, y, c = '#fff', ink = '#2a2340') { g.font = `700 27px ${FONT}`; const w = g.measureText(s).width + 34; box(x - w / 2, y - 27, w, 50, c, 16); g.fillStyle = c; g.beginPath(); g.moveTo(x - 10, y + 20); g.lineTo(x + 12, y + 20); g.lineTo(x + 2, y + 38); g.fill(); text(s, x, y - 1, 27, ink); }
// 重複的背景：每隔 gap 畫一個，f 是跟著鏡頭走多快
function tile(f, gap, fn) { const o = camX * f; for (let i = Math.floor(o / gap) - 1; i * gap - o < W + gap; i++) fn(i * gap - o, ((i % 97) + 97) % 97); }

function sky(p) {
  const s = g.createLinearGradient(0, 0, 0, floorY); s.addColorStop(0, `hsl(${236 + p * 8} ${48 - p * 4}% ${44 - p * 27}%)`); s.addColorStop(.62, `hsl(${330 - p * 40} 50% ${58 - p * 26}%)`); s.addColorStop(1, `hsl(${26 - p * 8} 92% ${68 - p * 14}%)`);
  g.fillStyle = s; g.fillRect(0, 0, W, floorY);
  disc(W * .7, floorY - 330 + p * 260, 62, `hsl(${42 - p * 14} 100% ${78 - p * 10}%)`);
  if (p > .5) for (let i = 0; i < 40; i++) { g.globalAlpha = (p - .5) * 1.5 * (.4 + .6 * Math.abs(Math.sin(T * 1.5 + i))); disc(i * 197 % W, i * 89 % (floorY * .55), 2.2, '#fff'); } g.globalAlpha = 1;
  tile(.08, 150, (x, i) => { const h = 200 + i * 71 % 230; box(x, floorY - h, 126, h, `hsla(256 34% ${32 - p * 15}% / .94)`); for (let a = 0; a < h / 46 - 1; a++) for (let b = 0; b < 4; b++) if ((i * 7 + a * 5 + b * 3) % 10 < 2 + p * 5) box(x + 15 + b * 26, floorY - h + 18 + a * 46, 14, 20, '#ffd98299'); });
}
function plant(x, y) { box(x - 20, y - 40, 40, 40, '#c9694a', 6); for (const [a, b] of [[-26, -92], [0, -112], [26, -90], [-14, -70], [16, -72]]) { g.fillStyle = '#4c9a6a'; g.beginPath(); g.ellipse(x + a * .7, y + b * .85, 13, 30, a / 40, 0, TAU); g.fill(); } }
function mate(x, y, i, tired) { // 還在加班的同事
  const c = ['#6f8fd8', '#d87f9c', '#7ab8a0', '#c8a05c'][i % 4]; box(x - 24, y - 62, 48, 62, c, 14); disc(x, y - 82, 22, '#f2c6a0'); g.fillStyle = ['#33283a', '#6a4030', '#222'][i % 3]; g.beginPath(); g.arc(x, y - 88, 22, Math.PI, 0); g.fill();
  if (tired) { text('z', x + 30, y - 116 - (T * 14 + i * 9) % 26, 20, '#ffffffaa'); }
}
function floors(p) { // 直的畫面上方：樓上也還沒下班
  let y = floorY - 470; let n = 0;
  while (y > -400) {
    box(0, y - 22, W, 22, '#3a3154'); box(0, y - 330, W, 308, n % 2 ? '#4b3f68' : '#54466f');
    tile(1, 330, (x, i) => { const on = (i + n) % 3; box(x + 30, y - 280, 250, 150, on ? '#f3c98a' : '#2c2546', 8); if (on) { box(x + 30, y - 280, 250, 150, '#fff2', 8); mate(x + 120, y - 130, i + n, on === 2); box(x + 60, y - 146, 190, 16, '#8a6248'); box(x + 170, y - 196, 60, 44, '#2c3350', 5); } box(x + 148, y - 280, 8, 150, '#3a3154'); });
    y -= 330; n++;
  }
}
function office(p) {
  const top = floorY - 470; if (top > 0) floors(p);
  g.fillStyle = '#e9dcc9'; g.beginPath();
  tile(1, 420, x => { g.rect(x, top, 70, 470); }); g.fill(); tile(1, 420, x => { box(x + 60, top, 370, 70, '#e9dcc9'); box(x + 60, floorY - 150, 370, 150, '#d9c8b1'); box(x + 70, top + 70, 350, 10, '#b89f82'); box(x + 240, top + 70, 8, 250, '#c9b699'); box(x + 60, floorY - 156, 370, 12, '#b89f82'); });
  tile(1, 420, (x, i) => { box(x + 90, top + 20, 200, 14, '#fffbe6', 7); if (i % 3 === 1) { box(x + 4, top + 120, 62, 82, '#fff', 4); text('KPI', x + 35, top + 142, 18, '#c8553d'); limb('#c8553d', 4, x + 14, top + 186, x + 28, top + 172, x + 40, top + 180, x + 58, top + 158); } });
  tile(1, 640, (x, i) => { const y = floorY - 26; mate(x + 170, y - 62, i, i % 2); box(x + 60, y - 92, 260, 16, '#a8744c', 4); box(x + 76, y - 76, 14, 92, '#84583a'); box(x + 290, y - 76, 14, 92, '#84583a'); box(x + 200, y - 152, 84, 56, '#2c3350', 7); box(x + 207, y - 145, 70, 42, i % 2 ? '#7fd0e8' : '#ffe9a8', 3); box(x + 236, y - 98, 12, 8, '#2c3350'); box(x + 90, y - 112, 36, 20, '#fff', 2); box(x + 92, y - 120, 36, 10, '#eef', 2); if (i % 2) plant(x + 420, floorY - 6); });
}
function lobby(p) {
  const top = floorY - 470; if (top > 0) floors(p);
  box(0, top, W, 470, '#b7c4cf'); box(0, floorY - 120, W, 120, '#94a5b3');
  tile(1, 520, (x, i) => {
    box(x, top, 46, 470, '#d6dfe6'); box(x + 6, top, 8, 470, '#eef3f6'); box(x + 90, top + 26, 330, 12, '#fff', 6);
    if (i % 3 === 0) { box(x + 130, floorY - 330, 250, 310, '#5d6f80', 6); box(x + 142, floorY - 318, 110, 298, '#c9d3da'); box(x + 258, floorY - 318, 110, 298, '#c9d3da'); box(x + 205, floorY - 372, 100, 34, '#2c3350', 6); text('▼ 1', x + 255, floorY - 355, 22, '#ff9d5c'); }
    else if (i % 3 === 1) { box(x + 130, floorY - 170, 260, 150, '#7d5a44', 8); box(x + 118, floorY - 184, 284, 18, '#a77b5c', 6); mate(x + 250, floorY - 184, i, false); box(x + 170, floorY - 392, 170, 60, '#ffffff', 8); text('訪客登記', x + 255, floorY - 362, 28, '#40566a'); }
    else { box(x + 120, floorY - 300, 120, 280, '#d84f4f', 10); box(x + 134, floorY - 284, 92, 150, '#ffe9d0', 6); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) box(x + 144 + b * 27, floorY - 274 + a * 46, 18, 32, ['#5aa9d8', '#6fbf7a', '#f2b544'][(a + b) % 3], 4); plant(x + 320, floorY - 6); }
  });
}
function street(p) {
  sky(p); box(0, floorY - 150, W, 150, '#2c2745');
  tile(.45, 300, (x, i) => { const h = 330 + i * 53 % 170, c = `hsl(${250 + i * 17 % 40} 26% ${23 + i % 3 * 4}%)`; box(x, floorY - h, 280, h, c); for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) if (h - 200 - a * 58 > 0) box(x + 26 + b * 62, floorY - h + 26 + a * 58, 40, 34, (i + a * 3 + b * 5) % 4 ? '#ffd98a' : '#3b3558', 3); });
  tile(1, 460, (x, i) => {
    const c = ['#e2574c', '#3f9e8f', '#e0a13a'][i % 3], n = ['牛肉麵', '珍珠奶茶', '鹽酥雞', '豆花', '滷肉飯'][i % 5];
    box(x + 30, floorY - 230, 330, 224, '#4a3b52', 6); box(x + 50, floorY - 170, 290, 164, '#ffdf9e', 4); box(x + 50, floorY - 80, 290, 74, '#7d5644', 4); mate(x + 250, floorY - 78, i, false);
    for (let a = 0; a < 6; a++) { g.fillStyle = a % 2 ? '#fff4e2' : c; g.beginPath(); g.moveTo(x + 24 + a * 57, floorY - 230); g.lineTo(x + 81 + a * 57, floorY - 230); g.lineTo(x + 81 + a * 57, floorY - 184); g.arc(x + 52.5 + a * 57, floorY - 184, 28.5, 0, Math.PI); g.fill(); }
    box(x + 80, floorY - 294, 230, 54, c, 10); text(n, x + 195, floorY - 266, 34, '#fff');
    limb('#2a2440', 9, x + 415, floorY, x + 415, floorY - 330, x + 380, floorY - 345); g.globalAlpha = .22; g.fillStyle = '#ffe28a'; g.beginPath(); g.moveTo(x + 372, floorY - 335); g.lineTo(x + 300, floorY); g.lineTo(x + 450, floorY); g.fill(); g.globalAlpha = 1; disc(x + 374, floorY - 338, 13, '#fff3c0');
  });
}
function ground(sc) {
  const c = [['#8a6f9a', '#79608a'], ['#dfe6ea', '#cbd5db'], ['#5a5470', '#4c4662']][sc]; box(0, floorY, W, H - floorY, c[1]); tile(1, 120, (x, i) => box(x, floorY, 60, 18, c[0])); box(0, floorY, W, 6, '#0002');
  const s = g.createLinearGradient(0, floorY, 0, H); s.addColorStop(0, '#0000'); s.addColorStop(1, '#14162bcc'); g.fillStyle = s; g.fillRect(0, floorY, W, H - floorY);
}
function hero(x, y) {
  g.save(); g.translate(x, y);
  const slide = me.slide > 0 && !me.air && state === 'play', q = me.sq, a = me.run;
  if (me.dash > 0) { g.globalAlpha = .5; const f = g.createLinearGradient(-190, 0, 0, 0); f.addColorStop(0, '#ffc34d00'); f.addColorStop(1, '#ffc34d'); box(-190, -108, 190, 96, f, 40); g.globalAlpha = 1; }
  if (me.safe > 0 && state === 'play' && Math.floor(me.safe * 14) % 2) g.globalAlpha = .4;
  g.scale(1 + q * .6, 1 - q * .6);
  const skin = '#ffd2ac', shirt = '#fff', pants = '#2f3a68';
  if (slide) {
    limb(pants, 17, -8, -22, 26, -16, 58, -8); limb(pants, 17, -8, -20, 20, -30, 44, -10); limb('#fff', 13, 56, -7, 66, -11);
    g.save(); g.rotate(-.95); box(-24, -58, 40, 58, shirt, 15); g.restore(); box(-66, -34, 34, 30, '#ff8a4c', 9); limb(shirt, 12, -28, -34, -46, -8);
    disc(-34, -52, 24, skin); g.fillStyle = '#3a2838'; g.beginPath(); g.arc(-36, -58, 25, Math.PI * .95, Math.PI * 2.02); g.fill(); disc(-22, -51, 3.6, '#3a2838'); limb('#e2574c', 8, -20, -34, -38 + Math.sin(T * 30) * 5, -66);
  } else {
    const air = me.air, s1 = air ? .75 : Math.sin(a), s2 = air ? -.8 : Math.sin(a + Math.PI), bob = air ? 0 : Math.abs(Math.cos(a)) * 6;
    const leg = s => { const kx = s * 24, ky = -30 - Math.max(0, s) * 10, fx = s * 34 - (s < 0 ? 14 : 0), fy = s < 0 ? -20 * -s - 5 : -5; limb(pants, 17, 0, -48 - bob, kx, ky, fx, fy); limb('#fff', 13, fx - 2, fy + 1, fx + 11, fy + 1); };
    leg(s2); limb('#dfe5f2', 12, 0, -86 - bob, -s2 * 22, -66 - bob, -s2 * 30 + 12, -54 - bob);
    box(-40, -98 - bob, 26, 46, '#ff8a4c', 10); box(-37, -80 - bob, 12, 16, '#d96a30', 4);
    leg(s1); g.save(); g.translate(0, -44 - bob); g.rotate(.13); box(-20, -56, 41, 60, shirt, 15); g.restore();
    const wag = Math.sin(T * 22) * 7; limb('#e2574c', 8, 14, -94 - bob, 2, -82 - bob + wag * .3, -26, -86 - bob + wag, -46, -84 - bob - wag);
    disc(9, -118 - bob, 25, skin); g.fillStyle = '#3a2838'; g.beginPath(); g.arc(7, -124 - bob, 26, Math.PI * .92, Math.PI * 2.03); g.fill(); limb('#3a2838', 8, -8, -140 - bob, -22, -146 - bob + wag * .4);
    disc(22, -117 - bob, 3.8, '#3a2838'); if (me.dash > 0 || air) { g.fillStyle = '#c8553d'; g.beginPath(); g.arc(21, -106 - bob, 6, 0, Math.PI); g.fill(); } else limb('#c8553d', 3, 17, -106 - bob, 25, -107 - bob);
    limb(shirt, 12, 0, -86 - bob, -s1 * 24, -68 - bob, -s1 * 30 + 14, -56 - bob); disc(-s1 * 30 + 16, -54 - bob, 7, skin);
  }
  g.restore();
}
function drawOb(o) {
  const x = o.x - camX, y = floorY - o.y; if (x > W + 200 || (o.off && o.k !== 'boss')) return;
  g.save(); g.translate(x, y);
  if (!o.off && o.k !== 'mail') { g.fillStyle = '#0003'; g.beginPath(); g.ellipse(o.w / 2, o.y + 4, o.w * .62, 8, 0, 0, TAU); g.fill(); }
  if (o.k === 'mail') {
    g.translate(46, -28 + Math.sin(T * 7 + o.a) * 5); g.rotate(Math.sin(T * 5 + o.a) * .07); const f = Math.sin(T * 24 + o.a) * 13;
    for (const d of [-1, 1]) { g.fillStyle = '#dfe8ff'; g.beginPath(); g.ellipse(d * 48, -14 - f * .4, 20, 9, d * (-.5 - f * .03), 0, TAU); g.fill(); }
    box(-50, -29, 100, 58, '#fff', 9); limb('#e2574c', 5, -44, -23, 0, 2, 44, -23); text(o.s, 0, 14, 19, '#2f3a68'); disc(46, -28, 11, '#e2574c'); text('!', 46, -27, 16, '#fff');
  } else if (o.k === 'boss') {
    g.translate(0, o.y); const X = 58; // 主管站在旁邊，手和文件夾伸出來擋在頭的高度
    limb('#3c3550', 20, X - 12, -70, X - 14, -6); limb('#3c3550', 20, X + 14, -70, X + 16, -6); limb('#1d1a2c', 14, X - 18, -4, X - 30, -4); limb('#1d1a2c', 14, X + 12, -4, X, -4);
    box(X - 34, -156, 70, 96, '#4a5a86', 20); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X - 18, -156); g.lineTo(X + 10, -156); g.lineTo(X - 6, -116); g.fill(); limb('#ffc34d', 8, X - 6, -148, X - 6, -118);
    disc(X - 4, -184, 32, '#f0bd94'); g.fillStyle = '#5b5566'; g.beginPath(); g.arc(X, -190, 33, Math.PI * 1.05, Math.PI * 2.1); g.fill(); limb('#5b5566', 6, X - 26, -196, X - 12, -192); disc(X - 18, -184, 4, '#2a2340'); g.fillStyle = '#8a3b3b'; g.beginPath(); g.ellipse(X - 20, -168, 7, 5 + Math.sin(T * 16) * 3, 0, 0, TAU); g.fill();
    limb('#4a5a86', 17, X - 8, -138, X - 40, -126); g.save(); g.translate(X - 52, -122); g.rotate(-.1 + Math.sin(T * 9) * .06); box(-26, -36, 44, 68, '#ffd98a', 5); box(-20, -28, 32, 50, '#fff', 3); for (let i = 0; i < 4; i++) box(-15, -20 + i * 11, 22, 4, '#a9b3cc'); g.restore();
    bubble(o.s, X - 4, -262);
  } else if (o.sc === 2) {
    if (o.k === 'low') { box(0, -58, 64, 58, '#ff8a4c', 8); box(0, -40, 64, 12, '#fff'); box(-6, -8, 76, 8, '#d96a30', 3); disc(32, -66, 9, T * 4 % 2 < 1 ? '#ffe28a' : '#c98a3a'); }
    else if (o.k === 'tall') { for (let i = 0; i < 3; i++) box(-4 + i * 3, -34 - i * 32, 66 - i * 4, 31, ['#c98f5c', '#b87c4a', '#d6a06e'][i], 4), box(24 + i * 2, -34 - i * 32, 10, 31, '#f0d8a8'); }
    else { // 外送機車
      for (const X of [16, 86]) { disc(X, -16, 17, '#22202e'); disc(X, -16, 8, '#8d8fa4'); } g.fillStyle = '#3f9e8f'; g.beginPath(); g.roundRect(6, -48, 86, 26, 12); g.fill(); limb('#3f9e8f', 10, 14, -36, 4, -74); limb('#22202e', 7, -4, -76, 12, -78); box(56, -92, 46, 44, '#e2574c', 7); text('外送', 79, -70, 17, '#fff'); disc(0, -56, 7, '#fff3c0'); limb('#5b78c4', 17, 42, -48, 34, -84); limb('#5b78c4', 10, 34, -80, 10, -72); disc(30, -104, 19, '#ffc34d'); box(12, -106, 16, 12, '#2c3350', 5);
    }
  } else if (o.k === 'low') { // 會自己轉的辦公椅
    limb('#4a4660', 8, 32, -10, 32, -34); limb('#4a4660', 7, 8, -8, 32, -16, 56, -8); for (const X of [8, 32, 56]) disc(X, -6, 6, '#2a2838'); box(4, -44, 56, 15, '#3f9e8f', 7); g.save(); g.translate(50, -40); g.rotate(.12 + Math.sin(T * 4 + o.a) * .05); box(-4, -46, 14, 52, '#4fb5a4', 7); g.restore();
  } else if (o.k === 'tall') { if (o.sc) { box(10, -98, 42, 98, '#e8eef2', 6); box(16, -90, 30, 34, '#8fd0ea', 15); box(18, -44, 26, 14, '#4a6a80', 3); } else for (let i = 0; i < 7; i++) { g.save(); g.translate(30 + Math.sin(i * 2.4 + o.a) * 5, -7 - i * 14); g.rotate(Math.sin(i * 3 + o.a) * .05); box(-30, -7, 60, 13, i % 3 ? '#fff' : ['#ffd98a', '#9fd0e8'][i % 2], 2); g.restore(); } }
  else { // 清潔推車
    disc(20, -10, 10, '#2a2838'); disc(82, -10, 10, '#2a2838'); box(4, -58, 94, 42, '#ffc34d', 8); box(14, -78, 26, 24, '#5aa9d8', 4); limb('#8a6248', 6, 74, -56, 88, -112); limb('#fff', 14, 82, -110, 96, -112);
  }
  g.restore();
}
function drawItem(i) {
  const x = i.x - camX, y = floorY - i.y + Math.sin(T * 4 + i.x * .01) * 4;
  if (i.k === 'moon') { disc(x, y, 14, '#ffe28a'); disc(x, y, 9, '#ffc34d'); box(x - 2, y - 6, 4, 7, '#fff6d8', 2); box(x - 2, y - 2, 7, 4, '#fff6d8', 2); return; }
  g.save(); g.translate(x, y); g.rotate(Math.sin(T * 5) * .1); disc(0, 0, 50 + Math.sin(T * 8) * 4, '#ffc34d44'); limb('#e2574c', 8, 4, -30, 12, -62); g.fillStyle = '#d9a877'; g.beginPath(); g.moveTo(-25, -32); g.lineTo(25, -32); g.lineTo(18, 36); g.lineTo(-18, 36); g.fill(); box(-29, -40, 58, 12, '#fff', 5); for (const [a, b] of [[-9, 26], [2, 28], [11, 24], [-4, 16], [7, 14]]) disc(a, b, 5, '#40261c'); g.restore();
}
function paperWave() { // 被抓到越多次，後面那團工作追得越近
  if (wave < .03 && state !== 'end') return; const w = PX() * Math.min(.62, wave * .62) + (state === 'end' && !r.win ? Math.max(0, wave - 1) * 330 : 0); g.save(); g.translate(w - 130, floorY);
  box(-W * 2, -330, W * 2 + 40, 330, '#efeae0'); for (let i = 0; i < 60; i++) { g.save(); g.translate(-60 - (i * 61) % 700, -14 - (i * 97) % 330); g.rotate(Math.sin(i * 2.3 + T * 3) * .5); box(-52, -32, 104, 64, i % 5 ? '#fff' : '#ffe3a0', 4); box(-36, -14, 62, 5, '#c3c9da'); box(-36, 2, 44, 5, '#c3c9da'); g.restore(); } for (let i = 0; i < 26; i++) { g.save(); g.translate(30 + Math.sin(i * 1.9 + T * 5) * 46, -i * 13 - 6); g.rotate(Math.sin(i * 2.7 + T * 6) * .5); box(-48, -30, 96, 60, i % 4 ? '#fff' : ['#ffe3a0', '#cfe3f2'][i >> 2 & 1], 4); box(-34, -14, 58, 5, '#c3c9da'); box(-34, 0, 42, 5, '#c3c9da'); g.restore(); }
  for (const d of [0, 62]) { disc(4 + d, -224, 25, '#fff'); disc(12 + d, -222, 11, '#2a2340'); } limb('#2a2340', 9, -22, -262, 24, -250); limb('#2a2340', 9, 92, -262, 48, -250); g.fillStyle = '#a03a3a'; g.beginPath(); g.ellipse(40, -156, 42, 20 + Math.sin(T * 12) * 9, 0, 0, TAU); g.fill(); g.restore();
}
function train(x, open) {
  box(x - 60, floorY - 344, 1400, 24, '#3a3154'); box(x, floorY - 296, 1300, 290, '#eef3f6', 26); box(x, floorY - 118, 1300, 30, '#3f9e8f'); box(x, floorY - 26, 1300, 20, '#8fa1ae');
  for (let i = 0; i < 4; i++) { const X = x + 60 + i * 310; box(X + 170, floorY - 250, 120, 104, '#ffe9a8', 10); mate(X + 230, floorY - 146, i + 1, i % 2 === 0); box(X, floorY - 262, 140, 256, '#ffdf9e', 6); const o = 66 * open; box(X - o * .95, floorY - 262, 70, 256, '#cfdae1', 5); box(X + 70 + o * .95, floorY - 262, 70, 256, '#cfdae1', 5); box(X + 14 - o * .95, floorY - 240, 42, 100, '#8fd0ea', 6); box(X + 84 + o * .95, floorY - 240, 42, 100, '#8fd0ea', 6); }
}
function world() {
  const sc = scene(), p = clamp(r.t / GOAL, 0, 1);
  if (sc === 2) street(p); else { sky(p); sc ? lobby(p) : office(p); }
  ground(sc);
  const left = GOAL - r.t; let tx = null; if (left < 2.6) { tx = PX() - 70 + left * speed; if (r.win) tx = PX() - 130 - Math.max(0, endT - 1) ** 2 * 900 * (endT > 1 ? -1 : 0); train(tx, r.win ? clamp(1 - (endT - .45) * 3, 0, 1) : 1); }
  for (const i of items) drawItem(i); for (const o of obs) drawOb(o);
  const hx = PX() + (r.win ? Math.max(0, endT - 1) ** 2 * 900 : 0);
  if (!(r.win && endT > .6)) { if (!me.air && !r.win) { g.fillStyle = '#0003'; g.beginPath(); g.ellipse(PX(), floorY + 4, 34, 7, 0, 0, TAU); g.fill(); } if (state !== 'end' || r.win) hero(hx, floorY - me.y - (r.win ? 6 : 0)); else hero(PX(), floorY); }
  for (const f of fx) { g.save(); g.globalAlpha = clamp(f.l * 3, 0, 1); g.translate(f.x - camX, floorY - f.y); g.rotate(f.a + T * 3); box(-f.z / 2, -f.z / 2, f.z, f.z, f.c, 2); g.restore(); }
  paperWave();
  for (const w of words) { g.globalAlpha = clamp((.9 - w.t) * 3, 0, 1); const z = w.z * (1 + Math.max(0, .12 - w.t) * 4), x = clamp(w.x - camX, 130, W - 130), y = floorY - w.y - 20; g.font = `800 ${z}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#1b1830'; g.strokeText(w.s, x, y); text(w.s, x, y, z, w.c, 'center', 800); } g.globalAlpha = 1;
  if (me.dash > 0) { g.globalAlpha = .5; for (let i = 0; i < 9; i++) { const y = (i * 137 + T * 60) % floorY, x = W - (T * 2600 + i * 431) % (W + 300); box(x, y, 190, 4, '#fff', 2); } g.globalAlpha = 1; }
  // 換場景：一道門掃過去
  for (const c of [SCENES[1], SCENES[2]]) { const d = Math.abs(r.t - c); if (d < .32) { g.fillStyle = '#1b1830'; const k = (r.t - c) / .32; g.fillRect(-k * W * 1.0 - (k < 0 ? 0 : 0), 0, W, H); } }
}
function hud() {
  const top = H > W ? 30 : 22, m = Math.min(59, 45 + Math.floor(r.t / GOAL * 15)), late = r.t > GOAL * .8;
  box(22, top, 158, 66, late ? '#e2574c' : '#1b1830dd', 18); text(`17:${m}`, 101, top + 34, 42, '#fff', 'center', 800);
  const bw = W - 470; box(200, top + 26, bw, 16, '#1b1830aa', 8); box(200, top + 26, Math.max(16, bw * clamp(r.t / GOAL, 0, 1)), 16, '#ffc34d', 8);
  for (const c of SCENES.slice(1)) box(200 + bw * c / GOAL - 2, top + 22, 4, 24, '#fff'); disc(200 + bw * clamp(r.t / GOAL, 0, 1), top + 34, 15, '#ff8a4c');
  for (let i = 0; i < 3; i++) { const X = W - 232 + i * 42, on = i < 3 - r.hits; g.globalAlpha = on ? 1 : .35; box(X - 15, top + 20, 30, 32, on ? '#ff8a4c' : '#1b1830', 9); box(X - 8, top + 34, 16, 12, on ? '#d96a30' : '#1b1830', 3); g.globalAlpha = 1; }
  text(mute ? '♪̸' : '♪', W - 50, top + 34, 38, mute ? '#ffffff77' : '#fff');
  if (r.t < 6.2) { const s = r.t < 3 ? '點一下：跳' : '主管擋路就往下滑'; g.globalAlpha = clamp(Math.min(r.t * 3, 3), 0, 1); bubble(s, W / 2, top + 150, '#1b1830ee', '#ffe28a'); g.globalAlpha = 1; }
}
function title() {
  const cy = H > W ? H * .2 : 130, z = H > W ? 124 : 108; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${z}px ${FONT}`; g.lineWidth = 26; g.strokeStyle = '#1b1830'; g.strokeText('準時下班', W / 2, cy); text('準時下班', W / 2, cy, z, '#ffc34d', 'center', 900);
  box(W / 2 - 270, cy + z * .62, 540, 58, '#1b1830e8', 18); text('18:00 前跳上捷運，別被工作追到', W / 2, cy + z * .62 + 30, 31, '#fff', 'center', 600);
  const y = H > W ? floorY + (H - floorY) * .34 : H - 104; text('點一下跳　往下滑滑壘　踩信彈更高', W / 2, y, 31, '#fff', 'center', 600); g.globalAlpha = .6 + .4 * Math.sin(T * 5); text('點一下開始', W / 2, y + 58, 40, '#ffc34d', 'center', 800); g.globalAlpha = 1;
}
function endCard() {
  if (endT < (r.win ? 2 : .9)) return; const k = clamp((endT - (r.win ? 2 : .9)) * 4, 0, 1), w = Math.min(W - 60, 640), h = 560, x = (W - w) / 2, y = Math.max(16, (H - h) / 2 - (H > W ? 60 : 0)) + (1 - k) * 60; g.globalAlpha = k; g.fillStyle = '#0f1022aa'; g.fillRect(0, 0, W, H);
  box(x, y, w, h, '#fff6e4', 30); box(x, y, w, 96, r.win ? '#3f9e8f' : '#5b5a86', 30); box(x, y + 60, w, 36, r.win ? '#3f9e8f' : '#5b5a86'); text(r.win ? '18:00 準時下班' : `17:${45 + Math.floor(r.t / GOAL * 15)} 被抓回去了`, W / 2, y + 50, 42, '#fff', 'center', 800);
  text(isNew ? '新結局' : '今晚的結局', W / 2, y + 134, 26, isNew ? '#d2502f' : '#8a7c6c', 'center', 800); text(ending.n, W / 2, y + 190, 54, '#2a2340', 'center', 900); text(ending.d, W / 2, y + 246, 27, '#5c5166', 'center', 500);
  [['已讀不回', r.read], ['撿到時間', r.moons], ['珍奶', r.boba]].forEach(([a, b], i) => { const X = x + w * (i * 2 + 1) / 6; text(b, X, y + 320, 52, '#d2502f', 'center', 900); text(a, X, y + 364, 24, '#8a7c6c', 'center', 600); });
  const n = ENDINGS.length, gap = Math.min(44, (w - 80) / n); ENDINGS.forEach((e, i) => { const X = W / 2 + (i - (n - 1) / 2) * gap; disc(X, y + 420, 13, seen.includes(e.id) ? '#ffc34d' : '#e2d6c2'); }); text(`結局 ${seen.length}／${n}`, W / 2, y + 456, 23, '#8a7c6c', 'center', 600);
  text('點一下再跑一次', W / 2, y + 514, 36, '#2a2340', 'center', 800); g.globalAlpha = 1;
}
function draw() {
  g.setTransform(S, 0, 0, S, 0, 0); g.save(); if (shake > 0) g.translate(rnd(-14, 14) * shake, rnd(-10, 10) * shake); world(); g.restore();
  if (state === 'title') title(); else if (state === 'play') hud(); else endCard();
}

/* ---------- 操作 ---------- */
function press() {
  audio();
  if (state === 'title') { reset(); state = 'play'; return; }
  if (state === 'end') { if (endT > (r.win ? 2.5 : 1.4)) { reset(); state = 'play'; } return; }
  jump();
}
let sy = 0, slid = false;
cv.addEventListener('pointerdown', e => {
  const X = e.clientX / innerWidth * W, Y = e.clientY / innerHeight * H;
  if (state === 'play' && X > W - 90 && Y < 120) { mute = !mute; store.set('mute', mute); audio(); return; }
  sy = e.clientY; slid = false; press();
});
cv.addEventListener('pointermove', e => { if (state === 'play' && !slid && e.buttons && e.clientY - sy > 26) { slid = true; me.held = false; duck(); } });
addEventListener('pointerup', () => me.held = false); addEventListener('pointercancel', () => me.held = false);
addEventListener('keydown', e => { if (e.repeat) return; if ([' ', 'ArrowUp', 'w', 'Enter'].includes(e.key)) { e.preventDefault(); press(); } if (['ArrowDown', 's'].includes(e.key) && state === 'play') { e.preventDefault(); duck(); } });
addEventListener('keyup', e => { if ([' ', 'ArrowUp', 'w', 'Enter'].includes(e.key)) me.held = false; });
let last = 0;
function loop(n) { const dt = Math.min(.034, (n - last) / 1000 || 0); last = n; if (!window.PAUSE) { let left = dt; while (left > 0) { update(Math.min(left, 1 / 90)); left -= 1 / 90; } music(); draw(); } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
