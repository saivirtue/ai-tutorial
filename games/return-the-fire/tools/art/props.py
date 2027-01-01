# 房子、樹、道具。大小是像素；深度（南北向）在畫面上只有六成。
import numpy as np
from sdf import *
def frac(a): return a-np.floor(a)
def pat(ramp, f):   # 材質＋明暗花紋
    def m(p, n): return np.full(len(p), RAMP[ramp]), f(p, n)
    return m
def shingle(ramp, w=6, h=4.2):   # 瓦片：每排錯開
    def f(p, n):
        row = np.floor((p[:, 2]+100)/h); u = frac(p[:, 0]/w+row*.5); v = frac((p[:, 2]+100)/h)
        return -.2*(v < .24)-.1*(u < .17)+.07*(hsh(np.floor(p[:, 0]/w+row*.5), row)-.5)
    return pat(ramp, f)
def planks(ramp, w=5, axis=0):
    def f(p, n):
        u = p[:, axis]/w; return -.24*(frac(u) < .2)+.1*(hsh(np.floor(u), 3)-.5)+.05*(hsh(np.floor(p[:, 2]/3), np.floor(u)) > .8)
    return pat(ramp, f)
def bricks(ramp, w=7, h=4, amt=.16):
    def f(p, n):
        row = np.floor((p[:, 2]+100)/h); q = np.where(np.abs(n[:, 0]) > .7, p[:, 1], p[:, 0]); u = frac(q/w+row*.5); v = frac((p[:, 2]+100)/h)
        return -amt*((v < .25)|(u < .15))+.12*(hsh(np.floor(q/w+row*.5), row)-.5)
    return pat(ramp, f)
def plaster(p, n):   # 白牆，下面一圈石頭、偶爾露出磚
    lo = p[:, 2] < -7; r = np.where(lo, RAMP['stone'], RAMP['plaster']); _, b = bricks('stone', 6, 3.6)(p, n)
    return r, np.where(lo, b, -.1*(hsh(np.floor(p[:, 0]/2.2), np.floor(p[:, 2]/1.5)) > .94))
def fuzzy(ramp, amt=.3, f=2.6): return pat(ramp, lambda p, n: amt*(hsh(np.floor(p[:, 0]/f)+7*np.floor(p[:, 1]/f), np.floor(p[:, 2]/f))-.5))

def window(s, at, lit=0, w=8, h=9):
    s.push(at); s.add(box((w+2.6, 2, h+2.6), .4), 'dwood'); s.add(box((w, 2.6, h), .2), 'glow' if lit else 'blue', lift=.1 if lit else -.25)
    s.add(box((1, 3.4, h)), 'dwood'); s.add(box((w, 3.4, 1)), 'dwood'); s.add(box((w+4, 4, 1.8), .4), 'wood', (0, -.6, -h/2-1.4)); s.pop()
def door(s, at, w=12, h=19, ramp='wood'):
    s.push(at); s.add(box((w+3, 2, h+2), .6), 'dwood', (0, 0, h/2)); s.add(box((w, 3, h), .4), planks(ramp, 4), (0, 0, h/2)); s.add(ball(1), 'beak', (w*.3, -2, h*.45)); s.add(box((w+6, 6, 2), .6), 'stone', (0, -3, .6)); s.pop()

def house(lit=0, col='roof'):
    s = Scene(); W, D, H = 62, 34, 30
    s.push((0, D/2, 0)); s.add(box((W, D, H), .6), plaster, (0, 0, H/2)); s.add(roof(W+10, D+13, 25), shingle(col), (0, 0, H-3))
    s.add(box((W+10, D+15, 2.4), .4), 'dwood', (0, 0, H-3.6)); s.add(box((9, 9, 24), .5), bricks('stone', 5, 3.5), (19, 8, H+17)); s.add(box((11, 11, 2.6), .4), 'stone', (19, 8, H+29))
    for x in (-W/2+1, W/2-1): s.add(box((3, 3, H), .4), 'dwood', (x, -D/2+.6, H/2))
    door(s, (-10, -D/2, 0)); window(s, (15, -D/2, 14), lit); window(s, (-25, -D/2, 14), lit, 6)
    s.add(box((10, 4, 4), .8), 'wood', (15, -D/2-2.6, 6)); 
    for i in range(4): s.add(ball(1.9), ('pink', 'scarf', 'pink', 'wheat')[i], (11.4+i*2.4, -D/2-3, 9.4)); s.add(ball(1.5), 'leaf', (12+i*2, -D/2-4, 7.8))
    s.pop(); return s
