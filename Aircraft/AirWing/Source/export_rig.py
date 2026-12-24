"""Rigged aircraft for the web, rounds W04 and W05: geometry without images, and one JSON with rest pose, pose tables, turning parts, lamps and blade discs in glTF axes.
usage: export_rig.py AIRCRAFT-W04.blend ROOT OUT.glb OUT.json.  The page takes the textures from the parked models of AirWing-W02-web.glb, by material name."""
import bpy,json,sys,os,numpy as np;from mathutils import Quaternion
src,RN,out,js=os.path.abspath(sys.argv[1]),sys.argv[2],*[os.path.abspath(p) for p in sys.argv[3:5]];bpy.context.preferences.filepaths.use_scripts_auto_execute=True;bpy.ops.wm.open_mainfile(filepath=src,use_scripts=True);O=bpy.data.objects;R=O[RN]
if R.animation_data:R.animation_data.action=None
PR={k:R.id_properties_ui(k).as_dict() for k in R.keys() if isinstance(R[k],float)};SPIN=('prop','dome','rotor','tail_rotor');tree=list(O)
for o in tree:o.hide_render=o.hide_viewport=False;o.hide_set(False)
def loc(o):m=o.matrix_world if not o.parent else o.parent.matrix_world.inverted()@o.matrix_world;t,q,s=m.decompose();return np.array(t),np.array(q)
def pose(**k):
 for p in PR:R[p]=float(k.get(p,0))
 R.update_tag();bpy.context.view_layer.update();return {o.name:loc(o) for o in tree}
yt=lambda t:[round(float(x),5)+0. for x in(t[0],t[2],-t[1])];yq=lambda q:[round(float(x),6)+0. for x in(q[1],q[3],-q[2],q[0])];P0=pose();props={}
for k,u in PR.items():
 if k in SPIN:continue
 n=dict(wing_fold=81,rotor_fold=61,gear=41).get(k,9);xs=np.linspace(u['min'],u['max'],n);T=[pose(**{k:x}) for x in xs];mv={}
 for o in P0:
  t=np.array([p[o][0] for p in T]);q0=Quaternion(P0[o][1]);L=[]
  if o.endswith('_Poles'):continue
  for p in T:a=q0.inverted()@Quaternion(p[o][1]);L.append(-a if L and L[-1].dot(a)<0 else a)
  d={}
  if max(abs(1-abs(a.w)) for a in L)>1e-7:d['q']=[c for a in L for c in yq(a)]
  if np.abs(t-P0[o][0]).max()>1e-5:d['t']=[c for a in t for c in yt(a-P0[o][0])]
  if d:mv[o]=d
 props[k]=dict(min=float(xs[0]),max=float(xs[-1]),n=n,nodes=mv);print(k,len(mv))
ax=lambda v:[round(float(x),5)+0. for x in(v[0],v[2],-v[1])];spin={n:dict(axis=ax(d['axis']),rpm=d['rpm']) for n,d in json.loads(R['spin']).items()};discs=[{**d,'axis':ax(d['axis'])} for d in json.loads(R['discs'])];lamps=[{**l,**{c:ax(l[c]) for c in 'pna'}} for l in json.loads(R['lamps'])]
pose()
if 'Tire' in bpy.data.materials:t=bpy.data.materials['Tire'].node_tree;[t.nodes.remove(n) for n in list(t.nodes) if n.type not in('BSDF_PRINCIPLED','OUTPUT_MATERIAL')]      # the page paints all tires with one set of images
json.dump(dict(nodes={n:dict(t=yt(t),q=yq(q),p=O[n].parent.name if O[n].parent else None) for n,(t,q) in P0.items()},props=props,spin=spin,discs=discs,lamps=lamps),open(js,'w'),separators=(',',':'))
for o in tree:
 t,q=P0[o.name]
 if o.animation_data:o.animation_data_clear()
 o.rotation_mode='QUATERNION';o.matrix_parent_inverse.identity();o.location=t;o.rotation_quaternion=q;o.scale=(1,1,1)
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_animations=False,export_image_format='NONE',export_extras=False)
