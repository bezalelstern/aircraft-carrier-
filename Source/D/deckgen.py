"""Deck layout regenerated from the B05 plan with measured D-series constants. Defines deck_layout() and deck_build()."""
from shapely.geometry import Polygon as _Poly,LineString,Point,box as _sbox
from shapely.ops import unary_union
from shapely.affinity import translate as _tr
FRAME=((0,-7.9),(240,30.5));WIRES=[61.6,74.0,86.9]
TRACKS=[[(226.9,-17.7),(333.0,-7.9)],[(225.8,4.4),(332.8,7.2)],[(131.8,20.5),(238.4,28.8)],[(113.5,32.5),(220.3,32.4)]]
JBD=[(203.5,-19.4),(203.4,3.3),(111.7,18.9),(93.3,32.4)]
SHEAVE=[((57.4,17.4),(64.9,11.4)),((69.5,20.1),(76.9,14.3)),((84.0,21.2),(90.0,16.5)),((64.6,-14.6),(71.4,-2.6)),((78.7,-9.5),(83.1,-1.4)),((90.1,-8.3),(93.6,-3.0))]
DOMES_=[(58,18),(70,20.6),(84,21.8),(86.4,21.8),(65,-15.3),(90,-9.9),(92.3,-9.9)]
D=HERE/'deck'
def deck_outline():
 o=next(o for o in visible() if o.name=='Deck • asymmetric perimeter');v=verts(o);me=o.data
 f=max((p for p in me.polygons if p.normal.z>.9 and abs(p.center.z)<9e9),key=lambda p:p.area);return [tuple(v[i][:2]) for i in f.vertices]
def deck_layout(lifts,wel):
 """lifts: [(x,dir,y edge)]"""
 p=(D/'plan5.py').read_text();cut=p.index("exec(p)");ns={}
 g=dict(open=lambda f,*a:__import__('builtins').open(D/f if f=='bplan.py' else f,*a))
 exec(p[:cut],g);s=g['p']
 a=s.index("exec(open('ship.py')");b=s.index("decks=[deck]");s=s[:a]+"deck=_deck;Smax=_S;Pmax=0\nlifts=_lifts\n"+s[b:]
 # the outline mesh is already notched for the lifts
 s=s.replace("decks[0]=decks[0].difference(L(.076))","pass")
 a=s.index("tracks=[[");b=s.index("def basis");s=s[:a]+"tracks=_tracks\n"+s[b:]
 a=s.index("exclude=[");b=s.index("\n",a);s=s[:a]+"exclude=[box(64.2,-36.4,90.6,-20.4),box(52.8,-36.45,61.6,-34.8)]"+s[b:]
 a=s.index(" x=[205.55");b=s.index("\n",a);c=s.index("\n",b+1);s=s[:a]+" p=np.array(_jbd[idx],float)\n panels.append(list(p));exclude.append(box(p[0]-2.6,p[1]-5.75,p[0]+2.6,p[1]+5.75))"+s[c:]
 R=[("frame((0,-7.63),(240,27.5))","frame(*_frame)"),("[(8.63,1.04),(11.74,.28)]","[(9.0,1.04),(11.95,.28)]"),("t=5.2+j*22.75","t=.3+j*23.0"),("F(t,s*8.56),F(t,s*11.78)","F(t,s*8.95),F(t,s*12.0)"),
 ("line('Round down',[F(4.6,-10.6),F(4.6,10.6)],2.45)","pass"),("for p in [51.4,63.6,75.8]:","for p in _wires:"),
 ("for s in [-1,1]:\n line('Angle cue',[F(91.5,8.32*s),F(94,12*s)],1.35,'ink',1)","for _a,_b in _sheave:line('Arresting gear tracks',[_a,_b],.95,'ink',1)"),
 ("for x in [127.3,159,200.3]:","for x in _wel:"),
 ("for h in [-9.7,-6.55]:","for h,_e in [(-9.02,-5.96),(-5.1,3.55)]:"),("h+(3.18 if h<-8 else 9.21)","_e"),
 ("octo((237.5,-6.65)","octo((236.1,-5.95)"),("octo((233,-6.7)","octo((231.35,-5.97)"),("octo((238.7,-3.19)","octo((237.23,-2.1)"),
 ("(320.9+y,3.83-.954*x)","(319.92+1.086*y,5.20-1.068*x)"),("x=126+28.1*j","x=124.0+29.07*j"),("x=137+28.1*j","x=135.2+29.07*j")]
 for u,v in R:
  assert u in s,u;s=s.replace(u,v)
 a=s.index(" xy=[");b=s.index("\n",a);s=s[:a]+" xy=[(335.45+(i-59.85)*2.448+(1.224 if j%2 else 0),-(j+5.545)*1.512) for i in range(-79,62) for j in range(-35,25)]"+s[b:]
 s=s[:s.index("json.dump(")]
 ns=dict(_deck=_Poly(deck_outline()),_S=36.4288,_lifts=lifts,_tracks=TRACKS,_jbd=JBD,_frame=FRAME,_wires=WIRES,_sheave=SHEAVE,_wel=wel,HERE=HERE)
 exec(s,ns);return ns['out'],ns['seats'],TRACKS,ns['panels'],lifts,[]
