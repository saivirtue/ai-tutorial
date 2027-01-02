// 兩人連線對戰：房間、配對畫面、同步。連線本身在 net.js，規則一律由開房間的那支（房主）算。
// 房主每 0.1 秒把整個局面傳給客人；客人把局面「轉半圈、敵我對調」後再畫，所以兩邊都覺得自己是下方的 0 號，main.js 和 view.js 不用分誰是誰。
import * as R from './rules.js';
import { Link, phone, probe } from './net.js';
import { assign, stance } from './auto.js';
const $ = id => document.getElementById(id), SEND = .1, REST = 15000, LONG = 15000, KEEP = 'ember-duo', KEEP_T = 15 * 60000, fresh = n => typeof n === 'number' && isFinite(n);

// ---------- 換邊：靠欄位名稱判斷，規則新增的欄位照同樣的命名就會自動換 ----------
// x、z＝座標；own、home、win＝哪一方；id、to、site、rest、drain、at2、a（指令的參數）、par（從哪座接火）＝據點代號（單一字母）；face＝面向
const flipId = v => typeof v === 'string' && v.length === 1 && v !== 'o' ? (v === v.toLowerCase() ? v.toUpperCase() : v.toLowerCase()) : v, SITE = new Set(['id', 'to', 'site', 'rest', 'drain', 'at2', 'a', 'par']), SIDE = new Set(['own', 'home', 'win']), PAIR = new Set(['side', 'fac', 'uses', 'form']);
export function flip(o, key) {
  if (typeof o === 'string') return SITE.has(key) ? flipId(o) : o.replace(/[<>"'&`]/g, ''); // 名字會放進畫面，別人傳來的符號先拿掉
  if (typeof o === 'number') return key === 'x' || key === 'z' ? -o : SIDE.has(key) && (o === 0 || o === 1) ? 1 - o : key === 'face' ? o + Math.PI : o;
  if (Array.isArray(o)) { const a = o.map(v => flip(v, key)); return PAIR.has(key) && a.length === 2 ? a.reverse() : a; }
  if (o && typeof o === 'object') { const r = {}; for (const k in o) if (k !== 'idx' && k !== '__proto__') r[k] = flip(o[k], k); return r; }
  return o;
}
const pack = S => { const { ev, shots, idx, seed, uses, ...o } = S; return o; }, slim = (k, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v;
export function unpack(m) { const S = flip(m); S.idx = Object.fromEntries(S.sites.map((s, i) => [s.id, i])); S.ev = []; S.shots = []; S.seed = 1; S.uses = [[], []]; return S; }

// ---------- 客人下的指令：房主檢查過才執行 ----------
const isSite = v => R.SITES.some(s => s.id === v), isTo = (t, S) => !!t && typeof t === 'object' && (isSite(t.site) || S.relics.some(r => r.id === t.relic) || S.caps.some(c => c.id === t.cap) || S.walls.some(w => w.id === t.wall) || fresh(t.x) && fresh(t.z));
const CHECK = {
  light: ([id, k]) => isSite(id) && Object.hasOwn(R.POST, k), convert: ([id, k]) => isSite(id) && Object.hasOwn(R.POST, k), train: ([id, k]) => isSite(id) && R.TROOPS.includes(k), raiseBeacon: ([id]) => isSite(id), upgrade: ([id, k]) => isSite(id) && typeof k === 'string', buildWall: ([id]) => isSite(id),
  evolve: ([k, o]) => Object.hasOwn(R.EVO, k) && Object.hasOwn(R.EVO[k], o),
  grow: ([k]) => ['long', 'temper', 'blaze', 'heir'].includes(k), usePower: () => true, order: ([ids, to], S) => Array.isArray(ids) && ids.length < 30 && isTo(to, S),
  recall: ([L], S) => Array.isArray(L) && L.length < 30 && L.every(o => o && fresh(o.id) && isTo(o.to, S) && fresh(o.slot) && fresh(o.sp) && o.sp > 0 && o.sp < 4 && fresh(o.obey) && ['go', 'hold'].includes(o.mode) && (o.rest === false || isSite(o.rest)) && (!o.duty || !o.duty.site || isSite(o.duty.site)) && (!o.guard || fresh(o.guard.slot) && (isSite(o.guard.site) || fresh(o.guard.x) && fresh(o.guard.z)))),
  stance: ([ids, v]) => Array.isArray(ids) && ids.length < 30 && ['patrol', 'guard'].includes(v),
};
// 下指令：派兵時順便記住是玩家交代的，巡邏才不會把人叫走（auto.js）
const give = (S, own, k, a) => { if (k === 'stance') return stance(S, own, ...a); const ok = R[k](S, own, ...a); if (k === 'order') assign(S, own, ...a); return ok; };
export function run(S, m) { try { return Object.hasOwn(CHECK, m.k) && Array.isArray(m.a) && CHECK[m.k](m.a, S) ? give(S, 1, m.k, m.a) : false; } catch { return false; } }

const WHY = {
  nobroker: '配對服務沒有回應。先確認手機有網路，過幾分鐘再試一次。', noroom: '找不到這個房間。看一下房號有沒有打錯，還有對方的畫面是不是還停在房號那一頁。', full: '這個房間已經有人在玩了。', taken: '這個房號有人在用，再開一次就會換一個。',
  silent: '房間還在，但是對方的手機沒有回應。請對方讓遊戲停在房號那一頁、螢幕不要關，再試一次。',
  blocked: '找到對方了，但是兩支手機接不通。', left: '對方離開了，這場就到這裡。', mine: '這支手機的遊戲是舊版。按下面更新，存檔不會不見。更新完再連一次。', his: '對方手機的遊戲是舊版。請他按「更新遊戲」，再重新連一次。',
};

// 接不通時該做什麼。這支是 Android 17 以上就直接說是它，不是的話提醒看另一支
const ALLOW = '到手機的「設定」→「應用程式」→「Chrome」→「權限」→「鄰近裝置」，選「允許」，再把 Chrome 完全關掉重開';
const steps = () => `<ol>${phone.denied ? '<li><b>這個網站的區域網路權限被關掉了。</b>點網址列左邊的圖示，打開「權限」，把區域網路改成允許。</li>' : ''}<li>${phone.android >= 17 ? `<b>最可能是這支手機擋住了。</b>${ALLOW}。` : `如果有一支是 <b>Android 17</b> 以上，${ALLOW}。`}用別的瀏覽器時，選那個瀏覽器。</li><li>兩支都關掉 VPN，確認連同一個 Wi-Fi，不要用訪客網路。</li></ol>`;

const older = (a, b) => { const [x, y] = [a, b].map(v => String(v).split('.').map(Number)); return x[0] !== y[0] ? x[0] < y[0] : x[1] < y[1]; }; // 0.9 比 0.13 舊

// G：main.js 給的東西 { version, pref, start, title, demo, toast, setPause, sound, ic, get S, get cine, get paused, get playing }
export function createDuo(G) {
  const D = { on: false, host: false }, el = $('duo'), box = el.firstElementChild; let L = null, view = '', why = '', fac = ['keep', 'bone'], map = 0, there = false, ready = false, mineReady = false, away = false, cut = false, ev = [], shots = [], wait = 0, live = false, lock = null, code = '', gid = 0, by = 0, rested = -1e9, since = 0, sent = 0, kept = 0, news = '';
  const guest = () => D.on && !D.host, names = Object.keys(R.FACTION);
  const hash = v => { try { history.replaceState(null, '', location.pathname + location.search + (v ? '#r=' + v : '')); } catch { /* 沒差 */ } };

  // ---------- 畫面 ----------
  const seg = (id, list, now) => `<div class="seg" data-g="${id}">${list.map(([k, n, off]) => `<button data-v="${k}" class="${k == now ? 'on' : ''}" ${off ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
  function draw() {
    let h = ''; const back = '<button class="sec" data-k="back">回標題</button>', log = '<button class="sec" data-k="log">複製連線紀錄</button>';
    if (view === 'menu') h = `<h2>跟家人連線玩</h2><p>一人一支手機或電腦，連同一個 Wi-Fi。一個人開房間，另一個人加入，誰開都可以。</p>${news ? `<div class="tip">有新版 v${news}，要先更新才能和新版的人連線。存檔不會不見。<button data-k="update">更新遊戲</button></div>` : ''}${phone.android >= 17 && !G.pref.linked ? `<p class="tip">這支是 Android ${phone.android}，第一次玩要先${ALLOW}。不然會連不上。</p>` : ''}<button class="go" data-k="host">開房間</button><div class="join"><input id="code" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="四位數房號" aria-label="房號" value="${code}"><button data-k="join">加入</button></div>${back}`;
    else if (view === 'busy') h = `<h2>${why}</h2><p>通常幾秒鐘就好，最久半分鐘。兩支手機的螢幕都先不要關。</p>${back}`;
    else if (view === 'fail') h = `<h2>${why === 'left' ? '對方離開了' : '沒有連上'}</h2><p>${WHY[why] || '連線中斷了。'}</p>${why === 'blocked' ? steps() : ''}<button class="go" data-k="${why === 'mine' ? 'update">更新遊戲' : why === 'left' ? 'again">再連一次' : 'again">再試一次'}</button>${why === 'left' ? '' : log}${back}`;
    else if (view === 'wait') h = `<h2>等對方加入</h2>${why === 'old' ? '<p class="miss">剛才加入的手機是舊版。請他按「更新遊戲」，再用同一個房號加入。</p>' : why ? `<p class="miss">剛才有人要加入，但是兩支手機接不通。</p>${steps()}` : ''}<div class="room">${code}</div><div id="qr"></div><p>另一支手機用相機掃這個圖，或打開遊戲按「跟家人連線玩」，輸入上面的房號。兩支都要連同一個 Wi-Fi，這一頁先不要關。</p>${why === 'missed' ? log : ''}${back}`;
    else if (view === 'room') { const me = D.host ? 0 : 1, f = fac[me], o = fac[1 - me], P = R.POWER[f], X = R.POST[R.FACTION[f].post], U = R.UNIT['h' + f];
      h = `<h2>${L?.up ? '連上了' : '對方斷線了'}</h2><p>${L?.up ? `<span id="rtt">${speed()}</span>` : '等他連回來就能開始。'}</p><div class="pickrow"><span>你是</span>${seg('fac', names.map(k => [k, R.FACTION[k].n, k === o]), f)}<span>對方</span><b>${R.FACTION[o].n}</b><span>地圖</span>${D.host ? seg('map', R.MAPS.map((m, i) => [i, m.n]), map) : `<b>${R.MAPS[map].n}</b>`}</div><p class="about"><b>${U.n}</b>：${U.d}。<br><b>${X.n}</b>：${X.d}。<br><b>${P.n}</b>：${P.d}。</p>${D.host ? `<button class="go" data-k="start" ${L?.up && there ? '' : 'disabled'}>${there ? '點火開始' : '等對方準備好'}</button>` : '<p>等房主按開始。</p>'}${log}${back}`; }
    box.innerHTML = h; if (view === 'wait') qr();
  }
  const speed = () => L?.rtt ? `延遲 ${L.rtt} 毫秒${L.relay ? '。兩支手機不能直接互通，改走轉送站，會慢一點' : ''}` : '';
  const show = (v, w = '') => { view = v; why = w; el.classList.add('on'); $('title').classList.remove('on'); draw(); };
  async function qr() { const at = $('qr'), url = location.origin + location.pathname + '#r=' + code; try { const { qrcode } = await import('./vendor/qrcode.js'), q = qrcode(0, 'M'); q.addData(url); q.make(); at.innerHTML = q.createSvgTag({ cellSize: 4, margin: 12, scalable: true }); } catch { at.remove(); } }
  // 上方那條：為什麼停住、現在能做什麼。等太久就給一顆離開的按鈕，不會困在這裡
  const bar = (t, b = '', k = '') => { const h = t + '|' + b, e = $('duobar'); if (e._h !== h) { e._h = h; e.innerHTML = `<span>${t}</span>${b ? `<button data-k="${k}">${b}</button>` : ''}`; } e.classList.toggle('on', !!t); };
  $('duobar').onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k === 'go') D.pause(false); else if (k === 'out') G.title(); };
  const banner = () => {
    const on = D.on && G.playing && live && !G.S?.over, stop = on && (cut || away || L.quiet || !G.cine && !(ready && mineReady)); if (!stop) since = 0; else since ||= Date.now(); const long = stop && Date.now() - since > LONG;
    if (stop) bar(cut ? '連線斷了，正在接回來' : away ? '對方離開畫面了，等他回來' : L.quiet ? '訊號不穩，等一下對方' : '等對方準備好', long ? '不等了' : '', 'out'); else if (on && G.paused) bar(by ? '對方按了暫停' : '你按了暫停', '繼續', 'go'); else bar('');
  };

  // ---------- 房間 ----------
  function open(host) {
    L?.close(); D.on = true; D.host = host; gid = 0; live = cut = there = ready = mineReady = away = false; if (host) { fac = [G.pref.me, G.pref.foe]; map = G.pref.map; }
    L = new Link(code, host, {
      state: (s, w) => { if (s === 'fail') { D.on = false; forget(); if (w === 'taken' && host) { code = String(1000 + Math.random() * 9000 | 0); return open(true); } live = false; if (G.playing) G.title(true); return show('fail', w); } if (live || view === 'room' && s !== 'wait') return; s === 'wait' ? show('wait', w) : show('busy', s === 'broker' ? '第 1 步：接上配對服務' : s === 'dial' && !host ? '第 2 步：找對方的房間' : '第 3 步：找到對方，正在接通'); },
      open: () => { cut = away = false; if (!G.pref.linked) { G.pref.linked = true; G.savePref(); } L.send({ t: 'hi', v: G.version, away: document.hidden }); if (host) { if (live) again(true); else lobby(); } else if (!live) L.send({ t: 'here' }); if (!live) show('room'); },
      lost: () => { cut = true; there = false; if (!live) draw(); }, msg,
    });
  }
  const lobby = () => L.send({ t: 'room', fac, map });
  const again = now => { if (!now && Date.now() - sent < 3000) return; sent = Date.now(); ready = false; L.send({ t: 'start', g: gid, S: pack(G.S), again: true, pause: G.paused }); if (mineReady) L.send({ t: 'ready' }); if (G.S.over && !ev.some(e => e.t === 'over')) ev.push({ t: 'over', win: G.S.over.win }); }; // 客人斷線或重新整理後，直接接回同一場
  function begin(S, rest) { snapAt = snapGap = 0; R.useMap(S.map); live = true; L.locked = true; ev = []; shots = []; wait = 0; ready = mineReady = D.left = D.waiting = false; since = 0; rested = -1e9; el.classList.remove('on'); G.start(S, rest); keep(); awake(); }
  // 每秒報一次自己的狀況。單次的通知掉了也會在這裡補回來，不會有一邊一直等
  const status = () => { if (L?.up) L.send({ t: 'st', g: live ? gid : 0, ready: mineReady, away: document.hidden, ...(D.host ? { pause: G.paused, by: 1 - by } : {}) }); };
  function heard(m) {
    away = !!m.away; if (!live) return; if (m.g !== gid) { if (G.S.over) D.waiting = m.g === 0; else if (D.host) again(); return; } // 對方不在這一場：還沒打完就再叫他一次
    D.waiting = false; ready = !!m.ready; if (!D.host && !!m.pause !== G.paused) paused(!!m.pause, m.by);
  }
  // 重新整理、手機把網頁收掉再打開：記得剛才在哪一場，自動接回去。房主連局面一起記
  const forget = () => { try { sessionStorage.removeItem(KEEP); } catch { /* 沒差 */ } };
  function keep() { kept = Date.now(); if (G.S.over) return forget(); try { sessionStorage.setItem(KEEP, JSON.stringify({ v: G.version, at: kept, host: D.host, code, gid, who: L.guest, S: D.host ? { ...G.S, ev: [], shots: [] } : null })); } catch { /* 存不了就算了 */ } }
  Object.defineProperty(D, 'gid', { get: () => gid }); // 這一場的編號，兩支手機相同，遊玩紀錄用它配對
  D.resume = () => {
    let k = null; try { k = JSON.parse(sessionStorage.getItem(KEEP)); } catch { /* 沒有 */ } if (!k || k.v !== G.version || !(Date.now() - k.at < KEEP_T)) return false; code = k.code; if (!k.host) { hash(code); open(false); return true; }
    open(true); fac = k.S.fac; map = k.S.map; gid = k.gid; L.ever = true; L.guest = k.who; begin(k.S, true); cut = true; return true;
  };
  function msg(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') { away = !!m.away; if (m.v !== G.version) { const me = older(G.version, m.v); if (D.host && !live && !me) return L.kick('old', 800); const l = L; D.on = false; l.close(); live = false; forget(); if (G.playing) G.title(true); show('fail', me ? 'mine' : 'his'); } }
    else if (m.t === 'bye') { if (live && G.S.over) { D.quit(true); D.left = true; } else if (D.host && !live) { there = false; L.kick(); G.toast('對方離開房間了', 'bad'); } else { D.quit(true); G.title(); show('fail', 'left'); } }
    else if (m.t === 'st') heard(m);
    else if (m.t === 'pause') { if (D.host) { if (live) order(!!m.on, 1); } else if (live) paused(!!m.on, m.by); } else if (m.t === 'away') away = !!m.on; else if (m.t === 'ready') ready = true;
    else if (D.host) {
      if (m.t === 'here') { if (live) { if (G.S.over) D.waiting = true; else again(); } else if (!there) { there = true; lobby(); draw(); } } else if (m.t === 'pick' && !live && names.includes(m.fac) && m.fac !== fac[0]) { fac[1] = m.fac; lobby(); scene(); draw(); }
      else if (m.t === 'cmd' && live && !G.S.over) run(G.S, flip(m));
    } else if (m.t === 'room') { if (!Array.isArray(m.fac) || !m.fac.every(f => names.includes(f)) || !R.MAPS[m.map]) return; fac = m.fac; map = m.map; if (!live) { scene(); draw(); } }
    else if (m.t === 'start') { if (m.S?.sites) { fac = m.S.fac; map = m.S.map; gid = m.g; begin(unpack(m.S), !!m.again); if (m.pause) G.setPause(true, true); } }
    else if (m.t === 'back') { if (!live) L.send({ t: 'here' }); else if (G.S.over) D.waiting = true; }
    else if (m.t === 'snap' && live && m.S?.sites) take(m);
  }
  const scene = () => { if (!G.playing) G.demo(D.host ? fac : [fac[1], fac[0]], map); };

  // ---------- 同步 ----------
  let snapAt = 0, snapGap = 0; D.lag = () => { const g = snapGap; snapGap = 0; return `網路來回 ${L?.rtt || 0} 毫秒${D.host ? '' : `，對方消息最久隔 ${(g / 1000).toFixed(2)} 秒`}`; }; // 寫進遊玩紀錄
  function take(m) { // 客人收到新局面：人物從現在畫的位置滑過去，不要用跳的；下一次消息晚到時，先順著原本的方向走，最多 0.4 秒
    const at = performance.now(); if (snapAt) snapGap = Math.max(snapGap, at - snapAt); snapAt = at;
    const S = G.S, N = unpack(m.S), old = new Map([...S.squads, ...S.shadows, ...S.workers].map(e => [e.id, e])); delete N.ev; delete N.shots; for (const k of ['squads', 'shadows', 'workers']) for (const e of N[k]) { const o = old.get(e.id); e.tx = e.x; e.tz = e.z; const gap = N.t - (o?.st ?? N.t); e.st = N.t; if (o && gap > .02 && gap < 1 && Math.hypot(o.lx - e.x, o.lz - e.z) < 6) { e.vx = (e.x - o.lx) / gap; e.vz = (e.z - o.lz) / gap; } else if (o && gap <= .02) { e.vx = o.vx; e.vz = o.vz; } e.lx = e.x; e.lz = e.z; e.age = 0; if (o && Math.hypot(o.x - e.x, o.z - e.z) < 6) { e.x = o.x; e.z = o.z; } }
    const end = S.over; Object.assign(S, N); if (S.over && !end && !m.ev?.some(e => e.t === 'over')) (m.ev ||= []).push({ t: 'over', win: m.S.over.win }); if (Array.isArray(m.ev)) S.ev.push(...flip(m.ev)); if (Array.isArray(m.shots)) S.shots.push(...flip(m.shots));
  }
  D.tap = S => { if (!D.on || !D.host || !live) return; for (const e of S.ev) if (ev.length < 300 || e.t === 'over') ev.push(e); for (const s of S.shots) if (!s.sent) { s.sent = true; if (shots.length < 60) { const { sent, ...o } = s; shots.push(o); } } }; // 畫面用掉事件之前，先留一份給客人
  D.act = (k, ...a) => { const S = G.S; D.acted = S.t; const ok = give(S, 0, k, a); if (guest()) { S.ev.length = 0; if (ok !== false) L.send({ t: 'cmd', k, a }); } return ok; }; // 客人先自己照做一次，按下去馬上有反應；真正的結果以房主為準
  D.hold = () => D.on && live && !G.S.over && (cut || away || !ready || !mineReady || L.quiet);
  D.frame = dt => { // 每一格都會叫；回傳 true＝這支不用自己算規則
    if (!D.on || !live) return false; if (!mineReady && !G.cine) { mineReady = true; L.send({ t: 'ready' }); } banner();
    if (D.host) { if ((wait += dt) >= (L.relay ? SEND * 3 : SEND) && !L.busy && L.up) { wait = 0; if (L.send({ t: 'snap', S: pack(G.S), ev, shots }, slim)) { ev = []; shots = []; } } return false; }
    const S = G.S, k = 1 - Math.exp(-dt * 13); if (!G.paused && !D.hold()) { S.t += dt; for (const L of [S.squads, S.shadows, S.workers]) for (const e of L) if (e.tx !== undefined) { if (e.vx !== undefined && e.age < .4) { e.age += dt; e.tx += e.vx * dt; e.tz += e.vz * dt; } e.x += (e.tx - e.x) * k; e.z += (e.tz - e.z) * k; } } return true;
  };
  // 暫停以房主為準，兩邊才不會一邊停一邊跑。剛繼續的十五秒內不能再停，不然亂按的人會讓另一個人整場動不了
  function paused(on, who) { if (G.paused && !on) rested = Date.now(); by = who; G.setPause(on, true); }
  function order(on, who) { if (on !== G.paused && !(on && Date.now() - rested < REST)) paused(on, who); L.send({ t: 'pause', on: G.paused, by: 1 - by }); }
  D.pause = on => { if (!D.on || !live) return; const left = Math.ceil((REST - Date.now() + rested) / 1000); if (on && left > 0) return G.toast(`剛剛才暫停過，再 ${left} 秒才能再停`); if (D.host) order(on, 0); else if (!L.send({ t: 'pause', on })) G.toast('連線斷了，接回來才能按'); };
  D.lobby = () => { live = false; gid = 0; forget(); L.locked = false; there = false; G.title(true); banner(); if (!D.on) return; show('room'); scene(); if (!D.host) L.send({ t: 'here' }); else L.send({ t: 'back' }); };
  D.quit = quiet => { D.left = D.waiting = false; if (L) { forget(); if (!quiet) L.send({ t: 'bye' }); L.close(); L = null; hash(''); } D.on = live = cut = away = false; gid = 0; el.classList.remove('on'); banner(); lock?.release?.().catch(() => {}); lock = null; };
  async function awake() { try { lock = await navigator.wakeLock.request('screen'); } catch { /* 不支援就算了 */ } } // 對戰時螢幕不要自己關掉
  document.addEventListener('visibilitychange', () => { if (!D.on) return; if (document.hidden && live) keep(); L?.send({ t: 'away', on: document.hidden }); if (!document.hidden && live) awake(); });
  setInterval(() => { status(); if (live && G.playing && Date.now() - kept > 4000) keep(); const r = $('rtt'); if (r) r.textContent = speed(); if (L?.up && !D.host && !live && view === 'room') L.send({ t: 'here' }); }, 1000); // 在房間裡的客人每秒報到一次：剛連上的第一句話偶爾會掉

  el.addEventListener('pointerdown', () => G.sound.init(G.pref.me));
  el.onclick = async e => {
    const g = e.target.closest('[data-v]'), b = e.target.closest('[data-k]'); if (g && !g.disabled) { const v = g.dataset.v; if (g.parentNode.dataset.g === 'map') { map = +v; lobby(); } else if (D.host) { fac[0] = v; lobby(); } else { fac = [fac[0], v]; L.send({ t: 'pick', fac: v }); } scene(); return draw(); }
    if (!b || b.disabled) return; const k = b.dataset.k;
    if (k === 'back') { D.quit(); G.title(); } else if (k === 'update') { b.disabled = true; b.textContent = '更新中'; window.emberUpdate ? window.emberUpdate() : location.reload(); } else if (k === 'host') { code = String(1000 + Math.random() * 9000 | 0); open(true); }
    else if (k === 'join') { code = $('code').value.replace(/\D/g, ''); if (code.length !== 4) { $('code').focus(); return; } hash(code); open(false); } else if (k === 'again') { const h = L?.host; if (h === false) open(false); else show('menu'); }
    else if (k === 'log') { b.textContent = await G.copy(`餘燼帝國連線紀錄 v${G.version}（${D.host ? '房主' : '客人'}）\n${navigator.userAgent}\n${(L?.log || []).join('\n')}`) ? '複製好了，貼給我就行' : '這個瀏覽器不給複製'; }
    else if (k === 'start') { const S = R.newGame((Date.now() ^ Math.random() * 1e9) >>> 0, 1, { map, fac: [...fac], pvp: true }); gid = 1 + Math.random() * 1e9 | 0; sent = Date.now(); L.send({ t: 'start', g: gid, S: pack(S) }); begin(S, false); }
  };
  probe.then(() => { if (view === 'menu' && el.classList.contains('on') && phone.android >= 17 && !$('code').value) draw(); });
  D.menu = () => { const m = /^#r=(\d{4})$/.exec(location.hash); if (m) code = m[1]; show('menu'); window.emberLatest?.().then(v => { if (v && older(G.version, v)) { news = v; if (view === 'menu' && !$('code').value || view === 'menu' && $('code').value === code) draw(); } }); }; // 遊戲開著很久沒關的話，這裡會發現有新版
  D.invited = () => /^#r=\d{4}$/.test(location.hash);
  return D;
}
