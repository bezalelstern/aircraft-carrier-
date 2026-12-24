"""E-2D with everything that moves for a launch and an arrested landing, round W04. usage: rig_e2d.py E2D-W02.blend OUT.blend
Adds to the wing fold of W02: propellers, rotodome, retracting landing gear with doors and folding braces, wheels, launch bar, flaps, ailerons, rudders, elevators, tail hook and the struts of the main gear.
All of these are loose parts of the downloaded model, only the nose brace is cut into its two links."""
from rig_lib import *;from h60_geo import cut
src,out=[str(Path(p).resolve()) for p in sys.argv[1:3]];bpy.ops.wm.open_mainfile(filepath=src,use_scripts=False);s=bpy.context.scene;O=bpy.data.objects;root=O['E2D'];frame=O['E2D_Frame'];col=bpy.data.collections['E-2D'];mats={m.name:m for m in bpy.data.materials};body=O['E2D_Body'];P=Parts(soup(body));R=Rig(root,col,mats,'E2D_')
from lib import drive_quat
R.o['Body']=body;sd=lambda y:1 if y>0 else -1;K=np.linspace(0,1,41);I=[np.eye(3)]*41
for n,a,b,t in(('gear',0,1,'0 down, 1 up with the doors closed'),('launch_bar',0,1,'0 up, 1 on the deck'),('flaps',0,1,'0 up, 1 full. Take-off is 0.66'),('roll',-1,1,'ailerons, 1 rolls to starboard'),('rudder',-1,1,'1 turns the nose to starboard'),('pitch',-1,1,'elevators, 1 raises the nose'),('hook',0,1,'0 up, 1 down as far as it goes'),('strut',-1,1,'main gear, 0 parked, 1 hanging in the air, -1 pressed in'),('prop',0,1,'propellers, 1 is one turn'),('dome',0,1,'rotodome, 1 is one turn')):R.prop(n,a,b,t)
info={}
# ---- propellers: clockwise seen from behind
for n,y in(('L',1),('R',-1)):
 on=(P.ce[:,1]*y>1.1)&(P.ce[:,1]*y<5.3)&(P.lo[:,0]>3.45)&(P.hi[:,0]<4.6);bl=P.where(on&(P.n==222));assert len(bl)==8;c=V(3.675,(P.lo[bl,1].min()+P.hi[bl,1].max())/2,(P.lo[bl,2].min()+P.hi[bl,2].max())/2);r=max(P.hi[bl,2].max()-c[2],P.hi[bl,1].max()-c[1]);m=P.pull(bl);R.add('Prop_'+n,P.pull(P.where(on)),frame,c);R.add('PropBlades_'+n,m,'Prop_'+n,c)
 info['prop_'+n]=dict(c=c,r=r);R.spin('Prop_'+n,'prop',(1,0,0));print('propeller',n,c.round(3),'radius',r.round(3))
# ---- rotodome
i=P.where((P.lo[:,2]>4.70)&(np.hypot(P.ce[:,0]+1.70,P.ce[:,1])<3.0));c=(P.lo[i].min(0)+P.hi[i].max(0))/2;R.add('Dome',P.pull(i),frame,c);R.spin('Dome','dome',(0,0,1));print('dome',c.round(3),len(i))
# ---- main gear: forward, with the wheel turned flat under the leg
A=V(.005,3.206,1.905);F=V(1.10,3.206,2.02);E=V(.572,3.206,1.70);Q=V(.18,3.206,1.05);L1,L2=[math.hypot(*(a-b)[[0,2]]) for a,b in((F,E),(E,Q))];UP=91.;swing=ss((K-.16)/.60);sgn=np.sign(np.cross((Q-F)[[0,2]],(E-F)[[0,2]]))
ground=lambda n:info.setdefault(n,{})
# The piston slides in the leg, the two torque links follow it. In the axes of the lower leg, port side.
EXT,PRESS=.11,.12;T1,T2,T3_=V(-.138,3.206,.991),V(-.350,3.206,.735),V(-.140,3.206,.420);hold={}
def split(m):
 q=Parts(m);one=lambda k_:np.flatnonzero((q.n==k_[0])&(abs(q.lo[:,2]-k_[1])<.02));a=one((396,.693));b=one((440,.379));assert len(a)==len(b)==1;up,low=q.pull(a),q.pull(b);hold['p']=(up,low,q.pull(q.where((q.hi[:,2]<.62)|(q.n==142))));return q.rest()
