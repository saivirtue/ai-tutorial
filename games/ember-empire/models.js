// 手工模型：全部用程式把方塊、圓柱、石頭拼起來，合併成一個網格（一座建築只畫一次）。
// 沒有貼圖，顏色存在頂點上；glow＝自己會發光的地方（窗、爐口、礦脈）。
import * as THREE from './vendor/three.bundle.js';
import { WALL, arc } from './walls.js';

let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + R() * (b - a);
const PAL = [
  { wood: 0x8a5a34, dark: 0x5c3a24, light: 0xb98550, stone: 0x8d857c, stone2: 0x6c665f, roof: 0x9a4a30, roof2: 0x8a4029, cloth: 0xe08a2e, cloth2: 0xf4c869, metal: 0x9aa0a8, trim: 0xd9b36a },
  { wood: 0x574a58, dark: 0x3a3140, light: 0x80707e, stone: 0x6f7378, stone2: 0x4c5056, roof: 0x3d4a48, roof2: 0x364240, cloth: 0x4fae6d, cloth2: 0xa8e0a0, metal: 0x707a78, trim: 0xe3dcc4 },
  { wood: 0x7a4a3a, dark: 0x4a2c2a, light: 0xa8705a, stone: 0x7d6a68, stone2: 0x5a4a4c, roof: 0x7c3050, roof2: 0x6a2946, cloth: 0xc83c78, cloth2: 0xf0a0c0, metal: 0x80787c, trim: 0xe8d4b8 },
]; // 0 守火人、1 骷髏、2 獸人
class B { // 建模用的積木箱
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; }
  add(geo, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, s = o.s || [1, 1, 1];
    if (o.j) { // 稍微敲歪一點，看起來像手工的；同一個角的點要一起動
      const P = g.attributes.position, m = new Map();
      for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(3)).join(); if (!m.has(k)) m.set(k, [rr(-o.j, o.j), rr(-o.j, o.j), rr(-o.j, o.j)]); const d = m.get(k); P.setXYZ(i, P.getX(i) + d[0], P.getY(i) + d[1], P.getZ(i) + d[2]); }
    }
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s)));
    g.computeVertexNormals();
    const c = new THREE.Color(col), P = g.attributes.position, N = g.attributes.normal, v = o.flat ? 0 : 0.09;
    for (let i = 0; i < P.count; i += 3) { const k = 1 + rr(-v, v); for (let q = i; q < i + 3; q++) { this.p.push(P.getX(q), P.getY(q), P.getZ(q)); this.n.push(N.getX(q), N.getY(q), N.getZ(q)); const ao = 0.72 + 0.28 * Math.min(1, Math.max(0, P.getY(q)) / 1.2); this.c.push(c.r * k * ao, c.g * k * ao, c.b * k * ao); this.g.push(o.glow || 0); } }
    return this;
  }
  box(w, h, d, col, x, y, z, rx, ry, rz, o) { return this.add(new THREE.BoxGeometry(w, h, d), col, x, y, z, rx, ry, rz, o); }
  cyl(a, b, h, n, col, x, y, z, rx, ry, rz, o) { return this.add(new THREE.CylinderGeometry(a, b, h, n), col, x, y, z, rx, ry, rz, o); }
  rock(r, col, x, y, z, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.d || 0), col, x, y, z, rr(0, 3), rr(0, 3), rr(0, 3), { j: r * 0.16, ...o }); }
  log(r, h, P, x, y, z, rx, ry, rz) { this.cyl(r, r * 1.05, h, 7, P.wood, x, y, z, rx, ry, rz, { j: r * 0.08 }); return this.cyl(r * 0.82, r * 0.82, h + 0.04, 7, P.light, x, y, z, rx, ry, rz); }
  geo() { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aGlow', this.g, 1); g.computeBoundingSphere(); return g; }
}
// 火堆底座：一圈石頭和交叉的柴
function hearth(b, P, r = 1.15, logs = 5) {
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rr(-.1, .1); b.rock(rr(.32, .44) * r, i % 3 ? P.stone : P.stone2, Math.cos(a) * r, .16, Math.sin(a) * r); }
  b.cyl(r * .85, r * .9, .12, 10, 0x2a2220, 0, .06, 0);
  for (let i = 0; i < logs; i++) { const a = i / logs * 6.283; b.log(.13 * r, 1.25 * r, P, Math.cos(a) * .36 * r, .5 * r, Math.sin(a) * .36 * r, Math.sin(a) * -.62, 0, Math.cos(a) * .62); }
}
function flag(b, P, x, z, h = 3.4, ry = 0) { // 旗子：會垂下來的三角布
  b.cyl(.07, .09, h, 6, P.dark, x, h / 2, z); b.rock(.14, P.trim, x, h + .05, z);
  const s = Math.sin(ry), c = Math.cos(ry), sh = [[0, 0], [1.15, -.12], [1.05, -1.0], [.6, -.8], [0, -1.15]], g = new THREE.BufferGeometry(), v = [];
  for (const side of [.02, -.02]) for (const t of [[0, 1, 4], [1, 3, 4], [1, 2, 3]]) for (const i of side > 0 ? [t[0], t[2], t[1]] : t) v.push(sh[i][0], sh[i][1], side + Math.sin(sh[i][0] * 3) * .08);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.add(g, P.cloth, x + c * .06, h - .15, z - s * .06, 0, ry, 0);
}
function gable(b, P, w, h, d, x, y, z, ry = 0) { // 斜屋頂：兩片板＋一片片木瓦
  const a = Math.atan2(h, d / 2), L = Math.hypot(h, d / 2) + .25, M = new THREE.Matrix4().makeRotationY(ry);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) {
    const t = (i + .5) / 3, p = new THREE.Vector3((k - 1.5) * w / 4, h * (1 - t) + .06 * (3 - i), s * d / 2 * t * 1.08).applyMatrix4(M), e = new THREE.Euler().setFromRotationMatrix(M.clone().multiply(new THREE.Matrix4().makeRotationX(s * a)));
    b.box(w / 4 * .97, .1, L / 3 * 1.18, (i + k) % 2 ? P.roof : P.roof2, x + p.x, y + p.y, z + p.z, e.x, e.y, e.z, { j: .025 });
  }
  const p = new THREE.Vector3(1, 0, 0).applyMatrix4(M); b.cyl(.09, .09, w * 1.12, 6, P.dark, x, y + h + .14, z, 0, ry, Math.PI / 2);
  return p;
}
const bones = (b, P, n, r) => { for (let i = 0; i < n; i++) { const a = rr(0, 6.28); b.cyl(.06, .16, rr(1.2, 2.2), 5, P.trim, Math.cos(a) * r, .7, Math.sin(a) * r, Math.sin(a) * .5, 0, -Math.cos(a) * .5); } };

