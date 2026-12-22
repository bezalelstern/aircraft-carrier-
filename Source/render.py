import bpy,sys
from mathutils import Vector
sc=bpy.context.scene
cam=bpy.data.cameras.new('Temp');ob=bpy.data.objects.new('Temp',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.clip_end=2000
N=int(sys.argv[-1])
for n,d,w,a,p in [('hero',(.77,-1,.48),330,2.36,(167,0,13)),('port',(-.53,1,.31),350,2.8,(167,0,14)),('side',(0,-1,0),358,4,(168,0,21)),('top',(0,0,1),357,3.7,(168,0,16)),('bow',(1,0,0),98,1.23,(240,0,24)),('stern',(-1,0,0),98,1.23,(70,0,24)),('tower',(.78,-1,.39),83,1.25,(78,-25,36)),('stem',(1,-.43,.13),98,1.6,(318,0,10))]:
 if len(sys.argv)>sys.argv.index('--')+2 and n not in sys.argv[sys.argv.index('--')+1:-1]:continue
 ob.location=Vector(p)+Vector(d).normalized()*600;ob.rotation_euler=(-Vector(d)).to_track_quat('-Z','Y').to_euler()
 cam.ortho_scale=w
 sc.render.resolution_x=N;sc.render.resolution_y=int(N/a);sc.render.resolution_percentage=100
 sc.render.filepath='/tmp/'+n+'.png';bpy.ops.render.render(write_still=True)
