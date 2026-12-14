// 實驗五：一趟一趟往下。
// 營火是起點。往下一層打一場，打完決定「再往下」還是「回營火」。血不會補滿，越深越強。
// 每次回到營火，都演一段沒看過的（看過的不再演）；劇情在場景裡演，不放在黑框裡。
// 阿爾的地圖＝存檔點：走到有米拉痕跡的那一層，就描上去，下次從那裡出發。
import { choose, banner, fade, setDrone, wait, modal } from './engine.js?v=e6a';
import { act, setCamp, revive, isUp, floorOf, BASE, BOON, pickBoon } from './auto.js?v=e6a';
import { mkBarks, talkAl, talkFia, setSay } from './tale.js?v=e6a';

const NM = { gren: '葛倫', al: '阿爾', fia: '菲雅' }, ID = { 阿爾: 'al', 菲雅: 'fia', 葛倫: 'gren' };
const KEY = 'ember-v2-run';
const fresh = () => ({ v: 1, runs: 0, best: 0, cp: 1, seen: {}, know: { al: 0, fia: 0 }, ch: {}, flags: {}, last: null });
function load() { try { const g = JSON.parse(localStorage.getItem(KEY)); if (g && g.v === 1) return g; } catch (e) { /* 沒存過 */ } return fresh(); }
function save(G) { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* 無痕模式存不了，照樣能玩 */ } }
// 只留下還站著的人說的話
const up = lines => lines.filter(l => !l[0] || l[0] === 'gren' || isUp(l[0]));

