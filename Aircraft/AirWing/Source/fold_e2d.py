"""E-2D with a working wing fold, round W02. usage: fold_e2d.py WORK_DIR TEXTURE_DIR OUT.blend
WORK_DIR has e2spread.npz from spread_e2d.py, TEXTURE_DIR the result of paint_e2d.py. Also writes e2d_parts.npz, the parked pose for versions.py.
The outer panel turns about one fixed skewed axis at the rear spar, as the flight manual describes. The axis was fitted to three Navy photos."""
import sys,os,json,math;from pathlib import Path;H=Path(__file__).resolve().parent;sys.path[:0]=[str(H),str(H/'../../F18F/Source/gear')]
import bpy,mathutils;from wing_lib import *;from h60_geo import tube,cut as cutx;from shapely.geometry import Polygon,Point,MultiPoint;from shapely.ops import unary_union;from mathutils.bvhtree import BVHTree;from mathutils.geometry import tessellate_polygon
W,TX,OUT=[Path(p).resolve() for p in sys.argv[1:4]];z=np.load(W/'e2spread.npz');SW=json.load(open(TX/'swatches.json'));D='E2D_Dome_Tail_Gear';a=Mesh(z['v'],z['t'],z['uv'],z['m']);nb,n1=int(z['nb']),int(z['npt']);B=a.take(np.r_[0:nb]);PL=a.take(np.r_[nb:nb+n1]);PR=a.take(np.r_[nb+n1:len(a.t)]);mir=np.array([1,-1,1.])
FD=lambda x:3.74+.17*x;rib=z['rib'];SETTLE=1.6;V=lambda *p:np.array(p,float);unit=lambda v:v/np.linalg.norm(v)
# ---- fold axis: point below the rear spar and direction. Fit of fit_fold.py
HP=V(-.3596,3.8869,2.6932);AX=unit(V(-.5129,.6070,.6070));ANG=125.69
# ---- small solids with flat colours
def flat(P,T,c):return Mesh(np.asarray(P,float),np.asarray(T),np.tile(np.array(SW[c]),(len(T),3,1)),np.full(len(T),D))
def box(c,x,y,d,col):
 x=unit(np.array(x,float));y=np.array(y,float);y=unit(y-x*(x@y));w=np.cross(x,y);P=[np.array(c)+x*sx*d[0]/2+y*sy*d[1]/2+w*sz*d[2]/2 for sz in(-1,1) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))];T=[(0,2,1),(0,3,2),(4,5,6),(4,6,7)]
 for i in range(4):j=(i+1)%4;T+=[(i,j,j+4),(i,j+4,i+4)]
 return flat(P,T,col)
def rod(p,q,r,col,n=14):return tube(p,q,r,SW[col],D,n)
def plate(poly,c,x,y,th,col):
 """shapely polygon in the plane x,y about c, thickness th"""
 x=unit(np.array(x,float));y=np.array(y,float);y=unit(y-x*(x@y));w=np.cross(x,y);R=[list(r.coords)[:-1] for r in [poly.exterior,*poly.interiors]];p=[q for r in R for q in r];T=[tuple(t) for t in tessellate_polygon([[mathutils.Vector((*q,0)) for q in r] for r in R])];n=len(p);P=[np.array(c)+x*q[0]+y*q[1]+w*s*th/2 for s in(-1,1) for q in p];F=[t for t in T]+[(a_+n,c_+n,b_+n) for a_,b_,c_ in T];o=0
 for r in R:
  for i in range(len(r)):j=(i+1)%len(r);F+=[(o+i,o+j,o+j+n),(o+i,o+j+n,o+i+n)]
  o+=len(r)
 return flat(P,F,col)
def lug(h,p,w,r0,r1,hole,th,ax,col):
 """link with a round eye at h and a wide root at p, normal to ax"""
 x=np.array(p)-h;x=x-ax*(x@ax);L=np.linalg.norm(x);g=unary_union([Point(0,0).buffer(r0,8),Point(L,0).buffer(r1,4)]).convex_hull.difference(Point(0,0).buffer(hole,8));return plate(g,h,x,np.cross(ax,x),th,col)
