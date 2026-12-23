"""Assign persistent tl_id / tl_replaces properties to the objects a development round added.

usage: tag_ids.py ROUND PARENT.blend ROUND.blend OUT.blend
PARENT must be the tagged snapshot of the previous round (C08 needs no tags).
Objects that also exist in the parent keep their key. New meshes get 'ROUND:name'.
tl_replaces is set when a round archives an original under a new name and reuses its name,
or when a retired part with the same base name lies within 3 m of the new part."""
import bpy,sys,re,hashlib,numpy as np
from collections import defaultdict
rnd,parent,src,out=sys.argv[-4:]
HID={}
def load(p):
 bpy.ops.wm.open_mainfile(filepath=p,use_scripts=False)
 s=bpy.context.scene;HID.clear();shown=set()
 def walk(c):
  if not c.hide_render:
   shown.update(o.name for o in c.objects)
   for k in c.children:walk(k)
 walk(s.collection)
 for o in s.objects:HID[o.name]=o.hide_render or o.name not in shown
 return [o for o in s.objects if o.type=='MESH']
def key(o):return str(o.get('tl_id','name:'+o.name))
def center(o):
 n=len(o.data.vertices);a=np.empty(n*3,'f');o.data.vertices.foreach_get('co',a);m=np.array(o.matrix_world);a=a.reshape(-1,3)@m[:3,:3].T+m[:3,3];return (a.min(0)+a.max(0))/2
def sig(o):
 m=o.data;h=hashlib.sha256()
 for q,f,n,t in [(m.vertices,'co',3,'f'),(m.loops,'vertex_index',1,'i'),(m.polygons,'loop_total',1,'i')]:
  a=np.empty(len(q)*n,dtype=t);q.foreach_get(f,a);h.update(a.tobytes())
 h.update(np.round(np.array(o.matrix_world),5).tobytes()+str(tuple(o.color)).encode()+bytes([HID[o.name]]));return h.hexdigest()
P={o.name:(key(o),HID[o.name],center(o),'tl_id' in o) for o in load(parent)}
M=load(src);before={o.name:sig(o) for o in M};now={o.name:o for o in M};CEN={n:center(o) for n,o in now.items()}
base=lambda n:re.sub(r'\.\d{3}$','',n)
renamed={n[6:] for n in now if n.startswith('C08 | ') and n not in P and n[6:] in P} if rnd=='D04' else set()
fresh=[]
for n,o in now.items():
 for k in ('tl_id','tl_replaces'):
  if k in o:del o[k]
 if n not in P and n.startswith('C08 | ') and n[6:] in renamed:o['tl_id']=P[n[6:]][0];continue
 if n in P and n not in renamed:
  if P[n][3]:o['tl_id']=P[n][0]
  continue
 o['tl_id']=rnd+':'+n
 if n in P:o['tl_replaces']=P[n][0]
 elif not HID[n]:fresh.append(n)
B=defaultdict(list)
for n,v in P.items():
 if not v[1] and HID.get(n):B[base(n)].append(n)
a=set();b=set()
for d,x,y in sorted((float(np.linalg.norm(CEN[x]-P[y][2])),x,y) for x in fresh for y in B[base(x)]):
 if d<3 and x not in a and y not in b:a.add(x);b.add(y);now[x]['tl_replaces']=P[y][0]
ids=[key(o) for o in M];assert len(ids)==len(set(ids)),'duplicate ids'
ext=[i.filepath for i in bpy.data.images if i.source=='FILE' and not i.packed_file]+[l.filepath for l in bpy.data.libraries]
bpy.ops.wm.save_as_mainfile(filepath=out,compress=True,copy=True)
M=load(out);assert before=={o.name:sig(o) for o in M},'geometry changed while tagging'
new=[o for o in M if str(o.get('tl_id','')).startswith(rnd+':')]
print('TAG',rnd,'meshes',len(M),'new ids',len(new),'visible new',len(fresh)+len(renamed),'replaces',sum('tl_replaces' in o for o in new),'external',ext,flush=True)
