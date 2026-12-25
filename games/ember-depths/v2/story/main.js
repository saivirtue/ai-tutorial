// 入口：完整版。三章：往下的路（燈芯村、孩子、村民）→ 火裡（被燒過的人）→ 回聲（米拉）→ 三種結局 → 新的冬天
// 每一趟：一章的幾個區域，每區三段（骷髏 → 兩扇門選一扇 → 守門的；最後是首領）。輸了醒在井口，故事往前推一段。存在手機上
import { $, S, loadAssets, resize, render, audioInit, hideFx, hideBalls, setDrone, toggleMute, isMuted, smp, project } from './engine.js?v=story';
import * as fight from './fight.js?v=story';
import { rec, dump, count } from './log.js?v=story';
import { T, CX, EMBER, encounter, HERO, ALLOW, TEAM0, setChapter, MODE, setNamePick, PLAY, STORY } from './rules.js?v=story';
import * as K from './sketch.js?v=story';
import { OPENING, DEPART, CAMP_SHORT, FORGET, REGION_END, BOSS_PRE, BOSS_AGAIN, ENDING, EVENTS, REGISTRY, VILLAGERS, IDLE, JOIN, PARTY, LOSS, BEATS, END_AGAIN, CH2, CH3, MIRA_MEM, NEW_WINTER, SQ2, SQ3, MIRA_TALK, EVENTS2, DEPART_NG, KNOWN, KNOWN1 } from './story.js?v=story';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });

const Q = new URLSearchParams(location.search);
const KEY = 'ember-story-save';
// ch：第幾章；reachC：每章地圖描到第幾區；mlost：米拉忘了幾件事；falls：倒下（被拖回井口）幾次；burn：第二章每個人燒掉幾段
const fresh = () => ({ started: 0, ch: 1, returns: 0, falls: 0, mlost: 0, beats: {}, forgot: [], names: [], burnt: [], reach: 0, reachC: { 1: 0, 2: 0, 3: 0 }, cleared: 0, ev: {}, seen: {}, endSeen: {}, endMark: {}, boss: 0, bossC: { 1: 0, 2: 0, 3: 0 }, runs: 0, runsC: { 1: 0, 2: 0, 3: 0 },
  met: {}, told: {}, after: {}, joined: {}, lost: {}, mourned: {}, party: 'none', burn: { gren: 0, fia: 0, mona: 0, rock: 0 }, restI: 0, done: 0, endings: {}, ng: 0 });
let SV = (() => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'), f = fresh(); return { ...f, ...o, reachC: { ...f.reachC, ...(o.reachC || {}) }, bossC: { ...f.bossC, ...(o.bossC || {}) }, runsC: { ...f.runsC, ...(o.runsC || {}) } }; } catch (e) { return fresh(); } })();
const syncLost = () => { for (const id of Object.keys(SV.lost)) ALLOW.add(id); }; syncLost();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) { /* 沒差 */ } };
const REGS = { 1: [{ k: 'hall', n: '灰燼迴廊' }, { k: 'lib', n: '沉默書庫' }, { k: 'forge', n: '熔爐前廳' }], 2: [{ k: 'ember', n: '火裡的村子' }, { k: 'river', n: '名字的河' }, { k: 'frost', n: '霜的房間' }], 3: [{ k: 'echo', n: '回聲迴廊' }, { k: 'core', n: '火的中心' }] };
const CHN = { 1: '第一章・往下的路', 2: '第二章・火裡', 3: '第三章・回聲' };
const REG = () => REGS[SV.ch];
const regN = k => Object.values(REGS).flat().find(r => r.k === k).n;
const KIND = { fight: ['⚔', '骷髏', '打完撿一點餘燼'], elite: ['☠', '強敵', '比較難；打完三團裡挑兩團'], rest: ['🔥', '休息', '傷全好；營火分一點火給下一場（不燒名字）'], guard: ['🚪', '守門的', '這一區的盡頭'], boss: ['👁', '大門', '有人守著'], hold: ['📜', '守住', '阿爾要停下來描地圖：撐到他畫完'], rescue: ['⛓', '救人', '裡面有人被鍊著，還在喊'], run: ['♨', '衝過去', '地上一直噴火：帶大家跑到對面的門'] };
const KIND2 = { fight: ['⚔', '骷髏', '打完，火裡流過兩個名字'], elite: ['☠', '強敵', '比較難；流過三個名字，挑兩個'], rest: ['🔥', '坐下來', '傷全好，喘一口氣'], guard: ['🚪', '守門的', '這一區的盡頭'], boss: ['❄', '最裡面的門', '有人守著'] };
const KD = () => SV.ch === 2 ? KIND2 : KIND;
const wait = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.random() * a.length | 0];
const mira = () => Math.max(0, MIRA_MEM.length - SV.mlost); // 米拉還記得幾件事
const M3 = q => q.map(l => l[0] === 'mira' ? ['rock', ...l.slice(1)] : l); // 第三章戰鬥／路上：米拉站在洛克的位置
// 換章：誰在、叫什麼、首領是誰
fight.setSketch({ react: K.react, self: K.self, pulled: K.pulled, liftUp: K.liftUp, crisis: K.crisis, talk: () => [] });
const mode = ch => { PLAY.on = false; STORY.on = true; document.body.classList.toggle('play', PLAY.on); document.body.classList.add('story'); setChapter(ch); fight.chapter(ch); };
fight.setMiraN(() => mira());
fight.setKnown(id => SV.ch === 1 ? KNOWN1[id] || KNOWN[id] : SV.ch === 3 ? KNOWN[id] : null); // 撿到一團火：認得那個人的家人會開口
fight.setNames({ ...Object.fromEntries(Object.entries(VILLAGERS).filter(([k]) => !HERO[k]).map(([k, v]) => [k, v.n])), gren0: '葛倫' }); fight.setPull(() => { if (SV.mlost >= MIRA_MEM.length) return '（已經沒有東西可以忘了）'; const t = MIRA_MEM[SV.mlost]; SV.mlost++; save(); return t; });