# ---- section of the wing at the fold
xs=np.linspace(rib[:,0].min(),rib[:,0].max(),48);up=np.array([rib[abs(rib[:,0]-x)<.02][:,2].max() for x in xs]);dn=np.array([rib[abs(rib[:,0]-x)<.02][:,2].min() for x in xs]);zu=lambda x:np.interp(x,xs,up);zl=lambda x:np.interp(x,xs,dn)
Y=unit(V(-.17,1,0));Xr=unit(V(1,.17,0));Zr=V(0,0,1);onrib=lambda x,zz,o=0.:V(x,FD(x),zz)+Y*o
def rib_face(s,x0=None):
 """recessed root rib. s -1: inner wing, looking outboard. s 1: outer panel. Stiffeners, spar fittings, lock pins, pipes and cables"""
 d=.075;x0=xs[0] if x0 is None else x0;q=xs[xs>=x0-1e-6];g=.006;L=[];o=s*d
 P=[onrib(x,zu(x)-g,o) for x in q]+[onrib(x,zl(x)+g,o) for x in q];n=len(q);L.append(flat(P,[t for i in range(n-1) for t in((i,i+1,n+i+1),(i,n+i+1,n+i))],'ribwhite'))
 for f,sg in((zu,-1),(zl,1)):P=[onrib(x,f(x)+sg*g,k) for x in q for k in(s*.004,o)];L.append(flat(P,[t for i in range(n-1) for t in((2*i,2*i+2,2*i+3),(2*i,2*i+3,2*i+1))],'fred'))
 for x in np.arange(-1.32,1.4,.19):
  if x>x0+.03:h=zu(x)-zl(x)-.03;L.append(box(onrib(x,(zu(x)+zl(x))/2,o-s*.02),Zr,Xr,(h,.016,.040),'ribwhite'))
 for x in(-1.0,-.62,.27,.62):
  if x>x0+.08:r=min(.075,(zu(x)-zl(x))*.27);L.append(plate(Point(0,0).buffer(r,6),onrib(x+.095 if x>0 else x+.03,(zu(x)+zl(x))/2,o-s*.004),Xr,Zr,.004,'pit'))
 for x,w in((-.36,.075),(.93,.06)):      # rear and front spar
  L.append(box(onrib(x,(zu(x)+zl(x))/2,o-s*.022),Zr,Xr,(zu(x)-zl(x)-.02,w,.05),'steel'))
  for zz in(zu(x)-.05,zl(x)+.05):
   for k in((-1,1) if s<0 else (0,)):c=onrib(x+k*.030,zz,s*.040);L.append(plate(Point(0,0).buffer(.034,6).union(Polygon([(-.034,0),(.034,0),(.034,s*.034),(-.034,s*.034)])) if 0 else Point(0,0).buffer(.036,7).difference(Point(0,0).buffer(.013,6)),c,Y,Zr,.016,'steel'))
 for x in((.93,-.36) if s<0 else ()):L.append(rod(onrib(x-.10,zu(x)-.05,s*.04),onrib(x-.055,zu(x)-.05,s*.04),.012,'brass',10))      # lock pins, pulled back
 for i,(h,r,c) in enumerate(((.62,.011,'steel'),(.54,.008,'brass'),(.70,.014,'hose'))):      # pipes along the rib
  pts=[onrib(x,zl(x)+(zu(x)-zl(x))*h,o-s*.045) for x in np.linspace(max(x0+.05,-.25),1.2,9)]
  L+=[rod(p,q_,r,c,7) for p,q_ in zip(pts,pts[1:])]
 for x,c in((.08,'yellow'),(.45,'fred')):L.append(box(onrib(x,zl(x)+.10,o-s*.03),Xr,Zr,(.10,.05,.03),c))
 return join(L)
# ---- door behind the rear spar of the inner wing: without it the panel root would cut through the skin
def clip(m,fn):
 d=fn(m.v);E=d[m.t];out=[]
 for sg in(1,-1):
  P,U,M=[],[],[];full=(E*sg>=-1e-9).all(1);k=m.take(full);k.n=None
  for i in np.flatnonzero(~full&((E*sg)>1e-9).any(1)):
   q=[];p=m.v[m.t[i]];u=m.uv[i];e=E[i]*sg
   for j in range(3):
    n=(j+1)%3
    if e[j]>=0:q.append((p[j],u[j]))
    if e[j]*e[n]<0:w=e[j]/(e[j]-e[n]);q.append((p[j]+(p[n]-p[j])*w,u[j]+(u[n]-u[j])*w))
   for j in range(1,len(q)-1):P+=[q[0][0],q[j][0],q[j+1][0]];U.append([q[0][1],q[j][1],q[j+1][1]]);M.append(m.m[i])
  out.append(join([k,Mesh(np.array(P),np.arange(len(P)).reshape(-1,3),np.array(U),np.array(M))]) if P else k)
 return out
