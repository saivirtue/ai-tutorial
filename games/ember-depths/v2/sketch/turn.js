// 草圖二：回合制小隊。敵人下一步要打哪一格，事先標成紅色；你移動三個人、各做一件事，再按「結束回合」。
// 敵人的攻擊鎖定「相對方向」：把敵人推開，牠的攻擊就跟著偏掉，可能打到自己人（牠的）。
import { $, S, T, U, clamp, CLIPS, Char, buildArena, addProp, fxMesh, tileGeo, ringFx, ball, burst, flash, floatT, smp, tone, setDrone,
  camUpdate, project, screenToGround, banner, wait, ui } from './engine.js?v=e5d';
import { PARTY } from './story.js?v=e5d';

const COLS = 6, ROWS = 7, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const PST = { gren: { hp: 6, move: 3, act: '斧擊', ad: '打相鄰的敵人 2 點，並把牠推開一格' }, al: { hp: 3, move: 2, act: '火球', ad: '3 格內任一格：中間 2 點、周圍一圈 1 點（自己人也會被燒到）' }, fia: { hp: 4, move: 3, act: '射擊', ad: '朝一個方向射出：第一個碰到的 1 點，並往前推一格' } };
const EST = { minion: { n: '骷髏', hp: 2, move: 2, dmg: 2, model: 'skel_minion', sc: 1, d: '打相鄰一格 2 點' }, archer: { n: '弓手', hp: 1, move: 2, dmg: 1, model: 'skel_rogue', sc: 1, w: 'w_crossbow', d: '朝一個方向射，第一個碰到的 1 點' }, brute: { n: '重兵', hp: 4, move: 1, dmg: 3, model: 'skel_warrior', sc: 1.28, w: 'w_axe', sh: 'w_shield_large_a', d: '前方連續兩格，各 3 點' } };
let units = [], tweens = [], tiles = [], sel = null, mode = null, preview = null, phase = 'idle', fightDone = null, ctx = null, turnN = 0, corpses = [];
const inB = (x, y) => x >= 1 && y >= 1 && x <= COLS && y <= ROWS;
const at = (x, y) => units.find(u => !u.dead && u.tx === x && u.ty === y);
const party = () => units.filter(u => u.team === 'p'), foes = () => units.filter(u => u.team === 'e' && !u.dead);
const gren = () => units.find(u => u.id === 'gren');
const cx = x => (x + 0.5) * T;
const md = (a, b, x, y) => Math.abs(a - x) + Math.abs(b - y);

export function setup() {
  buildArena(COLS, ROWS); units = []; corpses = []; turnN = 0;
  for (const d of PARTY()) { const s = PST[d.id], c = new Char(d.model, CLIPS.hero); if (d.w) c.hold('handslotr', d.w); c.play('Idle');
    units.push({ ...d, ...s, team: 'p', mhp: s.hp, tx: 0, ty: 0, x: 0, y: 0, face: -Math.PI / 2, v: c, dead: false }); }
  $('party').classList.remove('hide'); $('turnBar').classList.remove('hide'); $('btnDodge').classList.add('hide'); $('btnSkill').classList.add('hide');
  hud(); info('');
}
export function teardown() { for (const u of units) u.v && u.v.dispose(); for (const c of corpses) c.dispose(); units = []; clearTiles(); $('turnBar').classList.add('hide'); $('party').classList.add('hide'); }
export const focus = () => ({ x: cx((COLS + 1) / 2), y: cx((ROWS + 1) / 2) });

