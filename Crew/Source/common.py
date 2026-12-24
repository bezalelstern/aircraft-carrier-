"""Shared helpers for the deck crew build. Blender 5.x as the bpy module, metres, Z up, the person faces -Y."""
import bpy, math, numpy as np
from mathutils import Vector

def data(name, verts, faces, like=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    return ob

def coords(ob):
    a = np.empty(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def put(ob, a): ob.data.vertices.foreach_set('co', np.asarray(a, float).ravel()); ob.data.update()
def normals(ob):
    a = np.empty(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)

def only(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]

def bake_modifiers(ob):
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear(); old = ob.data
    if ob.data.shape_keys: ob.shape_key_clear()
    ob.data = me; return ob

def cut(src, keep, name):
    """Copy the faces of src whose vertices are all in the boolean array keep, with vertex groups."""
    import bmesh
    ob = src.copy(); ob.data = src.data.copy(); ob.name = ob.data.name = name; ob.hide_render = False; bpy.context.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep[v.index]], context='VERTS')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(ob.data); bm.free(); return ob

def group_mask(ob, name, limit=.5):
    g = ob.vertex_groups[name].index; out = np.zeros(len(ob.data.vertices), bool)
    for v in ob.data.vertices:
        for e in v.groups:
            if e.group == g and e.weight >= limit: out[v.index] = True
    return out

def look(path, target=(0, 0, .9), frm=(1.2, -3, 1.4), lens=60, size=(500, 800), samples=24):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.resolution_percentage = 100
    cam = bpy.data.objects.get('LookCam')
    if not cam:
        cam = bpy.data.objects.new('LookCam', bpy.data.cameras.new('LookCam')); sc.collection.objects.link(cam)
        sun = bpy.data.objects.new('LookSun', bpy.data.lights.new('LookSun', 'SUN')); sun.data.energy = 3.2; sun.data.angle = .02
        sun.rotation_euler = (.75, .1, .7); sc.collection.objects.link(sun)
        w = sc.world or bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .56, .7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    cam.location = frm; cam.rotation_euler = (Vector(target) - Vector(frm)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
    sc.camera = cam; sc.view_settings.view_transform = 'AgX'; sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