const stakes = (b, P, n, r) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .22; if (Math.abs(a - 1.57) < .5) continue; b.cyl(0, .17, 1.9, 5, P.wood, Math.cos(a) * r, .8, Math.sin(a) * r, Math.sin(a) * .35, 0, -Math.cos(a) * .35); } };

const make = {
  home(b, P, own) { // 大篝火：三層石台、四根柱子、旗子
    b.cyl(4.1, 4.4, .4, 12, P.stone2, 0, .2, 0, 0, 0, 0, { j: .08 }).cyl(3.1, 3.35, .4, 12, P.stone, 0, .58, 0, 0, .2, 0, { j: .07 }).cyl(2.1, 2.3, .4, 10, P.stone2, 0, .95, 0, 0, 0, 0, { j: .06 });
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; b.rock(.42, P.stone, Math.cos(a) * 1.75, 1.3, Math.sin(a) * 1.75); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; b.log(.2, 2.3, P, Math.cos(a) * .62, 2, Math.sin(a) * .62, Math.sin(a) * -.55, 0, Math.cos(a) * .55); }
    for (const [x, z] of [[-3.5, -1.9], [3.5, -1.9], [-3.5, 2.1], [3.5, 2.1]]) {
      if (own === 2) { b.log(.36, 3.2, P, x, 1.6, z).box(.95, .8, .8, P.cloth, x, 2.5, z, 0, x * .1, 0, { j: .06 }).box(.2, .16, .1, 0xffd0a0, x - .2, 2.6, z + .42, 0, 0, 0, { glow: 1 }).box(.2, .16, .1, 0xffd0a0, x + .2, 2.6, z + .42, 0, 0, 0, { glow: 1 }); for (const s of [-1, 1]) b.cyl(0, .15, .9, 5, P.trim, x + s * .55, 3.1, z, 0, 0, -s * .5).cyl(0, .09, .4, 5, P.trim, x + s * .2, 2.3, z + .5, .3); } // 圖騰柱
      else if (own) { for (let k = 0; k < 4; k++) b.cyl(.2 - k * .04, .26 - k * .04, 1, 6, P.trim, x * (1 - k * .05), .5 + k * .85, z * (1 - k * .05), z * -.03 * k, 0, x * .03 * k, { j: .05 }); b.cyl(0, .16, .8, 5, P.trim, x * .8, 4.1, z * .8, -z * .1, 0, x * .1); }
      else { b.box(.75, .5, .75, P.stone2, x, .3, z, 0, .1, 0, { j: .05 }).cyl(.27, .33, 2.6, 8, P.stone, x, 1.7, z, 0, 0, 0, { j: .04 }).box(.72, .26, .72, P.trim, x, 3.1, z).cyl(.34, .2, .3, 7, P.metal, x, 3.38, z).rock(.24, 0xffb45a, x, 3.6, z, { glow: 1 }); }
    }
    flag(b, P, -2.5, -3.2, 5, .3); flag(b, P, 2.2, -3.4, 5, .1); if (own === 1) bones(b, P, 7, 4.7); if (own === 2) stakes(b, P, 14, 5);
    for (let i = 0; i < 4; i++) b.box(1.5 - i * .1, .22, .5, P.stone, 0, .12 + i * .24, 4.6 - i * .5, 0, 0, 0, { j: .03 }); // 台階
  },
  // 大篝火燒旺以後長成王城。n＝朝北（自己這邊），s＝朝南（對方那邊）：出兵的那一面留空，房子都蓋在背面
  home1n(b, P, own) { make.home(b, P, own); city(b, P, own, 1, 1); }, home2n(b, P, own) { make.home(b, P, own); city(b, P, own, 2, 1); },
  home1s(b, P, own) { make.home(b, P, own); city(b, P, own, 1, -1); }, home2s(b, P, own) { make.home(b, P, own); city(b, P, own, 2, -1); },
  lumber(b, P) { // 伐木場：小木屋、鋸木架、木柴堆
    hearth(b, P);
    for (let i = 0; i < 5; i++) { b.log(.17, 2.7, P, -2.3, .2 + i * .33, -1.7, 0, 0, Math.PI / 2).log(.17, 2.7, P, -2.3, .2 + i * .33, -3.5, 0, 0, Math.PI / 2).log(.17, 1.9, P, -3.6, .36 + i * .33, -2.6, Math.PI / 2).log(.17, 1.9, P, -1, .36 + i * .33, -2.6, Math.PI / 2); }
    gable(b, P, 3.3, 1.2, 2.6, -2.3, 1.85, -2.6); b.box(.6, 1.05, .1, P.dark, -2.3, .6, -1.5).box(.4, .4, .08, 0xffc070, -3.05, 1.15, -1.48, 0, 0, 0, { glow: .9 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.log(.24, 2, P, 1.8 + i * .5 + r * .25, .24 + r * .42, -2.7, Math.PI / 2);
    for (const x of [2.1, 3.3]) { b.box(.1, 1.1, .1, P.dark, x, .5, .5, .5).box(.1, 1.1, .1, P.dark, x, .5, .5, -.5); } b.log(.2, 2.2, P, 2.7, .95, .5, 0, 0, Math.PI / 2);
    b.cyl(.38, .46, .5, 8, P.wood, -2.7, .25, .6).cyl(.34, .34, .52, 8, P.light, -2.7, .25, .6).cyl(.045, .045, 1, 5, P.light, -2.45, .85, .6, 0, 0, -.6).box(.36, .3, .07, P.metal, -2.72, .58, .6, 0, 0, -.6);
  },
  forge(b, P) { // 鐵匠鋪：石屋、煙囪、爐口、鐵砧
    hearth(b, P);
    b.box(3, 1.7, 2, P.stone, -1.9, .85, -2.8, 0, 0, 0, { j: .06 }); for (let i = 0; i < 12; i++) b.box(rr(.4, .7), .3, .12, i % 2 ? P.stone2 : P.stone, rr(-3.1, -.7), rr(.2, 1.5), -1.78);
    gable(b, P, 3.5, 1.05, 2.6, -1.9, 1.7, -2.8);
    b.box(1, 3.9, 1, P.stone2, .3, 1.95, -3, 0, 0, 0, { j: .07 }).box(1.25, .28, 1.25, P.stone, .3, 3.95, -3).box(.66, .1, .66, 0xff7a30, .3, 4.08, -3, 0, 0, 0, { glow: .8 });
    b.box(1, .9, .14, P.dark, -1.9, .55, -1.72).box(.76, .66, .1, 0xff8432, -1.9, .5, -1.64, 0, 0, 0, { glow: 1.4 });
    b.cyl(.36, .42, .6, 8, P.wood, 2.4, .3, -.5).box(.95, .22, .36, P.metal, 2.4, .86, -.5).box(.42, .24, .3, P.metal, 2.4, .66, -.5).cyl(0, .16, .45, 6, P.metal, 3.05, .87, -.5, 0, 0, -Math.PI / 2);
    b.cyl(.45, .38, .75, 9, P.wood, 2.9, .37, -2.3).cyl(.47, .47, .08, 9, P.metal, 2.9, .55, -2.3).cyl(.38, .38, .04, 9, 0x3f7c96, 2.9, .75, -2.3);
    for (let i = 0; i < 5; i++) b.box(.62, .13, .2, P.metal, -3.1 + (i % 2) * .16, .08 + i * .13, .4, 0, i % 2 ? .1 : 1.5, 0);
    b.rock(.5, 0x6b5a50, 1.6, .25, -2).rock(.36, 0xb06a48, 2, .2, -1.6);
  },
  barracks(b, P, own) { // 兵營：長帳篷、武器架、木樁假人
    hearth(b, P);
    const g = new THREE.BufferGeometry(), w = 2.1, h = 2.6, z0 = -4, z1 = -1.7, v = [];
    const q = (a, b2, c, d) => v.push(...a, ...b2, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 4; i++) { const x0 = -4.1 + i * 1.05, x1 = x0 + 1.05, m = (z0 + z1) / 2, s0 = i % 2 ? .12 : 0, s1 = i % 2 ? 0 : .12; q([x0, 0, z1], [x1, 0, z1], [x1, h - s1, m], [x0, h - s0, m]); q([x1, 0, z0], [x0, 0, z0], [x0, h - s0, m], [x1, h - s1, m]); }
    v.push(.1, 0, z1, .1, 0, z0, .1, h, (z0 + z1) / 2); v.push(-4.1, 0, z0, -4.1, 0, z1, -4.1, h, (z0 + z1) / 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.add(g, own ? P.light : P.cloth, 0, 0, 0);
    for (let i = 0; i < 3; i++) b.box(.32, .03, 2.9, P.cloth2, -3.5 + i * 1.5, 1.36, -2.25, 1.15, 0, 0);
    b.cyl(.09, .09, 4.7, 6, P.dark, -2, h + .06, -2.85, 0, 0, Math.PI / 2).box(.05, 1.3, .8, P.dark, .14, .65, -2.85);
    for (const x of [1.6, 3.5]) b.box(.13, 1.5, .13, P.dark, x, .75, -2.6); b.box(2.1, .12, .12, P.wood, 2.55, 1.35, -2.6).box(2.1, .12, .12, P.wood, 2.55, .5, -2.6);
    for (let i = 0; i < 4; i++) { const x = 1.85 + i * .46; b.cyl(.04, .04, 2, 5, P.light, x, 1, -2.42, .12); if (i % 2) b.cyl(0, .12, .42, 4, P.metal, x, 2.15, -2.3, .12); else b.box(.4, .34, .06, P.metal, x + .08, 1.85, -2.33, .12); }
    b.cyl(.5, .5, .1, 10, P.cloth, 2.4, .62, -2.25, 1.35).cyl(.2, .2, .16, 8, P.metal, 2.4, .62, -2.22, 1.35);
    b.cyl(.13, .15, 1.9, 6, P.wood, -3, .95, .5).box(1.3, .16, .16, P.wood, -3, 1.3, .5, 0, .2).cyl(.36, .3, .8, 7, 0xc9a55c, -3, 1.05, .5).rock(.28, 0xd8b56a, -3, 1.85, .5);
    flag(b, P, .9, -3.7, 4.4, .2);
  },
  tower(b, P, own) { // 瞭望塔：石腳、木架、頂上的火籃
    hearth(b, P, .9, 4); const cz = -2.7;
    b.cyl(1.5, 1.75, .8, 8, P.stone2, 0, .4, cz, 0, .3, 0, { j: .1 });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.log(.17, 5, P, x * .88, 3.1, cz + z * .88, z * -.06, 0, x * .06);
    for (let k = 0; k < 3; k++) { const y = 1.5 + k * 1.35, r = 1.02 - k * .1; for (const s of [-1, 1]) { b.box(r * 2, .14, .1, P.wood, 0, y, cz + s * r).box(.1, .14, r * 2, P.wood, s * r, y, cz).box(r * 2.4, .1, .08, P.dark, 0, y + .66, cz + s * r * .97, 0, 0, k % 2 ? .6 : -.6); } }
    b.box(3, .2, 3, P.light, 0, 5.5, cz, 0, 0, 0, { j: .03 }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { b.box(.42, .85, .12, i % 2 ? P.wood : P.dark, -1.2 + i * .6, 6, cz + s * 1.42).box(.12, .85, .42, i % 2 ? P.wood : P.dark, s * 1.42, 6, cz - 1.2 + i * .6); }
    b.cyl(.75, .4, .6, 8, P.metal, 0, 6, cz); for (let i = 0; i < 4; i++) b.box(.09, 1.3, .09, P.dark, i % 2 ? .3 : -.3, 5.1, cz + 1.05 + (i > 1 ? .02 : 0), .08);
    b.cyl(.52, .52, .12, 9, P.cloth, 0, 4.6, cz + 1.12, 1.5).cyl(.2, .2, .16, 8, P.trim, 0, 4.6, cz + 1.15, 1.5);
    for (let i = 0; i < 5; i++) { const a = i / 5 * 2.6 + .3; b.cyl(0, .16, 1.5, 5, P.light, Math.cos(a) * 3.2, .7, Math.sin(a) * 2.6 - 1, .3, 0, -Math.cos(a) * .4); } if (own === 1) bones(b, P, 4, 3);
  },
  beacon(b, P, own) { // 大燈塔：石砌高塔、繞塔的階梯、頂上的大火盆
    hearth(b, P, .9, 4); const cz = -2.9;
    b.cyl(2.3, 2.6, .7, 10, P.stone2, 0, .35, cz, 0, 0, 0, { j: .1 });
    for (let k = 0; k < 7; k++) b.cyl(1.55 - k * .12, 1.68 - k * .12, 1.05, 9, k % 2 ? P.stone : P.stone2, 0, 1.2 + k * 1.03, cz, 0, k * .2, 0, { j: .05 });
    for (let i = 0; i < 20; i++) { const a = i * .42 + .6, y = .8 + i * .33, rad = 1.95 - i * .04; b.box(.75, .14, .5, P.wood, Math.cos(a) * rad, y, cz + Math.sin(a) * rad, 0, -a, 0, { j: .02 }); }
    for (const y of [2.6, 4.7, 6.8]) b.box(.4, .62, .14, 0xffd890, 0, y, cz + 1.62 - y * .115, -.1, 0, 0, { glow: 1.1 });
    b.cyl(1.5, .9, .5, 9, P.trim, 0, 8.35, cz).cyl(1.75, 1.35, .7, 9, P.metal, 0, 8.9, cz, 0, .2);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.cyl(0, .14, .9, 5, P.trim, Math.cos(a) * 1.65, 9.5, cz + Math.sin(a) * 1.65, Math.sin(a) * .3, 0, -Math.cos(a) * .3); }
    flag(b, P, -2.4, -4.2, 4, .2); flag(b, P, 2.1, -4.2, 4, .1); if (own === 1) bones(b, P, 5, 3.4); if (own === 2) stakes(b, P, 6, 3.8);
  },
  shrine(b, P) { // 薪火堂：石階、四根柱子、尖屋頂，中間供著一盆火
    hearth(b, P); const cz = -2.7;
    for (let i = 0; i < 3; i++) b.box(4.4 - i * .5, .26, 3.6 - i * .5, i % 2 ? P.stone : P.stone2, 0, .13 + i * .26, cz, 0, 0, 0, { j: .03 });
    for (const x of [-1.5, 1.5]) for (const z of [-1.1, 1.1]) b.cyl(.2, .25, 2.9, 8, P.stone, x, 2.2, cz + z, 0, 0, 0, { j: .02 }).box(.56, .2, .56, P.trim, x, 3.7, cz + z);
    for (const x of [-1.5, 1.5]) b.box(.4, .3, 3, P.wood, x, 3.95, cz); for (const z of [-1.1, 1.1]) b.box(3.6, .3, .35, P.wood, 0, 3.95, cz + z);
    for (const x of [-1.7, 1.7]) b.cyl(0, .22, 1.1, 5, P.trim, x, 4.6, cz + 1.2).cyl(0, .22, 1.1, 5, P.trim, x, 4.6, cz - 1.2);
    b.cyl(.35, .5, 1.2, 8, P.stone2, 0, 1.4, cz).cyl(.95, .5, .5, 9, P.metal, 0, 2.2, cz).rock(.4, 0xffb45a, 0, 2.5, cz, { glow: 1.3 });
    for (const x of [-1, 1]) b.box(.7, 1.5, .06, P.cloth, x * 1.5, 2.6, cz + 1.4, 0, 0, 0, { j: .03 }).box(.7, .2, .08, P.cloth2, x * 1.5, 2, cz + 1.42);
  },
  crypt(b, P) { // 墓穴：石砌拱門、發綠光的洞口、歪掉的墓碑和骨頭
    hearth(b, P); const cz = -2.8;
    b.rock(2.2, P.stone2, 0, .4, cz - .5, { s: [1.2, .95, .9], d: 1 }).box(2.4, .5, .9, P.stone, 0, 2.6, cz + 1, 0, 0, 0, { j: .06 });
    for (const x of [-1, 1]) b.box(.6, 2.5, .9, P.stone, x * 1.05, 1.25, cz + 1, 0, 0, 0, { j: .06 }); b.box(1.5, 2.2, .12, 0x54e07a, 0, 1.1, cz + 1.1, 0, 0, 0, { glow: 1 });
    b.rock(.42, P.trim, 0, 3.15, cz + 1.05, { d: 1 }).box(.13, .14, .1, 0x54e07a, -.15, 3.18, cz + 1.45, 0, 0, 0, { glow: 1.6 }).box(.13, .14, .1, 0x54e07a, .15, 3.18, cz + 1.45, 0, 0, 0, { glow: 1.6 });
    for (const [x, z, r] of [[-3, -.4, .15], [-3.7, -2, -.2], [3, -.6, -.14], [3.8, -2.2, .2], [2.5, -3.9, .1]]) b.box(.8, 1.3, .24, P.stone, x, .6, z, 0, r, r, { j: .05 }).cyl(.4, .4, .24, 9, P.stone, x - r * 1.2, 1.25, z, Math.PI / 2, 0, 0); bones(b, P, 6, 3.5);
  },
  warcamp(b, P) { // 戰營：獸皮帳、木樁、插著戰旗的骨架
    hearth(b, P); stakes(b, P, 13, 4.4);
    for (const [x, z, s] of [[-1.7, -2.6, 1], [1.9, -2.9, .8]]) { b.cyl(.12 * s, 1.7 * s, 2.7 * s, 6, P.light, x, 1.35 * s, z, 0, .4, 0, { j: .08 }).box(.75 * s, 1.2 * s, .1, P.dark, x, .55 * s, z + 1.35 * s, -.42); for (let i = 0; i < 4; i++) b.cyl(.05, .06, 1.1, 5, P.wood, x + Math.cos(i * 1.6) * .16, 2.9 * s, z + Math.sin(i * 1.6) * .16, Math.sin(i * 1.6) * .4, 0, -Math.cos(i * 1.6) * .4); }
    b.log(.15, 5, P, .2, 2.5, -4).box(1.5, 1.7, .07, P.cloth, .95, 4, -4, 0, .12, .04, { j: .06 }).rock(.36, P.trim, .2, 5.2, -4, { d: 1 }); for (const s of [-1, 1]) b.cyl(0, .1, .7, 5, P.trim, .2 + s * .4, 5.5, -4, 0, 0, -s * .7);
  },
  cold(b, P) { // 還沒點燃的火堆
    for (let i = 0; i < 9; i++) { if (i === 3) continue; const a = i / 9 * 6.283; b.rock(rr(.3, .44), i % 2 ? 0x77726c : 0x5a5650, Math.cos(a) * 1.15, .14, Math.sin(a) * 1.15); }
    b.cyl(1, 1.05, .12, 10, 0x34302e, 0, .05, 0).cyl(.12, .14, 1.4, 6, 0x322b28, .2, .24, .1, 1.4, .5).cyl(.11, .13, 1.1, 6, 0x2a2422, -.3, .22, -.1, 1.5, -.9);
  },
  wall(b, P, own) { rampart(b, P, own, WALL.r); }, wallh(b, P, own) { rampart(b, P, own, WALL.home); },
  wood(b) { for (let i = 0; i < 3; i++) tree(b, [-1.6, 3.9, 1.4][i], [-4.9, -3.4, -5.3][i], rr(.9, 1.2)); b.log(.26, 2.4, PAL[0], 3.9, .26, .8, Math.PI / 2, 0, .4); b.cyl(.4, .5, .5, 8, 0x8a5a34, -4.2, .22, -.6); },
  iron(b) { for (const [x, z, r] of [[-3.9, -3.9, 1.3], [-4.8, -2.4, .8], [4, -3.4, 1.1], [4.7, -1.8, .6]]) { b.rock(r, 0x645c5c, x, r * .5, z, { s: [1, 1.15, 1] }); for (let i = 0; i < 4; i++) b.rock(r * .24, 0xe0743c, x + rr(-.6, .6) * r, r * rr(.5, 1.25), z + r * rr(.5, .85), { glow: .28 }); } },
  ruin(b) {
    const S = 0x9a958c, D = 0x77726a; for (const [x, h] of [[-3.7, 3.4], [-1.5, 2.1], [1.3, 3.4], [3.6, 1.2]]) { b.box(1, .35, 1, D, x, .17, -4.5, 0, rr(-.2, .2)); for (let k = 0; k < h; k++) b.cyl(.36, .38, .9, 9, k % 2 ? S : D, x + rr(-.05, .05), .8 + k * .9, -4.5, 0, rr(0, 1), rr(-.03, .03)); }
    b.box(1.3, .4, 1, S, 1.3, 3.95, -4.5, 0, .1, .04, { j: .06 }).box(1.3, .4, 1, S, -3.7, 3.95, -4.5, 0, -.1, 0, { j: .06 }); b.cyl(.36, .38, 2, 9, S, 4.3, .36, -1.6, Math.PI / 2, 0, .5).box(1.5, .5, .8, D, -4.4, .25, -1.4, 0, .5, .08, { j: .08 });
    for (let i = 0; i < 5; i++) b.rock(rr(.12, .22), 0xff8a3a, rr(-3.6, 3.6), .12, rr(-4, -2.6), { glow: .8 });
  },
  plain(b) { b.box(1.9, .12, 1, 0x7a5636, -3.8, .75, -2.4, 0, .5, .2).cyl(.6, .6, .12, 10, 0x5c3a24, -3.3, .6, -1.6, 1.4, 0, .4).cyl(.55, .55, .12, 10, 0x5c3a24, -4.9, .08, -1.5).rock(.6, 0x6c665f, 3.9, .3, -2.8).rock(.35, 0x7d766e, 4.5, .2, -2.1); for (let i = 0; i < 3; i++) b.box(.12, 1.1, .12, 0x5c3a24, 2.4 + i * 1.1, .5, -4.2, 0, 0, rr(-.15, .15)); b.box(2.6, .1, .08, 0x7a5636, 3.5, .75, -4.2, 0, 0, .06); },
};
// 城牆：沿著規則裡那條折線排，正中間是自己人走的門。守火人砌石牆、骷髏插骨頭、獸人立尖木樁
function rampart(b, P, own, r) {
  const L = arc(0, { x: 0, z: 0, type: r === WALL.home ? 'home' : 'wall' });
  for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), at = t => [p.x + dx * t, p.z + dz * t], n = Math.round(len / (own ? .62 : 1.2));
    for (let k = 0; k < n; k++) { const [x, z] = at((k + .5) / n);
      if (own === 0) { b.box(len / n * 1.02, 1.7, .8, k % 2 ? P.stone : P.stone2, x, .85, z, 0, ry, 0, { j: .06 }); b.box(len / n * .55, .5, .84, P.stone, x, 1.95, z, 0, ry, 0, { j: .05 }); }
      else if (own === 1) b.cyl(.05, .2, rr(1.9, 2.7), 5, k % 3 ? P.trim : 0xb8b098, x, 1.1, z, rr(-.14, .14), 0, rr(-.14, .14), { j: .04 });
      else b.cyl(.2, .27, rr(1.9, 2.3), 6, k % 2 ? P.wood : P.dark, x, 1, z, rr(-.05, .05), 0, rr(-.05, .05), { j: .04 }).cyl(0, .22, .6, 5, P.light, x, 2.4, z); }
    if (own) { const [x, z] = at(.5); b.box(len, .16, .14, own === 1 ? P.dark : P.light, x, 1.15, z + .2, 0, ry, 0, { j: .03 }); }
    const [x, z] = [p.x, p.z]; if (own === 0) b.cyl(.62, .74, 2.5, 8, P.stone2, x, 1.25, z, 0, 0, 0, { j: .05 }).cyl(.75, .62, .3, 8, P.trim, x, 2.6, z); else if (own === 1) b.cyl(.2, .26, 2.7, 6, P.dark, x, 1.35, z).rock(.4, P.trim, x, 2.85, z); else b.log(.34, 3, P, x, 1.5, z).cyl(0, .16, .8, 5, P.trim, x, 3.3, z, -.4);
  }
  const m = L[3], e = L[6]; b.cyl(own ? .26 : .62, own ? .34 : .74, 2.6, 7, own ? P.dark : P.stone2, e.x, 1.3, e.z);
  for (const s of [-1, 1]) b.box(.95, 2, .3, P.wood, m.x + s * .5, 1, m.z - .55, 0, 0, 0, { j: .03 }).box(.95, .16, .36, P.metal, m.x + s * .5, 1.4, m.z - .58).rock(.24, own === 1 ? 0x54e07a : own ? 0xff5aa6 : 0xffb45a, m.x + s * 1.35, 2.75, m.z - .3, { glow: 1.2 });
}
function tree(b, x, z, s = 1, dead = false) {
  const h = 1.3 * s; b.cyl(.13 * s, .24 * s, h * (dead ? 2.4 : 1), 6, 0x584034, x, h * (dead ? 1.2 : .5), z, rr(-.05, .05), 0, rr(-.05, .05), { j: .04 });
  if (dead) { for (let i = 0; i < 5; i++) { const a = rr(0, 6.28), y = h * rr(1.1, 2.1); b.cyl(.03, .08, 1.1 * s, 5, 0x584034, x + Math.cos(a) * .4 * s, y + .3, z + Math.sin(a) * .4 * s, Math.sin(a) * .9, 0, -Math.cos(a) * .9); } return; }
  for (let i = 0; i < 4; i++) b.cyl(.02, (1.25 - i * .25) * s, 1.15 * s, 7, [0x3f5a48, 0x476450, 0x4f6d55, 0x5b7a5e][i], x + rr(-.05, .05), h + i * .68 * s, z, rr(-.05, .05), rr(0, 1), rr(-.05, .05), { j: .09 * s });
}
// 據點升級後多出來的東西：從高處一眼就要看得出來，所以都做得比實際大
const extra = {
  saw(b, P) { // 大圓鋸
    b.cyl(1.35, 1.35, .12, 20, P.metal, 2.7, 1.5, .5, Math.PI / 2).cyl(.3, .3, .2, 8, 0xe05a2a, 2.7, 1.5, .5, Math.PI / 2);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.box(.34, .34, .1, 0xdfe4ea, 2.7 + Math.cos(a) * 1.35, 1.5 + Math.sin(a) * 1.35, .5, 0, 0, a + .5); } b.box(3, .22, .9, P.light, 2.7, .75, .5);
  },
  cellar(b, P) { // 半埋的石窖，堆滿木柴
    b.cyl(1.7, 1.7, 2.6, 12, P.stone, 2.9, .3, .3, Math.PI / 2, 0, 0, { j: .06 }).cyl(1.35, 1.35, .1, 12, P.dark, 2.9, .4, 1.62, Math.PI / 2);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4 - r; i++) b.log(.26, .9, P, 2.05 + i * .55 + r * .27, .3 + r * .48, 1.7, Math.PI / 2);
  },
  bellows(b, P) { // 第二支高煙囪和大風箱
    b.box(1.2, 5.4, 1.2, P.stone2, 1.9, 2.7, -3.2, 0, 0, 0, { j: .07 }).box(1.5, .3, 1.5, P.stone, 1.9, 5.4, -3.2).box(.85, .12, .85, 0xff7a30, 1.9, 5.58, -3.2, 0, 0, 0, { glow: 1.2 });
    for (let i = 0; i < 4; i++) b.box(1.7 - i * .1, .16, 1.2 - i * .16, i % 2 ? P.dark : 0xb4552e, -2.7, .35 + i * .3, .9, .12); b.cyl(.1, .22, .9, 6, P.metal, -1.6, .6, .9, 0, 0, Math.PI / 2);
  },
  armory(b, P) { // 布棚下掛著盾牌和盔甲
    for (const [x, z] of [[1.6, -.4], [4, -.4], [1.6, 1.6], [4, 1.6]]) b.cyl(.09, .1, 2.3, 6, P.dark, x, 1.15, z);
    for (let i = 0; i < 4; i++) b.box(.72, .1, 2.6, i % 2 ? P.cloth2 : P.cloth, 1.75 + i * .7, 2.4, .6, .16);
    for (const x of [2.1, 3.5]) b.cyl(.55, .55, .12, 10, P.metal, x, 1.1, 1.75, 1.45).cyl(.2, .2, .16, 8, P.trim, x, 1.1, 1.83, 1.45);
  },
  drill(b, P) { // 一排草靶
    for (let i = 0; i < 3; i++) { const x = 1.9 + i * 1.1, z = .2 + i * .5; b.cyl(.09, .1, 1.3, 5, P.dark, x, .6, z).cyl(.55, .55, .16, 12, 0xe8d6a8, x, 1.35, z + .1, 1.4).cyl(.36, .36, .18, 12, 0xc8402a, x, 1.36, z + .12, 1.4).cyl(.15, .15, .2, 8, 0xf4e8c0, x, 1.37, z + .14, 1.4); }
  },
  veteran(b, P) { // 高掛的大盾和交叉的劍
    b.log(.16, 4.4, P, 2.7, 2.2, .2).box(1.7, 1.5, .16, P.cloth, 2.7, 3.4, .36, 0, 0, .785).box(1.25, 1.1, .2, P.trim, 2.7, 3.4, .4, 0, 0, .785);
    for (const s of [-1, 1]) b.box(.16, 3, .1, 0xdfe4ea, 2.7, 3.4, .54, 0, 0, s * .75).box(.7, .14, .14, P.dark, 2.7 + s * .72, 2.6, .56, 0, 0, s * .75);
  },
  ballista(b, P) { // 塔頂的大弩
    b.box(.3, .3, 3.2, P.wood, 0, 7, -2.3, .06).box(.14, .14, 3.6, 0xdfe4ea, 0, 7.25, -2, .06).cyl(0, .28, .6, 4, 0xdfe4ea, 0, 7.15, -.1, 1.63);
    for (const s of [-1, 1]) b.box(2, .22, .24, P.trim, s * .95, 7, -1.2, 0, s * .35).box(.05, .05, 2.3, 0xf0e8d0, s * .95, 7.05, -2.3, 0, s * .95);
  },
  lens(b, P) { // 加高的燈罩
    for (const [x, z] of [[-.9, -.9], [.9, -.9], [-.9, .9], [.9, .9]]) b.cyl(.09, .1, 3, 6, P.dark, x, 7.3, -2.7 + z);
    b.cyl(.1, 1.7, 1, 8, P.roof, 0, 9.3, -2.7).cyl(.9, .5, .5, 8, P.metal, 0, 7.5, -2.7); for (const s of [-1, 1]) b.box(.1, 1.7, 1.5, 0xfff0b8, s * 1.05, 8, -2.7, 0, 0, 0, { glow: .9 });
  },
};
function roof(b, P, w, h, d, x, y, z, ry) { // 簡單的斜屋頂：兩片板加一根屋脊
  const a = Math.atan2(h, d / 2), L = Math.hypot(h, d / 2) + .15, M = new THREE.Matrix4().makeRotationY(ry);
  for (const s of [-1, 1]) { const p = new THREE.Vector3(0, h / 2 + .05, s * d / 4 * 1.05).applyMatrix4(M), e = new THREE.Euler().setFromRotationMatrix(M.clone().multiply(new THREE.Matrix4().makeRotationX(s * a))); b.box(w, .12, L, s > 0 ? P.roof : P.roof2, x + p.x, y + p.y, z + p.z, e.x, e.y, e.z, { j: .03 }); }
  b.cyl(.08, .08, w * 1.06, 5, P.dark, x, y + h + .08, z, 0, ry, Math.PI / 2);
}
function house(b, P, own, x, z, ry, s = 1) { // 小屋
  const c = Math.cos(ry), n = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * n, z - dx * n + dz * c];
  if (own === 2) { b.cyl(.1 * s, 1.15 * s, 1.9 * s, 7, P.light, x, .95 * s, z, 0, ry, 0, { j: .06 }); const [a, d] = at(0, .95 * s); b.box(.5 * s, .8 * s, .12, P.dark, a, .4 * s, d, -.3, ry, 0).cyl(.05, .05, .7, 4, P.wood, x, 2 * s, z); return; }
  b.box(1.7 * s, 1.05 * s, 1.35 * s, own ? P.stone : P.light, x, .52 * s, z, 0, ry, 0, { j: .03 }); roof(b, P, 2 * s, .95 * s, 1.75 * s, x, 1.02 * s, z, ry);
  const [a, d] = at(-.35 * s, .7 * s), [e, f] = at(.42 * s, .7 * s); b.box(.38 * s, .7 * s, .08, P.dark, a, .35 * s, d, 0, ry, 0).box(.34 * s, .34 * s, .08, own ? 0x8dffa8 : 0xffc070, e, .6 * s, f, 0, ry, 0, { glow: 1.2 });
}
function turret(b, P, own, x, z, h, r, top) { // 城樓
  if (own === 2) { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.cyl(.2, .26, h, 5, i % 2 ? P.wood : P.dark, x + Math.cos(a) * r * .7, h / 2, z + Math.sin(a) * r * .7, 0, 0, 0, { j: .05 }).cyl(0, .2, .7, 5, P.trim, x + Math.cos(a) * r * .7, h + .3, z + Math.sin(a) * r * .7); } b.box(r * 2.2, .22, r * 2.2, P.light, x, h * .8, z, 0, .3, 0); b.cyl(0, r * 1.3, 1.5, 6, P.cloth, x, h + 1.3, z, 0, 0, 0, { j: .05 }); }
  else { b.cyl(r * 1.12, r * 1.3, .7, 8, P.stone2, x, .35, z, 0, 0, 0, { j: .05 }).cyl(r * .88, r, h, 8, P.stone, x, h / 2, z, 0, 0, 0, { j: .05 }).cyl(r * 1.18, r * .95, .45, 8, P.stone2, x, h, z);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; b.box(.34, .45, .3, P.stone, x + Math.cos(a) * r * 1.05, h + .42, z + Math.sin(a) * r * 1.05, 0, -a, 0); }
    b.cyl(0, r * 1.02, own ? 2.6 : 1.9, 8, top || P.roof, x, h + (own ? 1.5 : 1.2), z, 0, .2, 0, { j: .03 }).box(.26, .5, .1, own ? 0x8dffa8 : 0xffc870, x, h * .66, z + r * .95, 0, 0, 0, { glow: 1.3 }); }
  b.cyl(.04, .05, 1.5, 4, P.trim, x, h + 2.8, z).box(.95, .5, .05, P.cloth, x + .48, h + 3.2, z, 0, .2, 0, { j: .04 });
}
function city(b, P, own, n, f) { // 第二階有城樓和矮牆，第三階城樓更高、旗子更多、多一圈房子。f＝1 背面在南邊、-1 背面在北邊；靠鏡頭的城樓矮一點，才不會擋住火
  const h = n > 1 ? 4.6 : 3.2; for (const x of [-5, 5]) for (const z of [3.3, -3.3]) turret(b, P, own, x, z, z > 0 ? h * .72 : h, n > 1 ? 1.15 : .95);
  const wall = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), m = Math.round(L); for (let i = 0; i < m; i++) { const k = (i + .5) / m, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; if (own === 2) b.cyl(.2, .26, 1.7, 5, i % 2 ? P.wood : P.dark, x, .85, z, 0, 0, 0, { j: .05 }).cyl(0, .2, .5, 5, P.light, x, 1.9, z); else b.box(L / m * 1.03, 1.35, .6, i % 2 ? P.stone : P.stone2, x, .67, z, 0, ry, 0, { j: .05 }).box(L / m * .5, .4, .64, P.stone, x, 1.5, z, 0, ry, 0); } };
  wall(-5, 2.2, -5, -2.2); wall(5, 2.2, 5, -2.2); for (const s of [-1, 1]) wall(4 * s, 3.9 * f, 1.5 * s, 4.9 * f);
  const H = [[7.2, -.6, .3, .8], [7.6, 3.6, -.5, 1], ...(n > 1 ? [[4, 7, -.2, 1.1], [9.8, 5.2, .2, 1], [6.9, 6.6, .4, .85]] : [])]; for (const [x, z, r, k] of H) for (const s of [-1, 1]) house(b, P, own, x * s, z * f, r * s, k);
  if (n > 1) for (const x of [-2.9, 2.9]) b.box(.9, 2.6, .08, P.cloth, x, 2.1, -3.9, 0, 0, 0, { j: .03 }).box(.9, .3, .1, P.cloth2, x, 1, -3.88).cyl(.06, .06, 3.8, 5, P.trim, x, 1.9, -3.98);
}
const cache = {};
export function model(kind, own = 0) { const k = kind + own; if (!cache[k]) { const [base, up] = kind.split('+'); seed = 11 + base.length * 97 + base.charCodeAt(0) * 31 + own; const b = new B(); make[base](b, PAL[own], own); if (up) extra[up](b, PAL[own]); cache[k] = b.geo(); } return cache[k]; }
// 給大量重複擺放的小東西（樹、石頭、草）
export function prop(kind, i = 0) {
  const k = 'p' + kind + i; if (cache[k]) return cache[k]; seed = 991 + i * 77 + kind.charCodeAt(0); const b = new B();
  if (kind === 'pine') tree(b, 0, 0, 1.15); if (kind === 'dead') tree(b, 0, 0, 1.1, true);
  if (kind === 'rock') { b.rock(.8, 0x6a6460, 0, .3, 0, { s: [1.2, .8, 1] }).rock(.4, 0x7b746e, .8, .15, .3); }
  if (kind === 'grass') for (let q = 0; q < 6; q++) { const a = q / 6 * 6.28; b.cyl(0, .05, rr(.35, .6), 3, 0x7d8452, Math.cos(a) * .16, .2, Math.sin(a) * .16, Math.sin(a) * .35, 0, -Math.cos(a) * .35); }
  if (kind === 'menhir') { b.box(1, 2.5, .7, 0x9a928a, 0, 1.15, 0, 0, 0, .06, { j: .14 }).box(1.5, .3, 1.2, 0x7b746e, 0, .1, 0, 0, .2, 0, { j: .08 }).box(.12, .9, .4, 0xffd890, .5, 1.5, 0, 0, 0, .06, { glow: .5 }); }
  if (kind === 'bridge') { for (let q = 0; q < 14; q++) b.box(6, .3, .53, q % 2 ? 0x8a5a34 : 0x7a4e2e, 0, -.14, -3.71 + q * .571, 0, 0, 0, { j: .02 }); for (const s of [-1, 1]) { b.box(.22, .22, 8, 0x5c3a24, s * 2.95, .75, 0); for (let q = -2; q < 3; q++) b.box(.26, 1.1, .26, 0x5c3a24, s * 2.95, .4, q * 1.85); b.box(.4, .5, 8, 0x4a2f1e, s * 2.2, -.5, 0); } } // 長 8、寬 6，擺的時候再拉長
  if (kind === 'relic') { b.cyl(.55, .4, .3, 7, 0xb48a48, 0, .15, 0).cyl(.12, .12, .5, 6, 0xb48a48, 0, .5, 0).cyl(.55, .22, .4, 8, 0xd9b36a, 0, .9, 0).rock(.34, 0xffd890, 0, 1.25, 0, { glow: 1.6, d: 1 }); }
  if (kind === 'ember') { for (let q = 0; q < 5; q++) b.rock(rr(.12, .22), 0xff7a2a, rr(-.35, .35), .14, rr(-.35, .35), { glow: 1.3 }); }
  if (kind === 'white') { b.cyl(.05, .06, 2.4, 5, 0x6a4a30, 0, 1.2, 0).box(.95, .7, .05, 0xf4ecdc, .5, 2, 0, 0, .15, .06, { j: .04 }); }
  if (kind === 'hut') house(b, PAL[i], i, 0, 0, 0, .95);
  if (kind === 'slab') b.add(new THREE.PlaneGeometry(.92, .62).rotateX(-Math.PI / 2), 0xe0d0b6, 0, .07, 0, 0, 0, 0, { flat: 1 }); // 石板只畫上面那一面
  if (kind === 'torch') b.cyl(.05, .07, 1.1, 5, 0x6a4a30, 0, .55, 0).cyl(.12, .08, .2, 6, 0x3a2c24, 0, 1.1, 0);
  return cache[k] = b.geo();
}
