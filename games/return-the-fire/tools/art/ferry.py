# 渡口：大蟾蜍、螃蟹、吐泡泡的蛙、水母、渡口的人、船和水邊的東西
import numpy as np
from sdf import *
from props import planks, shingle, bricks, fuzzy, pat, frac, window, door
S = lambda t: np.sin(t*2*np.pi)
def warts(ramp, seed=0):   # 疙瘩
    return pat(ramp, lambda p, n: .22*(hsh(np.floor(p[:, 0]/3.1)+5*np.floor(p[:, 1]/3.3)+seed, np.floor(p[:, 2]/3)) > .86)-.1*(hsh(np.floor(p[:, 0]/2.3)+seed, np.floor(p[:, 1]/2.3)+np.floor(p[:, 2]/2.6)) > .88))
def toad(crouch=0, air=0, mouth=0, puff=0, blink=0, hurt=0, sit=0, glow=1, step=0, side=True):
    """渡伯：戴斗笠的大蟾蜍，側面朝右。mouth 張嘴、puff 鼓起來、air 伸腿"""
    s = Scene(); s.push((0, 0, 0), (0, 0, 62 if side else 0)); z = 15-crouch*4.5-sit*4+air*3; g = 1+puff*.16
    for sx in (-1, 1):   # 後腿、前腳
        if air: s.add(cap((0, 4, 0), (sx*6, 19, -7), 5, 3), warts('leaf', 1), (sx*12, 4, z-3)); s.add(cap((0, 0, 0), (sx*3, 8, -4), 2.6, 1.4), 'leaf2', (sx*18, 22, z-10))
        else:
            s.add(ball((7, 10, 7.5)), warts('leaf', 1), (sx*14, 8, 8-crouch), (0, 0, sx*18))
            for t in (-26, 0, 26): a = np.radians(t); s.add(cap((0, 0, 0), (np.sin(a)*6+sx*2, -np.cos(a)*6, 0), 1.7, 1.2), 'leaf2', (sx*17, 1, 1.6))
        f = (-3-air*5)
        s.add(cap((0, 0, 0), (sx*3, f, -z*.72), 3.9, 2.8), 'leaf', (sx*11, -9, z-1), k=1)
        for t in (-30, 0, 30): a = np.radians(t); s.add(cap((0, 0, 0), (np.sin(a)*4.6, -np.cos(a)*4.6, 0), 1.5, 1), 'leaf2', (sx*14, -9+f, max(1.6, z*.28-3)))
    s.push((0, 0, z), (-6+crouch*5-air*14, 0, 0))
    s.add(ball((17.5*g, 18, 14*g)), warts('leaf'), (0, 2, 0)); s.add(ball((14*g, 11, 11*g)), 'straw', (0, -8.5, -3.4), k=4, lift=.03)   # 肚子
    s.push((0, -8, 9), (mouth*-8, 0, 0))
    s.add(ball((13.5, 11, 8.6)), warts('leaf', 3), (0, -2, 1), k=4)
    if mouth: s.add(ball((10.5, 7, 4.6*mouth)), 'pink', (0, -9, -3), lift=-.22); s.add(ball((11.6, 8, 3)), 'straw', (0, -7.5, -7.2), k=1)
    else: s.add(torus(10.6, .7), 'leaf', (0, -3.6, -1.4), lift=-.34)
    if puff: s.add(ball((9.6*puff+3, 7*puff+3, 7.5*puff+2)), 'wheat', (0, -9.5, -7), k=2, lift=.06)
    for sx in (-1, 1):
        s.add(ball(4.6), 'leaf', (sx*8, -5, 7.6), k=1.5); s.add(ball((3.3, 2.5, 3.1)), 'wheat', (sx*8.6, -8, 8), lift=.12)
        if blink or hurt: s.dot((sx*8.6-1.5, -10.8, 7.7), 'eye', 0, 4, 1)
        else: s.dot((sx*8.6-1.2, -10.8, 8.4), 'eye', 0, 3, 2); 
    # 斗笠
    s.push((0, 1, 11.5), (-14+crouch*6, 0, 0)); s.add(cone(15, 1.5, 9.5, .5), pat('straw', lambda p, n: -.2*(frac(np.hypot(p[:, 0], p[:, 1])/2.6) < .32)+.05*np.sign(np.sin(np.arctan2(p[:, 1], p[:, 0])*12)))); s.add(torus(14.6, .8), 'wood', (0, 0, .6)); s.pop(); s.pop()
    if glow: s.add(ball((5.4, 3.4, 5)), 'glow', (0, -18.6, -4), k=1, lift=.16)
    s.pop(); return s
