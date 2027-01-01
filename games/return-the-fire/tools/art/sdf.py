# 3D 形狀 → 像素圖。形狀用數學描述（距離場），一格一格投射，直接算出「第幾號色」。
# 座標：x 往右、y 往北（畫面往上）、z 往上，單位是像素。從前上方往下看：畫面 y = KY*y + K*z，球看起來還是圓的。地板另外畫。
import numpy as np
from palette import RAMP, TONES
K, KY = .8, .6
L = np.array([-.5, -.42, .76]); L = L/np.linalg.norm(L)
SS = 3   # 每格取 3×3 個點

def rot(ax=0, ay=0, az=0):
    a, b, c = np.radians([ax, ay, az])
    X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X

# ---------- 形狀：f(p) → 距離 ----------
def ball(r):
    r = np.array([r]*3 if np.isscalar(r) else r, float)
    def f(p):
        q = p/r; k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q/r, axis=-1)
        return k0*(k0-1)/np.maximum(k1, 1e-6)
    return f
def box(s, r=0):
    s = np.array(s, float)/2 - r
    return lambda p: (lambda q: np.linalg.norm(np.maximum(q, 0), axis=-1)+np.minimum(q.max(-1), 0)-r)(np.abs(p)-s)
def cap(a, b, r, r2=None):
    a, b = np.array(a, float), np.array(b, float); ba = b-a; bb = ba@ba; r2 = r if r2 is None else r2
    def f(p):
        t = np.clip(((p-a)@ba)/bb, 0, 1)
        return np.linalg.norm(p-a-t[..., None]*ba, axis=-1)-(r+(r2-r)*t)
    return f
def cyl(r, h, rd=0):
    def f(p):
        d = np.stack([np.linalg.norm(p[..., :2], axis=-1)-r+rd, np.abs(p[..., 2])-h/2+rd], -1)
        return np.linalg.norm(np.maximum(d, 0), axis=-1)+np.minimum(d.max(-1), 0)-rd
    return f
def cone(r0, r1, h, rd=0):   # z 由 0 到 h
    s = np.array([h, r0-r1]); s = s/np.linalg.norm(s)
    def f(p):
        q = np.linalg.norm(p[..., :2], axis=-1); z = p[..., 2]
        side = (q-r0)*s[0]+z*s[1]
        return np.maximum(np.maximum(side, -z), z-h)-rd
    return f
def roof(w, d, h, over=0):   # 兩坡屋頂，屋脊沿 x；z 由 0 到 h
    n = np.array([h, d/2]); n = n/np.linalg.norm(n)
    def f(p):
        a = np.abs(p[..., 1])*n[0]+(p[..., 2]-h)*n[1]
        return np.maximum(np.maximum(a, np.abs(p[..., 0])-w/2), -p[..., 2])
    return f
def torus(R, r):
    return lambda p: np.hypot(np.linalg.norm(p[..., :2], axis=-1)-R, p[..., 2])-r

class Scene:
    def __init__(s): s.parts = []; s.dots = []; s.M = [(np.eye(3), np.zeros(3))]
    def push(s, at=(0, 0, 0), r=(0, 0, 0)):
        R, t = s.M[-1]; s.M.append((R @ rot(*r), t + R @ np.array(at, float))); return s
    def pop(s): s.M.pop(); return s
    # k：跟前面的形狀融在一起的程度；mat：色帶名字，或 f(局部座標, 法線) → (色帶編號, 明暗加減)
    def add(s, f, mat, at=(0, 0, 0), r=(0, 0, 0), k=0, cut=False, lift=0):
        R, t = s.M[-1]; s.parts.append((f, mat, R @ rot(*r), t + R @ np.array(at, float), k, cut, lift)); return s
    def dot(s, at, ramp, tone, w=1, h=1, vis=True):   # 最後點上去的像素（眼睛、扣子）
        R, t = s.M[-1]; s.dots.append((t + R @ np.array(at, float), ramp, tone, w, h, vis)); return s
    def field(s, P, mats=False):
        D = np.full(P.shape[:-1], 1e3); I = np.full(P.shape[:-1], -1)
        for i, (f, m, R, t, k, cut, _) in enumerate(s.parts):
            d = f((P-t) @ R)
            if cut: D = np.maximum(D, -d); continue
            if k > 0:
                h = np.clip(.5+.5*(D-d)/k, 0, 1); near = d < D; D = D*(1-h)+d*h-k*h*(1-h)
            else: near = d < D; D = np.minimum(D, d)
            if mats: I = np.where(near, i, I)
        return (D, I) if mats else D

def hsh(a, b=0): return (np.sin(a*127.1+b*311.7)*43758.5453) % 1