// ---------- 畫面迴圈 ----------
let on = false, last = performance.now(); const FF = +Q.get('ff') || 1; // 測試用：加速
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000) * FF; last = now; if (!on) return; const d2 = fight.update(dt); render(d2 === undefined ? dt : d2, fight.focus(), fight.draw); }
const fadeOut = async () => { $('fade').style.opacity = 1; await wait(450); };
const fadeIn = () => { $('fade').style.opacity = 0; };
function clean() { hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0; }

// ---------- 黑底的字：一行一行出來，點一下跳過 ----------
function story(lines, o = {}) { return new Promise(res => { on = false; const el = $('story'); el.innerHTML = ''; el.classList.remove('hide'); requestAnimationFrame(() => el.classList.add('on')); let i = 0, tm = null;
  const step = () => { clearTimeout(tm); if (i >= lines.length) { el.onclick = null; el.classList.remove('on'); setTimeout(() => { el.classList.add('hide'); res(); }, 700); return; }
    const p = document.createElement('p'); p.innerHTML = lines[i++]; if (o.big && i === 1) p.className = 'big'; el.appendChild(p); smp('page', 0.25, 0.8); const len = lines[i - 1].replace(/<[^>]*>/g, '').length; tm = setTimeout(step, o.slow || Math.max(1200, 800 + len * 75)); }; // 照字數：看完就走，不用等
  el.onclick = () => { rec('黑底的字：點下一句'); step(); }; setTimeout(step, 500); }); }

// ---------- 劇情場景 ----------
function scene(o) { return new Promise(async res => { await fadeOut(); clean(); fight.stage(o, r => res(r)); on = true; fadeIn(); }); }
// 火裡的場景：被燒過的人站在旁邊（名字照燒掉的記憶）
const fireCarry = () => ({ team: [...TEAM0], tr: {}, hp: {}, emb: [], burn: { ...SV.burn } });

// ---------- 戰鬥：回傳 'win'／'lose' ----------
function battle(region, kind, depth, carry, o = {}) { return new Promise(async res => {
  await fadeOut(); clean(); const enc = encounter(region, kind, depth);
  rec(`戰鬥開始：第${SV.ch}章・${regN(region)}・${KD()[kind][1]}`); fight.setLevel(region, { carry, enc, emberN: kind === 'boss' ? 0 : kind === 'elite' ? 3 : 2, emberT: kind === 'elite' ? 2 : 1, title: [regN(region), KD()[kind][1]], lines: o.lines || [] });
  fight.onFinish((r, id) => { takeNames(); if (id) [].concat(id).forEach(heard); res(r); }); fight.setup(); on = true; fadeIn(); }); }
const addName = n => { if (n && !SV.names.includes(n) && !(SV.burnt || []).includes(n)) { SV.names.push(n); save(); return true; } return false; };
// 火裡的名字（第一、三章）：骷髏散掉時留下的火，帶著一個點火的人的名字。故事裡有份的人不放進來
const RESERVED = new Set(['安', '托馬', '杜恩', '哈克', '老歐', '洛克', '莫娜', ...Object.values(EMBER).map(e => e.person[0])]);
setNamePick(G => { const used = new Set([...SV.names, ...(SV.burnt || []), ...G.nameQ, ...G.burnt, ...G.kept]); const pool = REGISTRY.filter(n => !RESERVED.has(n) && !used.has(n)); return pool.length ? pool[(Math.random() * pool.length) | 0] : null; });
const takeNames = () => { const N = fight.lastNames(); N.kept.forEach(addName); if (N.burnt.length) { SV.burnt = [...new Set([...(SV.burnt || []), ...N.burnt])]; SV.names = SV.names.filter(n => !SV.burnt.includes(n)); save(); } };
const heard = id => addName(EMBER[id].person[0]);
// 輸了：結算卡上的「回營火」
const waitAgain = () => new Promise(res => { $('again').onclick = () => { rec('回井口'); audioInit(); $('end').classList.remove('on'); $('end').classList.add('hide'); res(); }; });

