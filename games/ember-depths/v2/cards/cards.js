// 卡牌戰鬥：畫面、一場的流程、營火與演出。規則在 rules.js，一趟的流程在 trip.js。
// 側面看的戲台：左邊你們（前排靠中間）、右邊敵人；下半部是手牌。
// 點一張牌 → 需要目標就點戰場上的人；沒選牌時，點兩個自己人＝換位置。餘燼牌選起來時可以「燒盡」。
import { $, S, T, U, rand, pick, clamp, CLIPS, Char, buildArena, addProp, setTheme, ringFx, ball, burst, flash, floatT, smp, voice, duck, tone, setDrone, camUpdate, cam, camera, project, banner, wait, ui, audioInit, ents, choose as engChoose } from './engine.js?v=k3b';
import { HERO, CARD, FOE, LINE, atText, offerEmbers, newFight, play, endTurn, swap, swapCost, why, liveE, liveP, targets, endFight } from './rules.js?v=k3b';

const COL = { gren: '#ffcf6b', al: '#ff9a5a', fia: '#9fe08a', any: '#d8c8b0' };
const MODEL = { gren: ['h_barb', 'h_axe_1handed', 1.22], al: ['h_mage', 'h_staff', 0.84], fia: ['h_rogue', 'h_crossbow', 0.84] };
const FM = { minion: ['skel_minion', 1, 'w_axe'], archer: ['skel_rogue', 1, 'w_crossbow'], shield: ['skel_warrior', 1.1, null, 'w_shield_large_a'], brute: ['skel_warrior', 1.3, 'w_axe', 'w_shield_large_a'],
  shade: ['m_bluedemon', 0.27], hook: ['skel_rogue', 1.05, 'w_axe'], captain: ['skel_warrior', 1.45, 'w_axe', 'w_shield_large_a'] };
const PX = { p: [4.3, 3.55, 2.8], e: [5.5, 6.25, 7.0, 7.75] }, LX = 5.5 * T, WY = a => 15.8 * T - a;
const CAM = [Math.PI / 2, 32, 30, 4.6, 0.9];
// 每一層的房間長得不一樣（道具只擺在遠的那一側，不擋鏡頭）
const ROOMS = {
  hall: ['ash', [['pillar', 2.0, 3.5], ['pillar', 2.0, 8], ['pillar', 2.0, 12.5], ['barrel_large', 1.5, 5.8], ['torch_mounted', 1.2, 10.2]]],
  fallen: ['ash', [['rubble_half', 2.2, 4.2], ['rubble_half', 1.8, 7], ['wall_cracked', 1.0, 9.5], ['rubble_half', 2.6, 11.8], ['barrel_small_stack', 1.6, 13.2]]],
  store: ['ash', [['crates_stacked', 1.8, 3.8], ['box_large', 2.4, 6.2], ['keg', 1.6, 8], ['barrel_large', 2.2, 10.4], ['crates_stacked', 1.7, 12.8]]],
  gate: ['forge', [['column', 2.0, 3.5], ['banner_patternA_red', 1.1, 6], ['column', 2.0, 8], ['banner_patternA_red', 1.1, 10], ['column', 2.0, 12.5], ['chest', 2.6, 13.6]]],
  camp: ['ash', [['pillar', 2.0, 4], ['barrel_large', 1.6, 6.5], ['barrel_small_stack', 1.7, 12.4], ['torch_mounted', 1.2, 9.2]]],
};
let room = null;
export function setRoom(k) {
  if (room === k) return; room = k; const [th, props] = ROOMS[k]; setTheme(th); buildArena(9, 14);
  for (const [m, x, y] of props) addProp(m, x * T, y * T, 1, m.startsWith('banner') || m === 'torch_mounted' || m === 'wall_cracked' ? Math.PI / 2 : 0);
  for (const v of vis.values()) ents.add(v.c.root);
}

let R = null, G = null, vis = new Map(), sel = null, swapSel = null, busy = false, hint = '', flying = [], bubbles = [], stop = 0;
const V = u => vis.get((u.team === 'p' ? 'p:' : 'e:') + (u.team === 'p' ? u.id : u.uid));

// ---------- 角色 ----------
function mkHero(id) { const [m, w, sc] = MODEL[id], c = new Char(m, CLIPS.hero); c.hold('handslotr', w); c.root.scale.setScalar(sc); c.play('Idle'); return c; }
function mkFoe(k) { const [m, sc, w, sh] = FM[k], mon = m.startsWith('m_'), c = new Char(m, mon ? CLIPS[m] : CLIPS.skel, k === 'captain' ? 0xffb090 : k === 'hook' ? 0xa0b0ff : null); c.root.scale.setScalar(sc); if (w) c.hold('handslotr', w); if (sh) c.hold('handslotl', sh); if (mon) c.play('Idle'); else c.once('Spawn_Ground_Skeletons', 1.6); return c; }
const AN = k => FM[k][0].startsWith('m_') ? { atk: 'Punch', die: 'Death', idle: 'Idle', run: 'Run' } : { atk: k === 'archer' ? 'Spellcast_Shoot' : '1H_Melee_Attack_Chop', die: 'Death_C_Skeletons', idle: 'Idle', run: 'Running_A' };

