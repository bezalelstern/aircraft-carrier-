"""D16, part 2. Weather bands aft of the port bridge (R-06) and six flat, framed radar arrays (R-03). Photos 7694413, 18-Aft, z37."""
gone=[]
for o in visible():
 if col(o).name[:2] not in('25','27','28','30','36'):continue
 w=verts(o);a,b=w.min(0),w.max(0);n=o.name
 if b[0]>78.35 or a[0]<70.5 or b[1]<-24.2 or a[1]<-25.3 or a[2]<27.4 or b[2]>38:continue
 if re.match(r'Wing (•|\|) (shield|folded|apron|set-back|end return|ledge|drain|vertical frame|underside rib|horizontal run|riser|lower shadow|top hem|seam)',n) or re.match(r'(Gallery • (shaded back|return post)|Control • side return|Navigation • roof rail)',n):retire(o,arch);gone.append(n)
for o in visible():   # rails that crossed the bands, box behind flight control
 n=o.name
 if n.startswith('Upper control • return.001'):retire(o,arch);gone.append(n);continue
 if not re.match(r'(Wing • (post|rail|toe)|Port • rising brace)',n):continue
 w=verts(o);a,b=w.min(0),w.max(0)
 if a[2]<27.4 or b[2]>33 or b[1]<-24.2 or a[0]>78.2:continue
 if b[0]<78.4:retire(o,arch);gone.append(n)
 else:cut(o,(78.2,0,0),(1,0,0),arch)
print('band parts retired',len(gone))
def poly(nm,plan0,z0,plan1,z1):
 k=len(plan0);v=[(*p,z0) for p in plan0]+[(*p,z1) for p in plan1];return make(nm,v,[tuple(range(k)),tuple(range(k,2*k))]+[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)],C)
def off(p,q,d):
 v=np.array(q)-p;m=np.array([v[1],-v[0]])/np.linalg.norm(v)*d;return tuple(np.array(p)+m),tuple(np.array(q)+m)
# name, z0, z1, forward outer point, aft outer point, top lean, aft end closed on the tower
BANDS=[('lower',27.64,29.05,(78.25,-19.82),(72.75,-20.75),.42,True),('middle',30.15,31.63,(77.9,-19.92),(71.32,-22.55),.40,False),('upper',32.80,34.20,(77.9,-20.16),(71.95,-22.75),.30,False),('top',35.35,36.55,(77.6,-21.2),(72.7,-23.3),.0,False)]
YW=-24.05
with track('Haze Gray Island') as T_:
 for n,z0,z1,F0,A0,lean,end in BANDS:
  t=.10;Fi,Ai=off(F0,A0,-lean)
  if off(F0,A0,-lean)[0][1]>F0[1]:Fi,Ai=off(F0,A0,lean)   # lean is inboard
  sg=1 if off(F0,A0,1)[0][1]<F0[1] else -1
  ins=lambda a,b,d:off(a,b,sg*d)
  F1,A1=ins(F0,A0,lean);F0i,A0i=ins(F0,A0,t);F1i,A1i=ins(F0,A0,lean+t)
  poly('Weather band | %s plate'%n,[F0,A0,A0i,F0i],z0,[F1,A1,A1i,F1i],z1)
  poly('Weather band | %s floor'%n,[F0i,A0i,(A0i[0],YW),(F0i[0],YW)],z0,[F0i,A0i,(A0i[0],YW),(F0i[0],YW)],z0+.14)
  if end:poly('Weather band | %s end'%n,[A0,(A0[0],YW),(A0[0]+t,YW),(A0[0]+t,A0[1]-.02)],z0,[(A1[0],A1[1]),(A1[0],YW),(A1[0]+t,YW),(A1[0]+t,A1[1]-.02)],z1-.02)
  a,b=Vector((*F1,z1)),Vector((*A1,z1));bar('Weather band | %s cap'%n,a-OFF,b-OFF,.17,.07,'B')
  for k in(.36,.68):   # plate seams
   p0=Vector((*F0,z0)).lerp(Vector((*A0,z0)),k);p1=Vector((*F1,z1)).lerp(Vector((*A1,z1)),k);bar('Weather band | %s seam'%n,p0-OFF,p1-OFF,.05,.05,'B',up=(1,0,0))
 poly('Weather band | recess wall',[(76.7,-21.42),(73.2,-22.74),(73.2,-23.6),(76.7,-22.4)],34.15,[(76.7,-21.42),(73.2,-22.74),(73.2,-23.6),(76.7,-22.4)],35.42)
 for x,y in((75.1,-23.93),(75.34,-23.93)):tube('Weather band | riser',(x,y,27.7),(x,y,36.6),.055,C,8)
 B('Flight control | aft wall',(77.38,-23.55,36.75),(.22,5.3,2.45),C)
 for x in(73.2,76.4):B('Weather band | tower frame',(x,-23.96,31.9),(.10,.14,7.4),C)