def coop(open_=0):
    """大雞舍：穀倉形"""
    s = Scene(); W, D, H = 84, 42, 35; s.push((0, D/2, 0)); s.add(box((W, D, H), .5), planks('comb' if 0 else 'scarf', 6), (0, 0, H/2), lift=-.08)
    s.add(roof(W+12, D+14, 32), shingle('dwood', 8, 5), (0, 0, H-3), lift=.06); s.add(box((W+12, D+16, 2.6), .4), 'plaster', (0, 0, H-4))
    for x in (-W/2+1, W/2-1): s.add(box((4, 3, H), .4), 'plaster', (x, -D/2+.4, H/2))
    y = -D/2; s.add(box((34, 3, 30), .5), 'plaster', (0, y+.6, 14))
    if open_: s.add(box((28, 4, 24)), 'soot', (0, y, 12), lift=-.3)
    else:
        s.add(box((28, 4, 24), .3), planks('scarf', 5), (0, y, 12), lift=-.1); s.add(box((1.4, 5, 24)), 'plaster', (0, y, 12))
        for sx in (-7, 7):
            for a in (-1, 1): s.add(box((1.8, 5, 26)), 'plaster', (sx, y, 12), (0, a*28, 0))
    window(s, (-30, y, 16), 0, 8, 8); window(s, (30, y, 16), 0, 8, 8)
    s.add(cap((0, 0, 0), (0, 0, 9), .8), 'iron', (0, 0, H+31)); s.add(cap((-6, 0, 0), (6, 0, 0), .8), 'iron', (0, 0, H+37)); s.add(ball((3, 1, 2.4)), 'iron', (1, 0, H+42)); s.add(cap((3, 0, 1), (6, 0, 4), 1.1), 'iron', (1, 0, H+41))
    s.pop(); return s
def mill():
    s = Scene(); s.push((0, 20, 0)); s.add(cone(21, 14.5, 52, .5), lambda p, n: (np.where(p[:, 2] < 13, RAMP['stone'], RAMP['plaster']), np.where(p[:, 2] < 13, bricks('stone', 7, 4)(p, n)[1], -.1*(hsh(np.floor(p[:, 0]/2.5), np.floor(p[:, 2]/1.6)) > .93))))
    s.add(cone(18, 1, 21, .8), shingle('roof2', 6, 4.2), (0, 0, 50)); s.add(torus(15.5, 1.6), 'dwood', (0, 0, 50)); door(s, (0, -19.4, 0), 11, 18, 'dwood'); window(s, (0, -16, 31), 0, 7, 8)
    s.add(cap((0, -12, 0), (0, -25, 0), 2.6), 'dwood', (0, 0, 47)); s.add(ball(3), 'wood', (0, -25, 47)); s.pop(); return s
def blades(a):
    s = Scene(); s.push((0, 0, 50), (0, a, 0))
    for q in range(4):
        s.push((0, 0, 0), (0, q*90, 0)); s.add(cap((0, 0, 0), (0, 0, 38), 1.1, .9), 'dwood', lift=.05)
        s.add(box((9, 1, 27), .2), lambda p, n: (np.where((frac(p[:, 2]/5.4+.5) < .2)|(np.abs(p[:, 0]) > 3.6), RAMP['wood'], RAMP['plaster']), np.zeros(len(p))-.06), (5.2, 0, 23)); s.pop()
    s.add(ball(3.2), 'wood', (0, -1, 0)); return s

