"""Textured stills from the Timelapse camera rig (Cycles). argv: tag outdir rig.json views..."""
import bpy,sys,json
from mathutils import Vector
tag,out,rig,*views=sys.argv[2:];s=bpy.context.scene;R=json.load(open(rig))
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=20;s.cycles.use_denoising=True;s.cycles.max_bounces=4;s.render.use_persistent_data=True;s.view_settings.view_transform='AgX';s.view_settings.exposure=0
m=bpy.data.materials.new('no material yet');m.use_nodes=True;n=m.node_tree;b=next(x for x in n.nodes if x.type=='BSDF_PRINCIPLED');i=n.nodes.new('ShaderNodeObjectInfo');n.links.new(i.outputs['Color'],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.7
for o in s.objects:
 if o.type=='MESH' and not o.data.materials:o.data.materials.append(m)
 elif o.type=='LIGHT':o.hide_render=True
w=bpy.data.worlds.new('w');w.use_nodes=True;s.world=w;g=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND');g.inputs[0].default_value=(.42,.58,.80,1);g.inputs[1].default_value=.8
L=bpy.data.lights.new('sun','SUN');L.energy=3.4;L.angle=.01;L.color=(1,.95,.87);u=bpy.data.objects.new('sun',L);u.rotation_euler=(-Vector((.55,-1,.95))).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(u)
c=bpy.data.cameras.new('cam');c.type='ORTHO';c.clip_end=1500;o=bpy.data.objects.new('cam',c);s.collection.objects.link(o);s.camera=o;s.render.resolution_x=1600;s.render.resolution_y=900;s.render.resolution_percentage=100;s.render.film_transparent=False;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93
for v in views:
 t,d,c.ortho_scale=R[v];d=Vector(d).normalized();o.location=Vector(t)+d*600;o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();s.render.filepath=f'{out}/Ford-{tag}-{v}.jpg';bpy.ops.render.render(write_still=True);print('SHOT',tag,v,flush=True)
