// 一場戰鬥（f1）：畫面、手感、聲音。規則在 rules.js。
// 鏡頭在三個人背後，敵人在前面。敵人每個大招都先亮出來（地上的紅圈／紅線＋頭上的倒數），你用「火」決定誰出手。
import { THREE, $, S, T, U, rand, pick, clamp, CLIPS, Char, buildArena, addProp, setTheme, teleFx, dropFx, ringFx, burst, flash, floatT, smp, voice, duck, setDrone, camUpdate, project, scene, cam, hemi } from './engine.js?v=f1b';
import { newGame, step, use, canUse, snipeTarget, liveE, liveP, SKILL, FOE, WAVES, E_MAX, WEAK } from './rules.js?v=f1b';

const CX = 4.5 * T;
const PPOS = { gren: [CX, 8.85 * T], fia: [CX - 0.95 * T, 9.55 * T], al: [CX + 0.95 * T, 9.55 * T] };
const Q = new URLSearchParams(location.search), CAM = { p: +Q.get('cp') || 48, d: +Q.get('cd') || 23, y: +Q.get('cy') || 8.25, w: +Q.get('cw') || 3 };
// 第一波：兩個骷髏在前、弓手和抄寫者在後；第二波：重兵在中間、骷髏在左、弓手在右後
const HOME = [[CX - 0.95 * T, 7.0 * T], [CX + 0.95 * T, 7.0 * T], [CX - 1.35 * T, 5.9 * T], [CX + 1.35 * T, 5.8 * T], [CX, 6.4 * T], [CX - 1.6 * T, 7.0 * T], [CX + 0.9 * T, 5.6 * T]];
const MELEE = [[CX - 0.8 * T, 7.85 * T], [CX + 0.8 * T, 7.85 * T], [CX - 1.5 * T, 7.5 * T], [CX + 1.5 * T, 7.5 * T]], BRUTE_AT = [CX, 7.5 * T];
const LOOK = { gren: { model: 'npc', w: 'h_axe_1handed', sh: 'w_shield_large_a', col: '#ffcf6b', n: '葛倫' }, fia: { model: 'h_rogue', w: 'h_crossbow', col: '#9fe08a', n: '菲雅' }, al: { model: 'h_mage', w: 'h_staff', col: '#ff9a5a', n: '阿爾' } };
const FLOOK = { minion: { model: 'skel_minion', sc: 1.2 }, archer: { model: 'skel_rogue', sc: 1.2, w: 'w_crossbow' }, scribe: { model: 'skel_mage', sc: 1.2, w: 'w_staff', tint: 0x9ab0ff }, brute: { model: 'skel_warrior', sc: 1.65, w: 'w_axe', sh: 'w_shield_large_a', tint: 0xd8c0b0 } };
const VO = { gren: 'g', al: 'a', fia: 'f' };

let focusF = null, bothN = 0, G = null, vis = [], ts = 1, slowT = 0, later = [], intro = 0, endT = 0, onEnd = null, stats = null, tracers = [], bubbles = [];
const learn = (() => { try { return JSON.parse(localStorage.getItem('ember-f1b-learn') || '{}'); } catch (e) { return {}; } })();
const learned = k => { if (learn[k]) return; learn[k] = 1; try { localStorage.setItem('ember-f1b-learn', JSON.stringify(learn)); } catch (e) { /* 沒差 */ } };

// ---------- 發光（沒有 bloom，用疊加的光點代替） ----------
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.75)'); r.addColorStop(0.5, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const glows = [];
function glow(x, h, y, col, size, life, o = {}) {
  let s = glows.find(g => !g.sp.visible);
  if (!s) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.frustumCulled = false; scene.add(sp); s = { sp }; glows.push(s); }
  s.sp.material.color.setHex(col); s.sp.visible = true; Object.assign(s, { x, h, y, size, life, max: life, vx: o.vx || 0, vy: o.vy || 0, vh: o.vh || 0, grow: o.grow || 0, keep: !!o.keep, op: o.op || 1 }); upGlow(s, 0); return s;
}
function upGlow(s, dt) {
  if (!s.keep) s.life -= dt; if (s.life <= 0) { s.sp.visible = false; return; }
  s.x += s.vx * dt; s.y += s.vy * dt; s.h += s.vh * dt; const k = s.keep ? 1 : s.life / s.max, sz = s.size * (1 + s.grow * (1 - k));
  s.sp.position.set(s.x * U, s.h, s.y * U); s.sp.scale.set(sz, sz, 1); s.sp.material.opacity = Math.min(1, k * 1.6) * s.op;
}
// 飛行物：光球從 a 飛到 b，拖一條尾巴
const shots = [];
function shoot(a, b, col, dur, size = 0.5, arc = 0.6, h0 = 1.4) { shots.push({ a: [a.x, a.y], b, col, t: 0, dur, size, arc, h0, g: glow(a.x, h0, a.y, col, size, 9, { keep: true }) }); }
function upShots(dt) {
  for (const s of shots) { s.t += dt / s.dur; const k = Math.min(1, s.t), bx = s.b.x, by = s.b.y, x = s.a[0] + (bx - s.a[0]) * k, y = s.a[1] + (by - s.a[1]) * k, h = s.h0 + Math.sin(k * Math.PI) * s.arc;
    s.g.x = x; s.g.y = y; s.g.h = h; upGlow(s.g, 0); if (Math.random() < 0.8) glow(x, h, y, s.col, s.size * 0.6, 0.22); if (k >= 1) { s.g.keep = false; s.g.life = 0.05; s.done = true; } }
  for (let i = shots.length - 1; i >= 0; i--) if (shots[i].done) shots.splice(i, 1);
}
const after = (t, f) => later.push({ t, f });

