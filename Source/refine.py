import bpy,bmesh,sys,os,numpy as np,math
from mathutils import Vector
i=int(sys.argv[-1])
sc=bpy.context.scene
def get(s):return next(o for o in sc.objects if o.name.startswith(s))
def part(ob,n,c):
 ob.name=n;ob.data.name=n
 for co in list(ob.users_collection):co.objects.unlink(ob)
 next(a for a in sc.collection.children if a.name.startswith(c)).objects.link(ob)
 return ob
def beam(n,a,b,r,c='06',k=12):
 v=Vector(b)-Vector(a);bpy.ops.mesh.primitive_cylinder_add(vertices=k,radius=r,depth=v.length,location=(Vector(a)+Vector(b))/2,rotation=v.to_track_quat('Z','Y').to_euler())
 return part(bpy.context.object,n,c)
def box(n,p,d,c='06',rad=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=part(bpy.context.object,n,c);o.dimensions=d;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if rad:
  m=o.modifiers.new('Form','BEVEL');m.width=rad;m.segments=3;bpy.ops.object.modifier_apply(modifier=m.name)
 return o
def cut(o,b):
 bpy.context.view_layer.objects.active=o
 m=o.modifiers.new('Opening','BOOLEAN');m.operation='DIFFERENCE';m.object=b;m.solver='EXACT';bpy.ops.object.modifier_apply(modifier=m.name)
 bpy.data.objects.remove(b,do_unlink=True)
if i==1:
 o=get('Hull • keel');v=o.data.vertices;P=np.array([q.co[:] for q in v]);k=(P[:,2]==0).sum()
 p=P.reshape(-1,k,3);q=p[:,:k//2,:].copy()
 for j in range(10):
  a,b,c=q[:-2],q[1:-1],q[2:];z=(b[:,:,2]-a[:,:,2])/(c[:,:,2]-a[:,:,2]);b[:,:,:2]=.55*b[:,:,:2]+.45*((1-z[:,:,None])*a[:,:,:2]+z[:,:,None]*c[:,:,:2])
  a,b,c=q[1:-1,:-2],q[1:-1,1:-1],q[1:-1,2:]
  t=(b[:,:,0]-a[:,:,0])/(c[:,:,0]-a[:,:,0]);b[:,:,1]=.55*b[:,:,1]+.45*((1-t)*a[:,:,1]+t*c[:,:,1])
 p[1:-1,:k//2]=q[1:-1];p[1:-1,k//2:]=q[1:-1,::-1]*[1,-1,1]
 for u,r in zip(v,P):u.co=r
 o.data.update()
exec(open('r%d.py'%i).read()) if i>1 else None
bpy.ops.object.select_all(action='DESELECT')
sc['Pass']=i
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('r%d.blend'%i),compress=True)
