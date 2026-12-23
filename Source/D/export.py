"""Static GLB review copy. Batches by collection, no materials or textures."""
import bpy,numpy as np,json,struct,os
from pathlib import Path
from collections import defaultdict
s=bpy.context.scene
assert s['Pass']=='D07'
out=Path(os.getenv('FORD_OUTPUT','../Models')).resolve()
dst=out/'Ford-D07.glb'
s.frame_set(1);bpy.context.view_layer.update()
D=dict(asset=dict(version='2.0',generator='CVN 78 | D07 review'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[])
bin_data=bytearray()
def append(a,idx=False,position=False):
 dtype={np.dtype('float32'):5126,np.dtype('uint8'):5121,np.dtype('uint16'):5123,np.dtype('uint32'):5125}[a.dtype]
 view=dict(buffer=0,byteOffset=len(bin_data),byteLength=a.nbytes,target=34963 if idx else 34962)
 row=dict(bufferView=len(D['bufferViews']),count=len(a),componentType=dtype,type='SCALAR' if idx else 'VEC3' if a.shape[1]==3 else 'VEC4')
 if dtype==5121:row['normalized']=True
 if position:row.update(min=a.min(0).tolist(),max=a.max(0).tolist())
 assert np.isfinite(a).all()
 bin_data.extend(a.tobytes());bin_data.extend(b'\0'*(-len(bin_data)%4));D['bufferViews'].append(view);D['accessors'].append(row)
 return len(D['accessors'])-1
def array(seq,key,width,dtype):
 a=np.empty(len(seq)*width,dtype=dtype);seq.foreach_get(key,a);return a.reshape(-1,width)
def xyz(a):
 return np.column_stack((a[:,0],a[:,2],-a[:,1])).astype('f')
batches=defaultdict(list)
for c in s.collection.children:
 if c.hide_render: continue
 for o in c.objects:
  if o.type!='MESH' or o.hide_render: continue
  name=c.name
  if c.name.startswith('34 '):name='34   '+('Bow edge' if o.name.startswith('Stem') else 'Stern reveal')
  batches[name].append(o)
total=0;discarded=0;input_faces=0;dupes={}
for label,obs in sorted(batches.items()):
 pp=[];nn=[];cc=[];ff=[];offset=0
 for o in obs:
  m=o.data;mw=np.array(o.matrix_world)
  xyz0=array(m.vertices,'co',3,'f')@mw[:3,:3].T+mw[:3,3];m.calc_loop_triangles()
  loops=array(m.loops,'vertex_index',1,'i').ravel()
  tri=array(m.loop_triangles,'loops',3,'i')
  pts=xyz(xyz0[loops])
  nv=xyz(array(m.corner_normals,'vector',3,'f')@np.linalg.inv(mw[:3,:3]))
  norms=np.linalg.norm(nv,axis=1)
  nv[norms<1e-6]=[0,1,0];nv/=np.linalg.norm(nv,axis=1,keepdims=True)
  pp.append(pts);nn.append(nv);ff.append(tri+offset);offset+=len(pts)
  cc.append(np.tile(np.rint(np.clip(np.array([*o.color[:3],1]),0,1)*255).astype('u1'),(len(pts),1)))
 p,n,c,f=[np.concatenate(t,axis=0) for t in [pp,nn,cc,ff]]
 vals=np.empty((len(p),7),dtype='f')
 vals[:,:3]=p;vals[:,3:6]=n;vals[:,6:]=c.view('f')
 _,ix,indices=np.unique(vals.view('V28').ravel(),return_index=True,return_inverse=True)
 f=indices.ravel()[f];p=p[ix];n=n[ix];c=c[ix]
 a,b,q=p[f[:,0]],p[f[:,1]],p[f[:,2]]
 keep=np.linalg.norm(np.cross(b-a,q-a),axis=1)>1e-11
 discarded+=int((~keep).sum());input_faces+=len(f);f=f[keep]
 # Blender also eliminates repeated index triples on re-import.
 if label[:2] in ('06','20'):
  _,single=np.unique(np.sort(f,axis=1),axis=0,return_index=True)
  dupes[label]=len(f)-len(single)
  f=f[np.sort(single)]
 assert f.min()>=0 and f.max()<len(p)
 attr=dict(POSITION=append(p,position=True),NORMAL=append(n),COLOR_0=append(c))
 prim=dict(material=0,attributes=attr,indices=append(f.ravel().astype('H' if len(p)<65535 else 'I'),True))
 D['scenes'][0]['nodes'].append(len(D['nodes']))
 D['nodes'].append(dict(name=label,mesh=len(D['meshes'])))
 D['meshes'].append(dict(name=label,primitives=[prim]))
 total+=len(f)
D['materials']=[dict(name='Paint',pbrMetallicRoughness=dict(baseColorFactor=[1,1,1,1],metallicFactor=0,roughnessFactor=.75))]
D['buffers']=[dict(byteLength=len(bin_data))]
txt=json.dumps(D,separators=(',',':')).encode()
txt+=b' '*(-len(txt)%4)
dst.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(txt)+len(bin_data))+struct.pack('<I4s',len(txt),b'JSON')+txt+struct.pack('<I4s',len(bin_data),b'BIN\0')+bin_data)
report=dict(input_objects=sum(map(len,batches.values())),source_triangles=input_faces,duplicate_triangles_omitted=dupes,removed_degenerate_triangles=discarded,output_triangles=total,primitives=len(batches),units='m',size=dst.stat().st_size)
print(report,flush=True)
# Independent import with Blender's built-in glTF importer. Do not write the imported scene.
bpy.ops.wm.read_factory_settings(use_empty=True)
assert bpy.ops.import_scene.gltf(filepath=str(dst))=={'FINISHED'}
got=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert len(got)==len(batches)
assert sum(len(o.data.polygons) for o in got)==total
assert all(o.data.color_attributes for o in got)
report['round_trip']='Blender glTF importer passed'
(out.parent/'Checks'/'web-check.json').write_text(json.dumps(report,indent=2))
