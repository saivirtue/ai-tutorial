// 快戰：操作、介面、主迴圈。規則在 rules.js，畫面在 view.js，電腦對手在 ai.js。
import * as R from './rules.js';
import { Field } from './view.js';
import { newMind, think, LEVEL } from './ai.js';
import { sound } from '../sound.js';
const $ = id => document.getElementById(id), PREF = 'ember-quick-pref', pref = { lv: 0, n: 0, snd: true, taught: false };
try { Object.assign(pref, JSON.parse(localStorage.getItem(PREF))); } catch { /* 存不了也能玩 */ } const save = () => { try { localStorage.setItem(PREF, JSON.stringify(pref)); } catch { /* 沒差 */ } };
// 兵種徽章：跟大地圖同一套圖和顏色
const UI = { shield: ['#3f7fe8', 'M12 2L20 5V11C20 17 16 20.5 12 22.5C8 20.5 4 17 4 11V5Z'], bow: ['#c98a08', 'M12 .5L16 6H13.2V13H19C18 10.5 16.5 8.5 14.5 7.5L16.5 5.5C20 7.5 22 11 22.5 15.3H13.2V23.5H10.8V15.3H1.5C2 11 4 7.5 7.5 5.5L9.5 7.5C7.5 8.5 6 10.5 5 13H10.8V6H8Z'], axe: ['#d93a26', 'M4.8 23L2 20.3L14 6L17 8.7ZM10.5 5C13.5 .5 19 .3 23.5 5C24.5 10 23 14.5 19.5 18C19.3 13.5 16.5 10 10.5 9Z'], hero: ['#8a4fd0', 'M3 20V8L7.5 12L12 4L16.5 12L21 8V20Z'] }, UP = Object.fromEntries(Object.entries(UI).map(([k, v]) => [k, new Path2D(v[1])]));
const badge = k => `<svg class="ub" viewBox="-5 -5 34 34" aria-hidden="true" style="background:${UI[k][0]}"><path d="${UI[k][1]}"/></svg>`, FL = '<svg viewBox="0 0 24 26" aria-hidden="true"><path d="M12 1c1 5 7 8 7 15a7 7.500 0 0 1-14 0c0-4 2-5 3-8 2 1 3 3 3 5 1-3 2-7 1-12z"/></svg>', HEX = { keep: '#ff9a45', bone: '#54e07a', orc: '#ff6ab0' };
let S = null, V = null, mind = null, on = false, paused = true, acc = 0, uiT = 0, selT = 0, fightT = -9, taps = 0, W = 0, H = 0;
const ui = { sel: new Set(), marks: [], last: new Map(), aim: null }, mine = () => S.squads.filter(q => q.own === 0), ov = $('ov'), cx = ov.getContext('2d'), nameOf = q => q.k === 'hero' ? R.HERO[q.fac] : R.UNIT[q.k].n;
const PLACE = { p: '左邊火台', o: '中間火台', P: '右邊火台' };

