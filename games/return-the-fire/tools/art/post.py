"""斷橋郵站：大飛蛾、紙燈籠鬼、大郵戳、紙鶴、抬橋板的小蛾、郵站的人和東西"""
from ferry import *
def dots(ramp, r2, seed=0):   # 翅膀上的鱗粉和眼紋
    return pat(ramp, lambda p, n: .16*(hsh(np.floor(p[:, 0]/2.4)+seed, np.floor(p[:, 2]/2.4)) > .74)-.14*(hsh(np.floor(p[:, 0]/3)+seed, np.floor(p[:, 2]/3.2)+7) > .84))
def moth(wing=0, low=0, dive=0, hurt=0, blink=0, sit=0, glow=1, puff=0):
    """掛號：戴郵差帽、抱著信的大飛蛾。wing -1 收到下面、1 舉高"""
    s = Scene(); z = 15-low*4-sit*6; s.push((0, 0, z), (dive*24, 0, 0)); a = (34*wing if not sit else -46)-dive*22
    for sx in (-1, 1):
        s.push((sx*5, 3, 8), (0, -sx*a, 0)); s.push((0, 0, 0), (0, 0, -sx*(8+dive*30)))
        s.add(ball((16, 1.7, 11)), dots('bone', 0, 3), (sx*16, 1, 5), (0, -sx*18, 0)); s.add(ball((10, 1.8, 9)), dots('straw', 0, 5), (sx*12, 2, -8), (0, sx*24, 0))
        s.add(ball((5, 2.1, 5)), 'rust', (sx*20, 0, 7), lift=.05); s.add(ball((2.8, 2.5, 2.8)), 'glow' if glow else 'soot', (sx*20, -.4, 7), lift=.1); s.add(ball((3.2, 2.2, 3.2)), 'roof2', (sx*14, 1.2, -9))
        s.add(cap((sx*3, 0, 12), (sx*28, .6, 13), 1.1, .7), 'dwood'); s.pop(); s.pop()
    s.add(ball((7, 6.4, 11)), fuzzy('feather', .3, 2.4), (0, 1, 1)); s.add(ball((5.6, 5.2, 8)), pat('rust', lambda p, n: -.24*(frac(p[:, 2]/3.4) < .3)), (0, 2.4, -9), (12, 0, 0), k=2)
    s.add(ball((8.4, 6.6, 4.4)), fuzzy('bone', .4, 2), (0, -.6, 8), k=2)   # 毛圍脖
    for sx in (-1, 1): s.add(cap((sx*5, -3, 3), (sx*3.6, -8.6, -1.4), 1.3, 1), 'dwood'); s.add(cap((sx*4, -2, -5), (sx*6, -6, -11+sit*3), 1.1, .7), 'dwood')
    s.push((0, -1.6, 15), (-low*10+hurt*-12, 0, 0)); s.add(ball((6.8, 6, 5.8)), fuzzy('feather', .22, 2))
    for sx in (-1, 1):
        s.add(ball((2.9, 2.2, 3.3)), 'ink', (sx*3.4, -4.6, .4)); 
        if blink or hurt: s.dot((sx*3.4-1.6, -6.9, .2), 'bone', 2, 4, 1)
        else: s.dot((sx*3.4-.9, -6.9, 1.4), 'eye', 3, 2, 2)
        for i in range(5): t = i/4; s.add(cap((sx*(2+t*7), -1, 4+t*8), (sx*(4.6+t*8.6), -1.6, 4.4+t*6.4), .8, .5), 'wheat')
        s.add(cap((sx*2, -1, 4), (sx*9.6, -1, 12.6), .8, .6), 'wood')
    s.add(cyl(6.4, 3, .8), 'scarf', (0, .4, 5.4)); s.add(ball((7, 6.4, 2)), 'scarf', (0, .6, 7)); s.add(ball((5.8, 3.4, .9)), 'ink', (0, -5, 4)); s.add(ball(1.3), 'beak', (0, -6.2, 6), lift=.1); s.pop()
    s.add(box((9, 1.2, 6.2), .3), 'white', (0, -9.2, -1.6), (-16, 0, 6)); s.add(ball((1.5, .9, 1.5)), 'comb', (.6, -10.2, -1.8))   # 那封信
    if glow: s.add(ball((4, 2.6, 4)), 'glow', (0, -7.4, 4.4), k=.6, lift=.16)
    if puff: s.add(ball((3.4, 2.4, 2)), 'ink', (0, -8, 13), lift=-.1)
    s.pop(); return s
