// 回家的路：規則（不碰畫面，瀏覽器和背景模擬共用）
// 一步一步走：每一步先動大鵝，再照順序動每個小傢伙。同樣的擺法，結果永遠一樣。
export const D4 = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // 上、右、下、左
export const ITEMS = {
  lamp: { n: '燈', on: '.' },
  bread: { n: '麵包', on: '.' },
  plank: { n: '木板', on: '~' },
  fence: { n: '柵欄', on: '.' },
  swap: { n: '換換菇', on: 'kid' }, // 點兩個小傢伙，這一晚交換個性
};
export const KIDS = {
  shy: { n: '小怯', d: '怕黑，只走有光的地方。', d2: '長大了一點：敢走到亮光旁邊的一格。', g: '也不敢走到大鵝旁邊。' },
  bun: { n: '饅頭', d: '看到麵包就先去吃。太重了，不敢走木板。', d2: '看到麵包就先去吃。長大了一點：敢走木板了。', g: '也不敢走到大鵝旁邊。' },
  moth: { n: '螢螢', d: '？？？<br>不知道他會怎麼走。放東西看看吧！', d2: '喜歡光。會飛到三步內最近的光，再找下一個；三步內看不到光，就停在原地。不怕黑，也不怕大鵝。', g: '' },
  dash: { n: '衝衝', d: '只會往前衝，撞到東西（也包括別的小傢伙）才轉彎，挑離家近的那邊。不看路，會掉進水裡。', d2: '只會往前衝，撞到東西才轉彎。長大了一點：看到水會轉彎，不會再掉下去。', g: '也會衝到大鵝旁邊被嚇到。' },
};
export const GOOSE_D = '大鵝：誰走到牠旁邊，就把誰嚇回原地。看到三步內有麵包，會游過去吃。';

export function load(L) {
  const R = L.map.length, C = L.map[0].length, at = (r, c) => (r < 0 || c < 0 || r >= R || c >= C) ? '#' : L.map[r][c];
  let home = null, posts = [], old = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { if (at(r, c) === 'H') home = { r, c }; if (at(r, c) === 'f') posts.push({ r, c }); if (at(r, c) === 'h') old.push({ r, c }); }
  return { L, R, C, at, home, posts, old, lights: L.lights || [], grow: L.grow || {}, fixed: L.fixed || {} };
}

// 開一局：place＝{ lamp:[{r,c}], bread:[...], plank:[...], fence:[...], swap:[i,j] }；L.fixed＝前一段留下來的東西（拿不走）
// swap：吃了換換菇的兩個小傢伙，這一晚交換個性（樣子不變，t 換掉；who 是樣子）
export function start(M, place) {
  const S = { M, t: 0, items: { lamp: [], bread: [], plank: [], fence: [] }, kids: [], geese: [], done: null, ev: [] };
  for (const k in place) if (k !== 'swap') S.items[k] = place[k].map(p => ({ r: p.r, c: p.c }));
  for (const k in M.fixed) S.items[k] = [...S.items[k], ...M.fixed[k].map(p => ({ r: p.r, c: p.c, fixed: true }))];
  S.kids = M.L.kids.map((k, i) => ({ i, t: k.t, who: k.t, r: k.r, c: k.c, r0: k.r, c0: k.c, dir: k.dir ?? 0, home: false, fail: null, stuck: false, ate: 0, moved: false }));
  if (place.swap && place.swap.length === 2) { const [a, b] = place.swap.map(i => S.kids[i]); [a.t, b.t] = [b.t, a.t]; S.swap = place.swap.slice(); }
  S.geese = (M.L.geese || []).map(g => ({ r: g.r, c: g.c, eat: 0 }));
  return S;
}
const has = (list, r, c) => list.some(p => p.r === r && p.c === c);
export const lit = (S, r, c) => { const M = S.M; return [M.home, ...M.posts, ...M.old, ...M.lights, ...S.items.lamp].some(s => Math.abs(s.r - r) <= 1 && Math.abs(s.c - c) <= 1); };
// 小怯敢不敢走：亮的地方；長大以後，亮光旁邊一格也敢
export const shyOk = (S, r, c) => lit(S, r, c) || (!!S.M.grow.shy && D4.some(([a, b]) => lit(S, r + a, c + b)));
const gooseAt = (S, r, c) => S.geese.some(g => g.r === r && g.c === c);
export const nearGoose = (S, r, c) => S.geese.some(g => Math.abs(g.r - r) + Math.abs(g.c - c) === 1);
// 小傢伙能不能站上去（不管怕不怕）
function ground(S, r, c) { const t = S.M.at(r, c); if (has(S.items.fence, r, c) || gooseAt(S, r, c)) return false; return t === '.' || t === 'H' || (t === '~' && has(S.items.plank, r, c)); }
function bfs(S, from, ok) { const C = S.M.C, key = (r, c) => r * C + c, prev = new Map([[key(from.r, from.c), null]]), dist = new Map([[key(from.r, from.c), 0]]), q = [from];
  while (q.length) { const p = q.shift(); if (S.M.at(p.r, p.c) === 'H' && (p.r !== from.r || p.c !== from.c)) continue; for (const [dr, dc] of D4) { const r = p.r + dr, c = p.c + dc, k = key(r, c); if (prev.has(k) || !ok(r, c)) continue; prev.set(k, p); dist.set(k, dist.get(key(p.r, p.c)) + 1); q.push({ r, c }); } }
  return { prev, dist, key, has: (r, c) => prev.has(key(r, c)), d: (r, c) => dist.get(key(r, c)) }; }
