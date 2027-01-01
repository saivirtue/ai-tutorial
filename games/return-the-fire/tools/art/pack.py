# 全部的圖 → assets/atlas.bin（色號，RLE 壓縮）＋ assets/atlas.js（每張圖的位置、腳底、色票）
# 用法：python3 pack.py          （約一分鐘，四核）
import json, os, sys, numpy as np
from multiprocessing import Pool
from sdf import Z, render, Scene, ball, cap, box, cone, cyl
from palette import table, RAMP, TONES
import chars as C, props as P, ferry as Y, herd as A
J = []   # (名字, 函式, 參數, W, H, oy)
def j(n, f, W, H, oy, *a, **k): J.append((n, f, a, k, W, H, oy))
for d, f in (('d', 0), ('r', 90), ('u', 180)):
    j(f'hero_{d}_idle0', 'C.hero', 30, 32, 26, f); j(f'hero_{d}_idle1', 'C.hero', 30, 32, 26, f, bob=-.7); j(f'hero_{d}_blink', 'C.hero', 30, 32, 26, f, blink=True)
    for i in range(6): j(f'hero_{d}_walk{i}', 'C.hero', 30, 32, 26, f, i/6)
    for i in range(8): j(f'hero_{d}_run{i}', 'C.hero', 34, 34, 27, f, i/8, lean=13, run=1)
    for i, (a, l) in enumerate(((-105, -4), (-50, 4), (20, 9), (85, 5))): j(f'hero_{d}_swing{i}', 'C.hero', 44, 44, 31, f, arm=(a, 4), lean=l)
    for i in range(5): j(f'hero_{d}_roll{i}', 'C.hero', 32, 32, 26, f, roll=-(i+1)*60, squash=.9)
    j(f'hero_{d}_hurt', 'C.hero', 30, 32, 26, f, hurt=True, lean=-16)
j('hero_d_hold', 'C.hero', 30, 36, 30, 0, hold=1); j('hero_d_sit', 'C.hero', 30, 32, 26, 0, bob=-3.4, squash=.9, blink=True); j('hero_d_down', 'C.hero', 36, 32, 20, 0, roll=78, hurt=True)
J += [(n.replace('hero_', 'herow_'), f, q, {**k, 'keen': 1}, W, H, oy) for n, f, q, k, W, H, oy in J]   # 刀磨過以後
for k in ('granny', 'miller', 'kid'):
    for d, f in (('d', 0), ('r', 90)):
        j(f'{k}_{d}_idle0', 'C.person', 30, 38, 33, f, k); j(f'{k}_{d}_idle1', 'C.person', 30, 38, 33, f, k, blink=1)
        for i in range(4): j(f'{k}_{d}_walk{i}', 'C.person', 30, 38, 33, f, k, i/4); j(f'{k}_{d}_act{i}', 'C.person', 30, 38, 33, f, k, None, [.2, .6, 1, .6][i])
    j(f'{k}_d_sit', 'C.person', 30, 38, 33, 0, k, sit=1, blink=1)
