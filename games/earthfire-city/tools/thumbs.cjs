// 選房間時的小圖：先拍好存成檔案，手機就不用在選的當下臨時畫十幾間。
// 房間模型改過以後重跑：在 repo 根目錄開 http.server 8000，再 node games/earthfire-city/tools/thumbs.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const url = process.argv[2] || 'http://localhost:8000/games/earthfire-city/', dir = path.join(__dirname, '../assets/thumb'); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); await p.goto(url); await p.waitForSelector('#go button', { timeout: 60000 });
  const out = await p.evaluate(async () => {
    const T = await import('./vendor/three.bundle.js'), { ROOMS } = await import('./data.js'), v = window.game.view, W = 336, H = 240, res = {};
    const c = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }), cm = new T.PerspectiveCamera(24, W / H, .1, 50); r.setSize(W, H, false); r.toneMapping = T.NoToneMapping; cm.position.set(-.1, 1.7, 8.6); cm.lookAt(-.1, 1.4, 0);
    for (const k of Object.keys(ROOMS)) { if (/hearth|gate|lake|tree/.test(k)) continue; const s = await v.room(k), sc = new T.Scene(); sc.add(new T.Mesh(s.geo, new T.MeshBasicMaterial({ map: s.t }))); r.setClearColor(0, 1); r.render(sc, cm); res[k] = c.toDataURL('image/jpeg', .85).split(',')[1]; }
    // 擺飾的小圖：全部排在同一張
    await v.decoReady; const { DECOR, DIDS } = await import('./story.js'), R = 128; r.setPixelRatio(1); r.setSize(R * 7, R * 4, false); r.setClearColor(0, 0); r.autoClear = false; r.setScissorTest(true); r.clear();
    const L = [new T.HemisphereLight('#fff4e4', '#80708a', 2.6), new T.DirectionalLight('#fff', 1.9)]; L[1].position.set(-2, 3, 5); const o = new T.OrthographicCamera(-1, 1, 1, -1, .1, 20);
    DIDS.forEach((k, i) => { const sc = new T.Scene(), m = new T.Mesh(v.decor[k].geometry, new T.MeshLambertMaterial({ vertexColors: true })); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()), rug = DECOR[k].t === 'rug', h = (rug ? s.x : Math.max(s.x, s.y, .3)) * .56; Object.assign(o, { left: -h, right: h, top: h, bottom: -h }); o.updateProjectionMatrix(); o.position.set(c.x + .8, c.y + (rug ? 6 : 1.4), c.z + 5); o.lookAt(c); sc.add(m, ...L); const X = i % 7 * R, Y = (3 - (i / 7 | 0)) * R; r.setViewport(X, Y, R, R); r.setScissor(X, Y, R, R); r.render(sc, o); });
    res['../decor'] = c.toDataURL('image/png').split(',')[1]; return res;
  });
  for (const k in out) fs.writeFileSync(path.join(dir, k + (k.includes('decor') ? '.png' : '.jpg')), Buffer.from(out[k], 'base64')); console.log(Object.keys(out).join(' ')); await b.close();
})();
