// 第一章的戰鬥：戰前安排＋自動戰鬥（由草圖三、實驗四～六整理而來）。
// 樂趣放在「選擇」：誰站哪、帶什麼、撿哪些餘燼；開打之後自動進行，你有兩次插手的機會（葛倫擋下重擊、叫人退下）。
// 戰鬥規則和畫面分開：規則部分不碰 3D，方便一次模擬上千場來調難度。
import { $, S, T, U, rand, pick, clamp, CLIPS, Char, buildArena, addProp, setTheme, ents, ringFx, ball, burst, flash, floatT, smp, tone, setDrone, camUpdate, project, banner, wait, ui } from './engine.js?v=c1b';
import { PARTY } from './story.js?v=c1b';

// ---------- 規則 ----------
export const LOAD = {
  gren: { shield: ['盾牌', '受到的傷害 −40%'], axe: ['戰斧', '攻擊 +50%，同時砍前兩個敵人'], chain: ['鎖鏈', '開戰時把最後面的敵人拉到最前面'] },
  al: { wall: ['火牆', '每 4 秒燒所有敵人 2 點'], ward: ['護火', '每 5 秒給血最少的同伴 5 點護盾'], blast: ['爆炎', '開戰 3 秒後大爆炸：敵人全體 9 點，但最前排的自己人也受 4 點'] },
  fia: { pierce: ['穿透箭', '每一箭打穿整排敵人（每個 −1 點）'], band: ['繃帶', '有人血量掉到一半以下，幫他回 10 點（一次）'], smoke: ['煙霧彈', '開戰時丟出：敵人前 5 秒的攻擊有一半會打空'] },
};
export const RULE = { gren: '近戰：站前排、中排打前面；站最後面就回頭打追兵', al: '法術：站哪裡都能打，隨機打一個敵人', fia: '弓箭：專打最後面的敵人（有追兵時先打追兵）；站前排只剩一半傷害' };
export const BASE = { gren: { hp: 40, atk: 4, cd: 1.6 }, al: { hp: 14, atk: 3, cd: 2.0 }, fia: { hp: 16, atk: 3, cd: 1.3 } };
export const FOE = {
  minion: { n: '骷髏', hp: 30, atk: 3, cd: 1.6, d: '站前兩格時，打你們最前面的人 3 點', model: 'skel_minion', sc: 1 },
  archer: { n: '弓手', hp: 20, atk: 2, cd: 2.2, d: '打你們最後面的人 2 點', model: 'skel_rogue', sc: 1, w: 'w_crossbow' },
  rear: { n: '追兵', hp: 20, atk: 3, cd: 1.6, d: '從你們背後追上來：打你們最後面的人 3 點', model: 'skel_minion', sc: 1, rear: true },
  brute: { n: '重兵', hp: 85, atk: 7, cd: 6, wind: 1.6, d: '每 6 秒重擊你們前兩個人，各 7 點（會先蓄力）', model: 'skel_warrior', sc: 1.28, w: 'w_axe', sh: 'w_shield_large_a' },
  shield: { n: '骨盾兵', hp: 40, atk: 2, cd: 2, d: '站最前面時，躲在他後面的敵人，受到的弓箭和火只有一半', model: 'skel_warrior', sc: 1.1, sh: 'w_shield_large_a' },
  summoner: { n: '召喚者', hp: 26, atk: 2, cd: 2.4, d: '每 8 秒叫出一隻骷髏；平常打你們最後面的人 2 點', model: 'skel_mage', sc: 1, w: 'w_staff', an: { atk: 'Spellcast_Shoot' } },
  orc: { n: '蠻兵', hp: 70, atk: 6, cd: 2.6, d: '站前兩格時打你們最前面的人 6 點；血少於一半會發狂、打得更快', model: 'm_orc', sc: 0.33, clips: 'm_orc', an: { atk: 'Weapon', die: 'Death', spawn: null, idle: 'Idle', run: 'Run', hit: 'HitReact' } },
  shade: { n: '影子', hp: 22, atk: 4, cd: 2, d: '從暗處偷襲：不管站哪，專打你們血最少的人 4 點', model: 'm_bluedemon', sc: 0.27, clips: 'm_bluedemon', an: { atk: 'Punch', die: 'Death', spawn: null, idle: 'Idle', run: 'Run', hit: 'HitReact' } },
  hunter: { n: '燒了一半的獵人', hp: 300, atk: 9, cd: 7, wind: 1.6, boss: true, d: '重踏前兩個人各 9 點（會先蓄力，可以擋）；每 2 秒射最後面的人；每 10 秒火箭雨，燒你們後面兩個人；血少於一半時，叫出燒著的骷髏', model: 'h_barb', sc: 1.7, clips: 'hero', w: 'w_crossbow', tint: 0x7a5040, glow: [0xff4010, 0.45], an: { atk: '1H_Ranged_Shoot', die: 'Death_A', spawn: null, idle: 'Idle', run: 'Running_A', hit: 'Hit_A', slam: '2H_Melee_Attack_Chop' } },
};
// 實驗四（認識他們）用三戰的版本
export const FIGHTS_T = { 1: ['minion', 'minion', 'archer'], 2: ['minion', 'minion', 'archer', 'archer'], 3: ['minion', 'brute', 'archer', 'rear', 'rear'] };
// t: true＝實驗四；物件＝自訂（實驗五每層自己生）。mul＝越深越強；cur＝帶著上一場剩下的血
let SET = null, MUL = 1, CUR = null, BO = {}; export const useSet = (t, mul = 1, cur = null, bo = null) => { SET = t === true ? FIGHTS_T : t || null; MUL = mul; CUR = cur; BO = bo || {}; };
// 實驗六：餘燼（一趟之內的構築）。會改變人怎麼打，同一個撿兩次會升級（最多 3 級）
export const BOON = {
  taunt: { who: 'gren', tag: '守', n: '挑釁', d: l => `所有敵人改打葛倫（弓手、追兵也是）；葛倫受到的傷害 −${l * 10}%` },
  counter: { who: 'gren', tag: '守', n: '反擊', d: l => `葛倫被打時，回砍對方 ${l * 2} 點` },
  forge: { who: 'gren', tag: '火', n: '打鐵', d: l => `葛倫打「燃燒中」的敵人，多 ${l * 3} 點` },
  leap: { who: 'al', tag: '火', n: '跳躍的火', d: l => `阿爾的火會再跳到另外 ${l} 個敵人` },
  kindle: { who: 'al', tag: '火', n: '延燒', d: l => `阿爾打中的敵人會「燃燒」：3 秒內每秒 ${l} 點` },
  warm: { who: 'al', tag: '守', n: '圍著火', d: l => `每 6 秒，全隊回 ${l * 2} 點生命` },
  fire: { who: 'fia', tag: '火', n: '火箭', d: l => `菲雅的箭會讓敵人「燃燒」：3 秒內每秒 ${l} 點` },
  volley: { who: 'fia', tag: '快', n: '連射', d: l => `菲雅每 ${4 - l} 箭，就多射一箭` },
  scav: { who: 'fia', tag: '守', n: '拾荒', d: l => `每打倒一個敵人，血最少的同伴回 ${l * 3} 點` },
  boom: { who: 'all', tag: '火', n: '爆燃', d: l => `「燃燒中」的敵人倒下時爆開：其他敵人各受 ${l * 4} 點` },
  haste: { who: 'all', tag: '快', n: '心跳', d: l => `全隊攻擊速度 +${l * 15}%` },
};
const FL = n => (SET || FIGHTS)[n];
// 實驗五：一層一場，越深越多、越強
export const FLOORS = [null, ['minion', 'minion', 'archer'], ['minion', 'minion', 'archer', 'archer'], ['minion', 'minion', 'archer', 'rear'], ['minion', 'brute', 'archer', 'archer'], ['minion', 'brute', 'archer'], ['minion', 'brute', 'archer', 'rear']];
// 第 7 層以後：每層多一個敵人（前面最多 6、後面最多 2），而且更強
const EXTRA = ['archer', 'minion', 'rear', 'minion', 'archer', 'brute'];
export const floorOf = (d, k = 0.04) => { const foes = FLOORS[Math.min(d, 6)].slice();
  for (let i = 7; i <= d; i++) { const x = EXTRA[(i - 7) % EXTRA.length], fr = foes.filter(f => f !== 'rear').length;
    if (x === 'rear') { if (foes.length - fr < 2) foes.push(x); } else if (fr < 6) foes.splice(fr, 0, x); }
  return { foes, mul: 1 + k * (d - 1) + (d > 6 ? 0.06 * (d - 6) : 0) }; };
