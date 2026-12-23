"""Port side. x positions read from the rectified overhead photo."""
def T(P,*xs):return [P.tx(x) for x in xs]
# aft port corner and quarter deck
L=Line([(31.3,34.7),(38.2,38.5),(47.7,38.5)],1);B=Bay('port 32-48',L)
catwalk(B,.4,L.L-.1,rafts=T(L,37.1,38.9,40.7,42.5,44.3,46.1),ladders=T(L,33.6),seed=1,bulwark=[(1.,5.2)])
bottles(B,*T(L,36.5,39.2),d=1.5);B.done()
L=Line([(74.3,38.5),(89,38.5)],1);B=Bay('port 74-89',L)
catwalk(B,.1,T(L,79.2)[0],seed=2,dense=1.25)
platform(B,[(79.2,38.2),(79.2,40.6),(86.6,43.0),(87.8,43.0),(87.8,38.2)],ZF,1,knees=[(80.6,40.6,2.6),(83.6,41.6,2.8),(86.8,42.6,3.0)],skip=(0,3,4))
D_=Line([(79.4,40.55),(86.7,42.95)],1);Q=B.p;B.p=D_
for t in(1.0,2.85,4.7,6.55):raft(B,t,d=.72)
B.p=Q
for x in(80.6,82.4,85.2,86.9):B('lockers','Haze Gray').box((x,38.9,ZF+.45),(1.1,.6,.9))
B.done()
L=Line([(89,40.1),(105.1,40.1),(112.4,37.0)],1);B=Bay('port 89-112',L)
t1=T(L,111.8)[0];catwalk(B,0,t1,rafts=T(L,90.8,98.2,101.0),ladders=T(L,102.6),seed=3,bulwark=[(3.2,6.2)])
platform(B,[(103.3,41.8),(105.0,42.2),(113.2,42.2),(113.2,38.4),(111.6,39.0),(105.6,41.8)],ZF,1,knees=[(105.2,41.9,2.8),(108.8,41.9,2.8),(112.2,41.9,3.2)],skip=(3,4,5))
Q=B.p;B.p=Line([(103,42.2),(113.2,42.2)],1)
for x in(105.7,107.6,109.5,111.4):raft(B,x-103,d=.70)
B.p=Line([(105.8,42.2),(113.2,42.2)],1);bottles(B,.2,7.2,d=-.35);B.p=Q
B('deck extensions','Buff Deck').prism([(107.6,39.05),(111.3,37.5),(111.3,41.0),(107.6,41.0)],18.98,19.10);B('platform plates','Haze Gray Hull').prism([(107.6,39.05),(111.3,37.5),(111.3,41.0),(107.6,41.0)],18.80,18.98)
for x in(107.8,111.1):B('stanchions','Haze Gray').tube((x,40.8,ZF),(x,40.8,18.8),.07)
B.done()
L=Line([(112.4,37.0),(179.8,37.0)],1);B=Bay('port 112-126',L)
catwalk(B,.8,T(L,126.0)[0],rafts=T(L,113.9,119.2,121.0),seed=4,dense=1.2)
# satellite dome platform: 15.1 m, dome 3 m
platform(B,[(115.0,38.9),(115.0,42.8),(117.8,42.8),(117.8,38.9)],15.15,1,knees=[(115.4,42.5,2.4),(117.4,42.5,2.4)],skip=(3,))
stair(B,(119.2,39.4,15.2),(119.2,39.4+.01,15.2),.01,1,1) if 0 else None
for e in(-.22,.22):B('stairs','Haze Gray').tube((118.05,38.95+e,15.2),(118.05,38.95+e,18.9),.03)
for i in range(11):B('stairs','Haze Gray').box((118.05,38.95,15.45+i*.3),(.04,.44,.04))
B('platform plates','Haze Gray Hull').prism([(114.9,33),(114.9,39.0),(118.4,39.0),(118.4,33)],14.95,15.10)
platform(B,[(122.3,38.8),(122.3,41.2),(124.9,41.2),(124.9,38.8)],ZF,1,knees=[(123.6,41,2.4)],skip=(3,));B.done()
B=Bay('port 126-139',L)   # wide platform with landing gear, rafts outboard
catwalk(B,*T(L,126.0,139.2),seed=5,ladders=T(L,126.9))
platform(B,[(126.0,38.7),(127.2,41.6),(138.0,41.6),(139.6,40.2),(139.2,38.7)],ZF,1,knees=[(127.6,41.4,2.8),(131,41.4,2.8),(134.4,41.4,2.8),(137.6,41.4,2.8)],skip=(4,))
B('deck extensions','Buff Deck').prism([(127.7,37.3),(137.6,37.3),(137.6,40.7),(127.7,40.7)],18.98,19.10);B('platform plates','Haze Gray Hull').prism([(127.7,37.3),(137.6,37.3),(137.6,40.7),(127.7,40.7)],18.80,18.98)
for x in(127.9,131.1,134.3,137.4):
 for y in(39.0,40.5):B('stanchions','Haze Gray').tube((x,y,ZF),(x,y,18.8),.07)