# radar arrays
def host_hit(c,d):
 h=bpy.context.scene.ray_cast(bpy.context.evaluated_depsgraph_get(),Vector(c)+Vector(d)*6,-Vector(d));return h
BV={}
for n in('Forward | lower radar face','Aft | port radar shoulder','Aft | starboard radar shoulder','Crown | stepped prism'):
 q=bpy.data.objects[n];b_=bmesh.new();b_.from_mesh(q.data);b_.transform(q.matrix_world);BV[n]=BVHTree.FromBMesh(b_);b_.free()
FACE=[('00','Forward | lower radar face',(1,0,.25),4.2,4.0,(88,-28.585,30.49)),('01','Aft | port radar shoulder',(-.51,.86,.2),3.85,4.15,None),('02','Aft | starboard radar shoulder',(-.51,-.86,.2),3.85,4.15,None),('03','Crown | stepped prism',(1,0,.2),2.05,2.7,(86,-30.13,39.80)),('04','Crown | stepped prism',(-.6,.8,.1),2.05,2.7,None),('05','Crown | stepped prism',(-.6,-.8,.1),2.05,2.7,None)]
for k,host,d,W_,H_,c in FACE:
 g=[o for o in visible() if o.name.startswith('Face %s • border'%k)];w=np.vstack([verts(o) for o in g])
 if c is None:c=(w.min(0)+w.max(0))/2
 d=Vector(d).normalized();h=BV[host].ray_cast(Vector(c)+d*7,-d);p,n=h[0],h[1].normalized();r=Vector((0,0,1)).cross(n).normalized();u_=n.cross(r)
 def rect(w_,h_,q):return [p+r*a*w_/2+u_*b*h_/2+n*q for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]
 with track('Gear Gray'):ringmesh('Radar array %s | seal'%k,[rect(W_+.10,H_+.10,-.10),rect(W_+.10,H_+.10,.035)])
 e=.36 if W_>3 else .27
 with track('Radome Gray'):
  ringmesh('Radar array %s | frame'%k,[rect(W_,H_,-.05),rect(W_,H_,.10),rect(W_-.12,H_-.12,.17),rect(W_-2*e+.10,H_-2*e+.10,.17),rect(W_-2*e,H_-2*e,.09),rect(W_-2*e,H_-2*e,-.05)],closed_ends=False)
 with track('Array Gray'):ringmesh('Radar array %s | panel'%k,[rect(W_-2*e+.02,H_-2*e+.02,-.06),rect(W_-2*e+.02,H_-2*e+.02,.07)])
 for o in g:retire(o,arch)
 for o in visible():
  if o.name.startswith('Panel • retainer') and np.linalg.norm(verts(o).mean(0)-np.array(p))<W_*.9:retire(o,arch)
 # corners must lie over the host face
 lost=[1 for q in rect(W_,H_,.5) if BV[host].ray_cast(q,-n,1.2)[0] is None];print('array',k,host,'normal',[round(x,2) for x in n],'centre',[round(x,1) for x in p],'corners off the face',len(lost))
