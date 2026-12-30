"""python sculpt.py orc|bone [輸出資料夾]　需要：pip install bpy scikit-image pillow"""
import sys, numpy as np
from clay import *
BONES = ['hips', 'spine', 'chest', 'head', 'upperarml', 'lowerarml', 'handl', 'upperarmr', 'lowerarmr', 'handr', 'upperlegl', 'lowerlegl', 'footl', 'upperlegr', 'lowerlegr', 'footr', 'hold']
SIDES = ((1, 'l'), (-1, 'r'))
def m(s, *p): return (s * p[0], *p[1:])
def band(y, rx, rz, h, r=.02): # 腰帶
    def f(p): q = np.hypot(p[:, 0] / rx, p[:, 2] / rz); a = (q - 1) * min(rx, rz); b = np.abs(p[:, 1] - y) - h; return np.hypot(np.maximum(a + r, 0), np.maximum(b + r, 0)) + np.minimum(np.maximum(a, b) + r, 0) - r
    return f
def strap(body, n, o, w, t=.02): n = A(*n) / np.linalg.norm(n); return lambda p: np.maximum(body.dist(p) - t, np.abs(p @ n - o) - w)
def both(*L): return lambda p: np.maximum.reduce([f(p) for f in L])
def below(y): return lambda p: p[:, 1] - y
def above(y): return lambda p: y - p[:, 1]

def axe(): # 手的座標：y 往外是斧頭。雙刃，紅色斧面、亮鋼刃
    Y, R = 1.02, .56
    def blade(p):
        x, y = np.abs(p[:, 0]), p[:, 1] - Y; a = np.hypot(x - .16, y) - R; c = np.minimum(np.hypot(x - .02, y - .66), np.hypot(x - .02, y + .66)) - .47; d = np.maximum(a, -c); th = np.clip(-a * .22, .014, .06); e = np.abs(p[:, 2]) - th; return np.maximum(d, e) * .9
    def paint(p, c):
        x, y = np.abs(p[:, 0]), p[:, 1] - Y; a = np.hypot(x - .16, y) - R; k = np.clip((a + .15) / .012, 0, 1)[:, None]; c = c * (1 - k) + A(.86, .89, .94) * k; g = (np.abs(a + .2) < .014)[:, None]; return np.where(g, A(.95, .74, .32), c)
    B = Lump('blade', .02, 0xd8302a, paint=paint, edge=.6, glow=.22).add('hold', blade)
    H = Lump('haft', .02, 0x6e4426, paint=lambda p, c: c * np.where((np.sin((p[:, 1] + p[:, 0] * .5) * 60) > .2) & (p[:, 1] < .25), .62, 1)[:, None]).add('hold', curve([(0, -.62, 0), (0, 0, 0), (0, 1.42, 0)], [.05, .044, .05]))
    G = Lump('gold', .02, 0xe0a840, edge=.7, glow=.15).add('hold', ell((0, -.66, 0), (.075, .075, .075))).add('hold', curve([(0, .8, 0), (0, 1.24, 0)], .085)).add('hold', curve([(0, 1.24, 0), (0, 1.56, 0)], [.075, .008]))
    return [B, H, G]

