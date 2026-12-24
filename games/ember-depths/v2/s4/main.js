// 草圖四：一趟三場。你操作莫娜，其他三個人自己判斷、自己打；每場打完選一個強化（都跟孩子們怎麼接你的動作有關）→ 打分數
import { $, loadAssets, resize, render, audioInit, hideFx, hideBalls, setDrone, toggleMute, isMuted, smp, S, project } from './engine.js?v=s4';
import * as fight from './fight.js?v=s4';
import { rec, dump, count } from './log.js?v=s4';
import { setChapter, SK, PLAY, playEnc, UPS, upOffer } from './rules.js?v=s4';
import * as K from './sketch.js?v=s4';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });

SK.on = true; SK.max = 0; SK.dm = 2.5; PLAY.up = new Set(); PLAY.on = true; setChapter(1); fight.chapter(1); document.body.classList.add('sk1');
fight.setSketch({ crisis: K.crisis, self: K.self, pulled: K.pulled, react: K.react, liftUp: K.liftUp, talk: G => K.playTalk(G) });
let talkOpt = {};
const IDS = ['gren', 'fia', 'al', 'rock'];

// ---------- 畫面迴圈 ----------
let on = false, last = performance.now(); const FF = +new URLSearchParams(location.search).get('ff') || 1; // 測試用：加速
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000) * FF; last = now; if (!on) return; const d2 = fight.update(dt); render(d2 === undefined ? dt : d2, fight.focus(), fight.draw); }
const wait = ms => new Promise(r => setTimeout(r, ms));
const fadeOut = async () => { $('fade').style.opacity = 1; await wait(450); };
const fadeIn = () => { $('fade').style.opacity = 0; };
function clean() { hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0; }

// 黑底的字：一行一行出來，點一下跳過
function story(lines, o = {}) { return new Promise(res => { const el = $('story'); el.innerHTML = ''; el.classList.remove('hide'); requestAnimationFrame(() => el.classList.add('on')); let i = 0, tm = null, t0 = performance.now(), skip = 0;
  const step = () => { clearTimeout(tm); if (i >= lines.length) { el.onclick = null; el.classList.remove('on'); rec(`黑底的字 ${lines.length} 句・點掉 ${skip} 次・${Math.round((performance.now() - t0) / 1000)}秒`); setTimeout(() => { el.classList.add('hide'); res(); }, 700); return; }
    const p = document.createElement('p'); p.innerHTML = lines[i++]; el.appendChild(p); smp('page', 0.25, 0.8); tm = setTimeout(step, o.slow || 2600); };
  el.onclick = () => { skip++; step(); }; setTimeout(step, 500); }); }

// ---------- 出發前：鏡頭走到每個人面前，他先說一句，你給他一句話 ----------
async function orders(o) { const pick = {}, t0 = performance.now(), el = $('pick');
  for (let i = 0; i < o.team.length; i++) { const id = o.team[i], pv = o.prev && o.prev[id]; fight.focusOn(id); await wait(i ? 350 : 900);
    fight.sayAs(id, pv ? K.MEET2[id] : K.MEET[id], 99); smp('whisper', 0.25, 1.2);
    const k = await new Promise(res => {
      el.innerHTML = `<div class="dots">${o.team.map((x, j) => `<span style="color:${j <= i ? K.COL[x] : '#5a5048'}">${j < i ? '●' : j === i ? '◉' : '○'}</span>`).join(' ')}</div><div class="nm" style="color:${K.COL[id]}">${K.N[id]}<small>${o.info && o.info[id] ? o.info[id] : K.ROLE[id]}</small></div><div class="q">${o.title}</div>`
        + ['a', 'b'].map(k => `<button data-k="${k}" class="${pv === k ? 'again' : ''}">「${K.ORDERS[id][k].t}」${pv === k ? '<small style="color:#a89c90">　上一場</small>' : ''}</button>`).join('');
      el.classList.remove('hide'); requestAnimationFrame(() => el.classList.add('on'));
      for (const b of el.querySelectorAll('button')) b.onclick = () => { audioInit(); smp('click', 0.4, 1.2); res(b.dataset.k); }; });
    el.classList.remove('on'); pick[id] = k; SK.st[id] = k;
    const rep = pv === k ? K.AGAIN[id][0] : K.ORDERS[id][k].reply; fight.sayAs(id, rep, 1.5 + rep.length * 0.06); smp('anvil', 0.3, 1.3);
    await wait(1500 + rep.length * 45); }
  el.classList.add('hide'); fight.focusOn(null);
  rec(`${o.log}：${o.team.map(id => `${K.N[id]}「${K.ORDERS[id][pick[id]].t}」${o.prev && o.prev[id] && o.prev[id] !== pick[id] ? '（換了）' : ''}`).join('、')}・想了 ${Math.round((performance.now() - t0) / 1000)} 秒`);
  return pick; }

