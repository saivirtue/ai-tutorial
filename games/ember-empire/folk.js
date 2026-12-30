// 骷髏和獸人的身體：跟據點一樣全部用程式拼，沒有外部模型。
// 借用守火人騎士的骨架和動作：每塊零件綁在一根骨頭上，一個人只畫一次，三角形約是以前買來的模型的三分之一。
// 座標＝兩手平舉站著的樣子：x 左右、y 高度、z 前面；頭的關節在 y 1.24。
import * as THREE from './vendor/three.bundle.js';
const C = { bone: 0xf4ecd6, bone2: 0xd6c9a8, dark: 0x1d1a26, eye: 0x7dffa0, moss: 0x2f7d58, moss2: 0x1f5742, gold: 0xf0bd48, steel: 0x8f9bab, steel2: 0x5f6a7c, wax: 0xfff3d0, flame: 0xffc45a, leather: 0x7a4a2c, leather2: 0x4d2f22,
  skin: 0x86c444, skin2: 0x629c34, belly: 0xc6d47c, lip: 0x5a7a2c, tusk: 0xfff4d8, hair: 0xe8408c, hair2: 0xa82764, white: 0xfffbe8, mouth: 0x5a2030, fur: 0x8a6a52, fur2: 0x654a3c, snout: 0x9fd45c, iron: 0x434a58, comb: 0xe2352c, beak: 0xffa928, soot: 0x2a2a34 };
const K = Object.keys(C), HALF = Math.PI / 2;
let tex, base = 0, W = 64;
export function palette(first) { // 前面放大型裝備的顏色，後面放身體的；上下兩排是暗面和亮面
  if (tex) return tex; base = first.length; const all = [...first, ...K.map(k => C[k])], d = new Uint8Array(W * 2 * 4);
  all.forEach((c, i) => { const v = [c >> 16, c >> 8 & 255, c & 255]; for (let q = 0; q < 3; q++) { d[i * 4 + q] = v[q] * [.6, .58, .7][q]; d[(W + i) * 4 + q] = v[q]; } d[i * 4 + 3] = d[(W + i) * 4 + 3] = 255; });
  tex = new THREE.DataTexture(d, W, 2); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; return tex;
}
const ball = (r = 1, n = 12) => new THREE.SphereGeometry(r, n, Math.max(5, Math.round(n * .7))), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n), ring = (r, t, n = 14, a = 6.284) => new THREE.TorusGeometry(r, t, 5, n, a);

