// 火線：操作、介面、主迴圈。規則在 rules.js，畫面在 view.js，電腦對手在 ai.js。
import * as R from './rules.js';
import { Field, POS } from './view.js';
import { LEVEL, pilot, act } from './ai.js';
import { sound } from '../sound.js';
const $ = id => document.getElementById(id), PREF = 'ember-glow-pref', pref = { lv: 0, n: 0, snd: true, taught: false };
try { Object.assign(pref, JSON.parse(localStorage.getItem(PREF))); } catch { /* 存不了也能玩 */ } const save = () => { try { localStorage.setItem(PREF, JSON.stringify(pref)); } catch { /* 沒差 */ } };
const HEX = { keep: '#ff9a45', bone: '#54e07a', orc: '#ff6ab0' }, NAME = { bone: '骷髏', orc: '獸人' }, { N, C } = R, num = f => f <= 0 ? 0 : Math.max(1, Math.round(f));
let S = R.newState(), V = null, on = false, paused = true, acc = 0, fast = false, foe = null, hist = [], log = [], selT = 0, uiT = 0, fightT = -9, sent = 0, W = 0, H = 0, ended = 0;
const I = { fac: ['keep', 'bone'], sel: -1, aim: -1, path: null, risk: new Uint8Array(N), war: new Set(), fell: new Set() }, seen = new Map(), marks = []; let amt = 0, full = -99, danger = []; const ov = $('ov'), cx = ov.getContext('2d');

// ---------- 訊息：發生什麼事，在哪裡 ----------
function say(t, c = '', n = -1) { const d = document.createElement('div'); d.className = c; d.textContent = t; const box = $('say'); while (box.children.length > 1) box.firstChild.remove(); box.append(d); setTimeout(() => d.remove(), 3400); if (n >= 0) marks.push({ n, t: 0, c }); }
const col = p => parseInt(HEX[I.fac[p]].slice(1), 16), short = n => R.nameOf(n);
function events(ev) { for (const e of ev) { const n = e.n, P = n >= 0 && POS[n], me = e.p === 0;
  if (e.t === 'built') { V.wave(P.x, P.z, 5, col(e.p), .8); V.burst(P.x, 1, P.z, 18, col(e.p), 5, .35); sound.play('ignite', .5); if (me) say(`${short(n)}點亮了`, 'good', n); }
  if (e.t === 'won' && n > 1) { sound.play('bone0', .5); say(me ? `${short(n)}打贏了` : `${short(n)}打輸了`, me ? 'good' : 'bad', n); if (!me) sound.jing('lost', .4, 6); }
  if (e.t === 'razed') V.burst(P.x, 1.5, P.z, 30, 0xb09a80, 6, .6);
  if (e.t === 'cut') { if (me) { say(`${short(n)}斷線了，火正在熄`, 'bad', n); sound.jing('alarm', .45, 8); } else { say(`你切斷了對方的${short(n)}`, 'good', n); sound.play('power1', .4); } }
  if (e.t === 'join' && me) say(`${short(n)}接回來了`, 'good', n);
  if (e.t === 'full' && !(full > S.t - 25)) { full = S.t; say(`${short(n)}滿 ${C.full} 份了，多的自己回家`, '', n); }
  if (e.t === 'siege') { say(me ? '對方壓到你家門口，快把火調回來' : '你壓過對方大篝火了，撐住 30 秒', me ? 'bad' : 'good', e.p); sound.jing('alarm', .5, 10); } } }
function scout() { // 對方送火出來：說清楚幾份、往哪
  for (const k of S.pk) { if (k.s !== 1 || seen.has(k.id)) continue; seen.set(k.id, 1); const fwd = k.dst > 1 && (R.D[k.dst][0] < R.D[k.from][0] || R.laneOf(k.from) !== R.laneOf(k.dst)); if (k.a >= 1.9 && fwd) say(`對方送 ${num(k.a)} 份火去${short(k.dst)}`, 'foe', k.from); } }
