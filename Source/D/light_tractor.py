"""Light tractor for distant views: simple closed shapes built by hand, one 512 px colour map and one 512 px surface map.
It shares the origin, the wheel centres and the parked pose with the near version, so the two can be swapped in one frame.
usage: python light_tractor.py Tractor-Q01.blend Equipment.json TEXTURE_DIR OUT.glb   (adds the collection 'Light shape' to the blend file)
then pack_equipment.mjs OUT.glb Web/Ford-Equipment-Q01-light.glb"""
import bpy,bmesh,sys,json,math,numpy as np
from pathlib import Path
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0,str(Path(__file__).resolve().parent));import tractor as T
S,W,TOP,Kit=T.S,T.W,T.TOP,T.Kit
src,js,tex,out=sys.argv[1:5];SZ=512;J=json.load(open(js));bpy.ops.wm.open_mainfile(filepath=src);s=bpy.context.scene
for o in [o for o in s.objects if o.name.startswith('Light | ')]:bpy.data.objects.remove(o)
for blk in(bpy.data.collections,bpy.data.materials,bpy.data.meshes,bpy.data.images):
 for x in [x for x in blk if x.name.startswith(('Light shape','Tractor Light','Light | ','Tractor_Light'))]:blk.remove(x)
PARTS=['Body','Rear','Start','WheelF','WheelR','LoadA','LoadB'];k=Kit('web');A='a'
def prism(p,pts,ax,a,b,M=None):k.prism(p,A,pts,ax,a,b,0,M)
def box(p,x,y,z,M=None):prism(p,[(x[0],y[0]),(x[1],y[0]),(x[1],y[1]),(x[0],y[1])],2,*z,M)
def round_(p,o,d,prof,n):k.lathe(p,A,o,d,prof,2*n)       # the web kit halves the segment count
def bar(p,pts,r):                                        # three-sided bar
 P=[Vector(q) for q in pts];g=bmesh.new();R=[]
 for i,c in enumerate(P):
  t=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized();u=(Vector((0,1,0)) if abs(t.y)<.8 else Vector((0,0,1)));u=(u-t*u.dot(t)).normalized();v=t.cross(u);R.append([g.verts.new(c+(u*math.cos(q)+v*math.sin(q))*r*1.15) for q in(0,2.0944,4.18879)])
 for a,b in zip(R,R[1:]):
  for j in range(3):g.faces.new((a[j],a[(j+1)%3],b[(j+1)%3],b[j]))
 g.faces.new(R[0][::-1]);g.faces.new(R[-1]);k.put(p,A,g)
# ---- body: one hull with four wheel arches and the driver's place
hull=k.solid([(S(0),-.52),(S(0),.52),(S(.34),W),(S(3.12),W),(S(3.12),-W),(S(.34),-W)],2,.19,TOP+.014);cuts=[]
for sd in(-1,1):
 cuts.append(k.solid([(S(.24),.05),(S(.26),.44),(S(.46),.71),(S(1.06),.715),(S(1.25),.50),(S(1.25),.05)],1,*sorted((sd*.54,sd*1.2))))
 cuts.append(k.solid([(S(2.30),.05),(S(2.30),.49),(S(2.46),.715),(S(2.90),.715),(S(3.07),.52),(S(3.07),.05)],1,*sorted((sd*.54,sd*1.2))))
cuts.append(k.solid([(S(1.39),1.2),(S(1.46),.77),(S(1.37),.28),(S(2.22),.28),(S(2.22),.49),(S(2.31),.61),(S(2.31),1.2)],1,-.06,1.2))
k.put('Body',A,k.carve(hull,cuts))
prism('Body',[(S(2.205),.27),(S(1.76),.27),(S(1.76),.585),(S(2.10),.60),(S(2.155),1.055),(S(2.235),1.045)],1,.26,.74)                 # seat
prism('Body',[(S(1.36),.985),(S(1.41),.985),(S(1.50),.725),(S(1.40),.72)],1,.02,W-.06)                                              # dash
a=Vector((S(1.47),.48,.62));b=Vector((S(1.66),.48,.925));ax=(b-a).normalized();M=T.frame(b,ax,(0,1,0));bar('Body',[a,b],.022)
g=bmesh.new();N=8;R=[[g.verts.new(M@Vector(((.195+r)*math.cos(2*math.pi*i/N),(.195+r)*math.sin(2*math.pi*i/N),.02+z))) for r,z in((.017,0),(-.012,.014),(-.012,-.014))] for i in range(N)]
for i in range(N):
 for j in range(3):g.faces.new((R[i][j],R[(i+1)%N][j],R[(i+1)%N][(j+1)%3],R[i][(j+1)%3]))
