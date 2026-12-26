// 第四十七個：遊戲流程
import * as W from './world.js';
import { Actor, stepActors, clearActors, actors, LOOK } from './actors.js';
import { ROOMS, enter, room, findPath, nearFree, blocked, regrid } from './rooms.js';
import { SPOT, TOGETHER } from './habits.js';
import * as D from './data.js';
import * as G from './state.js';
import * as U from './ui.js';
import { sfx, audioInit, ambience, music, setFar, toggleMute, isMuted, duck, resetKnock } from './audio.js';
import { crowd } from './crowd.js';
import * as keep from './keep.js';
const { $, Q, FF, wait } = U, { P, NAMES, ITEMS, SC } = D;

// ---------- 存檔 ----------
let S = null;
// 一段戲沒演完就關掉，下次要從那一段的開頭接回來：所以戲還在演的時候先不記，演完才記。save(1) 是演到一半、可是從這裡接也沒問題的地方。
const live = new Set(); let pend = false, calm = 0;
const save = now => { if (mode === 'title') return; if (now === 1 || !live.size) { pend = false; keep.write(S); } else pend = true; };
const run = async f => { const t = {}; live.add(t); try { return await f(); } finally { live.delete(t); if (!live.size && pend) save(); } };
const rec = (k, v = '') => { S.log.push([Math.round(S.sec), k, v]); if (S.log.length > 900) S.log.splice(0, 100); };

// ---------- 場上的人 ----------
const C = {}; // 名字 → 人
let party = [], mode = 'title', panelFor = null, focus = null, speakLast = null, statues = null;
const lead = () => C[party[0]], here = id => !!C[id];
const stairY = R => R.stairs ? (x, z) => { const [a, b, z0, z1, h] = R.stairs; return x > a - 0.2 && x < b + 0.2 && z < z0 ? Math.min(1, (z0 - z) / (z0 - z1)) * h : 0; } : null;
const partyFor = () => S.ch === 1 ? ['mona', 'fia', 'al', 'rock'] : S.ch === 2 ? ['gren', ...['hack', 'ida', 'oa'].filter(k => S.awake[k])] : S.ch === 3 ? (S.flag.homeDone ? ['gren', 'mira', 'fia', 'al'] : ['mira', 'gren']) : S.x && S.x.awake ? [S.stay === 'gren' ? 'mira' : 'gren', S.stay, 'fia', 'al', 'rock'] : [S.stay === 'gren' ? 'mira' : 'gren', 'fia', 'al', 'rock'];
const HOLD = { mona: { l: 'shield' }, fia: { b: 'bow' }, al: { l: 'lantern' }, rock: { b: 'sack' }, hack: {}, ida: { b: 'bow' }, oa: { b: 'sack' }, gren: { l: 'lantern' }, mira: {} };
const lampBy = () => party.find(p => HOLD[p] && HOLD[p].l === 'lantern' && C[p] && (p === 'al' || !party.includes('al')));
const VILLAGE = { tak: [4.9, -3.1, -0.2], popo: [1.75, 3.9, 2.9, 'Idle'], mimi: [-3.6, 1.5, 0.2], he: [-4.3, -1.2, -2.6], mona: [2.6, -5.6, -0.2], fia: [-2.0, 4.6, 0.7], al: [-2.6, 3.9, 0.9], rock: [3.3, 3.6, -0.7], gren: [3.3, 2.2, 1.0] };
const folk = () => S.ch === 1 ? ['tak', 'popo', 'mimi', 'he'] : S.ch === 2 ? ['tak', 'popo', 'mimi', 'he', 'mona', 'fia', 'al', 'rock'] : S.ch === 3 ? ['tak', 'popo', 'mimi', 'he', 'mona', 'rock', 'fia', 'al'] : ['tak', 'popo', 'mimi', 'he', 'mona'];
const nameOf = id => D.WHO[id] ? D.WHO[id][0] : NAMES[id] ? NAMES[id].n : '？？？';
const colorOf = id => D.WHO[id] ? D.WHO[id][1] : '#f0c890';
const spotOf = id => { const s = SPOT[id], t = TOGETHER[id], b = P[id].both; return t && b && S.awake[id] && S.awake[b.with] && S.ch !== 2 ? { room: t.room, up: t.st } : { room: P[id].room, up: s.up }; };
const isAwake = id => !!S.awake[id];

function spawnBelow(id) {
  const s = SPOT[id], sp = spotOf(id), aw = isAwake(id), st = aw ? sp.up : s.st;
  const a = new Actor(id, { skel: aw ? null : s.skel, tint: s.tint, sc: aw ? undefined : s.sc, x: st[0], z: st[1], y: s.y || 0, dir: st[2] }); a.floor = stairY(room); a.sitting = !!s.sit || /Sit/.test(st[3] || ''); a.pid = id; C[id] = a;
  if (aw) { a.rest(st[3] || 'Idle'); if (/Sit|Block|Cheer/.test(st[3] || '')) a.play(st[3], { fade: 0 }); for (const h of 'rlb') if (s[h] && !['dough', 'sheet', 'tongs', 'quill'].includes(s[h])) a.hold(h, s[h]); } else { for (const h of 'rlb') if (s[h]) a.hold(h, s[h]); if (s.noface) a.faceless(); a.gen = s.h(a); }
  return a;
}
// 離 (x, z) 最近、沒有東西也沒有人的地方
function openSpot(x, z, took, gap = 0.85) { const g2 = gap * gap; for (let r = 0; r < 4; r += 0.4) for (let i = 0; i < (r ? 12 : 1); i++) { const a = i / 12 * 6.283 + 0.3, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (!blocked(room, X, Z, 0.32) && took.every(o => (o.x - X) ** 2 + (o.z - Z) ** 2 > g2)) return { x: X, z: Z }; } return nearFree(room, x, z); }
// 站太近的人自己讓開一點
function apart(dt) { const L = []; for (const k in C) if (!C[k].deco) L.push(C[k]); for (const a of L) { if (!a.party || a.sitting || a.gen || a.path.length || a.lock > 0) continue; for (const b of L) { if (b === a) continue; const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), min = 0.42 * (a.sc + b.sc); if (d >= min || Math.abs(a.g.position.y - b.g.position.y) > 1) continue; const k = 1.1 * dt / (d || 1), sx = d < 0.02 ? (a.kid % 2 ? 1.1 : -1.1) * dt : dx * k, sz = d < 0.02 ? 0.5 * dt : dz * k; if (!blocked(room, a.x + sx, a.z + sz, 0.2)) { a.x += sx; a.z += sz; } else if (!blocked(room, a.x - sz, a.z + sx, 0.2)) { a.x -= sz; a.z += sx; } } } }
function spawnParty(x, z, dir) { party = partyFor(); const took = []; party.forEach((id, i) => { const p = openSpot(x + (i % 2 ? 0.9 : -0.7) * Math.ceil(i / 2), z + (dir ? Math.cos(dir) * -0.7 * i : 0.6 * i), took); took.push(p); const a = C[id] = new Actor(id, { x: p.x, z: p.z, dir: dir || 0 }); a.party = true; a.kid = i; const h = HOLD[id] || {}; for (const k in h) if (!(id === 'gren' && party.includes('al'))) a.hold(k, h[k]); a.speed = i ? 4.7 : 4.5; }); }

// ---------- 換地方 ----------
const AMB = { village: 'village', hall: 'cave', bakery: 'warm', tavern: 'warm', library: 'cave', yard: 'cave', gate: 'cave', forge: 'fire', river: 'fire', frost: 'cold', core: 'fire', home: 'home' };
const FAR = { village: 0.16, hall: 0.24, bakery: 0.18, tavern: 0.18, library: 0.34, yard: 0.26, gate: 0.6 };
function build(id, from) {
  U.clearMurmur(); clearActors(); for (const k in C) delete C[k]; statues = null; panelFor = null; $('panel').hidden = true; focus = null; markPool.forEach(m => m.el.remove()); markPool.length = 0;
  const R = enter(id, { lights: G.lights(S), gateOpen: S.ch >= 2 }, D.REG.slice(1)); if (S.ch === 4) W.ash.uAll.value = 1; if (S.ch >= 3 && id === 'frost') W.ash.uAll.value = 1;
  if (id === 'gate' && S.ch >= 2) R.exits = R.exits.slice(); if (id === 'frost' && S.ch >= 3) R.exits.push({ to: 'core', x: 0, z: -6.4, t: '火心' }); if (id === 'village') { R.exits[0].t = S.ch === 3 && !S.flag.homeDone ? '' : '下井'; }
  const e = R.exits.find(x => x.to === from); let [x, z] = R.at, dir = Math.PI; if (e) { const dx = -Math.sign(e.x) * (Math.abs(e.x) > 4 ? 2.0 : 0), dz = Math.abs(e.x) > 4 && e.side ? 0 : e.z > 0 ? -2.6 : 1.5; x = e.x + dx; z = e.z + dz; dir = Math.atan2(dx, dz || 0.001); } if (id === 'hall' && from === 'village') { x = 2.5; z = 4.6; dir = Math.PI; } if (id === 'village') { x = 0.2; z = 5.0; }
  spawnParty(x, z, dir);
  if (id === 'village') { for (const v of folk()) { if (party.includes(v)) continue; const p = VILLAGE[v], a = C[v] = new Actor(v, { x: p[0], z: p[1], dir: p[2] }); a.vid = v; if (v === 'mimi') a.hold('r', 'can'); if (v === 'tak') a.hold('r', 'arrow'); if (v === 'fia' || v === 'al') a.hold(v === 'al' ? 'r' : 'b', v === 'al' ? 'map' : 'bow'); } villagerLife(); }
  else for (const p in SPOT) { if (p === 'ella' && (S.ch !== 4)) continue; if (p === 'dune' && S.ch === 1 && G.lights(S) < 3) continue; if (spotOf(p).room === id && !(party.includes(p))) spawnBelow(p); }
  if (id === 'gate' && S.ch === 1) lightLimit(); if (id === 'core') coreCrowd(); if (id === 'frost') frostBed();
  if (S.ch === 4) placeX(id);
  for (const p in C) if (C[p].pid && isAwake(p) && S.ch < 4) addGlow(C[p]);
  ambience(AMB[id]); setFar(S.ch === 1 ? FAR[id] || 0 : 0); music({ level: S.ch === 4 ? 12 : Math.min(12, G.awakeN(S) * 0.8), soft: id === 'village' ? 1 : 0.8, key: id === 'frost' ? 247 : id === 'core' ? 196 : 220, on: true });
  freeCam(true); W.lantern.intensity = 0; if (!S.been.includes(id)) S.been.push(id); S.room = id; if (mode !== 'title') save();
}
let glowI = 0; // 醒來的人，身邊有顏色
function addGlow(a, now = true) { const v = W.ash.uC.value[glowI++ % 6]; const st = a; v.set(st.x, st.z, now ? 5.4 : 0.1); return v; }
function lightLimit() { const n = G.lights(S); if (n < G.NEED1) { room.area = [...room.area]; room.area[2] = 6.4 - n * 1.7; regrid(); } } // 照不到的地方走不過去
async function go(to) {
  if (mode === 'moving') return; mode = 'moving'; closePanel(); const from = S.room; await U.blackOn(); sfx('door', 0.4); glowI = 0; build(to, from); rec('去', ROOMS[to].n); await U.blackOff(); mode = 'free'; await onEnter(to);
}

