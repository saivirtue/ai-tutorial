// 遊玩紀錄：每次點擊、遊戲怎麼理解、當時的狀況。每場自動存在自己的手機，玩家自己決定要不要分享，不會上傳。
// 只管記、存、排成文字；畫面和規則不在這裡，所以 node 可以直接測（log.test.mjs）。
// 空間：每場一把鑰匙，場數和總量都有上限，滿了先刪最舊的。存不進去就只留在記憶體，絕不影響遊戲，也不擠掉「繼續上一場」。
const PRE = 'ember-log-';
export const KEEP = 8, ONE = 120000, ALL = 500000, PASTE = 24000; // 最多幾場；一場、全部、貼上時最多幾個字（一個字佔 2 位元組，全部約 1 MB）
const NOBTN = ['空白處', '沒有作用的地方', '小地圖'];
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, r1 = v => Math.round(v * 10) / 10 || 0, clip = (s, n) => s.length > n ? s.slice(0, n) + '…' : s;
const LEGEND = `格式：遊戲時間　動作(螢幕x,y)　地(地圖x,z)　選＝當時選了幾號隊（★是英雄）　鏡頭(x,z)x縮放，有變才寫　停N秒／隔N秒＝和上一下隔多久（真實時間）　→ 遊戲怎麼理解；「沒收到點擊」＝手指按了，瀏覽器卻沒通知遊戲
沒有「點／按／拖」的行是遊戲自己發生的事；「提示」是畫面跳出來的規則說明。地圖 z 越小越靠近對方；據點代號小寫 h 是自己的大篝火、大寫 H 是對方的。連線時兩邊都把自己當下方，對照時座標正負相反、代號大小寫對調。`;

