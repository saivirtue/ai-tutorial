// 人：把幾個模型的頭、身體拆開重組，重新上色；會走路、會轉頭、手上可以拿東西
import { THREE, A, CLIP, Build, SOLID, GLOW, scene, rand, clamp, damp, angTo } from './world.js';
const { cloneSkinned } = THREE;

// ---------- 顏色 ----------
// 每個模型的貼圖是 8x4 格漸層。這裡寫哪一格換成什麼顏色（上、下）
const SKIN = ['#f8cdae', '#f0a47c'], TAN = ['#e2ab84', '#c08058'], PALE = ['#fbe0d0', '#e8b8a0'];
const HAIR = { red: ['#c86a3c', '#7a3420'], brown: ['#7a5238', '#3c2418'], dark: ['#3a3038', '#141018'], grey: ['#c4c0bc', '#7c7672'], white: ['#f2f0ec', '#b4b0ac'], blond: ['#f0d088', '#c08c44'], chest: ['#9a5c34', '#54301c'], ash: ['#a89478', '#6a5a48'] };
const CLOTH = { red: ['#d4604c', '#7c2420'], wine: ['#a83c50', '#54182c'], green: ['#4c9c64', '#1c4c3c'], moss: ['#7c8c4c', '#3c4824'], blue: ['#5c88b8', '#28486c'], sky: ['#94c0dc', '#4c7c9c'], cream: ['#f0e4cc', '#b8a080'], white: ['#f6f4ee', '#b4b8bc'], brown: ['#a47850', '#583c28'], grey: ['#9c9ca4', '#54545c'], navy: ['#4c5484', '#20243c'], plum: ['#8c6ca4', '#40305c'], pink: ['#f0a0b0', '#b05c74'], gold: ['#e8b850', '#985c1c'], black: ['#4c4850', '#1c181c'], teal: ['#4c9c98', '#1c4c50'], rust: ['#c87c48', '#6c3818'] };
// 身體：r＝短上衣（盜賊）、b＝毛邊背心（野蠻人）、m＝長外套（法師）、k＝鐵甲（騎士）
const BODY = {
  r: { model: 'h_rogue', pre: 'Rogue_', cloth: ['0,1', '1,1', '1,2'], cape: 'Rogue_Cape', capeCell: '1,1' },
  b: { model: 'h_barb', pre: 'Barbarian_', cloth: ['0,1', '1,1'], trim: '2,1', cape: 'Barbarian_Cape' },
  m: { model: 'h_mage', pre: 'Mage_', cloth: ['0,1', '1,1', '7,1'], cape: 'Mage_Cape', trim: '0,2', capeCell: '2,1' },
  k: { model: 'knight', pre: 'Knight_', cloth: [], cape: 'Knight_Cape', capeCell: '0,1' },
};
// 頭：w＝中長髮、s＝短髮、t＝旁分、o＝光頭大鬍子、h＝連帽
const HEAD = { w: ['h_rogue', 'Rogue_Head', '1,0'], s: ['h_mage', 'Mage_Head', '1,0'], t: ['knight', 'Knight_Head', '1,0'], o: ['h_barb', 'Barbarian_Head', '1,0'], h: ['npc', 'Rogue_Head_Hooded', '1,0'] };
const PARTS = ['Body', 'ArmLeft', 'ArmRight', 'LegLeft', 'LegRight'];