// ---------- 戰鬥 ----------
function battle(region, depth, team, title, lines) { return new Promise(async res => {
  await fadeOut(); clean(); const enc = playEnc(depth, region); fight.holdIntro(false); fight.talk0();
  fight.setLevel(region, { carry: { team, tr: Object.fromEntries(team.map(id => [id, []])), hp: {}, emb: [] }, enc, emberN: 0, title, lines });
  fight.onFinish(r => { const G = fight.lastG(); const pb = G.pb || {}, f = o => Object.entries(o || {}).map(([k, v]) => `${K.N[k]}${v}`).join('、') || '沒有'; const ps = fight.playStats(); rec(`第${depth + 1}場・${r === 'win' ? '贏' : '輸'}・${Math.round(G.t)}秒・莫娜：點一下 ${ps.tapN} 次（舉起盾 ${ps.tapOk}）・甩 ${ps.flickN} 次（衝出去 ${G.dashN || 0}・撞到 ${G.dashHit || 0}・打斷 ${G.dashBreak || 0}）・舉盾 ${G.guardN || 0} 次・擋下重擊 ${G.stats.blocked}・替人擋箭 ${f(pb.shield)}・拉起來 ${f(pb.lift)}・砍斷鍊子 ${f(pb.cut)}・走路 ${Math.round(G.walkT || 0)} 秒`); res({ r, G, talk: [...fight.lastTalk()] }); }); fight.setup(); on = true; fadeIn();
  rec(`戰鬥開始：${title.join('・')}`); }); }

// ---------- 打完一場：選一個 ----------
function choose(n) { return new Promise(res => { const el = $('qa'), ks = upOffer(), t0 = performance.now();
  el.innerHTML = `<p style="font-size:15px;color:#a89c90">第 ${n} 場打完了。帶一樣東西往下走</p>` + ks.map(k => { const u = UPS[k]; return `<button data-k="${k}" style="text-align:left"><b style="color:${K.COL[u.who]}">${u.n}</b><br><small style="color:#d8ccb8;font-size:13px">${u.d}</small></button>`; }).join('') + (PLAY.up.size ? `<p style="font-size:12px;color:#7a6c60">已經帶著：${[...PLAY.up].map(k => UPS[k].n).join('、')}</p>` : '');
  el.classList.remove('hide');
  for (const b of el.querySelectorAll('button')) b.onclick = async () => { const k = b.dataset.k, u = UPS[k]; PLAY.up.add(k); smp('power', 0.4); rec(`選了「${u.n}」（另外兩個：${ks.filter(x => x !== k).map(x => UPS[x].n).join('、')}）・想了 ${Math.round((performance.now() - t0) / 1000)} 秒`);
    el.innerHTML = `<p><b style="color:${K.COL[u.who]}">${K.N[u.who]}</b>　${u.say}</p>`; await wait(1900); el.classList.add('hide'); res(k); }; }); }
