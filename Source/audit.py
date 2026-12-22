import bpy,bmesh,mathutils as mu
from mathutils.bvhtree import BVHTree
import numpy as np
obs=list(bpy.context.scene.objects)
assert len(bpy.data.materials)==0
V=[];A=[];B=[];T=[]
for ob in obs:
 bm=bmesh.new();bm.from_mesh(ob.data);bm.transform(ob.matrix_world)
 assert all(e.is_manifold and e.is_contiguous for e in bm.edges)
 assert bm.calc_volume(signed=True)>0
 if min((f.calc_area() for f in bm.faces))<1e-7:print('sliver',ob.name)
 v=np.array([q.co[:] for q in bm.verts])
 bmesh.ops.triangulate(bm,faces=list(bm.faces))
 tree=BVHTree.FromBMesh(bm,epsilon=.0005);bm.faces.ensure_lookup_table()
 if len(v)>100:
  pairs=tree.overlap(tree)
  bad=[(i,j) for i,j in pairs if not set(bm.faces[i].verts)&set(bm.faces[j].verts)]
  if bad:print('POTENTIAL self',ob.name,len(bad),[bm.faces[i].calc_center_median()[:] for i,j in bad[:2]])
 T.append(tree);V.append(v);A.append(v.min(axis=0));B.append(v.max(axis=0));bm.free()
 if ob.name.startswith('Hull'):
  w=v[np.abs(v[:,2])<.0001];print(ob.name,np.ptp(w,0),v.min(axis=0),v.max(axis=0))
A=np.array(A);B=np.array(B)
for i,o in enumerate(obs):
 test=np.where((np.minimum(B,B[i])-np.maximum(A,A[i])>=-.002).all(axis=1))[0]
 contact=[j for j in test if i!=j and T[i].overlap(T[j])]
 if not contact:print('check connection',o.name,A[i],B[i])
print('Total',len(obs),len(bpy.data.materials),np.ptp(np.vstack(V),0))