DX,DW,DA=-.26,.30,85.
def split_door(B,s):
 f=Mesh(B.v*[1,s,1],B.t[:,::-1] if s<0 else B.t,B.uv[:,::-1] if s<0 else B.uv,B.m);c=f.v[f.t];w=(c[:,:,2].min(1)>2.80)&(c[:,:,2].max(1)<3.35)&(c[:,:,0].min(1)>-3)&(c[:,:,0].max(1)<1.7)&(c[:,:,1].min(1)>2.2)&(c[:,:,1].max(1)<4.1);aft,fore=clip(f.take(w),lambda v:DX-v[:,0]);door,inner=clip(aft,lambda v:v[:,1]-(FD(v[:,0])-DW));rest=f.take(~w)
 def lid(y0,col):q=xs[xs<=DX+.02];P=[V(x,FD(x)-y0,f_(x)+g) for x in q for f_,g in((zu,-.004),(zl,.004))];return flat(P,[t for i in range(len(q)-1) for t in((2*i,2*i+2,2*i+3),(2*i,2*i+3,2*i+1))],col)
 ys=np.linspace(FD(DX)-DW,FD(DX),4);fr=flat([V(DX,y,h) for y in ys for h in(zu(DX)-.004,zl(DX)+.004)],[t for i in range(3) for t in((2*i,2*i+2,2*i+3),(2*i,2*i+3,2*i+1))],'ribwhite');sp=[box(V(DX-.012,ys.mean(),(zu(DX)+zl(DX))/2),Zr,Y,(zu(DX)-zl(DX)-.03,.03,.02),'steel')]
 back=lambda m:Mesh(m.v*[1,s,1],m.t[:,::-1] if s<0 else m.t,m.uv[:,::-1] if s<0 else m.uv,m.m);d2=join([door,lid(DW-.006,'fred'),lid(.006,'ribwhite')]);return back(join([rest,fore,inner,lid(DW+.004,'ribwhite'),fr]+sp)),d2
flip=lambda m,s:m if s>0 else Mesh(m.v*mir,m.t[:,::-1],m.uv[:,::-1],m.m)
body,doorL=split_door(B,1);body,doorR=split_door(body,-1)
p0=V(DX,FD(DX)-DW,zl(DX));p1=V(xs[0],FD(xs[0])-DW,zl(xs[0]));DAX=unit(p0-p1)      # the free edge goes down
assert ((doorL.v-p0)@rot(tuple(DAX),-DA).T)[:,2].min()<-.2;DSG=-1
# ---- hinge, fold cylinder
e1=unit(V(0,1,-1)) ;s_in=V(-.36,3.56,2.93);s_out=V(.10,4.10,2.93)
def hinge_in():return join([lug(HP+AX*k*.062,s_in+AX*k*.062,0,.062,.085,.02,.030,AX,'steel') for k in(-1,1)]+[rod(HP-AX*.095,HP+AX*.095,.024,'brass',16),rod(HP-AX*.115,HP-AX*.09,.036,'steel',12),rod(HP+AX*.09,HP+AX*.115,.036,'steel',12)])
def hinge_out():return join([lug(HP,s_out,0,.060,.095,.026,.070,AX,'steel')])
R_=lambda f:rot(tuple(AX),ANG*f);at=lambda p,f:(p-HP)@R_(f).T+HP
CA=V(.42,3.30,3.06);best=None
for x in np.arange(-.30,1.0,.05):
 for y in np.arange(.10,.55,.05):
  for zz in(.12,.18,.24):
   b=V(x,FD(x)+y,zl(x)+zz);L=np.array([np.linalg.norm(at(b,f)-CA) for f in np.linspace(0,1,30)])
   if zz>zu(x)-zl(x)-.05 or L.min()<.42 or L.max()/L.min()>1.80:continue
   q=np.diff(L);lever=min(np.linalg.norm(np.cross(at(b,f)-CA,CA-HP)@AX)/np.linalg.norm(at(b,f)-CA) if 0 else abs(np.cross(at(b,f)-HP,unit(at(b,f)-CA))@AX) for f in(0,.15,.4,.7,1.))
   if (q>0).all() or (q<0).all():
    if best is None or lever>best[0]:best=(lever,b,L)
