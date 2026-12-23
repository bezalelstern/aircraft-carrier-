"""Merged-mesh builder and gallery fittings for D18."""
class MB:
 def __init__(s):s.v=[];s.f=[];s.sm=[]
 def add(s,v,f,sm=False):k=len(s.v);s.v+=[tuple(map(float,q)) for q in v];s.f+=[tuple(k+i for i in g) for g in f];s.sm+=[sm if isinstance(sm,bool) else sm[i] for i in range(len(f))]
 def loops(s,L,sm=False):
  k=len(L[0]);v=[p for l in L for p in l];f=[tuple(range(k)),tuple(range(len(v)-k,len(v)))];q=[False,False]
  for j in range(len(L)-1):f+=[(j*k+i,j*k+(i+1)%k,(j+1)*k+(i+1)%k,(j+1)*k+i) for i in range(k)];q+=[sm]*k
  s.add(v,f,q)
 def box(s,c,d,t=(1,0,0),n=(0,1,0)):
  c=np.array(c,float);t=np.array([*t,0][:3],float);n=np.array([*n,0][:3],float)
  if abs(t@n)>1e-6:n=np.array([-t[1],t[0],0])
  u=np.array([0,0,1.]);s.loops([[c+t*a*d[0]/2+n*b*d[1]/2+u*e*d[2]/2 for a,b in((-1,-1),(1,-1),(1,1),(-1,1))] for e in(-1,1)])
 def obox(s,a,b,w,h):   # bar between two points
  a,b=Vector(a),Vector(b);d=(b-a).normalized();r=d.cross(Vector((0,0,1)));r=r.normalized() if r.length>.05 else Vector((1,0,0));u=r.cross(d);s.loops([[p+r*i*w/2+u*j*h/2 for i,j in((-1,-1),(1,-1),(1,1),(-1,1))] for p in(a,b)])
 def lathe(s,a,b,prof,k=10,sm=True):
  a,b=Vector(a),Vector(b);d=(b-a).normalized();r=d.orthogonal().normalized();u=d.cross(r);s.loops([[a+d*h+(r*math.cos(i*2*math.pi/k)+u*math.sin(i*2*math.pi/k))*q for i in range(k)] for h,q in prof],sm)
 def tube(s,a,b,r,k=6):L=(Vector(b)-Vector(a)).length;s.lathe(a,b,[(0,r),(L,r)],k,k>6)
 def prism(s,poly,z0,z1,poly1=None):s.loops([[(x,y,z0) for x,y in poly],[(x,y,z1) for x,y in(poly1 or poly)]])
 def make(s,name,mat):
  if not s.v:return
  c=np.mean(s.v,0);me=bpy.data.meshes.new(name);me.from_pydata([tuple(np.array(q)-c) for q in s.v],[],s.f);me.polygons.foreach_set('use_smooth',s.sm);me.update()
  bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);v=bm.calc_volume(signed=True);bad=sum(not e.is_manifold for e in bm.edges);bm.free();assert v>0 and not bad,(name,v,bad)
  if any(s.sm):
   E=me.edges;a=me.attributes.new('sharp_edge','BOOLEAN','EDGE');n=[p.normal.copy() for p in me.polygons];m={}
   for p in me.polygons:
    for e in p.edge_keys:m.setdefault(e,[]).append(p.index)
   a.data.foreach_set('value',[len(m[tuple(sorted(e.vertices))])==2 and n[m[tuple(sorted(e.vertices))][0]].dot(n[m[tuple(sorted(e.vertices))][1]])<.72 for e in E])
  o=bpy.data.objects.new(name,me);o.location=c;group(GRP).objects.link(o);bpy.context.view_layer.update();paint(o,mat);return o
class Line:
 def __init__(s,p,side):s.p=[np.array(q,float) for q in p];s.s=side;s.l=[0]+list(np.cumsum([np.linalg.norm(b-a) for a,b in zip(s.p,s.p[1:])]));s.L=s.l[-1]
 def at(s,t):
  i=min(max(np.searchsorted(s.l,t,'right')-1,0),len(s.p)-2);d=s.p[i+1]-s.p[i];d=d/np.linalg.norm(d);n=np.array([-d[1],d[0]]);n=n if n[1]*s.s>0 or abs(n[1])<1e-6 and n[0]*s.s<0 else -n;return s.p[i]+d*(t-s.l[i]),d,n
 def tx(s,x):   # parameter at a ship x
  for i in range(len(s.p)-1):
   a,b=s.p[i][0],s.p[i+1][0]
   if min(a,b)-1e-6<=x<=max(a,b)+1e-6 and abs(b-a)>1e-6:return s.l[i]+(x-a)/(b-a)*(s.l[i+1]-s.l[i])
  return 0 if abs(x-s.p[0][0])<abs(x-s.p[-1][0]) else s.L
 def P(s,t,d,z):a,_,n=s.at(t);q=a+n*d;return (q[0],q[1],z)
 def off(s,d):   # mitred offset polyline
  R=[]
  for i,q in enumerate(s.p):
   N=[]
   if i:N.append(s.at((s.l[i-1]+s.l[i])/2)[2])
   if i<len(s.p)-1:N.append(s.at((s.l[i]+s.l[i+1])/2)[2])
   m=sum(N)/len(N);R.append(q+m*d/max(np.dot(m,m),.35))
  return R
