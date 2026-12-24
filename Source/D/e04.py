"""E04. Recovery gear. Three arresting wires that pull out to a V, sheave housings measured from the overhead photo, the
barricade with two hinged stanchions in deck recesses, and the optical landing aid rebuilt to face the approach.
Sources: Navy video 725279 (wire pull test, 22 Nov 2019), overhead photo 7694421 (March 2023), photos 7694413 and 38-Forward
(landing aid), barricade photos 8617531 and 8628671 (2024). The pull-out geometry follows Simulation/Web/sim.js."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read());exec(open(HERE_/'gal.py').read())
wd=bpy.data.images.get('Wear_Deck.jpg')   # wear map with the rust and scraped line of wear_e04.py
if wd:
 px=bpy.data.images.load(str((ML.TEX/'Wear_Deck.jpg').resolve()),check_existing=False);px.colorspace_settings.name=wd.colorspace_settings.name;px.pack();wd.user_remap(px);bpy.data.images.remove(wd);px.name='Wear_Deck.jpg';px.filepath='//../Textures/Wear_Deck.jpg'
GRP='54   E04 | recovery gear';group(GRP);arch=hidden('95   E04 | replaced parts');exec(open(HERE_/'rigkit.py').read())
MP=next(p for p in (HERE_/'Motion.json',*(q/'Ford/Data/Motion.json' for q in HERE_.parents)) if p.exists());MO=json.loads(MP.read_text())
CW,RD,ST,HG,GG,DI,RS='White Gear','Deflector Red','Bare Steel','Haze Gray','Gear Gray','Dark Interior','Rusted Steel'
gone=0
for o in visible():
 if col(o).name[:2]=='13' or 'landing aid' in o.name:retire(o,arch);gone+=1
print('retired',gone)
V3=lambda q,z:(float(q[0]),float(q[1]),z);unit=lambda q:np.array(q,float)/np.linalg.norm(q)
# ---- wires. Housing positions read from the overhead photo. Each pair is square to the 9.1 degree landing line
SPAN=np.array([5.30,-33.05]);n_=-unit(SPAN);u=np.array([n_[1],-n_[0]]);OUT=.74;HALF=np.linalg.norm(SPAN)/2-OUT;RUN=105.;PEN=14.6;ZR=20.13
PORT=dict(w1=(58.80,17.85),w2=(70.90,19.90),w3=(83.60,22.25),barricade=(85.55,22.50))
def housing(b,c,inb,out,tongue=True):
 A=lambda z:(c[0],c[1],20+z);L=lambda p,m,a,z,prof,k=36:b(p,m).lathe(A(a),A(z),prof,k);s=np.array([-inb[1],inb[0]]);C=np.array(c)
 L('base',RS,0,.022,[(0,.70),(.016,.70),(.022,.68)]);L('housing',CW,.01,.32,[(0,.655),(.27,.655),(.29,.64),(.31,.60)])
 for r,k in((.55,28),(.27,12)):
  for q_ in range(k):t=2*math.pi*(q_+.5)/k;q=(c[0]+r*math.cos(t),c[1]+r*math.sin(t));b('bolts',DI).lathe((*q,20.30),(*q,20.324),[(0,.024),(.024,.024)],6,False)
 P=lambda d,a,z:V3(C+inb*d+s*a,20+z)   # squared side where the cable enters, with the orange arrow
 b('cable guide',CW).loops([[P(d,a,z) for a,z in((-.36,.012),(.36,.012),(.36,.285),(-.36,.285))] for d in(.10,.70)]);b('cable guide',DI).loops([[P(d,a,z) for a,z in((-.12,.07),(.12,.07),(.12,.20),(-.12,.20))] for d in(.60,.706)])
 for a0 in(-1,1):b('arrows',RD).loops([[P(d,a0*x,z) for d,z in((.32,.225),(.46,.225),(.39,.10))] for x in(.34,.3625)])
 b('cable end','Wire Rope').lathe(V3(C+inb*.58,ZR),V3(C+inb*(OUT+.004),ZR),[(0,.024),(.14,.027),(.164,.018)],8)
 if not tongue:return
 t0=C+out*.62;sd=np.array([-out[1],out[0]])   # steel ramp that carries the aircraft wheels over the pulley
 b('ramp',ST).loops([[V3(t0+out*d-sd*w,20.002),V3(t0+out*d+sd*w,20.002),V3(t0+out*d+sd*w*.9,20+h),V3(t0+out*d-sd*w*.9,20+h)] for d,w,h in((0,.20,.17),(.45,.23,.16),(1.9,.13,.085),(3.1,.02,.014))])
RAMP=False   # the Navy video of 2019 shows steel ramps beside the wire housings. The photo of March 2023 shows none, and paint in their place
ends={}
for k,p in PORT.items():
 p=np.array(p);s=p+SPAN;ends[k]=(p,s);B=Part('Sheave housings %s'%k)
 for c,inb,sg in((p,-n_,1),(s,n_,-1)):housing(B,c,inb,unit(u+n_*sg),RAMP)
 B.done()
XS=RUN*np.linspace(0,1,43)**1.6;LN=np.hypot(HALF,XS)
def child(n,par,loc=(0,0,0)):
 e=pivot(n,EM[par].matrix_world@Vector(loc),par);e.location=loc;e.rotation_euler=(0,0,0);bpy.context.view_layer.update();return e
for i,k in enumerate(('w1','w2','w3'),1):
 p,s=ends[k];p,s=p-n_*OUT,s+n_*OUT;mid=(p+s)/2;nm='Wire_%d'%i;H=pivot(nm+'_Hook',(*mid,ZR));prop(H,'run_m',RUN,'Metres that the hook has pulled the wire along the landing line')
 for a in(0,1):drive(H,'location',a,H,'run_m',[0,RUN],[mid[a],mid[a]+u[a]*RUN])
 M=Part('Wire %d'%i);C=lambda d,z=ZR:V3(mid+n_*d,z)
 q=M('bend','Wire Rope');q.lathe(C(-.12),C(.12),[(0,.026),(.03,.034),(.21,.034),(.24,.026)],10);[ride(o,nm+'_Hook') for o in M.done()]
 for side,c,sg in(('Port',p,-1),('Starboard',s,1)):
  d=n_*sg;e=pivot('%s_%s'%(nm,side),(*c,ZR));a0=math.atan2(d[1],d[0]);e.rotation_euler=(0,0,a0);bpy.context.view_layer.update()
  e1=child('%s_%s_Rope'%(nm,side),'%s_%s'%(nm,side));e2=child('%s_%s_End'%(nm,side),'%s_%s'%(nm,side),(HALF-PEN,0,0))
  drive(e,'rotation_euler',2,H,'run_m',XS,a0+sg*-1*np.arctan2(XS,HALF)*(1 if True else 1));drive(e1,'scale',0,H,'run_m',XS,LN/HALF);drive(e2,'location',0,H,'run_m',XS,LN-PEN)
  W=lambda t,z=ZR:V3(c+d*t,z);M=Part('Wire %d %s'%(i,side.lower()));M('rope','Wire Rope').lathe(W(.0),W(HALF),[(0,.024),(HALF,.024)],8);[ride(o,e1['rig_id']) for o in M.done()]
  M=Part('Wire %d %s'%(i,side.lower()));t=HALF-PEN;M('coupling',GG).lathe(W(t-.34),W(t+.34),[(0,.028),(.05,.050),(.30,.054),(.38,.054),(.63,.050),(.68,.028)],12);[ride(o,e2['rig_id']) for o in M.done()]
 F=Part('Wire %d'%i)   # leaf springs that hold the wire off the deck
 for t in(6.65,-5.45):   # white ticks in photo 7694421, 6.1 m from the centre line on both sides
  P=[(a*.88,.098*(1-abs(a)**2.4)) for a in np.linspace(-1,1,11)]
  F('supports','Wire Spring').loops([[V3(mid+n_*(t+y)+u*x,20+z+h) for y,h in((-.05,.0),(.05,.0),(.05,.007),(-.05,.007))] for x,z in P])
 F.done()
print('wire direction %.2f'%math.degrees(math.atan2(u[1],u[0])),'half %.2f'%HALF,'spacing',[round(float(((ends[k][0]+ends[k][1])/2-(ends['w1'][0]+ends['w1'][1])/2)@u),2) for k in('w2','w3')])
# ---- barricade recesses
HP,HS=np.array([83.68,26.20]),np.array([90.10,-14.15]);m_=unit(HP-HS);a_=np.array([m_[1],-m_[0]]);AX=19.90;TIP=6.95
D=bpy.data.objects['Deck • asymmetric perimeter'];sheet=bpy.data.objects['Web | deck sheet'];KEY0=[(-7.0,-.23),(-1.3,-.42),(-.95,-.78),(.34,-.78),(.34,.92),(-.75,.92),(-1.5,.46),(-7.0,.23)]
def shape(sg):
 """opening seen from above, counter-clockwise. The wide side is outboard on both sides"""
 global KEY,CONV
 KEY=[(a,sg*b) for a,b in KEY0][::sg];k=lambda *i:[(KEY0[x][0],sg*KEY0[x][1]) for x in i][::sg];CONV=[k(0,1,6,7),k(1,2,3,4,5,6)]
def inside(P,q,g=0):
 P=np.asarray(P);r=np.zeros(len(P),bool)
 for c in CONV:
  k=np.ones(len(P),bool);C=np.array([q+a_*s+m_*t for s,t in c])
  for a,b in zip(C,np.roll(C,-1,0)):e=b-a;k&=(e[0]*(P[:,1]-a[1])-e[1]*(P[:,0]-a[0]))/np.linalg.norm(e)>-g
  r|=k
 return r
def islands(bm):
 seen=set()
 for v in bm.verts:
  if v in seen:continue
  st=[v];q=[];seen.add(v)
  while st:
   x=st.pop();q.append(x)
   for e in x.link_edges:
    y=e.other_vert(x)
    if y not in seen:seen.add(y);st.append(y)
  yield q
def clear(q,g=.02):
 "remove tie-downs, dust and paint islands that lie inside the convex outlines in CONV"
 cut_=[]
 for o in visible():
  if o in(D,sheet) or col(o).name[:2] in('52','54'):continue
  w=verts(o)
  if not((w[:,2]>19.98)&(w[:,2]<20.09)&inside(w[:,:2],q,g)).any():continue
  bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);bad=[]
  for isl in islands(bm):
   P=np.array([x.co[:] for x in isl])
   if np.ptp(P[:,:2],axis=0).max()<1.2 and inside(P[:,:2],q,g).any():bad+=isl
  if bad:bmesh.ops.delete(bm,geom=bad,context='VERTS');bm.transform(o.matrix_world.inverted());solo(o);bm.to_mesh(o.data);o.data.update();cut_.append((o.name[:44],len(bad)))
  bm.free()
 return cut_
def recess(q):
 for c in CONV:
  b=MB();b.loops([[V3(q+a_*s+m_*t,z) for s,t in c] for z in(19.42,21)]);me=bpy.data.meshes.new('cut');me.from_pydata(b.v,[],b.f);bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
  k=bpy.data.objects.new('cut',me);sc.collection.objects.link(k);solo(D);md=D.modifiers.new('pit','BOOLEAN');md.object=k;md.operation='DIFFERENCE';md.solver='EXACT';bpy.context.view_layer.objects.active=D;bpy.ops.object.modifier_apply(modifier='pit');bpy.data.objects.remove(k)
 M=sheet.matrix_world;bm=bmesh.new();bm.from_mesh(sheet.data);C=np.array([q+a_*s+m_*t for s,t in KEY]);lo,hi=C.min(0)-.3,C.max(0)+.3
 near=lambda:[f for f in bm.faces if (lambda w:(w.max(0)>lo).all() and (w.min(0)<hi).all())(np.array([(M@v.co)[:2] for v in f.verts]))]
 for c in CONV:
  E=[q+a_*s+m_*t for s,t in c]
  for a,b in zip(E,E[1:]+E[:1]):
   e=b-a;f=near();g=list({v for x in f for v in x.verts})+list({y for x in f for y in x.edges})+f;bmesh.ops.bisect_plane(bm,geom=g,plane_co=M.inverted()@Vector((*a,20)),plane_no=Vector((e[1],-e[0],0)),dist=1e-5)
 f=near();c=np.array([(M@x.calc_center_median())[:2] for x in f]);k=inside(c,q);bmesh.ops.delete(bm,geom=[x for x,y in zip(f,k) if y],context='FACES_ONLY');bmesh.ops.triangulate(bm,faces=[x for x in bm.faces if len(x.verts)>3]);bm.to_mesh(sheet.data);bm.free()
 cut_=[]
 for o in visible():   # tie-downs and paint inside the recess
  if o in(D,sheet) or col(o).name[:2] in('52','54'):continue
  w=verts(o)
  if not((w[:,2]>19.98)&(w[:,2]<20.09)&inside(w[:,:2],q,.02)).any():continue
  bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);seen=set();bad=[]
  for v in bm.verts:
   if v in seen:continue
   st=[v];isl=[];seen.add(v)
   while st:
    x=st.pop();isl.append(x)
    for e in x.link_edges:
     y=e.other_vert(x)
     if y not in seen:seen.add(y);st.append(y)
   if inside([x.co[:2] for x in isl],q,.02).any():bad+=isl
  if bad:bmesh.ops.delete(bm,geom=bad,context='VERTS');bm.transform(o.matrix_world.inverted());solo(o);bm.to_mesh(o.data);o.data.update();cut_.append((o.name[:44],len(bad)))
  bm.free()
 return cut_
def off(poly,d):
 P=[np.array(p,float) for p in poly];R=[];k=len(P)
 for i in range(k):
  e1=unit(P[i]-P[i-1]);e2=unit(P[(i+1)%k]-P[i]);a=np.array([e1[1],-e1[0]]);b=np.array([e2[1],-e2[0]]);v=(a+b)/max(1+a@b,.3);R.append(P[i]+v*d)
 return R
hid=[];RG={}
for nm,q,sg in(('Port',HP,1),('Starboard',HS,-1)):
 shape(sg);print(nm,'cleared from the recess',recess(q));W=lambda s,t,z:V3(q+a_*s+m_*t,z)
 B=Part('Barricade %s'%nm.lower());o1,o2,o3=off(KEY,.03),off(KEY,.13),off(KEY,.27)
 for i in range(8):
  j=(i+1)%8;B('border','Marking White').loops([[W(*o1[i],z),W(*o1[j],z),W(*o2[j],z),W(*o2[i],z)] for z in(20.001,20.014)]);L=np.linalg.norm(o3[j]-o3[i]);k=max(1,round(L/.55))
  for h in range(k):a,b=h/k,(h+1)/k;f=lambda P,t:P[i]+(P[j]-P[i])*t;B(*(('border red','Marking Red') if (h+i)%2 else ('border yellow','Marking Yellow'))).loops([[W(*f(o2,a),z),W(*f(o2,b),z),W(*f(o3,b),z),W(*f(o3,a),z)] for z in(20.001,20.014)])
 for t in(-.60*sg,.70*sg):B('bearings',GG).loops([[W(s,t+y,z) for s,z in((-.30,19.42),(.26,19.42),(.14,19.972),(-.14,19.972))] for y in(-.08,.08)])
 # flush covers beside the stanchion, painted patches for the net anchor and the hoist point, ring at the narrow end
 for P in([(-1.24,-.46),(-.93,-.76),(.32,-.76),(.32,-.46)],[(-1.40,.46),(-.74,.90),(.32,.90),(.32,.46)],[(.13,-.44),(.32,-.44),(.32,.44),(.13,.44)]):B('covers','Deck Gray').loops([[W(a,sg*b,z) for a,b in(P[::-1] if P[1][1]>.8 else P)][::sg] for z in(19.974,20.0)])
 for s0,t0,l,w_ in((1.56,-1.77 if sg>0 else -.91,.62,.42),(-2.15,.86*sg,.34,.20)):
  Q=lambda a,b,z:W(s0+a,t0+b,z);rr=lambda l,w,c:[(-l+c,-w),(l-c,-w),(l,-w+c),(l,w-c),(l-c,w),(-l+c,w),(-l,w-c),(-l,-w+c)];e1,e2,e3=rr(l/2,w_/2,.08),rr(l/2+.09,w_/2+.09,.12),rr(l/2+.23,w_/2+.23,.18)
  B('anchor cover',GG).loops([[Q(*p,z) for p in e1] for z in(20.001,20.012)])
  for i in range(8):
   j=(i+1)%8;B('border','Marking White').loops([[Q(*e1[i],z),Q(*e1[j],z),Q(*e2[j],z),Q(*e2[i],z)] for z in(20.001,20.014)]);B(*(('border red','Marking Red') if i%2 else ('border yellow','Marking Yellow'))).loops([[Q(*e2[i],z),Q(*e2[j],z),Q(*e3[j],z),Q(*e3[i],z)] for z in(20.001,20.014)])
 ci=lambda r,k:(-7.62+r*math.cos(k*math.pi/8),r*math.sin(k*math.pi/8));B('anchor cover',GG).loops([[W(*ci(.13,k),z) for k in range(16)] for z in(20.001,20.012)])
 for k in range(16):
  for m,r0,r1 in((('border','Marking White'),.13,.21),((('border red','Marking Red') if k//2%2 else ('border yellow','Marking Yellow')),.21,.33)):B(*m).loops([[W(*ci(r0,k),z),W(*ci(r0,k+1),z),W(*ci(r1,k+1),z),W(*ci(r1,k),z)] for z in(20.001,20.014)])
 B.done()
 # stanchion: tapered box girder with ribs, lying with its tip toward the stern
 node='Barricade_'+nm;e=pivot(node,(*q,AX))
 if nm=='Port':prop(e,'angle_deg',88.,'Stanchion angle. 0 lies in the deck, 88 stands');E0=e
 ax=np.array([m_[0],m_[1]]);TH=np.linspace(0,88,23)
 g=Part('Barricade stanchion %s'%nm.lower());w=lambda s:.36+(.78-.36)*min((s+TIP)/(TIP-1.4),1)
 sec=lambda s,z0,z1,k=1:[W(s,-w(s)/2*k,z0),W(s,w(s)/2*k,z0),W(s,w(s)/2*k,z1),W(s,-w(s)/2*k,z1)]
 g('girder',HG).loops([sec(-TIP,19.80,19.980),sec(-1.4,19.58,19.980),sec(-.02,19.80,19.980)]);g('tread','Deck Gray').loops([sec(-TIP+.03,19.979,19.998,.97),sec(-1.4,19.979,19.998,.97),sec(-.03,19.979,19.998,.97)])
 for s in np.arange(-6.3,-.4,.95):g('plate joints',DI).loops([[W(s-.012,-w(s)*.47,z),W(s-.012,w(s)*.47,z),W(s+.012,w(s)*.47,z),W(s+.012,-w(s)*.47,z)] for z in(19.997,20.0005)])
 g('shaft',GG).lathe(W(0,-.74*sg,AX),W(0,.88*sg,AX),[(0,.066),(1.62,.066)],14);g('tip fittings',GG).lathe(W(-TIP+.10,-.20,19.88),W(-TIP+.10,.20,19.88),[(0,.06),(.40,.06)],12)
 for s in(-5.2,-2.8):g('tip fittings',GG).box((*(q+a_*s),19.72),(.30,w(s)+.05,.08),tuple(a_))
 for o in g.done():ride(o,node)
 RG[nm]=e
# both stanchions and the net turn about the same line, square to the landing area
def swing(e):
 e.rotation_mode='QUATERNION';qs=[Matrix.Rotation(math.radians(t),4,Vector((m_[0],m_[1],0))).to_quaternion() for t in TH]
 for k in range(4):drive(e,'rotation_quaternion',k,E0,'angle_deg',TH,[x[k] for x in qs])
N0=(HP+HS)/2;en=pivot('Barricade_Net',(*N0,AX));LN_=np.linalg.norm(HP-HS)-1.0;g=Part('Barricade net');W=lambda t,h,z=20.05:V3(N0+m_*t-a_*h,z)
top=lambda t:7.35-1.2*(1-(2*t/LN_)**2);ts=np.linspace(-LN_/2,LN_/2,25)
for f,r in((top,.032),(lambda t:top(t)-.32,.022),(lambda t:.42-.12*(1-(2*t/LN_)**2),.032)):
 for a,b in zip(ts,ts[1:]):g('loading straps','Net Strap').tube(W(a,f(a)),W(b,f(b)),r,6)
for i in range(3):
 for t in np.linspace(-LN_/2+1.0,LN_/2-1.0,24)+(i-1)*.42:x=(i-1)*.03;g('vertical straps','Net Strap').obox(W(t,.36,20.05+x),W(t,top(t)-.02,20.05+x),.055,.012)
for sg in(-1,1):
 for h,k in((1.2,.13),(3.2,.20),(5.2,.27)):g('side lines','Wire Rope').tube(W(sg*(LN_/2+k),h,19.92),W(sg*(LN_/2-1.2),h),.016,6)
for sg in(-1,1):
 for f,h in((7.33,6.7),(.44,.5)):g('side lines','Wire Rope').tube(W(sg*(LN_/2-.02),f),W(sg*(LN_/2+(.34 if h>1 else .11)),h,19.92),.02,6)
for o in g.done():ride(o,'Barricade_Net');hid.append(o)
for e in(RG['Port'],RG['Starboard'],en):swing(e)
for o in hid:o['stowed']=1;o.hide_render=True;o.hide_set(True)
# ---- foul lines. The dashes stood 2.7 m too close to the landing area and four extra rows crossed it. Positions from photo 7694421
def boxof(P):c=P.mean(0);V=np.linalg.svd(P-c)[2];d=(P-c)@V.T;return (d.max(0)+d.min(0))/2@V+c,V,np.ptp(d,axis=0)
old=[];SQ=[(32.65,14.75),(55.8,14.75),(78.2,15.3)]
for nm in('Deck paint | grey | deck','Deck paint | white | deck'):
 o=bpy.data.objects[nm];bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);dead=[]
 for q in islands(bm):
  c,V,L=boxof(np.array([x.co[:2] for x in q]));f=float(c@np.array([-u[1],u[0]]));an=math.degrees(math.atan(V[0][1]/V[0][0]))
  dash=.35<L[0]<1.85 and .10<L[1]<.2;row=dash and 7<an<11.5 and(-23<f<-22.7 or -1.9<f<2.95 or 7<f<7.4) and 'grey' in nm;row|=dash and abs(an)<1 and abs(c[1]-32.5)<.1 and 100<c[0]<113;row|=dash and 3.5<an<7.5 and 18.9<c[1]<20.5 and 112<c[0]<130 and 'white' in nm;row|=.8<L[1]<1.3 and L[0]<1.8 and any(np.hypot(*(c-x))<.8 for x in SQ)
  if not row and L[0]<2 and L[1]>.5 and 30<c[0]<120 and 8<c[1]<24:print('kept patch',nm[13:18],c.round(2),L.round(2))
  if row:dead+=q;old.append((c,V,L))
 bmesh.ops.delete(bm,geom=dead,context='VERTS');bm.transform(o.matrix_world.inverted());bm.to_mesh(o.data);o.data.update();bm.free()
PF=lambda x:9.87;PS=lambda x:13.15+.0125*(x-30);SF=lambda x:float(np.interp(x,[40,68,145],[-23.05,-25.7,-23.]));nl_=np.array([-u[1],u[0]]);new=[]
at=lambda f,x:np.array([x,(f(x)+u[1]*x)/u[0]])
bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
for f,rows in((PF,((42.17,3.66,7,57.5),(81.05,3.62,58.5,164))),(PS,((83.1,3.62,30,150),)),(SF,((27.4,3.66,8,59),(67.6,3.62,59.8,228)))):
 for a,pt_,lo,hi in rows:
  for k in range(-60,60):
   x=a+k*pt_
   if not lo<=x<=hi:continue
   p,d=at(f,x),unit(at(f,x+.5)-at(f,x-.5));e=np.array([-d[1],d[0]]);Q=[p+d*i*.89+e*j*.065 for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]
   hit=[sc.ray_cast(dg,Vector((*r,20.4)),Vector((0,0,-1)),distance=.6) for r in Q+[p]]
   if all(h[0] and (h[4].name.startswith(('Deck','Rings','Sock','Spid')) and h[1].z>19.99) for h in hit):new.append(np.array(Q))
B=Part('Deck paint')
for Q in new:B('foul lines','Marking White Worn').loops([[V3(p,z) for p in Q] for z in(19.985,20.018)])
fo=B.done()[0];fl=json.loads(sheet['flattened']);fl.append(fo.name);sheet['flattened']=json.dumps(fl)
bm=bmesh.new();bm.from_mesh(sheet.data);bm.transform(sheet.matrix_world);lab=bm.faces.layers.int['label'];cols=json.loads(sheet['colours']);PA=[i for i,c in enumerate(cols) if c[0]=='paint']+[-1];OQ=[np.array([c+V[0]*i*(L[0]/2+.004)+V[1]*j*(L[1]/2+.004) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]) for c,V,L in old]
bb=lambda f:(min(v.co.x for v in f.verts),min(v.co.y for v in f.verts),max(v.co.x for v in f.verts),max(v.co.y for v in f.verts))
A=[(f,bb(f)) for f in bm.faces];BX=np.array([a[1] for a in A]);T=np.array([[*q.min(0),*q.max(0)] for q in new+OQ]);hitf=np.zeros(len(A),bool)
for t in T:hitf|=(BX[:,0]<t[2]+.02)&(BX[:,2]>t[0]-.02)&(BX[:,1]<t[3]+.02)&(BX[:,3]>t[1]-.02)
W_={a[0]:a[1] for a,h in zip(A,hitf) if h};cn=0
near_=lambda q,g:[f for f,b in W_.items() if b[0]<q[:,0].max()+g and b[2]>q[:,0].min()-g and b[1]<q[:,1].max()+g and b[3]>q[:,1].min()-g]
def isin(q,c):q=q if (q[1]-q[0])[0]*(q[2]-q[1])[1]-(q[1]-q[0])[1]*(q[2]-q[1])[0]>0 else q[::-1];return all((b-a)[0]*(c-a)[1]-(b-a)[1]*(c-a)[0]>-1e-6 for a,b in zip(q,np.roll(q,-1,0)))
for q in OQ:
 for f in near_(q,0):
  if f[lab] in(0,1) and isin(q,np.array(f.calc_center_median()[:2])):f[lab]=-1;cn+=1
nn=0
for q in new:
 for a,b in zip(q,np.roll(q,-1,0)):
  e=unit(b-a);f=near_(q,.02);r=bmesh.ops.bisect_plane(bm,geom=list({v for x in f for v in x.verts})+list({y for x in f for y in x.edges})+f,plane_co=(*a,20),plane_no=(e[1],-e[0],0),dist=1e-5)
  for x in set(f)|{x for x in r['geom'] if isinstance(x,bmesh.types.BMFace)}:W_[x]=bb(x)
 for f in near_(q,0):
  if f[lab] in PA and isin(q,np.array(f.calc_center_median()[:2])):f[lab]=0;nn+=1
bmesh.ops.triangulate(bm,faces=[x for x in bm.faces if len(x.verts)>3]);bm.transform(sheet.matrix_world.inverted());bm.to_mesh(sheet.data);bm.free();print('foul lines: removed',len(old),'sheet faces',cn,'| new',len(new),'sheet faces',nn,'| sheet',len(sheet.data.polygons))
# ---- brown steel plates in the pull-out path and the rust under the wires, corners from photo 7694421
PL=[[(60.25,15.62),(61.12,16.38),(65.50,12.12),(64.62,11.32)],[(71.30,18.45),(72.25,19.12),(78.05,14.80),(77.38,13.88)],[(85.30,20.62),(86.12,21.05),(90.70,17.30),(89.95,16.38)],
 [(64.80,-12.30),(65.80,-12.95),(68.80,-7.55),(67.75,-7.00)],[(68.25,-7.55),(68.55,-7.70),(71.95,-2.72),(71.70,-2.55)],[(78.88,-9.00),(79.38,-9.38),(81.62,-5.62),(80.62,-5.25)],[(81.05,-5.50),(81.35,-5.66),(83.82,-.85),(83.58,-.72)],[(89.75,-8.12),(90.70,-8.62),(94.00,-3.38),(93.00,-2.70)]]
CONV=[np.array(q)@np.array([[a_[0],m_[0]],[a_[1],m_[1]]]) for q in PL];CONV=[c if np.cross(c[1]-c[0],c[2]-c[1])>0 else c[::-1] for c in CONV]
print('cleared under the plates',clear(np.zeros(2)))
# strips drawn before the plates were measured, up to 1 m off. Remove them and close the white lines that were cut around them
def tops(o,b=(54,98,-18,25)):
 M=o.matrix_world;Q=[[M@o.data.vertices[i].co for i in f.vertices] for f in o.data.polygons if f.normal.z>.7];return [Polygon([v[:2] for v in q]).buffer(0) for q in Q if min(v.x for v in q)<b[1] and max(v.x for v in q)>b[0] and min(v.y for v in q)<b[3] and max(v.y for v in q)>b[2]]
from shapely.geometry import Polygon,Point
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely import constrained_delaunay_triangles
old=bpy.data.objects['Deck paint | black | deck'];nb=old.name;S_=unary_union([q.buffer(.012) for q in tops(old)]).buffer(.03,join_style=2);U_=unary_union([q.buffer(.004,join_style=2) for q in tops(bpy.data.objects['Deck paint | white | deck'])])
U2=U_.union(U_.buffer(.95,join_style=2).buffer(-.95,join_style=2).intersection(S_));pp=U2.difference(U_).buffer(-.01).buffer(.02,join_style=2);pp=[g.simplify(.02) for g in getattr(pp,'geoms',[pp]) if g.area>.03];fill=[]
for g in pp:
 if g.convex_hull.area-g.area<.01:fill.append(g.convex_hull)
 else:fill+=[t for t in constrained_delaunay_triangles(g).geoms if t.area>.002]
fill=[np.array(orient(g).exterior.coords)[:-1] for g in fill];print('white line patches',len(pp),[(round(g.centroid.x,1),round(g.centroid.y,1),round(g.area,2)) for g in pp]);bpy.data.objects.remove(old)
B=Part('Deck paint')
for q in fill:B('line patches','Marking White Worn').loops([[V3(p,z) for p in q] for z in(19.985,20.018)])
lp=B.done()[0];fl=json.loads(sheet['flattened']);print('in sheet',nb in fl,cols);fl=[x for x in fl if x!=nb]+[lp.name];sheet['flattened']=json.dumps(fl)
bm=bmesh.new();bm.from_mesh(sheet.data);bm.transform(sheet.matrix_world);lab=bm.faces.layers.int['label'];bm.faces.ensure_lookup_table();W_={f:bb(f) for f in bm.faces if 54<f.verts[0].co.x<98 and -18<f.verts[0].co.y<25};So=S_.buffer(-.03);nk=nn=0
for f in list(W_):
 if f[lab] not in(0,1,-1) and So.contains(Point(f.calc_center_median()[:2])) and cols[f[lab]]!=cols[0]:nk+=1;f[lab]=-1
for q in fill:
 for a,b in zip(q,np.roll(q,-1,0)):
  e=unit(b-a);f=near_(q,.02);r=bmesh.ops.bisect_plane(bm,geom=list({v for x in f for v in x.verts})+list({y for x in f for y in x.edges})+f,plane_co=(*a,20),plane_no=(e[1],-e[0],0),dist=1e-5)
  for x in set(f)|{x for x in r['geom'] if isinstance(x,bmesh.types.BMFace)}:W_[x]=bb(x)
 for f in near_(q,0):
  if f[lab]!=0 and isin(q,np.array(f.calc_center_median()[:2])):f[lab]=0;nn+=1
bmesh.ops.triangulate(bm,faces=[x for x in bm.faces if len(x.verts)>3]);bm.transform(sheet.matrix_world.inverted());bm.to_mesh(sheet.data);bm.free();print('strips: sheet faces cleared',nk,'white',nn,'| sheet',len(sheet.data.polygons))
F=Part('Runout plates')
for i_,q in enumerate(PL):
 q=np.array(q);q=q if np.cross(q[1]-q[0],q[2]-q[1])>0 else q[::-1];F('plates','Runout Plate').loops([[V3(p,z) for p in q] for z in(20.0,20.021 if i_ in(4,6) else 20.024)])
F.done();R_=np.random.default_rng(7);F=Part('Wire rust')
k_=0
for (p,q,hw,n) in(((60.6,5.6),(61.6,-1.8),.13,130),((72.6,8.0),(73.9,.0),.24,210),((85.2,10.0),(86.4,1.9),.46,430)):
 p,q=np.array(p),np.array(q);d=unit(q-p);sd=np.array([-d[1],d[0]]);L=np.linalg.norm(q-p)
 for k in range(n):   # small scraped flecks, each on its own level so that none of them share a surface
  t=R_.beta(1.5,1.5);w=hw*math.sin(math.pi*t)**.7+.03;c=p+d*t*L+sd*np.clip(R_.normal(0,.5),-1,1)*w;l=R_.uniform(.05,.24);b=R_.uniform(.010,.030);k_+=1
  F('stain','Wire Rust').loops((lambda A:[[V3(e,z) for e in A] for z in(20.001,20.0185+k_*5e-6)])([c-d*l,c+d*l*R_.uniform(-.5,.5)-sd*b,c+d*l,c+d*l*R_.uniform(-.5,.5)+sd*b]))
F.done()
# ---- optical landing aid on the port sponson, facing the approach
B=Part('Landing aid');bx=lambda p,m,x0,x1,y0,y1,z0,z1:B(p,m).box(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(x1-x0,y1-y0,z1-z0));Yc=41.80;F=17.335
SX=159.96
for y0,y1,z in((38.84,40.55,19.75),(40.55,43.05,20.02),(43.05,45.10,19.75)):bx('wind screen',HG,SX,SX+.07,y0+.001,y1-.001,17.06,z)
bx('wind screen',HG,SX-.01,SX+.08,Yc-.62,Yc+.62,20.02,20.50);bx('wind screen',HG,156.22,SX-.002,45.10,45.17,17.06,19.75)   # the screen wraps round the outboard side, see photo 38-Forward
for y in np.linspace(39.1,44.8,6):bx('screen posts',HG,SX-.13,SX-.004,y-.04,y+.04,F,19.7);B('screen posts',HG).tube((SX-.1,y,19.3),(159.2,y,F),.03,6)
bx('lens housing',HG,158.55,158.95,Yc-.31,Yc+.31,F,20.42);bx('lens housing',HG,158.50,159.0,Yc-.36,Yc+.36,20.42,20.47)
CEL=np.linspace(18.36,20.23,12)
for z in CEL:bx('lens cells','Glass',158.53,158.56,Yc-.22,Yc+.22,z-.070,z+.070)
zc=(CEL[0]+CEL[-1])/2
for s in(-1,1):
 y0,y1=sorted((Yc+s*.40,Yc+s*2.50));bx('lamp arms',HG,158.62,158.78,y0,y1,zc-.10,zc+.10)
 for i in range(7):y=Yc+s*(.62+i*.29);B('datum lamps','Lens Green').lathe((158.63,y,zc),(158.57,y,zc),[(0,.085),(.06,.075)],12)
 for i in range(3):
  for z in(zc+.34,zc-.34):y=Yc+s*(.52+i*.24);B('waveoff lamps','Lens Red').lathe((158.63,y,z),(158.56,y,z),[(0,.10),(.07,.088)],12)
  y=Yc+s*(.52+i*.24);B('cut lamps','Lens Green').lathe((158.63,y,zc+.60),(158.57,y,zc+.60),[(0,.075),(.06,.066)],12)
 bx('lamp boxes',HG,158.62,158.80,*sorted((Yc+s*.40,Yc+s*1.12)),zc+.22,zc+.70);bx('lamp boxes',HG,158.62,158.80,*sorted((Yc+s*.40,Yc+s*1.12)),zc-.46,zc-.22)
 for a,b in(((.75,F),(1.35,zc-.1)),((1.35,zc-.1),(1.95,F)),((1.95,F),(2.45,zc-.1))):B('braces',CW).tube((158.70,Yc+s*a[0],a[1]),(158.70,Yc+s*b[0],b[1]),.035,8)
B.done();e=pivot('Landing_Ball',(158.51,Yc,zc));rg_=float(CEL[-1]-zc);prop(e,'glide_m',2*rg_,'Position of the ball in the lens. Half of the range is on the glide path');e['glide_m']=rg_
drive(e,'location',2,e,'glide_m',[0,2*rg_],[zc-rg_,zc+rg_]);g=Part('Landing aid');g('ball','Lens Amber').box((158.51,Yc,zc),(.025,.40,.13));[ride(o,'Landing_Ball') for o in g.done()]
mt=mat(D);paint(D,mt)
# ---- motion table
gl=lambda v:[round(float(x),4) for x in(v[0],v[2],-v[1])];MO['motions']=[m for m in MO['motions'] if m.get('group')!='recovery']
for i,k in enumerate(('w1','w2','w3'),1):
 p,s=ends[k];p,s=p-n_*OUT,s+n_*OUT;MO['motions'].append(dict(id='wire_%d'%i,group='recovery',type='wire',node='Wire_%d_Hook'%i,port='Wire_%d_Port'%i,starboard='Wire_%d_Starboard'%i,ends=[gl((*p,ZR)),gl((*s,ZR))],axis=gl((*u,0)),half=round(float(HALF),4),pendant=PEN,min=0,max=RUN,duration=3.2,back=20,easing='arrest',grade='pull-out and time from the flight model in Simulation, retraction time estimated'))
MO['motions'].append(dict(id='barricade',group='recovery',type='turn',node='Barricade_Port',axis=gl((m_[0],m_[1],0)),min=0,max=88,duration=8,easing='smooth',reveal='Barricade_Net',reveal_from=70,grade='position and length from photo 7694421, raise time estimated',links=[dict(node=x,axis=gl((m_[0],m_[1],0)),angles=[0,88]) for x in('Barricade_Starboard','Barricade_Net')]))
MO['motions'].append(dict(id='landing_ball',group='recovery',type='slide',node='Landing_Ball',axis=[0,1,0],min=round(-rg_,4),max=round(rg_,4),duration=1,easing='smooth',grade='shows the glide path angle, 1.7 degrees over the full lens',degrees=1.7))
MP.write_text('{\n'+',\n'.join(' %s: %s'%(json.dumps(k),'[\n'+',\n'.join('  '+json.dumps(x) for x in v)+'\n ]' if isinstance(v,list) else json.dumps(v)) for k,v in MO.items())+'\n}\n')
bpy.context.view_layer.update();bad=health();print('open or inverted',len(bad),bad[:8]);save('E04','Recovery gear: wires, sheaves, barricade, landing aid')
