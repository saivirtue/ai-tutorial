// 餘燼帝國：規則（純資料，不碰畫面；瀏覽器和 node 都能跑，模擬用同一份）
// 陣營 0＝守火人（玩家）、1＝骷髏。座標單位＝3D 世界單位，時間單位＝秒。
// 狀態 S 只放純資料（用 id 互相指），所以可以直接 JSON 存檔。

export const W = 24, H = 48; // 地圖半寬、半高
const rows = [ // 上半用點對稱鏡射，兩邊條件一樣
  ['h', 0, 37, 'home'], ['a', -9, 27.5, 'wood'], ['b', 9, 28, 'iron'], ['c', 0, 22, 'plain'],
  ['d', -17, 15, 'ruin'], ['e', -6.5, 10.5, 'iron'], ['f', 6.5, 12.5, 'wood'], ['g', 17, 16, 'plain'], ['m', -13, 1, 'wood'],
];
export const SITES = [...rows.map(([id, x, z, land]) => ({ id, x, z, land })), { id: 'o', x: 0, z: 0, land: 'ruin' },
  ...rows.map(([id, x, z, land]) => ({ id: id.toUpperCase(), x: -x, z: -z, land }))];
const half = ['ha', 'hb', 'hc', 'ad', 'ae', 'ce', 'cf', 'bf', 'bg', 'dm', 'em', 'eo', 'fo', 'mo', 'gM', 'fM'];
export const EDGES = [...new Set(half.flatMap(e => {
  const m = [...e].map(c => c === 'o' ? 'o' : c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()).join('');
  return [e, m].map(x => [...x].sort().join(''));
}))].map(e => [...e]);
export const NEI = Object.fromEntries(SITES.map(s => [s.id, EDGES.filter(e => e.includes(s.id)).map(e => e[0] === s.id ? e[1] : e[0])]));

export const LAND = { home: '大篝火', wood: '樹林', iron: '鐵礦', ruin: '遺跡', plain: '空地' };
export const POST = {
  lumber: { n: '伐木場', d: '生產木柴，蓋在樹林邊產量加倍' },
  forge: { n: '鐵匠鋪', d: '生產鐵，蓋在鐵礦邊產量加倍' },
  barracks: { n: '兵營', d: '可以在這裡練兵，練得更快，隊伍上限 +1' },
  tower: { n: '瞭望塔', d: '照得更遠，會射擊靠近的敵人，火也比較耐滅' },
};
export const UNIT = {
  shield: { n: '盾兵', d: '擋得住弩箭，怕巨斧', hp: 170, dps: 8, range: 1.8, speed: 2.5, wood: 10, iron: 35, time: 11, beats: 'bow' },
  bow: { n: '弩手', d: '遠遠射倒巨斧，怕盾兵', hp: 95, dps: 10.5, range: 7, speed: 2.7, wood: 20, iron: 30, time: 11, beats: 'axe' },
  axe: { n: '巨斧', d: '劈開盾兵，怕弩箭', hp: 130, dps: 12, range: 1.9, speed: 2.7, wood: 10, iron: 40, time: 12, beats: 'shield' },
  snuff: { n: '熄火隊', d: '只有他們能滅掉據點的火；走得慢、很脆弱', hp: 100, dps: 3, range: 3, speed: 2.2, wood: 20, iron: 35, time: 13, quench: 11 },
};
export const AGE = [
  { n: '橙火', cost: 0 },
  { n: '藍焰', cost: 45, opts: { long: ['長明', '火更耐滅，長夜裡幾乎不縮小'], temper: ['淬火', '所有隊伍的攻擊提高四分之一'] } },
  { n: '白焰', cost: 100, opts: { blaze: ['燎原', '每一座據點都會灼傷走進火光的敵人'], heir: ['薪傳', '練兵便宜四成、快一倍，隊伍上限 +2'] } },
];
export const GROW_T = 24; // 升級時火變暗的時間
export const TRAIT = {
  hot: { n: '衝動', d: '打得兇，但會追過頭' },
  careful: { n: '謹慎', d: '快撐不住時會自己退回火邊' },
  kind: { n: '護短', d: '看到隊友被打會跑去幫忙' },
  greedy: { n: '愛撿', d: '看到地上的餘燼就想撿，撿得也比較多' },
};
const NAMES = ['阿燧', '小灰', '老秦', '柚子', '鐵蘭', '石頭', '半夏', '大寶', '青禾', '麻雀', '長生', '阿桑', '火旺', '白露', '七郎', '豆芽', '阿嶽', '冬至'];
const BONES = ['碎顎', '空眼', '九指', '枯枝', '啞鈴', '斷釘', '白灰', '長影', '無面', '冷鍋', '裂盔', '老骨'];

