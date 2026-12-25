// 第一章完整版：戰鬥（他們自己判斷、你喊人）＋打完的慢時間（聊天、撿餘燼）＋劇情的場景（營火、區域盡頭、首領前後）。路線和存檔在 main.js。
// 位置全由規則決定：他們自己走、自己躲、自己擋。畫面只負責讓你看懂他們在想什麼（動作＋一句話）。
import { rec } from './log.js?v=story';
import { THREE, $, S, U, rand, pick, clamp, CLIPS, Char, buildArena, addProp, setTheme, teleFx, dropFx, ringFx, burst, flash, floatT, smp, voice, duck, setDrone, musBeat, musSing, camUpdate, project, scene, cam, camera, hemi, ownMesh } from './engine.js?v=story';
import { T, CX, COVER, VENTS, VENT, LEVELS, HERO, newGame, remember, step, use, canUse, snipeTarget, liveE, liveP, SKILL, FOE, E_MAX, WEAK, HABIT, EMBER, offer, addEmber, costOf, callOf, SLAM, BREAK, downOf, VIL, MODE, burnOf, burnOut, onBeat, BEAT, NAMED, SK, decide, LAMP, lit, PLAY, playGuard, playDash, callFire, kidRoll, STORY } from './rules.js?v=story';
import { BOSS_TALK, REGISTRY } from './story.js?v=story';
const BT = () => BOSS_TALK[MODE.ch];

const Q = new URLSearchParams(location.search), CAM = { p: +Q.get('cp') || 48, d: +Q.get('cd') || 23, y: +Q.get('cy') || 8.0, w: +Q.get('cw') || 3.3 };
const LOOK1 = { gren: { model: 'npc', w: 'h_axe_1handed', sh: 'w_shield_large_a', col: '#ffcf6b', n: '葛倫', sc: 1.2 }, fia: { model: 'h_rogue', w: 'h_crossbow', col: '#9fe08a', n: '菲雅', sc: 0.95 }, al: { model: 'h_mage', w: 'h_staff', col: '#ff9a5a', n: '阿爾', sc: 0.9 },
  mona: { model: 'h_barb', w: 'h_dagger', sh: 'h_shield_round', col: '#ff8a7a', n: '莫娜', sc: 0.95, tint: 0xff8a7a, melee: 1 }, rock: { model: 'h_barb', col: '#e8c890', n: '洛克', sc: 1.0, tint: 0xffe0c0, melee: 1 } };
const GREN = LOOK1.gren, MONA1 = { model: 'h_rogue', w: 'h_axe_1handed', sh: 'h_shield_round', col: '#ff8a7a', n: '莫娜', sc: 1.08, hide: ['Rogue_Cape'], hue: -125, sat: 1.1 }; // 莫娜：女性的模型（之前用野蠻人，看起來像男的）
const LOOKS = { 1: { ...LOOK1, gren: MONA1 },
  2: { gren: LOOK1.gren, fia: { model: 'h_rogue', w: 'h_crossbow', col: '#a8e0ff', n: '伊妲', sc: 0.95, tint: 0xd8c8c0 }, // 教村裡孩子射箭的（塔克爺爺的伊妲婆婆）
    mona: { model: 'h_barb', w: 'h_axe_1handed', sh: 'h_shield_round', col: '#ff9a7a', n: '哈克', sc: 1.08, tint: 0xd89a88, melee: 1 }, // 酒館打架沒輸過的（莫娜的哥哥）
    rock: { model: 'h_barb', col: '#e8c890', n: '老歐', sc: 1.0, tint: 0xe8d8b8, melee: 1 } }, // 烤最硬麵包的（洛克的爸爸）
  3: { ...LOOK1, gren: GREN, rock: { model: 'h_rogue', w: 'h_axe_1handed', col: '#ffd8a0', n: '米拉', sc: 0.98, tint: 0xffd8c0, melee: 1 } } };
let LOOK = LOOK1;
// 第二章：燒掉的記憶，第幾段
const BURN = { gren: ['葛倫想不起阿爾的名字了', '葛倫想不起菲雅的名字了', '葛倫想不起米拉了'], fia: ['伊妲忘了怎麼拉弓', '伊妲忘了她教過的孩子', '伊妲忘了自己的名字'],
  mona: ['哈克忘了怎麼撞開人', '哈克忘了他有一個妹妹', '哈克忘了自己的名字'], rock: ['老歐忘了怎麼分麵包', '老歐忘了他有一個兒子', '老歐忘了自己的名字'] };
const FLOOK = { minion: { model: 'skel_minion', sc: 1.2 }, archer: { model: 'skel_rogue', sc: 1.2, w: 'w_crossbow' }, scribe: { model: 'skel_mage', sc: 1.2, w: 'w_staff', tint: 0x9ab0ff }, brute: { model: 'skel_warrior', sc: 1.65, w: 'w_axe', sh: 'w_shield_large_a', tint: 0xd8c0b0 }, hook: { model: 'skel_rogue', sc: 1.2, w: 'w_axe', tint: 0xa0b8ff }, burner: { model: 'skel_minion', sc: 1.1, tint: 0xff9a60 }, hunter: { model: 'skel_rogue', sc: 1.75, w: 'w_crossbow', tint: 0xff9a68 }, sitter: { model: 'npc', sc: 1.0, tint: 0x8a94b0 },
  /* 燈芯村的人 */ rock: { model: 'h_barb', sc: 1.0, tint: 0xffe0c0, clips: 'hero' }, mimi: { model: 'h_rogue', sc: 0.7, tint: 0xffa8c0, clips: 'hero' }, he: { model: 'npc', sc: 0.92, tint: 0x8ab0ff, clips: 'hero' },
  mira: { model: 'h_rogue', sc: 0.98, tint: 0xffd8c0, clips: 'hero', w: 'h_axe_1handed' }, gren0: { model: 'npc', sc: 1.2, clips: 'hero', w: 'h_axe_1handed', sh: 'w_shield_large_a' }, /* 第一章最後：找到的葛倫 */ tak: { model: 'knight', sc: 1.0, tint: 0xa89888, clips: 'hero', w: 'h_crossbow' }, popo: { model: 'h_mage', sc: 0.85, tint: 0xd8d0e8, clips: 'hero' }, mona: { model: 'h_barb', sc: 0.92, tint: 0xff8a7a, clips: 'hero' } };
let VO = { gren: 'g', al: 'a', fia: 'f', mona: 'f', rock: 'g' };
let CALL_N = { guard: '擋下', snipe: '點射', fire: '火團', shove: '撞開', bread: '分麵包' };
// 他們自己的話（照個性）
const LINES1 = {
  gren: { cover: ['躲我後面！', '我在這！', '低頭！'], intercept: ['你的對手是我！', '別碰他們！', '滾開！'], save: ['撐住，我來了！', '別怕——我來！'], here: ['我在。', '在。'], guard: ['交給我！', '來吧！'], cut: ['放開他！', '給我鬆手！'], block: ['……就這樣？', '別想碰他們。'] },
  fia: { stand: ['躲什麼，看我的！', '來啊！'], vent: ['燙——！', '差點……'], help: ['阿爾，別動！', '等我一下！'], hooked: ['放開我！', '嘖——！'], duck: ['躲！', '柱子後面——！'], dodge: ['閃開！', '好險！'], bandage: ['別亂動，我幫你綁。', '忍一下，很快就好。'], snipe: ['看我的！', '交給我！'], chk: ['……還在吧？', '都還在吧？'], chkAl: ['阿爾？', '……阿爾，還行嗎？', '喂，阿爾。'], chkSelf: ['我沒事。你們呢？', '……嘖。你們還在吧？'], lost: ['阿爾？阿爾！', '別讓我等。', '人呢？'] },
  al: { vent: ['要、要噴了……', '好燙……'], duck: ['躲、躲起來……'], hide: ['葛倫叔……', '我、我躲這裡……'], hooked: ['哇啊——！', '救、救命——！'], scared: ['葛、葛倫叔……', '我、我不行……', '不要過來……'], calm: ['……我沒事了。', '我、我還可以。'], dodge: ['哇啊！'], shake: ['手、手在抖……', '我、我試試……'], brave: ['我……我做到了！', '燒、燒起來了！'], fire: ['燒起來——！', '火，聽我的！'], thanks: ['謝、謝謝……'], here: ['在、在啦……', '在、在這……', '在啦，很煩欸。', '還、還行……'], hereScared: ['……在。'] },
  mona: { cover: ['到我後面！', '這邊我來。', '別看，走！'], rush: ['射箭的那個，我去！', '後面那個交給我！'], shove: ['滾開——！', '讓開！'], knock: ['弓給我放下！', '還瞄？'], low: ['……還站得住。', '沒事，別停！'], here: ['在。', '在，看前面！'] },
  rock: { give: ['來，咬一口。', '先吃，再打。'], bread: ['大家，一人一塊！', '麵包來了！'], low: ['我、我還好……', '別管我，先顧孩子。'], here: ['在、在這。', '在。麵包還有。'] },
};
// 第二章（火裡）、第三章（米拉在）：換掉的那幾個人說的話
const LINES2 = {
  fia: { stand: ['手不要抖。', '看好了。'], vent: ['燙。'], help: ['等一下。'], hooked: ['放開！'], duck: ['低頭。'], dodge: ['閃。'], bandage: ['別動。'], snipe: ['看好了。', '呼吸，放箭。'], chk: ['……都還在？', '還記得自己是誰嗎？'], chkAl: ['……'], chkSelf: ['我還在。你們呢？'], lost: ['人呢？'], low: ['……還拉得動。', '別管我。'], here: ['在。'] },
  mona: { cover: ['到我後面。', '這一下我來。', '別讓別人去。'], rush: ['射箭的那個，我去。', '後面那個交給我。'], shove: ['滾開——！', '讓開！'], knock: ['弓放下。', '還瞄？'], low: ['……還站得住。', '沒輸過。'], here: ['在。'] },
  rock: { give: ['來，咬一口。', '硬的，慢慢嚼。'], bread: ['一人一塊！', '麵包來了。'], low: ['我、我還好……', '別管我。'], here: ['在。麵包還有。'] } };
// 第一章：莫娜帶頭（站在葛倫的位置），阿爾躲到莫娜後面
const LINESM = { gren: { cover: ['到我後面！', '低頭！', '別看，走！'], intercept: ['你的對手是我！', '想碰他們？先過我。', '滾開！'], save: ['撐住！我來了！', '別怕——我在！'], here: ['在。', '在，看前面！'], guard: ['來啊！', '我頂著！'], cut: ['放開他！', '給我鬆手！'], block: ['……就這樣？', '我哥比你凶多了。'] },
  al: { ...LINES1.al, hide: ['莫、莫娜姊……', '我、我躲這裡……'], scared: ['莫、莫娜姊……', '我、我不行……', '不要過來……'] } };
const LINES3 = { rock: { give: ['爸，別逞強。', '阿爾，靠過來。'], bread: ['♪……冬至的火，圍起來——', '♪……大家，跟著唱。'], low: ['我、我還可以……', '爸，別看我，看前面！'], here: ['在。', '我在，爸。'] } };
let LINES = LINES1;
// 換章：誰站在這裡、叫什麼、說什麼
export function chapter(ch) { LOOK = LOOKS[ch]; LINES = ch === 2 ? { ...LINES1, ...LINES2 } : ch === 3 ? { ...LINES1, ...LINES3 } : { ...LINES1, ...LINESM };
  VO = ch === 2 ? { gren: 'g', al: 'a', fia: 'f', mona: 'g', rock: 'g' } : { gren: ch === 1 ? 'f' : 'g', al: 'a', fia: 'f', mona: 'f', rock: ch === 3 ? 'f' : 'g' };
  CALL_N = { guard: PLAY.on ? '舉盾' : ch === 1 ? '頂住' : '擋下', snipe: '點射', fire: '火團', shove: '撞開', bread: ch === 3 ? '唱歌' : '分麵包' };
  FLOOK.hunter = ch === 2 ? { model: 'skel_mage', sc: 1.8, w: 'w_staff', tint: 0xb8e0ff } : ch === 3 ? { model: 'skel_warrior', sc: 2.0, w: 'w_axe', tint: 0x5a3a34 } : { model: 'skel_rogue', sc: 1.75, w: 'w_crossbow', tint: 0xff9a68 };
  const B = document.querySelectorAll('#hud .sk'); for (const b of B) { const k = b.dataset.k, w = b.querySelector('.who'), n = b.querySelector('.nm'), c = { snipe: 'fia', shove: 'mona', bread: 'rock', guard: 'gren', fire: 'al' }[k];
    if (w && LOOK[c]) { w.textContent = LOOK[c].n; w.style.color = LOOK[c].col; } if (n) n.textContent = CALL_N[k]; } }
export const burnNow = () => G && MODE.ch === 2 ? burnOut(G) : null;
export const pullsNow = () => G ? G.pulls || 0 : 0;

let XN = {}; export const setNames = m => { XN = m; }; // 劇情對話框上的名字（村民、葛倫）
let mClk = 0, mN = 0, teachB = 0, chkCap = 0, whyS = null, restS = null, ended = false, run = null, memSeen = {}, memN = {}, beatT = 0, beatCd = 0, marks = [], paths = [], cap = null, bodyN = 0, focusF = null, bothN = 0, G = null, ts = 1, slowT = 0, later = [], intro = 0, onEnd = null, stats = null, tracers = [], bubbles = [];
const learn0 = (() => { try { return JSON.parse(localStorage.getItem('ember-story-learn') || '{}'); } catch (e) { return {}; } })();
const learn = new Proxy(learn0, { get: (o, k) => SK.on || PLAY.on || STORY.on ? 1 : o[k] }); // 草圖：沒有按鈕，教學提示都不出
const learned = k => { if (learn[k]) return; learn[k] = 1; try { localStorage.setItem('ember-story-learn', JSON.stringify(learn)); } catch (e) { /* 沒差 */ } };

// ---------- 發光（沒有 bloom，用疊加的光點代替） ----------
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.75)'); r.addColorStop(0.5, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const glows = [];
function glow(x, h, y, col, size, life, o = {}) {
  let s = glows.find(g => !g.sp.visible);
  if (!s) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.frustumCulled = false; scene.add(sp); s = { sp }; glows.push(s); }
  s.sp.material.color.setHex(col); s.sp.visible = true; Object.assign(s, { x, h, y, size, life, max: life, vx: o.vx || 0, vy: o.vy || 0, vh: o.vh || 0, grow: o.grow || 0, keep: !!o.keep, op: o.op || 1 }); upGlow(s, 0); return s;
}
function upGlow(s, dt) {
  if (!s.keep) s.life -= dt; if (s.life <= 0) { s.sp.visible = false; return; }
  s.x += s.vx * dt; s.y += s.vy * dt; s.h += s.vh * dt; const k = s.keep ? 1 : s.life / s.max, sz = s.size * (1 + s.grow * (1 - k));
  s.sp.position.set(s.x * U, s.h, s.y * U); s.sp.scale.set(sz, sz, 1); s.sp.material.opacity = Math.min(1, k * 1.6) * s.op;
}
// 飛行物（只是畫面；打不打得中是規則算好的）
const shots = [];
function shoot(a, b, col, dur, size = 0.5, arc = 0.6, h0 = 1.4) { shots.push({ a: [a.x, a.y], b, col, t: 0, dur: Math.max(0.05, dur), size, arc, h0, g: glow(a.x, h0, a.y, col, size, 9, { keep: true }) }); }
function upShots(dt) {
  for (const s of shots) { s.t += dt / s.dur; const k = Math.min(1, s.t), x = s.a[0] + (s.b.x - s.a[0]) * k, y = s.a[1] + (s.b.y - s.a[1]) * k, h = s.h0 + Math.sin(k * Math.PI) * s.arc;
    s.g.x = x; s.g.y = y; s.g.h = h; upGlow(s.g, 0); if (Math.random() < 0.8) glow(x, h, y, s.col, s.size * 0.6, 0.22); if (k >= 1) { s.g.keep = false; s.g.life = 0.05; s.done = true; } }
  for (let i = shots.length - 1; i >= 0; i--) if (shots[i].done) shots.splice(i, 1);
}
const after = (t, f) => later.push({ t, f });

// ---------- 開場 ----------
// 兩個地方的樣子和開場
const PLACE = {
  hall: { theme: 'ash', props: [['rubble_half', 1.4, 2.6], ['torch_mounted', 1.2, 4.8], ['torch_mounted', 7.8, 4.6], ['rubble_half', 7.5, 7.2], ['candle_triple', 1.6, 9.4], ['box_large', 7.5, 9.3, 0.8]],
    w1: '迴廊裡的骷髏', w2: '重兵', intro: ['灰燼迴廊', '往下的第一段路'], lines: [['gren', '跟緊我。葛倫走過這裡。', 2.4], ['al', '地、地上都是灰……', 1.8], ['rock', '灰上有腳印。很大的。', 2.2]],
    door: '重兵——他舉起斧頭的時候，圈裡的人都會中', doorLines: [['al', '那、那個好大……', 2], ['gren', '我頂著。你們聽拍子。', 2.2]] },
  lib: { theme: 'lib', props: [['shelf_small_candles', 1.5, 2.2], ['shelf_small_candles', 7.5, 2.6], ['candle_triple', 1.6, 5.2], ['table_medium', 7.4, 6.0], ['stool', 1.7, 9.4], ['candle_triple', 7.4, 9.6]],
    w1: '攔路的骷髏', w2: '重兵', intro: ['攔路的骷髏', '他們會自己判斷。你喊的時候，他們用自己的方式去做'], lines: [['gren', '阿爾、菲雅，站我後面。', 2.2], ['rock', '……書好多。', 1.6]],
    door: '重兵——他舉起斧頭的時候，圈裡的人都會中', doorLines: [['al', '那、那個好大……', 2], ['gren', '我頂著。你們聽拍子。', 2.2]] },
  forge: { theme: 'forge', props: [['barrel_large', 1.4, 2.4], ['keg', 7.6, 2.8], ['crates_stacked', 1.5, 6.0], ['barrel_small_stack', 7.5, 6.4], ['torch_mounted', 1.2, 8.6], ['keg', 7.6, 9.5]],
    w1: '鉤手', w2: '熔爐的重兵', intro: ['熔爐前廳', '地上的鐵柵會噴火。鉤手會把人拖過去'], lines: [['gren', '腳下的鐵柵會噴火，看著點。', 2.4], ['fia', '還有那個拿鍊子的。', 1.8], ['al', '會、會噴火……', 1.6]],
    door: '熔爐的重兵砸得特別重——舉斧的時候一定要擋', doorLines: [['al', '它、它身上在冒煙……', 2], ['gren', '那一下我來頂。你們躲好。', 2.2]] },
};
// 第二章：火裡
const FPROPS = [['barrel_large', 1.4, 2.4], ['keg', 7.6, 2.8], ['crates_stacked', 1.5, 6.0], ['barrel_small_stack', 7.5, 6.4], ['torch_mounted', 1.2, 8.6], ['keg', 7.6, 9.5]];
Object.assign(PLACE, {
  ember: { theme: 'ember', props: [['table_medium', 1.6, 2.6], ['stool', 7.4, 2.8], ['barrel_large', 1.4, 6.2], ['candle_triple', 7.5, 6.4], ['keg', 1.5, 9.4], ['stool', 7.4, 9.4, 0.8]],
    w1: '火裡的骷髏', w2: '重兵', intro: ['火裡的村子', '跟燈芯村一模一樣。只是都在燒'], lines: [['fia', '這裡……是村子？', 2], ['mona', '是火記得的村子。', 2.2], ['rock', '麵包店的位置一樣。', 2]],
    door: '重兵——舉斧的時候，圈裡的人都會中', doorLines: [['mona', '那一下，交給你了，鐵匠。', 2.2]] },
  river: { theme: 'river', props: [['shelf_small_candles', 1.5, 2.2], ['shelf_small_candles', 7.5, 2.6], ['candle_triple', 1.6, 5.2], ['candle_triple', 7.4, 6.0], ['rubble_half', 1.7, 9.4], ['candle_triple', 7.4, 9.6]],
    w1: '念咒的骷髏', w2: '重兵', intro: ['名字的河', '火把名字一個一個沖下來'], lines: [['fia', '聽。是名字。', 2], ['rock', '一年一個……', 1.8]],
    door: '重兵——舉斧的時候，圈裡的人都會中', doorLines: [['fia', '別讓它碰到名字。', 2]] },
  frost: { theme: 'frost', props: [['rubble_half', 1.4, 2.6], ['pillar', 7.6, 2.6, 0.7], ['candle_triple', 1.6, 6.0], ['rubble_half', 7.5, 6.4], ['candle_triple', 1.6, 9.4], ['box_large', 7.5, 9.3, 0.8]],
    w1: '結霜的骷髏', w2: '重兵', intro: ['霜的房間', '火的最裡面，結了霜'], lines: [['gren', '……好冷。', 1.8], ['fia', '火裡，怎麼會冷？', 2], ['mona', '有人不讓火進來。', 2.2]],
    door: '重兵——舉斧的時候，圈裡的人都會中', doorLines: [['rock', '手、手凍住了……', 2]] },
  // 第三章：回聲
  echo: { theme: 'echo', props: [['rubble_half', 1.4, 2.6], ['torch_mounted', 1.2, 4.8], ['shelf_small_candles', 7.5, 2.6], ['rubble_half', 7.5, 7.2], ['keg', 1.6, 9.4], ['box_large', 7.5, 9.3, 0.8]],
    w1: '回聲', w2: '重兵', intro: ['回聲迴廊', '走過的地方，一起回來了'], lines: [['al', '這、這裡……我們走過。', 2], ['rock', '每一個地方都是。', 2], ['fia', '一起回來了。', 1.8]],
    door: '重兵——舉斧的時候，圈裡的人都會中', doorLines: [['rock', '爸，那一下你擋。我拉人。', 2.4]] },
  core: { theme: 'core', props: FPROPS,
    w1: '火的中心', w2: '重兵', intro: ['火的中心', '地上的鐵柵會噴火'], lines: [['rock', '這裡……是我醒來的地方。', 2.2], ['gren', '跟緊。', 1.4]],
    door: '重兵——舉斧的時候一定要擋', doorLines: [['al', '它、它們兩個……', 2], ['gren', '我擋。', 1.4]] } });
