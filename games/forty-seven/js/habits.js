// 下面的人站在哪裡、一直在做什麼（還沒想起來的時候）；想起來以後待在哪裡
import { rand } from './world.js';
import { sfx } from './audio.js';

// 小工具：一直做一件事。yield 秒數＝等；yield 函式＝等到它變成真
const walk = (a, x, z, speed = 1.7, y) => { a.go([{ x, z }], speed); return () => !a.path.length; };
const once = (a, n, ts) => a.once(n, ts);
const near = (a, k, v) => a.near && sfx(k, v); // 離得近才出聲

// skel：哪一種骨頭；r、l、b：手上、背後的東西；st：站的地方 [x, z, 朝向]；up：醒來以後 [x, z, 朝向, 姿勢]
export const SPOT = {
  vik: { skel: 'd', l: 'rshield', st: [-3.2, -4.9, Math.PI], up: [-3.2, -4.9, Math.PI, 'Blocking'], *h(a) { a.rest('Blocking'); while (true) { yield rand(5, 9); a.look({ x: a.x - 3, z: a.z - 4 }); yield 1.6; a.look(null); } } },
  oa: { skel: 'a2', b: 'sack', st: [4.6, 3.0, Math.PI], up: [1.7, 3.0, 0.3, 'Idle'], by: [2.2, 1.6], cam: [3.9, 0.2, 21, 2.3], *h(a) { while (true) {
    a.rest('Unarmed_Idle'); a.face(Math.PI); yield 0.9; yield walk(a, 4.55, -1.5, 1.05); near(a, 'knock', 0.5); a.look({ x: 4.5, z: -9, py: -0.35 }); yield 1.6; a.face(0); yield 0.5; a.once('Sit_Floor_Down', 1); yield 1.0; a.free(); a.rest('Sit_Floor_Idle'); yield 2.8; a.rest('Unarmed_Idle'); a.once('Sit_Floor_StandUp', 1.1); yield 1.3; a.look(null); yield walk(a, 4.6, 3.0, 1.4); yield 1.2; } } },
  bo: { skel: 'a', tint: 0xf0e8dc, r: 'dough', st: [-0.3, -2.9, 0], up: [-0.3, -2.9, 0, 'Unarmed_Idle'], *h(a) { while (true) { for (let i = 0; i < 4; i++) { near(a, 'soft', 0.35); yield once(a, 'Interact', 0.85); } a.look({ x: -5.8, z: -1.6 }); yield 1.8; a.look(null); yield once(a, 'PickUp', 1); } } },
  seth: { skel: 'c', st: [2.1, -1.7, 1.75], up: [2.3, 0.6, 1.9, 'Idle'], *h(a) { while (true) { a.rest('Unarmed_Idle'); a.face(1.75); yield 0.8; for (const p of ['A', 'B', 'A']) { near(a, 'whoosh', 0.4); yield once(a, 'Unarmed_Melee_Attack_Punch_' + p, 1.15) - 0.1; } near(a, 'hit', 0.5); a.once('Death_A', 1.25, true); yield 3.2; a.free(); near(a, 'bone', 0.4); yield once(a, 'Lie_StandUp', 1); yield once(a, 'Use_Item', 1); } } },
  dora: { skel: 'b', tint: 0xfff0d8, st: [-2.7, -4.6, 0.5], up: [-2.7, -4.6, 0.5, 'Cheer'], *h(a) { a.rest('Unarmed_Idle'); while (true) { a.face(2.8); yield 0.7; if (a.near) sfx('dora', 0.5); for (let i = 0; i < 2; i++) yield once(a, 'Cheer', 0.9); a.face(0.4); yield 0.5; for (let i = 0; i < 2; i++) yield once(a, 'Cheer', 0.9); yield 1.4; } } },
  hack: { skel: 'd', tint: 0xd8d0c8, r: 'quill', st: [-2.4, -3.5, 0], up: [-2.4, -3.5, 0, 'Idle'], *h(a) { a.rest('Unarmed_Idle'); a.look({ x: -2.4, z: 0, py: 0.4 }); while (true) { for (let i = 0; i < 2; i++) { near(a, 'write', 0.4); yield once(a, 'Use_Item', 0.9); } near(a, 'scratch', 0.5); yield once(a, '1H_Melee_Attack_Chop', 1.2); yield 1.1; } } },
  beth: { skel: 'b', r: null, l: 'book', st: [2.0, 2.9, 0.9], up: [2.0, 2.9, 0.9, 'Sit_Floor_Idle'], sit: 1, *h(a) { while (true) { a.rest('Sit_Floor_Idle'); a.look({ x: 3.4, z: 3.9, py: 0.25 }); yield 3.4; near(a, 'page', 0.4); yield 2.6; a.look({ x: 3.4, z: 3.9, py: 0.6 }); yield 1.8; a.look(null); a.once('Lie_Down', 0.7); yield 1.6; a.free(); a.rest('Lie_Idle'); yield 3.4; a.once('Lie_StandUp', 1.2); a.rest('Sit_Floor_Idle'); yield 1.4; } } },
  ida: { skel: 'c', tint: 0xe8e4d0, st: [-3.2, -4.7, 0], up: [0.6, -1.9, 0, 'Idle'], by: [-0.7, 0.1], cam: [-0.8, -3.4, 18, 1.1], *h(a) { a.rest('Unarmed_Idle'); while (true) for (const x of [-3.2, -0.9, 1.5]) { yield walk(a, x, -4.6, 1.8); a.face(0); yield 0.3; yield once(a, 'Interact', 1); if (x > 1) { yield once(a, 'Interact', 0.9); near(a, 'thud', 0.4); yield once(a, 'Unarmed_Melee_Attack_Kick', 1); yield once(a, 'Interact', 0.8); } yield 0.3; } } },
  spar: { skel: 'a2', sc: 0.8, st: [3.9, 3.6, Math.PI], up: [3.9, 3.4, -0.6, 'Idle'], by: [2.0, 0.6], cam: [3.4, 0.2, 21, 0.8], *h(a) { while (true) { yield walk(a, 3.95, -3.6, 6.2); near(a, 'slap', 0.4); yield once(a, 'Interact', 2.4) * 0.6; a.look({ x: 3.2, z: 4 }); yield walk(a, 3.95, 3.9, 6.2); a.look(null); a.face(Math.PI); yield 0.7; yield once(a, 'Jump_Full_Short', 1.5) * 0.7; } } },
  lina: { skel: 'a', tint: 0xe8f0e0, r: 'can', st: [-4.6, 2.0, 0], up: [-3.2, 1.9, 0, 'Idle'], by: [-0.7, 1.2], cam: [-2.8, 1.8, 17, 0.9], *h(a) { while (true) { for (const x of [-4.8, -3.4, -2.0]) { yield walk(a, x, 1.95, 1.5); a.face(0); yield 0.3; yield once(a, 'Use_Item', 0.8); } yield once(a, 'PickUp', 0.8); a.look({ x: -2, z: 4, py: 0.4 }); yield 2.2; a.look(null); } } },
  dune: { skel: 'c', tint: 0xb8c8a8, sc: 1.12, l: 'bow', st: [0, -8.6, 0], up: [-1.7, -8.6, 0.4, 'Idle'], *h(a) { a.rest('2H_Ranged_Aiming'); while (true) yield 5; } },
  lorn: { skel: 'd', tint: 0xd8c8c0, r: 'tongs', st: [0.0, -4.7, -1.9], up: [-0.1, -4.4, -0.6, 'Idle'], *h(a) { a.rest('1H_Ranged_Aiming'); while (true) { a.look({ x: -2.4, z: -5.8, py: 0.2 }); yield 6; a.look({ x: 1.4, z: -2.8, py: 0.3 }); yield 1.4; } } },
  lu: { skel: 'b', tint: 0xd8e4f0, r: 'sheet', st: [-1.5, -1.5, -1.8], up: [-1.5, -1.3, -0.6, 'Idle'], by: [0.2, -0.2], cam: [-1.2, -1.9, 13.5, 1.0], *h(a) { a.rest('Unarmed_Idle'); while (true) { yield walk(a, -1.5, -1.5, 1.8); a.face(-1.9); yield 0.3; for (let i = 0; i < 4; i++) { near(a, 'water', 0.3); yield once(a, 'Interact', 1.2); } yield walk(a, -2.2, 0.8, 1.8); a.face(0); yield once(a, 'Use_Item', 0.9); } } },
  shan: { skel: 'a', tint: 0xe4e8f4, st: [3.0, -1.15, 0.25], up: [3.0, -1.15, 0.25, 'Sit_Chair_Idle'], sit: 1, y: 0.02, *h(a) { a.rest('Sit_Chair_Idle'); a.braid = 1; a.look({ x: 3.2, z: 2, py: 0.35 }); while (true) yield 5; } },
  nel: { skel: 'c', tint: 0xc8d0f0, st: [1.6, 4.3, 0.2], up: [1.6, 4.3, 0.2, 'Sit_Floor_Idle'], sit: 1, *h(a) { a.rest('Sit_Floor_Idle'); a.look({ x: 1.8, z: 9, py: -0.55 }); while (true) yield 5; } },
  ann: { skel: 'b', tint: 0xc0e4ff, st: [0, -1.5, 0], up: [1.7, -3.6, -1.4, 'Idle'], *h(a) { a.rest('Unarmed_Idle'); while (true) { yield 2; yield once(a, 'Spellcast_Raise', 0.6); yield 3; } } },
  ella: { skel: 'a2', sc: 0.72, l: 'cup', st: [0.7, -10.2, Math.PI], up: [0.9, -9.6, 0.2, 'Idle'], *h(a) { a.rest('Unarmed_Idle'); while (true) { for (let i = 0; i < 3; i++) { near(a, 'thud', 0.35); yield once(a, 'Interact', 2.2) * 0.8; } yield 2.4; } } },
  toma: { skel: 'd', tint: 0x4a3a38, sc: 1.4, noface: 1, st: [-1.6, 1.8, 0.35], up: [-1.6, 1.8, 0.35, 'Idle'], *h(a) { a.rest('Unarmed_Idle'); while (true) { a.face(2.6); yield 0.6; yield once(a, 'PickUp', 0.6); yield once(a, 'Throw', 0.6); a.face(0.35); yield 3; } } },
};
// 兩個人都醒了，就會待在一起
export const TOGETHER = { oa: { room: 'bakery', st: [1.1, -3.0, -0.4, 'Idle'] }, hack: { room: 'tavern', st: [3.9, -2.2, 0, 'Sit_Chair_Idle'] } };
