"""Bake the full tractor onto the light web shape. One 2048 px texture set for the tractor, start unit, wheels and loads.
usage: python bake_tractor.py OUT.blend TEXTURE_DIR [size]   (Blender 4.3 as a Python module, Cycles on the CPU, about 10 minutes)"""
import bpy,bmesh,sys,math,time,numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
sys.path.insert(0,str(Path(__file__).resolve().parent));import tractor as T
out,tex=sys.argv[1:3];SZ=int(sys.argv[3]) if len(sys.argv)>3 else 2048
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
hi=T.build('full');lo=T.build('web');PARTS=['Body','Rear','Start','WheelF','WheelR','LoadA','LoadB']
OFF=dict(Body=(0,0,0),Rear=(0,0,0),Start=(0,8,0),WheelF=(0,14,1),WheelR=(3,14,1),LoadA=(0,20,0),LoadB=(0,26,0))
def coll(n):c=bpy.data.collections.new(n);s.collection.children.link(c);return c
CH,CL=coll('Full detail'),coll('Web shape');H={p:[] for p in PARTS}
for (p,m),b in hi.m.items():
 me=T.to_mesh(b,f'{p} | {m}');me.materials.append(T.material(m));o=bpy.data.objects.new(f'{p} | {m}',me);o.location=OFF[p];CH.objects.link(o);H[p].append(o)
ctx=coll('Context')      # wheels in place, so the arches get their shade
for p,x,z in(('WheelF',T.XF,T.RT),('WheelR',T.XR,T.RR)):
 for sd in(-1,1):
  for q in H[p]:o=bpy.data.objects.new('ctx',q.data);o.matrix_world=Matrix.Translation((x,sd*T.YW,z))@Matrix.Rotation(0 if sd>0 else math.pi,4,'Z');ctx.objects.link(o)
# one joined mesh for the UV layout, split again afterwards
g=bmesh.new();lay=g.faces.layers.int.new('part')
for (p,m),b in lo.m.items():
 n=len(g.faces);me=bpy.data.meshes.new('t');bmesh.ops.triangulate(b,faces=list(b.faces));b.to_mesh(me);g.from_mesh(me);g.faces.ensure_lookup_table()
 lay=g.faces.layers.int['part']
 for f in g.faces[n:]:f[lay]=PARTS.index(p)
me=bpy.data.meshes.new('web');g.to_mesh(me);g.free();o=bpy.data.objects.new('web',me);CL.objects.link(o);me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(32))
bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0,area_weight=0,correct_aspect=True);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=.0025,shape_method='CONCAVE');bpy.ops.object.mode_set(mode='OBJECT')
uv=np.empty(len(me.loops)*2,'f');me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,3,2);A=abs(np.cross(uv[:,1]-uv[:,0],uv[:,2]-uv[:,0])).sum()/2;print('uv use %.0f%%'%(A*100),'tris',len(me.polygons))
web=bpy.data.materials.new('Tractor Web');web.use_nodes=True;me.materials.clear();me.materials.append(web)
part=np.empty(len(me.polygons),'i');me.attributes['part'].data.foreach_get('value',part);L={}
for i,p in enumerate(PARTS):
 g=bmesh.new();g.from_mesh(me);la=g.faces.layers.int['part'];bmesh.ops.delete(g,geom=[f for f in g.faces if f[la]!=i],context='FACES');q=bpy.data.meshes.new('Web | '+p);g.to_mesh(q);g.free();q.materials.append(web);q.attributes.remove(q.attributes['part']);w=bpy.data.objects.new('Web | '+p,q);w.location=OFF[p];CL.objects.link(w);L[p]=w
bpy.data.objects.remove(o)
s.render.engine='CYCLES';s.cycles.device='CPU';b=s.render.bake;b.use_selected_to_active=True;b.cage_extrusion=.012;b.max_ray_distance=.09;b.margin=0;b.use_clear=False
N=web.node_tree.nodes;IM={}
def emit(kind):
 """send base colour or roughness and metallic of every full material to emission"""
 for m in bpy.data.materials:
  if m is web or not m.use_nodes or not m.name in T.MATS:continue
  t=m.node_tree;pr=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED');mo=next(x for x in t.nodes if x.type=='OUTPUT_MATERIAL');e=t.nodes.get('bake') or t.nodes.new('ShaderNodeEmission');e.name='bake'
  if kind=='off':t.links.new(pr.outputs[0],mo.inputs[0]);continue
  if kind=='color':t.links.new(pr.inputs['Base Color'].links[0].from_socket,e.inputs[0])
  else:
   c=t.nodes.get('orm') or t.nodes.new('ShaderNodeCombineColor');c.name='orm';c.inputs[0].default_value=0;c.inputs[2].default_value=T.MATS[m.name][2];t.links.new(pr.inputs['Roughness'].links[0].from_socket,c.inputs[1]);t.links.new(c.outputs[0],e.inputs[0])
  t.links.new(e.outputs[0],mo.inputs[0])