export function setup() {
  room = null; setRoom('camp');
  for (const id of ['gren', 'al', 'fia']) vis.set('p:' + id, { c: mkHero(id), x: 0, tx: 0, wx: LX, wy: 0, dhp: HERO[id].hp, dsh: 0, id });
}
export function teardown() { for (const v of vis.values()) v.c.dispose(); vis.clear(); $('cui').classList.add('hide'); }
export const focus = () => ({ x: LX + 0.6 * T, y: fit.y });

function layout() {
  for (const p of G.party) { const v = V(p); if (!v.vdead) { v.tx = PX.p[p.pos] * T; v.tox = [0, -0.45, 0.45][p.pos] * T; if (!v.x) { v.x = v.tx; v.ox = v.tox; } } }
  liveE(G).filter(f => !V(f).vdead).forEach((f, i) => { const v = V(f); v.tx = PX.e[Math.min(i, 3)] * T; v.tox = [0, -0.45, 0.45, 0][Math.min(i, 3)] * T; if (!v.x) { v.x = v.tx + 2 * T; v.ox = v.tox; } });
}

// ---------- 一場 ----------
function startFight(foes) {
  for (const [k, v] of [...vis]) if (k.startsWith('e:')) { v.c.dispose(); vis.delete(k); }
  G = newFight(R, foes); G.ev.length = 0;
  for (const f of G.foes) vis.set('e:' + f.uid, { c: mkFoe(f.id), x: 0, tx: 0, wx: LX, wy: 0, dhp: f.hp, dsh: 0, foe: f.id, an: AN(f.id) });
  for (const p of G.party) { const v = V(p); v.dhp = p.hp; v.dsh = 0; v.vdead = p.dead; v.c.root.visible = !p.dead; v.x = 0; v.camp = null; }
  layout(); sel = null; swapSel = null; drawUI();
}
// 規則先算完，畫面照事件一個一個演（血條跟著演出走，不會先跳）
async function anim() { const evs = G.ev.splice(0); for (const e of evs) try { await anim1(e); } catch (err) { console.error(err); } }
const big = (v, s, c, size = 16) => floatT(v.wx + rand(-5, 5), v.wy, s, c, size);
async function anim1(e) {
  const [k, u, a, b, burnIt] = e, v = u && u.team ? V(u) : null;
  if (k === 'play') { const me = a && V(a), C = CARD[u.k];
    if (me) { me.c.once(a.id === 'gren' ? (C.tg === 'none' && /guard|stand|counter|taunt|ashcoat/.test(u.k) ? 'Spellcast_Raise' : '1H_Melee_Attack_Chop') : a.id === 'al' ? 'Spellcast_Shoot' : '1H_Ranged_Shoot', 1.5, 0.4); me.lunge = 0.18; }
    if (me && b && b.team === 'e' && a.id !== 'gren') shot(me, V(b), a.id === 'al' ? 0xff7a20 : 0xffe0a0);
    playSnd(a, u.k, C, b, burnIt);
    if (burnIt && me) { flash(me.wx, me.wy, 0xff7a20, 0.5, 260); burst(me.wx, me.wy, '#ffb040', 30, 180, 0.9, 1.4, 6); }
    await wait(a && a.id !== 'gren' && b ? 140 : 60); }
  if (k === 'burned') { const [nm, mem] = CARD[u.k].person; duck(4.5, 0.2); smp('belld', 0.5, 0.8); smp('whisper', 0.22, 1, 0.3);
    $('mem').innerHTML = `<b>${nm}</b>${mem}`; $('mem').classList.add('on'); setTimeout(() => $('mem').classList.remove('on'), 3400); onBurn(u); }
  if (k === 'hit' && v) { v.dhp = Math.max(0, v.dhp - a); v.dsh = u.sh; const crit = a >= 9;
    big(v, '-' + a, u.team === 'p' ? '#ff6050' : crit ? '#ffd040' : '#fff', crit ? 26 : u.team === 'p' ? 20 : 17);
    burst(v.wx, v.wy, u.team === 'p' ? '#ff6050' : '#ffd0a0', crit ? 18 : 9, crit ? 170 : 110, 0.45); v.c.emissive(u.team === 'p' ? 0xff2010 : 0xffffff, 0.9); v.flash = 0.13;
    if (a > 0 && !u.dead && v.c.lock <= 0.3) v.c.once(u.team === 'p' ? 'Hit_A' : FM[u.id][0].startsWith('m_') ? 'HitReact' : 'Hit_A', 1.4, 0.35);
    hitSnd(u, a, crit); S.shake = u.team === 'p' ? 6 : crit ? 8 : 3; stop = crit ? 0.11 : 0.05; await wait(crit ? 160 : 70); }
  if (k === 'block' && v) { v.dsh = u.sh; big(v, '擋 ' + a, '#ffcf6b', 15); smp('anvil', 0.4, rand(0.9, 1.15)); smp('block', 0.3); ringFx(v.wx, v.wy, 30, 0xffcf6b, 0.25); }
  if (k === 'shield' && v) { v.dsh = u.sh; big(v, '+' + a + ' 🛡', '#ffcf6b', 15); ringFx(v.wx, v.wy, 36, 0xffcf6b, 0.35); smp('cloth', 0.45); smp('anvil', 0.18, 1.4, 0.06); }
  if (k === 'heal' && v) { v.dhp = Math.min(u.mhp, v.dhp + a); big(v, '+' + a, '#7aff8a', 17); burst(v.wx, v.wy, '#7aff8a', 10, 60, 0.7, 1, 4); smp('power', 0.3, 1.1); }
  if (k === 'burnOn' && v) { big(v, '🔥' + a, '#ff9a40', 15); burst(v.wx, v.wy, '#ff7a20', 12, 70, 0.7, 1, 4); smp('boom', 0.25, 1.5); }
  if (k === 'die' && v) { v.vdead = true; v.c.once(u.team === 'p' ? 'Death_A' : v.an.die, u.team === 'p' ? 0.7 : 1.4, 99); dieSnd(u); burst(v.wx, v.wy, '#ffb060', 20, 160, 0.7); flash(v.wx, v.wy, 0xffa040, 0.3, 120);
    if (u.team === 'p') { say(u.id, u.id === 'gren' ? '……米拉……' : u.id === 'al' ? '對不起……我……' : '……嘖……'); banner(`${HERO[u.id].n}倒下了`, u.id === 'gren' ? '' : `${HERO[u.id].n}的牌，再也抽不到了`); await wait(600); }
    else await wait(120);
    layout(); }
  if (k === 'swap' || k === 'move') { layout(); smp('cloth', 0.5); smp('step', 0.35, 1, 0.12); }
  if (k === 'pull' && v) { big(v, '拉過來！', '#ffcf6b'); layout(); smp('cloth', 0.5, 0.9); }
  if (k === 'hooked' && v) { big(v, '被鉤出來了！', '#ff8a70', 16); layout(); smp('chain', 0.6); voice(u.id[0] + '_hurt', 0.55); say(u.id, u.id === 'al' ? '哇啊——！' : u.id === 'fia' ? '放開我！' : '……！'); await wait(250); }
  if (k === 'shoved' && v) { big(v, '被推到後面！', '#ff8a70', 16); layout(); smp('heavy', 0.55); voice(u.id[0] + '_hurt', 0.5); await wait(250); }
  if (k === 'counter' && v) { big(v, '反擊！', '#ffcf6b', 15); smp('clash', 0.5); }
  if (k === 'burnT' && v) { burst(v.wx, v.wy, '#ff7a20', 12, 60, 0.6, 0.8, 4); smp('boom', 0.18, 1.7); await wait(80); }
  if (k === 'act' && v) { await wait(110); const I = a;
    if (I.k === 'atk' || I.k === 'hook' || I.k === 'shove') { v.c.once(v.an.atk, 1.4, 0.4); v.lunge = 0.2; if (u.id === 'archer') for (const t of b || []) shot(v, V(t), 0xff5030); foeAtkSnd(u, I); await wait(140); }
    if (I.k === 'guard' || I.k === 'rally') { big(v, I.k === 'rally' ? '集合！' : '舉盾！', '#c8c8d0', 16); v.c.once('Spellcast_Raise', 1.4, 0.5); for (const f of liveE(G)) { const w = V(f); if (w) ringFx(w.wx, w.wy, 34, 0xc8c8d0, 0.3); } smp('anvil', 0.35, 0.8); if (I.k === 'rally') smp('boss_laugh', 0.6); }
    if (I.k === 'wind') { big(v, '蓄力……', '#ff6040', 17); smp('ogre', 0.6, 0.9); smp('doom', 0.3, 1.3); }
    await wait(100); }
  if (k === 'enemy') await wait(150);
  if (k === 'turn') { smp('flip', 0.4); smp('flip', 0.3, 1.1, 0.09); for (const p of G.party) { const w = V(p); if (w) w.dsh = 0; } }
}