export function fight(n, c) {
  ctx = c; turnN = 0;
  const pos = { gren: [3, 6], al: [2, 7], fia: [5, 7] };
  for (const u of party()) { if (u.dead) continue; u.hp = u.mhp; [u.tx, u.ty] = pos[u.id]; u.x = cx(u.tx); u.y = cx(u.ty); u.face = -Math.PI / 2; u.guard = false; }
  const list = n === 1 ? [['minion', 2, 1], ['minion', 4, 2], ['minion', 6, 1]] : [['minion', 1, 3], ['minion', 6, 3], ['archer', 2, 1], ['archer', 5, 1], ['brute', 4, 2]];
  for (const [t, x, y] of list) spawn(t, x, y);
  setDrone('fight'); hud();
  return new Promise(async res => { fightDone = res; await wait(1300); banner(n === 1 ? '骷髏！' : '更多骷髏', n === 1 ? '紅格＝敵人下一步要打的地方' : '把同伴移出紅格，或讓葛倫「守護」他們'); await enemyPlan(); startPlayer(); });
}
function spawn(type, x, y) {
  const d = EST[type], c = new Char(d.model, CLIPS.skel); c.root.scale.setScalar(d.sc); if (d.w) c.hold('handslotr', d.w); if (d.sh) c.hold('handslotl', d.sh); c.once('Spawn_Ground_Skeletons', 1.6);
  units.push({ id: type + units.length, name: d.n, type, team: 'e', hp: d.hp, mhp: d.hp, move: d.move, dmg: d.dmg, tx: x, ty: y, x: cx(x), y: cx(y), face: Math.PI / 2, v: c, dead: false, intent: null });
}
function hud() {
  $('party').innerHTML = party().map(u => `<div class="pm ${u.dead ? 'dead' : ''}"><b style="color:${u.color}">${u.name}</b><span class="pips">${'❤️'.repeat(Math.max(0, u.hp))}${'🖤'.repeat(Math.max(0, u.mhp - Math.max(0, u.hp)))}</span></div>`).join('');
}
const info = s => { $('turnInfo').textContent = s; };

// ---------- 移動範圍與目標 ----------
function reach(u, range) {
  const out = new Map([[u.tx + ',' + u.ty, 0]]), q = [[u.tx, u.ty, 0]];
  while (q.length) { const [x, y, d] = q.shift(); if (d >= range) continue; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (!inB(nx, ny) || out.has(k) || at(nx, ny)) continue; out.set(k, d + 1); q.push([nx, ny, d + 1]); } }
  return out;
}
function targets(u) {
  const out = [];
  if (u.id === 'gren') for (const [dx, dy] of DIRS) { const t = at(u.tx + dx, u.ty + dy); if (t && t.team === 'e') out.push([u.tx + dx, u.ty + dy]); }
  if (u.id === 'al') for (let y = 1; y <= ROWS; y++) for (let x = 1; x <= COLS; x++) { const d = md(u.tx, u.ty, x, y); if (d >= 1 && d <= 3) out.push([x, y]); }
  if (u.id === 'fia') for (const [dx, dy] of DIRS) if (inB(u.tx + dx, u.ty + dy)) out.push([u.tx + dx, u.ty + dy]);
  return out;
}
function lineHit(x, y, dx, dy) { for (let i = 1; i < 9; i++) { const nx = x + dx * i, ny = y + dy * i; if (!inB(nx, ny)) return null; const t = at(nx, ny); if (t) return t; } return null; }

// ---------- 格子的顏色 ----------
function clearTiles() { for (const m of tiles) m.visible = false; tiles = []; }
function tile(x, y, col, op, h = 0.06) { const m = fxMesh(tileGeo, col, op); m.position.set(cx(x) * U, h, cx(y) * U); m.userData.base = op; tiles.push(m); return m; }
function intentTiles(e) { // 敵人這次攻擊會打到的格子
  if (!e.intent) return []; const [dx, dy] = e.intent;
  if (e.type === 'minion') return [[e.tx + dx, e.ty + dy]];
  if (e.type === 'brute') return [[e.tx + dx, e.ty + dy], [e.tx + dx * 2, e.ty + dy * 2]].filter(([x, y]) => inB(x, y));
  const out = []; for (let i = 1; i < 9; i++) { const nx = e.tx + dx * i, ny = e.ty + dy * i; if (!inB(nx, ny)) break; out.push([nx, ny]); if (at(nx, ny)) break; } return out;
}
function refresh() {
  clearTiles();
  for (const e of foes()) for (const [x, y] of intentTiles(e)) { const m = tile(x, y, 0xff2a10, 0.42, 0.07); m.userData.pulse = true; }
  for (const u of party()) if (!u.dead && phase === 'player' && !u.acted) tile(u.tx, u.ty, u === sel ? 0xffe080 : 0x806020, u === sel ? 0.55 : 0.3, 0.08);
  if (sel && mode === 'move') for (const [k, d] of reach(sel, sel.move)) { if (!d) continue; const [x, y] = k.split(',').map(Number); tile(x, y, 0x3080ff, 0.35, 0.05); }
  if (sel && mode === 'act') { for (const [x, y] of targets(sel)) tile(x, y, 0xff9a20, 0.3, 0.05); if (preview) for (const [x, y] of previewTiles()) tile(x, y, 0xffd060, 0.6, 0.09); }
  hud(); buttons();
}
function previewTiles() {
  const [x, y] = preview; if (sel.id === 'al') return [[x, y], ...DIRS.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => inB(a, b))];
  if (sel.id === 'fia') { const dx = x - sel.tx, dy = y - sel.ty, out = []; for (let i = 1; i < 9; i++) { const nx = sel.tx + dx * i, ny = sel.ty + dy * i; if (!inB(nx, ny)) break; out.push([nx, ny]); if (at(nx, ny)) break; } return out; }
  return [[x, y]];
}