// ---------- 鏡頭 ----------
const wide = () => W.view.w / W.view.h > 0.8;
function freeCam(snap) { const l = lead(); if (!l || !room) return; const [a, b, c, d] = room.area, m = wide() ? 1.4 : 2.6, c0 = W.cam; c0.k = 3.2; c0.tx = W.clamp(l.x * 0.75, a + 6 - m - 0.6, b - 6 + m + 0.6); if (b - a < 9) c0.tx = l.x * 0.35; c0.tz = W.clamp(l.z - 1.9, c + 2.4, d - 5.6); c0.ty = 0.8 + l.g.position.y * 0.5; c0.td = wide() ? 25 : 27; c0.tp = 0.8; c0.tyaw = c0.lastYaw = 0; if (snap) W.camSnap(); }
function shot(list, o = {}) { // 拍幾個人
  const A = list.filter(Boolean); if (!A.length) return; let x = 0, z = 0, y = 0, w = 0; A.forEach((a, i) => { const k = i ? 0.7 : 1; x += a.x * k; z += a.z * k; y += (a.g ? a.g.position.y : 0) * k; w += k; }); x /= w; z /= w; y /= w; let sp = 0; for (const a of A) sp = Math.max(sp, Math.hypot(a.x - x, (a.z - z) * 0.7));
  const c = W.cam; c.k = o.k || 3.6; c.tx = x; c.tz = z + (o.dz || 0); c.ty = y + (o.y ?? 1.35); c.td = (o.d || (wide() ? 12.5 : 14.5)) + sp * (wide() ? 1.4 : 3.0); c.tp = o.p ?? 0.46; c.tyaw = o.yaw || 0;
  if (o.yaw === undefined && list[0] && list[0].head) aim(list[0], list[1]);
}
let solid = null, solidOf = null; const ray = new W.THREE.Raycaster(), rv = new W.THREE.Vector3();
function hidden(px, py, pz, a, y) { // 從鏡頭看過去，(a, y) 有沒有被擋住：2 被東西、1 被人
  if (solidOf !== room) { solidOf = room; solid = []; room.root.updateMatrixWorld(true); room.root.traverse(m => { if (m.isMesh && m !== statues && !m.material.transparent && m.material.type !== 'ShaderMaterial') solid.push(m); }); }
  rv.set(a.x - px, y - py, a.z - pz); const D = rv.length(); rv.normalize(); ray.ray.origin.set(px, py, pz); ray.ray.direction.copy(rv); ray.far = D - 0.6; if (ray.intersectObjects(solid, false).length) return 2;
  for (const k in C) { const b = C[k]; if (b === a) continue; const dx = b.x - px, dy = b.top() - 0.6 * b.sc - py, dz = b.z - pz, t = dx * rv.x + dy * rv.y + dz * rv.z; if (t > 0 && t < D - 0.7 && Math.hypot(dx - rv.x * t, dy - rv.y * t, dz - rv.z * t) < 0.5 * b.sc) return 1; } return 0;
}
function aim(a, b) {
  const c = W.cam, dir = a.want ?? a.dir, now = c.lastYaw || 0, L = []; for (const [yw, pt] of [[0, 0], [0.4, 0], [-0.4, 0], [0.75, 0], [-0.75, 0], [0, 0.24], [0.4, 0.24], [-0.4, 0.24]]) L.push([yw, c.tp + pt, Math.max(0, 0.2 - Math.cos(dir - yw)) * 1.6 + Math.abs(yw) * 0.45 + Math.abs(yw - now) * 0.35 + pt]);
  L.sort((p, q) => p[2] - q[2]); let best = null, bs = 1e9; const hy = a.top() - 0.6 * a.sc;
  for (const [yw, pt, s0] of L) { if (s0 >= bs) break; const k = Math.cos(pt) * c.td, px = c.tx + Math.sin(yw) * k, py = c.ty + Math.sin(pt) * c.td, pz = c.tz + Math.cos(yw) * k; let s = s0 + [0, 2.2, 5][hidden(px, py, pz, a, hy)]; if (s < bs && hidden(px, py, pz, a, a.g.position.y + 0.5) === 2) s += 0.7; if (s < bs && b && b.head && hidden(px, py, pz, b, b.top() - 0.6 * b.sc) === 2) s += 1.2; for (const sd of [-1.7, 1.7]) for (const y of [0.3, 1.7]) if (s < bs && hidden(px, py, pz, { x: c.tx + Math.cos(yw) * sd, z: c.tz - Math.sin(yw) * sd }, a.g.position.y + y) === 2) s += 0.5; // 前景被擋掉一大塊的也不要
    if (s < bs) { bs = s; best = [yw, pt]; } }
  if (best) { c.tyaw = c.lastYaw = best[0]; c.tp = best[1]; }
}
// 背對鏡頭說話的人，側一點身，看得到臉
const sideOn = (a, t) => { const d = W.angTo(a, t), v = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(v) > 1.9 ? Math.sign(v) * (Math.abs(v) - 0.8) : d; };

const noted = () => C.al && C.al.party ? '📜 阿爾記下來了' : '📜 記下來了';
// ---------- 對話 ----------
async function say(lines, o = {}) {
  const was = mode; mode = 'talk'; $('marks').classList.add('off'); $('hud').hidden = true; $('goal').style.opacity = 0; U.clearMurmur(); let prev = null;
  for (const L of lines) {
    let [who, text, x = {}] = L; if (typeof text !== 'string') continue; if (x.turn) turnX();
    const id = who === 'x' ? 'x47' : who; let a = who ? C[id] : null; if (who && !a) { if (x.alt && C[x.alt]) { a = C[x.alt]; who = x.alt; text = x.t2 || text; } else continue; }
    if (x.s) sfx(x.s, 0.6); if (x.q) duck(4);
    if (x.cam && C[x.cam]) { shot([C[x.cam]], { d: 13 }); await wait(0.7); } if (x.camAt) { shot([{ x: x.camAt[0], z: x.camAt[1] }], { y: 0.8, d: wide() ? 19 : 15, p: 0.6 }); await wait(0.5); }
    if (a) {
      for (const k in C) { const b = C[k]; if (b === a || b.gen) continue; b.look(a); if (!b.sitting && !b.deco && !b.path.length && !o.still && W.dist(a, b) < 7) { const d = W.angTo(b, a) - (b.want ?? b.dir); if (Math.cos(d) < 0.45) b.face(a); } } const partner = prev && prev !== a && C[prev.key] === prev && W.dist(prev, a) < 5 ? prev : o.with && o.with !== a ? o.with : null; if (partner) { a.look(partner); if (!a.sitting && !a.gen && W.dist(a, partner) > 0.6 && !o.still) { const d = sideOn(a, partner); a.face(d); if (Math.abs(Math.cos(d - W.angTo(a, partner)) - 1) > 0.05) a.look(null); } }
      if (!x.cam && !x.camAt) shot(partner && W.dist(a, partner) < 5 ? [a, partner] : [a], { d: x.q ? 11.5 : undefined, p: x.q ? 0.36 : undefined }); a.talk(Math.min(2.2, text.length * 0.09)); if (x.a) { if (/Sit/.test(x.a)) { a.rest(x.a); a.sitting = true; } else a.once(x.a); }
    } else if (x.q && o.with) shot([o.with], { d: 11, p: 0.36 });
    if (x.sit && C.al) sitAl();
    if (x.face && C.toma) { C.toma.human(); C.toma.play('Idle'); W.burst(C.toma.x, 0.6, C.toma.z, 50); }
    effects(x, o.pid);
    if (a) { a.key = id; prev = a; if (a.id === 'x') await U.bubble(a, S.stay === 'gren' ? '他' : '她', '#f0c890', text, x.q); else await U.bubble(a, o.anon && a.pid && !isAwake(a.pid) ? '？？？' : nameOf(who), colorOf(who), text, x.q); } else await U.caption(text);
    if (x.soft) { S.soft[o.pid] = 1; const u = C[o.pid]; if (u) { u.gen = null; u.rest('Unarmed_Idle'); u.hold('l', null); } save(); }
  }
  for (const k in C) if (!C[k].gen) C[k].look(null); $('marks').classList.remove('off'); $('goal').style.opacity = 1; mode = was === 'talk' ? 'free' : was; if (mode === 'free') { $('hud').hidden = false; if (!o.hold) freeCam(); }
}
function effects(x, pid) {
  if (x.k && G.learn(S, x.k)) { const n = NAMES[[x.k].flat()[0].split('.')[0]].n; U.toast(`📜 記下來了：${n}`); sfx('note', 0.4); $('bNote').classList.add('new'); rec('聽到', n); save(); }
  if (x.see && G.see(S, pid, x.see)) { U.toast(noted()); sfx('note', 0.35); save(); } if (x.to && G.see(S, x.to[0], x.to[1])) { U.toast('📜 記下來了'); sfx('note', 0.35); save(); }
  if (x.item && !S.items.includes(x.item)) { S.items.push(x.item); U.toast(`${ITEMS[x.item].ic} 拿到：${ITEMS[x.item].n}`); sfx('good', 0.4); rec('拿到', ITEMS[x.item].n); save(); }
  if (x.tk && !S.tk.includes(x.tk)) { S.tk.push(x.tk); U.toast('📜 記下來了'); sfx('note', 0.35); save(); }
  if (x.light) sfx('lamp');
}
function sitAl() { const a = C.al; if (!a || room.id !== 'library') return; a.go(findPath(room, a, { x: 3.5, z: 4.6 }), 3); setTimeout(() => { if (C.al !== a) return; a.stop(); a.x = 3.4; a.z = 3.9; a.dir = a.want = -2.2; a.g.position.y = 0.05; a.rest('Sit_Chair_Idle'); a.sitting = true; }, 1300 / FF); }

