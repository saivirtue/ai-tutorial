# 雪夜敲門的人，和他們帶來的東西。用法：python tools/guests.py assets/guests.glb [預覽.png]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chars import *

def people():
    # 七帽：賣帽子的人。帽子全戴在頭上，因為箱子壞了
    c = Char('hatter', 1.12, .27, .86, .2, .36, .1)
    f = c.face('#eab892', .046, .115, -.02, '#dd806c', brow='#5a3a2a')
    st = [tube([(sx*.02, -.285, 1.04), (sx*.1, -.27, 1.03), (sx*.17, -.22, 1.09)], .024, mat('#5a3a2a'), 3, [1, 1, .3]) for sx in (-1, 1)]
    hats, z = [], 1.27
    for i, (col, band, r, h) in enumerate((('#7a3b4e', '#f0c04a', .25, .17), ('#3f7f8c', '#fff3d6', .22, .15), ('#e0a63c', '#7a3b4e', .2, .15), ('#5b7f4a', '#f2b632', .165, .14), ('#c8553d', '#fff3d6', .13, .15))):
        x = .025*(-1)**i*(i*.6); hats += [cyl((x, .02, z), r*1.55, .035, mat(col), n=26), cyl((x, .02, z+h/2), r, h, mat(col), r*.86, n=24, bevel=.03), torus((x, .02, z+.035), r*.98, .018, mat(band), n=24, k=6)]; z += h+.005
    hats += [tube([(.05, 0, z-.05), (.13, .03, z+.1), (.1, .05, z+.24)], .025, mat('#f7e7c9'), 3, [.6, 1.3, .3])]
    c.limbs('#8a4a5c', '#eab892', '#3d3a4c', '#5b3826', .058, .06, .42, .09)
    c.done([bell(.27, .95, .25, .13, '#8a4a5c', bulge=.07), box((0, -.215, .66), (.17, .06, .42), mat('#f7e7c9'), .03, (7, 0, 0)), *[ball((0, -.25+i*.02, .56+i*.12), .022, mat('#e0b03c'), n=10) for i in range(3)], tube([(-.1, -.17, .92), (0, -.21, .88), (.1, -.17, .92)], .04, mat('#3f7f8c'), 3)],
           [ball((0, 0, 1.12), .27, mat('#eab892'), (.97, .97, 1.04)), *f, *st, *hats, *[ball((sx*.25, .02, 1.12), .075, mat('#5a3a2a'), (.6, 1, 1.2)) for sx in (-1, 1)]])
    # 小遞：迷路的郵差，背包比人大
    c = Char('mailer', .97, .28, .7, .2, .28, .1)
    f = c.face('#c98d66', .052, .125, -.03, '#d9694f', brow='#2e2320')
    H = mat('#2e2320'); B = mat('#2f6f9e')
    c.limbs('#2f6f9e', '#c98d66', '#25425e', '#7a4a2c', .056, .064, .34, .09)
    c.done([bell(.2, .77, .24, .13, '#2f6f9e', bulge=.08), torus((0, 0, .73), .15, .055, mat('#f2c53d')), tube([(-.17, -.1, .74), (.0, -.25, .55), (.2, -.17, .33)], .024, mat('#8a5a34'), 3),
            box((.05, .3, .56), (.52, .27, .56), mat('#a8703f'), .08), box((.05, .315, .76), (.55, .31, .2), mat('#8a5a34'), .06), *[box((x, .3, .9+.03*i), (.2, .02, .16), mat('#fff6e4'), .005, (8*i-8, x*50, 0)) for i, x in enumerate((-.1, .04, .18))]],
           [ball((0, 0, .97), .28, mat('#c98d66')), *f, cap((0, .03, .985), .305, H, -.04), *[ball((math.sin(a)*.27, .06+math.cos(a)*.17, .88), .1, H) for a in (-1.5, -.8, 0, .8, 1.5)], cyl((0, .0, 1.2), .27, .12, B, .3, n=28, bevel=.03), cyl((0, -.17, 1.15), .2, .03, mat('#1f4a6b'), n=24, scale=(1, .9, 1)), ball((0, -.28, 1.21), .045, mat('#f2c53d'), (1, .4, 1), n=12)])
    # 阿冬：睡不著的熊
    c = Char('sleepy', 1.2, .36, .92, .4, .26, .19)
    F = mat('#9a6a48'); f = c.face('#9a6a48', .04, .14, .05, None)
    N = mat('#4f73b0')
    c.limbs('#9a6a48', '#7d5238', '#9a6a48', '#7d5238', .115, .13, .54, .16)
    c.done([ball((0, 0, .62), .46, F, (1, .86, 1.04), n=28), ball((0, -.17, .58), .34, mat('#d9b48c'), (.95, .72, 1.05), n=24)],
           [ball((0, 0, 1.2), .36, F, (1.08, .95, .95), n=26), ball((0, -.29, 1.11), .16, mat('#e2c19a'), (1.15, .8, .8)), ball((0, -.42, 1.165), .055, mat(INK), (1.35, .7, .85), n=14), *f, *[ball((sx*.3, .03, 1.46), .11, F, (1, .6, 1)) for sx in (-1, 1)], *[ball((sx*.3, -.03, 1.46), .065, mat('#e2c19a'), (1, .5, 1)) for sx in (-1, 1)],
            cap((0, .03, 1.3), .3, N, .1, slope=.3), torus((0, .01, 1.41), .29, .05, mat('#fff3d6'), (8, 0, 0)), tube([(0, .03, 1.52), (.14, .08, 1.72), (.36, .1, 1.62), (.45, .06, 1.42)], .15, N, 4, [1.25, .8, .5, .2]), ball((.46, .05, 1.38), .075, mat('#fff3d6'))])
    # 線婆婆：圍巾織到哪裡，人就走到哪裡
    c = Char('granny', .86, .28, .6, .23, .15, .11)
    f = c.face('#f0c3a2', .04, .115, -.03, '#e58d7c')
    W = mat('#e6e2ea'); S = ['#d8574a', '#f2b632', '#4a9a8f']
    c.limbs('#7f6a9c', '#f0c3a2', '#5b4a6b', '#4a3a4e', .062, .062, .3, .085)
    scarf = [torus((0, -.01, .63+.045*i), .18-.01*i, .05, mat(S[i]), n=22, k=8) for i in range(2)] + [box((.13, -.27+.0*i, .5-i*.085), (.14, .05, .085), mat(S[i % 3]), .02, (6, 0, 0)) for i in range(5)] + [box((-.02+.0*i, .27+.06*i, .52-.075*i), (.15, .06, .1), mat(S[(i+1) % 3]), .02, (38, 0, 0)) for i in range(6)]
    c.done([bell(.06, .66, .33, .16, '#7f6a9c', bulge=.13), box((0, -.3, .25), (.32, .05, .26), mat('#f7e7c9'), .03, (8, 0, 0)), *scarf],
           [ball((0, 0, .86), .28, mat('#f0c3a2'), (1.05, .97, .97)), *f, cap((0, .03, .88), .312, W, -.02), ball((0, .1, 1.2), .15, W), *[cyl((0, .1, 1.22), .012, .52, mat('#c98b4a'), n=8, rot=(0, r, 0)) for r in (58, -58)], *[ball((sx*.27, .1*0, 1.22+.27*.6), .03, mat('#d8574a'), n=10) for sx in (-1, 1)],
            *[torus((sx*.115, -.275, .83), .075, .012, mat('#c99a3e', .3), (90, 0, 0), 18, 6) for sx in (-1, 1)]])
    # 慢慢：修鐘的人，背著一座停掉的大鐘
    c = Char('clocky', 1.02, .27, .76, .22, .3, .11)
    f = c.face('#f4d0ae', .046, .118, -.02, '#e89480', brow='#c9783a')
    O = mat('#c9783a'); G = mat('#d9a93c', .3, 0, .4)
    c.limbs('#4d7f5a', '#f4d0ae', '#4a3b32', '#3a2c28', .06, .066, .38, .095)
    clock = [cyl((0, .3, .8), .42, .16, mat('#7a4a2c'), n=36, rot=(90, 0, 0), bevel=.03), torus((0, .22, .8), .4, .035, G, (90, 0, 0), 36, 8), cyl((0, .215, .8), .37, .02, mat('#fff6e0', emit=1), n=36, rot=(90, 0, 0)), torus((0, .3, 1.27), .07, .02, G, (90, 0, 0), 16, 6), *[box((math.sin(k*math.pi/6)*.31, .2, .8+math.cos(k*math.pi/6)*.31), (.025, .012, .055), mat('#4a3b32'), .004, (0, k*30, 0)) for k in range(12)]]
    c.done([bell(.2, .84, .27, .15, '#4d7f5a', bulge=.1), box((0, -.24, .5), (.28, .06, .34), mat('#8a5a34'), .03, (7, 0, 0)), *[box((x, -.285, .56), (.025, .025, .16), mat('#c9ccd4'), .008) for x in (-.07, 0, .07)], *clock],
           [ball((0, 0, 1.02), .27, mat('#f4d0ae'), (1, .97, 1.02)), *f, *[ball((sx*.075, -.27, .945), .07, O, (1.4, .6, .65), (0, sx*22, 0)) for sx in (-1, 1)], cap((0, .04, 1.03), .295, O, .0), *[ball((sx*.24, .04, 1.17), .1, O, (.9, 1, 1), (0, sx*30, 0)) for sx in (-1, 1)], torus((.0, -.06, 1.2), .24, .025, mat('#4a3b32'), (68, 0, 0)), *[cyl((sx*.09, -.27, 1.24), .07, .06, G, n=18, rot=(75, 0, 0)) for sx in (-1, 1)], *[cyl((sx*.09, -.302, 1.248), .052, .02, mat('#9fd8e8', emit=1), n=16, rot=(75, 0, 0)) for sx in (-1, 1)]])
    # 阿雪：想知道「暖」是什麼的雪人
    c = Char('snowy', .98, .29, .68, .29, .12, .15)
    SN = mat('#eef3fb'); f = c.face('#eef3fb', .046, .12, .04, '#f2b8c0')
    ST = '#6b4a34'
    for k, sx in (('armL', -1), ('armR', 1)):
        x = sx*.29; c.part(k, [tube([(x, 0, .68), (x+sx*.05, -.02, .52), (x+sx*.04, -.05, .36)], .026, mat(ST)), tube([(x+sx*.045, -.04, .42), (x+sx*.12, -.05, .35)], .016, mat(ST)), tube([(x+sx*.045, -.04, .4), (x-sx*.02, -.09, .33)], .016, mat(ST))], (x, 0, .68))
    for k, sx in (('legL', -1), ('legR', 1)): c.part(k, [ball((sx*.15, -.03, .07), .12, SN, (1, 1.2, .7))], (sx*.15, 0, .12))
    c.done([ball((0, 0, .42), .37, SN, (1, .95, .92), n=28), *[ball((0, -.33+abs(i-1)*.02, .34+i*.12), .032, mat('#3a3844'), n=10) for i in range(3)], torus((0, -.01, .73), .2, .06, mat('#d8574a')), tube([(-.13, -.2, .72), (-.18, -.29, .58), (-.17, -.3, .42)], .055, mat('#d8574a'), 3)],
           [ball((0, 0, .98), .29, SN, n=26), *f, cyl((.0, -.38, .985), .05, .24, mat('#f08a3c'), .008, n=14, rot=(90, 0, 0), bevel=0), cyl((.02, .02, 1.3), .2, .24, mat('#8f9aa8', .4, 0, .4), .16, n=24, rot=(0, 9, 0)), torus((.0, .02, 1.19), .205, .02, mat('#6d7785', .4), (0, 9, 0)), torus((.03, .02, 1.36), .17, .012, mat('#6d7785', .4), (90, 9, 0), 20, 6)])