// ---------- 結束：打分數（不是三選一）＋可以不填的一句話 ----------
function ask(talks, sum) { return new Promise(() => { on = false; const el = $('qa');
  const tl = talks.filter(t => t[1].length).map(([h, L]) => `<h5>${h}</h5>` + L.map(([id, t]) => `<div><b style="color:${K.COL[id] || '#fff'}">${K.N[id] || id}</b>　${t}</div>`).join('')).join('');
  el.innerHTML = `<p style="font-size:15px;color:#a89c90">${sum}</p>` + (tl ? `<div class="tl">${tl}</div>` : '') + `<p>想不想馬上再來一趟？</p><div class="sc">${Array.from({ length: 11 }, (_, i) => `<button data-s="${i}">${i}</button>`).join('')}</div><div class="scl"><span>一點都不想</span><span>很想</span></div>`
    + `<textarea class="fb" placeholder="（可以不填）最好玩或最煩的一刻是什麼？"></textarea>`
    + `<button class="lg">📋 複製遊玩紀錄</button><textarea class="hide" readonly style="width:min(340px,100%);height:120px"></textarea><button class="ag">再來一趟</button>`;
  el.classList.remove('hide'); setDrone('camp');
  for (const b of el.querySelectorAll('button[data-s]')) b.onclick = () => { for (const x of el.querySelectorAll('button[data-s]')) x.classList.toggle('on', x === b); rec(`想不想馬上再來一趟：${b.dataset.s}／10`); };
  const fb = el.querySelector('.fb'); fb.onchange = () => { if (fb.value.trim()) rec(`他寫：「${fb.value.trim()}」`); };
  const lg = el.querySelector('.lg'); lg.onclick = async () => { if (fb.value.trim() && document.activeElement === fb) rec(`他寫：「${fb.value.trim()}」`); const t = dump(); try { await navigator.clipboard.writeText(t); lg.textContent = '已複製，直接貼給我就好'; } catch (e) { const ta = el.querySelectorAll('textarea')[1]; ta.value = t; ta.classList.remove('hide'); ta.select(); lg.textContent = '自動複製失敗：請長按下面的字全選複製'; } };
  el.querySelector('.ag').onclick = () => { rec('按了「再來一趟」'); location.reload(); }; }); }

// ---------- 一趟：三場 ----------
const ROOMS = [['frost', ['霜的房間', '第一場'], [['gren', '跟在我後面。', 1.6], ['fia', '我自己會看著辦啦。', 1.8], ['al', '好、好冷……', 1.6]]],
  ['river', ['藍色的走廊', '第二場'], [['rock', '……牆上有字。', 1.6], ['fia', '別看了，來了！', 1.6]]],
  ['ember', ['燒過的大廳', '第三場'], [['al', '地、地上是熱的……', 1.8], ['gren', '最後一間。站穩。', 1.8], ['fia', '……那兩個好大。', 1.6]]]];
async function begin() {
  $('menu').classList.add('hide'); rec(`草圖四開始・螢幕 ${innerWidth}×${innerHeight}`); PLAY.up.clear();
  await story(K.INTRO_P); const talks = []; let won = 0;
  for (let d = 0; d < 3; d++) { const [reg, title, lines] = ROOMS[d]; const r = await battle(reg, d, [...IDS], title, lines); talks.push([`第 ${d + 1} 場打完`, r.talk]);
    if (r.r !== 'win') { await story(['莫娜倒下了。', '洛克把她拖回樓梯口。', `（走到第 ${d + 1} 場）`]); break; }
    won++; if (d < 2) await choose(d + 1); else await story(['三間都過了。', '底下，敲鐵的聲音更近了。']); }
  await ask(talks.slice(-2), won === 3 ? '一趟打完了' : `這一趟走到第 ${won + 1} 場`);
}
window.__f1 = fight._t; window.__sk = SK; window.__proj = u => u.v ? project(u.v.x, 0.05, u.v.y).slice(0, 2) : null;
(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  $('goBtn').innerHTML = '開始<small>草圖四・一趟三場</small>';
  requestAnimationFrame(frame); setDrone('title');
  $('goBtn').onclick = () => { audioInit(); begin(); };
  const lb = $('logBtn'); lb.classList.toggle('hide', !count()); lb.textContent = `複製遊玩紀錄（${count()} 筆）`;
  lb.onclick = async () => { const t = dump(); try { await navigator.clipboard.writeText(t); lb.textContent = '已複製，直接貼給我就好'; } catch (e) { const ta = $('logTxt'); ta.value = t; ta.classList.remove('hide'); ta.select(); lb.textContent = '長按上面的字全選、複製'; } };
})();
