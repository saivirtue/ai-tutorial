// f2：同一場戰鬥，但三個人像真的人。規則（不碰 3D，node 可以直接模擬）。
// 每個人每一刻自己決定要去哪、做什麼（照他的個性）；你喊的話，也是由他們用自己的方式去做：
//   葛倫：護著孩子。看到弓手瞄準孩子，會自己衝過去用身體擋；骷髏衝向孩子，他會去攔
//   菲雅：膽大、手快。被瞄準會自己躲到柱子後面；阿爾受傷，她會跑去幫他綁繃帶；打倒敵人會往前衝
//   阿爾：膽小。敵人靠近、被打、有人倒下，他會怕；怕到極點就縮到葛倫身後，什麼都做不了；葛倫在旁邊他就比較不怕
export const T = 40, CX = 4.5 * T;
export const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const COVER = [{ x: CX - 1.55 * T, y: 7.6 * T, r: 0.4 * T }, { x: CX + 1.55 * T, y: 7.4 * T, r: 0.4 * T }];
const B = { x0: CX - 2.1 * T, x1: CX + 2.1 * T, y0: 2.0 * T, y1: 9.6 * T };
export const HERO = {
  gren: { n: '葛倫', hp: 115, atk: 5, cd: 1.4, sp: 2.3 * T, reach: 0.95 * T, r: 0.36 * T },
  fia: { n: '菲雅', hp: 20, atk: 3, cd: 1.1, sp: 2.9 * T, range: 7 * T, r: 0.3 * T },
  al: { n: '阿爾', hp: 18, atk: 3, cd: 1.9, sp: 2.1 * T, range: 6 * T, r: 0.3 * T },
};
export const SKILL = {
  guard: { who: 'gren', n: '擋下', cost: 3, call: '葛倫，擋！', d: '葛倫跑到最危險的地方站穩 2.5 秒：所有敵人衝著他，重擊被整個擋下，重兵露出破綻。' },
  snipe: { who: 'fia', n: '點射', cost: 2, call: '菲雅！', d: '菲雅找到射得到的位置，一箭 12 點，打斷瞄準和念咒。' },
  fire: { who: 'al', n: '火團', cost: 6, call: '阿爾，燒！', d: '阿爾炸所有敵人 8 點再燒 3 秒；破綻三倍。他害怕的時候手會抖，要比較久。' },
};
export const FOE = {
  minion: { n: '骷髏', hp: 52, atk: 2, cd: 1.6, sp: 1.5 * T, reach: 0.8 * T, r: 0.32 * T },
  archer: { n: '弓手', hp: 30, atk: 2, cd: 2.4, aim: 1.8, every: 7, big: 10, sp: 1.6 * T, r: 0.32 * T },
  scribe: { n: '抄寫者', hp: 40, atk: 2, cd: 3, chan: 2.2, every: 8, sp: 1.4 * T, r: 0.32 * T },
  brute: { n: '重兵', hp: 225, atk: 4, cd: 2.8, wind: 2.4, every: 9, big: 12, aoe: 1.7 * T, sp: 1.1 * T, reach: 1.05 * T, r: 0.5 * T },
};
// 第一波站在書庫裡；第二波從後面的門走進來
export const WAVES = [
  [['minion', CX - 1.0 * T, 6.1 * T], ['minion', CX + 1.0 * T, 6.1 * T], ['archer', CX - 1.5 * T, 4.5 * T], ['scribe', CX + 1.5 * T, 4.4 * T]],
  [['brute', CX, 2.2 * T, CX, 5.2 * T], ['minion', CX - 0.8 * T, 2.0 * T, CX - 1.6 * T, 5.4 * T], ['archer', CX + 0.8 * T, 2.0 * T, CX + 1.4 * T, 4.2 * T]],
];
export const E_MAX = 10, E_RATE = 1 / 2.2, WEAK = 3.5, WEAK_MUL = 3;
export const liveP = G => G.party.filter(u => !u.dead), liveE = G => G.foes.filter(u => !u.dead && u.on);
const hero = (G, id) => G.party.find(p => p.id === id && !p.dead);
const say = (G, u, k) => G.ev.push(['say', u, k]);

