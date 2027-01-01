// 存檔和遊玩紀錄放在瀏覽器裡。地方和火都用名字記，之後加新的地方才接得上。
const K = 'return-the-fire-1', KL = K + '-log', KO = K + '-opt'; const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const load = () => { const s = get(K, null); return s && s.v === 1 ? s : null; }; let gone = 0; export const save = s => { if (!gone) set(K, s); }; // gone：換了進度、正要重開，別把舊的蓋回去
export const wipe = () => { try { localStorage.removeItem(K); localStorage.removeItem(KL); } catch { /* 無痕模式 */ } LOG.length = 0; gone = 1; };
export const opt = { sound: 1, hand: 'r', ...get(KO, {}) }; export const saveOpt = () => set(KO, opt);
export const LOG = get(KL, []); let dirty = 0; export const log = (S, k, o) => { LOG.push([Math.round(S.time), k, ...(o === undefined ? [] : [o])]); if (LOG.length > 1500) LOG.splice(0, 300); dirty = 1; }; export const flush = () => { if (dirty && !gone) { set(KL, LOG); dirty = 0; } };
export const code = S => btoa(unescape(encodeURIComponent(JSON.stringify({ g: '還火', s: S, l: LOG })))); export function uncode(t) { try { const o = JSON.parse(decodeURIComponent(escape(atob(t.trim())))); if (o.g !== '還火' || o.s?.v !== 1) return false; save(o.s); set(KL, o.l || []); gone = 1; return true; } catch { return false; } }
