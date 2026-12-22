import bpy
sc=bpy.context.scene
for obj in sc.objects:
 assert obj.type=='MESH' and not obj.data.materials
 assert not obj.data.validate()
assert len(sc.objects)==1077
print('PASS', len(sc.collection.children),len(sc.objects),len(bpy.data.materials))
