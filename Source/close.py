import bpy,sys,os
from mathutils import Vector
sc=bpy.context.scene
cam=bpy.data.cameras.new('Check');ob=bpy.data.objects.new('Check',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.clip_end=2000
sc.display.render_aa='11';sc.display.shading.studio_light='studio.sl';sc.display.shading.single_color=(.52,.59,.64)
sc.display.shading.cavity_valley_factor=1.95;sc.display.shading.curvature_ridge_factor=.82
for n,d,w,p in [('6',(-1,.32,.15),49,(5,1,10.5)),('7',(.32,-1,-.16),74,(123,-26,13)),('8',(.65,-1,.02),72,(302,-6,10))]:
 ob.location=Vector(p)+Vector(d).normalized()*600;ob.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler();cam.ortho_scale=w
 sc.render.resolution_x=1760;sc.render.resolution_y=696;sc.render.resolution_percentage=100
 sc.render.filepath=os.path.abspath('checks/'+str(sc['Pass'])+'-pass'+n+'.png');bpy.ops.render.render(write_still=True)
