// 第一章完整版：三個區域（每區一種新敵人）、場與場之間選路、首領「燒了一半的獵人」。戰鬥規則沿用 f7（餘燼）與之前（他們自己判斷）。規則不碰 3D，node 可以直接模擬。
// 熔爐前廳是拿來驗證的：新的地形（會噴火的鐵柵）和新的敵人（鉤手），三個人的「想要」一行都沒改
// 每個人每一刻自己決定要去哪、做什麼（照他的個性）；你喊的話，也是由他們用自己的方式去做：
//   葛倫：護著孩子。看到弓手瞄準孩子，會自己衝過去用身體擋；骷髏衝向孩子，他會去攔
//   菲雅：膽大、手快。被瞄準會自己躲到柱子後面；阿爾受傷，她會跑去幫他綁繃帶；打倒敵人會往前衝
//   阿爾：膽小。敵人靠近、被打、有人倒下，他會怕；怕到極點就縮到葛倫身後，什麼都做不了；葛倫在旁邊他就比較不怕
export const T = 40, CX = 4.5 * T;
export const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 地方：柱子（擋箭、擋鉤子）、鐵柵（會噴火）、兩波敵人
export const LEVELS = {
  // 灰燼迴廊：第一個地方。新敵人燃骨（衝向孩子、貼近就點燃，時間到炸開；連旁邊的骷髏一起炸）
  hall: { n: '灰燼迴廊', hp: { minion: 44 }, cover: [{ x: CX - 1.5 * T, y: 7.5 * T, r: 0.4 * T }, { x: CX + 1.45 * T, y: 6.3 * T, r: 0.4 * T }], vents: [],
    waves: [[['minion', CX - 1.0 * T, 6.0 * T], ['minion', CX + 1.0 * T, 6.1 * T], ['archer', CX + 1.3 * T, 4.4 * T], ['burner', CX - 0.7 * T, 2.6 * T]],
      [['brute', CX, 2.2 * T, CX, 5.2 * T], ['burner', CX + 1.0 * T, 2.0 * T], ['minion', CX - 0.8 * T, 2.0 * T, CX - 1.6 * T, 5.4 * T]]],
    alt: [[['minion', CX + 1.0 * T, 6.0 * T], ['burner', CX - 1.0 * T, 3.0 * T], ['burner', CX + 0.6 * T, 2.4 * T], ['archer', CX - 1.3 * T, 4.4 * T]],
      [['brute', CX, 2.2 * T, CX, 5.2 * T], ['archer', CX + 0.8 * T, 2.0 * T, CX + 1.4 * T, 4.2 * T], ['minion', CX - 0.8 * T, 2.0 * T, CX - 1.6 * T, 5.4 * T]]] },
  lib: { n: '書庫門口', runAdd: [['burner', CX - 0.2 * T, 1.4 * T]], cover: [{ x: CX - 1.55 * T, y: 7.6 * T, r: 0.4 * T }, { x: CX + 1.55 * T, y: 7.4 * T, r: 0.4 * T }], vents: [],
    waves: [[['minion', CX - 1.0 * T, 6.1 * T], ['minion', CX + 1.0 * T, 6.1 * T], ['archer', CX - 1.5 * T, 4.5 * T], ['scribe', CX + 1.5 * T, 4.4 * T]],
      [['brute', CX, 2.2 * T, CX, 5.2 * T], ['minion', CX - 0.8 * T, 2.0 * T, CX - 1.6 * T, 5.4 * T], ['archer', CX + 0.8 * T, 2.0 * T, CX + 1.4 * T, 4.2 * T]]],
    alt: [[['minion', CX - 1.0 * T, 6.1 * T], ['burner', CX + 0.8 * T, 3.0 * T], ['scribe', CX - 1.4 * T, 4.4 * T], ['archer', CX + 1.5 * T, 4.5 * T]],
      [['brute', CX, 2.2 * T, CX, 5.2 * T], ['scribe', CX + 0.8 * T, 2.0 * T, CX + 1.4 * T, 4.2 * T], ['minion', CX - 0.8 * T, 2.0 * T, CX - 1.6 * T, 5.4 * T]]] },
  // hp：這個地方的敵人血量（鐵柵會燙敵人，所以熔爐這邊的骷髏耐打一點）
  forge: { n: '熔爐前廳', hp: { minion: 42, brute: 190 }, runHp: { minion: 48, brute: 205 }, runAdd: [['burner', CX + 0.2 * T, 1.4 * T]], // runHp：一趟的第二場（他們帶著記得的事，站位和心情都比較好，敵人也耐打一點）
    big: { brute: 22 }, cover: // big：熔爐的重兵砸得更重（擋下就沒事）
    [{ x: CX - 1.45 * T, y: 7.3 * T, r: 0.42 * T }],
    // 鐵柵：每 every 秒噴一次；噴之前 warn 秒會發紅
    vents: [{ x: CX + 0.2 * T, y: 6.9 * T, ph: 2.0 }, { x: CX + 1.0 * T, y: 9.0 * T, ph: 5.5 }, { x: CX - 1.5 * T, y: 4.7 * T, ph: 3.6 }, { x: CX - 0.6 * T, y: 8.9 * T, ph: 9.0 }],
    waves: [[['minion', CX - 1.0 * T, 5.9 * T], ['minion', CX + 1.1 * T, 6.0 * T], ['hook', CX + 1.4 * T, 4.3 * T], ['archer', CX - 1.2 * T, 3.9 * T]],
      [['brute', CX, 2.2 * T, CX, 5.2 * T], ['minion', CX - 0.8 * T, 2.0 * T, CX - 1.6 * T, 5.6 * T], ['hook', CX + 0.8 * T, 2.0 * T, CX + 1.5 * T, 4.4 * T]]],
    alt: [[['minion', CX - 1.0 * T, 5.9 * T], ['burner', CX + 1.0 * T, 3.0 * T], ['hook', CX + 1.4 * T, 4.3 * T], ['hook', CX - 1.3 * T, 4.0 * T]],
      [['brute', CX, 2.2 * T, CX, 5.2 * T], ['burner', CX - 0.8 * T, 2.0 * T], ['archer', CX + 0.8 * T, 2.0 * T, CX + 1.5 * T, 4.4 * T]]] },
};
// ---------- 第一章：每一場的敵人怎麼組 ----------
// 每個區域：柱子的擺法幾種、第一波幾種、第二波（沒有重兵／有重兵）幾種、強敵的第一波。每場隨機組，越深敵人越耐打一點
const X = n => CX + n * T, Y = n => n * T;
export const ENC = {
  hall: { hp: { minion: 44 },
    cover: [[{ x: X(-1.5), y: Y(7.5), r: 0.4 * T }, { x: X(1.45), y: Y(6.3), r: 0.4 * T }], [{ x: X(1.4), y: Y(7.6), r: 0.4 * T }, { x: X(-1.5), y: Y(6.0), r: 0.4 * T }], [{ x: X(-0.9), y: Y(6.8), r: 0.4 * T }]],
    w1: [[['minion', X(-1), Y(6)], ['minion', X(1), Y(6.1)], ['archer', X(1.3), Y(4.4)], ['burner', X(-0.7), Y(2.6)]],
      [['minion', X(1), Y(6)], ['burner', X(-1), Y(3)], ['burner', X(0.6), Y(2.4)], ['archer', X(-1.3), Y(4.4)]],
      [['minion', X(-1.1), Y(5.8)], ['minion', X(0), Y(6.2)], ['minion', X(1.1), Y(5.9)], ['burner', X(0.4), Y(2.4)]]],
    w2n: [[['minion', X(-0.8), Y(2), X(-1.4), Y(5.2)], ['archer', X(0.9), Y(2), X(1.4), Y(4.2)], ['burner', X(0.2), Y(1.8)]],
      [['burner', X(-1), Y(2)], ['burner', X(1), Y(2.2)], ['minion', X(0), Y(2), X(0), Y(5.4)]]],
    w2b: [[['brute', X(0), Y(2.2), X(0), Y(5.2)], ['burner', X(1), Y(2)], ['minion', X(-0.8), Y(2), X(-1.6), Y(5.4)]],
      [['brute', X(0), Y(2.2), X(0), Y(5.2)], ['archer', X(0.8), Y(2), X(1.4), Y(4.2)], ['minion', X(-0.8), Y(2), X(-1.6), Y(5.4)]]],
    elite: [[['minion', X(-1), Y(6)], ['minion', X(1), Y(6)], ['archer', X(-1.4), Y(4.3)], ['archer', X(1.4), Y(4.3)], ['burner', X(0), Y(2.4)]]] },
  lib: { hp: {},
    cover: [[{ x: X(-1.55), y: Y(7.6), r: 0.4 * T }, { x: X(1.55), y: Y(7.4), r: 0.4 * T }], [{ x: X(0), y: Y(6.6), r: 0.42 * T }, { x: X(-1.6), y: Y(8.0), r: 0.38 * T }], [{ x: X(1.5), y: Y(6.4), r: 0.4 * T }, { x: X(-1.4), y: Y(7.2), r: 0.4 * T }]],
    w1: [[['minion', X(-1), Y(6.1)], ['minion', X(1), Y(6.1)], ['archer', X(-1.5), Y(4.5)], ['scribe', X(1.5), Y(4.4)]],
      [['minion', X(-1), Y(6.1)], ['burner', X(0.8), Y(3)], ['scribe', X(-1.4), Y(4.4)], ['archer', X(1.5), Y(4.5)]],
      [['minion', X(-0.9), Y(6)], ['minion', X(0.9), Y(6)], ['scribe', X(-1.5), Y(4.2)], ['burner', X(0.5), Y(2.6)]]],
    w2n: [[['minion', X(-0.8), Y(2), X(-1.5), Y(5.4)], ['scribe', X(0.9), Y(2), X(1.4), Y(4.2)], ['archer', X(-0.2), Y(1.8), X(-1.4), Y(4.0)]],
      [['burner', X(1), Y(2)], ['minion', X(-0.8), Y(2), X(-1.5), Y(5.4)], ['scribe', X(0), Y(1.8), X(1.4), Y(4.2)]]],
    w2b: [[['brute', X(0), Y(2.2), X(0), Y(5.2)], ['minion', X(-0.8), Y(2), X(-1.6), Y(5.4)], ['archer', X(0.8), Y(2), X(1.4), Y(4.2)]],
      [['brute', X(0), Y(2.2), X(0), Y(5.2)], ['scribe', X(0.8), Y(2), X(1.4), Y(4.2)], ['minion', X(-0.8), Y(2), X(-1.6), Y(5.4)]],
      [['brute', X(0), Y(2.2), X(0), Y(5.2)], ['burner', X(-0.8), Y(2)], ['scribe', X(0.8), Y(2), X(1.4), Y(4.2)]]],
    elite: [[['minion', X(-1), Y(6)], ['minion', X(1), Y(6)], ['scribe', X(-1.5), Y(4.3)], ['archer', X(1.5), Y(4.4)], ['burner', X(0), Y(2.6)]]] },
  forge: { hp: { minion: 42, brute: 195 }, big: { brute: 22 },
    cover: [[{ x: X(-1.45), y: Y(7.3), r: 0.42 * T }], [{ x: X(1.4), y: Y(7.0), r: 0.42 * T }], [{ x: X(-1.3), y: Y(6.4), r: 0.4 * T }, { x: X(1.5), y: Y(8.0), r: 0.36 * T }]],
    vents: [[{ x: X(0.2), y: Y(6.9), ph: 2.0 }, { x: X(1.0), y: Y(9.0), ph: 5.5 }, { x: X(-1.5), y: Y(4.7), ph: 3.6 }, { x: X(-0.6), y: Y(8.9), ph: 9.0 }],
      [{ x: X(-0.3), y: Y(7.2), ph: 3.0 }, { x: X(-1.0), y: Y(9.1), ph: 6.5 }, { x: X(1.4), y: Y(5.0), ph: 1.6 }, { x: X(0.7), y: Y(8.6), ph: 8.0 }]],
    w1: [[['minion', X(-1), Y(5.9)], ['minion', X(1.1), Y(6)], ['hook', X(1.4), Y(4.3)], ['archer', X(-1.2), Y(3.9)]],
      [['minion', X(-1), Y(5.9)], ['burner', X(1), Y(3)], ['hook', X(1.4), Y(4.3)], ['hook', X(-1.3), Y(4)]],
      [['minion', X(0), Y(6)], ['burner', X(-1), Y(2.8)], ['hook', X(-1.4), Y(4.2)], ['archer', X(1.3), Y(4)]]],
    w2n: [[['hook', X(0.9), Y(2), X(1.5), Y(4.4)], ['minion', X(-0.8), Y(2), X(-1.6), Y(5.6)], ['minion', X(0), Y(1.8), X(0), Y(5.4)]],
      [['burner', X(-0.8), Y(2)], ['archer', X(0.8), Y(2), X(1.5), Y(4.4)], ['hook', X(0), Y(1.8), X(-1.5), Y(4.2)]]],
    w2b: [[['brute', X(0), Y(2.2), X(0), Y(5.2)], ['minion', X(-0.8), Y(2), X(-1.6), Y(5.6)], ['hook', X(0.8), Y(2), X(1.5), Y(4.4)]],
      [['brute', X(0), Y(2.2), X(0), Y(5.2)], ['burner', X(-0.8), Y(2)], ['archer', X(0.8), Y(2), X(1.5), Y(4.4)]]],
    elite: [[['minion', X(-1), Y(5.9)], ['minion', X(1), Y(6)], ['hook', X(-1.4), Y(4.2)], ['hook', X(1.4), Y(4.2)], ['burner', X(0), Y(2.6)]]],
    boss: [[['hunter', X(0), Y(3.8), X(0), Y(4.4)], ['minion', X(-1.1), Y(5.4)], ['minion', X(1.1), Y(5.4)]]] },
};
// 第二章（火裡）、第三章（回聲）的地方：從第一章的組合改出來
{ const H = ENC.hall, L = ENC.lib, F = ENC.forge;
  // 火裡的村子：燒過的人都在這裡打轉。燃骨多
  ENC.ember = { hp: { minion: 46 }, cover: H.cover, w1: [...H.w1, [['burner', X(-1), Y(3)], ['burner', X(1), Y(2.6)], ['minion', X(0), Y(6)], ['hook', X(1.4), Y(4.3)]]], w2n: H.w2n, w2b: H.w2b, elite: [[['burner', X(-1.2), Y(2.6)], ['burner', X(1.2), Y(2.6)], ['minion', X(-0.8), Y(6)], ['minion', X(0.8), Y(6)], ['archer', X(0), Y(4.2)]]] };
  // 名字的河：念咒的、射箭的多
  ENC.river = { hp: { scribe: 46 }, cover: L.cover, w1: L.w1, w2n: L.w2n, w2b: L.w2b, elite: [[['scribe', X(-1.5), Y(4.3)], ['scribe', X(1.5), Y(4.3)], ['minion', X(-1), Y(6)], ['minion', X(1), Y(6)], ['archer', X(0), Y(3.4)]]] };
  // 霜的房間：沒有噴火的鐵柵；鉤手多
  ENC.frost = { hp: { minion: 48 }, cover: F.cover, w1: F.w1, w2n: F.w2n, w2b: F.w2b, elite: F.elite, boss: [[['hunter', X(0), Y(3.6), X(0), Y(4.2)], ['minion', X(-1.2), Y(5.4)], ['minion', X(1.2), Y(5.4)], ['scribe', X(1.5), Y(3.2)]]] };
  // 回聲迴廊：第一章走過的地方，什麼都混在一起
  ENC.echo = { hp: { minion: 50, brute: 240 }, cover: [...H.cover, ...L.cover], w1: [...H.w1, ...L.w1, ...F.w1], w2n: [...H.w2n, ...F.w2n], w2b: [...H.w2b, ...L.w2b, ...F.w2b], elite: [...H.elite, ...L.elite, ...F.elite] };
  // 火的中心：噴火的鐵柵、重兵
  ENC.core = { hp: { minion: 50, brute: 250 }, big: { brute: 22 }, cover: F.cover, vents: F.vents, w1: F.w1, w2n: F.w2n, w2b: [...F.w2b, [['brute', X(-0.6), Y(2.2), X(-0.6), Y(5.2)], ['brute', X(0.8), Y(2.4), X(0.8), Y(5.4)]]], elite: F.elite,
    boss: [[['hunter', X(0), Y(3.6), X(0), Y(4.2)], ['burner', X(-1.4), Y(2.6)], ['burner', X(1.4), Y(2.6)], ['minion', X(0), Y(5.6)]]] }; }
const pk = a => a[Math.random() * a.length | 0];
// kind：fight（一般）／elite（強敵：第一波多兩個遠的，第二波有重兵）／guard（守門：第二波有重兵）／boss；depth：這一趟第幾場（越深越耐打）
export function encounter(region, kind, depth = 0) { const E = ENC[region]; if (OBJ[kind]) return OBJ[kind](E, region, depth);
  const waves = kind === 'boss' ? E.boss : kind === 'elite' ? [pk(E.elite), pk(E.w2b)] : kind === 'guard' ? [pk(E.w1), pk(E.w2b)] : [pk(E.w1), pk(E.w2n)];
  return { region, kind, waves, cover: pk(E.cover), vents: E.vents ? pk(E.vents) : [], hp: E.hp, big: E.big || {}, mul: (1 + 0.035 * depth) * (kind === 'elite' ? +(globalThis.__EL || 0.72) : 1) }; } // 強敵：人多，但每隻薄一點
