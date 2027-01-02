"""兩族的頭目（無燈王、裂山）：圓臉、簡單線條的卡通風，鐮刀、大槌和戰旗沿用 sculpt.py。
python boss.py orc|bone [輸出資料夾]"""
import sys, clay, numpy as np, sculpt as S
from clay import *
from sculpt import m, both, above, half, dome, SIDES, BONES, part
def flat(L, p, floor=True): # 幾乎平塗：只留一點點凹處陰影和上亮下暗
    ids = np.argmin([l.dist(p) for l in L], 0); c = np.zeros((len(p), 3), F)
    for i, l in enumerate(L):
        q = ids == i
        if q.any(): c[q] = l.color(p[q])
    n = grad(L, p); ao = np.ones(len(p), F)
    for s, w in ((.03, .3), (.1, .3)): ao -= w * np.clip(1 - np.maximum(field(L, p + n * s), 0) / s, 0, 1) * .5
    k = (.93 + .07 * n[:, 1]) * (.72 + .28 * np.clip(ao * 1.1, 0, 1)); g = np.array([l.glow for l in L])[ids]; return np.where(g[:, None] > 1, c, np.clip(c * k[:, None], 0, 1)), ids
_rich = clay.shade
def mix(L, p, floor=True): a, i = _rich(L, p); b, _ = flat(L, p); return a * .5 + b * .5, i
clay.shade = mix
G = .2 # 自己發一點光，暗處也是乾淨的顏色
WHITE, INK, GOLD, FURW = 0xfff8e6, 0x35264f, 0xf5b93a, 0xfff3dc
def lump(c, k=.02, **o): return Lump('x', k, c, glow=o.pop('glow', G), edge=0, **o)
def dumb(L, b, P, r, kn, out): # 卡通骨頭：兩端各兩個圓球；b＝每一段綁的骨頭
    for i in range(len(P) - 1): L.add(b[i], curve([P[i], P[i + 1]], r))
    for p, bb, s in ((P[0], b[0], -1), (P[-1], b[-1], 1)):
        for q in (1, -1): L.add(bb, ell(tuple(np.array(p) + np.array(out) * q * kn * .72), (kn, kn, kn)), .02)
def bone(): # 簡單骨頭、大圓頭
    c, r = (0, 1.8, -.01), (.5, .46, .44); B = lump(WHITE, .05); mouth = lambda p, k: np.where((((np.abs(p[:, 1] - 1.42) < .014) & (np.abs(p[:, 0]) < .19)) | ((np.abs((np.abs(p[:, 0]) + .05) % .1 - .05) < .012) & (np.abs(p[:, 1] - 1.42) < .05) & (np.abs(p[:, 0]) < .17)))[:, None] & (p[:, 2] > .1)[:, None], A(.3, .2, .42), k)
    B.paint = mouth; B.add('head', ell(c, r)).add('head', box((0, 1.44, .1), (.25, .13, .22), .08), .06)
    E, P, N = lump(INK, glow=.05), lump(0x8dffb0, glow=1.5), lump(INK, glow=.05)
    for s, _ in SIDES: E.add('head', ell(m(s, .2, 1.76, .4), (.135, .15, .07), rot(0, s * .42, 0))); P.add('head', ell(m(s, .2, 1.79, .458), (.05, .055, .03)))
    N.add('head', ell((.022, 1.6, .405), (.028, .034, .03))).add('head', ell((-.022, 1.6, .405), (.028, .034, .03))); head = [B, E, P, N]
    b = lump(WHITE, .012); b.add('chest', curve([(0, 1.24, .02), (0, .78, .02)], [.06, .055]))
    for y, w in ((1.14, .25), (.985, .27), (.835, .2)):
        for s, _ in SIDES: b.add('chest', curve([m(s, .09, y + .02, .1), m(s, w, y, .03), m(s, w * .8, y, -.11), m(s, .03, y + .02, -.14)], .046))
    b.add('hips', ell((0, .6, 0), (.1, .06, .09)))
    for s, q in SIDES:
        b.add('hips', ell(m(s, .12, .62, 0), (.12, .09, .1)), .03); dumb(b, ['upperarm' + q, 'lowerarm' + q], [m(s, .34, 1.21, 0), m(s, .5, 1.21, 0), m(s, .7, 1.21, 0)], .047, .058, (0, 1, 0)); b.add('hand' + q, ell(m(s, .9, 1.2, 0), (.13, .1, .115))).add('hand' + q, ell(m(s, .86, 1.2, .11), (.05, .05, .06)), .02)
        dumb(b, ['upperleg' + q, 'lowerleg' + q], [m(s, .165, .45, 0), m(s, .17, .34, 0), m(s, .17, .215, 0)], .05, .056, (1, 0, 0)); b.add('foot' + q, ell(m(s, .19, .075, .07), (.13, .075, .2)))
    C = lump(0x2fb877, .05).add('chest', ring((0, 1.29, 0), .2, .085, None, (1.1, 1), .8)).add('chest', curve([(.1, 1.24, .2), (.15, 1.02, .25)], [.07, .085])); body = [b, C]; return head, body
