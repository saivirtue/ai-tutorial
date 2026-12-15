// 卡牌戰鬥的規則（不碰畫面，方便模擬調難度）。
// 三個人站成一排（0＝前排、1＝中排、2＝後排）；敵人也站一排，0 最靠近你們。
// 每回合 3 點火力、抽 5 張。敵人頭上先寫好下一步要做什麼、打「哪個位置」——打的時候誰站在那裡，就是誰挨打。
// 站位就是牌：每張角色牌寫著能在哪幾排出、在哪一排更強。每回合可以免費換一次位置（之後每次 1 點火力）。
// 有的敵人會把人拉出來、推回去——站位會被打亂。
// 餘燼牌＝一個人：有名字、有一句他的記憶。可以「燒盡」：效果兩倍，這張牌這一趟就沒了。
// 誰倒下，他的牌就抽不到。葛倫倒下＝輸。

export const HERO = { gren: { n: '葛倫', hp: 36 }, al: { n: '阿爾', hp: 20 }, fia: { n: '菲雅', hp: 22 } };
export const POS = ['前排', '中排', '後排'];
const P3 = ['前', '中', '後'];

// at：能在哪幾排出（沒寫＝哪裡都行）；best：在這一排更強
// d(u)：說明（u＝升級過）；play(G, me, t, u, k)：k＝倍數（燒盡時 2）
// person：餘燼牌上的人 [名字, 一句記憶]
export const CARD = {
  chop: { who: 'gren', n: '劈砍', cost: 1, tg: 'none', at: [0, 1], best: 0, d: u => `砍最前面的敵人 ${6 + 3 * u} 點；前排 ${8 + 3 * u} 點`, play: (G, me, t, u, k) => hit(G, front(G), ((me.pos === 0 ? 8 : 6) + 3 * u) * k, me) },
  guard: { who: 'gren', n: '舉盾', cost: 1, tg: 'none', best: 0, d: u => `葛倫 ${5 + 3 * u} 點護盾；前排 ${8 + 3 * u} 點`, play: (G, me, t, u, k) => shield(G, me, ((me.pos === 0 ? 8 : 5) + 3 * u) * k) },
  stand: { who: 'gren', n: '擋在前面', cost: 1, tg: 'none', d: u => `葛倫走到前排、${4 + 2 * u} 點護盾；被換下去的人 3 點護盾`, play: (G, me, t, u, k) => { const o = G.party.find(p => p.pos === 0 && !p.dead); moveTo(G, me, 0); shield(G, me, (4 + 2 * u) * k); if (o && o !== me) shield(G, o, 3 * k); } },
  fireball: { who: 'al', n: '火球', cost: 1, tg: 'enemy', at: [1, 2], best: 2, d: u => `選一個敵人 ${5 + 2 * u} 點；後排再讓他燃燒 2`, play: (G, me, t, u, k) => { hit(G, t, (5 + 2 * u) * k, me); if (me.pos === 2) burn(G, t, 2 * k); } },
  ward: { who: 'al', n: '護火', cost: 1, tg: 'ally', d: u => `選一個人 ${6 + 3 * u} 點護盾`, play: (G, me, t, u, k) => shield(G, t, (6 + 3 * u) * k) },
  aim: { who: 'fia', n: '瞄準', cost: 1, tg: 'enemy', at: [1, 2], best: 2, d: u => `選一個敵人 ${4 + 2 * u} 點；後排 ${7 + 2 * u} 點`, play: (G, me, t, u, k) => hit(G, t, ((me.pos === 2 ? 7 : 4) + 2 * u) * k, me) },
  band: { who: 'fia', n: '繃帶', cost: 1, tg: 'ally', d: u => `選一個人回 ${6 + 3 * u} 點生命`, play: (G, me, t, u, k) => heal(G, t, (6 + 3 * u) * k) },
  knife: { who: 'fia', n: '短刀', cost: 0, tg: 'none', at: [0, 1], best: 0, d: u => `刺最前面的敵人 ${2 + 2 * u} 點；前排 ${4 + 2 * u} 點`, play: (G, me, t, u, k) => hit(G, front(G), ((me.pos === 0 ? 4 : 2) + 2 * u) * k, me) },
  // ↓ 餘燼（一個人）
  burnarrow: { who: 'fia', n: '火箭', cost: 1, tg: 'enemy', line: 'burn', at: [1, 2], person: ['莉娜', '我出發那天，在門口種了一排紅豆。不知道有沒有人幫我澆水。'], d: u => `${3 + u} 點，並讓他燃燒 ${3 + u}`, play: (G, me, t, u, k) => { hit(G, t, (3 + u) * k, me); burn(G, t, (3 + u) * k); } },
  leap: { who: 'al', n: '跳躍的火', cost: 2, tg: 'none', line: 'burn', at: [1, 2], person: ['老歐', '我烤的麵包，全村最硬。他們還是每天來買。'], d: u => `所有敵人各 ${3 + u} 點；正在燃燒的再多 3 點`, play: (G, me, t, u, k) => { for (const f of liveE(G)) hit(G, f, ((f.burn > 0 ? 6 : 3) + u) * k, me); } },
  stoke: { who: 'al', n: '搧火', cost: 1, tg: 'none', line: 'burn', person: ['布雷', '冬天最冷的那晚，我把最後一根柴給了隔壁。我不後悔。'], d: u => `每個正在燃燒的敵人，馬上受到等於燃燒的傷害${u ? '，燃燒 +1' : ''}`, play: (G, me, t, u, k) => { for (const f of liveE(G)) if (f.burn > 0) { hit(G, f, f.burn * k, me); if (u) f.burn++; } } },
  ashcoat: { who: 'al', n: '灰燼外衣', cost: 1, tg: 'none', line: 'guard', person: ['珊', '我女兒那年三歲。她以為我只是去河邊洗衣服。'], d: u => `三個人各 ${3 + 2 * u} 點護盾`, play: (G, me, t, u, k) => { for (const p of liveP(G)) shield(G, p, (3 + 2 * u) * k); } },
  bash: { who: 'gren', n: '盾撞', cost: 1, tg: 'none', line: 'guard', at: [0, 1], person: ['維克', '我是守門的。站在最前面，是我這輩子最會的事。'], d: u => `撞最前面的敵人，傷害＝葛倫現在的護盾${u ? ' +3' : ''}（至少 2，護盾不會少）`, play: (G, me, t, u, k) => hit(G, front(G), Math.max(2, me.sh + 3 * u) * k, me) },
  counter: { who: 'gren', n: '反擊架式', cost: 1, tg: 'none', line: 'guard', person: ['洛恩', '打鐵的時候要等。等鐵紅了，等它自己告訴你。'], d: u => `${6 + 2 * u} 點護盾；這一輪葛倫每被打一次，回砍對方 ${3 + u} 點`, play: (G, me, t, u, k) => { shield(G, me, (6 + 2 * u) * k); me.counter = (3 + u) * k; } },
  taunt: { who: 'gren', n: '挑釁', cost: 1, tg: 'none', line: 'pos', person: ['哈克', '酒館打架，我從來沒輸過。我只是不想讓別人去。'], d: u => `葛倫走到前排、${5 + 2 * u} 點護盾；這一輪敵人全部改打葛倫`, play: (G, me, t, u, k) => { moveTo(G, me, 0); shield(G, me, (5 + 2 * u) * k); G.taunt = true; } },
  chain: { who: 'gren', n: '鎖鏈', cost: 1, tg: 'enemy', line: 'pos', person: ['塔克', '磨坊的水車一天轉幾圈？我數過。數到一半，他們來敲門了。'], d: u => `把一個敵人拉到最前面，${3 + 2 * u} 點`, play: (G, me, t, u, k) => { G.foes.splice(G.foes.indexOf(t), 1); G.foes.unshift(t); G.ev.push(['pull', t]); hit(G, t, (3 + 2 * u) * k, me); } },
  cover: { who: 'fia', n: '掩護', cost: 0, tg: 'ally', line: 'pos', person: ['小雀', '我跑得最快。被選上的時候，大家都說：她一定跑得回來。'], d: u => `菲雅和一個人交換位置，往前站的那個得到 ${4 + 2 * u} 點護盾`, play: (G, me, t, u, k) => { if (t !== me) { [me.pos, t.pos] = [t.pos, me.pos]; G.ev.push(['swap', me, t]); } shield(G, me.pos < t.pos ? me : t, (4 + 2 * u) * k); } },
  volley: { who: 'fia', n: '連射', cost: 1, tg: 'none', at: [1, 2], person: ['伊妲', '我教村裡的孩子射箭。菲雅是最不聽話的那一個。'], d: u => `隨機射 ${3 + u} 箭，每箭 2 點`, play: (G, me, t, u, k) => { for (let i = 0; i < (3 + u) * k; i++) { const fs = liveE(G); if (fs.length) hit(G, fs[Math.floor(G.rng() * fs.length)], 2, me); } } },
  smelt: { who: 'gren', n: '熔鐵一擊', cost: 2, tg: 'none', at: [0, 1], person: ['蓋文', '我打的第一把刀，送給了葛倫。他說太重了。'], d: u => `砍最前面的敵人 ${13 + 4 * u} 點`, play: (G, me, t, u, k) => hit(G, front(G), (13 + 4 * u) * k, me) },
  circle: { who: 'al', n: '圍著火', cost: 1, tg: 'none', person: ['朵拉', '每年冬至，全村圍著火唱歌。我唱得最難聽，但最大聲。'], d: u => `三個人各回 ${4 + 2 * u} 點生命`, play: (G, me, t, u, k) => { for (const p of liveP(G)) heal(G, p, (4 + 2 * u) * k); } },
  breath: { who: 'any', n: '深呼吸', cost: 0, tg: 'none', person: ['奈爾', '下來之前，我在井邊坐了一整晚。星星很多。'], d: u => `抽 ${2 + u} 張牌`, play: (G, me, t, u, k) => draw(G, (2 + u) * k) },
  tinder: { who: 'any', n: '火種', cost: 0, tg: 'none', once: 1, person: ['一個很輕的聲音', '……還有人記得我叫什麼嗎？'], d: u => `火力 +${2 + u}（這場只能用一次）`, play: (G, me, t, u, k) => { G.energy += (2 + u) * k; } },
};
export const BASE_DECK = ['chop', 'chop', 'guard', 'stand', 'fireball', 'fireball', 'ward', 'aim', 'aim', 'band', 'knife'];
export const EMBERS = Object.keys(CARD).filter(k => CARD[k].person);
export const LINE = { burn: '🔥 燃燒', guard: '🛡 護盾', pos: '⇄ 站位' };
export const atText = C => C.at ? C.at.map(i => P3[i]).join('') + '排' : '';
// 撿餘燼：三選一。如果已經有某一條線的牌，至少一張是同一條線的（讓組合長得出來）
export function offerEmbers(R, n = 3) {
  const have = {}, own = new Set(R.deck.map(d => d.k || d)); for (const d of R.deck) { const l = CARD[d.k || d].line; if (l) have[l] = (have[l] || 0) + 1; }
  const pool = EMBERS.filter(k => !own.has(k) && !(R.burned || []).includes(k)).sort(() => R.rng() - 0.5), out = [], top = Object.keys(have).sort((a, b) => have[b] - have[a])[0];
  if (top) { const k = pool.find(k => CARD[k].line === top); if (k) out.push(k); }
  for (const k of pool) if (out.length < n && !out.includes(k)) out.push(k);
  return out.sort(() => R.rng() - 0.5);
}