// ---------- 聲音設計 ----------
const VOICE = { gren: 'g', al: 'a', fia: 'f' };
const SKEL = id => !/brute|captain/.test(id);
function playSnd(a, k, C, t, burnIt) {
  if (!a) return; const id = a.id;
  if (burnIt) { smp('boom', 0.5, 0.8); smp('spell', 0.4, 0.7, 0.05); }
  if (id === 'gren') { if (C.tg === 'none') { smp('cloth', 0.5); smp('anvil', 0.2, 1.25, 0.08); voice('g_eff', 0.45, 0.35); } else { smp('sword', 0.55); voice('g_eff', 0.55, 0.6); } }
  else if (id === 'al') { if (C.tg === 'ally') { smp('cloth', 0.4); smp('power', 0.25, 1.3); } else { smp('spell', 0.45, k === 'fireball' ? 1 : 1.25); smp('whoosh', 0.3, 0.8, 0.12); } voice('a_eff', 0.4, 0.3); }
  else { if (k === 'knife') { smp('knife', 0.55); voice('f_eff', 0.45, 0.5); } else if (C.tg === 'enemy') { smp('cloth', 0.3, 1.3); smp('whoosh', 0.5, 1.8, 0.08); voice('f_eff', 0.4, 0.35); } else { smp('cloth', 0.5); } }
}
function hitSnd(u, a, crit) {
  if (u.team === 'p') { smp('thud', 0.6, 0.9); if (a > 0) voice(VOICE[u.id] + '_hurt', 0.6, 0.85); return; }
  smp('thud', 0.55); if (crit) { smp('heavy', 0.7); smp('clash', 0.35, 0.9); }
  if (SKEL(u.id)) smp('bone', 0.16, 1.4); else if (u.id === 'brute') voice('ogre', 0.5, 0.5); else voice('boss', 0.55, 0.5);
}
function dieSnd(u) {
  if (u.team === 'p') { voice(VOICE[u.id] + '_die', 0.75); smp('doom', 0.35, 0.9); duck(4, 0.2); return; }
  if (u.id === 'brute') smp('ogre_die', 0.7); else if (u.id === 'captain') { smp('boss_die', 0.8); smp('doom', 0.5); } else { smp('bone', 0.65); smp('bones', 0.35); }
}
function foeAtkSnd(u, I) {
  if (I.k === 'hook') { smp('chain', 0.6); return; }
  if (u.id === 'archer') { smp('whoosh', 0.5, 1.9); return; }
  if (u.id === 'captain') { voice('boss', 0.55, 0.6); smp('whoosh', 0.5, 0.7); return; }
  if (u.id === 'brute') { voice('ogre', 0.6, 0.8); smp('whoosh', 0.55, 0.6); return; }
  smp('whoosh', 0.45, 0.95); if (Math.random() < 0.4) smp('bone', 0.12, 1.6);
}
function shot(a, b, col) { if (a && b) flying.push({ m: ball(col, 0.22), x0: a.wx, y0: a.wy, x1: b.wx, y1: b.wy, t: 0 }); }
let onBurn = () => {}; export const setOnBurn = f => { onBurn = f; };