k.put('Body',A,g)                                                                                                                     # steering wheel
round_('Body',(S(2.12),.05,.27),(0,0,1),[(0,.05),(.26,.05),(.33,0)],5);bar('Body',[(S(1.93),.085,.28),(S(1.86),.085,.80)],.022)     # extinguisher and levers
def hook(p,x,zc,d):
 X=lambda u:x+d*u;prism(p,[(X(-.01),zc-.085),(X(.02),zc-.085),(X(.205),zc-.045),(X(.205),zc+.045),(X(.10),zc+.085),(X(-.01),zc+.085)],1,-.06,.06)
hook('Body',S(0),.30,1);hook('Rear',S(3.12),.36,-1)
for sd in(-1,1):box('Rear',(S(3.165),S(3.115)),sorted((sd*.46,sd*.60)),(.26,.52))
# ---- start unit: box, hose coil, guard, exhaust, control box
w=.865;prism('Start',[(S(3.115),.235),(S(3.115),.977),(S(3.86),.977),(S(3.86),.52),(S(3.97),.50),(S(3.97),.235)],1,-w,w)
round_('Start',(S(3.853),.46,.735),(-1,0,0),[(0,.215),(.165,.215),(.165,0)],8)
for y in(.13,.80):bar('Start',[(S(3.86),y,.90),(S(4.05),y,.885),(S(4.05),y,.54),(S(3.95),y,.50)],.017)
bar('Start',[(S(4.055),.13,.80),(S(4.055),.80,.80)],.014)
round_('Start',(S(3.45),.42,.965),(0,0,1),[(0,.112),(.085,.108),(.085,0)],6);box('Start',(S(3.905),S(3.85)),(-.80,-.665),(.62,.88));hook('Start',S(3.97),.335,-1)
# ---- wheels: twelve sides and a dished rim, outer face toward +Y
for p,r in(('WheelF',T.RT),('WheelR',T.RR)):round_(p,(0,0,0),(0,1,0),[(-.146,0),(-.146,r+.004),(.115,r+.004),(.147,r-.03),(.142,.262),(.055,.205),(.055,0)],12)
# ---- loads: chocks and a chain pile
def chock(p,M):
 for y in(-.31,.31):prism(p,[(-.212,0),(-.205,.10),(-.16,.131),(.16,.131),(.205,.10),(.212,0)],1,y-.075,y+.075,M)
 box(p,(-.03,.03),(-.60,.42),(.045,.107),M)
z0=TOP+.014;tr=lambda s_,y,a:Matrix.Translation((S(s_),y,z0))@Matrix.Rotation(math.radians(a),4,'Z')
chock('LoadA',tr(1.05,-.30,6));chock('LoadB',tr(.46,.10,97));chock('LoadB',tr(2.76,-.25,-4));round_('LoadA',(S(2.76),.42,z0-.002),(0,0,1),[(0,.185),(.04,.165),(.064,0)],7)
# ---- one UV layout for all parts, then split again
me=bpy.data.meshes.new('Light | all');g=bmesh.new();lay=g.faces.layers.int.new('part')
for i,p in enumerate(PARTS):
 q=k.m[(p,A)];bmesh.ops.triangulate(q,faces=list(q.faces));t=bpy.data.meshes.new('t');q.to_mesh(t);n=len(g.faces);g.from_mesh(t);g.faces.ensure_lookup_table();bpy.data.meshes.remove(t);lay=g.faces.layers.int['part']
 for f in g.faces[n:]:f[lay]=i
g.to_mesh(me);g.free();o=bpy.data.objects.new('Light | all',me);s.collection.objects.link(o);me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(40))
bpy.ops.object.select_all(action='DESELECT') if bpy.context.view_layer.objects.active else None
bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=0,area_weight=0,correct_aspect=True);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=.006,shape_method='CONCAVE');bpy.ops.object.mode_set(mode='OBJECT')
OFF=dict(Body=(0,0,0),Rear=(0,0,0),Start=(0,8,0),WheelF=(0,14,1),WheelR=(3,14,1),LoadA=(0,20,0),LoadB=(0,26,0))
col=bpy.data.collections.new('Light shape');s.collection.children.link(col);mat=bpy.data.materials.new('Tractor Light');mat.use_nodes=True;L={}
for i,p in enumerate(PARTS):
 g=bmesh.new();g.from_mesh(me);la=g.faces.layers.int['part'];bmesh.ops.delete(g,geom=[f for f in g.faces if f[la]!=i],context='FACES')
 v=g.calc_volume(signed=True);op=sum(not e.is_manifold for e in g.edges);q=bpy.data.meshes.new('Light | '+p);g.to_mesh(q);g.free();q.attributes.remove(q.attributes['part']);q.materials.clear();q.materials.append(mat)
 w_=bpy.data.objects.new('Light | '+p,q);w_.location=OFF[p];col.objects.link(w_);L[p]=w_;print(p,len(q.polygons),'triangles','volume %.3f'%v,'open edges',op)