function worry() { // 快斷線：這座正被打或快被打，而且後面還有人靠它接著
  I.risk.fill(0); danger = []; for (let i = 2; i < N; i++) { const m = S.f[0][i]; if (m <= 0 || !S.con[0][i]) continue; let e = S.f[1][i]; for (const k of S.pk) if (k.s === 1 && (k.to === i || k.dst === i)) e += k.a; if (e > m * 1.2) { I.risk[i] = 1; if (R.hangs(S, 0, i).some(j => S.f[0][j] > 0)) danger.push(i); } } }

// ---------- 開始、結束 ----------
const show = id => { for (const k of ['title', 'menu', 'end']) $(k).classList.toggle('on', k === id); };
function board() { V.clear(); S = R.newState(); hist = []; log = []; seen.clear(); full = -99; marks.length = 0; I.sel = I.aim = -1; I.path = null; I.risk.fill(0); I.war.clear(); I.fell.clear(); acc = 0; }
function start() { pref.n++; save(); I.fac = ['keep', pref.n % 2 ? 'bone' : 'orc']; board(); foe = pilot(LEVEL[pref.lv]);
  $('foeN').textContent = NAME[I.fac[1]]; $('top').style.setProperty('--c', HEX[I.fac[1]]); sent = 0; ended = 0; fightT = -9; on = true; paused = false; document.body.classList.add('play'); $('say').textContent = ''; show(''); resize(); refresh(); sound.begin('keep', I.fac[1], false); }
function demo() { on = false; paused = true; board(); document.body.classList.remove('play'); show('title'); resize(); }
function finish() { on = false; ended = 1; pick(-1); const w = S.win, a = Math.floor(S.t / 60), b = S.t % 60; sound.end(w === 0); if (w >= 0 && !S.late) { const P = POS[1 - w]; V.burst(P.x, 2, P.z, 60, 0xffc080, 10, .7); V.shake = .6; }
  setTimeout(() => { if (on || !S.over) return; document.body.classList.remove('play'); $('endT').textContent = w === 0 ? '你贏了' : w === 1 ? '這場輸了' : '平手'; $('endP').textContent = (S.late ? `時間到，據點 ${R.held(S, 0)} 比 ${R.held(S, 1)}${R.held(S, 0) === R.held(S, 1) && w >= 0 ? '，比火的總量' : ''}。` : w === 0 ? '對方的大篝火熄了。' : '你的大篝火熄了。') + `打了 ${a} 分 ${b} 秒，你調了 ${sent} 次火。`; show('end'); chart(); }, 2400); }
