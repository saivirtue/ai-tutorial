// 目標、擺飾、結局以後搬進來的人。改字改這裡
// 擺飾：t 放在哪裡（floor 地上、rug 地毯、wall 牆上、hang 天花板），tag 是什麼感覺，n 是在小圖裡的第幾格
export const DECOR = {
  armchair: { name: '紅沙發椅', t: 'floor', tag: 'soft' }, sofa: { name: '綠沙發', t: 'floor', tag: 'soft', w: .75 }, lampstand: { name: '立燈', t: 'floor', tag: 'light' }, fern: { name: '大盆栽', t: 'floor', tag: 'green' }, cactus: { name: '仙人掌', t: 'floor', tag: 'green' }, gramophone: { name: '留聲機', t: 'floor', tag: 'fun' }, fishbowl: { name: '金魚缸', t: 'floor', tag: 'fun' },
  candles: { name: '四根蠟燭', t: 'floor', tag: 'light' }, bear: { name: '大熊玩偶', t: 'floor', tag: 'soft' }, xmas: { name: '掛滿燈的樹', t: 'floor', tag: 'light' }, cake: { name: '莓果蛋糕', t: 'floor', tag: 'fun' }, cat: { name: '睡著的貓', t: 'floor', tag: 'fun' }, chest: { name: '舊寶箱', t: 'floor', tag: 'fun' },
  goatpic: { name: '城主的畫像', t: 'wall', tag: 'wall' }, sunpic: { name: '有太陽的畫', t: 'wall', tag: 'wall' }, mirror: { name: '金邊鏡子', t: 'wall', tag: 'wall' }, wreath: { name: '松枝花圈', t: 'wall', tag: 'green' }, map: { name: '畫了叉叉的地圖', t: 'wall', tag: 'wall' }, shelf: { name: '小層架', t: 'wall', tag: 'wall' },
  paperlamp: { name: '紙燈籠', t: 'hang', tag: 'light' }, mobile: { name: '星星吊飾', t: 'hang', tag: 'light' }, flags: { name: '三角旗', t: 'hang', tag: 'fun', w: 1.1 }, herbs: { name: '曬乾的香草', t: 'hang', tag: 'green' },
  rugsun: { name: '太陽地毯', t: 'rug', tag: 'soft', w: .85 }, ruglong: { name: '長條地毯', t: 'rug', tag: 'soft', w: .95 }, rugfluffy: { name: '毛毛地毯', t: 'rug', tag: 'soft', w: .75 },
};
Object.values(DECOR).forEach((d, i) => d.n = i);
export const DIDS = Object.keys(DECOR), TAGS = { light: '會亮的', soft: '軟軟的', green: '綠綠的', wall: '掛牆上的', fun: '有趣的' };
// 蓋好一間就送一樣；第一次在那裡動手，再送一樣
export const ROOMGIFT = { kitchen: 'herbs', forge: 'candles', library: 'shelf', bath: 'fern', garden: 'cactus', bedroom: 'rugfluffy', stage: 'flags', tea: 'paperlamp', star: 'mobile', tailor: 'ruglong', cellar: 'chest', coop: 'cat', toys: 'bear', post: 'map', greenhouse: 'wreath', lookout: 'sunpic', windmill: 'rugsun', lake: 'fishbowl', tree: 'xmas', homewood: 'armchair', homebrick: 'rugsun', homeblue: 'lampstand', market: 'chest' };
export const VERBGIFT = { kitchen: 'cake', stage: 'gramophone', tea: 'sofa', star: 'lampstand', tailor: 'mirror', forge: 'armchair', library: 'goatpic', bath: 'fern', bedroom: 'candles', toys: 'xmas', post: 'wreath', lookout: 'flags', windmill: 'lampstand', tree: 'cactus' };
// 每件事大約會讓火多幾格（小牌子上的數字）
export const EARN = { kitchen: 8, stage: 7, tea: 7, star: 7, tailor: 4, library: 4, bath: 6, bedroom: 5, toys: 7, post: 8, lookout: 5, windmill: 5, tree: 3 };