export function newGame() {
  const G = { t: 0, energy: 3, guard: 0, ord: {}, ev: [], party: [], foes: [], shots: [], wave: 0, done: null, stop: 0, fireT: 0, stats: { skills: 0, blocked: 0, broke: 0 } };
  const P0 = { gren: [CX, 8.5 * T], fia: [CX - 1.0 * T, 9.4 * T], al: [CX + 1.0 * T, 9.4 * T] };
  for (const id of ['gren', 'fia', 'al']) { const h = HERO[id]; G.party.push({ id, team: 'p', x: P0[id][0], y: P0[id][1], gx: P0[id][0], gy: P0[id][1], r: h.r, hp: h.hp, mhp: h.hp, t: rand(0.2, 0.9), dead: false, fear: 40, scared: false, band: 0, bandCd: 0, bold: 0, said: {}, it: null, age: 0, think: rand(0, 0.3), arr: true }); }
  spawn(G, 0); return G;
}
function spawn(G, w) {
  G.wave = w;
  for (const [k, x, y, hx, hy] of WAVES[w]) { const f = FOE[k], hp = w && k === 'archer' ? 50 : f.hp;
    G.foes.push({ id: k, team: 'e', slot: G.foes.length, w, x, y, hx: hx ?? x, hy: hy ?? y, gx: x, gy: y, r: f.r, hp, mhp: hp, t: rand(0.6, 1.4) + (w ? 1.6 : 0),
      big: k === 'archer' ? (w ? 99 : 0.9) : (f.every || 0) * (k === 'brute' ? 0.6 : 0.6) + rand(0, 1) + (w ? 1.5 : 0), chan: 0, stun: 0, burn: 0, weak: 0, dead: false, on: true, tg: null, rt: 0 }); }
  G.ev.push(['wave', w]);
}
// ---------- 空間 ----------
// 線段 a→b 最先碰到哪個圓（柱子或人），回傳 [t, 物件]
function segHit(ax, ay, bx, by, circles) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1; let best = null;
  for (const c of circles) { const fx = ax - c.x, fy = ay - c.y, b = 2 * (fx * dx + fy * dy), cc = fx * fx + fy * fy - c.r * c.r, disc = b * b - 4 * L2 * cc; if (disc < 0) continue;
    const t = (-b - Math.sqrt(disc)) / (2 * L2); if (t > 0.02 && t < 1 && (!best || t < best[0])) best = [t, c]; }
  return best;
}
export const los = (a, b) => !segHit(a.x, a.y, b.x, b.y, COVER.map(c => ({ x: c.x, y: c.y, r: c.r * 0.85 })));
function nearest(u, list) { let b = null, bd = 1e9; for (const o of list) { const d = dist(u, o); if (d < bd) { bd = d; b = o; } } return b; }
const kids = G => G.party.filter(p => p.id !== 'gren' && !p.dead);
const center = L => L.length ? { x: L.reduce((s, o) => s + o.x, 0) / L.length, y: L.reduce((s, o) => s + o.y, 0) / L.length } : { x: CX, y: 9.5 * T };
// 越靠近鏡頭，畫面越窄：下面幾排不要貼到兩邊
function goTo(u, gx, gy) { u.gy = clamp(gy, B.y0, B.y1); const w = u.gy > 8.4 * T ? 1.1 * T : 2.1 * T; u.gx = clamp(gx, CX - w, CX + w); }
// 找一個射得到 t 的位置（離自己近的）
function losSpot(u, t) { if (los(u, t)) return { x: u.x, y: u.y }; let best = null, bd = 1e9;
  for (const rr of [0.7, 1.3, 2]) for (let a = 0; a < 12; a++) { const p = { x: clamp(u.x + Math.cos(a * Math.PI / 6) * rr * T, B.x0, B.x1), y: clamp(u.y + Math.sin(a * Math.PI / 6) * rr * T, B.y0, B.y1) }; if (!los(p, t)) continue; const d = dist(p, u) + Math.max(0, 8 * T - p.y) * 0.2; if (d < bd) { bd = d; best = p; } }
  return best || { x: u.x, y: u.y }; }
// 柱子後面（以威脅來源為準）
function coverSpot(u, from) { let best = null, bd = 1e9; for (const c of COVER) { const dx = c.x - from.x, dy = c.y - from.y, L = Math.hypot(dx, dy) || 1, p = { x: c.x + dx / L * (c.r + 0.4 * T), y: c.y + dy / L * (c.r + 0.4 * T) }, d = dist(p, u); if (d < bd) { bd = d; best = p; } } return best; }