bpy.data.objects.remove(o)
# ---- bake from the near version, which already holds the painted detail
web=bpy.data.materials['Tractor Web'];t=web.node_tree;pr=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED');mo=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL');im={n.image.name:n for n in t.nodes if n.type=='TEX_IMAGE'}
em=t.nodes.new('ShaderNodeEmission');t.links.new(em.outputs[0],mo.inputs[0]);s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=32;B=s.render.bake;B.use_selected_to_active=True;B.cage_extrusion=.05;B.max_ray_distance=.20;B.margin=0;B.use_clear=False
near={p:s.objects['Web | '+p] for p in PARTS};N=mat.node_tree.nodes;Path(tex).mkdir(exist_ok=True,parents=True);F={}
hid={o:o.hide_render for o in s.objects}
from PIL import Image
for name,key,data in(('Tractor_Light_BaseColor','BaseColor',0),('Tractor_Light_ORM','ORM',1)):
 t.links.new(next(v for a_,v in im.items() if key in a_).outputs[0],em.inputs[0]);I=bpy.data.images.new(name,SZ,SZ,alpha=True);I.generated_color=(0,0,0,0);I.colorspace_settings.name='Non-Color' if data else 'sRGB';n=N.new('ShaderNodeTexImage');n.image=I;N.active=n
 for p in PARTS:
  for o in s.objects:o.hide_render=True;o.select_set(False)
  for q in([p,'Rear'] if p=='Body' else [p]):near[q].hide_render=False;near[q].select_set(True)
  L[p].hide_render=False;L[p].select_set(True);bpy.context.view_layer.objects.active=L[p];bpy.ops.object.bake(type='EMIT')
 a_=np.empty(SZ*SZ*4,'f');I.pixels.foreach_get(a_);a_=a_.reshape(SZ,SZ,4)[::-1].copy();c=a_[...,:3];m_=a_[...,3]>.6
 if key=='BaseColor':      # an unused 14 px square holds the chain colour
  f_=np.lib.stride_tricks.sliding_window_view(m_[::2,::2],(15,15)).any((2,3));y0,x0=(2*v+8 for v in np.argwhere(~f_)[0]);CU=Vector(((x0+7)/SZ,1-(y0+7)/SZ))
 c[y0:y0+14,x0:x0+14]=(1,T.MATS['Chain Steel'][1],T.MATS['Chain Steel'][2]) if data else [(12.92*q if q<=.0031308 else 1.055*q**(1/2.4)-.055) for q in T.MATS['Chain Steel'][0]];m_[y0:y0+14,x0:x0+14]=True
 for _ in range(16):
  cnt=np.zeros((SZ,SZ),'f');v=np.zeros_like(c)
  for d in((0,1),(0,-1),(1,0),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1)):q=np.roll(m_,d,(0,1));cnt+=q;v+=np.roll(c*m_[...,None],d,(0,1))
  e=~m_&(cnt>0);c[e]=v[e]/cnt[e][:,None];m_=m_|e
 c[~m_]=c[m_].mean(0);f=Path(tex)/(name+'.jpg');Image.fromarray((np.clip(c,0,1)*255+.5).astype('u1')).save(f,quality=93,subsampling=0);F[key]=f;N.remove(n);bpy.data.images.remove(I)
for o,h in hid.items():o.hide_render=h
for o in L.values():o.hide_render=False
t.links.new(pr.outputs[0],mo.inputs[0]);t.nodes.remove(em)
N.clear();lk=mat.node_tree.links.new;p_=N.new('ShaderNodeBsdfPrincipled');m_=N.new('ShaderNodeOutputMaterial');lk(p_.outputs[0],m_.inputs[0])
def img(f,d):
 i=bpy.data.images.load(str(f.resolve()));i.name=f.name;i.pack();i.filepath='//../Textures/'+f.name
 if d:i.colorspace_settings.name='Non-Color'
 n=N.new('ShaderNodeTexImage');n.image=i;return n
