// 一場戰鬥（f1）：規則。不碰 3D，node 可以直接模擬。
// 自動戰鬥照舊，但你手上有「火」：慢慢累積，花在三個人的招式上。敵人每個大動作都會先亮出來，你決定用哪一招、什麼時候用。
export const rand = (a, b) => a + Math.random() * (b - a);
export const HERO = {
  gren: { n: '葛倫', hp: 100, atk: 5, cd: 1.4 },
  fia: { n: '菲雅', hp: 20, atk: 3, cd: 1.1 },
  al: { n: '阿爾', hp: 18, atk: 3, cd: 1.9 },
};
export const SKILL = {
  guard: { who: 'gren', n: '擋下', cost: 3, d: '2.5 秒內所有攻擊都衝著葛倫來，傷害只剩四成。重擊會被整個擋下，重兵露出破綻。' },
  snipe: { who: 'fia', n: '點射', cost: 2, d: '一箭 12 點，打斷正在準備大招的敵人（瞄準、召喚）。' },
  fire: { who: 'al', n: '火團', cost: 6, d: '炸所有敵人 8 點，再燒 3 秒（每秒 2 點）。露出破綻的敵人吃三倍。' },
};
export const FOE = {
  minion: { n: '骷髏', hp: 48, atk: 2, cd: 1.6 },
  archer: { n: '弓手', hp: 30, atk: 2, cd: 2.4, aim: 1.8, every: 7, big: 10 },
  scribe: { n: '抄寫者', hp: 40, atk: 2, cd: 3, chan: 2.2, every: 8 },
  brute: { n: '重兵', hp: 220, atk: 4, cd: 2.8, wind: 2.4, every: 9, big: 10 },
};
// 兩波：先是骷髏、弓手、抄寫者；清掉一半以後，重兵帶著兩個骷髏從門後出來
export const WAVES = [['minion', 'minion', 'archer', 'scribe'], ['brute', 'minion', 'archer']];
export const WEAK = 3.5, WEAK_MUL = 3;
export const E_MAX = 10, E_RATE = 1 / 2.2;

