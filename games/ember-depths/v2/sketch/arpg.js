// 草圖一：即時動作。你操作葛倫；阿爾、菲雅由電腦控制，會自己打、自己閃（不一定閃得掉）
import { $, S, T, U, rand, clamp, dist, angDiff, CLIPS, Char, buildArena, addProp, moveEnt, teleFx, dropFx, slashFx, ringFx, ball, burst, flash, floatT, smp, tone, setDrone,
  camUpdate, worldDir, project, banner, wait } from './engine.js?v=e5d';
import { PARTY } from './story.js?v=e5d';

const STAT = { gren: { hp: 170, dmg: 17, aspd: 1.3, rng: 66, move: 150 }, al: { hp: 55, dmg: 13, aspd: 0.85, rng: 250, move: 132, dodge: 0.3 }, fia: { hp: 65, dmg: 9, aspd: 1.5, rng: 290, move: 155, dodge: 0.65 } };
const EN = { minion: { hp: 34, dmg: 14, spd: 85, r: 14, model: 'skel_minion', sc: 1 }, archer: { hp: 24, dmg: 12, spd: 80, r: 14, model: 'skel_rogue', sc: 1, w: 'w_crossbow' }, brute: { hp: 110, dmg: 30, spd: 60, r: 20, model: 'skel_warrior', sc: 1.28, w: 'w_axe', sh: 'w_shield_large_a' } };
let party = [], enemies = [], shots = [], eshots = [], corpses = [], fightDone = null, ctx = null, taunt = 0, downQ = [];
const g = () => party[0];
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, keys = {}, JOY_R = 60;

export function setup() {
  buildArena(12, 10); addProp('pillar', 3 * T, 4 * T, 1, 0, 16); addProp('pillar', 10 * T, 4 * T, 1, 0, 16); addProp('barrel_large', 1.6 * T, 9.4 * T, 1); addProp('box_large', 11.3 * T, 8.6 * T, 1, 0.5);
  party = PARTY().map((d, i) => { const s = STAT[d.id], c = new Char(d.model, CLIPS.hero); if (d.w) c.hold('handslotr', d.w); c.play('Idle');
    return { ...d, ...s, mhp: s.hp, x: (5 + i * 1.5) * T, y: 9 * T, r: 14, face: -Math.PI / 2, v: c, atkT: 0.5, dead: false, dT: 0, dodgeT: 0, iT: 0, skT: 0, flee: null, seen: new Set() }; });
  enemies = []; shots = []; eshots = []; corpses = []; taunt = 0; downQ = [];
  $('party').classList.remove('hide'); $('btnDodge').classList.remove('hide'); $('btnSkill').classList.remove('hide'); $('turnBar').classList.add('hide');
  hud();
}
export function teardown() { for (const m of party) m.v.dispose(); for (const e of enemies) e.v && e.v.dispose(); for (const c of corpses) c.c.dispose(); party = []; enemies = []; $('btnDodge').classList.add('hide'); $('btnSkill').classList.add('hide'); $('party').classList.add('hide'); }
export const focus = () => g() || { x: 7 * T, y: 6 * T };

export function fight(n, c) {
  ctx = c;
  for (const m of party) if (!m.dead) { m.hp = m.mhp; m.x = (5 + party.indexOf(m) * 1.5) * T; m.y = 9.5 * T; } hud();
  const list = n === 1 ? ['minion', 'minion', 'minion'] : ['minion', 'minion', 'archer', 'archer', 'brute'];
  list.forEach((t, i) => spawn(t, (2.5 + i * (9 / Math.max(1, list.length - 1))) * T, (n === 1 ? 3 : 2.5 + (i % 2)) * T));
  setDrone('fight'); banner(n === 1 ? '骷髏！' : '更多骷髏', n === 1 ? '左邊拖曳移動，💨 翻滾閃開紅色預警' : '📣 怒吼可以讓敵人只打你，保護同伴');
  return new Promise(res => { fightDone = res; });
}
function spawn(type, x, y) {
  const d = EN[type], c = new Char(d.model, CLIPS.skel); c.root.scale.setScalar(d.sc); if (d.w) c.hold('handslotr', d.w); if (d.sh) c.hold('handslotl', d.sh);
  c.once('Spawn_Ground_Skeletons', 1.6); const e = { type, x, y, r: d.r, hp: d.hp, mhp: d.hp, dmg: d.dmg, spd: d.spd, v: c, st: 'rise', t: 1.2, cd: rand(0.5, 1.4), face: Math.PI / 2, flash: 0, kx: 0, ky: 0 };
  c.place(x, y, e.face); enemies.push(e);
}
function hud() {
  $('party').innerHTML = party.map(m => `<div class="pm ${m.dead ? 'dead' : ''}"><b style="color:${m.color}">${m.name}</b><div class="bar"><i style="width:${clamp(m.hp / m.mhp * 100, 0, 100)}%"></i></div></div>`).join('');
}
const alive = () => party.filter(m => !m.dead);

