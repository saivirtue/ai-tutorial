// 入口：片頭 → 井口的營火 → 一趟往下（三個區域，每區三段：骷髏 → 兩扇門選一扇 → 守門的；最後是首領）→ 結局
// 倒下：醒在營火旁，有人忘掉一點東西，故事往前推一段。阿爾的地圖記得走到哪：下次可以從那個區域的開頭出發。存在手機上
import { $, S, loadAssets, resize, render, audioInit, hideFx, hideBalls, setDrone, toggleMute, isMuted, smp } from './engine.js?v=g3';
import * as fight from './fight.js?v=g3';
import { rec, dump, count, clearLog } from './log.js?v=g3';
import { T, CX, EMBER, encounter, HERO, ALLOW, TEAM0 } from './rules.js?v=g3';
import { OPENING, DEPART, CAMP, CAMP_SHORT, CAMP_DONE, FORGET, REGION_END, BOSS_PRE, BOSS_AGAIN, ENDING, EVENTS, REGISTRY, VILLAGERS, IDLE, JOIN, PARTY, PARTY_LINE, LOSS } from './story.js?v=g3';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });

const Q = new URLSearchParams(location.search);
const KEY = 'ember-g3-save';
const fresh = () => ({ started: 0, returns: 0, beats: {}, forgot: [], names: [], reach: 0, cleared: 0, ev: {}, seen: {}, boss: 0, runs: 0, met: {}, told: {}, after: {}, joined: {}, lost: {}, mourned: {}, party: 'none' });
let SV = (() => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return fresh(); } })();
const syncLost = () => { for (const id of Object.keys(SV.lost)) ALLOW.add(id); }; syncLost();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) { /* 沒差 */ } };
const REG = [{ k: 'hall', n: '灰燼迴廊' }, { k: 'lib', n: '沉默書庫' }, { k: 'forge', n: '熔爐前廳' }];
const KIND = { fight: ['⚔', '骷髏', '打完撿一點餘燼'], elite: ['☠', '強敵', '比較難；打完三團裡挑一團'], rest: ['🔥', '休息', '傷全好，坐下來聊一下'], guard: ['🚪', '守門的', '這一區的盡頭'], boss: ['👁', '大門', '有人守著'] };
const wait = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.random() * a.length | 0];

// ---------- 畫面迴圈 ----------
let on = false, last = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!on) return; const d2 = fight.update(dt); render(d2 === undefined ? dt : d2, fight.focus(), fight.draw); }
const fadeOut = async () => { $('fade').style.opacity = 1; await wait(450); };
const fadeIn = () => { $('fade').style.opacity = 0; };
function clean() { hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0; }

// ---------- 黑底的字（片頭、章節結尾）：一行一行出來，點一下跳過 ----------
function story(lines, o = {}) { return new Promise(res => { const el = $('story'); el.innerHTML = ''; el.classList.remove('hide'); requestAnimationFrame(() => el.classList.add('on')); let i = 0, tm = null;
  const step = () => { clearTimeout(tm); if (i >= lines.length) { el.onclick = null; el.classList.remove('on'); setTimeout(() => { el.classList.add('hide'); res(); }, 700); return; }
    const p = document.createElement('p'); p.innerHTML = lines[i++]; if (o.big && i === 1) p.className = 'big'; el.appendChild(p); smp('page', 0.25, 0.8); tm = setTimeout(step, o.slow || 2300); };
  el.onclick = () => { rec('黑底的字：點下一句'); step(); }; setTimeout(step, 500); }); }

// ---------- 劇情場景 ----------
function scene(o) { return new Promise(async res => { await fadeOut(); clean(); fight.stage(o, r => res(r)); on = true; fadeIn(); }); }

// ---------- 戰鬥：回傳 'win'／'lose' ----------
function battle(region, kind, depth, carry, o = {}) { return new Promise(async res => {
  await fadeOut(); clean(); const enc = encounter(region, kind, depth);
  rec(`戰鬥開始：${REG.find(r => r.k === region).n}・${KIND[kind][1]}`); fight.setLevel(region, { carry, enc, emberN: kind === 'boss' ? 0 : kind === 'elite' ? 3 : 2, title: [REG.find(r => r.k === region).n, KIND[kind][1]], lines: o.lines || [] });
  fight.onFinish((r, id) => { if (id) heard(id); res(r); }); fight.setup(); on = true; fadeIn(); }); }
