"""Full aircraft beside quick decimated stand-ins for the medium and light versions. Run: python preview.py OUT_DIR
The stand-ins only test triangle budgets. They are not the final versions: see Docs/Versions.md."""
import bpy,os,sys
from mathutils import Vector
D=os.path.abspath(sys.argv[1]); os.makedirs(D,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../Models/F18F-G04.blend')); sc=bpy.context.scene
R,G=bpy.data.objects['F18F'],bpy.data.objects['F18_Gear']
for r in(R,G):
    if r.animation_data: r.animation_data.action=None
R['wing_fold']=1.; G['main_compress']=G['nose_compress']=.8
for r in(R,G): r.update_tag()
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
IN=('Cockpit','Bay','HUD','CanopySeal','CanopyMirrors','CanopyActuator','CanopyRod','FoldHinge'); src=[o for o in bpy.data.objects if o.type=='MESH' and not o.name.endswith('_Ref')]
def version(name,x,skip,air,gear):
    col=bpy.data.collections.new(name); sc.collection.children.link(col); n=0
    for grp,t in((lambda k:k.startswith('F18F'),air),(lambda k:k.startswith('F18_'),gear)):
        obs=[]
        for o in src:
            if not grp(o.name) or any(k in o.name for k in skip): continue
            e=o.evaluated_get(dg); c=bpy.data.objects.new('x',bpy.data.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dg)); c.data.transform(e.matrix_world); col.objects.link(c); obs.append(c)
        with bpy.context.temp_override(active_object=obs[0],selected_editable_objects=obs,selected_objects=obs): bpy.ops.object.join()
        o=obs[0]; tri=sum(len(p.vertices)-2 for p in o.data.polygons); o.location.x=x[0]; o.location.y=x[1]
        w=o.modifiers.new('w','WELD'); w.merge_threshold=.0015; m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,t/tri); bpy.context.view_layer.update(); n+=sum(len(p.vertices)-2 for p in o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
    print(name,'triangles',n); return col
C=[version('Full',(0,0),(),1e9,1e9),version('Medium',(0,0),('Bay','CanopySeal','CanopyActuator','CanopyRod','HUD'),17000,11000),version('Light',(0,0),IN,4000,5000)]
for o in src: o.hide_render=True
sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=True; sc.cycles.max_bounces=4; sc.view_settings.view_transform='AgX'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.52,.60,.72,1)
l=bpy.data.lights.new('s','SUN'); l.energy=3.4; s=bpy.data.objects.new('s',l); sc.collection.objects.link(s); s.rotation_euler=(.7,.3,.5)
me=bpy.data.meshes.new('g'); me.from_pydata([(-300,-300,0),(300,-300,0),(300,300,0),(-300,300,0)],[],[(0,1,2,3)]); g=bpy.data.objects.new('g',me); sc.collection.objects.link(g); m=bpy.data.materials.new('g'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.10,.105,.11,1); me.materials.append(m)
cd=bpy.data.cameras.new('c'); c=bpy.data.objects.new('c',cd); sc.collection.objects.link(c); sc.camera=c; cd.sensor_fit='VERTICAL'; cd.angle=.6108652; d=Vector((.74,.60,.24)).normalized(); sc.render.image_settings.file_format='PNG'; sc.render.resolution_percentage=100
for i,col in enumerate(C):
    for q in C: q.hide_render=q is not col
    for tag,dist in(('near',18),('far',60)):
        c.location=Vector((1.5,0,1.9))+d*dist; c.rotation_euler=(Vector((1.5,0,1.9))-c.location).to_track_quat('-Z','Y').to_euler(); W=(960,640) if tag=='near' else (560,280); f=1080 if tag=='far' else 640
        cd.angle=.6108652 if tag=='near' else 2*__import__('math').atan(__import__('math').tan(.3054326)*280/1080); sc.render.resolution_x,sc.render.resolution_y=W; sc.render.filepath=f'{D}/{tag}{i}.png'; bpy.ops.render.render(write_still=True)