// ---------- 走路：帶頭的走過去，其他人自己找位子 ----------
function moveTo(x, z) { const l = lead(), p = findPath(room, l, { x, z }); standUp(); l.go(p); const e = p[p.length - 1] || l, took = [e]; for (const k in C) if (!C[k].party && !C[k].deco) took.push(C[k]); const h = p.length > 1 ? Math.atan2(e.x - p[p.length - 2].x, e.z - p[p.length - 2].z) : Math.atan2(e.x - l.x, e.z - l.z); party.slice(1).forEach((id, i) => { const a = C[id], s = i % 2 ? 1 : -1, back = 0.9 + (i > 1 ? 0.9 : 0.2), sx = Math.cos(h) * s * 0.95, sz = -Math.sin(h) * s * 0.95; const q = openSpot(e.x - Math.sin(h) * back + sx, e.z - Math.cos(h) * back + sz, took); took.push(q); a.later = 0.08 + i * 0.12; a.dest = q; a.idle = 0; a.busy = null; }); l.idle = 0; }
function standUp() { for (const id of party) { const a = C[id]; a.sitting = false; a.idle = 0; a.rest('Idle'); if (!room.stairs) a.g.position.y = 0; if (a.held.r === 'map' || a.held.r === 'loaf') a.hold('r', null); a.look(null); } }
const arrived = () => party.every(id => !C[id].path.length && !C[id].dest);
const until = (f, max = 6) => new Promise(r => { const t0 = performance.now(), h = () => f() || performance.now() - t0 > max * 1000 / FF ? r() : setTimeout(h, 40); h(); });
// 大家圍過去
async function gather(t, r = 1.75, st) {
  standUp(); const R = room, by = t.pid && !isAwake(t.pid) && SPOT[t.pid].by, base = by ? { x: by[0], z: by[1] } : st ? { x: st[0], z: st[1] } : t, took = []; if (by) r = 0.9; for (const k in C) if (C[k] !== t && !party.includes(k) && !C[k].deco) took.push(C[k]); const free = (x, z) => !blocked(R, x, z, 0.3) && took.every(o => (o.x - x) ** 2 + (o.z - z) ** 2 > 0.72); const ang = [-1.35, 1.35, 0.85, -0.85, 1.95];
  party.forEach((id, i) => { const a = C[id]; if (a.keepSit) return; let best = null; for (const far of [0, 0.6, 1.3, 2.1]) { for (const k of [0, 0.35, -0.35, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) { const g = ang[i % 5] + k, q = r * (Math.abs(g) < 1.1 ? 1.45 : 1) + far, x = base.x + Math.sin(g) * q, z = base.z + Math.cos(g) * q; if (free(x, z)) { best = { x, z }; break; } } if (best) break; } best = best || openSpot(base.x, base.z, took); took.push(best); a.dest = null; a.go(findPath(R, a, best), 5.2); });
  await until(() => party.every(id => !C[id].path.length), 3.2); for (const id of party) { C[id].stop(); C[id].face(t); C[id].look(t); }
}
// 走來走去的人：鏡頭看整條路，不要追著跑
function shotOf(pid, low) { const c = SPOT[pid] && !isAwake(pid) && C[pid].gen && SPOT[pid].cam; if (c) shot([{ x: c[0], z: c[1] + (low ? 1.2 : 0) }], { d: c[2] * (wide() ? 0.8 : 1), y: c[3] - (low && !wide() ? 1.2 : 0), p: 0.56 }); else shot(low ? [C[pid]] : [C[pid], lead()], low ? { d: wide() ? 12 : 15, dz: 1.5, y: wide() ? 0.6 : -0.2, p: 0.5 } : { d: 14 }); }

// ---------- 孩子們自己的事：沒有人叫他們的時候 ----------
const LIKE = { mona: { who: 2, poi: 1 }, fia: { who: 3, poi: 2 }, al: { who: 1, poi: 2 }, rock: { who: 1, poi: 3 }, gren: { who: 2, poi: 1 }, hack: { who: 1, poi: 1 }, ida: { who: 1, poi: 1 }, oa: { who: 1, poi: 2 }, mira: { who: 1, poi: 2 } };
let speakT = 0;
function brain(dt) {
  speakT -= dt; for (const id of party) { const a = C[id]; if (!a) continue; if (a.dest) { a.later -= dt; if (a.later <= 0) { a.go(findPath(room, a, a.dest), a.speed); a.dest = null; } continue; } if (a.path.length) { a.idle = 0; continue; } if (!a.sitting && a.lock <= 0 && blocked(room, a.x, a.z, 0)) { a.go([openSpot(a.x, a.z, [])], 2); continue; } a.idle = (a.idle || 0) + dt; if (a.busy) { a.busy(dt); continue; }
    if (id === party[0]) { if (a.idle > 16 && !a.sitting && Math.random() < dt * 0.2) restPose(a, id); continue; }
    if (a.idle > 1.2 && Math.random() < dt * 0.55 && !lead().path.length) wander(a, id); }
}
function restPose(a, id) { a.rest('Sit_Floor_Idle'); a.sitting = true; if (id === 'al') a.hold('r', 'map'); if (id === 'rock' || id === 'oa') a.hold('r', 'loaf'); }
function wander(a, id) {
  if (a.idle > 11 && !a.sitting) return restPose(a, id); if (a.sitting) return; const L = LIKE[id] || { who: 1, poi: 1 }, opts = [];
  for (const k in C) { const u = C[k]; if (!u.pid || isAwake(k) || u.g.position.y > 0.5) continue; const i = nextObs(k, id); opts.push({ w: L.who * (i >= 0 ? 2 : 0.5), t: u, r: 1.9, done: () => { a.look(u); if (i >= 0 && speakT <= 0 && mode === 'free') { const ob = P[k].obs[i]; S.obs[k] = S.obs[k] || {}; S.obs[k][i] = 1; meet(k); U.murmur(a, ob[1], 3.4); speakT = 5; if (ob[2]) setTimeout(() => { if (G.see(S, k, ob[2])) { U.toast(noted()); sfx('note', 0.3); save(); } }, 900); if (ob[3] && ob[3].sit) sitAl(); } } }); }
  for (const k in room.poi) { const p = room.poi[k], sn = (S.poi[room.id] || {})[k]; opts.push({ w: L.poi * (sn ? 0.3 : 1), t: { x: p.st[0], z: p.st[1] }, r: 0.5, at: { x: p.at[0], z: p.at[1] }, done: () => { a.look({ x: p.at[0], z: p.at[1] }); if (Math.random() < 0.5) a.once('Interact'); } }); }
  if (id === 'al') opts.push({ w: 2.5, t: lead(), r: 1.0, done: () => a.look(lead()) }); if (id === 'fia' && S.ch === 1) opts.push({ w: 1, t: a, r: 0, done: () => { a.face(Math.PI * 0.05); a.look(null); } });
  let s = opts.reduce((n, o) => n + o.w, 0) * Math.random(); const o = opts.find(o => (s -= o.w) <= 0); if (!o) return; const g = Math.random() * 6.28, q = openSpot(o.t.x + Math.sin(g) * o.r, o.t.z + Math.cos(g) * o.r, Object.values(C).filter(u => u !== a && !u.deco).map(u => u.path.length ? u.path[u.path.length - 1] : u)); if (W.dist(q, lead()) > 7.5) return; a.go(findPath(room, a, q), 2.6); a.busy = () => { a.face(o.at || o.t); o.done(); a.busy = null; a.idle = 1.5; };
}
// 這個孩子對那個人，還有沒有說過的觀察（只先說前兩件，其他的要自己走過去看）
const nextObs = (pid, who) => P[pid].obs.findIndex((o, i) => i < 2 && o[0] === who && !(S.obs[pid] || {})[i]);
const meet = pid => { if (!S.met[pid]) { S.met[pid] = 1; rec('遇到', pid); save(); } };
// 村子裡的人也各做各的
function villagerLife(only) {
  const loop = (a, f) => { if (!only || a === C[only]) a.gen = f(a); };
  if (C.tak) loop(C.tak, function* (a) { while (true) { yield W.rand(1.5, 3); yield a.once('Interact', 0.8); if (Math.random() < 0.3) yield a.once('Use_Item', 0.7); } });
  if (C.mimi) loop(C.mimi, function* (a) { while (true) for (const x of [-4.4, -3.4, -2.6]) { a.go([{ x, z: 1.55 }], 1.6); yield () => !a.path.length; a.face(0.1); yield 0.3; yield a.once('Use_Item', 0.9); if (Math.random() < 0.3) yield a.once('Jump_Full_Short', 1.2); yield 0.8; } });
  if (C.he) loop(C.he, function* (a) { if (S.told.shan || S.ch === 4) { a.x = -2.2; a.z = -2.4; a.dir = a.want = 0.9; a.rest('Sit_Chair_Idle'); while (true) yield 9; } while (true) { for (let i = 0; i < 3; i++) yield a.once('Interact', 1.1); yield W.rand(1.5, 4); } });
  if (C.popo) loop(C.popo, function* (a) { const [x, z, d] = VILLAGE.popo; if (W.dist(a, { x, z }) > 0.4) { a.go([{ x, z }], 1.4); yield () => !a.path.length; a.face(d); } while (true) { yield W.rand(3, 6); yield a.once('Cheer', 0.7); } });
  if (C.gren && S.ch === 3) C.gren.look(C.mira);
}

// ---------- 點畫面 ----------
addEventListener('pointerup', () => { if (mode !== 'title') audioInit(); }, true);
let down = null;
$('cv').addEventListener('pointerdown', e => { audioInit(); down = [e.clientX, e.clientY, performance.now()]; });
$('cv').addEventListener('pointerup', e => { if (!down) return; const d = down; down = null; if (Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 24) return; if (panelFor) { closePanel(); return; } if (mode !== 'free') return; const h = pick(e.clientX, e.clientY); if (h) return act(h); const g = W.ground(e.clientX, e.clientY); if (g) { moveTo(g.x, g.z); sfx('step', 0.25); ping(g.x, g.z); } });
function targets() { const T = []; for (const k in C) { const a = C[k]; if (a.deco || (k === 'dune' && S.ch === 1 && G.lights(S) < G.NEED1)) continue; if (a.pid || a.vid || a.id === 'x') T.push({ k: 'who', id: k, a, x: a.x, z: a.z, y: a.g.position.y, h: (a.sitting ? 1.5 : 2.2) * a.sc, r: 40 }); else if (a.party) T.push({ k: 'kid', id: k, a, x: a.x, z: a.z, y: a.g.position.y, h: 2.1 * a.sc, r: 26 }); } if (S.ch <= 2 || S.ch === 4) for (const k in room.poi) { if (!((D.POI[room.id] || {})[k])) continue; const p = room.poi[k]; T.push({ k: 'poi', id: k, x: p.at[0], z: p.at[1], y: p.y - 0.4, h: 0.6, r: 34, p }); } for (const e of room.exits) if (e.t) T.push({ k: 'exit', id: e.to, x: e.x, z: e.z, y: e.y || 1.4, h: 0.3, r: 44, e }); return T; }
const edge = (x, y) => [W.clamp(x, 52, W.view.w - 52), W.clamp(y, 82, W.view.h - 96)]; // 出口的牌子不會跑出畫面
function pick(px, py) { let b = null, bd = 1; for (const t of targets()) { const a = W.project(t.x, t.y, t.z), c = W.project(t.x, t.y + t.h, t.z); if (!a.front) continue; if (t.k === 'exit') { const [x, y] = edge(c.x, W.project(t.x, t.y + t.h * 0.6, t.z).y); a.x = c.x = x; a.y = c.y = y; } const y = W.clamp(py, c.y, a.y), d = Math.hypot(px - (a.x + c.x) / 2, py - y) / t.r; if (d < bd) { bd = d; b = t; } } return b; }
let pinger = null; function ping(x, z) { if (!pinger) { pinger = new W.THREE.Mesh(new W.THREE.RingGeometry(0.22, 0.32, 20), new W.THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, depthWrite: false })); pinger.rotation.x = -Math.PI / 2; W.scene.add(pinger); } pinger.position.set(x, 0.09, z); pinger.userData.t = 0.5; }
const act = h => run(() => act0(h));
async function act0(h) { if (mode !== 'free') return; G47.lastHit = h.id; sfx('tap', 0.3); if (h.k === 'exit') return tryExit(h.e); if (h.k === 'poi') return lookPoi(h.id, h.p); if (h.k === 'kid') return kidTalk(h.id); if (h.a.vid) return villager(h.id); if (h.a.id === 'x') return X.approach(); if (isAwake(h.id)) return chat(h.id); return approach(h.id); }

// ---------- 地上的記號 ----------
const markPool = [];
function marks() {
  const T = mode === 'free' && !panelFor ? targets().filter(t => t.k !== 'kid' || (S.ch === 3 && !S.flag.homeDone && t.id === 'gren')) : []; $('marks').classList.toggle('off', !T.length);
  if (!T.length) return; T.forEach((t, i) => { let m = markPool[i]; if (!m) { m = { el: document.createElement('div'), key: '' }; m.el.innerHTML = '<span></span>'; $('marks').appendChild(m.el); markPool[i] = m; } const aw = t.k === 'kid' || t.k === 'who' && (t.a.vid || (t.a.id !== 'x' && isAwake(t.id))), isNew = aw && hasNew(t.id, t.a), cls = t.k === 'who' || t.k === 'kid' ? (aw ? 'mk name' + (isNew ? ' new' : '') : 'mk who') : t.k === 'poi' ? 'mk poi' + ((S.poi[room.id] || {})[t.id] ? ' seen' : '') : 'mk exit', txt = t.k === 'who' || t.k === 'kid' ? (aw ? nameOf(t.id) : '？') : t.k === 'exit' ? (t.e.side === 'l' ? '‹ ' : '') + t.e.t + (t.e.side === 'r' ? ' ›' : '') : ''; if (m.key !== cls + txt) { m.key = cls + txt; m.el.className = cls; m.el.firstChild.textContent = txt; } const p = W.project(t.x, t.y + (t.k === 'who' || t.k === 'kid' ? t.h + 0.45 : t.h * 0.6), t.z); let x = p.x, y = p.y; if (t.k === 'exit') [x, y] = edge(x, y); m.el.style.display = p.front ? '' : 'none'; m.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; });
  for (let i = T.length; i < markPool.length; i++) { markPool[i].el.style.display = 'none'; }
}
const tells = v => S.ch > 2 ? [] : (S.ch === 1 ? G.ACT1 : G.ACT2).filter(p => D.TELL[p] && D.TELL[p][0] === v && S.awake[p] === 1 && !S.told[p]);
const talkQ = v => { const L = (D.TALK[v] || {})[S.ch] || []; return L.slice((S.talk[v + S.ch] || 0)); };
function hasNew(id, a) { if (a.vid || a.party) return S.ch === 3 && !S.flag.homeDone ? memFor(id).length > 0 : !!(tells(id).length || talkQ(id).length); if (S.ch === 4) return !S.w2[id] && !!D.W2[id]; return S.ch === 1 && (S.after[id] || 0) < P[id].after.length; }

// ---------- 目標 ----------
function goal() {
  let t = ''; const n = G.lights(S);
  if (S.ch === 1) t = !S.flag.hall ? '下井，跟著敲鐵聲找葛倫' : n === 0 ? (Object.keys(S.facts).includes('vik') ? '回去，叫他的名字' : '他是誰？上去井口問問看') : n < G.NEED1 ? `認出更多的人，借他們的燈（${n}／${G.NEED1}）` : '燈夠了。往最下面走';
  if (S.ch === 2) t = S.awake.ann ? '帶米拉回去' : room && room.id === 'frost' ? '她不認得葛倫了' : !S.items.includes('hammer') ? '找米拉。冷的門後面好像有人' : G.lights2(S) < G.NEED2 ? `再借幾盞燈，把冷的門融開（${G.lights2(S)}／${G.NEED2}）` : '門可以開了';
  if (S.ch === 3) t = !S.flag.homeDone ? '讓米拉跟大家說說話' : !S.items.includes('song') ? '學會冬至的歌' : room && room.id === 'core' ? '他一直在加柴。讓他停下來' : '去火心';
  if (S.ch === 4) { const X = S.stay === 'gren' ? '葛倫' : '米拉'; t = !S.x.met ? `去下面，找${X}` : !S.x.awake ? (S.own.length >= 3 ? '去打鐵舖找他' : S.x.calls ? `讓他想起自己是誰（${S.own.length}／3）` : '叫他的名字').replace(/他/g, S.stay === 'gren' ? '他' : '她') : !S.awake.ella ? '大門前那個小孩，是誰？' : '去火心，叫他的名字'; }
  const h = `<b>${room ? room.n : ''}</b>${t}`; if ($('goal').innerHTML !== h) $('goal').innerHTML = h;
}

// ---------- 看東西 ----------
async function lookPoi(k, p) {
  const T = D.POI[room.id][k], first = !(S.poi[room.id] || {})[k]; mode = 'talk'; const at = { x: p.at[0], z: p.at[1] }; await gather(at, 0.95, p.st); shot([at, lead()], { y: 1.4, d: 13 }); await wait(0.25);
  const q = S.ch === 1 ? T.q : T.g || T.q; await say(first ? q : q.slice(0, 2), { hold: 1 }); (S.poi[room.id] = S.poi[room.id] || {})[k] = 1; if (T.to && !S.awake[T.to[0]] && G.see(S, T.to[0], T.to[1])) { U.toast(noted()); sfx('note', 0.4); } if (first) rec('看', T.n); save(); mode = 'free'; $('hud').hidden = false; freeCam();
}
async function kidTalk(id) {
  if (S.ch === 3 && !S.flag.homeDone && id === 'gren') return memTalk('gren');
  const T = D.KID[id] || {}, L = T[S.ch] || []; if (id === 'mona' && S.ch === 1 && S.met.hack && !S.flag.monaTold && (S.poi.library || {}).reg) { S.flag.monaTold = 1; await gather(C.mona, 1.4); return say(T.hack, { with: C.mona }); }
  if (!L.length) return; const i = (S.talk['k' + id + S.ch] || 0) % L.length; S.talk['k' + id + S.ch] = i + 1; const a = C[id], near = party.find(k => k !== id && C[k]); C[id].stop(); a.dest = null; await say(L[i], { with: C[near] }); save();
}

