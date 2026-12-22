import bpy,sys,os,math
from mathutils import Vector
sc=bpy.context.scene
cam=bpy.data.cameras.new('Check');ob=bpy.data.objects.new('Check',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.clip_end=1200;cam.clip_start=.1
sc.display.render_aa='5'
sc.render.image_settings.file_format='PNG'
sc.display.shading.studio_light="paint.sl";sc.display.shading.show_shadows=False;sc.display.shading.show_specular_highlight=True
for n,d,w,a,p in [('plan',(0,0,1),358,3.68,(164.7,2.38,20)),('main',(.65,-1,.95),331,1.97,(165,0,14)),('forward',(.96,-.57,.85),109,1.84,(286,-.3,17.4)),('lift',(.51,-1,.82),57,1.83,(106,-29,17)),('waist',(-.33,1,1.22),86,1.83,(126,17,20)),('aft',(-1,-.38,.62),95,1.83,(49,-3,21)),('fittings',(.52,-1,.94),25,1.83,(203,-18,20))]:
 if n not in sys.argv and 'all' not in sys.argv:continue
 ob.location=Vector(p)+Vector(d).normalized()*600;ob.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler() if n!='plan' else (0,0,0)
 cam.ortho_scale=w
 sc.render.resolution_x=1100 if n in ['plan','main'] else 1550;sc.render.resolution_y=int(sc.render.resolution_x/a);sc.render.resolution_percentage=100
 sc.render.filepath='/tmp/test-'+n+'.png';bpy.ops.render.render(write_still=True)
