// 餘燼帝國：規則（純資料，不碰畫面；瀏覽器和 node 都能跑，模擬用同一份）
// 0＝玩家、1＝電腦；各自是哪個陣營記在 S.fac（守火人 keep、骷髏 bone、獸人 orc）。座標單位＝3D 世界單位，時間單位＝秒。
// 狀態 S 只放純資料（用 id 互相指），所以可以直接 JSON 存檔。

import { W, H, SITES, NEI, useMap, mapOf, blocked, dry, zone } from './maps.js';
import { nav, parted, hitWall, wallStep, closest } from './walls.js'; // 城牆和繞路
export { buildWall } from './walls.js'; // 跟其他指令一樣從 R 叫，連線對戰才用得到
export { W, H, MAPS, SITES, EDGES, NEI, MAP, LINES, ZONES, BRIDGES, BLOCK, useMap, mapOf, blocked } from './maps.js'; // 地圖和地形

export const FACTION = {
  keep: { n: '守火人', post: 'shrine', s: '連成一片，越守越強', d: '據點連著兩座以上，產量會變多' },
  bone: { n: '骷髏', post: 'crypt', s: '死了再爬起來，趁黑進攻', d: '在暗處走得快，會把倒下的敵人補進隊伍，黑影不太理他們' },
  orc: { n: '獸人', post: 'warcamp', s: '不顧家，深入敵後去搶', d: '產量低，但滅掉據點、打倒隊伍都能搶到東西，在敵人的火光裡打得更兇' },
};
// 專屬招式：都不用選目標，按一下全軍生效。三招都是在改「火光」：守火人加強、骷髏奪走、獸人帶著走
export const POWER = {
  keep: { n: '齊燃', d: '所有據點的火立刻補回一半，一陣子內很難被滅，火光裡的隊伍也更耐打', time: 18 },
  bone: { n: '黑幕', d: '對手的火光縮到一半，塔也射不遠；你的隊伍在暗處跑得更快', time: 16 },
  orc: { n: '扛火', d: '每一隊都扛著火走：身邊就是自己的領土，耐打、會回血、走得快一點', time: 13 },
};
export const POW_COST = 15, POW_CD = 80;
export const LAND = { home: '大篝火', wood: '樹林', iron: '鐵礦', ruin: '遺跡', plain: '空地' };
export const POST = {
  lumber: { n: '伐木場', d: '生產木柴，蓋在樹林邊產量加倍' },
  forge: { n: '鐵匠鋪', d: '生產鐵，蓋在鐵礦邊產量加倍' },
  barracks: { n: '兵營', d: '可以在這裡練兵，練得更快，隊伍上限 +1' },
  tower: { n: '瞭望塔', d: '照得更遠，會射擊靠近的敵人，火也比較耐滅' },
  // 各陣營專屬，最多兩座
  shrine: { n: '薪火堂', d: '自己就是火源：和大篝火斷線了，它和接著它的據點照樣燒。隊伍上限 +1，蓋兩座也只加一次', fac: 'keep' },
  crypt: { n: '墓穴', d: '附近有隊伍倒下，不分敵我，都會免費爬起來一隊骷髏。隊伍上限 +1，蓋兩座也只加一次', fac: 'bone' },
  warcamp: { n: '戰營', d: '不用連線：隊伍走到哪個冷火堆旁都能蓋，還能就地練兵', fac: 'orc' },
};
// 據點升級：每座只能升一次、二選一，不能反悔。熄了、改用途、改建大燈塔就沒了。記在 s.up，施工（s.busy）完才生效
export const UPGRADE = {
  lumber: { saw: { n: '大鋸', d: '木柴產量多六成' }, cellar: { n: '柴窖', d: '火更難滅，斷了線也照樣產木柴，撐三倍久' } },
  forge: { bellows: { n: '大風箱', d: '鐵產量多六成' }, armory: { n: '補甲棚', d: '停在旁邊的隊伍，回血快三倍' } },
  barracks: { drill: { n: '練兵場', d: '這裡練兵再快一倍' }, veteran: { n: '老兵營', d: '這裡練出來的隊伍，血多兩成' } },
  tower: { ballista: { n: '強弩', d: '射得更遠、更痛' }, lens: { n: '高燈', d: '火光照得更遠，領土更大' } },
};
export const UP_COST = { wood: 40, iron: 20 }, UP_T = 10, MEND_R = 9;
export const up = (s, k) => s.up === k && s.busy <= 0; // 這座有這個升級，而且蓋好了
// ---- 兵種進化：佔住鐵礦、蓋鐵匠鋪，就能讓一種兵進化。一座鐵礦撐一種，鐵礦丟了，最晚進化的那種先變回原樣，搶回來就恢復 ----
export const EVO_COST = 200, EVO_AGE = 1, EVO = {
  shield: { tall: { n: '大盾', d: '塔射過來只痛一半' }, spike: { n: '刺盾', d: '靠近打他們的人，自己也會痛' } },
  bow: { fire: { n: '火箭', d: '站遠一點就能滅火，也滅得更快' }, multi: { n: '連弩', d: '一次射兩隊敵人' } },
  axe: { ram: { n: '破城槌', d: '拆牆快一倍，滅火也快一倍' }, whirl: { n: '雙刃斧', d: '一斧砍下去，旁邊的敵人也會痛' } },
};
const TALL = .5, SPIKE = .3, FIRE_R = 7.5, FIRE_Q = 6, MULTI = .5, RAM_Q = 8, WHIRL = .35, WHIRL_R = 3.5;
export const isMine = s => s.type === 'forge' && s.land === 'iron';
export const mines = (S, own) => S.sites.filter(s => s.own === own && isMine(s) && s.linked && s.fire > 0 && (s.busy <= 0 || s.up)).length; // 升級風箱時照樣撐著
const evoL = (S, own) => S.side[own].evo || [];
export const evoOf = (S, own, k) => { const L = evoL(S, own), i = L.findIndex(e => e.k === k); return i < 0 ? null : { ...L[i], on: i < mines(S, own) }; }; // on＝鐵礦還撐得住，有效果
export const canEvolve = (S, own, k) => { const p = S.side[own]; return Object.hasOwn(EVO, k) && !evoL(S, own).some(e => e.k === k) && p.age >= EVO_AGE && p.iron >= EVO_COST && mines(S, own) > evoL(S, own).length; };
export function evolve(S, own, k, o) { if (!canEvolve(S, own, k) || !Object.hasOwn(EVO[k], o)) return false; const p = S.side[own]; p.iron -= EVO_COST; (p.evo ||= []).push({ k, o }); form(S); say(S, 'evolve', { own, k, o }); return true; }
// 每一步先算好兩邊現在有效的進化，打架和畫面都看這個。S.form[own] = { shield: 'tall', … }
function form(S) { const was = S.form; S.form = [0, 1].map(own => Object.fromEntries(evoL(S, own).slice(0, mines(S, own)).map(e => [e.k, e.o]))); return was; }
export const look = (S, q) => S.form?.[q.own]?.[q.k] || q.k; // 這一隊現在的樣子：原本的兵種，或進化後的代號
const evo = (S, q, o) => S.form?.[q.own]?.[q.k] === o;
export const POST_MAX = 2, CRYPT_R = 24, CRYPT_CD = 20, CAMP_R = 9;
// 大燈塔：由瞭望塔改建，點亮後守住一段時間就贏
export const BEACON = { n: '大燈塔', wood: 110, iron: 110, ember: 60, age: 2, time: 25, hold: 170 };
// 一座一條線：每座據點只從一座鄰居接火（s.par），切掉上游，後面整串都斷。斷線 REWIRE 秒後，旁邊有亮著的自己人就自動改接
export const REWIRE = 25, DARK_T = 40, WEAK = .3; // DARK_T：斷線後多久燒完；WEAK：最近的據點斷線時，隊伍少打三成、多挨三成
export const SHELTER = 6; // 熄火隊旁邊這麼近有別隊，敵兵就先打別隊
export const TALK_T = 3, TALK_COST = 12, CAP_T = 28; // 勸降：要站在旁邊幾秒、花多少餘燼、對方會等多久
export const UNIT = {
  shield: { n: '盾兵', d: '擋得住弩箭，怕巨斧', hp: 170, dps: 8, range: 1.8, speed: 2.5, wood: 10, iron: 35, time: 11, beats: 'bow' },
  bow: { n: '弩手', d: '遠遠射倒巨斧，怕盾兵', hp: 95, dps: 10.5, range: 7, speed: 2.7, wood: 20, iron: 30, time: 11, beats: 'axe' },
  axe: { n: '巨斧', d: '劈開盾兵，怕弩箭', hp: 130, dps: 12, range: 1.9, speed: 2.7, wood: 10, iron: 40, time: 12, beats: 'shield' },
  snuff: { n: '熄火隊', d: '滅火比別隊快將近三倍；走得慢、很脆弱，旁邊有別隊就會幫他們擋', hp: 100, dps: 3, range: 3, speed: 2.2, wood: 20, iron: 35, time: 13, quench: 11 },
};
// 英雄：每邊一位，開場就在，不占隊伍上限；倒下後過一陣子在大篝火旁回來。專屬招式由他施放，所以他倒下時不能用
for (const [f, h] of Object.entries({
  keep: { n: '燭婆婆', d: '她站在哪座據點旁，那座就幾乎滅不掉', call: '守住連成一片的火', hp: 460, dps: 14, range: 2.2, speed: 2.8 },
  bone: { n: '無燈王', d: '走到敵人據點旁就把火吸走，滅得很快', call: '走過去，把他們的火吸光', hp: 350, dps: 13, range: 2.2, speed: 2.9 },
  orc: { n: '裂山', d: '一槌打一群，旁邊的敵人全部受傷', call: '不等了，從前線打過去', hp: 450, dps: 17, range: 2.3, speed: 2.9 },
})) UNIT['h' + f] = { ...h, hero: f, wood: 0, iron: 0, time: 1 };
export const TROOPS = Object.keys(UNIT).filter(k => !UNIT[k].hero), HERO_BACK = 45, WARD_R = 9, DRAIN_R = 8;
export const isHero = q => !!UNIT[q.k].hero, hero = (S, own) => S.squads.find(q => q.own === own && q.hp > 0 && isHero(q));
export const AGE = [
  { n: '橙火', cost: 0 },
  { n: '藍焰', cost: 45, opts: { long: ['長明', '火更耐滅，長夜裡幾乎不縮小'], temper: ['淬火', '所有隊伍的攻擊提高四分之一'] } },
  { n: '白焰', cost: 100, opts: { blaze: ['燎原', '每一座據點都會灼傷走進火光的敵人'], heir: ['薪傳', '練兵便宜四成、快一倍，隊伍上限 +2'] } },
];
export const GROW_T = 24; // 升級時火變暗的時間
export const TRAIT = {
  hot: { n: '衝動', d: '打得兇，但會追過頭' },
  careful: { n: '謹慎', d: '快撐不住時會自己退回火邊，駐守和打大篝火時不會' },
  kind: { n: '護短', d: '看到隊友被打會跑去幫忙' },
  lead: { n: '英雄', d: '全軍的招式由他施放' },
  greedy: { n: '愛撿', d: '看到地上的餘燼就想撿，撿得也比較多' },
};
const NAMES = ['阿燧', '小灰', '老秦', '柚子', '鐵蘭', '石頭', '半夏', '大寶', '青禾', '麻雀', '長生', '阿桑', '火旺', '白露', '七郎', '豆芽', '阿嶽', '冬至'];
const ORCS = ['大牙', '裂嘴', '石拳', '黑鬃', '斷角', '血鼻', '獨眼', '野火', '鐵肚', '狼吼', '爛斧', '紅疤'];
const BONES = ['碎顎', '空眼', '九指', '枯枝', '啞鈴', '斷釘', '白灰', '長影', '無面', '冷鍋', '裂盔', '老骨'];