export const VENT = { r: 0.55 * T, every: 7, warn: 1.3, burn: 1.6, dmg: 3, foe: 0 }; // foe：燙敵人多少（骷髏是骨頭，不怕火）
export const COVER = [], VENTS = [], WAVES = [];
let LV = LEVELS.lib;
const B = { x0: CX - 2.1 * T, x1: CX + 2.1 * T, y0: 2.0 * T, y1: 9.6 * T };
export const HERO = {
  gren: { n: '葛倫', hp: 110, atk: 5, cd: 1.4, sp: 2.3 * T, reach: 0.95 * T, r: 0.36 * T },
  fia: { n: '菲雅', hp: 20, atk: 3, cd: 1.1, sp: 2.9 * T, range: 7 * T, r: 0.3 * T },
  al: { n: '阿爾', hp: 18, atk: 3, cd: 1.9, sp: 2.1 * T, range: 6 * T, r: 0.3 * T },
  // 跟著下去的村民：倒下就回不來
  mona: { n: '莫娜', hp: 60, atk: 4, cd: 1.2, sp: 2.6 * T, reach: 0.9 * T, r: 0.34 * T }, // 酒館的。有人快撐不住，她就擋到那個人前面（跟她哥一樣）
  rock: { n: '洛克', hp: 50, atk: 4, cd: 1.6, sp: 2.1 * T, reach: 0.85 * T, r: 0.36 * T }, // 烤麵包的。看到誰傷了就走過去塞一塊麵包
};
export let TEAM0 = ['gren', 'fia', 'al'];
let E2 = 1; // 第二章：火回得快一點（沒有拍子）
export let VIL = u => u.id === 'mona' || u.id === 'rock', DOWN = 20, VM = 1.35, UP_COST = 4, DM = 1; // DM：骷髏打人多痛 // 村民倒地後 DOWN 秒內打完，就還站得起來
// ---------- 三章：誰下去、倒下付出什麼 ----------
// 第一章：葛倫＋兩個孩子（＋一個村民，倒下就回不來）
// 第二章：火裡。葛倫＋被燒過的人（伊妲、哈克、老歐，用菲雅／莫娜／洛克的位置）。倒下 DOWN 秒沒人喊＝燒掉一段記憶
// 第三章：葛倫＋兩個孩子＋米拉（用洛克的位置）。誰倒下都可以叫米拉拉起來（付她的一段記憶）；葛倫沒被拉起來就輸
export const MODE = { ch: 1 };
// 草圖：一句話。SK.on：沒有按鈕。每個人照你出發前說的那句話、自己決定什麼時候出招；最要緊的時候停下來，讓你從兩句話裡選一句喊下去
// 燈：你拖著走的那一盞。照到的人比較勇敢、會出招；敵人也看得到燈
export const LAMP = { on: false, x: 0, y: 0, tx: 0, ty: 0, r: +(globalThis.__LR || 0.85) * T, sp: 3.6 * T };
export const lit = u => LAMP.on && !!u && Math.hypot(u.x - LAMP.x, u.y - LAMP.y) < LAMP.r + (u.r || 0) * 0.5;
// 你操作莫娜：拇指拖＝走；放開＝她自己打身邊的；點一下＝舉盾
// 看故事：孩子們自己打。你只在名字上出手——倒下的人點他的名字喊回來；阿爾的火要你喊（燒掉一個名字）
const gv = (k, d) => +(globalThis[k] || d);
export const STORY = { on: false, dm: { 1: gv('__S1', 0.75), 2: gv('__S2', 1.4), 3: gv('__S3', 0.9) }, bhp: { 1: gv('__B1', 1), 2: gv('__B2', 0.85), 3: gv('__B3', 0.55) }, hp: +(globalThis.__SHP || 0.8), nameP: +(globalThis.__SNP || 0.6), fCd: 7 };
export const PLAY = { on: false, mx: 0, my: 0, cd: 0, gCd: 3.2, gT: 1.6, atk: 8, atkCd: 0.6, lunge: 1.5 * T, sp: 3.0 * T, liftT: 1.3, hp: 90, dm: +(globalThis.__DM || 2.5), fireCost: 2, fcd: 0, fCd: +(globalThis.__FC || 9), tk: +(globalThis.__TK || 0.55), nameP: +(globalThis.__NP || 0.5), gHeal: +(globalThis.__GH || 0.35), deep: +(globalThis.__DP || 0.05), dcd: 0, dCd: 1.4, dLen: 2.0 * T, dW: 0.75 * T, up: new Set() };
const UP = k => PLAY.on && PLAY.up.has(k);
const syncUp = (G, add) => { if (!PLAY.on) return; PLAY.up = new Set([...(G.emb || []), add].filter(k => k && UPS[k] && k !== 'alFire')); };
export const SK = { on: false, st: { gren: 'a', fia: 'a', al: 'a', rock: 'a' }, dm: 1.9, gap: 12, max: 3, first: 5, down: 12 };
const st = id => SK.on && SK.st[id];
const HERO0 = {}; let SKILL0 = null;
export function setChapter(ch) { MODE.ch = ch; if (!HERO0.gren) for (const k in HERO) HERO0[k] = { ...HERO[k] }; for (const k in HERO0) HERO[k] = { ...HERO0[k] };
  if (!SKILL0) SKILL0 = Object.fromEntries(Object.entries(SKILL).map(([k, v]) => [k, { ...v }])); for (const k in SKILL0) SKILL[k] = { ...SKILL0[k] }; DM = 1; E2 = 1;
  // 第一章：葛倫在下面沒回來。孩子們跟著他敲鐵的聲音往下找；酒館的莫娜帶頭（站在葛倫的位置），烤麵包的洛克背麵包
  if (ch === 1) { TEAM0 = ['gren', 'fia', 'al', 'rock']; VIL = u => true; DOWN = 14; VM = 1.35; UP_COST = 3;
    Object.assign(HERO.gren, { n: '莫娜', hp: 74, atk: 4, cd: 1.15, sp: 2.6 * T, reach: 0.9 * T, r: 0.34 * T });
    DM = +(globalThis.__DM || 2.3); VM = +(globalThis.__VM || 1.5);
    Object.assign(SKILL.guard, { n: '頂住', call: '莫娜，頂住！', d: '莫娜衝到最危險的地方舉盾 2.5 秒：敵人都衝著她，重擊被擋下，重兵露出破綻。' }); }
  BEAT.on = ch !== 2; // 第一章：葛倫在下面敲鐵；第三章：米拉哼冬至的歌；第二章在火裡，上面的聲音傳不下來
  if (ch === 2) { E2 = +(globalThis.__E2 || 1.3); TEAM0 = ['gren', 'fia', 'mona', 'rock']; VIL = u => true; DOWN = 8; VM = 1.12; UP_COST = 0; DM = +(globalThis.__DM2 || 2.2);
    Object.assign(HERO.fia, { n: '伊妲', hp: 22 }); Object.assign(HERO.mona, { n: '哈克', hp: 42 }); Object.assign(HERO.rock, { n: '老歐', hp: 38 });
    SKILL.snipe.call = '伊妲！'; SKILL.shove.call = '哈克！'; SKILL.bread.call = '老歐！'; }
  if (ch === 3) { TEAM0 = ['gren', 'fia', 'al', 'rock']; VIL = u => true; DOWN = 6; VM = 1.15; UP_COST = 0;
    Object.assign(HERO.rock, { n: '米拉', hp: 46, atk: 4, cd: 1.3, sp: 2.4 * T }); DM = +(globalThis.__DM3 || 2.7);
    Object.assign(SKILL.bread, { n: '唱歌', call: '米拉！', d: '米拉唱冬至的歌：身邊的人回 10 點、葛倫回 15 點，阿爾也定下來' }); }
  if (SK.on) { BEAT.on = false; DM = SK.dm; DOWN = SK.down; }
  if (PLAY.on) { Object.assign(HERO.gren, { sp: PLAY.sp, hp: PLAY.hp, atk: PLAY.atk, cd: PLAY.atkCd }); BEAT.on = false; DM = PLAY.dm; DOWN = 12; SKILL.fire.cost = PLAY.fireCost; }
  if (STORY.on) { BEAT.on = false; DM *= STORY.dm[ch]; SKILL.fire.cost = 2; }
  setBoss(ch); if (STORY.on) FOE.hunter.hp = Math.round(FOE.hunter.hp * STORY.bhp[ch]); }
// 首領：每章一個。用同一套動作（站遠處、標出落點、有人貼近就重踏、七成血停一下、半血叫幫手），換人、換數字、換落下來的東西
const BOSS = {
  1: { n: '燒了一半的獵人', hp: 370, rainDmg: 10, every: 4.6, call: 'burner', freeze: 0 },
  2: { n: '戴霜的人', hp: 430, rainDmg: 7, every: 4.2, call: 'minion', freeze: 1.8 }, // 落下來的是霜：被打到的人凍住一下
  3: { n: '沒有臉的鐵匠', hp: 520, rainDmg: 9, every: 3.9, call: 'brute', freeze: 0, slag: 1 }, // 落下來的是鐵水；半血叫出重兵
};
let HUNT0 = null;
function setBoss(ch) { if (!HUNT0) HUNT0 = { ...FOE.hunter }; Object.assign(FOE.hunter, HUNT0, BOSS[ch]); }
export const bossOf = () => BOSS[MODE.ch];
export const SKILL = {
  guard: { who: 'gren', n: '擋下', cost: 3, call: '葛倫，擋！', d: '葛倫跑到最危險的地方站穩 2.5 秒：所有敵人衝著他，重擊被整個擋下，重兵露出破綻。' },
  snipe: { who: 'fia', n: '點射', cost: 2, call: '菲雅！', d: '菲雅找到射得到的位置，一箭 12 點，打斷瞄準和念咒。' },
  fire: { who: 'al', n: '火團', cost: 6, call: '阿爾，燒！', d: '阿爾炸所有敵人 8 點再燒 3 秒，瞄準和念咒都會被炸斷；破綻三倍。他害怕的時候手會抖，要比較久。' },
  shove: { who: 'mona', n: '撞開', cost: 3, call: '莫娜！', d: '莫娜衝向最靠近孩子的那一個，把它撞飛、撞暈；點燃的燃骨被撞遠了才炸；舉斧的重兵被撞開，斧頭就砸空' },
  bread: { who: 'rock', n: '分麵包', cost: 4, call: '洛克！', d: '洛克把麵包撕開分給身邊的人：每人回 10 點、葛倫回 15 點，阿爾也定下來' },
};
// 餘燼：一個以前下去的村民（名字＋一句記憶）。撿起來，三個人之中的一個人的招或個性就會變（只在這一趟有效）
//   call：改掉那個招（同一個招只能有一種改法，撿新的會換掉舊的）；沒有 call＝改個性，可以疊
//   line：路線（打斷／守／燒），撿第二個同路線的會互相配合
export const EMBER = {
  pierce: { who: 'fia', call: 'snipe', n: '穿透', line: 'cut', person: ['伊妲', '我教村裡的孩子射箭。菲雅是最不聽話的那一個。'], d: '點射打穿一整排：路上每一個在瞄準、念咒、點燃的，全部打斷' },
  twin: { who: 'fia', call: 'snipe', n: '連射', line: 'cut', person: ['小雀', '我跑得最快。被選上的時候，大家都說：她一定跑得回來。'], d: '點射時順手多射一箭給另一個敵人（那一箭比較輕，打不斷）' },
  charge: { who: 'gren', call: 'guard', n: '撲過去', line: 'cut', person: ['維克', '我是守門的。站在最前面，是我這輩子最會的事。'], d: '重兵沒舉斧時，擋下變成撲向最危險的敵人：打斷它、撞暈 1.5 秒（舉斧時照樣擋）' },
  counter: { who: 'gren', call: 'guard', n: '反擊', line: 'guard', person: ['哈克', '酒館打架，我從來沒輸過。我只是不想讓別人去。'], d: '擋下多撐 1 秒；擋下時打他的骷髏，每一下都被打回去 5 點', d1: '舉盾多撐 1 秒；舉盾時打她的骷髏，每一下都被打回去 5 點' },
  crack: { who: 'gren', n: '大破綻', line: 'guard', person: ['洛恩', '打鐵的時候要等。等鐵紅了，等它自己告訴你。'], d: '擋下重擊後，破綻多 2 秒；破綻時火團變四倍', d1: '舉盾擋下重擊後，破綻多 2 秒；破綻時阿爾的火變四倍' },
  wall: { who: 'al', call: 'fire', n: '火牆', line: 'guard', person: ['布雷', '冬天最冷的那晚，我把最後一根柴給了隔壁。我不後悔。'], d: '火團變成大家前面的一道火牆（6 秒）：穿過的敵人變慢、燒起來；燃骨碰到就在牆外炸開' },
  small: { who: 'al', call: 'fire', n: '小火團', line: 'burn', person: ['老歐', '我烤的麵包，全村最硬。他們還是每天來買。'], d: '火團只要 3 火、念得快，傷害一半' },
  fear: { who: 'al', n: '越怕越大', line: 'burn', person: ['朵拉', '每年冬至，全村圍著火唱歌。我唱得最難聽，但最大聲。'], d: '阿爾在怕的時候放出火團，傷害兩倍' },
  farrow: { who: 'fia', n: '火箭', line: 'burn', person: ['莉娜', '我出發那天，在門口種了一排紅豆。不知道有沒有人幫我澆水。'], d: '菲雅平常射的箭會讓敵人燒起來' },
  follow: { who: 'al', n: '跟著菲雅', line: 'mind', person: ['珊', '我女兒那年三歲。她以為我只是去河邊洗衣服。'], d: '阿爾改成黏著菲雅；菲雅在旁邊，他也會定下來' },
  middle: { who: 'gren', n: '守在中間', line: 'mind', person: ['蓋文', '我打的第一把刀，送給了葛倫。他說太重了。'], d: '葛倫更貼著孩子、更搶著護；自己打得少一點' },
  arrow: { who: 'fia', n: '爸爸的箭', hidden: 1, line: 'cut', person: ['杜恩', ''], d: '點射更痛' }, // 路上撿到的（不在三選一裡）
  mona: { who: 'gren', n: '不讓別人去', hidden: 1, line: 'guard', person: ['莫娜', '我哥把我的名字劃掉。這次，換我把別人的劃掉。'], d: '葛倫站穩時，貼在他身邊的人也只受一半的傷' },
  rock: { who: 'al', n: '硬麵包', hidden: 1, line: 'burn', person: ['洛克', '硬的麵包才撐得到家。……我沒撐到。'], d: '阿爾放出火團時，大家回 4 點' },
  // 第一章（你手上是莫娜）才會出現的：改莫娜自己的動作，或孩子怎麼接她的動作
  wide: { who: 'gren', n: '大盾', line: 'guard', play: 1, person: ['葛瑞', '我做的木門，風雪再大也吹不開。'], d: '盾護住的範圍大一圈，多撐 0.8 秒' },
  quick: { who: 'gren', n: '腳快', line: 'cut', play: 1, person: ['阿麥', '我是送信的。全村的路，我閉著眼睛都跑得完。'], d: '甩出去衝撞的冷卻短將近一半' },
  cleave: { who: 'gren', n: '橫掃', line: 'guard', play: 1, person: ['巴頓', '我砍了二十年的柴。手一揮，就是一整排。'], d: '莫娜每一下都砍到身邊所有的敵人' },
  fiaFollow: { who: 'fia', n: '跟著射', line: 'cut', play: 1, person: ['艾莉', '我和哥哥打獵，他趕、我射。從來沒失手過。'], d: '莫娜衝撞撞到誰，菲雅馬上補一箭' },
  fireDash: { who: 'al', n: '火沾在盾上', line: 'burn', play: 1, person: ['托比', '我是點燈的。每天晚上，從村頭點到村尾。'], d: '莫娜衝撞撞到的敵人會燒 3 秒' },
  bread: { who: 'rock', n: '先塞一口', line: 'mind', play: 1, person: ['歐嬸', '誰家孩子跌倒，我都先塞一塊餅給他，再問痛不痛。'], d: '莫娜拉人快一倍；被拉起來的人吃一口洛克的麵包，血回很多' },
  forward: { who: 'fia', n: '往前站', line: 'mind', person: ['奈爾', '下來之前，我在井邊坐了一整晚。星星很多。'], d: '菲雅站得比較前面，箭更痛（+1）；也比較常被盯上' },
};
const em = (G, k) => !!(G.emb && G.emb.has(k));
export const callOf = (G, k) => { for (const e of G.emb || []) if (EMBER[e] && EMBER[e].call === k) return e; return null; };
export const downOf = (G, k) => { const u = G.party.find(p => p.id === SKILL[k].who); return u && u.dead && u.downT > 0 ? u : null; };
export const burnOf = (G, id) => { const u = G.party.find(p => p.id === id); return u ? u.burnN || 0 : 0; };
export const burnOut = G => Object.fromEntries(G.party.map(u => [u.id, (u.burnN || 0) + (u.dead && u.downT > 0 && G.done !== 'win' ? 1 : 0)])); // 第二章：這一場結束時每個人燒掉了幾段 // 倒地、還叫得起來的村民
export const costOf = (G, k) => downOf(G, k) ? UP_COST : k === 'fire' && em(G, 'small') ? 3 : SKILL[k].cost;
// 撿一個：同一個招只留一種改法
export function addEmber(G, id) { syncUp(G, id); const c = EMBER[id].call; if (c) for (const e of [...G.emb]) if (EMBER[e].call === c) G.emb.delete(e); G.emb.add(id); }
// 三選一：不重複已經有的；有路線之後，至少一個同路線
export const ALLOW = new Set(); // 回不來的村民：他們的火會出現在下面
export function offer(have) { const H = new Set(have), pool = Object.keys(EMBER).filter(k => !H.has(k) && (PLAY.on ? k !== 'charge' && k !== 'middle' : !EMBER[k].play) && (!EMBER[k].hidden || ALLOW.has(k)) && (MODE.ch !== 1 || EMBER[k].who !== 'mona') && (MODE.ch !== 2 || (EMBER[k].who !== 'al' && !['pierce', 'counter', 'small'].includes(k)))), out = []; // 第二章：阿爾不在；伊妲、哈克、老歐自己就在隊上
  const lost = pool.filter(k => ALLOW.has(k)); if (lost.length && Math.random() < 0.6) out.push(lost[Math.random() * lost.length | 0]);
  const lines = new Set([...H].map(k => EMBER[k].line)), same = pool.filter(k => lines.has(EMBER[k].line));
  if (same.length && !out.length) out.push(same[Math.random() * same.length | 0]);
  while (out.length < 3 && out.length < pool.length) { const k = pool[Math.random() * pool.length | 0]; if (!out.includes(k)) out.push(k); }
  return out.sort(() => Math.random() - 0.5); }
export const FOE = {
  minion: { n: '骷髏', hp: 52, atk: 2, cd: 1.45, sp: 1.5 * T, reach: 0.8 * T, r: 0.32 * T },
  archer: { n: '弓手', hp: 30, atk: 2, cd: 2.4, aim: 1.8, every: 7, big: 10, sp: 1.6 * T, r: 0.32 * T, ranged: true },
  scribe: { n: '抄寫者', hp: 40, atk: 2, cd: 3, chan: 2.2, every: 8, sp: 1.4 * T, r: 0.32 * T, ranged: true },
  hook: { n: '鉤手', hp: 40, atk: 2, cd: 2.6, aim: 1.5, every: 7.5, big: 4, hold: 3.0, tick: 1, sp: 1.5 * T, r: 0.32 * T, ranged: true, lob: true }, // lob：從上面甩過來，人擋不住，只有柱子擋得住
  burner: { n: '燃骨', hp: 30, fuse: 1.15, creep: 0.4, boom: 7, boomFoe: 6, rad: 1.5 * T, wait: 4.5, sp: 2.0 * T, reach: 0.85 * T, r: 0.32 * T }, // 點燃後 fuse 秒炸開：半徑內的人 boom、骷髏 boomFoe
  // 首領：燒了一半的獵人。平常站遠遠的射孩子；火箭雨（落點先標出來，孩子會自己躲；點射打得斷）；有人貼近就重踏（要擋，擋下露出破綻）；七成血停一下；半血叫出燃骨
  hunter: { n: '燒了一半的獵人', hp: 370, atk: 3, cd: 2.1, aim: 1.7, wind: 1.7, every: 4.6, big: 14, rainDmg: 10, rainR: 1.45 * T, shot: 1.5, shotDmg: 12, stompR: 1.45 * T, aoe: 1.7 * T, sp: 1.1 * T, reach: 1.0 * T, r: 0.45 * T },
  brute: { n: '重兵', hp: 225, atk: 4, cd: 2.8, wind: 2.4, every: 9, big: 12, aoe: 1.7 * T, sp: 1.1 * T, reach: 1.05 * T, r: 0.5 * T },
};
// 重擊（要擋，不能打斷）：重兵舉斧、獵人重踏
export const SLAM = f => f.id === 'brute' || (f.id === 'hunter' && f.mv === 'stomp');
// 有敲鐵聲的章節（第一、三章）：火不會自己長。骷髏散掉時留下一點火，火裡有一個名字。
// 用火喊人＝把那個名字燒掉；在拍上喊不用火。沒燒掉的，打完阿爾會記下來
export let namePick = () => null; export const setNamePick = f => { namePick = f; };
export const NAMED = () => BEAT.on || PLAY.on || (STORY.on && MODE.ch !== 2), PER_NAME = 2;
function spend(G, x) { if (x <= 0 || G.free) return; G.energy -= x; if (!NAMED()) return; let need = x - Math.min(G.loose || 0, x); G.loose = Math.max(0, (G.loose || 0) - x);
  while (need > 0 && G.nameQ.length) { const e = G.nameQ.shift(); G.burnt.push(e); G.ev.push(['nameBurn', e]); const take = Math.min(PER_NAME, need); need -= take; G.loose += PER_NAME - take; } }
function dropName(G, u) { if (!NAMED() || u.team !== 'e' || u.npc || u.id === 'hunter') return; if ((PLAY.on || STORY.on) && Math.random() > (STORY.on ? STORY.nameP : PLAY.nameP)) return; /* 不是每一個都還記得自己的名字 */ const n = namePick(G) || '';
  if (G.energy + PER_NAME > E_MAX + 0.01) { G.kept.push(n); G.ev.push(['nameKeep', u, n]); return; } G.energy += PER_NAME; G.nameQ.push(n); G.ev.push(['nameDrop', u, n]); }