class Doll { // 收集零件：骨頭名、形狀、顏色、位置、角度、大小
  constructor() { this.L = []; }
  add(b, g, c, p = [0, 0, 0], r = [0, 0, 0], s = 1, glow = 0) { this.L.push({ b, g, c: typeof c === 'string' ? base + K.indexOf(c) : c, m: new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)), glow }); return this; }
  both(f) { f(1, 'l'); f(-1, 'r'); return this; }
  limb(b, a, z, r, c, r2 = r) { const A = new THREE.Vector3(...a), Z = new THREE.Vector3(...z), d = Z.clone().sub(A), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return this.add(b, cyl(r2, r, d.length(), 8), c, A.add(Z).multiplyScalar(.5).toArray(), [e.x, e.y, e.z]); }
}
function write(L, inv, out) { // 把一串零件寫進同一個網格；inv 有給的話，換成那根骨頭自己的座標
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const { g, c, m, glow, bi = 0 } of L) { const M = inv ? inv.clone().multiply(m) : m, p = g.attributes.position, n = g.attributes.normal, o = out.P.length / 3; nm.getNormalMatrix(M);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); out.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); out.N.push(v.x, v.y, v.z); out.U.push((c + .5) / W, c < base ? .75 : .25 + .5 * Math.min(1, .28 + .72 * (v.y * .5 + .5) * 1.25)); out.G.push(glow); out.J.push(bi, 0, 0, 0); out.S.push(1, 0, 0, 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) out.I.push(o + g.index.getX(i)); else for (let i = 0; i < p.count; i++) out.I.push(o + i); }
  return out;
}
const fresh = () => ({ P: [], N: [], U: [], G: [], J: [], S: [], I: [] });
function geom(o, skin) { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', o.P, 3); f('normal', o.N, 3); f('uv', o.U, 2); f('aGlow', o.G, 1); if (skin) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(o.J, 4)); f('skinWeight', o.S, 4); } g.setIndex(o.I); g.computeBoundingSphere(); return g; }

// ---------- 骷髏：頭大身體小、兩眼一大一小、永遠在傻笑 ----------
function skull(d) {
  d.add('head', ball(.5, 16), 'bone', [0, 1.86, -.04], [0, 0, 0], [1.1, .96, 1.02]).add('head', ball(.36, 12), 'bone', [0, 1.55, .13], [0, 0, 0], [1.05, .66, .92]);
  d.both(s => { d.add('head', ball(.19, 12), 'dark', [s * .215, 1.8, .375], [0, s * .35, 0], [1, 1.12, .55]).add('head', ball(s > 0 ? .1 : .072, 8), 'eye', [s * .215, 1.79, .485], [0, 0, 0], 1, 1.5).add('head', ball(.12, 8), 'bone2', [s * .36, 1.58, .2], [0, 0, 0], [.8, .7, 1]); });
  d.add('head', cone(.075, .13, 3), 'dark', [0, 1.6, .46], [.25, 0, 0]);
  d.add('head', box(.46, .12, .1), 'dark', [0, 1.4, .37]).add('head', box(.5, .1, .4), 'bone2', [0, 1.27, .2], [.12, 0, 0]);
  for (let i = -2; i < 3; i++) d.add('head', box(.082, .11, .06), 'white', [i * .1, 1.445, .425 - Math.abs(i) * .018]).add('head', box(.082, i === 1 ? .04 : .09, .06), 'white', [i * .1, 1.34, .4 - Math.abs(i) * .018]); // 下排缺一顆牙
}
function bones(d, cloth) {
  d.limb('spine', [0, .5, -.02], [0, .98, -.02], .075, 'bone2').limb('chest', [0, .95, -.02], [0, 1.3, 0], .065, 'bone2');
  [[1.09, .25], [.95, .26], [.81, .21]].forEach(([y, r]) => d.add('chest', ring(r, .052, 12), 'bone', [0, y, .02], [HALF - .12, 0, 0], [1.12, .82, 1.15])); d.add('chest', box(.1, .4, .06), 'bone', [0, .96, .24], [-.12, 0, 0]);
  d.add('hips', ball(.2, 10), 'bone', [0, .5, 0], [0, 0, 0], [1.25, .6, .85]);
  d.both((s, k) => { const x = v => v * s; d.add('upperarm' + k, ball(.1, 8), 'bone', [x(.24), 1.11, 0]).limb('upperarm' + k, [x(.24), 1.11, 0], [x(.45), 1.11, 0], .055, 'bone').add('lowerarm' + k, ball(.082, 8), 'bone2', [x(.46), 1.11, 0]).limb('lowerarm' + k, [x(.46), 1.11, 0], [x(.72), 1.11, 0], .055, 'bone', .07);
    d.add('hand' + k, ball(.125, 8), 'bone', [x(.82), 1.1, 0], [0, 0, 0], [1.1, .8, 1]).add('hand' + k, ball(.05, 6), 'bone', [x(.8), 1.1, .12]);
    d.limb('upperleg' + k, [x(.17), .5, 0], [x(.17), .3, 0], .065, 'bone').add('lowerleg' + k, ball(.085, 8), 'bone2', [x(.17), .3, .02]).limb('lowerleg' + k, [x(.17), .3, 0], [x(.17), .1, 0], .06, 'bone').add('foot' + k, ball(.13, 8), 'bone', [x(.18), .075, .07], [0, x(.2), 0], [.95, .58, 1.6]); });
  if (cloth) { d.add('hips', box(.3, .3, .05), cloth, [0, .36, .19], [-.08, 0, 0]).add('hips', box(.34, .3, .05), cloth, [0, .36, -.18], [.08, 0, 0]).add('hips', ring(.23, .05, 12), 'leather', [0, .52, 0], [HALF, 0, 0], [1.1, .85, 1.2]); }
}
const horn = (d, b, s, x, y, z, k = 1, c = 'tusk') => d.add(b, cone(.1 * k, .24 * k, 7), c, [s * x, y, z], [0, 0, -s * 1.15]).add(b, cone(.066 * k, .32 * k, 7), c, [s * (x + .13 * k), y + .14 * k, z], [0, 0, -s * .3]);
const candle = (d, y, z = 0) => d.add('head', cyl(.13, .15, .3, 9), 'wax', [0, y, z]).add('head', ball(.17, 8), 'wax', [.03, y - .15, z], [0, 0, 0], [1.2, .5, 1.1]).add('head', ball(.07, 6), 'wax', [.14, y - .1, z + .08], [0, 0, 0], [1, 2, 1]).add('head', ball(.075, 7), 'flame', [0, y + .25, z], [0, 0, 0], [1, 1.8, 1], 1.7);
const BONE = {
  shield(d) { skull(d); bones(d, 'moss'); // 舊頭盔，一邊的角斷了；頭盔和護肩用盾兵的藍色，從背後也認得出來
    d.add('head', new THREE.SphereGeometry(.56, 14, 6, 0, 6.284, 0, 1.35), 0, [0, 1.92, -.05], [-.12, 0, 0], [1.08, .98, 1.04]).add('head', ring(.55, .055, 16), 'gold', [0, 2.03, -.06], [HALF - .12, 0, 0], [1.07, 1.03, 1.2]).add('head', box(.09, .32, .07), 'gold', [0, 1.95, .52], [-.1, 0, 0]).add('head', box(.12, .1, 1), 'white', [0, 2.44, -.1], [-.1, 0, 0]);
    horn(d, 'head', 1, .56, 2.12, -.04, 1.25); d.add('head', cone(.125, .16, 7), 'tusk', [-.58, 2.12, -.04], [0, 0, 1.15]);
    d.both((s, k) => d.add('upperarm' + k, new THREE.SphereGeometry(.24, 9, 5, 0, 6.284, 0, 1.6), 0, [s * .32, 1.12, 0], [0, 0, -s * .25], [1.15, 1, 1.2])); },
  bow(d) { skull(d); bones(d, 'moss2'); // 兜帽和箭筒
    d.add('head', new THREE.SphereGeometry(.6, 14, 8, 2.5, 4.42, 0, 2.1), 'moss', [0, 1.84, -.06], [0, 0, 0], [1.03, 1, 1.02]).add('head', ring(.5, .07, 16), 'moss2', [0, 1.86, .22], [-.12, 0, 0], [1.02, 1.06, 1]).add('head', cone(.2, .5, 8), 'moss', [0, 2.2, -.55], [-2, 0, 0]);
    d.add('chest', ball(.34, 10), 'moss', [0, 1.17, -.04], [0, 0, 0], [1.1, .45, .95]).add('chest', cyl(.12, .1, .5, 8), 'leather', [.12, 1.02, -.34], [.1, 0, -.4]); for (const x of [0, .07, .14]) d.add('chest', cone(.05, .14, 4), 'comb', [.2 + x * .6, 1.34 - x * .4, -.36 + x * .3], [.1, 0, -.4]); },
  axe(d) { skull(d); bones(d, 'leather'); // 光頭、裂縫、綁頭帶
    d.add('head', ring(.535, .06, 16), 'moss', [0, 2.02, -.05], [HALF - .14, 0, .06], [1.04, .97, 1.5]).add('head', ball(.09, 7), 'moss2', [.1, 2.0, -.58]).add('head', cone(.08, .4, 4), 'moss', [.22, 1.86, -.66], [.5, 0, 2.5]).add('head', cone(.08, .34, 4), 'moss', [.02, 1.82, -.66], [.5, 0, 3.3]);
    d.add('head', box(.035, .2, .04), 'dark', [-.2, 2.24, .27], [-.75, 0, .5]).add('head', box(.035, .17, .04), 'dark', [-.13, 2.35, .16], [-1.05, 0, -.5]).add('head', box(.2, .06, .05), 'bone2', [-.21, 2.0, .47], [-.1, 0, .3]).add('head', box(.2, .06, .05), 'bone2', [.21, 2.0, .47], [-.1, 0, -.3]);
    d.add('chest', box(.12, .66, .05), 'leather', [0, .98, .3], [-.1, 0, .72]); },
  snuff(d) { skull(d); bones(d, 'moss'); // 睡帽：剛從棺材裡被叫起來滅火
    d.add('head', new THREE.SphereGeometry(.55, 14, 6, 0, 6.284, 0, 1.3), 'moss', [0, 1.97, -.07], [-.2, 0, 0], [1.05, .95, 1.05]).add('head', ring(.53, .1, 16), 'wax', [0, 2.06, -.06], [HALF - .2, 0, 0], [1.05, 1.02, 1]);
    d.add('head', cyl(.24, .4, .36, 10), 'moss', [.1, 2.46, -.16], [-.2, 0, -.35]).add('head', cyl(.13, .24, .36, 9), 'moss2', [.3, 2.62, -.24], [-.3, 0, -1.2]).add('head', cyl(.06, .13, .36, 8), 'moss', [.55, 2.52, -.26], [0, 0, -2.3]).add('head', ball(.13, 9), 'wax', [.7, 2.32, -.26]); },
  work(d) { skull(d); bones(d, 'leather'); candle(d, 2.45); }, // 頭上黏一根蠟燭
  hbone(d) { skull(d); bones(d, 'moss2'); // 無燈王：王冠大一號，掛在一邊
    d.add('head', cyl(.6, .54, .22, 14), 'gold', [.03, 2.17, -.05], [-.1, 0, -.13]).add('head', cyl(.5, .5, .24, 14), 'moss2', [.03, 2.25, -.05], [-.1, 0, -.13]); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + HALF; d.add('head', cone(.13, i ? .38 : .56, 4), 'gold', [Math.cos(a) * .55 + .06, 2.4 - Math.cos(a) * .07 + (i ? 0 : .06), Math.sin(a) * .55 - .07], [Math.sin(a) * .18, 0, -Math.cos(a) * .18]).add('head', ball(.055, 6), 'eye', [Math.cos(a) * .59 + .05, 2.17 - Math.cos(a) * .07, Math.sin(a) * .59 - .05], [0, 0, 0], 1, 1.3); }
    d.add('chest', cyl(.3, .4, .22, 12), 'wax', [0, 1.2, -.02], [0, 0, 0], [1.25, 1, 1.05]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .5; d.add('chest', ball(.045, 5), 'dark', [Math.cos(a) * .46, 1.19, Math.sin(a) * .39 - .02]); }
    d.add('chest', cyl(.36, .72, 1.02, 12), 'moss2', [0, .68, -.2], [.16, 0, 0], [1, 1, .5]).add('chest', cyl(.72, .74, .1, 12), 'wax', [0, .19, -.28], [.16, 0, 0], [1, 1, .5]); },
};
// ---------- 獸人：肚子大、下巴戽斗、兩根獠牙、桃紅色的毛 ----------
function face(d, o = {}) {
  d.add('head', ball(.4, 14), 'skin', [0, 1.6, .06], [0, 0, 0], [1.06, .95, 1]).add('head', ball(.45, 14), 'skin', [0, 1.36, .14], [0, 0, 0], [1.14, .62, 1]).add('head', ball(.34, 12), 'snout', [0, 1.27, .33], [0, 0, 0], [1.22, .52, .86]);
  d.add('head', box(.56, .055, .1), 'mouth', [0, 1.385, .53], [0, 0, 0]).add('head', ball(.12, 9), 'skin2', [0, 1.52, .52], [0, 0, 0], [1.35, .9, .9]);
  d.both(s => { d.add('head', cone(.085, .34, 7), 'tusk', [s * .25, 1.49, .56], [.1, 0, -s * .16]); if (!(o.patch && s < 0)) d.add('head', ball(.115, 10), 'white', [s * .175, 1.67, .37], [0, 0, 0], [1, 1, .7]).add('head', ball(.05, 7), 'dark', [s * .15, 1.665, .45]);
    d.add('head', cone(.13, .5, 6), 'skin', [s * .6, 1.68, 0], [0, s * .3, -s * 1.25], [1, 1, .5]).add('head', cone(.075, .32, 5), 'belly', [s * .58, 1.67, .05], [0, s * .3, -s * 1.25], [1, 1, .4]); });
  d.add('head', box(.27, .085, .12), 'lip', [.165, 1.79, .4], [-.1, -.25, .28]).add('head', box(.27, .085, .12), 'lip', [-.165, 1.79, .4], [-.1, .25, -.28]);
}
const crest = (d, n, h, z0 = .3) => { for (let i = 0; i < n; i++) { const a = i / (n - 1), t = z0 - a * 2.2; d.add('head', cone(.13, h * (.75 + Math.sin(a * 3.14) * .5), 5), i % 2 ? 'hair2' : 'hair', [0, 1.6 + Math.cos(t) * .46, .04 + Math.sin(t) * .46], [t, 0, 0], [.75, 1, 1.35]); } };
function hulk(d) {
  d.add('spine', ball(.48, 16), 'skin', [0, .8, 0], [0, 0, 0], [1.1, .92, .95]).add('spine', new THREE.SphereGeometry(.49, 16, 7, 0, 6.284, 0, 1.02), 'belly', [0, .8, 0], [HALF + .1, 0, 0], [1.1, .95, .92]).add('spine', ball(.035, 5), 'lip', [0, .72, .47]);
  d.add('chest', ball(.45, 14), 'skin', [0, 1.1, -.05], [0, 0, 0], [1.22, .66, .86]).add('hips', ring(.44, .075, 16), 'leather2', [0, .55, 0], [HALF, 0, 0], [1.1, .95, 1.3]).add('hips', box(.2, .17, .07), 'gold', [0, .55, .47]).add('hips', box(.36, .32, .07), 'hair', [0, .36, .4], [-.16, 0, 0]).add('hips', box(.44, .32, .07), 'hair2', [0, .37, -.38], [.16, 0, 0]).add('hips', ball(.38, 12), 'leather', [0, .47, 0], [0, 0, 0], [1.08, .5, .95]);
  d.both((s, k) => { const x = v => v * s; d.add('upperarm' + k, ball(.2, 10), 'skin', [x(.42), 1.09, 0], [0, 0, 0], [1.1, 1, 1]).limb('upperarm' + k, [x(.42), 1.09, 0], [x(.66), 1.09, 0], .15, 'skin').add('lowerarm' + k, ball(.15, 8), 'skin', [x(.66), 1.09, 0]).limb('lowerarm' + k, [x(.66), 1.09, 0], [x(.93), 1.09, 0], .14, 'skin', .18).add('lowerarm' + k, cyl(.2, .19, .15, 9), 'leather', [x(.88), 1.09, 0], [0, 0, HALF]).add('hand' + k, ball(.2, 10), 'skin', [x(1.05), 1.07, .01], [0, 0, 0], [1.05, .85, 1]).add('hand' + k, ball(.08, 6), 'skin2', [x(1), 1.08, .19]);
    d.limb('upperleg' + k, [x(.23), .5, 0], [x(.23), .26, 0], .17, 'skin', .19).limb('lowerleg' + k, [x(.23), .3, 0], [x(.23), .08, 0], .15, 'skin2').add('foot' + k, ball(.18, 9), 'skin', [x(.24), .08, .09], [0, x(.25), 0], [.95, .5, 1.45]); for (const t of [-1, 0, 1]) d.add('foot' + k, ball(.055, 5), 'tusk', [x(.29) + t * .09, .07, .31 - Math.abs(t) * .025]); });
}
const ORC = {
  shield(d) { hulk(d); face(d); crest(d, 6, .46); // 皮護肩加尖刺
    d.both((s, k) => d.add('upperarm' + k, new THREE.SphereGeometry(.31, 10, 5, 0, 6.284, 0, 1.6), 0, [s * .45, 1.1, 0], [0, 0, -s * .2], [1.05, 1, 1.1]).add('upperarm' + k, cone(.08, .26, 6), 'tusk', [s * .5, 1.46, 0], [0, 0, -s * .25]).add('upperarm' + k, cone(.07, .2, 6), 'tusk', [s * .68, 1.32, 0], [0, 0, -s * .9])); },
  bow(d) { hulk(d); face(d, { patch: 1 }); // 眼罩、沖天辮
    d.add('head', ball(.13, 9), 'dark', [-.175, 1.67, .39], [0, 0, 0], [1.1, 1.1, .55]).add('head', ring(.42, .035, 14), 'dark', [0, 1.71, .05], [HALF - .15, .28, 0], [1.05, 1, 1]).add('head', cyl(.1, .13, .16, 8), 'gold', [0, 2.02, -.02]).add('head', ball(.2, 8), 'hair', [0, 2.24, -.03], [0, 0, 0], [.85, 1.1, .85]).add('head', cone(.17, .4, 6), 'hair', [0, 2.42, -.14], [-.6, 0, 0]);
    d.add('chest', box(.13, 1, .06), 'leather', [0, 1, .43], [-.28, 0, .7]).add('chest', cyl(.16, .13, .6, 8), 'leather2', [.2, 1.1, -.46], [.1, 0, -.4]); for (const x of [0, .1, .2]) d.add('chest', cone(.06, .17, 4), 'hair', [.27 + x * .6, 1.48 - x * .4, -.5 + x * .3], [.1, 0, -.4]); },
  axe(d) { hulk(d); face(d); crest(d, 7, .62); // 最高的雞冠頭和戰紋
    d.both(s => { d.add('head', box(.2, .05, .05), 'hair', [s * .36, 1.52, .42], [0, s * .8, s * .3]).add('head', box(.18, .05, .05), 'hair', [s * .37, 1.42, .44], [0, s * .8, s * .3]).add('spine', box(.05, .3, .05), 'hair', [s * .25, .92, .44], [-.35, s * .5, s * .5]); }); d.add('chest', ring(.34, .035, 14), 'leather2', [0, 1.13, .1], [HALF - .5, 0, 0], [1.1, 1.1, 1]); for (const x of [-1, 0, 1]) d.add('chest', cone(.05, .16, 5), 'tusk', [x * .13, 1, .48 - Math.abs(x) * .03], [2.9, 0, 0]); },
  snuff(d) { hulk(d); face(d); // 頭巾加圍裙：愛乾淨的那一個
    d.add('head', new THREE.SphereGeometry(.45, 14, 6, 0, 6.284, 0, 1.3), 'hair', [0, 1.68, .02], [-.25, 0, 0], [1.06, .98, 1.04]); for (const [x, y, z] of [[.18, 2.05, .2], [-.2, 2.05, .16], [0, 2.1, -.05], [.26, 1.98, -.14], [-.24, 1.98, -.18], [0, 1.95, .38]]) d.add('head', ball(.05, 6), 'white', [x, y, z], [0, 0, 0], [1, .6, 1]);
    d.both(s => d.add('head', cone(.13, .34, 5), 'hair', [s * .15, 1.52, -.46], [0, 0, s * 2], [1, 1, .5])).add('head', ball(.09, 7), 'hair2', [0, 1.58, -.44]); d.add('spine', box(.56, .5, .05), 'white', [0, .76, .5], [-.02, 0, 0]).add('spine', box(.24, .16, .04), 'hair', [0, .72, .535]); },
  work(d) { hulk(d); face(d); d.add('head', cone(.1, .3, 5), 'hair', [0, 2.06, .02]).add('head', cone(.08, .24, 5), 'hair2', [.09, 2.02, -.03], [0, 0, -.5]).add('head', cone(.08, .24, 5), 'hair2', [-.09, 2.02, -.03], [0, 0, .5]).add('chest', ball(.34, 9), 'leather', [0, 1.06, -.46], [0, 0, 0], [1, 1.15, .75]).add('chest', cyl(.1, .15, .15, 7), 'leather2', [0, 1.48, -.46]); }, // 背著麻袋
  horc(d) { hulk(d); face(d); // 裂山：金角盔、毛披肩、大鬍子
    d.add('head', new THREE.SphereGeometry(.47, 16, 6, 0, 6.284, 0, 1.2), 'iron', [0, 1.7, .03], [-.05, 0, 0], [1.05, .95, 1.04]).add('head', ring(.42, .055, 14), 'gold', [0, 1.88, .03], [HALF - .05, 0, 0], [1.05, 1.03, 1]); d.both(s => horn(d, 'head', s, .44, 1.95, .02, 1.7, 'gold')); for (const x of [-.18, 0, .18]) d.add('head', cone(.13, .46 - Math.abs(x), 6), 'hair', [x, 1.06, .5], [2.95, 0, x * .6]);
    d.add('chest', ball(.5, 12), 'fur', [0, 1.2, -.12], [0, 0, 0], [1.3, .46, .95]); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; d.add('chest', cone(.14, .32, 5), i % 2 ? 'fur' : 'fur2', [Math.cos(a) * .6, 1.08, Math.sin(a) * .42 - .12], [3.14 - Math.sin(a) * .5, 0, -Math.cos(a) * .5]); } d.add('chest', cyl(.46, .74, .95, 10), 'fur2', [0, .72, -.3], [.12, 0, 0], [1, 1, .52]).add('head', cyl(.07, .1, .14, 7), 'gold', [0, 2.16, .03]).add('head', cone(.16, .55, 7), 'hair', [0, 2.38, -.08], [-.5, 0, 0]).add('head', ball(.16, 8), 'hair', [0, 2.24, -.01]); },
};
// 手上的武器，直接用手的座標：+y 是武器往外指的方向
const HAND = {
  bone(d) { d.add('h', cyl(.05, .05, .75, 7), 'bone2', [0, .32, 0]); for (const y of [-.06, .72]) for (const s of [-1, 1]) d.add('h', ball(.09, 7), 'bone', [s * .065, y, 0]); },
  orc(d) { d.add('h', cyl(.17, .07, .95, 8), 'leather', [0, .36, 0]); for (let i = 0; i < 7; i++) { const a = i * 2.4, y = .45 + i * .05; d.add('h', cone(.045, .14, 5), 'tusk', [Math.cos(a) * .17, y, Math.sin(a) * .17], [Math.sin(a) * 1.5, 0, -Math.cos(a) * 1.5]); } },
};
export const HAS_FOLK = f => f === 'bone' || f === 'orc';

