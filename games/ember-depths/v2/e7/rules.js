// 實驗七：規則（不碰 3D，node 可以直接跑模擬）
// 沿用實驗六：戰前排陣＋自動戰鬥＋餘燼。這次只加兩件事：會變的東西（三個區域、新敵人）和終點（第 10 層的首領）。
export const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];

export const LOAD = {
  gren: { shield: ['盾牌', '受到的傷害 −40%'], axe: ['戰斧', '攻擊 +50%，同時砍前兩個敵人'], chain: ['鎖鏈', '開戰時把最後面的敵人拉到最前面'] },
  al: { wall: ['火牆', '每 4 秒燒所有敵人 2 點'], ward: ['護火', '每 5 秒給血最少的同伴 5 點護盾'], blast: ['爆炎', '開戰 3 秒後大爆炸：敵人全體 9 點，但最前排的自己人也受 4 點'] },
  fia: { pierce: ['穿透箭', '每一箭打穿整排敵人（每個 −1 點）'], band: ['繃帶', '有人血量掉到一半以下，幫他回 10 點（一次）'], smoke: ['煙霧彈', '開戰時丟出：敵人前 5 秒的攻擊有一半會打空'] },
};
export const RULE = { gren: '近戰：站前排、中排打前面；站最後面就回頭打追兵', al: '法術：站哪裡都能打，隨機打一個敵人', fia: '弓箭：專打最後面的敵人（有追兵時先打追兵）；站前排只剩一半傷害' };
export const BASE = { gren: { hp: 40, atk: 4, cd: 1.6 }, al: { hp: 14, atk: 3, cd: 2.0 }, fia: { hp: 16, atk: 3, cd: 1.3 } };
// tg：排陣時畫紅線用（first＝最前面的人、last＝最後面、two＝前兩個）
export const FOE = {
  minion: { n: '骷髏', hp: 30, atk: 3, cd: 1.6, tg: 'first', d: '站前兩格時，打你們最前面的人 3 點', model: 'skel_minion', sc: 1 },
  archer: { n: '弓手', hp: 20, atk: 2, cd: 2.2, tg: 'last', d: '打你們最後面的人 2 點', model: 'skel_rogue', sc: 1, w: 'w_crossbow' },
  rear: { n: '追兵', hp: 20, atk: 3, cd: 1.6, tg: 'last', d: '從你們背後追上來：打你們最後面的人 3 點', model: 'skel_minion', sc: 1, rear: true },
  brute: { n: '重兵', hp: 85, atk: 7, cd: 6, wind: 1.6, tg: 'two', d: '每 6 秒重擊你們前兩個人，各 7 點（會先蓄力，葛倫可以擋）', model: 'skel_warrior', sc: 1.28, w: 'w_axe', sh: 'w_shield_large_a' },
  // 第二區：沉默書庫
  scribe: { n: '抄寫者', hp: 24, atk: 2, cd: 4.5, tg: 'last', d: '每 4.5 秒把一具倒下的骷髏叫起來（半血）；沒有可叫的，就打你們最後面的人 2 點', model: 'skel_mage', sc: 1, w: 'w_staff', tint: 0x9ab0ff },
  // 第三區：熔爐前廳
  burner: { n: '燃骨', hp: 16, atk: 3, cd: 1.6, tg: 'first', d: '倒下時爆開：你們前兩個人各 5 點', model: 'skel_minion', sc: 1.05, tint: 0xff7a40 },
  shieldb: { n: '盾兵', hp: 46, atk: 3, cd: 1.9, tg: 'first', d: '他還站著的時候，所有敵人受到的每一下都 −2（最少 1 點）。打你們最前面的人 3 點', model: 'skel_warrior', sc: 1.12, sh: 'w_shield_large_a', tint: 0xc0c0d0 },
  // 第 10 層：燒了一半的獵人
  hunter: { n: '燒了一半的獵人', hp: 230, atk: 3, cd: 2.4, wind: 1.8, tg: 'boss', boss: true, d: '射你們最後面的人 3 點；每 8 秒「火箭雨」射後兩個人各 4 點；每 11 秒重踏前兩個人各 9 點（會先蓄力，葛倫可以擋）；血剩一半時叫出燒著的骷髏', model: 'h_rogue', sc: 1.32, w: 'h_crossbow', tint: 0xd09070, hero: true },
};
// 實驗六：餘燼（一趟之內的構築）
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

// 第一章：10 層，三個區域＋首領。有終點，不是無限往下
export const FLOORS = [null,
  ['minion', 'minion', 'archer'],
  ['minion', 'minion', 'archer', 'archer'],
  ['minion', 'brute', 'archer', 'rear'],
  ['minion', 'minion', 'archer', 'scribe'],
  ['minion', 'minion', 'scribe', 'archer', 'rear'],
  ['minion', 'brute', 'archer', 'scribe', 'rear'],
  ['burner', 'minion', 'burner', 'archer'],
  ['shieldb', 'burner', 'minion', 'archer', 'rear'],
  ['shieldb', 'brute', 'burner', 'scribe', 'archer'],
  ['hunter'],
];
export const ZONE = d => d <= 3 ? { k: 'ash', n: '灰燼迴廊', i: 1 } : d <= 6 ? { k: 'lib', n: '沉默書庫', i: 2 } : d <= 9 ? { k: 'forge', n: '熔爐前廳', i: 3 } : { k: 'forge', n: '熔爐前廳・門前', i: 4 };
export const floorOf = d => ({ foes: FLOORS[d].slice(), mul: 1 + 0.03 * (d - 1) });
export const START = [1, 4, 7]; // 地圖描到的出發點（每一區的開頭）

