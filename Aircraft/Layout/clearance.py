"""Both layouts against the current ship, its deck equipment and each other.
python clearance.py SHIP.blend PARKED.blend CATAPULT.blend AIRWING.blend   (F/A-18F files from its versions.py, AIRWING is AirWing-W01.blend)
Everything below 0.12 m counts as deck contact: tires, chocks, tie-downs."""
import bpy,sys,json,math,numpy as np
from pathlib import Path
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
ship,parked,cat,wing=[str(Path(p).resolve()) for p in sys.argv[1:5]];L=json.load(open(Path(__file__).resolve().parent/'Placement.json'))
bpy.ops.wm.open_mainfile(filepath=ship,use_scripts=False)
vis=set()
def walk(c):
 if not c.hide_render:
  vis.update(o for o in c.objects if o.type=='MESH' and not o.hide_render)
  for k in c.children:walk(k)
walk(bpy.context.scene.collection);dg=bpy.context.evaluated_depsgraph_get();S=[]
for o in vis:
 e=o.evaluated_get(dg);m=e.to_mesh();m.calc_loop_triangles();n=len(m.vertices)
 if not n or not len(m.loop_triangles):continue
 v=np.empty(n*3,'f');m.vertices.foreach_get('co',v);M=np.array(o.matrix_world);v=v.reshape(-1,3)@M[:3,:3].T+M[:3,3]
 if v[:,2].max()<19.5:continue
 t=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',t);S.append((o.name,v,t.reshape(-1,3),v.min(0),v.max(0)))
print('ship and equipment meshes at deck level',len(S))
def jet(path,key='F18F_Medium'):
 with bpy.data.libraries.load(path) as(a,b):b.objects=[n for n in a.objects if n.startswith(key)]
 V,T,k=[],[],0
 for o in b.objects:
  o.data.calc_loop_triangles();v=np.array([q.co[:] for q in o.data.vertices]);t=np.array([q.vertices[:] for q in o.data.loop_triangles]);V.append(v);T.append(t+k);k+=len(v)
 return np.concatenate(V),np.concatenate(T)
J={'folded':jet(parked),'spread':jet(cat)}
TYPES={(p['type'],p['pose']) for n in L['layouts'] for p in L['air_wing'][n].values()}
for t in TYPES:J['_'.join(t)]=jet(wing,'_'.join(t)+'_near')
# Wheels in local axes: two main wheels and the nose or tail wheel
WHEELS={'F18F':((0,1.6),(0,-1.6),(5.8,.2)),'E2D':((0,2.95),(0,-2.95),(6.95,.2)),'MH60R':((0,1.33),(0,-1.33),(-4.83,.15)),'MH60S':((0,1.33),(0,-1.33),(-8.83,0))}
def kind(p):return p['type']+'_'+p['pose'] if 'type' in p else p.get('wings','folded')
def place(k,p):
 v,t=J[kind(p)];a=math.radians(p['heading']);R=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1]]);w=v@R.T+[p['x'],p['y'],20];return w,t[(w[t][:,:,2]>20.12).any(1)]
def tree(v,t):
 u,i=np.unique(t,return_inverse=True);return BVHTree.FromPolygons(v[u].tolist(),i.reshape(-1,3).tolist(),all_triangles=True)
C={}
def ship_tree(i):
 if i not in C:C[i]=tree(S[i][1],S[i][2])
 return C[i]
deck=[i for i,s in enumerate(S) if s[4][2]<20.2 and s[4][0]-s[3][0]>40 and s[4][2]>19.9]
bad=0
for name,base in L['layouts'].items():
 P=dict(base);P.update(L['active_in_B'] if name=='B' else {});P.update(L['air_wing'][name]);B={}
 for k,p in P.items():
  v,t=place(k,p);b=tree(v,t);lo,hi=v[t].min((0,1)),v[t].max((0,1));B[k]=(b,lo,hi,v)
  hit=[S[i][0] for i in range(len(S)) if (np.minimum(hi,S[i][4])-np.maximum(lo,S[i][3])>0).all() and S[i][4][2]>20.12 and b.overlap(ship_tree(i))]
  if p.get('wings')=='spread':print(name,k,'launch bar on the shuttle:',any('shuttle' in h for h in hit));hit=[h for h in hit if 'shuttle' not in h]
  if hit:bad+=len(hit);print(name,k,'touches',hit[:6])
  a=math.radians(p['heading']);c,s=math.cos(a),math.sin(a);H=[]
  for x,y in WHEELS[p.get('type','F18F')]:
   q=Vector((p['x']+x*c-y*s,p['y']+x*s+y*c,20.5));z=[ship_tree(i).ray_cast(q,Vector((0,0,-1)),2)[0] for i in range(len(S)) if S[i][3][0]<q.x<S[i][4][0] and S[i][3][1]<q.y<S[i][4][1]];z=[w.z for w in z if w]
   H.append(max(z)-20 if z else None)
  if any(h is None or abs(h)>.06 for h in H):print(name,k,'wheel support',[None if h is None else round(h,3) for h in H]);bad+=1
 K=list(B);near=[]
 for i,k in enumerate(K):
  for q in K[:i]:
   a,b=B[k],B[q];g=np.maximum(a[1],b[1])-np.minimum(a[2],b[2])
   if g.max()>1.5:continue
   if a[0].overlap(b[0]):bad+=1;print(name,k,'touches',q)
   else:
    d=min(min(b[0].find_nearest(Vector(w))[3] for w in a[3][::7]),min(a[0].find_nearest(Vector(w))[3] for w in b[3][::7]));near.append((round(d,2),k,q))
 near.sort();print('Layout',name,len(P),'aircraft. Closest pairs, m:',near[:4])
print('problems',bad)
