"""MH-60R and MH-60S with turning rotors, folding blades and folding tail and turning stabilator, round W04. usage: rig_h60.py R|S WORK_DIR OUT.blend
WORK_DIR is the folder of build.sh: the decoded source models and tex_h60 with the W02 paint. The parts, paint and fold angles are those of build_h60.py."""
import sys;from pathlib import Path;H=Path(__file__).resolve().parent;sys.path.insert(0,str(H));kd,WD,OUT=sys.argv[1],Path(sys.argv[2]).resolve(),str(Path(sys.argv[3]).resolve());TMP=WD/'rig';TMP.mkdir(exist_ok=True)
sys.argv=['build_h60.py',kd,str(WD/'mh60r_d.glb'),str(WD/'uh60_d.glb'),str(TMP),str(TMP/'x.blend')];code=(H/'build_h60.py').read_text();__file__=str(H/'build_h60.py');exec(compile(code[:code.index("V={'spread':")],'build_h60.py','exec'))      # everything up to the two fixed poses
from rig_lib import *
l,lo,hi,n=islands(h.a,3e-4);w=(n==2240)&(abs((lo+hi)/2)[:,1]>1);ORG=np.array([((lo+hi)/2)[w][:,0].mean(),0,0]);T3={'R':'MH60R','S':'MH60S'}[kd]
def few(m,k):
 """fewer triangles where the source is denser than any view needs"""
 me=to_blender(m,'few',{A:bpy.data.materials.new('a'),GL:bpy.data.materials.new('b')});o=bpy.data.objects.new('few',me);bpy.context.scene.collection.objects.link(o);d=o.modifiers.new('d','DECIMATE');d.ratio=k;d.use_collapse_triangulate=True;m2=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.data=m2;q=soup(o);nm=[x.name for x in m2.materials];keep={x.name:y for x,y in zip(m2.materials,sorted(set(m.m)))};q.m=np.array([keep[x] for x in q.m],dtype=object);bpy.data.objects.remove(o);return q
def big_cut(m,x0):return cut(m,x0)
# ---- fuselage without the wheels, tail behind the fold line
f,b,E=big_cut(bright_letters(join([body_]+M[''])),X0);f=join([f,lid(E,sw['lid'],A,1)]);b=join([b,lid(E,sw['lid'],A,-1)]);hy=E[:,1].max()+.03;HT=V(X0,hy,0.)
P=Parts(f);wheels=[]
for i in np.flatnonzero((P.n==2240)&(P.hi[:,2]<.8)):
 c=P.ce[i];r=(P.hi[i]-P.lo[i])[2]/2;j=P.where((np.abs(P.ce-c).max(1)<.09)&((P.hi-P.lo)[:,2]>r*.7)&((P.hi-P.lo)[:,2]<2.05*r)&((P.hi-P.lo)[:,1]<.4));wheels.append((c,r,P.pull(j)))
wheels.sort(key=lambda q:-q[0][0]*10-q[0][1]);print('wheels',[(q[0].round(2).tolist(),round(q[1],3),len(q[2].t)) for q in wheels]);front=P.rest()
P=Parts(b);TC=P.ce[P.n==728].mean(0);tr=P.where((P.n==728)|(np.linalg.norm(P.ce-TC,axis=1)<.34)&(P.n!=3920)&(P.ce[:,1]<-.18)&((P.hi-P.lo).max(1)<.62));tb=P.pull(P.where(P.n==728));rest_tr=tr[np.isin(tr,P.where(P.n!=728))];tail_hub=P.pull(rest_tr) if len(rest_tr) else None;bl=[Parts(tb)];q=bl[0].ce-TC;tax=np.linalg.svd(q-q.mean(0))[2][2];tax=tax*np.sign(-tax[1]);print('tail rotor',TC.round(3),'axis',tax.round(3),'hub parts',len(rest_tr),'radius',np.linalg.norm(tb.v-TC,axis=1).max().round(3))
stab=[P.pull(P.where((P.n==2392)&(P.ce[:,1]*s_>0))) for s_ in(1,-1)];tail=P.rest()
# ---- the rotor turned to the fold position, blades at 45 degrees to the nose
hub,ax=h.hub,h.axis;base=np.array(h.az);t0=(45-base[0])%90;Rt=rot(tuple(ax),t0);hubm=turn(hubp,hub,Rt);BL=[]
for m,a0,r0 in zip(blades,base,h.root):
 p=(r0-hub)@Rt.T+hub;a=(a0+t0+180)%360-180;sd=1 if a>0 else -1;fr=abs(a)<90;tgt=sd*(180-(2.7 if fr else -1.6));dip=-((-1.0 if fr else 2.6)+(2.2 if sd<0 else 0));turn_=(tgt-a+180)%360-180;BL.append(dict(m=turn(m,hub,Rt),p=p,a=a,sd=sd,fr=fr,turn=turn_,dip=dip))
