"""Round G03: fitted landing gear, doors and wheel bays on F18F-G02.blend. Run: python build.py OUT.blend"""
import sys,os; OUT=os.path.abspath(sys.argv[1]); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); os.chdir(os.path.dirname(os.path.abspath(__file__)))
import bpy
from lib import *; from kin import *
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE,'../../Models/F18F-G02.blend'))
sc=bpy.context.scene; sc.unit_settings.system='METRIC'; sc.render.fps=30; materials()
WB=0.
if G7: mat('Rim',(.70,.70,.68),.38,.1)
[bpy.data.texts.remove(t) for t in list(bpy.data.texts) if t.name=='README']
coll=bpy.data.collections.new('F18F landing gear'); sc.collection.children.link(coll)
z=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'plan.npz')); P,Q,PHIS=z['P'],z['Q'],z['phi']
z=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'brace.npz')); B,W,BF,BH=z['B'],z['W'],float(z['f']),z['h']
N=79; G=np.linspace(0,1,N); LEG=.78; PG=np.clip(G/LEG,0,1); PG=PG*PG*(3-2*PG)*.35+PG*.65; Rth=[rot(U,TH*g) for g in PG]; C=np.linspace(0,1,41); Y=V(0,1,0); X=V(1,0,0); Z=V(0,0,1)
def empty(name,loc,parent=None,size=.2):
    e=bpy.data.objects.new(name,None); e.empty_display_size=size; e.location=loc; e.parent=parent; e['tl_id']=name; coll.objects.link(e); return e
root=empty('F18_Gear',(0,0,0),size=.6)
for n,v,lo,hi,d in(('gear',0.,0,1,'0 down and locked, 1 stowed'),('main_compress',STATIC,0,1,'0 extended, 0.8 parked, 1 bottomed'),('nose_compress',STATIC,0,1,'0 extended, 0.8 parked, 1 bottomed'),
                   ('launch_bar',0.,0,1,'0 raised, 1 on deck'),('steer',0.,-1,1,'-1 to 1 = 75 degrees right to left'),('wheel_roll',0.,-1000,1000,'metres rolled forward')):
    root[n]=v; root.id_properties_ui(n).update(min=lo,max=hi,description=d)
def attach(ob,parent,pref=None):
    o=np.array(ob['ref']); ob.parent=parent; p=np.array(parent['ref']) if 'ref' in parent else np.zeros(3); ob.location=o-p; return ob
