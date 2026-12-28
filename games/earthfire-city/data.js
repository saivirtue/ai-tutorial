import { MORE_COMBOS } from './play-data.js';
// 地火城：所有的字、人、房間。想改台詞、加房間，改這一個檔就好。
// 每個房間的 spots 是居民會待的位置：[左右, 前後, 面向(度), 動作, 高度]
export const ROOMS = {
  hearth: { name: '大火堆', tint: '#ffd9b0', spots: [[-2.0, .8, 65, 'warm'], [2.4, .8, -65, 'warm'], [-2.5, -.05, 30, 'sit', .36], [-1.9, -.05, 30, 'sit', .36], [2.5, -.05, -30, 'sit', .36], [1.9, -.05, -30, 'sit', .36], [-3.3, .7, 50, 'warm'], [3.3, .7, -50, 'warm'], [-4.2, .5, 40, 'idle'], [4.2, .5, -40, 'idle']] },
  kitchen: { name: '廚房', verb: '煮東西', desc: '有人會一直嫌鹽不夠', tint: '#ffd2a8', spots: [[-1.15, .0, 200, 'cook'], [-.25, .15, 60, 'sit', .34], [1.35, .05, -60, 'sit', .34], [.6, .75, 20, 'eat']] },
  forge: { name: '鐵匠鋪', verb: '敲鐵', desc: '敲鐵的聲音，樓上樓下都聽得到', tint: '#ffb98c', spots: [[-.35, .35, 50, 'hammer'], [-1.4, .4, 150, 'warm'], [1.3, .3, -40, 'idle'], [.8, .8, -30, 'idle']] },
  library: { name: '書房', verb: '看書', desc: '安靜。翻書的聲音除外', tint: '#ffe2b8', spots: [[.35, .28, 10, 'read', .3], [-1.2, .3, 170, 'read'], [-.5, .75, 0, 'readfloor'], [1.3, .75, -30, 'read']] },
  bath: { name: '澡堂', verb: '泡澡', desc: '水是熱的。這件事很了不起', tint: '#e6fff4', spots: [[-1.15, -.35, 20, 'soak', .33], [-.35, -.35, -20, 'soak', .33], [1.0, -.5, 0, 'sit', .26], [.9, .7, -30, 'idle']] },
  garden: { name: '菇園', verb: '照顧香菇', desc: '有些會發光，有些會打噴嚏', tint: '#e8ffd8', spots: [[-1.3, .15, 165, 'tend'], [.75, .15, 190, 'tend'], [.1, .85, 10, 'crouch'], [1.6, .7, -30, 'idle']] },
  bedroom: { name: '寢室', verb: '睡一下', desc: '兩張床。誰先到誰睡', tint: '#dcd4ff', spots: [[-1.35, -.45, 0, 'sleep', .55], [.75, -.45, 0, 'sleep', .55], [-.3, .8, 0, 'sitfloor'], [1.6, .5, -30, 'yawn']] },
  stage: { name: '戲台', verb: '看表演', desc: '沒有人來看也會開演', tint: '#ffd0a8', spots: [[-.45, -.5, 15, 'dance', .34], [1.45, .9, 235, 'sit', .32], [1.45, .15, 235, 'sit', .32], [-1.4, -.4, 30, 'cheer', .34]] },
  tea: { name: '茶室', verb: '喝茶', desc: '坐下來，話就會變多', tint: '#ffe6bd', spots: [[-1.45, -.1, 60, 'tea', .1], [.5, -.05, -60, 'tea', .1], [-.5, .75, 175, 'tea', .1], [1.5, .6, -30, 'idle']] },
  star: { name: '星窗', verb: '看星星', desc: '地底下的星星，不知道是誰放的', tint: '#c8d4ff', spots: [[-.1, .1, 170, 'gaze'], [-1.2, .35, 175, 'sitfloor', .1], [-.65, .4, 185, 'sitfloor', .1], [1.2, .6, 200, 'gaze']] },
  tailor: { name: '裁縫間', verb: '縫東西', desc: '線有二十四種顏色，剪刀只有一把', tint: '#ffdcc8', spots: [[-1.4, .1, 175, 'weave'], [.65, .1, 160, 'sew', .34], [-.4, .9, 10, 'crouch'], [1.5, .3, -30, 'idle']] },
  cellar: { name: '果醬窖', verb: '偷吃果醬', desc: '數量每天都少一點，沒有人承認', tint: '#ffd6b0', spots: [[.8, -.35, 170, 'reach'], [-.3, .35, 50, 'eat'], [-1.3, .1, 160, 'idle'], [1.2, .7, -40, 'eat']] },
  coop: { name: '雞窩', verb: '餵雞', desc: '母雞六隻，小雞數不清楚，牠們一直動', tint: '#fff0cc', spots: [[-.1, .35, 40, 'feed'], [1.2, .5, -30, 'crouch'], [-1.2, .1, 170, 'reach'], [-1.6, .8, 30, 'idle']] },
  toys: { name: '玩具間', verb: '玩玩具', desc: '大人說是來修東西的', tint: '#ffe0a0', spots: [[-.9, .2, 175, 'sew', .34], [.5, .1, 20, 'crouch'], [1.4, .4, -40, 'sitfloor'], [-.2, .9, 10, 'cheer']] },
  post: { name: '郵局', verb: '整理信', desc: '信寄得出去。至於寄到哪裡，試試看', tint: '#d8e8ff', spots: [[-.7, .2, 175, 'sew'], [.55, .4, -20, 'read'], [1.3, .1, 150, 'reach'], [-1.6, .8, 30, 'idle']] },
  greenhouse: { name: '花房', verb: '澆花', desc: '外面是雪，裡面是春天', tint: '#e8fff0', spots: [[-1.1, .05, 170, 'tend'], [.8, .05, 185, 'tend'], [0, .8, 10, 'gaze'], [1.3, .8, -30, 'idle']] },
  lookout: { name: '瞭望台', verb: '看遠方', desc: '看得很遠。也讓遠的人看得到你', tint: '#ffe0b8', spots: [[-.45, .1, 175, 'gaze'], [1.1, -.1, 150, 'reach'], [-1.4, .7, 40, 'sitfloor'], [.5, .8, -10, 'gaze']] },
  windmill: { name: '風車', verb: '磨麵粉', desc: '風終於有事可以做了', tint: '#fff0d0', spots: [[-.9, .55, 175, 'weave'], [1.1, .0, 160, 'reach'], [.1, .8, 10, 'idle'], [1.6, .7, -30, 'eat']] },
  lake: { name: '地底湖', verb: '看湖', desc: '水自己在發光', tint: '#b8e4f8', spots: [[1.25, .7, -80, 'gaze', .22], [-1.9, .35, 60, 'sit', .32], [3.0, .8, -60, 'idle', .1], [-1.35, .35, -60, 'sit', .32], [2.3, .8, -70, 'feed', .2]] },
  tree: { name: '大樹', verb: '在樹下發呆', desc: '葉子是太陽下山的顏色', tint: '#ffe4b8', spots: [[1.15, .12, 0, 'sit', .4], [-1.2, .7, 30, 'sitfloor'], [.3, .7, 170, 'gaze'], [-.3, 1.0, 10, 'readfloor']] },
  homewood: { name: '木頭小屋', verb: '待在家', desc: '木頭的味道，窗戶是黃昏色', tint: '#ffd9ac', home: 1, spots: [[.5, .3, -10, 'idle'], [-1.3, .5, 40, 'sitfloor'], [1.3, .8, -40, 'idle'], [-.4, .5, 10, 'idle']] },
  homebrick: { name: '磚頭小屋', verb: '待在家', desc: '一塊一塊疊起來的，很牢', tint: '#ffdcbc', home: 1, spots: [[.5, .3, -10, 'idle'], [-1.3, .5, 40, 'sitfloor'], [1.3, .8, -40, 'idle'], [-.4, .5, 10, 'idle']] },
  homeblue: { name: '藍色小屋', verb: '待在家', desc: '牆是晚上的顏色，窗外有星星', tint: '#dce6ff', home: 1, spots: [[.5, .3, -10, 'idle'], [-1.3, .5, 40, 'sitfloor'], [1.3, .8, -40, 'idle'], [-.4, .5, 10, 'idle']] },
  market: { name: '小市集', verb: '逛市集', desc: '什麼都能換，就是不收錢', tint: '#ffe0c0', spots: [[-1.1, -.1, 170, 'reach'], [1.1, -.1, 190, 'idle'], [0, .8, 10, 'eat'], [1.7, .9, -40, 'cheer']] },
  gate: { name: '最底下的門', tint: '#c8d2f4', spots: [[-1.3, .5, 150, 'gaze'], [1.3, .5, -150, 'gaze'], [-2.4, .3, 120, 'gaze'], [2.4, .3, -120, 'gaze'], [-3.3, .7, 110, 'gaze'], [3.3, .7, -110, 'gaze'], [-4.2, .4, 100, 'gaze'], [4.2, .4, -100, 'gaze']] },
};
export const BUILDABLE = ['kitchen', 'forge', 'library', 'bath', 'garden', 'bedroom', 'stage', 'tea', 'star', 'tailor', 'cellar', 'coop', 'toys', 'post'];
export const SURFACE = ['greenhouse', 'lookout', 'windmill'];
export const HOMES = ['homewood', 'homebrick', 'homeblue'];
export const LAND = ['tree', 'lake'];

