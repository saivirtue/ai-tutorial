// 第二章試玩：火裡。葛倫和三個被燒過的人（伊妲、哈克、老歐）。在這裡倒下不會死，會燒掉一段記憶；喊他的名字就不會忘。
// 流程：片頭 → 醒在火裡 → 三段（中間坐下來說話，說的話跟著燒掉的記憶變）→ 試玩結尾。存在手機上
import { $, S, loadAssets, resize, render, audioInit, hideFx, hideBalls, setDrone, toggleMute, isMuted, smp } from './engine.js?v=c2';
import * as fight from './fight.js?v=c2';
import { rec, dump, count } from './log.js?v=c2';
import { T, CX, encounter, TEAM0 } from './rules.js?v=c2';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });

const Q = new URLSearchParams(location.search);
const KEY = 'ember-c2-save';
const fresh = () => ({ started: 0, node: 0, burn: { gren: 0, fia: 0, mona: 0, rock: 0 }, done: 0, runs: 0 });
let SV = (() => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return fresh(); } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) { /* 沒差 */ } };
// 第一章（村民下去的那一版）裡回不來的人
const ECHO = (() => { try { return JSON.parse(localStorage.getItem('ember-g3-save') || '{}').lost || {}; } catch (e) { return {}; } })();
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- 畫面迴圈 ----------
let on = false, last = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!on) return; const d2 = fight.update(dt); render(d2 === undefined ? dt : d2, fight.focus(), fight.draw); }
const fadeOut = async () => { $('fade').style.opacity = 1; await wait(450); };
const fadeIn = () => { $('fade').style.opacity = 0; };
function clean() { hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0; }
function story(lines, o = {}) { return new Promise(res => { const el = $('story'); el.innerHTML = ''; el.classList.remove('hide'); requestAnimationFrame(() => el.classList.add('on')); let i = 0, tm = null;
  const step = () => { clearTimeout(tm); if (i >= lines.length) { el.onclick = null; el.classList.remove('on'); setTimeout(() => { el.classList.add('hide'); res(); }, 700); return; }
    const p = document.createElement('p'); p.innerHTML = lines[i++]; if (o.big && i === 1) p.className = 'big'; el.appendChild(p); smp('page', 0.25, 0.8); tm = setTimeout(step, o.slow || 2300); };
  el.onclick = () => { rec('黑底的字：點下一句'); step(); }; setTimeout(step, 500); }); }
const carry = () => ({ team: [...TEAM0], tr: {}, hp: {}, emb: [], burn: { ...SV.burn } });
function scene(o) { return new Promise(async res => { await fadeOut(); clean(); fight.stage({ carry: carry(), ...o }, r => res(r)); on = true; fadeIn(); }); }
function battle(region, kind, depth, title) { return new Promise(async res => {
  await fadeOut(); clean(); const enc = encounter(region, kind, depth);
  rec(`戰鬥開始：${title}`); fight.setLevel(region, { carry: carry(), enc, emberN: 0, title: ['火裡', title], lines: [] });
  fight.onFinish(r => res(r)); fight.setup(); on = true; fadeIn(); }); }

// ---------- 他們說的話：跟著燒掉的記憶變 ----------
const B = id => SV.burn[id] || 0;
const OPEN = ['門後面，沒有路。', '只有火。', '葛倫走進去的時候，聽見阿爾在後面喊他。', '然後，什麼都聽不見了。'];
function wake() { const q = [['gren', '……菲雅？阿爾？'], ['mona', '別喊了。上面的聲音，傳不下來。'], ['gren', '你是……哈克？酒館的哈克？'], ['mona', '你還記得我。'], ['mona', '那很好。在這裡，記得的東西會被燒掉。'],
    ['rock', '吃一口。硬的。'], ['gren', '老歐……你的麵包，我吃了二十年。'], ['fia', '站起來，鐵匠。骷髏又要來了。'], ['fia', '在這裡，倒下不會死。'], ['fia', '只是會忘。', { quiet: 1 }]];
  if (ECHO.mona) q.push(['mona', '剛剛……我好像看見莫娜。', { quiet: 1 }], ['mona', '她不應該在這裡。'], ['gren', '……', { look: 'down' }]);
  if (ECHO.rock) q.push(['rock', '有個年輕人背著麵包，從火裡走過去。', { quiet: 1 }], ['rock', '……跟我年輕的時候，好像。'], ['gren', '……', { look: 'down' }]);
  return q; }
