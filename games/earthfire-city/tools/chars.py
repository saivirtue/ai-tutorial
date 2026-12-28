# 居民模型：每個人拆成幾塊（頭、身體、手、腳、表情），動作由遊戲程式擺
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils.bvhtree import BVHTree
import bmesh

SKIN, INK = '#f3c6a0', '#2a1d1c'
ROOTS = []

class Char:
    """hy 頭中心高、hr 頭半徑、sh 肩高、sx 肩寬、hip 腿高"""
    def __init__(s, name, hy, hr, sh, sx, hip, legx=.13):
        s.n, s.hy, s.hr, s.sh, s.sx, s.hip, s.lx = name, hy, hr, sh, sx, hip, legx
        s.parts = []
    def part(s, key, objs, origin=(0, 0, 0)):
        o = join(objs, f'{s.n}.{key}', origin); s.parts.append(o); return o
    def face(s, skin, eye=.052, gap=.15, ey=0, blush='#ee8f7c', mouth=INK, eyecol=INK, brow=None, white=True):
        R, z = s.hr, s.hy + ey
        def on(x, dz, out=.0):   # 頭表面上的點
            y = -math.sqrt(max(.01, R*R*1.0 - x*x - dz*dz)) - out
            return (x, y, s.hy+dz)
        o0 = (0, 0, s.hy)
        E = []
        for sx in (-1, 1):
            E.append(ball(on(sx*gap, ey, -.005), eye, mat(eyecol), (1, .5, 1.45)))
            if white: E.append(ball(on(sx*gap-.016, ey+.032, .02), eye*.34, mat('#ffffff'), (1, .5, 1), n=10))
        s.part('eyes', E, (0, 0, s.hy+ey))
        H = [tube([on(sx*gap-.055, ey-.01, .012), on(sx*gap, ey+.045, .012), on(sx*gap+.055, ey-.01, .012)], .014, mat(eyecol)) for sx in (-1, 1)]
        s.part('happy', H, o0)
        my = ey - R*.33
        s.part('smile', [tube([on(-.055, my+.018, .008), on(0, my-.018, .01), on(.055, my+.018, .008)], .012, mat(mouth))], o0)
        s.part('ooh', [ball(on(0, my-.005, -.004), .042, mat('#7b2f33'), (1, .45, 1.15), n=14)], o0)
        s.part('flat', [tube([on(-.045, my-.012, .008), on(0, my+.006, .01), on(.045, my-.012, .008)], .012, mat(mouth))], o0)
        ex = []
        for sx in (-1, 1):
            if blush: ex.append(ball(on(sx*(gap+.085), ey-.1, -.012), .05, mat(blush), (1.1, .35, .7), n=12))
            if brow:
                ex.append(tube([on(sx*(gap-.05), ey+.115, .012), on(sx*(gap+.06), ey+.125, .008)], .016 if brow != '#ffffff' else .02, mat(brow)))
        return ex
    def limbs(s, sleeve, hand, leg, boot, ar=.062, lr=.075, al=None, bootr=.1):
        al = al or s.sh-s.hip+.02
        for k, sx in (('armL', -1), ('armR', 1)):
            x = sx*s.sx
            s.part(k, [tube([(x, 0, s.sh), (x+sx*.03, -.01, s.sh-al*.5), (x+sx*.035, -.03, s.sh-al)], ar, mat(sleeve), taper=[.85, 1, 1.15]),
                       ball((x+sx*.037, -.035, s.sh-al-.04), ar*1.05, mat(hand), n=12)], (x, 0, s.sh))
        for k, sx in (('legL', -1), ('legR', 1)):
            x = sx*s.lx
            s.part(k, [cyl((x, 0, s.hip/2+.03), lr, s.hip-.04, mat(leg), n=14), ball((x, -.035, .06), bootr, mat(boot), (.9, 1.3, .68), n=14)], (x, 0, s.hip))
    def done(s, body, head):
        s.part('body', body, (0, 0, s.hip)); s.part('head', head, (0, 0, s.hy-s.hr*.8))
        ROOTS.append(s)

def cap(p, R, m, lo, scale=(1, 1, 1), rot=None, slope=1.0):
    """球殼的上半：頭髮、帽子"""
    o = ball(p, R, m, None, None, 28)
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(0, 0, lo), plane_no=(0, slope, 1), clear_inner=True)
    bm.to_mesh(o.data); bm.free()
    md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .035; bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='s')
    return fin(o, m, True, 0, 1, rot, scale)

