"""Ready made gear, intake and exhaust for each level of detail, painted with the palette. Used by web/export_f18.py and versions/versions.py."""
import bpy,os,sys,numpy as np
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H);import shade,parts
def world(o):M=np.array(o.matrix_world);v=np.array([q.co[:] for q in o.data.vertices]);return v@M[:3,:3].T+M[:3,3],[p.vertices[:] for p in o.data.polygons]
def swap(l,GD,O):
    """put the gear of level l on the objects that are already in the scene. Works in any pose, the parts are rigid"""
    names=[o.name for o in O if o.type=='MESH' and o.name.startswith('F18_') and o.name!='F18_NLG_IdStrobe']
    with bpy.data.libraries.load(f'{GD}/gear{l}.blend') as(a,b):b.objects=[n for n in a.objects if n in names]
    new={o.name.split('.')[0]:o for o in b.objects};assert len(new)==len(names)
    for n in names:O[n].data=new[n].data;bpy.data.objects.remove(new[n])
    bpy.context.view_layer.update();T=shade.tree([world(O[n]) for n in names]+[world(o) for o in O if o.type=='MESH' and (o.name=='F18F_Airframe' or o.name.startswith(('F18F_Door','F18F_Bay')))])
    for n in names:shade.paint(O[n],[m.name.split('.')[0] for m in O[n].data.materials],T,O[n].matrix_world)
    return names
def static(name,geo,wear,O,mat=None):
    """replace the mesh of an object that sits still on the airframe"""
    v,f,m,mn=geo;v,f,m=parts.both(v,f,m);me=bpy.data.meshes.new(name);me.from_pydata(v.tolist(),[],f)
    for x in mn:me.materials.append(bpy.data.materials.new('tmp_'+x))
    me.polygons.foreach_set('material_index',m);o=O[name];M=o.matrix_world.inverted();me.transform(M);o.data=me;me.shade_smooth();me.set_sharp_from_angle(angle=.7);shade.paint(o,mn,None,o.matrix_world,wear,mat)
def engine(l,O):
    air=shade.tree([world(O['F18F_Airframe'])]);static('F18F_Intake',parts.intake(air,l),parts.intake_wear,O)
    if l>1:
        O['F18F_Nozzle'].shape_key_clear();static('F18F_Exhaust',parts.exhaust(l),parts.exhaust_wear,O);static('F18F_Nozzle',parts.nozzle(l),parts.nozzle_wear,O)
def flatten(O):
    """plain painted parts that are not gear, such as bays and hinges, move to the same palette. One material less per part"""
    n=0
    for o in O:
        if o.type!='MESH' or not o.data.materials or o.data.shape_keys:continue
        k=[m.name if m else '' for m in o.data.materials]
        if all(x in shade.PAL for x in k) and not any(x in('F18_Liner','F18_Flameholder','F18_Turbine') for x in k):shade.paint(o,k,None,o.matrix_world,lambda P:np.full(len(P),.62));n+=1
    return n