function chart() { const c = $('chart'), d = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'); c.width = w * d; c.height = h * d; x.scale(d, d); const m = Math.max(6, ...log.map(Math.abs)), X = i => i / Math.max(1, log.length - 1) * w, Y = v => h / 2 - v / m * (h / 2 - 4); for (const [s, k] of [[1, 'keep'], [-1, I.fac[1]]]) { x.beginPath(); x.moveTo(0, h / 2); log.forEach((v, i) => x.lineTo(X(i), Y(s > 0 ? Math.max(0, v) : Math.min(0, v)))); x.lineTo(w, h / 2); x.fillStyle = HEX[k]; x.fill(); } x.fillStyle = '#c9b8a4'; x.fillRect(0, h / 2, w, 1); }
function pause(v) { if (!on) return; paused = v; show(v ? 'menu' : ''); sound.sleep(v); }

// ---------- 操作：點自己的據點，再點要送去的地方 ----------
const have = n => Math.floor(S.f[0][n] + .12); // 手上能送幾份整數的火
function pick(n) { I.sel = n; I.aim = -1; I.path = null; selT = 0; if (n >= 0) { const h = have(n); amt = n ? Math.max(1, h > 1 && R.hangs(S, 0, n).length ? h - 1 : h) : Math.max(1, Math.ceil(h / 2)); sound.play('click0', .4); } $('dock').classList.toggle('sel', n >= 0); document.body.classList.toggle('sel', n >= 0); refresh(); }
function order(n) { const a = I.sel, h = have(a), x = amt >= h ? S.f[0][a] : amt; if (n === 1) return say('先把火推到對方門口，比它亮就會熄', '', 1); if (R.send(S, 0, a, n, x, true)) { delete S.go[a]; sent++; marks.push({ n, t: 0, c: 'good' }); sound.play('whoosh0', .5); if (sent > 5 && !pref.taught) { pref.taught = true; save(); } } pick(-1); }
function near(x, y) { let b = -1, bd = 52; for (let i = 0; i < N; i++) { const p = V.proj(POS[i].x, .8, POS[i].z), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; b = i; } } return b; }
const aimAt = n => { I.aim = n >= 0 && n !== I.sel && n !== 1 ? n : -1; I.path = I.aim >= 0 ? R.pathOf(S, 0, I.sel, n) : null; };
const cv = $('cv'); let drag = null;
cv.addEventListener('pointerdown', e => { sound.init('keep'); if (!on || paused || drag) return; const n = near(e.clientX, e.clientY); drag = { id: e.pointerId, n, x: e.clientX, y: e.clientY, far: false, was: I.sel }; if (I.sel >= 0) aimAt(n); });
cv.addEventListener('pointermove', e => { if (drag?.id !== e.pointerId || !on || paused) return; if (!drag.far && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 24) { drag.far = true; if (drag.n >= 0 && have(drag.n) >= 1 && S.f[0][drag.n] > 0 && drag.n !== I.sel && drag.was < 0) pick(drag.n); } if (I.sel >= 0) { selT = 0; aimAt(near(e.clientX, e.clientY)); refresh(); } });
cv.addEventListener('pointerup', e => { if (drag?.id !== e.pointerId) return; const d = drag; drag = null; if (!on || paused) return; const n = near(e.clientX, e.clientY);
  if (d.far && I.sel >= 0) return n >= 0 && n !== I.sel ? order(n) : pick(d.was);
  if (I.sel >= 0) return n < 0 || n === I.sel ? pick(-1) : order(n);
  if (n < 0) return; if (have(n) >= 1) return pick(n); if (S.f[0][n] > 0) return say('這裡的火不到一份，還送不出去'); say(S.f[1][n] > 0 || n === 1 ? `那是對方的火。先點自己的據點` : '這裡沒有火。先點自己亮著的據點'); });
cv.addEventListener('pointercancel', e => { if (drag?.id === e.pointerId) { drag = null; pick(-1); } });
const setAmt = v => { if (I.sel < 0) return; amt = Math.max(1, Math.min(have(I.sel), v)); selT = 0; sound.play('click0', .3); refresh(); };
$('less').onclick = () => setAmt(amt - 1); $('more').onclick = () => setAmt(amt + 1); $('half').onclick = () => setAmt(Math.ceil(have(I.sel) / 2)); $('all').onclick = () => setAmt(99);
addEventListener('keydown', e => { if (!on) return; if (e.key === 'Escape') return I.sel >= 0 ? pick(-1) : pause(!paused); });