// ---------- 阿爾的地圖：走過的路、下一步（兩扇門） ----------
let mapT = 0;
function map(o) { return new Promise(res => {
  const el = $('map'); clearTimeout(mapT); el.classList.remove('hide'); requestAnimationFrame(() => el.classList.add('on'));
  el.querySelector('.hd').innerHTML = o.title;
  const RG = REG(), N = RG.length * 3, Y = i => 40 + i * 50, xs = 160; let path = `M ${xs} ${Y(0) - 20}`, al = `M ${xs} ${Y(0) - 20}`;
  for (let i = 0; i < N; i++) path += ` L ${xs} ${Y(i)}`;
  const upto = o.at; for (let i = 0; i <= upto && i < N; i++) for (let k = 1; k <= 4; k++) { const y = Y(i) - 50 + k * 12.5; if (y < Y(0) - 20) continue; al += ` L ${xs - 9 + Math.sin(i * 7 + k * 3) * 5} ${y}`; }
  let g = `<path d="${path}" stroke="#3a2a1a" stroke-width="2.2" fill="none"/><path d="${al}" stroke="#7a4a2a" stroke-width="1.6" fill="none"/>`;
  for (let r = 0; r < RG.length; r++) g += `<text x="20" y="${Y(r * 3) + 5}" class="rg ${o.region === r ? 'cur' : ''}">${RG[r].n}</text><line x1="20" x2="300" y1="${Y(r * 3) - 25}" y2="${Y(r * 3) - 25}" stroke="#8a7050" stroke-width="0.6" stroke-dasharray="3 4"/>`;
  const K = KD(), EV = { ...EVENTS, ...EVENTS2 };
  for (let i = 0; i < N; i++) { const kd = o.nodes[i], done = i < o.at, cur = i === o.at; g += `<circle cx="${xs}" cy="${Y(i)}" r="${cur ? 13 : 10}" class="nd ${done ? 'done' : ''} ${cur ? 'cur' : ''}"/>`;
    g += `<text x="${xs}" y="${Y(i) + 5}" class="ic">${kd ? K[kd] ? K[kd][0] : '❔' : '？'}</text>`; if (kd && done) g += `<text x="${xs + 24}" y="${Y(i) + 5}" class="lb">${K[kd] ? K[kd][1] : EV[kd] ? EV[kd].n : ''}</text>`; }
  el.querySelector('svg').innerHTML = g; el.querySelector('svg').setAttribute('viewBox', `0 0 320 ${Y(N - 1) + 30}`);
  const c = o.carry, hpS = id => { const h = c && c.hp[id] ? c.hp[id] : HERO[id].hp; return `<span class="${h < HERO[id].hp * 0.5 ? 'low' : ''}">${HERO[id].n} ${h}/${HERO[id].hp}</span>`; };
  let st = c ? `${(c.team || TEAM0).filter(id => id !== 'gren' || PLAY.on || STORY.on).map(hpS).join('　')}<br><small>${c.emb.length ? c.emb.map(k => `${EMBER[k].person[0]}・${EMBER[k].n}`).join('　') : SV.ch === 2 ? '還沒有撿到名字' : '還沒有撿到餘燼'}</small>` : '';
  if (c && SV.ch === 3) st += `<br><small class="mira">米拉還記得 ${mira()} 件事</small>`;
  el.querySelector('.st').innerHTML = st;
  const D = el.querySelector('.doors'); D.innerHTML = '';
  const lab = ch => K[ch] || (ch[0] === 'S' ? ['🗺', `從${RG[+ch[1]].n}出發`, +ch[1] === 0 ? (SV.ch === 1 ? '從井口往下' : SV.ch === 2 ? '從那扇門進去' : '從井口往下') : '地圖描到這裡'] : ['❔', EV[ch].n, EV[ch].d]);
  for (const ch of o.choices) { const b = document.createElement('button'); b.className = 'door'; const L = lab(ch);
    b.innerHTML = `<b>${L[0]} ${L[1]}</b><small>${L[2]}</small>`; b.onclick = () => { rec(`地圖「${o.title.replace(/<[^>]+>/g, ' ')}」：${o.choices.map(x => lab(x)[1]).join(' / ')} → 選 ${L[1]}`); smp('page', 0.4, 1.1); el.classList.remove('on'); mapT = setTimeout(() => el.classList.add('hide'), 350); res(ch); }; D.appendChild(b); }
  el.querySelector('.bk').onclick = () => { rec('看地圖背面'); backside(); };
  const lg = el.querySelector('.lg'); lg.textContent = '📋 複製遊玩紀錄'; lg.onclick = async () => { const t = dump(); try { await navigator.clipboard.writeText(t); lg.textContent = '已複製，直接貼給我'; } catch (e) { const ta = el.querySelector('.lgT'); ta.value = t; ta.classList.remove('hide'); ta.select(); lg.textContent = '長按下面的字全選、複製'; } };
}); }
// 地圖背面：阿爾把聽到的名字記在這裡
function backside() { const el = $('back'); el.classList.remove('hide');
  el.querySelector('.list').innerHTML = (SV.names.length ? SV.names.map(n => { const E = Object.values(EMBER).find(e => e.person[0] === n); return `<p><b>${n}</b>${E && E.person[1] ? `<span>${E.person[1]}</span>` : ''}</p>`; }).join('') : '<p class="none">（還是空的）</p>') + (SV.names.length ? `<p class="none">${SV.names.length} 個名字</p>` : '') + ((SV.burnt || []).length ? `<h4 style="margin-top:12px">想不起來的</h4><p class="none" style="text-decoration:line-through;opacity:.7">${SV.burnt.join('　')}</p><p class="none">火用掉的時候散掉的 ${SV.burnt.length} 個</p>` : '');
  el.onclick = () => el.classList.add('hide'); }
// 選一個
function choose(opts) { return new Promise(res => { const el = $('choice'); el.innerHTML = ''; el.classList.remove('hide');
  for (const [i, o] of opts.entries()) { const b = document.createElement('button'); b.innerHTML = `<b>${o.t}</b><small>${o.d}</small>`; if (o.off) { b.disabled = true; b.style.opacity = 0.45; }
    b.onclick = e => { e.stopPropagation(); if (o.off) return; rec(`選擇：${opts.map(x => x.t).join(' / ')} → ${o.t}`); el.classList.add('hide'); smp('page', 0.4, 1.1); res(i); }; el.appendChild(b); } }); }

