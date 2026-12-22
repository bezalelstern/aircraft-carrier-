import bpy,math,sys
from mathutils import Vector
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=128;sc.cycles.use_adaptive_sampling=False;sc.cycles.use_denoising=False;sc.cycles.max_bounces=3
sc.world.color=(.058,.083,.119)
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
for d,e,a,c in [((.36,-.31,1),3.35,6,(1,.947,.864)),((-.9,.6,.33),2.5,10,(.7,.86,1)),((-.6,-1,.44),.8,9,(.85,.9,1))]:
 l=bpy.data.lights.new('key',type='SUN');l.energy=e;l.angle=math.radians(a);l.color=c
 b=bpy.data.objects.new('Light',l);sc.collection.objects.link(b);b.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.cameras.new('Temp');ob=bpy.data.objects.new('Temp',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.clip_end=2000
ob.location=Vector((168,0,13))+Vector((.88,-1,.39)).normalized()*600;ob.rotation_euler=(-Vector((.88,-1,.39))).to_track_quat('-Z','Y').to_euler();cam.ortho_scale=316
sc.render.resolution_x=int(sys.argv[-1]);sc.render.resolution_y=int(sc.render.resolution_x*.44);sc.render.resolution_percentage=100
sc.render.filepath='/tmp/cv.png';bpy.ops.render.render(write_still=True)
