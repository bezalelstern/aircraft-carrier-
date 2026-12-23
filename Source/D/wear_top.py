"""Top view of the deck: height and material on a 0.17 m grid."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
from mathutils.bvhtree import BVHTree
VV=[];FF=[];MM=[];n=0;names=[]
for o in visible():
 if col(o).name[:2] in('16','17'):continue
 m=o.data;m.calc_loop_triangles();w=verts(o);t=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',t);k=m.materials[0].name
 if k not in names:names.append(k)
 VV.append(w);FF.append(t.reshape(-1,3)+n);MM.append(np.full(len(t)//3,names.index(k)));n+=len(w)
T=BVHTree.FromPolygons(np.concatenate(VV).tolist(),np.concatenate(FF).tolist(),all_triangles=True);MM=np.concatenate(MM);r=.17;X=np.arange(0,340,r)+r/2;Y=42-np.arange(0,85,r)-r/2
Z=np.full((len(Y),len(X)),-1,'f');M=np.full(Z.shape,-1,'i1');d=Vector((0,0,-1))
for i,y in enumerate(Y):
 for j,x in enumerate(X):
  l,_,q,_=T.ray_cast(Vector((x,y,90)),d)
  if l is not None:Z[i,j]=l.z;M[i,j]=MM[q]
np.savez_compressed('/home/claude/work/wear/top.npz',Z=Z,M=M,names=names);print(names,Z.shape)
