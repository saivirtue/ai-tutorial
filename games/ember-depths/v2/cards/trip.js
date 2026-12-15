// 一趟：營火 → 撿一點餘燼 → 打一場 → 兩扇門選路（兩次）→ 守門 → 回營火。
// 每次回到營火推進一章（倒下也推進，但不自然：火變亮、有人忘掉一點東西）。看過的不重演。
// 劇情沿用第一章（c1b）寫好的部分；戰鬥換成卡牌。
import { fade, setDrone, wait } from './engine.js?v=k2a';
import { POOL, newRun, mhpOf } from './rules.js?v=k2a';
import { setRun, fight, pickDoor, pickEmber, setCamp, act, choose, alive } from './cards.js?v=k2a';

const NM = { gren: '葛倫', al: '阿爾', fia: '菲雅' };
const KEY = 'ember-v2-k2';
const fresh = () => ({ v: 1, runs: 0, falls: 0, embers: 0, seen: {}, flags: {}, last: null });
function load() { try { const g = JSON.parse(localStorage.getItem(KEY)); if (g && g.v === 1) return g; } catch (e) { /* 沒存過 */ } return fresh(); }
function save(G) { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* 無痕模式存不了，照樣能玩 */ } }
const rnd = a => a[Math.floor(Math.random() * a.length)];
const up = lines => lines.filter(l => !l[0] || l[0] === 'gren' || alive(l[0]));

// ---------- 回到營火：先對這一趟有反應（短），再推進一章 ----------
function react(G) {
  const L = G.last, out = [];
  if (L.how === 'fall') {
    const n = ++G.falls, st = ['al', 'fia'].filter(id => !L.downs.includes(id));
    out.push(...[
      [[null, '你睜開眼睛。營火在燒，你躺在火堆旁邊。'],
        ...(st.length ? [[st[0], st[0] === 'fia' ? '我記得我衝過去要扶你。然後……就在這裡了。' : '我、我記得我想拉你……一眨眼，就在這裡了。']]
          : [['fia', '……葛倫叔，我們是怎麼回來的？'], ['al', '我倒下的時候，最後看到的是……火。']]),
        [null, '火比你們出發的時候，亮了一點。']],
      [[null, '你又在營火旁醒來。'], ['fia', '葛倫叔。我記得那一下。我……應該起不來的。'], ['al', '我、我也是。'],
        [null, '你看自己的手臂。那道傷口不見了，連疤都沒有。'], ['fia', '……這不是「回來」。這不對。']],
      [[null, '又一次，你在火旁醒來。'], ['fia', '……奇怪。'], ['fia', '我爸幫我綁繃帶的時候，都會哼一首歌。'], ['fia', '我想不起來是哪一首了。'], [null, '營火又亮了一點。']],
      [[null, '你在火旁醒來。'], ['al', '葛倫叔……米拉來借書的時候，都借哪幾本？'], ['al', '我明明……每一本都記得的。'], [null, '火很暖。暖得讓人想哭。']],
      [[null, '你又在火旁醒來。火又亮了一點。沒有人說話。']],
    ][Math.min(n, 5) - 1]);
  } else {
    for (const id of L.downs) {
      out.push([null, `你背著${NM[id]}，回到營火旁。${NM[id]}醒過來的時候，傷已經好了大半。`]);
      if (id === 'al') out.push(...(G.seen.dAl ? [['al', '……對不起。']] : [['al', '對不起……我又拖累大家了。'], ['fia', '手伸出來。我爸的繃帶，別浪費。'], [null, '菲雅幫阿爾纏了兩圈，打了一個很醜的結。']])), G.seen.dAl = 1;
      else out.push(...(G.seen.dFia ? [['fia', '小傷啦。']] : [['fia', '小傷啦，不要那樣看我。'], [null, '她單手給自己纏繃帶，纏了三次都沒纏好。阿爾默默捏住了另一頭。']])), G.seen.dFia = 1;
    }
    if (!L.downs.length && L.how === 'back') out.push(G.seen.back1 ? ['fia', '回來啦。'] : ['fia', '回來啦？……我明明還可以打的。']), G.seen.back1 = 1;
  }
  return out;
}
// 一趟一章（倒下也算一趟）。need 不滿足時，先給一句提示
const CH = [
  { id: 'c_map', lines: () => [
    [null, '阿爾攤開那張舊地圖，用炭筆把今天走過的路描上去。'], [null, '地圖上原本就有一條線，很直，一路往下。他描的那條，歪歪扭扭跟在後面。'],
    ['fia', '你的線好醜。'], ['al', '……她的線比較直。'], ['fia', '她？'], ['al', '沒、沒事！', 'Hit_A'], [null, '阿爾把地圖摺起來，摺得很快。']] },
  { id: 'c_fire', lines: () => [
    ['fia', '欸。你們有沒有覺得，火比剛生的時候亮？'], ['al', '……有嗎？'], ['fia', '我們又沒加柴。'],
    [null, '你看著火。它確實大了一圈。柴卻一根都沒少。'], ['al', '米拉說過……火不一定要拿來燒東西。'], ['fia', '那它現在在燒什麼？'], [null, '沒有人回答。']] },
  { id: 'c_names', need: G => G.embers >= 5, hint: [['al', '那些餘燼……撿起來的時候，好像有聲音。'], ['fia', '你想太多了啦。']], lines: () => [
    ['al', '葛倫叔。撿餘燼的時候，你有聽到嗎？'], ['fia', '又來了。'], ['al', '每一個都不一樣。像是……名字。'],
    ['al', '有一個，我很確定。「塔克」。'], ['fia', '……塔克？磨坊的塔克？他不是六年前被選上，下去點火的那個？'], ['al', '……嗯。'],
    [null, '營火劈啪響了一聲。三個人都沒有再說話。']] },
  { id: 'c_wall', need: G => G.flags.z1, hint: [['al', '她的線，一直往下，畫到迴廊的盡頭。'], ['fia', '那就走到那裡啊。']], lines: () => [
    [null, '沒有人先開口。'], ['fia', '……「不要再點火了」。'], ['fia', '點火，不是讓村子活下去的事嗎？我爸就是被選上，下去點火的。'],
    ['al', '旁邊那行小字……「我數到四十六」。'], ['al', '她在數什麼？'],
    ['fia', '葛倫叔。我爸，到底去了哪裡？'], [null, '你回答不出來。菲雅一直到睡著，手裡都握著那捲繃帶。']] },
  { id: 'c_wip', need: G => G.seen.c_wall, lines: () => [
    [null, '迴廊的盡頭還有路。往下，是一間很安靜的房間，聞起來像舊書。'],
    [null, '（這一版做到這裡：第一區「灰燼迴廊」。下一區和首領還在做。）'], [null, '（可以繼續往下打，試不同的餘燼組合）']] },
];
// 打完一場，站著的人偶爾說一句（每句只說一次）
const AFTER = [
  { id: 'a1', l: [['fia', '……牠們以前也是人吧。'], [null, '你沒有回答，只是把斧頭上的灰抖掉。']] },
  { id: 'a2', l: [['al', '葛倫叔，你的手在流血。'], [null, '你把袖子拉下來。阿爾看見了，沒有再說。']] },
  { id: 'a3', l: [['al', '這個骷髏的手腕上……有一圈紅繩。'], ['fia', '……被選上的人，出發前才會綁的那種。']] },
  { id: 'a4', l: [['fia', '你剛剛擋在我前面。'], ['fia', '……下次換我。']] },
  { id: 'a5', l: [['al', '我、我剛剛有打中對不對？'], ['fia', '有啦。燒到我的頭髮而已。']] },
];