const heard = id => { const n = EMBER[id].person[0]; if (!SV.names.includes(n)) { SV.names.push(n); save(); } };
// 輸了：結算卡上的「回營火」
const waitAgain = () => new Promise(res => { $('again').onclick = () => { rec('回營火'); audioInit(); $('end').classList.remove('on'); $('end').classList.add('hide'); res(); }; });

// ---------- 阿爾的地圖：走過的路、下一步（兩扇門） ----------
let mapT = 0;
function map(o) { return new Promise(res => {
  const el = $('map'); clearTimeout(mapT); el.classList.remove('hide'); requestAnimationFrame(() => el.classList.add('on'));
  el.querySelector('.hd').innerHTML = o.title;
  // 路線：米拉的線（直的）在前面，阿爾描的線（歪的）跟到現在的地方
  const N = 9, Y = i => 40 + i * 50, xs = 160; let path = `M ${xs} ${Y(0) - 20}`, al = `M ${xs} ${Y(0) - 20}`;
  for (let i = 0; i < N; i++) path += ` L ${xs} ${Y(i)}`;
  const upto = o.at; for (let i = 0; i <= upto && i < N; i++) for (let k = 1; k <= 4; k++) { const y = Y(i) - 50 + k * 12.5; if (y < Y(0) - 20) continue; al += ` L ${xs - 9 + Math.sin(i * 7 + k * 3) * 5} ${y}`; }
  let g = `<path d="${path}" stroke="#3a2a1a" stroke-width="2.2" fill="none" stroke-dasharray="1 0"/><path d="${al}" stroke="#7a4a2a" stroke-width="1.6" fill="none"/>`;
  for (let r = 0; r < 3; r++) g += `<text x="20" y="${Y(r * 3) + 5}" class="rg ${o.region === r ? 'cur' : ''}">${REG[r].n}</text><line x1="20" x2="300" y1="${Y(r * 3) - 25}" y2="${Y(r * 3) - 25}" stroke="#8a7050" stroke-width="0.6" stroke-dasharray="3 4"/>`;
  for (let i = 0; i < N; i++) { const kd = o.nodes[i], done = i < o.at, cur = i === o.at; g += `<circle cx="${xs}" cy="${Y(i)}" r="${cur ? 13 : 10}" class="nd ${done ? 'done' : ''} ${cur ? 'cur' : ''}"/>`;
    g += `<text x="${xs}" y="${Y(i) + 5}" class="ic">${kd ? KIND[kd] ? KIND[kd][0] : '❔' : '？'}</text>`; if (kd && done) g += `<text x="${xs + 24}" y="${Y(i) + 5}" class="lb">${KIND[kd] ? KIND[kd][1] : EVENTS[kd] ? EVENTS[kd].n : ''}</text>`; }
  el.querySelector('svg').innerHTML = g; el.querySelector('svg').setAttribute('viewBox', `0 0 320 ${Y(N - 1) + 30}`);
  // 狀態：孩子的傷、帶著的餘燼
  const c = o.carry, hpS = id => { const h = c && c.hp[id] ? c.hp[id] : HERO[id].hp; return `<span class="${h < HERO[id].hp * 0.5 ? 'low' : ''}">${HERO[id].n} ${h}/${HERO[id].hp}</span>`; };
  el.querySelector('.st').innerHTML = c ? `${(c.team || TEAM0).filter(id => id !== 'gren').map(hpS).join('　')}<br><small>${c.emb.length ? c.emb.map(k => `${EMBER[k].person[0]}・${EMBER[k].n}`).join('　') : '還沒有撿到餘燼'}</small>` : '';
  const D = el.querySelector('.doors'); D.innerHTML = '';
  for (const [i, ch] of o.choices.entries()) { const b = document.createElement('button'); b.className = 'door'; const K = KIND[ch] || (ch[0] === 'S' ? ['🗺', `從${REG[+ch[1]].n}出發`, +ch[1] === 0 ? '從井口往下' : '地圖描到這裡'] : ['❔', EVENTS[ch].n, EVENTS[ch].d]);
    b.innerHTML = `<b>${K[0]} ${K[1]}</b><small>${K[2]}</small>`; b.onclick = () => { rec(`地圖「${o.title.replace(/<[^>]+>/g, ' ')}」：${o.choices.map(c => (KIND[c] || [0, c[0] === 'S' ? '從' + REG[+c[1]].n : (EVENTS[c] || {}).n])[1]).join(' / ')} → 選 ${(KIND[ch] || [0, ch[0] === 'S' ? '從' + REG[+ch[1]].n : (EVENTS[ch] || {}).n])[1]}`); smp('page', 0.4, 1.1); el.classList.remove('on'); mapT = setTimeout(() => el.classList.add('hide'), 350); res(ch); }; D.appendChild(b); }
  el.querySelector('.bk').onclick = () => { rec('看地圖背面'); backside(); };
}); }
// 地圖背面：阿爾把聽到的名字記在這裡
function backside() { const el = $('back'); el.classList.remove('hide');
  el.querySelector('.list').innerHTML = SV.names.length ? SV.names.map(n => { const E = Object.values(EMBER).find(e => e.person[0] === n); return `<p><b>${n}</b>${E && E.person[1] ? `<span>${E.person[1]}</span>` : ''}</p>`; }).join('') : '<p class="none">（還是空的）</p>';
  el.onclick = () => el.classList.add('hide'); }