const L = (head, hair, body, cloth, o = {}) => ({ head, hair, body, cloth, ...o });
export const LOOK = {
  // 活著的人
  mona: L('w', 'dark', 'r', 'red', { cape: 0, sc: 1.02, skin: TAN }),
  fia: L('w', 'red', 'r', 'green', { cape: 'green', sc: 0.9 }),
  al: L('s', 'brown', 'm', 'rust', { hat: 1, hatC: 'rust', cape: 0, sc: 0.76, skin: PALE }),
  rock: L('t', 'blond', 'b', 'cream', { cape: 0, sc: 0.98 }),
  gren: L('o', 'brown', 'b', 'brown', { cape: 0, sc: 1.16, skin: TAN }),
  mira: L('w', 'chest', 'm', 'red', { cape: 0, sc: 0.84, skin: PALE }),
  tak: L('o', 'white', 'm', 'moss', { cape: 0, sc: 0.94, skin: TAN }),
  popo: L('w', 'white', 'm', 'plum', { cape: 'plum', sc: 0.86 }),
  mimi: L('w', 'blond', 'r', 'pink', { cape: 0, sc: 0.62, skin: PALE }),
  he: L('s', 'dark', 'm', 'blue', { cape: 0, sc: 0.88, skin: PALE }),
  // 下面的人（想起來以後的樣子）
  vik: L('t', 'grey', 'k', null, { cape: 'blue', sc: 1.06, skin: TAN }),
  oa: L('o', 'grey', 'b', 'white', { cape: 0, sc: 1.02 }),
  bo: L('s', 'chest', 'b', 'cream', { cape: 0, sc: 0.92, skin: PALE }),
  seth: L('t', 'red', 'b', 'rust', { cape: 0, sc: 1.0, skin: TAN }),
  dora: L('w', 'grey', 'm', 'gold', { cape: 'wine', sc: 0.9 }),
  hack: L('t', 'dark', 'b', 'navy', { cape: 0, sc: 1.14, skin: TAN }),
  beth: L('w', 'brown', 'm', 'rust', { cape: 0, sc: 0.94, skin: PALE }),
  ida: L('w', 'white', 'r', 'moss', { cape: 'moss', sc: 0.92, skin: TAN }),
  spar: L('w', 'blond', 'r', 'sky', { cape: 0, sc: 0.78 }),
  lina: L('w', 'dark', 'r', 'pink', { cape: 0, sc: 0.94, skin: PALE }),
  dune: L('h', 'red', 'r', 'green', { cape: 'green', hood: 'green', sc: 1.1, skin: TAN }),
  lorn: L('o', 'white', 'b', 'grey', { cape: 0, sc: 1.08, skin: TAN }),
  lu: L('w', 'ash', 'b', 'sky', { cape: 0, sc: 0.95 }),
  shan: L('w', 'dark', 'm', 'sky', { cape: 0, sc: 0.95, skin: PALE }),
  nel: L('s', 'blond', 'r', 'navy', { cape: 'navy', sc: 0.98 }),
  ann: L('w', 'chest', 'm', 'white', { cape: 'sky', sc: 0.98, skin: PALE }),
  ella: L('w', 'red', 'm', 'grey', { cape: 0, sc: 0.8 }),
  toma: L('t', 'red', 'b', 'black', { cape: 0, sc: 1.12, skin: TAN }),
};
// 沒想起來的人：都是骨頭，只差衣服
const SKEL = { a: ['skel_minion', ['Skeleton_Minion_Cloak']], b: ['skel_mage', ['Skeleton_Mage_Hat']], c: ['skel_rogue', ['Skeleton_Rogue_Hood', 'Skeleton_Rogue_Cape']], d: ['skel_warrior', ['Skeleton_Warrior_Helmet', 'Skeleton_Warrior_Cloak']], a2: ['skel_minion', []] };

