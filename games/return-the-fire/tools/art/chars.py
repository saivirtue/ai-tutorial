# 角色。每個函式吃姿勢、回傳場景。面向：0 下（南）、90 右、180 上。
import numpy as np
from sdf import *
S = lambda t: np.sin(t*2*np.pi)
C = lambda t: np.cos(t*2*np.pi)

def hero(face=0, step=None, arm=None, lean=0, bob=0, squash=1, hold=None, roll=0, blink=False, hurt=False, keen=0, run=0):
    """keen 刀磨過沒有；step 0~1 走路；arm 刀的角度；hold 把燈舉起來"""
    s = Scene(); w = 0 if step is None else S(step); b = bob + (0 if step is None else abs(S(step))*(2.2 if run else 1.1)); st, up = (5.4, 3.6) if run else (3, 1.8)
    s.push((0, 0, 0), (0, 0, face))
    if roll: s.push((0, 0, 7), (roll, 0, 0)).push((0, 0, -7))
    for sx, f in ((-1, w), (1, -w)):
        s.add(cap((0, 0, 3.6), (0, -.7, 1.4), 1.6, 1.9), 'boot', (sx*2.2, -f*st, (max(0, S(step+(.25 if sx < 0 else .75)))*up if run else max(0, f)*up)))
    s.push((0, 0, b), (lean, 0, 0))
    s.add(cone(5, 2.8, 7*squash, .7), 'cloak', (0, .2, 3.8), lift=-.05)
    s.add(ball((3.7, 3.1, 3)), 'cloak', (0, .2, 9.4*squash), k=2)
    hz = 14.4*squash
    s.add(ball((5.9, 5.4, 5.2)), 'cloak', (0, .6, hz+.4), k=.6, lift=-.03)
    s.add(cap((0, 2.4, 1.5), (3.6, 5.6, -1.2), 2.4, 1.1), 'cloak', (0, .5, hz), k=1.5)
    s.add(ball((4.7, 2.7, 4.1)), 'skin', (0, -3.4, hz-.5), lift=.1)
    s.add(cap((-2.6, 0, 0), (2.2, 0, .4), 1.2, .9), 'wheat', (0, -5, hz+1.9), lift=-.08)   # 瀏海
    s.add(torus(3.4, 1.35), 'scarf', (0, -.1, 9.7*squash), (8, 0, 0))
    s.add(cap((0, 0, 0), (-1.2+w*.6, 4.8, -2.4+abs(w)), 1.4, 1.1), 'scarf', (1.6, 2.6, 9.6*squash))
    sw = w*2
    if hold is None: s.add(cap((-4, 0, 8.6), (-5.6, -1.2+sw, 6), 1.5, 1.6), 'cloak', lift=.04); s.add(ball(1.5), 'skin', (-5.8, -1.7+sw, 5))
    else: s.add(cap((-3.8, 0, 9), (-4.6, -3.2, 9+hold*6), 1.5, 1.6), 'cloak', lift=.04); s.add(ball(1.5), 'skin', (-4.7, -3.6, 10+hold*6.6))
    a = (18, -58+sw*5) if arm is None else arm
    s.push((4.3, 0, 8.4), (0, 0, a[0])).push((0, 0, 0), (a[1]+(0 if arm else 90), 0, 0))
    s.add(cap((0, 0, 0), (0, -3.4, 0), 1.5, 1.6), 'cloak', lift=.04); s.add(ball(1.6), 'skin', (0, -4.2, 0))
    s.add(cap((0, -2.6, 0), (0, -5.6, 0), 1), 'dwood'); s.add(cap((-1.9, -6, 0), (1.9, -6, 0), .8), 'wood')
    if keen: s.add(cap((0, -6.6, 0), (0, -16.4, 0), 1.45, .45), 'white', lift=.3); s.add(cap((-.9, -7, .5), (-.5, -14, .5), .5, .3), 'blue', lift=.25)
    else: s.add(cap((0, -6.6, 0), (.2, -12.2, 0), 1.5, 1.1), 'dirt', lift=-.1); s.add(ball(.9), 'rust', (1, -9.4, .5)); s.add(ball(.8), 'rust', (-.9, -11.4, .5)); s.add(ball(.8), 'soot', (-1.3, -8.4, .3))
    s.pop().pop()
    if not blink and not hurt:
        for sx in (-2.3, 1.4): s.dot((sx, -6.1, hz-.3), 'eye', 0, 1, 2)
    else:
        for sx in (-2.8, 1.2): s.dot((sx, -6.1, hz-.9), 'eye', 0, 2, 1)
    if not hurt:
        for sx in (-3.4, 2.5): s.dot((sx, -5.8, hz-2.2), 'pink', 2, 1, 1)
    s.pop()
    return s

