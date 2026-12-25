"""Put the shared tires on the E-2D, MH-60R and MH-60S, round W05. usage: fit_wing.py MODELS_DIR OUT_DIR
Reads the rigged *-W04.blend and the parked AirWing-W02.blend, writes *-W05.blend and OUT_DIR/AirWing-W05.glb.
The old tires are found by their dark paint inside a ring around the axle. Wheels, struts and everything else stay."""
import sys;from pathlib import Path;H=Path(__file__).resolve().parent;sys.path[:0]=[str(H),str(H/'../../AirWing/Source')]
from tire import *
TEX=H/'../Web'
SINK={'E2D':.016,'MH60':.020}        # the aircraft stands this much lower than its origin says, so its weight shows. Same numbers in Ocean/tires.js
# axle height and position of each wheel in aircraft axes
W={'E2D':[('E2D_main',(-.012,2.936,.43)),('E2D_main',(-.012,-2.939,.43)),('E2D_nose',(7.134,.244,.299)),('E2D_nose',(7.134,-.247,.299))],
 'MH60R':[('H60_main',(0,1.33,.336)),('H60_main',(0,-1.33,.336)),('MH60R_tail',(-4.829,.165,.2)),('MH60R_tail',(-4.829,-.165,.2))],
 'MH60S':[('H60_main',(0,1.335,.335)),('H60_main',(0,-1.335,.335)),('MH60S_tail',(-8.82,0,.225))]}
pix={}
def image(m):
 q=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0].inputs['Base Color'].links
 if not q:return None
 q=q[0].from_node
 while q.type!='TEX_IMAGE':q=[i for i in q.inputs if i.links][0].links[0].from_node
 i=q.image
 if i.name not in pix:a=np.empty(i.size[0]*i.size[1]*4,'f');i.pixels.foreach_get(a);pix[i.name]=a.reshape(i.size[1],i.size[0],4)[:,:,:3].mean(2)
 return pix[i.name]
def dark(o,C):
 L=np.ones(len(C));mi=np.array([p.material_index for p in o.data.polygons]);c=C%1
 for k,m in enumerate(o.data.materials):
  a=image(m);s=mi==k
  if a is not None and s.any():L[s]=a[(c[s,1]*a.shape[0]).astype(int)%a.shape[0],(c[s,0]*a.shape[1]).astype(int)%a.shape[1]]
 return L<.2
def swap(o,rows,level,mat,origin=(0,0,0),plane=None):
 P,C=polys(o);D=dark(o,C);kill=np.zeros(len(P),bool);T=[]
 for size,c in rows:
  R,hw,rim=SIZES[size];c=np.array(c,float)-origin;s=around(P,c,rim-.03,R+.012,hw+.016)&D
  with np.errstate(invalid='ignore'):top=np.nanmax(np.hypot(P[:,:,0]-c[0],P[:,:,2]-c[2]),1)
  s&=top>rim+.003
  kill|=s;T.append(tire(size,level,c,plane));print(' ',o.name,size,'center',(c+origin).round(3),'removed',int(s.sum()))
 cut(o,kill);return T
def strip(m):
 for n in list(m.node_tree.nodes):
  if n.type not in('BSDF_PRINCIPLED','OUTPUT_MATERIAL'):m.node_tree.nodes.remove(n)
def main(M,OUT):
 OUT.mkdir(parents=True,exist_ok=True)
 for k in('E2D','MH60R','MH60S'):
  pix.clear();bpy.ops.wm.open_mainfile(filepath=str(M/f'{k}-W04.blend'),use_scripts=False);mat=material(TEX);bpy.context.view_layer.update()
  for o in [o for o in bpy.data.objects if o.type=='MESH' and 'Wheel' in o.name]:
   at=np.array(o.matrix_world)[:3,3];rows=[r for r in W[k] if np.hypot(r[1][0]-at[0],r[1][2]-at[2])<.1 and (abs(r[1][1]-at[1])<.12 or o.name=='E2D_NoseWheel')];assert rows,(o.name,at)
   if o.name=='E2D_NoseWheel':at[1]=0
   T=swap(o,rows,1,mat,at);join(o,mesh('t',T,mat));print(o.name,[m.name for m in o.data.materials],[u.name for u in o.data.uv_layers])
  bpy.ops.wm.save_as_mainfile(filepath=str(M/f'{k}-W05.blend'),compress=True)
 pix.clear();bpy.ops.wm.open_mainfile(filepath=str(M/'AirWing-W02.blend'),use_scripts=False);mat=material(TEX);s=bpy.context.scene
 for o in [o for o in s.objects if o.name.endswith(('_near','_light'))]:
  k=o.name.split('_')[0];near=o.name.endswith('near');T=swap(o,W[k],2 if near else 3,mat,plane=SINK[k[:4] if k!='E2D' else k]+.002);join(o,mesh('t',T,mat,True))
 bpy.ops.outliner.orphans_purge(do_recursive=True);bpy.ops.wm.save_as_mainfile(filepath=str(M/'AirWing-W05.blend'),compress=True);strip(bpy.data.materials['Tire'])
 for o in s.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(OUT/'AirWing-W05.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_image_format='WEBP',export_image_quality=86,export_extras=True)
if __name__=='__main__':main(*[Path(p).resolve() for p in sys.argv[1:3]])
