// 草圖：一句話。只測一件事——打起來以後幾乎不能按，你還會不會在乎、想看他們怎麼做
// 這裡只有字：出發前的那句話、他們怎麼理解、停下來時的兩句話、打完以後他們說什麼。規則在 rules.js（SK）
import { FOE, SK } from './rules.js?v=full2';

export const N = { gren: '莫娜', fia: '菲雅', al: '阿爾', rock: '洛克' };
export const COL = { gren: '#ff8a7a', fia: '#9fe08a', al: '#ff9a5a', rock: '#e8c890' };
export const ROLE = { gren: '酒館的・帶頭、拿盾', fia: '弓・愛逞強', al: '火・膽小', rock: '烤麵包的・背著麵包' };

export const INTRO = [
  '這是一個草圖。兩場戰鬥，大約五分鐘。',
  '這一次，打起來以後<b>沒有按鈕</b>。',
  '出發前，你跟每個人說一句話。<br>他們會照自己的個性去做。',
  '最要緊的時候，畫面會停下來。<br>你從兩句話裡選一句，喊下去。',
];

// 出發前的那句話：每個人兩句，各有代價。reply＝他怎麼理解你的話
export const ORDERS = {
  gren: { a: { t: '衝前面，一隻都別放過來。', reply: '好。那後面的，我就顧不到了。' }, b: { t: '待在孩子們身邊。', reply: '……行。那些射箭的，我就碰不到了。' } },
  fia: { a: { t: '看著阿爾。', reply: '又是他喔。……好啦，我看著。' }, b: { t: '先射後面念咒、瞄準的。', reply: '早就想這樣了。阿爾，自己顧好喔。' } },
  al: { a: { t: '火留著，等他們圍上來再放。', reply: '等、等他們圍上來……好，我會等。' }, b: { t: '別怕，一直燒。', reply: '一、一直燒？……他們會看到我的。' } },
  rock: { a: { t: '麵包給傷最重的人。', reply: '誰傷了，我就過去。……路上我不保證。' }, b: { t: '麵包留給莫娜。', reply: '她在最前面。……孩子們先忍著。' } },
};
// 第二場出發前：同一句／換了
export const AGAIN = { gren: ['還是這樣？好。', '換了喔。……好。'], fia: ['知道啦，跟剛才一樣。', '現在才換？……好啦。'], al: ['還、還是一樣……嗯。', '換、換了？我試試看。'], rock: ['嗯。', '……好。'] };
// 開打時，他們把你的話說一遍（用自己的方式）
export const START = { gren: { a: '一隻都別想過去。', b: '孩子們，在我後面。' }, fia: { a: '阿爾，待在我看得到的地方。', b: '後面那幾個，等著。' }, al: { a: '等……我要等……', b: '燒、燒、燒……' }, rock: { a: '誰先傷，誰先吃。', b: '莫娜，我在你後面。' } };

// 第一次見面：鏡頭走到他面前，他先說一句（讓你記住他是誰）
export const MEET = { gren: '酒館今天不開了。……說吧，要我做什麼？', fia: '我射得比誰都準。不用擔心我——擔心阿爾吧。', al: '我、我會放火……可是他們靠近的時候，手會抖。', rock: '麵包帶了十二塊。……不夠的話，我少吃一點。' };
export const MEET2 = { gren: '還要再下去。說吧。', fia: '這次要我幹嘛？快點。', al: '還、還要打喔……好、好吧。', rock: '……麵包還有。' };
const pk = a => a[Math.random() * a.length | 0];
// 他們自己出招時說的話
export function self(k) { const s = SK.st;
  if (k === 'guard') return ['gren', pk(s.gren === 'b' ? ['躲到我後面！', '孩子們，低頭！', '往我這邊靠！'] : ['後面那個，我來了！', '別想念完！', '你，閉嘴！'])];
  if (k === 'snipe') return ['fia', pk(s.fia === 'a' ? ['不准碰阿爾！', '阿爾是我在顧的！', '敢碰他試試！'] : ['念什麼念！', '後面那個，閉嘴！', '瞄我啊？太慢了！'])];
  if (k === 'fire') return ['al', pk(s.al === 'a' ? ['圍、圍上來了……現在！', '等、等到了……燒！'] : ['燒、燒！', '又、又一個！', '火，聽我的！'])];
  if (k === 'bread') return ['rock', pk(s.rock === 'b' ? ['莫娜，接著。', '莫娜，張嘴。'] : ['吃。', '先吃，再打。', '咬一口。'])];
  return null; }
