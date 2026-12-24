"""Takes the parked W01 model Models/E2D.blend apart and unfolds its outer wings again. usage: spread_e2d.py E2D.blend WORK_DIR
W01 placed the folded panels by eye, 0.53 m away from any real hinge. This recovers the spread wing exactly, because W01 only moved it.
Writes e2spread.npz (spread aircraft, not yet nose up) and the packed textures."""
import sys;from pathlib import Path;H=Path(__file__).resolve().parent;sys.path.insert(0,str(H))
from wing_lib import *
SETTLE=1.6;HX,HZ,TILT,TOE=-.45,3.5,9.6,-.75      # settings of W01
FD=lambda x:3.74+.17*x
def soup(o):me=o.data;me.calc_loop_triangles();v=np.array([q.co[:] for q in me.vertices]);t=np.array([q.vertices[:] for q in me.loop_triangles]);l=np.array([q.loops[:] for q in me.loop_triangles]);uv=np.array([q.uv[:] for q in me.uv_layers[0].data])[l];return Mesh(v@rot((0,1,0),-SETTLE),t,uv,np.array([me.materials[q.material_index].name for q in me.loop_triangles]))
def turn_w01():R=np.array([[0,-1.,0],[0,0,1.],[-1.,0,0]]);return rot((0,0,1),-TOE)@rot((0,1,0),TILT)@R
def recover(path):
 """returns body without rib caps, port and starboard panel, body numbers and wing numbers, all spread"""
 bpy.ops.wm.open_mainfile(filepath=str(path));a=soup(bpy.data.objects['E-2D']);c=a.v[a.t].mean(1);n=len(c);j=n-1
 while c[j,1]<-3.2:j-=1
 i1=j+1
 while c[j,1]>3.2:j-=1
 i0=j+1;B,P,Q=[a.take(np.r_[p:q]) for p,q in((0,i0),(i0,i1),(i1,n))];R=turn_w01();mir=np.array([1,-1,1.])
 f=np.abs(B.v[B.t][:,:,1]-FD(B.v[B.t][:,:,0])).max(1)<2e-3;s=B.v[np.unique(B.t[f])];u=P.v[np.unique(P.t[-94:])]@R;T=np.array([s[:,0].max()-u[:,0].max(),0,s[:,2].max()-u[:,2].max()]);T[1]=(FD(u[:,0]+T[0])-u[:,1]).mean();w=u+T;assert abs(np.sort(w[:,2])-np.sort(s[:,2])).max()<1e-4
 P.v=P.v@R+T;Q.v=((Q.v*mir)@R+T)*mir;caps=np.abs(abs(B.v[B.t][:,:,1])-FD(B.v[B.t][:,:,0])).max(1)<2e-3;M={}
 for o in bpy.data.objects:
  if o.name.startswith('E-2D number'):q=soup(o);wg=abs(q.v[q.t][:,:,1]).min(1)>2.;b,w_=q.take(~wg),q.take(wg);w_.v=((w_.v*mir)@R+T)*mir;M[o.name[-3:]]=(b,w_)
 return B.take(~caps),P.take(np.r_[0:len(P.t)-94]),Q.take(np.r_[0:len(Q.t)-94]),M,s
if __name__=='__main__':
 W=Path(sys.argv[2]);W.mkdir(parents=True,exist_ok=True);B,P,Q,M,s=recover(Path(sys.argv[1]).resolve());a=join([B,P,Q]);(W/'e2tex').mkdir(exist_ok=True)
 for i in bpy.data.images:
  if i.packed_file:(W/'e2tex'/(i.name.split('.')[0]+'.jpg')).write_bytes(i.packed_file.data)
 np.savez(W/'e2spread.npz',v=a.v,t=a.t,uv=a.uv,m=a.m,nb=len(B.t),npt=len(P.t),rib=s,**{f'{p}{k}_{f}':getattr(q,f) for k,z in M.items() for p,q in zip('bw',z) for f in 'v t uv m'.split()});print('span',np.ptp(a.v[:,1]).round(3),'triangles',len(a.t))
