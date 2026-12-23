import bpy,sys
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='../../Models/F18F-G03.blend'); sc=bpy.context.scene
sc.render.engine='CYCLES'; sc.cycles.samples=5; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3; sc.render.use_persistent_data=True; sc.render.resolution_x,sc.render.resolution_y=854,480; sc.view_settings.view_transform='AgX'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.36,.48,.66,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.7
l=bpy.data.lights.new('s','SUN'); l.energy=3; s=bpy.data.objects.new('s',l); sc.collection.objects.link(s); s.rotation_euler=(1.25,.1,.9)
c=bpy.data.cameras.new('c'); c.lens=34; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o; o.location=(12.2,6.6,-1.3); o.rotation_euler=(Vector((3.3,0,1.05))-o.location).to_track_quat('-Z','Y').to_euler()
sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=94
for f in range(int(sys.argv[1]),int(sys.argv[2]),4): sc.frame_set(f); sc.render.filepath=f"{__import__('os').getcwd()}/fr/{f:04d}.jpg"; bpy.ops.render.render(write_still=True)
