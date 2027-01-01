// 餘燼帝國・快戰：規則（純資料，不碰畫面；瀏覽器和 node 共用）
// 一張地圖一個畫面看完。每邊四隊，搶中間三座火台，佔多數就集火，滿了自動燒對方的大篝火。
// 0＝玩家（下方）、1＝電腦（上方）。地形沿用 maps.js：把這張小地圖加在清單最後面，不動原本三張。
import * as M from '../maps.js';

const ID = M.MAPS.length;
M.MAPS.push({ n: '快戰', d: '', W: 15, H: 20,
  rows: [['h', 0, 17, 'home'], ['l', -7.5, 9.5, 'plain'], ['r', 7.5, 9.5, 'plain'], ['p', -9.5, 2, 'plain']], mid: 'plain',
  links: ['hl', 'hr', 'lp', 'lo', 'ro', 'rP'], relic: [0, 0], land: [{ k: 'cliff', w: 1.3, pts: [[-18, 10], [18, 10]] }] }); // 一道山，只有兩個山口，據點就蓋在山口上
export const useField = () => M.useMap(ID); useField();

export const UNIT = { // 盾剋弓、弓剋斧、斧剋盾（跟大地圖一樣）
  shield: { n: '盾兵', hp: 270, dps: 9.5, range: 1.9, speed: 2.7, beats: 'bow', d: '耐打，剋弩手' },
  bow: { n: '弩手', hp: 165, dps: 12, range: 6, speed: 2.8, beats: 'axe', d: '打得遠，剋巨斧' },
  axe: { n: '巨斧', hp: 205, dps: 14, range: 1.9, speed: 2.8, beats: 'shield', d: '拆據點快一倍，剋盾兵' },
  hero: { n: '英雄', hp: 290, dps: 13, range: 2.2, speed: 2.9, d: '佔火台快一倍' },
};
export const KINDS = ['shield', 'bow', 'axe', 'hero'], HERO = { keep: '燭婆婆', bone: '無燈王', orc: '裂山' };
export const FAC = { keep: '守火人', bone: '骷髏', orc: '獸人' };
export const C = {
  hits: 4, charge: 32, rush: 1.6, // 大篝火挨幾下就滅；佔兩座時集滿要幾秒；三座全佔快多少
  cap: 6, capR: 3.3, // 一隊從沒人佔到佔下來要幾秒
  build: 4, postHp: 190, postR: 3.4, healR: 4.2, shotR: 5.6, shot: 10, heal: .18, feed: .3, homeHeal: .14,
  // feed：每座據點讓集火快多少（沒有這個，模擬裡不蓋據點反而比較會贏）
  weak: .25, back: 14, limit: 300, fly: 1.7, edge: 1.6,
};
export const MEMBERS = { shield: 5, bow: 5, axe: 5, hero: 1 };
export const members = q => q.hp <= 0 ? 0 : Math.max(1, Math.ceil(q.hp / q.max * MEMBERS[q.k]));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
export const site = (S, id) => S.sites[S.idx[id]], squad = (S, id) => S.squads.find(q => q.id === id), homeOf = own => own ? 'H' : 'h';
const say = (S, t, o = {}) => S.ev.push({ t, ...o });

export function newGame(seed = 1, fac = ['keep', 'bone'], o = {}) {
  useField();
  const kind = { h: 'home', H: 'home', p: 'fire', o: 'fire', P: 'fire' };
  const S = { t: 0, seed: seed >>> 0, fac, over: null, ev: [], shots: [], strikes: [], late: false, power: o.power || [1, 1],
    sites: M.SITES.map(s => ({ id: s.id, x: s.x, z: s.z, k: kind[s.id] || 'spot', own: s.id === 'h' ? 0 : s.id === 'H' ? 1 : -1, cap: 0, hp: 0, build: 0, by: -1, hurt: -9, cd: 0 })),
    side: [0, 1].map(() => ({ hits: C.hits, charge: 0, stat: { kill: 0, cap: 0, post: 0, fire: 0 } })), squads: [] };
  S.idx = Object.fromEntries(S.sites.map((s, i) => [s.id, i]));
  for (const own of [0, 1]) KINDS.forEach((k, i) => { const p = nest(S, own, i), u = UNIT[k]; S.squads.push({ id: own * 4 + i + 1, own, slot: i, k, fac: fac[own], x: p.x, z: p.z, hp: u.hp, max: u.hp, to: { ...p }, at: homeOf(own), foe: 0, act: 'idle', face: own ? 0 : Math.PI, mode: 'go', keep: null, hurt: -9, cd: 0, dead: 0, path: null, pt: 0 }); });
  return S;
}
const nest = (S, own, i) => { const h = site(S, homeOf(own)), f = own ? -1 : 1; return { x: h.x + f * [-4.6, -6.9, 4.6, 6.9][i], z: h.z + f * [-.6, 1.4, -.6, 1.4][i] }; };