export const FIGHTS = { 1: ['minion', 'minion', 'archer', 'archer'], 2: ['minion', 'brute', 'minion', 'archer', 'archer'] };
export const REWARDS = [
  ['鐵匠的手藝', '葛倫生命 +10', s => { s.bonus.gren.hp += 10; }], ['火種', '阿爾攻擊 +2', s => { s.bonus.al.atk += 2; }], ['舊皮甲', '阿爾、菲雅生命 +5', s => { s.bonus.al.hp += 5; s.bonus.fia.hp += 5; }],
  ['新的弓弦', '菲雅攻擊速度 +30%', s => { s.bonus.fia.spd += 0.3; }], ['磨刀石', '葛倫攻擊 +2', s => { s.bonus.gren.atk += 2; }],
];

// 建一場戰鬥的狀態。order: 三個 id 由前到後；lo: 每人帶的東西
export function makeBattle(order, lo, n, bonus, alive = { gren: 1, al: 1, fia: 1 }) {
  const B = { t: 0, bo: BO, warmT: 6, shots: 0, party: [], foes: [], log: [], blockUsed: false, smoke: 0, blastT: -1, bandUsed: false, done: null, ev: [] };
  for (const id of order) { if (!alive[id]) continue; const b = BASE[id], bo = bonus[id]; const mh = b.hp + bo.hp; B.party.push({ id, team: 'p', hp: CUR && CUR[id] != null ? Math.max(1, Math.min(mh, CUR[id])) : mh, mhp: mh, atk: b.atk + bo.atk, cd: b.cd / (1 + bo.spd + (BO.haste || 0) * 0.15), t: rand(0.2, 0.8), lo: lo[id], sh: 0, dead: false }); }
  FL(n).forEach((k, src) => { const f = FOE[k]; const fh = Math.round(f.hp * MUL); B.foes.push({ id: k, src, rear: !!f.rear, team: 'e', hp: fh, mhp: fh, atk: Math.round(f.atk * (1 + (MUL - 1) * 0.6)), cd: f.cd, t: f.wind ? 3 : rand(0.5, 1.2), wind: 0, sumT: 5, shotT: 2, rainT: 6, dead: false }); });
  const L = id => B.party.find(p => p.id === id && !p.dead);
  const lastFront = B.foes.map(f => f.rear).lastIndexOf(false);
  if (L('gren') && L('gren').lo === 'chain' && lastFront > 0) { const [f] = B.foes.splice(lastFront, 1); B.foes.unshift(f); B.ev.push(['chain', f]); }
  if (L('fia') && L('fia').lo === 'smoke') B.smoke = 5;
  if (L('al') && L('al').lo === 'blast') B.blastT = 3;
  if (L('al') && L('al').lo === 'wall') L('al').wallT = 4;
  if (L('al') && L('al').lo === 'ward') L('al').wardT = 2;
  return B;
}
const live = a => a.filter(u => !u.dead);
function dmg(B, u, d, src) {
  if (u.dead || d <= 0) return;
  if (u.team === 'p' && u.lo === 'shield') d = Math.round(d * 0.6);
  if (u.id === 'gren' && B.bo.taunt) d = Math.max(1, Math.round(d * (1 - B.bo.taunt * 0.1)));
  if (u.team === 'e' && !u.rear && u.id !== 'shield' && src && (src.id === 'al' || src.id === 'fia')) { const fr = live(B.foes).filter(f => !f.rear); if (fr[0] && fr[0].id === 'shield' && fr[0] !== u) { d = Math.ceil(d / 2); if (Math.random() < 0.3) B.ev.push(['guard', fr[0]]); } }
  if (u.sh > 0) { const a = Math.min(u.sh, d); u.sh -= a; d -= a; B.ev.push(['shield', u, a]); }
  u.hp -= d; B.ev.push(['hit', u, d, src]);
  if (u.hp <= 0) { u.hp = 0; u.dead = true; B.ev.push(['die', u]);
    if (u.team === 'e') { if (B.bo.scav) { const w = live(B.party).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0]; if (w) { w.hp = Math.min(w.mhp, w.hp + B.bo.scav * 3); B.ev.push(['heal', w, B.bo.scav * 3, 'scav']); } }
      if (B.bo.boom && u.burn > 0) { B.ev.push(['boom', u]); for (const f of live(B.foes)) dmg(B, f, B.bo.boom * 4, null); } } }
  else if (u.id === 'gren' && B.bo.counter && src && src.team === 'e' && !src.dead) { B.ev.push(['counter', u, src]); dmg(B, src, B.bo.counter * 2, u); }
  // 繃帶：有人掉到一半以下
  const fia = B.party.find(p => p.id === 'fia' && !p.dead);
  if (u.team === 'p' && !u.dead && fia && fia.lo === 'band' && !B.bandUsed && u.hp < u.mhp / 2) { B.bandUsed = true; u.hp = Math.min(u.mhp, u.hp + 10); B.ev.push(['heal', u, 10]); }
}
const miss = B => B.smoke > 0 && Math.random() < 0.5;
const ignite = (f, dps) => { if (f.dead) return; f.burn = 3; f.bdps = Math.max(f.bdps || 0, dps); };
let SUMN = 0;
function summon(B, by, burning) { const fr = live(B.foes).filter(x => !x.rear); if (fr.length >= 6) return; const f = FOE.minion, hp = Math.round(f.hp * MUL * 0.7);
  const n = { id: 'minion', src: 100 + SUMN++, rear: false, team: 'e', hp, mhp: hp, atk: Math.round(f.atk * (1 + (MUL - 1) * 0.6)) + (burning ? 1 : 0), cd: f.cd, t: 1.2, wind: 0, dead: false, summoned: true, burnt: burning };
  B.foes.splice(B.foes.indexOf(fr[fr.length - 1]) + 1, 0, n); B.ev.push(['summon', by, n]); }
