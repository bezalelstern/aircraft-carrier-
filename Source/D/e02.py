"""E02. Launch gear. Blast deflectors that rise on folding arms out of real deck pits, and catapult shuttles that run the stroke.
Sources: NATO video 865184 (side view of a raise, 11 Jan 2022 upload), video 876281 (raised deflector from behind, 8 March 2023),
photo 6034009 (arms and pit, 21 Jan 2020), photos 1929748 and 9461207 (shuttle). US patent 8360361 gives 50 degrees."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read());exec(open(HERE_/'gal.py').read())
GRP='53   E02 | launch gear';group(GRP);arch=hidden('95   E02 | replaced parts')
PT='Deflector Pit';CR,RD,WH='Deflector Cream','Deflector Red','Marking White'
MP=next(p for p in (HERE_/'Motion.json',*(q/'Ford/Data/Motion.json' for q in HERE_.parents)) if p.exists());MO=json.loads(MP.read_text())
# linkage in the panel's own frame: u aft-negative from the hinge line, w up from the hinge axis. Fitted to six video frames
AX=20.04;A_=(-2.42,-.22);P_=(-2.54,-.91);LA,LB=1.39,1.37;TOP=50.
def pose(t):
 """panel angle in degrees -> knee position, crank angle, strut angle (radians, direction from pivot, u to w)"""
 c,s=math.cos(math.radians(t)),math.sin(math.radians(t));a=np.array([A_[0]*c+A_[1]*s,-A_[0]*s+A_[1]*c]);p=np.array(P_);d=a-p;r=np.linalg.norm(d)
 h=(LA*LA-LB*LB+r*r)/2/r;q=math.sqrt(max(LA*LA-h*h,0));n=np.array([d[1],-d[0]])/r;n=n if n[0]>0 or r>2.6 else n;k=p+d/r*h+n*q
 return k,math.atan2(*(k-p)[::-1]),math.atan2(*(a-k)[::-1])
K0,c0,s0=pose(0);ST=[2.*i for i in range(26)];TAB=[pose(t) for t in ST]
un=lambda v:np.unwrap(v)
cr=un([q[1] for q in TAB]);st=un([q[2] for q in TAB]);CRK=np.degrees(-(cr-cr[0]));STR=np.degrees(-(st-st[0]))-CRK   # turn about +Y in Blender. The strut hangs on the crank
print('knee at rest',K0.round(2),'raised',TAB[-1][0].round(2),'crank turns %.1f strut %.1f'%(CRK[-1],STR[-1]))
D=bpy.data.objects['Deck • asymmetric perimeter'];sheet=bpy.data.objects['Web | deck sheet'];flat=json.loads(sheet['flattened'])
JB=[(1,205.76,-24.72,-14.08),(2,205.66,-2.02,8.62),(3,113.96,13.58,24.22),(4,95.56,27.08,37.72)];LEN=4.52
rig=group('60   Rig | pivots');EM={}
def pivot(n,loc,par=None):
 e=bpy.data.objects.new('RIG | '+n,None);rig.objects.link(e);e.empty_display_type='ARROWS';e.empty_display_size=.6;e.rotation_mode='XYZ';e['rig_id']=n;e['pivot']=1
 if par:e.parent=EM[par];e.location=Vector(loc)-EM[par].matrix_world.translation
 else:e.location=loc
 EM[n]=e;bpy.context.view_layer.update();return e
def ride(o,n):
 o['rig_id']=n;m=o.matrix_world.copy();o.parent=EM[n];o.matrix_parent_inverse=EM[n].matrix_world.inverted();o.matrix_world=m
def drive(e,ch,i,src,prop,xs,ys):
 d=e.driver_add(ch,i);d.driver.type='AVERAGE';v=d.driver.variables.new();v.targets[0].id=src;v.targets[0].data_path='["%s"]'%prop
 while d.modifiers:d.modifiers.remove(d.modifiers[0])
 d.keyframe_points.add(len(xs))
 for k,x,y in zip(d.keyframe_points,xs,ys):k.co=(x,y);k.interpolation='LINEAR'
 d.update()
def prop(e,n,mx,desc):e[n]=0.;e.id_properties_ui(n).update(min=0.,max=mx,soft_min=0.,soft_max=mx,description=desc)
class Part:
 def __init__(s,n):s.n=n;s.m={}
 def __call__(s,p,m):return s.m.setdefault((p,m),MB())
 def done(s,node=None):
  r=[]
  for (p,m),b in s.m.items():
   o=b.make('%s | %s'%(s.n,p),m);r.append(o)
   if node:ride(o,node)
  return r
for n,HX,Y0,Y1 in JB:
 nd='JBD_%d'%n;old=lambda q:next(o for o in visible() if re.match(q%n,o.name))
 # ---- opening in the deck slab, and in the flat web sheet
 bpy.ops.mesh.primitive_cube_add(size=1,location=(HX-LEN/2,(Y0+Y1)/2,(18.87+21)/2));k=bpy.context.object;k.scale=(LEN,Y1-Y0,21-18.87);bpy.context.view_layer.update();solo(D);md=D.modifiers.new('pit','BOOLEAN');md.object=k;md.operation='DIFFERENCE';md.solver='EXACT';bpy.context.view_layer.objects.active=D;bpy.ops.object.modifier_apply(modifier='pit');bpy.data.objects.remove(k)
 bm=bmesh.new();bm.from_mesh(sheet.data);f=[q for q in bm.faces if HX-LEN<(sheet.matrix_world@q.calc_center_median()).x<HX and Y0<(sheet.matrix_world@q.calc_center_median()).y<Y1];ar=sum(q.calc_area() for q in f);bmesh.ops.delete(bm,geom=f,context='FACES');bm.to_mesh(sheet.data);bm.free();print(nd,'sheet area removed %.2f of %.2f'%(ar,LEN*(Y1-Y0)))
 sr=old(r'CAT %02d  \|  surround');sn=sr.name;retire(sr,arch);flat=[q for q in flat if not re.match(r'JBD %02d  \|  (six plates|seams)'%n,q) and q!=sn]
 B=Part('JBD %02d'%n);yc=(Y0+Y1)/2
 def bx(b,p,m,u0,u1,y0,y1,w0,w1):b(p,m).box((HX+(u0+u1)/2,(y0+y1)/2,AX+(w0+w1)/2),(u1-u0,y1-y0,w1-w0))
 a,b_=.17,20.-AX   # dark frame round the opening, flattened into the sheet for the web
 for q in((-LEN-a,.17,Y0-a,Y0),(-LEN-a,.17,Y1,Y1+a),(-LEN-a,-LEN,Y0,Y1),(0,.17,Y0,Y1)):bx(B,'surround','Dark Interior',*q,b_,b_+.01)
 # ---- pit lining: walls and a floor with one slot under each pair of arms
 F0,F1=-.46,-.42;S0,S1=-2.90,-.78;W=(Y1-Y0)/6;h=.42
 for q in((-LEN,0,Y0,Y0+.015),(-LEN,0,Y1-.015,Y1),(-LEN,-LEN+.015,Y0+.015,Y1-.015),(-.015,0,Y0+.015,Y1-.015)):bx(B,'pit walls',PT,*q,F0,-.055)
 bx(B,'pit floor',PT,S1,-.015,Y0+.015,Y1-.015,F0,F1);bx(B,'pit floor',PT,-LEN+.015,S0,Y0+.015,Y1-.015,F0,F1);e=[Y0+.015]
 for i in range(6):c=Y0+W*(i+.5);e+=[c-h,c+h]
 e+=[Y1-.015]
 for i in range(0,14,2):bx(B,'pit floor',PT,S0,S1,e[i],e[i+1],F0,F1)
 for i in range(6):
  c=Y0+W*(i+.5)
  for s in(-1,1):   # crank bearing at the bottom of the slot
   for t in(-1,1):bx(B,'crank bearings','Gear Gray',P_[0]-.13,P_[0]+.13,c+s*W/6+t*.125-.02,c+s*W/6+t*.125+.02,-1.165,-.80)
 fx=B.done();flat+=[o.name for o in fx if 'surround' in o.name]
 # ---- moving parts
 hinge=(HX,yc,AX);e0=pivot(nd,hinge);prop(e0,'angle_deg',TOP,'Raise angle. 0 is flush with the deck, 50 is fully up')
 Pw=(HX+P_[0],yc,AX+P_[1]);Kw=(HX+K0[0],yc,AX+K0[1]);e1=pivot(nd+'_Crank',Pw);e2=pivot(nd+'_Strut',Kw,nd+'_Crank')
 drive(e0,'rotation_euler',1,e0,'angle_deg',[0,TOP],[0,math.radians(TOP)]);drive(e1,'rotation_euler',1,e0,'angle_deg',ST,np.radians(CRK));drive(e2,'rotation_euler',1,e0,'angle_deg',ST,np.radians(STR))
 for q in(r'JBD %02d  \|  six plates',r'JBD %02d  \|  seams'):ride(old(q),nd)
 U0,U1,wb,wt=-4.49,-.10,-.31,-.06;R=.03;sta=np.linspace(U1-R/2,U0+R/2,8)
 for pr in range(3):
  M=Part('JBD %02d%s'%(n,'ABC'[pr]))
  for i in(2*pr,2*pr+1):
   y0,y1=Y0+W*i+(.02 if i==0 else .008),Y0+W*(i+1)-(.02 if i==5 else .008);c=Y0+W*(i+.5)
   bx(M,'frame',CR,U0,U1,y0,y1,wt,-.037);bx(M,'backing','Dark Interior',U0,U1,y0,y1,-.037,-.03)
   for u in sta[:-1]:bx(M,'frame',CR,u-R/2,u+R/2,y0+R,y1-R,wb+.03,wt)
   for y,lo in((y0,i>0),(c-W/6-R/2,1),(c+W/6-R/2,1),(y1-R,i<5)):
    if not lo:continue
    if abs(y+R/2-c)>W/4:bx(M,'frame',CR,U0+R,U1,y,y+R,wb,wt);continue
    bx(M,'frame',CR,U0+R,-2.64,y,y+R,wb,wt);bx(M,'frame',CR,-2.64,-1.95,y,y+R,-.12,wt);bx(M,'frame',CR,-1.95,U1,y,y+R,wb,wt)   # notch for the arm
   def stripe(face,a0,a1,put):
    m=max(2,round((a1-a0)/(.34 if face=='side' else .295)));L=(a1-a0)/m;sl=wt-wb
    for j in range(m):
     lo,hi=a0+j*L,a0+(j+1)*L;cl=lambda v:min(max(v,a0),a1);poly=[(cl(lo),wt),(cl(hi),wt),(cl(hi+sl*(j<m-1)),wb),(cl(lo+sl*(j>0)),wb)]
     M(('red','white')[j%2]+' stripes',(RD,WH)[j%2]).loops([[put(q,w,d) for q,w in poly] for d in(0,1)])
   if i in(0,5):y=y0 if i==0 else y1-R;stripe('side',U0+R,U1,lambda q,w,d:(HX+q,y+R*d,AX+w))
   stripe('end',y0,y1,lambda q,w,d:(HX+U0+R*d,q,AX+w))
   for s in(-1,1):
    y=c+s*W/6
    for t in(-1,1):bx(M,'arm lugs',CR,A_[0]-.13,A_[0]+.13,y+t*.095-.018,y+t*.095+.018,-.34,-.08)
  M.done(nd)
 C=Part('JBD %02d'%n);V=lambda q,y:(HX+q[0],y,AX+q[1]);ka=(K0-np.array(P_))/LA;sa=(np.array(A_)-K0)/LB;nr=lambda q:np.array([-q[1],q[0]])
 def slab(b,p,q,y,w0,w1,t):   # tapered flat bar in the u-w plane
  p,q=np.array(p),np.array(q);d=(q-p)/np.linalg.norm(q-p);m=nr(d);b.loops([[V(g+m*i*w/2,y+j*t/2) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))] for g,w in((p,w0),(q,w1))])
 for i in range(6):
  for s in(-1,1):
   y=Y0+W*(i+.5)+s*W/6;q=C('cranks',CR);slab(q,np.array(P_)-ka*.10,K0-ka*.12,y,.25,.17,.14)
   for t in(-1,1):slab(q,K0-ka*.14,K0+ka*.08,y+t*.075,.17,.15,.04)
   q.lathe(V(P_,y-.15),V(P_,y+.15),[(0,.05),(.30,.05)],10);q.lathe(V(K0,y-.115),V(K0,y+.115),[(0,.045),(.23,.045)],10)
   z=C('struts',CR);slab(z,K0-sa*.07,K0+sa*.20,y,.13,.12,.10);z.lathe(V(K0+sa*.18,y),V(K0+sa*(LB-.44),y),[(0,.058),(LB-.62,.058)],10);z.lathe(V(K0+sa*(LB-.46),y),V(K0+sa*(LB-.33),y),[(0,.042),(.13,.042)],10);slab(z,K0+sa*(LB-.34),K0+sa*(LB+.07),y,.13,.13,.12);z.lathe(V(A_,y-.13),V(A_,y+.13),[(0,.045),(.26,.045)],10)
 for o in C.done():ride(o,nd+('_Crank' if 'cranks' in o.name else '_Strut'))
sheet['flattened']=json.dumps(flat);mt=mat(D);paint(D,mt)
# ---- shuttles: two horns at the back, launch bar notch in front of them, long low nose
S=[]
for n in range(1,5):
 o=next(o for o in visible() if re.match(r'CAT %02d  \|  shuttle'%n,o.name));w=verts(o);bed=next(q for q in visible() if re.match(r'CAT %02d  \|  slot lip'%n,q.name));b=verts(bed);c=(w.min(0)+w.max(0))/2
 E_=[b[q.vertices[1],:2]-b[q.vertices[0],:2] for q in bed.data.edges];d=max(E_,key=np.linalg.norm);d=d/np.linalg.norm(d)*np.sign(d[0]);nn=np.array([-d[1],d[0]]);off=(b[:,:2]-c[:2])@nn;c[:2]+=nn*(off.min()+off.max())/2;gap=sorted(set(((b[:,:2]-c[:2])@nn).round(3)))
 X=lambda s,t,z:(c[0]+d[0]*s+nn[0]*t,c[1]+d[1]*s+nn[1]*t,z);m=MB();z0=20.046
 plan=[(-.60,.03),(-.46,.15),(.05,.15),(.45,.10),(.62,.03)];zt=[.012,.035,.035,.022,.008]
 m.loops([[X(s,-h,z0),X(s,h,z0),X(s,h,z0+z),X(s,-h,z0+z)] for (s,h),z in zip(plan,zt)])
 prof=[(-.48,.03),(-.37,.20),(-.12,.265),(-.03,.27),(-.035,.215),(-.075,.17),(-.085,.12),(-.06,.075),(.0,.045),(.05,.03)]
 for t in(-.10,.10):m.loops([[X(s,t+q*.05,z0+z) for s,z in prof] for q in(-1,1)])
 m.loops([[X(s,q,z0+z) for s,z in((-.45,.03),(-.39,.12),(-.34,.15),(-.24,.15),(-.24,.03))] for q in(-.055,.055)])
 g=min(abs(x) for x in gap);t=min(.02,g*.7);m.loops([[X(s,-t,20.012),X(s,t,20.012),X(s,t,z0+.01),X(s,-t,z0+.01)] for s in(-.42,.10)])
 nm,tl=o.name,o.get('tl_id');q=m.make('tmp','Bare Steel');bpy.context.view_layer.update();me=q.data;o.data=me;o.matrix_world=q.matrix_world.copy();o.color=q.color;bpy.data.objects.remove(q);bpy.context.view_layer.update()
 nd='Shuttle_%d'%n;e=pivot(nd,(c[0],c[1],20.));prop(e,'stroke_m',103.6,'Metres forward of the launch position. Power ends at 91.4, brakes stop it by 103.6')
 for a in(0,1):drive(e,'location',a,e,'stroke_m',[0,103.6],[c[a],c[a]+d[a]*103.6])
 ride(o,nd);end=((b[:,:2]-c[:2])@d).max();S.append((n,d));print(nm,'slot gap',gap,'heading %.2f'%math.degrees(math.atan2(d[1],d[0])),'slot ahead %.1f'%end)
MO['motions']=[m for m in MO['motions'] if m['id'].startswith('lift_')]
for m in MO['motions']:m['group']='lifts'
r4=lambda v:[round(float(x),4) for x in v]
for n,_,_,_ in JB:MO['motions'].append(dict(id='deflector_%d'%n,group='launch',node='JBD_%d'%n,type='turn',axis=[0,0,-1],min=0,max=TOP,duration=3.2,easing='smooth',grade='angle published, raise time measured in video, lowering time assumed equal',links=[dict(node='JBD_%d_Crank'%n,axis=[0,0,-1],angles=[round(float(x),3) for x in CRK]),dict(node='JBD_%d_Strut'%n,axis=[0,0,-1],angles=[round(float(x),3) for x in STR])]))
for n,d in S:MO['motions'].append(dict(id='shuttle_%d'%n,group='launch',node='Shuttle_%d'%n,type='slide',axis=r4((d[0],0,-d[1])),min=0,max=103.6,power=91.4,duration=3.1,back=15,easing='launch',needs='deflector_%d'%n,grade='stroke and end speed published, braking measured from the slot, return time estimated'))
MP.write_text('{\n'+',\n'.join(' %s: %s'%(json.dumps(k),'[\n'+',\n'.join('  '+json.dumps(x) for x in v)+'\n ]' if isinstance(v,list) else json.dumps(v)) for k,v in MO.items())+'\n}\n')
bpy.context.view_layer.update();bad=health();print('open or inverted',len(bad),bad[:8]);save('E02','Launch gear: deflectors, pits, arms, shuttles')