def bell(z0, z1, r0, r1, color, n=28, k=8, bulge=.12, sy=.9):
    """鐘形的衣服"""
    prof = []
    for i in range(k+1):
        t = i/k; prof.append((r0+(r1-r0)*t + math.sin(t*math.pi)*bulge*r0, z0+(z1-z0)*t))
    vs, fs = [], []
    for r, z in prof:
        for j in range(n):
            a = j/n*math.tau; vs.append((math.cos(a)*r, math.sin(a)*r*sy, z))
    for i in range(k):
        for j in range(n):
            fs.append((i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j))
    fs.append(tuple(reversed(range(n)))); fs.append(tuple(k*n+j for j in range(n)))
    me = bpy.data.meshes.new('bell'); me.from_pydata(vs, [], fs); o = bpy.data.objects.new('bell', me)
    bpy.context.collection.objects.link(o); return fin(o, mat(color))

def lantern(p, s=1):
    x, y, z = p; M = mat('#5b3a22')
    return [cyl((x, y, z), .055*s, .1*s, mat('#ffcf5a', emit=3), n=10), cyl((x, y, z+.065*s), .07*s, .03*s, M, n=10), cyl((x, y, z-.06*s), .07*s, .025*s, M, n=10), torus((x, y, z+.11*s), .04*s, .009*s, M, (90, 0, 0), 12, 6)]

