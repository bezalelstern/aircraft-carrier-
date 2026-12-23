"""Renders views as JPEG. Run: python shot.py FILE.blend '[{"o":out,"c":camera,"t":target,"l":lens,"q":{F18F properties},"p":{F18_Gear properties},"sun":1,"ev":0,"r":[w,h]}]'"""
import bpy,sys,math,json
from mathutils import Vector
f,spec=sys.argv[1],json.loads(sys.argv[2])
bpy.ops.wm.open_mainfile(filepath=f); sc=bpy.context.scene; r=bpy.data.objects['F18_Gear']
if r.animation_data: r.animation_data.action=None
if bpy.data.objects['F18F'].animation_data: bpy.data.objects['F18F'].animation_data.action=None
sc.render.engine='CYCLES'; sc.cycles.samples=14; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5; sc.cycles.volume_bounces=0; sc.cycles.volume_max_steps=96; sc.cycles.volume_step_rate=1.5; sc.render.use_persistent_data=True; sc.view_settings.view_transform='AgX'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.6,.68,.8,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.6
l=bpy.data.lights.new('s','SUN'); l.energy=2.8; l.angle=.05; s=bpy.data.objects.new('s',l); sc.collection.objects.link(s); s.rotation_euler=(.85,.25,.5)
me=bpy.data.meshes.new('g'); me.from_pydata([(-60,-60,0),(60,-60,0),(60,60,0),(-60,60,0)],[],[(0,1,2,3)]); g=bpy.data.objects.new('g',me); sc.collection.objects.link(g)
m=bpy.data.materials.new('g'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.13,.135,.14,1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.85; me.materials.append(m)
c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o
sc.render.image_settings.file_format='JPEG'
for v in spec:
    for k,x in dict(gear=0,main_compress=.8,nose_compress=.8,launch_bar=0,steer=0).items(): r[k]=float(v.get('p',{}).get(k,x))
    q=bpy.data.objects['F18F']
    for k in('wing_fold','flaps','pitch','roll','rudder','canopy','hook','nozzle','ab','light_position','light_formation','light_strobe','light_taxi','light_id','light_fast','light_onspeed','light_slow'): q[k]=float(v.get('q',{}).get(k,0))
    q.update_tag(); r.update_tag(); bpy.context.view_layer.update()
    k=v.get('sun',1); w.node_tree.nodes['Background'].inputs[1].default_value=1.6*k; l.energy=2.8*k; sc.view_settings.exposure=v.get('ev',0)
    g.hide_render=not v.get('floor',1); g.location.z=v.get('gz',0)
    for ob in bpy.data.objects:
        if ob.name.startswith('F18F_') and ob.type=='MESH' and not ob.name.endswith('_Ref'): ob.hide_render=bool(v.get('bare',0))
    c.lens=v.get('l',50); o.location=v['c']; o.rotation_euler=(Vector(v['t'])-Vector(v['c'])).to_track_quat('-Z','Y').to_euler(); sc.render.resolution_x,sc.render.resolution_y=v.get('r',[900,600]); sc.render.filepath=v['o']; bpy.ops.render.render(write_still=True)
