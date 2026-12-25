"""The aircraft tire that all types share. One shape in proportions, one paint, sizes per wheel.
Local axes of a wheel: y is the axle, x forward, z up. v of the UV grows with +y, so the paint is the same for left and right wheels."""
import bpy,numpy as np
from pathlib import Path
# overall radius R, half width hw, rim radius rim, in meters
SIZES={'F18_main':(.4064,.146,.1905),      # 32 x 11.5-15
 'F18_nose':(.2794,.084,.127),             # 22 x 6.6-10
 'E2D_main':(.457,.128,.243),              # 36 x 11, on the wheel of the model
 'E2D_nose':(.306,.086,.184),
 'H60_main':(.336,.127,.186),              # 26 x 10-11
 'MH60R_tail':(.202,.066,.103),'MH60S_tail':(.227,.076,.103)}
TREAD=.150;GROOVES=(.028,.082)             # as in paint.py
LEVEL={0:(112,1),1:(64,1),2:(44,0),3:(24,-1)}      # segments, section detail
def section(R,hw,rim,detail):
 """half section from the crown to the bead: (a, r, y). a is |v-.5|"""
 H=R-rim;tw=.74*hw;crown=lambda y:R-.052*H*(y/tw)**2-.03*H*(y/tw)**6
 if detail==1:
  g=[]
  for c in GROOVES:
   for d,k in((-.0068,0),(-.0042,1),(.0042,1),(.0068,0)):g.append((c+d,.030*H*k))
  T=[(0,0)]+g+[(.115,0),(TREAD,0)]
 else:T=[(0,0),(.07,0),(.12,0),(TREAD,0)] if detail==0 else [(0,0),(TREAD,0)]
 P=[(a,crown(a/TREAD*tw)-d,a/TREAD*tw) for a,d in T]
 # side: a smooth curve through shoulder, widest point and bead
 K=np.array([(tw*.86,crown(tw*.86)),(tw,crown(tw)),(hw*.915,R-.20*H),(hw*.985,R-.36*H),(hw,R-.52*H),(hw*.965,R-.70*H),(hw*.90,R-.85*H),(hw*.845,R-.955*H),(hw*.79,rim+.004)]);n={1:13,0:8,-1:5}[detail]
 q=[]
 for i in range(1,len(K)-1):
  p0,p1,p2=K[i-1],K[i],K[i+1];p3=K[min(i+2,len(K)-1)]
  for t in np.linspace(0,1,40,endpoint=False):q.append(.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3))
 q=np.array(q+[K[-1]]);s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]/1.;s/=s[-1]
 for x in np.linspace(0,1,n+1)[1:]:P.append((TREAD+(.5-TREAD)*x,np.interp(x,s,q[:,1]),np.interp(x,s,q[:,0])))
 return np.array(P)
def press(v,c,R,rim,hw,plane):
 """the deck pushes the tire flat and its sides out. v: points in ship or aircraft axes, c: center of the wheel. The page does the same in tires.js"""
 v=v.copy();defl=R-(c[2]-plane)
 if defl<=0:return v
 h=v[:,2]-plane;s=(v[:,1]-c[1])/hw;v[:,1]+=np.sign(s)*np.clip((abs(s)-.35)/.5,0,1)*.42*defl*np.sin(np.pi*np.clip(h/(.5*R),0,1));a=v[:,2]-plane;v[:,2]=plane+np.maximum(a,0)+np.maximum(.02-abs(a),0)**2/.08;return v      # the edge of the footprint is a little round
