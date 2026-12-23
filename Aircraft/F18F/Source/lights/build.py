"""Round G06: working lights, variable nozzles and a detailed afterburner section on F18F-G05.blend.
Run: python build.py OUT.blend. Needs bpy 4.3, numpy, opencv-python."""
import bpy,bmesh,json,math,os,sys,numpy as np
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H); import lamps,exhaust
OUT=os.path.abspath(sys.argv[1]); bpy.ops.wm.open_mainfile(filepath=os.path.join(H,'../../Models/F18F-G05.blend')); O=bpy.data.objects; R,G=O['F18F'],O['F18_Gear']; COL=O['F18F_Airframe'].users_collection[0]; act={r:r.animation_data.action for r in(R,G)}
for r in(R,G): r.animation_data.action=None
own=[(r,k) for r in(R,G) for k in r.keys() if isinstance(r[k],float) and k not in('parked_wheelbase_m','track_m')]; keep={(r.name,k):r[k] for r,k in own}
def zero():
    for r,k in own: r[k]=0.
    for r in(R,G): r.update_tag()
    bpy.context.view_layer.update()
zero()
# ---- controls
NEW={'nozzle':(0,-1,1,'-1 closed for military power, 0 as modeled, 1 open for full afterburner'),'ab':(0,0,1,'Afterburner, 1 is full'),
 'light_position':(0,0,1,'Red, green and white position lights'),'light_formation':(0,0,1,'Ten formation strip lights'),'light_strobe':(0,0,1,'Red anti-collision lights on the fins'),
 'light_taxi':(0,0,1,'Landing and taxi light on the nose gear'),'light_id':(0,0,1,'White day identification strobe on the nose gear'),
 'light_fast':(0,0,1,'Approach light, red: fast'),'light_onspeed':(0,0,1,'Approach light, amber: on speed'),'light_slow':(0,0,1,'Approach light, green: slow')}
for k,(d,a,b,t) in NEW.items(): R[k]=float(d); R.id_properties_ui(k).update(min=a,max=b,soft_min=a,soft_max=b,description=t)
def drive(target,path,prop,expr='v'):
    d=target.driver_add(path).driver; d.type='SCRIPTED'; v=d.variables.new(); v.name='v'; v.targets[0].id=R; v.targets[0].data_path=f'["{prop}"]'; d.expression=expr
def lamp_mat(name,col,prop,gain):                           # transparent when off, so the painted lens shows through
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; o,t,e,a=N('ShaderNodeOutputMaterial'),N('ShaderNodeBsdfTransparent'),N('ShaderNodeEmission'),N('ShaderNodeAddShader')
    e.inputs[0].default_value=(*col,1); nt.links.new(t.outputs[0],a.inputs[0]); nt.links.new(e.outputs[0],a.inputs[1]); nt.links.new(a.outputs[0],o.inputs[0]); drive(e.inputs[1],'default_value',prop,f'v*{gain}'); m['color']=list(map(float,col)); return m
C=dict(form=(.30,1.,.42),red=(1.,.035,.02),green=(.02,1.,.28),white=(1.,.93,.80),amber=(1.,.42,.03),slow=(.05,1.,.20))
M={k:lamp_mat('F18_Lamp'+n,C[c],p,g) for k,n,c,p,g in(('form','Formation','form','light_formation',6),('L','PositionRed','red','light_position',30),('R','PositionGreen','green','light_position',30),('tail','PositionWhite','white','light_position',30),('strobe','Strobe','red','light_strobe',80),('taxi','Taxi','white','light_taxi',120),('id','DayId','white','light_id',120),('fast','ApproachRed','red','light_fast',30),('onspeed','ApproachAmber','amber','light_onspeed',30),('slow','ApproachGreen','slow','light_slow',30))}
LAMPS=[]
def obj(name,V,F,mats,parent,mi=None,smooth=False):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,v)) for v in V],[],F); [me.materials.append(m) for m in mats]
    if mi is not None: me.polygons.foreach_set('material_index',mi)
    me.polygons.foreach_set('use_smooth',[smooth]*len(F)); o=bpy.data.objects.new(name,me); COL.objects.link(o); w=parent.matrix_world.copy(); o.parent=parent; o.matrix_parent_inverse=w.inverted(); return o
def patches(name,lenses,mat,parent,group,color):
    V,F=[],[]
    for lens in lenses:
        A=[];ctr=[];n=np.zeros(3)
        for p,nn in lens:
            b=len(V); V+=p.tolist(); F.append(list(range(b,b+len(p)))); d=p[1:-1]-p[0]; e=p[2:]-p[0]; w=np.linalg.norm(np.cross(d,e),axis=1).sum()/2; A.append(w); ctr.append(p.mean(0)); n+=nn*w
        P=np.concatenate([p for p,_ in lens]); c=np.average(ctr,axis=0,weights=A); n/=np.linalg.norm(n); q=P-c; ax=np.linalg.svd(q-q.mean(0))[2][0]; h=np.abs(q@ax).max(); LAMPS.append(dict(object=name,group=group,color=color,p=c.round(4).tolist(),n=n.round(4).tolist(),axis=(ax*h).round(4).tolist(),area_cm2=round(sum(A)*1e4)))
    return obj(name,V,F,[mat],parent)