// ---------- 回到營火 ----------
// 老闆回饋：閒聊不是劇情。劇情＝有事情改變、或冒出一個新的問題。
// 所以每一趟回來都推進「一章」，就算這趟倒下、沒走更深也一樣；閒聊只當配菜（一兩句的反應）。
// 1) 先對這趟發生的事有反應（短）
function react(G) {
  const L = G.last, out = [];
  if (L.how === 'fall') {
    // 老闆：「為什麼死了，回去就像自然復活？」→ 這不自然，而且他們自己也發現了。每倒一次，火亮一點，有人忘掉一點東西
    const n = G.falls = (G.falls || (G.seen.fall1 ? 1 : 0)) + 1; G.seen.fall1 = 1;
    const st = ['al', 'fia'].filter(id => !L.downs.includes(id));
    out.push(...[
      [[null, '你睜開眼睛。營火在燒，你躺在火堆旁邊。'],
        ...(st.length ? [[st[0], st[0] === 'fia' ? '我記得我衝過去要扶你。然後……就在這裡了。' : '我、我記得我想拉你……一眨眼，就在這裡了。']]
          : [['fia', '……葛倫叔，我們是怎麼回來的？'], ['al', '我倒下的時候，最後看到的是……火。']]),
        [null, '火好像比你們出發的時候，亮了一點。']],
      [[null, '你又在營火旁醒來。'], ['fia', '葛倫叔。我記得那一下。我……應該起不來的。'], ['al', '我、我也是。'],
        [null, '你看自己的手臂。那道傷口不見了，連疤都沒有。'], ['fia', '……這不是「回來」。這不對。']],
      [[null, '又一次，你在火旁醒來。'], ['fia', '……奇怪。'], ['fia', '我爸幫我綁繃帶的時候，都會哼一首歌。'], ['fia', '我想不起來是哪一首了。'], [null, '營火又亮了一點。']],
      [[null, '你在火旁醒來。'], ['al', '葛倫叔……米拉來借書的時候，都借哪幾本？'], ['al', '我明明……每一本都記得的。'], [null, '火很暖。暖得讓人想哭。']],
      [[null, '你又在火旁醒來。火又亮了一點。沒有人說話。']],
    ][Math.min(n, 5) - 1]);
  } else {
    // 同伴倒下但葛倫還站著：是你把他背回來的（受了重傷，不是死）
    for (const id of L.downs) { out.push([null, `你背著${NM[id]}，回到營火旁。`]);
      if (id === 'al') out.push(...(G.seen.dAl ? [['al', '……對不起。']] : [['al', '對不起……我又拖累大家了。'], ['fia', '手伸出來。我爸的繃帶，別浪費。'], [null, '菲雅幫阿爾纏了兩圈，打了一個很醜的結。']])), G.seen.dAl = 1;
      else out.push(...(G.seen.dFia ? [['fia', '小傷啦。']] : [['fia', '小傷啦，不要那樣看我。'], [null, '她單手給自己纏繃帶，纏了三次都沒纏好。阿爾默默捏住了另一頭。']])), G.seen.dFia = 1; }
    if (!L.downs.length) out.push(G.seen.back1 ? ['fia', '回來啦。'] : ['fia', '回來啦？……我明明還可以打的。']), G.seen.back1 = 1;
  }
  if (G.flags.retreated && !G.seen.pass) { G.seen.pass = 1; out.push(G.flags.retreated === 'al' ? ['al', '剛剛……謝謝你叫我退下。'] : ['fia', '剛剛幹嘛叫我退下。……好啦，謝謝。']); }
  return up(out);
}
// 2) 再推進一章（照順序；有的要先走到某一層才能演）
const CH = [
  { id: 'c_map', lines: () => [
    [null, '阿爾攤開那張舊地圖，用炭筆把今天走過的路描上去。'], [null, '原本就有一條線，很直，一路往下。他描的那條，歪歪扭扭跟在後面。'],
    ['fia', '你的線好醜。'], ['al', '……她的線比較直。'], ['fia', '她？'], ['al', '沒、沒事！', 'Hit_A'], [null, '阿爾把地圖摺起來，摺得很快。']] },
  { id: 'c_ember', lines: G => { G.flags.embers = 1; return [
    ['al', '葛倫叔，你看。'], [null, '阿爾攤開手。掌心有一小撮灰，還在發亮。'], ['al', '骷髏散掉的地方撿到的。握著它……手會變暖，火也比較聽話。'],
    ['fia', '會不會很危險啊。'], ['al', '……我不知道。'], ['al', '可是撿起來的時候，我好像聽到有人……小聲說了一個名字。'],
    [null, '（從這一趟開始：出發時、每打完一層，都可以撿一點「餘燼」。它會改變大家怎麼打，只在這一趟有效）']]; } },
  { id: 'c_fire', lines: () => [
    ['fia', '欸。你們有沒有覺得，火比昨天亮？'], ['al', '……有嗎？'], ['fia', '我們又沒加柴。'],
    [null, '你看著火。它確實比剛生起來的時候大了一圈。柴卻一根都沒少。'], ['al', '米拉說過……火不一定要拿來燒東西。'], ['fia', '那它現在在燒什麼？'], [null, '沒有人回答。']] },
  { id: 'c_secret', need: G => G.flags.land2, wait: 2, lines: G => G.know.al >= 2 ? [
    ['fia', '米拉怎麼知道要往這邊走？下面的路明明那麼多條。'], [null, '阿爾看了你一眼。'], ['fia', '……什麼？你們兩個瞞著我什麼？'],
    ['al', '地圖是我借她的。我跟葛倫叔說過了。'], ['fia', '你——'], [null, '菲雅舉起手，又放下。'], ['fia', '……笨蛋。'], ['fia', '那她有沒有說，她要下來做什麼？'], ['al', '……再讓我想一下。有一句話，我一直不知道是什麼意思。']] : [
    ['fia', '米拉怎麼知道要往這邊走？下面的路明明那麼多條。'], [null, '阿爾低著頭，手指捏著地圖的邊。'],
    ['fia', '阿爾。你知道什麼，對不對。'], ['al', '……我答應過她，不說的。'], ['fia', '她現在在下面耶！'], ['al', '我知道！', 'Hit_A'],
    [null, '阿爾的聲音在石壁上撞了好幾次。他自己也嚇了一跳。'], ['al', '……對不起。再讓我想一下。']] },
  { id: 'c_wall', need: G => G.flags.land4, wait: 4, lines: G => [
    [null, '沒有人先開口。火劈啪響。'], ['fia', '……點火，不是讓村子活下去的事嗎？'], ['fia', '我爸就是被選上，下去點火的。'],
    ['al', G.know.al >= 2 ? '……這就是她要確認的事。她借地圖的時候，就在想了。' : '……'],
    ['fia', '葛倫叔。我爸，到底去了哪裡？'], [null, '你回答不出來。菲雅一直到睡著，手裡都握著那捲繃帶。']] },
  { id: 'c_list', need: G => G.flags.land4, wait: 4, lines: () => [
    ['al', '我在村裡的書上，看過一份名單。被選上、下去點火的人。'], ['al', '很長。一年一個。'], ['fia', '我爸在上面。'],
    ['al', '……嗯。'], ['al', '名單上的人，沒有一個回來過。'], ['fia', '可是火每年都有點起來啊。'],
    [null, '營火又亮了一點。這次，三個人都看見了。']] },
  { id: 'c_arrows', need: G => G.flags.land6, wait: 6, lines: () => [
    [null, '菲雅坐得離火很近。箭袋裡，多了幾支很舊的箭。'], ['fia', '他削箭的時候，尾巴都會刻一道。'],
    ['fia', '可是那面牆上的線……不是他刻的。太多了。'], ['al', '我數了。四十六道。'], ['fia', '……'], ['fia', '他在那裡，等了多久啊。']] },
  { id: 'c_ask', need: G => G.seen.c_arrows, lines: () => [
    ['al', '葛倫叔。我想好了。'], ['al', '米拉來借地圖那天晚上，問了我一個問題。'], ['al', '她說：「阿爾，如果火燒的不是柴呢？」'],
    ['al', '我那時候……以為她在開玩笑。'], [null, '火堆輕輕地響了一聲，像是在聽。'], [null, '（實驗五的劇情到這裡。之後還能繼續往下，越深越難）']] },
];
// 章節要先走到某一層才演的時候：給一個方向，不要用閒聊填
const POINT = d => [['al', `她的線……一直往下，畫到第 ${d} 層那邊。`], ['fia', '那就走到那裡啊。']];
const AFTER = [[null, '火很小，可是很暖。沒有人說話。']];