// ---------- 路上的事件（每個只會遇到一次） ----------
const EVENTS = {
  mark: { t: '牆上的記號', d: '轉角的牆上，好像畫了什麼', run: async (G, T) => {
    await act(up([[null, '轉角的牆上，有一個炭筆畫的箭頭，指著往下的路。'], ['al', '跟地圖上的線……是一樣的炭筆。'], ['fia', '米拉來過這裡！', 'Cheer'], [null, '箭頭的尾巴糊掉了一點，像是被袖子擦過。']]));
    const c = await pickDoor('牆上的記號', '要怎麼做？', [{ ic: '🗺️', t: '讓阿爾描進地圖', d: '阿爾很認真地描。（多撿一個餘燼）' }, { ic: '✋', t: '摸一摸那個箭頭', d: '炭粉沾在你的手指上。（全員回復 30% 生命）' }]);
    if (c === 0) { await act(up([['al', '描好了。……她的線，真的很直。']])); await T.ember('阿爾在箭頭旁邊，撿到一點餘燼'); }
    else { T.heal(0.3); await act([[null, '炭粉還是軟的。她走過這裡，沒有很久。']]); } } },
  lamp: { t: '抱著提燈的人', d: '牆邊坐著一個人影，一動也不動', run: async (G, T) => {
    await act(up([[null, '牆邊靠坐著一具骷髏，懷裡抱著一盞熄掉的提燈。'], [null, '他的手腕上綁著一圈褪色的紅繩。村裡被選上的人，出發前都會綁一圈。'], ['fia', '……他也是下來點火的。'], ['al', '他沒有走到。']]));
    const c = await pickDoor('抱著提燈的人', '要怎麼做？', [{ ic: '🩹', t: '讓菲雅幫他把手放好', d: '菲雅撕下一小段繃帶，綁在他手上。（菲雅這一趟生命上限 +5）' }, { ic: '🛢️', t: '拿走提燈裡剩下的油', d: '下面很冷，油很珍貴。（全員回復 40% 生命）' }]);
    if (c === 0) { T.bonus('fia', 5); await act(up([['fia', '……一路好走。'], ['fia', '我爸說，綁了繃帶的人，就不會走丟。']])); }
    else { T.heal(0.4); await act(up([['al', '……對不起。借我們用一下。'], [null, '阿爾對著骷髏鞠了一個躬，鞠得很低。']])); } } },
};