// ---------- 畫面上的字 ----------
// 送過去跟那裡的火打，照現在看到的算
const duel = (n, a) => { const e = S.f[1][n], m = a + S.f[0][n]; return !e ? '' : m * m > e * e * (S.own[n] === 1 ? C.def : 1) ? `，打得贏` : `，會輸`; };
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, one = v => (Math.round(v * 10) / 10).toFixed(1).replace('.0', '');
function refresh() {
  for (const [p, f, b] of [[0, 'myF', 'myB'], [1, 'foeF', 'foeB']]) { const B = $(b), x = R.press(S, p), y = R.bright(S, p), s = S.siege[p]; $(f).textContent = `${Math.round(R.total(S, p))} 份火`; B.firstChild.style.width = Math.min(100, s > 0 ? s / C.siege * 100 : 0) + '%'; B.classList.toggle('hot', s > 0); B.lastChild.textContent = s > 0 ? `${one(x)} 壓過 ${one(y)}，剩 ${Math.ceil(C.siege - s)} 秒` : x > .5 ? `大篝火 ${one(y)}，門口被壓 ${one(x)}` : `大篝火亮度 ${one(y)}`; }
  const k = R.dim(S.t); $('clock').innerHTML = `據點 <b class="m">${R.held(S, 0)}</b> 比 <b class="f">${R.held(S, 1)}</b>　` + (S.t < C.dusk ? `${mmss(C.dusk - S.t)} 後大篝火變暗` : `篝火剩 ${Math.round(k * 100)}%，${mmss(C.max - S.t)} 後比據點`); $('clock').classList.toggle('late', S.t >= C.dusk - 30);
  const a = $('ask'), t = $('tip'); let q = '', warn = false;
  if (I.sel >= 0) { const n = I.sel, h = have(n); if (h < 1) return pick(-1); amt = Math.min(amt, h); $('num').innerHTML = `${amt}<small>共 ${h} 份</small>`; $('less').disabled = amt <= 1; $('more').disabled = amt >= h; const left = S.f[0][n] - amt, L = n && left < C.lit ? R.hangs(S, 0, n).filter(j => S.f[0][j] > 0) : [];
    q = I.aim >= 0 ? `送 ${amt} 份去${short(I.aim)}${duel(I.aim, amt)}，走 ${(I.path.length - 1) * C.edge} 秒` : `從${short(n)}送到哪裡？點目的地`;
    const w = L.length ? `${short(L[0])}會斷線` : !n && left < .6 ? '家裡會空掉' : ''; if (w) { q = I.aim >= 0 ? `${q}，但${w}` : `送這麼多，${w}`; warn = true; } }
  else if (danger.length) { q = `${short(danger[0])}快被打，丟了前面會斷線`; warn = true; } else if (!pref.taught) q = sent < 1 ? '點一座自己的據點' : sent < 3 ? '很好，再送火去別的空地' : '';
  a.textContent = q; a.classList.toggle('warn', warn); t.textContent = I.sel >= 0 ? '' : q ? '' : S.siege[1] > 0 ? '門口的火別撤，撐到時間到' : '看對方哪裡亮、哪裡暗，再決定火放哪裡'; $('slow').classList.toggle('on', on && !paused && I.sel >= 0);
}
const FL = new Path2D('M12 1c1 5 7 8 7 15a7 7.5 0 0 1-14 0c0-4 2-5 3-8 2 1 3 3 3 5 1-3 2-7 1-12z');
function overlay(dt, sub) {
  const d = ov.width / W; cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, W, H); if (!on && !ended) return; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const F = ' "PingFang TC","Noto Sans TC",system-ui,sans-serif', blink = performance.now() % 700 < 420;
  const text = (t, x, y, c = '#fff', f = '800 13px') => { cx.font = f + F; cx.lineWidth = 4; cx.lineJoin = 'round'; cx.strokeStyle = '#000d'; cx.strokeText(t, x, y); cx.fillStyle = c; cx.fillText(t, x, y); };
  const badge = (x, y, v, p, big) => { const h = big ? 30 : 25, w = big ? 52 : 43; cx.beginPath(); cx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); cx.fillStyle = '#120d10e8'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = HEX[I.fac[p]]; cx.stroke(); cx.save(); cx.translate(x - w / 2 + 6, y - 9); cx.scale(.7, .7); cx.fillStyle = HEX[I.fac[p]]; cx.fill(FL); cx.restore(); cx.font = `900 ${big ? 20 : 17}px` + F; cx.fillStyle = '#fff'; cx.fillText(v, x + 8, y + 1); };
  const tag = (t, x, y, bg, fg = '#fff') => { cx.font = '800 13px' + F; const w = cx.measureText(t).width + 14; x = Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, x)); cx.beginPath(); cx.roundRect(x - w / 2, y - 11, w, 22, 6); cx.fillStyle = bg; cx.fill(); cx.fillStyle = fg; cx.fillText(t, x, y + .5); };
  for (let i = 0; i < N; i++) { const a = S.f[0][i], b = S.f[1][i], p = V.proj(POS[i].x, 0, POS[i].z + (i < 2 ? 4.3 : 3.2)), o = a > 0 ? 0 : 1, f = a || b;
    if (a > 0 && b > 0) { p.x = Math.max(48, Math.min(W - 48, p.x)); badge(p.x - 23, p.y, num(a), 0); badge(p.x + 23, p.y, num(b), 1); const win = a * a * (S.own[i] === 0 ? C.def : 1) - b * b * (S.own[i] === 1 ? C.def : 1); tag(win > 0 ? '打得贏' : '會輸', p.x, p.y + 24, win > 0 ? '#8a4512' : '#9c2a1c'); continue; }
    if (i < 2) { badge(p.x, p.y, num(S.f[i][i]), i, true); continue; } if (f > 0) { badge(p.x, p.y, num(f), o); if (!S.con[o][i]) { if (blink || o) tag(o ? '他斷線了' : '斷線！熄滅中', p.x, p.y + 24, o ? '#1d5a33' : '#c22c1a'); } else if (!o && I.risk[i]) { if (blink) tag(danger.includes(i) ? '快斷線' : '敵人要來', p.x, p.y + 24, '#ffd24a', '#241505'); } else if (S.own[i] !== o) tag(f < C.lit ? '火太少，蓋不了' : `蓋據點 ${Math.ceil(C.build - S.bl[i])}`, p.x, p.y + 24, '#3a2a22e8'); else if (S.go[i] !== undefined && !o) tag('接著前進', p.x, p.y + 24, '#3a2a22e8'); } else if (I.sel >= 0) text(S.own[i] === 0 ? '沒火了' : '空地', p.x, p.y - 4, '#e8d8c0'); }
  for (const k of S.pk) { const q = V.pkPos(k, sub), p = V.proj(q.x, 4.4, q.z); badge(Math.max(24, Math.min(W - 24, p.x)), p.y, num(k.a), k.s); if (k.eng) text('交戰', p.x, p.y - 21, '#ffe9a8'); }
  for (const m of marks) { m.t += dt; const p = V.proj(POS[m.n].x, .5, POS[m.n].z), k = m.t / 1.4; if (k < 1) { cx.beginPath(); cx.arc(p.x, p.y, 20 + k * 44, 0, 7); cx.lineWidth = 4 * (1 - k); cx.strokeStyle = m.c === 'bad' ? '#ff5a3c' : m.c === 'foe' ? HEX[I.fac[1]] : '#ffe3b5'; cx.stroke(); } } while (marks.length && marks[0].t > 1.4) marks.shift();
  for (const p of [0, 1]) if (S.siege[p] > 0) { const q = V.proj(POS[p].x, 1, POS[p].z); cx.beginPath(); cx.arc(q.x, q.y, 44, -1.571, -1.571 + 6.283 * S.siege[p] / C.siege); cx.lineWidth = 7; cx.strokeStyle = p ? '#ffb45a' : '#ff4a2c'; cx.stroke(); text(`${Math.ceil(C.siege - S.siege[p])}`, q.x, q.y - 4, '#fff', '900 26px'); }
  if (!pref.taught && I.sel < 0 && sent < 1 && !paused) { const p = V.proj(POS[R.id(1, 1)].x, 1, POS[R.id(1, 1)].z), k = performance.now() / 300; cx.beginPath(); cx.arc(p.x, p.y, 34 + Math.sin(k) * 5, 0, 7); cx.lineWidth = 4; cx.strokeStyle = '#fff3cf'; cx.stroke(); }
}
function music() { const war = S.t < fightT, f = I.fac[1]; sound.mix(war || S.siege[0] > 0 ? { ['s_war_' + f]: .75, amb_fire: .05 } : { s_day_keep: .9, s_grow_keep: S.siege[1] > 0 || R.lit(S, 0) > 4 ? .7 : 0, amb_fire: .08 }, war ? .6 : 1.6); }
function resize() { W = innerWidth; H = innerHeight; const d = Math.min(3, devicePixelRatio || 1); if (ov.width !== Math.round(W * d) || ov.height !== Math.round(H * d)) { ov.width = Math.round(W * d); ov.height = Math.round(H * d); } if (!V) return; const t = $('top').offsetHeight, b = $('dock').offsetHeight, k = [W, H, t, b].join(); if (k !== resize.k) { resize.k = k; V.resize(W, H, { t: t - 4, b: b - 4 }); } }

