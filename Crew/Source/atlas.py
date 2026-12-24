"""Stage 4: the near level and its baked maps.
Run: python3 atlas.py OUTFIT.blend OUT_DIR   Writes near.blend and bake.npz."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from PIL import Image
from scipy import ndimage
SRC, OUT = sys.argv[1], sys.argv[2]; SIZE = int(os.environ.get('SIZE', 2048))
bpy.ops.wm.open_mainfile(filepath=SRC); sc = bpy.context.scene; rig = bpy.data.objects['Rig']
high = [o for o in bpy.data.objects if o.get('part')]
for o in list(bpy.data.objects):
    if o.type == 'MESH' and not o.get('part') and o.name != 'P_ChainHigh': bpy.data.objects.remove(o)
# Triangles per object and texture scale, near level
BUDGET = dict(face=(800, 1.7), jersey=(2900, 1), trousers=(2500, .8), vest=(3300, 1.3), boots=(1000, .9), sole=(220, .45), gloves=(2300, 1.1), helmet=(620, 1.4), liner=(300, .8), cup=(420, 1.1), black=(150, .8), strap=(150, .8), lens=(160, .8), gaiter=(420, 1.3), radio=(150, .9), chain=(720, .8), canvas=(110, .8))
SOFT = dict(jersey=8, trousers=10, vest=2)                     # sharp folds go to the relief, not to the outline
NAMES = list(BUDGET)
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
low = []
for h in high:
    l = h.copy(); l.data = h.data.copy(); l.name = 'L' + h.name; bpy.context.collection.objects.link(l); l.data.materials.clear()
    n = BUDGET[h['part']][0]; n = 330 if 'Frame' in h.name else 50 if 'Bracket' in h.name else 70 if 'Chin' in h.name else 130 if 'Cord' in h.name else n
    if h['part'] in SOFT: m = l.modifiers.new('S', 'LAPLACIANSMOOTH'); m.iterations = SOFT[h['part']]; m.lambda_factor = .5; m.lambda_border = 0; bake_modifiers(l)
    d = l.modifiers.new('D', 'DECIMATE'); d.ratio = min(1, n / tris(l)); d.use_collapse_triangulate = True; bake_modifiers(l)
    only(l); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=np.radians(72), island_margin=.0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    l['high'] = h.get('bake', h.name); low.append(l)
    b = l.data.uv_layers.new(name='Gear').data; b.foreach_set('uv', np.tile(np.float32([h.get('gear', 0), 0]), len(b))); l.data.uv_layers.active_index = 0
only(*low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
for l in low:
    u = l.data.uv_layers.active.data; a = np.empty(len(u) * 2); u.foreach_get('uv', a); u.foreach_set('uv', a * BUDGET[l['part']][1])
only(*low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
print('near', {l.name: tris(l) for l in low}, sum(tris(l) for l in low), flush=True)

sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False
def image(name, fl=False): return bpy.data.images.new(name, SIZE, SIZE, float_buffer=fl, is_data=True)
def material(img, emit=None):
    m = bpy.data.materials.new('Bake'); t = m.node_tree; n = t.nodes.new('ShaderNodeTexImage'); n.image = img; t.nodes.active = n
    if emit:
        e = t.nodes.new('ShaderNodeEmission'); t.links.new(emit(t), e.inputs[0]); t.links.new(e.outputs[0], next(x for x in t.nodes if x.type == 'OUTPUT_MATERIAL').inputs[0])
    return m
def run(l, mat, kind, samples, from_high=True, margin=6, **k):
    l.data.materials.clear(); l.data.materials.append(mat); h = bpy.data.objects[l['high']]; sc.cycles.samples = samples
    only(l); 
    if from_high: h.select_set(True)
    bpy.context.view_layer.objects.active = l
    bpy.ops.object.bake(type=kind, use_selected_to_active=from_high, cage_extrusion=.018 if from_high else 0, max_ray_distance=.042 if from_high else 0, margin=margin, use_clear=False, **k)
def pixels(img): a = np.empty(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)[::-1]
N, AO, POS, NRM = image('N'), image('AO'), image('POS', True), image('NRM', True)
N.pixels.foreach_set(np.tile(np.float32([.5, .5, 1, 1]), SIZE * SIZE))
pid = {}
for l in low: l.hide_render = True
def geo(sock): return lambda t: t.nodes.new('ShaderNodeNewGeometry').outputs[sock]
mn, ma, mp, mq = material(N), material(AO), material(POS, geo('Position')), material(NRM, geo('Normal'))
ID_IMG = np.zeros((SIZE, SIZE), np.uint8)
for l in low:
    l.hide_render = False
    for h in high: h.hide_render = bool(h.get('gear')) and h.name != l['high']    # nobody has a shadow of things that are not there
    bpy.data.objects['P_ChainHigh'].hide_render = l['high'] != 'P_ChainHigh'
    run(l, mn, 'NORMAL', 1, normal_space='TANGENT'); run(l, ma, 'AO', 48)
    hit = lambda: (np.abs(pixels(NRM)[..., :3]).sum(-1) > .5); before = hit(); run(l, mp, 'EMIT', 1, False, 0); run(l, mq, 'EMIT', 1, False, 0)
    ID_IMG[hit() & ~before] = 1 + NAMES.index(l['part']); l.hide_render = True
print('baked', flush=True)
n, ao, pos, nrm = pixels(N)[..., :3].copy(), pixels(AO)[..., 0].copy(), pixels(POS).copy(), pixels(NRM)[..., :3].copy()
np.savez_compressed(OUT + '/bake.npz', n=n, ao=ao, pos=pos, nrm=nrm, id=ID_IMG)
for l in low: l.hide_render = False; l.data.materials.clear()

# One mesh for the near level. levels.py makes the simpler ones.
only(*low); bpy.context.view_layer.objects.active = low[0]; bpy.ops.object.join(); near = bpy.context.view_layer.objects.active; near.name = near.data.name = 'Crew_Near'
for h in high + [bpy.data.objects['P_ChainHigh']]: bpy.data.objects.remove(h)
bpy.ops.wm.save_as_mainfile(filepath=OUT + '/near.blend')