export const E_MAX = 10, E_RATE = 1 / 2.2, WEAK = 3.5, WEAK_MUL = 3;
// 第一章：葛倫在下面敲鐵。跟著敲的那一下喊人（拍上）：不用火，而且更有力（點射更痛、火團更大、頂得更久、麵包更多、喊起來的人站得更穩）。一拍只算一次
//   p：一拍幾秒（越往下越快）；slow：倒下越多次，敲得越慢（他累了）；pre／post：拍前、拍後多久算拍上
export const BEAT = { on: false, p: 2.3, slow: 0, pre: 0.25, post: 0.55, pow: 1.5, er: +(globalThis.__ER || 0.5) }; // er：第一章火回得比較慢（拍子才是主要的火）
const BEAT_P = { hall: 2.3, lib: 2.15, forge: 2.0, echo: 2.1, core: 1.9 };
export const onBeat = G => BEAT.on && !G.beatUsed && !(G.skipBeat && G.beatT < BEAT.pre) && (G.sinceBeat < BEAT.post || G.beatT < BEAT.pre);
const pw = (G, o) => o && o.pow ? BEAT.pow : 1;
export const liveP = G => G.party.filter(u => !u.dead), liveE = G => G.foes.filter(u => !u.dead && u.on);
const hero = (G, id) => G.party.find(p => p.id === id && !p.dead);
const say = (G, u, k) => G.ev.push(['say', u, k]);

// carry：上一場帶過來的東西（記得的事、還沒好的傷）。沒有就是第一次見面
// enc：這一場的敵人、柱子、鐵柵（第一章由 encounter() 組出來）；沒有就用 LEVELS（模擬、單場）
export function newGame(lv = 'lib', carry = null, enc = null) {
  LV = LEVELS[lv] || LEVELS.forge; COVER.length = VENTS.length = WAVES.length = 0; COVER.push(...(enc ? enc.cover : LV.cover)); WAVES.push(...(enc ? enc.waves : LV.alt && Math.random() < 0.5 ? LV.alt : LV.waves)); // 敵人組合每次不一定一樣
  for (const v of enc ? enc.vents : LV.vents) VENTS.push({ ...v, t: v.ph, st: 'idle' });
  const G = { lv, t: 0, energy: BEAT.on || PLAY.on || STORY.on ? (carry && carry.rested ? 4 : PLAY.on || STORY.on ? 2 : 0) : carry && carry.rested ? E_MAX : 3, nameQ: [], burnt: [], kept: [], loose: (BEAT.on || PLAY.on || STORY.on) && carry && carry.rested ? 4 : PLAY.on || STORY.on ? 2 : 0, guard: 0, ord: {}, ev: [], party: [], foes: [], shots: [], wave: 0, done: null, stop: 0, fireT: 0, stats: { skills: 0, blocked: 0, broke: 0 },
    mem: { saved: { fia: 0, al: 0 }, scared: 0, fire: 0, fireScared: 0, band: 0 }, carry, enc, emb: new Set(carry && carry.emb || []), wall: null, obj: enc && enc.obj ? { ...enc.obj } : null };
  syncUp(G); G.beatP = (enc && enc.kind === 'boss' ? 1.9 : BEAT_P[lv] || BEAT.p) + BEAT.slow; G.beatT = 1.2; G.sinceBeat = 9; G.beatN = 0; G.beatUsed = false; G.onN = 0; G.offN = 0;
  const team = carry && carry.team || TEAM0, slots = [[CX, 8.5 * T], [CX - 1.0 * T, 9.4 * T], [CX + 1.0 * T, 9.4 * T], [CX + 0.2 * T, 7.7 * T]], P0 = {}; team.forEach((id, i) => { P0[id] = slots[i] || slots[2]; }); G.vm = Math.pow(VM, team.filter(id => id === 'mona' || id === 'rock').length);
  for (const id of team) { const h = HERO[id], tr = carry && carry.tr && carry.tr[id] ? carry.tr[id].map(m => m.k) : [], hp = carry && carry.hp[id] ? carry.hp[id] : h.hp;
    const fear = clamp(40 + (tr.includes('brave') ? MEMFX.braveFear : 0) + (tr.includes('shaken') ? MEMFX.shakenFear : 0), 0, 64);
    G.party.push({ id, team: 'p', x: P0[id][0], y: P0[id][1], gx: P0[id][0], gy: P0[id][1], r: h.r, hp, mhp: h.hp, t: rand(0.2, 0.9), dead: false, fear, scared: false, band: 0, bandCd: 0, bold: 0, said: {}, goal: null, age: 0, think: rand(0, 0.3), arr: true, tr, breadCd: 2, burnN: MODE.ch === 2 && carry && carry.burn && carry.burn[id] || 0 }); const me = G.party[G.party.length - 1]; if (me.burnN >= 3) { me.mhp = Math.ceil(me.mhp * 0.7); me.hp = Math.min(me.hp, me.mhp); } }
  for (const u of [G.party[2], G.party[0], G.party[1]]) { if (!u) continue; const pl = placeOf(G, u); if (pl) { u.x = u.gx = pl[1].x; u.y = u.gy = pl[1].y; } } // 一開場就站在記得的位置
  spawn(G, 0); return G;
}
const has = (u, k) => !!(u && u.tr && u.tr.includes(k));
// 記得的事會讓他們想站在不一樣的地方（一眼看得出來跟上一場不一樣）
// （都在後排附近：熔爐對站位很敏感，站太前面會一直被打。差別主要在左右、前後一點點）
const SPOT = { trust: G => { const g = hero(G, 'gren'); return g && { x: g.x + 0.15 * T, y: g.y + MEMFX.trustY * T }; }, // 貼在葛倫正後方
  brave: () => ({ x: CX + 1.0 * T, y: MEMFX.fwdY * T }), // 離開後排，往前站（右前）
  shaken: () => ({ x: CX + 1.1 * T, y: 9.6 * T }), // 縮在最後面的角落
  carer: G => { const a = hero(G, 'al'); return a && { x: a.x - 0.7 * T, y: a.y }; }, // 守在阿爾旁邊
  bold: () => ({ x: CX - 1.0 * T, y: MEMFX.fwdY * T }) }; // 離開後排，往前站（左前）
const placeOf = (G, u) => { for (const k of u.tr || []) if (SPOT[k]) { const q = SPOT[k](G, u); if (q) return [k, clampP(q)]; } return null; };
// 記得的事有多大的影響（只改權重和心情）
// （模擬調過：阿爾怕不怕對熔爐影響很大，所以好的記憶只給一點點）
export const MEMFX = { trustCalm: 25, trustGain: 0.6, braveFear: -12, braveGain: 0.7, braveCast: 0.7, shakenFear: 25, shakenGain: 1.25, shakenCalm: 16, boldAim: 1.2, place: 0.3, trustY: 0.8, fwdY: 8.3, carerAt: 0.7, carerCd: 6, guardStay: 1.8, guardProtect: 1.2 };
// 一場打完：每個人記得「這一場最深的一件事」（照順序找第一個發生過的）。回傳下一場的 carry
//   阿爾：倒下過 → 嚇壞了；怕的時候還是放出了火團 → 比較敢；葛倫替他擋了兩下以上 → 信任葛倫；傷得重或縮起來三次 → 嚇壞了；……
//   菲雅：阿爾倒下、或她幫阿爾綁過繃帶 → 照顧阿爾；點射打斷三次以上 → 有自信（被瞄準也不太躲，繼續射；也比較容易中招）；阿爾傷得重 → 照顧阿爾
//   葛倫：有孩子倒下 → 不再離開他們（更貼著孩子、更搶著護）
//   傷：孩子的傷好一半；倒下的孩子醒來只剩一半的血。葛倫說他沒事
// 效果全是「想要」的權重或出發時的心情，不寫新的行為
export function remember(G) {
  const M = G.mem, P = id => G.party.find(p => p.id === id), al = P('al'), fi = P('fia'), tr = { gren: [], fia: [], al: [], mona: [], rock: [] };
  const hp = {}; if (PLAY.on && PLAY.gHeal < 1) { const g = P('gren'); if (g) hp.gren = Math.ceil(g.hp + (g.mhp - g.hp) * PLAY.gHeal); } // 莫娜的傷也會帶到下一場（休息才補滿）
  for (const u of G.party) if (u.id !== 'gren') hp[u.id] = u.dead ? Math.ceil(u.mhp * 0.5) : Math.ceil(u.hp + (u.mhp - u.hp) * 0.5);
  const lost = u => MODE.ch === 1 && VIL(u) && u.dead && (u.gone || G.done !== 'win'), team = G.party.filter(u => !lost(u)).map(u => u.id), gone = G.party.filter(lost).map(u => u.id); // 村民倒下就回不來；兩個孩子會醒過來
  if (!al || !fi) { if (fi && (fi.dead)) tr.gren.push({ k: 'guard', who: 'fia' }); if (al && al.dead) tr.gren.push({ k: 'guard', who: 'al' }); return { tr, hp, emb: [...G.emb], team, gone }; }
  const alHurt = al.dead || al.hp <= al.mhp * 0.5;
  tr.al.push(al.dead ? { k: 'shaken', fell: 1 } : M.fireScared ? { k: 'brave', scared: 1 } : M.saved.al >= 2 ? { k: 'trust', n: M.saved.al } : M.scared >= 3 || alHurt ? { k: 'shaken', n: M.scared }
    : M.saved.al >= 1 ? { k: 'trust', n: M.saved.al } : M.fire ? { k: 'brave' } : { k: 'shaken', n: M.scared });
  const f = al.dead ? { k: 'carer', fell: 1 } : M.band ? { k: 'carer', n: M.band } : G.stats.broke >= 3 ? { k: 'bold', n: G.stats.broke } : alHurt ? { k: 'carer' } : null; if (f && !fi.dead) tr.fia.push(f);
  if (fi.dead && !al.dead) tr.fia.push({ k: 'carer', self: 1 });
  if (fi.dead || al.dead) tr.gren.push({ k: 'guard', who: al.dead ? 'al' : 'fia' });
  return { tr, hp, emb: [...G.emb], team, gone };
}
function spawn(G, w) {
  G.wave = w; G.waveT = G.t;
  const E = G.enc, extra = !E && w && G.carry && LV.runAdd ? LV.runAdd : []; // 一趟裡越往下，第二波多來一個
  for (const [k, x, y, hx, hy] of [...WAVES[w], ...extra]) { const f = FOE[k], H = E ? E.hp : G.carry && LV.runHp ? LV.runHp : LV.hp, hp = Math.round((w && (k === 'archer' || k === 'hook') ? 50 : (H && H[k]) || f.hp) * (E && k !== 'hunter' ? E.mul : 1) * (G.vm || 1) * (STORY.on ? STORY.hp : 1)); // 看故事：短一點 // 多帶一個大人，骷髏也多一些
    addFoe(G, k, x, y, hx, hy, w, { hp }); }
  G.ev.push(['wave', w]);
}
function addFoe(G, k, x, y, hx, hy, w, o = {}) { const f = FOE[k], hp = o.hp || f.hp;
  const u = { id: k, team: 'e', slot: G.foes.length, w, x, y, hx: hx ?? x, hy: hy ?? y, gx: x, gy: y, r: f.r, hp, mhp: hp, t: rand(0.6, 1.4) + (w ? 1.6 : 0),
    big: k === 'archer' ? (w ? 99 : 0.9) : k === 'hook' ? (w ? 99 : 2.6) : k === 'hunter' ? 3.5 : (f.every || 0) * 0.6 + rand(0, 1) + (w ? 1.5 : 0), chan: 0, stun: 0, burn: 0, weak: 0, dead: false, on: true, tg: null, rt: 0, wait: o.wait ?? (k === 'burner' ? (w ? 2.5 : FOE.burner.wait) : 0) };
  G.foes.push(u); if (o.late) G.ev.push(['spawn', u]); return u; }
// ---------- 空間 ----------
// 線段 a→b 最先碰到哪個圓（柱子或人），回傳 [t, 物件]
function segHit(ax, ay, bx, by, circles) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1; let best = null;
  for (const c of circles) { const fx = ax - c.x, fy = ay - c.y, b = 2 * (fx * dx + fy * dy), cc = fx * fx + fy * fy - c.r * c.r, disc = b * b - 4 * L2 * cc; if (disc < 0) continue;
    const t = (-b - Math.sqrt(disc)) / (2 * L2); if (t > 0.02 && t < 1 && (!best || t < best[0])) best = [t, c]; }
  return best;
}
export const los = (a, b) => !segHit(a.x, a.y, b.x, b.y, COVER.map(c => ({ x: c.x, y: c.y, r: c.r * 0.85 })));
function nearest(u, list) { let b = null, bd = 1e9; for (const o of list) { const d = dist(u, o); if (d < bd) { bd = d; b = o; } } return b; }
const kids = G => G.party.filter(p => p.id !== 'gren' && !p.dead);
const center = L => L.length ? { x: L.reduce((s, o) => s + o.x, 0) / L.length, y: L.reduce((s, o) => s + o.y, 0) / L.length } : { x: CX, y: 9.5 * T };
// 越靠近鏡頭，畫面越窄：下面幾排不要貼到兩邊
function goTo(u, gx, gy) { u.gy = clamp(gy, B.y0, B.y1); const w = u.gy > 8.4 * T ? 1.1 * T : 2.1 * T; u.gx = clamp(gx, CX - w, CX + w); }
// 找一個射得到 t 的位置（離自己近的）
function losSpot(u, t) { if (los(u, t)) return { x: u.x, y: u.y }; let best = null, bd = 1e9;
  for (const rr of [0.7, 1.3, 2]) for (let a = 0; a < 12; a++) { const p = { x: clamp(u.x + Math.cos(a * Math.PI / 6) * rr * T, B.x0, B.x1), y: clamp(u.y + Math.sin(a * Math.PI / 6) * rr * T, B.y0, B.y1) }; if (!los(p, t)) continue; const d = dist(p, u) + Math.max(0, 8 * T - p.y) * 0.2; if (d < bd) { bd = d; best = p; } }
  return best || { x: u.x, y: u.y }; }
// 柱子後面（以威脅來源為準）
function coverSpot(u, from) { let best = null, bd = 1e9; for (const c of COVER) { const dx = c.x - from.x, dy = c.y - from.y, L = Math.hypot(dx, dy) || 1, p = { x: c.x + dx / L * (c.r + 0.4 * T), y: c.y + dy / L * (c.r + 0.4 * T) }, d = dist(p, u); if (d < bd) { bd = d; best = p; } } return best; }

// ---------- 喊話（你的操作） ----------
export const BREAK = f => f.chan > 0 && !SLAM(f) && !(f.id === 'hunter' && f.mv === 'rain'); // 打得斷的：瞄準、念咒、點燃、獵人的瞄準射擊（火箭雨打不斷）
export function snipeTarget(G) { const F = liveE(G); if (G.snipeT && !G.snipeT.dead) return G.snipeT; if (G.mark && !G.mark.dead && !G.mark.npc) return G.mark; return F.filter(BREAK).sort((a, b) => a.chan - b.chan)[0] || F.filter(f => f.id === 'archer' || f.id === 'scribe').sort((a, b) => a.hp - b.hp)[0] || F.sort((a, b) => a.hp - b.hp)[0]; }
export function canUse(G, k) { const s = SKILL[k], u = hero(G, s.who), d = downOf(G, k); if (d) return !G.done && !d.upN && (MODE.ch !== 2 || d.burnN < 3 || d.id === 'gren') && (MODE.ch !== 3 || (d.id !== 'rock' && !!hero(G, 'rock'))) && (G.energy >= UP_COST || onBeat(G) || STORY.on); if (MODE.ch === 2 && u && u.id !== 'gren' && u.burnN >= 1) return false; return !G.done && u && (G.energy >= costOf(G, k) || onBeat(G)) && !G.ord[k] && !(k === 'fire' && G.fireT > 0) && !(k === 'guard' && G.guard > 0); }
export function use(G, k) {
  if (!canUse(G, k)) { if (BEAT.on && !G.done && !G.skipBeat && SKILL[k] && (hero(G, SKILL[k].who) || downOf(G, k))) { G.skipBeat = true; G.beatUsed = true; G.offN++; G.missN = (G.missN || 0) + 1; G.ev.push(['miss', k]); } return false; } // 第一章：亂喊（沒火、又不在拍上）＝他們亂掉，下一拍聽不到
  const s = SKILL[k], d = downOf(G, k);
  const ob = onBeat(G); if (BEAT.on) { if (ob) { G.beatUsed = true; G.onN++; G.ev.push(['onbeat', k, d || hero(G, s.who)]); } else G.offN++; }
  if (d) { G.calls = (G.calls || 0) + 1; spend(G, ob || STORY.on ? 0 : UP_COST); d.upN = STORY.on ? 0 : 1; /* 看故事：倒下幾次都可以喊（第三章是米拉去拉，每次都忘一件事） */ d.dead = false; d.downT = 0; d.hp = Math.ceil(d.mhp * (ob ? 0.6 : 0.35)); d.stun = 0.8; d.goal = null; if (MODE.ch === 3) { d.hp = Math.ceil(d.mhp * 0.5); G.pulls = (G.pulls || 0) + 1; } G.ev.push(['up', d, MODE.ch === 3 ? 'pull' : 'call']); return true; } // 葛倫喊她的名字：撐起來（一場只能一次）
  const u = hero(G, s.who); spend(G, ob ? 0 : costOf(G, k)); G.stats.skills++; if (u) u.dash = 0.9; G.ord[k] = { t: 0, pow: ob }; G.ev.push(['call', k, u]);
  if (k === 'guard' && em(G, 'charge') && !liveE(G).some(f => SLAM(f) && f.chan > 0)) { const t = chargeTarget(G); if (t) G.ord.guard.charge = t; }
  if (k === 'shove') { const t = shoveTarget(G); if (t) G.ord.shove.t0 = t; }
  if (k === 'bread') G.ord.bread.c = 0;
  if (k === 'fire') { G.firePow = ob; G.fireT = u.scared ? (has(u, 'brave') ? MEMFX.braveCast : em(G, 'small') ? 0.7 : 1.0) : em(G, 'small') ? 0.25 : 0.38; G.fireMax = G.fireT; if (u.scared) say(G, u, 'shake'); G.ev.push(['cast', u, u.scared]); }
  return true;
}
function bracePoint(G, g) { const rn = liveE(G).find(f => f.id === 'hunter' && f.chan > 0 && f.mv === 'rain'); if (rn) return center(kids(G).length ? kids(G) : [g]); /* 火箭雨：跑到孩子中間，用盾罩住 */
  const b = liveE(G).find(f => SLAM(f) && f.chan > 0); if (b) { const c = center(kids(G)), dx = c.x - b.x, dy = c.y - b.y, L = Math.hypot(dx, dy) || 1; return { x: b.x + dx / L * 1.0 * T, y: b.y + dy / L * 1.0 * T }; } return { x: g.x, y: g.y }; }
function snipeHit(G, fi, t, quiet, weak) { const broke = !weak && BREAK(t); G.ev.push(['snipe', fi, t, quiet]); fire(G, fi, t, Math.round((weak ? 5 : em(G, 'arrow') ? 16 : 12) * (G.pw || 1)), 'snipe', 22 * T, true);
  if (broke) { release(G, t); t.chan = 0; t.stun = 1; G.stats.broke++; G.ev.push(['break', t]); if (t.id === 'burner') hurt(G, t, 999, 'fia', 'snipe'); } }
// 穿透：從菲雅射向目標、再往後延伸，路上碰到的敵人
function pierced(G, fi, t) { const dx = t.x - fi.x, dy = t.y - fi.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  return liveE(G).filter(e => { if (e === t) return false; const px = e.x - fi.x, py = e.y - fi.y, along = px * ux + py * uy; return along > 0 && along < 14 * T && Math.abs(px * uy - py * ux) < e.r + 0.3 * T; }); }
// 撲過去：最危險的那一個（在瞄準／念咒／點燃的 → 撲向孩子的骷髏 → 最近的）
function chargeTarget(G) { const F = liveE(G), K = kids(G), g = hero(G, 'gren');
  if (G.mark && !G.mark.dead) return G.mark;
  return F.filter(f => f.chan > 0 && !SLAM(f)).sort((a, b) => a.chan - b.chan)[0] || F.filter(f => MELEE(f) && f.tg && f.tg.id !== 'gren').sort((a, b) => dist(a, a.tg) - dist(b, b.tg))[0] || (g && nearest(g, F)); }
// 撞開：最靠近孩子的近身威脅（點燃的燃骨 → 舉斧／重踏 → 撲向孩子的 → 離莫娜最近的）
function shoveTarget(G) { const F = liveE(G).filter(MELEE), K = kids(G).filter(k => k.id !== 'mona'), m = hero(G, 'mona'), dk = f => K.length ? Math.min(...K.map(k => dist(k, f))) : 99 * T;
  return F.filter(f => f.id === 'burner' && f.chan > 0).sort((a, b) => dk(a) - dk(b))[0] || F.filter(f => SLAM(f) && f.chan > 0)[0] || F.filter(f => f.tg && f.tg.id !== 'gren' && dk(f) < 2.5 * T).sort((a, b) => dk(a) - dk(b))[0] || (m && nearest(m, F)); }
