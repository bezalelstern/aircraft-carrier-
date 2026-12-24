"""Medium and light F/A-18F. python versions.py G07.blend OUT_DIR GEAR_DIR [catapult]
GEAR_DIR holds gear2.blend and gear3.blend from engine/build.py. Gear, intake and exhaust are drawn for each version, only the airframe is reduced.
Parked by default. With catapult it writes one medium aircraft with spread wings, ready on the catapult."""
import sys
exec(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'base.py')).read())
import bmesh,cv2
from mathutils.bvhtree import BVHTree
CAT=sys.argv[-1]=='catapult';SRC,D=[os.path.abspath(p) for p in sys.argv[1:3]];D+='/';os.makedirs(D,exist_ok=True);O=load(SRC);state(O,**(CATAPULT if CAT else PARKED));GD=os.path.abspath(sys.argv[3])
sys.path.insert(0,os.path.join(HERE,'../engine'));import shade,lods
LV=2      # level 2 is in the scene for the medium version, level 3 is added later for the light one
lods.swap(2,GD,O);lods.engine(2,O);dg=bpy.context.evaluated_depsgraph_get()
# palette of the plain materials: one column per material, the row is wear
NAMES=shade.NAMES;N=shade.N;pb,po=shade.image();cv2.imwrite(D+'pal_base.png',pb[:,:,::-1]);cv2.imwrite(D+'pal_orm.png',po[:,:,::-1]);json.dump(NAMES,open(D+'palette.json','w'));CLEAN=.62
# all triangles: corners, uv, group
IN=('Bay','CanopySeal','CanopyActuator','CanopyRod','HUD','CanopyMirrors')
ENG=('F18F_Intake','F18F_Exhaust','F18F_Nozzle')
def drawn(n):return n.startswith('F18_') and n!='F18_NLG_IdStrobe' or n in ENG      # drawn for the version, never reduced
def collect(pick):
 P,U,K,T=[],[],[],[]     # position, uv, material index (-1 airframe, -2 glass, else palette), object tag
 dg=bpy.context.evaluated_depsgraph_get()
 for o in O:
  if o.type!='MESH' or o.name.endswith('_Ref') or o.name.startswith(('F18F_Light_','F18F_Plume_')) or not o.name.startswith(('F18F','F18_')) or not pick(o.name):continue
  e=o.evaluated_get(dg);m=e.to_mesh();m.calc_loop_triangles();mw=np.array(e.matrix_world);v=np.array([q.co[:] for q in m.vertices])@mw[:3,:3].T+mw[:3,3];n=len(m.loop_triangles);t=np.array([q.vertices[:] for q in m.loop_triangles]);l=np.array([q.loops[:] for q in m.loop_triangles]);uv=np.zeros((len(m.loops),2))
  if m.uv_layers:uv=np.array([q.uv[:] for q in m.uv_layers.active.data])
  mi=np.array([q.material_index for q in m.loop_triangles]);nm=[s.material.name if s.material else '' for s in o.material_slots] or [''];w=uv[l].copy()
  if drawn(o.name):k=np.clip((w[:,0,0]*N).astype(int),0,N-1)
  else:
   code={i:(-1 if x=='airframe' else -2 if x=='Glass' else NAMES.index(x) if x in NAMES else NAMES.index('F18_Dark')) for i,x in enumerate(nm)};k=np.array([code[min(i,len(nm)-1)] for i in mi]);w[k>=0,:,1]=CLEAN;w[k>=0,:,0]=((k[k>=0]+.5)/N)[:,None]
  if np.linalg.det(mw[:3,:3])<0:t=t[:,::-1];w=w[:,::-1]
  P.append(v[t]);U.append(w);K.append(k);T+=[o.name]*n
 return np.concatenate(P),np.concatenate(U),np.concatenate(K),np.array(T)