export function step(B, dt, wantBlock) {
  if (B.done) return; B.t += dt; B.smoke -= dt;
  if (B.retreatReq) { const u = B.party.find(p => p.id === B.retreatReq && !p.dead); if (u) { u.dead = true; u.left = true; B.retreatUsed = true; B.ev.push(['leave', u]); } B.retreatReq = null; }
  const P = live(B.party), F = live(B.foes);
  if (!F.length) { B.done = 'win'; return; } if (!B.party.find(p => p.id === 'gren' && !p.dead)) { B.done = 'lose'; return; }
  for (const f of [...F, ...P]) if (f.burn > 0) { const k0 = Math.ceil(f.burn); f.burn -= dt; if (Math.ceil(f.burn) < k0) { B.ev.push(['burnT', f]); dmg(B, f, f.bdps, null); } if (f.burn <= 0) f.bdps = 0; }
  if (B.bo.warm && (B.warmT -= dt) <= 0) { B.warmT = 6; B.ev.push(['warm']); for (const p of live(B.party)) p.hp = Math.min(p.mhp, p.hp + B.bo.warm * 2); }
  if (B.blastT > 0 && (B.blastT -= dt) <= 0) { B.ev.push(['blast']); for (const f of F) dmg(B, f, 9, 'al'); if (P[0]) dmg(B, P[0], 4, 'al'); }
  for (const u of P) {
    if (u.dead) continue; const pos = live(B.party).indexOf(u);
    if (u.wallT !== undefined && (u.wallT -= dt) <= 0) { u.wallT = 4; B.ev.push(['wall']); for (const f of live(B.foes)) dmg(B, f, 2, u); }
    if (u.wardT !== undefined && (u.wardT -= dt) <= 0) { u.wardT = 5; const w = live(B.party).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0]; if (w) { w.sh = 5; B.ev.push(['ward', w]); } }
    if ((u.t -= dt) > 0) continue; u.t = u.cd; const fs = live(B.foes); if (!fs.length) break; const front = fs.filter(f => !f.rear), rear = fs.filter(f => f.rear);
    if (u.id === 'gren') { const last = pos === live(B.party).length - 1 && pos > 0, tl = pos <= 1 && front.length ? front : last && rear.length ? rear : !front.length ? rear : null; if (!tl) { u.t = 0.5; continue; } const n = u.lo === 'axe' ? 2 : 1, a = u.lo === 'axe' ? Math.round(u.atk * 1.5) : u.atk; B.ev.push(['atk', u, tl[0]]); for (const f of tl.slice(0, n)) dmg(B, f, a + (B.bo.forge && f.burn > 0 ? B.bo.forge * 3 : 0), u); }
    else if (u.id === 'al') { const tg = pick(fs); B.ev.push(['atk', u, tg]); const hit = [tg, ...fs.filter(f => f !== tg).sort(() => Math.random() - 0.5).slice(0, B.bo.leap || 0)];
      hit.forEach((f, i) => { if (i) B.ev.push(['leap', tg, f]); if (B.bo.kindle) ignite(f, B.bo.kindle); dmg(B, f, i ? Math.max(1, u.atk - 1) : u.atk, u); }); }
    else { const a = pos === 0 ? Math.ceil(u.atk / 2) : u.atk, tg = rear.length ? rear[0] : front[front.length - 1]; B.ev.push(['atk', u, tg]);
      const n = B.bo.volley && ++B.shots % (4 - B.bo.volley) === 0 ? 2 : 1; if (n === 2) B.ev.push(['volley', u]);
      for (let k = 0; k < n; k++) { const ts = u.lo === 'pierce' ? live(B.foes) : [tg].filter(f => !f.dead); for (const f of ts) { if (B.bo.fire) ignite(f, B.bo.fire); dmg(B, f, u.lo === 'pierce' ? Math.max(1, a - 1) : a, u); } } }
  }
  for (const f of live(B.foes)) {
    const pos = live(B.foes).filter(g => g.rear === f.rear).indexOf(f), ps = live(B.party); if (!ps.length) break;
    if (f.id === 'hunter') {
      if (!f.phase && f.hp < f.mhp * 0.7) { f.phase = 1; B.ev.push(['pause', f]); }
      if (f.phase === 1 && f.hp < f.mhp * 0.5) { f.phase = 2; B.ev.push(['phase', f]); summon(B, f, true); summon(B, f, true); }
      if ((f.shotT -= dt) <= 0 && !(f.wind > 0)) { f.shotT = 2; const tg = ps[ps.length - 1]; B.ev.push(['atk', f, tg]); if (miss(B)) B.ev.push(['miss', f]); else dmg(B, tg, 3, f); }
      if ((f.rainT -= dt) <= 0) { f.rainT = 10; B.ev.push(['rain', f]); for (const p of live(B.party).slice(-2)) { p.burn = 3; p.bdps = Math.max(p.bdps || 0, 3); } }
    }
    if (f.id === 'summoner' && (f.sumT -= dt) <= 0) { f.sumT = 8; summon(B, f); }
    if (f.id === 'orc' && !f.mad && f.hp < f.mhp / 2) { f.mad = true; f.cd = 1.6; B.ev.push(['mad', f]); }
    if (FOE[f.id].wind) {
      if (f.wind > 0) { f.wind -= dt; if (f.wind <= 0) { B.ev.push(['slam', f]); const g = ps.find(p => p.id === 'gren');
          if (B.blockReq && g) { B.blockReq = false; B.ev.push(['block', g]); dmg(B, g, f.atk, f); } else if (!miss(B)) for (const p of ps.slice(0, 2)) dmg(B, p, f.atk, f); else B.ev.push(['miss', f]); f.t = f.cd; } continue; }
      if (pos > 1) continue; if ((f.t -= dt) <= 0) { f.wind = FOE[f.id].wind; B.ev.push(['wind', f]); if (wantBlock && wantBlock(B, f)) B.blockReq = true; } continue;
    }
    if ((f.t -= dt) > 0) continue; f.t = f.cd;
    const tgG = B.bo.taunt && ps.find(p => p.id === 'gren');
    if (f.id === 'shade') { const tg = tgG || ps.slice().sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0]; B.ev.push(['atk', f, tg]); if (miss(B)) B.ev.push(['miss', f]); else dmg(B, tg, f.atk, f); continue; }
    if (f.id === 'minion' || f.id === 'shield' || f.id === 'orc' || f.rear) { if (pos > 1) { f.t = 0.4; continue; } const tg = tgG || (f.rear ? ps[ps.length - 1] : ps[0]); B.ev.push(['atk', f, tg]); if (miss(B)) B.ev.push(['miss', f]); else dmg(B, tg, f.atk, f); }
    else { const tg = tgG || ps[ps.length - 1]; B.ev.push(['atk', f, tg]); if (miss(B)) B.ev.push(['miss', f]); else dmg(B, tg, f.atk, f); }
  }
}

