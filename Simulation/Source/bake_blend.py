"""Ship D14 + F/A-18F G04 with the launch and the landing baked as keyframes, 30 fps. Metres, X forward, Y port, Z up.
Run from this folder: node bake.mjs run.json, then python bake_blend.py run.json OUT.blend"""
import bpy,json,math,os,sys
from mathutils import Vector,Euler
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'); RUN,OUT=(os.path.abspath(p) for p in sys.argv[1:3])
bpy.ops.wm.open_mainfile(filepath=ROOT+'/Models/Ford-D14.blend',use_scripts=False)
sc=bpy.context.scene; D=json.load(open(RUN)); sc.render.fps=30
have=set(bpy.data.objects.keys())
with bpy.data.libraries.load(os.path.abspath(ROOT+'/Aircraft/F18F/Models/F18F-G04.blend')) as (a,b): b.objects=a.objects; b.texts=['README']
col=bpy.data.collections.new('F/A-18F  |  flight simulation'); sc.collection.children.link(col)
for o in b.objects:
    if o is None: continue
    if o.type in('CAMERA','LIGHT') : bpy.data.objects.remove(o); continue
    col.objects.link(o)
    if o.name.endswith('_Ref'): o.hide_render=True; o.hide_set(True)
O=bpy.data.objects; R=O['F18F']; G=O['F18_Gear']
for r in(R,G):
    if r.animation_data: r.animation_data.action=None
b.texts[0].name='F18F README'
root=bpy.data.objects.new('F18F_Flight',None); root.empty_display_size=3; col.objects.link(root); R.parent=root; root.rotation_mode='ZYX'
print('gear parent',G.parent.name if G.parent else None)
if not G.parent: G.parent=root
T={'launch':((221.62,4.29),math.radians(1.499)),'landing':((60.83,1.83),math.radians(9.09))}
def curve(id_,path,idx,pts):
    ad=id_.animation_data or id_.animation_data_create(); ac=ad.action or bpy.data.actions.new(id_.name+' | flight'); ad.action=ac
    f=ac.fcurves.find(path,index=idx) or ac.fcurves.new(path,index=idx); n0=len(f.keyframe_points); f.keyframe_points.add(len(pts))
    c=[]; [c.extend(q) for q in pts]
    buf=[0.]*(2*len(f.keyframe_points)); f.keyframe_points.foreach_get('co',buf); buf[2*n0:]=c; f.keyframe_points.foreach_set('co',buf); f.keyframe_points.foreach_set('interpolation',[1]*len(f.keyframe_points)); f.update()
def thin(p):
    q=[p[0]]
    for i in range(1,len(p)-1):
        if abs(p[i][1]-q[-1][1])>1e-6 or abs(p[i+1][1]-p[i][1])>1e-6: q.append(p[i])
    return q+[p[-1]]
at=lambda m,s,off,h:Vector((T[m][0][0]+s*math.cos(T[m][1])-off*math.sin(T[m][1]),T[m][0][1]+s*math.sin(T[m][1])+off*math.cos(T[m][1]),20.02+h))
off=1; mk={}
# moving ship parts: deflector 2 and shuttle 2, and wire 2
hinge=bpy.data.objects.new('JBD 02  |  hinge',None); hinge.location=(205.76,3.3,20.03); col.objects.link(hinge); hinge.rotation_mode='XYZ'
bpy.context.view_layer.update()
for o in list(O):
    if o.name.startswith('JBD 02') and o.name.endswith('.001') and 'hinges' not in o.name:
        m=o.matrix_world.copy(); o.parent=hinge; o.matrix_parent_inverse=hinge.matrix_world.inverted(); o.matrix_world=m
