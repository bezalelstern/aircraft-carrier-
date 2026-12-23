"""Web file for the deck equipment: light shapes, one baked texture set, one node per tractor with separate wheel pivots.
usage: python export_equipment.py Tractor-Q01.blend Equipment.json OUT.glb   then pack_equipment.mjs"""
import bpy,sys,json,math
from pathlib import Path
from mathutils import Matrix,Vector
sys.path.insert(0,str(Path(__file__).resolve().parent));import tractor as T
src,js,out=sys.argv[1:4];J=json.load(open(js));bpy.ops.wm.open_mainfile(filepath=src);s=bpy.context.scene
ME={o.name[6:]:o.data for o in s.objects if o.name.startswith('Web | ')}
for o in list(s.objects):bpy.data.objects.remove(o)
for n,m in ME.items():m.name='Tractor_'+n
def node(n,me,par,M=Matrix.Identity(4)):o=bpy.data.objects.new(n,me);s.collection.objects.link(o);o.parent=par;o.matrix_local=M;return o
def flat(n):
 m=bpy.data.materials.new(n.replace(' ','_'));m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];c,r,me=T.MATS[n][:3];b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=me;return m
chn,ink=flat('Chain Steel'),flat('Tractor Stencil');top=node('CVN78_Equipment',None,None);W=J['types']['tractor']['wheels'];tot=0
for i,t in J['items'].items():
 M=Matrix.Translation((t['x'],t['y'],20))@Matrix.Rotation(math.radians(t['heading']),4,'Z');r=node('Tractor_'+i,None,top,M);r['type']=t['type'];r['number']=t['number'];r['rig_id']='Tractor_'+i
 st=t['type']=='tractor_start'
 for p in ['Body','Start' if st else 'Rear']+([t['load']] if t['load'] else []):node(f'{i}_{p}',ME[p],r)
 for n,c in W.items():
  q=node(f'{i}_Wheel_{n}',None,r,Matrix.Translation(c)@Matrix.Rotation(math.radians(t['steer']) if n[0]=='F' else 0,4,'Z'));node(f'{i}_Tire_{n}',ME['Wheel'+n[0]],q,Matrix.Rotation(0 if n[1]=='L' else math.pi,4,'Z'))
 k=T.Kit('web')
 for sd in(-1,1):k.text('n',t['number'],(T.S(1.06),sd*T.W,.875),(-sd,0,0),(0,0,1),.052,off=.003,always=True)
 for a,b in t['chains']:
  a,b=Vector(a),Vector(b);L=(b-a).length;sag=lambda u:a.lerp(b,u)+Vector((0,0,-.18*u*(1-u)));k.cyl('c','Chain Steel',sag(.02/L),sag(.42/L),.021,12);T.chain(k,'c',[sag(u) for u in [.40/L+(1-.40/L)*j/8 for j in range(9)]],.009,.055)
 b=k.m[('n','Tractor Stencil')];me=T.to_mesh(b,i+'_Number');me.materials.append(ink);node(i+'_Number',me,r)
 me=T.to_mesh(k.m[('c','Chain Steel')],i+'_Chains',20);me.transform(M.inverted());me.materials.append(chn);node(i+'_Chains',me,r)
bpy.context.view_layer.update();tot=sum(sum(p.loop_total-2 for p in o.data.polygons) for o in s.objects if o.type=='MESH')
bpy.ops.export_scene.gltf(filepath=str(Path(out).resolve()),export_format='GLB',export_yup=True,export_apply=False,export_image_format='WEBP',export_image_quality=86,export_extras=True,export_tangents=False,export_cameras=False,export_lights=False,export_animations=False)
print('equipment triangles',tot,'nodes',len(s.objects),'MB',round(Path(out).stat().st_size/1e6,2))
