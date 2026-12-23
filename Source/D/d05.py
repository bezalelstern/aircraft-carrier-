"""D05. Bow, waterline and edge masts. H-14, H-15, H-21, H-22."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
OFF=Vector((0,0,0));C='44'
arch=hidden('99E  D05 | superseded hull and bow parts');group('44   D05 | anchors, boot-top and edge masts')
before={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
top=bpy.data.objects['Hull • topsides and flared bow'];kl=bpy.data.objects['Hull • keel and bulb']
clr=top.color[:]
# ---- H-15 bulb 4.9 m wide, faired into the stem above it
w=verts(kl);z0=w[np.abs(w[:,2])<.004];q=z0[(z0[:,0]>290)&(z0[:,1]>=0)];q=q[np.argsort(q[:,0])];ux,ix=np.unique(q[:,0].round(2),return_index=True);uy=np.array([q[np.abs(q[:,0]-x)<.03][:,1].max() for x in ux])
x,y,z=w.T.copy();s=np.interp(x,[298,303,309,315,320,326,330,334.7],[1,.96,.83,.69,.625,.60,.655,.74]);y0=np.interp(x,ux,uy,right=0.);T=np.abs(y)*s
g=np.clip(-z/np.interp(x,[311,322.5,325],[2.0,.7,.25]),0,1);g=g*g*(3-2*g);mix=np.where(np.abs(y)<y0*.999,T/np.maximum(s,1e-6),y0)
yn=np.where(x>298,np.sign(y)*(np.minimum(np.abs(y),mix)*(1-g)+T*g),y);yn=np.where(np.abs(z)<.004,y,yn)
old=kl.copy();old.data=kl.data.copy();old.name='C08 | keel and bulb';arch.objects.link(old)
solo(kl);w[:,1]=yn;setverts(kl,w)
fr=w[(w[:,0]>324)];print('bulb width ahead of x 324: %.2f m'%(np.ptp(fr[:,1])))
# ---- H-22 paint: grey above z 2.3, black to -0.9, red below. Each colour is its own closed solid
def cut(o,h,name,color):
 """split o at height h; the part below becomes a new object"""
 lo=o.copy();lo.data=o.data.copy();col(o).objects.link(lo);lo.name=name;lo.color=color
 for ob,clear_up in((o,False),(lo,True)):
  bm=bmesh.new();bm.from_mesh(ob.data);k=h-ob.matrix_world.translation.z
  bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],dist=1e-5,plane_co=(0,0,k),plane_no=(0,0,1),clear_outer=clear_up,clear_inner=not clear_up)
  e=[q for q in bm.edges if len(q.link_faces)==1];r=bmesh.ops.edgeloop_fill(bm,edges=e);bmesh.ops.recalc_face_normals(bm,faces=r['faces']);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
  bad=sum(len(q.link_faces)!=2 for q in bm.edges);print(ob.name,'open edges',bad,'caps',len(r['faces']),'volume',round(bm.calc_volume(signed=True)));bm.to_mesh(ob.data);bm.free()
 return lo
bk=(*palette['N'],1);rd=(*palette['U'],1)
o2=top.copy();o2.data=top.data.copy();o2.name='C08 | topsides';arch.objects.link(o2)
cut(top,2.3,'Hull • boot-top upper',bk);bot=cut(kl,-.9,'Hull • red bottom',rd);kl.color=bk
bpy.context.view_layer.update()
# ---- H-14 anchors on faceted bolsters
for o in list(visible()):
 if re.match(r'Bow • (hawse rim|cheek rib)',o.name) and verts(o)[:,2].max()<13 and verts(o)[:,0].min()>318:retire(o,arch)
bm=bmesh.new();bm.from_mesh(top.data);bm.transform(top.matrix_world);bmesh.ops.triangulate(bm,faces=list(bm.faces));tree=BVHTree.FromBMesh(bm);bm.free()
for s in(-1,1):
 h=[tree.ray_cast(Vector((321.8+a,s*30,12.0+b)),Vector((0,-s,0))) for a,b in((0,0),(.8,0),(-.8,0),(0,.8),(0,-.8))];p=Vector(h[0][0]);N=sum((Vector(i[1]) for i in h),Vector()).normalized();N=N if N.y*s>0 else -N
 U=(Vector((0,0,1))-N*N.z).normalized();R=U.cross(N)
 F=lambda a,b,c:p+R*a+U*b+N*c
 def solid(n,rings,color):
  k=len(rings[0]);v=[F(*q) for r in rings for q in r];f=[list(range(k))[::-1],list(range(len(v)-k,len(v)))]+[(j*k+i,j*k+(i+1)%k,j*k+k+(i+1)%k,j*k+k+i) for j in range(len(rings)-1) for i in range(k)]
  o=hull(n,v,f,color);b=bmesh.new();b.from_mesh(o.data);bmesh.ops.recalc_face_normals(b,faces=list(b.faces));b.to_mesh(o.data);b.free();return o
 oc=[(-.75,1.6),(.75,1.6),(1.6,.75),(1.6,-.75),(.75,-1.6),(-.75,-1.6),(-1.6,-.75),(-1.6,.75)]
 solid('Anchor bolster',[[(a,b,-.75) for a,b in oc],[(a,b,.45) for a,b in oc],[(a*.72,b*.72+.12,1.12) for a,b in oc]],'H')
 solid('Anchor • crown',[[(-1.15,-1.35,.35),(1.15,-1.35,.35),(1.0,-.62,.35),(-1.0,-.62,.35)],[(-1.15,-1.35,1.28),(1.15,-1.35,1.28),(1.0,-.62,1.42),(-1.0,-.62,1.42)]],'S')
 solid('Anchor • shank',[[(-.2,-1.0,.9),(.2,-1.0,.9),(.2,.75,.9),(-.2,.75,.9)],[(-.2,-1.0,1.48),(.2,-1.0,1.48),(.17,.75,1.36),(-.17,.75,1.36)]],'S')
 for t in(-1,1):solid('Anchor • fluke',[[(t*.42,-.95,.95),(t*1.12,-.95,.95),(t*.86,.86,.95),(t*.62,.86,.95)],[(t*.42,-.95,1.5),(t*1.12,-.95,1.5),(t*.84,.80,1.24),(t*.64,.80,1.24)]],'S')
 ring=spin('Anchor • hawse',0,0,0,[(0,.52),(.22,.52),(.22,.34),(.02,.34)] if 0 else [(0,.5),(.2,.44)],'B',18);wv=verts(ring);setverts(ring,np.array([F(a,b+1.0,1.08+c) for a,b,c in wv]))
 print('anchor',s,[round(q,2) for q in p],[round(q,2) for q in N])
# ---- H-21 starboard edge mast
MX,MY=242.5,-33.0
box('Edge mast • foot',MX,MY+.35,18.6,1.5,1.7,1.5,'B');beam('Edge mast • column',(MX,MY,19.9),(MX,MY,32.4),.2,'S',12);beam('Edge mast • topmast',(MX,MY,32.3),(MX,MY,33.6),.05,'S',6)
for a in(-.62,-.32):beam('Edge mast • ladder',(MX+a,MY-.1,20.0),(MX+a,MY-.1,32.3),.028,'C',6)
for i in range(30):beam('Edge mast • rung',(MX-.62,MY-.1,20.35+.4*i),(MX-.32,MY-.1,20.35+.4*i),.017,'C',5)
for h in(20.6,24.4,28.2,32.1):beam('Edge mast • tie',(MX-.62,MY-.1,h),(MX,MY,h),.032,'C',6)
beam('Edge mast • arm',(MX,MY,32.35),(MX+1.9,MY,32.35),.05,'S',6)
box('Edge mast • light shelf',MX+.45,MY,29.7,.95,.5,.1,'S');box('Edge mast • cabinet',MX-.45,MY-.02,25.0,.75,.6,1.1,'C')
for h in(30.3,30.9,31.5):box('Edge mast • lamp',MX+.33,MY,h,.34,.3,.3,'K')
for i in range(3):
 a=i*2.094+.5;bar('Edge mast • stay foot',(MX+.95*math.cos(a)*.6,MY+.35+.75*math.sin(a)*.8,20.05),(MX,MY,21.5),.12,.12,'S')
# port tilting whips
for n,x,yb,zb,zt,yh in(('aft',78.1,40.4,19.3,30.1,38.4),('forward',123.4,39.3,19.0,30.3,37.0)):
 box('Whip %s • bracket'%n,x,(yb+yh)/2,zb-.35,.5,abs(yb-yh)+.5,.3,'B');box('Whip %s • hinge'%n,x,yb,zb-.1,.62,.62,.7,'S')
 loft('Whip %s'%n,[([(x+r*math.cos(i*math.pi/4),yb+r*math.sin(i*math.pi/4)) for i in range(8)],h) for h,r in((zb+.5,.11),(zb+4,.08),(zt,.03))],'W')
bpy.context.view_layer.update();print('turned',repair({'01','02','44'}))
m,l=reseat({'44'},.9);print('Reseated',m,l)
m,l=reseat({'34','44'},2.6);print('Reseated',m,l)
bpy.context.view_layer.update();after={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
from collections import Counter
print('Changed',[n for n,s in before.items() if n in bpy.data.objects and after.get(n)!=s][:40])
save('D05','Bulb, anchors, boot-top, bottom paint and edge masts')