def tree(k=0):
    s = Scene(); r = ['leaf', 'leaf2', 'autumn'][k]; s.add(cap((0, 0, 0), (1, 1, 20), 3.6, 2.6), 'dwood')
    for q in (0, 2.1, 4.2): s.add(cap((0, 0, 1.5), (np.cos(q)*6, np.sin(q)*6, -.5), 2, 1), 'dwood', k=1)
    for x, y, z, q in ((0, 0, 32, 14), (-10, -2, 27, 9), (10, 1, 28, 9.5), (2, -6, 25, 9), (-4, 3, 41, 9), (7, 2, 39, 8)): s.add(ball((q, q*.92, q*.86)), fuzzy(r, .36, 3), (x, y, z), k=1.5)
    if k == 2:
        for i in range(9): s.add(ball(1.8), 'comb', (-13+i*3.3, -8-3*hsh(i), 22+12*hsh(i, 2)))
    return s
def poplar(k=0):
    s = Scene(); s.add(cap((0, 0, 0), (0, 0, 14), 2.6, 2), 'dwood')
    for z, q in ((18, 7.5), (27, 8.5), (37, 7.4), (46, 5.4), (53, 3)): s.add(ball((q, q, q+1)), fuzzy('leaf' if not k else 'leaf2', .34, 2.8), (0, 0, z), k=3)
    return s
def dead():
    s = Scene(); s.add(cap((0, 0, 0), (1, 1, 18), 3.2, 2.2), 'dwood')
    for a, b, r in (((1, 1, 16), (-9, 0, 30), 1.8), ((1, 1, 17), (9, 2, 33), 1.9), ((-5, 0, 24), (-13, -2, 27), 1.1), ((6, 1, 27), (14, 0, 30), 1.1), ((1, 1, 17), (1, 3, 36), 1.5), ((1, 2, 28), (-4, 2, 38), .9)): s.add(cap(a, b, r, .5), 'dwood', k=1)
    return s
def bush(k=0):
    s = Scene()
    for x, y, q in ((-5, 0, 5.5), (4, 1, 6.2), (0, -2, 5.4)): s.add(ball((q, q*.9, q*.85)), fuzzy(['leaf', 'leaf2'][k], .34, 2.4), (x, y, q*.7), k=1)
    if k == 0:
        for i in range(5): s.add(ball(1.2), 'pink', (-8+i*3.8, -4.4-hsh(i)*2, 4+hsh(i, 1)*5))
    return s
def fence(l=1, r=1, v=0):
    s = Scene(); s.add(box((3.2, 3.2, 12), .5), 'wood', (0, 0, 6)); s.add(box((4, 4, 1.4), .4), 'wood', (0, 0, 12), lift=.06)
    for z in (4.4, 9):
        if l: s.add(box((8, 1.6, 2), .3), 'wood', (-4, 0, z), lift=-.05)
        if r: s.add(box((8, 1.6, 2), .3), 'wood', (4, 0, z), lift=-.05)
        if v: s.add(box((1.8, 27, 2), .3), 'wood', (0, 13.5, z), lift=-.05)
    return s
def gate(o=0):
    s = Scene()
    for x in (-16, 16): s.add(box((4.6, 4.6, 19), .6), 'dwood', (x, 0, 9.5)); s.add(ball(2.8), 'dwood', (x, 0, 20))
    if not o:
        for z in (4, 8.4, 12.8): s.add(box((30, 2, 2.8), .4), 'wood', (0, 0, z))
        s.add(box((2.4, 2.4, 32), .3), 'wood', (0, -.6, 8.4), (0, 70, 0))
    return s
def hay(big=1):
    s = Scene(); f = fuzzy('straw', .34, 1.8)
    if big: s.add(ball((15, 14, 17)), f, (0, 0, 6)); s.add(box((60, 60, 20)), 'straw', (0, 0, -10), cut=True); s.add(cap((-4, -3, 15), (7, -8, 30), .8), 'wood')
    else:
        s.add(cyl(8, 15, 1), lambda p, n: (np.full(len(p), RAMP['straw']), np.where(np.abs(n[:, 2]) > .7, -.22*(frac(np.hypot(p[:, 0], p[:, 1])/3) < .35), fuzzy('straw', .26, 1.8)(p, n)[1])), (0, 0, 8), (90, 0, 62))
    return s
