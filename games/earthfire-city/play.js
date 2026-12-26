// 你動手做的事。每一件都要別人來：叫人過去、演出來、火才會變大
import { ROOMS, FOLK, COLD } from './data.js';
import { BASKET, DISHES, TASTE, PLAYS, ADLIB, TEA, TEACOLD, DREAMS, BOOKS, LETTERS, TOOLS, BATHS, COLORS, CHAT, FLOWER, WISHES, VERBS, HOWTO, STARNAMES, STARSAY, MOUSE } from './play-data.js';
import { GUESTS } from './guests.js';
import { DECOR, DIDS } from './story.js';
import { pic } from './scene.js';
import { cellX, cellY, toWorld } from './sim.js';

export function makePlay(G) {
  const { view, A, say, ask, askName, panel, banner, tip, bubble, cam, wait, esc } = G, S = () => G.sim, por = id => G.por[id];
  const kind = id => FOLK[id] ? id : 'cold', G0 = id => GUESTS[id], taste = id => G0(id) ? { love: G0(id).love, yes: G0(id).eat[0], ok: G0(id).eat[1] } : TASTE[kind(id)], free = () => S().folk.filter(p => !S().tied(p)), rnd = a => a[Math.random() * a.length | 0];
  const near = (k, z = 1.9, dy = 1.3) => { const c = S().cells[k]; cam(cellX(c), cellY(c) + dy, z, 3.4); return [cellX(c), cellY(c)]; };
  const wishText = w => w.text.replace('{x}', BASKET[w.x]?.name).replace('{y}', S().get(w.y)?.name);
  const wishNote = t => S().wishes.filter(w => w.type === t).map(w => `<p class="want"><img src="${por(w.id)}" alt="">${esc(S().get(w.id)?.name)}：「${esc(wishText(w))}」</p>`).join('');
  const face = p => `<img src="${por(p.id)}" alt=""><span>${esc(p.name)}</span>`;

  // 叫人過來：真的用走的，不是瞬間移動
  async function bring(k, list) {
    const c = S().cells[k], sg = Math.sign(c.s) || -1, all = list.slice(), spare = [[1.75, 1.0, -40, 'idle'], [-1.95, 1.05, 40, 'idle'], [.9, 1.15, 0, 'idle'], [-1.0, 1.2, 0, 'idle']];
    for (const q of S().folk) if (q.cell === k && !list.some(l => l[0] === q) && !S().tied(q)) { const sp = spare.shift(); if (sp) all.push([q, sp]); }
    const go = all.map(([p, sp, pose]) => { p.spot = undefined; S().go(p, k, sp[0], sp[1], { act: 'hold', pose: pose || sp[3], yo: sp[4] || 0, face: sp[2] * (sg > 0 ? -1 : 1), dur: 999 }); return p; });
    const land = p => { p.path = []; p.wx = toWorld(c, p.then.x ?? all.find(a => a[0] === p)[1][0]); p.wy = cellY(c); p.wz = all.find(a => a[0] === p)[1][1]; p.act = 'hold'; p.pose = p.then.pose; p.yo = p.then.yo; p.face = p.then.face; };
    const left = new Set(go), t0 = performance.now(); let last = t0;
    await new Promise(r => { const f = () => { const now = performance.now(), dt = Math.min(.1, (now - last) / 1000) * 3.4 * G.speed; last = now; for (const p of left) if (S().move(p, dt) || now - t0 > 6000) { land(p); left.delete(p); } left.size ? setTimeout(f, 30) : r(); }; f(); });
    return () => { for (const p of go) if (p.act === 'hold') { p.act = 'idle'; p.pose = 'idle'; p.yo = 0; p.until = S().t + .5 + Math.random() * 2; } };
  }
  // 選一個人、選幾樣東西
  const who = (title, sub, list = free()) => ask(`<h2>${title}</h2><p>${sub}</p><div class="pp">${list.map(p => `<button data-v="${p.id}">${face(p)}</button>`).join('')}</div>`, true);
  const many = (title, sub, items, n, go, live) => panel(`<h2>${title}</h2><div class="sub">${sub}</div><div class="pp">${items.map(i => `<button data-p="${i.v}" aria-pressed="false"><img src="${i.img}" alt=""><span>${esc(i.name)}</span>${i.small ? `<small>${i.small}</small>` : ''}</button>`).join('')}</div><p class="live"></p><button class="btn go" style="width:100%" data-ok disabled>${go}</button>`, true, (e, done, el) => {
    const on = [...el.querySelectorAll('[aria-pressed=true]')], b = e.target.closest('[data-p]'); if (e.target.closest('[data-ok]')) return done(el.picked);
    if (!b) return; A.sfx('tap'); el.picked = (el.picked || []).filter(x => x !== b.dataset.p); if (b.getAttribute('aria-pressed') !== 'true') el.picked.push(b.dataset.p); if (el.picked.length > n) el.picked.shift();
    for (const q of el.querySelectorAll('[data-p]')) q.setAttribute('aria-pressed', el.picked.includes(q.dataset.p)); el.querySelector('[data-ok]').disabled = el.picked.length !== n; if (live) el.querySelector('.live').textContent = live(el.picked);
  });
  const stockOf = (flour) => Object.keys(BASKET).filter(i => (flour && i === 'flour') || S().basket[i] > 0 && i !== 'flour').map(i => ({ v: i, img: G.por['i_' + i], name: BASKET[i].name, small: i === 'flour' ? '一直都有' : '有 ' + S().basket[i] }));
  const pay = (k, n) => { const c = S().cells[k]; S().fire += n; G.gain(cellX(c), cellY(c) + 1.2, n); };

  const V = {
    async kitchen(k) {
      const v = await many('今天煮什麼？', `<p>挑兩樣丟進鍋子。煮過 ${S().dishes.length} 種，總共 ${Object.keys(DISHES).length} 種。</p>${wishNote('dish')}`, stockOf(true), 2, '下鍋', p => p.length < 2 ? '' : S().dishes.includes(p.slice().sort().join('+')) ? DISHES[p.slice().sort().join('+')][0] : '沒煮過的組合！'); if (!v) return;
      const [x, y] = near(k), ck = S().get('aqie'), off = await bring(k, [[ck && !S().tied(ck) ? ck : free()[0], ROOMS.kitchen.spots[0], 'cook']]); A.sfx('stir'); view.sparks(x, y + 1.2, .6, 6); await wait(1.3);
      const f0 = S().fire, d = S().cook(...v); G.gain(x, y + 1.2, S().fire - f0); A.sfx(d.fresh ? 'combo' : 'gift'); banner(d.name, d.desc, 2.6); await wait(2.4); off();
      const id = await who(`${d.name}，端給誰？`, d.fresh ? '第一次煮出來的味道。' : '還是熱的。'); if (!id) return; const p = S().get(id), love = d.id.split('+').includes(taste(id).love); G.follow = id; view.slow = 4; p.mood = Math.min(1, p.mood + (love ? .4 : .2)); const pp = p.pose; p.pose = 'eat'; await wait(.9);
      await say([[id, taste(id)[love ? 'yes' : 'ok']]]); p.pose = pp; G.follow = null; if (love) { S().fire += 3; const P = view.actors[id].g.position; G.gain(P.x, P.y + 1, 3); } S().grant('dish', [id], d.id);
    },
    async stage(k) {
      const n = await ask(`<h2>今天演什麼？</h2>${wishNote('play')}<div class="cards">${PLAYS.map((p, i) => `<button class="btn" data-v="${i}"><span>${p.name}<small>${p.a}，和${p.b}</small></span></button>`).join('')}</div>`, true); if (n === '') return; const P = PLAYS[n];
      const c = await many('誰來演？', `<p>先選${P.a}，再選${P.b}。</p>`, free().map(p => ({ v: p.id, img: por(p.id), name: p.name })), 2, '開演', p => p.map((id, i) => `${i ? P.b : P.a}：${S().get(id).name}`).join('，')); if (!c) return;
      const [a, b] = c.map(i => S().get(i)), seats = [[1.35, .45, -60, 'sit', .3], [-1.6, 1.0, 160, 'idle'], [.5, 1.1, 180, 'idle']]; near(k); const crowd = free().filter(p => p !== a && p !== b).slice(0, 3);
      const off = await bring(k, [[a, [-1.1, -.45, 55, 'idle', .34]], [b, [.15, -.45, -55, 'idle', .34]], ...crowd.map((p, i) => [p, seats[i]])]); A.sfx('light'); banner(P.name, `${esc(a.name)}、${esc(b.name)} 主演`, 2.2); await wait(2);
      const L = P.lines.map(([r, t]) => [r === 'A' ? a.id : b.id, t]), who2 = rnd([a, b]); L.splice(2, 0, [who2.id, ADLIB[kind(who2.id)]]); a.pose = b.pose = 'cheer'; await say(L.slice(0, 3)); a.pose = 'dance'; b.pose = 'gaze'; await say(L.slice(3)); a.pose = b.pose = 'bow'; crowd.forEach(p => p.pose = 'cheer'); A.sfx('combo'); banner('掌聲', crowd.length ? '有人站起來拍手' : '沒有觀眾。他們自己拍', 2); for (const p of [a, b, ...crowd]) p.mood = Math.min(1, p.mood + .2);
      pay(k, 5 + crowd.length); await wait(2); off(); S().used('stage', 60); S().grant('play', c);
    },
    async tea(k) {
      const v = await many('請哪兩個人喝茶？', `<p>只有兩個人的時候，才說得出口的話。</p>${wishNote('tea')}`, free().map(p => ({ v: p.id, img: por(p.id), name: p.name })), 2, '倒茶'); if (!v) return; near(k, 2.2); const off = await bring(k, v.map((id, i) => [S().get(id), ROOMS.tea.spots[i], 'tea']));
      const key = v.slice().sort().join('+'), L = TEA[key], cold = v.find(i => !FOLK[i]), other = v.find(i => i !== cold), pal = !S().friends.some(f => f.slice().sort().join('+') === key); A.sfx('page'); await say(v.some(G0) ? S().bondUp(...v) : L || TEACOLD.map(([r, t]) => [r === 'A' ? cold : other, t]));
      if (pal) { S().friends.push(v); A.sfx('combo'); banner('變成好朋友了', '以後他們會自己去找對方', 2.4); } pay(k, pal ? 7 : 3); await wait(pal ? 1.8 : .4); off(); S().used('tea', 45); S().grant('tea', v);
    },
    async star(k) {
      const pts = []; for (let i = 0; i < 300 && pts.length < 10; i++) { const p = [.08 + Math.random() * .84, .09 + Math.random() * .82]; if (pts.every(q => Math.hypot(q[0] - p[0], (q[1] - p[1]) * .8) > .21)) pts.push(p); }
      const W = 340, H = 270; let last = null, lines = []; const d = await panel(`<h2>今天的星星</h2><p>用手指把它們連起來，看看像什麼。</p><svg class="pad" viewBox="0 0 ${W} ${H}"><g></g>${pts.map(p => `<circle cx="${p[0] * W}" cy="${p[1] * H}" r="4.500"/>`).join('')}</svg><div class="row"><button class="btn" data-r>重畫</button><button class="btn go" data-ok disabled>就是這個</button></div>`, true, (e, done, el) => { if (e.target.closest('[data-ok]')) done(true); if (e.target.closest('[data-r]')) { last = null; lines = []; el.draw(); } }, el => {
        const svg = el.querySelector('svg'); el.draw = () => { svg.querySelector('g').innerHTML = lines.map(([a, b]) => `<line x1="${pts[a][0] * W}" y1="${pts[a][1] * H}" x2="${pts[b][0] * W}" y2="${pts[b][1] * H}"/>`).join(''); svg.querySelectorAll('circle').forEach((c, i) => c.classList.toggle('on', i === last || lines.some(l => l.includes(i)))); el.querySelector('[data-ok]').disabled = lines.length < 2; };
        const at = e => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; let b = -1, bd = e.type === 'pointerdown' ? .11 : .06; pts.forEach((p, i) => { const q = Math.hypot(p[0] - x, (p[1] - y) * .8); if (q < bd) { bd = q; b = i; } }); if (b < 0 || b === last) return; if (last !== null && !lines.some(l => l.includes(b) && l.includes(last))) lines.push([last, b]); last = b; A.sfx('spark'); el.draw(); };
        let dn = 0; svg.onpointerdown = e => { dn = 1; try { svg.setPointerCapture(e.pointerId); } catch { } at(e); }; svg.onpointermove = e => dn && at(e); svg.onpointerup = svg.onpointercancel = () => dn = 0;
      }); if (!d) return;
      const nm = await askName('它叫什麼？', '以後大家抬頭，都會這樣叫它。', STARNAMES[S().stars.length % STARNAMES.length], STARNAMES.slice(0, 6)); S().stars.push({ pts, lines, name: nm }); view.constellations(S().stars); A.sfx('combo'); cam([-3, 3.2, 0][(Math.min(3, S().stars.length) - 1) % 3], 9.2, 1.25, 2); banner(esc(nm), '掛上去了', 2.6); await wait(2.6);
      const p = rnd(free().filter(p => STARSAY[p.id])); if (p) await say([[p.id, STARSAY[p.id].replace('{x}', nm)]]); near(k, 1.2); pay(k, 7); S().used('star', 70);
    },
    async tailor(k) {
      const id = await who('幫誰染衣服？', `想換什麼顏色都可以。${wishNote('color')}`); if (!id) return; const p = S().get(id), a = view.actors[id], old = S().cloth[id]; near(k, 2.4); const off = await bring(k, [[p, [.3, .9, 0, 'idle']]]); p.face = 0;
      const h = await panel(`<h2>${esc(p.name)}要什麼顏色？</h2><p>點一下就先試給你看。</p><div class="sw">${COLORS.map(([n, c]) => `<button data-c="${c}" style="--c:${c}" aria-label="${n}"><i></i>${n}</button>`).join('')}</div><button class="btn go" style="width:100%" data-ok disabled>就這個顏色</button>`, true, (e, done, el) => { const b = e.target.closest('[data-c]'); if (b) { el.c = b.dataset.c; a.dye(el.c); A.sfx('pop'); p.pose = 'cheer'; el.querySelectorAll('[data-c]').forEach(q => q.classList.toggle('on', q === b)); el.querySelector('[data-ok]').disabled = false; } if (e.target.closest('[data-ok]')) done(el.c); });
      if (!h) { G.redress(id, old); off(); return; } S().cloth[id] = h; G.redress(id, h); p.mood = 1; view.sparks(view.actors[id].g.position.x, cellY(S().cells[k]) + 1, 1, 10); A.sfx('gift'); await wait(.9); pay(k, 4); off(); S().used('tailor', 40); S().grant('color', [id]);
    },
    async forge(k) {
      const L = Object.keys(TOOLS).filter(t => !S().tools.includes(t)), ok = S().fire >= 12, t = await ask(`<h2>打一把工具</h2><p>爐子要吃 12 格火。做好就一直都在。</p><div class="cards">${L.map(t => `<button class="btn" data-v="${t}" ${ok ? '' : 'disabled'}><span>${TOOLS[t][0]}<small>${TOOLS[t][1]}</small></span></button>`).join('')}</div>${ok ? '' : `<p style="margin-top:8px">火還差 ${Math.ceil(12 - S().fire)}。</p>`}`, true); if (!t) return;
      S().fire -= 12; G.shown = S().fire; near(k, 2.1); const s = S().get('laoshi'), off = await bring(k, [[s && !S().tied(s) ? s : free()[0], ROOMS.forge.spots[0], 'hammer']]); await wait(2.6); S().tools.push(t); A.sfx('combo'); banner(TOOLS[t][0], TOOLS[t][1], 2.8); await wait(2.4); off(); S().used('forge', 50);
    },
    async library(k) { near(k, 1.7); const m = S().get('momo'), off = m && !S().tied(m) ? await bring(k, [[m, ROOMS.library.spots[1], 'read']]) : () => 0, [t, x] = BOOKS[S().books++ % BOOKS.length]; A.sfx('page'); await ask(`<div class="page"><b>${t}</b><p>${x}</p></div><button class="btn go" style="width:100%" data-v="1">闔上</button>`); pay(k, 4); off(); S().used('library', 50); },
    async bath(k) {
      const v = await ask(`<h2>要在水裡加什麼？</h2><p>什麼都可以。後果自負。</p><div class="pp">${stockOf(false).map(i => `<button data-v="${i.v}"><img src="${i.img}" alt=""><span>${i.name}</span><small>${i.small}</small></button>`).join('')}</div>`, true); if (!v) return; S().basket[v]--; const [n, col, l] = BATHS[v], [x, y] = near(k, 2.1), a = S().get(l[0]), o = free().filter(p => p !== a), two = [a && !S().tied(a) ? a : null, ...o].filter(Boolean).slice(0, 2);
      const off = await bring(k, two.map((p, i) => [p, ROOMS.bath.spots[i], 'soak'])); A.sfx('splash'); view.tint(k, col); view.sparks(x, y + 1.1, .4, 8); banner(n, '', 2); await wait(1.5); await say(S().get(l[0]) ? [l] : [[two[0].id, '好香。可是有點怪。可是好香。']]); two.forEach(p => p.mood = 1); pay(k, 6); off(); two.forEach(p => { p.act = 'bath'; p.pose = 'soak'; p.yo = .33; p.until = S().t + 8; }); S().used('bath', 45);
    },
    async bedroom(k) { const id = await who('看誰的夢？', `他要先睡著。${wishNote('dream')}`); if (!id) return; near(k, 2.1); const p = S().get(id), off = await bring(k, [[p, ROOMS.bedroom.spots[0], 'sleep']]); await wait(1.6); A.sfx('light'); const D = G0(id)?.dream || DREAMS[kind(id)], n = S().chats['d' + id] = (S().chats['d' + id] ?? -1) + 1; view.dim = .5; await say([['*', `${p.name}${D[n % D.length]}`]]); view.dim = undefined; pay(k, 5); off(); S().used('bedroom', 45); S().grant('dream', [id]); },
    async toys(k) { const c = S().cells[k], b = [-2, -1, 1, 2].filter(s => S().cells[`${c.f}:${s}`]?.state === 'built'), side = Math.sign(c.s), xs = b.filter(s => Math.abs(s) === 1 || b.includes(Math.sign(s))).map(s => cellX(S().cells[`${c.f}:${s}`])); mouse = { y: cellY(c), x: cellX(c), a: Math.min(...xs) - 1.8, b: Math.max(...xs) + 1.8, d: -side, end: view.time + 15, k }; near(k, xs.length > 1 ? 1.1 : 1.6); A.sfx('squeak'); tip('發條老鼠跑掉了！點它，把它抓回來', 8); S().used('toys', 45); },
    async post(k) { const v = await ask(`<h2>寫一封信</h2><p>不知道要寄給誰，所以寄給看到的人。</p><div class="cards">${LETTERS.send.map((t, i) => `<button class="btn" data-v="${i}"><span>「${t}」</span></button>`).join('')}</div>`, true); if (v === '') return; near(k, 1.6); A.sfx('page'); S().mail = { at: S().t + 40, n: S().letters }; banner('寄出去了', '信從最底下的門縫滑出去', 2.4); await wait(2); pay(k, 3); S().used('post', 30); },
    async lookout(k) { near(k, 1.5); A.sfx('bell'); await wait(1.6); cam(0, .9, 1.15, 2.4); let n = 0; for (const p of free()) { S().choose(p, '0:0'); n++; } tip('大家聽到鐘聲，都跑回來了', 5); pay(k, n); S().used('lookout', 70); },
    async windmill(k) { near(k, 1.4, 2); A.sfx('wind'); view.rooms[k].spin = 13; await wait(1.4); pay(k, 5); S().used('windmill', 40); if (S().trees.length) tip('風把火吹旺了一點', 4); },
    async tree(k) { const [x, y] = near(k, 1.25, 2.8); A.sfx('rustle'); view.leaves(x, y); await wait(.9); const g = [0, 1, 2].map(() => rnd(['mush', 'egg', 'jam', 'flower', 'fish'])); for (const i of g) { S().basket[i]++; } A.sfx('pop'); banner('掉下來了', g.map(i => BASKET[i].name).join('、'), 2.4); await wait(1.5); pay(k, 3); S().used('tree', 45); },
  };
  V.market = async k => { // 三樣食材換一件擺飾
    const all = Object.keys(BASKET).filter(i => i !== 'flour'), L = DIDS.slice().sort(() => Math.random() - .5).sort((a, b) => (S().own[a] || 0) - (S().own[b] || 0)).slice(0, 4), v = await ask(`<h2>換一樣擺飾</h2><p>三樣食材換一樣。籃子裡有 ${all.reduce((n, i) => n + S().basket[i], 0)} 樣。</p><div class="pp">${L.map(i => `<button data-v="${i}">${pic(i)}<span>${DECOR[i].name}</span></button>`).join('')}</div>`, true); if (!v) return;
    for (let n = 0; n < 3; n++) S().basket[all.sort((a, b) => S().basket[b] - S().basket[a])[0]]--; const [x, y] = near(k); view.sparks(x, y + 1.2, 1, 12); S().gift(v); S().cool.market = S().t + 12; await wait(.9); };
  let mouse = null;
  const can = r => VERBS[r] && (r !== 'market' || Object.keys(BASKET).reduce((n, i) => n + (i === 'flour' ? 0 : S().basket[i]), 0) > 2) && S().ready(r) && (r !== 'forge' || S().tools.length < Object.keys(TOOLS).length) && (r !== 'post' || !S().mail && S().letters < LETTERS.reply.length) && (!/kitchen|bath/.test(r) || Object.keys(BASKET).some(i => i !== 'flour' && S().basket[i] > 0)) && (!/stage|tea/.test(r) || free().length > 1) && (!/kitchen|bath|bedroom|tailor|forge/.test(r) || free().length > 0);
  const why = r => S().t < (S().cool[r] || 0) ? '大家還在回味，等一下再來' : r === 'market' ? '籃子裡要有三樣食材才能換' : /kitchen|bath/.test(r) ? '籃子是空的。先去採一點東西' : r === 'post' && S().mail ? '信寄出去了，在等回信' : '';
  return {
    can, why, run: (r, k) => V[r](k), wishText, bring,
    async person(id, v) {
      const p = S().get(id), kd = kind(id); G.follow = id; view.slow = 5;
      if (v === 'chat') { const L = G0(id)?.chat || CHAT[kd], n = S().chats[id] = (S().chats[id] ?? -1) + 1; await say([[id, L[n % L.length]]]); if (S().t > (S().cool['c' + id] || 0)) { S().cool['c' + id] = S().t + 30; S().fire += 1; const P = view.actors[id].g.position; G.gain(P.x, P.y + 1, 1); } p.mood = Math.min(1, p.mood + .1); }
      if (v === 'flower') { S().basket.flower--; A.sfx('gift'); p.mood = 1; await say([[id, G0(id)?.flower || FLOWER[kd]]]); S().fire += 3; const P = view.actors[id].g.position; G.gain(P.x, P.y + 1, 3); S().grant('flower', [id]); } G.follow = null;
    },
    wishBox: id => S().wishes.filter(w => w.id === id).map(w => `<p class="want big">${esc(wishText(w))}<small>${HOWTO[w.type]}</small></p>`).join(''),
    done: w => WISHES[w.type].done,
    async mail() { const n = S().mail.n, k = S().keyOf('post'); if (k) near(k, 1.6); A.sfx('page'); await wait(.6); await say([['*', n ? '門縫底下又有一封回信。' : '門縫底下，滑進來一封信。真的有人回。'], ['*', LETTERS.reply[n]]]); S().mail = null; S().letters++; if (k) pay(k, 5); },
    mouse(dt) { const m = mouse, o = view.mouse; o.visible = !!m; if (!m) return; m.x += m.d * dt * 2.3; if (m.x < m.a || m.x > m.b || Math.random() < dt * .35) { m.d = m.x < m.a ? 1 : m.x > m.b ? -1 : -m.d; } if (Math.random() < dt * .6) A.sfx('squeak'); o.position.set(m.x, m.y + Math.abs(Math.sin(view.time * 16)) * .06, 1.2); o.scale.set(m.d * 1.3, 1.3, 1.3); if (view.time > m.end) { mouse = null; tip('發條走完了，它自己停在牆角', 4); S().fire += 2; G.gain(m.x, m.y + .4, 2); } else if (Math.random() < dt * .25) { const q = free().filter(p => Math.abs(p.wy - m.y) < .5 && p.act !== 'move'); if (q.length) bubble(rnd(q).id, MOUSE[1 + (Math.random() * 2 | 0)]); } },
    grab(x, y) { if (!mouse) return false; const [a, b] = view.screen(mouse.x, mouse.y + .2, 1.2); if (Math.hypot(a - x, b - y) > 46) return false; const m = mouse; mouse = null; A.sfx('gift'); view.sparks(m.x, m.y + .4, 1.2, 10); S().fire += 7; G.gain(m.x, m.y + .4, 7); const p = S().get('xiaoman'); if (p) bubble(p.id, MOUSE[0]); return true; },
  };
}
