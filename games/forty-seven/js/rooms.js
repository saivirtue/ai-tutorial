// 每一個地方長什麼樣子。東西的說明文字在 data.js
import { THREE, Build, PAINT, GLOW, scene, flames, motes, hemi, sun, setLamps, dispose, tintable, clock, rand, ash, A } from './world.js';
import { prop } from './actors.js';

// ---------- 常用的東西 ----------
const STONE = '#6c6878', WOOD = '#8c6040', DARK = '#4c3428', IRON = '#5c6068', SNOW = '#e8eef8', BRICK = '#a05c44';
function decal(text, w, h, o = {}) { // 刻在牆上、畫在地上的字
  const c = document.createElement('canvas'), k = 128; c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.fillStyle = o.color || '#f0e0c8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const L = text.split('\n'); L.forEach((t, i) => { g.save(); g.translate(c.width / 2, c.height * (i + 0.5) / L.length); g.rotate((o.tilt || 0) * (i % 2 ? -1 : 1)); g.font = `700 ${(o.size || 0.5) * k * (o.sizes ? o.sizes[i] : 1)}px "Kaiti TC","BiauKai","DFKai-SB","Noto Serif TC","Noto Serif CJK TC","Songti TC",serif`; g.fillText(t, 0, 0); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: o.alpha || 0.85 }));
}
function tally(n) { const c = document.createElement('canvas'); c.width = 512; c.height = 200; const g = c.getContext('2d'); g.strokeStyle = '#f0dcc0'; g.lineWidth = 6; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const q = Math.floor(i / 5), r = Math.floor(q / 4), x = 24 + (q % 4) * 124, y = 14 + r * 92; g.beginPath(); if (i % 5 === 4) { g.moveTo(x - 10, y + 56); g.lineTo(x + 84, y + 14); } else { const X = x + (i % 5) * 20 + rand(-2, 2); g.moveTo(X, y); g.lineTo(X + rand(-3, 3), y + 68); } g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.0), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.85 })); }
const bookC = ['#a84838', '#c88c3c', '#5c7c4c', '#3c5c80', '#7c4c70', '#c8b490', '#48605c', '#8c3c4c', '#d0a060', '#50486c'];
function shelf(b, x, z, ry, w = 3, h = 4.4, fill = 0.92) { b.at(x, 0, z, ry, () => {
  b.box(w, h, 0.12, DARK, 0, 0, -0.34); b.box(0.14, h, 0.8, WOOD, -w / 2, 0, 0); b.box(0.14, h, 0.8, WOOD, w / 2, 0, 0); b.box(w + 0.3, 0.16, 0.95, WOOD, 0, h, 0);
  const rows = Math.floor(h / 0.86); for (let r = 0; r < rows; r++) { const y = 0.12 + r * 0.86; b.box(w, 0.1, 0.78, WOOD, 0, y - 0.1, 0); let X = -w / 2 + 0.14; while (X < w / 2 - 0.2) { const t = rand(0.1, 0.2), H = rand(0.46, 0.68); if (Math.random() < fill) b.box(t, H, 0.5, bookC[Math.floor(rand(0, bookC.length))], X + t / 2, y, 0.02, 0, 0, Math.random() < 0.1 ? 0.18 : 0); X += t + 0.02; } } }); }
function pile(b, x, z, n) { for (let i = 0; i < n; i++) b.box(rand(0.45, 0.62), 0.13, rand(0.34, 0.46), bookC[Math.floor(rand(0, bookC.length))], x + rand(-0.05, 0.05), i * 0.13, z + rand(-0.05, 0.05), rand(-0.5, 0.5)); }
function house(b, x, z, ry, w, d, h, col, roof, g, o = {}) { b.at(x, 0, z, ry, () => { b.box(w, h, d, col); b.box(w + 0.1, 0.4, d + 0.1, STONE); for (const s of [-1, 1]) b.box(0.16, h, 0.16, DARK, s * w / 2, 0, d / 2); b.box(w, 0.16, 0.1, DARK, 0, h * 0.55, d / 2 + 0.02); b.roof(w + 0.8, h * 0.8, d + 0.8, roof, 0, h, 0); b.roof(w + 0.95, h * 0.8, d + 0.95, SNOW, 0, h + 0.16, 0); b.box(0.9, 1.7, 0.1, DARK, o.door ?? -0.6, 0, d / 2 + 0.02); b.box(0.5, 1.6, 0.5, STONE, w * 0.28, h + h * 0.35, -d * 0.2); b.box(0.6, 0.12, 0.6, SNOW, w * 0.28, h + h * 0.35 + 1.6, -d * 0.2); });
  g.at(x, 0, z, ry, () => { const X = o.win ?? w * 0.24; g.box(0.7, 0.7, 0.08, '#ffc468', X, h * 0.3, d / 2 + 0.03); if (w > 4) g.box(0.6, 0.6, 0.08, '#ffb050', 0, h + 0.3, d / 2 + 0.42); }); b.at(x, 0, z, ry, () => { const X = o.win ?? w * 0.24; b.box(0.06, 0.7, 0.1, DARK, X, h * 0.3, d / 2 + 0.06); b.box(0.7, 0.06, 0.1, DARK, X, h * 0.3 + 0.33, d / 2 + 0.06); }); }
function pine(b, x, z, s) { b.cyl(0.14 * s, 0.7 * s, DARK, x, 0, z, { seg: 6 }); for (let i = 0; i < 3; i++) { b.cyl((1.05 - i * 0.26) * s, 1.15 * s, '#3c5c54', x, (0.5 + i * 0.7) * s, z, { top: 0.02, seg: 7, ry: i }); b.cyl((0.8 - i * 0.22) * s, 0.66 * s, SNOW, x, (1.02 + i * 0.7) * s, z, { top: 0.02, seg: 7, ry: i }); } }
function anvil(b, x, z, ry = 0) { b.at(x, 0, z, ry, () => { b.cyl(0.42, 0.6, '#7c5438', 0, 0, 0, { seg: 9 }); b.box(0.42, 0.2, 0.34, IRON, 0, 0.6, 0); b.box(0.3, 0.16, 0.26, IRON, 0, 0.8, 0); b.box(0.9, 0.24, 0.36, '#74787f', 0, 0.94, 0); b.cyl(0.13, 0.4, '#74787f', 0.6, 0.87, 0, { top: 0.1, seg: 7, rz: -1.57 }); }); }
function bed(b, x, z, ry, c1, c2) { b.at(x, 0, z, ry, () => { b.box(1.5, 0.34, 2.5, WOOD, 0, 0.1, 0); b.box(1.6, 1.0, 0.14, WOOD, 0, 0, -1.25); b.box(1.6, 0.6, 0.14, WOOD, 0, 0, 1.25); b.box(1.36, 0.2, 2.3, '#f0ece4', 0, 0.42, 0); b.box(0.9, 0.18, 0.5, '#fcf8f0', 0, 0.6, -0.86, 0.06); if (c1) { b.box(1.44, 0.2, 1.5, c1, 0, 0.52, 0.42); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) b.box(0.46, 0.02, 0.46, c2, (i - 1) * 0.47, 0.72, 0.42 + (j - 1) * 0.47); } }); }
function fence(b, x0, z0, x1, z1) { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.1)), ry = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, L = Math.hypot(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) b.box(0.14, 1.0, 0.14, DARK, x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, rand(-0.2, 0.2)); for (const y of [0.35, 0.72]) b.box(L, 0.1, 0.07, WOOD, (x0 + x1) / 2, y, (z0 + z1) / 2, ry); }
function rubble(b, x, z, n, c = STONE) { for (let i = 0; i < n; i++) b.rock(rand(0.12, 0.42), c, x + rand(-0.8, 0.8), 0.08, z + rand(-0.6, 0.6)); }
function sheetLine(b, x0, z0, x1, z1, cols, y = 2.5) { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2; b.cyl(0.07, y + 0.1, DARK, x0, 0, z0, { seg: 6 }); b.cyl(0.07, y + 0.1, DARK, x1, 0, z1, { seg: 6 }); b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry, () => { b.box(L, 0.03, 0.03, '#d8ccb4', 0, y, 0); const w = L / cols.length; cols.forEach((c, i) => { const h = rand(0.9, 1.5); b.box(w * 0.78, h, 0.05, c, -L / 2 + w * (i + 0.5), y - h, 0, 0, rand(-0.06, 0.06)); }); }); }