// ---------- 傷害 ----------
function hurt(m, d, src) {
  if (m.dead) return;
  if (m.iT > 0) { if (m === g()) { floatT(m.x, m.y - 30, '閃過！', '#9fe8ff', 15); tone(1400, 0.15, 'triangle', 0.05, 300); } return; }
  m.hp -= d; floatT(m.x, m.y - 26, Math.round(d), m === g() ? '#ff6050' : '#ffb090', 15); smp('hurt', m === g() ? 0.5 : 0.35, m === g() ? 1 : 1.3);
  m.v.emissive(0xff2010, 0.7); setTimeout(() => m.v && m.v.emissive(0, 0), 90); if (src) { const a = Math.atan2(m.y - src.y, m.x - src.x); moveEnt(m, Math.cos(a) * 10, Math.sin(a) * 10); }
  if (m === g()) { S.shake = Math.max(S.shake, 6); $('hurt').style.opacity = 1; setTimeout(() => $('hurt').style.opacity = 0, 140); }
  else if (m.hp > 0 && m.hp < m.mhp * 0.35 && !m.warned) { m.warned = true; floatT(m.x, m.y - 40, m.id === 'al' ? '葛倫叔……！' : '我撐不住了！', '#ffd0a0', 14); }
  if (m.hp <= 0) down(m);
  hud();
}
function down(m) {
  m.dead = true; m.hp = 0; m.v.once('Death_A', 0.7, 99); hud();
  if (m === g()) { setTimeout(() => finish(true), 1400); return; }
  S.shake = 8; tone(196, 1.6, 'sine', 0.1, -40); downQ.push({ id: m.id, t: 0.9 });
}
function hitEnemy(e, d, kb = 120) {
  if (e.dead) return; e.hp -= d; e.flash = 0.1; smp('hit', 0.35); burst(e.x, e.y, '#ffd0a0', 5, 120, 0.3); floatT(e.x + rand(-8, 8), e.y - 24, Math.round(d), '#fff', 13);
  const a = Math.atan2(e.y - g().y, e.x - g().x); e.kx += Math.cos(a) * kb; e.ky += Math.sin(a) * kb;
  if (e.hp <= 0) { e.dead = true; if (e.tele) { dropFx(e.tele); e.tele = null; } smp('bones', 0.45); burst(e.x, e.y, '#ffb060', 14, 150, 0.6); flash(e.x, e.y, 0xffa040, 0.2, 60);
    const c = e.v; e.v = null; c.emissive(0, 0); c.once('Death_C_Skeletons', 1.4, 99); corpses.push({ c, t: 2.2 });
    if (enemies.every(x => x.dead)) setTimeout(() => finish(false), 1100); }
}
function finish(grenDown) { if (!fightDone) return; const f = fightDone; fightDone = null; for (const e of enemies) if (e.tele) dropFx(e.tele); for (const s of eshots) if (s.m) s.m.visible = false; eshots = []; setDrone('calm'); f({ grenDown }); }

