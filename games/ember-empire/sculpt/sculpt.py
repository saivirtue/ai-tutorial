"""python sculpt.py orc shield [輸出資料夾]　需要：pip install bpy scikit-image pillow
族：orc、bone；兵種：shield bow axe snuff work hero。沒寫兵種就全部做。頭目由 boss.py 做，這裡的 hero 只提供武器和旗子。一隻約一分鐘。"""
import sys, numpy as np
from clay import *
BONES = ['hips', 'spine', 'chest', 'head', 'upperarml', 'lowerarml', 'handl', 'upperarmr', 'lowerarmr', 'handr', 'upperlegl', 'lowerlegl', 'footl', 'upperlegr', 'lowerlegr', 'footr', 'hold', 'off']
SIDES = ((1, 'l'), (-1, 'r'))
BLUE, CREAM, GOLD, RED, CYAN, IRON, WOOD = 0x3f7fe8, 0xf2ead2, 0xeab24a, 0xd8302a, 0x46d4f0, 0x6d7a90, 0x7a4e2c # 兵種的代表色跟介面徽章一樣
JOBS = ['shield', 'bow', 'axe', 'snuff', 'work', 'hero']
def m(s, *p): return (s * p[0], *p[1:])
def band(y, rx, rz, h, r=.02):
    def f(p): q = np.hypot(p[:, 0] / rx, p[:, 2] / rz); a = (q - 1) * min(rx, rz); b = np.abs(p[:, 1] - y) - h; return np.hypot(np.maximum(a + r, 0), np.maximum(b + r, 0)) + np.minimum(np.maximum(a, b) + r, 0) - r
    return f
def strap(body, n, o, w, t=.02): n = A(*n) / np.linalg.norm(n); return lambda p: np.maximum(body.dist(p) - t, np.abs(p @ n - o) - w)
def both(*L): return lambda p: np.maximum.reduce([f(p) for f in L])
def above(y): return lambda p: y - p[:, 1]
def half(n, o): n = A(*n) / np.linalg.norm(n); return lambda p: p @ n - o # 留下 n 反方向那一半
def dome(c, r, lip=.02): return both(ell(c, r), above(c[1] - lip))
def planks(f=60, a=.86, b=.14): return lambda p, c: c * (a + b * np.sin(p[:, 0] * f) * np.sin(p[:, 2] * f))[:, None]
def part(name, L, h, n, pad=.05): # 自己量範圍
    g = np.stack(np.meshgrid(np.arange(-1.9, 1.95, .05), np.arange(-1.2, 3.9, .05), np.arange(-1.2, 1.25, .05), indexing='ij'), -1).reshape(-1, 3).astype(F); q = g[chunks(lambda p: field(L, p), g) < .06]; return (name, L, tuple(q.min(0) - pad), tuple(q.max(0) + pad), h, n, None)

# ---------- 手上的東西：y 是往外指的方向 ----------
def haft(y0, y1, r=.045, col=0x6e4426): return Lump('haft', .02, col, paint=lambda p, c: c * np.where((np.sin((p[:, 1] + p[:, 0] * .5) * 60) > .2) & (p[:, 1] < .25), .62, 1)[:, None]).add('hold', curve([(0, y0, 0), (0, y1, 0)], r))
def axe():
    Y, R = 1.02, .56
    def blade(p):
        x, y = np.abs(p[:, 0]), p[:, 1] - Y; a = np.hypot(x - .16, y) - R; c = np.minimum(np.hypot(x - .02, y - .66), np.hypot(x - .02, y + .66)) - .47; return np.maximum(np.maximum(a, -c), np.abs(p[:, 2]) - np.clip(-a * .22, .014, .06)) * .9
    def paint(p, c): x, y = np.abs(p[:, 0]), p[:, 1] - Y; a = np.hypot(x - .16, y) - R; k = np.clip((a + .15) / .012, 0, 1)[:, None]; c = c * (1 - k) + A(.86, .89, .94) * k; return np.where((np.abs(a + .2) < .014)[:, None], A(.95, .74, .32), c)
    G = Lump('gold', .02, GOLD, edge=.7, glow=.15).add('hold', ell((0, -.66, 0), (.075, .075, .075))).add('hold', curve([(0, .8, 0), (0, 1.24, 0)], .085)).add('hold', curve([(0, 1.24, 0), (0, 1.56, 0)], [.075, .008]))
    return [Lump('blade', .02, RED, paint=paint, edge=.6, glow=.22).add('hold', blade), haft(-.62, 1.42), G]
def shield(orc): # 面朝 +z
    def out(p): x, y = np.abs(p[:, 0]), p[:, 1]; return np.maximum(np.maximum(x - .5, y - .56 + x * .16), (x * .78 + (-y) * .62) - .46) if not orc else np.hypot(x, y) - .57
    bow_ = lambda p: np.abs(p[:, 2] + (p[:, 0] ** 2) * .28 + p[:, 1] ** 2 * .1)
    def paint(p, c):
        d = out(p); x, y = np.abs(p[:, 0]), p[:, 1]; k = (d > -.085) if not orc else (d > -.085) | (np.abs(d + .27) < .02); cr = ((x < .05) | (np.abs(y - .1) < .05)) & (p[:, 2] > -.5) if not orc else (np.abs(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 2.5)) < .17) & (d < -.27); return np.where((k | cr)[:, None], A(*hexc(CREAM)), c)
    L = [Lump('face', .02, BLUE, paint=paint, edge=.6, glow=.24).add('off', lambda p: np.maximum(out(p), bow_(p) - .035) * .85)]; G = Lump('gold', .015, GOLD, edge=.7, glow=.2).add('off', ell((0, .1 if not orc else 0, .05), (.13, .13, .09))); L.append(G)
    if orc:
        T = Lump('tusk', .02, 0xfff1d0, glow=.15).add('off', curve([(0, 0, .1), (0, 0, .3)], [.06, .006])); L.append(T)
        for i in range(8): a = i / 8 * 6.283; T.add('off', curve([(np.cos(a) * .53, np.sin(a) * .53, -.06), (np.cos(a) * .7, np.sin(a) * .7, -.04)], [.055, .006]))
    return L
def club(): # 獸人盾兵的狼牙棒
    T = Lump('tusk', .01, 0xfff1d0, edge=.5, glow=.15); W = Lump('wood', .05, WOOD, paint=planks()).add('hold', curve([(0, -.2, 0), (0, .3, 0), (0, .62, 0), (0, .85, 0)], [.045, .06, .14, .13]))
    for i in range(12): a, y = i * 2.4, .5 + i * .032; T.add('hold', curve([(np.cos(a) * .11, y, np.sin(a) * .11), (np.cos(a) * .24, y + .03, np.sin(a) * .24)], [.038, .005]))
    return [W, T, Lump('iron', .01, IRON, edge=.7).add('hold', ring((0, .4, 0), .1, .03)).add('hold', ell((0, -.22, 0), (.06, .06, .06)))]
