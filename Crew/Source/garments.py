"""Stage 2: trousers and jersey from the clothing base of the body, draped with a cloth simulation.
Run: python3 garments.py BODY.blend OUT.blend"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
bpy.ops.wm.open_mainfile(filepath=sys.argv[1])
body, rig = bpy.data.objects['Body'], bpy.data.objects['Rig']; sc = bpy.context.scene
tights = cut(body, group_mask(body, 'helper-tights'), 'Tights'); skin = cut(body, group_mask(body, 'body'), 'Skin')
for o in (body, tights, skin): o.hide_render = True
rng = np.random.default_rng(78)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def weight(ob, names):
    idx = {ob.vertex_groups[n].index for n in names}; w = np.zeros(len(ob.data.vertices))
    for v in ob.data.vertices: w[v.index] = sum(g.weight for g in v.groups if g.group in idx)
    return w
def smooth(ob, factor, n, keep=None):
    c = coords(ob); mo = ob.modifiers.new('S', 'SMOOTH'); mo.factor = factor; mo.iterations = n; bake_modifiers(ob)
    if keep is not None: put(ob, c * keep[:, None] + coords(ob) * (1 - keep[:, None]))
def offset(ob, d): put(ob, coords(ob) + normals(ob) * np.asarray(d).reshape(-1, 1))
def subdivide(ob, n):
    mo = ob.modifiers.new('Sub', 'SUBSURF'); mo.levels = mo.render_levels = n; bake_modifiers(ob)
def pin(ob, w):
    g = ob.vertex_groups.get('PIN') or ob.vertex_groups.new(name='PIN')
    for i, x in enumerate(w): g.add([i], float(x), 'REPLACE')

def drape(ob, collider, grow, frames, bend, gap=.004, quality=8, gravity=1.):
    """Let the fabric grow by the given share between its pins, so that it falls into real folds."""
    co = collider.modifiers.new('Collide', 'COLLISION'); collider.collision.thickness_outer = gap; collider.collision.cloth_friction = 12
    mo = ob.modifiers.new('Cloth', 'CLOTH'); s, k = mo.settings, mo.collision_settings
    s.quality = quality; s.mass = .25; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = bend
    s.tension_damping = s.compression_damping = 8; s.air_damping = 3; s.vertex_group_mass = 'PIN'; s.pin_stiffness = 1
    s.shrink_min = -grow; s.effector_weights.gravity = gravity
    k.collision_quality = 3; k.distance_min = .003; k.use_self_collision = True; k.self_distance_min = .0025
    mo.point_cache.frame_start = 1; mo.point_cache.frame_end = frames; sc.frame_start, sc.frame_end = 1, frames
    for f in range(1, frames + 1): sc.frame_set(f); bpy.context.evaluated_depsgraph_get()
    bake_modifiers(ob); collider.modifiers.remove(co); sc.frame_set(1); print(ob.name, len(ob.data.vertices), flush=True)

# Trousers: loose straight legs, tucked over the boots.
c = coords(tights); arms = weight(tights, [n + s for n in ('clavicle_', 'upperarm_', 'lowerarm_', 'hand_') for s in 'lr'])
tr = cut(tights, (c[:, 2] < 1.03) & (c[:, 2] > .125) & (arms < .3), 'Trousers')
smooth(tr, .5, 6); z = coords(tr)[:, 2]
offset(tr, .008 + .022 * ss(1.0, .8, z) - .006 * ss(.3, .16, z)); subdivide(tr, 2)
z = coords(tr)[:, 2]; put(tr, coords(tr) + rng.normal(0, .0009, (len(z), 3)))
pin(tr, np.maximum(ss(.97, 1.0, z), ss(.185, .16, z))); drape(tr, skin, .10, 45, .35)

# Jersey: long sleeves and a turtleneck. The part under the coat is dropped later.
j = cut(tights, c[:, 2] > .9, 'Jersey'); z = coords(j)[:, 2]
hand = weight(j, ['hand_l', 'hand_r']); arm = weight(j, ['upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'hand_l', 'hand_r'])
smooth(j, .5, 3); offset(j, .005 + .005 * arm); subdivide(j, 2)
x = np.abs(coords(j)); z = x[:, 2]; put(j, coords(j) + rng.normal(0, .0007, (len(z), 3)))
pin(j, np.maximum.reduce([ss(.452, .462, x[:, 0]), ss(1.45, 1.47, z) * (x[:, 0] < .12), ss(.99, .96, z) * (x[:, 0] < .2)])); drape(j, skin, .065, 40, .2)

bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2])