export async function trip() {
  const G = load();
  setCamp(true, 1 + G.falls * 0.25); setDrone('calm'); await fade(false);
  if (!G.seen.open) {
    await act([
      [null, '燈芯村靠地底的火活下來。每年，村裡會選一個人下去「點火」。'],
      [null, '三天前，鐵匠葛倫的女兒米拉，沒有被選上，卻自己下去了。'],
      [null, '今天，你——葛倫——也下去了。'],
      ['fia', '葛倫叔！'], ['fia', '……不要那個表情。我們不是來送你的。'],
      ['al', '我們、我們要一起去。', 'Hit_A'],
      ['fia', '我爸的繃帶，我帶了。他也是下來點火的。四年前。'],
      ['al', '我有地圖。很舊，但是……往下的路是對的。'],
    ]);
    const c = await choose(null, '你看著這兩個孩子。', ['「回去。」', '「……跟緊我。」', '「情況不對，你們就先跑。」']);
    await act([...[[['fia', '不要。'], ['al', '……對不起，葛倫叔。']], [['fia', '嘿嘿。'], ['al', '我、我會跟緊的。']], [['fia', '好啊。那你呢？你會跑嗎？'], [null, '你沒有回答。']]][c], [null, '你們在第一個轉角生了火。之後每一次，你們都會回到這堆火旁邊。']]);
    G.seen.open = 1; G.c0 = c; save(G);
  }
  for (;;) {
    if (G.last) {
      setCamp(true, 1 + (G.falls + (G.last.how === 'fall' ? 1 : 0)) * 0.25); setDrone('calm'); await fade(false);
      const pre = react(G), ch = CH.find(c => !G.seen[c.id]);
      let body = [[null, '火很小，可是很暖。']];
      if (ch && (!ch.need || ch.need(G))) { G.seen[ch.id] = 1; body = ch.lines(G); } else if (ch && ch.hint) body = ch.hint;
      save(G); await act([...pre, ...body]); G.last = null; save(G);
    }
    const c = await choose(null, G.runs ? `第 ${G.runs + 1} 趟。` : '準備好了。', ['往下走', '清除進度，從頭開始']);
    if (c === 1) { const ok = await choose(null, '確定要清除進度嗎？看過的劇情也會重來。', ['不要清除', '清除']); if (ok) { try { localStorage.removeItem(KEY); } catch (e) { /* 沒差 */ } return 'again'; } continue; }
    await fade(true); await dive(G); await fade(true);
  }
}