// ---------- 敵人 ----------
function pickTarget(e) { if (taunt > 0 && !g().dead) return g(); let best = null, bd = 1e9; for (const m of alive()) { const d = dist(e, m) * (m.id === 'gren' ? (e.type === 'archer' ? 1.8 : 1.15) : 1); if (d < bd) { bd = d; best = m; } } return best; }
function updEnemies(dt) {
  for (const e of enemies) {
    if (e.dead) continue; e.flash -= dt; e.kx *= Math.pow(0.002, dt); e.ky *= Math.pow(0.002, dt); moveEnt(e, e.kx * dt, e.ky * dt);
    if (e.st === 'rise') { if ((e.t -= dt) <= 0) e.st = 'chase'; continue; }
    const tg = pickTarget(e); if (!tg) continue; const d = dist(e, tg), a = Math.atan2(tg.y - e.y, tg.x - e.x); e.cd -= dt;
    if (e.st === 'wind') { e.t -= dt; if (e.type === 'archer' && e.t > 0.3) { e.aim = a; e.face = a; e.tele.a = a; } if (e.t <= 0) strike(e); continue; }
    if (e.st === 'rec') { if ((e.t -= dt) <= 0) e.st = 'chase'; continue; }
    let mx = Math.cos(a), my = Math.sin(a);
    if (e.type === 'archer') { const want = d < 160 ? -1 : d > 280 ? 1 : 0; mx *= want; my *= want; if (!want) { const s = Math.sin(S.time * 0.9 + e.x) > 0 ? 1 : -1; mx = Math.cos(a + Math.PI / 2) * s * 0.6; my = Math.sin(a + Math.PI / 2) * s * 0.6; }
      if (e.cd <= 0 && d < 380) { e.st = 'wind'; e.t = 0.85; e.aim = a; e.tele = teleFx({ kind: 'line', x: e.x, y: e.y, a, len: 420, w: 26, t: 0.85, max: 0.85 }); e.v.once('Spellcast_Shoot', 0.7, 0.85); } }
    else if (e.type === 'brute') { if (e.cd <= 0 && d < 150) { e.st = 'wind'; e.t = 1.0; e.tx = tg.x; e.ty = tg.y; e.tele = teleFx({ kind: 'disc', x: tg.x, y: tg.y, r: 82, t: 1, max: 1 }); e.v.once('2H_Melee_Attack_Chop', 0.8, 1); } }
    else if (e.cd <= 0 && d < 52) { e.st = 'wind'; e.t = 0.6; e.aim = a; e.tele = teleFx({ kind: 'arc', x: e.x, y: e.y, a, r: 72, deg: 90, t: 0.6, max: 0.6 }); e.v.once('1H_Melee_Attack_Chop', 0.9, 0.6); }
    if (e.st === 'chase') { for (const o of enemies) { if (o === e || o.dead) continue; const dd = dist(e, o); if (dd < e.r + o.r && dd > 0.1) { mx += (e.x - o.x) / dd * 0.7; my += (e.y - o.y) / dd * 0.7; } }
      const n = Math.hypot(mx, my); if (n > 0.01 && (e.type === 'archer' || d > 40)) moveEnt(e, mx / n * e.spd * dt, my / n * e.spd * dt); e.face = a; e.moving = n > 0.01; }
  }
}
function inShape(o, m) {
  if (o.kind === 'disc') return Math.hypot(m.x - o.x, m.y - o.y) < o.r + m.r * 0.5;
  if (o.kind === 'arc') return Math.hypot(m.x - o.x, m.y - o.y) < o.r + m.r && angDiff(Math.atan2(m.y - o.y, m.x - o.x), o.a) < Math.PI / 4 + 0.2;
  const dx = m.x - o.x, dy = m.y - o.y, al = dx * Math.cos(o.a) + dy * Math.sin(o.a), pe = Math.abs(-dx * Math.sin(o.a) + dy * Math.cos(o.a)); return al > 0 && al < o.len && pe < 18;
}
function strike(e) {
  const o = e.tele; e.tele = null; dropFx(o); e.st = 'rec';
  if (e.type === 'archer') { e.t = 0.5; e.cd = rand(1.6, 2.3); eshots.push({ x: e.x, y: e.y, vx: Math.cos(e.aim) * 340, vy: Math.sin(e.aim) * 340, dmg: e.dmg, life: 1.4, m: ball(0xff5030, 0.28) }); smp('swing', 0.25, 1.4); return; }
  if (e.type === 'brute') { e.t = 0.9; e.cd = rand(1.8, 2.5); ringFx(o.x, o.y, 82, 0xff6030, 0.4); S.shake = 10; smp('boom', 0.5, 0.8); burst(o.x, o.y, '#c8a080', 18, 160, 0.6, 0.4, 3); }
  else { e.t = 0.45; e.cd = rand(0.9, 1.4); slashFx(e.x, e.y, e.aim, 70, 90, 0xff8060); smp('swing', 0.3); }
  for (const m of alive()) if (inShape(o, m)) hurt(m, e.dmg, e);
}