let lv = 'forge', ventMesh = []; const bossBar = {};
// run：null＝單場；{ leg: 0|1, carry } ＝一趟兩場的第幾場、上一場帶過來的東西
export function setLevel(k, r = null) { lv = k; run = r; }
export const carryOut = () => G && G.done === 'win' ? remember(G) : null;
// 這一場回不來的村民（倒地沒被叫起來、或整場輸了時還倒在地上）
export const goneOut = () => []; // 現在的第一章：莫娜、洛克是隊上的人，倒下不會回不來
export function setup() {
  const PL = PLACE[lv]; setTheme(PL.theme); buildArena(7, 11); hemi.intensity = lv === 'forge' ? 0.95 : 1.05; lights();
  for (const [k, x, y, s] of PL.props) addProp(k, x * T, y * T, s || 1);
  for (const g of glows) g.sp.visible = false; shots.length = 0; later = []; tracers = []; bubbles = []; ts = 1; slowT = 0; teachB = 0; focusF = null; bothN = 0; beatT = 0; beatCd = 0; marks = []; paths = []; cap = null; bodyN = 0; $('hud').classList.remove('focus');
  if (crisisS) closeCrisis();
  G = newGame(lv, run && run.carry, run && run.enc); if (Q.get('emb')) for (const e of Q.get('emb').split(',')) if (EMBER[e]) addEmber(G, e); // 測試用：直接帶著餘燼 memSeen = {}; memN = {}; ended = false; restS = null; whyS = null;
  for (const c of COVER) { addProp(lv === 'hall' ? 'column' : 'pillar', c.x, c.y, lv === 'hall' ? 0.8 : 0.75); }
  for (const m of ventMesh) scene.remove(m); ventMesh = [];
  for (const v of VENTS) { // 鐵柵：暗色的圓，邊緣一圈餘火
    const m = new THREE.Mesh(new THREE.CircleGeometry(VENT.r * U, 28), new THREE.MeshBasicMaterial({ color: 0x1a0c06, transparent: true, opacity: 0.92 })); m.rotation.x = -Math.PI / 2; m.position.set(v.x * U, 0.11, v.y * U);
    const ring = new THREE.Mesh(new THREE.RingGeometry(VENT.r * U * 0.82, VENT.r * U, 28), new THREE.MeshBasicMaterial({ color: 0xff5a1a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(v.x * U, 0.12, v.y * U);
    for (let i = -2; i <= 2; i++) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(VENT.r * U * 1.5 * Math.sqrt(1 - (i / 2.6) ** 2), 0.06), new THREE.MeshBasicMaterial({ color: 0x3a2418 })); bar.rotation.x = -Math.PI / 2; bar.position.set(v.x * U, 0.13, (v.y + i * VENT.r * 0.3) * U); scene.add(bar); ventMesh.push(bar); }
    scene.add(m, ring); ventMesh.push(m, ring); v.ring = ring; }
  stats = { landed: { slam: 0, volley: 0, raise: 0, curse: 0, hook: 0 }, weakFire: 0, blocked: 0, broke: 0, fire: 0, body: 0, band: 0, scared: 0, escaped: 0, thunk: 0, cut: 0, hookMiss: 0, ventDodge: 0, ventHit: 0, hookedBy: { fia: 0, al: 0 }, chk: 0, lost: 0, fell: {}, found: {}, bodyFor: {}, fireScared: 0, burstHit: {}, burstFoe: 0, ventBy: {}, kidDmg: 0 }; chkCap = 0;
  for (const u of G.party) { const L = LOOK[u.id], c = dress(new Char(L.model, CLIPS.hero, L.tint), L); if (L.w) c.hold('handslotr', L.w); if (L.sh) c.hold('handslotl', L.sh, 0.85); c.play('Idle'); c.root.scale.setScalar(L.sc); u.v = mkV(c, u); u.v.sc = L.sc; if (u.id === 'fia' && MODE.ch !== 2) wrap(u.v); }
  for (const f of G.foes) addFoe(f, false);
  if (LAMP.on) lampInit();
  if (PLAY.on) playInit();
  intro = 2.4; G.ev.length = 0; $('hud').classList.remove('hide'); $('top').classList.remove('hide'); $('end').classList.add('hide'); $('end').classList.remove('on'); hint('');
  cam.ready = false; cam.pitch = 62; cam.dist = 30; setDrone('gate'); waveLabel();
  const K = run && run.enc ? run.enc.kind : 'fight', boss = K === 'boss';
  after(0.5, () => { smp('bones', 0.5); smp('bone', 0.4, 0.8, 0.2); if (boss) { banner(FOE.hunter.n, ['', '他站在大門前', '她擋在最裡面那扇門前', '火的中心'][MODE.ch]); setDrone('gate'); } else banner(run && run.title ? run.title[0] : PL.intro[0], run && run.title ? run.title[1] : PL.intro[1]); });
  const L0 = run ? run.lines || [] : PL.lines; L0.forEach(([id, t, d, k], i) => after(1.2 + i * 1.1, () => { say(id, t, d); const M = k && memOf(id, k); if (M) caption(id, PLACETXT[k], LOOK[id].col, 2.4, '💭 ', M.why); }));
  buildEnergyBar();
  if (Q.get('die')) after(+Q.get('die'), () => { const g = G.party[0]; g.hp = 1; g.dead = true; }); // 測試用：葛倫倒下
  if (Q.get('insta')) after(+Q.get('insta'), () => { if (G.noInsta) { for (const u of G.party) { u.hp = 0; u.dead = true; u.downT = 0; } return; } G.wave = 1; for (const f of G.foes) { f.hp = 0; f.dead = true; } }); // 測試用：直接打贏
}
let L1 = null, L2 = null;
function lights() { if (!L1) { L1 = new THREE.PointLight(0xffc890, 40, 22, 1.4); L2 = new THREE.PointLight(0xa8c0ff, 34, 24, 1.4); scene.add(L1, L2); }
  L1.position.set(CX * U, 5, 9.3 * T * U); L2.position.set(CX * U, 6, 5 * T * U); }
// 只染衣服、不染臉和頭髮；拿掉披風（莫娜和菲雅用同一個女性模型，要一眼分得出來）
const HUE = new Map(); function hueTex(t, deg, sat) { const k = t.uuid + deg + ':' + sat; if (HUE.has(k)) return HUE.get(k); const im = t.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d'); x.filter = `hue-rotate(${deg}deg) saturate(${sat})`; x.drawImage(im, 0, 0); const n = new THREE.CanvasTexture(cv); for (const q of ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'magFilter', 'minFilter', 'channel']) n[q] = t[q]; n.needsUpdate = true; HUE.set(k, n); return n; }
function dress(c, L) { if (!L || !(L.hide || L.hue)) return c; let m2 = null; c.root.traverse(o => { if (!o.isMesh) return; if (L.hide && L.hide.includes(o.name)) o.visible = false; else if (L.hue && !/Head/.test(o.name) && o.material.map) { if (!m2) { m2 = o.material.clone(); m2.map = hueTex(o.material.map, L.hue, L.sat || 1); c.mats.push(m2); } o.material = m2; } }); return c; }
function mkV(c, u) { return { c, x: u.x, y: u.y, u, flash: 0, lunge: 0, lx: 0, ly: 0, dead: false, sc: 1, face: u.team === 'p' ? -Math.PI / 2 : Math.PI / 2 }; }
function addFoe(f, late) {
  const L = FLOOK[f.id], c = new Char(L.model, CLIPS[L.clips || 'skel'], L.tint); c.root.scale.setScalar(L.sc); if (L.w) c.hold('handslotr', L.w); if (L.sh) c.hold('handslotl', L.sh);
  f.v = mkV(c, f); f.v.sc = L.sc; if (!late) { c.once('Spawn_Ground_Skeletons', 1.4); burst(f.x, f.y, '#a89880', 12, 90, 0.7, 0.2, 3); }
}
export function teardown() { villageS = null; if (capU && capU.v) { const r = capU.v.c.root; r.parent && r.parent.remove(r); } capU = null; $('vtags').classList.add('hide'); if (stageX.fire) { stageX.fire.keep = false; stageX.fire = null; } for (const m of ventMesh) scene.remove(m); ventMesh = []; for (const u of G ? [...G.party, ...G.foes] : []) if (u.v) { if (u.v.fx) dropFx(u.v.fx); u.v.c.dispose(); } for (const g of glows) g.sp.visible = false; G = null; $('hud').classList.add('hide'); $('top').classList.add('hide'); }
export const focus = () => ({ x: CX, y: 8 * T });

// ---------- 介面 ----------
function buildEnergyBar() { $('enBar').innerHTML = Array.from({ length: E_MAX }, () => '<i><u></u></i>').join(''); }
let banT = 0;
function banner(a, b = '') { const el = $('banner'); el.querySelector('b').textContent = a; el.querySelector('span').textContent = b; el.style.opacity = 1; clearTimeout(banT); banT = setTimeout(() => { el.style.opacity = 0; }, 2400); }
const ME = s => MODE.ch === 1 && typeof s === 'string' ? s.replace(/葛倫叔/g, '莫娜姊').replace(/葛倫/g, '莫娜').replace(/「擋下」/g, '「頂住」') : s; // 第一章：帶頭的是莫娜
function hint(s, raw) { const el = $('hint'); if (s) el.innerHTML = raw ? s : ME(s); el.style.opacity = s ? 1 : 0; }
function waveLabel() { const PL = PLACE[lv], E = G.enc; $('wave').textContent = (E && E.kind === 'boss' ? FOE.hunter.n : `${run && run.title ? run.title[0] : LEVELS[lv].n}・第 ${G.wave + 1} 波／${E ? E.waves.length : 2}`) + (MODE.ch === 3 && miraN ? `　🕯米拉記得 ${miraN()}` : ''); }
let miraN = null; export const setMiraN = f => { miraN = f; };
function bubble(v, s, t = 1.8, nm) { for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].v === v) bubbles.splice(i, 1); bubbles.push({ v, s, t, nm }); }
const hero = id => G.party.find(p => p.id === id);
const say = (id, s, t) => { const u = hero(id); if (u && !u.dead) bubble(u.v, s, t); };
const line = (id, k, t) => { const L = LINES[id] && LINES[id][k]; if (L) say(id, G && MODE.ch === 2 && id !== 'gren' && burnOf(G, id) >= 2 ? '……' : pick(L), t); };
for (const b of document.querySelectorAll('.sk')) b.addEventListener('pointerdown', e => { e.preventDefault(); press(b.dataset.k, b); });
function press(k, b) {
  if (!G || G.done || intro > 0) return; if (STORY.on) return pressStory(k, b);
  const now = liveE(G).filter(f => f.chan > 0).map(f => FOE[f.id].n).join('、'), dn0 = downOf(G, k), nm = dn0 ? `喊${NM(dn0.id)}起來` : (callOf(G, k) ? EMBER[callOf(G, k)].n : CALL_N[k]), tt = `第${G.t.toFixed(1)}秒`;
  if (!use(G, k)) { smp('no', 0.35); rec(`按「${nm}」${G.ev.some(e => e[0] === 'miss') ? '喊亂了（沒火、不在拍上）' : '沒反應'}（火${Math.floor(G.energy)}）${tt}${now ? `・正在出招：${now}` : ''}`); return; }
  rec(`按「${nm}」${tt}${BEAT.on ? (G.ev.some(e => e[0] === 'onbeat') ? '・叮（拍上）' : '・不在拍上') : ''}・火剩${Math.floor(G.energy)}${now ? `・正在出招：${now}` : '・沒有人在出招'}`);
  b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); smp('click', 0.35, 1.2);
  if (slowT > 0) { slowT = 0; hint(''); }
  if (focusF) { focusF = null; hint(''); $('hud').classList.remove('focus'); }
}
// ---------- 看故事：下面四格是大家。站著的人自己打；倒下的人，點他的名字喊回來；阿爾那一格是燒掉一個名字 ----------
const taughtS = (() => { try { return JSON.parse(localStorage.getItem('ember-story-taught') || '{}'); } catch (e) { return {}; } })();
const teachS = (k, h, t = 4.5) => { if (taughtS[k] || !G || G.done) return; taughtS[k] = 1; try { localStorage.setItem('ember-story-taught', JSON.stringify(taughtS)); } catch (e) { /* 沒差 */ } hint(h); after(t, () => hint('')); };
const HE = id => ({ 1: { gren: '她', fia: '她' }, 2: { fia: '她' }, 3: { fia: '她', rock: '她' } }[MODE.ch][id] || '他');
const DOING = { guard: { 1: '擋在前面', 2: '擋在前面', 3: '擋在前面' }, snipe: '點射', shove: '撞開', bread: { 1: '分麵包', 2: '分麵包', 3: '唱歌' } };
function pressStory(k, b) { const s = SKILL[k], u = hero(s.who), dn = downOf(G, k), tt = `第${G.t.toFixed(1)}秒`;
  if (dn) { if (use(G, k)) { rec(`${MODE.ch === 3 ? '請米拉拉' : '喊'}${NM(dn.id)}起來・${tt}`); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); smp('click', 0.35, 1.2); hint(''); } else smp('no', 0.35); return; }
  if (k === 'fire' && u && !u.dead) { if (callFire(G)) { rec(`喊阿爾放火（燒掉一個名字）・${tt}`); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); smp('click', 0.35, 1.2); hint(''); }
    else { smp('no', 0.35); if (u.v) floatT(u.v.x, u.v.y - 10, G.energy < SKILL.fire.cost ? '沒有名字了' : '還在念…', '#ffd8a0'); } return; }
  if (u && !u.dead && u.v) { const L = { gren: MODE.ch === 1 ? '交給我。' : '嗯。', fia: MODE.ch === 2 ? '我在。' : '我知道。', al: '我、我在！', rock: MODE.ch === 3 ? '我在。' : '吃一口？', mona: '少囉嗦。' }; bubble(u.v, L[u.id] || '嗯。', 1.1); } }
function upStory() { const CH = MODE.ch, fs = PLAY.fcd;
  $('en').classList.toggle('hide', CH === 2); $('enN').innerHTML = `${G.nameQ.length}<small> 個名字</small>${G.burnt.length ? `<em>這場燒掉 ${G.burnt.length}</em>` : ''}`;
  for (const b of document.querySelectorAll('.sk')) { const k = b.dataset.k, s = SKILL[k], u = G.party.find(p => p.id === s.who); const here = !!u; if (b.style.display !== (here ? '' : 'none')) b.style.display = here ? '' : 'none'; if (!here) continue;
    const dn = downOf(G, k), can = dn && canUse(G, k), wl = b.querySelector('.who'), ne = b.querySelector('.nm'), co = b.querySelector('.cost'), set = (el, t) => { if (el.textContent !== t) el.textContent = t; }; set(wl, NM(s.who)); b.querySelector('.fill').style.height = 0;
    b.classList.remove('want'); b.classList.toggle('auto', !dn && k !== 'fire');
    if (dn) { const bn = dn.burnN || 0;
      if (CH === 2 && bn >= 3 && dn.id !== 'gren') { b.classList.add('dead'); b.classList.remove('ready', 'hot'); set(ne, '……'); set(co, '叫不出名字'); continue; }
      if (!can) { b.classList.add('dead'); b.classList.remove('ready', 'hot'); set(ne, '倒下了'); set(co, CH === 3 ? (dn.id === 'rock' ? `沒人拉她・${Math.ceil(dn.downT)}秒` : `米拉也倒了・${Math.ceil(dn.downT)}秒`) : dn.upN ? `喊過了・${Math.ceil(dn.downT)}秒` : `${Math.ceil(dn.downT)}秒`); continue; }
      b.classList.remove('dead'); b.classList.add('ready', 'hot'); set(ne, CH === 3 ? '拉起來' : `「${NM(dn.id)}」`); set(co, CH === 3 ? `米拉會忘一件事・${Math.ceil(dn.downT)}秒` : CH === 2 ? `喊他的名字・${Math.ceil(dn.downT)}秒` : `喊${HE(dn.id)}起來・${Math.ceil(dn.downT)}秒`);
      teachS('down' + CH, CH === 3 ? `${NM(dn.id)}倒下了<small>點下面發亮的那一格，米拉會去拉${HE(dn.id)}——每拉一次，米拉就忘掉一件事</small>` : CH === 2 ? `${NM(dn.id)}倒下了<small>點下面發亮的那一格，喊${HE(dn.id)}的名字。太晚喊，${HE(dn.id)}會被燒掉一段記憶</small>` : `${NM(dn.id)}倒下了<small>點下面發亮的那一格，喊${HE(dn.id)}的名字。等太久，${HE(dn.id)}這一場就起不來了</small>`, 5.5); continue; }
    if (u.dead) { b.classList.add('dead'); b.classList.remove('ready', 'hot'); set(ne, '起不來'); set(co, '打完再說'); continue; }
    const bn = CH === 2 && u.id !== 'gren' ? u.burnN || 0 : 0; b.classList.remove('dead');
    if (k === 'fire') { const has = G.energy >= SKILL.fire.cost, busy = G.fireT > 0 || fs > 0, nx = G.nameQ[0], ok = has && !busy && !u.scared;
      b.classList.toggle('ready', ok); b.classList.remove('hot'); set(ne, '燒！'); set(co, busy ? (G.fireT > 0 ? '念咒…' : `還在念・${Math.ceil(fs)}`) : !has ? '沒有名字了' : u.scared ? '😱 在怕' : (G.loose || 0) >= SKILL.fire.cost ? '這把不用燒名字' : nx ? `燒掉「${nx}」` : '燒掉一個名字');
      if (ok && G.nameQ.length) teachS('fire', `撿到名字了<small>打不過的時候，點「阿爾・燒！」：他會放一把大火，但會燒掉一個名字</small>`, 5.5); continue; }
    b.classList.remove('ready', 'hot'); const D = DOING[k], dw = typeof D === 'object' ? D[CH] : D; set(ne, G.ord[k] || (k === 'guard' && G.guard > 0) ? dw : bn ? '想不起來' : u.scared ? '在怕' : '自己打'); set(co, `❤ ${Math.ceil(u.hp)}／${u.mhp}`); } }
// 提示裡寫的招式名，換成按鈕上現在寫的（撿到餘燼之後會變）
const BN = m => ME(m).replace(/「(擋下|頂住|點射|火團|撞開|分麵包)」/g, (a, n) => { const k = { 擋下: 'guard', 頂住: 'guard', 點射: 'snipe', 火團: 'fire', 撞開: 'shove', 分麵包: 'bread' }[n], V = callOf(G, k); return `「${V ? EMBER[V].n : CALL_N[k]}」`; });
function relevant() {
  const F = liveE(G);
  return { guard: (F.some(f => SLAM(f) && f.chan > 0) || (callOf(G, 'guard') === 'charge' && F.some(f => !SLAM(f) && f.chan > 0))) && G.guard <= 0, snipe: F.some(BREAK), fire: (F.length >= 3 || F.some(f => f.weak > 0)) && !(G.fireT > 0), shove: F.some(f => (f.id === 'burner' && f.chan > 0) || BREAK(f)), bread: liveP(G).some(p => p.hp < p.mhp * (p.id === 'gren' ? 0.5 : 0.45)) };
}
function upHud() {
  const e = G.energy, OB = onBeat(G); $('hud').classList.toggle('onb', OB); const bb = $('beatBar'); if (bb) { bb.classList.toggle('hide', !BEAT.on); if (BEAT.on) { bb.firstElementChild.style.width = clamp(1 - G.beatT / G.beatP, 0, 1) * 100 + '%'; bb.classList.toggle('lock', !!G.skipBeat); $('sk').style.setProperty('--bk', clamp(1 - G.beatT / G.beatP, 0, 1).toFixed(3)); } } $('hud').classList.toggle('lock', BEAT.on && !!G.skipBeat); $('hud').classList.toggle('bt', BEAT.on && !G.done); $('bflash').classList.toggle('on', OB && !G.done); $('enN').innerHTML = PLAY.on ? `${Math.floor(e / 2)}<small> 把火</small><em>手上 ${G.nameQ.length} 個名字${G.burnt.length ? `・這場燒掉 ${G.burnt.length}` : ''}</em>` : `${Math.floor(e)}<small>/${E_MAX}</small>${NAMED() ? `<em>${G.nameQ.length} 個名字</em>` : ''}`;
  const cells = $('enBar').children; for (let i = 0; i < cells.length; i++) cells[i].firstElementChild.style.width = clamp(e - i, 0, 1) * 100 + '%';
  if (STORY.on) return upStory();
  const R = relevant();
  for (const b of document.querySelectorAll('.sk')) { const k = b.dataset.k, s = SKILL[k], u = hero(s.who), dead = !u || u.dead, can = canUse(G, k); const here = G.party.some(p => p.id === s.who); if (b.style.display !== (here ? '' : 'none')) b.style.display = here ? '' : 'none'; if (!here) continue; const dn = downOf(G, k);
    const CH = MODE.ch, bn = CH === 2 && u && u.id !== 'gren' ? u.burnN || 0 : 0, wl = b.querySelector('.who'), wn = NM(s.who); if (wl.textContent !== wn) wl.textContent = wn;
    if (dn && CH === 2 && (dn.burnN || 0) >= 3 && dn.id !== 'gren') { b.classList.add('dead'); b.querySelector('.nm').textContent = '……'; b.querySelector('.cost').textContent = '叫不出名字'; continue; }
    if (dn && CH === 3 && !can && !dn.upN) { b.classList.add('dead'); b.classList.remove('ready', 'hot'); b.querySelector('.nm').textContent = '倒下了'; b.querySelector('.cost').textContent = dn.id === 'rock' ? `沒人拉她・${Math.ceil(dn.downT)}秒` : `米拉也倒了・${Math.ceil(dn.downT)}秒`; continue; }
    if (dn) { b.classList.remove('dead'); b.classList.toggle('ready', can); b.classList.toggle('hot', can); const tx = CH === 3 ? '拉起來！' : '起來！', ne = b.querySelector('.nm'); if (ne.textContent !== tx) ne.textContent = tx; b.querySelector('.fill').style.height = (costOf(G, k) ? clamp(e / costOf(G, k), 0, 1) : 1) * 100 + '%'; b.querySelector('.cost').textContent = dn.upN ? '叫過了' : CH === 1 && OB ? `叮・不用火・${Math.ceil(dn.downT)}秒` : CH === 3 ? `米拉的記憶・${Math.ceil(dn.downT)}秒` : CH === 2 ? `喊名字・${Math.ceil(dn.downT)}秒` : `🔥${costOf(G, k)}・${Math.ceil(dn.downT)}秒`; continue; }
    if (bn >= 1) { b.classList.add('dead'); b.classList.remove('ready', 'hot'); const ne = b.querySelector('.nm'); if (ne.textContent !== '忘了') ne.textContent = '忘了'; b.querySelector('.fill').style.height = 0; b.querySelector('.cost').textContent = '想不起來'; continue; }
    b.classList.toggle('dead', dead); b.classList.toggle('ready', can); b.classList.toggle('hot', can && R[k] && intro <= 0 && !learn[k]); // 學會了就相信你 b.classList.toggle('want', !!focusF && focusF.want === k);
    const c0 = costOf(G, k), V = callOf(G, k); const nm = V ? EMBER[V].n : CALL_N[k], ne = b.querySelector('.nm'); if (ne.textContent !== nm) ne.textContent = nm; b.querySelector('.fill').style.height = dead ? 0 : clamp(e / c0, 0, 1) * 100 + '%';
    let st = '🔥' + c0; if (OB && !dead && can) st = '叮・不用火'; if (dead) st = '倒下了'; else if (G.ord[k]) st = k === 'guard' ? '跑過去…' : k === 'shove' ? '衝過去…' : k === 'bread' ? (MODE.ch === 3 ? '吸一口氣…' : '撕麵包…') : k === 'snipe' ? (u.chk ? '回頭看…' : '找位置…') : st; else if (k === 'guard' && G.guard > 0) st = '🔥3・站穩'; else if (k === 'fire' && G.fireT > 0) st = u.scared ? '手在抖…' : '念咒…'; else if (k === 'fire' && u.scared) st = '🔥' + c0 + '・😱 在怕';
    b.querySelector('.cost').textContent = st; }
}