function shoveHit(G, m, t) { const K = kids(G).filter(k => k.id !== 'mona'), c = center(K.length ? K : [m]), dx = t.x - c.x, dy = t.y - c.y, L = Math.hypot(dx, dy) || 1, k = (t.id === 'burner' ? 2.2 : t.id === 'brute' || t.id === 'hunter' ? 1.3 : 1.7) * T;
  t.pull = { x: t.x + dx / L * k, y: t.y + dy / L * k, t: 0.3 }; G.ev.push(['shove', m, t]); hurt(G, t, 6, 'mona', 'shove');
  if (t.dead) return; if (!SLAM(t)) { if (t.id !== 'burner') { if (t.chan > 0) { G.stats.broke++; G.ev.push(['break', t]); } t.chan = 0; } t.stun = Math.max(t.stun, t.id === 'burner' ? 0 : 1.2); } }
function orders(G, dt) {
  const mo = hero(G, 'mona'), rk = hero(G, 'rock');
  if (G.ord.shove) { const o = G.ord.shove; o.t += dt; let t = o.t0; if (!t || t.dead) t = o.t0 = shoveTarget(G);
    if (!mo || !t || o.t > 1.2) delete G.ord.shove; else { goTo(mo, t.x, t.y); if (dist(mo, t) < HERO.mona.reach + t.r + 0.1 * T) { delete G.ord.shove; shoveHit(G, mo, t); } } }
  if (G.ord.bread) { const o = G.ord.bread; o.t += dt; if (!rk) delete G.ord.bread; else { const c = center(liveP(G)); goTo(rk, c.x, c.y); if (dist(rk, c) < 1.2 * T || o.t > 0.25) { delete G.ord.bread; G.ev.push(['bread', rk]);
    const bp = pw(G, o); for (const p of liveP(G)) if (dist(p, rk) < 4.5 * T) { const h = Math.min(p.mhp - p.hp, Math.round((p.id === 'gren' ? 15 : 10) * bp)); p.hp += h; if (h > 0) G.ev.push(['heal', p, h]); if (p.id === 'al') { p.fear = Math.max(0, p.fear - 40); if (p.scared) { p.scared = false; say(G, p, 'calm'); G.ev.push(['calm', p]); } } } } } }
  const g = hero(G, 'gren'), fi = hero(G, 'fia'), al = hero(G, 'al');
  if (G.ord.guard && G.ord.guard.charge) { const o = G.ord.guard, t = o.charge; o.t += dt; // 撲過去：衝向它、撞上去
    if (!g || t.dead || o.t > 1.1) delete G.ord.guard; else { goTo(g, t.x, t.y); if (dist(g, t) < HERO.gren.reach + t.r) { delete G.ord.guard; G.ev.push(['charge', g, t]); if (o.pow) t.stun = 2.2; if (t.chan > 0 && !SLAM(t)) { G.stats.broke++; G.ev.push(['break', t]); if (t.id === 'burner') { hurt(G, t, 999, 'gren', 'charge'); return; } } release(G, t); t.chan = 0; t.stun = 1.5; hurt(G, t, 6, 'gren', 'charge'); } } }
  else if (G.ord.guard) { const o = G.ord.guard; o.t += dt; if (!g) delete G.ord.guard; else { const p = bracePoint(G, g); if (!o.on) { o.on = 1; G.guard = 0.7; } goTo(g, p.x, p.y); if (dist(g, p) < 0.3 * T || o.t > 0.7) { G.guard = (em(G, 'counter') ? 3.5 : 2.5) + (o.pow ? 1.2 : 0); delete G.ord.guard; G.ev.push(['brace', g]); } } }
  if (G.ord.snipe && fi && fi.chk && HABIT.wait) { /* 她正在回頭：看完才去 */ } else if (G.ord.snipe) { const o = G.ord.snipe; o.t += dt; const t = snipeTarget(G); if (!fi || !t) delete G.ord.snipe;
    else { const p = losSpot(fi, t); goTo(fi, p.x, p.y); if (los(fi, t) || o.t > 0.35) { delete G.ord.snipe; G.snipeT = null; G.ev.push(['snipe', fi, t]); G.pw = pw(G, o); snipeHit(G, fi, t); G.pw = 1; if (em(G, 'pierce')) for (const e of pierced(G, fi, t)) snipeHit(G, fi, e, true); if (em(G, 'twin')) { const t2 = liveE(G).filter(e => e !== t && !e.dead).sort((a, b) => ((b.chan > 0 && !SLAM(b)) - (a.chan > 0 && !SLAM(a))) || a.hp - b.hp)[0]; if (t2) snipeHit(G, fi, t2, true, true); } } } }
  if (G.fireT > 0) { if (!al) { G.fireT = 0; delete G.ord.fire; } else if ((G.fireT -= dt) <= 0) { delete G.ord.fire; G.mem.fire++; if (al.dare) { al.dare = 0; al.brave2 = 1; al.fear = 0; al.scared = false; G.ev.push(['dare', al]); } if (al.scared) G.mem.fireScared++; if (em(G, 'wall')) { const P = liveP(G); G.wall = { y: Math.min(...P.map(p => p.y)) - 1.0 * T, t: 6 }; G.ev.push(['wall', al, G.wall]); } else { G.ev.push(['boom', al]); if (em(G, 'rock')) for (const p of liveP(G)) { const h = Math.min(p.mhp - p.hp, 4); p.hp += h; if (h > 0) G.ev.push(['heal', p, h]); } const dmg = Math.round((em(G, 'small') ? 4 : 8) * (al.scared && em(G, 'fear') ? 2 : 1) * (G.firePow ? BEAT.pow : 1)); for (const f of liveE(G)) { if (f.id === 'hunter' && f.chan > 0 && f.mv === 'rain') { f.chan = 0; f.rain = null; f.stun = 1.2; G.stats.broke++; G.ev.push(['break', f]); G.ev.push(['rainBurn', f]); } else if (f.id !== 'burner' && BREAK(f)) { f.chan = 0; f.stun = 0.6; G.stats.broke++; G.ev.push(['break', f]); } hurt(G, f, dmg, 'al', 'fire'); if (!f.dead) f.burn = em(G, 'small') ? 2 : 3; } } G.stop = 0.12; if (al.scared) { al.fear = 20; al.scared = false; say(G, al, 'brave'); } else al.fear = Math.max(0, al.fear - 30); } }
}
// ---------- 傷害與飛行物 ----------
function hurt(G, u, d, src, tag) {
  if (u.dead || d <= 0) return;
  if (u.team === 'p' && DM !== 1 && src && src.team === 'e') d = Math.max(1, Math.round(d * DM * (PLAY.on && G.enc ? 1 + PLAY.deep * Math.round(((G.enc.mul || 1) - 1) / 0.035) : 1)));
  if (u.team === 'p' && u.id === 'gren' && G.guard > 0) d = Math.max(1, Math.round(d * 0.4));
  if (u.team === 'p' && PLAY.on && u.dodge > 0 && (u.id === 'gren' || u.id === G.ctl)) { G.ev.push(['dodged', u, src]); return; } // 衝出去的那一下：什麼都打不到她
  if (u.team === 'p' && u.id === 'gren' && PLAY.on && src && src.team === 'e') d = Math.max(1, Math.round(d * PLAY.tk));
  if (u.team === 'p' && u.id !== 'gren' && G.guard > 0) { const g = hero(G, 'gren'); if (g && dist(g, u) < (UP('wide') ? 2.0 : 1.25) * T) { if (tag === 'rain') { G.ev.push(['umbrella', g, u]); return; } if (em(G, 'mona')) d = Math.max(1, Math.round(d * 0.5)); } } // 盾罩住火箭雨
  if (u.team === 'e' && G.rush > 0 && typeof src === 'string') d = Math.round(d * 1.4); // 「先打完！」
  if (u.team === 'e' && u.weak > 0) d = Math.round(d * (tag === 'fire' || tag === 'burn' ? (em(G, 'crack') ? 4 : WEAK_MUL) : 1.5));
  u.hp -= d; G.ev.push(['hit', u, d, src, tag]); if (u.team === 'p') { G.taken = G.taken || {}; G.taken[u.id] = (G.taken[u.id] || 0) + Math.min(d, u.hp + d); }
  if (u.reel && src === 'gren') { const k = u.reel; release(G, u); u.stun = 0.6; G.mem.saved[k.id]++; pb(G, 'cut', k.id); G.ev.push(['cut', u, k]); } // 葛倫砍到鉤手：鍊子斷了
  if (u.team === 'p' && u.id === 'al') u.fear += d * 5;
  if (u.team === 'p' && u.id === 'al' && u.dare && G.fireT > 0) { G.fireT = 0; delete G.ord.fire; u.dare = 0; u.fizzle = 1; u.fear = 100; G.ev.push(['fizzle', u]); } // 抖著手念的時候被打到：火散了
  if (u.team === 'p' && u.id !== 'gren' && d >= 3) trouble(G, u);
  if (u.hp <= 0) { if (u.reel) release(G, u); u.hp = 0; u.dead = true; u.chan = 0; G.ev.push(['die', u]); dropName(G, u); if (u.team === 'p') u.fellN = (u.fellN || 0) + 1; if (u.team === 'p' && VIL(u)) { u.downT = DOWN; G.ev.push(['down', u]); } if (u.id === 'hunter') for (const e of liveE(G)) { e.hp = 0; e.dead = true; e.chan = 0; G.ev.push(['die', e]); } /* 獵人倒下：他叫出來的也散了 */ if (u.team === 'e') { const f = hero(G, 'fia'); if (f) f.chkQ = HABIT.delay; } if (u.team === 'p') { const a = hero(G, 'al'); if (a) a.fear += 45; } }
}
// 射出去：敵人的箭會被柱子或擋在中間的人接住
function fire(G, a, t, dmg, tag, sp, sure) {
  let tx = t.x, ty = t.y, hitU = t, blocked = null;
  if (!sure) { const bodies = a.team === 'e' ? liveP(G).filter(p => p !== t).map(p => ({ x: p.x, y: p.y, r: p.id === 'gren' ? (G.guard > 0 ? 0.62 : 0.48) * T : p.id === 'mona' ? 0.42 * T : 0.3 * T, u: p })) : [];
    const h = segHit(a.x, a.y, t.x, t.y, [...COVER.map(c => ({ ...c, cover: true })), ...bodies]);
    if (h) { tx = a.x + (t.x - a.x) * h[0]; ty = a.y + (t.y - a.y) * h[0]; if (h[1].cover) { hitU = null; blocked = 'cover'; } else { hitU = h[1].u; blocked = 'body'; } } }
  const L = Math.hypot(tx - a.x, ty - a.y);
  G.shots.push({ a, x0: a.x, y0: a.y, tx, ty, u: hitU, dmg, tag, t: 0, dur: L / sp, blocked, for: t });
  G.ev.push(['shot', a, { x: tx, y: ty }, tag, L / sp, blocked, hitU]);
}
function upShots(G, dt) {
  for (const s of G.shots) { if ((s.t += dt) < s.dur) continue; s.done = true;
    if (s.blocked === 'cover') G.ev.push(['thunk', { x: s.tx, y: s.ty }, s.tag]);
    else if (s.u && !s.u.dead) { let d = s.dmg; if (s.blocked === 'body' && (s.u.id === 'gren' || s.u.id === 'mona')) { d = Math.max(1, Math.round(d * (s.u.id === 'mona' ? 0.7 : 0.5))); G.ev.push(['bodyblock', s.u, s.a, s.for]); if (s.u.id === 'gren' && s.for) pb(G, 'shield', s.for.id); if (s.for && G.mem.saved[s.for.id] !== undefined) G.mem.saved[s.for.id]++; }
    hurt(G, s.u, d, s.a.team === 'p' ? s.a.id : s.a, s.tag); if ((s.tag === 'bolt' || s.tag === 'farrow') && !s.u.dead) s.u.burn = Math.max(s.u.burn, 1.5); } }
  G.shots = G.shots.filter(s => !s.done);
}
// ---------- 一步 ----------
export function step(G, dt) {
  if (G.done) return;
  if (G.stop > 0) { G.stop -= dt; return; }
  G.t += dt; if (STORY.on) storyAuto(G, dt); else if (PLAY.on && !SK.on) kidsAuto(G, dt); if (SK.on) { G.energy = E_MAX; if (G.rush > 0) G.rush -= dt; if (LAMP.on) lampStep(G, dt); else { autoSk(G, dt); crisis(G); judge(G); } } if (!NAMED()) G.energy = Math.min(E_MAX, G.energy + dt * E_RATE * E2);
  // 葛倫叔在下面敲鐵：第一章不用對拍子，但一直聽得到（配樂跟著這一下走）；獵人停下來的那幾秒，鐵也停
  if (G.hush > 0) G.hush -= dt; if (BEAT.on || (PLAY.on || STORY.on && MODE.ch !== 2) && !(G.hush > 0)) { G.sinceBeat += dt; if ((G.beatT -= dt) <= 0) { G.beatT += G.beatP; G.sinceBeat = 0; G.beatN++; G.beatUsed = !!G.skipBeat; G.skipBeat = false; G.ev.push(['beat', G.beatN]); } }
  if (G.guard > 0 && (G.guard -= dt) <= 0) G.ev.push(['guardEnd']);
  orders(G, dt);
  for (const u of G.party) if (u.downT > 0 && LAMP.on && lit(u)) { u.litUp = (u.litUp || 0) + dt; if (u.litUp > LIT.up) { u.litUp = 0; u.dead = false; u.downT = 0; u.hp = Math.ceil(u.mhp * 0.4); u.goal = null; u.stun = 0.5; G.ups = (G.ups || 0) + 1; G.ev.push(['up', u, 'lamp']); } } /* 燈照著倒下的人：時間停住，撐一下就起來 */
    else if (u.downT > 0 && (u.downT -= dt) <= 0) { if (MODE.ch === 2) { u.burnN = Math.min(3, (u.burnN || 0) + 1); G.ev.push(['burnMem', u, u.burnN]); if (u.burnN >= 3 && u.id !== 'gren') { u.downT = 0; G.ev.push(['out', u]); } else { u.dead = false; u.hp = Math.ceil(u.mhp * 0.3); u.goal = null; G.ev.push(['up', u, 'burn']); } } /* 第二章：燒到第三段（忘了自己的名字）就站不起來了 */ else { u.downT = 0; G.ev.push(['out', u]); } } // 倒地的村民：時間到了還沒打完，就再也起不來
  const gD = G.party.find(p => p.id === 'gren'); if (PLAY.on && gD && gD.dead) {
    // 莫娜倒下：換你是孩子（一場一次）。跑過去站在她旁邊，把她拉起來；她的倒數用完、或你也倒下，就輸了
    if (!G.ctl && !G.swapUsed && gD.downT > 0) { const k = ['fia', 'rock', 'al'].map(id => hero(G, id)).find(u => u); if (k) { G.swapUsed = 1; G.ctl = k.id; gD.downT = Math.max(gD.downT, KID_T); gD.liftT = 0; PLAY.mx = PLAY.my = 0; k.scared = false; k.fear = Math.min(k.fear || 0, 20); G.ev.push(['swap', k, gD]); } }
    const kc = G.ctl && hero(G, G.ctl); if (!(kc && gD.downT > 0)) { G.done = 'lose'; return; } } if (MODE.ch <= 2 ? !liveP(G).length : (!liveP(G).length || (gD && gD.dead && !(gD.downT > 0)))) { G.done = 'lose'; return; }
  if (G.obj) { objStep(G, dt); if (G.done) return; }
  else if (!liveE(G).length) { if (G.wave + 1 < WAVES.length) spawn(G, G.wave + 1); else { G.done = 'win'; for (const u of G.party) if (u.downT > 0) { u.downT = 0; u.dead = false; u.hp = 1; G.ev.push(['up', u]); } return; } }
  if (!G.obj && G.wave === 0 && WAVES.length > 1 && liveE(G).length <= 2 && G.t > 12) spawn(G, 1);
  if (PLAY.on && !G.obj && G.wave + 1 < WAVES.length && liveE(G).length <= 1 && G.t - (G.waveT || 0) > 8) spawn(G, G.wave + 1);
  for (const f of liveE(G)) if (f.burn > 0) { const a = Math.ceil(f.burn); f.burn -= dt; if (Math.ceil(f.burn) < a) hurt(G, f, 2, null, 'burn'); }
  upShots(G, dt); vents(G, dt);
  const kc = G.ctl && hero(G, G.ctl); if (kc) playKid(G, kc, dt);
  gren(G, dt); if (!kc || kc.id !== 'fia') fia(G, dt); if (!kc || kc.id !== 'al') al(G, dt); mona(G, dt); if (!kc || kc.id !== 'rock') rock(G, dt); if (SK.on) fetchStep(G, dt);
  for (const f of liveE(G)) foe(G, f, dt);
  wallStep(G, dt);
  move(G, dt);
}
// ---------- 鐵柵：每隔一陣子噴火，站在上面的人（不分敵我）都會燙到 ----------
function vents(G, dt) {
  for (const v of VENTS) { v.t -= dt;
    if (v.st === 'idle' && v.t <= VENT.warn) { v.st = 'warn'; G.ev.push(['ventWarn', v]); }
    else if (v.st === 'warn' && v.t <= 0) { v.st = 'burn'; v.t = -0.001; v.tick = 0; G.ev.push(['ventFire', v]);
      for (const p of liveP(G)) if (dist(p, v) < VENT.r + 1.2 * T && dist(p, v) >= VENT.r + p.r) G.ev.push(['ventDodge', p, v]); }
    if (v.st === 'burn') { if ((v.tick -= dt) <= 0) { v.tick = 0.5; for (const u of [...liveP(G), ...liveE(G)]) if (dist(u, v) < VENT.r + u.r * 0.5) { if (u.team === 'p' || VENT.foe) hurt(G, u, u.team === 'p' ? VENT.dmg : VENT.foe, null, 'vent'); /* 骷髏是骨頭，燙不太傷 */ if (u.team === 'p' && u.id === 'al') u.fear += 10; G.ev.push(['ventHit', u, v]); } }
      if (v.t <= -VENT.burn) { v.st = 'idle'; v.t = VENT.every; G.ev.push(['ventEnd', v]); } } }
}
// ---------- 三個人 ----------
// 不寫「遇到什麼情況做什麼」。每個人只有幾個「想要」，每個想要給附近的每個位置打分數：
//   葛倫：孩子安全（擋在箭和孩子中間、擋住撲向孩子的骷髏）＞ 跟敵人打 ＞ 別離孩子太遠 ＞ 自己別挨打（他很耐打）
//   菲雅：自己別挨打 ＞ 射得到敵人 ＞ 待在後面、別離葛倫太遠；阿爾傷重時，想去幫他
//   阿爾：自己別挨打（越怕越在意）＞ 靠近葛倫（越怕越想）＞ 待在後排
// 「危險」是同一套算法：骷髏多近、重兵的斧頭圈、哪些弓手看得到這個位置（柱子、葛倫的身體都擋得住）
// 他們想一下（反應時間）→ 選分數最高的位置 → 去，而且做一陣子；新位置要好很多才換
const PERS = { gren: { react: 0.25, hold: 0.7 }, fia: { react: 0.2, hold: 0.6 }, al: { react: 0.45, hold: 0.9 }, mona: { react: 0.2, hold: 0.5 }, rock: { react: 0.35, hold: 0.8 } };
const MELEE = e => e.id === 'minion' || e.id === 'brute' || e.id === 'burner' || e.id === 'hunter', RANGED = e => !!FOE[e.id].ranged || (e.id === 'hunter' && e.mv === 'shot' && e.chan > 0);
const clampP = p => { const y = clamp(p.y, B.y0, B.y1), w = (2.1 - near01(-y, -8.6 * T, -7.6 * T)) * T; /* 越靠近鏡頭越窄 */ return { x: clamp(p.x, CX - w, CX + w), y }; };
const near01 = (d, a, b) => d <= a ? 1 : d >= b ? 0 : 1 - (d - a) / (b - a); // a 以內 1，b 以外 0
// 這個位置看不看得到射手：柱子擋、葛倫的身體也擋（葛倫自己除外）
function open(G, e, p, u) { const g = hero(G, 'gren'), C = COVER.map(c => ({ x: c.x, y: c.y, r: c.r * 0.85 }));
  if (g && u.id !== 'gren' && !FOE[e.id].lob) C.push({ x: g.x, y: g.y, r: (G.guard > 0 ? 0.62 : 0.48) * T }); return !segHit(e.x, e.y, p.x, p.y, C); }
