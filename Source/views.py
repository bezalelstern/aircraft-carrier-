import bpy,sys,os,math
from mathutils import Vector
sc=bpy.context.scene
cam=bpy.data.cameras.new('Check');ob=bpy.data.objects.new('Check',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.clip_end=2000
sc.display.render_aa='5';sc.display.shading.studio_light='studio.sl';sc.display.shading.single_color=(.54,.6,.65)
for n,d,w,a,p in [('overall',(.77,-1,.48),335,2.35,(167,0,13)),('side',(0,1,0),354,4,(168,0,21)),('top',(0,0,1),357,3.7,(168,0,16)),('bulb',(.35,-1,.1),72,1.9,(311,0,2)),('bow',(1,-.14,-.11),67,1.9,(333,0,12)),('stern',(-1,.19,.09),76,1.9,(6,0,10)),('quarter',(-.51,1,.04),77,1.9,(26,21,10)),('edge',(.37,-1,-.25),113,1.9,(145,-27,14))]:
 ob.location=Vector(p)+Vector(d).normalized()*600;ob.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler() if n!='top' else (0,0,0)
 cam.ortho_scale=w
 sc.render.resolution_x=1000;sc.render.resolution_y=int(1000/a);sc.render.resolution_percentage=100
 sc.render.filepath=os.path.abspath('review/'+sys.argv[-1]+'-'+n+'.png');bpy.ops.render.render(write_still=True)