def struts(n,pv,mr,G,wheel,W):
 up,low,pis=hold['p'];X=np.linspace(-1,1,17);dz=[-EXT*x if x>0 else -PRESS*x for x in X];l1,l2=np.hypot(*(T1-T2)[[0,2]]),np.hypot(*(T2-T3_)[[0,2]]);S0=V(.02,3.206,1.10)
 R.add('MainPiston_'+n,G(pis),'MainLower_'+n,pv(S0));b0=np.array(R.o['MainPiston_'+n].location);R.drive('MainPiston_'+n,'strut',X,[np.eye(3)]*17,[b0+V(0,0,d) for d in dz]);R.add('MainWheel_'+n,G(wheel),'MainPiston_'+n,pv(W));R.add('MainLinkUp_'+n,G(up),'MainLower_'+n,pv(T1));R.add('MainLinkLow_'+n,G(low),'MainPiston_'+n,pv(T3_));A_,B_=[],[]
 for d in dz:q=T3_+V(0,0,d);e=[link2(T1,q,l1,l2,s_) for s_ in(1,-1)];e=min(e,key=lambda p:p[0]);A_.append(mr(aim(T1,T2,T1,e)));B_.append(mr(aim(T3_,T2,q,e)))
 R.drive('MainLinkUp_'+n,'strut',X,A_);R.drive('MainLinkLow_'+n,'strut',X,B_)
