# Blender 小工具：基本形狀、材質。座標用 Blender 的（z 朝上，-y 是面對玩家的方向）
import bpy, math, random
from mathutils import Vector

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()

MATS = {}
def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(((v/12.92) if v <= .04045 else ((v+.055)/1.055)**2.4) for v in c)

def mat(color, rough=.75, emit=0, metal=0):
    k = (color, rough, emit, metal)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new(f'{color}-{emit}')
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    c = hexc(color)
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*c, 1)
        b.inputs['Emission Strength'].default_value = emit
    MATS[k] = m
    return m

def fin(o, m, smooth=True, bevel=0, seg=2, rot=None, scale=None):
    if rot: o.rotation_euler = [math.radians(a) for a in rot]
    if scale: o.scale = scale
    if m is not None:
        o.data.materials.clear(); o.data.materials.append(m)
        o['col'] = m.name
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = seg; md.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier='b')
    if smooth:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50))
    return o

def box(p, s, m, bevel=.03, rot=None, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p)
    o = bpy.context.object; o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return fin(o, m, True, min(bevel, min(s)*.45), seg, rot)

def cyl(p, r, h, m, r2=None, n=24, rot=None, bevel=.015, scale=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=n, location=p)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=n, location=p)
    return fin(bpy.context.object, m, True, bevel, 2, rot, scale)

def ball(p, r, m, scale=None, rot=None, n=20):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=n, ring_count=max(6, n*2//3), location=p)
    return fin(bpy.context.object, m, True, 0, 1, rot, scale)

def torus(p, R, r, m, rot=None, n=24, k=10, scale=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=n, minor_segments=k, location=p)
    return fin(bpy.context.object, m, True, 0, 1, rot, scale)

def rock(p, r, m, seed=0, scale=(1, 1, 1), sub=2, rough=.35):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=p)
    o = bpy.context.object; rnd = random.Random(seed)
    for v in o.data.vertices: v.co *= 1 + (rnd.random()-.5)*rough
    fin(o, m, False, 0, 1, (rnd.random()*360, rnd.random()*360, 0), None)
    return fin(o, m, False, 0, 1, None, scale)

def tube(pts, r, m, res=3, taper=None):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = res; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for i, q in enumerate(pts):
        b = sp.bezier_points[i]; b.co = q; b.handle_left_type = b.handle_right_type = 'AUTO'
        b.radius = taper[i] if taper else 1
    cu.resolution_u = 6
    o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')
    return fin(bpy.context.object, m)

def join(objs, name, origin=(0, 0, 0)):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = name; o.data.name = name
    bpy.context.scene.cursor.location = origin
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return o

def light(p, color, power, r=.15):
    d = bpy.data.lights.new('l', 'POINT'); d.energy = power; d.color = hexc(color); d.shadow_soft_size = r
    o = bpy.data.objects.new('l', d); o.location = p; bpy.context.collection.objects.link(o); return o

def area(p, color, power, size, rot):
    d = bpy.data.lights.new('a', 'AREA'); d.energy = power; d.color = hexc(color); d.shape = 'RECTANGLE'; d.size, d.size_y = size
    o = bpy.data.objects.new('a', d); o.location = p; o.rotation_euler = [math.radians(a) for a in rot]
    bpy.context.collection.objects.link(o); return o