P,U,K,T=collect(lambda n:True);n2=len(P);lods.swap(3,GD,O);lods.engine(3,O);q=collect(drawn);P,U,K=[np.concatenate(x) for x in((P,q[0]),(U,q[1]),(K,q[2]))];T=np.r_[T,q[3]];L3=np.arange(len(P))>=n2;DR=np.array([drawn(n) for n in T])
print('palette',len(NAMES));print('source triangles',len(P),{int(k):int((K==k).sum()) for k in(-1,-2)})
nr=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);A=np.linalg.norm(nr,axis=1);ok=A>1e-10;P,U,K,T,nr,A,L3,DR=P[ok],U[ok],K[ok],T[ok],nr[ok],A[ok],L3[ok],DR[ok];nr/=A[:,None]
def seen(block):
 """side from which some direction outside can see each triangle: 1 front, -1 back only, 0 hidden. Some panels of the base model face inward"""
 f=np.where(block)[0];B=BVHTree.FromPolygons([tuple(q) for q in P[f].reshape(-1,3)],np.arange(len(f)*3).reshape(-1,3).tolist(),all_triangles=True)
 g=np.arange(90)+.5;ph=np.arccos(1-2*g/90);th=math.pi*(1+5**.5)*g;Q=np.column_stack((np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)));Q=Q[Q[:,2]>-.6];C=P.mean(1);r=np.zeros(len(P),int)
 for i in range(len(P)):
  for side in(1,-1):
   for c in(C[i],*(P[i]*.85+C[i]*.15)) if A[i]>.004 or DR[i] else (C[i],):
    for q in Q[Q@nr[i]*side>.05]:
     if B.ray_cast(Vector(c+nr[i]*side*.002+q*.001),Vector(q),30)[0] is None:r[i]=side;break
    if r[i]:break
   if r[i]:break
 return r
glass=K==-2;inside=np.array([any(k in n for k in IN) for n in T]);cock=np.array(['Cockpit' in n for n in T])
if os.path.exists(D+'seen.npz') and len(np.load(D+'seen.npz')['a'])==len(P):z=np.load(D+'seen.npz');vm,vl=z['a'],z['b']
else:vm=np.where(L3,seen(~glass&~(DR&~L3)),seen(~glass&~L3));vl=seen(~(DR&~L3));np.savez(D+'seen.npz',a=vm,b=vl)
back=(np.where(vm!=0,vm,vl)==-1)&~DR;P[back]=P[back][:,::-1];U[back]=U[back][:,::-1];nr[back]*=-1;print('turned outward',int(back.sum()));EN=np.isin(T,ENG);vm,vl=(vm!=0)|EN,(vl!=0)|EN
w=0      # two panels on the same three corners, such as the tailplane tips, would merge into one. Lift the second by 2.5 mm
f=np.where(vm|vl)[0];from mathutils.kdtree import KDTree
kd=KDTree(len(f));C0=P[f].mean(1)
for i,c in enumerate(C0):kd.insert(c,i)
kd.balance();same=lambda a,b:max(np.linalg.norm(b-q,axis=1).min() for q in a)<.004
for i,j in enumerate(f):
 if DR[j]:continue
 for _,n_,_ in kd.find_range(C0[i],.004):
  if n_<i and nr[j]@nr[f[n_]]<-.5 and same(P[j],P[f[n_]]):P[j]+=nr[j]*.0025;w+=1;break
print('back to back panels',w)
print('visible with clear canopy',vm.sum(),'with dark canopy',vl.sum())
def mesh(name,sel,target,uvf,weight=None,dist=.0015):
 me=bpy.data.meshes.new(name);me.from_pydata([tuple(q) for q in P[sel].reshape(-1,3)],[],np.arange(sel.sum()*3).reshape(-1,3).tolist());l=me.uv_layers.new(name='UVMap');l.data.foreach_set('uv',uvf(sel).astype('f').ravel());b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts[:],dist=dist);b.to_mesh(me);b.free();me.validate()
 o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);n=len(me.polygons)
 if n>target:
  d=o.modifiers.new('d','DECIMATE');d.ratio=target/n;d.use_collapse_triangulate=True
  if weight:
   g=o.vertex_groups.new(name='w')
   for v in me.vertices:g.add([v.index],weight(v.co),'REPLACE')
   d.vertex_group='w';d.vertex_group_factor=1.
  r=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();o.vertex_groups.clear();o.data=r;r.validate()
 o.data.materials.clear()
 for p in o.data.polygons:p.use_smooth=True
 o.data.set_sharp_from_angle(angle=math.radians(38)) if hasattr(o.data,'set_sharp_from_angle') else None
 return o