Z = 1.5   # 一個地圖單位畫成幾格。改這個數字就能重算全部的圖
def render(sc, W, H, ox=None, oy=None, outline=True, ao=True, soft=0):
    """回傳 H×W 的色號圖（0＝透明）。ox、oy：腳底在圖裡的位置。"""
    ox = W/2 if ox is None else ox; oy = H-3 if oy is None else oy; W = int(np.ceil(W*Z)); H = int(np.ceil(H*Z))
    n = SS; g = (np.arange(n)+.5)/n
    X = (np.arange(W)[:, None]+g).ravel()/Z-ox; Y = oy-(np.arange(H)[:, None]+g).ravel()/Z
    sx, sy = np.meshgrid(X, Y)
    zt = 190.; P = np.stack([sx, (sy-K*zt)/KY, np.full_like(sx, zt)], -1).reshape(-1, 3)
    d = np.array([0, K/KY, -1.]); dl = np.linalg.norm(d); d = d/dl
    T = np.zeros(len(P)); alive = np.ones(len(P), bool); hit = np.zeros(len(P), bool); far = (zt+12)*dl
    for _ in range(110):
        i = np.where(alive)[0]
        if not len(i): break
        D = sc.field(P[i]+T[i][:, None]*d); T[i] += np.maximum(D*.85, .03)
        h = D < .06; hit[i[h]] = True; alive[i[h]] = False; alive[i[T[i] > far]] = False
    Q = P+T[:, None]*d
    ramp = np.zeros(len(P), int); shade = np.zeros(len(P))
    i = np.where(hit)[0]
    if len(i):
        q = Q[i]; e = .25; N = np.stack([sc.field(q+e*np.eye(3)[a])-sc.field(q-e*np.eye(3)[a]) for a in range(3)], -1)
        N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-6)
        _, I = sc.field(q, True); s = N @ L*.5+.5
        if ao:
            o = 0
            for st in (1.5, 3.5, 6): o = o+np.clip((st-sc.field(q+N*st))/st, 0, 1)
            s = s-o*.13
            # 影子：往光的方向走幾步
            t = 2.; sh = np.ones(len(i))
            for _ in range(9): dd = sc.field(q+N*.6+L*t); sh = np.minimum(sh, np.clip(dd/1.5+.4, 0, 1)); t += 2.6
            s = s-(1-sh)*.17
        r = np.zeros(len(i), int)
        for j, (f, m, R, tt, k, cut, lift) in enumerate(sc.parts):
            w = I == j
            if not w.any(): continue
            if callable(m):
                a, b = m((q[w]-tt) @ R, N[w] @ R); r[w] = a; s[w] += b
            else: r[w] = RAMP[m]
            s[w] += lift
        ramp[i] = r; shade[i] = s
    sh3 = (H, n, W, n); hit = hit.reshape(sh3); ramp = ramp.reshape(sh3); shade = shade.reshape(sh3)
    dep = (T*1.).reshape(sh3)
    out = np.zeros((H, W), np.uint8); tone = np.zeros((H, W), int); rr = np.zeros((H, W), int); dp = np.full((H, W), 1e3)
    cov = hit.mean((1, 3)); th = np.array([.30, .47, .66, .84])
    for y in range(H):
        for x in range(W):
            if cov[y, x] < .5: continue
            h = hit[y, :, x]; rs = ramp[y, :, x][h]; v = np.bincount(rs); a = v.argmax(); rr[y, x] = a
            tone[y, x] = np.searchsorted(th, shade[y, :, x][h][rs == a].mean()); dp[y, x] = np.median(dep[y, :, x][h])
    solid = cov >= .5
    # 單獨一格的雜點併到旁邊
    for y in range(1, H-1):
        for x in range(1, W-1):
            if solid[y, x]:
                nb = [(yy, xx) for yy, xx in ((y-1, x), (y+1, x), (y, x-1), (y, x+1)) if solid[yy, xx] and rr[yy, xx] == rr[y, x]]
                if len(nb) >= 3:
                    ts = [tone[q] for q in nb]
                    if tone[y, x] not in ts: tone[y, x] = int(np.median(ts))
    # 前後差很多的地方，後面那一格壓暗一階：形狀才分得開
    t2 = tone.copy()
    for y in range(H):
        for x in range(W):
            if solid[y, x]:
                for yy, xx in ((y-1, x), (y+1, x), (y, x-1), (y, x+1)):
                    if 0 <= yy < H and 0 <= xx < W and solid[yy, xx] and dp[y, x]-dp[yy, xx] > 3.2: t2[y, x] = max(0, tone[y, x]-1); break
    out[solid] = (rr*TONES+t2+1)[solid]
    for (p, rn, tn, w, h, vis) in sc.dots:
        w = max(1, int(w*Z+.5)); h = max(1, int(h*Z+.5)); x = int(round((p[0]+ox)*Z-.75)); y = int(round((oy-(KY*p[1]+K*p[2]))*Z-.75))
        if vis is True:   # 被擋住就不畫
            z0 = (zt-p[2])*dl
            if not (0 <= y < H and 0 <= x < W) or not solid[y, x] or z0-dp[y, x] > 2.6: continue
        for a in range(w):
            for b in range(h):
                if 0 <= y+b < H and 0 <= x+a < W and (solid[y+b, x+a] or vis == 'free'): out[y+b, x+a] = RAMP[rn]*TONES+tn+1; solid[y+b, x+a] = True
    if outline:
        res = out.copy()
        for y in range(H):
            for x in range(W):
                if out[y, x] == 0:
                    for yy, xx in ((y+1, x), (y, x+1), (y, x-1), (y-1, x)):
                        if 0 <= yy < H and 0 <= xx < W and out[yy, xx]:
                            res[y, x] = ((out[yy, xx]-1)//TONES)*TONES+1; break
        out = res
    return out
