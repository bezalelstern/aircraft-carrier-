import bpy,json,math,sys
from mathutils import Vector
s=bpy.context.scene;L=json.load(open('/home/claude/work/air/layouts.json'))
with bpy.data.libraries.load('/home/claude/work/air/jet.blend') as (a,b):b.objects=['JET']
J=b.objects[0]
for o in s.objects:
 if o.type=='LIGHT':o.hide_render=True
s.render.engine='CYCLES';s.cycles.samples=14;s.cycles.use_denoising=True;s.cycles.max_bounces=3;s.render.use_persistent_data=False;s.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w');w.use_nodes=True;s.world=w;g=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND');g.inputs[0].default_value=(.40,.55,.8,1);g.inputs[1].default_value=.75
l=bpy.data.lights.new('sun','SUN');l.energy=4.;l.angle=.01;l.color=(1,.96,.9);u=bpy.data.objects.new('sun',l);s.collection.objects.link(u);u.rotation_euler=(-Vector((-.35,-.55,.9))).to_track_quat('-Z','Y').to_euler()
m=bpy.data.meshes.new('sea');m.from_pydata([(-4000,-4000,0),(4000,-4000,0),(4000,4000,0),(-4000,4000,0)],[],[(0,1,2,3)]);q=bpy.data.objects.new('sea',m);s.collection.objects.link(q);mt=bpy.data.materials.new('sea');mt.use_nodes=True;n=next(x for x in mt.node_tree.nodes if x.type=='BSDF_PRINCIPLED');n.inputs['Base Color'].default_value=(.006,.03,.07,1);n.inputs['Roughness'].default_value=.4;m.materials.append(mt)
col=bpy.data.collections.new('air');s.collection.children.link(col)
cams=[]
def cam(o,f,t,lens,r):
 d=bpy.data.cameras.new('k');c=bpy.data.objects.new('k',d);s.collection.objects.link(c);d.clip_end=9000
 if lens<0:d.type='ORTHO';d.ortho_scale=-lens;c.location=f
 else:d.lens=lens;c.location=f;c.rotation_euler=(Vector(t)-Vector(f)).to_track_quat('-Z','Y').to_euler()
 s.camera=c;s.render.resolution_x,s.render.resolution_y=r;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92;s.render.filepath='/tmp/v/'+o+'.jpg';bpy.ops.render.render(write_still=True);print('SHOT',o,flush=True)
for k in('A','B'):
 for o in list(col.objects):bpy.data.objects.remove(o)
 for i,(x,y,h) in L[k].items():
  o=J.copy();o.name='AC '+i;col.objects.link(o);o.location=(x,y,20);o.rotation_euler=(0,0,math.radians(h))
 cam('top'+k,(168,0,400),None,-350,(2100,570))
 cam('per'+k,(455,-150,95),(170,0,16),50,(1700,860))