poles=[]
for q in BL:
 m=turn(turn(q['m'],q['p'],rot(tuple(ax),q['turn'])),q['p'],rot((0,1,0),q['dip']));z=m.v[abs(m.v[:,0]-(-3.35+dx))<.35];c=z.mean(0);zz=z[:,2].min();foot=(-3.35+dx+(.25 if q['fr'] else -.2),q['sd']*.36,1.62);top=(c[0],c[1],zz-.01)
 poles+=[tube(foot,top,.022,sw['pole'],A),tube((c[0],c[1]-.31,zz-.012),(c[0],c[1]+.31,zz-.012),.03,sw['pole'],A),tube((c[0],c[1]-.30,zz-.03),(c[0]+.02,c[1]-.30,zz+.17),.014,sw['strap'],A),tube((c[0],c[1]+.30,zz-.03),(c[0]+.02,c[1]+.30,zz+.17),.014,sw['strap'],A)]
poles.append(tube((X0+.15,hy-.10,1.35),(X0+.15,hy-.02,2.0),.035,sw['pole'],A));q=soup
half=lambda m:PH.half(Mesh(m.v-ORG,m.t,m.uv,m.m),A);sz=lambda m:len(m.t)
bpy.ops.wm.read_factory_settings(use_empty=True)
front,tail,hubm=few(front,.24),few(tail,.40),few(hubm,.85);stab=[few(m,.45) for m in stab];tb=few(tb,.6);wheels=[(c,r,few(m,.55)) for c,r,m in wheels]
for q in BL:q['m']=few(q['m'],.34)
print('triangles: fuselage',sz(front),'tail',sz(tail),'hub',sz(hubm),'blade',sz(BL[0]['m']),'tail rotor',sz(tb))
# ---- Blender file
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.unit_settings.system='METRIC';s.render.fps=30;w=bpy.data.materials.new(f'MH60{kd}');w.use_nodes=True;t=w.node_tree;p=t.nodes['Principled BSDF'];mats={A:w}
def img(f_,d):
 i=bpy.data.images.load(str(TMP/f_));i.pack()
 if d:i.colorspace_settings.name='Non-Color'
 x=t.nodes.new('ShaderNodeTexImage');x.image=i;return x.outputs[0]