def orc(): # 圓臉、圓肚子
    c, r = (0, 1.8, .02), (.52, .44, .44); g = 0x78b843; sm = lambda p: np.abs(p[:, 1] - 1.535 - .55 * p[:, 0] ** 2)
    def face(p, k): k = np.where(((sm(p) < .016) & (np.abs(p[:, 0]) < .25) & (p[:, 2] > .2))[:, None], A(.22, .33, .14), k); return np.where(((np.hypot(np.abs(p[:, 0]) - .36, (p[:, 1] - 1.62) * 1.3) < .075) & (p[:, 2] > .1))[:, None], A(1, .55, .55), k)
    H = lump(g, .07, paint=face).add('head', ell(c, r)).add('head', ell((0, 1.6, .06), (.47, .25, .4))); ear = lump(g, .03); inn = lump(0xffa0a8)
    for s, _ in SIDES: H.add('head', curve([m(s, .46, 1.8, -.02), m(s, .68, 1.88, -.05), m(s, .86, 1.98, -.08)], [.13, .12, .03]), .05); inn.add('head', curve([m(s, .58, 1.84, .065), m(s, .74, 1.91, .03)], [.05, .035]))
    E, P, BR = lump(INK, glow=.05), lump(WHITE, glow=.8), lump(0x4f8a26)
    for s, _ in SIDES: E.add('head', ell(m(s, .215, 1.775, .42), (.078, .095, .05), rot(0, s * .45, 0))); P.add('head', ell(m(s, .195, 1.81, .475), (.028, .032, .02)))
    [BR.add('head', curve([m(s, .1, 1.87, .455), m(s, .31, 1.93, .395)], [.034, .026])) for s, _ in SIDES]; N = lump(0x6fbd38).add('head', ell((0, 1.67, .46), (.085, .06, .06))); head = [H, inn, E, P, BR, N]
    b = lump(g, .07, paint=lambda p, k: np.where(((np.hypot(p[:, 0] / .29, (p[:, 1] - .95) / .28) < 1) & (p[:, 2] > .1))[:, None], A(.86, .95, .6), k)); b.add('spine', ell((0, .92, .02), (.43, .36, .37))).add('chest', ell((0, 1.18, 0), (.37, .24, .29)))
    P2 = lump(0x7a5238, .04).add('hips', ell((0, .66, .01), (.42, .2, .36)))
    for s, q in SIDES:
        b.add('upperarm' + q, curve([m(s, .36, 1.22, 0), m(s, .66, 1.23, 0)], [.17, .15])).add('lowerarm' + q, curve([m(s, .66, 1.23, 0), m(s, .9, 1.24, 0)], [.15, .145])).add('hand' + q, ell(m(s, 1.06, 1.235, 0), (.19, .15, .17))).add('hand' + q, ell(m(s, 1.0, 1.235, .16), (.07, .07, .08)), .03)
        P2.add('upperleg' + q, curve([m(s, .22, .6, 0), m(s, .23, .4, 0)], [.2, .19])); b.add('lowerleg' + q, curve([m(s, .23, .4, 0), m(s, .23, .14, 0)], [.15, .14])).add('foot' + q, ell(m(s, .25, .1, .08), (.17, .1, .24)))
    return head, [b, P2]

def cape(col, w, y1, trim, z=-.2): # 一整片披風，下擺金邊或毛邊
    C = lump(col, .05, paint=lambda p, c: c * (.93 + .1 * np.sin(p[:, 0] * 22))[:, None]); T = lump(trim, .04)
    for i in range(7):
        x = (i - 3) / 3 * w; C.add('chest', curve([(x * .5, 1.27, z), (x * .8, .9, z - .1), (x * .92, .6, z - .15)], [.11, .12, .12])).add('spine', curve([(x * .92, .6, z - .15), (x, y1, z - .24)], [.12, .1]))
    T.add('spine', curve([(-w - .04, y1, z - .24), (0, y1 - .03, z - .27), (w + .04, y1, z - .24)], .1)); return [C, T]
def pads(r, x, col=GOLD):
    L = lump(col, .02); T = lump(0xfff6d8, .01)
    for s, q in SIDES: L.add('upperarm' + q, ell(m(s, x, 1.28, 0), (r, r * .85, r))); T.add('upperarm' + q, ring(m(s, x + .02, 1.2, 0), r * .97, .035))
    return [L, T]
