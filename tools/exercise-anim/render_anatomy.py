"""
Renders a short exercise demo in the anatomy-illustration style: a grey muscle-map man (Z-Anatomy
muscles, rigged by the Dynamic Human Anatomy project) with the working muscles in red-brown,
a smooth grey head (MPFB), black shorts, grey sneakers, on white with a soft floor shadow.

  blender -b --python render_anatomy.py -- <exercise> <out_dir> [--still u]

Needs: tools/exercise-anim/models/full_body.glb (CC BY-SA 4.0, see models/ATTRIBUTION.md) and the
MPFB add-on. Every joint follows set directions, so the form is exact.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = os.path.join(HERE, 'models', 'full_body.glb')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
EXERCISE = argv[0] if argv else 'biceps_curl'
OUT_DIR = argv[1] if len(argv) > 1 else '/tmp/exercise'
STILL = float(argv[argv.index('--still') + 1]) if '--still' in argv else None
FPS, REPS, REP_SECONDS = 24, 2, 3.0
FRAMES = int(FPS * REP_SECONDS * REPS)

V = Vector
UP = V((0, 0, 1))


def unit(x, y, z):
    return V((x, y, z)).normalized()


# ---------------------------------------------------------------- scene: Cycles on white
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = 'GPU'
except Exception as err:  # noqa: BLE001
    print('GPU unavailable:', err)
scene.cycles.samples = 28
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 640, 360
scene.render.resolution_percentage = 100
scene.render.fps = FPS
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('World')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.22


# ---------------------------------------------------------------- materials
def shader(name, light, dark=None, rough=0.55, fibres=True, sheen=0.0, metal=0.0):
    """Principled material; with fibres, darker fibre lines run along each muscle (per-vertex
    'rest_co' and 'fiber_u'), and grooves between muscles are shaded (pointiness and AO)."""
    m = bpy.data.materials.new(name)
    m.use_fake_user = True
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    p = N['Principled BSDF']
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if sheen:
        p.inputs['Sheen Weight'].default_value = sheen
    if not fibres:
        p.inputs['Base Color'].default_value = (*light, 1)
        return m

    def attr(n):
        a = N.new('ShaderNodeAttribute')
        a.attribute_name = n
        return a.outputs['Vector']

    def vmath(op, a, b):
        n = N.new('ShaderNodeVectorMath')
        n.operation = op
        L.new(a, n.inputs[0])
        L.new(b, n.inputs[1])
        return n.outputs['Value' if op == 'DOT_PRODUCT' else 'Vector']

    def wave(vec, scale, dist):
        w = N.new('ShaderNodeTexWave')
        w.wave_type = 'BANDS'
        w.bands_direction = 'X'
        w.inputs['Scale'].default_value = scale
        w.inputs['Distortion'].default_value = dist
        w.inputs['Detail'].default_value = 1.0
        L.new(vec, w.inputs['Vector'])
        return w.outputs['Fac']

    across = vmath('DOT_PRODUCT', attr('rest_co'), attr('fiber_u'))
    comb = N.new('ShaderNodeCombineXYZ')
    L.new(across, comb.inputs['X'])
    coarse = wave(comb.outputs['Vector'], 60.0, 0.8)
    fine = wave(comb.outputs['Vector'], 150.0, 1.4)
    mul = N.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    L.new(coarse, mul.inputs[0])
    L.new(fine, mul.inputs[1])
    stripes = N.new('ShaderNodeMath')
    stripes.operation = 'POWER'
    L.new(mul.outputs[0], stripes.inputs[0])
    stripes.inputs[1].default_value = 0.5

    col = N.new('ShaderNodeMix')
    col.data_type = 'RGBA'
    col.inputs['A'].default_value = (*light, 1)
    col.inputs['B'].default_value = (*dark, 1)
    L.new(stripes.outputs[0], col.inputs['Factor'])

    geo = N.new('ShaderNodeNewGeometry')
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.44
    ramp.color_ramp.elements[0].color = (0.45, 0.45, 0.45, 1)
    ramp.color_ramp.elements[1].position = 0.54
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    L.new(geo.outputs['Pointiness'], ramp.inputs['Fac'])
    ao = N.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = 0.02
    ao.samples = 8
    shade = N.new('ShaderNodeMix')
    shade.data_type = 'RGBA'
    shade.blend_type = 'MULTIPLY'
    shade.inputs['Factor'].default_value = 1.0
    L.new(ramp.outputs['Color'], shade.inputs['A'])
    L.new(ao.outputs['AO'], shade.inputs['B'])
    final = N.new('ShaderNodeMix')
    final.data_type = 'RGBA'
    final.blend_type = 'MULTIPLY'
    final.inputs['Factor'].default_value = 0.8
    L.new(col.outputs['Result'], final.inputs['A'])
    L.new(shade.outputs['Result'], final.inputs['B'])
    L.new(final.outputs['Result'], p.inputs['Base Color'])
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.3
    bump.inputs['Distance'].default_value = 0.0015
    L.new(stripes.outputs[0], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


MAT = {
    'muscle': shader('muscle', (0.56, 0.56, 0.57), (0.27, 0.27, 0.29)),
    'red': shader('red', (0.72, 0.27, 0.2), (0.4, 0.1, 0.08)),
    'red2': shader('red2', (0.7, 0.43, 0.38), (0.42, 0.24, 0.21)),
    'bone': shader('bone', (0.68, 0.68, 0.68), fibres=False, rough=0.5),
    'skin': shader('skin', (0.55, 0.55, 0.56), fibres=False, rough=0.5),
    'eye': shader('eye', (0.06, 0.06, 0.07), fibres=False, rough=0.1),
    'shorts': shader('shorts', (0.012, 0.012, 0.014), fibres=False, rough=0.6, sheen=0.3),
    'shoe': shader('shoe', (0.42, 0.43, 0.45), fibres=False, rough=0.65),
    'sole': shader('sole', (0.92, 0.92, 0.9), fibres=False, rough=0.5),
    'iron': shader('iron', (0.04, 0.04, 0.045), fibres=False, rough=0.3, metal=0.85),
    'chrome': shader('chrome', (0.72, 0.72, 0.74), fibres=False, rough=0.16, metal=1.0),
    'bench': shader('bench', (0.06, 0.065, 0.08), fibres=False, rough=0.6),
    'bench_leg': shader('bench_leg', (0.25, 0.26, 0.28), fibres=False, rough=0.35, metal=0.8),
    'floor': shader('floor', (1, 1, 1), fibres=False),
}

# working muscles: name prefix → strength (1 = main, 0.5 = helping)
WORK = {
    'biceps_curl': {'biceps_brachii': 1, 'brachialis': 1, 'brachioradialis': 0.5},
    'tricep_kickback': {'triceps_brachii': 1, 'anconeus': 1},
    'overhead_extension': {'triceps_brachii': 1, 'anconeus': 1},
    'shrug': {'trapezius': 1, 'levator_scapulae': 1},
    'bench_press': {'pectoralis_major': 1, 'triceps_brachii': 0.5, 'deltoid': 0.5},
}[EXERCISE]

# ---------------------------------------------------------------- anatomy model
bpy.ops.import_scene.gltf(filepath=MODEL)
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'):
        bpy.data.objects.remove(o)
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
rig.matrix_world = Matrix.Identity(4)
anatomy = [o for o in bpy.data.objects if o.type == 'MESH']
BONES = {'clavicle', 'scapula', 'humerus', 'radius', 'ulna', 'hand_skeleton', 'femur', 'patella', 'tibia', 'fibula',
         'foot_skeleton', 'toe_bones', 'pelvis', 'rib_cage', 'skull', 'cervical_spine', 'thoracic_spine', 'lumbar_spine'}


def base_name(o):
    for suffix in ('_left', '_right'):
        if o.name.endswith(suffix):
            return o.name[: -len(suffix)]
    return o.name


def fibre_attributes(o):
    """Rest position and the across-fibre direction, from the muscle's long axis (PCA)."""
    me = o.data
    pts = [v.co for v in me.vertices]
    c = sum(pts, V()) / len(pts)
    cov = [[0.0] * 3 for _ in range(3)]
    for p in pts:
        d = p - c
        for i in range(3):
            for j in range(3):
                cov[i][j] += d[i] * d[j]
    axis = V((0.3, 0.2, 1)).normalized()
    for _ in range(30):  # power iteration
        axis = V([sum(cov[i][j] * axis[j] for j in range(3)) for i in range(3)])
        axis.normalize()
    rest = me.attributes.new('rest_co', 'FLOAT_VECTOR', 'POINT')
    fu = me.attributes.new('fiber_u', 'FLOAT_VECTOR', 'POINT')
    for v in me.vertices:
        u = axis.cross(v.normal)
        if u.length < 1e-4:
            u = axis.orthogonal()
        u.normalize()
        rest.data[v.index].vector = v.co
        fu.data[v.index].vector = u


