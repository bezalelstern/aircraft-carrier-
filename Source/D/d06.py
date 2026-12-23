"""D06. Island faces, aft platforms, front windows, booth, bow CIWS. T-07 to T-09, T-11, T-12, T-17 (roof lamps), T-18, T-19, T-24."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
IO=np.array([76.0,-28.55,20.]);OFF=Vector(IO);C='45'
arch=hidden('99F  D06 | superseded island faces and aft platforms');group('45   D06 | island faces and aft platforms')
before={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
from collections import Counter
from shapely.geometry import LineString,Polygon as SP
from shapely.ops import unary_union
ISL={'25','26','27','28','29','30','31','32','35','36','37','38','40'}
def loc(o):w=verts(o)-IO;return w
def pick(rx,test=lambda c,a,b:True,cols=ISL):
 r=[]
 for o in visible():
  if col(o).name[:2] in cols and re.match(rx,o.name) and o.parent is None:
   w=loc(o);a,b=w.min(0),w.max(0)
   if test((a+b)/2,a,b):r.append(o)
 return r
def kill(rx,test=lambda c,a,b:True,cols=ISL):
 L=pick(rx,test,cols)
 for o in L:retire(o,arch)
 return len(L)
def remap(L,fx=None,fy=None,fz=None):
 for o in L:
  solo(o);w=loc(o)
  for i,f in enumerate((fx,fy,fz)):
   if f:w[:,i]=np.interp(w[:,i],*f) if isinstance(f,tuple) else w[:,i]*f[1]+f[0]
  setverts(o,w+IO)
N=Counter()
# ---- T-08, T-09 hull numbers at the photo size
def span(L):W=np.vstack([loc(o) for o in L]);return W.min(0),W.max(0)
def fit(L,x0,x1,z0,z1):
 a,b=span(L);remap(L,[x0-a[0]*(x1-x0)/(b[0]-a[0]),(x1-x0)/(b[0]-a[0])],None,[z0-a[2]*(z1-z0)/(b[2]-a[2]),(z1-z0)/(b[2]-a[2])])
fit(pick(r'Port \| 78 relief'),1.83,7.06,2.60,7.46);fit(pick(r'Starboard \| 78 relief'),1.86,7.18,5.14,9.70)
N['port braces']+=kill(r'Port • rising brace',lambda c,a,b:b[2]<8)+kill(r'Wing \| (knee|base plate)')+kill(r'Lower return • knee')
# ladders beside the numbers
lad=pick(r'(Access • tread|Vertical access • stile|Attachment)',lambda c,a,b:-.95<c[0]<-.1 and c[1]>4 and b[2]<11);remap(lad,[.38,1])
lad=pick(r'(Access • tread|Vertical access • stile|Attachment)',lambda c,a,b:-2.9<c[0]<-1.9 and c[1]<-4 and b[2]<11);remap(lad,[3.03,1]);N['starboard ladder']+=len(lad)
low=pick(r'STB \| (outward lamp|utility box|utility cap)',lambda c,a,b:c[0]>3 and 5<c[2]<5.9);remap(low,None,None,[-1.05,1])
kill(r'Tower • shallow fixture',lambda c,a,b:c[2]>5 and 1.5<c[0]<7.5)
# ---- T-07 one starboard gallery
N['lower starboard gallery']+=kill(r'STB \| (stepped balcony|weather shield|top fold|shield weld|lower return|recessed gallery|recessed upright|outrigger|lower lip|conduit|cross member|inner railing)',lambda c,a,b:b[2]<10.35)
N['inner rails']+=kill(r'STB \| inner railing')
remap(pick(r'STB \| (weather shield|top fold|shield weld)',lambda c,a,b:a[2]>10.2 and b[2]<11.9),None,None,([10,10.35,11.35,11.62,13],[10,10.35,11.72,11.99,13]))
for x in(-.6,1.9,4.6,6.2):bar('Starboard gallery | support knee',(x,-6.7,10.25),(x,-4.5,9.80),.12,.22,'H',(1,0,0))
for x,l,h in((-.2,.9,1.2),(1.5,.55,.8),(3.6,1.3,1.0),(5.6,.7,1.45)):box('Starboard gallery | equipment',x,-5.35,10.36,l,.42,h,'B')
N['extra port level']+=kill(r'(Wing \||Gallery •)',lambda c,a,b:a[2]>16.2 and c[0]<1 and c[1]>5)
# aft ends of the port shields draw in toward the shell, 1.7 m at x -4.5
for o in pick(r'(Wing|Gallery) ',lambda c,a,b:a[2]>10.0 and b[2]<17 and b[0]<2.6 and a[0]<1 and b[1]>5,{'30','36'}):
 solo(o);w=loc(o);w[:,1]-=1.9*np.clip((1-w[:,0])/6,0,1.1)*np.clip((w[:,1]-4.2)/3.4,0,1);setverts(o,w+IO);N['port shields']+=1
# ---- T-19 warning text, stencil block letters
GL={'B':[[(0,0),(0,6),(2.6,6),(3.4,5.2),(3.4,3.8),(2.6,3)],[(0,3),(2.6,3),(3.4,2.2),(3.4,.8),(2.6,0),(0,0)]],'E':[[(3.4,0),(0,0),(0,6),(3.4,6)],[(0,3),(2.7,3)]],'W':[[(0,6),(.9,0),(2.2,4),(3.5,0),(4.4,6)]],'A':[[(0,0),(0,4.6),(1.2,6),(2.4,6),(3.6,4.6),(3.6,0)],[(0,2.4),(3.6,2.4)]],
'R':[[(0,0),(0,6),(2.6,6),(3.4,5.2),(3.4,3.6),(2.6,2.8),(0,2.8)],[(2,2.8),(3.4,0)]],'O':[[(.9,0),(2.7,0),(3.6,.9),(3.6,5.1),(2.7,6),(.9,6),(0,5.1),(0,.9),(.9,0)]],'F':[[(0,0),(0,6),(3.3,6)],[(0,3),(2.6,3)]],'J':[[(0,1.6),(0,.9),(.9,0),(2.1,0),(3,.9),(3,6)]],'T':[[(0,6),(3.6,6)],[(1.8,6),(1.8,0)]],
'L':[[(0,6),(0,0),(3.1,0)]],'S':[[(3.4,5),(2.6,6),(.8,6),(0,5.2),(0,3.8),(.8,3),(2.6,3),(3.4,2.2),(3.4,.8),(2.6,0),(.8,0),(0,1)]],'P':[[(0,0),(0,6),(2.6,6),(3.4,5.2),(3.4,3.6),(2.6,2.8),(0,2.8)]],'N':[[(0,0),(0,6),(3.5,0),(3.5,6)]],'D':[[(0,0),(0,6),(2.3,6),(3.5,4.8),(3.5,1.2),(2.3,0),(0,0)]]}
W_={k:max(p[0] for s in v for p in s) for k,v in GL.items()}
def text(n,t,x0,x1,z0,z1):
 """x0 is the left edge seen from port, i.e. the forward end"""
 u=sum((W_[c]+2.0) if c!=' ' else 3.0 for c in t)-2.0+1.1;sx=(x0-x1)/u;sz=(z1-z0)/7.1;at_=.55
 for c in t:
  if c==' ':at_+=3.0;continue
  g=unary_union([LineString(s).buffer(.55,cap_style=2,join_style=2,mitre_limit=1.6) for s in GL[c]]);w=W_[c]
  if c in 'ABDOPR':g=g.difference(SP([(w*.42,-2),(w*.42+.5,-2),(w*.42+.5,8),(w*.42,8)]))
  for q in ([g] if g.geom_type=='Polygon' else list(g.geoms)):
   if q.area<.2:continue
   p=[(x0-(at_+a)*sx,z0+(b+.55)*sz) for a,b in list(q.exterior.coords)[:-1]]
   o=finish(extr(n,p,4.565,4.60,1,C),'Y')
  at_+=w+2.0
remap(pick(r'Port • lift trunk',cols={'24'}),([-2.1,-.5],[-1.45,-.5]))
N['old text']+=kill(r'Port • (BEWARE|PROPELLERS)');text('Port | BEWARE OF JET BLAST','BEWARE OF JET BLAST',-1.50,-7.78,6.62,7.12);text('Port | PROPELLERS AND ROTORS','PROPELLERS AND ROTORS',-1.52,-8.62,5.90,6.42)
remap(pick(r'Service trunk • (pipe|spacer)',lambda c,a,b:c[1]>4),[.75,1])
remap(pick(r'(Conduit • clip|Deck • conduit)',lambda c,a,b:c[1]>4 and -2<c[0]<-1.7),[.72,1])
kill(r'Conduit • clip|Deck • conduit',lambda c,a,b:c[1]>4 and -7.3<c[0]<-6.9)
# ---- T-12 front windows from explicit pane lists
def front(tag,panes,y0,y1,xb,xt,zb,zg0,zg1,zt):
 """panes seen in photo 17; opaque posts and a brow close the rest of the sloped front"""
 X=lambda z:xb+(xt-xb)*(z-zb)/(zt-zb)
 e=[y0]+[v for p in panes for v in p]+[y1]
 for a,b in zip(e[::2],e[1::2]):
  if b-a>.03:bar(tag+' | front post',(X(zg0)-.02,(a+b)/2,zg0),(X(zg1)-.02,(a+b)/2,zg1),b-a,.17,'C',(1,0,0))
 bar(tag+' | front brow',(X((zg1+zt)/2)-.02,y0,(zg1+zt)/2),(X((zg1+zt)/2)-.02,y1,(zg1+zt)/2),zt-zg1,.19,'C',(1,0,0)) if 0 else hull(tag+' | front brow',[(X(z)+d,y,z) for d in(-.1,.075) for y,z in((y0,zg1-.02),(y1,zg1-.02),(y1,zt),(y0,zt))],[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],'C')
 for a,b in panes:
  m=(a+b)/2;d=X(zg0+.1)+.05;beam(tag+' | front wiper',(d,m-.28,zg0+.05),(X(zg1-.12)+.06,m+.05,zg1-.1),.016,'B',5)
  beam(tag+' | front handrail',(X(zg1)+.13,a+.05,zg1+.12),(X(zg1)+.13,b-.05,zg1+.12),.018,'C',5)
NP=[(-8.02,-6.55),(-6.28,-4.95),(-4.59,-2.85),(-2.53,-.80),(-.53,1.20),(1.46,3.17),(3.52,5.24),(5.62,7.0)]
fr=lambda c,a,b:c[0]>10.75 and b[1]<7.45 and a[1]>-8.9
N['front uprights']+=kill(r'Navigation • (upright|window wiper|wiper blade)',fr);N['front uprights']+=kill(r'Flight control • (upright|window wiper|wiper blade)',lambda c,a,b:c[0]>10.75 and a[1]>1.5 and b[1]<7.35)
front('Navigation',NP,-8.28,7.12,10.93,11.56,14.2,14.26,14.90,15.20);front('Flight control',[(1.98,3.10),(3.45,5.22),(5.60,6.86)],1.74,7.05,10.86,11.17,16.42,16.60,17.62,17.84)
# ---- T-18 deck control booth at the forward port corner
kill(r'Tower • (service cabinet|cabinet lip|face|latch)',lambda c,a,b:c[0]>6 and c[1]>4.3);kill(r'Deck door',lambda c,a,b:c[0]>7 and c[1]>4.3)
def closed(n,v,f,c):
 return hull(n,v,f,c)
b0,b1=(6.42,8.34);y0,y1=4.52,6.05
pr=[(y0,0),(y1,0),(y1,1.05),(y1-.42,2.28),(y0,2.36)]
finish(extr('Deck booth | shell',pr,b0,b1,0,C),'C');finish(extr('Deck booth | roof lip',[(y0,2.34),(y1-.30,2.25),(y1-.30,2.33),(y0,2.42)],b0-.08,b1+.08,0,C),'B')
sl=lambda z:y1-.42*(z-1.05)/1.23
for a,b in((6.56,7.30),(7.44,8.20)):hull('Deck booth | sloped window',[(x,sl(z)+d,z) for d in(-.03,.035) for x,z in((a,1.18),(b,1.18),(b,2.10),(a,2.10))],[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],'G')
for x,s in((b1,1),(b0,-1)):box('Deck booth | end window',x,5.10,1.22,.07,.78,.80,'G')
box('Deck booth | door',b1,5.10,.10,.05,.72,1.0,'B')
# ---- T-11 aft platforms
N['aft stages']+=kill(r'(Aft \| (recessed intermediate stage|fascia|stage knee|outer casing|louver|post|recessed backing)|Return \||Stern wing \|)',cols={'38'})+kill(r'(Return • |Aft pod • )',cols={'27','31','38'})
N['aft chase']+=kill(r'Aft support • upper chase')
def deck(n,p,h,t=.16,c='B',rail_=None,H=.95):
 slab(n,p,h-t,t,c)
 if rail_:railings(n+' rail',rail_,h,H,False,1.25)
deck('Aft | lower walkway',[(-9.0,2.7),(-10.55,2.7),(-10.55,-2.1),(-9.0,-2.1)],6.02,.16,'B',[(-10.47,2.6),(-10.47,-1.95)])
deck('Aft | upper walkway',[(-8.9,2.35),(-10.45,2.35),(-10.45,-1.9),(-8.9,-1.9)],10.36,.18,'C',[(-9.3,2.27),(-10.37,2.27),(-10.37,-1.82),(-9.3,-1.82)])
for y in(-1.6,.2,2.0):bar('Aft | walkway knee',(-10.3,y,10.22),(-9.05,y,9.2),.1,.2,'H',(0,1,0));bar('Aft | walkway knee',(-10.4,y,5.9),(-9.05,y,4.9),.1,.2,'H',(0,1,0))
# two port platforms for the dish units, deep plate gussets
for z,a,b,xa in((9.26,2.05,5.25,-12.75),(6.66,2.25,5.75,-12.75)):
 q=[(-8.95,a),(-8.95,b-.5),(-9.5,b),(xa,b),(xa,a)];slab('Aft | dish platform',q,z-.34,.34,'C');railings('Aft | dish platform rail',[(-9.6,b-.08),(xa+.08,b-.08),(xa+.08,a+.08),(-9.6,a+.08)],z,.95,False,1.2)
 for y in(a+.35,min(4.2,b-.7)):hull('Aft | dish gusset',[(-8.95,y-.05,z-.32),(xa+.5,y-.05,z-.32),(-8.95,y-.05,z-1.75),(-8.95,y+.05,z-.32),(xa+.5,y+.05,z-.32),(-8.95,y+.05,z-1.75)],[(0,1,2),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],'H')
u=pick(r'Aft • (drum|face|rotating foot|yoke)',lambda c,a,b:b[2]>9.15);remap(u,[-.85,1],[.0,1],[.07,1]);u=pick(r'Aft • (drum|face|rotating foot|yoke)',lambda c,a,b:b[2]<9);remap(u,[-.95,1],[.45,1],[.12,1])
# braced balcony with its dome
z=12.72;xa=-13.0
slab('Aft | balcony',[(-8.6,2.6),(xa,2.6),(xa,-1.75),(-8.6,-1.75)],z-.17,.17,'C');railings('Aft | balcony rail',[(-9.35,2.52),(xa+.08,2.52),(xa+.08,-1.67),(-9.35,-1.67)],z,.95,False,1.15)
for y in(2.35,-1.5):bar('Aft | balcony brace',(-9.15,y,15.35),(-11.2,y,z+.02),.16,.16,'C',(0,1,0))
for y in(2.3,.4,-1.45):bar('Aft | balcony knee',(xa+.4,y,z-.15),(-9.1,y,z-1.1),.1,.22,'H',(0,1,0))
spin('Aft | balcony dome',-11.5,-.07,z-.02,[(0,.70),(.10,.76),(1.18,.76),(1.45,.70),(1.70,.54),(1.86,.30),(1.94,.06)],'A',28)
for q in(.2,.55):box('Aft | balcony lamp box',-9.75,2.15,z+q*1.5,.5,.8,.34,'C')
beam('Aft | balcony lamp stand',(-9.75,2.15,z-.02),(-9.75,2.15,z+1.2),.05,'B')
# starboard platform with a solid chamfered fascia and one large dome
def ring(p,h):return (p,h)
top_=[(-8.3,-4.3),(-8.3,-5.75),(-12.5,-5.75),(-13.15,-5.1),(-13.15,-2.5),(-12.5,-1.95),(-8.95,-1.95),(-8.95,-4.3)]
bot_=[(-8.3,-4.3),(-8.3,-5.35),(-11.7,-5.35),(-12.3,-4.8),(-12.3,-2.8),(-11.7,-2.25),(-8.95,-2.25),(-8.95,-4.3)]
loft('Aft | starboard platform',[(bot_[::-1],6.30),(top_[::-1],7.10),(top_[::-1],7.74)],'A');slab('Aft | starboard platform lip',[(x*1.0,y) for x,y in top_],7.72,.06,'B')
railings('Aft | starboard platform rail',[(-8.4,-5.67),(-12.46,-5.67),(-13.07,-5.06),(-13.07,-2.54),(-12.46,-2.03),(-9.3,-2.03)],7.78,.93,False,1.2)
spin('Aft | starboard dome',-11.4,-4.0,7.70,[(0,.98),(.95,.98),(1.0,1.04),(2.05,1.34),(2.25,1.33),(2.65,1.16),(2.98,.85),(3.20,.48),(3.31,.08)],'A',32)
# ladder from the lower walkway to the starboard platform
for y in(-1.75,-1.2):beam('Aft | flight string',(-10.3,y,6.0),(-10.3,y-.6,7.78),.04,'B',6)
# ---- upper aft: brow under the port-aft upper array, stepped recess, starboard-aft landing with searchlight
p0,p1=np.array((-3.5,4.72)),np.array((-9.35,1.25));d=(p1-p0)/np.linalg.norm(p1-p0);nn=np.array((d[1],-d[0]));nn*=1 if nn@np.array((-1,1.))>0 else -1
slab('Upper aft | brow',[tuple(p0),tuple(p1),tuple(p1-nn*1.75),tuple(p0-nn*1.25)],17.90,.20,'C')
cr=bpy.data.objects['Crown | stepped prism'];ac=cr.copy();ac.data=cr.data.copy();ac.name='D05 | crown prism';arch.objects.link(ac);solo(cr)
q0,q1=p0+d*-.1-nn*.0,p1+d*.8
def cutter(poly,h0,h1):
 o=slab('cut',poly,h0,h1-h0)
 return o
cl=[cutter([tuple(p0-nn*1.05),tuple(q1-nn*1.05),tuple(q1+nn*1.5),tuple(p0+nn*1.5)],16.62,17.92)]
bpy.context.view_layer.update()
for q in cl:
 m=cr.modifiers.new('cut','BOOLEAN');m.operation='DIFFERENCE';m.solver='EXACT';m.object=q
bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(cr.evaluated_get(bpy.context.evaluated_depsgraph_get()));cr.modifiers.clear();cr.data=me
for q in cl:bpy.data.objects.remove(q)
for t in(1.7,4.1):c_=p0+d*t-nn*1.08;a_=c_-d*.42;b_=c_+d*.42;bar('Upper aft | recess window',(*a_,17.25),(*b_,17.25),.12,.62,'G')
slab('Upper aft | starboard landing',[(-6.2,1.05),(-8.6,1.05),(-9.4,.3),(-9.4,-1.05),(-6.2,-1.05)],18.48,.42,'C');box('Upper aft | searchlight foot',-8.25,-.45,18.88,.75,.75,1.05,'C');beam('Upper aft | searchlight drum',(-8.85,-.45,20.2),(-7.75,-.45,20.2),.42,'W',18);beam('Upper aft | searchlight lens',(-8.92,-.45,20.2),(-8.82,-.45,20.2),.36,'G',18)
for y in(-.95,-.5):beam('Upper aft | ladder stile',(-7.62,y,16.55),(-7.62,y,18.52),.03,'C',6)
for i in range(6):beam('Upper aft | ladder rung',(-7.62,-.95,16.8+.3*i),(-7.62,-.5,16.8+.3*i),.02,'C',5)
# ---- T-17 lamp housing over the aft roof and lamp rows on the forward edges
N['roof lamps']+=kill(r'(Light bank|Lamp •|Signal lamp|Signal light)',lambda c,a,b:b[0]<2 and a[2]>21.5)+kill(r'Bridge • small dome',lambda c,a,b:c[0]<-1.5 and c[2]>21.5)+kill(r'Roof • (stalk|taper|whisker)',lambda c,a,b:c[0]<0 and c[2]>21.5)+kill(r'Crown \| roof guard',lambda c,a,b:c[0]<-.2)
oa=[(-.25,4.50),(-7.33,.85),(-7.33,-1.0),(-1.35,-4.46),(-.25,-4.62)];sh=SP(oa);inn=list(sh.buffer(-.42,join_style=2).exterior.coords)[:-1]
slab('Roof housing | lamp recess',inn[::-1],21.86,.80,'S');slab('Roof housing | cover',list(sh.buffer(.10,join_style=2).exterior.coords)[:-1][::-1],22.62,.44,'C')
k_=0
for a,b in zip(oa[:4],oa[1:4]+[oa[4]]):
 a,b=np.array(a),np.array(b);L=np.linalg.norm(b-a);t=(b-a)/L;o_=np.array((-t[1],t[0]));o_*=1 if o_@((a+b)/2-np.array((-3.,0)))>0 else -1;m=int((L-.5)/.58)
 for i in range(m):
  p=a+t*(L/2+(i-(m-1)/2)*.58);beam('Roof housing | lamp',(*(p-o_*.46),22.24),(*(p-o_*.14),22.24),.17,'K',12);beam('Roof housing | lens',(*(p-o_*.15),22.24),(*(p-o_*.11),22.24),.135,'W',12);k_+=1
 for q in(a+t*.12,b-t*.12):beam('Roof housing | corner post',(*(q-o_*.22),21.85),(*(q-o_*.22),22.66),.06,'C',6)
def lamps(n,pts,z,dirv,r=.17):
 dv=np.array(dirv,float)
 for x,y in pts:
  beam(n+' | lamp foot',(x,y,z-(.36 if z>22 else .70)),(x,y,z-.1),.035,'B',6);beam(n+' | lamp body',(x-dv[0]*.16,y-dv[1]*.16,z),(x+dv[0]*.14,y+dv[1]*.14,z),r,'K',12);beam(n+' | lamp glass',(x+dv[0]*.13,y+dv[1]*.13,z),(x+dv[0]*.165,y+dv[1]*.165,z),r*.8,'W',12)
lamps('Crown front',[(9.18,y) for y in np.linspace(-4.2,1.2,9)],22.24,(1,0))
kill(r'Floodlight •',lambda c,a,b:c[0]>9.4 and c[1]>1 and a[2]>17.5)
lamps('Flight control front',[(10.92,y) for y in np.linspace(2.05,6.9,8)],18.52,(1,0));
# flood platforms on both sides of the crown front
for s,xa,xb,ya,yb,z in((1,5.0,7.2,1.55,4.25,20.52),(-1,7.0,9.1,-4.55,-6.75,20.55)):
 lo,hi=sorted((ya,yb));slab('Crown | flood platform',[(xa,lo),(xb,lo),(xb,hi),(xa,hi)],z-.14,.14,'C')
 e=yb-s*.07;railings('Crown | flood platform rail',[(xb-.07,ya+s*.1),(xb-.07,e),(xa+.07,e),(xa+.07,ya+s*.1)],z,.95,False,1.1)
 for x in(xa+.3,xb-.3):bar('Crown | flood platform knee',(x,yb-s*.35,z-.1),(x,ya-s*.1,z-1.25),.1,.18,'H',(1,0,0))
 lamps('Crown flood',[(xb-.32,ya+s*(.55+.55*i)) for i in range(4)],z+.66,(1,0),.17)
 box('Crown flood | cabinet',xa+.6,(ya+yb)/2,z-.02,.6,.8,1.0,'C')
# ---- crown domes to the measured diameter and place
def dome_group(test):return pick(r'(Roof dome|Cupola • retaining ring|Dome)',test)
aft=dome_group(lambda c,a,b:-5.3<c[0]<-1.5 and c[2]>21.6);kills=[retire(o,arch) for o in aft]
rod=pick(r'Cupola|Roof dome',lambda c,a,b:c[0]<-1.5 and c[2]>21.6);print('aft dome parts',len(aft),'left',[o.name for o in rod])
def crown_dome(n,x,y,z0,zw,top,rb,rw):
 h=top-zw;spin(n,x,y,z0,[(0,rb*.97),(zw-z0-1.45,rb),(zw-z0-.10,rw*.985),(zw-z0,rw)]+[(zw-z0+h*math.sin(t),max(.05,rw*math.cos(t))) for t in np.linspace(.12,math.pi/2,9)],'A',40);spin(n+' | seam',x,y,zw-.03,[(0,rw+.012),(.06,rw+.012)],'C',40)
crown_dome('Crown | aft dome',-3.32,.0,23.04,24.52,25.95,1.55,1.94)
fw=dome_group(lambda c,a,b:3<c[0]<8 and c[2]>21.6 and b[0]-a[0]>2.4);[retire(o,arch) for o in fw];print('fwd dome parts',len(fw))
crown_dome('Crown | forward dome',5.62,-1.55,21.88,24.46,26.55,1.62,1.89)
# ---- T-24 bow CIWS on the upper deck of its sponson
gun=pick(r'Fore starboard • (pedestal)',cols={'20'});G=np.vstack([verts(o) for o in gun]);c=(G.min(0)+G.max(0))/2;D=np.array((268.0-c[0],-25.3-c[1],16.42-G[:,2].min()))
for o in gun:solo(o);setverts(o,verts(o)+D)
OFF=Vector((0,0,0));box('Bow CIWS | plinth',268.0,-25.3,15.62,3.0,2.5,.82,'H');print('CIWS moved',len(gun),D.round(2))
OFF=Vector(IO)
bpy.context.view_layer.update();print(dict(N));print('turned',repair(ISL|{'45','20'}));m,l=reseat(ISL|{'45','20'},.7);print('Reseated',len(m),sorted(m)[:30],'left',len(l),l[:20])
bpy.context.view_layer.update();after={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
print('Changed',dict(Counter(col(bpy.data.objects[n]).name[:3] for n,s in before.items() if n in bpy.data.objects and after.get(n)!=s)))
save('D06','Island faces, aft platforms, front windows, booth and bow CIWS')