// ---------- 介面按鈕 ----------
function buttons() {
  const box = $('turnBtns'); box.innerHTML = ''; const add = (t, fn, cls, dis) => { const b = document.createElement('button'); b.className = 'btn' + (cls ? ' ' + cls : ''); b.textContent = t; b.disabled = !!dis; b.onclick = e => { e.stopPropagation(); smp('card', 0.25); fn(); }; box.appendChild(b); };
  if (phase !== 'player') return;
  if (sel && !sel.acted) {
    add(`${sel.act}`, () => { mode = 'act'; preview = null; info(`${sel.name}・${sel.act}：${sel.ad}。點一格預覽，再點一次確定`); refresh(); }, mode === 'act' ? 'main' : '', !targets(sel).length);
    if (sel.id === 'gren') add('守護', () => doGuard(), '');
    add('待命', () => { sel.acted = true; sel = null; mode = null; nextHint(); refresh(); });
  }
  add('結束回合', () => endTurn(), sel ? '' : 'main');
}
function nextHint() { const left = party().filter(u => !u.dead && !u.acted); info(left.length ? `還能行動：${left.map(u => u.name).join('、')}。點他們，或結束回合` : '大家都行動過了。按「結束回合」'); }
function select(u) { sel = u; mode = u.moved ? 'act' : 'move'; preview = null; info(u.moved ? `${u.name}：選一個行動` : `${u.name}：點藍色格子移動（最多 ${u.move} 格），或直接選行動`); refresh(); }

// ---------- 點擊格子 ----------
$('cv').addEventListener('click', async e => {
  if (phase !== 'player' || ui.busy || !units.length) return;
  const g = screenToGround(e.clientX, e.clientY); if (!g) return; const x = Math.floor(g.x / T), y = Math.floor(g.y / T); if (!inB(x, y)) return;
  const u = at(x, y);
  if (sel && mode === 'act' && targets(sel).some(([a, b]) => a === x && b === y)) {
    if (preview && preview[0] === x && preview[1] === y) { await doAct(sel, x, y); return; }
    preview = [x, y]; info('再點一次同一格確定；點別格換目標'); refresh(); return;
  }
  if (u && u.team === 'p' && !u.acted) { select(u); smp('card', 0.2); return; }
  if (u && u.team === 'e') { const d = EST[u.type]; info(`${d.n}（${u.hp}/${u.mhp}）：${d.d}`); return; }
  if (sel && mode === 'move' && !sel.moved) { const r = reach(sel, sel.move), k = x + ',' + y; if (r.has(k) && r.get(k) > 0) { const s = sel; phase = 'anim'; s.moved = true; await walk(s, x, y); phase = 'player'; mode = 'act'; select(s); } }
});

// ---------- 動畫 ----------
function tween(u, x, y, dur) { return new Promise(res => { tweens.push({ u, x0: u.x, y0: u.y, x1: x, y1: y, t: 0, dur, res }); }); }
async function walk(u, x, y) { u.face = Math.atan2(y - u.ty, x - u.tx); u.tx = x; u.ty = y; u.v.play('Running_A', true, 1.2); smp('step', 0.3); await tween(u, cx(x), cx(y), 0.28); u.v.play('Idle'); }

