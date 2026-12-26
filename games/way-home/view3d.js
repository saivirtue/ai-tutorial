// 回家的路：稍微俯瞰的 3D 小場景。規則不在這裡；這裡只負責把狀態畫出來
import * as THREE from './vendor/three.bundle.js';
import * as ART from './art.js?v=14';

const rand = (s => () => (s = (s * 16807) % 2147483647) / 2147483647);
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const dashTex = col => canvasTex(128, 128, (g, w) => { g.strokeStyle = col; g.lineWidth = 9; g.setLineDash([16, 12]); g.beginPath(); g.roundRect(12, 12, w - 24, w - 24, 20); g.stroke(); });
const glowTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const waterTex = canvasTex(128, 128, (g) => { g.fillStyle = '#2e6aa0'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(190,230,255,.45)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { const y = 16 + i * 32; g.beginPath(); for (let x = 0; x <= 128; x += 8) g.lineTo(x, y + Math.sin(x / 128 * Math.PI * 4 + i) * 4); g.stroke(); } });
waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;

const M_ = {}; // 共用材質
function mat(key, make) { return M_[key] || (M_[key] = make()); }
const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

export function createView(glCanvas) {
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const hemi = new THREE.HemisphereLight(0x8a9cff, 0x2a2244, 1), moon = new THREE.DirectionalLight(0xb8c4ff, 0.6); moon.position.set(-3, 6, 2); scene.add(hemi, moon);
  const pool = Array.from({ length: 8 }, () => { const l = new THREE.PointLight(0xffc070, 0, 3.4, 1.6); scene.add(l); return l; });
  let level = null, R = 8, C = 6, W = 1, H = 1, top = 86, bot = 172;
  const PR = 8, X = c => c - (C - 1) / 2, Z = r => r - (PR - 1) / 2; // 只有上面 8 排是這一段；下面幾排是前一晚走過的路
  let focus = 0, focusV = 0, camBase = new THREE.Vector3(), tgtBase = new THREE.Vector3(), houses = [];
  let root = new THREE.Group(); scene.add(root);
  let shade = [], marks = [], gooseMarks = [], hintMarks = [], pokeable = {}, kidS = [], gooseS = [], shadows = [], itemsG = new THREE.Group(), itemsKey = '', house = null, smoke = [], flies = null, flyData = [], ripples = [];
  scene.add(itemsG);

  function tree(seed, x, z, dark) { const g = new THREE.Group(), rnd = rand(seed * 7919 + 13), kind = rnd();
    if (kind < 0.55) { // 圓樹叢
      const cols = dark ? [0x1f4a2a, 0x26592f, 0x2f6b38] : [0x2c6a36, 0x347a3e, 0x3f8c48];
      for (let i = 0; i < 3; i++) { const r = 0.22 + rnd() * 0.12, m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat('t' + cols[i], () => lam(cols[i], { flatShading: true }))); m.position.set((rnd() - 0.5) * 0.4, r * 0.9 + (i === 2 ? 0.15 : 0), (rnd() - 0.5) * 0.4); g.add(m); }
      if (rnd() < 0.35) for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), mat('berry', () => lam(0xe0405a))); const a = rnd() * 7; b.position.set(Math.cos(a) * 0.25, 0.25 + rnd() * 0.2, Math.sin(a) * 0.25); g.add(b); }
    } else if (kind < 0.85) { // 松樹
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 6), mat('trunk', () => lam(0x6a4a30))); trunk.position.y = 0.1; g.add(trunk);
      for (let i = 0; i < 3; i++) { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36 - i * 0.08, 0.34, 7), mat('pine' + i, () => lam([0x23553a, 0x2a6644, 0x32774e][i], { flatShading: true }))); cone.position.y = 0.3 + i * 0.2; g.add(cone); }
      g.scale.setScalar(0.85 + rnd() * 0.3);
    } else { // 石頭加小草
      for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 - i * 0.06, 0), mat('rock', () => lam(0x6a6f80, { flatShading: true }))); s.position.set((i - 0.5) * 0.25, 0.1 - i * 0.03, (rnd() - 0.5) * 0.2); s.rotation.set(rnd(), rnd(), rnd()); g.add(s); }
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), mat('t0x26592f', () => lam(0x26592f, { flatShading: true }))); bush.position.set(0.15, 0.18, 0.15); g.add(bush); }
    g.position.set(x, 0, z); g.rotation.y = rnd() * 6; return g; }
  function decor(seed, x, z) { const g = new THREE.Group(), rnd = rand(seed * 104729 + 7), k = rnd(); if (k > 0.5) return null;
    if (k < 0.22) { const cols = [0xff8fb0, 0xffe07a, 0xffffff, 0xb6a0ff]; for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) { const px = (rnd() - 0.5) * 0.7, pz = (rnd() - 0.5) * 0.7; if (Math.abs(px) < 0.2 && Math.abs(pz) < 0.2) continue; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 3), mat('stem', () => lam(0x3c8a3c))); st.position.set(px, 0.04, pz); g.add(st); const c = cols[Math.floor(rnd() * cols.length)], f = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 4), mat('fl' + c, () => lam(c, { emissive: c, emissiveIntensity: 0.12 }))); f.position.set(px, 0.09, pz); g.add(f); } }
    else if (k < 0.36) { for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.1, 3), mat('tuft', () => lam(0x5aa84a))); const a = rnd() * 7; t.position.set(Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32); g.add(t); } }
    else { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), mat('peb', () => lam(0x8a8f9a, { flatShading: true }))); const a = rnd() * 7; s.position.set(Math.cos(a) * 0.34, 0.025, Math.sin(a) * 0.34); g.add(s); }
    g.position.set(x, 0, z); return g; }
  function mkHouse(x, z, roofCol) { const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.5), lam(0x9a6a48)); body.position.y = 0.21; g.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.36, 4), lam(roofCol ?? 0xc0503e, { flatShading: true })); roof.position.y = 0.6; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.85); g.add(roof);
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.09), lam(0x7a5a4a)); chim.position.set(0.17, 0.68, -0.06); g.add(chim);
    const doorM = new THREE.MeshLambertMaterial({ color: 0x4a2e20, emissive: 0xffc060, emissiveIntensity: 0 }), door = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.02), doorM); door.position.set(0.1, 0.13, 0.255); g.add(door);
    const winM = new THREE.MeshLambertMaterial({ color: 0x302010, emissive: 0xffd27a, emissiveIntensity: 0.7 }), win = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.02), winM); win.position.set(-0.14, 0.24, 0.255); g.add(win);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.05), lam(0x6a4a30)); sill.position.set(-0.14, 0.17, 0.27); g.add(sill);
    for (const [px, c] of [[-0.19, 0xff8fb0], [-0.1, 0xffe07a]]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), lam(c)); f.position.set(px, 0.2, 0.28); g.add(f); }
    // 信箱、門口的小燈、兩盆花
    const mp = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 4), lam(0x6a4a30)); mp.position.set(-0.4, 0.1, 0.32); g.add(mp);
    const mb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.13), lam(0x3a6ad0)); mb.position.set(-0.4, 0.22, 0.32); g.add(mb);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.06, 0.03), lam(0xe04a3a)); flag.position.set(-0.345, 0.25, 0.3); g.add(flag);
    const lampP = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); lampP.position.set(0.24, 0.3, 0.28); g.add(lampP);
    for (const px of [-0.02, 0.26]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.06, 8), lam(0xb8643a)); pot.position.set(px, 0.03, 0.36); g.add(pot); const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), lam(0x4aa04a, { flatShading: true })); pl.position.set(px, 0.09, 0.36); g.add(pl); }
    g.position.set(x, 0, z); g.userData = { doorM, winM }; return g; }
  function mkPost(x, z) { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.62, 6), mat('pole', () => lam(0x3a3a48))); p.position.y = 0.31; g.add(p);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.05, 8), mat('pole', () => lam(0x3a3a48))); base.position.y = 0.025; g.add(base);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.15), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); head.position.y = 0.68; g.add(head);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.08, 4), mat('pole', () => lam(0x3a3a48))); cap.position.y = 0.78; cap.rotation.y = Math.PI / 4; g.add(cap);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(0.7, 0.7, 1); halo.position.y = 0.68; g.add(halo);
    g.position.set(x, 0, z); return g; }
  function mkMush(x, z) { const g = new THREE.Group(); for (const [dx, dz, s] of [[0, 0, 1], [0.08, 0.05, 0.6]]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * s, 0.025 * s, 0.07 * s, 6), lam(0xe8e0c8)); st.position.set(dx, 0.035 * s, dz); g.add(st); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8ce6ff })); cap.position.set(dx, 0.07 * s, dz); g.add(cap); }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x60d0ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(0.45, 0.45, 1); halo.position.y = 0.08; g.add(halo); g.position.set(x - 0.32, 0, z + 0.3); return g; }

  function build(M, L, opts = {}) { level = { M, L }; R = M.R; C = M.C; houses = []; house = null; scene.remove(root); root = new THREE.Group(); scene.add(root); shade = []; marks = []; gooseMarks = []; hintMarks = []; pokeable = {}; ripples = []; smoke = [];
    for (const s of [...kidS, ...gooseS]) scene.remove(s.sp); for (const s of shadows) scene.remove(s); kidS = []; gooseS = []; shadows = []; itemsKey = '';
    const base = new THREE.Mesh(new THREE.BoxGeometry(C + 0.5, 0.5, R + 0.5), lam(0x1b3324)); base.position.set(0, -0.55, Z((R - 1) / 2)); root.add(base);
    if (opts.extra) for (const k in opts.extra) for (const p of opts.extra[k]) root.add(itemMesh(k, p));
    const soil = lam(0x5a4030), soilD = lam(0x3e2c22);
    const grassM = [0x4f9a48, 0x58a650, 0x4a9244, 0x55a04c].map(c => lam(c)), bushTop = lam(0x2e5a32), waterBed = lam(0x1e3a5a);
    const tileGeo = new THREE.BoxGeometry(0.96, 0.32, 0.96), waterGeo = new THREE.BoxGeometry(1, 0.2, 1), planeGeo = new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2);
    const dashGold = dashTex('rgba(255,214,120,1)'), dashRed = dashTex('rgba(255,110,90,1)'), dashCyan = dashTex('rgba(130,240,255,1)');
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const t = M.at(r, c), x = X(c), z = Z(r), seed = r * 31 + c * 7 + (L.name || '').length * 101;
      if (t === '~') { const bed = new THREE.Mesh(waterGeo, waterBed); bed.position.set(x, -0.42, z); root.add(bed); const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat('water', () => new THREE.MeshLambertMaterial({ map: waterTex, transparent: true, opacity: 0.92, emissive: 0x102848 }))); w.position.set(x, -0.12, z); root.add(w); }
      else { const top = t === '#' ? bushTop : grassM[(r * 7 + c * 13) % 4]; const m = new THREE.Mesh(tileGeo, [soil, soil, top, soilD, soil, soil]); m.position.set(x, -0.16, z); root.add(m);
        if (t === '#') { const o = tree(seed, x, z, true); root.add(o); pokeable[r * C + c] = o; } else if (t === 'f') { const o = mkPost(x, z); root.add(o); pokeable[r * C + c] = o; } else if (t === 'H' || t === 'h') { const hs = mkHouse(x, z, (opts.roofs || {})[r]); root.add(hs); pokeable[r * C + c] = hs; houses.push(hs); hs.userData.old = t === 'h'; if (t === 'H') house = hs; }
        else if (!L.kids.some(k => k.r === r && k.c === c)) { const d = decor(seed, x, z); if (d) root.add(d); } }
      const sh = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ color: 0x0a0a20, transparent: true, opacity: 0, depthWrite: false })); sh.position.set(x, t === '~' ? -0.1 : 0.004, z); sh.renderOrder = 1; root.add(sh); shade.push(sh);
      const mk = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ map: dashGold, transparent: true, opacity: 0, depthWrite: false })); mk.position.set(x, t === '~' ? -0.09 : 0.012, z); mk.renderOrder = 2; root.add(mk); marks.push(mk);
      const gm = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ map: dashRed, transparent: true, opacity: 0, depthWrite: false })); gm.position.set(x, t === '~' ? -0.085 : 0.016, z); gm.renderOrder = 2; root.add(gm); gooseMarks.push(gm);
      const hm = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ map: dashCyan, transparent: true, opacity: 0, depthWrite: false })); hm.position.set(x, t === '~' ? -0.08 : 0.02, z); hm.renderOrder = 2; root.add(hm); hintMarks.push(hm); }
    for (const l of M.lights) root.add(mkMush(X(l.c), Z(l.r)));
    // 外圍的樹林
    for (let r = -2; r <= R + 1; r++) for (let c = -2; c <= C + 1; c++) { if (r >= 0 && r < R && c >= 0 && c < C) continue; const seed = (r + 5) * 53 + (c + 5) * 11; if (rand(seed)() < 0.25) continue; if (r > R) continue; const tr = tree(seed, X(c) + (rand(seed + 1)() - 0.5) * 0.3, Z(r) + (rand(seed + 2)() - 0.5) * 0.3, true); tr.position.y = -0.3; root.add(tr); }
    // 煙囪的煙
    for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb0b0c8, transparent: true, opacity: 0, depthWrite: false })); s.userData.ph = i / 4; root.add(s); smoke.push(s); }
    // 角色立牌
    L.kids.forEach((k, i) => { const cnv = document.createElement('canvas'); cnv.width = cnv.height = 256; const tex = new THREE.CanvasTexture(cnv); tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05 })); sp.center.set(0.5, 0.08); sp.scale.set(0.92, 0.92, 1); scene.add(sp); kidS.push({ sp, cnv, tex, g: cnv.getContext('2d') }); });
    (L.geese || []).forEach(() => { const cnv = document.createElement('canvas'); cnv.width = cnv.height = 256; const tex = new THREE.CanvasTexture(cnv); tex.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05 })); sp.center.set(0.5, 0.12); sp.scale.set(0.95, 0.95, 1); scene.add(sp); gooseS.push({ sp, cnv, tex, g: cnv.getContext('2d') });
      const rp = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.34, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc8e6ff, transparent: true, opacity: 0, depthWrite: false })); scene.add(rp); ripples.push(rp); });
    for (let i = 0; i < L.kids.length + (L.geese || []).length; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })); s.renderOrder = 3; scene.add(s); shadows.push(s); }
    // 螢火蟲
    if (flies) scene.remove(flies); const src = [M.home, ...M.posts]; flyData = Array.from({ length: 10 + src.length * 6 }, () => ({ s: src[Math.floor(Math.random() * src.length)], a: Math.random() * 7, r: 0.3 + Math.random() * 0.8, sp: 0.3 + Math.random() * 0.6, ph: Math.random() * 7, h: 0.2 + Math.random() * 0.6 }));
    flies = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(flyData.length * 3), 3)), new THREE.PointsMaterial({ map: glowTex, color: 0xe6ff96, size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(flies);
    fit(); }

  function fit() { const asp = W / H; camera.aspect = asp; camera.clearViewOffset(); const a = THREE.MathUtils.degToRad(56), tgt = new THREE.Vector3(0, 0, 0.15);
    const pts = []; for (const x of [-C / 2 - 0.1, C / 2 + 0.1]) for (const z of [-PR / 2, PR / 2 + 0.1]) for (const y of [-0.45, z < 0 ? 0.85 : 0]) pts.push(new THREE.Vector3(x, y, z));
    const availW = W - 16, availH = H - top - bot; let lo = 3, hi = 60, box = null;
    const measure = d => { camera.position.set(0, Math.sin(a) * d, Math.cos(a) * d).add(tgt); camera.lookAt(tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const q = p.clone().project(camera); const sx = (q.x + 1) / 2 * W, sy = (1 - q.y) / 2 * H; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); } return { x0, x1, y0, y1 }; };
    for (let i = 0; i < 30; i++) { const d = (lo + hi) / 2, b = measure(d); if (b.x1 - b.x0 > availW || b.y1 - b.y0 > availH) lo = d; else hi = d; }
    box = measure(hi); const want = top + availH / 2, have = (box.y0 + box.y1) / 2; camera.setViewOffset(W, H, 0, have - want, W, H); camera.updateProjectionMatrix(); camBase.copy(camera.position); tgtBase.copy(tgt); }
  function scrollFrom(rows) { focus = rows; }
  function placeCam(dt) { if (focus > 0) { focus = Math.max(0, focus - dt * Math.max(1.2, focus * 1.4)); } camera.position.copy(camBase); camera.position.z += focus; camera.updateMatrixWorld(); }
  function resize(w, h, t, b) { W = w; H = h; top = t; bot = b; renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(w, h, false); if (level) fit(); }
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function tileAt(px, py) { ray.setFromCamera(new THREE.Vector2(px / W * 2 - 1, -(py / H) * 2 + 1), camera); if (!ray.ray.intersectPlane(ground, hit)) return null; const c = Math.round(hit.x + (C - 1) / 2), r = Math.round(hit.z + (PR - 1) / 2); return r >= 0 && c >= 0 && r < PR && c < C ? { r, c } : null; }
  const tmp = new THREE.Vector3();
  function toScreen(c, r, h = 0) { tmp.set(X(c), h, Z(r)).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H }; }

  function itemMesh(k, p) { const g = new THREE.Group();
    if (k === 'lamp') { const frame = mat('lampF', () => lam(0x5a4630)); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.04, 8), frame); b.position.y = 0.02; g.add(b);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 8), new THREE.MeshBasicMaterial({ color: 0xffe08a })); glass.position.y = 0.13; g.add(glass);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.07, 8), frame); cap.position.y = 0.255; g.add(cap); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12), frame); ring.position.y = 0.32; g.add(ring);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(0.8, 0.8, 1); halo.position.y = 0.14; g.add(halo); }
    if (k === 'bread') { const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat('bread', () => lam(0xd99a4a))); loaf.scale.set(1.2, 0.55, 0.75); loaf.position.y = 0.07; g.add(loaf);
      for (const d of [-0.08, 0, 0.08]) { const cut = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.12), mat('cut', () => lam(0xf0c880))); cut.position.set(d, 0.155, 0); cut.rotation.y = 0.5; g.add(cut); } }
    if (k === 'plank') { for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.3), mat('plank' + (i % 2), () => lam(i % 2 ? 0x9a6a3a : 0xa8784a))); b.position.set(0, -0.08, (i - 1) * 0.32); g.add(b); } }
    if (k === 'fence') { const wood = mat('fence', () => lam(0xd2aa72)); for (const d of [-0.28, 0, 0.28]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.06), wood); p.position.set(d, 0.17, 0); g.add(p); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 4), wood); tip.position.set(d, 0.38, 0); tip.rotation.y = Math.PI / 4; g.add(tip); }
      for (const y of [0.1, 0.24]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.04), mat('rail', () => lam(0xb08a52))); rail.position.set(0, y, 0.04); g.add(rail); } }
    g.position.set(X(p.c), 0, Z(p.r)); g.userData.born = p.born || 0; return g; }

  // st：{ T, dt, items, vk, vg, dark, lit(r,c), hover:Set, gooseZone:Set, win, phaseT, homeCount }
  function render(st) { const { T, dt } = st, M = level.M;
    // 東西
    const key = JSON.stringify(Object.entries(st.items).map(([k, l]) => [k, l.map(p => p.r * 16 + p.c)]));
    if (key !== itemsKey) { itemsKey = key; scene.remove(itemsG); itemsG = new THREE.Group(); scene.add(itemsG); for (const k in st.items) for (const p of st.items[k]) itemsG.add(itemMesh(k, p)); }
    const now = performance.now(); for (const m of itemsG.children) { const b = m.userData.born; const a = b ? Math.min(1, (now - b) / 260) : 1; m.scale.setScalar(a < 1 ? 0.4 + 0.6 * a + Math.sin(a * Math.PI) * 0.25 : 1); }
    // 光：家、路燈、燈、香菇
    hemi.intensity = st.dark ? 0.6 : 1.9; moon.intensity = st.dark ? 0.35 : 1.3;
    const near = p => p.r < PR + 1; const srcs = [[M.home, 0xffc070, 3], ...st.items.lamp.map(p => [p, 0xffc070, 3.4]), ...M.posts.filter(near).map(p => [p, 0xffc070, 3.2]), ...(M.old || []).filter(near).map(p => [p, 0xffc070, 2.6]), ...M.lights.map(p => [p, 0x60d0ff, 1.4])];
    pool.forEach((l, i) => { const s = srcs[i]; if (!s) { l.intensity = 0; return; } l.color.setHex(s[1]); l.position.set(X(s[0].c), 0.7, Z(s[0].r)); l.intensity = s[2] * (1 + Math.sin(T * 3 + i) * 0.04) * (st.dark ? 1 : 0.6); });
    // 規則上的明暗：亮的格子就是亮的
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const k = r * C + c, t = M.at(r, c), sh = shade[k]; const want = r >= PR ? (t === '#' ? 0.45 : 0.62) : !st.dark ? 0 : st.lit(r, c) ? 0 : st.near && st.near(r, c) ? 0.38 : t === '#' ? 0.4 : t === '~' ? 0.5 : 0.7; sh.material.opacity += (want - sh.material.opacity) * Math.min(1, dt * 6);
      const hv = st.hover.has(k); marks[k].material.opacity = hv ? 0.16 + 0.1 * Math.sin(T * 3) : 0; gooseMarks[k].material.opacity = st.gooseZone.has(k) ? 0.55 : 0; hintMarks[k].material.opacity = st.hint && st.hint.has(k) ? 0.7 + 0.3 * Math.sin(T * 5) : 0; }
    for (const k in pokeable) { const o = pokeable[k], u = o.userData; if (!u.poke) continue; u.poke = Math.max(0, u.poke - dt * 1.6); o.rotation.z = Math.sin(T * 28) * u.poke * 0.12; o.rotation.x = Math.cos(T * 23) * u.poke * 0.06; }
    // 房子
    for (const hs of houses) if (hs.userData.old) { hs.userData.winM.emissiveIntensity = 1.3 + (hs.userData.poke || 0) * 2; hs.userData.doorM.emissiveIntensity = 0.5; }
    if (house) { const u = house.userData; u.winM.emissiveIntensity = (st.win ? 1.4 : 0.7 + Math.sin(T * 2) * 0.05) + (u.poke || 0) * 2; u.doorM.emissiveIntensity = st.homeCount ? 0.9 : 0; }
    smoke.forEach((s, i) => { const ph = (T * 0.25 + s.userData.ph) % 1; s.position.set(X(M.home.c) + 0.17 + Math.sin(ph * 6 + i) * 0.05, 0.82 + ph * 0.6, Z(M.home.r) - 0.06); s.scale.setScalar(0.12 + ph * 0.22); s.material.opacity = 0.35 * Math.sin(ph * Math.PI); });
    // 螢火蟲
    const pos = flies.geometry.attributes.position; flyData.forEach((f, i) => { f.a += f.sp * dt; pos.setXYZ(i, X(f.s.c) + Math.cos(f.a + f.ph) * f.r, f.h + Math.sin(T * 1.7 + f.ph) * 0.12, Z(f.s.r) + Math.sin(f.a * 1.3) * f.r * 0.8); }); pos.needsUpdate = true; flies.material.opacity = 0.6 + 0.4 * Math.sin(T * 2);
    // 角色
    const occ = {}; st.vk.forEach((v, i) => { const s = kidS[i]; if (!s) return; const gone = v.inH >= 1; s.sp.visible = !gone; shadows[i].visible = !gone; if (gone) return;
      const keyT = Math.round(v.x) + ',' + Math.round(v.y), n = occ[keyT] = (occ[keyT] || 0) + 1, off = (n - 1) * 0.22;
      s.g.clearRect(0, 0, 256, 256); ART.kid(s.g, 128, 150, 168, v.k.who || v.k.t, v, T); s.tex.needsUpdate = true;
      const sc = 0.92 * (1 - v.inH * 0.7); s.sp.scale.set(sc, sc, 1); s.sp.position.set(X(v.x) + off, v.hop * 0.25 + (M.at(Math.round(v.y), Math.round(v.x)) === '~' ? -0.06 : 0), Z(v.y) + 0.05 - v.inH * 0.2);
      shadows[i].position.set(X(v.x) + off, 0.02, Z(v.y) + 0.08); shadows[i].scale.setScalar(1 - v.inH * 0.7); v.scr = toScreen(v.x + off, v.y, 0.95 * sc + v.hop * 0.25); v.scrFoot = toScreen(v.x + off, v.y + 0.42, 0); });
    st.vg.forEach((v, i) => { const s = gooseS[i]; s.g.clearRect(0, 0, 256, 256); ART.goose(s.g, 128, 140, 180, v, T); s.tex.needsUpdate = true; const onW = M.at(Math.round(v.y), Math.round(v.x)) === '~';
      s.sp.position.set(X(v.x), onW ? -0.1 + Math.sin(T * 2) * 0.01 : 0, Z(v.y) + 0.05); const sh = shadows[st.vk.length + i]; sh.visible = !onW; sh.position.set(X(v.x), 0.02, Z(v.y) + 0.08);
      const rp = ripples[i]; rp.position.set(X(v.x), -0.105, Z(v.y) + 0.05); const ph = (T * 0.8) % 1; rp.scale.setScalar(0.7 + ph * 0.6); rp.material.opacity = onW ? 0.5 * (1 - ph) : 0; });
    waterTex.offset.x = (T * 0.04) % 1; waterTex.offset.y = Math.sin(T * 0.5) * 0.02;
    placeCam(dt); renderer.render(scene, camera); }
  function poke(r, c) { const o = pokeable[r * C + c]; if (o) o.userData.poke = 1; }
  return { build, resize, tileAt, toScreen, render, poke, scrollFrom, get scrolling() { return focus > 0; } };
}