def rooster(step=0, peck=0, wing=0, crow=0, crouch=0, side=True, hurt=0, blink=0, sit=0, glow=1):
    """大。側面朝右。peck 0~1 低頭、wing 0~1 張翅、crow 0~1 仰頭"""
    s = Scene(); s.push((0, 0, 0), (0, 0, 90 if side else 0)); w = S(step)
    for sx, f in ((-1, w), (1, -w)):
        if sit: break
        s.add(cap((sx*5, 1, 15-crouch*5), (sx*5, -f*5, 2+max(0, f)*3), 1.7, 1.4), 'beak')
        for t in (-32, 0, 32): s.add(cap((0, 0, 0), (np.sin(np.radians(t))*5, -np.cos(np.radians(t))*5, -.4), 1.3, .9), 'beak', (sx*5, -f*5, 1.6+max(0, f)*3))
    z = 22-crouch*6-sit*10+abs(w)*1.2; s.push((0, 0, z), (peck*16-crow*14, 0, 0))
    s.add(ball((11, 14, 11.5)), 'rust'); s.add(ball((9.5, 9, 10)), 'feather', (0, -6.5, 0), k=5)
    # 尾巴
    for i, (a, m) in enumerate(((-26, 'teal'), (-12, 'ink'), (2, 'teal'), (14, 'ink'), (28, 'teal'))):
        q = np.radians(a); s.add(cap((0, 0, 0), (np.sin(q)*7, 12, 11-abs(a)*.12), 3.2, 3), m, (np.sin(q)*4, 10, 4)); s.add(cap((0, 0, 0), (np.sin(q)*3, 5.5, -4), 3, 1.3), m, (np.sin(q)*11, 22, 15-abs(a)*.12))
    # 翅膀
    for sx in (-1, 1):
        s.push((sx*9.5, 1, 3), (0, -sx*wing*82, sx*wing*12))
        s.add(ball((3.2, 9.5, 7.5)), 'rust', (sx*1, 1, -3-wing*5), lift=-.06)
        for j in range(4): s.add(cap((0, -3+j*3.4, -4-wing*6), (sx*.8, 1+j*4, -10-wing*9+j*.9), 2.5, 1.4), 'teal' if j % 2 else 'rust', (sx*1.6, 1, 0), lift=.05)
        s.pop()
    # 脖子和頭
    s.push((0, -9, 6), (peck*62-crow*38, 0, 0))
    s.add(cap((0, 0, 0), (0, -3, 13), 6.8, 4.7), 'wheat', k=4)
    for a in range(-60, 61, 30): q = np.radians(a); s.add(cap((np.sin(q)*4, -np.cos(q)*3.4-1, 5), (np.sin(q)*7.2, -np.cos(q)*6.8+1, -4), 2, .9), 'straw', k=1)
    s.push((0, -4, 17), (-peck*25+crow*12, 0, 0))
    s.add(ball((5.6, 5.9, 5.6)), 'wheat', k=2)
    s.add(cap((0, -4.5, -.4), (0, -11, -2), 2.7, .7), 'beak', r=(-crow*16, 0, 0))
    if crow: s.add(cap((0, -4, -2.2), (0, -9, -6.5), 2, .6), 'beak')
    for y, h, r in ((-3.5, 5.6, 2.4), (0, 7.6, 2.8), (3.8, 6, 2.5)): s.add(ball((1.7, r, r+1)), 'comb', (0, y, h), k=.8)
    s.add(ball((1.5, 1.9, 3.3)), 'comb', (0, -5.4, -5.6))
    for sx in (-1, 1):
        s.add(ball((1.2, 2.1, 2.3)), 'white', (sx*5, -2.2, 1.2), lift=.2)
        if blink or hurt: s.dot((sx*6, -3.4, 1), 'eye', 0, 3, 1)
        else: s.dot((sx*6, -3, 2), 'eye', 0, 2, 3)
    s.pop().pop()
    if glow: s.add(ball((4.2, 3.4, 4.6)), 'glow', (0, -13.6, -.5), k=1, lift=.16)
    s.pop(); return s

