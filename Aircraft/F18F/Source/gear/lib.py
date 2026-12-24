import bpy,bmesh,math,os
import numpy as np
from mathutils import Matrix,Vector
from kin import V,unit,norm,basis
MATS={}
# Round G07: F18_GEAR=G07 gives thicker legs, wider tyres and more detail. F18_LOD 0 to 3 builds the same
# gear with fewer sides instead of reducing the finished mesh, which tore the legs open. Default is round G03.
G7=os.environ.get('F18_GEAR','G03')=='G07'; LOD=int(os.environ.get('F18_LOD','0')) if G7 else 0
SIDES=(1,.42,.28,.16)[LOD]
def nseg(n,low=None): return n if not LOD else max((6,8,6,5)[LOD] if low is None else low,int(round(n*SIDES)))
def mat(name,col,rough=.4,metal=0.,coat=0.,trans=0.,emis=0.):
    m=bpy.data.materials.new('F18_'+name); m.use_nodes=True; m.diffuse_color=(*col,1); m.roughness=rough; m.metallic=metal
    p=m.node_tree.nodes['Principled BSDF'].inputs
    p['Base Color'].default_value=(*col,1); p['Roughness'].default_value=rough; p['Metallic'].default_value=metal
    p['Coat Weight'].default_value=coat; p['Transmission Weight'].default_value=trans
    if emis: p['Emission Color'].default_value=(*col,1); p['Emission Strength'].default_value=emis
    MATS[name]=m
def materials():
    mat('White',(.78,.79,.78),.32,coat=.25); mat('Chrome',(.82,.83,.85),.09,1); mat('Steel',(.42,.43,.45),.33,1)
    mat('Dark',(.045,.047,.05),.45,.6); mat('Rubber',(.018,.018,.019),.82); mat('Hose',(.02,.02,.022),.5)
    mat('Brass',(.62,.45,.17),.3,1); mat('Glass',(.85,.9,.95),.05,coat=1.); mat('Lens',(.62,.68,.74),.08,.75,coat=1.); mat('Brake',(.13,.125,.12),.6,.7)
    mat('Red',(.45,.02,.015),.4); mat('Green',(.02,.30,.08),.2); mat('Amber',(.75,.28,.02),.2); mat('Placard',(.5,.42,.05),.5)
def frame(a,b,ref=(0,0,1)):
    d=unit(b-a); r=np.array(ref,float)
    if abs(d@unit(r))>.97: r=V(1,0,0)
    return basis(d,r)   # columns: along, ref, cross