for o in anatomy:
    o.data.materials.clear()
    name = base_name(o)
    for p in o.data.polygons:
        p.use_smooth = True
    if name == 'skull':
        o.hide_render = True  # the MPFB head goes here
        continue
    if name in BONES:
        o.data.materials.append(MAT['bone'])
        continue
    strength = next((s for prefix, s in WORK.items() if name.startswith(prefix)), 0)
    o.data.materials.append(MAT['red'] if strength >= 1 else MAT['red2'] if strength > 0 else MAT['muscle'])
    fibre_attributes(o)

B = rig.data.bones
PB = rig.pose.bones


def bone_point(name, tail=False):
    b = B[name]
    return (b.tail_local if tail else b.head_local).copy()


# ---------------------------------------------------------------- head (MPFB) on the neck
def make_mpfb():
    """An MPFB man with the fingers closed in a grip, baked into the mesh."""
    macro = TargetService.get_default_macro_info_dict()
    macro.update({'gender': 1.0, 'age': 0.45, 'muscle': 0.9, 'weight': 0.5})
    h = HumanService.create_human(macro_detail_dict=macro)
    r = HumanService.add_builtin_rig(h, 'game_engine')
    if h.data.shape_keys:
        with bpy.context.temp_override(object=h, active_object=h, selected_objects=[h]):
            bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for side in ('l', 'r'):
        for f in ('index', 'middle', 'ring', 'pinky'):
            for k, deg in (('01', 55), ('02', 75), ('03', 55)):
                pb = r.pose.bones[f'{f}_{k}_{side}']
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = Quaternion((1, 0, 0), math.radians(deg))
        for k, deg in (('02', 25), ('03', 30)):
            pb = r.pose.bones[f'thumb_{k}_{side}']
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = Quaternion((1, 0, 0), math.radians(deg))
    bpy.context.view_layer.update()
    arm_mod = next(m for m in h.modifiers if m.type == 'ARMATURE')
    with bpy.context.temp_override(object=h, active_object=h, selected_objects=[h]):
        bpy.ops.object.modifier_apply(modifier=arm_mod.name)
    return h, r


