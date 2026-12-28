// 地火城的規則。沒有畫面，可以在背景直接跑（見 tools/simulate.mjs）
import { ROOMS, BUILDABLE, SURFACE, HOMES, LAND, FOLK, COLD, COLDTHINK, ITEMS, COMBOS, PAIRS } from './data.js';
import { GUESTS, GUESTIDS, BONDCOLD, BONDGUEST } from './guests.js';
import { DECOR, DIDS, ROOMGIFT, VERBGIFT, GOALS, FAMS } from './story.js';
import { BASKET, PICK, WISHES, TASTE, DISHES } from './play-data.js';

export const FH = 3.2, CX = 2.9, FLOORS = 5, GATE = 6, CW = 4.6;
// 格子：f 是樓層（0 大火堆、負的在地面上），s 是左右第幾間（±1 靠樓梯、±2 靠外）。湖有兩間寬，樹有兩層高
export const cellX = c => c.s ? Math.sign(c.s) * (CX + (Math.abs(c.s) - 1) * CW + (c.room === 'lake' || c.find === 'lake' ? CW / 2 : 0)) : 0;
export const cellY = c => -c.f * FH;
export const toWorld = (c, x) => c.s ? cellX(c) - Math.sign(c.s) * x : x;
export const COST = [4, 7, 11, 15, 20, 27, 34, 41, 48, 55, 62, 68, 74, 80, 85, 90, 95], GATECOST = 100, STAYCOST = 3, RELIGHT = 1;
const VISITS = [3, 5, 7, 9];

