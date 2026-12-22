// 草圖：一句話。只測一件事——打起來以後幾乎不能按，你還會不會在乎、想看他們怎麼做
// 這裡只有字：出發前的那句話、他們怎麼理解、停下來時的兩句話、打完以後他們說什麼。規則在 rules.js（SK）
import { FOE, SK } from './rules.js?v=s1';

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

// 他們自己出招時說的話
export function self(k) { const s = SK.st;
  if (k === 'guard') return ['gren', s.gren === 'b' ? '躲到我後面！' : '別想念完！'];
  if (k === 'snipe') return ['fia', s.fia === 'a' ? '不准碰阿爾！' : '後面那個，閉嘴！'];
  if (k === 'fire') return ['al', s.al === 'a' ? '圍、圍上來了……現在！' : '燒、燒！'];
  if (k === 'bread') return ['rock', s.rock === 'b' ? '莫娜，接著。' : '吃。'];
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
    opts: [{ t: '阿爾，躲到莫娜後面。', reply: [['al', '好、好……'], ['gren', '過來。']] }, { t: '阿爾，你可以的。燒！', reply: [['al', '我、我……燒！']] }] };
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
      if (c.pick === 0) { say('al', '莫娜姊的背……好大。'); say('gren', '下次自己站。'); }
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
export const END_Q = '這兩場，你有沒有想看他們接下來會怎麼做？';
export const END_A = ['想，想再看一趟', '還好', '無聊，沒什麼感覺'];
