"""Put a layout of parked aircraft on a ship file, for Timelapse rounds and renders.
python place.py SHIP.blend PARKED.blend CATAPULT.blend AIRWING.blend A|B OUT.blend

PARKED and CATAPULT hold the F/A-18F, AIRWING (AirWing-W01.blend) the E-2D, MH-60R and MH-60S.

SHIP is a tagged snapshot. Aircraft already in it are replaced, so the script also moves from one layout to the other.
Every spot keeps its tl_id between layouts. The result contains the CC BY-NC-SA airframe: non-commercial use only."""
import bpy,sys,json,math,numpy as np
from pathlib import Path
from mathutils import Matrix
ship,parked,cat,wing,layout,out=sys.argv[1:7];here=Path(__file__).resolve().parent;J=json.load(open(here/'Placement.json'))
P=dict(J['layouts'][layout]);P.update(J['active_in_B'] if layout=='B' else {})
bpy.ops.wm.open_mainfile(filepath=str(Path(ship).resolve()),use_scripts=False);s=bpy.context.scene
for o in [o for o in s.objects if str(o.get('tl_id','')).startswith('AIR:')]:bpy.data.objects.remove(o)
for c in [c for c in bpy.data.collections if c.name.endswith(('F/A-18F aircraft','E-2D and MH-60 aircraft'))]:bpy.data.collections.remove(c)
bpy.data.orphans_purge(do_recursive=True)
# Collection numbers that start with 52 stay out of the ship export
g=bpy.data.collections.new('52   Aircraft | F/A-18F aircraft');s.collection.children.link(g)
def jet(path,tag):
 with bpy.data.libraries.load(str(Path(path).resolve())) as(a,b):b.objects=[n for n in a.objects if n.startswith('F18F_Medium')]
 for o in b.objects:o.data.name=f'F18F {tag} {o.name.split("_")[2].split(".")[0]}'
 return {o.name.split('_')[2].split('.')[0]:o for o in b.objects}
K={'folded':jet(parked,'folded')}
if any(p.get('wings')=='spread' for p in P.values()):K['spread']=jet(cat,'spread')
tint={'Paint':(.66,.69,.72,1),'Plain':(.80,.82,.83,1),'Glass':(.10,.12,.14,1)};n=0
for spot,p in P.items():
 M=Matrix.Translation((p['x'],p['y'],20))@Matrix.Rotation(math.radians(p['heading']),4,'Z')
 for part,src in K[p.get('wings','folded')].items():
  o=bpy.data.objects.new(f'F/A-18F {spot} | {part}',src.data);g.objects.link(o);o.matrix_world=M;o.color=tint[part]
  o['tl_id']=f'AIR:{spot}:{part}';o['rig_id']='Aircraft_'+spot;o['modex']=p.get('modex','202');n+=1
for k in K.values():
 for o in k.values():bpy.data.objects.remove(o)
# E-2D and MH-60. The film draws one flat colour per object, so each type is split by its painted colour
W=J['air_wing'][layout];g2=bpy.data.collections.new('52   Aircraft | E-2D and MH-60 aircraft');s.collection.children.link(g2);want={f"{p['type']}_{p['pose']}_near" for p in W.values()}|{f"{p['type']}_number_{p['number']}" for p in W.values()}
with bpy.data.libraries.load(str(Path(wing).resolve())) as(a,b):b.objects=[n for n in a.objects if n in want]
SRC={o.name.split('.')[0]:o for o in b.objects};PIX={}
def sample(mat,uv):
 im=next((n.image for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and 'BaseColor' in n.image.name),None)
 if im is None:return np.tile((.10,.12,.14),(len(uv),1))
 if im.name not in PIX:q=np.empty(len(im.pixels),'f');im.pixels.foreach_get(q);PIX[im.name]=q.reshape(im.size[1],im.size[0],4)[...,:3].copy()
 q=PIX[im.name];h,w=q.shape[:2];return q[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)]
def split(o):
 m=o.data;n=len(m.polygons);assert all(len(p.vertices)==3 for p in m.polygons);uv=np.empty(n*6,'f');m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(n,3,2);t=np.empty(n*3,'i');m.polygons.foreach_get('vertices',t);t=t.reshape(n,3);mi=np.empty(n,'i');m.polygons.foreach_get('material_index',mi);v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v);v=v.reshape(-1,3)
 c=np.zeros((n,3))
 for i,x in enumerate(m.materials):q=mi==i;c[q]=sample(x,uv[q].mean(1)) if q.any() else 0
 lum=c.mean(1);ch=c.max(1)-c.min(1);k=np.where((ch>.22)&(c[:,0]>=c[:,2]),'red',np.where((ch>.10)&(c[:,2]>c[:,0])&(lum<.35),'blue',np.where(lum<.27,'dark','paint')));L=[]
 for z in sorted(set(k)):
  q=k==z;u,ix=np.unique(t[q],return_inverse=True);d=bpy.data.meshes.new(f'{o.name.split(".")[0]} {z}');d.from_pydata(v[u].tolist(),[],ix.reshape(-1,3).tolist());y=d.uv_layers.new(name='UVMap');y.data.foreach_set('uv',uv[q].reshape(-1))
  for x in m.materials:d.materials.append(x)
  d.polygons.foreach_set('material_index',mi[q]);d.shade_smooth();d.set_sharp_from_angle(angle=.6);L.append((z,d,tuple(float(x) for x in np.median(c[q],0)**.9)))
 return L
S={k:split(o) for k,o in SRC.items()}
for spot,p in W.items():
 M=Matrix.Translation((p['x'],p['y'],20))@Matrix.Rotation(math.radians(p['heading']),4,'Z')
 for part,d,c in S[f"{p['type']}_{p['pose']}_near"]+[('number '+z,d,c) for z,d,c in S[f"{p['type']}_number_{p['number']}"]]:
  o=bpy.data.objects.new(f"{p['type']} {spot} | {part}",d);g2.objects.link(o);o.matrix_world=M;o.color=(*c,1);o['tl_id']=f'AIR:{spot}:{part}';o['rig_id']='Aircraft_'+spot;o['modex']=p['number'];n+=1
for o in SRC.values():bpy.data.objects.remove(o)
t=bpy.data.texts.get('AIRCRAFT LICENSE') or bpy.data.texts.new('AIRCRAFT LICENSE');t.clear()
t.write('The F/A-18F aircraft in this file use the airframe "Boeing F/A-18F Super Hornet - Free" by bohmerang, CC BY-NC-SA 4.0.\nNon-commercial use only. See Aircraft/F18F/LICENSE.md.\nThe E-2D is based on "Grumman E-2D Advanced Hawkeye" by Muhamad Mirza Arrafi, CC BY 4.0, changed. See Aircraft/AirWing/LICENSE.md. The ship and its equipment are not covered by this license.\n');t.use_fake_user=True
bpy.data.orphans_purge(do_recursive=True);bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(Path(out).resolve()),compress=True);print('layout',layout,len(P)+len(W),'aircraft',n,'objects')