export const FIRST_NIGHT = 150, DAY = 125, NIGHT = 32, WARN = 12;
export const BUILD_T = 7, FADE = 540;
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const site = (S, id) => S.sites[S.idx[id]];
export const squad = (S, id) => S.squads.find(q => q.id === id);
const rnd = S => { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; };
const say = (S, t, o = {}) => S.ev.push({ t, at: S.t, ...o }); // 給畫面、聲音和遊玩紀錄用的事件

export function newGame(seed = 1, diff = 1) {
  const S = {
    v: 1, seed: seed >>> 0, t: 0, diff, over: null, nid: 1, ev: [], cyc: { night: false, next: FIRST_NIGHT, n: 0, warned: false }, uses: [[], []],
    sites: SITES.map(s => ({ id: s.id, x: s.x, z: s.z, land: s.land, own: -1, type: null, fire: 0, linked: false, busy: 0, hurt: 0, loot: s.land === 'ruin' ? 25 : 0, queue: [], cd: 0 })),
    idx: Object.fromEntries(SITES.map((s, i) => [s.id, i])),
    squads: [], workers: [], piles: [], shadows: [], shots: [],
    relics: [{ id: 'r1', x: -20.5, z: 7, hx: -20.5, hz: 7, by: 0, home: -1 }, { id: 'r2', x: 20.5, z: -7, hx: 20.5, hz: -7, by: 0, home: -1 }],
    side: [0, 1].map(() => ({ wood: 130, iron: 80, ember: 0, age: 0, opts: [], grow: 0, stat: { kill: 0, lost: 0, lit: 0, out: 0, ember: 0, cut: 0 } })),
  };
  for (const [id, own] of [['h', 0], ['H', 1]]) { const s = site(S, id); s.own = own; s.type = 'home'; s.fire = fireMax(S, s); s.linked = true; }
  for (const own of [0, 1]) { spawn(S, own, 'shield', own ? 'H' : 'h'); spawn(S, own, 'bow', own ? 'H' : 'h'); }
  relink(S);
  return S;
}

