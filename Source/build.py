import bpy,bmesh,json,math,os,sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC';sc.unit_settings.scale_length=1;sc.unit_settings.length_unit='METERS'
sc.name='CVN 78 | Structural study'
for mat in list(bpy.data.materials):bpy.data.materials.remove(mat)
for coll,n,v,f,s,o in json.load(open('geom.json')):
 c=bpy.data.collections.get(coll)
 if c is None:c=bpy.data.collections.new(coll);sc.collection.children.link(c)
 m=bpy.data.meshes.new(n)
 m.from_pydata([Vector(p)-Vector(o) for p in v],[],f);m.update()
 assert not m.validate(verbose=True),n
 bm=bmesh.new();bm.from_mesh(m);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
 if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=list(bm.faces))
 assert all(e.is_manifold and e.is_contiguous for e in bm.edges),n
 assert bm.calc_volume()>1.e-6,n
 if s:
  for face in bm.faces:face.smooth=len(face.verts)==4
  for e in bm.edges:
   if e.calc_face_angle()>.48:e.smooth=False
  if n.startswith('Hull'):
   for e in bm.edges:
    if min(i.co.x for i in e.verts)>325.4 and all(i.co.z>=8.39 for i in e.verts):
     if all(i.co.x>=325.5+(min(16.95,i.co.z)-8.4)*1.159-.005 for i in e.verts):e.smooth=False
 bm.to_mesh(m);bm.free();m.update()
 ob=bpy.data.objects.new(n,m);ob.location=o;c.objects.link(ob)
 if coll.startswith('04'):ob['Travel axis']='Z | closed at 20 m'
 if n.startswith('Hull'):ob['Reference']='Z=0 waterline. 1040 ft x 134 ft. Estimated station shapes.'
sc['Units']='Metres. X forward • Y port • Z up. Origin at aft extent and waterline.'
sc['Status']='Exterior modelling study. Draft 39ft. Flight deck elevation assumed +20m. Not construction data.'
sc['Sources']='US Navy CVN-78 command history, HII elevator release, USNA EN400 p.386, DVIDS 7694421 / 7694411-18.'
sc.render.engine='BLENDER_WORKBENCH'
sc.world=bpy.data.worlds.new('World');sc.world.color=(.76,.8,.84)
sc.view_settings.view_transform='Standard'
def config(sh):
 sh.type='SOLID';sh.light='STUDIO';sh.studio_light='paint.sl';sh.color_type='SINGLE';sh.single_color=(.68,.715,.74)
 sh.show_cavity=True;sh.cavity_type='BOTH';sh.curvature_ridge_factor=1.32;sh.curvature_valley_factor=1.45
 sh.cavity_ridge_factor=1;sh.cavity_valley_factor=1.4;sh.show_specular_highlight=True;sh.show_object_outline=False
 sh.show_shadows=True;sh.shadow_intensity=.31
config(sc.display.shading);sc.display.matcap_ssao_distance=3;sc.display.matcap_ssao_samples=16;sc.display.render_aa='8'
sc.display.light_direction=(.35,-.49,.81)
def rot(d):return (-Vector(d)).to_track_quat('-Z','Y')
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   v=area.spaces.active;v.clip_end=5000;v.clip_start=.1
   v.region_3d.view_rotation=rot((.75,-1,.46));v.region_3d.view_distance=292;v.region_3d.view_location=(163,0,11)
   v.region_3d.view_perspective='ORTHO';v.overlay.show_floor=False;v.overlay.show_axis_x=False;v.overlay.show_axis_y=False;v.overlay.show_cursor=False;v.overlay.show_relationship_lines=False
   config(v.shading)
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('Ford-Base.blend'),compress=True)
