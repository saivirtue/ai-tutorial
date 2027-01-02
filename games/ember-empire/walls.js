// 城牆與繞路。牆是據點前面的一道弧形，面向對方的大篝火，背後留開口；只擋對方，自己人隨時能穿過（當作有門）。
// 隊伍走直線走不通時，會比較「繞過去」和「拆牆」哪個快。骷髏可以從牆上沒有火光的地方鑽過去。
// 地形（乾溝、山壁）也在這裡一起算：牆拆得掉，地形只能繞。
// 只用 S 裡的純資料，不用亂數，所以存檔和模擬都跟原本一樣。
import * as R from './rules.js';
import { NODES, CLEAR, blocked } from './maps.js';

export const WALL = { n: '城牆', wood: 30, iron: 20, time: 7, hp: 210, max: 3, mend: 3, r: 6.8, home: 9, half: 1.75 };
const BREAK = { axe: 5, horc: 4, shield: 1, hkeep: 1, hbone: 1, bow: .4, snuff: .5 }; // 拆牆倍率：巨斧最快
const H2 = Math.hypot;

// ---------- 幾何 ----------
function cross(p, q, a, b) { // 線段 pq 和 ab 有沒有交叉；有就回傳在 pq 上的位置 0～1
  const rx = q.x - p.x, rz = q.z - p.z, sx = b.x - a.x, sz = b.z - a.z, d = rx * sz - rz * sx; if (Math.abs(d) < 1e-9) return -1;
  const t = ((a.x - p.x) * sz - (a.z - p.z) * sx) / d, u = ((a.x - p.x) * rz - (a.z - p.z) * rx) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
}
function through(w, p, q) { let b = -1; for (let i = 1; i < w.pts.length; i++) { const t = cross(p, q, w.pts[i - 1], w.pts[i]); if (t >= 0 && (b < 0 || t < b)) b = t; } return b; }
const at = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
export function closest(w, p) { let b = null, bd = 1e9; for (let i = 1; i < w.pts.length; i++) { const a = w.pts[i - 1], c = w.pts[i], vx = c.x - a.x, vz = c.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz || 1))), o = { x: a.x + vx * t, z: a.z + vz * t }, d = R.dist(o, p); if (d < bd) { bd = d; b = o; } } return { ...b, d: bd }; }

// ---------- 蓋、拆 ----------
export const wallsOf = (S, own) => S.walls.filter(w => w.own === own);
export const wallAt = (S, id) => S.walls.find(w => w.site === id);
export const canWall = (S, own, id) => { const s = R.site(S, id); return s.own === own && s.linked && s.fire > 0 && s.busy <= 0 && !wallAt(S, id) && wallsOf(S, own).length < WALL.max; };
export function arc(own, s) { const c = own ? Math.PI / 2 : -Math.PI / 2, r = s.type === 'home' ? WALL.home : WALL.r; return Array.from({ length: 7 }, (_, i) => { const a = c + WALL.half * (i / 3 - 1); return { x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r }; }); }
export function buildWall(S, own, id) {
  const p = S.side[own]; if (!canWall(S, own, id) || p.wood < WALL.wood || p.iron < WALL.iron) return false;
  p.wood -= WALL.wood; p.iron -= WALL.iron; const w = { id: S.nid++, own, site: id, pts: arc(own, R.site(S, id)), hp: WALL.hp, max: WALL.hp, busy: WALL.time, hurt: -9 };
  S.walls.push(w); S.wrev++; S.ev.push({ t: 'wall', at: S.t, own, id }); return true;
}
export function wallStep(S, dt) {
  let n = S.walls.length; if (!n) return;
  for (const w of S.walls) {
    if (w.busy > 0 && (w.busy -= dt) <= 0) { S.wrev++; S.ev.push({ t: 'walled', at: S.t, own: w.own, id: w.site }); }
    if (S.t - w.hurt > 6) w.hp = Math.min(w.max, w.hp + WALL.mend * dt);
    const s = R.site(S, w.site); if (s.own !== w.own || s.fire <= 0) w.hp = 0; // 據點熄了，牆就倒
    if (w.hp <= 0) S.ev.push({ t: 'breach', at: S.t, own: w.own, id: w.site, broke: s.own === w.own && s.fire > 0, ...mid(w) });
  }
  S.walls = S.walls.filter(w => w.hp > 0); if (S.walls.length !== n) S.wrev++;
}
export const mid = w => ({ x: w.pts[3].x, z: w.pts[3].z });