def sword(): # 骷髏盾兵的老劍
    def blade(p): y = np.clip((p[:, 1] - .14) / .86, 0, 1); w = .07 + .035 * y; w = np.where(p[:, 1] > .84, np.maximum(w * (1.02 - p[:, 1]) / .18, .006), w); x = np.abs(p[:, 0]); return np.maximum(np.maximum(x - w, np.abs(p[:, 2]) - .032 * (1 - .55 * x / np.maximum(w, .01))), np.maximum(.1 - p[:, 1], p[:, 1] - 1.02)) * .9
    B = Lump('blade', .01, 0xc9d4e2, edge=.8, glow=.14, paint=lambda p, c: c * (.92 + .1 * noise(p, 22))[:, None]).add('hold', blade)
    for x, y in ((.1, .46), (-.1, .7)): B.cut(ell((x, y, 0), (.03, .035, .1)), .008)
    return [B, haft(-.18, .12, .034), Lump('gold', .01, 0xc99a44, edge=.7, glow=.12).add('hold', box((0, .12, 0), (.17, .03, .04), .02)).add('hold', ell((0, -.2, 0), (.05, .05, .05)))]
def crossbow(): # y 往前、-z 朝上
    W = Lump('wood', .03, WOOD, paint=planks()).add('hold', box((0, .3, 0), (.055, .6, .06), .025)).add('hold', box((0, -.33, .05), (.06, .18, .1), .04)); L = Lump('limb', .03, 0xf0b52e, edge=.6, glow=.24)
    S = Lump('string', .005, 0xfff3dc, glow=.25); I = Lump('steel', .01, 0xdfe4ec, edge=.6, glow=.2).add('hold', curve([(0, .15, -.085), (0, 1.05, -.085)], .034)).add('hold', curve([(0, 1.02, -.085), (0, 1.34, -.085)], [.11, .005]))
    for s, _ in SIDES: L.add('hold', curve([(0, .78, -.02), m(s, .3, .88, -.02), m(s, .62, .8, -.02), m(s, .9, .52, -.02)], [.12, .125, .105, .05])); S.add('hold', curve([m(s, .88, .53, -.03), (0, .18, -.07)], .024))
    return [W, L, S, I]
def scythe():
    def blade(p): x, y = p[:, 0], p[:, 1]; a = np.hypot(x + .12, y - .86) - .84; b = np.hypot(x + .02, y - .55) - .86; d = np.maximum(a, -b); return np.maximum(np.maximum(d, x - .08), np.abs(p[:, 2]) - np.clip(-a * .25, .012, .035)) * .8
    B = Lump('blade', .01, 0x7df0a0, glow=.7, edge=.5, paint=lambda p, c: np.where((np.hypot(p[:, 0] + .12, p[:, 1] - .86) > .77)[:, None], A(.9, 1, .9), c)).add('hold', blade)
    H = Lump('bone', .02, 0xeadfc0, glow=.12, paint=lambda p, c: c * (.93 + .08 * np.sin(p[:, 1] * 40))[:, None]).add('hold', curve([(0, -.95, 0), (.03, -.2, 0), (-.02, .7, 0), (0, 1.58, 0)], [.045, .042, .046, .06]))
    G = Lump('gold', .01, GOLD, glow=.15, edge=.7).add('hold', ell((0, -.98, 0), (.07, .09, .07))).add('hold', curve([(0, 1.45, 0), (0, 1.68, 0)], .085))
    return [B, H, G]
def hammer():
    I = Lump('steel', .02, 0xaab4c4, edge=.8, glow=.12).add('hold', box((0, 1.02, 0), (.5, .26, .26), .05)); R = Lump('red', .01, RED, edge=.6, glow=.2)
    for s in (1, -1): R.add('hold', box((s * .33, 1.02, 0), (.07, .285, .285), .03)); I.add('hold', box((s * .52, 1.02, 0), (.06, .21, .21), .04), .03)
    G = Lump('gold', .01, GOLD, glow=.18, edge=.7).add('hold', ell((0, 1.02, .26), (.15, .15, .05))).add('hold', ell((0, 1.02, -.26), (.15, .15, .05))).add('hold', ell((0, -.68, 0), (.085, .085, .085))).add('hold', curve([(0, 1.25, 0), (0, 1.5, 0)], [.1, .01]))
    return [I, R, haft(-.65, 1.0, .055), G]
def yoke(y, w, z=-.06): # 扁擔挑兩桶水
    W = Lump('wood', .02, WOOD, paint=planks()).add('chest', curve([(-w - .12, y - .03, z), (0, y + .05, z), (w + .12, y - .03, z)], [.035, .05, .035])); S = Lump('steel', .01, 0xdfe4ec, edge=.6, glow=.12); Q = Lump('water', .01, CYAN, glow=.55, edge=.2, paint=lambda p, c: c * (.9 + .16 * np.sin(np.hypot(np.abs(p[:, 0]) - w, p[:, 2] - z) * 60))[:, None])
    for s in (1, -1):
        b = lambda p, s=s: np.maximum(np.hypot(p[:, 0] - s * w, p[:, 2] - z) - (.22 + .16 * (p[:, 1] - y + .62)), np.abs(p[:, 1] - y + .46) - .17) * .95; W.add('chest', b, .005); Q.add('chest', ell((s * w, y - .29, z), (.235, .04, .235)))
        S.add('chest', ring((s * w, y - .31, z), .27, .026)).add('chest', ring((s * w, y - .53, z), .238, .02))
        for q in (1, -1): S.add('chest', curve([(s * w + q * .25, y - .3, z), (s * w, y - .03, z)], .012))
    return [W, S, Q]
def quiver(c, col, feather): # 背上的箭筒
    x, y, z = c; L = Lump('leather', .015, 0x6b4128, edge=.5).add('chest', curve([(x - .14, y - .25, z), (x + .1, y + .22, z)], [.085, .105])); G = Lump('gold', .01, GOLD, edge=.6).add('chest', ring((x + .1, y + .21, z), .1, .02, rot(0, 0, -.47))); f = Lump('feather', .01, feather, glow=.2)
    for i, (a, b) in enumerate(((-.05, 0), (.03, .04), (.03, -.05), (-.01, -.01))): f.add('chest', curve([(x + .13 + a, y + .24, z + b), (x + .2 + a, y + .42 + i * .02, z + b)], [.018, .04]))
    return [L, G, f]