// ---------- 每一幀 ----------
export function update(dtReal) {
  if (!G) return;
  if (slowT > 0) { slowT -= dtReal; if (slowT <= 0) hint(''); }
  if (focusF && (focusF.wt = (focusF.wt || 0) + dtReal) > 5) { focusF = null; hint(''); $('hud').classList.remove('focus'); }
  if (focusF && (focusF.f.dead || !(focusF.f.chan > 0))) { focusF = null; hint(''); $('hud').classList.remove('focus'); }
  if (beatT > 0) beatT -= dtReal; if (beatCd > 0) beatCd -= dtReal;
  if (!learn.mark && learn.beat && !teachB && !focusF && slowT <= 0 && intro <= 0 && !G.done && G.t > 6 && liveE(G).length >= 2) { learned('mark'); hint('你也可以直接點敵人<small>點一下：菲雅先射他、莫娜撲過去也先撲他。再點一次取消</small>'); slowT = 2.2; }
  if (!BEAT.on && !G.done && intro <= 0 && !restS && (mClk -= dtReal * ts) <= 0) { mClk = 2.4; musBeat(mN++, 2.4 / Math.max(0.2, ts), lv, heat(), G.enc && G.enc.kind === 'boss'); } // 第二章沒有敲鐵聲，配樂自己數拍子
  if (crisisS) { crisisS.t += dtReal; const el = $('crBar'); if (el) el.style.width = clamp(1 - crisisS.t / CR_T, 0, 1) * 100 + '%'; if (crisisS.t > CR_T) choose(-1); }
  const want = crisisS ? 0.03 : focusF ? 0.03 : slowT > 0 ? 0.22 : teachB ? 0.45 : beatT > 0 ? 0.33 : 1; ts += (want - ts) * Math.min(1, dtReal * 10); $('slow').style.opacity = slowT > 0 || focusF || teachB || crisisS ? 1 : 0;
  const dt = dtReal * ts;
  for (let i = later.length - 1; i >= 0; i--) { const l = later[i]; if ((l.t -= dt) <= 0) { later.splice(i, 1); l.f(); } }
  if (MODE.ch > 1 && Math.random() < dtReal * (MODE.ch === 2 ? 7 : 4)) glow(CX + rand(-3.2, 3.2) * T, 0.1, rand(1.5, 10.5) * T, Math.random() < 0.5 ? 0xff7a30 : 0xffb060, rand(0.25, 0.6), rand(2, 3.5), { vh: rand(0.4, 1.0), vx: rand(-6, 6) }); // 火裡：火星一直往上飄
  if (intro > 0) { if (!holdI) intro -= dt; if (intro <= 0) G.ev.length = 0; }
  else if (!G.done) { step(G, dt); playEvents(); wallTick(dt); if (G.done) finish(); }
  const frozen = G.stop > 0 && !G.done, adt = frozen ? 0 : dt;
  for (const u of [...G.party, ...G.foes]) if (u.v) moveV(u, adt);
  upShots(dt); for (const g of glows) if (g.sp.visible && !shots.some(s => s.g === g)) upGlow(g, dt);
  for (const t of tracers) t.t -= dtReal; tracers = tracers.filter(t => t.t > 0);
  for (const b of bubbles) b.t -= dt; bubbles = bubbles.filter(b => b.t > 0);
  for (const m of marks) m.t -= dtReal; marks = marks.filter(m => m.t > 0); for (const q of paths) q.t -= dtReal; paths = paths.filter(q => q.t > 0); if (cap && (cap.t -= dtReal) <= 0) cap = null;
  telegraphs(); ventFx(dt);
  for (const f of liveE(G)) if (f.id === 'burner' && f.v && Math.random() < 0.25) glow(f.v.x + rand(-6, 6), rand(1, 2), f.v.y, 0xff8a30, 0.5, 0.4, { vh: 1.5 });
  for (const f of liveE(G)) if (f.burn > 0 && Math.random() < 0.5) { burst(f.v.x + rand(-8, 8), f.v.y + rand(-6, 6), pick(['#ff7a20', '#ffb040', '#ff5020']), 1, 20, 0.6, rand(0.4, 1.8), 5); if (Math.random() < 0.15) glow(f.v.x, 1.2, f.v.y, 0xff6a20, 1.4, 0.3); }
  const g = hero('gren'); if (g && !g.dead) { if (G.guard > 0 && Math.random() < 0.6) glow(g.v.x + rand(-12, 12), rand(0.4, 2.2), g.v.y - 10, 0xffc050, rand(0.5, 1), 0.4, { vh: 1 });
    if (G.guard > 0 && !g.v.dome) g.v.dome = glow(g.v.x, 1.3, g.v.y - 4, 0xffb030, 4.2, 9, { keep: true, op: 0.55 }); if (g.v.dome) { g.v.dome.x = g.v.x; g.v.dome.y = g.v.y - 4; g.v.dome.op = 0.4 + Math.sin(S.time * 14) * 0.1; upGlow(g.v.dome, 0); if (G.guard <= 0) { g.v.dome.keep = false; g.v.dome.life = 0.2; g.v.dome = null; } } }
  // 阿爾念火團：怕的時候光一直抖
  const al = hero('al'); if (al && !al.dead && G.fireT > 0 && Math.random() < 0.7) glow(al.v.x + (al.scared ? rand(-10, 10) : 0), 2.4, al.v.y, 0xff8a30, al.scared ? rand(0.6, 1.4) : 1.6, 0.15);
  upHud(); idleChat(); if (LAMP.on) lampTick(dtReal); if (PLAY.on) playTick(dtReal);
  const portrait = S.W < S.H;
  // 鏡頭跟著戰況：看大家在哪，往那邊移一點（不要讓誰跑出畫面）
  const all = [...liveP(G), ...liveE(G)].filter(u => u.y > 3 * T), my = all.length ? all.reduce((s, u) => s + u.y, 0) / all.length : 8 * T, mx = all.length ? all.reduce((s, u) => s + u.x, 0) / all.length : CX;
  const P = liveP(G), lo = P.length ? Math.max(...P.map(p => p.y)) : 9 * T, ty = clamp(lo - 1.5 * T, 6.6 * T, CAM.y * T);
  const xs = P.map(p => p.x), kx = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : mx; // 左右以我們三個人的兩端為準，誰都不切掉
  if (restS) upRest(dtReal); upPick(dt);
  if (stageX.fire) { const F = stageX.fire; F.op = 0.6 + Math.sin(S.time * 9) * 0.1 + Math.sin(S.time * 23) * 0.05; upGlow(F, 0); if (Math.random() < 0.6) glow(F.x + rand(-6, 6), rand(0.3, 1.1), F.y + rand(-3, 3), pick([0xff6a10, 0xff9a30, 0xffc050]), rand(0.3, 0.6), rand(0.4, 0.8), { vh: rand(1.2, 2.6), op: 0.8 }); if (!restS) { L1.position.set(F.x * U, 2, F.y * U); L1.intensity = 30 + Math.sin(S.time * 11) * 4; } }
  if (villageS) upVillage();
  for (const u of G.foes) if (u.vil && u.id === 'popo' && u.v && Math.random() < (loud ? 0.04 : 0.012)) floatT(u.v.x + rand(-6, 6), u.v.y, '♪', '#ffe0b0', 14);
  const fz = restS && restS.q[0] && restS.q[0][2] && restS.q[0][2].quiet && restS.i >= 2 && hero('fia'); // 菲雅說「為什麼」：鏡頭靠近她
  if (fz) camUpdate(dtReal * 0.6, fz.v.x, fz.v.y + 0.2 * T, 0, 28, 8, portrait ? 2.6 : 0);
  else if (restS) { const R = restS, k = R.lamp && R.q[R.i - 1] && R.q[R.i - 1][2] && R.q[R.i - 1][2].lamp; camUpdate(dtReal, R.c.x, k ? 6.5 * T : R.c.y - 0.15 * T, 0, R.wide ? 42 : 36, k ? 15 : R.wide ? 13 : 10, portrait ? (k ? 6 : R.wide ? R.wide : +(Q.get('rw') || 5.4)) : 0); }
  else if (villageS) camUpdate(dtReal, villageS.c.x, villageS.c.y, 0, 46, 13, portrait ? 9 : 0);
  else if (pickS || (G.done === 'stage' && !restS)) camUpdate(dtReal, CX, 7.9 * T, 0, 36, 10, portrait ? 5.4 : 0);
  else if (camF && hero(camF)) { const v = hero(camF).v; camUpdate(dtReal, v.x, v.y + 1.5 * T, 0, 30, 10.5, 0); }
  else if (whyS) { whyS.t += dtReal; const fv = whyS.f.v; const o = whyS.ask && whyS.t < 4.2 ? whyS.ask.v : fv; camUpdate(dtReal, (fv.x + o.x) / 2, (fv.y + o.y) / 2 + 0.4 * T, 0, +(Q.get('sp') || 26), +(Q.get('sd') || 9) + (o === fv ? 0 : Math.hypot(o.x - fv.x, o.y - fv.y) / T * 3), 0); } // 鏡頭靠過去
  else if (PLAY.on && intro <= 0 && (hero('gren') || G.ctl && hero(G.ctl)) && !G.done) { const g = G.ctl && hero(G.ctl) || hero('gren'), K = P.filter(p => p !== g), kx2 = K.length ? (g.x * 2 + K.reduce((s2, p) => s2 + p.x, 0) / K.length) / 3 : g.x, ky0 = K.length ? (g.y + K.reduce((s2, p) => s2 + p.y, 0) / K.length) / 2 : g.y, O = G.obj, ky2 = O && O.k === 'rescue' && O.st === 'chained' ? Math.min(ky0, (ky0 * 2 + O.y) / 3 + 0.8 * T) : ky0; camUpdate(dtReal, clamp(kx2, CX - 0.7 * T, CX + 0.7 * T), clamp(ky2 + 0.6 * T, 5.2 * T, CAM.y * T), 0, CAM.p, CAM.d, portrait ? CAM.w + 0.9 : 0); }
  else camUpdate(dtReal, clamp(kx, CX - 0.4 * T, CX + 0.4 * T), intro > 0 ? CAM.y * T : ty + (crisisS ? 1.7 * T : 0), 0, intro > 1.2 ? CAM.p + 14 : CAM.p, CAM.d, portrait ? CAM.w : 0);
  return dt;
}
function moveV(u, dt) {
  const v = u.v; if (!v) return;
  // 休息時：慢慢走到火旁邊
  let rw = false; if ((restS || villageS) && u.team === 'p' && u.rx !== undefined && !v.dead) { const dx = u.rx - v.x, dy = u.ry - v.y, d = Math.hypot(dx, dy); if (d > 2) { const k = Math.min(1, 1.5 * T * dt / d); v.x += dx * k; v.y += dy * k; rw = true; v.walkA = Math.atan2(dy, dx); } u.x = v.x; u.y = v.y; }
  else if (!v.dead) { const dx = u.x - v.x, dy = u.y - v.y; v.x += dx * Math.min(1, dt * 14); v.y += dy * Math.min(1, dt * 14); }
  if (v.lunge > 0) v.lunge -= dt; const lk = v.lunge > 0 ? Math.sin(v.lunge / 0.22 * Math.PI) : 0;
  const moving = (restS || villageS) && u.team === 'p' ? rw : !v.dead && u.moving && !(u.stun > 0);
  let face; const tg = u.team === 'e' ? u.tg : null;
  if (rw) face = v.walkA; else if (moving) face = Math.atan2(u.gy - u.y, u.gx - u.x);
  else if (v.look && v.lookT > 0) face = Math.atan2(v.look.y - v.y, v.look.x - v.x);
  else if (u.foe && !u.foe.dead) face = Math.atan2(u.foe.y - u.y, u.foe.x - u.x); // 葛倫：看著正在打的那一個
  else if (tg && !tg.dead) face = Math.atan2(tg.y - u.y, tg.x - u.x);
  else { const dd = o => Math.hypot(o.x - u.x, o.y - u.y), n0 = (u.team === 'p' ? liveE(G) : liveP(G)).sort((a, b) => dd(a) - dd(b))[0];
    // 看著的人不會一直換：新的要近很多才轉頭
    if (!v.watch || v.watch.dead || (n0 && dd(n0) < dd(v.watch) - 0.6 * T)) v.watch = n0; const n = v.watch; face = n ? Math.atan2(n.y - u.y, n.x - u.x) : (u.team === 'p' ? -Math.PI / 2 : Math.PI / 2); }
  if (u.id === 'sitter') face = v.face; /* 坐著的人不轉身 */
  if (u.vil && !(v.lookT > 0)) face = u.face0; /* 村民做自己的事，有人說話才轉頭 */
  if (u.id === 'al' && u.scared && !moving) face += Math.PI; // 怕到不敢看
  if (v.lookT > 0) v.lookT -= dt;
  { const d = angD(face, v.face), mx = 7 * dt; v.face += clamp(d * Math.min(1, dt * 10), -mx, mx); } // 轉身有速度上限：不會一格就甩過去
  const shake = u.id === 'al' && (u.scared || (G.fireT > 0 && u.scared)) && !v.dead ? Math.sin(S.time * 60) * 1.6 : 0;
  v.c.place(v.x + v.lx * lk + shake, v.y + v.ly * lk, v.face); v.c.lock -= dt;
  if (u.vil) { u.habT += dt; const on = u.anim && u.habT % 7 < 4 && !(v.lookT > 0); if (v.c.lock <= 0) v.c.play(on ? u.anim[0] : 'Idle', true, on ? u.anim[1] : 1); }
  else if (!v.dead && v.c.lock <= 0) v.c.play(moving ? 'Running_A' : u.team === 'e' && u.stun > 0 ? 'Hit_A' : u.team === 'e' ? 'Idle_Combat' : u.held ? 'Hit_A' : u.id === 'al' && u.scared ? 'Hit_A' : 'Idle', true, rw ? 0.75 : moving ? 1.2 : u.id === 'al' && u.scared ? 0.35 : 1);
  if (v.flash > 0) { v.flash -= dt; if (v.flash <= 0) v.c.emissive(0, 0); }
  if (u.stun > 0 && Math.random() < 0.2) glow(v.x + rand(-10, 10), 2.6 * v.sc, v.y, 0xfff0a0, 0.35, 0.3);
  if (u.band > 0 && Math.random() < 0.3) { const a = hero('al'); if (a) glow(a.v.x + rand(-8, 8), rand(0.8, 1.8), a.v.y, 0x8aff9a, 0.4, 0.4, { vh: 1 }); }
  v.c.mixer.update(dt); if (v.arm) grip(v, dt);
}
// ---------- 菲雅的繃帶：纏在左手腕上（爸爸的）。回頭找人的時候，她會握一下 ----------
const POSE = (Q.get('pose') || '-1.1,0,0.5,0,0,-1.6').split(',').map(Number);
function wrap(v) { const r = v.c.root, b = r.getObjectByName('wristl') || r.getObjectByName('handl'); v.arm = { u: r.getObjectByName('upperarml'), l: r.getObjectByName('lowerarml') }; v.gw = 0; v.gripT = 0;
  if (!b) return; const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 1.6, 14), new THREE.MeshLambertMaterial({ color: 0xece2cc, emissive: 0x2a2218 }));
  const st = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.35, 14), new THREE.MeshLambertMaterial({ color: 0x8a3a2a })); st.position.y = 0.3; m.add(st); // 一圈舊血跡
  const R = (Q.get('br') || '1.57,0,0').split(',').map(Number); m.rotation.set(R[0], R[1], R[2]); m.position.y = +(Q.get('by') || 0); const k = +(Q.get('bw') || 0.18); m.scale.setScalar(k); b.add(m); v.band = m; }
function grip(v, dt) { if (v.gripT > 0) v.gripT -= dt; const want = v.gripT > 0 || v.gripHold ? 1 : 0; v.gw += (want - v.gw) * Math.min(1, dt * 8); const k = v.gw; if (k < 0.01) return;
  const { u, l } = v.arm; if (u) { u.rotation.x += POSE[0] * k; u.rotation.y += POSE[1] * k; u.rotation.z += POSE[2] * k; } if (l) { l.rotation.x += POSE[3] * k; l.rotation.y += POSE[4] * k; l.rotation.z += POSE[5] * k; } }
const angD = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
function lunge(v, t, amt) { if (!t) return; const dx = t.x - v.x, dy = t.y - v.y, d = Math.hypot(dx, dy) || 1, a = Math.min(amt, d * 0.5); v.lx = dx / d * a; v.ly = dy / d * a; v.lunge = 0.22; look(v, t); }
function look(v, t, s = 0.6) { v.look = { x: t.x, y: t.y }; v.lookT = s; }
// 鐵柵：發紅 → 噴火
function ventFx(dt) {
  for (const v of VENTS) { if (!v.ring) continue;
    const hot = v.st === 'warn' ? 0.35 + (1 - Math.max(0, v.t) / VENT.warn) * 0.6 * (0.7 + 0.3 * Math.sin(S.time * 18)) : v.st === 'burn' ? 1 : 0.25 + 0.08 * Math.sin(S.time * 2 + v.x);
    v.ring.material.opacity = hot;
    if (v.st === 'warn' && Math.random() < 0.35) glow(v.x + rand(-14, 14), 0.2, v.y + rand(-14, 14), 0xff5a1a, rand(0.3, 0.7), 0.5, { vh: 0.8 });
    if (v.st === 'burn') for (let i = 0; i < 3; i++) glow(v.x + rand(-16, 16), rand(0.1, 0.6), v.y + rand(-16, 16), pick([0xff7a20, 0xffb040, 0xff4010]), rand(0.8, 1.8), rand(0.4, 0.7), { vh: rand(3, 6), grow: 0.4 }); }
}
// 敵人的大招：地上紅圈／紅線
function telegraphs() {
  for (const f of G.foes) { const v = f.v; if (!v) continue; const on = !f.dead && f.chan > 0;
    if ((!on || !f.rain) && v.fxs) { for (const x of v.fxs) dropFx(x); v.fxs = null; }
    if (!on && v.fx) { dropFx(v.fx); v.fx = null; continue; } if (!on) continue;
    if (f.id === 'burner') { if (!v.fx) v.fx = teleFx({ kind: 'disc', x: f.x, y: f.y, r: FOE.burner.rad, t: f.chan, max: f.chanMax, col: 0xff7a20 }); v.fx.x = v.x; v.fx.y = v.y; if (Math.random() < 0.7) glow(v.x + rand(-8, 8), rand(0.6, 2), v.y, pick([0xff7a20, 0xffb040]), rand(0.6, 1.2), 0.3, { vh: 2 }); continue; }
    if (f.id === 'hunter' && f.rain) { if (!v.fxs) v.fxs = f.rain.map(q => teleFx({ kind: 'disc', x: q.x, y: q.y, r: FOE.hunter.rainR, t: f.chan, max: f.chanMax, col: MODE.ch === 2 ? 0x8ad0ff : 0xff5a10 })); for (const q of f.rain) if (Math.random() < 0.25) glow(q.x + rand(-20, 20), rand(3, 6), q.y + rand(-20, 20), 0xff7a20, 0.6, 0.3, { vh: -6 }); continue; }
    if (SLAM(f)) { if (!v.fx) v.fx = teleFx({ kind: 'disc', x: f.x, y: f.y, r: FOE[f.id].aoe, t: f.chan, max: f.chanMax, col: 0xff3e10 }); v.fx.x = f.x; v.fx.y = f.y; if (Math.random() < 0.4) glow(v.x + rand(-14, 14), rand(2, 3.5), v.y, 0xff3010, 0.8, 0.3); }
    else { const c = f.id === 'scribe' && !f.curse ? f.corpse : null, tg = c ? null : f.tg;
      if (c && c.v) { if (!v.fx) v.fx = teleFx({ kind: 'disc', x: c.v.x, y: c.v.y, r: 0.7 * T, t: f.chan, max: f.chanMax, col: 0x7a8aff }); }
      else if (tg && tg.v) { const a = Math.atan2(tg.v.y - v.y, tg.v.x - v.x), len = Math.hypot(tg.v.y - v.y, tg.v.x - v.x);
        if (!v.fx) v.fx = teleFx({ kind: 'line', x: v.x, y: v.y, a, len, w: 18, t: f.chan, max: f.chanMax, col: f.id === 'archer' || f.id === 'hunter' ? 0xff3020 : f.id === 'hook' ? 0x7ab0ff : 0x8a70ff }); else { v.fx.a = a; v.fx.len = len; v.fx.x = v.x; v.fx.y = v.y; } }
      if (Math.random() < 0.3) glow(v.x + rand(-6, 6), 2.2, v.y, f.id === 'archer' ? 0xff4020 : f.id === 'hook' ? 0x7ab0ff : 0x8a90ff, 0.8, 0.25); }
  }
}