def person(face=0, kind='granny', step=None, act=0, sit=0, blink=0):
    """居民：granny 麥婆婆、miller 阿磨、kid 小米。act 0~1 手上的動作"""
    s = Scene(); w = 0 if step is None else S(step); b = (0 if step is None else abs(w))-sit*3
    dr, top, r, hz, sk = dict(granny=('teal', 'bone', 6, 15.4, 'skin'), miller=('plaster', 'bone', 4.6, 19.5, 'skin'), kid=('pump', 'straw', 4, 12, 'skin'))[kind]
    s.push((0, 0, 0), (0, 0, face))
    for sx, f in ((-1, w), (1, -w)): s.add(cap((0, 0, 3.4), (0, -.7, 1.4), 1.6, 1.9), 'boot', (sx*2.3, -f*2.4-sit*2, max(0, f)*1.5))
    s.push((0, 0, b)); bh = hz-5
    if kind == 'granny':
        s.add(cone(6.4, 3.6, bh-3, .8), dr, (0, .3, 3.2)); s.add(ball((4.9, 4.2, 3.6)), dr, (0, 0, 10), k=2)
        s.add(box((6.6, 2, 8), 1), 'white', (0, -5, 6.6), (-10, 0, 0))
    elif kind == 'miller':
        s.add(cone(4.8, 3.4, bh-3, .8), 'blue', (0, .2, 3.2)); s.add(ball((4.2, 3.6, 5)), dr, (0, 0, 12), k=1.5)
        for sx in (-1, 1): s.add(box((1.2, 1, 7), .3), 'blue', (sx*2, -3.6, 12))
    else: s.add(cone(4.8, 2.8, bh-3, .8), dr, (0, .2, 3.2)); s.add(ball((3.2, 3, 2.8)), dr, (0, 0, 7.4), k=2)
    for sx in (-1, 1):
        sh = (sx*(r-1.6), 0, bh-.6); h = (sx*(r-.4), -1.5+sx*w*1.6, bh-5) if not act else (sx*(r-2.2), -5.6, bh-3+act*4*(1 if sx > 0 else .4))
        s.add(cap(sh, h, 1.5, 1.6), dr if kind != 'miller' else 'plaster', lift=.05); s.add(ball(1.6), sk, h)
    s.add(ball((5.2, 4.9, 4.8)), sk, (0, -.4, hz), lift=.04)
    if kind == 'granny':
        s.add(ball((5.5, 4.7, 4.5)), 'bone', (0, 1.5, hz+1.1)); s.add(ball(2.6), 'bone', (0, 4.4, hz+3.6), k=.3)
    elif kind == 'miller':
        s.add(ball((5.5, 5, 4.4)), 'autumn', (0, 1, hz+1)); s.add(ball((6.2, 5.6, 2.2)), 'plaster', (-.6, .2, hz+4.4)); s.add(cap((-2.6, 0, -.4), (2.6, 0, -.4), 1.1, 1.1), 'autumn', (0, -5, hz-1.9))
    else:
        s.add(ball((5.4, 5, 4.2)), 'ink', (0, 1, hz+.8)); s.add(cyl(7.2, 1.1, .5), 'straw', (0, 2, hz+2.4), (-34, 0, 0)); s.add(ball((4.8, 4.2, 3.4)), 'straw', (0, 1.8, hz+3.4), k=.6)
        for sx in (-1, 1): s.add(cap((0, 0, 0), (sx*1, 0, -4), 1.5, 1), 'ink', (sx*5, 1, hz-1.5))
    if kind == 'granny': hz -= 1
    for sx in (-2.2, 1.5):
        if blink: s.dot((sx-.4, -5.6, hz-.5), 'eye', 0, 2, 1)
        else: s.dot((sx, -5.6, hz), 'eye', 0, 1, 2)
    for sx in (-3.5, 2.7): s.dot((sx, -5, hz-1.9), 'pink', 2, 1, 1)
    return s