// 房間前面、鏡頭這一側：地板多鋪一段，畫面下面才不會突然斷掉
function apron(b, f, x0, x1, z0) { for (let z = z0; z < z0 + 11; z += 4) for (let x = x0; x < x1 + 0.1; x += 4) b.kit(Math.random() < 0.22 ? f[1] : f[0], x, -0.05, z, Math.floor(rand(0, 4)) * Math.PI / 2); }
// 一間地下的石室：地板、牆、門。doors：[哪一面, 位置]
function shell(R, o) {
  const { b } = R, [x0, x1, z0, z1] = o.box, f = o.floor || ['floor_tile_large', 'floor_tile_large_rocks'];
  for (let x = x0 + 2; x < x1 + 1.9; x += 4) for (let z = z0 + 2; z < z1 + 1.9; z += 4) b.kit(Math.random() < 0.22 ? f[1] : f[0], x, -0.05, z, Math.floor(rand(0, 4)) * Math.PI / 2);
  apron(b, f, x0 - 2, x1 + 2, z1 + 2);
  const wall = (x, z, ry) => b.kit(Math.random() < 0.2 ? 'wall_cracked' : 'wall', x, 0, z, ry), gap = (side, p) => (o.doors || []).find(d => d[0] === side && Math.abs(d[1] - p) < 1.9);
  const hole = (x, z, ry) => b.at(x, 0, z, ry, () => { for (const s of [-1, 1]) b.box(0.7, 3.3, 1.1, STONE, s * 1.65, 0, 0); b.box(4, 0.8, 1.1, STONE, 0, 3.2, 0); b.box(2.9, 0.3, 1.25, '#7c7888', 0, 2.95, 0); b.box(2.6, 3.0, 0.1, '#0c0a10', 0, 0, -1.5); });
  for (let x = x0 + 2; x < x1 + 1.9; x += 4) (gap('back', x) ? hole : wall)(x, z0 - 0.5, 0);
  for (let z = z0 + 2; z < z1 - 1; z += 4) { (gap('left', z) ? hole : wall)(x0 - 0.5, z, Math.PI / 2); (gap('right', z) ? hole : wall)(x1 + 0.5, z, -Math.PI / 2); }
  R.area = [x0 + 0.7, x1 - 0.7, z0 + 0.7, z1 - 0.4];
}
const torchAt = (R, x, y, z, ry, k) => { R.b.kit('torch_mounted', x, y, z, ry); R.f.push([x + Math.sin(ry) * 0.45, y + 0.55, z + Math.cos(ry) * 0.45, 0.5, 0.85]); };

