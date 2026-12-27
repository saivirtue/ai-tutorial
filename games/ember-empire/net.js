// 兩支裝置直接連線（WebRTC）。不懂遊戲規則，只負責連上、傳資料、斷了再接。
// 網頁自己找不到同一個 Wi-Fi 裡的對方，所以第一次要靠 PeerJS 的免費公用配對服務交換「怎麼找到我」；連上之後遊戲資料都是兩支裝置直接傳，不經過它。
const BROKER = globalThis.EMBER_BROKER || 'wss://0.peerjs.com/peerjs', ICE = globalThis.EMBER_BROKER ? [] : [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]; // EMBER_BROKER：自動測試用
const DEAD = 5000, TRY = 14000, rnd = () => Math.random().toString(36).slice(2, 12);
const mem = k => { try { let v = sessionStorage.getItem(k); if (!v) sessionStorage.setItem(k, v = rnd()); return v; } catch { return rnd(); } };

// on：state(狀態, 說明)、open(是不是重新接上)、msg(內容)、lost()
// 狀態：broker 找配對服務、wait 等人加入、dial 正在找對方、fail 沒連上（taken／nobroker／noroom／full／blocked）
export class Link {
  constructor(code, host, on) {
    Object.assign(this, { code, host, on, id: `ember-empire-${code}${host ? '' : '-' + mem('ember-who')}`, token: rnd(), who: mem('ember-who'), pc: null, dc: null, up: false, ever: false, closed: false, n: 0, rtt: 0, heard: 0, log: [], t0: Date.now() });
    this.peer = host ? null : `ember-empire-${code}`; this.note(host ? '開房間' : '加入房間'); this.socket(); this.timer = setInterval(() => this.beat(), 1000);
  }
  note(t) { this.log.push(`${((Date.now() - this.t0) / 1000).toFixed(1)} ${t}`); if (this.log.length > 120) this.log.shift(); }
  fail(why) { if (this.closed) return; this.note('失敗：' + why); this.close(); this.on.state('fail', why); }
  // ---------- 配對服務 ----------
  socket() {
    if (this.closed || this.ws) return; if (!this.ever) this.on.state('broker'); let ws; const ready = () => { if (this.ws !== ws || this.sok) return; this.sok = true; this.miss = 0; this.note('配對服務接上'); if (this.host) { if (!this.ever) this.on.state('wait'); } else if (!this.up) this.dial(); };
    try { ws = this.ws = new WebSocket(`${BROKER}?key=peerjs&id=${this.id}&token=${this.token}&version=1.5.5`); } catch { return this.fail('nobroker'); } this.sok = false;
    const late = setTimeout(() => { if (this.ws === ws && !this.sok && ws.readyState !== 1) ws.close(); }, 10000);
    ws.onopen = () => setTimeout(ready, 1500); // 用同一個代號接回去時，服務不會回 OPEN
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') ready(); else if (m.type === 'ID-TAKEN') { ws.onclose = null; this.ws = null; if (!this.ever) this.fail('taken'); else setTimeout(() => this.socket(), 5000); } else if (this.ws === ws) this.signal(m).catch(x => this.note('配對訊息處理失敗 ' + x)); };
    ws.onclose = () => { clearTimeout(late); if (this.ws !== ws) return; this.ws = null; this.sok = false; if (this.closed) return; this.note('配對服務斷了'); this.miss = (this.miss || 0) + 1; if (!this.ever && this.miss > 2) return this.fail('nobroker'); setTimeout(() => this.socket(), Math.min(15000, 1500 * this.miss)); };
  }
  tell(type, dst, payload) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ type, dst, payload })); }
  async signal(m) {
    const p = m.payload || {};
    if (m.type === 'OFFER' && this.host) {
      if (this.guest && p.who !== this.guest && (this.up || this.locked)) return this.tell('ANSWER', m.src, { n: p.n, full: true }); // 房間裡已經有人；斷線時也替他留著位子
      this.guest = p.who; this.peer = m.src; this.note('有人要加入'); if (!this.ever) this.on.state('dial'); const pc = this.make(p.n); pc.ondatachannel = e => this.wire(e.channel, pc);
      await pc.setRemoteDescription(p.sdp); await pc.setLocalDescription(await pc.createAnswer()); if (this.pc === pc) { this.tell('ANSWER', m.src, { n: p.n, sdp: pc.localDescription }); await this.flush(pc); }
    } else if (p.n !== undefined && p.n !== this.n || m.src !== this.peer) return;
    else if (m.type === 'ANSWER' && !this.host) { if (p.full) return this.fail('full'); if (!this.pc || this.pc.signalingState !== 'have-local-offer') return; this.note('對方回應了'); this.seen = true; const pc = this.pc; await pc.setRemoteDescription(p.sdp); await this.flush(pc); }
    else if (m.type === 'CANDIDATE' && this.pc) { if (this.pc.remoteDescription && !this.wait) await this.pc.addIceCandidate(p.c).catch(() => {}); else (this.wait ||= []).push(p.c); }
    else if (m.type === 'EXPIRE' && !this.host && !this.up && !this.seen) { if (!this.ever) this.fail('noroom'); }
  }
  async flush(pc) { const L = this.wait || []; this.wait = null; for (const c of L) await pc.addIceCandidate(c).catch(() => {}); }
  // ---------- 直接連線 ----------
  make(n) {
    this.drop(); this.n = n; this.began = Date.now(); this.wait = null; const pc = this.pc = new RTCPeerConnection({ iceServers: ICE }), to = this.peer;
    pc.onicecandidate = e => { if (e.candidate && this.pc === pc) { this.note('我的位址 ' + (e.candidate.type || '?') + ' ' + (e.candidate.protocol || '')); this.tell('CANDIDATE', to, { n, c: e.candidate }); } };
    pc.onconnectionstatechange = () => { if (this.pc !== pc) return; this.note('連線狀態 ' + pc.connectionState); if (pc.connectionState === 'failed') this.gone(); }; return pc;
  }
  async dial() {
    if (this.closed || this.up || !this.sok) return; const n = Date.now(), pc = this.make(n); this.seen = false; if (!this.ever) this.on.state('dial'); this.note('找對方');
    this.wire(pc.createDataChannel('ember'), pc); await pc.setLocalDescription(await pc.createOffer()); if (this.pc === pc) this.tell('OFFER', this.peer, { n, who: this.who, sdp: pc.localDescription });
  }
  wire(dc, pc) {
    dc.onopen = () => { if (this.pc !== pc) return; const again = this.ever; this.dc = dc; this.up = this.ever = true; this.heard = Date.now(); this.note(again ? '重新接上' : '直接連上了'); this.on.open(again); };
    dc.onclose = () => { if (this.pc === pc) this.gone(); };
    dc.onmessage = e => { if (this.pc !== pc) return; this.heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'ping') this.send({ t: 'pong', at: m.at }); else if (m.t === 'pong') this.rtt = Math.round(performance.now() - m.at); else this.on.msg(m); };
  }
  send(m, tidy) { if (!this.up || this.dc.readyState !== 'open') return false; try { this.dc.send(JSON.stringify(m, tidy)); return true; } catch { return false; } }
  get busy() { return this.up && this.dc.bufferedAmount > 60000; } // 對方收得太慢時，先別再塞新畫面
  beat() {
    const now = Date.now(); if (this.sok && now - (this.hb || 0) > 5000) { this.hb = now; if (this.ws?.readyState === 1) this.ws.send('{"type":"HEARTBEAT"}'); }
    if (this.up) { if (now - this.heard > DEAD) { this.note('太久沒聲音'); this.gone(); } else this.send({ t: 'ping', at: performance.now() }); }
    else if (!this.host && this.sok && this.began && now - this.began > (this.ever ? 6000 : TRY)) { if (this.ever) this.dial(); else this.fail(this.seen ? 'blocked' : 'noroom'); }
    else if (this.host && !this.ever && this.guest && this.pc && now - this.began > TRY * 3) { this.guest = null; this.drop(); this.on.state('wait'); } // 沒接成，讓別人可以再試
  }
  drop() { const pc = this.pc; this.pc = this.dc = null; this.up = false; if (pc) try { pc.close(); } catch { /* 已經關了 */ } }
  gone() { const was = this.up; this.drop(); if (this.closed) return; if (was) { this.note('斷線'); this.on.lost(); } if (!this.host) { if (this.ever) this.dial(); else this.fail('blocked'); } else if (!this.ever) { this.guest = null; this.on.state('wait'); } }
  close() { this.closed = true; clearInterval(this.timer); const dc = this.dc, pc = this.pc, ws = this.ws; this.pc = this.dc = this.ws = null; this.up = false; setTimeout(() => { try { dc?.close(); pc?.close(); } catch { /* 已經關了 */ } }, 300); try { ws?.close(); } catch { /* 已經關了 */ } } // 晚一點關，讓最後一句話送得出去
}