for i in range(4): j(f'chick_r_walk{i}', 'C.chick', 18, 18, 14, i/4)
j('chick_r_idle0', 'C.chick', 18, 18, 14); j('chick_d_idle0', 'C.chick', 18, 18, 14, 0, 0); j('chick_d_sleep', 'C.chick', 18, 18, 14, 0, 0, 1)
for i, a in enumerate((-.45, -.15, .1, .4, 1)): j(f'soot_{i}', 'C.soot', 28, 28, 23, a, 0, 1, i == 0)
j('soot_sleep', 'C.soot', 28, 28, 23, .5, 0, 0)
for i in range(4): j(f'weasel_run{i}', 'C.weasel', 48, 26, 20, 0, 0, i/4)
j('weasel_low', 'C.weasel', 48, 26, 20, 1); j('weasel_leap', 'C.weasel', 50, 28, 22, 0, 1)
j('crow_perch', 'C.crow', 32, 28, 22); j('crow_dive', 'C.crow', 38, 36, 28, 0, 1)
for i in range(4): j(f'crow_fly{i}', 'C.crow', 38, 38, 30, i/4)
j('scare_sleep', 'C.scare', 46, 48, 42); j('scare_idle0', 'C.scare', 64, 52, 44, 1); j('scare_idle1', 'C.scare', 64, 56, 48, 1, 0, 6, 3); j('scare_wind', 'C.scare', 64, 60, 44, 1, -1.15, -6); j('scare_hit0', 'C.scare', 64, 60, 44, 1, .2, 4); j('scare_hit1', 'C.scare', 64, 60, 44, 1, 1.1, 8); j('scare_hurt', 'C.scare', 64, 52, 44, 1, .3, -12, 0, 1)
j('pump_sleep', 'C.pump', 30, 32, 26); j('pump_wake', 'C.pump', 30, 32, 26, None, 1); j('pump_low', 'C.pump', 32, 32, 26, None, 1, 0, 1)
for i in range(8): j(f'pump_roll{i}', 'C.pump', 32, 32, 26, i/8)
for i in range(2): j(f'pump_dizzy{i}', 'C.pump', 32, 32, 26, None, 0, 1, i*.5)
for g, t in ((1, ''), (0, 'b')):
    R = lambda n, **k: j(f'cock{t}_{n}', 'C.rooster', 96, 84, 72, glow=g, **k)
    R('idle0'); R('idle1', crouch=.12)
    for i in range(6): R(f'walk{i}', step=i/6)
    R('blink', blink=1); R('sit', sit=1, blink=1); R('sit1', sit=1, blink=1, peck=.12); R('cw', crow=-.25, crouch=.5); R('crow0', crow=.9, wing=.35); R('crow1', crow=1, wing=.55); R('pk2', peck=1, crouch=.3)
    if g: R('hurt', hurt=1, crow=.3, wing=.4); R('pk0', peck=-.5, crouch=.2); R('pk1', peck=.5); R('low', crouch=1, wing=.15); R('air0', wing=1, crouch=-.2); R('air1', wing=.5, crouch=-.2); R('fl0', wing=1); R('fl1', wing=.25, crouch=.3)
def p(n, W, H, oy, *a, f=None): j(n, 'P.'+(f or n), W, H, oy, *a)
p('house', 82, 96, 90); p('house_lit', 82, 96, 90, 1, f='house'); p('house2', 82, 96, 90, 0, 'roof2', f='house'); p('house2_lit', 82, 96, 90, 1, 'roof2', f='house')
p('coop', 104, 118, 112); p('coop_open', 104, 118, 112, 1, f='coop'); p('mill', 52, 112, 104)
for i in range(6): p(f'blades{i}', 92, 92, 86, i*15, f='blades')
for i in range(3): p(f'tree{i}', 50, 66, 58, i, f='tree')
p('poplar0', 24, 68, 62, 0, f='poplar'); p('poplar1', 24, 68, 62, 1, f='poplar'); p('dead', 42, 52, 46); p('bush0', 30, 22, 17, 0, f='bush'); p('bush1', 30, 22, 17, 1, f='bush')
for l in (0, 1):
    for r in (0, 1):
        for v in (0, 1): p(f'fence{l}{r}{v}', 18, 38, 34, l, r, v, f='fence')
p('gate', 44, 30, 25); p('gate_open', 44, 30, 25, 1, f='gate'); p('hay', 38, 36, 28); p('bale', 30, 26, 20, 0, f='hay'); p('well', 36, 50, 42); p('cart', 60, 36, 27); p('sign', 22, 22, 18)
p('rock0', 16, 12, 9, 0, f='rock'); p('rock1', 26, 18, 12, 1, f='rock'); p('crate', 20, 22, 16); p('barrel', 20, 22, 17); p('sacks', 28, 24, 18); p('altar', 34, 34, 24); p('camp', 28, 20, 13); p('stove', 32, 34, 26); p('table', 34, 26, 20)
p('hatch', 30, 24, 14); p('hatch_open', 30, 24, 14, 1, f='hatch'); p('nest', 38, 28, 16); p('stump', 18, 18, 12); p('laundry', 56, 34, 30); p('lamp', 24, 30, 26); p('lamp_lit', 24, 30, 26, 1, f='lamp'); p('radish', 14, 14, 11, 0, f='cloche'); p('carrot', 14, 14, 11, 1, f='cloche')

# ---------- 渡口 ----------
for g, t in ((1, ''), (0, 'b')):
    R = lambda n, **k: j(f'toad{t}_{n}', 'Y.toad', 96, 84, 70, glow=g, **k)
    R('idle0'); R('idle1', crouch=.14); R('blink', blink=1); R('low', crouch=1); R('air', air=1); R('sit', sit=1, blink=1); R('sit1', sit=1, blink=1, crouch=.2); R('puff', puff=.55); R('puff1', puff=1)
    if g: R('mouth', mouth=1, crouch=.2); R('hurt', hurt=1, mouth=.5); R('big0', puff=1.5, blink=1); R('big1', puff=1.9, blink=1)