def bake(name,typ,smp,data,only=None):
 im=bpy.data.images.new(name,SZ,SZ,alpha=True,float_buffer=False);im.generated_color=(0,0,0,0);im.colorspace_settings.name='Non-Color' if data else 'sRGB'
 n=N.new('ShaderNodeTexImage');n.image=im;n.name=name;N.active=n;s.cycles.samples=smp;t=time.time()
 for p in PARTS:
  bpy.ops.object.select_all(action='DESELECT')
  for q in H[p]:q.select_set(True)
  L[p].select_set(True);bpy.context.view_layer.objects.active=L[p]
  for w in L.values():w.hide_render=w is not L[p]
  bpy.ops.object.bake(type=typ)
 print(name,round(time.time()-t),'s',flush=True);IM[name]=im;return im
emit('color');bake('Tractor_BaseColor','EMIT',8,False);emit('orm');bake('rm','EMIT',4,True);emit('off');bake('Tractor_Normal','NORMAL',4,True);s.world=bpy.data.worlds.new('w');s.world.light_settings.distance=.6;bake('ao','AO',24,True)
from PIL import Image,ImageFilter
def arr(im):
 """pixels top row first, with colour spread 12 px into the unused space between islands"""
 a=np.empty(SZ*SZ*4,'f');im.pixels.foreach_get(a);a=a.reshape(SZ,SZ,4)[::-1].copy();c=a[...,:3];k=a[...,3]>.5
 for _ in range(12):
  n=np.zeros((SZ,SZ),'f');v=np.zeros_like(c)
  for dy,dx in((0,1),(0,-1),(1,0),(-1,0),(1,1),(-1,-1),(1,-1),(-1,1)):q=np.roll(k,(dy,dx),(0,1));n+=q;v+=np.roll(c*k[...,None],(dy,dx),(0,1))
  e=~k&(n>0);c[e]=v[e]/n[e][:,None];k=k|e
 c[~k]=(.5,.5,1) if 'Normal' in im.name else c[k].mean(0);return c
ao=np.clip(arr(IM['ao']).mean(2),0,1);a8=Image.fromarray((ao*255).astype('u1')).filter(ImageFilter.MedianFilter(3));ao=np.asarray(a8)/255.
rm=arr(IM['rm']);orm=np.dstack((ao,rm[...,1],rm[...,2]));Path(tex).mkdir(exist_ok=True,parents=True)
sv=lambda a,n,q:Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1')).save(Path(tex)/n,quality=q,subsampling=0)
sv(arr(IM['Tractor_BaseColor']),'Tractor_BaseColor.jpg',92);sv(orm,'Tractor_ORM.jpg',90);sv(arr(IM['Tractor_Normal']),'Tractor_Normal.jpg',93)
# final web material from the three files
N.clear();lk=web.node_tree.links.new;p=N.new('ShaderNodeBsdfPrincipled');m_=N.new('ShaderNodeOutputMaterial');lk(p.outputs[0],m_.inputs[0])
def img(f,d):
 i=bpy.data.images.load(str((Path(tex)/f).resolve()));i.name=f;i.pack();i.filepath='//../Textures/'+f
 if d:i.colorspace_settings.name='Non-Color'
 n=N.new('ShaderNodeTexImage');n.image=i;return n
lk(img('Tractor_BaseColor.jpg',0).outputs[0],p.inputs['Base Color']);sp=N.new('ShaderNodeSeparateColor');lk(img('Tractor_ORM.jpg',1).outputs[0],sp.inputs[0]);lk(sp.outputs[1],p.inputs['Roughness']);lk(sp.outputs[2],p.inputs['Metallic']);nm=N.new('ShaderNodeNormalMap');lk(img('Tractor_Normal.jpg',1).outputs[0],nm.inputs['Color']);lk(nm.outputs[0],p.inputs['Normal'])
gr=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree');gr.interface.new_socket('Occlusion',in_out='INPUT',socket_type='NodeSocketFloat');gr.nodes.new('NodeGroupInput');go=N.new('ShaderNodeGroup');go.node_tree=gr;lk(sp.outputs[0],go.inputs[0])
for im in list(IM.values()):bpy.data.images.remove(im)
for o in list(ctx.objects):bpy.data.objects.remove(o)
bpy.data.collections.remove(ctx)
for w in L.values():w.hide_render=False;w.data.update()
bpy.ops.wm.save_as_mainfile(filepath=str(Path(out).resolve()),compress=True);print('saved',out)