# ---------- 獸人 ----------
def orc(job):
    hero, work = job == 'hero', job == 'work'
    def skinpaint(p, c):
        k = np.clip((p[:, 2] - .02) * 3, 0, 1) * (np.abs(p[:, 0]) < .4); c = c * (1 + .13 * k)[:, None]; face = (p[:, 1] > 1.55) & (p[:, 1] < 1.93) & (p[:, 2] > .1); pink = A(.9, .22, .5)
        if job == 'axe': c = np.where(((np.abs(p[:, 0] - .13 - (p[:, 1] - 1.7) * .12) < .035) & face)[:, None], pink, c)
        if hero: c = np.where(((np.abs(np.abs(p[:, 0]) - .125 - (p[:, 1] - 1.7) * .1) < .03) & face)[:, None], pink, c)
        if job in ('shield', 'bow'): c = np.where(((np.abs(p[:, 1] - 1.635 - np.abs(p[:, 0]) * .25) < .016) & face & (np.abs(p[:, 0]) > .1))[:, None] | ((np.abs(p[:, 1] - 1.59 - np.abs(p[:, 0]) * .25) < .014) & (p[:, 2] > .1) & (np.abs(p[:, 0]) > .12) & (p[:, 1] > 1.55))[:, None], pink, c)
        t = (p[:, 0] < -.4) & (p[:, 0] > -.64) & (np.sin(p[:, 0] * 55 + np.abs(p[:, 2]) * 14) > .45) & (not work); return np.where(t[:, None], c * .55 + A(.85, .2, .48) * .45, c)
    SK = 0x72a83e; K = Lump('skin', .06, SK, paint=skinpaint, glow=.12)
    K.add('spine', ell((0, .88, .01), (.31, .25, .235))).add('chest', ell((0, 1.14, -.02), (.4, .25, .27))).add('spine', ell((0, .86, .13), (.2, .19, .15)))
    for s, b in SIDES:
        K.add('chest', ell(m(s, .165, 1.16, .165), (.185, .125, .125), rot(0, 0, s * -.12)), .022).add('chest', curve([m(s, .06, 1.38, -.05), m(s, .36, 1.31, -.03)], [.15, .11])).add('chest', ell(m(s, .28, 1.03, -.08), (.13, .22, .15)))
        for y, z in ((.97, .215), (.875, .24)): K.add('spine', ell(m(s, .075, y, z), (.078, .052, .05)), .014)
        K.add('upperarm' + b, ell(m(s, .46, 1.26, 0), (.2, .185, .185)), .05).add('upperarm' + b, curve([m(s, .5, 1.25, 0), m(s, .68, 1.245, 0)], [.13, .115])).add('upperarm' + b, ell(m(s, .585, 1.31, .03), (.12, .09, .1)), .022).add('upperarm' + b, ell(m(s, .57, 1.19, -.04), (.12, .08, .1)), .04)
        K.add('lowerarm' + b, curve([m(s, .7, 1.245, 0), m(s, .82, 1.25, 0), m(s, 1.02, 1.24, 0)], [.115, .155, .105])).add('hand' + b, ell(m(s, 1.1, 1.235, 0), (.11, .085, .115)), .03)
        for z in (-.09, -.03, .03, .088): K.add('hand' + b, curve([m(s, 1.15, 1.25, z), m(s, 1.225, 1.215, z * 1.05), m(s, 1.215, 1.13, z), m(s, 1.13, 1.125, z)], [.043, .042, .04, .036]), .014)
        K.add('hand' + b, curve([m(s, 1.05, 1.21, .1), m(s, 1.11, 1.15, .145), m(s, 1.17, 1.12, .12)], [.05, .042, .034]), .02)
    K.cut(curve([(0, 1.27, .27), (0, 1.05, .285), (0, .8, .3)], [.012, .016, .012]), .03).add('chest', curve([(0, 1.3, 0), (0, 1.5, .04)], [.19, .17]), .06)
    H = Lump('skin', .045, SK, paint=skinpaint, glow=.12)
    H.add('chest', curve([(0, 1.36, 0), (0, 1.44, .03)], [.18, .17])).add('head', curve([(0, 1.46, .04), (0, 1.56, .06)], .17)).add('head', ell((0, 1.8, 0), (.265, .245, .275))).add('head', ell((0, 1.66, .12), (.215, .2, .2))).add('head', ell((0, 1.52, .15), (.235, .115, .19))).add('head', ell((0, 1.475, .3), (.115, .07, .07)), .04)
    for s, b in SIDES:
        H.add('head', ell(m(s, .17, 1.535, .1), (.095, .1, .12))).add('head', ell(m(s, .165, 1.665, .235), (.075, .05, .07)), .03).add('head', curve([m(s, .035, 1.79 + .03 * work, .315), m(s, .12, 1.815 + .02 * work, .3), m(s, .225, 1.845 - .02 * work, .19)], [.05, .054, .036]), .025)
        H.cut(ell(m(s, .115, 1.735, .335), (.075, .052 + .012 * work, .07), rot(0, s * .35, s * .22 * (not work))), .025, 0x35501f).add('head', curve([m(s, .23, 1.72, -.01), m(s, .4, 1.79, -.07), m(s, .59, 1.93, -.17)], [.075, .06, .008]), .03).cut(curve([m(s, .32, 1.755, .035), m(s, .48, 1.85, -.05)], [.03, .012]), .025, 0x4d7a2c).add('head', ell(m(s, .058, 1.638, .36), (.046, .038, .045)), .02)
    H.add('head', curve([(0, 1.775, .3), (0, 1.66, .375)], [.042, .058]), .025).cut(curve([(-.15, 1.525, .29), (-.08, 1.562, .345), (0, 1.57, .37), (.08, 1.562, .345), (.15, 1.525, .29)], .013), .014, 0x4a2430).add('head', curve([(-.1, 1.525, .32), (0, 1.532, .35), (.1, 1.525, .32)], .032), .02)
    ex = lambda p: np.hypot(np.abs(p[:, 0]) - .108, p[:, 1] - 1.735)[:, None]
    E = Lump('eye', .01, 0xfff0b0, glow=.7, paint=lambda p, c: np.where(ex(p) < .021, A(.12, .05, .04), np.where(ex(p) < .036, A(1, .62, .1), c)), edge=0); HT = Lump('tusk', .02, 0xfff1d0, edge=.5, glow=.15); k = 1.25 if hero else .8 if work else 1
    for s, b in SIDES:
        if not (job == 'bow' and s < 0): E.add('head', ell(m(s, .115, 1.735, .27), (.056, .056, .056)))
        HT.add('head', curve([m(s, .105, 1.52, .335), m(s, .135, 1.52 + .07 * k, .372), m(s, .13, 1.52 + .15 * k, .368)], [.036, .03, .006]))
    R = Lump('hair', .035, 0xe0357f, glow=.2, paint=lambda p, c: c * (.86 + .22 * np.sin(p[:, 0] * 75 + p[:, 1] * 12))[:, None]); HG = Lump('gold', .01, GOLD, edge=.7, glow=.2); head = [H, E, HT, R]
    if job in ('axe', 'bow'): R.add('head', ell((0, 1.98, -.06), (.11, .085, .22)))
    if job == 'axe': R.add('head', curve([(0, 2.03, -.12), (0, 2.2, -.2), (0, 2.23, -.36), (0, 2.03, -.5), (0, 1.76, -.52)], [.075, .115, .13, .1, .012])); HG.add('head', ring((0, 2.085, -.145), .082, .026, rot(-.45), flat=1.5))
    if job == 'bow': # 長辮子和眼罩
        R.add('head', curve([(0, 2.0, -.18), (.02, 1.95, -.33), (.06, 1.75, -.42), (.1, 1.52, -.43), (.1, 1.3, -.4)], [.1, .1, .085, .07, .01])); HG.add('head', ring((.095, 1.56, -.43), .065, .024))
        LP = Lump('patch', .015, 0x2c2230, edge=.3); LP.add('head', ell((-.118, 1.735, .315), (.085, .075, .045), rot(0, -.35))).add('head', strap(H, (.25, .93, .1), 1.625, .02, .012)); head.append(LP)
    if job == 'shield': # 雞冠短毛
        for i in range(7): a = .55 - i * .33; R.add('head', curve([(0, 1.8 + np.cos(a) * .2, np.sin(a) * .23), (0, 1.8 + np.cos(a) * .42, np.sin(a) * .44 - .05)], [.06, .022]), .03)
    if work: R.add('head', curve([(0, 2.02, .04), (.03, 2.17, .0)], [.05, .008])).add('head', curve([(.03, 2.02, 0), (.12, 2.12, -.04)], [.045, .008])).add('head', curve([(-.03, 2.02, 0), (-.1, 2.13, -.03)], [.045, .008]))
    beard = {'axe': ((0, .335, 1.2), (.075, .305, 1.25), (-.075, .305, 1.25), (.145, .24, 1.33), (-.145, .24, 1.33)), 'shield': ((0, .33, 1.3), (.07, .305, 1.33), (-.07, .305, 1.33)), 'bow': ((0, .335, 1.22),), 'snuff': ((.06, .32, 1.2), (-.06, .32, 1.2)), 'hero': ((0, .36, 1.02), (.09, .33, 1.08), (-.09, .33, 1.08), (.17, .26, 1.2), (-.17, .26, 1.2)), 'work': ()}[job]
    for x, z, y1 in beard: R.add('head', curve([(x, 1.46, z - .03), (x * 1.05, 1.38, z + .01), (x * .9, y1, z)], [.058, .055, .008]), .025)
    if job in ('axe', 'hero'):
        for s, b in SIDES: R.add('head', curve([m(s, .245, 1.7, .06), m(s, .23, 1.55, .13), m(s, .17, 1.45, .22)], [.03, .045, .045]), .025)
    if hero: HG.add('head', ring((0, 1.22, .345), .062, .022)); HG.add('head', ring((0, 1.12, .345), .045, .018))
    if job in ('snuff',): HG.add('head', ring((.058, 1.3, .32), .034, .014)).add('head', ring((-.058, 1.3, .32), .034, .014))
    R.warp(lambda p: .009 * np.sin(p[:, 0] * 75 + p[:, 1] * 12)) if R.P else head.remove(R)
    if not work: HG.add('head', ring((.37, 1.7, -.03), .045, .012, rot(1.571))); head.append(HG)
    if job == 'snuff': # 頭巾：白點，後面打結
        dots = lambda p, c: np.where(((np.sin(p[:, 0] * 30) * np.sin(p[:, 1] * 30 + 1) * np.sin(p[:, 2] * 30 + .6)) > .42)[:, None], A(1, .96, .9), c); BN = Lump('scarf', .03, 0xe0357f, glow=.18, paint=dots).add('head', both(ell((0, 1.8, 0), (.298, .275, .305)), half((0, -.95, .32), -1.67)))
        BN.add('head', ell((0, 1.72, -.3), (.07, .06, .05))).add('head', curve([(0, 1.72, -.31), (.13, 1.62, -.37), (.17, 1.45, -.36)], [.03, .065, .012])).add('head', curve([(0, 1.72, -.31), (-.1, 1.6, -.38), (-.1, 1.44, -.38)], [.03, .06, .012])); head.append(BN)
    if hero: # 金角盔
        I = Lump('iron', .02, 0x4a5264, edge=.8, glow=.08).add('head', both(ell((0, 1.8, -.01), (.31, .31, .325)), half((0, -.97, .2), -1.79))).add('head', curve([(0, 1.98, .24), (0, 2.13, 0), (0, 1.95, -.28)], .045)); HN = Lump('horn', .02, 0xffe3a8, edge=.5, glow=.2, paint=lambda p, c: c * (.8 + .22 * np.clip((p[:, 1] - 1.8) * 2, 0, 1) + .06 * np.sin(np.abs(p[:, 0]) * 70))[:, None]); HG.add('head', lambda p: np.maximum(ell((0, 1.8, -.01), (.325, .325, .34))(p), np.abs(p @ (A(0, .97, -.2) / .99) - 1.83) - .035))
        for s, _ in SIDES: HN.add('head', curve([m(s, .27, 1.94, 0), m(s, .45, 2.0, .02), m(s, .6, 2.17, .05), m(s, .6, 2.42, .09)], [.1, .09, .065, .008])); HG.add('head', ring(m(s, .32, 1.955, 0), .1, .025, rot(0, 0, s * 1.2)))
        PL = Lump('plume', .03, 0xe0357f, glow=.2); [PL.add('head', curve([(0, 2.12, .05 - i * .1), (0, 2.34 - i * .03, -.03 - i * .14)], [.05, .05])) for i in range(4)]; head += [I, HN, PL]
    # 衣服和護具
    extra = []; P = Lump('pants', .05, 0x7a5238).add('hips', ell((0, .665, 0), (.3, .15, .225))); BT = Lump('boots', .03, 0x5e4234); FU = Lump('fur', .03, 0xc9a878, paint=lambda p, c: c * (.88 + .2 * noise(p, 60))[:, None])
    for s, b in SIDES:
        P.add('upperleg' + b, curve([m(s, .19, .62, 0), m(s, .225, .38, .01)], [.17, .135])); BT.add('lowerleg' + b, curve([m(s, .228, .36, 0), m(s, .23, .14, 0)], [.13, .125])).add('foot' + b, ell(m(s, .24, .095, .09), (.13, .1, .205), rot(0, s * .18))).add('foot' + b, box(m(s, .245, .03, .09), (.13, .03, .215), .028, rot(0, s * .18)), .015, 0x33241e)
        for i in range(11): a = i / 11 * 6.283; FU.add('lowerleg' + b, curve([m(s, .228 + np.cos(a) * .13, .385, np.sin(a) * .13), m(s, .228 + np.cos(a) * .165, .29, np.sin(a) * .165)], [.045, .016]))
    L = Lump('leather', .015, 0x7d4a2a, edge=.5).add('hips', band(.74, .325, .255, .055)); M = Lump('gold', .015, GOLD, edge=.7, glow=.15); T = Lump('tusk', .02, 0xfff1d0, edge=.5, glow=.15); body = [K, P, BT, FU, L]
    if not work: M.add('hips', ell((0, .74, .255), (.1, .1, .04))).cut(ell((0, .74, .3), (.055, .055, .03)), .01, 0x8a5a20)
    D = Lump('cloth', .02, 0xd62f78, glow=.12, paint=lambda p, c: np.where((p[:, 1] < .4)[:, None], A(.96, .76, .36), c)).add('hips', box((0, .52, .262), (.135, .2, .022), .02, rot(-.1))).add('hips', box((0, .53, -.24), (.17, .2, .022), .02, rot(.1))); D.warp(lambda p: .008 * np.sin(p[:, 0] * 42)); body.append(D)
    for s, b in SIDES:
        L.add('lowerarm' + b, curve([m(s, .84, 1.248, 0), m(s, 1.0, 1.24, 0)], [.17, .13]), .005)
        if not work: [M.add('lowerarm' + b, ring(m(s, x, 1.245, 0), r, .024, rot(0, 0, 1.571)), .008) for x, r in ((.835, .158), (1.0, .122))]
    if job in ('axe', 'bow'): L.add('chest', strap(K, (.62, .78, 0), .87, .042))
    def pauldron(s, col, spikes=True):
        b = 'l' if s > 0 else 'r'; I = Lump('iron', .02, col, edge=.75, glow=.18 if col == BLUE else .1).add('upperarm' + b, dome(m(s, .47, 1.31, 0), (.265, .2, .245), .03)).add('upperarm' + b, dome(m(s, .42, 1.38, 0), (.21, .185, .215), .03), .006); M.add('upperarm' + b, ring(m(s, .47, 1.29, 0), .252, .024, None, (1, .93)), .01); body.append(I)
        if spikes: [T.add('upperarm' + b, curve([m(s, x, y, z), m(s, x + u, y + .2, z * 1.4)], [.052, .006])) for x, y, z, u in ((.4, 1.55, 0, -.02), (.55, 1.49, .1, .1), (.55, 1.49, -.1, .1))]
    if job == 'axe': pauldron(1, IRON); L.add('upperarmr', dome((-.46, 1.3, 0), (.235, .175, .215), .03))
    if job == 'shield': pauldron(1, BLUE); pauldron(-1, BLUE); L.add('chest', both(strap(K, (0, 1, 0), 1.03, .05), lambda p: np.abs(p[:, 0]) - .48))
    if job == 'bow': L.add('upperarml', dome((.46, 1.3, 0), (.235, .175, .215), .03)); body += quiver((.05, 1.2, -.36), 0, 0xf06aa8)
    if job == 'snuff': # 皮圍裙，上面一滴水
        drop = lambda p: np.minimum(np.hypot(p[:, 0], p[:, 1] - .98) - .062, np.maximum(np.abs(p[:, 0]) * .9 + (p[:, 1] - 1.1) * .45, .99 - p[:, 1]))
        L.add('spine', lambda p: np.maximum(np.maximum(K.dist(p) - .028, -p[:, 2] + .05), np.maximum(np.abs(p[:, 0]) - .2 + (p[:, 1] - .9) * .12, np.maximum(p[:, 1] - 1.24, .72 - p[:, 1])))).add('hips', box((0, .58, .275), (.2, .2, .024), .02, rot(-.12)), .03); old = L.paint; L.paint = lambda p, c: np.where(((drop(p) < 0) & (p[:, 2] > .2))[:, None], A(*hexc(CYAN)), c)
        [L.add('chest', curve([m(s, .15, 1.22, .28), m(s, .2, 1.42, .08), m(s, .15, 1.35, -.18)], .026)) for s, _ in SIDES]; body.remove(D); extra.append(part('back', yoke(1.47, 1.02, -.2), .0105, 620))
    if work: # 背一捆柴
        for i, (x, y) in enumerate(((-.16, 1.0), (.0, .97), (.16, 1.0), (-.08, 1.13), (.08, 1.13), (0, 1.27))): W = Lump('log', .01, WOOD, paint=lambda p, c: np.where((np.abs(p[:, 0]) > .395)[:, None], A(.9, .68, .42), c * (.85 + .15 * np.sin(p[:, 1] * 90))[:, None])); body.append(W.add('chest', both(lambda p, y=.9 + i * .085 if i < 3 else .94 + (i - 3) * .085, z=-.36 if i < 3 else -.52: np.hypot(p[:, 1] - y - .04, p[:, 2] - z) - .078, lambda p: np.abs(p[:, 0]) - .4)))
        [L.add('chest', curve([m(s, .2, .9, -.3), m(s, .24, 1.2, -.3), m(s, .24, 1.45, -.06), m(s, .24, 1.25, .25), m(s, .26, .98, .2)], .028)) for s, _ in SIDES]; [L.add('chest', box(m(s, .25, 1.0, -.44), (.025, .2, .19), .02)) for s, _ in SIDES]
    if hero: # 毛皮大衣、兩邊護肩、背上的戰旗
        pauldron(1, 0x4a5264); pauldron(-1, 0x4a5264); FC = Lump('furcape', .05, 0x8a6246, paint=lambda p, c: c * (.9 + .2 * np.sin(p[:, 0] * 48 + 1.6 * np.sin(p[:, 1] * 13)) * (.6 + .4 * np.sin(p[:, 1] * 31 + p[:, 0] * 9)))[:, None])
        for i in range(16): a = i / 16 * 6.283; FC.add('chest', curve([(np.cos(a) * .2, 1.44, np.sin(a) * .17 - .05), (np.cos(a) * .36, 1.36, np.sin(a) * .29 - .05), (np.cos(a) * .41, 1.2 + .03 * (i % 2), np.sin(a) * .35 - .05)], [.07, .075, .02]), .035)
        for i in range(5): x = (i - 2) * .17; FC.add('chest', curve([(x * .8, 1.3, -.28), (x, .95, -.33), (x * 1.2, .66, -.38)], [.1, .11, .1])).add('spine', curve([(x * 1.2, .66, -.38), (x * 1.3, .32 + .05 * (i % 2), -.42)], [.1, .015]))
        body.append(FC); wave = lambda p: p[:, 2] + .42 + .05 * np.sin(p[:, 0] * 7 + p[:, 1] * 2)
        fl = lambda p: np.maximum(np.maximum(np.abs(wave(p)) - .02, np.abs(p[:, 0] - .8) - .34), np.maximum(p[:, 1] - 2.86, 1.92 + .18 * np.abs(np.sin((p[:, 0] - .46) * 9.24)) - p[:, 1])) * .85
        def emb(p): # 兩根獠牙夾著一把火
            x, y = np.abs(p[:, 0] - .8), p[:, 1] - 2.44; t = (np.hypot(x - .02, y - .04) < .2) & (np.hypot(x + .03, y - .1) > .185) & (y < .17); f = np.hypot(x / .075, (y - .02) / (.085 + .09 * (y > .02))) + 2.2 * np.maximum(y - .02, 0) * (x > .03) < 1; return t | f
        extra.append(part('back', [Lump('flag', .01, 0xd62f78, glow=.25, paint=lambda p, c: np.where((emb(p) | (p[:, 1] > 2.79) | (np.abs(np.abs(p[:, 0] - .8) - .31) < .018))[:, None], A(1, .86, .5), c * (.9 + .13 * np.sin(p[:, 0] * 7 + p[:, 1] * 2))[:, None])).add('chest', fl), Lump('pole', .01, WOOD).add('chest', curve([(.33, .95, -.44), (.4, 3.0, -.44)], .038)).add('chest', curve([(.36, 2.88, -.44), (1.18, 2.88, -.44)], .032)), Lump('gold', .01, GOLD, glow=.2, edge=.7).add('chest', curve([(.4, 2.98, -.44), (.4, 3.2, -.44)], [.075, .008])).add('chest', ell((1.2, 2.88, -.44), (.055, .055, .055)))], .012, 420))
    body.append(M) if M.P else 0; body.append(T) if T.P else 0
    hold = {'axe': axe, 'shield': club, 'bow': crossbow, 'hero': hammer}.get(job)
    out = [part('head', head, .0085, 2500), part('body', body, .0105, 2700 if job == 'snuff' else 3000)] + extra
    if hold: out.append(part('hold', hold(), .0095, 760 if job == 'bow' else 480))
    if job == 'shield': out.append(part('off', shield(True), .0095, 480))
    return out