const texCache = new Map();
function paint(model, map, cells) {
  const key = model + JSON.stringify(cells); if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'), S = 256; c.width = c.height = S; const g = c.getContext('2d'); g.drawImage(map.image, 0, 0, S, S);
  for (const k in cells) { const [x, y] = k.split(',').map(Number), w = S / 8, h = S / 4, gr = g.createLinearGradient(0, y * h, 0, y * h + h); gr.addColorStop(0, cells[k][0]); gr.addColorStop(1, cells[k][1]); g.fillStyle = gr; g.fillRect(x * w, y * h, w, h); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; texCache.set(key, t); return t;
}
function matFor(src, tex) { const m = new THREE.MeshStandardMaterial({ map: tex || src.map, roughness: 0.85, metalness: 0 }); m.emissive.setHex(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = 0.06; return m; }

// 身體＋頭 組成一個人
function human(k) {
  const l = LOOK[k], B = BODY[l.body], root = cloneSkinned(A[B.model].scene), cells = { '0,0': l.skin || SKIN };
  if (l.cloth) for (const c of B.cloth) cells[c] = CLOTH[l.cloth]; if (B.trim && l.trim) cells[B.trim] = CLOTH[l.trim]; if (l.cape && B.capeCell) cells[B.capeCell] = CLOTH[l.cape];
  const keep = new Set(PARTS.map(p => B.pre + p)); if (l.cape) keep.add(B.cape); if (l.hat) keep.add('Mage_Hat');
  if (l.hatC && l.body === 'm') cells['0,1'] = CLOTH[l.hatC];
  const mats = [], m0 = {}, kill = []; let skel = null;
  root.traverse(o => { if (!o.isMesh) return; if (o.isSkinnedMesh) skel = o.skeleton; if (!keep.has(o.name)) { kill.push(o); return; } m0.m = m0.m || matFor(o.material, paint(B.model, o.material.map, cells)); o.material = m0.m; });
  mats.push(m0.m); kill.forEach(o => o.removeFromParent());
  const [hm, hn, hc] = HEAD[l.head], hcells = { '0,0': l.skin || SKIN, [hc]: HAIR[l.hair] }; if (l.hood) { hcells['0,1'] = CLOTH[l.hood]; hcells['1,1'] = CLOTH[l.hood]; }
  let src; A[hm].scene.traverse(o => { if (o.name === hn) src = o; });
  const h = new THREE.SkinnedMesh(src.geometry, matFor(src.material, paint(hm, src.material.map, hcells))); h.bind(skel, src.bindMatrix); mats.push(h.material); let rig; root.traverse(o => { if (o.isSkinnedMesh && !rig) rig = o.parent; }); rig.add(h);
  return { root, mats, sc: l.sc };
}
function bones(kind, tint) {
  const [m, hide] = SKEL[kind] || SKEL.a, root = cloneSkinned(A[m].scene), mats = [], map = new Map(), kill = [];
  root.traverse(o => { if (!o.isMesh) return; if (hide.includes(o.name)) { kill.push(o); return; } if (!map.has(o.material)) { const n = matFor(o.material); if (/Eyes/.test(o.name)) { n.emissiveIntensity = 1.2; n.emissive.setHex(0xffb060); } n.color.setHex(tint || 0xffffff); map.set(o.material, n); mats.push(n); } o.material = map.get(o.material); });
  kill.forEach(o => o.removeFromParent()); return { root, mats, sc: 1 };
}

export const figure = k => (SKEL[k] ? bones(k) : human(k));

// ---------- 手上的東西 ----------
const made = {};
const PROP = {
  lantern: b => { b.cyl(0.02, 0.3, '#4c4038', 0, -0.3, 0); b.cyl(0.16, 0.05, '#4c4038', 0, -0.36, 0); b.cyl(0.16, 0.05, '#4c4038', 0, -0.72, 0); for (const a of [0, 1.57, 3.14, 4.71]) b.box(0.03, 0.34, 0.03, '#4c4038', Math.cos(a) * 0.13, -0.7, Math.sin(a) * 0.13); },
  sack: b => { b.ball(0.42, '#a88860', 0, 0, 0, 1.05); b.ball(0.12, '#8c6c48', 0, 0.45, 0); },
  loaf: b => { b.ball(0.24, '#b0682c', 0, 0, 0, 0.62, 1.3); b.box(0.24, 0.02, 0.04, '#e0a860', 0, 0.13, -0.1); b.box(0.24, 0.02, 0.04, '#e0a860', 0, 0.14, 0.05); },
  book: b => { b.box(0.3, 0.05, 0.44, '#8c3c34', -0.15, 0, 0, 0, 0, 0.12); b.box(0.3, 0.05, 0.44, '#8c3c34', 0.15, 0, 0, 0, 0, -0.12); b.box(0.27, 0.05, 0.4, '#f0e4cc', -0.14, 0.04, 0, 0, 0, 0.12); b.box(0.27, 0.05, 0.4, '#f0e4cc', 0.14, 0.04, 0, 0, 0, -0.12); },
  quill: b => { b.cyl(0.02, 0.3, '#f0f0f0', 0, 0, 0, { rx: 0.4 }); b.box(0.02, 0.24, 0.1, '#f4f4f8', 0, 0.16, 0.08, 0, 0.4); },
  cup: b => { b.cyl(0.13, 0.24, '#a47850', 0, 0, 0, { seg: 8 }); b.box(0.05, 0.14, 0.1, '#7c5838', 0, 0.05, 0.17); b.cyl(0.11, 0.03, '#f4e8c0', 0, 0.23, 0, { seg: 8 }); },
  hammer: b => { b.cyl(0.035, 0.75, '#8c6040', 0, -0.15, 0); b.box(0.2, 0.2, 0.42, '#6c7078', 0, 0.5, 0); },
  tongs: b => { b.box(0.05, 0.9, 0.05, '#54565c', 0.05, 0, 0, 0, 0, 0.06); b.box(0.05, 0.9, 0.05, '#54565c', -0.05, 0, 0, 0, 0, -0.06); b.box(0.1, 0.32, 0.08, '#ff8c3c', 0, 0.85, 0); },
  can: b => { b.cyl(0.18, 0.3, '#7c8c94', 0, -0.2, 0, { seg: 8 }); b.cyl(0.035, 0.34, '#7c8c94', 0, -0.08, 0.24, { rx: 0.9 }); b.box(0.04, 0.05, 0.3, '#5c6c74', 0, 0.12, 0); },
  sheet: b => { b.box(0.7, 0.06, 0.5, '#f4f0e8', 0, 0, 0); b.box(0.66, 0.06, 0.2, '#dcd4c8', 0, -0.04, 0.2, 0, 0.5); },
  dress: b => { b.box(0.2, 0.18, 0.08, '#f0a0b0', 0, 0.2, 0); b.cyl(0.2, 0.26, '#f0a0b0', 0, -0.04, 0, { top: 0.5, seg: 7, flat: 0.5 }); },
  arrow: b => { b.cyl(0.018, 0.9, '#c8a070', 0, -0.4, 0); b.cyl(0.05, 0.12, '#8c9098', 0, 0.5, 0, { top: 0.05, seg: 5 }); b.box(0.14, 0.18, 0.02, '#e86850', 0, -0.4, 0, 0.3); },
  bow: b => { for (let i = -4; i <= 4; i++) b.box(0.05, 0.2, 0.06, '#7c5030', 0, i * 0.17 - 0.1, Math.cos(i / 4 * 1.4) * 0.34 - 0.1, 0, i * 0.16); b.box(0.012, 1.4, 0.012, '#f0f0e8', 0, -0.7, -0.05); },
  shield: b => { b.cyl(0.55, 0.1, '#7c5c3c', 0, 0, 0, { rx: 1.57, seg: 12 }); b.cyl(0.18, 0.18, '#8c9098', 0, 0, 0.05, { rx: 1.57, seg: 8 }); },
  map: b => { b.box(0.62, 0.02, 0.46, '#e8d4a4', 0, 0, 0, 0, 0.5); b.box(0.4, 0.022, 0.02, '#a43c2c', 0.02, 0.006, 0, 0.4, 0.5); },
  beans: b => { b.cyl(0.16, 0.2, '#b06c48', 0, -0.1, 0, { top: 1.2, seg: 8 }); for (let i = 0; i < 3; i++) b.ball(0.07, '#6cb058', (i - 1) * 0.09, 0.2 + (i % 2) * 0.08, 0); },
  stick: b => { b.cyl(0.03, 1.0, '#8c6040', 0, -0.3, 0); },
  dough: b => { b.ball(0.26, '#f4e4c4', 0, 0, 0, 0.6); },
  band: b => { b.box(0.3, 0.05, 0.12, '#f0ece0', 0, 0, 0); b.box(0.05, 0.05, 0.3, '#e0d8c8', 0.12, 0, 0.12, 0.4); },
};
export function prop(k) {
  if (k === 'xbow') return A.h_crossbow.scene.clone(); if (k === 'rshield') { const o = A.h_shield_round.scene.clone(); return o; }
  if (!made[k]) { const b = new Build(); PROP[k](b); made[k] = b.mesh(SOLID); if (k === 'lantern') { const g = new Build(); g.ball(0.11, '#ffc860', 0, -0.55, 0, 1.3); made[k].add(g.mesh(GLOW)); } }
  return made[k].clone();
}

// ---------- 會動的人 ----------
export const actors = new Set();
export class Actor {
  constructor(id, o = {}) {
    this.id = id; this.o = o; this.dir = o.dir || 0; this.want = null; this.path = []; this.speed = 4.4; this.lock = 0; this.held = {}; this.g = new THREE.Group(); this.sc = 1; this.glow = 0; this.head = null; this.lookT = null; this.ly = 0; this.lp = 0; this.talkT = 0; this.gen = null; this.wait = 0; this.base = 'Idle';
    this.shape(o.skel ? bones(o.skel, o.tint) : human(o.look || id), o.sc); this.g.position.set(o.x || 0, o.y || 0, o.z || 0); scene.add(this.g); actors.add(this); this.play(o.anim || 'Idle', { fade: 0 }); this.mix.update(rand(0, 1));
  }
  get x() { return this.g.position.x; } get z() { return this.g.position.z; } set x(v) { this.g.position.x = v; } set z(v) { this.g.position.z = v; }
  shape(s, sc) { if (this.root) this.root.removeFromParent(); this.root = s.root; this.mats = s.mats; this.sc = sc || s.sc; this.root.scale.setScalar(this.sc); this.g.add(this.root); this.mix = new THREE.AnimationMixer(this.root); this.pure = new Map(); this.bn = null; this.acts = {}; this.cur = null; this.curA = null; this.head = this.root.getObjectByName('head'); this.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } }); }
  // 骨頭 → 人
  human(as) { const h = this.held; this.o.skel = null; if (as) this.id = as; this.braid = 0; const a = this.cur; this.shape(human(this.id)); this.play(a || 'Idle', { fade: 0 }); for (const k in h) { this.held[k] = null; this.hold(k, h[k]); } }
  hold(slot, k, o = {}) { // slot：r 右手、l 左手、b 背後
    const cur = this.root.getObjectByName('H_' + slot); if (cur) cur.removeFromParent(); this.held[slot] = k; if (!k) { delete this.held[slot]; return; }
    const b = this.root.getObjectByName(slot === 'b' ? 'chest' : 'handslot' + slot); if (!b) return; const m = prop(k); m.name = 'H_' + slot; const w = new THREE.Group(); w.name = 'H_' + slot; m.name = ''; w.add(m); if (slot === 'b') w.position.set(0, 0.25, -0.45); if (o.s) w.scale.setScalar(o.s); if (o.p) w.position.set(...o.p); if (o.r) w.rotation.set(...o.r); b.add(w); return w;
  }
  // 沒有臉：頭變成一塊燒黑的炭
  faceless() { const b = new Build(); b.ball(0.58, '#2c1c18', 0, 0.42, 0.02, 1.04); this.root.traverse(o => { if (o.isMesh && /Eye|Head|Skull|Jaw|Helmet/i.test(o.name)) o.visible = false; }); const g = new Build(); for (let i = 0; i < 9; i++) g.ball(rand(0.03, 0.06), '#ff7020', rand(-0.32, 0.32), 0.92, rand(-0.3, 0.3)); const w = new THREE.Group(); w.add(b.mesh(SOLID), g.mesh(GLOW)); this.head.add(w); }
  play(name, { loop = true, ts = 1, fade = 0.18 } = {}) {
    const c = CLIP[name]; if (!c) return 0; if (loop && this.cur === name) { this.curA.timeScale = ts; return c.duration / ts; }
    this.undo(); const a = this.acts[name] || (this.acts[name] = this.mix.clipAction(c)); a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = ts; if (fade) a.fadeIn(fade); a.play();
    if (this.curA && this.curA !== a) { if (fade) this.curA.fadeOut(fade); else this.curA.stop(); } this.curA = a; this.cur = name; return c.duration / Math.abs(ts);
  }
  // 做一個動作，做完回到平常的樣子
  once(name, ts = 1, keep) { const d = this.play(name, { loop: false, ts, fade: 0.1 }); this.lock = keep ? 1e9 : d - 0.12; return d; }
  free() { this.lock = 0; }
  rest(name) { this.base = name; if (this.lock <= 0 && !this.path.length) this.play(name); } // 平常的姿勢
  face(t) { this.want = typeof t === 'number' ? t : angTo(this, t); }
  go(path, speed) { this.path = path || []; if (speed) this.speed = speed; this.lock = 0; }
  stop() { this.path = []; }
  look(t) { this.lookT = t; }
  // 動作裡沒有變化的關節，動畫庫不會每一格重寫。所以自己加上去的角度，下一格要先拿掉，不然會一直累積（頭會轉一整圈）
  undo() { for (const [b, q] of this.pure) b.quaternion.copy(q); }
  keep(b) { let q = this.pure.get(b); if (!q) this.pure.set(b, q = new THREE.Quaternion()); q.copy(b.quaternion); return b; }
  talk(sec) { this.talkT = sec; }
  light(k) { this.glow = k; }
  top() { if (!this.head) return this.g.position.y + 2.4; const e = this.head.matrixWorld.elements; return e[13] + 1.12 * this.sc; } // 頭頂多高
  update(dt) {
    if (this.gen) { if (typeof this.wait === 'function' ? this.wait() : (this.wait -= dt) <= 0) { const r = this.gen.next(); if (r.done) this.gen = null; else this.wait = r.value ?? 0; } }
    if (this.lock > 0) this.lock -= dt;
    if (this.path.length && this.lock <= 0) {
      const p = this.path[0], d = Math.hypot(p.x - this.x, p.z - this.z), s = this.speed * dt; this.want = Math.atan2(p.x - this.x, p.z - this.z);
      if (d <= s) { this.x = p.x; this.z = p.z; this.path.shift(); } else { this.x += (p.x - this.x) / d * s; this.z += (p.z - this.z) / d * s; }
      if (this.path.length) { const run = this.speed > 3; this.play(run ? 'Running_A' : 'Walking_A', { ts: run ? this.speed / 4.6 / Math.sqrt(this.sc) : this.speed / 1.7 }); }
    } else if (this.lock <= 0) this.play(this.base);
    if (this.floor) { const y = this.floor(this.x, this.z); this.g.position.y = damp(this.g.position.y, y, 14, dt); }
    if (this.want !== null) { let d = this.want - this.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); this.dir += d * (1 - Math.exp(-11 * dt)); }
    this.g.rotation.y = this.dir; this.undo(); this.mix.update(dt);
    // 轉頭看人；說話時頭會點
    if (this.head) {
      let y = 0, p = 0; if (this.lookT) { let d = angTo(this, this.lookT) - this.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 2) y = clamp(d, -1, 1); if (this.lookT.py !== undefined) p = this.lookT.py; }
      this.ly = damp(this.ly, y, 6, dt); this.lp = damp(this.lp, p, 6, dt); if (this.talkT > 0) { this.talkT -= dt; this.tk = (this.tk || 0) + dt; } const nod = this.talkT > 0 ? Math.sin(this.tk * 11) * 0.07 : 0;
      this.keep(this.head).rotateY(this.ly); this.head.rotateX(this.lp + nod);
    }
    if (this.braid) { this.bt = (this.bt || 0) + dt * 4.2; const s = Math.sin(this.bt), g = n => (this.bn = this.bn || {})[n] || (this.bn[n] = this.root.getObjectByName(n)); for (const [k, d] of [['l', 1], ['r', -1]]) { const u = g('upperarm' + k), w = g('lowerarm' + k); if (u && w) { this.keep(u).rotateX(-0.35 + s * d * 0.16); this.keep(w).rotateX(-0.55 + s * d * 0.3); } } }
    for (const m of this.mats) m.emissiveIntensity = damp(m.emissiveIntensity, 0.06 + this.glow, 5, dt);
  }
  remove() { actors.delete(this); this.g.removeFromParent(); this.mix.stopAllAction(); for (const m of this.mats) m.dispose(); }
}
export const stepActors = dt => { for (const a of actors) a.update(dt); };
export const clearActors = () => { for (const a of [...actors]) a.remove(); };