// likes：0 不去、1 還好、2 喜歡、3 最愛。brave：誰會先走進黑的地方
export const FOLK = {
  xiaoman: { name: '小滿', color: '#f2b632', who: '點燈的小孩。看到黑的地方就想走進去', brave: 5, speed: 1.75, likes: { hearth: 1, kitchen: 1, forge: 1, library: 0, bath: 0, garden: 2, bedroom: 1, stage: 2, tea: 0, star: 3, tailor: 1, cellar: 3, coop: 3, toys: 3, post: 1, greenhouse: 2, lookout: 3, windmill: 2, lake: 3, tree: 3 },
    think: { hearth: '等一下就去探險。先烤一下手。', kitchen: '聞起來好了。是不是好了？', forge: '我想看那個火星飛起來。', library: '找有圖的。', bath: '他們說我三天沒洗了。是四天。', garden: '發光的那朵，我取名叫小滿二號。', bedroom: '我沒有想睡。只是躺一下。', stage: '我要坐第一排！', tea: '大人在聊天，我去偷聽。', star: '那顆在動！真的在動！', tailor: '我去拿一點線。不說要做什麼。', cellar: '沒有人在看吧？', coop: '今天要數清楚有幾隻小雞。', toys: '我是來檢查玩具的。每一個都要檢查。', post: '信可以寄給月亮嗎？', greenhouse: '外面是白的，裡面是彩色的！', lookout: '我看到好遠好遠！全部都是雪！', windmill: '抓著它轉一圈，一圈就好。', lake: '魚在下面開燈。', tree: '鞦韆現在沒有人吧？' } },
  laoshi: { name: '老石', color: '#c0683f', who: '挖了一輩子的石頭。話很少，站在哪裡都像一面牆', brave: 4, speed: 1.0, likes: { hearth: 2, kitchen: 1, forge: 3, library: 0, bath: 3, garden: 1, bedroom: 2, stage: 0, tea: 2, star: 1, tailor: 0, cellar: 2, coop: 1, toys: 2, post: 0.6, greenhouse: 2, lookout: 2, windmill: 3, lake: 3, tree: 2 },
    think: { hearth: '火還行。', kitchen: '餓了。', forge: '手癢。', library: '墨墨說這裡有一本講石頭的。', bath: '腰痠。', garden: '香菇不吵。好。', bedroom: '躺五分鐘。', stage: '被拉來的。', tea: '坐一下。', star: '星星。嗯。很多。', tailor: '褲子破了。', cellar: '果醬是蓋子自己鬆的。', coop: '那隻母雞瞪我。', toys: '輪子歪了。修一下。', post: '不會寫。看看郵票。', greenhouse: '土不錯。', lookout: '看一下雪停了沒。', windmill: '這個聲音好。', lake: '釣魚。不說話。', tree: '樹比我老。' } },
  aqie: { name: '阿茄', color: '#9a5fa6', who: '廚娘。覺得世界上大部分的問題都是餓出來的', brave: 1, speed: 1.3, likes: { hearth: 1, kitchen: 3, forge: 0, library: 0, bath: 1, garden: 3, bedroom: 1, stage: 2, tea: 2, star: 1, tailor: 1, cellar: 2, coop: 2, toys: 0.6, post: 2, greenhouse: 3, lookout: 1, windmill: 3, lake: 2, tree: 2 },
    think: { hearth: '這火這麼大，不烤點什麼太浪費了。', kitchen: '鹽呢？誰動了我的鹽？', forge: '我來問問鍋子修好沒有。', library: '借一本食譜。順便把上次那本的油漬擦掉。', bath: '頭髮都是油煙味，洗一洗。', garden: '這朵可以吃，這朵可以吃，這朵會讓你唱歌。', bedroom: '站一整天了，腳先休息。', stage: '看戲要配東西吃。我帶了。', tea: '點心我帶，話你們說。', star: '像灑出來的糖。', tailor: '圍裙要縮一點。不是我胖，是它縮水。', cellar: '我來點貨。怎麼又少一罐？', coop: '早安，小姐們。今天生幾顆？', toys: '誰把積木放進我的麵粉？', post: '寫封信給我妹。她搬走很久了。', greenhouse: '這個香，這個也香，這個可以泡茶。', lookout: '外面那麼冷，有沒有人在走啊？', windmill: '新磨的麵粉，這才叫麵粉。', lake: '魚啊魚，你很漂亮，我會煮得很溫柔。', tree: '樹下鋪塊布，就是野餐。' } },
  momo: { name: '墨墨', color: '#4f78b8', who: '讀書人。怕黑、怕高、怕母雞，可是什麼都想知道', brave: 0, speed: 1.25, likes: { hearth: 1, kitchen: 1, forge: 0, library: 3, bath: 1, garden: 1, bedroom: 2, stage: 1, tea: 3, star: 3, tailor: 1, cellar: 1, coop: 0, toys: 1, post: 3, greenhouse: 2, lookout: 1, windmill: 1, lake: 2, tree: 3 },
    think: { hearth: '這裡最亮。我是說，最適合看書。', kitchen: '根據記載，人一天要吃三次。我忘了兩次。', forge: '好吵。可是那個溫度計是怎麼做的？', library: '我只看一頁。', bath: '眼鏡會起霧。那就不看。難得。', garden: '這一種書上沒有寫。我來寫。', bedroom: '燈可以留一盞嗎？', stage: '劇本第三幕有錯字。我忍住。', tea: '呃，我可以坐這裡嗎？', star: '這個排列不像天然的。是有人排的。', tailor: '圍巾鬆了一針。再等下去它會變成一條線。', cellar: '標籤都貼歪了。我受不了。', coop: '我只站門口。只站門口。', toys: '這個齒輪的比例……我只看不玩。玩一下。', post: '有一封信，收件人寫「還醒著的人」。', greenhouse: '花的名字我都知道。它們不知道我的。', lookout: '好高。我扶著牆看。', windmill: '一分鐘十二轉。很規律。安心。', lake: '水是亮的，所以這裡不算黑。', tree: '刻在樹上的記號，最早的那一條是誰的？' } },
  lingling: { name: '鈴鈴', color: '#3fa07a', who: '唱歌的人。說自己紅遍七座城，沒有人聽過是哪七座', brave: 3, speed: 1.5, likes: { hearth: 2, kitchen: 1, forge: 1, library: 1, bath: 2, garden: 1, bedroom: 1, stage: 3, tea: 2, star: 2, tailor: 3, cellar: 1, coop: 1, toys: 1, post: 2, greenhouse: 3, lookout: 3, windmill: 1, lake: 2, tree: 2 },
    think: { hearth: '這裡的回音很好。大家應該聽聽看。', kitchen: '開嗓前要喝熱湯。這是規矩。', forge: '老石敲的那個拍子，借我用一下。', library: '有沒有寫到我的書？', bath: '在浴室唱，連我自己都會感動。', garden: '香菇是最好的聽眾。不會中途離席。', bedroom: '美人要睡覺。', stage: '燈光。掌聲。沒有掌聲也可以。', tea: '我只喝一杯。順便講三個故事。', star: '好啦，這個我比不過。', tailor: '這顏色襯我的頭髮。', cellar: '橘子的，跟我同一個色系。', coop: '母雞的音準比墨墨好。', toys: '音樂盒走音了。我唱一遍給它聽。', post: '歌迷的信應該快到了。', greenhouse: '站在花中間，我自動變成主角。', lookout: '對著遠方唱，總有一天會有人回。', windmill: '嘎吱、嘎吱。這是四四拍。', lake: '水面會把聲音送回來，還加一點光。', tree: '落葉，光，我。畫面剛好。' } },
};
// 被留下來的影子，想起自己是誰
export const COLD = [
  { id: 'cold0', color: '#dd6a1c', recall: 'kitchen', past: ['我想起來了。我以前會烤餅。', '每天早上烤一百個。第一個都給門口的小孩。'], likes: { hearth: 3, kitchen: 3, cellar: 2, garden: 2, tea: 1, bedroom: 2, stage: 1, coop: 2, bath: 2, star: 1, tailor: 1, forge: 1, library: 1, tree: 3, lake: 2, greenhouse: 2, lookout: 2, post: 2 } },
  { id: 'cold1', color: '#cf3f78', recall: 'star', past: ['這些星星是我放的。', '以前晚上有人不敢睡，我就來多放一顆。'], likes: { hearth: 3, star: 3, library: 2, tea: 2, bedroom: 2, stage: 1, garden: 1, kitchen: 1, cellar: 1, coop: 1, bath: 1, tailor: 2, forge: 1, tree: 2, lake: 3, lookout: 3, toys: 2 } },
  { id: 'cold2', color: '#35a86c', recall: 'stage', past: ['這個台子，我站過。', '那天演到一半，外面說要關門了。我想說演完再走。'], likes: { hearth: 3, stage: 3, tailor: 2, tea: 2, coop: 2, bath: 2, kitchen: 1, cellar: 1, bedroom: 1, star: 2, garden: 1, forge: 1, library: 1, tree: 3, lake: 2, greenhouse: 2, lookout: 2, post: 2 } },
];
export const COLDTHINK = { hearth: ['好暖。', '我可以再坐一下嗎？', '手有感覺了。'], any: ['原來這裡還在。', '這個味道，我記得。', '大家都好忙。真好。', '我也可以進來嗎？', '走慢一點，每一間都看一下。'] };
export const COLDNAMES = ['冬瓜', '小暖', '阿燈', '餅乾', '初一', '毛毛', '半糖', '晚安'];

