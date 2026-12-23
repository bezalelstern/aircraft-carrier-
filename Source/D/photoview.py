"""Render a model with its materials through a solved photo camera. argv: tag then name;cam;x0,y0,x1,y1;scale;sun x,y,z"""
import bpy,sys,json,math,numpy as np
from mathutils import Vector,Matrix
cams=json.load(open('/home/claude/work/D/Scripts/cameras.json'));s=bpy.context.scene;tag=sys.argv[2]
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=16;s.cycles.use_denoising=True;s.cycles.max_bounces=4;s.render.use_persistent_data=True;s.view_settings.view_transform='Standard'
for o in s.objects:
 if o.type=='LIGHT':o.hide_render=True
w=bpy.data.worlds.new('w');w.use_nodes=True;s.world=w;g=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND');g.inputs[0].default_value=(.30,.50,.85,1);g.inputs[1].default_value=.75
L=bpy.data.lights.new('sun','SUN');L.energy=5.2;L.angle=.01;L.color=(1,.96,.9);u=bpy.data.objects.new('sun',L);s.collection.objects.link(u)
me=bpy.data.meshes.new('sea');me.from_pydata([(-3000,-3000,0),(3000,-3000,0),(3000,3000,0),(-3000,3000,0)],[],[(0,1,2,3)]);sea=bpy.data.objects.new('sea',me);m=bpy.data.materials.new('sea');m.use_nodes=True;b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(.006,.03,.075,1);b.inputs['Roughness'].default_value=.35;me.materials.append(m);s.collection.objects.link(sea)
for sp in sys.argv[3:]:
 n,cn,bx,sc_,sn=sp.split(';');c=cams[cn];x0,y0,x1,y1=map(float,bx.split(','));sc_=float(sc_);R=np.array(c['R']);M=np.eye(4);M[:3,:3]=R.T@np.diag([1,-1,-1]);M[:3,3]=c['C'];d=bpy.data.cameras.new('k');o=bpy.data.objects.new('k',d);s.collection.objects.link(o);d.clip_end=300000;d.clip_start=1;o.matrix_world=Matrix(M.tolist());W=x1-x0;H=y1-y0;d.sensor_fit='HORIZONTAL';d.sensor_width=36;d.lens=c['f']*36/W;d.shift_x=-((c['w']/2-x0)-W/2)/W;d.shift_y=((c['h']/2-y0)-H/2)/W
 u.rotation_euler=(-Vector(tuple(map(float,sn.split(','))))).to_track_quat('-Z','Y').to_euler();s.camera=o;s.render.resolution_x=int(W*sc_);s.render.resolution_y=int(H*sc_);s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.filepath=f'/home/claude/work/wear/pv_{tag}_{n}.png';bpy.ops.render.render(write_still=True);print('SHOT',n,flush=True)
