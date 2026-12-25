"""Aircraft blend -> raw GLB and rig.json (pose tables for every moving node, glTF axes).
Run: python export_f18.py ../../Models/F18F-G06.blend BUILD_DIR, then node pack.mjs BUILD_DIR/f18raw.glb ../../Web/F18F-G08-web.glb.
G07 and later: add GEAR_DIR, the folder with gear1.blend from engine/build.py, as the third argument"""
import bpy,json,os,sys,numpy as np
from mathutils import Quaternion,Vector
SRC,D=(os.path.abspath(p) for p in sys.argv[1:3]); D+='/'; os.makedirs(D,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=SRC,use_scripts=False)
O=bpy.data.objects; R=O['F18F']; G=O['F18_Gear']
for r in(R,G):
    if r.animation_data: r.animation_data.action=None
own={k:r for r in(R,G) for k in r.keys() if isinstance(r[k],float) and k not in('parked_wheelbase_m','track_m')}
def st(**k):
    for n,r in own.items(): r[n]=float(k.get(n,0))
    for r in(R,G): r.update_tag()
    bpy.context.view_layer.update()
for o in list(O):
    if o.name.endswith('_Ref') or 'Plume' in o.name or o.type in('CAMERA','LIGHT'): O.remove(o)
dg=bpy.context.evaluated_depsgraph_get(); tree=[o for o in O if o==R or o==G or o.parent]
def loc(o):
    m=o.matrix_world if not o.parent else o.parent.matrix_world.inverted()@o.matrix_world; t,q,s=m.decompose(); return np.array(t),np.array(q)
def pose(): return {o.name:loc(o) for o in tree}
st(); P0=pose()
yt=lambda t:[round(float(x),5)+0. for x in (t[0],t[2],-t[1])]; yq=lambda q:[round(float(x),6)+0. for x in (q[1],q[3],-q[2],q[0])]
S=dict(gear=np.linspace(0,1,81),main_compress=np.linspace(0,1,21),nose_compress=np.linspace(0,1,21),launch_bar=np.linspace(0,1,9),steer=np.linspace(-1,1,9),canopy=np.linspace(0,1,21),wing_fold=np.linspace(0,1,9),flaps=np.linspace(0,1,9),hook=np.linspace(0,1,9),pitch=np.linspace(-1,1,9),roll=np.linspace(-1,1,9),rudder=np.linspace(-1,1,9))
rig={'nodes':{},'props':{}}
for k,xs in S.items():
    T={n:[[],[]] for n in P0}
    for x in xs:
        st(**{k:x})
        for n,(t,q) in pose().items(): T[n][0].append(t); T[n][1].append(q)
    mv={}
    for n,(t,q) in T.items():
        t=np.array(t); q=np.array(q); q0=Quaternion(P0[n][1]); dq=[q0.inverted()@Quaternion(a) for a in q]; L=[dq[0]]
        for a in dq[1:]: L.append(-a if L[-1].dot(a)<0 else a)
        d={}
        if max(abs(1-abs(a.w)) for a in L)>1e-7: d['q']=[c for a in L for c in yq(a)]
        if np.abs(t-P0[n][0]).max()>1e-5: d['t']=[c for a in t for c in yt(a-P0[n][0])]
        if d: mv[n]=d
    rig['props'][k]=dict(min=float(xs[0]),max=float(xs[-1]),n=len(xs),nodes=mv); print(k,sorted(mv))
st(); 
for n,(t,q) in P0.items(): rig['nodes'][n]=dict(t=yt(t),q=yq(q),p=O[n].parent.name if O[n].parent else None)
# lamps: centre, outward direction and half length in the axes of their own node; nozzle: shape keys
if 'lamps' in R:
    rig['lamps']=[]; yv=lambda v:[round(float(x),4)+0. for x in (v[0],v[2],-v[1])]
    for l in json.loads(R['lamps']):
        i=O[l['object']].matrix_world.inverted(); r3=i.to_3x3(); rig['lamps'].append(dict(node=l['object'],group=l['group'],color=l['color'],p=yv(i@Vector(l['p'])),n=yv(r3@Vector(l['n'])),a=yv(r3@Vector(l['axis'])),cm2=l['area_cm2'],k=l.get('k',1.)))
    rig['nozzle']=dict(json.loads(R['nozzle_exit']),mesh='F18F_Nozzle',open='nozzle_open',close='nozzle_close'); print('lamps',len(rig['lamps']))