// ---------- 走路 ----------
const stops = (S, own) => S.walls.filter(w => w.own !== own && w.busy <= 0);
const slips = (S, q, w, p) => S.fac[q.own] === 'bone' && !R.inLight(S, w.own, p); // 骷髏從暗處鑽過去
export function parted(S, q, e) { // 兩個人中間隔著 q 過不去的牆
  for (const w of S.walls) if (w.own !== q.own && w.busy <= 0) { const t = through(w, q, e); if (t >= 0 && !slips(S, q, w, at(q, e, t))) return w; } return null;
}
export const might = q => { const U = R.UNIT[q.k]; return U.dps * (BREAK[q.k] || 1) * (.5 + .5 * q.hp / q.max); };
function route(S, q, g, B) { // 在牆的轉角旁邊放幾個落腳點，找最快的走法；穿牆要加上拆牆的時間
  const crew = S.squads.reduce((n, o) => n + (o.own === q.own && o.hp > 0 && R.dist(o, q) < 9 ? might(o) : 0), 0) || 1, sp = R.UNIT[q.k].speed, N = [{ x: q.x, z: q.z }, g];
  for (const w of B) w.pts.forEach((v, i) => { // 每個轉角的兩側各一點，兩端再加一點繞過去用
    const o = w.pts[i - 1] || v, e = w.pts[i + 1] || v, l = R.dist(o, e) || 1, dx = (e.x - o.x) / l * 1.6, dz = (e.z - o.z) / l * 1.6, k = o === v ? .25 : e === v ? -.25 : 0; // 兩端的點往牆裡縮一點，才不會剛好從牆角擦過去
    for (const [x, z] of [[-dz + dx * k, dx + dz * k], [dz + dx * k, -dx + dz * k], o === v ? [-dx, -dz] : e === v ? [dx, dz] : [0, 0]]) if (x || z) { const n = { x: v.x + x, z: v.z + z }; if (Math.abs(n.x) <= R.W && Math.abs(n.z) <= R.H) N.push(n); }
  });
  const m = N.length; N.push(...NODES); // 後面這一段是地形的落腳點，彼此通不通早就算好了
  const cost = (i, j) => { const a = N[i], b = N[j]; if (i >= m && j >= m ? !CLEAR[i - m][j - m] : blocked(a, b)) return 1e6; let c = R.dist(a, b); for (const w of B) { const t = through(w, a, b); if (t >= 0 && !slips(S, q, w, at(a, b, t))) c += 3 + w.hp / crew * sp; } return c; };
  const D = N.map(() => 1e9), P = N.map(() => -1), done = N.map(() => false); D[0] = 0;
  for (;;) { let i = -1; for (let j = 0; j < N.length; j++) if (!done[j] && (i < 0 || D[j] < D[i])) i = j; if (i === 1) break; done[i] = true; for (let j = 0; j < N.length; j++) if (!done[j] && D[i] + R.dist(N[i], N[j]) < D[j]) { const d = D[i] + cost(i, j); if (d < D[j]) { D[j] = d; P[j] = i; } } }
  const L = []; for (let i = 1; i > 0; i = P[i]) L.unshift({ x: N[i].x, z: N[i].z }); return { L, cost: D[1] };
}
// 走向 g：回傳下一步要去的點，或要先拆的牆
export function nav(S, q, g) {
  const B = stops(S, q.own), open = (a, b) => !blocked(a, b) && !(B.length && parted(S, { ...q, x: a.x, z: a.z }, b));
  let n = q.nav; if (open(q, g)) { q.nav = null; return { p: g }; }
  if (!n || n.rev !== S.wrev || S.t > n.t || H2(n.x - g.x, n.z - g.z) > 1.5) n = q.nav = { x: g.x, z: g.z, rev: S.wrev, t: S.t + 2, L: route(S, q, g, B).L };
  while (n.L.length > 1 && R.dist(q, n.L[0]) < (open(q, n.L[1]) ? 1.6 : .4)) n.L.shift();
  const p = n.L[0], w = B.length && parted(S, q, p); if (w && closest(w, q).d < Math.min(R.UNIT[q.k].range, 5)) return { p, w }; return { p };
}
export function hitWall(S, q, w, temper) { const c = closest(w, q); q.act = 'hit'; q.foe = 0; q.face = Math.atan2(c.x - q.x, c.z - q.z); if (q.cd > 0) return; q.cd = 1; if (S.t - w.hurt > 6) S.ev.push({ t: 'ram', at: S.t, own: w.own, id: w.site, x: c.x, z: c.z }); w.hurt = S.t; w.hp -= might(q) * temper * (S.form?.[q.own]?.[q.k] === 'ram' ? 2 : 1); q.ram = S.t; if (w.hp <= 0) S.side[q.own].stat.wall = (S.side[q.own].stat.wall || 0) + 1; }
export const detour = (S, q, g) => { const B = stops(S, q.own); return blocked(q, g) || (B.length && parted(S, q, g)) ? route(S, q, g, B).cost - R.dist(q, g) : 0; };
