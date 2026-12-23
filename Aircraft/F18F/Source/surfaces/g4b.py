# Second half of round G04. g4.py runs this file, do not run it alone.
import mathutils

# ---- close the fold ribs and add hinge knuckles
Y=V(0,1,0); X=V(1,0,0); Z=V(0,0,1)
def cap(o,yl):
    b2=bmesh.new(); b2.from_mesh(o.data); ed=[e for e in b2.edges if len(e.link_faces)==1 and all(abs(v.co.y-yl)<2e-4 for v in e.verts)]
    if o.data.materials.find('F18_Bay')<0: o.data.materials.append(bpy.data.materials['F18_Bay'])
    n0=len(b2.faces); r=bmesh.ops.holes_fill(b2,edges=ed,sides=0); k=o.data.materials.find('F18_Bay')
    for f in r['faces']: f.material_index=k; f.smooth=False
    for f in r['faces']:
        for e in f.edges: e.smooth=False
    print('fold rib',o.name,'edges',len(ed),'faces',len(r['faces'])); b2.to_mesh(o.data); b2.free()
zf=ZF
for sg in(1,-1):
    s='L' if sg>0 else 'R'; W=bpy.data.objects[f'F18F_WingOuter_{s}']; cap(AF,YF*sg); cap(W,0.)
    for who in('Inner','Outer'):
        p=Part(f'F18F_FoldHinge{who}_{s}',(0,YF,zf))
        for i,x in enumerate(np.arange(-.98,.02,.085)):
            if (i%2==0)==(who=='Inner'):
                q=V(x,YF,zf-.022); p.rod(q-X*.038,q+X*.038,.021,'White',20,cham=.002); k=-1 if who=='Inner' else 1; p.box(q+V(0,k*.028,-.012),X,Z,(.070,.034,.056),'White',.003)
        k=-1 if who=='Inner' else 1
        for x in(-.80,-.42,-.10): p.box(V(x,YF+k*.006,zf-.105),X,Z,(.10,.045,.016),'Steel',.004); p.rod(V(x,YF+k*.001,zf-.105),V(x,YF+k*.02,zf-.105),.012,'Dark',14,cham=.001)
        if who=='Inner':
            for j in range(3): p.hose([V(-.62+.05*j,YF-.03,zf-.07),V(-.62+.05*j,YF-.012,zf-.075),V(-.62+.05*j,YF-.004,zf-.12)],.007)
        o=p.finish(coll,sg<0); o['tl_id']=o.name; o['pv']=o['ref']; del o['ref']
        if who=='Inner': o.parent=ROOT; o.location=o['pv']
        else: o.parent=W; o.location=(0,0,0)
# ---- missing face on the upper tailplane trailing edge (hole in the source model)
for n in 'LR':
    o=bpy.data.objects['F18F_Tailplane_'+n]; b2=bmesh.new(); b2.from_mesh(o.data); uv=b2.loops.layers.uv.active; print('open edges',n,sum(len(e.link_faces)==1 for e in b2.edges))
    cs=[mathutils.Vector(o.matrix_world.inverted()@mathutils.Vector((0,0,0)))]; sg=1 if n=='L' else -1; want=[(-1.96,2.32*sg),(-2.08,2.07*sg),(-.84,0)]
    top=[f for f in b2.faces if f.normal.z>.5]; co=[]
    for x,y in want: v=min(b2.verts,key=lambda v:(v.co.x-x)**2+(v.co.y-y)**2); m=[l for l in v.link_loops if l.face in top]; co.append((v.co.copy(),m[0][uv].uv.copy() if m else None))
    k=[c for c in co if c[1] is not None]; f0=top[0]
    nv=[b2.verts.new(c+mathutils.Vector((0,0,.0015))) for c,_ in co]; f=b2.faces.new(nv); f.normal_update()
    if f.normal.z<0: f.normal_flip()
    U={v:(u if u is not None else k[0][1]*.94+k[1][1]*.06) for v,(_,u) in zip(nv,co)}
    for l in f.loops: l[uv].uv=U[l.vert]
    f.material_index=f0.material_index; f.smooth=False; print('  tail panel uv',[c[1] is not None for c in co]); b2.to_mesh(o.data); b2.free()
# ---- canopy seal round the opening
b2=bmesh.new(); b2.from_mesh(AF.data); on=lambda v:3.62<v.co.x<6.99 and abs(v.co.y)<.48 and v.co.z>2.6
ed=[e for e in b2.edges if len(e.link_faces)==1 and all(on(v) for v in e.verts)]; SV=[];SF=[]
def inn(c):
    x=c.x; zc=2.86 if x<3.8 else 2.55; d=V(4.2-x if x<3.8 else 0,-c.y,zc-c.z); d=d/norm(d); return c+mathutils.Vector(d*.045)
