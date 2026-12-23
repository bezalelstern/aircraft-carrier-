"""Render through the solved cameras. args after --: tag, then name;cam;x0,y0,x1,y1;scale[;only=..][;hide=..][;mask=1]
or name;from=x,y,z;to=x,y,z;(ortho=|fov=)..;res=WxH"""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
import time
tag=sys.argv[2];cams=json.load(open(HERE/'cameras.json'));outd=(HERE/'../Views').resolve()
import os
if os.environ.get('EXTRA'):cams.update(json.load(open(os.environ['EXTRA'])))
s=sc;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.use_denoising=False;s.cycles.max_bounces=3;s.render.use_persistent_data=True;s.view_settings.view_transform='Standard'
m=bpy.data.materials.new('oc');m.use_nodes=True;n=m.node_tree;b=next(x for x in n.nodes if x.type=='BSDF_PRINCIPLED');i=n.nodes.new('ShaderNodeObjectInfo');n.links.new(i.outputs['Color'],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.7
for o in s.objects:
 if o.type=='MESH':o.data.materials.clear();o.data.materials.append(m)
 elif o.type=='LIGHT':o.hide_render=True
w=bpy.data.worlds.new('w');w.use_nodes=True;s.world=w;bg=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND');bg.inputs[0].default_value=(.55,.68,.85,1);bg.inputs[1].default_value=.75
L=bpy.data.lights.new('sun','SUN');L.energy=2.6;L.angle=.02;sun=bpy.data.objects.new('sun',L);s.collection.objects.link(sun)
orig={c.name:c.hide_render for c in s.collection.children}
for sp in sys.argv[3:]:
 p=sp.split(';');k=dict(q.split('=',1) for q in p if '=' in q);t=time.time()
 for c in s.collection.children:c.hide_render=orig[c.name] or ('only' in k and c.name[:2] not in k['only'].split(',')) or ('hide' in k and c.name[:2] in k['hide'].split(','))
 d=bpy.data.cameras.new('k');cam=bpy.data.objects.new('k',d);s.collection.objects.link(cam);d.clip_end=300000;d.clip_start=1
 if 'from' in k:
  V=lambda q:Vector(map(float,k[q].split(',')));cam.location=V('from');cam.rotation_euler=(V('to')-V('from')).to_track_quat('-Z','Y').to_euler();W,H=map(int,k.get('res','1400x900').split('x'));sca=1
  if 'ortho' in k:d.type='ORTHO';d.ortho_scale=float(k['ortho'])
  else:d.angle=math.radians(float(k.get('fov',35)))
 else:
  c=cams[p[1]];x0,y0,x1,y1=map(float,p[2].split(','));sca=float(p[3]);R=np.array(c['R']);M=np.eye(4);M[:3,:3]=R.T@np.diag([1,-1,-1]);M[:3,3]=c['C'];cam.matrix_world=Matrix(M.tolist())
  W=x1-x0;H=y1-y0;d.sensor_fit='HORIZONTAL';d.sensor_width=36;d.lens=c['f']*36/W;d.shift_x=-((c['w']/2-x0)-W/2)/W;d.shift_y=((c['h']/2-y0)-H/2)/W
 bpy.context.view_layer.update();x=cam.matrix_world.to_3x3();f=Vector(map(float,k['sun'].split(','))) if 'sun' in k else x@Vector((.6,.5,1))+Vector((0,0,.5))
 sun.rotation_euler=(-f).to_track_quat('-Z','Y').to_euler();s.camera=cam;s.render.resolution_x=int(W*sca);s.render.resolution_y=int(H*sca);s.render.resolution_percentage=100
 mask='mask' in k;s.render.film_transparent=mask;s.cycles.samples=4 if mask else int(k.get('samples',10));s.render.image_settings.color_mode='RGBA' if mask else 'RGB'
 s.render.filepath=str(outd/(tag+'_'+p[0]+'.png'));bpy.ops.render.render(write_still=True);print('DONE',p[0],round(time.time()-t,1),flush=True)