// ---------- 燈芯村・井口廣場（每次回來都在這裡；上面的人：葛倫、菲雅、阿爾） ----------
const W = { x: CX, y: 6.6 * T };
const heardOf = id => VILLAGERS[id].emb && SV.names.includes(EMBER[VILLAGERS[id].emb].person[0]);
function squareSet() { const t = SV.told, X = x => x * T;
  const npcs = [
    { id: 'rock', x: X(3.0), y: X(4.1), face: Math.PI / 2, anim: ['1H_Melee_Attack_Chop', t.rock ? 0.7 : 0.45] },
    { id: 'mona', x: X(6.0), y: X(4.3), face: Math.PI * 0.6, anim: ['1H_Melee_Attack_Slice_Horizontal', 0.4] },
    { id: 'popo', x: X(3.0), y: X(6.3), face: 0.3, anim: null },
    { id: 'tak', x: X(6.1), y: X(6.3), face: Math.PI * 0.9, anim: ['1H_Ranged_Shoot', 0.3] },
    { id: 'mimi', x: X(3.1), y: X(9.0), face: Math.PI * 0.55, anim: ['Spellcast_Raise', 0.35] },
    t.he ? { id: 'he', x: X(5.6), y: X(8.7), face: -Math.PI / 2, anim: null } : { id: 'he', x: X(5.8), y: X(9.2), face: 0.2, anim: ['1H_Melee_Attack_Stab', 0.4] }].filter(n => !SV.lost[n.id] && !(SV.ch === 1 && (n.id === 'mona' || n.id === 'rock')));
  if (SV.ch === 3) npcs.push({ id: 'mira', x: X(4.5), y: X(5.4), face: Math.PI / 2, anim: null }); // 米拉坐在井邊
  const props = [['table_medium', 3.0, 4.7], ['keg', 6.7, 3.8], ['crates_stacked', 7.4, 2.9], ['stool', 6.4, 6.4], ['stool', 2.8, 6.5, 0.8], ['barrel_small_stack', 1.6, 3.3], ['torch_mounted', 1.2, 5.6], ['torch_mounted', 7.8, 6.0], ['banner_patternA_red', 4.5, 2.4]];
  if (!t.he) props.push(['barrel_large', 6.5, 9.5, 0.75]);
  if (t.mona) props.push(['stool', 7.2, 4.6, 0.8]);
  if (SV.lost.mona) props.push(['stool', 6.0, 4.3, 0.8], ['candle_triple', 6.3, 4.0, 0.7]);
  if (SV.lost.rock) props.push(['stool', 3.0, 4.1, 0.8], ['candle_triple', 3.3, 3.8, 0.7]);
  const sprouts = []; for (let i = 0; i < 5; i++) sprouts.push([X(2.6 + i * 0.3), X(9.55)]); if (t.mimi) for (let i = 0; i < 5; i++) sprouts.push([X(2.7 + i * 0.3), X(9.9)]);
  return { npcs, props, sprouts, well: W, loud: t.popo ? 1 : 0 }; }
const VIL2 = () => SV.ch === 3 ? { ...VILLAGERS, mira: MIRA_TALK } : (({ mona, rock, ...v }) => v)(VILLAGERS); // 第一章：莫娜、洛克跟著下去了
function nextTalk(id, visit) { const V = VIL2()[id];
  if (id === 'mira') { const L = MIRA_TALK.lines(mira()); const i = SV.met.mira ?? 0; if (!visit.mira && i < L.length) { SV.met.mira = i + 1; visit.mira = 1; return L[i]; } SV.met.mira = SV.met.mira ?? 0; return [['mira', pick(MIRA_TALK.idle(mira()))]]; }
  if (heardOf(id) && !SV.told[id]) { SV.told[id] = 1; return V.heard; }
  if (SV.told[id] && !SV.after[id] && !visit[id]) { SV.after[id] = 1; visit[id] = 1; return V.after; }
  if (canJoin(id)) { SV.joined[id] = 1; visit[id] = 1; return JOIN[id]; }
  const i = SV.met[id] ?? 0; if (!visit[id] && i < V.talk.length) { SV.met[id] = i + 1; visit[id] = 1; return V.talk[i]; }
  if (SV.met[id] === undefined) SV.met[id] = 0; return [[id, pick(IDLE[id])]]; }
const canJoin = () => false; // 第一章：莫娜、洛克本來就在隊上
const hasNew = (id, visit) => id === 'mira' ? !visit.mira && (SV.met.mira ?? 0) < MIRA_TALK.lines(mira()).length : (heardOf(id) && !SV.told[id]) || canJoin(id);
const beatOf = (list, c) => { const b = list.find(x => !SV.beats[x.k] && (!x.when || x.when(SV, c))); if (!b) return null; SV.beats[b.k] = 1; return b.fn ? b.fn(SV, c) : b.lines; };
async function square(o = {}) {
  const C = SV.ch; mode(C === 3 ? 3 : 1); setDrone('camp'); let q = [];
  if (o.first) q = SV.ng && DEPART_NG[SV.lastEnd] ? DEPART_NG[SV.lastEnd] : DEPART;
  else if (C === 1) { if (o.lost) { const f = FORGET.find(x => !SV.forgot.includes(x[1])); if (f && SV.forgot.length < 3) { SV.forgot.push(f[1]); q.push([f[0], f[1], { look: 'down', quiet: 1 }]); } }
    const b = beatOf(BEATS.square, o); q.push(...(b || pick(CAMP_SHORT))); }
  else if (C === 2) { const b = beatOf(SQ2, o); q.push(...(b || pick(SQ2.short))); }
  else { if (!SV.seen.home3) { SV.seen.home3 = 1; q.push(...CH3.home(mira())); } else { if (o.lost) q.push(...CH3.back(mira())); const b = beatOf(SQ3, o); if (b) q.push(...b); else if (!o.lost) q.push(...pick(SQ3.short)); } }
  save(); await scene({ region: 'hall', ...squareSet(), q, c: { x: CX, y: 7.9 * T }, fire: false, wide: 6.6, carry: { team: C === 3 ? ['gren', 'fia', 'al'] : [...TEAM0], tr: {}, hp: {}, emb: [] } });
  const visit = {};
  for (;;) { if (o.first) break; // 第一次：說完就下井（村子回來再逛）
    const V = VIL2(), tags = {}; for (const id of Object.keys(V)) { if (SV.lost[id]) continue; const met = SV.met[id] !== undefined; tags[id] = { t: met || id === 'mira' ? V[id].n : '？', d: '', dot: hasNew(id, visit) }; }
    const go = $('goDown'); go.classList.remove('hide');
    const id = await new Promise(res => { fight.village({ c: W, tags, spots: C === 3 ? { gren: [0, 1.15], fia: [-0.95, 0.8], al: [0.95, 0.8] } : undefined }, res); go.onclick = () => { smp('door', 0.5, 1.2); res(null); }; });
    go.classList.add('hide');
    rec(id ? `廣場：找 ${V[id].n}${tags[id].dot ? '（有新的話）' : ''}` : `廣場：下井（還有 ${Object.values(tags).filter(t => t.dot).length} 個人有新的話）`);
    if (!id) { fight.villageOff(); break; }
    const tq = nextTalk(id, visit); save(); await new Promise(res => fight.chat({ id, q: tq }, res));
  }
  if (o.first) return 0;
  const starts = REG().slice(0, SV.reachC[C] + 1).map((r, i) => i);
  if (starts.length === 1) return 0;
  const ch = await map({ title: '阿爾的地圖<small>直的是米拉姊的線，歪的是我的</small>', at: -1, nodes: [], region: -1, choices: starts.map(i => 'S' + i), carry: null });
  return +ch.slice(1);
}

