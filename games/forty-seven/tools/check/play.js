// 共用：開伺服器、開頁面、常用動作
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..'), OUT = exports.OUT = path.join(require('os').tmpdir(), 'forty-seven-shots'); fs.mkdirSync(OUT, { recursive: true }); const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
exports.serve = async () => { const srv = http.createServer((r, s) => { const f = path.join(root, decodeURIComponent(r.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(b); }); }); await new Promise(r => srv.listen(0, r)); const port = srv.address().port; return { srv, port, close: () => srv.close() }; };
exports.start = async (q, { w = 390, h = 844, dpr = 1 } = {}) => {
  const { srv, port } = await exports.serve();
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true }); const errs = [];
  p.on('pageerror', e => { errs.push(e.message); console.log('ERR', e.message, (e.stack || '').split('\n')[1] || ''); }); p.on('console', m => { if (m.type() === 'error') console.log('console', m.text()); }); p.on('response', r => r.status() >= 400 && !/favicon/.test(r.url()) && console.log(r.status(), r.url()));
  await p.goto(`http://localhost:${port}/${q}`); const G = {
    p, errs, shot: async n => { await p.evaluate(() => new Promise(r => { G47.view.skip = 0; requestAnimationFrame(() => requestAnimationFrame(r)); })); await p.screenshot({ path: path.join(OUT, n + '.png') }); await p.evaluate(() => { G47.view.skip = new URLSearchParams(location.search).get('skipdraw') ? 1 : 0; }); }, close: async () => { await b.close(); srv.close(); }, S: () => p.evaluate(() => JSON.parse(JSON.stringify(G47.S))), mode: () => p.evaluate(() => window.G47 && G47.mode),
    ready: () => p.waitForFunction(() => window.G47 && G47.mode !== 'title' && G47.targets, null, { timeout: 60000 }), act: id => p.evaluate(i => G47.act(i), id), targets: () => p.evaluate(() => G47.targets()),
  }; return G; };
