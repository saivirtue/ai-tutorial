// 實驗七：第一章《往下的路》。沿用實驗五＋六（一趟一趟往下、撿餘燼），只加兩件事：
// 1) 會變的東西：三個區域長得不一樣，每區有一個要想一下的新敵人
// 2) 終點：第 10 層的首領，打倒就是第一章的結局（不是無限往下）
import { choose, banner, fade, setDrone, wait, smp, duck } from './engine.js?v=e7a';
import { act, setCamp, revive, isUp, pickBoon, setZone } from './auto.js?v=e7a';
import { floorOf, ZONE, START, BASE, BOON } from './rules.js?v=e7a';
import { mkBarks, talkAl, talkFia, setSay } from './tale.js?v=e7a';

const NM = { gren: '葛倫', al: '阿爾', fia: '菲雅' }, ID = { 阿爾: 'al', 菲雅: 'fia', 葛倫: 'gren' };
const KEY = 'ember-v2-e7';
const fresh = () => ({ v: 1, runs: 0, best: 0, cp: 1, seen: {}, know: { al: 0, fia: 0 }, ch: {}, flags: {}, last: null, falls: 0 });
function load() { try { const g = JSON.parse(localStorage.getItem(KEY)); if (g && g.v === 1) return g; } catch (e) { /* 沒存過 */ } return fresh(); }
function save(G) { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* 無痕模式存不了，照樣能玩 */ } }
const up = lines => lines.filter(l => !l[0] || l[0] === 'gren' || l[0] === 'boss' || isUp(l[0]));