def deck_build(lifts,wel,arch,lift_marks):
 global out,seats,tracks,panels,outline,owners,colors
 deckcol=next(o for o in visible() if o.name=='Deck • asymmetric perimeter').color[:]
 L=deck_layout(lifts,wel);n=0
 for o in visible():
  c=col(o).name[:2]
  if c in('10','11','12','13') or c=='17' and (lift_marks or o.parent is None) or lift_marks and c=='14' and re.match(r'Lift \d • (hazard|checks|datum)',o.name):retire(o,arch);n+=1
 src=(D/'bmain.py').read_text();ns=dict(bpy=bpy,bmesh=bmesh,math=math,np=np,json=json,Vector=Vector,sc=sc);exec((HERE/'helper').read_text(),ns)
 o_,s_,t_,p_,l_,_=L
 if not lift_marks:o_=[q for q in o_ if q[3]==0];s_=[s_[0],[],[],[]]
 ns.update(out=o_,seats=s_,tracks=t_,panels=p_,lifts=l_,owners=[bpy.data.objects[k] for k in ['Deck • asymmetric perimeter','Starboard aft','Starboard forward','Port aft']])
 a=src.index("colors=dict(");exec(src[a:src.index("\n",a)],ns)
 m=src[src.index('def paint'):src.index("for i,(x,d,y) in enumerate(lifts,1):")]
 m=m.replace("s,'grey','access lids'","s,'slate','access lids'").replace("g,'light','steel channel'","g,'ivory','steel channel'")
 m=m.replace("20.000 if not lvl else 20.013,20.013 if not lvl else 20.024","19.985 if not lvl else 19.99,20.016 if not lvl else 20.024").replace("M=segment(p,Vector(p)+Vector(b)-Vector(a))","M=segment(p,(p[0]+1,p[1]))").replace("segment((0,-7.63),(240,27.5))","segment(%r,%r)"%FRAME).replace("[51.4,63.6,75.8]",repr(WIRES))
 exec(m,ns)
 r=src[src.index('# recessed appearance'):src.index("sc['Pass']")].replace("g,'steel','Rings'","g,'light','Rings'");exec(r,ns)
 b5=(D/'b05tracks.py').read_text();exec(b5,ns)
 for i,(x,y) in enumerate(DOMES_):
  g=globals();oc=g['C'];g['C']='13';spin('Sheave dome',x,y,19.99,[(0,.60),(.10,.60),(.20,.52),(.28,.34),(.32,.06)],'I',20);g['C']=oc
 print('deck parts retired',n,'sockets',sum(map(len,s_)));return deckcol