// ---------- 還沒想起來的人 ----------
async function approach(pid) {
  const a = C[pid], T = P[pid]; mode = 'talk'; $('hud').hidden = true; a.near = true; meet(pid); await gather(a, a.sc > 1.3 ? 2.4 : 1.85); shotOf(pid); await wait(0.15);
  if (!G.canName(S, pid) && !(pid === 'toma' && S.ch === 3)) { a.near = false; const l = party[0]; mode = 'free'; return say([[l, '……他還沒有醒。'], [l, '要讓認得他的人來叫。']], { with: a, still: 1 }); }
  if (T.talk && !S.flag['talk_' + pid]) { S.flag['talk_' + pid] = 1; await say(T.talk, { with: a, pid, anon: pid === 'dune' ? 1 : 0, hold: 1 }); }
  await observe(pid, 2); openPanel(pid);
}
async function observe(pid, n) { const T = P[pid], O = (S.obs[pid] = S.obs[pid] || {}), L = []; T.obs.forEach((o, i) => { if (L.length < n && !O[i]) { if (C[o[0]] || !o[0]) { L.push([o[0], o[1], { see: o[2] || undefined, ...(o[3] || {}) }]); O[i] = 1; } } }); if (L.length) await say(L, { with: C[pid], pid, hold: 1, still: 1 }); save(); return L.length; }
const leftObs = pid => P[pid].obs.some((o, i) => !(S.obs[pid] || {})[i] && C[o[0]]);
function openPanel(pid) {
  const T = P[pid], a = C[pid], notes = S.see[pid] || []; mode = 'panel'; panelFor = pid; a.near = true; $('hud').hidden = true; shotOf(pid, 1);
  $('panel').innerHTML = `<button class="x" data-a="x">✕</button><h3>${U.esc(T.d)}</h3><ul>${notes.map(t => `<li>${U.esc(t)}</li>`).join('')}</ul><div class="bs"><button data-a="give">拿東西<br>給他看</button>${leftObs(pid) ? '<button data-a="look">再看<br>一下</button>' : ''}<button class="go" data-a="call">叫他的名字</button></div>`; $('panel').hidden = false;
}
function closePanel() { if (!panelFor) return; if (C[panelFor]) C[panelFor].near = false; panelFor = null; $('panel').hidden = true; if (mode === 'panel') { mode = 'free'; $('hud').hidden = false; for (const p of party) { C[p].look(null); C[p].idle = 0; } freeCam(); } }
$('panel').addEventListener('click', e => run(() => onPanel(e)));
async function onPanel(e) {
  const b = e.target.closest('[data-a]'); if (!b || !panelFor) return; const pid = panelFor, k = b.dataset.a; sfx('tap', 0.3); if (k === 'x') return closePanel(); if (pid === 'x47') return X.panel(k);
  if (k === 'look') { $('panel').hidden = true; await observe(pid, 2); return openPanel(pid); }
  if (k === 'give') { const it = await itemSheet(pid); if (panelFor !== pid) return; if (it) { $('panel').hidden = true; if (it === 'song' && pid === 'toma') return tomaSong(); await give(pid, it); if (panelFor === pid) openPanel(pid); } return; }
  if (k === 'call') { const n = await nameSheet(pid); if (panelFor !== pid || !n) return; $('panel').hidden = true; await callOut(pid, n); }
}
const itemSheet = pid => U.sheet(`<h2>拿什麼給他看？</h2><p class="sub">${U.esc(P[pid].d)}</p><div class="grid">${S.items.map(k => `<button data-k="${k}" class="${(S.gave[pid] || {})[k] ? 'off' : ''}"><span>${ITEMS[k].ic}</span>${ITEMS[k].n}</button>`).join('')}</div>`);
async function give(pid, it) {
  const T = P[pid], a = C[pid]; (S.gave[pid] = S.gave[pid] || {})[it] = 1; rec('給' + pid, ITEMS[it].n); mode = 'talk';
  if (it === 'hammer') { if (pid === 'ann') return knockAnn(); await say([['', '鏘。'], ['', T.no]], { with: a, pid, hold: 1 }); sfx('anvil', 0.5); return; }
  if (it === 'band' && pid !== 'dune') return say([['fia', '……這個不行。']], { with: a, hold: 1 }); if (it === 'song' && !(T.give.song)) { sfx('song'); return say([['', '大家小聲唱了一段。'], ['', T.no]], { with: a, pid, hold: 1 }); }
  C[party[0]].once('Interact'); await wait(0.5); if (T.give[it] && !a.sitting) a.look(lead()); await say(T.give[it] || [['', T.no]], { with: a, pid, hold: 1, still: 1, anon: 1 }); save();
}
const nameCard = (n, o = {}) => `<${o.k ? 'button' : 'div'} class="row ${o.off ? 'off' : ''}" ${o.k ? `data-k="${n}"` : ''}>${o.tag ? `<span class="tag">${o.tag}</span>` : ''}<b>${NAMES[n].n}</b><small>${S.facts[n].map(f => U.esc(NAMES[n].f[f])).join('<br>')}</small>${o.k ? `<div class="yes">叫「${NAMES[n].n}」</div>` : ''}</${o.k ? 'button' : 'div'}>`;
function nameSheet(pid) { const T = S.tries[pid] || {}, L = G.callable(S); return U.sheet(`<h2>他是誰？</h2><p class="sub">${(S.see[pid] || []).map(U.esc).join('・') || U.esc(P[pid].d)}</p>${L.map(n => nameCard(n, { k: 1, off: T[n], tag: T[n] ? '不是他' : '' })).join('')}<p class="sub">${L.length ? '沒有把握，就上去井口，問問認識他的人。' : '聽過的名字裡，沒有他。'}</p>`); }

async function callOut(pid, nid) {
  if (pid === 'toma') { if (nid === 'toma') { await say([['al', '托馬。', { q: 1 }]], { with: C.toma, hold: 1 }); return tomaWake(); } await say(S.flag.noName ? [['', '他沒有聽見。']] : SC.noName, { with: C.toma, hold: 1 }); S.flag.noName = 1; return openPanel(pid); }
  const r = G.call(S, pid, nid, P[pid].key), a = C[pid], T = P[pid]; mode = 'talk'; rec(r === 'yes' ? '叫對' : r === 'cold' ? '叫了、想不起來' : '叫錯', pid + '←' + nid); save(); a.gen = null; a.stop(); a.free(); if (!a.sitting) a.rest('Unarmed_Idle');
  const caller = (S.ch === 1 ? { hack: 'mona', beth: 'al', ida: 'fia', dora: 'al', spar: 'fia', lina: 'al' }[pid] : null) || party[0]; if (!(r === 'yes' && (pid === 'hack' || pid === 'dune'))) await say([[caller, `${NAMES[nid].n}。`, { q: 1 }]], { with: a, hold: 1, still: 1 });
  if (r === 'yes') { if (pid === 'dune') await say([['fia', '……爸。', { q: 1 }]], { with: a, hold: 1 }); return wakeUp(pid); } if (r === 'cold') { await say(T.cold, { with: a, pid, hold: 1, anon: 1 }); restart(a); return openPanel(pid); }
  if (S.ch === 4) { await say([['', '她搖搖頭。'], ['al', '不、不是這個名字。']], { with: a, hold: 1 }); restart(a); return openPanel(pid); }
  return fall(pid, nid);
}
const restart = a => { const s = SPOT[a.pid]; if (s && !S.soft[a.pid]) { a.gen = s.h(a); a.wait = 0; } };

// ---------- 想起來 ----------
async function wakeUp(pid) {
  const a = C[pid], T = P[pid]; mode = 'cut'; closePanel(); mode = 'cut'; $('hud').hidden = true; duck(5); a.look(lead()); if (!a.sitting) a.face(lead()); a.light(1.6); shot([a], { d: 10.5, p: 0.34, k: 2.2 }); await wait(0.9);
  sfx('wake'); W.burst(a.x, a.g.position.y + 0.3, a.z, 60); a.human(); a.light(2.4); for (const m of a.mats) m.emissiveIntensity = 2.4; a.rest(a.sitting ? SPOT[pid].st[3] || (pid === 'shan' ? 'Sit_Chair_Idle' : 'Sit_Floor_Idle') : 'Idle'); if (a.g.position.y > 0.4 && pid === 'oa') { /* 在樓梯上醒來 */ }
  for (const h of ['r', 'l']) if (['dough', 'quill', 'tongs', 'sheet', 'bow'].includes(a.held[h])) a.hold(h, null); setTimeout(() => a.light(0.12), 260 / FF); const c = addGlow(a, false), t0 = performance.now(); W.ash.uRing.value = 0.5; const grow = () => { const t = Math.min(1, (performance.now() - t0) / 2600 * FF); c.z = 0.1 + (1 - (1 - t) ** 3) * 8.4; W.ash.uRing.value = 0.5 * (1 - t); if (t < 1) requestAnimationFrame(grow); else W.ash.uRing.value = 0; }; grow();
  G.wake(S, pid); save(); music({ level: Math.min(12, G.awakeN(S) * 0.8) }); await wait(0.9); await say(T.wake, { with: a, pid, hold: 1 });
  if (S.order.length === 1 && S.ch === 1) await say(SC.first, { with: a }); const n = G.lights(S); if (S.ch === 1 && pid !== 'dune') U.toast(n < G.NEED1 ? `借到一盞燈（${n}／${G.NEED1}）` : n === G.NEED1 ? '七盞燈。照得到最下面了' : '又借到一盞燈'); if (G.ACT2.includes(pid)) U.toast(`借到一盞燈（${G.lights2(S)}／${G.NEED2}）`);
  mode = 'free'; $('hud').hidden = false; save(1); freeCam(); if (pid === 'oa') { a.go([{ x: 4.6, z: 3.2 }, { x: 1.7, z: 3.0 }], 1.8); } if (pid === 'dune') return endOne(); if (pid === 'ann') return bedScene(); if (pid === 'ella') return; if (pid === 'dora' && C.al) C.al.once('Cheer');
}
const AFTERG = { vik: [['vik', '……鐵匠。你也走到這裡了。'], ['vik', '後面我看著。']], bo: [['bo', '葛倫師傅，吃一個。軟的。'], ['gren', '……嗯。好吃。']], seth: [['seth', '跟我打一場？'], ['gren', '不要。'], ['seth', '大家都這樣說。']], dora: [['dora', '葛倫！你家米拉，拍手拍得最準。'], ['gren', '……嗯。']], beth: [['beth', '阿爾的帽子，是安縫的吧。'], ['gren', '對。做太大了。'], ['beth', '剛好。可以戴很久。']], spar: [['spar', '叔叔跑好慢！']], lina: [['lina', '這裡的土，今天溫溫的。'], ['lina', '好像快要發芽了。']], dune: [['dune', '……菲雅說她不冷。'], ['gren', '她騙人。'], ['dune', '我知道。']], hack: [['hack', '找到了？'], ['gren', '找到了。'], ['hack', '那就走快一點。']], ida: [['ida', '腳站穩。'], ['fia', '……知道啦。']], oa: [['oa', '米拉，三塊夠不夠？'], ['mira', '……四塊。']] };
async function chat(pid) {
  const a = C[pid], T = P[pid]; mode = 'talk'; await gather(a, 1.7); mode = 'free';
  if (S.ch === 4) { const L = (D.W2[pid] || {})[S.stay === 'gren' ? 'g' : 'm']; if (!L) return say(T.after[0] || [], { with: a }); S.w2[pid] = 1; await say(L, { with: a }); rec('聽', pid); save(); return; }
  const b = T.both || Object.values(P).find(o => o.both && o.both.with === pid && C[Object.keys(P).find(k => P[k] === o)])?.both; if (b && S.ch === 1 && here(b.with) && spotOf(pid).room === b.room && !S.flag['both_' + b.room]) { S.flag['both_' + b.room] = 1; await say(b.q, { with: a }); save(); return; }
  if (S.ch !== 1 && AFTERG[pid]) return say(AFTERG[pid], { with: a }); const i = S.after[pid] || 0, L = T.after; if (!L.length) return; S.after[pid] = Math.min(L.length, i + 1); await say(L[Math.min(i, L.length - 1)], { with: a }); save();
}