// ---------- 地方 ----------
// exits：to、位置、朝哪邊走出去、字；poi：可以看的東西（at 東西在哪、y 記號多高、st 大家站哪）；lamps：燈
export const ROOMS = {
  village: { n: '燈芯村', theme: 'snow', at: [0, 5.2], build(R) {
    const { b, g } = R; b.cyl(26, 0.4, SNOW, 0, -0.42, 0, { seg: 30 }); for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), r = rand(8, 17); b.ball(rand(0.6, 1.8), SNOW, Math.cos(a) * r, -0.3, Math.sin(a) * r - 2, 0.35); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; b.box(0.62, 0.05, 0.5, '#8c8894', Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6, -a); if (i % 2) b.box(0.7, 0.05, 0.55, '#7c7886', Math.cos(a) * 3.3, 0, Math.sin(a) * 3.3, -a + 0.1); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; b.box(0.86, 0.95, 0.5, i % 2 ? '#7c7888' : '#6c6878', Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45, -a + 1.57); b.box(0.8, 0.12, 0.56, SNOW, Math.cos(a) * 1.45, 0.95, Math.sin(a) * 1.45, -a + 1.57); }
    b.cyl(1.2, 0.1, '#2c1810', 0, 0.02, 0); g.cyl(1.1, 0.06, '#ff7828', 0, 0.12, 0); for (const s of [-1, 1]) b.box(0.2, 3, 0.2, WOOD, s * 1.7, 0, 0); b.cyl(0.12, 3.6, WOOD, 0, 1.0, 0, { rz: 1.57 }); b.box(0.05, 1.3, 0.05, '#d8c49c', 0.3, 1.5, 0); b.roof(4.4, 0.9, 2.2, DARK, 0, 3, 0); b.roof(4.6, 0.9, 2.3, SNOW, 0, 3.14, 0);
    R.f.push([0, 0.1, 0, 1.6, 1.9], [0.4, 0.1, 0.3, 1.1, 1.3], [-0.45, 0.1, 0.2, 1.0, 1.2]);
    house(b, -6.4, -7.6, 0.45, 4.6, 3.6, 2.6, '#c89c70', '#7c4c3c', g); house(b, 0.2, -10, 0, 5.2, 3.8, 3.0, '#b87c58', '#5c4c5c', g, { door: -1.2, win: 1.1 }); house(b, 6.6, -7.4, -0.5, 4.4, 3.6, 2.5, '#a8a090', '#54606c', g); house(b, -9.6, -0.6, 1.2, 4.2, 3.4, 2.4, '#b89880', '#6c4c44', g); house(b, 9.8, -0.4, -1.2, 4.2, 3.4, 2.4, '#c0a888', '#4c5c5c', g);
    for (const [x, z, s] of [[-3.4, -8.6, 1.3], [3.7, -9.2, 1.5], [-10, -6, 1.6], [10.4, -5.4, 1.5], [-12, 3, 1.4], [12.4, 3.4, 1.5], [-3, -14, 2], [4, -14.5, 2.2], [9, -12, 2], [-9, -12, 2]]) pine(b, x, z, s);
    // 做箭的長凳、豆子盆、洗衣盆、酒桶、鐵砧
    b.box(1.7, 0.12, 0.6, WOOD, 4.7, 0.5, -1.7, -0.5); b.box(0.12, 0.5, 0.5, DARK, 4.1, 0, -1.4, -0.5); b.box(0.12, 0.5, 0.5, DARK, 5.3, 0, -2.0, -0.5); for (let i = 0; i < 5; i++) b.cyl(0.02, 0.9, '#c8a070', 4.4 + i * 0.16, 0.66, -1.62 - i * 0.08, { rx: 1.57, seg: 5 });
    for (let i = 0; i < 4; i++) { b.cyl(0.26, 0.34, '#b06c48', -4.9 + i * 0.66, 0, 2.6 + i * 0.12, { top: 1.2, seg: 8 }); b.cyl(0.24, 0.05, DARK, -4.9 + i * 0.66, 0.32, 2.6 + i * 0.12, { seg: 8 }); for (let j = 0; j < 3; j++) b.ball(0.1, '#6cb058', -4.9 + i * 0.66 + rand(-0.12, 0.12), rand(0.46, 0.7), 2.6 + i * 0.12 + rand(-0.1, 0.1)); }
    b.cyl(0.7, 0.5, WOOD, -5, 0, -2.4, { top: 1.12, seg: 12 }); b.cyl(0.66, 0.05, '#9cc0d8', -5, 0.42, -2.4, { seg: 12 }); sheetLine(b, -6.8, -3.9, -3.6, -4.6, ['#f0a0b0', '#e8e4dc', '#5c88b8']);
    b.kit('barrel_large', 3.2, 0, -6.6, 0, 0.62).kit('barrel_large', 4.3, 0, -6.3, 0.5, 0.55); anvil(b, 4.4, 2.5, 0.4); b.kit('box_large', -2.4, 0, -6.9, 0.3, 0.6);
    b.cyl(0.36, 0.44, '#7c5438', 1.5, 0, 3.4, { seg: 8 }); b.cyl(0.36, 0.44, '#7c5438', -2.6, 0, -2.4, { seg: 8 });
    R.block(0, 0, 1.9).block(4.7, -1.7, 0.8).block(-3.9, 2.8, 1.2).block(-5, -2.4, 0.8).block(4.4, 2.5, 0.7).block(3.7, -6.4, 1.1).block(-2.4, -6.9, 0.7).block(1.5, 3.4, 0.35).block(-2.6, -2.4, 0.35).block(-5.2, -4.3, 1.3);
    R.area = [-6.6, 6.6, -6.4, 7.4]; R.lamps = [{ x: 0, y: 2.2, z: 0.4, k: 46, r: 15, c: 0xff9040 }, { x: -4.6, y: 2.6, z: -4.6, k: 12, r: 8, c: 0xffb060 }, { x: 4.8, y: 2.6, z: -4.6, k: 12, r: 8, c: 0xffb060 }];
    R.exits = [{ to: 'hall', x: 0, z: 2.5, y: 1.1, t: '下井' }]; R.motes = [[190, [11, 12, 12], 0xffffff, 1.0, -1, 0.9], [30, [1.4, 5, 1.4], 0xff9040, 0.8, 1, 1.4]];
  } },

  hall: { n: '石階', theme: 'stone', at: [0, 4], build(R) {
    const { b, g } = R; shell(R, { box: [-6, 6, -8, 8], doors: [['left', 0], ['right', 6], ['back', -4]] });
    // 往井口的石階：沿著右邊的牆往上
    for (let i = 0; i < 20; i++) b.box(2.7, 0.24 * (i + 1), 0.5, i % 2 ? '#7c7888' : '#726e7e', 4.55, 0, 2.6 - i * 0.5); b.box(0.24, 1.0, 10.2, STONE, 3.1, 0, -2.2); for (let i = 0; i < 6; i++) b.box(0.3, 1.0 + i * 0.8, 0.3, '#7c7888', 3.1, 0, 2.2 - i * 1.7); for (let i = 0; i < 5; i++) b.box(0.12, 0.12, 1.9, WOOD, 3.1, 1.5 + i * 0.8, 1.3 - i * 1.7, 0, 0.44);
    g.box(2.4, 3, 0.1, '#7088b8', 4.5, 4.7, -8.6); for (let i = 0; i < 9; i++) b.ball(rand(0.1, 0.3), SNOW, 4.6 + rand(-1.1, 1.1), 4.1 - i * 0.24 + 0.55, -6.6 + i * 0.5, 0.35);
    b.kit('barrel_small_stack', -5, 0, 5.6, 0.4, 0.8).kit('crates_stacked', 1.0, 0, -5.4, 0.2, 0.6); rubble(b, 1.8, 4.6, 5); rubble(b, 2.2, -7.0, 3);
    b.cyl(0.8, 0.03, '#5c5868', -3.2, 0, -4.9, { seg: 12 }); // 守門的人踩凹的石頭
    for (let i = 0; i < 9; i++) b.rock(0.09, '#c08850', 4.5 + rand(-0.9, 0.9), 0.3 + 0.24 * 8, -1.6 + rand(-0.2, 0.2)); // 階梯上的麵包屑
    const w = decal('不要再點火了\n我數到四十六\n米拉，爸爸在後面', 4.6, 2.6, { size: 0.58, sizes: [1, 0.6, 0.92], tilt: 0.04 }); w.position.set(0.55, 2.0, -7.94); R.add(w);
    torchAt(R, -5.9, 1.9, 4, Math.PI / 2); torchAt(R, -1.9, 2.0, -7.95, 0); torchAt(R, 5.9, 2.2, 3.7, -Math.PI / 2);
    R.rect(3, -8, 6, 2.2).block(-5, 5.6, 1.1).block(1.0, -5.4, 0.8).block(1.8, 4.6, 0.6);
    R.stairs = [3.25, 5.9, 2.9, -7.2, 4.8]; // x0,x1,起點z,終點z,高
    R.lamps = [{ x: -5, y: 3, z: 4, k: 20, r: 11 }, { x: -1.9, y: 3, z: -6.8, k: 22, r: 12 }, { x: 4.4, y: 6.6, z: -6, k: 16, r: 9, c: 0x90b0ff }];
    R.exits = [{ to: 'village', x: 4.55, z: -4.6, y: 4.0, wx: 3.6, wz: 3.8, t: '回井口' }, { to: 'bakery', x: -5.2, z: 0, t: '麵包店', side: 'l' }, { to: 'tavern', x: 5.2, z: 6, t: '酒館', side: 'r' }, { to: 'library', x: -4, z: -7.1, t: '書庫' }];
    R.poi = { wall: { at: [0.5, -7.4], y: 2.5, st: [0.4, -6.9] }, crumbs: { at: [4.5, -1.5], y: 2.9, st: [2.4, 3.2] } }; R.motes = [[26, [6, 5, 8], 0xffb070, 0.5, 1, 0.4]];
  } },

  bakery: { n: '麵包店', theme: 'warm', at: [3.6, 3.4], build(R) {
    const { b, g } = R; shell(R, { box: [-6, 6, -8, 6], doors: [['right', 0]], floor: ['floor_dirt_large', 'floor_dirt_large'] });
    // 磚頭烤爐
    b.at(-3.2, 0, -5.9, 0, () => { b.cyl(2.0, 1.0, BRICK, 0, 0, 0, { seg: 14 }); b.ball(1.95, '#b46c50', 0, 1.1, 0, 0.85); for (let i = 0; i < 12; i++) b.box(0.5, 0.26, 0.2, i % 2 ? '#8c4c38' : '#bc7858', Math.cos(i / 11 * 3.14) * 0.98, 1.05 + Math.sin(i / 11 * 3.14) * 0.86, 1.78, 0, 0, i / 11 * 3.14 + 1.57); b.box(1.6, 1.1, 0.3, '#1c0c08', 0, 0.9, 1.62); b.box(2.6, 0.18, 0.8, STONE, 0, 0.86, 1.95); b.box(0.9, 3.4, 0.9, BRICK, 0, 2.2, -0.9); }); g.box(1.3, 0.12, 0.2, '#ff7828', -3.2, 0.98, -4.12); R.f.push([-3.4, 1.0, -4.1, 0.7, 0.7], [-2.9, 1.0, -4.1, 0.6, 0.55]);
    b.box(3.4, 0.16, 1.5, '#a87848', 0, 0.98, -1.4); for (const [x, z] of [[-1.5, -2], [1.5, -2], [-1.5, -0.85], [1.5, -0.85]]) b.box(0.16, 1, 0.16, DARK, x, 0, z); b.cyl(0.5, 0.02, '#f8f0e0', 0, 1.14, -1.4); // 桌子
    for (let i = 0; i < 4; i++) b.ball(0.3, '#e8b070', 0.86 + (i % 2) * 0.56, 1.3, -1.8 + Math.floor(i / 2) * 0.62, 0.95); // 膨膨的白麵包
    b.at(2.6, 0, -7.4, 0, () => { b.box(3.4, 0.12, 0.8, WOOD, 0, 1.2, 0); b.box(3.4, 0.12, 0.8, WOOD, 0, 2.2, 0); b.box(3.4, 0.12, 0.8, WOOD, 0, 0.4, 0); for (const s of [-1, 1]) b.box(0.12, 2.6, 0.8, DARK, s * 1.7, 0, 0); for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) if (Math.random() < 0.85) b.ball(0.26, pick2(['#e8b070', '#f0c080', '#dca468']), -1.3 + i * 0.65, 0.74 + r * 0.95 - (r ? 0.04 : 0), 0.05, 0.9); });
    b.box(1.5, 0.08, 0.1, DARK, -5.9, 2.6, -1.6, 1.57); for (const [z, h, c] of [[-2.0, 1.5, '#f0ece0'], [-1.2, 1.1, '#e8d8b8']]) { b.box(0.06, h, 0.62, c, -5.78, 2.5 - h, z); b.box(0.07, 0.3, 0.3, '#c8b898', -5.76, 2.5 - h * 0.65, z); } // 兩條圍裙：大的、小的
    for (const [x, z] of [[4.8, -4.6], [5.1, -3.5], [4.2, -4.0]]) { b.ball(0.6, '#d8c8a4', x, 0.48, z, 0.95); b.ball(0.16, '#a88860', x, 1.12, z); } b.cyl(0.32, 0.5, WOOD, -2.6, 0, 0.4, { seg: 8 }); b.kit('crates_stacked', -4.8, 0, 3.6, 0.3, 0.6);
    b.cyl(0.42, 0.56, WOOD, 4.7, 0, 3.8, { top: 1.1 }); b.cyl(0.04, 1.8, WOOD, 4.7, 0.2, 3.8, { rx: 0.2 }); torchAt(R, 5.9, 2.0, 3.6, -Math.PI / 2);
    R.block(-3.2, -5.9, 2.3).rect(-1.9, -2.3, 1.9, -0.6).rect(0.8, -8, 4.4, -6.8).block(4.7, -4.1, 1.1).block(-2.6, 0.4, 0.4).block(-4.8, 3.6, 0.9).block(4.7, 3.8, 0.5);
    R.lamps = [{ x: -3.2, y: 1.6, z: -3, k: 34, r: 13, c: 0xff8030 }, { x: 5, y: 3, z: 3, k: 14, r: 9 }]; R.exits = [{ to: 'hall', x: 5.2, z: 0, t: '石階', side: 'r' }]; R.poi = { loaves: { at: [1.1, -1.5], y: 2.0, st: [1.1, -0.2] }, oven: { at: [-3.0, -3.8], y: 2.0, st: [-3.0, -3.0] }, aprons: { at: [-5.6, -1.6], y: 2.2, st: [-4.7, -1.5] }, stool: { at: [-2.6, 0.4], y: 0.9, st: [-2.6, 1.2] } }; R.motes = [[30, [5, 5, 6], 0xffd8a0, 0.45, 1, 0.3]];
  } },

  tavern: { n: '酒館', theme: 'warm', at: [-3.6, 3.6], build(R) {
    const { b, g } = R; shell(R, { box: [-6, 6, -8, 6], doors: [['left', 0]] });
    b.box(5.2, 0.14, 1.0, '#b0804c', 2.8, 1.2, -5.4); b.box(5.0, 1.2, 0.7, WOOD, 2.8, 0, -5.4); for (let i = 0; i < 5; i++) b.box(0.08, 1.1, 0.74, DARK, 0.8 + i, 0.05, -5.4); for (let i = 0; i < 3; i++) b.kit('keg', 1.1 + i * 1.7, 0.1, -7.2, 0, 0.8); for (let i = 0; i < 7; i++) b.cyl(0.12, 0.42, pick2(['#5c8c5c', '#8c4c3c', '#c89c4c']), 0.7 + i * 0.6, 1.34, -5.6, { top: 0.6, seg: 7 });
    // 壁爐
    b.at(-3.4, 0, -7.3, 0, () => { b.box(3.4, 3.0, 1.2, STONE, 0, 0, 0); b.box(1.9, 1.5, 0.4, '#140a08', 0, 0.1, 0.5); b.box(3.7, 0.24, 1.5, WOOD, 0, 2.1, 0.1); b.box(2.0, 2, 1, STONE, 0, 3, -0.1); for (let i = 0; i < 3; i++) b.cyl(0.13, 1.3, '#6c4430', 0, 0.18 + i * 0.12, 0.55, { rz: 1.57, seg: 7 }); b.cyl(0.14, 0.3, '#c89c4c', -1.1, 2.34, 0.2, { seg: 8 }); b.cyl(0.12, 0.3, '#8c4c3c', 0.9, 2.34, 0.2, { seg: 8 }); }); R.f.push([-3.4, 0.35, -6.6, 1.2, 1.3], [-3.8, 0.35, -6.6, 0.8, 0.9], [-3.0, 0.35, -6.6, 0.8, 0.9]);
    const tb = (x, z, s = 1) => { b.cyl(0.95 * s, 0.12, '#a87848', x, 0.86, z, { seg: 12 }); b.cyl(0.16, 0.86, DARK, x, 0, z, { seg: 7 }); b.cyl(0.5, 0.08, DARK, x, 0, z, { seg: 8 }); }, ch = (x, z, ry, big) => b.at(x, 0, z, ry, () => { const s = big ? 1.3 : 1; b.box(0.72 * s, 0.12, 0.72 * s, big ? '#a84c3c' : WOOD, 0, 0.5, 0); b.box(0.72 * s, 0.9 * s, 0.1, big ? '#8c3c30' : WOOD, 0, 0.6, -0.34 * s); for (const X of [-1, 1]) for (const Z of [-1, 1]) b.box(0.1, 0.5, 0.1, DARK, X * 0.28 * s, 0, Z * 0.28 * s); });
    tb(3.9, -0.6); ch(3.9, -2.0, 0, 1); b.at(3.5, 0.98, -0.5, 0, () => { b.cyl(0.13, 0.24, '#c89c4c'); b.cyl(0.11, 0.03, '#fff4d0', 0, 0.23); }); b.at(4.3, 0.98, -0.3, 0, () => b.cyl(0.13, 0.24, '#8c6c40'));
    tb(-3.9, 2.6, 0.9); ch(-4.9, 3.4, 2.2); ch(-3.0, 3.4, -2.4); b.kit('barrel_large', 5.1, 0, 4.7, 0, 0.6); b.kit('barrel_small_stack', 5.2, 0, -3.6, 0.6, 0.7);
    b.box(0.1, 1.0, 1.7, DARK, 5.92, 1.9, 1.7); const t = tally(37); t.position.set(5.8, 2.35, 1.6); t.rotation.y = -Math.PI / 2; R.add(t); b.box(1.6, 0.9, 0.08, DARK, 2.8, 3.0, -7.9); const s = decal('燈芯', 1.4, 0.8, { size: 0.55, color: '#f0c878' }); s.position.set(2.8, 3.45, -7.82); R.add(s);
    torchAt(R, 5.9, 2.2, -1.4, -Math.PI / 2); torchAt(R, -5.9, 2.2, 3.8, Math.PI / 2);
    R.rect(0.1, -8, 6, -4.8).rect(-5.3, -8, -1.5, -6.5).block(3.9, -0.6, 1.1).block(3.9, -2.0, 0.6).block(-3.9, 2.6, 1.0).block(-4.9, 3.4, 0.5).block(-3, 3.4, 0.5).block(5.1, 4.7, 0.7).block(5.2, -3.6, 0.8);
    R.lamps = [{ x: -3.4, y: 1.6, z: -5.2, k: 34, r: 13, c: 0xff8030 }, { x: 4.8, y: 3, z: -0.6, k: 18, r: 9 }, { x: -5, y: 3, z: 3.4, k: 10, r: 8 }]; R.exits = [{ to: 'hall', x: -5.2, z: 0, t: '石階', side: 'l' }]; R.poi = { chair: { at: [3.9, -2.0], y: 2.0, st: [2.4, 0.6] }, tally: { at: [5.6, 1.6], y: 2.6, st: [4.7, 1.8] }, cups: { at: [3.9, -0.4], y: 1.5, st: [3.7, 1.1] } }; R.motes = [[30, [5, 5, 6], 0xffb070, 0.45, 1, 0.35]];
  } },

  library: { n: '書庫', theme: 'cool', at: [-3, 5.6], build(R) {
    const { b, g } = R; shell(R, { box: [-6, 6, -10, 8], doors: [['left', 0], ['back', -4]], floor: ['floor_tile_large', 'floor_tile_large'] });
    for (let i = 0; i < 2; i++) shelf(b, 0.4 + i * 3.5, -9.3, 0, 3.3, 5.4); for (let i = 0; i < 3; i++) shelf(b, 5.4, -6.4 + i * 3.5, -Math.PI / 2, 3.3, 5.2); shelf(b, -5.4, -5.6, Math.PI / 2, 3.2, 5.2); shelf(b, -5.4, 4.4, Math.PI / 2, 3.2, 5.0); shelf(b, 5.4, 4.6, -Math.PI / 2, 3.3, 5.0);
    shelf(b, 0.2, -5.4, 0.1, 3.0, 3.6, 0.85); // 站在中間的書架
    for (const [x, z, n] of [[-4.3, 2.0, 5], [2.3, 6.3, 4], [-1.6, 6.8, 7], [4.2, 1.9, 3], [-2.0, -8.6, 8], [1.6, -3.4, 4], [-4.4, 6.6, 3], [4.4, -7.7, 6], [0.4, 6.9, 3]]) pile(b, x, z, n);
    b.at(4.5, 0, -1.2, 0.5, () => { for (const s of [-1, 1]) b.box(0.1, 4.4, 0.1, WOOD, s * 0.35, 0, 0, 0, -0.22); for (let i = 0; i < 9; i++) b.box(0.7, 0.07, 0.07, WOOD, 0, 0.35 + i * 0.45, -0.08 - i * 0.1); });
    // 名冊的架子
    b.at(-2.4, 0, -2.4, 0, () => { b.box(0.9, 0.14, 0.8, DARK, 0, 0, 0); b.box(0.3, 1.1, 0.3, WOOD, 0, 0.1, 0); b.box(1.5, 0.1, 1.0, WOOD, 0, 1.2, 0, 0, 0.35); b.box(1.3, 0.12, 0.8, '#6c2c28', 0, 1.28, 0.02, 0, 0.35); b.box(1.2, 0.08, 0.72, '#f0e4cc', 0, 1.38, 0.03, 0, 0.35); });
    b.cyl(1.7, 0.04, '#8c3c44', 2.5, 0, 3.4, { seg: 18 }); b.cyl(1.4, 0.05, '#c88c5c', 2.5, 0, 3.4, { seg: 18 }); b.cyl(0.3, 0.36, WOOD, 3.4, 0.04, 3.9, { seg: 8 }); // 地毯、小凳子
    b.kit('candle_triple', 3.7, 0, 2.5, 0, 0.9).kit('candle_triple', -3.6, 0, -2.6, 0, 0.9); for (const [x, z] of [[3.7, 2.5], [-3.6, -2.6]]) for (const [dx, dz] of [[0, 0], [0.18, 0.1], [-0.16, 0.1]]) R.f.push([x + dx, 0.62, z + dz, 0.18, 0.32]);
    R.rect(-1.5, -10, 6, -8.6).rect(4.7, -10, 6, 6.6).rect(-6, -7.4, -4.8, -3.8).rect(-6, 2.6, -4.8, 6.2).rect(-1.5, -6, 1.9, -4.8).block(-2.4, -2.4, 0.9).block(3.4, 3.9, 0.35).block(3.7, 2.5, 0.35).block(-3.6, -2.6, 0.35).block(4.3, -1.2, 0.5).block(-1.6, 6.8, 0.5).block(2.3, 6.3, 0.4).block(-4.3, 2, 0.4).block(-2, -8.6, 0.45).block(1.6, -3.4, 0.4);
    R.lamps = [{ x: 3.4, y: 2, z: 3, k: 20, r: 9, c: 0xffb868 }, { x: -3.2, y: 2.2, z: -1.6, k: 20, r: 9, c: 0xffb868 }, { x: 0, y: 5, z: -7, k: 18, r: 12, c: 0x7090d8 }];
    R.exits = [{ to: 'hall', x: -2.6, z: 7, y: 0.4, t: '石階' }, { to: 'yard', x: -5.2, z: 0, t: '院子', side: 'l' }, { to: 'gate', x: -4, z: -9.1, t: '往下' }]; R.poi = { reg: { at: [-2.4, -2.3], y: 2.0, st: [-2.0, -1.0] }, shelf: { at: [0.4, -4.9], y: 2.6, st: [0.4, -4.2] }, stool: { at: [3.4, 3.9], y: 0.9, st: [2.9, 4.8] } }; R.motes = [[34, [5, 5, 8], 0xc8d8ff, 0.4, 1, 0.15]];
  } },

  yard: { n: '院子', theme: 'dusk', at: [4, 3.6], build(R) {
    const { b, g } = R; apron(b, ['floor_dirt_large', 'floor_dirt_large_rocky'], -10, 10, 8); for (let x = -6; x <= 6; x += 4) for (let z = -8; z <= 6; z += 4) b.kit(Math.random() < 0.3 ? 'floor_dirt_large_rocky' : 'floor_dirt_large', x, -0.05, z, Math.floor(rand(0, 4)) * 1.5708);
    for (let i = 0; i < 26; i++) { const t = i / 25 * 3.4 - 0.13, r = 11.6; b.rock(rand(1.3, 2.4), pick2(['#5c5868', '#66606c', '#54505e']), Math.cos(t) * -r * 0.8, rand(0.2, 1.6), -Math.sin(t) * r + 1.4, rand(0.8, 1.5)); } for (const [x, z] of [[-8.2, 3.4], [-8.4, 6.4], [8.4, 6.2], [-8.0, 0.8]]) b.rock(1.7, '#5c5868', x, 0.4, z, 1);
    b.at(7.0, 0, 0, -1.57, () => { for (const s of [-1, 1]) b.box(0.6, 3.2, 1, STONE, s * 1.6, 0, 0); b.box(3.8, 0.7, 1, STONE, 0, 3.1, 0); b.box(2.6, 3.1, 0.1, '#0c0a10', 0, 0, -0.9); });
    // 箭靶
    for (const x of [-3.2, -0.4, 2.4]) b.at(x, 0, -7.4, 0, () => { for (const s of [-1, 1]) b.box(0.12, 2.0, 0.12, WOOD, s * 0.5, 0, -0.2, 0, -0.14); ['#e8d8b0', '#c8503c', '#e8d8b0', '#c8503c'].forEach((c, i) => b.cyl(0.95 - i * 0.24, 0.14 + i * 0.02, c, 0, 1.35, 0, { rx: 1.42, seg: 16 })); for (let i = 0; i < 3; i++) b.cyl(0.03, 0.8, '#c8a070', rand(-0.5, 0.5), 1.2 + rand(-0.4, 0.4), 0.36, { rx: 1.5, seg: 5 }); });
    // 三個小孩高的草人，拿著小弓；第三個站得最歪
    for (const [i, x] of [[0, -3.2], [1, -0.9], [2, 1.5]]) b.at(x, 0, -3.4, i === 2 ? 0.5 : 0, () => { const t = i === 2 ? 0.2 : 0; b.box(0.1, 1.2, 0.1, WOOD, 0, 0, 0, 0, 0, t); b.cyl(0.3, 0.6, '#d8b868', -t * 1.0, 0.5, 0, { top: 0.7, seg: 8, rz: t }); b.ball(0.27, '#e4c880', -t * 1.5, 1.35, 0); b.box(0.96, 0.09, 0.09, WOOD, -t, 0.95, 0, 0, 0, t); b.cyl(0.3, 0.07, ['#5c88b8', '#c87c48', '#4c9c64'][i], -t * 1.7, 1.52, 0, { seg: 8 }); });
    b.box(0.1, 0.03, 8, '#e8dcc0', 4.7, 0.02, 0.6); b.box(0.1, 0.03, 8, '#e8dcc0', 3.2, 0.02, 0.6); b.box(1.5, 0.03, 0.14, '#e8dcc0', 3.95, 0.02, 4.4); // 跑道
    b.at(3.95, 0, -4.6, 0, () => { b.box(1.8, 1.5, 0.4, '#8c8494'); b.box(1.9, 0.14, 0.5, '#9c94a4', 0, 1.5, 0); for (let i = 0; i < 7; i++) b.box(0.16, 0.2, 0.02, '#e0d0b0', rand(-0.6, 0.6), rand(0.6, 1.2), 0.21, 0, 0, rand(-0.4, 0.4)); }); // 她每次都摸的牆
    b.box(4.4, 0.16, 2.4, '#5c4030', -3.4, 0, 3.7); for (let r = 0; r < 3; r++) b.box(4.0, 0.1, 0.36, '#6c4c38', -3.4, 0.14, 2.9 + r * 0.8); fence(b, -5.9, 5.1, -1.0, 5.1); fence(b, -5.9, 2.2, -5.9, 5.1); // 菜圃
    b.kit('barrel_large', -5.3, 0, 0.6, 0, 0.55); b.kit('candle_triple', -5.9, 0, -6.2, 0, 1.4); R.f.push([-5.9, 0.95, -6.2, 0.4, 0.8], [6.0, 2.4, -2.3, 0.5, 0.9]); b.cyl(0.08, 2.4, DARK, 6.0, 0, -2.3); b.cyl(0.2, 0.2, IRON, 6.0, 2.3, -2.3, { top: 1.4 });
    R.area = [-6.4, 6.4, -6.2, 5.6]; R.rect(-5.7, 2.4, -1.1, 5.4).block(-3.2, -3.4, 0.5).block(-0.9, -3.4, 0.5).block(1.6, -3.4, 0.5).rect(2.9, -5, 5, -4.2).block(-5.3, 0.6, 0.7).block(6, -2.3, 0.3);
    R.lamps = [{ x: 5.4, y: 3.4, z: -2, k: 24, r: 11 }, { x: -5.4, y: 2.6, z: -5.4, k: 18, r: 10 }, { x: -3.4, y: 3.2, z: 4.6, k: 14, r: 8, c: 0xffc890 }]; R.exits = [{ to: 'library', x: 5.9, z: 0, t: '書庫', side: 'r' }];
    R.poi = { dummy: { at: [1.6, -3.4], y: 2.0, st: [1.6, -2.4] }, wall: { at: [3.95, -4.4], y: 1.9, st: [2.6, -2.6] }, soil: { at: [-2.4, 3.5], y: 0.9, st: [-0.4, 3.3] } }; R.motes = [[30, [6, 5, 7], 0xffc880, 0.5, 1, 0.3]];
  } },

  gate: { n: '往下的路', theme: 'black', at: [0, 9], build(R, S) {
    const { b, g } = R; shell(R, { box: [-4, 4, -12, 12], doors: [], floor: ['floor_tile_large', 'floor_tile_large_rocks'] });
    b.box(8, 6.4, 0.9, '#4c4450', 0, 0, -11.9); for (const s of [-1, 1]) { b.box(2.0, 5.2, 0.4, '#6c5048', s * 1.05, 0, -11.35); for (let i = 0; i < 4; i++) b.box(2.0, 0.24, 0.16, IRON, s * 1.05, 0.5 + i * 1.3, -11.1); for (let i = 0; i < 8; i++) b.ball(0.11, '#8c9098', s * 1.05 + (i % 2 ? 0.7 : -0.7), 0.62 + Math.floor(i / 2) * 1.3, -11.0); b.box(0.9, 6.4, 1.4, '#5c5462', s * 2.6, 0, -11.4); } b.box(6.2, 1.2, 1.4, '#5c5462', 0, 5.2, -11.4); g.box(0.07, 5.0, 0.05, '#ff6820', 0, 0.1, -11.1); g.box(3.9, 0.07, 0.05, '#ff6820', 0, 0.03, -11.05);
    // 兩排燈柱：醒來的人借的燈
    const n = S ? S.lights : 0; for (let i = 0; i < 8; i++) { const x = i % 2 ? 2.9 : -2.9, z = 7 - Math.floor(i / 2) * 4; b.cyl(0.3, 0.2, STONE, x, 0, z, { seg: 8 }); b.cyl(0.09, 2.0, DARK, x, 0.1, z, { seg: 6 }); b.cyl(0.24, 0.12, IRON, x, 2.05, z, { seg: 8 }); b.cyl(0.24, 0.1, IRON, x, 2.6, z, { top: 0.4, seg: 8 }); if (i < n) { g.ball(0.17, '#ffd070', x, 2.38, z, 1.2); R.f.push([x, 2.2, z, 0.4, 0.7]); } else b.ball(0.15, '#4c4854', x, 2.36, z, 1.2); R.block(x, z, 0.4); }
    const lit = Math.min(4, Math.ceil(n / 2)); R.lamps = [0, 1, 2].filter(i => i < lit).map(i => ({ x: 0, y: 3, z: 7 - i * 4.6, k: 22, r: 11, c: 0xffb060 })); if (n >= 7) R.lamps.push({ x: 0, y: 3, z: -8.6, k: 26, r: 11, c: 0xff7030 });
    rubble(b, -2.6, -9.6, 5); rubble(b, 2.8, 3.2, 4); R.block(-2.6, -9.6, 0.8);
    R.exits = [{ to: 'library', x: 0, z: 11.0, y: 0.4, t: '書庫' }]; if (S && S.gateOpen) R.exits.push({ to: 'forge', x: 0, z: -10.4, t: '門裡面' }); R.motes = [[20, [3, 5, 11], 0xff7030, 0.5, 1, 0.4]];
  } },

  forge: { n: '火裡的打鐵舖', theme: 'fire', at: [0, 4.6], build(R) {
    const { b, g } = R; apron(b, ['floor_dirt_large_rocky', 'floor_dirt_large'], -10, 10, 8); for (let x = -6; x <= 6; x += 4) for (let z = -8; z <= 6; z += 4) b.kit('floor_dirt_large_rocky', x, -0.05, z, Math.floor(rand(0, 4)) * 1.5708);
    for (let i = 0; i < 9; i++) { const h = rand(2.6, 4.2); b.box(1.3, h, 0.24, i % 2 ? '#6c4430' : '#5c3828', -5.6 + i * 1.38, 0, -7.6, 0, 0, rand(-0.02, 0.02)); g.box(1.2, 0.07, 0.26, '#ff6420', -5.6 + i * 1.38, h, -7.6, 0, 0, rand(-0.12, 0.12)); } for (let i = 0; i < 6; i++) { const h = rand(1.6, 3.8); b.box(0.24, h, 1.3, i % 2 ? '#6c4430' : '#5c3828', 6.6, 0, -6.8 + i * 1.4); g.box(0.26, 0.07, 1.2, '#ff6420', 6.6, h, -6.8 + i * 1.4, 0, rand(-0.12, 0.12)); }
    b.at(-2.4, 0, -6.2, 0, () => { b.box(3.4, 1.3, 2.0, STONE); b.box(3.0, 0.3, 1.6, '#2c1410', 0, 1.3, 0); b.box(3.4, 0.9, 0.4, STONE, 0, 1.3, -0.8); b.cyl(1.4, 2.4, '#5c5462', 0, 2.9, -0.4, { top: 0.35, seg: 4, ry: 0.785 }); for (const s of [-1, 1]) b.box(0.2, 1.8, 0.2, DARK, s * 1.5, 1.3, 0.8); }); g.box(2.7, 0.1, 1.3, '#ff8030', -2.4, 1.58, -6.1); R.f.push([-3.2, 1.6, -5.9, 1.1, 1.4], [-2.4, 1.6, -5.9, 1.4, 1.8], [-1.6, 1.6, -5.9, 1.0, 1.3]);
    anvil(b, 0.8, -2.8, 0.2); b.cyl(0.6, 0.8, WOOD, 2.8, 0, -4.4); b.cyl(0.55, 0.05, '#5c84a0', 2.8, 0.72, -4.4);
    b.box(3.0, 0.14, 0.12, DARK, 3.6, 2.5, -7.4); for (let i = 0; i < 5; i++) { b.cyl(0.04, 0.8, WOOD, 2.4 + i * 0.6, 1.5, -7.3, { seg: 6 }); b.box(0.3, 0.2, 0.16, IRON, 2.4 + i * 0.6, 1.4, -7.3); } b.at(5.4, 1.5, -5.4, 0, () => { b.box(1.4, 0.1, 0.8, WOOD, 0, -0.5, 0); b.box(0.16, 0.04, 1.1, '#a8b0b8', 0, -0.36, 0.1, 1.2); b.box(0.12, 0.08, 0.4, DARK, -0.62, -0.38, -0.1, 1.2); for (const s of [-1, 1]) b.box(0.1, 1.0, 0.6, DARK, s * 0.6, -1.5, 0); });
    bed(b, 4.6, 1.8, -0.25, '#a83c3c', '#e8c890'); b.box(0.7, 0.6, 0.7, WOOD, 3.2, 0, 0.7); b.cyl(0.1, 0.3, '#f0e8d8', 3.2, 0.6, 0.7, { seg: 6 }); b.ball(0.16, '#c8a070', 3.45, 0.74, 0.86); // 小床、床頭的木雕
    rubble(b, -5.2, 1.8, 6, '#4c3430'); rubble(b, -4.8, -2.6, 4, '#4c3430'); for (const [x, z] of [[-5.6, 4.6], [6, 5.4], [-5.8, -4.4]]) R.f.push([x, 0, z, 1.0, 1.4]);
    R.area = [-5.4, 5.6, -6.9, 6.4]; R.rect(-4.3, -8, -0.5, -5.1).block(0.8, -2.8, 0.8).block(2.8, -4.4, 0.7).rect(4.5, -6.3, 6.4, -4.8).rect(3.7, 0.4, 5.7, 3.2).block(3.2, 0.7, 0.5).block(-5.2, 1.8, 0.8).block(-4.8, -2.6, 0.7);
    R.lamps = [{ x: -2.4, y: 2.8, z: -4.6, k: 44, r: 14, c: 0xff7028 }, { x: 4.4, y: 2.8, z: 2.4, k: 14, r: 8, c: 0xffb070 }, { x: -5.4, y: 2, z: 4, k: 14, r: 9, c: 0xff6020 }];
    R.exits = [{ to: 'gate', x: 0, z: 6.0, y: 0.4, t: '門外' }, { to: 'river', x: -5.0, z: -0.6, t: '河邊', side: 'l' }, { to: 'frost', x: 1.5, z: -6.6, t: '冷的門' }]; R.poi = { knife: { at: [5.4, -5.4], y: 1.8, st: [4.7, -4.2] }, bed: { at: [4.5, 1.8], y: 1.5, st: [3.0, 2.2] }, tools: { at: [3.6, -7.2], y: 2.7, st: [3.5, -6.3] } }; R.motes = [[90, [7, 7, 8], 0xff8030, 0.8, 1, 1.0]];
  } },

  river: { n: '河邊', theme: 'river', at: [4, 4], build(R) {
    const { b, g } = R; apron(b, ['floor_dirt_large_rocky', 'floor_dirt_large'], -10, 10, 10.8); for (let x = -6; x <= 6; x += 4) for (let z = -1.2; z <= 7; z += 4) b.kit('floor_dirt_large_rocky', x, -0.05, z, Math.floor(rand(0, 4)) * 1.5708); for (let i = 0; i < 18; i++) b.rock(rand(0.3, 0.8), pick2(['#5c4c58', '#6c5460', '#4c404c']), -8 + i * 0.95, 0, -3.3 + rand(-0.3, 0.3)); for (let i = 0; i < 12; i++) b.rock(rand(1, 2.4), '#3c3038', -9 + i * 1.7, 0.4, -10 + rand(-1, 0.6), 1.2);
    // 名字流過去的河
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#5c1c10'); gr.addColorStop(0.5, '#c84c18'); gr.addColorStop(1, '#6c2010'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 256); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,${rand(120, 200) | 0},60,${rand(0.05, 0.22)})`; x.fillRect(rand(0, 1024), rand(0, 256), rand(40, 220), rand(2, 7)); } x.fillStyle = '#ffe8b0'; x.font = '700 38px "Kaiti TC","BiauKai","Noto Serif TC","Noto Serif CJK TC",serif'; R.names.forEach((n, i) => x.fillText(n, (i % 9) * 114 + (Math.floor(i / 9) % 2) * 50, 42 + Math.floor(i / 9) * 48)); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1.3, 1); const w = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.2), new THREE.MeshBasicMaterial({ map: t })); w.rotation.x = -Math.PI / 2; w.position.set(0, -0.12, -6.4); R.add(w); R.tick = () => { t.offset.x = -clock.value * 0.028; };
    sheetLine(b, -6.6, 1.2, -1.8, 2.4, ['#f0ece4', '#5c88b8', '#c87c48', '#e8e0d0', '#7c8c4c']); sheetLine(b, -5.8, 4.6, -1.4, 5.4, ['#e8e4dc', '#a83c50', '#f0ece4', '#8c6ca4']); b.cyl(0.75, 0.55, WOOD, -2.7, 0, -1.9, { top: 1.12, seg: 12 }); b.cyl(0.7, 0.05, '#d88858', -2.7, 0.47, -1.9, { seg: 12 }); b.box(0.7, 1.0, 0.12, WOOD, -2.7, 0.2, -2.3, 0, -0.4); for (let i = 0; i < 4; i++) b.box(0.9 - i * 0.08, 0.13, 0.66, pick2(['#f0ece4', '#5c88b8', '#c87c48', '#a83c50']), -4.6, i * 0.13, -1.6, rand(-0.2, 0.2));
    b.box(1.8, 0.4, 0.8, '#7c6c74', 3.0, 0, -2.0, 0.1); b.rock(0.8, '#6c5c64', 5.9, 0.2, -1.4); b.at(5.4, 0, 5.4, 0, () => { b.cyl(0.4, 3.4, '#4c3430', 0, 0, 0, { top: 0.6, seg: 7 }); for (const [a, l] of [[0.6, 1.8], [2.4, 1.5], [4.2, 1.7]]) b.cyl(0.13, l, '#4c3430', Math.cos(a) * 0.6, 2.8, Math.sin(a) * 0.6, { top: 0.3, rx: Math.sin(a) * 0.8, rz: -Math.cos(a) * 0.8, seg: 5 }); });
    b.cyl(1.0, 0.05, '#7c6c78', 1.6, 0, 4.4, { seg: 14 }); // 光落下來的地方
    R.area = [-6.2, 6.4, -2.6, 7]; R.block(-2.7, -1.9, 0.9).block(-4.6, -1.6, 0.6).block(5.9, -1.4, 0.8).block(5.4, 5.4, 0.6).rect(2.0, -2.4, 4.0, -1.6);
    R.lamps = [{ x: 0, y: 1.4, z: -5.4, k: 44, r: 16, c: 0xff6828 }, { x: -3.6, y: 3.4, z: 3.2, k: 16, r: 9, c: 0xffb080 }, { x: 1.6, y: 6, z: 4.4, k: 26, r: 9, c: 0xa8b8ff }]; R.exits = [{ to: 'forge', x: 5.8, z: 2.4, t: '打鐵舖', side: 'r' }]; R.poi = { pile: { at: [-4.6, -1.6], y: 1.2, st: [-4.4, -0.4] }, water: { at: [0.4, -4.4], y: 0.3, st: [0.4, -2.3] }, hole: { at: [1.6, 4.4], y: 4.2, st: [0.6, 3.4] } }; R.motes = [[70, [8, 6, 8], 0xff9048, 0.7, 1, 0.8], [26, [0.7, 7, 0.7], 0xd0dcff, 0.6, -1, 0.6, [1.6, 0, 4.4]]];
  } },

  frost: { n: '冷的房間', theme: 'frost', at: [0, 6], build(R) {
    const { b, g } = R; shell(R, { box: [-6, 6, -8, 8], doors: [] }); for (let i = 0; i < 34; i++) { const s = i % 2 ? -1 : 1, x = s * rand(3.9, 5.5), z = rand(-7.4, 7), h = rand(0.7, 2.6); b.cyl(rand(0.18, 0.42), h, pick2(['#b8e0f8', '#d0f0ff', '#94c8ec']), x, 0, z, { top: 0.04, seg: 5, rz: rand(-0.35, 0.35), rx: rand(-0.3, 0.3), ry: rand(0, 3) }); } for (let i = 0; i < 14; i++) b.cyl(rand(0.1, 0.26), rand(0.8, 2.2), '#c8ecff', -5.4 + i * 0.84, 2.6, -7.8, { top: 0.1, seg: 5, rx: 3.14 }); for (let i = 0; i < 20; i++) b.ball(rand(0.4, 1.2), '#e8f6ff', rand(-5, 5), -0.05, rand(-7.4, 7), 0.12);
    b.cyl(2.7, 0.12, '#c8e8fc', 0, 0, -3.6, { seg: 20 }); bed(b, 0, -3.8, 0, null); 
    R.area = [-3.6, 3.6, -6.8, 7.4]; R.rect(-1.1, -5.3, 1.1, -2.3); R.lamps = [{ x: 0, y: 4, z: -3, k: 40, r: 14, c: 0x90d0ff }, { x: 0, y: 3, z: 5, k: 14, r: 9, c: 0xffa060 }]; R.exits = [{ to: 'forge', x: 0, z: 7, y: 0.4, t: '打鐵舖' }]; R.motes = [[90, [5, 6, 7], 0xe0f4ff, 0.7, -1, 0.35]];
  } },

  core: { n: '火心', theme: 'core', at: [0, 9], build(R, S) {
    const { b, g } = R; b.cyl(15, 0.5, '#5c3c38', 0, -0.52, -2, { seg: 40 }); for (let i = 0; i < 3; i++) for (let j = 0; j < 14 + i * 9; j++) { const n = 14 + i * 9, a = j / n * 6.28 + i, r = 5 + i * 3; b.box(1.5, 0.06, 0.9, pick2(['#6c4840', '#744c44', '#64443c']), Math.cos(a) * r, 0, Math.sin(a) * r - 2, -a + 1.57); } for (let i = 0; i < 20; i++) { const a = i / 20 * 6.28; if (Math.sin(a) < 0.5) b.rock(rand(1.2, 2.6), '#3c2420', Math.cos(a) * 15, rand(-0.4, 0.8), Math.sin(a) * 15 - 2, rand(0.9, 1.8)); }
    b.cyl(2.7, 0.5, '#4c302c', 0, 0, -2, { seg: 16, top: 0.92 }); g.cyl(2.2, 0.1, '#ff6418', 0, 0.48, -2, { seg: 16 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; R.f.push([Math.cos(a) * 1.3, 0.5, Math.sin(a) * 1.0 - 2, rand(1.6, 2.4), rand(3, 4.4)]); } R.f.push([0, 0.5, -2, 3.4, 6.4], [-0.5, 0.5, -1.6, 2.4, 5]);
    anvil(b, 2.4, 1.4, -0.3); R.block(0, -2, 3.0).block(2.4, 1.4, 0.7); R.area = [-7, 7, -8, 10.4]; R.lamps = [{ x: 0, y: 3.4, z: 0.6, k: 90, r: 20, c: 0xff7028 }, { x: 0, y: 3, z: 8, k: 16, r: 10, c: 0xffb070 }]; R.exits = [{ to: 'gate', x: 0, z: 9.8, y: 0.4, t: '回去' }]; R.motes = [[130, [9, 10, 9], 0xff8030, 0.9, 1, 1.6]];
  } },

  // 結局：鐵匠舖。大家圍著一小簇不燒人的火
  home: { n: '鐵匠舖', theme: 'home', at: [0, 3], build(R) {
    const { b, g } = R; b.box(13, 0.2, 13, '#8c6444', 0, -0.2, -1); for (let i = 0; i < 13; i++) b.box(0.05, 0.02, 13, '#6c4830', -6 + i, 0.0, -1); for (let i = 0; i < 9; i++) b.box(1.4, 4.2, 0.2, i % 2 ? '#a87c54' : '#9c7048', -5.6 + i * 1.4, 0, -7.2); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.box(0.2, 4.2, 1.4, i % 2 ? '#a87c54' : '#9c7048', s * 6.4, 0, -6.6 + i * 1.4); for (const x of [-6.3, -2.1, 2.1, 6.3]) b.box(0.3, 4.3, 0.3, DARK, x, 0, -7.0); b.box(13, 0.3, 0.3, DARK, 0, 4.1, -7);
    for (const x of [-3.9, 3.9]) { g.box(1.5, 1.3, 0.1, '#5870a8', x, 1.8, -7.05); b.box(0.1, 1.4, 0.14, DARK, x, 1.75, -7.0); b.box(1.7, 0.1, 0.14, DARK, x, 2.4, -7.0); b.box(1.8, 0.14, 0.3, SNOW, x, 1.66, -6.96); } b.box(1.4, 2.6, 0.14, DARK, 0, 0, -7.05);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; b.rock(0.26, STONE, Math.cos(a) * 0.86, 0.1, Math.sin(a) * 0.86 - 1); } for (let i = 0; i < 3; i++) b.cyl(0.1, 1.0, '#6c4430', 0, 0.08 + i * 0.07, -1, { rz: 1.57, ry: i * 1.05, seg: 6 }); R.f.push([0, 0.14, -1, 0.8, 1.1], [0.2, 0.14, -0.9, 0.5, 0.7]);
    anvil(b, 4.4, -4.8, 0.3); bed(b, -4.7, -4.6, 0.1, '#a83c3c', '#e8c890'); b.box(2.6, 0.12, 0.1, DARK, 2.0, 2.5, -7.0); for (let i = 0; i < 4; i++) { b.cyl(0.04, 0.8, WOOD, 1.1 + i * 0.6, 1.6, -6.9, { seg: 6 }); b.box(0.3, 0.2, 0.16, IRON, 1.1 + i * 0.6, 1.5, -6.9); }
    R.area = [-5.6, 5.6, -6, 5]; R.block(0, -1, 1.2).block(4.4, -4.8, 0.8).rect(-5.6, -6, -3.6, -3.1); R.lamps = [{ x: 0, y: 1.7, z: -0.8, k: 34, r: 13, c: 0xffa050 }, { x: -4, y: 3, z: -5, k: 6, r: 7, c: 0x90a8e0 }]; R.exits = []; R.motes = [[18, [1, 4, 1], 0xffa050, 0.5, 1, 0.9, [0, 0, -1]]];
  } },
};
function pick2(a) { return a[Math.floor(rand(0, a.length))]; }