// ---------- 回到營火：先對這一趟有反應 ----------
function react(G) {
  const L = G.last, out = [];
  if (L.how === 'win') return out;
  if (L.how === 'fall') {
    const n = ++G.falls, st = ['al', 'fia'].filter(id => !L.downs.includes(id));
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
    for (const id of L.downs) { out.push([null, `你背著${NM[id]}，回到營火旁。`]);
      if (id === 'al') out.push(...(G.seen.dAl ? [['al', '……對不起。']] : [['al', '對不起……我又拖累大家了。'], ['fia', '手伸出來。我爸的繃帶，別浪費。'], [null, '菲雅幫阿爾纏了兩圈，打了一個很醜的結。']])), G.seen.dAl = 1;
      else out.push(...(G.seen.dFia ? [['fia', '小傷啦。']] : [['fia', '小傷啦，不要那樣看我。'], [null, '她單手給自己纏繃帶，纏了三次都沒纏好。阿爾默默捏住了另一頭。']])), G.seen.dFia = 1; }
    if (!L.downs.length) out.push(G.seen.back1 ? ['fia', '回來啦。'] : ['fia', '回來啦？……我明明還可以打的。']), G.seen.back1 = 1;
  }
  if (G.flags.retreated && !G.seen.pass) { G.seen.pass = 1; out.push(G.flags.retreated === 'al' ? ['al', '剛剛……謝謝你叫我退下。'] : ['fia', '剛剛幹嘛叫我退下。……好啦，謝謝。']); }
  return up(out);
}
// ---------- 再推進一章（每趟回來一章；有的要先走到某個地方） ----------
const CH = [
  { id: 'c_map', lines: () => [
    [null, '阿爾攤開那張舊地圖，用炭筆把今天走過的路描上去。'], [null, '原本就有一條線，很直，一路往下。他描的那條，歪歪扭扭跟在後面。'],
    ['fia', '你的線好醜。'], ['al', '……她的線比較直。'], ['fia', '她？'], ['al', '沒、沒事！', 'Hit_A'], [null, '阿爾把地圖摺起來，摺得很快。']] },
  { id: 'c_ember', lines: G => [
    ['fia', '欸，阿爾。你撿那些發光的灰的時候，是不是會發呆？'], ['al', '……妳也聽到了？'], ['fia', '聽到什麼？'],
    ['al', '撿起來的時候……好像有人很小聲地，說了一個名字。'], ['fia', '……'], ['fia', '我以為只有我。'], [null, '兩個人都沒有再說話。']] },
  { id: 'c_fire', lines: () => [
    ['fia', '欸。你們有沒有覺得，火比昨天亮？'], ['al', '……有嗎？'], ['fia', '我們又沒加柴。'],
    [null, '你看著火。它確實比剛生起來的時候大了一圈。柴卻一根都沒少。'], ['al', '米拉說過……火不一定要拿來燒東西。'], ['fia', '那它現在在燒什麼？'], [null, '沒有人回答。']] },
  { id: 'c_secret', need: G => G.flags.land3, wait: 3, lines: G => G.know.al >= 2 ? [
    ['fia', '米拉怎麼知道要往這邊走？下面的路明明那麼多條。'], [null, '阿爾看了你一眼。'], ['fia', '……什麼？你們兩個瞞著我什麼？'],
    ['al', '地圖是我借她的。我跟葛倫叔說過了。'], ['fia', '你——'], [null, '菲雅舉起手，又放下。'], ['fia', '……笨蛋。'], ['fia', '那她有沒有說，她要下來做什麼？'], ['al', '……再讓我想一下。有一句話，我一直不知道是什麼意思。']] : [
    ['fia', '米拉怎麼知道要往這邊走？下面的路明明那麼多條。'], [null, '阿爾低著頭，手指捏著地圖的邊。'],
    ['fia', '阿爾。你知道什麼，對不對。'], ['al', '……我答應過她，不說的。'], ['fia', '她現在在下面耶！'], ['al', '我知道！', 'Hit_A'],
    [null, '阿爾的聲音在石壁上撞了好幾次。他自己也嚇了一跳。'], ['al', '……對不起。再讓我想一下。']] },
  { id: 'c_wall', need: G => G.flags.land3, wait: 3, lines: G => [
    [null, '沒有人先開口。火劈啪響。'], ['fia', '……點火，不是讓村子活下去的事嗎？'], ['fia', '我爸就是被選上，下去點火的。'],
    ['al', G.know.al >= 2 ? '……這就是她要確認的事。她借地圖的時候，就在想了。' : '……'],
    ['fia', '葛倫叔。我爸，到底去了哪裡？'], [null, '你回答不出來。菲雅一直到睡著，手裡都握著那捲繃帶。']] },
  { id: 'c_list', need: G => G.flags.land6, wait: 6, lines: () => [
    ['fia', '名冊上，我爸那一頁寫的是四年前。'], ['fia', '他下去之後，那年冬天村子特別暖。大家都這樣說。'], ['al', '……'],
    ['al', '名冊上的人，沒有一個回來過。'], ['fia', '可是火每年都有點起來啊。'], [null, '營火又亮了一點。這次，三個人都看見了。']] },
  { id: 'c_arrows', need: G => G.flags.land6, wait: 6, lines: () => [
    [null, '菲雅坐得離火很近。箭袋裡，多了幾支很舊的箭。'], ['fia', '米拉在牆上寫「我數到四十六」。'], ['al', '名冊上……剛好四十六個名字。'],
    ['fia', '……我爸是第幾個？'], ['al', '第四十三個。'], [null, '菲雅沒有再問下去。她把一支舊箭，在手指上轉了很久。']] },
  { id: 'c_ask', need: G => G.seen.c_arrows, lines: () => [
    ['al', '葛倫叔。我想好了。'], ['al', '米拉來借地圖那天晚上，問了我一個問題。'], ['al', '她說：「阿爾，如果火燒的不是柴呢？」'],
    ['al', '我那時候……以為她在開玩笑。'], [null, '火堆輕輕地響了一聲，像是在聽。']] },
  { id: 'c_after', need: G => G.flags.done, wait: 10, lines: () => [
    [null, '菲雅把那團包著繃帶的餘燼，放在離火最遠的地方。'], ['fia', '……不要讓它靠近火。'], [null, '沒有人問為什麼。'],
    ['al', '……葛倫叔。我們之前撿的那些，用掉的那些……'], [null, '阿爾沒有說完。'],
    [null, '（第一章到這裡。之後還能再下去，試試不同的組合）']] },
];
const POINT = d => d >= 10 ? [['fia', '最下面那扇門……我們一定過得去。'], ['al', '嗯。']] : [['al', `她的線……一直往下，畫到第 ${d} 層那邊。`], ['fia', '那就走到那裡啊。']];
const AFTER = [[null, '火很小，可是很暖。沒有人說話。']];