// ---------- 叫錯：火衝上來，有人把他們拖回井口 ----------
async function fall(pid, nid) {
  mode = 'cut'; closePanel(); mode = 'cut'; const a = C[pid], first = !S.fell; S.fell++; S.flag.down = 1; S.flag.off = G.offer(S); save(1); duck(8); a.light(0.8); if (!a.sitting) a.face(lead()); await U.caption('他停下來，看著你們。'); await U.caption(`那不是他的名字。`);
  $('heat').classList.add('on'); sfx('fire'); W.view.shake = 1.1; for (const p of party) { C[p].face(a); C[p].once(p === party[0] ? 'Blocking' : 'Dodge_Backward'); } if (first && C.mona) U.murmur(C.mona, '退後！', 1.5); await wait(1.0); for (const p of party) C[p].once('Death_A', 1.2, true); await wait(0.9); await U.blackOn(); $('heat').classList.remove('on'); setFar(0); return dragUp();
}
async function dragUp() {
  const first = S.fell === 1; if (S.flag.down === 1 && S.mem.length) {
    if (first) await U.blackSay(['火暗了一下。', '有一隻手，抓住你們的手腕。\n\n很小的手。', '往上拖。']); else await U.blackSay(['很小的手，抓住你們的手腕。']);
    const o = S.flag.off; U.blackText(first ? '她拖不動了。\n要放掉一件事，才有力氣。\n\n替她選一件。' : '她要放掉哪一件？'); await wait(0.3); let i = 0; if (o.length > 1) i = await U.blackChoose(o.map(k => D.MEM[k].t), 'mem'); else await U.blackChoose(o.map(k => D.MEM[k].t), 'mem'); sfx('lose'); G.forget(S, o[i]); rec('她忘了', D.MEM[o[i]].t); S.flag.down = 2; save(1); await wait(1.7); $('blackC').innerHTML = ''; await U.blackSay([S.mem.length ? '她想不起來了。\n可是她沒有放手。' : '她什麼都想不起來了。\n可是她沒有放手。']);
  } else if (S.flag.down === 1) await U.blackSay(['這一次，沒有人來拉。', '你們自己，爬了很久。']);
  build('village', 'fell'); await U.blackOff(); const L = S.ch === 2 ? (S.flag.wokeG ? W.pick(SC.wokeGS) : SC.wokeG) : S.flag.woke ? SC.wokeS[(S.fell - 2) % SC.wokeS.length] : SC.woke; S.flag[S.ch === 2 ? 'wokeG' : 'woke'] = 1; delete S.flag.down; delete S.flag.off; mode = 'free'; $('hud').hidden = false; await say(L, {}); save();
}

// ---------- 井口的人 ----------
async function villager(v) {
  const a = C[v]; mode = 'talk'; await gather(a, 1.7); const g = a.gen; a.gen = null; a.free(); a.rest(a.cur === 'Sit_Chair_Idle' ? 'Sit_Chair_Idle' : 'Idle'); a.face(lead()); mode = 'free';
  if (S.ch === 3 && !S.flag.homeDone) { await memTalk(v); a.gen = g; return; }
  const T = tells(v); if (T.length) { const p = T[0]; S.told[p] = 1; await say(D.TELL[p][1].map(l => l), { with: a, hold: 1 }); rec('告訴' + v, p); save(1); }
  else { const q = talkQ(v); if (q.length) { S.talk[v + S.ch] = (S.talk[v + S.ch] || 0) + 1; await say(q[0], { with: a, hold: 1 }); save(1); } }
  while (true) { const L = G.seenUnknown(S).filter(p => D.ASK[p]); if (!L.length) { if (!T.length && !a.spoke) await say([[v, W.pick(D.TALK[v].idle)]], { with: a }); break; } mode = 'panel'; $('hud').hidden = true; const k = await U.sheet(`<h2>問${nameOf(v)}</h2><p class="sub">「下面有個人……」</p>${L.map(p => `<button class="row ${(S.asked[p] || {})[v] ? 'off' : ''}" data-k="${p}"><b>${U.esc(P[p].d)}</b>${(S.asked[p] || {})[v] ? '<span class="tag">問過了</span>' : ''}</button>`).join('')}`); mode = 'free'; if (!k) break;
    (S.asked[k] = S.asked[k] || {})[v] = 1; const by = C.al && party.includes('al') ? 'al' : party[0], q = P[k].ask0, ask = by === 'al' ? `${q[0]}、${q}` : q, R = (D.ASK[k] || {})[v] || [[v, W.pick(D.DUNNO[v] || D.DUNNO.tak)]]; rec('問' + v, k); await say([[by, ask], ...R], { with: a, hold: 1 }); save(1); }
  if (C[v] === a) { a.gen = g; a.wait = 1; } $('hud').hidden = false; mode = 'free'; freeCam();
}
// 第三段：米拉跟大家說話（記得、不記得的，都在這裡發生）
const memFor = w => D.MEM_ORDER.filter(k => D.MEM[k].w === w && !S.flag['m_' + k]);
async function memTalk(w) { const a = C[w]; const L = memFor(w); if (!L.length) { if (D.TALK[w]) { const q = talkQ(w); if (q.length) { S.talk[w + S.ch] = 1; await say(q[0], { with: C.mira }); } else await say([[w, W.pick(D.TALK[w].idle)]], { with: C.mira }); } } else { const k = L[0], lost = S.lost.includes(k); S.flag['m_' + k] = 1; await say(D.MEM[k][lost ? 'n' : 'y'], { with: C.mira === a ? C.gren : C.mira }); rec(lost ? '不記得' : '記得', D.MEM[k].t); } save(); run(homeCheck); }
async function homeCheck() { const left = D.MEM_ORDER.filter(k => !S.flag['m_' + k] && ['line', 'whis', 'loaf', 'song', 'fian', 'aln'].includes(k)).length, g = D.MEM_ORDER.filter(k => D.MEM[k].w === 'gren' && S.flag['m_' + k]).length; if (!S.flag.homeDone && left <= 1 && g >= 3) { S.flag.homeDone = 1; party = partyFor(); for (const p of party) { const a = C[p]; a.vid = null; a.party = true; a.gen = null; a.speed = 4.6; for (const h of ['r', 'b', 'l']) a.hold(h, null); for (const h in HOLD[p]) if (p !== 'gren') a.hold(h, HOLD[p][h]); } await gather(lead(), 1.4); await say(SC.go3, {}); room.exits[0].t = '下井'; save(); } }

// ---------- 出口 ----------
async function tryExit(e) {
  if (S.ch === 3 && room.id === 'village' && !S.flag.homeDone) return; const l = lead(); mode = 'moving'; standUp(); const t = nearFree(room, e.wx ?? e.x, e.wz ?? e.z); l.go(findPath(room, l, t), 5.4); party.slice(1).forEach((id, i) => setTimeout(() => C[id] && C[id].go(findPath(room, C[id], t), 5.4), 90 * i)); await until(() => W.dist(l, t) < 1.6, 2.6); mode = 'free';
  if (e.to === 'frost' && !S.awake.ann) { if (!S.items.includes('hammer') && G.lights2(S) >= G.NEED2) return say(SC.frostNoHammer, {}); if (!G.frostOpen(S)) return say(SC.frostShut(G.lights2(S)), {}); }
  if (e.to === 'core') { if (S.ch === 3 && !S.items.includes('song')) return say([['mira', '等一下。'], ['mira', '那首歌……婆婆的歌。唱給我聽一次再走。', {}], ['gren', '……去問蓮婆婆。']], {}); if (S.ch === 4 && (!S.x.awake || !S.awake.ella)) return say([['fia', '還有人沒叫醒。'], ['al', '先、先不要過去。']], {}); if (S.ch === 2) return; }
  return go(e.to);
}
// 第一次走進一個地方
async function onEnter(id) {
  $('hud').hidden = false; const f = S.flag, once = async (k, L, o) => { if (f[k]) return false; f[k] = 1; save(); await wait(0.35); await say(typeof L === 'function' ? L() : L, o || {}); return true; };
  if (S.ch === 1) { if (id === 'hall') { if (await once('hall', SC.hall, {})) { meet('vik'); save(); } } if (id === 'bakery' && !isAwake('bo')) await once('bakery', SC.bakery); if (id === 'tavern' && !isAwake('seth')) await once('tavern', SC.tavern); if (id === 'library') await once('library', SC.library); if (id === 'yard') await once('yard', SC.yard);
    if (id === 'gate') { const n = G.lights(S); if (S.awake.dune) return endOne(); if (n >= G.NEED1) await once('gateFull', () => [...SC.gateFull, ...(n < 10 ? [['al', `可、可是，上面還有${10 - n}個人沒叫醒……`], ['mona', '過了這扇門，就不一定能回來叫他們了。想清楚再過去。']] : [])]); else if (!(await once('gate', SC.gate)) && n >= 3) await once('gate' + n, () => SC.gateMore(n)); } }
  if (S.ch === 2) { if (id === 'forge') await once('forge', SC.forge); if (id === 'river') await once('river', SC.river); if (id === 'frost') { if (S.awake.ann) return bedScene(); await once('frost', SC.frost); } if (id === 'village') await once('v2', S.flag.wokeG ? [] : [['al', '葛、葛倫叔！'], ['fia', '找到了嗎？'], ['gren', '還沒。'], ['gren', '下面有些人，我認不出來。你們幫我想想。']]); }
  if (S.ch === 3 && id === 'core') return coreThree(); if (S.ch === 4) { if (id === 'hall') await once('hall2', SC.hall2); if (id === 'core') return coreFour(); if (C.x47 && !S.x.met) await X.meet(); }
}

// ---------- 找到葛倫 ----------
async function endOne() {
  mode = 'cut'; await wait(0.4); const door = { x: 0, z: -10.6 }; shot([door], { d: 17, y: 2 }); sfx('door', 0.8, 0.6); sfx('heavy', 0.7, 0.7); W.view.shake = 0.7; await wait(0.9); const g = C.gren = new Actor('gren', { x: 0, z: -11.2, dir: 0 }); g.hold('l', 'lantern'); sfx('anvil', 0.5); if (C.dune) { C.dune.gen = null; C.dune.go([{ x: -2.0, z: -8.7 }], 1.9); } g.go([{ x: 0.2, z: -9.4 }], 1.5); await until(() => !g.path.length, 3); await gather(g, 1.7);
  await say(SC.end1(S), { with: g, hold: 1 }); g.go([{ x: 0, z: -11.4 }], 1.6); shot([g], { d: 15, p: 0.4 }); await wait(1.4); await U.blackOn(); await U.blackSay(SC.to2); G.chapter2(S); build('forge', 'gate'); rec('第二段', `${S.order.length}個人、倒下${S.fell}次`); save(1); await U.blackOff(); mode = 'free'; await onEnter('forge');
}

// ---------- 敲給她聽 ----------
function knock(n, text, onHit, song = true) { // 點一下敲一下，自己的速度
  resetKnock(); return new Promise(done => { const d = document.createElement('div'); d.id = 'knock'; d.innerHTML = `<p>${text}<br><small>點畫面，敲一下</small></p>`; document.body.appendChild(d); let i = 0, last = 0; d.addEventListener('pointerdown', e => { const t = performance.now(); if (t - last < 160 / FF || i >= n) return; last = t; i++; sfx('knockSong'); const r = document.createElement('div'); r.className = 'rp'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; d.appendChild(r); setTimeout(() => r.remove(), 800); W.view.shake = 0.12; onHit(i, n); if (i >= n) setTimeout(() => { d.remove(); done(); }, 1100 / FF); }); });
}
let mist = null;
function frostBed() { if (S.ch >= 3) return; const m = C.mira = new Actor('mira', { x: 0, z: -3.6, dir: 0 }); m.root.position.y = 0.66; m.sitting = true; m.rest('Lie_Idle'); m.play('Lie_Idle', { fade: 0 }); m.dir = m.want = Math.PI; m.z = -3.9; const b = new W.Build(); for (let i = 0; i < 26; i++) b.ball(W.rand(0.14, 0.34), W.pick(['#e8f6ff', '#d0ecff', '#f4fbff']), W.rand(-0.75, 0.75), 0.74 + W.rand(0, 0.12), -3.4 + W.rand(-1.1, 1.5), 0.6); mist = b.mesh(W.SOLID); room.add(mist); }
async function knockAnn() {
  mode = 'cut'; const g = C.gren, a = C.ann; g.stop(); g.go(findPath(room, g, { x: 1.9, z: 0.4 }), 4); await until(() => !g.path.length, 2); g.face(a); g.hold('r', 'hammer'); a.gen = null; a.rest('Unarmed_Idle'); a.free(); shot([a, g], { d: 14, p: 0.4 }); duck(14);
  await knock(9, SC.knock, (i, n) => { g.once('1H_Melee_Attack_Chop', 1.7); if (i === 3) a.look(g); if (i === 5) a.face(g); if (mist) mist.scale.setScalar(1 - i / n * 0.35); W.ash.uRing.value = 0; for (const l of actors) if (l.id === 'mira' && i === 7) l.look(null); }); S.soft.ann = 1; save(); mode = 'free'; await say(P.ann.soft, { with: a, hold: 1 }); mode = 'panel';
}
async function bedScene() {
  mode = 'cut'; const g = C.gren, m = C.mira, n = S.mem.length; $('hud').hidden = true; g.hold('r', null); g.go(findPath(room, g, { x: -1.6, z: -3.0 }), 3); C.ann.go(findPath(room, C.ann, { x: 1.7, z: -3.5 }), 2.4); shot([{ x: 0, z: -3.6 }], { d: 11, p: 0.55, y: 0.8, k: 2 }); await until(() => !g.path.length, 3); g.face({ x: 0, z: -3.6 }); C.ann.face({ x: 0, z: -3.6 }); g.rest('Sit_Floor_Idle'); g.sitting = true; await wait(0.5);
  await say([SC.bedA[0]], { hold: 1, with: { x: 0, z: -3.6, g: { position: { y: 0 } } } }); if (mist) { mist.removeFromParent(); mist = null; } W.burst(0, 0.8, -3.4, 50, 0xc0e8ff, 1.6); m.once('Lie_StandUp', 0.7); await wait(0.5); m.free(); m.rest('Sit_Floor_Idle'); m.dir = m.want = -1.1; m.z = -3.3; await wait(0.5);
  const L = n >= 8 ? SC.bedA : n >= 4 ? SC.bedB : SC.bedC; await say(L.slice(1), { with: m, hold: 1, still: 1 }); await say(SC.bedEnd, { with: C.ann, hold: 1, still: 1 }); rec('米拉醒來', `還記得${n}件`); await U.blackOn(); await U.blackSay(SC.to3); G.chapter3(S); build('village', ''); save(1); await homeThree();
}
async function homeThree() { await U.blackOff(); mode = 'free'; await say(SC.home, {}); S.flag.home = 1; save(); }

