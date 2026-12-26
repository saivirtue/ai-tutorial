// 小傢伙畫的地圖：獵人小屋裡的小遊戲
// 三個人各畫了一張「歪掉的」地圖，你要擺出森林真正的樣子，再問問大家對不對。
//   小怯：只畫可怕的東西（大鵝、山洞），而且連旁邊一圈都塗成黑黑一團
//   饅頭：只畫吃的（蘋果樹、莓果），位置都對
//   衝衝：每一排的東西都畫了、順序也對，可是跑太快，全部擠到左邊
export const PIECES = {
  apple: { n: '蘋果樹', kind: 'food' },
  berry: { n: '莓果', kind: 'food' },
  goose: { n: '大鵝', kind: 'scary' },
  cave: { n: '山洞', kind: 'scary' },
  rock: { n: '石頭', kind: 'plain' },
  flower: { n: '小花', kind: 'plain' },
};
const KIND = t => PIECES[t].kind;
// grid：R×C，每格是種類或 null
export const drawShy = (G) => G.map((row, r) => row.map((_, c) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const t = G[r + a]?.[c + b]; if (t && KIND(t) === 'scary') return 1; } return 0; }));
export const drawBun = (G) => G.map(row => row.map(t => t && KIND(t) === 'food' ? t : null));
export const drawDash = (G) => G.map(row => { const l = row.filter(Boolean); return row.map((_, c) => l[c] || null); });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// 每個人拿你擺的樣子，用自己的方式畫一次，看跟自己畫的一不一樣；回傳不一樣的格子
export function check(truth, mine) { const out = {};
  for (const [k, f] of [['shy', drawShy], ['bun', drawBun], ['dash', drawDash]]) { const want = f(truth), got = f(mine), bad = [];
    for (let r = 0; r < want.length; r++) for (let c = 0; c < want[0].length; c++) if (want[r][c] !== got[r][c]) bad.push([r, c]);
    if (k === 'dash') { const rows = new Set(bad.map(([r]) => r)); out[k] = { ok: !bad.length, rows: [...rows] }; } else out[k] = { ok: !bad.length, bad }; }
  return out; }

// 三張圖（產生時驗過：只有一種擺法三個人都說對）
export const PUZZLES = [
  { R: 4, C: 4, g: ['....', '..gr', '....', '...a'] }, // 第一張：先認識三個人怎麼畫
  { R: 5, C: 5, g: ['...gr', '.....', '...cf', '....b', '...a.'] }, // 兩團黑黑的連在一起
  { R: 6, C: 5, g: ['rb...', '.....', '...a.', '.a...', '...cf', 'rg...'] },
];
const CH = { a: 'apple', b: 'berry', g: 'goose', c: 'cave', r: 'rock', f: 'flower' };
export const grid = P => P.g.map(row => [...row].map(ch => CH[ch] || null));