def orc():
    V = lambda y, x=0, z=0: (x, y, z)
    def skinpaint(p, c):
        k = np.clip((p[:, 2] - .02) * 3, 0, 1) * (np.abs(p[:, 0]) < .4); c = c * (1 + .13 * k)[:, None]
        w = (np.abs(p[:, 0] - .13 - (p[:, 1] - 1.7) * .12) < .035) & (p[:, 1] > 1.55) & (p[:, 1] < 1.93) & (p[:, 2] > .1); c = np.where(w[:, None], A(.9, .22, .5), c) # 眼睛上的戰紋
        t = (p[:, 0] < -.4) & (p[:, 0] > -.64) & (np.sin(p[:, 0] * 55 + np.abs(p[:, 2]) * 14) > .45); return np.where(t[:, None], c * .55 + A(.85, .2, .48) * .45, c)
    K = Lump('skin', .06, 0x72a83e, paint=skinpaint, glow=.12)
    K.add('spine', ell((0, .88, .01), (.31, .25, .235))).add('chest', ell((0, 1.14, -.02), (.4, .25, .27))).add('spine', ell((0, .86, .13), (.2, .19, .15)))
    for s, b in SIDES:
        K.add('chest', ell(m(s, .165, 1.16, .165), (.185, .125, .125), rot(0, 0, s * -.12)), .022).add('chest', curve([m(s, .06, 1.38, -.05), m(s, .36, 1.31, -.03)], [.15, .11])).add('chest', ell(m(s, .28, 1.03, -.08), (.13, .22, .15)))
        K.add('spine', ell(m(s, .075, .97, .215), (.078, .052, .05)), .014).add('spine', ell(m(s, .075, .875, .24), (.078, .052, .05)), .014)
        K.add('upperarm' + b, ell(m(s, .46, 1.26, 0), (.2, .185, .185)), .05).add('upperarm' + b, curve([m(s, .5, 1.25, 0), m(s, .68, 1.245, 0)], [.13, .115])).add('upperarm' + b, ell(m(s, .585, 1.31, .03), (.12, .09, .1)), .022).add('upperarm' + b, ell(m(s, .57, 1.19, -.04), (.12, .08, .1)), .04)
        K.add('lowerarm' + b, curve([m(s, .7, 1.245, 0), m(s, .82, 1.25, 0), m(s, 1.02, 1.24, 0)], [.115, .155, .105]))
        K.add('hand' + b, ell(m(s, 1.1, 1.235, 0), (.11, .085, .115)), .03)
        for i, z in enumerate((-.09, -.03, .03, .088)): K.add('hand' + b, curve([m(s, 1.15, 1.25, z), m(s, 1.225, 1.215, z * 1.05), m(s, 1.215, 1.13, z), m(s, 1.13, 1.125, z)], [.043, .042, .04, .036]), .014)
        K.add('hand' + b, curve([m(s, 1.05, 1.21, .1), m(s, 1.11, 1.15, .145), m(s, 1.17, 1.12, .12)], [.05, .042, .034]), .02)
    K.cut(curve([(0, 1.27, .27), (0, 1.05, .285), (0, .8, .3)], [.012, .016, .012]), .03).add('chest', curve([V(1.3), V(1.5, 0, .04)], [.19, .17]), .06); body_skin = K
    H = Lump('skin', .045, 0x72a83e, paint=skinpaint, glow=.12)
    H.add('chest', curve([V(1.36), V(1.44, 0, .03)], [.18, .17])).add('head', curve([V(1.46, 0, .04), V(1.56, 0, .06)], .17)).add('head', ell((0, 1.8, 0), (.265, .245, .275))).add('head', ell((0, 1.66, .12), (.215, .2, .2))).add('head', ell((0, 1.52, .15), (.235, .115, .19)))
    H.add('head', ell((0, 1.475, .3), (.115, .07, .07)), .04)
    for s, b in SIDES:
        H.add('head', ell(m(s, .17, 1.535, .1), (.095, .1, .12))).add('head', ell(m(s, .165, 1.665, .235), (.075, .05, .07)), .03)
        H.add('head', curve([m(s, .035, 1.79, .315), m(s, .12, 1.815, .3), m(s, .225, 1.845, .19)], [.05, .054, .036]), .025)
        H.cut(ell(m(s, .115, 1.735, .335), (.075, .052, .07), rot(0, s * .35, s * .22)), .025, 0x35501f)
        H.add('head', curve([m(s, .23, 1.72, -.01), m(s, .4, 1.79, -.07), m(s, .59, 1.93, -.17)], [.075, .06, .008]), .03).cut(curve([m(s, .32, 1.755, .035), m(s, .48, 1.85, -.05)], [.03, .012]), .025, 0x4d7a2c)
        H.add('head', ell(m(s, .058, 1.638, .36), (.046, .038, .045)), .02)
    H.add('head', curve([(0, 1.775, .3), (0, 1.66, .375)], [.042, .058]), .025)
    H.cut(curve([(-.15, 1.525, .29), (-.08, 1.562, .345), (0, 1.57, .37), (.08, 1.562, .345), (.15, 1.525, .29)], .013), .014, 0x4a2430).add('head', curve([(-.1, 1.525, .32), (0, 1.532, .35), (.1, 1.525, .32)], .032), .02)
    E = Lump('eye', .01, 0xfff0b0, glow=.7, paint=lambda p, c: np.where((np.hypot(np.abs(p[:, 0]) - .108, p[:, 1] - 1.735) < .021)[:, None], A(.12, .05, .04), np.where((np.hypot(np.abs(p[:, 0]) - .108, p[:, 1] - 1.735) < .036)[:, None], A(1, .62, .1), c)), edge=0)
    T = Lump('tusk', .02, 0xfff1d0, edge=.5, glow=.15)
    for s, b in SIDES: E.add('head', ell(m(s, .115, 1.735, .27), (.056, .056, .056))); T.add('head', curve([m(s, .105, 1.52, .335), m(s, .135, 1.59, .372), m(s, .13, 1.67, .368)], [.036, .03, .006]))
    strands = lambda p: .009 * np.sin(p[:, 0] * 75 + p[:, 1] * 12) * np.clip(1, 0, 1)
    R = Lump('hair', .035, 0xe0357f, glow=.2, paint=lambda p, c: c * (.86 + .22 * np.sin(p[:, 0] * 75 + p[:, 1] * 12))[:, None])
    R.add('head', ell((0, 1.98, -.06), (.11, .085, .22))).add('head', curve([(0, 2.03, -.12), (0, 2.2, -.2), (0, 2.23, -.36), (0, 2.03, -.5), (0, 1.76, -.52)], [.075, .115, .13, .1, .012]))
    for x, z, y1 in ((0, .335, 1.2), (.075, .305, 1.25), (-.075, .305, 1.25), (.145, .24, 1.33), (-.145, .24, 1.33)): R.add('head', curve([(x, 1.46, z - .03), (x * 1.05, 1.38, z + .01), (x * .9, y1, z)], [.058, .055, .008]), .025)
    for s, b in SIDES: R.add('head', curve([m(s, .245, 1.7, .06), m(s, .23, 1.55, .13), m(s, .17, 1.45, .22)], [.03, .045, .045]), .025)
    R.warp(strands)
    G2 = Lump('gold', .01, 0xeab24a, edge=.7, glow=.2).add('head', ring((0, 2.085, -.145), .082, .026, rot(-.45), flat=1.5))
    for s, b in SIDES[:1]: G2.add('head', ring(m(s, .37, 1.7, -.03), .045, .012, rot(1.571)))
    # 衣服和護具
    P = Lump('pants', .05, 0x7a5238).add('hips', ell((0, .665, 0), (.3, .15, .225)))
    BT = Lump('boots', .03, 0x5e4234); FU = Lump('fur', .03, 0xc9a878, paint=lambda p, c: c * (.88 + .2 * noise(p, 60))[:, None])
    for s, b in SIDES:
        P.add('upperleg' + b, curve([m(s, .19, .62, 0), m(s, .225, .38, .01)], [.17, .135])); BT.add('lowerleg' + b, curve([m(s, .228, .36, 0), m(s, .23, .14, 0)], [.13, .125])).add('foot' + b, ell(m(s, .24, .095, .09), (.13, .1, .205), rot(0, s * .18))).add('foot' + b, box(m(s, .245, .03, .09), (.13, .03, .215), .028, rot(0, s * .18)), .015, 0x33241e)
        for i in range(11): a = i / 11 * 6.283; FU.add('lowerleg' + b, curve([m(s, .228 + np.cos(a) * .13, .385, np.sin(a) * .13), m(s, .228 + np.cos(a) * .165, .29, np.sin(a) * .165)], [.045, .016]))
    L = Lump('leather', .015, 0x7d4a2a, edge=.5).add('hips', band(.74, .325, .255, .055)); L.add('chest', strap(body_skin, (.62, .78, 0), .87, .042))
    M = Lump('gold', .015, 0xeab24a, edge=.7, glow=.15).add('hips', ell((0, .74, .255), (.1, .1, .04))).cut(ell((0, .74, .3), (.055, .055, .03)), .01, 0x8a5a20)
    D = Lump('cloth', .02, 0xd62f78, glow=.12, paint=lambda p, c: np.where((p[:, 1] < .4)[:, None], A(.96, .76, .36), c)).add('hips', both(box((0, .52, .262), (.135, .2, .022), .02, rot(-.1)))).add('hips', box((0, .53, -.24), (.17, .2, .022), .02, rot(.1))); D.warp(lambda p: .008 * np.sin(p[:, 0] * 42))
    for s, b in SIDES:
        L.add('lowerarm' + b, curve([m(s, .84, 1.248, 0), m(s, 1.0, 1.24, 0)], [.17, .13]), .005)
        for x, r in ((.835, .158), (1.0, .122)): M.add('lowerarm' + b, ring(m(s, x, 1.245, 0), r, .024, rot(0, 0, 1.571)), .008)
    I = Lump('iron', .02, 0x6d7a90, edge=.75, glow=.1); dome = lambda c, r: both(ell(c, r), above(c[1] - .03))
    I.add('upperarml', dome((.47, 1.31, 0), (.265, .2, .245))).add('upperarml', dome((.42, 1.38, 0), (.21, .185, .215)), .006); M.add('upperarml', ring((.47, 1.29, 0), .252, .024, None, (1, .93)), .01)
    for x, y, z, u in ((.4, 1.55, 0, -.02), (.55, 1.49, .1, .1), (.55, 1.49, -.1, .1)): T.add('upperarml', curve([(x, y, z), (x + u, y + .2, z * 1.4)], [.052, .006]))
    L.add('upperarmr', dome((-.46, 1.3, 0), (.235, .175, .215))); 
    head = [H, E, Lump('tusk', .02, 0xfff1d0, edge=.5, glow=.15), R, G2]; head[2].P = [q for q in T.P if q[1] == 'head']; T.P = [q for q in T.P if q[1] != 'head']
    face = lambda p: np.clip((p[:, 2] - .12) * 6, .12, 1) * (p[:, 1] > 1.42) * .9 + .1
    return [('head', head, (-.68, 1.16, -.62), (.68, 2.42, .5), .0085, 2700, None), ('body', [K, P, BT, FU, L, M, D, I, T], (-1.32, -.02, -.4), (1.32, 1.82, .4), .0105, 3000, None), ('hold', axe(), (-.8, -.78, -.12), (.8, 1.62, .12), .0095, 420, None)]

