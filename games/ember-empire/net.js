// 兩支裝置直接連線（WebRTC）。不懂遊戲規則，只負責連上、傳資料、斷了再接。
// 網頁自己找不到同一個 Wi-Fi 裡的對方，所以第一次要靠 PeerJS 的免費公用配對服務交換「怎麼找到我」；連上之後遊戲資料兩支裝置直接傳。
// 直接傳不了時沒有備援：PeerJS 的免費轉送站 2023 年底就停了。要備援得自己申請轉送站，填進 RELAY。
// 一定要用官方的 PeerJS 程式：那個服務收到別種格式的訊息會直接斷線。
const { ice, ...LOCAL } = globalThis.EMBER_BROKER || {}; // 自動測試用：本機的配對服務和轉送站
const RELAY = []; // 例：[{ urls: 'turns:主機:443', username: '…', credential: '…' }]
const ICE = globalThis.EMBER_BROKER ? ice || {} : { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...RELAY] };
const DEAD = 9000, TRY = 25000, rnd = () => Math.random().toString(36).slice(2, 12);
const mem = k => { try { let v = sessionStorage.getItem(k); if (!v) sessionStorage.setItem(k, v = rnd()); return v; } catch { return rnd(); } };

// 這支裝置會不會被系統擋住同一個 Wi-Fi 的連線：Android 17 起，Chrome 這類瀏覽器要有「鄰近裝置」權限；Chrome 自己另外還有每個網站的「區域網路」權限
export const phone = { android: 0, denied: false };
export const probe = (async () => {
  try { const u = navigator.userAgentData, v = u?.platform === 'Android' && await u.getHighEntropyValues(['platformVersion']); if (v) phone.android = parseInt(v.platformVersion) || 0; } catch { /* 查不到就算了 */ }
  for (const name of ['local-network-access', 'local-network']) try { const r = await navigator.permissions.query({ name }); phone.lan = r.state; if (r.state === 'denied') phone.denied = true; } catch { /* 沒有這種權限 */ }
})();

