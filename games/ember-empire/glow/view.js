// 火線的畫面：沿用大地圖的 View（光圖、角色、火焰），只換鏡頭和每一幀要畫什麼。
// 三件事要一眼看懂：哪裡亮（火越多，火堆越大、照得越遠）、哪裡連得上家（火線）、哪裡快斷（閃）。
import * as THREE from '../vendor/three.bundle.js';
import { View, RING } from '../view.js';
import { model } from '../models.js';
import * as M from '../maps.js';
import { N, C, ADJ, bright, nd } from './rules.js';
// 把這張圖加在清單最後面，不動原本三張。點對稱，兩邊條件一樣
const ID = M.MAPS.length, W = 14, H = 21;
M.MAPS.push({ n: '火線', d: '', W, H, rows: [['h', 0, 17.5, 'home'], ['a', -9.6, 10.6, 'home'], ['b', 0, 8.4, 'home'], ['c', 9.6, 10.6, 'home'], ['d', -10, 0, 'home']], mid: 'home', links: ['ha', 'hb', 'hc', 'ad', 'bo', 'cD', 'do'], relic: [0, 0],
  land: [{ k: 'woods', x: -5, z: 5, r: 1.7 }, { k: 'woods', x: 5.2, z: 4.4, r: 1.7 }] });
M.useMap(ID); for (const s of M.SITES) s.land = 'home';
const IDS = ['h', 'H', 'a', 'd', 'C', 'b', 'o', 'B', 'c', 'D', 'A']; // 規則裡的編號 → 地圖上的點
export const POS = IDS.map(i => { const s = M.SITES.find(s => s.id === i); return { x: s.x, z: s.z }; });
export const EDGE = []; for (let i = 0; i < N; i++) for (const j of ADJ[i]) if (i < j) EDGE.push([i, j]);
const FI = { keep: 0, bone: 1, orc: 2 }, FLAME = { keep: 0xff8a34, bone: 0x54e07a, orc: 0xff4a9c }, KIND = ['shield', 'axe', 'bow'], BIG = 1.25;
const lerp = (a, b, k) => a + (b - a) * k, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const along = (a, b, k) => ({ x: lerp(POS[a].x, POS[b].x, k), z: lerp(POS[a].z, POS[b].z, k) });
const ease = p => .13 + p * .74; // 路上的隊伍不走進火堆裡