function firstStep(B, to) { let p = to, last = null; while (B.prev.get(B.key(p.r, p.c))) { last = p; p = B.prev.get(B.key(p.r, p.c)); } return last; }
// 走不回家：走到最靠近家（照實際的路算）、自己敢去的地方
function bestNear(S, B, k) { const M = S.M, open = bfs(S, M.home, (r, c) => { const t = M.at(r, c); return t === '.' || t === 'H' || t === '~'; }); let best = { r: k.r, c: k.c }, bd = open.d(k.r, k.c) ?? 1e9, bs = 0;
  for (const key of B.prev.keys()) { const r = Math.floor(key / M.C), c = key % M.C, d = open.d(r, c) ?? 1e9, s = B.dist.get(key); if (d < bd || (d === bd && s < bs)) { bd = d; bs = s; best = { r, c }; } } return best; }

export function tick(S) {
  if (S.done) return; S.t++; S.ev = []; const M = S.M;
  // 大鵝：三步內有麵包就游過去吃
  for (const g of S.geese) { if (g.eat > 0) { g.eat--; continue; }
    const B = bfs(S, g, (r, c) => { const t = M.at(r, c); return (t === '.' || t === '~') && !has(S.items.fence, r, c); });
    let tgt = null, td = 99; for (const b of S.items.bread) { const d = B.d(b.r, b.c); if (d !== undefined && d <= 3 && d < td) { td = d; tgt = b; } }
    if (tgt && td === 0) { S.items.bread = S.items.bread.filter(b => b !== tgt); g.eat = 1; S.ev.push(['gooseEat', g]); }
    else if (tgt) { const n = firstStep(B, tgt); if (n) { g.r = n.r; g.c = n.c; S.ev.push(['gooseMove', g]); } } }
  for (const k of S.kids) { k.moved = false; if (k.home || k.fail) continue;
    if (k.t === 'dash') { dash(S, k); continue; }
    if (k.t === 'moth') { moth(S, k); continue; }
    const okBase = (r, c) => ground(S, r, c) && !nearGoose(S, r, c) && (k.t !== 'shy' || shyOk(S, r, c)) && (k.t !== 'bun' || M.grow.bun || !has(S.items.plank, r, c));
    const B = bfs(S, k, okBase);
    if (k.t === 'bun') { // 先吃麵包
      const here = S.items.bread.find(b => b.r === k.r && b.c === k.c); if (here) { S.items.bread = S.items.bread.filter(b => b !== here); k.ate++; k.stuck = false; S.ev.push(['eat', k]); continue; }
      let tgt = null, td = 1e9; for (const b of S.items.bread) { const d = B.d(b.r, b.c); if (d !== undefined && d < td) { td = d; tgt = b; } }
      if (tgt) { step(S, k, firstStep(B, tgt), 'bread'); continue; } }
    if (B.has(M.home.r, M.home.c)) { step(S, k, firstStep(B, M.home)); continue; }
    const b = bestNear(S, B, k); if (b.r === k.r && b.c === k.c) { if (!k.stuck) S.ev.push(['stuck', k]); k.stuck = true; } else step(S, k, firstStep(B, b)); }
  // 結束了嗎
  if (S.kids.some(k => k.fail)) S.done = 'fail';
  else if (S.kids.every(k => k.home)) S.done = 'win';
  else if (!S.kids.some(k => k.moved) && !S.ev.some(e => e[0] === 'gooseMove' || e[0] === 'gooseEat' || e[0] === 'turn' || e[0] === 'eat')) S.done = 'stuck';
  else if (S.t > 80) { S.done = 'stuck'; S.ev.push(['loop']); }
  if (!S.done) { // 同一個樣子又出現一次＝會一直繞下去，馬上停（衝衝來回跑的時候）
    const key = S.kids.map(k => `${k.r},${k.c},${k.dir},${k.home ? 1 : 0},${k.seen ? k.seen.size : 0}`).join('|') + '/' + S.geese.map(q => `${q.r},${q.c},${q.eat}`).join('|') + '/' + S.items.bread.length;
    S.seen = S.seen || new Map(); if (S.seen.has(key)) { S.done = 'stuck'; S.loopFrom = S.seen.get(key); S.ev.push(['loop']); } else S.seen.set(key, S.t); }
}
function step(S, k, n, why) { if (!n) return; k.r = n.r; k.c = n.c; k.moved = true; k.stuck = false; S.ev.push(['move', k, why]); if (S.M.at(n.r, n.c) === 'H') { k.home = true; S.ev.push(['home', k]); } }
// 衝衝：往前衝；前面不能走就轉向（左右挑離家近的，都不行才回頭）
function dash(S, k) { const M = S.M, fwd = (d) => ({ r: k.r + D4[d][0], c: k.c + D4[d][1] });
  const enter = (r, c) => { const t = M.at(r, c); return !has(S.items.fence, r, c) && !gooseAt(S, r, c) && !S.kids.some(o => o !== k && !o.home && !o.fail && o.r === r && o.c === c) && (t === '.' || t === 'H' || (t === '~' && (!M.grow.dash || has(S.items.plank, r, c)))); };
  let n = fwd(k.dir);
  if (!enter(n.r, n.c)) { const man = p => Math.abs(p.r - M.home.r) + Math.abs(p.c - M.home.c), opts = [(k.dir + 3) % 4, (k.dir + 1) % 4].filter(d => { const p = fwd(d); return enter(p.r, p.c); }).sort((a, b) => man(fwd(a)) - man(fwd(b)));
    const nd = opts.length ? opts[0] : (k.dir + 2) % 4; k.dir = nd; S.ev.push(['turn', k]); n = fwd(nd); if (!enter(n.r, n.c)) return; }
  k.r = n.r; k.c = n.c; k.moved = true; S.ev.push(['move', k]);
  if (M.at(n.r, n.c) === '~' && !has(S.items.plank, n.r, n.c)) { k.fail = 'water'; S.ev.push(['splash', k]); return; }
  if (M.at(n.r, n.c) === 'H') { k.home = true; S.ev.push(['home', k]); return; }
  if (nearGoose(S, n.r, n.c)) { k.fail = 'goose'; S.ev.push(['honk', k]); } }

