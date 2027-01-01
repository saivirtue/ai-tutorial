# 全部的圖 → assets/atlas.bin（色號，RLE 壓縮）＋ assets/atlas.js（每張圖的位置、腳底、色票）
# 用法：python3 pack.py          （約一分鐘，四核）
import json, os, sys, numpy as np
from multiprocessing import Pool
from sdf import render, Scene, ball, cap, box, cone, cyl
from palette import table, RAMP, TONES
import chars as C, props as P
J = []   # (名字, 函式, 參數, W, H, oy)
def j(n, f, W, H, oy, *a, **k): J.append((n, f, a, k, W, H, oy))
for d, f in (('d', 0), ('r', 90), ('u', 180)):
    j(f'hero_{d}_idle0', 'C.hero', 30, 32, 26, f); j(f'hero_{d}_idle1', 'C.hero', 30, 32, 26, f, bob=-.7); j(f'hero_{d}_blink', 'C.hero', 30, 32, 26, f, blink=True)
    for i in range(6): j(f'hero_{d}_walk{i}', 'C.hero', 30, 32, 26, f, i/6)
    for i, (a, l) in enumerate(((-105, -4), (-50, 4), (20, 9), (85, 5))): j(f'hero_{d}_swing{i}', 'C.hero', 44, 44, 31, f, arm=(a, 4), lean=l)
    for i in range(5): j(f'hero_{d}_roll{i}', 'C.hero', 32, 32, 26, f, roll=-(i+1)*60, squash=.9)
    j(f'hero_{d}_hurt', 'C.hero', 30, 32, 26, f, hurt=True, lean=-16)
j('hero_d_hold', 'C.hero', 30, 36, 30, 0, hold=1); j('hero_d_sit', 'C.hero', 30, 32, 26, 0, bob=-3.4, squash=.9, blink=True); j('hero_d_down', 'C.hero', 36, 32, 20, 0, roll=78, hurt=True)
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

def one(q):
    n, f, a, k, W, H, oy = q; m, g = f.split('.'); return n, render(getattr({'C': C, 'P': P}[m], g)(*a, **k), W, H, oy=oy), W/2, oy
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
    A = np.zeros((52, 52), np.uint8); c = 26
    for y in range(52):
        for x in range(52):
            dx, dy = x+.5-c, (y+.5-c)/.82; r = np.hypot(dx, dy); q = (np.degrees(np.arctan2(dy, dx))-ang+180) % 360-180
            a0, a1 = [(-70, 20), (-40, 65), (15, 80)][k]
            if a0 < q < a1: u = (q-a0)/(a1-a0); th = [5.5, 6.5, 3][k]*u**.7; 
            else: continue
            if 21.5-th < r < 21.5: A[y, x] = I('fire', 4 if r > 21.5-th*.4 else 3 if k < 2 else 2)
    return A
def art(rows, key): 
    return np.array([[0 if c == '.' else I(*key[c]) for c in r] for r in rows], np.uint8)
