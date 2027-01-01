"""渡口上游的東西：卡住的木頭、筏、樁、綁木頭的人"""
from ferry import *
def timber(s, a, b, r=4, ramp='dwood'):   # 一根木頭，兩頭看得到年輪
    a, b = np.array(a, float), np.array(b, float); d = (b-a)/np.linalg.norm(b-a); s.add(cap(tuple(a), tuple(b), r), planks(ramp, 2.6, 2))
    for p, q in ((a, -1), (b, 1)): s.add(ball(r*.82), pat('wood', lambda p, n: -.22*(frac(np.hypot(p[:, 0], p[:, 2])/1.7) < .35)), tuple(p+d*q*r*.42), lift=.08)
def jam(k=0):   # 一堆互相卡住的木頭
    s = Scene(); g = np.random.default_rng(11+k)
    for i in range(8):
        x, y, z = g.uniform(-9, 9), g.uniform(-12, 12), 4+i*2.3; a = g.uniform(-.9, .9)+(1.57 if i % 3 else 0); L = g.uniform(12, 19); t = g.uniform(-.25, .25)
        timber(s, (x-np.cos(a)*L, y-np.sin(a)*L*.7, z-t*L), (x+np.cos(a)*L, y+np.sin(a)*L*.7, z+t*L), g.uniform(3.4, 4.6), 'dwood' if i % 2 else 'wood')
    timber(s, (-6, -8, 6), (5, 2, 34), 3.8); s.add(ball((5, 3, 2)), 'moss', (2, -7, 20)); return s
def raft():   # 一排圓木綁成的筏
    s = Scene()
    for i in range(7): timber(s, (-40+(i*37 % 5), -24+i*8, 3), (40-(i*23 % 6), -24+i*8, 3), 4.2, 'wood' if i % 2 else 'dwood')
    for x in (-27, 27): s.add(box((3.4, 56, 1.6), .5), 'straw', (x, 0, 7.4))
    s.add(box((2.4, 2.4, 20), .3), 'dwood', (-34, 22, 14)); s.add(ball((3, 3, 3.6)), 'glow', (-34, 20, 25), lift=.1); s.add(cone(4, .6, 2.6, .3), 'iron', (-34, 20, 28)); return s
def stake(down=0):   # 綁繩子的大樁
    s = Scene(); h = 7 if down else 30
    s.add(cyl(5, h, .8), planks('wood', 2.4, 2), (0, 0, h/2)); s.add(cyl(5.4, 2.6, .6), 'iron', (0, 0, h-1.2))
    if not down: s.add(torus(5.6, 1.3), 'straw', (0, 0, 19)); s.add(torus(5.6, 1.3), 'straw', (0, 0, 16.4)); s.add(cap((5, -1, 18), (9, -2, 9), 1), 'straw')
    else: s.add(torus(9, 1.7), 'dirt', (0, 0, 1)); s.add(cap((6, -3, 1), (15, -6, .8), 1), 'straw')
    return s
def peg(face=0, step=None, act=0, sit=0, blink=0):   # 阿栓：綁木頭的女孩子
    s = Scene(); w = 0 if step is None else S(step); b = (0 if step is None else abs(w))-sit*3; r, hz = 4.6, 15; s.push((0, 0, 0), (0, 0, face))
    for sx, f in ((-1, w), (1, -w)): s.add(cap((0, 0, 3.4), (0, -.7, 1.4), 1.7, 2), 'boot', (sx*2.3, -f*2.4-sit*2, max(0, f)*1.5))
    s.push((0, 0, b)); bh = hz-5; s.add(cone(r+.6, r-1.4, bh-3, .8), 'teal', (0, .2, 3.2)); s.add(ball((r-.5, r-1.1, 3.6)), 'straw', (0, 0, bh-.8), k=2); s.add(torus(4.2, 1.1), 'straw', (0, 0, 7), (0, 24, 0))
    for sx in (-1, 1):
        sh = (sx*(r-1.2), 0, bh-.6); h = (sx*(r+.2), -1.5+sx*w*1.6, bh-5) if not act else (sx*(r-1), -5.2, bh-3+act*6); s.add(cap(sh, h, 1.5, 1.6), 'straw', lift=.05); s.add(ball(1.6), 'skin', h)
        if sx > 0: s.add(cap((h[0], h[1], h[2]-1), (h[0]+2, h[1]-1, h[2]+9), .8), 'dwood'); s.add(box((5, 3, 3), .5), 'iron', (h[0]+2, h[1]-1, h[2]+9.5))
    s.add(ball((5.2, 4.9, 4.8)), 'skin', (0, -.4, hz), lift=.04); s.add(ball((5.6, 5.1, 4.6)), 'comb', (0, 1, hz+1)); s.add(cap((-1, 5, hz+1), (-4, 7, hz-2), 1.7, .8), 'comb'); s.add(cap((1, 5, hz+1), (3.4, 7, hz-3), 1.7, .8), 'comb'); s.add(cap((-3, 0, 0), (3, 0, 0), 1.3, 1), 'dwood', (0, -4.5, hz+2.4))
    for sx in (-2.2, 1.5):
        if blink: s.dot((sx-.4, -5.6, hz-.5), 'eye', 0, 2, 1)
        else: s.dot((sx, -5.6, hz), 'eye', 0, 1, 2)
    for sx in (-3.5, 2.7): s.dot((sx, -5, hz-1.9), 'pink', 2, 1, 1)
    return s
