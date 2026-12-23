"""Deck equipment against the ship and against itself. Wheels may touch the deck only."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
from collections import defaultdict
G=defaultdict(list);S=[]
for o in visible():
 w=verts(o);(G[o['rig_id']] if col(o).name[:2]=='52' else S).append((o,w.min(0),w.max(0)))
def tree(o):
 bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);t=BVHTree.FromBMesh(bm);bm.free();return t
C={};T=lambda o:C.setdefault(o.name,None) or C.__setitem__(o.name,tree(o)) or C[o.name]
bad=[];con=defaultdict(set);gap={}
for k,L in sorted(G.items()):
 for o,a,b in L:
  for s,c,d in S:
   if (np.minimum(b,d)-np.maximum(a,c)>0).all() and T(o).overlap(T(s)):
    if ('wheel' in o.name or 'chains' in o.name) and d[2]<20.06:con[k].add(o.name.split(' | ')[1][:8])
    else:bad.append((o.name,s.name))
K=sorted(G)
for i,k in enumerate(K):
 for q in K[:i]:
  lo=[np.min([x[1] for x in G[z]],0) for z in(k,q)];hi=[np.max([x[2] for x in G[z]],0) for z in(k,q)]
  if (np.minimum(*hi)-np.maximum(*lo)<-.3).any():continue
  for o,a,b in G[k]:
   for s,c,d in G[q]:
    if (np.minimum(b,d)-np.maximum(a,c)>0).all() and T(o).overlap(T(s)):bad.append((o.name,s.name))
print('tractors',len(G),'touching the ship or each other:',len(bad),bad[:20])
for k in K:print(k,'deck contact:',sorted(con[k]),'lowest point %.3f'%(min(x[1][2] for x in G[k])-20))
