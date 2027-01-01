"""雕刻工具：用「會互相融合的黏土塊」定義形狀，再用 Blender 減面、攤 UV，最後把顏色和明暗畫進貼圖。
座標跟遊戲一樣：x 左右、y 高、z 前。每塊黏土綁一根骨頭，融合的地方權重也跟著融合。"""
import json, struct, io, numpy as np
from skimage import measure
from PIL import Image
F = np.float32
RANGE = 4 # 座標存成 -4～4 的整數
A = lambda *v: np.array(v, F)

def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(F)
def ell(c, r, q=None):
    c, r = A(*c), A(*r)
    def f(p):
        v = p - c
        if q is not None: v = v @ q
        a = np.linalg.norm(v / r, axis=1); b = np.linalg.norm(v / (r * r), axis=1); return np.where(b > 1e-6, a * (a - 1) / np.maximum(b, 1e-6), -r.min())
    return f
def curve(pts, rad):
    P = [A(*p) for p in pts]; rad = rad if hasattr(rad, '__len__') else [rad] * len(P)
    def f(p):
        d = None
        for a, b, ra, rb in zip(P, P[1:], rad, rad[1:]):
            u = b - a; t = np.clip((p - a) @ u / max(u @ u, 1e-9), 0, 1); e = np.linalg.norm(p - a - t[:, None] * u, axis=1) - (ra + (rb - ra) * t); d = e if d is None else np.minimum(d, e)
        return d
    return f
def box(c, h, r=.02, q=None):
    c, h = A(*c), A(*h)
    def f(p):
        v = p - c
        if q is not None: v = v @ q
        w = np.abs(v) - h + r; return np.linalg.norm(np.maximum(w, 0), axis=1) + np.minimum(w.max(1), 0) - r
    return f
def ring(c, R, r, q=None, sq=(1, 1), flat=1): # 躺平的圈；sq 壓扁、flat 高度倍率
    c = A(*c)
    def f(p):
        v = p - c
        if q is not None: v = v @ q
        a = np.hypot(np.hypot(v[:, 0] / sq[0], v[:, 2] / sq[1]) - R, v[:, 1] / flat); return (a - r) * min(1, flat)
    return f
def smooth(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h), h # h＝a 佔多少

class Lump: # 一種材質：裡面的塊會融合，跟別的材質之間是乾淨的邊
    def __init__(s, name, k, col, tau=.045, glow=0, paint=None, edge=.35): s.name, s.k, s.col, s.tau, s.glow, s.paint, s.edge, s.P = name, k, A(*hexc(col)), tau, glow, paint, edge, []
    def add(s, bone, f, k=None, col=None): s.P.append(('+', bone, f, s.k if k is None else k, s.col if col is None else A(*hexc(col)))); return s
    def cut(s, f, k=.02, col=None): s.P.append(('-', None, f, k, None if col is None else A(*hexc(col)))); return s
    def warp(s, g): s.P.append(('~', None, g, 0, None)); return s # 讓表面起伏：g(p) 加到距離上
    def dist(s, p):
        d = None
        for op, _, f, k, _ in s.P:
            if op == '~': d = d + f(p); continue
            e = f(p)
            if op == '+': d = e if d is None else smooth(d, e, k)[0]
            else: d = -smooth(-d, e, k)[0]
        return d
    def color(s, p):
        d = None; c = None
        for op, _, f, k, col in s.P:
            if op == '~': d = d + f(p); continue
            e = f(p)
            if d is None: d, c = e, np.repeat(col[None], len(p), 0); continue
            if op == '+': d, h = smooth(d, e, k)
            else:
                m, h = smooth(-d, e, k); d = -m
                if col is None: continue
            c = col + (c - col) * h[:, None]
        return s.paint(p, c) if s.paint else c
    def weights(s, p, bones):
        W = np.zeros((len(p), len(bones)), F); L = [(b, f(p)) for op, b, f, _, _ in s.P if op == '+']; m = np.min([d for _, d in L], 0)
        for b, d in L: W[:, bones.index(b)] = np.maximum(W[:, bones.index(b)], np.exp(-(d - m) / s.tau))
        W[W < .04] = 0; return W / W.sum(1, keepdims=True)