W=[(132.6,40.7),(134.1,38.9),(136.4,38.9),(137.3,40.7)]   # folded wind screen seen as a trapezoid
for a,b in zip(W,W[1:]):B('wind screen','Haze Gray').obox((*a,19.45),(*b,19.45),.08,.70)
Q=B.p;B.p=Line([(126,41.6),(140,41.6)],1)
for x in(132.0,133.9,135.8,137.6):raft(B,x-126,d=.70)
bottles(B,12.1,13.4,d=-.5);B.p=Q;B.done()
B=Bay('port 139-157',L);catwalk(B,*T(L,139.2,156.4),seed=6,ladders=T(L,153.4),bulwark=[T(L,147.4,152.0)]);B.done()
B=Bay('port 156-180',L);catwalk(B,*T(L,156.4,179.6),rafts=T(L,161.8,163.5),seed=7,dense=1.1,ladders=T(L,171.6))
# optical landing aid: outboard platform with lens tower
platform(B,[(156.2,38.8),(156.2,45.1),(159.9,45.1),(159.9,38.8)],17.3,1,knees=[(156.5,44.8,3.4),(158.1,44.8,3.4),(159.6,44.8,3.4)],skip=(3,))
g=B('landing aid','Haze Gray');g.box((158.2,43.2,18.86),(2.9,1.1,3.2));g.box((158.2,43.2,20.55),(3.1,1.3,.12));B('landing aid lens','Glass').box((158.2,42.62,19.1),(.5,.08,2.4))
for e in(-1,1):B('landing aid','Gear Gray').box((158.2+e*.85,42.64,19.1),(.9,.10,.34));g.obox((158.2+e*1.3,42.7,17.35),(158.2+e*1.3,41.0,19.9),.1,.1)
g.box((156.85,41.8,17.9),(.9,5.6,.10));[g.box((157.6,40.0+i*.9,17.75),(.8,.6,.8)) for i in range(3)]
# close-in gun platform
FL=12.50
platform(B,[(164.0,30.5),(164.0,43.5),(172.7,43.5),(172.7,30.5)],FL,1,knees=[(164.4,43.0,3.2),(167.2,43.0,3.2),(169.9,43.0,3.2),(172.3,43.0,3.2)],skip=(0,2,3),t=.30)
g=B('gun house','Haze Gray');g.prism([(166.3,36.0),(166.3,42.7),(171.5,42.7),(171.5,36.0)],FL-.02,14.05)
for x,e in((166.3,-1),(171.5,1)):g.loops([[(x-e*.05,y,14.0),(x+e*.05,y,14.0),(x+e*.62,y,15.25),(x+e*.52,y,15.25)] for y in(38.6,42.7)])
g.loops([[(x,42.62,14.0),(x,42.72,14.0),(x,43.0,14.62),(x,42.9,14.62)] for x in(166.3,171.5)])
B('platform plates','Haze Gray Hull').box((168.35,43.47,13.0),(8.7,.08,1.0))
stair(B,(165.1,43.0,FL),(165.1,38.7,ZF-.05),.9,1,12)
def place(L_,frm,to,k):
 frm,to=np.array(frm),np.array(to)
 for o in L_:solo(o);w=verts(o);setverts(o,(w-frm)*k+to);paint(o,mat(o))