// ---------- 主迴圈 ----------
function tick() { hist.push(R.clone(S)); if (hist.length > 14) hist.shift(); act(S, 1, foe, k => hist[Math.max(0, hist.length - 1 - k)]); scout(); const was = S.pk.map(k => [k.id, k.eng]), ev = []; I.war.clear(); for (let i = 0; i < N; i++) if (S.f[0][i] > 0 && S.f[1][i] > 0) { I.war.add('' + i); fightT = S.t + 3; } R.step(S, ev); const ids = new Set(S.pk.map(k => k.id)); I.fell = new Set(was.filter(([i, e]) => e && !ids.has(i)).map(x => x[0])); if (S.pk.some(k => k.eng)) fightT = S.t + 3; events(ev); worry(); if (S.t % 5 === 0) log.push(R.score(S)); if (S.over) finish(); }
function frame(dt) {
  const live = on && !paused; if (live) { const slow = I.sel >= 0; if (slow && (selT += dt) > 12 && !drag) pick(-1); acc += dt * (slow ? .3 : fast ? 2 : 1); while (acc >= 1 && on) { acc -= 1; tick(); } if (S.t < fightT && Math.random() < dt * 3) sound.play(['sword0', 'sword1', 'clash0', 'thud0'][Math.random() * 4 | 0], .2, 1, .25); }
  if ((uiT += dt) > .2) { uiT = 0; if (on) { refresh(); if (!paused) music(); } } const go = paused && on ? 0 : dt * (live && I.sel >= 0 ? .4 : 1); V.draw(S, I, go, on ? Math.min(1, acc) : 0); overlay(dt, on ? Math.min(1, acc) : 0);
}
async function boot() {
  V = new Field(cv); sound.set(pref.snd); $('lv').innerHTML = LEVEL.map((l, i) => `<button data-i="${i}">${l.n}</button>`).join(''); const lab = () => { [...$('lv').children].forEach((b, i) => { b.classList.toggle('on', i === pref.lv); b.setAttribute('aria-pressed', i === pref.lv); }); $('bSnd').textContent = '聲音：' + (pref.snd ? '開' : '關'); }; lab();
  $('lv').onclick = e => { const i = e.target.dataset.i; if (i) { pref.lv = +i; save(); lab(); } }; $('bGo').onclick = $('bAgain').onclick = () => { sound.init('keep'); start(); }; $('bPause').onclick = () => pause(true); $('bBack').onclick = () => pause(false); $('bFast').onclick = () => { fast = !fast; $('bFast').textContent = fast ? '2×' : '1×'; $('bFast').classList.toggle('on', fast); }; $('bSnd').onclick = () => { pref.snd = !pref.snd; sound.set(pref.snd); save(); lab(); }; $('bQuit').onclick = () => { sound.sleep(false); sound.mix({}, .3); demo(); }; $('bHome').onclick = demo;
  addEventListener('resize', resize); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (on && !paused) pause(true); else sound.sleep(true); } else if (!on) sound.sleep(false); }); document.addEventListener('gesturestart', e => e.preventDefault()); resize();
  try { await V.load(k => { $('bGo').textContent = `載入中 ${Math.round(k * 100)}%`; }); } catch (e) { console.error(e); $('bGo').textContent = '載入失敗，點這裡重試'; $('bGo').disabled = false; $('bGo').onclick = () => location.reload(); return; }
  demo(); $('bGo').textContent = '開始'; $('bGo').disabled = false; let t0 = performance.now(); if (location.hash === '#test') { window.T = { get S() { return S; }, set S(v) { S = v; }, V, R, I, frame, start, tick, pick, order, pref, POS, get foe() { return foe; } }; return frame(.016); }
  const loop = t => { requestAnimationFrame(loop); const dt = Math.min(.1, (t - t0) / 1000); t0 = t; try { frame(dt); } catch (e) { if (!loop.e) console.error(loop.e = e); } }; requestAnimationFrame(loop);
}
boot();
