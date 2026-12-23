"""Ray cast side views of the ship: surface position, normal and photo visibility on a regular grid."""
from pathlib import Path
exec(open('/home/claude/work/D/Scripts/lib.py').read())
from mathutils.bvhtree import BVHTree
VV=[];FF=[];CC=[];off_=0
for o in visible():
 c=col(o).name[:2]
 if c in('16','17'):continue
 m=o.data;m.calc_loop_triangles();w=verts(o);t=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',t);VV.append(w);FF.append(t.reshape(-1,3)+off_);CC.append(np.full(len(t)//3,int(c)));off_+=len(w)
VV=np.concatenate(VV);FF=np.concatenate(FF);CC=np.concatenate(CC);T=BVHTree.FromPolygons(VV.tolist(),FF.tolist(),all_triangles=True);print('tris',len(FF),flush=True)
cams=json.load(open('/home/claude/work/D/Scripts/cameras.json'))
def cast(p,d):return T.ray_cast(p,d)
V={'stbd':('x',-80,(0,1,0),(-1,338),(0,20),.2,['H_starboard','I_17','I_412']),'port':('x',80,(0,-1,0),(-1,338),(0,20),.2,['H_port','S_stern413']),'stern':('y',-60,(1,0,0),(-42,46),(0,24),.08,['S_stern18','S_stern413']),
'isl_s':('x',-80,(0,1,0),(58,96),(20,66),.06,['I_1','I_412']),'isl_p':('x',60,(0,-1,0),(58,96),(20,66),.06,['I_18','I_413','I_z37']),'isl_f':('y',160,(-1,0,0),(-45,-12),(20,66),.06,['I_17','I_412','I_38']),'isl_a':('y',30,(1,0,0),(-45,-12),(20,66),.06,['I_18','I_413'])}
for k,(ax,off,d,(a0,a1),(z0,z1),r,cs) in V.items():
 A=np.arange(a0,a1,r);Z=np.arange(z1,z0,-r);P=np.full((len(Z),len(A),3),np.nan,'f');N=P.copy();K=np.zeros((len(Z),len(A)),'i2');vs={c:np.zeros((len(Z),len(A)),bool) for c in cs}
 d=Vector(d)
 for i,z in enumerate(Z):
  for j,a in enumerate(A):
   l,n,ix,_=cast(Vector((a,off,z)) if ax=='x' else Vector((off,a,z)),d)
   if l is None:continue
   if n.dot(d)>0:n=-n
   P[i,j]=l;N[i,j]=n;K[i,j]=CC[ix]
   for c in cs:
    t=Vector(cams[c]['C'])-l;L=t.length;t/=L
    if n.dot(t)>.08 and cast(l+n*.03+t*.03,t)[0] is None:vs[c][i,j]=True
 np.savez_compressed(f'/home/claude/work/wear/g_{k}.npz',P=P,N=N,K=K,A=A,Z=Z,**{'v_'+c:x for c,x in vs.items()});print(k,P.shape,{c:round(float(x.mean()),2) for c,x in vs.items()},flush=True)
