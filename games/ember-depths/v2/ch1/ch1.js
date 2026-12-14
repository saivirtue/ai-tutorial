// 第一章《往下的路》：從營火出發，一區一區往下。
// 一趟：出發撿一點餘燼 → 一層一層打（每層之間選一扇門）→ 區域盡頭的守門戰 → 回營火（或倒下）。
// 每次回到營火推進一章（倒下也推進）；劇情在場景裡演，看過的不重演。
import { choose, banner, fade, setDrone } from './engine.js?v=c1b';
import { act, setCamp, revive, isUp, BASE, BOON, pickBoon, pickCards, setZone } from './battle.js?v=c1b';
import { mkBarks, talkAl, talkFia, setSay } from './story_talk.js?v=c1b';

const NM = { gren: '葛倫', al: '阿爾', fia: '菲雅' }, ID = { 阿爾: 'al', 菲雅: 'fia', 葛倫: 'gren' };
const KEY = 'ember-v2-ch1';
const fresh = () => ({ v: 1, runs: 0, falls: 0, embers: 0, seen: {}, know: { al: 0, fia: 0 }, ch: {}, flags: {}, last: null });
function load() { try { const g = JSON.parse(localStorage.getItem(KEY)); if (g && g.v === 1) return g; } catch (e) { /* 沒存過 */ } return fresh(); }
function save(G) { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* 無痕模式存不了，照樣能玩 */ } }
const up = lines => lines.filter(l => !l[0] || l[0] === 'gren' || isUp(l[0]));
const rnd = a => a[Math.floor(Math.random() * a.length)];

// ---------- 區域 ----------
const ZONES = [
  { k: 'ash', n: '灰燼迴廊', nodes: 3,
    fight: [['minion', 'minion', 'archer'], ['minion', 'shield', 'archer', 'archer'], ['shield', 'minion', 'archer', 'rear'], ['minion', 'minion', 'shield', 'archer'], ['minion', 'archer', 'archer', 'rear']],
    elite: [['shield', 'brute', 'archer'], ['brute', 'minion', 'archer', 'archer']],
    gate: ['shield', 'brute', 'minion', 'archer', 'rear'], gateName: '迴廊盡頭的守門骷髏' },
];

// ---------- 回到營火：先對這趟有反應（短），再推進一章 ----------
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
    for (const id of L.downs) { out.push([null, `你背著${NM[id]}，回到營火旁。`]);
      if (id === 'al') out.push(...(G.seen.dAl ? [['al', '……對不起。']] : [['al', '對不起……我又拖累大家了。'], ['fia', '手伸出來。我爸的繃帶，別浪費。'], [null, '菲雅幫阿爾纏了兩圈，打了一個很醜的結。']])), G.seen.dAl = 1;
      else out.push(...(G.seen.dFia ? [['fia', '小傷啦。']] : [['fia', '小傷啦，不要那樣看我。'], [null, '她單手給自己纏繃帶，纏了三次都沒纏好。阿爾默默捏住了另一頭。']])), G.seen.dFia = 1; }
    if (!L.downs.length && L.how === 'back') out.push(G.seen.back1 ? ['fia', '回來啦。'] : ['fia', '回來啦？……我明明還可以打的。']), G.seen.back1 = 1;
  }
  return up(out);
}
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
  { id: 'c_wall', need: G => G.flags.z1, hint: [['al', '她的線，一直往下，畫到迴廊的盡頭。'], ['fia', '那就走到那裡啊。']], lines: G => [
    [null, '沒有人先開口。'], ['fia', '……「不要再點火了」。'], ['fia', '點火，不是讓村子活下去的事嗎？我爸就是被選上，下去點火的。'],
    ['al', '旁邊那行小字……「我數到四十六」。'], ['al', '她在數什麼？'],
    ...(G.know.al >= 2 ? [['al', '……這就是她要確認的事。她來借地圖的那天，就在想了。']] : []),
    ['fia', '葛倫叔。我爸，到底去了哪裡？'], [null, '你回答不出來。菲雅一直到睡著，手裡都握著那捲繃帶。']] },
  { id: 'c_wip', need: G => G.seen.c_wall, lines: () => [
    [null, '迴廊的盡頭還有路。往下，是一間很安靜的房間，聞起來像舊書。'],
    [null, '（第一章目前做到這裡：第一區「灰燼迴廊」。第二區「沉默書庫」、第三區「熔爐前廳」和首領還在做）'],
    [null, '（你可以繼續往下打，試不同的餘燼組合）']] },
];

