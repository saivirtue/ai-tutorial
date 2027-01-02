// 戰場上的小插曲：骷髏掉頭、獸人戴鍋子之類的。只有畫面，不碰規則：不改 S、不影響誰贏，連線的兩支裝置各演各的。
// 一個人身上可能有：lost 頭掉了（指到地上那顆）、toss 拿頭當球拋、wrong 頭裝反了、rise 從土裡爬出來、burn 屁股著火、nap 打瞌睡、hats 頭上疊的東西
import * as THREE from './vendor/three.bundle.js';
import { propMat, item } from './folk.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = Math.random, X = V3(1), Y = V3(0, 1), Z = V3(0, 0, 1), MAX = 40, CY = .5; // CY＝頭的中心比脖子高多少
const STACK = [['pot', 'pail', 'hen'], ['pail', 'hen'], ['pot', 'pail'], ['hen', 'pot']], TALL = { pot: .5, pail: .44, hen: .7 }, BROW = { shield: .5, bow: .48, axe: .5, snuff: .5, work: .48, horc: 1.12 }; // 三次勝利疊三樣；BROW＝鍋子放在頭的多高
const hats = (q, i) => { const n = Math.min(3, q.kills || 0); return q.k === 'horc' ? n === 3 ? ['hen'] : [] : STACK[i % 4].slice(0, i ? Math.min(n, 2) : n); };

export class Gags {
  constructor(view) { this.v = view; this.loose = []; this.P = {}; this.risen = new Set(); this.sfx = () => {}; this.m = new THREE.Matrix4(); this.a = V3(); this.b = V3(); this.s = V3(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); }
  reset() { this.loose = []; this.risen.clear(); for (const k in this.P) { this.P[k].count = 0; this.P[k].visible = false; } }
  // ---------- 地上和頭上的東西：同一種一次畫完 ----------
  put(k, pos, quat, s, sy = s) {
    const p = this.P[k] ||= k === 'snot' ? this.v.pool(new THREE.SphereGeometry(1, 10, 8), 12, new THREE.MeshBasicMaterial({ color: 0xc4f0ff, transparent: true, opacity: .6, depthWrite: false })) : this.v.pool(k in TALL ? item(k) : this.v.kinds[k].root.userData.head(), MAX, this.v.kinds[k]?.root.userData.mat || propMat());
    if (p.count < p.instanceMatrix.count) p.setMatrixAt(p.count++, this.m.compose(pos, quat, this.s.set(s, sy, s)));
  }
  begin() { for (const k in this.P) this.P[k].count = 0; }
  bone(c, n) { return (c.bones ||= {})[n] ||= c.root.getObjectByName(n); }
  bald(c, on) { this.bone(c, 'head').scale.setScalar(on ? .001 : 1); }
  drop(k, x, y, z, s, o = {}) { if (this.loose.length >= MAX) return null; const h = { k, x, y, z, vx: 0, vy: 4, vz: 0, s, r: (o.r || .4) * s, cy: o.cy ?? CY, q: new THREE.Quaternion(), t: 0, life: 3.4, ...o }; this.loose.push(h); return h; }
  popHead(c, kick = 1) { const a = rnd() * 6.28, s = c.K.s, h = this.drop(c.K.as || c.kind, c.x, 1.75 * s, c.z, s, { vx: Math.cos(a) * 3.4 * kick, vz: Math.sin(a) * 3.4 * kick, vy: 5 }); if (h) { h.q.setFromAxisAngle(Y, c.face); this.bald(c, true); } return h; }
  noise(c, n, v, rate) { if (this.v.on(c.x, c.z)) this.sfx(n, v, rate); }