t.links.new(img(f'MH60{kd}_BaseColor.jpg',0),p.inputs['Base Color']);sp=t.nodes.new('ShaderNodeSeparateColor');t.links.new(img(f'MH60{kd}_ORM.jpg',1),sp.inputs[0]);t.links.new(sp.outputs[1],p.inputs['Roughness']);t.links.new(sp.outputs[2],p.inputs['Metallic']);nm=t.nodes.new('ShaderNodeNormalMap');nm.inputs[0].default_value=.6;t.links.new(img(f'MH60{kd}_Normal.jpg',1),nm.inputs['Color']);t.links.new(nm.outputs[0],p.inputs['Normal'])
g=bpy.data.materials.new('H60_Glass');g.use_nodes=True;q=g.node_tree.nodes['Principled BSDF'];q.inputs['Base Color'].default_value=(.08,.10,.11,1);q.inputs['Roughness'].default_value=.05;q.inputs['Alpha'].default_value=.45;g.surface_render_method='BLENDED';mats[GL]=g
col=bpy.data.collections.new(NAME);s.collection.children.link(col);root=bpy.data.objects.new(T3,None);col.objects.link(root);R=Rig(root,col,mats,T3+'_');o3=lambda p:np.array(p,float)-ORG
for n_,a_,b_,x in(('rotor_fold',0,1,'0 spread, 1 blades folded aft and tail folded'),('rotor',0,1,'main rotor, 1 is one turn'),('tail_rotor',0,1,'tail rotor, 1 is one turn'),('cone',-1,1,'blades up by 5 degrees at 1'),('stabilator',0,1,'0 level, 1 trailing edge 40 degrees down')):R.prop(n_,a_,b_,x)
R.add('Body',half(front),root);K=np.linspace(0,1,61);tq=1-ss((K-.60)/.40) if 0 else ss((K-.62)/.38)
for k_ in NUM:R.add('Number_'+k_,half(few(join(M[k_]),1.)) if 0 else PH.half(Mesh(join(M[k_]).v-ORG,join(M[k_]).t,join(M[k_]).uv,join(M[k_]).m),A),'Body').hide_render=k_!=NUM[0]
R.add('Tail',half(tail),root,o3(HT));R.drive('Tail','rotor_fold',K,[rot((0,0,1),-FOLD*q) for q in tq])
for m,s_,n_ in zip(stab,(1,-1),'LR'):R.add('StabRoot_'+n_,None,'Tail',o3((-7.53+dx,s_*.21,1.54)));xq=m.v[:,0].max()-.3*np.ptp(m.v[:,0]);R.add('Stab_'+n_,half(m),'StabRoot_'+n_,o3((xq,s_*.21,1.54)));R.drive('Stab_'+n_,'stabilator',np.linspace(0,1,9),[ry(40*q) for q in np.linspace(0,1,9)]);R.drive('StabRoot_'+n_,'rotor_fold',K,[rot((1,0,0),s_*78*q) for q in ss((K-.52)/.14)])
R.add('TailRotor',half(tail_hub) if tail_hub is not None else None,'Tail',o3(TC));R.add('TailBlades',half(tb),'TailRotor',o3(TC));R.spin('TailRotor','tail_rotor',tax)
R.add('Hub',half(hubm),root,o3(hub));R.spin('Hub','rotor',ax)
order=sorted(range(4),key=lambda i:(BL[i]['fr'],BL[i]['sd']))      # the aft blades go first
for j,i in enumerate(order):
 q=BL[i];n_=f'Blade_{j+1}';R.add(n_+'_Fold',None,'Hub',o3(q['p']));R.add(n_,half(q['m']),n_+'_Fold',o3(q['p']));x=ss((K-(.02+.13*j))/.26);R.drive(n_+'_Fold','rotor_fold',K,[rot((0,1,0),q['dip']*e)@rot(tuple(ax),q['turn']*e) for e in x])
 out_=unit(np.array(q['p'])-hub);fa=np.cross(out_,ax);R.drive(n_,'cone',np.linspace(-1,1,5),[rot(tuple(fa),5*e) for e in np.linspace(-1,1,5)]);assert (rot(tuple(fa),5)@out_)@ax>0;q['fa'],q['out']=fa,out_
