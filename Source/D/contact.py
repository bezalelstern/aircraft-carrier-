"""Every visible mesh: closed edges, volume, and one connected ship (3 mm)."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
from mathutils.bvhtree import BVHTree
from collections import Counter
vis=visible();bad=[];A=[];Bx=[];T=[];O=[]
for o in vis:
 bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world)
 op=sum(not e.is_manifold for e in bm.edges)
 if op or bm.calc_volume(signed=True)<=0:bad.append((o.name,op))
 v=np.array([q.co[:] for q in bm.verts]);bmesh.ops.triangulate(bm,faces=list(bm.faces));T.append(BVHTree.FromBMesh(bm,epsilon=.003));O.append(o.name);A.append(v.min(0));Bx.append(v.max(0));bm.free()
A=np.array(A);Bx=np.array(Bx);P=list(range(len(O)))
def rt(i):
 while P[i]!=i:P[i]=P[P[i]];i=P[i]
 return i
for i in range(len(O)):
 for j in np.where((np.minimum(Bx[:i],Bx[i])-np.maximum(A[:i],A[i])>=-.004).all(axis=1))[0]:
  if rt(i)!=rt(j) and T[i].overlap(T[j]):P[rt(i)]=rt(j)
c=Counter(map(rt,range(len(O))));m=max(c,key=c.get)
print('Meshes',len(O),'open or inverted',len(bad),Counter(re.sub(r'\.\d+$','',b[0])+' / '+col(bpy.data.objects[b[0]]).name[:2] for b in bad).most_common(12))
loose=[i for i in range(len(O)) if rt(i)!=m]
print('Main group',c[m],'loose',len(loose),Counter(re.sub(r'\.\d+$','',O[i])+' / '+col(bpy.data.objects[O[i]]).name[:2] for i in loose).most_common(60))