export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Sim {
  constructor(save, seed = Date.now() & 0xffffff, known = []) {
    this.out = [];
    if (save) { Object.assign(this, JSON.parse(save)); this.r = mulberry(this.seed + (this.t * 10 | 0)); if (!this.v) this.extend(); if (!this.knock) this.snow(12); if (this.v < 3) this.dream(true); if (this.over) this.widen(); return; }
    this.seed = seed; this.r = mulberry(seed); this.t = 0; this.fire = 6; this.dug = 0; this.visits = 0; this.nextOut = 45; this.nextVisit = 0;
    this.you = '城主'; this.memory = { chase: 0, stay: 0, lamp: 0, gifts: [], refused: 0 }; this.mitten = false; this.over = false; this.gate = 'far'; this.usedPairs = []; this.combos = []; this.known = known; this.bag = []; this.taken = [];
    // 每座城的黑房間裡有什麼，都重新排
    const it = shuffle(Object.keys(ITEMS), this.r), side = shuffle([0, 1, 2, 3, 4], this.r);
    const deck = [['aqie', 'item'], ['momo', 'mural1'], ['mitten', 'lingling'], ['mural2', 'item'], ['mural3', 'ember']];
    const gives = { item: 1, mural1: 1, mitten: 1, mural2: 1, mural3: 1 };
    this.cells = {};
    deck.forEach((d, i) => { const two = side[i] % 2 ? d : [d[1], d[0]]; two.forEach((k, j) => { const s = j ? 1 : -1; this.cells[`${i + 1}:${s}`] = { f: i + 1, s, state: 'dark', find: k, item: gives[k] ? it.pop() : null, room: null, lit: true }; }); });
    this.cells['0:0'] = { f: 0, s: 0, state: 'built', room: 'hearth', lit: true };
    this.cells['6:0'] = { f: GATE, s: 0, state: 'dark', find: 'gate', room: 'gate', lit: true };
    this.folk = []; this.addFolk('xiaoman', '0:0', -.95, .95); this.addFolk('laoshi', '0:0', -2.1, .6); this.extend(); this.snow(55); this.dream();
  }
  // 第二版加的：左右兩側、地面上、籃子、心願。舊的存檔讀進來也會補上
  extend() {
    this.v = 2; const r = mulberry(this.seed ^ 0x5a17), a = r() < .5 ? -1 : 1, tf = 2 + (r() * 2 | 0), lf = 2 + (r() * 3 | 0), put = (f, s, find, up) => { this.cells[`${f}:${s}`] = { f, s, state: 'dark', find, item: null, room: LAND.includes(find) ? find : null, lit: true, up }; };
    put(tf, a * 2, 'tree'); put(lf, -a * 2, 'lake'); put(tf === 2 ? 4 : 1 + (tf > 3), a * 2, r() < .5 ? 'wood' : 'ember'); put(lf > 2 ? 1 : 4, -a * 2, 'wood'); put(-1, -1, 'up', true); put(-1, 1, 'up', true);
    this.basket = { flour: 99, mush: 0, egg: 0, jam: 0, flower: 0, fish: 0 }; this.trees = [0, 0, 0, 0]; this.wishes = []; this.nextWish = this.t + 8; this.cool = {}; this.tools = []; this.dishes = []; this.stars = []; this.letters = 0; this.books = 0; this.friends = []; this.cloth = {}; this.chats = {};
  }
  // 第四版加的：目標、擺飾、山羊的記憶。舊的城讀進來，已經做到的目標直接算過，該有的擺飾補給他
  dream(old) {
    this.v = 3; this.own = {}; this.uses = {}; this.picked = 0; this.mem = 0; this.memAt = this.t + 6; this.goals = []; this.heat = 0; if (!old) return;
    for (const c of this.built()) if (ROOMGIFT[c.room]) this.own[ROOMGIFT[c.room]] = (this.own[ROOMGIFT[c.room]] || 0) + 1;
    for (const g of GOALS) if (!/^(hand|deco|mem)$/.test(g.id)) { const [a, b] = g.p(this); if (a >= b) this.goals.push(g.id); } if (this.dug > 2) this.goals.push('hand');
  }
  goal() { return GOALS.find(g => !this.goals.includes(g.id)); }
  check() { const g = this.goal(); if (!g) return; const [a, b] = g.p(this); if (a < b) return; this.goals.push(g.id); if (g.fire) this.fire += g.fire; if (g.gift) this.gift(g.gift, 1); this.emit('goal', { g }); }
  gift(id, quiet) { this.own[id] = (this.own[id] || 0) + 1; if (!quiet) this.emit('decor', { id }); }
  // 擺飾：own 是手上還沒擺的，cells[k].deco 是擺出去的 [名字, 左右, 高, 前後, 轉幾度]
  put(k, d) { if (!this.own[d[0]]) return false; this.own[d[0]]--; (this.cells[k].deco ||= []).push(d); return true; }
  take(k, d) { const c = this.cells[k]; c.deco = c.deco.filter(x => x !== d); this.own[d[0]] = (this.own[d[0]] || 0) + 1; }
  wants(c) { const have = new Set((c.deco || []).map(d => DECOR[d[0]].tag)); return FAMS[c.fam].want.map(t => [t, have.has(t)]); }
  // 結局以後，城往兩邊變寬：外面的人要有地方住
  widen() {
    if (this.wide) return; this.wide = 1; const tree = Object.values(this.cells).find(c => c.find === 'tree'), lake = Object.values(this.cells).find(c => c.find === 'lake'), no = (f, sg) => tree.s === sg * 2 && (f === tree.f || f === tree.f - 1);
    for (let f = 1; f <= FLOORS; f++) for (const s of [-2, 2, -3, 3]) { const sg = Math.sign(s); if (this.cells[`${f}:${s}`] || no(f, sg) || (Math.abs(s) === 3 && lake.f === f && lake.s === sg * 2)) continue; this.cells[`${f}:${s}`] = { f, s, state: 'dark', find: 'ring', ring: 1, item: null, room: null, lit: true }; }
  }
  lowest() { return Math.min(FLOORS, Math.max(0, ...this.built().map(c => c.f))); }
  // 雪夜敲門：每座城的客人順序都不一樣。敲了門就一直等，不會跑掉
  snow(wait) { this.knock = { order: shuffle(GUESTIDS, mulberry(this.seed ^ 0x3b1d)), at: this.t + wait, door: null, seen: {}, no: 0, soup: 0, mail: [] }; this.bond = {}; }
  homes() { return Object.keys(this.cells).filter(k => { const c = this.cells[k]; return c.s && c.state === 'built' && !LAND.includes(c.room) && !c.guest; }); }
  answer(choice, k) {
    const K = this.knock, id = K.door; K.door = null; K.order = K.order.filter(x => x !== id); K.at = this.t + 60 + this.r() * 25;
    if (choice === 'no') { K.no++; if (!K.seen[id]) { K.seen[id] = 1; K.order.push(id); } return; }
    if (choice === 'soup') { K.soup++; const i = this.spare(); if (i) this.basket[i]--; this.fire += 2; K.mail.push({ id, at: this.t + 55 }); return; }
    const p = this.addFolk(id, '0:0', 0, 2, GUESTS[id].name); p.wx = 0; p.wy = FH; p.wz = 2; p.home = k; this.cells[k].guest = id; if (GUESTS[id].hot?.includes(this.cells[k].room)) p.small = 1; this.fire += 8; return p;
  }
  spare() { return Object.keys(this.basket).filter(i => i !== 'flour' && i !== 'flower' && this.basket[i] > 0).sort((a, b) => this.basket[b] - this.basket[a])[0]; }
  // 客人跟別人：碰第一次面說一段，第二次就定下來是熟還是鬥嘴
  bondOf(a, b) { const g = GUESTS[a] ? a : b, o = g === a ? b : a, B = GUESTS[g]?.bond[o] || (GUESTS[o] ? BONDGUEST : BONDCOLD), key = GUESTS[o] ? [a, b].sort().join('+') : g + '+' + o; return { g, o, key, type: B[0], label: B[1], n: this.bond[key] || 0, scene: n => B.slice(2 + n * 2, 4 + n * 2).map(([w, t]) => [w === 'G' ? g : w === 'O' ? o : w, t]) }; }
  bondUp(a, b) { const B = this.bondOf(a, b), n = Math.min(1, B.n), lines = B.scene(n); if (B.n < 2) { this.bond[B.key] = B.n + 1; if (B.n === 1) { this.fire += 6; if (!this.friends.some(f => f.includes(a) && f.includes(b))) this.friends.push([a, b]); this.emit('bond', { a: B.g, b: B.o, label: B.label, kind: B.type }); } } return lines; }
  save() { const o = { ...this }; delete o.r; delete o.out; return JSON.stringify(o); }
  emit(type, d = {}) { this.out.push({ type, ...d }); }
  def(p) { return FOLK[p.id] || COLD.find(c => c.id === p.id) || GUESTS[p.id]; }
  addFolk(id, cell, x = 0, z = .6, name) {
    const p = { id, name: name || FOLK[id]?.name || GUESTS[id].name, cell, x, z, path: [], act: 'idle', pose: 'idle', yo: 0, face: 0, until: this.t + 2 + this.r() * 3, mood: .6, item: null, recent: [], say: '', since: this.t };
    this.folk.push(p); return p;
  }
  get(id) { return this.folk.find(p => p.id === id); }
  built() { return Object.values(this.cells).filter(c => c.state === 'built' && c.s); }
  reach(c) {
    if (c.up) return this.dug >= 2; if (Math.abs(c.s) > 1) return this.cells[`${c.f}:${c.s - Math.sign(c.s)}`]?.state === 'built';
    return c.f === 1 || [-1, 1].some(s => { const u = this.cells[`${c.f - 1}:${s}`]; return u && u.state === 'built'; }); }
  diggable() { return Object.entries(this.cells).filter(([, c]) => c.state === 'dark' && this.reach(c) && (c.f !== GATE || this.dug >= 7)).map(([k]) => k); }
  cost(k) { return this.cells[k].f === GATE ? GATECOST : this.cells[k].ring ? 50 : Math.ceil(COST[Math.min(this.dug, COST.length - 1)] * (this.tools.includes('pick') ? .8 : 1)); }
  deepest() { return Math.max(0, ...Object.values(this.cells).filter(c => c.state !== 'dark').map(c => c.f)); }

  // 誰會走第一個？看個性，也看門口的線索
  scout(k) {
    const c = this.cells[k]; let b = null, bs = -1;
    for (const p of this.folk) {
      if (!FOLK[p.id]) continue;
      let v = FOLK[p.id].brave + (p.item === 'sword' ? 3 : 0) + (c.find === 'aqie' && p.id === 'xiaoman' ? 4 : 0) + (c.find.startsWith('mural') && p.id === 'momo' ? 4.5 : 0) + (c.find === 'lingling' && p.id === 'aqie' ? 4.5 : 0) + (/ember|wood|up/.test(c.find) && p.id === 'laoshi' ? 3 : 0) + (c.find === 'lake' && p.id === 'aqie' ? 3.5 : 0) - (this.lastScout === p.id ? 2 : 0) + ((this.seed + c.f * 7 + c.s) % 5) * .1;
      if (v > bs) { bs = v; b = p; }
    }
    return b;
  }
  dig(k) {
    const c = this.cells[k], cost = this.cost(k); if (this.fire < cost || c.state !== 'dark' || this.busyDig) return false;
    this.fire -= cost; const p = this.scout(k); this.lastScout = p.id; c.state = 'going'; this.busyDig = k;
    this.go(p, k, c.find === 'lake' ? 3.2 : c.s ? .9 : -.6, .7, { act: 'scout', pose: 'peek', dur: 99 }); this.emit('scout', { who: p.id, k }); return true;
  }
  offer(k) { // 三張房間：至少一張跟隔壁合得來
    if (this.cells[k].ring) { const have = new Set(this.built().map(c => c.room)), rest = shuffle(BUILDABLE.filter(b => !have.has(b)), this.r); return [...shuffle(HOMES, this.r).slice(0, have.has('market') && !rest.length ? 3 : 2), ...(have.has('market') ? rest.slice(0, 1) : ['market'])]; }
    const have = new Set(this.built().map(c => c.room)), pool = shuffle((this.cells[k].up ? SURFACE : BUILDABLE).filter(b => !have.has(b)), this.r);
    const good = pool.filter(b => this.links(k, b).length), pick = [];
    if (good.length) pick.push(good[0]);
    if (this.dug === 0 && !pick.includes('kitchen')) pick.push('kitchen'); else if (this.dug < 4 && !have.has('garden') && !have.has('coop') && !have.has('cellar') && !this.cells[k].up) { const g = pool.find(b => PICK[b]); if (g && !pick.includes(g)) pick.push(g); }
    for (const b of pool) if (pick.length < 3 && !pick.includes(b)) pick.push(b);
    return shuffle(pick, this.r);
  }
  near(k) { const c = this.cells[k], sg = Math.sign(c.s), q = Math.abs(c.s) > 1 ? [`${c.f}:${c.s - sg}`, `${c.f}:${c.s + sg}`] : [`${c.f}:${-c.s}`, `${c.f}:${sg * 2}`]; if (!c.up) q.push(`${c.f - 1}:${c.s}`, `${c.f + 1}:${c.s}`); return q.filter(x => this.cells[x] && this.cells[x].s && this.cells[x].state === 'built'); }
  links(k, room) { return this.near(k).flatMap(q => { const o = this.cells[q].room, m = COMBOS.find(m => (m.a === room && m.b === o) || (m.b === room && m.a === o)); return m ? [{ m, q }] : []; }); }
  build(k, room) {
    const c = this.cells[k]; c.state = 'built'; c.room = room; c.lit = true; c.born = this.t; if (PICK[room]) { c.stock = 3; c.grow = this.t; } this.dug++; this.busyDig = null; this.emit('built', { k, room }); if (ROOMGIFT[room]) this.gift(ROOMGIFT[room]); if (c.ring) { const used = new Set(Object.values(this.cells).map(c => c.fam)), i = FAMS.findIndex((_, i) => !used.has(i)); if (i >= 0) { c.fam = i; this.emit('movein', { k, fam: i }); } }
    for (const { m, q } of this.links(k, room)) { this.combos.push({ id: m.id, k, q }); this.emit('combo', { m, k, q, fresh: !this.known.includes(m.id) }); if (!this.known.includes(m.id)) this.known.push(m.id); }
    // 最喜歡這間的人，馬上想去看
    for (const p of this.folk) if (p.act === 'scout') { p.until = this.t; p.act = 'idle'; }
    const fans = this.folk.filter(p => this.like(p, room) >= 2).slice(0, 3); for (const p of fans) if (!this.tied(p)) this.choose(p, k);
    if (this.visits < VISITS.length && this.dug >= VISITS[this.visits]) this.nextVisit = this.t + 7;
    if (this.dug >= 7 && this.gate === 'far') this.gate = 'near';
  }
  found(k) { const c = this.cells[k]; c.state = 'ruin'; if (FOLK[c.find]) this.addFolk(c.find, k, -.9, .3); if (c.find === 'mitten') this.mitten = true; if (c.find === 'ember') this.fire += 15; if (c.find === 'wood') this.fire += 12; if (c.item) this.bag.push(c.item); }
  give(item, id) { const p = this.get(id); if (p.item) this.bag.push(p.item); p.item = item; this.bag = this.bag.filter((x, i) => i !== this.bag.indexOf(item)); p.mood = Math.min(1, p.mood + (ITEMS[item].best === id ? .4 : .2)); this.memory.gifts.push([item, id]); return p; }
  like(p, room) { return (this.def(p).likes[room] ?? 1) + (p.item && ITEMS[p.item].room === room ? 1.5 : 0); }

  go(p, cell, x, z, then) {
    // 路線：走到樓梯口 → 爬 → 走到位置。座標是整座城的；半路改變主意也走得通
    const from = this.cells[p.cell], to = this.cells[cell], wx = toWorld(to, x), path = [];
    if (p.wx === undefined) { p.wx = toWorld(from, p.x); p.wy = cellY(from); p.wz = p.z; }
    const y0 = -Math.round(-p.wy / FH) * FH, y1 = cellY(to), side = v => Math.abs(v) < .65 ? 0 : Math.sign(v), col = v => Math.abs(v) < .65 ? 0 : Math.abs(v) < 5.2 ? 1 : Math.abs(v) < 9.8 ? 2 : 3, gap = (a, b, sg, y) => { for (let c = a; c > b; c--) path.push([sg * (5.2 + (c - 2) * CW), y, 1.05, 'walk']); for (let c = a; c < b; c++) path.push([sg * (5.2 + (c - 1) * CW), y, 1.05, 'walk']); }, wide = to.f === 0 || to.f === GATE, sg = side(p.wx);
    const out = () => { if (col(p.wx) > 1) gap(col(p.wx), 1, sg, y0); };
    if (Math.abs(p.wy - y0) > .05) path.push([0, y1, -.62, 'climb']);
    else if (y0 !== y1) { out(); if (y0 !== 0 && y0 !== -GATE * FH && sg) path.push([sg * .7, y0, .3, 'walk']); path.push([0, y0, -.62, 'walk'], [0, y1, -.62, 'climb']); }
    else if (sg !== side(wx)) { out(); path.push([0, y0, to.f === 0 ? -.62 : .4, 'walk']); }
    else if (col(p.wx) !== col(wx)) gap(col(p.wx), col(wx), sg, y0);
    if (path.length && !wide && !(col(p.wx) && y0 === y1 && sg === side(wx))) { path.push([Math.sign(to.s) * .7, y1, .5, 'walk']); if (col(wx) > 1) gap(1, col(wx), Math.sign(to.s), y1); }
    path.push([wx, y1, z, 'walk']);
    p.path = path; p.cell = cell; p.then = then; p.act = 'move'; p.pose = 'walk'; p.yo = 0;
  }
  choose(p, force) {
    const opts = [];
    for (const [k, c] of Object.entries(this.cells)) {
      if (c.state !== 'built' || (!c.lit && c.s)) continue; if (c.room === 'gate' && !this.over) continue;
      const spots = ROOMS[c.room].spots, free = spots.map((_, i) => i).filter(i => !this.folk.some(q => q !== p && q.cell === k && q.spot === i));
      if (!free.length) continue;
      const like = this.like(p, c.room); if (like < .5 && k !== force) continue;
      const far = Math.abs(this.cells[p.cell].f - c.f), others = this.folk.filter(q => q !== p && q.cell === k).length;
      const v = like * 1.5 - p.recent.lastIndexOf(k) * .9 - far * .25 + Math.min(2, others) * .55 + this.r() * 2.4 + (this.t - (c.born ?? -99) < 20 ? 1.5 : 0) + (k === force ? 50 : 0) + (p.home === k ? 1.4 : 0) + (c.guest && c.guest !== p.id && FOLK[p.id] && (this.bond[c.guest + '+' + p.id] || 0) < 2 ? .8 : 0) - (k === p.cell ? 2.5 : 0) + (this.friends.some(f => f.includes(p.id) && this.folk.some(q => q !== p && q.cell === k && f.includes(q.id))) ? 1.6 : 0) - (c.room === 'hearth' ? .8 : 0);
      opts.push([v, k, free]);
    }
    if (!opts.length) { p.until = this.t + 3; return; }
    opts.sort((a, b) => b[0] - a[0]); const [, k, free] = opts[0], room = this.cells[k].room, i = free[free.length > 1 && this.r() < .35 ? 1 : 0], sp = ROOMS[room].spots[i];
    p.recent = [...p.recent, k].slice(-3); p.spot = i; const s = Math.sign(this.cells[k].s);
    this.go(p, k, sp[0], sp[1], { act: room, pose: sp[3], yo: sp[4] || 0, face: sp[2] * (s > 0 ? -1 : 1), dur: 7 + this.r() * 5 });
    p.say = GUESTS[p.id] ? GUESTS[p.id].think[this.r() * 3 | 0] : FOLK[p.id] ? FOLK[p.id].think[room] || (room === 'gate' ? '我去看看那扇門。' : room === 'market' ? '看看今天有什麼可以換。' : '去看看新鄰居。') : (room === 'hearth' ? COLDTHINK.hearth : COLDTHINK.any)[this.r() * 3 | 0];
    if (this.r() < .55 || force) this.emit('say', { who: p.id, text: p.say });
  }
  // 正在忙不能打斷的事：探路、去點熄掉的燈
  tied(p) { const a = p.act === 'move' ? p.then.act : p.act; return a === 'scout' || a === 'relight' || a === 'hold'; }
  move(p, dt) {
    const q = p.path[0]; if (!q) return true;
    const dx = q[0] - p.wx, dy = q[1] - p.wy, dz = q[2] - p.wz, d = Math.hypot(dx, dy, dz), sp = (this.def(p).speed || 1.15) * (q[3] === 'climb' ? 1.9 : 1.25) * dt;
    p.pose = q[3]; if (q[3] === 'walk' && d > .02) p.face = Math.atan2(dx, dz) * 180 / Math.PI; else p.face = 180;
    if (d <= sp) { [p.wx, p.wy, p.wz] = q; p.path.shift(); return !p.path.length; }
    p.wx += dx / d * sp; p.wy += dy / d * sp; p.wz += dz / d * sp; return false;
  }
  yieldOf(p, k) { const c = this.cells[k], l = this.like(p, c.room); return 1 + Math.min(3, c.deco?.length || 0) + (c.guest ? 1 : 0) + (l >= 2 ? 1 : 0) + (this.combos.some(m => m.k === k || m.q === k) ? 1 : 0); }
  step(dt) {
    this.t += dt; this.heat *= Math.exp(-dt / 60); let blocked = !!this.busyDig; if ((this.tick = (this.tick || 0) + dt) > 1) { this.tick = 0; this.check(); }
    for (const p of this.folk) {
      if (p.act === 'move') {
        if (this.move(p, dt)) {
          const a = p.then; p.act = a.act; p.pose = a.pose; p.yo = a.yo || 0; if (a.face !== undefined) p.face = a.face; p.until = this.t + a.dur; p.since = this.t;
          if (a.act === 'scout') this.emit('arrive', { who: p.id, k: this.busyDig }); else if (a.act === 'relight') { const c = this.cells[p.cell]; if (!c.lit) { c.lit = true; this.emit('relit', { k: p.cell, who: p.id }); } p.until = this.t + 1; }
          else this.meet(p);
        }
      } else if (this.t >= p.until && p.act !== 'scout' && p.act !== 'hold') {
        if (ROOMS[p.act] && this.cells[p.cell].lit) { const n = this.yieldOf(p, p.cell); this.fire += n; this.heat += n; p.mood = Math.max(0, Math.min(1, p.mood + (this.like(p, p.act) >= 2 ? .08 : -.05))); this.emit('spark', { who: p.id, n }); }
        p.spot = undefined; this.choose(p);
      }
    }
    for (const c of Object.values(this.cells)) if (c.state === 'built' && PICK[c.room]) { if (c.stock >= 3) c.grow = this.t; else if (this.t - c.grow > 13) { c.stock++; c.grow = this.t; } }
    if (this.t > this.nextWish) { this.nextWish = this.t + 22 + this.r() * 14; if (this.wishes.length < 2) this.wish(); }
    { const K = this.knock; if (!K.door && K.order.length && this.dug >= 3 && this.t > K.at && !blocked && !this.nextVisit && this.homes().length) { K.door = K.order[0]; this.hut = 1; this.emit('knock', { id: K.door }); } }
    // 冷風把某一間的燈吹熄
    if (this.t > this.nextOut && !blocked && this.dug >= 2 && !this.over && !this.tools.includes('lamp')) {
      const b = Object.entries(this.cells).filter(([, c]) => c.s && !LAND.includes(c.room) && c.state === 'built' && c.lit && this.t - c.born > 15); this.nextOut = this.t + 55 + this.r() * 30;
      if (b.length) { const [k, c] = b[this.r() * b.length | 0]; c.lit = false; c.outAt = this.t; this.emit('out', { k }); }
    }
    for (const [k, c] of Object.entries(this.cells)) if (!c.lit && c.state === 'built' && this.t - c.outAt > 11 && !c.going) {
      const m = this.get('xiaoman'); if (m && !this.tied(m)) { c.going = 1; m.spot = undefined; this.go(m, k, .6, .7, { act: 'relight', pose: 'cheer', dur: 2 }); this.emit('say', { who: 'xiaoman', text: '燈熄了？交給我！' }); }
    }
    for (const c of Object.values(this.cells)) if (c.lit) c.going = 0;
    if (this.nextVisit && this.t > this.nextVisit && !blocked) { this.nextVisit = 0; if (!this.over) this.emit('visit', { n: this.visits++ }); }
  }
  has(room) { return Object.values(this.cells).some(c => c.state === 'built' && c.room === room && c.lit); }
  keyOf(room) { return Object.keys(this.cells).find(k => this.cells[k].room === room && this.cells[k].state === 'built'); }
  // 心願：居民自己開口，做到了火會大很多
  wish() {
    const free = this.folk.filter(p => !this.wishes.some(w => w.id === p.id) && !this.tied(p)); if (!free.length) return; const p = free[this.r() * free.length | 0];
    const ing = Object.keys(PICK).filter(r => this.has(r)).map(r => PICK[r]), ts = Object.keys(WISHES).filter(t => WISHES[t].need.every(n => this.has(n)) && t !== this.lastWish && (t !== 'dish' || ing.length) && (t !== 'tea' || this.folk.length > 2) && (t !== 'color' || FOLK[p.id] || GUESTS[p.id]) && (t !== 'wood' || this.dug < 6)); if (!ts.length) return;
    const t = ts[this.r() * ts.length | 0], w = { id: p.id, type: t }; if (t === 'dish') { const l = (GUESTS[p.id] || TASTE[FOLK[p.id] ? p.id : 'cold']).love; w.x = ing.includes(l) && this.r() < .6 ? l : ing[this.r() * ing.length | 0]; }
    if (t === 'tea') { const o = this.folk.filter(q => q !== p); w.y = o[this.r() * o.length | 0].id; }
    this.lastWish = t; w.text = WISHES[t].ask[this.r() * WISHES[t].ask.length | 0]; this.wishes.push(w); this.emit('wish', w);
  }
  grant(type, ids = [], x) { const hit = this.wishes.filter(w => w.type === type && (type === 'wood' || ids.includes(w.id)) && (!w.x || (x || '').split('+').includes(w.x)) && (!w.y || ids.includes(w.y))); this.wishes = this.wishes.filter(w => !hit.includes(w)); for (const w of hit) { this.fire += 8; const p = this.get(w.id); if (p) p.mood = 1; this.emit('granted', w); } this.nextWish = Math.min(this.nextWish, this.t + 14); return hit; }
  chop(i) { if (this.t < this.trees[i]) return 0; this.trees[i] = this.t + 34; const n = 2 + (this.tools.includes('bellows') ? 2 : 0); this.fire += n; this.picked++; this.grant('wood'); return n; }
  pickup(k) { const c = this.cells[k]; if (!c.stock) return null; c.stock--; const i = PICK[c.room]; this.basket[i]++; this.picked++; this.fire += 1; return i; }
  ready(room) { return this.has(room) && this.t >= (this.cool[room] || 0); }
  used(room, s) { this.cool[room] = this.t + s; const n = this.uses[room] = (this.uses[room] || 0) + 1; if (n === 1 && VERBGIFT[room]) this.gift(VERBGIFT[room]); else if (n % 4 === 0) this.gift(DIDS[this.r() * DIDS.length | 0]); }
  cook(a, b) { const id = [a, b].sort().join('+'); for (const x of [a, b]) if (x !== 'flour') this.basket[x]--; const fresh = !this.dishes.includes(id); if (fresh) this.dishes.push(id); this.fire += 4 + (fresh ? 4 : 0) + (this.tools.includes('pot') ? 3 : 0); this.used('kitchen', 16); return { id, name: DISHES[id][0], desc: DISHES[id][1], fresh }; }
  relight(k) { const c = this.cells[k]; if (c.lit || this.fire < RELIGHT) return false; this.fire -= RELIGHT; c.lit = true; this.emit('relit', { k }); return true; }
  meet(p) {
    const q = this.folk.find(q => q !== p && q.cell === p.cell && ROOMS[q.act] && this.t - (q.chat ?? -99) > 14); if (!q || this.t - (p.chat ?? -99) < 14) return;
    if (GUESTS[p.id] || GUESTS[q.id]) { const B = this.bondOf(p.id, q.id); if (B.n > 1) return; p.chat = q.chat = this.t; p.until = Math.max(p.until, this.t + 7); q.until = Math.max(q.until, this.t + 7); this.emit('chat', { lines: this.bondUp(p.id, q.id), pair: [p.id, q.id] }); return; }
    const c = PAIRS.map((x, i) => [x, i]).filter(([x, i]) => ((x[0] === p.id && x[1] === q.id) || (x[0] === q.id && x[1] === p.id)) && !this.usedPairs.includes(i)); if (!c.length) return;
    const [x, i] = c[this.r() * c.length | 0]; this.usedPairs.push(i); if (this.usedPairs.length > PAIRS.length - 4) this.usedPairs = this.usedPairs.slice(8);
    p.chat = q.chat = this.t; p.until = Math.max(p.until, this.t + 7); q.until = Math.max(q.until, this.t + 7); this.emit('chat', { lines: x.slice(2), pair: [p.id, q.id] });
  }
  visit(choice, name) {
    if (choice === 'chase') { this.memory.chase++; for (const p of this.folk) if (p.id === 'xiaoman') p.mood = Math.max(0, p.mood - .15); }
    if (choice === 'stay') { this.memory.stay++; this.fire = Math.max(0, this.fire - STAYCOST); }
    if (choice === 'lamp') { const c = COLD[this.memory.lamp++]; const p = this.addFolk(c.id, '0:0', .9, .9, name); p.arrived = this.t; return p; }
  }
  canLamp() { return this.mitten && this.memory.lamp < COLD.length; }
}