R.add('Poles',half(join(poles)),root);po=R.o['Poles'];fc=[po.driver_add('scale',i) for i in range(3)]
for c in fc:d=c.driver;d.type='SCRIPTED';v=d.variables.new();v.name='f';v.type='SINGLE_PROP';v.targets[0].id=root;v.targets[0].data_path='["rotor_fold"]';d.expression='1.0 if f>.995 else 0.0001'
for i,(c,r,m) in enumerate(wheels):R.add(f'Wheel_{i+1}',half(m),'Body',o3(c))
# ---- lamps: the lenses are part of the source model, position lights at both sides and on the tail, red beacons on the tail and under the belly
lamps=[];nd=T3+'_'
def lamp(node,p,nrm,a,w_,color,group,k=1.):piv=R.pv[node];lamps.append(dict(node=nd+node,p=[round(float(x),4) for x in np.array(p,float)+V(dx,0,0)-ORG-piv],n=[round(float(x),4) for x in unit(nrm)],a=[round(float(x),4) for x in a],w=w_,color=color,group=group,k=k))
e_=.62 if kd=='S' else 0.;sy=1.215;zl=1.93 if kd=='S' else 1.98
lamp('Body',(.45+(e_ and .20),sy,zl),(.35,1,0),(.045,0,0),.045,'red','position');lamp('Body',(.45+(e_ and .20),-sy,zl),(.35,-1,0),(.045,0,0),.045,'green','position');lamp('Tail',(-8.94,.03,3.45),(-1,0,0),(0,.045,0),.045,'white','position',.8)
lamp('Tail',(-8.335,.03,3.875),(0,0,1),(.05,0,0),.05,'red','beacon');lamp('Body',(.02,0,.385),(0,0,-1),(.05,0,0),.05,'red','beacon')
bt=tree(front);ray=lambda x,y,z,d:np.array(bt.ray_cast(mathutils.Vector((x+dx,y,z)),mathutils.Vector(d),4)[0])
import mathutils
def on(x,y,z,d):q=np.array(bt.ray_cast(mathutils.Vector((x+dx,y,z)),mathutils.Vector(d),4)[0]);return(q[0]-dx,q[1],q[2])
for x in(3.0,-1.6):q=on(x,0,4.6 if x<0 else 3.1,(0,0,-1));lamp('Body',(q[0],0,q[2]+.012),(0,0,1),(.16,0,0),.03,'form','formation',.3)
tt=tree(tail);q=np.array(tt.ray_cast(mathutils.Vector((-6.6+dx,0,4)),mathutils.Vector((0,0,-1)),5)[0]);lamp('Tail',(-6.6,0,q[2]+.012),(0,0,1),(.16,0,0),.03,'form','formation',.3)
for s_,n_ in((1,'L'),(-1,'R')):lamp('Stab_'+n_,(-7.45,s_*1.55,1.612),(0,0,1),(0,.16,0),.03,'form','formation',.3)
q=on(4.35,.32,-.5,(0,0,1));lamp('Body',(q[0],.32,q[2]-.02),(.96,0,-.28),(0,.08,0),.08,'white','taxi');print('landing light at',np.round(q,2))
root['lamps']=json.dumps(lamps);r_=max(np.linalg.norm(np.cross(m['m'].v-hub,ax),axis=1).max() for m in BL);root['spin']=json.dumps({nd+'Hub':dict(axis=[round(float(x),5) for x in ax],rpm=258),nd+'TailRotor':dict(axis=[round(float(x),5) for x in tax],rpm=1190)})
root['discs']=json.dumps([dict(node=nd+'Hub',blades=[nd+f'Blade_{i+1}' for i in range(4)],r=round(float(r_),3),count=4,axis=[round(float(x),5) for x in ax]),dict(node=nd+'TailRotor',blades=nd+'TailBlades',r=round(float(np.linalg.norm(tb.v-TC,axis=1).max()),3),count=4,axis=[round(float(x),5) for x in tax])]);print('main rotor radius',round(float(r_),3))
t=bpy.data.texts.new('README');t.write(f'{NAME}, round W04. Custom properties on the empty {T3}: rotor_fold, rotor, tail_rotor, cone, stabilator.\nBased on CC0 models by mgg8.\n');bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True);print('saved, triangles',sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH'))