// 路上的事：選一個
function choose(opts) { return new Promise(res => { const el = $('choice'); el.innerHTML = ''; el.classList.remove('hide');
  for (const [i, o] of opts.entries()) { const b = document.createElement('button'); b.innerHTML = `<b>${o.t}</b><small>${o.d}</small>`; b.onclick = e => { e.stopPropagation(); rec(`選擇：${opts.map(x => x.t).join(' / ')} → ${o.t}`); el.classList.add('hide'); smp('page', 0.4, 1.1); res(i); }; el.appendChild(b); } }); }

// ---------- 營火 ----------
const CAMP_PROPS = [['barrel_large', 1.4, 2.6], ['crates_stacked', 7.5, 2.8], ['torch_mounted', 1.2, 5.2], ['torch_mounted', 7.8, 5.0], ['box_large', 1.6, 9.2, 0.8], ['barrel_small_stack', 7.4, 9.3]];
// ---------- 燈芯村・井口廣場 ----------
const W = { x: CX, y: 6.6 * T };
const heardOf = id => SV.names.includes(EMBER[VILLAGERS[id].emb].person[0]);
// 村民站哪、在做什麼（告訴他之後，有的人會換個樣子）
function squareSet() { const t = SV.told, X = x => x * T;
  const npcs = [
    { id: 'rock', x: X(3.0), y: X(4.1), face: Math.PI / 2, anim: ['1H_Melee_Attack_Chop', t.rock ? 0.7 : 0.45] },
    { id: 'mona', x: X(6.0), y: X(4.3), face: Math.PI * 0.6, anim: ['1H_Melee_Attack_Slice_Horizontal', 0.4] },
    { id: 'popo', x: X(3.0), y: X(6.3), face: 0.3, anim: null },
    { id: 'tak', x: X(6.1), y: X(6.3), face: Math.PI * 0.9, anim: ['1H_Ranged_Shoot', 0.3] },
    { id: 'mimi', x: X(3.1), y: X(9.0), face: Math.PI * 0.55, anim: ['Spellcast_Raise', 0.35] },
    t.he ? { id: 'he', x: X(5.6), y: X(8.7), face: -Math.PI / 2, anim: null } : { id: 'he', x: X(5.8), y: X(9.2), face: 0.2, anim: ['1H_Melee_Attack_Stab', 0.4] }].filter(n => !SV.lost[n.id]);
  const props = [['table_medium', 3.0, 4.7], ['keg', 6.7, 3.8], ['crates_stacked', 7.4, 2.9], ['stool', 6.4, 6.4], ['stool', 2.8, 6.5, 0.8], ['barrel_small_stack', 1.6, 3.3], ['torch_mounted', 1.2, 5.6], ['torch_mounted', 7.8, 6.0], ['banner_patternA_red', 4.5, 2.4]];
  if (!t.he) props.push(['barrel_large', 6.5, 9.5, 0.75]);
  if (t.mona) props.push(['stool', 7.2, 4.6, 0.8]);
  if (SV.lost.mona) props.push(['stool', 6.0, 4.3, 0.8], ['candle_triple', 6.3, 4.0, 0.7]); // 酒館前空著的椅子
  if (SV.lost.rock) props.push(['stool', 3.0, 4.1, 0.8], ['candle_triple', 3.3, 3.8, 0.7]); // 麵包攤沒人顧
  const sprouts = []; for (let i = 0; i < 5; i++) sprouts.push([X(2.6 + i * 0.3), X(9.55)]); if (t.mimi) for (let i = 0; i < 5; i++) sprouts.push([X(2.7 + i * 0.3), X(9.9)]);
  return { npcs, props, sprouts, well: W, loud: t.popo ? 1 : 0 }; }
