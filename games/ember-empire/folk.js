// 骷髏和獸人的身體：用程式雕出來、烤好貼圖的模型（assets/s_*.glb，做法在 sculpt/），借用守火人騎士的骨架和動作。
// 前半是小插曲用的道具（鍋子、水桶、母雞），直接用程式拼。
import * as THREE from './vendor/three.bundle.js';
const C = { white: 0xfffbe8, bone2: 0xd6c9a8, dark: 0x1d1a26, gold: 0xf0bd48, steel: 0x8f9bab, steel2: 0x5f6a7c, leather: 0x7a4a2c, iron: 0x434a58, comb: 0xe2352c, beak: 0xffa928 }, K = Object.keys(C), HALF = Math.PI / 2, W = K.length;
let mat; export function propMat(patch) { // 道具的顏色：一種一格，上下兩排是暗面和亮面
  if (mat) return mat; const d = new Uint8Array(W * 2 * 4); K.forEach((k, i) => { const v = [C[k] >> 16, C[k] >> 8 & 255, C[k] & 255]; for (let q = 0; q < 3; q++) { d[i * 4 + q] = v[q] * [.6, .58, .7][q]; d[(W + i) * 4 + q] = v[q]; } d[i * 4 + 3] = d[(W + i) * 4 + 3] = 255; });
  const t = new THREE.DataTexture(d, W, 2); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return mat = patch(new THREE.MeshLambertMaterial({ map: t }));
}
const ball = (r = 1, n = 12) => new THREE.SphereGeometry(r, n, Math.max(5, Math.round(n * .7))), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n), ring = (r, t, n = 14, a = 6.284) => new THREE.TorusGeometry(r, t, 5, n, a);

function build(L) { // 一串零件 → 一個網格
  const P = [], N = [], U = [], G = [], I = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [g, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of L) { const M = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)), A = g.attributes, o = P.length / 3; nm.getNormalMatrix(M);
    for (let i = 0; i < A.position.count; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push((K.indexOf(c) + .5) / W, .25 + .5 * Math.min(1, .28 + .72 * (v.y * .5 + .5) * 1.25)); G.push(0); }
    for (let i = 0; i < g.index.count; i++) I.push(o + g.index.getX(i)); }
  return geom({ position: [P, 3], normal: [N, 3], uv: [U, 2], aGlow: [G, 1] }, I);
}
function geom(A, I) { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, new THREE.Float32BufferAttribute(...A[k])); g.setIndex(I); g.computeBoundingSphere(); return g; }

export const HAS_FOLK = f => f === 'bone' || f === 'orc';
// 動作裡每根骨頭的位置是寫死的，獸人的關節移過之後要跟著改；順便丟掉用不到的骨頭
export function retune(clips, src, ref) {
  const at = r => { const o = {}; r.traverse(b => { if (b.isBone) o[b.name] = b.position.clone(); }); return o; }, A = at(src), B = at(ref), out = {};
  for (const n in clips) { const c = clips[n].clone(); c.tracks = c.tracks.filter(t => !/IK|control/.test(t.name) && !/\.scale$/.test(t.name)); for (const t of c.tracks) { const [b, k] = t.name.split('.'); if (k !== 'position' || !A[b]) continue; const v = A[b].clone().sub(B[b]); if (v.lengthSq() < 1e-6) continue; t.values = t.values.slice(); for (let i = 0; i < t.values.length; i += 3) { t.values[i] += v.x; t.values[i + 1] += v.y; t.values[i + 2] += v.z; } } out[n] = c; }
  return out;
}
// ---------- 會被戴在頭上、滾在地上的東西 ----------
const ITEM = {
  pot(d) { d.add(new THREE.SphereGeometry(.44, 14, 7, 0, 6.284, 0, 1.75), 'iron', [0, .1, 0], [0, 0, 0], [1, .92, 1]).add(ring(.44, .05, 14), 'steel', [0, .03, 0], [HALF, 0, 0]).add(ball(.08, 7), 'gold', [0, .52, 0]); for (const s of [-1, 1]) d.add(ring(.12, .035, 8), 'steel', [s * .5, .1, 0], [0, 0, 0]); d.add(cyl(.04, .05, .5, 6), 'steel2', [0, .12, -.68], [HALF, 0, 0]); },
  pail(d) { d.add(cyl(.27, .37, .46, 10), 'leather', [0, .22, 0]).add(cyl(.375, .385, .08, 10), 'steel', [0, .06, 0]).add(cyl(.3, .31, .07, 10), 'steel', [0, .36, 0]).add(ring(.3, .025, 10, 3.14), 'steel', [0, .3, .05], [.9, 0, 0]); },
  hen(d) { d.add(ball(.27, 10), 'white', [0, .24, -.03], [.15, 0, 0], [.95, .9, 1.2]).add(ball(.15, 9), 'white', [0, .54, .18]).add(cone(.06, .15, 5), 'beak', [0, .53, .37], [HALF, 0, 0]).add(cone(.12, .28, 5), 'white', [0, .42, -.36], [-.7, 0, 0]); for (const z of [.12, .19, .26]) d.add(ball(.05, 6), 'comb', [0, .69, z]); for (const s of [-1, 1]) d.add(ball(.15, 7), 'bone2', [s * .23, .25, -.05], [.2, 0, 0], [.4, .75, 1.2]).add(ball(.028, 5), 'dark', [s * .1, .57, .28]).add(cone(.03, .1, 4), 'beak', [s * .1, .02, 0]); d.add(ball(.05, 6), 'comb', [0, .43, .31], [0, 0, 0], [.7, 1.2, .7]); },
};
export const item = k => { const L = [], d = { add(...a) { L.push(a); return d; } }; ITEM[k](d); return build(L); };

