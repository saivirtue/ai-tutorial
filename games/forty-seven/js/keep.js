// 進度放在哪裡：這個瀏覽器，還有（在 Claude 裡打開時）玩家自己的帳號。兩邊都有的時候，用比較新的那一份。
import { KEY, fresh } from './state.js';
const Q = new URLSearchParams(location.search), sid = Math.random().toString(36).slice(2, 10);
let cur = null; // 最新的一份 { at, text }
let base = 0; // 帳號那邊，我已經知道的時間；比這個新的，就是別的地方存的
let doc = null, sure = false, busy = false, dirty = false, timer = 0, tries = 0, other = null, playing = false, tell = null, done = null;
const ends = new Set();
export let local = true, cloud = globalThis.claude && globalThis.claude.use && !Q.get('dev') ? 'wait' : 'none'; // none 沒有帳號可用、wait 還在找、on 接上了、off 接不上
export const ready = new Promise(r => { done = r; });

const parse = t => { try { const s = JSON.parse(t); return s && s.v === 1 && Array.isArray(s.log) && s.flag ? { ...fresh(), ...s } : null; } catch (e) { return null; } };
const take = s => { for (const e of s.ends || []) ends.add(e); };
const toLocal = () => { try { localStorage.setItem(KEY, cur.text); local = true; } catch (e) { local = false; } };
export const read = () => { const s = cur && parse(cur.text); if (s) for (const e of ends) if (!s.ends.includes(e)) s.ends.push(e); return s; };
export function write(S) { for (const e of ends) if (!S.ends.includes(e)) S.ends.push(e); take(S); const at = Math.max(Date.now(), (cur ? cur.at : 0) + 1); cur = { at, text: JSON.stringify({ ...S, at }) }; toLocal(); dirty = true; soon(); }
export const started = v => { playing = v; if (!v && other) answer(!cur || other.at >= cur.at); }; // 在玩的時候，不會偷偷換掉眼前的進度
export const onChange = f => { tell = f; };
export const newer = () => other && parse(other.text);
export function answer(useOther) { const o = other; other = null; if (!o) return; base = o.at; if (useOther) { cur = { at: o.at, text: o.text }; toLocal(); } else { dirty = true; soon(); } }

// ---------- 帳號 ----------
function soon(ms = 700) { if (!doc || timer) return; timer = setTimeout(() => { timer = 0; push(); }, ms); }
export function flush() { clearTimeout(timer); timer = 0; push(); }
async function push() {
  if (!doc || !sure || busy || !dirty || other || !cur) return; busy = true; dirty = false; const { at, text } = cur; let slow;
  try { await Promise.race([doc.set({ v: 1, at, sid, s: text }), new Promise((r, x) => { slow = setTimeout(() => x({ code: 'unavailable' }), 20000); })]); base = Math.max(base, at); tries = 0; cloud = 'on'; }
  catch (e) { dirty = true; if (/invalid|revoked|granted|disabled|removed|transform|quota/.test((e && e.code) || '')) { doc = null; cloud = 'off'; } else tries++; }
  clearTimeout(slow); busy = false; if (dirty) soon(tries ? Math.min(60000, 1500 * 2 ** tries) : 700);
}
function got(snap) {
  if (snap.metadata && snap.metadata.fromCache) return; const d = snap.exists ? snap.data() : null, s = d && typeof d.s === 'string' ? parse(d.s) : null, first = !sure; sure = true; if (cloud === 'wait') cloud = 'on';
  if (s) take(s);
  if (s && d.sid !== sid && d.at > base) { if (playing) other = { at: d.at, text: d.s }; else if (!cur || d.at >= cur.at) { base = d.at; cur = { at: d.at, text: d.s }; toLocal(); dirty = false; } else { base = d.at; dirty = true; } }
  else if (first && cur) dirty = true;
  if (dirty) soon(); done(); if (tell) tell();
}
const off = () => { doc = null; cloud = 'off'; done(); if (tell) tell(); };
async function connect() {
  try { const use = n => globalThis.claude.use(n), [db, user] = await Promise.all([use('db'), use('user')]), id = db && user && await user.id(); if (!id) return off(); doc = db.doc(`data/users/${id}/save`); doc.onSnapshot(got, off); } catch (e) { off(); }
}
try { const t = localStorage.getItem(KEY), s = t && parse(t); if (s) { cur = { at: s.at || 1, text: t }; base = cur.at; take(s); } localStorage.setItem(KEY + '-try', '1'); localStorage.removeItem(KEY + '-try'); } catch (e) { local = false; }
if (cloud === 'none') done(); else connect();
