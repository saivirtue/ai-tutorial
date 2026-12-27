// 兩支裝置直接連線（WebRTC）。不懂遊戲規則，只負責連上、傳資料、斷了再接。
// 網頁自己找不到同一個 Wi-Fi 裡的對方，所以第一次要靠 PeerJS 的免費公用配對服務交換「怎麼找到我」；連上之後遊戲資料都是兩支裝置直接傳，不經過它。
// 一定要用官方的 PeerJS 程式：那個服務收到別種格式的訊息會直接斷線。
const LOCAL = globalThis.EMBER_BROKER, ICE = LOCAL ? [] : [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]; // EMBER_BROKER：自動測試用的本機配對服務
const DEAD = 5000, TRY = 14000, rnd = () => Math.random().toString(36).slice(2, 12);
const mem = k => { try { let v = sessionStorage.getItem(k); if (!v) sessionStorage.setItem(k, v = rnd()); return v; } catch { return rnd(); } };

// on：state(狀態, 說明)、open(是不是重新接上)、msg(內容)、lost()
// 狀態：broker 找配對服務、wait 等人加入、dial 正在找對方、fail 沒連上（taken／nobroker／noroom／full／blocked）
export class Link {
  constructor(code, host, on) {
    Object.assign(this, { code, host, on, who: mem('ember-who'), id: `ember-empire-${code}${host ? '' : '-' + rnd()}`, room: `ember-empire-${code}`, peer: null, conn: null, up: false, ever: false, locked: false, closed: false, rtt: 0, heard: 0, began: 0, log: [], t0: Date.now() });
    this.note(host ? '開房間' : '加入房間'); on.state('broker'); this.timer = setInterval(() => this.beat(), 1000); this.born = Date.now(); this.start();
  }
  note(t) { this.log.push(`${((Date.now() - this.t0) / 1000).toFixed(1)} ${t}`); if (this.log.length > 120) this.log.shift(); }
  fail(why) { if (this.closed) return; this.note('失敗：' + why); this.close(); this.on.state('fail', why); }
  // ---------- 配對服務 ----------
  async start() {
    try { await import('./vendor/peerjs.js'); } catch { return this.fail('nobroker'); } if (this.closed) return;
    const p = this.peer = new globalThis.peerjs.Peer(this.id, { debug: 0, config: { iceServers: ICE }, ...LOCAL });
    p.on('open', () => { this.note('配對服務接上'); if (this.host) { if (!this.ever) this.on.state('wait'); } else if (!this.up) this.dial(); });
    p.on('disconnected', () => { this.note('配對服務斷了'); });
    p.on('connection', c => this.host ? this.greet(c) : c.close());
    p.on('error', e => { if (this.closed) return; this.note('配對服務：' + e.type); if (e.type === 'unavailable-id') { if (!this.ever) this.fail('taken'); } else if (e.type === 'peer-unavailable') { if (!this.ever) this.fail('noroom'); } else if (!this.ever && ['browser-incompatible', 'ssl-unavailable', 'invalid-key'].includes(e.type)) this.fail('nobroker'); });
  }
  greet(c) { // 有人要進房間。已經有人在玩就請他走；斷線時也替原本那位留著位子
    const who = c.metadata?.who; if (this.guest && who !== this.guest && (this.up || this.locked)) { this.note('擋下第三個人'); c.on('open', () => { c.send('{"t":"full"}'); setTimeout(() => c.close(), 1000); }); return; }
    this.guest = who; this.note('有人要加入'); if (!this.ever) this.on.state('dial'); this.wire(c);
  }
  // ---------- 直接連線 ----------
  dial() { if (this.closed || this.up || !this.peer?.open) return; if (!this.ever) this.on.state('dial'); this.note('找對方'); this.seen = false; const c = this.peer.connect(this.room, { serialization: 'raw', reliable: true, metadata: { who: this.who } }); if (c) this.wire(c); }
  wire(c) {
    this.drop(); this.conn = c; this.began = Date.now(); const pc = c.peerConnection;
    pc?.addEventListener('icecandidate', e => { if (e.candidate) this.note('我的位址 ' + (e.candidate.type || '?') + ' ' + (e.candidate.protocol || '')); }); pc?.addEventListener('signalingstatechange', () => { if (pc.remoteDescription) this.seen = true; });
    pc?.addEventListener('connectionstatechange', () => { if (this.conn !== c) return; this.note('連線狀態 ' + pc.connectionState); if (pc.connectionState === 'failed') this.gone(); });
    c.on('open', () => { if (this.conn !== c) return; const again = this.ever; this.up = this.ever = true; this.heard = Date.now(); this.note(again ? '重新接上' : '直接連上了'); this.on.open(again); });
    c.on('close', () => { if (this.conn === c) this.gone(); }); c.on('error', e => this.note('連線：' + e.type));
    c.on('data', d => { if (this.conn !== c || typeof d !== 'string') return; this.heard = Date.now(); let m; try { m = JSON.parse(d); } catch { return; } if (m?.t === 'full') this.fail('full'); else if (m?.t === 'ping') this.send({ t: 'pong', at: m.at }); else if (m?.t === 'pong') this.rtt = Math.round(performance.now() - m.at); else this.on.msg(m); });
  }
  send(m, tidy) { if (!this.up || !this.conn.open) return false; try { this.conn.send(JSON.stringify(m, tidy)); return true; } catch { return false; } }
  get busy() { return this.up && (this.conn.dataChannel?.bufferedAmount || 0) > 60000; } // 對方收得太慢時，先別再塞新畫面
  beat() {
    const now = Date.now(), p = this.peer; if (p && p.disconnected && !p.destroyed && now - (this.redo || 0) > 3000) { this.redo = now; try { p.reconnect(); } catch { /* 下一輪再試 */ } }
    if (p?.destroyed && !this.closed && this.ever) { this.peer = null; this.start(); }
    if (!this.ever && !p?.open && now - this.born > 20000 && !this.conn) return this.fail('nobroker');
    if (this.up) { if (now - this.heard > DEAD) { this.note('太久沒聲音'); this.gone(); } else this.send({ t: 'ping', at: performance.now() }); }
    else if (!this.host && this.began && now - this.began > (this.ever ? 6000 : TRY)) { if (this.ever) this.dial(); else this.fail(this.seen ? 'blocked' : 'noroom'); }
    else if (this.host && !this.ever && this.conn && now - this.began > TRY * 2) { this.guest = null; this.drop(); this.on.state('wait'); } // 沒接成，讓別人可以再試
  }
  drop() { const c = this.conn; this.conn = null; this.up = false; if (c) try { c.close(); } catch { /* 已經關了 */ } }
  gone() { const was = this.up; this.drop(); if (this.closed) return; if (was) { this.note('斷線'); this.on.lost(); } if (!this.host) { if (this.ever) this.dial(); else this.fail('blocked'); } else if (!this.ever) { this.guest = null; this.on.state('wait'); } }
  close() { this.closed = true; clearInterval(this.timer); this.conn = null; this.up = false; const p = this.peer; setTimeout(() => { try { p?.destroy(); } catch { /* 已經關了 */ } }, 300); } // 晚一點關，讓最後一句話送得出去
}