def chick(step=0, face=90, sleep=0, big=1):
    s = Scene(); w = S(step); s.push((0, 0, 0), (0, 0, face))
    for sx, f in ((-1, w), (1, -w)):
        if not sleep: s.add(cap((0, 0, 2), (0, -.6, .6), .7), 'beak', (sx*1.3, -f*1.2, 0))
    z = 4.2-sleep*1.2+abs(w)*.8
    s.add(ball((3.3, 3.7, 3.1)), 'wheat', (0, .4, z)); s.add(ball((2.8, 2.7, 2.7)), 'wheat', (0, -1.9, z+3.3-sleep), k=.8)
    s.add(cap((0, -4, 0), (0, -5.6, -.4), .9, .4), 'beak', (0, 0, z+3-sleep)); s.add(cap((0, 3, 0), (0, 5, 1.6), 1.2, .6), 'straw', (0, 0, z))
    for sx in (-1, 1): s.add(ball((.8, 1.8, 1.4)), 'straw', (sx*3.2, .8, z))
    for sx in (-2.4, 1.6) if face == 0 else (2.4,): s.dot((sx, -3.1, z+3.8-sleep), 'eye', 0, 1, 1)
    return s

# ---------- 敵人：身體是最深的灰，眼睛是白的，在灰色的地上也認得出來 ----------
def soot(sq=0, air=0, eye=1, mad=0):
    s = Scene(); s.push((0, 0, air)); a, b = 1+sq*.32, 1-sq*.38
    s.add(ball((6.2*a, 5.4*a, 5.6*b)), 'soot', (0, 0, 5.6*b))
    for i in range(6): q = i*1.05+.3; s.add(cap((0, 0, 0), (np.cos(q)*3.6, np.sin(q)*3, 3.2+(i % 2)*1.6), 2.3, .5), 'soot', (np.cos(q)*3*a, np.sin(q)*2.4*a, 7*b), k=1)
    for sx in (-3.4, 1.6): s.dot((sx, -5.4, 6*b), 'eye', 3, 2, 2 if eye else 1); 
    if eye:
        for sx in (-2.8, 1.6): s.dot((sx, -5.4, 6*b-1), 'eye', 0, 1, 1)
    if mad: s.dot((-2, -5.4, 6*b-3.4), 'bone', 3, 4, 1)
    return s

