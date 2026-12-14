// 實驗五：一趟一趟往下。
// 營火是起點。往下一層打一場，打完決定「再往下」還是「回營火」。血不會補滿，越深越強。
// 每次回到營火，都演一段沒看過的（看過的不再演）；劇情在場景裡演，不放在黑框裡。
// 阿爾的地圖＝存檔點：走到有米拉痕跡的那一層，就描上去，下次從那裡出發。
import { choose, banner, fade, setDrone, wait, modal } from './engine.js?v=e5c';
import { act, setCamp, revive, isUp, floorOf, BASE } from './auto.js?v=e5c';
import { mkBarks, talkAl, talkFia, setSay } from './tale.js?v=e5c';

const NM = { gren: '葛倫', al: '阿爾', fia: '菲雅' }, ID = { 阿爾: 'al', 菲雅: 'fia', 葛倫: 'gren' };
const KEY = 'ember-v2-run';
const fresh = () => ({ v: 1, runs: 0, best: 0, cp: 1, seen: {}, know: { al: 0, fia: 0 }, ch: {}, flags: {}, last: null });
function load() { try { const g = JSON.parse(localStorage.getItem(KEY)); if (g && g.v === 1) return g; } catch (e) { /* 沒存過 */ } return fresh(); }
function save(G) { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* 無痕模式存不了，照樣能玩 */ } }
// 只留下還站著的人說的話
const up = lines => lines.filter(l => !l[0] || l[0] === 'gren' || isUp(l[0]));

// ---------- 回到營火時演的一段（每段只演一次，排前面的先演） ----------
const SCENES = [
  { id: 'fall1', when: G => G.last.how === 'fall', lines: G => {
    const st = ['al', 'fia'].filter(id => !G.last.downs.includes(id));
    return [[null, '你睜開眼睛。營火在燒，你躺在火堆旁邊。'],
      ...(st.includes('fia') ? [['fia', '你醒啦！……你嚇死我了。', 'Hit_A'], ['fia', '我拖你回來的。你好重。'], [null, '你的手臂上，纏著一圈洗得發白的繃帶。']]
        : st.includes('al') ? [['al', '葛、葛倫叔……你醒了……'], ['al', '我拖你回來的……我的手到現在還在抖。']]
        : [['fia', '……葛倫叔，我們是怎麼回來的？'], ['al', '我、我倒下的時候，最後看到的是……火。'], ['fia', '我也是。醒來就在這裡了。']]),
      [null, '火好像比你們出發的時候，亮了一點。']]; } },
  { id: 'land2', when: G => G.flags.land2, lines: () => [
    [null, '阿爾攤開那張舊地圖，用炭筆把今天走過的路描上去。'], [null, '原本那條線旁邊，多了一條新的，歪歪扭扭。'],
    ['fia', '你的線好醜。'], ['al', '……她的線比較直。'], ['fia', '她？'], ['al', '沒、沒事！', 'Hit_A'], ['al', '描好了。下次……從那裡出發就好。']] },
  { id: 'land4', when: G => G.flags.land4, lines: G => [
    [null, '沒有人先開口。火劈啪響。'], ['fia', '……點火，不是讓村子活下去的事嗎？'], ['fia', '我爸就是被選上，下去點火的。'],
    ['al', G.know.al >= 2 ? '……這就是她要確認的事。她跟我借地圖的時候，就在想這件事了。' : '……'],
    ['fia', '葛倫叔。我爸，到底去了哪裡？'], [null, '你回答不出來。菲雅一直到睡著，手裡都握著那捲繃帶。']] },
  { id: 'land6', when: G => G.flags.land6, lines: () => [
    [null, '菲雅坐得離火很近。箭袋裡，多了幾支很舊的箭。'], ['fia', '他削箭的時候，尾巴都會刻一道。我也是跟他學的。'],
    ['fia', '……他在那裡，等了多久啊。'], ['al', '（小聲）換我們……去找他。'], ['fia', '……嗯。'], ['fia', '等人很討厭。所以這次，換我們去找。']] },
  { id: 'down_al', when: G => G.last.downs.includes('al'), lines: () => [
    ['al', '對不起……我又拖累大家了。'], ['fia', '手伸出來。'], ['al', '我、我沒事……'], ['fia', '我爸的繃帶，別浪費。伸出來。'],
    [null, '菲雅幫阿爾纏了兩圈，打了一個很醜的結。'], ['al', '……謝謝。下次換我罩住你。'], ['fia', '先罩住你自己啦。']] },
  { id: 'down_fia', when: G => G.last.downs.includes('fia'), lines: () => [
    ['fia', '小傷啦，不要那樣看我。'], [null, '她把繃帶咬在嘴裡，用一隻手幫自己纏。纏了三次都沒纏好。'],
    ['al', '……我拉著。你纏。', 'Spellcast_Raise'], [null, '阿爾捏著繃帶的另一頭，一動也不敢動。'], ['fia', '……謝啦。'], ['fia', '不准跟別人說。']] },
  { id: 'back1', when: G => G.last.how === 'back', lines: () => [
    ['fia', '回來啦？……我明明還可以打的。'], ['al', '我覺得回來很好……我的腿在抖。'], [null, '你把斧頭靠在火邊。休息，也是往下走的一部分。']] },
  { id: 'kick', when: G => G.best >= 3, lines: () => [
    ['al', '好，這次我一定——', 'Hit_A'], [null, '阿爾踢到一塊石頭，差點跌進火裡。'], ['fia', '第四十二顆。'], ['al', '你、你有在數喔？'], ['fia', '不然很無聊啊。'], [null, '你好像很久沒聽見有人笑了。']] },
  { id: 'pass', when: G => G.flags.retreated, lines: G => G.flags.retreated === 'al'
    ? [['al', '葛倫叔……剛剛謝謝你叫我退下。'], ['al', '可是下次……我想試著撐久一點。'], ['fia', '說得好像你撐得住一樣。'], ['al', '……我會練的。']]
    : [['fia', '剛剛幹嘛叫我退下。我還能打的。'], ['al', '你的血都快沒了耶。'], ['fia', '……'], ['fia', '……好啦。謝謝。']] },
];
const IDLE = [
  [[null, '菲雅在削箭。阿爾抱著膝蓋，看著火。'], ['fia', '再下去一點，就能找到她了吧。']],
  [[null, '阿爾把地圖攤開，又摺起來，又攤開。'], ['al', '我、我只是在確認路……']],
  [['fia', '葛倫叔，你的斧頭缺了一個口。'], ['fia', '回去之後，你要教我打鐵喔。']],
  [[null, '火很小，可是很暖。沒有人說話。']],
  [['al', '米拉說過，火不一定要拿來燒東西。'], ['al', '……我一直在想這句話。']],
];

