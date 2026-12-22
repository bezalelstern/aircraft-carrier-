import bpy,math,sys
from mathutils import Vector
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=18;sc.cycles.use_adaptive_sampling=False;sc.cycles.use_denoising=False;sc.cycles.max_bounces=3
sc.world.color=(.12,.17,.22)
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
for d,e,a,c in [((.36,-.31,1),3.35,6,(1,.947,.864)),((-.9,.6,.33),2.5,10,(.7,.86,1)),((-.6,-1,.44),.8,9,(.85,.9,1))]:
 l=bpy.data.lights.new('key',type='SUN');l.energy=e;l.angle=math.radians(a);l.color=c
 b=bpy.data.objects.new('Light',l);sc.collection.objects.link(b);b.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.cameras.new('Temp');ob=bpy.data.objects.new('Temp',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.clip_end=2000
import json
from mathutils import Matrix
bpy.data.collections['02   Underwater  |  approximate'].hide_render=True
for n in sys.argv[sys.argv.index('--')+1:]:
 h=800 if n in ['16','18'] else 667
 if n=='21':
  cam.type='ORTHO';cam.ortho_scale=389;ob.location=(152,6,550);ob.rotation_euler=(0,0,0);cam.shift_x=cam.shift_y=0
 else:
  m,o,f,u,v=json.load(open('params'))[n];cam.type='PERSP';cam.lens=f*.036;cam.shift_x=(500-u)/1000;cam.shift_y=(v-h/2)/1000;ob.location=o;ob.rotation_euler=Matrix(m).to_euler()
 sc.render.resolution_x=1600;sc.render.resolution_y=round(h*1.6);sc.render.filepath='checks/'+str(sc.get('Pass'))+'-'+n+'.png';bpy.ops.render.render(write_still=True)