for i in range(4): j(f'crab_walk{i}', 'Y.crab', 42, 32, 25, i/4)
j('crab_up', 'Y.crab', 42, 38, 31, 0, 1); j('crab_stuck', 'Y.crab', 42, 36, 25, 0, 0, 1); j('crab_hurt', 'Y.crab', 42, 32, 25, 0, 0, 0, 1)
j('frog_idle0', 'Y.frog', 24, 28, 21); j('frog_idle1', 'Y.frog', 24, 28, 21, .25); j('frog_puff', 'Y.frog', 26, 28, 21, 1); j('frog_spit', 'Y.frog', 24, 28, 21, 0, 0, 1); j('frog_air', 'Y.frog', 26, 30, 21, 0, 1); j('frog_hurt', 'Y.frog', 24, 28, 21, 0, 0, 0, 1)
for i in range(4): j(f'jelly_{i}', 'Y.jelly', 28, 34, 29, i/4)
for i in range(2): j(f'jelly_hot{i}', 'Y.jelly', 28, 34, 29, i/2, 1)
j('jelly_dim', 'Y.jelly', 28, 34, 29, .5, 0, 1)
for k in ('pole', 'ring', 'gate'):
    for d, f in (('d', 0), ('r', 90)):
        j(f'{k}_{d}_idle0', 'Y.folk', 32, 42, 36, f, k); j(f'{k}_{d}_idle1', 'Y.folk', 32, 42, 36, f, k, blink=1)
        for i in range(4): j(f'{k}_{d}_walk{i}', 'Y.folk', 32, 42, 36, f, k, i/4); j(f'{k}_{d}_act{i}', 'Y.folk', 32, 42, 36, f, k, None, [.2, .6, 1, .6][i])
    j(f'{k}_d_sit', 'Y.folk', 32, 42, 36, 0, k, sit=1, blink=1)
def y(n, W, H, oy, *a, f=None): j(n, 'Y.'+(f or n), W, H, oy, *a)
y('stilt', 78, 92, 82); y('stilt_lit', 78, 92, 82, 1, f='stilt'); y('stilt2', 78, 92, 82, 0, 'roof2', f='stilt'); y('stilt2_lit', 78, 92, 82, 1, 'roof2', f='stilt')
y('boat', 48, 30, 20); y('ferry', 92, 52, 26, 1, f='boat'); y('post', 14, 24, 20); y('bellpost', 26, 38, 33, 1, f='post'); y('reeds0', 30, 34, 30, 0, f='reeds'); y('reeds1', 30, 34, 30, 1, f='reeds'); y('willow', 54, 62, 54); y('rack', 44, 28, 22)
for i in range(3): y(f'sluice{i}', 36, 34, 28, i/2, f='sluice')
y('bridge_up', 44, 50, 36, f='bridge'); y('bench', 34, 34, 25); y('bell', 20, 18, 13); y('log', 26, 30, 20); y('signal', 40, 34, 28)
for i in range(2): j(f'cow_sleep{i}', 'A.cow', 74, 50, 36, None, 1, i)
j('cow_up', 'A.cow', 74, 60, 50, None, 0, 0, 1); j('cow_idle', 'A.cow', 74, 56, 46); j('cow_blink', 'A.cow', 74, 56, 46, blink=1); j('cow_eat', 'A.cow', 74, 56, 46, eat=1)
for i in range(4): j(f'cow_walk{i}', 'A.cow', 74, 56, 46, i/4)
import river as Vv
for d, f in (('d', 0), ('r', 90)):
    j(f'peg_{d}_idle0', 'V.peg', 32, 42, 36, f); j(f'peg_{d}_idle1', 'V.peg', 32, 42, 36, f, blink=1)
    for i in range(4): j(f'peg_{d}_walk{i}', 'V.peg', 32, 42, 36, f, i/4); j(f'peg_{d}_act{i}', 'V.peg', 32, 42, 36, f, None, [.2, .6, 1, .6][i])