// 光的顏色：天光、地光、強度、主光、強度、背景、灰掉時的色調
const THEME = {
  snow: [0x90a8e0, 0x304060, 1.5, 0xb8c8ff, 1.5, 0x10162c, 1, [1, 1, 1]], home: [0xc8a890, 0x503828, 0.9, 0xb0c0ff, 0.5, 0x0c0a10, 1, [1, 1, 1]],
  stone: [0x98a0c0, 0x282430, 1.05, 0xb0bcf0, 1.1, 0x09080f, 0, [0.88, 0.92, 1.04]], warm: [0xb0a098, 0x302420, 1.0, 0xd0c0d8, 0.9, 0x0b0809, 0, [0.95, 0.93, 0.97]], cool: [0x90a4d0, 0x202434, 1.15, 0xa8bcf4, 1.1, 0x070a12, 0, [0.84, 0.92, 1.08]], dusk: [0xa898b0, 0x34282c, 1.1, 0xf0c8a0, 1.1, 0x0c0910, 0, [0.94, 0.92, 0.98]],
  black: [0x7078a0, 0x141018, 0.42, 0x98a4d8, 0.42, 0x050409, 0, [0.88, 0.92, 1.04]], fire: [0xd09078, 0x401810, 1.0, 0xffb888, 1.0, 0x140604, 0.35, [1.06, 0.92, 0.86]], river: [0xc09090, 0x381418, 1.0, 0xc8b8e8, 1.0, 0x10060a, 0.35, [1.02, 0.92, 0.94]], frost: [0xb0dcff, 0x284058, 1.5, 0xd8f0ff, 1.4, 0x081420, 1, [0.9, 0.98, 1.06]], core: [0xe08868, 0x50140c, 0.95, 0xff9868, 1.1, 0x180502, 0.4, [1.08, 0.9, 0.84]],
};
export let room = null;
export function enter(id, S, names = []) {
  if (room) { room.all.forEach(dispose); room = null; }
  const D = ROOMS[id], root = new THREE.Group(), R = { id, n: D.n, at: D.at, b: new Build(), g: new Build(), f: [], all: [root], blk: [], rects: [], names, poi: {}, exits: [], add: o => root.add(o), root,
    block(x, z, r) { this.blk.push([x, z, r]); return this; }, rect(a, b, c, d) { this.rects.push([a, b, c, d]); return this; } };
  R.block = R.block.bind(R); R.rect = R.rect.bind(R); for (const k of ['block', 'rect']) { const f = R[k]; R[k] = (...a) => { f(...a); return R; }; }
  D.build(R, S); root.add(R.b.group(PAINT)); if (R.g.pos.length) root.add(R.g.group(GLOW)); if (R.f.length) root.add(flames(R.f)); for (const m of R.motes || []) { const o = motes(...m); if (m[6]) o.position.set(...m[6]); root.add(o); }
  scene.add(root); const T = THEME[D.theme]; hemi.color.setHex(T[0]); hemi.groundColor.setHex(T[1]); hemi.intensity = T[2] * 1.45; sun.color.setHex(T[3]); sun.intensity = T[4] * 1.3; scene.background.setHex(T[5]); scene.fog.color.setHex(T[5]); ash.uAll.value = T[6]; ash.uTone.value.setRGB(...T[7]); for (const v of ash.uC.value) v.set(0, 0, -9); setLamps(R.lamps || []); R.b = R.g = null; grid(R); room = R; return R;
}
export const addTo = (R, b, mat) => { const o = b.group(mat); R.root.add(o); return o; };
export { decal, shelf, bed, anvil, pine };