// ---------- 一趟 ----------
const DEPTH0 = { 1: 0, 2: 1, 3: 2 };
const teamFor = () => [...TEAM0];
async function run(r0) {
  const C = SV.ch; mode(C); SV.runs++; SV.runsC[C]++; save();
  if (C === 2 && SV.runsC[2] > 1) { await scene({ region: 'ember', q: pick(CH2.again), carry: fireCarry(), c: { x: CX, y: 7.6 * T }, fire: false }); }
  let carry = { tr: { gren: [], fia: [], al: [] }, hp: {}, emb: [], team: teamFor(C), burn: C === 2 ? { ...SV.burn } : undefined }, depth = DEPTH0[C] + r0, nodes = [], first = true;
  const RG = REG();
  for (let r = r0; r < RG.length; r++) {
    const R = RG[r]; if (r > SV.reachC[C]) { SV.reachC[C] = r; save(); }
    for (let n = 0; n < 3; n++) {
      const at = r * 3 + n, boss = r === RG.length - 1 && n === 2;
      const kinds = n === 0 ? [C === 1 && PLAY.on ? FIRST1[R.k] || 'fight' : 'fight'] : n === 2 ? [boss ? 'boss' : 'guard'] : doors(R.k);
      const ch = await map({ title: `${R.n}<small>第 ${n + 1} 段／3</small>`, at, nodes, region: r, choices: kinds, carry });
      nodes[at] = ch;
      if (ch === 'rest') { await restNode(R.k, carry); depth++; continue; }
      if (EVENTS[ch] || EVENTS2[ch]) { carry = await eventNode(ch, carry); depth++; continue; }
      if (boss) await bossPre();
      const lines = n === 0 && !SV.seen['in_' + R.k] ? (SV.seen['in_' + R.k] = 1, save(), undefined) : [];
      const res = await battle(R.k, ch, depth, carry, { lines: lines === undefined ? fight.placeLines(R.k) : lines });
      for (const id of fight.goneOut()) { if (!SV.lost[id]) { SV.lost[id] = 1; rec(`${HERO[id].n}回不來了`); } } syncLost();
      if (C === 2) { const b = fight.burnNow(); if (b) for (const id in b) SV.burn[id] = Math.max(SV.burn[id] || 0, b[id]); carry.burn = { ...SV.burn }; }
      save();
      if (res !== 'win') { await waitAgain(); return 'lose'; }
      if (boss) return 'win';
      const keep = carry; carry = fight.carryOut() || carry; carry.burn = keep.burn; carry.hammer = keep.hammer; first = false; depth++;
    }
    await regionEnd(r);
  }
}
// 兩扇門：從 戰鬥／強敵／休息／路上的事 裡挑兩個不一樣的
const FIRST1 = { hall: 'fight', lib: 'hold', forge: 'run' }; // 第一章：每區第一步固定，讓三區一開始就不一樣
function doors(region) { const EV = { ...EVENTS, ...EVENTS2 }; const ev = Object.keys(EV).find(k => EV[k].region === region && !SV.ev[k] && (!EV[k].need || SV.seen['end_' + EV[k].need]) && (!EV[k].when || EV[k].when(SV)));
  const pool = ['fight', 'elite', 'rest', ...(ev ? [ev, ev] : []), ...(SV.ch === 1 && PLAY.on ? ['rescue', 'rescue', ...['hold', 'run'].filter(k => k !== FIRST1[region])] : [])], a = pick(pool); let b = pick(pool); while (b === a) b = pick(pool); return [a, b]; }
const REST_Q = [[['al', '腳、腳好痠……'], ['fia', '才走多遠。'], ['gren', '坐下。喝口水。']], [['gren', '傷給我看。'], ['al', '沒、沒事……'], ['fia', '他有事。']]];
async function restNode(region, carry) { const C = SV.ch; carry.rested = 1;
  if (C === 1) { const q = beatOf(BEATS.rest, { region, team: carry.team }) || pick(REST_Q); carry.hp = {}; await scene({ region, q, carry }); return; }
  if (C === 2) { carry.hp = {}; await scene({ region, q: restQ2(), carry: { ...carry, burn: { ...SV.burn } }, fire: false, c: { x: CX, y: 7.6 * T } }); return; }
  // 第三章：坐下來，或讓葛倫敲鐵給米拉聽（想起一件事）
  const R = CH3.rest.find(x => !SV.beats['r3_' + CH3.rest.indexOf(x)] && mira() >= x.m), q = R ? (SV.beats['r3_' + CH3.rest.indexOf(R)] = 1, R.q) : [['al', '火、火好吵……'], ['mira', '那是名字。在下面叫。'], ['gren', '坐一下。']];
  save(); await scene({ region, q: M3(q), carry });
  const can = SV.mlost > 0 && !carry.hammer;
  const i = await choose([{ t: '坐下來喘口氣', d: '傷全好' }, { t: '葛倫敲鐵給米拉聽', d: can ? '她會想起一件事；傷只好一半' : SV.mlost ? '這一趟已經敲過了' : '她什麼都記得', off: !can }]);
  if (i === 0) { carry.hp = {}; return; }
  carry.hammer = 1; SV.mlost--; const t = MIRA_MEM[SV.mlost]; save(); rec(`米拉想起來了：${t}`);
  carry.hp = Object.fromEntries(Object.entries(carry.hp).map(([id, h]) => [id, Math.ceil(h + (HERO[id].hp - h) * 0.5)]));
  await new Promise(res => fight.more({ q: M3([...CH3.hammer, ['mira', `……${t}。`]]) }, res)); }