// 派隊伍去：據點、火台、大篝火用 id，空地用座標。自己會避開隊友已經站的位置
export function order(S, own, ids, to) {
  for (const id of ids) { const q = squad(S, id); if (!q || q.own !== own || q.dead > 0) continue;
    q.at = typeof to === 'string' ? to : null; q.to = q.at ? { ...pos(S, q, q.at) } : { ...M.dry({ x: cl(to.x, -M.W + 1, M.W - 1), z: cl(to.z, -M.H + 1, M.H - 1) }) }; q.mode = 'go'; q.keep = null; q.path = null; q.pt = 0; q.foe = 0; }
}
const SPOT = [[-1.5, .7], [1.5, .7], [-1.5, -1.3], [1.5, -1.3]];
function pos(S, q, id) { const s = site(S, id); if (s.k === 'home' && s.own === q.own) return nest(S, q.own, q.slot); const f = q.own ? -1 : 1, [x, z] = SPOT[q.slot], k = s.k === 'home' ? 3 : 1; return { x: s.x + f * x * k, z: s.z + f * z * k }; }
export const ready = (S, own) => S.sites.filter(s => s.k === 'fire' && s.own === own).length;
export const canBuild = (S, id) => site(S, id).k === 'spot';

// ---------- 走路：一格一單位的小地圖，繞過山；對方的據點擋在山口，硬闖比繞路貴 ----------
const GW = M.W * 2 + 1, GH = M.H * 2 + 1, cell = p => Math.round(cl(p.x + M.W, 0, GW - 1)) + Math.round(cl(p.z + M.H, 0, GH - 1)) * GW, at = i => ({ x: i % GW - M.W, z: (i / GW | 0) - M.H });
const WALLED = Array.from({ length: GW * GH }, (_, i) => M.BLOCK.some(s => M.offLine(at(i), [s.a, s.b]).d < s.w + .45));
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
const FIELD = new Map(); // 從目的地往外算一次，同一個目的地、同樣的據點就重複用
function field(goal, bad) {
  const key = goal + '|' + bad.map(s => s.id).join(''); let F = FIELD.get(key); if (F) return F; if (FIELD.size > 300) FIELD.clear();
  const D = new Float32Array(GW * GH).fill(1e9), P = new Int32Array(GW * GH).fill(-1), B = [[goal]]; D[goal] = 0;
  for (let b = 0; b < B.length; b++) for (const i of B[b] || []) { if (D[i] * 2 + .01 < b) continue; const x = i % GW, z = i / GW | 0; // 距離每半格一桶，由近到遠
    for (const [dx, dz, w] of NB) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= GW || nz >= GH) continue; const j = nx + nz * GW; if (WALLED[j]) continue; const p = at(j), c = D[i] + w * (bad.some(s => dist(s, p) < C.postR) ? 4 : 1); if (c < D[j] - 1e-4) { D[j] = c; P[j] = i; (B[c * 2 | 0] ||= []).push(j); } } }
  for (let i = 0; i < D.length; i++) if (WALLED[i]) for (const [dx, dz] of NB) { const nx = i % GW + dx, nz = (i / GW | 0) + dz; if (nx < 0 || nz < 0 || nx >= GW || nz >= GH) continue; const j = nx + nz * GW; if (!WALLED[j] && D[j] + 1 < D[i]) { D[i] = D[j] + 1; P[i] = j; } } // 貼著山的人也走得出來
  FIELD.set(key, P); return P;
}
function route(S, own, a, b) {
  const bad = S.sites.filter(s => s.k === 'spot' && s.own === 1 - own); if (!M.blocked(a, b) && !bad.some(s => M.offLine(s, [a, b]).d < C.postR)) return [b];
  const P = field(cell(b), bad), L = []; for (let i = cell(a); i >= 0 && L.length < 200; i = P[i]) L.push(at(i)); L.push(b);
  let i = 0, j = L.length - 1; while (j > 1 && (M.blocked(a, L[j]) || bad.some(s => M.offLine(s, [a, L[j]]).d < C.postR - .1))) j--; return L.slice(j); // 直接走到看得見的最遠一格
}