lever,CB,CL=best;print('fold cylinder from',CA.round(2),'to',CB.round(2),'length',CL[0].round(2),'to',CL[-1].round(2),'smallest lever arm',round(lever,3));L0,L1=min(CL),max(CL);d0=unit(CB-CA)
cyl=join([rod(CA,CA+d0*(L0-.07),.042,'ribwhite',16),rod(CA+d0*(L0-.10),CA+d0*(L0-.05),.050,'steel',16),rod(CA-V(.05,0,0),CA+V(.05,0,0),.030,'steel',10)]);prod=join([rod(CB,CB-d0*(L1-L0+.12 if L1-L0+.12<L0-.02 else L0-.02),.024,'steel',14),rod(CB-V(.045,0,0),CB+V(.045,0,0),.030,'steel',10)])
# ---- jury strut: from the lower skin of the folded panel to the latch bar on the outer fin
fold=lambda m:Mesh((m.v-HP)@R_(1).T+HP,m.t,m.uv,m.m);bt=lambda m:BVHTree.FromPolygons(m.v.tolist(),m.t.tolist());tb,tp=bt(body),bt(fold(PL));JX,JZ=-7.80,3.62;ray=lambda t,p,d:np.array(t.ray_cast(mathutils.Vector(p),mathutils.Vector(d),6)[0]);FN=ray(tb,(JX,6,JZ),(0,-1,0));WN=ray(tp,(JX,FN[1]+.002,JZ),(0,1,0));GAP=WN[1]-FN[1];print('latch on the fin',FN.round(3),'strut length',GAP.round(3))
un=lambda p:(p-HP)@R_(1)+HP;S0=un(WN+V(0,.05,0));e_y=unit(R_(1).T@V(0,-1,0));e_s=unit(R_(1).T@V(-1,0,0));e_n=np.cross(e_s,e_y);J1=GAP+.05-.02      # in spread axes: down out of the wing, along the span, across
S0b=S0;strut=join([rod(S0+e_n*k*.035,S0+e_n*k*.035+e_s*(J1-.06),.014,'ribwhite',8) for k in(-1,1)]+[rod(S0-e_n*.06,S0+e_n*.06,.022,'steel',10),rod(S0+e_s*(J1-.05)-e_n*.05,S0+e_s*(J1-.05)+e_n*.05,.016,'steel',8),box(S0+e_s*(J1-.03),e_s,e_n,(.07,.11,.035),'yellow'),rod(S0+e_n*.035+e_s*.15,S0-e_n*.035+e_s*.33,.008,'ribwhite',6)])
skin=S0+e_y*.05;well=join([box(skin+e_s*(J1/2-.03)-e_y*.001,e_s,e_n,(J1+.12,.17,.004),'pit'),*[box(skin+e_s*(J1/2-.03)+e_n*k*.088+e_y*.001,e_s,e_n,(J1+.14,.010,.006),'fred') for k in(-1,1)]]);dc=skin+e_s*(J1/2-.03)+e_n*.088;jdoor=box(dc-e_n*.088+e_y*.006,e_s,e_n,(J1+.12,.17,.008),'ribwhite')
bar=join([rod(FN+V(-.10,.035,0),FN+V(.10,.035,0),.013,'steel',8)]+[box(FN+V(k*.085,.018,0),(0,1,0),(1,0,0),(.05,.02,.05),'steel') for k in(-1,1)]+[box(FN+V(0,.004,0),(1,0,0),(0,0,1),(.26,.12,.008),'fred')])
# ---- parts per side
parts={};piv={}
inner=join([rib_face(-1,DX),hinge_in()]);outer=join([rib_face(1),hinge_out(),well])
body=join([body]+[flip(join([inner,bar]),s) for s in(1,-1)])
for n,s,P,dr in(('L',1,PL,doorL),('R',-1,PR,doorR)):
 parts['FoldDoor_'+n]=flip(dr,s);piv['FoldDoor_'+n]=(p0,None);parts['WingOuter_'+n]=join([P,flip(outer,s)]);piv['WingOuter_'+n]=(HP,None);parts['FoldCylinder_'+n]=flip(cyl,s);piv['FoldCylinder_'+n]=(CA,None);parts['FoldRod_'+n]=flip(prod,s);piv['FoldRod_'+n]=(CB,None);parts['JuryStrut_'+n]=flip(strut,s);piv['JuryStrut_'+n]=(S0,'WingOuter_'+n);parts['JuryDoor_'+n]=flip(jdoor,s);piv['JuryDoor_'+n]=(dc,'WingOuter_'+n)