// ---------- 走到每一區的盡頭，才看到的東西（米拉和菲雅爸爸留下的） ----------
const LAND = {
  3: G => [[null, '迴廊的盡頭，牆上有一個炭筆畫的箭頭，指著往下的路。'], ['al', '跟地圖上的線……是一樣的炭筆。'], ['fia', '米拉來過這裡！', 'Cheer'],
    [null, '箭頭下面，有一行字。字刻得很深，像是用髮簪一筆一筆挖出來的。'], [null, '你認得這個字跡。你教她寫字的時候，她總是把「火」的最後一筆拉得很長。'],
    [null, '「不要再點火了」'], [null, '下面還有一行，很小，像是後來才補上的：'], [null, '「我數到四十六」'],
    ['fia', '……這是什麼意思？'], ['al', '字的旁邊……沒有血。她刻的時候，還好好的。'], ...(G.know.al >= 2 ? [['al', '……這就是她要確認的事。']] : [])],
  6: () => [[null, '書架的最深處，攤著一本很厚的冊子。每一頁只有一個名字，旁邊寫著年份。'], ['al', '……點火的人。一年一個。'],
    [null, '菲雅一頁一頁地翻。翻到後面，手停住了。'], ['fia', '……我爸在這裡。'],
    [null, '最後一頁是空的。空白的地方，有一行炭筆字：「下一個是誰？」'], ['al', '是米拉的字。'],
    [null, '書架下面，有一個破掉的箭袋。每一支箭的尾巴，都刻著一道短短的線。'], ['fia', '……這是我爸削的箭。'],
    [null, '菲雅把箭一支一支撿起來，放進自己的箭袋。'], [null, '往下的階梯，吹上來一陣熱風。']],
  9: R => [[null, '越往下越熱。牆上的石頭摸起來是溫的。'],
    ['al', `葛倫叔……剛剛撿的餘燼，我聽到的名字是「${R.names[0] || '莉娜'}」。`], ['al', '名冊上……也有這個名字。'], [null, '沒有人接話。'],
    [null, '前面有一扇很高的門。門縫裡透出光。門前有人來回走著，腳步很重。']],
};
const BOSS_IN = [[null, '門前站著一個人。'], [null, '他的半邊身體是黑的，像燒過的木頭；另外半邊，還看得出是個獵人。背上的箭袋，箭尾都刻著一道線。'],
  ['boss', '……回去。'], ['fia', '我們要過去。我們在找人。'], ['boss', '這裡沒有人。'], ['boss', '……只有火。回去。']];
const ENDING = [
  [null, '獵人跪了下來。他沒有倒下——他散開了。像一堆燒過頭的炭，慢慢塌成一團光。'],
  [null, '那是你們一路撿的東西。餘燼。只是這一團，大得要用兩隻手捧。'],
  ['al', '……菲雅，不要碰——'], [null, '菲雅已經把它捧起來了。'], [null, '她很久都沒有說話。'],
  ['fia', '……他說，'], ['fia', '「繃帶要綁兩圈，結要打在外面，才不會壓到傷口。」'], ['fia', '這是我爸的聲音。'],
  [null, '阿爾低頭看著自己的手。看著這一路上，從骷髏散掉的地方撿起來、用掉的那些光。'],
  ['al', '……那，之前那些……'], [null, '沒有人回答。'],
  [null, '菲雅解下手腕上的繃帶，把那團餘燼一圈、一圈包起來。結打在外面。'],
  ['fia', '這一個，我不用。'],
  [null, '他守著的門後面，有一盞提燈。燈還是溫的。是米拉的。'],
  [null, '提燈旁邊，往下的路，還很長。'],
];

// ---------- 撿餘燼：聽到一個名字（伏筆，不解釋） ----------
const NAMES = ['莉娜', '老歐', '塔克', '珊', '布雷', '維克', '小雀', '洛恩', '伊妲', '哈克', '鞋匠的女兒', '守門的老人', '奈爾', '朵拉', '蓋文', '席恩', '一個很輕的聲音', '米洛', '艾絲', '某個人的爸爸'];
async function offer(R, title, sub) {
  const bo = R.boons, keys = Object.keys(BOON).filter(k => (bo[k] || 0) < 3).sort(() => Math.random() - 0.5).slice(0, 3);
  const nm = NAMES.slice().sort(() => Math.random() - 0.5);
  const k = await pickBoon(keys.map((k, i) => [k, nm[i]]), bo, title, sub);
  R.names.unshift(nm[keys.indexOf(k)]);
  bo[k] = (bo[k] || 0) + 1; banner(`${BOON[k].n}${bo[k] > 1 ? ' Lv' + bo[k] : ''}`, BOON[k].d(bo[k]));
}
const sayIn = lines => act(lines.map(([w, s]) => [ID[w] || null, s]));