def well():
    s = Scene(); s.add(cyl(10, 11, .8), bricks('stone', 5.5, 3.6), (0, 0, 5.5)); s.add(cyl(7, 20), 'stone', (0, 0, 9), cut=True); s.add(cyl(7.2, 1), 'water', (0, 0, 4), lift=-.2)
    for x in (-8.6, 8.6): s.add(box((2.4, 2.4, 25), .3), 'dwood', (x, 0, 16))
    s.add(roof(26, 18, 10), shingle('roof', 5, 3.6), (0, 0, 27)); s.add(cap((-9, 0, 21), (9, 0, 21), 1.2), 'wood'); s.add(cyl(2.8, 4.4, .4), 'wood', (0, -2, 14)); s.add(cap((0, -1, 16), (0, 0, 21), .5), 'straw'); return s
def cart():
    s = Scene(); s.add(box((26, 15, 2), .3), 'wood', (0, 0, 8)); 
    for y in (-7.5, 7.5): s.add(box((27, 1.6, 6), .3), planks('wood', 6), (0, y, 11.5))
    for x in (-13, 13): s.add(box((1.6, 15, 6), .3), 'wood', (x, 0, 11.5))
    s.add(ball((11, 6.5, 6)), fuzzy('straw', .3, 1.8), (0, 0, 12)); s.add(torus(5.6, 1.1), 'dwood', (-5, -9.4, 6), (90, 0, 0)); s.add(ball(1.5), 'iron', (-5, -10, 6))
    for a in range(0, 180, 45): q = np.radians(a); s.add(cap((-5-np.cos(q)*5, -9.4, 6-np.sin(q)*5), (-5+np.cos(q)*5, -9.4, 6+np.sin(q)*5), .55), 'dwood')
    s.add(cap((13, -5, 9), (25, -5, 2), 1), 'dwood'); s.add(cap((13, 5, 9), (25, 5, 2), 1), 'dwood'); return s
def sign():
    s = Scene(); s.add(box((2.4, 2.4, 12), .3), 'dwood', (0, 0, 6)); s.add(box((16, 2.2, 8), .5), 'wood', (0, -1.4, 13)); s.add(cap((-5, -2.8, 14.6), (5, -2.8, 14.6), .6), 'dwood'); s.add(cap((-5, -2.8, 11.8), (2, -2.8, 11.8), .6), 'dwood'); return s
def rock(k=0):
    s = Scene()
    for x, y, a, b in (((0, 0, 8, 6.5), (6, -2, 4.6, 4)) if k else ((0, 0, 4.6, 3.6),)): s.add(ball((a, a*.85, b)), 'stone', (x, y, b*.5), (0, 0, 20))
    s.add(ball((3, 2, 1.2)), 'moss', (-1, 0, 7 if k else 4)) if k else None; return s
def crate():
    s = Scene(); s.add(box((12, 12, 11), .4), planks('wood', 4), (0, 0, 5.5))
    for z in (1.4, 9.8): s.add(box((13, 13, 2), .4), 'dwood', (0, 0, z))
    return s
def barrel():
    s = Scene(); s.add(ball((6.4, 6.4, 11)), planks('wood', 3), (0, 0, 7)); s.add(box((30, 30, 20)), 'wood', (0, 0, 23.5), cut=True); s.add(box((30, 30, 20)), 'wood', (0, 0, -10), cut=True)
    for z in (3.4, 10.4): s.add(torus(5.9, .7), 'iron', (0, 0, z))
    return s
def sacks():
    s = Scene()
    for x, y, h in ((-5, 1, 6), (5, 2, 6.6), (0, -3, 5.4)): s.add(ball((5.2, 4.6, h)), fuzzy('straw', .12), (x, y, h*.8)); s.add(ball(1.7), 'straw', (x, y, h*1.75), k=1)
    return s
def altar():
    """火台：還火的地方"""
    s = Scene(); s.add(cyl(13, 4, 1), bricks('stone', 6, 9), (0, 0, 2)); s.add(cyl(9.5, 5, .8), 'stone', (0, 0, 5)); s.add(cone(5, 4.2, 8), 'stone', (0, 0, 6)); s.add(cone(4.4, 8.6, 6, .5), 'iron', (0, 0, 13)); s.add(cyl(6.6, 6), 'iron', (0, 0, 19.6), cut=True); s.add(cyl(6.6, 1), 'soot', (0, 0, 16.4)); return s
