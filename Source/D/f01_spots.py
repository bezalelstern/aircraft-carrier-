# Helicopter spot markings, from overhead photo 7694421. exec inside f01.py. Spots 3 to 6 are read in the photo.
# The after spot is there too, but an aircraft hides its number: 7 is an inference. Spacing 28.85 m.
from shapely.geometry import Polygon,LineString,Point,box as sbox
from shapely.ops import unary_union
from shapely.geometry.polygon import orient
from shapely import constrained_delaunay_triangles as cdt
sheet=bpy.data.objects['Web | deck sheet'];SPOT=[(65.75,29.75,22.6,36.55,'7',.75),(124.50,28.47,20.4,36.15,'6',.94),(153.32,28.47,20.4,36.15,'5',.94),(182.20,28.47,21.95,36.9,'4',.94),(211.55,36.50,23.0,41.2,'3',.94)];ST_=.20
def ring(x0,x1,y0,y1):a=sbox(x0,y0,x1,y1);return a.difference(sbox(x0+ST_,y0+ST_,x1-ST_,y1-ST_))
GL={'3':[[(0,1),(.75,1),(1,.88),(1,.62),(.85,.5),(.35,.5)],[(.85,.5),(1,.38),(1,.12),(.75,0),(0,0)]],'4':[[(.72,0),(.72,1),(0,.33),(1,.33)]],'5':[[(1,1),(0,1),(0,.56),(.75,.56),(1,.42),(1,.14),(.75,0),(0,0)]],
'6':[[(1,1),(.25,1),(0,.86),(0,.14),(.25,0),(.75,0),(1,.14),(1,.42),(.75,.56),(0,.56)]],'7':[[(0,1),(1,1),(.35,0)]]}
def glyph(c,xc,yc,w=1.2,h=1.45,s=.26):
 P=[LineString([(xc-h/2+s/2+v*(h-s),yc+w/2-s/2-u_*(w-s)) for u_,v in L]).buffer(s/2,cap_style=2,join_style=2) for L in GL[c]];return unary_union(P)
new=[]
for x,y,y0,y1,c,w in SPOT:
 new+=[ring(x-.44,x+.44,y0,y1),ring(x+.24,x+7.95,y-w/2,y+w/2).difference(sbox(x-.44,y0,x+.44,y1)),ring(x+13.25,x+19.8,y-w/2,y+w/2),glyph(c,x+10.6,y)]
 if c in'57':new+=[ring(x-2.05,x-1.3,y+s_*1.36-.38,y+s_*1.36+.38) for s_ in(-1,1)]
# ---- remove the old lines, boxes and numbers. They stood 1.5 m too far to starboard and had another shape
def isl(bm):
 seen=set();R=[]
 for f in bm.faces:
  if f in seen:continue
  st=[f];q=[]
  while st:
   g=st.pop()
   if g in seen:continue
   seen.add(g);q.append(g);st+=[h for e in g.edges for h in e.link_faces if h not in seen]
  R.append(q)
 return R
OLD=[]
for nm in('Deck paint | grey | deck','Deck paint | white | deck','Deck paint | white | joint fill'):
 o=bpy.data.objects[nm];solo(o);bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);dead=[];kn=0
 for q in isl(bm):
  p=np.array([v.co[:2] for f in q for v in f.verts]);a,b=p.min(0),p.max(0)
  row=113.9<a[0] and b[0]<206 and a[1]>26.2 and b[1]<27.75 and 'joint' not in nm;crs=b[0]-a[0]<.36 and any(abs((a[0]+b[0])/2-x)<.2 for x in(124.0,153.07,182.14,211.21)) and a[1]>20.5 and b[1]<36 and 'grey' in nm
  dsh=84<a[0] and b[0]<103 and 32.2<a[1] and b[1]<32.8
  if row or crs or dsh:dead+=q;kn+=1;OLD+=[Polygon([v.co[:2] for v in f.verts]) for f in q if abs(f.normal.z)>.7 and f.calc_center_median().z>20.005]
 bmesh.ops.delete(bm,geom=list({v for f in dead for v in f.verts}),context='VERTS');bm.transform(o.matrix_world.inverted());bm.to_mesh(o.data);o.data.update();bm.free();print('spot marks removed',nm,kn)
OLD=unary_union([p.buffer(.004,join_style=2) for p in OLD if p.is_valid])
# ---- keep the new paint off everything that already stands on the deck there
R_=(60,19.5,233,43);BL=[]
for o in visible():
 if o==sheet or o.name.startswith(('Deck •','Rings','Sockets','Spiders','Port aft')) or col(o).name[:2] in('52',):continue
 w=verts(o)
 if w[:,2].max()<20.0 or w[:,2].min()>20.6 or w[:,0].max()<R_[0] or w[:,0].min()>R_[2] or w[:,1].max()<R_[1] or w[:,1].min()>R_[3]:continue
 for f in o.data.polygons:
  q=w[list(f.vertices)]
  if q[:,2].max()>19.99 and q[:,0].max()>R_[0] and q[:,0].min()<R_[2] and q[:,1].max()>R_[1] and q[:,1].min()<R_[3]:
   g=Polygon(q[:,:2])
   if g.area>1e-5:BL.append(g.buffer(0))