def hexc(h): return h if hasattr(h, '__len__') else [((h >> s & 255) / 255) for s in (16, 8, 0)]
def lin(c): return np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
def noise(p, f, seed=0):
    q = p * f + seed * 7.3; return (np.sin(q[:, 0] * 1.7 + 1.3 * np.sin(q[:, 1] * 1.1)) + np.sin(q[:, 1] * 1.9 + 1.1 * np.sin(q[:, 2] * 1.3)) + np.sin(q[:, 2] * 1.6 + 1.2 * np.sin(q[:, 0] * .9))) / 3
def field(L, p): return np.min([l.dist(p) for l in L], 0)
def chunks(f, p, n=200000): return np.concatenate([f(p[i:i + n]) for i in range(0, len(p), n)])

def march(L, lo, hi, h): # 先粗略找出表面在哪幾塊，再細算
    lo, hi = np.array(lo), np.array(hi); B = 12; n = (np.ceil((hi - lo) / h / B).astype(int)) * B + 1; V = np.full(n, 1., F)
    g = np.stack(np.meshgrid(*[np.arange(0, m - 1, B) for m in n], indexing='ij'), -1).reshape(-1, 3); mid = (lo + (g + B / 2) * h).astype(F); d = chunks(lambda q: field(L, q), mid); near = np.abs(d) < h * B * 1.9
    o = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for a, e in zip(g[~near], d[~near]): V[a[0]:a[0] + B + 1, a[1]:a[1] + B + 1, a[2]:a[2] + B + 1] = e
    G = g[near]; Q = (G[:, None] + o[None]).reshape(-1, 3); v = chunks(lambda q: field(L, q), (lo + Q * h).astype(F)); V[Q[:, 0], Q[:, 1], Q[:, 2]] = v
    P, T, _, _ = measure.marching_cubes(V, 0); return (lo + P * h).astype(F), T.copy()
def grad(L, p, e=.004):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], F); g = sum(q * field(L, p + q * e)[:, None] for q in k); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
def shade(L, p, floor=True): # 手繪感：凹處暗、稜線亮、朝上亮朝下暗
    ids = np.argmin([l.dist(p) for l in L], 0); c = np.zeros((len(p), 3), F); edge = np.zeros(len(p), F)
    for i, l in enumerate(L):
        m = ids == i
        if m.any(): c[m] = l.color(p[m]); edge[m] = l.edge
    n = grad(L, p); ao = np.ones(len(p), F)
    for s, w in ((.02, .5), (.05, .45), (.11, .4), (.2, .3)): ao -= w * np.clip(1 - np.maximum(field(L, p + n * s), 0) / s, 0, 1) * .62
    ao = np.clip(ao * 1.12, .2, 1); cav = np.clip((field(L, p + n * .012) + field(L, p - n * .012)) / .012, -1, 1) # 不準但便宜
    n2 = grad(L, p, .03); conv = np.clip(np.einsum('ij,ij->i', n, n2), 0, 1); rim = np.clip((1 - conv) * 5, 0, 1) * np.clip(ao * 1.6 - .5, 0, 1)
    top = .5 + .5 * n[:, 1]; k = (.7 + .4 * top) * (.36 + .64 * ao); g0 = c @ np.array([.3, .6, .1], F); sat = 1 + .35 * (1 - np.clip(k, 0, 1)); c1 = np.clip(g0[:, None] + (c - g0[:, None]) * sat[:, None], 0, 1); out = c1 * k[:, None] * np.stack([.96 + .08 * top, .94 + .07 * top, 1.06 - .1 * top], 1)
    out = out + (1 - out) * (rim * edge * .75)[:, None] * np.array([1, .97, .88]); g = np.array([l.glow for l in L])[ids]; return np.where(g[:, None] > 1, c, np.clip(out, 0, 1)), ids