// 組成一個可以複製的人。gear＝大型裝備（盾、弩、斧、水桶、英雄的東西），o.s＝身高倍率
export function folk(scene, clone, fac, job, gear, first, patch, o = {}) {
  palette(first); const src = clone(scene), kill = []; let sk; src.traverse(m => { if (m.isSkinnedMesh) sk ||= m.skeleton; }); sk.pose(); src.traverse(m => { if (m.isMesh || /IK|control/.test(m.name)) kill.push(m); }); kill.forEach(m => m.removeFromParent());
  const by = {}; src.updateMatrixWorld(true); src.traverse(b => { if (b.isBone) by[b.name] = b; });
  if (fac === 'orc') { for (const [n, x, y, z] of SHIFT) { const b = by[n], v = b.getWorldPosition(new THREE.Vector3()); v.x += x; v.y += y; v.z += z; b.position.copy(b.parent.worldToLocal(v)); src.updateMatrixWorld(true); } }
  const list = Object.values(by), S = new THREE.Skeleton(list), d = new Doll(); (fac === 'bone' ? BONE : ORC)[job](d); for (const p of d.L) p.bi = list.indexOf(by[p.b]);
  if (gear && job === 'shield') { gear.position.set(-.05, 1.12, .84); gear.rotation.x = -.85; const f = gear.children[1], m = new THREE.Mesh(f.geometry, f.material); m.position.z = -.02; m.userData.glow = .22; gear.add(m); } // 盾拿低一點，看得到臉
  if (gear) { const f = 1 / (o.s || 1); gear.position.multiplyScalar(f); gear.scale.setScalar(f); gear.updateMatrixWorld(true); gear.traverse(m => { if (m.isMesh) d.L.push({ bi: list.indexOf(by.chest), g: m.geometry, c: Math.floor(m.geometry.attributes.uv.getX(0) * first.length), m: m.matrixWorld, glow: m.userData.glow }); }); }
  if (job === 'shield') { const h = new Doll(); HAND[fac](h); for (const p of h.L) d.L.push({ ...p, bi: list.indexOf(by.handslotr), m: by.handslotr.matrixWorld.clone().multiply(p.m) }); }
  const mat = MAT ||= patch(new THREE.MeshLambertMaterial({ map: tex }), true), mesh = new THREE.SkinnedMesh(geom(write(d.L, null, fresh()), true), mat); mesh.frustumCulled = false; mesh.name = 'folk'; src.add(mesh); mesh.bind(S, new THREE.Matrix4());
  const h = list.indexOf(by.head); src.userData.head = () => geom(write(d.L.filter(p => p.bi === h), by.head.matrixWorld.clone().invert(), fresh())); return src; // 掉下來在地上滾的頭
}
let MAT; export const folkMat = () => MAT;
const SHIFT = [['head', 0, -.1, .08], ...[['l', 1], ['r', -1]].flatMap(([k, s]) => [['upperarm' + k, s * .19, -.02, 0], ['upperleg' + k, s * .06, 0, 0]])]; // 獸人肩膀寬、脖子短
// 動作裡每根骨頭的位置是寫死的，獸人的關節移過之後要跟著改；順便丟掉用不到的骨頭
export function retune(clips, src, ref) {
  const at = r => { const o = {}; r.traverse(b => { if (b.isBone) o[b.name] = b.position.clone(); }); return o; }, A = at(src), B = at(ref), out = {};
  for (const n in clips) { const c = clips[n].clone(); c.tracks = c.tracks.filter(t => !/IK|control/.test(t.name) && !/\.scale$/.test(t.name)); for (const t of c.tracks) { const [b, k] = t.name.split('.'); if (k !== 'position' || !A[b]) continue; const v = A[b].clone().sub(B[b]); if (v.lengthSq() < 1e-6) continue; t.values = t.values.slice(); for (let i = 0; i < t.values.length; i += 3) { t.values[i] += v.x; t.values[i + 1] += v.y; t.values[i + 2] += v.z; } } out[n] = c; }
  return out;
}
// ---------- 會被戴在頭上、滾在地上的東西 ----------
const ITEM = {
  pot(d) { d.add('h', new THREE.SphereGeometry(.44, 14, 7, 0, 6.284, 0, 1.75), 'iron', [0, .1, 0], [0, 0, 0], [1, .92, 1]).add('h', ring(.44, .05, 14), 'steel', [0, .03, 0], [HALF, 0, 0]).add('h', ball(.08, 7), 'gold', [0, .52, 0]); for (const s of [-1, 1]) d.add('h', ring(.12, .035, 8), 'steel', [s * .5, .1, 0], [0, 0, 0]); d.add('h', cyl(.04, .05, .5, 6), 'steel2', [0, .12, -.68], [HALF, 0, 0]); },
  pail(d) { d.add('h', cyl(.27, .37, .46, 10), 'leather', [0, .22, 0]).add('h', cyl(.375, .385, .08, 10), 'steel', [0, .06, 0]).add('h', cyl(.3, .31, .07, 10), 'steel', [0, .36, 0]).add('h', ring(.3, .025, 10, 3.14), 'steel', [0, .3, .05], [.9, 0, 0]); },
  hen(d) { d.add('h', ball(.27, 10), 'white', [0, .24, -.03], [.15, 0, 0], [.95, .9, 1.2]).add('h', ball(.15, 9), 'white', [0, .54, .18]).add('h', cone(.06, .15, 5), 'beak', [0, .53, .37], [HALF, 0, 0]).add('h', cone(.12, .28, 5), 'white', [0, .42, -.36], [-.7, 0, 0]); for (const z of [.12, .19, .26]) d.add('h', ball(.05, 6), 'comb', [0, .69, z]); for (const s of [-1, 1]) d.add('h', ball(.15, 7), 'bone2', [s * .23, .25, -.05], [.2, 0, 0], [.4, .75, 1.2]).add('h', ball(.028, 5), 'dark', [s * .1, .57, .28]).add('h', cone(.03, .1, 4), 'beak', [s * .1, .02, 0]); d.add('h', ball(.05, 6), 'comb', [0, .43, .31], [0, 0, 0], [.7, 1.2, .7]); },
};
export const item = k => { const d = new Doll(); ITEM[k](d); return geom(write(d.L, null, fresh())); };