// 點一個村民：這次回來他要說什麼（每次回來最多一段新的）
function nextTalk(id, visit) { const V = VILLAGERS[id];
  if (heardOf(id) && !SV.told[id]) { SV.told[id] = 1; return V.heard; }
  if (SV.told[id] && !SV.after[id] && !visit[id]) { SV.after[id] = 1; visit[id] = 1; return V.after; }
  if (canJoin(id)) { SV.joined[id] = 1; visit[id] = 1; return JOIN[id]; }
  const i = SV.met[id] ?? 0; if (!visit[id] && i < V.talk.length) { SV.met[id] = i + 1; visit[id] = 1; return V.talk[i]; }
  if (SV.met[id] === undefined) SV.met[id] = 0; return [[id, pick(IDLE[id])]]; }
const canJoin = id => JOIN[id] && !SV.joined[id] && !SV.lost[id] && (SV.met[id] ?? 0) >= 2;
// 橘點只給真的發生了的事：下面聽到他家人的名字、他自己說要跟
const hasNew = (id, visit) => (heardOf(id) && !SV.told[id]) || canJoin(id);
async function square(o = {}) {
  setDrone('camp'); let q = [];
  if (o.first) q = DEPART;
  else { if (o.lost) { const f = FORGET.find(x => !SV.forgot.includes(x[1])); if (f) { SV.forgot.push(f[1]); q.push([f[0], f[1], { look: 'down', quiet: 1 }]); } }
    const gone = Object.keys(SV.lost).find(id => !SV.mourned[id]);
    const b = CAMP.find(x => !SV.beats[x.k] && (x.k !== 'wake' || o.lost) && (x.k !== 'bright' || SV.runs >= 3));
    if (gone) { SV.mourned[gone] = 1; q.push(...LOSS[gone]); }
    else if (b) { SV.beats[b.k] = 1; q.push(...b.lines); } else if (SV.cleared) q.push(...pick(CAMP_DONE)); else q.push(...pick(CAMP_SHORT)); }
  save(); await scene({ region: 'hall', ...squareSet(), q, c: { x: CX, y: 7.9 * T }, fire: false, wide: 6.6 });
  // 自由時間：點村民說話，按「下井」出發
  const visit = {};
  for (;;) {
    const tags = {}; for (const id of Object.keys(VILLAGERS)) { if (SV.lost[id]) continue; const met = SV.met[id] !== undefined; tags[id] = { t: met ? VILLAGERS[id].n : '？', d: '', dot: hasNew(id, visit) }; }
    const go = $('goDown'); go.classList.remove('hide');
    const id = await new Promise(res => { fight.village({ c: W, tags }, res); go.onclick = () => { smp('door', 0.5, 1.2); res(null); }; });
    go.classList.add('hide');
    rec(id ? `廣場：找 ${VILLAGERS[id].n}${tags[id].dot ? '（有新的話）' : ''}` : `廣場：下井（還有 ${Object.values(tags).filter(t => t.dot).length} 個人有新的話）`);
    if (!id) { fight.villageOff(); break; }
    const tq = nextTalk(id, visit); save(); await new Promise(res => fight.chat({ id, q: tq }, res));
  }
  // 帶誰下去（有人說要跟的話）
  const can = Object.keys(JOIN).filter(id => SV.joined[id] && !SV.lost[id]);
  if (can.length) { if (!can.includes(SV.party)) SV.party = 'none'; const opts = ['none', ...can]; const i = await choose(opts.map(k => ({ t: PARTY[k][0], d: PARTY[k][1] }))); SV.party = opts[i]; save(); rec(`帶誰：${PARTY[SV.party][0]}`); }
  else SV.party = 'none';
  if (o.first) return 0;
  // 從哪裡出發（阿爾的地圖描到哪）
  const starts = REG.slice(0, SV.reach + 1).map((r, i) => i);
  if (starts.length === 1) return 0;
  const ch = await map({ title: '阿爾的地圖<small>直的是米拉姊的線，歪的是我的</small>', at: -1, nodes: [], region: -1, choices: starts.map(i => 'S' + i), carry: null, start: 1 });
  return +ch.slice(1);
}
async function camp(lost) {
  setDrone('camp'); let q = [];
  if (lost) { const f = FORGET.find(x => !SV.forgot.includes(x[1])); if (f) { SV.forgot.push(f[1]); q.push([f[0], f[1], { look: 'down', quiet: 1 }]); } }
  const b = CAMP.find(x => !SV.beats[x.k]);
  if (SV.cleared) q.push(...pick(CAMP_DONE)); else if (b && SV.returns > 0) { SV.beats[b.k] = 1; q.push(...b.lines); } else q.push(...pick(CAMP_SHORT));
  save(); await scene({ region: 'hall', props: CAMP_PROPS, q, c: { x: CX, y: 7.6 * T } });
  // 從哪裡出發（阿爾的地圖描到哪）
  const starts = REG.slice(0, SV.reach + 1).map((r, i) => i);
  const ch = await map({ title: '阿爾的地圖<small>直的是米拉姊的線，歪的是我的</small>', at: -1, nodes: [], region: -1, choices: starts.map(i => 'S' + i), carry: null, start: 1 });
  return +ch.slice(1);
}

