"""F02 part 1: builders for the weapons. exec from f02.py. Local axes: x along the barrel, y to the left, z up from the mounting face.
All parts of one moving node share the material Weapon Paint; the swatch is chosen per face."""
import weapon_tex as WT
CI={k:divmod(i,4)[::-1] for i,k in enumerate(WT.ORDER)}
class WP:
 """one mesh for one node, faces tagged with a swatch"""
 def __init__(s,name,F):s.name=name;s.F=F;s.b=MB();s.c=[]
 def __call__(s,cell):s.k=cell;return s
 def __getattr__(s,n):
  f=getattr(s.b,n)
  def g(*a,**k):f(*a,**k);s.c+=[s.k]*(len(s.b.f)-len(s.c))
  return g
 def done(s,node=None):
  if not s.b.v:return
  s.b.v=[s.F(*p) for p in s.b.v];o=s.b.make(s.name,'Weapon Paint');m=o.data;u=np.empty(len(m.loops)*2,'f');l=m.uv_layers['UVMap'];l.data.foreach_get('uv',u);u=u.reshape(-1,2)*4/2.   # 2 m per swatch
  for p,c in zip(m.polygons,s.c):
   i=list(p.loop_indices);q=u[i];q=np.clip(q-q.min(0),0,1)*.88+.06;x,y=CI[c];u[i]=np.column_stack(((x+q[:,0])/4,1-(y+1-q[:,1])/4))
  l.data.foreach_set('uv',u.ravel())
  if node:ride(o,node)
  return o
