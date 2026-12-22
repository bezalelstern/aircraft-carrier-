import bpy,sys,os,math
from mathutils import Vector
sc=bpy.context.scene
cam=bpy.data.cameras.new('Check');ob=bpy.data.objects.new('Check',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.clip_end=1200;cam.clip_start=.24
sc.display.render_aa='11'
sc.render.image_settings.file_format='PNG'
for n,d,w,a,p in [('plan',(0,0,1),358,3.68,(164.7,2.38,20)),('main',(.72,-1,.72),326,2.01,(165,0,13)),('forward',(1,-.48,.96),94,1.84,(291,-.3,19.4)),('lift',(.51,-1,.65),57,1.83,(106,-29,14)),('waist',(-.33,1,1.22),86,1.83,(126,17,20)),('aft',(-.52,-1,1.15),106,1.83,(47,-2,21)),('fittings',(.52,-1,.94),25,1.83,(203,-18,20))]:
 if n not in sys.argv and 'all' not in sys.argv:continue
 ob.location=Vector(p)+Vector(d).normalized()*600;ob.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler() if n!='plan' else (0,0,0)
 cam.ortho_scale=w
 sc.render.resolution_x=2400 if n in ['plan','main'] else 1550;sc.render.resolution_y=int(sc.render.resolution_x/a);sc.render.resolution_percentage=100
 sc.render.filepath='/tmp/deck-'+n+'.png';bpy.ops.render.render(write_still=True)