// ---------- 一趟 ----------
async function run(r0) {
  SV.runs++; save();
  let carry = { tr: { gren: [], fia: [], al: [] }, hp: {}, emb: [], team: SV.party && SV.party !== 'none' && !SV.lost[SV.party] ? [...TEAM0, SV.party] : [...TEAM0] }, depth = 0, nodes = [], first = true;
  for (let r = r0; r < 3; r++) {
    const R = REG[r]; if (r > SV.reach) { SV.reach = r; save(); }
    for (let n = 0; n < 3; n++) {
      const at = r * 3 + n, boss = r === 2 && n === 2;
      let kinds = n === 0 ? ['fight'] : n === 2 ? [boss ? 'boss' : 'guard'] : doors(R.k);
      const ch = await map({ title: `${R.n}<small>第 ${n + 1} 段／3</small>`, at, nodes, region: r, choices: kinds, carry });
      nodes[at] = ch;
      if (ch === 'rest') { await restNode(R.k, carry); carry.hp = {}; depth++; continue; }
      if (EVENTS[ch]) { carry = await eventNode(ch, carry); depth++; continue; }
      if (boss) { await scene({ region: 'forge', q: SV.boss ? pick(BOSS_AGAIN) : BOSS_PRE, npc: { x: CX, y: 5.0 * T }, fire: false, c: { x: CX, y: 8.0 * T }, drone: 'gate' }); SV.boss++; save(); }
      const lines = n === 0 && !SV.seen['in_' + R.k] ? (SV.seen['in_' + R.k] = 1, save(), undefined) : [];
      const res = await battle(R.k, ch, depth, carry, { lines: lines === undefined ? fight.placeLines(R.k) : lines, extra: first ? r0 : 0 });
      for (const id of fight.goneOut()) { if (!SV.lost[id]) { SV.lost[id] = 1; rec(`${HERO[id].n}回不來了`); } } syncLost(); save();
      if (res !== 'win') { await waitAgain(); SV.returns++; save(); return 'lose'; }
      if (boss) return 'win';
      const emb = carry.emb; carry = fight.carryOut() || carry; first = false; depth++;
    }
    await regionEnd(r);
  }
}
// 兩扇門：從 戰鬥／強敵／休息／路上的事 裡挑兩個不一樣的
function doors(region) { const ev = Object.keys(EVENTS).find(k => EVENTS[k].region === region && !SV.ev[k] && (!EVENTS[k].need || SV.seen['end_' + EVENTS[k].need]));
  const pool = ['fight', 'elite', 'rest', ...(ev ? [ev, ev] : [])], a = pick(pool); let b = pick(pool); while (b === a) b = pick(pool); return [a, b]; }