// ---------- 傷害與推擠 ----------
async function damage(u, d, src) {
  if (!u || u.dead || d <= 0) return;
  const G = gren();
  if (u.team === 'p' && u !== G && G && !G.dead && G.guard && md(u.tx, u.ty, G.tx, G.ty) === 1) { floatT(G.x, G.y - 40, '守護！', '#ffcf6b', 15); smp('block', 0.5); u = G; }
  u.hp -= d; floatT(u.x, u.y - 26, '-' + d, u.team === 'p' ? '#ff6050' : '#fff', 18); smp(u.team === 'p' ? 'hurt' : 'hit', 0.45);
  burst(u.x, u.y, u.team === 'p' ? '#ff6050' : '#ffd0a0', 8, 120, 0.4); u.v.emissive(u.team === 'p' ? 0xff2010 : 0xffffff, 0.8); setTimeout(() => u.v && u.v.emissive(0, 0), 120);
  if (u.team === 'p') { S.shake = 6; if (u !== G && u.hp === 1) floatT(u.x, u.y - 44, u.id === 'al' ? '葛倫叔……！' : '我撐不住了！', '#ffd0a0', 14); }
  if (u.hp <= 0) await kill(u);
  hud();
}
async function kill(u) {
  u.dead = true; u.hp = 0; u.intent = null;
  if (u.team === 'e') { smp('bones', 0.5); burst(u.x, u.y, '#ffb060', 14, 150, 0.6); flash(u.x, u.y, 0xffa040, 0.2, 60); u.v.once('Death_C_Skeletons', 1.4, 99); const c = u.v; setTimeout(() => { c.root.visible = false; }, 1800); corpses.push(c); return; }
  u.v.once('Death_A', 0.7, 99); hud();
  if (u.id === 'gren') return;
  tone(196, 1.6, 'sine', 0.1, -40); await wait(900); await ctx.onDown(u.id);
}
async function push(u, dx, dy) {
  if (!u || u.dead) return; const nx = u.tx + dx, ny = u.ty + dy, b = inB(nx, ny) ? at(nx, ny) : null;
  if (!inB(nx, ny) || b) { floatT(u.x, u.y - 40, '撞！', '#ffb070', 14); smp('block', 0.4); S.shake = 5; await damage(u, 1); if (b) await damage(b, 1); return; }
  u.tx = nx; u.ty = ny; await tween(u, cx(nx), cx(ny), 0.16);
}

// ---------- 玩家的行動 ----------
async function doAct(u, x, y) {
  phase = 'anim'; mode = null; preview = null; clearTiles(); u.face = Math.atan2(y - u.ty, x - u.tx);
  if (u.id === 'gren') { const t = at(x, y), dx = x - u.tx, dy = y - u.ty; u.v.once('1H_Melee_Attack_Chop', 1.4, 0.4); smp('swing', 0.5); await wait(260); await damage(t, 2); await push(t, dx, dy); }
  if (u.id === 'al') { u.v.once('Spellcast_Shoot', 1.3, 0.5); tone(220, 0.25, 'sawtooth', 0.04, -120); const b = ball(0xff7a20, 0.35); for (let i = 0; i <= 10; i++) { const k = i / 10; b.position.set((u.x + (cx(x) - u.x) * k) * U, 1.3 + Math.sin(k * Math.PI) * 1.5, (u.y + (cx(y) - u.y) * k) * U); await wait(28); } b.visible = false;
    ringFx(cx(x), cx(y), 70, 0xff7a20, 0.4); smp('boom', 0.5); flash(cx(x), cx(y), 0xff6a20, 0.3); S.shake = 6; await damage(at(x, y), 2); for (const [dx, dy] of DIRS) await damage(at(x + dx, y + dy), 1); }
  if (u.id === 'fia') { const dx = x - u.tx, dy = y - u.ty, t = lineHit(u.tx, u.ty, dx, dy); u.v.once('Spellcast_Shoot', 1.5, 0.4); smp('swing', 0.4, 1.5);
    const b = ball(0xffe0a0, 0.16), ex = t ? t.x : cx(u.tx + dx * 7), ey = t ? t.y : cx(u.ty + dy * 7); for (let i = 0; i <= 8; i++) { const k = i / 8; b.position.set((u.x + (ex - u.x) * k) * U, 1.3, (u.y + (ey - u.y) * k) * U); await wait(20); } b.visible = false;
    if (t) { await damage(t, 1); await push(t, dx, dy); } }
  u.acted = true; u.moved = true; sel = null; await afterAction();
}
function doGuard() { const G = sel; G.guard = true; G.acted = true; G.moved = true; sel = null; mode = null; floatT(G.x, G.y - 40, '守護', '#ffcf6b', 16); smp('block', 0.5); ringFx(G.x, G.y, 60, 0xffcf6b, 0.4); G.v.once('Spellcast_Raise', 1.4, 0.4); info('葛倫會替相鄰的同伴擋下這一輪的攻擊'); refresh(); }
async function afterAction() { if (checkEnd()) return; phase = 'player'; nextHint(); refresh(); }
function checkEnd() {
  const G = gren(); if (G.dead) { phase = 'idle'; clearTiles(); setTimeout(() => finish(true), 1200); return true; }
  if (!foes().length) { phase = 'idle'; clearTiles(); setTimeout(() => finish(false), 900); return true; }
  return false;
}
function finish(grenDown) { if (!fightDone) return; const f = fightDone; fightDone = null; setDrone('calm'); $('turnBtns').innerHTML = ''; info(''); f({ grenDown }); }
function startPlayer() { turnN++; phase = 'player'; sel = null; mode = null; for (const u of party()) { u.acted = u.dead; u.moved = u.dead; u.guard = false; } banner(`第 ${turnN} 回合`, ''); nextHint(); refresh(); }

