# 農場的牛：睡著的時候整隻堵在路上
import numpy as np
from sdf import *
from palette import RAMP
S = lambda t: np.sin(t*2*np.pi); ids = list(RAMP)
def hide(seed=0):   # 奶油色的毛，幾塊大斑
    def f(p, n):
        a = np.sin(p[:, 0]*.21+1.1+seed)+np.sin(p[:, 1]*.27+p[:, 0]*.07+seed*2)+np.sin(p[:, 2]*.3+p[:, 0]*.11+.6); m = a > .72
        return np.where(m, ids.index('rust'), ids.index('bone')), np.where(m, .02, .05)
    return f
def cow(step=None, sleep=0, breath=0, up=0, eat=0, blink=0):
    """側面朝左。sleep 趴著睡、up 嚇醒"""
    s = Scene(); s.push((0, 0, 0), (0, 0, -66)); w = 0 if step is None else S(step); z = 9.5 if sleep else 19+up*3
    if sleep:
        for sx in (-1, 1): s.add(cap((sx*8, -12, 3), (sx*11, -20, 2), 3, 2.3), hide(2), k=1); s.add(ball((2.4, 2.8, 2)), 'boot', (sx*11, -21.5, 2)); s.add(ball((5, 8, 5.4)), hide(1), (sx*9.5, 13, 5), k=1)
    else:
        for sx, sy, f in ((-1, -1, w), (1, -1, -w), (-1, 1, -w), (1, 1, w)):
            y = sy*12; s.add(cap((sx*6.4, y, z-3), (sx*6.6, y-f*4, 5), 3.5, 2.3), hide(2), k=1); s.add(cyl(2.6, 4, .6), 'boot', (sx*6.6, y-f*4.6, 2))
    b = 1+breath*.07; s.add(ball((12*b, 20, 11*b)), hide(), (0, 1, z)); s.add(ball((10.6, 9, 9.4)), hide(), (0, -11, z+1), k=4)
    if not sleep: s.add(ball((4.4, 4, 2.6)), 'pink', (0, 9, z-10.5), k=1)
    s.push((0, -21, 6.2) if sleep else (0, -21-eat*3, z+9+up*3-eat*15), ((8 if sleep else -6-up*14+eat*34), 0, 0))
    if not sleep: s.add(cap((0, 7, -5), (0, 1, 0), 7, 5.4), hide(), k=3)
    s.add(ball((6.4, 7.6, 6)), hide(3), k=2); s.add(ball((5.2, 4.2, 4.2)), 'pink', (0, -7, -1.9), k=1, lift=.04)
    for sx in (-1, 1):
        s.add(ball((4.6, 1.6, 2.4)), 'rust', (sx*8.4, 1, 2.6+up*1.5-sleep), (0, sx*(22-up*40), 0)); s.add(cap((sx*3.6, .6, 5), (sx*6, 0, 9), 1.5, .6), 'straw')
        s.dot((sx*1.9-.4, -11, -1.4), 'ink', 1, 1, 1)
        if sleep or blink: s.dot((sx*4.2-1, -5.6, 1.6), 'eye', 0, 3, 1)
        else:
            s.dot((sx*4-1, -6, 2), 'eye', 0, 2, 3)
            if up: s.dot((sx*4-1, -6, 3), 'white', 4, 1, 1)
    s.add(ball((2.4, 1.6, 2.2)), 'glow' if 0 else 'wheat', (0, -1.6, -7.6)); s.pop()
    s.add(cap((0, 20, z+4), (3, 23, z-5 if not sleep else 3), 1.1, .9), hide(2)); s.add(ball((1.8, 1.8, 2.6)), 'rust', (3, 23.4, z-7 if not sleep else 2.4))
    return s