  // ---------- 每隊、每個人 ----------
  squad(S, e, v, dt, picked) { // 看血量和戰功的變化，決定要不要出事
    const fresh = v.hp === undefined, hurt = fresh ? 0 : v.hp - e.hp, calm = e.act === 'idle' && !e.foe && !picked && S.t - (e.hurt ?? -9) > 4; v.hp = e.hp; v.cool = (v.cool ?? 2) - dt; v.calm = calm ? (v.calm || 0) + dt : 0; v.free = e.act === 'idle' && !e.foe;
    if (e.fac === 'bone' && hurt > 0 && v.cool < 0 && v.vis && !(e.k === 'hbone') && rnd() < .3) { const c = v.m[rnd() * v.m.length | 0]; if (c && !c.lost && !c.toss && !(c.rise > 0) && (c.lost = this.popHead(c))) { c.lost.own = c; c.lost.kick = 1 + (rnd() * 2 | 0); v.cool = 5 + rnd() * 5; this.noise(c, 'bone0', .35, 1.3); } }
    if (e.fac === 'bone' && v.calm > 9 && v.cool < 0 && v.vis) { v.cool = 7 + rnd() * 8; const c = v.m[rnd() * v.m.length | 0]; if (c && !c.lost && !c.toss) c.toss = { t: 0, n: 3 }; }
    if (e.fac === 'orc') v.m.forEach((c, i) => { const L = hats(e, i); if (!c.hats || L.length < c.hats.length || (c.hats[0] !== L[0] && L.length)) c.hats = L; else if (L.length > c.hats.length) { c.hats = L; if (!fresh && !c.late) { c.fall = -i * .12; c.clang = true; } } c.late = false; });
  }
  joined(c, e, late) { // 新來的人：補進隊伍的骷髏頭會裝反，墓穴出來的從土裡爬
    c.late = late; if (e.fac !== 'bone' || e.t !== undefined) return; if (this.risen.has(e.id)) c.rise = 1.3 + c.i * .25; else if (late) c.wrong = { t: 3, up: true };
  }
  rise(id) { const v = this.v.squads.get(id); if (v) v.m.forEach(c => c.rise = 1.3 + c.i * .25); else this.risen.add(id); }
  scorch(id) { const v = this.v.squads.get(id); if (!v?.vis || !v.kind.endsWith('orc') || v.kind === 'horcorc' || v.m.some(c => c.burn > 0)) return; const c = v.m[rnd() * v.m.length | 0]; if (c) { c.burn = 3.6; c.nap = 0; this.noise(c, 'ignite', .3, 1.5); } }
  won(S, own, at) { for (const q of S.squads) if (q.own === own && (q.fac === 'bone' || q.fac === 'orc') && Math.hypot(q.x - at.x, q.z - at.z) < 13) this.v.squads.get(q.id)?.m.forEach(c => { if (q.fac === 'bone') { if (!c.lost && !c.toss) c.toss = { t: -c.i * .15, n: 2 }; } else if (!(c.burn > 0)) c.cheer = true; }); }
  // 走路之前：要不要去別的地方（回傳新的目的地）
  steer(e, v, c, i, dt, gx, gz) {
    const T = this.v.U.uT.value;
    if (c.lost) { const h = c.lost; if (h.t > 14 || Math.hypot(h.x - c.x, h.z - c.z) > 11) this.wear(c); else if (v.free && h.t > 1.1) { if (Math.hypot(h.x - c.x, h.z - c.z) < .8 && h.y < h.r + .3) { if (h.kick-- > 0) { const a = Math.atan2(h.z - c.z, h.x - c.x) + (rnd() - .5); h.vx = Math.cos(a) * 4.6; h.vz = Math.sin(a) * 4.6; h.vy = 3.4; this.noise(c, 'bone0', .25, 1.5); } else this.wear(c); } return [h.x, h.z]; } } // 沒事了就去撿，會先不小心踢到
    if (c.burn > 0 && v.free) return [gx + Math.cos(T * 4.2 + i) * 2, gz + Math.sin(T * 4.2 + i) * 2]; // 繞圈跑
    return null;
  }
  wear(c) { const h = c.lost; if (h) { h.own = null; h.life = 0; } c.lost = null; this.bald(c, false); c.wrong = { t: 1.9 }; }
  undo(c) { if (c.bent?.length) { for (const [b, q, p] of c.bent) { b.quaternion.copy(q); b.position.copy(p); } c.bent.length = 0; } } // 動作沒變的骨頭不會被重寫，所以上一格多轉的要自己還原，不然會越轉越多
  turn(c, n, ax, a, lift = 0) { const b = this.bone(c, n); (c.bent ||= []).push([b, b.quaternion.clone(), b.position.clone()]); const p = b.parent.getWorldQuaternion(this.q), r = c.root.getWorldQuaternion(this.q2).conjugate().multiply(p); b.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(this.a.copy(ax).applyQuaternion(r.conjugate()), a)); if (lift) b.position.add(this.a.set(0, lift, 0).applyQuaternion(r)); } // 繞著身體的方向轉一根骨頭
  // 動作算完之後：改姿勢、擺道具
  pose(e, v, c, i, dt) {
    const T = this.v.U.uT.value, K = c.K, s = K.s * .95; let y = 0, tilt = 0; if (!K.fac) return;
    if (c.rise > 0) { c.rise -= dt; y = -2.4 * Math.min(1, Math.max(0, c.rise)); if (rnd() < dt * 14) this.v.dot(c.x + rnd() - .5, .2, c.z + rnd() - .5, 0, 1.6, 0, .7, .4, 0x6a5a48, 5); }
    if (c.toss) { const o = c.toss; o.t += dt; const k = o.t / .85; if (c.lost || k >= o.n || e.act === 'hit') { if (!c.lost) this.bald(c, false); c.toss = null; } else if (k > 0) { this.bald(c, true); const f = k % 1, up = Math.sin(f * Math.PI) * 1.7; c.root.updateMatrixWorld(true); this.bone(c, 'head').getWorldPosition(this.b); this.q.setFromAxisAngle(Y, c.face).multiply(this.q2.setFromAxisAngle(X, -f * 6.283)); this.a.set(0, CY * s, 0).applyQuaternion(this.q); this.b.y += up + CY * s; this.put(c.K.as || c.kind, this.b.sub(this.a), this.q, s); } }
    if (c.wrong && !c.lost) { const w = c.wrong; w.t -= dt; if (w.t <= 0) c.wrong = null; else { const k = Math.min(1, w.t / .3) * Math.PI; c.root.updateMatrixWorld(true); this.turn(c, 'head', w.up ? Z : Y, k + (w.t > .3 ? Math.sin(T * 9) * .12 : 0), w.up ? CY * 1.9 * Math.min(1, w.t / .3) : 0); } }
    if (K.fac === 'orc') {
      const doze = v.calm > 8 + i * 3.5 && !(c.burn > 0) && e.k !== 'horc'; if (doze) c.nap = Math.min(1, (c.nap || 0) + dt * 1.6); else if (c.nap > 0) { if (c.nap > .8) { c.jump = .4; const f = c.face; for (let q = 0; q < 6; q++) this.v.dot(c.x + Math.sin(f) * .6, 1.4, c.z + Math.cos(f) * .6, (rnd() - .5) * 3, 1.5, (rnd() - .5) * 3, .4, .2, 0xc4f0ff, 5); } c.nap = 0; } // 嚇醒
      if (c.nap > 0) { const k = c.nap; y -= .3 * k * s; tilt = -.22 * k; c.root.updateMatrixWorld(true); this.turn(c, 'upperlegl', X, -1.25 * k); this.turn(c, 'upperlegr', X, -1.25 * k); this.turn(c, 'head', X, (.45 + Math.sin(T * 1.5 + i) * .1) * k); }
      if (c.burn > 0) { c.burn -= dt; const f = c.face, x = c.x - Math.sin(f) * .5 * s, z = c.z - Math.cos(f) * .5 * s; if (!v.free) y += Math.abs(Math.sin(T * 11)) * .4; this.v.fl.put([x, .45 + y, z, 1.25 * Math.min(1, c.burn * 1.5)], [1, .5, .16, .4]); if (rnd() < dt * 16) this.v.dot(x, 1, z, (rnd() - .5) * .6, 1.8, (rnd() - .5) * .6, .9, .7, 0x5a5048); }
      if (c.cheer) { if (e.act !== 'hit') { this.v.play(c, 'Cheer', true); } c.cheer = false; }
    }
    if (c.jump > 0) { c.jump -= dt; y += Math.sin(Math.max(0, c.jump) / .4 * Math.PI) * .9; }
    c.root.position.y = y; c.root.rotation.x = tilt;
    if (c.nap > .9 || c.hats?.length) { const b = this.bone(c, 'head'); c.root.updateMatrixWorld(true); b.getWorldQuaternion(this.q);
      if (c.nap > .9) { const r = (.12 + .16 * (1 + Math.sin(T * 1.7 + i * 2))) * s; b.localToWorld(this.b.set(.05, .25, .44)); this.b.y += r * .3; this.put('snot', this.b, this.q, r); }
      if (c.hats?.length) { let h = BROW[e.k] || .5; if (c.fall !== undefined) { c.fall += dt / .5; if (c.fall >= 1 && c.clang) { c.clang = false; this.noise(c, 'anvil0', .28, 1.5); } if (c.fall > 1.5) c.fall = undefined; }
        const sway = Math.sin(T * (c.cur === 'Running_A' ? 13 : 2.2) + c.ph * 6) * (c.cur === 'Running_A' ? .1 : .035), last = c.hats.length - 1; c.hats.forEach((k, n) => { b.localToWorld(this.b.set(0, h, -.04)); this.q2.copy(this.q).multiply(new THREE.Quaternion().setFromAxisAngle(Z, sway * (n + 1))); this.b.x += Math.cos(c.face) * -sway * n * .7; let sy = s;
          if (n === last && c.fall !== undefined) { if (c.fall < 1) this.b.y += (1 - Math.max(0, c.fall) ** 2) * 6; else sy = s * (1 - .45 * Math.sin((c.fall - 1) * 2 * Math.PI)); } if (k === 'hen') this.b.y += Math.max(0, Math.sin(T * 5 + c.ph * 9) - .8) * .5; this.put(k, this.b, this.q2, s, sy); h += TALL[k]; }); } }
  }
  die(c) { // 倒下：頭滾走、鍋子噴飛
    this.undo(c); c.root.position.y = 0;
    if (c.lost) { c.lost.own = null; c.lost.t = 0; c.lost = null; } else if (c.K.fac === 'bone' && this.v.on(c.x, c.z)) { c.toss = null; this.popHead(c, .8); }
    c.hats?.forEach((k, n) => this.drop(k, c.x, 2 + n * .5, c.z, c.K.s * .95, { vx: (rnd() - .5) * 6, vz: (rnd() - .5) * 6, vy: 5 + n, r: .32, cy: .2 })); c.hats = null; c.root.rotation.x = 0;
  }
  gone(c) { if (c.lost) { c.lost.own = null; c.lost.life = 0; c.lost = null; } }
  // ---------- 滾來滾去 ----------
  end(dt) {
    this.loose = this.loose.filter(h => { h.t += dt; const c = h.own; if (!c && h.t > h.life) return false; const floor = h.r, ground = h.y <= floor + .02;
      if (c) { const v = this.v.squads.get(c.sid), dx = c.x - h.x, dz = c.z - h.z, d = Math.hypot(dx, dz); if (!v) { h.own = null; h.t = 0; } else if (ground && !v.free) { if (d > 2.6) { h.vx = dx / d * 7.5; h.vz = dz / d * 7.5; h.vy = 4; } else if (d < .9 && h.t > 2.5) { this.wear(c); return false; } else if (rnd() < dt * 1.5) h.vy = 2.6; } if (h.hide = v && !v.vis) return true; } // 身體跑了，頭自己跳著追
      h.vy -= 17 * dt; h.x += h.vx * dt; h.z += h.vz * dt; h.y += h.vy * dt; if (h.y < floor) { h.y = floor; h.vy = h.vy < -1.6 ? -h.vy * .45 : 0; const f = Math.exp(-dt * 2.2); h.vx *= f; h.vz *= f; }
      const sp = Math.hypot(h.vx, h.vz); if (sp > .05) h.q.premultiply(this.q.setFromAxisAngle(this.a.set(h.vz / sp, 0, -h.vx / sp), sp * dt / h.r)); return true; });
    for (const h of this.loose) { if (h.hide) continue; const left = h.own ? 1 : Math.min(1, Math.max(.01, (h.life - h.t) / .4)), s = h.s * left; this.b.set(h.x, h.y, h.z).sub(this.a.set(0, h.cy * s, 0).applyQuaternion(h.q)); this.put(h.k, this.b, h.q, s); this.v.dc.put([h.x, .07, h.z, h.r * 2.4], [0, 0, 0, .4], [0, 0, h.r * 2.4, 0]); }
    for (const k in this.P) { const p = this.P[k]; p.visible = p.count > 0; p.instanceMatrix.needsUpdate = p.visible; }
  }
}