// ---------- 畫面 ----------
let st = null, B = null, vis = new Map(), corpses = [], speed = 1, fightDone = null, ctx = null, prep = null, downQ = [];
// 直的一條路：葛倫他們在下面，敵人在上面（手機直拿剛好）。x 是「路上的位置」，畫面座標用 WY 換算
const PX = { p: [5.7, 4.5, 3.3], e: [7.3, 8.3, 9.3, 10.3, 11.3, 12.2], r: [2.1, 1.2] }, LX = 5.5 * T, WY = a => 15.8 * T - a;
export function setup() {
  ctx = null; camp = false; bubbles.length = 0;
  zone = null; setZone('ash');
  st = { order: ['gren', 'fia', 'al'], lo: { gren: 'shield', al: 'wall', fia: 'pierce' }, bonus: { gren: { hp: 0, atk: 0, spd: 0 }, al: { hp: 0, atk: 0, spd: 0 }, fia: { hp: 0, atk: 0, spd: 0 } }, alive: { gren: 1, al: 1, fia: 1 } };
  for (const d of PARTY()) { const c = new Char(d.model, CLIPS.hero); if (d.w) c.hold('handslotr', d.w); c.play('Idle'); vis.set(d.id, { c, x: 0, tx: 0, wx: LX, wy: 0, d }); }
  layoutParty(); $('party').classList.remove('hide'); hud();
}
export function teardown() { for (const v of vis.values()) v.c.dispose(); vis.clear(); for (const c of corpses) c.dispose(); corpses = []; for (const id of ['prep', 'autoBar', 'party']) $(id).classList.add('hide'); B = null; }
export const focus = () => ({ x: LX, y: WY(7 * T) });
function layoutParty() { const al = st.order.filter(id => st.alive[id]); al.forEach((id, i) => { const v = vis.get(id); v.tx = PX.p[i] * T; if (!v.x) v.x = v.tx; }); }
function hud() {
  const list = B ? B.party : st.order.filter(id => st.alive[id]).map(id => { const m = BASE[id].hp + st.bonus[id].hp; return { id, hp: CUR && CUR[id] != null ? Math.min(m, CUR[id]) : m, mhp: m }; });
  $('party').innerHTML = ['gren', 'al', 'fia'].map(id => { const d = vis.get(id).d, u = list.find(x => x.id === id), dead = !st.alive[id] || (u && u.dead && !u.left);
    return `<div class="pm ${dead ? 'dead' : ''}"><b style="color:${d.color}">${d.name}</b><div class="bar"><i style="width:${u ? clamp(u.hp / u.mhp * 100, 0, 100) : 0}%"></i></div>${u && u.sh > 0 ? '🛡️' : ''}</div>`; }).join('');
}

export function fight(n, c) {
  ctx = c; useSet(c.set || c.tale, c.mul || 1, c.cur || null, c.boons); setCamp(false); $('cap').classList.add('hide');
  if (c.hp) for (const id in c.hp) st.bonus[id].hp = c.hp[id];
  return new Promise(async res => { fightDone = res; if (n === 2 && !c.tale) await reward(); showPrep(n); });
}
function reward() { return new Promise(res => {
  const opts = REWARDS.slice().sort(() => Math.random() - 0.5).slice(0, 3); let sel = -1;
  const box = $('prep'); box.classList.remove('hide');
  const draw = () => { box.innerHTML = `<h3>撿到的東西</h3><div class="sub">選一個帶著走。</div>${opts.map((r, i) => `<button class="rew ${i === sel ? 'on' : ''}" data-r="${i}"><b>${r[0]}</b>　${r[1]}</button>`).join('')}<button class="btn main" id="prepGo" ${sel < 0 ? 'disabled' : ''}>拿這個</button>`;
    for (const b of box.querySelectorAll('[data-r]')) b.onclick = () => { sel = +b.dataset.r; smp('card', 0.3); draw(); };
    $('prepGo').onclick = () => { opts[sel][2](st); smp('chest', 0.4); box.classList.add('hide'); res(); }; };
  draw();
}); }
// 敵人的 3D 模型（骷髏、怪物、首領用不同的動作組）
const AN = k => Object.assign({ atk: k === 'archer' ? 'Spellcast_Shoot' : '1H_Melee_Attack_Chop', die: 'Death_C_Skeletons', spawn: 'Spawn_Ground_Skeletons', idle: 'Idle', run: 'Running_A', hit: null }, FOE[k].an || {});
function foeChar(k) { const f = FOE[k], c = new Char(f.model, f.clips ? CLIPS[f.clips] : CLIPS.skel, f.tint); c.root.scale.setScalar(f.sc);
  if (f.w) c.hold('handslotr', f.w); if (f.sh) c.hold('handslotl', f.sh); if (f.glow) c.emissive(...f.glow); const sp = AN(k).spawn; if (sp) c.once(sp, 1.6); else c.play(AN(k).idle); return c; }
