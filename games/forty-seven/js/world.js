// 場景引擎：畫面、燈光、模型、鏡頭、火和雪。跟劇情無關的東西都在這裡
import * as THREE from '../lib/three.bundle.js';
export { THREE };
const { GLTFLoader, cloneSkinned } = THREE;

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const angTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- 畫面 ----------
const cv = document.getElementById('cv');
export const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07060c);
scene.fog = new THREE.Fog(0x07060c, 26, 52);
export const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 140);
export const hemi = new THREE.HemisphereLight(0x8890b8, 0x1a1410, 0.9);
scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xa8b8ff, 1.2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 15, bottom: -15, near: 1, far: 60 });
scene.add(sun, sun.target);
// 阿爾（或帶路的人）手上的燈，加上房間裡最多四盞
export const lantern = new THREE.PointLight(0xffb060, 0, 13, 1.5);
scene.add(lantern);
const roomLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff9040, 0, 14, 1.4); scene.add(l); return l; });

export const view = { w: 0, h: 0, dpr: 1, shake: 0, heat: 0 };
let dprCap = 2;
export function resize() {
  view.w = innerWidth; view.h = innerHeight; view.dpr = Math.min(devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(view.dpr); renderer.setSize(view.w, view.h, false);
  camera.aspect = view.w / view.h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
// 手機跟不上就自動降一點解析度
let slow = 0;
function watchSpeed(dt) { slow = damp(slow, dt, 0.6, dt); if (slow > 0.034 && dprCap > 1.25 && !view.lock) { dprCap = dprCap > 1.6 ? 1.6 : 1.25; slow = 0.016; resize(); } }

// ---------- 「想起來」：顏色從那個人身邊散開 ----------
// 還沒被認出來的地方是灰的；uC 是每個亮起來的圓（x, z, 半徑）
export const ash = { uC: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, -9)) }, uAll: { value: 0 }, uTone: { value: new THREE.Color(0.86, 0.9, 1.0) }, uRing: { value: 0 } };
export function tintable(m) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ash);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp0 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwp0 = instanceMatrix * wp0;\n#endif\nvWp = (modelMatrix * wp0).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nuniform vec3 uC[6];\nuniform float uAll;\nuniform vec3 uTone;\nuniform float uRing;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float kk = uAll; float ring = 0.0;
        for (int i = 0; i < 6; i++) { float d = distance(vWp.xz, uC[i].xy) + vWp.y * 0.25; float r = uC[i].z; kk = max(kk, 1.0 - smoothstep(r - 1.6, r, d)); ring = max(ring, (1.0 - smoothstep(0.0, 0.7, abs(d - r + 0.8))) * step(0.1, r)); }
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(vec3(lum * 0.82 + 0.03) * uTone, diffuseColor.rgb, kk) + vec3(1.0, 0.62, 0.25) * ring * uRing;`);
  };
  m.customProgramCacheKey = () => 'ash';
  return m;
}

// ---------- 模型 ----------
export const A = {}; // 名字 → 載入好的模型
export const CLIP = {};
const KIT = ['wall', 'wall_cracked', 'floor_tile_large', 'floor_tile_large_rocks', 'floor_dirt_large', 'floor_dirt_large_rocky', 'torch_mounted', 'pillar', 'rubble_half', 'barrel_large', 'barrel_small_stack', 'box_large', 'crates_stacked', 'keg', 'table_medium', 'stool', 'candle_triple', 'shelf_small_candles', 'h_shield_round', 'h_crossbow', 'bottle_A_labeled_green'];
const MEN = ['knight', 'h_barb', 'h_mage', 'h_rogue', 'npc', 'skel_minion', 'skel_mage', 'skel_rogue', 'skel_warrior'];
export async function loadAll(onStep) {
  const bmp = window.createImageBitmap; try { window.createImageBitmap = undefined; } catch (e) { /* 沒差 */ } // 有些網頁環境不准用 fetch 讀 blob，改用一般的圖片讀法
  const L = new GLTFLoader(), all = [...KIT, ...MEN, 'clips']; let n = 0;
  await Promise.all(all.map(async k => {
    let err; for (let t = 0; t < 3; t++) { try { A[k] = await L.loadAsync('assets/' + k + '.glb'); err = null; break; } catch (e) { err = e; await new Promise(r => setTimeout(r, 500)); } }
    if (err) throw err; onStep && onStep(++n / all.length);
  }));
  if (bmp) window.createImageBitmap = bmp;
  for (const c of A.clips.animations) CLIP[c.name] = c;
  const done = new Map(); // 房間的模型改成便宜的材質，而且會變灰
  for (const k of KIT) A[k].scene.traverse(o => { if (!o.isMesh) return; if (!done.has(o.material.map)) { const m = tintable(new THREE.MeshLambertMaterial({ map: o.material.map, color: o.material.color })); done.set(o.material.map, m); } o.material = done.get(o.material.map); o.castShadow = o.receiveShadow = true; });
}

// ---------- 用簡單形狀堆東西：全部合成一塊，只畫一次 ----------
const M4 = THREE.Matrix4, V3 = THREE.Vector3;
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), cyl: new Map(), ball: new THREE.IcosahedronGeometry(0.5, 1), rock: new THREE.IcosahedronGeometry(0.5, 0),
  roof: (() => { const g = new THREE.BufferGeometry(), a = [-0.5, 0, 0.5], b = [0.5, 0, 0.5], c = [0, 1, 0.5], d = [-0.5, 0, -0.5], e = [0.5, 0, -0.5], f = [0, 1, -0.5]; g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, e, d, f, b, e, f, b, f, c, d, a, c, d, c, f, d, e, b, d, b, a].flat(), 3)); g.computeVertexNormals(); return g; })(),
};
const cylGeo = (rt, seg) => { const k = rt.toFixed(2) + '_' + seg; if (!GEO.cyl.has(k)) GEO.cyl.set(k, new THREE.CylinderGeometry(0.5 * rt, 0.5, 1, seg).toNonIndexed()); return GEO.cyl.get(k); };
export class Build {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.glow = new Set(); this.stack = [new M4()]; this.kits = {}; }
  // 在某個位置、朝某個方向蓋一組東西
  at(x, y, z, ry, fn, s = 1) { const m = new M4().makeRotationY(ry).setPosition(x, y, z); if (s !== 1) m.scale(new V3(s, s, s)); this.stack.push(this.top.clone().multiply(m)); fn(this); this.stack.pop(); return this; }
  get top() { return this.stack[this.stack.length - 1]; }
  put(geo, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    const m = this.top.clone().multiply(new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)));
    const nm = new THREE.Matrix3().getNormalMatrix(m), p = geo.attributes.position, n = geo.attributes.normal, v = new V3(), c = new THREE.Color(color), t = new THREE.Color();
    geo.computeBoundingBox(); const b = geo.boundingBox, f = 1 + (Math.random() - 0.5) * 0.07;
    for (let i = 0; i < p.count; i++) {
      const g = 0.82 + 0.26 * ((p.getY(i) - b.min.y) / (b.max.y - b.min.y || 1)); // 上亮下暗，跟人物的畫法一致
      v.fromBufferAttribute(p, i).applyMatrix4(m); this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z);
      t.copy(c).multiplyScalar(g * f); this.col.push(t.r, t.g, t.b);
    }
    return this;
  }
  // y 是底部的高度
  box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { return this.put(GEO.box, color, x, y + h / 2, z, w, h, d, rx, ry, rz); }
  cyl(r, h, color, x = 0, y = 0, z = 0, o = {}) { return this.put(cylGeo(o.top ?? 1, o.seg ?? 10), color, x, y + h / 2, z, r * 2, h, r * 2 * (o.flat ?? 1), o.rx || 0, o.ry || 0, o.rz || 0); }
  ball(r, color, x = 0, y = 0, z = 0, sy = 1, sz = 1, ry = 0) { return this.put(GEO.ball, color, x, y, z, r * 2, r * 2 * sy, r * 2 * sz, 0, ry, 0); }
  rock(r, color, x = 0, y = 0, z = 0, sy = 0.7) { return this.put(GEO.rock, color, x, y, z, r * 2, r * 2 * sy, r * 2, rand(0, 3), rand(0, 3), 0); }
  roof(w, h, d, color, x = 0, y = 0, z = 0, ry = 0) { return this.put(GEO.roof, color, x, y, z, w, h, d, 0, ry, 0); }
  // 模型包裡的東西：同一種的合在一起畫
  kit(name, x = 0, y = 0, z = 0, ry = 0, s = 1) { const m = this.top.clone().multiply(new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), typeof s === 'number' ? new V3(s, s, s) : new V3(...s))); (this.kits[name] = this.kits[name] || []).push(m); return this; }
  mesh(mat = PAINT) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const o = new THREE.Mesh(g, mat); o.castShadow = mat !== GLOW; o.receiveShadow = mat !== GLOW; return o;
  }
  group(mat) {
    const g = new THREE.Group(); if (this.pos.length) g.add(this.mesh(mat));
    for (const k in this.kits) A[k].scene.traverse(o => { if (!o.isMesh) return; const L = this.kits[k], im = new THREE.InstancedMesh(o.geometry, o.material, L.length); o.updateWorldMatrix(true, false); L.forEach((m, i) => im.setMatrixAt(i, m.clone().multiply(o.matrixWorld))); im.castShadow = !k.startsWith('floor'); im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); });
    return g;
  }
}
export const PAINT = tintable(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const SOLID = new THREE.MeshLambertMaterial({ vertexColors: true }); // 手上拿的東西：不會變灰
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

// ---------- 火、火星、雪 ----------
const time = { value: 0 };
export const clock = time;
const flameMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time },
  vertexShader: `attribute vec3 tint; varying vec2 vU; varying float vS; varying vec3 vT; void main(){ vU = uv; vS = instanceMatrix[3].x * 7.1 + instanceMatrix[3].z * 3.7; vT = tint; float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz); vec4 c = viewMatrix * modelMatrix * vec4(instanceMatrix[3].xyz + vec3(0.0, position.y * sy, 0.0), 1.0); c.x += position.x * sx; gl_Position = projectionMatrix * c; }`,
  fragmentShader: `uniform float t; varying vec2 vU; varying float vS; varying vec3 vT;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec2 u = vU; float y = u.y; float w = n(vec2(u.x * 3.0 + vS, y * 3.0 - t * 2.2 + vS)) - 0.5; float x = (u.x - 0.5) + w * 0.5 * y;
      float body = 1.0 - smoothstep(0.0, 0.42 * pow(1.0 - y, 0.7) + 0.02, abs(x)); body *= smoothstep(0.0, 0.12, y); float core = pow(body, 2.5) * (1.0 - y);
      vec3 c = mix(vT * vec3(1.0, 0.28, 0.05), vT * vec3(1.0, 0.72, 0.28), body) + core * vec3(0.8, 0.7, 0.4); gl_FragColor = vec4(c * body * 0.9, body); }`,
});
const flameGeo = new THREE.PlaneGeometry(1, 1); flameGeo.translate(0, 0.5, 0);
// list：[x, y, z, 寬, 高, 顏色?]
export function flames(list) {
  const im = new THREE.InstancedMesh(flameGeo.clone(), flameMat, list.length), tint = new Float32Array(list.length * 3), c = new THREE.Color();
  list.forEach((f, i) => { im.setMatrixAt(i, new M4().compose(new V3(f[0], f[1], f[2]), new THREE.Quaternion(), new V3(f[3], f[4], f[3]))); c.setHex(f[5] || 0xffffff); tint.set([c.r, c.g, c.b], i * 3); });
  im.geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3)); im.frustumCulled = false; im.renderOrder = 5; return im;
}
// 飄的東西：dir=1 往上飄（火星），-1 往下落（雪）
export function motes(n, box, color, size, dir, speed) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = rand(-box[0], box[0]); p[i * 3 + 1] = rand(0, box[1]); p[i * 3 + 2] = rand(-box[2], box[2]); s[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: dir > 0 ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { t: time, H: { value: box[1] }, C: { value: new THREE.Color(color) }, S: { value: size * view.dpr * view.h / 844 }, D: { value: dir * speed } },
    vertexShader: `uniform float t, H, S, D; attribute float seed; varying float vA; void main(){ vec3 p = position; float y = mod(p.y + t * D * (0.6 + seed * 0.8) + H * 20.0, H); p.y = y; p.x += sin(t * (0.5 + seed) + seed * 40.0) * 0.5; p.z += cos(t * 0.6 + seed * 30.0) * 0.4; vA = smoothstep(0.0, 0.8, y) * (1.0 - smoothstep(H * 0.7, H, y)) * (0.35 + seed * 0.65); vec4 c = modelViewMatrix * vec4(p, 1.0); gl_PointSize = S * (0.5 + seed) * 20.0 / -c.z; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `uniform vec3 C; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(C, vA * (1.0 - smoothstep(0.2, 0.5, d))); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}
// 一次性的光點：認出一個人的時候往上飛
const bursts = [];
export function burst(x, y, z, n = 40, color = 0xffc070, up = 3) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = []; for (let i = 0; i < n; i++) { const a = rand(0, 6.28), r = rand(0.1, 0.7); p.set([x + Math.cos(a) * r, y + rand(0, 1.6), z + Math.sin(a) * r], i * 3); v.push([Math.cos(a) * rand(0.2, 1.2), rand(0.4, 1) * up, Math.sin(a) * rand(0.2, 1.2)]); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.PointsMaterial({ color, size: 0.16, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); bursts.push({ o, v, life: 2.6, t: 0 });
}
function stepBursts(dt) { for (let i = bursts.length - 1; i >= 0; i--) { const b = bursts[i]; b.t += dt; const p = b.o.geometry.attributes.position; b.v.forEach((v, j) => { p.array[j * 3] += v[0] * dt; p.array[j * 3 + 1] += v[1] * dt; p.array[j * 3 + 2] += v[2] * dt; v[0] *= 0.985; v[2] *= 0.985; }); p.needsUpdate = true; b.o.material.opacity = 1 - b.t / b.life; if (b.t > b.life) { b.o.removeFromParent(); b.o.geometry.dispose(); b.o.material.dispose(); bursts.splice(i, 1); } } }

// ---------- 房間的燈：會閃 ----------
let lamps = [];
export function setLamps(list) { lamps = list; roomLights.forEach((l, i) => { const s = list[i]; l.userData.s = s || null; if (!s) { l.intensity = 0; return; } l.position.set(s.x, s.y, s.z); l.color.setHex(s.c || 0xff9040); l.distance = s.r || 14; }); }
function flicker() { for (let i = 0; i < roomLights.length; i++) { const l = roomLights[i], s = l.userData.s; if (!s) continue; const on = s.on ? s.on() : 1; l.intensity = s.k * on * (0.88 + 0.12 * Math.sin(time.value * 9 + i * 2) * Math.sin(time.value * 5.3 + i)); } }

// ---------- 鏡頭 ----------
export const cam = { x: 0, y: 1, z: 0, d: 26, p: 0.86, yaw: 0, tx: 0, ty: 1, tz: 0, td: 26, tp: 0.86, tyaw: 0, k: 3.2 };
export function camSnap() { cam.x = cam.tx; cam.y = cam.ty; cam.z = cam.tz; cam.d = cam.td; cam.p = cam.tp; cam.yaw = cam.tyaw; }
function stepCam(dt) {
  for (const [a, b] of [['x', 'tx'], ['y', 'ty'], ['z', 'tz'], ['d', 'td'], ['p', 'tp'], ['yaw', 'tyaw']]) cam[a] = damp(cam[a], cam[b], cam.k, dt);
  const s = view.shake > 0 ? (view.shake = Math.max(0, view.shake - dt)) * 0.5 : 0, c = Math.cos(cam.p) * cam.d;
  camera.position.set(cam.x + Math.sin(cam.yaw) * c + rand(-s, s), cam.y + Math.sin(cam.p) * cam.d + rand(-s, s), cam.z + Math.cos(cam.yaw) * c); camera.lookAt(cam.x, cam.y, cam.z);
  sun.position.set(cam.x + (sun.userData.dx ?? -7), 24, cam.z + (sun.userData.dz ?? 8)); sun.target.position.set(cam.x, 0, cam.z);
}
const pv = new V3();
export function project(x, y, z) { pv.set(x, y, z).project(camera); return { x: (pv.x * 0.5 + 0.5) * view.w, y: (-pv.y * 0.5 + 0.5) * view.h, front: pv.z < 1 }; }
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new V3(0, 1, 0), 0);
export function ground(px, py) { ray.setFromCamera(new THREE.Vector2(px / view.w * 2 - 1, -(py / view.h) * 2 + 1), camera); const o = new V3(); return ray.ray.intersectPlane(plane, o) ? o : null; }

export function frame(dt) { time.value += dt; flicker(); stepBursts(dt); stepCam(dt); watchSpeed(dt); if (view.skip) { scene.updateMatrixWorld(); camera.updateMatrixWorld(); return; } renderer.render(scene, camera); }
export function dispose(o) { o.traverse(m => { if (m.geometry && !m.isInstancedMesh && !m.isSkinnedMesh) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); o.removeFromParent(); }