// 螢螢：飛到三步內最近、還沒去過的光（家也算光，而且一樣近的話先回家）；三步內沒有光就停下來
export const lightsOf = (S) => { const M = S.M; return [M.home, ...M.posts, ...M.old, ...M.lights, ...S.items.lamp]; };
function moth(S, k) { const M = S.M; k.seen = k.seen || new Set(); const near = s => Math.abs(s.r - k.r) <= 1 && Math.abs(s.c - k.c) <= 1, key = s => s.r * 16 + s.c;
  const mark = () => { for (const s of lightsOf(S)) if (s !== M.home && near(s)) k.seen.add(key(s)); }; mark();
  const B = bfs(S, k, (r, c) => ground(S, r, c)); let best = null;
  for (const s of lightsOf(S)) { if (s !== M.home && k.seen.has(key(s))) continue; let d = Infinity, tgt = null;
    if (s === M.home) { const dd = B.d(s.r, s.c); if (dd !== undefined) { d = dd; tgt = s; } }
    else for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const r = s.r + a, c = s.c + b, dd = B.d(r, c); if (dd !== undefined && M.at(r, c) !== 'H' && dd < d) { d = dd; tgt = { r, c }; } }
    if (!tgt || d > 3) continue; const rank = d * 2 + (s === M.home ? 0 : 1); if (!best || rank < best.rank) best = { rank, tgt }; }
  if (!best) { if (!k.stuck) S.ev.push(['stuck', k]); k.stuck = true; return; }
  step(S, k, firstStep(B, best.tgt), 'light'); mark(); }

// 整局跑完（背景模擬、解題用）
export function run(M, place) { const S = start(M, place); while (!S.done) tick(S); return S; }