// ---------- 介面 ----------
export const cardHTML = (c, i, rew) => { const C = CARD[c.k], u = c.up || 0, r = rew ? null : why(G, c), on = sel === c, p = C.person;
  return `<button class="card ${r ? 'no' : ''} ${on ? 'on' : ''} ${p ? 'em' : ''} ${u ? 'up' : ''}" data-i="${i}" style="--c:${COL[C.who]}"><i class="cost">${C.cost}</i>${C.line ? `<i class="ln">${LINE[C.line].slice(0, 2)}</i>` : ''}<b>${C.n}${u ? '+' : ''}</b>${C.at ? `<em>${atText(C)}</em>` : ''}<span>${C.d(u)}</span>${rew === 2 && p ? `<q>${p[1]}</q>` : ''}<small>${[C.who === 'any' ? '' : HERO[C.who].n, p ? p[0] : ''].filter(Boolean).join('・')}</small></button>`; };
let burnMode = false;
function drawUI() {
  if (!G) return;
  $('hand').innerHTML = G.hand.map((c, i) => cardHTML(c, i)).join('');
  $('energy').innerHTML = '🔥'.repeat(G.energy) + '<span class="off">' + '🔥'.repeat(Math.max(0, 3 - G.energy)) + '</span>';
  $('pile').textContent = `牌堆 ${G.draw.length}・棄牌 ${G.disc.length}`;
  $('btnEnd').disabled = busy || !!G.done;
  const s = sel ? (CARD[sel.k].tg === 'enemy' ? `「${CARD[sel.k].n}」：點一個敵人` : CARD[sel.k].tg === 'ally' ? `「${CARD[sel.k].n}」：點一個自己人` : `「${CARD[sel.k].n}」`) : swapSel ? `換位：再點一個自己人（${swapCost(G) ? '要 1 點火力' : '這回合免費'}）` : hint;
  $('hint').textContent = s;
  const em = sel && CARD[sel.k].person; $('selBar').classList.toggle('hide', !em);
  if (em) { $('btnPlay').textContent = CARD[sel.k].tg === 'none' ? '出牌' : '取消'; $('btnBurn').classList.toggle('on', burnMode); $('btnBurn').innerHTML = `🔥 燒盡${burnMode ? '（再點目標）' : ''}<small>兩倍效果；${CARD[sel.k].person[0]}這一趟就不在了</small>`; }
  for (const b of $('hand').querySelectorAll('.card')) b.onclick = () => onCard(G.hand[+b.dataset.i]);
}
function onCard(c) {
  if (busy || !c) return; audioInit(); swapSel = null;
  const r = why(G, c); if (r) { hint = `不能出「${CARD[c.k].n}」：${r}`; sel = null; burnMode = false; smp('no', 0.5); drawUI(); return; }
  if (sel === c) { sel = null; burnMode = false; drawUI(); return; }
  sel = c; burnMode = false; smp('flip', 0.55);
  if (CARD[c.k].tg === 'none' && !CARD[c.k].person) { sel = null; doPlay(c, null); return; }
  drawUI();
}
$('btnPlay').onclick = () => { if (!sel || busy) return; if (CARD[sel.k].tg === 'none') doPlay(sel, null); else { sel = null; burnMode = false; drawUI(); } };
$('btnBurn').onclick = () => { if (!sel || busy) return; burnMode = !burnMode; smp(burnMode ? 'boom' : 'no', 0.35, burnMode ? 1.2 : 1); if (CARD[sel.k].tg === 'none' && burnMode) doPlay(sel, null); else drawUI(); };
// 出牌：牌先飛向目標，再結算
async function doPlay(c, t) {
  const el = $('hand').querySelector(`.card[data-i="${G.hand.indexOf(c)}"]`), bi = burnMode;
  if (!play(G, c, t, bi)) return; sel = null; burnMode = false; hint = ''; busy = true;
  if (el) { const r = el.getBoundingClientRect(), fx = el.cloneNode(true), v = t ? V(t) : null, [tx, ty] = v ? project(v.wx, 1.6, v.wy) : [S.W / 2, S.H * 0.35];
    fx.className += ' fly'; Object.assign(fx.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); document.body.appendChild(fx);
    requestAnimationFrame(() => { fx.style.transform = `translate(${tx - r.left - r.width / 2}px, ${ty - r.top - r.height / 2}px) scale(.35) rotate(${rand(-20, 20)}deg)`; fx.style.opacity = bi ? '1' : '.2'; if (bi) fx.style.filter = 'brightness(2) sepia(1) saturate(4) hue-rotate(-20deg)'; });
    setTimeout(() => fx.remove(), 320); }
  drawUI(); $('hand').querySelectorAll('.card').forEach(b => { b.disabled = true; });
  await wait(180); await anim(); busy = false; drawUI(); if (G.done) finish();
}
// 點戰場：找最近的人
function pickAt(sx, sy) {
  let best = null, bd = 52;
  for (const u of [...G.party, ...G.foes]) { if (u.dead) continue; const v = V(u); const [x, y] = project(v.wx, 1.4, v.wy); const d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = u; } }
  return best;
}
$('cv').addEventListener('pointerup', async e => {
  if (busy || !G || G.done || ui.busy) return; const u = pickAt(e.clientX, e.clientY); if (!u) return;
  if (sel) { const tg = CARD[sel.k].tg; if ((tg === 'enemy' && u.team === 'e') || (tg === 'ally' && u.team === 'p')) doPlay(sel, u); return; }
  if (u.team !== 'p') { hint = `${FOE[u.id].n}：${intentText(u)}`; drawUI(); return; }
  if (!swapSel) { swapSel = u; smp('click', 0.45); drawUI(); return; }
  if (swapSel === u) { swapSel = null; drawUI(); return; }
  if (swap(G, swapSel, u)) { swapSel = null; busy = true; drawUI(); await anim(); busy = false; } else { hint = '火力不夠，換不了位置'; swapSel = null; } drawUI();
});
$('btnEnd').onclick = async () => { if (busy || !G || G.done) return; sel = null; swapSel = null; burnMode = false; busy = true; smp('click', 0.5); endTurn(G); drawUI(); $('hand').innerHTML = ''; await anim(); busy = false; hint = ''; drawUI(); if (G.done) finish(); };