// ---------- 畫面 ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 蠟筆線：畫兩三次、每次抖一點
function crayon(g, pts, col, w, seed, close) { const R = rng(seed); g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let k = 0; k < 2; k++) { g.lineWidth = w * (0.7 + R() * 0.5); g.globalAlpha = 0.75; g.beginPath(); pts.forEach(([x, y], i) => { const jx = x + (R() - 0.5) * w * 0.6, jy = y + (R() - 0.5) * w * 0.6; i ? g.lineTo(jx, jy) : g.moveTo(jx, jy); }); if (close) g.closePath(); g.stroke(); } g.globalAlpha = 1; }
const circ = (x, y, r, n = 14) => [...Array(n + 1)].map((_, i) => [x + Math.cos(i / n * 6.283) * r, y + Math.sin(i / n * 6.283) * r]);
function fillScrib(g, x, y, r, col, seed, n = 10) { const R = rng(seed); g.strokeStyle = col; g.lineWidth = Math.max(1.2, r * 0.22); g.globalAlpha = 0.8; g.beginPath(); for (let i = 0; i < n; i++) { const a = R() * 6.28, d = R() * r * 0.8; g.moveTo(x + Math.cos(a) * d - r * 0.6, y + Math.sin(a) * d * 0.5); g.lineTo(x + Math.cos(a) * d + r * 0.6, y + Math.sin(a) * d * 0.5 + (R() - 0.5) * r * 0.4); } g.stroke(); g.globalAlpha = 1; }
export function pieceIcon(g, t, x, y, s, seed = 1) { const r = s * 0.36;
  if (t === 'apple') { crayon(g, [[x, y + r * 1.1], [x, y + r * 0.1]], '#7a4a28', s * 0.09, seed); fillScrib(g, x, y - r * 0.25, r * 0.85, '#4f9a3a', seed + 1, 12); crayon(g, circ(x, y - r * 0.25, r * 0.85), '#2f6a28', s * 0.06, seed + 2); for (const [a, b] of [[-0.4, -0.4], [0.35, -0.1], [-0.05, 0.15], [0.2, -0.6]]) { g.fillStyle = '#e0453a'; g.beginPath(); g.arc(x + a * r, y + b * r, s * 0.06, 0, 7); g.fill(); } }
  else if (t === 'berry') { fillScrib(g, x, y + r * 0.2, r * 0.8, '#3f8a46', seed, 10); crayon(g, circ(x, y + r * 0.2, r * 0.8, 10), '#2c6a34', s * 0.05, seed + 1); for (const [a, b] of [[-0.35, 0], [0.3, 0.2], [0, 0.45], [0.1, -0.2], [-0.2, 0.5]]) { g.fillStyle = '#7a3aa8'; g.beginPath(); g.arc(x + a * r, y + r * 0.2 + b * r, s * 0.055, 0, 7); g.fill(); } }
  else if (t === 'goose') { const bx = x - r * 0.1, by = y + r * 0.45; g.fillStyle = '#fbfaf4'; g.beginPath(); g.ellipse(bx, by, r * 0.78, r * 0.42, -0.15, 0, 7); g.fill(); crayon(g, circ(bx, by, 1, 16).map(([px, py]) => [bx + (px - bx) * r * 0.78, by + (py - by) * r * 0.42]), '#7a7a88', s * 0.05, seed);
    crayon(g, [[x + r * 0.35, y + r * 0.25], [x + r * 0.42, y - r * 0.25], [x + r * 0.32, y - r * 0.6]], '#fbfaf4', s * 0.16, seed + 1); crayon(g, [[x + r * 0.5, y + r * 0.2], [x + r * 0.55, y - r * 0.3], [x + r * 0.45, y - r * 0.68]], '#7a7a88', s * 0.04, seed + 2);
    g.fillStyle = '#fbfaf4'; g.beginPath(); g.arc(x + r * 0.32, y - r * 0.68, r * 0.24, 0, 7); g.fill(); g.fillStyle = '#f08a2a'; g.beginPath(); g.moveTo(x + r * 0.5, y - r * 0.74); g.lineTo(x + r * 0.9, y - r * 0.62); g.lineTo(x + r * 0.5, y - r * 0.56); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(x + r * 0.36, y - r * 0.74, s * 0.035, 0, 7); g.fill(); crayon(g, [[x - r * 0.85, y + r * 0.3], [x - r * 1.05, y + r * 0.1]], '#7a7a88', s * 0.05, seed + 3); }
  else if (t === 'cave') { const pts = [[x - r, y + r * 0.8], [x - r * 0.9, y - r * 0.2], [x - r * 0.4, y - r * 0.8], [x + r * 0.4, y - r * 0.8], [x + r * 0.9, y - r * 0.2], [x + r, y + r * 0.8]]; fillScrib(g, x, y, r * 0.95, '#8a8478', seed, 12); crayon(g, pts, '#5a5448', s * 0.07, seed + 1);
    g.fillStyle = '#1a1620'; g.beginPath(); g.moveTo(x - r * 0.45, y + r * 0.8); g.quadraticCurveTo(x, y - r * 0.6, x + r * 0.45, y + r * 0.8); g.fill(); }
  else if (t === 'rock') { fillScrib(g, x, y + r * 0.25, r * 0.7, '#9a948a', seed, 9); crayon(g, [[x - r * 0.8, y + r * 0.7], [x - r * 0.6, y - r * 0.05], [x, y - r * 0.35], [x + r * 0.65, y - r * 0.05], [x + r * 0.8, y + r * 0.7]], '#5f5a52', s * 0.07, seed + 1, true); }
  else if (t === 'flower') { crayon(g, [[x, y + r], [x, y - r * 0.1]], '#3f8a3a', s * 0.07, seed); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; g.fillStyle = '#f07aa8'; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.38, y - r * 0.35 + Math.sin(a) * r * 0.38, s * 0.09, 0, 7); g.fill(); } g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(x, y - r * 0.35, s * 0.07, 0, 7); g.fill(); } }
function paper(g, x, y, w, h, seed, tint = '#f6efdf') { const R = rng(seed); g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 8; g.shadowOffsetY = 3; g.fillStyle = tint; g.beginPath(); g.moveTo(x + R() * 2, y + R() * 2); g.lineTo(x + w - R() * 2, y + R() * 2); g.lineTo(x + w - R() * 2, y + h - R() * 2); g.lineTo(x + R() * 2, y + h - R() * 2); g.closePath(); g.fill(); g.restore(); }