// ---------- 查詢 ----------
export const has = (S, own, o) => S.side[own].opts.includes(o);
export const homeId = own => own ? 'H' : 'h';
// 大篝火靠連著的據點供養：外面的據點斷得越多，它越容易被滅
export function fireMax(S, s) {
  let b = s.type === 'home' ? 170 + 32 * S.sites.filter(o => o.own === s.own && o.linked && o.fire > 0 && o.id !== s.id).length : s.type === 'tower' ? 170 : 115;
  if (s.type === 'home') b *= Math.max(0.12, 1 - Math.max(0, S.t - FADE) / 420); // 拖太久，兩邊的大篝火都會越燒越弱
  return Math.round(b * (1 + 0.12 * S.side[s.own].age) * (has(S, s.own, 'long') ? 1.35 : 1));
}
export function radius(S, s) { // 火光照多遠＝領土
  if (s.own < 0 || s.fire <= 0) return 0;
  let r = s.type === 'home' ? 12 : s.type === 'tower' ? 11 : 8;
  const p = S.side[s.own]; r *= 1 + 0.1 * p.age;
  if (p.grow > 0) r *= 0.55;
  if (S.cyc.night) r *= has(S, s.own, 'long') ? 0.92 : 0.6;
  return r * (0.55 + 0.45 * cl(s.fire / fireMax(S, s), 0, 1));
}
export const inLight = (S, own, p) => S.sites.some(s => s.own === own && s.fire > 0 && dist(s, p) < radius(S, s));
export const visible = (S, q) => q.own === 0 || S.over || inLight(S, 0, q) || S.squads.some(o => o.own === 0 && dist(o, q) < 8.5);
export const cap = (S, own) => Math.min(8, 4 + S.sites.filter(s => s.own === own && s.type === 'barracks' && s.linked).length + (has(S, own, 'heir') ? 2 : 0));
export const army = (S, own) => S.squads.filter(q => q.own === own).length + S.sites.reduce((n, s) => n + (s.own === own ? s.queue.length : 0), 0);
export const lit = (S, own) => S.sites.filter(s => s.own === own && s.fire > 0);
export const buildCost = (S, own) => 40 + 8 * (lit(S, own).length - 1 + S.workers.filter(w => w.own === own).length);
export const unitCost = (S, own, k) => { const m = has(S, own, 'heir') ? 0.6 : 1; return { wood: Math.round(UNIT[k].wood * m), iron: Math.round(UNIT[k].iron * m) }; };
export const members = q => Math.max(1, Math.ceil(q.hp / q.max * 4));
export const canLight = (S, own, s) => s.own < 0 && NEI[s.id].some(n => { const o = site(S, n); return o.own === own && o.linked && o.fire > 0; });
export const ring = (S, s) => NEI[s.id].filter(n => { const o = site(S, n); return o.own === s.own && o.linked; }).length >= 2;
export function income(S, own) {
  const r = { wood: 0, iron: 0, ember: 0 };
  for (const s of lit(S, own)) {
    if (!s.linked) continue;
    const net = own === 0 && s.type !== 'home' && ring(S, s) ? 1.25 : 1; // 守火人：連著兩座以上的據點產量多四分之一
    if (s.type === 'home') { r.wood += 0.95; r.iron += 0.55; }
    if (s.type === 'lumber') r.wood += (s.land === 'wood' ? 1.1 : 0.5) * net;
    if (s.type === 'forge') r.iron += (s.land === 'iron' ? 1.0 : 0.45) * net;
    if (s.land === 'ruin') r.ember += 0.12;
    if (s.type !== 'home') r.wood -= 0.07;
  }
  r.ember += 0.06 + S.relics.filter(x => x.home === own).length * 0.3;
  return r;
}
// 如果這座熄了，後面會跟著斷掉幾座
export function behind(S, id) {
  const s = site(S, id); if (s.own < 0) return [];
  const root = homeId(s.own), seen = new Set(id === root ? [] : [root]), st = [...seen];
  while (st.length) for (const n of NEI[st.pop()]) { const o = site(S, n); if (n !== id && !seen.has(n) && o.own === s.own && o.fire > 0) { seen.add(n); st.push(n); } }
  return S.sites.filter(o => o.own === s.own && o.linked && o.id !== id && !seen.has(o.id)).map(o => o.id);
}
function relink(S) {
  for (const own of [0, 1]) {
    const root = homeId(own), seen = new Set(site(S, root).fire > 0 ? [root] : []), st = [...seen]; let cut = 0;
    while (st.length) for (const n of NEI[st.pop()]) { const o = site(S, n); if (!seen.has(n) && o.own === own && o.fire > 0) { seen.add(n); st.push(n); } }
    for (const s of S.sites) if (s.own === own) { const l = seen.has(s.id); if (s.linked && !l && s.fire > 0) { cut++; say(S, 'cut', { own, id: s.id }); } if (!s.linked && l) say(S, 'relink', { own, id: s.id }); s.linked = l; }
    if (cut) S.side[1 - own].stat.cut += cut;
  }
}

