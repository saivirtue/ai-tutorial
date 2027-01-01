// 快戰的畫面：沿用大地圖的 View（火光、角色、特效），只換掉每一幀要畫什麼，和「整張地圖塞進一個畫面」的鏡頭。
import * as THREE from '../vendor/three.bundle.js';
import { View, RING } from '../view.js';
import { model, prop } from '../models.js';
import * as M from '../maps.js';
import { C, MEMBERS, members, useField } from './rules.js';
const FI = { keep: 0, bone: 1, orc: 2 }, CHAR = { shield: f => 'shield' + f, bow: f => 'bow' + f, axe: f => 'axe' + f, hero: f => 'h' + f + f }, BIG = 1.42, HERO = .84;
const lerp = (a, b, k) => a + (b - a) * k, cl = (v, a, b) => v < a ? a : v > b ? b : v, FLAME = { keep: 0xff8a34, bone: 0x54e07a, orc: 0xff4a9c };
const FORM = [[0, 1.05], [-1.45, .75], [1.45, .75], [-.8, -.95], [.8, -.95]];

// 火台和木柵欄：幾個柱子和方塊併成一個網格
function build(list) {
  const P = [], N = [], K = [], G = [], c = new THREE.Color(); for (const [g0, col, m, glow = 0] of list) { const g = g0.index ? g0.toNonIndexed() : g0; g.applyMatrix4(m); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal; c.setHex(col); for (let i = 0; i < p.count; i++) { const v = 1 + Math.sin((i / 3 | 0) * 12.9) * .06, ao = .72 + .28 * cl(p.getY(i) / 1.2, 0, 1); P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(c.r * v * ao, c.g * v * ao, c.b * v * ao); G.push(glow); } }
  const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', P, 3); f('normal', N, 3); f('color', K, 3); f('aGlow', G, 1); g.computeBoundingSphere(); return g;
}
const mx = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n), box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const altar = () => { const L = [[cyl(3.1, 3.4, .35, 14), 0x6c665f, mx(0, .17, 0)], [cyl(1.9, 2.1, .5, 12), 0x8d857c, mx(0, .6, 0)], [cyl(1.5, .9, .7, 10), 0x9a8a6a, mx(0, 1.2, 0)], [cyl(1.25, 1.25, .1, 10), 0x1c1614, mx(0, 1.52, 0)]]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .52; L.push([box(.55, 1.5, .55), 0x8d857c, mx(Math.cos(a) * 2.75, .95, Math.sin(a) * 2.75, -a)], [box(.75, .2, .75), 0xb9a684, mx(Math.cos(a) * 2.75, 1.75, Math.sin(a) * 2.75, -a)]); } return build(L); };
const fence = f => { const [a, b, t, e] = [[0x8d857c, 0x6c665f, 0xd9b36a, 0xffb45a], [0xe3dcc4, 0x574a58, 0xe3dcc4, 0x54e07a], [0x8a5a3a, 0x5a3230, 0xe8d4b8, 0xff5aa6]][f], L = []; for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) L.push([cyl(f ? .05 : .34, .36, f ? 2.1 : 1.7, 6), i % 2 ? a : b, mx(s * (1.75 + i * .62), .9, -.5 + i * .06, 0, 0, s * .03)]); L.push([box(2.5, .2, .2), b, mx(s * 2.7, 1, -.15)], [cyl(.1, .14, 2.9, 6), b, mx(s * 1.35, 1.45, -.5)], [cyl(0, .3, .6, 6), e, mx(s * 1.35, 3.1, -.5), 1.4], [box(.5, .14, .5), t, mx(s * 1.35, 2.8, -.5)]); } return build(L); };