// ---------- 規則的事件 → 畫面和聲音 ----------
const SHOTCOL = { arrow: 0xffe0a0, snipe: 0xe8ffc0, bolt: 0xff7a20, volley: 0xff4020, curse: 0x8a70ff, curse0: 0x8a90ff };
function playEvents() {
  for (const e of G.ev) if (e[0] === 'spawn' && !e[1].v) addFoe(e[1], false); // 同一格先生出來，後面的特效才找得到它
  for (const e of G.ev) { const [k, u, a] = e; if ((SK.on || PLAY.on || STORY.on && MODE.ch === 1) && SKM) chatter(k, u, a, e); // 草圖的話是第一章的人說的
    if (k === 'beat') { beatFx(u); continue; }
    if (k === 'onbeat') { stats.onb = (stats.onb || 0) + 1; const v = a && a.v; smp('anvil', 0.55, 1.35); if (v) { floatT(v.x, v.y - 18, '叮！', '#ffe070', 22); glow(v.x, 1.2, v.y, 0xffd060, 2.4, 0.5, { grow: 1 }); } const b = document.querySelector(`.sk[data-k="${u}"]`); if (b) { b.classList.remove('gold'); void b.offsetWidth; b.classList.add('gold'); } musSing(lv); learned('onbeat'); if (teachB) { teachB = 0; learned('beat'); hint(''); banner('就是這一下！', '不用火，而且更有力'); } continue; }
    if (k === 'miss') { stats.miss = (stats.miss || 0) + 1; smp('no', 0.5, 0.8); const P = liveP(G); for (const p of P) if (p.v && Math.random() < 0.5) floatT(p.v.x, p.v.y - 10, '？', '#c8b8b0', 16); if (teachB) banner('早了一點', '等金框縮到按鈕上'); else if (!learn.miss) { learned('miss'); hint('喊亂了<small>沒有火、又不是在金框收緊的那一下——<b>下一拍不算</b>（金框變灰）。有火的話照樣可以喊</small>'); slowT = 1.6; } else banner('喊亂了', '下一拍不算'); continue; }
    if (k === 'atk') atk(u, a);
    else if (k === 'shot') { const tag = e[3], dur = e[4], col = u.team === 'e' && tag === 'arrow' ? 0xff6040 : SHOTCOL[tag] || 0xffffff;
      if (tag === 'volley') { u.v.c.once('2H_Ranged_Shoot', 2, 0.5); smp('whoosh', 0.6, 1.5); smp('knife', 0.4, 0.8); }
      shoot(u.v, a, col, dur, tag === 'volley' || tag === 'snipe' ? 0.8 : tag === 'bolt' ? 0.6 : 0.4, tag === 'bolt' ? 0.9 : tag === 'curse' || tag === 'curse0' ? 0.5 : 0.1, 1.5); }
    else if (k === 'hit') hit(u, a, e[3], e[4]);
    else if (k === 'die') { die(u); if (u.team === 'p') stats.fell[u.id] = 1; }
    else if (k === 'nameDrop') { stats.keepN = (stats.keepN || 0) + 1; const v = u.v; if (v) { floatT(v.x, v.y - 24, a ? a : '……', '#ffc070', 15); glow(v.x, 0.6, v.y, 0xffa040, 1.4, 0.9, { vh: 2 }); } smp('whisper', 0.35, 1.2);
      if (!learn.nameDrop && !teachB && !focusF) { learned('nameDrop'); hint(`骷髏散掉，留下一點火<small>阿爾聽到火裡有一個名字：「${a || '……'}」</small>`, 1); slowT = 1.8; } }
    else if (k === 'nameKeep') { const v = u.v; if (v) floatT(v.x, v.y - 24, `阿爾記下：${a || '……'}`, '#ffe0a0', 14); }
    else if (k === 'nameBurn') { stats.burnN = (stats.burnN || 0) + 1; nameFloat(u); smp('whisper', 0.4, 0.7); rec(`燒掉名字：${u || '（沒有名字）'}`);
      if (!learn.nameBurn && !teachB) { learned('nameBurn'); hint(`用火喊人——火裡的名字散了<small>……${u || '（想不起來）'}。阿爾想不起來了。<br>在金框收緊的那一下喊，就不用燒火</small>`, 1); slowT = 2.2; } }
    else if (k === 'tele') tele(u);
    else if (k === 'slam') slam(u);
    else if (k === 'slamHit') { if (a > 0) { stats.landed.slam++; S.shake = 16; smp('heavy', 0.8, 0.8); smp('boom', 0.6, 0.7); flash(u.x, u.y, 0xff5020, 0.4, 220); ringFx(u.x, u.y, FOE.brute.aoe * 1.1, 0xff4020, 0.5); burst(u.x, u.y, '#c8a080', 30, 220, 0.7, 0.3, 3); duck(1.5, 0.4); } else { smp('heavy', 0.6, 1); burst(u.x, u.y, '#c8a080', 20, 160, 0.6, 0.3, 3); ringFx(u.x, u.y, FOE.brute.aoe * 1.1, 0xff8040, 0.4); } }
    else if (k === 'escaped') { if (u.id !== 'gren') { stats.escaped++; floatT(u.x, u.y, '躲開了', '#c8ffb0', 14); } }
    else if (k === 'blocked') blocked(u);
    else if (k === 'thunk') { stats.thunk++; smp('chop', 0.5, 1.2); smp('knife', 0.3, 0.7); for (let i = 0; i < 8; i++) glow(u.x, 1.4, u.y, 0xd8c8a0, 0.3, 0.35, { vx: rand(-80, 80), vy: rand(-80, 80), vh: rand(0, 3) }); floatT(u.x, u.y, '篤！', '#e8d8b0', 15); }
    else if (k === 'bodyblock') { stats.body++; if (e[3]) stats.bodyFor[e[3].id] = (stats.bodyFor[e[3].id] || 0) + 1; if (++bodyN <= 2) beat(0.6); const g = u.v; smp('clash', 0.6, 1.2); smp('anvil', 0.4, 1.4); for (let i = 0; i < 10; i++) glow(g.x, 1.5, g.y - 8, 0xffe090, 0.4, 0.35, { vx: rand(-120, 120), vy: rand(-120, 40), vh: rand(1, 4) }); floatT(g.x, g.y - 10, '用盾接住', '#ffe070', 16); g.c.once('Hit_A', 1.4, 0.3);
      const k2 = liveP(G).filter(p => p.id !== 'gren').sort((p, q) => Math.hypot(p.x - u.x, p.y - u.y) - Math.hypot(q.x - u.x, q.y - u.y))[0]; if (k2 && Math.random() < 0.5) after(0.6, () => k2.id === 'al' ? line('al', 'thanks') : say('fia', '……謝了。', 1.4)); }
    else if (k === 'say') { const id = u.id; if (u.dead) continue; if (id === 'al' && a === 'scared') stats.scared++; if (id === 'fia' && a === 'bandage') stats.band++; line(id, a, a === 'scared' ? 2.2 : 1.8); }
    else if (k === 'scared') { smp('whisper', 0.3, 1.4); memCap('al', 'shaken', '又縮起來了'); }
    else if (k === 'calm') { const g = hero('gren'); if (g && !g.dead && Math.hypot(g.x - u.x, g.y - u.y) < 1.9 * T) memCap('al', 'trust', '在葛倫身邊定下來了'); }
    else if (k === 'bandage') { smp('cloth', 0.5); look(u.v, a, 2.2); }
    else if (k === 'heal') floatT(u.x, u.y, '+' + a, '#7aff8a', 12);
    else if (k === 'raise') { const c = a, w = c.v; stats.landed.raise++; w.dead = false; w.c.final = false; w.c.lock = 0; w.c.once('Spawn_Ground_Skeletons', 1.3); floatT(w.x, w.y, '又站起來了', '#9ab0ff', 17); shoot(u.v, w, 0x8a90ff, 0.3, 0.8, 1.2, 2); ringFx(w.x, w.y, 40, 0x8aa0ff, 0.5); smp('spell', 0.45, 0.7); smp('bones', 0.4, 0.8); burst(w.x, w.y, '#9ab0ff', 14, 80, 0.7); say('al', '它、它又起來了！'); }
    else if (k === 'curse') { u.v.c.once('Spellcast_Shoot', 1.3, 0.5); smp('whisper', 0.5); smp('spell', 0.3, 0.6); }
    else if (k === 'volley') { /* 箭在 shot 裡 */ }
    else if (k === 'hooked') { const kid = a, kv = kid.v; stats.landed.hook++; stats.hookedBy[kid.id] = (stats.hookedBy[kid.id] || 0) + 1; u.v.c.once('2H_Ranged_Shoot', 1.6, 0.5); smp('chain', 0.8, 0.9); smp('whoosh', 0.5, 0.8); voice(VO[kid.id] + '_hurt', 0.6); S.shake = Math.max(S.shake, 8);
      after(0.45, () => floatT(kid.v.x, kid.v.y, '被鉤走了！', '#9ac8ff', 18)); if (kid.id === 'fia' && memCap('fia', 'bold', '沒躲，被鉤走了')) say('fia', '嘖——太大意了！', 1.8); else line(kid.id, 'hooked', 1.8); tracers.push({ a: u.v, b: kv, col: '#9ac8ff', t: 0.4, w: 4 }); if (kid.id === 'al') after(0.9, () => say('fia', '阿爾！', 1.4)); }
    else if (k === 'released') { /* 鍊子鬆開：畫面上鍊子消失就好 */ }
    else if (k === 'cut') { stats.cut++; beat(0.8); caption('gren', '砍斷鍊子', LOOK.gren.col); const g = hero('gren'); smp('clash', 0.7, 0.9); smp('chain', 0.6, 1.4); floatT(u.v.x, u.v.y, '鍊子斷了！', '#ffe070', 20); if (g && !g.dead) { line('gren', 'cut', 1.6); for (let i = 0; i < 10; i++) glow(u.v.x, 1.4, u.v.y, 0xc8d8ff, 0.4, 0.4, { vx: rand(-120, 120), vy: rand(-120, 120), vh: rand(0, 3) }); } }
    else if (k === 'hookMiss') { stats.hookMiss++; beat(0.6); u.v.c.once('2H_Ranged_Shoot', 1.6, 0.5); smp('chain', 0.6, 1.2); smp('anvil', 0.35, 1.6); floatT(a.x, a.y, '噹！', '#c8d8ff', 16); for (let i = 0; i < 8; i++) glow(a.x, 1.4, a.y, 0xc8d8ff, 0.3, 0.35, { vx: rand(-80, 80), vy: rand(-80, 80), vh: rand(0, 3) }); }
    else if (k === 'hookShield') { u.v.c.once('2H_Ranged_Shoot', 1.6, 0.5); smp('chain', 0.6, 1.1); smp('clash', 0.5, 1.2); floatT(a.v.x, a.v.y, '勾在盾上', '#ffe070', 15); }
    else if (k === 'ventWarn') { if (!learn.vent && !G.done) { learned('vent'); hint('地上的鐵柵在發紅——要噴火了<small>他們看得到，會自己躲開</small>'); slowT = 1.6; } smp('power', 0.18, 0.5); }
    else if (k === 'ventFire') { smp('boom', 0.35, 1.5); smp('spell', 0.25, 0.5); flash(u.x, u.y, 0xff6a20, 0.25, 90); S.shake = Math.max(S.shake, 2); }
    else if (k === 'ventDodge') { stats.ventDodge++; }
    else if (k === 'ventHit') { if (u.team === 'p') stats.ventHit++; }
    else if (k === 'intent') intent(u, a, e[3], e[4]);
    else if (k === 'chk') chk(u, a, e[3], e[4], e[5]);
    else if (k === 'found') { found(u, a); stats.found[a.id] = (stats.found[a.id] || 0) + 1; }
    else if (k === 'burst') burstFx(u);
    else if (k === 'burstBlock') { floatT(u.v.x, u.v.y, '整個擋住', '#ffe070', 17); smp('anvil', 0.5, 1.2); }
    else if (k === 'call') call(u, a);
    else if (k === 'self') { const t = SKM && !(STORY.on && MODE.ch !== 1) && SKM.self(u); if (t) say(t[0], t[1], 1.5); }
    else if (k === 'crisis') openCrisis(u);
    else if (k === 'pulled') { const t = SKM && SKM.pulled(u, a); if (t) say(u.id, t, 1.6); rec(`${NM(u.id)}把${NM(a.id)}拉起來了・第${G.t.toFixed(1)}秒`); }
    else if (k === 'fizzle') { say('al', '啊……！', 1.4); if (u.v) floatT(u.v.x, u.v.y, '火散了', '#c8b8b0', 18); smp('no', 0.4, 0.8); rec('阿爾念到一半被打到，火散了'); }
    else if (k === 'dare') { say('al', '燒、燒出來了！', 1.8); floatT(u.v.x, u.v.y, '不抖了', '#ffd080', 18); rec('阿爾抖著手放出火團'); }
    else if (k === 'brace') brace(u);
    else if (k === 'dash' && e[4] === 'roll') { const v = u.v; if (v) { v.c.once('Dodge_Forward', 1.6, 0.1); smp('whoosh', 0.4, 1.4); } }
    else if (k === 'dash') { const v = u.v; if (v) { v.c.once('1H_Melee_Attack_Slice_Horizontal', 2.2, 0.1); smp('whoosh', 0.55, 1.15); if (e[3]) { smp('clash', 0.4, 1.2); S.shake = Math.max(S.shake, 4); } for (let i = 0; i < 8; i++) glow(v.x + (a.x - v.x) * i / 8, 0.6, v.y + (a.y - v.y) * i / 8, 0xffe0a0, 0.6, 0.35); if (e[3] >= 2) after(0.15, () => floatT(a.x, a.y - 14, `撞開 ${e[3]} 個`, '#ffcf6b', 15)); } }
    else if (k === 'objDone') objDone(u);
    else if (k === 'swap') kidSwap(u, a);
    else if (k === 'swapBack') kidBack(u, a);
    else if (k === 'objSeg') { for (const p of G.party) if (p.v) { p.v.x = p.x; p.v.y = p.y; } cam.ready = false; $('fade').style.transition = 'none'; $('fade').style.opacity = 0.85; requestAnimationFrame(() => { $('fade').style.transition = 'opacity .5s'; $('fade').style.opacity = 0; }); banner(`第 ${u} 段／${a}`, '再往前'); rec(`衝過去：第 ${u} 段・第${G.t.toFixed(1)}秒`); smp('door', 0.4); }
    else if (k === 'objFail') { smp('chain', 0.6, 0.7); smp('chain', 0.4, 0.6, 0.5); rec('沒救到被鍊住的人'); banner('沒救到', '他被拖進黑暗裡了'); smp('doom', 0.4); after(0.8, () => say(hero('fia') && !hero('fia').dead ? 'fia' : 'gren', '……他剛剛還在喊。', 2)); }
    else if (k === 'dodged') { if (u.v && Math.random() < 0.5) floatT(u.v.x, u.v.y - 12, '閃過', '#d0f0ff', 13); }
    else if (k === 'snipe') snipe(u, a);
    else if (k === 'cast') { cast(u, a); if (a) stats.fireScared++; }
    else if (k === 'break') { const v = u.v; stats.broke++; learned(u.id === 'hook' ? 'hook' : 'snipe'); if (v.fx) { dropFx(v.fx); v.fx = null; } after(0.07, () => { floatT(v.x, v.y, '打斷！', '#fff3e0', 22); ringFx(v.x, v.y, 50, 0xfff0a0, 0.35); smp('clash', 0.6, 1.3); smp('bell', 0.35, 1.6); for (let i = 0; i < 8; i++) glow(v.x, 2, v.y, 0xfff0a0, 0.4, 0.45, { vx: rand(-90, 90), vy: rand(-90, 90), vh: rand(0, 3) }); v.c.once('Hit_A', 1, 0.6); }); }
    else if (k === 'boom') boom();
    else if (k === 'rain') { S.shake = 10; smp('boom', 0.6, 1.2); smp('heavy', 0.4, 1.3); for (const q of a || []) { const ice = MODE.ch === 2; ringFx(q.x, q.y, FOE.hunter.rainR, ice ? 0xa8e0ff : 0xff6a20, 0.4); burst(q.x, q.y, ice ? '#d8f0ff' : '#ff9040', 18, 160, 0.6); for (let i = 0; i < 5; i++) glow(q.x + rand(-20, 20), 0.5, q.y + rand(-20, 20), ice ? pick([0xa8e0ff, 0xffffff]) : pick([0xff7a20, 0xffb040]), rand(0.8, 1.6), 0.5, { vh: 3 }); } if (MODE.ch === 2) for (const p of liveP(G)) if (p.frost > 0 && p.v) { floatT(p.v.x, p.v.y - 10, '凍住了', '#bfe8ff', 15); p.frost = 0; } }
    else if (k === 'hunterPause') { const fi = a; bossBar.pause = 1; setDrone('quiet'); const gr = hero('gren'); if (MODE.ch === 1 && fi && fi.v) { look(u.v, fi.v, 3.2); fi.v.gripT = 2.5; } else if (gr && gr.v) look(u.v, gr.v, 3.2); const P = BT().pause; after(0.3, () => bubble(u.v, P[0][1], 2.6)); if (P[1]) after(1.6, () => say(P[1][0], P[1][1], 1.6)); beat(1.2); after(3.3, () => setDrone('gate')); }
    else if (k === 'hunterCall') { bubble(u.v, pick(BT().call), 2); smp('doom', 0.5, 0.8); S.shake = 8; }
    else if (k === 'spawn') { if (!u.v) addFoe(u, false); }
    else if (k === 'wall') wallFx(u, a);
    else if (k === 'wallEnd') { smp('cloth', 0.3, 0.6); }
    else if (k === 'charge') chargeFx(u, a);
    else if (k === 'counter') { const v = u.v; floatT(v.x, v.y, '反擊！', '#ffcf6b', 18); smp('clash', 0.6, 1.1); smp('heavy', 0.3, 1.4); ringFx(v.x, v.y, 30, 0xffcf6b, 0.3); if (a.v) a.v.c.once('Hit_A', 1, 0.6); }
    else if (k === 'wave') wave(u);
    else if (k === 'down') { stats.downs = (stats.downs || 0) + 1; rec(`${NM(u.id)}倒地・第${G.t.toFixed(1)}秒・火剩${Math.floor(G.energy)}`); }
    if (k === 'down') { const CH = MODE.ch; if (PLAY.on) { stats.downN = (stats.downN || 0) + 1; }
      else if (CH === 1) { if (!stats.downN && !learn.down1) { stats.downN = 1; learned('down1'); hint(`${NM(u.id)}倒在地上<small>14 秒內按${NM(u.id)}的按鈕喊${VILHE(u)}起來（一場一次）。在「叮」的那一下喊：不用火，站得更穩。時間到了，這一場就起不來；全倒下就輸了</small>`); slowT = 1.8; } else if (!focusF && !SK.on) { slowT = Math.max(slowT, 0.6); banner(`${NM(u.id)}倒下了`, '等「叮」喊名字'); } }
      else if (CH === 2) { if (!stats.downN && !learn.burn) { stats.downN = 1; learned('burn'); hint(`${NM(u.id)}倒在火裡<small>在這裡倒下不會死。8 秒後會自己站起來，但會燒掉一段記憶（燒到第三段，就再也站不起來）。快按${u.id === 'gren' ? '葛倫' : '他'}的按鈕喊名字，就不會忘（不用火，一場一次）</small>`); slowT = 1.8; } else if (!focusF) { slowT = Math.max(slowT, 0.7); banner(`${NM(u.id)}倒下了`, '快喊他的名字'); } }
      else { const mi = hero('rock'), can = u.id !== 'rock' && mi && !mi.dead; if (!learn.pull && can) { learned('pull'); hint(`${NM(u.id)}倒下了<small>按${u.id === 'gren' ? '葛倫' : NM(u.id)}的按鈕，米拉會把${u.id === 'gren' ? '你' : '他'}拉起來——<b>每拉一次，她就忘掉一件事</b>。${u.id === 'gren' ? '6 秒內沒人拉，這一趟就結束' : '不拉，他這一場就起不來'}</small>`); slowT = 2.2; } else if (!focusF) { slowT = Math.max(slowT, 0.7); banner(`${NM(u.id)}倒下了`, can ? (u.id === 'gren' ? '拉不拉？不拉這一趟就結束' : '拉不拉？') : '米拉也倒下了'); } } }
    else if (k === 'up' && a === 'lift') { musSing(lv); rec(`莫娜把${NM(u.id)}拉起來・第${G.t.toFixed(1)}秒`); if (u.v) after(0.1, () => floatT(u.v.x, u.v.y - 12, '拉起來了', '#ffe0a0', 17)); after(0.5, () => say(u.id, SKM.liftUp(u.id), 1.8)); }
    else if (k === 'up' && a === 'lamp') { rec(`${NM(u.id)}被燈照著，撐起來了・第${G.t.toFixed(1)}秒`); if (u.v) after(0.2, () => floatT(u.v.x, u.v.y - 12, '燈照著，撐起來了', '#ffe0a0', 17)); after(0.6, () => say(u.id, SKM.lampUp(u.id), 1.8)); }
    else if (k === 'up' && a !== 'kid') { rec(`${NM(u.id)}站起來（${a === 'call' ? '被喊名字' : a === 'pull' ? (SK.on ? '被拉起來' : '被米拉拉起來') : a === 'burn' ? '燒掉一段記憶' : '打完了'}）・第${G.t.toFixed(1)}秒`); }
    if (k === 'up') { const v = u.v; if (!v) continue; v.dead = false; v.c.final = false; v.c.lock = 0; v.c.once('Jump_Full_Short', 0.9, 0.9, 1); after(0.9, () => v.c.play('Idle')); floatT(v.x, v.y, a === 'call' || a === 'pull' ? '撐起來了' : '站起來了', '#ffe0a0', 18);
      if (a === 'call') { if (u.id === 'gren') say('fia', MODE.ch === 2 ? '葛倫！你女兒還在等你！' : MODE.ch === 1 ? '莫娜姊！起來！' : '葛倫叔！', 1.8); else say('gren', `${NM(u.id)}！起來！`, 1.6); after(0.9, () => line(u.id, 'low', 1.6)); smp('anvil', 0.4, 1.2); beat(0.8); }
      if (a === 'pull') { const mi = hero('rock'); stats.pulls = (stats.pulls || 0) + 1; if (mi && mi.v) { lunge(mi.v, v, 0.4 * T); mi.v.c.once('Spellcast_Raise', 1.4, 0.6); glow(mi.v.x, 1.2, mi.v.y, 0xffe0a0, 3, 0.8, { grow: 1 }); } say('rock', u.id === 'gren' ? '爸——起來！' : `${NM(u.id)}，抓住我！`, 1.8); smp('anvil', 0.5, 1.0); smp('whisper', 0.5, 0.8); beat(1.0); if (onPull) after(0.3, () => { const t = onPull(); if (t) { banner(`米拉忘了：${t}`, '拉一次，忘一件'); rec(`米拉忘了：${t}`); waveLabel(); } }); } }
    else if (k === 'gone') { rec(`${NM(u.id)}回不來了・第${G.t.toFixed(1)}秒`); }
    else if (k === 'burnMem') { rec(`燒掉：${BURN[u.id][a - 1]}・第${G.t.toFixed(1)}秒`); const t = BURN[u.id][a - 1]; stats.burned = (stats.burned || []).concat([[u.id, a]]); S.shake = 6; smp('doom', 0.5, 0.8); smp('whisper', 0.5, 0.7); duck(3, 0.3); beat(1.2); banner(t, a === 3 ? '想不起來了' : '燒掉了'); if (u.v) for (let i = 0; i < 18; i++) glow(u.v.x + rand(-14, 14), rand(0.4, 1.6), u.v.y + rand(-10, 10), 0xffa050, rand(0.4, 0.9), rand(1.2, 2.2), { vh: rand(0.8, 1.8) }); }
    else if (k === 'out') { rec(`${NM(u.id)}這一場起不來了・第${G.t.toFixed(1)}秒`); if (u.v) floatT(clamp(u.v.x, CX - 1.4 * T, CX + 1.4 * T), u.v.y, `${NM(u.id)}起不來了`, '#c8b8b0', 16); }
    if (k === 'gone') { const v = u.v; stats.vilGone = u.id; S.shake = 6; smp('doom', 0.6, 0.7); duck(4, 0.2); setDrone('quiet'); if (v) { floatT(clamp(v.x, CX - 1.4 * T, CX + 1.4 * T), v.y, `${NM(u.id)}沒有再站起來`, '#c8b8b0', 18); for (let i = 0; i < 12; i++) glow(v.x + rand(-10, 10), 0.6, v.y + rand(-10, 10), 0xffa060, 0.5, 1.4, { vh: rand(0.6, 1.4) }); } after(1.2, () => say('al', `${NM(u.id).slice(0, 1)}、${NM(u.id)}${u.id === 'mona' ? '姊' : '哥'}……`, 2.2)); }
    else if (k === 'shove') { const v = a.v; S.shake = Math.max(S.shake, 9); smp('heavy', 0.6, 1.1); smp('clash', 0.5, 0.9); if (u.v) { lunge(u.v, v, 0.3 * T); u.v.c.once('1H_Melee_Attack_Slice_Horizontal', 2, 0.4); } after(0.05, () => { floatT(v.x, v.y, '撞開！', '#ff9a8a', 21); ringFx(v.x, v.y, 40, 0xff8a7a, 0.3); }); learned('shove'); }
    else if (k === 'knock') { const v = a.v; floatT(v.x, v.y - 8, '弓被打掉', '#ffb0a0', 15); smp('clash', 0.4, 1.4); if (Math.random() < 0.4) line('mona', 'knock', 1.4); }
    else if (k === 'bread') { const v = u.v; v.c.once('Spellcast_Raise', 1.6, 0.6); smp('cloth', 0.5, 0.9); glow(v.x, 1.4, v.y, 0xffd890, 4, 0.5, { grow: 1 }); ringFx(v.x, v.y, 2.6 * T, 0xffd890, 0.5); floatT(v.x, v.y, '分麵包', '#ffe0a0', 18); learned('bread'); }
    else if (k === 'gave') { const t = a; if (t && t.v) { look(u.v, t.v, 1); floatT(t.v.x, t.v.y - 10, '咬了一口', '#ffe0a0', 13); smp('cloth', 0.35, 1.3); if (t.id === 'al' && Math.random() < 0.5) after(0.5, () => line('al', 'thanks')); } }
    else if (k === 'umbrella') { const t = a; if (t && t.v && !stats.umbN) { stats.umbN = 1; floatT(t.v.x, t.v.y, '盾罩住了', '#ffe070', 16); smp('anvil', 0.4, 1.5); } stats.umb = (stats.umb || 0) + 1; }
    else if (k === 'rainBurn') { const v = u.v; floatT(v.x, v.y - 14, ['', '火箭雨', '霜', '鐵水'][MODE.ch] + '被燒掉了！', '#ffb040', 20); S.shake = 12; beat(0.8); }
    else if (k === 'guardEnd') { const g = hero('gren'); if (g && !g.dead) floatT(g.v.x, g.v.y, '架勢解除', '#c8b890', 12); }
    else if (k === 'both') { const ar = a, nm = FOE[ar.id].n; bothN++; floatT(ar.x, ar.y, ar.id === 'archer' ? '弓手也在瞄準！' : ar.id === 'hook' ? '鉤手也在甩鍊子！' : '抄寫者也在念咒！', '#ff6040', 17); smp('bell', 0.35, 0.8);
      if (bothN === 1) { banner('兩邊一起來！', G.energy >= 5 ? `火夠兩個都接——先擋重擊，再打斷${nm}` : '火只夠一邊——保誰？'); if (!learn.both && !focusF) { slowT = 2.2; hint(G.energy >= 5 ? `重擊和${nm}一起來！<small>擋下 3＋點射 2，兩個都按</small>` : `重擊和${nm}一起來，火只夠一邊！<small>葛倫可能會自己去擋箭——但那樣誰擋重擊？</small>`); learned('both'); } } }
  }
  G.ev.length = 0;
}
// 他們自己決定的那一刻：頭上一個「！」、一句話、要去哪的虛線、上方一行字、每個人自己的一聲；重要的放慢一下
const NM = id => !LOOK[id] ? '' : G && MODE.ch === 2 && id !== 'gren' && burnOf(G, id) >= 3 ? '？' : LOOK[id].n, VILHE = u => u.id === 'rock' ? '他' : '她';
const CAP = { save: (u, t) => `去救${NM(t.id)}`, cover: (u, t) => `替${NM(t.id)}擋箭`, intercept: (u, t) => `攔住撲向${NM(t.id)}的骷髏`, help: () => '去幫阿爾綁繃帶', hide: () => '躲到葛倫身後',
  duck: () => '躲開瞄準', vent: () => '避開要噴火的鐵柵', dodge: () => '躲開重擊', stand: () => '被瞄準也不躲，先射', give: (u, t) => `塞一塊麵包給${NM(t.id)}`, rush: (u, t) => `衝去打${FOE[t.id] ? FOE[t.id].n : '後面那個'}` };
// 他們記得的事：說什麼、叫什麼、下一場會怎樣、畫面上解釋「為什麼」的那半句
const SCARED_FX = '一開始就很怕；更容易縮起來，也比較難定下來', BRAVE_FX = '一開始沒那麼怕；就算在怕，火團也念得比較快';
const MEM = {
  al: { trust: m => ({ say: `葛倫叔替我擋了${m.n >= 3 ? '好幾' : m.n === 1 ? '一' : '兩'}箭……`, t: '信任葛倫', fx: '怕的時候，待在葛倫身邊會定得比較快', why: '他記得葛倫替他擋過箭' }),
    brave: m => m.scared ? { say: '我那時候好怕……可是火還是出來了。', t: '比較敢', fx: BRAVE_FX, why: '上一場他怕的時候還是放出來了' } : { say: '我……我放出火團了。', t: '比較敢', fx: BRAVE_FX, why: '上一場他放出過火團' },
    shaken: m => m.fell ? { say: '我、我剛剛……倒下去了……', t: '嚇壞了', fx: SCARED_FX, why: '上一場他倒下過' } : { say: '我、我一直在發抖……', t: '嚇壞了', fx: SCARED_FX, why: '上一場他嚇壞了' } },
  fia: { bold: m => ({ say: `打斷了 ${m.n} 次，看到沒？`, t: '有自信', fx: '被瞄準也不太躲，繼續射——但也比較容易中招', why: '上一場她點射很準' }),
    carer: m => ({ t: '照顧阿爾', fx: '阿爾一受傷，她會更早跑去幫他綁', ...(m.fell ? { say: '……下次我會看好他。', why: '上一場阿爾倒下了' } : m.self ? { say: '我居然倒下了……阿爾，你別學我。', why: '上一場她自己也倒下過' }
      : m.n ? { say: '那傢伙，沒有我不行。', why: '上一場也是她幫他綁的' } : { say: '阿爾，你流血了，別逞強。', why: '上一場阿爾傷得不輕' }) }) },
  gren: { guard: m => ({ say: `……是我沒護住${NM(m.who)}。`, t: '不再離開他們', fx: '更貼著孩子、更搶著護', why: `上一場沒護住${NM(m.who)}` }) },
};
const PLACETXT = { trust: '躲在葛倫身後', brave: '往前站一步', shaken: '縮在最後面的角落', carer: '守在阿爾旁邊', bold: '往前站一步', guard: '緊跟著孩子' };
const memOf = (id, k) => { const m = run && run.carry && run.carry.tr[id].find(m => m.k === k); return m ? MEM[id][k](m) : null; };
const memLines = c => { const L = []; for (const id of ['gren', 'fia', 'al']) for (const m of c.tr[id]) L.push([id, MEM[id][m.k](m).say, 2.6, m.k]); if (!c.tr.gren.length) L.push(['gren', '走吧，跟緊我。', 2.2]); return L.length > 1 ? L : PLACE[lv].lines; };
// 記得的事派上用場：上方一行「做什麼——為什麼」；第一次出現放慢一下
function memCap(id, k) { const M = memOf(id, k); if (!M) return false; memN[k] = (memN[k] || 0) + 1; return true; }
const heat = () => Math.min(1, liveE(G).length / 6 + (G.enc && G.enc.kind === 'boss' ? 0.4 : 0) + (liveP(G).length < G.party.length ? 0.2 : 0));
function beatFx(n) { const loud = { hall: 0.22, lib: 0.28, forge: 0.36 }[lv] || 0.3, boss = G.enc && G.enc.kind === 'boss'; musBeat(n, G.beatP / Math.max(0.2, ts), lv, heat(), boss, MODE.ch === 3); if (MODE.ch === 3) smp('bell', 0.3, n % 4 ? 1.0 : 1.19); else smp('anvil', boss ? 0.5 : loud, boss ? 1.05 : 0.9);
  const bb = $('beatBar'); if (bb) { bb.classList.remove('hit'); void bb.offsetWidth; bb.classList.add('hit'); }
  if (lv === 'lib' && !boss) after(G.beatP * 0.5, () => { if (!G || G.done) return; smp('anvil', 0.12, 0.7); const b2 = $('beatBar'); if (b2) { b2.classList.remove('echo'); void b2.offsetWidth; b2.classList.add('echo'); } if (!learn.echo) { learned('echo'); hint('書庫有回音<small>小聲的那一下是回音，不算。金框收緊、按鈕變金色，才是葛倫叔敲的</small>', 1); slowT = 1.4; } });
  if (MODE.ch === 3 && !learn.song && intro <= 0 && n >= 2) { learned('song'); hint('米拉在哼冬至的歌<small>跟第一章一樣：金框收緊、按鈕變金色的那一下喊人，不用火、更有力</small>'); slowT = 1.8; }
  if (MODE.ch === 1 && !learn.beat && !teachB && intro <= 0 && n >= 2) { teachB = 1; hint('葛倫叔在下面敲鐵<small>看下面的按鈕：<b>金框收緊、按鈕變金色</b>的那一下，按任何一個人<br>這一下喊人不用火，而且更有力（有聲音的話，就是「叮」）</small>', 1); }
  else if (teachB && ++teachB > 6) { teachB = 0; learned('beat'); hint(''); } }
function beat(t = 0.7) { if (focusF || slowT > 0 || beatCd > 0 || G.done) return; beatT = t; beatCd = 3; }
// 上方字幕拿掉了（替玩家下結論、洩題）；只留角色自己頭上的話
function caption() { cap = null; }
function intent(u, kind, tgt, m) {
  const v = u.v; if (!v || u.dead) return; const col = LOOK[u.id].col;
  marks.push({ v, t: 0.9, col }); if (u.goal) paths.push({ u, g: { x: u.goal.x, y: u.goal.y }, t: 1.2, col });
  if (kind === 'cover' || kind === 'intercept' || kind === 'save' || kind === 'duck' && u.id === 'fia' || kind === 'dodge' || kind === 'vent' || kind === 'help' || kind === 'hide' || kind === 'stand' || kind === 'give' || kind === 'rush') line(u.id, kind, 1.6);
  if (kind === 'place') { memCap(u.id, m, PLACETXT[m]); return; }
  if (CAP[kind] && tgt !== undefined && !(m && memCap(u.id, m, CAP[kind](u, tgt || {})))) caption(u.id, CAP[kind](u, tgt || {}), col);
  if (u.id === 'gren') { smp('cloth', 0.45, 0.8); voice('g_eff', 0.3, 0.5); } else if (u.id === 'fia') { smp('whoosh', 0.35, 2.3); smp('step', 0.3, 1.4); } else { smp('whisper', 0.25, 1.7); smp('step', 0.25, 1.1); }
  if (kind === 'save') { beat(0.9); smp('chain', 0.3, 1.3); }
}
// 菲雅的習慣：敵人倒下 → 回頭找人。轉身（背對敵人）、握一下繃帶、一句話、一個小聲音
const WHY_KEY = 'ember-story-fia';
const habit = (() => { try { return JSON.parse(localStorage.getItem(WHY_KEY) || '{}'); } catch (e) { return {}; } })();
if (Q.get('fian')) habit.n = +Q.get('fian'); if (Q.get('why') === '0') habit.why = 0;
const saveHabit = () => { try { localStorage.setItem(WHY_KEY, JSON.stringify(habit)); } catch (e) { /* 沒差 */ } };
function chk(f, at, lost, deadAl, who) {
  const v = f.v; if (!v || f.dead) return; stats.chk++; habit.n = (habit.n || 0) + 1; saveHabit();
  if (at && at.v) look(v, at.v, HABIT.look); v.gripT = HABIT.look * 0.8;
  smp('cloth', 0.3, 1.6); after(0.25, () => smp('step', 0.18, 1.8));
  if (lost) { stats.lost++; line('fia', 'lost', 1.6); caption('fia', `看不到${NM(lost.id)}，走過去找`, LOOK.fia.col); return; }
  if (deadAl && at && at.id === 'al') return; // 她還是回頭看了他，什麼都沒說
  // 說什麼看剛剛是誰出事；不是每次都開口
  if (Math.random() < 0.75) after(0.3, () => line('fia', who && who.id === 'al' ? 'chkAl' : who && who.id === 'fia' ? 'chkSelf' : 'chk', 1.4));
  const a = hero('al'); if (a && !a.dead && at === a && Math.random() < 0.5) after(1.0, () => line('al', a.scared ? 'hereScared' : 'here', 1.4));
}
function found(f, o) { if (o.dead) return; look(f.v, o.v, 0.7); f.v.gripT = 0.5; after(0.35, () => line(o.id, o.id === 'al' && o.scared ? 'hereScared' : 'here', 1.5)); }
// 「為什麼」：她的習慣出現夠多次之後，下一次打贏，演一次（三句以內、鏡頭靠過去、握著繃帶）。之後習慣不變
const WHY_AT = +(Q.get('whyat') || 7);
function why(done) {
  const f = hero('fia'), a = hero('al'), g = hero('gren'), ask = a && !a.dead ? a : g; if (!f || f.dead || !ask || ask.dead) return false;
  habit.why = 1; saveHabit(); setDrone('quiet'); for (const p of G.party) if (p.v) p.v.c.lock = 0; $('hud').classList.add('hide'); cap = null; bubbles = [];
  whyS = { t: 0, f, done, ask };
  const fv = f.v, up = { x: fv.x, y: fv.y - 400 }, down = { x: fv.x + 40, y: fv.y + 400 };
  const S0 = [[0.8, () => { look(fv, ask.v, 2.4); look(ask.v, fv, 9); bubble(ask.v, ask.id === 'al' ? '……你每次都回頭看。' : '……你每次都回頭看。', 2.4); }],
    [3.4, () => { look(fv, down, 2.6); fv.gripHold = true; smp('cloth', 0.35, 1.2); bubble(fv, '這是我爸的。', 2.2); }],
    [5.8, () => { look(fv, down, 3.2); bubble(fv, '他下去那年，我在村口等了一整個冬天。', 3.2); }],
    [9.4, () => { fv.gripHold = false; look(fv, up, 9); smp('bell', 0.18, 0.7); bubble(fv, '……他的箭，應該還在下面。', 3.2); }],
    [13.0, () => { whyS = null; showEnd(); }]];
  for (const [t, fn] of S0) after(t, fn); return true;
}
// 你喊，他們回應
function call(k, u) { if (SK.on || STORY.on && MODE.ch === 1) return;
  if (STORY.on) { if (k === 'guard') line('gren', 'guard', 1.2); if (k === 'snipe') line('fia', 'snipe', 1.2); if (k === 'shove') line('mona', 'shove', 1.2); if (k === 'bread') line('rock', 'bread', 1.4); if (k !== 'fire') return; }
  const L = { guard: callOf(G, 'guard') === 'charge' && !liveE(G).some(f => SLAM(f) && f.chan > 0) ? '葛倫，撲！' : '葛倫，擋！', snipe: `${NM('fia')}！`, fire: callOf(G, 'fire') === 'wall' ? '阿爾，火牆！' : '阿爾，燒！', shove: `${NM('mona')}！`, bread: `${NM('rock')}！` }; floatT(CX, 10.2 * T, L[k], '#ffffff', 18);
  if (k === 'guard') line('gren', 'guard', 1.2); if (k === 'snipe') line('fia', 'snipe', 1.2); if (k === 'shove') line('mona', 'shove', 1.2); if (k === 'bread') line('rock', 'bread', 1.4);
}
function brace(g) { const v = g.v; v.c.once('Spellcast_Raise', 2, 0.5); smp('anvil', 0.5, 1.3); smp('cloth', 0.4); glow(v.x, 1.3, v.y, 0xffc050, 5, 0.3); floatT(v.x, v.y, '站穩！', '#ffcf6b', 18); for (const f of liveE(G)) tracers.push({ a: f.v, b: v, col: '#ffcf6b', t: 0.45, w: 2 }); }
function snipe(fi, t) { const v = fi.v; look(v, t); v.c.once('1H_Ranged_Shoot', 2.6, 0.35); smp('whoosh', 0.6, 2.3); smp('knife', 0.5, 1.2); voice('f_eff', 0.5, 0.6); tracers.push({ a: v, b: t.v, col: '#e8ffd0', t: 0.14, w: 4 }); glow(v.x, 1.5, v.y - 6, 0xd8ffb0, 1.6, 0.15); }
function cast(al, scared) { const v = al.v; stats.fire++; memCap('al', 'brave', scared ? '手在抖，但沒停下來' : '這次手沒抖'); v.c.once('Spellcast_Raise', scared ? 0.45 : 1.1, scared ? 1.6 : 0.7); smp('power', 0.5, 0.9); smp('spell', 0.5, 0.6); if (scared) after(0.1, () => line('al', 'shake', 1.6)); else { voice('a_eff', 0.6); line('al', 'fire', 1.4); }
  const dur = G.fireMax; glow(v.x, 2.6, v.y, 0xff8a30, 2.5, dur, { grow: 0.8 }); for (const f of liveE(G)) after(Math.max(0.1, dur - 0.45), () => { if (f.v && !f.dead) shoot({ x: al.x, y: al.y }, f.v, 0xff7020, 0.45, 1.1, 2.2, 2.6); }); }
