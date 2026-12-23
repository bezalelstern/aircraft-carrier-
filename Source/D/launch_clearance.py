"""Move every blast deflector and shuttle through its range and list the fixed parts it touches."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
from collections import Counter
def tris(o):
 o.data.calc_loop_triangles();return np.array([x.vertices[:] for x in o.data.loop_triangles])
E={o['rig_id']:o for o in sc.objects if o.name.startswith('RIG | ')};mv={};fx=[]
for o in visible():
 if o.name=='Web | deck sheet':continue
 r=o.get('rig_id')
 if r and re.match('JBD|Shuttle',r):mv.setdefault(re.sub('_(Crank|Strut)$','',r),[]).append(o)
 else:fx.append((o.name,verts(o),tris(o)))
def tree(L):
 V=[];F=[];N=[]
 for n,w,t in L:k=len(V);V+=w.tolist();F+=(t+k).tolist();N+=[n]*len(t)
 return BVHTree.FromPolygons(V,F,all_triangles=True),N
for k,L in sorted(mv.items()):
 e=E[k];p='angle_deg' if 'JBD' in k else 'stroke_m';mx=50 if 'JBD' in k else 103.6;Z=np.linspace(0,mx,26 if 'JBD' in k else 105);res={};self_={}
 e[p]=0.;e.update_tag();bpy.context.view_layer.update();a=np.concatenate([verts(o) for o in L]);lo,hi=a.min(0)-1,a.max(0)+[1 if 'JBD' in k else 106,12 if 'Sh' in k else 1,5]
 near=[(n,w,t[m]) for n,w,t in fx for m in [((w[t].max(1)>lo).all(1)&(w[t].min(1)<hi).all(1))] if m.any()];S,N=tree(near)
 for z in Z:
  e[p]=float(z);e.update_tag();bpy.context.view_layer.update()
  T=[(o.name,verts(o),tris(o)) for o in L]
  for n,w,t in T:
   B=BVHTree.FromPolygons(w.tolist(),t.tolist(),all_triangles=True)
   for i in {N[j] for _,j in B.overlap(S)}:res.setdefault((n,i),[]).append(round(float(z),1))
  if 'JBD' in k:
   G={g:tree([q for q,o in zip(T,L) if o['rig_id']==k+g]) for g in('','_Crank','_Strut')}
   for x,y in(('','_Crank'),('','_Strut')):
    for a_,b_ in {(G[x][1][i],G[y][1][j]) for i,j in G[x][0].overlap(G[y][0])}:self_.setdefault((a_,b_),[]).append(round(float(z),1))
 e[p]=0.;e.update_tag();bpy.context.view_layer.update();print(k,'positions',len(Z),'moving meshes',len(L),'contacts with the ship',len(res))
 for q,z in res.items():print('   ',q[0],'x',q[1],z[0],'-',z[-1],len(z))
 for q,z in self_.items():print('    own parts',q[0],'x',q[1],z[0],'-',z[-1],len(z))
