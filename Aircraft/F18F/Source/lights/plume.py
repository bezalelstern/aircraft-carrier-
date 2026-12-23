"""Afterburner jets for Blender renders: two volume domains whose light follows the same formulas as Viewer/plume.js. Run by build.py."""
def _plume(name,cy,seed):
    n=40; L=11.; me=bpy.data.meshes.new(name); k=np.arange(n)*2*math.pi/n; V=[(x,.95*math.cos(a),.95*math.sin(a)) for x in(0.,-L) for a in k]; me.from_pydata(V,[],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))]); bm_=bmesh.new(); bm_.from_mesh(me); bmesh.ops.recalc_face_normals(bm_,faces=bm_.faces[:]); bm_.to_mesh(me); bm_.free()
    o=bpy.data.objects.new(name,me); COL.objects.link(o); w=R.matrix_world.copy(); o.location=(-5.995,cy,2.11); o.parent=R; o.matrix_parent_inverse=w.inverted(); drive(o,'hide_render','ab','v<0.01'); o.display_type='WIRE'
    m=bpy.data.materials.new('F18_'+name[5:]); me.materials.append(m); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; T=N('ShaderNodeTexCoord'); X=N('ShaderNodeSeparateXYZ'); nt.links.new(T.outputs['Object'],X.inputs[0])
    class E:                                               # small expression builder over Math nodes
        def __init__(s,k): s.k=k
        def _(op,*a):
            q=N('ShaderNodeMath'); q.operation=op
            for i,v in enumerate(a):
                if isinstance(v,E): nt.links.new(v.k,q.inputs[i])
                else: q.inputs[i].default_value=v
            return E(q.outputs[0])
        def __add__(s,o): return E._('ADD',s,o)
        __radd__=__add__
        def __mul__(s,o): return E._('MULTIPLY',s,o)
        __rmul__=__mul__
        def __sub__(s,o): return E._('SUBTRACT',s,o)
        def __rsub__(s,o): return E._('SUBTRACT',o,s)
        def __truediv__(s,o): return E._('DIVIDE',s,o)
        def __pow__(s,o): return E._('POWER',s,o)
    f=E._; exp=lambda e: f('EXPONENT',e*1.); gauss=lambda e,wd: exp((e/wd)*(e/wd)*-1.); clamp=lambda e: f('MINIMUM',f('MAXIMUM',e,0.),1.)
    v=N('ShaderNodeValue'); drive(v.outputs[0],'default_value','ab'); ab=E(v.outputs[0]); noz=N('ShaderNodeValue'); drive(noz.outputs[0],'default_value','nozzle','0.30+0.076*max(v,0)+0.066*min(v,0)'); rex=E(noz.outputs[0])*.97
    s=E(X.outputs[0])*-1.; y,z=E(X.outputs[1]),E(X.outputs[2]); r=f('SQRT',y*y+z*z)
    mp=N('ShaderNodeMapping'); nt.links.new(T.outputs['Object'],mp.inputs[0]); mp.inputs['Scale'].default_value=(.55,1.5,1.5); mp.inputs['Location'].default_value=(seed,seed,0); t=N('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=2.2; t.inputs['Detail'].default_value=3; nt.links.new(mp.outputs[0],t.inputs['Vector']); n1=E(t.outputs[0])-.5
    rr=r*(1.+n1*(.10+clamp(s/5.5)*1.6)); u=clamp(s/(3.4+ab*6.2)); inv=1.-u; c0=s/(rex*2.*1.306*1.137); c=c0*(1.+c0*.03); k_=f('ROUND',c); fr=c-k_; a=f('ABSOLUTE',fr)
    q=rr/(rex*(1.+s*.045)*inv**.62+.001); body=clamp((1.05-q)/.8); fade=inv**1.35; amp=exp(c*-.26)*clamp((c-.35)/.45)*inv**.7
    lens=clamp(1.-a/.34-r/(rex*.8)); cone=gauss(r-rex*(1.-c),.035)*f('LESS_THAN',c,1.); gate=(.30+ab*.70)*f('GREATER_THAN',ab,.01)
    blue=(body*.62+gauss(q-.86,.20)*.40)*fade*.62*gate; core=exp(q*q*-3.4)*exp(s*-.55)*.60*gate; soot=body*(.55+n1*2.)*clamp(s/1.4)*fade*.10*gate; dia=(lens*1.7+gauss(fr,.03)*clamp((rex*.42-r)/(rex*.27))*1.4)*amp*gate+cone*.45*gate
    out=N('ShaderNodeOutputMaterial'); prev=None
    for e,col in((blue,(.34,.26,1.)),(core,(.86,.80,1.)),(soot,(1.,.36,.09)),(dia,(1.,.84,.88))):
        em=N('ShaderNodeEmission'); em.inputs[0].default_value=(*col,1); nt.links.new((e*3.2).k,em.inputs[1])
        if prev: ad=N('ShaderNodeAddShader'); nt.links.new(prev.outputs[0],ad.inputs[0]); nt.links.new(em.outputs[0],ad.inputs[1]); prev=ad
        else: prev=em
    nt.links.new(prev.outputs[0],out.inputs['Volume'])
_plume('F18F_Plume_L',.49,.3); _plume('F18F_Plume_R',-.49,1.7)