const REST_Q = [[['al', '腳、腳好痠……'], ['fia', '才走多遠。'], ['gren', '坐下。喝口水。']], [['fia', '……好安靜。'], ['al', '安靜才可怕……'], ['gren', '我在。睡一下也行。']], [['gren', '傷給我看。'], ['al', '沒、沒事……'], ['fia', '他有事。']]];
async function restNode(region, carry) { await scene({ region, q: pick(REST_Q), carry }); }
// 路上的事：畫面上要看得到那個東西（坐著的人和他的提燈、插在書架上的箭、刻滿名字的牆）
function eventLook(k) {
  if (k === 'lantern') { const L = { x: CX + 0.75 * T, y: 6.95 * T }; return { npc: { x: CX + 1.1 * T, y: 6.6 * T, look: 'sitter', face: Math.PI * 0.75, pose: ['Death_A', 0.3] }, dimLamp: L, lamp: L, extra: [['barrel_small_stack', CX + 2.0 * T, 5.9 * T, 1, 0.6]] }; }
  if (k === 'arrow') return { extra: [['crates_stacked', CX - 1.35 * T, 6.0 * T, 1, 0.3], ['shelf_small_candles', CX + 1.5 * T, 5.8 * T, 1, -0.4]], arrow: { x: CX - 0.95 * T, y: 6.35 * T, h: 0.85 } };
  if (k === 'names') { const pool = REGISTRY.filter(n => SV.names.includes(n)), rest = REGISTRY.filter(n => !SV.names.includes(n)).sort(() => Math.random() - 0.5).slice(0, 18 - Math.min(6, pool.length));
    const all = [...pool.slice(0, 6), ...rest].sort(() => Math.random() - 0.5);
    return { note: `<div class="carve">${all.map(n => `<span class="${SV.names.includes(n) ? 'lit' : ''}" style="transform:rotate(${(Math.random() * 10 - 5).toFixed(1)}deg)">${n}</span>`).join('')}<span class="half">丨一</span></div>` }; }
  return {}; }
async function eventNode(k, carry) { const E = EVENTS[k]; SV.ev[k] = 1; save(); const X = eventLook(k);
  await scene({ region: E.region, q: E.lines, carry, ...X });
  const i = await choose(E.choose), C = E.choose[i];
  const o = await new Promise(res => fight.more({ q: C.lines, embers: C.fx === 'ember' ? 2 : 0, lamp: X.lamp, note: X.note }, res));
  if (C.fx === 'heal') carry.hp = Object.fromEntries(Object.entries(carry.hp).map(([id, h]) => [id, Math.ceil(h + (HERO[id].hp - h) * 0.5)]));
  if (C.fx === 'arrow') carry.emb = [...carry.emb.filter(x => x !== 'arrow'), 'arrow'];
  if (C.fx === 'ember' && o && o.emb) { carry.emb = o.emb; o.picks.forEach(heard); }
  return carry; }
async function regionEnd(r) { const R = REG[r], E = REGION_END[R.k]; if (!E) return; const firstT = !SV.seen['end_' + R.k]; SV.seen['end_' + R.k] = 1; save();
  let note = null;
  if (E.wall) note = `<div class="wall"><b>${E.wall[0]}</b><small>${E.wall[1]}</small></div>`;
  if (E.book) { const hit = REGISTRY.filter(n => SV.names.includes(n)); note = `<div class="book"><h4>點火的人</h4><ol>${REGISTRY.map((n, i) => `<li class="${SV.names.includes(n) ? 'lit' : ''}${n === '杜恩' ? ' dad' : ''}"><i>${i + 1}</i>${n}</li>`).join('')}<li class="blank"><i>47</i><em>下一個是誰？</em></li></ol></div>`;
    var q = firstT ? [...E.lines, ...(hit.length ? E.heard : [])] : E.again; }
  else var q = firstT ? E.lines : E.again;
  await scene({ region: R.k, q, note, fire: false, c: { x: CX, y: 7.8 * T } }); }