function atk(u, t) {
  const v = u.v; if (!v || !t || !t.v) return; const tv = t.v;
  if (u.team === 'p') {
    if (u.id === 'gren') { lunge(v, tv, 0.22 * T); v.c.once(pick(['1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal']), 1.6, 0.4); smp('sword', 0.4); voice('g_eff', 0.3, 0.25); }
    else if (u.id === 'fia') { look(v, tv); v.c.once('1H_Ranged_Shoot', 1.8, 0.4); smp('whoosh', 0.3, 2); }
    else if (LOOK[u.id].melee) { lunge(v, tv, 0.2 * T); v.c.once(pick(['1H_Melee_Attack_Stab', '1H_Melee_Attack_Slice_Diagonal']), 1.7, 0.4); smp('sword', 0.3, u.id === 'rock' ? 0.8 : 1.2); }
    else { look(v, tv); v.c.once('Spellcast_Shoot', 1.6, 0.45); smp('spell', 0.25, 1.4); }
  } else {
    if (u.id === 'minion' || u.id === 'brute') { lunge(v, tv, 0.2 * T); v.c.once(u.id === 'brute' ? '1H_Melee_Attack_Chop' : pick(['1H_Melee_Attack_Chop', 'Unarmed_Melee_Attack_Punch_A']), 1.5, 0.45); smp('whoosh', 0.3, u.id === 'brute' ? 0.7 : 1); }
    else { look(v, tv); v.c.once('Spellcast_Shoot', 1.6, 0.45); smp('whoosh', 0.25, u.id === 'scribe' ? 1.2 : 1.9); }
  }
}
function hit(u, d, src, tag) {
  if (u.team === 'p' && u.id !== 'gren') { stats.kidDmg += d; if (tag === 'burst') stats.burstHit[u.id] = 1; if (tag === 'vent') stats.ventBy[u.id] = 1; } else if (u.team === 'e' && tag === 'burst' && u.id !== 'burner') stats.burstFoe++;
  const v = u.v; if (!v) return; const big = tag === 'snipe' || tag === 'fire' || tag === 'slam' || tag === 'volley' || d >= 8;
  if (tag === 'fire' && u.weak > 0) { stats.weakFire++; learned('weak'); floatT(v.x, v.y + 6, '三倍！', '#ffd040', 30); S.shake = 18; G.stop = Math.max(G.stop, 0.18); smp('heavy', 0.8, 0.8); voice('ogre', 0.7); for (let i = 0; i < 14; i++) glow(v.x, 1.8, v.y, 0xffb030, rand(0.6, 1.2), 0.6, { vx: rand(-140, 140), vy: rand(-140, 140), vh: rand(1, 6) }); flash(v.x, v.y, 0xffc040, 0.5, 260); after(0.6, () => say('gren', '好小子。')); }
  if (u.team === 'p' && u.id !== 'gren' && (tag === 'volley')) stats.landed.volley++;
  if (u.team === 'p' && u.id !== 'gren' && (tag === 'curse')) stats.landed.curse++;
  floatT(v.x + rand(-8, 8), v.y, '-' + d, u.team === 'p' ? '#ff6050' : tag === 'burn' ? '#ffa040' : big ? '#fff0a0' : '#ffffff', big ? 24 : u.team === 'p' ? 16 : 14);
  if (tag !== 'burn') { v.c.emissive(u.team === 'p' ? 0xff2010 : 0xffffff, big ? 1.4 : 0.8); v.flash = big ? 0.12 : 0.08; burst(v.x, v.y, u.team === 'p' ? '#ff5040' : '#ffe0b0', big ? 14 : 6, big ? 160 : 100, 0.4); glow(v.x, 1.4 * v.sc, v.y, u.team === 'p' ? 0xff3020 : 0xffd090, big ? 2.2 : 1.1, 0.18); }
  if (u.team === 'p') { S.shake = Math.max(S.shake, big ? 9 : d >= 4 || u.id !== 'gren' ? 3 : 0); smp('thud', 0.5, 0.9); if (d >= 3) voice(VO[u.id] + '_hurt', 0.55, 0.7); if (d >= 5) { $('hurt').style.opacity = 1; setTimeout(() => { $('hurt').style.opacity = 0; }, 180); }
    if (!u.dead && u.id !== 'gren' && u.hp <= u.mhp * 0.35 && !u.warned) { u.warned = true; (MODE.ch === 1 || u.id === 'al' || u.id === 'fia' && MODE.ch === 3) ? say(u.id, u.id === 'al' ? '好、好痛……' : u.id === 'fia' ? '嘖，我還行！' : pick(LINES[u.id].low || ['……']), 2) : line(u.id, 'low', 2); } }
  else { smp(tag === 'snipe' ? 'knife' : 'thud', tag === 'snipe' ? 0.6 : 0.4, rand(0.95, 1.15)); if (u.id === 'brute') { smp('anvil', 0.15, 1.6); if (big) voice('ogre', 0.4, 0.6); } else if (Math.random() < 0.35) smp('bone', 0.2, 1.4);
    if (big) S.shake = Math.max(S.shake, 5); if (!u.dead && v.c.lock <= 0.1 && !(u.chan > 0) && u.id !== 'brute') v.c.once('Hit_A', 1.6, 0.3); }
}
function die(u) {
  const v = u.v; if (!v || v.dead) return; v.dead = true; if (v.fx) { dropFx(v.fx); v.fx = null; }
  if (u.team === 'e') { v.c.once('Death_C_Skeletons', 1.3, 99, 1); v.c.final = true; burst(v.x, v.y, '#ffb060', 18, 160, 0.7); glow(v.x, 1.2, v.y, 0xffa040, 3, 0.35);
    if (u.id === 'brute') { smp('ogre_die', 0.7); smp('heavy', 0.6, 0.7); S.shake = 14; flash(v.x, v.y, 0xffa040, 0.5, 200); G.stop = Math.max(G.stop, 0.2); } else { smp('bone', 0.5); smp('bones', 0.35); } }
  else { v.c.once('Death_A', 0.8, 99, 1); v.c.final = true; voice(VO[u.id] + '_die', 0.7); smp('doom', 0.4, 0.9); duck(3, 0.3); if (MODE.ch !== 2 && (u.id === 'al' || u.id === 'fia')) { const o = u.id === 'al' ? 'fia' : 'al'; after(0.8, () => say(o, u.id === 'al' ? '阿爾！！' : '菲雅！！', 2)); } else if (MODE.ch === 3 && u.id === 'gren') { stats.vilFell = 'gren'; beat(1.4); duck(5, 0.25); after(0.8, () => say('rock', '爸！！', 2)); } else if (u.id !== 'gren') { stats.vilFell = u.id; beat(1.4); duck(5, 0.25); after(0.3, () => floatT(clamp(v.x, CX - 1.6 * T, CX + 1.6 * T), v.y, `${NM(u.id)}倒下了`, '#ffb0a0', 20)); after(0.9, () => say('gren', `${NM(u.id)}——！`, 2.2)); } else if (MODE.ch === 2) { stats.vilFell = 'gren'; beat(1.4); duck(5, 0.25); after(0.9, () => say('fia', '鐵匠！', 2)); } }
}
function archerTarget(f) { return f.tg; }
function tele(f) {
  const v = f.v, want = SLAM(f) ? 'guard' : 'snipe';
  if (f.id === 'hunter') { if (f.mv === 'stomp') { v.c.once('1H_Melee_Attack_Jump_Chop', 0.4, f.chan); smp('doom', 0.4, 1.1); voice('ogre', 0.5); floatT(v.x, v.y, '要踏下來了！', '#ff6040', 18); }
    else if (f.mv === 'shot') { v.c.once('2H_Ranged_Shoot', 0.5, f.chan); smp('chain', 0.4, 1.4); floatT(v.x, v.y, '瞄準了！', '#ff6040', 17); }
    else { v.c.once('2H_Ranged_Shoot', 0.4, f.chan); smp('whoosh', 0.5, 0.6); smp('power', 0.4, 0.8); floatT(v.x, v.y, ['', '火箭雨！', '落霜！', '鐵水！'][MODE.ch], MODE.ch === 2 ? '#a8e0ff' : '#ff8a40', 18); } }
  if (f.id === 'hunter' && f.mv === 'rain' && MODE.ch === 2 && !learn.frost && !G.done) { learned('frost'); hint('落霜——地上的藍圈會落下霜<small>被打到的人會凍住一下，不能動、不能打。「擋下」時葛倫的盾罩得住身邊的人</small>'); slowT = 2.0; return; }
  if (f.id === 'hunter' && f.mv === 'rain' && MODE.ch === 3 && !learn.slag && !G.done) { learned('slag'); hint('鐵水——地上的紅圈會落下鐵水<small>孩子看得到會自己躲。「擋下」時葛倫的盾罩得住身邊的人，阿爾的火團能把它燒掉。米拉會唱歌補血</small>'); slowT = 2.0; return; }
  if (f.id === 'hunter' && f.mv === 'rain' && MODE.ch === 1 && !learn.rain && !G.done) { learned('rain'); hint('火箭雨——地上的紅圈會落下火箭<small>孩子看得到會自己躲；點射打不斷。「擋下」時葛倫的盾罩得住身邊的人，阿爾的火團能把它燒掉</small>'); slowT = 2.0; return; }
  if (f.id === 'hunter') return;
  if (f.id === 'brute') { v.c.once('1H_Melee_Attack_Jump_Chop', 0.32, f.chan); voice('ogre', 0.6); smp('doom', 0.35, 1.3); floatT(v.x, v.y, '舉起斧頭了！', '#ff6040', 18); }
  else if (f.id === 'archer') { v.c.once('2H_Ranged_Shoot', 0.5, f.chan); smp('chain', 0.3, 1.8); floatT(v.x, v.y, '瞄準', '#ff6040', 15); }
  else if (f.id === 'burner') { smp('power', 0.4, 1.6); smp('spell', 0.3, 0.5); floatT(v.x, v.y, '點燃了！', '#ff9a40', 17);
    if (!learn.burner && !G.done) { learned('burner'); hint('燃骨點燃了——紅圈裡的人都會被炸到<small>他們看得到，會自己躲。按「點射」可以先把它打散</small>'); slowT = 2.0; } return; }
  else if (f.id === 'hook') { v.c.once('Taunt', 1.2, 0.8); smp('chain', 0.5, 0.8); floatT(v.x, v.y, '甩鍊子', '#9ac8ff', 15); }
  else { v.c.once('Spellcast_Summon', 0.7, f.chan); smp('whisper', 0.55); smp('page', 0.4, 0.7); floatT(v.x, v.y, f.curse ? '念咒' : '要叫骷髏起來了', '#9ab0ff', 15); }
  const lk = f.id === 'hook' ? 'hook' : want;
  if (!learn[lk] && !G.done && (!BEAT.on || learn.beat)) {
    const tgt = f.id !== 'brute' ? f.tg : null, nm = tgt ? LOOK[tgt.id].n : '';
    const msg = f.id === 'brute' ? '重兵要砸下來了——圈裡的人都會中！<small>按「擋下」：葛倫會衝過去站穩，整個擋住</small>'
      : f.id === 'archer' ? `弓手在瞄準${nm}！<small>按「點射」：菲雅會找位置一箭打斷他</small>` : f.id === 'hook' ? `鉤手要把${nm}拖過去！<small>按「點射」打斷。鍊子是從上面甩的，葛倫擋不住，只有柱子擋得住</small>` : f.curse ? '抄寫者在念咒！<small>按「點射」打斷</small>' : '抄寫者要把倒下的骷髏叫起來！<small>按「點射」打斷</small>';
    const cost = costOf(G, want); hint(G.energy >= cost ? BN(msg) : msg.replace(/<small>.*<\/small>/, `<small>火不夠（要 ${cost}）……看他們自己怎麼應付</small>`));
    if (G.energy >= cost && f.id !== 'scribe' && !focusF) { focusF = { f, want }; $('hud').classList.add('focus'); } else slowT = G.energy >= cost ? 2.4 : 1.2;
  }
}
function burstFx(f) { const v = f.v; if (!v) return; if (v.fx) { dropFx(v.fx); v.fx = null; } S.shake = 12; smp('boom', 0.7, 1.1); smp('heavy', 0.5, 1.2); flash(v.x, v.y, 0xff8a30, 0.4, 220); ringFx(v.x, v.y, FOE.burner.rad, 0xff7a20, 0.45); burst(v.x, v.y, '#ffb050', 30, 220, 0.7, 0.3, 3); duck(1.2, 0.4);
  for (let i = 0; i < 16; i++) glow(v.x, 1.2, v.y, pick([0xff7a20, 0xffb040, 0xff4010]), rand(0.8, 1.6), 0.6, { vx: rand(-160, 160), vy: rand(-160, 160), vh: rand(1, 5) }); }
function slam(f) { const v = f.v; v.c.once('1H_Melee_Attack_Chop', 2.2, 0.6); }
function blocked(f) {
  const g = hero('gren'), v = f.v; stats.blocked++; learned('guard');
  S.shake = 12; smp('clash', 0.8); smp('anvil', 0.8, 0.9); smp('heavy', 0.4, 1.3); duck(1.2, 0.4); flash(g.v.x, g.v.y, 0xffd070, 0.35, 220); ringFx(g.v.x, g.v.y - 8, 70, 0xffcf6b, 0.45);
  for (let i = 0; i < 16; i++) glow(g.v.x, 1.6, g.v.y - 12, 0xffe090, rand(0.3, 0.7), 0.5, { vx: rand(-160, 160), vy: rand(-160, 60), vh: rand(1, 5) });
  floatT(g.v.x, g.v.y, '擋下了！', '#ffe070', 26); after(0.15, () => { floatT(v.x, v.y, '破綻！', '#ffd040', 22); v.c.once('Hit_A', 0.6, 1.2); smp('bell', 0.4, 1.2); });
  if (!learn.weak) after(0.35, () => { if (G.done) return; const ok = canUse(G, 'fire'); hint(ok ? '重兵露出破綻！<small>現在丟「火團」：打在破綻上是三倍</small>' : '重兵露出破綻！<small>火團打破綻是三倍——下次擋之前多留 6 火</small>'); slowT = ok ? 2.6 : 1.6; });
  after(0.5, () => line('gren', 'block')); after(1.4, () => say('fia', canUse(G, 'fire') ? '阿爾，現在燒他！' : '趁現在打他！'));
}
// 火牆：孩子前面一排火（布雷）
function wallFx(al, W) { const v = al.v; S.shake = 8; smp('boom', 0.5, 0.8); smp('spell', 0.5, 0.5); duck(0.8, 0.5); floatT(v.x, v.y, '火牆！', '#ff9a5a', 18);
  for (let i = -6; i <= 6; i++) glow(CX + i * 0.5 * T, 1, W.y, 0xff6a20, 2.4, 0.6, { grow: 0.8 }); }
function wallTick(dt) { const W = G.wall; if (!W) return; G._wt = (G._wt || 0) - dt; if (G._wt > 0) return; G._wt = 0.07;
  const x = CX + rand(-3.2, 3.2) * T, fade = Math.min(1, W.t / 1.2); glow(x, 0.6, W.y + rand(-0.15, 0.15) * T, pick([0xff7a20, 0xffb040, 0xff4010]), rand(1.2, 2.2) * fade, rand(0.5, 0.9), { vh: rand(2, 5) }); }
// 撲過去：葛倫衝向最危險的那一個（維克）
function chargeFx(g, t) { const v = g.v; v.c.once('1H_Melee_Attack_Chop', 2.4, 0.5); smp('whoosh', 0.6, 0.8); smp('heavy', 0.5, 1.1); S.shake = 9; floatT(v.x, v.y, '撲！', '#ffcf6b', 20);
  if (t && t.v) { tracers.push({ a: v, b: t.v, col: '#ffcf6b', t: 0.3, w: 5 }); after(0.12, () => { if (!t.v) return; smp('clash', 0.7, 0.9); ringFx(t.v.x, t.v.y, 46, 0xffcf6b, 0.4); floatT(t.v.x, t.v.y, '撞暈！', '#ffe070', 18); }); } }
function boom() {
  const F = liveE(G); if (F.length >= 3) learned('fire'); S.shake = 13; smp('boom', 0.8); smp('heavy', 0.5, 1.2); duck(1, 0.5);
  for (const f of F) { const v = f.v; if (!v) continue; ringFx(v.x, v.y, 60, 0xff6a20, 0.45); glow(v.x, 1.2, v.y, 0xff7020, 4.5, 0.5, { grow: 0.6 }); burst(v.x, v.y, '#ff8030', 22, 200, 0.7); }
  const f0 = F.find(f => f.v); if (f0) flash(f0.v.x, f0.v.y, 0xff7020, 0.5, 240); // 剛清光一波：下一波還沒有畫面（v），不能拿來用
}
function wave(w) {
  if (w === 0) return; waveLabel();
  for (const f of G.foes) if (!f.v) addFoe(f, true);
  smp('door', 0.7); S.shake = 6; const PL = PLACE[lv]; if (!G.foes.some(f => f.w === 1 && f.id === 'brute')) { banner('又來了', ''); return; } smp('ogre', 0.7, 0.8, 0.3); smp('heavy', 0.5, 0.6, 0.4); S.shake = 10; duck(2, 0.35); banner('門開了', PL.door);
  PL.doorLines.forEach(([id, t, d], i) => after(1 + i * 1.2, () => say(id, t, d)));
}
// 火裡的名字：打完這一場，沒燒掉的記下來、燒掉的想不起來
export const lastNames = () => G ? { kept: [...G.nameQ, ...G.kept].filter(Boolean), burnt: G.burnt.filter(Boolean) } : { kept: [], burnt: [] };
function nameFloat(n) { const el = document.createElement('div'); el.className = 'nmf'; el.textContent = n ? `……${n}` : '……'; $('hud').appendChild(el); setTimeout(() => el.remove(), 2200); }
function finish() {
  if (NAMED()) { const N = lastNames(); if (N.kept.length || N.burnt.length) { rec(`火裡的名字：記下 ${N.kept.join('、') || '沒有'}／燒掉 ${N.burnt.join('、') || '沒有'}`); if (G.done === 'win') after(0.3, () => banner(N.kept.length ? `阿爾記下 ${N.kept.length} 個名字` : '沒有記下任何名字', N.burnt.length ? `燒掉了 ${N.burnt.length} 個：${N.burnt.slice(0, 4).join('、')}${N.burnt.length > 4 ? '……' : ''}` : '一個都沒有燒掉')); } }
  rec(`戰鬥${G.done === 'win' ? '贏' : '輸'}・${Math.round(G.t)}秒・倒地${stats.downs || 0}次・擋下${stats.blocked || 0}・打斷${stats.broke || 0}・火團${stats.fire || 0}・倒下：${G.party.filter(p => p.dead).map(p => LOOK[p.id].n).join('、') || '沒有'}`);
  const my = G; if (SK.on) { closeCrisis(); setTimeout(() => { if (G !== my) return; if (G.done === 'win') restAt({ q: SKM.talk(G), onDone: () => { ended = true; onEnd && onEnd('win'); } }); else { ended = true; onEnd && onEnd('lose'); } }, 1900); hint(''); slowT = 0; }
  else setTimeout(() => { if (G !== my) return; if (G.done === 'win' && run && run.enc && run.enc.kind === 'boss') { ended = true; return onEnd && onEnd('win'); } if (G.done === 'win' && run) { if (MODE.ch === 2) { if (run.emberN) return picks(run.emberN, run.emberT || 1, ids => { ended = true; onEnd && onEnd('win', ids); }); ended = true; return onEnd && onEnd('win'); } return rest(); } showEnd(); }, G.done === 'win' && G.enc && G.enc.kind === 'boss' ? 2600 : 1900); hint(''); slowT = 0;
  if (G.done === 'win') { smp('win', 0.7); duck(4, 0.3); for (const p of liveP(G)) after(0.4, () => p.v.c.once('Cheer', 1, 99)); after(0.6, () => say('fia', '贏了！', 2)); after(1.1, () => say('al', '呼……', 1.6)); }
  else { smp('lose', 0.7); setDrone('quiet'); }
}
// ---------- 慢的時間：打完一場，停下來喘口氣 ----------
// 大家走到一起、中間一小簇火、鏡頭靠過去。聊的是這一場真的發生的事（誰被鉤走、誰救了誰、誰嚇到……），一來一往、會鬥嘴。點一下畫面就跳到下一句
const NEXT = { hall: '沉默書庫', lib: '熔爐前廳' };
let seen = (() => { try { return JSON.parse(localStorage.getItem('ember-story-seen') || '{}'); } catch (e) { return {}; } })(), used = {};
const saw = k => { seen[k] = 1; try { localStorage.setItem('ember-story-seen', JSON.stringify(seen)); } catch (e) { /* 沒差 */ } };
// 每個話題：條件 → 幾種說法（[誰, 話, {動作}]）。照順序找第一個成立、這一趟還沒聊過的
const TOPICS = [
  ['fellAl', S => S.fell.al, [[['fia', '……阿爾。'], ['al', '我、我沒事……只是腳軟。'], ['fia', '下次你給我待在我看得到的地方。'], ['gren', '……是我沒顧好。']]]],
  ['fellFia', S => S.fell.fia, [[['al', '菲、菲雅姊……你還好嗎？'], ['fia', '吵死了，我只是……躺一下。'], ['gren', '別逞強。'], ['fia', '……嗯。']]]],
  ['hookAl', S => S.hookedBy.al && S.cut, [[['al', '那、那個鍊子……我以為我要被拖走了。'], ['gren', '我不會讓它把你拖走。'], ['fia', '你剛剛叫得超大聲。'], ['al', '才、才沒有！']],
    [['al', '手、手腕還在痛……'], ['gren', '鍊子斷的時候，你有沒有撞到？'], ['al', '……一點點。'], ['fia', '哭了吧你。'], ['al', '才沒有！']]]],
  ['hookAl2', S => S.hookedBy.al, [[['al', '手、手腕還在痛……'], ['fia', '給我看。'], ['fia', '……沒事啦，連皮都沒破。'], ['al', '明明就有破……']]]],
  ['hookFia', S => S.hookedBy.fia, [[['fia', '那個甩鍊子的，下次我第一個射他。'], ['al', '你剛剛被拖走的時候……'], ['fia', '閉嘴。'], ['gren', '先把手包好。']]]],
  ['found', S => S.found.al, [[['fia', '你剛剛跑哪去了？'], ['al', '我、我躲在柱子後面……'], ['fia', '躲也躲我看得到的地方。'], ['al', '……喔。']],
    [['fia', '剛剛找不到你。'], ['al', '我、我一直都在啊。'], ['fia', '……那就好。']]]],
  ['burstKid', S => S.burstHit.al || S.burstHit.fia, [[['al', '我的頭髮……是不是焦了？'], ['fia', '焦了一塊。'], ['al', '真的假的！'], ['fia', '假的。']]]],
  ['burstFoe', S => S.burstFoe >= 2, [[['fia', '那個會炸的，把旁邊的骷髏一起炸了耶。'], ['gren', '站在牠們中間就好。'], ['al', '葛倫叔……那樣很痛吧。'], ['gren', '還好。']]]],
  ['fireScared', S => S.fireScared, [[['al', '我、我剛剛手一直抖……可是火出來了！'], ['fia', '看到了看到了。'], ['al', '你根本沒在看。'], ['fia', '火團那麼大，誰看不到。']]]],
  ['broke', S => S.broke >= 3, [[['fia', '剛剛打斷了幾次？三次？四次？'], ['al', '……好厲害。'], ['fia', '聽不到。'], ['al', '好厲害啦！']]]],
  ['shield', S => (S.bodyFor.al || 0) + (S.bodyFor.fia || 0) >= 2, [[['al', '葛倫叔，你的盾……都是洞了。'], ['gren', '還能用。'], ['al', '那些箭……本來是射我的吧。'], ['gren', '所以才要有盾。']]]],
  ['scared', S => S.scared >= 3, [[['al', '我、我是不是很沒用……'], ['fia', '是有一點。'], ['gren', '菲雅。'], ['fia', '……開玩笑的啦。你還站著，不是嗎？']]]],
  ['vent', S => S.ventBy.al || S.ventBy.fia, [[['al', '我的鞋底……熱熱的。'], ['fia', '你踩到鐵柵上了吧。'], ['al', '它、它一直噴……']]]],
  ['band', S => S.band, [[['fia', '手伸出來。'], ['al', '又要綁？'], ['fia', '不想綁就別受傷。']]]],
  ['clean', S => S.kidDmg <= 4, [[['fia', '太簡單了吧。'], ['gren', '別大意，越往下越難走。'], ['al', '還、還有更下面喔……']]]],
  ['rest', () => true, [[['gren', '喘口氣。'], ['al', '……嗯。'], ['fia', '我去看一下前面。']], [['al', '好安靜……'], ['fia', '安靜才好。']]]],
];
// 現在的第一章：莫娜帶頭、洛克背麵包（說話的 gren＝莫娜）
const TOPICS1 = [
  ['burnMany', S => (S.burnN || 0) >= 3, [[['al', '剛、剛剛火用掉的時候……我聽到有人叫了一聲。'], ['fia', '是你自己叫的吧。'], ['al', '不是……是名字。一個一個散掉了。', { quiet: 1 }], ['gren', '……']],
    [['al', '我、我想把名字寫下來……可是有幾個，已經想不起來了。', { map: 1 }], ['rock', '火用掉，就沒了。'], ['fia', '……那就少用一點。']]]],
  ['keepAll', S => (S.keepN || 0) >= 3 && !(S.burnN || 0), [[['al', '我、我都記下來了。這次一個都沒有散掉。', { map: 1 }], ['rock', '跟著敲的聲音喊，就不用燒火。'], ['gren', '葛倫打鐵一輩子，從來不多燒一塊炭。']]]],
  ['fellAl', S => S.fell.al, [[['fia', '……阿爾。'], ['al', '我、我沒事……只是腳軟。'], ['gren', '喊你的時候要應。'], ['al', '……有、有應啊。']]]],
  ['fellFia', S => S.fell.fia, [[['al', '菲、菲雅姊……'], ['fia', '吵死了，我只是……躺一下。'], ['rock', '吃一口。'], ['fia', '……硬死了。']]]],
  ['fellMona', S => S.fell.gren, [[['al', '莫、莫娜姊……你剛才……'], ['gren', '沒事。'], ['fia', '你在發抖。'], ['gren', '……是冷。']]]],
  ['fellRock', S => S.fell.rock, [[['fia', '洛克哥，你倒下的時候麵包撒了一地。'], ['rock', '……撿回來了。'], ['al', '都、都是灰……'], ['rock', '灰也是麵粉。']]]],
  ['onb', S => (S.onb || 0) >= 6, [[['al', '你、你們有沒有發現……跟著敲的聲音喊，大家都變得好準。'], ['fia', '因為那是葛倫叔。'], ['gren', '他敲了一輩子鐵。節奏比誰都穩。']]]],
  ['miss', S => (S.miss || 0) >= 2, [[['fia', '剛剛是誰亂喊的？'], ['al', '……'], ['gren', '等那一聲。他敲，我們再動。']]]],
  ['hookAl', S => S.hookedBy.al, [[['al', '那、那個鍊子……'], ['gren', '我在。它拖不走你。'], ['fia', '你剛剛叫得超大聲。'], ['al', '才、才沒有！']]]],
  ['hookFia', S => S.hookedBy.fia, [[['fia', '那個甩鍊子的，下次我第一個射他。'], ['rock', '先把手包好。']]]],
  ['found', S => S.found.al, [[['fia', '你剛剛跑哪去了？'], ['al', '我、我躲在洛克哥後面……'], ['rock', '他躲得很好。我都沒發現。']]]],
  ['burstKid', S => S.burstHit.al || S.burstHit.fia, [[['al', '我的頭髮……是不是焦了？'], ['rock', '焦了一塊。'], ['al', '真的假的！'], ['rock', '……烤得剛好。']]]],
  ['fireScared', S => S.fireScared, [[['al', '我、我剛剛手一直抖……可是火出來了！'], ['rock', '看到了。'], ['al', '真的？'], ['rock', '火團那麼大，誰看不到。']]]],
  ['broke', S => S.broke >= 3, [[['fia', '剛剛打斷了幾次？三次？四次？'], ['al', '……好厲害。'], ['fia', '聽不到。'], ['al', '好厲害啦！']]]],
  ['shield', S => (S.bodyFor.al || 0) + (S.bodyFor.fia || 0) >= 2, [[['al', '莫、莫娜姊，你的盾……都是洞了。'], ['gren', '還能用。'], ['gren', '我哥的盾，比這個還爛。他也沒換。']]]],
  ['scared', S => S.scared >= 3, [[['al', '我、我是不是很沒用……'], ['rock', '你很有用。你一怕，大家就會圍過來。'], ['al', '……那、那是有用嗎？'], ['fia', '……算吧。']]]],
  ['vent', S => S.ventBy.al || S.ventBy.fia, [[['al', '我的鞋底……熱熱的。'], ['fia', '你踩到鐵柵上了吧。'], ['gren', '看腳下。鐵柵紅了就跳開。']]]],
  ['clean', S => S.kidDmg <= 4, [[['fia', '太簡單了吧。'], ['gren', '別大意。'], ['rock', '……還在敲。往下走。']]]],
  ['rest', () => true, [[['gren', '喘口氣。'], ['rock', '……還在敲。'], ['al', '嗯。']], [['al', '好安靜……'], ['fia', '安靜才好。'], ['rock', '不。你聽。'], ['rock', '……叮。']]]],
];
// 第一次到某個地方，多一兩句（主線的線索，不說破）
const PLACE_TALK = { hall: [['rock', '阿爾，地圖上那兩條線……'], ['al', '直的是米拉姊，歪的是葛倫叔。', { map: 1 }], ['al', '第三條……是我們的。'], ['fia', '畫直一點。']],
  lib: [['al', '書架上……一排一排都是名字。'], ['rock', '……我爸的名字，會在這裡嗎？'], ['gren', '……走吧。']] };