const tgName = u => { const ts = targets(G, u); return ts.length ? ts.map(p => HERO[p.id].n).join('、') : ''; };
function intentText(f) { const I = f.intent; if (!I) return '';
  if (I.k === 'atk') return `${{ front: '打前排', back: '打後排', two: '重砸前兩個', low: '偷襲血最少的人' }[I.at]} ${I.v} 點（現在是${tgName(f)}）`;
  if (I.k === 'hook') return `把最後面的人鉤到前排，${I.v} 點（現在是${tgName(f)}）`;
  if (I.k === 'shove') return `把前排的人推到最後面，${I.v} 點（現在是${tgName(f)}）`;
  if (I.k === 'guard' || I.k === 'rally') return `全體敵人 +${I.v} 護盾`; if (I.k === 'wind') return '蓄力：下一回合重砸前兩個人'; return ''; }

// ---------- 每一幀 ----------
export function update(dt) {
  if (stop > 0) { stop -= dt; dt *= 0.08; }
  for (let i = bubbles.length - 1; i >= 0; i--) if ((bubbles[i].t -= dt) <= 0) bubbles.splice(i, 1);
  if (camp) { burst(FIRE.x + rand(-5, 5), FIRE.y + rand(-4, 4), pick(['#ff9a30', '#ffcf6b', '#ff6020']), 2, 18, 0.9, 0.3, 5 + camp); flash(FIRE.x, FIRE.y, 0xff8a30, 0.2, (36 + Math.sin(S.time * 9) * 8) * camp); }
  for (const [k, v] of vis) { v.x += (v.tx - v.x) * Math.min(1, dt * 6); if (v.lunge > 0) v.lunge -= dt; const en = k.startsWith('e:'), dir = en ? -1 : 1;
    v.ox += ((v.tox || 0) - (v.ox || 0)) * Math.min(1, dt * 6); v.wx = LX + v.ox; v.wy = WY(v.x + (v.lunge > 0 ? dir * 14 : 0));
    if (v.camp) { v.wx = v.camp[0]; v.wy = v.camp[1]; }
    v.c.place(v.wx, v.wy, v.camp ? v.camp[2] : en ? Math.PI / 2 : -Math.PI / 2); v.c.lock -= dt; if (!v.vdead && v.c.lock <= 0) v.c.play(Math.abs(v.tx - v.x) > 3 ? (v.an ? v.an.run : 'Running_A') : (v.an ? v.an.idle : 'Idle'));
    if (v.flash > 0) { v.flash -= dt; if (v.flash <= 0) v.c.emissive(0, 0); } v.c.mixer.update(dt); }
  for (const f of flying) { f.t += dt * 4; f.m.position.set((f.x0 + (f.x1 - f.x0) * f.t) * U, 1.4 + Math.sin(f.t * Math.PI) * 0.6, (f.y0 + (f.y1 - f.y0) * f.t) * U); if (f.t >= 1) { f.m.visible = false; f.done = true; } }
  for (let i = flying.length - 1; i >= 0; i--) if (flying[i].done) flying.splice(i, 1);
  const K = window.__cam || CAM; fitCam(dt); camUpdate(dt, LX + K[4] * T, fit.y, K[0], K[1], fit.d, 0);
}
// 鏡頭自動對準：所有站著的人都要在畫面裡、左右留邊（敵人變少、有人倒下都會跟著調）
const fit = { y: WY(4.6 * T), d: 30 };
function fitCam(dt) {
  let a = 1e9, b = -1e9, n = 0;
  for (const v of vis.values()) { if (v.vdead || !v.c.root.visible) continue; const [x, , ok] = project(v.wx, 1.5, v.wy); if (!ok || !isFinite(x)) continue; a = Math.min(a, x); b = Math.max(b, x); n++; }
  if (!n || !cam.ready) return;
  const k = Math.min(1, dt * 3), perPx = 2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * cam.dist / U / S.W;
  fit.y -= ((a + b) / 2 - S.W / 2) * perPx * k;
  const want = (b - a + (camp ? 70 : 84)) / (S.W - 16); fit.d = clamp(fit.d * (1 + clamp(want - 1, -0.5, 0.5) * k), 16, 48); fit.y = clamp(fit.y, WY(9 * T), WY(2 * T));
}
function say(id, s) { bubbles = bubbles.filter(b => b.id !== id); bubbles.push({ id, s, t: 2.6 }); }
const INT = I => I.k === 'atk' ? [`⚔${I.v}${I.at === 'two' ? '×2' : ''}`, '#ff7a60'] : I.k === 'hook' ? [`🪝拉${I.v}`, '#ff9a80'] : I.k === 'shove' ? [`⤺推${I.v}`, '#ff9a80'] : I.k === 'guard' || I.k === 'rally' ? [`🛡+${I.v}`, '#c8c8d0'] : ['⚠蓄力', '#ffb040'];
export function draw(o) {
  drawBubbles(o);
  if (!G) return;
  // 敵人會打誰：紅線（跟著你現在的站位即時改）
  for (const f of liveE(G)) { const v = V(f); if (!v || v.vdead) continue; for (const p of targets(G, f)) { const w = V(p); if (!w || w.vdead) continue;
      const [x1, y1] = project(v.wx, 1.2, v.wy), [x2, y2] = project(w.wx, 1.2, w.wy), hv = f.intent.v >= 8; o.strokeStyle = f.intent.k === 'atk' ? (hv ? '#ff3020' : '#ff6050') : '#ff9a80'; o.lineWidth = hv ? 3 : 2; o.setLineDash(f.intent.k === 'atk' ? [] : [6, 4]);
      o.beginPath(); o.moveTo(x1, y1); o.quadraticCurveTo((x1 + x2) / 2 + (f.uid % 2 ? 22 : -22), (y1 + y2) / 2 - 10, x2, y2); o.stroke(); o.setLineDash([]); o.fillStyle = o.strokeStyle; o.beginPath(); o.arc(x2, y2, 4, 0, 7); o.fill(); } }
  const tgt = sel && CARD[sel.k].tg;
  for (const u of [...G.party, ...G.foes]) { const v = V(u); if (!v || v.vdead) continue; const [x, y, ok] = project(v.wx, u.team === 'p' ? (u.id === 'gren' ? 3.9 : 3.0) : u.id === 'captain' ? 4.6 : 3.4, v.wy); if (!ok) continue;
    const w = 46; o.fillStyle = '#000b'; o.fillRect(x - w / 2 - 1, y - 1, w + 2, 8); o.fillStyle = u.team === 'p' ? (v.dhp < u.mhp * 0.35 ? '#ff4030' : '#60d060') : '#e04030'; o.fillRect(x - w / 2, y, w * clamp(v.dhp / u.mhp, 0, 1), 6);
    o.font = 'bold 11px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; const hpT = `${Math.max(0, Math.round(v.dhp))}${v.dsh > 0 ? ' 🛡' + v.dsh : ''}`; o.strokeText(hpT, x, y + 16); o.fillStyle = v.dsh > 0 ? '#ffcf6b' : '#eee'; o.fillText(hpT, x, y + 16);
    const nm = u.team === 'p' ? HERO[u.id].n : FOE[u.id].n; o.font = 'bold 12px sans-serif'; o.strokeText(nm, x, y - 10); o.fillStyle = u.team === 'p' ? COL[u.id] : '#f0b0a0'; o.fillText(nm, x, y - 10);
    if (u.team === 'e' && u.intent) { const [t, c] = INT(u.intent); o.font = 'bold 15px sans-serif'; o.strokeText(t, x, y - 28); o.fillStyle = c; o.fillText(t, x, y - 28);
      if (u.burn > 0) { o.font = 'bold 12px sans-serif'; o.strokeText('🔥' + u.burn, x + 32, y + 3); o.fillStyle = '#ff9a40'; o.fillText('🔥' + u.burn, x + 32, y + 3); } }
    if ((tgt === 'enemy' && u.team === 'e') || (tgt === 'ally' && u.team === 'p') || swapSel === u || (swapSel && u.team === 'p')) { const [cx, cy] = project(v.wx, 0.1, v.wy); o.strokeStyle = swapSel === u ? '#fff' : '#ffcf6b'; o.lineWidth = 2.5; o.beginPath(); o.ellipse(cx, cy, 26, 11, 0, 0, 7); o.stroke(); } }
}
function drawBubbles(o) {
  for (const b of bubbles) { const v = vis.get('p:' + b.id); if (!v || !v.c.root.visible) continue; const [x, y0, ok] = project(v.wx, b.id === 'gren' ? 5 : 4.2, v.wy); if (!ok) continue;
    const fs = b.big ? 16 : 13, lh = fs + 6; o.font = `bold ${fs}px sans-serif`; const L = wrap(o, b.s, Math.min(S.W - 40, b.big ? 290 : 220));
    const w = Math.max(...L.map(l => o.measureText(l).width)) + 20, h = L.length * lh + 10, y = Math.max(h / 2 + 22, y0 - 14 - h / 2), xx = clamp(x, w / 2 + 6, S.W - w / 2 - 6);
    o.globalAlpha = clamp(b.t * 3, 0, 1); o.fillStyle = '#f4ead8'; o.beginPath(); o.roundRect(xx - w / 2, y - h / 2, w, h, 10); o.fill();
    o.beginPath(); o.moveTo(x - 6, y + h / 2 - 1); o.lineTo(x + 6, y + h / 2 - 1); o.lineTo(x, y + h / 2 + 8); o.fill();
    if (b.big) { o.font = 'bold 12px sans-serif'; o.fillStyle = COL[b.id]; o.lineWidth = 3; o.strokeStyle = '#000'; o.strokeText(HERO[b.id].n, xx - w / 2 + 22, y - h / 2 - 2); o.fillText(HERO[b.id].n, xx - w / 2 + 22, y - h / 2 - 2); o.font = `bold ${fs}px sans-serif`; }
    o.fillStyle = '#2a1a10'; L.forEach((l, i) => o.fillText(l, xx, y - h / 2 + 5 + lh / 2 + i * lh)); o.globalAlpha = 1; }
}
function wrap(o, s, mw) { const out = []; let cur = ''; for (const ch of s) { if (o.measureText(cur + ch).width > mw && cur) { out.push(cur); cur = ''; } cur += ch; } if (cur) out.push(cur); return out; }