def weasel(crouch=0, leap=0, step=0):
    """麥影：躲在麥子裡。面向右"""
    s = Scene(); w = S(step); s.push((0, 0, leap*3), (0, 0, 90))
    for y, f in ((-5, w), (6, -w)):
        for sx in (-1, 1): s.add(cap((0, 0, 4-crouch), (0, -f*2.5*sx-leap*(5 if y < 0 else -6), .9+leap*2), 1.5, 1.2), 'soot', (sx*2.5, y, 0))
    z = 6.4-crouch*2.6
    s.add(cap((0, -6, z+.6), (0, 7, z), 3.6, 3.9), 'soot'); s.add(cap((0, 9, z), (0, 17, z+3-leap*3), 2.5, 1.1), 'soot', k=1)
    hz = z+3.4-crouch*1.4; s.add(ball((3.6, 4.6, 3.3)), 'soot', (0, -9.5, hz), k=1); s.add(cap((0, -12, hz-.8), (0, -14.6, hz-1.2), 1.7, .9), 'soot', k=.6)
    for sx in (-1, 1): s.add(ball((1.1, .9, 1.9)), 'soot', (sx*2.4, -7.5, hz+3.2))
    for i in range(5): s.add(cap((0, 0, 0), (S(i*.21)*2, 3+i % 2, 5+i % 3), .9, .4), 'straw', (0, -6+i*3, z+3), lift=.05)
    s.dot((3, -11, hz+.9), 'eye', 3, 2, 2, False); s.dot((3, -12, hz+.1), 'eye', 0, 1, 1, False)
    return s

def crow(fly=None, dive=0, hop=0):
    s = Scene(); s.push((0, 0, 0), (0, 0, 90)).push((0, 0, 7), (dive*40, 0, 0)).push((0, 0, -7))
    if fly is None:
        for sx in (-1, 1): s.add(cap((0, 0, 3), (0, -.5, .8), .8), 'ink', (sx*1.6, 0, 0))
    s.add(ball((3.7, 5.6, 4)), 'soot', (0, .5, 7)); s.add(ball((3.2, 3.3, 3.2)), 'soot', (0, -4.2, 10.6), k=1); s.add(cap((0, -6.5, 10.2), (0, -11, 9.4), 1.4, .5), 'bone', lift=-.1)
    s.add(cap((0, 5, 6), (0, 10.5, 4.6), 2.2, 1.5), 'soot', k=.6)
    for sx in (-1, 1):
        if fly is None: s.add(ball((1.5, 5, 3.2)), 'ink', (sx*3.2, 1.4, 7), lift=-.05)
        else:
            a = S(fly)*46 if not dive else -18
            s.push((sx*2.6, 0, 8.6), (0, -sx*a, 0)); s.add(ball((7.4, 3.8, 1.4)), 'ink', (sx*7, .4, 0))
            for j in range(3): s.add(cap((sx*(6+j*3), 2, 0), (sx*(8+j*3), 6-j*1.4, 0), 1.4, .7), 'soot')
            s.pop()
    s.dot((2.6, -5, 11.8), 'eye', 3, 2, 2, False); s.dot((2.6, -6, 11.2), 'eye', 0, 1, 1, False)
    return s

def scare(awake=0, arm=0, lean=0, hop=0, hurt=0):
    """稻草人：睡著垂頭、醒來眼睛亮。arm -1 往後舉、1 掃過去"""
    s = Scene(); s.push((0, 0, hop)); s.add(cap((0, 0, 0), (0, 0, 15), 1.4), 'dwood'); s.push((0, 0, 9), (0, lean, 0))
    s.add(cone(5.6, 4, 11, .8), 'rust', (0, 0, 2), lift=-.08)
    for i in range(7): q = i*.9; s.add(cap((0, 0, 0), (np.cos(q)*1.6, np.sin(q)*1.4, -4), 1, .5), 'straw', (np.cos(q)*4.4, np.sin(q)*3.8, 3))
    s.push((0, 0, 11), (0, 0, arm*55))
    s.add(cap((-13, 0, 0), (13, 0, 0), 2.1), 'rust', lift=-.04)
    for sx in (-1, 1):
        for j in (-1, 0, 1): s.add(cap((sx*13, 0, 0), (sx*17, j*1.6, j*2), .8, .5), 'straw')
    if awake: s.add(cap((13, 0, 0), (21, 0, 9), .9), 'iron', lift=.06); s.add(cap((21, 0, 9), (27, 0, 6), 1.1, .5), 'iron', lift=.16)
    s.pop(); dz = 0 if awake else -1.6; s.push((0, -1 if awake else -2.6, 17+dz), (0 if awake else 26, 0, 0))
    s.add(ball((5.2, 4.9, 5)), 'straw'); s.add(cyl(8.2, 1.3, .5), 'dwood', (0, 0, 2.8)); s.add(cone(4.8, 2.2, 6.5, .6), 'dwood', (0, 0, 3)); s.add(torus(4.7, .8), 'rust', (0, 0, 3.8))
    for sx in (-3.2, 1.3):
        if awake and not hurt: s.dot((sx, -4.9, .6), 'eye', 0, 2, 2, False); s.dot((sx+.5, -4.9, .6), 'bone', 4, 1, 1, False)
        else: s.dot((sx, -4.9, .2), 'eye', 0, 2, 1, False)
    s.dot((-1.8, -4.9, -2), 'eye', 0, 4, 1, False)
    return s

