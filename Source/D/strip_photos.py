"""Remove external camera background photos so a snapshot is self-contained. argv: in out"""
import bpy,sys
bpy.ops.wm.open_mainfile(filepath=sys.argv[-2],use_scripts=False)
for c in bpy.data.cameras:c.background_images.clear();c.show_background_images=False
for i in list(bpy.data.images):
 if i.source=='FILE' and not i.packed_file:bpy.data.images.remove(i)
assert not bpy.data.libraries and not [i for i in bpy.data.images if i.source=='FILE' and not i.packed_file]
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1],compress=True,copy=True);print('OK',sys.argv[-1])