# ---- lenses painted on the airframe
i=bpy.data.images['basecolor.png']; W=i.size[0]; a=np.empty(W*W*4,'f'); i.pixels.foreach_get(a); img=(a.reshape(W,W,4)[...,:3]*255+.5).astype(int); body=lamps.surface(O,('F18F_Airframe',)); wing={s:lamps.surface(O,('F18F_WingOuter_'+s,)) for s in'LR'}
get=lambda names,sd,sf: [l for w in lamps.WINDOWS if w[0] in names for l in lamps.find(img,sf,sd,w)]
patches('F18F_Light_Formation',[l for sd in(1,-1) for l in get(('FormNose','FormAft','FormFin'),sd,body)],M['form'],R,'formation','form')
patches('F18F_Light_Strobe',[l for sd in(1,-1) for l in get(('StrobeFin',),sd,body)],M['strobe'],R,'strobe','red')
for s,sd in(('L',1),('R',-1)):
    w=O['F18F_WingOuter_'+s]; c='red' if sd>0 else 'green'
    patches('F18F_Light_FormationTip_'+s,get(('FormTipUp','FormTipLow'),sd,wing[s]),M['form'],w,'formation','form'); patches('F18F_Light_PositionLex_'+s,get(('PosLex',),sd,body),M[s],R,'position',c); patches('F18F_Light_PositionWing_'+s,get(('PosTipUp','PosTipLow','PosFairing'),sd,wing[s]),M[s],w,'position',c)
# ---- small round lamps: housing with a lens, axis along +X or -X
WHITE,LENS=bpy.data.materials['F18_White'],bpy.data.materials['F18_Lens']
def lamp(name,p,r,depth,sx,mat,parent,group,color,housing):
    k=np.arange(20)*math.pi/10; ring=lambda x,q: np.column_stack([np.full(20,x),p[1]+q*np.cos(k),p[2]+q*np.sin(k)]); f0,f1=p[0],p[0]+sx*depth; V=np.concatenate([ring(f0,r*1.18),ring(f1,r*1.18),ring(f1,r),[[f1-sx*.002,p[1],p[2]]]])
    F=[(i,(i+1)%20,20+(i+1)%20,20+i) for i in range(20)]+[(20+i,20+(i+1)%20,40+(i+1)%20,40+i) for i in range(20)]+[(40+i,40+(i+1)%20,60) for i in range(20)]; obj(housing,V,F,[WHITE,LENS],parent,[0]*40+[1]*20)
    q=ring(f1+sx*.0015,r); patches(name,[[(q if sx>0 else q[::-1],np.array([sx,0.,0.]))]],mat,parent,group,color)
hit=lambda o,d,L=6: body[4].ray_cast(o,d,L)
B=[(q[0].x,q[0].y) for y in np.arange(-2.0,-1.5,.005) if (q:=hit((-7,y,4.425),(1,0,0)))[0] is not None]; xb=min(b[0] for b in B); yb=np.mean([b[1] for b in B if b[0]<xb+.02]); print('tail light at',round(xb,3),round(yb,3),4.425)
lamp('F18F_Light_PositionTail',(xb+.01,yb,4.425),.021,.035,-1,M['tail'],R,'position','white','F18F_TailLamp')
strut=O['F18_NLG_Strut']; inv=strut.matrix_world.inverted(); q=strut.ray_cast(inv@__import__('mathutils').Vector((6.6,.045,.985)),inv.to_3x3()@__import__('mathutils').Vector((-1,0,0))); xs=(strut.matrix_world@q[1]).x; print('strut surface at',round(xs,3))
lamp('F18F_Light_DayId',(xs-.02,.045,.985),.021,6.052-xs+.02,1,M['id'],strut,'id','white','F18_NLG_IdStrobe')
ms=[m.name for m in strut.data.materials]
for name,src,mat,group,color in(('F18F_Light_Taxi','F18_Lens','taxi','taxi','white'),('F18F_Light_ApproachRed','F18_Red','fast','fast','red'),('F18F_Light_ApproachAmber','F18_Amber','onspeed','onspeed','amber'),('F18F_Light_ApproachGreen','F18_Green','slow','slow','slow')):
    P=np.array([(strut.matrix_world@strut.data.vertices[v].co)[:] for f in strut.data.polygons if ms[f.material_index]==src for v in f.vertices]); c=(P.min(0)+P.max(0))/2; r=np.ptp(P[:,1:],0).max()/2; k=np.arange(28)*math.pi/14; q=np.column_stack([np.full(28,P[:,0].max()+.0015),c[1]+r*np.cos(k),c[2]+r*np.sin(k)]); patches(name,[[(q,np.array([1.,0,0]))]],M[mat],strut,group,color)