// 菲雅的「為什麼」：她的習慣出現夠多次之後，在休息時說一次（三句、握著繃帶）
const WHY_LINES = ask => [[ask, '……你為什麼一直回頭看？', { quiet: 1 }], ['fia', '這是我爸的繃帶。', { grip: 1, look: 'down' }], ['fia', '他下去那年，我在村口等了一整個冬天。', { grip: 1, look: 'down' }], ['fia', '……他的箭，應該還在下面。', { grip: 0, look: 'up', bell: 1 }]];
function talk() {
  const alive = id => { const u = hero(id); return u && !u.dead; }, L = [];
  const fia = alive('fia'), ask = alive('al') ? 'al' : 'gren';
  if (fia && !habit.why && (habit.n || 0) >= WHY_AT && lv !== 'forge') { habit.why = 1; saveHabit(); return WHY_LINES(ask); }
  if (PLACE_TALK[lv] && !seen['p_' + lv] && alive('al')) { saw('p_' + lv); L.push(...PLACE_TALK[lv]); }
  for (const [k, ok, V] of MODE.ch === 1 ? TOPICS1 : TOPICS) { if (used[k] || !ok(stats)) continue; const v = pick(V); if (!v.every(([id]) => alive(id))) continue; used[k] = 1; L.push(...v); break; }
  return L;
}
// 一趟的終點：熔爐前廳打完，大門前找到米拉的提燈
const LANTERN = [['gren', '……這是米拉的提燈。', { lamp: 1 }], ['al', '還、還是溫的……'], ['fia', '門後面還有路。'], ['gren', '她往裡面走了。']];
function rest() {
  const done = id => { ended = true; if (onEnd) onEnd('win', id); };
  restAt({ q: talk(), onDone: () => run && run.emberN ? picks(run.emberN, run.emberT || 1, done) : done() });
}
// 撿 k 次（強敵：三團挑兩團）
function picks(n, k, cb, got = []) { if (got.length >= k) return cb(got.length ? got : null); emberPick(n, id => { if (!id) return cb(got.length ? got : null); addEmber(G, id); got.push(id); picks(n, k, cb, got); });
}
// 大家停在一起、中間一小簇火、輪流說話。o：q（台詞）、c（火的位置）、spots、lamp（提燈）、npc（首領站的位置）、note（疊在畫面上的字：牆上的字、名冊）、fire、onDone
let stageX = { arrow: null, dim: null }, villageS = null, loud = 0;
function restAt(o) {
  hint(''); cap = null; bubbles = []; $('hud').classList.add('hide'); $('top').classList.add('hide');
  const c = o.c || { x: CX, y: 8.3 * T };
  for (const p of G.party) { if (p.v) p.v.c.lock = 0; p.scared = false; p.held = null; }
  const spot = { gren: [0, -0.7], fia: [-0.75, -0.05], al: [0.75, -0.05], mona: [0.85, -0.15], rock: [0.15, 0.6], ...(o.spots || {}) };
  for (const p of liveP(G)) { const sp = spot[p.id] || [0.4, 0.6]; p.rx = c.x + sp[0] * T; p.ry = c.y + sp[1] * T; if (o.snap && p.v) { p.v.x = p.x = p.rx; p.v.y = p.y = p.ry; } }
  const npcU = G.foes.find(f => f.npc);
  const vilU = id => G.foes.find(f => f.vil && f.id === id), q = (o.q || []).filter(([id]) => id === 'hunter' ? !!npcU : vilU(id) || liveP(G).some(p => p.id === id));
  restS = { t: 0, c, q, i: 0, wait: o.wait ?? 2.2, onDone: o.onDone, npcU, fire: o.fire === false ? null : glow(c.x, 0.35, c.y, 0xff8a30, 1.3, 9, { keep: true }), lamp: o.lamp || null, note: o.note || null, wide: o.wide || 0 };
  if (o.note) note(o.note); if (q.some(l => l[2] && l[2].quiet) || o.quiet) setDrone('quiet'); else setDrone(o.drone || 'camp');
}
function note(h) { const el = $('note'); if (!h) { el.classList.remove('on'); return; } el.innerHTML = h; el.classList.add('on'); }
// 每一幀：走過去、火在跳、輪到誰說話
function upRest(dt) {
  const R = restS; R.t += dt;
  if (R.fire) { R.fire.op = 0.55 + Math.sin(S.time * 9) * 0.1 + Math.sin(S.time * 23) * 0.05; R.fire.x = R.c.x; R.fire.y = R.c.y; upGlow(R.fire, 0); }
  if (R.fire && Math.random() < 0.6) glow(R.c.x + rand(-5, 5), rand(0.2, 0.9), R.c.y + rand(-3, 3), pick([0xff6a10, 0xff9a30, 0xffc050]), rand(0.25, 0.55), rand(0.4, 0.8), { vh: rand(1.2, 2.4), op: 0.8 });
  if (R.lamp && R.lampOn) { if (!R.lampG) R.lampG = glow(R.lamp.x, 0.7, R.lamp.y, 0xffc060, 2.2, 9, { keep: true }); R.lampG.op = 0.7 + Math.sin(S.time * 3) * 0.2; upGlow(R.lampG, 0); if (Math.random() < 0.5) glow(R.lamp.x + rand(-4, 4), rand(0.5, 1.2), R.lamp.y, 0xffd080, rand(0.4, 0.8), 0.6, { vh: 0.8 }); }
  L1.position.set(R.c.x * U, 2, R.c.y * U); L1.intensity = 30 + Math.sin(S.time * 11) * 4;
  if ((R.wait -= dt) > 0) return;
  if (R.i >= R.q.length) { if (!R.done) { R.done = true; if (R.fire) { R.fire.keep = false; R.fire.life = 0.6; } if (R.lampG) { R.lampG.keep = false; R.lampG.life = 0.6; } if (R.q.length) rec(`對話 ${R.q.length} 句・點掉 ${R.skip || 0} 次・${Math.round(R.t)}秒`); restS = null; note(null); $('skSub').classList.remove('on'); for (const p of G.party) if (p.v) p.v.gripHold = false; if (R.onDone) R.onDone(); } return; }
  const [id, s, o = {}] = R.q[R.i++], u = id === 'hunter' ? R.npcU : hero(id) || G.foes.find(f => f.vil && f.id === id); R.wait = 0.8 + s.length * 0.085; // 老闆：看完了它還不走，只好點掉。照一般人看中文的速度，短句一秒多 if (o.lamp) { R.lampOn = true; if (stageX.dim) { stageX.dim.keep = false; stageX.dim.life = 0.3; stageX.dim = null; } } if (o.note) note(o.note);
  if (o.fade && R.npcU) fadeNpc(R.npcU);
  if (o.anvil) { for (let i = 0; i < 3; i++) after(i * 0.55, () => { smp('anvil', 0.6, 1.0 + i * 0.03); S.shake = 3; }); R.wait += 1.2; }
  if (o.wake && u && u.v) { u.v.c.once('Jump_Full_Short', 0.6, 0.9, 1); smp('cloth', 0.4, 0.8); }
  if (o.walk) { const w = hero(o.walk), t = R.npcU || stageX.arrow; if (w && t) { w.rx = t.x + 0.5 * T; w.ry = t.y + 0.55 * T; } }
  if (o.take && R.npcU && R.npcU.ember) { const e = R.npcU.ember; e.keep = false; e.life = 0.8; smp('cloth', 0.4, 1.0); const f = hero('fia'); if (f && f.v) for (let i = 0; i < 10; i++) glow(f.v.x + rand(-6, 6), rand(0.6, 1.4), f.v.y, 0xffb050, 0.5, 0.8, { vh: 1 }); }
  if (o.take && stageX.arrow) { const A = stageX.arrow; A.m.visible = false; A.g.keep = false; A.g.life = 0.4; stageX.arrow = null; smp('cloth', 0.4, 1.2); const f = hero('fia'); if (f && f.v) for (let i = 0; i < 8; i++) glow(f.v.x + rand(-6, 6), rand(0.6, 1.4), f.v.y, 0xffe0a0, 0.4, 0.7, { vh: 1 }); }
  if (!u || u.dead) { R.wait = 0; return; }
  if (SK.on) { R.wait = 1.8 + s.length * 0.16; const nm = NM(id) || id; talkLog.push([id, s]); const el = $('skSub'); el.innerHTML = `<b style="color:${LOOK[id] ? LOOK[id].col : '#fff'}">${nm}</b>　${s}`; el.classList.add('on'); }
  for (const b of bubbles) b.t = Math.min(b.t, 0.25); bubble(u.v, s, R.wait + 0.2, id === 'hunter' ? '獵人' : XN[id] || NM(id)); if (VO[id]) voice(VO[id] + '_eff', 0.15, 0.4); else smp('whisper', 0.3, 0.6);
  // 說話的人看著上一個說話的人（第一句看著火）；有些話有動作
  const pid = R.i > 1 ? R.q[R.i - 2][0] : null, prev = pid ? (pid === 'hunter' ? R.npcU : hero(pid) || G.foes.find(f => f.vil && f.id === pid)) : null, v = u.v; if (id === 'hunter') { for (const p of liveP(G)) look(p.v, v, R.wait + 0.3); return; }
  if (o.look === 'down') look(v, { x: v.x + 20, y: v.y + 400 }, R.wait + 0.3); else if (o.look === 'up') look(v, { x: v.x, y: v.y - 400 }, 99);
  else if (o.lamp && R.lamp) look(v, R.lamp, R.wait + 0.3); else look(v, prev && prev !== u ? prev.v : R.c, R.wait + 0.3);
  for (const p of liveP(G)) if (p !== u && !(p.v.lookT > 50)) look(p.v, v, R.wait + 0.3);
  if (o.grip !== undefined) v.gripHold = !!o.grip;
  if (o.map) smp('page', 0.5, 1.1); if (o.bell) smp('bell', 0.2, 0.7); if (o.lamp) smp('power', 0.2, 1.4);
}
// 點敵人＝指定目標：菲雅先射他、莫娜撲過去也先撲他。點同一個或空地＝取消
$('cv').addEventListener('pointerdown', e => { if (SK.on || PLAY.on || STORY.on || !G || G.done || restS || intro > 0 || pickS) return; let best = null, bd = 48;
  for (const f of liveE(G)) { if (!f.v || f.npc) continue; const [x, y, ok] = project(f.v.x, 1.0 * (f.v.sc || 1), f.v.y); const d = ok ? Math.hypot(x - e.clientX, y - e.clientY) : 99; if (d < bd) { bd = d; best = f; } }
  if (!best || best === G.mark) { if (G.mark) { G.mark = null; smp('click', 0.25, 0.8); rec('取消指定目標'); } return; }
  G.mark = best; smp('click', 0.4, 1.4); smp('chain', 0.15, 2); floatT(best.v.x, best.v.y - 14, '先打他！', '#ffe070', 16); rec(`指定目標：${FOE[best.id].n}`); if (!learn.mark) learned('mark'); });
addEventListener('pointerdown', () => { if (restS && restS.wait > 0.12 && restS.t > 0.4) { restS.wait = 0.12; restS.skip = (restS.skip || 0) + 1; } });
// 首領倒下：化成一團光
function fadeNpc(u) { const v = u.v; if (!v || v.gone) return; v.gone = true; v.c.once('Death_C_Skeletons', 0.7, 99, 1); v.c.final = true; smp('power', 0.5, 0.6); smp('bell', 0.3, 0.6); S.shake = 4;
  for (let i = 0; i < 26; i++) glow(v.x + rand(-14, 14), rand(0.4, 3), v.y + rand(-10, 10), pick([0xff7a20, 0xffb040, 0xffd080]), rand(0.6, 1.4), rand(0.6, 1.4), { vh: rand(1, 4) });
  after(1.3, () => { v.c.root.visible = false; u.ember = glow(v.x, 0.7, v.y, 0xffb050, 2.6, 99, { keep: true }); }); }
// ---------- 撿餘燼：地上亮著幾團火，點一團。撿起來的時候，阿爾聽到一個名字 ----------
let pickS = null;
function emberPick(n, cb) {
  const o = offer([...G.emb]).slice(0, n), c = { x: CX, y: 7.1 * T }, box = $('picks'); box.innerHTML = '';
  if (!o.length) return cb(null);
  const L = o.map((id, i) => { const E = EMBER[id], x = c.x + (i - (o.length - 1) / 2) * 1.25 * T, y = c.y + (i % 2 ? 0.25 : 0) * T, el = document.createElement('button'), rep = E.call && [...G.emb].find(k => EMBER[k].call === E.call);
    el.className = 'orb'; el.innerHTML = `<b style="color:${LOOK[E.who].col}">${NM(E.who)}</b><span>${E.call ? `${CALL_N[E.call]} → ${E.n}` : E.n}</span><small>${ME(PLAY.on && E.d1 || E.d)}${rep ? `（換掉${EMBER[rep].n}）` : ''}</small>`;
    el.onclick = e => { e.stopPropagation(); choose(i); }; box.appendChild(el); return { id, x, y, el, g: glow(x, 0.6, y, 0xffa040, 1.6, 99, { keep: true }) }; });
  pickS = { L, cb, t: 0 }; smp('power', 0.4, 1.2); smp('bell', 0.2, 1.4);
  const al = hero('al'); if (al && !al.dead) { look(al.v, { x: c.x, y: c.y }, 9); after(0.4, () => bubble(al.v, pick(['火、火還在亮……', '有、有東西在亮……', '……又是那個。']), 2)); }
  function choose(i) { if (!pickS || pickS.chosen !== undefined) return; pickS.chosen = i; const P = pickS.L[i], E = EMBER[P.id]; rec(`撿火：${pickS.L.map(q => EMBER[q.id].person[0] + '・' + EMBER[q.id].n).join(' / ')} → 選 ${E.person[0]}・${E.n}`); box.innerHTML = ''; smp('power', 0.5, 1.4); smp('bell', 0.35, 1.2);
    for (const q of pickS.L) if (q !== P) { q.g.keep = false; q.g.life = 0.5; }
    const al = hero('al') && !hero('al').dead ? hero('al') : hero('fia') && !hero('fia').dead ? hero('fia') : hero('gren'); P.fly = al;
    after(0.7, () => { bubble(al.v, `……${E.person[0]}？`, 2.4); const h = $('heard'); h.innerHTML = `<b>${E.person[0]}</b>${E.person[1]}`; h.classList.add('on'); });
    const kn = knownFn && knownFn(P.id); if (kn) after(2.8, () => { const u = hero(kn[0]); if (u && !u.dead) { bubble(u.v, kn[1], 2.6); look(u.v, al.v, 2.6); } });
    after(kn ? 5.8 : 4.4, () => { $('heard').classList.remove('on'); P.g.keep = false; P.g.life = 0.4; const f = pickS.cb; pickS = null; f(P.id); }); }
}
function upPick(dt) { const P = pickS; if (!P) return; P.t += dt;
  for (const q of P.L) { if (q.fly && q.fly.v) { q.x += (q.fly.v.x - q.x) * Math.min(1, dt * 3); q.y += (q.fly.v.y - q.y) * Math.min(1, dt * 3); q.g.h = 0.6 + Math.min(1.2, P.t * 0.3); }
    q.g.x = q.x; q.g.y = q.y; q.g.op = 0.75 + Math.sin(S.time * 4 + q.x) * 0.25; upGlow(q.g, 0); if (Math.random() < 0.3) glow(q.x + rand(-6, 6), rand(0.4, 1.2), q.y, 0xffb050, 0.4, 0.6, { vh: 1.4 });
    if (q.el.isConnected) { const [x, y] = project(q.x, 0.2, q.y); q.el.style.left = x + 'px'; q.el.style.top = y + 'px'; } } }