// ---------- 喊話（你的操作） ----------
export function snipeTarget(G) { const F = liveE(G); return F.filter(f => f.chan > 0 && f.id !== 'brute').sort((a, b) => a.chan - b.chan)[0] || F.filter(f => f.id === 'archer' || f.id === 'scribe').sort((a, b) => a.hp - b.hp)[0] || F.sort((a, b) => a.hp - b.hp)[0]; }
export function canUse(G, k) { const s = SKILL[k], u = hero(G, s.who); return !G.done && u && G.energy >= s.cost && !G.ord[k] && !(k === 'fire' && G.fireT > 0) && !(k === 'guard' && G.guard > 0); }
export function use(G, k) {
  if (!canUse(G, k)) return false; const s = SKILL[k], u = hero(G, s.who); G.energy -= s.cost; G.stats.skills++; G.ord[k] = { t: 0 }; G.ev.push(['call', k, u]);
  if (k === 'fire') { G.fireT = u.scared ? 1.6 : 0.55; G.fireMax = G.fireT; if (u.scared) say(G, u, 'shake'); G.ev.push(['cast', u, u.scared]); }
  return true;
}
function bracePoint(G, g) { const b = liveE(G).find(f => f.id === 'brute' && f.chan > 0); if (b) { const c = center(kids(G)), dx = c.x - b.x, dy = c.y - b.y, L = Math.hypot(dx, dy) || 1; return { x: b.x + dx / L * 1.0 * T, y: b.y + dy / L * 1.0 * T }; } return { x: g.x, y: g.y }; }
function orders(G, dt) {
  const g = hero(G, 'gren'), fi = hero(G, 'fia'), al = hero(G, 'al');
  if (G.ord.guard) { const o = G.ord.guard; o.t += dt; if (!g) delete G.ord.guard; else { const p = bracePoint(G, g); goTo(g, p.x, p.y); if (dist(g, p) < 0.3 * T || o.t > 1.2) { G.guard = 2.5; delete G.ord.guard; G.ev.push(['brace', g]); } } }
  if (G.ord.snipe) { const o = G.ord.snipe; o.t += dt; const t = snipeTarget(G); if (!fi || !t) delete G.ord.snipe;
    else { const p = losSpot(fi, t); goTo(fi, p.x, p.y); if (los(fi, t) || o.t > 0.9) { delete G.ord.snipe; const broke = t.chan > 0 && t.id !== 'brute'; G.ev.push(['snipe', fi, t]); fire(G, fi, t, 12, 'snipe', 22 * T, true); if (broke) { t.chan = 0; t.stun = 1; G.stats.broke++; G.ev.push(['break', t]); } } } }
  if (G.fireT > 0) { if (!al) { G.fireT = 0; delete G.ord.fire; } else if ((G.fireT -= dt) <= 0) { delete G.ord.fire; G.ev.push(['boom', al]); for (const f of liveE(G)) { hurt(G, f, 8, 'al', 'fire'); if (!f.dead) f.burn = 3; } G.stop = 0.12; if (al.scared) { al.fear = 20; al.scared = false; say(G, al, 'brave'); } else al.fear = Math.max(0, al.fear - 30); } }
}
// ---------- 傷害與飛行物 ----------
function hurt(G, u, d, src, tag) {
  if (u.dead || d <= 0) return;
  if (u.team === 'p' && u.id === 'gren' && G.guard > 0) d = Math.max(1, Math.round(d * 0.4));
  if (u.team === 'e' && u.weak > 0) d = Math.round(d * (tag === 'fire' || tag === 'burn' ? WEAK_MUL : 1.5));
  u.hp -= d; G.ev.push(['hit', u, d, src, tag]);
  if (u.team === 'p' && u.id === 'al') u.fear += d * 5;
  if (u.hp <= 0) { u.hp = 0; u.dead = true; u.chan = 0; G.ev.push(['die', u]); if (u.team === 'p') { const a = hero(G, 'al'); if (a) a.fear += 45; } }
}
// 射出去：敵人的箭會被柱子或擋在中間的人接住
function fire(G, a, t, dmg, tag, sp, sure) {
  let tx = t.x, ty = t.y, hitU = t, blocked = null;
  if (!sure) { const bodies = a.team === 'e' ? liveP(G).filter(p => p !== t).map(p => ({ x: p.x, y: p.y, r: p.id === 'gren' ? (G.guard > 0 ? 0.62 : 0.48) * T : 0.3 * T, u: p })) : [];
    const h = segHit(a.x, a.y, t.x, t.y, [...COVER.map(c => ({ ...c, cover: true })), ...bodies]);
    if (h) { tx = a.x + (t.x - a.x) * h[0]; ty = a.y + (t.y - a.y) * h[0]; if (h[1].cover) { hitU = null; blocked = 'cover'; } else { hitU = h[1].u; blocked = 'body'; } } }
  const L = Math.hypot(tx - a.x, ty - a.y);
  G.shots.push({ a, x0: a.x, y0: a.y, tx, ty, u: hitU, dmg, tag, t: 0, dur: L / sp, blocked });
  G.ev.push(['shot', a, { x: tx, y: ty }, tag, L / sp, blocked, hitU]);
}
function upShots(G, dt) {
  for (const s of G.shots) { if ((s.t += dt) < s.dur) continue; s.done = true;
    if (s.blocked === 'cover') G.ev.push(['thunk', { x: s.tx, y: s.ty }, s.tag]);
    else if (s.u && !s.u.dead) { let d = s.dmg; if (s.blocked === 'body' && s.u.id === 'gren') { d = Math.max(1, Math.round(d * 0.5)); G.ev.push(['bodyblock', s.u, s.a]); } hurt(G, s.u, d, s.a.team === 'p' ? s.a.id : s.a, s.tag); if (s.tag === 'bolt' && !s.u.dead) s.u.burn = Math.max(s.u.burn, 1.5); } }
  G.shots = G.shots.filter(s => !s.done);
}
// ---------- 一步 ----------
export function step(G, dt) {
  if (G.done) return;
  if (G.stop > 0) { G.stop -= dt; return; }
  G.t += dt; G.energy = Math.min(E_MAX, G.energy + dt * E_RATE);
  if (G.guard > 0 && (G.guard -= dt) <= 0) G.ev.push(['guardEnd']);
  orders(G, dt);
  if (!hero(G, 'gren')) { G.done = 'lose'; return; }
  if (!liveE(G).length) { if (G.wave + 1 < WAVES.length) spawn(G, G.wave + 1); else { G.done = 'win'; return; } }
  if (G.wave === 0 && liveE(G).length <= 2 && G.t > 12) spawn(G, 1);
  for (const f of liveE(G)) if (f.burn > 0) { const a = Math.ceil(f.burn); f.burn -= dt; if (Math.ceil(f.burn) < a) hurt(G, f, 2, null, 'burn'); }
  upShots(G, dt);
  gren(G, dt); fia(G, dt); al(G, dt);
  for (const f of liveE(G)) foe(G, f, dt);
  move(G, dt);
}
// ---------- 三個人 ----------
// 真人不會每一瞬間都重新決定。每個人：
//   看到 → 反應時間後才「想」一次（葛倫 0.25 秒、菲雅 0.2 秒、阿爾 0.45 秒）
//   想 → 把現在想得到的做法列出來、各有多急（分數）
//   決定了就做一陣子：除非有更急的事、或這件事已經不成立，不會換；目的地也是決定當下定好，偏很多才改
// 條件都有「進來」和「出去」兩個門檻（例如骷髏 1.4 格內才逃、退到 2 格外才算安全），不會在線上來回跳
const PERS = { gren: { react: 0.25, hold: 0.7 }, fia: { react: 0.2, hold: 0.6 }, al: { react: 0.45, hold: 0.9 } };
const isK = (u, k) => u.it && u.it.k === k;
function decide(G, u, dt, opts) {
  const C = PERS[u.id]; u.age += dt; u.think -= dt;
  const cur = u.it && opts.find(o => o.k === u.it.k);
  if (u.think <= 0 || !u.it) { u.think = C.react * rand(0.8, 1.25); const best = opts[0];
    const hold = cur && cur.h ? Math.max(C.hold, cur.h) : C.hold;
    if (best && (!u.it || (!cur && u.age > hold) || (best.k !== u.it.k && best.p >= (cur ? cur.p : 0) + (u.age > hold ? 1 : 25)))) {
      u.it = { k: best.k, x: best.x, y: best.y }; u.age = 0; u.nIt = (u.nIt || 0) + 1; if (best.on) best.on(); }
    else if (cur && Math.hypot(cur.x - u.it.x, cur.y - u.it.y) > (cur.re ?? 0.5 * T)) { u.it.x = cur.x; u.it.y = cur.y; } }
  if (u.it) goTo(u, u.it.x, u.it.y);
}
const leash = (G, g, p) => { const K = kids(G); if (!K.length) return p; const c = center(K), dx = p.x - c.x, dy = p.y - c.y, L = Math.hypot(dx, dy), M = 2.3 * T; return L > M ? { x: c.x + dx / L * M, y: c.y + dy / L * M } : p; };
// 站到敵人身邊（貼著，不是疊上去）
const beside = (u, m) => { const dx = u.x - m.x, dy = u.y - m.y, L = Math.hypot(dx, dy) || 1, k = m.r + u.r + 0.05 * T; return { x: m.x + dx / L * k, y: m.y + dy / L * k }; };
const slamOn = (G, u, pad = 0.25) => liveE(G).find(f => f.id === 'brute' && f.chan > 0 && dist(f, u) < FOE.brute.aoe + pad * T);
function gren(G, dt) {
  const g = hero(G, 'gren'); if (!g) return; const F = liveE(G), K = kids(G);
  if (G.ord.guard || G.guard > 0) { g.it = null; if (G.guard > 0) goTo(g, g.x, g.y); }
  else { const O = [];
    // 擋箭：弓手（或抄寫者）在瞄孩子，而且來得及
    const a = F.find(f => (f.id === 'archer' || f.id === 'scribe') && f.chan > 0 && f.tg && f.tg.id !== 'gren' && !f.tg.dead);
    if (a) { const k = a.tg, dx = a.x - k.x, dy = a.y - k.y, L = Math.hypot(dx, dy) || 1, p = { x: k.x + dx / L * 0.85 * T, y: k.y + dy / L * 0.85 * T };
      if ((isK(g, 'cover') || dist(g, p) / HERO.gren.sp < a.chan + 0.15) && !F.some(m => m.id !== 'brute' && m.tg && m.tg.id !== 'gren' && dist(m, m.tg) < 1.2 * T)) O.push({ k: 'cover', p: 90, ...p, re: 0.2 * T, on: () => { g.cov = a; say(G, g, 'cover'); } }); }
    // 攔：有敵人撲向孩子
    const m = F.filter(f => (f.id === 'minion' || f.id === 'brute') && f.tg && f.tg.id !== 'gren').sort((p, q) => dist(p, p.tg) - dist(q, q.tg))[0];
    if (m && dist(m, m.tg) < (isK(g, 'intercept') ? 3.6 : 3) * T) { const p = leash(G, g, beside(g, m)); O.push({ k: 'intercept', p: 80, ...p, re: 0.3 * T, on: () => { if (g.intc !== m) { g.intc = m; if (dist(m, m.tg) < 1.6 * T) say(G, g, 'intercept'); } } }); }
    // 迎上最近的近戰敵人；沒有就站在孩子前面
    const c = center(K.length ? K : [g]), n = nearest(c, F.filter(f => f.id === 'minion' || f.id === 'brute')), e = n || nearest(c, F);
    if (n && dist(n, c) < (isK(g, 'engage') ? 4.2 : 3.6) * T) O.push({ k: 'engage', p: 50, ...leash(G, g, beside(g, n)), re: 0.3 * T });
    if (e) { const dx = e.x - c.x, dy = e.y - c.y, L = Math.hypot(dx, dy) || 1; O.push({ k: 'hold', p: 10, ...leash(G, g, { x: c.x + dx / L * 1.2 * T, y: c.y + dy / L * 1.2 * T }), re: 0.6 * T }); }
    decide(G, g, dt, O); }
  // 打架也一樣：盯上一個就打到它倒下或離開，不會左右輪流砍
  const inR = m => m && !m.dead && m.on && dist(g, m) < HERO.gren.reach + m.r + 0.15 * T;
  if (!inR(g.foe)) { const m = nearest(g, F); g.foe = m && dist(g, m) < HERO.gren.reach + m.r ? m : null; }
  if ((g.t -= dt) <= 0) { const m = g.foe; if (m) { g.t = HERO.gren.cd; G.ev.push(['atk', g, m]); hurt(G, m, HERO.gren.atk, 'gren'); } else g.t = 0.1; }
}
function fia(G, dt) {
  const f = hero(G, 'fia'); if (!f) return; const F = liveE(G), al2 = hero(G, 'al'), g = hero(G, 'gren');
  f.bandCd -= dt; f.bold -= dt;
  if (G.ord.snipe) { f.it = null; return; } // 照你喊的做
  if (f.band > 0) { f.band -= dt; goTo(f, f.x, f.y); if (al2 && Math.random() < dt * 3.5) { al2.hp = Math.min(al2.mhp, al2.hp + 1); G.ev.push(['heal', al2, 1]); } if (f.band <= 0 || !al2) { f.band = 0; f.bandCd = 9; f.it = null; } return; }
  const O = [], slam = slamOn(G, f, isK(f, 'dodge') ? 0.7 : 0.25);
  if (slam) { const dx = f.x - slam.x, dy = f.y - slam.y, L = Math.hypot(dx, dy) || 1; O.push({ k: 'dodge', p: 95, x: slam.x + dx / L * (FOE.brute.aoe + 0.6 * T), y: slam.y + dy / L * (FOE.brute.aoe + 0.6 * T), re: 1 * T, on: () => { if (f.ev !== slam) { f.ev = slam; say(G, f, 'dodge'); } } }); }
  const aim = F.find(e => e.chan > 0 && e.tg === f && (isK(f, 'duck') || e.chanMax - e.chan > 0.3));
  if (aim && !(g && g.cov === aim && isK(g, 'cover') && dist(g, f) < 1.4 * T)) O.push({ k: 'duck', p: 85, ...coverSpot(f, aim), re: 0.6 * T, on: () => { if (f.duck !== aim) { f.duck = aim; say(G, f, 'duck'); } } });
  const near = nearest(f, F.filter(e => (e.id === 'minion' || e.id === 'brute') && dist(e, f) < (isK(f, 'retreat') ? 2.0 : 1.4) * T));
  if (near) { const dx = f.x - near.x, dy = f.y - near.y, L = Math.hypot(dx, dy) || 1; O.push({ k: 'retreat', p: 70, x: f.x + dx / L * 1.4 * T + (g ? (g.x - f.x) * 0.3 : 0), y: f.y + dy / L * 1.4 * T, re: 0.8 * T }); }
  if (al2 && f.bandCd <= 0 && (isK(f, 'band') || al2.hp < al2.mhp * 0.5) && !F.some(e => dist(e, al2) < 1.7 * T)) O.push({ k: 'band', p: 60, x: al2.x - 0.45 * T, y: al2.y, re: 0.3 * T });
  if (g && dist(f, g) > (isK(f, 'regroup') ? 2.4 : 3.4) * T) O.push({ k: 'regroup', p: 40, x: (f.x + g.x) / 2, y: (f.y + g.y) / 2 + 0.6 * T, re: 0.8 * T });
  const t = shootTarget(G, f);
  if (t) { // 射擊位置：現在射得到就不動；射不到一陣子才換位置
    if (los(f, t)) f.blind = 0; else f.blind = (f.blind || 0) + dt;
    let p = isK(f, 'shoot') && f.blind < 0.5 ? { x: f.it.x, y: f.it.y } : losSpot(f, { x: t.x, y: t.y });
    O.push({ k: 'shoot', p: 30, x: p.x, y: Math.max(p.y, f.bold > 0 ? 7.8 * T : 8.6 * T), re: 0.6 * T }); }
  O.sort((a, b) => b.p - a.p); decide(G, f, dt, O);
  if (isK(f, 'band') && al2 && dist(f, al2) < 0.75 * T) { f.band = 2.2; say(G, f, 'bandage'); G.ev.push(['bandage', f, al2]); }
  if ((f.t -= dt) <= 0) { const t = shootTarget(G, f); if (t && los(f, t) && dist(f, t) < HERO.fia.range && Math.hypot(f.gx - f.x, f.gy - f.y) < 0.6 * T) { f.t = HERO.fia.cd; G.ev.push(['atk', f, t]); fire(G, f, t, HERO.fia.atk, 'arrow', 16 * T, true); } else f.t = 0.15; }
}
const shootTarget = (G, f) => { const F = liveE(G);
  if (f.st && !f.st.dead && f.st.on && f.stT > G.t) return f.st; // 選了就盯一陣子
  const t = F.filter(e => e.id === 'archer' || e.id === 'scribe').sort((a, b) => (los(f, b) - los(f, a)) || a.hp - b.hp)[0] || F.sort((a, b) => a.hp - b.hp)[0];
  f.st = t; f.stT = G.t + 1.5; return t; };