def camp():
    s = Scene()
    for i in range(9): q = i*.7; s.add(ball((2.5, 2.3, 2)), 'stone', (np.cos(q)*8.4, np.sin(q)*8.4, 1.3))
    for q in (20, 140, 260): a = np.radians(q); s.add(cap((np.cos(a)*6, np.sin(a)*6, 1), (-np.cos(a)*1, -np.sin(a)*1, 6), 1.5), 'dwood')
    return s
def stove():
    s = Scene(); s.add(box((22, 14, 12), .6), bricks('stone', 5.5, 4), (0, 0, 6)); s.add(box((24, 16, 2), .4), 'stone', (0, 0, 12.6), lift=.06); s.add(box((8, 6, 7), .8), 'soot', (0, -6, 4.4)); s.add(ball((6, 5.6, 5)), 'iron', (-3, 0, 17)); s.add(cyl(5.8, 1.2, .3), 'iron', (-3, 0, 20), lift=.1); s.add(ball(1.1), 'iron', (-3, 0, 21.6)); s.add(cap((6, 2, 14), (6, 2, 26), 1.8), 'iron'); return s
def table():
    s = Scene()
    for x in (-10, 10):
        for y in (-4, 4): s.add(box((2, 2, 9)), 'dwood', (x, y, 4.5))
    s.add(box((26, 14, 2), .4), planks('wood', 5), (0, 0, 9.6)); s.add(cyl(3.2, 1, .3), 'bone', (-6, -1, 11.2)); s.add(ball((2.6, 2.2, 1.8)), 'wheat', (-6, -1, 12.4)); s.add(cyl(1.7, 3, .3), 'blue', (2, 0, 12)); s.add(ball((3.6, 2.4, 2.2)), 'dirt', (7.4, 1, 12), lift=.08); return s
def hatch(o=0):
    s = Scene(); s.add(box((22, 22, 3), .4), 'stone', (0, 0, 1.5))
    if o: s.add(box((16, 16, 6)), 'soot', (0, 0, 2), lift=-.3); [s.add(box((14, 2.4, 1)), 'dwood', (0, 5-i*4, 4.6-i*.1)) for i in range(4)]
    else: s.add(box((17, 17, 2.4), .3), planks('dwood', 4.4), (0, 0, 3.6)); s.add(torus(2, .6), 'iron', (0, -5, 5.4), (50, 0, 0))
    return s
def nest():
    s = Scene(); s.add(torus(11, 4), fuzzy('straw', .36, 1.8), (0, 0, 2.6)); s.add(cyl(10, 2), fuzzy('straw', .2, 1.8), (0, 0, 1), lift=-.14); return s
def stump():
    s = Scene(); s.add(cyl(6, 8, .6), 'dwood', (0, 0, 4)); s.add(cyl(5, 1, .3), lambda p, n: (np.full(len(p), RAMP['wood']), -.2*(frac(np.hypot(p[:, 0], p[:, 1])/2) < .35)), (0, 0, 8)); return s
def laundry():
    s = Scene()
    for x in (-22, 22): s.add(box((2, 2, 24), .3), 'dwood', (x, 0, 12))
    s.add(cap((-22, 0, 22), (22, 0, 22), .5), 'straw')
    for x, w, h, m in ((-13, 9, 12, 'white'), (-1, 10, 9, 'scarf'), (11, 9, 13, 'blue')): s.add(box((w, 1.2, h), .5), m, (x, 0, 22-h/2), (4, 0, 0))
    return s
def lamp(on=0):
    s = Scene(); s.add(box((2.6, 2.6, 24), .4), 'dwood', (0, 0, 12)); s.add(cap((0, 0, 23), (6, -1, 23), 1), 'dwood'); s.add(box((5, 5, 6), .8), 'glow' if on else 'soot', (6, -2, 18), lift=.1 if on else 0); s.add(cone(3.6, 1, 2.4), 'iron', (6, -2, 21)); return s
def cloche(n=0):   # 小花、蘿蔔
    s = Scene(); s.add(ball((3, 3, 2.6)), 'pump' if n else 'bone', (0, 0, 1.4)); [s.add(cap((0, 0, 3), (np.cos(q)*3.4, np.sin(q)*2, 8), 1.1, .5), 'leaf2') for q in (0, 1.5, 3, 4.5)]; return s
