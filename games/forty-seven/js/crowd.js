// 火心圍著火的人群：姿勢烤成不會動的模型，一種只畫一次
import { THREE, CLIP, tintable } from './world.js';
import { figure } from './actors.js';
const baked = new Map();
function bake(kind) {
  if (baked.has(kind)) return baked.get(kind);
  const f = figure(kind), mix = new THREE.AnimationMixer(f.root), v = new THREE.Vector3(), out = []; mix.clipAction(CLIP.Unarmed_Idle).play(); mix.update(0.3); f.root.scale.setScalar(f.sc); f.root.updateMatrixWorld(true);
  f.root.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone(), p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); v.toArray(a, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.computeVertexNormals(); out.push([g, tintable(new THREE.MeshLambertMaterial({ map: o.material.map, color: o.material.color }))]); });
  baked.set(kind, out); return out;
}
// pos：[x, z, 朝向]；kinds：輪流用哪幾種
export function crowd(kinds, pos) {
  const root = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), all = [];
  kinds.forEach((k, n) => { const P = pos.filter((_, i) => i % kinds.length === n); if (!P.length) return; for (const [g, mat] of bake(k)) { const im = new THREE.InstancedMesh(g, mat, P.length); P.forEach((p, i) => im.setMatrixAt(i, m.compose(new THREE.Vector3(p[0], 0, p[1]), q.setFromAxisAngle(up, p[2]), one))); im.frustumCulled = false; im.receiveShadow = true; im.userData.n = P.length; root.add(im); all.push(im); } });
  root.fade = k => { for (const im of all) im.count = Math.max(0, Math.ceil(im.userData.n * (1 - k))); }; return root;
}