// openCrayon({ ART, sfx, onDone })：蓋一層全螢幕，玩三張圖，玩完呼叫 onDone
export function openCrayon({ ART, sfx, onDone, start = 0 }) {
  const root = document.createElement('div'); root.id = 'crayon'; root.innerHTML = `<canvas></canvas><div class="ch"><h2>獵人小屋</h2><p></p></div><button class="cx">離開</button><button class="cgo">問問大家</button><div class="ccard hide"><div class="in"></div></div>`; document.body.appendChild(root);
  const cv = root.querySelector('canvas'), g = cv.getContext('2d'), sub = root.querySelector('.ch p'), goB = root.querySelector('.cgo'), card = root.querySelector('.ccard');
  let W = 0, H = 0, DPR = 1, idx = start, P, truth, mine, sel = null, ans = null, ansT = 0, won = false, T = 0, last = performance.now(), alive = true, hintUsed = 0, asks = 0; const bubbles = {}; let L = {};
  const ORDER = ['shy', 'bun', 'dash'], NAME = { shy: '小怯', bun: '饅頭', dash: '衝衝' };
  const counts = () => { const n = {}; for (const row of truth) for (const t of row) if (t) n[t] = (n[t] || 0) + 1; return n; };
  const used = t => mine.flat().filter(x => x === t).length;
  function load(i) { idx = i; P = PUZZLES[i]; truth = grid(P); mine = truth.map(row => row.map(() => null)); sel = Object.keys(counts())[0]; ans = null; won = false; asks = 0; hintUsed = 0; for (const k in bubbles) delete bubbles[k]; goB.textContent = '問問大家'; layout();
    sub.innerHTML = `第 ${i + 1} 張／共 ${PUZZLES.length} 張・照三張圖擺出真正的樣子`; if (i === 0) showCard(); }
  function showCard() { card.querySelector('.in').innerHTML = `<h3>大家畫的地圖</h3><p class="story">獵人爺爺說：「你們把昨天走過的地方畫給我看，我幫你們看明天怎麼走。」<br>結果三個人畫得完全不一樣……</p>
    <div class="who"><canvas data-t="shy" width="120" height="120"></canvas><div><b>小怯</b><p>只畫可怕的東西（大鵝、山洞），而且怕到連旁邊一圈都塗黑了。</p></div></div>
    <div class="who"><canvas data-t="bun" width="120" height="120"></canvas><div><b>饅頭</b><p>只畫吃的（蘋果樹、莓果），位置都畫對了。</p></div></div>
    <div class="who"><canvas data-t="dash" width="120" height="120"></canvas><div><b>衝衝</b><p>每一排的東西都有畫，順序也對，可是跑太快，全部擠到左邊。</p></div></div>
    <p style="font-size:13.5px;opacity:.85;margin-top:8px">從下面選東西、點格子擺上去，擺好按「問問大家」。三個人都說對，就是真正的樣子。</p><button>好</button>`;
    for (const c of card.querySelectorAll('canvas[data-t]')) { const o = c.getContext('2d'); ART.kid(o, 60, 64, 88, c.dataset.t, { mood: 'calm', look: { x: 0.3, y: 0.2 }, blink: 1, step: 0, chew: 0, wet: 0 }, 0); }
    card.classList.remove('hide'); card.querySelector('button').onclick = () => card.classList.add('hide'); }
  function layout() { DPR = Math.min(2.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); if (!P) return;
    const R = P.R, C = P.C, gap = 10, dc = Math.floor(Math.min(28, (W - 24 - gap * 2) / (3 * C))), dw = dc * C, dh = dc * R, dx0 = (W - (dw * 3 + gap * 2)) / 2, dy = 96;
    const gy = dy + 30 + dh + 34, trayH = 58, pc = Math.floor(Math.min(64, (W - 48) / C, (H - gy - trayH - 96) / R)), gx = (W - pc * C) / 2;
    L = { R, C, dc, dw, dh, dx0, dy, gap, gy, gx, pc, ty: gy + pc * R + 12, trayH }; }
  addEventListener('resize', layout);
  function drawGrid(x0, y0, cs, R, C, cell, seed, tint) { paper(g, x0 - 5, y0 - 5, cs * C + 10, cs * R + 10, seed, tint); g.strokeStyle = 'rgba(120,110,90,.22)'; g.lineWidth = 1; g.setLineDash([3, 4]); for (let r = 1; r < R; r++) { g.beginPath(); g.moveTo(x0, y0 + r * cs); g.lineTo(x0 + cs * C, y0 + r * cs); g.stroke(); } for (let c = 1; c < C; c++) { g.beginPath(); g.moveTo(x0 + c * cs, y0); g.lineTo(x0 + c * cs, y0 + cs * R); g.stroke(); } g.setLineDash([]);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) cell(x0 + c * cs + cs / 2, y0 + r * cs + cs / 2, r, c); }
  function frame(now) { if (!alive) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt; ansT += dt; requestAnimationFrame(frame); g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a2a22'); bg.addColorStop(1, '#251a16'); g.fillStyle = bg; g.fillRect(0, 0, W, H); // 木頭桌子
    g.strokeStyle = 'rgba(255,220,180,.05)'; g.lineWidth = 2; for (let y = 10; y < H; y += 23) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + 6, W * 0.6, y - 6, W, y + 3); g.stroke(); }
    const { R, C, dc, dw, dh, dx0, dy, gap, gy, gx, pc, ty } = L, want = { shy: drawShy(truth), bun: drawBun(truth), dash: drawDash(truth) };
    ORDER.forEach((k, j) => { const x0 = dx0 + j * (dw + gap), hop = bubbles[k]?.happy ? Math.abs(Math.sin(T * 6)) * 4 : 0;
      ART.kid(g, x0 + 14, dy + 10 - hop, 26, k, { mood: bubbles[k] ? (bubbles[k].happy ? 'happy' : 'worried') : 'calm', look: { x: 0, y: 1 }, blink: 1, step: 0, chew: 0, wet: 0, seed: j }, T);
      g.font = 'bold 12px sans-serif'; g.textAlign = 'left'; g.fillStyle = '#fff3e0'; g.fillText(NAME[k] + '畫的', x0 + 30, dy + 16);
      const bad = new Set(), badRows = new Set(); if (ans && !ans[k].ok) { (ans[k].bad || []).forEach(([r, c]) => bad.add(r * C + c)); (ans[k].rows || []).forEach(r => badRows.add(r)); }
      drawGrid(x0, dy + 30, dc, R, C, (x, y, r, c) => { const seed = r * 17 + c * 5 + j * 101 + idx * 7;
        if (k === 'shy' && want.shy[r][c]) fillScrib(g, x, y, dc * 0.62, '#1e1a28', seed, 14);
        if (k === 'bun' && want.bun[r][c]) pieceIcon(g, want.bun[r][c], x, y, dc * 1.05, seed);
        if (k === 'dash' && want.dash[r][c]) pieceIcon(g, want.dash[r][c], x, y, dc * 1.05, seed);
        if (bad.has(r * C + c) || (badRows.has(r) && c === 0)) { g.strokeStyle = `rgba(230,60,50,${0.6 + 0.4 * Math.sin(T * 8)})`; g.lineWidth = 2; if (badRows.has(r)) g.strokeRect(x - dc / 2 + 1, y - dc / 2 + 1, dc * C - 2, dc - 2); else { g.beginPath(); g.arc(x, y, dc * 0.48, 0, 7); g.stroke(); } } }, 11 + j * 13 + idx, '#f6efdf');
      const b = bubbles[k]; if (b && b.t > 0) { b.t -= dt; g.font = 'bold 13px sans-serif'; const tw = g.measureText(b.s).width + 14, bx = Math.min(W - tw / 2 - 4, Math.max(tw / 2 + 4, x0 + dw / 2)), by = dy + 52; g.fillStyle = 'rgba(255,248,236,.96)'; g.beginPath(); g.roundRect(bx - tw / 2, by - 13, tw, 22, 9); g.fill(); g.fillStyle = b.happy ? '#2a6a3a' : '#7a3030'; g.textAlign = 'center'; g.fillText(b.s, bx, by + 3); } });
    // 你擺的
    g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffe6b8'; g.fillText(won ? '這就是森林真正的樣子！' : '真正的樣子（你來擺）', W / 2, gy - 10);
    drawGrid(gx, gy, pc, R, C, (x, y, r, c) => { const t = mine[r][c]; if (t) pieceIcon(g, t, x, y, pc * 0.95, r * 31 + c * 7 + 3); else if (!won && sel && used(sel) < counts()[sel]) { g.fillStyle = `rgba(200,150,80,${0.08 + 0.05 * Math.sin(T * 3 + r + c)})`; g.fillRect(x - pc / 2 + 2, y - pc / 2 + 2, pc - 4, pc - 4); } }, 999 + idx, won ? '#fff6dc' : '#f3ead6');
    if (won) { g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(W / 2, gy + pc * R / 2, 10, W / 2, gy + pc * R / 2, pc * R); gl.addColorStop(0, `rgba(255,210,120,${0.15 + 0.08 * Math.sin(T * 3)})`); gl.addColorStop(1, 'rgba(255,210,120,0)'); g.fillStyle = gl; g.fillRect(0, gy - 40, W, pc * R + 80); g.globalCompositeOperation = 'source-over'; }
    // 托盤
    const n = counts(), ks = Object.keys(PIECES).filter(t => n[t]), bw = Math.min(58, (W - 20) / ks.length); L.tray = ks.map((t, i) => ({ t, x: W / 2 + (i - (ks.length - 1) / 2) * bw, y: ty + 26, w: bw }));
    for (const b of L.tray) { const left = n[b.t] - used(b.t), on = sel === b.t && !won; g.fillStyle = on ? 'rgba(255,214,120,.28)' : 'rgba(255,255,255,.07)'; g.beginPath(); g.roundRect(b.x - b.w / 2 + 3, ty, b.w - 6, 54, 10); g.fill(); if (on) { g.strokeStyle = '#ffd27a'; g.lineWidth = 2; g.stroke(); }
      g.globalAlpha = left > 0 ? 1 : 0.35; pieceIcon(g, b.t, b.x, ty + 22, 34, 5); g.globalAlpha = 1; g.font = 'bold 11px sans-serif'; g.fillStyle = '#fff3e0'; g.textAlign = 'center'; g.fillText(`×${left}`, b.x, ty + 50); } }
  requestAnimationFrame(frame);
  cv.addEventListener('pointerdown', e => { if (!card.classList.contains('hide') || won) return; const x = e.clientX, y = e.clientY, { R, C, gx, gy, pc } = L;
    const b = (L.tray || []).find(b => Math.abs(x - b.x) < b.w / 2 && y > L.ty && y < L.ty + 56); if (b) { sel = b.t; sfx.boop?.('shy'); return; }
    const c = Math.floor((x - gx) / pc), r = Math.floor((y - gy) / pc); if (r < 0 || c < 0 || r >= R || c >= C) return;
    if (mine[r][c]) { sel = mine[r][c]; mine[r][c] = null; sfx.take(); ans = null; return; }
    if (!sel) return; if (used(sel) >= counts()[sel]) { const nx = Object.keys(counts()).find(t => used(t) < counts()[t]); if (!nx) { sfx.no(); return; } sel = nx; }
    mine[r][c] = sel; sfx.place(); ans = null; if (used(sel) >= counts()[sel]) { const nx = Object.keys(counts()).find(t => used(t) < counts()[t]); if (nx) sel = nx; } });
  const SAY_OK = { shy: '對！就是這樣', bun: '嗯嗯，吃的都對', dash: '對對對！' }, SAY_NO = { shy: '黑黑的地方不對……', bun: '吃的不在那裡啦', dash: '我畫的不是這樣！' };
  goB.onclick = () => { if (!card.classList.contains('hide')) return;
    if (won) { if (idx < PUZZLES.length - 1) { sfx.chime(); load(idx + 1); } else close(true); return; }
    asks++; ans = check(truth, mine); ansT = 0; let all = true; ORDER.forEach((k, j) => { const ok = ans[k].ok; all = all && ok; setTimeout(() => { bubbles[k] = { s: ok ? SAY_OK[k] : SAY_NO[k], t: 2.6, happy: ok }; ok ? sfx.home() : sfx.no(); }, j * 260); });
    if (all) { won = true; setTimeout(() => { sfx.win(); for (const k of ORDER) bubbles[k] = { s: '對！', t: 2.5, happy: true }; }, 900); goB.textContent = idx < PUZZLES.length - 1 ? '下一張' : '謝謝爺爺';
      sub.innerHTML = idx < PUZZLES.length - 1 ? '三個人都說對！' : '爺爺笑了：「原來森林長這樣。明天我知道怎麼帶你們走了。」'; }
    else sub.innerHTML = '紅圈是對不上的地方，照那個人的畫法再想想'; };
  root.querySelector('.cx').onclick = () => close(false);
  function close(done) { alive = false; removeEventListener('resize', layout); root.remove(); onDone && onDone(done); }
  load(start);
  return { scr: (r, c) => ({ x: L.gx + (c + 0.5) * L.pc, y: L.gy + (r + 0.5) * L.pc }), tray: t => { const b = (L.tray || []).find(b => b.t === t); return b && { x: b.x, y: L.ty + 26 }; }, get idx() { return idx; }, get won() { return won; }, place: (r, c, t) => { mine[r][c] = t; }, truth: () => truth, ask: () => goB.click(), close };
}