// ---------- 火心 ----------
function coreCrowd() { const four = S.ch === 4, n = four ? 28 : 45 - G.awakeN(S); if (n > 0) { const pos = []; for (let i = 0; i < n; i++) { const r = i < 14 ? 5.6 : i < 28 ? 7.6 : 9.4, k = i < 14 ? i / 14 : i < 28 ? (i - 14) / 14 : (i - 28) / 18, a = 0.75 + k * 4.8; pos.push([Math.sin(a) * r, -2 + Math.cos(a) * r, a + Math.PI]); } statues = crowd(four ? ['nel', 'lina', 'bo', 'he', 'mona'] : ['a', 'b', 'c', 'd'], pos); room.add(statues); }
  const A = S.order.filter(p => p !== 'ella' && P[p]); const L = S.ch === 4 ? G.BELOW : A; L.forEach((p, i) => { if (C[p]) return; const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), x = s * (3.6 + (k % 2) * 1.5), z = 0.6 + k * 1.05; const a = C[p] = new Actor(p, { x, z, dir: -s * 1.2 }); a.deco = 1; a.root.traverse(m => { m.castShadow = false; }); }); }
async function coreThree() {
  mode = 'cut'; party.forEach((p, i) => { C[p].x = [-0.6, 0.7, 1.7, -1.6][i]; C[p].z = 5.2 + (i > 1 ? 0.8 : 0); C[p].dir = C[p].want = Math.PI; }); if (S.flag.core3) { const t = C.toma; t.gen = null; t.free(); t.rest('Unarmed_Idle'); t.face(lead()); return endTwo(); } shot([{ x: 0, z: 0 }], { d: 30, p: 0.42, y: 2 }); W.camSnap(); await wait(0.6); await say(SC.core(G.awakeN(S)), { hold: 1 }); S.met.toma = 1; mode = 'free'; $('hud').hidden = false; freeCam();
}
async function tomaSong() {
  if (S.ch === 4) { sfx('song'); await say([['toma', '……那首歌。'], ['toma', '你們又來了。'], ['al', '他、他還是不停。'], ['fia', '他要聽到的，不是歌。']], { with: C.toma, hold: 1 }); return openPanel('toma'); }
  const t = C.toma; mode = 'cut'; closePanel(); mode = 'cut'; sfx('song'); if (C.mira) C.mira.once('Cheer', 0.7); if (C.al) C.al.once('Cheer', 0.8); t.gen = null; t.free(); t.rest('Unarmed_Idle'); t.face(lead()); shot([t], { d: 15 }); await wait(3.4); const n = G.awakeN(S); await say(SC.sung(n), { with: t, hold: 1 }); S.flag.core3 = 1; save(1); await endTwo();
}
async function endTwo() {
  mode = 'cut'; $('hud').hidden = true; shot([C.mira, C.gren], { d: 13, p: 0.36 }); await U.blackOn(1); let k = S.flag.pick; if (!k) { U.blackText('誰留下？'); const K = ['mira', 'gren']; k = S.flag.pick = K[await U.blackChoose(K.map(k => SC.stay[k].t), 'cho')]; rec('留下', SC.stay[k].t); save(1); await wait(0.6); } const E = SC.stay[k]; await U.blackOff(); await say(E.q(S.mem.length), { with: C[k === 'mira' ? 'gren' : 'mira'], hold: 1 }); mode = 'cut'; const a = C[k]; a.look(null); a.go([{ x: 0.4, z: 1.6 }], 1.5); shot([a], { d: 16, p: 0.4, k: 1.4 }); await wait(2.4); $('heat').classList.add('on'); sfx('power', 0.5); a.light(2); await wait(1.2); await U.blackOn(); $('heat').classList.remove('on'); ambience('off'); await U.blackSay([...E.card, `結局・${E.n}`]);
  const m = S.mem.length; await U.blackSay([m === 12 ? '米拉什麼都沒有忘。' : m ? `米拉忘了${12 - m}件事。` : '米拉什麼都不記得了。', `認得出來的，有${G.awakeN(S)}個人。\n還有${45 - G.awakeN(S)}個，沒有人叫得出名字。`]); G.winter2(S, k); save(1); await U.blackSay(SC.w2[k]); await startFour();
}
async function startFour() { build('village', ''); await U.blackOff(); mode = 'free'; $('hud').hidden = false; await say(SC.dep2[S.stay], {}); S.flag.dep2 = 1; save(); }

// ---------- 第二個冬天：第四十七個 ----------
const CHORE = { bakery: [-0.3, -2.9, 0, 'Interact'], tavern: [3.0, -2.9, 0.9, 'Interact'], library: [-2.4, -3.5, 0, 'Use_Item'], yard: [-2.2, 1.95, 0, 'Use_Item'], river: [-2.4, 0.7, 0, 'Interact'], forge: [2.6, 2.3, 1.6, 'Idle'] };
function placeX(id) {
  if (S.x.awake || !CHORE[id]) return; const done = S.own.length >= 3, first = !S.x['v_' + id]; if (done ? id !== 'forge' : !first && S.x.last === id) return; S.x['v_' + id] = 1; if (id !== 'forge') S.x.last = S.x.last === id ? '' : id; let [x, z, dir, an] = CHORE[id]; if (id === 'bakery' && C.bo) x = -1.3; if (id === 'library' && C.hack) x = -3.6;
  const a = C.x47 = new Actor('x', { look: S.stay, skel: S.stay === 'gren' ? 'd' : 'a2', tint: 0xf0e0d0, sc: S.stay === 'gren' ? 1.16 : 0.84, x, z, dir }); a.floor = null; a.gen = (function* (u) { u.rest('Unarmed_Idle'); while (true) { if (an === 'Idle') { u.look({ x: 4.6, z: 1.8, py: 0.3 }); for (let i = 0; i < 3; i++) { sfx('tap', 0.2); yield 0.5; } yield 1.4; } else { u.face(dir); yield u.once(an, 0.9); yield W.rand(0.2, 1.2); } } })(a);
}
function turnX() { const a = C.x47; if (!a) return; a.human(S.stay); a.gen = null; a.rest('Idle'); a.light(2.2); setTimeout(() => a.light(0.05), 300 / FF); W.burst(a.x, 0.4, a.z, 80); sfx('wake'); C[S.stay] = a; delete C.x47; S.x.awake = 1; save(); }
const X = {
  g: () => S.stay === 'gren' ? 'g' : 'm', he: () => S.stay === 'gren' ? '他' : '她',
  async meet() { await wait(0.4); if (!C.x47) return; const a = C.x47; mode = 'talk'; await gather(a, 1.9); mode = 'free'; S.x.met = 1; a.gen = null; a.free(); a.rest('Idle'); a.look(lead()); await say(D.X47.meet[this.g()], { with: a, hold: 1 }); rec('遇到第四十七個', room.n); save(); this.open(); },
  async approach() { const a = C.x47; if (!S.x.met) return this.meet(); mode = 'talk'; await gather(a, 1.9); a.gen = null; a.free(); a.rest('Idle'); a.look(lead()); if (!a.sitting) a.face(lead()); if (S.own.length >= 3 && room.id === 'forge') { mode = 'free'; return this.end(); } this.open(); },
  open() { const T = S.tk.filter(k => !S.own.includes(k)), h = this.he(); mode = 'panel'; panelFor = 'x47'; $('hud').hidden = true; shot([C.x47], { d: wide() ? 12 : 15, dz: 1.5, y: wide() ? 0.6 : -0.2, p: 0.5 }); $('panel').innerHTML = `<button class="x" data-a="x">✕</button><h3>一直在幫大家做事的人</h3><ul>${S.own.map(k => `<li>${U.esc(D.TOKEN[k].t)}</li>`).join('') || `<li>${h}想不起來自己是誰</li>`}</ul><div class="bs"><button data-a="call">叫${h}的名字</button><button class="go" data-a="tell" ${T.length ? '' : 'disabled'}>跟${h}說<br>${h}做過的事</button></div>`; $('panel').hidden = false; },
  async panel(k) {
    const a = C.x47, g = this.g(); $('panel').hidden = true; mode = 'free'; panelFor = null;
    if (k === 'call') { S.x.calls++; await say(S.x.calls === 1 ? D.X47.call[g] : D.X47.call2[g], { with: a, hold: 1 }); save(); return S.x.calls === 1 ? this.away(a) : this.open(); }
    if (k === 'tell') { const T = S.tk.filter(t => !S.own.includes(t)); const t = await U.sheet(`<h2>哪一件，是${this.he()}自己的事？</h2><p class="sub">${this.he()}什麼都幫大家做。可是有些事，沒有人叫${this.he()}做。</p>${T.map(t => `<button class="row ${(S.x.told || {})[t] ? 'off' : ''}" data-k="${t}"><b style="font-size:17px">${U.esc(D.TOKEN[t].t)}</b></button>`).join('')}`); if (!t) return this.open(); (S.x.told = S.x.told || {})[t] = 1; await say([[party[0], D.TOKEN[t].t + '。'], ...D.TOKEN[t].r], { with: a, hold: 1 }); rec('跟第四十七個說', t); if (D.TOKEN[t].own) { S.own.push(t); sfx('lamp'); W.burst(a.x, 0.8, a.z, 16 + S.own.length * 10); } save(); if (S.own.length >= 3) { await say(D.X47.half[g], { with: a, hold: 1 }); if (room.id === 'forge') return this.end(); return this.away(a, 1); } return this.open(); }
  },
  async away(a, home) { mode = 'free'; $('hud').hidden = false; freeCam(); const e = room.exits[0]; a.rest('Idle'); a.look(null); a.go(findPath(room, a, e), 2.2); await until(() => !a.path.length, 4); if (C.x47 === a) { a.remove(); delete C.x47; } U.toast(home ? `${this.he()}往打鐵舖的方向走了` : `${this.he()}又去下一間了`); save(); },
  async end() { const a = C.x47, l = lead(), g = this.g(); mode = 'cut'; $('hud').hidden = true; l.go(findPath(room, l, { x: 0.6, z: -1.6 }), 4); a.go(findPath(room, a, { x: 2.6, z: -0.6 }), 2); await until(() => !l.path.length && !a.path.length, 4); l.face({ x: 0.8, z: -2.8 }); a.face(l); shot([a, l], { d: 13, p: 0.4 }); await say(D.X47.knock[g], { with: a, hold: 1, still: 1 }); mode = 'cut'; l.hold('r', 'hammer'); l.face({ x: 0.8, z: -2.8 }); duck(16); shot([a, l], { d: 13, p: 0.4 });
    await knock(12, '敲三下，停一下', i => { l.once('1H_Melee_Attack_Chop', 1.7); if (i === 3) a.look(l); if (i % 3 === 0) setTimeout(() => { if (S.stay === 'mira') sfx('clap'); a.once(S.stay === 'mira' ? 'Interact' : 'Use_Item', 1.4); }, 260 / FF); a.light(i * 0.06); }); l.hold('r', null); party.slice(1).forEach((p, i) => { C[p].dest = null; C[p].go(findPath(room, C[p], nearFree(room, [-1.8, -2.2, 4.8][i % 3], [-1.4, 0.4, -1.6][i % 3])), 3); }); l.go(findPath(room, l, { x: a.x - 1.5, z: a.z - 0.8 }), 2.2); await until(() => !l.path.length, 4); l.stop(); a.stop(); l.face(a); a.face(l); for (const p of party.slice(1)) C[p].face(a); await say(D.X47.wake[g], { with: l, hold: 1 }); party = partyFor(); const u = C[S.stay]; u.party = true; u.pid = null; u.speed = 4.5; rec('第四十七個醒來', ''); S.met.toma = 1; save(); mode = 'free'; $('hud').hidden = false; freeCam(); },
};