def leg(side):
    mir=side=='R'; n=lambda s:f'F18_MLG_{side}_{s}'; mount=empty(n('Mount'),(0,0,0),root)
    fin=lambda p,par: attach(p.finish(coll,mir),par)
    LL_=norm(K-T); at=lambda s: T+D0*s
    fwd=unit(np.cross(Y,D0)); fwd=fwd if fwd[0]>0 else -fwd; inb=unit(-Y+D0*(Y@D0)); ot=-inb
    # ---- upper fitting: trunnion, taper, brace ring
    p=Part(n('Trunnion'),T).thick(1.12,(at(-.05),at(.34)))
    p.lathe(T-U*.17,T+U*.13,[(0,.036),(.035,.036),(.035,.056),(.265,.056),(.265,.036),(.30,.036)])
    for q,d in((T-U*.173,-U),(T+U*.133,U)): p.lathe(q,q+d*.02,[(0,.026),(.012,.026)],'Steel',6)
    p.lathe(at(-.045),at(.32),[(0,.045),(.02,.06),(.08,.068),(.27,.088),(.32,.088)],seg=48); p.box(at(.01)-fwd*.05,D0,fwd,(.10,.12,.10),bev=.012)
    p.link(at(.05)-fwd*.02,at(.12)-fwd*.15,U,.05,.03,.045,hb=.013)
    ws=(W-T)@D0; w0=at(ws); wd=unit(W-w0); p.band(at(0),K,ws,.110,.055)
    for s in(-1,1): p.link(w0+wd*.09+D0*s*.022,W+D0*s*.022,D0,.034,.024,.014,hb=.011)
    p.pin(W,D0,.011,.075,'Steel')
    p.hose([at(.06)+fwd*.07,at(.14)+fwd*.088,at(.24)+fwd*.10+inb*.02],.006); p.hose([at(.05)+fwd*.06+inb*.04,at(.14)+fwd*.075+inb*.05,at(.24)+fwd*.08+inb*.058],.006)
    up=fin(p,mount); drive_quat(up,root,'gear',G,Rth,mir)
    # ---- barrel and knee fork, turns about the leg axis (planing)
    p=Part(n('Barrel'),K).thick(1.20,(at(.2),K)); b0=.27; bl=LL_-b0
    p.lathe(at(b0),K,[(0,.092),(.03,.099),(.05,.099),(.055,.090),(bl*.50,.090),(bl*.55,.097),(bl*.70,.099),(bl*.80,.084),(bl*.86,.06)],seg=52)
    for s in(.282,.43,.53): p.band(at(0),K,s,.101,.018,bolt=(Y if s!=.43 else None))
    for s in(-1,1):
        c=K+Y*s*.106; p.link(c,at(LL_-.27)+Y*s*.064,Y,.096,.072,.044,ha=.03,waist=.92,bev=.007); p.lathe(c-Y*.029,c+Y*.029,[(0,.055),(.058,.055)],'White',36)
    p.pin(K,Y,.034,.285,'Steel')
    for s in(-1,1): p.link(at(.42)-fwd*.02+Y*s*.03,S1+Y*s*.052,Y,.066,.040,.024,hb=.016,waist=1.05)
    p.link(at(.33)-fwd*.05,S1-(S1-at(.33))*.25,Y,.03,.024,.08,waist=.8); p.pin(S1,Y,.016,.135,'Steel')
    sq=(Q-T)@D0; qa=at(sq); off=unit(Q-qa); r0=min(.07,norm(Q-qa)*.5)
    p.link(qa+off*r0,Q,D0,.045,.022,.026,hb=.009); p.pin(Q,D0,.009,.052,'Steel',20)
    c=at(.485)+ot*.098; rr=[(.007*math.cos(k),.034+.007*math.sin(k)) for k in np.linspace(0,2*np.pi,10,endpoint=False)]
    p.lathe(c+D0*.036,c+D0*.036+unit(ot+.25*fwd),rr,'Steel',32,0,closed=True); p.box(c,D0,fwd,(.03,.05,.03),bev=.005)
    p.box(at(LL_-.13)+fwd*.078,D0,Y,(.085,.075,.03),'Placard',.003)
    for k in(-1,1): p.hose([at(.29)+inb*.104+fwd*.03*k,at(.44)+inb*.112+fwd*.032*k,at(.58)+inb*.106+fwd*.04*k,at(.74)+inb*.115+fwd*.05*k,K-Y*.145+fwd*.045*k+Z*.02],.0065)
    if G7:
        c=at(LL_-.20)-fwd*.112*p.fat; p.lathe(c-inb*.012,c+inb*.012,[(.008+.004*math.cos(k),.030+.004*math.sin(k)) for k in np.linspace(0,2*np.pi,7)[:-1]],'Steel',20,0,closed=True); p.link(c+fwd*.03,at(LL_-.20)-fwd*.09,inb,.012,.02,.02,'Steel')      # tie-down ring
        p.box(at(.50)+inb*.10-fwd*.05,D0,fwd,(.10,.06,.05),'Dark',.005);      # junction boxes
        for k in(.49,.62): p.lathe(at(k),at(k+.012),[(0,.1015),(.010,.1015)],'Steel',40,0)      # clamps
    fit=attach(p.finish(coll,mir),up); Rtw=[rot(D0,x) for x in np.interp(PG,np.linspace(0,1,len(PHIS)),PHIS)]; drive_quat(fit,root,'gear',G,Rtw,mir)
    # ---- trailing arm, brake, axle
    p=Part(n('Arm'),K); E=V(0,A[1]-.02,A[2]); M=K+(E-K)*.47+V(0,-.012,-.035); u1=unit(M-K); u2=unit(E-M); l1=norm(M-K); l2=norm(E-M); p.thick(1.20,(K,M),(M,E))
    p.pin(K,Y,.090,.160,bolt=False)
    p.lathe(K,M,[(0,.086),(.10,.086),(.16,.083),(l1+.02,.078)],seg=44); p.lathe(M-u2*.02,E,[(0,.076),(.05,.078),(l2+.02,.074)],seg=44)
    p.band(K,M,.185,.092,.026); p.band(M,E,.12,.086,.024)
    mid=K+(E-K)*.48+V(0,0,.03)
    for s in(-1,1): p.link(V(mid[0]+.02,S2[1]+s*.036,mid[2]),S2+Y*s*.045,Y,.075,.036,.026,hb=.015,waist=1.)
    p.pin(S2,Y,.015,.12,'Steel')
    a=lambda y:V(A[0],y,A[2])
    p.lathe(a(1.225),a(1.45),[(0,.062),(.012,.080),(.03,.092),(.19,.092),(.205,.10),(.225,.10)],seg=48)
    p.lathe(a(1.21),a(1.765),[(0,.034),(.545,.034)],'Steel',32)
    p.lathe(a(1.445),a(1.58),[(0,.12),(0,.163),(.028,.168),(.03,.155),(.12,.155),(.12,.09)],'Dark',56)
    for i in range(5): p.lathe(a(1.478+i*.02),a(1.49+i*.02),[(0,.10),(0,.166),(.011,.166),(.011,.10)],'Brake',56,.001)
    for k in np.linspace(0,2*np.pi,8,endpoint=False):
        c=a(1.43)+.135*(math.cos(k)*X+math.sin(k)*Z); p.rod(c,c+Y*.03,.021,'Steel',18); p.rod(c-Y*.008,c,.010,'Dark',6)
    p.link(a(1.30)+V(-.05,0,0),a(1.30)+V(-.135,0,.01),Y,.045,.026,.05,hb=.012); p.lathe(a(1.30)-Z*.08,a(1.30)-Z*.125,[(0,.034),(.02,.03),(.032,.016)],'Steel',24)
    nn=unit(np.cross(u2,Y)); nn=nn if nn[2]>0 else -nn
    for k in(0,1): p.hose([K+V(-.06,-.115+.02*k,-.03),K+u1*.17-Y*(.098-.015*k)+nn*.02,M-Y*(.092-.015*k)+nn*.03,M+u2*.17-Y*(.07-.03*k)+nn*.06,a(1.33+.02*k)+V(.03,0,.105),a(1.42)+.135*V(-math.cos(.8+k*.5),0,math.sin(.8+k*.5))-Y*.015],.0065)
    h0=K+u1*.12+Y*.115+nn*.03; h1=M+u2*.05+Y*.095+nn*.03; hl=norm(h1-h0)
    p.lathe(h0,h1,[q for i in range(int(hl/.0135)) for q in((i*.0135,.011),(i*.0135+.0065,.017))],'Hose',16,0); p.hose([h1-(h1-h0)*.2,h1,M+u2*.17+Y*.06+nn*.07,a(1.435)+V(.02,0,.12)],.006)
    arm=attach(p.finish(coll,mir),fit); Ra=[arm_R(c) for c in C]; drive_quat(arm,root,'main_compress',C,Ra,mir)
    whl(n('Wheel'),V(A[0],WHEEL_Y,A[2]),.396,.150 if G7 else .142,.1905,9,mir,arm,1)
    # ---- shock absorber
    p=Part(n('ShockCylinder'),S1).thick(1.14,(S1,S2)); d=unit(S2-S1)
    p.pin(S1,Y,.036,.070); p.lathe(S1,S1+d,[(.015,.03),(.04,.055),(.055,.070),(.085,.070),(.09,.064),(.27,.064),(.275,.070),(.305,.070),(.31,.058),(.372,.058),(.375,.050)],seg=44)
    sx=unit(-X-d*(d@-X)); p.rod(S1+d*.17+sx*.05,S1+d*.17+sx*.095,.010,'Steel',12); p.rod(S1+d*.17+sx*.095,S1+d*.17+sx*.108,.014,'Brass',6); p.lathe(S1+d*.12,S1+d*.15,[(0,.0655),(.028,.0655)],'Placard',44,.001)
    cy=attach(p.finish(coll,mir),fit); S2c=[K+R@(S2-K) for R in Ra]; ax_=lambda v:unit(np.cross(np.cross(v,Y),v))
    drive_quat(cy,root,'main_compress',C,[aim(S2-S1,Y,s-S1,Y) for s in S2c],mir)
    p=Part(n('ShockPiston'),S2); p.pin(S2,Y,.034,.062); p.lathe(S2,S1,[(0,.028),(.045,.032),(.05,.040),(.38,.040)],'Chrome',44)
    ro=attach(p.finish(coll,mir),arm); drive_quat(ro,root,'main_compress',C,[aim(S1-S2,Y,R.T@(S1-s),Y) for R,s in zip(Ra,S2c)],mir)
    # ---- folding side brace
    Wt=[T+R@(W-T) for R in Rth]; L=norm(W-B)*1.0006; L1,L2=L*BF,L*(1-BF)
    El=[]; Ns=[]; prev=None
    for w in Wt:
        v=w-B; D=norm(v); e=v/D; a1=(D*D+L1*L1-L2*L2)/(2*D); hh=math.sqrt(max(L1*L1-a1*a1,0)); up_=unit(BH-e*(e@BH)); El.append(B+e*a1+up_*hh); Ns.append(np.cross(e,up_))
    E0=El[0]; n0=Ns[0]
    p=Part(n('BraceUpper'),B).thick(1.25); p.pin(B,np.cross(n0,unit(E0-B)),.030,.05); p.lathe(B,E0,[(.03,.022),(.055,.036),(.075,.036),(.09,.024),(L1-.07,.024),(L1-.05,.03),(L1-.03,.03)],seg=28)
    for s in(-1,1): p.link(E0-unit(E0-B)*.05+n0*s*.024,E0+n0*s*.024,n0,.028,.028,.014,hb=.010)
    p.box(E0-unit(E0-B)*.115,unit(E0-B),n0,(.075,.05,.062),bev=.006); p.pin(E0,n0,.011,.072,'Steel')
    bu=attach(p.finish(coll,mir),mount); drive_quat(bu,root,'gear',G,[aim(E0-B,n0,e-B,nn) for e,nn in zip(El,Ns)],mir)
    p=Part(n('BraceLower'),E0).thick(1.25); p.pin(E0,n0,.027,.030); p.lathe(E0,W,[(.02,.018),(.05,.021),(L2-.07,.021),(L2-.05,.028),(L2-.03,.026)],seg=28); p.pin(W,D0,.024,.026,bolt=False)
    bl=attach(p.finish(coll,mir),mount); drive_quat(bl,root,'gear',G,[aim(W-E0,n0,w-e,nn) for w,e,nn in zip(Wt,El,Ns)],mir); drive_loc(bl,root,'gear',G,El,mir)
    # ---- planing link
    Qt=[T+R@(rot(D0,x)@(Q-T)) for R,x in zip(Rth,np.interp(PG,np.linspace(0,1,len(PHIS)),PHIS))]
    p=Part(n('PlaningLink'),P); LL=norm(Q-P); p.pin(P,U,.022,.032); p.lathe(P,Q,[(.012,.010),(.05,.010),(.07,.012),(LL-.07,.012),(LL-.05,.010),(LL-.012,.010)],seg=24); p.pin(Q,D0,.018,.020,bolt=False)
    for k in(.06,LL-.075): p.lathe(P+unit(Q-P)*k,Q,[(0,.017),(.014,.017)],'Steel',6,.001)
    pl=attach(p.finish(coll,mir),mount); drive_quat(pl,root,'gear',G,[aim(Q-P,U,q-P,R@U) for q,R in zip(Qt,Rth)],mir)