// ---------- 一趟 ----------
async function dive(G) {
  G.runs++; save(G);
  const R = newRun(); R.bonus = {}; setRun(R);
  const downs = () => ['al', 'fia'].filter(id => R.hp[id] <= 0);
  const T = {
    heal: k => { for (const id in R.hp) if (R.hp[id] > 0) R.hp[id] = Math.min(mhpOf(R, id), Math.round(R.hp[id] + k * mhpOf(R, id))); },
    bonus: (id, n) => { R.bonus[id] = (R.bonus[id] || 0) + n; if (R.hp[id] > 0) R.hp[id] += n; },
    ember: async (title, sub) => { await pickEmber(title, sub); G.embers++; save(G); },
  };
  setCamp(false); await fade(false);
  await T.ember('出發前，撿起一點餘燼', G.runs === 1 ? '餘燼會變成一張牌，加進你們的牌組，只在這一趟有效。上面的記號是它屬於哪一條線：🔥 燃燒、🛡 護盾、⇄ 站位。同一條線的牌放在一起，打法會變。' : null);
  const fightNode = async (foes, title, sub, first) => {
    const r = await fight(foes, title, sub, first);
    if (r !== 'win') { G.last = { how: 'fall', downs: downs() }; save(G); await act([[null, '葛倫倒下了。']]); return false; }
    const a = AFTER.find(x => !G.seen[x.id] && x.l.every(l => !l[0] || alive(l[0])));
    if (a && Math.random() < 0.7) { G.seen[a.id] = 1; save(G); await wait(500); await act(a.l); } else await wait(900);
    const k = R.hp.fia > 0 ? 0.25 : 0.12; T.heal(k);
    if (!G.seen.band && R.hp.fia > 0) { G.seen.band = 1; save(G); await act([['fia', '坐好，別動。我爸的繃帶。'], [null, '（每打完一場，菲雅會幫大家包紮，回復 25% 生命；菲雅倒下的話只有 12%）']]); }
    return true;
  };
  // 第一場
  if (!await fightNode(rnd(POOL.first), '灰燼迴廊・第 1 層', G.runs === 1 ? '敵人頭上寫著他下一步要做什麼' : '', G.runs === 1)) return;
  await T.ember('骷髏散掉的地方，留下了一點餘燼');
  // 兩次選路
  const DOOR = { fight: { ic: '⚔️', t: '戰鬥', d: '打完撿一點餘燼' }, elite: { ic: '💀', t: '強敵', d: '重兵在裡面。比較難打，打完撿兩點餘燼' }, rest: { ic: '🔥', t: '休息', d: '生一小堆火，全員回復 50% 生命' } };
  for (let step = 1; step <= 2; step++) {
    const pool = ['fight', 'fight', 'elite', 'rest', ...Object.keys(EVENTS).filter(e => !G.seen['ev_' + e]).map(e => 'ev:' + e)];
    const a = rnd(pool); let b = rnd(pool.filter(x => x !== a)); if (a !== 'fight' && b !== 'fight' && Math.random() < 0.6) b = 'fight';
    const card = x => x.startsWith('ev:') ? { ic: '❓', t: EVENTS[x.slice(3)].t, d: EVENTS[x.slice(3)].d } : DOOR[x];
    const hpS = ['gren', 'al', 'fia'].map(id => `${NM[id]} ${R.hp[id] > 0 ? `${R.hp[id]}/${mhpOf(R, id)}` : '重傷'}`).join('・');
    const c = await pickDoor('前面有兩條路', hpS, [card(a), card(b), { ic: '↩️', t: '回營火', d: '這一趟先到這裡' }]);
    if (c === 2) { G.last = { how: 'back', downs: downs() }; save(G); return; }
    const kind = [a, b][c];
    if (kind === 'rest') { T.heal(0.5); await act(up(rnd([[['al', '火生好了。……這次，我沒有燒到眉毛。'], ['fia', '進步了耶。']], [['fia', '腳伸出來。……你的鞋底都破了。'], [null, '菲雅用繃帶把你的鞋綁了兩圈。']], [[null, '三個人擠在一小堆火旁邊。誰都沒說話，但沒有人覺得冷。']]]))); continue; }
    if (kind.startsWith('ev:')) { const e = kind.slice(3); G.seen['ev_' + e] = 1; save(G); await EVENTS[e].run(G, T); continue; }
    const elite = kind === 'elite';
    if (!await fightNode(rnd(elite ? POOL.elite : POOL.fight), `灰燼迴廊・第 ${step + 1} 層`, elite ? '強敵：重兵會先蓄力一回合' : '')) return;
    await T.ember('骷髏散掉的地方，留下了一點餘燼');
    if (elite) await T.ember('還有一點，比剛剛的更亮');
  }
  // 守門：開打前先喘口氣
  T.heal(0.35);
  await act(up([[null, '迴廊的盡頭有一扇很高的門。門前，站著一排骷髏。'], ['fia', '……先喘口氣。'], [null, '（守門戰前休息：全員回復 35% 生命）']]));
  if (!await fightNode(POOL.gate, '迴廊盡頭的守門骷髏', '四個一起上')) return;
  if (!G.flags.z1) {
    G.flags.z1 = 1; save(G);
    await act(up([[null, '迴廊的盡頭，牆上有一行字。字刻得很深，像是用髮簪一筆一筆挖出來的。'], [null, '你認得這個字跡。你教她寫字的時候，她總是把「火」的最後一筆，拉得很長。'],
      [null, '「不要再點火了」'], [null, '下面還有一行，很小，像是後來才補上的：'], [null, '「我數到四十六」'],
      ['fia', '……這是什麼意思？'], ['al', '字的旁邊……沒有血。她刻的時候，還好好的。']]));
  } else await act([[null, '迴廊的盡頭。米拉刻的字還在那裡。']]);
  G.last = { how: 'back', downs: downs() }; save(G);
}