// 打的時候，他們自己會說的話（有個性的那一面）
const HURT = { gren: ['再來。', '就這樣？', '……我哥比你凶。'], fia: ['嘖！不痛！', '剛剛那下不算！', '誰射我的！'], al: ['好、好痛……', '嗚……', '我、我沒事……吧？'], rock: ['……麵包沒事。', '嗯。', '皮厚。'] };
const KILL = { gren: ['下一個。', '倒。'], fia: ['一隻！', '看到沒？又一隻！', '阿爾，有沒有在數！'], al: ['燒、燒倒了！？', '是、是我燒的嗎？'], rock: ['……揉麵比較難。'] };
const DOWN = { fia: { al: '阿爾！！', gren: '莫娜姊！', rock: '洛克哥！' }, al: { fia: '菲、菲雅姊！', gren: '莫、莫娜姊……！', rock: '洛、洛克哥！' }, gren: { fia: '菲雅！誰准你躺下的！', al: '阿爾！', rock: '洛克！起來！' }, rock: { fia: '……！', al: '……！', gren: '莫娜！' } };
const BANTER = [[['fia', '阿爾，你又躲到哪去了？'], ['al', '我、我在這裡啦！']], [['rock', '……好香。'], ['fia', '現在？你在想麵包？']], [['gren', '孩子們，別離我太遠。'], ['fia', '我才不是孩子。']],
  [['al', '莫、莫娜姊，你不怕嗎？'], ['gren', '怕。所以先動手。']], [['fia', '洛克哥，你到底有沒有在打？'], ['rock', '有。慢慢打。']], [['al', '菲雅姊，你、你剛剛有看到嗎？'], ['fia', '看到你在發抖。']]];
export function react(k, u, a, G, up) { // 回傳 [[誰, 話], ...]；up(id)＝還站著
  if (k === 'hit' && u.team === 'p' && a >= 5 && Math.random() < 0.5) return [[u.id, pk(HURT[u.id])]];
  if (k === 'kill' && KILL[u] && Math.random() < 0.45) return [[u, pk(KILL[u])]];
  if (k === 'down') { const L = []; for (const id of ['fia', 'al', 'gren', 'rock']) if (id !== u.id && up(id) && DOWN[id][u.id]) { L.push([id, DOWN[id][u.id]]); break; } return L; }
  if (k === 'idle') { const b = BANTER.filter(x => x.every(([id]) => up(id))); return b.length ? pk(b) : null; }
  return null; }
export const pulled = (u, d) => ({ rock: '抓住我的手。', gren: '起來！我掩護你！', fia: '你很重耶！快起來！', al: '我、我拉你……！' })[u.id];

// 停下來：發生什麼事＋兩句話（reply＝喊完立刻有人回）
export function crisis(c) { const n = u => N[u.id];
  if (c.k === 'down') { const h = c.helper.id, w = n(c.who);
    return { text: `<b style="color:${COL[c.who.id]}">${w}</b>倒下了`, sub: `${SK.down} 秒內沒人拉，這一場就起不來了`,
      opts: [{ t: `${N[h]}，去拉${w}起來！`, reply: [[h, ({ rock: '……我去。', gren: '掩護我！', fia: '等我！', al: '我、我去……！' })[h]]] },
        { t: `先打完！${w}，撐著！`, reply: [[c.who.id === 'gren' ? 'fia' : 'gren', c.who.id === 'gren' ? '快點打完！' : '聽到了！']] }] }; }
  if (c.k === 'two') { const fa = FOE[c.ta.id].n, fb = FOE[c.tb.id].n;
    const vb = f => FOE[f.id].ranged ? '盯上' : '衝向'; return { text: `${fa}${vb(c.ta)}<b style="color:${COL[c.a.id]}">${n(c.a)}</b>，${fb}${vb(c.tb)}<b style="color:${COL[c.b.id]}">${n(c.b)}</b>`, sub: '莫娜只來得及去一邊',
      opts: [{ t: `莫娜，去${n(c.a)}那邊！`, reply: [['gren', `${n(c.a)}，蹲下！`]] }, { t: `莫娜，去${n(c.b)}那邊！`, reply: [['gren', `${n(c.b)}，蹲下！`]] }] }; }
  if (c.k === 'slam') { const w = c.who;
    return { text: `重兵舉起斧頭，<b style="color:${COL[w.id]}">${n(w)}</b>在底下`, sub: w.id === 'al' && w.scared ? '阿爾正在發抖' : '',
      opts: [{ t: '莫娜，擋下來！', reply: [['gren', '讓開！']] }, { t: `${n(w)}，快跑！`, reply: [[w.id, ({ al: '我、我跑！', fia: '知道啦！', rock: '……' })[w.id]]] }] }; }
  if (c.k === 'scared') return { text: '<b style="color:#ff9a5a">阿爾</b>嚇得不敢動了', sub: c.near ? `有 ${c.near} 個敵人正衝著他` : '他旁邊暫時沒有敵人',
    opts: [{ t: `阿爾，躲到${N[c.by]}後面。`, reply: [['al', '好、好……'], [c.by, ({ gren: '過來。', rock: '……這裡。', fia: '真是的，過來啦。' })[c.by]]] }, { t: '阿爾，你可以的。燒！', reply: [['al', '我、我……燒！']] }] };
  return null; }