def decimate(P, T, n, keep=None): # Blender：補乾淨、減面
    import bpy; me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], T.tolist()); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = n / len(T)
    if keep is not None: g = ob.vertex_groups.new(name='k'); w = keep(P); [g.add([i], float(x), 'REPLACE') for i, x in enumerate(w)]; m.vertex_group = 'k'; m.vertex_group_factor = 1; m.invert_vertex_group = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); ev.calc_loop_triangles(); p = np.array([v.co[:] for v in ev.vertices], F); t = np.array([q.vertices[:] for q in ev.loop_triangles]); bpy.data.objects.remove(ob); return p, t
def unwrap(P, T, margin=.006):
    import bpy; me = bpy.data.meshes.new('u'); me.from_pydata(P.tolist(), [], T.tolist()); ob = bpy.data.objects.new('u', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=margin, area_weight=.6); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.array([l.uv[:] for l in me.uv_layers.active.data], F).reshape(-1, 3, 2); t = np.array([p.vertices[:] for p in me.polygons]); bpy.data.objects.remove(ob); return t, uv
def project(L, p, it=4):
    for _ in range(it): p = p - grad(L, p) * np.clip(field(L, p), -.03, .03)[:, None]
    return p

def build(out, parts, bones, size=512): # parts：[(名稱, [Lump], lo, hi, 格子大小, 三角形數, 保留細節的函式, AO 用的全部 Lump)]
    AP, AT, own, o = [], [], [], 0
    for i, (name, L, lo, hi, h, n, keep) in enumerate(parts):
        P, T = march(L, lo, hi, h); p, t = decimate(P, T, n, keep)
        while len(t) > n * 1.08:
            c = len(t); p, t = decimate(p, t, n)
            if len(t) > c * .97: break
        p = project(L, p, 2); print(name, len(T), '->', len(t), flush=True); AP.append(p); AT.append(t + o); own += [i] * len(t); o += len(p)
    P, T = np.concatenate(AP), np.concatenate(AT); own = np.array(own); big = P.copy(); hd = np.unique(T[own == 0]); big[hd] = big[hd] * 1.75 + [0, 5, 0]
    for i, q in enumerate(parts):
        if q[0] in ('off', 'back'): j = np.unique(T[own == i]); big[j] = big[j] * 1.5 + [0, -12 - 6 * i, 0]
    T, uv = unwrap(big, T); # 臉在貼圖上分到大一點的位置
    S = size; tex = np.zeros((S, S, 3), F); done = np.zeros((S, S), bool); pos = np.zeros((S, S, 3), F); who = np.full((S, S), -1)
    for t, u, w in zip(T, uv, own): # 每個貼圖點對回立體的位置
        q = u * [S, S]; a, b = np.floor(q.min(0) - 1).astype(int).clip(0, S - 1), np.ceil(q.max(0) + 1).astype(int).clip(0, S - 1); X, Y = np.meshgrid(np.arange(a[0], b[0] + 1), np.arange(a[1], b[1] + 1)); v0, v1, v2 = q; den = (v1[0] - v0[0]) * (v2[1] - v0[1]) - (v2[0] - v0[0]) * (v1[1] - v0[1])
        if abs(den) < 1e-9: continue
        x, y = X + .5 - v0[0], Y + .5 - v0[1]; l1 = (x * (v2[1] - v0[1]) - y * (v2[0] - v0[0])) / den; l2 = (y * (v1[0] - v0[0]) - x * (v1[1] - v0[1])) / den; m = (l1 > -.12) & (l2 > -.12) & (l1 + l2 < 1.12); inside = (l1 >= 0) & (l2 >= 0) & (l1 + l2 <= 1); m &= inside | ~done[Y, X]
        l1, l2 = np.clip(l1, 0, 1)[m], np.clip(l2, 0, 1)[m]; pp = P[t[0]] + l1[:, None] * (P[t[1]] - P[t[0]]) + l2[:, None] * (P[t[2]] - P[t[0]]); pos[Y[m], X[m]] = pp; who[Y[m], X[m]] = w; done[Y[m] , X[m]] |= inside[m]
    for i, (_, L, *_r) in enumerate(parts):
        m = who == i; p = project(L, pos[m]); tex[m] = np.concatenate([shade(L, p[j:j + 60000])[0] for j in range(0, len(p), 60000)])
    m = who >= 0
    for _ in range(6): # 邊緣往外擴，縮小時才不會漏底色
        acc = np.zeros_like(tex); cnt = np.zeros((S, S)); 
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): r = np.roll(m, (dy, dx), (0, 1)); acc += np.roll(tex, (dy, dx), (0, 1)) * r[..., None]; cnt += r
        f = ~m & (cnt > 0); tex[f] = acc[f] / cnt[f][:, None]; m = m | f
    img = Image.fromarray((tex * 255).round().clip(0, 255).astype(np.uint8)); bio = io.BytesIO(); img.save(bio, 'JPEG', quality=86); jpg = bio.getvalue() # v 由上往下，跟 glTF 一樣
    prims = []; blob = b''; views = []; acc = []
    def pad(a, n=None): n = n or (len(a[0]) + 1); return np.concatenate([a, np.zeros((len(a), n - a.shape[1]), a.dtype)], 1)
    def push(a, ty, ct, tgt=34962, stride=None, norm=False): # 數字存成小格式，檔案只剩一半
        nonlocal blob; b = a.tobytes(); blob += b'\0' * (-len(blob) % 4); v = dict(buffer=0, byteOffset=len(blob), byteLength=len(b), target=tgt)
        if stride: v['byteStride'] = stride
        views.append(v); d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a), type=ty)
        if norm: d['normalized'] = True
        if stride == 8: d.update(min=a[:, :3].min(0).tolist(), max=a[:, :3].max(0).tolist())
        blob += b; acc.append(d); return len(acc) - 1
    meshes = []; total = 0
    for i, (name, L, *_r) in enumerate(parts):
        t = T[own == i]; u = uv[own == i]; key = np.concatenate([t.reshape(-1, 1), np.round(u.reshape(-1, 2) * 8192)], 1); uq, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = t.reshape(-1)[ix]; p = P[vi]; n = grad(L, p, .008); ids = np.argmin([l.dist(p) for l in L], 0)
        W = np.zeros((len(p), len(bones)), F); gl = np.zeros(len(p), F)
        for j, l in enumerate(L):
            m = ids == j
            if m.any(): W[m] = l.weights(p[m], bones); gl[m] = l.glow
        o4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o4, 1); w4 /= w4.sum(1, keepdims=True); inv = inv.reshape(-1); total += len(t)
        at = dict(POSITION=push(pad(np.round(p / RANGE * 32767).astype(np.int16)), 'VEC3', 5122, stride=8, norm=True), NORMAL=push(pad(np.round(n * 127).astype(np.int8)), 'VEC3', 5120, stride=4, norm=True), TEXCOORD_0=push(np.round(np.clip(u.reshape(-1, 2)[ix], 0, 1) * 65535).astype(np.uint16), 'VEC2', 5123, norm=True), JOINTS_0=push(o4.astype(np.uint8), 'VEC4', 5121), WEIGHTS_0=push(np.round(w4 * 255).astype(np.uint8), 'VEC4', 5121, norm=True), _GLOW=push(pad(np.round(np.clip(gl / 2, 0, 1) * 255).astype(np.uint8)[:, None], 4), 'SCALAR', 5121, stride=4, norm=True)); meshes.append(dict(name=name, primitives=[dict(attributes=at, indices=push(inv.astype(np.uint16), 'SCALAR', 5123, 34963), material=0)]))
    blob += b'\0' * (-len(blob) % 4); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(jpg))); blob += jpg; blob += b'\0' * (-len(blob) % 4)
    J = dict(asset=dict(version='2.0', generator='ember-empire clay.py + Blender'), scene=0, scenes=[dict(nodes=list(range(len(meshes))))], nodes=[dict(name=m['name'], mesh=i) for i, m in enumerate(meshes)], meshes=meshes, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))], images=[dict(bufferView=len(views) - 1, mimeType='image/jpeg')], samplers=[dict(magFilter=9729, minFilter=9987)], textures=[dict(source=0, sampler=0)], materials=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0))], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], extras=dict(bones=bones, range=RANGE))
    j = json.dumps(J).encode(); j += b' ' * (-len(j) % 4); open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x004E4942) + blob); img.save(out.replace('.glb', '.png')); print(out, 'tri', total, 'KB', (28 + len(j) + len(blob)) // 1024, flush=True)