def lant(t=0, aim=0, hurt=0, out=0):
    """紙燈籠鬼：一盞自己飄的燈籠，生氣的臉"""
    s = Scene(); q = S(t); z = 13+q; m = 'soot' if out else 'glow'
    s.add(ball((7.4, 6.6, 8)), pat(m, lambda p, n: -.26*(frac(p[:, 2]/2.7) < .24)), (0, 0, z), lift=.06); s.add(cyl(4, 1.8, .4), 'dwood', (0, 0, z+7.8)); s.add(cyl(4, 1.8, .4), 'dwood', (0, 0, z-7.8)); s.add(torus(2.6, .5), 'dwood', (0, 0, z+10.4), (90, 0, 0))
    for i in (-2, 0, 2): s.add(cap((i, 0, z-8.4), (i*1.5+S(t+.2+i*.1)*1.3, 0, z-13), .7, .4), 'scarf')
    for sx in (-1, 1):
        s.add(cap((sx*6.6, -1, z-1), (sx*(9.6+aim), -3, z+(3 if aim else -3)+q), 1, .9), 'dwood')
        if hurt: s.dot((sx*2.8-1, -6.6, z+1.6), 'ink', 0, 2, 1)
        else: s.dot((sx*2.8-.8, -6.6, z+1.8), 'ink', 0, 2, 2); s.dot((sx*3.4-1, -6.4, z+3.6), 'ink', 0, 2, 1)
    s.add(ball((2.6 if aim else 1.8, 1.2, 1.9 if aim else .7)), 'ink', (0, -6.4, z-2.6)); return s
def stamp(step=0, up=0, stuck=0, hurt=0, low=0):
    """大郵戳：木柄、橡皮底，兩隻短腿"""
    s = Scene(); w = S(step); b = up*3-low*2.4-stuck*2; s.push((0, 0, b), (0, w*6 if not stuck else 7, 0))
    if not stuck:
        for sx in (-1, 1): s.add(cap((sx*4.6, 0, 6), (sx*5, -1-sx*w*3, 1.4+up*1.6), 2, 2.3), 'boot')
    s.add(box((21, 15, 8), 1), planks('wood', 5), (0, 0, 9)); s.add(box((21.6, 15.6, 2.6), .6), 'comb', (0, 0, 4.4)); s.add(cone(6, 3, 5, .6), 'dwood', (0, 0, 12.6)); s.add(cap((0, 0, 17), (0, 0, 24), 3, 2.8), 'dwood'); s.add(ball((6, 6, 5.2)), 'wood', (0, 0, 27))
    for sx in (-1, 1):
        s.add(ball((2.5, 1.2, 2.3)), 'white', (sx*5, -7.4, 9.6), lift=.1)
        if hurt or stuck: s.dot((sx*5-1, -8.8, 9.4), 'eye', 0, 3, 1)
        else: s.dot((sx*5-.6, -8.8, 10), 'eye', 0, 2, 2); s.add(cap((sx*2.6, -8, 11.6), (sx*7, -8, 13), .7, .6), 'ink')
    s.pop(); return s
def crane(wing=0, flat=0, fold=0, dive=0, rest=0):
    """紙鶴。平常攤在地上，像一封信"""
    s = Scene()
    if flat: s.add(box((13, 9, 1.1), .3), 'white', (0, 0, .8), (0, 0, 9)); s.add(box((3, 2.6, 1.4), .2), 'comb', (3.6, 2.2, 1), (0, 0, 9)); s.add(box((6, .9, 1.3), .1), 'bone', (-1.5, -1.6, 1), (0, 0, 9)); return s
    z = 9-rest*5; s.push((0, 0, z), (0, dive*30, 0)); w = wing*34-rest*14-fold*40
    s.add(cone(4.6, .6, 9, .3), 'white', (-4, 0, 0), (0, 90, 0)); s.add(cap((3, 0, 1), (10, 0, 8-dive*7), 1.4, .8), 'white'); s.add(cap((10, 0, 8-dive*7), (14, 0, 6-dive*7), 1, .3), 'bone'); s.add(cap((-3, 0, 1), (-12, 0, 7), 1.5, .3), 'bone')
    for sy in (-1, 1): s.push((0, sy*1.6, 1), (sy*w, 0, 0)); s.add(cap((1, 0, 0), (-3, sy*15, 1), 3.6, .3), 'white'); s.add(cap((-2, 0, 0), (-6, sy*9, 0), 2.6, .3), 'bone'); s.add(ball((1.7, 1.7, 2)), 'comb', (0, sy*3.4, 2.2)); s.pop()
    s.dot((10, -1.4, 8.4-dive*7), 'ink', 0, 1, 1); s.pop(); return s