def whl(name,c,R,hw,rim,holes,mir,parent,out):
    """tyre, forged rim and hub. out=+1: open face on +Y"""
    p=Part(name,c); y=Y*out; O=c-y*hw
    sec=[(.045,rim+.004),(.028,rim+.018),(.016,rim+.05),(.006,(rim+R)/2+.005),(.004,(rim+R)/2+.03),(.010,R-.045),(.024,R-.018),(.045,R-.0055)]
    gro=[]; w=2*hw; 
    for i,f in enumerate((.24,.37,.50,.63,.76)): gro+=[(w*f-.0055,R-.0004-.012*abs(f-.5)),(w*f-.004,R-.009),(w*f+.004,R-.009),(w*f+.0055,R-.0004-.012*abs(f-.5))]
    if LOD>1: gro=[(w*.5,R)] if LOD==2 else []; sec=[sec[i] for i in((0,2,4,6,7) if LOD==2 else (0,4,7))]
    prof=sec+gro+[(w-a,b) for a,b in reversed(sec)]+[(w-.03,rim-.004),(.03,rim-.004)]
    p.lathe(O,O+y,prof,'Rubber',112,.0016,closed=True)
    for s in(() if LOD>1 else (.0045,w-.0045)): p.lathe(O+y*(s-.003),O+y*(s+.003),[(0,rim+.062),(.006,rim+.062),(.006,rim+.066),(0,rim+.066)],'Rubber',96,.001,closed=True)
    RIM='Rim' if G7 else 'White'
    if LOD==3: p.lathe(O,O+y,[(.028,rim*.55),(.022,rim+.012),(w-.022,rim+.012),(w-.028,rim*.55)],'Rim',96,0,closed=True)
    else: p.lathe(O,O+y,[(.030,rim-.012),(.022,rim+.012),(.030,rim+.014),(.048,rim+.001),(w-.048,rim+.001),(w-.030,rim+.014),(w-.022,rim+.012),(w-.030,rim-.012),(w-.075,rim-.022),(.075,rim-.022)],RIM,96,.002,closed=True)
    dk=w-.088; wc=O+y*dk; k0=rim*.63
    p.plate([circ(0,0,rim-.015,72),circ(0,0,.036,28)]+[circ(k0*math.cos(a),k0*math.sin(a),rim*(.125 if holes>6 else .165),22) for a in np.linspace(0,2*np.pi,holes,endpoint=False)],wc,X,Z,.022,RIM,.004)
    p.lathe(O,O+y,[(dk-.03,.030),(dk-.03,rim*.40),(dk+.012,rim*.40),(dk+.022,rim*.34),(dk+.045,rim*.33),(dk+.05,rim*.27),(dk+.052,.0)],RIM,44,.002)
    p.lathe(O+y*(dk+.05),O+y,[(0,rim*.17),(.009,rim*.17)],'Steel',6,.001)
    if G7:
        p.lathe(O,O+y,[(dk-.055,.03),(dk-.055,rim-.03),(dk-.05,rim-.03),(dk-.05,.03)],'Dark',56,0,closed=True)      # brake disc behind the holes
        p.lathe(O,O+y,[(dk+.052,rim*.20),(dk+.062,rim*.19),(dk+.066,rim*.10),(dk+.067,0)],'Steel',30,.001)      # hub cap
        if LOD<2:
            for a in np.linspace(0,2*np.pi,8,endpoint=False): q=wc+rim*.30*(math.cos(a)*X+math.sin(a)*Z)+y*.045; p.rod(q,q+y*.008,.006,'Steel',6,cham=0)
            for a in(0,np.pi):      # red slip marks across tyre and rim
                q=O+y*(w-.004)+(rim+.030)*(math.cos(a)*X+math.sin(a)*Z); p.box(q,math.cos(a)*X+math.sin(a)*Z,y,(.030,.007,.011),'Red',0)
    for a in(() if LOD>1 else np.linspace(0,2*np.pi,holes,endpoint=False)+np.pi/holes):
        q=wc+rim*.80*(math.cos(a)*X+math.sin(a)*Z)+y*.010; p.rod(q,q+y*.010,.0085,'Steel',6,cham=.001)
    q=wc+rim*.55*Z+y*.005; q=wc+rim*.86*(math.cos(.2)*X+math.sin(.2)*Z); p.rod(q,q+y*.045,.004,'Brass',10)
    ob=attach(p.finish(coll,mir),parent); xs=np.array([-1000.,1000.]); ob.rotation_mode='XYZ'
    drive(ob,'rotation_euler',1,root,'wheel_roll',xs,xs/R); 
    for m in ob.animation_data.drivers: m.extrapolation='LINEAR'
    return ob