const count = (o, f) => Object.values(o).filter(f).length;
export const housed = s => count(s.cells, c => c.fam !== undefined && c.state === 'built'), cosy = s => count(s.cells, c => c.cosy), decoCount = s => Object.values(s.cells).reduce((n, c) => n + (c.deco?.length || 0), 0), FAMN = s => Math.min(10, count(s.cells, c => c.ring) || 10);
// 一次只給一個目標。p 回傳 [現在, 要多少]
export const GOALS = [
  { id: 'first', text: '點亮第一間黑房間', how: '點一下黑黑的地方，用火把它點亮。', p: s => [s.dug, 1], gift: 'candles' },
  { id: 'hand', text: '在房間裡動手做一件事', how: '房間上面的小牌子就是你能做的事，數字是火會多幾格。', p: s => [Object.values(s.uses).reduce((a, b) => a + b, 0) + s.picked, 1], fire: 5 },
  { id: 'deco', text: '幫一間房間擺上東西', how: '點右上角的椅子，挑一間房間開始佈置。有擺東西的房間，來的人會多留一點火。', p: s => [decoCount(s), 1], gift: 'rugsun' },
  { id: 'dug3', text: '點亮 3 間，讓外面看得到光', how: '光夠亮，外面的人才找得到這裡。', p: s => [s.dug, 3], gift: 'lampstand' },
  { id: 'mem', text: '陪山羊想起一件事', how: '山羊站在大火堆旁邊。他頭上有光的時候，點他。', p: s => [s.mem, 1], fire: 10 },
  { id: 'knock', text: '幫敲門的人開一次門', how: '有人來的時候，地面上會寫「咚咚咚」。', p: s => [Object.keys(s.knock.seen).length + s.knock.soup + s.folk.filter(p => p.home).length, 1], gift: 'armchair' },
  { id: 'lost', text: '找到走散的三個人', how: '他們躲在黑房間裡。有香味、有哼歌、有翻書聲的，就是了。', p: s => [s.folk.filter(p => /^(aqie|momo|lingling)$/.test(p.id)).length, 3], gift: 'gramophone' },
  { id: 'dug7', text: '點亮 7 間', how: '亮到七間，樓梯最底下的門才看得到。', p: s => [s.dug, 7], fire: 15 },
  { id: 'deep', text: '讓樓梯通到第 5 層', how: '每一層點亮一間，就能再往下一層。', p: s => [s.lowest(), 5], gift: 'sofa' },
  { id: 'fire', text: '把火養到 100', how: '門很重，要很大的火才推得開。', p: s => [Math.floor(s.fire), 100], hold: 1, fire: 0 },
  { id: 'gate', text: '打開最底下的門', how: '點最底下的門。', p: s => [s.over ? 1 : 0, 1], gift: 'goatpic' },
  { id: 'house', text: '讓外面來的人都有家', how: '城變寬了，往兩邊再蓋。每多一間，就有一戶搬進去。', p: s => [housed(s), FAMN(s)], gift: 'cake' },
  { id: 'cosy', text: '讓每一戶都住得舒服', how: '每一戶有兩樣想要的東西。點右上角的椅子，幫他們佈置。', p: s => [cosy(s), FAMN(s)], gift: 'cat', last: 1 },
];
// 結局以後搬進來的十戶。want 是他們想要的兩種擺飾
export const FAMS = [
  { name: '芝麻', who: '走路會掉東西的人', want: ['light', 'soft'], hi: '這裡都是我的嗎？……那我可以掉東西在地上嗎？', ty: '晚上起來喝水，不會踢到腳了。' },
  { name: '老麥', who: '以前種田的人', want: ['green', 'soft'], hi: '有牆。有屋頂。夠了，真的夠了。', ty: '葉子朝著燈長。它們也住慣了。' },
  { name: '雨傘', who: '一直帶著傘，因為怕雪', want: ['wall', 'light'], hi: '在裡面還要撐傘嗎？不用喔？', ty: '傘我掛起來了。以後不用了。' },
  { name: '湯圓', who: '跟妹妹走散，又找到了', want: ['soft', 'fun'], hi: '妹妹說她要睡靠牆那邊。', ty: '妹妹說，今天不想出門。這裡最好玩。' },
  { name: '二毛', who: '什麼都要問價錢', want: ['fun', 'wall'], hi: '這間多少錢？……不用錢？你再說一次。', ty: '這個不賣。這個也不賣。都不賣。' },
  { name: '橘子', who: '唱歌會走音，還是要唱', want: ['fun', 'green'], hi: '隔壁聽得到嗎？聽得到更好。', ty: '花聽我唱歌，開得比較快。我試過了。' },
  { name: '鐵婆', who: '手很粗，心很細', want: ['light', 'wall'], hi: '門軸要上油。我自己來，你坐。', ty: '看得清楚了。針也穿得過去了。' },
  { name: '回回', who: '走丟過十二次的人', want: ['wall', 'soft'], hi: '你可以幫我在門上做個記號嗎？我會忘記是哪間。', ty: '我今天只走錯一次！' },
  { name: '小豆', who: '最小的一個，自己走來的', want: ['soft', 'light'], hi: '我可以住有燈的地方嗎？', ty: '我睡著了。我是說，我昨天睡著了，沒有醒來找人。' },
  { name: '白爺爺', who: '記得這座城以前的樣子', want: ['green', 'fun'], hi: '這面牆我認得。以前這裡，有張桌子。', ty: '跟以前一樣。不，比以前好。' },
];
export const DECOSAY = ['這個放這裡，剛剛好。', '是誰擺的？我喜歡。', '今天進來，覺得比昨天暖。', '我可以多坐一下嗎？'];
export const RINGFIND = [['*', '外面來的人，已經把行李放在這裡了。他們在等一盞燈。']];