// ---------- 每一步 ----------
export const live = q => q.dead <= 0;
export const mult = (a, b) => UNIT[a.k].beats === b.k ? 1.6 : 1;
function hit(S, q, d, by) { q.hp -= d; q.hurt = S.t; if (by) q.last = by.id; if (q.hp <= 0) { q.hp = 0; q.dead = C.back; q.foe = 0; q.act = 'idle'; S.side[1 - q.own].stat.kill++; say(S, 'down', { q: q.id, own: q.own, x: q.x, z: q.z }); } }
export function step(S, dt) {
  if (S.over) return; S.t += dt;
  const L = S.squads.filter(live);
  // 火台：只有一邊的人站著才會變色；兩邊都在就停住
  for (const s of S.sites) if (s.k === 'fire') {
    const n = [0, 1].map(o => L.filter(q => q.own === o && q.mode !== 'back' && dist(q, s) < C.capR).reduce((a, q) => a + (q.k === 'hero' ? 2 : 1), 0)); s.n = n; s.war = n[0] > 0 && n[1] > 0;
    if (!!n[0] !== !!n[1]) { const o = n[0] ? 0 : 1, f = o ? -1 : 1, v = (.6 + .4 * Math.min(3, n[o])) / C.cap; s.cap = cl(s.cap + f * v * dt, -1, 1); if (s.own >= 0 && s.own !== o && s.cap * f >= 0) { s.own = -1; say(S, 'out', { s: s.id, own: 1 - o }); } if (s.own !== o && s.cap * f >= 1) { s.own = o; S.side[o].stat.cap++; say(S, 'cap', { s: s.id, own: o }); } }
    else if (!n[0]) { const g = s.own < 0 ? 0 : s.own ? -1 : 1; s.cap += cl(g - s.cap, -dt / 12, dt / 12); } }
  // 據點：站著就會蓋；蓋好的幫自己人補兵，也會射敵人
  for (const s of S.sites) if (s.k === 'spot') {
    if (s.own < 0) { const near = [0, 1].map(o => L.filter(q => q.own === o && q.at === s.id && q.act !== 'hit' && dist(q, s) < 2.9).length), o = near[0] && !near[1] ? 0 : near[1] && !near[0] ? 1 : -1;
      if (o >= 0 && !L.some(q => q.own !== o && dist(q, s) < 4)) { if (s.by !== o) { s.by = o; s.build = 0; } s.build += dt * (near[o] > 1 ? 1.5 : 1); if (s.build >= C.build) { Object.assign(s, { own: o, hp: C.postHp, build: 0, by: -1, hurt: -9 }); S.side[o].stat.post++; say(S, 'built', { s: s.id, own: o }); } } else if (!near[0] && !near[1]) s.build = Math.max(0, s.build - dt); continue; }
    s.cd -= dt; if (s.cd <= 0) { const t = L.filter(q => q.own !== s.own && dist(q, s) < C.shotR).sort((a, b) => dist(a, s) - dist(b, s))[0]; if (t) { s.cd = 1; S.shots.push({ s: s.id, to: t.id, own: s.own }); hit(S, t, C.shot * S.power[s.own]); } }
    if (S.t - s.hurt > 6) s.hp = Math.min(C.postHp, s.hp + dt * 6); }
  for (const q of S.squads) unit(S, q, dt);
  // 隊伍之間不要疊在一起
  const A = S.squads.filter(live); for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], d = dist(a, b), r = a.own === b.own ? 2.3 : 1.7; if (d < r) { const k = (r - d) * Math.min(1, dt * 4) / 2, x = d > .01 ? (a.x - b.x) / d : 1, z = d > .01 ? (a.z - b.z) / d : 0; put(a, a.x + x * k, a.z + z * k); put(b, b.x - x * k, b.z - z * k); } }
  // 集火
  if (!S.late && S.t >= C.limit) { S.late = true; say(S, 'late'); }
  for (const o of [0, 1]) { const n = ready(S, o), p = S.side[o]; if (n < 2) continue; p.charge += dt / C.charge * (n > 2 ? C.rush : 1) * (1 + C.feed * S.sites.filter(s => s.k === 'spot' && s.own === o).length) * (S.late ? C.edge : 1); if (p.charge >= 1) { p.charge = 0; p.stat.fire++; S.strikes.push({ own: o, t: 0, from: S.sites.filter(s => s.k === 'fire' && s.own === o).map(s => s.id) }); say(S, 'fire', { own: o }); } }
  for (const k of S.strikes) { k.t += dt; if (k.t >= C.fly && !k.done) { k.done = true; const v = S.side[1 - k.own]; v.hits--; say(S, 'burn', { own: k.own, left: v.hits });
    if (v.hits <= 0) { S.over = { win: k.own, t: S.t, why: 'burn' }; say(S, 'end'); return; } } }
  S.strikes = S.strikes.filter(k => !k.done);
  if (S.late && !S.strikes.length && S.side[0].hits !== S.side[1].hits) { S.over = { win: S.side[0].hits > S.side[1].hits ? 0 : 1, t: S.t, why: 'time' }; say(S, 'end'); }
}
function put(q, x, z) { const p = M.dry({ x: cl(x, -M.W, M.W), z: cl(z, -M.H, M.H) }); q.x = p.x; q.z = p.z; }
export const havens = (S, own) => S.sites.filter(s => s.own === own && (s.k === 'home' || s.k === 'spot'));
const haven = (S, q) => havens(S, q.own).filter(s => s.k === 'home' || !S.squads.some(e => live(e) && e.own !== q.own && dist(e, s) < 5)).sort((a, b) => dist(a, q) - dist(b, q))[0];
function unit(S, q, dt) {
  const u = UNIT[q.k];
  if (q.dead > 0) { q.dead -= dt; if (q.dead <= 0) { const p = nest(S, q.own, q.slot); Object.assign(q, { hp: q.max, dead: 0, x: p.x, z: p.z, to: { ...p }, at: homeOf(q.own), mode: 'go', keep: null, foe: 0, path: null, hurt: -9 }); say(S, 'back', { q: q.id, own: q.own }); } return; }
  const calm = S.t - q.hurt > 1.5, h = havens(S, q.own).find(s => dist(s, q) < (s.k === 'home' ? 8.5 : C.healR)); q.mend = false;
  if (h && calm && q.hp < q.max) { q.hp = Math.min(q.max, q.hp + q.max * (h.k === 'home' ? C.homeHeal : C.heal) * dt); q.mend = true; }
  // 快輸了自己退；補滿了自己回原本的崗位
  if (q.mode !== 'back' && q.hp < q.max * C.weak && !(h && h.k === 'home')) { const s = haven(S, q); q.keep = { at: q.at, to: { ...q.to } }; q.mode = 'back'; q.at = s.id; q.to = pos(S, q, s.id); q.path = null; q.pt = 0; say(S, 'weak', { q: q.id, own: q.own }); }
  if (q.mode === 'back') { const s = site(S, q.at); if (s.own !== q.own) { const n = haven(S, q); q.at = n.id; q.to = pos(S, q, n.id); q.path = null; q.pt = 0; } if (q.hp >= q.max) { const k = q.keep; q.mode = 'go'; q.keep = null; if (k) { q.at = k.at; q.to = k.to; q.path = null; q.pt = 0; say(S, 'full', { q: q.id, own: q.own }); } } }
  const E = S.squads.filter(e => live(e) && e.own !== q.own), run = q.mode === 'back' && dist(q, q.to) > 1.5, far = dist(q, q.to), home = q.at && site(S, q.at).own === q.own && far > 4;
  const see = u.range > 3 ? u.range + .8 : far < 6 ? 6.2 : 3.6; // 路上只打擋路的，到了才主動去打
  let t = run ? null : E.filter(e => { const d = dist(e, q); return d < (home ? 2.4 : see) && (d <= u.range || dist(e, q.to) < 7.5 || d < 2.6) && !M.blocked(q, e, true); }).sort((a, b) => dist(a, q) - (mult(q, a) > 1 ? 1.5 : 0) - dist(b, q) + (mult(q, b) > 1 ? 1.5 : 0))[0];
  if (t && u.range > 3 && far > 5 && dist(t, q) > 3.6 && dist(t, q.to) > 7.5) t = null;
  q.cd -= dt;
  if (t) { q.foe = t.id; const d = dist(t, q); q.face = Math.atan2(t.x - q.x, t.z - q.z); if (d > u.range) { walk(S, q, t, dt, u.speed); q.act = 'run'; return; } q.act = 'hit'; if (q.cd <= 0) { q.cd = .5; if (u.range > 3) S.shots.push({ from: q.id, to: t.id, own: q.own }); hit(S, t, u.dps * .5 * mult(q, t) * S.power[q.own] * (.55 + .45 * q.hp / q.max), q); } return; }
  q.foe = 0;
  // 對方的據點：派去拆，或擋在路上
  const P = S.sites.find(s => s.k === 'spot' && s.own === 1 - q.own && (q.at === s.id ? dist(s, q) < Math.max(C.postR, u.range) : dist(s, q) < C.postR + .1 && far > .6 && ahead(q, s)));
  if (P) { q.face = Math.atan2(P.x - q.x, P.z - q.z); q.act = 'hit'; q.raze = P.id; if (q.cd <= 0) { q.cd = .5; if (u.range > 3) S.shots.push({ from: q.id, at: P.id, own: q.own }); P.hp -= u.dps * .5 * (q.k === 'axe' ? 2 : 1) * S.power[q.own]; P.hurt = S.t; if (P.hp <= 0) { Object.assign(P, { own: -1, hp: 0, build: 0, by: -1 }); say(S, 'razed', { s: P.id, own: 1 - q.own }); } } return; }
  q.raze = null;
  if (far > .35) { walk(S, q, q.to, dt, u.speed * (q.mode === 'back' ? 1.15 : 1)); q.act = 'run'; } else { const s = q.at && site(S, q.at); q.act = s && s.k === 'spot' && s.own < 0 && s.by === q.own ? 'work' : 'idle'; }
}
const ahead = (q, s) => { const n = q.path?.[0] || q.to; return (n.x - q.x) * (s.x - q.x) + (n.z - q.z) * (s.z - q.z) > 0; };
function walk(S, q, to, dt, v) {
  q.pt -= dt; if (!q.path || q.pt <= 0 || q.goal !== to && to !== q.to) { q.path = route(S, q.own, q, to); q.pt = .8; q.goal = to; }
  let n = q.path[0]; while (q.path.length > 1 && dist(q, n) < .5) { q.path.shift(); n = q.path[0]; }
  const dx = n.x - q.x, dz = n.z - q.z, d = Math.hypot(dx, dz); if (d < .01) return; const k = Math.min(d, v * dt); q.face = Math.atan2(dx, dz); put(q, q.x + dx / d * k, q.z + dz / d * k);
}
// 給畫面看的一句話：這隊現在在做什麼
export function doing(S, q) {
  if (q.dead > 0) return ['dead', `${Math.ceil(q.dead)} 秒後回來`]; if (q.mode === 'back') return ['mend', q.mend ? '補兵中' : '撤退']; if (q.raze && q.act === 'hit') return ['fight', '拆據點']; if (q.act === 'hit') return ['fight', '打鬥中']; if (q.act === 'run') return ['go', '前進中']; if (q.act === 'work') return ['work', '蓋據點'];
  const s = q.at && site(S, q.at); if (q.mend) return ['mend', '補兵中']; if (s?.k === 'fire' && s.own !== q.own) return ['work', '佔領中']; if (!s || s.k !== 'home') return ['hold', '守著']; return ['free', '待命'];
}