def wee(w=0):   # 抬木板的小蛾
    s = Scene(); a = 30*w; s.push((0, 0, 9))
    for sx in (-1, 1): s.add(ball((6, 1, 4)), 'bone', (sx*6, 1, 2), (0, -sx*(a+14), 0)); s.add(ball((3.4, 1, 3)), 'straw', (sx*4.4, 1.4, -2), (0, sx*18, 0))
    s.add(ball((2.4, 2.2, 4)), fuzzy('feather', .3, 2), (0, 0, 0)); s.add(ball(2.2), 'feather', (0, -.6, 4)); s.add(cap((.8, -1, 5.6), (3, -1, 8.6), .5, .4), 'wood'); s.add(cap((-.8, -1, 5.6), (-3, -1, 8.6), .5, .4), 'wood')
    for sx in (-1, 1): s.dot((sx*1.1-.4, -2.6, 4.2), 'eye', 0, 1, 1)
    s.pop(); return s
def staff(face=0, kind='chop', step=None, act=0, sit=0, blink=0):
    """chop 戳叔（站長）、song 阿送（郵差）、yun 雲奶奶"""
    s = Scene(); w = 0 if step is None else S(step); b = (0 if step is None else abs(w))-sit*3
    dr, r, hz = dict(chop=('roof2', 6.2, 17), song=('cloak', 4.4, 16), yun=('pink', 5.4, 14))[kind]; s.push((0, 0, 0), (0, 0, face))
    for sx, f in ((-1, w), (1, -w)): s.add(cap((0, 0, 3.4), (0, -.7, 1.4), 1.6, 1.9), 'boot', (sx*2.3, -f*2.4-sit*2, max(0, f)*1.5))
    s.push((0, 0, b)); bh = hz-5; s.add(cone(r+.8, r-1.4, bh-3, .8), dr, (0, .2, 3.2)); s.add(ball((r-.5, r-1.1, 3.6)), dr, (0, 0, bh-.8), k=2)
    if kind == 'chop':
        for q in (6, 9): s.add(ball(.9), 'beak', (0, -r+.6, q), lift=.1)
    if kind == 'song': s.add(cap((-3.4, -3.4, bh+1), (3.6, -3.6, 5.4), .9), 'dwood'); s.add(box((7, 4, 6), .8), 'rust', (5, -1.4, 5.6)); s.add(box((3.4, 1, 2.6), .2), 'white', (5, -3.2, 9), (0, 10, 0))
    if kind == 'yun': s.add(cone(r+.4, r-2, 5, .8), 'feather', (0, 0, bh-3.4)); s.add(box((6, 1.4, 6), .5), 'white', (0, -r+.2, 6))
    for sx in (-1, 1):
        sh = (sx*(r-1.2), 0, bh-.6); h = (sx*(r+.2), -1.5+sx*w*1.6, bh-5) if not act else (sx*(r-1.6), -5.6, bh-4+act*5*(1 if sx > 0 else .3)); s.add(cap(sh, h, 1.5, 1.6), dr, lift=.05); s.add(ball(1.6), 'skin', h)
        if kind == 'chop' and sx > 0: s.add(cap((h[0], h[1]-1, h[2]-3), (h[0], h[1]-1, h[2]+2), 1.1, 1.5), 'wood'); s.add(box((5, 4, 2), .4), 'comb', (h[0], h[1]-1, h[2]-4))
    s.add(ball((5.2, 4.9, 4.8)), 'skin', (0, -.4, hz), lift=.04)
    if kind == 'chop': s.add(ball((5.4, 4.9, 4)), 'soot', (0, 1, hz+.7)); s.add(cyl(5.2, 3, .6), 'roof2', (0, .4, hz+4)); s.add(ball((4.6, 2.8, .8)), 'ink', (0, -4.4, hz+2.9)); s.add(ball(1), 'beak', (0, -5, hz+4.4), lift=.1); s.add(cap((-3.4, 0, 0), (3.4, 0, 0), 1.5, 1.2), 'soot', (0, -4.9, hz-2.4))
    elif kind == 'song': s.add(ball((5.5, 5, 4.4)), 'dwood', (0, 1, hz+.8)); s.add(cap((-2.6, 0, 0), (2.6, 0, 0), 1.2, .9), 'dwood', (0, -4.6, hz+2)); s.add(cyl(5.2, 2.6, .6), 'cloak', (0, .6, hz+4)); s.add(ball((4.6, 2.8, .8)), 'ink', (0, -4.2, hz+3)); s.add(cap((-4, -1, hz-4.6), (4, -1, hz-4.6), 1.7), 'scarf')
    else: s.add(ball((5.5, 5, 4.6)), 'bone', (0, 1, hz+.8)); s.add(ball(3), 'bone', (0, 1.6, hz+5.6)); s.add(cap((-3, 0, 0), (3, 0, 0), 1.2, .9), 'bone', (0, -4.4, hz+2.4))
    for sx in (-2.2, 1.5):
        if blink: s.dot((sx-.4, -5.6, hz-.5), 'eye', 0, 2, 1)
        else: s.dot((sx, -5.6, hz), 'eye', 0, 1, 2)
    for sx in (-3.5, 2.7): s.dot((sx, -5, hz-1.9), 'pink', 2, 1, 1)
    return s