export const FIRST_NIGHT = 150, DAY = 125, NIGHT = 32, WARN = 12;
export const BUILD_T = 7, FADE = 540, late = S => S.map < 100 ? 200 : 0; // late：大地圖走得遠，後期的事都晚一點發生（舊的小地圖照舊）
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const site = (S, id) => S.sites[S.idx[id]];
export const squad = (S, id) => S.squads.find(q => q.id === id);
const rnd = S => { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; };
const say = (S, t, o = {}) => S.ev.push({ t, at: S.t, ...o }); // 給畫面、聲音和遊玩紀錄用的事件

export function newGame(seed = 1, diff = 1, o = {}) {
  const map = o.map || 0, fac = o.fac || ['keep', 'bone']; useMap(map); const [rx, rz] = mapOf(map).relic;
  const S = {
    v: 3, pvp: !!o.pvp, map, fac, caps: [], seed: seed >>> 0, t: 0, diff, over: null, nid: 1, ev: [], cyc: { night: false, next: FIRST_NIGHT, n: 0, warned: false }, uses: [[], []],
    sites: SITES.map(s => ({ id: s.id, x: s.x, z: s.z, land: s.land, own: -1, type: null, fire: 0, linked: false, par: null, cutT: 0, busy: 0, hurt: 0, loot: s.land === 'ruin' ? 25 : 0, queue: [], cd: 0 })),
    idx: Object.fromEntries(SITES.map((s, i) => [s.id, i])),
    squads: [], workers: [], piles: [], shadows: [], shots: [], walls: [], wrev: 0,
    relics: [{ id: 'r1', x: rx, z: rz, by: 0, home: -1 }, { id: 'r2', x: -rx, z: -rz, by: 0, home: -1 }],
    side: [0, 1].map(() => ({ wood: 130, iron: 80, ember: 0, age: 0, opts: [], grow: 0, stat: { kill: 0, lost: 0, lit: 0, out: 0, ember: 0, cut: 0, turn: 0 } })),
  };
  for (const [id, own] of [['h', 0], ['H', 1]]) { const s = site(S, id); s.own = own; s.type = 'home'; s.fire = fireMax(S, s); s.linked = true; }
  for (const own of [0, 1]) opening(S, own);
  for (const s of S.sites) if (s.own >= 0 && s.type !== 'home' && NEI[s.id].includes(homeId(s.own))) s.par = homeId(s.own);
  relink(S); for (const h of ['h', 'H']) { const s = site(S, h); s.fire = fireMax(S, s); }
  return S;
}

// 三族開局就不一樣：守火人先有兩座連好的據點、骷髏人多、獸人已經在前線紮營
function opening(S, own) {
  const id = c => own ? c.toUpperCase() : c, f = S.fac[own], h = homeId(own), post = (s, type) => Object.assign(s, { own, type, fire: 100, linked: true });
  if (f === 'keep') for (const c of ['a', 'b']) { const s = site(S, id(c)); post(s, s.land === 'wood' ? 'lumber' : 'forge'); }
  const at = f === 'orc' ? id('f') : h; if (f === 'orc') post(site(S, at), 'warcamp');
  for (const k of { keep: ['shield', 'bow'], bone: ['shield', 'bow', 'axe', 'snuff'], orc: ['shield', 'axe'] }[f]) spawn(S, own, k, at);
  callHero(S, own, at);
}
function callHero(S, own, at) { const k = 'h' + S.fac[own], s = site(S, at), q = spawn(S, own, k, at); Object.assign(q, { name: UNIT[k].n, trait: 'lead', x: s.x + (own ? -1 : 1) * 5.5, z: s.z + (own ? 1 : -1) * 3.5, face: 0, slot: 3 }); S.side[own].back = 0; return q; }

// 舊存檔（只有一張地圖、固定守火人對骷髏）補上新欄位；不認得的回傳 null
export function restore(S) {
  if (!S || S.over) return null;
  if (S.v === 1) { Object.assign(S, { v: 2, map: 0, fac: ['keep', 'bone'], caps: [] }); for (const q of S.squads) q.fac = S.fac[q.own]; for (const p of S.side) p.stat.turn = 0; }
  if (S.v === 2) { S.map += 100; S.v = 3; } // 舊的小地圖
  if (S.v !== 3 || !mapOf(S.map)) return null; useMap(S.map); S.walls ||= []; S.wrev ||= 0; if (!S.sites.some(s => s.par)) for (const own of [0, 1]) { const L = [homeId(own)]; for (const id of L) for (const n of NEI[id]) { const s = site(S, n); if (s.own === own && !L.includes(n)) { s.par = id; L.push(n); } } } // 0.27 以前的存檔還沒有記從哪座接火
  for (const own of [0, 1]) if (!hero(S, own) && !S.side[own].back) callHero(S, own, homeId(own)); return S;
}