BL=unary_union([g.buffer(.02,join_style=2) for g in BL]);U=unary_union(new).difference(BL)
o=bpy.data.objects['Deck • asymmetric perimeter'];w=verts(o);dk=unary_union([Polygon(w[list(f.vertices)][:,:2]).buffer(.001) for ob in(o,bpy.data.objects.get('Port aft')) if ob for w in[verts(ob)] for f in ob.data.polygons if w[list(f.vertices)][:,2].min()>19.98]);U=U.intersection(dk.buffer(-.12));w=verts(bpy.data.objects['Port aft']);lf=unary_union([Polygon(w[list(f.vertices)][:,:2]).buffer(.001) for f in bpy.data.objects['Port aft'].data.polygons if w[list(f.vertices)][:,2].min()>19.98]);U=unary_union([U.intersection(lf.buffer(-.12)),U.difference(lf.buffer(.12))])
U=[g.simplify(.004) for g in getattr(U,'geoms',[U]) if g.area>.03];LB={0:MB(),1:MB()};prep=lf.buffer(.05)
for g in U:
 k={};v=[];f=[];T_=[t for t in cdt(g).geoms if t.area>1e-7];key=lambda p:(round(p[0],5),round(p[1],5))
 for t in T_:
  c=[key(p) for p in orient(t).exterior.coords[:-1]]
  for p in c:
   if p not in k:k[p]=len(v)//2;v+=[(*p,20.018),(*p,19.985)]
  f+=[tuple(2*k[p] for p in c),tuple(2*k[p]+1 for p in c[::-1])]
 for r in[orient(g).exterior]+list(orient(g).interiors):
  c=[key(p) for p in r.coords[:-1]];f+=[(2*k[a]+1,2*k[b]+1,2*k[b],2*k[a]) for a,b in zip(c,c[1:]+c[:1])]
 LB[int(prep.contains(g.representative_point()))].add(v,f)
GRP='47   D08 | merged deck markings';so=LB[0].make('Deck paint | helicopter spots','Marking White Worn');sl=LB[1].make('Deck paint | helicopter spot | Port aft','Marking White Worn');rl=bpy.data.objects['RIG | Lift_PortAft'];sl['rig_id']='Lift_PortAft';mw=sl.matrix_world.copy();sl.parent=rl;sl.matrix_parent_inverse=rl.matrix_world.inverted();sl.matrix_world=mw;GRP='55   F01 | hull fittings'
fl=json.loads(sheet['flattened']);fl+=[so.name,sl.name];sheet['flattened']=json.dumps(fl)
# ---- same change in the flat deck sheet of the web export
cols=json.loads(sheet['colours']);bm=bmesh.new();bm.from_mesh(sheet.data);bm.transform(sheet.matrix_world);lab=bm.faces.layers.int['label'];PA=[i for i,c in enumerate(cols) if c[0]=='paint']+[-1]
bb=lambda f:(min(v.co.x for v in f.verts),min(v.co.y for v in f.verts),max(v.co.x for v in f.verts),max(v.co.y for v in f.verts));W_={};nk=nn=0
for f in bm.faces:
 b=bb(f)
 if b[2]>R_[0] and b[0]<R_[2] and b[3]>R_[1] and b[1]<R_[3]:W_[f]=b
from shapely import prepare,contains_xy
prepare(OLD)
for f in W_:
 c=f.calc_center_median()
 if f[lab] in(0,1) and contains_xy(OLD,c.x,c.y):f[lab]=-1;nk+=1
def near(q,g):x0,y0=q.min(0)-g;x1,y1=q.max(0)+g;return [f for f,b in W_.items() if b[0]<x1 and b[2]>x0 and b[1]<y1 and b[3]>y0]
EG={}
for g in U:                                                                  # cut along the outline only
 for r in[g.exterior]+list(g.interiors):
  c=np.array(r.coords)
  for a,b in zip(c,c[1:]):
   if np.linalg.norm(b-a)<.004:continue
   e=(b-a)/np.linalg.norm(b-a);q=np.array([a,b]);f=[x for x in near(q,.003) if max((v.co.x-a[0])*e[1]-(v.co.y-a[1])*e[0] for v in x.verts)>1e-4 and min((v.co.x-a[0])*e[1]-(v.co.y-a[1])*e[0] for v in x.verts)<-1e-4]
   if not f:continue
   r_=bmesh.ops.bisect_plane(bm,geom=list({v for x in f for v in x.verts})+list({y for x in f for y in x.edges})+f,plane_co=(*a,20),plane_no=(e[1],-e[0],0),dist=1e-5)
   for x in set(f)|{x for x in r_['geom'] if isinstance(x,bmesh.types.BMFace)}:W_[x]=bb(x)
UU=unary_union(U);prepare(UU)
for f in W_:
 if f[lab] in PA:
  c=f.calc_center_median()
  if contains_xy(UU,c.x,c.y):f[lab]=0;nn+=1
bmesh.ops.triangulate(bm,faces=[x for x in bm.faces if len(x.verts)>3]);bm.transform(sheet.matrix_world.inverted());bm.to_mesh(sheet.data);bm.free();print('spots',len(U),'pieces, area',round(UU.area,1),'| sheet cleared',nk,'white',nn,'faces',len(sheet.data.polygons))