// 站在 p 有多危險（給 u）
function danger(G, u, p) { let d = 0;
  for (const e of liveE(G)) { const D = dist(e, p);
    if (e.reel === u) d += 4; // 被鍊子纏住
    if (MELEE(e) && !(e.stun > 0)) d += (e.id === 'brute' || e.id === 'hunter' ? 1.5 : 1) * near01(D, FOE[e.id].reach + u.r, FOE[e.id].reach + u.r + 1.5 * T);
    if (SLAM(e) && e.chan > 0 && D < FOE[e.id].aoe + u.r + 0.3 * T) d += 6;
    if (e.id === 'hunter' && e.chan > 0 && e.rain && !(G.guard > 0 && hero(G, 'gren') && dist(hero(G, 'gren'), p) < 1.1 * T)) for (const q of e.rain) if (dist(q, p) < FOE.hunter.rainR + u.r + 0.2 * T) d += 6; // 火箭雨落下的地方（葛倫的盾底下不怕）
    if (e.id === 'burner' && e.chan > 0 && D < FOE.burner.rad + u.r + 0.3 * T) d += 6;
    if (RANGED(e) && open(G, e, p, u)) d += e.chan > 0 && e.tg === u ? (has(u, 'bold') ? MEMFX.boldAim : 3) : 0.3; } // 有自信：被瞄準沒那麼在意
  // 鐵柵：發紅或正在噴就很危險；平常也不想站在上面
  for (const v of VENTS) if (dist(v, p) < VENT.r + u.r) d += v.st === 'idle' ? 0.3 : 5;
  return d; }
// 每個人的「想要」：回傳 { 名字: 分數 }
const WANT = {
  gren(G, g, p) { const K = kids(G), F = liveE(G), c = center(K.length ? K : [g]), w = {};
    let protect = 0;
    for (const k of K) for (const e of F) {
      if (RANGED(e) && !FOE[e.id].lob && e.chan > 0 && e.tg === k && dist(g, p) / HERO.gren.sp < e.chan + 0.15 && segHit(e.x, e.y, k.x, k.y, [{ x: p.x, y: p.y, r: 0.45 * T }])) protect += 4;
      if ((MELEE(e) || e.reel === k) && e.tg === k) protect += 3 * near01(dist(e, k), 1 * T, 3.5 * T) * near01(dist(p, e), e.r + g.r + 0.2 * T, e.r + g.r + 1 * T); }
    w.protect = protect * (has(g, 'guard') ? MEMFX.guardProtect : 1) * (em(G, 'middle') ? 1.6 : 1);
    const m = nearest(c, F.filter(MELEE)); w.fight = m && dist(m, c) < 4 * T ? 1.2 * near01(dist(p, m), m.r + g.r + 0.2 * T, m.r + g.r + 1 * T) : 0;
    const e = nearest(c, F) || { x: CX, y: c.y - T }, dx = e.x - c.x, dy = e.y - c.y, L = Math.hypot(dx, dy) || 1;
    w.front = -0.3 * dist(p, { x: c.x + dx / L * 1.2 * T, y: c.y + dy / L * 1.2 * T }) / T;
    w.stay = K.length ? -2 * Math.max(0, dist(p, c) - (has(g, 'guard') ? MEMFX.guardStay : em(G, 'middle') ? 1.7 : 2.3) * T) / T : 0;
    w.safe = -0.5 * danger(G, g, p); w.room = room(G, g, p) * 0.3;
    if (st('gren') === 'a') { w.stay *= 0.15; w.protect *= 0.4; const R = F.filter(f => RANGED(f) || (f.chan > 0 && !SLAM(f))), r = nearest(g, R.length ? R : F); w.hunt = r ? 2.2 * near01(dist(p, r), r.r + g.r + 0.2 * T, r.r + g.r + 4 * T) : 0; } // 衝前面：去找後面射箭、念咒的
    else if (st('gren') === 'b') { w.stay *= 2.2; w.protect *= 1.6; w.fight *= 0.6; } // 待在孩子身邊
    return w; },
  fia(G, f, p) { const g = hero(G, 'gren'), a = hero(G, 'al'), t = shootTarget(G, f), w = {};
    w.safe = -1.2 * danger(G, f, p);
    w.shoot = t && los(p, t) && dist(p, t) < HERO.fia.range ? 1.5 : 0;
    w.team = g ? -0.6 * Math.max(0, dist(p, g) - 2.5 * T) / T : 0;
    w.back = -0.8 * Math.max(0, (em(G, 'forward') ? 7.7 : 8.6) * T - p.y) / T;
    if (f.seek) { const o = f.seek.who; w.seek = sees(G, p, o, f) ? HABIT.seekW : -HABIT.seekPull * dist(p, o) / T; w.shoot = 0; } // 去找看不到的人
    const pl = placeOf(G, f); w.place = pl ? -MEMFX.place * dist(p, pl[1]) / T : 0;
    w.help = a && f.bandCd <= 0 && a.hp < a.mhp * (has(f, 'carer') ? MEMFX.carerAt : 0.5) ? 2.5 * near01(dist(p, a), 0.6 * T, 3 * T) : 0; w.room = w.help ? 0 : room(G, f, p);
    if (st('fia') === 'a' && a) w.al = -0.9 * Math.max(0, dist(p, a) - 1.3 * T) / T; else if (st('fia') === 'b') { w.back *= 1.6; w.help *= 0.4; } return w; },
  al(G, a, p) { const g = hero(G, 'gren'), k = a.fear / 100, w = {}, pl = placeOf(G, a); w.place = pl ? -MEMFX.place * dist(p, pl[1]) / T : 0;
    w.safe = -(a.scared ? 4 : 1 + 2 * k) * danger(G, a, p);
    const buddy = em(G, 'follow') && hero(G, 'fia') || g; // 跟著菲雅：黏的人換成她
    w.close = buddy ? -(a.scared ? 2 : 0.3 + 1.5 * k) * Math.max(0, dist(p, buddy) - 0.9 * T) / T : 0;
    if (LAMP.on && a.scared) w.lamp = -1.4 * Math.max(0, Math.hypot(p.x - LAMP.x, p.y - LAMP.y) - 0.6 * T) / T; // 嚇到了：往燈那邊縮
    const hb = a.hideT > 0 && (hero(G, a.hideBy || 'gren') || g); if (hb) w.close = -3 * Math.max(0, dist(p, { x: hb.x, y: hb.y + 0.6 * T }) - 0.5 * T) / T; // 你叫他躲到誰後面
    w.back = a.scared ? 0 : -0.8 * Math.max(0, (st('al') === 'b' ? 8.1 : 9) * T - p.y) / T - 0.2 * Math.abs(p.x - ((g ? g.x : CX) + 0.7 * T)) / T; w.room = room(G, a, p); return w; },
};
// 莫娜：跟敵人打、擋在快撐不住的人前面（她最強的想要）；不太在意自己
WANT.mona = (G, m, p) => { const F = liveE(G), w = {}, weak = liveP(G).filter(u => u !== m && u.id !== 'gren' && (u.hp < u.mhp * 0.5 || F.some(e => e.tg === u && (e.chan > 0 || MELEE(e) && dist(e, u) < 1.6 * T))));
  let cover = 0; for (const k of weak) for (const e of F) if (e.tg === k) { const q = { x: k.x + (e.x - k.x) * 0.45, y: k.y + (e.y - k.y) * 0.45 }; cover += (k.hp < k.mhp * 0.5 ? 3.5 : 2) * near01(dist(p, q), 0.3 * T, 1.6 * T); }
  const mh = m.hp / m.mhp; w.cover = cover * (mh < 0.45 ? 0.25 : 1); const Rg = F.filter(f => !MELEE(f) && f.id !== 'hunter'), e = nearest(m, Rg.length && cover < 0.5 && mh >= 0.45 ? Rg : F); w.fight = e ? (Rg.includes(e) ? 2.4 : 1.4) * near01(dist(p, e), e.r + m.r + 0.2 * T, e.r + m.r + (Rg.includes(e) ? 5 : 1.2) * T) : 0; /* 沒人要擋：衝去後排找射箭的 */
  const g = hero(G, 'gren'); w.team = g ? -0.4 * Math.max(0, dist(p, g) - 2.6 * T) / T : 0; w.safe = -(0.35 + 3 * Math.max(0, 0.5 - mh)) * danger(G, m, p); if (mh < 0.45 && g) w.hide = -1.6 * Math.max(0, dist(p, g) - 0.9 * T) / T; w.room = room(G, m, p) * 0.5; return w; };
// 洛克：自己別挨打、待在大家中間後面一點；有人傷了就想走過去
WANT.rock = (G, r, p) => { const P = liveP(G).filter(u => u !== r), w = {}, gg = hero(G, 'gren'), toM = st('rock') === 'b' && gg, c = toM ? { x: gg.x, y: gg.y + 0.3 * T } : center(P.length ? P : [r]), low = toM ? (gg.hp < gg.mhp * 0.7 ? gg : null) : P.filter(u => u.hp < u.mhp * 0.55).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0];
  w.safe = -1.0 * danger(G, r, p); w.mid = -0.6 * Math.max(0, dist(p, { x: c.x, y: c.y + 0.6 * T }) - 0.8 * T) / T;
  w.help = low && r.breadCd <= 0 ? 2.4 * near01(dist(p, low), 0.6 * T, 3 * T) : 0; const fe = nearest(p, F0(G)); w.fight = !low && fe ? 1.6 * near01(dist(p, fe), fe.r + r.r + 0.2 * T, fe.r + r.r + 3 * T) : 0; w.room = room(G, r, p); return w; };
// 大家都有：別跟同伴擠在同一個地方（看同伴現在要去的地方）
const F0 = G => liveE(G);
const room = (G, u, p) => { let r = 0; for (const o of liveP(G)) if (o !== u) { const q = o.goal || o; r -= 1.5 * near01(dist(p, q), 0.65 * T, 1.0 * T); } return r; };
const total = w => Object.values(w).reduce((s, v) => s + v, 0);
// 要評分的位置：身邊一圈圈、現在要去的地方、柱子後面、葛倫身邊、敵人身邊、箭和孩子中間
function spots(G, u) { const L = [{ x: u.x, y: u.y }], g = hero(G, 'gren');
  if (u.goal) L.push(u.goal); const pl = placeOf(G, u); if (pl) L.push(pl[1]);
  for (const r of [0.6, 1.2, 2]) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + r; L.push({ x: u.x + Math.cos(a) * r * T, y: u.y + Math.sin(a) * r * T }); }
  for (const e of liveE(G)) { for (const c of COVER) { const dx = c.x - e.x, dy = c.y - e.y, D = Math.hypot(dx, dy) || 1; L.push({ x: c.x + dx / D * (c.r + 0.4 * T), y: c.y + dy / D * (c.r + 0.4 * T) }); }
    if (MELEE(e) || e.reel) { const dx = u.x - e.x, dy = u.y - e.y, D = Math.hypot(dx, dy) || 1, k = e.r + u.r + 0.05 * T; L.push({ x: e.x + dx / D * k, y: e.y + dy / D * k }); }
    if (u.id === 'gren' && RANGED(e) && !FOE[e.id].lob && e.tg && e.tg.team === 'p') { const k = e.tg, dx = e.x - k.x, dy = e.y - k.y, D = Math.hypot(dx, dy) || 1; L.push({ x: k.x + dx / D * 0.85 * T, y: k.y + dy / D * 0.85 * T }); }
    if (g && u !== g) { const dx = g.x - e.x, dy = g.y - e.y, D = Math.hypot(dx, dy) || 1; L.push({ x: g.x + dx / D * 0.75 * T, y: g.y + dy / D * 0.75 * T }); } }
  const a = hero(G, 'al'); if (a && u.id === 'fia') L.push({ x: a.x - 0.45 * T, y: a.y });
  if (u.id === 'fia' && u.seek) { const o = u.seek.who; for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; L.push({ x: o.x + Math.cos(an) * 1.1 * T, y: o.y + Math.sin(an) * 1.1 * T }); } }
  return L.map(clampP); }
// 想一下：選分數最高的位置；跟現在要去的地方比，要好很多才換（剛決定的更難換）
function think(G, u, dt) {
  if (G.obj && G.obj.k === 'run' && u.id !== 'gren') { const g = hero(G, 'gren'); if (g) { const o = { fia: [-0.7, 0.8], al: [0.7, 0.8], rock: [0, 1.3] }[u.id] || [0, 1], y = g.y + o[1] * T; goTo(u, g.x + o[0] * T, g.y < G.obj.door ? Math.min(y, G.obj.door - 0.35 * T) : y); u.goal = { x: u.gx, y: u.gy }; return; } }
  if (G.obj && G.obj.k === 'hold' && u.id === 'al') { goTo(u, G.obj.x, G.obj.y); u.goal = { x: u.gx, y: u.gy }; return; }
  const C = PERS[u.id]; u.age += dt;
  if ((u.think -= dt) <= 0 || !u.goal) { u.think = C.react * rand(0.8, 1.25);
    const W = WANT[u.id], cur = u.goal ? W(G, u, u.goal) : null, here = W(G, u, u);
    let best = null, bs = -1e9, bw = null; for (const p of spots(G, u)) { const w = W(G, u, p), sc = total(w) - 0.15 * dist(p, u) / T; if (sc > bs) { bs = sc; best = p; bw = w; } }
    const cs = cur ? total(cur) - 0.15 * dist(u.goal, u) / T : -1e9;
    if (!u.goal || bs > cs + (u.age < C.hold ? 1 : 0.25)) {
      // 為什麼換：哪個「想要」變好最多（只用來決定他說什麼話）
      let why = null, gain = 0.4; for (const k in bw) if (bw[k] - here[k] > gain) { gain = bw[k] - here[k]; why = k; }
      if (dist(best, u.goal || u) > 0.3 * T) u.age = 0;
      u.goal = best; u.why = why; react(G, u, why); }
    // 站的地方很危險（例如鐵柵要噴了），就算離目的地只差一點也要走過去，不算「已經到了」
    if (u.arr && u.id !== 'gren' && dist(u.goal, u) > 0.08 * T && danger(G, u, u) > 2) u.arr = false; } // 葛倫本來就站在危險的地方
  goTo(u, u.goal.x, u.goal.y);
}
// 說話：只是把「他為什麼動」說出來
// 說出來：他為什麼動（只給畫面用：記號、一句話、要去哪；不影響決定）
function react(G, u, why) { const F = liveE(G); let kind = null, tgt = null;
  if (u.id === 'gren' && why === 'protect') { const r = F.find(e => e.reel), a = F.find(e => RANGED(e) && !FOE[e.id].lob && e.chan > 0 && e.tg && e.tg.id !== 'gren'), m = F.find(e => MELEE(e) && e.tg && e.tg.id !== 'gren' && dist(e, e.tg) < 1.6 * T);
    if (r) { kind = 'save'; tgt = r.reel; } else if (a) { kind = 'cover'; tgt = a.tg; } else if (m) { kind = 'intercept'; tgt = m.tg; } }
  if (why === 'safe' && u.id !== 'gren') { const s = F.find(e => (SLAM(e) && e.chan > 0 && dist(e, u) < FOE[e.id].aoe + 0.6 * T) || (e.id === 'hunter' && e.chan > 0 && e.rain && e.rain.some(q => dist(q, u) < FOE.hunter.rainR + 0.5 * T))), a = F.find(e => RANGED(e) && e.chan > 0 && e.tg === u), v = VENTS.find(v => v.st !== 'idle' && dist(v, u) < VENT.r + 1 * T);
    if (s) { kind = 'dodge'; tgt = s; } else if (v) { kind = 'vent'; tgt = v; } else if (a) { kind = 'duck'; tgt = a; } }
  if (u.id === 'fia' && why === 'help') { kind = 'help'; tgt = hero(G, 'al'); }
  if (u.id === 'al' && why === 'close' && u.scared) { kind = 'hide'; tgt = hero(G, 'gren'); }
  let pk = null; if (!kind && why === 'place') { const pl = placeOf(G, u); if (pl && !(G.t - (u.placeT ?? -99) < 8)) { kind = 'place'; pk = pl[0]; u.placeT = G.t; } }
  if (!kind) return;
  const m = pk || u.id === 'gren' && has(u, 'guard') && (kind === 'save' || kind === 'cover' || kind === 'intercept') ? 'guard' : u.id === 'fia' && has(u, 'carer') && kind === 'help' ? 'carer'
    : u.id === 'al' && kind === 'hide' ? (has(u, 'trust') ? 'trust' : has(u, 'shaken') ? 'shaken' : null) : null;
  if (u.lastK === kind && u.lastTg === tgt && G.t - (u.lastKT || 0) < 2.5) return; // 同一件事不重複喊
  u.lastK = kind; u.lastTg = tgt; u.lastKT = G.t; G.ev.push(['intent', u, kind, tgt, m]); }
function gren(G, dt) {
  if (PLAY.on) { if (G.ctl) { PLAY.cd = Math.max(0, PLAY.cd - dt); PLAY.dcd = Math.max(0, PLAY.dcd - dt); PLAY.fcd = Math.max(0, PLAY.fcd - dt); return; } playGren(G, dt); return; }
  const g = hero(G, 'gren'); if (!g) return; const F = liveE(G);
  if (G.ord.guard || G.guard > 0) { g.goal = null; if (G.guard > 0) goTo(g, g.x, g.y); } else think(G, g, dt);
  // 盯上一隻就打到它倒下或離開
  const inR = m => m && !m.dead && m.on && dist(g, m) < HERO.gren.reach + m.r + 0.15 * T;
  if (!inR(g.foe)) { const m = nearest(g, F); g.foe = m && dist(g, m) < HERO.gren.reach + m.r ? m : null; }
  // 鍊子纏著人：伸手可及就先砍鍊子，不等下一刀
  const rl = F.find(e => e.reel && dist(g, e) < HERO.gren.reach + e.r); if (rl && g.foe !== rl) { g.foe = rl; g.t = Math.min(g.t, 0.2); }
  if ((g.t -= dt) <= 0) { const m = g.foe; if (m) { g.t = HERO.gren.cd; G.ev.push(['atk', g, m]); hurt(G, m, HERO.gren.atk, 'gren'); } else g.t = 0.1; }
}
function fia(G, dt) {
  const f = hero(G, 'fia'); if (!f) return; const al2 = hero(G, 'al');
  f.bandCd -= dt;
  if (f.chkQ > 0 && (f.chkQ -= dt) <= 0) startChk(G, f);
  if (f.chk) { chkStep(G, f, dt); f.t = Math.max(0, f.t - dt); return; } // 回頭的時候手還在上箭
  if (f.seek) seekStep(G, f, dt);
  if (G.ord.snipe) { f.goal = null; return; } // 照你喊的做
  if (f.band > 0) { f.band -= dt; goTo(f, f.x, f.y); if (al2 && Math.random() < dt * 3.5) { al2.hp = Math.min(al2.mhp, al2.hp + 1); G.ev.push(['heal', al2, 1]); } if (f.band <= 0 || !al2 || danger(G, f, f) > 1) { f.band = 0; f.bandCd = has(f, 'carer') ? MEMFX.carerCd : 9; f.goal = null; } return; }
  think(G, f, dt);
  // 有自信：被瞄準了，想一想還是站著射（說出來，讓你看得到她做了這個決定）
  if (has(f, 'bold')) { const a = liveE(G).find(e => RANGED(e) && e.chan > 0 && e.tg === f && !e.reel); if (a && a.chanMax - a.chan > 0.5 && dist(f.goal, f) < 0.3 * T && !(f.standT > G.t - 4)) { f.standT = G.t; G.ev.push(['intent', f, 'stand', a, 'bold']); } }
  // 走到阿爾身邊、這裡也不危險，就幫他綁
  if (al2 && f.bandCd <= 0 && al2.hp < al2.mhp * (has(f, 'carer') ? MEMFX.carerAt : 0.5) && dist(f, al2) < 0.75 * T && danger(G, f, f) < 0.5) { f.band = 2.2; G.mem.band++; say(G, f, 'bandage'); G.ev.push(['bandage', f, al2]); }
  if ((f.t -= dt) <= 0) { const t = shootTarget(G, f); if (t && los(f, t) && dist(f, t) < HERO.fia.range && Math.hypot(f.gx - f.x, f.gy - f.y) < 0.6 * T) { f.t = HERO.fia.cd; G.ev.push(['atk', f, t]); fire(G, f, t, HERO.fia.atk + (em(G, 'forward') ? 1 : 0), em(G, 'farrow') ? 'farrow' : 'arrow', 16 * T, true); } else f.t = 0.15; }
}
const shootTarget = (G, f) => { const F = liveE(G);
  if (f.st && !f.st.dead && f.st.on && f.stT > G.t) return f.st; // 選了就盯一陣子
  if (st('fia') === 'a') { const al = hero(G, 'al'), t = al && F.filter(e => e.tg === al && los(f, e)).sort((x, y) => dist(x, al) - dist(y, al))[0]; if (t) { f.st = t; f.stT = G.t + 1.5; return t; } }
  const t = F.filter(RANGED).sort((a, b) => (los(f, b) - los(f, a)) || a.hp - b.hp)[0] || F.sort((a, b) => a.hp - b.hp)[0];
  f.st = t; f.stT = G.t + 1.5; return t; };
