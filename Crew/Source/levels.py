"""Stage 5: two simpler levels, skin weights and the glTF file.
Run: python3 levels.py OUT_DIR   Reads near.blend, writes levels.blend and Crew-C01-web.glb."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
OUT, ID = sys.argv[1], 'C01'
bpy.ops.wm.open_mainfile(filepath=OUT + '/near.blend'); rig, near = bpy.data.objects['Rig'], bpy.data.objects['Crew_Near']
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def level(name, n):
    o = near.copy(); o.data = near.data.copy(); o.name = o.data.name = name; bpy.context.collection.objects.link(o)
    d = o.modifiers.new('D', 'DECIMATE'); d.ratio = n / tris(o); d.use_collapse_triangulate = True; bake_modifiers(o); return o
def far(name, n):
    """One closed body. Each triangle takes its colour from the nearest point of the near level."""
    o = near.copy(); o.data = near.data.copy(); o.name = o.data.name = name; bpy.context.collection.objects.link(o); o.vertex_groups.clear()
    import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); g = bm.loops.layers.uv['Gear']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.loops[0][g].uv.x > .5], context='FACES'); bm.to_mesh(o.data); bm.free()   # nothing extra at a distance
    m = o.modifiers.new('A', 'SOLIDIFY'); m.thickness = .022; m.offset = 0; m = o.modifiers.new('B', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .011; bake_modifiers(o)
    d = o.modifiers.new('D', 'DECIMATE'); d.ratio = n / tris(o); d.use_collapse_triangulate = True; bake_modifiers(o)
    src = near.data; src.calc_loop_triangles(); uv = src.uv_layers.active.data; from mathutils.geometry import barycentric_transform as bary
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    lay = o.data.uv_layers.new(name=src.uv_layers.active.name).data; o.data.uv_layers.new(name='Gear'); lay = o.data.uv_layers[0].data; body = [bool(src.uv_layers['Gear'].data[p.loop_start].uv.x < .5) for p in src.polygons]; bare = near.copy(); bare.data = near.data.copy(); bpy.context.collection.objects.link(bare); bm = bmesh.new(); bm.from_mesh(bare.data); g = bm.loops.layers.uv['Gear']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.loops[0][g].uv.x > .5], context='FACES'); bm.to_mesh(bare.data); bm.free(); src = bare.data; uv = src.uv_layers[0].data; bpy.context.view_layer.update()
    for p in o.data.polygons:
        ok, at, nn, i = bare.closest_point_on_mesh(p.center + p.normal * .02); q = src.polygons[i]; c = [src.vertices[v].co for v in q.vertices[:3]]
        u = bary(at, *c, *[Vector((*uv[l].uv, 0)) for l in list(q.loop_indices)[:3]])
        for l in p.loop_indices: lay[l].uv = u[:2]
    for g in near.vertex_groups:
        if g.name in rig.data.bones: o.vertex_groups.new(name=g.name)
    t = o.modifiers.new('W', 'DATA_TRANSFER'); t.object = bare; t.use_vert_data = True; t.data_types_verts = {'VGROUP_WEIGHTS'}; t.vert_mapping = 'POLYINTERP_NEAREST'; bake_modifiers(o); bpy.data.objects.remove(bare); return o
levels = [near, level('Crew_Mid', 4600), far('Crew_Far', 640)]
for o in levels:
    for g in list(o.vertex_groups):
        if g.name not in rig.data.bones: o.vertex_groups.remove(g)
    only(o); bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    o.parent = rig; m = o.modifiers.new('Rig', 'ARMATURE'); m.object = rig; print(o.name, tris(o), len(o.data.vertices), flush=True)
    o.data.validate()
    for p in o.data.polygons: p.use_smooth = True
bpy.ops.wm.save_as_mainfile(filepath=OUT + '/levels.blend')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT + f'/Crew-{ID}-web.glb', export_format='GLB', export_animations=False, export_skins=True, export_all_influences=False, export_def_bones=False, export_materials='NONE', export_tangents=False, export_yup=True, use_selection=False, export_cameras=False, export_lights=False)
print(os.path.getsize(OUT + f'/Crew-{ID}-web.glb'))
