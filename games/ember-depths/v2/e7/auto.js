// 草圖三：戰前安排＋自動戰鬥。
// 樂趣放在「選擇」：誰站前排、每個人帶什麼；開打之後自動進行，你只有一次插手的機會（葛倫擋下重擊）。
// 戰鬥規則和畫面分開：sim 部分不碰 3D，方便一次模擬上千場來調難度。
import { $, S, T, U, rand, clamp, CLIPS, Char, buildArena, addProp, setTheme, ringFx, ball, burst, flash, floatT, smp, voice, duck, tone, setDrone, camUpdate, project, banner, wait, ui } from './engine.js?v=e7a';
import { PARTY } from './story.js?v=e7a';

import { ents } from './engine.js?v=e7a';
import { LOAD, RULE, BASE, FOE, BOON, ZONE, makeBattle, step, live } from './rules.js?v=e7a';
export { BASE, BOON } from './rules.js?v=e7a';
const pick = a => a[Math.floor(Math.random() * a.length)];
let FOES = [], MUL = 1, CUR = null, BO = {};
const FL = () => FOES;
// ---------- 畫面 ----------
let st = null, B = null, vis = new Map(), corpses = [], speed = 1, fightDone = null, ctx = null, prep = null, downQ = [];
// 直的一條路：葛倫他們在下面，敵人在上面（手機直拿剛好）。x 是「路上的位置」，畫面座標用 WY 換算
const PX = { p: [5.7, 4.5, 3.3], e: [7.3, 8.3, 9.3, 10.3, 11.3, 12.2], r: [2.1, 1.2] }, LX = 5.5 * T, WY = a => 15.8 * T - a;
export function setup() {
  ctx = null; camp = false; bubbles.length = 0;
  zone = null; setZone(1);
  st = { order: ['gren', 'fia', 'al'], lo: { gren: 'shield', al: 'wall', fia: 'pierce' }, bonus: { gren: { hp: 0, atk: 0, spd: 0 }, al: { hp: 0, atk: 0, spd: 0 }, fia: { hp: 0, atk: 0, spd: 0 } }, alive: { gren: 1, al: 1, fia: 1 } };
  for (const d of PARTY()) { const c = new Char(d.model, CLIPS.hero); if (d.w) c.hold('handslotr', d.w); c.play('Idle'); vis.set(d.id, { c, x: 0, tx: 0, wx: LX, wy: 0, d }); }
  layoutParty(); $('party').classList.remove('hide'); hud();
}
// 三個區域長得不一樣：地板、牆、光、擺設
let zone = null;
const PROPS = {
  ash: [['pillar', 2.2, 4], ['pillar', 8.8, 4], ['pillar', 2.2, 9], ['pillar', 8.8, 9], ['barrel_large', 1.7, 14.3], ['rubble_half', 8.9, 12.6]],
  lib: [['shelf_small_candles', 1.6, 3.5], ['shelf_small_candles', 9.3, 5.5], ['shelf_small_candles', 1.6, 8.5], ['table_medium', 8.7, 10.5], ['candle_triple', 9.1, 2.6], ['stool', 2.1, 12.5], ['candle_triple', 1.9, 13.6]],
  forge: [['column', 2.2, 4], ['column', 8.8, 4], ['keg', 1.6, 8.6], ['barrel_small_stack', 9.2, 9.4], ['crates_stacked', 9.0, 13.2], ['column', 2.2, 11.5], ['barrel_large', 1.7, 14.3]],
};
export function setZone(d) { const z = ZONE(d); if (zone === z.k) return; zone = z.k; setTheme(z.k); buildArena(9, 14); for (const [k, x, y] of PROPS[z.k]) addProp(k, x * T, y * T, 1);
  for (const v of vis.values()) ents.add(v.c.root); }
export function teardown() { for (const v of vis.values()) v.c.dispose(); vis.clear(); for (const c of corpses) c.dispose(); corpses = []; for (const id of ['prep', 'autoBar', 'party']) $(id).classList.add('hide'); B = null; }
export const focus = () => ({ x: LX, y: WY(7 * T) });
function layoutParty() { const al = st.order.filter(id => st.alive[id]); al.forEach((id, i) => { const v = vis.get(id); v.tx = PX.p[i] * T; if (!v.x) v.x = v.tx; }); }
function hud() {
  const list = B ? B.party : st.order.filter(id => st.alive[id]).map(id => { const m = BASE[id].hp + st.bonus[id].hp; return { id, hp: CUR && CUR[id] != null ? Math.min(m, CUR[id]) : m, mhp: m }; });
  $('party').innerHTML = ['gren', 'al', 'fia'].map(id => { const d = vis.get(id).d, u = list.find(x => x.id === id), dead = !st.alive[id] || (u && u.dead && !u.left);
    return `<div class="pm ${dead ? 'dead' : ''}"><b style="color:${d.color}">${d.name}</b><div class="bar"><i style="width:${u ? clamp(u.hp / u.mhp * 100, 0, 100) : 0}%"></i></div>${u && u.sh > 0 ? '🛡️' : ''}</div>`; }).join('');
}