// 打完以後：他們說這一場真的發生的事。先說「你喊的那幾句」造成了什麼，再說「出發前那句話」
export function talk(G, o = {}) { const P = id => G.party.find(p => p.id === id), up = id => P(id) && !P(id).dead, tk = id => (G.taken || {})[id] || 0, L = [];
  const say = (id, t) => { if (up(id)) L.push([id, t]); return up(id); };
  const other = (...not) => ['fia', 'rock', 'al', 'gren'].find(id => up(id) && !not.includes(id));
  for (const c of G.cLog || []) { const d = c.d5 || {}, D = id => d[id] || { lost: 0, fell: false };
    if (c.k === 'two') { const nm = c.left && N[c.left.id];
      if (c.pick < 0) { say('gren', '剛剛兩邊都有人喊……我不知道先去哪。'); continue; }
      const l = c.left.id; if (D(l).fell || !up(l)) { if (!say(l, `……你叫莫娜去${N[c.save.id]}那邊的。`)) say(other('gren'), `莫娜去了${N[c.save.id]}那邊。${nm}……`); say('gren', '我只有一個人。'); }
      else if (D(l).lost >= 6) { say(l, ({ fia: '我被打到了。……沒事啦，不痛。', al: '我、我被打到了……沒事。', rock: '被砍了一下。沒事。' })[l]); say('gren', '下次我會快一點。'); }
      else { say(l, ({ fia: '我自己躲掉了，看到沒？', al: '我、我自己躲開了……', rock: '沒事。我很硬。' })[l]); }
      continue; }
    if (c.k === 'down') { const w = c.who.id, h = c.helper.id, gone = !up(w);
      if (c.pick === 0) { if ((G.pulled || []).some(x => x[1] === w)) { say(w, ({ gren: '洛克拉我的時候，手好燙。', fia: '……謝了。', al: '謝、謝謝……', rock: '……謝。' })[w] || '謝謝。'); if (D(h).lost >= 6) say(h, '過去拉的時候，被砍了兩下。'); }
        else say(h, `我過去的時候……來不及。`); }
      else if (c.pick === 1) { if (gone) { say(other(w), `${N[w]}沒站起來。……我們打得不夠快。`); } else say(w, '你們真的很快就打完了。'); }
      else if (gone) say(other(w), `沒有人去拉${N[w]}。`);
      continue; }
    if (c.k === 'slam') { const w = c.who.id;
      if (c.pick === 0) say('gren', D('gren').lost >= 8 ? '斧頭很重。……手還在麻。' : '擋住了。');
      else if (c.pick === 1) { if (D(w).lost >= 5 || D(w).fell) say(w, ({ al: '我、我有跑……腳不聽話。', fia: '我跑了……沒跑掉。', rock: '跑不快。' })[w]); else { say(w, ({ al: '我、我跑掉了！', fia: '跑掉了！看到沒！', rock: '跑掉了。' })[w]); say('gren', '腿很快嘛。'); } }
      else say(w, '剛剛……斧頭就在我頭上。');
      continue; }
    if (c.k === 'scared') {
      if (c.pick === 0) { if (c.by === 'gren') { say('al', '莫娜姊的背……好大。'); say('gren', '下次自己站。'); } else if (c.by === 'rock') { say('al', '洛克哥身上……都是麵包的味道。'); say('rock', '……嗯。'); } else { say('al', '菲雅姊……謝謝。'); say('fia', '下次自己躲好啦。'); } }
      else if (c.pick === 1) { if (P('al') && P('al').brave2) { say('al', '我、我剛剛自己燒的！手在抖……可是燒出來了！'); say('fia', '看到了看到了。'); } else if (P('al') && P('al').fizzle) { say('al', '我、我燒到一半……被打到，火就散了。'); say(up('rock') ? 'rock' : 'fia', up('rock') ? '你試了。' : '……下次我幫你看著。'); } else say('al', '我、我燒了……'); }
      else say('al', '我、我剛剛……動不了。');
      continue; } }
  // 出發前那句話：挑最有話說的兩個
  const st = SK.st, kidHurt = tk('fia') + tk('al') + tk('rock'), sn = (G.selfN || {}), S = [];
  if (st.gren === 'a') S.push(kidHurt > 40 ? [3, 'gren', '我在最前面。後面的……我沒看到。'] : [1, 'gren', '一隻都沒放過去。']);
  else S.push(kidHurt > 40 ? [3, 'gren', '那些射箭的一直射。我碰不到。'] : [1, 'gren', '孩子們都在我後面。']);
  if (st.fia === 'a') S.push(tk('al') > 14 ? [3, 'fia', '我一直看著你，你還是被打到……'] : [2, 'fia', '他一直在我看得到的地方。']);
  else S.push(tk('al') > 14 ? [3, 'al', '我被打的時候……菲雅姊在射別的。'] : [(sn.snipe || 0) >= 3 ? 2 : 1, 'fia', `後面那些，我射斷了 ${sn.snipe || 0} 次！`]);
  if (st.al === 'a') S.push(!(sn.fire) ? [3, 'al', '我一直在等他們圍上來……結果一次都沒放。'] : [2, 'al', '我、我等到他們圍上來才放……燒到好多。']);
  else S.push(tk('al') > 14 ? [3, 'al', '我一直燒……他們就一直打我。'] : [2, 'al', `我燒了 ${sn.fire || 0} 次！`]);
  if (st.rock === 'a') S.push(tk('rock') > 25 ? [3, 'rock', '跑過去分麵包的時候，被砍了一下。'] : [1, 'rock', '麵包還有。']);
  else { const g = (G.gave || {}).gren || 0; S.push(kidHurt > 30 ? [3, 'rock', `莫娜吃了 ${g + (sn.bread || 0)} 塊。孩子們……一塊都沒有。`] : [2, 'rock', `莫娜吃了 ${g + (sn.bread || 0)} 塊。`]); }
  S.sort((a, b) => b[0] - a[0]); let n = 0; for (const [, id, t] of S) { if (n >= 2) break; if (say(id, t)) n++; }
  // 被送回上面的人
  for (const p of G.party) if (p.dead) { say(other(p.id), `${N[p.id]}傷得太重，先送回上面了。`); break; }
  if (o.last) say(other(), o.last);
  return L.slice(0, 7); }