// ---------- 開場 ----------
export function setup() {
  setTheme('lib'); buildArena(7, 11); hemi.intensity = 1.05; lights();
  for (const [k, x, y, s] of [['shelf_small_candles', 1.5, 2.2], ['shelf_small_candles', 7.5, 2.6], ['candle_triple', 1.6, 5.2], ['table_medium', 7.4, 6.8], ['stool', 1.7, 8.6], ['candle_triple', 7.4, 9.6], ['shelf_small_candles', 1.5, 11.2]]) addProp(k, x * T, y * T, s || 1);
  for (const g of glows) g.sp.visible = false; shots.length = 0; later = []; tracers = []; bubbles = []; vis = []; ts = 1; slowT = 0; endT = 0; focusF = null; bothN = 0; $('hud').classList.remove('focus');
  G = newGame(); stats = { landed: { slam: 0, volley: 0, raise: 0, curse: 0 }, weakFire: 0, blocked: 0, broke: 0, fire: 0, kidsHit: 0 };
  for (const u of G.party) { const L = LOOK[u.id], c = new Char(L.model, CLIPS.hero); if (L.w) c.hold('handslotr', L.w); if (L.sh) c.hold('handslotl', L.sh, 0.85); c.play('Idle'); const sc = u.id === 'gren' ? 1.2 : 0.95; c.root.scale.setScalar(sc); const [x, y] = PPOS[u.id]; u.v = mkV(c, x, y, u); u.v.sc = sc; u.v.face = -Math.PI / 2; }
  for (const f of G.foes) addFoe(f, false);
  intro = 2.4; G.ev.length = 0; $('hud').classList.remove('hide'); $('top').classList.remove('hide'); $('end').classList.add('hide'); $('end').classList.remove('on'); hint('');
  cam.ready = false; cam.pitch = 62; cam.dist = 30; setDrone('gate'); waveLabel();
  after(0.5, () => { smp('bones', 0.5); smp('bone', 0.4, 0.8, 0.2); banner('攔路的骷髏', '他們會自己打。火會慢慢累積——看準了再用'); });
  after(1.2, () => bubble(G.party[0].v, '阿爾、菲雅，站我後面。', 2.2));
  buildEnergyBar();
}
// 戰場自己的燈：三個人身上暖光、敵人那邊冷一點的光，角色才看得清楚
let L1 = null, L2 = null;
function lights() { if (!L1) { L1 = new THREE.PointLight(0xffc890, 40, 22, 1.4); L2 = new THREE.PointLight(0xa8c0ff, 34, 24, 1.4); scene.add(L1, L2); }
  L1.position.set(CX * U, 5, 9.6 * T * U); L2.position.set(CX * U, 6, 5 * T * U); }
function mkV(c, x, y, u) { return { c, x, y, tx: x, ty: y, hx: x, hy: y, face: Math.PI / 2, u, flash: 0, lunge: 0, lx: 0, ly: 0, dead: false, sc: 1 }; }
function addFoe(f, late) {
  const L = FLOOK[f.id], c = new Char(L.model, CLIPS.skel, L.tint); c.root.scale.setScalar(L.sc); if (L.w) c.hold('handslotr', L.w); if (L.sh) c.hold('handslotl', L.sh);
  const [x, y] = HOME[f.slot] || [CX, 4 * T]; f.v = mkV(c, x, y, f); f.v.sc = L.sc; c.once('Spawn_Ground_Skeletons', late ? 1.1 : 1.4);
  burst(x, y, '#a89880', 12, 90, 0.7, 0.2, 3);
}
export function teardown() { for (const u of G ? [...G.party, ...G.foes] : []) if (u.v) { if (u.v.fx) dropFx(u.v.fx); u.v.c.dispose(); } for (const g of glows) g.sp.visible = false; G = null; $('hud').classList.add('hide'); $('top').classList.add('hide'); }
export const focus = () => ({ x: CX, y: 8 * T });
export const state = () => G;

// ---------- 介面 ----------
function buildEnergyBar() { $('enBar').innerHTML = Array.from({ length: E_MAX }, () => '<i><u></u></i>').join(''); }
let banT = 0;
function banner(a, b = '') { const el = $('banner'); el.querySelector('b').textContent = a; el.querySelector('span').textContent = b; el.style.opacity = 1; clearTimeout(banT); banT = setTimeout(() => { el.style.opacity = 0; }, 2200); }
function hint(s) { const el = $('hint'); if (s) el.innerHTML = s; el.style.opacity = s ? 1 : 0; }
function waveLabel() { $('wave').textContent = G.wave === 0 ? `第 1 波／2・攔路的骷髏` : `第 2 波／2・重兵`; }
function bubble(v, s, t = 1.8) { for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].v === v) bubbles.splice(i, 1); bubbles.push({ v, s, t }); }
const hero = id => G.party.find(p => p.id === id);
const say = (id, s, t) => { const u = hero(id); if (u && !u.dead) bubble(u.v, s, t); };
for (const b of document.querySelectorAll('.sk')) b.addEventListener('pointerdown', e => { e.preventDefault(); press(b.dataset.k, b); });
function press(k, b) {
  if (!G || G.done || intro > 0) return;
  if (focusF && k !== focusF.want) { smp('no', 0.35); return; }
  if (!use(G, k)) { smp('no', 0.35); b.classList.remove('flash'); return; }
  b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); smp('click', 0.35, 1.2);
  if (slowT > 0) { slowT = 0; hint(''); }
  if (focusF) { focusF = null; hint(''); $('hud').classList.remove('focus'); }
}
function relevant() {
  const F = liveE(G);
  return { guard: F.some(f => f.id === 'brute' && f.chan > 0) && G.guard <= 0, snipe: F.some(f => f.id !== 'brute' && f.chan > 0), fire: (F.length >= 3 || F.some(f => f.weak > 0)) && !(G.fireT > 0) };
}
function upHud() {
  const e = G.energy; $('enN').innerHTML = `${Math.floor(e)}<small>/${E_MAX}</small>`;
  const cells = $('enBar').children; for (let i = 0; i < cells.length; i++) cells[i].firstElementChild.style.width = clamp(e - i, 0, 1) * 100 + '%';
  const R = relevant();
  for (const b of document.querySelectorAll('.sk')) { const k = b.dataset.k, s = SKILL[k], u = hero(s.who), dead = !u || u.dead, can = canUse(G, k);
    b.classList.toggle('dead', dead); b.classList.toggle('ready', can); b.classList.toggle('hot', can && R[k] && intro <= 0); b.classList.toggle('want', !!focusF && focusF.want === k);
    b.querySelector('.fill').style.height = dead ? 0 : clamp(e / s.cost, 0, 1) * 100 + '%';
    if (dead) b.querySelector('.cost').textContent = '倒下了'; else b.querySelector('.cost').textContent = '🔥' + s.cost + (k === 'guard' && G.guard > 0 ? '・擋著' : ''); }
}