// 走到某一層、打完之後才看到的東西（米拉留下的痕跡）
const LAND = {
  2: () => [[null, '石室的角落，牆上有一個炭筆畫的箭頭，指著往下的路。'], ['al', '跟地圖上的線……是一樣的炭筆。'], ['fia', '米拉來過這裡！', 'Cheer']],
  4: G => [[null, '石室的盡頭，牆上有一行字。字刻得很深，像是用髮簪一筆一筆挖出來的。'], [null, '你認得這個字跡。她總是把「火」的最後一筆，拉得很長。'],
    [null, '「不要再點火了」'], ['fia', '……這是什麼意思？'], ['al', '字的旁邊……沒有血。她刻的時候，還好好的。'], ...(G.know.al >= 2 ? [['al', '……這就是她要確認的事。']] : [])],
  6: () => [[null, '階梯的轉角，有一個破掉的箭袋。裡面的箭都很舊了。'], [null, '每一支箭的尾巴，都刻著一道短短的線。'], ['fia', '……'], ['fia', '這是我爸的。'],
    [null, '菲雅把箭一支一支撿起來，放進自己的箭袋。'], [null, '箭袋旁邊的牆上，刻著一排短短的線。一道、一道、一道……數不完。'], [null, '再往下，階梯的底部透出暖暖的光。像是火。']],
};