export const placeLines = k => PLACE[k].lines;
let knownFn = null; export const setKnown = f => { knownFn = f; };
// ---------- 井口廣場：大家在火旁邊，村民各做各的事。點名牌過去說話 ----------
// o：c（火旁邊）、spots、tags：{id: {t:名字, dot:有沒有新的話}}；cb(id)
export function village(o, cb) {
  const c = o.c, spot = o.spots || { gren: [0, 1.15], fia: [-0.95, 0.8], al: [0.95, 0.8] };
  for (const p of liveP(G)) { const sp = spot[p.id] || [0.4, 1.2]; p.rx = c.x + sp[0] * T; p.ry = c.y + sp[1] * T; }
  bubbles = []; const box = $('vtags'); box.innerHTML = ''; box.classList.remove('hide');
  const L = Object.entries(o.tags).map(([id, t]) => { const u = G.foes.find(f => f.vil && f.id === id), el = document.createElement('button'); el.className = 'vtag' + (t.dot ? ' dot' : ''); el.innerHTML = `${t.t}${t.d ? `<small>${t.d}</small>` : ''}`;
    el.onclick = e => { e.stopPropagation(); smp('page', 0.3, 1.3); box.classList.add('hide'); villageS = null; cb(id); }; box.appendChild(el); return { u, el }; });
  villageS = { c: { x: c.x, y: c.y + 0.3 * T }, L };
  setDrone('camp');
}
export const villageOff = () => { villageS = null; $('vtags').classList.add('hide'); };
function upVillage() { for (const q of villageS.L) { const v = q.u && q.u.v; if (!v) continue; const [x, y] = project(v.x, 2.6 * v.sc, v.y); q.el.style.left = x + 'px'; q.el.style.top = y + 'px'; } }
// 跟村民說話：孩子走過去，站在他前面
export function chat(o, cb) { const u = G.foes.find(f => f.vil && f.id === o.id); restAt({ q: o.q, c: { x: u.x, y: u.y + 1.3 * T }, spots: { gren: [-1.0, -0.5], fia: [1.0, -0.45], al: [0.1, 0.5] }, fire: false, snap: false, wait: 1.0, onDone: cb }); }
// 同一個場景裡接著說（路上的事：選完之後）；embers：再撿一次
export function more(o, cb) { restAt({ q: o.q, lamp: o.lamp, note: o.note, snap: false, onDone: () => o.embers ? emberPick(o.embers, id => { if (id) addEmber(G, id); cb({ emb: [...G.emb], picks: id ? [id] : [] }); }) : cb(null) }); }
// ---------- 劇情的場景：營火、區域盡頭、首領前後（沒有戰鬥，只有他們和幾句話） ----------
// o：region、q（台詞）、c、spots、npc（{x,y}：首領站的位置）、lamp、note、embers（撿幾次、每次幾團）、carry、fire
export function stage(o, cb) {
  if (G) teardown(); lv = o.region || 'hall'; run = null; ended = false; const PL = PLACE[lv]; setTheme(PL.theme); buildArena(7, 11); hemi.intensity = lv === 'forge' ? 0.95 : 1.05; lights();
  for (const [k, x, y, sc] of o.props || PL.props) addProp(k, x * T, y * T, sc || 1);
  for (const g of glows) g.sp.visible = false; shots.length = 0; later = []; tracers = []; bubbles = []; ts = 1; slowT = 0; focusF = null; marks = []; paths = []; cap = null; pickS = null; $('picks').innerHTML = '';
  G = newGame(lv, o.carry || null, { waves: [[]], cover: [], vents: [], hp: {}, mul: 1 }); G.done = 'stage'; restS = null; whyS = null; memSeen = {}; memN = {}; intro = 0;
  stats = { landed: {}, fell: {}, found: {}, bodyFor: {}, burstHit: {}, ventBy: {}, hookedBy: {} };
  for (const u of G.party) { const L = LOOK[u.id], c = dress(new Char(L.model, CLIPS.hero, L.tint), L); if (L.w) c.hold('handslotr', L.w); if (L.sh) c.hold('handslotl', L.sh, 0.85); c.play('Idle'); c.root.scale.setScalar(L.sc); u.v = mkV(c, u); u.v.sc = L.sc; if (u.id === 'fia' && MODE.ch !== 2) wrap(u.v); }
  for (const [k, x, y, sc, rot] of o.extra || []) addProp(k, x, y, sc || 1, rot || 0);
  if (o.npc) { const f = { id: o.npc.look || 'hunter', team: 'e', npc: 1, x: o.npc.x, y: o.npc.y, gx: o.npc.x, gy: o.npc.y, r: 0.45 * T, hp: 1, mhp: 1, dead: false, on: true, chan: 0, stun: 0 }; G.foes.push(f); addFoe(f, true); f.v.face = o.npc.face ?? Math.PI / 2;
    if (o.npc.pose) { const [nm, fr] = o.npc.pose, c = f.v.c; c.once(nm, 1, 99, 1); const a = c.acts[nm]; if (a) { a.time = a.getClip().duration * fr; a.timeScale = 0; } c.final = true; } }
  for (const n of o.npcs || []) { const f = { id: n.id, team: 'e', npc: 1, vil: 1, x: n.x, y: n.y, gx: n.x, gy: n.y, r: 0.45 * T, hp: 1, mhp: 1, dead: false, on: true, chan: 0, stun: 0, face0: n.face ?? Math.PI / 2, anim: n.anim, habT: rand(0, 4) }; G.foes.push(f); addFoe(f, true); f.v.face = f.face0; }
  if (o.well) { const w = o.well, m1 = ownMesh(new THREE.CylinderGeometry(0.62, 0.68, 0.5, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0x6a6460, roughness: 0.95, side: THREE.DoubleSide }), w.x, w.y, 0.25);
    ownMesh(new THREE.CircleGeometry(0.6, 18), new THREE.MeshBasicMaterial({ color: 0x050302 }), w.x, w.y, 0.2).rotation.x = -Math.PI / 2; m1.castShadow = true; }
  for (const [x, y] of o.sprouts || []) ownMesh(new THREE.ConeGeometry(0.11, 0.34, 5), new THREE.MeshStandardMaterial({ color: 0x7ac850, emissive: 0x2a5018 }), x, y, 0.17);
  loud = o.loud || 0;
  stageX = { arrow: null, dim: null, fire: o.well ? glow(o.well.x, 0.5, o.well.y, 0xff8a30, 1.8, 99, { keep: true }) : null, well: o.well || null };
  if (o.arrow) { const { x, y, h } = o.arrow, m = ownMesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), new THREE.MeshStandardMaterial({ color: 0x8a6a48, emissive: 0x3a2010 }), x, y, h); m.rotation.z = 1.2; m.rotation.y = 0.5;
    const tip = ownMesh(new THREE.ConeGeometry(0.06, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0xc8c0b0 }), 0, 0, 0, m); tip.position.set(0, -0.6, 0); tip.rotation.z = Math.PI;
    stageX.arrow = { m, x, y, g: glow(x, h, y, 0xffe0a0, 1.5, 99, { keep: true, op: 0.7 }) }; }
  if (o.dimLamp) stageX.dim = glow(o.dimLamp.x, 0.7, o.dimLamp.y, 0x8090c0, 0.9, 99, { keep: true, op: 0.35 });
  $('end').classList.add('hide'); $('end').classList.remove('on'); cam.ready = false;
  const picks = [], n = o.embers || 0, k = o.times || (n ? 1 : 0);
  const next = () => { if (picks.length >= k) return cb({ emb: [...G.emb], picks }); emberPick(n, id => { if (id) { addEmber(G, id); picks.push(id); } next(); }); };
  restAt({ ...o, snap: true, onDone: next });
}
function showEnd() {
  ended = true;
  const win = G.done === 'win', L = stats.landed, kids = liveP(G).filter(p => p.id !== 'gren').length, clean = !L.slam && !L.volley && !L.raise && !L.curse && !L.hook;
  const st = [[win, '打贏'], PLAY.on ? [win && kids === 3, '三個孩子都還站著'] : [win && kids === 2, '兩個孩子都還站著'], [win && clean, '敵人的大招，一次都沒讓它打中孩子']];
  const n = st.filter(s => s[0]).length;
  let best = {}; try { best = JSON.parse(localStorage.getItem('ember-story-best-' + lv + (run ? '-run' : '')) || '{}'); } catch (e) { /* 沒差 */ }
  const nb = n > (best.n || 0) || (n === (best.n || 0) && win && G.t < (best.t || 1e9)); if (nb) { best = { n, t: win ? G.t : 0 }; try { localStorage.setItem('ember-story-best-' + lv + (run ? '-run' : ''), JSON.stringify(best)); } catch (e) { /* 沒差 */ } }
  $('endT').textContent = win ? '勝利' : STORY.on && !(MODE.ch === 3 && hero('gren')) ? '大家都倒下了' : `${NM('gren')}倒下了`; $('endT').className = win ? '' : 'lose';
  $('stars').innerHTML = st.map(([ok, s]) => `<div class="${ok ? 'on' : ''}"><b>${ok ? '★' : '☆'}</b>${s}</div>`).join('');
  // 這一場，他們各自做了什麼
  const told = [];
  if (stats.body) told.push(`葛倫用盾替孩子接了 ${stats.body} 箭`);
  if (stats.chk) told.push(`菲雅回頭找人 ${stats.chk} 次${stats.lost ? `（看不到人，走過去找 ${stats.lost} 次）` : ''}`);
  if (stats.band) told.push(`菲雅幫阿爾綁了 ${stats.band} 次繃帶`);
  if (stats.scared) told.push(`阿爾怕到縮起來 ${stats.scared} 次`);
  if (stats.thunk) told.push(`有 ${stats.thunk} 箭被柱子擋下`);
  if (stats.escaped) told.push(`孩子們自己躲開了 ${stats.escaped} 次重擊`);
  if (stats.hookMiss) told.push(`鉤子 ${stats.hookMiss} 次打在柱子上`);
  if (L.hook) told.push(`被鉤走 ${L.hook} 次${stats.cut ? `（葛倫砍斷鍊子 ${stats.cut} 次）` : ''}`);
  if (VENTS.length) told.push(stats.ventHit ? `噴火燙到人 ${stats.ventHit} 次` : '噴火一次都沒燙到人');
  // 一趟走完：上一場記得的事，這一場派上用場幾次
  if (run && run.carry) for (const id of ['gren', 'fia', 'al']) for (const m of run.carry.tr[id]) { const M = MEM[id][m.k](m), n = memN[m.k] || 0; told.push(`💭 ${NM(id)}記得「${M.t}」：${n ? `這一場用上了 ${n} 次` : '這一場沒用上'}`); }
  const tips = [];
  if (PLAY.on) { const O = G.obj, ps = playStats();
    if (O && O.k === 'hold' && !win) tips.push('守住的房間：站在阿爾旁邊打，他比較不怕，筆比較快。骷髏從上面來，不要追太遠。');
    if (O && O.k === 'run' && !win) tips.push('衝過去的房間：不要停下來打。孩子會跟著你，倒下的先拉起來再走。');
    if (G.foes.some(f => f.id === 'hunter') && !win) tips.push('獵人：地上亮起的圈是火箭雨，帶孩子走出去；他走近要踩地時，點一下舉盾。打不動的時候，喊阿爾燒他。');
    if (L.slam && !ps.tapOk) tips.push('重兵舉斧（地上紅圈）時，點一下螢幕：莫娜舉盾，孩子會躲到她後面。');
    if (stats.downN && !win) tips.push('有人倒下時，走到他身邊站一下就能拉起來。等太久就回不來了。');
    if (!ps.flickN) tips.push('被圍住時，手指往一個方向快速一甩：莫娜會衝出去，撞開路上的敵人。');
    tips.push('打不過的時候，喊「阿爾，燒！」——但每燒一次，就會燒掉一個名字。'); }
  if (!PLAY.on && !STORY.on && L.slam) tips.push('重兵舉斧（地上紅圈）時按「擋下」：葛倫會衝過去站穩，整個擋住，重兵還會露出破綻。');
  if (!PLAY.on && !STORY.on && stats.blocked && !stats.weakFire) tips.push('擋下重擊後，重兵會露出破綻：那時丟「火團」是三倍傷害。擋之前先存好火。');
  if (!PLAY.on && !STORY.on && L.raise) tips.push('抄寫者念咒的時候用「點射」打斷，倒下的骷髏就不會再站起來。');
  if (!PLAY.on && !STORY.on && L.hook) tips.push('鉤手甩鍊子（藍線）時用「點射」打斷；人被纏住時再點射也能救。孩子躲在柱子後面，鉤子就打不到。');
  if (!PLAY.on && !STORY.on && L.volley) tips.push('弓手瞄準（紅線）時用「點射」打斷他；葛倫來得及也會自己去擋。');
  if (!PLAY.on && !STORY.on && stats.scared && !tips.length) tips.push('阿爾怕的時候，火團要念比較久。葛倫在他旁邊，他會比較快定下來。');
  if (STORY.on && !win) { const missed = G.party.some(u => u.dead && !u.upN && !(u.burnN >= 3)); if (missed || !G.calls) tips.push(MODE.ch === 3 ? '有人倒下時，點他那一格，米拉會去拉他。' : '有人倒下時，下面他那一格會亮：點一下喊他回來。'); if (MODE.ch !== 2) tips.push('打不過的時候，點阿爾那一格「燒！」——會燒掉一個名字，但大火很有用。'); tips.push('沒關係。回到井口，大家會再出發；走過的地方可以直接跳過。'); }
  if (!tips.length) tips.push(win ? (n === 3 ? '完美。再快一點？' : '') : '火不要一有就花光——重兵的重擊要留 3 點擋。');
  $('endTip').innerHTML = win ? '' : (tips[0] || '');
  $('endInfo').innerHTML = STORY.on ? `${win ? `用了 ${Math.round(G.t)} 秒・` : ''}${MODE.ch === 3 ? '米拉拉起來' : '喊回來'} ${G.calls || 0} 次${MODE.ch !== 2 ? `・燒掉 ${G.burnt.length} 個名字` : ''}` : PLAY.on ? `${win ? `用了 ${Math.round(G.t)} 秒・` : ''}舉盾 ${G.guardN || 0}・衝撞 ${playStats().flickN}・拉人 ${Object.values((G.pb || {}).lift || {}).reduce((a, b) => a + b, 0)}・放火 ${G.fireN || 0}${G.burnt.length ? `（燒掉 ${G.burnt.length} 個名字）` : ''}` + (best.n ? `<br>最好：${'★'.repeat(best.n)}${best.t ? `・${Math.round(best.t)} 秒` : ''}` : '') : `${win ? `用了 ${Math.round(G.t)} 秒・` : ''}擋下 ${stats.blocked}・打斷 ${stats.broke}・火團 ${stats.fire}${stats.weakFire ? '（破綻 ' + stats.weakFire + '）' : ''}` + (best.n ? `<br>最好：${'★'.repeat(best.n)}${best.t ? `・${Math.round(best.t)} 秒` : ''}${nb ? '（新紀錄）' : ''}` : '');
  $('again').textContent = run ? '回營火' : '再打一次'; $('other').classList.toggle('hide', !!run);
  $('hud').classList.add('hide'); $('end').classList.remove('hide'); requestAnimationFrame(() => $('end').classList.add('on'));
  if (onEnd) onEnd(G.done);
}
export function onFinish(f) { onEnd = f; }
let onPull = null; export const setPull = f => { onPull = f; }; // 第三章：米拉拉人一次，就忘掉一件事（main.js 管她還記得什麼）

// ---------- 2D 疊圖 ----------
export function draw(o) {
  if (!G) return;
  if (focusF) { const f = focusF.f, tg = f.id !== 'brute' ? archerTarget(f) : null, [x1, y1] = project(f.v.x, 1.2 * f.v.sc, f.v.y), [x2, y2] = tg && tg.v ? project(tg.v.x, 1.2, tg.v.y) : [x1, y1];
    o.fillStyle = '#000a'; o.fillRect(0, 0, S.W, S.H); o.globalCompositeOperation = 'destination-out';
    for (const [x, y, r] of [[x1, y1, f.id === 'brute' ? 130 : 50], [x2, y2, 46]]) { const g = o.createRadialGradient(x, y, r * 0.5, x, y, r); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); o.fillStyle = g; o.beginPath(); o.arc(x, y, r, 0, 7); o.fill(); }
    o.globalCompositeOperation = 'source-over';
    if (tg) { o.strokeStyle = '#ff4030'; o.lineWidth = 3; o.setLineDash([10, 8]); o.lineDashOffset = -S.time * 40; o.beginPath(); o.moveTo(x1, y1); o.lineTo(x2, y2); o.stroke(); o.setLineDash([]); } }
  for (const f of G.foes) if (f.reel && f.v && f.reel.v && !f.dead) { const [x1, y1] = project(f.v.x, 1.4, f.v.y), [x2, y2] = project(f.reel.v.x, 1.0, f.reel.v.y);
    o.strokeStyle = '#a8c0e8'; o.lineWidth = 4; o.setLineDash([7, 5]); o.lineDashOffset = S.time * 30; o.beginPath(); o.moveTo(x1, y1); o.lineTo(x2, y2); o.stroke(); o.setLineDash([]); o.strokeStyle = '#2a3448'; o.lineWidth = 1; o.stroke(); }
  for (const t of tracers) { const [x1, y1] = project(t.a.x, 1.5, t.a.y), [x2, y2] = project(t.b.x, 1.5, t.b.y); o.globalAlpha = clamp(t.t * 5, 0, 1); o.strokeStyle = t.col; o.lineWidth = t.w; o.beginPath(); o.moveTo(x1, y1); o.lineTo(x2, y2); o.stroke(); } o.globalAlpha = 1;
  if (!restS && G.done !== 'stage') for (const u of G.party) if (u.dead && u.downT > 0 && u.v) { const [x, y, ok] = project(u.v.x, 1.2, u.v.y); if (ok) pill(o, x, y - 8, `倒地 ${Math.ceil(u.downT)}`, u.downT / 20, '#ff8a7a', 14); }
  if (!restS && G.done !== 'stage') for (const u of [...G.party, ...G.foes]) { const v = u.v; if (!v || v.dead || !u.on && u.team === 'e') continue; const [x, y, ok] = project(v.x, 2.5 * v.sc, v.y); if (!ok) continue;
    if (u.id === 'hunter') { if (u.chan > 0) pill(o, x, y - 8, u.mv === 'stomp' ? '⚠ 重踏' : u.mv === 'shot' ? '🎯 瞄準' : ['', '🔥 火箭雨', '❄ 落霜', '🔥 鐵水'][MODE.ch], 1 - u.chan / u.chanMax, '#ff4a30', 16); else if (u.weak > 0) pill(o, x, y - 8, '💥 破綻 火團×3', u.weak / WEAK, '#ffc030', 15); continue; }
    const w = u.team === 'p' ? 44 : u.id === 'brute' ? 70 : 36, h = u.team === 'p' ? 6 : 5;
    o.fillStyle = '#000b'; o.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); o.fillStyle = u.team === 'p' ? (u.hp < u.mhp * 0.35 ? '#ff4030' : '#60d060') : '#e04030'; o.fillRect(x - w / 2, y, w * clamp(u.hp / u.mhp, 0, 1), h);
    if (u.team === 'p') { o.font = 'bold 12px sans-serif'; o.lineWidth = 3; o.strokeStyle = '#000'; let nm = NM(u.id); if (u.id === 'al' && u.scared) nm = '😱' + nm; else if (u.id === 'al' && u.fear > 50) nm = '😰' + nm; if (u.band > 0) nm += ' 🩹'; if (u.held) nm += ' ⛓'; o.strokeText(nm, x, y - 9); o.fillStyle = LOOK[u.id].col; o.fillText(nm, x, y - 9); }
    if (u.team === 'e' && u.chan > 0) pill(o, x, y - 22, u.id === 'brute' ? '⚠ 重擊' : u.id === 'archer' ? '🎯 瞄準' : u.id === 'hook' ? (u.reel ? '⛓ 纏住' : '🪝 甩鍊子') : u.curse ? '📖 念咒' : '📖 召喚', 1 - u.chan / u.chanMax, u.id === 'brute' || u.id === 'archer' ? '#ff4a30' : u.id === 'hook' ? '#7ab0ff' : '#8a80ff', u.id === 'brute' ? 18 : 14);
    else if (u.team === 'e' && u.weak > 0) pill(o, x, y - 22, '💥 破綻 火團×3', u.weak / WEAK, '#ffc030', 15);
    else if (u.team === 'e' && u.stun > 0) { o.font = 'bold 15px sans-serif'; o.fillStyle = '#fff0a0'; o.strokeStyle = '#000'; o.lineWidth = 3; o.strokeText('💫 站不穩', x, y - 14); o.fillText('💫 站不穩', x, y - 14); }
    else if (u.team === 'e' && u.burn > 0) { o.font = '13px sans-serif'; o.fillText('🔥', x + w / 2 + 8, y + 2); }
  }
  if (G.mark && G.mark.dead) G.mark = null;
  if (G.mark && G.mark.v) { const [x, y, ok] = project(G.mark.v.x, 0.1, G.mark.v.y); if (ok) { const r = 22 + Math.sin(S.time * 8) * 2; o.strokeStyle = '#ffe070'; o.lineWidth = 3; o.setLineDash([8, 6]); o.lineDashOffset = -S.time * 30; o.beginPath(); o.ellipse(x, y, r * 1.3, r * 0.6, 0, 0, 7); o.stroke(); o.setLineDash([]); } }
  const fi = hero('fia'), t = fi && !fi.dead && liveE(G).length ? snipeTarget(G) : null;
  if (t && t.v && !G.done) { const [x, y, ok] = project(t.v.x, 1.3 * t.v.sc, t.v.y); if (ok) { const r = 16 + Math.sin(S.time * 6) * 2, a = S.time * 2, can = canUse(G, 'snipe');
    o.strokeStyle = can ? '#c8ff90' : '#c8ff9055'; o.lineWidth = 2; o.beginPath(); o.arc(x, y, r, 0, 7); o.stroke();
    for (let i = 0; i < 4; i++) { const q = a + i * Math.PI / 2; o.beginPath(); o.moveTo(x + Math.cos(q) * (r - 5), y + Math.sin(q) * (r - 5)); o.lineTo(x + Math.cos(q) * (r + 6), y + Math.sin(q) * (r + 6)); o.stroke(); } } }
  for (const q of paths) { const v = q.u.v; if (!v || v.dead) continue; const [x1, y1, ok1] = project(v.x, 0.15, v.y), [x2, y2, ok2] = project(q.g.x, 0.15, q.g.y); if (!ok1 || !ok2 || Math.hypot(x2 - x1, y2 - y1) < 14) continue;
    o.globalAlpha = clamp(q.t * 1.6, 0, 0.9); o.strokeStyle = q.col; o.lineWidth = 3; o.setLineDash([6, 6]); o.lineDashOffset = -S.time * 40; o.beginPath(); o.moveTo(x1, y1); o.lineTo(x2, y2); o.stroke(); o.setLineDash([]);
    o.beginPath(); o.arc(x2, y2, 7, 0, 7); o.stroke(); o.globalAlpha = 1; }
  for (const m of marks) { const v = m.v; if (v.dead) continue; const [x, y, ok] = project(v.x, 2.5 * v.sc, v.y); if (!ok) continue; const k = 1 - m.t / 0.9, sc = k < 0.15 ? k / 0.15 * 1.3 : 1.3 - Math.min(0.3, (k - 0.15) * 2), yy = y - 12; // 名字右邊（上面常有對話框）
    o.globalAlpha = clamp(m.t * 3, 0, 1); const xx = x + 40; o.fillStyle = '#000c'; o.beginPath(); o.arc(xx, yy, 11 * sc, 0, 7); o.fill(); o.strokeStyle = m.col; o.lineWidth = 2.5; o.stroke();
    o.fillStyle = m.col; o.font = `bold ${Math.round(16 * sc)}px sans-serif`; o.textBaseline = 'middle'; o.fillText('！', xx + 1, yy + 1); o.textBaseline = 'alphabetic'; o.globalAlpha = 1; }
  const hb = G.foes.find(f => f.id === 'hunter' && !f.npc); if (hb && !restS && !hb.dead) { const w = Math.min(300, S.W - 60), x = S.W / 2 - w / 2, y = $('top').getBoundingClientRect().bottom + 8; o.fillStyle = '#000b'; o.fillRect(x - 2, y - 2, w + 4, 10); o.fillStyle = '#d04a20'; o.fillRect(x, y, w * clamp(hb.hp / hb.mhp, 0, 1), 6); o.fillStyle = '#fff6'; o.fillRect(x + w * 0.7, y - 2, 1, 10); o.fillRect(x + w * 0.5, y - 2, 1, 10); }
  if (ended) return; // 結算畫面蓋上來之後，對話框和字幕不要透出來
  if (cap) { o.font = '12px sans-serif'; const w2 = cap.sub ? o.measureText(cap.sub).width : 0; o.font = 'bold 14px sans-serif'; const w = Math.max(o.measureText(cap.s).width, w2) + 26, h = cap.sub ? 42 : 26, y = $('top').getBoundingClientRect().bottom + 20;
    o.globalAlpha = clamp(cap.t * 3, 0, 1); o.fillStyle = '#000c'; o.beginPath(); o.roundRect(S.W / 2 - w / 2, y - 13, w, h, 13); o.fill(); o.strokeStyle = cap.col; o.lineWidth = 1.5; o.stroke(); o.fillStyle = cap.col; o.fillText(cap.s, S.W / 2, y + 5);
    if (cap.sub) { o.font = '12px sans-serif'; o.fillStyle = '#e8dcc8'; o.fillText(cap.sub, S.W / 2, y + 22); } o.globalAlpha = 1; }
  if ((SK.on || PLAY.on || STORY.on) && !G.done) { if (LAMP.on) drawLamp(o); drawSk(o); if (PLAY.on) { drawObj(o); drawPlay(o); } }
  for (const b of bubbles) drawBubble(o, b);
}
function pill(o, x, y, s, k, col, fs) {
  o.font = `bold ${fs}px sans-serif`; const w = o.measureText(s).width + 34, h = fs + 10; x = clamp(x, w / 2 + 6, S.W - w / 2 - 6); y = Math.max(y, h / 2 + 34);
  o.fillStyle = '#000c'; o.beginPath(); o.roundRect(x - w / 2, y - h / 2, w, h, h / 2); o.fill(); o.strokeStyle = col; o.lineWidth = 2; o.stroke();
  o.fillStyle = '#fff'; o.textAlign = 'left'; o.fillText(s, x - w / 2 + 8, y + 1); o.textAlign = 'center';
  const cx = x + w / 2 - 13, r = h / 2 - 4; o.fillStyle = '#fff3'; o.beginPath(); o.arc(cx, y, r, 0, 7); o.fill(); o.fillStyle = col; o.beginPath(); o.moveTo(cx, y); o.arc(cx, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); o.fill();
}
function drawBubble(o, b) {
  const v = b.v; if (!v) return; const [x, y0, ok] = project(v.x, 3.3, v.y); if (!ok) return;
  o.font = 'bold 13px sans-serif'; const w = o.measureText(b.s).width + 18, h = 24, y = y0 - 26, xx = clamp(x, w / 2 + 6, S.W - w / 2 - 6);
  o.globalAlpha = clamp(b.t * 4, 0, 1); o.fillStyle = '#f4ead8'; o.beginPath(); o.roundRect(xx - w / 2, y - h / 2, w, h, 9); o.fill();
  o.beginPath(); o.moveTo(x - 5, y + h / 2 - 1); o.lineTo(x + 5, y + h / 2 - 1); o.lineTo(x, y + h / 2 + 7); o.fill(); o.fillStyle = '#2a1a10'; o.fillText(b.s, xx, y + 1);
  if (b.nm) { o.font = 'bold 12px sans-serif'; const nw = o.measureText(b.nm).width + 12, nx = xx - w / 2 + nw / 2 + 2; const ty = y - h / 2 - 11; o.fillStyle = '#3a2416'; o.beginPath(); o.roundRect(nx - nw / 2, ty - 9, nw, 18, 6); o.fill(); o.fillStyle = '#ffd890'; const bl = o.textBaseline; o.textBaseline = 'middle'; o.fillText(b.nm, nx, ty + 1); o.textBaseline = bl; }
  o.globalAlpha = 1;
}
export const _t = { get rest() { return restS && { i: restS.i, n: restS.q.length, q: restS.q.map(l => l[0] + '：' + l[1]) }; }, get G() { return G; }, get cap() { return cap; }, press: k => press(k, document.querySelector(`.sk[data-k="${k}"]`)), get intro() { return intro; }, get slow() { return slowT; }, get focus() { return focusF; } };

// ---------- 草圖：一句話 ----------
// 最要緊的時候停下來：上面一句「發生什麼事」，下面兩句話讓你選。8 秒沒選＝他們自己決定
let SKM = null, crisisS = null; const CR_T = 8;
export const setSketch = o => { SKM = o; };
export const lastG = () => G;
function openCrisis(c) { const o = SKM && SKM.crisis(c); if (!o) { decide(G, -1); return; }
  crisisS = { c, t: 0, o }; smp('bell', 0.5, 0.8); smp('whisper', 0.4, 1.2); duck(1.2, 0.5);
  const el = $('crisis'); el.innerHTML = `<div class="crT">${o.text}</div>${o.sub ? `<div class="crS">${o.sub}</div>` : ''}<div class="crBar"><i id="crBar"></i></div>${o.opts.map((t, i) => `<button data-i="${i}">${t.t}</button>`).join('')}`;
  el.classList.remove('hide'); requestAnimationFrame(() => el.classList.add('on'));
  for (const b of el.querySelectorAll('button')) b.onclick = e => { e.stopPropagation(); choose(+b.dataset.i); };
  rec(`停下來：${o.text.replace(/<[^>]+>/g, '')}｜${o.opts.map(x => x.t).join('／')}`); }
function closeCrisis() { const el = $('crisis'); el.classList.remove('on'); el.classList.add('hide'); crisisS = null; }
function choose(i) { if (!crisisS || !G) return; const C = crisisS, o = C.o; closeCrisis(); decide(G, i);
  rec(i < 0 ? `沒有喊（${C.t.toFixed(1)}秒）` : `你喊：「${o.opts[i].t}」（想了 ${C.t.toFixed(1)} 秒）`);
  if (i < 0) { banner('你沒有喊', '他們自己決定'); return; }
  smp('anvil', 0.5, 1.1); floatT(CX, 10.2 * T, o.opts[i].t, '#ffffff', 18);
  const R = o.opts[i].reply || []; R.forEach(([id, t], j) => after(0.15 + j * 0.9, () => say(id, t, 1.6))); }

// 鏡頭走到某個人面前（出發前跟他說話）；開場先停著
let camF = null, holdI = false, talkLog = [], chatT = 0, idleT = 0; const chatU = {};
export const focusOn = id => { camF = id; }, holdIntro = b => { holdI = b; }, sayAs = (id, t, d = 2.6) => say(id, t, d), talk0 = () => { talkLog = []; }, lastTalk = () => talkLog;
// 他們自己的話：同一時間不要太吵（全體 2.2 秒、每人 4 秒）
function chatter(k, u, a, e) { if (G.done || crisisS || intro > 0) return; const now = G.t, up = id => { const h = hero(id); return !!(h && !h.dead); };
  let kk = k, uu = u; if (k === 'hit' && u.team === 'e' && u.dead && typeof e[3] === 'string') { kk = 'kill'; uu = e[3]; }
  if (k === 'hit' && u.team === 'e' && kk !== 'kill') return;
  if (!['hit', 'kill', 'down'].includes(kk)) return;
  if (kk !== 'down' && now - chatT < 2.2) return;
  const L = SKM.react(kk, uu, a, G, up); if (!L || !L.length) return; const [id] = L[0]; if (kk !== 'down' && now - (chatU[id] || -9) < 4) return;
  chatT = now; idleT = now; L.forEach(([w, t], j) => { chatU[w] = now; after(j * 1.1, () => say(w, t, 1.6)); }); }