// ---------- 菲雅的習慣：確認大家還在 ----------
// 每倒下一個敵人，她就停下來、回頭找人（先找阿爾，再找葛倫）。看到了才繼續；看不到（被柱子、敵人、別人擋住，或太遠）就走過去，走到看得到為止
// 代價：回頭的時候不射；這時候喊她點射，她會先看完才去；走去找人時會離開掩護
// 好處：被她看到、或被她找到，阿爾會定下來一點（他會回她）
export const HABIT = { delay: 0.25, look: 0.9, far: 5.5 * T, seekW: 2.4, seekPull: 0.5, seekT: 3, calmSeen: 10, calmFound: 15, abort: 3, wait: 1, recent: 6 };
// 從 p 看不看得到 o：柱子、敵人、其他人的身體都會擋住
function sees(G, p, o, self) { if (dist(p, o) > HABIT.far) return false;
  const C = COVER.map(c => ({ x: c.x, y: c.y, r: c.r * 0.85 }));
  for (const e of liveE(G)) C.push({ x: e.x, y: e.y, r: e.r * 0.9 });
  for (const q of liveP(G)) if (q !== o && q !== self) C.push({ x: q.x, y: q.y, r: q.r * 0.9 });
  return !segHit(p.x, p.y, o.x, o.y, C); }
const trouble = (G, u) => { G.trouble = { t: G.t, who: u }; };
function startChk(G, f) {
  if (f.band > 0 || f.held || f.pull || G.ord.snipe || f.seek || !liveE(G).length && G.wave + 1 >= WAVES.length) return; // 最後一隻倒下：贏了，不用回頭
  const a = hero(G, 'al'), g = hero(G, 'gren'), W = [a, g].filter(Boolean), lost = W.find(o => !sees(G, f, o, f)) || null;
  // 看場合：剛剛有人出事（受傷、被鉤走、嚇到）、或看不到人，她才回頭；大家都好就不回頭
  const tr = G.trouble && G.t - G.trouble.t < HABIT.recent ? G.trouble : null; if (!lost && !tr) return;
  const deadAl = G.party.find(p => p.id === 'al' && p.dead);
  f.chk = { t: HABIT.look, lost, at: lost || a || deadAl || g }; G.mem.chk = (G.mem.chk || 0) + 1;
  if (!lost && a) a.fear = Math.max(0, a.fear - HABIT.calmSeen);
  G.ev.push(['chk', f, f.chk.at, lost, !!deadAl, tr && tr.who]); }
function chkStep(G, f, dt) { f.goal = null; goTo(f, f.x, f.y);
  if (danger(G, f, f) > HABIT.abort) { f.chk = null; return; } // 真的危險就先躲
  if ((f.chk.t -= dt) > 0) return; const lost = f.chk.lost; f.chk = null;
  if (lost && !lost.dead) { f.seek = { who: lost, t: HABIT.seekT }; f.think = 0; } }
function seekStep(G, f, dt) { const o = f.seek.who;
  if (o.dead || (f.seek.t -= dt) <= 0) { f.seek = null; return; }
  if (sees(G, f, o, f)) { f.seek = null; f.think = 0; if (o.id === 'al') o.fear = Math.max(0, o.fear - HABIT.calmFound); G.ev.push(['found', f, o]); } }
function al(G, dt) {
  const a = hero(G, 'al'); if (!a) return; const F = liveE(G), g = hero(G, 'gren');
  // 怕：敵人靠近、被打、有人倒下都會加；葛倫在旁邊就慢慢定下來
  const close = F.filter(e => dist(e, a) < 2.2 * T).length; const bud = em(G, 'follow') && hero(G, 'fia') || g, nearG = bud && dist(bud, a) < 1.9 * T; // 信任葛倫：葛倫在旁邊，敵人靠近也沒那麼怕
  if (a.hideT > 0) a.hideT -= dt;
  if (LAMP.on) a.fear += (lit(a) ? -LIT.calm : LIT.dark) * dt;
  a.fear += (close * 28 * (st('al') === 'a' ? 0.75 : st('al') === 'b' ? 1.25 : 1) * (a.brave2 ? 0.5 : 1) * (has(a, 'shaken') ? MEMFX.shakenGain : has(a, 'trust') && nearG ? MEMFX.trustGain : has(a, 'brave') ? MEMFX.braveGain : 1) - (nearG ? (has(a, 'trust') ? MEMFX.trustCalm : has(a, 'shaken') ? MEMFX.shakenCalm : 22) : 6)) * dt; a.fear = clamp(a.fear, 0, 100);
  if (!a.scared && a.fear > 66) { a.scared = true; G.mem.scared++; a.think = Math.min(a.think, 0.15); say(G, a, 'scared'); G.ev.push(['scared', a]); trouble(G, a); } else if (a.scared && a.fear < 35 && G.fireT <= 0) { a.scared = false; say(G, a, 'calm'); G.ev.push(['calm', a]); }
  if (G.fireT > 0) { a.goal = null; goTo(a, a.x, a.y); return; }
  think(G, a, dt);
  if ((a.t -= dt) <= 0) { const t = F[Math.random() * F.length | 0]; if (!a.scared && t && dist(a, t) < HERO.al.range) { a.t = HERO.al.cd * (st('al') === 'b' ? 0.6 : 1); G.ev.push(['atk', a, t]); fire(G, a, t, HERO.al.atk, 'bolt', 9 * T, true); } else a.t = 0.2; }
}
function mona(G, dt) { const m = hero(G, 'mona'); if (!m) return; const F = liveE(G);
  if (G.ord.shove) { m.goal = null; return; }
  think(G, m, dt);
  if (m.why === 'cover' && !(m.coverT > G.t - 4)) { m.coverT = G.t; const k = liveP(G).filter(u => u !== m && u.id !== 'gren').sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0]; if (k) G.ev.push(['intent', m, 'cover', k]); }
  if (m.why === 'fight' && !(m.rushT > G.t - 6)) { const e = nearest(m, F.filter(f => !MELEE(f) && f.id !== 'hunter')); if (e && dist(m, e) > 1.5 * T) { m.rushT = G.t; G.ev.push(['intent', m, 'rush', e]); } }
  if ((m.t -= dt) <= 0) { const e = nearest(m, F); if (e && dist(m, e) < HERO.mona.reach + e.r) { m.t = HERO.mona.cd; G.ev.push(['atk', m, e]); hurt(G, e, HERO.mona.atk, 'mona'); if (!e.dead && e.chan > 0 && !MELEE(e) && BREAK(e)) { e.chan = 0; e.stun = 0.6; G.ev.push(['break', e]); G.ev.push(['knock', m, e]); } } else m.t = 0.12; } }
function rock(G, dt) { const r = hero(G, 'rock'); if (!r) return; const F = liveE(G); r.breadCd -= dt;
  if (G.ord.bread) { r.goal = null; return; }
  if (r.give > 0) { r.give -= dt; goTo(r, r.x, r.y); if (r.give <= 0) { const u = r.giveTo; if (u && !u.dead) { const h = Math.min(u.mhp - u.hp, 7); u.hp += h; if (h > 0) G.ev.push(['heal', u, h]); G.ev.push(['gave', r, u]); G.gave = G.gave || {}; G.gave[u.id] = (G.gave[u.id] || 0) + 1; if (u.id === 'al') u.fear = Math.max(0, u.fear - 20); } r.breadCd = 7; } return; }
  think(G, r, dt);
  const low = liveP(G).filter(u => u !== r && (st('rock') === 'b' ? u.id === 'gren' && u.hp < u.mhp * 0.7 : u.hp < u.mhp * 0.55) && dist(u, r) < 0.9 * T)[0];
  if (low && r.breadCd <= 0 && danger(G, r, r) < 1) { r.give = 1.1; r.giveTo = low; G.ev.push(['intent', r, 'give', low]); return; }
  if ((r.t -= dt) <= 0) { const e = nearest(r, F); if (e && dist(r, e) < HERO.rock.reach + e.r) { r.t = HERO.rock.cd; G.ev.push(['atk', r, e]); hurt(G, e, HERO.rock.atk, 'rock'); } else r.t = 0.15; } }
// ---------- 敵人 ----------
function foe(G, f, dt) {
  const D = FOE[f.id], g = hero(G, 'gren'), P = liveP(G), K = kids(G);
  if (f.weak > 0) f.weak -= dt;
  if (f.stun > 0) { f.stun -= dt; goTo(f, f.x, f.y); return; }
  if (f.id === 'hunter') { hunter(G, f, dt); return; }
  // 選目標：擋下時全部衝著葛倫；骷髏找最近的，重兵找葛倫，遠程找血少的孩子
  if ((f.rt -= dt) <= 0 || !f.tg || f.tg.dead) { f.rt = 0.8;
    f.tg = G.guard > 0 && g ? g : f.id === 'minion' ? (LAMP.on && P.find(p => lit(p) && dist(p, f) < LIT.pull) || stickNear(f, P)) : f.id === 'brute' ? g || nearest(f, P) : (f.chan > 0 && f.tg && !f.tg.dead ? f.tg : K.slice().sort((a, b) => a.hp - b.hp)[0] || g); }
  const t = f.tg; if (!t) return;
  if (f.reel) { const u = f.reel; goTo(f, f.x, f.y); if (u.dead) { release(G, f); return; } u.daze = Math.max(u.daze || 0, 0.1);
    if ((f.tick -= dt) <= 0) { f.tick = 0.6; hurt(G, u, D.tick, f, 'reel'); }
    if ((f.chan -= dt) <= 0) { if (!u.dead) hurt(G, u, D.big, f, 'hook'); release(G, f); } return; }
  if (f.id === 'burner') { burner(G, f, t, dt); return; }
  if (f.chan > 0) { goTo(f, f.x, f.y); if ((f.chan -= dt) <= 0) bigMove(G, f); return; }
  if (D.every && (f.big -= dt) <= 0) { f.big = D.every; f.chan = D.aim || D.chan || D.wind; f.chanMax = f.chan;
    if (f.id !== 'brute') { const KL = LAMP.on && K.filter(lit).length && Math.random() < LIT.aim ? K.filter(lit) : K; f.tg = (f.id === 'hook' ? KL.slice().sort((a, b) => b.y - a.y)[0] : KL.slice().sort((a, b) => a.hp - b.hp)[0]) || g; if (f.id === 'scribe') { f.corpse = G.foes.find(c => c.dead && c.on && !c.raised && (c.id === 'minion' || c.id === 'archer')); f.curse = !f.corpse; } }
    G.ev.push(['tele', f]); if (f.tg && f.tg.id === 'al') f.tg.fear += 30; if (f.id === 'brute') { const a2 = hero(G, 'al'); if (a2 && dist(a2, f) < 3.5 * T) a2.fear += 20; }
    if (f.id === 'brute') { const a = liveE(G).find(e => RANGED(e) && !(e.chan > 0) && !(e.stun > 0)); if (a) { a.big = a.id === 'scribe' ? 0.15 : a.id === 'hook' ? 0.75 : 0.55; G.ev.push(['both', f, a]); } }
    return; }
  if (f.id === 'minion' || f.id === 'brute') { if (dist(f, t) > D.reach + t.r) goTo(f, t.x, t.y); else goTo(f, f.x, f.y);
    if ((f.t -= dt) <= 0) { if (dist(f, t) < D.reach + t.r + 4) { f.t = D.cd; G.ev.push(['atk', f, t]); hurt(G, t, D.atk, f); if (t.id === 'gren' && G.guard > 0 && em(G, 'counter')) { hurt(G, f, 5, 'gren', 'counter'); G.ev.push(['counter', t, f]); } } else f.t = 0.1; } }
  else { goTo(f, f.hx, f.hy); if ((f.t -= dt) <= 0) { const tt = P.filter(p => los(f, p)).sort((a, b) => (a.id === 'gren') - (b.id === 'gren') || a.hp - b.hp)[0] || t; f.t = D.cd; G.ev.push(['atk', f, tt]); fire(G, f, tt, D.atk, f.id === 'scribe' ? 'curse0' : f.id === 'hook' ? 'chain' : 'arrow', 11 * T); } }
}
// 獵人：站在門前遠遠地射；有人靠近就重踏；每隔一陣子火箭雨（落點是孩子現在站的地方）
function hunter(G, f, dt) { const D = FOE.hunter, g = hero(G, 'gren'), K = kids(G), P = liveP(G);
  if (f.pause > 0) { f.pause -= dt; goTo(f, f.x, f.y); return; }
  if (!f.paused && f.hp < f.mhp * 0.7) { f.paused = 1; f.pause = 3.4; f.chan = 0; f.rain = null; G.hush = 4.2; G.ev.push(['hunterPause', f, hero(G, 'fia')]); return; } // 看到菲雅的繃帶，停了一下
  if (!f.called && f.hp < f.mhp * 0.5) { f.called = 1; G.ev.push(['hunterCall', f]); if (D.call === 'brute') addFoe(G, 'brute', CX + 1.2 * T, 2.2 * T, CX + 1.0 * T, 5.0 * T, 0, { late: 1 }); else for (const x of [CX - 1.5 * T, CX + 1.5 * T]) addFoe(G, D.call || 'burner', x, 2.3 * T, D.call === 'minion' ? x * 0.6 + CX * 0.4 : null, D.call === 'minion' ? 5.2 * T : null, 0, { wait: 0.8, late: 1 }); }
  if (f.chan > 0) { goTo(f, f.x, f.y); if ((f.chan -= dt) <= 0) bigMove(G, f); return; }
  const near = P.filter(p => dist(p, f) < D.stompR + p.r);
  if ((f.big -= dt) <= 0) { f.big = D.every * rand(0.9, 1.15);
    f.n = (f.n || 0) + 1;
    if (near.length) { f.mv = 'stomp'; f.chan = D.wind; } else if (f.n % 2) { f.mv = 'rain'; f.chan = D.aim; f.rain = P.map(p => ({ x: p.x, y: p.y })); /* 每個人站的地方都會落（葛倫也是） */ } else { f.mv = 'shot'; f.chan = D.shot; f.tg = K.slice().sort((a, b) => a.hp - b.hp)[0] || g; }
    f.chanMax = f.chan; if (f.mv !== 'shot') f.tg = null; G.ev.push(['tele', f]); const a = hero(G, 'al'); if (a) a.fear += f.mv === 'rain' ? 25 : 15; return; }
  // 待在門前
  goTo(f, f.hx, f.hy); if (near.length && f.big > 1.2) f.big -= dt * 1.5; /* 有人貼著：很快就會重踏 */
  if ((f.t -= dt) <= 0) { const tt = K.filter(p => los(f, p)).sort((a, b) => a.hp - b.hp)[0] || g; f.t = D.cd; if (tt) { G.ev.push(['atk', f, tt]); fire(G, f, tt, D.atk, 'bolt', 13 * T); } } }
// 燃骨：等一下才出發（先讓你看清楚別的）→ 衝向目標 → 有人貼近就點燃（停住、地上紅圈）→ 炸開
//   炸到的人受傷（葛倫站穩時只受 1 點）；圈裡的骷髏也一起炸；點燃時被點射打中就散掉
function burner(G, f, t, dt) { const D = FOE.burner;
  if (f.chan > 0) { if (!t.dead) goTo(f, t.x, t.y); if ((f.chan -= dt) <= 0) burst(G, f); return; } // 點燃了還會慢慢往前挪
  if (f.wait > 0) { f.wait -= dt; goTo(f, f.x, f.y); return; }
  goTo(f, t.x, t.y);
  if (liveP(G).some(p => (p.id !== 'gren' || G.guard > 0) && dist(p, f) < D.reach + p.r)) { /* 只對孩子點燃（葛倫站穩時也會） */ f.chan = D.fuse; f.chanMax = D.fuse; f.tg = t; G.ev.push(['tele', f]); const a = hero(G, 'al'); if (a && dist(a, f) < 2.5 * T) a.fear += 18; } }
function burst(G, f, outside) { const D = FOE.burner, g = hero(G, 'gren'); let n = 0;
  G.ev.push(['burst', f]); f.chan = 0;
  if (!outside) for (const p of liveP(G)) if (dist(p, f) < D.rad + p.r * 0.5) { if (p === g && G.guard > 0) { G.stats.blocked++; hurt(G, p, 1, f, 'burst'); G.ev.push(['burstBlock', p, f]); } else { hurt(G, p, D.boom, f, 'burst'); n++; trouble(G, p); } }
  for (const e of liveE(G)) if (e !== f && dist(e, f) < D.rad + e.r * 0.5) hurt(G, e, D.boomFoe, null, 'burst');
  hurt(G, f, 999, null, 'burst'); const a = hero(G, 'al'); if (a) a.fear += 20; G.stop = 0.1; }
// 火牆：大家前面一道橫的火。穿過的骷髏變慢、燒起來；燃骨碰到就在牆外炸開（炸不到我們）
function wallStep(G, dt) { const W = G.wall; if (!W) return; if ((W.t -= dt) <= 0) { G.wall = null; G.ev.push(['wallEnd']); return; }
  for (const f of liveE(G)) if (MELEE(f) && Math.abs(f.y - W.y) < 0.4 * T) { f.burn = Math.max(f.burn, 1.5); if (f.id === 'burner') burst(G, f, true); } }