// 餘燼上聽到的名字（伏筆：不解釋）
const NAMES = ['莉娜', '老歐', '塔克', '珊', '布雷', '維克', '小雀', '洛恩', '伊妲', '哈克', '鞋匠的女兒', '守門的老人', '奈爾', '朵拉', '蓋文', '席恩', '一個很輕的聲音', '米洛', '艾絲', '某個人的爸爸'];
async function offer(run, title, sub) {
  const keys = Object.keys(BOON).filter(k => (run[k] || 0) < 3).sort(() => Math.random() - 0.5).slice(0, 3);
  const nm = NAMES.slice().sort(() => Math.random() - 0.5);
  const k = await pickBoon(keys.map((k, i) => [k, nm[i]]), run, title, sub);
  run[k] = (run[k] || 0) + 1; banner(`${BOON[k].n}${run[k] > 1 ? ' Lv' + run[k] : ''}`, BOON[k].d(run[k]));
}

// 營火聊天（沿用實驗四）：說話改成在場景裡演
const sayIn = lines => act(lines.map(([w, s]) => [ID[w] || null, s]));

export async function run(fight) {
  const G = load();
  setSay(sayIn); setDrone('calm'); revive(); setCamp(true); await fade(false);
  if (!G.seen.open) {
    await act([
      [null, '你是葛倫，燈芯村的鐵匠。三天前，你的女兒米拉下到地底，沒有回來。'],
      [null, '你在往下的第一個岔路口生了火。身後，有兩個腳步聲跟了上來。'],
      ['fia', '葛倫叔！不准趕我們回去，我已經想好十個理由了。'],
      ['al', '對、對不起……我們跟來了……', 'Hit_A'],
      ['fia', '繃帶我也帶了。我爸的，很好用。'],
      ['al', '還有這個。舊地圖。往下的路……有人用炭筆描過一遍。'],
      [null, '下面很深，一趟走不完。打不動了，就回到這堆火旁邊，下次再往下。'],
      ['fia', '走吧。米拉在等我們。'],
    ]);
    G.seen.open = 1; save(G);
  }
  for (;;) {
    if (G.last) {
      // 舊存檔：看過的地點場景，對應到新章節
      for (const [a, b] of [['land2', 'c_map'], ['land4', 'c_wall'], ['land6', 'c_arrows']]) if (G.seen[a]) G.seen[b] = 1;
      const pre = react(G), ch = CH.find(c => !G.seen[c.id]);
      let body = AFTER;
      if (ch && (!ch.need || ch.need(G))) { G.seen[ch.id] = 1; body = up(ch.lines(G)); }
      else if (ch) body = up(POINT(ch.wait));
      save(G); await act([...pre, ...body]);
      G.last = null; G.flags.retreated = null; save(G);
    }
    // 只來得及跟一個人好好說話
    const can = ['al', 'fia'].filter(id => G.know[id] < 2);
    if (can.length) {
      const c = await choose(null, '出發前，你還有一點時間。', [...can.map(id => (G.know[id] ? '再去找' : '坐到') + NM[id] + (G.know[id] ? '說話' : '旁邊')), '不用了']);
      if (c < can.length) {
        const ctx = { know: G.know, ch: G.ch, locked: { al: {}, fia: {}, gren: {} }, hp: {} };
        await (can[c] === 'al' ? talkAl : talkFia)(ctx); save(G);
      }
    }
    const c = await choose(null, `阿爾的地圖，描到了第 ${G.cp} 層。${G.best ? `（最深到過第 ${G.best} 層）` : ''}`, [`出發（從第 ${G.cp} 層開始）`, '先到這裡（會存檔）', '清除進度，從頭開始']);
    if (c === 1) return 'other';
    if (c === 2) { const ok = await choose(null, '確定要清除進度嗎？看過的劇情也會重來。', ['不要清除', '清除']); if (ok) { try { localStorage.removeItem(KEY); } catch (e) { /* 沒差 */ } return 'again'; } continue; }
    await dive(G, fight);
    await fade(true); revive(); setCamp(true); setDrone('calm'); await fade(false);
  }
}

