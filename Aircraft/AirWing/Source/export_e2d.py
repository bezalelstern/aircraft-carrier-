"""Full E-2D for the web: one GLB with a node for every moving part and the pose table of the wing fold in glTF axes, in the format of F18F-rig.json.
usage: export_e2d.py E2D-W02.blend OUT.glb OUT.json [geometry]
geometry: all three aircraft numbers and no images, for a page that already has the textures of AirWing-W02-web.glb"""
import bpy,json,sys,os,numpy as np;from mathutils import Quaternion
src,out,js=[os.path.abspath(p) for p in sys.argv[1:4]];BARE='geometry' in sys.argv;bpy.ops.wm.open_mainfile(filepath=src,use_scripts=False);O=bpy.data.objects;R=O['E2D'];R.animation_data.action=None
for o in list(O):
 if o.name.startswith('E2D_Number_'):
  if '_600_' in o.name or BARE:o.hide_render=o.hide_viewport=False;o.hide_set(False)
  else:bpy.data.objects.remove(o)
tree=list(O)
def loc(o):m=o.matrix_world if not o.parent else o.parent.matrix_world.inverted()@o.matrix_world;t,q,s=m.decompose();return np.array(t),np.array(q)
def pose(x):R['wing_fold']=float(x);R.update_tag();bpy.context.view_layer.update();return {o.name:loc(o) for o in tree}
yt=lambda t:[round(float(x),5)+0. for x in(t[0],t[2],-t[1])];yq=lambda q:[round(float(x),6)+0. for x in(q[1],q[3],-q[2],q[0])];xs=np.linspace(0,1,81);P0=pose(0);T=[pose(x) for x in xs];mv={}
for n in P0:
 t=np.array([p[n][0] for p in T]);q0=Quaternion(P0[n][1]);L=[]
 for p in T:a=q0.inverted()@Quaternion(p[n][1]);L.append(-a if L and L[-1].dot(a)<0 else a)
 d={}
 if max(abs(1-abs(a.w)) for a in L)>1e-7:d['q']=[c for a in L for c in yq(a)]
 if np.abs(t-P0[n][0]).max()>1e-5:d['t']=[c for a in t for c in yt(a-P0[n][0])]
 if d:mv[n]=d
json.dump(dict(nodes={n:dict(t=yt(t),q=yq(q),p=O[n].parent.name if O[n].parent else None) for n,(t,q) in P0.items()},props=dict(wing_fold=dict(min=0,max=1,n=81,nodes=mv))),open(js,'w'),separators=(',',':'));print('moving',sorted(mv))
pose(0)
for o in tree:
 t,q=P0[o.name]
 if o.animation_data:o.animation_data_clear()
 o.rotation_mode='QUATERNION';o.matrix_parent_inverse.identity();o.location=t;o.rotation_quaternion=q
for i in bpy.data.images:
 if i.size[0]>2048:i.scale(2048,2048);i.pack()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_animations=False,export_image_format='NONE' if BARE else 'WEBP',export_image_quality=86,export_extras=False)