function release(G, f) { const u = f.reel; if (!u) return; f.reel = null; f.chan = 0; u.held = null; u.daze = Math.min(u.daze || 0, 0.25); G.ev.push(['released', f, u]); }
// 骷髏不會一直換人追：別人要近很多才換
const stickNear = (f, P) => { const n = nearest(f, P); return f.tg && !f.tg.dead && n && dist(f, n) > dist(f, f.tg) - 0.7 * T ? f.tg : n; };
function bigMove(G, f) {
  const D = FOE[f.id], g = hero(G, 'gren');
  if (f.id === 'brute') { G.ev.push(['slam', f]);
    if (G.guard > 0 && g && dist(g, f) < D.aoe + 0.4 * T) { G.stats.blocked++; f.stun = WEAK + (em(G, 'crack') ? 2 : 0); f.weak = f.stun; G.ev.push(['blocked', f]); G.stop = 0.15; return; }
    let n = 0; const big = ((G.enc ? G.enc.big : LV.big) || {})[f.id] || D.big; for (const p of liveP(G)) if (dist(p, f) < D.aoe + p.r) { hurt(G, p, big, f, 'slam'); n++; } else G.ev.push(['escaped', p, f]);
    const a = hero(G, 'al'); if (a) a.fear += 25; G.stop = 0.1; G.ev.push(['slamHit', f, n]); return; }
  if (f.id === 'hunter') { if (f.mv === 'stomp') { G.ev.push(['slam', f]); // 重踏：跟重兵一樣，擋得下
      if (G.guard > 0 && g && dist(g, f) < D.aoe + 0.4 * T) { G.stats.blocked++; f.stun = WEAK + (em(G, 'crack') ? 2 : 0); f.weak = f.stun; G.ev.push(['blocked', f]); G.stop = 0.15; return; }
      let n = 0; for (const p of liveP(G)) if (dist(p, f) < D.aoe + p.r) { hurt(G, p, D.big, f, 'slam'); n++; } else G.ev.push(['escaped', p, f]); const a = hero(G, 'al'); if (a) a.fear += 25; G.stop = 0.1; G.ev.push(['slamHit', f, n]); return; }
    if (f.mv === 'shot') { const t = f.tg && !f.tg.dead ? f.tg : g; G.ev.push(['volley', f, t]); if (t) fire(G, f, t, D.shotDmg, 'volley', 15 * T); return; }
    G.ev.push(['rain', f, f.rain]); let n = 0; for (const p of liveP(G)) if (f.rain.some(q => dist(q, p) < D.rainR + p.r * 0.5)) { hurt(G, p, D.rainDmg, f, 'rain'); n++; trouble(G, p); if (D.freeze && !p.dead) { p.daze = D.freeze; p.t = Math.max(p.t, D.freeze); p.frost = D.freeze; p.goal = null; } } else G.ev.push(['escaped', p, f]);
    f.rain = null; const a = hero(G, 'al'); if (a) a.fear += 15; G.stop = 0.08; return; }
  if (f.id === 'hook') { const t = f.tg && !f.tg.dead ? f.tg : null; if (!t) return;
    // 鉤子：柱子擋得住；葛倫的盾擋得住（勾在盾上）；其他人擋在中間就勾到那個人
    const h = segHit(f.x, f.y, t.x, t.y, COVER.map(c => ({ ...c, cover: true })));
    if (h && h[1].cover) { G.ev.push(['hookMiss', f, { x: f.x + (t.x - f.x) * h[0], y: f.y + (t.y - f.y) * h[0] }]); return; }
    const u = h ? h[1].u : t;
    if (u.id === 'gren') { // 勾在盾上：葛倫被扯過去半步、愣一下（站穩時扯不動）
      if (!(G.guard > 0)) { const dx = f.x - u.x, dy = f.y - u.y, L = Math.hypot(dx, dy) || 1; u.pull = { x: u.x + dx / L * 0.5 * T, y: u.y + dy / L * 0.5 * T, t: 0.3 }; u.daze = 0.6; u.goal = null; hurt(G, u, 2, f, 'hook'); }
      G.ev.push(['hookShield', f, u]); return; }
    const dx = f.x - u.x, dy = f.y - u.y, L = Math.hypot(dx, dy) || 1, k = L - 0.85 * T; u.pull = { x: u.x + dx / L * k, y: u.y + dy / L * k, t: 0.45 }; u.daze = 0.5; u.goal = null;
    // 拖到腳邊、用鍊子纏住：一直受傷，直到被打斷（點射）、葛倫砍到他、或他倒下
    f.reel = u; f.tg = u; f.chan = D.hold; f.chanMax = D.hold; f.tick = 0.6; u.held = f;
    hurt(G, u, 2, f, 'hook'); if (u.id === 'al') u.fear += 35; trouble(G, u); G.ev.push(['hooked', f, u]); return; }
  if (f.id === 'archer') { const t = f.tg && !f.tg.dead ? f.tg : g; G.ev.push(['volley', f, t]); if (t) fire(G, f, t, D.big, 'volley', 15 * T); return; }
  if (f.id === 'scribe') { const c = f.corpse && f.corpse.dead && !f.corpse.raised ? f.corpse : null;
    if (c) { c.dead = false; c.raised = true; c.hp = Math.round(c.mhp * 0.6); c.chan = 0; c.t = 1; c.big = 3; c.tg = null; G.ev.push(['raise', f, c]); return; }
    const t = f.tg && !f.tg.dead ? f.tg : g; G.ev.push(['curse', f, t]); if (t) fire(G, f, t, 5, 'curse', 9 * T); }
}
// ---------- 走路：往目標走、彼此推開、不穿過柱子 ----------
function move(G, dt) {
  const all = [...liveP(G), ...liveE(G)];
  // 被鉤住：整個人被拖過去，落地後愣一下（這是物理，不是他的決定）
  for (const u of all) { if (u.pull) { const k = Math.min(1, dt / u.pull.t); u.x += (u.pull.x - u.x) * k; u.y += (u.pull.y - u.y) * k; u.pull.t -= dt; u.moving = false; if (u.pull.t <= 0) u.pull = null; } else if (u.daze > 0) { u.daze -= dt; u.moving = false; } }
  for (const u of all) { if (u.pull || u.daze > 0) continue; if (u.dash > 0) u.dash -= dt; const sp = (u.team === 'p' ? HERO[u.id].sp * (u.dash > 0 ? 2.4 : 1) : FOE[u.id].sp) * (u.id === 'al' && u.scared ? 1.2 : 1) * (u.id === 'burner' && u.chan > 0 ? FOE.burner.creep : 1) * (G.wall && u.team === 'e' && Math.abs(u.y - G.wall.y) < 0.4 * T ? 0.35 : 1), dx = u.gx - u.x, dy = u.gy - u.y, d = Math.hypot(dx, dy);
    // 到了就站好：被擠開一點點不會馬上走回去（不然會原地抖）
    if (u.arr) { if (d > 0.4 * T) u.arr = false; } else if (d < 0.1 * T) u.arr = true;
    u.moving = !u.arr; if (!u.arr) { const k = Math.min(1, sp * (u.spMul ?? 1) * dt / d); u.x += dx * k; u.y += dy * k; } }
  // 彼此推開：慢慢推，不是一下彈開
  const kk = Math.min(1, dt * 10);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, m = a.r + b.r; if (d < m) { const p = (m - d) / 2 * kk, nx = dx / d, ny = dy / d; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p; } }
  for (const u of all) { for (const c of COVER) { const dx = u.x - c.x, dy = u.y - c.y, d = Math.hypot(dx, dy) || 0.01, m = c.r + u.r; if (d < m) { u.x = c.x + dx / d * m; u.y = c.y + dy / d * m; } } u.x = clamp(u.x, B.x0, B.x1); u.y = clamp(u.y, B.y0 - 0.5 * T, B.y1); }
}

// ---------- 草圖：一句話 ----------
// 他們自己出招：各自有冷卻，條件看你說的那句話
function autoSk(G, dt) { const C = G.skc || (G.skc = { guard: 3, snipe: 2, fire: 6, bread: 5 }); for (const k in C) C[k] -= dt;
  if (G.t < 1.5 || G.crisis) return;
  const F = liveE(G), K = kids(G), g = hero(G, 'gren'), fi = hero(G, 'fia'), a = hero(G, 'al'), r = hero(G, 'rock');
  const go = (k, cd) => { if (C[k] > 0 || !canUse(G, k)) return false; G.energy = E_MAX; if (!use(G, k)) return false; C[k] = cd; G.selfN = G.selfN || {}; G.selfN[k] = (G.selfN[k] || 0) + 1; G.ev.push(['self', k]); return true; };
  if (g && !PLAY.on && !G.ord.guard && G.guard <= 0 && !g.fetch) { const slam = F.find(f => SLAM(f) && f.chan > 0 && f.chan < 1.4);
    if (st('gren') === 'b') { const hit = slam && K.some(k => dist(k, slam) < FOE[slam.id].aoe + k.r + 0.3 * T), aim = F.find(f => RANGED(f) && !FOE[f.id].lob && f.chan > 0 && f.chan < 1.2 && f.tg && f.tg.id !== 'gren'); if (hit || aim) go('guard', 7); }
    else if (slam && dist(g, slam) < FOE[slam.id].aoe + 0.8 * T) go('guard', 7);
    else { const t = F.filter(f => f.chan > 0 && !SLAM(f)).sort((x, y) => dist(g, x) - dist(g, y))[0]; if (t && dist(g, t) < 4.5 * T && go('guard', 6.5)) G.ord.guard.charge = t; } }
  if (fi && !G.ord.snipe && !fi.chk) { const c = F.filter(BREAK);
    const t = st('fia') === 'a' ? c.find(f => a && f.tg === a) || F.find(f => MELEE(f) && a && f.tg === a && dist(f, a) < 1.6 * T) : c.sort((x, y) => x.chan - y.chan)[0];
    if (t && go('snipe', st('fia') === 'a' ? 4.5 : 4)) G.snipeT = t; }
  if (a && G.fireT <= 0 && !a.scared) { const P = center(liveP(G)), near = F.filter(f => dist(f, P) < 2.8 * T).length;
    if (st('al') === 'a' ? near >= 3 || F.some(f => f.weak > 0) : F.length >= 2) go('fire', st('al') === 'a' ? 11 : 8); }
  if (r && !G.ord.bread && !r.fetch) { const P = liveP(G); if (st('rock') === 'b' ? g && g.hp < g.mhp * 0.5 && dist(r, g) < 3 * T : P.filter(p => p.hp < p.mhp * 0.6).length >= 2) go('bread', 9); } }
// 最要緊的時候：停下來，讓你選一句
function crisis(G) { if (G.crisis || G.done) return; G.cN = G.cN || 0; if (G.cN >= SK.max || G.t < SK.first || G.t - (G.cT ?? -99) < SK.gap) return;
  const F = liveE(G), K = kids(G), g = hero(G, 'gren'); let c = null;
  const dn = G.party.find(p => p.dead && p.downT > DOWN - 1.5);
  if (dn) { const helper = ['rock', 'gren', 'fia', 'al'].map(id => hero(G, id)).find(u => u && u !== dn); if (helper) c = { k: 'down', who: dn, helper }; }
  if (!c && g) { const th = k => F.find(e => e.tg === k && ((RANGED(e) && e.chan > 0.4) || (MELEE(e) && !(e.stun > 0) && dist(e, k) < 2.4 * T) || e.reel === k));
    const T2 = K.map(k => [k, th(k)]).filter(x => x[1]); if (T2.length >= 2 && !(G.cUsed || {}).two) c = { k: 'two', a: T2[0][0], ta: T2[0][1], b: T2[1][0], tb: T2[1][1] }; }
  if (!c && g && G.guard <= 0 && !G.ord.guard) { const s = F.find(f => SLAM(f) && f.chan > 0.6 && K.some(k => dist(k, f) < FOE[f.id].aoe + k.r + 0.3 * T)); if (s) c = { k: 'slam', f: s, who: K.find(k => dist(k, s) < FOE[s.id].aoe + k.r + 0.3 * T) }; }
  if (!c) { const a = hero(G, 'al'); if (a && a.scared && G.fireT <= 0 && !a.hideT && !(G.cUsed || {}).scared) c = { k: 'scared', who: a, by: ['gren', 'rock', 'fia'].find(id => hero(G, id)) || 'gren', near: F.filter(e => (MELEE(e) && dist(e, a) < 1.8 * T) || (RANGED(e) && e.chan > 0 && e.tg === a)).length }; }
  if (c) { G.cUsed = G.cUsed || {}; G.cUsed[c.k] = 1; G.crisis = c; c.t = G.t; G.cN++; G.cT = G.t; G.ev.push(['crisis', c]); } }
// 你選了（i＝0／1；-1＝沒喊，讓他們自己決定）
export function decide(G, i) { const c = G.crisis; if (!c) return; G.crisis = null; c.pick = i; c.at = G.t; (G.cLog || (G.cLog = [])).push(c);
  c.hp0 = Object.fromEntries(G.party.map(p => [p.id, p.dead ? 0 : p.hp])); G.cT = G.t;
  const g = hero(G, 'gren');
  if (i >= 0 && c.k === 'down') { if (i === 0) { c.helper.fetch = c.who; c.helper.fetchT = 0; } else G.rush = 6; }
  if (i >= 0 && c.k === 'two') { const t = i === 0 ? c.ta : c.tb; c.save = i === 0 ? c.a : c.b; c.left = i === 0 ? c.b : c.a; if (g && !t.dead) { g.dash = 1.4; g.fetch = null; G.ord.guard = { t: 0, charge: t }; } }
  if (i >= 0 && c.k === 'slam') { if (i === 0) { if (g) { g.dash = 1.4; G.ord.guard = { t: 0 }; } } else for (const k of kids(G)) if (dist(k, c.f) < FOE[c.f.id].aoe + 1 * T && !k.scared) { k.dash = 1.2; k.think = 0; } }
  if (i >= 0 && c.k === 'scared') { const a = c.who; if (!a.dead) { if (i === 0) { a.hideT = 6; a.hideBy = c.by; a.fear = Math.max(40, a.fear - 20); } else { G.fireT = G.fireMax = 1.3 + 0.5 * Math.min(2, c.near || 0); G.ord.fire = { t: 0 }; G.firePow = false; a.dare = 1; G.ev.push(['cast', a, true]); } } }
  G.ev.push(['decide', c]); }
// 選完五秒後：誰掉了多少血、誰倒了（打完以後他們會說）
function judge(G) { for (const c of G.cLog || []) if (!c.d5 && G.t - c.at > 5) { c.d5 = {}; for (const p of G.party) c.d5[p.id] = { lost: Math.max(0, (c.hp0[p.id] || 0) - (p.dead ? 0 : p.hp)), fell: !!c.hp0[p.id] && p.dead }; } }
// 去拉倒下的人
function fetchStep(G, dt) { for (const u of liveP(G)) { const d = u.fetch; if (!d) continue; if (!d.dead || !(d.downT > 0)) { u.fetch = null; continue; }
  u.goal = null; goTo(u, d.x, d.y); if (dist(u, d) < 0.8 * T) { if ((u.fetchT += dt) > 1.0) { d.dead = false; d.downT = 0; d.hp = Math.ceil(d.mhp * 0.4); d.goal = null; d.stun = 0.6; u.fetch = null; G.pulled = G.pulled || []; G.pulled.push([u.id, d.id]); G.ev.push(['up', d, 'pull']); G.ev.push(['pulled', u, d]); } } } }

// ---------- 燈 ----------
export const LIT = { up: 2.2, calm: 30, dark: 7, pull: 3.2 * T, aim: 0.7 };
function lampStep(G, dt) { const L = LAMP, dx = L.tx - L.x, dy = L.ty - L.y, d = Math.hypot(dx, dy), m = Math.min(d, L.sp * dt); if (d > 0.5) { L.x += dx / d * m; L.y += dy / d * m; }
  G.litT = G.litT || {}; for (const u of liveP(G)) if (lit(u)) G.litT[u.id] = (G.litT[u.id] || 0) + dt;
  const C = G.skc || (G.skc = { guard: 2, snipe: 1.5, fire: 4, bread: 3 }); for (const k in C) C[k] -= dt; if (G.t < 1.2) return;
  const F = liveE(G), K = kids(G), g = hero(G, 'gren'), fi = hero(G, 'fia'), a = hero(G, 'al'), r = hero(G, 'rock');
  const go = (k, cd) => { if (C[k] > 0 || !canUse(G, k)) return false; G.energy = E_MAX; if (!use(G, k)) return false; C[k] = cd; G.selfN = G.selfN || {}; G.selfN[k] = (G.selfN[k] || 0) + 1; G.ev.push(['self', k]); return true; };
  if (g && lit(g) && !G.ord.guard && G.guard <= 0) { const slam = F.find(f => SLAM(f) && f.chan > 0 && f.chan < 1.4 && (dist(f, g) < FOE[f.id].aoe + 1.2 * T || K.some(k => dist(k, f) < FOE[f.id].aoe + k.r + 0.3 * T))), aim = F.find(f => RANGED(f) && !FOE[f.id].lob && f.chan > 0 && f.chan < 1.0 && f.tg && f.tg.id !== 'gren' && dist(f.tg, g) < 2.5 * T); if (slam || aim) go('guard', 5.5); }
  if (fi && lit(fi) && !G.ord.snipe && !fi.chk) { const t = F.filter(BREAK).sort((x, y) => x.chan - y.chan)[0]; if (t && go('snipe', 3.2)) G.snipeT = t; }
  if (a && lit(a) && G.fireT <= 0 && !a.scared && F.length >= 2) go('fire', 7);
  if (r && lit(r) && !G.ord.bread && liveP(G).some(p => p !== r && p.hp < p.mhp * 0.6 && dist(p, r) < 4.5 * T)) go('bread', 7.5); }

// ---------- 你操作莫娜 ----------
export const pb = (G, k, id) => { const P = G.pb || (G.pb = {}); P[k] = P[k] || {}; P[k][id] = (P[k][id] || 0) + 1; };
export function playGuard(G) { const g = hero(G, 'gren'); if (!g || G.done || PLAY.cd > 0 || G.guard > 0) return false; G.guard = PLAY.gT + (UP('wide') ? 0.8 : 0) + (em(G, 'counter') ? 1 : 0);
  const al = hero(G, 'al'); if (UP('alFire') && al && !al.scared && G.fireT <= 0 && dist(al, g) < 3.5 * T) { G.energy = E_MAX; if (use(G, 'fire')) { G.ev.push(['self', 'fire']); pb(G, 'combo', 'al'); } } PLAY.cd = PLAY.gCd; G.stats.skills++; G.guardN = (G.guardN || 0) + 1; G.ev.push(['brace', g]); return true; }
function playGren(G, dt) { const g = hero(G, 'gren'); if (!g) return; const F = liveE(G); PLAY.cd = Math.max(0, PLAY.cd - dt); PLAY.dcd = Math.max(0, PLAY.dcd - dt); PLAY.fcd = Math.max(0, PLAY.fcd - dt); if (g.dodge > 0) g.dodge -= dt; if (g.pull) return; g.spMul = G.guard > 0 ? 0.45 : 1;
  const m = Math.hypot(PLAY.mx, PLAY.my); g.walk = m > 0.2;
  if (g.walk) { goTo(g, g.x + PLAY.mx / m * 1.2 * T, g.y + PLAY.my / m * 1.2 * T); g.arr = false; g.foe = null; g.t = Math.max(g.t, 0.12); G.walkT = (G.walkT || 0) + dt; }
  else { const inR = e => e && !e.dead && e.on && dist(g, e) < HERO.gren.reach + e.r + 0.15 * T;
    const rl = F.find(e => e.reel && dist(g, e) < PLAY.lunge + e.r); let t = rl || (inR(g.foe) ? g.foe : null);
    if (!t) { const n = nearest(g, F); t = n && dist(g, n) < PLAY.lunge + n.r ? n : null; } g.foe = t;
    if (t && !inR(t)) goTo(g, t.x, t.y); else goTo(g, g.x, g.y);
    if ((g.t -= dt) <= 0) { if (t && inR(t)) { g.t = HERO.gren.cd; G.ev.push(['atk', g, t]); hurt(G, t, HERO.gren.atk, 'gren'); if (UP('cleave')) for (const e of F) if (e !== t && !e.dead && inR(e)) hurt(G, e, Math.round(HERO.gren.atk * 0.7), 'gren'); } else g.t = 0.05; } }
  // 倒下的人：站在他旁邊一下就拉起來（倒數停住）
  for (const u of G.party) { if (u === g) continue; if (u.dead && u.downT > 0 && dist(u, g) < 0.95 * T) { u.downT += dt; u.liftT = (u.liftT || 0) + dt; if (u.liftT >= PLAY.liftT * (UP('bread') ? 0.5 : 1)) { u.liftT = 0; u.dead = false; u.downT = 0; u.hp = Math.ceil(u.mhp * (UP('bread') ? 0.8 : 0.45)); if (UP('bread')) { const r = hero(G, 'rock'); if (r) { pb(G, 'combo', 'rock'); G.ev.push(['bread', r]); } } u.goal = null; u.stun = 0.4; pb(G, 'lift', u.id); G.ev.push(['up', u, 'lift']); } } else u.liftT = 0; } }
