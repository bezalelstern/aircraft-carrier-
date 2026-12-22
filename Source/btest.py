import bpy,bmesh,numpy as np,json
from mathutils import Vector
s=bpy.context.scene
bad=[];bounds=[];check={};orig={}
for o in s.objects:
 assert o.type=='MESH' and not o.data.materials
 if o.data.validate():bad.append((o.name,'invalid'))
 c=int(o.users_collection[0].name[:2])
 if c<10:orig[o.name]=[len(o.data.vertices),len(o.data.polygons),[list(v) for v in o.matrix_world]]
 bm=bmesh.new();bm.from_mesh(o.data)
 errors=sum(not e.is_manifold or not e.is_contiguous for e in bm.edges)
 if errors:bad.append((o.name,'nonmanifold',errors))
 if bm.calc_volume(signed=True)<=0:bad.append((o.name,'volume'))
 small=sum(f.calc_area()<1e-9 for f in bm.faces)
 if small:bad.append((o.name,'small',small))
 bm.free()
 bounds.extend([list(o.matrix_world@Vector(v))for v in o.bound_box])
 if c in (10,11,12,13,14,17):
  check[o.name]=[list((o.matrix_world@v.co)[:2]) for v in o.data.vertices]
print('BAD',bad[:25],len(bad))
print('base',len(orig),'total',len(s.objects),'materials',len(bpy.data.materials),'counts',[(c.name,len(c.objects)) for c in s.collection.children])
print(np.min(bounds,axis=0),np.max(bounds,axis=0),np.ptp(bounds,axis=0))
json.dump(check,open('/tmp/bcheck.json','w'))
bpy.ops.wm.open_mainfile(filepath='/mnt/data/Ford-A08.blend')
assert all(orig[o.name]==[len(o.data.vertices),len(o.data.polygons),[list(v) for v in o.matrix_world]] for o in bpy.context.scene.objects)
print('All A08 names, counts and transforms preserved')