j('peg_d_sit', 'V.peg', 32, 42, 36, 0, sit=1, blink=1); j('jam0', 'V.jam', 70, 74, 56, 0); j('jam1', 'V.jam', 70, 74, 56, 1); j('raft', 'V.raft', 104, 96, 56); j('stake0', 'V.stake', 30, 46, 38, 0); j('stake1', 'V.stake', 40, 24, 16, 1)
# ---------- 郵站 ----------
import post as Qq
for g, t in ((1, ''), (0, 'b')):
    R = lambda n, **k: j(f'moth{t}_{n}', 'Q.moth', 108, 88, 66, glow=g, **k)
    for i, w in enumerate((.9, .35, -.5, .2)): R(f'fly{i}', wing=w)
    R('blink', wing=.35, blink=1); R('sit', sit=1, blink=1); R('sit1', sit=1)
    if g: R('dive', wing=.5, dive=1); R('low', wing=-.5, low=1); R('hurt', wing=-.3, hurt=1, low=.6); R('puff0', wing=1, puff=1); R('puff1', wing=-.4, puff=1)
for i in range(4): j(f'lant_{i}', 'Q.lant', 32, 40, 34, i/4)
j('lant_aim', 'Q.lant', 32, 40, 34, .2, 1); j('lant_hurt', 'Q.lant', 32, 40, 34, 0, 0, 1, 1)
for i in range(4): j(f'stamp_{i}', 'Q.stamp', 36, 44, 36, i/4)
j('stamp_low', 'Q.stamp', 36, 44, 36, 0, 0, 0, 0, 1); j('stamp_up', 'Q.stamp', 36, 46, 38, 0, 1); j('stamp_stuck', 'Q.stamp', 36, 44, 36, 0, 0, 1); j('stamp_hurt', 'Q.stamp', 36, 44, 36, 0, 0, 0, 1)
j('crane_flat', 'Q.crane', 24, 16, 11, 0, 1); j('crane_fold', 'Q.crane', 42, 38, 28, 0, 0, 1); j('crane_dive', 'Q.crane', 42, 38, 28, .5, 0, 0, 1); j('crane_rest', 'Q.crane', 42, 38, 28, 0, 0, 0, 0, 1)
for i, w in enumerate((1, .3, -.6, .1)): j(f'crane_fly{i}', 'Q.crane', 42, 38, 28, w)
for i in range(3): j(f'wee{i}', 'Q.wee', 30, 26, 20, (1, .2, -.8)[i])
for k in ('chop', 'song', 'yun'):
    for d, f in (('d', 0), ('r', 90)):
        j(f'{k}_{d}_idle0', 'Q.staff', 32, 42, 36, f, k); j(f'{k}_{d}_idle1', 'Q.staff', 32, 42, 36, f, k, blink=1)
        for i in range(4): j(f'{k}_{d}_walk{i}', 'Q.staff', 32, 42, 36, f, k, i/4); j(f'{k}_{d}_act{i}', 'Q.staff', 32, 42, 36, f, k, None, [.2, .6, 1, .6][i])
    j(f'{k}_d_sit', 'Q.staff', 32, 42, 36, 0, k, sit=1, blink=1)
def z3(n, W, H, oy, *a, f=None): j(n, 'Q.'+(f or n), W, H, oy, *a)
z3('office', 92, 106, 98); z3('office_lit', 92, 106, 98, 1, f='office'); z3('hut', 64, 78, 70); z3('hut_lit', 64, 78, 70, 1, f='hut')
z3('sig1', 28, 46, 40, 1, f='sig'); z3('sigh', 28, 46, 40, .5, f='sig'); z3('sig0', 28, 46, 40, 0, f='sig')
z3('mailbox', 18, 26, 20); z3('parcels0', 32, 30, 22, 0, f='parcels'); z3('parcels1', 36, 32, 24, 1, f='parcels'); z3('heap', 40, 24, 16); z3('pine0', 34, 60, 52, 0, f='pine'); z3('pine1', 32, 56, 48, 1, f='pine'); z3('clock', 26, 50, 44); z3('lift', 62, 52, 32); z3('winch', 32, 28, 21)
KEEP = os.environ.get('PACK_CACHE')   # 算過的圖先留著，只重算改過的
def one(q):
    import hashlib, pickle
    n, f, a, k, W, H, oy = q; m, g = f.split('.'); here = os.path.dirname(os.path.abspath(__file__)); fs = ['sdf.py', {'C': 'chars.py', 'P': 'props.py', 'Y': 'ferry.py', 'A': 'herd.py', 'V': 'river.py', 'Q': 'post.py'}[m]]
    c = KEEP and os.path.join(KEEP, hashlib.md5((repr((f, a, k, W, H, oy))+''.join(open(os.path.join(here, x)).read() for x in fs)).encode()).hexdigest())
    if c and os.path.exists(c): return n, pickle.load(open(c, 'rb')), W/2*Z, oy*Z
    r = render(getattr({'C': C, 'P': P, 'Y': Y, 'A': A, 'V': Vv, 'Q': Qq}[m], g)(*a, **k), W, H, oy=oy)
    if c: pickle.dump(r, open(c, 'wb'))
    return n, r, W/2*Z, oy*Z
