// 遊玩紀錄：存得進去、滿了刪舊的、存不進去不影響遊戲。node log.test.mjs
import assert from 'node:assert/strict'; import { createLog, KEEP, ONE, ALL, PASTE } from './log.js';
const disk = (max = Infinity) => { const m = new Map(), used = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0); return { m, used, get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => m.get(k) ?? null, removeItem: k => m.delete(k), setItem(k, v) { v = String(v); if (used() - (m.get(k)?.length || 0) + v.length > max) throw new Error('QuotaExceededError'); m.set(k, v); } }; };
let clock = 1000, wall = 1e12; Date.now = () => wall; const st = { t: 0, sel: [], cam: { x: 0, z: 0, q: 1 } }, make = d => createLog({ version: '9', ls: () => d, state: () => st, now: () => clock });
const tap = (L, x, y, what, did, map) => { clock += 1500; L.down(x, y, what, map); clock += 80; L.up(false); if (did) L.did(did); };
{ // 每一下都記得到
  const d = disk(), L = make(d); st.t = 65; L.begin('a', '測試'); st.sel = [1, 3]; tap(L, 100, 200, undefined, '派 1,3 號去打 m', { x: 1.23, z: -4 }); st.sel = []; tap(L, 50, 60, '巡邏'); tap(L, 50, 60, '關閉'); L.ran(); tap(L, 9, 9, undefined, '', { x: 0, z: 0 });
  clock += 12000; tap(L, 300, 500, '收回', '收回命令'); clock += 100; L.down(300, 500, '收回'); clock += 700; L.up(false); for (let i = 0; i < 3; i++) { clock += 2000; L.down(10, 10, undefined, { x: 0, z: 0 }); st.cam.x += 5; clock += 100; L.up(true); } L.save();
  const T = L.text(L.list()[0]); assert.match(T, /1:05 點\(100,200\) 地\(1\.2,-4\) 選1,3 鏡頭\(0,0\)x1 → 派 1,3 號去打 m/); assert.match(T, /按「巡邏」.*→ 沒收到點擊/); assert.match(T, /按「關閉」.*→ 有執行/); assert.match(T, /點\(9,9\) 地\(0,0\) → 沒反應/); assert.match(T, /停14秒 → 收回命令/); assert.match(T, /長按「收回」.*隔0\.1秒連點/); assert.match(T, /拖地圖.*鏡頭\(15,0\)x1（連續 3 次）/);
  const L2 = make(d); L2.begin('a', '測試'); assert.match(L2.text(L2.cur), /派 1,3 號[^]*接回這場/); // 重新整理後接回同一場
  L2.end('獲勝'); L2.line('結束後不再記'); assert.ok(!L2.text(L2.cur).includes('結束後')); L2.shared('a'); assert.equal(make(d).list()[0].shared, true);
}
{ // 場數和總量都有上限，刪的是最舊的
  const d = disk(), L = make(d); for (let i = 0; i < 20; i++) { wall += 1000; L.begin('g' + i, 'x'); for (let j = 0; j < 4000; j++) L.line('字'.repeat(40)); L.end('完'); assert.ok(d.used() <= ALL + ONE * .1, '總量'); assert.ok(L.list().length <= KEEP); assert.equal(L.list()[0].id, 'g' + i); assert.ok(d.getItem('ember-log-g' + i).length < ONE * 1.2); assert.ok(L.text(L.cur).length <= PASTE); assert.match(L.text(L.cur), /中間省略/); }
  for (let i = 20; i < 40; i++) { wall += 1000; L.begin('g' + i, 'x'); L.end('完'); } assert.equal(L.list().length, KEEP);
}
{ // 瀏覽器只剩一點空間：先讓出舊紀錄；別的鑰匙絕不刪；完全存不了也不會出錯
  const d = disk(30000); d.m.set('ember-empire-save-v1', 's'.repeat(9000)); d.m.set('別的遊戲', 'x'.repeat(9000)); const L = make(d); for (let i = 0; i < 9; i++) { wall += 1000; L.begin('q' + i, 'x'); for (let j = 0; j < 100; j++) L.line('字'.repeat(40)); L.save(); assert.equal(L.ok, true); }
  assert.equal(d.getItem('ember-empire-save-v1').length, 9000); assert.equal(d.getItem('別的遊戲').length, 9000);
  const D = make({ get length() { throw 1; }, getItem() { throw 1; }, setItem() { throw 1; }, removeItem() { throw 1; } }); D.begin('z', 'x'); tap(D, 1, 1, '鈕'); D.end('完'); assert.equal(D.ok, false); assert.match(D.text(D.cur), /按「鈕」/); assert.deepEqual(D.list(), []); assert.equal(D.room(), false); D.used();
}
console.log('全部通過');