// ---------- 同伴的電腦控制 ----------
function allyAI(m, dt) {
  // 看到預警：擲一次骰子決定閃不閃得掉
  for (const e of enemies) { const o = e.tele; if (!o || e.dead || m.seen.has(o)) continue; if (inShape(o, m) && e.t < 0.45) { m.seen.add(o); if (Math.random() < m.dodge) { const a = o.kind === 'line' ? o.a + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2 : Math.atan2(m.y - o.y, m.x - o.x); m.flee = { a, t: 0.45 }; } else floatT(m.x, m.y - 34, '！', '#ff8060', 16); } }
  if (m.flee) { m.flee.t -= dt; moveEnt(m, Math.cos(m.flee.a) * 260 * dt, Math.sin(m.flee.a) * 260 * dt); m.face = m.flee.a; m.mv = true; if (m.flee.t <= 0) m.flee = null; return; }
  const live = enemies.filter(e => !e.dead && e.st !== 'rise'); let t = null, td = 1e9; for (const e of live) { const d = dist(e, m); if (d < td) { td = d; t = e; } }
  let mx = 0, my = 0; const G = g();
  if (t) { const a = Math.atan2(t.y - m.y, t.x - m.x); if (td > m.rng * 0.85) { mx = Math.cos(a); my = Math.sin(a); } else if (td < 130) { mx = -Math.cos(a); my = -Math.sin(a); } else { const s = m.id === 'al' ? 1 : -1; mx = Math.cos(a + Math.PI / 2) * s * 0.4; my = Math.sin(a + Math.PI / 2) * s * 0.4; }
    if (!G.dead && dist(m, G) > 240) { const b = Math.atan2(G.y - m.y, G.x - m.x); mx += Math.cos(b); my += Math.sin(b); }
    m.atkT -= dt; if (m.atkT <= 0 && td < m.rng) { m.atkT = 1 / m.aspd; m.face = a; const sp = m.id === 'al' ? 330 : 520;
      shots.push({ x: m.x + Math.cos(a) * 14, y: m.y + Math.sin(a) * 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: m.dmg, life: m.rng / sp + 0.2, orb: m.id === 'al', m: ball(m.id === 'al' ? 0xff7a20 : 0xffe0a0, m.id === 'al' ? 0.28 : 0.15) });
      m.v.once('Spellcast_Shoot', 1.6, 0.25); if (m.id === 'al') tone(220, 0.12, 'sawtooth', 0.025, -100); else smp('swing', 0.2, 1.6); } }
  else if (!G.dead) { const ox = G.x + (m.id === 'al' ? -50 : 50), oy = G.y + 40, d = Math.hypot(ox - m.x, oy - m.y); if (d > 20) { mx = (ox - m.x) / d; my = (oy - m.y) / d; } }
  const n = Math.hypot(mx, my); m.mv = n > 0.05; if (m.mv) { moveEnt(m, mx / n * m.move * dt, my / n * m.move * dt); if (!t || m.atkT < 1 / m.aspd - 0.3) m.face = Math.atan2(my, mx); }
}