export function fight(n, c) {
  ctx = c; FOES = c.foes; MUL = c.mul || 1; CUR = c.cur || null; BO = c.boons || {}; setZone(c.d || 1); setCamp(false); $('cap').classList.add('hide');
  if (c.hp) for (const id in c.hp) st.bonus[id].hp = c.hp[id];
  return new Promise(res => { fightDone = res; showPrep(n); });
}
// 撿一點餘燼：三選一（實驗六）
export function pickBoon(opts, have, title, sub) { return new Promise(res => {
  let sel = -1; const box = $('prep'); box.classList.remove('hide'); $('party').classList.add('hide');
  const who = { gren: '葛倫', al: '阿爾', fia: '菲雅', all: '全隊' }, col = { gren: '#ffcf6b', al: '#ff9a5a', fia: '#9fe08a', all: '#e8d8c0' };
  const draw = () => { box.innerHTML = `<h3>${title}</h3><div class="sub">${sub}</div>${opts.map(([k, nm], i) => { const b = BOON[k], l = (have[k] || 0) + 1;
      return `<button class="rew ${i === sel ? 'on' : ''}" data-r="${i}"><b style="color:${col[b.who]}">${who[b.who]}・${b.n}${l > 1 ? ` Lv${l}` : ''}</b> <small style="color:#a98">［${b.tag}］</small><br>${b.d(l)}<br><small style="color:#877">……${nm}</small></button>`; }).join('')}
    <button class="btn main" id="prepGo" ${sel < 0 ? 'disabled' : ''}>撿起來</button>`;
    for (const b of box.querySelectorAll('[data-r]')) b.onclick = () => { sel = +b.dataset.r; smp('card', 0.3); draw(); };
    $('prepGo').onclick = () => { smp('chest', 0.4); box.classList.add('hide'); res(opts[sel][0]); }; };
  draw();
}); }
function foeVis(k, px) { const f = FOE[k], c = new Char(f.model, f.hero ? CLIPS.hero : CLIPS.skel, f.tint); c.root.scale.setScalar(f.sc); if (f.w) c.hold('handslotr', f.w); if (f.sh) c.hold('handslotl', f.sh); c.once(f.hero ? 'Idle' : 'Spawn_Ground_Skeletons', 1.6); return { c, x: px, tx: px, wx: LX, wy: WY(px), foe: k, rear: !!f.rear, hero: !!f.hero, d: { id: k, name: f.boss ? '獵人' : f.n, color: '#ffb090' } }; }
function showPrep(n) {
  prep = n; for (const id of ['gren', 'al', 'fia']) if (!st.alive[id]) vis.get(id).c.root.visible = false;
  const box = $('prep'); box.classList.remove('hide'); $('autoBar').classList.add('hide');
  // 敵人先站出來，讓你看到要打什麼
  for (const e of vis.keys()) if (e.startsWith('e')) { vis.get(e).c.dispose(); vis.delete(e); }
  let fi = 0, ri = 0; FL(n).forEach((k, i) => { const px = (FOE[k].rear ? PX.r[ri++] : PX.e[fi++]) * T; vis.set('e' + i, foeVis(k, px)); });
  drawPrep();
}
// 排陣預告：用目前的站位和裝備偷偷打 30 場，看每個人倒下的機率
let fc = null;
const FC_LV = [[0.08, '安全', '#7ad87a'], [0.3, '會受傷', '#e8d070'], [0.6, '危險', '#ff9a50'], [2, '很可能倒下', '#ff5040']];
function forecast() {
  const N = 30, fall = { gren: 0, al: 0, fia: 0 }, hpL = { gren: 0, al: 0, fia: 0 };
  for (let k = 0; k < N; k++) { const b = makeBattle(battleArgs()); let bl = false;
    for (let i = 0; i < 3000 && !b.done; i++) { step(b, 1 / 20, () => { if (bl) return false; bl = true; return true; }); b.ev.length = 0; }
    for (const u of b.party) { if (u.dead || b.done !== 'win') fall[u.id] += u.dead || u.id === 'gren' ? 1 : 0; hpL[u.id] += u.hp / u.mhp; } }
  const out = {}; for (const id of ['gren', 'al', 'fia']) { if (!st.alive[id]) continue; const r = fall[id] / N, h = hpL[id] / N;
    const lv = r < 0.08 && h < 0.5 ? FC_LV[1] : FC_LV.find(l => r < l[0]); out[id] = { r, lv }; }
  return out;
}
// 開打時敵人的順序（鎖鏈會把最後一個拉到最前面）
function foeOrder() { const ks = [...vis.keys()].filter(k => k.startsWith('e')).map(k => vis.get(k)), fr = ks.filter(v => !v.rear), re = ks.filter(v => v.rear); if (st.lo.gren === 'chain' && st.alive.gren && fr.length > 1) fr.unshift(fr.pop()); return [...fr.map((v, i) => [v, i]), ...re.map((v, i) => [v, i])]; }
const battleArgs = () => ({ order: st.order, lo: st.lo, foes: FOES, bonus: st.bonus, alive: st.alive, cur: CUR, mul: MUL, bo: BO });
const lockOf = (id, k) => ctx && ctx.locked && ctx.locked[id] && ctx.locked[id][k];
function drawPrep() {
  for (const id in st.lo) if (lockOf(id, st.lo[id])) st.lo[id] = Object.keys(LOAD[id]).find(k => !lockOf(id, k));
  const box = $('prep'), n = prep, ids = st.order.filter(id => st.alive[id]), lab = ['前排', '中排', '後排'];
  fc = forecast();
  const foes = [...new Set(FL(n))].map(k => `<span class="foe">${FOE[k].n}×${FL(n).filter(x => x === k).length}：${FOE[k].d}</span>`).join('');
  box.innerHTML = `<h3>${(ctx && ctx.title) || `第 ${n} 戰`}・開打前</h3><div class="sub">決定誰站哪、帶什麼。開打之後就自動進行${FL(n).some(k => FOE[k].wind) ? '；重擊蓄力時，你可以叫葛倫衝去擋一次' : ''}${ctx && ctx.tale ? '；同伴快撐不住時，可以叫他退下（一次）' : ''}${CUR ? '。血不會自動補滿' : ''}。</div><div>${foes}</div>${Object.keys(BO).length ? `<div class="sub" style="color:#ffb060">這一趟的餘燼：${Object.entries(BO).map(([k, l]) => BOON[k].n + (l > 1 ? ' Lv' + l : '')).join('、')}</div>` : ''}
    <div id="slots">${ids.map((id, i) => { const d = vis.get(id).d; return `<div class="slot"><div class="pos"><button data-mv="${id}" data-d="-1" ${i === 0 ? 'disabled style="opacity:.3"' : ''}>◀</button>${lab[i]}<button data-mv="${id}" data-d="1" ${i === ids.length - 1 ? 'disabled style="opacity:.3"' : ''}>▶</button></div>
      <b style="color:${d.color}">${d.name}</b><div class="fc" style="color:${fc[id].lv[2]}">預估：${fc[id].lv[1]}</div><div class="rule">${RULE[id]}</div>${Object.entries(LOAD[id]).map(([k, [nm, ds]]) => lockOf(id, k) ? `<button class="lo locked" disabled>🔒 ？？？<small>${lockOf(id, k)}</small></button>` : `<button class="lo ${st.lo[id] === k ? 'on' : ''}" data-lo="${id}:${k}">${nm}<small>${ds}</small></button>`).join('')}</div>`; }).join('')}</div>
    <div class="sub" style="margin-top:8px">◀ ▶ 換位置。紅線＝那個敵人會打誰；預估是照現在的安排算的，改了會立刻更新。</div><button class="btn main" id="prepGo">開戰</button>`;
  for (const b of box.querySelectorAll('[data-mv]')) b.onclick = () => { const id = b.dataset.mv, ids2 = st.order.filter(x => st.alive[x]), i = ids2.indexOf(id), j = i + +b.dataset.d; if (j < 0 || j >= ids2.length) return; [ids2[i], ids2[j]] = [ids2[j], ids2[i]]; st.order = [...ids2, ...st.order.filter(x => !st.alive[x])]; smp('step', 0.3); layoutParty(); drawPrep(); };
  for (const b of box.querySelectorAll('[data-lo]')) b.onclick = () => { const [id, k] = b.dataset.lo.split(':'); st.lo[id] = k; smp('card', 0.25); drawPrep(); };
  $('prepGo').onclick = () => start();
}
function start() {
  $('prep').classList.add('hide'); $('autoBar').classList.remove('hide'); $('btnBlock').disabled = true; $('btnBlock').classList.remove('ready');
  B = makeBattle(battleArgs()); downQ = [];
  // 鎖鏈：畫面上把敵人重新排
  B.foes.forEach(f => { f.v = vis.get('e' + f.src); });
  const ch = B.ev.find(e => e[0] === 'chain'); if (ch && ch[1].v) { floatT(ch[1].v.wx, ch[1].v.wy, '拉過來！', '#ffcf6b', 15); smp('block', 0.5); }
  B.party.forEach(u => { u.v = vis.get(u.id); });
  setDrone('fight'); banner((ctx && ctx.title) || `第 ${prep} 戰`, '自動進行'); hud();
  const sp = B.party.filter(u => u.id !== 'gren'); if (sp.length) setTimeout(() => bark(pick(sp).id, 'start'), 900);
}
let retreatWho = null;
$('btnBack').onclick = () => { if (!B || B.retreatUsed || !retreatWho) return; B.retreatReq = retreatWho; B.retreatUsed = true; if (ctx) ctx.retreatUsedBy = retreatWho; $('btnBack').disabled = true; $('btnBack').classList.remove('ready'); smp('step', 0.5); };
$('btnSpeed').onclick = () => { speed = speed === 1 ? 2 : 1; $('btnSpeed').textContent = speed === 1 ? '⏩ 2 倍速' : '▶️ 1 倍速'; };
$('btnBlock').onclick = () => { if (!B || B.blockUsed || B.done) return; const b = B.foes.find(f => FOE[f.id].wind && !f.dead && f.wind > 0); if (!b) return; B.blockUsed = true; B.blockReq = true; $('btnBlock').disabled = true; $('btnBlock').classList.remove('ready'); const g = B.party.find(p => p.id === 'gren'); if (g) { floatT(g.v.wx, g.v.wy, '我來擋！', '#ffcf6b', 16); smp('block', 0.6); } };

