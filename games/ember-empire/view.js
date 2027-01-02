// 畫面。重點：
// 1. 火光不是用燈，是一張跟地圖一樣大的「光圖」，每一格記有多亮、什麼顏色，所有材質都去查它。
//    所以幾十座火堆同時亮著，成本跟一座一樣；光圖照到哪裡，領土就到哪裡。
// 2. 角色的身體、帽子、武器先合成一個網格，一個人只畫一次。
import * as THREE from './vendor/three.bundle.js';
import { model, prop } from './models.js';
import * as R from './rules.js';
import { WALL, mid, closest } from './walls.js';
import { MAX_W, MAX_H, BLOCK, offLine } from './maps.js';
import { propMat, retune, sculpted, carry } from './folk.js';
import { Gags } from './gags.js';
const { GLTFLoader, cloneSkinned } = THREE;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, cl = (v, a, b) => v < a ? a : v > b ? b : v;
// 火的顏色：守火人 橙→藍→白；骷髏一直是鬼火綠、獸人一直是洋紅，只是越來越亮，才不會認錯
export const FIRE = { keep: [0xff8a34, 0x5fa8ff, 0xf3ecff], bone: [0x54e07a, 0x8cf05a, 0xd2ff9a], orc: [0xff4a9c, 0xff70c8, 0xffb4ee] };
export const RING = { keep: 0xffa63e, bone: 0x46d873, orc: 0xff5aa6 }, FI = { keep: 0, bone: 1, orc: 2 };
const fire = (S, own) => FIRE[S.fac[own]][S.side[own].age];
const w0 = i => A_KEY.get(i); const A_KEY = new WeakMap(); // 貼圖是不是同一張（同一套素材的武器和身體共用一張圖）
// 兵種的大型裝備：玩家是從高處往下看的，所以輪廓要從上面、正反兩面都認得出來。顏色和介面上的兵種徽章一致
const PAL = [0x3f7fe8, 0xf2ead2, 0xf0b52e, 0x7a4a28, 0xdfe4ec, 0xd93a26, 0x3fd6f2, 0x4a3020, 0xffc040, 0x54f088, 0x241c2c, 0xff5aa6, 0xe8dcc0, 0x77808e, 0xff7a1c], palTex = (() => { const d = new Uint8Array(PAL.flatMap(c => [c >> 16, c >> 8 & 255, c & 255, 255])), t = new THREE.DataTexture(d, PAL.length, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; A_KEY.set(t.image, 'gear'); return t; })();
const gearMat = new THREE.MeshLambertMaterial({ map: palTex });
function gear(k, fac = 'keep') {
  const o = new THREE.Group(), add = (g, c, p = [0, 0, 0], q = [0, 0, 0]) => { if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (c + .5) / PAL.length, .5); const m = new THREE.Mesh(g, gearMat); m.position.set(...p); m.rotation.set(...q); m.userData.glow = c === 8 || c === 9 || c === 14 ? 1.3 : c === 11 ? .5 : c === 3 || c === 7 ? .06 : .22; o.add(m); }, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
  const slab = (pts, d) => { const h = new THREE.Shape(); pts.forEach(([x, y], i) => i ? h.lineTo(x, y) : h.moveTo(x, y)); return new THREE.ExtrudeGeometry(h, { depth: d, bevelEnabled: false }); };
  if (k === 'shield') { const S = f => [[-.72, .8], [0, .95], [.72, .8], [.72, -.1], [.42, -.72], [0, -1.05], [-.42, -.72], [-.72, -.1]].map(([x, y]) => [x * f, y * f]); add(slab(S(1), .1), 1); add(slab(S(.86), .1), 0, [0, 0, .06]); add(box(.16, 1.5, .06), 1, [0, -.02, .18]); add(box(1.16, .16, .06), 1, [0, .22, .18]); add(cyl(.2, .26, .14), 2, [0, .22, .22], [Math.PI / 2, 0, 0]); o.position.set(0, 1.72, .62); o.rotation.x = -1.0; }
  if (k === 'bow') { add(box(.2, .2, 1.9), 3, [0, 0, .1]); add(box(.3, .1, .5), 7, [0, -.08, -.75]); for (const x of [-1, 1]) { add(box(.62, .17, .22), 2, [x * .3, .02, .92], [0, x * .28, 0]); add(box(.62, .15, .2), 2, [x * .82, .02, .66], [0, x * .68, 0]); add(box(1.1, .04, .05), 1, [x * .52, .04, .2], [0, x * .42, 0]); } add(box(.09, .09, 1.5), 4, [0, .15, .45]); add(new THREE.ConeGeometry(.16, .4, 5), 4, [0, .15, 1.35], [Math.PI / 2, 0, 0]); o.position.set(0, 1.35, .55); o.rotation.x = -.12; }
  if (k === 'axe') { add(cyl(.08, .09, 2.5, 6), 3, [0, .1, 0]); for (const x of [-1, 1]) { add(slab([[.05 * x, .3], [.5 * x, .55], [.86 * x, .62], [.98 * x, 0], [.86 * x, -.62], [.5 * x, -.5], [.05 * x, -.24]], .13), 5, [0, .95, -.06]); add(slab([[.78 * x, .6], [.96 * x, .68], [1.12 * x, 0], [.96 * x, -.68], [.78 * x, -.6], [.88 * x, 0]], .15), 4, [0, .95, -.07]); } add(new THREE.ConeGeometry(.13, .4, 5), 4, [0, 1.5, 0]); o.position.set(.5, 1.7, 0); o.rotation.set(-.12, 0, -.3); }
  if (k === 'snuff') { add(box(2.5, .11, .11), 3, [0, .32, 0]); for (const x of [-1, 1]) { add(cyl(.02, .02, .45, 4), 1, [x * 1.12, .1, 0]); add(cyl(.42, .32, .56, 9), 3, [x * 1.12, -.3, 0]); add(cyl(.45, .45, .09, 9), 4, [x * 1.12, -.08, 0]); add(cyl(.38, .38, .1, 9), 6, [x * 1.12, -.01, 0]); } add(new THREE.OctahedronGeometry(.2), 6, [0, .5, 0]); o.position.set(0, 1.45, -.05); }
  const ring = (r, t, n = 18) => new THREE.TorusGeometry(r, t, 5, n);
  // 英雄：比一般人高一截，每人一個從遠處就認得出來的輪廓：大燈籠、骨冠和鐮刀、巨槌和戰旗
  if (k === 'hkeep') { add(cyl(.09, .11, 5.4, 6), 3, [1.5, 2.5, .3]); add(box(1.3, .13, .13), 3, [1.95, 5.1, .3]); add(cyl(.6, .6, 1, 6), 8, [2.4, 4.2, .3]); add(cyl(.12, .78, .45, 6), 5, [2.4, 4.92, .3]); add(cyl(.72, .6, .18, 6), 2, [2.4, 3.62, .3]); add(ring(1.15, .1, 24), 8, [0, 3, -.75]); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; add(new THREE.ConeGeometry(.13, .5, 4), 8, [Math.cos(a) * 1.42, 3 + Math.sin(a) * 1.42, -.75], [0, 0, a - 1.571]); } }
  // 進化後的武器。三族用同一個輪廓、各自的材料；擺法跟手上的武器一樣：盾和斧頭直立（y 朝上、盾面朝 z），弩往 y 射
  const [A, B, W, M] = { keep: [0, 1, 3, 4], bone: [12, 10, 7, 1], orc: [3, 13, 7, 13] }[fac], H = Math.PI / 2, cone = (r, h, n = 5) => new THREE.ConeGeometry(r, h, n);
  if (k === 'tall') { const S = (w, h) => [[-w, -h], [w, -h], [w, h * .86], [w * .6, h], [-w * .6, h], [-w, h * .86]]; add(slab(S(.66, 1.4), .12), B, [0, .25, -.02]); add(slab(S(.54, 1.27), .1), 0, [0, .25, .06]); add(box(.13, 2.3, .07), fac === 'keep' ? 2 : A, [0, .25, .18]); for (const y of [-.45, .95]) add(box(1.06, .16, .07), fac === 'keep' ? 1 : A, [0, y, .18]); add(cyl(.2, .26, .14), 2, [0, .25, .24], [H, 0, 0]); }
  if (k === 'spike') { add(cyl(.66, .72, .14, 10), B, [0, 0, 0], [H, 0, 0]); add(cyl(.52, .56, .1, 10), 0, [0, 0, .1], [H, 0, 0]); add(cone(.2, .85, 6), M, [0, 0, .52], [H, 0, 0]); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; add(cone(.14, .62, 5), M, [Math.cos(a) * .92, Math.sin(a) * .92, .06], [0, 0, a - H]); if (i % 2) add(cone(.1, .42, 5), M, [Math.cos(a) * .36, Math.sin(a) * .36, .32], [H, 0, 0]); } }
  const prod = (y, z, w, c) => { for (const x of [-1, 1]) { add(box(.62 * w, .24, .16), c, [x * .3 * w, y, z], [0, 0, -x * .28]); add(box(.62 * w, .22, .14), c, [x * .82 * w, y - .25 * w, z], [0, 0, -x * .68]); add(box(1.1 * w, .05, .04), 1, [x * .53 * w, y - .6 * w, z], [0, 0, x * .36]); } };
  if (k === 'fire') { add(box(.2, 1.9, .2), W, [0, .1, 0]); prod(.9, 0, 1, 2); add(box(.1, 1.3, .1), M, [0, .7, -.16]); add(new THREE.OctahedronGeometry(.32), 14, [0, 1.5, -.18]); add(cone(.28, .9, 6), 14, [0, 1.9, -.18]); add(cone(.15, .5, 6), 8, [0, 1.8, -.34]); for (const x of [-1, 1]) add(cone(.13, .5, 5), 14, [x * .26, 1.6, -.18], [0, 0, -x * .5]); }
  if (k === 'multi') { add(box(.26, 2.3, .22), W, [0, .1, 0]); prod(1.25, -.06, .82, 2); prod(.55, -.06, 1.15, 2); for (const x of [-1, 1]) { add(box(.08, 1.5, .08), M, [x * .15, .75, -.18]); add(cone(.14, .38, 5), M, [x * .15, 1.65, -.18]); } add(box(.42, .5, .36), B, [0, -.1, -.24]); }
  if (k === 'ram') { add(cyl(.09, .1, 2.5, 6), W, [0, .2, 0]); add(cyl(.42, .42, 1.3, 8), M, [0, 1.35, 0], [0, 0, H]); add(cyl(.47, .47, .16, 8), 2, [0, 1.35, 0], [0, 0, H]); for (const x of [-1, 1]) { add(cyl(.54, .54, .3, 8), 5, [x * .62, 1.35, 0], [0, 0, H]); add(cyl(.4, .4, .12, 8), M, [x * .82, 1.35, 0], [0, 0, H]); } }
  if (k === 'whirl') { add(cyl(.08, .08, 3.3, 6), W, [0, .35, 0]); for (const [y, f] of [[1.55, 1], [-.85, -1]]) for (const x of [-1, 1]) { add(slab([[.05 * x, -.3 * f], [.55 * x, -.5 * f], [.95 * x, -.62 * f], [.8 * x, .05 * f], [.98 * x, .6 * f], [.5 * x, .42 * f], [.05 * x, .26 * f]].slice()[(x * f > 0 ? 'slice' : 'reverse')](), .13), 5, [0, y, -.065]); add(slab([[.86 * x, -.58 * f], [1.16 * x, -.72 * f], [1.02 * x, .04 * f], [1.18 * x, .7 * f], [.88 * x, .56 * f], [.74 * x, .04 * f]][(x * f > 0 ? 'slice' : 'reverse')](), .15), M, [0, y, -.075]); } }
  if (fac === 'keep' && EVOS.has(k)) { const at = { tall: [0, 1.95, .72, -.72], spike: [0, 1.72, .68, -1], fire: [0, 1.35, .55, H - .12], multi: [0, 1.35, .55, H - .12], ram: [.5, 1.55, 0, -.12], whirl: [.5, 1.55, 0, -.12] }[k]; o.position.set(at[0], at[1], at[2]); o.rotation.set(at[3], 0, k === 'ram' || k === 'whirl' ? -.3 : 0); }
  return o;
}
const EVOS = new Set(['tall', 'spike', 'fire', 'multi', 'ram', 'whirl']);
function weld(o) { // 一組零件併成一個網格，掛在手上跟著骨頭動，一個人只多畫一次
  const P = [], N = [], U = [], G = [], v = V(), nm = new THREE.Matrix3(); o.updateMatrixWorld(true); o.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes; nm.getNormalMatrix(m.matrixWorld); for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(m.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(a.uv.getX(i), a.uv.getY(i)); G.push(m.userData.glow); } });
  const g = new THREE.BufferGeometry(); for (const [k, L, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['aGlow', G, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(L, n)); return g;
}
const WALL_T = WALL.time, LX = 2 * (MAX_W + 12), LZ = 2 * (MAX_H + 8); // 光圖大小（1 格＝1 世界單位），放得下最大的地圖

// 地面的細紋：先算好一張可以重複鋪的雜訊圖，畫的時候只要查表，手機比較省力
function noise(n = 128, c = 16) { const g = Array.from({ length: c * c * 3 }, (_, i) => (Math.sin(i * 127.1 + 3) * 43758.5453 % 1 + 1) % 1), d = new Uint8Array(n * n * 4), e = f => f * f * (3 - 2 * f); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0, a = e(u - i), b = e(v - j), o = (y * n + x) * 4; for (let k = 0; k < 3; k++) { const q = (p, r) => g[((r % c) * c + p % c) * 3 + k]; d[o + k] = 255 * lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); } d[o + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }

export class View {
  constructor(cv) {
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.2;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene(); this.bg = new THREE.Color(0x15121f); this.scene.background = this.bg; this.scene.fog = new THREE.Fog(0x15121f, 60, 130);
    this.cam = new THREE.PerspectiveCamera(38, 1, 1, 340); this.at = V(0, 0, 30); this.zoom = 1; this.q = 2; this.shake = 0;
    this.hemi = new THREE.HemisphereLight(0x9aa6d8, 0x4a3a3c, 1.0); this.moon = new THREE.DirectionalLight(0xb9c4ff, 1.35); this.moon.position.set(-34, 60, 18); this.moon.castShadow = true;
    const sc = this.moon.shadow.camera; sc.left = -MAX_W - 16; sc.right = MAX_W + 16; sc.top = MAX_H + 6; sc.bottom = -MAX_H - 6; sc.near = 1; sc.far = 160; this.moon.shadow.mapSize.set(2048, 2048); this.moon.shadow.bias = -0.002; this.moon.shadow.normalBias = 0.05;
    this.scene.add(this.hemi, this.moon, this.moon.target);
    this.lm = new Float32Array(LX * LZ * 4); this.lb = new Uint8Array(LX * LZ * 4); this.lt = new THREE.DataTexture(this.lb, LX, LZ); this.lt.minFilter = this.lt.magFilter = THREE.LinearFilter; this.lt.needsUpdate = true;
    this.U = { uLM: { value: this.lt }, uT: { value: 0 }, uFl: { value: 1 }, uNo: { value: noise() } };
    this.mat = this.patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), true);
    this.squads = new Map(); this.walls = new Map(); this.sites = {}; this.parts = []; this.shotL = []; this.waves = []; this.dead = []; this.dirt = 0; this.night = 0;
    this.initFx(); this.gags = new Gags(this); this.land();
  }
  // 換地圖：地面、路、樹、地景重做
  land() { if (this.map === R.MAP) return; this.map = R.MAP; if (this.world) { this.world.removeFromParent(); this.world.traverse(o => { if (o === this.gm) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); } this.world = new THREE.Group(); this.scene.add(this.world); this.edges = this.plot = null; this.sig = ''; this.ground(); this.scatter(); this.r.shadowMap.needsUpdate = true; }
  // 讓材質會查光圖：亮度的坡度＝光從哪個方向來，所以火邊的東西有受光面和背光面
  patch(m, glow = false, ground = false) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n${glow ? 'attribute float aGlow; varying float vGl;' : ''}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWP = (modelMatrix * wq).xyz;\n${glow ? 'vGl = aGlow;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform sampler2D uLM; uniform float uFl, uT; ${ground ? 'uniform sampler2D uNo;' : ''} ${glow ? 'varying float vGl;' : ''}
        vec4 lmAt(vec2 p){ return texture2D(uLM, (p + vec2(${LX / 2}.0, ${LZ / 2}.0)) / vec2(${LX}.0, ${LZ}.0)); }`)
        .replace('#include <color_fragment>', ground ? `#include <color_fragment>
        vec4 gL = lmAt(vWP.xz); { vec3 n = vec3(texture2D(uNo, vWP.xz * .035).r, texture2D(uNo, vWP.xz * .3).gb); float l = smoothstep(.012, .09, gL.a), gr = smoothstep(.42, .6, n.r * .6 + n.g * .4), lum = dot(diffuseColor.rgb, vec3(.33));
          vec3 wild = mix(vec3(.15,.145,.175), vec3(.12,.155,.145), gr), own = mix(vec3(.52,.38,.23), vec3(.35,.43,.17), gr);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(wild, own, l) * (.55 + lum * 3.2), .72) * (.84 + .32 * n.b); }` : '#include <color_fragment>') // 有火的土地偏暖、長草，荒地偏冷
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec4 L = ${ground ? 'gL' : 'lmAt(vWP.xz)'}; float gx = (lmAt(vWP.xz + vec2(1.2,0.)).a - L.a) * 2., gz = (lmAt(vWP.xz + vec2(0.,1.2)).a - L.a) * 2.;
          vec3 wn = inverseTransformDirection(normal, viewMatrix), ld = normalize(vec3(gx * 5.0, 0.55, gz * 5.0));
          float nd = 0.3 + 0.85 * max(dot(wn, ld), 0.0);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * L.rgb * nd * 2.7 * uFl;
          ${ground ? `float e = smoothstep(0.035, 0.06, L.a) * (1.0 - smoothstep(0.06, 0.115, L.a)); reflectedLight.indirectDiffuse += normalize(L.rgb + 0.001) * e * 0.20 * (0.75 + 0.25 * sin(uT * 1.5 + (vWP.x + vWP.z) * 0.7));` : ''} }`);
      if (glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGl * (1.15 + 0.2 * sin(uT * 5.0 + vWP.x * 3.0));`);
    };
    m.customProgramCacheKey = () => 'lm' + glow + ground; return m;
  }
  ground() {
    const gw = R.W * 2 + 102, gh = R.H * 2 + 94, g = new THREE.PlaneGeometry(gw, gh, Math.round(gw / 1.5), Math.round(gh / 1.5)).toNonIndexed(); g.rotateX(-Math.PI / 2); const P = g.attributes.position, C = [], c = new THREE.Color(), n = (x, z) => Math.sin(x * .31 + z * .17) * .5 + Math.sin(x * .13 - z * .29 + 2) * .5 + Math.sin(x * .71 + z * .53) * .22;
    const near = (x, z) => { let d = 99; for (const s of R.SITES) d = Math.min(d, Math.hypot(s.x - x, s.z - z)); return d; };
    const road = (x, z) => { let d = 9; for (const [a, b] of this.edges ||= R.EDGES.map(e => e.map(i => R.SITES.find(s => s.id === i)))) { const vx = b.x - a.x, vz = b.z - a.z, t = cl(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz), 0, 1); d = Math.min(d, Math.hypot(a.x + vx * t - x, a.z + vz * t - z)); } return d; };
    // 地形：乾溝往下挖、山壁往上推；off＝離最近的溝或山多遠（負的＝在裡面）
    const gullies = R.LINES.filter(l => l.k === 'gully'), cliffs = BLOCK.filter(s => s.k === 'cliff'), dG = (x, z) => gullies.reduce((d, l) => Math.min(d, offLine({ x, z }, l.pts).d - l.w), 99), dC = (x, z) => cliffs.reduce((d, s) => Math.min(d, offLine({ x, z }, [s.a, s.b]).d - s.w), 99), off = (x, z) => Math.min(dG(x, z), dC(x, z)), zone = (k, x, z) => R.ZONES.reduce((d, s) => s.k === k ? Math.min(d, Math.hypot(s.x - x, s.z - z) - s.r) : d, 99);
    const terr = (x, z) => { const a = cl((.3 - dG(x, z)) / 1.5, 0, 1), b = cl((.4 - dC(x, z)) / 1.3, 0, 1); return b * (3 + n(x * 2.3, z * 2.1) * 1.1) - a * 3.6; };
    for (let i = 0; i < P.count; i++) { let x = P.getX(i), z = P.getZ(i); const o = Math.max(Math.abs(x) - R.W - 2, Math.abs(z) - R.H - 2, 0); P.setXYZ(i, x + n(z, x) * .5, o > 0 ? Math.min(13, o * .9 + n(x * 2, z * 2) * Math.min(3, o * .5)) : n(x, z) * .12 * cl(near(x, z) - 4, 0, 1) + terr(x, z), z + n(x, z) * .4); }
    for (let i = 0; i < P.count; i += 3) { const x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, y = P.getY(i), k = n(x * 1.7, z * 1.7);
      c.setHex(y > .8 ? 0x4c4650 : y < -.5 ? 0x33261f : 0x5e5149); if (y <= .8 && y >= -.5) c.lerp(this._g ||= new THREE.Color(0x686a4c), cl(k * .8 + .3, 0, .9)); if (y > .8 && dC(x, z) < 1) c.setHex(k > .1 ? 0x9a8b88 : 0x82757a); if (y < .8 && y >= -.5 && dG(x, z) < 1.6) c.setHex(0x9c8468); if (y < .8 && y >= -.5 && dG(x, z) >= 1.6) { const d = near(x, z), w = road(x, z); if (zone('woods', x, z) < .4) c.lerp(new THREE.Color(0x2f4a2c), .75); else if (zone('stones', x, z) < .3) c.lerp(new THREE.Color(0xa39a90), .6); if (d < 5.5) c.lerp(new THREE.Color(0x8a7460), .75 - d * .1); else if (w < 1.3) c.lerp(new THREE.Color(0x8a7460), .55); }
      const v = 1 + (Math.sin(x * 12.9 + z * 78.2) * 43758.5 % 1) * .06; for (let q = 0; q < 3; q++) C.push(c.r * v, c.g * v, c.b * v); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.gmat ||= this.patch(new THREE.MeshLambertMaterial({ vertexColors: true }), false, true)); m.receiveShadow = true; this.gm = m; this.world.add(m); this.near = near; this.road = road; this.off = off; this.zone = zone;
  }
  scatter() { // 樹、石頭、草：避開據點和道路
    let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0), area = R.W * R.H / 1152;
    const many = (geo, all, shade = true) => { for (let b = 0; b < 5; b++) { const L = all.filter(p => cl(Math.floor((p[2] / R.H + 1) * 2.5), 0, 4) === b); if (!L.length) continue; const im = new THREE.InstancedMesh(geo, this.mat, L.length); L.forEach(([x, y, z, w, ry = r() * 6.28, h = w], i) => im.setMatrixAt(i, M.compose(V(x, y, z), Q.setFromAxisAngle(Y, ry), V(w, h, w)))); im.castShadow = shade; im.computeBoundingSphere(); this.world.add(im); } }; // 由北到南切五段，畫面外的那幾段就不用畫
    for (const [k, i, n0, dn, dr, a, b] of [['pine', 0, 70, 8, 2.6, .8, 1.5], ['pine', 1, 60, 8, 2.6, .7, 1.3], ['dead', 0, 34, 6.5, 2.4, .8, 1.3], ['rock', 0, 46, 6, 2.2, .5, 1.4], ['grass', 0, 260, 4.5, 1.2, .8, 1.6]]) {
      const n = Math.round(n0 * area), L = []; let c = 0, g = 0; while (c < n && g++ < 6000) { const e = k === 'pine' && r() < .55, x = (r() * 2 - 1) * (R.W + (e ? 9 : 3)), z = (r() * 2 - 1) * (R.H + (e ? 9 : 3)); if (this.near(x, z) < dn || this.road(x, z) < dr || this.off(x, z) < 1 || this.zone('stones', x, z) < .5 || (k === 'pine' && !e && r() < .5)) continue; const o = Math.max(Math.abs(x) - R.W - 2, Math.abs(z) - R.H - 2, 0), w = a + r() * (b - a); c++; L.push([x, o * .85 - .05, z, w, r() * 6.28, w * (.85 + r() * .3)]); }
      many(prop(k, i), L, k !== 'grass');
    }
    // 密林、石陣、山壁上的碎石、過溝的橋
    const T = [[], []], St = [], Rk = [];
    for (const s of R.ZONES) if (s.k === 'woods') { const L = []; for (let g = 0; g < 400 && L.length < s.r * s.r * 1.1; g++) { const a = r() * 6.28, d = Math.sqrt(r()) * s.r, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (this.road(x, z) < 1.4 || L.some(p => Math.hypot(p[0] - x, p[2] - z) < 1.45)) continue; L.push([x, 0, z, .5 + r() * .3]); } L.forEach((p, i) => T[i % 2].push(p)); }
      else for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, x = s.x + Math.cos(a) * s.r, z = s.z + Math.sin(a) * s.r; if (this.road(x, z) > 1.2) St.push([x, 0, z, .85 + r() * .4, -a]); }
    for (const s of BLOCK) if (s.k === 'cliff') { const l = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z); for (let d = .5; d < l; d += 1.7) Rk.push([s.a.x + (s.b.x - s.a.x) * d / l + r() * 2 - 1, 2.3, s.a.z + (s.b.z - s.a.z) * d / l + r() * 2 - 1, .9 + r() * .8]); }
    many(prop('pine', 0), T[0]); many(prop('pine', 1), T[1]); many(prop('menhir'), St); many(prop('rock'), Rk);
    for (const b of R.BRIDGES) { const m = new THREE.Mesh(prop('bridge'), this.mat); m.position.set(b.x, 0, b.z); m.rotation.y = b.ang; m.scale.set(b.w / 6, 1, b.len / 8); m.receiveShadow = true; this.world.add(m); }
    for (const t of R.SITES) if (t.land !== 'home') { const m = new THREE.Mesh(model(t.land), this.mat); m.position.set(t.x, 0, t.z); m.castShadow = true; this.world.add(m); }
  }
  // ---------- 特效用的實例網格 ----------
  inst(geo, mat, n, attrs) { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const o = { n, i: 0, a: {} }; for (const k in attrs) { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * attrs[k]), attrs[k]); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); o.a[k] = b; } const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.scene.add(m); o.m = m; o.g = g; o.put = (...v) => { if (o.i >= n) return; let j = 0; for (const k in attrs) { o.a[k].array.set(v[j++], o.i * attrs[k]); } o.i++; }; o.end = () => { g.instanceCount = o.i; for (const k in attrs) o.a[k].needsUpdate = true; o.i = 0; }; return o; }
  initFx() {
    const q = new THREE.PlaneGeometry(1, 1);
    // 火焰：永遠面向鏡頭的一張紙，形狀用雜訊算
    this.fl = this.inst(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.U, vertexShader: `attribute vec4 iP; attribute vec4 iC; varying vec2 u; varying vec4 c; void main(){ u = uv; c = iC; vec4 p = modelViewMatrix * vec4(iP.xyz, 1.); p.xy += vec2(position.x * iP.w * .95, (position.y + .5) * iP.w * 1.5); p.z += .8; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float uT; varying vec2 u; varying vec4 c; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float t = uT * 1.6 + c.a * 17.; vec2 p = vec2((u.x - .5) * 2., u.y); float w = n(vec2(p.x * 2.4 + c.a * 9., p.y * 2.6 - t * 1.7)) * .65 + n(vec2(p.x * 5., p.y * 5. - t * 2.9)) * .35; p.x += (w - .5) * .75 * p.y;
        float body = (1. - pow(p.y, .8)) * (.55 + .5 * smoothstep(0., .2, p.y)); float d = body - abs(p.x) + (w - .55) * .5 * (.3 + p.y); float a = smoothstep(0., .1, d) * smoothstep(0., .06, p.y), k = smoothstep(.12, .55, d + .2 * (1. - p.y));
        vec3 col = mix(c.rgb * .85, mix(c.rgb, vec3(1., .93, .78), .55) * 1.25, k); gl_FragColor = vec4(col * a, a); }` }), 90, { iP: 4, iC: 4 });
    // 光暈、火星、煙
    this.sp = this.inst(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 iP; attribute vec4 iC; varying vec2 u; varying vec4 c; void main(){ u = uv - .5; c = iC; vec4 p = modelViewMatrix * vec4(iP.xyz, 1.); p.xy += position.xy * iP.w; gl_Position = projectionMatrix * p; }`, fragmentShader: `varying vec2 u; varying vec4 c; void main(){ float d = length(u) * 2.; gl_FragColor = vec4(c.rgb * pow(max(0., 1. - d), 1.6) * c.a, 1.); }` }), 700, { iP: 4, iC: 4 });
    // 貼地的圖案：0 影子 1 圈 2 光點線（據點連線）3 實心淡圓
    this.dc = this.inst(q.clone().rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.U, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: `attribute vec4 iP; attribute vec4 iC; attribute vec4 iS; varying vec2 u; varying vec4 c, s; void main(){ u = uv; c = iC; s = iS; float a = iS.y, C = cos(a), S = sin(a); vec3 q = position * vec3(iP.w, 1., iS.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(iP.xyz + vec3(q.x * C + q.z * S, 0., -q.x * S + q.z * C), 1.); }`,
      fragmentShader: `uniform float uT; varying vec2 u; varying vec4 c, s; void main(){ float d = length(u - .5) * 2., a = 0.; if (s.x < .5) a = smoothstep(1., .3, d); else if (s.x < 1.5) a = smoothstep(.8, .87, d) * smoothstep(1., .94, d); else if (s.x < 2.5) { float w = abs(u.y - .5) * 2., f = fract(u.x * s.w - uT * .8); a = (smoothstep(1., .5, w) * .28 + smoothstep(.75, .2, w) * smoothstep(0., .5, f) * smoothstep(1., .75, f)) * smoothstep(0., .06, u.x) * smoothstep(1., .94, u.x); } else a = smoothstep(1., .9, d); gl_FragColor = vec4(c.rgb, a * c.a); }` }), 420, { iP: 4, iC: 4, iS: 4 });
    this.dc.m.renderOrder = 1; this.sp.m.renderOrder = 4; this.fl.m.renderOrder = 3;
    this.pile = this.pool(prop('ember'), 24); this.torch = this.pool(prop('torch'), 10); this.white = this.pool(prop('white'), 6); this.rel = [0, 1].map(() => { const m = new THREE.Mesh(prop('relic'), this.mat); this.scene.add(m); return m; });
    this.arrow = this.pool(new THREE.BoxGeometry(.07, .07, .9), 40, new THREE.MeshBasicMaterial({ color: 0xffe6b8 }));
  }
  wave(x, z, r, col, life) { this.waves.push({ x, z, r, c: new THREE.Color(col), t: 0, life }); } // 往外擴的圈
  pool(g, n, m = this.mat) { const im = new THREE.InstancedMesh(g, m, n); im.count = 0; im.frustumCulled = false; this.scene.add(im); return im; }
  dot(x, y, z, vx, vy, vz, life, size, col, g = 0) { if (this.parts.length < 520) this.parts.push({ x, y, z, vx, vy, vz, t: life, life, size, c: new THREE.Color(col), g }); }
  burst(x, y, z, n, col, sp = 4, size = .3) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, k = Math.random() * sp; this.dot(x, y, z, Math.cos(a) * k, 1 + Math.random() * sp, Math.sin(a) * k, .5 + Math.random() * .7, size * (.5 + Math.random()), col, 7); } }

  // ---------- 載入角色 ----------
  async load(onP) {
    const L = new GLTFLoader(), names = ['knight', 'h_rogue', 'h_barb', 'h_mage', 'npc', 'm_bluedemon', ...['orc', 'bone'].flatMap(f => ['shield', 'bow', 'axe', 'snuff', 'work', 'hero'].map(k => `s_${k}${f}`))], A = {}; let n = 0;
    const cib = self.createImageBitmap; self.createImageBitmap = undefined; // 讓貼圖走 <img>：有些網頁環境不准用 fetch 讀 blob
    await Promise.all(names.map(k => L.loadAsync(`assets/${k}.glb`).then(g => { A[k] = g; const at = /^m_/.test(k) ? 'mon' : /barb|axe/.test(k) ? 'barb' : /mage|staff/.test(k) ? 'mage' : /rogue|npc|crossbow/.test(k) ? 'rogue' : k; g.scene.traverse(m => { if (m.material?.map?.image) A_KEY.set(m.material.map.image, at); }); onP(++n / names.length); }))); self.createImageBitmap = cib;
    const clip = g => Object.fromEntries(g.animations.map(c => [c.name, c])), H = clip(A.knight), D = clip(A.m_bluedemon);
    const T = (m, clips, hide, hold, o = {}) => ({ root: this.bake(A, m, hide, hold, o), clips, ...o });
    this.kinds = {
      shieldkeep: T('knight', H, ['Badge_Shield'], [['gear', 'shield']], { hit: ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Chop'] }), bowkeep: T('h_rogue', H, [], [['gear', 'bow']], { hit: ['1H_Ranged_Shoot'] }),
      axekeep: T('h_barb', H, ['Barbarian_Round_Shield'], [['gear', 'axe']], { hit: ['2H_Melee_Attack_Chop', '2H_Melee_Attack_Slice'] }), snuffkeep: T('h_mage', H, [], [['gear', 'snuff']], { hit: ['Spellcast_Shoot'], cast: 'Spellcast_Raise', tint: 0xb8dcff }),
      workkeep: T('npc', H, [], [], { hit: ['1H_Melee_Attack_Chop'] }),
      hkeepkeep: T('h_mage', H, [], [['gear', 'hkeep']], { hit: ['2H_Melee_Attack_Chop'], cast: 'Spellcast_Raise', tint: 0xffe0b0, s: 1.75 }),
      dark2: T('m_bluedemon', D, [], [], { hit: ['Punch', 'Weapon'], tint: 0x3a2c58, s: .72 }),
    };
    const chop = ['1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Chop'], heavy = ['2H_Melee_Attack_Chop', '2H_Melee_Attack_Slice'], shoot = ['1H_Ranged_Shoot'], calm = ['Idle', 'Running_A', 'Cheer'], ref = cloneSkinned(A.knight.scene), patch = m => this.patch(m, true); let sk; ref.traverse(m => { if (m.isSkinnedMesh) sk ||= m.skeleton; }); sk.pose(); propMat(patch); // 骷髏和獸人：在 folk.js
    const HOLD = { shield: [[calm, 'handslotr', V(-.35, 1, .25), V(1, .35, 0)], [[...calm, ...chop], 'handslotl', V(0, .5, -.87), V(1, 0, 0)]], bow: [[[...calm, ...shoot], 'handslotr', V(0, .15, 1), V(1, 0, 0)]], axe: [[calm, 'handslotr', V(-.3, 1, -.12), V(1, .3, 0)]], hero: [[calm, 'handslotr', V(-.42, 1, .1), V(1, .42, 0)]] }; // 手上的東西平常朝哪邊
    this.A = A; this.remake = (k, f, skip) => sculpted(A.knight.scene, cloneSkinned, A[`s_${k}${f}`], f, patch, skip, this.kinds[k + f].root.userData.mat);
    for (const [f, sz] of [['bone', { shield: 1, bow: .98, axe: 1.05, snuff: 1, work: .85, hero: 1.75 }], ['orc', { shield: 1, bow: .96, axe: 1.12, snuff: 1, work: .82, hero: 1.75 }]]) { let base;
      for (const [k, s] of Object.entries(sz)) { const root = sculpted(A.knight.scene, cloneSkinned, A[`s_${k}${f}`], f, patch); let clips = base ||= retune(H, root, ref); for (const h of HOLD[k] || []) clips = carry(root, cloneSkinned, clips, ...h); this.kinds[(k === 'hero' ? 'h' + f : k) + f] = { root, clips, s, fac: f, hit: k === 'bow' ? shoot : k === 'snuff' ? ['Spellcast_Shoot'] : k === 'shield' || k === 'work' ? chop : heavy, cast: 'Spellcast_Raise' }; } }
  }
  // 進化後的兵：身體、骨架、動作照舊，只換武器。warm() 開場後趁空檔先做好，換武器時才不會頓
  kind(k, fac) {
    const id = k + fac; if (this.kinds[id] || !EVOS.has(k)) return id; const from = { tall: 'shield', spike: 'shield', fire: 'bow', multi: 'bow', ram: 'axe', whirl: 'axe' }[k], K = this.kinds[from + fac];
    const root = fac === 'keep' ? this.bake(this.A, { shield: 'knight', bow: 'h_rogue', axe: 'h_barb' }[from], { shield: ['Badge_Shield'], bow: [], axe: ['Barbarian_Round_Shield'] }[from], [['gear', k]], {}) : this.remake(from, fac, { off: from === 'shield', hold: from !== 'shield' });
    if (fac !== 'keep') { const m = new THREE.Mesh(weld(gear(k, fac)).scale(...Array(3).fill({ tall: .8, spike: .84, whirl: .78 }[k] || .74)), this.armMat ||= this.patch(new THREE.MeshLambertMaterial({ map: palTex }), true)); m.frustumCulled = false; root.getObjectByName(from === 'shield' ? 'handslotl' : 'handslotr').add(m); }
    this.kinds[id] = { ...K, root, as: from + fac }; return id;
  }
  bake(A, name, hide, hold, o) { // 身體＋帽子＋武器 → 一個有骨架的網格
    const src = cloneSkinned(A[name].scene); src.updateMatrixWorld(true); let sk = null; const list = [], gone = []; src.traverse(m => { if (m.isMesh) (hide.includes(m.name) ? gone : list).push(m); if (m.isSkinnedMesh) sk ||= m.skeleton; });
    for (const [w, bone, s = 1] of hold) if (w === 'gear') { // 大裝備綁在胸口，位置用整個人的座標來擺
      const b = src.getObjectByName('chest') || src.getObjectByName('Torso'), c = gear(bone), f = 1 / (o.s || 1); c.position.multiplyScalar(f * s); c.scale.setScalar(f); c.updateMatrix(); b.updateWorldMatrix(true, false); c.applyMatrix4(b.matrixWorld.clone().invert()); b.add(c); c.updateMatrixWorld(true); c.traverse(m => { if (m.isMesh) list.push(m); });
    } else { const b = src.getObjectByName(bone.replace('.', '')) || src.getObjectByName(bone), c = A[w].scene.clone(); c.scale.setScalar(s); b.add(c); c.updateMatrixWorld(true); c.traverse(m => { if (m.isMesh) list.push(m); }); }
    src.updateMatrixWorld(true); const P = [], N = [], U = [], J = [], K = [], G = [], I = []; let map = list.find(m => m.material.map)?.material.map || null; const gr = [], maps = []; const v = V(), nm = new THREE.Matrix3();
    for (const m of list) {
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, off = P.length / 3; if (m.material.map) map ||= m.material.map; const gl = m.userData.glow ?? (!m.material.map ? 1 : 0), im = m.material.map?.image, st = I.length; let M = null, bi = 0;
      if (!m.isSkinnedMesh) { let b = m.parent; while (b && (bi = sk.bones.indexOf(b)) < 0) b = b.parent; if (!b) continue; M = sk.boneInverses[bi].clone().invert().multiply(b.matrixWorld.clone().invert().multiply(m.matrixWorld)); nm.getNormalMatrix(M); }
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (M) v.applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); if (M) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); G.push(gl);
        if (M) { J.push(bi, 0, 0, 0); K.push(1, 0, 0, 0); } else { const a = g.attributes.skinIndex, w = g.attributes.skinWeight, t = sk === m.skeleton ? null : m.skeleton.bones; for (const f of ['getX', 'getY', 'getZ', 'getW']) { const j = a[f](i); J.push(t ? Math.max(0, sk.bones.indexOf(t[j])) : j); K.push(w[f](i)); } } }
      const ix = g.index; for (let i = 0; i < (ix ? ix.count : p.count); i++) I.push(off + (ix ? ix.getX(i) : i));
      const same = !im || w0(im) === w0(map.image) ? map : m.material.map; let mi = maps.indexOf(same); if (mi < 0) mi = maps.push(same) - 1; const lg = gr[gr.length - 1]; if (lg && lg[2] === mi) lg[1] = I.length - lg[0]; else gr.push([st, I.length - st, mi]); // 相連的同材質併成一次畫
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(G, 1)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); if (maps.length > 1) for (const a of gr) g.addGroup(...a);
    for (const m of [...list, ...gone]) m.removeFromParent(); // 不要的武器和帽子也要真的拿掉
    const mats = maps.map(map => this.patch(new THREE.MeshLambertMaterial({ map, color: map === palTex ? 0xffffff : o.tint || 0xffffff }), true)), mesh = new THREE.SkinnedMesh(g, mats.length > 1 ? mats : mats[0]); mesh.frustumCulled = false; src.add(mesh); mesh.bind(sk, new THREE.Matrix4()); return src;
  }
  char(kind) { const K = this.kinds[kind], root = cloneSkinned(K.root), c = { root, K, kind, mx: new THREE.AnimationMixer(root), acts: {}, cur: '', x: 0, z: 0, face: 0, lock: 0, ph: Math.random() }; root.scale.setScalar((K.s || 1) * .95); if (K.fac) root.rotation.order = 'YXZ'; this.scene.add(root); this.play(c, 'Idle'); c.mx.update(Math.random() * 2); return c; }
  play(c, n, once = false, ts = 1) { if (!c.K.clips[n]) n = { Running_A: 'Run', Death_A: 'Death' }[n] || 'Idle'; if (!once && c.cur === n) return; const a = c.acts[n] ||= c.mx.clipAction(c.K.clips[n]); a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.timeScale = ts; a.fadeIn(.14).play(); if (c.act && c.act !== a) c.act.fadeOut(.14); c.act = a; c.cur = n; if (once) c.lock = c.K.clips[n].duration / ts * .92; }
  kill(c) { this.gags.die(c); c.gone = 0; c.lock = 0; this.play(c, 'Death_A', true); this.dead.push(c); }
  drop(c) { this.gags.gone(c); c.mx.stopAllAction(); c.root.removeFromParent(); c.root.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }

  // ---------- 每一幀 ----------
  light(x, z, r, col, k) { // 往光圖上蓋一圈光
    const cx = x + LX / 2, cz = z + LZ / 2, x0 = Math.max(0, cx - r | 0), x1 = Math.min(LX - 1, Math.ceil(cx + r)), z0 = Math.max(0, cz - r | 0), z1 = Math.min(LZ - 1, Math.ceil(cz + r)), a = this.lm, ir = 1 / (r * r);
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const d = ((i + .5 - cx) ** 2 + (j + .5 - cz) ** 2) * ir; if (d >= 1) continue; const f = (1 - d) * (1 - d) * k, o = (j * LX + i) * 4; a[o] += col.r * f; a[o + 1] += col.g * f; a[o + 2] += col.b * f; a[o + 3] = Math.max(a[o + 3], f); }
  }
  reset() { this.land(); this.gags.reset(); for (const v of this.squads.values()) v.m.forEach(c => this.drop(c)); this.squads.clear(); this.dead.forEach(c => this.drop(c)); this.dead = []; this.parts = []; this.shotL = []; this.waves = []; for (const m of this.walls.values()) m.removeFromParent(); this.walls.clear(); for (const k in this.sites) { this.sites[k].m?.removeFromParent(); } this.sites = {}; }
  frame(S, dt, ui) {
    const T = this.U.uT.value += dt, c1 = this._c ||= new THREE.Color(), M = this._m ||= new THREE.Matrix4(), Q = this._q ||= new THREE.Quaternion(), Y = V(0, 1, 0);
    this.night = lerp(this.night, S.cyc.night ? 1 : 0, 1 - Math.exp(-dt * 1.4)); const N = this.night, du = S.cyc.warned ? .35 : 0;
    this.hemi.intensity = 1.0 - .62 * N - du * .3; this.moon.intensity = 1.35 - 1.0 * N - du * .4; this.bg.setHex(0x15121f).lerp(c1.setHex(0x050409), N); this.scene.fog.color.copy(this.bg); this.U.uFl.value = 1 + Math.sin(T * 7.3) * .025 + Math.sin(T * 12.7) * .02;
    this.lm.fill(0); this.gags.begin(); this.hf = S.fac;
    // 據點
    for (const s of S.sites) {
      let v = this.sites[s.id] ||= { key: '', f: 0 }; const grand = s.type === 'home' && s.own >= 0 && S.side[s.own].age ? S.side[s.own].age + (s.own ? 's' : 'n') : '', key = s.own < 0 ? 'cold' : s.type + grand + (s.up && s.busy <= 0 ? '+' + s.up : '') + s.own; const g = s.own >= 0 ? fire(S, s.own) : 0;
      if (v.key !== key) { v.m?.removeFromParent(); v.m = new THREE.Mesh(model(s.own < 0 ? 'cold' : s.up && s.busy <= 0 ? s.type + '+' + s.up : s.type + grand, s.own < 0 ? 0 : FI[S.fac[s.own]]), this.mat); v.m.position.set(s.x, 0, s.z); v.m.castShadow = true; this.scene.add(v.m); this.r.shadowMap.needsUpdate = true; v.key = key; v.pop = s.own < 0 ? 1 : 0; }
      if (v.pop < 1) { v.pop = Math.min(1, v.pop + dt * 1.6); const k = 1 - (1 - v.pop) ** 3; v.m.scale.set(1, k * (1 + Math.sin(k * 3.14) * .15), 1); if (v.pop === 1) this.r.shadowMap.needsUpdate = true; }
      const mx = s.own >= 0 ? R.fireMax(S, s) : 1; v.f = lerp(v.f, s.own < 0 ? 0 : cl(s.fire / mx, .08, 1), 1 - Math.exp(-dt * 4)); v.r = lerp(v.r || 0, R.radius(S, s), 1 - Math.exp(-dt * 2.5));
      if (s.own < 0) { if (v.f > .02) this.light(s.x, s.z, 3, c1.setHex(0x553322), v.f); continue; }
      const dim = S.side[s.own].grow > 0 ? .5 : 1, home = s.type === 'home'; c1.setHex(g); this.light(s.x, s.z, Math.max(2, v.r), c1.lerp(this._w ||= new THREE.Color(0xffe8d0), S.fac[s.own] === 'keep' ? .12 : .3), (S.fac[s.own] === 'keep' ? 1 : .72) * (home ? 1 : .85) * (.45 + .55 * v.f) * (dim < 1 ? .7 : 1) * (1 + Math.sin(T * 9 + s.x) * .03)); c1.setHex(g);
      const sz = (home ? 4.4 : 2.3) * (.4 + .6 * v.f) * (dim < 1 ? .62 : 1), ph = (s.x * .37 + s.z * .13) % 1; this.fl.put([s.x, home ? 1.4 : .25, s.z, sz], [c1.r, c1.g, c1.b, Math.abs(ph)]); if (home) this.fl.put([s.x + .5, 1.4, s.z + .2, sz * .66], [c1.r, c1.g, c1.b, .37]);
      if (s.type === 'beacon' && s.busy <= 0) { this.fl.put([s.x, 9, s.z - 2.9, 4.6 * (.5 + .5 * v.f)], [c1.r, c1.g, c1.b, .7]); this.fl.put([s.x + .3, 9, s.z - 2.7, 3], [c1.r, c1.g, c1.b, .2]); this.sp.put([s.x, 11, s.z - 2.9, 22], [c1.r, c1.g, c1.b, .45 + Math.sin(T * 3) * .06]); if (s.linked) this.light(s.x, s.z, 80, c1, .13); for (let k = 0; k < 2; k++) { const r = 6 + (T * 7 + k * 14) % 28; this.dc.put([s.x, .1, s.z, r * 2], [c1.r, c1.g, c1.b, .5 * (1 - r / 34)], [1, 0, r * 2, 0]); } }
      if (s.type === 'shrine' && s.busy <= 0) { this.fl.put([s.x, 3.1, s.z - 2.7, 2.6 * (.5 + .5 * v.f)], [c1.r, c1.g, c1.b, .55]); this.sp.put([s.x, 4, s.z - 2.7, 8], [c1.r, c1.g, c1.b, .4]); }
      if (R.power(S, s.own, 'keep')) this.dc.put([s.x, .1, s.z, 8 + Math.sin(T * 6) * .5], [c1.r, c1.g, c1.b, .8], [1, 0, 8 + Math.sin(T * 6) * .5, 0]);
      if (s.type === 'tower') { const L = R.up(s, 'lens'); this.fl.put([s.x, L ? 8 : 6.2, s.z - 2.7, (L ? 2.6 : 1.5) * (.4 + .6 * v.f)], [c1.r, c1.g, c1.b, .7]); }
      if (s.up && s.busy > 0 && Math.random() < dt * 12) this.dot(s.x + Math.random() * 5 - 2.5, 1, s.z - 2 + Math.random() * 2, (Math.random() - .5) * 2, 2.5, (Math.random() - .5) * 2, .8, .4, 0xd8b080, 7);
      this.sp.put([s.x, home ? 3 : 1.2, s.z, home ? 11 : 6], [c1.r, c1.g, c1.b, .3 * v.f * dim]);
      if (Math.random() < dt * (home ? 9 : 3) * v.f) this.dot(s.x + Math.random() - .5, home ? 3 : 1, s.z + Math.random() - .5, (Math.random() - .5) * .8, 1.6 + Math.random() * 1.6, (Math.random() - .5) * .8, 1.6, .16, g);
      if (S.t - s.hurt < 1 && Math.random() < dt * 14) this.dot(s.x + Math.random() - .5, 1, s.z + Math.random() - .5, 0, 2.5, 0, 1.2, .9, 0x384450);
      if (!s.linked) this.dc.put([s.x, .09, s.z, 7], [1, .2, .1, .4 + .4 * Math.sin(T * 7)], [1, 0, 7, 0]);
    }
    // 城牆：蓋的時候從地上升起來，被拆就越來越矮
    for (const w of S.walls) { const key = w.id + w.site + w.own, s = R.site(S, w.site); let m = this.walls.get(key); if (!m) { m = new THREE.Mesh(model(s.type === 'home' ? 'wallh' : 'wall', FI[S.fac[w.own]]), this.mat); m.position.set(s.x, 0, s.z); m.rotation.y = w.own ? Math.PI : 0; m.castShadow = true; m.h = 0; this.scene.add(m); this.walls.set(key, m); }
      const h = w.busy > 0 ? .15 + .85 * (1 - w.busy / WALL_T) : .45 + .55 * w.hp / w.max; if (Math.abs(h - m.h) > .04) { m.h = h; this.r.shadowMap.needsUpdate = true; } m.scale.y = h;
      if ((w.busy > 0 || S.t - w.hurt < 1) && Math.random() < dt * 16) { const p = w.busy > 0 ? w.pts[Math.random() * 7 | 0] : closest(w, S.squads.find(q => S.t - (q.ram ?? -9) < 1.2 && closest(w, q).d < 6) || mid(w)); this.dot(p.x + Math.random() - .5, 1, p.z + Math.random() - .5, (Math.random() - .5) * 3, 2.5, (Math.random() - .5) * 3, .8, .4, 0xb09a80, 7); } }
    for (const [id, m] of this.walls) if (!S.walls.some(w => w.id + w.site + w.own === id)) { m.removeFromParent(); this.walls.delete(id); this.r.shadowMap.needsUpdate = true; }
    this.town(S); this.warm(S, dt);
    // 據點連線
    for (const e of R.EDGES) { const a = R.site(S, e[0]), b = R.site(S, e[1]), kid = a.par === b.id ? a : b.par === a.id ? b : null, both = a.own >= 0 && a.own === b.own && !!kid, /* 只畫真的在供火的那一條，其他路維持淡淡的 */ doom = both && ui.doom?.has(kid.id), L = R.dist(a, b), an = -Math.atan2(b.z - a.z, b.x - a.x); let col = [.8, .75, .7, .1], w = .5;
      if (both) { const on = a.linked && b.linked && !doom; c1.setHex(on ? fire(S, a.own) : 0xff3018); col = [c1.r, c1.g, c1.b, on ? .95 : doom ? .85 + .15 * Math.sin(T * 8) : .5 + .5 * Math.sin(T * 8)]; w = doom ? 1.4 : on ? .55 : 1; }
      const flip = both && kid === a ? Math.PI : 0; // 光點從供火的那座流過來
      this.dc.put([(a.x + b.x) / 2, .1, (a.z + b.z) / 2, L - 3], col, [2, an + flip, w, L / 2.6]); }
    // 隊伍、點火人、黑影
    const live = new Set(), upd = (e, kind, n) => { live.add(e.id); let v = this.squads.get(e.id), was = null; if (v && v.kind !== kind) { was = v.m; v.m.forEach(c => this.drop(c)); v = null; } if (!v) { v = { m: [], kind, x: e.x, z: e.z }; this.squads.set(e.id, v); }
      const had = v.m.length > 0, vis = e.own === 2 || this.all || R.visible(S, e); v.vis = vis; while (v.m.length < n) { const c = this.char(kind); c.i = v.m.length; c.x = e.x + (Math.random() - .5) * 2; c.z = e.z + (Math.random() - .5) * 2; c.face = e.face || 0; if (was?.[c.i]) { c.x = was[c.i].x; c.z = was[c.i].z; c.face = was[c.i].face; } c.sid = e.id; v.m.push(c); this.gags.joined(c, e, had); } while (v.m.length > n) { const c = v.m.pop(); vis ? this.kill(c) : this.drop(c); } return v; };
    const foe = id => S.squads.find(q => q.id === id) || S.shadows.find(q => q.id === id) || S.workers.find(q => q.id === id);
    const walk = (e, v, n) => { const f = e.foe ? foe(e.foe) : null, mel = f && e.act === 'hit' && e.k !== 'bow' && e.k !== 'snuff', ca = Math.cos(e.face || 0), sa = Math.sin(e.face || 0);
      v.m.forEach((c, i) => { const row = n === 1 ? [0, 0] : [[-1, .75], [1, .75], [-1, -.85], [1, -.85]][i]; let gx = e.x + row[0] * ca + row[1] * sa, gz = e.z - row[0] * sa + row[1] * ca; if (mel) { gx = lerp(gx, f.x, .28); gz = lerp(gz, f.z, .28); } const away = v.gag && this.gags.steer(e, v, c, i, dt, gx, gz); if (away) [gx, gz] = away;
        const dx = gx - c.x, dz = gz - c.z, d = Math.hypot(dx, dz), sp = Math.min(d * 5, 6.5); if (d > 9) { c.x = gx; c.z = gz; } else if (d > .02) { c.x += dx / d * Math.min(d, sp * dt); c.z += dz / d * Math.min(d, sp * dt); }
        const run = sp > 1.1, want = run && !mel ? Math.atan2(dx, dz) : e.face || 0; let da = want - c.face; da = Math.atan2(Math.sin(da), Math.cos(da)); c.face += da * Math.min(1, dt * 9); c.lock -= dt;
        const seen = this.on(c.x, c.z); c.root.visible = v.vis; if (seen && v.vis ? !c.root.parent : c.root.parent) seen && v.vis ? this.scene.add(c.root) : c.root.removeFromParent(); if (!v.vis) return; const K = c.K;
        if (c.lock <= 0) { if (e.act === 'hit' || e.act === 'work') { this.play(c, K.hit[Math.random() * K.hit.length | 0], true, .95 + Math.random() * .25); } else if (e.act === 'cast') this.play(c, K.cast, true, 1); else this.play(c, run ? 'Running_A' : 'Idle'); } else if (run && !mel && e.act === 'run') c.lock = Math.min(c.lock, .1);
        c.root.position.set(c.x, 0, c.z); c.root.rotation.y = c.face; if (seen) { this.gags.undo(c); c.mx.update(dt); if (v.gag) this.gags.pose(e, v, c, i, dt); }
        this.dc.put([c.x, .07, c.z, 1.5], [0, 0, 0, .42], [0, 0, 1.5, 0]); }); };
    for (const q of S.squads) { const n = R.members(q), v = upd(q, this.kind(R.look(S, q), q.fac), n); if (v.gag = q.fac !== 'keep') this.gags.squad(S, q, v, dt, ui.sel.has(q.id)); walk(q, v, n); if (!v.vis) continue; const sel = ui.sel.has(q.id); c1.setHex(RING[S.fac[q.own]]);
      if (R.isHero(q)) this.aura(S, q, v.m[0], T, dt, c1); c1.setHex(RING[S.fac[q.own]]); this.dc.put([q.x, .08, q.z, 4.4], [c1.r, c1.g, c1.b, sel ? .28 : .1], [3, 0, 4.4, 0]); this.dc.put([q.x, .09, q.z, sel ? 4.6 + Math.sin(T * 5) * .2 : 4.4], sel ? [1, .97, .85, 1] : [c1.r, c1.g, c1.b, .75], [1, 0, sel ? 4.6 + Math.sin(T * 5) * .2 : 4.4, 0]);
      const lug = R.power(S, q.own, 'orc'); this.light(q.x, q.z, lug ? 8 : 5.5, c1.setHex(RING[S.fac[q.own]]), lug ? .8 : q.own ? .14 : .36); if (lug) for (const c of v.m) this.fl.put([c.x, 2.3, c.z, 1.2], [c1.r, c1.g, c1.b, .3]); // 扛火：每個人頭上一把火
      if (q.act === 'cast' && Math.random() < dt * 26) { const s = R.site(S, q.to.site || 'o'), a = v.m[Math.random() * v.m.length | 0]; if (a) { const k = 1.7; this.dot(a.x, 1.7, a.z, (s.x - a.x) * k, 1.6, (s.z - a.z) * k, .62, .6, 0x4aa8e8, 4); } }
      if (sel || ui.last?.has(q.id)) { const t = q.to.site ? R.site(S, q.to.site) : q.to.relic ? S.relics.find(r => r.id === q.to.relic) : q.to.cap ? S.caps.find(c => c.id === q.to.cap) || q : q.to.wall ? closest(S.walls.find(w => w.id === q.to.wall) || { pts: [q, q] }, q) : q.to; let a = q; for (const b of q.nav ? [...q.nav.L.slice(0, -1), t] : [t]) { const L = R.dist(a, b); if (L > (b === t && a === q ? 5 : 1)) this.dc.put([(a.x + b.x) / 2, .12, (a.z + b.z) / 2, L - (b === t ? 2 : 0)], [1, .95, .8, .55], [2, -Math.atan2(b.z - a.z, b.x - a.x), .5, L / 2]); a = b; } } }
    let tn = 0; for (const w of S.workers) { const v = upd(w, 'work' + S.fac[w.own], 1); walk({ ...w, foe: 0 }, v, 1); if (!v.vis) continue; const c = v.m[0]; c1.setHex(fire(S, w.own)); this.torch.setMatrixAt(tn++, M.makeTranslation(c.x + .45, .9, c.z + .2)); this.fl.put([c.x + .45, 1.95, c.z + .2, .75], [c1.r, c1.g, c1.b, .3]); this.light(c.x, c.z, 5, c1, .5); if (w.prog) { this.fl.put([R.site(S, w.to).x, .2, R.site(S, w.to).z, 1.7 * w.prog / R.BUILD_T], [c1.r, c1.g, c1.b, .5]); } }
    this.torch.count = tn; this.torch.instanceMatrix.needsUpdate = true;
    let wn = 0; for (const c of S.caps) { const v = upd({ ...c, own: 2 }, c.k + c.fac, 1); walk({ ...c, foe: 0, act: 'idle', face: .3 }, v, 1); v.m[0].root.rotation.x = .3; v.m[0].root.position.y = -.25; this.white.setMatrixAt(wn++, M.makeTranslation(c.x + .9, 0, c.z - .2)); this.dc.put([c.x, .09, c.z, 3.4], [1, .96, .84, .6 + .3 * Math.sin(T * 4)], [1, 0, 3.4, 0]); this.light(c.x, c.z, 4, c1.setHex(0xfff0d8), .35); }
    this.white.count = wn; this.white.instanceMatrix.needsUpdate = true;
    for (const m of S.shadows) { const v = upd(m, 'dark2', 1); walk({ ...m, foe: 0 }, v, 1); if (Math.random() < dt * 9) this.dot(m.x + Math.random() - .5, .6 + Math.random() * 1.5, m.z + Math.random() - .5, 0, .9, 0, 1, .9, 0x3a1c66); this.sp.put([m.x, 1.6, m.z + .3, 3.2], [.35, .12, .6, .5]); }
    for (const [id, v] of this.squads) if (!live.has(id)) { v.m.forEach(c => v.vis ? this.kill(c) : this.drop(c)); this.squads.delete(id); }
    this.dead = this.dead.filter(c => { c.gone += dt; c.mx.update(dt); c.root.position.set(c.x, -Math.max(0, c.gone - 1.6) * .8, c.z); if (c.gone > 3.4) { this.drop(c); return false; } return true; });
    // 飛箭與火球
    for (const s of S.shots) { const t = foe(s.id); if (!t) continue; const v = s.from && this.squads.get(s.from), n = v ? v.m.length : 1; if (v && !v.vis) continue; for (let i = 0; i < n; i++) { const a = v ? v.m[i] : s; this.shotL.push({ x: a.x, y: s.y, z: a.z, tx: t.x + (Math.random() - .5) * 1.2, tz: t.z + (Math.random() - .5) * 1.2, t: -i * .07, d: s.from ? .3 : .45, own: s.own, ball: !s.from, hot: s.hot, hit: s.id }); } } S.shots.length = 0;
    let an = 0; this.shotL = this.shotL.filter(s => { s.t += dt; if (s.t < 0) return true; const k = s.t / s.d; if (k >= 1) { if (s.ball) this.gags.scorch(s.hit); this.burst(s.tx, 1, s.tz, s.ball ? 7 : 2, s.ball ? fire(S, s.own) : 0xffd090, 2.5, .22); return false; } const y = lerp(s.y, 1, k) + Math.sin(k * 3.14) * (s.ball ? 1.6 : .5), x = lerp(s.x, s.tx, k), z = lerp(s.z, s.tz, k); if (s.ball) { c1.setHex(fire(S, s.own)); this.sp.put([x, y, z, 1.5], [c1.r, c1.g, c1.b, 1.4]); } else if (s.hot) this.sp.put([x, y, z, .8], [1, .5, .12, 1.3]); if (!s.ball && an < 40) this.arrow.setMatrixAt(an++, M.compose(V(x, y, z), Q.setFromAxisAngle(Y, Math.atan2(s.tx - s.x, s.tz - s.z)), V(1, 1, 1))); return true; });
    this.arrow.count = an; this.arrow.instanceMatrix.needsUpdate = true;
    let pn = 0; for (const p of S.piles) { if (pn < 24) this.pile.setMatrixAt(pn++, M.makeTranslation(p.x, 0, p.z)); this.sp.put([p.x, .5, p.z, 2.2 + Math.sin(T * 3 + p.x) * .3], [1, .42, .12, .55]); if (Math.random() < dt * 2) this.dot(p.x, .3, p.z, 0, 1.2, 0, 1.2, .14, 0xff8a3a); } this.pile.count = pn; this.pile.instanceMatrix.needsUpdate = true;
    S.relics.forEach((r, i) => { const m = this.rel[i]; let x = r.x, y = 0, z = r.z; if (r.home >= 0) { const h = R.site(S, R.homeId(r.home)); x = h.x + (i ? 4.9 : -4.9); z = h.z; } else if (r.by) y = 2.6; m.position.set(x, y + .12 + Math.sin(T * 2 + i) * .1, z); m.rotation.y = T * .6; this.sp.put([x, y + 1.4, z, 4], [1, .72, .32, .6]); this.light(x, z, 6, c1.setHex(0xffc060), .5); });
    this.waves = this.waves.filter(w => { w.t += dt; const k = w.t / w.life; if (k >= 1) return false; const r = w.r * 2 * (1 - (1 - k) ** 2); this.dc.put([w.x, .14, w.z, r], [w.c.r, w.c.g, w.c.b, 1 - k], [1, 0, r, 0]); return true; });
    for (const m of ui.marks) { const k = m.t / .6; this.dc.put([m.x, .13, m.z, 2 + k * 4], [1, .95, .8, 1 - k], [1, 0, 2 + k * 4, 0]); }
    for (const id of ui.glow) { const s = R.site(S, id), k = 5 + Math.sin(T * 4) * .4; this.dc.put([s.x, .1, s.z, k], [1, .8, .42, .85], [1, 0, k, 0]); }
    this.parts = this.parts.filter(p => { p.t -= dt; if (p.t <= 0) return false; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(.05, p.y + p.vy * dt); p.z += p.vz * dt; const k = p.t / p.life; this.sp.put([p.x, p.y, p.z, p.size * (.4 + .6 * k)], [p.c.r, p.c.g, p.c.b, Math.min(1, k * 1.8)]); return true; });
    this.gags.end(dt); this.fl.end(); this.sp.end(); this.dc.end();
    for (let i = 0; i < this.lm.length; i++) this.lb[i] = Math.min(255, this.lm[i] * 200); this.lt.needsUpdate = true;
    this.camera(dt); this.r.render(this.scene, this.cam);
  }
  // 建築第一次出現時才拼會頓一下，所以標題和開場時就先一座一座拼好
  warm(S, dt) {
    const k = S.fac.join(); if (k !== this.warmed) { this.warmed = k; this.todo = S.fac.flatMap((f, own) => ['home', 'lumber', 'forge', 'barracks', 'tower', R.FACTION[f].post, 'wall', 'wallh', 'home1' + 'ns'[own], 'home2' + 'ns'[own], 'shrine', 'beacon', 'lumber+saw', 'lumber+cellar', 'forge+bellows', 'forge+armory', 'barracks+drill', 'barracks+veteran', 'tower+ballista', 'tower+lens'].map((m, i) => [i, m, FI[f]]).concat([...EVOS].map(k => [99, k, f]))).sort((a, b) => a[0] - b[0]); this.wt = 0; }
    if (this.todo.length && (this.wt += dt) > .15) { this.wt = 0; const [, m, f] = this.todo.shift(); EVOS.has(m) ? this.kind(m, f) : model(m, f); }
  }
  // 有人住的地方：每座據點背面蓋小屋，接著火的路鋪石板。位置每張圖只算一次，據點換手時只重新挑要畫哪些
  plots() {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0), at = (x, z, ry, s = 1) => M.compose(V(x, 0, z), Q.setFromAxisAngle(Y, ry), V(s, 1, s)).toArray(), huts = {}, ways = [];
    for (const s of R.SITES) { huts[s.id] = [1, -1].map(f => { const L = []; for (let i = 0; i < 7 && L.length < 3; i++) { const a = f * (1.571 + [0, .7, -.7, 1.15, -1.15, .35, -.35][i] + Math.sin(s.x * 3 + s.z) * .2), r = 5.5 + i % 2 * .8, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (Math.abs(x) > R.W || Math.abs(z) > R.H || this.road(x, z) < 1.9 || this.off(x, z) < 1.3 || this.near(x, z) < 4.8 || L.some(p => Math.hypot(p.x - x, p.z - z) < 2.3)) continue; L.push({ x, z, m: at(x, z, Math.sin(a * 3) * .6) }); } return L.map(p => p.m); }); }
    for (const [i, j] of R.EDGES) { const a = R.SITES.find(s => s.id === i), b = R.SITES.find(s => s.id === j), L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, ry = -Math.atan2(dz, dx), W = []; for (let d = 2; d < L - 2; d += .98) for (const o of [-.72, 0, .72]) { const k = Math.sin(d * 37 + o * 91 + a.x), t = d + (o ? .45 : 0), x = a.x + dx * t - dz * o, z = a.z + dz * t + dx * o; if (this.off(x, z) > .6) W.push(...at(x, z, ry + k * .12, .97 + k * .08)); } ways.push({ i, j, m: new Float32Array(W) }); }
    return { huts, ways };
  }
  town(S) {
    const sig = S.sites.map(s => s.own + (s.par || '-')).join(); if (sig === this.sig) return; this.sig = sig; const P = this.plot ||= this.plots(), hut = this.hut ||= [0, 1, 2].map(i => { const m = this.pool(prop('hut', i), 90); m.castShadow = true; return m; }), slab = this.slab ||= this.pool(prop('slab'), 2400), n = [0, 0, 0]; let k = 0;
    for (const s of S.sites) if (s.own >= 0 && s.type !== 'home') { const f = FI[S.fac[s.own]]; for (const m of P.huts[s.id][s.own]) if (n[f] < 90) hut[f].instanceMatrix.array.set(m, n[f]++ * 16); }
    hut.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; });
    for (const w of P.ways) { const a = R.site(S, w.i), b = R.site(S, w.j); if (a.own < 0 || a.own !== b.own || a.par !== b.id && b.par !== a.id || k + w.m.length > 2400 * 16) continue; slab.instanceMatrix.array.set(w.m, k); k += w.m.length; }
    slab.count = k / 16; slab.instanceMatrix.needsUpdate = true; this.r.shadowMap.needsUpdate = true;
  }
  // 英雄身上的效果，讓人一眼看出他在做什麼：守護的光圈、吸過來的火、滿身火星
  aura(S, q, c, T, dt, c1) {
    if (q.k === 'hkeep') { const r = R.WARD_R * 2; this.light(q.x, q.z, 10, c1.setHex(0xffc060), .75); this.dc.put([q.x, .1, q.z, r], [1, .8, .4, .6 + .2 * Math.sin(T * 2.5)], [1, 0, r, 0]); this.dc.put([q.x, .07, q.z, r], [1, .75, .35, .09], [3, 0, r, 0]); this.sp.put([c.x + .3, 4, c.z + .3, 5], [1, .72, .3, .7]);
      for (const s of S.sites) if (s.own === q.own && s.fire > 0 && R.dist(s, q) < R.WARD_R) { for (let i = 0; i < 3; i++) { const a = T * 1.6 + i * 2.094; this.sp.put([s.x + Math.cos(a) * 3.4, 1.4, s.z + Math.sin(a) * 3.4, 1.8], [1, .85, .45, 1]); } this.dc.put([s.x, .11, s.z, 7.4], [1, .9, .6, .9], [1, 0, 7.4, 0]); } }
    if (q.k === 'hbone') { this.sp.put([c.x, 4, c.z, 4.5], [.3, .95, .5, .5]); if (Math.random() < dt * 14) this.dot(c.x + (Math.random() - .5) * 2.4, .3, c.z + (Math.random() - .5) * 2.4, 0, 1.4, 0, 1.3, 1.1, 0x1c5a38);
      if (q.drain) { const s = R.site(S, q.drain), col = fire(S, s.own); for (let i = 0; i < 9; i++) { const k = (T * .9 + i / 9) % 1; c1.setHex(col).lerp(this._gr ||= new THREE.Color(0x54e07a), k); this.sp.put([lerp(s.x, c.x, k), 1 + k * 2.4 + Math.sin(k * 3.14) * 2.2, lerp(s.z, c.z, k), 1.7], [c1.r, c1.g, c1.b, 1.3]); } } }
    if (q.k === 'horc') { this.light(q.x, q.z, 7, c1.setHex(0xff5aa6), .55); if (Math.random() < dt * 12) this.dot(c.x + (Math.random() - .5) * 2, 1, c.z + (Math.random() - .5) * 2, 0, 2.6, 0, .9, .22, 0xff7ab8); }
  }
  // ---------- 鏡頭 ----------
  camera(dt = 0) { const A = this.at, wide = this.cam.aspect > 1, z = this.zoom, fk = Math.max(1, z / 1.4); this.scene.fog.near = 60 * fk; this.scene.fog.far = 130 * fk; A.x = cl(A.x, -R.W * .72, R.W * .72); A.z = cl(A.z, -R.H + 6, R.H + 1); const D = (wide ? 44 : 53) * z; this.shake = Math.max(0, this.shake - dt); const sh = this.shake * .5; this.cam.position.set(A.x + (Math.random() - .5) * sh, D * .8, A.z + D * .6); this.cam.lookAt(A.x, 0, A.z); this.cam.updateMatrixWorld(); }
  resize(w, h) { this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.5, 2][this.q])); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 40 : 38; this.cam.updateProjectionMatrix(); }
  proj(x, y, z) { const v = this._p ||= V(); v.set(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h, ok: v.z < 1 }; }
  box(s) { // 據點的房子在畫面上的範圍
    const m = this.sites[s.id]?.m; if (!m) return null; const g = s.type === 'home' ? model('home', FI[this.hf?.[s.own]] || 0) : m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const { min: a, max: b } = g.boundingBox, r = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 };
    for (const x of [a.x, b.x]) for (const y of [0, b.y]) for (const z of [a.z, b.z]) { const p = this.proj(s.x + x, y, s.z + z); r.l = Math.min(r.l, p.x); r.r = Math.max(r.r, p.x); r.t = Math.min(r.t, p.y); r.b = Math.max(r.b, p.y); } return r;
  }
  on(x, z) { const p = this.proj(x, 1, z); return p.x > -60 && p.x < this.w + 60 && p.y > -60 && p.y < this.h + 80; }
  pick(sx, sy) { const v = V(sx / this.w * 2 - 1, 1 - sy / this.h * 2, .5).unproject(this.cam).sub(this.cam.position), k = -this.cam.position.y / v.y; return { x: this.cam.position.x + v.x * k, z: this.cam.position.z + v.z * k }; }
}