export class Field extends View {
  constructor(cv) { super(cv); this.pad = { t: 0, b: 0 }; this.nodes = POS.map(p => ({ ...p, key: '', f: 0, pop: 1, col: 0xff8a34 })); this.r.toneMappingExposure = 1.25; this.hemi.intensity = .62; this.moon.intensity = .7; this.hurt = new Float32Array(N).fill(-9); }
  char(kind) { const c = super.char(kind); c.root.scale.multiplyScalar(BIG); return c; }
  kill(c) { c.gone = 0; c.lock = 0; this.play(c, 'Death_A', true); this.dead.push(c); }
  clear() { for (const v of this.squads.values()) v.m.forEach(c => this.drop(c)); this.squads.clear(); this.dead.forEach(c => this.drop(c)); this.dead = []; this.parts = []; this.waves = []; for (const n of this.nodes) { n.m?.forEach(m => m.removeFromParent()); n.key = ''; n.m = null; n.f = 0; } }
  resize(w, h, pad) { // 整張地圖剛好塞進上下兩排資訊之間
    if (pad) this.pad = pad; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.q > 1 ? 2 : 1.5)); this.r.setSize(w, h, false); const cam = this.cam, { t, b } = this.pad, room = h - t - b; cam.aspect = w / h; cam.fov = 24; cam.clearViewOffset(); this.scene.fog.near = 400; this.scene.fog.far = 900; cam.far = 600;
    const P = [[-12.9, 0, 0], [12.9, 0, 0], [-12.4, 0, 10], [12.4, 0, 10], [0, 0, 23], [0, 5.5, -18.5]], fit = D => { cam.position.set(0, D * .88, D * .475); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); let x = 0, lo = 1e9, hi = -1e9; for (const p of P) { const q = this.proj(...p); x = Math.max(x, Math.abs(q.x - w / 2)); lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); } return { ok: x <= w / 2 && hi - lo <= room, mid: (lo + hi) / 2 }; };
    let lo = 30, hi = 400; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; fit(m).ok ? hi = m : lo = m; } const f = fit(hi); cam.setViewOffset(w, h, 0, f.mid - (t + room / 2), w, h); cam.updateProjectionMatrix(); this.home = cam.position.clone(); }
  camera(dt = 0) { this.shake = Math.max(0, this.shake - dt); const k = this.shake * .7; this.cam.position.copy(this.home); this.cam.position.x += (Math.random() - .5) * k; this.cam.position.z += (Math.random() - .5) * k; this.cam.updateMatrixWorld(); }
  pkPos(k, sub) { const q = along(k.from, k.to, ease(Math.min(1, (k.pos + (k.eng ? 0 : sub)) / C.edge))); return q; }
  thing(i, own, fac) { const n = this.nodes[i], f = own < 0 ? '' : fac[own], key = own + f; if (n.key === key) return n; n.m?.forEach(m => m.removeFromParent()); n.key = key; n.pop = 0;
    const add = (g, s, dx, dz) => { const m = new THREE.Mesh(g, this.mat); m.position.set(n.x + dx, 0, n.z + dz); m.scale.setScalar(s); m.sc = s; m.castShadow = m.receiveShadow = true; this.scene.add(m); return m; };
    n.m = i < 2 ? [add(model('home', FI[f]), .82, 0, 0)] : own < 0 ? [add(model('cold'), 1.1, 0, 0)] : [add(model('cold'), 1.1, 0, 0), add(model('tower', FI[f]), .62, 2.5, -1.7)]; this.r.shadowMap.needsUpdate = true; return n; }
  // S 規則、I 畫面要的資訊（誰連得上、誰快斷、選了哪裡）、sub 這一秒走到哪
  draw(S, I, dt, sub) {
    const T = this.U.uT.value += dt, c = this._c ||= new THREE.Color(), c2 = this._d ||= new THREE.Color(), put = (x, y, z, sz, k, seed) => this.fl.put([x, y, z, sz], [c.r * k, c.g * k, c.b * k, seed]), ring = (x, z, d, r, g, b, a, kind = 1) => this.dc.put([x, .1, z, d], [r, g, b, a], [kind, 0, d, 0]), seg = (a, b, r, g, bl, al, w = .7) => { const l = Math.hypot(b.x - a.x, b.z - a.z); this.dc.put([(a.x + b.x) / 2, .12, (a.z + b.z) / 2, l], [r, g, bl, al], [2, -Math.atan2(b.z - a.z, b.x - a.x), w, l / 1.6]); };
    this.U.uFl.value = 1 + Math.sin(T * 7.3) * .03; this.lm.fill(0); const blink = .5 + .5 * Math.sin(T * 9);
    for (let i = 0; i < N; i++) { const f0 = S.f[0][i], f1 = S.f[1][i], war = f0 > 0 && f1 > 0, o = i < 2 ? i : f0 >= f1 && f0 > 0 ? 0 : f1 > 0 ? 1 : -1, n = this.thing(i, S.own[i], I.fac), cut = o >= 0 && i > 1 && !S.con[o][i];
      if (n.pop < 1) { n.pop = Math.min(1, n.pop + dt * 2); const k = 1 - (1 - n.pop) ** 3; for (const m of n.m) m.scale.y = m.sc * k * (1 + Math.sin(k * 3.14) * .2); if (n.pop === 1) this.r.shadowMap.needsUpdate = true; }
      const amt = i < 2 ? bright(S, i) : Math.max(f0, f1); n.f = lerp(n.f, amt, 1 - Math.exp(-dt * 4)); if (o >= 0) n.col = FLAME[I.fac[o]]; c.setHex(n.col); let k = n.f; if (k > .05) {
        const fl = cut ? .45 + .55 * blink : 1, s = Math.sqrt(k), y = i < 2 ? 1.2 : .25, big = (i < 2 ? 1.9 : 1.15) * s + .35; put(n.x, y, n.z, big, fl, i * .13 % 1); if (k > 3) put(n.x + .55, y, n.z + .2, big * .66, fl, .37 + i * .07); if (k > 5) put(n.x - .6, y, n.z + .15, big * .6, fl, .71 + i * .03);
        this.sp.put([n.x, y + big * .5, n.z, big * 2.5], [c.r, c.g, c.b, .26 * fl]); this.light(n.x, n.z, 2.6 + s * 2.5, c, Math.min(1.25, .34 + k * .13) * fl); if (Math.random() < dt * k * 1.3) this.dot(n.x + Math.random() - .5, y + 1, n.z + Math.random() - .5, (Math.random() - .5) * .8, 1.8 + Math.random() * 1.6, 0, 1.4, .2, n.col); }
      if (war) { ring(n.x, n.z, 6.6 + blink * .5, 1, .92, .75, .9); if (Math.random() < dt * 12) this.dot(n.x + Math.random() * 4 - 2, 1, n.z + Math.random() * 3 - 1.5, (Math.random() - .5) * 5, 3, (Math.random() - .5) * 4, .4, .28, 0xffe0a0, 8); }
      else if (i > 1 && S.own[i] < 0 && o < 0) ring(n.x, n.z, 4.2, .62, .58, .6, .5);
      if (i > 1 && o === 0 && I.risk[i] && !cut) ring(n.x, n.z, 6 + blink * .8, 1, .82, .2, .4 + blink * .6);
      if (cut) ring(n.x, n.z, 5.6, 1, .25, .18, .3 + blink * .7);
      if (S.bl[i] > 0 && Math.random() < dt * 14) this.dot(n.x + Math.random() * 4 - 2, .5, n.z + Math.random() * 3 - 1.5, 0, 2.5, 0, .7, .4, 0xd8b080, 7);
      if (I.sel === i) { ring(n.x, n.z, (i < 2 ? 8.4 : 6.4) + Math.sin(T * 6) * .25, 1, .97, .85, 1); } else if (I.sel >= 0 && i !== 1) ring(n.x, n.z, 5.4 + Math.sin(T * 4) * .3, 1, .9, .65, I.aim === i ? 1 : .5); }
    // 路：平常是暗的；兩頭都是同一邊、又接得上家，就亮成一條火線；斷掉的那段閃紅光
    for (const [a, b] of EDGE) { const p = along(a, b, .15), q = along(a, b, .85); let on = false; for (const s of [0, 1]) { if (a === 1 - s || b === 1 - s) continue; const ok = i => i === s || S.own[i] === s && S.f[s][i] >= C.lit; if (!(ok(a) && ok(b))) { const x = i => i > 1 && S.f[s][i] > 0 && !S.con[s][i], far = x(a) ? a : x(b) ? b : -1; if (s === 0 && far >= 0) { on = true; seg(p, q, 1, .2, .15, .15 + blink * .6, .8); } continue; } on = true; const link = S.con[s][a] && S.con[s][b], risk = s === 0 && (I.risk[a] || I.risk[b]);
          c.setHex(FLAME[I.fac[s]]); if (!link) { seg(p, q, 1, .25, .18, .2 + blink * .5, .7); continue; } const k = risk ? .35 + blink * .65 : .95; const flip = s ? 1 : 0; (flip ? seg(q, p, c.r, c.g, c.b, k, 1.15) : seg(p, q, c.r, c.g, c.b, k, 1.15)); for (const u of [.3, .5, .7]) { const m = along(a, b, u); this.light(m.x, m.z, 2.9, c, .3 * k); } }
      if (!on) seg(p, q, .55, .52, .56, .3, .5); }
    if (I.path) { for (let i = 1; i < I.path.length; i++) seg(along(I.path[i - 1], I.path[i], .1), along(I.path[i - 1], I.path[i], .9), 1, .97, .8, 1, 1.5); }
    // 隊伍：一份火一個人。據點的人圍著火站，路上的人排成一串舉著火走
    const live = new Set(), group = (key, s, f, x, z, face, run, war) => { if (f < .05) return; live.add(key); const n = Math.min(key[0] === 'k' ? 6 : 5, Math.max(1, Math.round(f))); let v = this.squads.get(key); if (!v) this.squads.set(key, v = { m: [], s, seen: 0 }); while (v.m.length < n) { const kd = KIND[v.m.length % 3] + I.fac[s], ch = this.char(kd); ch.x = x; ch.z = z; ch.face = face; v.m.push(ch); } while (v.m.length > n) this.kill(v.m.pop());
      const ca = Math.cos(face), sa = Math.sin(face); v.m.forEach((m, i) => { let gx, gz; if (key[0] === 'k') { const row = i >> 1, sd = n === 1 ? 0 : i % 2 ? .62 : -.62; gx = x + sd * ca - row * 1.25 * sa; gz = z - sd * sa - row * 1.25 * ca; } else { const home = key[1] === '0' || key[1] === '1', a = (i - (n - 1) / 2) * .62 + (s ? 0 : Math.PI), r = home && key.length === 2 ? 4.1 : 2.2; gx = x + Math.sin(a + Math.PI) * r; gz = z + Math.cos(a + Math.PI) * r; if (war) { const side = s ? -1 : 1; gx = x + (i - (n - 1) / 2) * .95; gz = z + side * (1.05 + Math.sin(T * 3 + i * 2) * .2); } }
        const dx = gx - m.x, dz = gz - m.z, l = Math.hypot(dx, dz), sp = Math.min(l * 5, 6); if (l > 8) { m.x = gx; m.z = gz; } else if (l > .02) { const k = Math.min(l, sp * dt); m.x += dx / l * k; m.z += dz / l * k; } const mv = run || sp > 1.2, w = war ? (s ? 0 : Math.PI) : run ? face : sp > 1.2 ? Math.atan2(dx, dz) : s ? 0 : Math.PI; m.face += Math.atan2(Math.sin(w - m.face), Math.cos(w - m.face)) * Math.min(1, dt * 9); m.lock -= dt;
        if (m.lock <= 0) { if (war) { const h = m.K.hit; this.play(m, h[Math.random() * h.length | 0], true, 1 + Math.random() * .3); } else this.play(m, mv ? 'Running_A' : 'Idle'); } m.root.position.set(m.x, 0, m.z); m.root.rotation.y = m.face; m.mx.update(dt); this.dc.put([m.x, .07, m.z, 1.5], [0, 0, 0, .42], [0, 0, 1.5, 0]); }); };
    for (let i = 0; i < N; i++) { const war = S.f[0][i] > 0 && S.f[1][i] > 0; for (const s of [0, 1]) group((s ? 'e' : 'm') + i, s, S.f[s][i], POS[i].x, POS[i].z, 0, false, war); }
    for (const k of S.pk) { const q = this.pkPos(k, sub), A = POS[k.from], B = POS[k.to]; c.setHex(FLAME[I.fac[k.s]]); const r = Math.sqrt(k.a); group('k' + k.id, k.s, k.a, q.x, q.z, Math.atan2(B.x - A.x, B.z - A.z), !k.eng, k.eng); this.light(q.x, q.z, 2.4 + r * 2, c, .35 + .09 * k.a); this.sp.put([q.x, 2.6, q.z, 1.6 + r * 1.3], [c.r, c.g, c.b, .35]); put(q.x, 2.1, q.z, .7 + r * .42, 1, k.id * .17 % 1); if (k.eng && Math.random() < dt * 10) this.dot(q.x, 1, q.z, (Math.random() - .5) * 5, 3, (Math.random() - .5) * 5, .4, .28, 0xffe0a0, 8); }
    for (const [k, v] of this.squads) if (!live.has(k)) { const out = k[0] !== 'k' && !I.war.has(k.slice(1)); v.m.forEach(m => out || k[0] === 'k' && !I.fell.has(+k.slice(1)) ? this.drop(m) : this.kill(m)); this.squads.delete(k); }
    this.dead = this.dead.filter(m => { m.gone += dt; m.mx.update(dt); m.root.position.y = -Math.max(0, m.gone - 1.2) * .9; if (m.gone > 2.6) { this.drop(m); return false; } return true; });
    this.waves = this.waves.filter(w => { w.t += dt; const k = w.t / w.life; if (k >= 1) return false; const r = w.r * 2 * (1 - (1 - k) ** 2); ring(w.x, w.z, r, w.c.r, w.c.g, w.c.b, 1 - k); return true; });
    this.parts = this.parts.filter(p => { p.t -= dt; if (p.t <= 0) return false; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(.05, p.y + p.vy * dt); p.z += p.vz * dt; const k = p.t / p.life; this.sp.put([p.x, p.y, p.z, p.size * (.4 + .6 * k)], [p.c.r, p.c.g, p.c.b, Math.min(1, k * 1.8)]); return true; });
    this.fl.end(); this.sp.end(); this.dc.end(); for (let i = 0; i < this.lm.length; i++) this.lb[i] = Math.min(255, this.lm[i] * 200); this.lt.needsUpdate = true; this.camera(dt); this.r.render(this.scene, this.cam);
  }
}