// 區域：換地板、擺設、光的顏色（打完一區才換）
const PROPS = {
  ash: [['pillar', 2.2, 4], ['pillar', 8.8, 4], ['pillar', 2.2, 9], ['pillar', 8.8, 9], ['barrel_large', 1.7, 14.3], ['rubble_half', 9.2, 12.5]],
  lib: [['shelf_small_candles', 1.6, 3.2], ['shelf_small_candles', 9.4, 3.2], ['shelf_small_candles', 1.6, 7.5], ['shelf_small_candles', 9.4, 7.5], ['table_medium', 9, 12.6], ['stool', 8.2, 13.4], ['candle_triple', 1.8, 13.6], ['column', 2.2, 10.5], ['column', 8.8, 10.5]],
  forge: [['column', 2.2, 4], ['column', 8.8, 4], ['barrel_small_stack', 1.8, 8], ['crates_stacked', 9.2, 8.5], ['keg', 1.7, 12.8], ['barrel_large', 9.3, 13.6], ['column', 2.2, 10.5], ['column', 8.8, 10.5]],
};
let zone = null;
export function setZone(k) { if (zone === k) return; zone = k; setTheme(k); buildArena(9, 14);
  for (const [m, x, y] of PROPS[k] || PROPS.ash) addProp(m, x * T, y * T, 1, (m.startsWith('shelf') ? (x < 5 ? Math.PI / 2 : -Math.PI / 2) : 0));
  for (const [key, v] of [...vis]) { if (key.startsWith('e')) { v.c.dispose(); vis.delete(key); } else ents.add(v.c.root); } }