export const ITEMS = {
  pan: { name: '平底鍋', room: 'kitchen', slot: 'hand', best: 'aqie', say: { xiaoman: '好重！這可以打怪物，也可以煎怪物。', laoshi: '鍋底是平的。做的人有用心。', aqie: '我的鍋！我找了它三年！你在哪裡找到的？', momo: '呃，謝謝。我會……拿著它。', lingling: '敲起來是降E。收下了。' } },
  sword: { name: '木劍', room: 'forge', slot: 'hand', best: 'xiaoman', say: { xiaoman: '從今天開始，這座城由我保護！', laoshi: '玩具。……我拿著看一下。', aqie: '拿來攪大鍋剛剛好。', momo: '我、我有武器了。請大家不要靠太近，我會緊張。', lingling: '道具！終於可以演英雄了。' } },
  bear: { name: '舊小熊', room: 'bedroom', slot: 'hand', best: 'laoshi', say: { xiaoman: '牠少一顆釦子。我也少一顆牙。我們很像。', laoshi: '……給我的？沒有人給過我這個。', aqie: '喲，這孩子太瘦了。', momo: '牠可以陪我睡。這樣燈就可以關一半。', lingling: '第一個歌迷。' } },
  bell: { name: '黃銅鈴', room: 'stage', slot: 'hand', best: 'lingling', say: { xiaoman: '叮！叮！叮！叮！叮！', laoshi: '太吵。……再搖一次。', aqie: '開飯鈴！終於不用用喊的。', momo: '我會輕輕地搖。輕到沒有聲音那種。', lingling: '鈴鈴拿著鈴。這是命運。' } },
  cup: { name: '青瓷杯', room: 'tea', slot: 'hand', best: 'momo', say: { xiaoman: '我可以拿來裝小石頭嗎？', laoshi: '太小。一口。', aqie: '缺一角還留著，一定是有人很喜歡它。', momo: '杯底有字。「給晚睡的人」。……是我。', lingling: '捧著它，我看起來很有故事。' } },
  hat: { name: '紅毛帽', room: 'star', slot: 'head', best: 'xiaoman', say: { xiaoman: '帽子上面再戴一頂帽子！', laoshi: '暖。不准笑。', aqie: '把我的包頭壓扁了。算了，暖比較重要。', momo: '耳朵不冷了。原來我一直都在冷。', lingling: '紅配橘。只有我敢。' } },
};