export class Field extends View {
  constructor(cv) { useField(); for (const s of M.SITES) s.land = 'home'; super(cv); this.pad = { t: 0, b: 0 }; this.stuff = {}; this.ge = {}; this.r.toneMappingExposure = 1.3; this.ridge(); }
  ridge() { // 山壁上疊一排大石頭，遠遠就看得出只有山口能走
    const L = []; for (const b of M.BLOCK) { const n = Math.max(1, Math.round(Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z) / 1.5)); for (let i = 0; i <= n; i++) { const k = i / n, h = Math.abs(Math.sin(b.a.x * 7.1 + i * 3.7)); L.push([lerp(b.a.x, b.b.x, k), lerp(b.a.z, b.b.z, k) + h - .5, 1.5 + h * .7, h * 6]); } }
    const im = new THREE.InstancedMesh(prop('rock'), this.mat, L.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), w = new THREE.Color(0xd8cfd6); L.forEach(([x, z, s, a], i) => { im.setMatrixAt(i, m.compose(new THREE.Vector3(x, 1, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(s, s * 1.25, s))); im.setColorAt(i, w.setHex(0xd8cfd6).multiplyScalar(1.35 + .25 * Math.sin(i * 5))); }); im.castShadow = true; im.receiveShadow = true; this.scene.add(im); this.r.shadowMap.needsUpdate = true;
  }
  char(kind) { const c = super.char(kind); c.root.scale.multiplyScalar(kind[0] === 'h' ? HERO * BIG : BIG); return c; }
  kill(c) { c.gone = 0; c.lock = 0; this.play(c, 'Death_A', true); this.dead.push(c); } // 小插曲這裡沒有
  clear() { for (const v of this.squads.values()) v.m.forEach(c => this.drop(c)); this.squads.clear(); this.dead.forEach(c => this.drop(c)); this.dead = []; this.parts = []; this.shotL = []; this.waves = []; this.balls = []; for (const k in this.stuff) this.stuff[k].m?.forEach(m => m.removeFromParent()); this.stuff = {}; }
  // 整張地圖剛好塞進上面資訊列和下面頭像之間
  resize(w, h, pad) {
    if (pad) this.pad = pad; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.q > 1 ? 2 : 1.5)); this.r.setSize(w, h, false); const cam = this.cam, { t, b } = this.pad, room = h - t - b; cam.aspect = w / h; cam.fov = 24; cam.clearViewOffset(); this.scene.fog.near = 400; this.scene.fog.far = 900; cam.far = 600;
    const P = [[-M.W, 0, -M.H + .5], [M.W, 0, -M.H + .5], [-M.W + 1.2, 0, M.H], [M.W - 1.2, 0, M.H], [0, 6.5, -17]], fit = D => { cam.position.set(0, D * .84, D * .5426); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); let x = 0, lo = 1e9, hi = -1e9; for (const p of P) { const q = this.proj(...p); x = Math.max(x, Math.abs(q.x - w / 2)); lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); } return { ok: x <= w / 2 && hi - lo <= room, mid: (lo + hi) / 2 }; };
    let lo = 30, hi = 400; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; fit(m).ok ? hi = m : lo = m; } const f = fit(hi); cam.setViewOffset(w, h, 0, f.mid - (t + room / 2), w, h); cam.updateProjectionMatrix(); this.home = cam.position.clone();
  }
  camera(dt = 0) { this.shake = Math.max(0, this.shake - dt); const k = this.shake * .7; this.cam.position.copy(this.home); this.cam.position.x += (Math.random() - .5) * k; this.cam.position.z += (Math.random() - .5) * k; this.cam.updateMatrixWorld(); }
  // 頭像：拿同一個模型拍一張半身照
  face(kind, px = 168) {
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 60), c = this.char(kind), r = this.r, s = c.root.scale.y; sc.add(new THREE.HemisphereLight(0xffe8d0, 0x5a4038, 2.6)); const d = new THREE.DirectionalLight(0xfff0dc, 2.6); d.position.set(3, 6, 8); sc.add(d); sc.add(c.root);
    c.root.position.set(0, 0, 400); c.root.rotation.y = .32; c.mx.update(.1); const y = (kind[0] === 'h' && kind[1] !== 'a' ? 1.75 : 1.62) * s, far = 6.1 * s; cam.position.set(0, y + .7 * s, 400 + far); cam.lookAt(0, y, 400); // 放在遠處，不會照到場上的火光
    const old = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio(), cv = document.createElement('canvas'), k = r.getClearAlpha(); cv.width = cv.height = px; r.setPixelRatio(1); r.setSize(px, px, false); r.setClearColor(0, 0); r.render(sc, cam); cv.getContext('2d').drawImage(r.domElement, 0, 0); r.setClearAlpha(k); r.setPixelRatio(pr); r.setSize(old.x, old.y, false); this.drop(c); return cv;
  }
  thing(S, s) { // 大篝火、火台、據點的模型，換主人時換一個
    const own = s.own, f = own < 0 ? 'none' : S.fac[own], key = s.k + (s.k === 'fire' ? '' : f), v = this.stuff[s.id] ||= { key: '', f: 0, pop: 1 }; if (v.key === key) return v; v.m?.forEach(m => m.removeFromParent()); v.key = key; v.pop = 0;
    const add = (g, sc, z = 0) => { const m = new THREE.Mesh(g, this.mat); m.position.set(s.x, 0, s.z + z); m.scale.setScalar(sc); m.sc = sc; m.castShadow = true; m.receiveShadow = true; this.scene.add(m); return m; };
    v.m = s.k === 'home' ? [add(model('home', FI[f]), 1)] : s.k === 'fire' ? [add(this.ge.altar ||= altar(), 1)] : own < 0 ? [add(model('cold'), 1.25)] : [add(model('tower', FI[f]), .92, -.2), add(this.ge[f] ||= fence(FI[f]), 1, own ? 1.4 : -1.4)]; this.r.shadowMap.needsUpdate = true; return v;
  }
  draw(S, dt, ui) {
    const T = this.U.uT.value += dt, c1 = this._c ||= new THREE.Color(), Mx = this._m ||= new THREE.Matrix4(), Q = this._q ||= new THREE.Quaternion(), Y = this._y ||= new THREE.Vector3(0, 1, 0), at = id => S.sites[S.idx[id]], put = (x, y, z, sz, k, seed) => this.fl.put([x, y, z, sz], [c1.r * k, c1.g * k, c1.b * k, seed]), ring = (x, z, d, r, g, b, a, kind = 1) => this.dc.put([x, .1, z, d], [r, g, b, a], [kind, 0, d, 0]);
    this.hemi.intensity = 1.25; this.moon.intensity = 1.5; this.U.uFl.value = 1 + Math.sin(T * 7.3) * .025; this.lm.fill(0);
    for (const s of S.sites) {
      const v = this.thing(S, s), ph = Math.abs(s.x * .37 + s.z * .13) % 1; if (v.pop < 1) { v.pop = Math.min(1, v.pop + dt * 2); const k = 1 - (1 - v.pop) ** 3; for (const m of v.m) m.scale.y = m.sc * k * (1 + Math.sin(k * 3.14) * .2); if (v.pop === 1) this.r.shadowMap.needsUpdate = true; }
      const want = s.k === 'home' ? .35 + .65 * Math.max(0, S.side[s.own].hits) / C.hits : s.k === 'fire' ? s.own >= 0 ? 1 : .0 : s.own >= 0 ? .5 + .5 * s.hp / C.postHp : 0; v.f = lerp(v.f, want, 1 - Math.exp(-dt * 4)); if (s.own >= 0) v.col = FLAME[S.fac[s.own]];
      if (v.f > .03 && v.col) { c1.setHex(v.col); const big = s.k === 'home' ? 6 : s.k === 'fire' ? 4.1 : 1.9, y = s.k === 'home' ? 1.5 : s.k === 'fire' ? 1.45 : .3, out = S.side[s.own]?.hits <= 0; if (!out) { put(s.x, y, s.z, big * (.35 + .65 * v.f), 1, ph); if (big > 3) put(s.x + .45, y, s.z + .2, big * v.f * .62, 1, .37 + ph * .2); if (s.k === 'spot' && s.own >= 0) put(s.x, 5.6, s.z - 2.7, 1.5, 1, .7);
          this.sp.put([s.x, y + 1.5, s.z, big * 2.6], [c1.r, c1.g, c1.b, .3 * v.f]); this.light(s.x, s.z, s.k === 'home' ? 11 : s.k === 'fire' ? 7.5 : 6, c1, (s.k === 'spot' ? .7 : .95) * v.f); if (Math.random() < dt * big * 1.6) this.dot(s.x + Math.random() - .5, y + 1.5, s.z + Math.random() - .5, (Math.random() - .5) * .8, 1.8 + Math.random() * 1.6, 0, 1.5, .2, v.col); } }
      if (s.k === 'fire') { const r = C.capR * 2; if (s.own >= 0) { c1.setHex(RING[S.fac[s.own]]); ring(s.x, s.z, r + 1.6, c1.r, c1.g, c1.b, .95); ring(s.x, s.z, r + 1.6, c1.r, c1.g, c1.b, .16, 3); } else ring(s.x, s.z, r + 1.6, .85, .8, .75, .55); if (s.war) ring(s.x, s.z, r + 2.3 + Math.sin(T * 9) * .3, 1, .95, .8, .8); }
      if (s.k === 'spot' && s.own < 0) { const k = 5 + Math.sin(T * 2.4) * .25; ring(s.x, s.z, k, .9, .82, .7, ui.sel.size ? .8 : .4); if (s.build > 0) { c1.setHex(RING[S.fac[s.by]]); ring(s.x, s.z, 5 * s.build / C.build, c1.r, c1.g, c1.b, .5, 3); if (Math.random() < dt * 14) this.dot(s.x + Math.random() * 4 - 2, .5, s.z + Math.random() * 3 - 1.5, 0, 2.5, 0, .7, .4, 0xd8b080, 7); } }
      if (s.k === 'spot' && S.t - s.hurt < .8 && Math.random() < dt * 20) this.dot(s.x + Math.random() * 4 - 2, 1.5, s.z + Math.random() * 2 - 1, (Math.random() - .5) * 4, 3, (Math.random() - .5) * 4, .8, .5, 0xb09a80, 7);
    }
    if (ui.sel.size) for (const s of S.sites) if (s.k === 'fire' || s.k === 'spot' && s.own !== 0) ring(s.x, s.z, 7 + Math.sin(T * 5) * .5, 1, .86, .5, .75);
    // 隊伍
    const live = new Set(), N = id => S.squads.find(q => q.id === id);
    for (const q of S.squads) { const n = members(q), kind = CHAR[q.k](q.fac); live.add(q.id); let v = this.squads.get(q.id); if (v && v.kind !== kind) { v.m.forEach(c => this.drop(c)); v = null; } if (!v) this.squads.set(q.id, v = { m: [], kind });
      while (v.m.length < n) { const c = this.char(kind); c.x = q.x + Math.random() - .5; c.z = q.z + Math.random() - .5; c.face = q.face; c.root.position.set(c.x, 0, c.z); v.m.push(c); } while (v.m.length > n) this.kill(v.m.pop()); if (!n) continue;
      const mine = !q.own, sel = ui.sel.has(q.id), d = q.k === 'hero' ? 4 : 5.2; c1.setHex(RING[q.fac]); ring(q.x, q.z, d, c1.r, c1.g, c1.b, sel ? .34 : .17, 3); ring(q.x, q.z, d + (sel ? .5 + Math.sin(T * 6) * .25 : 0), ...(sel ? [1, .97, .85, 1] : [c1.r, c1.g, c1.b, .85])); this.light(q.x, q.z, 5, c1, .2);
      if (q.mend) { if (Math.random() < dt * 8) this.dot(q.x + Math.random() * 3 - 1.5, .4, q.z + Math.random() * 2 - 1, 0, 2.2, 0, 1, .3, 0xffe2a0); }
      if (mine && q.act === 'run' && R2(q, q.to) > 4) { const a = q, L = [...(q.path || []).slice(0, -1), q.to]; let p = a; for (const b of L) { const l = Math.hypot(b.x - p.x, b.z - p.z); if (l > .8) this.dc.put([(p.x + b.x) / 2, .12, (p.z + b.z) / 2, l], [1, .93, .75, sel || ui.last.has(q.id) ? .85 : .3], [2, -Math.atan2(b.z - p.z, b.x - p.x), .7, l / 2]); p = b; } }
      const foe = q.foe && N(q.foe), raze = q.raze && at(q.raze), mel = q.act === 'hit' && q.k !== 'bow' && (foe || raze), ca = Math.cos(q.face), sa = Math.sin(q.face);
      v.m.forEach((c, i) => { const [fx, fz] = MEMBERS[q.k] === 1 ? [0, 0] : FORM[i]; let gx = q.x + fx * ca + fz * sa, gz = q.z - fx * sa + fz * ca; if (mel) { gx = lerp(gx, mel.x, .3); gz = lerp(gz, mel.z, .3); } const dx = gx - c.x, dz = gz - c.z, l = Math.hypot(dx, dz), sp = Math.min(l * 5, 7); if (l > 9) { c.x = gx; c.z = gz; } else if (l > .02) { const k = Math.min(l, sp * dt); c.x += dx / l * k; c.z += dz / l * k; }
        const run = sp > 1.1, w = run && !mel ? Math.atan2(dx, dz) : q.face; c.face += Math.atan2(Math.sin(w - c.face), Math.cos(w - c.face)) * Math.min(1, dt * 9); c.lock -= dt; if (c.lock <= 0) { if (q.act === 'hit' || q.act === 'work') { const H = c.K.hit; this.play(c, H[Math.random() * H.length | 0], true, 1 + Math.random() * .25); } else this.play(c, run ? 'Running_A' : 'Idle'); } else if (run && !mel && q.act === 'run') c.lock = Math.min(c.lock, .1);
        c.root.position.set(c.x, c.y || 0, c.z); c.root.rotation.y = c.face; c.mx.update(dt); this.dc.put([c.x, .07, c.z, 1.9], [0, 0, 0, .42], [0, 0, 1.9, 0]); }); }
    this.dead = this.dead.filter(c => { c.gone += dt; c.mx.update(dt); c.root.position.y = -Math.max(0, c.gone - 1.2) * .9; if (c.gone > 2.8) { this.drop(c); return false; } return true; });
    // 箭、據點的火球、集火
    for (const s of S.shots) { const v = s.from && this.squads.get(s.from), p = s.s && at(s.s), t = s.at ? at(s.at) : N(s.to); if (!t) continue; for (const a of v ? v.m : p ? [p] : []) this.shotL.push({ x: a.x, y: p ? 5.5 : 1.8, z: p ? a.z - 2.5 : a.z, tx: t.x + Math.random() * 2 - 1, tz: t.z + Math.random() * 2 - 1, t: -Math.random() * .25, d: p ? .45 : .34, ball: !!p, col: FLAME[S.fac[s.own]] }); } S.shots.length = 0;
    let an = 0; this.shotL = this.shotL.filter(s => { s.t += dt; if (s.t < 0) return true; const k = s.t / s.d; if (k >= 1) { this.burst(s.tx, 1, s.tz, s.ball ? 7 : 2, s.ball ? s.col : 0xffd090, 2.5, .26); return false; } const x = lerp(s.x, s.tx, k), y = lerp(s.y, 1, k) + Math.sin(k * 3.14) * (s.ball ? 1.4 : .7), z = lerp(s.z, s.tz, k); if (s.ball) { c1.setHex(s.col); this.sp.put([x, y, z, 1.9], [c1.r, c1.g, c1.b, 1.4]); } else if (an < 40) this.arrow.setMatrixAt(an++, Mx.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, Math.atan2(s.tx - s.x, s.tz - s.z)), new THREE.Vector3(1.6, 1.6, 1.6))); return true; }); this.arrow.count = an; this.arrow.instanceMatrix.needsUpdate = true;
    for (const k of S.strikes) { const h = at(k.own ? 'h' : 'H'), col = FLAME[S.fac[k.own]], u = cl(k.t / C.fly, 0, 1); c1.setHex(col); for (const id of k.from) { const a = at(id), e = u * u * (3 - 2 * u), x = lerp(a.x, h.x, e), z = lerp(a.z, h.z, e), y = 3 + Math.sin(u * 3.14) * 9 * (1 - u * .3); this.sp.put([x, y, z, 7], [c1.r, c1.g, c1.b, 1.2]); put(x, y - 1.6, z, 3.6, 1.2, .4); this.light(x, z, 9, c1, .9); for (let i = 0; i < 2; i++) this.dot(x + Math.random() - .5, y + Math.random() - .5, z + Math.random() - .5, 0, .6, 0, .7, .8, col); } }
    this.waves = this.waves.filter(w => { w.t += dt; const k = w.t / w.life; if (k >= 1) return false; const r = w.r * 2 * (1 - (1 - k) ** 2); ring(w.x, w.z, r, w.c.r, w.c.g, w.c.b, 1 - k); return true; });
    for (const m of ui.marks) ring(m.x, m.z, 2 + m.t * 6, 1, .95, .8, 1 - m.t / .6); if (ui.aim) ring(ui.aim.x, ui.aim.z, ui.aim.id ? 8 : 4, 1, 1, .9, 1);
    this.parts = this.parts.filter(p => { p.t -= dt; if (p.t <= 0) return false; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(.05, p.y + p.vy * dt); p.z += p.vz * dt; const k = p.t / p.life; this.sp.put([p.x, p.y, p.z, p.size * (.4 + .6 * k)], [p.c.r, p.c.g, p.c.b, Math.min(1, k * 1.8)]); return true; });
    this.fl.end(); this.sp.end(); this.dc.end(); for (let i = 0; i < this.lm.length; i++) this.lb[i] = Math.min(255, this.lm[i] * 200); this.lt.needsUpdate = true; this.camera(dt); this.r.render(this.scene, this.cam);
  }
}
const R2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