export async function run(fight) {
  const G = load();
  setSay(sayIn); setDrone('camp'); revive(); setZone(1); setCamp(true); await fade(false);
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
      const pre = react(G), ch = G.flags.done && !G.seen.c_after ? CH.find(c => c.id === 'c_after') : CH.find(c => !G.seen[c.id]);
      let body = AFTER;
      if (ch && (!ch.need || ch.need(G))) { G.seen[ch.id] = 1; body = up(ch.lines(G)); }
      else if (ch && ch.wait) body = up(POINT(ch.wait));
      save(G); await act([...pre, ...body]);
      G.last = null; G.flags.retreated = null; save(G);
    }
    const can = ['al', 'fia'].filter(id => G.know[id] < 2);
    if (can.length && G.runs) {
      const c = await choose(null, '出發前，你還有一點時間。', [...can.map(id => (G.know[id] ? '再去找' : '坐到') + NM[id] + (G.know[id] ? '說話' : '旁邊')), '不用了']);
      if (c < can.length) { const ctx = { know: G.know, ch: G.ch, locked: { al: {}, fia: {}, gren: {} }, hp: {} }; await (can[c] === 'al' ? talkAl : talkFia)(ctx); save(G); }
    }
    const z = ZONE(G.cp);
    const c = await choose(null, `阿爾的地圖，描到了「${z.n}」。${G.flags.done ? '（第一章已打完）' : G.best ? `（最深到過第 ${G.best} 層）` : '（一共 10 層，最下面有一扇門）'}`,
      [`出發（從第 ${G.cp} 層開始）`, ...(G.cp > 1 ? ['從第 1 層出發'] : []), '先到這裡（會存檔）', '清除進度，從頭開始']);
    const opts = G.cp > 1 ? ['go', 'go1', 'stop', 'reset'] : ['go', 'stop', 'reset'], o = opts[c];
    if (o === 'stop') return 'other';
    if (o === 'reset') { const ok = await choose(null, '確定要清除進度嗎？看過的劇情也會重來。', ['不要清除', '清除']); if (ok) { try { localStorage.removeItem(KEY); } catch (e) { /* 沒差 */ } return 'again'; } continue; }
    await dive(G, fight, o === 'go1' ? 1 : G.cp);
    await fade(true); revive(); setZone(1); setCamp(true); setDrone('camp'); await fade(false);
  }
}