// ---------- 每一幀 ----------
export function update(dtReal) {
  if (!G) return;
  // 第一次看到某種大招：慢動作＋提示，直到你按下去
  if (slowT > 0) { slowT -= dtReal; if (slowT <= 0) hint(''); }
  if (focusF && (focusF.f.dead || !(focusF.f.chan > 0))) { focusF = null; hint(''); $('hud').classList.remove('focus'); }
  const want = focusF ? 0.03 : slowT > 0 ? 0.22 : 1; ts += (want - ts) * Math.min(1, dtReal * 10); $('slow').style.opacity = slowT > 0 || focusF ? 1 : 0;
  const dt = dtReal * ts;
  for (let i = later.length - 1; i >= 0; i--) { const l = later[i]; if ((l.t -= dt) <= 0) { later.splice(i, 1); l.f(); } }
  if (intro > 0) { intro -= dt; if (intro <= 0) { G.ev.length = 0; } }
  else if (!G.done) { step(G, dt); playEvents(); if (G.done) finish(); }
  // 打中的瞬間整個畫面停一下
  const frozen = G.stop > 0 && !G.done, adt = frozen ? 0 : dt;
  for (const u of [...G.party, ...G.foes]) if (u.v) moveV(u, adt);
  upShots(dt); for (const g of glows) if (g.sp.visible && !shots.some(s => s.g === g)) upGlow(g, dt);
  for (const t of tracers) t.t -= dtReal; tracers = tracers.filter(t => t.t > 0);
  for (const b of bubbles) b.t -= dt; bubbles = bubbles.filter(b => b.t > 0);
  telegraphs();
  // 燒著的敵人冒火
  for (const f of liveE(G)) if (f.burn > 0 && Math.random() < 0.5) { burst(f.v.x + rand(-8, 8), f.v.y + rand(-6, 6), pick(['#ff7a20', '#ffb040', '#ff5020']), 1, 20, 0.6, rand(0.4, 1.8), 5); if (Math.random() < 0.15) glow(f.v.x, 1.2, f.v.y, 0xff6a20, 1.4, 0.3); }
  // 葛倫擋著的時候：金色的光
  const g = hero('gren'); if (g && G.guard > 0 && Math.random() < 0.6) glow(g.v.x + rand(-12, 12), rand(0.4, 2.2), g.v.y - 10, 0xffc050, rand(0.5, 1), 0.4, { vh: 1 });
  if (g) { if (G.guard > 0 && !g.v.dome) g.v.dome = glow(g.v.x, 1.3, g.v.y - 4, 0xffb030, 4.2, 9, { keep: true, op: 0.55 }); if (g.v.dome) { g.v.dome.x = g.v.x; g.v.dome.y = g.v.y - 4; g.v.dome.op = 0.4 + Math.sin(S.time * 14) * 0.1; upGlow(g.v.dome, 0); if (G.guard <= 0) { g.v.dome.keep = false; g.v.dome.life = 0.2; g.v.dome = null; } } }
  upHud();
  // 鏡頭：開場從敵人上方滑到三個人背後
  const portrait = S.W < S.H;
  camUpdate(dtReal, CX, CAM.y * T, 0, intro > 1.2 ? CAM.p + 14 : CAM.p, CAM.d, portrait ? CAM.w : 0);
  return dt;
}
function moveV(u, dt) {
  const v = u.v; if (!v) return;
  // 近戰的敵人走到葛倫面前；遠程的待在後面
  if (u.team === 'e' && !v.dead) { if (u.id === 'brute') [v.tx, v.ty] = BRUTE_AT; else if (u.id === 'minion') { const M = G.foes.filter(f => f.id === 'minion' && !f.dead && f.on); const i = M.indexOf(u); [v.tx, v.ty] = MELEE[i] || MELEE[0]; } }
  if (u.id === 'gren') { v.tx = PPOS.gren[0]; v.ty = PPOS.gren[1] - (G.guard > 0 ? 0.35 * T : 0); }
  const dx = v.tx - v.x, dy = v.ty - v.y, d = Math.hypot(dx, dy), sp = (u.id === 'brute' ? 1.6 : 2.6) * T * dt;
  const moving = d > 3 && !v.dead && v.c.lock <= 0 && !(u.stun > 0); if (moving) { const k = Math.min(1, sp / d); v.x += dx * k; v.y += dy * k; }
  if (v.lunge > 0) v.lunge -= dt; const lk = v.lunge > 0 ? Math.sin(v.lunge / 0.22 * Math.PI) : 0;
  let face = v.face; if (moving && d > 6) face = Math.atan2(dy, dx); else if (v.look) face = Math.atan2(v.look.y - v.y, v.look.x - v.x); else face = u.team === 'p' ? -Math.PI / 2 : Math.PI / 2;
  v.c.place(v.x + v.lx * lk, v.y + v.ly * lk, face); v.c.lock -= dt;
  if (!v.dead && v.c.lock <= 0) v.c.play(moving ? 'Running_A' : u.team === 'e' && u.stun > 0 ? 'Hit_A' : u.team === 'e' ? 'Idle_Combat' : 'Idle', true, moving ? 1.2 : 1);
  if (v.flash > 0) { v.flash -= dt; if (v.flash <= 0) v.c.emissive(0, 0); }
  if (u.stun > 0 && Math.random() < 0.2) glow(v.x + rand(-10, 10), 2.6 * v.sc, v.y, 0xfff0a0, 0.35, 0.3);
  v.c.mixer.update(dt);
}
function lunge(v, t, amt) { if (!t) return; const dx = t.x - v.x, dy = t.y - v.y, d = Math.hypot(dx, dy) || 1, a = Math.min(amt, d * 0.5); v.lx = dx / d * a; v.ly = dy / d * a; v.lunge = 0.22; v.look = { x: t.x, y: t.y }; }
// 敵人的大招：地上紅圈／紅線，跟著目標走
function archerTarget() { const g = hero('gren'); if (G.guard > 0 && g && !g.dead) return g; return liveP(G).filter(p => p.id !== 'gren').sort((a, b) => a.hp - b.hp)[0] || g; }
function corpse() { return G.foes.find(g => g.dead && g.on && !g.raised && (g.id === 'minion' || g.id === 'archer')); }
function telegraphs() {
  for (const f of G.foes) { const v = f.v; if (!v) continue; const on = !f.dead && f.chan > 0;
    if (!on && v.fx) { dropFx(v.fx); v.fx = null; continue; } if (!on) continue;
    const k = 1 - f.chan / f.chanMax;
    if (f.id === 'brute') { if (!v.fx) v.fx = teleFx({ kind: 'disc', x: CX, y: 9.3 * T, r: 1.8 * T, t: f.chan, max: f.chanMax, col: 0xff2a10 }); if (Math.random() < 0.4) glow(v.x + rand(-14, 14), rand(2, 3.5), v.y, 0xff3010, 0.8, 0.3); }
    else { const tg = f.id === 'archer' ? archerTarget() : f.v.curse ? archerTarget() : null, c = f.id === 'scribe' && !f.v.curse ? f.v.raiseC : null;
      if (c && c.v) { if (!v.fx) v.fx = teleFx({ kind: 'disc', x: c.v.x, y: c.v.y, r: 0.7 * T, t: f.chan, max: f.chanMax, col: 0x7a8aff }); }
      else if (tg) { const a = Math.atan2(tg.v.y - v.y, tg.v.x - v.x), len = Math.hypot(tg.v.y - v.y, tg.v.x - v.x);
        if (!v.fx) v.fx = teleFx({ kind: 'line', x: v.x, y: v.y, a, len, w: 18, t: f.chan, max: f.chanMax, col: f.id === 'archer' ? 0xff3020 : 0x8a70ff }); else { v.fx.a = a; v.fx.len = len; v.fx.x = v.x; v.fx.y = v.y; } }
      if (Math.random() < 0.3) glow(v.x + rand(-6, 6), 2.2, v.y, f.id === 'archer' ? 0xff4020 : 0x8a90ff, 0.5 + k * 0.6, 0.25); }
  }
}