// ---------- 敵人的回合 ----------
async function endTurn() {
  phase = 'anim'; sel = null; mode = null; clearTiles(); buttons(); info('敵人行動中……');
  for (const e of foes()) { if (e.dead || !e.intent) continue; refreshQuiet(e); await strike(e); if (checkEnd()) return; await wait(150); }
  for (const u of party()) u.guard = false;
  await enemyPlan(); if (checkEnd()) return; startPlayer();
}
function refreshQuiet(e) { clearTiles(); for (const [x, y] of intentTiles(e)) tile(x, y, 0xff2a10, 0.7, 0.07); }
async function strike(e) {
  const [dx, dy] = e.intent; e.face = Math.atan2(dy, dx);
  if (e.type === 'archer') { e.v.once('Spellcast_Shoot', 1.2, 0.5); smp('swing', 0.3, 1.4); const t = lineHit(e.tx, e.ty, dx, dy), b = ball(0xff5030, 0.25), ex = t ? t.x : cx(e.tx + dx * 7), ey = t ? t.y : cx(e.ty + dy * 7);
    for (let i = 0; i <= 8; i++) { const k = i / 8; b.position.set((e.x + (ex - e.x) * k) * U, 1.3, (e.y + (ey - e.y) * k) * U); await wait(22); } b.visible = false; if (t) await damage(t, e.dmg); return; }
  e.v.once(e.type === 'brute' ? '2H_Melee_Attack_Chop' : '1H_Melee_Attack_Chop', 1.2, 0.5); await wait(330); smp(e.type === 'brute' ? 'boom' : 'swing', 0.45, e.type === 'brute' ? 0.8 : 1);
  for (const [x, y] of intentTiles(e)) { burst(cx(x), cx(y), '#ff8060', 8, 100, 0.4, 0.4); if (e.type === 'brute') { ringFx(cx(x), cx(y), 40, 0xff6030, 0.3); S.shake = 8; } await damage(at(x, y), e.dmg); }
}
async function enemyPlan() { // 每個敵人：走到能打到人的位置，鎖定方向
  for (const e of foes()) {
    const R = reach(e, e.move), ps = party().filter(u => !u.dead); let best = null;
    for (const [k, d] of R) { const [x, y] = k.split(',').map(Number);
      for (const p of ps) { let dir = null, sc = (p.id !== 'gren' ? 3 : 0) + (4 - p.hp) * 0.4 - d * 0.1;
        if (e.type === 'archer') { if ((x === p.tx || y === p.ty) && md(x, y, p.tx, p.ty) >= 2) { const dx = Math.sign(p.tx - x), dy = Math.sign(p.ty - y); if (firstFrom(x, y, dx, dy, e) === p) { dir = [dx, dy]; sc += 1; } } }
        else if (md(x, y, p.tx, p.ty) === 1) dir = [p.tx - x, p.ty - y];
        if (dir && (!best || sc > best.sc)) best = { x, y, dir, sc }; } }
    if (!best) { let bd = 1e9; const near = ps.reduce((a, p) => md(e.tx, e.ty, p.tx, p.ty) < md(e.tx, e.ty, a.tx, a.ty) ? p : a, ps[0]);
      for (const [k] of R) { const [x, y] = k.split(',').map(Number), d = md(x, y, near.tx, near.ty); if (d < bd) { bd = d; const ax = near.tx - x, ay = near.ty - y; best = { x, y, dir: Math.abs(ax) >= Math.abs(ay) && ax ? [Math.sign(ax), 0] : [0, Math.sign(ay) || 1] }; } } }
    if (best.x !== e.tx || best.y !== e.ty) await walk(e, best.x, best.y);
    e.intent = best.dir; e.face = Math.atan2(best.dir[1], best.dir[0]);
  }
  refresh();
}
function firstFrom(x, y, dx, dy, self) { for (let i = 1; i < 9; i++) { const nx = x + dx * i, ny = y + dy * i; if (!inB(nx, ny)) return null; const t = at(nx, ny); if (t && t !== self) return t; } return null; }

