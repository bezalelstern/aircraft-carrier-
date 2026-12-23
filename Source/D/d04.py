"""D04. Lifts and hull sides. H-07, H-09, H-10, H-11, H-25."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
OFF=Vector((0,0,0));C='43'
arch=hidden('99D  D04 | superseded side openings');group('43   D04 | side openings and boxes')
before={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
from collections import Counter,defaultdict
# ---- shift of ship side stations, metres
SX=([84,86.5,92.7,121,127,164,170,198,203.5],[0,0,-2.8,-2.8,0,0,-4.2,-4.2,0]);PX=([44.5,48.4,77.4,86],[0,-1.7,-1.7,0])
def sh(x,side):return np.interp(x,*(SX if side<0 else PX))
# ---- 1. lift plates carry their children
for n,d in (('Starboard aft',-2.8),('Starboard forward',-4.2),('Port aft',-1.7)):bpy.data.objects[n].location.x+=d
bpy.context.view_layer.update()
# ---- 2. everything fixed to the sides
racks=defaultdict(list);k=Counter();rebuilt={'Between lifts','Forward quarter','Island shoulder','Angled deck | after','Angled deck | middle','Angled deck | flare','Angled deck | tip','Port after bay'}
for o in visible():
 c=col(o).name[:2]
 if o.parent or c not in('03','05','15','16','18','19','20','21','22','34') or o.name in rebuilt:continue
 m=re.match(r'Liferaft rack \w \d+',o.name)
 if m:racks[m[0]].append(o);continue
 w=verts(o)
 if o.name.startswith('Deck •'):
  d=np.where(w[:,1]<-10,sh(w[:,0],-1),np.where(w[:,1]>10,sh(w[:,0],1),0))
 else:
  y=w[:,1].mean()
  if abs(y)<10:continue
  s=np.sign(y);x=w[:,0];d=sh(x,s) if np.ptp(x)>3.2 else np.full(len(x),sh((x.min()+x.max())/2,s))
 if np.abs(d).max()<.003:continue
 solo(o);w[:,0]+=d;setverts(o,w);k[c]+=1
gap={'Liferaft rack P 81':.13,'Liferaft rack S 199':.18,'Liferaft rack P 178':.53,'Liferaft rack P 104':.65,'Liferaft rack S 220':.88}
for n,g in racks.items():
 W=np.vstack([verts(o) for o in g]);s=np.sign(W[:,1].mean());d=np.array([sh((W[:,0].min()+W[:,0].max())/2,s),-s*(gap.get(n,-.03)+.03),0])
 if np.abs(d).max()>.002:
  for o in g:solo(o);setverts(o,verts(o)+d)
print('moved',dict(k),'racks',len(racks))
# ---- 3. port CIWS complex to x 169, the two balconies there go to its old place
W=[(o,verts(o)) for o in visible() if o.parent is None and col(o).name[:2] in('18','19','20','21')]
nA=nB=0
for o,w in W:
 cx=(w[:,0].min()+w[:,0].max())/2
 if w[:,1].mean()<29 or np.ptp(w[:,0])>14:continue
 if o.name.startswith(('Edge •','Service step','Outer step','Step knee')):continue
 if 126.8<cx<139.4:d=33.2;nA+=1
 elif 162.4<cx<174.3:d=-33.2;nB+=1
 else:continue
 solo(o);w=w.copy();w[:,0]+=d;setverts(o,w)
print('CIWS complex',nA,'balconies',nB)
# ---- 4. starboard edge platforms: 137-147 becomes the white box at 153-159, 228-238 is not on the ship
n=0
for o in visible():
 if o.parent or col(o).name[:2]!='05' or not o.name.startswith(('Edge platform','Gallery • landing','Gallery • rail','Gallery • return')):continue
 w=verts(o);cx=(w[:,0].min()+w[:,0].max())/2
 if w[:,1].mean()>0:continue
 if 135.5<cx<148.5:solo(o);w[:,0]=(156.2 if 'platform' in o.name else 156.2)+(w[:,0]-142.0)*.62;setverts(o,w)
 elif 227<cx<239:retire(o,arch);n+=1
print('platform parts removed',n)
# ---- 5. side solids rebuilt at the new stations, openings cut to the photographs
def wing(n,d,levels,clr):
 rs=[]
 for h,a,b,u,v in levels:
  i=14 if b<251 else 12;rs.append(([(a,d*i),(b,d*i),(b,d*v),(a,d*u)],h))
 o=loft(n,rs,'A');o.color=clr;bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(o.data);bm.free();return o
L=dict([('Island shoulder',(-1,[(5.6,24,88.2,18.65,20.55),(8,19,89.2,22,20.55),(16.6,18,90.65,34.1,34.5),(18.82,18,90.65,34.1,34.5)])),
('Between lifts',(-1,[(6.1,118.6,165.0,20.6,20.6),(16.7,117.3,166.4,33.8,33.8),(18.82,117.3,166.4,33.8,33.8)])),
('Forward quarter',(-1,[(5.8,193.8,225,20.5,19.55),(10,193.0,234,25.6,24.5),(16.6,193.0,238.6,34.25,34.25),(18.82,193.0,238.6,34.25,34.25)])),
('Port after bay',(1,[(6,18,46.3,18.3,19.6),(11.8,23,47.72,26.5,28.7),(17.2,32,47.72,33,36.7),(18.82,32,47.72,33,36.7)])),
('Angled deck | after',(1,[(5.45,77.3,105,20.4,20.6),(16.7,74.3,105,36.7,37.7),(18.82,74.3,105,36.7,37.7)])),
('Angled deck | middle',(1,[(5.45,105,185,20.6,20.56),(16.7,105,181,35.07,35.07),(18.82,105,181,35.07,35.07)])),
('Angled deck | flare',(1,[(5.45,185,199,20.56,20.46),(16.7,181,201.4,35.07,39.55),(18.82,181,201.4,35.07,39.55)])),
('Angled deck | tip',(1,[(5.45,199,219,20.46,19.6),(16.7,201.4,225,39.55,39.55),(18.82,201.4,225,39.55,39.55)]))])
skin=lambda d,z:(20.55+(z-5.9)*1.26) if d<0 else (20.55+(z-5.45)*1.31)
#  tag, side, x0,x1,z0,z1, depth, bays, equipment
OPEN=[('Boat bay | after',-1,121.6,130.5,8.8,13.0,3,1),('Boat bay | forward',-1,200.4,208.7,8.9,11.3,3,1),('Working bay',-1,213.0,221.2,9.2,14.3,3,1),('Upper inset',-1,60.7,65.4,12.4,15.3,1,0),('Fuel station | aft',-1,73.2,77.8,9.0,11.2,3,1),
('Fuel station | port aft',1,96.9,102.2,9.1,11.2,3,1),('Working bay | port',1,172.4,183.7,9.1,13.7,4,1),('Small station | port',1,205.0,210.0,9.0,11.0,2,1)]
for o in list(visible()):
 if col(o).name[:2]=='05' and (o.name.startswith('Recess •')):retire(o,arch)
solids=[]
for n,(d,lv) in L.items():
 o=bpy.data.objects[n];clr=o.color[:];o.name='C08 | '+n;retire(o,arch);w=wing(n,d,lv,clr);w.users_collection[0].objects.unlink(w);group(next(c.name for c in sc.collection.children if c.name[:2]=='05')).objects.link(w);solids.append((w,d))
cutters=[];bpy.context.view_layer.update();hit=[]
for w,d in solids:
 bm=bmesh.new();bm.from_mesh(w.data);bm.transform(w.matrix_world);bmesh.ops.triangulate(bm,faces=list(bm.faces));hit.append((BVHTree.FromBMesh(bm),d));bm.free()
def face(d,x,z):
 r=[abs(h[0].y) for t,dd in hit if dd==d for h in [t.ray_cast(Vector((x,d*60,z)),Vector((0,-d,0)))] if h[0] is not None];return max(r)
SK={}
for n,d,x0,x1,z0,z1,b,e in OPEN:
 A_=face(d,(x0+x1)/2,z0);B__=face(d,(x0+x1)/2,z1);SK[n]=lambda z,A_=A_,B__=B__,z0=z0,z1=z1:A_+(B__-A_)*(z-z0)/(z1-z0);skin=lambda d,z:SK[n](z);print(n,round(A_,2),round(B__,2))
 i=max(21.2,skin(d,z0)-2.6);y0,y1=sorted((d*i,d*(skin(d,z1)+3)));q=box('cut',(x0+x1)/2,(y0+y1)/2,z0,x1-x0,y1-y0,z1-z0);cutters.append((q,d))
bpy.context.view_layer.update()
for w,d in solids:
 for q,dd in cutters:
  if d!=dd:continue
  a,b=verts(w),verts(q)
  if (np.minimum(a.max(0),b.max(0))-np.maximum(a.min(0),b.min(0))).min()<=0:continue
  m=w.modifiers.new('cut','BOOLEAN');m.operation='DIFFERENCE';m.solver='EXACT';m.object=q
 if w.modifiers:
  bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(w.evaluated_get(bpy.context.evaluated_depsgraph_get()));w.modifiers.clear();w.data=me
for q,_ in cutters:bpy.data.objects.remove(q)
# fittings of each opening: dark lining, sill shelf, rail, frames, simple gear
for n,d,x0,x1,z0,z1,nb,e in OPEN:
 skin=lambda d,z:SK[n](z)
 i=max(21.2,skin(d,z0)-2.6);ys=skin(d,z0);xm=(x0+x1)/2
 box(n+' • lining',xm,d*(i+.05),z0-.02,x1-x0+.04,.14,z1-z0+.04,'D')
 box(n+' • sill',xm,d*(ys+.15),z0-.2,x1-x0+.5,1.3,.22,'C')
 for h in(.5,.95):beam(n+' • rail',(x0-.1,d*(ys+.72),z0+h),(x1+.1,d*(ys+.72),z0+h),.035,'C',6)
 m=max(2,round((x1-x0)/1.6))
 for j in range(m+1):x=x0-.1+(x1-x0+.2)*j/m;beam(n+' • rail post',(x,d*(ys+.72),z0-.02),(x,d*(ys+.72),z0+.97),.035,'C',6)
 for j in range(1,nb):
  x=x0+(x1-x0)*j/nb;bar(n+' • frame',(x,d*(ys-.12),z0-.03),(x,d*(skin(d,z1)-.12),z1+.03),.2,.24,'H',(1,0,0))
 if e:
  for j,(f,l,h) in enumerate([(.2,1.3,1.2),(.52,1.7,.9),(.83,1.0,1.4)]):box(n+' • gear %d'%j,x0+(x1-x0)*f,d*(i+.75),z0-.02,min(l,(x1-x0)*.25),.95,min(h,(z1-z0)*.6),'B' if j%2 else 'H')
# ---- 6. starboard boxes
def prism(n,x0,x1,face,z0,z1,zi,color='H',xb=None):
 """vertical face at |y|=face, underside rising inboard to the hull at zi"""
 xb=xb or (x0,x1);f=-face;s=-(face-4.2) if face>30 else -21.5
 v=[(xb[0],f,z0),(xb[1],f,z0),(x1,f,z1),(x0,f,z1),(xb[0],s,zi),(xb[1],s,zi),(x1,s,z1),(x0,s,z1)]
 return hull(n,v,[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],color)
wb=prism('Window box',148.9,161.0,28.2,7.65,11.95,6.6,'H',(149.0,160.0))
q=box('cut',151.9,-28.2,9.3,5.5,2.4,2.2);bpy.context.view_layer.update();m=wb.modifiers.new('cut','BOOLEAN');m.operation='DIFFERENCE';m.solver='EXACT';m.object=q;bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(wb.evaluated_get(bpy.context.evaluated_depsgraph_get()));wb.modifiers.clear();wb.data=me;bpy.data.objects.remove(q)
box('Window box • glass',151.9,-27.05,9.28,5.54,.12,2.24,'G')
for x in(149.15,151.0,152.8,154.65):box('Window box • mullion',x,-28.12,9.28,.14,.2,2.24,'C')
for z in(9.2,11.4):box('Window box • frame',151.9,-28.14,z,5.7,.24,.16,'C')
prism('Three-window box',162.0,166.35,28.9,11.75,13.9,10.6,'H')
for x in(162.75,163.9,165.35):box('Three-window box • pane',x,-28.9,12.25,.62 if x<165 else 1.0,.08,1.15,'G')
box('Three-window box • sill',164.2,-29.0,11.62,4.6,.5,.16,'C')
prism('Deep box',227.5,233.7,36.4,13.2,18.0,13.2,'H');box('Deep box • lower lip',230.6,-36.25,13.1,6.3,.34,.14,'C')
# radome platform at (122.4,-41)
RX,RY=122.6,-40.2
hull('Radome platform',[(RX-2.1,-37.0,16.9),(RX+2.1,-37.0,16.9),(RX+1.3,RY-1.5,16.9),(RX-1.3,RY-1.5,16.9),(RX-2.1,-37.0,17.1),(RX+2.1,-37.0,17.1),(RX+1.3,RY-1.5,17.1),(RX-1.3,RY-1.5,17.1)],[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],'H')
box('Radome platform • neck',RX,-36.2,16.9,4.2,2.2,.2,'H')
for x in(-1.6,1.6):bar('Radome platform • knee',(RX+x*.8,RY-.6,16.95),(RX+x,-33.5,14.4),.18,.3,'H',(1,0,0))
spin('Radome',RX,RY,17.05,[(0,.62),(.42,.62),(.5,.86),(.95,1.0),(1.35,.92),(1.68,.66),(1.88,.30),(1.94,.05)],'W')
railings('Radome rail',[(RX-2.05,-37.1),(RX-1.28,RY-1.44),(RX+1.28,RY-1.44),(RX+2.05,-37.1)],17.1,.93,False,1.3)
# port gallery under the lift edge, x 78.5-84.5, floor z 14.1
box('Port hanging gallery',81.5,37.0,14.0,6.0,2.6,.16,'C');box('Port hanging gallery • toe',81.5,38.26,14.0,6.0,.08,1.2,'C')
for x in(78.7,81.5,84.3):beam('Port hanging gallery • hanger',(x,38.0,14.05),(x,37.6,18.9),.07,'B',6);bar('Port hanging gallery • knee',(x,36.9,14.05),(x,32.4,14.3),.14,.24,'H',(1,0,0))
# ---- 7. markings with final lift and elevator stations
for o in list(sc.objects):
 if o.type=='MESH' and col(o).name[:2] in('10','11','12','13') or o.type=='MESH' and (col(o).name[:2]=='17' and not col(o).hide_render or col(o).name[:2]=='14' and re.match(r'Lift \d • (hazard|checks|datum)',o.name)):bpy.data.objects.remove(o)
exec((HERE/'deckgen.py').read_text())
deck_build([(104.0,-1,36.4288),(179.7,-1,36.4288),(61.0,1,38.45)],[125.3,156.5,198.0],arch,True)
bpy.context.view_layer.update();print('turned',repair());m,l=reseat({'03','05','10','11','12','13','15','16','17','18','19','20','21','22','34','43'},.9);print('Reseated',len(m),sorted(m)[:20],'left',l[:20])
bpy.context.view_layer.update();after={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
print('Changed',dict(Counter(col(bpy.data.objects[n]).name[:3] for n,s in before.items() if n in bpy.data.objects and after.get(n)!=s)))
save('D04','Lifts, weapons elevators and hull side openings to the photographs')