def nose():
    n=lambda s:f'F18_NLG_{s}'; mount=empty(n('Mount'),(0,0,0),root); fin=lambda p,par: attach(p.finish(coll),par)
    OX=5.885; AX=V(5.815,0,.252); NT=V(OX,0,1.53); u=V(0,0,1); s=lambda zz: V(OX,0,zz); DL=V(5.675,0,.80); DU=V(4.55,0,1.425); f=X
    TOT=-np.radians(98.3); Rn=[rot(Y,TOT*g) for g in PG]
    p=Part(n('Strut'),NT)
    p.lathe(s(.668),s(1.60),[(0,.080),(.02,.086),(.06,.086),(.065,.076),(.25,.076),(.255,.083),(.285,.083),(.29,.072),(.58,.072),(.585,.078),(.62,.078),(.625,.068),(.90,.066)],seg=52)
    p.lathe(NT-Y*.145,NT+Y*.145,[(0,.030),(.015,.030),(.015,.046),(.275,.046),(.275,.030),(.29,.030)],seg=36); p.box(NT,X,Z,(.15,.13,.17),bev=.015)
    for k in(-1,1):
        p.rod(NT+Y*k*.115+X*.0,s(1.13)+Y*k*.05,.022); p.box(s(1.13)+Y*k*.055,u,X,(.09,.06,.05),bev=.01)
        p.link(s(.82)-X*.03+Y*k*.040,DL+Y*k*.040,Y,.075,.040,.022,hb=.016,waist=1.); p.link(s(1.00)-X*.03+Y*k*.036,DL+Y*k*.036,Y,.03,.03,.018,waist=.8)
    p.pin(DL,Y,.016,.12,'Steel')
    if G7:
        for k in(-1,1): c=s(.73)+Y*k*.095-X*.03; p.lathe(c-X*.012,c+X*.012,[(.008+.004*math.cos(q),.028+.004*math.sin(q)) for q in np.linspace(0,2*np.pi,7)[:-1]],'Steel',20,0,closed=True)      # tie-down rings
        p.box(s(1.02)-X*.085,u,Y,(.12,.07,.04),'Dark',.004); p.box(s(1.18)-X*.082,u,Y,(.08,.05,.035),'White',.004)
        for z_ in(.99,1.12,1.33): p.lathe(s(z_),s(z_+.012),[(0,.0785),(.010,.0785)],'Steel',40,0)
    c=s(1.27)+f*.13; p.lathe(c-f*.055,c+f*.06,[(0,.02),(.012,.05),(.045,.070),(.105,.076),(.115,.076),(.115,.066),(.10,.064)],'White',44); p.lathe(c+f*.02,c+f*.06,[(0,.012),(.012,.045),(.026,.064)],'Chrome',44,0); p.lathe(c+f*.045,c+f*.06,[(0,.066),(.004,.055),(.007,.03),(.008,0)],'Lens',40,0); p.link(s(1.27)+f*.05,c-f*.03,Y,.035,.03,.04)
    c=s(1.095)+f*.112+Y*.045; p.box(c,u,Y,(.155,.062,.075),bev=.008); p.box(c-f*.035-Y*.03,u,f,(.06,.04,.05),bev=.004)
    for i,m in enumerate(('Green','Amber','Red')): q=c+u*(.047-.047*i)+f*.036; p.lathe(q,q+f,[(0,.020),(.012,.020),(.014,.016)],'Dark',24,.001); p.lathe(q+f*.012,q+f*.02,[(0,.016),(.005,.010),(.007,0)],m,24,0)
    for k in(-1,1): p.lathe(s(.775)+Y*k*.10-X*.07,s(.775)+Y*k*.10+X*.10,[(0,.018),(.01,.028),(.13,.028),(.14,.02),(.17,.02)],'White',26); p.box(s(.775)+Y*k*.075,X,Z,(.05,.05,.05),bev=.006)
    for k in(-1,1):
        p.hose([NT+V(.06,.075*k,.0),s(1.42)+V(.045,.08*k,0),s(1.27)+V(.03,.085*k,0),s(1.08)+V(.02 if k>0 else .035,.10*k,0),s(.90)+V(.02,.10*k,0),s(.80)+V(.07,.105*k,.02)],.0065)
        p.hose([NT+V(.077,.04*k,-.03),s(1.42)+V(.078,.03*k,0),s(1.36)+V(.09,.035*k,0),s(1.30)+V(.09,.03*k,0)],.005)
    for q in(1.36,1.05,.90): p.band(s(.668),s(1.6),q-.668,.081,.014)
    p.box(s(.84)+f*.10-Y*.045,u,Y,(.11,.07,.06),bev=.006); p.box(s(.84)+f*.137-Y*.045,u,Y,(.05,.045,.004),'Dark',.001)
    st=fin(p,mount); drive_quat(st,root,'gear',G,Rn)
    # steering collar with launch bar horns
    CO=s(.62); TU=V(OX-.125,0,.555); LB=V(6.06,0,.53); LT=V(6.70,0,.87); p=Part(n('SteerCollar'),CO)
    p.lathe(s(.475),s(.665),[(0,.056),(0,.068),(.085,.068),(.09,.090),(.10,.098),(.125,.098),(.13,.090),(.165,.090),(.17,.1),(.187,.1),(.187,.060)],seg=52)
    for k in(-1,1): p.link(s(.59)-X*.06+Y*k*.040,TU+Y*k*.040,Y,.038,.026,.022,hb=.010); p.link(s(.605)+X*.03+Y*k*.055,LB+Y*k*.055,Y,.045,.034,.024,hb=.014)
    p.pin(TU,Y,.010,.115,'Steel'); p.pin(LB,Y,.014,.145,'Steel')
    for a in np.linspace(0,2*np.pi,10,endpoint=False): q=s(.565)+.080*(math.cos(a)*X+math.sin(a)*Y); p.rod(q,q-u*.008,.007,'Steel',6,cham=.001)
    co=fin(p,st); drive(co,'rotation_axis_angle',0,root,'steer',[-1,1],[-math.radians(75),math.radians(75)]); co.rotation_mode='AXIS_ANGLE'; co.rotation_axis_angle=(0,*u)
    trav=lambda c: np.interp(c,[0,STATIC,1],[-.277,0,.05]); TL=V(OX-.112,0,.325); PO=V(OX,0,.252)
    p=Part(n('Piston'),PO)
    p.lathe(s(.34),s(1.10),[(0,.050),(.76,.050)],'Chrome',48)
    p.lathe(s(.200),s(.40),[(0,.035),(.012,.052),(.04,.060),(.13,.064),(.17,.062),(.185,.056)],seg=48)
    p.link(PO+V(-.005,0,.03),AX,Y,.062,.058,.12); p.lathe(AX-Y*.305,AX+Y*.305,[(0,.018),(.02,.028),(.17,.028),(.18,.044),(.43,.044),(.44,.028),(.59,.028),(.61,.018)],'Steel',36); p.pin(AX,Y,.058,.18,bolt=False)
    for k in(-1,1): p.link(s(.325)-X*.045+Y*k*.036,TL+Y*k*.036,Y,.036,.026,.020,hb=.010)
    p.pin(TL,Y,.010,.105,'Steel'); h=V(OX-.155,0,.262); p.link(AX+V(-.02,0,.01),h,Y,.036,.026,.045,hb=.012)
    pi=fin(p,co); o=np.array(pi['ref'])-np.array(co['ref']); drive_loc(pi,root,'nose_compress',C,[o+u*trav(c) for c in C])
    La=.275; Es=[]
    def elbow(tl):
        v=tl-TU; D=norm(v); e=v/D; return TU+e*D/2+unit(-X-e*(e@-X))*math.sqrt(La*La-D*D/4)
    for c in C: tl=TL+u*trav(c); Es.append((elbow(tl),tl))
    E0=elbow(TL)
    for nm,o0,par,sg in(('TorqueUpper',TU,co,1),('TorqueLower',TL,pi,-1)):
        p=Part(n(nm),o0); d=unit(E0-o0)
        out=[(-.024,-.027),(-.024,.027),(.05,.027),(La-.06,.021),(La-.03,.02),(La+.018,.018),(La+.018,-.018),(La-.03,-.02),(La-.06,-.021),(.05,-.027)]
        p.plate([out,[(.07,-.012),(La-.09,-.009),(La-.09,.009),(.07,.012)]],o0,d,Y,.030,'White',.004); p.pin(o0,Y,.022,.054,bolt=False); p.pin(E0,Y,.017,.04 if sg>0 else .02,bolt=sg>0); ob=fin(p,par)
        drive_quat(ob,root,'nose_compress',C,[aim(E0-o0,Y,(x-TU) if sg>0 else (x-t),Y) for x,t in Es])
    for k in(1,-1): whl(n('Wheel_'+('L' if k>0 else 'R')),AX+Y*k*(.214 if G7 else .210),.28,.087 if G7 else .084,.127,6,False,pi,k)
    DLt=[NT+R@(DL-NT) for R in Rn]; dist=[norm(q-DU) for q in DLt]; D0n=norm(DL-DU); print('drag brace',min(dist),max(dist)); Lc=1.10; Lr=1.12; global DRAGQ; an_=[math.atan2(x[2]-DU[2],x[0]-DU[0]) for x in DLt]; DRAGQ=[(a-an_[0])/(an_[-1]-an_[0]) for a in an_]
    p=Part(n('DragCylinder'),DU); p.pin(DU,Y,.045,.10); p.rod(DU-Y*.13,DU+Y*.13,.024)
    p.lathe(DU,DL,[(.03,.036),(.06,.046),(.10,.049),(.13,.049),(.135,.043),(.60,.043),(.605,.047),(.63,.047),(.635,.043),(1.04,.043),(1.045,.050),(1.085,.050),(Lc,.042)],seg=44)
    q=unit(DL-DU); up=np.cross(Y,q); up=up if up[2]>0 else -up; p.hose([DU+q*.10+up*.062,DU+q*.35+up*.066,DU+q*.7+up*.070,DU+q*1.03+up*.064],.0055); p.box(DU+q*.12+up*.056,q,Y,(.05,.05,.03))
    dc=fin(p,mount); drive_quat(dc,root,'gear',G,[aim(DL-DU,Y,x-DU,Y) for x in DLt])
    p=Part(n('DragRod'),DL); p.pin(DL,Y,.034,.056); p.lathe(DL,DU,[(.0,.026),(.045,.034),(.07,.040),(.085,.040),(.09,.036),(Lr,.036)],'Chrome',40)
    dr=fin(p,st); drive_quat(dr,root,'gear',G,[aim(DU-DL,Y,R.T@(DU-x),Y) for R,x in zip(Rn,DLt)])
    b=empty(n('LaunchBarFold'),LB-CO,co,.08); b['ref']=[float(x) for x in LB]
    fold=np.radians(51); drive_quat(b,root,'gear',G,[rot(Y,-fold*min(1,g*2.2)) for g in G])
    p=Part(n('LaunchBar'),LB); d=unit(LT-LB); LL=norm(LT-LB); up=np.cross(d,Y)
    p.pin(LB,Y,.032,.082); p.plate([[(-.02,-.034),(.06,-.030),(LL-.10,-.024),(LL-.03,-.030),(LL,-.030),(LL,.030),(LL-.03,.030),(LL-.10,.024),(.06,.030),(-.02,.034)]],LB,d,Y,.040,'White',.007)
    p.plate([[(-.030,-.062),(.022,-.062),(.032,-.045),(.032,.045),(.022,.062),(-.030,.062),(-.036,.04),(-.036,-.04)]],LT,d,Y,.050,'Steel',.008); p.box(LB+d*.30+up*.022,d,Y,(.16,.018,.012),'Red',.002)
    lb=fin(p,b); ang=math.asin((LB[2]-.055)/LL)+math.asin(d[2]); drive_quat(lb,root,'launch_bar',[i/12 for i in range(13)],[rot(Y,ang*i/12) for i in range(13)])