# ---- nozzle flaps out of the airframe mesh, with shape keys for open and closed
A=O['F18F_Airframe']; bm=bmesh.new(); bm.from_mesh(A.data); bm.verts.ensure_lookup_table(); mw=np.array(A.matrix_world); co=np.array([v.co for v in bm.verts])@mw[:3,:3].T+mw[:3,3]; seen=np.zeros(len(co),bool); pick={}
for k in range(len(co)):
    if seen[k]: continue
    st,g=[k],[]; seen[k]=True
    while st:
        x=st.pop(); g.append(x)
        for e in bm.verts[x].link_edges:
            y=e.other_vert(bm.verts[x]).index
            if not seen[y]: seen[y]=True; st.append(y)
    p=co[g]
    if p[:,0].max()<-5.3 and np.ptp(p[:,0])>.55 and len(g) in(8,60): pick.update({x:'inner' if len(g)==8 else 'outer' for x in g})
print('flap vertices',len(pick)); assert len(pick)==2*(24*8+12*60)
idx=sorted(pick); new={o:n for n,o in enumerate(idx)}; uv=bm.loops.layers.uv.active; faces=[f for f in bm.faces if f.verts[0].index in pick]; V=[co[k] for k in idx]; kind=[pick[k] for k in idx]; F=[[new[v.index] for v in f.verts] for f in faces]; UV=[l[uv].uv[:] for f in faces for l in f.loops]; SM=[f.smooth for f in faces]; mi=[0]*len(F); nrm=[A.data.corner_normals[l.index].vector[:] for f in faces for l in f.loops] if hasattr(A.data,'corner_normals') else None
def mat(name,base,rough,metal,emit=None,gain=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*base,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); drive(b.inputs['Emission Strength'],'default_value','ab',f'v*{gain}')
    return m
LIN=mat('F18_Liner',(.30,.25,.19),.75,.25,(1.,.33,.07),9); FLH=mat('F18_Flameholder',(.62,.58,.50),.8,0,(1.,.50,.18),26); TUR=mat('F18_Turbine',(.10,.085,.075),.5,.8,(1.,.20,.04),3)
cv,cf=exhaust.convergent()
for sd in(1,-1):
    b=len(V); V+=[v*[1,sd,1] for v in cv]; kind+=['conv']*len(cv); F+=[[b+x for x in (f if sd>0 else f[::-1])] for f in cf]; mi+=[1]*len(cf); SM+=[False]*len(cf); UV+=[(0,0)]*sum(map(len,cf))
noz=obj('F18F_Nozzle',V,F,[bpy.data.materials['airframe'],LIN],R,mi); u=noz.data.uv_layers.new(name=A.data.uv_layers.active.name); u.data.foreach_set('uv',np.array(UV,'f').ravel()); noz.data.polygons.foreach_set('use_smooth',SM)
if nrm: noz.data.normals_split_custom_set(nrm+[(0,0,0)]*(sum(map(len,F))-len(nrm)))
noz.shape_key_add(name='Basis'); V=np.array(V)
for name,op,expr in(('nozzle_open',True,'max(v,0)'),('nozzle_close',False,'max(-v,0)')):
    k=noz.shape_key_add(name=name); Q=V.copy()
    for j,(p,t) in enumerate(zip(V,kind)):
        c=exhaust.AXIS(p[0])*[np.sign(p[1]),1] if t=='conv' else np.array([.490*np.sign(p[1]),2.110]); d=p[1:]-c; r=np.linalg.norm(d); Q[j,1:]=p[1:]+d/r*exhaust.shift(t,p[0],op)
    k.data.foreach_set('co',Q.ravel()); k.slider_min=0; drive(k,'value','nozzle',expr)
bmesh.ops.delete(bm,geom=[bm.verts[k] for k in idx],context='VERTS'); bm.to_mesh(A.data); bm.free()
# ---- inside of the exhaust
ev,ef,em=exhaust.port(); V=np.concatenate([ev,ev*[1,-1,1]]); F=[list(f) for f in ef]+[[x+len(ev) for x in f[::-1]] for f in ef]; e=obj('F18F_Exhaust',V,F,[LIN,FLH,TUR],R,em*2)
print('exhaust faces',len(F),'lamps',len(LAMPS)); R['lamps']=json.dumps(LAMPS); R['nozzle_exit']=json.dumps(dict(x=-5.995,y=.49,z=2.11,radius_closed=.234,radius_rest=.30,radius_open=.376))
for (n,k),v in keep.items(): O[n][k]=v
for r,a_ in act.items(): r.animation_data.action=a_
t=bpy.data.texts['README']; s=t.as_string().replace('round G05: VFA-213 markings','round G06: lights, variable nozzles, VFA-213 markings'); t.clear(); t.write(s+'\nG06: lights, nozzle and afterburner are controlled by properties on F18F. See Docs/Lights-and-Afterburner.md.\n')
exec(open(os.path.join(H,'plume.py')).read()) if os.path.exists(os.path.join(H,'plume.py')) else None
bpy.context.scene.frame_set(1); bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True)