// 輸了：黑底的字
export function lose(G) { const g = (G.cLog || []).filter(c => c.pick >= 0).length;
  return ['他們撐不住，退回了樓梯口。', g ? '<small>你喊了 ' + g + ' 次。</small>' : '<small>這一場，你一次都沒有喊。</small>', '莫娜：「……喘口氣。再下去一次。」']; }
export const END_Q = '拿著燈的時候，你有沒有在乎燈照著誰？';
export const END_A = ['有，一直在想要照誰', '有一點', '沒有，只是在拖燈'];

// ---------- 燈 ----------
export const INTRO_L = ['這一次，你拿著燈。', '房間裡沒有光。<br>燈照到的人會比較勇敢。', '燈只照得到一小塊。<br>照不到的人，只能靠自己。'];
export function lampLine(id, G, lit) { const al = G.party.find(p => p.id === 'al');
  if (id === 'fia' && al && !al.dead && !lit(al) && al.fear > 50) return '照我幹嘛？去照阿爾啦！';
  return pk({ gren: ['好，看得到了。', '燈別離孩子太遠。', '……謝了。'], fia: ['亮了！看得清楚！', '現在誰都別想躲！'], al: ['亮、亮的……好多了。', '燈……燈在這裡。'], rock: ['……暖的。', '燈來了。'] }[id]); }
