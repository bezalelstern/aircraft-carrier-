"""D14. Wear maps on a second UV set, closed gaps between white markings, gold anchors, corrected deflector and track colors."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read())
sys.path.insert(0,str(HERE_));import matlib as ML
from collections import Counter,defaultdict
from PIL import Image as PI
def lin(c):return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
MAP={k:lin(np.asarray(PI.open(ML.TEX/f'Wear_{k}.jpg').convert('RGB'),float)/255)/ML.MEAN for k in('Deck','Hull','Island')}
# ---- joints: thin bare slivers enclosed by white paint become white paint
s=bpy.data.objects['Web | deck sheet'];cols=json.loads(s['colours']);v=verts(s);n=len(s.data.polygons);f=np.empty(n*3,'i');s.data.polygons.foreach_get('vertices',f);f=f.reshape(-1,3);lb=np.empty(n,'i');s.data.attributes['label'].data.foreach_get('value',lb)
E=defaultdict(list)
for i,t in enumerate(f):
 for a,b in((0,1),(1,2),(2,0)):E[frozenset((t[a],t[b]))].append(i)
p=v[f];L=np.linalg.norm(p-np.roll(p,1,1),axis=2).max(1);A=.5*np.abs(np.cross(p[:,1,:2]-p[:,0,:2],p[:,2,:2]-p[:,0,:2]));thin=(lb<0)&(2*A/L<.06);white={0,7}
from mathutils.bvhtree import BVHTree
BT=BVHTree.FromPolygons(v.tolist(),f.tolist(),all_triangles=True)
def at(q):
 r=BT.ray_cast(Vector((q[0],q[1],25)),Vector((0,0,-1)));return -9 if r[2] is None else int(lb[r[2]])
hit=[]
for _ in range(4):
 new=[]
 for i in np.where(thin&(lb<0))[0]:
  e=np.linalg.norm(p[i]-np.roll(p[i],-1,0),axis=1);k=int(e.argmax());d=(p[i][(k+1)%3]-p[i][k])/e[k];m_=np.array([-d[1],d[0],0]);c=p[i].mean(0);g=2*A[i]/L[i]
  if any(at(c+m_*(g+q)) in white and at(c-m_*(g+q)) in white for q in(.004,.012,.035,.07)):new.append(int(i))
 if not new:break
 lb[new]=0;hit+=new
lb[hit]=0;s.data.attributes['label'].data.foreach_set('value',lb)
V=[];F=[]
for i in hit:
 if A[i]<1e-7:continue
 k=len(V);q=v[f[i]];V+=[(x,y,20.016) for x,y,_ in q]+[(x,y,19.985) for x,y,_ in q];F+=[(k,k+1,k+2),(k+5,k+4,k+3)]+[(k+b,k+a,k+3+a,k+3+b) for a,b in((0,1),(1,2),(2,0))]
print('joint slivers',len(hit),'area m2',round(float(A[hit].sum()),3))
if F:
 me=bpy.data.meshes.new('Deck paint | white | joint fill');me.from_pydata(V,[],F);me.update();o=bpy.data.objects.new(me.name,me);group('47   D08 | merged deck markings').objects.link(o);setverts(o,verts(o));o.data.uv_layers.new(name='UVMap');o.data.materials.append(ML.build('Marking White'));w=verts(o);bm=bmesh.new();bm.from_mesh(o.data);assert bm.calc_volume(signed=True)>0 and all(e.is_manifold for e in bm.edges);bm.free()
 l=np.empty(len(o.data.loops),'i');o.data.loops.foreach_get('vertex_index',l);o.data.uv_layers[0].data.foreach_set('uv',(w[l][:,:2]/2).astype('f').ravel())
# ---- assignment
def target(o,w):
 c=col(o).name[:2];m=o.data.materials[0].name;e=np.ptp(w,0).max();z=ML.ZONE.get(c,'island');b=o.name
 if b.startswith('Anchor •'):return 'Anchor Gold'
 if c=='22' and re.match(r'Bay \d  \|  (guides|corner marks)',b):return 'Rusted Steel'
 if c=='11' and re.search('steel channel|transverse ticks',b):return 'Catapult Track Worn'
 if b.startswith('Deck paint | black'):return 'Deck Gray Worn'
 if m=='Buff Deck':return 'Buff Deck Worn' if w[:,1].mean()>0 else 'Deck Gray Worn'
 if m+' Worn' in ML.WEAR and (z=='deck' and abs(w[:,2].max()-20)<.3 or 'ound-down' in b):return m+' Worn'
 if m=='Haze Gray' and z=='hull' and e>2:return 'Haze Gray Hull'
 if m=='Boot-Top Black' and z=='hull':return 'Boot-Top Hull'
 if m=='Haze Gray' and z=='island':return 'Haze Gray Island'
cnt=Counter()
for o in visible():
 w=verts(o);t=target(o,w)
 if not t:continue
 m=o.data;m.materials.clear();m.materials.append(ML.build(t));cnt[t]+=1;color=np.array(ML.M[t][1])
 if t in ML.WEAR:
  kind=ML.WEAR[t][5:-4];nl=len(m.loops);lv=np.empty(nl,'i');m.loops.foreach_get('vertex_index',lv);N_=np.empty(len(m.polygons)*3,'f');m.polygons.foreach_get('normal',N_);tot=np.empty(len(m.polygons),'i');m.polygons.foreach_get('loop_total',tot);ar=np.empty(len(m.polygons),'f');m.polygons.foreach_get('area',ar)
  R=np.linalg.inv(np.array(o.matrix_world)[:3,:3]);nn=np.repeat(N_.reshape(-1,3)@R,tot,0);uv=ML.wear_uv(kind,w[lv].astype(float),nn);l=m.uv_layers.new(name='Wear');l.data.foreach_set('uv',uv.astype('f').ravel());m.uv_layers.active_index=0;m.uv_layers[0].active_render=True
  I=MAP[kind];h_,w_=I.shape[:2];q=I[np.clip(((1-uv[:,1])*h_).astype(int),0,h_-1),np.clip((uv[:,0]*w_).astype(int),0,w_-1)];k=np.repeat(ar/np.maximum(tot,1),tot);color=color*((q*k[:,None]).sum(0)/max(k.sum(),1e-9))
 o.color=(*map(float,color),1)
 for x in m.polygons:x.material_index=0
print(dict(cnt),'total',sum(cnt.values()))
save('D14','Wear maps from March 2023 photographs')