# ---------- 東西 ----------
def office(lit=0):   # 郵站：石牆、大屋頂、屋頂上一座放蛾的小塔
    s = Scene(); W, D, H = 66, 32, 27; s.push((0, D/2, 0)); s.add(box((W+4, D+4, 4), .5), bricks('stone', 8, 4), (0, 0, 2)); s.add(box((W, D, H), .6), bricks('plaster', 9, 5), (0, 0, H/2), lift=.02)
    for x in (-W/2, W/2): s.add(box((4, D+2, H), .5), 'dwood', (x, 0, H/2))
    s.add(roof(W+12, D+14, 22), shingle('roof'), (0, 0, H-2)); s.add(box((W+13, 3, 2.6), .4), 'dwood', (0, 0, H+19))
    s.push((16, 0, H+17)); s.add(box((15, 13, 15), .5), planks('dwood', 4), (0, 0, 7)); s.add(box((8, 3, 8), .6), 'glow' if lit else 'soot', (0, -6, 8), lift=.1); s.add(cone(13, .5, 11, .4), shingle('roof'), (0, 0, 14)); s.pop()
    door(s, (-15, -D/2, 0), 13, 18, 'scarf'); window(s, (6, -D/2, 14), lit); window(s, (22, -D/2, 14), lit); s.add(box((18, 2, 6), .5), 'scarf', (-15, -D/2-1, 23.4)); s.add(box((8, 1.2, 4), .2), 'white', (-15, -D/2-2.2, 23.4)); s.pop(); return s
def hut(lit=0):   # 雲奶奶的小屋
    s = Scene(); W, D, H = 40, 26, 20; s.push((0, D/2, 0)); s.add(box((W, D, H), .6), planks('wood', 5), (0, 0, H/2)); s.add(roof(W+12, D+12, 19), pat('straw', lambda p, n: -.22*(frac(p[:, 2]/4.4) < .3)), (0, 0, H-2)); s.add(box((W+12, 3, 2.4), .4), 'dwood', (0, 0, H+16)); s.add(box((6, 6, 12), .5), bricks('stone', 5, 4), (-12, 3, H+14))
    door(s, (-7, -D/2, 0), 11, 16, 'roof2'); window(s, (10, -D/2, 12), lit); s.pop(); return s
def sig(o=1):   # 號誌燈：高高的鐵柱，燈面朝前朝上，前面一片會翻的蓋子。o 1 開、.5 一半、0 關
    s = Scene(); s.add(cyl(4, 3, .5), 'stone', (0, 0, 1.5)); s.add(cyl(1.7, 24, .3), 'iron', (0, 0, 13)); s.push((0, 0, 29), (-34, 0, 0))
    s.add(cyl(8, 6, .8), 'iron', (0, 1, 0), (90, 0, 0)); s.add(torus(6.8, 1.3), 'scarf', (0, -3, 0), (90, 0, 0))
    if o: s.add(ball((5.6, 2.4, 5.6)), 'glow', (0, -2.4, 0), lift=.2)
    if o < 1: s.add(box((12, 1.6, 11.4 if not o else 5), .6), planks('dwood', 4), (0, -5, 0 if not o else 3.4)); s.add(ball((1.5, 1, 1.5)), 'comb', (0, -6, 0 if not o else 3.4), lift=.1)
    else: s.add(box((12, 6, 1.6), .5), 'dwood', (0, -3.6, 8), (-24, 0, 0))
    s.pop(); s.add(cap((8, -2, 29), (8.4, -3, 16), .6), 'beak'); s.add(ball(1.5), 'comb', (8.4, -3, 15)); return s
