import bpy,bmesh,math,numpy as np,json,hashlib,sys,re
from pathlib import Path
from mathutils import Vector,Matrix
HERE=Path(__file__).resolve().parent if '__file__' in globals() else Path('.')
sc=bpy.context.scene
root=Vector((77.2,-26.25,20));RN=np.array(root)
exec((HERE/'helper').read_text())
palette={'A':(.47,.53,.58),'B':(.32,.38,.44),'C':(.61,.66,.70),'D':(.167,.211,.249),'G':(.048,.08,.108),'K':(.065,.081,.097),'W':(.8,.84,.86),'S':(.25,.30,.35),'R':(.6,.085,.045),'Y':(.84,.5,.13),'H':(.49,.56,.62),'N':(.028,.030,.033),'U':(.33,.06,.045),'I':(.93,.92,.87)}
def group(label):
 for g in sc.collection.children:
  if g.name[:2]==label[:2] and g.name==label:return g
 g=bpy.data.collections.new(label);sc.collection.children.link(g);return g
def hidden(label):
 g=group(label);g.hide_render=g.hide_viewport=True;return g
def col(o):return o.users_collection[0]
def visible():return [o for o in sc.objects if o.type=='MESH' and not o.hide_render and not col(o).hide_render]
def base(o):return re.sub(r'\.\d{3}$','',o.name)
def verts(o):
 n=len(o.data.vertices);a=np.empty(n*3,'f');o.data.vertices.foreach_get('co',a);m=np.array(o.matrix_world);return a.reshape(-1,3)@m[:3,:3].T+m[:3,3]
def setverts(o,w):
 """write world positions back; keep the object origin at the mesh centre"""
 assert o.parent is None,o.name
 c=w.mean(0);o.matrix_world=Matrix.Translation(Vector(c));o.data.vertices.foreach_set('co',(w-c).astype('f').ravel());o.data.update()
def solo(o):
 if o.data.users>1:o.data=o.data.copy()
def retire(o,arch):
 for c in list(o.users_collection):c.objects.unlink(o)
 arch.objects.link(o)
def sig(o):
 d=hashlib.sha256();d.update(np.round(np.array(o.matrix_world),5).tobytes())
 if o.type=='MESH':d.update(np.round(verts(o),4).tobytes());d.update(np.array(o.color).tobytes())
 return d.hexdigest()
OFF=root;C='40'
def finish(o,c):o.location+=OFF;o.color=(*palette[c],1);return o
def pt(a,z):return Vector((*a,z))
def box(n,x,y,h,l,w,t,c='A'):return finish(B(n,(x,y,h+t*.5),(l,w,t),C),c)
def beam(n,a,b,r,c='A',k=8):return finish(tube(n,a,b,r,C,k),c)
def slab(n,p,h,t,c='A'):return finish(extr(n,p,h,h+t,2,C),c)
def loft(n,levels,c='A',smooth=False):
 k=len(levels[0][0]);v=[(x,y,h) for p,h in levels for x,y in p];f=[list(range(k))[::-1],list(range(len(v)-k,len(v)))]
 for j in range(len(levels)-1):
  for i in range(k):
   a=j*k+i;b=j*k+(i+1)%k;f.append((a,b,b+k,a+k))
 o=finish(make(n,v,f,C),c)
 if smooth:
  for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
 return o