// ---------- 指令（玩家和電腦用同一套） ----------
const pay = (p, w = 0, i = 0) => p.wood >= w && p.iron >= i && (p.wood -= w, p.iron -= i, true);
export function light(S, own, id, type) {
  const s = site(S, id);
  if (!canLight(S, own, s) || S.workers.some(w => w.own === own && w.to === id) || !pay(S.side[own], buildCost(S, own))) return false;
  const from = NEI[id].map(n => site(S, n)).filter(o => o.own === own && o.linked && o.fire > 0).sort((a, b) => dist(a, s) - dist(b, s))[0];
  S.workers.push({ id: S.nid++, own, x: from.x, z: from.z, to: id, type, prog: 0, hp: 40 }); say(S, 'send', { own, id, type }); return true;
}
export function convert(S, own, id, type) {
  const s = site(S, id); if (s.own !== own || s.type === 'home' || s.type === type || s.busy > 0 || !pay(S.side[own], 40)) return false;
  s.type = type; s.busy = 8; s.queue = []; s.fire = Math.min(s.fire, fireMax(S, s)); say(S, 'convert', { own, id, type }); return true;
}
export function train(S, own, id, k) {
  const s = site(S, id), c = unitCost(S, own, k);
  if (s.own !== own || !s.linked || s.busy > 0 || !['home', 'barracks'].includes(s.type) || s.queue.length >= 3 || army(S, own) >= cap(S, own) || !pay(S.side[own], c.wood, c.iron)) return false;
  s.queue.push({ k, t: 0 }); say(S, 'train', { own, id, k }); return true;
}
export function grow(S, own, opt) {
  const p = S.side[own], a = AGE[p.age + 1]; if (!a || p.grow > 0 || p.ember < a.cost || !a.opts[opt]) return false;
  p.ember -= a.cost; p.grow = GROW_T; p.next = opt; say(S, 'grow', { own, opt, age: p.age + 1 }); return true;
}
// 出兵：to＝{site} 或 {x,z} 或 {relic}
export function order(S, own, ids, to) {
  const L = S.squads.filter(q => q.own === own && ids.includes(q.id)); if (!L.length) return;
  const sp = Math.min(...L.map(q => UNIT[q.k].speed)), n = L.length;
  L.forEach((q, i) => {
    q.to = to.site ? { site: to.site } : to.relic ? { relic: to.relic } : { x: cl(to.x, -W, W), z: cl(to.z, -H, H) };
    q.slot = n === 1 && !to.site ? 0 : i + 1; q.sp = sp; q.obey = 5; q.mode = 'go'; q.rest = false;
  });
}