// ---------- 葛倫（玩家） ----------
function player(dt) {
  const G = g(); if (G.dead) return;
  let mx = joy.x, my = joy.y; const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (kx || ky) { [mx, my] = worldDir(kx, ky); }
  const mn = Math.hypot(mx, my); G.iT -= dt; G.dT -= dt; G.skT -= dt;
  if (G.dodgeT > 0) { G.dodgeT -= dt; moveEnt(G, Math.cos(G.dA) * 560 * dt, Math.sin(G.dA) * 560 * dt); G.mv = false; return; }
  if (mn > 0.08) { moveEnt(G, mx / mn * G.move * Math.min(1, mn) * dt, my / mn * G.move * Math.min(1, mn) * dt); if (G.atkT < 1 / G.aspd - 0.25) G.face = Math.atan2(my, mx); } G.mv = mn > 0.08;
  G.atkT -= dt; if (G.atkT > 0) return;
  let t = null, td = 1e9; for (const e of enemies) { if (e.dead || e.st === 'rise') continue; const d = dist(e, G); if (d < td && d < G.rng + e.r + 8) { td = d; t = e; } }
  if (!t) return; const a = Math.atan2(t.y - G.y, t.x - G.x); G.face = a; G.atkT = 1 / G.aspd;
  slashFx(G.x, G.y, a, G.rng + 10, 120); smp('swing', 0.4, 1); G.v.once('1H_Melee_Attack_Chop', 1.6, 0.25);
  for (const e of enemies) if (!e.dead && e.st !== 'rise' && dist(e, G) < G.rng + e.r && angDiff(Math.atan2(e.y - G.y, e.x - G.x), a) < Math.PI / 3 + 0.1) hitEnemy(e, G.dmg, 160);
}
export function dodge() { const G = g(); if (!G || G.dead || G.dT > 0 || !fightDone) return; let dx = joy.x, dy = joy.y; if (Math.hypot(dx, dy) < 0.1) { dx = Math.cos(G.face); dy = Math.sin(G.face); } G.dA = Math.atan2(dy, dx); G.dodgeT = 0.26; G.iT = 0.34; G.dT = 1.0; G.face = G.dA; G.v.once('Dodge_Forward', 1.9, 0.26); smp('step', 0.5); burst(G.x, G.y, '#c8c0b0', 6, 60, 0.4, 0.3, 1); }
export function roar() { const G = g(); if (!G || G.dead || G.skT > 0 || !fightDone) return; G.skT = 9; taunt = 4; ringFx(G.x, G.y, 160, 0xffcf6b, 0.5); smp('block', 0.6); tone(110, 0.5, 'sawtooth', 0.08, -30); G.v.once('Spellcast_Raise', 1.4, 0.3); floatT(G.x, G.y - 40, '衝著我來！', '#ffcf6b', 16); S.shake = 6; }