// ---------- 每一幀 ----------
export function update(dt) { idle(dt); }
export function idle(dt) {
  for (const tw of tweens) { tw.t += dt; const k = clamp(tw.t / tw.dur, 0, 1), s = k * k * (3 - 2 * k); tw.u.x = tw.x0 + (tw.x1 - tw.x0) * s; tw.u.y = tw.y0 + (tw.y1 - tw.y0) * s; if (k >= 1) { tw.done = true; tw.res(); } }
  tweens = tweens.filter(t => !t.done);
  for (const u of units) { if (!u.v) continue; u.v.place(u.x, u.y, u.face); u.v.lock -= dt; if (!u.dead && u.v.lock <= 0 && u.v.cur !== 'Running_A') u.v.play('Idle'); u.v.mixer.update(dt); }
  for (const m of tiles) if (m.userData.pulse) m.material.opacity = m.userData.base * (0.75 + Math.sin(S.time * 5) * 0.25);
  camUpdate(dt, cx((COLS + 1) / 2), cx((ROWS + 1) / 2) + 18, 0, 62, 24, 14.5);
}
export function draw(o) {
  for (const e of foes()) { const [x, y, ok] = project(e.x, e.type === 'brute' ? 3.9 : 3.2, e.y); if (!ok) continue;
    o.font = 'bold 12px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; const s = '●'.repeat(e.hp); o.strokeText(s, x, y); o.fillStyle = '#ff6050'; o.fillText(s, x, y);
    if (e.intent && phase !== 'anim') { const ts = intentTiles(e); for (const [tx, ty] of ts) { const [a, b, ok2] = project(cx(tx), 0.3, cx(ty)); if (!ok2) continue; o.font = 'bold 14px sans-serif'; o.strokeText('⚔' + e.dmg, a, b); o.fillStyle = '#ffd0c0'; o.fillText('⚔' + e.dmg, a, b); if (e.type === 'archer') break; } } }
  for (const u of party()) { if (u.dead) continue; const [x, y, ok] = project(u.x, 3.1, u.y); if (!ok) continue; o.font = 'bold 12px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; o.strokeText(u.name, x, y - 10); o.fillStyle = u.color; o.fillText(u.name, x, y - 10);
    o.font = '11px sans-serif'; const s = '❤'.repeat(Math.max(0, u.hp)); o.strokeText(s, x, y + 4); o.fillStyle = '#ff7060'; o.fillText(s, x, y + 4); if (u.guard) { o.font = '16px sans-serif'; o.fillText('🛡️', x, y - 28); } }
}
export const _t = { get units() { return units; }, get phase() { return phase; }, endTurn, doAct, select, get sel() { return sel; } };