// 第二章：坐下來，剛被燒掉的人先說；不然照順序說一段；都說完了，輪流說自己現在還記得的
function restQ2() { const B = id => SV.burn[id] || 0, q = [], seen = SV.seen.burnTalk || {};
  for (const id of ['gren', 'fia', 'mona', 'rock']) if (B(id) > (seen[id] || 0)) { const L = CH2.talk[id][B(id)]; if (L) q.push(...L); seen[id] = B(id); }
  SV.seen.burnTalk = seen;
  if (!q.length) { const r = CH2.rest[SV.restI || 0]; if (r) { SV.restI = (SV.restI || 0) + 1; q.push(...r); } else { const w = pick(['fia', 'mona', 'rock']); q.push(...CH2.talk[w][B(w)]); } }
  save(); return q; }
// 路上的事：畫面上要看得到那個東西
function eventLook(k) {
  if (k === 'lantern') { const L = { x: CX + 0.75 * T, y: 6.95 * T }; return { npc: { x: CX + 1.1 * T, y: 6.6 * T, look: 'sitter', face: Math.PI * 0.75, pose: ['Death_A', 0.3] }, dimLamp: L, lamp: L, extra: [['barrel_small_stack', CX + 2.0 * T, 5.9 * T, 1, 0.6]] }; }
  if (k === 'lantern2') { const L = { x: CX + 0.75 * T, y: 6.95 * T }; return { npc: { x: CX + 1.1 * T, y: 6.6 * T, look: 'sitter', face: Math.PI * 0.75, pose: ['Death_A', 0.3] }, ...(SV.ev.lanternLit ? {} : { dimLamp: L }), lamp: L }; }
  if (k === 'arrow') return { extra: [['crates_stacked', CX - 1.35 * T, 6.0 * T, 1, 0.3], ['shelf_small_candles', CX + 1.5 * T, 5.8 * T, 1, -0.4]], arrow: { x: CX - 0.95 * T, y: 6.35 * T, h: 0.85 } };
  if (k === 'names' || k === 'river2') { const pool = REGISTRY.filter(n => SV.names.includes(n)), rest = REGISTRY.filter(n => !SV.names.includes(n)).sort(() => Math.random() - 0.5).slice(0, 18 - Math.min(6, pool.length));
    const all = [...pool.slice(0, 6), ...rest].sort(() => Math.random() - 0.5);
    return { note: `<div class="carve">${all.map(n => `<span class="${SV.names.includes(n) ? 'lit' : ''}" style="transform:rotate(${(Math.random() * 10 - 5).toFixed(1)}deg)">${n}</span>`).join('')}${k === 'names' ? '<span class="half">丨一</span>' : ''}</div>` }; }
  if (k === 'oven') return { extra: [['barrel_large', CX + 1.2 * T, 6.0 * T, 1, 0], ['keg', CX - 1.2 * T, 6.2 * T, 1, 0]] };
  if (k === 'anvil') return { extra: [['box_large', CX + 0.9 * T, 6.4 * T, 0.8, 0]] };
  return {}; }
async function eventNode(k, carry) { const E = EVENTS[k] || EVENTS2[k], C = SV.ch; SV.ev[k] = 1; save(); const X = eventLook(k);
  const lines = typeof E.lines === 'function' ? E.lines(SV) : E.lines, opts = typeof E.choose === 'function' ? E.choose(SV) : E.choose;
  await scene({ region: E.region, q: C === 3 ? M3(lines) : lines, carry: C === 2 ? { ...carry, burn: { ...SV.burn } } : carry, fire: C === 2 ? false : undefined, ...X });
  const i = await choose(opts.map(o => ({ ...o, off: o.off && o.off(SV) }))), O = opts[i];
  if (O.fx === 'lit') SV.ev.lanternLit = 1;
  let extra = [];
  if (O.fx === 'names') { const fresh = REGISTRY.filter(n => !SV.names.includes(n) && n !== '安' && n !== '托馬').sort(() => Math.random() - 0.5).slice(0, O.n || 3); fresh.forEach(addName); extra = [['al', `……${fresh.join('、')}。`, { map: 1 }]]; if (C === 2) extra = [['fia', `……${fresh.join('、')}。`], ['gren', '我記住了。']]; }
  if (O.fx === 'mem' && SV.mlost > 0) { SV.mlost--; const t = MIRA_MEM[SV.mlost]; rec(`米拉想起來了：${t}`); extra = [['mira', `……${t}。`, { quiet: 1 }]]; }
  save();
  const o = await new Promise(res => fight.more({ q: C === 3 ? M3([...O.lines, ...extra]) : [...O.lines, ...extra], embers: O.fx === 'ember' ? 2 : 0, lamp: X.lamp, note: X.note }, res));
  if (O.fx === 'heal') carry.hp = Object.fromEntries(Object.entries(carry.hp).map(([id, h]) => [id, Math.ceil(h + (HERO[id].hp - h) * 0.5)]));
  if (O.fx === 'full') carry.hp = {};
  if (O.fx === 'arrow') carry.emb = [...carry.emb.filter(x => x !== 'arrow'), 'arrow'];
  if (O.fx === 'crack') carry.emb = [...carry.emb.filter(x => x !== 'crack'), 'crack'];
  if (O.fx === 'ember' && o && o.emb) { carry.emb = o.emb; o.picks.forEach(heard); }
  return carry; }