async function ending() {
  await scene({ region: 'forge', q: ENDING.map((l, i) => i === 1 ? [l[0], l[1], { ...(l[2] || {}), fade: 1 }] : l), npc: { x: CX, y: 5.5 * T }, fire: false, c: { x: CX, y: 8.0 * T }, lamp: { x: CX + 0.4 * T, y: 3.4 * T }, quiet: 1 });
  SV.cleared = 1; save(); on = false; rec('第一章結局');
  await story(['第一章・往下的路', '<small>— 完 —</small>', '<small>門後面的路，下次再走</small>'], { big: 1, slow: 2400 });
}

// ---------- 開始 ----------
async function begin() {
  $('menu').classList.add('hide');
  let r0 = null; if (!SV.started) { await story(OPENING); SV.started = 1; save(); r0 = await square({ first: 1 }); }
  if (EVENTS[Q.get('go')]) { const c = { tr: { gren: [], fia: [], al: [] }, hp: { fia: 20, al: 20, gren: 60 }, emb: [] }; for (;;) await eventNode(Q.get('go'), c); } // 測試用：直接看路上的事
  if (Q.get('go') === 'boss') { const c = { tr: { gren: [], fia: [], al: [] }, hp: {}, emb: (Q.get('emb') || 'pierce,counter,small').split(',') };
    await scene({ region: 'forge', q: BOSS_PRE, npc: { x: CX, y: 5.0 * T }, fire: false, c: { x: CX, y: 8.0 * T }, drone: 'gate' }); const r = await battle('forge', 'boss', 6, c); if (r === 'win') await ending(); else await waitAgain(); } // 測試用：直接打首領
  if (Q.get('go') === 'fight') { const c = { tr: { gren: [], fia: [], al: [] }, hp: {}, emb: [], team: [...TEAM0, ...(Q.get('team') ? [Q.get('team')] : [])] }; const r = await battle('hall', 'fight', 0, c); for (const id of fight.goneOut()) SV.lost[id] = 1; syncLost(); save(); if (r !== 'win') await waitAgain(); } // 測試用：直接打一場
  if (r0 === null) r0 = await square({});
  for (;;) { const res = await run(r0); if (res === 'win') { await ending(); } r0 = await square({ lost: res === 'lose' }); }
}
window.__f1 = fight._t; window.__sv = () => SV;
(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  $('goBtn').innerHTML = SV.started ? `繼續<small>${SV.cleared ? '第一章走完了' : `走過 ${SV.runs} 趟・地圖描到${REG[SV.reach].n}`}</small>` : '開始<small>第一章・往下的路</small>';
  $('reset').classList.toggle('hide', !SV.started);
  $('reset').onclick = () => { if (!confirm('清除進度，從頭開始？')) return; try { localStorage.removeItem(KEY); localStorage.removeItem('ember-g3-seen'); localStorage.removeItem('ember-g3-fia'); } catch (e) { /* 沒差 */ } rec('清除進度'); SV = fresh(); location.reload(); };
  requestAnimationFrame(frame); setDrone('title');
  $('goBtn').onclick = () => { audioInit(); rec(`${SV.started ? '繼續' : '開始'}（走過 ${SV.runs} 趟）・螢幕 ${innerWidth}×${innerHeight}`); begin(); };
  const lb = $('logBtn'); lb.classList.toggle('hide', !count()); lb.textContent = `複製遊玩紀錄（${count()} 筆）`;
  lb.onclick = async () => { const t = dump(); try { await navigator.clipboard.writeText(t); lb.textContent = '已複製，直接貼給我就好'; } catch (e) { const ta = $('logTxt'); ta.value = t; ta.classList.remove('hide'); ta.select(); lb.textContent = '長按上面的字全選、複製'; } };
})();