lk(img(F['BaseColor'],0).outputs[0],p_.inputs['Base Color']);sp=N.new('ShaderNodeSeparateColor');lk(img(F['ORM'],1).outputs[0],sp.inputs[0]);lk(sp.outputs[1],p_.inputs['Roughness']);lk(sp.outputs[2],p_.inputs['Metallic']);go=N.new('ShaderNodeGroup');go.node_tree=bpy.data.node_groups['glTF Material Output'];lk(sp.outputs[0],go.inputs[0])
bpy.context.view_layer.update()
# ---- how far does the visible surface of the near version lie from the light one?
def assembled(d,parts):
 V,P=[],[]
 for p,M in parts:
  q=d[p].data;b=len(V);V+=[M@v.co for v in q.vertices];P+=[[b+i for i in f.vertices] for f in q.polygons]
 return V,P
I4=Matrix.Identity(4);WH=[('Wheel'+n[0],Matrix.Translation(c)@Matrix.Rotation(0 if n[1]=='L' else math.pi,4,'Z')) for n,c in J['types']['tractor']['wheels'].items()]
rng=np.random.default_rng(1);D=[Vector((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e))) for e in(.05,.35,.8) for a in np.linspace(0,2*math.pi,12,endpoint=False)]+[Vector((0,0,1))]
for lab,ps in(('tractor',['Body','Rear']),('tractor with start unit',['Body','Start'])):
 pp=[(p,I4) for p in ps]+WH;V,P=assembled(near,pp);V2,P2=assembled(L,pp);b1=BVHTree.FromPolygons(V,P);b2=BVHTree.FromPolygons(V2,P2);tri=[(f[0],f[i],f[i+1]) for f in P for i in range(1,len(f)-1)];X=np.array([[V[i] for i in f] for f in tri]);n=np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]);ar=np.linalg.norm(n,axis=1)+1e-12;n/=ar[:,None];E=[]
 for i in rng.choice(len(X),30000,p=ar/ar.sum()):
  u,v=rng.random(2)
  if u+v>1:u,v=1-u,1-v
  q=Vector(X[i,0]+u*(X[i,1]-X[i,0])+v*(X[i,2]-X[i,0]));m=Vector(n[i])
  if any(d.dot(m)>.05 and b1.ray_cast(q+m*.002,d)[0] is None for d in D):E.append(b2.find_nearest(q)[3])
 E=np.array(E)*100;print(lab,'| light triangles',len(P2),'| near',len(tri),'| visible samples',len(E),'| mean %.2f cm, 95%% %.1f cm, 99%% %.1f cm, max %.1f cm'%(E.mean(),*np.percentile(E,(95,99)),E.max()))
bpy.ops.wm.save_as_mainfile(filepath=str(Path(src).resolve()),compress=True)
# ---- web file: one node per tractor. Each uses the shared parts and has its own chains
ME={p:o.data for p,o in L.items()}
for o in list(s.objects):bpy.data.objects.remove(o)
def node(n,q,par,M=I4):o=bpy.data.objects.new(n,q);s.collection.objects.link(o);o.parent=par;o.matrix_local=M;return o
for p,q in ME.items():q.name='Tractor_Light_'+p
top=node('CVN78_Equipment_Light',None,None);rep={}
for i,q in J['items'].items():
 M=Matrix.Translation((q['x'],q['y'],20))@Matrix.Rotation(math.radians(q['heading']),4,'Z');r=node(f'Tractor_{i}_Light',None,top,M);c=0
 for p in ['Body','Start' if q['type']=='tractor_start' else 'Rear']+([q['load']] if q['load'] else []):node(f'{i}_L_{p}',ME[p],r);c+=len(ME[p].polygons)
 for n,x in J['types']['tractor']['wheels'].items():
  p='Wheel'+n[0];node(f'{i}_L_Wheel_{n}',ME[p],r,Matrix.Translation(x)@Matrix.Rotation((math.radians(q['steer']) if n[0]=='F' else 0)+(0 if n[1]=='L' else math.pi),4,'Z'));c+=len(ME[p].polygons)
 k.m={}
 for a,b in q['chains']:
  a,b=Vector(a),Vector(b);bar('c',[a,(a+b)/2+Vector((0,0,-.045)),b],.016)
 g=k.m[('c',A)];bmesh.ops.triangulate(g,faces=list(g.faces));h=bpy.data.meshes.new(f'{i}_L_Chains');g.to_mesh(h);h.transform(M.inverted());h.shade_smooth();u=h.uv_layers.new(name='UVMap')
 for d in u.data:d.uv=CU
 h.materials.append(mat);node(f'{i}_L_Chains',h,r);rep[i]=c+len(h.polygons)
print('per parked tractor with load and chains',rep,'total',sum(rep.values()))
bpy.ops.export_scene.gltf(filepath=str(Path(out).resolve()),export_format='GLB',export_yup=True,export_apply=False,export_image_format='WEBP',export_image_quality=88,export_extras=True,export_tangents=False,export_cameras=False,export_lights=False,export_animations=False)