// ---------- 路上的事件（每個只會遇到一次） ----------
const EVENTS = {
  mark: { t: '牆上的記號', d: '轉角的牆上，好像畫了什麼', run: async (G, R) => {
    await act(up([[null, '轉角的牆上，有一個炭筆畫的箭頭，指著往下的路。'], ['al', '跟地圖上的線……是一樣的炭筆。'], ['fia', '米拉來過這裡！', 'Cheer'], [null, '箭頭的尾巴糊掉了一點，像是被袖子擦過。']]));
    const c = await pickCards('牆上的記號', '要怎麼做？', [{ ic: '🗺️', t: '讓阿爾描進地圖', d: '阿爾很認真地描。（多撿一個餘燼）' }, { ic: '✋', t: '摸一摸那個箭頭', d: '炭粉沾在你的手指上。（全員回復 30% 生命）' }]);
    if (c === 0) { await act(up([['al', '描好了。……她的線，真的很直。']])); await R.ember('阿爾在箭頭旁邊，撿到一點餘燼'); }
    else { R.heal(0.3); await act([[null, '炭粉還是軟的。她走過這裡，沒有很久。']]); } } },
  lamp: { t: '抱著提燈的人', d: '牆邊坐著一個人影，一動也不動', run: async (G, R) => {
    await act(up([[null, '牆邊靠坐著一具骷髏，懷裡抱著一盞熄掉的提燈。'], [null, '他的手腕上綁著一圈褪色的紅繩。村裡被選上的人，出發前都會綁一圈。'], ['fia', '……他也是下來點火的。'], ['al', '他沒有走到。']]));
    const c = await pickCards('抱著提燈的人', '要怎麼做？', [{ ic: '🩹', t: '讓菲雅幫他把手放好', d: '菲雅撕下一小段繃帶，綁在他手上。（菲雅這一趟生命上限 +4）' }, { ic: '🛢️', t: '拿走提燈裡剩下的油', d: '下面很冷，油很珍貴。（全員回復 40% 生命）' }]);
    if (c === 0) { R.bonus('fia', 4); await act(up([['fia', '……一路好走。'], ['fia', '我爸說，綁了繃帶的人，就不會走丟。']])); }
    else { R.heal(0.4); await act(up([['al', '……對不起。借我們用一下。'], [null, '阿爾對著骷髏鞠了一個躬，鞠得很低。']])); } } },
};

const sayIn = lines => act(lines.map(([w, s]) => [ID[w] || null, s]));

export async function chapter1(fight) {
  const G = load();
  setSay(sayIn); setZone('ash'); setDrone('calm'); revive(); setCamp(true); await fade(false);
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
    G.ch.c0 = c; G.seen.open = 1; save(G);
  }
  for (;;) {
    if (G.last) {
      const pre = react(G), ch = CH.find(c => !G.seen[c.id]);
      let body = [[null, '火很小，可是很暖。']];
      if (ch && (!ch.need || ch.need(G))) { G.seen[ch.id] = 1; body = up(ch.lines(G)); } else if (ch && ch.hint) body = up(ch.hint);
      save(G); await act([...pre, ...body]); G.last = null; save(G);
    }
    const can = ['al', 'fia'].filter(id => G.know[id] < 2);
    if (can.length && G.runs > 0) {
      const c = await choose(null, '出發前，你還有一點時間。', [...can.map(id => (G.know[id] ? '再去找' : '坐到') + NM[id] + (G.know[id] ? '說話' : '旁邊')), '不用了']);
      if (c < can.length) { const ctx = { know: G.know, ch: G.ch, locked: { al: {}, fia: {}, gren: {} }, hp: {} }; await (can[c] === 'al' ? talkAl : talkFia)(ctx); save(G); }
    }
    const c = await choose(null, G.runs ? `第 ${G.runs + 1} 趟。` : '準備好了。', ['往下走', '先到這裡（會存檔）', '清除進度，從頭開始']);
    if (c === 1) return 'other';
    if (c === 2) { const ok = await choose(null, '確定要清除進度嗎？看過的劇情也會重來。', ['不要清除', '清除']); if (ok) { try { localStorage.removeItem(KEY); } catch (e) { /* 沒差 */ } return 'again'; } continue; }
    await dive(G, fight);
    await fade(true); setZone('ash'); revive(); setCamp(true); setDrone('calm'); await fade(false);
  }
}

