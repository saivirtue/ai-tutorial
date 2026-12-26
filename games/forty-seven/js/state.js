// 存檔和規則：不碰畫面，模擬測試也用這一份
import { NAMES, START_FACTS, LATER_FACTS, MEM_ORDER, TOKEN } from './data.js';
export const KEY = 'forty-seven-save';
export const ACT1 = ['vik', 'oa', 'bo', 'seth', 'dora', 'hack', 'beth', 'ida', 'spar', 'lina'], ACT2 = ['lorn', 'lu', 'shan', 'nel'], NEED1 = 7, NEED2 = 3;
export const BELOW = [...ACT1, 'dune', ...ACT2, 'ann']; // 第一個冬天下面認得出來的人
export const fresh = () => { const S = { v: 1, ch: 1, room: 'village', awake: {}, order: [], see: {}, obs: {}, facts: {}, items: ['bread', 'drink', 'band'], mem: [...MEM_ORDER], lost: [], fell: 0, talk: {}, asked: {}, gave: {}, told: {}, tries: {}, poi: {}, met: {}, soft: {}, flag: {}, been: ['village'], after: {}, ends: [], stay: null, tk: [], own: [], w2: {}, t0: 0, sec: 0, log: [] }; for (const f of START_FACTS) learn(S, f); return S; };
// 從連結帶過來的存檔，有沒有這個遊戲裡沒有的東西
export const ROOM_IDS = ['village', 'hall', 'bakery', 'tavern', 'library', 'yard', 'gate', 'forge', 'river', 'frost', 'core'];
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export const sane = s => [1, 2, 3, 4].includes(s.ch) && ROOM_IDS.includes(s.room) && s.been.every(r => ROOM_IDS.includes(r)) && [null, 'gren', 'mira'].includes(s.stay) && (s.ch !== 4 || (s.stay && s.x)) && Object.keys(s.facts).every(n => has(NAMES, n) && s.facts[n].every(f => has(NAMES[n].f, f))) && [...Object.keys(s.awake), ...s.order].every(n => has(NAMES, n)) && [...s.mem, ...s.lost].every(k => MEM_ORDER.includes(k)) && [...s.tk, ...s.own].every(k => has(TOKEN, k)) && s.ends.every(e => ['gren', 'mira', 'true'].includes(e));
// 下一個冬天：只留結局和已經認得的人
export function winter2(S, stay) { Object.assign(S, { ch: 4, stay, room: 'village', been: ['village'], talk: {}, tk: [], own: [], w2: {}, after: {}, asked: {}, tries: {}, x: { met: 0, calls: 0 } }); if (!S.ends.includes(stay)) S.ends.push(stay); for (const n of BELOW) S.awake[n] = S.awake[n] || 2; delete S.awake.ella; delete S.awake.toma; S.flag = {}; S.soft = {}; if (S.facts.toma) delete S.facts.toma; if (S.facts.ella) delete S.facts.ella; learn(S, 'ann.wife'); return S; }
export function learn(S, k) { let n = 0; for (const f of [k].flat()) { const [a, b] = f.split('.'); if (!NAMES[a] || !NAMES[a].f[b]) throw new Error('沒有這件事：' + f); const L = (S.facts[a] = S.facts[a] || []); if (!L.includes(b)) { L.push(b); n++; } } return n; }
export const chapterFacts = S => { for (const f of LATER_FACTS[S.ch] || []) learn(S, f); };
export function see(S, pid, t) { const L = (S.see[pid] = S.see[pid] || []); if (t && !L.includes(t)) { L.push(t); return true; } return false; }
// 可以叫的名字：聽過、還沒醒的
export const callable = S => Object.keys(S.facts).filter(n => !S.awake[n]);
export const lights = S => ACT1.filter(p => S.awake[p]).length;
export const lights2 = S => ACT2.filter(p => S.awake[p]).length;
export const awakeN = S => BELOW.filter(p => S.awake[p]).length;
export const frostOpen = S => lights2(S) >= NEED2 && S.items.includes('hammer');
// 叫名字：yes 對了；cold 名字對、可是他還想不起來；no 錯了
export function call(S, pid, nid, needKey) { if (nid !== pid) { (S.tries[pid] = S.tries[pid] || {})[nid] = 1; return 'no'; } return needKey && !S.soft[pid] ? 'cold' : 'yes'; }
export function wake(S, pid) { if (!S.awake[pid]) { S.awake[pid] = 1; S.order.push(pid); } }
// 她要放掉的兩件事：前面的比較輕，後面的比較重
export function offer(S, rnd = Math.random) { const m = S.mem; if (m.length < 2) return [...m]; return [m[0], m[1 + Math.floor(rnd() * Math.min(3, m.length - 1))]]; }
export function forget(S, id) { S.mem = S.mem.filter(k => k !== id); S.lost.push(id); }
// 現在這一段認得出來、可是還不知道是誰的人
export const canName = (S, p) => S.ch === 1 ? ACT1.includes(p) || p === 'dune' : S.ch === 2 ? ACT2.includes(p) || p === 'ann' : S.ch === 4 && (p === 'ella' || p === 'toma');
export const seenUnknown = S => Object.keys(S.met).filter(p => !S.awake[p] && canName(S, p));
export function chapter2(S) { S.ch = 2; S.kit1 = S.items; S.items = ['bread']; S.room = 'forge'; chapterFacts(S); }
export function chapter3(S) { S.ch = 3; S.items = [...new Set([...(S.kit1 || []), ...S.items])]; }
export const ownN = S => S.own.length;
export const isOwn = k => !!TOKEN[k].own;