// ---------- 雕出來的人 ----------
// glb 裡有頭、身體、右手的武器（hold）、左手的盾（off）、背上的旗（back），全部共用一張貼圖。關節移到雕像的位置
const MOVE = { orc: [['hips', 0, .14, 0], ['head', 0, 0, .06], ...[['l', 1], ['r', -1]].flatMap(([k, s]) => [['upperarm' + k, s * .19, 0, 0], ['upperleg' + k, s * .06, 0, 0], ['lowerleg' + k, 0, -.07, 0], ['foot' + k, 0, -.07, 0]])],
  bone: [['hips', 0, .1, 0], ...[['l', 1], ['r', -1]].flatMap(([k, s]) => [['upperarm' + k, s * .05, 0, 0], ['lowerleg' + k, 0, -.05, 0], ['foot' + k, 0, -.05, 0]])] };
export function sculpted(scene, clone, gltf, fac, patch, skip = {}, old = null) { // skip＝不要的手上裝備（進化後換別的）；old＝沿用原本的材質
  const src = clone(scene), kill = []; let sk; src.traverse(m => { if (m.isSkinnedMesh) sk ||= m.skeleton; }); sk.pose(); src.traverse(m => { if (m.isMesh || /IK|control/.test(m.name)) kill.push(m); }); kill.forEach(m => m.removeFromParent());
  const by = {}; src.updateMatrixWorld(true); src.traverse(b => { if (b.isBone) by[b.name] = b; }); for (const [n, x, y, z] of MOVE[fac]) { const b = by[n], v = b.getWorldPosition(new THREE.Vector3()); v.x += x; v.y += y; v.z += z; b.position.copy(b.parent.worldToLocal(v)); src.updateMatrixWorld(true); }
  const list = Object.values(by), { bones: names, range } = gltf.parser.json.extras, ids = names.map(n => Math.max(0, list.indexOf(by[n]))), A = { position: [[], 3], normal: [[], 3], uv: [[], 2], aGlow: [[], 1], skinWeight: [[], 4] }, J = [], I = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), XYZW = ['getX', 'getY', 'getZ', 'getW']; let map, head;
  gltf.scene.traverse(m => { if (!m.isMesh) return; map ||= m.material.map; if (skip[m.name]) return; const g = m.geometry, a = g.attributes, off = A.aGlow[0].length, at = I.length, hand = { hold: by.handslotr, off: by.handslotl }[m.name], M = hand?.matrixWorld; if (M) nm.getNormalMatrix(M);
    for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).multiplyScalar(range); if (M) v.applyMatrix4(M); A.position[0].push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i); if (M) v.applyMatrix3(nm); v.normalize(); A.normal[0].push(v.x, v.y, v.z); A.uv[0].push(a.uv.getX(i), a.uv.getY(i)); A.aGlow[0].push(a._glow.getX(i) * 2);
      if (M) { J.push(list.indexOf(hand), 0, 0, 0); A.skinWeight[0].push(1, 0, 0, 0); } else { let t = 0; for (const f of XYZW) t += a.skinWeight[f](i); for (const f of XYZW) { J.push(ids[a.skinIndex[f](i)]); A.skinWeight[0].push(a.skinWeight[f](i) / t); } } }
    for (let i = 0; i < g.index.count; i++) I.push(off + g.index.getX(i)); if (m.name === 'head') head = [off, A.aGlow[0].length, at, I.length]; });
  const g = geom(A, I); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4));
  const mat = old || patch(new THREE.MeshLambertMaterial({ map })), mesh = new THREE.SkinnedMesh(g, mat); mesh.frustumCulled = false; mesh.name = 'folk'; src.add(mesh); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  Object.defineProperty(src.userData, 'mat', { value: mat, enumerable: false }); src.userData.head = () => { const [a, b, i, j] = head, B = {}; for (const k of ['position', 'normal', 'uv', 'aGlow']) { const [d, n] = A[k]; B[k] = [d.slice(a * n, b * n), n]; } return geom(B, I.slice(i, j).map(q => q - a)).applyMatrix4(by.head.matrixWorld.clone().invert()); }; return src; // 掉下來在地上滾的頭
}
// 手上的東西在這些動作裡固定朝同一個方向（up＝東西的 y、side＝東西的 x），從高處才看得清楚；其他動作照原本的
export function carry(root, clone, clips, names, slot, up, side) {
  const c = clone(root), mx = new THREE.AnimationMixer(c), b = c.getObjectByName(slot), Y = up.clone().normalize(), Z = side.clone().cross(Y).normalize(), want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z)), out = { ...clips }, q = new THREE.Quaternion();
  for (const n of names) { const k = clips[n], T = [], Q = []; mx.stopAllAction(); const a = mx.clipAction(k); a.play(); for (let i = 0; i <= 12; i++) { a.time = Math.min(k.duration * i / 12, k.duration - .001); mx.update(0); c.updateMatrixWorld(true); T.push(k.duration * i / 12); Q.push(...b.parent.getWorldQuaternion(q).invert().multiply(want).toArray()); }
    for (let i = 4; i < Q.length; i += 4) if (Q[i] * Q[i - 4] + Q[i + 1] * Q[i - 3] + Q[i + 2] * Q[i - 2] + Q[i + 3] * Q[i - 1] < 0) for (let j = 0; j < 4; j++) Q[i + j] *= -1;
    out[n] = new THREE.AnimationClip(k.name, k.duration, k.tracks.filter(t => t.name !== slot + '.quaternion').concat(new THREE.QuaternionKeyframeTrack(slot + '.quaternion', T, Q))); }
  return out;
}
