// 兩個草圖共用的劇情：葛倫下去找米拉，阿爾和菲雅偷偷跟來。
// 劇情、選項、戰鬥內容完全一樣，只有戰鬥方式不同，才能比較「哪一種讓你在乎同伴」。
import { say, choose, banner, fade, wait, setDrone, modal } from './engine.js?v=e5e';

export const PARTY = () => [
  { id: 'gren', name: '葛倫', model: 'npc', w: 'h_axe_1handed', color: '#ffcf6b' },
  { id: 'al', name: '阿爾', model: 'h_mage', w: 'h_staff', color: '#ff9a5a' },
  { id: 'fia', name: '菲雅', model: 'h_rogue', w: 'h_crossbow', color: '#9fe08a' },
];

export const LAST = { // 倒下前的最後一句：跟你之前說過的話有關
  al: [ '找到她的時候……跟她說，我們都有來。她就不會那麼怕了。', '葛倫叔……替我……看她笑一次。', '我……剛剛不該問的……對不起……' ],
  fia: [ '你叫我們回去……我沒聽……對不起啦……', '我有……跟緊你吧……？', '你說要我們先跑……可是……我跑不動了……' ],
};

// fight(n, ctx) 由各草圖提供：開打、等打完，回傳 { grenDown: bool }。過程中同伴倒下時呼叫 ctx.onDown(id)
export async function story(fight) {
  const ctx = { c1: 0, c2: 0, dead: new Set() };
  ctx.onDown = async id => { // 同伴倒下：時間停住，聽他說完
    ctx.dead.add(id); const nm = id === 'al' ? '阿爾' : '菲雅', line = id === 'al' ? LAST.al[ctx.c2] : LAST.fia[ctx.c1];
    await say([[nm, line]]); banner(`${nm} 倒下了`, '他不會再站起來了');
  };
  setDrone('calm'); await fade(false);
  await say([
    [null, '你是葛倫，燈芯村的鐵匠。'],
    [null, '三天前，你的女兒米拉下到地底，沒有回來。'],
    [null, '規矩說你太老了，不該下去。你還是下去了。'],
    [null, '走到第一個岔路口時，你聽見身後有腳步聲。'],
    ['菲雅', '葛倫叔！……我們跟來了。'],
    ['阿爾', '我、我會用火的。一個人下去太危險了。'],
  ]);
  ctx.c1 = await choose(null, '你看著這兩個孩子。', ['「回去。這不是你們的事。」', '「……跟緊我。」', '「情況不對，你們就先跑。」']);
  await say([
    [['菲雅', '我們不回去。米拉也是我們的朋友。'], ['菲雅', '嗯！'], ['菲雅', '那你呢？']][ctx.c1],
    [['阿爾', '……對不起，葛倫叔。'], ['阿爾', '我會跟緊的。'], ['阿爾', '……我們不會丟下你的。']][ctx.c1],
  ]);
  // 第一戰
  let r = await fight(1, ctx);
  if (r.grenDown) return end(ctx, true);
  await say([[null, '石室安靜下來。你們靠著牆坐下，喘了一口氣。（全員回復）']]);
  await say([['阿爾', '葛倫叔……米拉小時候，是什麼樣子？']]);
  ctx.c2 = await choose(null, '你想起米拉。', ['「她怕黑，但從來不說。」', '「她很愛笑。笑起來跟她媽媽一樣。」', '「……我不想聊這個。」']);
  await say([
    ...[[['阿爾', '那她下來的時候，一定很怕吧。……我們走快一點。']], [['阿爾', '我記得。她笑的時候，整個村子都變亮了。']], [['阿爾', '……對不起。'], ['菲雅', '（小聲）笨蛋。']]][ctx.c2],
    [null, '前面的石室傳來骨頭摩擦的聲音。比剛才更多。'],
  ]);
  r = await fight(2, ctx);
  return end(ctx, r.grenDown);
}

async function end(ctx, grenDown) {
  setDrone('calm');
  const alD = ctx.dead.has('al'), fiD = ctx.dead.has('fia');
  if (grenDown) await say([[null, '你倒下了。'], [null, '最後看到的，是' + (alD && fiD ? '空無一人的石室' : (!alD && !fiD ? '阿爾和菲雅' : alD ? '菲雅' : '阿爾') + '朝你跑過來') + '。']]);
  else if (alD && fiD) await say([[null, '你一個人站在石室中央。'], [null, '火把的光，照不到你身後。'], [null, '你繼續往下走。']]);
  else if (alD) await say([['菲雅', '……他連劍都拿不好。是我叫他一起來的。'], [null, '菲雅把阿爾的法杖綁在自己背上。'], ['菲雅', '走吧，葛倫叔。我們得找到米拉。……也替他找。']]);
  else if (fiD) await say([[null, '阿爾一直盯著菲雅的弓，很久都沒有動。'], ['阿爾', '……我來背她的弓。'], ['阿爾', '我不會再躲在後面了。']]);
  else await say([['菲雅', '呼……大家都還在。'], ['阿爾', '葛倫叔，剛剛……謝謝你。'], [null, '前面的階梯往下延伸，看不到盡頭。']]);
  await wait(300);
  return new Promise(res => modal('草圖到這裡', `<p>${grenDown ? '葛倫倒下了。' : alD || fiD ? `你失去了${[alD && '阿爾', fiD && '菲雅'].filter(Boolean).join('和')}。` : '三個人都活了下來。'}</p>
    <p class="dim">想聽你說：</p><p>1. 同伴倒下（或差點倒下）的時候，你在想什麼？</p><p>2. 這種打法好玩嗎？會想再打一場嗎？</p>`,
    [['再玩一次', () => res('again')], ['回到選單', () => res('other'), 'main']]));
}
