"""Put the shared tires on the F/A-18F, round G08. usage: fit_f18.py MODELS_DIR
Reads F18F-G07.blend, -Parked and -Catapult, writes the same files as G08. Rims, brakes and struts stay as they were.
web/export_f18.py calls wheels() for the lighter gear of the page."""
import sys;from pathlib import Path;sys.path.insert(0,str(Path(__file__).resolve().parent))
from tire import *
SINK=-.015      # the parked aircraft stands 15 mm higher than its origin says. Same number in Ocean/tires.js
TEX=Path(__file__).resolve().parent/'../Web';N=32;RUBBER=5
def wheels(level):
 """the four wheels of the rigged aircraft in the open file"""
 mat=material(TEX)
 for n in('F18_MLG_L_Wheel','F18_MLG_R_Wheel','F18_NLG_Wheel_L','F18_NLG_Wheel_R'):
  o=bpy.data.objects[n];size='F18_nose' if 'NLG' in n else 'F18_main';R,hw,rim=SIZES[size];P,C=polys(o)
  rub=(C[:,0]*N).astype(int)==RUBBER
  q=P[rub].reshape(-1,3);q=q[~np.isnan(q[:,0])];c=(q.min(0)+q.max(0))/2;out=np.nanmin(np.hypot(P[:,:,0]-c[0],P[:,:,2]-c[2]),1)>rim+.016      # the red marks are part of the paint now
  cut(o,rub|out);join(o,mesh('t',[tire(size,level,c)],mat));print(n,'center',c.round(4),'old faces',int((rub|out).sum()),'now',len(o.data.polygons),[m.name for m in o.data.materials],[u.name for u in o.data.uv_layers])
def parked(kind):
 bpy.ops.wm.open_mainfile(filepath=str(M/f'F18F-G07-{kind}.blend'),use_scripts=False);mat=material(TEX);s=bpy.context.scene
 for n,level in(('Light',3),('Medium',2)):
  o=bpy.data.objects['F18F_Light' if n=='Light' else 'F18F_Medium_Plain'];P,C=polys(o);col=(C[:,0]*N).astype(int);kill=np.zeros(len(P),bool);T=[]
  strip=C[:,1]<1/32 if n=='Light' else np.ones(len(P),bool)
  for size,x,y,z in(('F18_main',0,1.605,.346),('F18_main',0,-1.605,.346),('F18_nose',5.815,.21,.252),('F18_nose',5.815,-.21,.252)):
   R,hw,rim=SIZES[size];s_=around(P,(x,y,z),rim-.012,R+.02,hw+.02)&strip;rub=s_&(col==RUBBER);q=P[rub].reshape(-1,3);q=q[~np.isnan(q[:,0])];c=(q.min(0)+q.max(0))/2
   red=around(P,(x,y,z),rim+.013,R+.02,hw+.02)&strip;kill|=rub|red;T.append(tire(size,level,c,SINK+.002));print(kind,n,size,'center',c.round(3),'removed',int((rub|red).sum()))
  cut(o,kill);q=bpy.data.objects.new(f'F18F_{n}_Tire',mesh(f'F18F_{n}_Tire',T,mat,True));s.collection.objects.link(q);q.hide_render=o.hide_render;q.location=o.location;print(n,'faces',len(o.data.polygons),'tires',len(q.data.polygons)*2)
 bpy.ops.wm.save_as_mainfile(filepath=str(M/f'F18F-G08-{kind}.blend'),compress=True)
if __name__=='__main__':
 M=Path(sys.argv[1]).resolve();bpy.ops.wm.open_mainfile(filepath=str(M/'F18F-G07.blend'),use_scripts=False);wheels(0);bpy.ops.wm.save_as_mainfile(filepath=str(M/'F18F-G08.blend'),compress=True);parked('Parked');parked('Catapult')