def crab(step=0, up=0, stuck=0, hurt=0):
    """石蟹：硬殼，側著走。up 舉鉗、stuck 鉗子卡在地上"""
    s = Scene(); w = S(step); s.push((0, 0, stuck*-1))
    for sx in (-1, 1):
        for j, y in enumerate((-3, 1, 5)): l = w*(1 if (j+(sx > 0)) % 2 else -1); s.add(cap((sx*6, y, 5), (sx*(11.5+l), y-1, 6.5+max(0, l)*2), 1.2), 'rust'); s.add(cap((sx*(11.5+l), y-1, 6.5+max(0, l)*2), (sx*(13.5+l), y-2, .8), 1, .6), 'rust')
    s.add(ball((9.5, 7.2, 5.6)), pat('stone', lambda p, n: .2*(hsh(np.floor(p[:, 0]/2.6), np.floor(p[:, 1]/2.6)) > .82)-.1*(hsh(np.floor(p[:, 0]/2), np.floor(p[:, 2]/2)) > .86)), (0, 1, 7.4)); s.add(ball((8.6, 6.4, 3)), 'rust', (0, 0, 4.4))
    s.add(ball((3, 2, 1.1)), 'moss', (-3, 1, 12.6)); s.add(ball((2, 1.6, .9)), 'moss', (4, 3, 12))
    for sx in (-1, 1):
        big = 1.35 if sx > 0 else .8; h = (sx*(11-stuck*3*(sx > 0)), -5-stuck*4*(sx > 0), 7+up*9*(sx > 0)-stuck*5*(sx > 0))
        s.add(cap((sx*7, -3, 6), h, 1.7), 'rust'); s.add(ball((3.6*big, 2.8*big, 3.2*big)), 'comb', (h[0], h[1]-1, h[2]+1.4)); s.add(cap((h[0]-1.6*big, h[1]-2, h[2]+3*big), (h[0]-1.2*big, h[1]-2.4, h[2]+6.4*big), 1.7*big, .6), 'comb'); s.add(cap((h[0]+2*big, h[1]-2, h[2]+3*big), (h[0]+.8*big, h[1]-2.4, h[2]+6*big), 1.3*big, .5), 'comb')
    for sx in (-2.6, 2): s.add(cap((sx, -4.8, 9), (sx*1.1, -6, 13), .8), 'rust'); s.add(ball(1.7), 'white', (sx*1.1, -6.2, 13.6), lift=.1); s.dot((sx*1.1-.4, -7.6, 13.4), 'eye', 0, 2 if hurt else 1, 1 if hurt else 2)
    return s
def frog(puff=0, air=0, mouth=0, hurt=0, face=0):
    """吐泡泡的小蛙"""
    s = Scene(); s.push((0, 0, air*2), (0, 0, face)); z = 5.4
    for sx in (-1, 1):
        if air: s.add(cap((sx*4, 3, z-1), (sx*7, 9, z-5), 2, 1.1), 'teal')
        else: s.add(ball((2.8, 4, 3)), 'teal', (sx*5, 2.6, 3))
        s.add(cap((sx*3.4, -3, z-1), (sx*4.6, -5.4, 1), 1.3, 1.1), 'teal')
    s.add(ball((5.8, 5.8, 4.8)), 'teal', (0, 0, z)); s.add(ball((4.6+puff*2.6, 3.4+puff*2, 3.6+puff*2)), 'bone', (0, -3.6, z-1.2), k=1)
    s.add(ball((5.4, 4.4, 3.7)), 'teal', (0, -2, z+3.4), k=1.5)
    if mouth: s.add(ball((2.6, 2, 2)), 'ink', (0, -6.4, z+2))
    for sx in (-3.2, 3.2):
        s.add(ball(2.3), 'teal', (sx, -2.6, z+6.8), k=.6); s.add(ball((1.7, 1.2, 1.7)), 'white', (sx, -4.4, z+7), lift=.15); s.dot((sx-.5, -5.6, z+6.9), 'eye', 0, 2 if hurt else 1, 1 if hurt else 2)
    return s