def king(): # 無燈王
    c, r = (0, 1.8, -.01), (.5, .46, .44); head, body = bone(); CR = lump(GOLD, .03, glow=.3); VE = lump(0x1d7a55, .03); JW = lump(0x8dffb0, .005, glow=1.4)
    CR.add('head', lambda p: np.maximum(np.abs(np.hypot(p[:, 0], (p[:, 2] + .04) * 1.08) - .46 - (p[:, 1] - 2.1) * .2) - .04, np.abs(p[:, 1] - 2.1) - .11) * .95); VE.add('head', ell((0, 2.14, -.04), (.42, .24, .39)))
    for i in range(7):
        a = i / 7 * 6.283 + 1.571; u, v = np.cos(a), np.sin(a); t = .5 if i == 0 else .34; CR.add('head', curve([(u * .48, 2.17, v * .445 - .04), (u * .56, 2.17 + t, v * .52 - .04)], [.11, .035]), .04).add('head', ell((u * .565, 2.2 + t, v * .525 - .04), (.065, .065, .065))); JW.add('head', ell((u * .5, 2.1, v * .465 - .04), (.055, .065, .055)))
    BR = lump(0xfff8e6, .03); [BR.add('head', curve([m(s, .07, 1.9, .42), m(s, .33, 1.985, .3)], [.045, .04])) for s, _ in SIDES] # 皺著眉頭
    head += [VE, CR, JW, BR]; er = lump(FURW, .05, paint=lambda p, k: np.where((np.sin(p[:, 0] * 24 + 1) * np.sin(p[:, 2] * 24) * np.sin(p[:, 1] * 24) > .45)[:, None], A(.16, .13, .2), k)); er.add('chest', ring((0, 1.27, -.01), .29, .12, rot(.1), (1.15, 1), .85)); body = [body[0], er, lump(GOLD, glow=.3).add('chest', ell((0, 1.2, .33), (.085, .085, .05)))] + cape(0x1d7a55, .62, .16, FURW) + pads(.2, .37)
    return head, body, S.bone('hero')[2:]
def chief(): # 裂山
    c, r = (0, 1.8, .02), (.52, .44, .44); head, body = orc(); T2 = lump(0xfff0bc, .01); [T2.add('head', curve([m(s, .17, 1.5, .5), m(s, .23, 1.56, .58), m(s, .27, 1.74, .585)], [.085, .08, .03])) for s, _ in SIDES]; head.append(T2)
    I = lump(0x4a5674, .03, glow=.14).add('head', both(ell(c, (.575, .5, .495)), half((0, -1, .16), -1.95))).add('head', curve([(0, 2.16, .33), (0, 2.31, 0), (0, 2.14, -.33)], .06)); g = lump(GOLD, glow=.3).add('head', lambda p: np.maximum(ell(c, (.605, .53, .525))(p), np.abs(p @ (A(0, 1, -.16) / 1.0127) - 1.95 / 1.0127) - .06)); H = lump(0xffe9b8, .02)
    for s, _ in SIDES: H.add('head', curve([m(s, .48, 2.07, 0), m(s, .74, 2.12, .03), m(s, .88, 2.34, .08), m(s, .82, 2.62, .14)], [.14, .13, .1, .02])); g.add('head', ring(m(s, .55, 2.085, 0), .135, .04, rot(0, 0, s * 1.35)))
    R = lump(0xe8408c, .03, paint=lambda p, k: k * (.94 + .08 * np.sin(p[:, 0] * 50))[:, None]); [R.add('head', curve([(x, 1.44, .36), (x * 1.08, 1.28, .42), (x * .95, y, .4)], [.12, .115, .03])) for x, y in ((0, .98), (.15, 1.04), (-.15, 1.04), (.29, 1.16), (-.29, 1.16))]; [R.add('head', curve([m(s, .46, 1.72, .12), m(s, .42, 1.54, .2), m(s, .3, 1.42, .32)], [.06, .09, .1])) for s, _ in SIDES]
    for i in range(3): R.add('head', curve([(0, 2.3, .12 - i * .16), (0, 2.58 - i * .05, .04 - i * .22)], [.09, .06]))
    g.add('head', ring((0, 1.14, .41), .085, .035)); head += [I, g, H, R]
    FU = lump(0x9a6c48, .06, paint=lambda p, k: k * (.9 + .16 * np.sin(p[:, 0] * 30 + p[:, 2] * 22))[:, None])
    for i in range(14): a = i / 14 * 6.283; FU.add('chest', curve([(np.cos(a) * .24, 1.4, np.sin(a) * .2 - .04), (np.cos(a) * .42, 1.27, np.sin(a) * .36 - .04), (np.cos(a) * .47, 1.1, np.sin(a) * .41 - .04)], [.09, .1, .04]), .04)
    b = lump(0x6b4128).add('hips', lambda p: np.maximum(np.abs(np.hypot(p[:, 0] / .44, (p[:, 2] - .01) / .38) - 1) * .38 - .035, np.abs(p[:, 1] - .78) - .07)); K = lump(GOLD, glow=.3).add('hips', ell((0, .78, .4), (.13, .12, .05))); cu = lump(GOLD, glow=.25); [cu.add('lowerarm' + q, curve([m(s, .74, 1.23, 0), m(s, .88, 1.24, 0)], .175), .01) for s, q in SIDES]
    body += [FU, b, K, cu] + cape(0xa3245f, .62, .22, GOLD, -.24) + pads(.27, .5, 0x4a5674); return head, body, S.orc('hero')[2:]
if __name__ == '__main__':
    f = sys.argv[1]; d = sys.argv[2] if len(sys.argv) > 2 else '../assets'; h, b, ex = (king if f == 'bone' else chief)(); build(f'{d}/s_hero{f}.glb', [part('head', h, .0125, 2700), part('body', b, .0125, 2700)] + ex, BONES, size=1024)