def pump(roll=None, wake=0, dizzy=0, sq=0):
    s = Scene(); r = 8.2; s.push((0, 0, r*(1-sq*.2))); 
    if roll is not None: s.push((0, 0, 0), (0, roll*360, 0))
    for i in range(8): q = i*np.pi/4+.2; s.add(ball((4.6, 4.6, 7.4*(1-sq*.2))), 'pump', (np.cos(q)*4.4*(1+sq*.15), np.sin(q)*4.4, 0), k=.3)
    s.add(cap((0, 0, 6.5), (1.4, 0, 10), 1.5, 1), 'moss'); s.add(ball((3, 2, .8)), 'leaf', (-3.4, 0, 8))
    if wake or dizzy:
        for sx in (-5, 2):
            if dizzy: s.dot((sx, -8, 2), 'eye', 0, 3, 1, False)
            else: s.dot((sx, -8, 2.8), 'eye', 0, 3, 3, False); s.dot((sx+1, -8, 1.8), 'bone', 4, 1, 1, False)
        for x in (-4, -2, 0, 2): s.dot((x, -8, -2.4+(x % 4 == 0)*1.2), 'eye', 0, 2, 1, False)
    return s

def demo_hero():
    kw = dict(oy=26)
    return [render(hero(f, .25*i), 26, 31, **kw) for f in (0, 90, 180) for i in (0, 1)]+[render(person(f, k), 28, 36, oy=32) for k in ('granny', 'miller', 'kid') for f in (0, 90)]+[render(person(0, 'granny', act=1), 28, 36, oy=32), render(chick(), 18, 16), render(chick(0, 0), 18, 16), render(chick(0, 0, 1), 18, 16)]
def demo_foe():
    return [render(soot(), 22, 24, oy=20), render(soot(1), 24, 24, oy=20), render(soot(-.5, 6, 1, 1), 24, 30, oy=26), render(weasel(), 44, 24, oy=20), render(weasel(1), 44, 24, oy=20), render(weasel(0, 1), 48, 26, oy=22), render(crow(), 30, 26, oy=22), render(crow(.2), 36, 34, oy=28), render(crow(.7), 36, 34, oy=28), render(crow(0, 1), 36, 34, oy=28),
        render(scare(), 46, 48, oy=44), render(scare(1), 60, 52, oy=46), render(scare(1, -1), 60, 56, oy=46), render(scare(1, 1), 60, 52, oy=40), render(pump(), 28, 30, oy=26), render(pump(wake=1), 28, 30, oy=26), render(pump(.15), 28, 30, oy=26), render(pump(dizzy=1), 28, 30, oy=26)]
def demo_rooster():
    return [render(rooster(), 84, 74), render(rooster(.25, wing=1), 90, 74), render(rooster(peck=1), 90, 74), render(rooster(crow=1, wing=.5), 84, 78), render(rooster(side=False), 64, 74)]
