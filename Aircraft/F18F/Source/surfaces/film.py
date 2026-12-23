import bpy,sys
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='../../Models/F18F-G04.blend'); sc=bpy.context.scene
sc.render.engine='CYCLES'; sc.cycles.samples=6; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3; sc.render.use_persistent_data=True; sc.render.resolution_x,sc.render.resolution_y=960,540; sc.view_settings.view_transform='AgX'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.52,.60,.72,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.0
l=bpy.data.lights.new('s','SUN'); l.energy=3; l.angle=.03; s=bpy.data.objects.new('s',l); sc.collection.objects.link(s); s.rotation_euler=(.75,.35,.5)
me=bpy.data.meshes.new('g'); me.from_pydata([(-300,-300,0),(300,-300,0),(300,300,0),(-300,300,0)],[],[(0,1,2,3)]); g=bpy.data.objects.new('g',me); sc.collection.objects.link(g); m=bpy.data.materials.new('g'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.09,.095,.10,1); b.inputs['Roughness'].default_value=.85; me.materials.append(m)
c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o
def cam(f):
    if f<=522: a,t,L=(16.5,11.5,5.0),(2.3,.3,2.3),32
    elif f<688: a,t,L=(-13.5,10,5.2),(-1.6,.4,2.2),36
    else: a,t,L=(-11.5,5.5,2.2),(-4.2,0,1.6),44
    o.location=a; c.lens=L; o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=94
for f in eval(sys.argv[1]): sc.frame_set(f); cam(f); sc.render.filepath=f"{__import__('os').getcwd()}/fr/{f:04d}.jpg"; bpy.ops.render.render(write_still=True)