export const liveP = G => G.party.filter(u => !u.dead), liveE = G => G.foes.filter(u => !u.dead && u.on);
export function newGame() {
  const G = { t: 0, energy: 3, guard: 0, ev: [], party: [], foes: [], wave: 0, done: null, stop: 0, stats: { skills: 0, blocked: 0, broke: 0 } };
  for (const id of ['gren', 'fia', 'al']) { const h = HERO[id]; G.party.push({ id, team: 'p', hp: h.hp, mhp: h.hp, atk: h.atk, cd: h.cd, t: rand(0.2, 0.9), dead: false }); }
  spawn(G, 0); return G;
}
function spawn(G, w) {
  G.wave = w; WAVES[w].forEach((k, i) => { const f = FOE[k]; const hp = w && k === 'archer' ? 50 : f.hp; G.foes.push({ id: k, team: 'e', slot: G.foes.length, w, hp, mhp: hp, t: rand(0.6, 1.4) + (w ? 1.2 : 0), big: k === 'archer' ? (w ? 99 : 0.9) : (f.every || 0) * (k === 'brute' ? 0.55 : 0.6) + rand(0, 1), chan: 0, weak: 0, stun: 0, burn: 0, dead: false, on: true }); });
  G.ev.push(['wave', w]);
}
const tgtGren = G => G.party.find(p => p.id === 'gren' && !p.dead);
function hurt(G, u, d, src, tag) {
  if (u.dead || d <= 0) return;
  if (u.team === 'p' && u.id === 'gren' && G.guard > 0) d = Math.max(1, Math.round(d * 0.4));
  if (u.team === 'e' && u.weak > 0) d = Math.round(d * (tag === 'fire' || tag === 'burn' ? WEAK_MUL : 1.5));
  u.hp -= d; G.ev.push(['hit', u, d, src, tag]);
  if (u.hp <= 0) { u.hp = 0; u.dead = true; u.chan = 0; G.ev.push(['die', u]); }
}
// 敵人要打誰：擋下時一律打葛倫
const aimAt = (G, k) => { const g = tgtGren(G); if (G.guard > 0 && g) return g; const P = liveP(G); if (k === 'minion' || k === 'brute') return g || P[0]; const back = P.filter(p => p.id !== 'gren'); return back.sort((a, b) => a.hp - b.hp)[0] || g; };
// 菲雅點射的目標：正在準備大招的 > 弓手、抄寫者 > 血最少的
export function snipeTarget(G) { const F = liveE(G); return F.filter(f => f.chan > 0).sort((a, b) => a.chan - b.chan)[0] || F.filter(f => f.id === 'archer' || f.id === 'scribe').sort((a, b) => a.hp - b.hp)[0] || F.sort((a, b) => a.hp - b.hp)[0]; }
export function canUse(G, k) { const s = SKILL[k], u = G.party.find(p => p.id === s.who); return !G.done && u && !u.dead && G.energy >= s.cost && !(k === 'fire' && G.fireT > 0); }
export function use(G, k) {
  if (!canUse(G, k)) return false; const s = SKILL[k]; G.energy -= s.cost; G.stats.skills++; G.ev.push(['skill', k]);
  if (k === 'guard') G.guard = 2.5;
  if (k === 'snipe') { const t = snipeTarget(G); if (t) { const broke = t.chan > 0; if (broke) { t.chan = 0; t.stun = 1; G.stats.broke++; G.ev.push(['break', t]); } hurt(G, t, 12, 'fia', 'snipe'); } }
  if (k === 'fire') G.fireT = 0.55;
  return true;
}
export function step(G, dt) {
  if (G.done) return;
  if (G.stop > 0) { G.stop -= dt; return; } // 打中的瞬間停一下（手感）
  G.t += dt; G.energy = Math.min(E_MAX, G.energy + dt * E_RATE);
  if (G.guard > 0) { G.guard -= dt; if (G.guard <= 0) G.ev.push(['guardEnd']); }
  if (G.fireT > 0 && (G.fireT -= dt) <= 0) { G.ev.push(['boom']); for (const f of liveE(G)) { hurt(G, f, 8, 'al', 'fire'); if (!f.dead) f.burn = 3; } G.stop = 0.12; }
  const P = liveP(G), F = liveE(G);
  if (!tgtGren(G)) { G.done = 'lose'; return; }
  if (!F.length) { if (G.wave + 1 < WAVES.length) spawn(G, G.wave + 1); else { G.done = 'win'; return; } }
  if (G.wave === 0 && F.length <= 2 && G.t > 12) spawn(G, 1); // 前一波打掉一半，下一波就進來
  for (const f of liveE(G)) if (f.burn > 0) { const a = Math.ceil(f.burn); f.burn -= dt; if (Math.ceil(f.burn) < a) hurt(G, f, 2, null, 'burn'); }
  // 我方：自動攻擊
  for (const u of P) { if ((u.t -= dt) > 0) continue; u.t = u.cd; const E = liveE(G); if (!E.length) break;
    let t; if (u.id === 'gren') t = E.find(f => f.id === 'minion') || E.find(f => f.id === 'brute') || E[0];
    else if (u.id === 'fia') t = E.find(f => f.id === 'archer' || f.id === 'scribe') || E.sort((a, b) => a.hp - b.hp)[0];
    else t = E[Math.random() * E.length | 0];
    G.ev.push(['atk', u, t]); hurt(G, t, u.atk, u.id); if (u.id === 'al' && !t.dead) t.burn = Math.max(t.burn, 1.5); }
  // 敵人
  for (const f of liveE(G)) { const D = FOE[f.id];
    if (f.weak > 0) f.weak -= dt;
    if (f.stun > 0) { f.stun -= dt; continue; }
    if (f.chan > 0) { f.chan -= dt; if (f.chan <= 0) bigMove(G, f); continue; }
    if (D.every && (f.big -= dt) <= 0) { f.big = D.every; f.chan = D.aim || D.chan || D.wind; f.chanMax = f.chan; G.ev.push(['tele', f]);
      // 兩難：重兵舉斧的同時，弓手也開始瞄準（兩邊大約同時落下）
      if (f.id === 'brute') { const a = liveE(G).find(g => (g.id === 'archer' || g.id === 'scribe') && !(g.chan > 0) && !(g.stun > 0)); if (a) { a.big = a.id === 'scribe' ? 0.15 : 0.55; a.sync = true; G.ev.push(['both', f, a]); } }
      continue; }
    if ((f.t -= dt) > 0) continue; f.t = D.cd; const t = aimAt(G, f.id); if (!t) continue; G.ev.push(['atk', f, t]); hurt(G, t, D.atk, f);
  }
}
function bigMove(G, f) {
  const D = FOE[f.id];
  if (f.id === 'brute') { G.ev.push(['slam', f]);
    if (G.guard > 0 && tgtGren(G)) { G.stats.blocked++; f.stun = WEAK; f.weak = WEAK; G.ev.push(['blocked', f]); G.stop = 0.15; return; }
    for (const p of liveP(G)) hurt(G, p, D.big, f, 'slam'); G.stop = 0.1; return; }
  if (f.id === 'archer') { const t = aimAt(G, 'archer'); G.ev.push(['volley', f, t]); if (t) hurt(G, t, D.big, f, 'volley'); return; }
  if (f.id === 'scribe') { const c = G.foes.find(g => g.dead && g.on && !g.raised && (g.id === 'minion' || g.id === 'archer'));
    if (c) { c.dead = false; c.raised = true; c.hp = Math.round(c.mhp * 0.6); c.chan = 0; c.t = 1; c.big = 3; G.ev.push(['raise', f, c]); return; }
    const t = aimAt(G, 'scribe'); G.ev.push(['curse', f, t]); if (t) hurt(G, t, 5, f, 'curse'); }
}
