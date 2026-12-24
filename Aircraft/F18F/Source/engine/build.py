"""Round G07: heavier landing gear with worn paint, intake with fan, lighter exhaust interior and dimmer lights, on F18F-G06.blend.
Run: python build.py OUT.blend GEAR_DIR. Writes GEAR_DIR/gear0.blend to gear3.blend with gear/build.py if they are missing."""
import bpy,json,os,subprocess,sys,numpy as np
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H);import shade,parts
OUT,GD=[os.path.abspath(p) for p in sys.argv[1:3]];os.makedirs(GD,exist_ok=True)
for l in range(4):
    if not os.path.exists(f'{GD}/gear{l}.blend'):subprocess.run([sys.executable,H+'/../gear/build.py',f'{GD}/gear{l}.blend'],check=True,env=dict(os.environ,F18_GEAR='G07',F18_LOD=str(l)))
bpy.ops.wm.open_mainfile(filepath=H+'/../../Models/F18F-G06.blend',use_scripts=False);O=bpy.data.objects;R,G=O['F18F'],O['F18_Gear'];act={r:r.animation_data.action for r in(R,G)}
for r in(R,G):r.animation_data.action=None
keep={k:G[k] for k in G.keys() if isinstance(G[k],float)}
for k in keep:G[k]={'main_compress':.8,'nose_compress':.8}.get(k,0.) if k not in('parked_wheelbase_m','track_m') else G[k]
G.update_tag();bpy.context.view_layer.update()
names=[o.name for o in O if o.type=='MESH' and o.name.startswith('F18_') and o.name!='F18_NLG_IdStrobe']
with bpy.data.libraries.load(GD+'/gear0.blend') as(a,b):b.objects=[n for n in a.objects if n in names]
new={o.name.split('.')[0]:o for o in b.objects};assert sorted(new)==sorted(names),set(names)^set(new)
def world(o):M=np.array(o.matrix_world);v=np.array([q.co[:] for q in o.data.vertices]);return v@M[:3,:3].T+M[:3,3],[p.vertices[:] for p in o.data.polygons]
for n in names:
    old=O[n].data;O[n].data=new[n].data;O[n].data.name=n;bpy.data.objects.remove(new[n])
    if not old.users:bpy.data.meshes.remove(old)
bpy.context.view_layer.update();T=shade.tree([world(O[n]) for n in names]+[world(o) for o in O if o.type=='MESH' and (o.name=='F18F_Airframe' or o.name.startswith(('F18F_Door','F18F_Bay')))])
for n in names:shade.paint(O[n],[m.name.split('.')[0] for m in O[n].data.materials],T,O[n].matrix_world)
print('gear painted')
# ---- intake
air=shade.tree([world(O['F18F_Airframe'])]);v,f,m,mn=parts.intake(air,0);v,f,m=parts.both(v,f,m);me=bpy.data.meshes.new('F18F_Intake');me.from_pydata(v.tolist(),[],f)
for x in mn:me.materials.append(bpy.data.materials.new(x))
me.polygons.foreach_set('material_index',m);o=bpy.data.objects.new('F18F_Intake',me);O['F18F_Airframe'].users_collection[0].objects.link(o);o.parent=R;me.shade_smooth();me.set_sharp_from_angle(angle=.7);shade.paint(o,mn,None,o.matrix_world,parts.intake_wear,shade.material('F18_InletPaint',.16))
for x in mn:bpy.data.materials.remove(bpy.data.materials[x]) if x in bpy.data.materials else None
# ---- exhaust colours
for n,c in(('F18_Liner',(.50,.455,.38)),('F18_Flameholder',(.62,.58,.50)),('F18_Turbine',(.24,.21,.175))):bpy.data.materials[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*c,1)
# ---- lights: the two wing tip lights stay strong, everything else is about a quarter of G06. k is the share used by the web pages
L=json.loads(R['lamps']);WEAK=dict(formation=.30,position=.22,strobe=.35,taxi=.35,id=.30,fast=.45,onspeed=.45,slow=.45);tip={s:max((l for l in L if l['object']=='F18F_Light_PositionWing_'+s),key=lambda l:(abs(l['p'][1])>6.2)*(1+l['n'][2])) for s in'LR'}
for l in L:l['k']=1. if any(l is t for t in tip.values()) else WEAK[l['group']]
R['lamps']=json.dumps(L);print('strong lights',[(l['object'],l['p']) for l in L if l['k']==1])
def scale(mat,s):
    for d in mat.node_tree.animation_data.drivers:d.driver.expression=f'({d.driver.expression})*{s}'
for n,k in(('Formation','formation'),('PositionWhite','position'),('Strobe','strobe'),('Taxi','taxi'),('DayId','id'),('ApproachRed','fast'),('ApproachAmber','onspeed'),('ApproachGreen','slow')):scale(bpy.data.materials['F18_Lamp'+n],WEAK[k])
for s,n in(('L','PositionRed'),('R','PositionGreen')):
    w=bpy.data.materials['F18_Lamp'+n];d=w.copy();d.name='F18_Lamp'+n+'Dim';scale(d,WEAK['position'])
    if not d.node_tree.animation_data.drivers[0].driver.variables:raise SystemExit('driver lost')
    O['F18F_Light_PositionLex_'+s].data.materials[0]=d;q=O['F18F_Light_PositionWing_'+s];M=q.matrix_world;c=np.array(tip[s]['p']);pc=np.array([(M@p.center)[:] for p in q.data.polygons]);nn=np.array([(M.to_3x3()@p.normal)[2] for p in q.data.polygons])
    far=(np.linalg.norm(pc-c,axis=1)>.16)|(nn*tip[s]['n'][2]<0);
    dim=q.copy();dim.data=q.data.copy();dim.name=dim.data.name='F18F_Light_PositionWingDim_'+s;q.users_collection[0].objects.link(dim);dim.data.materials[0]=d
    for ob,drop in((q,far),(dim,~far)):
        import bmesh;bm=bmesh.new();bm.from_mesh(ob.data);bm.faces.ensure_lookup_table();bmesh.ops.delete(bm,geom=[bm.faces[i] for i in np.flatnonzero(drop)],context='FACES');bm.to_mesh(ob.data);bm.free()
    for l in L:
        if l['object']==q.name and l['k']<1:l['object']=dim.name
    print(s,'strong faces',len(q.data.polygons),'dim',len(dim.data.polygons))
R['lamps']=json.dumps(L)
for k,v_ in keep.items():G[k]=v_
for r,a_ in act.items():r.animation_data.action=a_
t=bpy.data.texts['README'];s=t.as_string();t.clear();t.write(s.replace('round G06: lights','round G07: heavier landing gear, intake fan, lights')+'\nG07: gear with thicker legs and worn paint, white intake duct with fan, brighter exhaust interior. Only the two wing tip lights are strong.\n')
bpy.context.scene.frame_set(1);bpy.ops.outliner.orphans_purge(do_recursive=True);bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True);print('saved')