const AGAIN = [['fia', '又醒了。'], ['mona', '數一數，自己還記得什麼。'], ['rock', '……吃一口再走。']];
const TALK = {
  fia: [[['fia', '塔克那個老頭，箭羽永遠黏歪。'], ['fia', '我教了二十年的箭。最不聽話的那個，叫菲雅。'], ['gren', '她現在射得很準。'], ['fia', '……我知道。']],
    [['fia', '我的手……拉弓是怎麼拉的？'], ['gren', '你教過全村的孩子。'], ['fia', '是嗎。……那就好。']],
    [['fia', '你剛剛說的那個孩子……叫什麼？'], ['gren', '菲雅。'], ['fia', '菲雅。……好聽的名字。']],
    [['fia', '……你是誰？'], ['fia', '我是誰？'], ['gren', '你叫伊妲。'], ['fia', '……伊妲。我試著記住。']]],
  mona: [[['mona', '莫娜還在氣我吧。'], ['gren', '她把你的椅子擺回去了。誰都不准坐。'], ['mona', '……哈。是她。']],
    [['mona', '剛剛……我撞不動了。手不聽話。'], ['gren', '你打架從來沒輸過。'], ['mona', '是嗎。']],
    [['mona', '我好像……有一個要保護的人。'], ['gren', '你妹妹。莫娜。'], ['mona', '莫娜。……對。我把她的名字劃掉了。']],
    [['mona', '……'], ['gren', '你叫哈克。'], ['mona', '哈克。……聽起來像個會打架的人。']]],
  rock: [[['rock', '洛克的麵包，還是太軟吧？'], ['gren', '他把麵包烤硬了。硬到你會罵的那種。'], ['rock', '……那孩子。']],
    [['rock', '麵包……要怎麼分，才夠每個人？'], ['gren', '你總是烤一整爐。'], ['rock', '一整爐……']],
    [['rock', '我是不是有個兒子？'], ['gren', '洛克。他在村裡烤麵包。'], ['rock', '洛克。……他烤得好吃嗎？'], ['gren', '好吃。']],
    [['rock', '你是……誰家的孩子？'], ['gren', '我是葛倫。你叫老歐。'], ['rock', '老歐。……好。']]],
  gren: [null, [['gren', '那個……畫地圖的孩子。他叫什麼來著？'], ['fia', '我不知道。是你的孩子吧。'], ['gren', '……不是。但很重要。']],
    [['gren', '我手腕上有一條繃帶。不記得是誰綁的。'], ['mona', '那就別拆。']],
    [['gren', '我……為什麼要往下走？'], ['fia', '你一直在喊一個名字。米拉。'], ['gren', '米拉……'], ['fia', '所以你往下走。我們幫你記著。']]],
};
// 坐下來：這一次輪到誰說（剛被燒掉的人先說）
function restQ(who, seen) { const q = []; const fresh = Object.keys(SV.burn).filter(id => SV.burn[id] > (seen[id] || 0));
  for (const id of fresh) { const L = TALK[id][B(id)]; if (L) q.push(...L); seen[id] = B(id); }
  if (!fresh.includes(who)) q.push(...TALK[who][B(who)]);
  return q; }
function endQ() { const g = B('gren'), q = [['gren', '……你們聽到了嗎？'], ['fia', '上面有人在喊。'], ['rock', '是孩子的聲音。'], ['mona', '喊的是你的名字，鐵匠。']];
  q.push(g >= 2 ? ['gren', '是……誰家的孩子？'] : g >= 1 ? ['gren', '菲雅……還有，畫地圖的那個。'] : ['gren', '阿爾……菲雅……']);
  q.push(...(B('rock') >= 3 ? [['rock', '……麵包，給那些孩子留一塊。'], ['rock', '我也不知道為什麼。']] : B('rock') >= 2 ? [['rock', '我好像也有一個孩子在上面。']] : [['rock', '替我跟洛克說：烤硬一點。']]));
  q.push(['fia', '往上，還是往下。你自己選。']);
  q.push(...(g >= 3 ? [['gren', '……往下。'], ['fia', '你不記得為什麼了吧。'], ['gren', '不記得。但腳記得。']] : [['gren', '往下。米拉在下面。'], ['mona', '那就走。別讓我們等。']]));
  return q; }