def err(o,sel):
 rng=np.random.default_rng(1);w=A[sel];i=rng.choice(np.where(sel)[0],9000,p=w/w.sum());r=rng.random((9000,2));m=r.sum(1)>1;r[m]=1-r[m];q=P[i,0]+(P[i,1]-P[i,0])*r[:,:1]+(P[i,2]-P[i,0])*r[:,1:];t=BVHTree.FromPolygons([v.co[:] for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons]);d=np.array([t.find_nearest(x)[3] for x in q])*100;return 'mean %.2f p99 %.2f max %.1f cm'%(d.mean(),np.percentile(d,99),d.max())
puv=lambda s:U[s]
R={}
# medium
a=(K==-1)&vm&~inside&~cock;R['paint']=[mesh('F18F_Medium_Paint',a,12000,lambda s:U[s]),a];c=(K==-1)&cock&vm;R['cockpit']=[mesh('F18F_Medium_Cockpit',c,3600,lambda s:U[s]),c];g=(K>=0)&vm&~inside&~DR;R['plain']=[mesh('F18F_Medium_Plain',g,1500,puv),g];g=DR&~L3&(vm|vl);R['drawn']=[mesh('F18F_Medium_Drawn',g,1e9,puv,dist=2e-4),g];gl=glass;R['glass']=[mesh('F18F_Medium_Glass',gl,600,lambda s:U[s]),gl]
# light: one mesh, one atlas. Airframe map on top, palette in the bottom strip
V0=32/1024
def luv(s):
 u=np.where((K[s]==-1)[:,None,None],U[s]*[1,1-V0]+[0,V0],0);m=K[s]!=-1;k=np.where(K[s]==-2,NAMES.index('Canopy'),K[s]);q=np.stack([np.repeat(((k*32+16)/1024)[:,None],3,1),(2+28*np.clip(U[s][:,:,1],0,1))/1024],-1);u[m]=q[m];return u
a=(K==-1)&~cock&(vl|vm)&~inside;R['light_paint']=[mesh('L_paint',a,4350,luv),a];
c=(K==-1)&cock&vm;R['light_cockpit']=[mesh('L_cockpit',c,900,luv),c];R['light_glass']=[mesh('F18F_Light_Glass',glass,300,lambda s:U[s]),glass]
g=(K>=0)&vl&~inside&~DR;R['light_plain']=[mesh('L_plain',g,420,luv),g];g=DR&L3&(vm|vl);R['light_drawn']=[mesh('L_drawn',g,1e9,luv,dist=2e-4),g]
def worst(o,sel):
 t=BVHTree.FromPolygons([v.co[:] for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons]);f=np.where(sel)[0];d=np.array([t.find_nearest(x)[3] for x in P[f].mean(1)])*100;w={}
 for i in f[d>3]:w[T[i]]=w.get(T[i],0)+1
 return dict(sorted(w.items(),key=lambda q:-q[1])[:6])
print('light parts off by more than 3 cm',worst(*R['light_plain']),worst(*R['light_paint']))
for k,(o,s) in R.items():print(k,'from',int(s.sum()),'to',len(o.data.polygons),err(o,s))
# textures
def img(n):
 i=bpy.data.images[n+'.png'];a=np.empty(4096*4096*4,'f');i.pixels.foreach_get(a);return (np.clip(a.reshape(4096,4096,4)[::-1,:,:3],0,1)*255+.5).astype('u1')