// ---------- 一場（給 trip.js 用） ----------
let finishRes = null;
function finish() { const f = finishRes; finishRes = null; setTimeout(() => f && f(G.done), 700); }
export function setRun(r) { R = r; }
export async function fight(foes, title, sub, first, rm) {
  setCamp(false); setRoom(rm || 'hall'); bubbles.length = 0;
  startFight(foes); $('cui').classList.remove('hide'); banner(title, sub || ''); setDrone(rm === 'gate' ? 'gate' : 'fight'); smp('doom', 0.35); if (rm === 'gate') smp('boss_laugh', 0.7, 1, 0.8);
  if (first) { hint = '點一張牌出牌。牌上寫著要站哪一排才能出。敵人頭上是他的下一步，紅線是他要打誰。點兩個自己人可以換位置（每回合第一次免費）。'; drawUI(); }
  const r = await new Promise(res => { finishRes = res; });
  setDrone(r === 'win' ? 'explore' : 'quiet'); sel = null; swapSel = null; $('cui').classList.add('hide');
  if (r === 'win') { endFight(R, G); duck(3.5, 0.15); smp('win', 0.7); for (const p of G.party) if (!p.dead) V(p).c.once('Cheer', 1, 1.2); }
  return r;
}
export const alive = id => { const v = vis.get('p:' + id); return v && !v.vdead; };
// 一般的選擇卡（門、事件）：[{ ic, t, d }]，回傳第幾個
export function pickDoor(title, sub, opts) { return new Promise(res => {
  const box = $('reward'); box.classList.remove('hide');
  box.innerHTML = `<h3>${title}</h3><div class="sub">${sub}</div>${opts.map((c, i) => `<button class="door" data-i="${i}"><b>${c.ic ? c.ic + ' ' : ''}${c.t}</b><span>${c.d}</span></button>`).join('')}`;
  for (const b of box.querySelectorAll('.door')) b.onclick = () => { smp('door', 0.55); smp('step', 0.4, 1, 0.5); box.classList.add('hide'); res(+b.dataset.i); };
}); }
// 撿餘燼：變成一張牌，牌上是一個人
export function pickEmber(title, sub) { return new Promise(res => {
  const opts = offerEmbers(R); const box = $('reward'); box.classList.remove('hide'); smp('bell', 0.35);
  box.innerHTML = `<h3>${title}</h3><div class="sub">${sub || '撿一個，它會變成一張牌加進牌組（這一趟有效）。撿起來的時候，好像有人在耳邊說了一句話。'}</div><div class="row">${opts.map((k, i) => cardHTML({ k }, i, 2).replace('class="card', 'class="card big')).join('')}</div><div class="sub" id="lines">${lineSummary()}</div>`;
  for (const b of box.querySelectorAll('.card')) b.onclick = () => { const k = opts[+b.dataset.i]; R.deck.push({ k }); smp('page', 0.5); smp('good', 0.45, 1, 0.15); duck(3.5, 0.3); box.classList.add('hide'); const [nm, mem] = CARD[k].person; $('mem').innerHTML = `<b>${nm}</b>${mem}`; $('mem').classList.add('on'); setTimeout(() => $('mem').classList.remove('on'), 3400); res(k); };
}); }
// 升級一張牌（休息的時候）
export function pickUpgrade(title) { return new Promise(res => {
  const box = $('reward'); box.classList.remove('hide'); const list = R.deck.map((d, i) => [d, i]).filter(([d]) => !d.up);
  box.innerHTML = `<h3>${title}</h3><div class="sub">選一張牌升級（這一趟有效）。</div><div class="grid">${list.map(([d, i]) => cardHTML({ k: d.k, up: 1 }, i, 1)).join('')}</div>`;
  for (const b of box.querySelectorAll('.card')) b.onclick = () => { const d = R.deck[+b.dataset.i]; d.up = 1; smp('anvil', 0.55); smp('power', 0.45, 1, 0.2); box.classList.add('hide'); banner(`「${CARD[d.k].n}+」`, '升級了'); res(d.k); };
}); }
function lineSummary() { const n = {}; for (const d of R.deck) { const l = CARD[d.k].line; if (l) n[l] = (n[l] || 0) + 1; } const t = Object.keys(n).map(l => `${LINE[l]} ×${n[l]}`).join('　'); return t ? '你們手上的餘燼：' + t + '（同一條線的牌放在一起，打法會變）' : ''; }