// 相鄰（隔著樓梯，或上下樓）會發生的事。第一次遇到會記進圖鑑
export const COMBOS = [
  { id: 'soup', a: 'kitchen', b: 'garden', name: '一鍋好湯', lines: [['aqie', '剛摘的，五步路就下鍋。'], ['laoshi', '……再一碗。']] },
  { id: 'spring', a: 'forge', b: 'bath', name: '敲出來的溫泉', lines: [['laoshi', '爐子的熱，順著牆過去了。'], ['xiaoman', '水在冒泡！老石你放屁了嗎？']] },
  { id: 'bedtime', a: 'library', b: 'bedroom', name: '床邊故事', lines: [['xiaoman', '再念一頁。'], ['momo', '你十分鐘前也是這樣說的。']] },
  { id: 'tales', a: 'stage', b: 'tea', name: '說書茶館', lines: [['lingling', '上回說到，我在第三座城。'], ['laoshi', '上回是第五座。']] },
  { id: 'snack', a: 'kitchen', b: 'tea', name: '點心時間', lines: [['aqie', '剛出爐的，小心燙。'], ['momo', '我說「呃」是因為燙，不是因為不好吃。']] },
  { id: 'glow', a: 'garden', b: 'star', name: '會學星星的菇', lines: [['xiaoman', '它們在學星星閃！'], ['momo', '頻率一樣。這要寫下來。']] },
  { id: 'dream', a: 'bedroom', b: 'star', name: '看著星星睡', lines: [['momo', '這樣燈就可以全關了。'], ['xiaoman', '你手還抓著我的袖子。']] },
  { id: 'panfix', a: 'forge', b: 'kitchen', name: '補好的鍋', lines: [['aqie', '鍋子破了！'], ['laoshi', '拿來。']] },
  { id: 'script', a: 'library', b: 'stage', name: '新的劇本', lines: [['momo', '我寫了一齣戲。主角很怕黑。'], ['lingling', '我來演。我會讓他怕得很好看。']] },
  { id: 'costume', a: 'tailor', b: 'stage', name: '閃亮戲服', lines: [['lingling', '亮片。再多一點。'], ['aqie', '再多你就走不動了。']] },
  { id: 'quilt', a: 'tailor', b: 'bedroom', name: '厚棉被', lines: [['aqie', '拿剩的布拼的，每一塊都不一樣。'], ['laoshi', '有一塊是我的褲子。']] },
  { id: 'egg', a: 'coop', b: 'kitchen', name: '半熟蛋', lines: [['aqie', '蛋是溫的，剛生的。'], ['xiaoman', '我有跟母雞說謝謝！']] },
  { id: 'jamtea', a: 'cellar', b: 'tea', name: '果醬茶', lines: [['lingling', '茶裡面加一匙，聲音會變甜。'], ['momo', '沒有根據。……再一匙。']] },
  { id: 'jamegg', a: 'cellar', b: 'coop', name: '被偷吃的真相', lines: [['momo', '果醬變少的原因找到了。'], ['xiaoman', '是母雞！我就說不是我！……不全是我。']] },
  { id: 'steamgarden', a: 'bath', b: 'garden', name: '蒸氣菇園', lines: [['aqie', '蒸氣過來，香菇一個晚上大一倍。'], ['laoshi', '有一朵長在我的毛巾上。']] },
  { id: 'warmwool', a: 'bath', b: 'tailor', name: '熱毛巾', lines: [['lingling', '剛烘好的毛巾。這就是巡迴的意義。'], ['laoshi', '蓋臉上。別跟我說話。']] },
  { id: 'starbook', a: 'library', b: 'star', name: '星星的名冊', lines: [['momo', '這面窗的每顆星，書裡都有名字。'], ['xiaoman', '是人的名字欸。']] },
  { id: 'jampan', a: 'cellar', b: 'kitchen', name: '果醬派', lines: [['aqie', '誰把派吃出一個洞？'], ['laoshi', '蟲。']] },
  ...MORE_COMBOS,
];