class Mount:
 def __init__(s,name,loc,yaw):
  s.n=name;s.p=np.array(loc,float);a=math.radians(yaw);s.c,s.s=math.cos(a),math.sin(a);s.yaw=yaw
  s.F=lambda x,y,z:(s.p[0]+x*s.c-y*s.s,s.p[1]+x*s.s+y*s.c,s.p[2]+z)
 def part(s,k):return WP('%s | %s'%(s.n,k),s.F)
 def pivots(s,node,T,lab,rng):
  e=pivot(node+'_Train',s.F(0,0,0));e.rotation_mode='AXIS_ANGLE';e.rotation_axis_angle=(0,0,0,1);e['train_deg']=0.;e['elev_deg']=0.
  e.id_properties_ui('train_deg').update(min=rng[0],max=rng[1],description='Train, degrees counterclockwise from the rest position');e.id_properties_ui('elev_deg').update(min=rng[2],max=rng[3],description='Elevation, degrees')
  g=pivot(node+'_Elev',s.F(0,0,T),node+'_Train');g.rotation_mode='AXIS_ANGLE';g.rotation_axis_angle=(0,s.s,-s.c,0)
  for o,pr in((e,'train_deg'),(g,'elev_deg')):drive(o,'rotation_axis_angle',0,e,pr,[-360,360],[-2*math.pi,2*math.pi])
  if node.startswith('CIWS'):
   b=pivot(node+'_Barrels',s.F(1.0,0,1.36),node+'_Elev');b.rotation_mode='AXIS_ANGLE';b.rotation_axis_angle=(0,s.c,s.s,0);e['spin_deg']=0.;drive(b,'rotation_axis_angle',0,e,'spin_deg',[-3600,3600],[-20*math.pi,20*math.pi])
  gl=[round(s.s,5),0,round(s.c,5)]   # (s,-c,0) in ship axes becomes (s,0,c) in glTF axes
  for kind,ax,k in(('train',[0,1,0],0),('elev',gl,2)):
   ROWS.append(dict(id='%s_%s'%(node.lower(),kind),group='defense',node=node+('_Train' if k==0 else '_Elev'),mount=lab,type='turn',axis=ax,min=rng[k],max=rng[k+1],duration=rng[4+k//2],easing='smooth',grade=rng[6]))
def plate(b,prof,y0,y1):b.loops([[(x,y,z) for x,z in prof] for y in(y0,y1)])
def bx(b,x0,x1,y0,y1,z0,z1):b.box(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(x1-x0,y1-y0,z1-z0))
def ring(b,R,r,z,a0=0,a1=360,n=30,k=6,sq=1.):
 """cable coil on the deck"""
 A=np.radians(np.linspace(a0,a1,n));full=a1-a0>=360
 if full:A=A[:-1]
 v=[((R+r*math.cos(t))*math.cos(a),(R+r*math.cos(t))*math.sin(a),z+r*sq*math.sin(t)) for a in A for t in np.arange(k)*2*math.pi/k];m=len(A)
 f=[(i*k+j,((i+1)%m)*k+j,((i+1)%m)*k+(j+1)%k,i*k+(j+1)%k) for i in range(m if full else m-1) for j in range(k)]
 if not full:f+=[tuple(range(k)),tuple(range((m-1)*k,m*k))]
 b.add(v,f,[True]*(m if full else m-1)*k+([] if full else [False,False]))
def studs(b,R,z,n,r=.016,h=.014,a0=0.):
 for i in range(n):t=2*math.pi*(i+a0)/n;b.lathe((R*math.cos(t),R*math.sin(t),z),(R*math.cos(t),R*math.sin(t),z+h),[(0,r),(h,r*.8)],5,False)
def rivets(b,R,z,n,cx=0,h=.009,r=.012):
 for i in range(n):
  t=2*math.pi*(i+.5)/n;c,s=math.cos(t),math.sin(t);b.lathe((cx+(R-.006)*c,(R-.006)*s,z),(cx+(R+h)*c,(R+h)*s,z),[(0,r),(h+.006,r*.6)],4,False)

def ciws(name,node,loc,yaw,rng):
 """Phalanx Block 1B. Radome 1.04 m wide and 3.88 m to the top, scaled from four ship photos. Shapes from photos 7791347 and the
 2015-2024 close views: white radome with latches, gray armored yokes with a door, triangulated barrel support, drum below the barrels."""
 M=Mount(name,loc,yaw);T=1.45;M.pivots(node,T,name,rng);S=M.part('base');A=M.part('train');E=M.part('elevation');B=M.part('barrels')
 S('HG').lathe((0,0,0),(0,0,1),[(0,1.03),(.07,1.05),(.09,1.05),(.10,.93),(.19,.90)],36);studs(S('GG'),.985,.09,24,.024,.022)
 A('GG').lathe((0,0,.19),(0,0,1),[(0,.84),(.055,.84),(.065,.80)],36)
 for sg in(1,-1):
  Y=lambda a,b:(min(sg*a,sg*b),max(sg*a,sg*b));P=[(-.60,.25),(.50,.25),(.44,1.02),(.31,1.92),(.24,1.98),(-.30,1.98),(-.38,1.90),(-.54,1.02)];y0,y1=Y(.62,.83);plate(A('HG'),P,y0,y1)
  y0,y1=Y(.83,.848);plate(A('HG'),[(-.33,1.12),(.27,1.12),(.21,1.82),(-.24,1.82)],y0,y1);plate(A('HG'),[(-.46,.36),(.38,.36),(.34,1.02),(-.42,1.02)],y0,y1)   # doors
  y0,y1=Y(.848,.872);bx(A('GG'),.03,.10,y0,y1,1.30,1.56);bx(A('GG'),-.10,.06,y0,y1,.62,.78);bx(A('LG'),-.28,-.16,y0,y1,.55,.70)
  for z in(1.17,1.47,1.77):bx(A('GG'),-.345+.02*(z-1.17),-.30,y0,y1,z-.03,z+.03)
  for z in(.42,.72,1.02,1.32,1.62):   # rungs on the front edge
   x=float(np.interp(z,[.25,1.02,1.92],[.50,.44,.31]));y0,y1=Y(.66,.80);bx(A('DI'),x-.02,x+.012,y0,y1,z-.055,z+.055);bx(A('LG'),x-.01,x+.055,y0,y0+.02,z-.05,z-.03);bx(A('LG'),x-.01,x+.055,y1-.02,y1,z-.05,z-.03);bx(A('LG'),x+.035,x+.055,y0,y1,z-.05,z-.03)
  y0,y1=Y(.50,.63);A('GG').lathe((0,y0,T),(0,y1,T),[(0,.17),(.13,.17)],20)   # trunnion
 bx(A('GG'),-.52,-.22,-.63,.63,.25,.42);bx(A('HG'),-.64,-.58,-.30,.30,.25,.70)
 # ---- elevating mass
 W=E('WG');z0=1.88;R=.505;W.lathe((0,0,z0),(0,0,9),[(0,.47),(.015,.545),(.075,.545),(.08,R),(1.13,R),(1.135,.535),(1.215,.535),(1.22,.515)]+[(1.42+.58*math.sin(t),.515*max(math.cos(t),0)**.62) for t in np.linspace(0,math.pi/2-.03,9)],32)
 for z in(z0+.045,z0+1.175):rivets(E('LG'),.545 if z<2.5 else .535,z,26)
 rivets(E('LG'),R,z0+.36,16)
 for a,z in((20,2.62),(75,2.30),(130,2.62),(200,2.30),(250,2.62),(320,2.30)):   # lifting handles
  t=math.radians(a);c,s=math.cos(t),math.sin(t);n=np.array([c,s,0]);q=np.array([-s,c,0]);C=np.array([0,0,z])
  for w in(-.085,.085):E('HG').box(C+n*(R+.03)+q*w,(.07,.022,.03),(c,s,0),(-s,c,0))
  E('HG').box(C+n*(R+.058),(.02,.19,.03),(c,s,0),(-s,c,0))
 for i in range(8):   # latches of the radome joint
  t=2*math.pi*(i+.25)/8;c,s=math.cos(t),math.sin(t);E('LG').box((c*.555,s*.555,z0+1.175),(.05,.06,.13),(c,s,0),(-s,c,0))
 E('HG').loops([[(x,y,z) for x,y in((-.40,-.52),(.40,-.52),(.44,-.40),(.44,.40),(.40,.52),(-.40,.52),(-.46,.44),(-.46,-.44))] for z in(1.12,1.885)])
 E('GG').loops([[(-.44,y,.98),(.30,y,.98),(.42,y,1.13),(-.44,y,1.13)] for y in(-.36,.36)])
 L=lambda a,b,w=.055,h=.06:E('HG').obox(a,b,w,h)
 Fr={(sy,sz):(1.13,.15*sy,1.36+.15*sz) for sy in(-1,1) for sz in(-1,1)};Rr={(sy,sz):(.43,.37*sy,1.36+(.40 if sz>0 else -.27)) for sy in(-1,1) for sz in(-1,1)}
 for k in Fr:L(Rr[k],Fr[k])
 for sy in(-1,1):   # crossed braces on both sides, top and bottom
  L(Rr[sy,1],Fr[sy,-1],.03,.045);L(Rr[sy,-1],Fr[sy,1],.03,.045);L(Rr[sy,-1],Rr[sy,1],.05,.05);L(Fr[sy,-1],Fr[sy,1],.045,.045)
 for sz in(-1,1):L(Rr[-1,sz],Rr[1,sz]);L(Fr[-1,sz],Fr[1,sz],.045,.045);L(Rr[-1,sz],Fr[1,sz],.035,.03);L(Rr[1,sz],Fr[-1,sz],.035,.03)
 E('GG').lathe((1.10,0,1.36),(2,0,1.36),[(0,.115),(.01,.155),(.075,.155),(.085,.12)],18)
 D=[(-.12,.30),(-.10,.355),(.02,.355),(.025,.37),(.06,.37),(.065,.355),(.42,.355),(.425,.37),(.46,.37),(.465,.35),(.58,.33),(.60,.20)];E('GG').lathe((0,0,.80),(1,0,.80),D,24);E('DI').lathe((.60,0,.80),(1,0,.80),[(-.01,.17),(.03,.16),(.05,.09)],14);E('GM').lathe((.64,0,.80),(1,0,.80),[(0,.055),(.05,.05)],10)
 for a in range(6):t=2*math.pi*a/6;E('ST').lathe((.60,.245*math.cos(t),.80+.245*math.sin(t)),(1,.245*math.cos(t),.80+.245*math.sin(t)),[(-.02,.02),(.012,.016)],6,False)
 q=[(.52,-.16,1.02),(.62,-.27,1.10),(.60,-.30,1.24),(.50,-.24,1.33)]
 for a,b_ in zip(q,q[1:]):E('GM').obox(a,b_,.15,.07)   # ammunition chute
 # electro-optical sensor on the left side of the radome
 E('HG').obox((0,.46,2.78),(0,.70,2.78),.10,.12);E('HG').obox((0,.46,2.36),(0,.66,2.36),.07,.07);bx(E('LG'),-.16,.24,.66,.92,2.64,2.93);E('GL').lathe((.235,.79,2.79),(1,.79,2.79),[(0,.085),(.02,.085)],14);E('HG').lathe((.18,.79,2.79),(1,.79,2.79),[(0,.115),(.07,.115)],14)
 E('GG').obox((.05,.79,2.93),(.05,.79,3.02),.14,.14);E('WG').lathe((-.10,.74,2.34),(1,.74,2.34),[(0,.05),(.03,.11),(.22,.125),(.25,.115)],14);E('GL').lathe((.15,.74,2.34),(1,.74,2.34),[(-.02,.10),(.008,.10)],14)
 # ---- barrels
 for i in range(6):t=2*math.pi*i/6;B('GM').tube((.98,.052*math.cos(t),1.36+.052*math.sin(t)),(2.30,.052*math.cos(t),1.36+.052*math.sin(t)),.0195,8)
 B('GM').lathe((1.20,0,1.36),(2,0,1.36),[(0,.10),(.02,.10)],16);B('GM').lathe((1.62,0,1.36),(2,0,1.36),[(0,.082),(.045,.082)],16);B('GM').lathe((1.90,0,1.36),(3,0,1.36),[(0,.075),(.015,.088),(.40,.088),(.415,.08)],20)
 for j,x in enumerate((1.98,2.06,2.14,2.22)):
  for i in range(10):t=2*math.pi*(i+.5*(j%2))/10;c,s=math.cos(t),math.sin(t);B('DI').lathe((x,.084*c,1.36+.084*s),(x,.2*c,1.36+.2*s),[(0,.0155),(.0055,.0155)],6,False)
 B('DI').lathe((2.312,0,1.36),(3,0,1.36),[(0,.066),(.006,.066)],14)
 S.done();A.done(node+'_Train');E.done(node+'_Elev');B.done(node+'_Barrels');return M

def ram(name,node,loc,yaw,rng):
 """RAM Mk 49, 21 cells. Total height 3.4 m, box 1.42 x 1.36 m, scaled from photos 7694418 and 7694413. Details from photos 8738425 and 8738399."""
 M=Mount(name,loc,yaw);T=2.42;M.pivots(node,T,name,rng);S=M.part('base');A=M.part('train');E=M.part('elevation')
 S('HG').lathe((0,0,0),(0,0,1),[(0,1.22),(.08,1.24),(.10,1.24),(.11,.95),(.16,.93)],36);studs(S('GG'),1.10,.10,28,.022,.024)
 ring(S('CB'),1.36,.075,.075,20,205);ring(S('CR'),1.35,.055,.19,35,190);ring(S('CB'),1.36,.07,.07,225,350);ring(S('GG'),1.02,.035,.15,0,360,32,5)
 A('HG').lathe((0,0,.16),(0,0,1),[(0,.80),(.05,.80),(.06,.74),(.46,.60),(.56,.60)],28);bx(A('HG'),-.48,.48,-1.0,1.0,.70,.94);bx(A('GG'),-.40,.40,-.70,.70,.58,.71)
 for sg in(1,-1):
  Y=lambda a,b:(min(sg*a,sg*b),max(sg*a,sg*b));y0,y1=Y(.80,1.0);plate(A('HG'),[(-.48,.72),(.48,.72),(.50,1.2),(.36,2.35),(.20,2.74),(-.20,2.74),(-.36,2.35),(-.50,1.2)],y0,y1)
  for z,h,w in((.86,.30,.40),(1.26,.34,.42),(1.70,.30,.36),(2.08,.24,.31)):y0,y1=Y(1.0,1.09 if sg>0 else 1.14);bx(A('GG' if sg<0 else 'HG'),-w,w,y0,y1,z,z+h)
  for z in(.98,1.18,1.55,1.95):y0,y1=Y(1.09,1.12);bx(A('LG'),-.12,.12,y0,y1,z,z+.025)
  y0,y1=Y(.70,.82);A('GG').lathe((0,y0,T),(0,y1,T),[(0,.24),(.12,.24)],22);y0,y1=Y(1.0,1.05);A('GG').lathe((0,y0,T),(0,y1,T),[(0,.17),(.05,.15)] if sg>0 else [(0,.15),(.05,.17)],18)
 H,V=.71,.68;zc=T+.27;sec=lambda k,c:[(-H*k+c,-V*k),(H*k-c,-V*k),(H*k,-V*k+c),(H*k,V*k-c*1.5),(H*k-c*1.5,V*k),(-H*k+c*1.5,V*k),(-H*k,V*k-c*1.5),(-H*k,-V*k+c)]
 slab=lambda c,k,ch,x0,x1:E(c).loops([[(x,y,zc+z) for y,z in sec(k,ch)] for x in(x0,x1)])
 slab('LG',1,.17,-1.36,1.42)
 for x0,x1 in((-1.44,-1.34),(1.40,1.50)):slab('LG',1.045,.18,x0,x1)
 for x in(-.75,-.1,.6):slab('HG',1.012,.172,x,x+.05)
 rows=[(4,.50),(5,.25),(4,0),(5,-.25),(3,-.50)]
 for n,z in rows:
  for i in range(n):
   y=(i-(n-1)/2)*.265;E('RD').lathe((1.50,y,zc+z),(3,y,zc+z),[(-.02,.118),(.010,.118)],14,False);E('HG').lathe((1.51,y,zc+z),(3,y,zc+z),[(-.01,.099),(.008,.099),(.016,.06)],14,False);E('GG').lathe((-1.44,y,zc+z),(-3,y,zc+z),[(-.02,.105),(.012,.10)],10,False)
 bx(E('GG'),-.40,.40,-.52,.52,zc-V-.10,zc-V+.02);bx(E('HG'),-.9,-.3,H-.02,H+.06,zc+.05,zc+.33)
 for y in(-.45,.45):E('HG').obox((-1.2,y,zc+V+.03),(1.25,y,zc+V+.03),.05,.05)
 S.done();A.done(node+'_Train');E.done(node+'_Elev');return M

def essm(name,node,loc,yaw,rng):
 """Evolved Sea Sparrow launcher Mk 29: two boxes of four cells on a round column. Sizes scaled from photo 7694418, details from 9184796."""
 M=Mount(name,loc,yaw);T=1.80;M.pivots(node,T,name,rng);S=M.part('base');A=M.part('train');E=M.part('elevation')
 S('LG').lathe((0,0,0),(0,0,1),[(0,1.46),(.09,1.46),(.105,1.44),(.12,.62),(.16,.60)],40);studs(S('GG'),1.36,.10,40,.022,.028)
 A('HG').lathe((0,0,.16),(0,0,1),[(0,.52),(.05,.52),(.06,.47),(.98,.47),(1.0,.44)],26);bx(A('HG'),-.40,.40,-.26,.26,1.10,1.62);bx(A('HG'),.44,.52,-.16,.16,.45,.95);bx(A('LG'),-.52,-.44,-.12,.12,.55,1.0)
 for sg in(1,-1):y0,y1=sorted((sg*.20,sg*.27));plate(A('HG'),[(-.40,1.2),(.40,1.2),(.26,2.02),(-.26,2.02)],y0,y1)
 E('GG').lathe((0,-.31,T),(0,.31,T),[(0,.17),(.62,.17)],20);E('LG').lathe((0,-.19,T),(0,.19,T),[(0,.26),(.38,.26)],22)
 for y in(-.07,.07):   # hoses over the trunnion
  p=[(-.42,y,1.98),(-.34,y,2.32),(-.05,y,2.46),(.25,y,2.34),(.40,y,2.06)]
  for a,b in zip(p,p[1:]):E('DI').tube(a,b,.035,6)
 w,h=1.06,1.35;zc=T+.075;ch=.05
 for sg in(1,-1):
  yc=sg*(.30+w/2);sec=lambda k:[(yc-w/2*k+ch,zc-h/2*k),(yc+w/2*k-ch,zc-h/2*k),(yc+w/2*k,zc-h/2*k+ch),(yc+w/2*k,zc+h/2*k-ch),(yc+w/2*k-ch,zc+h/2*k),(yc-w/2*k+ch,zc+h/2*k),(yc-w/2*k,zc+h/2*k-ch),(yc-w/2*k,zc-h/2*k+ch)]
  sl=lambda c,k,x0,x1:E(c).loops([[(x,y,z) for y,z in sec(k)] for x in(x0,x1)])
  sl('HG',1,-1.86,1.76);sl('LG',1.022,-1.95,-1.85);sl('LG',1.022,1.70,1.79)
  for x in(-1.0,-.15,.8):sl('HG',1.008,x,x+.07)
  for i in(-1,1):   # covers of the cells: four domes in front, framed doors at the back
   for j in(-1,1):
    y=yc+i*w*.247;z=zc+j*h*.247;P=lambda k:[(y-w*.225*k,z-h*.225*k),(y+w*.225*k,z-h*.225*k),(y+w*.225*k,z+h*.225*k),(y-w*.225*k,z+h*.225*k)]
    def oc(k,c):q=P(k);o=[];[o.extend([tuple(np.array(q[m])+(np.array(q[m-1])-np.array(q[m]))/np.linalg.norm(np.array(q[m-1])-np.array(q[m]))*c),tuple(np.array(q[m])+(np.array(q[(m+1)%4])-np.array(q[m]))/np.linalg.norm(np.array(q[(m+1)%4])-np.array(q[m]))*c)]) for m in range(4)];return o
    E('LG').loops([[(x,a,b) for a,b in oc(k,c)] for x,k,c in((1.77,1,.09),(1.86,1,.09),(1.93,.93,.10),(1.985,.78,.11),(2.01,.55,.09))],True)
    E('HG').loops([[(x,a,b) for a,b in P(k)] for x,k in((-1.94,.98),(-1.985,.98))])
    E('GG').obox((-1.995,y-.16,z),(-1.995,y+.16,z),.03,.05);E('GG').obox((-1.996,y,z-.2),(-1.996,y,z+.2),.05,.03)
  bx(E('GG'),-1.98,-1.96,yc-.025,yc+.025,zc-h/2,zc+h/2);bx(E('DI'),1.76,1.80,yc-w/2+.03,yc+w/2-.03,zc-h/2+.03,zc+h/2-.03)
  for x in(-1.2,1.1):E('GG').box((x,yc,zc+h/2+.035),(.16,.05,.07))
 S.done();A.done(node+'_Train');E.done(node+'_Elev');return M

def gun25(name,node,loc,yaw,rng):
 """25 mm gun Mk 38 with its white electro-optical sight, as on the two stern sponsons in photo 7694418."""
 M=Mount(name,loc,yaw);T=1.60;M.pivots(node,T,name,rng);S=M.part('base');A=M.part('train');E=M.part('elevation')
 S('LG').lathe((0,0,0),(0,0,1),[(0,.70),(.04,.70),(.05,.63),(.42,.60),(.46,.64),(.50,.64)],28);studs(S('GG'),.665,.04,16,.016,.02);A('GG').lathe((0,0,.50),(0,0,1),[(0,.60),(.05,.60),(.07,.52)],26)
 A('LG').loops([[(x*k,y*k,z) for x,y in((-.44,-.36),(.40,-.36),(.48,-.24),(.48,.24),(.40,.36),(-.44,.36),(-.52,.26),(-.52,-.26))] for z,k in((.56,1),(1.0,.92),(1.22,.80))])
 for sg in(1,-1):y0,y1=sorted((sg*.21,sg*.31));plate(A('LG'),[(-.34,1.0),(.34,1.0),(.24,1.60),(.13,1.78),(-.13,1.78),(-.24,1.60)],y0,y1);y0,y1=sorted((sg*.31,sg*.35));A('GG').lathe((0,y0,T),(0,y1,T),[(0,.10),(.04,.10)],14)
 A('LG').obox((-.18,.30,1.12),(-.18,.62,1.30),.18,.16);A('LG').lathe((-.18,.62,1.22),(-.18,.62,3),[(0,.10),(.42,.10),(.45,.155),(.50,.165),(1.02,.165),(1.03,.155)]+[(1.10+.17*math.sin(t),.16*max(math.cos(t),0)**.7) for t in np.linspace(0,1.52,6)],20)   # sight
 A('GL').lathe((-.03,.62,1.98),(1,.62,1.98),[(0,.075),(.018,.07)],12);A('GM').tube((-.35,-.2,1.25),(-.62,-.36,.75),.03,6)
 bx(A('LG'),-.30,.26,-.66,-.36,1.02,1.42);bx(A('GG'),-.26,.22,-.672,-.655,1.08,1.36)
 bx(E('GG'),-.72,.42,-.13,.13,T-.12,T+.14);bx(E('LG'),-.50,.34,-.155,.155,T+.05,T+.20);bx(E('GM'),-.86,-.70,-.09,.09,T-.07,T+.09);bx(E('GG'),.10,.62,-.17,.17,T-.17,T-.05)
 E('GM').lathe((.38,0,T+.02),(5,0,T+.02),[(0,.075),(.22,.07),(.24,.042),(1.62,.034),(1.63,.05),(1.84,.05),(1.85,.03)],12);E('GM').obox((-.05,-.13,T+.02),(-.08,-.20,T-.08),.22,.12)
 S.done();A.done(node+'_Train');E.done(node+'_Elev');return M