def extra():
    E = []
    for n, w, h, s in (('fs', 7, 10, .3), ('fm', 12, 17, 1.1), ('fb', 20, 29, 2.2)):
        for i, a in enumerate(flame(w, h, s)): E.append((f'{n}{i}', a, w/2, h-1))
    for d, a in (('r', 0), ('d', 90), ('u', -90)):
        for k in range(3): E.append((f'arc_{d}{k}', arc(a, k), 26, 26))
    K = {'#': ('ink', 0), 'r': ('comb', 2), 'R': ('comb', 3), 'w': ('comb', 4), 'd': ('ink', 1), 'e': ('ink', 2), 'b': ('wheat', 2), 'B': ('wheat', 3), 'o': ('dirt', 2), 'i': ('iron', 2), 'I': ('iron', 3), 'l': ('iron', 4), 'g': ('leaf', 3), 'G': ('leaf', 2), 'y': ('beak', 3), 'p': ('pink', 3), 'P': ('pink', 2), 'u': ('blue', 3), 'W': ('white', 3)}
    L = ['..ii..', '.i..i.', '.####.', 'i....i', 'i....i', 'i....i', 'i....i', '.####.']; E.append(('lantern', art(L, K), 3, 7))
    for i, (v, m, t) in enumerate((('wheat', 2, 3), ('wheat', 3, 4), ('wheat', 1, 2))):   # 麥子，三種、三格搖擺
        for s in (-1, 0, 1):
            A = np.zeros((20, 12), np.uint8); rg = np.random.default_rng(i+5)
            for b in range(5):
                x0 = 1.5+b*2.2+rg.uniform(-.4, .4); hh = int(rg.integers(13, 18))
                for q in range(hh):
                    x = int(round(x0+s*(q/hh)**2*1.9)); y = 19-q
                    if not 0 <= x < 12: continue
                    ear = q > hh-7; A[y, x] = I('wheat', (t if (q+b) % 2 else m) if ear else (1 if q < 4 else 2 if b % 2 else 1))
                    if ear and q < hh-1 and x+1 < 12 and (q+b) % 2: A[y, x+1] = I('wheat', m)
            E.append((f'wheat{i}{s+1}', A, 6, 18))
    E.append(('stub', art(['.b...b..', '.o.b.o.b', '.o.o.o.o'], K), 4, 2))
    for i, c in enumerate('puyW'): E.append((f'flower{i}', art([f'.{c}.', f'{c}y{c}' if c != 'y' else 'yWy', f'.{c}.', '.G.', 'gG.'], K), 1.5, 4))
    E.append(('tuft', art(['g...g.', '.g.g.g', '.GgGg.'], K), 3, 2)); E.append(('reed', art(['.o..', '.o.g', '.og.', 'g.g.', 'g.G.', '.gG.', '.gG.'], K), 2, 6))
    E.append(('bread', art(['..####..', '.#BBBB#.', '#BbBbBB#', '#bBbBbb#', '#oooooo#', '.######.'], K), 4, 5))
    E.append(('zz', art(['WWW..', '..W..', '.W...', 'WWW.W'], K), 2, 3)); E.append(('bang', art(['#y#', '#y#', '#y#', '###', '#y#'], K), 1.5, 4)); E.append(('feather', art(['.W.', 'WWb', 'Wb.', 'b..'], K), 1.5, 2)); E.append(('leafp', art(['.g', 'gG'], K), 1, 1)); E.append(('egg', art(['.##..', '#WW#.', '#WWW#', '#WWW#', '.###.'], K), 2, 4))
    sh = np.zeros((9, 20), np.uint8)
    for y in range(9):
        for x in range(20): sh[y, x] = 1 if ((x+.5-10)/10)**2+((y+.5-4.5)/4.5)**2 < 1 else 0
    E.append(('shadow', sh, 10, 4.5)); E.append(('pal', np.arange(256, dtype=np.uint8).reshape(1, 256), 0, 0))
    return E
if __name__ == '__main__':
    with Pool(4) as q: S = q.map(one, J, chunksize=2)
    S += extra(); W = 1024; x = y = h = 0; F = {}; pl = []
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
    open(d+'atlas.js', 'w').write('// tools/art/pack.py 產生的，不要手改\nexport const W = %d, H = %d, TONES = %d;\nexport const RAMP = %s;\nexport const PAL = %s;\nexport const F = {\n%s\n};\n' % (W, Ht, TONES, json.dumps(RAMP), json.dumps(pal), ',\n'.join(f'  {json.dumps(n)}: {json.dumps(F[n])}' for n in sorted(F))))
    print(len(F), '張', W, Ht, len(o)//1024, 'KB')
    from PIL import Image; Image.fromarray(T[2][A]).resize((W*1, Ht*1), 0).save('/tmp/art/atlas.png')