# ---------- 骷髏 ----------
def bone(job):
    hero, work = job == 'hero', job == 'work'; GR, GR2 = 0x2b8f63, 0x226f50
    crackle = lambda p, c: c * (.96 + .07 * noise(p, 14) + .04 * noise(p, 37, 2))[:, None]
    S = Lump('bone', .04, 0xf1e6c8, paint=crackle, glow=.14, edge=.5)
    S.add('head', ell((0, 1.875, -.03), (.315, .275, .33))).add('head', ell((0, 1.73, .12), (.25, .2, .21)), .06).add('head', ell((0, 1.575, .2), (.15, .085, .135)), .05)
    for s, b in SIDES:
        S.add('head', curve([m(s, .03, 1.815, .315), m(s, .14, 1.86, .3), m(s, .27, 1.86, .17)], [.045, .052, .035]), .03).add('head', curve([m(s, .13, 1.65, .28), m(s, .235, 1.69, .2), m(s, .3, 1.735, .02)], [.045, .048, .03]), .025).cut(ell(m(s, .315, 1.77, .11), (.05, .08, .1)), .06)
    for s, b in SIDES: S.cut(ell(m(s, .132, 1.765, .33), (.098, .083 + .012 * work, .13), rot(0, s * .3, s * (.3 if not work else -.1))), .02, 0x1a1420).cut(curve([(0, 1.695, .37), (s * .03, 1.635, .37)], [.012, .026]), .012, 0x1a1420)
    if job in ('axe', 'work'): S.cut(curve([(.05, 2.15, -.06), (.12, 2.12, .0), (.09, 2.1, .08), (.15, 2.05, .14)], [.004, .014, .013, .004]), .008, 0x4a3828).cut(curve([(.12, 2.12, .0), (.2, 2.08, -.03)], [.01, .004]), .008, 0x4a3828)
    J = Lump('jaw', .03, 0xeadcb8, paint=crackle, glow=.14, edge=.5); [J.add('head', curve([m(s, .235, 1.65, .02), m(s, .215, 1.5, .07), m(s, .1, 1.425, .25), (0, 1.415, .285)], [.034, .046, .046, .05])) for s, b in SIDES]
    DK = Lump('dark', .02, 0x191320, edge=0).add('head', ell((0, 1.52, .13), (.14, .075, .14))); TE = Lump('teeth', .004, 0xfff8e4, edge=.4, glow=.15)
    for i in range(-3, 4):
        a = i * .3; TE.add('head', box((np.sin(a) * .135, 1.515, .185 + np.cos(a) * .125), (.0185, .034, .016), .012, rot(0, a)))
        if i != 2: TE.add('head', box((np.sin(a) * .13, 1.455, .17 + np.cos(a) * .125), (.018, .028, .015), .011, rot(0, a)))
    EY = Lump('eye', .01, 0x7dffa0, glow=1.6, edge=0); [EY.add('head', ell(m(s, .128, 1.765, .262), (.044, .044, .044))) for s, b in SIDES]; head = [S, J, DK, TE, EY]
    HG = Lump('gold', .01, GOLD, edge=.7, glow=.18); folds = lambda p, c: c * (.95 + .07 * np.sin(p[:, 0] * 22 + p[:, 1] * 9))[:, None]
    if job == 'axe':
        N = A(0, .93, -.2) / np.linalg.norm([0, .93, -.2]); BD = Lump('cloth', .02, GR, glow=.12, paint=lambda p, c: c * (.9 + .14 * np.sin(p[:, 1] * 90 + p[:, 0] * 12))[:, None]).add('head', lambda p: np.maximum(S.dist(p) - .026 - .006 * np.sin(p[:, 1] * 70 + p[:, 0] * 14), np.abs(p @ N - 1.835) - .058))
        head.append(BD.add('head', ell((.05, 1.79, -.375), (.065, .05, .05))).add('head', curve([(.05, 1.79, -.38), (.13, 1.7, -.47), (.12, 1.53, -.5)], [.03, .055, .012])).add('head', curve([(.05, 1.79, -.38), (0, 1.66, -.46), (-.05, 1.55, -.45)], [.03, .046, .01])))
    if job == 'shield': # 藍頭盔，一邊的角斷了
        HM = Lump('helm', .02, BLUE, edge=.75, glow=.2).add('head', both(ell((0, 1.9, -.03), (.355, .32, .37)), half((0, -.96, .22), -1.8))); CR = Lump('crest', .02, CREAM, edge=.5, glow=.18).add('head', curve([(0, 2.08, .29), (0, 2.25, .1), (0, 2.26, -.13), (0, 2.1, -.33), (0, 1.97, -.4)], [.045, .065, .065, .055, .04])); HN = Lump('horn', .02, 0xfff1d0, edge=.5, glow=.15)
        HG.add('head', lambda p: np.maximum(ell((0, 1.9, -.03), (.372, .335, .387))(p), np.abs(p @ (A(0, .96, -.22) / .985) - 1.855) - .036)).add('head', curve([(0, 1.96, .33), (0, 1.72, .395)], [.035, .026])); HN.add('head', curve([(.33, 1.98, -.02), (.47, 2.03, 0), (.55, 2.18, .03), (.52, 2.36, .06)], [.085, .075, .05, .006])).add('head', both(curve([(-.33, 1.98, -.02), (-.49, 2.04, 0)], [.085, .07]), half((-1, .3, 0), 1.03))); head += [HM, CR, HN, HG]
    if job == 'bow': # 拉起來的兜帽
        HD = Lump('hood', .05, GR, glow=.12, paint=folds).add('head', ell((0, 1.87, -.05), (.385, .36, .385))).add('head', ell((0, 1.64, -.06), (.33, .24, .3))).add('head', curve([(0, 2.12, -.2), (0, 2.16, -.42), (0, 2.06, -.58)], [.17, .1, .015])).cut(ell((0, 1.72, .36), (.285, .37, .36)), .04, 0x12382a); head.append(HD)
    if job == 'snuff': # 睡帽
        CP = Lump('cap', .04, GR, glow=.12, paint=lambda p, c: np.where((np.sin(p[:, 1] * 34 + p[:, 0] * 9) > .55)[:, None], c * 1.25, c)).add('head', both(ell((0, 1.9, -.03), (.345, .33, .36)), half((0, -.95, .3), -1.82))).add('head', curve([(0, 2.14, -.08), (.14, 2.34, -.18), (.36, 2.33, -.26), (.5, 2.08, -.28)], [.2, .145, .1, .05]))
        WH = Lump('wool', .04, 0xfff3dc, glow=.15, paint=lambda p, c: c * (.93 + .1 * noise(p, 40))[:, None]).add('head', lambda p: np.maximum(ell((0, 1.9, -.03), (.385, .35, .4))(p), np.abs(p @ (A(0, .95, -.3) / .996) - 1.85) - .055)).add('head', ell((.52, 1.99, -.28), (.1, .1, .1))); head += [CP, WH]
    if work: # 頭上黏一根蠟燭
        WX = Lump('wax', .05, 0xfff0cc, glow=.2).add('head', curve([(0, 2.1, -.03), (0, 2.42, -.03)], .095)).add('head', ell((0, 2.13, -.03), (.2, .06, .2)))
        for a, l in ((.4, .12), (1.9, .2), (3.3, .1), (4.9, .16)): WX.add('head', curve([(np.cos(a) * .09, 2.38, np.sin(a) * .09 - .03), (np.cos(a) * .115, 2.38 - l, np.sin(a) * .115 - .03)], [.02, .034]), .02)
        head += [WX, Lump('flame', .01, 0xffc45a, glow=1.7, edge=0).add('head', curve([(0, 2.5, -.03), (0, 2.56, -.03), (0, 2.72, -.03)], [.035, .055, .006]))]
    if hero: # 王冠
        HG.add('head', lambda p: np.maximum(np.abs(np.hypot(p[:, 0], p[:, 2] + .03) - .335 - (p[:, 1] - 2) * .18) - .03, np.abs(p[:, 1] - 2.02) - .085) * .95); JW = Lump('gem', .01, 0x7dffa0, glow=1.2, edge=0)
        for i in range(7): a = i / 7 * 6.283 + 1.571; t = .42 if i == 0 else .28; x, z = np.cos(a), np.sin(a); HG.add('head', curve([(x * .345, 2.08, z * .345 - .03), (x * .4, 2.1 + t, z * .4 - .03)], [.085, .008]), .03); JW.add('head', ell((x * .375, 2.02, z * .375 - .03), (.038, .045, .038)))
        head += [HG, JW]
    B = Lump('bone', .025, 0xeadfc0, paint=crackle, glow=.12, edge=.5)
    for i in range(8): y = .6 + i * .1; b = 'hips' if y < .68 else 'spine' if y < 1.0 else 'chest'; B.add(b, ell((0, y, -.05 - .05 * np.sin((y - .6) * 4)), (.062, .045, .06)), .02)
    B.add('chest', curve([(0, 1.3, -.03), (0, 1.5, .0)], .05))
    for y, w in ((1.2, .2), (1.09, .235), (.98, .225), (.88, .18)):
        for s, _ in SIDES: B.add('chest', curve([(0, y + .05, -.13), m(s, w * .75, y + .05, -.12), m(s, w, y, .02), m(s, w * .72, y - .04, .14), m(s, .03, y - .035, .185)], [.03, .034, .036, .034, .03]), .012)
    B.add('chest', curve([(0, 1.21, .175), (0, .9, .19)], [.05, .036]), .02).add('hips', ell((0, .62, 0), (.13, .08, .1)))
    for s, b in SIDES:
        B.add('hips', ell(m(s, .12, .64, -.01), (.12, .1, .09), rot(0, 0, s * .4))).add('chest', curve([m(s, .03, 1.25, .16), m(s, .26, 1.25, .02)], [.034, .038]), .015)
        B.add('upperarm' + b, ell(m(s, .27, 1.21, 0), (.085, .08, .08))).add('upperarm' + b, curve([m(s, .29, 1.21, 0), m(s, .4, 1.21, 0), m(s, .49, 1.21, 0)], [.054, .044, .055])).add('lowerarm' + b, ell(m(s, .5, 1.21, 0), (.068, .066, .075)), .012)
        for z in (-.034, .034): B.add('lowerarm' + b, curve([m(s, .52, 1.21, z), m(s, .64, 1.21, z * 1.25), m(s, .75, 1.21, z)], [.034, .03, .034]), .012)
        B.add('hand' + b, ell(m(s, .79, 1.205, 0), (.05, .045, .065))).add('hand' + b, ell(m(s, .86, 1.2, 0), (.06, .04, .08)))
        for z in (-.07, -.023, .023, .07): B.add('hand' + b, curve([m(s, .89, 1.21, z), m(s, .965, 1.185, z * 1.1), m(s, .96, 1.11, z), m(s, .885, 1.095, z)], [.031, .031, .03, .026]), .01)
        B.add('hand' + b, curve([m(s, .82, 1.19, .07), m(s, .87, 1.13, .115), m(s, .92, 1.09, .095)], [.032, .03, .025]), .012)
        B.add('upperleg' + b, ell(m(s, .17, .6, 0), (.075, .075, .075))).add('upperleg' + b, curve([m(s, .17, .58, 0), m(s, .175, .47, .01), m(s, .175, .37, .01)], [.056, .046, .058])).add('lowerleg' + b, ell(m(s, .175, .345, .025), (.075, .07, .075)), .012)
        B.add('lowerleg' + b, curve([m(s, .175, .32, 0), m(s, .175, .22, 0), m(s, .175, .12, 0)], [.055, .044, .055])).add('foot' + b, ell(m(s, .175, .085, .0), (.075, .075, .09)))
        for x in (-.055, 0, .055): B.add('foot' + b, curve([m(s, .175 + x * .6, .075, .06), m(s, .18 + x * 1.1, .06, .15), m(s, .183 + x * 1.35, .04, .235)], [.042, .036, .034]), .015)
    body, extra = [B], []; rag = lambda p: .011 * np.sin(p[:, 0] * 34 + p[:, 2] * 20) + .006 * np.sin(p[:, 1] * 30)
    C = Lump('cloth', .05, GR if not hero else 0x1f6a4c, glow=.12, paint=lambda p, c: c * (.88 + .16 * np.sin(p[:, 0] * 34 + p[:, 2] * 20))[:, None])
    if not work and not hero: C.add('chest', ring((0, 1.33, -.01), .215, .078, rot(.12), (1.12, 1), .85)).add('chest', ring((0, 1.255, .0), .27, .06, rot(.1), (1.12, 1), .9)).add('chest', ell((0, 1.17, .21), (.13, .13, .04), rot(-.15)))
    if job in ('axe', 'bow'):
        for x, y in ((-.24, .55), (-.12, .43), (0, .5), (.12, .4), (.24, .52)): C.add('chest', curve([(x * .85, 1.24, -.2), (x, .95, -.265), (x * 1.12, .7, -.3)], [.075, .078, .07]), .05).add('spine', curve([(x * 1.12, .7, -.3), (x * 1.2, y, -.32)], [.066, .012]), .05)
    if hero:
        for i in range(7): x = (i - 3) * .125; C.add('chest', curve([(x * .8, 1.28, -.18), (x * 1.1, .95, -.27), (x * 1.3, .7, -.33)], [.09, .09, .09])).add('spine', curve([(x * 1.3, .7, -.33), (x * 1.5, .14, -.42)], [.09, .075]))
        ER = Lump('ermine', .05, 0xfff3dc, glow=.14, paint=lambda p, c: np.where((np.sin(p[:, 0] * 33) * np.sin(p[:, 2] * 33 + 1) * np.sin(p[:, 1] * 30) > .5)[:, None], A(.14, .12, .16), c)).add('chest', ring((0, 1.31, -.01), .26, .095, rot(.1), (1.15, 1), .85)).add('spine', curve([(-.58, .12, -.42), (0, .1, -.45), (.58, .12, -.42)], .07)); body.append(ER)
    if work: C.add('chest', ring((0, 1.31, -.01), .2, .05, rot(.1), (1.12, 1), .9)) # 小領巾
    C.warp(rag); body.append(C); C2 = Lump('cloth', .02, GR2 if not work else 0x8a6a4a, glow=.1)
    for x, y in ((-.09, .36), (0, .27), (.09, .38)): C2.add('hips', curve([(x, .62, .165), (x * 1.15, .5, .19), (x * 1.2, y, .2)], [.05, .052, .01]), .03).add('hips', curve([(x, .62, -.15), (x * 1.15, y, -.18)], [.052, .01]), .03)
    L = Lump('leather', .015, 0x6b4128, edge=.5).add('hips', band(.665, .225, .175, .045)); M = Lump('gold', .015, 0xd9a544, edge=.7, glow=.15).add('hips', ell((0, .665, .18), (.075, .075, .03))); body += [C2, L, M]
    if not work: M.add('chest', ell((.0, 1.235 + .03 * hero, .275 + .07 * hero), (.055, .055, .03)))
    col = {'shield': BLUE, 'axe': 0x74839a, 'hero': 0xd9a544}.get(job)
    if col:
        I = Lump('iron', .015, col, edge=.8, glow=.2 if col == BLUE else .1); body.append(I); k = 1.2 if job != 'axe' else 1
        for s, b in SIDES:
            I.add('upperarm' + b, dome(m(s, .31 + .02 * hero, 1.24, 0), (.175 * k, .15 * k, .175 * k))).add('upperarm' + b, dome(m(s, .28, 1.285, 0), (.14 * k, .135 * k, .15 * k)), .005); M.add('upperarm' + b, ring(m(s, .31 + .02 * hero, 1.23, 0), .165 * k, .017), .006)
            I.add('lowerarm' + b, curve([m(s, .58, 1.21, 0), m(s, .72, 1.21, 0)], [.092, .078])); [M.add('lowerarm' + b, ring(m(s, x, 1.21, 0), r, .016, rot(0, 0, 1.571)), .006) for x, r in ((.57, .083), (.725, .07))]
            if hero: I.add('upperarm' + b, curve([m(s, .36, 1.42, 0), m(s, .44, 1.62, 0)], [.05, .006]), .01)
    else: [L.add('lowerarm' + b, curve([m(s, .58, 1.21, 0), m(s, .72, 1.21, 0)], [.085, .07])) for s, b in SIDES]
    if job == 'bow': body += quiver((.05, 1.12, -.42), 0, 0xe8e2c8)
    if job == 'snuff': extra.append(part('back', yoke(1.4, .92, -.14), .0105, 620))
    if work: SA = Lump('sack', .05, 0xb08a5a, paint=lambda p, c: c * (.9 + .12 * noise(p, 30))[:, None]).add('chest', ell((0, 1.02, -.34), (.2, .24, .17))).add('chest', curve([(0, 1.22, -.32), (0, 1.33, -.33)], [.07, .1])); body.append(SA); [L.add('chest', curve([m(s, .12, .9, -.28), m(s, .2, 1.3, -.15), m(s, .17, 1.28, .16), m(s, .2, .95, .17)], .022)) for s, _ in SIDES]
    hold = {'axe': axe, 'shield': sword, 'bow': crossbow, 'hero': scythe}.get(job); out = [part('head', head, .0078, 2400), part('body', body, .0095, 2900 if job == 'snuff' else 3200)] + extra
    if hold: out.append(part('hold', hold(), .0095, 760 if job == 'bow' else 480))
    if job == 'shield': out.append(part('off', shield(False), .0095, 480))
    return out
if __name__ == '__main__':
    f = sys.argv[1]; jobs = [sys.argv[2]] if len(sys.argv) > 2 and sys.argv[2] in JOBS[:-1] else JOBS[:-1]; out = sys.argv[-1] if '/' in sys.argv[-1] else '../assets'
    for j in jobs: build(f'{out}/s_{j}{f}.glb', {'orc': orc, 'bone': bone}[f](j), BONES)