// ---------- 一趟 ----------
async function dive(G, fight) {
  G.runs++; save(G);
  const ctx = { tale: true, know: G.know, ch: G.ch, hp: { gren: 15, al: G.know.al >= 2 ? 4 : 0, fia: G.know.fia >= 2 ? 4 : 0 },
    locked: { al: { ward: G.know.al ? null : '還不夠了解阿爾' }, fia: { band: G.know.fia ? null : '還不夠了解菲雅' }, gren: {} } };
  ctx.barks = mkBarks(ctx);
  const downs = [], boons = ctx.boons = {};
  ctx.onDown = async id => { downs.push(id); await act([[id, id === 'al' ? '對、對不起……我……站不起來了……' : '……嘖。腿……不聽話了……']]); banner(`${NM[id]}受了重傷`, '退到後面，這一趟不能再打了'); };
  const mhp = id => BASE[id].hp + ctx.hp[id];
  let cur = null, step = 0;
  const R = {
    heal: k => { for (const id in cur) if (cur[id] > 0) cur[id] = Math.min(mhp(id), Math.round(cur[id] + k * mhp(id))); },
    bonus: (id, n) => { ctx.hp[id] += n; if (cur[id] > 0) cur[id] += n; },
    ember: async (title, n = 3) => { const keys = Object.keys(BOON).filter(k => (boons[k] || 0) < 3).sort(() => Math.random() - 0.5).slice(0, n), nm = NAMES.slice().sort(() => Math.random() - 0.5);
      const k = await pickBoon(keys.map((k, i) => [k, nm[i]]), boons, title, '同一個撿兩次會更強（最多 3 級）。這一趟結束就會熄掉。'); boons[k] = (boons[k] || 0) + 1; G.embers++; save(G);
      banner(`${BOON[k].n}${boons[k] > 1 ? ' Lv' + boons[k] : ''}`, BOON[k].d(boons[k])); },
  };
  const Z = ZONES[0];
  await R.ember('出發前，撿起一點餘燼');
  const fightNode = async (foes, title, mul) => {
    Object.assign(ctx, { set: { 1: foes }, mul, cur, title });
    if (foes.includes('rear') && !G.seen.rear) { G.seen.rear = 1; save(G); await act([[null, '身後傳來骨頭摩擦的聲音。有東西，從你們來的路上跟上來了。']]); }
    const r = await fight(1, ctx);
    for (const id of ['al', 'fia']) if (r.hp[id] === 0 && !downs.includes(id)) downs.push(id);
    if (r.grenDown) { G.last = { how: 'fall', downs }; save(G); await act([[null, '葛倫倒下了。']]); return false; }
    cur = {}; const k = isUp('fia') ? 0.25 : 0.12;
    for (const id of ['gren', 'al', 'fia']) cur[id] = r.hp[id] > 0 ? Math.min(mhp(id), Math.round(r.hp[id] + k * mhp(id))) : 0;
    if (isUp('fia') && !G.seen.band) { G.seen.band = 1; save(G); await act([['fia', '坐好，別動。我爸的繃帶。'], [null, '（每打完一場，菲雅會幫大家包紮，回復 25% 生命；菲雅倒下的話只有 12%）']]); }
    return true;
  };
  for (step = 0; step < Z.nodes; step++) {
    let kind = 'fight';
    if (step > 0) {
      // 兩扇門：看得到門後是什麼
      const pool = ['fight', 'fight', 'elite', 'rest', ...Object.keys(EVENTS).filter(e => !G.seen['ev_' + e]).map(e => 'ev:' + e)];
      const a = rnd(pool); let b = rnd(pool.filter(x => x !== a)); if (a !== 'fight' && b !== 'fight' && Math.random() < 0.6) b = 'fight';
      const DOOR = { fight: { ic: '⚔️', t: '戰鬥', d: '打完撿一點餘燼' }, elite: { ic: '💀', t: '強敵', d: '比較難打，打完撿兩點餘燼' }, rest: { ic: '🔥', t: '休息', d: '生一小堆火，全員回復 50% 生命' } };
      const card = x => x.startsWith('ev:') ? { ic: '❓', t: EVENTS[x.slice(3)].t, d: EVENTS[x.slice(3)].d } : DOOR[x];
      const hpS = ['gren', 'al', 'fia'].map(id => `${NM[id]} ${cur[id] > 0 ? `${cur[id]}/${mhp(id)}` : '重傷'}`).join('・');
      const c = await pickCards(`${Z.n}・前面有兩條路`, hpS, [card(a), card(b), { ic: '↩️', t: '回營火', d: '這一趟先到這裡' }], '走這邊');
      if (c === 2) { G.last = { how: 'back', downs }; save(G); return; }
      kind = [a, b][c];
    }
    if (kind === 'rest') { R.heal(0.5); await act(up(rnd([[['al', '火生好了。……這次，我沒有燒到眉毛。'], ['fia', '進步了耶。']], [['fia', '腳伸出來。……你的鞋底都破了。'], [null, '菲雅用繃帶把你的鞋綁了兩圈。']], [[null, '三個人擠在一小堆火旁邊。誰都沒說話，但沒有人覺得冷。']]]))); continue; }
    if (kind.startsWith('ev:')) { const e = kind.slice(3); G.seen['ev_' + e] = 1; save(G); await EVENTS[e].run(G, R); continue; }
    const mul = 1 + 0.06 * step;
    const ok = await fightNode(kind === 'elite' ? rnd(Z.elite) : step === 0 ? Z.fight[0] : rnd(Z.fight.slice(1)), `${Z.n}・${kind === 'elite' ? '強敵' : '第 ' + (step + 1) + ' 層'}`, kind === 'elite' ? mul + 0.1 : mul);
    if (!ok) return;
    await R.ember('骷髏散掉的地方，留下了一點餘燼');
    if (kind === 'elite') await R.ember('還有一點，比剛剛的更亮', 4);
  }
  // 區域盡頭：守門戰。開打前先喘口氣
  R.heal(0.35); await act(up([[null, '迴廊的盡頭有一扇很高的門。門前，站著一排骷髏。'], ['fia', '……先喘口氣。'], [null, '（守門戰前休息：全員回復 35% 生命）']]));
  const ok = await fightNode(Z.gate, `${Z.n}・${Z.gateName}`, 1.12);
  if (!ok) return;
  if (!G.flags.z1) {
    G.flags.z1 = 1; save(G);
    await act(up([[null, '迴廊的盡頭，牆上有一行字。字刻得很深，像是用髮簪一筆一筆挖出來的。'], [null, '你認得這個字跡。你教她寫字的時候，她總是把「火」的最後一筆，拉得很長。'],
      [null, '「不要再點火了」'], [null, '下面還有一行，很小，像是後來才補上的：'], [null, '「我數到四十六」'],
      ['fia', '……這是什麼意思？'], ['al', '字的旁邊……沒有血。她刻的時候，還好好的。']]));
  } else await act([[null, '迴廊的盡頭。米拉刻的字還在那裡。']]);
  G.last = { how: 'back', downs }; save(G);
}

// 餘燼上聽到的名字（伏筆：不解釋）
const NAMES = ['莉娜', '老歐', '塔克', '珊', '布雷', '維克', '小雀', '洛恩', '伊妲', '哈克', '鞋匠的女兒', '守門的老人', '奈爾', '朵拉', '蓋文', '席恩', '一個很輕的聲音', '米洛', '艾絲', '某個人的爸爸'];