// ---------- 規則的事件 → 畫面和聲音 ----------
const DELAY = { fia: 0.13, al: 0.24, archer: 0.2, scribe: 0.24 };
function playEvents() {
  const pend = new Map();
  for (const e of G.ev) { const [k, u, a] = e;
    if (k === 'atk') atk(u, a);
    else if (k === 'hit') { const src = e[3], tag = e[4], sid = typeof src === 'string' ? src : src && src.id; let d = tag === 'snipe' ? 0.07 : tag === 'fire' || tag === 'burn' || tag === 'slam' ? 0 : tag === 'volley' ? 0.12 : tag === 'curse' ? 0.2 : DELAY[sid] || 0;
      pend.set(u, d); const dmg = a; if (d) after(d, () => hit(u, dmg, sid, tag)); else hit(u, dmg, sid, tag); }
    else if (k === 'die') { const d = pend.get(u) || 0; if (d) after(d + 0.01, () => die(u)); else die(u); }
    else if (k === 'tele') tele(u);
    else if (k === 'slam') slam(u);
    else if (k === 'blocked') blocked(u);
    else if (k === 'volley') { const v = u.v; v.c.once('2H_Ranged_Shoot', 2, 0.5); smp('whoosh', 0.6, 1.5); smp('knife', 0.4, 0.8); if (a) shoot(v, a.v, 0xff4020, 0.12, 0.9, 0.1, 1.6); stats.landed.volley++; if (a && a.id !== 'gren') { after(0.2, () => say(a.id, a.id === 'fia' ? '啊——！' : '好、好痛……')); } }
    else if (k === 'raise') { const c = a, w = c.v; stats.landed.raise++; w.dead = false; w.c.lock = 0; w.c.once('Spawn_Ground_Skeletons', 1.3); floatT(w.x, w.y, '又站起來了', '#9ab0ff', 17); shoot(u.v, w, 0x8a90ff, 0.3, 0.8, 1.2, 2); ringFx(w.x, w.y, 40, 0x8aa0ff, 0.5); smp('spell', 0.45, 0.7); smp('bones', 0.4, 0.8); burst(w.x, w.y, '#9ab0ff', 14, 80, 0.7); say('al', '它、它又起來了！'); }
    else if (k === 'curse') { stats.landed.curse++; u.v.c.once('Spellcast_Shoot', 1.3, 0.5); smp('whisper', 0.5); smp('spell', 0.3, 0.6); if (a) shoot(u.v, a.v, 0x8a70ff, 0.2, 0.8, 0.8, 2); }
    else if (k === 'skill') skill(u);
    else if (k === 'break') { const v = u.v; stats.broke++; learned('snipe'); if (v.fx) { dropFx(v.fx); v.fx = null; } after(0.07, () => { floatT(v.x, v.y, '打斷！', '#fff3a0', 22); ringFx(v.x, v.y, 50, 0xfff0a0, 0.35); smp('clash', 0.6, 1.3); smp('bell', 0.35, 1.6); for (let i = 0; i < 8; i++) glow(v.x, 2, v.y, 0xfff0a0, 0.4, 0.45, { vx: rand(-90, 90), vy: rand(-90, 90), vh: rand(0, 3) }); v.c.once('Hit_A', 1, 0.6); say('fia', pick(['想都別想！', '打斷！', '慢死了！'])); }); }
    else if (k === 'both') { const b = u, ar = a; bothN++; const nm = ar.id === 'archer' ? '弓手' : '抄寫者'; floatT(ar.v.x, ar.v.y, ar.id === 'archer' ? '弓手也在瞄準！' : '抄寫者也在念咒！', '#ff6040', 17); smp('bell', 0.35, 0.8);
      if (bothN === 1) { banner('兩邊一起來！', G.energy >= 5 ? `火夠兩個都接——先擋重擊，再打斷${nm}` : '火只夠一邊——保誰？'); if (!learn.both && !focusF) { slowT = 2.2; hint(G.energy >= 5 ? `重擊和${nm}一起來！<small>擋下 3＋點射 2，兩個都按</small>` : `重擊和${nm}一起來，火只夠一邊！<small>擋重擊保全部人？還是點射保孩子？</small>`); learned('both'); } } }
    else if (k === 'boom') boom();
    else if (k === 'wave') wave(u);
    else if (k === 'guardEnd') { const g = hero('gren'); if (g && !g.dead) floatT(g.v.x, g.v.y, '架勢解除', '#c8b890', 12); }
  }
  G.ev.length = 0;
}
function atk(u, t) {
  const v = u.v; if (!v || !t || !t.v) return; const tv = t.v;
  if (u.team === 'p') {
    if (u.id === 'gren') { lunge(v, tv, 0.5 * T); v.c.once(pick(['1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal']), 1.6, 0.4); smp('sword', 0.4); voice('g_eff', 0.3, 0.25); }
    else if (u.id === 'fia') { v.look = { x: tv.x, y: tv.y }; v.c.once('1H_Ranged_Shoot', 1.8, 0.4); smp('whoosh', 0.3, 2); shoot(v, tv, 0xffe0a0, DELAY.fia, 0.35, 0.15, 1.5); }
    else { v.look = { x: tv.x, y: tv.y }; v.c.once('Spellcast_Shoot', 1.6, 0.45); smp('spell', 0.25, 1.4); shoot(v, tv, 0xff7a20, DELAY.al, 0.6, 0.8, 1.6); }
  } else {
    if (u.id === 'minion' || u.id === 'brute') { lunge(v, tv, 0.45 * T); v.c.once(u.id === 'brute' ? '1H_Melee_Attack_Chop' : pick(['1H_Melee_Attack_Chop', 'Unarmed_Melee_Attack_Punch_A']), 1.5, 0.45); smp('whoosh', 0.3, u.id === 'brute' ? 0.7 : 1); }
    else { v.look = { x: tv.x, y: tv.y }; v.c.once('Spellcast_Shoot', 1.6, 0.45); smp('whoosh', 0.25, u.id === 'scribe' ? 1.2 : 1.9); shoot(v, tv, u.id === 'scribe' ? 0x8a90ff : 0xff6040, DELAY[u.id], 0.4, 0.4, 1.5); }
  }
}
function hit(u, d, sid, tag) {
  const v = u.v; if (!v) return;
  if (tag === 'fire' && u.weak > 0) { stats.weakFire++; learned('weak'); floatT(v.x, v.y + 6, '三倍！', '#ffd040', 30); S.shake = 18; G.stop = Math.max(G.stop, 0.18); smp('heavy', 0.8, 0.8); voice('ogre', 0.7); for (let i = 0; i < 14; i++) glow(v.x, 1.8, v.y, 0xffb030, rand(0.6, 1.2), 0.6, { vx: rand(-140, 140), vy: rand(-140, 140), vh: rand(1, 6) }); flash(v.x, v.y, 0xffc040, 0.5, 260); after(0.6, () => say('gren', '好小子。')); } const big = tag === 'snipe' || tag === 'fire' || tag === 'slam' || tag === 'volley' || d >= 8;
  floatT(v.x + rand(-8, 8), v.y, '-' + d, u.team === 'p' ? '#ff6050' : tag === 'burn' ? '#ffa040' : big ? '#fff0a0' : '#ffffff', big ? 24 : u.team === 'p' ? 16 : 14);
  if (tag !== 'burn') { v.c.emissive(u.team === 'p' ? 0xff2010 : 0xffffff, big ? 1.4 : 0.8); v.flash = big ? 0.12 : 0.08; burst(v.x, v.y, u.team === 'p' ? '#ff5040' : '#ffe0b0', big ? 14 : 6, big ? 160 : 100, 0.4); glow(v.x, 1.4 * v.sc, v.y, u.team === 'p' ? 0xff3020 : 0xffd090, big ? 2.2 : 1.1, 0.18); }
  if (u.team === 'p') { S.shake = Math.max(S.shake, big ? 9 : 4); smp('thud', 0.5, 0.9); if (d >= 3) voice(VO[u.id] + '_hurt', 0.55, 0.7); if (d >= 5) { $('hurt').style.opacity = 1; setTimeout(() => { $('hurt').style.opacity = 0; }, 180); } if (u.id !== 'gren') stats.kidsHit += d;
    if (!u.dead && u.id !== 'gren' && u.hp <= u.mhp * 0.35 && !u.warned) { u.warned = true; say(u.id, u.id === 'al' ? '葛倫叔……我快不行了……' : '我、我撐不了幾下了！', 2.2); } }
  else { smp(tag === 'snipe' ? 'knife' : 'thud', tag === 'snipe' ? 0.6 : 0.4, rand(0.95, 1.15)); if (u.id === 'brute') { smp('anvil', 0.15, 1.6); if (big) voice('ogre', 0.4, 0.6); } else if (Math.random() < 0.35) smp('bone', 0.2, 1.4);
    if (big) S.shake = Math.max(S.shake, 5); if (!u.dead && v.c.lock <= 0.1 && !(u.chan > 0) && u.id !== 'brute') v.c.once('Hit_A', 1.6, 0.3); }
}
function die(u) {
  const v = u.v; if (!v || v.dead) return; v.dead = true; if (v.fx) { dropFx(v.fx); v.fx = null; }
  if (u.team === 'e') { v.c.once('Death_C_Skeletons', 1.3, 99); burst(v.x, v.y, '#ffb060', 18, 160, 0.7); glow(v.x, 1.2, v.y, 0xffa040, 3, 0.35);
    if (u.id === 'brute') { smp('ogre_die', 0.7); smp('heavy', 0.6, 0.7); S.shake = 14; flash(v.x, v.y, 0xffa040, 0.5, 200); G.stop = Math.max(G.stop, 0.2); } else { smp('bone', 0.5); smp('bones', 0.35); }
    if (Math.random() < 0.3 && u.id !== 'brute') say(pick(['fia', 'al']), pick(['倒了！', '下一個！', '好耶！'])); }
  else { v.c.once('Death_A', 0.8, 99); voice(VO[u.id] + '_die', 0.7); smp('doom', 0.4, 0.9); duck(3, 0.3); if (u.id !== 'gren') { const o = u.id === 'al' ? 'fia' : 'al'; after(0.8, () => say(o, u.id === 'al' ? '阿爾！！' : '菲雅！！', 2)); } }
}
function tele(f) {
  const v = f.v; const want = f.id === 'brute' ? 'guard' : 'snipe';
  if (f.id === 'brute') { v.c.once('1H_Melee_Attack_Jump_Chop', 0.32, f.chan); voice('ogre', 0.6); smp('doom', 0.35, 1.3); floatT(v.x, v.y, '舉起斧頭了！', '#ff6040', 18); }
  else if (f.id === 'archer') { v.c.once('2H_Ranged_Shoot', 0.5, f.chan); smp('chain', 0.3, 1.8); floatT(v.x, v.y, '瞄準', '#ff6040', 15); }
  else { v.curse = !corpse(); v.raiseC = corpse(); v.c.once('Spellcast_Summon', 0.7, f.chan); smp('whisper', 0.55); smp('page', 0.4, 0.7); floatT(v.x, v.y, v.curse ? '念咒' : '要叫骷髏起來了', '#9ab0ff', 15); }
  // 第一次看到：慢動作＋提示
  if (!learn[want] && !G.done) {
    const tgt = f.id === 'archer' ? archerTarget() : null, nm = tgt ? LOOK[tgt.id].n : '';
    const msg = f.id === 'brute' ? '重兵要砸下來了——你們三個都會中！<small>按「擋下」：葛倫會整個擋住，重兵還會露出破綻</small>'
      : f.id === 'archer' ? `弓手在瞄準${nm}，這一箭很痛！<small>按「點射」：菲雅一箭打斷他</small>` : v.curse ? '抄寫者在念咒！<small>按「點射」打斷</small>' : '抄寫者要把倒下的骷髏叫起來！<small>按「點射」打斷</small>';
    const cost = SKILL[want].cost; hint(G.energy >= cost ? msg : msg.replace(/<small>.*<\/small>/, `<small>火不夠（要 ${cost}）……下次記得留一點</small>`));
    if (G.energy >= cost && f.id !== 'scribe' && !focusF) { focusF = { f, want }; $('hud').classList.add('focus'); } else slowT = G.energy >= cost ? 2.4 : 1.2;
  }
}
function slam(f) {
  const v = f.v; v.c.once('1H_Melee_Attack_Chop', 2.2, 0.6); lunge(v, hero('gren') ? hero('gren').v : { x: CX, y: 9 * T }, 0.6 * T);
  if (G.guard > 0 && hero('gren')) return; // 被擋下：blocked 會處理
  stats.landed.slam++; S.shake = 16; smp('heavy', 0.8, 0.8); smp('boom', 0.6, 0.7); flash(CX, 9.6 * T, 0xff5020, 0.4, 220); ringFx(CX, 9.8 * T, 130, 0xff4020, 0.5); burst(CX, 9.8 * T, '#c8a080', 30, 220, 0.7, 0.3, 3); duck(1.5, 0.4);
  for (let i = 0; i < 10; i++) glow(CX + rand(-80, 80), 0.3, 9.8 * T + rand(-40, 40), 0xff6030, 1.4, 0.4, { vh: 2 });
}
function blocked(f) {
  const g = hero('gren'), v = f.v; stats.blocked++; learned('guard');
  S.shake = 12; smp('clash', 0.8); smp('anvil', 0.8, 0.9); smp('heavy', 0.4, 1.3); duck(1.2, 0.4); flash(g.v.x, g.v.y, 0xffd070, 0.35, 220); ringFx(g.v.x, g.v.y - 8, 70, 0xffcf6b, 0.45);
  for (let i = 0; i < 16; i++) glow(g.v.x, 1.6, g.v.y - 12, 0xffe090, rand(0.3, 0.7), 0.5, { vx: rand(-160, 160), vy: rand(-160, 60), vh: rand(1, 5) });
  floatT(g.v.x, g.v.y, '擋下了！', '#ffe070', 26); after(0.15, () => { floatT(v.x, v.y, '破綻！', '#ffd040', 22); v.c.once('Hit_A', 0.6, 1.2); smp('bell', 0.4, 1.2); });
  if (!learn.weak) after(0.35, () => { if (G.done) return; const ok = canUse(G, 'fire'); hint(ok ? '重兵露出破綻！<small>現在丟「火團」：打在破綻上是三倍</small>' : '重兵露出破綻！<small>火團打破綻是三倍——下次擋之前多留 6 火</small>'); slowT = ok ? 2.6 : 1.6; });
  after(0.5, () => { say('gren', pick(['……就這樣？', '別想碰他們。', '再來啊。'])); }); after(1.4, () => say('fia', canUse(G, 'fire') ? '阿爾，現在燒他！' : '趁現在打他！'));
}
function skill(k) {
  if (k === 'guard') { const g = hero('gren'); g.v.c.once('Spellcast_Raise', 2, 0.5); smp('anvil', 0.4, 1.3); smp('cloth', 0.4); glow(g.v.x, 1.3, g.v.y, 0xffc050, 5, 0.3); floatT(g.v.x, g.v.y, '擋下', '#ffcf6b', 18); say('gren', pick(['躲我後面！', '衝我來！']), 1.4);
    for (const f of liveE(G)) tracers.push({ a: f.v, b: g.v, col: '#ffcf6b', t: 0.45, w: 2 }); }
  if (k === 'snipe') { const fi = hero('fia'), t = snipeTarget(G); if (!t) return; fi.v.look = { x: t.v.x, y: t.v.y }; fi.v.c.once('1H_Ranged_Shoot', 2.6, 0.35); smp('whoosh', 0.6, 2.3); smp('knife', 0.5, 1.2); voice('f_eff', 0.5, 0.6);
    tracers.push({ a: fi.v, b: t.v, col: '#e8ffd0', t: 0.14, w: 4 }); glow(fi.v.x, 1.5, fi.v.y - 6, 0xd8ffb0, 1.6, 0.15); shoot(fi.v, t.v, 0xe8ffc0, 0.07, 0.6, 0.05, 1.5); }
  if (k === 'fire') { const al = hero('al'); stats.fire++; al.v.c.once('Spellcast_Raise', 1.1, 0.7); smp('power', 0.5, 0.9); smp('spell', 0.5, 0.6); voice('a_eff', 0.6); say('al', pick(['燒起來——！', '火，聽我的！']), 1.4);
    glow(al.v.x, 2.6, al.v.y, 0xff8a30, 2.5, 0.55, { grow: 0.8 }); for (const f of liveE(G)) after(0.1, () => shoot({ x: al.v.x, y: al.v.y }, f.v, 0xff7020, 0.45, 1.1, 2.2, 2.6)); }
}
function boom() {
  const F = liveE(G); if (F.length >= 3) learned('fire'); S.shake = 13; smp('boom', 0.8); smp('heavy', 0.5, 1.2); duck(1, 0.5);
  for (const f of F) { const v = f.v; ringFx(v.x, v.y, 60, 0xff6a20, 0.45); glow(v.x, 1.2, v.y, 0xff7020, 4.5, 0.5, { grow: 0.6 }); burst(v.x, v.y, '#ff8030', 22, 200, 0.7); }
  if (F[0]) flash(F[0].v.x, F[0].v.y, 0xff7020, 0.5, 240);
}
function wave(w) {
  if (w === 0) return; waveLabel();
  for (const f of G.foes) if (!f.v) addFoe(f, true);
  smp('door', 0.7); smp('ogre', 0.7, 0.8, 0.3); smp('heavy', 0.5, 0.6, 0.4); S.shake = 10; duck(2, 0.35); banner('第 2 波', '重兵——他舉起斧頭的時候，記得擋');
  after(1, () => say('al', '那、那個好大……', 2));
}
function finish() {
  const my = G; setTimeout(() => { if (G === my) showEnd(); }, 1900); hint(''); slowT = 0;
  if (G.done === 'win') { smp('win', 0.7); duck(4, 0.3); for (const p of liveP(G)) after(0.4, () => p.v.c.once('Cheer', 1, 99)); after(0.6, () => say('fia', '贏了！', 2)); after(1.1, () => say('al', '呼……', 1.6)); }
  else { smp('lose', 0.7); setDrone('quiet'); }
}
function showEnd() {
  const win = G.done === 'win', L = stats.landed, kids = liveP(G).filter(p => p.id !== 'gren').length, clean = !L.slam && !L.volley && !L.raise && !L.curse;
  const st = [[win, '打贏'], [win && kids === 2, '兩個孩子都還站著'], [win && clean, '敵人的大招，一次都沒讓它打中']];
  const n = st.filter(s => s[0]).length;
  let best = {}; try { best = JSON.parse(localStorage.getItem('ember-f1-best') || '{}'); } catch (e) { /* 沒差 */ }
  const nb = n > (best.n || 0) || (n === (best.n || 0) && win && G.t < (best.t || 1e9)); if (nb) { best = { n, t: win ? G.t : 0 }; try { localStorage.setItem('ember-f1-best', JSON.stringify(best)); } catch (e) { /* 沒差 */ } }
  $('endT').textContent = win ? '勝利' : '葛倫倒下了'; $('endT').className = win ? '' : 'lose';
  $('stars').innerHTML = st.map(([ok, s]) => `<div class="${ok ? 'on' : ''}"><b>${ok ? '★' : '☆'}</b>${s}</div>`).join('');
  const tips = [];
  if (L.slam) tips.push('重兵舉起斧頭（地上變紅）的時候按「擋下」：那一下會整個被擋住，他還會露出破綻。');
  if (stats.blocked && !stats.weakFire) tips.push('擋下重擊後，重兵會露出破綻：那時丟「火團」是三倍傷害。擋之前先存好火。');
  if (L.raise) tips.push('抄寫者念咒的時候用「點射」打斷，倒下的骷髏就不會再站起來。');
  if (L.volley) tips.push('弓手瞄準（紅線）的時候用「點射」打斷他。');
  if (L.curse && !tips.length) tips.push('抄寫者念咒（紫線）也能用「點射」打斷。');
  if (!stats.fire && tips.length < 2) tips.push('「火團」一次燒全部，敵人多的時候最划算。');
  if (!tips.length) tips.push(win ? (n === 3 ? '完美。再快一點？' : '') : '火不要一有就花光——重兵的重擊要留 3 點擋。');
  $('endTip').textContent = tips[0] || '';
  $('endInfo').innerHTML = `${win ? `用了 ${Math.round(G.t)} 秒・` : ''}擋下 ${stats.blocked}・打斷 ${stats.broke}・火團 ${stats.fire}${stats.weakFire ? '（破綻 ' + stats.weakFire + '）' : ''}` + (best.n ? `<br>最好：${'★'.repeat(best.n)}${best.t ? `・${Math.round(best.t)} 秒` : ''}${nb ? '（新紀錄）' : ''}` : '');
  $('hud').classList.add('hide'); $('end').classList.remove('hide'); requestAnimationFrame(() => $('end').classList.add('on'));
  if (onEnd) onEnd(G.done);
}
export function onFinish(f) { onEnd = f; }

