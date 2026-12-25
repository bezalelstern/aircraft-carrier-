import bpy,numpy as np,hashlib,json,sys
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
key,detail,*options=sys.argv[sys.argv.index('--')+1:]
s=bpy.context.scene
data={};hidden=[]
def walk(c):
 if not c.hide_render:
  visible.update(c.objects)
  for child in c.children:walk(child)
visible=set();walk(s.collection)
for o in s.objects:
 if o.type!='MESH':continue
 if o.hide_render or o not in visible:
  hidden.append(o.name);continue
 uid=str(o.get('tl_id','name:'+o.name))
 if uid in data:raise ValueError('Duplicate tl_id '+uid)
 m=o.data;h=hashlib.sha256()
 for seq,field,n,dtype in [(m.vertices,'co',3,'f'),(m.loops,'vertex_index',1,'i'),(m.polygons,'loop_total',1,'i')]:
  a=np.empty(len(seq)*n,dtype=dtype);seq.foreach_get(field,a)
  h.update(a.tobytes())
 data[uid]=dict(name=o.name,mesh=h.hexdigest(),matrix=np.round(np.array(o.matrix_world,dtype=float)[:3],5).ravel().tolist(),faces=len(m.polygons),color=list(o.color),group=o.users_collection[0].name,replaces=o.get('tl_replaces',''))
 if tuple(o.color)==(1,1,1,1):
  c=o.users_collection[0].name[:2]
  o.color=(*{'02':(.18,.21,.25),'03':(.11,.14,.17),'04':(.15,.19,.23)}.get(c,(.44,.51,.57)),1)
assert data
out=root/'Preview_Renders'/key;out.mkdir(exist_ok=True,parents=True)
(out/'scan.json').write_text(json.dumps(dict(objects=data,hidden=hidden,polygons=sum(x['faces'] for x in data.values())),ensure_ascii=False))
s.render.engine='BLENDER_WORKBENCH'
s.display.shading.color_type='OBJECT'
s.display.shading.show_cavity=True
s.display.shading.cavity_type='BOTH'
s.display.render_aa='5'
c=bpy.data.cameras.new('cam');c.type='ORTHO';c.clip_end=1500
o=bpy.data.objects.new('cam',c);s.collection.objects.link(o);s.camera=o
s.render.film_transparent=True;s.render.resolution_percentage=100;s.render.resolution_x=1600;s.render.resolution_y=900;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
rig=json.loads((root/'Cameras/rig.json').read_text())
for view in dict.fromkeys(['wide',detail]):
 target,direction,c.ortho_scale=rig[view]
 v=Vector(direction).normalized()
 o.location=Vector(target)+v*600;o.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler()
 s.render.filepath=str(out/(view+'.png'));bpy.ops.render.render(write_still=True)

 if '--assembly' in options and key=='Base' and view=='wide':
  for i,groups in enumerate([{1,2},{1,2,3,4},{1,2,3,4,5,6,9}]):
   for item in s.objects:
    if item.type=='MESH':item.hide_render=int(item.users_collection[0].name[:2]) not in groups
   s.render.filepath=str(root/'Frames'/('intro%d.png'%i));bpy.ops.render.render(write_still=True)