// ---------- Blender 雕的人 ----------
// assets/s_*.glb：頭、身體、手上的武器三塊，顏色和明暗畫在一張貼圖裡。做法在 sculpt/。骨架還是騎士的，關節移到雕像的位置
const MOVE = { orc: [['hips', 0, .14, 0], ['head', 0, 0, .06], ...[['l', 1], ['r', -1]].flatMap(([k, s]) => [['upperarm' + k, s * .19, 0, 0], ['upperleg' + k, s * .06, 0, 0], ['lowerleg' + k, 0, -.07, 0], ['foot' + k, 0, -.07, 0]])],
  bone: [['hips', 0, .1, 0], ...[['l', 1], ['r', -1]].flatMap(([k, s]) => [['upperarm' + k, s * .05, 0, 0], ['lowerleg' + k, 0, -.05, 0], ['foot' + k, 0, -.05, 0]])] };
export function sculpted(scene, clone, gltf, fac, patch, o = {}) {
  const src = clone(scene), kill = []; let sk; src.traverse(m => { if (m.isSkinnedMesh) sk ||= m.skeleton; }); sk.pose(); src.traverse(m => { if (m.isMesh || /IK|control/.test(m.name)) kill.push(m); }); kill.forEach(m => m.removeFromParent());
  const by = {}; src.updateMatrixWorld(true); src.traverse(b => { if (b.isBone) by[b.name] = b; }); for (const [n, x, y, z] of MOVE[fac]) { const b = by[n], v = b.getWorldPosition(new THREE.Vector3()); v.x += x; v.y += y; v.z += z; b.position.copy(b.parent.worldToLocal(v)); src.updateMatrixWorld(true); }
  const list = Object.values(by), S = new THREE.Skeleton(list), names = gltf.parser.json.extras.bones, P = [], N = [], U = [], G = [], J = [], W = [], I = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(); let map, headGeo;
  gltf.scene.traverse(m => { if (!m.isMesh) return; map ||= m.material.map; const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, gl = g.attributes._glow, off = P.length / 3, hold = m.name === 'hold', M = hold ? by.handslotr.matrixWorld.clone().multiply(new THREE.Matrix4().makeScale(o.arm || 1, o.arm || 1, o.arm || 1)) : null; if (M) nm.getNormalMatrix(M);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (M) v.applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); if (M) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(u.getX(i), u.getY(i)); G.push(gl.getX(i)); if (hold) { J.push(list.indexOf(by.handslotr), 0, 0, 0); W.push(1, 0, 0, 0); } else for (const f of ['getX', 'getY', 'getZ', 'getW']) { J.push(Math.max(0, list.indexOf(by[names[si[f](i)]]))); W.push(sw[f](i)); } }
    for (let i = 0; i < g.index.count; i++) I.push(off + g.index.getX(i)); if (m.name === 'head') headGeo = g; });
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['aGlow', G, 1], ['skinWeight', W, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setIndex(I); g.computeBoundingSphere();
  const mat = patch(new THREE.MeshLambertMaterial({ map }), true), mesh = new THREE.SkinnedMesh(g, mat); mesh.frustumCulled = false; mesh.name = 'folk'; src.add(mesh); mesh.bind(S, new THREE.Matrix4());
  src.userData.mat = mat; src.userData.head = () => { const h = headGeo.clone(); h.setAttribute('aGlow', h.attributes._glow); return h.applyMatrix4(by.head.matrixWorld.clone().invert()); }; return src;
}
// 站著和走路時把斧頭豎起來拿，從高處才看得到斧面；揮的時候照原本的動作
export function carry(root, clone, clips, names, up, side) {
  const c = clone(root), mx = new THREE.AnimationMixer(c), b = c.getObjectByName('handslotr'), Y = up.clone().normalize(), Z = side.clone().cross(Y).normalize(), X = Y.clone().cross(Z), want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  for (const n of names) { if (!clips[n]) continue; mx.stopAllAction(); mx.clipAction(clips[n]).play(); mx.update(.01); c.updateMatrixWorld(true); const q = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(want); clips[n].tracks = clips[n].tracks.filter(t => t.name !== 'handslotr.quaternion').concat(new THREE.QuaternionKeyframeTrack('handslotr.quaternion', [0], q.toArray())); }
  return clips;
}