I = lambda r, t: RAMP[r]*TONES+t+1
def flame(w, h, seed, n=6):   # 火：往上竄的噪聲，切成四階
    out = []
    for f in range(n):
        A = np.zeros((h, w), np.uint8)
        for y in range(h):
            v = (h-1-y)/h; sway = np.sin(f/n*2*np.pi+v*5+seed)*v*w*.13; r = w*.46*(np.sin(min(1, v*1.9+.3)*np.pi/2)*(1-v)**.72*1.28)
            r += np.sin(f/n*4*np.pi+v*11+seed*2)*w*.06*v*2
            for x in range(w):
                d = abs(x+.5-w/2-sway)/max(r, .01)
                if d < 1 and r > .5: q = (1-d)*.75+(1-v)*.45; A[y, x] = I('fire', 4 if q > .92 and v < .5 else 3 if q > .66 else 2 if q > .36 else 1)
        out.append(A)
    return out
def arc(ang, k):   # 揮過去的弧線
    A = np.zeros((78, 78), np.uint8); c = 39
    for y in range(78):
        for x in range(78):
            dx, dy = (x+.5-c)/Z, (y+.5-c)/.82/Z; r = np.hypot(dx, dy); q = (np.degrees(np.arctan2(dy, dx))-ang+180) % 360-180
            a0, a1 = [(-70, 20), (-40, 65), (15, 80)][k]
            if a0 < q < a1: u = (q-a0)/(a1-a0); th = [5.5, 6.5, 3][k]*u**.7; 
            else: continue
            if 21.5-th < r < 21.5: A[y, x] = I('fire', 4 if r > 21.5-th*.4 else 3 if k < 2 else 2)
    return A
def art(rows, key): 
    return np.array([[0 if c == '.' else I(*key[c]) for c in r] for r in rows], np.uint8)
