"""Ray cast the four island faces on an 8 cm grid: position, normal, material, and which photos see each point."""
import sys;exec(open('/home/claude/work/D/Scripts/lib.py').read())
from mathutils.bvhtree import BVHTree
VV=[];FF=[];MM=[];off_=0;names=[]
for o in visible():
 w=verts(o)
 if w[:,0].max()<40 or w[:,0].min()>115 or w[:,1].min()>5 or w[:,2].max()<19.9:continue
 m=o.data;m.calc_loop_triangles();t=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',t);VV.append(w);FF.append(t.reshape(-1,3)+off_);n=m.materials[0].name
 if n not in names:names.append(n)
 MM.append(np.full(len(t)//3,names.index(n)));off_+=len(w)
VV=np.concatenate(VV);FF=np.concatenate(FF);MM=np.concatenate(MM);T=BVHTree.FromPolygons(VV.tolist(),FF.tolist(),all_triangles=True);print('tris',len(FF),names,flush=True)
cams=json.load(open('/home/claude/work/D/Scripts/cameras.json'));r=.08
V={'s':('x',-80,(0,1,0),(58,96),['I_1','I_412','I_17']),'p':('x',30,(0,-1,0),(58,96),['I_18','I_413']),'f':('y',160,(-1,0,0),(-46,-8),['I_17','I_412','I_38']),'a':('y',0,(1,0,0),(-46,-8),['I_18','I_413'])}
for k,(ax,off,d,(a0,a1),cs) in V.items():
 A=np.arange(a0+r/2,a1,r);Z=np.arange(76-r/2,20,-r);P=np.full((len(Z),len(A),3),np.nan,'f');N=P.copy();K=np.full((len(Z),len(A)),-1,'i2');vs={c:np.zeros(K.shape,bool) for c in cs};d=Vector(d)
 for i,z in enumerate(Z):
  for j,a in enumerate(A):
   l,n,ix,_=T.ray_cast(Vector((a,off,z)) if ax=='x' else Vector((off,a,z)),d)
   if l is None:continue
   if n.dot(d)>0:n=-n
   P[i,j]=l;N[i,j]=n;K[i,j]=MM[ix]
   for c in cs:
    t=Vector(cams[c]['C'])-l;t.normalize()
    if n.dot(t)>.12 and T.ray_cast(l+n*.03+t*.03,t)[0] is None:vs[c][i,j]=True
 np.savez_compressed(f'/home/claude/work/wear/ig_{k}.npz',P=P,N=N,K=K,names=names,**{'v_'+c:x for c,x in vs.items()});print(k,P.shape,{c:round(float(x.mean()),2) for c,x in vs.items()},flush=True)