// 敵人：每回合先決定下一步（intent），畫在頭上
// at：打哪裡（front 前排、back 後排、two 前兩個、low 血最少的人）；hook：把後排的人拉到前排；shove：把前排的人推到後排
export const FOE = {
  minion: { n: '骷髏', hp: 13, ai: () => ({ k: 'atk', at: 'front', v: 6 }) },
  archer: { n: '弓手', hp: 10, ai: () => ({ k: 'atk', at: 'back', v: 5 }) },
  shield: { n: '骨盾兵', hp: 15, ai: (G, f) => (f.turn % 2 ? { k: 'atk', at: 'front', v: 4 } : { k: 'guard', v: 5 }) },
  brute: { n: '重兵', hp: 26, ai: (G, f) => (f.turn % 2 ? { k: 'atk', at: 'two', v: 9 } : { k: 'wind' }) },
  shade: { n: '影子', hp: 12, ai: () => ({ k: 'atk', at: 'low', v: 6 }) },
  hook: { n: '鉤手', hp: 13, ai: (G, f) => (f.turn % 2 ? { k: 'atk', at: 'front', v: 5 } : { k: 'hook', v: 4 }) },
  captain: { n: '骷髏隊長', hp: 44, boss: 1, ai: (G, f) => [{ k: 'shove', v: 5 }, { k: 'atk', at: 'two', v: 8 }, { k: 'rally', v: 4 }][f.turn % 3] },
};
// 一趟的敵人：第一場固定、之後隨機；強敵和守門
export const POOL = { first: [['minion', 'archer']], fight: [['shield', 'minion', 'archer'], ['hook', 'minion', 'archer'], ['minion', 'shade', 'archer'], ['hook', 'shield', 'shade']],
  elite: [['brute', 'minion', 'archer'], ['brute', 'hook', 'shade']], gate: ['shield', 'captain', 'archer'] };