async function dive(G, fight, from) {
  G.runs++; save(G);
  const ctx = { tale: true, know: G.know, ch: G.ch, hp: { gren: 15, al: G.know.al >= 2 ? 4 : 0, fia: G.know.fia >= 2 ? 4 : 0 },
    locked: { al: { ward: G.know.al ? null : '還不夠了解阿爾' }, fia: { band: G.know.fia ? null : '還不夠了解菲雅' }, gren: {} } };
  ctx.barks = mkBarks(ctx);
  const R = { boons: {}, names: [] }, downs = []; ctx.boons = R.boons;
  setDrone('explore');
  if (from === 1) await offer(R, '出發前，撿起一點餘燼', G.runs === 1 ? '握在手裡，暖暖的，好像有人在耳邊說了一個名字。它會改變大家怎麼打，只在這一趟有效。同一個撿兩次會更強（最多 3 級）。' : '決定這一趟要怎麼打。');
  else for (let i = 1; i <= from; i++) await offer(R, `沿著地圖往下走，一路撿起餘燼（${i}/${from}）`, i === 1 ? '從地圖描到的地方出發：走下來的那幾層，也各撿一點。' : '同一個撿兩次會更強（最多 3 級）。');
  ctx.onDown = async id => { downs.push(id); await act([[id, id === 'al' ? '對、對不起……我……站不起來了……' : '……嘖。腿……不聽話了……']]); banner(`${NM[id]}受了重傷`, '退到後面，這一趟不能再打了'); };
  const mhp = id => BASE[id].hp + ctx.hp[id];
  let d = from, cur = null;
  for (;;) {
    const f = floorOf(d), z = ZONE(d);
    setZone(d); if (START.includes(d) || d === 10) { banner(z.n, d === 10 ? '' : `第 ${z.i} 區`); smp('door', 0.5); }
    if (d === 4 && !G.seen.z2) { G.seen.z2 = 1; save(G); await act([[null, '階梯的底部很安靜。一排一排的書架，一直排到看不見的地方。'], ['al', '……這裡的書，都沒有灰塵。'], ['fia', '那就是有人在看囉。']]); }
    if (d === 7 && !G.seen.z3) { G.seen.z3 = 1; save(G); await act([[null, '地板換成了鐵柵。柵欄底下，紅紅的，像是很深的地方有火。'], ['fia', '好熱……'], ['al', '有些骷髏的骨頭裡……也在發紅。小心它們。']]); }
    if (d === 10) { setDrone('quiet'); await act(up(BOSS_IN)); }
    Object.assign(ctx, { foes: f.foes, mul: f.mul, cur, d, title: d === 10 ? '門前' : `第 ${d} 層・${z.n}` });
    if (d >= 9) ctx.title = d === 10 ? '門前・燒了一半的獵人' : ctx.title;
    if (f.foes.includes('rear') && !G.seen.rear) { G.seen.rear = 1; save(G); await act([[null, '身後傳來骨頭摩擦的聲音。有東西，從你們來的路上跟上來了。']]); }
    const r = await fight(1, ctx);
    if (ctx.retreatUsedBy) G.flags.retreated = ctx.retreatUsedBy;
    for (const id of ['al', 'fia']) if (r.hp[id] === 0 && !downs.includes(id)) downs.push(id);
    ctx.retreatUsedBy = null;
    if (r.grenDown) { G.last = { how: 'fall', d, downs }; save(G); smp('lose', 0.6); await act([[null, '葛倫倒下了。']]); return; }
    G.best = Math.max(G.best, d);
    if (d === 10) {
      G.flags.done = 1; G.last = { how: 'win', d, downs }; save(G);
      setDrone('quiet'); duck(60, 0.2); await wait(800);
      await act(ENDING); smp('belld', 0.5, 0.7);
      banner('第一章・往下的路', '完'); await wait(3500);
      return;
    }
    if (LAND[d] && !G.flags['land' + d]) { G.flags['land' + d] = 1; setDrone('quiet'); await act(up(LAND[d](d === 9 ? R : G))); }
    if (START.includes(d + 1) && G.cp < d + 1) { G.cp = d + 1; banner('阿爾把這裡描在地圖上', `下次可以從第 ${d + 1} 層出發`); smp('page', 0.5); }
    save(G); setDrone('explore');
    await offer(R, '骷髏散掉的地方，留下了一點餘燼', '撿一個。同一個撿兩次會更強（最多 3 級）。這一趟結束就會熄掉。');
    const k = isUp('fia') ? 0.3 : 0.15; cur = {};
    for (const id of ['gren', 'al', 'fia']) cur[id] = r.hp[id] > 0 ? Math.min(mhp(id), Math.round(r.hp[id] + k * mhp(id))) : 0;
    if (isUp('fia') && !G.seen.band) { G.seen.band = 1; save(G); await act([['fia', '坐好，別動。我爸的繃帶。'], [null, '菲雅幫每個人都包紮了一下。（每一層打完，回復 30% 生命；菲雅倒下的話只有 15%）']]); }
    else banner(isUp('fia') ? '菲雅幫大家包紮' : '你自己隨便包了一下', `生命回復 ${k * 100}%`);
    const hpS = ['gren', 'al', 'fia'].map(id => `${NM[id]} ${cur[id] > 0 ? `${cur[id]}/${mhp(id)}` : '倒下'}`).join('・');
    const next = d + 1 === 10 ? '走向那扇門（首領）' : `再往下（第 ${d + 1} 層${START.includes(d + 1) ? `・${ZONE(d + 1).n}` : ''}）`;
    const c = await choose(null, `第 ${d} 層打完了。　${hpS}`, [next, '回營火']);
    if (c === 1) { G.last = { how: 'back', d, downs }; save(G); return; }
    d++;
  }
}