// ---------- 查詢 ----------
export const postName = s => s.type === 'home' ? '大篝火' : s.type === 'beacon' ? BEACON.n : s.type ? POST[s.type].n + (s.up && s.busy <= 0 ? '・' + UPGRADE[s.type][s.up].n : '') : LAND[s.land];
export const beacon = (S, own) => S.sites.find(s => s.own === own && s.type === 'beacon');
export const has = (S, own, o) => S.side[own].opts.includes(o);
export const homeId = own => own ? 'H' : 'h';
// 大篝火靠連著的據點供養：外面的據點斷得越多，它越容易被滅
export function fireMax(S, s) {
  let b = s.type === 'home' ? (S.map < 100 ? 200 : 100) + 32 * S.sites.filter(o => o.own === s.own && o.linked && !o.solo && o.fire > 0 && o.id !== s.id).length : s.type === 'beacon' ? 130 : s.type === 'tower' || s.type === 'shrine' ? 170 : s.type === 'warcamp' ? 90 : 115;
  if (s.type === 'home') b *= Math.max(0.12, 1 - Math.max(0, S.t - FADE - late(S)) / 420); // 拖太久，兩邊的大篝火都會越燒越弱
  if (up(s, 'cellar')) b *= 1.5;
  return Math.round(b * (1 + 0.12 * S.side[s.own].age) * (has(S, s.own, 'long') ? 1.35 : 1));
}
export function radius(S, s) { // 火光照多遠＝領土
  if (s.own < 0 || s.fire <= 0 || !s.linked) return 0; // 斷了線就照不亮，旁邊的隊伍也少了火光保護
  let r = s.type === 'home' ? 12 : s.type === 'beacon' ? 15 : s.type === 'tower' ? up(s, 'lens') ? 15 : 11 : 8;
  const p = S.side[s.own]; r *= 1 + 0.1 * p.age;
  if (p.grow > 0) r *= 0.55;
  if (power(S, 1 - s.own, 'bone')) r *= 0.5;
  if (S.cyc.night) r *= has(S, s.own, 'long') ? 0.92 : 0.6;
  return r * (0.55 + 0.45 * cl(s.fire / fireMax(S, s), 0, 1));
}
export const power = (S, own, fac) => S.fac[own] === fac && S.side[own].powT > 0; // 這個陣營的招式正在生效
export const canPower = (S, own) => { const p = S.side[own]; return !(p.powT > 0) && !(p.powCd > 0) && p.ember >= POW_COST && !!hero(S, own); };
export const inLight = (S, own, p) => S.sites.some(s => s.own === own && s.fire > 0 && dist(s, p) < radius(S, s)) || (power(S, own, 'orc') && S.squads.some(q => q.own === own && q.hp > 0 && dist(q, p) < 7));
export const shining = (S, own) => { const b = beacon(S, own); return !!b && b.busy <= 0 && b.linked && b.fire > 0; }; // 燈塔亮著＝看得到全地圖
// 地形：密林裡的隊伍要走到很近才看得到，被打或走進火光就會露出來；站在石陣上看得更遠、打得更痛
export const HIDE = 5, STONE = { dmg: 1.25, range: 2, sight: 13 };
export const inWoods = p => zone('woods', p), onStones = p => zone('stones', p);
export const seen = (S, own, e) => { if (inLight(S, own, e)) return true; const deep = e.k && inWoods(e) && S.t - (e.hurt ?? -9) > 2; return S.squads.some(o => o.own === own && o.hp > 0 && dist(o, e) < (deep ? HIDE : onStones(o) ? STONE.sight : 8.5)); };
export const visible = (S, q) => q.own === 0 || S.over || shining(S, 0) || seen(S, 0, q);
// 隊伍上限：佔的地盤越大，帶得動的隊伍越多，領先才有兵力可以拿去攻大篝火
export const CAP_MAX = 12, LAND_PER = 4, land = (S, own) => S.sites.filter(s => s.own === own && s.type !== 'home' && s.fire > 0 && s.linked).length;
// 守住就反攻：隊伍倒下後，那個位子至少要等 REFILL 秒才能再練；每隊都能滅火，每秒滅 ANY（熄火隊 11）；RUSH 秒內倒了兩隊以上就是空檔
// 收尾：外面連著的據點少於 FEW 座，每少一座就多等 SLOW 秒（英雄也一樣）；一座都不剩時，大篝火不會自己補回來
export const REFILL = 45, FEW = 5, SLOW = 18, ANY = 4, RUSH = 30;
export const refill = (S, own) => REFILL + SLOW * Math.max(0, FEW - land(S, own));
const fallen = (S, own, sec) => (S.side[own].dead || []).filter(t => S.t - t < sec);
export const capAll = (S, own) => Math.min(CAP_MAX, 4 + Math.floor(land(S, own) / LAND_PER) + S.sites.filter(s => s.own === own && s.type === 'barracks' && s.linked).length + (S.sites.some(s => s.own === own && (s.type === 'shrine' || s.type === 'crypt') && s.linked) ? 1 : 0) + (has(S, own, 'heir') ? 2 : 0));
export const waits = (S, own) => fallen(S, own, refill(S, own)).map(t => refill(S, own) - S.t + t).sort((a, b) => a - b); // 每個空位還要等幾秒
export const cap = (S, own) => capAll(S, own) - fallen(S, own, refill(S, own)).length;
export const chance = (S, own) => { const L = fallen(S, 1 - own, RUSH); return L.length >= 2 ? { n: L.length, left: RUSH - S.t + L[L.length - 2] } : null; }; // 對方剛倒兩隊以上：現在可以打，還剩幾秒
export const army = (S, own) => S.squads.filter(q => q.own === own && !isHero(q)).length + S.sites.reduce((n, s) => n + (s.own === own ? s.queue.length : 0), 0);
export const lit = (S, own) => S.sites.filter(s => s.own === own && s.fire > 0);
export const buildCost = (S, own) => 40 + 8 * (lit(S, own).length - 1 + S.workers.filter(w => w.own === own).length);
export const unitCost = (S, own, k) => { const m = has(S, own, 'heir') ? 0.6 : 1; return { wood: Math.round(UNIT[k].wood * m), iron: Math.round(UNIT[k].iron * m) }; };
export const members = q => isHero(q) ? 1 : Math.max(1, Math.ceil(q.hp / q.max * 4));
export const canLight = (S, own, s) => s.own < 0 && NEI[s.id].some(n => { const o = site(S, n); return o.own === own && o.linked && o.fire > 0 && !(o.solo && o.type === 'warcamp'); });
export const postsOf = (S, own) => Object.keys(POST).filter(k => !POST[k].fac || POST[k].fac === S.fac[own]);
export const postFull = (S, own, type) => !!POST[type].fac && S.sites.filter(s => s.own === own && s.type === type).length + S.workers.filter(w => w.own === own && w.type === type).length >= POST_MAX;
const camper = (S, own, s) => S.squads.filter(q => q.own === own && q.hp > 0 && dist(q, s) < CAMP_R && !blocked(q, s)).sort((a, b) => dist(a, s) - dist(b, s))[0];
export const canCamp = (S, own, s) => s.own < 0 && S.fac[own] === 'orc' && !!camper(S, own, s); // 獸人的隊伍在旁邊，就能直接蓋戰營
export const canPut = (S, own, s, type) => postsOf(S, own).includes(type) && !postFull(S, own, type) && (canLight(S, own, s) || (type === 'warcamp' && canCamp(S, own, s)));
export const ring = (S, s) => NEI[s.id].filter(n => { const o = site(S, n); return o.own === s.own && o.linked && (s.par === n || o.par === s.id); }).length >= 2; // 身上有兩條以上的線
export const netBonus = S => S.map < 100 ? 0.15 : 0.25; // 守火人的據點連著兩座以上時多產多少
export function income(S, own) {
  const r = { wood: 0, iron: 0, ember: 0 }, fac = S.fac[own];
  for (const s of lit(S, own)) {
    if (!s.linked && !up(s, 'cellar')) continue;
    const net = fac === 'orc' ? 0.8 : fac === 'keep' && s.type !== 'home' && ring(S, s) ? 1 + netBonus(S) : 1; // 陣營差別：守火人靠連線，獸人不太會生產
    if (s.type === 'home') { r.wood += 0.95; r.iron += 0.55; }
    if (s.type === 'lumber') r.wood += (s.land === 'wood' ? 1.1 : 0.5) * (up(s, 'saw') ? 1.6 : 1) * net;
    if (s.type === 'forge') r.iron += (s.land === 'iron' ? 1.0 : 0.45) * (up(s, 'bellows') ? 1.6 : 1) * net;
    if (s.land === 'ruin') r.ember += 0.12;
    if (s.type !== 'home') r.wood -= 0.07;
  }
  r.ember += 0.06 + S.relics.filter(x => x.home === own).length * 0.3;
  return r;
}
const fed = (o, from) => o.par === from; // o 的火是不是從 from 接過來的
// 如果這座熄了，後面會跟著斷掉幾座
export function behind(S, id) {
  const s = site(S, id); if (s.own < 0) return [];
  const seen = new Set(roots(S, s.own).filter(r => r !== id)), st = [...seen];
  while (st.length) { const x = st.pop(); for (const n of NEI[x]) { const o = site(S, n); if (n !== id && !seen.has(n) && o.own === s.own && o.fire > 0 && fed(o, x)) { seen.add(n); st.push(n); } } }
  return S.sites.filter(o => o.own === s.own && o.linked && o.id !== id && o.type !== 'warcamp' && !seen.has(o.id)).map(o => o.id);
}
// 火源：大篝火，還有守火人的薪火堂。戰營不是火源，只養得活自己
const roots = (S, own) => [homeId(own), ...S.sites.filter(s => s.own === own && s.type === 'shrine' && s.fire > 0 && s.busy <= 0).map(s => s.id)];
const reach = (S, own, from) => { const seen = new Set(from.filter(r => site(S, r).fire > 0)), st = [...seen]; while (st.length) { const x = st.pop(); for (const n of NEI[x]) { const o = site(S, n); if (!seen.has(n) && o.own === own && o.fire > 0 && fed(o, x)) { seen.add(n); st.push(n); } } } return seen; };
const depth = (S, s) => { let d = 0; for (let c = s; c && c.type !== 'home' && d < 30; d++) c = c.par && site(S, c.par); return d; }; // 離大篝火幾段
const pickPar = (S, s) => NEI[s.id].map(n => site(S, n)).filter(o => o.own === s.own && o.fire > 0 && o.linked && o.par !== s.id && !(o.solo && o.type === 'warcamp')).sort((a, b) => depth(S, a) - depth(S, b) || dist(a, s) - dist(b, s))[0]?.id || null; // 挑最靠近大篝火的接
function wires(S, dt) { // 還沒接線的接上；斷太久的改接
  let d = false; for (const s of S.sites) { if (s.own < 0 || s.type === 'home') { s.par = null; s.cutT = 0; continue; }
    if (s.linked && !(s.type === 'warcamp' && s.solo)) { s.cutT = 0; if (s.par) continue; } else s.cutT = (s.cutT || 0) + dt;
    if (s.par && s.cutT < REWIRE) continue; const n = pickPar(S, s); if (n && n !== s.par) { s.par = n; d = true; } } if (d) relink(S); }