DRAG_PT=(4.502,0,1.354); DRAG_ANG=-29.96; MAIN_ROOF=1.985; NOSE_ROOF=1.985
leg('L'); leg('R'); nose()
# ================= doors, cut from the original model and hinged where its open and closed poses meet
def comps(o):
    bm=bmesh.new(); bm.from_mesh(o.data); seen=set(); L=[]
    for v in bm.verts:
        if v.index in seen: continue
        st=[v]; seen.add(v.index); c=[]
        while st:
            a=st.pop(); c.append(a.index)
            for e in a.link_edges:
                w=e.other_vert(a)
                if w.index not in seen: seen.add(w.index); st.append(w)
        L.append(set(c))
    bm.free(); return L
REF=bpy.data.objects['F18F_GearExtended_Ref']; CL=comps(REF)
DOORS=dict(MainFwd=([198,199],(.987,.148,-.059),(.023,.293,1.119),89.9),MainAftOut=([126,127],(.999,.008,-.046),(.04,1.059,1.071),-95.0),MainAftIn=([162,163],(.999,.002,-.043),(.05,.161,1.191),70.0),
  NoseFwd_L=([13],(1,-.012,-.024),(.045,.442,1.627),-60.0),NoseFwd_R=([30],(1,.011,-.023),(.042,-.434,1.615),75.2),NoseAft_R=([27],(1,.004,-.013),(.02,-.183,1.415),80.2),NoseDrag=([22],None,None,None))
