// 城的保管：這個瀏覽器一份；登入 Claude、而且能存東西的人，雲端也有一份。
// 規則只有一條：分不出誰新誰舊的時候，兩座都留著，不蓋掉任何一座。
import { Sim } from './sim.js';
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
// 只看玩家動手做過的事。放著不動時火會自己變多、人會走來走去，那些不算
export const mark = save => { const s = JSON.parse(save); return hash(JSON.stringify([s.dug, s.you, s.over, s.gate, s.mem, s.picked, s.goals, s.own, s.uses, s.memory, s.bag, s.dishes, s.tools, s.stars, s.letters, s.books, s.cloth, s.friends, s.folk.map(p => [p.id, p.item, p.home]), Object.entries(s.cells).map(([k, c]) => [k, c.state, c.room, c.deco, c.guest, c.cosy, c.fam])])); };
const cid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7), late = (p, s) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(Error('late')), s * 1000))]);
// 別處來的城：字裡不留會變成網頁的符號，也要真的打得開
const clean = v => typeof v === 'string' ? v.replace(/[<>&"'`]/g, '') : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== '__proto__').map(([k, x]) => [clean(k), clean(x)])) : v;
const names = a => Array.isArray(a) ? a.filter(x => typeof x === 'string').map(clean).slice(0, 99) : [];
function check(d) {
  if (!d || typeof d.save !== 'string' || typeof d.id !== 'string' || !/^[\w-]{4,40}$/.test(d.id) || !(d.at > 0)) return null;
  try { const save = JSON.stringify(clean(JSON.parse(d.save))), s = new Sim(save); if (!s.cells['0:0'] || !s.folk.length || !(s.t >= 0) || !(s.fire >= 0)) return null; s.step(.1); mark(save); return { id: d.id, save, at: +d.at, trail: names(d.trail), known: names(d.known), met: names(d.met) }; } catch { return null; }
}

export function makeKeep(store, hooks = {}) {
  const read = (k, d) => { try { return JSON.parse(store.get(k)) ?? d; } catch { return d; } }, put = (k, v) => store.set(k, typeof v === 'string' ? v : JSON.stringify(v)) !== false;
  let shelf = read('shelf', {}), now = read('now', null), col = null, job = Promise.resolve(), pushedAt = 0, last = '';
  const fresh = () => { shelf = read('shelf', shelf); };
  const K = {
    state: 'wait', broken: false,
    get now() { const save = store.get('save'); return save && now ? { ...now, save } : null; },
    // 其他的城，最近玩的在前面
    others() { return Object.entries(shelf).map(([id, c]) => ({ id, ...c })).filter(c => c.id !== now?.id).sort((a, b) => b.at - a.at); },
    write(save) {
      if (save === last) return; last = save; now ||= { id: cid(), trail: [] }; now.at = Date.now();
      K.broken = !(put('save', save) && put('now', now)); if (Date.now() - pushedAt > (now.up === mark(save) ? 120e3 : 25e3)) K.push();
    },
    // 收到架上（一間都沒點亮的不用留）
    shelve() { const c = K.now; fresh(); if (c && JSON.parse(c.save).dug > 0) { shelf[c.id] = c; delete shelf[c.id].id; if (!put('shelf', shelf)) { delete shelf[c.id]; if (!K.broken) return false; } } store.del('save'); store.del('now'); now = null; last = ''; return true; },
    take(id) { fresh(); const c = shelf[id]; if (!c || now?.id === id) return false; if (now && !K.shelve()) return false; const { save, ...m } = c; now = { id, ...m }; if (!(put('save', save) && put('now', now)) && !K.broken) return false; delete shelf[id]; put('shelf', shelf); last = ''; return true; },
    // 另一個分頁玩得比較新
    moved() { const n = read('now', null); if (!n || n.id === now?.id && n.at === now.at) return false; now = n; shelf = read('shelf', {}); last = ''; return true; },
    // 收下別處來的城。回傳 same 一樣／new 新的一座／newer 這裡的換成比較新的／older 這裡的比較新／fork 兩邊都蓋過，各留一座
    merge(d) {
      fresh(); hooks.learn?.(d.known, d.met); const cur = now?.id === d.id, L = cur ? K.now : shelf[d.id], S = c => { shelf[d.id] = c; put('shelf', shelf); }, D = { save: d.save, at: d.at, trail: d.trail, up: d.up };
      if (!L) { S(D); return 'new'; } if (L.at === d.at) return 'same'; const a = mark(L.save), b = mark(d.save);
      if (a === b ? d.at > L.at : d.trail.includes(a) || d.trail.includes('!' + a)) { if (cur) { now = { id: d.id, at: d.at, trail: d.trail, up: d.up }; put('save', d.save); put('now', now); last = ''; } else S(D); return 'newer'; }
      if (a === b || L.trail.includes(b) || L.trail.includes('!' + b)) return 'older';
      if (cur) { now = { id: cid(), at: L.at, trail: [] }; put('now', now); S(D); } else { const { id, ...o } = L; shelf[cid()] = { ...o, trail: [], up: undefined }; S(D); } return 'fork';
    },
    // ── 雲端 ──
    async open() {
      try {
        const C = window.claude; if (!C?.use) { K.state = 'here'; return; } const [db, user] = await Promise.all([C.use('db'), C.use('user')]), id = db && await user?.id?.(); if (!id) { K.state = 'here'; return; }
        col = db.collection('data/users/' + id); const id0 = now?.id, r = await K.pull(), hit = r.find(x => x[1] === id0 && /newer|fork/.test(x[0])) || r.find(x => x[0] === 'new'); if (hit) hooks.found?.(hit[0]); for (const c of K.others()) if (c.up !== mark(c.save)) await K.send({ ...c }); await K.push();
      } catch (e) { K.state = e?.message === 'late' || e?.code === 'unavailable' ? 'off' : 'here'; }
    },
    async pull() {
      const s = await late(col.get(), 12), out = []; if (s.metadata?.fromCache) throw Error('late'); await hooks.idle?.(); for (const x of s.docs) { const d = check({ ...x.data(), id: x.id }); if (d) { d.up = mark(d.save); out.push([K.merge(d), d.id]); } }
      K.state = 'cloud'; return out;
    },
    async send(c) {
      const ref = col.doc(c.id), m = mark(c.save), s = await late(ref.get(), 12); if (s.metadata?.fromCache) throw Error('late');
      if (s.exists) { const d = check({ ...s.data(), id: c.id }); if (d && d.at !== c.at) { await hooks.idle?.(); d.up = mark(d.save); const r = K.merge(d); if (r === 'newer' || r === 'fork') return r; } }
      const trail = [...c.trail.filter(x => x !== m), m].slice(-150); await late(ref.set({ save: c.save, at: c.at, trail, known: hooks.known?.() || [], met: hooks.met?.() || [] }), 12);
      fresh(); const L = now?.id === c.id ? now : shelf[c.id]; if (L) { L.trail = trail; L.up = m; put(L === now ? 'now' : 'shelf', L === now ? now : shelf); }
    },
    // 排隊送，一次一份。別處已經蓋得更遠的話，告訴遊戲換過去
    push() {
      if (!col || K.state === 'here') return job; pushedAt = Date.now();
      return job = job.then(async () => { const c = K.now; if (!c || !(JSON.parse(c.save).dug > 0)) return; const r = await K.send(c); K.state = 'cloud'; if (r) hooks.found?.(r, c.id); }).catch(e => { K.state = 'off'; if (!/late/.test(e?.message) && e?.code && !/unavailable|resource_exhausted/.test(e.code)) { K.state = 'here'; col = null; } });
    },
    // 回到畫面上的時候看一下別處有沒有新的進度
    look() { if (!col) return job; return job = job.then(async () => { const id = now?.id, r = (await K.pull()).find(x => x[1] === id && (x[0] === 'newer' || x[0] === 'fork')); if (r) hooks.found?.(r[0], id); }).catch(() => { K.state = 'off'; }); },
    // ── 代碼 ──
    async code() {
      const c = K.now; if (!c) return ''; const m = mark(c.save); now.trail = [...now.trail.filter(x => x !== '!' + m), '!' + m]; put('now', now);
      const save = JSON.stringify(JSON.parse(c.save), (k, v) => typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(2) : v);
      const raw = new TextEncoder().encode(JSON.stringify({ id: c.id, at: c.at, trail: now.trail.filter(x => x[0] === '!').slice(-10), known: hooks.known?.() || [], met: hooks.met?.() || [], save })), z = await squeeze(raw);
      let s = ''; for (const b of z || raw) s += String.fromCharCode(b); return (z ? 'EF1:' : 'EF0:') + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '') + '.' + hash(s);
    },
    async paste(text) {
      try {
        const m = text.replace(/\s/g, '').match(/EF([01])[:：]([\w-]+)\.(\w+)/); if (!m || m[2].length > 4e5) return null; const s = atob(m[2].replace(/-/g, '+').replace(/_/g, '/')); if (hash(s) !== m[3]) return null;
        const b = Uint8Array.from(s, c => c.charCodeAt(0)), t = new TextDecoder().decode(m[1] === '1' ? await loosen(b) : b); if (t.length > 2e6) return null; const d = check(JSON.parse(t)); return d && { how: K.merge(d), id: d.id };
      } catch { return null; }
    }
  };
  if (store.get('save') && !now) { now = { id: cid(), at: Date.now(), trail: [] }; put('now', now); }
  if (!store.get('save')) now = null;
  return K;
}
const run = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer());
const squeeze = async b => { try { return await run(b, new CompressionStream('deflate')); } catch { return null; } }, loosen = b => run(b, new DecompressionStream('deflate'));