export function update(dt) {
  if (B && !B.done) {
    if (downQ.length) { downQ[0].t -= dt; if (downQ[0].t <= 0) ctx.onDown(downQ.shift().id); }
    else { for (let i = 0; i < speed; i++) step(B, dt); playEvents(); }
    if (B.done) { const r = B.done; setDrone('calm'); $('autoBar').classList.add('hide'); for (const u of B.party) if (u.dead && !u.left && !(u.id === 'gren' && ctx && ctx.tale)) st.alive[u.id] = 0;
      if (ctx && ctx.tale) { const g = vis.get('gren'); if (g) { g.dead = false; g.c.lock = 0; } } const hpOut = {}; for (const u of B.party) hpOut[u.id] = u.dead && !u.left ? 0 : u.hp; const f = fightDone; fightDone = null; setTimeout(() => { B = null; prep = 0; layoutParty(); f({ grenDown: r === 'lose', hp: hpOut }); }, 1300); B.done = 'ending'; }
    const brute = B && B.foes.find(f => FOE[f.id].wind && !f.dead && f.wind > 0); const can = brute && !B.blockUsed && B.party.some(p => p.id === 'gren' && !p.dead);
    $('btnBlock').disabled = !can; $('btnBlock').classList.toggle('ready', !!can);
    const lowU = B && ctx && ctx.tale && !B.retreatUsed && !B.done && B.party.filter(p => p.id !== 'gren' && !p.dead && p.hp <= p.mhp * 0.4).sort((a, b) => a.hp - b.hp)[0];
    $('btnBack').classList.toggle('hide', !(ctx && ctx.tale)); $('btnBack').disabled = !lowU; $('btnBack').classList.toggle('ready', !!lowU); retreatWho = lowU ? lowU.id : null;
    if (lowU) $('btnBack').textContent = `↩️ 叫${lowU.id === 'al' ? '阿爾' : '菲雅'}退下`; else if (!B.retreatUsed) $('btnBack').textContent = '↩️ 叫人退下';
  }
  idle(dt);
}
const VO = { gren: 'g', al: 'a', fia: 'f' };
function hitSnd(u, d) {
  if (u.team === 'p') { smp('thud', 0.5, 0.9); if (d >= 3) voice(VO[u.id] + '_hurt', 0.5, 0.6); return; }
  smp('thud', 0.4, rand(0.95, 1.15)); if (u.armT > 0) smp('anvil', 0.2, 1.4);
  if (u.id === 'hunter') voice('g_hurt', 0.4, 0.25); else if (u.id === 'brute') voice('ogre', 0.4, 0.3); else if (Math.random() < 0.3) smp('bone', 0.12, 1.4);
}
function playEvents() {
  for (const e of B.ev) { const [k, u, a] = e, v = u && u.v;
    if (k === 'atk' && v) { if (u.team === 'p' && a && a.rear) v.back = 0.9; v.c.once(u.team === 'p' ? (u.id === 'gren' ? '1H_Melee_Attack_Chop' : 'Spellcast_Shoot') : u.id === 'archer' || u.id === 'scribe' ? 'Spellcast_Shoot' : u.id === 'hunter' ? '1H_Ranged_Shoot' : '1H_Melee_Attack_Chop', 1.5, 0.35); v.lunge = 0.18;
      if (u.team === 'p') { if (u.id === 'gren') { smp('sword', 0.35); voice('g_eff', 0.35, 0.2); } else if (u.id === 'al') smp('spell', 0.22, 1.3); else smp('whoosh', 0.3, 1.8); }
      else if (u.id === 'archer' || u.id === 'hunter' || u.id === 'scribe') smp('whoosh', 0.3, u.id === 'scribe' ? 1.2 : 1.9); else smp('whoosh', 0.3, 0.9);
      if ((u.id === 'al' || u.id === 'fia' || u.id === 'archer' || u.id === 'hunter' || u.id === 'scribe')) { const tgt = a; if (tgt && tgt.v) shot(v, tgt.v, u.id === 'al' ? 0xff7a20 : u.id === 'scribe' ? 0x8aa0ff : u.team === 'p' ? 0xffe0a0 : 0xff5030); } }
    if (k === 'hit' && v) { floatT(v.wx + rand(-6, 6), v.wy, '-' + a, u.team === 'p' ? '#ff6050' : u.armT > 0 ? '#b8b8d0' : '#fff', u.team === 'p' ? 17 : 14); burst(v.wx, v.wy, u.team === 'p' ? '#ff6050' : '#ffd0a0', 6, 100, 0.35); v.c.emissive(u.team === 'p' ? 0xff2010 : 0xffffff, 0.8); v.flash = 0.1; hitSnd(u, a);
      if (u.team === 'p') { S.shake = Math.max(S.shake, 4); if (u.hp > 0 && u.hp <= u.mhp * 0.35 && !u.warned) { u.warned = true; if (u.id !== 'gren') { if (ctx && ctx.barks) { barkCd = 0; bark(u.id, 'low'); const o2 = B.party.find(p => p.id !== u.id && p.id !== 'gren' && !p.dead); if (o2) setTimeout(() => { barkCd = 0; bark(o2.id, 'allyLow', u.id); }, 1200); } else floatT(v.wx, v.wy, u.id === 'al' ? '葛倫叔……！' : '我撐不住了！', '#ffd0a0', 14); } } } hud(); }
    if (k === 'die' && v) { if (u.team === 'e') { if (Math.random() < 0.35) { const ps = B.party.filter(p => p.id !== 'gren' && !p.dead); if (ps.length) bark(pick(ps).id, 'kill'); }
        if (u.id === 'hunter') { smp('g_die', 0.6); smp('doom', 0.5); duck(4, 0.2); v.c.once('Death_A', 0.5, 99); }
        else { if (u.id === 'brute') smp('ogre_die', 0.6); else { smp('bone', 0.5); smp('bones', 0.25); } v.c.once('Death_C_Skeletons', 1.4, 99); }
        burst(v.wx, v.wy, '#ffb060', 14, 150, 0.6); v.dead = true; }
      else { v.c.once('Death_A', 0.7, 99); v.dead = true; voice(VO[u.id] + '_die', 0.7); smp('doom', 0.3, 0.9); duck(3, 0.3); hud(); if (u.id !== 'gren') downQ.push({ t: 0.9, id: u.id }); else downQ.length = 0; } relayout(); }
    if (k === 'heal' && v) { if (e[3] !== 'scav') bark('fia', 'heal', u.id); floatT(v.wx, v.wy, (e[3] === 'scav' ? '拾荒 +' : '繃帶 +') + a, '#7aff8a', 15); smp('power', 0.25, 1.2); hud(); }
    if (k === 'ward' && v) { floatT(v.wx, v.wy, '護火', '#ffb060', 13); bark('al', 'ward', u.id); ringFx(v.wx, v.wy, 40, 0xffb060, 0.4); smp('cloth', 0.3); hud(); }
    if (k === 'shield' && v) { floatT(v.wx, v.wy, '擋 ' + a, '#ffcf6b', 12); smp('anvil', 0.15, 1.5); }
    if (k === 'wall') { for (const f of live(B.foes)) if (f.v) burst(f.v.wx, f.v.wy, '#ff7a20', 6, 60, 0.5, 0.3, 4); smp('boom', 0.2, 1.5); }
    if (k === 'blast') { const al = B.party.find(p => p.id === 'al'); if (al && al.v) al.v.c.once('Spellcast_Raise', 1.2, 0.5); ringFx(LX, WY(9.3 * T), 130, 0xff6a20, 0.5); flash(LX, WY(9.3 * T), 0xff6a20, 0.4, 160); S.shake = 10; smp('boom', 0.6); smp('spell', 0.4, 0.8); banner('爆炎！', ''); }
    if (k === 'wind' && v) { floatT(v.wx, v.wy, '蓄力……', '#ff6040', 15); const w = FOE[u.id].wind; v.c.once(u.id === 'hunter' ? 'Spellcast_Raise' : '2H_Melee_Attack_Chop', 0.5, w); if (u.id === 'hunter') voice('g_eff', 0.5); else smp('ogre', 0.5, 0.9); smp('doom', 0.2, 1.4); v.windFx = ringFx(LX, WY(PX.p[0] * T - 0.5 * T), 70, 0xff3020, w); }
    if (k === 'slam' && v) { S.shake = 10; smp('heavy', 0.6, 0.8); smp('boom', 0.4, 0.7); burst(LX, WY(PX.p[0] * T), '#c8a080', 16, 160, 0.6, 0.4, 3); }
    if (k === 'block' && v) { const ob = B.party.filter(p => p.id !== 'gren' && !p.dead); if (ob.length) { barkCd = 0; setTimeout(() => bark(pick(ob).id, 'block'), 500); } floatT(v.wx, v.wy, '擋下了！', '#ffcf6b', 17); ringFx(v.wx, v.wy, 60, 0xffcf6b, 0.4); smp('anvil', 0.6); smp('clash', 0.4); }
    if (k === 'leave' && v) { v.left = true; v.tx = 1.9 * T; floatT(v.wx, v.wy, '退下', '#ccc', 14); barkCd = 0; bark(u.id, 'leave'); smp('cloth', 0.4); hud(); relayout(); }
    if (k === 'miss' && v) floatT(v.wx, v.wy, '打空', '#aaa', 13);
    if (k === 'burnT' && v) burst(v.wx, v.wy, pick(['#ff7a20', '#ffb040']), 5, 50, 0.5, 0.6, 4);
    if (k === 'boom' && v) { ringFx(v.wx, v.wy, 70, 0xff6a20, 0.35); smp('boom', 0.3, 1.3); floatT(v.wx, v.wy, '爆燃！', '#ff8a30', 15); }
    if (k === 'leap' && u && u.v && a && a.v) shot(u.v, a.v, 0xff9a40);
    if (k === 'counter' && v) { floatT(v.wx, v.wy, '反擊！', '#ffcf6b', 13); smp('clash', 0.3); }
    if (k === 'volley' && v) floatT(v.wx, v.wy, '連射', '#9fe08a', 12);
    if (k === 'warm') { for (const p of live(B.party)) if (p.v) burst(p.v.wx, p.v.wy, '#ffcf6b', 4, 40, 0.6, 1, 4); hud(); }
    // ---- 第二、三區與首領 ----
    if (k === 'raise' && v && a && a.v) { const w = a.v; w.dead = false; w.c.lock = 0; w.c.once('Spawn_Ground_Skeletons', 1.4); floatT(w.wx, w.wy, '又站起來了', '#9ab0ff', 15); shot(v, w, 0x8aa0ff); ringFx(w.wx, w.wy, 40, 0x8aa0ff, 0.5); smp('spell', 0.35, 0.7); smp('bones', 0.3, 0.8); relayout(); }
    if (k === 'explode' && v) { ringFx(v.wx, v.wy, 90, 0xff5a20, 0.4); flash(v.wx, v.wy, 0xff6a20, 0.35, 150); S.shake = 9; smp('boom', 0.6, 0.9); floatT(v.wx, v.wy, '爆開了！', '#ff8a30', 16); burst(v.wx, v.wy, '#ff8030', 24, 200, 0.6); }
    if (k === 'rain' && v) { v.c.once('Spellcast_Shoot', 1.2, 0.5); floatT(v.wx, v.wy, '火箭雨', '#ff7040', 17); smp('whoosh', 0.5, 1.4); smp('whoosh', 0.4, 1.7, 0.12); smp('boom', 0.3, 1.4, 0.35); for (const p of live(B.party).slice(-2)) if (p.v) { shot(v, p.v, 0xff5020); setTimeout(() => burst(p.v.wx, p.v.wy, '#ff7a20', 10, 80, 0.5), 260); } }
    if (k === 'call' && v) { floatT(v.wx, v.wy, '……起來。', '#ff9a70', 17); v.c.once('Spellcast_Raise', 1, 0.8); smp('doom', 0.4); }
    if (k === 'summon') { const nv = foeVis('burner', PX.e[0] * T); vis.set('e' + u.src, nv); u.v = nv; ringFx(nv.wx, nv.wy, 40, 0xff6a20, 0.5); smp('bones', 0.4); relayout(); }
    if (k === 'pause' && v) { v.c.play('Idle'); smp('belld', 0.4, 0.8); duck(5, 0.25); act(PAUSE); }
  }
  B.ev.length = 0;
}
// 戰鬥中的停頓：他看到菲雅的繃帶
const PAUSE = [['boss', '……'], [null, '他的弓垂了下來。他看著菲雅手腕上纏著的繃帶。'], ['fia', '……幹嘛？看什麼看！'], ['boss', '……那個結。'], [null, '他退了一步。然後，又把弓舉了起來。手在發抖。']];
function relayout() { live(B.party).forEach((u, i) => { u.v.tx = PX.p[i] * T; }); let fi = 0, ri = 0; live(B.foes).forEach(f => { if (f.v) f.v.tx = (f.rear ? PX.r[ri++] : PX.e[fi++]) * T; }); }
const flying = [];
// 戰鬥中的一句話（頭上的對話框）
const bubbles = []; let barkCd = 0; const barkT = {};
function bark(id, key, tgt) {
  const L = ctx && ctx.barks && ctx.barks[id] && ctx.barks[id][key]; if (!L || S.time < barkCd || (barkT[id] || 0) > S.time) return;
  let t = Array.isArray(L) ? pick(L) : L[tgt]; if (!t) return; if (typeof t === 'function') t = t(); if (!t) return;
  for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].id === id) bubbles.splice(i, 1);
  bubbles.push({ id, s: t, t: 2.6 }); barkCd = S.time + 1.1; barkT[id] = S.time + 4;
}
// 營火：休息時用
let camp = false;
export function setCamp(on) {
  camp = on;
  if (!on) { for (const v of vis.values()) v.camp = null; return; }
  const FX = LX, FY = WY(6.9 * T), spot = { gren: 200, al: 340, fia: 95 };
  for (const id in spot) { const v = vis.get(id), a = spot[id] * Math.PI / 180; if (v) v.camp = [FX + Math.cos(a) * 1.4 * T, FY + Math.sin(a) * 1.1 * T, a + Math.PI]; } for (const k of [...vis.keys()]) if (k.startsWith('e')) { vis.get(k).c.dispose(); vis.delete(k); }
  for (const id of ['gren', 'al', 'fia']) if (st && !st.alive[id] && vis.get(id)) vis.get(id).c.root.visible = false;
  bubbles.length = 0; prep = 0;
} let SHEET_OFF = 250, PITCH = 52, DIST = 44;
export const _cam = (o, p, d) => { SHEET_OFF = o; PITCH = p; DIST = d; };
function shot(a, b, col) { flying.push({ m: ball(col, 0.2), y0: a.wy, y1: b.wy, x: a.wx, t: 0 }); }
export function idle(dt) {
  if (camp && Math.random() < 0.7) burst(LX + rand(-6, 6), WY(6.9 * T) + rand(-4, 4), pick(['#ff9a30', '#ffcf6b', '#ff6020']), 1, 18, 0.9, 0.3, 5);
  if (camp) flash(LX, WY(6.9 * T), 0xff8a30, 0.2, 40 + Math.sin(S.time * 9) * 8);
  for (let i = bubbles.length - 1; i >= 0; i--) if ((bubbles[i].t -= dt) <= 0) bubbles.splice(i, 1);
  for (const [k, v] of vis) { v.x += (v.tx - v.x) * Math.min(1, dt * 6); if (v.lunge > 0) v.lunge -= dt; if (v.back > 0) v.back -= dt; const dir = (k.startsWith('e') && !v.rear) || v.back > 0 ? -1 : 1, lx = v.lunge > 0 ? dir * 12 : 0; v.wx = LX + Math.sin(v.x / T * Math.PI / (k.startsWith('e') ? 1 : 1.2)) * 0.6 * T; v.wy = WY(v.x + lx);
    if (v.camp) { v.wx = v.camp[0]; v.wy = v.camp[1]; }
    v.c.place(v.wx, v.wy, v.camp ? v.camp[2] : (k.startsWith('e') && !v.rear) || v.back > 0 ? Math.PI / 2 : -Math.PI / 2); v.c.lock -= dt; if (!v.dead && v.c.lock <= 0) v.c.play(Math.abs(v.tx - v.x) > 3 ? 'Running_A' : 'Idle'); if (v.flash > 0) { v.flash -= dt; if (v.flash <= 0) v.c.emissive(0, 0); } v.c.mixer.update(dt); }
  for (const f of flying) { f.t += dt * 4; f.m.position.set(f.x * U, 1.4 + Math.sin(f.t * Math.PI) * 0.6, (f.y0 + (f.y1 - f.y0) * f.t) * U); if (f.t >= 1) { f.m.visible = false; f.done = true; } }
  for (let i = flying.length - 1; i >= 0; i--) if (flying[i].done) flying.splice(i, 1);
  const portrait = S.W < S.H, sheet = !$('prep').classList.contains('hide'); if (camT) camUpdate(dt, camT.wx, camT.wy + 8, 0, 26, 13, 0); else camUpdate(dt, LX, WY((vis.get('e4') && vis.get('e4').rear ? 6.3 : 6.9) * T) + (sheet ? SHEET_OFF : camp ? 25 : 0), 0, camp ? 44 : PITCH, camp ? 27 : DIST, camp ? 0 : portrait ? 9 : 0);
  $('party').classList.toggle('hide', sheet);
}
export function draw(o) {
  drawBubbles(o);
  const boss = B && B.foes.find(f => f.id === 'hunter');
  if (boss && !boss.dead) { const w = Math.min(300, S.W - 60), x = S.W / 2 - w / 2, y = 112; o.fillStyle = '#000b'; o.fillRect(x - 2, y - 2, w + 4, 14); o.fillStyle = '#c8402a'; o.fillRect(x, y, w * clamp(boss.hp / boss.mhp, 0, 1), 10);
    o.font = 'bold 14px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; o.strokeText(FOE.hunter.n, S.W / 2, y - 10); o.fillStyle = '#ffcf9b'; o.fillText(FOE.hunter.n, S.W / 2, y - 10); }
  const L = B ? [...B.party, ...B.foes].filter(u => !u.dead && u.v) : [];
  for (const u of L) { const [x, y, ok] = project(u.v.wx, u.id === 'brute' || u.id === 'hunter' ? 4.1 : 3.2, u.v.wy); if (!ok) continue; const w = 34;
    o.fillStyle = '#000a'; o.fillRect(x - w / 2, y, w, 5); o.fillStyle = u.team === 'p' ? (u.hp < u.mhp * 0.35 ? '#ff4030' : '#60d060') : '#e04030'; o.fillRect(x - w / 2, y, w * clamp(u.hp / u.mhp, 0, 1), 5);
    if (u.sh > 0) { o.fillStyle = '#ffcf6b'; o.fillRect(x - w / 2, y - 3, w * clamp(u.sh / 5, 0, 1), 2); }
    if (u.team === 'p') { o.font = 'bold 12px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; const d = vis.get(u.id).d; o.strokeText(d.name, x, y - 10); o.fillStyle = d.color; o.fillText(d.name, x, y - 10); }
    if (u.team === 'e' && FOE[u.id].wind && u.wind > 0) { o.font = 'bold 16px sans-serif'; o.fillStyle = '#ff5030'; o.fillText('⚠ 重擊 ' + u.wind.toFixed(1), x, y - 16); }
    if (u.id === 'shieldb') { o.font = 'bold 12px sans-serif'; o.fillStyle = '#d8d8f0'; o.fillText('🛡 全體 −2', x, y - 12); }
    if (u.id === 'scribe' && u.t < 1.2) { o.font = 'bold 13px sans-serif'; o.fillStyle = '#9ab0ff'; o.fillText('📖 ' + u.t.toFixed(1), x, y - 12); }
    if (u.id === 'burner') { o.font = '13px sans-serif'; o.fillText('💥', x, y - 12); }
    if (u.team === 'e' && u.armT > 0) { u.armT -= 0.016; } }
  if (!B && prep && fc) {
    const P = st.order.filter(id => st.alive[id]).map(id => vis.get(id)), F = foeOrder(), pt = (v, h) => project(v.wx, h, v.wy);
    o.lineWidth = 2; F.forEach(([v, i]) => { const k = v.foe, near = i <= 1, tt = FOE[k].tg, tg = tt === 'last' ? [P[P.length - 1]] : tt === 'two' ? P.slice(0, 2) : tt === 'boss' ? [P[P.length - 1], ...P.slice(0, 2)] : [P[0]];
      for (const t of tg) { if (!t) continue; const [x1, y1] = pt(v, 1.2), [x2, y2] = pt(t, 1.2), live = FOE[k].tg === 'last' || FOE[k].boss || near;
        o.strokeStyle = live ? (FOE[k].wind ? '#ff3020' : '#ff6050') : '#ff605055'; o.lineWidth = FOE[k].wind ? 3 : 2; o.setLineDash(live ? [] : [4, 5]);
        const off = (i % 2 ? 1 : -1) * 6; o.beginPath(); o.moveTo(x1, y1); o.quadraticCurveTo((x1 + x2) / 2 + off * 4, (y1 + y2) / 2, x2, y2); o.stroke();
        o.setLineDash([]); o.fillStyle = o.strokeStyle; o.beginPath(); o.arc(x2, y2, 3.5, 0, 7); o.fill(); } });
    for (const v of P) { const id = v.d.id, f = fc[id]; if (!f) continue; const [x, y, ok] = pt(v, 3.3); if (!ok) continue;
      o.font = 'bold 12px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; const t = v.d.name + '・' + f.lv[1]; o.strokeText(t, x, y); o.fillStyle = f.lv[2]; o.fillText(t, x, y);
      if (id === 'gren' && P.indexOf(v) > 1) { o.strokeText('（碰不到敵人）', x, y + 15); o.fillStyle = '#ccc'; o.fillText('（碰不到敵人）', x, y + 15); } }
  }
  if (!B && prep) for (const [k, v] of vis) if (k.startsWith('e')) { const [x, y, ok] = project(v.wx, 3.4, v.wy); if (ok) { o.font = 'bold 12px sans-serif'; o.fillStyle = '#f0b0a0'; o.strokeStyle = '#000'; o.lineWidth = 3; o.strokeText(FOE[v.foe].n, x, y); o.fillText(FOE[v.foe].n, x, y); } }
}
function drawBubbles(o) {
  for (const b of bubbles) { const v = b.v || vis.get(b.id); if (!v || (v.dead && b.t < 100) || !v.c.root.visible) continue; const [x, y0, ok] = project(v.wx, 4.4, v.wy); if (!ok) continue;
    const big = b.t > 100, fs = big ? 16 : 13, lh = fs + 6; o.font = `bold ${fs}px sans-serif`; const L = wrap(o, b.s, Math.min(S.W - 40, big ? 300 : 240));
    const w = Math.max(...L.map(l => o.measureText(l).width)) + 20, h = L.length * lh + 10, y = Math.max(h / 2 + 8, y0 - 12 - h / 2), xx = clamp(x, w / 2 + 6, S.W - w / 2 - 6);
    o.globalAlpha = clamp(b.t * 3, 0, 1); o.fillStyle = '#f4ead8'; o.beginPath(); o.roundRect(xx - w / 2, y - h / 2, w, h, 10); o.fill();
    o.beginPath(); o.moveTo(x - 6, y + h / 2 - 1); o.lineTo(x + 6, y + h / 2 - 1); o.lineTo(x, y + h / 2 + 8); o.fill();
    if (big) { o.font = 'bold 12px sans-serif'; o.fillStyle = v.d ? v.d.color : '#fff'; o.lineWidth = 3; o.strokeStyle = '#000'; o.strokeText(v.d.name, xx - w / 2 + 22, y - h / 2 - 2); o.fillText(v.d.name, xx - w / 2 + 22, y - h / 2 - 2); o.font = `bold ${fs}px sans-serif`; }
    o.fillStyle = '#2a1a10'; L.forEach((l, i) => o.fillText(l, xx, y - h / 2 + 5 + lh / 2 + i * lh)); o.globalAlpha = 1; }
}
function wrap(o, s, mw) { const out = []; let cur = ''; for (const ch of s) { if (o.measureText(cur + ch).width > mw && cur) { out.push(cur); cur = ''; } cur += ch; } if (cur) out.push(cur); return out; }
// 在場景裡演：[[誰（null＝旁白）, 一句話, 動作?]]。誰說話，鏡頭就靠過去，話冒在頭上；點一下下一句
let camT = null;
// iPhone 的 Safari：點空白處不會觸發 click，所以演出時蓋一層「可以點」的透明層
const tap = () => new Promise(r => { const el = $('tap'); el.classList.remove('hide'); let ok = false; const t0 = performance.now();
  const go = e => { if (ok || performance.now() - t0 < 220) return; ok = true; if (e.cancelable) e.preventDefault(); el.onpointerup = el.ontouchend = el.onclick = null; r(); };
  el.onpointerup = go; el.ontouchend = go; el.onclick = go; });
let actN = 0;
export async function act(lines) {
  ui.busy = true; const my = ++actN;
  for (const [id, s, an] of lines) {
    bubbles.length = 0; const v = id && (id === 'boss' ? [...vis.values()].find(x => x.foe === 'hunter') : vis.get(id));
    if (v && v.c.root.visible) { bubbles.push({ id, v, s, t: 1e9 }); camT = v; $('cap').classList.add('hide'); if (an) v.c.once(an, 1, 1.4); tone(rand(300, 420), 0.05, 'triangle', 0.02); }
    else { $('cap').textContent = id === 'boss' ? `獵人：「${s}」` : s; $('cap').classList.remove('hide'); if (!lines.some(l => l[0])) camT = null; }
    await tap();
  }
  bubbles.length = 0; camT = null; $('cap').classList.add('hide'); ui.busy = false; setTimeout(() => { if (actN === my) $('tap').classList.add('hide'); }, 400);
}
// 回到營火：倒下的人回來了（實驗五）
export const isUp = id => !!(st && st.alive[id]);
export function revive() { CUR = null; for (const id of ['gren', 'al', 'fia']) { st.alive[id] = 1; const v = vis.get(id); v.dead = false; v.left = false; v.c.lock = 0; v.c.root.visible = true; v.c.play('Idle'); } layoutParty(); hud(); }
export const _t = { get st() { return st; }, get bubbles() { return bubbles; }, get B() { return B; }, get prepN() { return prep; }, redraw: () => { layoutParty(); drawPrep(); }, start, makeBattle, step };