def jelly(t=0, hot=0, dim=0):
    """燈水母：飄著，亮起來的時候會電人"""
    s = Scene(); q = S(t); z = 15+q*1.2; a = 1+q*.07; m = 'glow' if hot else 'soot' if dim else 'blue'
    s.add(ball((8*a, 7*a, 6.6/a)), m, (0, 0, z), lift=.08); s.add(box((30, 30, 12)), m, (0, 0, z-8), cut=True); s.add(torus(6.6*a, 1.3), 'white' if not dim else 'soot', (0, 0, z-1.8))
    for i in range(6): b = i*1.05+.4; x, y = np.cos(b)*4.6, np.sin(b)*3.8; s.add(cap((x, y, z-2), (x+S(t+i*.17)*1.8, y, z-8-(i % 3)*1.6), 1, .5), 'pink' if not dim else 'soot')
    s.add(ball(2.6), 'glow' if not dim else 'soot', (0, -3.4, z+1.5), k=.6, lift=.1)
    for sx in (-3, 2): s.dot((sx, -6.6, z+.6), 'eye', 0, 1, 2 if not dim else 1)
    return s
def folk(face=0, kind='pole', step=None, act=0, sit=0, blink=0):
    """渡口的人：pole 阿篙（撐船的孩子）、ring 鈴姨（搖鈴的人）、gate 老閘（管水門的）"""
    s = Scene(); w = 0 if step is None else S(step); b = (0 if step is None else abs(w))-sit*3
    dr, r, hz = dict(pole=('beak', 4.2, 14), ring=('roof2', 5, 17), gate=('iron', 5.8, 17))[kind]
    s.push((0, 0, 0), (0, 0, face))
    for sx, f in ((-1, w), (1, -w)): s.add(cap((0, 0, 3.4), (0, -.7, 1.4), 1.6, 1.9), 'boot' if kind != 'pole' else 'scarf', (sx*2.3, -f*2.4-sit*2, max(0, f)*1.5))
    s.push((0, 0, b)); bh = hz-5
    s.add(cone(r+.8, r-1.6, bh-3, .8), dr, (0, .2, 3.2)); s.add(ball((r-.6, r-1.2, 3.6)), dr, (0, 0, bh-.8), k=2)
    if kind == 'ring': s.add(cap((-4, -1, bh+1), (4, -1.6, bh+.4), 1.6), 'pink')
    if kind == 'gate': s.add(box((7, 1.6, 6), .6), 'dwood', (0, -4.4, 7))
    for sx in (-1, 1):
        sh = (sx*(r-1.2), 0, bh-.6); h = (sx*(r+.2), -1.5+sx*w*1.6, bh-5) if not act else (sx*(r-1.8), -5.6, bh-3+act*4*(1 if sx > 0 else .4))
        s.add(cap(sh, h, 1.5, 1.6), dr, lift=.05); s.add(ball(1.6), 'skin', h)
        if kind == 'ring' and sx > 0: s.add(cone(2.4, .8, 3, .3), 'beak', (h[0], h[1]-1, h[2]-3.4))
        if kind == 'pole' and sx > 0: s.add(cap((h[0], h[1]-.6, .5), (h[0]+.6, h[1], 30), .8), 'wood')
    s.add(ball((5.2, 4.9, 4.8)), 'skin', (0, -.4, hz), lift=.04)
    if kind == 'pole': s.add(ball((5.4, 5, 4.2)), 'dwood', (0, 1, hz+.8)); s.add(cone(7, .8, 4.6, .4), 'straw', (0, 2, hz+3), (-30, 0, 0)); s.add(cap((-2.4, 0, 0), (2.4, 0, 0), 1.2, .9), 'dwood', (0, -4.6, hz+2), lift=-.05)
    elif kind == 'ring': s.add(ball((5.6, 5, 4.8)), 'rust', (0, 1, hz+.8)); s.add(cap((-3, 3.4, hz+1), (-5, 5, hz-7), 2.2, 1.4), 'rust', k=.5); s.add(ball(1.5), 'pink', (-4.4, 4.6, hz-5))
    else: s.add(ball((5.3, 4.8, 3.6)), 'skin', (0, .6, hz+1.8)); s.add(ball((4.8, 3, 4)), 'bone', (0, -2.8, hz-4), k=.8); s.add(cap((-2.6, 0, 0), (2.6, 0, 0), 1, 1), 'bone', (0, -5, hz-1.6))
    for sx in (-2.2, 1.5):
        if blink: s.dot((sx-.4, -5.6, hz-.5), 'eye', 0, 2, 1)
        else: s.dot((sx, -5.6, hz), 'eye', 0, 1, 2)
    for sx in (-3.5, 2.7): s.dot((sx, -5, hz-1.9), 'pink', 2, 1, 1)
    return s
