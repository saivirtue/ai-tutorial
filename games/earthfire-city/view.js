// 地火城的畫面：房間是 Blender 烤好光影的模型，人在遊戲裡擺動作
import * as T from './vendor/three.bundle.js';
import { ROOMS, FOLK, COLD } from './data.js';
import { GUESTS, GUESTIDS } from './guests.js';
import { CLOTH, PICKAT, PICK } from './play-data.js';
import { FH, CX, CW, FLOORS, GATE, cellX, cellY } from './sim.js';
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const HR = { xiaoman: .3, laoshi: .29, aqie: .3, momo: .27, lingling: .29, goat: .28, cold: .27, hatter: .27, mailer: .28, sleepy: .36, granny: .28, clocky: .27, snowy: .29 };
export const ZOOM = 4.6; // 最近可以看到一個人的臉。再近鏡頭就會穿過城，變成一片黑
export const HEAD = { xiaoman: 1.3, laoshi: 1.6, aqie: 1.6, momo: 1.72, lingling: 1.35, goat: 1.5, cold: 1.1, hatter: 2.1, mailer: 1.3, sleepy: 1.75, granny: 1.35, clocky: 1.4, snowy: 1.5 };

const FIRE_FS = `varying vec2 v;uniform float t,k;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vec2(v.x*2.-1.,v.y);float s=n(vec2(p.x*2.6,p.y*2.4-t*1.9))*.6+n(vec2(p.x*5.5+3.,p.y*5.-t*3.2))*.4;
p.x+=(s-.5)*p.y*.9;float w=(1.-p.y)*.78*(1.-exp(-p.y*14.-.9));float d=w-abs(p.x)-s*p.y*.55;float a=smoothstep(.0,.2,d);
vec3 c=mix(vec3(.95,.22,.05),vec3(1.,.62,.14),smoothstep(.05,.3,d));c=mix(c,vec3(1.,.93,.6),smoothstep(.28,.6,d));gl_FragColor=vec4(c*k,a);}`;

function glowTex(inner = 'rgba(255,220,160,1)', outer = 'rgba(255,150,60,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(.25, inner.replace(',1)', ',.45)')); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