def garland(pts, col='#e8d8b0', r=.012): return tube(pts, r, mat(col), 1)
def props():
    """住進哪一間，就把哪一間變成自己的：前面角落一樣行李，天花板掛一排東西（原點＝房間地板中央）"""
    out = []; Y = -1.12
    def it(k, objs): out.append(join(objs, 'prop.'+k))
    xs = [-1.85+i*.62 for i in range(7)]; sag = lambda x: 2.84-.2*(1-(x/2.1)**2)
    line = lambda c='#e8d8b0': garland([(x, Y, sag(x)) for x in (-2.12, -1.4, -.7, 0, .7, 1.4, 2.12)], c)
    def hat(x, y, z, r, col, band): return [cyl((x, y, z), r*1.6, .03, mat(col), n=22), cyl((x, y, z+r*.45), r, r*.9, mat(col), r*.85, n=20, bevel=.02), torus((x, y, z+.03), r*.97, .014, mat(band), n=20, k=6)]
    C = [('#7a3b4e', '#f0c04a'), ('#3f7f8c', '#fff3d6'), ('#e0a63c', '#7a3b4e'), ('#5b7f4a', '#f2b632'), ('#c8553d', '#fff3d6'), ('#6a5a9c', '#ffd98a'), ('#d98aa0', '#7a3b4e')]
    o = [line()]
    for i, x in enumerate(xs): o += hat(x, Y, sag(x)-.3, .13, *C[i]) + [cyl((x, Y, sag(x)-.09), .007, .2, mat('#e8d8b0'), n=5, bevel=0)]
    it('hatter', o + [cyl((1.85, Y, .22), .27, .42, mat('#a8465a'), n=26), torus((1.85, Y, .4), .275, .025, mat('#f0c04a')), *hat(1.85, Y, .45, .16, *C[2]), *hat(1.84, Y, .62, .12, *C[1])])
    o = [line('#c98b4a')]
    for i, x in enumerate(xs):
        z = sag(x)-.16; col = ['#fff6e4', '#ffe2c4', '#dcecff'][i % 3]; o += [box((x, Y, z), (.4, .02, .26), mat(col), .006, (0, (i % 3-1)*7, 0)), ball((x, Y-.015, z), .038, mat(['#d6453a', '#2f6f9e', '#3f9a6a'][i % 3]), (1, .4, 1), n=10), box((x, Y-.005, z+.13), (.04, .05, .07), mat('#a8703f'), .008)]
    it('mailer', o + [ball((1.8, Y, .3), .34, mat('#b9824c'), (1, .8, 1)), torus((1.8, Y, .6), .13, .04, mat('#8a5a34')), *[box((1.8+dx, Y-.02, .7+dz), (.26, .02, .18), mat('#fff6e4'), .005, (10, r, 0)) for dx, dz, r in ((-.08, 0, -24), (.05, .03, 12), (.12, -.02, 40))], box((1.35, Y-.1, .03), (.3, .2, .02), mat('#ffe2c4'), .005, (0, 0, 20))])
    N = '#4f73b0'; o = [line('#9fb8e8')]
    for i, x in enumerate(xs):
        z = sag(x)-.2
        if i % 2: o += [ball((x, Y, z), .13, mat('#fff3d6'), (1.3, .7, .75))]
        else: o += [cyl((x, Y, z), .13, .035, mat('#ffe08a', emit=1), n=5, rot=(90, 0, 0), bevel=.01)]
    it('sleepy', o + [ball((1.62, Y, .16), .42, mat('#6f8fc8'), (1.35, .75, .42)), ball((1.85, Y, .36), .3, mat('#fff3d6'), (1.2, .7, .5), (0, -20, 0)), ball((1.45, Y-.1, .32), .22, mat('#e8a0a8'), (1.3, .7, .5), (0, 14, 0))])
    S = ['#d8574a', '#f2b632', '#4a9a8f', '#f7e7c9']; o = []
    for i in range(30):
        x = -2.1+i*.145; w = 2.78-.32*abs(math.sin(i*math.pi/10)); o.append(box((x, Y, w), (.17, .05, .2), mat(S[(i//2) % 4]), .02, (0, -math.cos(i*math.pi/10)*30*(1 if math.sin(i*math.pi/10) >= 0 else -1), 0)))
    it('granny', o + [cyl((1.8, Y, .17), .3, .32, mat('#a8703f'), .34, n=24), torus((1.8, Y, .33), .33, .035, mat('#8a5a34')), *[ball((1.8+dx, Y+dy, .42), .15, mat(c)) for dx, dy, c in ((-.14, -.05, S[0]), (.13, -.06, S[1]), (0, .1, S[2]))], *[cyl((1.8, Y, .6), .012, .5, mat('#e8c27a'), n=8, rot=(0, r, 0)) for r in (28, -28)], *[box((1.4-i*.13, Y-.05, .03), (.14, .16, .03), mat(S[i % 4]), .01) for i in range(6)]])
    G = mat('#d9a93c', .3, 0, .4); o = [line('#7a5a30')]
    def face(x, y, z, r, w='#7a4a2c', h=40):
        return [cyl((x, y, z), r, .07, mat(w), n=26, rot=(90, 0, 0)), torus((x, y-.035, z), r*.95, r*.09, G, (90, 0, 0), 26, 6), cyl((x, y-.038, z), r*.86, .012, mat('#fff6e0', emit=1), n=26, rot=(90, 0, 0), bevel=0), box((x+math.sin(math.radians(h))*r*.3, y-.052, z+math.cos(math.radians(h))*r*.3), (.018, .01, r*.62), mat(INK), .002, (0, h, 0)), box((x+math.sin(math.radians(h*3))*r*.22, y-.052, z+math.cos(math.radians(h*3))*r*.22), (.022, .01, r*.45), mat(INK), .002, (0, h*3, 0))]
    for i, x in enumerate(xs): o += face(x, Y, sag(x)-.2-.05*(i % 2), .15+.03*(i % 3 == 1), ['#7a4a2c', '#4d7f5a', '#a8465a'][i % 3], 25+i*47)
    it('clocky', o + [box((1.88, Y, .1), (.42, .3, .2), mat('#6b3d22'), .03), box((1.88, Y, .55), (.32, .24, .75), mat('#7a4a2c'), .03), box((1.88, Y-.115, .48), (.2, .03, .45), mat('#3a241a'), .01), cyl((1.88, Y-.135, .4), .055, .02, G, n=18, rot=(90, 0, 0)), box((1.88, Y-.13, .56), (.015, .01, .28), G, .002), box((1.88, Y, 1.06), (.42, .3, .36), mat('#8a5a34'), .04), *face(1.88, Y-.14, 1.06, .15, '#7a4a2c', 70)])
    I = mat('#cfe6fb', .15); SN = mat('#eef4ff'); o = []; rnd = random.Random(4)
    for i in range(17): x = -2.1+i*.262; o += [ball((x, Y, 2.86), .17, SN, (1.1, .8, .5), n=12), cyl((x+.05, Y-.03, 2.74-(h := rnd.uniform(.14, .42))/2), .0, h, I, .045, n=8, bevel=0)]
    for i in range(4): x = -1.4+i*.95; o += [box((x, Y, 2.3+.1*(i % 2)), (.02, .012, .24), mat('#ffffff', emit=1), 0, (0, r, 0)) for r in (0, 60, 120)]
    it('snowy', o + [ball((1.75, Y, .05), .5, SN, (1, .6, .55)), ball((1.95, Y+.05, .2), .25, SN), cyl((1.5, Y-.12, .3), .14, .24, mat('#8f9aa8', .4), .17, n=20, rot=(0, -14, 0)), *[cyl((1.5+dx, Y-.12, .47), .035, .22, mat('#f08a3c'), .008, n=10, rot=(180, r, 0), bevel=0) for dx, r in ((-.05, 20), (.05, -16))], ball((-1.9, Y, .02), .4, SN, (1, .6, .4))])
    return out

if __name__ == '__main__':
    reset(); people()
    for c in ROOTS: paint(c.parts)
    P = props()
    for p in P: paint([p], 24)
    if len(sys.argv) > 2:
        x = 0
        for c in ROOTS:
            for o in c.parts:
                o.location.x += x
                if o.name.split('.')[-1] in ('happy', 'ooh', 'flat'): o.hide_render = True
            x += 1.25
        for i, p in enumerate(P): p.location = ((i % 3)*4.7-1.4, 0, -3.6-3.4*(i//3))
        m = bpy.data.materials.new('v'); m.use_nodes = True; nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
        nt.links.new(a.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
        for o in bpy.data.objects:
            if o.type == 'MESH': o.data.materials.append(m)
        area((3, -8, 6), '#fff0dd', 1500, (8, 8), (45, 0, 0)); w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.3, .32, .4, 1)
        cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = 14; co = bpy.data.objects.new('c', cd); co.location = (3.2, -12, -1.9); co.rotation_euler = (math.radians(88), 0, 0); bpy.context.collection.objects.link(co)
        sc = bpy.context.scene; sc.camera = co; sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.render.resolution_x = 1500; sc.render.resolution_y = 1050; sc.render.filepath = sys.argv[2]; bpy.ops.render.render(write_still=True)
    else:
        bpy.ops.export_scene.gltf(filepath=os.path.abspath(sys.argv[1]), export_format='GLB', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_texcoords=False, export_animations=False, export_materials='EXPORT'); print('guests', os.path.getsize(sys.argv[1])//1024, 'KB')
