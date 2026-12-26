// 不用說的部分：開場從門走回火堆的腳印、山羊想起來的三件事、自己佈置房間
import * as T from './vendor/three.bundle.js';
import { FH, GATE, cellX, cellY } from './sim.js';
import { ROOMS, HOMES, LAND } from './data.js';
import { DECOR, DIDS, TAGS, FAMS, DECOSAY } from './story.js';
const PI = Math.PI, $ = q => document.querySelector(q), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 擺飾的小圖都在同一張 assets/decor.png 裡，一排七個
export const pic = id => { const n = DECOR[id].n; return `<i class="dp" style="background-position:${(n % 7) / 6 * 100}% ${(n / 7 | 0) / 3 * 100}%" role="img" aria-label="${DECOR[id].name}"></i>`; };

export function makeScene(G) {
  const { view, A, say, ask, tip, banner, cam, wait, walk, esc } = G, S = () => G.sim;
  let skip = false; const beat = async s => { for (let t = 0; t < s && !skip; t += .1) await wait(.1); };

  // ── 開場：腳印從最底下的門，一路走到睡著的山羊 ──
  function hoof() { if (hoof.t) return hoof.t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(32 + s * 11, 32, 8, 20, s * .16, 0, 7); g.fill(); } return hoof.t = new T.CanvasTexture(c); }
  async function prologue() {
    const y = -GATE * FH, sc = view.scene, late = new Promise(r => setTimeout(() => r(0), 7000)); if (!await Promise.race([Promise.all([view.need('gate'), view.need('door')]).then(() => 1), late])) return;
    skip = false; const stop = () => { skip = true; }; view.canvas.addEventListener('pointerup', stop); view.canvas.style.pointerEvents = 'auto';
    await view.place('6:0', 'gate', 0, y, false); const L = []; for (const s of [-1, 1]) { const o = await view.place('door' + s, 'door', s * 1.5, y, false); o.m.position.z = -1.05; if (s > 0) o.m.scale.x = -1; L.push(o); }
    const wall = view.patches['6:0']; wall.visible = false; for (const o of [view.rooms['6:0'], ...L]) o.v = .8; Object.assign(view.c, { x: 0, y: y + 1.3, z: 1.5 }); view.slow = 1; view.look(0, y + 1.25, 1.75); $('#fade').style.opacity = 0;
    await beat(1.1); A.sfx('knock'); await beat(1.9); A.sfx('knock'); await beat(1.2);
    const mt = new T.MeshBasicMaterial({ map: hoof(), color: '#ffcf6b', transparent: true, depthWrite: false, opacity: 0 }), geo = new T.PlaneGeometry(.34, .34), prints = [], put = (x, y, z, flat, turn = 0) => { const m = new T.Mesh(geo, mt.clone()); m.position.set(x, y, z); if (flat) { m.rotation.set(-PI / 2, 0, turn); m.scale.set(1.5, 2.6, 1); } else m.rotation.z = turn; m.renderOrder = 4; sc.add(m); prints.push(m); return m; };
    const step = m => { let t = 0; const w = dt => { t += dt; m.material.opacity = Math.min(1, t * 5) * (t < 2 ? 1 : Math.max(.25, 1 - (t - 2) * .4)); if (t > 4 || !m.parent) w.done = true; }; G.walk(w); };
    for (let i = 0; i < 5; i++) { step(put(i % 2 ? .2 : -.2, y + .06, -.5 + i * .42, true)); A.sfx('step'); await beat(.24); }
    view.slow = 1.5; const N = 22; for (let i = 0; i < N && !skip; i++) { const h = y + 3 + i * (-y - 3) / N; step(put(i % 2 ? .2 : -.2, h, 1.95, false)); if (i % 2) A.sfx('step'); view.look(0, h + 1.2, 1.25); await beat(.13); }
    view.slow = 2.2; cam(.5, .9, 1.9, 2.2); for (let i = 0; i < 4 && !skip; i++) { step(put(.12 + i * .24, .06, 1.25 + (i % 2) * .16, true, -PI / 2)); A.sfx('step'); await beat(.22); }
    if (!skip) { view.sparks(1.05, .85, 1.35, 5, -1); A.sfx('light'); await beat(1.1); }
    view.canvas.removeEventListener('pointerup', stop); for (const m of prints) { sc.remove(m); m.material.dispose(); } for (const k of ['6:0', 'door-1', 'door1']) { sc.remove(view.rooms[k].m); delete view.rooms[k]; } wall.visible = true;
  }

  // ── 山羊想起來的事：沒有字，看得懂就好 ──
  const GHOST = ['#e8b46a', '#e88aa0', '#8fd0b0', '#8ab4e8', '#e0d08a', '#c0a0e0'], old = [];
  const ghost = (i, x, z, pose, yaw = 0) => { const a = view.actor('old' + i, 'cold', { color: GHOST[i % 6], ghost: true }); a.lock = true; a.g.position.set(x, 0, z); a.yaw = yaw; a.ry = yaw; a.pose = pose; old.push('old' + i); return a; };
  // 等玩家點某個東西
  function touch(x, y, z, word) { return new Promise(r => { const e = document.createElement('button'); e.className = 'mk touch'; e.innerHTML = '<i></i>' + (word ? `<span>${word}</span>` : ''); $('#over').append(e); let on = true; const f = () => { if (!on) return; const [a0, b] = view.screen(x, y, z), a = clamp(a0, 58, innerWidth - 58); e.style.transform = `translate(${a}px,${b}px) translate(-50%,-50%)`; requestAnimationFrame(f); }; f(); if (new URLSearchParams(location.search).get('auto')) setTimeout(() => e.click(), 200); e.onclick = () => { on = false; e.remove(); A.sfx('tap'); r(); }; }); }
  async function memory() {
    const n = S().mem, goat = view.actors.goat, hidden = Object.values(view.actors).filter(a => a !== goat), at = goat.g.position.clone(), yaw = goat.yaw; cam(goat.g.position.x, .9, 2.6, 3); tip('', 0); A.sfx('light'); view.sparks(at.x, 1.3, 1.3, 8, 1); goat.pose = 'gaze'; await wait(1.1);
    $('#fade').classList.add('past'); $('#fade').style.opacity = 1; await wait(1.1); for (const a of hidden) a.g.visible = false; const past = v => view.ring(goat, v); view.only = '0:0'; for (const k in view.rooms) if (k !== '0:0') view.rooms[k].v = .03; for (const k in view.deco) for (const o of view.deco[k]) o.m.visible = false; document.body.classList.add('past'); goat.lock = true; goat.mood = null;
    if (n === 0) { // 他也是從外面走進來的
      const P = [[-2.1, .75, 1.2], [-1.35, 1.05, .8], [-.75, -.25, .4], [.75, -.25, -.4], [1.35, 1.05, -.8], [2.1, .75, -1.2]].map(([x, z, y], i) => ghost(i, x, z, 'warm', y)); past(false); goat.g.scale.setScalar(.62); goat.g.position.set(4.3, 0, .8); goat.yaw = goat.ry = -1.4; goat.pose = 'shiver'; view.fireMul = .8;
      Object.assign(view.c, { x: 1.6, y: 1, z: 1.75 }); cam(1.9, .9, 1.65, 2, 0); $('#fade').style.opacity = 0; await wait(1.8); await touch(4.3, .55, .8, '他站得好遠'); await walk(goat, [[3.3, 0, .95]], .9); goat.yaw = -1.4; goat.pose = 'scared'; P[5].yaw = 1.3; P[5].pose = 'peek'; await wait(1.1); goat.pose = 'shiver'; await touch(3.3, .55, .95, '再近一點');
      const mv = [walk(P[5], [[1.55, 0, .35]], .9), walk(P[4], [[.95, 0, 1.2]], .9)]; await walk(goat, [[2.35, 0, .95]], .8); await Promise.all(mv); P[5].pose = 'warm'; P[5].yaw = -1; P[4].pose = 'warm'; P[4].yaw = -.5; goat.yaw = -1.2; goat.pose = 'warm'; view.fireMul = 1.25; A.sfx('combo'); view.sparks(0, 1.2, .8, 14, 1); await wait(1); goat.mood = 'happy'; P.forEach(a => a.pose = 'cheer'); await wait(2.2);
    } else if (n === 1) { // 大家睡著的時候，是他在顧火
      const P = [[-3.4, .75], [-2.5, .95], [-1.6, .75], [1.9, .8], [2.8, .95], [3.7, .75]].map(([x, z], i) => ghost(i, x, z, 'sleep')); past(false); goat.g.scale.setScalar(.8); goat.g.position.set(.95, 0, 1.0); goat.yaw = goat.ry = -.9; goat.pose = 'idle'; view.fireMul = .32;
      Object.assign(view.c, { x: 0, y: 1, z: 1.4 }); cam(0, .9, 1.55, 2, 0); $('#fade').style.opacity = 0; await wait(1.9);
      for (let i = 0; i < 3; i++) { await touch(0, .75, .8, ['火快熄了', '再一根', '再一根'][i]); goat.pose = 'feed'; A.sfx('stir'); await wait(.5); view.sparks(0, .9, .8, 8, 1); A.sfx('light'); view.fireMul = [.6, .9, 1.25][i]; await wait(.7); goat.pose = 'idle'; }
      await wait(.6); P[2].pose = 'yawn'; await wait(1.1); await walk(P[2], [[-.95, 0, 1.1], [.35, 0, 1.45]], 1); P[2].yaw = 1.1; P[2].pose = 'bow'; await wait(.9); past(true); A.sfx('gift'); view.sparks(.95, .75, 1.3, 14); goat.mood = 'ooh'; goat.yaw = 0; await wait(1.2); goat.mood = 'happy'; P.forEach(a => a.pose = 'cheer'); A.sfx('combo'); await wait(2.4);
    } else { // 人越來越多，火只有一堆
      for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, r = i / 2 | 0; ghost(i, s * (.95 + r * .52), .35 + (r % 3) * .38, r < 2 ? 'warm' : 'shiver', -s * 1); } past(true); goat.g.scale.setScalar(1); goat.g.position.set(.1, 0, 1.55); goat.yaw = goat.ry = PI; goat.pose = 'gaze'; view.fireMul = .4;
      Object.assign(view.c, { x: 0, y: 1, z: 1.35 }); cam(0, .9, 1.35, 2, 0); $('#fade').style.opacity = 0; await wait(2); for (let i = 14; i < 17; i++) { const a = ghost(i, 0, -.62, 'shiver'); a.g.position.y = -2.4; walk(a, [[0, 0, -.62], [(i - 15) * .5, 0, -.1]], 1.6).then(() => { a.pose = 'shiver'; a.yaw = 0; }); await wait(.5); } view.fireMul = .22; A.sfx('out'); await wait(1.6);
      await touch(.1, .8, 1.55, '他看著火'); goat.yaw = 0; await wait(1.4); goat.yaw = -2; await touch(.1, .8, 1.55, '他站起來了'); cam(0, .2, 1.7, 1.4, 0); await walk(goat, [[-.8, 0, 1.2], [-.7, 0, -.1], [0, 0, -.62], [0, -2.9, -.62]], 1.5); $('#fade').style.opacity = 1; await wait(1.5); A.sfx('gate'); await wait(2.6); A.sfx('knock'); await wait(1.8);
      for (const id of old) view.actors[id].g.visible = false; goat.g.position.set(1.05, 0, 1.08); goat.yaw = goat.ry = -.3; goat.pose = 'sleep'; view.fireMul = .5; cam(.4, .9, 1.9, 2, 0); $('#fade').style.opacity = 0; A.sfx('knock'); await wait(3.4);
    }
    $('#fade').style.opacity = 1; await wait(1.2); for (const id of old.splice(0)) view.drop(id); for (const a of hidden) a.g.visible = true; goat.lock = false; goat.mood = null; past(true); goat.g.scale.setScalar(1); goat.g.position.copy(at); goat.yaw = goat.ry = yaw; goat.pose = 'gaze'; view.fireMul = 1; view.only = null; for (const k in view.deco) for (const o of view.deco[k]) o.m.visible = true; document.body.classList.remove('past'); S().mem++; S().memAt = S().t + 45; S().fire += 10; cam(at.x, .9, 2.4, 3); Object.assign(view.c, { x: at.x, y: .9, z: 2.2 }); $('#fade').style.opacity = 0; await wait(.7); G.gain(at.x, 1.1, 10); goat.pose = 'idle'; banner(`山羊想起了一件事`, S().mem < 3 ? `還有 ${3 - S().mem} 件，再等等` : '全部想起來了', 2.6); await wait(1.8); $('#fade').classList.remove('past');
  }
  const memReady = () => S().mem < 3 && S().dug >= [2, 5, 8][S().mem] && S().t > S().memAt;

  // ── 佈置 ──
  const fits = c => c.state === 'built' && c.s && !LAND.includes(c.room); let edit = null;
  const Z = { floor: [-.75, 1.2], rug: [-.5, .9], wall: [-1.3, -1.3], hang: [.35, .35] }, Y = { floor: 0, rug: .012, wall: 1.9, hang: 2.86 };
  async function pickRoom() {
    const L = Object.keys(S().cells).filter(k => fits(S().cells[k])), left = DIDS.reduce((n, i) => n + (S().own[i] || 0), 0); if (!L.length) { await ask('<h2>還沒有房間可以佈置</h2><p>先點亮一間黑房間，再回來。</p><button class="btn go" style="width:100%" data-v="">好</button>'); return; }
    L.sort((a, b) => !!S().cells[a].cosy - !!S().cells[b].cosy || (S().cells[b].fam !== undefined) - (S().cells[a].fam !== undefined) || (S().cells[a].deco?.length || 0) - (S().cells[b].deco?.length || 0));
    const v = await ask(`<h2>佈置哪一間？</h2><p>手上有 ${left} 樣可以擺。每擺一樣，來的人就多留 1 格火，一間最多多 3 格。</p><div class="homes">${L.map(k => { const c = S().cells[k], n = c.deco?.length || 0; return `<button data-v="${k}"><img src="${G.thumb(c.room)}" alt=""><b>${G.roomName(k)}</b><span>${c.fam !== undefined ? `${FAMS[c.fam].name}${c.cosy ? '住得很舒服' : '想要' + S().wants(c).filter(w => !w[1]).map(w => TAGS[w[0]]).join('、')}` : n ? `擺了 ${n} 樣` : '還沒擺東西'}</span></button>`; }).join('')}</div>`, true); if (v) await decorate(v);
  }
  async function decorate(k) {
    const c = S().cells[k], X = cellX(c), YY = cellY(c), had = c.deco?.length || 0; await view.decoReady; cam(X, YY + 1.42, innerWidth < innerHeight ? 2.15 : 1.5, 4, innerWidth < innerHeight ? .1 : .12); G.busy(1); A.sfx('page'); const P = $('#deco'); let sel = null;
    const hook = m => { sel = m; for (const o of view.deco[k] || []) o.on = o === m; draw(); };
    const draw = () => { const w = c.fam !== undefined ? S().wants(c) : null, need = i => w?.some(([t, ok]) => !ok && t === DECOR[i].tag) ? 0 : 1, mine = DIDS.filter(i => S().own[i] > 0).sort((a, b) => need(a) - need(b)); P.innerHTML = `<div class="dt"><b>${sel ? DECOR[sel.d[0]].name : G.roomName(k)}</b><span>${sel ? '用手指移到喜歡的地方' : w ? `${FAMS[c.fam].name}想要：${w.map(([t, ok]) => `<em class="${ok ? 'ok' : ''}">${TAGS[t]}${ok ? ' ✓' : ''}</em>`).join(' ')}` : `${c.deco?.length ? `來的人多留 ${Math.min(3, c.deco.length)} 格火` : '點一樣東西擺進來'}`}</span></div><div class="tray">${mine.length ? mine.map(i => `<button data-d="${i}">${pic(i)}<small>${DECOR[i].name}</small>${S().own[i] > 1 ? `<u>${S().own[i]}</u>` : ''}</button>`).join('') : '<p>手上的都擺出去了。蓋新房間、在房間裡動手，就會再拿到。</p>'}</div><div class="row">${sel ? `${DECOR[sel.d[0]].t === 'wall' ? '' : '<button class="btn" data-a="turn">轉一下</button>'}<button class="btn" data-a="back">收起來</button>` : ''}<button class="btn go" data-a="ok">${sel ? '放這裡' : '佈置好了'}</button></div>`; };
    const hits = (x, y) => { let b = null, bd = 52; for (const o of view.deco[k] || []) { const p = o.m.position, t = DECOR[o.d[0]].t, [a, q] = view.screen(p.x, p.y + (t === 'floor' ? .45 : t === 'hang' ? -.45 : 0), p.z), d = Math.hypot(a - x, q - y); if (d < bd) { bd = d; b = o; } } return b; };
    const move = (o, x, y) => { const t = DECOR[o.d[0]].t, w = DECOR[o.d[0]].w || .35, r = view.rayAt(x, y), O = r.origin, D = r.direction; let px, pz, py = o.d[2]; if (t === 'wall') { const u = (-1.3 - O.z) / D.z; px = O.x + D.x * u; py = clamp(O.y + D.y * u - YY, .6, 2.45); pz = -1.3; } else if (t === 'hang') { const u = (.35 - O.z) / D.z; px = O.x + D.x * u; pz = .35; } else { let u = (YY + .02 - O.y) / D.y; if (!(u > 0) || u > 400) u = (1.2 - O.z) / D.z; px = O.x + D.x * u; pz = clamp(O.z + D.z * u, ...Z[t]); } px = clamp(px - X, -2.08 + w, 2.08 - w); o.d.splice(1, 3, +px.toFixed(2), +py.toFixed(2), +pz.toFixed(2)); view.seat(k, o); };
    await new Promise(done => {
      edit = { down(x, y) { const o = hits(x, y); if (o) { if (o !== sel) { hook(o); A.sfx('pop'); } edit.drag = o; edit.from = [x, y, ...(() => { const p = o.m.position; return view.screen(p.x, p.y, p.z); })()]; } else edit.drag = null; return !!o; }, move(x, y) { if (!edit.drag) return false; const f = edit.from; move(edit.drag, x + f[2] - f[0], y + f[3] - f[1]); return true; }, up(x, y, tap) { if (!edit.drag && tap && sel) { move(sel, x, y); A.sfx('pop'); } edit.drag = null; } };
      P.onclick = e => { const d = e.target.closest('[data-d]'), a = e.target.closest('[data-a]')?.dataset.a, sx = P.querySelector('.tray')?.scrollLeft || 0; if (d) { const id = d.dataset.d, t = DECOR[id].t, n = (c.deco || []).filter(q => DECOR[q[0]].t === t).length, w = DECOR[id].w || .35, q = [id, +clamp([.2, -1.2, 1.35, -.5, .9][n % 5] + rnd(-.1, .1), -2.05 + w, 2.05 - w).toFixed(2), Y[t], t === 'floor' ? .95 : t === 'rug' ? .45 : Z[t][0], 0]; if (S().put(k, q)) { A.sfx('build'); const o = view.addDeco(k, q); view.sparks(X + q[1], YY + q[2] + .4, q[3] + .3, 6); hook(o); } } else if (a === 'turn') { sel.d[4] = (sel.d[4] + 45) % 360; view.seat(k, sel); A.sfx('pop'); } else if (a === 'back') { S().take(k, sel.d); view.dropDeco(k, sel); A.sfx('page'); hook(null); } else if (a === 'ok') { if (sel) { A.sfx('pop'); hook(null); } else done(); } const tr = P.querySelector('.tray'); if (tr) tr.scrollLeft = sx; };
      draw(); P.hidden = false; tip('從下面挑一樣，再用手指移動它', 6);
    });
    P.hidden = true; P.onclick = null; edit = null; tip('', 0); G.busy(-1); const n = c.deco?.length || 0;
    if (c.fam !== undefined && !c.cosy && S().wants(c).every(w => w[1])) { c.cosy = 1; const F = FAMS[c.fam], a = view.actors['crowd' + c.fam]; if (a) a.pose = 'cheer'; A.sfx('combo'); view.sparks(X, YY + 1.5, 1.2, 16); S().fire += 20; G.gain(X, YY + 1.2, 20); await say([['*', `${F.name}：「${F.ty}」`]]); banner(`${F.name}住得很舒服`, '火多了 20 格', 2.4); await wait(1.6); }
    else if (n > had) { const p = S().folk.find(p => p.cell === k && !S().tied(p)) || S().folk.find(p => !S().tied(p)); if (p) { A.sfx('gift'); S().choose(p, k); p.say = DECOSAY[Math.random() * DECOSAY.length | 0]; G.bubble(p.id, p.say); } tip(`${G.roomName(k)}有 ${n} 樣擺飾，來的人每次多留 ${Math.min(3, n)} 格火`, 7); }
    G.over(YY + 2, 3, Math.abs(c.s) > 1 ? X * .5 : 0);
  }
  return { prologue, memory, memReady, pickRoom, decorate, get edit() { return edit; }, HOMES };
}
