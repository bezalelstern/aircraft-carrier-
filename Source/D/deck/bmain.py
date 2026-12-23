import bpy,bmesh,math,os,json,numpy as np
from mathutils import Vector
sc=bpy.context.scene
exec(open('helper').read())
out,seats,tracks,panels,lifts,outline=json.load(open('bplan.json'))
owners=[bpy.data.objects[k] for k in ['Deck • asymmetric perimeter','Starboard aft','Starboard forward','Port aft']]
colors=dict(ivory=(.91,.9,.83),pale=(.58,.65,.69),ochre=(.98,.52,.054),rust=(.61,.077,.031),ink=(.024,.034,.042),steel=(.36,.42,.47),light=(.55,.62,.64),grey=(.175,.206,.24),brass=(.49,.375,.228),slate=(.101,.13,.164),body=(.49,.565,.62),dark=(.048,.067,.081))
for obj in sc.objects:obj.color=(*colors['body'],1)
for i,ob in enumerate(owners):ob.color=(*colors['slate' if not i else 'grey'],1)
for c in ['10   Deck markings  |  relief','11   Launch tracks','12   Deflectors  |  stowed','13   Recovery  |  wires','14   Lift details  |  linked','15   Walkways and rails','16   Safety nets','17   Tie-downs  |  simplified']:
 sc.collection.children.link(bpy.data.collections.new(c))
def paint(o,col,parent=None):
 o.color=(*colors[col],1)
 if parent:
  o.parent=parent;o.matrix_parent_inverse=parent.matrix_world.inverted()
 return o
def segment(a,b):
 u=(Vector(b)-Vector(a)).normalized();v=Vector((-u.y,u.x))
 return lambda x,y:Vector(a)+u*x+v*y
def z(p,h):return Vector((p[0],p[1],h))
class Group:
 def __init__(self): self.v=[];self.f=[]
 def add(self,p,q):
  k=len(p);n=len(self.v)
  self.v.extend(p);self.v.extend(q)
  self.f.extend([list(range(n,n+k))[::-1],list(range(n+k,n+k*2))])
  for j in range(k):
   a=n+j;b=n+(j+1)%k;self.f.append((a,b,b+k,a+k))
 def poly(self,p,a,b):
  self.add([(*v,a) for v in p],[(*v,b) for v in p])
 def box(self,M,x,y,l,w,a,b):
  self.poly([M(x+dx*l*.5,y+dy*w*.5) for dx,dy in [(-1,-1),(1,-1),(1,1),(-1,1)]],a,b)
 def rod(self,a,b,r,k=6):
  a=Vector(a);b=Vector(b);q=(b-a).to_track_quat('Z','Y')
  d=[q@Vector((math.cos(h*math.tau/k)*r,math.sin(h*math.tau/k)*r,0)) for h in range(k)]
  self.add([a+x for x in d],[b+x for x in d])
 def finish(self,n,c,color,par=None):
  if self.v:return paint(make(n,self.v,self.f,c),color,par)
for n,color,lvl,i,polys in out:
 g=Group()
 for p in polys:g.poly(p,20.000 if not lvl else 20.013,20.013 if not lvl else 20.024)
 g.finish(n,'14' if i else '10',color,owners[i] if i else None)