place(UNIT['ciws'],(169.0,39.0,16.0),(169.0,40.7,14.05),1.27);place(UNIT['dome'],(119.0,40.0,16.6),(116.4,41.35,15.13),1.25)
# lower gallery aft of the gun
platform(B,[(153.2,29.6),(153.2,38.3),(164.0,38.3),(164.0,29.6)],13.05,1,knees=[(154,38,2.6),(157.4,38,2.6),(160.8,38,2.6)],skip=(0,2,3))
g=B('lower house','Haze Gray');g.prism([(156.3,29.6),(156.3,36.4),(163.9,36.4),(163.9,29.6)],13.0,16.9)
g=B('lower house doors','Gear Gray')
for x in(158.0,161.2):g.box((x,36.42,14.15),(.85,.06,1.9))
g=B('cabinets','Haze Gray')
for x in(157.0,159.4,162.6):g.box((x,36.55,14.3),(.7,.34,1.3))
stair(B,(154.0,37.6,13.05),(150.4,37.6,17.1),.8,1,10);platform(B,[(148.6,36.0),(148.6,38.6),(150.6,38.6),(150.6,36.0)],17.1,1,skip=(1,2),rail=False)
platform(B,[(175.0,38.7),(175.0,40.5),(177.4,40.5),(177.4,38.7)],ZF,1,knees=[(176.2,40.3,2.2)],skip=(3,));B('lockers','Haze Gray').box((176.2,39.8,ZF+.5),(1.3,.7,1.0))
# round sponson with the tilted reflector
h=[(192.1+2.05*math.cos(a),43.0+2.05*math.sin(a)) for a in np.linspace(0,math.pi,13)];platform(B,h+[(190.05,38.6),(194.15,38.6)],15.95,1,knees=[(190.9,43.6,3.6),(192.1,44.6,3.8),(193.3,43.6,3.6)],skip=(13,))
g=B('reflector mount','Haze Gray');g.lathe((192.1,43,15.95),(192.1,43,17.6),[(0,.55),(.2,.55),(.25,.34),(1.3,.30),(1.65,.42)],14);g.box((192.1,43,17.9),(1.2,.9,.6));g.obox((192.1,43.2,17.6),(192.1,44.2,16.9),.25,.3)
g=B('reflector','Radome Gray');c=Vector((192.1,43.45,18.75));n=Vector((0,.80,.60)).normalized();r=Vector((1,0,0));u=n.cross(r);g.loops([[c+r*a*q+u*b*q+n*d for a,b in((-1.15,-1.05),(1.15,-1.05),(1.15,1.05),(-1.15,1.05))] for d,q in((-.10,.5),(.0,.96),(.10,1.0))])
B.done()
# quarter deck: cranked gallery along the deck notch, canopy bay, access ladder
for o in visible():
 if re.search(r'• (E14)$',o.name) and col(o).name[:2]=='16':print('net',o.name,cut(o,(15.6,0,0),(-1,0,0),arch))
L=Line([(31.3,34.2),(31.3,18.3),(16.0,18.3)],1);
def at_(t,_=L.at):
 q,d,n=_(t);return q,d,(np.array([-1.,0]) if t<L.p[0][1]-18.3-1e-6 else np.array([0,1.]))
L.at=at_;L.off=lambda d:[L.p[0]+[-d,0],L.p[1]+[-d,d],L.p[2]+[0,d]]
B=Bay('port quarter',L);catwalk(B,.3,7.6,seed=8,struts=False,bulwark=[(.4,5.0)]);catwalk(B,13.2,L.L-.1,seed=9,struts=False)
QD=16.62
for t in(1.5,4.5,7.4,13.4,17.5,21.5,25.5,29.5):x,y,_=L.P(t,W_-.1,0);B('stanchions','Haze Gray').tube((x,y,QD-.05),(x,y,17.2),.09)
B('canopy bay','Dark Interior').box((31.05,23.8,17.7),(.3,5.0,2.1));B('canopy bay','Rubber').box((30.3,23.8,18.86),(1.7,5.2,.05))
for y in(21.4,26.2):B('stanchions','Haze Gray').tube((29.5,y,QD-.05),(29.5,y,18.9),.10)
B('stanchions','Haze Gray').tube((29.5,21.2,18.86),(29.5,26.4,18.86),.08)
stair(B,(27.2,29.6,QD),(29.35,29.6,ZF),.8,1,7);B('ladder hoops','Marking Yellow').box((29.3,29.6,18.75),(.10,.95,.10));stair(B,(22.6,20.7+.1,QD),(20.6,20.8,ZF),.75,1,6)
for y,w,h in((31.6,.9,1.9),(20.2,.7,1.5)):B('cabinets','Haze Gray').box((30.7,y,QD+h/2),(.6,w,h))
B('lockers','Haze Gray').box((26.6,30.3,QD+.35),(3.4,.7,.7));B('lockers','Haze Gray').box((12.4,27.6,QD+.6),(2.6,.12,1.2))
B.done()