def build_all():
    # 小滿：黃色尖帽，最小、最好奇
    c = Char('xiaoman', .86, .3, .55, .19, .2, .1)
    f = c.face(SKIN, .054, .125, -.03)
    H = mat('#f2b632')
    hood = [cap((0, .02, .87), .345, H, -.06, slope=1.15), tube([(0, .1, 1.14), (0, .2, 1.34), (.05, .36, 1.42)], .13, H, 4, [1.2, .7, .15]), ball((.06, .4, 1.41), .055, mat('#fff3d6')),
            torus((0, -.03, .87), .3, .035, mat('#fff3d6'), (50, 0, 0))]
    hair = [ball((sx*.17, -.2, 1.02), .11, mat('#6b3a22'), (1.1, .6, .7), (0, sx*25, 0)) for sx in (-1, 1)]
    c.limbs('#f2b632', SKIN, '#7a4a2c', '#c8412f', .055, .06, .28, .088)
    c.done([bell(.17, .62, .25, .13, '#e9a526'), torus((0, 0, .6), .13, .05, mat('#c8412f')), *lantern((.2, -.17, .33), .9),
            *[ball((0, -.225+i*.03, .3+i*.12), .022, mat('#7a4a2c'), n=10) for i in range(2)]],
           [ball((0, 0, .86), .3, mat(SKIN)), *f, *hood, *hair])
    # 老石：大個子礦工，灰鬍子
    c = Char('laoshi', 1.16, .29, .92, .36, .28, .17)
    f = c.face('#dfa67e', .042, .115, .04, '#cf7a62', brow='#d8d5cd')
    B = mat('#d8d5cd')
    beard = [ball((0, -.17, .98), .24, B, (1.05, .62, 1.05)), ball((-.13, -.15, 1.06), .15, B, (1, .8, 1.1)), ball((.13, -.15, 1.06), .15, B, (1, .8, 1.1)), ball((0, -.22, .8), .13, B, (1, .7, 1.3)),
             ball((-.07, -.3, 1.1), .075, B, (1.4, .7, .7), (0, 20, 0)), ball((.07, -.3, 1.1), .075, B, (1.4, .7, .7), (0, -20, 0)), ball((0, -.31, 1.15), .055, mat('#d48f69'))]
    hat = [cap((0, .03, 1.21), .325, mat('#8c6239', .5), .12, slope=.45), torus((0, .01, 1.345), .3, .03, mat('#6b4526'), (-4, 0, 0)), cyl((0, -.27, 1.43), .075, .06, mat('#ffe08a', emit=3), rot=(78, 0, 0), n=16), torus((0, -.29, 1.435), .075, .018, mat('#4d4d52', .4), (78, 0, 0), 16, 6)]
    c.limbs('#a65a3a', '#dfa67e', '#4d4a55', '#3a2c28', .095, .11, .56, .135)
    c.done([ball((0, 0, .64), .39, mat('#a65a3a'), (1, .82, 1.02), n=28), box((0, -.29, .55), (.42, .12, .42), mat('#6b4a35'), .05), box((0, 0, .43), (.7, .6, .09), mat('#3a2c28'), .04), box((0, -.33, .43), (.13, .06, .12), mat('#d9a441', .4), .02)],
           [ball((0, 0, 1.16), .29, mat('#dfa67e'), (1.05, .95, 1)), *f, *beard, *hat])
    # 阿茄：紫色廚娘，大包頭
    c = Char('aqie', 1.05, .3, .78, .27, .2, .13)
    f = c.face('#eebd98', .05, .125, -.02, '#e4715f', brow='#4a2440')
    HR = mat('#5b2a4e')
    c.limbs('#7a3f7c', '#eebd98', '#5b2a4e', '#3b2233', .075, .075, .42, .1)
    c.done([bell(.14, .86, .38, .17, '#7a3f7c', bulge=.16), box((0, -.33, .42), (.36, .08, .46), mat('#fff1df'), .04, (8, 0, 0)), torus((0, 0, .6), .335, .03, mat('#fff1df'), scale=(1, .92, 1)), torus((0, 0, .84), .17, .05, mat('#f0c04a'))],
           [ball((0, 0, 1.05), .3, mat('#eebd98'), (1.06, .98, .97)), *f, cap((0, .03, 1.07), .335, HR, -.05), ball((0, .06, 1.45), .19, HR, (1.1, 1, .9)), torus((0, .05, 1.34), .12, .035, mat('#f0c04a')),
            *[ball((sx*.29, -.08, .98), .075, HR, (.7, .9, 1.3)) for sx in (-1, 1)], cyl((.2, .02, 1.5), .014, .42, mat('#e8c27a'), rot=(0, 62, 0), n=8)])
    # 墨墨：瘦高書生，圓眼鏡、長圍巾
    c = Char('momo', 1.36, .27, 1.05, .2, .42, .09)
    f = c.face('#f6d3b3', .044, .12, -.01, '#eea08e')
    G = mat('#c99a3e', .3, 0, .4); HR = mat('#23283f')
    gl = [torus((sx*.12, -.27, 1.35), .088, .014, G, (90, 0, 0), 20, 8) for sx in (-1, 1)] + [tube([(-.04, -.28, 1.36), (0, -.295, 1.37), (.04, -.28, 1.36)], .011, G)]
    tufts = [ball((math.sin(a)*.2, -.1-math.cos(a)*.1, 1.58+abs(math.cos(a*1.5))*.03), .1, HR, (.75, 1, 1.25), (30, a*40, 0)) for a in (-1.2, -.4, .4, 1.2)]
    c.limbs('#33507c', '#f6d3b3', '#2a2f47', '#5a3b28', .052, .055, .5, .08)
    S = mat('#d6453a')
    c.done([bell(.34, 1.13, .22, .13, '#33507c', bulge=.05), box((0, -.17, .72), (.04, .05, .6), mat('#c9d4e8'), .01, (6, 0, 0)), torus((0, -.01, 1.12), .15, .065, S), tube([(.1, -.15, 1.1), (.15, -.22, .9), (.14, -.24, .62)], .05, S, 3, [1, 1.1, 1.2]), box((.14, -.245, .58), (.13, .05, .06), mat('#f4e3c4'), .02)],
           [ball((0, 0, 1.36), .27, mat('#f6d3b3'), (.98, .96, 1.05)), *f, *gl, cap((0, .03, 1.39), .305, HR, -.03), *tufts])
    # 鈴鈴：橘色雙辮、綠斗篷，背一把琴
    c = Char('lingling', .98, .29, .7, .22, .26, .11)
    f = c.face('#f7cba6', .056, .13, -.02, '#f07f72')
    HR = mat('#e0703a')
    br = []
    for sx in (-1, 1):
        br += [ball((sx*(.3+i*.045), .03, 1.02-i*.13), .1-.012*i, HR) for i in range(4)] + [torus((sx*.45, .03, .56), .05, .025, mat('#f7e28a'), n=14, k=8), ball((sx*.46, .03, .49), .055, HR, (1, 1, 1.4))]
    star = [cyl((.17, -.24, 1.22), .075, .03, mat('#ffe27a', .4, .6), n=5, rot=(70, 0, 25), bevel=.008)]
    lute = [ball((-.04, .27, .55), .17, mat('#b9713a', .4), (.9, .45, 1.15), (0, 25, 0)), box((.13, .27, .87), (.05, .04, .44), mat('#6b3d22'), .01, (0, 25, 0)), box((.24, .27, 1.09), (.09, .05, .12), mat('#6b3d22'), .02, (0, 25, 0))]
    c.limbs('#f7e7c9', '#f7cba6', '#c4504a', '#6b3d22', .05, .06, .36, .085)
    c.done([bell(.24, .6, .2, .15, '#f7e7c9', bulge=.05), bell(.4, .77, .31, .1, '#2f8f6b', bulge=.03), torus((0, 0, .415), .3, .022, mat('#f7e28a'), scale=(1, .9, 1)), *lute],
           [ball((0, 0, .98), .29, mat('#f7cba6')), *f, cap((0, .02, .995), .32, HR, -.05), *[ball((x, -.25, 1.17), .1, HR, (1, .5, .6), (0, x*120, 0)) for x in (-.12, .06)], *br, *star])
    # 山羊城主：戴眼鏡的山羊（玩家自己）
    c = Char('goat', 1.0, .28, .74, .23, .24, .12)
    f = c.face('#f5f0e6', .046, .125, .05, '#eeb3a4')
    W = mat('#f5f0e6'); HN = mat('#a98a63', .5)
    head = [ball((0, 0, 1.0), .28, W, (.95, .95, 1.05)), ball((0, -.21, .9), .15, mat('#fffaf0'), (1.05, .85, .75)), ball((0, -.335, .945), .04, mat('#d98c7c'), (1.4, .6, .8), n=12)]
    head += [tube([(sx*.12, .02, 1.22), (sx*.2, .06, 1.42), (sx*.3, .2, 1.5), (sx*.36, .3, 1.42)], .062, HN, 3, [1.1, .9, .6, .2]) for sx in (-1, 1)]
    head += [ball((sx*.33, .02, 1.04), .1, W, (1.5, .5, .75), (0, sx*28, 0)) for sx in (-1, 1)]
    head += [torus((sx*.125, -.285, 1.05), .095, .015, mat('#2f3b45', .3), (90, 0, 0), 20, 8) for sx in (-1, 1)] + [tube([(-.035, -.3, 1.06), (0, -.31, 1.07), (.035, -.3, 1.06)], .012, mat('#2f3b45'))]
    head += [tube([(0, -.24, .8), (0, -.29, .7), (0, -.27, .6)], .06, mat('#e4dccb'), 3, [1.1, .8, .15]), *[ball((x, -.12, 1.27), .075, W) for x in (-.07, .03, .1)]]
    c.limbs('#f5f0e6', '#6e5a4a', '#e4dccb', '#4d3e35', .06, .065, .4, .085)
    c.done([bell(.2, .8, .27, .15, '#1f7a86', bulge=.13), torus((0, 0, .79), .15, .045, mat('#f0c04a')), *[ball((0, -.29+i*.02, .4+i*.13), .025, mat('#f0c04a', .3), n=10) for i in range(3)]], head+f)
    # 來客：連帽斗篷。冷的時候整身是影子，暖了以後遊戲會換掉斗篷的顏色
    c = Char('cold', .72, .27, .5, .2, .16, .09)
    f = c.face('#f0c8a8', .05, .115, -.03)
    CL = mat('#808890')
    c.limbs('#808890', '#f0c8a8', '#5b5f68', '#3f4148', .055, .055, .26, .08)
    c.done([bell(.05, .58, .27, .13, '#808890', bulge=.1), tube([(-.13, -.2, .53), (0, -.24, .48), (.13, -.2, .53)], .03, mat('#fff3d6'))],
           [ball((0, 0, .72), .27, mat('#f0c8a8')), *f, cap((0, .03, .74), .32, CL, -.06, slope=1.15), tube([(0, .14, .98), (0, .26, 1.08), (0, .38, 1.02)], .11, CL, 4, [1.2, .7, .15]), torus((0, -.02, .73), .275, .032, CL, (50, 0, 0))])