// 走到某一層、打完之後才看到的東西（米拉留下的痕跡）
const LAND = {
  2: () => [[null, '石室的角落，牆上有一個炭筆畫的箭頭，指著往下的路。'], ['al', '跟地圖上的線……是一樣的炭筆。'], ['fia', '米拉來過這裡！', 'Cheer']],
  4: G => [[null, '石室的盡頭，牆上有一行字。字刻得很深，像是用髮簪一筆一筆挖出來的。'], [null, '你認得這個字跡。她總是把「火」的最後一筆，拉得很長。'],
    [null, '「不要再點火了」'], ['fia', '……這是什麼意思？'], ['al', '字的旁邊……沒有血。她刻的時候，還好好的。'], ...(G.know.al >= 2 ? [['al', '……這就是她要確認的事。']] : [])],
  6: () => [[null, '階梯的轉角，有一個破掉的箭袋。裡面的箭都很舊了。'], [null, '每一支箭的尾巴，都刻著一道短短的線。'], ['fia', '……'], ['fia', '這是我爸的。'],
    [null, '菲雅把箭一支一支撿起來，放進自己的箭袋。'], [null, '再往下，階梯的底部透出暖暖的光。像是火。'], [null, '（實驗五的劇情到這裡。之後還能繼續往下，越深越難）']],
};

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
      const sc = SCENES.find(s => !G.seen[s.id] && s.when(G));
      const pre = G.last.how === 'fall' && (!sc || sc.id !== 'fall1') ? [[null, '你又在營火旁醒來。不知道是誰，把你拖了回來。']] : [];
      if (sc) { G.seen[sc.id] = 1; save(G); await act([...pre, ...up(sc.lines(G))]); }
      else await act([...pre, ...IDLE[G.runs % IDLE.length]]);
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
  const downs = [];
  ctx.onDown = async id => { downs.push(id); await act([[id, id === 'al' ? '對、對不起……我……先休息一下……' : '……嘖。我先……回去等你們……']]); banner(`${NM[id]}倒下了`, '這一趟沒辦法再打了'); };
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