for e in ed:
    a,c=[v.co for v in e.verts]; i=len(SV); SV+=[a.copy(),c.copy(),inn(c),inn(a)]; SF.append((i,i+1,i+2,i+3))
b2.free(); me=bpy.data.meshes.new('F18F_CanopySeal'); me.from_pydata(SV,[],SF); so=bpy.data.objects.new('F18F_CanopySeal',me); coll.objects.link(so); so.parent=ROOT; so['tl_id']=so.name
m=bpy.data.materials.new('F18_Seal'); m.use_nodes=True; bs=m.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value=(.035,.036,.038,1); bs.inputs['Roughness'].default_value=.7; me.materials.append(m); print('seal strips',len(SF))
# ---- canopy actuator
from kin import aim,rot
A0,B0=V(4.02,0,2.885),V(4.30,0,3.325); PV=V(3.64,0,3.0); g=np.linspace(0,1,25); Bt=[PV+V(0,0,.07*t)+rot(V(0,-1,0),R(48)*t)@(B0-PV) for t in g]; ln=[norm(q-A0) for q in Bt]; print('canopy actuator',round(min(ln),3),round(max(ln),3))
p=Part('F18F_CanopyActuator',A0); p.pin(A0,Y,.022,.05,'Steel',bolt=False); p.box(A0-Z*.03,X,Y,(.10,.09,.03),'Steel',.004); p.box(A0+Y*.03-Z*.01,X,Y,(.05,.012,.05),'Steel',.003); p.box(A0-Y*.03-Z*.01,X,Y,(.05,.012,.05),'Steel',.003); p.lathe(A0,B0,[(.01,.016),(.03,.024),(min(ln)-.06,.024),(min(ln)-.05,.018)],'White',24); a1=p.finish(coll)
p=Part('F18F_CanopyRod',B0); p.pin(B0,Y,.018,.045,'Steel',bolt=False); p.box(B0+Z*.022,X,Y,(.09,.07,.012),'Steel',.003); p.lathe(B0,A0,[(0,.013),(min(ln)-.04,.013)],'Chrome',20); a2=p.finish(coll)
for o in(a1,a2): o['pv']=o['ref']; del o['ref']; o['tl_id']=o.name
a1.parent=ROOT; a1.location=A0; a2.parent=CAN; a2.location=B0-PV
lib.drive_quat(a1,ROOT,'canopy',g,[aim(B0-A0,Y,q-A0,Y) for q in Bt]); lib.drive_quat(a2,ROOT,'canopy',g,[aim(A0-B0,Y,rot(V(0,-1,0),R(48)*t).T@(A0-q),Y) for t,q in zip(g,Bt)])
sc.frame_set(1); bpy.context.view_layer.update()
for o in coll.objects:
    if 'pv' in o: del o['pv']
for k,L in dict(canopy=[(345,0),(385,1),(415,1),(455,0)],wing_fold=[(345,0),(395,1),(460,1),(520,0)],flaps=[(520,0),(560,1),(690,1),(720,0)],pitch=[(560,0),(575,1),(590,-1),(605,0)],roll=[(605,0),(620,1),(635,-1),(650,0)],
    rudder=[(650,0),(662,1),(674,-1),(686,0)],hook=[(690,0),(715,.6),(745,.6),(765,0)]).items():
    for f_,v in L: ROOT[k]=float(v); ROOT.keyframe_insert(f'["{k}"]',frame=f_)
    ROOT[k]=0.
ROOT.animation_data.action.name='F18F_Surfaces_Demo'; sc.frame_end=770; sc.frame_set(1)
for f_ in('g4.py','g4b.py'):
    t=bpy.data.texts.new(f_); t.write(open(f_).read())
t=bpy.data.texts['README']; old=t.as_string(); t.clear()
old=old.replace('round G03: fitted landing gear, doors and wheel bays.','round G04: landing gear, control surfaces, wing fold, canopy and arresting hook.').replace('Unlink it to pose by hand.\n','''Unlink it to pose by hand.

Select F18F for the airframe properties: wing_fold, flaps, canopy, hook (0 to 1), pitch, roll, rudder (-1 to 1).
flaps moves leading edge, trailing edge and drooped ailerons together. pitch 1 is nose up, roll 1 is right wing down.
hook 1 is the full drop with the aircraft in the air. On the parked aircraft the hook meets the deck at about 0.81.
The demo action F18F_Surfaces_Demo drives them from frame 345. Unlink it to pose by hand.
Fold line at y 4.622 m, 100 degrees. Folded width 9.64 m, published 9.32 m.
Estimates in G04: all hinge lines and travel limits, canopy angle and actuator, hinge knuckles, seal strips. The source model had no moving surfaces.
''',1).replace('doors separated and hinged. Landing gear','doors, control surfaces, outer wings, canopy and hook separated and hinged, one tailplane panel per side repaired. Landing gear',1)
t.write(old)
json.dump(MOTION,open('motion.json','w'),indent=1)
bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True)
