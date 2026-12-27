// 地圖和地形（純資料，不碰畫面）。座標單位＝3D 世界單位。
// 地圖只寫下半（自己這邊），上半用點對稱鏡射，兩邊條件一樣。小寫＝下半、大寫＝上半、o＝正中央
// 地形：gully 乾溝和 cliff 山壁走不過去，道路穿過的地方會自動留橋或山口；woods 密林走得慢，但躲得住人；stones 石陣站進去打得更痛、看得更遠
// 改完地圖跑 node maps.test.mjs，會檢查據點離地形夠不夠遠、每座據點走不走得到
const line = (k, w, ...pts) => ({ k, w, pts }), woods = (x, z, r) => ({ k: 'woods', x, z, r }), stones = (x, z, r = 4) => ({ k: 'stones', x, z, r });
export const MAPS = [
  { n: '灰燼谷', d: '路多，密林能藏人，中間的石陣誰站上去誰佔便宜', W: 32, H: 62,
    rows: [['h', 0, 51, 'home'], ['a', -12, 41, 'wood'], ['b', 12, 41, 'iron'], ['c', 0, 35, 'plain'], ['d', -25, 32, 'iron'], ['e', 25, 31, 'wood'], ['f', -11, 25, 'plain'], ['g', 11, 23, 'wood'], ['i', -25, 14, 'ruin'], ['j', -5, 13, 'iron'], ['k', 11, 9, 'plain'], ['l', 26, 13, 'plain'], ['m', -15, 2, 'wood']], mid: 'ruin',
    links: ['ha', 'hb', 'hc', 'ad', 'af', 'cf', 'cg', 'bg', 'be', 'di', 'fi', 'fj', 'gj', 'gk', 'el', 'kl', 'im', 'jm', 'jo', 'kM', 'lM'], relic: [-28, 3],
    land: [line('cliff', 1.8, [-16, 9.5], [-14, 17]), woods(-19, 23, 3.8), woods(19, 19.5, 4), stones(4, 17, 3.6)] },
  { n: '枯河道', d: '兩條乾溝把地切成三段，只有幾座橋過得去，守橋就是守家', W: 32, H: 62,
    rows: [['h', 0, 52, 'home'], ['a', -11, 42, 'wood'], ['b', 11, 42, 'iron'], ['c', -22, 34, 'plain'], ['d', 22, 34, 'wood'], ['e', 0, 34, 'plain'], ['f', -11, 27, 'iron'], ['g', 11, 26, 'plain'], ['i', -24, 22, 'ruin'], ['j', 23, 20.5, 'iron'], ['k', -13, 6, 'plain'], ['l', 13, 5, 'wood'], ['m', -26, 2, 'ruin']], mid: 'plain',
    links: ['ha', 'hb', 'ac', 'ae', 'be', 'bd', 'cf', 'ef', 'eg', 'dg', 'ci', 'dj', 'fk', 'gl', 'ko', 'lo', 'km', 'jM', 'kL'], relic: [0, 9],
    land: [line('gully', 2.4, [-34, 12], [-20, 13.5], [-8, 17], [4, 16], [14, 14.5], [24, 11], [34, 11.5]), woods(-14.5, 35, 3), woods(0, 9, 3), stones(0, 24, 3.4)] },
  { n: '環丘', d: '中間一圈山壁圍著遺跡，搶下山口就先升級；兩側密林可以繞路', W: 34, H: 60,
    rows: [['h', 0, 50, 'home'], ['a', -12, 41, 'iron'], ['b', 12, 41, 'wood'], ['c', 0, 35, 'plain'], ['d', -24, 33, 'wood'], ['e', 24, 33, 'iron'], ['f', -12, 27, 'plain'], ['g', 12, 27, 'plain'], ['i', -27, 18, 'plain'], ['j', 26, 17, 'ruin'], ['k', -8, 7, 'ruin'], ['l', -27, 4, 'wood'], ['m', 9, 8, 'iron']], mid: 'ruin',
    links: ['ha', 'hb', 'hc', 'ad', 'be', 'cf', 'cg', 'df', 'eg', 'di', 'ej', 'fk', 'gm', 'il', 'jL', 'ko', 'mo', 'kl', 'lJ', 'km'], relic: [0, 24],
    land: [line('cliff', 2, [-19, 5], [-17, 12], [-10, 17.5], [0, 19], [10, 17.5], [17, 12], [19, 5], [19, -5]), woods(-20, 23, 3.4), woods(19, 23.5, 3), stones(0, 12.5, 3)] },
];
// 舊的小地圖：不再開新局，只讓以前存到一半的那場接得回來（編號從 100 開始）
export const OLD = [
  { n: '灰燼谷', W: 24, H: 48,
    rows: [['h', 0, 37, 'home'], ['a', -9, 27.5, 'wood'], ['b', 9, 28, 'iron'], ['c', 0, 22, 'plain'], ['d', -17, 15, 'ruin'], ['e', -6.5, 10.5, 'iron'], ['f', 6.5, 12.5, 'wood'], ['g', 17, 16, 'plain'], ['m', -13, 1, 'wood']], mid: 'ruin',
    links: ['ha', 'hb', 'hc', 'ad', 'ae', 'ce', 'cf', 'bf', 'bg', 'dm', 'em', 'eo', 'fo', 'mo', 'gM', 'fM'], relic: [-20.5, 7] },
  { n: '枯河道', W: 24, H: 48,
    rows: [['h', 0, 37, 'home'], ['a', -8, 28, 'wood'], ['b', 8, 28, 'iron'], ['c', -15, 20, 'plain'], ['d', 15, 19, 'wood'], ['e', -16, 8, 'ruin'], ['f', 0, 15, 'plain'], ['g', 8, 8, 'iron']], mid: 'plain',
    links: ['ha', 'hb', 'ac', 'bd', 'ce', 'af', 'fg', 'dg', 'go', 'eG'], relic: [-19, -3] },
  { n: '環丘', W: 24, H: 48,
    rows: [['h', 0, 38, 'home'], ['a', -10, 30, 'iron'], ['b', 10, 30, 'wood'], ['c', 0, 25, 'plain'], ['d', -18, 20, 'wood'], ['e', 18, 20, 'iron'], ['f', -8, 14, 'plain'], ['g', 9, 13, 'plain'], ['i', -19, 6, 'plain'], ['j', -8, 2.5, 'ruin']], mid: 'ruin',
    links: ['ha', 'hb', 'hc', 'ad', 'be', 'cf', 'cg', 'di', 'df', 'eg', 'fj', 'gJ', 'jo', 'iE', 'ij'], relic: [0, 9] },
];
export const mapOf = i => i >= 100 ? OLD[i - 100] : MAPS[i];
export const MAX_W = Math.max(...MAPS.map(m => m.W)), MAX_H = Math.max(...MAPS.map(m => m.H));

