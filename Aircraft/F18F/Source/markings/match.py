"""Render the aircraft from the solved camera of each photo. Run: python match.py MODEL.blend OUT_DIR"""
import bpy,sys,os,numpy as np
from mathutils import Matrix,Vector
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from cams import cam
f,D=(os.path.abspath(p) for p in sys.argv[1:3]); H=os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.open_mainfile(filepath=f); sc=bpy.context.scene; O=bpy.data.objects
for n in('F18F','F18_Gear'): O[n].animation_data.action=None
sc.render.engine='CYCLES'; sc.cycles.samples=32; sc.cycles.use_denoising=True; sc.render.film_transparent=False; sc.view_settings.view_transform='AgX'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
l=bpy.data.lights.new('s','SUN'); s=bpy.data.objects.new('s',l); sc.collection.objects.link(s)
me=bpy.data.meshes.new('g'); me.from_pydata([(-400,-400,0),(400,-400,0),(400,400,0),(-400,400,0)],[],[(0,1,2,3)]); g=bpy.data.objects.new('g',me); sc.collection.objects.link(g); m=bpy.data.materials.new('g'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.045,.047,.05,1); me.materials.append(m)
for n,fold,sun,e,sky in(('port',1.,(.9,.1,2.2),2.2,(.30,.36,.45,1)),('stbd',0.,(.9,.1,.6),2.2,(.42,.52,.68,1))):
    x=np.load(f'{H}/{n}.npy'); C,R=cam(x); W,h=1341,895; c=bpy.data.cameras.new(n); o=bpy.data.objects.new(n,c); sc.collection.objects.link(o); M=np.eye(4); M[:3,:3]=(np.diag([1,-1,-1])@R).T; M[:3,3]=C; o.matrix_world=Matrix(M.tolist())
    c.sensor_width=36; c.lens=np.exp(x[6])/W*36; c.clip_end=2000; sc.camera=o; sc.render.resolution_x,sc.render.resolution_y=W,h; sc.render.resolution_percentage=100
    O['F18F']['wing_fold']=fold; O['F18F']['flaps']=0. if n=='port' else .9; g.hide_render=n=='stbd'; O['F18F'].update_tag(); bg.inputs[0].default_value=sky; s.rotation_euler=sun; l.energy=e; sc.frame_set(1)
    sc.render.image_settings.file_format='PNG'; sc.render.filepath=f'{D}/m_{n}.png'; bpy.ops.render.render(write_still=True)
