"""Shared finishing helpers for rounds D15 and later. exec after lib.py."""
import matlib as ML
from PIL import Image as PI
def _lin(c):return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
_MAP={}
def paint(o,mat,normals=None):
 """final material, real-scale tile UVs, wear UVs and matching viewport color"""
 solo(o);m=o.data;m.materials.clear();m.materials.append(ML.build(mat))
 while m.uv_layers:m.uv_layers.remove(m.uv_layers[0])
 w=verts(o);nl=len(m.loops);lv=np.empty(nl,'i');m.loops.foreach_get('vertex_index',lv);n=len(m.polygons);pn=np.empty(n*3,'f');m.polygons.foreach_get('normal',pn);tot=np.empty(n,'i');m.polygons.foreach_get('loop_total',tot);ar=np.empty(n,'f');m.polygons.foreach_get('area',ar)
 pn=pn.reshape(-1,3)@np.linalg.inv(np.array(o.matrix_world)[:3,:3]);pn/=np.maximum(np.linalg.norm(pn,axis=1,keepdims=True),1e-9);pl=np.repeat(np.arange(n),tot)
 if normals is not None:pn=normals(w,pn,pl,lv)
 uv=ML.box_uv(w,pn,pl,lv,ML.TILE.get(ML.M[mat][0],4.),1.7 if ML.M[mat][0]=='H' else .75);uv-=np.floor(uv.min(0));l=m.uv_layers.new(name='UVMap');l.data.foreach_set('uv',uv.astype('f').ravel());color=np.array(ML.M[mat][1])
 if mat in ML.WEAR:
  k=ML.WEAR[mat][5:-4];uv=ML.wear_uv(k,w[lv].astype(float),pn[pl]);l=m.uv_layers.new(name='Wear');l.data.foreach_set('uv',uv.astype('f').ravel());m.uv_layers.active_index=0;m.uv_layers[0].active_render=True
  if k not in _MAP:_MAP[k]=_lin(np.asarray(PI.open(ML.TEX/f'Wear_{k}.jpg').convert('RGB'),float)/255)/ML.MEAN
  I=_MAP[k];h,W=I.shape[:2];q=I[np.clip(((1-uv[:,1])*h).astype(int),0,h-1),np.clip((uv[:,0]*W).astype(int),0,W-1)];s=np.repeat(ar/np.maximum(tot,1),tot);color=color*((q*s[:,None]).sum(0)/max(s.sum(),1e-9))
 for p in m.polygons:p.material_index=0
 o.color=(*map(float,color),1)
def mat(o):return o.data.materials[0].name
def cut(o,co,no,arch):
 """keep the part of a closed mesh on the +no side of a plane, cap the cut, keep name and id"""
 w=verts(o);d=(w-np.array(co))@np.array(no)
 if d.min()>=-1e-4:return 'keep'
 if d.max()<=.02:retire(o,arch);return 'retired'
 solo(o);bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);r=bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=co,plane_no=no,clear_inner=True,dist=1e-5)
 e=[x for x in bm.edges if x.is_boundary]
 if e:bmesh.ops.holes_fill(bm,edges=e,sides=0)
 bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.transform(o.matrix_world.inverted());bm.to_mesh(o.data);bm.free();m=mat(o);paint(o,m);return 'cut'
class track:
 """collect the objects a block creates and paint them"""
 def __init__(s,mat):s.m=mat
 def __enter__(s):s.b=set(sc.objects.keys());return s
 def __exit__(s,*a):
  if a[0]:return
  bpy.context.view_layer.update();s.o=[o for o in sc.objects if o.name not in s.b and o.type=='MESH']
  for o in s.o:
   bm=bmesh.new();bm.from_mesh(o.data);v=bm.calc_volume(signed=True);bad=sum(not e.is_manifold for e in bm.edges);bm.free()
   assert not bad and v>0,(o.name,bad,v)
   paint(o,s.m)
def health():
 """every visible mesh: closed, outward, has a material"""
 bad=[]
 for o in visible():
  if o.name=='Web | deck sheet':continue
  bm=bmesh.new();bm.from_mesh(o.data);v=bm.calc_volume(signed=True);k=sum(not e.is_manifold for e in bm.edges);bm.free()
  if k or v<=0 or not o.data.materials:bad.append((o.name,k,round(v,5)))
 return bad
