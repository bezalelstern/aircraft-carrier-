"""Starboard side and hull fittings."""
def T(P,*xs):return [P.tx(x) for x in xs]
L=Line([(22.4,-36.4),(91,-36.4)],-1)
B=Bay('starboard 24-50',L);catwalk(B,*T(L,22.7,50.3),rafts=T(L,44.8,46.7,48.5),ladders=T(L,30.6),seed=21,dense=1.25,bulwark=[T(L,36.0,40.5)]);B('deck extensions','Buff Deck').prism([(50.4,-36.45),(53.0,-36.45),(53.0,-37.9),(50.4,-37.9)],ZF-.06,ZF+.02);B('platform plates','Haze Gray Hull').prism([(50.3,-36.3),(53.1,-36.3),(53.1,-38.0),(50.3,-38.0)],ZF-.3,ZF-.06);B.done()
B=Bay('starboard 69-91',L);catwalk(B,*T(L,69.4,90.9),rafts=T(L,75.1,77.0,78.9,80.8,83.9,85.7,87.5,89.3),ladders=T(L,81.9),seed=22,dense=1.1);B.done()
L=Line([(117,-36.4),(166.7,-36.4)],-1);B=Bay('starboard 117-167',L)
catwalk(B,.1,L.L-.1,rafts=T(L,127.3,129.1,130.9,132.7,142.5,144.3,148.7,151.0,158.6,160.4),ladders=T(L,138.6),seed=23,dense=1.15,bulwark=[T(L,119.0,120.6),T(L,133.8,137.4)])
bottles(B,*T(L,153.0,156.0));platform(B,[(145.9,38.1),(145.9,39.3),(147.2,39.3),(147.2,38.1)],ZF,-1,knees=[(146.5,39.2,2.0)],skip=(3,));B.done()
L=Line([(192.7,-36.4),(238.7,-36.4),(250.6,-26.0)],-1);B=Bay('starboard 193-251',L)
t2=T(L,238.7)[0];catwalk(B,.1,t2,rafts=T(L,209.7,211.5,218.5),ladders=T(L,203.2,215.2),seed=24,dense=1.2,bulwark=[T(L,196.0,201.0)])
catwalk(B,t2,L.L-.3,seed=25,dense=1.1)
for a,b in((212.0,214.2),(225.0,229.4),(232.4,236.6)):bottles(B,*T(L,a,b))
platform(B,[(206.1,38.1),(206.1,40.2),(207.4,40.2),(207.4,38.1)],ZF,-1,knees=[(206.7,40.0,2.4)],skip=(3,))
# eight covered raft stowages on the raked edge
Q=B.p;B.p=R_=Line([(239.6,-37.2),(246.6,-31.1)],-1)
c=[tuple(R_.P(0,-.9,0)[:2]),tuple(R_.P(0,1.5,0)[:2]),tuple(R_.P(R_.L,1.5,0)[:2]),tuple(R_.P(R_.L,-.9,0)[:2])];platform(B,[(x,-y) for x,y in c],17.55,-1,skip=(3,),knees=[(241.0,37.2,2.6),(243.4,35.2,2.6),(245.6,33.2,2.6)])
for i in range(8):t=.55+i*(R_.L-1.1)/7;B('covered stowage','White Gear').box(R_.P(t,.72,18.10),(1.02,1.35,1.05),(*R_.at(t)[1],0),(*R_.at(t)[2],0));B('covered stowage frames','Gear Gray').box(R_.P(t,.72,17.60),(1.08,1.40,.10),(*R_.at(t)[1],0),(*R_.at(t)[2],0))
B.p=Q;B.done()
# hull fittings: discharge hoods, mooring lips, plating seams
hb=bmesh.new();hb.from_mesh(bpy.data.objects['Hull • topsides and flared bow'].data);hb.transform(bpy.data.objects['Hull • topsides and flared bow'].matrix_world);HU=BVHTree.FromBMesh(hb);hb.free();B=Bay('hull',None);random.seed(781)
def hp(x,s,z):
 h=HU.ray_cast(Vector((x,s*60,z)),Vector((0,-s,0)));return (np.array(h[0]),np.array(h[1])) if h[0] and h[1].y*s>.25 else (None,None)
def busy(x,s,z,r=2.2):
 return False
for s in(-1,1):
 for x in list(np.arange(24,300,26)):
  x+=random.uniform(-4,4)
  p,n=hp(x,s,5.0+random.uniform(-.4,.5))
  if p is not None:t=np.array([1,0,0]);B('discharge hoods','Haze Gray Hull').box(p+n*.10,(.62,.36,.40),t,n*[1,1,0]/np.linalg.norm(n*[1,1,0]));B('discharge openings','Dark Interior').box(p+n*.10+[0,0,-.22],(.46,.26,.08),t,n*[1,1,0]/np.linalg.norm(n*[1,1,0]))
 for x in np.arange(30,316,11.):
  p,n=hp(x+random.uniform(-3,3),s,random.choice((3.4,3.9,6.1)))
  if p is not None:B('drain pipes','Dark Interior').lathe(p-n*.1,p+n*.05,[(0,.13),(.15,.13)],10,False)
 # seams follow the hull surface
 for z in(4.05,6.05,8.6,11.2):
  L_=[]
  for x in np.arange(20,322,3.):
   p,n=hp(x,s,z)
   if p is None:
    if len(L_)>2:B('plating seams','Haze Gray Hull').loops([[q+m*.008+[0,0,.02],q+m*.008-[0,0,.02],q-m*.05-[0,0,.02],q-m*.05+[0,0,.02]] for q,m in L_])
    L_=[]
   else:L_.append((p,n))
  if len(L_)>2:B('plating seams','Haze Gray Hull').loops([[q+m*.008+[0,0,.02],q+m*.008-[0,0,.02],q-m*.05-[0,0,.02],q-m*.05+[0,0,.02]] for q,m in L_])
 for x in np.arange(26,318,12.2):
  L_=[(p,n) for p,n in(hp(x,s,z) for z in np.linspace(2.5,9.5,8)) if p is not None]
  if len(L_)>3:B('plating seams','Haze Gray Hull').loops([[q+m*.008+[.02,0,0],q+m*.008-[.02,0,0],q-m*.05-[.02,0,0],q-m*.05+[.02,0,0]] for q,m in L_])
B.done()