def bone():
    crackle = lambda p, c: c * (.96 + .07 * noise(p, 14) + .04 * noise(p, 37, 2))[:, None]
    S = Lump('bone', .04, 0xf1e6c8, paint=crackle, glow=.14, edge=.5)
    S.add('head', ell((0, 1.875, -.03), (.315, .275, .33))).add('head', ell((0, 1.73, .12), (.25, .2, .21)), .06).add('head', ell((0, 1.575, .2), (.15, .085, .135)), .05)
    for s, b in SIDES:
        S.add('head', curve([m(s, .03, 1.815, .315), m(s, .14, 1.86, .3), m(s, .27, 1.86, .17)], [.045, .052, .035]), .03).add('head', curve([m(s, .13, 1.65, .28), m(s, .235, 1.69, .2), m(s, .3, 1.735, .02)], [.045, .048, .03]), .025)
        S.cut(ell(m(s, .315, 1.77, .11), (.05, .08, .1)), .06)
    for s, b in SIDES: S.cut(ell(m(s, .132, 1.765, .33), (.098, .083, .13), rot(0, s * .3, s * .3)), .02, 0x1a1420)
    for s in (1, -1): S.cut(curve([(0, 1.695, .37), (s * .03, 1.635, .37)], [.012, .026]), .012, 0x1a1420)
    S.cut(curve([(.05, 2.15, -.06), (.12, 2.12, .0), (.09, 2.1, .08), (.15, 2.05, .14)], [.004, .014, .013, .004]), .008, 0x4a3828).cut(curve([(.12, 2.12, .0), (.2, 2.08, -.03)], [.01, .004]), .008, 0x4a3828)
    J = Lump('jaw', .03, 0xeadcb8, paint=crackle, glow=.14, edge=.5)
    for s, b in SIDES: J.add('head', curve([m(s, .235, 1.65, .02), m(s, .215, 1.5, .07), m(s, .1, 1.425, .25), (0, 1.415, .285)], [.034, .046, .046, .05]))
    DK = Lump('dark', .02, 0x191320, edge=0).add('head', ell((0, 1.52, .13), (.14, .075, .14)))
    TE = Lump('teeth', .004, 0xfff8e4, edge=.4, glow=.15)
    for i in range(-3, 4):
        a = i * .3; TE.add('head', box((np.sin(a) * .135, 1.515, .185 + np.cos(a) * .125), (.0185, .034, .016), .012, rot(0, a)))
        if i != 2: TE.add('head', box((np.sin(a) * .13, 1.455, .17 + np.cos(a) * .125), (.018, .028, .015), .011, rot(0, a)))
    EY = Lump('eye', .01, 0x7dffa0, glow=1.6, edge=0)
    for s, b in SIDES: EY.add('head', ell(m(s, .128, 1.765, .262), (.044, .044, .044)))
    N = A(0, .93, -.2) / np.linalg.norm([0, .93, -.2]); BD = Lump('cloth', .02, 0x2b8f63, glow=.12, paint=lambda p, c: c * (.9 + .14 * np.sin(p[:, 1] * 90 + p[:, 0] * 12))[:, None]).add('head', lambda p: np.maximum(S.dist(p) - .026 - .006 * np.sin(p[:, 1] * 70 + p[:, 0] * 14), np.abs(p @ N - 1.835) - .058))
    BD.add('head', ell((.05, 1.79, -.375), (.065, .05, .05))).add('head', curve([(.05, 1.79, -.38), (.13, 1.7, -.47), (.12, 1.53, -.5)], [.03, .055, .012])).add('head', curve([(.05, 1.79, -.38), (0, 1.66, -.46), (-.05, 1.55, -.45)], [.03, .046, .01]))
    head = [S, J, DK, TE, EY, BD]
    B = Lump('bone', .025, 0xeadfc0, paint=crackle, glow=.12, edge=.5)
    for i in range(8): y = .6 + i * .1; b = 'hips' if y < .68 else 'spine' if y < 1.0 else 'chest'; B.add(b, ell((0, y, -.05 - .05 * np.sin((y - .6) * 4)), (.062, .045, .06)), .02)
    B.add('chest', curve([(0, 1.3, -.03), (0, 1.5, .0)], .05))
    for i, (y, w) in enumerate(((1.2, .2), (1.09, .235), (.98, .225), (.88, .18))):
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
    rag = lambda p: .011 * np.sin(p[:, 0] * 34 + p[:, 2] * 20) + .006 * np.sin(p[:, 1] * 30)
    C = Lump('cloth', .05, 0x2b8f63, glow=.12, paint=lambda p, c: c * (.88 + .16 * np.sin(p[:, 0] * 34 + p[:, 2] * 20))[:, None])
    C.add('chest', ring((0, 1.33, -.01), .215, .078, rot(.12), (1.12, 1), .85)).add('chest', ring((0, 1.255, .0), .27, .06, rot(.1), (1.12, 1), .9)).add('chest', ell((0, 1.17, .21), (.13, .13, .04), rot(-.15)))
    for x, y in ((-.24, .55), (-.12, .43), (0, .5), (.12, .4), (.24, .52)): C.add('chest', curve([(x * .85, 1.24, -.2), (x, .95, -.265), (x * 1.12, .7, -.3)], [.075, .078, .07]), .05).add('spine', curve([(x * 1.12, .7, -.3), (x * 1.2, y, -.32)], [.066, .012]), .05)
    C.warp(rag); C2 = Lump('cloth', .02, 0x226f50, glow=.1)
    for x, y in ((-.09, .36), (0, .27), (.09, .38)): C2.add('hips', curve([(x, .62, .165), (x * 1.15, .5, .19), (x * 1.2, y, .2)], [.05, .052, .01]), .03).add('hips', curve([(x, .62, -.15), (x * 1.15, y, -.18)], [.052, .01]), .03)
    L = Lump('leather', .015, 0x6b4128, edge=.5).add('hips', band(.665, .225, .175, .045)); M = Lump('gold', .015, 0xd9a544, edge=.7, glow=.15).add('hips', ell((0, .665, .18), (.075, .075, .03))).add('chest', ell((.0, 1.235, .275), (.055, .055, .03)))
    I = Lump('iron', .015, 0x74839a, edge=.8, glow=.1); dome = lambda c, r: both(ell(c, r), above(c[1] - .02))
    for s, b in SIDES:
        I.add('upperarm' + b, dome(m(s, .31, 1.24, 0), (.175, .15, .175))).add('upperarm' + b, dome(m(s, .28, 1.285, 0), (.14, .135, .15)), .005); M.add('upperarm' + b, ring(m(s, .31, 1.23, 0), .165, .017), .006)
        I.add('lowerarm' + b, curve([m(s, .58, 1.21, 0), m(s, .72, 1.21, 0)], [.092, .078])); M.add('lowerarm' + b, ring(m(s, .57, 1.21, 0), .083, .016, rot(0, 0, 1.571)), .006).add('lowerarm' + b, ring(m(s, .725, 1.21, 0), .07, .016, rot(0, 0, 1.571)), .006)
    face = lambda p: np.clip((p[:, 2] - .08) * 6, .12, 1) * .9 + .1
    return [('head', head, (-.42, 1.33, -.56), (.42, 2.26, .46), .0075, 2500, None), ('body', [B, C, C2, L, M, I], (-1.03, -.02, -.44), (1.03, 1.62, .36), .0095, 3400, None), ('hold', axe(), (-.8, -.78, -.12), (.8, 1.62, .12), .0095, 420, None)]
if __name__ == '__main__': k = sys.argv[1]; build(f'{sys.argv[2] if len(sys.argv) > 2 else "../assets"}/s_axe{k}.glb', {'orc': orc, 'bone': bone}[k](), BONES)