def mailbox():
    s = Scene(); s.add(cyl(4.6, 15, .6), 'scarf', (0, 0, 8)); s.add(ball((5, 5, 3)), 'scarf', (0, 0, 15.4)); s.add(cyl(5, 1.6, .3), 'ink', (0, 0, 1)); s.add(box((5.4, 2, 1.4), .2), 'ink', (0, -4.2, 12.4)); s.add(box((4.2, 1.2, 3), .2), 'white', (0, -4.5, 7.6)); return s
def parcels(k=0):
    s = Scene(); 
    for x, y, z, q, m in (((-6, 1, 5, 10, 'wood'), (5, 0, 4, 8, 'straw'), (-4, 1, 13, 7, 'rust')) if not k else ((-7, 0, 4, 8, 'straw'), (3, 1, 6, 12, 'wood'), (4, 1, 15, 6, 'straw'), (11, -2, 3, 6, 'rust'))): s.add(box((q, q*.8, q*.9), .4), m, (x, y, z)); s.add(box((1.3, q*.84, q*.94), .1), 'bone', (x, y, z)); s.add(box((q*1.03, 1.3, q*.94), .1), 'bone', (x, y, z))
    return s
def heap():   # 一堆沒送出去的信
    s = Scene(); g = np.random.default_rng(5); s.add(ball((14, 8, 5)), 'bone', (0, 0, 1))
    for i in range(30): a = g.uniform(0, 6.3); q = g.uniform(0, 1); s.add(box((6, 4, .8), .1), 'white' if i % 4 else 'feather', (np.cos(a)*13*q, np.sin(a)*7*q, 1.4+5*(1-q*q)+g.uniform(0, .8)), (g.uniform(-22, 22), g.uniform(-22, 22), g.uniform(0, 180))); 
    for i in range(5): a = i*1.3; s.add(ball((1, 1, .8)), 'comb', (np.cos(a)*8, np.sin(a)*4-1, 5.4)) 
    return s
def pine(k=0):
    s = Scene(); s.add(cyl(2.4, 12, .4), 'dwood', (0, 0, 6)); 
    for i, (r, z) in enumerate(((13, 8), (10.6, 18), (8, 28), (5, 38))): s.add(cone(r-k*1.4, 1.4, 15, .8), fuzzy('leaf', .36, 2.6), (0, 0, z-k*2), k=1)
    return s
def clock():   # 停掉的站鐘
    s = Scene(); s.add(cyl(2, 28, .4), 'iron', (0, 0, 14)); s.add(cyl(4, 3, .5), 'stone', (0, 0, 1.5)); s.push((0, 0, 34), (-30, 0, 0)); s.add(cyl(8.4, 4.4, .6), 'dwood', (0, 0, 0), (90, 0, 0)); s.add(cyl(6.8, 5.4, .4), 'white', (0, -.4, 0), (90, 0, 0))
    s.add(cap((0, -3.4, 0), (0, -3.4, 5), .7, .5), 'ink'); s.add(cap((0, -3.4, 0), (3.4, -3.4, -1.4), .7, .5), 'ink'); s.pop(); s.add(ball(1.6), 'beak', (0, 2, 42)); return s
def lift():   # 小蛾抬著的橋板
    s = Scene()
    for i in range(6): s.add(box((7, 32-(i*5 % 4), 3), .5), planks('wood' if i % 2 else 'dwood', 9, 1), (-19+i*7.6, 0, 1.5))
    for y in (-11, 11): s.add(box((46, 2.6, 1.6), .3), 'straw', (0, y, 3.6))
    for x in (-21, 21):
        for y in (-14, 14): s.add(cap((x, y, 3), (x*1.04, y, 15), .5), 'straw')
    return s
def winch():
    s = Scene()
    for x in (-6, 6): s.add(box((2.6, 4, 15), .4), 'dwood', (x, 0, 7.5))
    s.add(cyl(4, 11, .4), pat('straw', lambda p, n: -.2*(frac(p[:, 2]/2) < .4)), (0, 0, 11), (0, 90, 0)); s.add(cap((8, -1, 11), (11, -1, 15), .8), 'iron'); return s