sh=O['CAT 02  |  shuttle.001']; s0=sh.location.copy(); wire=O['Wire 2  |  pendant.001']
cu=bpy.data.curves.new('Wire 2  |  engaged','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.03; sp=cu.splines.new('POLY'); sp.points.add(2)
L=at('landing',12.39,16.67,.06); Rr=at('landing',12.39,-16.67,.06); mid=(L+Rr)/2
for p,q in zip(sp.points,(L,mid,Rr)): p.co=(*q,1)
wo=bpy.data.objects.new('Wire 2  |  engaged',cu); col.objects.link(wo); cu.materials.append(wire.active_material); hk=bpy.data.objects.new('Wire 2  |  hook point',None); hk.location=mid; col.objects.link(hk)
h=wo.modifiers.new('hook','HOOK'); h.object=hk; h.vertex_indices_set([1]); bpy.context.view_layer.update(); h.matrix_inverse=hk.matrix_world.inverted()
for m in('launch','landing'):
    d=D[m]; n=len(d['x']); F=[off+i for i in range(n)]; mk[m]=off; a=T[m][1]; P=[at(m,x,0,z) for x,z in zip(d['x'],d['z'])]
    for k in range(3): curve(root,'location',k,[(f,p[k]) for f,p in zip(F,P)])
    for k,v in((1,[-t for t in d['th']]),(2,[a]*n)): curve(root,'rotation_euler',k,thin(list(zip(F,v))))
    for src,ob,pr in(('gear',G,'gear'),('mc',G,'main_compress'),('nc',G,'nose_compress'),('bar',G,'launch_bar'),('flaps',R,'flaps'),('pitch',R,'pitch'),('roll',R,'roll'),('rudder',R,'rudder'),('fold',R,'wing_fold'),('hook',R,'hook')): curve(ob,f'["{pr}"]',0,thin(list(zip(F,d[src]))))
    S=d['sum']; lx=S.get('offX') if m=='launch' else None; x0=0 if m=='launch' else d['x'][min(n-1,round(S['td']*30))]
    curve(G,'["wheel_roll"]',0,thin([(f,min(x,lx) if lx else max(0,x-x0)) for f,x in zip(F,d['x'])]))
    curve(hinge,'rotation_euler',1,thin([(f,v*math.radians(56)) for f,v in zip(F,d['jbd'])]))
    if m=='launch':
        for k,c in((0,math.cos(a)),(1,math.sin(a))): curve(sh,'location',k,thin([(f,s0[k]+v*c) for f,v in zip(F,d['shut'])]))
    on=[z>0 for z in d['hz']]
    for k in range(3): curve(hk,'location',k,thin([(f,(at(m,x,0,z) if o else mid)[k]) for f,x,z,o in zip(F,d['hx'],d['hz'],on)]))
    for ob,fl in((wo,lambda o:0. if o else 1.),(wire,lambda o:1. if o else 0.)):
        for pth in('hide_render','hide_viewport'): curve(ob,pth,0,thin([(f,fl(o)) for f,o in zip(F,on)]))
    off+=n+10
for ob in(wo,wire):
    for f in ob.animation_data.action.fcurves:
        for k in f.keyframe_points: k.interpolation='CONSTANT'
for m,f in mk.items(): sc.timeline_markers.new(m.capitalize(),frame=f)
S=D['launch']['sum']; sc.timeline_markers.new('Catapult stroke',frame=mk['launch']+round(S['t0']*30)); S=D['landing']['sum']; sc.timeline_markers.new('Wire 2',frame=mk['landing']+round(S['hit']*30)); sc.timeline_markers.new('Stopped',frame=mk['landing']+round(S['stop']*30))
sc.frame_start=1; sc.frame_end=off-11; sc.frame_set(1)
# camera that follows the aircraft from the port side
cd=bpy.data.cameras.new('Camera • Flight'); cd.lens=32; c=bpy.data.objects.new('Camera • Flight',cd); c.parent=root; c.location=(17,17,5); col.objects.link(c); t=c.constraints.new('TRACK_TO'); e=bpy.data.objects.new('Camera • Flight target',None); e.parent=root; e.location=(1,0,2); col.objects.link(e); t.target=e; t.track_axis='TRACK_NEGATIVE_Z'; t.up_axis='UP_Y'; sc.camera=c
x=bpy.data.texts.new('Flight simulation README'); x.write("""Launch and arrested landing of one F/A-18F on ship model D14. 30 fps, metres, X forward, Y port, Z up.
Markers: Launch, Catapult stroke, Landing, Wire 2, Stopped. Keyframes are baked from the flight model in sim.js.
F18F_Flight moves the whole aircraft. F18F and F18_Gear hold the control surface and landing gear properties.
Moved ship parts: blast deflector 2, catapult 2 shuttle and wire 2. They are copies of D14 parts in this file only. The project model is not changed.
Estimates: weights, aerodynamic data, thrust, strut damping, pitch inertia, cable tension profile and deflector angle.
Aircraft: based on "Boeing F/A-18F Super Hornet - Free" by bohmerang, CC BY-NC-SA 4.0, non-commercial use only. See F18F README.
""")
bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True)