// ---------- 幾何 ----------
const H2 = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function toSeg(p, a, b) { const vx = b.x - a.x, vz = b.z - a.z, t = clamp(((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz || 1), 0, 1), x = a.x + vx * t, z = a.z + vz * t; return { x, z, d: H2(p.x - x, p.z - z) }; }
const side = (a, b, p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
const segD = (p, q, a, b) => side(p, q, a) * side(p, q, b) < 0 && side(a, b, p) * side(a, b, q) < 0 ? 0 : Math.min(toSeg(p, a, b).d, toSeg(q, a, b).d, toSeg(a, p, q).d, toSeg(b, p, q).d);
export const offLine = (p, pts) => { let b = { d: 1e9 }; for (let i = 1; i < pts.length; i++) { const c = toSeg(p, pts[i - 1], pts[i]); if (c.d < b.d) b = c; } return b; };

// ---------- 目前這張地圖；換圖時由 useMap 換掉 ----------
export let SITES, EDGES, NEI, MAP = -1, W = 0, H = 0;
export let LINES = [], ZONES = [], BRIDGES = []; // LINES：地形原本的樣子（畫面用）；ZONES：密林和石陣；BRIDGES：道路過乾溝的地方
export let NODES = [], CLEAR = []; // 繞路用的落腳點，和它們兩兩之間通不通
export let BLOCK = []; // 真的擋路的一段一段，已經扣掉橋和山口
const GAP = 2.8; // 橋和山口：路的兩邊各留這麼寬
export function useMap(i) {
  if (MAP === i) return; MAP = i; const M = mapOf(i), flip = c => c === 'o' ? 'o' : c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase(); W = M.W; H = M.H;
  SITES = [...M.rows.map(([id, x, z, land]) => ({ id, x, z, land })), { id: 'o', x: 0, z: 0, land: M.mid }, ...M.rows.map(([id, x, z, land]) => ({ id: id.toUpperCase(), x: -x, z: -z, land }))];
  EDGES = [...new Set(M.links.flatMap(e => [e, [...e].map(flip).join('')].map(x => [...x].sort().join(''))))].map(e => [...e]);
  NEI = Object.fromEntries(SITES.map(s => [s.id, EDGES.filter(e => e.includes(s.id)).map(e => e[0] === s.id ? e[1] : e[0])]));
  const L = M.land || [], both = s => [s, s.pts ? { ...s, pts: s.pts.map(([x, z]) => [-x, -z]) } : { ...s, x: -s.x, z: -s.z }], at = id => SITES.find(s => s.id === id), roads = EDGES.map(e => e.map(at));
  ZONES = L.filter(s => !s.pts).flatMap(both); LINES = L.filter(s => s.pts).flatMap(both).map(s => ({ ...s, pts: s.pts.map(([x, z]) => ({ x, z })) }));
  BLOCK = []; for (const l of LINES) { // 沿著線每半格看一次：離路太近的地方就斷開
    let run = []; const end = () => { if (run.length > 1) BLOCK.push(...run.slice(1).map((b, i) => ({ k: l.k, w: l.w, a: run[i], b }))); run = []; };
    for (let i = 1; i < l.pts.length; i++) { const a = l.pts[i - 1], b = l.pts[i], n = Math.ceil(H2(b.x - a.x, b.z - a.z) * 2); let last = null;
      for (let j = i > 1 ? 1 : 0; j <= n; j++) { const p = { x: a.x + (b.x - a.x) * j / n, z: a.z + (b.z - a.z) * j / n }; if (roads.some(([u, v]) => toSeg(p, u, v).d < l.w + GAP)) { if (last) run.push(last); last = null; end(); } else if (!run.length || j === n) { run.push(p); last = null; } else last = p; } }
    end(); }
  BRIDGES = []; for (const l of LINES) if (l.k === 'gully') for (const [u, v] of roads) for (let i = 1; i < l.pts.length; i++) { const a = l.pts[i - 1], b = l.pts[i], s = side(a, b, u), t = side(a, b, v); if (s * t < 0 && side(u, v, a) * side(u, v, b) <= 0) { const k = s / (s - t), x = u.x + (v.x - u.x) * k, z = u.z + (v.z - u.z) * k, ang = Math.atan2(v.x - u.x, v.z - u.z), cut = Math.abs(Math.sin(ang - Math.atan2(b.x - a.x, b.z - a.z))); BRIDGES.push({ x, z, ang, len: (l.w * 2 + GAP * 2 * Math.sqrt(1 - cut * cut)) / cut + 1.6, w: GAP * 2 + .6 }); } }
  NODES = []; for (const s of BLOCK) for (const v of [s.a, s.b]) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, p = { x: v.x + Math.cos(a) * (s.w + 1), z: v.z + Math.sin(a) * (s.w + 1) }; if (Math.abs(p.x) <= W && Math.abs(p.z) <= H && !BLOCK.some(o => toSeg(p, o.a, o.b).d < o.w + .6) && !NODES.some(o => H2(o.x - p.x, o.z - p.z) < .8)) NODES.push(p); }
  CLEAR = NODES.map(a => NODES.map(b => !blocked(a, b)));
}
// 兩點之間的直線有沒有被地形擋住；cliffs＝只看山壁（箭射得過溝，射不過山）
export function blocked(p, q, cliffs = false) { for (const s of BLOCK) { const r = s.w - .3; if (cliffs && s.k !== 'cliff' || Math.max(p.x, q.x) < Math.min(s.a.x, s.b.x) - r || Math.min(p.x, q.x) > Math.max(s.a.x, s.b.x) + r || Math.max(p.z, q.z) < Math.min(s.a.z, s.b.z) - r || Math.min(p.z, q.z) > Math.max(s.a.z, s.b.z) + r) continue; if (segD(p, q, s.a, s.b) < r) return true; } return false; }
export function dry(p) { // 落在溝裡或山上的點，移到最近的邊上
  let o = p; for (let n = 0; n < 4; n++) { let hit = null; for (const s of BLOCK) { const c = toSeg(o, s.a, s.b); if (c.d < s.w - 1e-6 && (!hit || c.d - s.w < hit.d - hit.w)) hit = { ...c, w: s.w, s }; } if (!hit) return o;
    let dx = o.x - hit.x, dz = o.z - hit.z, d = H2(dx, dz); if (d < .01) { dx = hit.s.b.z - hit.s.a.z; dz = hit.s.a.x - hit.s.b.x; d = H2(dx, dz) || 1; if (o.z * dz < 0) { dx = -dx; dz = -dz; } } o = { x: clamp(hit.x + dx / d * (hit.w + .02), -W, W), z: clamp(hit.z + dz / d * (hit.w + .02), -H, H) }; } return o;
}
export const zone = (k, p) => { for (const s of ZONES) if (s.k === k && H2(s.x - p.x, s.z - p.z) < s.r) return true; return false; };
useMap(0);