// 可以摘的東西後面有一個奶油色的圓，從牆上的畫裡跳出來
function bubbleTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,170,70,.55)'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(64, 64, 53, 0, 7); g.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
// 小東西：幾個基本形狀拼成一個模型，顏色寫在頂點上
const B = (x, y, z) => new T.BoxGeometry(x, y, z), S = (r, a = 14, b = 10) => new T.SphereGeometry(r, a, b), Y = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n), K = (r, h, n = 9) => new T.ConeGeometry(r, h, n);
function fuse(list) { // [形狀, 顏色, 位置, 縮放, 旋轉]
  const P = [], N = [], C = [], c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  for (const [g, col, at = [0, 0, 0], sc = [1, 1, 1], ro = [0, 0, 0]] of list) { m.compose(new T.Vector3(...at), q.setFromEuler(e.set(...ro)), new T.Vector3(...sc)); const f = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m), n = f.attributes.position.count; P.push(...f.attributes.position.array); N.push(...f.attributes.normal.array); c.set(col); for (let i = 0; i < n; i++) C.push(c.r, c.g, c.b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g;
}
const THINGS = {
  flour: () => fuse([[S(.17), '#f3e6cc', [0, .14, 0], [1, .95, .8]], [Y(.06, .1, .1), '#f3e6cc', [0, .32, 0]], [new T.TorusGeometry(.07, .022, 6, 14), '#b5683f', [0, .28, 0], [1, 1, 1], [PI / 2, 0, 0]]]),
  mush: () => fuse([[Y(.055, .07, .2), '#fff1dc', [0, .1, 0]], [new T.SphereGeometry(.17, 16, 8, 0, PI * 2, 0, PI / 2), '#d9503f', [0, .17, 0], [1, .85, 1]], [S(.035, 8, 6), '#fff6e6', [.06, .29, .09]], [S(.03, 8, 6), '#fff6e6', [-.08, .26, .1]], [S(.028, 8, 6), '#fff6e6', [-.01, .23, .155]]]),
  egg: () => fuse([[S(.13, 16, 12), '#fbead0', [0, .15, 0], [1, 1.25, 1]]]),
  jam: () => fuse([[Y(.12, .11, .2, 14), '#d8386f', [0, .11, 0]], [Y(.13, .13, .05, 14), '#ffe3a0', [0, .235, 0]], [B(.13, .09, .01), '#fff6e4', [0, .11, .118]]]),
  flower: () => fuse([[Y(.014, .014, .22, 6), '#5a9f56', [0, .09, 0]], ...[0, 1, 2, 3, 4].map(i => [S(.075, 10, 8), '#f7b52c', [Math.cos(i * 1.257) * .1, .25 + Math.sin(i * 1.257) * .1, 0], [1, 1, .45]]), [S(.06, 10, 8), '#c8552e', [0, .25, .03], [1, 1, .6]]]),
  fish: () => fuse([[S(.14, 16, 10), '#ff8f3a', [0, .14, 0], [1.35, .85, .55]], [K(.11, .14, 4), '#ffc56b', [-.24, .14, 0], [1, 1, .35], [0, 0, -PI / 2]], [S(.022, 8, 6), '#2a1a20', [.11, .17, .065]], [K(.05, .1, 4), '#ffc56b', [0, .27, 0], [1, 1, .4]]]),
  mouse: () => fuse([[S(.17, 14, 10), '#b9aeb8', [0, .15, 0], [1.3, .85, .85]], [S(.07, 10, 8), '#e8a0a8', [.12, .28, .07], [1, 1, .4]], [S(.07, 10, 8), '#e8a0a8', [.12, .28, -.07], [1, 1, .4]], [S(.03, 8, 6), '#2a1a20', [.23, .16, 0]], [new T.TorusGeometry(.07, .02, 6, 12), '#e0b03c', [-.08, .38, 0]], [Y(.015, .015, .1, 6), '#e0b03c', [-.08, .3, 0]]]),
};
class Actor {
  constructor(view, kind, opt = {}) {
    this.v = view; this.kind = kind; this.g = new T.Group(); this.in = new T.Group(); this.g.add(this.in); this.p = {}; this.t = Math.random() * 9; this.pose = 'idle'; this.face = 'smile'; this.blink = rnd(1, 4); this.tint = new T.Color(1, 1, 1); this.dark = opt.dark ? 1 : 0; this.darkTo = this.dark;
    this.m = new T.MeshLambertMaterial({ vertexColors: true, transparent: !!opt.dark || !!opt.ghost, opacity: opt.ghost ? .62 : 1 });
    this.em = opt.dark ? new T.MeshBasicMaterial({ color: '#bfe0ff' }) : null;
    for (const [k, src] of Object.entries(view.parts[kind])) {
      let geo = src.geometry; if (opt.color && /arm|body|head/.test(k)) geo = recolor(geo, opt.color);
      const o = new T.Mesh(geo, k === 'eyes' && this.em ? this.em : this.m); o.position.copy(src.position); this.in.add(o); this.p[k] = o; o.userData.y = o.position.y;
      if (/happy|smile|ooh|flat|eyes/.test(k)) { const h = view.parts[kind].head; o.position.sub(h.position); this.p.head.add(o); }
    }
    const s = new T.Mesh(view.shadowGeo, view.shadowMat); s.position.y = .035; this.g.add(s); this.sh = s; this.ry = 0; view.scene.add(this.g); this.cur = {};
  }
  hold(item) {
    if (this.item) this.item.parent.remove(this.item); this.item = null; if (!item) return; const src = this.v.items[item]; if (!src) return; const o = new T.Mesh(src.geometry, this.m); this.item = o; const r = HR[this.kind];
    if (item === 'hat') { o.position.set(0, r * .8 + (this.kind === 'laoshi' ? .22 : this.kind === 'xiaoman' ? .2 : .11), this.kind === 'goat' ? 0 : -.02); o.scale.setScalar(r / .3 * (this.kind === 'laoshi' ? 1.0 : 1)); this.p.head.add(o); }
    else { const b = this.p.armR.geometry; b.boundingBox || b.computeBoundingBox(); o.position.set((b.boundingBox.min.x + b.boundingBox.max.x) / 2 + .02, b.boundingBox.min.y + .07, .02); o.scale.setScalar(1.25); this.p.armR.add(o); }
  }
  // 裁縫店：把衣服染成別的顏色
  dye(hex, off) {
    if (off) { for (const k of ['body', 'armL', 'armR', 'head']) if (this.p[k]) this.p[k].geometry = this.v.parts[this.kind][k].geometry; return; }
    for (const k of ['body', 'armL', 'armR', 'head']) { const src = this.v.parts[this.kind][k].geometry; if (this.p[k]) this.p[k].geometry = this.kind === 'cold' ? recolor(src, hex) : redye(src, CLOTH[this.kind] || GUESTS[this.kind]?.cloth || [], hex); }
  }
  update(dt, talk) {
    this.t += dt; const t = this.t, P = this.p, k = this.pose; let aL = .06, aR = .06, zL = -.08, zR = .08, lL = 0, lR = 0, by = 0, tilt = 0, hx = 0, hy = Math.sin(t * .7) * .12, hz = 0, lie = 0, bob = Math.sin(t * 2.2) * .012, spin = 0, face = 'smile', eyes = 1;
    const w = Math.sin(t * 9), S = Math.sin;
    switch (k) {
      case 'walk': aL = w * .6; aR = -w * .6; lL = -w * .65; lR = w * .65; bob = Math.abs(Math.cos(t * 9)) * .05; hy = 0; hz = w * .04; break;
      case 'climb': aL = -2.6 + w * .4; aR = -2.6 - w * .4; lL = -.5 + w * .45; lR = -.5 - w * .45; hy = 0; hx = -.2; break;
      case 'warm': aL = aR = -1.15 + S(t * 3) * .05; zL = .12; zR = -.12; tilt = .06; eyes = S(t * .6) > .2 ? 2 : 1; break;
      case 'sit': lL = lR = -1.4; aL = aR = -.5; by = -.0; tilt = 0; break;
      case 'sitfloor': case 'readfloor': case 'tea': lL = lR = -1.5; by = -.17; aL = aR = k === 'tea' ? -1.2 : k === 'readfloor' ? -1.1 : -.4; if (k === 'tea') { aR = -1.2 - Math.max(0, S(t * .9)) * .75; hx = -Math.max(0, S(t * .9)) * .15; eyes = S(t * .9) > .3 ? 2 : 1; } if (k === 'readfloor') hx = .28; break;
      case 'read': lL = lR = this.sy ? -1.4 : 0; aL = aR = -1.15; zL = .2; zR = -.2; hx = .25; hy = S(t * 1.3) * .16; face = 'flat'; break;
      case 'cook': aR = -1.0 + S(t * 4) * .15; zR = S(t * 4 + 1.5) * .25; aL = -.5; hx = .15; break;
      case 'hammer': { const q = (t * 1.3) % 1; aR = q < .6 ? lerp(-.6, -2.7, q / .6) : lerp(-2.7, -.6, (q - .6) / .15 > 1 ? 1 : (q - .6) / .15); aL = -.8; tilt = .1; hx = .15; face = 'flat'; if (q > .73 && !this.hit) { this.hit = 1; this.v.sparks(this.g.position.x + S(this.ry) * .6, this.g.position.y + .75, this.g.position.z + .3, 5); this.v.onHit && this.v.onHit(); } if (q < .5) this.hit = 0; break; }
      case 'soak': lL = lR = -1.5; aL = aR = -1.2; zL = -.7; zR = .7; by = -.05; hx = -.12; eyes = 2; bob = S(t * 1.4) * .025; break;
      case 'tend': case 'weave': case 'sew': aL = -1.25 + S(t * 5) * .22; aR = -1.25 - S(t * 5) * .22; hx = .15; if (k === 'sew') lL = lR = -1.4; break;
      case 'reach': aL = aR = -2.2 + S(t * 2.4) * .3; hx = -.15; break;
      case 'crouch': by = -.12; lL = lR = -.9; tilt = .25; aL = aR = -.9 + S(t * 3) * .15; hx = .1; break;
      case 'sleep': lie = 1; eyes = 2; face = S(t * 1.6) > .3 ? 'ooh' : 'flat'; bob = S(t * 1.6) * .02; hy = 0; break;
      case 'yawn': { const y = Math.max(0, S(t * .9)); aL = -2.6 * y; aR = -2.4 * y; eyes = y > .3 ? 2 : 1; face = y > .3 ? 'ooh' : 'flat'; hx = -.2 * y; break; }
      case 'dance': aL = -1.6 + S(t * 6) * 1; aR = -1.6 - S(t * 6) * 1; zL = -.4; zR = .4; lL = S(t * 6) * .4; lR = -lL; bob = Math.abs(S(t * 6)) * .1; spin = S(t * 1.5) * .7; hz = S(t * 6) * .12; eyes = 2; face = 'ooh'; break;
      case 'cheer': aL = -2.7 + S(t * 9) * .3; aR = -2.7 - S(t * 9) * .3; bob = Math.abs(S(t * 7)) * .1; eyes = 2; break;
      case 'eat': aR = -1.5 - Math.max(0, S(t * 4)) * .7; aL = -.5; face = S(t * 8) > 0 ? 'ooh' : 'smile'; eyes = 2; break;
      case 'gaze': hx = -.35; aL = aR = .25; hy = S(t * .5) * .2; break;
      case 'feed': aR = -.9 - S(t * 3) * .4; aL = -.7; hx = .25; break;
      case 'peek': tilt = .16; aL = -.4; aR = -1.2; hy = S(t * 1.8) * .55; face = 'ooh'; break;
      case 'shiver': aL = aR = -.9; zL = .45; zR = -.45; hx = .2; bob = S(t * 40) * .008; face = 'flat'; hy = 0; break;
      case 'bow': tilt = .6; hx = .3; break;
      case 'scared': aL = aR = -2.3; zL = .4; zR = -.4; bob = S(t * 34) * .01; face = 'ooh'; break;
    }
    if (talk) { face = S(t * 14) > -.1 ? 'ooh' : 'smile'; hz += S(t * 5) * .06; if (k === 'idle') aR = -.7 + S(t * 4) * .3; }
    const c = this.cur, q = (n, v, s = 12) => c[n] = c[n] === undefined ? v : damp(c[n], v, s, dt);
    P.armL.rotation.set(q('aL', aL, 16), 0, q('zL', zL)); P.armR.rotation.set(q('aR', aR, 16), 0, q('zR', zR)); P.legL.rotation.x = q('lL', lL, 16); P.legR.rotation.x = q('lR', lR, 16);
    P.head.rotation.set(q('hx', hx, 6), q('hy', hy, 6), q('hz', hz)); this.in.position.y = q('by', by) + bob; this.in.rotation.x = q('tilt', tilt); this.in.rotation.y = q('spin', spin);
    const L = q('lie', lie, 9); if (L > .01) { this.in.rotation.x = -PI / 2 * L * .93; this.in.position.y += .16 * L; this.in.position.z = L * .75; } else this.in.position.z = 0;
    this.blink -= dt; if (this.blink < -.12) this.blink = rnd(1.5, 5); if (this.mood) { eyes = this.mood === 'happy' ? 2 : eyes; if (this.mood === 'ooh') face = 'ooh'; if (this.mood === 'flat') face = 'flat'; }
    P.eyes.visible = eyes === 1; P.happy.visible = eyes === 2; P.eyes.scale.y = this.blink < 0 ? .12 : 1; for (const f of ['smile', 'ooh', 'flat']) P[f].visible = f === face && this.dark < .5;
    let d = this.yaw === undefined ? 0 : this.yaw - this.ry; d = Math.atan2(S(d), Math.cos(d)); this.ry += d * (1 - Math.exp(-9 * dt)); this.g.rotation.y = this.ry;
    this.dark = damp(this.dark, this.darkTo, 1.6, dt); const D = this.dark; this.m.color.setRGB(lerp(this.tint.r, .03, D), lerp(this.tint.g, .07, D), lerp(this.tint.b, .3, D)); if (this.em) { this.em.color.setRGB(lerp(.08, .8, D), lerp(.05, .93, D), lerp(.05, 1, D)); P.happy.visible = P.happy.visible && D < .5; if (D >= .5) P.eyes.visible = true; }
    this.sh.visible = !lie;
  }
  remove() { this.v.scene.remove(this.g); this.m.dispose(); this.em?.dispose(); }
}
function recolor(geo, color) { const g = geo.clone(), a = g.attributes.color, n = a.itemSize, c = new T.Color(color), out = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { let r = a.getX(i), gg = a.getY(i), b = a.getZ(i); if (b > r * 1.05 && b < r * 1.7) { const k = r / .216; r = c.r * k; gg = c.g * k; b = c.b * k; } out.set([r, gg, b], i * 3); } g.setAttribute('color', new T.BufferAttribute(out, 3)); return g; }

function redye(geo, from, hex) {
  const g = geo.clone(), a = g.attributes.color, c = new T.Color(hex), F = from.map(h => new T.Color(h)), out = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) { let v = [a.getX(i), a.getY(i), a.getZ(i)]; const l = Math.hypot(...v) || 1; for (const f of F) { const m = Math.hypot(f.r, f.g, f.b); if ((v[0] * f.r + v[1] * f.g + v[2] * f.b) / l / m > .996) { const k = Math.min(1.15, l / m); v = [c.r * k, c.g * k, c.b * k]; break; } } out.set(v, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(out, 3)); return g;
}

export class View {
  constructor(canvas) {
    this.low = !!new URLSearchParams(location.search).get('low'); this.tier = this.low ? 2 : 0; this.canvas = canvas; this.renderer();
    this.scene = new T.Scene(); this.scene.background = new T.Color('#0b0d1c'); this.cam = new T.PerspectiveCamera(24, 1, 1, 220); this.c = { x: 0, y: 1, z: 1 }; this.to = { x: 0, y: 1, z: 1 }; this.rooms = {}; this.actors = {}; this.patches = {}; this.deco = {}; this.fx = []; this.time = 0; this.fireK = 1; this.dawn = 0;
    const d = new T.DirectionalLight('#ffe9cf', 1.9); d.position.set(-3, 6, 9); this.lights = [new T.HemisphereLight('#fff0dc', '#5a4a66', 2.1), d]; this.scene.add(...this.lights);
    this.shadowGeo = new T.PlaneGeometry(.95, .7).rotateX(-PI / 2); this.shadowMat = new T.MeshBasicMaterial({ map: glowTex('rgba(10,5,20,1)', 'rgba(10,5,20,0)'), transparent: true, opacity: .75, depthWrite: false }); this.glow = glowTex(); this.blue = glowTex('rgba(200,225,255,1)', 'rgba(110,150,255,0)');
  }
  // 畫布：手機記憶體不夠的時候，瀏覽器會把整張畫布收走。收走就換一張新的，畫質降一級，城還在
  renderer() {
    let r; const o = { canvas: this.canvas, powerPreference: this.tier ? 'default' : 'high-performance' };
    try { r = new T.WebGLRenderer({ ...o, antialias: this.tier < 2 }); } catch (e) { if (this.tier > 1) throw e; this.tier = 2; r = new T.WebGLRenderer({ ...o, antialias: false }); }
    r.toneMapping = T.NoToneMapping; this.r = r; this.lost = false; this.w = 0;
    r.domElement.addEventListener('webglcontextlost', () => { if (this.r === r && !this.lost) { this.lost = true; this.onLost?.(); } });
  }
  revive(lighter) {
    const old = this.canvas, c = old.cloneNode(); if (lighter) this.tier = Math.min(2, this.tier + 1); old.replaceWith(c); this.canvas = c;
    try { this.r.dispose(); } catch { } this.renderer(); if (this.tier) for (const p of Object.values(this.src)) p.then(s => this.shrink(s.t)).catch(() => 0);
    this.resize(); this.onCanvas?.(c);
  }
  // 省記憶體：貼圖縮成一半
  shrink(t) { if (t.small || !t.image) return; const m = t.image, c = document.createElement('canvas'); c.width = m.width / 2; c.height = m.height / 2; c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); t.dispose(); t.image = c; t.small = true; t.needsUpdate = true; }
  // 蓋一座新的城：場景全部重來，不用重新整理網頁
  reset() {
    this.scene.traverse(o => { o.geometry?.dispose(); }); this.scene.clear(); for (const l of this.lights) this.scene.add(l); Object.assign(this, { rooms: {}, actors: {}, patches: {}, deco: {}, only: null, fx: [], dawn: 0, dim: undefined, fireMul: 1, touched: false, door: null, doors: null, stones: null, leaf: null }); this.world();
  }
  async load(progress) {
    this.L = new T.GLTFLoader(); const X = this.X = new T.TextureLoader(); this.src = {}; let n = 0; const first = ['hearth', 'shaft', 'ruin'], tick = () => progress(++n / 4);
    const sort = g => { g.scene.traverse(o => { if (!o.isMesh) return; const nm = o.userData.name || o.name, [a, b] = nm.includes('.') ? nm.split('.') : splitName(nm); if (a === 'decor') (this.decor ||= {})[b] = o; else if (a === 'item') this.items[b] = o; else if (a === 'prop') (this.props ||= {})[b] = o; else (this.parts[a] ||= {})[b] = o; }); for (const k in this.parts) { const { body, head, ...o } = this.parts[k]; this.parts[k] = { body, head, ...o }; } }; this.parts = {}; this.items = {}; const chars = this.model('chars').then(g => { sort(g); tick(); });
    await Promise.all([chars, ...first.map(f => this.room(f).then(tick))]);
    // 敲門的人晚一點才會來，先讓遊戲開始
    this.guests = new Promise(r => this.bringGuests = () => this.model('guests').then(g => { sort(g); r(true); }).catch(() => setTimeout(this.bringGuests, 4000)));
    this.decoReady = new Promise(r => this.bringDeco = () => this.model('decor').then(g => { sort(g); r(true); }).catch(() => setTimeout(this.bringDeco, 4000))); this.world(); this.bringDeco(); this.bringGuests(); ['gate', 'door', 'kitchen', 'tea', 'garden', 'bedroom', 'library', 'star', 'bath', 'forge', 'stage', 'tailor', 'cellar', 'coop', 'toys', 'post', 'tree', 'lake', 'greenhouse', 'lookout', 'windmill', 'homewood', 'homebrick', 'homeblue', 'market'].reduce((p, k) => p.then(() => this.room(k)).catch(() => 0), Promise.resolve());
  }
  // 模型包在 .json 裡（見 tools/pack.py）；網路斷一下會自己再試兩次
  async model(k, tries = 3) {
    try { const r = await fetch(`assets/${k}.json`); if (!r.ok) throw Error(`${k} ${r.status}`); const s = atob((await r.json()).glb), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return await this.L.parseAsync(b.buffer, ''); }
    catch (e) { if (tries < 2) throw e; await new Promise(r => setTimeout(r, 700)); return this.model(k, tries - 1); }
  }
  room(k) { return this.src[k] ||= Promise.all([this.model(k), this.X.loadAsync(`assets/${k}.jpg`)]).then(([g, t]) => { if (this.tier) this.shrink(t); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; let geo; g.scene.traverse(o => { if (o.isMesh) geo = o.geometry; }); return { geo, t }; }).catch(e => { delete this.src[k]; throw e; }); }
  // 房間一定要到：網路斷了就一直等，回來就接著搬
  async need(k) { for (let i = 0; ; i++) try { return await this.room(k); } catch { this.onSlow?.(); await new Promise(r => setTimeout(r, Math.min(6000, 1000 + i * 1000))); } }
  async place(key, k, x, y, flip, lit = true) {
    const s = await this.need(k), m = new T.Mesh(s.geo, new T.MeshBasicMaterial({ map: s.t })); m.position.set(x, y, 0); if (flip) m.scale.x = -1; const old = this.rooms[key]; if (old) { this.scene.remove(old.m); old.m.material.dispose(); }
    const o = this.rooms[key] = { m, k, lit, v: old ? old.v : 0, x, y, hw: k === 'hearth' || k === 'gate' ? 5.2 : k === 'lake' ? 4.6 : k === 'shaft' ? .65 : k === 'door' ? 0 : 2.3, h: k === 'tree' ? 2 * FH : FH }; m.material.color.setScalar(o.v); this.scene.add(m);
    if (k !== 'shaft' && k !== 'door' && k !== 'ruin') { const g = o.glow = new T.Sprite(new T.SpriteMaterial({ map: k === 'gate' || k === 'star' ? this.blue : this.glow, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .2 })); g.scale.setScalar(5); g.position.set(0, 1.9, .4); m.add(g); }
    if (k === 'windmill') this.windmill(o); if (PICKAT[k]) { o.items = PICKAT[k].map((p, i) => { const q = this.thing(PICK[k]); q.position.set(...p); q.scale.setScalar(1.15); const h = new T.Sprite(this.halo ||= new T.SpriteMaterial({ map: bubbleTex(), depthWrite: false, transparent: true })); h.position.set(0, .17, -.12); h.scale.setScalar(.62); q.add(h); m.add(q); return q; }); }
    return o;
  }
  world() {
    // 土：每一格一塊，挖開就會掉下來
    const rock = (w, h, x, y, deep, seed, cut) => {
      const nx = Math.max(2, w * 2.2 | 0), ny = Math.max(2, h * 2.2 | 0), g = new T.PlaneGeometry(w, h, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), e = Math.min(1, Math.min(w / 2 - Math.abs(X), h / 2 - Math.abs(Y)) * 3), wx = X + x, wy = Y + y, n = Math.sin(wx * 1.7 + wy * 2.3) * Math.cos(wy * 1.9 - wx * .7) + Math.sin(wx * 4.1 + seed) * .4; if (e > .3) { p.setX(i, X + Math.sin(wy * 9 + wx * 5) * .1); p.setY(i, Y + Math.cos(wx * 8) * .1); } p.setZ(i, (n * .22 + .1) * e); }
      const f = g.toNonIndexed(), q = f.attributes.position, col = new Float32Array(q.count * 3), a = new T.Color('#5e4a4c'), b = new T.Color('#2b3152'), c = new T.Color(); for (let i = 0; i < q.count; i += 3) { const wy = q.getY(i) + y; c.copy(a).lerp(b, clamp(-wy / 21, 0, 1)).multiplyScalar(.8 + ((Math.sin(i * 12.9898 + seed) * 43758.5) % 1 + 1) % 1 * .32); for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (i + j) * 3); }
      f.setAttribute('color', new T.BufferAttribute(col, 3)); f.computeVertexNormals(); const m = new T.Mesh(f, this.rockMat ||= new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.position.set(x, y, 1.42); this.scene.add(m); return m;
    };
    const BOT = -GATE * FH - .2;
    for (let f = 1; f <= FLOORS; f++) { for (const s of [-1, 1]) this.patches[`${f}:${s}`] = rock(4.6, FH, s * CX, -f * FH + 1.4, f, f * 3 + s); this.patches[`shaft${f}`] = rock(1.2, FH, 0, -f * FH + 1.4, f, f * 5); }
    this.patches['6:0'] = rock(10.4, FH, 0, -GATE * FH + 1.4, 6, 3); for (const s of [-1, 1]) {
      for (let f = 1; f <= FLOORS; f++) for (const n of [2, 3]) this.patches[`${f}:${s * n}`] = rock(CW, FH, s * (CX + (n - 1) * CW), -f * FH + 1.4, f, f * 7 + s * n);
      rock(20, 3.3, s * 15.2, 1.45, 0, s * 9); rock(9.2, 6.2, s * 9.8, -19.3, 6, s * 5); rock(10, 22.4, s * 19.4, -11.4, 5, s * 4);
    } rock(50, 22, 0, BOT - 11, 7, 4);
    const back0 = new T.Mesh(new T.PlaneGeometry(70, 46), new T.MeshBasicMaterial({ color: '#1a1622' })); back0.position.set(0, -20.1, -3.6); this.scene.add(back0);
    // 石頭裡的小東西：骨頭、晶石、根
    const gm = [new T.OctahedronGeometry(.16), new T.DodecahedronGeometry(.2)], cm = ['#7fb8d8', '#b08ad8', '#d8a35a'].map(c => new T.MeshBasicMaterial({ color: c })), rm = new T.MeshLambertMaterial({ color: '#6b5d66', flatShading: true });
    for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, m = new T.Mesh(gm[i % 3 ? 1 : 0], i % 3 ? rm : cm[i % 9 / 3 | 0]); m.position.set(s * rnd(5.6, 11), rnd(-20, 2), 1.6); m.scale.set(rnd(.6, 1.5), rnd(.8, 2), .6); m.rotation.z = rnd(0, 3); this.scene.add(m); (this.stones ||= []).push(m); }
    // 地面上：雪、枯樹、月亮、星星
    const sky = this.sky = new T.Mesh(new T.PlaneGeometry(150, 70), new T.ShaderMaterial({ depthWrite: false, uniforms: { d: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float d;void main(){float y=clamp((v.y-.36)*2.6,0.,1.);vec3 a=mix(vec3(.33,.36,.58),vec3(.045,.05,.13),y);vec3 b=mix(vec3(1.,.8,.55),vec3(.42,.6,.86),y);gl_FragColor=vec4(pow(mix(a,b,d),vec3(1.)),1.);}' })); sky.position.set(0, 12, -34); this.scene.add(sky);
    const snow = new T.MeshLambertMaterial({ color: '#dfe8f8' }), hill = (x, y, z, r, sy) => { const m = new T.Mesh(new T.SphereGeometry(r, 28, 10, 0, PI * 2, 0, PI / 2), snow); m.position.set(x, y + .25, z); m.scale.y = sy; this.scene.add(m); };
    const top = new T.Mesh(new T.BoxGeometry(11, .1, 6), snow); top.position.set(0, 3.13, -1.4); this.scene.add(top); for (const s of [-1, 1]) { const b = new T.Mesh(new T.BoxGeometry(17, .5, 6), snow); b.position.set(s * 13.75, 3.3, -1.4); this.scene.add(b); } const back = new T.Mesh(new T.BoxGeometry(70, 2.2, 7), snow); back.position.set(0, 3.0, -6.5); this.scene.add(back); for (const [x, y, z, r, s] of [[-7, 3, -7.5, 5, .4], [6, 3, -9.5, 7, .36], [0, 3, -11.5, 9, .33], [8, 3.4, .5, 2.6, .25], [-9, 3.4, .5, 3, .25]]) hill(x, y, z, r, s);
    const wood = new T.MeshLambertMaterial({ color: '#4a3d48' }), pine = new T.MeshLambertMaterial({ color: '#3c5a66', flatShading: true });
    for (const [x, z, s] of [[-4.2, -2.6, 1.2], [-5.7, -3.4, 1.6], [-2.9, -4, .9], [4.6, -3, 1.5], [6.2, -2.2, 1.1], [3.3, -4.2, 1], [9, -3, 1.7], [-8.6, -2.6, 1.6]]) { const t = new T.Group(), k = new T.Mesh(new T.CylinderGeometry(.09, .13, .6, 7), wood); k.position.y = .3; t.add(k); for (let i = 0; i < 3; i++) { const c = new T.Mesh(new T.ConeGeometry(.75 - i * .19, .85, 9), pine), w = new T.Mesh(new T.ConeGeometry(.5 - i * .14, .5, 9), snow); c.position.y = .85 + i * .5; w.position.y = 1.06 + i * .5; t.add(c, w); } t.position.set(x, 4.15, z); t.scale.setScalar(s); this.scene.add(t); }
    // 雪堆：蓋房子的時候會掃開。前面四棵小樹可以砍
    for (const s of [-1, 1]) { const g = new T.Group(); for (const [x, w, h] of [[-1.3, 1.0, .42], [.9, 1.2, .5], [0, 2.1, .28]]) { const m = new T.Mesh(new T.SphereGeometry(w, 24, 8, 0, PI * 2, 0, PI / 2), snow); m.position.set(x, 0, .1); m.scale.set(1, h / w, .9 / Math.max(1, w * .7)); g.add(m); } g.position.set(s * CX, 3.16, 0); this.scene.add(g); this.patches[`-1:${s}`] = g; }
    const tg = fuse([[Y(.1, .14, .5, 8), '#5b4450', [0, .25, 0]], ...[0, 1, 2].flatMap(i => [[K(.72 - i * .18, .8), '#4f8a78', [0, .75 + i * .46, 0]], [K(.44 - i * .11, .42), '#eef4ff', [0, .97 + i * .46, 0]]])]), lg = fuse([[Y(.15, .15, .9, 10), '#8a5a3a', [0, .15, 0], [1, 1, 1], [0, 0, PI / 2]], [Y(.12, .12, .02, 10), '#e8c08a', [.46, .15, 0], [1, 1, 1], [0, 0, PI / 2]], [Y(.15, .15, .8, 10), '#7a4d32', [.05, .4, -.05], [1, 1, 1], [0, 0, PI / 2]]]);
    this.vmat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.trees = [[-5.7, 3.5, .9, 1.2], [5.7, 3.5, .9, 1.1], [-2.3, 3.45, 1, 1.05], [2.4, 3.5, 1, 1.15]].map(([x, y, z, k]) => { const g = new T.Group(), a = new T.Mesh(tg, this.vmat), b = new T.Mesh(lg, this.vmat); b.visible = false; g.add(a, b); g.position.set(x, y, z); g.scale.setScalar(k); this.scene.add(g); return { g, a, b, hp: 3, sh: 0, fall: 0 }; });
    const rail = [-.24, .24].map(x => [B(.06, 3.3, .06), '#8a5a34', [x, 1.65, 0]]); for (let i = 0; i < 10; i++) rail.push([B(.5, .05, .05), '#a87046', [0, .25 + i * .33, 0]]); this.ladder = new T.Mesh(fuse(rail), this.vmat); this.ladder.position.set(0, 0, -.95); this.ladder.visible = false; this.scene.add(this.ladder);
    const hat = []; for (const s of [-1, 1]) hat.push([B(1.15, .1, 3.2), '#7a4634', [s * .42, .3, 0], [1, 1, 1], [0, 0, -s * .62]], [B(1.1, .12, 3.24), '#eef4ff', [s * .42, .4, 0], [1, 1, 1], [0, 0, -s * .62]]); this.hat = new T.Mesh(fuse(hat), this.vmat); this.hat.position.set(0, 2 * FH - .1, 0); this.hat.visible = false; this.scene.add(this.hat);
    const pl = []; for (let i = 0; i < 6; i++) pl.push([B(.1, 2.15, .34), i % 2 ? '#7a5238' : '#8a6044', [0, 1.07, -.72 + i * .36]]); for (const y of [.5, 1.6]) pl.push([B(.14, .14, 2.1), '#5e3f2c', [0, y, .2]]); this.plugGeo = fuse(pl); this.plugs = {};
    const ch = this.chimney = new T.Group(), stack = new T.Mesh(new T.CylinderGeometry(.3, .36, 1, 10), new T.MeshLambertMaterial({ color: '#8a6a62', flatShading: true })), cap = new T.Mesh(new T.CylinderGeometry(.4, .4, .14, 10), snow); cap.position.y = .52; ch.add(stack, cap); ch.position.set(0, 4.0, 1.0); this.scene.add(ch); this.top = 0;
    this.mouse = this.thing('mouse'); this.mouse.visible = false; this.scene.add(this.mouse); this.sky3 = new T.Group(); this.scene.add(this.sky3);
    this.water = new T.Mesh(new T.CircleGeometry(.9, 32).rotateX(-PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); this.water.visible = false; this.scene.add(this.water);
    const moon = new T.Mesh(new T.CircleGeometry(1.1, 32), new T.MeshBasicMaterial({ color: '#fff4d8' })); moon.position.set(3.4, 11.4, -20); this.scene.add(moon); const mg = new T.Sprite(new T.SpriteMaterial({ map: this.blue, blending: T.AdditiveBlending, opacity: .5, depthWrite: false })); mg.position.set(3.4, 11.4, -20.1); mg.scale.setScalar(9); this.scene.add(mg); this.moon = [moon, mg];
    const pts = (n, f, size, color, op) => { const g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(f(), i * 3); g.setAttribute('position', new T.BufferAttribute(a, 3)); const m = new T.Points(g, new T.PointsMaterial({ map: this.dot ||= glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), size, color, transparent: true, opacity: op, depthWrite: false })); m.frustumCulled = false; this.scene.add(m); return m; };
    this.stars = pts(140, () => [rnd(-22, 22), rnd(6, 24), -30], .32, '#ffffff', .9); this.snow = pts(this.low ? 60 : 220, () => [rnd(-11, 11), rnd(3.6, 15), rnd(-6, 2)], .16, '#ffffff', .85);
    this.embers = pts(26, () => [rnd(-.4, .4), rnd(.3, 2.6), rnd(.1, .6)], .1, '#ffb347', 1); this.embers.material.blending = T.AdditiveBlending; this.smoke = pts(14, () => [0, rnd(4.4, 8), .9], 1.1, '#aab4d0', .13);
    this.fire = new T.Mesh(new T.PlaneGeometry(1.7, 2.1), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: FIRE_FS })); this.fire.position.set(0, 1.2, .4); this.scene.add(this.fire);
    this.fglow = new T.Sprite(new T.SpriteMaterial({ map: this.glow, blending: T.AdditiveBlending, depthWrite: false, opacity: .5 })); this.fglow.position.set(0, .95, .6); this.scene.add(this.fglow);
    this.sparkPool = Array.from({ length: 40 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: this.glow, blending: T.AdditiveBlending, depthWrite: false })); s.visible = false; this.scene.add(s); return s; });
    this.chunk = Array.from({ length: 26 }, () => { const m = new T.Mesh(gm[1], rm); m.visible = false; this.scene.add(m); return m; });
  }
  // 城的狀態 → 畫面
  async sync(sim) {
    await this.place('0:0', 'hearth', 0, 0, false); let deep = 0; const w = [];
    for (const [k, c] of Object.entries(sim.cells)) if (c.s || c.f === GATE) { if (c.state === 'built' || c.state === 'ruin') { deep = Math.max(deep, c.f); w.push(this.open(k, c, true)); if (c.up) w.push(this.shaft(-1, true)); } }
    for (let f = 1; f <= Math.min(FLOORS, deep); f++) w.push(this.shaft(f, true)); await Promise.all(w); for (const o of Object.values(this.rooms)) o.v = 1; this.plug(sim); this.constellations(sim.stars); if (sim.hut) { await this.shaft(-1, true); this.porch(); } for (const [k, c] of Object.entries(sim.cells)) { if (c.guest) this.prop(k, c.guest); if (c.deco?.length) this.decoReady.then(() => { for (const d of c.deco) if (this.rooms[k] && !this.deco[k]?.some(o => o.d === d)) this.addDeco(k, d); }); } for (const [id, h] of Object.entries(sim.cloth)) this.actors[id]?.dye(h);
  }
  async shaft(f, now) { if (this.rooms['shaft' + f]) return; if (f < 0) { this.ladder.visible = this.hat.visible = true; this.top = 1; this.chimney.position.y = 4 + FH + .4; } await this.place('shaft' + f, 'shaft', 0, -f * FH, false); this.crumble('shaft' + f, now); }
  // 地面上的門：平常開著，有人敲門的時候是關的
  porch() {
    if (this.door) return; const snow = '#eef4ff', w = [[B(18, .14, 1.15), snow, [0, 3.12, 2.12]], [B(1.7, .12, .8), '#8d8794', [0, 3.22, 2.0]], [B(1.3, .05, .5), snow, [.1, 3.29, 2.1]]]; for (let i = 0; i < 7; i++) w.push([S(.42, 12, 6), snow, [(i < 3 ? -2.2 - i * 2.3 : 2.1 + (i - 3) * 1.9), 3.12, 2.1 + (i % 2) * .2], [1.7, .4, .7]]); w.push([Y(.03, .03, .5, 6), '#4a3b32', [.86, 5.35, 1.75], [1, 1, 1], [0, 0, PI / 2]], [B(.2, .28, .2), '#ffcf5a', [1.02, 5.13, 1.78]], [K(.19, .16, 4), '#4a3b32', [1.02, 5.34, 1.78]]);
    const m = new T.Mesh(fuse(w), this.vmat); this.scene.add(m); const L = new T.Sprite(new T.SpriteMaterial({ map: this.glow, blending: T.AdditiveBlending, depthWrite: false, opacity: .5 })); L.position.set(1.02, 5.13, 1.95); L.scale.setScalar(1.9); this.scene.add(L);
    const d = [[B(1.1, 2.2, .07), '#8a5138', [.55, 1.1, 0]], [S(.05, 8, 6), '#e0b03c', [.95, 1.05, .08]], [Y(.17, .17, .09, 16), '#ffd98a', [.55, 1.62, 0], [1, 1, 1], [PI / 2, 0, 0]], [new T.TorusGeometry(.18, .03, 6, 18), '#5e3623', [.55, 1.62, .04]]]; for (const y of [.45, 1.15, 1.95]) d.push([B(1.1, .1, .1), '#5e3623', [.55, y, 0]]); this.door = new T.Mesh(fuse(d), this.vmat); this.door.position.set(-.55, FH, 1.5); this.door.rotation.y = this.doorTo = 1.5; this.scene.add(this.door);
  }
  async prop(k, id) { await this.guests; const o = this.rooms[k], p = this.props[id]; if (!o || !p || o.prop) return; o.prop = new T.Mesh(p.geometry, new T.MeshLambertMaterial({ vertexColors: true })); o.m.add(o.prop); o.pop = 0; }
  // 擺飾：跟著房間的燈一起亮、一起暗
  addDeco(k, d) { const m = new T.Mesh(this.decor[d[0]].geometry, new T.MeshLambertMaterial({ vertexColors: true })), o = { m, d, pop: 0 }; this.scene.add(m); (this.deco[k] ||= []).push(o); this.seat(k, o); return o; }
  seat(k, o) { const r = this.rooms[k], [, x, y, z, a] = o.d; o.m.position.set(r.x + x, r.y + y, z); o.m.rotation.y = a * PI / 180; }
  dropDeco(k, o) { this.scene.remove(o.m); o.m.material.dispose(); this.deco[k] = this.deco[k].filter(q => q !== o); }
  rayAt(px, py) { const r = this.ray ||= new T.Raycaster(); r.setFromCamera(new T.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), this.cam); return r.ray; }
  // 山羊脖子上那圈金色的：以前還沒有的時候，換成羊毛的顏色
  ring(a, on) { const src = this.parts.goat.body.geometry; a.p.body.geometry = on ? src : this.bare ||= redye(src, ['#f0c04a'], '#f5f0e6'); }
  // 還沒挖通的門洞，用木板蓋住
  plug(sim) {
    const on = k => sim.cells[k]?.state === 'built' || sim.cells[k]?.state === 'ruin';
    for (const [k, c] of Object.entries(sim.cells)) { if (!on(k) || !c.s || c.up || c.room === 'lake' || c.room === 'tree') continue; const sg = Math.sign(c.s), n = `${c.f}:${c.s + sg}`, need = !on(n); if (need && !this.plugs[k]) { const m = this.plugs[k] = new T.Mesh(this.plugGeo, this.vmat); m.position.set(cellX(c) + sg * 2.24, cellY(c), 0); this.scene.add(m); } else if (!need && this.plugs[k]) { this.scene.remove(this.plugs[k]); delete this.plugs[k]; } }
  }
  thing(k) { return new T.Mesh((this.things ||= {})[k] ||= THINGS[k](), this.tmat ||= new T.MeshLambertMaterial({ vertexColors: true })); }
  // 風車的葉片、樹葉、湯色、星座：都是你動手以後才會有的變化
  windmill(o) { const L = []; for (let i = 0; i < 4; i++) { const a = i * PI / 2, c = Math.cos(a), s = Math.sin(a); L.push([B(1.75, .08, .06), '#7a4d2e', [c * .9, s * .9, 0], [1, 1, 1], [0, 0, a]], [B(1.25, .42, .03), '#fff1d8', [c * 1.12 - s * .22, s * 1.12 + c * .22, .02], [1, 1, 1], [0, 0, a]]); } L.push([Y(.16, .16, .24, 14), '#e0b03c', [0, 0, .04], [1, 1, 1], [PI / 2, 0, 0]]); const m = o.blades = new T.Mesh(fuse(L), this.vmat); m.position.set(0, 4.75, 1.72); o.m.add(m); o.spin = .5; }
  constellations(list = []) {
    this.sky3.clear(); list.slice(-3).forEach((c, n) => { const g = new T.Group(), P = c.pts.map(([x, y]) => new T.Vector3((x - .5) * 5.6, (.5 - y) * 4.4, 0)); for (const v of P) { const q = new T.Sprite(new T.SpriteMaterial({ map: this.glow, blending: T.AdditiveBlending, depthWrite: false })); q.position.copy(v); q.scale.setScalar(.75); g.add(q); } g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(c.lines.flatMap(([a, b]) => [P[a], P[b]])), new T.LineBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: .75 }))); g.position.set([-5.2, 5.4, .2][n], [12.2, 11, 15][n], -15); this.sky3.add(g); });
  }
  tint(k, col) { const o = this.rooms[k]; if (!o) return; this.water.visible = true; this.water.material.color.set(col); this.water.material.opacity = .85; this.water.position.set(o.x + o.m.scale.x * -.75, o.y + .775, -.3); this.waterEnd = this.time + 40; }
  leaves(x, y, n = 26) { for (const m of this.leaf ||= Array.from({ length: 30 }, (_, i) => { const m = new T.Mesh(new T.PlaneGeometry(.17, .1), new T.MeshBasicMaterial({ color: ['#ff9a4a', '#f2c53d', '#e8574a'][i % 3], side: T.DoubleSide })); m.visible = false; this.scene.add(m); return m; })) { if (n-- <= 0) break; m.visible = true; m.position.set(x + rnd(-1.9, 1.9), y + rnd(3.4, 5.4), rnd(-.4, 1.3)); this.fx.push({ o: m, v: [rnd(-.4, .4), rnd(-.4, 0), rnd(-.1, .1)], g: -.5, life: rnd(1.8, 3), spin: rnd(-5, 5) }); } }
  // 砍樹：晃三下，倒下來變成柴，過一陣子又長回來
  hit(i) { const t = this.trees[i]; if (!t || t.gone || !t.a.visible || t.fall) return -1; t.sh = 1; if (--t.hp > 0) return t.hp; t.fall = .001; t.ready = false; return 0; }
  async open(k, c, now) {
    const x = cellX(c), y = cellY(c), sg = Math.sign(c.s); if (!(c.up && c.state === 'ruin')) await this.place(k, c.state === 'ruin' && c.f !== GATE && !c.room ? 'ruin' : c.room, x, y, c.s > 0, c.lit); this.crumble(k, now); if (c.room === 'lake') this.crumble(`${c.f}:${sg * 3}`, now); if (c.room === 'tree') this.crumble(`${c.f - 1}:${c.s}`, now); if (c.up && this.trees[c.s < 0 ? 2 : 3]) { const t = this.trees[c.s < 0 ? 2 : 3]; t.gone = true; t.g.visible = false; }
    for (const m of this.stones) if (Math.abs(m.position.x - x) < (c.room === 'lake' ? 4.8 : 2.5) && m.position.y > y - .3 && m.position.y < y + (c.room === 'tree' ? 6.4 : 3.1)) m.visible = false;
    if (c.f === GATE && !this.doors) { this.doors = []; for (const s of [-1, 1]) { const o = await this.place('door' + s, 'door', s * 1.5, y, false); o.m.position.z = -1.05; if (s > 0) o.m.scale.x = -1; this.doors.push(o.m); } this.backglow = new T.Sprite(new T.SpriteMaterial({ map: this.blue, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 })); this.backglow.position.set(0, y + 1.3, -1.1); this.backglow.scale.set(5, 5, 1); this.scene.add(this.backglow); }
  }
  crumble(k, now) { const p = this.patches[k]; if (!p) return; this.scene.remove(p); delete this.patches[k]; this.touched = true; if (now) return; const w = k.startsWith('s') ? 1.2 : 4.6; for (const m of this.chunk.slice(0, k.startsWith('s') ? 8 : 26)) { m.visible = true; m.position.set(p.position.x + rnd(-w / 2, w / 2), p.position.y + rnd(-1.3, 1.3), 1.6); m.scale.setScalar(rnd(.6, 2)); this.fx.push({ o: m, v: [rnd(-1, 1), rnd(0, 2.5), rnd(1, 3)], g: -11, life: 1.3, spin: rnd(-6, 6) }); } }
  sparks(x, y, z, n, up = 0) { for (let i = 0; i < n; i++) { const s = this.sparkPool.find(s => !s.visible); if (!s) return; s.visible = true; s.position.set(x, y, z); s.scale.setScalar(rnd(.12, .22)); this.fx.push({ o: s, v: [rnd(-1.4, 1.4), rnd(1, 3) + up, rnd(0, 1)], g: -6, life: .6 }); } }
  // 火花沿著樓梯飄回大火堆
  home(x, y, z, n, done) { for (let i = 0; i < n; i++) { const s = this.sparkPool.find(s => !s.visible); if (!s) { done && done(); continue; } s.visible = true; s.scale.setScalar(.34); s.position.set(x, y, z); this.fx.push({ o: s, path: [[x, y, z], [x * .6, y + .5, 1.5], [0, y + .4, 1.4], [0, .9, .8]], t: -i * .16, dur: 1.1 + Math.abs(y) * .07, done }); } }
  actor(id, kind, opt) { return this.actors[id] ||= new Actor(this, kind, opt); }
  drop(id) { const a = this.actors[id]; if (a) { a.remove(); delete this.actors[id]; } }
  roomAt(x, y) { let b = null; for (const o of Object.values(this.rooms)) if (Math.abs(x - o.x) <= o.hw && y > o.y - .6 && y < o.y + o.h - .6) b = o; return b; }
  resize() {
    const w = innerWidth, h = innerHeight; if (w < 40 || h < 40) { this.base ||= 60; return; } // 分頁切走時大小會變成 0，等它回來
    this.w = w; this.h = h; const px = [2, 1.5, 1][this.tier], cap = [2.4e6, 1.3e6, .8e6][this.tier]; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, px, Math.sqrt(cap / (w * h)))); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const t = Math.tan(12 * PI / 180) * 2; this.base = Math.max(11.1 / (t * this.cam.aspect), 12.5 / t); }
  look(x, y, z = 1) { Object.assign(this.to, { x, y, z }); }
  limits(deep, free, ext = [-7, 7]) { if (free) return; this.to.z = clamp(this.to.z, .62, ZOOM); const vh = Math.tan(12 * PI / 180) * 2 * this.base / this.to.z, vw = vh * this.cam.aspect; this.to.y = clamp(this.to.y, Math.min(1.5, -deep * FH + 1.6 - vh * .06), Math.max(1.5, 4.4 + this.top * FH - vh * .12)); const a = Math.min(0, ext[0] + vw / 2), b = Math.max(0, ext[1] - vw / 2); this.to.x = clamp(this.to.x, a, b); }
  screen(x, y, z = 1.5) { const v = this.V ||= new T.Vector3(); v.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
  pick(px, py) { const r = this.ray ||= new T.Raycaster(); r.setFromCamera(new T.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), this.cam); const o = r.ray, k = (1.4 - o.origin.z) / o.direction.z; return [o.origin.x + o.direction.x * k, o.origin.y + o.direction.y * k]; }
  // 大頭照跟小東西的圖
  portraits() { // 每個人的大頭照，也是現場拍的
    const out = {}, R = 160, sc = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, .1, 20), rt = new T.WebGLRenderTarget(R, R, { samples: 4 }), buf = new Uint8Array(R * R * 4); sc.add(new T.HemisphereLight('#fff4e4', '#80708a', 2.6)); const d = new T.DirectionalLight('#fff', 1.9); d.position.set(-2, 3, 5); sc.add(d);
    const shoot = (id, kind, opt) => { const a = new Actor(this, kind, opt); if (opt?.dye) a.dye(opt.dye); this.scene.remove(a.g); sc.add(a.g); a.update(.001); a.sh.visible = false; const y = this.parts[kind].head.position.y + HR[kind] * .85; cam.position.set(.5, y + .12, 3.3); cam.lookAt(0, y + .06, 0); out[id] = snap(); sc.remove(a.g); };
    const snap = () => { if (this.r.getContext().isContextLost()) this.badShots = true; this.r.setRenderTarget(rt); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(sc, cam); this.r.readRenderTargetPixels(rt, 0, 0, R, R, buf); this.r.setRenderTarget(null); const c = document.createElement('canvas'); c.width = c.height = R; const g = c.getContext('2d'), im = g.createImageData(R, R); for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) { const s = ((R - 1 - j) * R + i) * 4, t = (j * R + i) * 4; for (let q = 0; q < 3; q++) im.data[t + q] = 255 * Math.pow(buf[s + q] / 255, 1 / 2.2); im.data[t + 3] = buf[s + 3]; } g.putImageData(im, 0, 0); return c.toDataURL(); };
    for (const k of Object.keys(FOLK)) shoot(k, k); shoot('goat', 'goat'); for (const c of COLD) shoot(c.id, 'cold', { color: c.color }); shoot('shadow', 'cold', { dark: true }); this.shootGuests = () => { for (const k of GUESTIDS) shoot(k, k); return out; }; this.reshoot = (id, kind, hex) => { const k = 'x'; shoot(k, kind, { dye: hex }); return out[k]; };
    for (const k of Object.keys(THINGS)) { const m = this.thing(k); sc.add(m); m.rotation.y = -.25; cam.position.set(.1, .3, 1.35); cam.lookAt(0, .17, 0); out['i_' + k] = snap(); sc.remove(m); } return out;
  }
  frame(dt, fire = 10) {
    if (innerWidth !== this.w || innerHeight !== this.h) this.resize();
    // 鏡頭不管發生什麼事，都要留在城裡
    { const g = this.good ||= { x: 0, y: 1.6, z: 1 }, q = this.to, c = this.c; for (const n of ['x', 'y', 'z']) { if (!Number.isFinite(q[n])) q[n] = g[n]; if (!Number.isFinite(c[n])) c[n] = q[n]; } q.x = clamp(q.x, -13, 13); q.y = clamp(q.y, -GATE * FH - 1, 13); q.z = clamp(q.z, .55, ZOOM); c.z = clamp(c.z, .4, ZOOM); Object.assign(g, q); }
    this.time += dt; const t = this.time, c = this.c, q = this.to, k = 1 - Math.exp(-(this.slow || 5) * dt); c.x += (q.x - c.x) * k; c.y += (q.y - c.y) * k; c.z += (q.z - c.z) * k; const D = this.base / c.z; this.cam.position.set(c.x, c.y + D * .045, D + 1.4); this.cam.lookAt(c.x, c.y, 1.4);
    for (const o of Object.values(this.rooms)) { const to = this.only && o !== this.rooms[this.only] ? .03 : o.lit === false ? .13 : 1; o.v = damp(o.v, to * (this.dim ?? 1), 2.6, dt); const f = o.v * (1 + Math.sin(t * 7 + o.x * 3 + o.y) * .012); o.m.material.color.setRGB(f * (o.v < .5 ? .75 : 1), f * (o.v < .5 ? .85 : 1), f * (o.v < .5 ? 1.25 : 1)); if (o.glow) o.glow.material.opacity = .13 * o.v * (1 + Math.sin(t * 5 + o.y) * .12); }
    for (const o of Object.values(this.rooms)) { if (o.blades) { o.spin = damp(o.spin, .5, .35, dt); o.blades.rotation.z -= o.spin * dt; } if (o.items) o.items.forEach((q, i) => { const on = i < (o.stock ?? 0) && o.lit !== false && !this.only; q.visible = on || q.scale.x > .1; const z = damp(q.scale.x, on ? 1.2 + Math.sin(t * 3 + i * 2) * .07 : .05, 8, dt); q.scale.setScalar(z); q.rotation.y = Math.sin(t * 1.3 + i) * .5; }); }
    if (this.door) this.door.rotation.y = damp(this.door.rotation.y, this.doorTo, 4, dt); for (const o of Object.values(this.rooms)) if (o.prop) { o.pop = Math.min(1, o.pop + dt * 1.6); const e = 1 - Math.pow(1 - o.pop, 3); o.prop.scale.y = e * (1 + Math.sin(o.pop * PI) * .18); o.prop.position.y = (1 - o.prop.scale.y) * 1.4; o.prop.material.color.setScalar(.2 + .8 * Math.min(1, o.v)); }
    for (const k in this.deco) { const r = this.rooms[k]; if (r) for (const o of this.deco[k]) { o.pop = Math.min(1, o.pop + dt * 3); o.m.scale.setScalar(.5 + .5 * o.pop + Math.sin(o.pop * PI) * .22 + (o.on ? Math.sin(t * 7) * .035 : 0)); o.m.material.color.setScalar(.16 + .84 * Math.min(1, r.v)); o.m.material.emissive.setScalar(o.on ? .1 + Math.sin(t * 7) * .05 : 0); } }
    for (const e of this.trees) {
      if (e.gone) continue; e.sh = Math.max(0, e.sh - dt * 2.5); e.a.rotation.z = Math.sin(t * 34) * .13 * e.sh;
      if (e.fall) { const f = e.fall += dt; e.a.rotation.z = -1.5 * Math.pow(Math.min(1, f * 1.8), 2); if (f > .75) { e.a.visible = false; e.b.visible = f < 2.2; } if (f > 2.3) e.fall = 0; }
      else if (e.ready === false) e.a.visible = false; else if (!e.a.visible) { e.a.visible = true; e.hp = 3; e.gs = .1; }
      if (e.gs) { e.gs = Math.min(1, e.gs + dt * .8); e.a.scale.setScalar(e.gs); if (e.gs >= 1) e.gs = 0; }
    }
    if (this.water.visible) { const left = this.waterEnd - t; this.water.material.opacity = Math.min(.8, left * .3); if (left <= 0) this.water.visible = false; } this.sky3.children.forEach((g, i) => { g.children.forEach((q, j) => { if (q.isSprite) q.material.opacity = (.8 + Math.sin(t * 2 + j * 1.7) * .2) * (1 - this.dawn * .8); }); });
    const F = .72 + Math.min(1, fire / 45) * .55; this.fireK = damp(this.fireK, F * (this.fireMul ?? 1), 2, dt); this.fire.material.uniforms.t.value = t; this.fire.scale.set(this.fireK, this.fireK, 1); this.fire.position.y = .25 + 1.05 * this.fireK; this.fglow.scale.setScalar(5.6 * this.fireK * (1 + Math.sin(t * 9) * .03 + Math.sin(t * 5.3) * .03));
    const mv = (o, f) => { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) f(a.array, i * 3, i); a.needsUpdate = true; };
    mv(this.snow, (a, i, n) => { a[i + 1] -= dt * (.5 + n % 5 * .13) * (1 - this.dawn * .7); a[i] += Math.sin(t + n) * dt * .25; if (a[i + 1] < 3.5) a[i + 1] = 15; }); mv(this.embers, (a, i, n) => { a[i + 1] += dt * (.6 + n % 4 * .2); a[i] += Math.sin(t * 2 + n) * dt * .2; if (a[i + 1] > 2.7) { a[i + 1] = .4; a[i] = rnd(-.45, .45); } }); mv(this.smoke, (a, i, n) => { a[i + 1] += dt * .5; a[i] = Math.sin(t * .4 + a[i + 1]) * (a[i + 1] - 4.4 - this.top * 3.6) * .25; if (a[i + 1] > 8.4 + this.top * 3.6 || (this.top && a[i + 1] < 8)) a[i + 1] = 4.5 + this.top * 3.6; });
    this.sky.material.uniforms.d.value = damp(this.sky.material.uniforms.d.value, this.dawn, .5, dt); this.stars.material.opacity = .9 * (1 - this.sky.material.uniforms.d.value);
    this.fx = this.fx.filter(e => { if (e.path) { e.t += dt; if (e.t < 0) return true; const u = clamp(e.t / e.dur, 0, 1), P = e.path, s = u * (P.length - 1), i = Math.min(P.length - 2, s | 0), w = s - i, W = w * w * (3 - 2 * w); e.o.position.set(...[0, 1, 2].map(j => lerp(P[i][j], P[i + 1][j], W))); e.o.position.x += Math.sin(e.t * 9) * .06; if (u >= 1) { e.o.visible = false; e.done && e.done(); return false; } return true; } e.life -= dt; e.v[1] += e.g * dt; e.o.position.x += e.v[0] * dt; e.o.position.y += e.v[1] * dt; e.o.position.z += e.v[2] * dt; if (e.spin) e.o.rotation.x += e.spin * dt; if (e.life <= 0) { e.o.visible = false; return false; } return true; });
    // 看不到的人不用畫
    const h = new T.Color(), vh = Math.tan(12 * PI / 180) * this.base / c.z + 3; for (const a of Object.values(this.actors)) { if (!a.g.visible) continue; a.in.visible = Math.abs(a.g.position.y - c.y) < vh && Math.abs(a.g.position.x - c.x) < vh * this.cam.aspect + 2; if (!a.in.visible) { a.t += dt; continue; } const r = this.roomAt(a.g.position.x, a.g.position.y); if (r) { h.set(ROOMS[r.k]?.tint || (r.k === 'ruin' ? '#a9b0d8' : '#ffd9b0')).multiplyScalar(.28 + .72 * r.v); a.tint.lerp(h, 1 - Math.exp(-4 * dt)); } a.update(dt, a.talk > t); }
    if (!this.lost) this.r.render(this.scene, this.cam);
  }
}
const splitName = n => { for (const k of ['hatter', 'mailer', 'sleepy', 'granny', 'clocky', 'snowy', 'prop', 'decor', 'xiaoman', 'laoshi', 'aqie', 'momo', 'lingling', 'goat', 'cold', 'item']) if (n.startsWith(k)) return [k, n.slice(k.length)]; return [n, '']; };
