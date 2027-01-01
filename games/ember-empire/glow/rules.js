// 餘燼帝國・火線：規則（純資料，不碰畫面；瀏覽器、背景執行緒和 node 共用）
// 指揮的是火，不是兵。0＝玩家（下方）、1＝電腦（上方）。一格時間＝1 秒。
// 數字照「火力分配推演」最後那一版；改數字前先跑 node glow/sim.mjs。
export const C = {
  edge: 15, // 相鄰兩座據點走幾秒
  cap: 10, capPer: .5, regen: .1, regenPer: .02, // 火的總量、每座亮著的據點多幾份；損失的火每秒在家長回多少
  c: .05, def: 1.5, // 交戰消耗、守自己據點時損失除以多少
  lit: .9, // 至少要這麼多火才算亮著、接得上線
  supply: .02, // 斷線的火每秒熄掉幾成
  build: 10, // 空地蓋成據點要幾秒
  home: 3, siege: 30, // 大篝火自帶的亮度；被壓過幾秒就熄
  full: 6, // 一座據點最多放幾份火；滿了，多的自己走回家
  dusk: 300, duskLen: 240, max: 540, // 第幾秒開始變暗、多久暗光；最長打多久（到時間：亮著的據點多的贏）
};
export const LANES = 3, L = 3, N = 2 + LANES * L, LANE = ['西', '中', '東'];
export const id = (l, i) => 2 + l * L + i - 1; // i＝1..3，從玩家這邊數
export const nd = (p, l, i) => i <= 0 ? p : i > L ? 1 - p : p ? id(l, L + 1 - i) : id(l, i);
export const nameOf = n => n === 0 ? '你的大篝火' : n === 1 ? '對方大篝火' : LANE[(n - 2) / L | 0] + '路' + ['前哨', '中段', '門口'][(n - 2) % L];
export const laneOf = n => n < 2 ? -1 : (n - 2) / L | 0;
export const ADJ = Array.from({ length: N }, () => []), D = [], NX = [];
{ const e = (a, b) => { ADJ[a].push(b); ADJ[b].push(a); }; for (let l = 0; l < LANES; l++) { e(0, id(l, 1)); e(id(l, 1), id(l, 2)); e(id(l, 2), id(l, 3)); e(id(l, 3), 1); } for (let l = 0; l + 1 < LANES; l++) e(id(l, 2), id(l + 1, 2));
  for (let i = 0; i < N; i++) { D.push(Array.from({ length: N }, (_, j) => i === j ? 0 : ADJ[i].includes(j) ? C.edge : 1e9)); NX.push(Array.from({ length: N }, (_, j) => j)); }
  for (let k = 2; k < N; k++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (D[i][k] + D[k][j] < D[i][j] - 1e-9) { D[i][j] = D[i][k] + D[k][j]; NX[i][j] = NX[i][k]; } } // 不會穿過大篝火抄近路
export const route = (a, b) => { const r = [a]; while (a !== b) r.push(a = NX[a][b]); return r; };

// 會繞路：直走那條路中間有敵火擋著，又繞得過去，就走沒人的那邊。回傳整條路；直走就好時回傳 null
export function detour(S, p, a, b) { const foe = S.f[1 - p]; let x = a, bad = false; while ((x = NX[x][b]) !== b) if (foe[x] > .05) { bad = true; break; } if (!bad) return null; const from = new Int8Array(N).fill(-1), Q = [a]; from[a] = a; for (let i = 0; i < Q.length; i++) for (const y of ADJ[Q[i]]) { if (from[y] >= 0 || y !== b && (y < 2 || foe[y] > .05)) continue; from[y] = Q[i]; if (y === b) { const r = [b]; let z = b; while (z !== a) r.push(z = from[z]); return r.reverse(); } Q.push(y); } return null; }
export const pathOf = (S, p, a, b) => detour(S, p, a, b) || route(a, b);

let uid = 1;
export function newState() { const S = { t: 0, f: [new Float64Array(N), new Float64Array(N)], own: new Int8Array(N).fill(-1), bl: new Float64Array(N), con: [new Uint8Array(N).fill(1), new Uint8Array(N).fill(1)], pk: [], siege: [0, 0], win: -1, over: false, go: {} };
  for (const p of [0, 1]) { S.own[p] = p; S.f[p][p] = C.cap * .4; for (let l = 0; l < LANES; l++) { const n = nd(p, l, 1); S.f[p][n] = C.cap * .6 / LANES; S.own[n] = p; } } return S; }
export const clone = S => ({ ...S, f: [S.f[0].slice(), S.f[1].slice()], own: S.own.slice(), bl: S.bl.slice(), con: [S.con[0].slice(), S.con[1].slice()], pk: S.pk.map(k => ({ ...k })), siege: [...S.siege], go: { ...S.go } });
export const total = (S, p) => { let x = 0; for (let i = 0; i < N; i++) x += S.f[p][i]; for (const k of S.pk) if (k.s === p) x += k.a; return x; };
export const lit = (S, p) => { let c = 0; for (let i = 2; i < N; i++) if (S.own[i] === p && S.f[p][i] >= 1 - 1e-6 && S.f[1 - p][i] < 1e-6) c++; return c; };
export const held = (S, p) => { let c = 0; for (let i = 2; i < N; i++) if (S.own[i] === p && S.con[p][i] && S.f[p][i] >= C.lit && S.f[p][i] > S.f[1 - p][i]) c++; return c; }; // 到時間時算數的據點
export const capOf = (S, p) => C.cap + C.capPer * lit(S, p);
export const dim = t => t > C.dusk ? Math.max(0, 1 - (t - C.dusk) / C.duskLen) : 1;
export const bright = (S, p, f = S.f[p][p]) => (f + C.home) * dim(S.t); // 大篝火現在有多亮
export const press = (S, p) => { let x = 0; for (let l = 0; l < LANES; l++) { const n = nd(p, l, 1); if (S.con[1 - p][n]) x += S.f[1 - p][n]; } return x; }; // 門口接得上線的敵火

// 從 a 派 amt 份火去 b。auto：路上自動留火接線、自己一座座蓋過去（玩家用；電腦自己會安排）
export function send(S, p, a, b, amt, auto = false) { if (a === b || b === 1 - p) return null; amt = Math.min(amt, S.f[p][a]); if (amt < .3) return null; S.f[p][a] -= amt; if (S.f[p][a] < .05) S.f[p][a] = 0; const via = detour(S, p, a, b), k = { id: uid++, s: p, a: amt, from: a, to: via ? via[1] : NX[a][b], dst: b, pos: 0, eng: false, auto, via }; S.pk.push(k); return k; }
const hit = (S, x, y, dx, dy) => [x - C.c * y / dx, y - C.c * x / dy].map(v => v < .05 ? 0 : v);

// 誰接得上家裡。skip：假設這座熄了會怎樣
export function linked(S, p, skip = -1, c = new Uint8Array(N)) { c.fill(0); c[p] = 1; const st = [p]; while (st.length) { const x = st.pop(); for (const y of ADJ[x]) if (!c[y] && y !== 1 - p && y !== skip && S.f[p][y] > 0) { c[y] = 1; if (S.own[y] === p && S.f[p][y] >= C.lit) st.push(y); } } return c; }
export const hangs = (S, p, n) => { const a = linked(S, p), b = linked(S, p, n), r = []; for (let i = 2; i < N; i++) if (i !== n && a[i] && !b[i]) r.push(i); return r; }; // 這座熄了，哪些會跟著斷線

// 走一秒。ev：給畫面用的事件（推演時不傳）
export function step(S, ev = null) {
  const t = S.t, pk = S.pk; for (const k of pk) k.eng = false;
  for (let i = 0; i < pk.length; i++) for (let j = i + 1; j < pk.length; j++) { const a = pk[i], b = pk[j]; if (a.s === b.s || a.a <= 0 || b.a <= 0 || a.from !== b.to || a.to !== b.from) continue; const gap = C.edge - a.pos - b.pos; if (gap <= 2 && gap > -2) { if (ev && !a.met) ev.push({ t: 'meet', k: a }); a.met = b.met = a.eng = b.eng = true; [a.a, b.a] = hit(S, a.a, b.a, 1, 1); } }
  for (const k of pk) if (!k.eng && k.a > 0 && (k.pos += 1) >= C.edge) { const n = k.to, p = k.s, e = 1 - p;
    if (n === k.dst || S.f[e][n] > .05 || n === e || n >= 2 && S.own[n] !== p) { const m = n === e ? k.from : n; S.f[p][m] += k.a; if (k.auto && m !== k.dst) S.go[m + p * N] = k.dst; k.a = 0; }
    else { if (k.auto && n >= 2 && S.f[p][n] < C.lit && k.a >= 1.9) { k.a -= 1; S.f[p][n] += 1; } k.from = n; k.to = k.via ? k.via[k.via.indexOf(n) + 1] : NX[n][k.dst]; k.pos = 0; } }
  let w = 0; for (const k of pk) if (k.a > .05) pk[w++] = k; pk.length = w;
  for (let i = 0; i < N; i++) { let a = S.f[0][i], b = S.f[1][i]; if (a > 0 && b > 0) { [a, b] = hit(S, a, b, S.own[i] === 0 ? C.def : 1, S.own[i] === 1 ? C.def : 1); S.f[0][i] = a; S.f[1][i] = b; if (ev && (!a || !b)) ev.push({ t: 'won', n: i, p: a ? 0 : 1 }); }
    if (i < 2) continue; const o = a > 0 && b <= 0 ? 0 : b > 0 && a <= 0 ? 1 : -1;
    if (o >= 0 && S.own[i] !== o) { if (S.own[i] === 1 - o) { S.own[i] = -1; S.bl[i] = 0; ev?.push({ t: 'razed', n: i, p: o }); } if (S.f[o][i] >= C.lit) S.bl[i] += 1; if (S.bl[i] >= C.build) { S.own[i] = o; S.bl[i] = 0; ev?.push({ t: 'built', n: i, p: o }); } } else if (o < 0) S.bl[i] = 0;
    for (const p of [0, 1]) if (S.f[p][i] > C.full + .6 && !S.f[1 - p][i] && S.own[i] === p && S.go[i + p * N] === undefined) { send(S, p, i, p, S.f[p][i] - C.full); if (!p) ev?.push({ t: 'full', n: i, p }); }
    for (const p of [0, 1]) { const q = i + p * N, g = S.go[q]; if (g === undefined) continue; if (!S.f[p][i]) delete S.go[q]; else if (S.own[i] === p && !S.f[1 - p][i]) { delete S.go[q]; const m = Math.floor(S.f[p][i] - 1 + .15); if (m >= 1) send(S, p, i, g, m, true); } } }
  for (const p of [0, 1]) { const c = S.con[p], was = ev && c.slice(); linked(S, p, -1, c); for (let i = 2; i < N; i++) { const f = S.f[p]; if (!c[i] && f[i] > 0) { if (ev && was[i]) ev.push({ t: 'cut', n: i, p }); f[i] -= C.supply * f[i] + .01; if (f[i] < .05) f[i] = 0; } else if (ev && c[i] && !was[i] && f[i] > 0 && S.own[i] === p) ev.push({ t: 'join', n: i, p }); } }
  for (const p of [0, 1]) { const l = lit(S, p), cap = C.cap + C.capPer * l, T = total(S, p), h = S.f[p]; if (T < cap) h[p] += Math.min(cap - T, C.regen + C.regenPer * l); else if (T > cap + .01) { const x = Math.min(T - cap, .05); if (h[p] > x) h[p] -= x; } }
  for (const p of [0, 1]) { const x = press(S, p); if (x > .5 && x > bright(S, p)) { if (ev && !S.siege[p]) ev.push({ t: 'siege', p }); S.siege[p] += 1; } else S.siege[p] = Math.max(0, S.siege[p] - 1); }
  const a = S.siege[1] >= C.siege, b = S.siege[0] >= C.siege; S.t++; if (a || b) { S.win = a && b ? -1 : a ? 0 : 1; S.over = true; } else if (S.t >= C.max) { const x = held(S, 0) - held(S, 1) || Math.round(total(S, 0)) - Math.round(total(S, 1)); S.over = true; S.late = true; S.win = x > 0 ? 0 : x < 0 ? 1 : -1; }
}
export const score = S => total(S, 0) + .7 * lit(S, 0) - S.siege[0] * .1 - total(S, 1) - .7 * lit(S, 1) + S.siege[1] * .1;