// 區域盡頭：第一次完整演，之後會變（迴廊的記號、名冊亮起來的名字）
async function regionEnd(r) { const R = REG()[r], C = SV.ch, k = R.k; const firstT = !SV.seen['end_' + k]; SV.seen['end_' + k] = 1; SV.endSeen[k] = (SV.endSeen[k] || 0) + 1; let note = null, q;
  if (C === 1) { const E = REGION_END[k]; if (!E) return save();
    if (E.wall) { const tally = Math.min(SV.falls, 40), marks = tally ? `<div class="tally">${'丨'.repeat(tally)}</div>` : ''; note = `<div class="wall"><b>${E.wall[0]}</b><small>${E.wall[1]}</small>${E.wall[2] ? `<small style="font-size:1.25em;color:#ffcf6b;letter-spacing:.1em">${E.wall[2]}</small>` : ''}${marks}</div>`; const more = SV.falls > (SV.endMark[k] || 0); SV.endMark[k] = SV.falls; q = firstT ? E.lines : END_AGAIN.hall(SV, more && SV.endSeen[k] > 1); }
    if (E.book) { const hit = REGISTRY.filter(n => SV.names.includes(n)); note = `<div class="book"><h4>點火的人</h4><ol>${REGISTRY.map((n, i) => `<li class="${SV.names.includes(n) ? 'lit' : ''}${n === '杜恩' ? ' dad' : ''}"><i>${i + 1}</i>${n}</li>`).join('')}<li class="blank"><i>47</i><em>下一個是誰？</em></li></ol></div>`;
      const more = hit.length > (SV.endMark[k] || 0); SV.endMark[k] = hit.length; q = firstT ? [...E.lines, ...(hit.length ? E.heard : [])] : END_AGAIN.lib(SV, more); }
    save(); await scene({ region: k, q, note, fire: false, c: { x: CX, y: 7.8 * T } }); return; }
  if (C === 2) { const E = CH2.end[k]; if (!E) return save(); q = firstT ? E.lines : E.again;
    if (k === 'ember') note = `<div class="wall"><b>小床</b><small>被子摺了一半。枕頭底下壓著一張紙：一、二、三……四十六</small></div>`;
    if (k === 'river') { addName('安'); note = `<div class="book"><h4>流下來的名字</h4><ol>${REGISTRY.slice(-6).map((n, i) => `<li class="${n === '安' ? 'dad' : SV.names.includes(n) ? 'lit' : ''}"><i>${41 + i}</i>${n}</li>`).join('')}</ol></div>`; }
    save(); await scene({ region: k, q, note, carry: fireCarry(), fire: false, c: { x: CX, y: 7.8 * T } }); return; }
  const E = CH3.end[k]; if (!E) return save(); q = firstT ? E.lines : E.again;
  note = `<div class="wall"><b>不要再點火了</b><small>我數到四十六</small><small style="font-size:1.1em;color:#ffe0a0">爸爸會來</small></div>`;
  save(); await scene({ region: k, q: M3(q), note, fire: false, c: { x: CX, y: 7.8 * T } }); }
// 首領前
async function bossPre() { const C = SV.ch, n = SV.bossC[C]++; SV.boss++; save();
  const q = C === 1 ? (n ? pick(BOSS_AGAIN) : BOSS_PRE) : C === 2 ? (n ? pick(CH2.bossAgain) : CH2.bossPre) : M3(n ? pick(CH3.bossAgain) : CH3.bossPre);
  const rg = C === 1 ? 'forge' : C === 2 ? 'frost' : 'core';
  await scene({ region: rg, q, npc: { x: CX, y: 5.0 * T }, fire: false, c: { x: CX, y: 8.0 * T }, drone: 'gate', carry: C === 2 ? fireCarry() : undefined }); }

// ---------- 每章的結尾 ----------
async function chapterEnd() { const C = SV.ch;
  if (C === 1) {
    await scene({ region: 'forge', q: ENDING.map((l, i) => i === 1 ? [l[0], l[1], { ...(l[2] || {}), fade: 1 }] : l), npc: { x: CX, y: 5.5 * T }, npcs: [{ id: 'gren0', x: CX + 0.3 * T, y: 3.9 * T, face: Math.PI / 2 }], fire: false, c: { x: CX, y: 8.0 * T }, lamp: { x: CX + 0.4 * T, y: 3.4 * T }, quiet: 1 });
    SV.cleared = 1; SV.ch1done = (SV.ch1done || 0) + 1; save(); rec('第一章結局');
    await story([CHN[1], '<small>— 完 —</small>'], { big: 1, slow: 2200 });
    // 完整版二：第二章還在重做（換一個人、換一套動作）。先停在這裡，不接回舊的玩法
    if (PLAY.on && !Q.get('ch2')) { await story(['第二章正在重做', '<small>下一章你手上會換一個人，動作也完全不同。<br>做好之前，可以再走一次第一章：路線、房間、撿到的火都會不一樣，回到村子也還有沒聽過的話。</small>'], { big: 1, slow: 2600 }); location.href = location.pathname; return 'end'; }
    SV.ch = 2; save();
    await story(CH2.open); await story([CHN[2]], { big: 1, slow: 2000 });
    mode(2); await scene({ region: 'ember', q: CH2.wake(SV.lost), carry: fireCarry(), c: { x: CX, y: 7.6 * T }, fire: false });
    return 'next'; }
  if (C === 2) {
    const m = mira();
    await scene({ region: 'frost', q: CH2.ending(m), npc: { x: CX - 0.4 * T, y: 5.2 * T }, npcs: [{ id: 'mira', x: CX + 0.9 * T, y: 4.4 * T, face: Math.PI / 2 }], carry: fireCarry(), fire: false, c: { x: CX, y: 7.6 * T }, quiet: 1 });
    await scene({ region: 'frost', q: CH2.ghostEnd(SV.burn), npcs: [{ id: 'mira', x: CX + 0.9 * T, y: 4.4 * T, face: Math.PI / 2 }], carry: fireCarry(), fire: false, c: { x: CX, y: 7.6 * T } });
    const nm = { gren: '葛倫', fia: '伊妲', mona: '哈克', rock: '老歐' }, burns = Object.entries(SV.burn).filter(([, k]) => k).map(([id, k]) => `${nm[id]}燒掉${['', '一', '兩', '三'][k]}段`);
    SV.ch = 3; save(); rec('第二章結局');
    await story(CH2.done(burns), { big: 1, slow: 2400 });
    await story(CH3.open); await story([CHN[3]], { big: 1, slow: 2000 });
    return 'next'; }
  // 第三章：火的中心
  await scene({ region: 'core', q: M3(CH3.ending), npc: { x: CX, y: 5.0 * T }, fire: false, c: { x: CX, y: 8.0 * T }, quiet: 1 });
  const ok = SV.names.length >= 12 && SV.names.length >= (SV.burnt || []).length && mira() >= 1;
  const opts = CH3.choose.map(o => ({ t: o.t, d: o.k === 'true' && !ok ? o.need : o.d, off: o.k === 'true' && !ok }));
  const i = await choose(opts), K = CH3.choose[i].k, F = CH3.fin[K]; rec(`結局：${CH3.choose[i].t}（名字 ${SV.names.length}・米拉記得 ${mira()}）`);
  await new Promise(res => fight.more({ q: M3(typeof F.q === 'function' ? F.q(mira()) : F.q) }, res));
  SV.endings[K] = 1; SV.done = 1; SV.lastEnd = K; save();
  await story(typeof F.card === 'function' ? F.card(mira()) : F.card, { slow: 2600 });
  await story(['第四十七個', `<small>你看過的結局：${Object.keys(SV.endings).length}／3</small>`, Object.keys(SV.endings).length < 3 ? '<small>新的冬天，可以再走一次</small>' : '<small>謝謝你走到這裡</small>'], { big: 1, slow: 2400 });
  location.reload(); return 'end'; }