# ---------- 東西 ----------
def stilt(lit=0, col='straw'):   # 架高的木屋
    s = Scene(); W, D, H = 52, 30, 24; B = 9; s.push((0, D/2, 0))
    for x in (-W/2+3, 0, W/2-3): s.add(box((3.4, 3.4, B+2), .4), 'dwood', (x, -D/2+2, B/2))
    s.add(box((W+6, D+10, 2.6), .4), planks('wood', 5), (0, -3, B)); s.add(box((W, D, H), .5), planks('dwood', 5), (0, 0, B+H/2), lift=.04)
    s.add(roof(W+12, D+14, 21), pat(col, lambda p, n: -.22*(frac(p[:, 2]/4.4) < .3)+.12*(hsh(np.floor(p[:, 0]/2), np.floor(p[:, 2]/4.4))-.5)) if col == 'straw' else shingle(col), (0, 0, B+H-3)); s.add(box((W+12, 3, 2.6), .4), 'dwood', (0, 0, B+H+18))
    door(s, (-9, -D/2, B), 11, 17, 'roof2'); window(s, (13, -D/2, B+12), lit); s.add(cap((22, -D/2-4, B+15), (22, -D/2-4, B+19), .5), 'straw'); s.add(ball((2.4, 2.4, 3)), 'glow' if lit else 'scarf', (22, -D/2-4, B+13), lift=.1 if lit else 0)
    for i in range(3): s.add(box((9, 3, 1.6), .3), 'wood', (-9, -D/2-9-i*2.6, B-2-i*2.8))
    s.pop(); return s
def boat(big=0):
    s = Scene(); L = 20 if not big else 40; W = 7.5 if not big else 15
    s.add(ball((L, W, 8)), planks('wood', 30, 1), (0, 0, 5)); s.add(box((L*3, W*4, 20)), 'wood', (0, 0, 15.6), cut=True); s.add(ball((L-3, W-2, 7)), 'dwood', (0, 0, 7.4), cut=True); s.add(ball((L-3, W-2, 2)), planks('dwood', 5), (0, 0, 1.6))
    for x in ((-L*.35, L*.35) if not big else (-20, 0, 20)): s.add(box((3.4, W*1.7, 1.4), .3), 'wood', (x, 0, 4.8))
    if big: s.add(box((2.6, 2.6, 26), .4), 'dwood', (-31, 0, 15)); s.add(box((6, 6, 7), .8), 'soot', (-31, 0, 29)); s.add(cone(5, 1, 3), 'iron', (-31, 0, 32.4))
    return s
def post(bell=0):
    s = Scene(); s.add(cyl(2.3, 15 if not bell else 30, .5), 'dwood', (0, 0, 7 if not bell else 15)); s.add(torus(2.5, 1), 'straw', (0, 0, 9)); 
    if not bell: s.add(cyl(2.7, 1.4, .4), 'bone', (0, 0, 15))
    else: s.add(cap((0, 0, 29), (8, -1, 29), 1.2), 'dwood'); s.add(cone(3.8, 1.6, 5.6, .5), 'beak', (8, -1, 20)); s.add(ball(1.2), 'iron', (8, -1, 19.6)); s.add(cap((8, -1, 26), (8, -1, 29), .5), 'iron')
    return s
def reeds(k=0):
    s = Scene(); r = np.random.default_rng(3+k)
    for i in range(13):
        x, y = r.uniform(-9, 9), r.uniform(-4, 4); h = r.uniform(17, 29); l = r.uniform(-3, 3)
        s.add(cap((x, y, 0), (x+l, y, h), .95, .6), 'leaf2' if i % 3 else 'moss'); 
        if i % 2: s.add(cap((x+l*.86, y, h-5), (x+l, y, h), 1.6, 1.3), 'dwood')
    return s
def willow():
    s = Scene(); s.add(cap((0, 0, 0), (3, 1, 26), 4.4, 3), 'dwood'); s.add(cap((2, 1, 22), (12, 0, 36), 2.6, 1.6), 'dwood', k=1); s.add(cap((2, 1, 22), (-9, 0, 37), 2.6, 1.6), 'dwood', k=1)
    for x, y, z, q in ((1, 0, 43, 12), (-10, 1, 38, 9), (12, 1, 38, 9.5)): s.add(ball((q, q*.9, q*.7)), fuzzy('leaf2', .34, 3), (x, y, z), k=2)
    for i in range(17): a = i*.37-.2; x = np.cos(a)*19+1; y = -np.sin(a)*8; h = 11+12*hsh(i); s.add(cap((x*.8, y*.8, 39), (x, y, h), 1.9, .8), fuzzy('leaf2', .3, 2.4))
    return s