class Part:
    """One rigid moving part. Geometry is authored in aircraft coordinates in the static, gear-down pose."""
    def __init__(s,name,origin): s.name=name; s.o=np.array(origin,float); s.bm=bmesh.new(); s.mats=[]; s.fat=1.; s.axes=[]
    def thick(s,f,*axes):
        """G07: scale the radii of the painted tubes by f. Hoses and small boxes move outward with the surface of the given axes."""
        if G7: s.fat=f; s.axes=[(np.array(a,float),np.array(b,float)) for a,b in axes]
        return s
    def out(s,p):
        p=np.array(p,float)
        if s.fat==1. or not s.axes: return p
        best=None
        for a,b in s.axes:
            d=b-a; t=np.clip((p-a)@d/(d@d),-.1,1.1); c=a+d*t; r=norm(p-c)
            if best is None or r<best[0]: best=(r,c)
        return best[1]+(p-best[1])*s.fat if .05<best[0]<.17 else p
    def _mi(s,m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def _merge(s,tmp,m):
        i=s._mi(m)
        for f in tmp.faces: f.material_index=i
        me=bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free(); s.bm.from_mesh(me); bpy.data.meshes.remove(me)
    def lathe(s,a,b,prof,m='White',seg=40,cham=.003,closed=False):
        """prof: (t metres from a toward b, radius). Corners get a small chamfer. closed joins last to first."""
        a,b=np.array(a,float),np.array(b,float); F=frame(a,b); P=[np.array(p,float) for p in prof]
        rm=max(p[1] for p in P)
        if LOD==3 and rm<.014 or LOD==2 and rm<.0085: return s
        if s.fat!=1. and m in('White','Placard') and rm>.03: P=[np.array([p[0],p[1]*s.fat]) for p in P]
        seg=nseg(seg); cham=0 if LOD>1 else cham
        if not closed:
            if P[0][1]>1e-6: P=[np.array([P[0][0],0.])]+P
            if P[-1][1]>1e-6: P=P+[np.array([P[-1][0],0.])]
        out=[]; n=len(P)
        for i,p in enumerate(P):
            if (i in(0,n-1) and not closed) or not cham: out.append(p); continue
            q,r=P[i-1],P[(i+1)%n]; e,f=q-p,r-p; le,lf=norm(e),norm(f)
            if le<1e-7 or lf<1e-7: continue
            ang=math.acos(max(-1,min(1,(e@f)/le/lf)))
            c=min(cham,le*.4,lf*.4)
            if ang>math.radians(155): out.append(p)
            else: out+= [p+e/le*c,p+f/lf*c]
        t=bmesh.new(); rings=[]
        for x,r in out:
            c=a+F[:,0]*x
            if r<1e-6: rings.append([t.verts.new(c)])
            else: rings.append([t.verts.new(c+r*(math.cos(k)*F[:,1]+math.sin(k)*F[:,2])) for k in np.linspace(0,2*np.pi,seg,endpoint=False)])
        R=len(rings)
        for i in range(R if closed else R-1):
            p,q=rings[i],rings[(i+1)%R]
            for k in range(seg):
                l=(k+1)%seg
                vs=[p[k],p[l],q[l],q[k]] if len(p)>1 and len(q)>1 else ([p[0],q[l],q[k]] if len(q)>1 else [p[k],p[l],q[0]])
                if len(set(vs))>2: t.faces.new(vs)
        bmesh.ops.recalc_face_normals(t,faces=t.faces); s._merge(t,m); return s
    def rod(s,a,b,r,m='White',seg=28,over=0.,cham=.003):
        a,b=np.array(a,float),np.array(b,float); d=unit(b-a); a=a-d*over; b=b+d*over
        return s.lathe(a,b,[(0,r),(norm(b-a),r)],m,seg,cham)
    def pin(s,c,axis,r,w,m='White',seg=32,bolt=True):
        ax=unit(np.array(axis,float)); c=np.array(c,float)
        if LOD>1: bolt=False
        if s.fat!=1. and w>.1: w*=1+(s.fat-1)*.8
        s.rod(c-ax*w/2,c+ax*w/2,r,m,seg)
        if bolt:
            s.rod(c-ax*(w/2+.007),c+ax*(w/2+.007),r*.55,'Steel',6,cham=.0015)
        return s
    def plate(s,loops,c,x,y,th,m='White',bev=.004):
        """2D outline (first loop outer, others holes) in plane x,y about c, thickness th centred."""
        if LOD>1: bev=0.
        if LOD==3: loops=loops[:1]
        if LOD==2: loops=loops[:1]+[L for L in loops[1:] if max(q[0] for q in L)-min(q[0] for q in L)>.03]
        cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=max(th/2-bev,1e-4); cu.bevel_depth=bev; cu.bevel_resolution=1; cu.offset=-bev
        for L in loops:
            sp=cu.splines.new('POLY'); sp.points.add(len(L)-1); sp.use_cyclic_u=True
            for p,q in zip(sp.points,L): p.co=(q[0],q[1],0,1)
        o=bpy.data.objects.new('t',cu); bpy.context.scene.collection.objects.link(o); dg=bpy.context.evaluated_depsgraph_get()
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
        t=bmesh.new(); t.from_mesh(me); bpy.data.meshes.remove(me)
        x=unit(np.array(x,float)); y=np.array(y,float); y=unit(y-x*(y@x)); z=np.cross(x,y)
        M=Matrix([[*r,q] for r,q in zip(np.column_stack([x,y,z]),c)]+[[0,0,0,1]]); t.transform(M)
        bmesh.ops.remove_doubles(t,verts=t.verts,dist=1e-5); bmesh.ops.recalc_face_normals(t,faces=t.faces); s._merge(t,m); return s
    def link(s,a,b,n,ra,rb,th,m='White',ha=0,hb=0,waist=.75,bev=.004):
        """flat lug-ended link from a to b, plate normal n"""
        a,b=np.array(a,float),np.array(b,float); d=unit(b-a); L=norm(b-a); k_=(17,11,6,4)[LOD]
        if s.fat!=1.: f=1+(s.fat-1)*.6; ra,rb,th=ra*f,rb*f,th*f
        w=min(ra,rb)*waist; pts=[]
        for k in np.linspace(np.pi/2,3*np.pi/2,k_): pts.append((ra*math.cos(k),ra*math.sin(k)))
        pts+=[(L*.3,-w),(L*.7,-w)]
        for k in np.linspace(-np.pi/2,np.pi/2,k_): pts.append((L+rb*math.cos(k),rb*math.sin(k)))
        pts+=[(L*.7,w),(L*.3,w)]; loops=[pts]
        for x,h in((0,ha),(L,hb)):
            if h: loops.append(circ(x,0,h))
        return s.plate(loops,a,d,np.cross(np.array(n,float),d),th,m,bev)
    def box(s,c,x,y,dims,m='White',bev=.005):
        c=s.out(c); a,b=dims[0]/2,dims[1]/2; return s.plate([[(-a,-b),(a,-b),(a,b),(-a,b)]],c,x,y,dims[2],m,bev)
    def hose(s,pts,r=.006,m='Hose',res=8,seg=8,ends=True):
        if LOD==3 or LOD==2 and r<.0062: return s
        res,seg,ends=[(res,seg,ends),(5,6,False),(3,3,False),(1,3,False)][LOD]
        P=[s.out(p) for p in pts]; P=[2*P[0]-P[1]]+P+[2*P[-1]-P[-2]]; C=[]
        for i in range(1,len(P)-2):
            for u in np.linspace(0,1,res,endpoint=False):
                p0,p1,p2,p3=P[i-1:i+3]; C.append(.5*((2*p1)+(p2-p0)*u+(2*p0-5*p1+4*p2-p3)*u*u+(3*p1-p0-3*p2+p3)*u**3))
        C.append(P[-2]); t=bmesh.new(); prev=None; nrm=None
        for i,c in enumerate(C):
            d=unit(C[min(i+1,len(C)-1)]-C[max(i-1,0)])
            nrm=frame(c,c+d)[:,1] if nrm is None else unit(nrm-d*(nrm@d)); bi=np.cross(d,nrm)
            ring=[t.verts.new(c+r*(math.cos(k)*nrm+math.sin(k)*bi)) for k in np.linspace(0,2*np.pi,seg,endpoint=False)]
            if prev: 
                for k in range(seg): t.faces.new([prev[k],prev[(k+1)%seg],ring[(k+1)%seg],ring[k]])
            else: t.faces.new(ring)
            prev=ring
        t.faces.new(prev); bmesh.ops.recalc_face_normals(t,faces=t.faces); s._merge(t,m)
        if ends:
            for p,q in((C[0],C[2]),(C[-1],C[-3])): s.rod(p,p+unit(q-p)*r*4,r*1.7,'Brass',6,cham=.001)
        return s
    def band(s,a,b,t,r,w=.022,m='White',bolt=None):
        if LOD==3: return s
        s.lathe(a,b,[(t-w/2,r-.012),(t-w/2,r),(t+w/2,r),(t+w/2,r-.012)],m,44,.002)
        if bolt is not None and LOD<2:
            a,b=np.array(a,float),np.array(b,float); d=unit(b-a); bo=np.array(bolt,float); bo=unit(bo-d*(bo@d)); c=a+d*t+bo*(r*(s.fat if m=='White' else 1)+.008)
            s.box(c,d,bo,(w*.95,.026,.03),m,.003); s.pin(c+bo*.004,np.cross(d,bo),.006,.04,'Steel',8,False)
        return s
    def finish(s,coll,mirror=False,parent=None,tag='',color=(.8,.8,.8,1)):
        bm=s.bm; bmesh.ops.translate(bm,verts=bm.verts,vec=Vector(-s.o))
        o=s.o.copy()
        if mirror:
            bmesh.ops.scale(bm,verts=bm.verts,vec=(1,-1,1)); bmesh.ops.reverse_faces(bm,faces=bm.faces); o[1]*=-1
        for f in bm.faces: f.smooth=True
        for e in bm.edges:
            if len(e.link_faces)!=2 or e.calc_face_angle(0)>math.radians(32): e.smooth=False
        me=bpy.data.meshes.new(s.name); bm.to_mesh(me); bm.free()
        for m in s.mats: me.materials.append(MATS[m])
        ob=bpy.data.objects.new(s.name,me); coll.objects.link(ob); ob.color=color; ob['tl_id']=tag+s.name; ob['ref']=[float(x) for x in o]
        return ob
def circ(x,y,r,n=20):
    n=n if not LOD else max(6,int(n*(1,.7,.42,.3)[LOD]))
    return [(x+r*math.cos(k),y+r*math.sin(k)) for k in np.linspace(0,2*np.pi,n,endpoint=False)]
def drive(ob,path,i,root,prop,xs,ys):
    fc=ob.driver_add(path,i); d=fc.driver; d.type='AVERAGE'; v=d.variables.new(); v.type='SINGLE_PROP'
    v.targets[0].id=root; v.targets[0].data_path=f'["{prop}"]'
    for m in list(fc.modifiers): fc.modifiers.remove(m)
    fc.keyframe_points.clear() if hasattr(fc.keyframe_points,'clear') else None
    fc.keyframe_points.add(len(xs))
    for k,x,y in zip(fc.keyframe_points,xs,ys): k.co=(x,y); k.interpolation='LINEAR'
    fc.update()
def drive_quat(ob,root,prop,xs,Rs,mirror=False):
    from kin import quat,smooth
    q=np.array(smooth([quat(R) for R in Rs]))
    if q[0][0]<0 and abs(q[0][0])>.5: q=-q
    if mirror: q=q*np.array([1,-1,1,-1])
    ob.rotation_mode='QUATERNION'
    for i in range(4): drive(ob,'rotation_quaternion',i,root,prop,xs,q[:,i])
def drive_loc(ob,root,prop,xs,P,mirror=False):
    P=np.array(P); P=P*np.array([1,-1,1]) if mirror else P
    for i in range(3): drive(ob,'location',i,root,prop,xs,P[:,i])