// ---------- 訊息 ----------
function say(t, c = '', sec = 2.4) { const d = document.createElement('div'); d.className = c; d.textContent = t; const box = $('say'); while (box.children.length > 1) box.firstChild.remove(); box.append(d); setTimeout(() => d.remove(), sec * 1000); }
let hinted = ''; function hint(t) { if (t === hinted) return; hinted = t; $('hint').textContent = t; $('hint').classList.toggle('on', !!t); resize(); }
function teach() { // 第一場：一次只教一步
  if (pref.taught) return hint(''); const go = ui.sel.size;
  if (!taps) return hint(go ? '再點中間的火台，他們就會過去搶' : '點下面任何一個頭像，選一隊'); const posts = S.sites.some(s => s.k === 'spot' && s.own === 0);
  if (taps < 3) return hint(go ? '點一座火台，或山口的空地' : '很好。其他隊也派出去，要佔到兩座火台'); if (S.t > 12 && !posts && S.t < 70) return hint('派一隊去山口的空地圈圈，會自己蓋據點'); hint(''); if (S.t > 40) { pref.taught = true; save(); }
}
function events() {
  for (const e of S.ev) { const me = e.own === 0, s = e.s && R.site(S, e.s), q = e.q && R.squad(S, e.q);
    if (e.t === 'cap') { V.wave(s.x, s.z, 6, parseInt(HEX[S.fac[e.own]].slice(1), 16), .8); V.burst(s.x, 2, s.z, 24, parseInt(HEX[S.fac[e.own]].slice(1), 16), 6, .4); say(me ? `佔下${PLACE[e.s]}${R.ready(S, 0) === 2 ? '，開始集火' : ''}` : `${PLACE[e.s]}被搶走了`, me ? 'good' : 'bad'); sound.play('ignite', .6); me ? sound.jing('lit', .6) : sound.jing('lost', .5, 6); }
    if (e.t === 'built') { V.burst(s.x, 1, s.z, 20, 0xd8b080, 5, .5); sound.play('power1', .4); if (me) say('據點蓋好了：補兵、擋路，集火更快', 'good'); else say('對手蓋了一座據點', 'bad'); }
    if (e.t === 'razed') { V.burst(s.x, 1.5, s.z, 36, 0xb09a80, 7, .7); V.shake = .3; sound.play('doom0', .5); say(me ? '我們的據點被拆了' : '拆掉對手的據點', me ? 'bad' : 'good'); }
    if (e.t === 'fire') { sound.play('whoosh0', .8); sound.jing('alarm', .5); say(me ? '集滿了，燒過去！' : '對手集滿了，火要燒過來了！', (me ? 'good' : 'bad') + ' big'); }
    if (e.t === 'burn') { const h = R.site(S, e.own ? 'h' : 'H'), c = parseInt(HEX[S.fac[e.own]].slice(1), 16); V.burst(h.x, 3, h.z, 70, c, 11, .8); V.wave(h.x, h.z, 11, c, 1); V.wave(h.x, h.z, 7, 0xffffff, .6); V.shake = .7; sound.play('doom0', .9); }
    if (e.t === 'weak' && me) { say(`${nameOf(q)}撐不住，退回去補兵`); } if (e.t === 'down') { V.burst(e.x, 1, e.z, 14, 0xffa050, 4); sound.play('bone0', .5); say(me ? `${nameOf(q)}倒下了，${R.C.back} 秒後回來` : `打倒對手的${nameOf(q)}`, me ? 'bad' : 'good'); }
    if (e.t === 'late') say('時間到！火燒得更快，先領先的就贏', 'bad big', 3.5); if (e.t === 'end') finish(); }
  S.ev.length = 0;
}
// ---------- 開始、結束 ----------
const show = id => { for (const k of ['title', 'menu', 'end']) $(k).classList.toggle('on', k === id); };
function start() { pref.n++; save(); const foe = pref.n % 2 ? 'bone' : 'orc'; V.clear(); S = R.newGame(Date.now() & 0xffffff, ['keep', foe], { power: [1, LEVEL[pref.lv].power] }); mind = newMind(1, pref.lv); mind.cd = [7, 4, 2][pref.lv]; ui.sel.clear(); ui.last.clear(); ui.marks = []; ui.aim = null; taps = 0; hinted = ' '; fightT = -9; acc = 0; $('foeN').textContent = R.FAC[foe]; $('top').style.setProperty('--c', HEX[foe]); on = true; paused = false; document.body.classList.add('play'); $('say').textContent = ''; show(''); teach(); resize(); refresh(); sound.begin('keep', foe, false); }
function demo() { on = false; paused = true; S = R.newGame(3); V.clear(); ui.sel.clear(); document.body.classList.remove('play'); show('title'); resize(); }
function finish() { const w = S.over.win === 0, [a, b] = S.side, sec = Math.round(S.over.t); on = false; ui.sel.clear(); hint(''); sound.end(w); setTimeout(() => { if (on || !S.over) return; document.body.classList.remove('play'); $('endT').textContent = w ? '你贏了' : '這場輸了'; $('endP').textContent = (S.over.why === 'burn' ? (w ? '對方的大篝火熄了。' : '我方的大篝火熄了。') : w ? '時間到，你的大篝火燒得比較旺。' : '時間到，對方的大篝火燒得比較旺。') + `打了 ${Math.floor(sec / 60)} 分 ${sec % 60} 秒。`;
  $('endD').innerHTML = [['', '你', '對手'], ['燒中對方', a.stat.fire, b.stat.fire], ['佔下火台', a.stat.cap, b.stat.cap], ['蓋據點', a.stat.post, b.stat.post], ['打倒隊伍', a.stat.kill, b.stat.kill]].map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd><dd>${r[2]}</dd>`).join(''); show('end'); }, 2600); }
function pause(v) { if (!on) return; paused = v; show(v ? 'menu' : ''); sound.sleep(v); }

// ---------- 點擊 ----------
function target(x, y) { // 手指點到哪：先看有沒有靠近火台、據點、大篝火，沒有就是那塊地
  let b = null, bd = 1e9; for (const s of S.sites) { const p = V.proj(s.x, s.k === 'fire' ? 1 : .5, s.z), d = Math.hypot(p.x - x, (p.y - y) * 1.15), r = s.k === 'home' ? 60 : 50; if (d < r && d < bd) { b = s; bd = d; } }
  if (b) return { x: b.x, z: b.z, id: b.id }; const g = V.pick(x, y); return { x: Math.max(-14, Math.min(14, g.x)), z: Math.max(-19, Math.min(19, g.z)), id: null };
}
function squadAt(x, y) { let b = null, bd = 42; for (const q of mine()) { if (q.dead > 0) continue; const p = V.proj(q.x, 1.5, q.z), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { b = q; bd = d; } } return b; }
function pickSq(id, only) { const q = R.squad(S, id); if (q.dead > 0) return say(`${nameOf(q)}還沒回來`); if (only) { ui.sel.clear(); ui.sel.add(id); } else ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id); selT = 0; sound.play('click0', .4); refresh(); teach(); }
function send(ids, t) { if (t.id === 'H') return say('不用走過去，佔兩座火台就會自動燒它'); R.order(S, 0, ids, t.id || t); for (const id of ids) ui.last.set(id, performance.now() + 3000); ui.marks.push({ x: t.x, z: t.z, t: 0 }); ui.sel.clear(); taps++; sound.play('coins0', .35); refresh(); teach(); }
const cv = $('cv'); let drag = null;
cv.addEventListener('pointerdown', e => { sound.init('keep'); if (!on || paused || drag) return; drag = { id: e.pointerId }; if (ui.sel.size) ui.aim = target(e.clientX, e.clientY); });
cv.addEventListener('pointermove', e => { if (drag?.id === e.pointerId && ui.aim) { ui.aim = target(e.clientX, e.clientY); selT = 0; } });
cv.addEventListener('pointerup', e => { if (drag?.id !== e.pointerId) return; drag = null; ui.aim = null; if (!on || paused) return; if (ui.sel.size) return send([...ui.sel], target(e.clientX, e.clientY)); const q = squadAt(e.clientX, e.clientY); q ? pickSq(q.id, true) : say('先點下面的頭像，再點這裡'); });
for (const k of ['pointercancel', 'lostpointercapture']) cv.addEventListener(k, e => { if (drag?.id === e.pointerId) drag = ui.aim = null; });
// 頭像：點一下選，再點別隊就一起選；也可以直接從頭像拖到地圖上
const heads = []; function makeHeads() { const box = $('heads'); R.KINDS.forEach((k, i) => { const b = document.createElement('button'); b.className = 'head'; b.style.setProperty('--u', UI[k][0]); b.innerHTML = `${badge(k)}<b></b><small></small><u><i></i></u>`; b.prepend(V.face({ shield: 'shieldkeep', bow: 'bowkeep', axe: 'axekeep', hero: 'hkeepkeep' }[k])); b.querySelector('b').textContent = k === 'hero' ? R.HERO.keep : R.UNIT[k].n; box.append(b); heads.push({ b, sm: b.querySelector('small'), bar: b.querySelector('i') }); let p = null; const id = i + 1;
  b.addEventListener('pointerdown', e => { sound.init('keep'); if (!on || paused) return; p = { x: e.clientX, y: e.clientY, far: false }; b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointermove', e => { if (!p) return; if (!p.far && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 22) { p.far = true; if (!ui.sel.has(id)) pickSq(id); } if (p.far && ui.sel.size) { selT = 0; ui.aim = e.clientY < $('dock').getBoundingClientRect().top ? target(e.clientX, e.clientY) : null; } });
  b.addEventListener('pointerup', e => { const d = p; p = null; if (!d || !on || paused) return; if (!d.far) return pickSq(id); const a = ui.aim; ui.aim = null; if (a && ui.sel.size) send([...ui.sel], a); }); b.addEventListener('pointercancel', () => { p = ui.aim = null; });
  b.addEventListener('click', e => { if (!e.detail && on && !paused) pickSq(id); }); }); } // 鍵盤
addEventListener('keydown', e => { if (!on) return; if (e.key === 'Escape') return ui.sel.size ? (ui.sel.clear(), refresh()) : pause(!paused); if (!paused && '1234'.includes(e.key)) pickSq(+e.key); });

// ---------- 畫面上的字 ----------
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function refresh() {
  for (const [o, p, b] of [[0, 'myP', 'myB'], [1, 'foeP', 'foeB']]) { const s = S.side[o], n = R.ready(S, o), P = $(p); if (P.children.length !== R.C.hits) P.innerHTML = FL.repeat(R.C.hits); [...P.children].forEach((x, i) => x.classList.toggle('off', i >= s.hits)); const B = $(b); B.firstChild.style.width = s.charge * 100 + '%'; B.lastChild.textContent = n < 2 ? `火台 ${n}／2` : n > 2 ? '集火加快' : '集火中'; B.classList.toggle('hot', n > 1); }
  const left = R.C.limit - S.t; $('clock').textContent = left > 0 ? mmss(Math.ceil(left)) : '加時'; $('clock').classList.toggle('late', left < 30);
  mine().forEach((q, i) => { const h = heads[i], [k, t] = R.doing(S, q); h.b.classList.toggle('on', ui.sel.has(q.id)); h.b.setAttribute('aria-pressed', ui.sel.has(q.id)); h.b.classList.toggle('hit', q.dead <= 0 && S.t - q.hurt < .9); h.b.classList.toggle('dead', q.dead > 0); if (h.sm.textContent !== t) h.sm.textContent = t; h.bar.style.width = q.hp / q.max * 100 + '%'; h.bar.classList.toggle('low', q.hp < q.max * .4); });
  $('slow').classList.toggle('on', on && !paused && ui.sel.size > 0);
}
function overlay() {
  const d = ov.width / W; cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, W, H); if (!on) return; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const bar = (x, y, w, k, c, h = 5) => { cx.fillStyle = '#000b'; cx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); cx.fillStyle = c; cx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, k)), h); }, text = (t, x, y, c = '#fff', f = '700 12.5px') => { cx.font = f + ' "PingFang TC",system-ui,sans-serif'; cx.lineWidth = 3.5; cx.strokeStyle = '#000c'; cx.strokeText(t, x, y); cx.fillStyle = c; cx.fillText(t, x, y); };
  for (const s of S.sites) { const p = V.proj(s.x, 0, s.z + (s.k === 'fire' ? 4.3 : 3.4)); if (s.k === 'fire') { const a = Math.abs(s.cap), moving = s.own < 0 ? a > .02 : a < .99; if (s.war) text('爭奪中', p.x, p.y + 1, '#ffe9a8'); else if (moving) bar(p.x, p.y, 46, a, HEX[S.fac[s.cap < 0 ? 1 : 0]], 6); }
    if (s.k === 'spot') { if (s.own >= 0) { if (s.hp < R.C.postHp - 1) bar(p.x, p.y, 42, s.hp / R.C.postHp, HEX[S.fac[s.own]]); } else if (s.build > 0) bar(p.x, p.y, 42, s.build / R.C.build, HEX[S.fac[s.by]]); else if (ui.sel.size && s.z > 0) text('蓋據點', p.x, p.y, '#ffe6b0'); } }
  const L = S.squads.filter(R.live).map(q => { const p = V.proj(q.x, q.k === 'hero' ? 5.6 : 4.3, q.z); return { q, x: Math.max(14, Math.min(W - 14, p.x)), y: p.y }; }); for (let n = 0; n < 3; n++) for (const a of L) for (const b of L) if (a !== b && Math.abs(a.x - b.x) < 25 && Math.abs(a.y - b.y) < 29) { const s = a.x < b.x || a.x === b.x && a.q.id < b.q.id ? -1 : 1, k = (25 - Math.abs(a.x - b.x)) / 4; a.x += s * k; b.x -= s * k; }
  for (const { q, x, y } of L) { const sel = ui.sel.has(q.id), r = sel ? 13 : 10.5; cx.beginPath(); if (q.own) { cx.moveTo(x, y - r - 3); cx.lineTo(x + r + 3, y); cx.lineTo(x, y + r + 3); cx.lineTo(x - r - 3, y); cx.closePath(); } else cx.arc(x, y, r + 1, 0, 7); cx.fillStyle = UI[q.k][0]; cx.fill(); cx.lineWidth = sel ? 3.5 : 2.2; cx.strokeStyle = sel ? '#fff3cf' : HEX[q.fac]; cx.stroke(); const k = r / 15; cx.save(); cx.translate(x - 12 * k, y - 12 * k); cx.scale(k, k); cx.fillStyle = '#fff'; cx.fill(UP[q.k]); cx.restore(); bar(x, y + r + 4, 26, q.hp / q.max, q.hp < q.max * .4 ? '#ff6a4d' : q.own ? HEX[q.fac] : '#86d06c', 4); if (q.mode === 'back' && !q.own) text('退', x + r + 8, y - r, '#ffe6b0', '700 12px'); }
}
function music() { const war = S.t < fightT, f = S.fac[1], n = R.ready(S, 0); sound.mix(war ? { ['s_war_' + f]: .75, amb_fire: .05 } : { s_day_keep: .9, s_grow_keep: n > 1 ? .7 : 0, amb_fire: .08 }, war ? .5 : 1.4); }
function resize() {
  W = innerWidth; H = innerHeight; const d = Math.min(3, devicePixelRatio || 1); if (ov.width !== Math.round(W * d) || ov.height !== Math.round(H * d)) { ov.width = Math.round(W * d); ov.height = Math.round(H * d); } if (!V) return;
  const t = $('top').offsetHeight, b = $('dock').offsetHeight - ($('hint').offsetHeight ? $('hint').offsetHeight + 7 : 0), k = [W, H, t, b].join(); if (k !== resize.k) { resize.k = k; V.resize(W, H, { t: t - 2, b: b - 2 }); } // 提示出現時不重排地圖
}
// ---------- 主迴圈 ----------
function frame(dt) {
  if (on && !paused) { const slow = ui.sel.size > 0; if (slow && (selT += dt) > 9 && !ui.aim) { ui.sel.clear(); refresh(); } acc += dt * (slow ? .3 : 1); while (acc >= .05 && on) { acc -= .05; think(S, mind, .05); R.step(S, .05); events(); if (S.squads.some(q => q.act === 'hit')) fightT = S.t + 3; }
    for (const id of [...ui.sel]) if (R.squad(S, id).dead > 0) ui.sel.delete(id); for (const [id, t] of ui.last) if (performance.now() > t) ui.last.delete(id); if (on && Math.random() < dt * 3 && S.squads.some(q => q.act === 'hit')) sound.play(['sword0', 'sword1', 'clash0', 'thud0'][Math.random() * 4 | 0], .22, 1, .25); }
  for (const m of ui.marks) m.t += dt; ui.marks = ui.marks.filter(m => m.t < .6);
  if ((uiT += dt) > .15) { uiT = 0; if (on) { refresh(); teach(); if (!paused) music(); } }
  V.draw(S, paused && on ? 0 : dt, ui); overlay();
}
async function boot() {
  V = new Field(cv); sound.set(pref.snd); $('lv').innerHTML = LEVEL.map((l, i) => `<button data-i="${i}">${l.n}</button>`).join(''); const lab = () => { [...$('lv').children].forEach((b, i) => { b.classList.toggle('on', i === pref.lv); b.setAttribute('aria-pressed', i === pref.lv); }); $('bSnd').textContent = '聲音：' + (pref.snd ? '開' : '關'); }; lab();
  $('lv').onclick = e => { const i = e.target.dataset.i; if (i) { pref.lv = +i; save(); lab(); } }; $('bGo').onclick = $('bAgain').onclick = () => { sound.init('keep'); start(); }; $('bPause').onclick = () => pause(true); $('bBack').onclick = () => pause(false); $('bSnd').onclick = () => { pref.snd = !pref.snd; sound.set(pref.snd); save(); lab(); }; $('bQuit').onclick = () => { sound.sleep(false); sound.mix({}, .3); demo(); }; $('bHome').onclick = demo; $('aBig').hidden = !/quick\.html$/.test(location.pathname);
  addEventListener('resize', resize); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (on && !paused) pause(true); else sound.sleep(true); } else if (!on) sound.sleep(false); }); document.addEventListener('gesturestart', e => e.preventDefault()); resize();
  try { await V.load(k => { $('bGo').textContent = `載入中 ${Math.round(k * 100)}%`; }); } catch (e) { console.error(e); $('bGo').textContent = '載入失敗，點這裡重試'; $('bGo').disabled = false; $('bGo').onclick = () => location.reload(); return; }
  makeHeads(); demo(); $('bGo').textContent = '開始'; $('bGo').disabled = false; let t0 = performance.now(); if (location.hash === '#test') { window.T = { get S() { return S; }, V, R, ui, frame, start, send, think, newMind, proj: (...a) => V.proj(...a) }; return frame(.016); }
  const loop = t => { requestAnimationFrame(loop); const dt = Math.min(.1, (t - t0) / 1000); t0 = t; try { frame(dt); } catch (e) { if (!loop.e) console.error(loop.e = e); } }; requestAnimationFrame(loop);
}
boot();
