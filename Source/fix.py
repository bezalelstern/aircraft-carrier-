import bpy,os
for o in bpy.context.scene.objects:
 if o.name.startswith('Lift • lower stiffener'):o.location.y=-21.82 if o.location.y<0 else 21.61
bpy.ops.wm.save_as_mainfile(filepath='/mnt/data/Ford-A05.blend',compress=True)