for n,y in(('L',1),('R',-1)):
 f=(lambda m:m) if y>0 else flip;b=lambda lo,hi:(P.lo[:,0]>lo[0])&(P.hi[:,0]<hi[0])&(P.lo[:,2]>lo[2])&(P.hi[:,2]<hi[2])&(np.minimum(P.lo[:,1]*y,P.hi[:,1]*y)>lo[1])&(np.maximum(P.lo[:,1]*y,P.hi[:,1]*y)<hi[1]);cor=lambda x0,y0,y1,z0:(x0,y0 if y>0 else -y1,z0)
 da=[P.find(244,cor(-.18,3.39,3.59,1.18)),P.find(244,cor(-.18,2.78,3.00,1.15))];df=[P.find(260,cor(1.169,3.201,3.687,1.218)),P.find(260,cor(1.169,2.714,3.201,1.218))];d1=P.find(264,cor(.13,3.12,3.31,.98));d2=P.find(380,cor(.525,2.75,3.662,1.657))
 md=[f(P.pull(q)) for q in da+df];b1,b2=f(P.pull(d1)),f(P.pull(d2));box=b((-.6,2.6,-.1),(1.05,3.72,2.08));wh=P.where(box&(abs(P.ce[:,0])<.03)&(abs(P.ce[:,2]-.43)<.03)&(P.hi[:,2]-P.lo[:,2]>.3)&(P.n!=96));wheel=f(P.pull(wh));lower=f(P.pull(P.where(box&(P.hi[:,2]<1.045))));upper=f(P.pull(P.where(box&(P.hi[:,0]<1.04)&(P.lo[:,0]<.98))));lower=split(lower);W=V(0,2.94,.43)
 if y>0:print('main wheel',wheel.v.min(0).round(3),wheel.v.max(0).round(3),'leg',lower.v.min(0).round(2),lower.v.max(0).round(2),upper.v.min(0).round(2),upper.v.max(0).round(2))
 G=lambda m:f(m);pv=lambda p:p*(MIR if y<0 else 1);mr=lambda Rm:np.diag(MIR)@Rm@np.diag(MIR) if y<0 else Rm
 R.add('MainLeg_'+n,G(upper),frame,pv(A));S0=V(.02,3.206,1.10);R.add('MainLower_'+n,G(lower),'MainLeg_'+n,pv(S0));struts(n,pv,mr,G,wheel,W);R.add('MainBraceUp_'+n,G(b2),frame,pv(F));R.add('MainBraceLow_'+n,G(b1),frame,pv(E))
 Rl=[ry(UP*q) for q in swing];tw=[rot((0,0,1),90*q) for q in ss((K-.20)/.45)];R.drive('MainLeg_'+n,'gear',K,[mr(r) for r in Rl]);R.drive('MainLower_'+n,'gear',K,[mr(r) for r in tw]);Ru,Rd,Ld=[],[],[]
 for r in Rl:q=(Q-A)@r.T+A;e=link2(F,q,L1,L2,sgn if sgn else 1);Ru.append(mr(aim(F,E,F,e)));Rd.append(mr(aim(E,Q,e,q)));Ld.append(pv(e))
 R.drive('MainBraceUp_'+n,'gear',K,Ru);R.drive('MainBraceLow_'+n,'gear',K,Rd,Ld)
 # doors. The aft pair stands open with the gear down, the forward pair opens only for the wheel to pass
 for j,(m,nm) in enumerate(zip(md,('MainDoorAO_','MainDoorAI_','MainDoorFO_','MainDoorFI_'))):
  w=1 if j%2==0 else -1;x=m.v[:,0];k0,k1=x.min(),x.max();g=[]      # hinge: the upper edge
  for a_,b_ in((k0,k0+.2),(k1-.2,k1)):q=m.v[(x>=a_)&(x<=b_)];g.append(q[np.argsort(-q[:,2])[:3]].mean(0))
  ax=unit(g[1]-g[0]);low=m.v[np.argsort(m.v[:,2])[:max(4,len(m.v)//12)]].mean(0)
  if j<2:
   T=np.arange(0,125,1.);yy=[abs(((low-g[0])@rot(tuple(ax),-w*t).T+g[0])[1]-3.206) for t in T];zz=[((low-g[0])@rot(tuple(ax),-w*t).T+g[0])[2] for t in T];t=T[int(np.argmin(yy))];rr=[rot(tuple(ax),-w*t*q) for q in ss((K-.80)/.20)]
  else:t=96.;rr=[rot(tuple(ax),w*t*(ss(q/.16)-ss((q-.80)/.20))) for q in K]
  if y>0:print(nm,'hinge',g[0].round(2),g[1].round(2),'angle',t,'free edge',low.round(2),'->',((low-g[0])@rr[-1 if j<2 else 8].T+g[0]).round(2))
  R.add(nm+n,G(m),frame,pv(g[0]));R.drive(nm+n,'gear',K,[mr(r) for r in rr])
# ---- nose gear: aft
A=V(7.14,0,1.15);UP=-94.;swing=ss((K-.10)/.62);door=P.pull([P.find(76,(7.51,-.225,.314)),P.find(68,(7.766,-.011,.652))]);sides=[P.pull(P.find(132,(5.532,.292,.5))),P.pull(P.find(132,(5.532,-.363,.5)))];bar=P.pull(P.find(316,(7.33,-.07,.08)));brace=P.pull(P.find(820,(5.74,-.16,.45)));box=(P.lo[:,0]>6.70)&(P.hi[:,0]<7.52)&(abs(P.ce[:,1])<.32)&(P.hi[:,1]<.4)&(P.lo[:,1]>-.4)&(P.hi[:,2]<1.33);wh=P.where(box&(abs(P.ce[:,0]-7.14)<.03)&(abs(P.ce[:,2]-.10)<.03)&(P.hi[:,2]-P.lo[:,2]>.3));wheel=P.pull(wh);leg=P.pull(P.where(box));print('nose leg',leg.v.min(0).round(2),leg.v.max(0).round(2),'wheels',wheel.v.min(0).round(2),wheel.v.max(0).round(2))
R.add('NoseLeg',leg,frame,A);R.add('NoseWheel',wheel,'NoseLeg',V(7.14,0,.10));B=V(7.39,0,.115);R.add('LaunchBar',bar,'NoseLeg',B);R.drive('LaunchBar','launch_bar',np.linspace(0,1,9),[ry(-65.*q) for q in np.linspace(0,1,9)]);Rl=[ry(UP*q) for q in swing];R.drive('NoseLeg','gear',K,Rl)
F=V(5.79,0,1.035);Q=V(6.87,0,.485);E=V(6.33,0,(F[2]+Q[2])/2);fore,aft,_=cut(brace,6.33);L1,L2=[math.hypot(*(a-b)[[0,2]]) for a,b in((F,E),(E,Q))];R.add('NoseBraceUp',aft,frame,F);R.add('NoseBraceLow',fore,frame,E);Ru,Rd,Ld=[],[],[]
for r in Rl:q=(Q-A)@r.T+A;e=link2(F,q,L1,L2,1.);Ru.append(aim(F,E,F,e));Rd.append(aim(E,Q,e,q));Ld.append(e)
R.drive('NoseBraceUp','gear',K,Ru);R.drive('NoseBraceLow','gear',K,Rd,Ld)
h=V(7.525,0,.965);low=V(7.965,0,.322);a0=math.degrees(math.atan2(low[2]-h[2],low[0]-h[0]));t=-(180+a0-3.);R.add('NoseDoorF',door,frame,h);R.drive('NoseDoorF','gear',K,[ry(t*q) for q in ss((K-.76)/.24)]);print('front door turns',round(t,1))
for m,w,n in zip(sides,(1,-1),'LR'):h=V(5.532,w*.335,.846);R.add('NoseDoor'+n,m,frame,h);R.drive('NoseDoor'+n,'gear',K,[rot((1,0,0),-w*88*q) for q in ss((K-.76)/.24)])
# ---- flaps on the inner wing and on the outer panel, ailerons, rudders
def front(m):
 """line along the front edge, from the smaller to the larger |y|"""
 v=m.v;y=abs(v[:,1]);g=[]
 for lo in(True,False):
  q=v[y<y.min()+.12*np.ptp(y)] if lo else v[y>y.max()-.12*np.ptp(y)];g.append(q[np.argsort(-q[:,0])[:4]].mean(0))
 return g
N9=np.linspace(0,1,9);N9s=np.linspace(-1,1,9)
def flap(n,m,parent,pp,y,deg=32.,slide=.26):
 g0,g1=front(m);ax=unit(g1-g0)*(1 if y>0 else -1);R.add(n,m,parent,g0,pp);base=np.array(R.o[n].location);R.drive(n,'flaps',N9,[rot(tuple(ax),-deg*q) for q in N9],[base+V(-slide,0,-.10)*min(1,q*1.3) for q in N9])
 low=(m.v-g0)@rot(tuple(ax),-deg).T;assert low[:,2].min()<-.1,(n,low[:,2].min())
for n,y in(('L',1),('R',-1)):
 i=P.find(147,(-1.82,.85 if y>0 else -3.34,2.73),.05);flap('FlapIn_'+n,P.pull(i),frame,None,y)
 w=O['E2D_WingOuter_'+n];hp=np.array(w.location);q=Parts(soup(w));f=(q.ce[:,1]*y);fl=np.flatnonzero((q.n==143)&(q.lo[:,0]<-1.3)&(q.hi[:,0]<0));ai=np.flatnonzero((q.n==200)&(f>4)&(f<7)|(q.n==140)&(f>6.4)&(q.ce[:,0]<-.4));assert len(fl)==1 and len(ai)>=2,(len(fl),len(ai))
 flap('FlapOut_'+n,q.pull(fl),w,None,y);m=q.pull(ai);g0,g1=front(q.a.take(np.isin(q.l,np.flatnonzero((q.n==200)&(f>4)&(f<7)))));ax=unit(g1-g0)*(1 if y>0 else -1)
 R.add('Aileron_'+n,m,w,g0);R.add('AileronTrim_'+n,None,w,g0)
 # droop with the flaps on an empty, roll on the surface itself
 e=R.o['AileronTrim_'+n];a=R.o['Aileron_'+n];a.parent=e;a.location=(0,0,0);R.drive('AileronTrim_'+n,'flaps',N9,[rot(tuple(ax),-14*x) for x in N9]);R.drive('Aileron_'+n,'roll',N9s,[rot(tuple(ax),(16*x if x*y>0 else 12*x)*y) for x in N9s])
 rest=q.rest();old=w.data;w.data=to_blender(rest,old.name+' W04',mats);bpy.data.meshes.remove(old)
 for nm,c1,c2 in(('Low',(116,(-8.43,3.59,4.08,1.83)),(66,(-8.82,3.61,4.05,1.91))),('Up',(110,(-8.43,3.33,3.68,3.84)),(68,(-8.82,3.35,3.67,3.81)))):
  g=[]
  for k_,(cn,(x0,y0,y1,z0)) in enumerate((c1,c2)):
   m=P.pull(P.find(cn,(x0,y0 if y>0 else -y1,z0)));v=m.v;zt=[v[v[:,2]>v[:,2].max()-.25],v[v[:,2]<v[:,2].min()+.25]];g=[z_[np.argsort(-z_[:,0])[:3]].mean(0) for z_ in zt];ax=unit(g[0]-g[1]);nn=f'Rudder{nm}{"AB"[k_]}_{n}';R.add(nn,m,frame if k_==0 else f'Rudder{nm}A_{n}',g[1]);R.drive(nn,'rudder',N9s,[rot(tuple(ax),(18 if k_==0 else 12)*x) for x in N9s])
# ---- elevators, hinged along their front edge, and the A-frame tail hook, hinged at its two front ends
for n,y in(('L',1),('R',-1)):
 m=P.pull(P.find(36,(-8.83,.16 if y>0 else -3.38,2.97)));g0,g1=front(m);ax=unit(g1-g0)*(1 if y>0 else -1);R.add('Elevator_'+n,m,frame,g0);R.drive('Elevator_'+n,'pitch',N9s,[rot(tuple(ax),(24 if x>0 else 18)*x) for x in N9s]);t_=((m.v-g0)@rot(tuple(ax),24).T)[:,2].max();assert t_>.1,('elevator',n,t_)
HP=V(-6.51,0,1.455);frm=P.pull(P.find(412,(-8.06,-.46,1.40)));pt=P.pull(P.find(164,(-8.43,-.06,1.58)));hk=join([frm,pt]);R.add('Hook',hk,frame,HP);N17=np.linspace(0,1,17);HA=62.;R.drive('Hook','hook',N17,[ry(HA*q) for q in N17])
rf=np.array(frame.matrix_basis);tip=pt.v[np.argsort(pt.v[:,0]-.4*pt.v[:,2]*0)[:12]].mean(0);w_=lambda p:(rf@np.append(p,1))[:3];hp,tp=w_(HP),w_(tip);print('hook: pivot',hp.round(3),'tip',tp.round(3),'length',np.linalg.norm(tp-hp).round(3),'rest angle',np.degrees(math.atan2(hp[2]-tp[2],hp[0]-tp[0])).round(2))
old=body.data;body.data=to_blender(P.rest(),old.name+' W04',mats);bpy.data.meshes.remove(old)
# ---- lamps, on the part that carries them. Position lights at the wing tips and tail, red beacons on the roof and belly. Places are measured on the model
lamps=[]
def lamp(node,p,nrm,a,w,color,group,k=1.):lamps.append(dict(node=node,p=[round(float(x),4) for x in p],n=[round(float(x),4) for x in unit(nrm)],a=[round(float(x),4) for x in a],w=w,color=color,group=group,k=k))
for n,y in(('L',1),('R',-1)):
 v=soup(O['E2D_WingOuter_'+n]).v;tip=v[v[:,1]*y>(v[:,1]*y).max()-.16];q=tip[np.argsort(-tip[:,0])[:6]].mean(0);print('wing tip',n,q.round(3),(v[:,1]*y).max().round(3))
 lamp('E2D_WingOuter_'+n,(q[0]-.05,(v[:,1]*y).max()*y-y*.03,q[2]),(.55,y*.85,0),(.09,0,0),.035,'red' if y>0 else 'green','position')
 lamp('E2D_WingOuter_'+n,(q[0]-.55,(v[:,1]*y).max()*y-y*.01,q[2]+.02),(0,y,.25),(.20,0,0),.03,'form','formation',.3)
 fin=np.array([[-7.45,4.10,3.30],[-7.45,4.0,2.55]]) if 0 else None
 lamp('E2D_Body',(-6.2,y*.71,2.30),(0,y,.1),(.26,0,0),.04,'form','formation',.3);lamp('E2D_Body',(6.55,y*.86,1.96),(0,y,.05),(.22,0,0),.04,'form','formation',.3)
lamp('E2D_Body',(-8.86,0,2.70),(-1,0,.1),(0,.05,0),.05,'white','position',.8)
lamp('E2D_Body',(5.48,0,2.995),(0,0,1),(.09,0,0),.06,'red','beacon');lamp('E2D_Body',(4.83,0,.69),(0,0,-1),(.05,0,0),.05,'red','beacon')
lamp('E2D_NoseLeg',(0.20,0,-.32),(1,0,-.06),(0,.07,0),.07,'white','taxi')
root['lamps']=json.dumps(lamps);root['spin']=json.dumps({'E2D_Prop_L':dict(axis=[1,0,0],rpm=1106),'E2D_Prop_R':dict(axis=[1,0,0],rpm=1106),'E2D_Dome':dict(axis=[0,0,1],rpm=5.5)})
root['discs']=json.dumps([dict(node='E2D_Prop_'+n,blades='E2D_PropBlades_'+n,r=round(float(info['prop_'+n]['r']),3),count=8,axis=[1,0,0]) for n in 'LR'])
t=bpy.data.texts.get('README') or bpy.data.texts.new('README');t.clear();t.write('E-2D Hawkeye, round W04. Custom properties on the empty E2D: wing_fold, gear, launch_bar, flaps, roll, rudder, pitch, hook, strut, prop, dome.\nMesh: "Grumman E-2D Advanced Hawkeye" by Muhamad Mirza Arrafi, CC BY 4.0, changed.\n')
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=out,compress=True);print('saved, triangles',sum(len(o.data.polygons) for o in O if o.type=='MESH'),'left in body',len(body.data.polygons))