def items():
    """可以送的東西：握在手上（原點＝手），或戴在頭／身上（原點＝那個部位）"""
    out = []
    def it(k, objs, o=(0, 0, 0)): out.append(join(objs, 'item.'+k, o))
    ir = mat('#4a4f58', .35, 0, .5)
    it('pan', [cyl((0, -.33, 0), .17, .05, ir, .19, rot=(180, 0, 0)), cyl((0, -.1, 0), .022, .24, mat('#7a4a2c'), rot=(90, 0, 0), n=10)])
    it('sword', [box((0, -.32, 0), (.02, .46, .075), mat('#d9b27c'), .01), box((0, -.09, 0), (.05, .05, .2), mat('#8c5a34'), .015), cyl((0, 0, 0), .025, .16, mat('#8c5a34'), rot=(90, 0, 0), n=10)])
    BR = mat('#b9793f')
    it('bear', [ball((0, -.1, -.02), .1, BR, (1, .85, 1.1)), ball((0, -.12, .13), .09, BR), *[ball((s*.065, -.11, .2), .035, BR, n=10) for s in (-1, 1)], *[ball((s*.1, -.13, .02), .038, BR, n=10) for s in (-1, 1)], *[ball((s*.06, -.15, -.11), .045, BR, n=10) for s in (-1, 1)], ball((0, -.2, .115), .035, mat('#f0d9b0'), n=10), *[ball((s*.033, -.195, .155), .013, mat(INK), n=8) for s in (-1, 1)]])
    it('bell', [cyl((0, -.02, -.1), .085, .13, mat('#e0b03c', .3, 0, .5), .035, n=18), ball((0, -.02, -.18), .028, mat('#7a5a20'), n=10), torus((0, -.02, -.01), .03, .01, mat('#7a5a20'), (90, 0, 0), 12, 6)])
    it('cup', [cyl((0, -.09, .03), .07, .12, mat('#7fc0b4', .3), .09, n=18), cyl((0, -.09, .092), .078, .006, mat('#8c4f24', .2), n=18, bevel=0), torus((.1, -.09, .03), .04, .013, mat('#7fc0b4', .3), (90, 0, 0), 14, 6)])
    W = mat('#e35d4f')
    it('hat', [cap((0, 0, 0), .345, W, .12, slope=.3), torus((0, -.015, .115), .325, .05, mat('#fff3d6'), (17, 0, 0)), ball((0, .03, .37), .08, mat('#fff3d6'))])
    it('mitten', [ball((0, -.05, 0), .08, mat('#d6453a'), (.8, .6, 1.1)), ball((.07, -.05, -.02), .035, mat('#d6453a')), torus((0, -.05, .09), .06, .025, mat('#fff3d6'), n=14, k=8)])
    return out