// ---------- 2D 疊圖：血條、大招倒數、點射的準星、話 ----------
export function draw(o) {
  if (!G) return;
  if (focusF) { // 第一次：整個畫面暗下來，只留大招的人和他要打的人
    const f = focusF.f, tg = f.id === 'archer' ? archerTarget() : null, [x1, y1] = project(f.v.x, 1.2 * f.v.sc, f.v.y), [x2, y2] = tg ? project(tg.v.x, 1.2, tg.v.y) : project(CX, 1, 9.3 * T);
    o.fillStyle = '#000a'; o.fillRect(0, 0, S.W, S.H); o.globalCompositeOperation = 'destination-out';
    for (const [x, y, r] of [[x1, y1, f.id === 'brute' ? 80 : 50], [x2, y2, tg ? 46 : 130]]) { const g = o.createRadialGradient(x, y, r * 0.5, x, y, r); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); o.fillStyle = g; o.beginPath(); o.arc(x, y, r, 0, 7); o.fill(); }
    o.globalCompositeOperation = 'source-over';
    if (tg) { o.strokeStyle = '#ff4030'; o.lineWidth = 3; o.setLineDash([10, 8]); o.lineDashOffset = -S.time * 40; o.beginPath(); o.moveTo(x1, y1); o.lineTo(x2, y2); o.stroke(); o.setLineDash([]); }
  }
  o.lineWidth = 3; o.strokeStyle = '#000';
  for (const t of tracers) { const [x1, y1] = project(t.a.x, 1.5, t.a.y), [x2, y2] = project(t.b.x, 1.5, t.b.y); o.globalAlpha = clamp(t.t * 5, 0, 1); o.strokeStyle = t.col; o.lineWidth = t.w; o.beginPath(); o.moveTo(x1, y1); o.lineTo(x2, y2); o.stroke(); } o.globalAlpha = 1;
  for (const u of [...G.party, ...G.foes]) { const v = u.v; if (!v || v.dead || !u.on && u.team === 'e') continue; const top = 2.5 * v.sc; const [x, y, ok] = project(v.x, top, v.y); if (!ok) continue;
    const w = u.team === 'p' ? 48 : u.id === 'brute' ? 70 : 38, h = u.team === 'p' ? 7 : 5;
    o.fillStyle = '#000b'; o.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); o.fillStyle = u.team === 'p' ? (u.hp < u.mhp * 0.35 ? '#ff4030' : '#60d060') : '#e04030'; o.fillRect(x - w / 2, y, w * clamp(u.hp / u.mhp, 0, 1), h);
    if (u.team === 'p') { o.font = 'bold 12px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; o.strokeText(LOOK[u.id].n, x, y - 9); o.fillStyle = LOOK[u.id].col; o.fillText(LOOK[u.id].n, x, y - 9); }
    if (u.team === 'e' && u.chan > 0) pill(o, x, y - 22, u.id === 'brute' ? '⚠ 重擊' : u.id === 'archer' ? '🎯 瞄準' : v.curse ? '📖 念咒' : '📖 召喚', 1 - u.chan / u.chanMax, u.id === 'brute' || u.id === 'archer' ? '#ff4a30' : '#8a80ff', u.id === 'brute' ? 18 : 14);
    else if (u.team === 'e' && u.weak > 0) pill(o, x, y - 22, '💥 破綻 火團×3', u.weak / WEAK, '#ffc030', 15);
    else if (u.team === 'e' && u.stun > 0) { o.font = 'bold 15px sans-serif'; o.fillStyle = '#fff0a0'; o.strokeStyle = '#000'; o.lineWidth = 3; o.strokeText('💫 站不穩', x, y - 14); o.fillText('💫 站不穩', x, y - 14); }
    else if (u.team === 'e' && u.burn > 0) { o.font = '13px sans-serif'; o.fillText('🔥', x + w / 2 + 8, y + 2); }
  }
  // 菲雅點射會打誰
  const fi = hero('fia'), t = fi && !fi.dead && liveE(G).length ? snipeTarget(G) : null;
  if (t && t.v && !G.done) { const [x, y, ok] = project(t.v.x, 1.3 * t.v.sc, t.v.y); if (ok) { const r = 16 + Math.sin(S.time * 6) * 2, a = S.time * 2, can = canUse(G, 'snipe');
    o.strokeStyle = can ? '#c8ff90' : '#c8ff9055'; o.lineWidth = 2; o.beginPath(); o.arc(x, y, r, 0, 7); o.stroke();
    for (let i = 0; i < 4; i++) { const q = a + i * Math.PI / 2; o.beginPath(); o.moveTo(x + Math.cos(q) * (r - 5), y + Math.sin(q) * (r - 5)); o.lineTo(x + Math.cos(q) * (r + 6), y + Math.sin(q) * (r + 6)); o.stroke(); } } }
  for (const b of bubbles) drawBubble(o, b);
}
function pill(o, x, y, s, k, col, fs) {
  o.font = `bold ${fs}px sans-serif`; const w = o.measureText(s).width + 34, h = fs + 10; x = clamp(x, w / 2 + 6, S.W - w / 2 - 6); y = Math.max(y, h / 2 + 34);
  o.fillStyle = '#000c'; o.beginPath(); o.roundRect(x - w / 2, y - h / 2, w, h, h / 2); o.fill(); o.strokeStyle = col; o.lineWidth = 2; o.stroke();
  o.fillStyle = '#fff'; o.textAlign = 'left'; o.fillText(s, x - w / 2 + 8, y + 1); o.textAlign = 'center';
  const cx = x + w / 2 - 13, r = h / 2 - 4; o.fillStyle = '#fff3'; o.beginPath(); o.arc(cx, y, r, 0, 7); o.fill(); o.fillStyle = col; o.beginPath(); o.moveTo(cx, y); o.arc(cx, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); o.fill();
}
function drawBubble(o, b) {
  const v = b.v; if (!v) return; const [x, y0, ok] = project(v.x, 3.3, v.y); if (!ok) return;
  o.font = 'bold 13px sans-serif'; const w = o.measureText(b.s).width + 18, h = 24, y = y0 - 26, xx = clamp(x, w / 2 + 6, S.W - w / 2 - 6);
  o.globalAlpha = clamp(b.t * 4, 0, 1); o.fillStyle = '#f4ead8'; o.beginPath(); o.roundRect(xx - w / 2, y - h / 2, w, h, 9); o.fill();
  o.beginPath(); o.moveTo(x - 5, y + h / 2 - 1); o.lineTo(x + 5, y + h / 2 - 1); o.lineTo(x, y + h / 2 + 7); o.fill(); o.fillStyle = '#2a1a10'; o.fillText(b.s, xx, y + 1); o.globalAlpha = 1;
}
export const _t = { get G() { return G; }, press: k => press(k, document.querySelector(`.sk[data-k="${k}"]`)), get intro() { return intro; }, get slow() { return slowT; }, get focus() { return focusF; } };
