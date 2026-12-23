"""Q01. Nine A/S32A-49 tow tractors on the flight deck, four with a start unit, chained to real tie-down points.
Run on Ford-E01.blend. Writes Models/Ford-Q01.blend and Ford/Data/Equipment.json. Positions: photos 7694421, 7694418 and 7694413."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));import tractor as TR
EQ=group('52   Q01 | deck equipment');old=set(o.name for o in sc.objects)
CX={False:(1.925-1.605)/2,True:(1.925-2.455)/2}      # centre of the tractor over its hooks, seen from its own origin
# id, start unit, centre x, centre y, heading, front wheel angle, load. Centres and headings from the equipment plan
ITEMS=[('T1',1,193.7,-11.3,0,-9,'LoadB'),('T2',1,196.3,-29.5,0,0,'LoadA'),('T3',1,199.4,-33.1,0,5,None),('T4',0,194.8,-33.1,0,0,'LoadB'),('T5',1,96.4,-17.0,180,12,'LoadA'),
 ('T6',0,86.4,-17.4,0,-6,'LoadB'),('T7',0,82.6,-17.4,0,0,'LoadA'),('T8',0,71.5,-17.4,180,8,None),('T9',0,71.8,-20.4,180,0,'LoadA')]
RINGS=[]
for o in visible():
 if o.name.startswith('Rings'):RINGS+=[q.mean(0) for q in verts(o).reshape(-1,20,3)]
RINGS=np.array(RINGS)
kit=TR.build('full');ME={}
for (p,m),b in kit.m.items():
 me=TR.to_mesh(b,f'Tractor {p} | {m}',32);me.materials.append(TR.material(m));ME.setdefault(p,[]).append((m,me))
def link(name,me,m,par,M):
 o=bpy.data.objects.new(name,me);EQ.objects.link(o);o.color=(*TR.MATS[m][0],1);o.parent=par;o.matrix_local=M;o['rig_id']=par['rig_id'];return o
def empty(name,M,par=None,size=.6):
 e=bpy.data.objects.new(name,None);EQ.objects.link(e);e.empty_display_type='ARROWS';e.empty_display_size=size;e.parent=par;e.matrix_local=M;return e
def foot(it,buf=0):
 """footprint corners of an item, for spacing"""
 i,st,x,y,h,*_=it;L=4.38 if st else 3.53;c,s=math.cos(math.radians(h)),math.sin(math.radians(h));return np.array([(x+c*a*(L/2+buf)-s*b*(.93+buf),y+s*a*(L/2+buf)+c*b*(.93+buf)) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))])
def inside(P,q):
 r=[np.cross(P[(i+1)%4]-P[i],q-P[i]) for i in range(4)];return min(r)>0 or max(r)<0
JS={};used={};nc=0
for it in ITEMS:
 i,st,x,y,h,steer,load=it;R=Matrix.Rotation(math.radians(h),4,'Z');o0=Vector((x,y,20))-R@Vector((CX[bool(st)],0,0));root_=empty('RIG | Tractor '+i,Matrix.Translation(o0)@R,size=1.2);root_['rig_id']='Tractor_'+i;I=Matrix.Identity(4)
 for p in ['Body','Start' if st else 'Rear']+([load] if load else []):
  for m,me in ME[p]:link(f'Tractor {i} | {p} | {m[8:] if m.startswith("Tractor") else m}',me,m,root_,I)
 for n,wx,sd,p,rz in(('FL',TR.XF,1,'WheelF',TR.RT),('FR',TR.XF,-1,'WheelF',TR.RT),('RL',TR.XR,1,'WheelR',TR.RR),('RR',TR.XR,-1,'WheelR',TR.RR)):
  q=empty(f'RIG | Tractor {i} wheel {n}',Matrix.Translation((wx,sd*TR.YW,rz-.004))@Matrix.Rotation(math.radians(steer) if n[0]=='F' else 0,4,'Z'),root_,.3);q['rig_id']='Tractor_'+i
  for m,me in ME[p]:link(f'Tractor {i} | wheel {n} | {m[8:]}',me,m,q,Matrix.Rotation(0 if sd>0 else math.pi,4,'Z')@Matrix.Rotation(.37*len(i+n)*int(i[1]),4,'Y'))
 num=str(2014200+int(i[1]));kn=TR.Kit('full')
 for sd in(-1,1):kn.text('n',num,(TR.S(1.06),sd*TR.W,.875),(-sd,0,0),(0,0,1),.052)
 me=TR.to_mesh(kn.m[('n','Tractor Stencil')],f'Tractor {i} number');me.materials.append(TR.material('Tractor Stencil'));link(f'Tractor {i} | number',me,'Tractor Stencil',root_,I)
 # chains: from each shackle to the best free tie-down point beside the tractor
 M=Matrix.Translation(o0)@R;kc=TR.Kit('full');CH=[]
 for sx in(.69,2.66):
  for sd in(-1,1):
   a=M@Vector((TR.S(sx),sd*(TR.W-.021),.797));best=None
   for r in RINGS[(abs(RINGS[:,0]-a.x)<2.2)&(abs(RINGS[:,1]-a.y)<2.2)]:
    k_=tuple(np.round(r[:2],2));l=M.inverted()@Vector(r);out=sd*l.y-TR.W;dx=l.x-TR.S(sx)
    if used.get(k_,0)>1 or out<.04 or out>1.9 or abs(dx)>1.8 or any(j[0]!=i and any(inside(foot(j,.12),np.array(a.lerp(Vector(r),t))[:2]) for t in np.linspace(.05,1,14)) for j in ITEMS):continue
    f=abs(math.hypot(out,dx)-1.15)+(.35 if dx*(1 if sx<1 else -1)<0 else 0)+.5*used.get(k_,0)+(.4 if out<.28 else 0)   # a tie-down point takes two chains at most
    if best is None or f<best[0]:best=(f,r,k_)
   if best is None:print(i,'no tie-down for shackle',sx,sd,len(RINGS),a);continue
   used[best[2]]=used.get(best[2],0)+1;b=Vector(best[1])+Vector((0,0,.012));d=(b-a).normalized();L=(b-a).length;CH.append([[round(v,3) for v in a],[round(v,3) for v in b]])
   sag=lambda t:a.lerp(b,t)+Vector((0,0,-.045*4*t*(1-t)));t0=.40/L;TR.chain(kc,'c',[a]+[sag(t) for t in np.linspace(.02,.06/L+.02,3)],.0075,.05)
   kc.cyl('c','Chain Steel',sag(.08/L),sag(t0),.017,12);kc.cyl('c','Chain Steel',sag(.20/L),sag(.27/L),.030,14);kc.box('c','Chain Steel',(-.012,.012),(-.05,.05),(-.010,.010),.003,TR.frame(sag(t0),d))
   TR.chain(kc,'c',[sag(t) for t in np.linspace(t0+.01,1-.06/L,16)],.0072,.052)
   k2=[b+Vector((0,0,-.012))+(-d)*.0,b-d*.03+Vector((0,0,.004)),b-d*.075];kc.tube('c','Chain Steel',k2,.010,8);nc+=1
 b=kc.m[('c','Chain Steel')];me=TR.to_mesh(b,f'Tractor {i} chains',40);w=M.inverted();me.transform(w);me.materials.append(TR.material('Chain Steel'));link(f'Tractor {i} | chains',me,'Chain Steel',root_,I)
 JS[i]=dict(type='tractor_start' if st else 'tractor',x=round(o0.x,3),y=round(o0.y,3),heading=h,center=[x,y],steer=steer,load=load,number=num,chains=CH)
bpy.context.view_layer.update()
T_=lambda *a:[round(v,3) for v in a]
doc=dict(about='Deck equipment of the CVN-78 model. x, y and heading place the origin of each item. The item centre is listed for spacing checks.',units='metres and degrees',axes='ship axes: x forward from the stern, y port, flight deck at z 20. Heading 0 is the bow, 90 is port',
 types=dict(tractor=dict(name='A/S32A-49 tow tractor',origin='on the deck, on the centre line, 1.72 m behind the front face',length=3.53,width=1.86,height=1.02,wheels={n:T_(wx,sd*TR.YW,rz) for n,wx,sd,rz in(('FL',TR.XF,1,TR.RT),('FR',TR.XF,-1,TR.RT),('RL',TR.XR,1,TR.RR),('RR',TR.XR,-1,TR.RR))},steer_limit=30,front_hook=T_(1.88,0,.30),rear_hook=T_(-1.56,0,.36)),
  tractor_start=dict(name='A/S32A-49 with MSU-200 type start unit',same_as='tractor',length=4.38,rear_hook=T_(-2.41,0,.335))),items=JS)
q=next(p/'Ford/Data' for p in HERE_.parents if (p/'Ford/Data').exists());(q/'Equipment.json').write_text(json.dumps(doc,indent=1)+'\n')
new=[o for o in sc.objects if o.name not in old and o.type=='MESH'];bad=[]
for me in {o.data for o in new}:
 bm=bmesh.new();bm.from_mesh(me);v=bm.calc_volume(signed=True);e=sum(not x.is_manifold for x in bm.edges);bm.free()
 if e or v<=0:bad.append((me.name,e,v))
print('new meshes',len(new),'unique',len({o.data for o in new}),'chains',nc,'open or inverted',bad,'triangles',sum(sum(p.loop_total-2 for p in o.data.polygons) for o in new))
save('Q01','Nine tow tractors, four with start units')