// ---------- 走路：小格子找路 ----------
const Q = 0.4;
export const blocked = (R, x, z, pad = 0.32) => { const [a, b, c, d] = R.area; if (x < a || x > b || z < c || z > d) return true; for (const [X, Z, r] of R.blk) if ((x - X) ** 2 + (z - Z) ** 2 < (r + pad) ** 2) return true; for (const [X0, Z0, X1, Z1] of R.rects) if (x > X0 - pad && x < X1 + pad && z > Z0 - pad && z < Z1 + pad) return true; return false; };
function grid(R) { const [a, b, c, d] = R.area; R.gw = Math.ceil((b - a) / Q) + 1; R.gh = Math.ceil((d - c) / Q) + 1; R.cell = new Uint8Array(R.gw * R.gh); for (let j = 0; j < R.gh; j++) for (let i = 0; i < R.gw; i++) R.cell[j * R.gw + i] = blocked(R, Math.min(b, a + i * Q), Math.min(d, c + j * Q)) ? 1 : 0; }
const toCell = (R, x, z) => [Math.max(0, Math.min(R.gw - 1, Math.round((x - R.area[0]) / Q))), Math.max(0, Math.min(R.gh - 1, Math.round((z - R.area[2]) / Q)))];
export const regrid = () => grid(room);
export function nearFree(R, x, z) { const [i, j] = toCell(R, x, z); let best = null, bd = 1e9; for (let r = 0; r < 14; r++) { for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= R.gw || J >= R.gh || R.cell[J * R.gw + I]) continue; const X = Math.min(R.area[1], R.area[0] + I * Q), Z = Math.min(R.area[3], R.area[2] + J * Q), d = (X - x) ** 2 + (Z - z) ** 2; if (d < bd) { bd = d; best = { x: X, z: Z }; } } if (best && r > 0) break; } return best || { x, z }; }
export function findPath(R, from, to) {
  const e = nearFree(R, to.x, to.z), s = nearFree(R, from.x, from.z), [si, sj] = toCell(R, s.x, s.z), [ei, ej] = toCell(R, e.x, e.z), W = R.gw, N = W * R.gh, st = sj * W + si, en = ej * W + ei; if (st === en) return [e];
  const prev = new Int32Array(N).fill(-1), g = new Float32Array(N).fill(1e9), open = [st]; g[st] = 0; const h = k => Math.hypot(k % W - ei, (k / W | 0) - ej), F = new Float32Array(N); F[st] = h(st);
  while (open.length) { let b = 0; for (let i = 1; i < open.length; i++) if (F[open[i]] < F[open[b]]) b = i; const c = open[b]; open[b] = open[open.length - 1]; open.pop(); if (c === en) break; const ci = c % W, cj = c / W | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const I = ci + di, J = cj + dj; if (I < 0 || J < 0 || I >= W || J >= R.gh) continue; const k = J * W + I; if (R.cell[k] || (di && dj && (R.cell[cj * W + I] || R.cell[J * W + ci]))) continue; const n = g[c] + (di && dj ? 1.414 : 1); if (n < g[k] - 1e-4) { if (g[k] > 1e8) open.push(k); g[k] = n; F[k] = n + h(k); prev[k] = c; } } }
  if (prev[en] < 0) return []; const P = []; for (let k = en; k !== st; k = prev[k]) P.push({ x: Math.min(R.area[1], R.area[0] + (k % W) * Q), z: Math.min(R.area[3], R.area[2] + (k / W | 0) * Q) }); P.reverse();
  const out = []; let a = { x: from.x, z: from.z }, i = 0; while (i < P.length) { let j = P.length - 1; while (j > i && !clear(R, a, P[j])) j--; out.push(P[j]); a = P[j]; i = j + 1; } return out; // 拉直
}
function clear(R, a, b) { const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.2); for (let i = 1; i < n; i++) if (blocked(R, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, 0.26)) return false; return true; }
