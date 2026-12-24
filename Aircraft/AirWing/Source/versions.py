"""Near and light versions of the parked types for the web and for the film.
python versions.py PARTS_DIR TEX_E2D TEX_H60 OUT.blend OUT.glb
PARTS_DIR holds e2d_parts.npz, mh60r_parts.npz and mh60s_parts.npz from the two build scripts.
All versions of a type share origin, pose and textures."""
import sys,os;from pathlib import Path;H=Path(__file__).resolve().parent;sys.path.insert(0,str(H))
from wing_lib import *
parts,te,th,out,glb=map(lambda p:Path(p).resolve(),sys.argv[1:6]);Z={k:np.load(parts/f'{k}_parts.npz',allow_pickle=True) for k in('e2d','mh60r','mh60s')}
def get(k,p):z=Z[k];return Mesh(z[p+'v'].astype('f8'),z[p+'t'],z[p+'uv'].astype('f8'),z[p+'m'].astype(str))
V=[('E2D','folded','e2d','',1.15),('MH60R','spread','mh60r','spread_',1),('MH60R','folded','mh60r','folded_',1),('MH60S','spread','mh60s','spread_',1),('MH60S','folded','mh60s','folded_',1)]
NEAR,LIGHT=36000,4600
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;M={}
def mat(name,tex=None,glass=None):
 w=bpy.data.materials.new(name);w.use_nodes=True;t=w.node_tree;p=t.nodes['Principled BSDF']
 if glass:p.inputs['Base Color'].default_value=(*glass,1);p.inputs['Roughness'].default_value=.06;p.inputs['Alpha'].default_value=.5;w.surface_render_method='BLENDED';return w
 def img(k,size,d):
  i=bpy.data.images.load(f'{tex}_{k}.jpg');k=min(1,size/min(i.size));i.scale(*[int(z*k) for z in i.size]);i.name=f'{name}_{k}';i.pack()
  if d:i.colorspace_settings.name='Non-Color'
  x=t.nodes.new('ShaderNodeTexImage');x.image=i;return x.outputs[0]
 small='Cockpit' in name;t.links.new(img('BaseColor',512 if small else 2048,0),p.inputs['Base Color']);q=t.nodes.new('ShaderNodeSeparateColor');t.links.new(img('ORM',256 if small else 1024,1),q.inputs[0]);t.links.new(q.outputs[1],p.inputs['Roughness']);t.links.new(q.outputs[2],p.inputs['Metallic'])
 n=t.nodes.new('ShaderNodeNormalMap');t.links.new(img('Normal',256 if small else 1024,1),n.inputs['Color']);t.links.new(n.outputs[0],p.inputs['Normal']);return w
E2={'01___Default':'E2D_Airframe','02___Default':'E2D_Dome_Tail_Gear','03___Default':'E2D_Cockpit'};M['e2d']={k:mat(v,te/v) for k,v in E2.items()};M['e2d']['04___Default']=mat('E2D_Glass',glass=(.03,.04,.045))
hg=mat('H60_Glass',glass=(.08,.10,.11))
for k in 'RS':M['mh60'+k.lower()]={'H60':mat(f'MH60{k}',th/f'MH60{k}'),'H60_Glass':hg}
def swatch(img):   # darkest flat colour, for windows of the light version
 return {'e2d':None}.get(img)
def simple(a,n,cut,mats,name,angle):
 """drop loose parts smaller than cut, then collapse edges to n triangles"""
 l,lo,hi,c=islands(a,3e-4);z=np.sort(hi-lo,axis=1);keep=(z[:,2]>cut)&(z[:,1]>cut*.22);a=a.take(keep[l])
 me=to_blender(a,name,mats,angle);o=bpy.data.objects.new(name,me);s.collection.objects.link(o);w=len(me.polygons)
 if w>n:
  d=o.modifiers.new('d','DECIMATE');d.ratio=n/w;d.use_collapse_triangulate=True;m2=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();o.data=m2;bpy.data.meshes.remove(me);m2.name=name;m2.validate();m2.shade_smooth();m2.set_sharp_from_angle(angle=np.radians(angle))
 return o,w
def welded(a,lim):
 return a
for typ,pose,k,p,f in V:
 a=get(k,p);o,w=simple(a,int(NEAR*f),.045,M[k],f'{typ}_{pose}_near',35);v=np.array([q.co[:] for q in o.data.vertices])
 b=a.take(a.m!='03___Default') if k=='e2d' else a;uv=b.uv.copy();m=b.m.copy()
 if k=='e2d':
  import re;g=m=='04___Default';dark=np.load(parts/'e2d_dark.npy');uv[g]=dark;m[g]='02___Default'
 else:g=m=='H60_Glass';uv[g]=np.load(parts/f'{k}_dark.npy');m[g]='H60'
 q,_=simple(Mesh(b.v,b.t,uv,m),int(LIGHT*(1.9 if k=='e2d' else 1)),.32,M[k],f'{typ}_{pose}_light',50);u=np.array([x.co[:] for x in q.data.vertices])
 print(typ,pose,'full',len(a.t),'near',len(o.data.polygons),'light',len(q.data.polygons),'box near-light',np.abs(v.min(0)-u.min(0)).round(2),np.abs(v.max(0)-u.max(0)).round(2),'materials',len(o.data.materials),len(q.data.materials))
for k,typ in(('e2d','E2D'),('mh60r','MH60R'),('mh60s','MH60S')):
 for n in sorted({z.split('_')[0][1:] for z in Z[k].files if z[0]=='n' and z[1].isdigit()}):
  q=get(k,f'n{n}_');e=q.v[q.t];nn=np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-12;w=np.zeros_like(q.v)
  for c in range(3):np.add.at(w,q.t[:,c],nn)
  q.v=q.v+w/(np.linalg.norm(w,axis=1)[:,None]+1e-12)*.014      # clear of the light version, whose skin is less exact
  me=to_blender(q,f'{typ}_number_{n}',M[k]);s.collection.objects.link(bpy.data.objects.new(me.name,me));print(me.name,len(me.polygons))
s['license']='E-2D: "Grumman E-2D Advanced Hawkeye" by Muhamad Mirza Arrafi, CC BY 4.0, changed. MH-60R and MH-60S: based on CC0 models by mgg8.'
bpy.ops.outliner.orphans_purge(do_recursive=True);bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
for o in s.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_image_format='WEBP',export_image_quality=86,export_extras=True)