def tire(size,level,c=(0,0,0),plane=None):
 """points, faces, corner UVs and the (R, rim) of the wheel"""
 R,hw,rim=SIZES[size];n,d=LEVEL[level];S=section(R,hw,rim,d);S=np.vstack([S[:0:-1]*(-1,1,-1),S]);k=len(S)      # from -y to +y
 A=np.arange(n)/n*2*np.pi-(np.pi/2 if level<3 else np.pi/2+np.pi/n);c=np.array(c,float)
 v=np.array([(np.cos(a)*r,y,np.sin(a)*r) for a in A for _,r,y in S])+c
 if plane is not None:v=press(v,c,R,rim,hw,plane)
 F=[];U=[]
 for i in range(n):
  for j in range(k-1):
   a,b=i*k+j,((i+1)%n)*k+j;F.append((a,a+1,b+1,b));u0,u1=-2*i/n,-2*(i+1)/n;w0,w1=S[j,0]+.5,S[j+1,0]+.5;U.append(((u0,w0),(u0,w1),(u1,w1),(u1,w0)))
 F=np.array(F);U=np.array(U);q=v[F[(n//4)*(k-1)+k//2]];nn=np.cross(q[1]-q[0],q[2]-q[0]);o=q.mean(0)-c      # a face on the crown tells which side is out
 if nn@o<0:F=F[:,::-1];U=U[:,::-1]
 return v,F,U,(R,rim)
def material(tex):
 """Blender material with the shared paint"""
 m=bpy.data.materials.get('Tire')
 if m:return m
 m=bpy.data.materials.new('Tire');m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];L=t.links.new
 def img(q,d):
  x=t.nodes.new('ShaderNodeTexImage');x.image=bpy.data.images.load(str(Path(tex).resolve()/f'Tire-{q}.webp'));x.image.pack();x.image.name=f'Tire-{q}'
  if d:x.image.colorspace_settings.name='Non-Color'
  return x.outputs[0]
 L(img('Color',0),b.inputs['Base Color']);s=t.nodes.new('ShaderNodeSeparateColor');L(img('ORM',1),s.inputs[0]);L(s.outputs[1],b.inputs['Roughness']);n=t.nodes.new('ShaderNodeNormalMap');L(img('Normal',1),n.inputs['Color']);L(n.outputs[0],b.inputs['Normal']);return m
def mesh(name,tires,mat,ship=False):
 """one mesh of several tires. The second UV layer holds R and rim, which the page needs to press a turning wheel"""
 V=[];F=[];U=[];S=[];o=0
 for v,f,u,s in tires:V.append(v);F.append(f+o);U.append(u);S.append(np.tile(s,(f.size,1)));o+=len(v)
 me=bpy.data.meshes.new(name);me.from_pydata(np.vstack(V).tolist(),[],np.vstack(F).tolist());me.uv_layers.new(name='UVMap').data.foreach_set('uv',np.vstack([u.reshape(-1,2) for u in U]).ravel().astype('f'))
 if not ship:me.uv_layers.new(name='Size').data.foreach_set('uv',(np.vstack(S)*(1,-1)+(0,1)).ravel().astype('f'))      # glTF stores 1-v
 me.materials.append(mat);me.shade_smooth();me.set_sharp_from_angle(angle=.9);return me
def cut(o,sel):
 """remove polygons from a mesh object"""
 import bmesh
 b=bmesh.new();b.from_mesh(o.data);b.faces.ensure_lookup_table();bmesh.ops.delete(b,geom=[b.faces[i] for i in np.flatnonzero(sel)],context='FACES');b.to_mesh(o.data);b.free()
def polys(o):
 """for every polygon: corner points in object axes with NaN padding, middle of its UV"""
 me=o.data;v=np.array([q.co[:] for q in me.vertices]);n=max(len(p.vertices) for p in me.polygons);P=np.full((len(me.polygons),n,3),np.nan);C=np.zeros((len(me.polygons),2));uv=np.empty(len(me.loops)*2,'f');me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
 for i,p in enumerate(me.polygons):P[i,:len(p.vertices)]=v[list(p.vertices)];C[i]=uv[list(p.loop_indices)].mean(0)
 return P,C
def around(P,c,r0,r1,w):
 """polygons fully inside a ring around the axle at c"""
 with np.errstate(invalid='ignore'):
  d=np.hypot(P[:,:,0]-c[0],P[:,:,2]-c[2]);y=abs(P[:,:,1]-c[1]);return (np.nanmin(d,1)>r0)&(np.nanmax(d,1)<r1)&(np.nanmax(y,1)<w)
def join(o,me):
 """add a mesh to an object, as one more material"""
 q=bpy.data.objects.new('t',me);bpy.context.scene.collection.objects.link(q);q.matrix_world=o.matrix_world.copy()
 hid=[(x,x.hide_get()) for x in(o,)];o.hide_set(False);hv=o.hide_viewport;o.hide_viewport=False
 if o.data.uv_layers.active:o.data.uv_layers[0].name='UVMap'
 with bpy.context.temp_override(active_object=o,object=o,selected_objects=[o,q],selected_editable_objects=[o,q]):bpy.ops.object.join()
 o.hide_viewport=hv
 for x,h in hid:x.hide_set(h)