def cut_mpfb(src, keep_fn, mats, mat_fn, name):
    """A copy of the MPFB mesh with only the faces whose verts pass keep_fn."""
    o = src.copy()
    o.data = src.data.copy()
    o.name = name
    scene.collection.objects.link(o)
    gi = {g.name: g.index for g in o.vertex_groups}
    wts = [{g.group: g.weight for g in v.groups} for v in o.data.vertices]

    def w(i, n):
        return wts[i].get(gi.get(n, -1), 0.0)

    keep = {v.index for v in o.data.vertices if keep_fn(v, lambda n, i=v.index: w(i, n))}
    o.data.materials.clear()
    for m in mats:
        o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
        p.material_index = mat_fn(p, lambda n, i: w(i, n))
    bm = bmesh.new()
    bm.from_mesh(o.data)
    drop = [f for f in bm.faces if not all(v.index in keep for v in f.verts)]
    bmesh.ops.delete(bm, geom=drop, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    o.parent = None
    o.modifiers.clear()
    o.vertex_groups.clear()
    o.matrix_world = Matrix.Identity(4)
    return o


def attach(o, bone):
    """Makes o follow a bone of the anatomy rig (bone parents sit at the bone's tail)."""
    bpy.context.view_layer.update()
    o.parent = rig
    o.parent_type = 'BONE'
    o.parent_bone = bone
    o.matrix_parent_inverse = (rig.matrix_world @ PB[bone].matrix @ Matrix.Translation(V((0, B[bone].length, 0)))).inverted()


mpfb, mpfb_rig = make_mpfb()
MB = mpfb_rig.data.bones
neck_z = MB['neck_01'].head_local.z


def is_eye(v, w):
    return w('helper-l-eye') > 0.5 or w('helper-r-eye') > 0.5


def make_head():
    h = cut_mpfb(
        mpfb,
        lambda v, w: is_eye(v, w) or (w('body') > 0.5 and (w('head') > 0.5 or (w('neck_01') > 0.3 and v.co.z > neck_z + 0.01))),
        [MAT['skin'], MAT['eye']],
        lambda p, w: 1 if all(w('helper-l-eye', i) > 0.5 or w('helper-r-eye', i) > 0.5 for i in p.vertices) else 0,
        'head')
    # fit to the skull: same height and top, centred front-to-back
    skull = bpy.data.objects['skull']
    sv = [skull.matrix_world @ v.co for v in skull.data.vertices]
    hv = [v.co for v in h.data.vertices]
    face = [v for v in hv if v.y < -0.04]
    s_top, s_bot = max(v.z for v in sv), min(v.z for v in sv if v.y < -0.03)
    h_top, h_bot = max(v.z for v in hv), min(v.z for v in face) if face else min(v.z for v in hv)
    k = (s_top - s_bot) / max(1e-3, (h_top - h_bot))
    s_cy = (max(v.y for v in sv) + min(v.y for v in sv)) / 2
    h_cy = (max(v.y for v in hv) + min(v.y for v in hv)) / 2
    h.data.transform(Matrix.Translation(V((0, s_cy, s_top))) @ Matrix.Scale(k * 1.04, 4) @ Matrix.Translation(V((0, -h_cy, -h_top))))
    attach(h, 'head')
    return h


head = make_head()

HAND_PARTS = ('hand_skeleton', 'thenar_muscles', 'hypothenar_muscles', 'interossei', 'lumbricals', 'adductor_pollicis')
GRIP_REST = {}


def make_hand(side):
    """MPFB's gripping hand, fitted to the anatomy wrist and hand bones."""
    m = side  # 'l' / 'r'
    z = {'l': 'l', 'r': 'r'}[side]
    fingers = [f'{f}_{k}_{m}' for f in ('index', 'middle', 'ring', 'pinky', 'thumb') for k in ('01', '02', '03')]
    lo = MB[f'lowerarm_{m}']
    lo_dir = (lo.tail_local - lo.head_local)

    def keep(v, w):
        if w('body') < 0.5:
            return False
        if w(f'hand_{m}') + sum(w(f) for f in fingers) > 0.5:
            return True
        along = (v.co - lo.head_local).dot(lo_dir) / lo_dir.length_squared
        return w(f'lowerarm_{m}') > 0.3 and along > 0.88

    o = cut_mpfb(mpfb, keep, [MAT['skin']], lambda p, w: 0, f'hand_{side}')
    m_o = MB[f'hand_{m}'].head_local
    m_aim = MB[f'middle_01_{m}'].head_local - m_o
    m_across = MB[f'pinky_01_{m}'].head_local - MB[f'index_01_{m}'].head_local
    z_o = B[f'hand_{z}'].head_local
    z_aim = B[f'middle_prox_{z}'].head_local - z_o
    z_across = B[f'little_prox_{z}'].head_local - B[f'index_prox_{z}'].head_local
    k = z_aim.length / m_aim.length
    rot = frame(z_aim, z_across) @ frame(m_aim, m_across).inverted()
    M = Matrix.Translation(z_o) @ rot.to_4x4() @ Matrix.Scale(k, 4) @ Matrix.Translation(-m_o)
    o.data.transform(M)
    # where the dumbbell handle sits: inside the closed fingers
    pbs = mpfb_rig.pose.bones
    # the handle runs through the fist: between the knuckles and the curled middle finger joints,
    # pulled a little towards the palm
    mids = [mpfb_rig.matrix_world @ pbs[f'{f}_02_{m}'].head for f in ('index', 'middle', 'ring', 'pinky')]
    tips = [mpfb_rig.matrix_world @ pbs[f'{f}_03_{m}'].head for f in ('index', 'middle', 'ring', 'pinky')]
    base = [MB[f'{f}_01_{m}'].head_local for f in ('index', 'middle', 'ring', 'pinky')]
    centre = (sum(mids, V()) + sum(tips, V()) + 2 * sum(base, V())) / 16
    GRIP_REST[side] = (M @ centre, (rot @ m_across).normalized())
    attach(o, f'hand_{z}')
    return o


def frame(aim, ref):
    y = aim.normalized()
    zz = (ref - y * ref.dot(y)).normalized()
    return Matrix((y.cross(zz), y, zz)).transposed()


hands = [make_hand('l'), make_hand('r')]


def trim_beyond_wrist():
    """Removes the forearm muscles' tendon strands that run past the wrist (the fingers are MPFB's now)."""
    for side, z in (('left', 'l'), ('right', 'r')):
        wrist = B[f'hand_{z}'].head_local
        d = (B[f'forearm_{z}'].tail_local - B[f'forearm_{z}'].head_local).normalized()
        for o in anatomy:
            if not o.name.endswith(side) or o.hide_render:
                continue
            if not any(k in o.name for k in ('finger', 'forearm', 'wrist', 'pollicis', 'brachioradialis', 'pronator', 'supinator', 'radius', 'ulna')):
                continue
            bm = bmesh.new()
            bm.from_mesh(o.data)
            gone = [v for v in bm.verts if (v.co - wrist).dot(d) > 0.012 and (v.co - wrist).length < 0.3]
            if gone:
                bmesh.ops.delete(bm, geom=gone, context='VERTS')
                bm.to_mesh(o.data)
            bm.free()


for o in anatomy:
    if base_name(o) in HAND_PARTS:
        o.hide_render = True
trim_beyond_wrist()


def trim_under_head():
    """Neck muscles that reach the skull would poke through the MPFB head: cut them where it covers."""
    cut_z = B['head'].head_local.z + 0.01
    for o in anatomy:
        if o.hide_render or not any(k in o.name for k in ('trapezius', 'splenius', 'sternocleidomastoid', 'deep_neck', 'levator', 'scalenes', 'transversospinales', 'cervical_spine', 'erector_spinae')):
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        gone = [v for v in bm.verts if v.co.z > cut_z]
        if gone:
            bmesh.ops.delete(bm, geom=gone, context='VERTS')
            bm.to_mesh(o.data)
        bm.free()


trim_under_head()
bpy.data.objects.remove(mpfb)
bpy.data.objects.remove(mpfb_rig)


# ---------------------------------------------------------------- shorts and shoes: shells over the anatomy
def shell(name, parts, keep, voxel, push, smooth_iter):
    """A smooth closed surface over the given anatomy parts (voxel remesh of their union), cut by
    keep(z), pushed out a little."""
    objs = [o for o in anatomy if o.name in parts or base_name(o) in parts]
    copies = []
    for o in objs:
        c = o.copy()
        c.data = o.data.copy()
        c.modifiers.clear()
        if c.data.shape_keys:
            c.shape_key_clear()
        c.parent = None
        c.matrix_world = o.matrix_world.copy()
        scene.collection.objects.link(c)
        copies.append(c)
    bpy.ops.object.select_all(action='DESELECT')
    for c in copies:
        c.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    s = bpy.context.active_object
    s.name = name
    s.vertex_groups.clear()
    for a in list(s.data.attributes):
        if a.name in ('rest_co', 'fiber_u'):
            s.data.attributes.remove(a)
    rm = s.modifiers.new('remesh', 'REMESH')
    rm.mode = 'VOXEL'
    rm.voxel_size = voxel
    sm = s.modifiers.new('smooth', 'SMOOTH')
    sm.iterations = smooth_iter
    sm.factor = 0.8
    with bpy.context.temp_override(object=s, active_object=s, selected_objects=[s]):
        bpy.ops.object.modifier_apply(modifier='remesh')
        bpy.ops.object.modifier_apply(modifier='smooth')
    bm = bmesh.new()
    bm.from_mesh(s.data)
    drop = [f for f in bm.faces if not all(keep(v.co) for v in f.verts)]
    bmesh.ops.delete(bm, geom=drop, context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    for v in bm.verts:
        v.co += v.normal * push
    bm.to_mesh(s.data)
    bm.free()
    for p in s.data.polygons:
        p.use_smooth = True
    s.data.materials.clear()
    return s


HIP_Z = bone_point('thigh_l').z
KNEE_Z = bone_point('shin_l').z
WAIST = bone_point('lumbar').z + 0.015
HEM = HIP_Z - 0.48 * (HIP_Z - KNEE_Z)
shorts = shell('shorts', ['gluteus_maximus', 'gluteus_medius_minimus', 'tensor_fasciae_latae', 'quadriceps', 'hamstrings',
                          'adductors', 'sartorius', 'iliopsoas', 'pelvis', 'pelvic_floor', 'deep_hip_rotators',
                          'rectus_abdominis', 'abdominal_obliques', 'transversus_abdominis', 'quadratus_lumborum',
                          'erector_spinae', 'lumbar_spine'],
               lambda co: HEM < co.z < WAIST, 0.016, 0.014, 8)
shorts.data.materials.append(MAT['shorts'])
# skin the shorts to the pelvis and thighs
for g in ('pelvis', 'thigh_l', 'thigh_r'):
    shorts.vertex_groups.new(name=g)
for v in shorts.data.vertices:
    t = min(1.0, max(0.0, (HIP_Z + 0.02 - v.co.z) / 0.16))
    t = t * t * (3 - 2 * t)
    side = 'thigh_l' if v.co.x > 0 else 'thigh_r'
    shorts.vertex_groups['pelvis'].add([v.index], 1 - t, 'REPLACE')
    shorts.vertex_groups[side].add([v.index], t, 'REPLACE')
arm_mod = shorts.modifiers.new('rig', 'ARMATURE')
arm_mod.object = rig
shorts.parent = rig

ANKLE_Z = bone_point('foot_l').z + 0.045
shoes = []
for side in ('left', 'right'):
    parts = ['foot_skeleton', 'foot_intrinsics', 'toe_bones', 'toe_extensors', 'fibularis', 'tibialis_anterior',
             'deep_posterior_leg', 'soleus', 'gastrocnemius', 'tibia', 'fibula']
    objs = [f'{p}_{side}' for p in parts]
    sh = shell(f'shoe_{side}', [p for p in objs], lambda co: co.z < ANKLE_Z, 0.009, 0.007, 4)
    shoes.append(sh)


def fix_shoe(sh, side):
    sh.data.materials.append(MAT['shoe'])
    sh.data.materials.append(MAT['sole'])
    zmin = min(v.co.z for v in sh.data.vertices)
    for p in sh.data.polygons:
        if p.center.z < zmin + 0.017:
            p.material_index = 1
    g = sh.vertex_groups.new(name=f'foot_{side[0]}')
    g.add([v.index for v in sh.data.vertices], 1.0, 'REPLACE')
    m = sh.modifiers.new('rig', 'ARMATURE')
    m.object = rig
    sh.parent = rig


for sh, side in zip(shoes, ('left', 'right')):
    fix_shoe(sh, side)

# ---------------------------------------------------------------- exercises (body frame: facing -Y)


def arm(U, F):
    return {'U': V(U).normalized(), 'F': V(F).normalized()}


def legs(thigh, calf, foot=None):
    return {'thigh': V(thigh).normalized(), 'calf': V(calf).normalized(), 'foot': V(foot).normalized() if foot else None}


STAND = legs((0.0, 0.0, -1), (0.0, 0.01, -1))
GLOBAL = Matrix.Identity(4)
CLAV = (0.0, 0.0)
SPINE = (UP, UP)
PELVIS = (UP, UP)
DUMBBELLS = 2

if EXERCISE == 'biceps_curl':
    ARMS = (arm((0.08, -0.03, -1), (0.08, -0.12, -1)), arm((0.08, -0.12, -1), (0.03, -0.62, 0.78)))
    LEGS = (STAND, STAND)
    GRIP = 'supine'
    CAM, TARGET, LENS = V((1.45, -2.45, 1.12)), V((0, 0, 0.92)), 27
elif EXERCISE == 'tricep_kickback':
    SPINE = (unit(0, -0.9, 0.44), unit(0, -0.9, 0.44))
    PELVIS = (unit(0, -0.6, 0.8), unit(0, -0.6, 0.8))
    bent = legs((0, -0.36, -0.93), (0, 0.2, -0.98), (0.2, -0.9, -0.38))
    LEGS = (bent, bent)
    ARMS = (arm((0.05, 0.9, -0.42), (0.02, -0.42, -0.91)), arm((0.05, 0.92, -0.38), (0.03, 0.95, -0.3)))
    GRIP = 'neutral'
    CAM, TARGET, LENS = V((2.6, -0.95, 0.85)), V((0, -0.15, 0.72)), 27
elif EXERCISE == 'overhead_extension':
    ARMS = (arm((-0.22, -0.14, 0.96), (-0.22, 0.55, -0.8)), arm((-0.22, -0.1, 0.97), (-0.25, -0.05, 0.97)))
    LEGS = (STAND, STAND)
    GRIP = 'neutral'
    DUMBBELLS = 1
    CAM, TARGET, LENS = V((2.6, 1.2, 1.15)), V((0, 0, 1.0)), 27
elif EXERCISE == 'shrug':
    ARMS = (arm((0.1, 0, -1), (0.1, -0.03, -1)), arm((0.1, 0, -1), (0.1, -0.03, -1)))
    LEGS = (STAND, STAND)
    CLAV = (0.0, 22.0)
    GRIP = 'neutral'
    CAM, TARGET, LENS = V((1.6, 2.4, 1.15)), V((0, 0, 0.95)), 27
elif EXERCISE == 'bench_press':
    lying = legs((0.14, 0.42, -0.9), (0.06, 1, -0.1), (0.2, 0.38, -0.9))
    LEGS = (lying, lying)
    ARMS = (arm((0.86, 0.3, -0.42), (0.05, -1, -0.06)), arm((0.12, -1, -0.04), (0.08, -1, -0.02)))
    GRIP = 'prone'
    GLOBAL = Matrix.Rotation(math.radians(-90), 4, 'X')
    CAM, TARGET, LENS = V((2.75, -0.35, 1.5)), V((0, 0.22, 0.6)), 27
else:
    raise SystemExit(f'unknown exercise {EXERCISE}')


def rest_dir(name):
    b = B[name]
    return (b.tail_local - b.head_local).normalized()


def frame(aim, ref):
    y = aim.normalized()
    z = (ref - y * ref.dot(y)).normalized()
    return Matrix((y.cross(z), y, z)).transposed()


def mirror(v, s):
    return V((v.x * s, v.y, v.z))


REST = {}
for side in ('l', 'r'):
    U0, F0 = rest_dir(f'upper_arm_{side}'), rest_dir(f'forearm_{side}')
    bend0 = U0.cross(F0)
    if bend0.length < 0.05:  # straight rest arm: elbow bends about the body's X axis
        bend0 = V((-1, 0, 0))
    across0 = B[f'little_prox_{side}'].head_local - B[f'index_prox_{side}'].head_local
    REST[side] = {'U': U0, 'F': F0, 'bend': bend0.normalized(), 'across': across0.normalized()}


def bend_for(U, F):
    c = U.cross(F)
    return c.normalized() if c.length > 0.3 else V((-1, 0, 0))


def across_for(F, bend, s):
    if GRIP == 'supine':
        return mirror(V((-1, 0, 0)), s)
    if GRIP == 'prone':
        return mirror(V((1, 0, 0)), s)
    return F.cross(bend)


def set_bone(name, rot):
    bpy.context.view_layer.update()
    pb = PB[name]
    head_pos = pb.matrix.translation.copy()
    m = rot.to_matrix().to_4x4() @ B[name].matrix_local
    m.translation = head_pos
    pb.matrix = m


def from_to(name, aim):
    return rest_dir(name).rotation_difference(aim)


FINGERS = ('index', 'middle', 'ring', 'little')


def pose(u):
    for pb in PB:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion()
        pb.location = (0, 0, 0)
    q_pelvis = UP.rotation_difference(PELVIS[0].slerp(PELVIS[1], u) if PELVIS[0] != PELVIS[1] else PELVIS[0])
    q_spine = UP.rotation_difference(SPINE[0].slerp(SPINE[1], u) if SPINE[0] != SPINE[1] else SPINE[0])
    set_bone('pelvis', q_pelvis)
    set_bone('lumbar', Quaternion().slerp(q_spine, 0.6))
    set_bone('chest', q_spine)
    rise = math.radians(CLAV[0] + (CLAV[1] - CLAV[0]) * u)
    for side, s in (('l', 1), ('r', -1)):
        c = rest_dir(f'shoulder_{side}')
        set_bone(f'shoulder_{side}', q_spine @ Quaternion(c.cross(UP).normalized(), rise))
        a, b = ARMS
        U = mirror(a['U'].slerp(b['U'], u), s).normalized()
        F = mirror(a['F'].slerp(b['F'], u), s).normalized()
        ba = bend_for(mirror(a['U'], s), mirror(a['F'], s))
        bb = bend_for(mirror(b['U'], s), mirror(b['F'], s))
        mid = ba.slerp(bb, u) if ba.angle(bb) > 1e-3 else ba
        c2 = U.cross(F)
        bend = c2.normalized() if c2.length > 0.3 else mid
        if bend.dot(mid) < 0:
            bend = -bend
        r = REST[side]
        set_bone(f'upper_arm_{side}', (frame(U, bend) @ frame(r['U'], r['bend']).inverted()).to_quaternion())
        r_fo = frame(F, bend) @ frame(r['F'], r['bend']).inverted()
        want = across_for(F, bend, s)
        have = r_fo @ r['across']
        hp = (have - F * have.dot(F)).normalized()
        wp = (want - F * want.dot(F)).normalized()
        ang = math.atan2(hp.cross(wp).dot(F), hp.dot(wp))
        set_bone(f'forearm_{side}', (Matrix.Rotation(ang, 3, F) @ r_fo).to_quaternion())
        la, lb = LEGS
        set_bone(f'thigh_{side}', from_to(f'thigh_{side}', mirror(la['thigh'].slerp(lb['thigh'], u), s)))
        set_bone(f'shin_{side}', from_to(f'shin_{side}', mirror(la['calf'].slerp(lb['calf'], u), s)))
        if la['foot'] is not None:
            set_bone(f'foot_{side}', from_to(f'foot_{side}', mirror(la['foot'], s)))
    bpy.context.view_layer.update()




# ---------------------------------------------------------------- dumbbells, floor, bench
def cylinder(radius, depth, mat, verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth)
    o = bpy.context.active_object
    o.data.materials.append(MAT[mat])
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4
    return o


def dumbbell(name):
    parts = [cylinder(0.0155, 0.15, 'chrome')]
    for z in (-0.085, 0.085):
        p = cylinder(0.058, 0.034, 'iron', verts=6)
        p.data.transform(Matrix.Translation(V((0, 0, z))))
        parts.append(p)
        c = cylinder(0.024, 0.012, 'chrome')
        c.data.transform(Matrix.Translation(V((0, 0, z * 0.72))))
        parts.append(c)
    for p in parts:
        p.data.transform(Matrix.Rotation(math.radians(90), 4, 'Y'))
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    d = bpy.context.active_object
    d.name = name
    return d


bells = [dumbbell(f'db{i}') for i in range(DUMBBELLS)]


def grip_point(side):
    """The handle position in the closed hand and the direction across the knuckles (armature space)."""
    delta = PB[f'hand_{side}'].matrix @ B[f'hand_{side}'].matrix_local.inverted()
    centre, across = GRIP_REST[side]
    return delta @ centre, (delta.to_3x3() @ across).normalized()


def place_dumbbells():
    if DUMBBELLS == 2:
        for d, side in zip(bells, ('l', 'r')):
            c, axis = grip_point(side)
            q = V((1, 0, 0)).rotation_difference(axis)
            d.matrix_world = rig.matrix_world @ (Matrix.Translation(c) @ q.to_matrix().to_4x4())
    else:
        mid = (grip_point('l')[0] + grip_point('r')[0]) / 2
        q = V((1, 0, 0)).rotation_difference(UP)
        bells[0].matrix_world = rig.matrix_world @ (Matrix.Translation(mid + V((0, 0, -0.1))) @ q.to_matrix().to_4x4())


bpy.ops.mesh.primitive_plane_add(size=30)
floor = bpy.context.active_object
floor.data.materials.append(MAT['floor'])
floor.is_shadow_catcher = True

VISIBLE = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render and o not in bells and o != floor]


def evaluated_points(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in objs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        pts += [mw @ v.co for i, v in enumerate(me.vertices) if i % 3 == 0]
        ev.to_mesh_clear()
    return pts


rig.matrix_world = GLOBAL
pose(0.0)
bpy.context.view_layer.update()
low = min(p.z for p in evaluated_points(shoes))
rig.matrix_world = Matrix.Translation(V((0, 0, -low))) @ GLOBAL
if EXERCISE == 'bench_press':
    bpy.context.view_layer.update()
    y0 = (rig.matrix_world @ V((0, 0, 0.62))).y
    y1 = (rig.matrix_world @ V((0, 0, 1.62))).y
    back = [o for o in VISIBLE if base_name(o) in ('gluteus_maximus', 'erector_spinae', 'trapezius', 'latissimus_dorsi', 'rib_cage', 'scapula', 'shorts')]
    pts = [p for p in evaluated_points(back) if -0.16 < p.x < 0.16 and min(y0, y1) + 0.05 < p.y < max(y0, y1)]
    top = min(p.z for p in pts)
    bpy.ops.mesh.primitive_cube_add(size=1)
    pad = bpy.context.active_object
    pad.data.materials.append(MAT['bench'])
    pad.scale = (0.3, abs(y1 - y0), 0.07)
    pad.location = (0, (y0 + y1) / 2, top - 0.035)
    bev = pad.modifiers.new('bevel', 'BEVEL')
    bev.width, bev.segments = 0.025, 4
    for yy in (y0 + 0.1, y1 - 0.1):
        bpy.ops.mesh.primitive_cube_add(size=1)
        leg = bpy.context.active_object
        leg.data.materials.append(MAT['bench_leg'])
        leg.scale = (0.22, 0.05, top - 0.07)
        leg.location = (0, yy, (top - 0.07) / 2)


# ---------------------------------------------------------------- lights and camera
def light(loc, energy, size):
    data = bpy.data.lights.new('l', 'AREA')
    data.energy, data.size = energy, size
    o = bpy.data.objects.new('l', data)
    scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (V(TARGET) - V(loc)).to_track_quat('-Z', 'Y').to_euler()


light(CAM + V((-1.5, -0.8, 2.4)), 120, 3.0)
light(V((-2.4, 1.6, 2.2)), 60, 2.0)
light(V((2.4, 2.4, 1.8)), 70, 1.5)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
cam.data.lens = LENS
scene.collection.objects.link(cam)
cam.location = CAM
cam.rotation_euler = (V(TARGET) - CAM).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam


def phase(f):
    t = (f % (FPS * REP_SECONDS)) / (FPS * REP_SECONDS)
    tri = 1 - abs(2 * t - 1)
    tri = min(1.0, max(0.0, (tri - 0.06) / 0.88))
    return 0.5 - 0.5 * math.cos(math.pi * tri)


os.makedirs(OUT_DIR, exist_ok=True)
frames = [(STILL, os.path.join(OUT_DIR, f'still_{EXERCISE}_{STILL:.2f}.png'))] if STILL is not None else [
    (phase(f), os.path.join(OUT_DIR, f'f_{f:04d}.png')) for f in range(FRAMES)]
for u, path in frames:
    pose(u)
    place_dumbbells()
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
print('DONE', EXERCISE)