# ---- motion: door, wing, jury strut, one after the other
ss=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1));K=np.linspace(0,1,81);wing=ss((K-.10)/.76);dq=ss(K/.12);jq=ss((K-.88)/.12);jd=ss((K-.84)/.06)
def pose(k):
 """rotation about the pivot, new pivot place, in the axes of the parent, port side"""
 f=wing[k];o={'WingOuter':(R_(f),HP),'FoldDoor':(rot(tuple(DAX),DSG*DA*dq[k]),p0)};b=at(CB,f);d=unit(b-CA);ax=np.cross(d0,d);sn=np.linalg.norm(ax);Rc=rot(tuple(ax/sn),np.degrees(math.atan2(sn,d0@d))) if sn>1e-9 else np.eye(3);o['FoldCylinder']=(Rc,CA);o['FoldRod']=(Rc,b)
 o['JuryStrut']=(rot(tuple(e_n),90*jq[k]*JS),S0);o['JuryDoor']=(rot(tuple(e_s),100*jd[k]*JD),dc);return o
JS=1 if (rot(tuple(e_n),90)@e_s)@e_y>0 else -1;JD=1 if (rot(tuple(e_s),90)@(-e_n))@e_y>0 else -1
def posed(k):
 o=pose(k);L=[body];S=rot((0,1,0),-SETTLE)
 for n,s in(('L',1),('R',-1)):
  for b in('WingOuter','FoldDoor','FoldCylinder','FoldRod','JuryStrut','JuryDoor'):
   m=flip(parts[f'{b}_{n}'],s);Rm,q=o[b];v=(m.v-piv[f'{b}_{n}'][0])@Rm.T+q
   if b.startswith('Jury'):Rw,h=o['WingOuter'];v=(v-h)@Rw.T+h
   L.append(flip(Mesh(v,m.t,m.uv,m.m),s))
 return L,S