// ---------- 每一幀 ----------
export function update(dt) {
  if (!fightDone) { idle(dt); return; }
  if (downQ.length) { downQ[0].t -= dt; if (downQ[0].t <= 0) { const d = downQ.shift(); ctx.onDown(d.id); } }
  taunt -= dt; player(dt); for (const m of alive()) if (m !== g()) allyAI(m, dt); updEnemies(dt);
  for (const s of shots) { if (s.dead) continue; s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
    const boom = () => { s.dead = true; if (s.orb) { ringFx(s.x, s.y, 52, 0xff7a20, 0.3); smp('boom', 0.2, 1.4); for (const e of enemies) if (!e.dead && e.st !== 'rise' && Math.hypot(e.x - s.x, e.y - s.y) < 52 + e.r) hitEnemy(e, s.dmg, 120); } };
    if (s.life <= 0 || s.x < T || s.y < T || s.x > 13 * T || s.y > 11 * T) { boom(); continue; }
    for (const e of enemies) if (!e.dead && e.st !== 'rise' && (e.x - s.x) ** 2 + (e.y - s.y) ** 2 < (e.r + 6) ** 2) { if (s.orb) boom(); else { s.dead = true; hitEnemy(e, s.dmg, 60); } break; } }
  for (const s of eshots) { if (s.dead) continue; s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.life <= 0 || s.x < T || s.y < T || s.x > 13 * T || s.y > 11 * T) { s.dead = true; continue; }
    for (const m of alive()) if ((m.x - s.x) ** 2 + (m.y - s.y) ** 2 < (m.r + 6) ** 2) { if (m.iT > 0) continue; s.dead = true; hurt(m, s.dmg, s); break; } }
  for (const s of [...shots, ...eshots]) { if (s.dead && s.m) { s.m.visible = false; s.m = null; } else if (s.m) s.m.position.set(s.x * U, 1.3, s.y * U); }
  shots = shots.filter(s => !s.dead); eshots = eshots.filter(s => !s.dead);
  idle(dt);
  $('btnDodge').querySelector('u').style.height = clamp(g().dT / 1 * 100, 0, 100) + '%'; $('btnSkill').querySelector('u').style.height = clamp(g().skT / 9 * 100, 0, 100) + '%';
}
export function idle(dt) { // 動畫、鏡頭（對話時也要跑）
  for (const m of party) { m.v.place(m.x, m.y, m.face); m.v.lock -= dt; if (!m.dead && m.v.lock <= 0) m.v.play(m.mv ? 'Running_A' : 'Idle', true, m.mv ? m.move / 150 : 1); m.v.mixer.update(dt); }
  for (const e of enemies) { if (e.dead) continue; e.v.place(e.x, e.y, e.face); e.v.lock -= dt; if (e.v.lock <= 0) e.v.play(e.moving && e.st === 'chase' ? 'Running_A' : 'Idle', true, e.spd / 90); e.v.emissive(e.flash > 0 ? 0xffffff : 0, e.flash > 0 ? 0.8 : 0); e.v.mixer.update(dt); }
  for (const c of corpses) { c.t -= dt; c.c.mixer.update(dt); if (c.t < 0.8) c.c.root.position.y = -(0.8 - c.t) * 1.5; if (c.t <= 0) { c.c.dispose(); c.dead = true; } } corpses = corpses.filter(c => !c.dead);
  const G = g(); camUpdate(dt, G.x * 0.6 + 7 * T * 0.4, G.y * 0.6 + 6 * T * 0.4, Math.PI / 4, 52, 26, 7.5);
}
export function draw(o) {
  for (const e of enemies) { if (e.dead || e.hp >= e.mhp) continue; const [x, y, ok] = project(e.x, e.type === 'brute' ? 3.8 : 3.2, e.y); if (!ok) continue; o.fillStyle = '#000a'; o.fillRect(x - 15, y, 30, 4); o.fillStyle = '#e04030'; o.fillRect(x - 15, y, 30 * clamp(e.hp / e.mhp, 0, 1), 4); }
  for (const m of party) { if (m.dead) continue; const [x, y, ok] = project(m.x, 3.1, m.y); if (!ok) continue; o.font = 'bold 12px sans-serif'; o.fillStyle = m.color; o.strokeStyle = '#000'; o.lineWidth = 3; o.strokeText(m.name, x, y - 8); o.fillText(m.name, x, y - 8); o.fillStyle = '#000a'; o.fillRect(x - 16, y, 32, 4); o.fillStyle = m.hp < m.mhp * 0.35 ? '#ff4030' : '#60d060'; o.fillRect(x - 16, y, 32 * clamp(m.hp / m.mhp, 0, 1), 4); }
  if (taunt > 0 && g() && !g().dead) { const [x, y, ok] = project(g().x, 3.8, g().y); if (ok) { o.font = '18px sans-serif'; o.fillText('📣', x, y - 22); } }
  if (joy.id !== null) { o.strokeStyle = '#fff4'; o.lineWidth = 2; o.beginPath(); o.arc(joy.ox, joy.oy, JOY_R, 0, 7); o.stroke(); }
}

// ---------- 輸入 ----------
const cv = $('cv');
cv.addEventListener('pointerdown', e => { if (!party.length) return; if (joy.id === null && e.clientX < S.W * 0.6) { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; } });
addEventListener('pointermove', e => { if (e.pointerId !== joy.id) return; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const d = Math.hypot(dx, dy); if (d > JOY_R) { joy.ox += dx * (1 - JOY_R / d); joy.oy += dy * (1 - JOY_R / d); dx = e.clientX - joy.ox; dy = e.clientY - joy.oy; } if (Math.hypot(dx, dy) < 8) { joy.x = joy.y = 0; return; } [joy.x, joy.y] = worldDir(dx / JOY_R, dy / JOY_R); });
const jEnd = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; } }; addEventListener('pointerup', jEnd); addEventListener('pointercancel', jEnd);
addEventListener('keydown', e => { const k = e.key.toLowerCase(); keys[k] = true; if (!party.length) return; if (k === ' ') { dodge(); e.preventDefault(); } if (k === 'q') roar(); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
$('btnDodge').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); dodge(); });
$('btnSkill').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); roar(); });
export const _t = { get party() { return party; }, get enemies() { return enemies; }, joy };
