// 遊玩紀錄：玩家點了什麼、選了什麼、什麼時候。只存在這支手機上；標題畫面可以「複製紀錄」貼給開發的人
const K = 'ember-full2-log', MAX = 5000;
let A = []; try { A = JSON.parse(localStorage.getItem(K) || '[]'); } catch (e) { A = []; }
let tm = 0;
const save = () => { try { localStorage.setItem(K, JSON.stringify(A)); } catch (e) { A.splice(0, A.length >> 1); } };
export function rec(s) { A.push([Date.now(), s]); if (A.length > MAX) A.splice(0, A.length - MAX); clearTimeout(tm); tm = setTimeout(save, 400); }
export const count = () => A.length;
export function clearLog() { A = []; save(); }
const two = n => String(n).padStart(2, '0');
export function dump() { let out = [], last = 0, base = 0;
  for (const [t, s] of A) { if (t - last > 20 * 60 * 1000) { const d = new Date(t); out.push(`— ${d.getMonth() + 1}/${d.getDate()} ${two(d.getHours())}:${two(d.getMinutes())} —`); base = t; }
    const k = Math.round((t - base) / 1000); out.push(`${two(k / 60 | 0)}:${two(k % 60)} ${s}`); last = t; }
  return out.join('\n'); }
addEventListener('visibilitychange', () => { rec(document.hidden ? '離開畫面' : '回到畫面'); if (document.hidden) save(); });