export const lampUp = id => ({ gren: '……還沒完。', fia: '我、我才沒倒！', al: '燈、燈過來了……', rock: '……起來了。' })[id];
// 打完：燈在誰身上待得最久、誰最少；誰在暗的地方倒下
export function lampTalk(G) { const P = id => G.party.find(p => p.id === id), up = id => P(id) && !P(id).dead, L = [], say = (id, t) => { if (up(id)) { L.push([id, t]); return true; } return false; };
  const other = (...not) => ['fia', 'rock', 'al', 'gren'].find(id => up(id) && !not.includes(id));
  const share = Object.fromEntries(G.party.map(p => [p.id, ((G.litT || {})[p.id] || 0) / Math.max(1, G.t)])), ord = Object.keys(share).sort((a, b) => share[b] - share[a]), most = ord[0], least = ord[ord.length - 1];
  for (const p of G.party) if (p.dead) say(other(p.id), `${N[p.id]}倒在暗的地方……燈沒有過去。`);
  const MOST = { al: ['燈一直在我旁邊……我、我好像沒那麼怕了。'], fia: ['燈一直跟著我。……我又不怕黑。', '……不過射得很準就是了。'], gren: ['燈一直在我這邊。……孩子們那邊暗得很。'], rock: ['燈一直在我旁邊。麵包都看得清楚。'] };
  const LEAST = { al: ['好黑……我一直在找燈。'], fia: ['燈都不來我這邊。……哼。', '我又沒說我需要。'], gren: ['燈沒怎麼照我。……沒關係，我本來就站在暗的地方。'], rock: ['我在暗的地方分麵包。……摸黑也分得到。'] };
  MOST[most].forEach(t => say(most, t)); if (least !== most) LEAST[least].forEach(t => say(least, t));
  if (most === 'al' && up('fia') && least !== 'fia') say('fia', '燈都在阿爾那邊，我差點被射成刺蝟。');
  if (most !== 'al' && up('al') && share.al < 0.3) say('al', '我、我剛剛……一直在發抖。');
  if ((G.ups || 0) > 0) say(other(), '倒下的時候，燈照過來……就撐得起來。');
  say(other(), '……還在敲。往下走。');
  return L.slice(0, 7); }

// ---------- 草圖三：你操作莫娜 ----------
export const INTRO_P = ['這一次，你是莫娜。', '孩子們會自己判斷、自己打。<br>你走在他們前面。', '霜的房間。'];
export const liftUp = id => pk({ fia: ['……謝、謝了。才沒有要你拉。', '我自己也站得起來啦！'], al: ['莫、莫娜姊……', '我、我還可以……'], rock: ['……嗯。還能走。', '謝了。麵包等一下給你。'] }[id] || ['……']);
// 打完：他們看到的莫娜
const SAID = new Set(); // 一趟裡說過的話不再說
export function playTalk(G) { const P = id => G.party.find(p => p.id === id), up = id => P(id) && !P(id).dead, L = [], say = (id, t) => { if (up(id) && L.length < 7 && !SAID.has(t)) { SAID.add(t); L.push([id, t]); } };
  const pb = G.pb || {}, sh = pb.shield || {}, lf = pb.lift || {}, ct = pb.cut || {}, n = o => Object.values(o).reduce((a, b) => a + b, 0);
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
  for (const p of G.party) if (p.dead && p.id !== 'gren') say(['rock', 'fia', 'al'].find(id => id !== p.id && up(id)) || 'gren', `${N[p.id]}……沒等到莫娜姊。`);
  if (lf.al) say('al', '我倒下的時候……莫娜姊跑過來了。'); if (lf.fia) say('fia', '你、你拉我起來那次……我只是腳滑。'); if (lf.rock) say('rock', '被拉起來的時候，手很冷。……你的手。');
  const s = top(sh); if (s && s[1] >= 2) say(s[0], { fia: `箭都被你擋掉了……擋了${s[1]}次。我自己也躲得掉啦。`, al: `莫、莫娜姊一直站在我前面……箭都、都沒射到我。`, rock: '你擋在我前面。……我麵包差點掉了。' }[s[0]]);
  if (n(ct)) say(ct.al ? 'al' : ct.fia ? 'fia' : 'rock', '鍊子……是你砍斷的。');
  if ((G.stats && G.stats.blocked) > 0) say('fia', '那個大的舉斧頭，你居然頂住了。');
  if ((G.dashHit || 0) >= 4) say('rock', '你衝過去撞開那些骷髏的時候……我以為你瘋了。');
  const cb = pb.combo || {}; if (cb.fia >= 2) say('fia', `你撞我射，${cb.fia}次。……還挺順的嘛。`); if (cb.al >= 1) say('al', `盾舉起來的時候，我、我放了${cb.al}次火！`); if (cb.rock >= 1) say('rock', '麵包又少了一塊。……沒關係。');
  if (!n(lf) && !n(sh) && !n(ct)) say('fia', '莫娜姊，你剛剛都在打自己的耶。……也是啦，我們自己也可以。');
  if (!L.length || L.length < 2) say(up('rock') ? 'rock' : 'al', pk(['……還在敲。往下走吧。', '敲鐵的聲音……比剛才近。', '……走吧。']));
  return L; }
export const END_Q3 = '打完這一場，想不想再打一場？';
export const END_A3 = ['想，再一場', '還好', '不想'];