// ---------- 最後：一個一個叫 ----------
async function coreFour() {
  mode = 'cut'; $('hud').hidden = true; party.forEach((p, i) => { C[p].x = [-0.7, 0.7, 1.8, -1.8, 0][i]; C[p].z = 5.2 + (i > 1 ? 0.9 : 0); C[p].dir = C[p].want = Math.PI; }); const e = C.ella; if (!e) { const u = C.ella = new Actor('ella', { x: 0.2, z: 4.0, dir: Math.PI }); u.hold('l', 'cup'); } if (S.flag.tomaUp) return readNames(); shot([{ x: 0, z: 0 }], { d: 30, p: 0.42, y: 2 }); W.camSnap(); await wait(0.6); await say(SC.tomaIn, { with: C.toma, hold: 1 }); S.met.toma = 1; mode = 'free'; $('hud').hidden = false; freeCam();
}
async function tomaWake() {
  const t = C.toma; mode = 'cut'; closePanel(); mode = 'cut'; $('hud').hidden = true; S.flag.tomaUp = 1; G.wake(S, 'toma'); S.mem = S.mem; save(); t.gen = null; t.free(); t.rest('Unarmed_Idle'); const e = C.ella; e.go(findPath(room, e, { x: t.x + 1.1, z: t.z + 0.9 }), 3); await until(() => !e.path.length, 3); e.face(t); t.face(e); await say(SC.toma(S.stay === 'gren' ? 'mira' : 'gren'), { with: t, hold: 1 }); await say(SC.read, { with: C.al, hold: 1 }); save(1); await readNames();
}
async function readNames() {
  mode = 'cut'; $('hud').hidden = true; $('goal').style.opacity = 0; $('marks').classList.add('off'); shot([{ x: 0, z: 0.6 }], { d: 33, p: 0.5, y: -1.5, k: 1.6 }); const el = document.createElement('div'); el.id = 'read'; el.innerHTML = `<div class="g">${D.REG.map((n, i) => `<b data-i="${i}">${n}</b>`).join('')}<b class="last">＿＿</b></div>`; document.body.appendChild(el); music({ on: false }); let n = 0; const who = Object.fromEntries(Object.keys(NAMES).map(k => [NAMES[k].n, k]));
  U.toast('手指滑過去，一個一個叫'); await new Promise(done => { const hit = (x, y) => { const b = document.elementFromPoint(x, y); if (!b || b.dataset.i === undefined || b.classList.contains('on')) return; b.classList.add('on'); const nm = b.textContent, k = who[nm], a = k && C[k]; sfx('name', n++); const r = b.getBoundingClientRect(), f = document.createElement('div'); f.className = 'fly'; f.textContent = nm; f.style.left = r.left + r.width / 2 + 'px'; f.style.top = r.top + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 2500); if (a && !a.party) { a.light(2.4); a.look(null); W.burst(a.x, 0.5, a.z, 40, 0xffd090, 5); setTimeout(() => { if (C[k] === a) { a.remove(); delete C[k]; } }, 900 / FF); } else W.burst(W.rand(-6, 6), 0.4, W.rand(-7, 4), 26, 0xffc070, 5); W.view.shake = 0.05; if (statues) statues.fade(n / 46); W.lantern.intensity = 0; if (n >= 46) { el.removeEventListener('pointermove', mv); setTimeout(done, 1500 / FF); } }; const mv = e => { for (const p of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) hit(p.clientX, p.clientY); hit(e.clientX, e.clientY); }; el.addEventListener('pointerdown', e => { if (e.target.releasePointerCapture) try { e.target.releasePointerCapture(e.pointerId); } catch (x) { /* 沒差 */ } hit(e.clientX, e.clientY); }); el.addEventListener('pointermove', mv); });
  rec('念完名冊', ''); el.style.transition = 'opacity 1s'; el.style.opacity = 0; await wait(1); el.remove(); if (!S.ends.includes('true')) S.ends.push('true'); S.flag.end = 1; save(1); await U.blackOn(); await goHome();
}
async function goHome() { mode = 'cut'; $('hud').hidden = true; ambience('off'); if (!S.flag.home2) { await U.blackSay([...SC.out, ...SC.winter]); S.flag.home2 = 1; save(1); } await homeScene(); }
async function homeScene() {
  U.clearMurmur(); clearActors(); for (const k in C) delete C[k]; enter('home', {}, []); const pos = { gren: [1.5, -2.6, -0.8], mira: [0.4, -2.9, 0], al: [-1.9, -1.4, 1.3], fia: [-1.5, 0.6, 2.4], mona: [2.9, -1.2, -1.3], rock: [2.1, 0.6, -2.2], mimi: [-0.5, 1.3, 3.0], he: [0.8, 1.5, 3.3], tak: [-2.9, -0.2, 1.4], popo: [-1.4, -2.8, 0.7] }; party = ['mira']; for (const k in pos) { const [x, z, d] = pos[k], a = C[k] = new Actor(k, { x, z, dir: d }); a.sitting = k !== 'mona'; a.rest(a.sitting ? 'Sit_Floor_Idle' : 'Idle'); a.play(a.base, { fade: 0 }); } C.rock.hold('r', 'loaf');
  ambience('home'); setFar(0); music({ on: true, level: 12, soft: 0.8, key: 220 }); W.ash.uAll.value = 1; mode = 'cut'; shot([{ x: 0, z: -1 }], { d: wide() ? 15 : 22, p: 0.55, y: 1 }); W.camSnap(); await U.blackOff(); await wait(0.8); await say(SC.end(), { hold: 1, still: 1, with: C.mira }); mode = 'cut'; const g = C.gren; g.sitting = false; g.rest('Idle'); g.go([{ x: 3.4, z: -3.4 }], 1.8); await until(() => !g.path.length, 3); g.face({ x: 4.4, z: -4.8 }); g.hold('r', 'hammer'); C.mira.rest('Lie_Idle'); for (const k in C) C[k].look(null); shot([C.mira, g], { d: 14, p: 0.45, k: 1.5 }); await knock(8, '敲給她聽', () => g.once('1H_Melee_Attack_Chop', 1.6)); await wait(0.6); await U.blackOn(); await U.blackSay([...SC.last, '第四十七個\n\n完']); S.flag.seen = 1; save(1); await toTitle();
}