for i,((a,b),p) in enumerate(zip(tracks,panels),1):
 M=segment(a,b);L=math.dist(a,b);n='CAT %02d  |  '%i
 g=Group();g.box(M,L/2,0,L,2.64,20,20.011);g.finish(n+'track bed','11','ink')
 g=Group();s=Group();r=Group();q=Group()
 for d in [-1,1]:
  g.box(M,L/2,d*.36,L-.02,.598,20.011,20.033)
  g.box(M,L/2,d*1.265,L-.02,.081,20.011,20.027)
  q.box(M,L/2,d*.076,L-.04,.038,20.033,20.039)
  for j in range(56):
   t=L/56
   s.box(M,t*(j+.5),d*.949,t-.042,.531,20.011,20.024)
   r.box(M,t*(j+.5),d*.373,.028,.542,20.033,20.035)
   for h in [.78,1.11]:
    pos=M(t*(j+.5),h*d);r.rod(z(pos,20.024),z(pos,20.03),.029)
 for h,co,nm in [(s,'grey','access lids'),(g,'light','steel channel'),(q,'pale','slot lip'),(r,'dark','joints')]:h.finish(n+nm,'11',co)
 g=Group();g.box(M,2.4,0,1.48,.111,20.011,20.124);g.box(M,2.36,0,.52,.31,20.124,20.17);g.finish(n+'shuttle','11','steel')
 M=segment(p,Vector(p)+Vector(b)-Vector(a))
 g=Group();g.box(M,0,0,4.87,10.97,20,20.015);g.finish(n+'surround','12','ink')
 g=Group();s=Group();r=Group();q=Group()
 for d in [-1,1]:
  s.box(M,d*2.345,0,.127,10.95,20.015,20.044)
  s.box(M,0,d*5.411,4.54,.1,20.015,20.044)
 for j in range(6):
  y=(j-2.5)*1.78
  g.box(M,0,y,4.52,1.733,20.015,20.039)
  for h in [-1.46,-.725,0,.725,1.46]:r.box(M,h,y,.026,1.73,20.039,20.043)
  for d in [-1,1]:
   q.rod(z(M(2.262,y+d*.53),20.04),z(M(2.262,y+d*.23),20.04),.073,10)
   for h in [-2.08,2.08,-1.36,1.36]:
    P=M(h,y+d*.706);r.rod(z(P,20.039),z(P,20.047),.038,8)
 for h,co,nm in [(s,'ochre','boundary'),(g,'brass','six plates'),(r,'dark','seams'),(q,'steel','hinges')]:h.finish('JBD %02d  |  '%i+nm,'12',co)
F=segment((0,-7.63),(240,27.5))
for j,t in enumerate([51.4,63.6,75.8],1):
 g=Group();h=Group();p=Group()
 for d in [-1,1]:
  g.box(F,t,d*15.74,.57,1.02,20,20.115)
  h.box(F,t,d*15.74,.32,.89,20.115,20.146)
  for x in [3.32,7.49,11.52]:
   g.box(F,t,d*x,.71,.165,20.015,20.094);h.box(F,t,d*x,.25,.166,20.094,20.144)
  p.rod(z(F(t,d*15.75),20.158),z(F(t,d*16.67),20.032),.031,10)
 p.rod(z(F(t,15.75),20.158),z(F(t,-15.75),20.158),.032,12)
 for G,col,label in [(p,'ink','pendant'),(g,'steel','supports'),(h,'dark','saddles')]:G.finish('Wire %d  |  '%j+label,'13',col)
for i,(x,d,y) in enumerate(lifts,1):
 M=lambda u,v:Vector((x+u,d*(y-v)))
 g=Group();h=Group();r=Group();o=owners[i]
 for k in range(13):
  a=-12.94+k*1.992
  g.box(M,a+.996,.15,1.966,.28,20,20.025)
  for m in [.28,1.71]:
   q=M(a+m,.148);h.rod(z(q,20.025),z(q,20.049),.054,8)
 for k in range(1,6):h.box(M,0,k*2.64,24.02-.766*k,.027,20,20.005)
 for side in [-1,1]:
  for j in range(1,6):
   v=j*2.64;u=side*(12.954-.144*v-.183)
   g.box(M,u,v,.16,1.02,20,20.031)
   r.box(M,u,v,.10,.56,20.031,20.039)
 for G,col,label in [(g,'steel','edge shoes'),(h,'ink','joints'),(r,'ochre','indices')]:G.finish(o.name+'  |  '+label,'14',col,o)
