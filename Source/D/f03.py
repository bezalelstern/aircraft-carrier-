"""F03. Paint, plating relief and wear of the island, the mast and the radomes. Runs after wear_island.py. No shape changes except the new wear maps."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read())
HI='Haze Gray Island';old=bpy.data.materials[HI];old.name=HI+' F02';im=bpy.data.images['Wear_Island.jpg'];im.name='Wear_Island_F02.jpg';cnt={}
def domes(w,n):return bool(re.search(r'\bdome\b',n,re.I))
for o in visible():
 k=mat(o);x=verts(o);b=base(o)
 inside=x[:,0].min()>54 and x[:,0].max()<99 and x[:,1].max()<-7 and x[:,2].min()>19.5
 if k==HI+' F02':q=HI
 elif k in('Haze Gray',) and inside and x[:,1].min()>-46.5 and not re.search('Wire|Sheave|Barricade|Aux tower',b):q=HI
 elif k=='Radome Gray' and inside and domes(x,o.name):q='Radome Gray Worn'
 elif k=='Array Gray' and inside:q='Array Gray Worn'
 elif k=='Marking White' and re.search('78 relief',o.name):q='Island Number'
 elif k=='Marking Yellow' and re.search('BEWARE|PROPELLERS',o.name):q='Island Warning'
 else:continue
 paint(o,q);cnt[q]=cnt.get(q,0)+1
 if q=='Radome Gray Worn':                                      # unrolled radome instead of the wall map
  m=o.data;lv=np.empty(len(m.loops),'i');m.loops.foreach_get('vertex_index',lv);tot=np.empty(len(m.polygons),'i');m.polygons.foreach_get('loop_total',tot);pn=np.empty(len(m.polygons)*3,'f');m.polygons.foreach_get('normal',pn);pn=pn.reshape(-1,3)@np.linalg.inv(np.array(o.matrix_world)[:3,:3])
  m.uv_layers['Wear'].data.foreach_set('uv',ML.dome_uv(x[lv].astype(float),np.repeat(pn,tot,0)).astype('f').ravel());o.color=(*ML.M['Radome Gray'][1],1)
old.user_remap(bpy.data.materials[HI]);old.use_fake_user=False;bpy.data.materials.remove(old)
if not im.users or im.users==int(im.use_fake_user):bpy.data.images.remove(im)
else:print('old image still used',im.users)
print('repainted',cnt,[(i.name,i.size[:]) for i in bpy.data.images if 'Island' in i.name])
bad=health();print('open or inverted',len(bad),bad[:8]);save('F03','Island, mast and radome paint and wear')
