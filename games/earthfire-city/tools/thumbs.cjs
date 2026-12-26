// 選房間時的小圖：先拍好存成檔案，手機就不用在選的當下臨時畫十幾間。
// 房間模型改過以後重跑：在 repo 根目錄開 http.server 8000，再 node games/earthfire-city/tools/thumbs.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const url = process.argv[2] || 'http://localhost:8000/games/earthfire-city/', dir = path.join(__dirname, '../assets/thumb'); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); await p.goto(url); await p.waitForSelector('#go button', { timeout: 60000 });
  const out = await p.evaluate(async () => {
    const T = await import('./vendor/three.bundle.js'), { ROOMS } = await import('./data.js'), v = window.game.view, W = 336, H = 240, res = {};
    const c = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }), cm = new T.PerspectiveCamera(24, W / H, .1, 50); r.setSize(W, H, false); r.toneMapping = T.NoToneMapping; cm.position.set(-.1, 1.7, 8.6); cm.lookAt(-.1, 1.4, 0);
    for (const k of Object.keys(ROOMS)) { if (/hearth|gate|lake|tree/.test(k)) continue; const s = await v.room(k), sc = new T.Scene(); sc.add(new T.Mesh(s.geo, new T.MeshBasicMaterial({ map: s.t }))); r.render(sc, cm); res[k] = c.toDataURL('image/jpeg', .85).split(',')[1]; }
    return res;
  });
  for (const k in out) fs.writeFileSync(path.join(dir, k + '.jpg'), Buffer.from(out[k], 'base64')); console.log(Object.keys(out).join(' ')); await b.close();
})();
