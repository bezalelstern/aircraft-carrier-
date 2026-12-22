import os
import bpy,math,sys
from mathutils import Vector
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=34;sc.cycles.use_adaptive_sampling=False;sc.cycles.use_denoising=False;sc.cycles.max_bounces=3
sc.world.color=(.075,.105,.145)
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
for d,e,a,c in [((.5,-.42,1),3.35,6,(1,.947,.864)),((-.75,.44,.94),2.5,10,(.7,.86,1)),((-.6,-1,.44),.8,9,(.85,.9,1))]:
 l=bpy.data.lights.new('key',type='SUN');l.energy=e;l.angle=math.radians(a);l.color=c
 b=bpy.data.objects.new('Light',l);sc.collection.objects.link(b);b.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.cameras.new('Temp');ob=bpy.data.objects.new('Temp',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.clip_end=2000
bpy.data.collections['02   Underwater  |  approximate'].hide_render=True
for n,d,w,p in [('6',(-1,.3,.24),60,(5,1,10.4)),('7',(.48,-1,.094),77,(123,-26,13)),('8',(.46,-1,.095),85,(302,-6,11))]:
 ob.location=Vector(p)+Vector(d).normalized()*600;ob.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler();cam.ortho_scale=w
 sc.render.resolution_x=1440;sc.render.resolution_y=570;sc.render.resolution_percentage=100
 sc.render.filepath=os.path.abspath('checks/c'+str(sc['Pass'])+'-pass'+n+'.png');bpy.ops.render.render(write_still=True)