// 一趟三場。每場三波，組合隨機；越深越耐打。第三場的最後一波是兩個重兵
export function playEnc(depth = 0, region = 'frost') { const c = [[{ x: X(-1.4), y: Y(6.8), r: 0.4 * T }, { x: X(1.4), y: Y(5.6), r: 0.4 * T }], [{ x: X(1.3), y: Y(7.0), r: 0.4 * T }, { x: X(-1.2), y: Y(5.2), r: 0.4 * T }], [{ x: X(0), y: Y(6.2), r: 0.42 * T }]];
  const W1 = [[['minion', X(-1.2), Y(4.6)], ['minion', X(-0.4), Y(4.0)], ['minion', X(0.4), Y(4.0)], ['minion', X(1.2), Y(4.6)], ['archer', X(0), Y(2.6)]],
    [['minion', X(-1), Y(4.2)], ['minion', X(1), Y(4.2)], ['minion', X(0), Y(3.4)], ['archer', X(-1.5), Y(3.0)], ['archer', X(1.5), Y(3.0)]],
    [['minion', X(-1), Y(4.4)], ['minion', X(1), Y(4.4)], ['scribe', X(-1.4), Y(2.8)], ['scribe', X(1.4), Y(2.8)], ['burner', X(0), Y(2.2)]],
    [['burner', X(-1.2), Y(2.4)], ['burner', X(0), Y(2.0)], ['burner', X(1.2), Y(2.4)], ['archer', X(0), Y(3.4)]]];
  const W2 = [[['hook', X(1.4), Y(3.4)], ['burner', X(-1), Y(2.2)], ['minion', X(-0.6), Y(2.4), X(-1.2), Y(5)], ['minion', X(0.6), Y(2.2), X(1), Y(5)]],
    [['burner', X(-1.2), Y(2.2)], ['burner', X(1.2), Y(2.4)], ['hook', X(-1.4), Y(3.4)], ['minion', X(0), Y(2.2), X(0), Y(5)]],
    [['hook', X(-1.4), Y(3.2)], ['hook', X(1.4), Y(3.2)], ['minion', X(0), Y(2.4), X(0), Y(5)], ['scribe', X(0), Y(1.8)]],
    [['archer', X(-1.5), Y(3.0)], ['archer', X(1.5), Y(3.0)], ['minion', X(-0.7), Y(2.2), X(-1.2), Y(5)], ['minion', X(0.7), Y(2.2), X(1.2), Y(5)], ['burner', X(0), Y(1.8)]]];
  const W3 = depth >= 2 ? [[['brute', X(-0.7), Y(2.2), X(-0.7), Y(5.2)], ['brute', X(0.7), Y(2.4), X(0.7), Y(5.4)], ['archer', X(1.5), Y(2.0), X(1.5), Y(3.6)]]]
    : [[['brute', X(0), Y(2.2), X(0), Y(5.2)], ['minion', X(-0.9), Y(2.0), X(-1.4), Y(5.2)], ['archer', X(1.0), Y(2.0), X(1.5), Y(3.6)]],
      [['brute', X(0), Y(2.2), X(0), Y(5.2)], ['burner', X(-1.0), Y(2.0)], ['burner', X(1.0), Y(2.0)]],
      [['brute', X(0), Y(2.2), X(0), Y(5.2)], ['hook', X(-1.4), Y(3.0)], ['scribe', X(1.4), Y(2.8)]]];
  return { region, kind: 'fight', waves: [pk(W1), pk(W2), pk(W3)], cover: pk(c), vents: [], hp: { minion: 20, brute: depth >= 2 ? 105 : 130, burner: 20, scribe: 26 }, big: {}, mul: 1 + 0.12 * depth }; }

// 手指一甩：莫娜往那邊衝出去。路上的敵人被撞開、愣一下；念咒瞄準的被打斷；纏人的鍊子鬆開。衝的那一下什麼都打不到她
export function playDash(G, dx, dy) { const g = hero(G, 'gren'); if (!g || G.done || PLAY.dcd > 0 || g.daze > 0) return false; const L = Math.hypot(dx, dy); if (L < 0.01) return false; const ux = dx / L, uy = dy / L;
  const tx = clamp(g.x + ux * PLAY.dLen, B.x0, B.x1), ty = clamp(g.y + uy * PLAY.dLen, B.y0 - 0.5 * T, B.y1), len = Math.hypot(tx - g.x, ty - g.y);
  PLAY.dcd = PLAY.dCd * (UP('quick') ? 0.55 : 1); g.dodge = 0.32; const hitL = []; g.pull = { x: tx, y: ty, t: 0.2 }; g.goal = null; g.foe = null; g.t = 0.25; G.dashN = (G.dashN || 0) + 1; let n = 0;
  for (const f of liveE(G)) { const px = f.x - g.x, py = f.y - g.y, along = px * ux + py * uy, side = Math.abs(px * uy - py * ux); if (along < -0.2 * T || along > len + 0.5 * T || side > PLAY.dW + f.r) continue;
    n++; const big = f.id === 'brute' || f.id === 'hunter', k = big ? 0.25 : 1.0, sx = side < 0.1 * T ? (Math.random() < 0.5 ? 1 : -1) : Math.sign(px * uy - py * ux) * -1;
    f.pull = { x: f.x + (ux * 0.6 + uy * sx * 0.7) * T * k, y: f.y + (uy * 0.6 - ux * sx * 0.7) * T * k, t: 0.25 }; f.stun = Math.max(f.stun || 0, big ? 0.3 : 0.9);
    if (f.reel) { const u = f.reel; release(G, f); pb(G, 'cut', u.id); G.ev.push(['cut', f, u]); }
    if (f.chan > 0 && !SLAM(f)) { f.chan = 0; G.stats.broke++; G.dashBreak = (G.dashBreak || 0) + 1; G.ev.push(['break', f]); }
    hurt(G, f, 4, 'gren', 'dash'); if (UP('fireDash') && !f.dead) f.burn = Math.max(f.burn || 0, 3); hitL.push(f); }
  const fi = hero(G, 'fia'), ft = hitL.find(f => !f.dead); if (UP('fiaFollow') && fi && ft && !fi.chk) { G.ev.push(['snipe', fi, ft]); fire(G, fi, ft, 9, 'farrow', 16 * T, true); pb(G, 'combo', 'fia'); }
  G.dashHit = (G.dashHit || 0) + n; G.ev.push(['dash', g, { x: tx, y: ty }, n]); return true; }

// 打完一場：選一個。都跟「你怎麼做」和「孩子們怎麼接」有關
export const UPS = {
  fiaFollow: { n: '菲雅跟著射', d: '你甩出去撞到誰，菲雅就補一箭（不用等她）', who: 'fia', say: '你撞哪個，我就射哪個。……別撞歪喔。' },
  alFire: { n: '阿爾躲在盾後面放火', d: '你舉盾時，阿爾在附近就馬上放一團火', who: 'al', say: '盾、盾舉起來的時候……我、我就不怕了。' },
  bread: { n: '洛克的麵包', d: '拉人快一倍；被拉起來的人吃一口麵包，血回很多', who: 'rock', say: '你去拉人，我塞麵包。……分工。' },
  wide: { n: '大盾', d: '盾護住的範圍大一圈，多撐 0.8 秒', who: 'gren', say: '把盾帶子綁緊了。站近一點，都躲得到。' },
  quick: { n: '腳快', d: '甩的冷卻短將近一半', who: 'gren', say: '冰上滑得動。……再快一點。' },
  fireDash: { n: '火把撞擊', d: '你撞到的敵人會燒 3 秒', who: 'al', say: '我、我把火沾在你的盾上了……小心喔。' },
  cleave: { n: '橫掃', d: '莫娜每一下都砍到身邊所有的敵人', who: 'gren', say: '一個一個砍太慢了。' },
};
export function upOffer() { const k = Object.keys(UPS).filter(k => !PLAY.up.has(k)); for (let i = k.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [k[i], k[j]] = [k[j], k[i]]; } return k.slice(0, 3); }

// ---------- 完整版二：孩子們自己出招（不花火）；阿爾的大火要你喊（燒一個名字） ----------
function kidsAuto(G, dt) { const C = G.kc || (G.kc = { snipe: 2, bread: 4 }); for (const k in C) C[k] -= dt; if (G.t < 1.5) return;
  const F = liveE(G), fi = hero(G, 'fia'), r = hero(G, 'rock'), a = hero(G, 'al');
  const go = (k, cd) => { if (C[k] > 0) return false; const e = G.energy; G.free = true; G.energy = E_MAX; const ok = canUse(G, k) && use(G, k); G.energy = e; G.free = false; if (ok) { C[k] = cd; G.ev.push(['self', k]); } return ok; };
  if (fi && G.ctl !== 'fia' && !G.ord.snipe && !fi.chk) { const t = F.filter(BREAK).sort((x, y) => x.chan - y.chan)[0] || F.find(f => f.reel); if (t && go('snipe', 4.2)) G.snipeT = t; }
  if (r && G.ctl !== 'rock' && !G.ord.bread && liveP(G).filter(p => p.hp < p.mhp * 0.55).length >= 2) go('bread', 10);
  if (a && a.fear > 70 && !a.scared) a.fear -= 0; }
// 你喊阿爾放火：燒掉一個名字（火不夠就喊不了）
export function callFire(G) { const a = hero(G, 'al'); if (!a || a.dead || G.done || G.fireT > 0 || PLAY.fcd > 0 || G.energy < SKILL.fire.cost) return false; const ok = use(G, 'fire'); if (ok) { G.fireN = (G.fireN || 0) + 1; PLAY.fcd = STORY.on ? STORY.fCd : PLAY.fCd; } return ok; }
// 看故事：每個人照自己的個性出招（不花火）。莫娜／葛倫擋重擊、衝向在出招的；菲雅打斷；哈克撞開；洛克／老歐分麵包、米拉唱歌
function storyAuto(G, dt) { const C = G.kc || (G.kc = { guard: 3, snipe: 2, shove: 3, bread: 4 }); for (const k in C) C[k] -= dt; PLAY.fcd = Math.max(0, PLAY.fcd - dt); if (G.t < 1.5) return;
  const F = liveE(G), K = kids(G), g = hero(G, 'gren'), fi = hero(G, 'fia'), r = hero(G, 'rock'), m = hero(G, 'mona'), a = hero(G, 'al');
  const go = (k, cd) => { if (C[k] > 0) return false; const e = G.energy; G.free = true; G.energy = E_MAX; const ok = canUse(G, k) && use(G, k); G.energy = e; G.free = false; if (ok) { C[k] = cd; G.selfN = G.selfN || {}; G.selfN[k] = (G.selfN[k] || 0) + 1; G.ev.push(['self', k]); } return ok; };
  if (g && !G.ord.guard && G.guard <= 0) { const slam = F.find(f => SLAM(f) && f.chan > 0 && f.chan < 1.4 && (dist(g, f) < FOE[f.id].aoe + 1.2 * T || K.some(k => dist(k, f) < FOE[f.id].aoe + k.r + 0.3 * T)));
    if (slam) go('guard', 6); else { const t = F.filter(f => f.chan > 0 && !SLAM(f) && f.tg && f.tg !== g).sort((x, y) => dist(g, x) - dist(g, y))[0]; if (t && dist(g, t) < 4.5 * T && go('guard', 7)) G.ord.guard.charge = t; } }
  if (fi && !G.ord.snipe && !fi.chk) { const t = F.filter(BREAK).sort((x, y) => x.chan - y.chan)[0] || F.find(f => f.reel); if (t && go('snipe', 4.2)) G.snipeT = t; }
  if (m && !G.ord.shove && F.some(f => (f.id === 'burner' && f.chan > 0) || (MELEE(f) && K.some(k => k !== m && f.tg === k && dist(f, k) < 1.4 * T)))) go('shove', 6);
  if (r && !G.ord.bread && liveP(G).filter(p => p.hp < p.mhp * 0.55).length >= (MODE.ch === 3 ? 1 : 2)) go('bread', 10);
  if (a && a.fear > 70 && g && dist(a, g) < 2 * T) a.fear -= dt * 6; }

// ---------- 房間要你做的事：守住、救人、衝過去 ----------
const OBJ = {
  // 守住：阿爾在描地圖。他嚇壞了或倒下，筆就停；骷髏一直從上面下來，撐到他畫完
  hold: (E, region, depth) => ({ region, kind: 'hold', waves: [[['minion', X(-1), Y(4.2)], ['minion', X(1), Y(4.2)], ['archer', X(0), Y(2.6)]]], cover: pk(E.cover), vents: [], hp: E.hp, big: {}, mul: 1 + 0.035 * depth,
    obj: { k: 'hold', need: 18, p: 0, x: X(0), y: Y(8.1), next: 2.5, pool: ['minion', 'minion', 'burner', 'archer', 'minion', 'scribe'] } }),
  // 救人：有人被鍊在房間最裡面，鍊子一直把他往黑暗裡拖。走到他身邊站一下就能解開
  rescue: (E, region, depth) => ({ region, kind: 'rescue', waves: [pk(E.w1), pk(E.w2n)], cover: pk(E.cover), vents: [], hp: E.hp, big: {}, mul: 1 + 0.035 * depth,
    obj: { k: 'rescue', t: 22, max: 22, x: X(pk([-1.3, 1.3])), y: Y(3.5), free: 0, st: 'chained' } }),
  // 衝過去：地上的鐵柵一直噴火，燃骨追在後面。帶大家跑到對面的門（倒下的要拉起來一起走）
  run: (E, region, depth) => ({ region, kind: 'run', waves: [[['burner', X(-1.2), Y(3.0)], ['burner', X(1.2), Y(3.4)], ['archer', X(-1.5), Y(2.2)], ['archer', X(1.5), Y(2.2)]]], cover: [], hp: { ...E.hp, burner: 26 }, big: {}, mul: 1 + 0.035 * depth,
    vents: [{ x: X(-1.2), y: Y(7.4), ph: 1.0 }, { x: X(0.3), y: Y(7.0), ph: 3.2 }, { x: X(1.3), y: Y(6.0), ph: 5.0 }, { x: X(-0.6), y: Y(5.6), ph: 2.0 }, { x: X(0.8), y: Y(4.6), ph: 4.2 }, { x: X(-1.3), y: Y(4.0), ph: 6.0 }, { x: X(0), y: Y(3.4), ph: 0.4 }],
    obj: { k: 'run', door: Y(3.3), next: 4, seg: 0, segs: 3 } }),
};
function objStep(G, dt) { const O = G.obj, P = G.party, g = hero(G, 'gren');
  if (O.k === 'hold') { const a = hero(G, 'al'); const drawing = a && !a.dead && dist(a, O) < 1.1 * T; O.drawing = drawing; O.shaky = drawing && a.scared; if (drawing) O.p += dt * (a.scared ? 0.4 : 1);
    if ((O.next -= dt) <= 0 && liveE(G).length < (O.p < 8 ? 4 : 5)) { O.next = 4.0 - Math.min(1.0, O.p / 20); const k = O.pool[Math.random() * O.pool.length | 0], x = X(rand(-1.5, 1.5)); objFoe(G, k, x, Y(1.6), x, k === 'archer' || k === 'scribe' ? Y(rand(2.4, 3.4)) : Y(5)); }
    if (O.p >= O.need) { O.done = 1; for (const e of liveE(G)) { e.hp = 0; e.dead = true; e.chan = 0; G.ev.push(['die', e]); } G.ev.push(['objDone', 'hold']); win(G); } return; }
  if (O.k === 'rescue') { if (O.st === 'chained') { O.t -= dt; if (g && dist(g, O) < 0.95 * T) { O.free += dt; if (O.free >= 1.5) { O.st = 'free'; G.ev.push(['objDone', 'rescue']); } } else O.free = Math.max(0, O.free - dt * 0.5);
      if (O.t <= 0) { O.st = 'lost'; G.ev.push(['objFail', 'rescue']); } }
    if (!liveE(G).length) { if (G.wave + 1 < WAVES.length) spawn(G, G.wave + 1); else win(G); } /* 救出來的人分大家一點吃的：打完回四成血 */ else if (G.wave === 0 && WAVES.length > 1 && liveE(G).length <= 1 && G.t > 10) spawn(G, 1); return; }
  if (O.k === 'run') { if ((O.next -= dt) <= 0 && liveE(G).length < 5) { O.next = 4.5; const x = X(rand(-1.4, 1.4)); objFoe(G, 'burner', x, Y(1.6), x, Y(5)); }
    const need = P.filter(p => !p.dead || p.downT > 0); O.in = need.filter(p => !p.dead && p.y < O.door).length; O.need = need.length;
    if (need.length && O.in === need.length) { for (const e of liveE(G)) { e.hp = 0; e.dead = true; e.chan = 0; e.quiet = 1; G.ev.push(['die', e]); }
      if (++O.seg >= O.segs) { G.ev.push(['objDone', 'run']); win(G); return; }
      // 下一段：大家回到下面（新的一段走廊），鐵柵換一種節奏，追兵多一點
      for (const p of P) { p.y += Y(5.4); p.x = clamp(p.x, X(-1.6), X(1.6)); p.goal = null; p.pull = null; } for (const v of VENTS) { v.t = rand(0.5, 6); v.st = 'idle'; }
      const k2 = O.seg === 1 ? [['burner', X(-1), Y(2.4)], ['burner', X(1), Y(2.4)], ['hook', X(1.4), Y(2.2)]] : [['burner', X(-1.2), Y(2.2)], ['burner', X(0), Y(2.0)], ['burner', X(1.2), Y(2.2)], ['archer', X(-1.5), Y(2.2)], ['scribe', X(1.5), Y(2.0)]];
      for (const [k, x, y] of k2) objFoe(G, k, x, y, x, k === 'burner' ? Y(5) : y); O.next = 3; G.ev.push(['objSeg', O.seg + 1, O.segs]); } } }
function objFoe(G, k, x, y, hx, hy) { const E = G.enc, hp = Math.round(((E.hp && E.hp[k]) || FOE[k].hp) * E.mul * (G.vm || 1)); return addFoe(G, k, x, y, hx, hy, 1, { hp, late: 1 }); }
function win(G) { if (G.obj && G.obj.k === 'rescue' && G.obj.st === 'free') for (const p of liveP(G)) p.hp = Math.min(p.mhp, p.hp + Math.round(p.mhp * 0.4)); G.done = 'win'; for (const u of G.party) if (u.downT > 0) { u.downT = 0; u.dead = false; u.hp = 1; G.ev.push(['up', u]); } }

// ---------- 莫娜倒下時：你是孩子 ----------
const KID_T = 14, KID_LIFT = 1.8;
function playKid(G, u, dt) { const F = liveE(G), H = HERO[u.id], m = Math.hypot(PLAY.mx, PLAY.my); u.walk = m > 0.2; u.scared = false; if (u.dodge > 0) u.dodge -= dt; if (u.pull) return;
  if (u.walk) { goTo(u, u.x + PLAY.mx / m * 1.2 * T, u.y + PLAY.my / m * 1.2 * T); u.t = Math.max(u.t || 0, 0.15); }
  else { goTo(u, u.x, u.y); if ((u.t -= dt) <= 0) { const rng = H.range || H.reach + 0.15 * T, t = F.filter(e => e.on && dist(u, e) < rng + e.r && (!H.range || los(u, e))).sort((a, b) => dist(u, a) - dist(u, b))[0];
      if (t) { u.t = H.cd; G.ev.push(['atk', u, t]); if (H.range) fire(G, u, t, H.atk + 1, 'arrow', 16 * T, true); else hurt(G, t, H.atk + 1, u.id); } else u.t = 0.1; } }
  const g = G.party.find(p => p.id === 'gren'); if (!g || !g.dead) { G.ctl = null; return; }
  if (dist(g, u) < 0.95 * T) { g.downT += dt; g.liftT = (g.liftT || 0) + dt; if (g.liftT >= KID_LIFT) { g.liftT = 0; g.dead = false; g.downT = 0; g.hp = Math.ceil(g.mhp * 0.4); g.goal = null; g.stun = 0.5; g.dodge = 1.0; G.ctl = null; PLAY.mx = PLAY.my = 0; pb(G, 'kidLift', u.id); G.ev.push(['up', g, 'kid', u]); G.ev.push(['swapBack', u, g]); } } else g.liftT = 0; }
export function kidRoll(G, dx, dy) { const u = G.ctl && hero(G, G.ctl); if (!u || G.done || PLAY.dcd > 0) return false; const L = Math.hypot(dx, dy) || 1, d = 1.4 * T;
  u.x = clamp(u.x + dx / L * d, X(-2), X(2)); u.y = clamp(u.y + dy / L * d, Y(1.4), Y(10.4)); u.gx = u.x; u.gy = u.y; u.dodge = 0.4; PLAY.dcd = 0.9; G.ev.push(['dash', u, 0, 'roll']); return true; }