function relink(S) {
  for (const own of [0, 1]) {
    const home = reach(S, own, [homeId(own)]), seen = reach(S, own, roots(S, own)); let cut = 0;
    for (const s of S.sites) if (s.own === own) { const l = seen.has(s.id) || (s.type === 'warcamp' && s.fire > 0); s.solo = l && !home.has(s.id); if (s.linked && !l && s.fire > 0) { cut++; say(S, 'cut', { own, id: s.id }); } if (!s.linked && l) say(S, 'relink', { own, id: s.id }); s.linked = l; }
    if (cut) S.side[1 - own].stat.cut += cut;
  }
}

// ---------- 指令（玩家和電腦用同一套） ----------
const pay = (p, w = 0, i = 0) => p.wood >= w && p.iron >= i && (p.wood -= w, p.iron -= i, true);
export function light(S, own, id, type) {
  const s = site(S, id);
  if (!canPut(S, own, s, type) || S.workers.some(w => w.own === own && w.to === id) || !pay(S.side[own], buildCost(S, own))) return false;
  const from = NEI[id].map(n => site(S, n)).filter(o => o.own === own && o.linked && o.fire > 0).sort((a, b) => dist(a, s) - dist(b, s))[0], camp = !canLight(S, own, s), at = camp ? camper(S, own, s) : from;
  S.workers.push({ id: S.nid++, own, x: at.x, z: at.z, to: id, type, camp, prog: 0, hp: 40 }); say(S, 'send', { own, id, type }); return true;
}
export function convert(S, own, id, type) {
  const s = site(S, id); if (s.own !== own || s.type === 'home' || s.type === 'beacon' || !postsOf(S, own).includes(type) || postFull(S, own, type) || s.type === type || s.busy > 0 || !pay(S.side[own], 40)) return false;
  const p = S.side[own]; for (const j of s.queue) { const c = unitCost(S, own, j.k); p.wood = Math.min(400, p.wood + c.wood); p.iron = Math.min(400, p.iron + c.iron); } // 還沒練好的退錢
  s.type = type; s.up = null; s.busy = 8; s.queue = []; s.fire = Math.min(s.fire, fireMax(S, s)); relink(S); say(S, 'convert', { own, id, type }); return true;
}
export const canUpgrade = (S, own, s) => s.own === own && !!UPGRADE[s.type] && !s.up && s.linked && s.fire > 0 && s.busy <= 0;
export function upgrade(S, own, id, k) {
  const s = site(S, id); if (!canUpgrade(S, own, s) || !Object.hasOwn(UPGRADE[s.type], k) || !pay(S.side[own], UP_COST.wood, UP_COST.iron)) return false;
  s.up = k; s.busy = UP_T; say(S, 'upgrade', { own, id, up: k }); return true;
}
// 受傷的隊伍該去哪座養傷：最近的，補甲棚多走一點也值得
export const mendAt = (L, q) => { const v = s => dist(s, q) - (up(s, 'armory') ? 14 : 0); return [...L].sort((a, b) => v(a) - v(b))[0]; };
// 大燈塔要蓋在地圖中段，才會變成兩邊都要搶的地方
export const contested = (S, b) => S.squads.some(q => q.own === 1 - b.own && dist(q, b) < 11); // 敵人靠近時停止倒數
export const midland = s => Math.abs(s.z) <= H / 3;
export const canBeacon = (S, own, s) => midland(s) && s.own === own && s.type === 'tower' && s.linked && s.busy <= 0 && S.side[own].age >= BEACON.age && !beacon(S, own);
export function raiseBeacon(S, own, id) {
  const s = site(S, id), p = S.side[own]; if (!canBeacon(S, own, s) || p.ember < BEACON.ember || !pay(p, BEACON.wood, BEACON.iron)) return false;
  p.ember -= BEACON.ember; s.type = 'beacon'; s.up = null; s.busy = BEACON.time; s.hold = 0; say(S, 'raiseb', { own, id }); return true;
}
export function train(S, own, id, k) {
  const s = site(S, id), c = unitCost(S, own, k);
  if (s.own !== own || !s.linked || s.busy > 0 || !TROOPS.includes(k) || !['home', 'barracks', 'warcamp'].includes(s.type) || s.queue.length >= 3 || army(S, own) >= cap(S, own) || !pay(S.side[own], c.wood, c.iron)) return false;
  s.queue.push({ k, t: 0 }); say(S, 'train', { own, id, k }); return true;
}
export function grow(S, own, opt) {
  const p = S.side[own], a = AGE[p.age + 1]; if (!a || p.grow > 0 || p.ember < a.cost || !a.opts[opt]) return false;
  p.ember -= a.cost; p.grow = GROW_T; p.next = opt; say(S, 'grow', { own, opt, age: p.age + 1 }); return true;
}
export function usePower(S, own) {
  const p = S.side[own], f = S.fac[own]; if (!canPower(S, own)) return false;
  p.ember -= POW_COST; p.powT = POWER[f].time; p.powCd = POW_CD;
  if (f === 'keep') for (const s of lit(S, own)) s.fire = Math.min(fireMax(S, s), s.fire + fireMax(S, s) * 0.5);
  const h = hero(S, own); say(S, 'power', { own, f, x: h.x, z: h.z }); return true;
}
// 打敵人的據點時每隊站不同的位置，熄火隊先挑。不然晚到的熄火隊會被先到的隊友擋在外面，搆不到火，就一直站著
function seats(S, own, L, id) {
  const used = new Set(S.squads.filter(q => q.own === own && q.hp > 0 && !L.includes(q) && q.to.site === id).map(q => q.slot)), M = new Map(); if (L.some(isHero)) used.add(4);
  for (const q of L) if (isHero(q)) M.set(q, 4); for (const q of [...L].sort((a, b) => (b.k === 'snuff') - (a.k === 'snuff'))) if (!M.has(q)) { let k = L.indexOf(q) + 1; if (used.has(k) || k > 8) k = [1, 2, 3, 4, 5, 6, 7, 8].find(j => !used.has(j)) || k; used.add(k); M.set(q, k); }
  return M;
}
// 出兵：to＝{site} 或 {x,z} 或 {relic} 或 {cap}（去勸降，或去接回自己人）
export function order(S, own, ids, to) {
  const L = S.squads.filter(q => q.own === own && ids.includes(q.id)); if (!L.length) return;
  const sp = Math.min(...L.map(q => UNIT[q.k].speed)), n = L.length;
  const seat = to.site && site(S, to.site).own === 1 - own ? seats(S, own, L, to.site) : null;
  L.forEach((q, i) => {
    q.to = to.site ? { site: to.site } : to.relic ? { relic: to.relic } : to.cap ? { cap: to.cap } : to.wall ? { wall: to.wall } : { x: cl(to.x, -W, W), z: cl(to.z, -H, H) };
    q.slot = isHero(q) && to.site ? 4 : n === 1 && !to.site ? 0 : i + 1; if (seat?.has(q)) q.slot = seat.get(q); q.sp = sp; q.obey = 5; q.mode = 'go'; q.rest = false;
  });
}