def up(a): i = (np.arange(int(a.shape[0]*Z+.5))/Z).astype(int); j = (np.arange(int(a.shape[1]*Z+.5))/Z).astype(int); return a[np.ix_(i, j)]
def extra():
    E = []
    for n, w, h, s in (('fs', 10, 15, .3), ('fm', 18, 26, 1.1), ('fb', 30, 44, 2.2)):
        for i, a in enumerate(flame(w, h, s)): E.append((f'{n}{i}', a, w/2, h-1))
    for d, a in (('r', 0), ('d', 90), ('u', -90)):
        for k in range(3): E.append((f'arc_{d}{k}', arc(a, k), 39, 39))
    K = {'#': ('ink', 0), 'r': ('comb', 2), 'R': ('comb', 3), 'w': ('comb', 4), 'd': ('ink', 1), 'e': ('ink', 2), 'b': ('wheat', 2), 'B': ('wheat', 3), 'o': ('dirt', 2), 'i': ('iron', 2), 'I': ('iron', 3), 'l': ('iron', 4), 'g': ('leaf', 3), 'G': ('leaf', 2), 'y': ('beak', 3), 'p': ('pink', 3), 'P': ('pink', 2), 'u': ('blue', 3), 'W': ('white', 3)}
    L = ['..ii..', '.i..i.', '.####.', 'i....i', 'i....i', 'i....i', 'i....i', '.####.']; L = ['..iiii..', '.i....i.', '.######.', 'illllllI', 'il....iI', 'il....iI', 'il....iI', 'iiiiiiiI', '.######.']; E.append(('lantern', art(L, K), 4, 8))
    for i, (lo, hi) in enumerate(((2, 3), (3, 4), (1, 2))):   # 麥子：平常、風吹亮、暗處；每種三格搖擺
        for s in (-1, 0, 1):
            A = np.zeros((28, 20), np.uint8); rg = np.random.default_rng(7)
            for b in range(5):
                x0 = 2.6+b*3.5+rg.uniform(-.7, .7); hh = int(rg.integers(20, 27)); lean = rg.uniform(-.6, .6)
                for q in range(hh):
                    x = int(round(x0+(s*2.9+lean)*(q/hh)**2)); y = 27-q
                    if not 0 <= x < 20: continue
                    ear = q > hh-9
                    if not ear: A[y, x] = I('wheat', 0 if q < 6 else 1); continue
                    for dx in ((0, 1) if 0 < hh-q < 9 and hh-q != 1 else (0,)):
                        if x+dx < 20: A[y, x+dx] = I('wheat', hi if dx == 0 and (q+b) % 3 else lo)
                    if x+2 < 20 and not A[y, x+2]: A[y, x+2] = I('wheat', 0)
            E.append((f'wheat{i}{s+1}', A, 10, 26))
    E.append(('stub', up(art(['.b...b..', '.o.b.o.b', '.o.o.o.o'], K)), 6, 3))
    for i, c in enumerate('puyW'): E.append((f'flower{i}', up(art([f'.{c}.', f'{c}y{c}' if c != 'y' else 'yWy', f'.{c}.', '.G.', 'gG.'], K)), 2.2, 6))
    E.append(('tuft', up(art(['g...g.', '.g.g.g', '.GgGg.'], K)), 4.5, 3)); E.append(('reed', up(art(['.o..', '.o.g', '.og.', 'g.g.', 'g.G.', '.gG.', '.gG.'], K)), 3, 9))
    E.append(('bread', art(['..####..', '.#BBBB#.', '#BbBbBB#', '#bBbBbb#', '#oooooo#', '.######.'], K), 4, 5))
    E.append(('zz', up(art(['WWW..', '..W..', '.W...', 'WWW.W'], K)), 3, 4.5)); E.append(('bang', up(art(['#y#', '#y#', '#y#', '###', '#y#'], K)), 2.25, 6)); E.append(('feather', up(art(['.W.', 'WWb', 'Wb.', 'b..'], K)), 2.25, 3)); E.append(('leafp', up(art(['.g', 'gG'], K)), 1.5, 1.5)); E.append(('egg', up(art(['.##..', '#WW#.', '#WWW#', '#WWW#', '.###.'], K)), 3, 6))
    for i in range(4):   # 水面的亮線：橫的、直的
        L = [4, 8, 11, 6][i]; w = np.zeros((2, 12), np.uint8); w[0, 6-L//2:6+(L+1)//2] = I('water', 3); w[1, 7-L//2:5+(L+1)//2] = I('water', 2); E.append((f'wavh{i}', w, 6, 1)); E.append((f'wavv{i}', w.T.copy(), 1, 6))
    for n, r in (('bub', 7.2), ('bubs', 4)):   # 泡泡
        q = int(r*2+3); A = np.zeros((q, q), np.uint8); c = q/2
        for y in range(q):
            for x in range(q):
                d = np.hypot(x+.5-c, y+.5-c); hi = np.hypot(x+.5-c+r*.38, y+.5-c+r*.38) < r*.26
                if d < r+.6: A[y, x] = I('white', 4) if hi else I('blue', 1) if d > r-.5 else I('blue', 4) if d > r-1.8 else I('blue', 3) if (x+y) % 2 == 0 or d > r*.7 else I('water', 3)
        E.append((n, A, c, c))
    for i, (r, fl) in enumerate(((7, 0), (5, 1), (4, 0))):   # 荷葉
        A = np.zeros((int(r*1.5)+2, r*2+2), np.uint8); cy, cx = A.shape[0]/2, r+1
        for y in range(A.shape[0]):
            for x in range(A.shape[1]):
                dx, dy = x+.5-cx, (y+.5-cy)/.68; d = np.hypot(dx, dy); an = np.degrees(np.arctan2(dy, dx))
                if d < r+.4 and not (-62 < an < -28): A[y, x] = I('leaf', 1 if d > r-1 else 3 if int((an+360)//45) % 2 else 2)
        if fl: A[2:5, 4:8] = I('pink', 3); A[3, 5:7] = I('white', 3)
        E.append((f'lily{i}', A, cx, cy))
    for i, ln in enumerate((-1, 0, 1)):   # 頭目護住自己的一排大羽毛、一排水殼
        A = np.zeros((40, 26), np.uint8)
        for y in range(40):
            v = 1-(y+.5)/40; c = 13+ln*v*v*7; r = 6.4*np.sin(np.pi*min(1, v*.86+.14))**.6*(1-.25*v)
            for x in range(26):
                d = x+.5-c
                if abs(d) < r+.9: A[y, x] = I('rust', 0) if abs(d) > r-.3 else I('fire', 4) if abs(d) < .8 else I('fire', 3 if d < 0 and (y+int(abs(d))) % 5 else 2 if (y+int(abs(d))) % 5 else 1)
        E.append((f'plume{i}', A, 13, 39))
        A = np.zeros((36, 24), np.uint8)
        for y in range(36):
            v = 1-(y+.5)/36; c = 12+ln*v*v*5; r = 8.6*np.sqrt(max(0, 1-max(0, (v-.35)/.65)**2))
            for x in range(24):
                d = x+.5-c
                if r > .8 and abs(d) < r+.5: A[y, x] = I('water', 0) if abs(d) > r-.5 else I('water', 4) if -r*.55 < d < -r*.3 and v > .3 or abs(d) > r-1.7 else I('blue', 3) if (x+y) % 2 else I('water', 3)
        E.append((f'shell{i}', A, 12, 35))
    for k in range(4):   # 高一點的草叢和花：會擋到腳，風吹會搖
        for sw in (-1, 0, 1):
            A = np.zeros((26, 26), np.uint8); rg = np.random.default_rng(40+k); rp = ('grass', 'leaf2', 'leaf', 'grass')[k]
            for b in range(15):
                x0 = 13+rg.normal(0, 3.6); h = rg.uniform(9, 18)*(1-abs(x0-13)/16); ln = (x0-13)*.34+rg.uniform(-1, 1)+sw*1.9; top = int(rg.integers(3, 5))
                for q in range(int(h)):
                    u = q/h; x = int(x0+ln*u*u*1.5); y = 25-q
                    if 0 <= x < 26: A[y, x] = I(rp, 0 if u < .2 else 1 if u < .45 else top-1 if u < .8 else top)
                if k >= 2 and b % 3 == 0:
                    x = int(x0+ln*1.5); y = 25-int(h); c = ('blue', 'pink')[k-2]
                    for j in range(6 if k == 2 else 2):
                        for i in ((0, 1) if k == 3 or j % 2 else (-1, 0, 1)):
                            if 0 <= x+i < 26 and 0 <= y+j < 26: A[y+j, x+i] = I(c, 3 if i <= 0 else 2) if j else I(c, 4)
            E.append((f'gr{k}{sw+1}', A, 13, 24))
    for n, R in (('hole0', 24), ('hole1', 12)):   # 打出來的坑：中間黑，邊上翻起來的土
        H, w = int(R*1.7)+6, R*2+10; A = np.zeros((H, w), np.uint8); rg = np.random.default_rng(R); ph = rg.uniform(0, 6.3, 4)
        for y in range(H):
            for x in range(w):
                dx, dy = x+.5-w/2, (y+.5-H/2)/.72; an = np.arctan2(dy, dx); d = np.hypot(dx, dy)/(R*(1+.10*np.sin(an*3+ph[0])+.08*np.sin(an*7+ph[1])+.06*np.sin(an*13+ph[2])))
                if d < .62: A[y, x] = I('soot', 0 if d < .45 or dy < 0 else 1)
                elif d < .74: A[y, x] = I('dirt', 0)
                elif d < .9 and rg.random() < .93: A[y, x] = I('dirt', 3 if dy > 0 else 4) if rg.random() < .75 else I('dirt', 2)
                elif d < 1.12 and rg.random() < .32: A[y, x] = I('dirt', int(rg.integers(1, 4)))
        E.append((n, A, w/2, H/2))
    for i, r in enumerate((4, 7, 9, 8, 6)):   # 一團灰塵，從小到大再散掉
        q = r*2+3; A = np.zeros((q, q), np.uint8); rg = np.random.default_rng(i)
        for y in range(q):
            for x in range(q):
                dx, dy = x+.5-q/2, y+.5-q/2; d = np.hypot(dx, dy)/r+.14*np.sin(np.arctan2(dy, dx)*4+i)
                if d < 1 and not (i > 2 and (x+y) % 2) and not (i > 3 and (x//2+y//2) % 2): A[y, x] = I('dirt', 4 if dx+dy < -r*.35 else 3 if dx+dy < r*.5 else 2)
        E.append((f'dust{i}', A, q/2, q/2))
    sh = np.zeros((18, 40), np.uint8)
    for y in range(18):
        for x in range(40): sh[y, x] = 1 if ((x+.5-20)/20)**2+((y+.5-9)/9)**2 < 1 else 0
    E.append(('shadow', sh, 20, 9)); E.append(('pal', np.arange(256, dtype=np.uint8).reshape(1, 256), 0, 0))
    return E
def leafy(A, name):   # 樹冠：一小撮一小撮的葉子疊上去，亮暗照原本的立體，邊緣也變成葉子的形狀
    rg = np.random.default_rng(sum(map(ord, name))); G = [RAMP[q] for q in ('leaf', 'leaf2', 'autumn')]; h, w = A.shape; O = A.copy(); r = (A.astype(int)-1)//TONES; t = (A.astype(int)-1) % TONES; can = (A > 0) & np.isin(r, G)
    for y, x in zip(*np.where(can & (t == 0))): # 平滑的輪廓線先收掉
        if (y == 0 or y == h-1 or x == 0 or x == w-1 or not A[max(0, y-1):y+2, max(0, x-1):x+2].all()): O[y, x] = r[y, x]*TONES+2
    L = [['.11.', '1221', '.00.'], ['.1.', '122', '200'], ['11..', '.221', '..00'], ['..11', '122.', '00..'], ['.1.', '121', '0.0']]
    for y in range(0, h+2, 2):
        for x0 in range(0, w, 3):
            x = x0+int(rg.integers(0, 3)); yy = min(h-1, y); xx = min(w-1, x)
            if not can[yy, xx]: continue
            b = r[yy, xx]; q = int(np.median(t[max(0, yy-2):yy+3, max(0, xx-2):xx+3][can[max(0, yy-2):yy+3, max(0, xx-2):xx+3]])); q = max(1, q)+(rg.random() < .16)-(rg.random() < .2); S = L[int(rg.integers(0, len(L)))]
            for j, row in enumerate(S):
                for i, c in enumerate(row):
                    Y, X = yy+j-1, xx+i-1
                    if c == '.' or not (0 <= Y < h and 0 <= X < w) or (A[Y, X] and not can[Y, X] and c == '0'): continue
                    O[Y, X] = b*TONES+1+int(np.clip(q+(1 if c == '1' else 0 if c == '2' else -1), 0, 4))
    e = O.copy()
    for y in range(h):
        for x in range(w):
            if O[y, x] == 0 and (y > 0 and O[y-1, x] and (O[y-1, x]-1)//TONES in G): e[y, x] = ((O[y-1, x]-1)//TONES)*TONES+1
    return e
if __name__ == '__main__':
    with Pool(4) as q: S = q.map(one, J, chunksize=2)
    S = [(n, leafy(a, n), ax, ay) if n.startswith(('tree', 'poplar', 'bush', 'willow', 'pine')) else (n, a, ax, ay) for n, a, ax, ay in S]; S += extra(); W = 1536; x = y = h = 0; F = {}; pl = []
    def trim(n, a, ax, ay):
        if n == 'pal': return a, ax, ay
        ys, xs = np.where(a); y0, y1, x0, x1 = ys.min(), ys.max()+1, xs.min(), xs.max()+1; return a[y0:y1, x0:x1], ax-x0, ay-y0
    S = [(n, *trim(n, a, ax, ay)) for n, a, ax, ay in S]
    for n, a, ax, ay in sorted(S, key=lambda s: -s[1].shape[0]):
        H, w = a.shape
        if x+w > W: x = 0; y += h+1; h = 0
        pl.append((a, x, y)); F[n] = [x, y, w, H, round(float(ax), 1), round(float(ay), 1)]; x += w+1; h = max(h, H)
    Ht = y+h; A = np.zeros((Ht, W), np.uint8)
    for a, x, y in pl: A[y:y+a.shape[0], x:x+a.shape[1]] = a
    b = A.ravel(); cut = np.flatnonzero(np.diff(b))+1; st = np.r_[0, cut]; ln = np.diff(np.r_[st, len(b)]); o = bytearray()
    for v, n in zip(b[st], ln):
        while n > 0: k = min(n, 255); o += bytes((k, v)); n -= k
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/'); open(d+'atlas.bin', 'wb').write(o)
    T = table(); pal = [''.join('%02x%02x%02x' % tuple(c) for c in T[r]) for r in range(3)]
    open(d+'atlas.js', 'w').write('// tools/art/pack.py 產生的，不要手改\nexport const W = %d, H = %d, TONES = %d, D = %g;\nexport const RAMP = %s;\nexport const PAL = %s;\nexport const F = {\n%s\n};\n' % (W, Ht, TONES, Z, json.dumps(RAMP), json.dumps(pal), ',\n'.join(f'  {json.dumps(n)}: {json.dumps(F[n])}' for n in sorted(F))))
    print(len(F), '張', W, Ht, len(o)//1024, 'KB')
    from PIL import Image; Image.fromarray(T[2][A]).resize((W*1, Ht*1), 0).save('/tmp/art/atlas.png')