// ---------- 狀態 ----------
export function rngOf(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function newRun(seed = Date.now()) {
  const rng = rngOf(seed);
  return { rng, deck: BASE_DECK.map(k => ({ k })), hp: { gren: HERO.gren.hp, al: HERO.al.hp, fia: HERO.fia.hp }, order: ['gren', 'fia', 'al'], bonus: {}, burned: [], relic: {} };
}
export const mhpOf = (R, id) => HERO[id].hp + ((R.bonus && R.bonus[id]) || 0);
export function newFight(R, foes) {
  const G = { R, rng: R.rng, turn: 0, energy: 0, ev: [], done: null, swapFree: true, taunt: false, used: new Set(),
    party: R.order.map(id => ({ id, team: 'p', pos: 9, hp: R.hp[id], mhp: mhpOf(R, id), sh: 0, dead: R.hp[id] <= 0 })),
    foes: foes.map((k, i) => ({ id: k, uid: i, team: 'e', hp: FOE[k].hp, mhp: FOE[k].hp, sh: 0, burn: 0, turn: 0, dead: false })),
    draw: shuffle(R.deck.map((d, i) => ({ k: d.k, nm: d.nm, up: d.up || 0, ref: d, uid: i })).filter(c => CARD[c.k].who === 'any' || R.hp[CARD[c.k].who] > 0), R.rng), hand: [], disc: [] };
  G.party.filter(p => !p.dead).forEach((p, i) => { p.pos = i; });
  for (const f of G.foes) f.intent = FOE[f.id].ai(G, f);
  startTurn(G); return G;
}
export const liveP = G => G.party.filter(p => !p.dead).sort((a, b) => a.pos - b.pos);
export const liveE = G => G.foes.filter(f => !f.dead);
export const front = G => liveE(G)[0];
const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ownerUp = (G, k) => { const w = CARD[k].who; return w === 'any' || G.party.some(p => p.id === w && !p.dead); };
export function draw(G, n) {
  for (let i = 0; i < n; i++) {
    if (!G.draw.length) { if (!G.disc.length) break; G.draw = shuffle(G.disc, G.rng); G.disc = []; }
    const c = G.draw.pop(); if (!ownerUp(G, c.k) || (CARD[c.k].once && G.used.has(c.uid))) { i--; continue; } G.hand.push(c);
  }
}
function startTurn(G) {
  G.turn++; G.energy = 3 + (G.turn === 1 && G.R.relic.lamp ? 1 : 0); G.swapFree = true; G.taunt = false;
  for (const p of G.party) { p.sh = 0; p.counter = 0; }
  draw(G, 5 + (G.turn === 1 && G.R.relic.chalk ? 1 : 0)); G.ev.push(['turn', G.turn]);
}
// 能不能出：回傳 null（可以）或原因
export function why(G, c) {
  const C = CARD[c.k], me = C.who === 'any' ? null : G.party.find(p => p.id === C.who);
  if (me && me.dead) return '倒下了';
  if (C.cost > G.energy) return '火力不夠';
  if (me && C.at && !C.at.includes(me.pos)) return `${HERO[me.id].n}要站在${atText(C)}`;
  return null;
}
// 燒盡：效果兩倍、這張牌這一趟就沒了
export function play(G, c, t, burnIt) {
  if (G.done || why(G, c)) return false;
  const C = CARD[c.k], me = C.who === 'any' ? null : G.party.find(p => p.id === C.who);
  if (C.tg === 'enemy' && (!t || t.team !== 'e' || t.dead)) return false;
  if (C.tg === 'ally' && (!t || t.team !== 'p' || t.dead)) return false;
  if (burnIt && !C.person) return false;
  G.energy -= C.cost; G.hand.splice(G.hand.indexOf(c), 1); if (C.once) G.used.add(c.uid);
  if (burnIt) { const i = G.R.deck.indexOf(c.ref); if (i >= 0) G.R.deck.splice(i, 1); G.R.burned.push(c.k); G.ev.push(['burned', c]); } else G.disc.push(c);
  G.ev.push(['play', c, me, t, burnIt]); C.play(G, me, t, c.up || 0, burnIt ? 2 : 1); check(G); return true;
}
// 換位：免費一次，之後 1 點火力
export function swapCost(G) { return G.swapFree ? 0 : 1; }
export function swap(G, a, b) {
  if (G.done || a === b || a.dead || b.dead) return false; const k = swapCost(G); if (k > G.energy) return false;
  G.energy -= k; G.swapFree = false; [a.pos, b.pos] = [b.pos, a.pos]; G.ev.push(['swap', a, b]); return true;
}
function moveTo(G, me, pos) { const o = G.party.find(p => p.pos === pos && !p.dead); if (o && o !== me) { o.pos = me.pos; } me.pos = pos; G.ev.push(['move', me]); }
function shield(G, u, n) { if (!u || u.dead) return; u.sh += n; G.ev.push(['shield', u, n]); }
function heal(G, u, n) { if (!u || u.dead) return; const a = Math.min(n, u.mhp - u.hp); u.hp += a; G.ev.push(['heal', u, a]); }
function burn(G, u, n) { if (u && !u.dead) { u.burn = Math.max(u.burn, n); G.ev.push(['burnOn', u, u.burn]); } }
export function hit(G, u, n, src) {
  if (!u || u.dead) return; let d = n;
  if (u.sh > 0) { const a = Math.min(u.sh, d); u.sh -= a; d -= a; if (a) G.ev.push(['block', u, a]); }
  u.hp -= d; G.ev.push(['hit', u, d, src]);
  if (u.hp <= 0) { u.hp = 0; u.dead = true; G.ev.push(['die', u]); if (u.team === 'p') { G.hand = G.hand.filter(c => { if (CARD[c.k].who === u.id) { G.disc.push(c); return false; } return true; }); const ps = liveP(G); ps.forEach((p, i) => { p.pos = i; }); } }
  else if (u.team === 'p' && u.counter && src && src.team === 'e') { G.ev.push(['counter', u, src]); hit(G, src, u.counter, u); }
}
function check(G) {
  if (!liveE(G).length) G.done = 'win';
  else if (G.party.find(p => p.id === 'gren').dead) G.done = 'lose';
}
// 敵人的目標：照「現在」誰站在那個位置
export function targets(G, f) {
  const ps = liveP(G), I = f.intent; if (!I || !ps.length) return [];
  if (I.k === 'hook') return ps.length > 1 ? [ps[ps.length - 1]] : [];
  if (I.k === 'shove') return ps.length > 1 ? [ps[0]] : [];
  if (I.k !== 'atk') return [];
  if (G.taunt) { const g = ps.find(p => p.id === 'gren'); if (g) return [g]; }
  if (I.at === 'front') return [ps[0]];
  if (I.at === 'back') return [ps[ps.length - 1]];
  if (I.at === 'two') return ps.slice(0, 2);
  if (I.at === 'low') return [ps.slice().sort((a, b) => a.hp - b.hp)[0]];
  return [];
}
// 結束回合：敵人照頭上寫的做，然後換下一步
export function endTurn(G) {
  if (G.done) return; G.disc.push(...G.hand); G.hand = [];
  G.ev.push(['enemy']);
  for (const f of liveE(G)) {
    if (G.done) break; const I = f.intent, ts = targets(G, f); G.ev.push(['act', f, I, ts]);
    if (I.k === 'atk') for (const p of ts) hit(G, p, I.v, f);
    if (I.k === 'guard') for (const o of liveE(G)) shield(G, o, I.v);
    if (I.k === 'rally') for (const o of liveE(G)) { shield(G, o, I.v); }
    if (I.k === 'hook' && ts[0]) { const p = ts[0]; moveTo(G, p, 0); G.ev.push(['hooked', p]); hit(G, p, I.v, f); }
    if (I.k === 'shove' && ts[0]) { const p = ts[0], last = liveP(G).length - 1; moveTo(G, p, last); G.ev.push(['shoved', p]); hit(G, p, I.v, f); }
    check(G);
  }
  for (const f of liveE(G)) if (f.burn > 0) { G.ev.push(['burnT', f]); hit(G, f, f.burn, null); f.burn--; }
  for (const f of liveE(G)) f.sh = f.intent && (f.intent.k === 'guard' || f.intent.k === 'rally') ? f.sh : 0;
  check(G); if (G.done) return;
  for (const f of liveE(G)) { f.turn++; f.intent = FOE[f.id].ai(G, f); }
  startTurn(G);
}
// 打完：把剩下的血帶回這一趟
export function endFight(R, G) { for (const p of G.party) R.hp[p.id] = p.hp; R.order = G.party.slice().sort((a, b) => a.pos - b.pos).map(p => p.id); }