// ls＝localStorage；state()＝{ t, sel:[號碼], cam:{x,z,q} }；now＝真實時間（毫秒）
export function createLog({ version, ls, state, now = () => performance.now() }) {
  let cur = null, act = null, lastAt = 0, lastXY = null, cam = '', dirty = false, size = 0;
  const get = k => { try { return JSON.parse(ls().getItem(k)); } catch { return null; } };
  const keys = () => { try { const s = ls(); return Array.from({ length: s.length }, (_, i) => s.key(i)).filter(k => k?.startsWith(PRE)); } catch { return []; } };
  const drop = k => { try { ls().removeItem(k); } catch { /* 沒差 */ } };
  // 由舊到新；正在打的這場不算
  const olds = () => keys().filter(k => k !== PRE + cur?.id).map(k => ({ k, at: get(k)?.at || 0, n: ls().getItem(k)?.length || 0 })).sort((a, b) => a.at - b.at);
  const room = () => { const o = olds()[0]; if (o) drop(o.k); return !!o; }; // 刪掉最舊的一場；沒得刪回傳 false
  function put(rec) {
    const k = PRE + rec.id, txt = JSON.stringify({ ...rec, L: rec.L.map(show) }), O = olds().filter(o => o.k !== k); let sum = O.reduce((n, o) => n + o.n, txt.length);
    while (O.length && (O.length >= KEEP || sum > ALL)) { const o = O.shift(); sum -= o.n; drop(o.k); }
    for (;;) try { ls().setItem(k, txt); return true; } catch { const o = O.shift(); if (!o) return false; drop(o.k); }
  }
  const push = x => { if (!cur || cur.end) return; cur.L.push(x); dirty = true; cur.shared = false; size += typeof x === 'string' ? x.length + 3 : 60; if (size > ONE) { const cut = Math.floor(cur.L.length / 4); cur.L.splice(cut, cut, '（太長了，中間省略一段）'); size = cur.L.reduce((n, l) => n + show(l).length + 3, 0); } };
  const line = t => push(`${mmss(state().t)} ${t}`);
  // 一下點擊：按下時先占好位置，放開後才知道結果，所以先放物件，存檔時才變成文字
  function show(a) {
    if (typeof a === 'string') return a; const n = a.n > 1 ? `（連續 ${a.n} 次）` : '';
    return `${a.t} ${a.kind}${a.what ? `「${a.what}」` : ''}${a.at}${a.map}${a.sel}${a.cam}${a.gap}${n}${a.res.length ? ' → ' + a.res.join('；') : a.kind === '點' ? ' → 沒反應' : a.kind.endsWith('按') && !NOBTN.includes(a.what) ? ' → 沒收到點擊' : ''}`;
  }
  const camNow = () => { const c = state().cam, k = ` 鏡頭(${Math.round(c.x)},${Math.round(c.z)})x${r1(c.q)}`; if (k === cam) return ''; cam = k; return k; };
  const L = {
    get cur() { return cur; }, line, room,
    begin(id, head, seed) { act = null; cam = ''; lastAt = 0; const old = cur?.id === id ? cur : get(PRE + id); if (old && Array.isArray(old.L)) { cur = old; cur.end = ''; line(`接回這場（v${version}）`); } else { cur = { id, at: Date.now(), v: version, head, end: '', shared: false, dur: 0, L: seed || [] }; } size = cur.L.reduce((n, l) => n + show(l).length + 3, 0); dirty = true; L.save(); },
    // what＝按鈕上的字（點地圖就不給）；map＝地圖位置
    down(x, y, what, map) {
      if (!cur || cur.end) return; const s = state(), t = now(), g = lastAt ? (t - lastAt) / 1000 : 0, close = lastXY && Math.hypot(x - lastXY.x, y - lastXY.y) < 44;
      act = { t: mmss(s.t), kind: what === undefined ? '點' : '按', what: what && clip(what, 16), at: `(${Math.round(x)},${Math.round(y)})`, map: map ? ` 地(${r1(map.x)},${r1(map.z)})` : '', sel: s.sel.length ? ` 選${s.sel.join(',')}` : '', cam: camNow(), gap: g >= 5 ? ` 停${Math.round(g)}秒` : g && g < 1 ? ` 隔${r1(g)}秒${close ? '連點' : ''}` : '', res: [], from: t, up: 0 };
      lastAt = t; lastXY = { x, y }; push(act);
    },
    pinch() { if (act && !act.up) act.pinch = true; },
    up(moved) {
      if (!act || act.up || !cur) return; const t = now(); act.up = lastAt = t; dirty = true;
      if (act.pinch || moved) { // 連續拖好幾下合成一行，只留最後停在哪
        const map = act.kind === '點' || act.what === '小地圖'; act.kind = act.pinch ? '縮放' : map ? '拖地圖' : '滑動'; act.map = ''; if (map) { cam = ''; act.cam = camNow(); }
        const i = cur.L.lastIndexOf(act), p = cur.L[i - 1]; if (p && typeof p === 'object' && p.kind === act.kind && p.what === act.what && !p.res.length && !act.res.length) { p.n = (p.n || 1) + 1; p.cam = act.cam || p.cam; cur.L.splice(i, 1); act = p; act.up = t; }
      } else if (t - act.from > 450) act.kind = act.kind === '點' ? '長按地圖' : '長按';
    },
    did(t) { if (act && (!act.up || now() - act.up < 400)) { act.res.push(t); dirty = true; size += t.length; } else line('（鍵盤或自動）' + t); }, // 遊戲怎麼理解剛才那一下
    ran() { if (act && !act.res.length && (!act.up || now() - act.up < 400)) { act.res.push('有執行'); dirty = true; } }, // 按鈕有反應，但沒有別的好說
    end(t) { if (!cur || cur.end) return; act = null; cur.dur = state().t; cur.end = t; dirty = true; L.save(); },
    save() { if (!cur || !dirty) return; if (!cur.end) cur.dur = state().t; dirty = false; try { L.ok = put(cur); } catch { L.ok = false; } },
    list: () => keys().map(get).filter(r => r?.id && Array.isArray(r.L)).sort((a, b) => b.at - a.at),
    used: () => keys().reduce((n, k) => n + (ls().getItem(k)?.length || 0) * 2, 0),
    shared(id) { const r = cur?.id === id ? cur : get(PRE + id); if (!r) return; r.shared = true; try { put(r); } catch { /* 沒差 */ } },
    // max＝最多幾個字；太長就省略中間，開頭和結尾最重要
    text(r, max = PASTE) {
      const d = new Date(r.at), head = `餘燼帝國遊玩紀錄 v${r.v}　場號 ${String(r.id).slice(-5)}\n${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}　${r.head}\n結果：${r.end || '還沒打完'}（${mmss(r.dur || 0)}）\n${LEGEND}\n---\n`, A = r.L.map(show), left = max - head.length - 40, all = A.join('\n'); if (all.length <= left) return head + all;
      const a = [], b = []; let n = 0, i = 0, j = A.length; while (i < j && n + A[i].length < left / 3) { n += A[i].length + 1; a.push(A[i++]); } while (j > i && n + A[j - 1].length < left) { n += A[--j].length + 1; b.unshift(A[j]); }
      return head + [...a, `（太長，中間省略 ${j - i} 行；用「傳檔案」可以拿到完整的）`, ...b].join('\n');
    },
  };
  return L;
}