// 兩個人碰在一起會說的話
export const PAIRS = [
  ['xiaoman', 'laoshi', ['xiaoman', '你站著的時候像門。'], ['laoshi', '門不用說話。']],
  ['xiaoman', 'laoshi', ['xiaoman', '背我！'], ['laoshi', '……上來。']],
  ['xiaoman', 'laoshi', ['laoshi', '不要跑。'], ['xiaoman', '我是走很快！']],
  ['xiaoman', 'aqie', ['aqie', '嘴巴旁邊那個是什麼？'], ['xiaoman', '是……鬍子。']],
  ['xiaoman', 'aqie', ['aqie', '來，試一下味道。'], ['xiaoman', '還要再試三下才知道。']],
  ['xiaoman', 'momo', ['xiaoman', '黑黑的裡面其實沒有東西喔。我去看過了。'], ['momo', '……那你下次去看，可以叫我嗎？']],
  ['xiaoman', 'momo', ['momo', '你知道火為什麼是熱的嗎？'], ['xiaoman', '因為它很開心！']],
  ['xiaoman', 'lingling', ['lingling', '跟我唱，啦。'], ['xiaoman', '啊啊啊啊啊！']],
  ['laoshi', 'aqie', ['aqie', '多吃一點，你都瘦了。'], ['laoshi', '沒有人說過我瘦。']],
  ['laoshi', 'aqie', ['laoshi', '好吃。'], ['aqie', '他說好吃！大家聽到沒有，他說了兩個字！']],
  ['laoshi', 'momo', ['momo', '這面牆是砂岩還是頁岩？'], ['laoshi', '是牆。']],
  ['laoshi', 'momo', ['laoshi', '手給我。這裡有階梯。'], ['momo', '你怎麼知道我沒看到？……謝謝。']],
  ['laoshi', 'lingling', ['lingling', '你剛剛是不是在打拍子？'], ['laoshi', '腳癢。']],
  ['aqie', 'momo', ['aqie', '吃飯不要看書。'], ['momo', '這本是食譜。']],
  ['aqie', 'momo', ['momo', '阿茄，你以前待的地方，也有這麼多人嗎？'], ['aqie', '有。後來就我一個。所以我現在煮很多。']],
  ['aqie', 'lingling', ['lingling', '今天的湯，我要為它寫一首歌。'], ['aqie', '你先把碗洗了。']],
  ['momo', 'lingling', ['momo', '你說的那七座城，我在地圖上都找不到。'], ['lingling', '……那是因為地圖太舊了。']],
  ['momo', 'lingling', ['lingling', '其實是一座城。唱了七次。'], ['momo', '我不會說出去。']],
];