# Side walkways mounted below deck and segmented catch trays
def side_run(a,b,idx,mode='walk',parent=None):
 M=segment(a,b);L=math.dist(a,b);N=math.ceil(L/2.55);t=L/N
 g=Group();h=Group();r=Group();s=Group()
 if mode=='walk':
  g.box(M,L/2,-.602,L,1.256,18.21,18.37)
  g.box(M,L/2,-1.209,L,.079,18.37,18.58)
  for j in range(N+1):
   x=j*t
   h.rod(z(M(x,-1.177),18.34),z(M(x,-1.177),19.43),.039)
   g.rod(z(M(x,.025),17.27),z(M(x,-1.128),18.26),.073)
   for e in range(1 if j<N else 0):
    for k in range(9):r.box(M,x+t*(k+.5)/9,-.62,.041,1.08,18.37,18.388)
  for ht in (18.78,19.09,19.42):h.rod(z(M(0,-1.177),ht),z(M(L,-1.177),ht),.032)
  for G,col,label in [(g,'steel','Gallery'),(h,'light','Rails'),(r,'grey','Treads')]:G.finish('%s • %s'%(label,idx),'15',col)
 else:
  def P(x,v):return z(M(x,-v),19.66-.26*v)
  w=1.42
  for j in range(N):
   x=j*t+.038;y=(j+1)*t-.038
   for k in (x,y):
    g.rod(P(k,-.03),P(k,w),.045)
    h.rod(z(M(k,.024),19.02),P(k,w-.19),.035)
   for v in (.05,w):g.rod(P(x,v),P(y,v),.036)
   for k in range(1,7):r.rod(P(x,.05+1.37*k/7),P(y,.05+1.37*k/7),.011,4)
   for k in range(1,12):
    u=x+(y-x)*k/12;r.rod(P(u,.05),P(u,w),.011,4)
  for G,col,label in [(g,'light','Rim'),(h,'steel','Rakers'),(r,'grey','Net')]:G.finish('%s • %s'%(label,idx),'16',col,parent)
for i,(a,b) in enumerate([(outline[j],outline[(j+1)%len(outline)]) for j in [0,1,2,5,6,7,9,10,11,13,14,15,19,20,21,22]]):
 M=segment(a,b);L=math.dist(a,b)
 side_run(M(.42,0),M(L-.42,0),'E%02d'%i,'walk' if i in [1,2,3,7,10,12,13] else 'net')
for i,(a,b,y) in enumerate([(19.5,39,-36.4288),(52,93.4,-36.4288),(120.24,170.47,-36.4288),(197.33,238.26,-36.4288),(88.6,76.18,38.45),(49.27,38.72,38.45),(225.68,201.7,41.60)]):
 side_run((a,y),(b,y),'S%02d'%i,'net' if i in [0,3,4,5] else 'walk')
for i,(x,d,y) in enumerate(lifts,1):
 side_run((x+d*12.89,y*d),(x-d*12.89,y*d),owners[i].name,'net',owners[i])
# recessed appearance via two-tier socket and crossbar
for i,pts in enumerate(seats):
 for k in range(0,len(pts),220):
  g=Group();h=Group();s=Group()
  for x,y in pts[k:k+220]:
   g.rod((x,y,20),(x,y,20.009),.116,10)
   h.rod((x,y,20.009),(x,y,20.013),.089,10)
   for j in range(5):
    a=j*math.tau/5
    s.rod((x,y,20.017),(x+.093*math.cos(a),y+.093*math.sin(a),20.017),.009,4)
  for G,col,label in [(g,'steel','Rings'),(h,'ink','Sockets'),(s,'pale','Spiders')]:
   G.finish('%s • %s • %02d'%(label,owners[i].name,k//220+1),'17',col,owners[i] if i else None)
sc['Pass']='B01'
sc['Revision']='B01 | Flight deck study over A08. Visual reconstruction from Navy photo 7694421. Approximate, not surveyed.'
sc['Deck display']='Solid / Object color. No materials. Use Single for clay. Hide 16 and 17 for lighter editing.'
sc['Tie-downs']=sum(map(len,seats))
def config(sh):
 sh.type='SOLID';sh.color_type='OBJECT';sh.studio_light='paint.sl';sh.show_object_outline=False
 sh.show_cavity=True;sh.cavity_type='BOTH';sh.curvature_ridge_factor=.69;sh.curvature_valley_factor=.91;sh.cavity_ridge_factor=.67;sh.cavity_valley_factor=1.12
 sh.show_shadows=False;sh.shadow_intensity=.34;sh.show_specular_highlight=True
config(sc.display.shading);sc.display.matcap_ssao_distance=1.5;sc.display.render_aa='8'
sc.world.color=(.026,.049,.078)
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   v=area.spaces.active;v.clip_start=.24;v.clip_end=1500
   v.region_3d.view_rotation=(-Vector((.68,-1,.84))).to_track_quat('-Z','Y');v.region_3d.view_distance=273;v.region_3d.view_location=(164,0,14)
   v.overlay.show_relationship_lines=False;v.overlay.show_overlays=False
   config(v.shading)
bpy.context.view_layer.update()
print('TOTAL',len(sc.objects),sum(len(o.data.polygons) for o in sc.objects))
bpy.ops.wm.save_as_mainfile(filepath='/mnt/data/Ford-B01.blend',compress=True)