function al(G, dt) {
  const a = hero(G, 'al'); if (!a) return; const F = liveE(G), g = hero(G, 'gren');
  // 怕：敵人靠近、被打、有人倒下都會加；葛倫在旁邊就慢慢定下來
  const close = F.filter(e => dist(e, a) < 2.2 * T).length; a.fear += (close * 28 - (g && dist(g, a) < 1.9 * T ? 22 : 6)) * dt; a.fear = clamp(a.fear, 0, 100);
  if (!a.scared && a.fear > 66) { a.scared = true; a.think = Math.min(a.think, 0.15); say(G, a, 'scared'); G.ev.push(['scared', a]); } else if (a.scared && a.fear < 35 && G.fireT <= 0) { a.scared = false; say(G, a, 'calm'); G.ev.push(['calm', a]); }
  if (G.fireT > 0) { a.it = null; goTo(a, a.x, a.y); return; }
  const O = [];
  // 怕到極點：葛倫沒在打架就躲到他身後，不然就縮到牆角（縮了就縮一陣子）
  if (a.scared) { const busy = g && F.some(e => (e.id === 'minion' || e.id === 'brute') && dist(e, g) < (isK(a, 'hide') ? 1.6 : 2.4) * T);
    if (g && !busy) { const e = nearest(g, F) || { x: g.x, y: g.y - T }, dx = g.x - e.x, dy = g.y - e.y, L = Math.hypot(dx, dy) || 1; O.push({ k: 'hide', p: 100, x: g.x + dx / L * 0.75 * T, y: g.y + dy / L * 0.75 * T, re: 0.5 * T }); }
    O.push({ k: 'corner', p: 99, x: (isK(a, 'corner') ? a.it.x : a.x) < CX ? B.x0 + 0.2 * T : B.x1 - 0.2 * T, y: B.y1, h: 2.5 }); }
  const slam = slamOn(G, a, isK(a, 'dodge') ? 0.7 : 0.25);
  if (slam) { const dx = a.x - slam.x, dy = a.y - slam.y, L = Math.hypot(dx, dy) || 1; O.push({ k: 'dodge', p: 90, x: slam.x + dx / L * (FOE.brute.aoe + 0.5 * T), y: slam.y + dy / L * (FOE.brute.aoe + 0.5 * T), re: 1 * T, on: () => { if (a.ev !== slam) { a.ev = slam; say(G, a, 'dodge'); } } }); }
  // 平常：站在後排、葛倫的斜後方，離近戰的敵人遠一點
  const bx = clamp((g ? g.x : CX) + 0.7 * T, CX - 1.0 * T, CX + 1.0 * T), by = Math.max(g ? g.y + 1.2 * T : 9.2 * T, 9.0 * T), m = nearest({ x: bx, y: by }, F.filter(e => e.id === 'minion' || e.id === 'brute'));
  if (m && dist(m, { x: bx, y: by }) < (isK(a, 'flee') ? 2.4 : 1.8) * T) { const dx = bx - m.x, dy = by - m.y, L = Math.hypot(dx, dy) || 1; O.push({ k: 'flee', p: 70, x: m.x + dx / L * 2 * T, y: m.y + dy / L * 2 * T, re: 0.8 * T }); }
  O.push({ k: 'support', p: 20, x: bx, y: by, re: 0.8 * T });
  decide(G, a, dt, O);
  if ((a.t -= dt) <= 0) { const t = F[Math.random() * F.length | 0]; if (!a.scared && t && dist(a, t) < HERO.al.range) { a.t = HERO.al.cd; G.ev.push(['atk', a, t]); fire(G, a, t, HERO.al.atk, 'bolt', 9 * T, true); } else a.t = 0.2; }
}
// ---------- 敵人 ----------
function foe(G, f, dt) {
  const D = FOE[f.id], g = hero(G, 'gren'), P = liveP(G), K = kids(G);
  if (f.weak > 0) f.weak -= dt;
  if (f.stun > 0) { f.stun -= dt; goTo(f, f.x, f.y); return; }
  // 選目標：擋下時全部衝著葛倫；骷髏找最近的，重兵找葛倫，遠程找血少的孩子
  if ((f.rt -= dt) <= 0 || !f.tg || f.tg.dead) { f.rt = 0.8;
    f.tg = G.guard > 0 && g ? g : f.id === 'minion' ? stickNear(f, P) : f.id === 'brute' ? g || nearest(f, P) : (f.chan > 0 && f.tg && !f.tg.dead ? f.tg : K.slice().sort((a, b) => a.hp - b.hp)[0] || g); }
  const t = f.tg; if (!t) return;
  if (f.chan > 0) { goTo(f, f.x, f.y); if ((f.chan -= dt) <= 0) bigMove(G, f); return; }
  if (D.every && (f.big -= dt) <= 0) { f.big = D.every; f.chan = D.aim || D.chan || D.wind; f.chanMax = f.chan;
    if (f.id !== 'brute') { f.tg = K.slice().sort((a, b) => a.hp - b.hp)[0] || g; if (f.id === 'scribe') { f.corpse = G.foes.find(c => c.dead && c.on && !c.raised && (c.id === 'minion' || c.id === 'archer')); f.curse = !f.corpse; } }
    G.ev.push(['tele', f]); if (f.tg && f.tg.id === 'al') f.tg.fear += 30; if (f.id === 'brute') { const a2 = hero(G, 'al'); if (a2 && dist(a2, f) < 3.5 * T) a2.fear += 20; }
    if (f.id === 'brute') { const a = liveE(G).find(e => (e.id === 'archer' || e.id === 'scribe') && !(e.chan > 0) && !(e.stun > 0)); if (a) { a.big = a.id === 'scribe' ? 0.15 : 0.55; G.ev.push(['both', f, a]); } }
    return; }
  if (f.id === 'minion' || f.id === 'brute') { if (dist(f, t) > D.reach + t.r) goTo(f, t.x, t.y); else goTo(f, f.x, f.y);
    if ((f.t -= dt) <= 0) { if (dist(f, t) < D.reach + t.r + 4) { f.t = D.cd; G.ev.push(['atk', f, t]); hurt(G, t, D.atk, f); } else f.t = 0.1; } }
  else { goTo(f, f.hx, f.hy); if ((f.t -= dt) <= 0) { const tt = P.filter(p => los(f, p)).sort((a, b) => (a.id === 'gren') - (b.id === 'gren') || a.hp - b.hp)[0] || t; f.t = D.cd; G.ev.push(['atk', f, tt]); fire(G, f, tt, D.atk, f.id === 'scribe' ? 'curse0' : 'arrow', 11 * T); } }
}
// 骷髏不會一直換人追：別人要近很多才換
const stickNear = (f, P) => { const n = nearest(f, P); return f.tg && !f.tg.dead && n && dist(f, n) > dist(f, f.tg) - 0.7 * T ? f.tg : n; };
function bigMove(G, f) {
  const D = FOE[f.id], g = hero(G, 'gren');
  if (f.id === 'brute') { G.ev.push(['slam', f]);
    if (G.guard > 0 && g && dist(g, f) < D.aoe + 0.4 * T) { G.stats.blocked++; f.stun = WEAK; f.weak = WEAK; G.ev.push(['blocked', f]); G.stop = 0.15; return; }
    let n = 0; for (const p of liveP(G)) if (dist(p, f) < D.aoe + p.r) { hurt(G, p, D.big, f, 'slam'); n++; } else G.ev.push(['escaped', p, f]);
    const a = hero(G, 'al'); if (a) a.fear += 25; G.stop = 0.1; G.ev.push(['slamHit', f, n]); return; }
  if (f.id === 'archer') { const t = f.tg && !f.tg.dead ? f.tg : g; G.ev.push(['volley', f, t]); if (t) fire(G, f, t, D.big, 'volley', 15 * T); return; }
  if (f.id === 'scribe') { const c = f.corpse && f.corpse.dead && !f.corpse.raised ? f.corpse : null;
    if (c) { c.dead = false; c.raised = true; c.hp = Math.round(c.mhp * 0.6); c.chan = 0; c.t = 1; c.big = 3; c.tg = null; G.ev.push(['raise', f, c]); return; }
    const t = f.tg && !f.tg.dead ? f.tg : g; G.ev.push(['curse', f, t]); if (t) fire(G, f, t, 5, 'curse', 9 * T); }
}
// ---------- 走路：往目標走、彼此推開、不穿過柱子 ----------
function move(G, dt) {
  const all = [...liveP(G), ...liveE(G)];
  for (const u of all) { const sp = (u.team === 'p' ? HERO[u.id].sp : FOE[u.id].sp) * (u.id === 'al' && u.scared ? 1.2 : 1), dx = u.gx - u.x, dy = u.gy - u.y, d = Math.hypot(dx, dy);
    // 到了就站好：被擠開一點點不會馬上走回去（不然會原地抖）
    if (u.arr) { if (d > 0.4 * T) u.arr = false; } else if (d < 0.1 * T) u.arr = true;
    u.moving = !u.arr; if (!u.arr) { const k = Math.min(1, sp * dt / d); u.x += dx * k; u.y += dy * k; } }
  // 彼此推開：慢慢推，不是一下彈開
  const kk = Math.min(1, dt * 10);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, m = a.r + b.r; if (d < m) { const p = (m - d) / 2 * kk, nx = dx / d, ny = dy / d; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p; } }
  for (const u of all) { for (const c of COVER) { const dx = u.x - c.x, dy = u.y - c.y, d = Math.hypot(dx, dy) || 0.01, m = c.r + u.r; if (d < m) { u.x = c.x + dx / d * m; u.y = c.y + dy / d * m; } } u.x = clamp(u.x, B.x0, B.x1); u.y = clamp(u.y, B.y0 - 0.5 * T, B.y1); }
}
