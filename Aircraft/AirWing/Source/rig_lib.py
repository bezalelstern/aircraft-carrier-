"""Shared helpers for the rigs of rounds W03 and W04: split parts out of a finished aircraft, drive them from custom properties, two-link braces, lamps."""
import sys;from pathlib import Path;H=Path(__file__).resolve().parent;sys.path[:0]=[str(H),str(H/'../../F18F/Source/gear')]
import bpy,json,math,numpy as np
from wing_lib import *
V=lambda *p:np.array(p,float);unit=lambda v:np.asarray(v,float)/np.linalg.norm(v);MIR=np.array([1,-1,1.])
ss=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
def soup(o):
 """evaluated-free copy of a mesh object in its own axes"""
 me=o.data;me.calc_loop_triangles();n=len(me.loop_triangles);v=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',v);t=np.empty(n*3,'i');me.loop_triangles.foreach_get('vertices',t);l=np.empty(n*3,'i');me.loop_triangles.foreach_get('loops',l);mi=np.empty(n,'i');me.loop_triangles.foreach_get('material_index',mi);uv=np.empty(len(me.loops)*2,'f');me.uv_layers[0].data.foreach_get('uv',uv)
 return Mesh(v.reshape(-1,3).astype('f8'),t.reshape(-1,3),uv.reshape(-1,2)[l].reshape(-1,3,2).astype('f8'),np.array([m.name for m in me.materials])[mi])
class Parts:
 """loose parts of a mesh, found by triangle count and lower corner, or by a test on the boxes"""
 def __init__(k,a):k.a=a;k.l,k.lo,k.hi,k.n=islands(a);k.ce=(k.lo+k.hi)/2;k.free=np.ones(len(k.n),bool)
 def find(k,n,lo,tol=.03):
  d=np.where((k.n==n)&k.free,np.abs(k.lo-np.array(lo)).max(1),9);assert d.min()<max(tol,.09),(n,lo,d.min().round(3));return np.array([d.argmin()])
 def where(k,test):return np.flatnonzero(test&k.free)
 def pull(k,i):i=np.atleast_1d(np.concatenate([np.atleast_1d(q) for q in i]) if isinstance(i,(list,tuple)) else i);assert k.free[i].all();k.free[i]=False;return k.a.take(np.isin(k.l,i))
 def rest(k):return k.a.take(k.free[k.l])
def flip(m):return Mesh(m.v*MIR,m.t[:,::-1],m.uv[:,::-1],m.m)
def link2(F,Q,L1,L2,side):
 """elbow of two links in the x-z plane from F to Q"""
 d=Q-F;D=math.hypot(d[0],d[2]);D=min(D,L1+L2-1e-6);a=(L1*L1-L2*L2+D*D)/(2*D);h=math.sqrt(max(0,L1*L1-a*a));u=V(d[0],0,d[2])/D;return F+u*a+V(-u[2],0,u[0])*h*side
def aim(p0,p1,q0,q1):
 """rotation about y that turns the direction p0-p1 into q0-q1"""
 a=math.atan2(p1[2]-p0[2],p1[0]-p0[0]);b=math.atan2(q1[2]-q0[2],q1[0]-q0[0]);return ry(np.degrees(b-a))
ry=lambda deg:rot((0,1,0),-deg)      # positive turns +x towards +z
class Rig:
 """parts hang on a root empty with one custom property for each motion"""
 def __init__(k,root,col,mats,pre):k.root,k.col,k.mats,k.pre=root,col,mats,pre;k.o={};k.pv={}
 def prop(k,n,lo,hi,text,v=0.):k.root[n]=float(v);k.root.id_properties_ui(n).update(min=lo,max=hi,soft_min=lo,soft_max=hi,description=text)
 def add(k,n,m,parent,pivot=(0,0,0),pp=None):
  """m and pivot in the axes that parent has at rest, pp is the pivot of the parent"""
  par=k.o[parent] if isinstance(parent,str) else parent;pp=k.pv.get(parent,V(0,0,0)) if pp is None else np.array(pp,float);pivot=np.array(pivot,float);name=k.pre+n
  o=bpy.data.objects.new(name,to_blender(Mesh(m.v-pivot,m.t,m.uv,m.m),name,k.mats) if m is not None else None);k.col.objects.link(o);o.parent=par;o.location=pivot-pp;o['tl_id']=name;k.o[n]=o;k.pv[n]=pivot;return o
 def drive(k,n,prop,xs,Rs,Ls=None):
  from lib import drive_quat,drive_loc
  drive_quat(k.o[n],k.root,prop,xs,Rs)
  if Ls is not None:drive_loc(k.o[n],k.root,prop,xs,Ls)
 def spin(k,n,prop,axis,turns=1.):
  """whole turns: prop 1 is one turn"""
  o=k.o[n];o.rotation_mode='AXIS_ANGLE';o.rotation_axis_angle=(0,*unit(axis));f=o.driver_add('rotation_axis_angle',0);d=f.driver;d.type='SCRIPTED';v=d.variables.new();v.name='p';v.type='SINGLE_PROP';v.targets[0].id=k.root;v.targets[0].data_path=f'["{prop}"]';d.expression=f'p*{2*math.pi*turns:.6f}'