// ---------- 營火 ----------
let camp = 0;
const FIRE = { x: LX - 0.2 * T, y: WY(3.6 * T) };
export function setCamp(on, glow = 1) {
  camp = on ? glow : 0; if (on) { G = null; setRoom('camp'); } $('cui').classList.add('hide');
  for (const [k, v] of [...vis]) if (k.startsWith('e:')) { v.c.dispose(); vis.delete(k); }
  const spot = { gren: [-1.15, 0, 0], al: [0.15, 1.15, -Math.PI / 2 - 0.5], fia: [0.15, -1.15, Math.PI / 2 + 0.5] };
  for (const id in spot) { const v = vis.get('p:' + id); if (!v) continue; if (on) { v.camp = [FIRE.x + spot[id][0] * T, FIRE.y + spot[id][1] * T, spot[id][2]]; v.vdead = false; v.c.root.visible = true; v.c.lock = 0; v.c.play('Idle'); } else v.camp = null; }
}
// 在場景裡演：[[誰（null＝旁白）, 一句話, 動作?]]，點一下下一句
// iPhone 的 Safari：點空白處不會觸發 click，所以演出時蓋一層「可以點」的透明層
const tap = () => new Promise(r => { const el = $('tap'); el.classList.remove('hide'); let ok = false; const t0 = performance.now();
  const go = e => { if (ok || performance.now() - t0 < 220) return; ok = true; if (e.cancelable) e.preventDefault(); el.onpointerup = el.ontouchend = el.onclick = null; r(); };
  el.onpointerup = go; el.ontouchend = go; el.onclick = go; });
let actN = 0;
export async function act(lines) {
  ui.busy = true; const my = ++actN;
  for (const [id, s, an] of lines) {
    bubbles.length = 0; const v = id && vis.get('p:' + id);
    if (v && v.c.root.visible && !v.vdead) { bubbles.push({ id, s, t: 1e9, big: 1 }); $('cap').classList.add('hide'); if (an) v.c.once(an, 1, 1.4); smp('click', 0.12, rand(1.2, 1.5)); }
    else { $('cap').textContent = s; $('cap').classList.remove('hide'); }
    await tap();
  }
  bubbles.length = 0; $('cap').classList.add('hide'); ui.busy = false; setTimeout(() => { if (actN === my) $('tap').classList.add('hide'); }, 400);
}
export const choose = engChoose;
export { say as bark };
export const _t = { fit, get G() { return G; }, get R() { return R; }, play, endTurn, swap, why, liveE, liveP, scr: (u) => { const v = V(u); return project(v.wx, 1.4, v.wy); } };