// 黑房間裡有什麼：門口感覺得到的線索
export const HINTS = {
  aqie: { hint: '有香味飄出來', icon: 'smell' }, momo: { hint: '有翻書的聲音，翻得很快', icon: 'book' }, lingling: { hint: '有人在哼歌', icon: 'note' },
  mitten: { hint: '很安靜，地上有小小的腳印', icon: 'foot' }, mural1: { hint: '牆上好像畫了東西', icon: 'brush' }, mural2: { hint: '有人在這裡寫過字', icon: 'brush' }, mural3: { hint: '有字，刻得很深', icon: 'brush' },
  item: { hint: '有東西亮了一下', icon: 'spark' }, ember: { hint: '石頭是溫的', icon: 'fire' },
};
export const FIND = {
  aqie: [['aqie', '別過來！我手上有湯勺！'], ['aqie', '……是人啊。那坐下。你們看起來都沒吃飯。'], ['*', '阿茄一個人在這裡煮了三年的飯，每天都煮五人份。']],
  momo: [['momo', '不要關燈！拜託不要關燈！'], ['momo', '啊。你們是帶燈來的。'], ['*', '墨墨把書堆成一圈，坐在正中間。最外面那本是《如何不怕黑》。']],
  lingling: [['lingling', '停！先鼓掌，我再出來。'], ['lingling', '好了。謝謝大家。……真的有人來了？'], ['*', '鈴鈴在這裡唱了很久。她說回音也算觀眾。']],
  mitten: [['*', '一隻紅色的小手套，放得整整齊齊，像在等人回來拿。'], ['xiaoman', '好小。比我的手還小。'], ['laoshi', '影子掉的？……影子不戴手套。']],
  mural1: [['*', '一幅很舊的畫：好多好多人圍著一堆火。畫的右半邊被塗黑了。'], ['xiaoman', '這邊的人呢？為什麼塗掉？']],
  mural2: [['*', '牆上寫著：「火不夠大家分。先讓裡面的人暖。」字寫得很抖。'], ['laoshi', '裡面的人。'], ['laoshi', '……那就是有外面的人。']],
  mural3: [['*', '刻得很深的一行字：「鑰匙交給一隻山羊。山羊忘性大，以後就沒有人知道，門是誰關的。」'], ['xiaoman', '山羊？'], ['*', '大家都轉過頭來看你。你摸了摸脖子上那圈金色的東西。你一直以為那是項圈。']],
  ember: [['*', '一塊還醒著的炭。你把它捧起來，它就亮了。']],
};
export const OPENING = [
  ['*', '雪下了很久，久到沒有人記得是從哪一天開始的。'],
  ['*', '地底下有一座城。城裡有一堆火。火旁邊有一隻睡著的山羊。'],
  ['xiaoman', '醒了！老石，他醒了！'],
  ['laoshi', '……睡真久。火都快滅了。'],
  ['xiaoman', '你是城主對不對？大家要怎麼叫你？'],
];
export const OPENING2 = [
  ['xiaoman', '{you}！好，我記住了。'],
  ['xiaoman', '下面還有好多黑黑的房間。你點燈，我就敢走進去。'],
  ['laoshi', '點燈要用火。我們過得好，火就會大。你別急。'],
];
// 影子上來的時候
export const VISIT = [
  { lines: [['*', '有東西從底下爬上來了。黑黑的，走得很慢，一直走到火旁邊。'], ['laoshi', '退後。'], ['xiaoman', '可是……他好像在發抖。']], op: { laoshi: '擋住他。', xiaoman: '他只是冷吧？' } },
  { lines: [['*', '影子又來了。他站得離火很遠，像是怕打擾到誰。'], ['laoshi', '又是他們。']], op: { laoshi: '……我站旁邊就好。', aqie: '他有沒有吃飯啊？', momo: '他怕我們，比我怕他還多。' } },
  { lines: [['*', '這次來的影子，手裡拿著一盞沒有點著的燈。']], op: { laoshi: '讓他過來。', xiaoman: '他有帶燈欸！', lingling: '他剛剛在哼我的歌。' } },
  { lines: [['*', '又有一個影子上來。他沒有看火，他在看我們。']], op: { laoshi: '坐。這裡有位子。', aqie: '湯還有。', xiaoman: '留下來嘛！' } },
];
export const CHASE = [['laoshi', '走了。'], ['xiaoman', '……地上濕濕的。是雪嗎？還是他哭了？']];
export const STAY = [['*', '影子伸出手，烤了一會兒火。走之前，他彎腰鞠了一個躬。'], ['xiaoman', '他有禮貌！影子有禮貌！']];
export const LAMP = [['*', '你從大火堆分了一點火，放進一盞小燈，遞給他。'], ['*', '黑色一點一點從他身上掉下來，像雪融化。底下是一個人。'], ['xiaoman', '咦？大火堆沒有變小欸。'], ['cold', '……我忘記我叫什麼了。']];
export const GATE = [
  ['*', '樓梯到這裡就沒有了。只有一扇很大的門。'],
  ['momo', '門閂在我們這一側。這扇門，是從裡面關上的。'],
  ['*', '咚。咚。咚。'],
  ['xiaoman', '{you}，外面有人在敲門。'],
];
export const GATE_NO = [['*', '你把手放下來。敲門聲又響了一會兒，然後變輕了。'], ['xiaoman', '……他們沒有走。我聽得到。']];
export const GATE_OPEN = [
  ['*', '你解下脖子上那圈金色的東西。它剛好是一把鑰匙的形狀。'],
  ['*', '門開了。外面是雪，雪裡站滿了人。每個人手上都有一盞沒有點著的燈。'],
  ['laoshi', '火會不夠。'],
  ['xiaoman', '那就分小一點啊。'],
];
export const ENDING = [
  ['*', '一盞點亮一盞。你一直等著大火堆變小。'],
  ['*', '它沒有變小。'],
  ['momo', '火分給別人，自己不會變少。這麼簡單的事，書上居然沒有寫。'],
  ['aqie', '好了好了，都進來。先吃飯。我就知道有一天會用到五十人份的鍋。'],
  ['laoshi', '……門我拆了。以後不用關。'],
];
export const ENDING_LAST = [['xiaoman', '{you}，你在想什麼？'], ['*', '你想起來了。那扇門是你關的。你也想起來，你一直很想把它打開。'], ['xiaoman', '沒關係啦。你這不是開了嗎。']];
export const STEP_LINES = { smell: '我去！我餓了！', dark: { xiaoman: '我先！', laoshi: '讓開，我走前面。', aqie: '我帶了湯勺，走吧。', momo: '我、我走第二個。……咦，沒有人走第一個？', lingling: '登場的時候到了。' } };
export const RELIGHT = { xiaoman: '燈熄了？交給我！' };
