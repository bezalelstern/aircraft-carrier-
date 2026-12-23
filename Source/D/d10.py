"""D10. Material library, texture sets and real-scale UVs. No surface has its final material yet."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read())
sys.path.insert(0,str(HERE_));import matlib as ML
for n in ML.M:ML.build(n)
seen=set();stretch=[];cop=0
for o in visible():
 m=o.data
 if m.users>1:o.data=m=m.copy();cop+=1
 while m.uv_layers:m.uv_layers.remove(m.uv_layers[0])
 l=m.uv_layers.new(name='UVMap');w=verts(o);nl=len(m.loops);lv=np.empty(nl,'i');m.loops.foreach_get('vertex_index',lv);np_=len(m.polygons);pn=np.empty(np_*3,'f');m.polygons.foreach_get('normal',pn);tot=np.empty(np_,'i');m.polygons.foreach_get('loop_total',tot);st=np.empty(np_,'i');m.polygons.foreach_get('loop_start',st)
 R=np.array(o.matrix_world)[:3,:3];pn=pn.reshape(-1,3)@np.linalg.inv(R);pn/=np.maximum(np.linalg.norm(pn,axis=1,keepdims=True),1e-9);pl=np.empty(nl,'i')
 for i in range(np_):pl[st[i]:st[i]+tot[i]]=i
 t=ML.TILE.get(ML.M[ML.pick(col(o).name[:2],base(o),0,o.color)][0],4.);uv=ML.box_uv(w,pn,pl,lv,t);uv-=np.floor(uv.min(0));l.data.foreach_set('uv',uv.astype('f').ravel());o['Tile metres']=t
 # projection keeps at least cos(angle) of the length on the tilted axis
 stretch.append(np.abs(pn).max(1).min() if np_ else 1)
print('UV on',sum(bool(o.data.uv_layers) for o in visible()),'of',len(visible()),'single-user copies',cop,'min axis alignment',round(min(stretch),3))
save('D10','Material library, texture sets and real-scale UVs')