def rack():
    s = Scene()
    for x in (-15, 15): s.add(box((2, 2, 20), .3), 'dwood', (x, 0, 10))
    s.add(cap((-17, 0, 19), (17, 0, 19), .9), 'wood')
    for i in range(5): s.add(ball((1.6, 1, 3.4)), ('iron', 'blue')[i % 2], (-11+i*5.5, 0, 13.6)); s.add(cap((-11+i*5.5, 0, 10), (-11+i*5.5, 0, 8.4), 1.3, .5), 'iron')
    return s
def sluice(o=0):   # 水門的轉輪
    s = Scene(); s.add(box((26, 10, 9), .6), bricks('stone', 6, 4), (0, 2, 4.5)); 
    for x in (-10, 10): s.add(box((3.4, 3.4, 26), .4), 'dwood', (x, 2, 13))
    s.add(box((27, 4, 3.4), .4), 'dwood', (0, 2, 26)); s.push((0, -2, 17), (0, o*30, 0)); s.add(torus(7, 1.2), 'iron', (0, 0, 0), (90, 0, 0))
    for a in range(0, 180, 45): q = np.radians(a); s.add(cap((-np.cos(q)*8.6, 0, -np.sin(q)*8.6), (np.cos(q)*8.6, 0, np.sin(q)*8.6), .8), 'iron')
    s.add(ball(1.8), 'beak'); s.pop(); return s
def bridge():   # 吊起來的橋
    s = Scene()
    for y in (-11, 11): s.add(box((3.6, 3.6, 24), .5), 'dwood', (-4, y, 12)); s.add(ball(2.6), 'dwood', (-4, y, 25)); s.add(cap((-4, y, 23), (7, y, 34), .6), 'iron')
    s.push((0, 0, 2), (0, 18, 0)); s.add(box((2.6, 20, 36), .4), planks('wood', 5, 1), (2, 0, 18)); s.pop(); return s
def bench():   # 候船的長椅，靠著一把傘
    s = Scene(); s.add(box((24, 7, 1.8), .3), planks('wood', 20), (0, 0, 7)); s.add(box((24, 1.6, 7), .3), planks('wood', 20, 2), (0, 3, 12))
    for x in (-10, 10): s.add(box((2, 6, 7), .3), 'dwood', (x, 0, 3.5))
    s.push((8, -4, 0), (-14, 12, 0)); s.add(cone(1, 3.4, 15, .3), 'scarf', (0, 0, 4)); s.add(cap((0, 0, 1), (0, 0, 24), .5), 'wood'); s.add(cap((0, 0, 24), (2.4, 0, 25), .8), 'wood'); s.pop(); return s
def bell():   # 沉在水底的鈴
    s = Scene(); s.push((0, 0, 4), (0, 52, 0)); s.add(cone(5, 2, 8, .6), 'beak', (0, 0, -3)); s.add(torus(1.6, .6), 'iron', (0, 0, 6.6), (90, 0, 0)); s.add(ball(1.4), 'iron', (0, 0, -3.6)); s.pop(); s.add(ball((3, 2, 1)), 'moss', (-2, -2, 5.6)); return s
def log():
    s = Scene(); s.add(cap((0, -11, 4.5), (0, 11, 4.5), 4.6), planks('dwood', 2.6, 2)); 
    s.add(cyl(3.4, 1), pat('wood', lambda p, n: -.2*(frac(np.hypot(p[:, 0], p[:, 1])/1.8) < .35)), (0, -15.4, 4.5), (90, 0, 0)); s.add(cap((3, 2, 7), (8, 1, 11), 1.1, .7), 'dwood'); return s
def signal(o=0):   # 船運牌
    s = Scene()
    for x in (-11, 11): s.add(box((2.4, 2.4, 24), .3), 'dwood', (x, 0, 12))
    s.add(box((27, 2.6, 13), .5), 'wood', (0, -1, 19)); s.add(box((30, 7, 2), .3), 'roof2', (0, 0, 26.6))
    for i, m in enumerate(('bone', 'bone', 'scarf')): s.add(box((18-i*3, 3.4, 1.5), .2), m, (-1, -1.2, 22.6-i*3.4))
    return s
