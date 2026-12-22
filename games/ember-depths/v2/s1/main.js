// 草圖：一句話。出發前對每個人說一句話 → 第一場（沒有按鈕，最要緊的時候停下來讓你選一句）→ 他們聊這一場 → 可以換話 → 第二場 → 問你一個問題
// 戰鬥、角色、畫面沿用完整版；規則多了 SK（他們自己出招、停下來的時刻），字在 sketch.js
import { $, loadAssets, resize, render, audioInit, hideFx, hideBalls, setDrone, toggleMute, isMuted, smp, S } from './engine.js?v=s1';
import * as fight from './fight.js?v=s1';
import { rec, dump, count } from './log.js?v=s1';
import { encounter, setChapter, SK } from './rules.js?v=s1';
import * as K from './sketch.js?v=s1';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });

SK.on = true; setChapter(1); fight.chapter(1); document.body.classList.add('sk1');
fight.setSketch({ crisis: K.crisis, self: K.self, pulled: K.pulled, react: K.react, talk: G => K.talk(G, talkOpt) });
let talkOpt = {};
const IDS = ['gren', 'fia', 'al', 'rock'];

// ---------- 畫面迴圈 ----------
let on = false, last = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!on) return; const d2 = fight.update(dt); render(d2 === undefined ? dt : d2, fight.focus(), fight.draw); }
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

// ---------- 戰鬥：先停著，跟每個人說完話才開打 ----------
let lastPick = null;
function battle(region, kind, team, title, ord) { return new Promise(async res => {
  await fadeOut(); clean(); const enc = encounter(region, kind, 0); fight.holdIntro(true); fight.talk0();
  fight.setLevel(region, { carry: { team, tr: Object.fromEntries(team.map(id => [id, []])), hp: {}, emb: [] }, enc, emberN: 0, title, lines: [] });
  fight.onFinish(r => { const G = fight.lastG(); res({ r, out: G.party.filter(p => p.dead).map(p => p.id), G, talk: [...fight.lastTalk()] }); }); fight.setup(); on = true; fadeIn();
  lastPick = await orders({ ...ord, team });
  team.forEach((id, i) => setTimeout(() => fight.sayAs(id, K.START[id][SK.st[id]], 1.8), 200 + i * 800));
  rec(`戰鬥開始：${title.join('・')}・${team.map(id => K.N[id]).join('、')}`); fight.holdIntro(false); }); }

// ---------- 結束：問一個問題 ----------
function ask(talks) { return new Promise(() => { on = false; const el = $('qa');
  const tl = talks.filter(t => t[1].length).map(([h, L]) => `<h5>${h}</h5>` + L.map(([id, t]) => `<div><b style="color:${K.COL[id] || '#fff'}">${K.N[id] || id}</b>　${t}</div>`).join('')).join('');
  el.innerHTML = (tl ? `<div class="tl">${tl}</div>` : '') + `<p>${K.END_Q}</p>` + K.END_A.map((t, i) => `<button data-i="${i}">${t}</button>`).join('') + `<p style="font-size:13px;color:#a89c90;margin-top:10px">選完之後，請按下面複製紀錄貼給我</p><button class="lg">📋 複製遊玩紀錄</button><textarea class="hide" readonly></textarea><button class="ag">再玩一次（換幾句話試試）</button>`;
  el.classList.remove('hide'); setDrone('camp');
  for (const b of el.querySelectorAll('button[data-i]')) b.onclick = () => { for (const x of el.querySelectorAll('button[data-i]')) x.classList.toggle('on', x === b); rec(`問題：${K.END_Q}→「${b.textContent}」`); };
  const lg = el.querySelector('.lg'); lg.onclick = async () => { const t = dump(); try { await navigator.clipboard.writeText(t); lg.textContent = '已複製，直接貼給我就好'; } catch (e) { const ta = el.querySelector('textarea'); ta.value = t; ta.classList.remove('hide'); ta.select(); lg.textContent = '長按上面的字全選、複製'; } };
  el.querySelector('.ag').onclick = () => { rec('再玩一次'); location.reload(); }; }); }

// ---------- 整趟 ----------
async function begin() {
  $('menu').classList.add('hide'); rec(`草圖開始・螢幕 ${innerWidth}×${innerHeight}`);
  await story(K.INTRO);
  let team = [...IDS];
  talkOpt = {};
  const r1 = await battle('hall', 'fight', team, ['灰燼迴廊', '第一場'], { title: '出發前，給他一句話', log: '出發前' });
  const p1 = lastPick;
  if (r1.r !== 'win') { await story(K.lose(r1.G)); } else team = team.filter(id => !r1.out.includes(id));
  if (!team.length) team = [...IDS];
  const G1 = r1.G, info = Object.fromEntries(team.map(id => { const u = G1.party.find(p => p.id === id), tk = Math.round((G1.taken || {})[id] || 0); return [id, `上一場：${tk ? `被打掉 ${tk} 血` : '沒受傷'}${u && u.fellN ? '・倒下過' : ''}`]; }));
  if (team.length < 4) await story([`${IDS.filter(id => !team.includes(id)).map(id => K.N[id]).join('、')}傷得太重，先送回上面了。`, '<small>下一場，少一個人。</small>']);
  talkOpt = { last: '……還在敲。往下走。' };
  const r2 = await battle('lib', 'guard', team, ['沉默書庫', '第二場（有重兵）'], { title: '下一場，要換一句話嗎？', prev: p1, info, log: '第二場出發前' });
  if (r2.r !== 'win') await story(K.lose(r2.G));
  await ask([['第一場打完', r1.talk], ['第二場打完', r2.talk]]);
}
window.__f1 = fight._t; window.__sk = SK;
(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  $('goBtn').innerHTML = '開始<small>草圖・一句話</small>';
  requestAnimationFrame(frame); setDrone('title');
  $('goBtn').onclick = () => { audioInit(); begin(); };
  const lb = $('logBtn'); lb.classList.toggle('hide', !count()); lb.textContent = `複製遊玩紀錄（${count()} 筆）`;
  lb.onclick = async () => { const t = dump(); try { await navigator.clipboard.writeText(t); lb.textContent = '已複製，直接貼給我就好'; } catch (e) { const ta = $('logTxt'); ta.value = t; ta.classList.remove('hide'); ta.select(); lb.textContent = '長按上面的字全選、複製'; } };
})();