b=img('basecolor');nn=img('normal');ro=img('roughness');me=img('metallic');rs=lambda x,w,h=None:cv2.resize(x,(w,h or w),interpolation=cv2.INTER_AREA)
cv2.imwrite(D+'base.jpg',rs(b,2048)[:,:,::-1],[1,93]);cv2.imwrite(D+'nrm.jpg',rs(nn,2048)[:,:,::-1],[1,93]);orm=np.dstack([np.full((4096,4096),255,'u1'),ro[:,:,0],me[:,:,0]]);cv2.imwrite(D+'orm.jpg',rs(orm,1024)[:,:,::-1],[1,92])
at=np.zeros((1024,1024,3),'u1');at[:992]=rs(b,1024,992);ao=np.zeros((1024,1024,3),'u1');ao[:992]=rs(orm,1024,992)
at[992:]=np.repeat(np.repeat(pb[::2,4::8],1,0),32,1);ao[992:]=np.repeat(np.repeat(po[::2,4::8],1,0),32,1)
cv2.imwrite(D+'light_base.png',at[:,:,::-1]);cv2.imwrite(D+'light_orm.png',ao[:,:,::-1])
def mat(n,base,orm=None,nrm=None,glass=False):
 m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;b=next(q for q in t.nodes if q.type=='BSDF_PRINCIPLED');m['License']='CC BY-NC-SA 4.0, airframe by bohmerang'
 def tx(f,c):
  q=t.nodes.new('ShaderNodeTexImage');q.image=bpy.data.images.load(D+f);q.image.colorspace_settings.name=c;q.image.pack();return q
 if glass:b.inputs['Base Color'].default_value=(.10,.085,.045,1);b.inputs['Alpha'].default_value=.38;b.inputs['Roughness'].default_value=.04;m.surface_render_method='BLENDED';return m
 t.links.new(tx(base,'sRGB').outputs[0],b.inputs['Base Color'])
 if orm:s=t.nodes.new('ShaderNodeSeparateColor');t.links.new(tx(orm,'Non-Color').outputs[0],s.inputs[0]);t.links.new(s.outputs[1],b.inputs['Roughness']);t.links.new(s.outputs[2],b.inputs['Metallic'])
 if nrm:q=t.nodes.new('ShaderNodeNormalMap');t.links.new(tx(nrm,'Non-Color').outputs[0],q.inputs[1]);t.links.new(q.outputs[0],b.inputs['Normal'])
 return m
def join(obs,name):
 with bpy.context.temp_override(active_object=obs[0],selected_editable_objects=obs,selected_objects=obs):bpy.ops.object.join()
 obs[0].name=obs[0].data.name=name;return obs[0]
mp=mat('F18F Paint','base.jpg','orm.jpg','nrm.jpg');mq=mat('F18F Plain','pal_base.png','pal_orm.png');mg=mat('F18F Glass',None,glass=True);ml=mat('F18F Light','light_base.png','light_orm.png')
for k,m in(('paint',mp),('cockpit',mp),('plain',mq),('drawn',mq),('glass',mg),('light_paint',ml),('light_cockpit',ml),('light_plain',ml),('light_drawn',ml),('light_glass',mg)):R[k][0].data.materials.append(m)
M=join([R['paint'][0],R['cockpit'][0]],'F18F_Medium_Paint');med=[M,join([R['plain'][0],R['drawn'][0]],'F18F_Medium_Plain'),R['glass'][0]];lit=join([R['light_paint'][0],R['light_cockpit'][0],R['light_plain'][0],R['light_drawn'][0]],'F18F_Light');lig=[lit,R['light_glass'][0]]
tri=lambda L:sum(len(p.vertices)-2 for o in L for p in o.data.polygons);print('MEDIUM',tri(med),'LIGHT',tri(lig))
for o in list(bpy.data.objects):
 if o not in med+lig:bpy.data.objects.remove(o)
for n,L in(('F18F-Medium',med),('F18F-Light',lig)):
 for o in bpy.data.objects:o.select_set(o in L)
 bpy.ops.export_scene.gltf(filepath=D+n+'-raw.glb',export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_image_format='AUTO')
for c in(bpy.data.materials,bpy.data.images,bpy.data.meshes,bpy.data.actions,bpy.data.texts):
 for q in list(c):
  if not q.users:c.remove(q)
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=D+'F18F-Parked.blend',compress=True)
