"""F02. Weapons, small radars and the places they stand on. Runs on Ford-F01.blend after weapon_tex.py.
Three Phalanx, two RAM, two ESSM launchers and two 25 mm guns, each with train and elevation pivots, plus the two navigation radars,
the folding whips and the searchlight. The bow gallery, the port and stern gun tubs and the port quarter platform follow photos
1-Starboard (2017), z37 (2017), 7694418 and 7694413 (March 2023) and 17 (2026, only for shapes that do not change)."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read());exec(open(HERE_/'gal.py').read())
GRP='56   F02 | weapons and sensors';group(GRP);arch=hidden('95   F02 | replaced parts');exec(open(HERE_/'rigkit.py').read());ROWS=[];exec(open(HERE_/'f02_guns.py').read())
MP=next(p for p in (HERE_/'Motion.json',*(q/'Ford/Data/Motion.json' for q in HERE_.parents)) if p.exists());MO=json.loads(MP.read_text())
HH,HG,DI,GG,DG='Haze Gray Hull','Haze Gray','Dark Interior','Gear Gray','Deck Gray'
OLD=r'Transom • dome mount|Fore starboard • (pedestal|twin level)|Port • recessed unit|RAM \||Aft port • box mount|(Port|Starboard) aft • low mount|Bow CIWS \| plinth|CIWS sponson \| shield|Gallery port 156-180 \| gun house|Bow • (rack|cap$|outer rake|drop ladder|upper flight|outer collar|outlet|well)|Forward high return|Fore starboard • (inboard box|power)'
n=0
for o in visible():
 if re.match(OLD,base(o)) or o.name in('Bow • cap','Bow • cap.001'):retire(o,arch);n+=1
print('retired',n)
def shift(rule,dz,above=None):
 k=0
 for o in visible():
  if not rule(o):continue
  solo(o);w=verts(o);q=np.ones(len(w),bool) if above is None else w[:,2]>above
  if not q.any():continue
  w=w.astype(float);w[q,2]+=dz
  m=mat(o);setverts(o,w);paint(o,m);k+=1
 return k
nm=lambda *s:lambda o:o.name in s or any(o.name.startswith(q) for q in s if q.endswith('*') and o.name.startswith(q[:-1]))
st=lambda *s:lambda o:any(o.name.startswith(q) for q in s)
# ---- starboard bow: raised deck with a pit for the gun
UP,LOW,PIT=17.40,16.42,16.50
print('terrace',shift(lambda o:o.name=='Raised after terrace',UP-16.81,16.))
D=Part('Bow gallery')
E0=np.array([269.35,-26.88]);E1=np.array([280.6,-18.16]);ed=(E1-E0)/np.linalg.norm(E1-E0);at_=lambda t:tuple(E0+ed*t);SX=5.5;sp=at_(SX);G=(268.55,-25.70);n0,n1=267.20,269.95
def deck(p,z0,z1,top=None):
 D('sides',HH).prism(p,z0,z1-.02,None if top is None else top);c=np.mean(p if top is None else top,0);q=[tuple(c+(np.array(v)-c)*.996) for v in(p if top is None else top)];D('floors',DG).prism(q,z1-.03,z1)
Z0=15.40;o_=.035;n2=n1+.95   # the new sides stand 35 mm outside the old deck edge and cover it
yo=lambda x:-26.88-o_ if x<=E0[0] else E0[1]-o_*1.27+(x-E0[0])*ed[1]/ed[0]
sp=(float(sp[0]),yo(sp[0]));F1=(280.6,yo(280.6))
deck([(264.13,-19.0),(264.13,yo(264)),(n0,yo(n0)),(n0,-24.35),(n0,-19.0)],Z0,UP)
deck([(n0,-19.0),(n0,-24.35),(n1,-24.35),(n1,-19.0)],Z0,UP)
deck([(n1,-19.0),(n1,-24.35),(n2,-24.35),(n2,-19.0)],Z0,UP)
deck([(n2,-19.0),(n2,yo(n2)),sp,(sp[0],-19.0)],Z0,UP)
D('slopes',HH).loops([[(n1,y,PIT-.02),(n2+.01,y2,PIT-.02),(n2+.01,y2,UP-.01)] for y,y2 in((yo(n1),yo(n2)),(-24.36,-24.36))])   # sloped corner in front of the gun
D('sides',HH).prism([(n0-.01,-24.34),(n0-.01,yo(n0)),(E0[0],yo(E0[0])),(n2+.01,yo(n2+.01)),(n2+.01,-24.34)],Z0,PIT-.03);D('floors',DG).prism([(n0,-24.35),(n0,yo(n0)+.02),(E0[0],yo(E0[0])+.02),(n1+.03,yo(n1)+.03),(n1+.03,-24.35)],PIT-.04,PIT)
deck([(sp[0],-19.0),sp,F1,(280.6,-18.0),(sp[0],-18.0)],Z0,LOW)
D('sides',HH).loops([[(x,y,z) for x,y in((257.57,-23.79),(258.83,-26.915),(264.2,-26.915),(264.2,-26.8),(258.92,-26.8),(257.66,-23.75))] for z in(15.42,15.74)])
D('floors',DG).prism([(257.95,-19.02),(257.95,-23.67),(259.03,-26.76),(264.16,-26.76),(264.16,-19.02)],UP-.02,UP+.004)
D('lockers',HG).box((272.3,-20.75,UP+.33),(3.0,.75,.66));D('lockers',HG).box((272.3,-20.75,UP+.68),(3.06,.81,.04))
def rail(P,z,h=1.07,k=1.5,part=None):
 b=(part or D)('rails',HG)
 for a,c in zip(P,P[1:]):
  a,c=np.array(a,float),np.array(c,float);L=np.linalg.norm(c-a);m=max(1,round(L/k))
  for i in range(m+1):q=a+(c-a)*i/m;b.tube((*q,z-.03),(*q,z+h),.026,6)
  for f in(.42,.72,1):b.tube((*a,z+h*f),(*c,z+h*f),.021,6)
  b.obox((*a,z+.07),(*c,z+.07),.02,.13)
ins=lambda q,d=.08:(q[0]-ed[1]*d*1.,q[1]+ed[0]*d)
rail([(257.99,-19.9),(257.99,-23.65),(259.05,-26.72),(n0-.1,-26.80),(n0-.1,-24.40)],UP);rail([ins(at_(2.1)),ins(at_(SX-.06)),(sp[0]-.08,-22.0)],UP);rail([ins(at_(SX+.15)),ins(at_(14.1)),(280.45,-18.1)],LOW)
S=D('stairs',HG)   # from the raised deck to the forward deck
for y in(-21.85,-21.05):S.obox((sp[0]+.02,y,UP-.1),(sp[0]+1.35,y,LOW+.05),.05,.18)
for i in range(4):S.box((sp[0]+.22+i*.30,-21.45,UP-.24-i*.2),(.24,.8,.03))
for y in(-21.85,-21.05):S.tube((sp[0]+.02,y,UP),(sp[0]+.02,y,UP+1.0),.022,6);S.tube((sp[0]+1.3,y,LOW),(sp[0]+1.3,y,LOW+1.0),.022,6);S.tube((sp[0]+.02,y,UP+1.0),(sp[0]+1.3,y,LOW+1.0),.022,6)
for y in(-27.0,-26.98):pass
L=D('ladder',HG)
for x in(264.62,265.12):L.box((x,-27.02,(14.5+UP+.9)/2),(.05,.05,UP+.9-14.5))
for z in np.arange(14.8,UP+.05,.30):L.tube((264.62,-27.02,z),(265.12,-27.02,z),.014,6)
nx,ny=ed[1],-ed[0]   # outward
for t in(3.07,4.55):   # two barrel shaped outlets under the raised deck
 c=np.array([*at_(t),15.50]);d=np.array([nx*.95+ed[0]*-.25,ny*.95+ed[1]*-.25,-.16]);a=c-d*.35;b=c+d
 D('outlet flanges',HH).lathe(a,b,[(.26,.52),(.42,.52),(.44,.49)],24);D('outlets',GG).lathe(a,b,[(.2,.36),(.40,.42),(.62,.46),(.85,.465),(1.12,.42),(1.36,.35)],24);D('outlet openings',DI).lathe(a,b,[(1.34,.29),(1.366,.29)],24)
 for h in(.52,.80,1.08):D('outlet bands',HH).lathe(a,b,[(h,float(np.interp(h,[.4,.62,.85,1.12],[.42,.46,.465,.42]))+.014),(h+.035,float(np.interp(h,[.4,.62,.85,1.12],[.42,.46,.465,.42]))+.014)],24)
D.done()
# ---- the old port gun platform and its ladder leave the merged gallery meshes
def drop(name,test):
 o=next(q for q in visible() if q.name==name);solo(o);bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);seen=set();k=0
 for f in list(bm.faces):
  if f in seen:continue
  q=[f];I=[]
  while q:
   g=q.pop()
   if g in seen:continue
   seen.add(g);I.append(g);q+=[h for e in g.edges for h in e.link_faces if h not in seen]
  P=np.array([v.co[:] for g in I for v in g.verts])
  if test(P.min(0),P.max(0)):I_.append(I);k+=1
 for I in I_:bmesh.ops.delete(bm,geom=I,context='FACES')
 I_.clear();bm.transform(o.matrix_world.inverted());bm.to_mesh(o.data);bm.free();o.data.update();m=mat(o);paint(o,m);return k
I_=[];g_='Gallery port 156-180 | ';box_=lambda a,b:a[0]>161.8 and b[0]<173.4 and a[1]>30 and a[2]>12.0 and b[2]<13.75
print('old port platform',[drop(g_+n,box_) for n in('platform floors','platform plates','platform rails')],'ladder',drop(g_+'stairs',lambda a,b:a[0]>163.2 and b[0]<167))
# ---- port bow: the deck of the launcher is 0.9 m lower than modelled
PB=lambda o:col(o).name[:2] in('18','19','20') and re.match(r'PORT • (apron|box girder)|Port • (narrow lip|return|step)|Fore port • screen',o.name)
print('port bow deck lowered',shift(PB,-.90,14.0),'reliefs',shift(lambda o:re.match(r'Toe • (relief|recess)',o.name) and verts(o)[:,1].min()>20,-.55))
def gap(o,x0,x1):
 """take the part between two x planes out of closed meshes and cap the cuts"""
 w=verts(o)
 if w[:,0].max()<=x0 or w[:,0].min()>=x1:return 0
 if w[:,0].min()>=x0 and w[:,0].max()<=x1:retire(o,arch);return 1
 solo(o);bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world)
 for x in(x0,x1):bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=(x,0,0),plane_no=(1,0,0),dist=1e-5)
 bmesh.ops.delete(bm,geom=[f for f in bm.faces if x0-1e-4<f.calc_center_median().x<x1+1e-4],context='FACES');e=[q for q in bm.edges if q.is_boundary];bmesh.ops.holes_fill(bm,edges=e,sides=0);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
 bm.transform(o.matrix_world.inverted());bm.to_mesh(o.data);bm.free();o.data.update();m=mat(o);paint(o,m);return 1
GX=(266.2,276.6)   # photo z37 shows no walkway above the launcher, only the ribbed deck edge
print('walkway opened',sum(gap(o,*GX) for o in visible() if o.name.startswith('Gallery port bow |')))
W_=Part('Port bow walkway');gy=lambda x:21.35-(x-259.76)*.0914
for x in GX:rail([(x,gy(x)-1.6),(x,gy(x)-.05)],17.86,k=1.2,part=W_)
W_.done()
for n_,d_ in(('Signal line.002',-.60),('Signal line.003',1.15)):   # clear of the turning radar bar
 o=next(q for q in visible() if q.name==n_);solo(o);w=verts(o).astype(float);w[:,1]+=d_;m=mat(o);setverts(o,w);paint(o,m)
# ---- gun tubs: a floor with an opening in front of the gun and thick sloped cheeks on both sides
def tub(name,c,yaw,W,dep,notch,z0,zf,h,backs=(None,None),cap=True,flare=.30,slope=.85):
 M=Mount(name,(*c,0),yaw);T=Part(name);F=M.F;b=T('body',HH)
 P=[(-dep,-W/2),(0,-W/2),(0,W/2),(-dep,W/2)]
 if z0 is not None:b.loops([[F(x,y,z) for x,y in P] for z in(z0,zf-.02)])
 T('floor',DG).loops([[F(x*.99-.01,y*.985,z) for x,y in P] for z in(zf-.03,zf)])
 for sg,bk in zip((-1,1),backs):
  bk=dep if bk is None else bk;a=sg*notch/2;o=sg*W/2;ot=sg*(W/2+flare);am=sg*(notch/2+.12)
  bot=[(-bk,a),(0,a),(0,o),(-bk,o)];top=[(-bk,am),(-slope,am),(-slope*.55,ot),(-bk,ot)]
  T('cheeks',HH).loops([[F(x,y,zf-.03) for x,y in bot],[F(x,y,zf+h) for x,y in top]])
  T('rims',HG).loops([[F(x,y,zf+h+d) for x,y in top] for d in(-.01,.03)])
  for x in np.arange(-bk+.5,-slope-.2,.62):T('ribs',HG).loops([[F(x+q,y,z) for q,y,z in((e,a-sg*.05,zf),(e,a+sg*.02,zf),(e,am+sg*.02,zf+h-.02),(e,am-sg*.02,zf+h-.02))] for e in(0,.05)])
 T.done();return M
tub('Port gun tub',(168.42,43.0),90,6.60,7.0,3.0,13.62,15.33,.93,flare=-.16)
P_=Part('Port gun tub')   # walkway in front, stairs aft, red limit marks on the cheeks
P_('walkway',HH).loops([[(x,y,z) for x,y in((162.7,43.02),(171.75,43.02),(171.75,43.95),(162.7,43.95))] for z in(13.60,13.93)]);P_('walkway floor',DG).loops([[(x,y,z) for x,y in((162.74,43.03),(171.7,43.03),(171.7,43.9),(162.74,43.9))] for z in(13.92,13.95)])
rail([(171.68,43.88),(162.76,43.88),(162.76,43.08)],13.95,part=P_)
for x in(164.05,164.93):P_('stairs',HG).obox((x,43.3,13.95),(x,39.0,17.82),.05,.20);P_('stairs',HG).tube((x,43.3,14.9),(x,39.0,18.77),.022,6)
for i in range(14):f=(i+.6)/14;P_('stairs',HG).box((164.49,43.3-4.3*f,13.95+3.87*f),(.86,.26,.03))
for s in(-1,1):   # sloped face runs from the floor edge back by .4675 m
 y=lambda z:43.0-.4675*(z-15.30)/.96;q=[(1.95,15.42),(2.02,15.42),(2.62,16.15),(2.55,16.15)];P_('limit marks','Marking Red').loops([[(168.42+s*a,y(z)+d,z) for a,z in q] for d in(-.02,.02)])
P_.done()
tub('Stern gun tub',(.95,-18.40),180,6.0,4.5,2.75,None,9.17,.98,backs=(2.75,4.5),flare=.35)
SB=Part('Stern gun tub');SB('overhang',HH).loops([[(x,y,z) for x,y in((.935,-21.4),(5.4,-21.4),(5.4,-19.9),(.935,-19.9))] if z>8 else [(x,y,z) for x,y in((.935,-20.02),(5.4,-20.02),(5.4,-19.9),(.935,-19.9))] for z in(7.6,9.15)]);SB('overhang',HH).loops([[(x,y,z) for x,y in((.935,-15.9),(3.7,-15.9),(3.7,-15.4),(.935,-15.4))] if z>8 else [(x,y,z) for x,y in((.935,-15.9),(3.7,-15.9),(3.7,-15.78),(.935,-15.78))] for z in(8.2,9.15)]);SB.done()
# ---- port quarter platform reaches 1 m further out
k=0
for o in visible():
 w=verts(o)
 if re.match(r'Quarter ear\.001|Stern • short return|Outer rim (post|chord)|Quarter apron|Stern • lip',base(o) if 'ear' not in o.name else o.name) and w[:,1].max()>33 and w[:,0].max()<11 and w[:,2].min()>10.5:
  solo(o);w=w.astype(float);w[:,1]+=np.clip((w[:,1]-32.6)/1.2,0,1)*1.0;m=mat(o);setverts(o,w);paint(o,m);k+=1
print('port quarter parts widened',k)
# ---- weapons. rng: train min, max, elevation min, max, times, basis
CW=(-150,150,-25,85,2.6,1.0,'limits and speed published for Block 1B')
ciws('Phalanx stern','CIWS_Stern',(2.62,-18.40,9.17),177,CW);ciws('Phalanx starboard bow','CIWS_Bow',(*G,PIT),-112,CW);ciws('Phalanx port','CIWS_Port',(168.42,41.55,15.33),68,CW)
RW=(-180,180,-25,80,6.0,2.5,'train published, elevation and speed estimated');ram('RAM starboard aft','RAM_Aft',(8.75,-34.65,16.60),-163,RW);ram('RAM port bow','RAM_Bow',(271.3,20.55,14.36),148,RW)
EW=(-180,180,-5,80,10.0,4.0,'estimated');essm('ESSM port aft','ESSM_Aft',(8.05,27.95,16.60),99,EW);essm('ESSM starboard bow','ESSM_Bow',(260.95,-23.55,UP),-101,EW)
MW=(-170,170,-20,55,8.0,3.0,'estimated');gun25('Mk 38 port','Gun_Port',(7.75,33.35,13.68),84,MW);gun25('Mk 38 starboard','Gun_Starboard',(7.25,-38.35,13.68),-172,MW)
# ---- navigation radars, whips, searchlight: existing parts get a pivot
def simple(node,loc,axis,pr,mx,names,row,mn=0):
 e=pivot(node,loc);e.rotation_mode='AXIS_ANGLE';e.rotation_axis_angle=(0,*axis);e[pr]=0.;e.id_properties_ui(pr).update(min=mn,max=mx);drive(e,'rotation_axis_angle',0,e,pr,[-3600,3600],[-20*math.pi,20*math.pi])
 L=[o for o in visible() if o.name in names];assert len(L)==len(names),(node,[o.name for o in L]);[ride(o,node) for o in L]
 ROWS.append(dict(id=node.lower(),group='defense',node=node,type='turn',axis=[round(axis[0],4),round(axis[2],4),round(-axis[1],4)],min=mn,max=mx,**row))
bars=sorted([o for o in visible() if base(o)=='Yard | radar bar'],key=lambda o:verts(o)[:,1].mean())
for nm_,o in zip(('Radar_Starboard','Radar_Port'),bars):
 c=[q for q in visible() if base(q)=='Yard | radar gearbox'];c=min(c,key=lambda q:abs(verts(q)[:,1].mean()-verts(o)[:,1].mean()));v=verts(c);simple(nm_,(v[:,0].mean(),v[:,1].mean(),v[:,2].max()),(0,0,1),'turn_deg',360,[o.name],dict(duration=2.5,easing='linear',loop=True,grade='24 turns a minute, typical for navigation radars, estimated'))
for nm_,p in(('Whip_Aft','Whip aft'),('Whip_Forward','Whip forward')):
 o=next(q for q in visible() if q.name==p);w=verts(o);c=w[w[:,2]<w[:,2].min()+.3].mean(0);simple(nm_,(c[0],c[1],w[:,2].min()+.02),(-1,0,0),'fold_deg',88,[p],dict(duration=9,easing='smooth',grade='folds outward to level, time estimated'))
simple('Searchlight',(67.72,-29.0,39.75),(0,0,1),'train_deg',160,['Upper aft | searchlight drum','Upper aft | searchlight lens'],dict(duration=5,easing='smooth',grade='estimated'),-160)
MO['motions']=[m for m in MO['motions'] if m['group']!='defense']+ROWS;(HERE_/'Motion.json').write_text(json.dumps(MO,indent=1))
print('motions',len(MO['motions']),'new',len(ROWS));bad=health();print('open or inverted',len(bad),bad[:6])
t=sum(len(o.data.loop_triangles) if not o.data.calc_loop_triangles() else 0 for o in visible() if col(o).name==GRP);print('F02 triangles',t)
save('F02','Weapons and sensors')