MIR={198:216,199:217,126:144,127:145,162:180,163:181}
dcoll=bpy.data.collections.new('F18F gear doors'); sc.collection.children.link(dcoll)
EXTRA=dict(MainFwd=(20,0),MainAftOut=(24,0),MainAftIn=(26,0),NoseAft_R=(25,1))
def door(name,ids,ax,pt,ang,ex=(0,0)):
    keep=set().union(*[CL[i] for i in ids]); bm=bmesh.new(); bm.from_mesh(REF.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.index not in keep],context='VERTS')
    co=np.array([v.co for v in bm.verts]); ax=unit(np.array(ax,float)); pt=np.array(pt,float); piv=pt+ax*((co.mean(0)-pt)@ax)
    bmesh.ops.translate(bm,verts=bm.verts,vec=Vector(-piv)); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in REF.data.materials: me.materials.append(m)
    o=bpy.data.objects.new(name,me); dcoll.objects.link(o); o.parent=root; o.location=piv; o['tl_id']=name
    swing(o,ax,ang,ex); return o
def ss(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def swing(o,ax,ang,ex):
    g=np.linspace(0,1,101); q=ss((g-SH[0])/(SH[1]-SH[0])); e=np.ones_like(g) if ex[1] else ss(g/.13)
    drive_quat(o,root,'gear',g,[rot(ax,np.radians(ang*a-np.sign(ang)*ex[0]*b*(1-a))) for a,b in zip(q,e)])
SH=(.78,1.)
for k,(ids,ax,pt,ang) in DOORS.items():
    if k.startswith('Main'):
        ex=EXTRA.get(k,(0,0)); door(f'F18F_Door_{k}_L',ids,ax,pt,ang,ex); door(f'F18F_Door_{k}_R',[MIR[i] for i in ids],(ax[0],-ax[1],ax[2]),(pt[0],-pt[1],pt[2]),-ang,ex)
    elif ax: door(f'F18F_Door_{k}',ids,ax,pt,ang,EXTRA.get(k,(0,0)))
# fairing under the nose drag brace: follows the brace
SH=(9,10); o=door('F18F_Door_NoseDrag',[22],(0,1,0),DRAG_PT,DRAG_ANG); [o.driver_remove('rotation_quaternion',i) for i in range(4)]
drive_quat(o,root,'gear',G,[rot(Y,np.radians(DRAG_ANG)*a) for a in DRAGQ])
# ================= wheel bays
AF=bpy.data.objects['F18F_Airframe']; bm=bmesh.new(); bm.from_mesh(AF.data); kill=[]; mid={1:[],-1:[]}
for f in bm.faces:
    c=f.calc_center_median(); vs=[v.co for v in f.verts]; f.normal_update()
    if -1.35<c.x<1.05 and .1<abs(c.y)<1.15 and all(abs(v.z-(1.595-.24*(v.x+.053)))<.03 for v in vs) and abs(f.normal.z)>.9: kill.append(f)
    elif 4.4<c.x<7.8 and abs(c.y)<.4 and all(abs(v.z-1.585)<.012 for v in vs): kill.append(f)
    elif all(-1.23<v.x<-1.19 and .1<abs(v.y)<1.1 and v.z<1.95 for v in vs) and abs(f.normal.x)>.9: kill.append(f)      # old aft bulkhead
    elif all(-1.23<v.x<.90 and .13<abs(v.y)<.44 for v in vs) and max(v.z for v in vs)>1.38 and min(v.z for v in vs)>1.05 and abs(f.normal.y)>.9: kill.append(f)      # old inner wall
    elif all(-.355<v.x<.34 and .72<abs(v.y)<1.069 and v.z<1.12 for v in vs) and min(abs(v.y) for v in vs)<1.04: mid[1 if c.y>0 else -1].append(f)
print('old bay faces removed',len(kill),'mid door faces',len(mid[1]),len(mid[-1]))
# the inlet duct ran through the wheel space: end it earlier, 2.6 m behind the lip
for sg in(1,-1):
    aft=[v for v in bm.verts if -1.16<v.co.x<-1.12 and .27<v.co.y*sg<1.03 and 1.60<v.co.z<2.36]; ring=[v for v in bm.verts if .24<v.co.x<.30 and .27<v.co.y*sg<1.03 and 1.60<v.co.z<2.36]
    dz=np.mean([v.co.z for v in aft])-np.mean([v.co.z for v in ring]); print('duct verts',len(aft),len(ring),'dz',round(dz,3))
    for v in aft: v.co.x=.17; v.co.z-=dz*.93
MIDF={}
for sg in(1,-1):                                          # belly panel the knee passes through becomes its own door
    cp=bmesh.new(); uv0=bm.loops.layers.uv.active; uv1=cp.loops.layers.uv.new(uv0.name); mp={}
    for f in mid[sg]:
        for v in f.verts:
            if v not in mp: mp[v]=cp.verts.new(v.co)
        nf=cp.faces.new([mp[v] for v in f.verts]); nf.smooth=True
        for l0,l1 in zip(f.loops,nf.loops): l1[uv1].uv=l0[uv0].uv
    MIDF[sg]=cp
bmesh.ops.delete(bm,geom=kill+mid[1]+mid[-1],context='FACES_ONLY'); bm.to_mesh(AF.data); bm.free()
SH=(9,10)
for sg in(1,-1):
    n_='F18F_Door_MainMid_'+('L' if sg>0 else 'R'); piv=np.array([0.,1.062*sg,1.074]); cp=MIDF[sg]
    bmesh.ops.translate(cp,verts=cp.verts,vec=Vector(-piv)); me=bpy.data.meshes.new(n_); cp.to_mesh(me); cp.free(); me.materials.append(AF.data.materials[0]); o=bpy.data.objects.new(n_,me); dcoll.objects.link(o); o.parent=root; o.location=piv; o['tl_id']=n_
    g=np.linspace(0,1,101); q=ss(g/.14)*(1-ss((g-.78)/.2)); drive_quat(o,root,'gear',g,[rot((.999,.008*sg,-.046),np.radians(119*sg)*a) for a in q])
from mathutils.bvhtree import BVHTree
def tree(*obs):
    V_,F_=[],[]
    for o in obs:
        k=len(V_); V_+= [v.co.copy() for v in o.data.vertices]; F_+=[[i+k for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(V_,F_)
TR=tree(AF,bpy.data.objects['F18F_DoorsClosed_Ref'])
def floor_z(x,y,z0,dflt):
    best=-9
    for dx in(-.012,0,.012):
        for dy in(-.012,0,.012):
            h=TR.ray_cast(Vector((x+dx,y+dy,z0)),Vector((0,0,-1)))
            if h[0] and h[0].z>best: best=h[0].z
    return best if best>0 else dflt
mat('Bay',(.60,.61,.59),.5); mat('BayDark',(.10,.10,.10),.6)
def bay(name,poly,roof,z0,dflt,mir=False,ribs=.26):
    P_=[]; n=len(poly)
    p=Part(name,(sum(q[0] for q in poly)/n,sum(q[1] for q in poly)/n,roof)); t=bmesh.new(); ring=[]
    for i in range(n):
        a,b=np.array(poly[i],float),np.array(poly[(i+1)%n],float); m=max(1,int(norm(b-a)/.05))
        for k in range(m): q=a+(b-a)*k/m; ring.append((q[0],q[1]))
    lo=[t.verts.new((x,y,floor_z(x,y,z0,dflt)+.004)) for x,y in ring]; hi=[t.verts.new((x,y,roof)) for x,y in ring]
    for i in range(len(ring)): j=(i+1)%len(ring); t.faces.new([lo[i],lo[j],hi[j],hi[i]])
    t.faces.new(hi); c=Vector(p.o)-Vector((0,0,.2)); bmesh.ops.recalc_face_normals(t,faces=t.faces)
    bmesh.ops.reverse_faces(t,faces=t.faces); p._merge(t,'Bay')
    for i in range(n):                                     # frames on the walls
        a,b=np.array(poly[i],float),np.array(poly[(i+1)%n],float); L=norm(b-a); d=(b-a)/L; nrm=np.array([-d[1],d[0]]); m=int(L/ribs)
        for k in range(1,m+1):
            q=a+d*L*k/(m+1); zb=floor_z(q[0],q[1],z0,dflt)+.03
            if roof-zb>.1: p.box((q[0]+nrm[0]*.008,q[1]+nrm[1]*.008,(roof+zb)/2),(0,0,1),(d[0],d[1],0),(roof-zb,.022,.016),'Bay',.002)
    xs=[q[0] for q in poly]; ys=[q[1] for q in poly]; return p,min(xs),max(xs),min(ys),max(ys)
bcoll=bpy.data.collections.new('F18F wheel bays'); sc.collection.children.link(bcoll)
def shell(name,xs,ylo,yhi,zr,z0,dflt,o):
    p=Part(name,o); t=bmesh.new(); xs=np.array(xs)
    L=[]
    for yf in(ylo,yhi): L.append([(t.verts.new((x,yf(x),floor_z(x,yf(x),z0,dflt)+.004)),t.verts.new((x,yf(x),zr(x)))) for x in xs])
    F=[]
    for i in range(len(xs)-1):
        for R in L: F.append(t.faces.new([R[i][0],R[i+1][0],R[i+1][1],R[i][1]]))
        F.append(t.faces.new([L[0][i][1],L[0][i+1][1],L[1][i+1][1],L[1][i][1]]))
    for i in(0,-1):
        x=xs[i]; ys=np.unique(np.round(np.concatenate([np.linspace(ylo(x),yhi(x),16)]+([[-.15,.15]] if yhi(x)-ylo(x)<.8 and ylo(x)<-.2 else [])),4)); row=[(L[0][i][0],L[0][i][1])]+[(t.verts.new((x,y,floor_z(x,y,z0,dflt)+.004)),t.verts.new((x,y,zr(x)))) for y in ys[1:-1]]+[(L[1][i][0],L[1][i][1])]
        for a,b in zip(row,row[1:]): F.append(t.faces.new([a[0],b[0],b[1],a[1]]))
    bmesh.ops.remove_doubles(t,verts=t.verts,dist=1e-5); bmesh.ops.recalc_face_normals(t,faces=t.faces)
    if sum(1 for f in t.faces if f.calc_center_median().z>max(zr(x) for x in xs)-.01 and f.normal.z>0): bmesh.ops.reverse_faces(t,faces=t.faces)
    p._merge(t,'Bay'); return p
ZR=lambda x: np.interp(x,[-1.275,.10,.16,.842],[MAIN_ROOF,MAIN_ROOF,1.62,1.475]); YO=lambda x: np.interp(x,[-1.275,.842],[1.040,1.076]); _yi=lambda x: max([.165]+[h[0].y+.012 for z_ in(1.27,1.30,1.33,1.36,1.39) if (h:=TR.ray_cast(Vector((x,.60,z_)),Vector((0,-1,0)),.55))[0] and h[0].y>.05]); YI=lambda x: float(np.interp(x,_YX,_YV)); _YX=np.linspace(-1.275,.842,44); _YV=[_yi(min(max(x,-1.2),.80)) for x in _YX]
XS=sorted(set(list(np.round(np.arange(-1.275,.842,.05),3))+[.10,.16,.842]))
for side in 'LR':
    p=shell(f'F18F_Bay_Main_{side}',XS,YI,YO,ZR,1.36,1.14,(-.2,.6,1.6))
    for x in(-1.12,-.88,-.64,-.40,-.16,.04,.30,.56): p.box((x,(YI(x)+YO(x))/2,ZR(x)-.010),(0,1,0),(1,0,0),(YO(x)-YI(x),.03,.018),'Bay',.003)
    for x in np.arange(-1.12,.8,.24):
        for yf,s_ in(((YI,1),(YO,-1)) if x>-.3 else ((YO,-1),)): zb=floor_z(x,yf(x),1.36,1.14)+.05; p.box((x,yf(x)+s_*.006,(ZR(x)+zb)/2),Z,X,(ZR(x)-zb,.024,.012),'Bay',.002)
    for k,y in enumerate((.20,.225,.25,1.0)): p.hose([(-1.26,y,MAIN_ROOF-.028),(-.6,y+.008,MAIN_ROOF-.03),(0,y,MAIN_ROOF-.03),(.09,y,MAIN_ROOF-.03)],.007 if k%2 else .010,'Steel' if k%2 else 'Hose')
    q=P; zt=ZR(q[0]); p.box((q[0],q[1],(zt+q[2]+.045)/2),Z,Y,(zt-q[2]-.045,.05,.05),'Bay',.006)
    for k in(-1,1): p.link((q[0],q[1]+k*.034,q[2]+.05),(q[0],q[1]+k*.034,q[2]),Y,.026,.026,.012,'Bay')
    p.box((B[0]-.02,B[1]-.052,(ZR(B[0])+B[2]-.03)/2),Z,X,(ZR(B[0])-B[2]+.03,.10,.022),'Bay',.004)
    p.box((.36,.50,ZR(.36)-.035),X,Y,(.16,.16,.05),'BayDark',.01)
    o=p.finish(bcoll,side=='R'); o.parent=root; o.location=o['ref']
p=shell('F18F_Bay_Nose',sorted(set(list(np.round(np.arange(4.455,7.0,.1),3))+[7.012])),lambda x:-.150,lambda x:.150,lambda x:1.985,1.56,1.36,(6,0,1.7))
q=shell('F18F_Bay_NoseFwd',sorted(set(list(np.round(np.arange(7.012,7.73,.05),3))+[7.735])),lambda x:-.352,lambda x:.352,lambda x:NOSE_ROOF,1.56,1.36,(7.4,0,1.7))
# open the partition between the two halves
for r_,xx in((p,7.012),(q,7.012)):
    bmesh.ops.delete(r_.bm,geom=[f for f in r_.bm.faces if all(abs(v.co.x-xx)<1e-3 for v in f.verts) and abs(f.calc_center_median().y)<.152],context='FACES_ONLY')
for x in np.arange(4.65,7.0,.3): p.box((x,0,1.979),(0,1,0),(1,0,0),(.29,.025,.012),'Bay',.002)
for y in(-.13,.125): p.hose([(4.47,y,1.62),(5.0,y,1.63),(5.45,y,1.62)],.007,'Steel')
for r_ in(p,q): o=r_.finish(bcoll); o.parent=root; o.location=o['ref']
bpy.data.objects.remove(bpy.data.objects['F18F_DoorsClosed_Ref'])
for c in (coll,bcoll):
  for o in list(c.objects):
    if 'ref' in o: del o['ref']
bpy.context.view_layer.update()
keys=dict(launch_bar=[(1,0),(12,0),(28,1),(44,1),(60,0)],steer=[(1,0),(14,0),(26,.4),(40,-.4),(52,0)],main_compress=[(1,STATIC),(66,STATIC),(84,0),(300,0),(309,.97),(320,.70),(332,STATIC)],
  nose_compress=[(1,STATIC),(66,STATIC),(80,0),(306,0),(315,.95),(326,.70),(337,STATIC)],gear=[(1,0),(90,0),(180,1),(204,1),(294,0)])
for k,L in keys.items():
    for f_,v in L: root[k]=float(v); root.keyframe_insert(f'["{k}"]',frame=f_)
root.animation_data.action.name='F18F_Gear_Demo'
for k,v in dict(gear=0.,launch_bar=0.,steer=0.,main_compress=STATIC,nose_compress=STATIC).items(): root[k]=v
sc.frame_start=1; sc.frame_end=345; sc.frame_set(1); root.parent=bpy.data.objects['F18F']
import json
for f_ in('kin.py','lib.py','solve.py','plan2.py','brace2.py','build.py','check.py','clash.py'):
    t=bpy.data.texts.new(f_); t.write(open(f_).read())
t=bpy.data.texts.new('README'); t.write("""F/A-18F Super Hornet, round G03: fitted landing gear, doors and wheel bays.
Metres, +X forward, +Y port, +Z up. Origin: parked ground, midway between the parked main axles.

Select F18_Gear and use its custom properties: gear, main_compress, nose_compress, launch_bar, steer, wheel_roll.
gear: 0 down, 0.78 legs stowed, 1 doors closed. Extend both struts (compress 0) before retracting.
The demo action F18F_Gear_Demo drives them. Unlink it to pose by hand.

Variant: F/A-18F. Gear layout follows the base model and U.S. Navy photos of two-seat aircraft. Leg shapes follow a 1/48 scale printed gear set shared by the E, F and EA-18G.
Estimates: door timing, the extra door swing while the wheels pass, the belly panel beside each main leg, planing link position and bay interiors.

Airframe and doors: "Boeing F/A-18F Super Hornet - Free" by bohmerang, CC BY-NC-SA 4.0, non-commercial use only.
https://sketchfab.com/3d-models/boeing-fa-18f-super-hornet-free-447caa975f534554a83f70f0877b73fb
Changes: scaled, re-origined, bay roofs and inlet duct ends replaced, doors separated and hinged. Landing gear and bay liners are original work.
Any version that contains the airframe must keep this credit and licence.

Solver results: """+json.dumps(dict(stow=CFG,planing_airframe=P.tolist(),planing_barrel=Q.tolist(),twist_rad=PHIS.tolist(),brace_airframe=B.tolist(),brace_leg=W.tolist(),brace_split=BF,brace_fold=BH.tolist())))
tri=sum(len(p.vertices)-2 for o in coll.objects if o.type=='MESH' for p in o.data.polygons); print('objects',len(coll.objects),'triangles',tri)
bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True)