// 收回剛下的命令：L 是下令前記下來的樣子
export function recall(S, own, L) { for (const o of L) { const q = squad(S, o.id); if (q && q.own === own && !(o.to.cap && !S.caps.some(c => c.id === o.to.cap))) Object.assign(q, { to: o.to, slot: o.slot, sp: o.sp, obey: o.obey, mode: o.mode, rest: o.rest, tail: null, duty: o.duty ? { k: 'job', site: o.duty.site || null, t: S.t } : null, guard: o.guard ? { ...(o.guard.site ? { site: o.guard.site } : { x: cl(o.guard.x, -W, W), z: cl(o.guard.z, -H, H) }), slot: o.guard.slot, t: S.t } : null }); } }

// ---------- 模擬 ----------
const maxHp = (S, own, k, vet) => Math.round(UNIT[k].hp * (1 + 0.12 * S.side[own].age) * (vet ? 1.2 : 1));
function spawn(S, own, k, at, vet = false) { // vet＝老兵營練出來的
  const s = site(S, at), fac = S.fac[own], hp = maxHp(S, own, k, vet), pool = { keep: NAMES, bone: BONES, orc: ORCS }[fac], u = S.uses[own];
  let free = pool.filter(n => !u.includes(n)); if (!free.length) { S.uses[own] = S.squads.filter(q => q.own === own).map(q => q.name); free = pool.filter(n => !S.uses[own].includes(n)); }
  const name = free[Math.floor(rnd(S) * free.length)] || pool[0]; S.uses[own].push(name);
  const tr = k === 'snuff' ? ['careful', 'kind'] : ['hot', 'careful', 'kind', 'greedy'], d = own ? 1 : -1, a = rnd(S) * 2 - 1;
  const q = { id: S.nid++, own, fac, k, name, trait: tr[Math.floor(rnd(S) * tr.length)], x: s.x + a * 4, z: s.z + d * 4.5, hp, max: hp, to: { site: at }, slot: 1 + S.nid % 6, sp: UNIT[k].speed, mode: 'hold', cd: 0, obey: 0, rest: false, foe: 0, carry: null, face: own ? 0 : Math.PI, act: 'idle', kills: 0, chat: -99 };
  if (vet) q.vet = true; S.squads.push(q); return q;
}
const chat = (S, q, k) => { if (S.t - q.chat > 9) { q.chat = S.t; say(S, 'chat', { own: q.own, id: q.id, k }); } };
const goal = (S, q) => dry(spot(S, q)); // 目的地不會落在溝裡或山上
function spot(S, q) { // 據點旁依編號站開
  if (q.rest) { const s = site(S, q.rest); if (s && s.own === q.own && s.fire > 0) return { x: s.x + (q.slot % 3 - 1) * 2.4, z: s.z + (q.own ? -3.6 : 3.6) }; q.rest = false; }
  const t = q.to;
  if (t.relic) { const r = S.relics.find(r => r.id === t.relic); return { x: r.x, z: r.z }; }
  if (t.cap) { const c = S.caps.find(c => c.id === t.cap); if (c) return { x: c.x, z: c.z + 1 }; q.to = { x: q.x, z: q.z }; q.slot = 0; return q.to; }
  if (t.wall) { const w = S.walls.find(w => w.id === t.wall); if (w) return closest(w, q); q.to = { x: q.x, z: q.z }; q.slot = 0; q.mode = 'hold'; return q.to; } // 專程去拆的牆
  if (!t.site) { if (!q.slot) return t; const c = dry(t), p = { x: t.x + [0, 2.6, -2.6, 0, 2.6, -2.6, 0, 5][(q.slot - 1) % 8], z: t.z + (q.slot > 3 ? (q.own ? -2.6 : 2.6) : 0) }; return blocked(c, dry(p)) ? c : p; } // 同一隊人不要被溝分在兩岸
  const s = site(S, t.site), en = s.own === 1 - q.own, a = (q.own ? -Math.PI / 2 : Math.PI / 2) + [0, .75, -.75, 1.5, -1.5, 2.25, -2.25, 3.1][(q.slot - 1 + 8) % 8], r = q.k === 'snuff' && en ? 3.4 : s.type === 'home' ? 6 : q.k === 'bow' ? 5 : 4.2;
  return { x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r };
}
export const warded = (S, s) => S.fac[s.own] === 'keep' && S.squads.some(q => q.own === s.own && isHero(q) && q.hp > 0 && dist(q, s) < WARD_R);
const ward = (S, s) => (power(S, s.own, 'keep') ? 0.4 : 1) * (warded(S, s) ? 0.3 : 1); // 火被滅的速度
function hit(S, t, dmg, by) { // 傷害：自己的火光裡比較耐打
  if (t.k && inLight(S, t.own, t)) dmg *= power(S, t.own, 'keep') ? 0.5 : 0.72;
  if (t.weakd) dmg *= 1 + WEAK; if (by?.weakd) dmg *= 1 - WEAK;
  t.hp -= dmg; t.hurt = S.t; if (t.hp <= 0 && by && by.kills !== undefined) by.kills++;
}
function move(S, q, g, sp, dt) {
  const dx = g.x - q.x, dz = g.z - q.z, d = Math.hypot(dx, dz); if (d < 0.25) return true;
  const st = Math.min(d, sp * dt); q.x += dx / d * st; q.z += dz / d * st; q.face = Math.atan2(dx, dz); q.act = 'run'; return false;
}
function walk(S, q, g, sp, dt) { // 隊伍走路：遇到對方的牆會繞，或停下來拆
  if (inWoods(q)) sp *= 0.75; const n = nav(S, q, g); if (n.w) { hitWall(S, q, n.w, has(S, q.own, 'temper') ? 1.25 : 1); return false; }
  const done = move(S, q, n.p, sp, dt); return done && n.p === g;
}
// 玩家派一群人去打時，熄火隊走在同行的人後面，等他們到了才上前。同行的人都倒下或改派了就不等
const trailing = (S, q, s) => { if (!q.tail || s.own !== 1 - q.own) return false; const L = S.squads.filter(o => q.tail.includes(o.id) && o.own === q.own && o.hp > 0 && !o.rest && o.to.site === s.id); if (!L.length) return false; const d = Math.min(...L.map(o => dist(o, s))); return d > 9 && dist(q, s) < d + 5; };
export function step(S, dt) {
  if (S.over) return; S.t += dt;
  const before = form(S); if (before) for (const own of [0, 1]) for (const { k, o } of evoL(S, own)) if (!before[own][k] !== !S.form[own][k]) say(S, 'evoturn', { own, k, o, on: !!S.form[own][k] });
  const c = S.cyc;
  // --- 日夜 ---
  if (!c.night && !c.warned && S.t > c.next - WARN) { c.warned = true; say(S, 'dusk'); }
  if (S.t >= c.next) {
    c.night = !c.night; c.warned = false;
    if (c.night) { c.n++; c.next = S.t + NIGHT + c.n * 2; c.left = 2 + c.n; c.sp = 1; say(S, 'night', { n: c.n }); }
    else { c.next = S.t + DAY; S.shadows = []; say(S, 'dawn', { n: c.n }); }
  }
  if (c.night && c.left > 0 && (c.sp -= dt) <= 0) { // 黑影挑最落單的據點（兩邊各來一隻）；拖太久以後也會來啃大篝火
    c.left--; c.sp = 3.2;
    for (const own of [0, 1]) {
      const L = lit(S, own).filter(s => S.faded && c.left % 2 ? s.type === 'home' : s.type !== 'home').map(s => ({ s, w: S.squads.filter(q => q.own === own && dist(q, s) < 8).length * 3 + NEI[s.id].filter(n => site(S, n).own === own).length + (s.type === 'tower' ? 2 : 0) + rnd(S) })).sort((a, b) => a.w - b.w); const bc = beacon(S, own); if (bc && c.left % 2) L.unshift({ s: bc }); // 燈塔太亮，黑影會被引過來
      if (!L.length) continue; const s = L[0].s, a = rnd(S) * 6.28, hp = 60 + 14 * c.n;
      S.shadows.push({ id: S.nid++, own: 2, x: cl(s.x + Math.cos(a) * 11, -W, W), z: cl(s.z + Math.sin(a) * 11, -H, H), to: s.id, hp, max: hp, face: 0, act: 'run', cd: 0 });
    }
  }
  if (S.t > FADE + late(S) && !S.faded) { S.faded = true; say(S, 'fade'); }
  // --- 陣營：收入、升級 ---
  for (const own of [0, 1]) {
    const bc = beacon(S, own); if (bc && shining(S, own)) { if (!bc.hold) say(S, 'shine', { own, id: bc.id }); if (!contested(S, bc)) bc.hold += dt; if (bc.hold >= BEACON.hold) { S.over = { win: own, t: S.t, by: 'beacon' }; say(S, 'over', { win: own }); return; } }
    const p = S.side[own], r = income(S, own), k = own && !S.pvp ? [0.45, 0.74, 1.35][S.diff] + (S.map % 100 ? 0.08 : 0) : 1;
    p.wood = cl(p.wood + r.wood * (r.wood > 0 ? k : 1) * dt, 0, 400); p.iron = cl(p.iron + r.iron * k * dt, 0, 400); p.ember = cl(p.ember + r.ember * k * dt, 0, 300);
    if (p.back > 0 && (p.back -= dt) <= 0) { const q = callHero(S, own, homeId(own)); say(S, 'hero', { own, id: q.id }); }
    if (p.powT > 0) p.powT -= dt; else if (p.powCd > 0) p.powCd -= dt;
    if (p.grow > 0 && (p.grow -= dt) <= 0) { p.grow = 0; p.age++; p.opts.push(p.next); for (const q of S.squads) if (q.own === own) { const m = maxHp(S, own, q.k, q.vet); q.hp += m - q.max; q.max = m; } for (const s of lit(S, own)) s.fire = Math.min(fireMax(S, s), s.fire + 40); say(S, 'age', { own, age: p.age, opt: p.next }); }
  }
  // --- 據點 ---
  let dirty = false;
  for (const s of S.sites) {
    if (s.own < 0) continue; const p = S.side[s.own], mx = fireMax(S, s);
    if (s.busy > 0 && (s.busy -= dt) <= 0) { if (s.type === 'shrine') dirty = true; if (s.up) say(S, 'upgraded', { own: s.own, id: s.id }); }
    if (!s.linked) s.fire -= mx / (DARK_T * (up(s, 'cellar') ? 3 : 1)) * dt; // 斷了線，火自己會慢慢熄
    else if (S.t - s.hurt > 4 && !(s.type === 'home' && !land(S, s.own))) s.fire = Math.min(mx, s.fire + (p.wood > 0 ? 3 : -1.5) * dt);
    s.fire = Math.min(s.fire, mx);
    if (s.linked && s.queue.length && s.busy <= 0) {
      const j = s.queue[0]; j.t += dt * (up(s, 'drill') ? 3 : s.type === 'barracks' ? 1.5 : 1) * (has(S, s.own, 'heir') ? 2 : 1);
      if (j.t >= UNIT[j.k].time) { s.queue.shift(); const q = spawn(S, s.own, j.k, s.id, up(s, 'veteran')); say(S, 'born', { own: s.own, id: q.id, at2: s.id }); }
    }
    const shoot = s.type === 'home' ? [11, 10] : (s.type === 'tower' || s.type === 'beacon') && s.busy <= 0 ? up(s, 'ballista') ? [18, 14] : [13, 11] : has(S, s.own, 'blaze') ? [7, 7] : null;
    if (shoot && power(S, 1 - s.own, 'bone')) shoot[1] *= 0.6;
    if (shoot && (s.cd -= dt) <= 0) {
      const t = [...S.squads, ...S.shadows, ...S.workers].filter(e => e.own !== s.own && dist(e, s) < shoot[1]).sort((a, b) => (a.k === 'snuff') - (b.k === 'snuff') || dist(a, s) - dist(b, s))[0]; // 前排擋火：射程內有別人就先打別人，最後才打熄火隊
      s.cd = 1; if (t) { hit(S, t, shoot[0] * (evo(S, t, 'tall') ? TALL : 1)); S.shots.push({ x: s.x, z: s.z, y: 4.5, id: t.id, own: s.own }); }
    }
    if (s.fire <= 0) {
      dirty = true; const own = s.own, by = 1 - own; say(S, 'out', { own, id: s.id, type: s.type, dark: !!s.dark }); S.side[own].stat.out++; if (S.fac[by] === 'orc' && !s.dark && S.t - s.hurt < 5) { const p = S.side[by]; p.wood += 50; p.iron += 50; p.ember += 10; say(S, 'loot2', { own: by, id: s.id }); } s.dark = false;
      if (s.type === 'home') { S.over = { win: by, t: S.t }; say(S, 'over', { win: by }); return; }
      S.piles.push({ id: S.nid++, x: s.x, z: s.z + 2.5, n: 10, t: S.t }); Object.assign(s, { own: -1, type: null, up: null, par: null, cutT: 0, fire: 0, linked: false, solo: false, queue: [], busy: 0 });
    }
  }
  // --- 點火人 ---
  for (const w of S.workers) {
    const s = site(S, w.to);
    if (s.own >= 0 || !(w.camp || canLight(S, w.own, s))) { w.hp = 0; S.side[w.own].wood += 25; say(S, 'giveup', { own: w.own, id: w.to }); continue; }
    if (S.squads.some(q => q.own !== w.own && dist(q, s) < 5) && dist(w, s) < 8) { w.act = 'idle'; continue; } // 有敵人就先等著
    if (dist(w, s) > 2.2) move(S, w, s, 3.1, dt);
    else { w.act = 'work'; w.prog += dt; if (w.prog >= BUILD_T) { Object.assign(s, { own: w.own, type: w.type, up: null, par: pickPar(S, { ...s, own: w.own, par: null }), cutT: 0, fire: 40, linked: true, solo: false, rise: 0, busy: 0, hurt: -9, queue: [] }); w.hp = 0; w.done = true; dirty = true; const p = S.side[w.own]; p.stat.lit++; if (s.loot) { p.ember += s.loot; p.stat.ember += s.loot; say(S, 'loot', { own: w.own, id: s.id, n: s.loot }); s.loot = 0; } say(S, 'lit', { own: w.own, id: s.id, type: w.type }); } }
  }
  // --- 隊伍 ---
  for (const q of S.squads) { let n = null, d = 20; for (const s of S.sites) if (s.own === q.own && s.fire > 0) { const k = dist(s, q); if (k < d) { d = k; n = s; } } q.weakd = !!n && !n.linked; } // 最近的據點斷線了
  const was = new Map();
  for (const q of S.squads) {
    if (q.hp <= 0) continue; if (S.walls.length) was.set(q, { ...q }); const U = UNIT[q.k], tr = q.trait; q.act = 'idle'; q.obey -= dt; q.cd -= dt; q.foe = 0; const rg = U.range + (q.k === 'bow' && onStones(q) ? STONE.range : 0);
    const foes = [...S.squads.filter(e => e.own === 1 - q.own && e.hp > 0), ...S.workers.filter(e => e.own === 1 - q.own), ...(S.shadows)];
    let near = null, nd = 1e9, nk = 1e9; for (const e of foes) { const d = dist(e, q), k = d + (e.k === 'snuff' ? SHELTER : 0); if (k < nk && !(d < 20 && (blocked(q, e, d <= rg) || (d > HIDE && e.k && inWoods(e) && !seen(S, q.own, e)) || (S.walls.length && d > rg && parted(S, q, e))))) { nd = d; nk = k; near = e; } } // 前排擋火：挑對手時把熄火隊當成遠一點，旁邊有別隊就先打別隊
    const g = goal(S, q), gd = dist(q, g);
    let sp = q.mode === 'go' ? Math.min(q.sp, U.speed) : U.speed; if (q.carry) sp *= 0.75;
    if (S.fac[q.own] === 'bone' && !inLight(S, 0, q) && !inLight(S, 1, q)) sp *= power(S, q.own, 'bone') ? 1.4 : 1.15; // 骷髏在暗處走得快
    if (power(S, q.own, 'orc')) sp *= 1.15;
    // 無燈王：旁邊的敵方據點會被他吸走火，邊打邊吸
    q.drain = null; if (q.k === 'hbone') { const s = S.sites.filter(s => s.own === 1 - q.own && s.fire > 0 && dist(s, q) < DRAIN_R).sort((a, b) => dist(a, q) - dist(b, q))[0]; if (s) { s.fire -= (s.type === 'home' ? 2.2 : 3.2) * ward(S, s) * dt; if (S.t - s.hurt > 6) say(S, 'drain', { own: s.own, id: s.id }); s.hurt = S.t; s.dark = false; q.drain = s.id; } }
    // 休息：在自己的火邊回血
    if (nd > 7 && inLight(S, q.own, q)) q.hp = Math.min(q.max, q.hp + 3.2 * (q.hp < q.max && S.sites.some(s => s.own === q.own && s.fire > 0 && up(s, 'armory') && dist(s, q) < MEND_R) ? 3 : 1) * dt);
    if (q.rest) { if (q.hp >= q.max * 0.95) { q.rest = false; chat(S, q, 'back'); } else { if (walk(S, q, g, U.speed * 1.1, dt) && near && nd < rg) attack(S, q, near); continue; } }
    const post = q.guard && !q.duty; // 駐守：不追遠、不擅自離開（auto.js）
    const siege = q.to.site && site(S, q.to.site).type === 'home' && site(S, q.to.site).own !== q.own; // 派去打大篝火：謹慎的人也不會自己退
    if (tr === 'careful' && !post && !siege && q.obey <= 0 && q.hp < q.max * 0.35 && nd < 9) {
      const b = lit(S, q.own).filter(s => !S.squads.some(e => e.own !== q.own && dist(e, s) < 7)).sort((a, b) => dist(a, q) - dist(b, q))[0];
      if (b) { q.rest = b.id; chat(S, q, 'retreat'); continue; }
    }
    // 聖物
    if (q.carry) { const h = site(S, homeId(q.own)), r = S.relics.find(r => r.id === q.carry); if (near && nd < rg) attack(S, q, near); r.x = q.x; r.z = q.z; if (dist(q, h) < 6) { r.home = q.own; r.by = 0; q.carry = null; q.to = { site: h.id }; q.mode = 'hold'; say(S, 'relic', { own: q.own, id: q.id }); } else walk(S, q, h, sp, dt); continue; }
    if (q.to.relic) { const r = S.relics.find(r => r.id === q.to.relic); if (r.home >= 0 || r.by) { q.to = { x: q.x, z: q.z }; q.slot = 0; q.mode = 'hold'; } else if (dist(q, r) < 2 && nd > 6) { r.by = q.id; q.carry = r.id; say(S, 'carry', { own: q.own, id: q.id }); continue; } }
    // 勸降（對方的人）或接回（自己的人）
    if (q.to.cap) { const c = S.caps.find(c => c.id === q.to.cap); if (c && dist(q, c) < 2.6 && nd > 6) { q.act = 'talk'; q.face = Math.atan2(c.x - q.x, c.z - q.z); c.t = Math.max(c.t, 2); c.talk = (c.talk || 0) + dt; c.by = q.own; if (c.talk >= TALK_T) persuade(S, q, c); continue; } }
    // 熄火隊：到了敵人的據點就滅火
    if (U.quench && q.to.site) {
      const s = site(S, q.to.site);
      if (s.own === 1 - q.own && s.fire > 0 && dist(q, s) < 4.6) { const m = S.side[s.own].grow > 0 || s.type === 'beacon' ? 1.5 : 1; s.fire -= U.quench * m * ward(S, s) * dt * (0.4 + 0.6 * q.hp / q.max); if (S.t - s.hurt > 6) say(S, 'quench', { own: s.own, id: s.id }); s.hurt = S.t; s.dark = false; q.act = 'cast'; q.face = Math.atan2(s.x - q.x, s.z - q.z); q.mode = 'hold'; continue; }
      if (q.mode === 'go') { if (trailing(S, q, s)) continue; walk(S, q, g, sp, dt); if (gd < 0.6) q.mode = 'hold'; continue; }
    }
    // 打得到就打；追不追看個性
    const aggro = U.quench ? 3 : q.mode === 'go' && q.obey > 0 ? rg : tr === 'hot' ? 11 : Math.max(7.5, rg), leash = tr === 'hot' ? post ? 9 : 17 : 8.5;
    if (near && nd < aggro && (q.mode === 'go' || dist(near, g) < leash || (rg > U.range && nd <= rg))) {
      q.foe = near.id; if (tr === 'hot' && dist(near, g) > 9 && q.mode !== 'go') chat(S, q, 'chase');
      if (nd <= rg) attack(S, q, near); else walk(S, q, near, U.speed * (q.own === 1 || S.pvp ? 1 : 1.05), dt); continue;
    }
    // 一般隊伍到了敵人的據點、旁邊沒有敵人要打，就動手滅火，比熄火隊慢
    if (!U.quench && q.to.site) { const s = site(S, q.to.site); if (s.own === 1 - q.own && s.fire > 0 && (dist(q, s) < (evo(S, q, 'fire') ? FIRE_R : 5.5) || dist(q, s) < 7.5 && q.mode === 'hold') && !(S.walls.length && parted(S, q, s))) { s.fire -= (evo(S, q, 'fire') ? FIRE_Q : evo(S, q, 'ram') ? RAM_Q : ANY) * ward(S, s) * dt * (0.4 + 0.6 * q.hp / q.max); if (S.t - s.hurt > 6) say(S, 'quench', { own: s.own, id: s.id }); s.hurt = S.t; s.dark = false; q.act = 'hit'; q.face = Math.atan2(s.x - q.x, s.z - q.z); q.mode = 'hold'; continue; } }
    if (q.to.wall) { const w = S.walls.find(w => w.id === q.to.wall); if (w && w.own !== q.own && gd < Math.min(U.range, 5)) { hitWall(S, q, w, has(S, q.own, 'temper') ? 1.25 : 1); continue; } }
    if (tr === 'kind' && q.mode === 'hold' && q.obey <= 0) { // 去幫附近被打的隊友
      const f = S.squads.find(o => o.own === q.own && o !== q && S.t - (o.hurt ?? -9) < 1.5 && dist(o, q) < 15 && dist(o, q) > 5 && !(post && dist(o, g) > 9) && !blocked(o, q));
      if (f) { chat(S, q, 'help'); walk(S, q, f, U.speed, dt); continue; }
    }
    if (tr === 'greedy' && q.obey <= 0 && nd > 9) { const pl = S.piles.filter(p => dist(p, q) < 13 && !(post && dist(p, g) > 6) && !blocked(p, q)).sort((a, b) => dist(a, q) - dist(b, q))[0]; if (pl) { chat(S, q, 'greed'); walk(S, q, pl, U.speed, dt); continue; } }
    // 位子被先到的隊友站走了，就站在旁邊，不要一直在原地跑。單人的難度是照舊的走法調的，所以只改看起來的樣子，走法不動
    const crowd = gd < 5 && !blocked(q, g) && !q.to.relic && !q.to.cap && !q.to.wall && S.squads.some(o => o !== q && o.own === q.own && o.mode === 'hold' && dist(o, q) < 2.3 && dist(o, g) < gd && dist(o, g) < 2); if (S.pvp && crowd) { q.mode = 'hold'; continue; }
    if (walk(S, q, g, sp, dt) || gd < 0.5) q.mode = 'hold'; if (crowd && q.act === 'run') q.act = 'idle';
  }
  // --- 黑影：啃據點的火，也咬人 ---
  for (const m of S.shadows) {
    m.cd -= dt; m.act = 'run'; const s = site(S, m.to), q = S.squads.filter(q => S.fac[q.own] !== 'bone' || dist(q, m) < 2.5).sort((a, b) => dist(a, m) - dist(b, m))[0];
    if (q && dist(q, m) < 4) { m.face = Math.atan2(q.x - m.x, q.z - m.z); if (dist(q, m) > 1.8) move(S, m, q, 2.6, dt); else { m.act = 'hit'; if (m.cd <= 0) { m.cd = 1; hit(S, q, 7 + S.cyc.n); } } continue; }
    if (s.own < 0) { const n = S.sites.filter(o => o.own >= 0 && o.type !== 'home').sort((a, b) => dist(a, m) - dist(b, m))[0]; if (n) m.to = n.id; else m.hp = 0; continue; }
    if (dist(m, s) > 2.8) move(S, m, s, 2.6, dt); else { m.act = 'hit'; m.face = Math.atan2(s.x - m.x, s.z - m.z); s.fire -= (3.2 + S.cyc.n * 0.4) * ward(S, s) * dt; if (S.t - s.hurt > 6) say(S, 'gnaw', { own: s.own, id: s.id }); s.hurt = S.t; s.dark = true; }
  }
  // --- 隊伍之間不要疊在一起 ---
  const all = [...S.squads, ...S.shadows];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, m = a.own === b.own ? 2.1 : 1.3; if (d < m) { const k = (m - d) * 2 * dt / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
  for (const q of S.squads) { const p = dry(q); if (p !== q) { q.x = p.x; q.z = p.z; } } // 不能被擠進溝裡
  if (S.walls.length) { for (const q of S.squads) { const o = was.get(q); if (o && parted(S, o, q)) { q.x = o.x; q.z = o.z; } } wallStep(S, dt); } // 不能被擠過牆
  // --- 餘燼：沒有敵人在旁邊才撿得走；自己火光裡的會慢慢飄回家 ---
  for (const p of S.piles) {
    const L = S.squads.filter(q => q.hp > 0 && dist(q, p) < 3.4), o = L[0] && L.every(q => q.own === L[0].own) ? L[0] : null;
    if (o && S.t - p.t > 1) { const n = o.trait === 'greedy' ? Math.round(p.n * 1.5) : p.n; S.side[o.own].ember += n; S.side[o.own].stat.ember += n; say(S, 'pick', { own: o.own, id: o.id, n, x: p.x, z: p.z }); p.n = 0; }
    else if (S.t - p.t > 8 && !L.length) for (const own of [0, 1]) if (p.n && inLight(S, own, p)) { S.side[own].ember += p.n; S.side[own].stat.ember += p.n; say(S, 'pick', { own, n: p.n, x: p.x, z: p.z }); p.n = 0; }
    if (S.t - p.t > 90) p.n = 0;
  }
  S.piles = S.piles.filter(p => p.n > 0);
  // --- 倒下 ---
  for (const q of S.squads) if (q.hp <= 0) {
    const e = 1 - q.own; S.side[q.own].stat.lost++; if (!isHero(q)) S.side[q.own].dead = [...fallen(S, q.own, 180), S.t]; S.side[e].stat.kill++; say(S, 'die', { own: q.own, id: q.id, name: q.name, k: q.k, x: q.x, z: q.z });
    S.piles.push({ id: S.nid++, x: q.x, z: q.z, n: isHero(q) ? 15 : 7, t: S.t }); if (isHero(q)) S.side[q.own].back = refill(S, q.own);
    if (q.carry) { const r = S.relics.find(r => r.id === q.carry); r.by = 0; r.x = q.x; r.z = q.z; say(S, 'drop', { own: q.own }); }
    if (S.fac[e] === 'orc') { S.side[e].iron += 14; S.side[e].wood += 6; }
    // 有的隊長沒死，跪在原地等人來帶走
    if (!isHero(q) && S.squads.some(o => o.own === e && o.hp > 0 && dist(o, q) < 11) && rnd(S) < 0.45 && S.caps.length < 4) { const c = { id: S.nid++, own: q.own, fac: q.fac, k: q.k, name: q.name, trait: q.trait, x: q.x, z: q.z, t: CAP_T, talk: 0 }; S.caps.push(c); say(S, 'kneel', { own: q.own, cap: c.id, name: q.name, x: q.x, z: q.z }); }
    if (S.fac[e] === 'bone') { const n = S.squads.filter(o => o.own === e && o.hp > 0 && dist(o, q) < 9 && o.hp < o.max).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (n) { n.hp = Math.min(n.max, n.hp + n.max * 0.15); say(S, 'raise', { id: n.id, x: q.x, z: q.z }); } } // 骷髏把倒下的人補進隊伍
  }
  // 墓穴：附近有人倒下，就爬起來一隊
  const fell = S.squads.filter(q => q.hp <= 0); S.squads = S.squads.filter(q => q.hp > 0);
  for (const q of fell) for (const s of S.sites) if (s.type === 'crypt' && s.linked && s.busy <= 0 && !(s.rise > S.t) && dist(s, q) < CRYPT_R && army(S, s.own) < capAll(S, s.own)) { s.rise = S.t + CRYPT_CD; const n = spawn(S, s.own, q.k === 'snuff' || isHero(q) ? 'axe' : q.k, s.id); n.hp = Math.round(n.max * 0.6); say(S, 'rise', { own: s.own, id: n.id, at2: s.id }); break; }
  S.workers = S.workers.filter(w => { if (w.hp <= 0 && !w.done && site(S, w.to).own < 0 && (w.camp || canLight(S, w.own, site(S, w.to)))) say(S, 'wdie', { own: w.own, id: w.to }); return w.hp > 0; }); S.shadows = S.shadows.filter(m => m.hp > 0);
  for (const c of S.caps) { c.t -= dt; if (c.t <= 0) say(S, 'leave', { own: c.own, name: c.name }); } S.caps = S.caps.filter(c => c.t > 0);
  if (dirty) relink(S); wires(S, dt);
}
function persuade(S, q, c) { // 談成了：帶著原本的個性和本事換邊；隊伍滿了或餘燼不夠就只拿他身上的餘燼
  const p = S.side[q.own], same = c.own === q.own; q.to = { x: q.x, z: q.z }; q.slot = 0; q.mode = 'hold';
  S.caps = S.caps.filter(o => o !== c);
  if (army(S, q.own) >= capAll(S, q.own) || (!same && p.ember < TALK_COST)) { p.ember += 8; say(S, 'free', { own: q.own, name: c.name, x: c.x, z: c.z }); return; }
  if (!same) { p.ember -= TALK_COST; p.stat.turn++; }
  const n = spawn(S, q.own, c.k, homeId(q.own)); Object.assign(n, { name: c.name, trait: c.trait, fac: c.fac, x: c.x, z: c.z, hp: n.max * 0.55, to: { x: c.x, z: c.z }, slot: 0 }); say(S, 'turn', { own: q.own, id: n.id, same });
}
function attack(S, q, t) {
  q.act = 'hit'; q.foe = t.id; q.face = Math.atan2(t.x - q.x, t.z - q.z); if (q.cd > 0) return; q.cd = 1;
  const U = UNIT[q.k], p = S.side[q.own]; let d = U.dps * (0.5 + 0.5 * q.hp / q.max) * (has(S, q.own, 'temper') ? 1.25 : 1) * (q.trait === 'hot' ? 1.12 : 1) * (S.fac[q.own] === 'orc' && inLight(S, 1 - q.own, q) ? 1.2 : 1) * (1 + 0.06 * p.age) * (onStones(q) ? STONE.dmg : 1);
  if (t.k) d *= U.beats === t.k ? 1.75 : UNIT[t.k].beats === q.k ? 0.65 : 1;
  if (q.k === 'horc') { for (const o of [...S.squads, ...S.shadows]) if (o !== t && o.own !== q.own && o.hp > 0 && dist(o, t) < 4) hit(S, o, d * 0.35, q); say(S, 'smash', { own: q.own, x: t.x, z: t.z }); }
  const shot = o => S.shots.push({ from: q.id, x: q.x, z: q.z, y: 1.3, id: o.id, own: q.own, ...(evo(S, q, 'fire') ? { hot: 1 } : {}) });
  if (evo(S, q, 'whirl')) for (const o of [...S.squads, ...S.shadows]) if (o !== t && o.own !== q.own && o.hp > 0 && dist(o, t) < WHIRL_R) hit(S, o, d * WHIRL, q);
  if (evo(S, q, 'multi')) { const o = S.squads.filter(o => o !== t && o.own !== q.own && o.hp > 0 && dist(o, q) < U.range + 1).sort((a, b) => dist(a, q) - dist(b, q))[0]; if (o) { hit(S, o, d * MULTI, q); shot(o); } }
  if (t.k && q.k !== 'bow' && evo(S, t, 'spike')) hit(S, q, d * SPIKE, t);
  hit(S, t, d, q); if (q.k === 'bow') shot(t);
}
