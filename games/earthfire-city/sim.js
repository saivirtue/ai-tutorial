// 地火城的規則。沒有畫面，可以在背景直接跑（見 tools/simulate.mjs）
import { ROOMS, BUILDABLE, FOLK, COLD, COLDTHINK, ITEMS, COMBOS, PAIRS } from './data.js';

export const FH = 3.2, CX = 2.9, FLOORS = 5, GATE = 6;
export const COST = [4, 6, 9, 13, 17, 21, 25, 29, 33, 37], GATECOST = 40, STAYCOST = 3, RELIGHT = 1;
const VISITS = [3, 5, 7, 9];

export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Sim {
  constructor(save, seed = Date.now() & 0xffffff, known = []) {
    this.out = [];
    if (save) { Object.assign(this, JSON.parse(save)); this.r = mulberry(this.seed + (this.t * 10 | 0)); return; }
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
    this.folk = []; this.addFolk('xiaoman', '0:0', -.95, .95); this.addFolk('laoshi', '0:0', -2.1, .6);
  }
  save() { const o = { ...this }; delete o.r; delete o.out; return JSON.stringify(o); }
  emit(type, d = {}) { this.out.push({ type, ...d }); }
  def(p) { return FOLK[p.id] || COLD.find(c => c.id === p.id); }
  addFolk(id, cell, x = 0, z = .6, name) {
    const p = { id, name: name || FOLK[id].name, cell, x, z, path: [], act: 'idle', pose: 'idle', yo: 0, face: 0, until: this.t + 2 + this.r() * 3, mood: .6, item: null, recent: [], say: '', since: this.t };
    this.folk.push(p); return p;
  }
  get(id) { return this.folk.find(p => p.id === id); }
  built() { return Object.values(this.cells).filter(c => c.state === 'built' && c.s); }
  reach(c) { return c.f === 1 || [-1, 1].some(s => { const u = this.cells[`${c.f - 1}:${s}`]; return u && u.state === 'built'; }); }
  diggable() { return Object.entries(this.cells).filter(([, c]) => c.state === 'dark' && this.reach(c) && (c.f !== GATE || this.dug >= 6)).map(([k]) => k); }
  cost(k) { return this.cells[k].f === GATE ? GATECOST : COST[Math.min(this.dug, COST.length - 1)]; }
  deepest() { return Math.max(0, ...Object.values(this.cells).filter(c => c.state !== 'dark').map(c => c.f)); }

  // 誰會走第一個？看個性，也看門口的線索
  scout(k) {
    const c = this.cells[k]; let b = null, bs = -1;
    for (const p of this.folk) {
      if (!FOLK[p.id]) continue;
      let v = FOLK[p.id].brave + (p.item === 'sword' ? 3 : 0) + (c.find === 'aqie' && p.id === 'xiaoman' ? 4 : 0) + (c.find.startsWith('mural') && p.id === 'momo' ? 4.5 : 0) + (c.find === 'lingling' && p.id === 'aqie' ? 4.5 : 0) + (c.find === 'ember' && p.id === 'laoshi' ? 3 : 0) - (this.lastScout === p.id ? 2 : 0) + ((this.seed + c.f * 7 + c.s) % 5) * .1;
      if (v > bs) { bs = v; b = p; }
    }
    return b;
  }
  dig(k) {
    const c = this.cells[k], cost = this.cost(k); if (this.fire < cost || c.state !== 'dark' || this.busyDig) return false;
    this.fire -= cost; const p = this.scout(k); this.lastScout = p.id; c.state = 'going'; this.busyDig = k;
    this.go(p, k, c.s ? .9 : -.6, .7, { act: 'scout', pose: 'peek', dur: 99 }); this.emit('scout', { who: p.id, k }); return true;
  }
  offer(k) { // 三張房間：至少一張跟隔壁合得來
    const have = new Set(this.built().map(c => c.room)), pool = shuffle(BUILDABLE.filter(b => !have.has(b)), this.r);
    const good = pool.filter(b => this.links(k, b).length), pick = [];
    if (good.length) pick.push(good[0]);
    for (const b of pool) if (pick.length < 3 && !pick.includes(b)) pick.push(b);
    return shuffle(pick, this.r);
  }
  near(k) { const c = this.cells[k]; return [`${c.f}:${-c.s}`, `${c.f - 1}:${c.s}`, `${c.f + 1}:${c.s}`].filter(q => this.cells[q] && this.cells[q].state === 'built'); }
  links(k, room) { return this.near(k).flatMap(q => { const o = this.cells[q].room, m = COMBOS.find(m => (m.a === room && m.b === o) || (m.b === room && m.a === o)); return m ? [{ m, q }] : []; }); }
  build(k, room) {
    const c = this.cells[k]; c.state = 'built'; c.room = room; c.lit = true; c.born = this.t; this.dug++; this.busyDig = null; this.emit('built', { k, room });
    for (const { m, q } of this.links(k, room)) { this.combos.push({ id: m.id, k, q }); this.emit('combo', { m, k, q, fresh: !this.known.includes(m.id) }); if (!this.known.includes(m.id)) this.known.push(m.id); }
    // 最喜歡這間的人，馬上想去看
    for (const p of this.folk) if (p.act === 'scout') { p.until = this.t; p.act = 'idle'; }
    const fans = this.folk.filter(p => this.like(p, room) >= 2).slice(0, 3); for (const p of fans) if (!this.tied(p)) this.choose(p, k);
    if (this.visits < VISITS.length && this.dug >= VISITS[this.visits]) this.nextVisit = this.t + 7;
    if (this.dug >= 6 && this.gate === 'far') this.gate = 'near';
  }
  found(k) { const c = this.cells[k]; c.state = 'ruin'; if (FOLK[c.find]) this.addFolk(c.find, k, -.9, .3); if (c.find === 'mitten') this.mitten = true; if (c.find === 'ember') this.fire += 15; if (c.item) this.bag.push(c.item); }
  give(item, id) { const p = this.get(id); if (p.item) this.bag.push(p.item); p.item = item; this.bag = this.bag.filter((x, i) => i !== this.bag.indexOf(item)); p.mood = Math.min(1, p.mood + (ITEMS[item].best === id ? .4 : .2)); this.memory.gifts.push([item, id]); return p; }
  like(p, room) { return (this.def(p).likes[room] ?? 1) + (p.item && ITEMS[p.item].room === room ? 1.5 : 0); }

  go(p, cell, x, z, then) {
    // 路線：走到樓梯口 → 爬 → 走到位置。座標是整座城的；半路改變主意也走得通
    const from = this.cells[p.cell], to = this.cells[cell], wx = to.s ? (to.s > 0 ? CX - x : -CX + x) : x, path = [];
    if (p.wx === undefined) { p.wx = from.s ? (from.s > 0 ? CX - p.x : -CX + p.x) : p.x; p.wy = -from.f * FH; p.wz = p.z; }
    const y0 = -Math.round(-p.wy / FH) * FH, y1 = -to.f * FH, side = v => Math.abs(v) < .65 ? 0 : Math.sign(v), wide = to.f === 0 || to.f === GATE;
    if (Math.abs(p.wy - y0) > .05) path.push([0, y1, -.62, 'climb']);
    else if (y0 !== y1) { if (y0 !== 0 && y0 !== -GATE * FH && side(p.wx)) path.push([side(p.wx) * .7, y0, .3, 'walk']); path.push([0, y0, -.62, 'walk'], [0, y1, -.62, 'climb']); }
    else if (side(p.wx) !== side(wx)) path.push([0, y0, to.f === 0 ? -.62 : .4, 'walk']);
    if (path.length && !wide) path.push([to.s * .7, y1, .5, 'walk']);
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
      const v = like * 1.5 - p.recent.lastIndexOf(k) * .9 - far * .25 + Math.min(2, others) * .55 + this.r() * 2.4 + (this.t - (c.born ?? -99) < 20 ? 1.5 : 0) + (k === force ? 50 : 0) - (k === p.cell ? 2.5 : 0) - (c.room === 'hearth' ? .8 : 0);
      opts.push([v, k, free]);
    }
    if (!opts.length) { p.until = this.t + 3; return; }
    opts.sort((a, b) => b[0] - a[0]); const [, k, free] = opts[0], room = this.cells[k].room, i = free[free.length > 1 && this.r() < .35 ? 1 : 0], sp = ROOMS[room].spots[i];
    p.recent = [...p.recent, k].slice(-3); p.spot = i; const s = this.cells[k].s;
    this.go(p, k, sp[0], sp[1], { act: room, pose: sp[3], yo: sp[4] || 0, face: sp[2] * (s > 0 ? -1 : 1), dur: 7 + this.r() * 5 });
    p.say = FOLK[p.id] ? FOLK[p.id].think[room] || '我去看看那扇門。' : (room === 'hearth' ? COLDTHINK.hearth : COLDTHINK.any)[this.r() * 3 | 0];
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
  yieldOf(p, k) { const c = this.cells[k], l = this.like(p, c.room); return 1 + (l >= 2 ? 1 : 0) + (this.combos.some(m => m.k === k || m.q === k) ? 1 : 0); }
  step(dt) {
    this.t += dt; let blocked = !!this.busyDig;
    for (const p of this.folk) {
      if (p.act === 'move') {
        if (this.move(p, dt)) {
          const a = p.then; p.act = a.act; p.pose = a.pose; p.yo = a.yo || 0; if (a.face !== undefined) p.face = a.face; p.until = this.t + a.dur; p.since = this.t;
          if (a.act === 'scout') this.emit('arrive', { who: p.id, k: this.busyDig }); else if (a.act === 'relight') { const c = this.cells[p.cell]; if (!c.lit) { c.lit = true; this.emit('relit', { k: p.cell, who: p.id }); } p.until = this.t + 1; }
          else this.meet(p);
        }
      } else if (this.t >= p.until && p.act !== 'scout' && p.act !== 'hold') {
        if (ROOMS[p.act] && this.cells[p.cell].lit) { const n = this.yieldOf(p, p.cell); this.fire += n; p.mood = Math.max(0, Math.min(1, p.mood + (this.like(p, p.act) >= 2 ? .08 : -.05))); this.emit('spark', { who: p.id, n }); }
        p.spot = undefined; this.choose(p);
      }
    }
    // 冷風把某一間的燈吹熄
    if (this.t > this.nextOut && !blocked && this.dug >= 2 && !this.over) {
      const b = Object.entries(this.cells).filter(([, c]) => c.s && c.state === 'built' && c.lit && this.t - c.born > 15); this.nextOut = this.t + 55 + this.r() * 30;
      if (b.length) { const [k, c] = b[this.r() * b.length | 0]; c.lit = false; c.outAt = this.t; this.emit('out', { k }); }
    }
    for (const [k, c] of Object.entries(this.cells)) if (!c.lit && c.state === 'built' && this.t - c.outAt > 11 && !c.going) {
      const m = this.get('xiaoman'); if (m && !this.tied(m)) { c.going = 1; m.spot = undefined; this.go(m, k, .6, .7, { act: 'relight', pose: 'cheer', dur: 2 }); this.emit('say', { who: 'xiaoman', text: '燈熄了？交給我！' }); }
    }
    for (const c of Object.values(this.cells)) if (c.lit) c.going = 0;
    if (this.nextVisit && this.t > this.nextVisit && !blocked) { this.nextVisit = 0; this.emit('visit', { n: this.visits++ }); }
  }
  relight(k) { const c = this.cells[k]; if (c.lit || this.fire < RELIGHT) return false; this.fire -= RELIGHT; c.lit = true; this.emit('relit', { k }); return true; }
  meet(p) {
    const q = this.folk.find(q => q !== p && q.cell === p.cell && ROOMS[q.act] && this.t - (q.chat ?? -99) > 14); if (!q || this.t - (p.chat ?? -99) < 14) return;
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
