import { ROOMS, BUILDABLE, FOLK, COLD, COLDNAMES, ITEMS, COMBOS, HINTS, FIND, OPENING, OPENING2, VISIT, CHASE, STAY, LAMP, GATE as GATEL, GATE_NO, GATE_OPEN, ENDING, ENDING_LAST, STEP_LINES } from './data.js';
import { BASKET, PICK, VERBS, EXTRA_HINTS, EXTRA_FIND } from './play-data.js';
import { GUESTS, COMEBACK, GATEKNOCK, GUESTEND } from './guests.js';
import { Sim, FH, GATE, cellX, cellY, toWorld } from './sim.js';
import { makePlay } from './play.js';
import { View, HEAD, ZOOM } from './view.js';
import { makeScene, pic } from './scene.js';
import { DECOR, ROOMGIFT, VERBGIFT, EARN, GOALS, FAMS, RINGFIND, housed, cosy, FAMN } from './story.js';
import { makeKeep } from './keep.js';
import * as A from './audio.js';
const $ = q => document.querySelector(q), wait = s => new Promise(r => setTimeout(r, s * 1000 / speed)), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), Q = new URLSearchParams(location.search);
let speed = +Q.get('speed') || 1;
const mem = {}, store = { get(k) { try { return localStorage.getItem('earthfire.' + k) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } }, set(k, v) { mem[k] = String(v); try { localStorage.setItem('earthfire.' + k, v); return true; } catch { return false; } }, del(k) { delete mem[k]; try { localStorage.removeItem('earthfire.' + k); } catch { } } };
const FI = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 1.500-5 1-9z"/></svg>';
const IC = { smell: 'M7 20c-3-3 3-5 0-8s3-5 0-8M13 20c-3-3 3-5 0-8s3-5 0-8M19 20c-3-3 3-5 0-8s3-5 0-8', book: 'M4 5c3-1.500 6-1 8 1 2-2 5-2.500 8-1v14c-3-1.500-6-1-8 1-2-2-5-2.500-8-1zM12 6v14', note: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', foot: 'M8 3c3 0 3 8 1 9s-4-1-4-4 1-5 3-5zM6 15h3v2a2 2 0 0 1-3 0zM16 7c3 0 4 2 3 5s-2 5-4 4-2-9 1-9zM15 18l3 1-1 2a2 2 0 0 1-3-1z', brush: 'M20 3L9 14M9 14c-3-1-5 1-5 6 4 1 7-1 7-4zM20 3c1 3-3 8-7 11', spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', fire: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 1.500-5 1-9z', door: 'M5 21V9a7 7 0 0 1 14 0v12zM12 3v18M9 13v1M15 13v1' };
Object.assign(IC, { leaf: 'M5 19C4 9 11 4 20 4c0 9-5 16-15 15zM5 19l8-8', wave: 'M2 9c3-3 5-3 7 0s4 3 7 0 4-3 6 0M2 16c3-3 5-3 7 0s4 3 7 0 4-3 6 0', house: 'M3 12l9-8 9 8M6 10v10h12V10M10 20v-6h4v6' }); for (const [k, [hint, icon]] of Object.entries(EXTRA_HINTS)) HINTS[k] ||= { hint, icon };
const icon = k => `<svg class="h" viewBox="0 0 24 24"><path d="${IC[k]}"/></svg>`;

let view; try { view = new View($('#c')); } catch (e) { $('#title p').textContent = '這個瀏覽器畫不出 3D。換 Safari 或 Chrome 再打開一次。'; $('#bar').hidden = true; throw e; }
let sim, por = {}, playing = false, busy = 0, queue = [], shownFire = 0, thumbs = {}, bubs = [], marks = {}, follow = null, known = JSON.parse(store.get('known') || '[]');
const met = () => JSON.parse(store.get('met') || '[]');
const keep = makeKeep(store, {
  known: () => known, met, learn(a, b) { for (const x of a) if (!known.includes(x)) known.push(x); store.set('known', JSON.stringify(known)); store.set('met', JSON.stringify([...new Set([...met(), ...b])])); },
  // 玩到一半，發現同一座城在別的地方也有進度
  async idle() { while (begun && (!playing || busy || queue.length)) await new Promise(r => setTimeout(r, 200)); if (playing) save(); },
  found(how) { if (!playing) return; if (how === 'newer') { playing = false; queue.length = 0; queue.push(() => swap('接上你在別的地方蓋的進度了')); } else queue.push(async () => { const id = how === 'new' ? await cities('你在別的地方也有城', '都留著，不會蓋掉。現在想玩哪一座？') : await cities('這座城在兩個地方都蓋過', '所以分成兩座，都留著。現在想玩哪一座？'); if (id && id !== keep.now?.id) { save(true); if (keep.take(id)) await swap(); } }); }
});
const fill = s => s.replaceAll('{you}', sim.you), nameOf = id => id === 'cold' ? '？？？' : id === 'goat' ? sim.you : sim.get(id)?.name || FOLK[id]?.name || GUESTS[id]?.name || '', colorOf = id => (FOLK[id] || GUESTS[id] || COLD.find(c => c.id === id) || {}).color || '#cfe0ff';

// ── 對話：點一下就換句 ──
let next = null;
$('#talk').onclick = () => { if (next && performance.now() - talkAt > 180) { A.sfx('page'); const n = next; next = null; n(); } }; let talkAt = 0;
async function say(lines) {
  busy++; $('#sheet').hidden = true;
  for (const [who, text] of lines) {
    if (who !== '*' && who !== 'cold' && !sim.get(who) && who !== guestAt) continue; const T = $('#talk'); T.className = who === '*' ? 'nar' : ''; T.hidden = false; $('#tt').textContent = fill(text);
    if (who !== '*') { $('#tn').textContent = nameOf(who); $('#tn').style.color = colorOf(who); $('#tp').src = who === 'cold' ? por[lastCold] : por[who]; const a = view.actors[who === 'cold' ? 'visitor' : who]; if (a) a.talk = view.time + Math.min(3, text.length * .12); }
    talkAt = performance.now(); if (Q.get('auto')) await wait(.25); else await new Promise(r => next = r);
  }
  $('#talk').hidden = true; busy--;
}
let lastCold = 'cold0', guestAt = null;
// ── 選擇 ──
function sheet(html, close) { const s = $('#sheet'); s.innerHTML = (close ? '<button class="x" data-v="" aria-label="關閉">×</button>' : '') + html; s.hidden = true; void s.offsetWidth; s.hidden = false; s.scrollTop = 0; openAt = performance.now(); return new Promise(r => { s.onclick = e => { const b = e.target.closest('[data-v]'); if (b && !b.disabled && settled()) { A.sfx('tap'); s.hidden = true; s.onclick = null; r(b.dataset.v); } }; sheetEnd = v => { s.hidden = true; s.onclick = null; r(v); }; }); }
// 對話點得快的時候，不要一不小心就按到剛跳出來的選項
let sheetEnd = null, openAt = 0; const settled = () => performance.now() - openAt > 350;
async function ask(html, close) { busy++; const v = await sheet(html, close); busy--; return v; }
// 自己會變的面板（挑兩樣、試顏色、連星星）：click 回傳前都不關
async function panel(html, close, click, ready) { busy++; const s = $('#sheet'); const v = await new Promise(r => { s.innerHTML = (close ? '<button class="x" data-x aria-label="關閉">×</button>' : '') + html; s.picked = s.c = null; openAt = performance.now(); s.hidden = false; s.scrollTop = 0; s.onclick = e => { if (!settled()) return; if (e.target.closest('[data-x]')) return r(null); click(e, r, s); }; sheetEnd = () => r(null); ready?.(s); }); s.hidden = true; s.onclick = null; busy--; A.sfx('tap'); return v; }
const name = s => s.replace(/[<>&"'`]/g, '').trim();
async function askName(title, sub, preset, opts = []) { busy++; const s = $('#sheet'); const v = await new Promise(r => { s.innerHTML = `<h2>${title}</h2><p>${sub}</p><input id="nm" maxlength="8" value="${esc(preset)}" aria-label="名字" autocomplete="off">${opts.length ? `<div class="row" style="flex-wrap:wrap;margin-bottom:10px">${opts.map(o => `<button class="btn" style="flex:1 0 21%;min-height:44px;font-size:16px;padding:4px" data-n="${o}">${o}</button>`).join('')}</div>` : ''}<button class="btn go" style="width:100%" id="nok">就叫這個</button>`; openAt = performance.now(); s.hidden = false; s.onclick = e => { if (!settled()) return; const n = e.target.closest('[data-n]'); if (n) $('#nm').value = n.dataset.n; if (e.target.id === 'nok') { r(name($('#nm').value) || preset); } }; $('#nm').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.target.blur(); r(name(e.target.value) || preset); } }; }); s.hidden = true; s.onclick = null; busy--; scrollTo(0, 0); A.sfx('tap'); return v; }
let bt; function banner(b, s = '', t = 2.6) { $('#banner').innerHTML = `<b>${b}</b><span>${s}</span>`; $('#banner').classList.add('on'); clearTimeout(bt); bt = setTimeout(() => $('#banner').classList.remove('on'), t * 1000); }
let tt; function tip(s, t = 6) { $('#tip').textContent = s; clearTimeout(tt); tt = setTimeout(() => $('#tip').textContent = '', t * 1000); }

// ── 頭上的話 ──
function bubble(id, text, t) { const a = view.actors[id]; if (!a) return; for (const b of bubs.filter(b => b.id === id)) kill(b); while (bubs.length >= 3) kill(bubs[0]); const e = document.createElement('div'); e.className = 'bub'; e.textContent = fill(text); $('#over').append(e); t ||= 1.8 + text.length * .13; bubs.push({ id, e, end: view.time + t }); a.talk = view.time + Math.min(2.2, t * .6); }
function kill(b) { b.e.remove(); bubs = bubs.filter(x => x !== b); }

let userZ = 0; // 自己用兩指放大到多近
const pos = k => { const c = sim.cells[k]; return [cellX(c), cellY(c)]; };
// 看整座城：蓋得越寬，鏡頭退得越遠
const wide = () => tall() && sim.dug > 1 ? sim.over ? .66 : .7 : 1, over = (y, slow, x = 0) => cam(x, y - (wide() < 1 ? (sim.deepest() > 3 ? 3 : .6) : 0), wide(), slow);
const tall = () => innerWidth < innerHeight, visH = z => Math.tan(12 * Math.PI / 180) * 2 * view.base / z;
// 有面板的時候，把主角放在畫面上半部
function cam(x, y, z, slow = 3.2, up = z > 1.05 ? .17 : 0) { view.slow = slow; view.look(x, y - (tall() ? up * visH(z) : up * .5 * visH(z)), z); follow = null; userZ = 0; }

// ── 開始 ──
async function boot() {
  view.resize(); addEventListener('resize', () => view.resize()); view.look(0, 1.6, 1); Object.assign(view.c, { x: 0, y: 3.4, z: 1.15 });
  for (const p0 = $('#title p').textContent; ;) try { await view.load(v => $('#bar i').style.width = v * 100 + '%'); $('#title p').textContent = p0; break; } catch (e) { console.error(e); $('#title p').textContent = '網路斷了一下，正在重新下載。'; await wait(3); }
  por = view.portraits(); view.onHit = () => playing && A.sfx('hit'); const clouds = keep.open();
  if (!keep.now && window.claude?.use) { $('#title p').textContent = '看看你在別的地方有沒有城。'; await Promise.race([clouds, wait(6)]); $('#title p').textContent = p1; } else await Promise.race([clouds, wait(2.5)]);
  await light(); $('#bar').hidden = true; requestAnimationFrame(loop); door();
  clouds.then(async () => { if (playing || busy || $('#go').dataset.on) return; if (!keep.now && keep.others().length || keep.now && sim.lit !== keep.now.at) { await light(); } if (!playing && !busy) door(); });
}
const p1 = $('#title p').textContent;
// 把現在這座城讀進來。讀不動也不丟掉，先收在旁邊
async function light() {
  if (!keep.now && keep.others().length) keep.take(keep.others()[0].id); const c = keep.now;
  try { sim = new Sim(c?.save, undefined, known); } catch (e) { console.error(e); store.set('broken', c.save); store.del('save'); store.del('now'); sim = new Sim(null, undefined, known); }
  Object.defineProperty(sim, 'lit', { value: c?.at, enumerable: false }); if (c) $('#title p').textContent = '正在把你的城一間一間點亮。'; await setup(); $('#title p').textContent = p1;
}
// 開頭的按鈕
function door() {
  const c = keep.now, n = keep.others().length; $('#go').innerHTML = (c ? `<button class="btn go" id="cont">回到城裡</button>${n ? `<button class="btn" id="more">換一座城</button>` : ''}<button class="btn" id="new">蓋一座新的城</button>` : '<button class="btn go" id="new">點火</button>') + '<button class="link" id="bring">我有城的代碼</button>';
  const once = f => async () => { if ($('#go').dataset.on) return; $('#go').dataset.on = 1; A.start(); try { await f(); } finally { delete $('#go').dataset.on; } }, enter = async id => { A.sfx('light'); if (id && id !== keep.now?.id) keep.take(id); if (sim.lit !== keep.now?.at) await light(); start(false); };
  $('#new').onclick = once(async () => { A.sfx('light'); if (c) { if (!keep.shelve()) return full(); sim = new Sim(null, undefined, known); await setup(); } start(true); });
  if (c) $('#cont').onclick = once(async () => { const o = keep.others()[0]; if (!o || o.at <= keep.now.at) return enter(); const id = await cities('你有不只一座城', '另一座比較晚玩過。要回哪一座？沒選的會留著。'); if (id) await enter(id); });
  if (c && n) $('#more').onclick = once(async () => { const id = await cities('換一座城', '每一座都留著，隨時可以換回來。'); if (id) await enter(id); });
  $('#bring').onclick = once(async () => { const id = await bring(); if (id) await enter(id); });
}
// ── 存檔：好幾座城、帶去別的地方 ──
const ago = t => { const m = (Date.now() - t) / 6e4; return m < 2 ? '剛剛' : m < 60 ? `${m | 0} 分鐘前` : m < 1440 ? `${m / 60 | 0} 小時前` : `${m / 1440 | 0} 天前`; };
async function cities(title, sub) {
  const all = [keep.now, ...keep.others()].filter(Boolean).sort((a, b) => b.at - a.at); return ask(`<h2>${title}</h2><p>${sub}</p><div class="cities">${all.map(c => { const s = JSON.parse(c.save); return `<button data-v="${esc(c.id)}"><b>${esc(s.you)}的城</b><span>${s.over ? '走到結局了，' : ''}亮了 ${+s.dug} 間，住了 ${s.folk.length} 個人</span><small>${ago(c.at)}玩過${c.id === keep.now?.id ? '，現在這一座' : ''}</small></button>`; }).join('')}</div>`, true);
}
const full = () => ask('<h2>這個瀏覽器放不下了</h2><p>先不動你現在的城。可以把城的代碼複製出去，清出空間再試一次。</p><button class="btn go" style="width:100%" data-v="">好</button>');
async function bring() {
  busy++; const S = $('#sheet'); const id = await new Promise(r => {
    S.innerHTML = '<button class="x" data-x aria-label="關閉">×</button><h2>接回別處的城</h2><p>在原本玩的地方點右上角的書，選「把城帶去別的地方」，複製代碼貼到這裡。</p><textarea id="code" rows="4" aria-label="城的代碼" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="長按這裡，貼上"></textarea><p class="live" id="say"></p><button class="btn go" style="width:100%" data-ok>接回這座城</button>'; openAt = performance.now(); S.hidden = false; S.scrollTop = 0; sheetEnd = () => r(null);
    S.onclick = async e => { if (!settled()) return; if (e.target.closest('[data-x]')) return r(null); if (!e.target.closest('[data-ok]')) return; const v = await keep.paste($('#code').value); if (!v) { $('#say').textContent = $('#code').value.trim() ? '代碼不完整，再複製一次全部的字。' : '還沒有貼上代碼。'; return; } r(v); };
  }); S.hidden = true; S.onclick = null; busy--; scrollTo(0, 0);
  if (id?.how === 'older') await ask('<h2>這裡的比較新</h2><p>同一座城，這裡蓋得比代碼裡的更遠，所以留著這裡的。</p><button class="btn go" style="width:100%" data-v="">好</button>'); if (id?.how === 'fork') tip('兩邊都蓋過，所以各留一座，沒有蓋掉', 10); return id?.id;
}
async function carry() {
  save(true); const code = await keep.code(); busy++; const S = $('#sheet'); await new Promise(r => {
    S.innerHTML = `<button class="x" data-x aria-label="關閉">×</button><h2>把城帶去別的地方</h2><p>複製這串代碼，在另一個地方打開地火城，選「我有城的代碼」貼上。之後又蓋了新的，要再複製一次。</p><textarea id="code" rows="4" readonly aria-label="城的代碼"></textarea><p class="live" id="say"></p><button class="btn go" style="width:100%" data-ok>複製代碼</button>`; $('#code').value = code; openAt = performance.now(); S.hidden = false; S.scrollTop = 0; sheetEnd = () => r();
    S.onclick = async e => { if (!settled()) return; if (e.target.closest('[data-x]')) return r(); if (!e.target.closest('[data-ok]')) return; let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch { const c = $('#code'); c.focus(); c.setSelectionRange(0, code.length); try { ok = document.execCommand('copy'); } catch { } } $('#say').textContent = ok ? '複製好了，傳給自己就不會不見。' : '這裡不能自動複製，長按上面的字，全選再複製。'; };
  }); S.hidden = true; S.onclick = null; busy--; scrollTo(0, 0);
}
const where = () => ({ cloud: '進度跟著你的 Claude 帳號。換手機或瀏覽器，登入同一個帳號就接得上。', off: '現在連不上雲端，進度先存在這裡，連上了會自己補。', wait: '進度存在這裡，正在找雲端。', here: '進度只存在這個瀏覽器。久久沒打開或清掉資料可能會不見，記得把城帶一份走。' })[keep.state];
// 換成另一座城，或同一座比較新的進度，不用重新整理網頁
async function swap(msg) { playing = false; $('#fade').style.opacity = 1; await wait(1.2); queue.length = 0; $('#top').hidden = true; await light(); $('#fade').style.opacity = 0; await start(false); if (msg) tip(msg, 10); }
let crowd = [];
let guestPor = null; const guestsReady = () => guestPor ||= view.guests.then(() => { view.guestsIn = true; return Object.assign(por, view.shootGuests()); });
async function setup() {
  guestAt = null;
  if (view.touched) { view.reset(); por = { ...view.portraits(), ...guestPor && await guestPor && view.shootGuests() }; } for (const id in view.actors) view.drop(id); crowd = []; walkers = []; follow = null; for (const b of bubs.slice()) kill(b);
  for (const p of sim.folk) if (p.act === 'hold' || p.act === 'scout') { p.act = 'idle'; p.pose = 'idle'; p.yo = 0; p.until = sim.t; }
  if (sim.knock.door || sim.folk.some(p => GUESTS[p.id])) await guestsReady(); for (const p of sim.folk) spawn(p); await view.sync(sim); if (sim.knock.door) atDoor(sim.knock.door); for (const id in sim.cloth) redress(id, sim.cloth[id]); drawBag(); drawGoal(); const g = view.actor('goat', 'goat'); g.g.position.set(1.05, 0, 1.08); g.yaw = -.3; g.pose = sim.t < 1 ? 'sleep' : 'idle'; if (sim.over) { view.dawn = 1; openDoors(true); settle(); }
}
function spawn(p) { const c = COLD.find(c => c.id === p.id), a = view.actor(p.id, c ? 'cold' : p.id, c ? { color: c.color } : {}); if (p.item) a.hold(p.item); if (p.small) a.g.scale.setScalar(.84); if (p.wx === undefined) { const c = sim.cells[p.cell]; p.wx = toWorld(c, p.x); p.wy = cellY(c); p.wz = p.z; } return a; }
function redress(id, h) { const c = COLD.find(c => c.id === id); h ||= c?.color; if (h) view.actors[id].dye(h); else view.actors[id].dye('#000', true); por[id] = view.reshoot(id, c ? 'cold' : id, h); }
// 直接在同一頁蓋新的城
async function newCity() { save(true); playing = false; $('#fade').style.opacity = 1; await wait(1.2); queue.length = 0; $('#top').hidden = true; if (!keep.shelve()) { $('#fade').style.opacity = 0; $('#top').hidden = false; playing = true; return full(); } sim = new Sim(null, undefined, known); await setup(); Object.assign(view.c, { x: 0, y: 3.4, z: 1.15 }); $('#fade').style.opacity = 0; await start(true); }
let begun = false;
async function start(fresh) {
  begun = true;  $('#title').classList.add('off'); setTimeout(() => $('#title').hidden = true, 700); const goat = view.actors.goat;
  if (fresh) {
    busy++; view.fireMul = .5; $('#top').hidden = true; await scene.prologue(); cam(0, .9, 1.9, 1.6); await wait(1); await say(OPENING.slice(0, 2)); goat.pose = 'yawn'; await say(OPENING.slice(2)); goat.pose = 'idle'; sim.you = await askName('大家要怎麼叫你？', '之後他們都會這樣叫。', store.get('you') || '城主'); store.set('you', sim.you); goat.pose = 'cheer'; view.fireMul = 1; A.sfx('light');
    await say(OPENING2); goat.pose = 'idle'; busy--; cam(0, -1.6, 1); tip('點一下黑黑的房間，看看裡面有什麼', 14); sim.memAt = sim.t + 12;
  } else { over(-1.6); if (sim.told !== 2) tip('現在可以佈置房間了。點右上角的椅子', 14); } sim.told = 2;
  playing = true; $('#top').hidden = false; shownFire = sim.fire; drawGoal();
}

// ── 每一格畫面 ──
let lt = 0, sv = 0;
function loop(ts) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (ts - lt) / 1000 || .016) * speed; lt = ts;
  if (view.lost) return mend(ts); if (view.w) lostAt = 0;
  if (playing && !busy && !document.hidden) { sim.step(dt); for (const e of sim.out.splice(0)) event(e); }
  if (!busy && queue.length) { const q = queue.shift(); busy++; Promise.resolve().then(q).catch(e => { console.error(e); rescue(); }).then(() => { busy--; save(); }); }
  for (const p of sim.folk) { const a = view.actors[p.id]; if (!a) continue; if (!a.lock) { a.g.position.set(p.wx, p.wy + (p.act === 'move' ? 0 : p.yo || 0), p.wz); a.sy = p.yo > .25; a.yaw = p.face * Math.PI / 180; a.pose = p.act === 'idle' ? 'idle' : p.pose; } }
  for (const w of walkers) w(dt); walkers = walkers.filter(w => !w.done);
  if (follow && !drag) { const a = view.actors[follow]; const z = userZ || 2.2; if (a) view.look(a.g.position.x, a.g.position.y + .9 - .15 * visH(z), z); }
  if (playing && !busy) play.mouse(dt); for (const [k, c] of Object.entries(sim.cells)) if (c.stock !== undefined && view.rooms[k]) view.rooms[k].stock = c.stock; view.trees?.forEach((t, i) => { if (!t.fall) t.ready = sim.t >= sim.trees[i]; });
  view.limits(playing ? Math.min(GATE, sim.deepest() + 1.3) : 6, busy, extent()); view.frame(dt, sim.fire); if (playing) overlay(); sv += dt; if (sv > 4) { sv = 0; save(); }
}
// 手機把畫布收走的時候：遊戲先停住，換一張新的畫布接著畫
let lostAt = 0, losses = 0, awayAt = -1e9; document.addEventListener('visibilitychange', () => { awayAt = performance.now(); });
function mend(ts) { if (document.hidden) return; if (!lostAt) { lostAt = ts; return; } if (ts - lostAt < 250 + Math.min(4000, losses * 500)) return; lostAt = ts; losses++; try { view.revive(performance.now() - awayAt > 4000); if (view.badShots) { view.badShots = false; por = { ...por, ...view.portraits(), ...guestPor && view.guestsIn ? view.shootGuests() : {} }; for (const id in sim?.cloth) if (view.actors[id]) redress(id, sim.cloth[id]); } } catch (e) { console.error(e); view.lost = true; if (losses > 4) tip('畫面叫不回來。進度有存，重新整理就能接著玩', 30); } }
// 演到一半出錯：把大家放開、面板收起來，不要卡住
function rescue() { busy = 1; next = null; $('#sheet').hidden = $('#talk').hidden = $('#deco').hidden = true; document.body.classList.remove('past'); $('#fade').classList.remove('past'); for (const a of Object.values(view.actors)) a.g.visible = true; follow = null; view.dim = undefined; view.only = null; view.fireMul = 1; $('#fade').style.opacity = 0; for (const p of sim.folk) if (p.act === 'hold') { p.act = 'idle'; p.pose = 'idle'; p.yo = 0; p.until = sim.t + 1; } const k = sim.busyDig, c = k && sim.cells[k]; if (c && c.state === 'ruin' && !rescued.has(k)) { rescued.add(k); queue.push(() => c.room ? settleIn(k, c.room) : buildSheet(k)); } over(0); }
const rescued = new Set();
const extent = () => { let a = -7, b = 7; for (const c of Object.values(sim.cells)) if (Math.abs(c.s) > 1 && (c.state !== 'dark' || sim.reach(c))) { const x = cellX(c), h = c.room === 'lake' ? 5 : 2.8; a = Math.min(a, x - h); b = Math.max(b, x + h); } return [a, b]; };
// 火變大：火花從那個地方飄回大火堆
let plusN = 0, plusT; function plus(n) { plusN += n; const e = $('#plus'); e.textContent = '+' + Math.round(plusN); e.classList.add('on'); clearTimeout(plusT); plusT = setTimeout(() => { e.classList.remove('on'); plusN = 0; }, 1600); }
function gain(x, y, n) { if (!(n > 0)) return; plus(n); const m = Math.min(8, Math.max(1, Math.round(n))); view.home(x, y, 1, m, () => { shownFire = Math.min(sim.fire, shownFire + n / m); $('#fire').classList.add('up'); setTimeout(() => $('#fire').classList.remove('up'), 150); }); }
function drawBag() { const L = Object.keys(BASKET).filter(i => i !== 'flour' && sim.basket[i] > 0), h = L.map(i => `<span><img src="${por['i_' + i]}" alt="${BASKET[i].name}">${sim.basket[i]}</span>`).join(''); if ($('#bag').dataset.h !== h) { $('#bag').innerHTML = $('#bag').dataset.h = h; } const w = sim.wishes.map(w => `<button data-w="${w.id}" aria-label="${esc(nameOf(w.id))}有話想說"><img src="${por[w.id]}" alt=""></button>`).join(''); if ($('#wish').dataset.h !== w) $('#wish').innerHTML = $('#wish').dataset.h = w; }
// ── 目標：右上角一直看得到，點開看得到最底下那扇門還差什麼 ──
function drawGoal() { const g = sim.goal(), e = $('#goal'); if (!g) { e.dataset.h = e.innerHTML = ''; return; } const [a, b] = g.p(sim), h = `${g.text}<b>${Math.min(a, b)}/${b}</b><u><i style="width:${Math.min(1, a / b) * 100}%"></i></u>`; if (e.dataset.h !== h && !e.classList.contains('done')) e.innerHTML = e.dataset.h = h; }
const prize = g => g.gift ? `<span class="gift">${pic(g.gift)}做到了會拿到${DECOR[g.gift].name}</span>` : g.fire ? `<span class="gift">${FI}做到了火多 ${g.fire} 格</span>` : '';
async function goalSheet() {
  const g = sim.goal(), row = (t, a, b) => `<li class="${a >= b ? 'ok' : ''}"><span>${t}</span><b>${a >= b ? '好了' : `${a}/${b}`}</b></li>`, fire = Math.floor(sim.fire);
  await ask(`${g ? `<h2>現在</h2><div class="now"><b>${g.text}</b><p>${g.how}</p>${prize(g)}</div>` : '<h2>都做到了</h2><p>這座城現在是你的，慢慢住。</p>'}${sim.over ? `<h2>門開了以後</h2><ul class="goals">${row('外面來的人有家住', housed(sim), FAMN(sim))}${row('住得舒服的人家', cosy(sim), FAMN(sim))}</ul>` : `<h2>走到最底下的門</h2><p>有腳印從那裡走上來。敲門聲也是從那裡來的。</p><ul class="goals">${row('點亮的房間', sim.dug, 7)}${row('樓梯通到第幾層', sim.lowest(), 5)}${row('火有多大', fire, 100)}</ul>`}<h2>火</h2><p>居民現在每分鐘大約帶來 ${Math.round(sim.heat)} 格。房間越多、越喜歡、擺得越漂亮，就越多。火用來點亮下一間房間。</p><button class="btn go" style="width:100%" data-v="">知道了</button>`, true);
}
$('#goal').onclick = () => { if (playing && !busy && !queue.length) { A.sfx('tap'); queue.push(goalSheet); } };
$('#chair').onclick = () => { if (playing && !busy && !queue.length) { A.sfx('tap'); queue.push(() => scene.pickRoom()); } };
// 拿到東西：一張小卡片，不打斷
let got = [], gotOn = 0; function showGot(h) { if (h) got.push(h); if (gotOn || !got.length) return; gotOn = 1; $('#got').innerHTML = got.shift(); $('#got').classList.add('on'); A.sfx('gift'); setTimeout(() => { $('#got').classList.remove('on'); setTimeout(() => { gotOn = 0; showGot(); }, 400); }, 2300); }
$('#wish').onclick = e => { const b = e.target.closest('[data-w]'); if (b && !busy && !queue.length) { A.sfx('tap'); queue.push(() => person(b.dataset.w)); } };
const save = force => { if (force ? playing && !sim.busyDig : playing && !busy && !queue.length && !sim.busyDig) keep.write(sim.save()); if (playing && !busy && !queue.length && !store.get('told') && (keep.broken || keep.state === 'here' && sim.dug > 2)) { store.set('told', '1'); if (told) return; told = true; tip(keep.broken ? '這裡記不住進度。離開前點書本帶走' : '進度只在這個瀏覽器。點書本可以帶走', 14); } }; let told = false;
document.addEventListener('visibilitychange', () => { if (!sim) return; if (document.hidden) { save(); keep.push(); } else if (playing) { if (keep.moved()) { playing = false; queue.push(() => swap()); } else keep.look(); } }); addEventListener('pagehide', () => { if (sim) save(); });
let walkers = []; const walk = (a, path, sp = 1.5) => new Promise(r => { a.lock = true; let i = 0; const w = dt => { const q = path[i], P = a.g.position, dx = q[0] - P.x, dy = q[1] - P.y, dz = q[2] - P.z, d = Math.hypot(dx, dy, dz), s = sp * dt * (Math.abs(dy) > .1 ? 1.7 : 1); a.pose = Math.abs(dy) > .1 ? 'climb' : 'walk'; a.yaw = Math.abs(dy) > .1 ? Math.PI : Math.atan2(dx, dz); if (d <= s) { P.set(...q); if (++i >= path.length) { w.done = true; a.pose = 'idle'; r(); } } else { P.x += dx / d * s; P.y += dy / d * s; P.z += dz / d * s; } }; walkers.push(w); });