// 輸了：被拖回井口
async function fell() { const C = SV.ch; SV.returns++; SV.falls++;
  let t = null; if (C < 3 ? SV.mlost < 8 : SV.mlost < MIRA_MEM.length) { t = MIRA_MEM[SV.mlost]; SV.mlost++; }
  save(); rec(`被拖回井口（第${SV.falls}次）${t ? `・米拉忘了：${t}` : ''}`);
  if (C === 2) await story(CH2.fell);
  if (C === 3) await story([...CH3.fell, t ? `<small>米拉忘了：${t}</small>` : '<small>她已經沒有東西可以忘了</small>']); }

// ---------- 開始 ----------
async function begin() {
  $('menu').classList.add('hide');
  if (Q.get('ch') && !SV.started) { SV.started = 1; SV.ch = +Q.get('ch'); SV.cleared = SV.ch > 1 ? 1 : 0; save(); } // 測試用：直接從某一章開始
  let r0 = null;
  if (!SV.started) { await story(SV.ng ? NEW_WINTER[SV.lastEnd] || OPENING : OPENING); SV.started = 1; save(); r0 = await square({ first: 1 }); }
  if (Q.get('go') === 'fight') { mode(SV.ch); const c = { tr: { gren: [], fia: [], al: [] }, hp: {}, emb: [], team: [...TEAM0, ...(Q.get('team') ? [Q.get('team')] : [])], burn: { ...SV.burn } }; const r = await battle(REG()[+Q.get('r') || 0].k, Q.get('kind') || 'fight', 0, c); if (r !== 'win') await waitAgain(); }
  if (Q.get('go') === 'boss') { mode(SV.ch); await bossPre(); const c = { tr: { gren: [], fia: [], al: [] }, hp: {}, emb: [], team: [...TEAM0], burn: { ...SV.burn } }; const r = await battle(REG()[REG().length - 1].k, 'boss', 6, c); if (r === 'win') await chapterEnd(); else await waitAgain(); }
  if (Q.get('go') === 'end') { mode(SV.ch); await chapterEnd(); }
  if (r0 === null) r0 = SV.ch === 2 && !SV.runsC[2] ? 0 : await square({});
  for (;;) { const res = await run(r0);
    if (res === 'win') { const e = await chapterEnd(); if (e === 'end') return; r0 = SV.ch === 2 ? 0 : await square({}); continue; }
    await fell(); r0 = await square({ lost: true }); }
}
window.__f1 = fight._t; window.__sv = () => SV; window.__play = PLAY; window.__proj2 = (x, y) => project(x, 0.05, y).slice(0, 2);
(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  const winter = () => { const keep = { names: SV.names, burnt: SV.burnt || [], endings: SV.endings, ng: (SV.ng || 0) + 1, lastEnd: SV.lastEnd }; SV = { ...fresh(), ...keep }; save(); };
  $('goBtn').innerHTML = SV.done ? `新的冬天<small>看過的結局 ${Object.keys(SV.endings).length}／3・阿爾的地圖背面還記得 ${SV.names.length} 個名字</small>` : SV.started ? `繼續<small>${CHN[SV.ch]}・走過 ${SV.runs} 趟・地圖描到${REG()[SV.reachC[SV.ch]].n}</small>` : `開始<small>${CHN[1]}</small>`;
  $('reset').classList.toggle('hide', !SV.started);
  $('reset').onclick = () => { if (!confirm('清除所有進度，從頭開始？')) return; try { localStorage.removeItem(KEY); localStorage.removeItem('ember-story-seen'); localStorage.removeItem('ember-story-fia'); localStorage.removeItem('ember-story-taught'); } catch (e) { /* 沒差 */ } rec('清除進度'); SV = fresh(); location.reload(); };
  requestAnimationFrame(frame); setDrone('title');
  $('goBtn').onclick = () => { audioInit(); if (SV.done) winter(); rec(`${SV.started ? '繼續' : '開始'}（第${SV.ch}章・走過 ${SV.runs} 趟）・螢幕 ${innerWidth}×${innerHeight}`); begin(); };
  const lb = $('logBtn'); lb.classList.toggle('hide', !count()); lb.textContent = `複製遊玩紀錄（${count()} 筆）`;
  lb.onclick = async () => { const t = dump(); try { await navigator.clipboard.writeText(t); lb.textContent = '已複製，直接貼給我就好'; } catch (e) { const ta = $('logTxt'); ta.value = t; ta.classList.remove('hide'); ta.select(); lb.textContent = '長按上面的字全選、複製'; } };
})();
