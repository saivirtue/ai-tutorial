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
fight.setSketch({ crisis: K.crisis, self: K.self, pulled: K.pulled, talk: G => K.talk(G, talkOpt) });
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

// ---------- 出發前：對每個人說一句話 ----------
function orders(o = {}) { return new Promise(res => {
  const el = $('orders'), prev = o.prev || null, pick = prev ? { ...prev } : {}, t0 = performance.now();
  el.innerHTML = `<h3>${o.title}</h3><div class="sub">${o.sub}</div>` + IDS.filter(id => o.team.includes(id)).map(id => `<div class="p" data-id="${id}"><div class="h"><b style="color:${K.COL[id]}">${K.N[id]}</b><small>${o.info && o.info[id] || K.ROLE[id]}</small></div><div class="ops">${['a', 'b'].map(k => `<button data-k="${k}" class="${pick[id] === k ? 'on' : ''}">「${K.ORDERS[id][k].t}」</button>`).join('')}</div><div class="r"></div></div>`).join('') + `<button class="go" disabled>出發</button>`;
  el.classList.remove('hide'); requestAnimationFrame(() => el.classList.add('on'));
  const go = el.querySelector('.go'), ready = () => { go.disabled = !o.team.every(id => pick[id]); };
  for (const p of el.querySelectorAll('.p')) { const id = p.dataset.id, r = p.querySelector('.r');
    if (prev && prev[id]) { r.textContent = `${K.N[id]}：「${K.AGAIN[id][0]}」`; r.classList.add('on'); }
    for (const b of p.querySelectorAll('button')) b.onclick = () => { audioInit(); const k = b.dataset.k; pick[id] = k; for (const x of p.querySelectorAll('button')) x.classList.toggle('on', x === b);
      r.classList.remove('on'); setTimeout(() => { r.textContent = `${K.N[id]}：「${prev && prev[id] === k ? K.AGAIN[id][0] : prev ? K.AGAIN[id][1] : K.ORDERS[id][k].reply}」`; r.classList.add('on'); }, 120); smp('click', 0.4, 1.2); smp('whisper', 0.2, 1.3); ready(); }; }
  ready();
  go.onclick = () => { audioInit(); smp('anvil', 0.5, 1.0); for (const id of o.team) SK.st[id] = pick[id];
    rec(`${o.log}：${o.team.map(id => `${K.N[id]}「${K.ORDERS[id][pick[id]].t}」${prev && prev[id] && prev[id] !== pick[id] ? '（換了）' : ''}`).join('、')}・想了 ${Math.round((performance.now() - t0) / 1000)} 秒`);
    el.classList.remove('on'); setTimeout(() => { el.classList.add('hide'); res({ ...pick }); }, 450); }; }); }

// ---------- 戰鬥 ----------
function battle(region, kind, team, title) { return new Promise(async res => {
  await fadeOut(); clean(); const enc = encounter(region, kind, 0);
  const lines = team.map((id, i) => [id, K.START[id][SK.st[id]], 1.8]);
  fight.setLevel(region, { carry: { team, tr: Object.fromEntries(team.map(id => [id, []])), hp: {}, emb: [] }, enc, emberN: 0, title, lines });
  rec(`戰鬥開始：${title.join('・')}・${team.map(id => K.N[id]).join('、')}`);
  fight.onFinish(r => { const G = fight.lastG(); res({ r, out: G.party.filter(p => p.dead).map(p => p.id), G }); }); fight.setup(); on = true; fadeIn(); }); }

// ---------- 結束：問一個問題 ----------
function ask() { return new Promise(() => { on = false; const el = $('qa');
  el.innerHTML = `<p>${K.END_Q}</p>` + K.END_A.map((t, i) => `<button data-i="${i}">${t}</button>`).join('') + `<p style="font-size:13px;color:#a89c90;margin-top:10px">選完之後，請按下面複製紀錄貼給我</p><button class="lg">📋 複製遊玩紀錄</button><textarea class="hide" readonly></textarea><button class="ag">再玩一次（換幾句話試試）</button>`;
  el.classList.remove('hide'); setDrone('camp');
  for (const b of el.querySelectorAll('button[data-i]')) b.onclick = () => { for (const x of el.querySelectorAll('button[data-i]')) x.classList.toggle('on', x === b); rec(`問題：${K.END_Q}→「${b.textContent}」`); };
  const lg = el.querySelector('.lg'); lg.onclick = async () => { const t = dump(); try { await navigator.clipboard.writeText(t); lg.textContent = '已複製，直接貼給我就好'; } catch (e) { const ta = el.querySelector('textarea'); ta.value = t; ta.classList.remove('hide'); ta.select(); lg.textContent = '長按上面的字全選、複製'; } };
  el.querySelector('.ag').onclick = () => { rec('再玩一次'); location.reload(); }; }); }

// ---------- 整趟 ----------
async function begin() {
  $('menu').classList.add('hide'); rec(`草圖開始・螢幕 ${innerWidth}×${innerHeight}`);
  await story(K.INTRO);
  let team = [...IDS];
  const p1 = await orders({ team, title: '出發前，跟每個人說一句話', sub: '每個人兩句，選一句。打起來以後，就看他們自己了', log: '出發前' });
  talkOpt = {};
  const r1 = await battle('hall', 'fight', team, ['灰燼迴廊', '第一場']);
  if (r1.r !== 'win') { await story(K.lose(r1.G)); } else team = team.filter(id => !r1.out.includes(id));
  if (!team.length) team = [...IDS];
  await fadeOut(); on = false; fadeIn();
  const G1 = r1.G, info = Object.fromEntries(team.map(id => { const u = G1.party.find(p => p.id === id), tk = Math.round((G1.taken || {})[id] || 0); return [id, `上一場：${tk ? `被打掉 ${tk} 血` : '沒受傷'}${u && u.fellN ? '・倒下過' : ''}`]; }));
  const p2 = await orders({ team, prev: p1, info, title: '下一場，要換一句話嗎？', sub: team.length < 4 ? `${IDS.filter(id => !team.includes(id)).map(id => K.N[id]).join('、')}先送回上面了` : '可以照舊，也可以換', log: '第二場出發前' });
  talkOpt = { last: '……還在敲。往下走。' };
  const r2 = await battle('lib', 'guard', team, ['沉默書庫', '第二場（有重兵）']);
  if (r2.r !== 'win') await story(K.lose(r2.G));
  await ask();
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