function overlay() {
  if (Math.abs(sim.fire - shownFire) > .01 && !busy) shownFire = Math.min(shownFire, sim.fire); $('#fireN').textContent = Math.floor(shownFire);
  const want = {}; if (!busy) for (const k of sim.diggable()) if (!sim.busyDig && $('#sheet').hidden && $('#talk').hidden) want['d' + k] = k; if (sim.gate === 'shut' && !busy) want['g6:0'] = '6:0'; for (const [k, c] of Object.entries(sim.cells)) if (c.state === 'built' && !busy) { if (!c.lit) want['l' + k] = k; else if (play.can(c.room)) want['v' + k] = k; } drawBag(); drawGoal(); $('#tip').hidden = !$('#tip').textContent || !$('#sheet').hidden || !$('#talk').hidden || !$('#deco').hidden; $('#bag').hidden = $('#wish').hidden = !!busy; $('#goal').hidden = !!busy || !sim.goal(); if (!busy && scene.memReady() && $('#sheet').hidden) want.mem = 'mem';
  if (sim.knock.door && !busy && view.door && $('#sheet').hidden) want.knock = 'knock'; for (const m in marks) if (!want[m]) { marks[m].remove(); delete marks[m]; }
  for (const [m, k] of Object.entries(want)) {
    let e = marks[m]; if (m === 'mem') { if (!e) { e = marks[m] = document.createElement('button'); e.className = 'mk mem'; e.textContent = '想起了什麼'; e.onclick = () => { if (!busy && !queue.length) queue.push(() => scene.memory()); }; $('#over').append(e); } const P = view.actors.goat.g.position, [a, b] = view.screen(P.x, P.y + 2.05, P.z), w = e.w ||= e.offsetWidth / 2 + 6; e.style.transform = `translate(${a < -30 || a > innerWidth + 30 ? -999 : Math.max(w, Math.min(innerWidth - w, a))}px,${b}px) translate(-50%,-50%)`; continue; } if (m === 'knock') { if (!e) { e = marks[m] = document.createElement('button'); e.className = 'mk knock'; e.innerHTML = '<span>咚咚咚，有人敲門</span>'; e.onclick = () => { if (!busy && !queue.length) queue.push(doorScene); }; $('#over').append(e); } const [a, b] = view.screen(0, FH + 3.3), w = e.w ||= e.offsetWidth / 2 + 6; e.style.transform = `translate(${Math.max(w, Math.min(innerWidth - w, a))}px,${Math.max(142, Math.min(innerHeight - 90, b))}px) translate(-50%,-50%)`; continue; }
    const c = sim.cells[k], [x, y] = pos(k), cost = sim.cost(k);
    if (!e) { e = marks[m] = document.createElement('button'); e.className = 'mk ' + (m[0] === 'l' ? 'lit' : m[0] === 'v' ? 'verb' : 'dig'); if (m[0] === 'v') { e.innerHTML = `<span>${VERBS[c.room]}${EARN[c.room] ? `<b>+${EARN[c.room]}</b>` : ''}</span>`; e.onclick = () => { if (!busy && !queue.length) { A.sfx('tap'); queue.push(() => act(c.room, k)); } }; } else if (m[0] === 'l') { e.textContent = '重新點燈'; e.onclick = () => { if (sim.relight(k)) { shownFire--; A.sfx('light'); } else tip('火不夠了，等一下小滿會來點'); }; } else if (m[0] === 'g') { e.innerHTML = icon('door') + '<span class="p">敲門聲</span>'; e.classList.add('ok'); e.onclick = () => { if (!busy && !queue.length) queue.push(gateScene); }; } else { e.innerHTML = icon(k === '6:0' ? 'door' : HINTS[c.find].icon) + `<span class="p">${FI}<span></span></span>`; e.setAttribute('aria-label', k === '6:0' ? '最底下' : HINTS[c.find].hint); e.onclick = () => { if (!busy && !queue.length) queue.push(() => digSheet(k)); }; } $('#over').append(e); }
    if (m[0] === 'd') { const ok = sim.fire >= cost; e.classList.toggle('ok', ok); e.lastChild.lastChild.textContent = ok ? cost : `${Math.floor(sim.fire)}/${cost}`; }
    let [sx, sy] = view.screen(x, y + (m[0] === 'v' ? Math.abs(c.s) > 1 ? 2.0 : 2.7 : 1.4), m[0] === 'v' ? 1.5 : 1.5); if (m[0] === 'd') { const o = sx < 30 ? 24 : sx > innerWidth - 30 ? innerWidth - 24 : 0; e.classList.toggle('edge', !!o); sx = o || Math.max(46, Math.min(innerWidth - 46, sx)); } if (m[0] === 'v') { const w = e.w ||= e.offsetWidth / 2 + 4; if (sx > -44 && sx < innerWidth + 44) sx = Math.max(w, Math.min(innerWidth - w, sx)); } e.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%)`;
  }
  const seen = []; for (const b of bubs.slice().reverse()) { const a = view.actors[b.id]; if (!a || view.time > b.end) { kill(b); continue; } const P = a.g.position, [x, y] = view.screen(P.x, P.y + HEAD[a.kind] * (a.pose === 'sleep' ? .6 : 1) + .12, P.z), w = b.w ||= b.e.offsetWidth / 2 + 6; const X = Math.max(w, Math.min(innerWidth - w, x)), h = b.h ||= b.e.offsetHeight + 8; let Y = y; for (const [a, c, d, f] of seen) if (Math.abs(a - X) < d + w && Y > c - f && Y - h < c) Y = c - f; seen.push([X, Y, w, h]); b.e.style.transform = `translate(${X}px,${Y}px) translate(-50%,-100%)`; }
}

// ── 規則發生的事 → 演出來 ──
function event(e) {
  const P = e.who && view.actors[e.who]?.g.position;
  if (e.type === 'say') bubble(e.who, e.text);
  if (e.type === 'spark') { plus(e.n); view.home(P.x, P.y + 1, P.z + .3, e.n, () => { shownFire = Math.min(sim.fire, shownFire + 1); $('#fire').classList.add('up'); setTimeout(() => $('#fire').classList.remove('up'), 150); }); if (Math.random() < .5) A.sfx('spark'); }
  if (e.type === 'knock') guestsReady().then(async () => { await view.shaft(-1); view.porch(); atDoor(e.id); A.sfx('knock'); tip('地面上有人敲門。不急，他會等', 7); });
  if (e.type === 'bond') { tip(`${nameOf(e.b)}和${nameOf(e.a)}：${e.label}`, 7); for (const id of [e.a, e.b]) { const a = view.actors[id]; if (a) view.sparks(a.g.position.x, a.g.position.y + 1.2, 1, 6); } const a = view.actors[e.a]; if (a) gain(a.g.position.x, a.g.position.y + 1, 6); A.sfx('combo'); }
  if (e.type === 'wish') { const t = play.wishText(e); bubble(e.id, t, 5); if (e.type) A.sfx('pop'); if ((sim.wished = (sim.wished || 0) + 1) < 4) tip(`${nameOf(e.id)}想拜託你一件事。點左上角的頭像看看`, 7); }
  if (e.type === 'granted') { const a = view.actors[e.id]; if (a) { bubble(e.id, play.done(e), 3.4); gain(a.g.position.x, a.g.position.y + 1, 8); A.sfx('gift'); } }
  if (e.type === 'chat') { const [a, b] = e.lines; bubble(a[0], a[1], 3.2); setTimeout(() => { if (!busy) bubble(b[0], b[1], 3.4); }, 2300 / speed); }
  if (e.type === 'out') { const r = view.rooms[e.k]; r.lit = false; A.sfx('out'); tip(`${ROOMS[r.k].name}的燈被風吹熄了`); }
  if (e.type === 'relit') { view.rooms[e.k].lit = true; const [x, y] = pos(e.k); view.sparks(x, y + 2, 1, 6); }
  if (e.type === 'decor') showGot(`${pic(e.id)}<span>拿到${DECOR[e.id].name}<small>可以拿去佈置</small></span>`);
  if (e.type === 'goal') { const el = $('#goal'); el.classList.add('done'); el.innerHTML = `做到了：${e.g.text}<b>✓</b>`; setTimeout(() => { el.classList.remove('done'); el.dataset.h = ''; }, 2600); if (e.g.gift) showGot(`${pic(e.g.gift)}<span>做到了，拿到${DECOR[e.g.gift].name}<small>可以拿去佈置</small></span>`); else if (e.g.fire) plus(e.g.fire); A.sfx('combo'); }
  if (e.type === 'arrive') queue.push(() => reveal(e.k, e.who));
  if (e.type === 'visit') queue.push(() => visit(e.n));
}
async function digSheet(k) {
  const c = sim.cells[k], gate = c.f === GATE, h = gate ? { hint: '樓梯的盡頭。有東西在下面輕輕地響' } : HINTS[c.find], cost = sim.cost(k), ok = sim.fire >= cost, p = sim.scout(k), [x, y] = pos(k); cam(x * (Math.abs(c.s) > 1 ? .94 : .6), y + 1.2, 1.35, 5);
  const line = c.find === 'aqie' ? STEP_LINES.smell : STEP_LINES.dark[p.id];
  const v = await ask(`<h2>${h.hint}</h2><p>${c.up ? '地面上，雪蓋著。' : c.ring ? `第 ${c.f} 層。點亮以後，會有一戶人家搬進來。` : Math.abs(c.s) === 2 ? `第 ${c.f} 層，再往裡面一點。` : `第 ${c.f} 層，還沒有光。`}</p><div class="who"><img src="${por[p.id]}" alt=""><span><em style="color:${colorOf(p.id)}">${p.name}站起來了</em>「${line}」</span></div>${ok ? '' : `<p>火還差 ${Math.ceil(cost - sim.fire)}。大家忙完手上的事，火就會變大。</p>`}<div class="row"><button class="btn" data-v="">先不要</button><button class="btn go" data-v="1" ${ok ? '' : 'disabled'}>點燈 ${FI}${cost}</button></div>`);
  if (v && sim.dig(k)) { shownFire = sim.fire; A.sfx('light'); bubble(p.id, line); if (c.s) view.shaft(c.f); cam(x * .8, y + 1.4, 1.25, 1.6); } else over(y + 3);
}
async function reveal(k, who) {
  const c = sim.cells[k], [x, y] = pos(k); cam(x, y + (c.room === 'tree' ? 2.6 : 1.3), c.room ? (c.s ? 1.15 : 1.05) : 2, 3); if (c.f === GATE) { c.state = 'built'; sim.busyDig = null; sim.gate = 'open?'; A.sfx('dig'); await view.open(k, c); await wait(1.2); return gateScene(who); }
  sim.found(k); A.sfx('dig'); await view.open(k, c); if (FOLK[c.find]) { const p = sim.get(c.find); spawn(p); p.act = 'hold'; p.pose = c.find === 'momo' ? 'scared' : c.find === 'aqie' ? 'peek' : 'dance'; p.yo = 0; p.face = 40 * -Math.sign(c.s); } await wait(1); const sc = sim.get(who); if (sc) sc.pose = 'cheer';
  if (c.find === 'item') await say([['*', `石頭縫裡卡著一樣東西：${ITEMS[c.item].name}。`]]); else if (c.ring) { if (!sim.ringed) await say(RINGFIND); sim.ringed = 1; } else if (!(c.up && sim.upped)) await say((FIND[c.find] || EXTRA_FIND[c.find]).filter(l => l[0] === '*' || sim.get(l[0]))); if (c.up) sim.upped = 1; if (c.find === 'wood') { A.sfx('light'); gain(x, y + .8, 12); }
  if (c.find === 'ember') { A.sfx('light'); gain(x, y + .8, 15); }
  if (FOLK[c.find]) { const p = sim.get(c.find); p.act = 'idle'; p.pose = 'idle'; p.until = sim.t + 3; banner(p.name, FOLK[p.id].who); await wait(2.2); }
  if (c.item) { if (c.find !== 'item') await say([['*', `旁邊還有一樣東西：${ITEMS[c.item].name}。`]]); await giftSheet(c.item); cam(x, y + 1.3, 2, 4); }
  if (c.room) await settleIn(k, c.room); else await buildSheet(k);
}
async function giftSheet(item) {
  const v = await ask(`<h2>${ITEMS[item].name}，要送給誰？</h2><p>送出去以後，他會一直帶著。</p><div class="pp">${sim.folk.map(p => `<button data-v="${p.id}"><img src="${por[p.id]}" alt=""><span>${esc(p.name)}</span>${p.item ? `<small style="opacity:.6">有${ITEMS[p.item].name}</small>` : ''}</button>`).join('')}</div><button class="btn" style="width:100%" data-v="">先收著</button>`); if (v) await give(item, v);
}
async function give(item, id) { const p = sim.give(item, id), a = view.actors[id]; a.hold(item); A.sfx('gift'); follow = id; view.slow = 4; await wait(.5); a.mood = 'happy'; const pp = p.pose; await say([[id, ITEMS[item].say[id] || '給我的？……我會收好。真的。']]); a.mood = null; p.pose = pp; follow = null; }
// 選房間的小圖是先拍好的（tools/thumbs.cjs）
const thumb = k => `assets/thumb/${k}.jpg`; for (const k of Object.keys(ROOMS)) if (!/hearth|gate|lake|tree/.test(k)) setTimeout(() => (thumbs[k] = new Image()).src = thumb(k), 3000);
async function buildSheet(k) {
  const c0 = sim.cells[k], opts = sim.offer(k), im = opts.map(thumb), [x, y] = pos(k); cam(x * (Math.abs(c0.s) > 1 ? .96 : .6), y + 1.2, 1.5, 4, .3);
  const v = await ask(`<h2>這裡要變成什麼？</h2><p>${c0.ring ? '蓋好以後，會有一戶人家搬進來。' : '每間房間都會讓居民帶來更多火。隔壁和上下樓是什麼，也會發生不一樣的事。'}</p><div class="cards">${opts.map((o, i) => { const fans = sim.folk.filter(p => sim.like(p, o) >= 2.5), L = sim.links(k, o); return `<button class="card" data-v="${o}"><img src="${im[i]}" alt=""><span><b>${ROOMS[o].name}</b><small>${ROOMS[o].desc}</small>${fans.length ? `<span class="f">${fans.slice(0, 4).map(p => `<img src="${por[p.id]}" alt="${esc(p.name)}">`).join('')} 很想要</span>` : ''}<span class="f v">${VERBS[o] ? `你可以：${VERBS[o]}${EARN[o] ? `，火 +${EARN[o]}` : ''}` : PICK[o] ? `你可以：拿${BASKET[PICK[o]].name}，火 +1` : '空空的，等你來佈置'}</span>${ROOMGIFT[o] ? `<span class="gift">${pic(ROOMGIFT[o])}送你${DECOR[ROOMGIFT[o]].name}</span>` : ''}${L.map(({ m, q }) => `<span class="f">${known.includes(m.id) ? `跟${ROOMS[sim.cells[q].room].name}：${m.name}` : `跟${ROOMS[sim.cells[q].room].name}好像很合`}</span>`).join('')}</span></button>`; }).join('')}</div>`);
  await settleIn(k, v);
}
async function settleIn(k, v) {
  const [x, y] = pos(k), land = !!sim.cells[k].room; sim.build(k, v); const ev = sim.out.splice(0), c = sim.cells[k]; cam(x, y + (v === 'tree' ? 2.6 : 1.4), land ? 1.15 : 1.9, 4); A.sfx(land ? 'combo' : 'build'); if (!land) { await view.place(k, v, x, y, c.s > 0); view.rooms[k].v = .3; } view.plug(sim); view.sparks(x, y + 1.4, 1.2, 14); banner(ROOMS[v].name, ROOMS[v].desc, 2); await wait(1.5);
  for (const e of ev) if (e.type === 'movein') { const F = FAMS[e.fam]; settle(); const a = view.actors['crowd' + e.fam]; if (a) a.pose = 'cheer'; cam(x, y + 1.3, 2, 3); await say([['*', `${F.name}，${F.who}。「${F.hi}」`]]); tip(`點右上角的椅子，幫${F.name}佈置`, 9); } else if (e.type === 'combo') { const [ax, ay] = pos(e.k), [bx, by] = pos(e.q); cam((ax + bx) / 2, (ay + by) / 2 + 1.3, 1.15, 3); A.sfx('combo'); view.sparks(bx, by + 1.4, 1.2, 10); view.sparks(ax, ay + 1.4, 1.2, 10); banner(e.m.name, `${ROOMS[e.m.a].name}和${ROOMS[e.m.b].name}連起來了`, 3); await wait(1.7); if (e.fresh) { known = [...new Set([...known, e.m.id])]; store.set('known', JSON.stringify(known)); await say(e.m.lines); } } else event(e);
  $('#banner').classList.remove('on'); over(y + (c.up ? 0 : 3.2), 3.2, Math.abs(c.s) > 1 ? x * .5 : 0); A.setWarm(sim.dug / 14); if (VERBS[v]) tip(`點「${VERBS[v]}」，在${ROOMS[v].name}動手試試看`, 9); else if (PICK[v]) tip(`看到${BASKET[PICK[v]].name}了嗎？點一下就能拿走`, 9); if (sim.dug === 2) tip('地面上也可以蓋房子了。樹點三下，就有柴', 10);
}

// ── 從底下上來的影子 ──
async function visit(n) {
  const V = VISIT[n], d = sim.deepest(), c = COLD[Math.min(sim.memory.lamp, 2)]; lastCold = 'shadow'; view.drop('visitor'); const a = view.actor('visitor', 'cold', { dark: true, color: c.color }); a.g.position.set(0, -d * FH, -.62); A.sfx('visit'); view.slow = 2; const f = setInterval(() => view.look(0, a.g.position.y + .6, 1.6), 60); for (const id of ['xiaoman', 'laoshi']) { const p = sim.get(id); }
  await walk(a, [[0, 0, -.62], [-.95, 0, -.3], [-1.1, 0, .95]], 2.4); clearInterval(f); a.yaw = 1.2; a.pose = 'shiver'; cam(-.4, .9, 2, 3); await wait(.6); await say(V.lines);
  const L = sim.canLamp(), op = Object.entries(V.op).filter(([k]) => sim.get(k)).slice(0, 2);
  const v = await ask(`<h2>他站在火旁邊，沒有說話</h2>${op.map(([k, t]) => `<div class="who" style="margin:2px 0 8px"><img style="width:44px;height:44px" src="${por[k]}" alt=""><span>「${t}」</span></div>`).join('')}<div class="cards">${L ? '<button class="btn go" data-v="lamp"><span>分一盞燈給他<small>大火堆會分掉一些火</small></span></button>' : ''}<button class="btn" data-v="stay"><span>讓他烤一下火<small>火會少 3</small></span></button><button class="btn" data-v="chase"><span>請他走</span></button></div>`);
  const back = async () => { await walk(a, [[-.95, 0, -.3], [0, 0, -.62], [0, -d * FH, -.62]], 3); view.drop('visitor'); };
  if (v === 'chase') { sim.visit('chase'); const w = back(); await say(CHASE); w.catch(() => 0); }
  else if (v === 'stay') { sim.visit('stay'); shownFire = sim.fire; view.fireMul = .75; a.pose = 'warm'; await wait(1.4); a.pose = 'bow'; await say(STAY); view.fireMul = 1; back(); }
  else {
    lastCold = c.id; view.sparks(0, 1, .8, 8, 1); A.sfx('light'); a.pose = 'warm'; await say(LAMP.slice(0, 1)); a.darkTo = 0; await wait(1.6); a.pose = 'idle'; await say(LAMP.slice(1)); const used = sim.folk.map(p => p.name), names = COLDNAMES.filter(x => !used.includes(x)).sort(() => Math.random() - .5).slice(0, 4);
    const nm = await askName('你幫他取一個名字', '以後大家都這樣叫他。', names[0], names), p = sim.visit('lamp', nm), P = a.g.position; p.wx = P.x; p.wy = 0; p.wz = P.z; view.drop('visitor'); spawn(p).pose = 'cheer'; A.sfx('combo'); banner(esc(nm), '搬進來了'); p.act = 'hold'; p.pose = 'cheer'; await say([[p.id, `${nm}。……好聽。我會記住的。`]]); p.act = 'idle'; p.until = sim.t; sim.recall = [...(sim.recall || []), { id: p.id, at: sim.t + 50 }];
  }
  over(-2);
}
// ── 雪夜敲門 ──
const roomName = k => { const c = sim.cells[k]; return (c.guest ? GUESTS[c.guest].room : '') + ROOMS[c.room].name; };
function atDoor(id) { view.porch(); view.doorTo = 0; guestAt = id; const a = view.actor(id, id); a.lock = true; a.g.position.set(0, FH + .1, 2.2); a.yaw = Math.PI; a.pose = id === 'snowy' ? 'idle' : 'shiver'; }
async function doorScene() {
  if (!view.actors[sim.knock.door]) { await guestsReady(); atDoor(sim.knock.door); } const id = sim.knock.door, G = GUESTS[id], a = view.actors[id], again = sim.knock.seen[id], line = t => [[id, t]]; cam(0, FH + 1.35, 2.3, 3, .24); A.sfx('knock'); await wait(1.1); view.doorTo = 1.5; A.sfx('out'); a.pose = 'idle'; a.yaw = 0; await wait(.6);
  await say(again ? line(COMEBACK) : G.knock.map(([w, t]) => [w === 'G' ? id : w, t]));
  const op = Object.keys(G.op).filter(k => sim.get(k)).sort(() => Math.random() - .5).slice(0, 2), food = sim.spare();
  const v = await ask(`<h2>${G.name}站在門口</h2><p>${G.who}。帶著${G.bag}，${G.want}。</p>${op.map(k => `<div class="who" style="margin:2px 0 8px"><img style="width:44px;height:44px" src="${por[k]}" alt=""><span>「${G.op[k]}」</span></div>`).join('')}<div class="cards"><button class="btn go" data-v="stay"><span>進來住吧<small>挑一間房間給他</small></span></button><button class="btn" data-v="soup"><span>裝一份熱的，讓他帶著上路<small>${food ? `會用掉一份${BASKET[food].name}` : '麵粉還有，煮一碗熱湯麵'}</small></span></button><button class="btn" data-v="no"><span>今晚不行</span></button></div>`);
  if (v !== 'stay') { const f0 = sim.fire; sim.answer(v); A.sfx(v === 'soup' ? 'stir' : 'page'); if (v === 'soup') { a.pose = 'cheer'; gain(0, FH + 1, sim.fire - f0); } else a.pose = 'bow'; await say(line(v === 'soup' ? G.soup : G.no)); guestAt = null; const w = walk(a, [[-1.4, FH + .1, 2.3], [-8.6, FH + .1, 2.3]], v === 'soup' ? 2 : 1.2); if (v === 'no') { view.doorTo = 0; await wait(2.2); view.doorTo = 1.5; } else await wait(1.6); w.then(() => view.drop(id)); over(-1); return; }
  a.pose = 'cheer'; A.sfx('light'); await say(line(G.yes)); const H = sim.homes(), im = H.map(k => thumb(sim.cells[k].room));
  const k = await ask(`<h2>讓${G.name}住哪一間？</h2><p>「${G.want}。」住進去以後，那一間會變成他的樣子。</p><div class="homes">${H.map((k, i) => { const o = sim.cells[k].room, near = sim.folk.filter(p => sim.like(p, o) >= 2.5).slice(0, 3); return `<button data-v="${k}"><img src="${im[i]}" alt=""><b>${ROOMS[o].name}</b><span>${near.length ? near.map(p => `<img src="${por[p.id]}" alt="${esc(p.name)}">`).join('') + '常來' : '平常很安靜'}</span></button>`; }).join('')}</div>`);
  const f0 = sim.fire, p = sim.answer('stay', k), room = sim.cells[k].room, hot = p.small; a.lock = false; guestAt = null; p.act = 'hold'; p.pose = 'idle'; follow = id; view.slow = 3; const off = await play.bring(k, [[p, [-.1, .95, 0, 'idle']]]); follow = null; const [x, y] = pos(k); cam(x, y + 1.4, 2, 3); await wait(.5);
  if (hot) { a.g.scale.setScalar(.84); view.sparks(x, y + 1, 1, 4); } await view.prop(k, id); A.sfx('build'); view.sparks(x, y + 2.4, 1.2, 14); p.pose = 'cheer'; banner(roomName(k), `${G.name}住下來了`, 3); gain(x, y + 1, sim.fire - f0); await wait(1.8); await say(line(hot ? G.hotSay : G.fit.includes(room) ? G.fitSay : G.elseSay)); off(); const met = new Set(JSON.parse(store.get('met') || '[]')); met.add(id); store.set('met', JSON.stringify([...met])); over(y + 2, 3, Math.abs(sim.cells[k].s) > 1 ? x * .5 : 0);
}
async function parcel() { const m = sim.knock.mail.shift(), G = GUESTS[m.id], got = [0, 1, 2].map(() => ['mush', 'egg', 'jam', 'flower', 'fish'][Math.random() * 5 | 0]); cam(0, FH + 1.2, 1.9, 3); A.sfx('knock'); await wait(1); await say([['*', `門口沒有人，只有一個小包裹。寄件人寫著「${G.name}」。`], ['*', G.letter]]); for (const i of got) sim.basket[i]++; sim.fire += 6; gain(0, FH + 1, 6); A.sfx('gift'); banner('收到了', got.map(i => BASKET[i].name).join('、'), 2.4); await wait(1.6); over(-1); }
// 想起以前的事：住下來一陣子，走進記得的房間就想起來
setInterval(() => { if (!playing || busy || queue.length || !sim.recall?.length) return; for (const r of sim.recall) { const p = sim.get(r.id), c = COLD.find(c => c.id === r.id); if (!p || p.act === 'move' || sim.t < r.at) continue; if (p.act === c.recall || (sim.t > r.at + 70 && !sim.built().some(b => b.room === c.recall))) { sim.recall = sim.recall.filter(x => x !== r); queue.push(async () => { follow = p.id; view.slow = 3; await wait(.8); await say(p.act === c.recall ? c.past.map(t => [p.id, t]) : [[p.id, '我想起一點點了。以前這裡很吵。很好的那種吵。']]); follow = null; over(p.wy + 2); }); return; } } }, 700);
setInterval(() => { if (playing && !busy && !queue.length && !sim.busyDig && sim.mail && sim.t > sim.mail.at) queue.push(() => play.mail()); else if (playing && !busy && !queue.length && !sim.busyDig && view.door && sim.knock.mail[0] && sim.t > sim.knock.mail[0].at) queue.push(parcel); }, 900);

// ── 最底下的門 ──
async function openDoors(now) { while (!view.doors || view.doors.length < 2) await wait(.05); const t0 = view.time; const w = () => { const u = now ? 1 : Math.min(1, (view.time - t0) / 3.2), e = u * u * (3 - 2 * u); view.doors.forEach((d, i) => d.rotation.y = (i ? -1 : 1) * -1.75 * e * -1); view.backglow.material.opacity = e * .75; if (u >= 1) w.done = true; }; walkers.push(w); if (!now) await wait(3.3); }
async function gateScene() {
  const y = -GATE * FH; cam(0, y + 1.3, 1.12, 2.4, .07); const goat = view.actors.goat; goat.lock = true; goat.g.position.set(.7, y, .95); goat.yaw = Math.PI * .93; for (const p of sim.folk) { if (p.act === 'move' && p.then.act === 'relight') sim.cells[p.cell].lit = view.rooms[p.cell].lit = true; }
  sim.folk.forEach((p, i) => { const S0 = ROOMS.gate.spots[i % 8], s = i < 8 ? S0 : [S0[0] * .8 + .25, 1.25, S0[2]]; Object.assign(p, { path: [], cell: '6:0', act: 'hold', pose: 'gaze', wx: s[0], wy: y, wz: s[1], face: s[2], yo: 0 }); }); A.sfx('knock'); await wait(1); const gs = sim.folk.filter(p => GUESTS[p.id]); await say(sim.gate === 'shut' ? GATEL.slice(2) : GATEL); if (sim.gate !== 'shut') await say(gs.length ? GATEKNOCK.a.map(([w, t]) => [w === 'G' ? gs[0].id : w, t]) : sim.knock.no ? GATEKNOCK.b : []); A.sfx('knock');
  const v = await ask(`<h2>要打開嗎？</h2><p>門後面是雪，還有很多人。火只有一堆。</p><div class="row"><button class="btn" data-v="no">先不要</button><button class="btn go" data-v="yes">把門打開</button></div>`);
  if (v === 'no') { sim.gate = 'shut'; sim.memory.refused++; await say(GATE_NO); home(); over(y + 5); return; }
  goat.pose = 'reach'; await say(GATE_OPEN.slice(0, 1)); A.sfx('gate'); await openDoors(); goat.pose = 'gaze'; await say(GATE_OPEN.slice(1, 2)); const cols = CROWDC;
  for (let i = 0; i < (view.low ? 6 : 10); i++) { const a = view.actor('crowd' + i, 'cold', { dark: true, color: cols[i] }); a.lock = true; a.g.position.set((i % 5 - 2) * .5, y, -2.2 - (i / 5 | 0)); crowd.push(a); const s = i % 2 ? 1 : -1; walk(a, [[(i % 5 - 2) * .3, y, -.5], [s * (.45 + (i / 2 | 0) * .82), y, 1.0 + (i % 3) * .14]], 1.2 + i * .05).then(() => { a.pose = 'shiver'; a.yaw = s * -.7; }); }
  await wait(3.5); await say(GATE_OPEN.slice(2)); sim.fire += 0; view.dim = .32; await wait(.8);
  for (const [i, a] of crowd.entries()) { A.sfx('spark'); const P = a.g.position; view.sparks(P.x, P.y + .8, P.z + .2, 4); a.darkTo = 0; a.pose = 'warm'; view.dim = .32 + .75 * (i + 1) / crowd.length; await wait(.42); } A.sfx('combo'); crowd.forEach(a => a.pose = 'cheer'); sim.folk.forEach(p => p.pose = 'cheer'); await say(ENDING.slice(0, 3)); view.dim = 1.08; view.fireMul = 1.35; view.dawn = 1; await say(ENDING.slice(3)); await say(gs.filter(p => GUESTEND[p.id]).sort((a, b) => 'mcsghs'.indexOf(a.id[0]) - 'mcsghs'.indexOf(b.id[0])).slice(0, 3).map(p => [p.id, GUESTEND[p.id]]));
  // 鏡頭一路往上，每一間都多了人
  busy++; $('#fade').style.opacity = .9; await wait(1.3); settle(); home(); goat.g.position.set(1.02, 0, 1.08); goat.yaw = -.3; goat.pose = 'warm'; sim.over = true; sim.widen(); sim.gate = 'opened'; $('#fade').style.opacity = 0; busy--; const lp = setInterval(() => { for (const p of sim.folk) if (p.act === 'idle') sim.choose(p); for (let i = 0; i < 3; i++) for (const p of sim.folk) if (p.act === 'move') { if (sim.move(p, .06 * speed)) { p.act = p.then.act; p.pose = p.then.pose; p.yo = p.then.yo; p.face = p.then.face ?? 0; p.until = sim.t + 20; } } }, 60); view.slow = .42; view.look(0, 2.2, 1); await wait(9); clearInterval(lp); view.slow = 2; { const p = sim.get('xiaoman'); Object.assign(p, { path: [], cell: '0:0', act: 'hold', pose: 'idle', wx: 2.05, wy: 0, wz: 1.05, face: -45, yo: 0 }); } goat.yaw = .5; view.look(1.3, 1 - .15 * visH(2), 2); await say(ENDING_LAST); { const p = sim.get('xiaoman'); p.act = 'idle'; p.until = sim.t + 2; } cam(0, 1.6, 1, 1.2); save(true); await wait(1.5); await finale();
}
function home() { sim.folk.forEach((p, i) => { const b = sim.built(), k = Object.keys(sim.cells).find(k => sim.cells[k] === b[i % b.length]), c = b[i % b.length], s = ROOMS[c.room].spots[0]; Object.assign(p, { cell: k, act: 'idle', wx: toWorld(c, s[0]), wy: cellY(c), wz: s[1], until: sim.t + i * .4, spot: undefined }); }); }
const CROWDC = ['#e8833a', '#d85a8a', '#5bbf8a', '#5a9fd8', '#e0c04a', '#a87ad8', '#d8604a', '#4ab8b0', '#c8925a', '#8fb84a'];
function settle() {
  if (!crowd.length) crowd = CROWDC.map((c, i) => view.actor('crowd' + i, 'cold', { color: c })); const fam = {}, rest = sim.built().filter(c => { if (c.fam !== undefined) { fam[c.fam] = c; return false; } return true; });
  crowd.forEach((a, i) => { const c = fam[i] || rest[i]; a.g.visible = !!c; if (!c) return; const s = ROOMS[c.room].spots[fam[i] ? 2 : 3]; a.lock = true; a.dark = a.darkTo = 0; a.g.position.set(toWorld(c, s[0]), cellY(c) + (s[4] || 0), s[1]); a.yaw = -Math.sign(c.s) * s[2] * Math.PI / 180; a.pose = s[3]; a.sy = (s[4] || 0) > .25; });
}
async function finale() {
  const m = sim.memory, g = m.gifts.slice(-4).map(([i, p]) => `你送${esc(nameOf(p))}的${ITEMS[i].name}，還在${p === 'aqie' || p === 'lingling' ? '她' : '他'}手上。`.replace('還在', sim.get(p)?.item === i ? '還在' : '後來不在')), cold = sim.folk.filter(p => COLD.some(c => c.id === p.id)).map(p => esc(p.name));
  const gu = sim.folk.filter(p => GUESTS[p.id]).map(p => p.name), v = await ask(`<h2>${esc(sim.you)}的地火城</h2>${gu.length ? `<p>下雪的晚上，你幫${gu.join('、')}開過門。</p>` : ''}<p>${cold.length ? `你在開門以前，就先留下了${cold.join('、')}。` : m.stay ? '你讓影子烤過火。他們都記得。' : '影子們第一次被請進來，是今天。'}${m.refused ? '門你想了很久才開。沒有人怪你。' : ''}</p><p>${g.join('<br>')}</p><p>城變寬了。外面來的人在等一間房間，你可以留下來，繼續往兩邊蓋。</p><div class="row"><button class="btn" data-v="new">蓋一座新的城</button><button class="btn go" data-v="">幫他們蓋房子</button></div>`);
  if (v) await newCity(); else { over(-4); tip('往左右兩邊蓋，外面的人就有家住', 12); }
}

async function act(room, k) { const g = sim.cells[k].guest, had = sim.cool[room]; if (g && sim.get(g)) bubble(g, GUESTS[g].verb, 4); await play.run(room, k); if (g && sim.cool[room] !== had) { const [x, y] = pos(k); sim.fire += 3; gain(x, y + 1.2, 3); } if (!/toys|lookout/.test(room)) { const [x, y] = pos(k); over(y + 1.6, 3, Math.abs(sim.cells[k].s) > 1 ? x * .5 : 0); } }
// ── 點人、紀錄 ──
const bondsOf = id => { const L = sim.folk.filter(q => q.id !== id && (GUESTS[q.id] || GUESTS[id])).map(q => [q, sim.bondOf(id, q.id)]).filter(([, b]) => b.n > 1); return L.length ? `<ul class="bond">${L.map(([q, b]) => `<li class="${b.type}"><img src="${por[q.id]}" alt=""><span><b>${esc(q.name)}</b>${b.label}</span></li>`).join('')}</ul>` : ''; };
async function person(id) {
  const p = sim.get(id); if (!p) return; follow = id; view.slow = 5; const d = sim.def(p), fav = Object.entries(d.likes).filter(([, v]) => v === 3).map(([k]) => ROOMS[k].name), here = ROOMS[p.act] ? (ROOMS[p.act].verb ? '正在' + ROOMS[p.act].verb : '在火旁邊取暖') : p.act === 'move' ? '在路上' : '在想要去哪裡';
  const v = await ask(`<div class="who"><img src="${por[id]}" alt=""><span><b style="color:${colorOf(id)};font-size:22px">${esc(p.name)}</b><em style="color:var(--dim);font-size:15px">${d.who || '從底下上來的人。以前就住在這裡'}</em></span></div>${p.home ? `<p>住在${roomName(p.home)}。</p>` : ''}<p style="color:var(--ink);font-size:18px">「${p.say || '嗯？叫我嗎？'}」</p><p>${p.mood > .75 ? '心情很好' : p.mood > .4 ? '心情不錯' : '有點悶'}，${here}。最愛${fav.join('、')}。${p.item ? `帶著${ITEMS[p.item].name}。` : ''}</p>${bondsOf(id)}${play.wishBox(id)}<div class="row" style="flex-wrap:wrap"><button class="btn" style="flex:1 0 30%" data-v="chat">聊天</button>${sim.basket.flower ? '<button class="btn go" style="flex:1 0 30%" data-v="flower">送一朵花</button>' : ''}${sim.bag.map(i => `<button class="btn go" style="flex:1 0 30%" data-v="${i}">送${ITEMS[i].name}</button>`).join('')}</div>`, true);
  follow = null; userZ = 0; if (v === 'chat' || v === 'flower') await play.person(id, v); else if (v) await give(v, id); view.look(view.to.x, view.to.y, wide());
}
$('#book').onclick = () => { if (!playing || busy || queue.length || !$('#sheet').hidden) return; queue.push(async () => { const v = await ask(`<h2>${esc(sim.you)}的城</h2><p>住了 ${sim.folk.length} 個人，亮了 ${sim.dug} 間房。</p><div class="pp">${sim.folk.map(p => `<div><img src="${por[p.id]}" alt=""><span>${esc(p.name)}</span></div>`).join('')}</div><h2 style="font-size:19px">你的進度</h2><p>${where()}</p><div class="stack"><button class="btn" data-v="carry">把城帶去別的地方</button><button class="btn" data-v="bring">接回別處的城</button>${keep.others().length ? '<button class="btn" data-v="more">換一座城</button>' : ''}<button class="btn" data-v="new">蓋一座新的城</button></div><h2 style="font-size:19px;margin-top:16px">敲過門、住下來的人 ${met().length}/${Object.keys(GUESTS).length}</h2><ul class="list">${Object.keys(GUESTS).map(g => met().includes(g) ? `<li>${GUESTS[g].name}</li>` : '<li class="no">還在路上</li>').join('')}</ul><h2 style="font-size:19px">連在一起會發生的事 ${known.length}/${COMBOS.length}</h2><ul class="list">${COMBOS.map(c => known.includes(c.id) ? `<li>${c.name}</li>` : '<li class="no">還沒發現</li>').join('')}</ul>`, true); if (v === 'carry') return carry(); if (v === 'more' || v === 'bring') { save(true); const id = v === 'more' ? await cities('換一座城', '每一座都留著，隨時可以換回來。') : await bring(); if (id && (id !== keep.now?.id || v === 'bring')) { if (id !== keep.now?.id) keep.take(id); await swap(); } return; } if (v === 'new' && await ask('<h2>先把這座城收起來</h2><p>它會留著，之後可以從書裡換回來。新的城，人和房間會重新開始。</p><div class="row"><button class="btn" data-v="">算了</button><button class="btn go" data-v="1">蓋新的</button></div>')) await newCity(); }); };
let muted = store.get('mute') === '1'; const sm = () => { A.mute(muted); $('#snd').classList.toggle('off', muted); }; $('#snd').onclick = () => { muted = !muted; store.set('mute', muted ? '1' : '0'); sm(); }; sm();

// ── 手指：拖曳看上下、兩指放大、點人 ──
const pt = new Map(); let drag = 0, moved = 0, pinch = null; const upx = () => Math.tan(12 * Math.PI / 180) * 2 * view.base / view.to.z / Math.max(1, innerHeight);
const mid = () => { const [a, b] = [...pt.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.max(24, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
// 放大：手指中間的那個東西留在手指中間；兩指一起移就是平移。對話和面板開著的時候也可以湊近看
function zoom(f, x, y) { const u0 = upx(), ox = x - innerWidth / 2, oy = y - innerHeight / 2; view.to.z = Math.max(.62, Math.min(ZOOM, view.to.z * f)); const u1 = upx(); view.to.x += ox * (u0 - u1); view.to.y -= oy * (u0 - u1); userZ = view.to.z; }
function hands(cv) {
  cv.onpointerdown = e => { A.start(); try { cv.setPointerCapture(e.pointerId); } catch { } if (e.isPrimary) pt.clear(); if (pt.size > 1) return; if (scene.edit && !pt.size) scene.edit.down(e.clientX, e.clientY); pt.set(e.pointerId, [e.clientX, e.clientY]); moved = pt.size > 1 ? 99 : 0; drag = 1; pinch = null; };
  cv.onpointermove = e => { const o = pt.get(e.pointerId); if (!o || !playing) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; pt.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (pt.size === 2) { const m = mid(); if (pinch) { view.slow = 14; view.to.x -= (m.x - pinch.x) * upx(); view.to.y += (m.y - pinch.y) * upx(); zoom(m.d / pinch.d, m.x, m.y); } pinch = m; } else if (scene.edit?.move(e.clientX, e.clientY)) { } else if (moved > 8 && (!busy || userZ)) { view.slow = 14; view.to.y += dy * upx(); view.to.x -= dx * upx(); } };
  cv.onpointerup = cv.onpointercancel = e => { const ed = scene.edit; pt.delete(e.pointerId); pinch = null; if (!pt.size) drag = 0; if (ed) { ed.up(e.clientX, e.clientY, e.type === 'pointerup' && moved < 9); return; } if (e.type === 'pointerup' && moved < 9 && playing && !busy && !queue.length) tap(e.clientX, e.clientY); else if (e.type === 'pointerup' && moved < 9 && !$('#sheet').hidden && $('#sheet .x') && settled()) sheetEnd(''); };
  cv.onwheel = e => { if (!playing) return; e.preventDefault(); if (e.ctrlKey) { view.slow = 10; zoom(Math.exp(-e.deltaY * .01), e.clientX, e.clientY); } else if (!busy) { view.slow = 10; view.to.y -= e.deltaY * upx(); } };
}
hands($('#c')); view.onCanvas = c => { pt.clear(); drag = 0; pinch = null; hands(c); };
// iPhone 會連網頁一起放大，擋掉，讓兩指只放大城
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
function tap(x, y) {
  if (play.grab(x, y)) return; let hit = null, hd = 30; for (const [k, o] of Object.entries(view.rooms)) if (o.items) o.items.forEach((q, i) => { if (!q.visible || i >= (o.stock || 0)) return; const [sx, sy] = view.screen(o.x + o.m.scale.x * q.position.x, o.y + q.position.y + .15, q.position.z), d = Math.hypot(sx - x, sy - y); if (d < hd) { hd = d; hit = [k, o, i, sx, sy]; } });
  view.trees.forEach((t, i) => { if (t.gone || !t.a.visible || t.fall) return; const [sx, sy] = view.screen(t.g.position.x, t.g.position.y + .9, t.g.position.z), d = Math.hypot(sx - x, (sy - y) * .8); if (d < Math.min(hd, 34)) { hd = d; hit = [i]; } });
  let b = null, bd = hit ? hd : 46; for (const p of sim.folk) { const P = view.actors[p.id].g.position, [sx, sy] = view.screen(P.x, P.y + .7, P.z), d = Math.hypot(sx - x, (sy - y) * .8); if (d < bd) { bd = d; b = p.id; } } if (b) { A.sfx('tap'); queue.push(() => person(b)); return; }
  if (hit?.length === 1) { const i = hit[0], t = view.trees[i], P = t.g.position; if (view.hit(i) === 0) { A.sfx('fall'); setTimeout(() => { const n = sim.chop(i); if (n) gain(P.x, P.y + .4, n); }, 900 / speed); } else A.sfx('chop'); view.sparks(P.x, P.y + .6, P.z + .2, 3); return; }
  if (hit) { const [k, o, i, sx, sy] = hit, q = o.items.splice(i, 1)[0]; o.items.splice(o.stock - 1, 0, q); const g = sim.pickup(k); if (g) { o.stock--; q.scale.setScalar(.05); A.sfx('pop'); gain(o.x + o.m.scale.x * q.position.x, o.y + q.position.y, 1); drawBag(); const f = document.createElement('img'); f.src = por['i_' + g]; f.className = 'fly'; f.style.left = sx + 'px'; f.style.top = sy + 'px'; $('#over').append(f); requestAnimationFrame(() => requestAnimationFrame(() => { f.style.left = innerWidth / 2 + 'px'; f.style.top = innerHeight - 40 + 'px'; f.style.opacity = .2; })); setTimeout(() => f.remove(), 600); } return; } const g = view.actors.goat.g.position, [gx, gy] = view.screen(g.x, g.y + .7, g.z); if (Math.hypot(gx - x, gy - y) < 40) { view.actors.goat.pose = view.actors.goat.pose === 'dance' ? 'idle' : 'dance'; A.sfx('spark'); return; }
  const [wx, wy] = view.pick(x, y); for (const [k, c] of Object.entries(sim.cells)) { const o = view.rooms[k]; if (!o || c.state !== 'built' || !c.lit || !VERBS[c.room] || Math.abs(wx - o.x) > o.hw || wy < o.y || wy > o.y + o.h - .2) continue; if (play.can(c.room)) { A.sfx('tap'); queue.push(() => act(c.room, k)); } else { const t = play.why(c.room); if (t) tip(t, 4); } return; }
}
addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && next && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); $('#talk').click(); } if (!busy && playing) { if (e.key === 'ArrowUp') view.to.y += 1.6; if (e.key === 'ArrowDown') view.to.y -= 1.6; } });
const play = makePlay({ view, A, say, ask, askName, panel, banner, tip, bubble, cam, wait, esc, gain, redress, get por() { return por; }, get sim() { return sim; }, get speed() { return speed; }, set shown(v) { shownFire = v; }, get follow() { return follow; }, set follow(v) { follow = v; } });
const scene = makeScene({ view, A, say, ask, tip, banner, cam, wait, esc, walk: (a, p, v) => typeof a === 'function' ? walkers.push(a) : walk(a, p, v), gain, bubble, over, thumb, roomName, busy: n => { busy += n; }, get sim() { return sim; } });
window.game = { play, scene, get sim() { return sim; }, view, skip(s) { for (let i = 0; i < s * 20 && !queue.length && !busy; i++) { sim.step(.05); for (const e of sim.out.splice(0)) event(e); } }, get busy() { return busy + queue.length; } };
let slowTip = 0; view.onSlow = () => { if (playing && performance.now() - slowTip > 6000) { slowTip = performance.now(); tip('網路有點慢，房間還在搬過來', 6); } };
boot();
