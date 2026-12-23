"""Shared helpers for the parked air wing: read a GLB as plain arrays in ship axes, find loose parts, write Blender meshes."""
import bpy,bmesh,numpy as np
from mathutils import Matrix,Vector
class Mesh:
 """triangle soup with corner UVs and a material index. v: points, t: triangles, uv: (n,3,2), m: material name per triangle, s: smooth group id"""
 def __init__(k,v,t,uv,m,n=None):k.v,k.t,k.uv,k.m,k.n=v,t,uv,m,n
 def take(k,sel):
  t=k.t[sel];u,i=np.unique(t,return_inverse=True);return Mesh(k.v[u],i.reshape(-1,3),k.uv[sel],k.m[sel],None if k.n is None else k.n[sel])
def join(L):
 o=0;V=[];T=[]
 for a in L:V.append(a.v);T.append(a.t+o);o+=len(a.v)
 return Mesh(np.vstack(V),np.vstack(T),np.vstack([a.uv for a in L]),np.concatenate([a.m for a in L]),None if any(a.n is None for a in L) else np.vstack([a.n for a in L]))
def read(path,fwd,k=1.):
 """import a GLB. fwd: 'm' the nose points to -Y in Blender, 'p' to +Y"""
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=path);L=[]
 for o in [o for o in bpy.data.objects if o.type=='MESH']:
  me=o.data;n=len(me.vertices);v=np.empty(n*3,'f');me.vertices.foreach_get('co',v);M=np.array(o.matrix_world);v=v.reshape(-1,3)@M[:3,:3].T+M[:3,3]
  me.calc_loop_triangles();t=np.empty(len(me.loop_triangles)*3,'i');me.loop_triangles.foreach_get('vertices',t);l=np.empty_like(t);me.loop_triangles.foreach_get('loops',l);mi=np.empty(len(me.loop_triangles),'i');me.loop_triangles.foreach_get('material_index',mi)
  uv=np.empty(len(me.loops)*2,'f');me.uv_layers[0].data.foreach_get('uv',uv);cn=np.empty(len(me.loops)*3,'f');me.corner_normals.foreach_get('vector',cn);cn=cn.reshape(-1,3)@M[:3,:3].T
  g=-1 if fwd=='m' else 1;R=np.array([[0,g,0],[-g,0,0],[0,0,1.]])   # nose to +X, port to +Y
  L.append(Mesh((v@R.T).astype('f8')*k,t.reshape(-1,3),uv.reshape(-1,2)[l].reshape(-1,3,2),np.array([me.materials[i].name for i in mi]),(cn@R.T)[l].reshape(-1,3,3)))
 return join(L)
def islands(a,tol=2e-4):
 """part label of every triangle, parts are joined by position"""
 from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
 _,w=np.unique((a.v/tol).round().astype('i8'),axis=0,return_inverse=True);t=w.ravel()[a.t];n=t.max()+1
 l=connected_components(coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),(n,n)),False)[1][t[:,0]];_,l=np.unique(l,return_inverse=True);k=l.max()+1
 lo=np.full((k,3),1e9);hi=-lo.copy()
 for c in range(3):p=a.v[a.t[:,c]];np.minimum.at(lo,l,p);np.maximum.at(hi,l,p)
 return l,lo,hi,np.bincount(l)
def to_blender(a,name,mats,angle=35,keep_normals=False):
 """welded mesh with UVs and materials"""
 _,f,w=np.unique((a.v/5e-5).round().astype('i8'),axis=0,return_index=True,return_inverse=True);v=a.v[f];t=w.ravel()[a.t];ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);t=t[ok];uv=a.uv[ok];m=a.m[ok]
 me=bpy.data.meshes.new(name);me.from_pydata(v.tolist(),[],t.tolist());u=me.uv_layers.new(name='UVMap')
 if len(me.polygons)!=len(t):raise SystemExit('polygons lost '+name)
 u.data.foreach_set('uv',uv.reshape(-1).astype('f'));names=sorted(set(m))
 for n in names:me.materials.append(mats[n])
 me.polygons.foreach_set('material_index',np.array([names.index(x) for x in m],'i'));me.validate();me.shade_smooth();me.set_sharp_from_angle(angle=np.radians(angle));return me
def rot(axis,deg):return np.array(Matrix.Rotation(np.radians(deg),3,Vector(axis)))