// on：state(狀態, 說明)、open(是不是重新接上)、msg(內容)、lost()
// 狀態：broker 找配對服務、wait 等人加入、dial 正在找對方、link 對方回應了、fail 沒連上（taken／nobroker／noroom 沒這個房間／silent 對方沒回應／full／blocked 找得到但接不通）
export class Link {
  constructor(code, host, on) {
    Object.assign(this, { code, host, on, who: mem('ember-who'), id: `ember-empire-${code}${host ? '' : '-' + rnd()}`, room: `ember-empire-${code}`, peer: null, conn: null, up: false, ever: false, locked: false, closed: false, rtt: 0, relay: false, heard: 0, began: 0, log: [], t0: Date.now() });
    this.note(host ? '開房間' : '加入房間'); const net = navigator.connection?.type; if (net) this.note('這支用的網路 ' + net); probe.then(() => { if (phone.android) this.note('Android ' + phone.android); if (phone.lan) this.note('網站的區域網路權限 ' + phone.lan); }); on.state('broker'); this.timer = setInterval(() => this.beat(), 1000); this.born = Date.now(); this.start();
  }
  note(t) { this.log.push(`${((Date.now() - this.t0) / 1000).toFixed(1)} ${t}`); if (this.log.length > 120) this.log.shift(); }
  fail(why) { if (this.closed) return; if (this.his) this.note('對方的路 ' + ([...this.his].join('、') || '沒收到')); this.note('失敗：' + why); this.close(); this.on.state('fail', why); }
  // ---------- 配對服務 ----------
  async start() {
    try { await import('./vendor/peerjs.js'); } catch { return this.fail('nobroker'); } if (this.closed) return;
    const p = this.peer = new globalThis.peerjs.Peer(this.id, { debug: 0, config: ICE, ...LOCAL });
    p.on('open', () => { this.note('配對服務接上'); if (this.host) { if (!this.ever) this.on.state('wait'); } else if (!this.up) this.dial(); });
    p.on('disconnected', () => { this.note('配對服務斷了'); });
    p.on('connection', c => this.host ? this.greet(c) : c.close());
    p.on('error', e => { if (this.closed) return; this.note('配對服務：' + e.type); if (e.type === 'unavailable-id') { if (!this.ever) this.fail('taken'); } else if (e.type === 'peer-unavailable') { if (!this.ever) this.fail('noroom'); } else if (!this.ever && ['browser-incompatible', 'ssl-unavailable', 'invalid-key'].includes(e.type)) this.fail('nobroker'); });
  }
  greet(c) { // 有人要進房間。已經有人在玩就請他走；斷線時也替原本那位留著位子
    const who = c.metadata?.who; if (this.guest && who !== this.guest && (this.up || this.locked)) { this.note('擋下第三個人'); c.on('open', () => { c.send('{"t":"full"}'); setTimeout(() => c.close(), 1000); }); return; }
    this.guest = who; this.seen = false; this.note('有人要加入'); if (this.up) { this.drop(); this.on.lost(); } // 他那邊先發現斷線：舊的收掉，兩邊都停下來等
    if (!this.ever) this.on.state('dial'); this.wire(c);
  }
  // ---------- 直接連線 ----------
  dial() { if (this.closed || this.up || !this.peer?.open) return; if (!this.ever) this.on.state('dial'); this.note('找對方'); this.seen = false; const c = this.peer.connect(this.room, { serialization: 'raw', reliable: true, metadata: { who: this.who } }); if (c) this.wire(c); }
  wire(c) {
    this.drop(); this.conn = c; this.began = Date.now(); const pc = c.peerConnection;
    const mine = new Set(), his = this.his = new Set(), kind = t => { const type = / typ (\w+)/.exec(t)?.[1], at = t.split(' ')[4] || ''; return type && `${{ host: '同網路', srflx: '對外', prflx: '對外', relay: '轉送' }[type] || type}${/\.local$/.test(at) ? '（隱藏）' : at.includes(':') ? '（v6）' : ''}`; }; // 只記種類，不記位址
    if (pc) {
      pc.addEventListener('icecandidate', e => { const k = e.candidate?.candidate && kind(e.candidate.candidate); if (k && !mine.has(k)) { mine.add(k); this.note('我的路 ' + k); } }); pc.addEventListener('icecandidateerror', e => { if (this.conn === c && !this.up) this.note(`查路失敗 ${e.errorCode} ${String(e.url).split('?')[0]}`); });
      const add = pc.addIceCandidate; pc.addIceCandidate = function (x, ...r) { const k = x?.candidate && kind(x.candidate); if (k) his.add(k); return add.call(this, x, ...r); };
      pc.addEventListener('signalingstatechange', () => { if (this.conn === c && pc.remoteDescription && !this.seen) { this.seen = true; this.note('對方回應了'); if (!this.host && !this.ever) this.on.state('link'); } });
      pc.addEventListener('iceconnectionstatechange', () => { if (this.conn === c) this.note('找路 ' + pc.iceConnectionState); });
      pc.addEventListener('connectionstatechange', () => { if (this.conn !== c) return; this.note('連線狀態 ' + pc.connectionState); if (pc.connectionState === 'failed') this.gone(); });
    }
    c.on('open', () => { if (this.conn !== c) return; const again = this.ever; this.up = this.ever = true; this.heard = Date.now(); this.note(again ? '重新接上' : '連上了'); this.route(pc); this.on.open(again); });
    c.on('close', () => { if (this.conn === c) this.gone(); }); c.on('error', e => this.note('連線：' + e.type));
    c.on('data', d => { if (this.conn !== c || typeof d !== 'string') return; this.heard = Date.now(); let m; try { m = JSON.parse(d); } catch { return; } if (m?.t === 'full') this.fail('full'); else if (m?.t === 'ping') this.send({ t: 'pong', at: m.at }); else if (m?.t === 'pong') this.rtt = Math.round(performance.now() - m.at); else this.on.msg(m); });
  }
  async route(pc) { // 看實際走哪條路：走轉送站時少傳一點
    try { const R = await pc.getStats(), all = [...R.values()], t = all.find(r => r.type === 'transport' && r.selectedCandidatePairId), p = t ? R.get(t.selectedCandidatePairId) : all.find(r => r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected)); if (!p || !this.up) return;
      const ends = [R.get(p.localCandidateId)?.candidateType, R.get(p.remoteCandidateId)?.candidateType], relay = ends.includes('relay'); if (relay !== this.relay || !this.told) { this.told = true; this.relay = relay; this.note(relay ? '走轉送站' : '兩支直接傳'); } } catch { /* 查不到就當成直接傳 */ }
  }
  send(m, tidy) { if (!this.up || !this.conn.open) return false; try { this.conn.send(JSON.stringify(m, tidy)); return true; } catch { return false; } }
  get quiet() { return this.up && Date.now() - this.heard > 2800; } // 平常每秒都有聲音；安靜了先停一下等他，不用急著當成斷線
  get busy() { return this.up && (this.conn.dataChannel?.bufferedAmount || 0) > 60000; } // 對方收得太慢時，先別再塞新畫面
  beat() {
    const now = Date.now(), p = this.peer; if (now - (this.ticked || now) > 2500) this.heard = now; this.ticked = now; // 這支自己剛睡醒或卡了一下，不能算對方沒聲音
    if (p && p.disconnected && !p.destroyed && now - (this.redo || 0) > 3000) { this.redo = now; try { p.reconnect(); } catch { /* 下一輪再試 */ } }
    if (p?.destroyed && !this.closed && this.ever) { this.peer = null; this.start(); }
    if (!this.ever && !p?.open && now - this.born > 20000 && !this.conn) return this.fail('nobroker');
    if (this.up) { if (now - this.heard > DEAD) { this.note('太久沒聲音'); this.gone(); } else { this.send({ t: 'ping', at: performance.now() }); if (now - (this.looked || 0) > 5000) { this.looked = now; this.route(this.conn.peerConnection); } } }
    else if (!this.host && this.began && now - this.began > (this.ever ? 6000 : TRY)) { if (this.ever) this.dial(); else this.fail(this.seen ? 'blocked' : 'silent'); }
    else if (this.host && !this.ever && this.conn && now - this.began > TRY * 2) { this.guest = null; this.drop(); this.on.state('wait', 'missed'); } // 沒接成，讓別人可以再試
  }
  drop() { const c = this.conn; this.conn = null; this.up = false; if (c) try { c.close(); } catch { /* 已經關了 */ } }
  gone() { const was = this.up; this.drop(); if (this.closed) return; if (was) { this.note('斷線'); this.on.lost(); } if (!this.host) { if (this.ever) this.dial(); else this.fail('blocked'); } else if (!this.ever) { this.guest = null; this.on.state('wait', 'missed'); } }
  kick(why = '', wait = 0) { setTimeout(() => { if (this.closed) return; this.note('對方離開房間'); this.drop(); this.guest = null; this.ever = this.seen = false; this.on.state('wait', why); }, wait); } // 對方走了，或請舊版的客人先出去：房間留著等人再來。請人出去時晚一點斷，讓對方先收到原因
  close() { this.closed = true; clearInterval(this.timer); this.conn = null; this.up = false; const p = this.peer; setTimeout(() => { try { p?.destroy(); } catch { /* 已經關了 */ } }, 300); } // 晚一點關，讓最後一句話送得出去
}