async function dive(G, fight) {
  G.runs++; save(G);
  const ctx = { tale: true, know: G.know, ch: G.ch, hp: { gren: 15, al: G.know.al >= 2 ? 4 : 0, fia: G.know.fia >= 2 ? 4 : 0 },
    locked: { al: { ward: G.know.al ? null : '還不夠了解阿爾' }, fia: { band: G.know.fia ? null : '還不夠了解菲雅' }, gren: {} } };
  ctx.barks = mkBarks(ctx);
  const downs = [], boons = ctx.boons = {};
  // 從地圖上描到的地方出發：一路走下來的那幾層，也各撿一點（不然直接從深處出發會太弱）
  if (G.flags.embers) { const n = G.cp; for (let i = 1; i <= n; i++) await offer(boons, n > 1 ? `沿著地圖往下走，一路撿起餘燼（${i}/${n}）` : '出發前，撿起一點餘燼', i === 1 ? '握在手裡，暖暖的。決定這一趟要怎麼打。' : '同一個撿兩次會更強（最多 3 級）。'); }
  ctx.onDown = async id => { downs.push(id); await act([[id, id === 'al' ? '對、對不起……我……站不起來了……' : '……嘖。腿……不聽話了……']]); banner(`${NM[id]}受了重傷`, '退到後面，這一趟不能再打了'); };
  const mhp = id => BASE[id].hp + ctx.hp[id];
  let d = G.cp, cur = null;
  for (;;) {
    const f = floorOf(d); Object.assign(ctx, { set: { 1: f.foes }, mul: f.mul, cur, title: `第 ${d} 層` });
    if (f.foes.includes('rear') && !G.seen.rear) { G.seen.rear = 1; save(G); await act([[null, '身後傳來骨頭摩擦的聲音。有東西，從你們來的路上跟上來了。']]); }
    const r = await fight(1, ctx);
    if (ctx.retreatUsedBy) G.flags.retreated = ctx.retreatUsedBy;
    for (const id of ['al', 'fia']) if (r.hp[id] === 0 && !downs.includes(id)) downs.push(id);
    ctx.retreatUsedBy = null;
    if (r.grenDown) { G.last = { how: 'fall', d, downs }; save(G); await act([[null, '葛倫倒下了。']]); return; }
    G.best = Math.max(G.best, d);
    if (LAND[d] && !G.flags['land' + d]) { G.flags['land' + d] = 1; await act(up(LAND[d](G))); }
    if (LAND[d] && G.cp <= d) { G.cp = d + 1; banner('阿爾把這裡描在地圖上', `下次從第 ${d + 1} 層出發`); }
    save(G);
    if (G.flags.embers) await offer(boons, '骷髏散掉的地方，留下了一點餘燼', '撿一個。同一個撿兩次會更強（最多 3 級）。這一趟結束就會熄掉。');
    // 休息一下：菲雅幫大家包紮
    const k = isUp('fia') ? 0.3 : 0.15; cur = {};
    for (const id of ['gren', 'al', 'fia']) cur[id] = r.hp[id] > 0 ? Math.min(mhp(id), Math.round(r.hp[id] + k * mhp(id))) : 0;
    if (isUp('fia') && !G.seen.band) { G.seen.band = 1; save(G); await act([['fia', '坐好，別動。我爸的繃帶。'], [null, '菲雅幫每個人都包紮了一下。（每一層打完，回復 30% 生命；菲雅倒下的話只有 15%）']]); }
    else banner(isUp('fia') ? '菲雅幫大家包紮' : '你自己隨便包了一下', `生命回復 ${k * 100}%`);
    const hpS = ['gren', 'al', 'fia'].map(id => `${NM[id]} ${cur[id] > 0 ? `${cur[id]}/${mhp(id)}` : '倒下'}`).join('・');
    const c = await choose(null, `第 ${d} 層打完了。　${hpS}`, [`再往下（第 ${d + 1} 層）`, '回營火']);
    if (c === 1) { G.last = { how: 'back', d, downs }; save(G); return; }
    d++;
  }
}