def paint(objs, rays=40):
    """顏色和柔和的陰影（環境遮蔽）直接畫在頂點上，遊戲裡不用貼圖"""
    dg = bpy.context.evaluated_depsgraph_get()
    vs, fs = [], []
    for o in objs:
        if o.name.split('.')[-1] in ('happy', 'ooh', 'flat', 'smile', 'eyes'): continue
        b = len(vs); vs += [o.matrix_world @ v.co for v in o.data.vertices]; fs += [[b+i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(vs, fs); rnd = random.Random(1)
    dirs = [Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() for _ in range(rays)]
    for o in objs:
        me = o.data; face = o.name.split('.')[-1] in ('happy', 'ooh', 'flat', 'smile', 'eyes')
        ao = []
        for v in me.vertices:
            p, n = o.matrix_world @ v.co, (o.matrix_world.to_3x3() @ v.normal).normalized(); hit = w = 0
            if not face:
                for d in dirs:
                    c = d.dot(n)
                    if c <= .05: continue
                    w += c
                    if tree.ray_cast(p+n*.012, d, .45)[0]: hit += c
            ao.append(1-.62*(hit/w if w else 0))
        at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); cols = [hexc(m.name[:7]) for m in me.materials]; em = ['-0' != m.name[7:] for m in me.materials]
        for p in me.polygons:
            c = cols[p.material_index]
            for li in p.loop_indices:
                a = 1 if em[p.material_index] else ao[me.loops[li].vertex_index]
                at.data[li].color = (c[0]*a, c[1]*a**1.15, c[2]*a**1.1, 1)
        me.color_attributes.active_color = at
        me.materials.clear()

if __name__ == '__main__':
    out = os.path.abspath(sys.argv[1])
    reset(); build_all()
    for c in ROOTS: paint(c.parts)
    its = items()
    for i in its: paint([i])
    if len(sys.argv) > 2:   # 預覽圖
        x = 0
        for c in ROOTS:
            for o in c.parts:
                o.location.x += x
                if o.name.split('.')[-1] in ('happy', 'ooh', 'flat'): o.hide_render = True
            x += 1.05
        for i in its: i.location = (x, 0, .6); x += .6
        m = bpy.data.materials.new('v'); m.use_nodes = True; nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
        nt.links.new(a.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8
        for o in bpy.data.objects:
            if o.type == 'MESH': o.data.materials.append(m)
        area((3, -6, 6), '#fff0dd', 700, (4, 4), (45, 0, 0)); area((8, 4, 5), '#a9c4ff', 300, (4, 4), (-45, 0, 0))
        w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.12, .13, .18, 1)
        cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = 11.6; co = bpy.data.objects.new('c', cd); co.location = (5.1, -9, 2.1); co.rotation_euler = (math.radians(82), 0, 0); bpy.context.collection.objects.link(co)
        sc = bpy.context.scene; sc.camera = co; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.render.resolution_x = 1740; sc.render.resolution_y = 330; sc.render.filepath = sys.argv[2]
        bpy.ops.render.render(write_still=True)
    else:
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_texcoords=False, export_animations=False, export_materials='EXPORT')
        print('chars', os.path.getsize(out)//1024, 'KB', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