// ---------- 模擬 ----------
function spawn(S, own, k, at) {
  const s = site(S, at), hp = Math.round(UNIT[k].hp * (1 + 0.12 * S.side[own].age)), pool = own ? BONES : NAMES, u = S.uses[own];
  let free = pool.filter(n => !u.includes(n)); if (!free.length) { S.uses[own] = S.squads.filter(q => q.own === own).map(q => q.name); free = pool.filter(n => !S.uses[own].includes(n)); }
  const name = free[Math.floor(rnd(S) * free.length)] || pool[0]; S.uses[own].push(name);
  const tr = k === 'snuff' ? ['careful', 'kind'] : ['hot', 'careful', 'kind', 'greedy'], d = own ? 1 : -1, a = rnd(S) * 2 - 1;
  const q = { id: S.nid++, own, k, name, trait: tr[Math.floor(rnd(S) * tr.length)], x: s.x + a * 4, z: s.z + d * 4.5, hp, max: hp, to: { site: at }, slot: 1 + S.nid % 6, sp: UNIT[k].speed, mode: 'hold', cd: 0, obey: 0, rest: false, foe: 0, carry: null, face: own ? 0 : Math.PI, act: 'idle', kills: 0, chat: -99 };
  S.squads.push(q); return q;
}
const chat = (S, q, k) => { if (S.t - q.chat > 9) { q.chat = S.t; say(S, 'chat', { own: q.own, id: q.id, k }); } };
function goal(S, q) { // 目的地：據點旁依編號站開
  if (q.rest) { const s = site(S, q.rest); if (s && s.own === q.own && s.fire > 0) return { x: s.x + (q.slot % 3 - 1) * 2.4, z: s.z + (q.own ? -3.6 : 3.6) }; q.rest = false; }
  const t = q.to;
  if (t.relic) { const r = S.relics.find(r => r.id === t.relic); return { x: r.x, z: r.z }; }
  if (!t.site) return q.slot ? { x: t.x + [0, 2.6, -2.6, 0, 2.6, -2.6, 0, 5][(q.slot - 1) % 8], z: t.z + (q.slot > 3 ? (q.own ? -2.6 : 2.6) : 0) } : t;
  const s = site(S, t.site), en = s.own === 1 - q.own, a = (q.own ? -Math.PI / 2 : Math.PI / 2) + [0, .75, -.75, 1.5, -1.5, 2.25, -2.25, 3.1][(q.slot - 1 + 8) % 8], r = q.k === 'snuff' && en ? 3.4 : s.type === 'home' ? 6 : q.k === 'bow' ? 5 : 4.2;
  return { x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r };
}
function hit(S, t, dmg, by) { // 傷害：自己的火光裡比較耐打
  if (t.k && inLight(S, t.own, t)) dmg *= 0.72;
  t.hp -= dmg; t.hurt = S.t; if (t.hp <= 0 && by && by.kills !== undefined) by.kills++;
}
function move(S, q, g, sp, dt) {
  const dx = g.x - q.x, dz = g.z - q.z, d = Math.hypot(dx, dz); if (d < 0.25) return true;
  const st = Math.min(d, sp * dt); q.x += dx / d * st; q.z += dz / d * st; q.face = Math.atan2(dx, dz); q.act = 'run'; return false;
}
export function step(S, dt) {
  if (S.over) return; S.t += dt;
  const c = S.cyc;
  // --- 日夜 ---
  if (!c.night && !c.warned && S.t > c.next - WARN) { c.warned = true; say(S, 'dusk'); }
  if (S.t >= c.next) {
    c.night = !c.night; c.warned = false;
    if (c.night) { c.n++; c.next = S.t + NIGHT + c.n * 2; c.left = 2 + c.n; c.sp = 1; say(S, 'night', { n: c.n }); }
    else { c.next = S.t + DAY; S.shadows = []; say(S, 'dawn', { n: c.n }); }
  }
  if (c.night && c.left > 0 && (c.sp -= dt) <= 0) { // 黑影挑最落單的據點（兩邊各來一隻）；拖太久以後也會來啃大篝火
    c.left--; c.sp = 3.2;
    for (const own of [0, 1]) {
      const L = lit(S, own).filter(s => S.faded && c.left % 2 ? s.type === 'home' : s.type !== 'home').map(s => ({ s, w: S.squads.filter(q => q.own === own && dist(q, s) < 8).length * 3 + NEI[s.id].filter(n => site(S, n).own === own).length + (s.type === 'tower' ? 2 : 0) + rnd(S) })).sort((a, b) => a.w - b.w);
      if (!L.length) continue; const s = L[0].s, a = rnd(S) * 6.28, hp = 60 + 14 * c.n;
      S.shadows.push({ id: S.nid++, own: 2, x: cl(s.x + Math.cos(a) * 11, -W, W), z: cl(s.z + Math.sin(a) * 11, -H, H), to: s.id, hp, max: hp, face: 0, act: 'run', cd: 0 });
    }
  }
  if (S.t > FADE && !S.faded) { S.faded = true; say(S, 'fade'); }
  // --- 陣營：收入、升級 ---
  for (const own of [0, 1]) {
    const p = S.side[own], r = income(S, own), k = own ? [0.62, 0.82, 1.08][S.diff] : 1;
    p.wood = cl(p.wood + r.wood * (r.wood > 0 ? k : 1) * dt, 0, 400); p.iron = cl(p.iron + r.iron * k * dt, 0, 400); p.ember = cl(p.ember + r.ember * k * dt, 0, 300);
    if (p.grow > 0 && (p.grow -= dt) <= 0) { p.grow = 0; p.age++; p.opts.push(p.next); for (const q of S.squads) if (q.own === own) { const m = Math.round(UNIT[q.k].hp * (1 + 0.12 * p.age)); q.hp += m - q.max; q.max = m; } for (const s of lit(S, own)) s.fire = Math.min(fireMax(S, s), s.fire + 40); say(S, 'age', { own, age: p.age, opt: p.next }); }
  }
  // --- 據點 ---
  let dirty = false;
  for (const s of S.sites) {
    if (s.own < 0) continue; const p = S.side[s.own], mx = fireMax(S, s);
    if (s.busy > 0) s.busy -= dt;
    if (!s.linked) s.fire -= mx / 26 * dt; // 斷了線，火自己會慢慢熄
    else if (S.t - s.hurt > 4) s.fire = Math.min(mx, s.fire + (p.wood > 0 ? 3 : -1.5) * dt);
    s.fire = Math.min(s.fire, mx);
    if (s.linked && s.queue.length && s.busy <= 0) {
      const j = s.queue[0]; j.t += dt * (s.type === 'barracks' ? 1.5 : 1) * (has(S, s.own, 'heir') ? 2 : 1);
      if (j.t >= UNIT[j.k].time) { s.queue.shift(); const q = spawn(S, s.own, j.k, s.id); say(S, 'born', { own: s.own, id: q.id, at2: s.id }); }
    }
    const shoot = s.type === 'home' ? [11, 10] : s.type === 'tower' && s.busy <= 0 ? [13, 11] : has(S, s.own, 'blaze') ? [7, 7] : null;
    if (shoot && (s.cd -= dt) <= 0) {
      const t = [...S.squads, ...S.shadows, ...S.workers].filter(e => e.own !== s.own && dist(e, s) < shoot[1]).sort((a, b) => dist(a, s) - dist(b, s))[0];
      s.cd = 1; if (t) { hit(S, t, shoot[0]); S.shots.push({ x: s.x, z: s.z, y: 4.5, id: t.id, own: s.own }); }
    }
    if (s.fire <= 0) {
      dirty = true; const own = s.own, by = 1 - own; say(S, 'out', { own, id: s.id, type: s.type, dark: !!s.dark }); S.side[own].stat.out++;
      if (s.type === 'home') { S.over = { win: by, t: S.t }; say(S, 'over', { win: by }); return; }
      S.piles.push({ id: S.nid++, x: s.x, z: s.z + 2.5, n: 10, t: S.t }); Object.assign(s, { own: -1, type: null, fire: 0, linked: false, queue: [], busy: 0 });
    }
  }
  // --- 點火人 ---
  for (const w of S.workers) {
    const s = site(S, w.to);
    if (s.own >= 0 || !canLight(S, w.own, s)) { w.hp = 0; S.side[w.own].wood += 25; say(S, 'giveup', { own: w.own, id: w.to }); continue; }
    if (S.squads.some(q => q.own !== w.own && dist(q, s) < 5) && dist(w, s) < 8) { w.act = 'idle'; continue; } // 有敵人就先等著
    if (dist(w, s) > 2.2) move(S, w, s, 3.1, dt);
    else { w.act = 'work'; w.prog += dt; if (w.prog >= BUILD_T) { Object.assign(s, { own: w.own, type: w.type, fire: 40, linked: true, busy: 0, hurt: -9, queue: [] }); w.hp = 0; w.done = true; dirty = true; const p = S.side[w.own]; p.stat.lit++; if (s.loot) { p.ember += s.loot; p.stat.ember += s.loot; say(S, 'loot', { own: w.own, id: s.id, n: s.loot }); s.loot = 0; } say(S, 'lit', { own: w.own, id: s.id, type: w.type }); } }
  }
  // --- 隊伍 ---
  for (const q of S.squads) {
    if (q.hp <= 0) continue; const U = UNIT[q.k], tr = q.trait; q.act = 'idle'; q.obey -= dt; q.cd -= dt; q.foe = 0;
    const foes = [...S.squads.filter(e => e.own === 1 - q.own && e.hp > 0), ...S.workers.filter(e => e.own === 1 - q.own), ...(S.shadows)];
    let near = null, nd = 1e9; for (const e of foes) { const d = dist(e, q); if (d < nd) { nd = d; near = e; } }
    const g = goal(S, q), gd = dist(q, g);
    let sp = q.mode === 'go' ? Math.min(q.sp, U.speed) : U.speed; if (q.carry) sp *= 0.75;
    if (q.own === 1 && !inLight(S, 0, q) && !inLight(S, 1, q)) sp *= 1.15; // 骷髏在暗處走得快
    // 休息：在自己的火邊回血
    if (nd > 7 && inLight(S, q.own, q)) q.hp = Math.min(q.max, q.hp + 3.2 * dt);
    if (q.rest) { if (q.hp >= q.max * 0.95) { q.rest = false; chat(S, q, 'back'); } else { if (move(S, q, g, U.speed * 1.1, dt) && near && nd < U.range) attack(S, q, near); continue; } }
    if (tr === 'careful' && q.obey <= 0 && q.hp < q.max * 0.35 && nd < 9) {
      const b = lit(S, q.own).filter(s => !S.squads.some(e => e.own !== q.own && dist(e, s) < 7)).sort((a, b) => dist(a, q) - dist(b, q))[0];
      if (b) { q.rest = b.id; chat(S, q, 'retreat'); continue; }
    }
    // 聖物
    if (q.carry) { const h = site(S, homeId(q.own)), r = S.relics.find(r => r.id === q.carry); if (near && nd < U.range) attack(S, q, near); r.x = q.x; r.z = q.z; if (dist(q, h) < 6) { r.home = q.own; r.by = 0; q.carry = null; q.to = { site: h.id }; q.mode = 'hold'; say(S, 'relic', { own: q.own, id: q.id }); } else move(S, q, h, sp, dt); continue; }
    if (q.to.relic) { const r = S.relics.find(r => r.id === q.to.relic); if (r.home >= 0 || r.by) { q.to = { x: q.x, z: q.z }; q.slot = 0; q.mode = 'hold'; } else if (dist(q, r) < 2 && nd > 6) { r.by = q.id; q.carry = r.id; say(S, 'carry', { own: q.own, id: q.id }); continue; } }
    // 熄火隊：到了敵人的據點就滅火
    if (U.quench && q.to.site) {
      const s = site(S, q.to.site);
      if (s.own === 1 - q.own && s.fire > 0 && dist(q, s) < 4.6) { const m = S.side[s.own].grow > 0 ? 1.5 : 1; s.fire -= U.quench * m * dt * (0.4 + 0.6 * q.hp / q.max) * (s.type === 'home' ? 1 : 1); if (S.t - s.hurt > 6) say(S, 'quench', { own: s.own, id: s.id }); s.hurt = S.t; q.act = 'cast'; q.face = Math.atan2(s.x - q.x, s.z - q.z); q.mode = 'hold'; continue; }
      if (q.mode === 'go') { move(S, q, g, sp, dt); if (gd < 0.6) q.mode = 'hold'; continue; }
    }
    // 打得到就打；追不追看個性
    const aggro = U.quench ? 3 : q.mode === 'go' && q.obey > 0 ? U.range : tr === 'hot' ? 11 : 7.5, leash = tr === 'hot' ? 17 : 8.5;
    if (near && nd < aggro && (q.mode === 'go' || dist(near, g) < leash)) {
      q.foe = near.id; if (tr === 'hot' && dist(near, g) > 9 && q.mode !== 'go') chat(S, q, 'chase');
      if (nd <= U.range) attack(S, q, near); else move(S, q, near, U.speed * (q.own === 1 ? 1 : 1.05), dt); continue;
    }
    if (tr === 'kind' && q.mode === 'hold' && q.obey <= 0) { // 去幫附近被打的隊友
      const f = S.squads.find(o => o.own === q.own && o !== q && S.t - (o.hurt ?? -9) < 1.5 && dist(o, q) < 15 && dist(o, q) > 5);
      if (f) { chat(S, q, 'help'); move(S, q, f, U.speed, dt); continue; }
    }
    if (tr === 'greedy' && q.obey <= 0 && nd > 9) { const pl = S.piles.filter(p => dist(p, q) < 13).sort((a, b) => dist(a, q) - dist(b, q))[0]; if (pl) { chat(S, q, 'greed'); move(S, q, pl, U.speed, dt); continue; } }
    if (move(S, q, g, sp, dt) || gd < 0.5) q.mode = 'hold';
  }
  // --- 黑影：啃據點的火，也咬人 ---
  for (const m of S.shadows) {
    m.cd -= dt; m.act = 'run'; const s = site(S, m.to), q = S.squads.filter(q => q.own === 0 || dist(q, m) < 2.5).sort((a, b) => dist(a, m) - dist(b, m))[0];
    if (q && dist(q, m) < 4) { m.face = Math.atan2(q.x - m.x, q.z - m.z); if (dist(q, m) > 1.8) move(S, m, q, 2.6, dt); else { m.act = 'hit'; if (m.cd <= 0) { m.cd = 1; hit(S, q, 7 + S.cyc.n); } } continue; }
    if (s.own < 0) { const n = S.sites.filter(o => o.own >= 0 && o.type !== 'home').sort((a, b) => dist(a, m) - dist(b, m))[0]; if (n) m.to = n.id; else m.hp = 0; continue; }
    if (dist(m, s) > 2.8) move(S, m, s, 2.6, dt); else { m.act = 'hit'; m.face = Math.atan2(s.x - m.x, s.z - m.z); s.fire -= (3.2 + S.cyc.n * 0.4) * dt; if (S.t - s.hurt > 6) say(S, 'gnaw', { own: s.own, id: s.id }); s.hurt = S.t; s.dark = true; }
  }
  // --- 隊伍之間不要疊在一起 ---
  const all = [...S.squads, ...S.shadows];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, m = a.own === b.own ? 2.1 : 1.3; if (d < m) { const k = (m - d) * 2 * dt / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
  // --- 餘燼：沒有敵人在旁邊才撿得走；自己火光裡的會慢慢飄回家 ---
  for (const p of S.piles) {
    const L = S.squads.filter(q => q.hp > 0 && dist(q, p) < 3.4), o = L[0] && L.every(q => q.own === L[0].own) ? L[0] : null;
    if (o && S.t - p.t > 1) { const n = o.trait === 'greedy' ? Math.round(p.n * 1.5) : p.n; S.side[o.own].ember += n; S.side[o.own].stat.ember += n; say(S, 'pick', { own: o.own, id: o.id, n, x: p.x, z: p.z }); p.n = 0; }
    else if (S.t - p.t > 8 && !L.length) for (const own of [0, 1]) if (p.n && inLight(S, own, p)) { S.side[own].ember += p.n; S.side[own].stat.ember += p.n; say(S, 'pick', { own, n: p.n, x: p.x, z: p.z }); p.n = 0; }
    if (S.t - p.t > 90) p.n = 0;
  }
  S.piles = S.piles.filter(p => p.n > 0);
  // --- 倒下 ---
  for (const q of S.squads) if (q.hp <= 0) {
    const e = 1 - q.own; S.side[q.own].stat.lost++; S.side[e].stat.kill++; say(S, 'die', { own: q.own, id: q.id, name: q.name, k: q.k, x: q.x, z: q.z });
    S.piles.push({ id: S.nid++, x: q.x, z: q.z, n: 7, t: S.t });
    if (q.carry) { const r = S.relics.find(r => r.id === q.carry); r.by = 0; r.x = q.x; r.z = q.z; say(S, 'drop', { own: q.own }); }
    if (q.own === 0) { const n = S.squads.filter(o => o.own === 1 && o.hp > 0 && dist(o, q) < 9 && o.hp < o.max).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (n) { n.hp = Math.min(n.max, n.hp + n.max * 0.15); say(S, 'raise', { id: n.id, x: q.x, z: q.z }); } } // 骷髏把倒下的人補進隊伍
  }
  S.squads = S.squads.filter(q => q.hp > 0); S.workers = S.workers.filter(w => { if (w.hp <= 0 && !w.done && site(S, w.to).own < 0 && canLight(S, w.own, site(S, w.to))) say(S, 'wdie', { own: w.own, id: w.to }); return w.hp > 0; }); S.shadows = S.shadows.filter(m => m.hp > 0);
  if (dirty) relink(S);
}
function attack(S, q, t) {
  q.act = 'hit'; q.foe = t.id; q.face = Math.atan2(t.x - q.x, t.z - q.z); if (q.cd > 0) return; q.cd = 1;
  const U = UNIT[q.k], p = S.side[q.own]; let d = U.dps * (0.5 + 0.5 * q.hp / q.max) * (has(S, q.own, 'temper') ? 1.25 : 1) * (q.trait === 'hot' ? 1.12 : 1) * (1 + 0.06 * p.age);
  if (t.k) d *= U.beats === t.k ? 1.75 : UNIT[t.k].beats === q.k ? 0.65 : 1;
  hit(S, t, d, q); if (q.k === 'bow') S.shots.push({ from: q.id, x: q.x, z: q.z, y: 1.3, id: t.id, own: q.own });
}