json.dump(rig,open(D+'rig.json','w'),separators=(',',':'))
if len(sys.argv)>3:      # G07: gear drawn for the web, and one shared paint for all plain parts
    sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../engine')); import lods; G['main_compress']=G['nose_compress']=.8; G.update_tag(); bpy.context.view_layer.update(); lods.swap(1,os.path.abspath(sys.argv[3]),O); lods.engine(1,O); print('plain parts on the palette',lods.flatten(O))
    sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../Tires/Source')); import fit_f18; fit_f18.wheels(1); st()      # G08: the shared tires
# freeze: drop drivers, keep rest transforms
for o in tree:
    t,q=P0[o.name]
    if o.animation_data: o.animation_data_clear()
    o.rotation_mode='QUATERNION'; o.matrix_parent_inverse.identity(); o.location=t; o.rotation_quaternion=q
for o in O:
    if o.type=='MESH':
        n=sum(len(p.vertices)-2 for p in o.data.polygons); r=.33 if 'Wheel' in o.name else .55 if o.name.startswith('F18_') or 'Bay' in o.name else 1
        if r<1 and n>900 and not (len(sys.argv)>3 and o.name.startswith('F18_')): m=o.modifiers.new('d','DECIMATE'); m.ratio=r
# shape keys and modifiers cannot be exported together, so modifiers are applied here
dg=bpy.context.evaluated_depsgraph_get()
for o in list(O):
    if o.type=='MESH' and o.modifiers and not o.data.shape_keys: me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg); o.modifiers.clear(); o.data=me
for o in O:
    if o.type=='MESH' and o.data.shape_keys: o.data.shape_keys.animation_data_clear(); [setattr(k,'value',0) for k in o.data.shape_keys.key_blocks[1:]]
for m in bpy.data.materials:
    if m.name.startswith('F18_Lamp'):
        c=[*m['color']]; m.node_tree.nodes.clear(); b=m.node_tree.nodes.new('ShaderNodeBsdfPrincipled'); q=m.node_tree.nodes.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(b.outputs[0],q.inputs[0]); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=.5
if 'Tire' in bpy.data.materials: t=bpy.data.materials['Tire'].node_tree; [t.nodes.remove(n) for n in list(t.nodes) if n.type not in('BSDF_PRINCIPLED','OUTPUT_MATERIAL')]      # the page paints all tires with one set of images
# compact airframe textures
import cv2
for n in('basecolor','normal','roughness','metallic'):
    i=bpy.data.images[n+'.png']; a=np.empty(4096*4096*4,'f'); i.pixels.foreach_get(a); a=a.reshape(4096,4096,4)[::-1,:,:3]; a=(np.clip(a,0,1)*255+.5).astype('u1'); globals()[n]=cv2.resize(a,(2048,2048),interpolation=cv2.INTER_AREA)
cv2.imwrite(D+'base.jpg',basecolor[:,:,::-1],[1,93]); cv2.imwrite(D+'nrm.jpg',normal[:,:,::-1],[1,93]); orm=np.dstack([metallic[:,:,0],roughness[:,:,0],np.full((2048,2048),255,'u1')]); cv2.imwrite(D+'orm.jpg',cv2.resize(orm,(1024,1024),interpolation=cv2.INTER_AREA),[1,92])
m=bpy.data.materials['airframe']; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; out=N('ShaderNodeOutputMaterial'); b=N('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0],out.inputs[0])
def tex(f,c):
    t=N('ShaderNodeTexImage'); t.image=bpy.data.images.load(D+f); t.image.colorspace_settings.name=c; return t
nt.links.new(tex('base.jpg','sRGB').outputs[0],b.inputs['Base Color']); s=N('ShaderNodeSeparateColor'); nt.links.new(tex('orm.jpg','Non-Color').outputs[0],s.inputs[0]); nt.links.new(s.outputs[1],b.inputs['Roughness']); nt.links.new(s.outputs[2],b.inputs['Metallic'])
nm=N('ShaderNodeNormalMap'); nt.links.new(tex('nrm.jpg','Non-Color').outputs[0],nm.inputs[1]); nt.links.new(nm.outputs[0],b.inputs['Normal'])
for n in('Glass','HUD'):
    g=bpy.data.materials[n]; g.node_tree.nodes.clear(); b=g.node_tree.nodes.new('ShaderNodeBsdfPrincipled'); o_=g.node_tree.nodes.new('ShaderNodeOutputMaterial'); g.node_tree.links.new(b.outputs[0],o_.inputs[0]); b.inputs['Base Color'].default_value=(.30,.24,.18,1) if n=='Glass' else (.02,.5,.08,1)
bpy.ops.export_scene.gltf(filepath=D+'f18raw.glb',export_format='GLB',export_yup=True,export_apply=False,export_morph=True,export_morph_normal=False,export_animations=False,export_image_format='AUTO',export_cameras=False,export_lights=False,export_extras=False)
