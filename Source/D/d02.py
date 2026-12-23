"""D02. Stern and starboard quarter. H-01..H-03, H-08, H-12, H-18..H-20."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
OFF=Vector((0,0,0));C='41'
group('41   D02 | stern, sponsons and auxiliary tower');arch=hidden('99B  D02 | superseded stern parts')
before={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
def kill(rx,cols=None,box_=None):
 n=0
 for o in visible():
  if cols and col(o).name[:2] not in cols:continue
  if not re.match(rx,o.name):continue
  if box_:
   v=verts(o);c=(v.min(0)+v.max(0))/2
   if not all(box_[2*i]<=c[i]<=box_[2*i+1] for i in range(3)):continue
  retire(o,arch);n+=1
 print('retired',rx[:60],n);return n
def move(rx,f,cols=None,box_=None):
 n=0
 for o in visible():
  if o.parent or cols and col(o).name[:2] not in cols or not re.match(rx,o.name):continue
  v=verts(o);c=(v.min(0)+v.max(0))/2
  if box_ and not all(box_[2*i]<=c[i]<=box_[2*i+1] for i in range(3)):continue
  solo(o);setverts(o,f(v,c));n+=1
 return n
def wall_x(n,x0,x1,y0,y1,z0,z1,holes,zs,zt,c='A',frame='C'):
 """fore-aft wall with separate closed piers around rectangular openings"""
 box(n,(x0+x1)/2,(y0+y1)/2,z0,x1-x0,y1-y0,zs-z0,c);box(n,(x0+x1)/2,(y0+y1)/2,zt,x1-x0,y1-y0,z1-zt,c)
 e=[x0]+[q for h in sorted(holes) for q in h]+[x1]
 for a,b in zip(e[::2],e[1::2]):box(n+' pier',(a+b)/2,(y0+y1)/2,zs-.01,b-a,y1-y0,zt-zs+.02,c)
 s=1 if (y0+y1)>0 else -1;yo=max(abs(y0),abs(y1))*s
 for a,b in holes:
  for z in(zs-.03,zt-.05):box(n+' sill',(a+b)/2,yo+.02*s,z,b-a+.16,.09,.08,frame)
  for x in(a-.04,b+.04):box(n+' jamb',x,yo+.02*s,zs-.02,.08,.09,zt-zs+.04,frame)
# ---- H-02 port-aft sponson carried forward to x 44 under the deck overhang
kill(r'(Quarter • (outer face|cantilever bed)\.001|Aft cantilever\.001|Transom wrap\.001)$')
sx=lambda x:5.3+1.0306*(x-8.55)
H=[tuple(sorted((sx(a),sx(b)))) for a,b in [(41.17,39.42),(37.89,36.78),(35.64,33.86),(33.22,32.12),(31.38,30.54),(29.54,29.0),(28.1,26.68),(25.98,24.59),(23.79,22.66)]]
wall_x('Port quarter | side',5.34,44.0,30.62,31.30,10.84,16.42,H,12.25,13.55)
box('Port quarter | window recess',24.6,30.1,11.9,38.0,.35,2.0,'K')
slab('Port quarter | bed',[(5.40,17.4),(43.90,20.6),(43.90,30.97),(5.40,30.97)],10.80,.62,'A')
loft('Port quarter | lower hull return',[([(5.3,11.8),(24,13.6),(24,19.0),(5.3,15.4)],7.25),([(5.3,11.8),(36,13.6),(36,25.0),(5.3,17.9)],10.9)],'A')
box('Port quarter | forward bulkhead',43.68,25.8,10.84,.56,10.6,5.5,'A')
slab('Port quarter | covered top',[(28.9,24.0),(43.94,24.0),(43.94,30.95),(28.9,30.95)],16.05,.36,'B')
beam('Port quarter | drain',(28.4,31.33,10.9),(28.4,31.33,16.4),.05,'S')
# ---- H-12 plain starboard-aft sponson side with ladder and small gallery
kill(r'STB • (Quarter • outer face|Transom wrap)$')
box('Starboard quarter | side',11.65,-35.9,10.84,12.7,1.2,5.56,'A')
g=[(14.2,-36.35),(14.2,-37.75),(21.3,-37.75),(21.3,-36.35)]
slab('Starboard quarter | gallery',g,13.86,.14,'B');railings('Starboard quarter | gallery',g,14.0,.92,False)
for x in(15.0,17.6):beam('Starboard quarter | bracket',(x,-36.4,12.75),(x,-37.6,13.9),.07,'B')
beam('Starboard quarter | hanger',(21.1,-36.45,14.0),(21.1,-36.45,18.0),.06,'B')
for y in(-36.75,-37.25):beam('Starboard quarter | ladder stile',(17.2,y,18.3),(20.4,y,14.0),.05,'C')
for k in range(15):
 t=(k+.5)/15;box('Starboard quarter | tread',17.2+3.2*t,-37.0,18.3-4.3*t,.26,.5,.04,'C')
beam('Starboard quarter | ladder tie',(17.3,-36.3,18.2),(17.3,-37.3,18.2),.06,'B')
# ---- H-08 RAM launchers: single rounded 21-cell head on a yoke
def ram(x,y,z,yaw,el=8):
 a,e=math.radians(yaw),math.radians(el);F=Vector((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e)));S=Vector((-math.sin(a),math.cos(a),0));U=F.cross(S)
 cylz=lambda n,z0,z1,r,c:beam(n,(x,y,z0),(x,y,z1),r,c,28)
 cylz('RAM | ring',z-.02,z+.16,1.22,'B');cylz('RAM | pedestal',z+.14,z+.82,.74,'A')
 c=Vector((x,y,z+1.72))
 for s in(-1,1):
  q=[c+S*s*w+F*f+Vector((0,0,h)) for w in(.80,1.04) for f,h in[(-.72,-.98),(.62,-.98),(.34,.30),(-.34,.30)]]
  hull('RAM | yoke',q,[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],'A')
 beam('RAM | turntable',tuple(Vector((x,y,z+.72))-S*1.06),tuple(Vector((x,y,z+.72))+S*1.06),.17,'B')
 sec=[(-.72,-.55),(-.55,-.68),(.55,-.68),(.72,-.55),(.72,.42),(.50,.70),(-.50,.70),(-.72,.42)]
 def head(n,f0,f1,k,col_):
  q=[c+F*f+S*u*k+U*v*k for f in(f0,f1) for u,v in sec];hull(n,q,[tuple(range(8)),tuple(range(8,16))]+[(i,(i+1)%8,8+(i+1)%8,8+i) for i in range(8)],col_)
 head('RAM | launcher',-1.45,1.45,1,'A');head('RAM | front frame',1.40,1.56,1.05,'C');head('RAM | cell face',1.53,1.60,.90,'S');head('RAM | rear frame',-1.52,-1.40,1.03,'B')
 n=0
 for r,m in enumerate([4,5,4,5,3]):
  for i in range(m):
   p=c+F*1.58+S*((i-(m-1)/2)*.235)+U*((r-2)*.235);beam('RAM | cell',tuple(p),tuple(p+F*.045),.088,'K',10);n+=1
 beam('RAM | tracker',tuple(c+S*.83+U*.52+F*.5),tuple(c+S*.83+U*.52+F*1.3),.16,'W',14)
kill(r'Aft starboard • box mount');ram(10.0,-34.0,16.60,180)
kill(r'Fore port • rotating head');kz=[verts(o)[:,2].max() for o in visible() if o.name in('PORT • apron',)]
ram(271.3,20.0,15.24,62)
# ---- H-01 stern CIWS sponson
kill(r'(Wing balcony|Apron riser)$');kill(r'(Apron (edge|return) (chord|post)|Wing bracket)',{'06'},(-1,8,-14,-4.4,4,9))
floor=[(5.7,-13.0),(1.0,-13.6),(-.55,-14.6),(-.35,-21.6),(.35,-22.6),(5.7,-22.6)]
low=[(5.7,-11.4),(3.4,-11.6),(3.0,-12.2),(3.0,-13.9),(3.4,-14.6),(5.7,-14.6)]
loft('CIWS sponson | flared support',[(low,4.75),(floor,7.05)],'A');slab('CIWS sponson | floor',floor,7.02,.18,'B')
railings('CIWS sponson | rail',[(1.1,-13.65),(-.45,-14.65),(-.25,-21.55),(.42,-22.5),(5.55,-22.5)],7.2,.95,False)
base_=[(5.5,-15.8),(.95,-15.8),(.95,-20.0),(5.5,-20.0)]
slab('CIWS sponson | gun deck',base_,7.15,2.0,'A')
def shield(n,a,b,out,z0,z1,lean):
 a,b=Vector((*a,0)),Vector((*b,0));o_=Vector((*out,0));q=[p+o_*(l+t-.05)+Vector((0,0,z)) for t in(0,.13) for p,z,l in[(a,z0,0),(b,z0,0),(b,z1,lean),(a,z1,lean)]]
 hull(n,q,[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],'A')
shield('CIWS sponson | shield',(.95,-15.8),(.95,-20.0),(-1,0),8.75,10.55,.95)
shield('CIWS sponson | shield',(.95,-20.0),(5.5,-20.0),(0,-1),8.75,10.55,1.35)
shield('CIWS sponson | shield',(.95,-15.8),(3.4,-15.8),(0,1),8.75,10.1,.35)
print('CIWS parts',move(r'Transom • dome mount',lambda v,c:v+np.array((2.55-2.92,-17.75+10.66,9.13-7.59)),{'20'}))
# ---- stern platform follows the two-photo solution: sill to port, slim shelf to starboard
print('sill',move(r'Stern sill$',lambda v,c:v+np.array((0,2.3,0))))
pf=lambda y:7.35+(y-4.5)*(10.75-7.35)/(13.3-4.5)
def portshelf(v,c):
 v=v.copy()
 if np.ptp(v[:,1])<.4:v[:,1]+=pf(c[1])-c[1]
 else:v[:,1]=pf(v[:,1])
 return v
print('port shelf',move(r'(Wing balcony\.001|Apron riser\.001|Apron (edge|return) (chord|post)|Wing bracket)',portshelf,{'06'},(-1,8,4.4,14,4,9)))
box('Stern | starboard shelf',4.55,-7.9,6.85,3.0,11.4,.72,'A')
railings('Stern | shelf rail',[(3.15,-2.9),(3.15,-13.2)],7.57,.95,False)
# ---- H-18 transom windows in the photographed order, no port ledge
kill(r'Upper service deck\.001$');kill(r'Cantilever • (web|flange)\.01[56]$')
o=bpy.data.objects['Upper service deck'];solo(o);w=verts(o);w[:,1]=np.interp(w[:,1],[-17.3,-8.4],[-17.3,-11.4]);setverts(o,w)
src=[2.70,2.82,3.89,4.16,5.22,5.49,6.55,6.82,7.88,8.15,9.22,9.68,10.35,10.50]
dst=[2.30,2.42,3.02,3.45,5.05,5.58,6.62,7.00,7.95,8.33,9.24,9.68,10.72,10.90]
def win(v,c):
 v=v.copy();m=(v[:,2]>14.95)&(v[:,2]<16.12)&(v[:,1]>2.75)&(v[:,1]<10.45);v[m,1]=np.interp(v[m,1],src,dst);return v
move(r'Transom • facade$',win)
print('mezzanine',move(r'(Mezzanine|Recess • mezzanine)',lambda v,c:np.column_stack((v[:,0],-11.7+(v[:,1]+7.5)*(10.4/7.6) if np.ptp(v[:,1])>.4 else v[:,1]+(-11.7+(c[1]+7.5)*(10.4/7.6)-c[1]),v[:,2])),{'06'}))
for y in(-9.45,-8.95):beam('Stern | yellow ladder stile',(3.05,y,7.4),(3.05,y,18.7),.085,'Y')
for z in np.arange(7.9,18.6,.42):beam('Stern | yellow ladder rung',(3.05,-9.45,z),(3.05,-8.95,z),.04,'Y',6)
for z in(17.4,):beam('Stern | ladder standoff',(3.0,-9.2,z),(4.2,-9.2,z),.09,'Y')
# ---- H-19 fender rig: two groups of four guards, two large cylinders
kill(r'(Fender|Transom bar)',{'06'})
for k,(ys,zt,fy,fz) in enumerate([([4.25,2.65,1.10,-.45],6.0,(3.85,-.95),4.85),([-3.35,-4.95,-6.55,-8.15],6.7,(-3.55,-8.35),5.75)]):
 for y in ys:
  box('Stern | fender guard',2.05,y,-.35,.62,.42,zt+.35,'N');beam('Stern | guard tie',(2.2,y,2.2),(6.2,y,2.2),.10,'S');beam('Stern | guard tie',(2.2,y,5.2),(6.0,y,5.6),.10,'S')
 for z in(.9,2.1,3.3):bar('Stern | guard ladder rail',(2.55,min(ys)-.1,z),(2.55,max(ys)+.1,z),.10,.12,'S')
 for z in(2.27,5.38):beam('Stern | guard chord',(3.6,min(ys)-.3,z),(3.6,max(ys)+.3,z),.05,'B')
 beam('Stern | fender',(1.05,fy[0],fz),(1.05,fy[1],fz),.72,'N',28)
 for y in fy:beam('Stern | fender end',(1.05,y,fz),(1.05,y+(.16 if y==fy[0] else -.16),fz),.42,'S',20)
 for y in(fy[0]-.9,fy[1]+.9):
  bar('Stern | fender sling',(1.05,y,fz+.62),(3.4,y,fz+1.5),.16,.2,'B')
  beam('Stern | sling post',(3.35,y,fz+1.45),(5.4,y,fz+1.45),.09,'B')
# ---- H-20 round-down: outer aft deck falls away
exec(open(HERE/'rounddown.py').read())
# ---- H-03 one auxiliary tower hung on the deck edge
kill(r'(Aft auxiliary tower|Auxiliary tower wing|Aft wing brace|Aft radome)$');B6=(52.8,61.2,-43,-36.4,15.2,21.5)
kill(r'(Balcony 06|Island •|Control|Balcony fascia|Outer|.*06)',{'18','19','20'},B6);kill(r'.*',{'19','20','18'},B6)
top=[(53.9,-35.0),(53.4,-41.3),(55.5,-43.4),(59.3,-43.4),(59.3,-35.0)]
slab('Aux tower | platform',top,24.05,.32,'B');railings('Aux tower | rail',[(53.98,-35.1),(53.48,-41.26),(55.54,-43.3),(59.2,-43.3),(59.2,-35.1)],24.37,1.0)
b0=[(56.0,-35.2),(56.0,-39.6),(61.4,-39.6),(61.4,-35.2)];b1=[(56.3,-35.2),(56.3,-39.2),(59.9,-39.2),(59.9,-35.2)]
loft('Aux tower | tapered house',[(b0,19.6),(b1,24.1)],'A')
box('Aux tower | control station',58.4,-37.9,15.75,6.2,3.6,3.95,'A')
for x,w in((57.1,1.65),(59.3,1.15)):
 box('Aux tower | window',x,-39.71,17.75,w,.06,.92,'G')
 for dx in(-w/2,w/2):box('Aux tower | window jamb',x+dx,-39.74,17.68,.09,.12,1.06,'C')
 for z in(17.66,18.66):box('Aux tower | window rail',x,-39.74,z,w+.1,.12,.09,'C')
for y in(-39.0,-35.7):
 bar('Aux tower | V brace',(56.3,y,19.9),(53.9,y,24.1),.32,.42,'A');bar('Aux tower | V brace',(56.3,y,21.9),(55.2,y,24.1),.24,.32,'A')
bar('Aux tower | outboard brace',(57.0,-39.4,20.3),(57.0,-43.0,24.1),.36,.46,'A');bar('Aux tower | outboard brace',(59.0,-39.4,20.3),(59.0,-43.0,24.1),.36,.46,'A')
bar('Aux tower | edge girder',(54.0,-35.3,23.92),(54.0,-41.4,23.92),.26,.3,'A');bar('Aux tower | edge girder',(55.6,-43.1,23.92),(59.2,-43.1,23.92),.26,.3,'A')
dx,dy=56.35,-40.0
beam('Aux tower | dome base',(dx,dy,24.33),(dx,dy,25.75),.93,'A',28);spin('Aux tower | dome',dx,dy,25.70,[(0,.93),(.16,1.02),(.95,1.12),(1.22,1.09),(1.52,.97),(1.80,.77),(2.02,.51),(2.15,.24),(2.19,.04)],'C')
for a,b,z in((1.9,1.9,24.33),):loft('Aux tower | equipment drum',[(([(56.3+x*a/2,-36.9+y*b/2) for x,y in[(-1,-.6),(-.6,-1),(.6,-1),(1,-.6),(1,.6),(.6,1),(-.6,1),(-1,.6)]]),z),(([(56.3+x*a/2,-36.9+y*b/2) for x,y in[(-1,-.6),(-.6,-1),(.6,-1),(1,-.6),(1,.6),(.6,1),(-.6,1),(-1,.6)]]),z+1.65)],'A')
beam('Aux tower | whip foot',(54.4,-41.0,24.3),(54.4,-41.0,24.85),.14,'S',12);beam('Aux tower | whip',(54.4,-41.0,24.8),(52.6,-42.4,30.6),.045,'S',8)
gy=[(61.4,-36.3),(61.4,-39.65),(67.6,-39.65),(67.6,-36.3)]
slab('Aux tower | forward gallery',gy,15.72,.22,'A');railings('Aux tower | gallery rail',[(61.5,-39.6),(67.5,-39.6),(67.5,-36.6)],15.94,.95,False)
box('Aux tower | gallery canopy',64.9,-38.7,18.25,3.3,1.7,.09,'C')
for x in(63.6,66.2):beam('Aux tower | canopy post',(x,-39.3,15.9),(x,-39.3,18.3),.05,'B')
for x in(62.6,65.2,67.4):beam('Aux tower | gallery hanger',(x,-36.35,15.8),(x,-36.35,18.9),.08,'B')
slab('Aux tower | aft landing',[(52.6,-36.3),(52.6,-39.3),(55.4,-39.3),(55.4,-36.3)],15.72,.22,'A')
for y in(-37.4,-38.3):beam('Aux tower | stair stile',(55.0,y,16.0),(52.7,y,19.2),.06,'C')
for k in range(10):t=(k+.5)/10;box('Aux tower | stair tread',55-2.3*t,-37.85,16+3.2*t-.02,.27,.92,.05,'C')
beam('Aux tower | stair head',(52.75,-36.3,19.0),(52.75,-38.4,19.0),.07,'B')
bpy.context.view_layer.update()
print('turned',repair());m,l=reseat({'41','20','06','18','19','05','09','15','16'},.6);print('Reseated',len(m),'left',l[:12])
bpy.context.view_layer.update();after={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
from collections import Counter
print('Changed',dict(Counter(col(bpy.data.objects[n]).name[:3] for n,s in before.items() if after.get(n)!=s)))
save('D02','Stern CIWS and port sponsons, auxiliary tower, launchers, transom')