// ---------- 一趟 ----------
const PLAN = [['hall', 'fight', '第一段'], ['lib', 'elite', '第二段'], ['forge', 'guard', '第三段']], RESTW = ['fia', 'mona'];
async function play() {
  SV.runs++; save(); const seen = { ...SV.burn };
  if (!SV.started) { await story(OPEN); SV.started = 1; save(); await scene({ region: 'forge', q: wake(), c: { x: CX, y: 7.6 * T }, fire: false }); }
  else await scene({ region: 'forge', q: AGAIN, c: { x: CX, y: 7.6 * T }, fire: false });
  for (let n = SV.node; n < PLAN.length; n++) {
    const [rg, kind, title] = PLAN[n]; setDrone('fight');
    const res = await battle(rg, kind, n * 2, title); const b = fight.burnNow();
    if (b) { for (const id in b) SV.burn[id] = Math.max(SV.burn[id] || 0, b[id]); }
    rec(`打完：${title}・${res}・記憶 ${JSON.stringify(SV.burn)}`);
    if (res !== 'win') { save(); await new Promise(r => { $('again').onclick = () => { rec('回到火裡'); $('end').classList.remove('on'); $('end').classList.add('hide'); r(); }; }); return play(); }
    SV.node = n + 1; save();
    if (n < PLAN.length - 1) { setDrone('camp'); await scene({ region: 'forge', q: restQ(RESTW[n], seen), c: { x: CX, y: 7.6 * T }, fire: false }); }
  }
  setDrone('camp'); await scene({ region: 'forge', q: endQ(), c: { x: CX, y: 7.8 * T }, fire: false, quiet: 1 });
  const lost = []; for (const id of ['fia', 'mona', 'rock', 'gren']) { const k = B(id); if (k) lost.push(['伊妲', '哈克', '老歐', '葛倫'][['fia', 'mona', 'rock', 'gren'].indexOf(id)] + ['', '燒掉一段', '燒掉兩段', '燒掉三段'][k]); }
  on = false; SV.done = 1; save(); rec('第二章試玩：結尾');
  await story(['第二章・火裡', '<small>— 試玩到這裡 —</small>', lost.length ? `<small>${lost.join('、')}</small>` : '<small>誰都沒有忘</small>', '<small>燒掉的，不會回來</small>'], { big: 1, slow: 2600 });
  location.reload();
}

(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  const resetSV = () => { try { localStorage.removeItem(KEY); } catch (e) { /* 沒差 */ } SV = fresh(); };
  $('goBtn').innerHTML = SV.done ? '再走一次<small>記憶會重來</small>' : SV.started ? `繼續<small>走到第 ${SV.node + 1} 段</small>` : '開始<small>第二章・火裡（試玩）</small>';
  $('reset').classList.toggle('hide', !SV.started || SV.done);
  $('reset').onclick = () => { if (!confirm('清除進度，從頭開始？（燒掉的記憶也會回來）')) return; rec('清除進度'); resetSV(); location.reload(); };
  requestAnimationFrame(frame); setDrone('title');
  $('goBtn').onclick = () => { audioInit(); rec(`${SV.started ? '繼續' : '開始'}・螢幕 ${innerWidth}×${innerHeight}`); if (SV.done) resetSV(); $('menu').classList.add('hide'); play(); };
  const lb = $('logBtn'); lb.classList.toggle('hide', !count()); lb.textContent = `複製遊玩紀錄（${count()} 筆）`;
  lb.onclick = async () => { const t = dump(); try { await navigator.clipboard.writeText(t); lb.textContent = '已複製，直接貼給我就好'; } catch (e) { const ta = $('logTxt'); ta.value = t; ta.classList.remove('hide'); ta.select(); lb.textContent = '長按上面的字全選、複製'; } };
  window.__f1 = fight._t; window.__sv = () => SV;
})();