export const live = a => a.filter(u => !u.dead);
const ATK_MUL = m => 1 + (m - 1) * 0.6;
function mkFoe(B, k, src) { const f = FOE[k], fh = Math.round(f.hp * B.mul); return { id: k, src, rear: !!f.rear, team: 'e', hp: fh, mhp: fh, atk: Math.round(f.atk * ATK_MUL(B.mul)), cd: f.cd, t: k === 'brute' ? 3 : k === 'scribe' ? 3 : rand(0.5, 1.2), wind: 0, dead: false }; }
// 建一場戰鬥。order: 三個 id 由前到後；lo: 每人帶的東西；cur：上一場剩下的血；bo：這一趟的餘燼
export function makeBattle({ order, lo, foes, bonus, alive = { gren: 1, al: 1, fia: 1 }, cur = null, mul = 1, bo = {} }) {
  const B = { t: 0, bo, mul, warmT: 6, shots: 0, party: [], foes: [], blockUsed: false, smoke: 0, blastT: -1, bandUsed: false, done: null, ev: [], nsrc: foes.length };
  for (const id of order) { if (!alive[id]) continue; const b = BASE[id], x = bonus[id]; const mh = b.hp + x.hp; B.party.push({ id, team: 'p', hp: cur && cur[id] != null ? Math.max(1, Math.min(mh, cur[id])) : mh, mhp: mh, atk: b.atk + x.atk, cd: b.cd / (1 + x.spd + (bo.haste || 0) * 0.15), t: rand(0.2, 0.8), lo: lo[id], sh: 0, dead: false }); }
  foes.forEach((k, src) => B.foes.push(mkFoe(B, k, src)));
  const h = B.foes.find(f => f.id === 'hunter'); if (h) { h.rainT = 5; h.stompT = 8; h.t = 1.5; }
  const L = id => B.party.find(p => p.id === id && !p.dead);
  const lastFront = B.foes.map(f => f.rear).lastIndexOf(false);
  if (L('gren') && L('gren').lo === 'chain' && lastFront > 0) { const [f] = B.foes.splice(lastFront, 1); B.foes.unshift(f); B.ev.push(['chain', f]); }
  if (L('fia') && L('fia').lo === 'smoke') B.smoke = 5;
  if (L('al') && L('al').lo === 'blast') B.blastT = 3;
  if (L('al') && L('al').lo === 'wall') L('al').wallT = 4;
  if (L('al') && L('al').lo === 'ward') L('al').wardT = 2;
  return B;
}
const armored = B => B.foes.some(f => f.id === 'shieldb' && !f.dead);
function dmg(B, u, d, src) {
  if (u.dead || d <= 0) return;
  if (u.team === 'p' && u.lo === 'shield') d = Math.round(d * 0.6);
  if (u.id === 'gren' && B.bo.taunt) d = Math.max(1, Math.round(d * (1 - B.bo.taunt * 0.1)));
  if (u.team === 'e' && armored(B)) { const d0 = d; d = Math.max(1, d - 2); if (d < d0) u.armT = 0.3; }
  if (u.sh > 0) { const a = Math.min(u.sh, d); u.sh -= a; d -= a; B.ev.push(['shield', u, a]); }
  u.hp -= d; B.ev.push(['hit', u, d, src]);
  if (u.hp <= 0) { u.hp = 0; u.dead = true; B.ev.push(['die', u]);
    if (u.team === 'e') {
      if (B.bo.scav) { const w = live(B.party).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0]; if (w) { w.hp = Math.min(w.mhp, w.hp + B.bo.scav * 3); B.ev.push(['heal', w, B.bo.scav * 3, 'scav']); } }
      if (u.id === 'burner') { B.ev.push(['explode', u]); for (const p of live(B.party).slice(0, 2)) dmg(B, p, 5, u); }
      if (B.bo.boom && u.burn > 0) { B.ev.push(['boom', u]); for (const f of live(B.foes)) dmg(B, f, B.bo.boom * 4, null); } } }
  else if (u.id === 'gren' && B.bo.counter && src && src.team === 'e' && !src.dead) { B.ev.push(['counter', u, src]); dmg(B, src, B.bo.counter * 2, u); }
  const fia = B.party.find(p => p.id === 'fia' && !p.dead);
  if (u.team === 'p' && !u.dead && fia && fia.lo === 'band' && !B.bandUsed && u.hp < u.mhp / 2) { B.bandUsed = true; u.hp = Math.min(u.mhp, u.hp + 10); B.ev.push(['heal', u, 10]); }
}
const miss = B => B.smoke > 0 && Math.random() < 0.5;
const ignite = (f, dps) => { if (f.dead) return; f.burn = 3; f.bdps = Math.max(f.bdps || 0, dps); };
// 重擊（重兵、獵人的重踏）：葛倫可以擋一次
function slam(B, f, ps, n) {
  const g = ps.find(p => p.id === 'gren');
  if (B.blockReq && g) { B.blockReq = false; B.ev.push(['block', g]); dmg(B, g, Math.round(n * 0.5), f); }
  else if (!miss(B)) for (const p of ps.slice(0, 2)) dmg(B, p, n, f); else B.ev.push(['miss', f]);
}
export function step(B, dt, wantBlock) {
  if (B.done) return; B.t += dt; B.smoke -= dt;
  if (B.retreatReq) { const u = B.party.find(p => p.id === B.retreatReq && !p.dead); if (u) { u.dead = true; u.left = true; B.retreatUsed = true; B.ev.push(['leave', u]); } B.retreatReq = null; }
  const P = live(B.party), F = live(B.foes);
  if (!F.length) { B.done = 'win'; return; } if (!B.party.find(p => p.id === 'gren' && !p.dead)) { B.done = 'lose'; return; }
  for (const f of F) if (f.burn > 0) { const k0 = Math.ceil(f.burn); f.burn -= dt; if (Math.ceil(f.burn) < k0) { B.ev.push(['burnT', f]); dmg(B, f, f.bdps, null); } if (f.burn <= 0) f.bdps = 0; }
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
    const tgG = B.bo.taunt && ps.find(p => p.id === 'gren');
    if (f.id === 'brute') {
      if (f.wind > 0) { f.wind -= dt; if (f.wind <= 0) { B.ev.push(['slam', f]); slam(B, f, ps, f.atk); f.t = f.cd; } continue; }
      if (pos > 1) continue; if ((f.t -= dt) <= 0) { f.wind = FOE.brute.wind; B.ev.push(['wind', f]); if (wantBlock && wantBlock(B, f)) B.blockReq = true; } continue;
    }
    if (f.id === 'hunter') {
      if (f.pause > 0) { f.pause -= dt; continue; }
      if (!f.paused && f.hp <= f.mhp * 0.72) { f.paused = true; f.pause = 2.5; f.wind = 0; B.ev.push(['pause', f]); continue; }
      if (!f.called && f.hp <= f.mhp * 0.5) { f.called = true; B.ev.push(['call', f]); for (let i = 0; i < 2; i++) { const n = mkFoe(B, 'burner', B.nsrc++); n.t = 1.5; B.foes.unshift(n); B.ev.push(['summon', n]); } }
      if (f.wind > 0) { f.wind -= dt; if (f.wind <= 0) { B.ev.push(['slam', f]); slam(B, f, ps, Math.round(9 * ATK_MUL(B.mul))); } continue; }
      if ((f.stompT -= dt) <= 0) { f.stompT = 11; f.wind = FOE.hunter.wind; B.ev.push(['wind', f]); if (wantBlock && wantBlock(B, f)) B.blockReq = true; continue; }
      if ((f.rainT -= dt) <= 0) { f.rainT = 8; B.ev.push(['rain', f]); const ts = tgG ? [tgG] : ps.slice(-2); for (const p of ts) if (!miss(B)) dmg(B, p, 4, f); continue; }
      if ((f.t -= dt) > 0) continue; f.t = f.cd; const tg = tgG || ps[ps.length - 1]; B.ev.push(['atk', f, tg]); if (miss(B)) B.ev.push(['miss', f]); else dmg(B, tg, f.atk, f); continue;
    }
    if ((f.t -= dt) > 0) continue; f.t = f.cd;
    if (f.id === 'scribe') { const c = B.foes.find(g => g.dead && !g.raised && ['minion', 'archer', 'rear', 'burner'].includes(g.id));
      if (c) { c.dead = false; c.raised = true; c.hp = Math.round(c.mhp * 0.5); c.burn = 0; c.t = 1; B.ev.push(['raise', f, c]); continue; }
      const tg = tgG || ps[ps.length - 1]; B.ev.push(['atk', f, tg]); if (miss(B)) B.ev.push(['miss', f]); else dmg(B, tg, f.atk, f); continue; }
    if (f.id === 'minion' || f.id === 'burner' || f.id === 'shieldb' || f.rear) { if (pos > 1) { f.t = 0.4; continue; } const tg = tgG || (f.rear ? ps[ps.length - 1] : ps[0]); B.ev.push(['atk', f, tg]); if (miss(B)) B.ev.push(['miss', f]); else dmg(B, tg, f.atk, f); }
    else { const tg = tgG || ps[ps.length - 1]; B.ev.push(['atk', f, tg]); if (miss(B)) B.ev.push(['miss', f]); else dmg(B, tg, f.atk, f); }
  }
}