if __name__=='__main__':
 # clearance through the whole travel, port side. Hinge fittings, cylinder and strut are left out: they pass through cutouts in the skin
 fb=join([split_door(split_door(B,1)[0],-1)[0]]+[flip(rib_face(-1,DX),s) for s in(1,-1)]);fixed=bt(fb);skinp=PL;doorm=flip(parts['FoldDoor_L'],1);rep=[]
 for k in range(0,81,2):
  o=pose(k);v=(skinp.v-HP)@o['WingOuter'][0].T+HP;t=BVHTree.FromPolygons(v.tolist(),skinp.t.tolist());d=BVHTree.FromPolygons(((doorm.v-p0)@o['FoldDoor'][0].T+p0).tolist(),doorm.t.tolist());h1=t.overlap(fixed);h2=t.overlap(d)
  if h1 or h2:rep.append((round(K[k],3),len(h1),len(h2)))
  if len(h1)>5:c=fb.v[fb.t[[j for _,j in h1]]].mean(1);print('  at',K[k],c.min(0).round(2),c.max(0).round(2))
 print('panel contact (travel, fixed parts, door):',rep)
 L,S=posed(80);full=join(L);full.v=full.v@S.T;num={}
 for k in('600','601','602'):
  b,w=[Mesh(*[z[f'{p}{k}_{f}'] for f in 'v t uv m'.split()]) for p in 'bw'];num[k]=(b,w);wv=((w.v*mir-HP)@R_(1).T+HP)*mir;num[k+'f']=Mesh(np.vstack([b.v,wv])@S.T,np.vstack([b.t,w.t+len(b.v)]),np.vstack([b.uv,w.uv]),np.concatenate([b.m,w.m]))
 fv=full.v;pn=np.concatenate([q.v for q in L[1:] if len(q.v)>1500])@S.T;print('folded width over the wings',np.ptp(pn[:,1]).round(3),'height',fv[:,2].max().round(3),'triangles',len(full.t))
 back={'E2D_Airframe':'01___Default','E2D_Dome_Tail_Gear':'02___Default','E2D_Cockpit':'03___Default','E2D_Glass':'04___Default'};np.save(W/'e2d_dark.npy',np.array(SW['hose']))
 np.savez(W/'e2d_parts.npz',v=full.v,t=full.t,uv=full.uv,m=np.array([back[x] for x in full.m]),**{f'n{k}_{f}':(np.array([back[x] for x in num[k+'f'].m]) if f=='m' else getattr(num[k+'f'],f)) for k in('600','601','602') for f in 'v t uv m'.split()})
 # ---- Blender file
 bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.unit_settings.system='METRIC';s.render.fps=30;mats={}
 for nme in back:
  w=bpy.data.materials.new(nme);w.use_nodes=True;t=w.node_tree;p=t.nodes['Principled BSDF'];mats[nme]=w
  def img(f,d):
   i=bpy.data.images.load(str(TX/f));i.pack()
   if d:i.colorspace_settings.name='Non-Color'
   x=t.nodes.new('ShaderNodeTexImage');x.image=i;return x.outputs[0]
  if 'Glass' in nme:p.inputs['Base Color'].default_value=(.03,.04,.045,1);p.inputs['Roughness'].default_value=.06;p.inputs['Alpha'].default_value=.55;w.surface_render_method='BLENDED';continue
  t.links.new(img(nme+'_BaseColor.jpg',0),p.inputs['Base Color']);sp=t.nodes.new('ShaderNodeSeparateColor');t.links.new(img(nme+'_ORM.jpg',1),sp.inputs[0]);t.links.new(sp.outputs[1],p.inputs['Roughness']);t.links.new(sp.outputs[2],p.inputs['Metallic']);nm=t.nodes.new('ShaderNodeNormalMap');t.links.new(img(nme+'_Normal.jpg',1),nm.inputs['Color']);t.links.new(nm.outputs[0],p.inputs['Normal'])
 col=bpy.data.collections.new('E-2D');s.collection.children.link(col)
 def empty(n,par=None,size=.5):o=bpy.data.objects.new(n,None);o.empty_display_size=size;col.objects.link(o);o.parent=par;return o
 root=empty('E2D',size=1.);root['wing_fold']=1.;root.id_properties_ui('wing_fold').update(min=0,max=1,soft_min=0,soft_max=1,description='0 spread and locked, 1 folded with the jury struts on the fins');frame=empty('E2D_Frame',root);frame.rotation_euler=(0,-np.radians(SETTLE),0);frame['about']='Nose up attitude on the deck'
 def add(n,m,par,pv=(0,0,0),pp=(0,0,0)):m=Mesh(m.v-np.array(pv),m.t,m.uv,m.m);o=bpy.data.objects.new('E2D_'+n,to_blender(m,'E2D_'+n,mats));col.objects.link(o);o.parent=par;o.location=np.array(pv)-np.array(pp);o['tl_id']='E2D_'+n;return o
 O={'Body':add('Body',body,frame)}
 for n,m in parts.items():
  p,par=piv[n];sg=np.array([1,1 if n[-1]=='L' else -1,1]);O[n]=add(n,m,O[par] if par else frame,p*sg,piv[par][0]*sg if par else (0,0,0))
 for k in('600','601','602'):
  for t,m in zip(('Body','Wing'),num[k]):o=add(f'Number_{k}_{t}',m,O['Body'] if t=='Body' else O['WingOuter_R'],(0,0,0),(0,0,0) if t=='Body' else HP*mir);o.hide_render=o.hide_viewport=k!='600'
 os.environ.pop('F18_GEAR',None);from lib import drive,drive_quat,drive_loc
 PO=[pose(k) for k in range(81)]
 for n in parts:
  b,sd=n.split('_');mr=sd=='R';drive_quat(O[n],root,'wing_fold',K,[p[b][0] for p in PO],mr)
  if b=='FoldRod':drive_loc(O[n],root,'wing_fold',K,[p[b][1] for p in PO],mr)
 for f,v in((1,1.),(20,1.),(170,0.),(200,0.),(350,1.),(370,1.)):root['wing_fold']=v;root.keyframe_insert('["wing_fold"]',frame=f)
 root.animation_data.action.name='E2D_Fold_Demo';s.frame_end=370;s.frame_set(1);t=bpy.data.texts.new('README');t.write('E-2D Hawkeye, round W02. Change the custom property wing_fold on the empty E2D: 0 spread, 1 folded.\nThe action E2D_Fold_Demo plays the motion. Unlink it to pose by hand.\nMesh: "Grumman E-2D Advanced Hawkeye" by Muhamad Mirza Arrafi, CC BY 4.0, changed.\n');s['license']='CC BY 4.0, Muhamad Mirza Arrafi, changed';bpy.ops.wm.save_as_mainfile(filepath=str(OUT),compress=True);print('saved',len(bpy.data.objects))