// 一般的卡片選擇（門、事件）：cards = [{ t: 標題, d: 說明, ic: 圖示, col }]，回傳第幾個
export function pickCards(title, sub, cards, go = '就這個') { return new Promise(res => {
  let sel = cards.length === 1 ? 0 : -1; const box = $('prep'); box.classList.remove('hide'); $('party').classList.add('hide');
  const draw = () => { box.innerHTML = `<h3>${title}</h3><div class="sub">${sub}</div>${cards.map((c, i) => `<button class="rew ${i === sel ? 'on' : ''}" data-r="${i}"><b style="color:${c.col || '#ffcf6b'}">${c.ic ? c.ic + ' ' : ''}${c.t}</b><br>${c.d}</button>`).join('')}
    <button class="btn main" id="prepGo" ${sel < 0 ? 'disabled' : ''}>${go}</button>`;
    for (const b of box.querySelectorAll('[data-r]')) b.onclick = () => { sel = +b.dataset.r; smp('card', 0.3); draw(); };
    $('prepGo').onclick = () => { smp('gate', 0.3); box.classList.add('hide'); $('party').classList.remove('hide'); res(sel); }; };
  draw();
}); }
// 撿一點餘燼：三選一（實驗六）
export function pickBoon(opts, have, title, sub) { return new Promise(res => {
  let sel = -1; const box = $('prep'); box.classList.remove('hide'); $('party').classList.add('hide');
  const who = { gren: '葛倫', al: '阿爾', fia: '菲雅', all: '全隊' }, col = { gren: '#ffcf6b', al: '#ff9a5a', fia: '#9fe08a', all: '#e8d8c0' };
  const draw = () => { box.innerHTML = `<h3>${title}</h3><div class="sub">${sub}</div>${opts.map(([k, nm], i) => { const b = BOON[k], l = (have[k] || 0) + 1;
      return `<button class="rew ${i === sel ? 'on' : ''}" data-r="${i}"><b style="color:${col[b.who]}">${who[b.who]}・${b.n}${l > 1 ? ` Lv${l}` : ''}</b> <small style="color:#a98">［${b.tag}］</small><br>${b.d(l)}<br><small style="color:#877">……${nm}</small></button>`; }).join('')}
    <button class="btn main" id="prepGo" ${sel < 0 ? 'disabled' : ''}>撿起來</button>`;
    for (const b of box.querySelectorAll('[data-r]')) b.onclick = () => { sel = +b.dataset.r; smp('card', 0.3); draw(); };
    $('prepGo').onclick = () => { smp('chest', 0.4); box.classList.add('hide'); $('party').classList.remove('hide'); res(opts[sel][0]); }; };
  draw();
}); }
function showPrep(n) {
  prep = n; for (const id of ['gren', 'al', 'fia']) if (!st.alive[id]) vis.get(id).c.root.visible = false;
  const box = $('prep'); box.classList.remove('hide'); $('autoBar').classList.add('hide');
  // 敵人先站出來，讓你看到要打什麼
  for (const e of vis.keys()) if (e.startsWith('e')) { vis.get(e).c.dispose(); vis.delete(e); }
  let fi = 0, ri = 0; FL(n).forEach((k, i) => { const f = FOE[k], c = foeChar(k), px = (f.rear ? PX.r[ri++] : PX.e[fi++]) * T; vis.set('e' + i, { c, x: px, tx: px, wx: LX, wy: WY(px), foe: k, rear: !!f.rear, an: AN(k), glow: f.glow }); });
  drawPrep();
}
// 排陣預告：用目前的站位和裝備偷偷打 30 場，看每個人倒下的機率
let fc = null;
const FC_LV = [[0.08, '安全', '#7ad87a'], [0.3, '會受傷', '#e8d070'], [0.6, '危險', '#ff9a50'], [2, '很可能倒下', '#ff5040']];
function forecast() {
  const N = 30, fall = { gren: 0, al: 0, fia: 0 }, hpL = { gren: 0, al: 0, fia: 0 };
  for (let k = 0; k < N; k++) { const b = makeBattle(st.order, st.lo, prep, st.bonus, st.alive); let bl = false;
    for (let i = 0; i < 3000 && !b.done; i++) { step(b, 1 / 20, () => { if (bl) return false; bl = true; return true; }); b.ev.length = 0; }
    for (const u of b.party) { if (u.dead || b.done !== 'win') fall[u.id] += u.dead || u.id === 'gren' ? 1 : 0; hpL[u.id] += u.hp / u.mhp; } }
  const out = {}; for (const id of ['gren', 'al', 'fia']) { if (!st.alive[id]) continue; const r = fall[id] / N, h = hpL[id] / N;
    const lv = r < 0.08 && h < 0.5 ? FC_LV[1] : FC_LV.find(l => r < l[0]); out[id] = { r, lv }; }
  return out;
}
// 開打時敵人的順序（鎖鏈會把最後一個拉到最前面）
function foeOrder() { const ks = [...vis.keys()].filter(k => k.startsWith('e')).map(k => vis.get(k)), fr = ks.filter(v => !v.rear), re = ks.filter(v => v.rear); if (st.lo.gren === 'chain' && st.alive.gren && fr.length > 1) fr.unshift(fr.pop()); return [...fr.map((v, i) => [v, i]), ...re.map((v, i) => [v, i])]; }
const lockOf = (id, k) => ctx && ctx.locked && ctx.locked[id] && ctx.locked[id][k];
function drawPrep() {
  for (const id in st.lo) if (lockOf(id, st.lo[id])) st.lo[id] = Object.keys(LOAD[id]).find(k => !lockOf(id, k));
  const box = $('prep'), n = prep, ids = st.order.filter(id => st.alive[id]), lab = ['前排', '中排', '後排'];
  fc = forecast();
  const foes = [...new Set(FL(n))].map(k => `<span class="foe">${FOE[k].n}×${FL(n).filter(x => x === k).length}：${FOE[k].d}</span>`).join('');
  box.innerHTML = `<h3>${(ctx && ctx.title) || `第 ${n} 戰`}・開打前</h3><div class="sub">決定誰站哪、帶什麼。開打之後就自動進行${FL(n).some(k => FOE[k].wind) ? '；蓄力重擊時，你可以叫葛倫衝去擋一次' : ''}${ctx && ctx.tale ? '；同伴快撐不住時，可以叫他退下（一次）' : ''}${CUR ? '。血不會自動補滿' : ''}。</div><div>${foes}</div>${Object.keys(BO).length ? `<div class="sub" style="color:#ffb060">這一趟的餘燼：${Object.entries(BO).map(([k, l]) => BOON[k].n + (l > 1 ? ' Lv' + l : '')).join('、')}</div>` : ''}
    <div id="slots">${ids.map((id, i) => { const d = vis.get(id).d; return `<div class="slot"><div class="pos"><button data-mv="${id}" data-d="-1" ${i === 0 ? 'disabled style="opacity:.3"' : ''}>◀</button>${lab[i]}<button data-mv="${id}" data-d="1" ${i === ids.length - 1 ? 'disabled style="opacity:.3"' : ''}>▶</button></div>
      <b style="color:${d.color}">${d.name}</b><div class="fc" style="color:${fc[id].lv[2]}">預估：${fc[id].lv[1]}</div><div class="rule">${RULE[id]}</div>${Object.entries(LOAD[id]).map(([k, [nm, ds]]) => lockOf(id, k) ? `<button class="lo locked" disabled>🔒 ？？？<small>${lockOf(id, k)}</small></button>` : `<button class="lo ${st.lo[id] === k ? 'on' : ''}" data-lo="${id}:${k}">${nm}<small>${ds}</small></button>`).join('')}</div>`; }).join('')}</div>
    <div class="sub" style="margin-top:8px">◀ ▶ 換位置。紅線＝那個敵人會打誰；預估是照現在的安排算的，改了會立刻更新。</div><button class="btn main" id="prepGo">開戰</button>`;
  for (const b of box.querySelectorAll('[data-mv]')) b.onclick = () => { const id = b.dataset.mv, ids2 = st.order.filter(x => st.alive[x]), i = ids2.indexOf(id), j = i + +b.dataset.d; if (j < 0 || j >= ids2.length) return; [ids2[i], ids2[j]] = [ids2[j], ids2[i]]; st.order = [...ids2, ...st.order.filter(x => !st.alive[x])]; smp('step', 0.3); layoutParty(); drawPrep(); };
  for (const b of box.querySelectorAll('[data-lo]')) b.onclick = () => { const [id, k] = b.dataset.lo.split(':'); st.lo[id] = k; smp('card', 0.25); drawPrep(); };
  $('prepGo').onclick = () => start();
}
function start() {
  $('prep').classList.add('hide'); $('autoBar').classList.remove('hide'); $('btnBlock').disabled = true; $('btnBlock').classList.remove('ready');
  B = makeBattle(st.order, st.lo, prep, st.bonus, st.alive); downQ = [];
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
function playEvents() {
  for (const e of B.ev) { const [k, u, a] = e, v = u && u.v;
    if (k === 'atk' && v) { if (u.team === 'p' && a && a.rear) v.back = 0.9; v.c.once(u.team === 'p' ? (u.id === 'gren' ? '1H_Melee_Attack_Chop' : 'Spellcast_Shoot') : v.an.atk, 1.5, 0.35); v.lunge = 0.18; smp('swing', 0.25, u.team === 'p' ? 1.1 : 0.9);
      if ((u.id === 'al' || u.id === 'fia' || u.id === 'archer' || u.id === 'summoner' || u.id === 'hunter')) { const tgt = a; if (tgt && tgt.v) shot(v, tgt.v, u.id === 'al' ? 0xff7a20 : u.team === 'p' ? 0xffe0a0 : 0xff5030); } }
    if (k === 'hit' && v) { floatT(v.wx + rand(-6, 6), v.wy, '-' + a, u.team === 'p' ? '#ff6050' : '#fff', u.team === 'p' ? 17 : 14); burst(v.wx, v.wy, u.team === 'p' ? '#ff6050' : '#ffd0a0', 6, 100, 0.35); v.c.emissive(u.team === 'p' ? 0xff2010 : 0xffffff, 0.8); v.flash = 0.1; smp(u.team === 'p' ? 'hurt' : 'hit', 0.35);
      if (u.team === 'p') { S.shake = Math.max(S.shake, 4); if (u.hp > 0 && u.hp <= u.mhp * 0.35 && !u.warned) { u.warned = true; if (u.id !== 'gren') { if (ctx && ctx.barks) { barkCd = 0; bark(u.id, 'low'); const o2 = B.party.find(p => p.id !== u.id && p.id !== 'gren' && !p.dead); if (o2) setTimeout(() => { barkCd = 0; bark(o2.id, 'allyLow', u.id); }, 1200); } else floatT(v.wx, v.wy, u.id === 'al' ? '葛倫叔……！' : '我撐不住了！', '#ffd0a0', 14); } } } hud(); }
    if (k === 'die' && v) { if (u.team === 'e') { if (Math.random() < 0.35) { const ps = B.party.filter(p => p.id !== 'gren' && !p.dead); if (ps.length) bark(pick(ps).id, 'kill'); } smp('bones', 0.5); burst(v.wx, v.wy, '#ffb060', 14, 150, 0.6); v.c.once(v.an.die, 1.4, 99); v.dead = true; }
      else { v.c.once('Death_A', 0.7, 99); v.dead = true; tone(196, 1.6, 'sine', 0.1, -40); hud(); if (u.id !== 'gren') downQ.push({ t: 0.9, id: u.id }); else downQ.length = 0; } relayout(); }
    if (k === 'heal' && v) { if (e[3] !== 'scav') bark('fia', 'heal', u.id); floatT(v.wx, v.wy, (e[3] === 'scav' ? '拾荒 +' : '繃帶 +') + a, '#7aff8a', 15); smp('chest', 0.3, 1.3); hud(); }
    if (k === 'ward' && v) { floatT(v.wx, v.wy, '護火', '#ffb060', 13); bark('al', 'ward', u.id); ringFx(v.wx, v.wy, 40, 0xffb060, 0.4); hud(); }
    if (k === 'shield' && v) floatT(v.wx, v.wy, '擋 ' + a, '#ffcf6b', 12);
    if (k === 'wall') { for (const f of live(B.foes)) if (f.v) burst(f.v.wx, f.v.wy, '#ff7a20', 6, 60, 0.5, 0.3, 4); smp('boom', 0.2, 1.5); }
    if (k === 'blast') { const al = B.party.find(p => p.id === 'al'); if (al && al.v) al.v.c.once('Spellcast_Raise', 1.2, 0.5); ringFx(LX, WY(9.3 * T), 130, 0xff6a20, 0.5); flash(LX, WY(9.3 * T), 0xff6a20, 0.4, 160); S.shake = 10; smp('boom', 0.6); banner('爆炎！', ''); }
    if (k === 'wind' && v) { floatT(v.wx, v.wy, '蓄力……', '#ff6040', 15); const wd = FOE[u.id].wind; v.c.once('2H_Melee_Attack_Chop', 0.5, wd); tone(90, wd, 'sawtooth', 0.04, 40); v.windFx = ringFx(LX, WY(PX.p[0] * T - 0.5 * T), 70, 0xff3020, wd); }
    if (k === 'slam' && v) { S.shake = 10; smp('boom', 0.5, 0.8); burst(LX, WY(PX.p[0] * T), '#c8a080', 16, 160, 0.6, 0.4, 3); }
    if (k === 'block' && v) { const ob = B.party.filter(p => p.id !== 'gren' && !p.dead); if (ob.length) { barkCd = 0; setTimeout(() => bark(pick(ob).id, 'block'), 500); } floatT(v.wx, v.wy, '擋下了！', '#ffcf6b', 17); ringFx(v.wx, v.wy, 60, 0xffcf6b, 0.4); }
    if (k === 'leave' && v) { v.left = true; v.tx = 1.9 * T; floatT(v.wx, v.wy, '退下', '#ccc', 14); barkCd = 0; bark(u.id, 'leave'); hud(); relayout(); }
    if (k === 'miss' && v) floatT(v.wx, v.wy, '打空', '#aaa', 13);
    if (k === 'summon' && a) { const c = foeChar('minion'); if (a.burnt) c.emissive(0xff4010, 0.5); const px = 13 * T; a.v = { c, x: px, tx: px, wx: LX, wy: WY(px), foe: 'minion', an: AN('minion'), glow: a.burnt ? [0xff4010, 0.5] : null }; vis.set('e' + a.src, a.v); relayout();
      if (v) { v.c.once(u.id === 'summoner' ? 'Spellcast_Summon' : v.an.atk, 1, 0.6); floatT(v.wx, v.wy, '召喚', '#c8a0ff', 13); } smp('bones', 0.4, 0.8); }
    if (k === 'rain' && v) { for (const p of live(B.party).slice(-2)) if (p.v) { burst(p.v.wx, p.v.wy, '#ff6a20', 14, 90, 0.7, 3, -2); floatT(p.v.wx, p.v.wy, '著火了', '#ff8a40', 14); } smp('boom', 0.4, 1.4); banner('火箭雨', ''); }
    if (k === 'phase' && v) { S.shake = 12; flash(v.wx, v.wy, 0xff5020, 0.6, 200); smp('boom', 0.7, 0.6); banner('他身上的火，燒得更旺了', ''); }
    if (k === 'pause' && v && ctx && ctx.onPause) ctx.onPause();
    if (k === 'mad' && v) { floatT(v.wx, v.wy, '發狂！', '#ff4030', 16); v.c.emissive(0xff2010, 0.4); v.glow = [0xff2010, 0.4]; }
    if (k === 'guard' && v) floatT(v.wx, v.wy, '盾', '#c8c8d0', 12);
    if (k === 'burnT' && v) burst(v.wx, v.wy, pick(['#ff7a20', '#ffb040']), 5, 50, 0.5, 0.6, 4);
    if (k === 'boom' && v) { ringFx(v.wx, v.wy, 70, 0xff6a20, 0.35); smp('boom', 0.3, 1.3); floatT(v.wx, v.wy, '爆燃！', '#ff8a30', 15); }
    if (k === 'leap' && u && u.v && a && a.v) shot(u.v, a.v, 0xff9a40);
    if (k === 'counter' && v) floatT(v.wx, v.wy, '反擊！', '#ffcf6b', 13);
    if (k === 'volley' && v) floatT(v.wx, v.wy, '連射', '#9fe08a', 12);
    if (k === 'warm') { for (const p of live(B.party)) if (p.v) burst(p.v.wx, p.v.wy, '#ffcf6b', 4, 40, 0.6, 1, 4); hud(); }
  }
  B.ev.length = 0;
}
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
    v.c.place(v.wx, v.wy, v.camp ? v.camp[2] : (k.startsWith('e') && !v.rear) || v.back > 0 ? Math.PI / 2 : -Math.PI / 2); v.c.lock -= dt; if (!v.dead && v.c.lock <= 0) v.c.play(Math.abs(v.tx - v.x) > 3 ? (v.an ? v.an.run : 'Running_A') : (v.an ? v.an.idle : 'Idle')); if (v.flash > 0) { v.flash -= dt; if (v.flash <= 0) { if (v.glow) v.c.emissive(...v.glow); else v.c.emissive(0, 0); } } v.c.mixer.update(dt); }
  for (const f of flying) { f.t += dt * 4; f.m.position.set(f.x * U, 1.4 + Math.sin(f.t * Math.PI) * 0.6, (f.y0 + (f.y1 - f.y0) * f.t) * U); if (f.t >= 1) { f.m.visible = false; f.done = true; } }
  for (let i = flying.length - 1; i >= 0; i--) if (flying[i].done) flying.splice(i, 1);
  const portrait = S.W < S.H, sheet = !$('prep').classList.contains('hide'); if (camT) camUpdate(dt, camT.wx, camT.wy + 8, 0, 26, 13, 0); else camUpdate(dt, LX, WY((vis.get('e4') && vis.get('e4').rear ? 6.3 : 6.9) * T) + (sheet ? SHEET_OFF : camp ? 25 : 0), 0, camp ? 44 : PITCH, camp ? 27 : DIST, camp ? 0 : portrait ? 9 : 0);
  $('party').classList.toggle('hide', sheet);
}
export function draw(o) {
  drawBubbles(o);
  const L = B ? [...B.party, ...B.foes].filter(u => !u.dead && u.v) : [];
  for (const u of L) { const [x, y, ok] = project(u.v.wx, u.id === 'brute' ? 3.9 : u.id === 'hunter' ? 4.8 : 3.2, u.v.wy); if (!ok) continue; const w = 34;
    o.fillStyle = '#000a'; o.fillRect(x - w / 2, y, w, 5); o.fillStyle = u.team === 'p' ? (u.hp < u.mhp * 0.35 ? '#ff4030' : '#60d060') : '#e04030'; o.fillRect(x - w / 2, y, w * clamp(u.hp / u.mhp, 0, 1), 5);
    if (u.sh > 0) { o.fillStyle = '#ffcf6b'; o.fillRect(x - w / 2, y - 3, w * clamp(u.sh / 5, 0, 1), 2); }
    if (u.team === 'p') { o.font = 'bold 12px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; const d = vis.get(u.id).d; o.strokeText(d.name, x, y - 10); o.fillStyle = d.color; o.fillText(d.name, x, y - 10); }
    if (FOE[u.id] && FOE[u.id].wind && u.wind > 0) { o.font = 'bold 16px sans-serif'; o.fillStyle = '#ff5030'; o.fillText('⚠ 重擊 ' + u.wind.toFixed(1), x, y - 16); } }
  const boss = B && B.foes.find(f => FOE[f.id].boss && !f.dead);
  if (boss) { const w = Math.min(S.W - 40, 320), x = (S.W - w) / 2, y = 64; o.fillStyle = '#000b'; o.fillRect(x - 2, y - 2, w + 4, 12); o.fillStyle = '#ff6a20'; o.fillRect(x, y, w * clamp(boss.hp / boss.mhp, 0, 1), 8);
    o.font = 'bold 13px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; o.strokeText(FOE[boss.id].n, S.W / 2, y - 10); o.fillStyle = '#ffd0a0'; o.fillText(FOE[boss.id].n, S.W / 2, y - 10); }
  if (!B && prep && fc) {
    const P = st.order.filter(id => st.alive[id]).map(id => vis.get(id)), F = foeOrder(), pt = (v, h) => project(v.wx, h, v.wy);
    o.lineWidth = 2; F.forEach(([v, i]) => { const k = v.foe, near = i <= 1, tg = k === 'archer' || k === 'rear' || k === 'summoner' ? [P[P.length - 1]] : k === 'brute' ? P.slice(0, 2) : k === 'hunter' ? [...P.slice(0, 2), P[P.length - 1]] : k === 'shade' ? [P.slice().sort((a, b) => (BASE[a.d.id].hp) - (BASE[b.d.id].hp))[0]] : [P[0]];
      for (const t of tg) { if (!t) continue; const [x1, y1] = pt(v, 1.2), [x2, y2] = pt(t, 1.2), live = k === 'archer' || k === 'summoner' || k === 'shade' || k === 'hunter' || near;
        o.strokeStyle = live ? (k === 'brute' ? '#ff3020' : '#ff6050') : '#ff605055'; o.lineWidth = k === 'brute' ? 3 : 2; o.setLineDash(live ? [] : [4, 5]);
        const off = (i % 2 ? 1 : -1) * 6; o.beginPath(); o.moveTo(x1, y1); o.quadraticCurveTo((x1 + x2) / 2 + off * 4, (y1 + y2) / 2, x2, y2); o.stroke();
        o.setLineDash([]); o.fillStyle = o.strokeStyle; o.beginPath(); o.arc(x2, y2, 3.5, 0, 7); o.fill(); } });
    for (const v of P) { const id = v.d.id, f = fc[id]; if (!f) continue; const [x, y, ok] = pt(v, 3.3); if (!ok) continue;
      o.font = 'bold 12px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; const t = v.d.name + '・' + f.lv[1]; o.strokeText(t, x, y); o.fillStyle = f.lv[2]; o.fillText(t, x, y);
      if (id === 'gren' && P.indexOf(v) > 1) { o.strokeText('（碰不到敵人）', x, y + 15); o.fillStyle = '#ccc'; o.fillText('（碰不到敵人）', x, y + 15); } }
  }
  if (!B && prep) for (const [k, v] of vis) if (k.startsWith('e')) { const [x, y, ok] = project(v.wx, 3.4, v.wy); if (ok) { o.font = 'bold 12px sans-serif'; o.fillStyle = '#f0b0a0'; o.strokeStyle = '#000'; o.lineWidth = 3; o.strokeText(FOE[v.foe].n, x, y); o.fillText(FOE[v.foe].n, x, y); } }
}
function drawBubbles(o) {
  for (const b of bubbles) { const v = vis.get(b.id); if (!v || (v.dead && b.t < 100) || !v.c.root.visible) continue; const [x, y0, ok] = project(v.wx, 4.4, v.wy); if (!ok) continue;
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
    bubbles.length = 0; const v = id && vis.get(id);
    if (v && v.c.root.visible) { bubbles.push({ id, s, t: 1e9 }); camT = v; $('cap').classList.add('hide'); if (an) v.c.once(an, 1, 1.4); tone(rand(300, 420), 0.05, 'triangle', 0.02); }
    else { $('cap').textContent = s; $('cap').classList.remove('hide'); if (!lines.some(l => l[0])) camT = null; }
    await tap();
  }
  bubbles.length = 0; camT = null; $('cap').classList.add('hide'); ui.busy = false; setTimeout(() => { if (actN === my) $('tap').classList.add('hide'); }, 400);
}
// 回到營火：倒下的人回來了（實驗五）
export const isUp = id => !!(st && st.alive[id]);
export function revive() { CUR = null; for (const id of ['gren', 'al', 'fia']) { st.alive[id] = 1; const v = vis.get(id); v.dead = false; v.left = false; v.c.lock = 0; v.c.root.visible = true; v.c.play('Idle'); } layoutParty(); hud(); }
export const _t = { get st() { return st; }, get bubbles() { return bubbles; }, get B() { return B; }, get prepN() { return prep; }, redraw: () => { layoutParty(); drawPrep(); }, start, makeBattle, step };
