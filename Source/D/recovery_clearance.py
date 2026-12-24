"""Pull every wire, raise the barricade, move the ball, and list the fixed parts that a moving part touches."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
def tris(o):
 o.data.calc_loop_triangles();return np.array([x.vertices[:] for x in o.data.loop_triangles])
E={o['rig_id']:o for o in sc.objects if o.name.startswith('RIG | ')};mv={};fx=[]
for o in sc.objects:
 if o.get('stowed'):
  bm=bmesh.new();bm.from_mesh(o.data);print(o.name,'open edges',sum(not e.is_manifold for e in bm.edges),'volume',round(bm.calc_volume(signed=True),3));bm.free()
for o in visible()+[o for o in sc.objects if o.get('stowed')]:
 if o.name=='Web | deck sheet':continue
 r=o.get('rig_id') or '';m=re.match(r'Wire_\d|Barricade|Landing_Ball',r)
 if m:mv.setdefault(m[0],[]).append(o)
 else:fx.append((o.name,verts(o),tris(o)))
def tree(L):
 V=[];F=[];N=[]
 for n,w,t in L:k=len(V);V+=w.tolist();F+=(t+k).tolist();N+=[n]*len(t)
 return BVHTree.FromPolygons(V,F,all_triangles=True),N
for k,L in sorted(mv.items()):
 e=E[dict(Barricade='Barricade_Port',Landing_Ball='Landing_Ball').get(k,k+'_Hook')];p={'B':'angle_deg','L':'glide_m'}.get(k[0],'run_m');Z=np.linspace(0,{'B':88,'L':1.87}.get(k[0],105),{'B':45,'L':9}.get(k[0],43));old=e[p];res={}
 lo,hi=((50,-35,18.5),(200,45,30)) if k[0]!='L' else ((157,38,17),(160,45,21))
 near=[(n,w,t[m]) for n,w,t in fx for m in [((w[t].max(1)>lo).all(1)&(w[t].min(1)<hi).all(1))] if m.any()];S,N=tree(near)
 for z in Z:
  e[p]=float(z);e.update_tag();bpy.context.view_layer.update()
  for o in L:
   B=BVHTree.FromPolygons(verts(o).tolist(),tris(o).tolist(),all_triangles=True)
   for i in {N[j] for _,j in B.overlap(S)}:res.setdefault((o.name,i),[]).append(round(float(z),1))
 e[p]=old;e.update_tag();bpy.context.view_layer.update();print(k,'positions',len(Z),'moving meshes',len(L),'contacts with the ship',len(res))
 for q,z in res.items():print('   ',q[0],'x',q[1],z[0],'-',z[-1],len(z))