function idleChat() { if (!(SK.on || PLAY.on || STORY.on && MODE.ch === 1) || !SKM || !G || G.done || crisisS || intro > 0) return; if (G.t - idleT < 11 || G.t - chatT < 3) return; idleT = G.t; const L = SKM.react('idle', null, null, G, id => { const h = hero(id); return !!(h && !h.dead); }); if (!L) return; chatT = G.t; L.forEach(([w, t], j) => after(j * 1.3, () => say(w, t, 1.8))); }
// 每個人腳下一圈自己的顏色；停下來時，相關的人頭上有大名字
function drawSk(o) { const ell = (u, col, w, a) => { const [x, y, ok] = project(u.v.x, 0.05, u.v.y); if (!ok) return; o.globalAlpha = a; o.strokeStyle = col; o.lineWidth = w; o.beginPath(); o.ellipse(x, y, 24, 10, 0, 0, 7); o.stroke(); o.globalAlpha = 1; };
  for (const u of G.party) if (u.v && !u.dead && LOOK[u.id]) ell(u, LOOK[u.id].col, camF === u.id || (LAMP.on && lit(u)) ? 4 : 2.5, camF && camF !== u.id ? 0.25 : LAMP.on && !lit(u) ? 0.35 : 0.85);
  if (!crisisS) return; const c = crisisS.c, who = [c.who, c.helper, c.a, c.b].filter(x => x && x.team === 'p'), act = c.k === 'two' || c.k === 'slam' || (c.k === 'scared') ? hero('gren') : null; if (act && !who.includes(act)) who.push(act);
  const pulse = 1 + Math.sin(S.time * 8) * 0.08;
  for (const u of who) { if (!u.v) continue; ell(u, LOOK[u.id].col, 5, 1); const [x, y, ok] = project(u.v.x, 0.05, u.v.y); if (!ok) continue; const nm = NM(u.id), fs = Math.round(20 * pulse); o.font = `bold ${fs}px sans-serif`; const w = o.measureText(nm).width + 22, X = clamp(x, w / 2 + 6, S.W - w / 2 - 6), Y = y + 30; // 名字放在腳下，不跟頭上的話疊在一起
    o.fillStyle = '#000d'; o.beginPath(); o.roundRect(X - w / 2, Y - fs / 2 - 7, w, fs + 14, 10); o.fill(); o.strokeStyle = LOOK[u.id].col; o.lineWidth = 2.5; o.stroke(); o.fillStyle = LOOK[u.id].col; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(nm, X, Y); o.textBaseline = 'alphabetic'; }
  for (const f of [c.f, c.ta, c.tb]) if (f && f.v && !f.dead) ell(f, '#ff5040', 4, 0.9); }
// ---------- 燈：你用手指拖著走 ----------
let lampG = null, lampL = null, dragged = false, lampOn = {}, darkT = {}, lampChatT = 0; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
function lampInit() { const P = G.party; LAMP.x = LAMP.tx = P.reduce((s, p) => s + p.x, 0) / P.length; LAMP.y = LAMP.ty = P.reduce((s, p) => s + p.y, 0) / P.length + 0.2 * T; dragged = false; lampOn = {}; darkT = {}; lampChatT = 0;
  hemi.intensity = 0.3; L1.intensity = 8; L2.intensity = 6;
  if (!lampL) { lampL = new THREE.PointLight(0xffc070, 60, LAMP.r * U * 3.2, 1.3); scene.add(lampL); }
  if (lampG) { lampG.keep = false; lampG.life = 0; } lampG = glow(LAMP.x, 1.3, LAMP.y, 0xffc060, 2.4, 99, { keep: true });
  after(2.6, () => { if (!dragged && G && !G.done) hint('按住畫面，把燈拖過去<small>燈照到的人比較勇敢，也會自己出招；倒下的人被燈照著，會撐起來。燈照不到的地方，他們只能靠自己——敵人也看得到燈</small>', true); }); }
function lampTick(dt) { if (!lampG) return; lampG.x = LAMP.x; lampG.y = LAMP.y; lampG.op = 0.75 + Math.sin(S.time * 7) * 0.08 + Math.sin(S.time * 19) * 0.04; upGlow(lampG, 0);
  lampL.position.set(LAMP.x * U, 2.2, LAMP.y * U); lampL.intensity = G.done ? 20 : 55 + Math.sin(S.time * 9) * 5;
  if (Math.random() < 0.3) glow(LAMP.x + rand(-4, 4), rand(1.1, 1.6), LAMP.y + rand(-3, 3), 0xffd080, rand(0.2, 0.4), rand(0.4, 0.8), { vh: rand(0.6, 1.4) });
  if (G.done || intro > 0) return;
  for (const u of liveP(G)) { const L = lit(u); if (L && !lampOn[u.id] && (darkT[u.id] || 0) > 4 && G.t - lampChatT > 3) { const t = SKM.lampLine(u.id, G, lit); if (t) { lampChatT = G.t; say(u.id, t, 1.6); } }
    if (L) darkT[u.id] = 0; else darkT[u.id] = (darkT[u.id] || 0) + dt; lampOn[u.id] = L;
    if (u.id === 'al' && !L && u.scared && (darkT.al || 0) > 3 && G.t - lampChatT > 5) { lampChatT = G.t; say('al', pick(['好、好黑……', '燈、燈呢……？', '看、看不到……']), 1.6); } } }
function toLamp(e) { if (!G || G.done || !LAMP.on || restS) return; const r = cv0.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(ground, hitP)) return; LAMP.tx = clamp(hitP.x / U, CX - 2.1 * T, CX + 2.1 * T); LAMP.ty = clamp(hitP.z / U, 2.2 * T, 9.6 * T);
  if (!dragged) { dragged = true; hint(''); rec(`第一次拖燈・第${G.t.toFixed(1)}秒`); } }
const cv0 = $('cv'); let pressing = false;
cv0.addEventListener('pointerdown', e => { if (!LAMP.on) return; pressing = true; toLamp(e); try { cv0.setPointerCapture(e.pointerId); } catch (er) { /* 沒差 */ } });
cv0.addEventListener('pointermove', e => { if (pressing) toLamp(e); });
for (const k of ['pointerup', 'pointercancel']) cv0.addEventListener(k, () => { pressing = false; });
// 地上的光圈＋手指要去的地方
function drawLamp(o) { const N = 28, pts = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, [x, y, ok] = project(LAMP.x + Math.cos(a) * LAMP.r, 0.04, LAMP.y + Math.sin(a) * LAMP.r); if (ok) pts.push([x, y]); }
  if (pts.length > 3) { o.beginPath(); pts.forEach(([x, y], i) => i ? o.lineTo(x, y) : o.moveTo(x, y)); o.closePath(); o.fillStyle = 'rgba(255,200,110,0.10)'; o.fill(); o.strokeStyle = 'rgba(255,210,130,0.7)'; o.lineWidth = 2; o.setLineDash([6, 5]); o.lineDashOffset = -S.time * 20; o.stroke(); o.setLineDash([]); }
  if (Math.hypot(LAMP.tx - LAMP.x, LAMP.ty - LAMP.y) > 0.3 * T) { const [x, y, ok] = project(LAMP.tx, 0.04, LAMP.ty); if (ok) { o.strokeStyle = 'rgba(255,220,140,0.6)'; o.lineWidth = 2; o.beginPath(); o.arc(x, y, 8, 0, 7); o.stroke(); } } }

// ---------- 你操作莫娜：拇指按住拖＝走；放開＝她自己打身邊的；點一下＝舉盾 ----------
let stick = null, moved = false, guardTaught = false, liftTaught = false, dashTaught = false, walkN = 0, tapN = 0, tapOk = 0, flickN = 0; const ray2 = new THREE.Raycaster(), ndc2 = new THREE.Vector2(), gnd2 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let lastTk = ''; try { const t = JSON.parse(localStorage.getItem('ember-story-taught') || '{}'); moved = !!t.m; guardTaught = !!t.g; liftTaught = !!t.l; dashTaught = !!t.d; lastTk = [moved, guardTaught, liftTaught, dashTaught].join(); } catch (e) { /* 沒差 */ } // 教過的不再教（重新整理也一樣）
function playInit() { objInit(); stick = null; walkN = 0; tapN = 0; tapOk = 0; flickN = 0; // 教過的不再教（一趟裡） PLAY.mx = PLAY.my = 0; PLAY.cd = 0;
  after(2.6, () => { if (!moved && G && !G.done) hint('拇指按住、往哪拖，莫娜就往哪走<small>放開手：她站定，自己打身邊的敵人</small>', true); }); }
function toWorld(cx, cy) { const r = cvP.getBoundingClientRect(); ndc2.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray2.setFromCamera(ndc2, camera); const h = new THREE.Vector3(); return ray2.ray.intersectPlane(gnd2, h) ? { x: h.x / U, y: h.z / U } : null; }
function toWorldD(st) { const a = toWorld(st.s0x, st.s0y), b = toWorld(st.cx, st.cy); return a && b ? { x: b.x - a.x, y: b.y - a.y } : null; }
function stickDir() { if (!stick) return; const dx = stick.cx - stick.sx, dy = stick.cy - stick.sy, L = Math.hypot(dx, dy);
  if (L > 70) { stick.sx = stick.cx - dx / L * 70; stick.sy = stick.cy - dy / L * 70; } // 拖太遠：底座跟著拇指走
  if (L < 9) { PLAY.mx = PLAY.my = 0; return; } const a = toWorld(stick.sx, stick.sy), b = toWorld(stick.cx, stick.cy); if (!a || !b) return;
  const wx = b.x - a.x, wy = b.y - a.y, wl = Math.hypot(wx, wy) || 1, m = Math.min(1, L / 40); PLAY.mx = wx / wl * m; PLAY.my = wy / wl * m;
  if (!moved && G && !G.done) { moved = true; hint(''); rec(`第一次走・第${G.t.toFixed(1)}秒`); } }
const cvP = $('cv');
cvP.addEventListener('pointerdown', e => { if (!PLAY.on || !G || G.done || restS) return; stick = { s0x: e.clientX, s0y: e.clientY, sx: e.clientX, sy: e.clientY, cx: e.clientX, cy: e.clientY, t0: performance.now(), far: 0, id: e.pointerId }; try { cvP.setPointerCapture(e.pointerId); } catch (er) { /* 沒差 */ } });
cvP.addEventListener('pointermove', e => { if (!stick || e.pointerId !== stick.id) return; stick.cx = e.clientX; stick.cy = e.clientY; stick.far = Math.max(stick.far, Math.hypot(stick.cx - stick.sx, stick.cy - stick.sy)); stickDir(); });
for (const k of ['pointerup', 'pointercancel']) cvP.addEventListener(k, e => { if (!stick || e.pointerId !== stick.id) return; const dur = performance.now() - stick.t0, tap = k === 'pointerup' && dur < 320 && stick.far < 22, flick = k === 'pointerup' && !tap && stick.far > 28 && dur < 360 && stick.far / dur > 0.2 ? toWorldD(stick) : null; window.__rel = [dur, stick.far]; stick = null; PLAY.mx = PLAY.my = 0; if (moved) walkN++;
  if (flick && G && !G.done && intro <= 0 && G.ctl) { kidRoll(G, flick.x, flick.y); }
  else if (flick && G && !G.done && intro <= 0) { flickN++; if (playDash(G, flick.x, flick.y)) { if (!dashTaught) { dashTaught = true; hint(''); } } else { const g = hero('gren'); if (g && g.v) floatT(g.v.x, g.v.y - 10, '還在喘', '#a89c90', 13); } }
  if (tap && G && !G.done && intro <= 0 && G.ctl) { const u = hero(G.ctl); if (u && u.v) floatT(u.v.x, u.v.y - 10, `${NM(u.id)}沒有盾`, '#a89c90', 13); }
  else if (tap && G && !G.done && intro <= 0) { tapN++; if (playGuard(G)) { tapOk++; if (!guardTaught) { guardTaught = true; if (slowT > 0) { slowT = 0; hint(''); } } } else if (PLAY.cd > 0 && G.guard <= 0) { const g = hero('gren'); if (g && g.v) floatT(g.v.x, g.v.y - 10, '盾還沒好', '#a89c90', 13); } } });
const fireB = $('fireB'); if (fireB) fireB.onclick = e => { e.stopPropagation(); if (!G || G.done || intro > 0 || !PLAY.on) return; if (callFire(G)) { rec(`喊阿爾放火（燒掉一個名字）・第${G.t.toFixed(1)}秒`); } else { const a = hero('al'); if (a && a.v) floatT(a.v.x, a.v.y - 10, !a || a.dead ? '' : G.energy < 2 ? '沒有火了' : '還在念', '#a89c90', 13); } };
function playTick(dt) { const tk = [moved, guardTaught, liftTaught, dashTaught].join(); if (tk !== lastTk) { lastTk = tk; try { localStorage.setItem('ember-story-taught', JSON.stringify({ m: moved, g: guardTaught, l: liftTaught, d: dashTaught })); } catch (e) { /* 沒差 */ } } if (G && G.obj && !G.done) objTick(dt); if (fireB && G) { const a = hero('al'), ok = a && !a.dead && G.energy >= 2 && !(G.fireT > 0) && PLAY.fcd <= 0; fireB.classList.toggle('off', !ok); const sm = fireB.querySelector('small'), tx = G.energy < 2 ? '沒有火了・打骷髏撿名字' : PLAY.fcd > 0 ? `還在念・${Math.ceil(PLAY.fcd)}` : (G.loose || 0) >= 2 ? '這把火沒有名字' : G.nameQ[0] ? `燒掉「${G.nameQ[0]}」` : '燒掉一個名字'; if (sm.textContent !== tx) sm.textContent = tx; }
  if (!G || G.done || intro > 0) return; const F = liveE(G);
  if (!dashTaught && moved && slowT <= 0 && (G.wave >= 1 || G.t > 14) && !F.some(f => SLAM(f) && f.chan > 0)) { dashTaught = true; slowT = 1.4; hint('手指往一個方向快速一甩<small>莫娜會衝過去，把路上的敵人撞開、打斷他們瞄準和念咒<br>衝的那一下，什麼都打不到她</small>', true); after(5, () => hint('')); rec(`教甩・第${G.t.toFixed(1)}秒`); }
  if (!guardTaught && slowT <= 0) { const sl = F.find(f => SLAM(f) && f.chan > 0); if (sl) { guardTaught = true; slowT = 1.6; hint('重兵舉起斧頭了！<small>點一下畫面：莫娜舉盾頂住，站她旁邊的人也被護住<br>或者甩一下手指，衝出那一圈</small>', true); rec(`重兵第一次舉斧・第${G.t.toFixed(1)}秒`); } }
  if (!liftTaught && !G.ctl) { const dn = G.party.find(p => p.dead && p.downT > 0 && p.id !== 'gren'); if (dn) { liftTaught = true; hint(`${NM(dn.id)}倒下了<small>走到他身邊站一下，就能把他拉起來（倒下太久就回不來了）</small>`, true); after(4, () => hint('')); } } }
function drawPlay(o) { const g = hero('gren');
  if (g && g.v && !g.dead) { const [x, y, ok] = project(g.v.x, 0.05, g.v.y); if (ok) { // 盾：冷卻圈
    const k = G.guard > 0 ? 1 : 1 - PLAY.cd / PLAY.gCd; o.lineWidth = 4; o.strokeStyle = G.guard > 0 ? 'rgba(255,207,107,0.95)' : k >= 1 ? 'rgba(255,207,107,0.7)' : 'rgba(160,150,140,0.5)';
    o.beginPath(); o.ellipse(x, y, 24, 12, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); o.stroke(); } }
  const kc = G.ctl && hero(G.ctl); if (kc && kc.v) { const [x, y, ok] = project(kc.v.x, 0.05, kc.v.y); if (ok) { o.lineWidth = 4; o.strokeStyle = 'rgba(159,224,138,0.95)'; o.beginPath(); o.ellipse(x, y, 22, 11, 0, 0, 7); o.stroke(); } }
  for (const u of G.party) if (u.dead && u.downT > 0 && u.v) { const [x, y, ok] = project(u.v.x, 0.05, u.v.y); if (!ok) continue; const k = (u.liftT || 0) / (u.id === 'gren' ? 1.8 : PLAY.liftT);
    o.lineWidth = 3; o.strokeStyle = 'rgba(255,120,100,0.6)'; o.setLineDash([4, 4]); o.beginPath(); o.ellipse(x, y, 26, 13, 0, 0, 7); o.stroke(); o.setLineDash([]);
    if (k > 0) { o.strokeStyle = '#ffe0a0'; o.lineWidth = 5; o.beginPath(); o.ellipse(x, y, 26, 13, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); o.stroke(); }
    o.font = 'bold 13px sans-serif'; o.textAlign = 'center'; o.fillStyle = '#ffb0a0'; o.fillText(`${Math.ceil(u.downT)}`, x, y + 28); }
  if (stick) { const dx = stick.cx - stick.sx, dy = stick.cy - stick.sy, L = Math.hypot(dx, dy), m = Math.min(L, 40), kx = L ? stick.sx + dx / L * m : stick.sx, ky = L ? stick.sy + dy / L * m : stick.sy, r = cvP.getBoundingClientRect();
    o.save(); o.translate(-r.left, -r.top); o.globalAlpha = 0.35; o.strokeStyle = '#fff'; o.lineWidth = 2; o.beginPath(); o.arc(stick.sx, stick.sy, 40, 0, 7); o.stroke(); o.globalAlpha = 0.5; o.fillStyle = '#ffd890'; o.beginPath(); o.arc(kx, ky, 16, 0, 7); o.fill(); o.restore(); o.globalAlpha = 1; } }

export const playStats = () => ({ tapN, tapOk, flickN });

// ---------- 房間目標：守住、救人、衝過去 ----------
let capU = null, objTaught = {};
const OBJT = { hold: ['守住：阿爾在描地圖', '他站在亮的那一圈裡畫。他害怕時手會抖、畫得很慢；倒下就停<br>站在他旁邊，他比較不怕<br>骷髏會一直下來，撐到他畫完'], rescue: ['救人：有人被鍊在裡面', '走到他身邊站一下，就能解開鍊子<br>時間到，他會被拖進黑暗'], run: ['衝過去：地上會噴火', '帶大家跑到上面的門。孩子會跟著你走<br>倒下的人要先拉起來'] };
function objInit() { if (capU && capU.v) { capU.v.c.root.parent && capU.v.c.root.parent.remove(capU.v.c.root); } capU = null; const O = G && G.obj; if (!O) return;
  objSnd = 1.2; objSec = -1; if (O.k === 'rescue') { capU = { x: O.x, y: O.y, r: 0.3 * T, team: 'n', moving: false }; const c = new Char('npc', CLIPS.hero, 0xc8b8a8); c.play('Idle'); c.root.scale.setScalar(0.95); capU.v = mkV(c, capU); capU.v.face = Math.PI / 2; }
  if (!objTaught[O.k]) { objTaught[O.k] = 1; const my = G, tell = () => { if (G !== my || G.done) return; if (intro > 0) { after(0.5, tell); return; } hint(`${OBJT[O.k][0]}<small>${OBJT[O.k][1]}</small>`, true); slowT = 1.2; after(5, () => hint('')); }; after(0.5, tell); } }
let objSnd = 0, objSec = -1;
function objTick(dt) { const O = G.obj; if (!O) return; const el = $('wave');
  // 聲音：描地圖的沙沙聲（筆停了就沒聲音）、鍊子、最後五秒的滴答
  if (O.k === 'hold' && O.drawing && (objSnd -= dt) <= 0) { objSnd = O.shaky ? 1.6 : 0.9; smp(Math.random() < 0.6 ? 'page' : 'flip', O.shaky ? 0.12 : 0.2, rand(1.1, 1.4)); }
  if (O.k === 'rescue' && O.st === 'chained') { if ((objSnd -= dt) <= 0) { objSnd = rand(3, 4.5); smp('chain', 0.28, rand(0.8, 1)); } const sec = Math.ceil(O.t); if (sec !== objSec) { objSec = sec; if (sec <= 5 && sec > 0) smp('click', 0.35, sec <= 2 ? 1.3 : 1.1); } }
  if (O.k === 'hold') el.textContent = `描地圖 ${Math.min(100, Math.round(O.p / O.need * 100))}%${!O.drawing ? '・筆停了！' : O.shaky ? '・手在抖' : ''}`;
  if (O.k === 'rescue') el.textContent = O.st === 'chained' ? `⛓ 救他：剩 ${Math.ceil(O.t)} 秒` : O.st === 'free' ? '救出來了・打完剩下的' : '沒救到・打完剩下的';
  if (O.k === 'run') el.textContent = `衝過去 ${O.seg + 1}／${O.segs}・到門口 ${O.in || 0}／${O.need || 0}`;
  if (capU) { if (O.st === 'free') { capU.x += (CX - capU.x) * Math.min(1, dt * 0.8); capU.y += (9.3 * T - capU.y) * Math.min(1, dt * 0.5); capU.moving = Math.abs(9.3 * T - capU.y) > 6; } if (O.st === 'lost' && capU.v) { capU.y -= dt * 40; capU.v.c.root.visible = capU.y > 0.6 * T; } moveV(capU, dt); }
  if (O.k === 'hold' && O.drawing && Math.random() < dt * 6) { const a = hero('al'); if (a && a.v) glow(a.v.x + rand(-6, 6), 0.3, a.v.y + rand(-4, 4), 0xffd890, 0.3, 0.6); } }
function objDone(k) { for (let i = 0; i < 3; i++) after(0.2 + i * 0.4, () => musSing(lv)); rec(`房間目標完成：${{ hold: '阿爾描完地圖', rescue: '救出被鍊住的人', run: '大家衝到門口' }[k]}・第${G.t.toFixed(1)}秒`); smp('power', 0.5);
  if (k === 'hold') { banner('描完了', '這一段路，阿爾畫下來了'); after(0.6, () => say('al', '畫、畫好了！這一段……我記住了。', 2.2)); }
  if (k === 'rescue') { smp('chain', 0.6, 1.2); banner('解開了', '他還活著'); if (capU && capU.v) floatT(capU.v.x, capU.v.y - 14, '得救了', '#ffe0a0', 17); after(0.6, () => { if (capU && capU.v) bubble(capU.v, '……謝、謝謝。我身上還有一點乾糧，你們拿去。', 2.6, '被鍊住的人'); }); }
  if (k === 'run') { banner('過來了', '門在身後關上'); after(0.6, () => say('rock', '……呼。腳底板燙的。', 2)); } }
function drawObj(o) { const O = G.obj; if (!O) return; const ring = (x, y, r, col, w, k = 1, dash) => { const [px, py, ok] = project(x, 0.05, y); if (!ok) return; o.strokeStyle = col; o.lineWidth = w; if (dash) o.setLineDash(dash); o.beginPath(); o.ellipse(px, py, r, r / 2, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); o.stroke(); o.setLineDash([]); };
  if (O.k === 'hold') { ring(O.x, O.y, 34, O.drawing ? 'rgba(255,216,144,0.8)' : 'rgba(255,120,100,0.8)', 3, 1, [6, 5]); ring(O.x, O.y, 40, '#ffd890', 5, Math.min(1, O.p / O.need)); }
  if (O.k === 'rescue' && O.st === 'chained') { const [lx, ly, lok] = project(O.x, 2.6, O.y); if (lok) { o.font = 'bold 13px sans-serif'; o.textAlign = 'center'; o.fillStyle = '#ffd0c0'; o.fillText('⛓ 救我', lx, Math.max(44, ly)); } ring(O.x, O.y, 28, 'rgba(200,200,220,0.7)', 3, 1, [3, 4]); if (O.free > 0) ring(O.x, O.y, 34, '#ffe0a0', 5, O.free / 1.5); ring(O.x, O.y, 40, 'rgba(255,110,90,0.8)', 3, O.t / O.max); }
  if (O.k === 'run') { const [x1, y1, ok1] = project(CX - 2.1 * T, 0.05, O.door), [x2, y2, ok2] = project(CX + 2.1 * T, 0.05, O.door); if (ok1 && ok2) { o.strokeStyle = 'rgba(255,216,120,0.85)'; o.lineWidth = 3; o.setLineDash([10, 6]); o.lineDashOffset = -S.time * 30; o.beginPath(); o.moveTo(x1, y1); o.lineTo(x2, y2); o.stroke(); o.setLineDash([]); o.font = 'bold 14px sans-serif'; o.textAlign = 'center'; o.fillStyle = '#ffd890'; o.fillText('門', (x1 + x2) / 2, (y1 + y2) / 2 - 10); } } }

// ---------- 莫娜倒下：換你是孩子 ----------
const KIDL = { fia: [['fia', '莫娜姊！起來！'], ['gren', '……誰教妳跑回來的。'], ['fia', '妳啊。']], rock: [['rock', '……吃。'], ['gren', '……硬死了。'], ['rock', '硬的才撐得久。']], al: [['al', '莫、莫娜姊……我、我拉不動……'], ['gren', '拉得動。……你拉起來了。']] };
function kidSwap(k, g) { rec(`莫娜倒下・換成${NM(k.id)}・第${G.t.toFixed(1)}秒`); smp('doom', 0.5, 0.9); duck(2, 0.3); slowT = 1.6; banner(`${NM('gren')}倒下了`, `換你是${NM(k.id)}`);
  hint(`你現在是${NM(k.id)}<small>跑到${NM('gren')}身邊站著，把她拉起來<br>${k.id === 'fia' ? '站著不動時，菲雅會自己射最近的敵人；' : ''}甩一下手指可以翻滾躲開</small>`, true); after(4.5, () => hint(''));
  if (k.v) after(0.5, () => bubble(k.v, k.id === 'fia' ? '……我來。' : k.id === 'rock' ? '……我去。' : '我、我、我去！', 1.8)); }
function kidBack(k, g) { for (let i = 0; i < 3; i++) after(i * 0.45, () => musSing(lv)); rec(`${NM(k.id)}把莫娜拉起來・第${G.t.toFixed(1)}秒`); smp('power', 0.5, 1.2); banner(`${NM(k.id)}把${NM('gren')}拉起來了`, '');
  const L = KIDL[k.id] || []; L.forEach(([id, t], i) => after(0.4 + i * 1.6, () => { const u = hero(id); if (u && u.v) bubble(u.v, t, 1.8); })); }