// ---------- 筆記、地圖、選單 ----------
$('bNote').onclick = () => { if (mode !== 'free') return; $('bNote').classList.remove('new'); notes('who'); };
async function notes(tab) {
  const un = G.seenUnknown(S), A = Object.keys(S.facts), body = tab === 'who' ? (un.map(p => `<div class="row"><span class="tag">${ROOMS[P[p].room].n}</span><b>${U.esc(P[p].d)}</b><small>${(S.see[p] || ['還沒有仔細看']).map(t => '・' + U.esc(t)).join('<br>')}</small></div>`).join('') || '<p class="sub">現在沒有認不出來的人。</p>') : A.map(n => nameCard(n, { off: S.awake[n] === 1, tag: S.awake[n] === 1 ? '想起來了' : '' })).join('');
  const lost = S.lost.length ? `<p class="sub">那隻手放掉的事：${S.lost.map(k => U.esc(D.MEM[k].t)).join('、')}</p>` : ''; mode = 'panel'; await U.sheet(`<h2>地圖背面</h2><p class="sub">阿爾記的</p><div class="tabs"><button data-tab="who" data-k="who" class="${tab === 'who' ? 'on' : ''}">下面的人</button><button data-tab="name" data-k="name" class="${tab === 'name' ? 'on' : ''}">聽過的名字</button></div>${body}${lost}`, el => { for (const b of el.querySelectorAll('[data-tab]')) b.addEventListener('click', () => { const k = b.dataset.k; U.closeSheet(null); setTimeout(() => notes(k), 0); }); }); mode = 'free';
}
$('bMap').onclick = async () => {
  if (mode !== 'free') return; mode = 'panel'; const LAY = [null, 'village', null, 'bakery', 'hall', 'tavern', 'yard', 'library', null, null, 'gate', null, 'river', 'forge', 'frost', null, S.been.includes('core') && S.ch !== 3 ? 'core' : null, null], cnt = id => { const L = [...G.BELOW, 'ella'].filter(p => P[p].room === id && S.met[p] && !S.awake[p]); return L.length ? '？'.repeat(L.length) : ''; };
  const max = S.ch === 1 ? 10 : 18, k = await U.sheet(`<h2>地圖</h2><p class="sub">點一下，直接過去</p><div class="mapg">${LAY.slice(0, S.ch === 1 ? 12 : 18).map(id => !id ? '<i></i>' : S.been.includes(id) && !(id === 'core') ? `<button data-k="${id}" class="${id === S.room ? 'here' : ''}">${ROOMS[id].n.replace('火裡的', '')}<small>${cnt(id)}</small></button>` : id === 'core' ? '<i></i>' : '<div class="q">？</div>').join('')}</div>`); mode = 'free'; if (!k || k === S.room) return; if (S.ch === 3 && !S.flag.homeDone) return U.toast('米拉還想跟大家說說話'); if (k === 'frost' && S.ch === 2 && !G.frostOpen(S)) return; run(() => go(k));
};
$('bMenu').onclick = async () => { if (mode !== 'free') return; mode = 'panel'; const k = await U.sheet(`<h2>第四十七個</h2><p class="sub">${saveNote()}</p><button class="row" data-k="mute"><b>${isMuted() ? '🔇 聲音關著' : '🔊 聲音開著'}</b></button><button class="row" data-k="carry"><b>🎒 帶著進度換地方玩</b><small>拿到一個連結，在哪裡打開都從現在接著玩</small></button><button class="row" data-k="log"><b>📋 複製遊玩紀錄</b><small>想告訴我哪裡好玩、哪裡卡住的時候用</small></button><button class="row" data-k="title"><b>回到開頭</b></button><p class="sub">模型：KayKit（Kay Lousberg，CC0）。聲音：Oculus Audio Pack 01（CC BY 4.0，剪短過）、Kenney（CC0），其餘是程式合成的。畫面：three.js。</p>`); mode = 'free'; if (k === 'mute') toggleMute(); if (k === 'title') { save(); return toTitle(); } if (k === 'carry') { save(); mode = 'panel'; const got = await carry(true); mode = 'free'; if (got) return toTitle(); } if (k === 'log') { const t = logText(); try { await navigator.clipboard.writeText(t); U.toast('複製好了'); } catch (e) { mode = 'panel'; await U.sheet(`<h2>遊玩紀錄</h2><textarea readonly style="width:100%;height:50vh;font-size:13px;user-select:text;-webkit-user-select:text">${U.esc(t)}</textarea>`); mode = 'free'; } } };
// 帶著進度換地方玩：給一個連結，也可以把別的地方的連結貼進來
async function carry(out) {
  const url = out ? await keep.link() : '';
  return (await U.sheet(`<h2>${out ? '帶著進度換地方玩' : '接別的地方的進度'}</h2>${out ? `<p class="sub">把這個連結傳給自己，在另一台打開，就從現在的地方接著玩。</p><textarea class="lk" id="lkOut" readonly rows="2">${U.esc(url)}</textarea><button class="row lkb" id="lkCopy"><b>複製連結</b></button><p class="sub">或是，把別的地方拿到的連結貼在這裡：</p>` : '<p class="sub">在原本那邊的選單裡，按「帶著進度換地方玩」，把拿到的連結貼在這裡。</p>'}<textarea class="lk" id="lkIn" rows="2" placeholder="貼在這裡"></textarea><p class="sub" id="lkMsg"></p>`, el => {
    const c = el.querySelector('#lkCopy'), o = el.querySelector('#lkOut'), i = el.querySelector('#lkIn'); if (c) c.onclick = () => { const ok = () => { c.firstChild.textContent = '複製好了'; }, pick = () => { o.focus(); o.select(); try { document.execCommand('copy') ? ok() : 0; } catch (e) { /* 自己長按複製 */ } }; navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(url).then(ok, pick) : pick(); };
    i.oninput = async () => { if (!i.value.trim()) return; if (await keep.bring(i.value)) U.closeSheet('got'); else el.querySelector('#lkMsg').textContent = '這段讀不出來。要整個連結一起貼上，不能少。'; };
  })) === 'got';
}
const saveNote = () => keep.cloud === 'on' ? '進度會自動存進你的帳號。隨時可以關掉，換手機、換瀏覽器都接得上。' : keep.local ? '進度會自動存在這個瀏覽器裡，隨時可以關掉。要換手機、換電腦，或是怕很久沒玩被瀏覽器清掉，用下面的「帶著進度換地方玩」。' : '這裡存不了進度，關掉就要從頭玩。';
const pretty = s => String(s).replace(/[a-z]{2,4}/g, w => NAMES[w] ? NAMES[w].n : D.WHO[w] ? D.WHO[w][0] : w);
const logText = () => `第四十七個・遊玩紀錄\n玩了${Math.round(S.sec / 60)}分鐘，倒下${S.fell}次，認出${S.order.length}個人\n` + S.log.map(([t, k, v]) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} ${pretty(k)}：${pretty(v)}`).join('\n');

// ---------- 每一格 ----------
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); let dt = Math.min(0.05, (now - last) / 1000); last = now; if (S && mode !== 'title' && !document.hidden) S.sec += dt; dt *= FF; const n = FF > 1 ? Math.ceil(dt / 0.017) : 1; /* 加速測試時，每一小步還是跟手機一樣長 */ for (let i = 0; i < n; i++) { if (mode === 'free') brain(dt / n); stepActors(dt / n); if (room && mode !== 'title') apart(dt / n); }
  if (room && room.tick) room.tick(); if (mode === 'free' && lead()) { freeCam(); goal(); }
  if (mode === 'free') { calm += dt; if (live.size && calm > 6) { live.clear(); if (pend) save(); } if (!live.size && !U.sheetOpen() && keep.newer()) run(askNewer); } else calm = 0;
  const lb = C[lampBy()]; if (lb && mode !== 'title') { W.lantern.position.set(lb.x + Math.sin(lb.dir) * 0.5, 1.5 + lb.g.position.y, lb.z + Math.cos(lb.dir) * 0.5); W.lantern.intensity = W.damp(W.lantern.intensity, room.id === 'village' ? 6 : 15, 3, dt); } else W.lantern.intensity = 0;
  if (pinger) { pinger.userData.t -= dt; pinger.material.opacity = Math.max(0, pinger.userData.t * 1.6); pinger.scale.setScalar(1.6 - pinger.userData.t); }
  if (mode === 'title') { W.cam.tyaw = Math.sin(now / 9000) * 0.25; } W.frame(dt); marks(); U.placeBub(); U.stepMurmur(dt);
}

// ---------- 開頭 ----------
async function boot() {
  if (Q.get('skipdraw')) W.view.skip = 1; // 測試用：不畫
  try { await W.loadAll(k => { const i = document.querySelector('#load i'); if (i) i.style.width = k * 100 + '%'; }); } catch (e) { $('ttBtn').innerHTML = '<p>載入失敗，請檢查網路</p><button class="go" onclick="location.reload()">再試一次</button>'; return; }
  requestAnimationFrame(tick); if (Q.get('dev')) { S = G.fresh(); return run(() => dev(Q.get('dev'))); }
  if (keep.cloud === 'wait') { $('ttBtn').innerHTML = '<p>正在找你的進度……</p>'; await Promise.race([keep.ready, new Promise(r => setTimeout(r, 9000))]); } const came = await keep.arrived; keep.onChange(titleBtns); title(); window.ready47 = true; try { sessionStorage.removeItem('forty-seven-again'); } catch (e) { /* 沒差 */ } if (came === 'bad') U.toast('這個連結讀不出來，進度沒有帶過來');
}
// 開頭畫面（玩完、或從選單回來，也是走這裡）
let titled = false;
function title() {
  live.clear(); pend = false; keep.started(false); S = { ...G.fresh(), ch: 1 }; enterTitle(); const T = $('title'); T.hidden = false; T.classList.remove('off'); $('bMenu').hidden = $('hud').hidden = true; $('goal').innerHTML = ''; titled = true; titleBtns();
}
function titleBtns() {
  if (!titled) return; if (keep.given() && !((keep.read() || { log: [] }).log.length)) { keep.accept(true); U.toast('進度帶過來了'); } const sv = keep.read(); S = sv || G.fresh(); const B = $('ttBtn'), en = sv ? sv.ends.length : 0, f = sv ? sv.flag : {}, over = !!(f.end && f.seen), go = sv && !over && sv.log.length; B.style.pointerEvents = '';
  $('ttSub').textContent = over ? '謝謝你把大家叫回來' : sv && sv.ch === 4 ? '燈芯村・第二個冬天' : '燈芯村・冬至';
  const note = !keep.local && keep.cloud !== 'on' ? '這裡存不了進度，關掉就要從頭玩' : keep.cloud === 'wait' ? '還連不上你的帳號，先用這個瀏覽器裡的進度' : en ? `看過的結局　${en}／3` : go ? '' : '建議開聲音（手機不要切靜音）';
  B.innerHTML = (go ? '<button class="go" id="tGo">繼續</button><button class="s" id="tNew">從頭開始</button>' : `<button class="go" id="tNew">${en ? '從第一個冬天，再走一次' : '開始'}</button>`) + (note ? `<p>${note}</p>` : '');
  if (!go) { const b = document.createElement('button'); b.className = 's'; b.textContent = '已經在別的地方玩過？接過來'; b.onclick = async () => { if (await carry()) titleBtns(); }; B.append(b); }
  if (keep.given()) B.innerHTML = `<p>帶過來的進度，要接哪一邊？</p><button class="go" id="tGift">接帶過來的<small>${whereAt(keep.given())}</small></button><button id="tKeep">用這裡原本的<small>${whereAt(sv)}</small></button>`;
  const start = fresh => run(async () => { titled = false; keep.started(true); audioInit(); B.style.pointerEvents = 'none'; $('title').classList.add('off'); await U.blackOn(); mode = 'cut'; if (fresh) { const ends = S.ends || []; S = G.fresh(); S.ends = ends; save(1); } $('title').hidden = true; $('bMenu').hidden = false; $('goal').style.opacity = 1; if (fresh) { await U.blackSay(D.OPENING); return intro(); } await resume(); });
  if ($('tGift')) { $('tGift').onclick = () => { keep.accept(true); titleBtns(); }; $('tKeep').onclick = () => { keep.accept(false); titleBtns(); }; return; }
  if ($('tGo')) $('tGo').onclick = () => start(false); let sure = !go; $('tNew').onclick = () => { if (!sure) { sure = true; $('tNew').textContent = '現在的進度會不見。再按一次確定'; return; } start(true); };
}
// 別的地方存了比較新的進度（同時在兩個地方玩）
const whereAt = s => `${['', '第一個冬天', '第一個冬天・更下面', '第一個冬天・回到村子', '第二個冬天'][s.ch]}，認得${G.awakeN(s)}個人`;
async function askNewer() {
  mode = 'panel'; let k = null; while (!k) k = await U.sheet(`<h2>你也在別的地方玩</h2><p class="sub">要接哪一邊？另一邊的進度會被蓋掉。</p><button class="row" data-k="there"><b>接那邊的</b><small>${whereAt(keep.newer())}</small></button><button class="row" data-k="here"><b>用這邊的</b><small>${whereAt(S)}</small></button>`, el => el.querySelector('.x').remove());
  mode = 'free'; keep.answer(k === 'there'); if (k !== 'there') return; pend = false; mode = 'cut'; await U.blackOn(); S = keep.read(); await resume();
}
async function toTitle() { mode = 'cut'; if ($('black').hidden) await U.blackOn(); title(); await U.blackOff(); }
function enterTitle() { mode = 'title'; build('village', ''); for (const p of party) { C[p].remove(); delete C[p]; } party = []; mode = 'title'; $('marks').classList.add('off'); Object.assign(W.cam, { tx: 0, ty: 1.6, tz: -1.5, td: wide() ? 24 : 30, tp: 0.42, k: 1.5 }); W.camSnap(); }
async function intro() { build('village', ''); await U.blackOff(); mode = 'free'; $('hud').hidden = true; const at = { popo: [0.55, 2.95, 0], mona: [-0.75, 3.3, 0.3], fia: [-1.9, 4.1, 1.0], al: [1.7, 4.5, -1.0], rock: [2.5, 3.5, -0.7] }; for (const k in at) { const a = C[k], [x, z, d] = at[k]; a.x = x; a.z = z; a.dir = a.want = d; a.stop(); a.dest = null; a.gen = null; } await say(SC.depart, {}); rec('出發'); villagerLife('popo'); U.toast('點地上走過去，點人說話'); save(); }
async function resume() {
  const id = S.room, f = S.flag; mode = 'cut'; if (S.ch === 1 && !S.log.length && id === 'village') return intro(); if (f.down) return dragUp();
  if (S.ch === 4 && f.end) return goHome(); if (S.ch === 4 && !f.dep2) { await U.blackSay(SC.w2[S.stay]); return startFour(); }
  if (S.ch === 3 && id === 'village' && !f.home && !f.homeDone && !Object.keys(f).some(k => k.startsWith('m_'))) { build(id, ''); return homeThree(); }
  if (id === 'core' && !f.tomaUp && !f.core3) { S.room = 'frost'; build('frost', 'core'); } else build(id, ''); await U.blackOff(); mode = 'free'; $('hud').hidden = false; await onEnter(S.room);
}

// 測試用：直接跳到某一段
async function dev(k) {
  S = G.fresh(); $('title').hidden = true; $('bMenu').hidden = false; const A = G.ACT1; if (+k >= 2) { for (const p of [...A.slice(0, 8), 'dune']) G.wake(S, p); S.items.push('song'); G.chapter2(S); } if (+k >= 3) { for (const p of [...G.ACT2, 'ann']) G.wake(S, p); S.items.push('hammer'); G.chapter3(S); } if (+k === 4) { G.winter2(S, Q.get('stay') || 'gren'); } if (Q.get('all')) for (const p of A.slice(0, +Q.get('all'))) G.wake(S, p); if (Q.get('lost')) for (let i = 0; i < +Q.get('lost'); i++) G.forget(S, S.mem[0]); if (Q.get('home')) S.flag.homeDone = 1; if (Q.get('facts')) for (const n in NAMES) if (!['ella', 'toma', 'ann'].includes(n)) G.learn(S, Object.keys(NAMES[n].f).map(f => n + '.' + f)); if (Q.get('met')) for (const p of A) S.met[p] = 1; if (Q.get('x')) { S.x.met = S.x.calls = 1; S.tk = Object.keys(D.TOKEN).filter(t => t[0] === 'x' || t[0] === (S.stay === 'gren' ? 'g' : 'm')); if (Q.get('x') > 1) S.own = S.tk.filter(G.isOwn).slice(0, 3); } if (Q.get('up')) { S.x.met = S.x.awake = 1; if (Q.get('up') > 1) { G.learn(S, 'toma.bro'); G.learn(S, 'ella.eat'); S.awake.ella = 1; } } if (Q.get('bed')) G.wake(S, 'ann'); if (Q.get('dune')) G.wake(S, 'dune'); if (Q.get('end')) return homeScene();
  if (Q.get('skip')) for (const f of ['hall', 'bakery', 'tavern', 'library', 'yard', 'gate', 'gateFull', 'forge', 'river', 'frost', 'hall2', 'v2']) S.flag[f] = 1; build(Q.get('r') || 'village', ''); mode = 'free'; $('hud').hidden = false; await onEnter(S.room);
}
// 給自動測試用的把手
window.G47 = { get S() { return S; }, get mode() { return mode; }, get panel() { return panelFor; }, get lead() { return lead(); }, lastHit: '', where: id => { const t = targets().find(t => t.id === id); if (!t) return null; const p = W.project(t.x, t.y + t.h * 0.7, t.z), [x, y] = t.k === 'exit' ? edge(p.x, p.y) : [p.x, p.y]; return { x, y, w: W.view.w, h: W.view.h }; }, C, targets: () => targets().map(t => ({ k: t.k, id: t.id })), act: id => { const t = targets().find(t => t.id === id); if (!t) return false; act(t); return true; }, rules: G, data: D, go: id => run(() => go(id)), save, keep, get busy() { return live.size; }, view: W.view, renderer: W.renderer, W, get room() { return room; }, blocked, get party() { return party; }, aim };
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (U.sheetOpen()) { if (document.querySelector('#sheetIn .x')) U.closeSheet(null); } else closePanel(); });
if (matchMedia('(hover: hover)').matches) $('cv').addEventListener('pointermove', e => { $('cv').style.cursor = mode === 'free' && !panelFor && pick(e.clientX, e.clientY) ? 'pointer' : ''; });
addEventListener('visibilitychange', () => { if (document.hidden) { if (S && mode !== 'title') save(); keep.flush(); } });
addEventListener('pagehide', () => { if (S && mode !== 'title') save(); keep.flush(); });
boot();