def spin(n,x,y,h,p,c='A',k=28):return loft(n,[([(x+r*math.cos(i*2*math.pi/k),y+r*math.sin(i*2*math.pi/k)) for i in range(k)],h+z) for z,r in p],c,True)
def bar(n,a,b,w,t,c='A',up=(0,0,1)):
 a=Vector(a);b=Vector(b);d=(b-a).normalized();side=d.cross(Vector(up)).normalized()*w*.5;zz=side.cross(d).normalized()*t*.5
 v=[p+side*i+zz*j for p in [a,b] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 return finish(make(n,v,[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],C),c)
def hull(n,v,f,c='A'):return finish(make(n,[tuple(q) for q in v],f,C),c)
def edges(p):return list(zip(p,p[1:]+p[:1]))
def railings(n,path,h,H=.93,closed=True,step=1.48):
 for a,b in (edges(path) if closed else list(zip(path,path[1:]))):
  m=math.ceil(math.dist(a,b)/step)
  for i in range(m):
   xy=Vector(a).lerp(Vector(b),i/m);beam(n+' post',pt(xy,h-.041),pt(xy,h+H),.037,'B',6)
  for j in [.45,1]:beam(n+' rail',pt(a,h+H*j),pt(b,h+H*j),.034 if j==1 else .025,'C',6)
  bar(n+' toe',pt(a,h+.064),pt(b,h+.064),.069,.145,'B')
 if not closed:beam(n+' post',pt(b,h-.04),pt(b,h+H),.039,'B',6)
def oriented(n,c,R,U,N,w,h,d0,d1,col_):
 """box frame-aligned panel at centre c"""
 v=[Vector(c)+Vector(R)*x*w/2+Vector(U)*y*h/2+Vector(N)*q for q in (d0,d1) for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 return finish(make(n,v,[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],C),col_)
def add_cameras():
 cams=json.load(open(HERE/'cameras.json'));g=group('39   D00 | solved reference cameras')
 for n,c in cams.items():
  if 'Photo | '+n in bpy.data.objects:continue
  d=bpy.data.cameras.new('Photo | '+n);o=bpy.data.objects.new('Photo | '+n,d);g.objects.link(o)
  R=np.array(c['R']);M=np.eye(4);M[:3,:3]=R.T@np.diag([1,-1,-1]);M[:3,3]=c['C'];o.matrix_world=Matrix(M.tolist())
  d.sensor_fit='HORIZONTAL';d.sensor_width=36;d.lens=c['f']*36/c['w'];d.clip_start=5;d.clip_end=60000;d.display_size=4
  o['Reference']=c['photo'];o['Width']=c['w'];o['Height']=c['h']
  im=bpy.data.images.new(c['photo'],8,8) if 0 else None
  p=(HERE/'../References'/c['photo']).resolve();img=bpy.data.images.load(str(p),check_existing=True);img.filepath='//../References/'+c['photo']
  d.show_background_images=True;b=d.background_images.new();b.image=img;b.alpha=.5;b.display_depth='FRONT'
def save(tag,rev):
 sc['Pass']=tag;sc['Revision']=tag+' | '+rev;bpy.context.preferences.filepaths.save_version=0;bpy.context.view_layer.update()
 bpy.ops.wm.save_as_mainfile(filepath=str((HERE/('../Models/Ford-%s.blend'%tag)).resolve()),compress=True)
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
def repair(cols=None):
 """turn faces outward where a map folded a small bar"""
 n=0
 for o in visible():
  if cols and col(o).name[:2] not in cols:continue
  bm=bmesh.new();bm.from_mesh(o.data)
  if bm.calc_volume(signed=True)<=0:
   solo(o);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
   if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=list(bm.faces))
   bm.to_mesh(o.data);n+=1
  bm.free()
 return n
def reseat(cols,maxgap=.45,rounds=3,skip=()):
 """move small loose parts onto the nearest connected surface. Returns moved and still-loose names."""
 moved=set()
 for r in range(rounds):
  bpy.context.view_layer.update();vis=visible();T=[];A=[];B_=[];V=[]
  for o in vis:
   bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);v=np.array([q.co[:] for q in bm.verts]);bmesh.ops.triangulate(bm,faces=list(bm.faces))
   T.append(BVHTree.FromBMesh(bm,epsilon=.003));A.append(v.min(0));B_.append(v.max(0));V.append(v);bm.free()
  A=np.array(A);B_=np.array(B_);P=list(range(len(vis)))
  def rt(i):
   while P[i]!=i:P[i]=P[P[i]];i=P[i]
   return i
  for i in range(len(vis)):
   for j in np.where((np.minimum(B_[:i],B_[i])-np.maximum(A[:i],A[i])>=-.004).all(axis=1))[0]:
    if rt(i)!=rt(j) and T[i].overlap(T[j]):P[rt(i)]=rt(j)
  from collections import Counter
  c=Counter(map(rt,range(len(vis))));m=max(c,key=c.get);groups={}
  for i in range(len(vis)):
   if rt(i)!=m:groups.setdefault(rt(i),[]).append(i)
  todo=[g for g in groups.values() if all(col(vis[i]).name[:2] in cols for i in g)]
  if not todo:return moved,[]
  main=[i for i in range(len(vis)) if rt(i)==m];n=0
  for g in todo:
   lo=A[g].min(0)-maxgap;hi=B_[g].max(0)+maxgap;near=[i for i in main if (B_[i]>=lo).all() and (A[i]<=hi).all()]
   best=None
   for i in near:
    for k in g:
     for p in V[k][::max(1,len(V[k])//60)]:
      h=T[i].find_nearest(Vector(p),maxgap)
      if h[0] is not None and (best is None or h[3]<best[0]):best=(h[3],np.array(h[0])-p)
   if best is None:continue
   d=best[1];L=np.linalg.norm(d);d=d*(1+.012/max(L,1e-4)) if L>1e-4 else np.array([0,0,-.012])
   for k in g:solo(vis[k]);setverts(vis[k],V[k]+d);moved.add(vis[k].name)
   n+=1
  if not n:break
 return moved,[vis[g[0]].name for g in todo]
