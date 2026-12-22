exec(open('helper').read())
shell=get('Hull • topsides')
bm=bmesh.new();bm.from_mesh(shell.data)
bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)==4 and any(315<v.co.x<324 and 9<v.co.z<14 for v in f.verts)])
bm.to_mesh(shell.data);bm.free();shell.data.update();bpy.context.view_layer.update()
# Refine flared bow galleries with ends and sloping webs.
for o in list(sc.objects):
 if o.name.startswith(('Bow ledge','Forward gallery knee')):drop(o)
for d in [-1,1]:
 def edge(x):return np.interp(x,[258.85,309,312,335.45],[19.4,15.32,14.98,12.05])
 for a,b,w,z in [(275,289.7,1.34,17.64),(289.73,306.2,1.61,17.7),(306.23,324,1.4,17.72),(324.03,335.43,3.24,17.35)]:
  profile=[(a,d*(edge(a)-1.84)),(b,d*(edge(b)-1.84)),(b,d*(edge(b)+w-.44)),(b-1,d*(edge(b-1)+w)),(a+1.1,d*(edge(a+1.1)+w)),(a,d*(edge(a)+w-.45))]
  extr('Bow • stepped shelf',profile,z,z+.31,2,'05')
  def band(x):return d*(edge(x)+w-.08)
  x=a+1;y=b-.97
  extr('Bow • lip',[(x,band(x)),(y,band(y)),(y,band(y)-d*.18),(x,band(x)-d*.18)],z+.24,z+(.71 if a<324 else 1.15),2,'05')
  for t in np.linspace(a+1.38,b-1.33,round((b-a)/2.5)):
   k=edge(t)
   extr('Bow • radial frame',[(d*(k-3.6),z-1.59),(d*(k+w-.22),z-.14),(d*(k+w-.22),z+.05),(d*(k-3.6),z+.05)],t-.09,t+.09,0,'05')
  if a>=324:
   rail('Prow flank',(x,band(x)),(y,band(y)),z+1.09,'05',.82)
   extr('Prow • end cap',[(d*11.81,z),(d*14.83,z+.1),(d*14.83,18.62),(d*11.81,18.97)],335.11,335.45,0,'05')
 # rounded openings and projecting hawse lips sampled from existing side
 for x,h,r in [(320.22,11.49,1.055),(300.16,15.6,.34),(309.1,15.53,.36),(319.62,15.43,.36)]:
  ok,p,N,k=shell.ray_cast((x,40*d,h),(0,-d,0));assert ok
  N.normalize()
  cut(shell,tube('cut',p-2.21*N,p+1.48*N,r*.83,'01',32))
  bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=r*.23,major_segments=36,minor_segments=10,location=p+.041*N,rotation=N.to_track_quat('Z','Y').to_euler())
  o=part(bpy.context.object,'Bow • hawse rim','01')
  for f in o.data.polygons:f.use_smooth=True
  if r>1:
   for t in [-1,1]:
    tube('Bow • cheek rib',p+Vector((1.24*t,-.61*d,.75)),p+Vector((.78*t,.21*d,.43)),.17,'01')
 # platform and bracing immediately below the break in the deck
 a=next(o for o in sc.objects if o.name.startswith('Bow blister') and o.location.y*d>0)
 for x in [264.64,266.72]:
  cut(a,tube('cut',(x,d*28.47,14.62),(x,d*23.36,14.62),.57,'05',28))
 rail('Bow platform • front',(260.23,d*26.91),(271.87,d*26.91),16.14,'05')
 rail('Bow platform • return',(273.02,d*20.11),(273.02,d*25.95),16.14,'05')
 B('Bow wing • upper step',(268.11,d*20.48,16.87),(8,3.72,.32),'05')
 for x in [265.13,267.72,270.68]:
  B('Bow wing • step web',(x,d*20.4,16.44),(.21,3.5,.72),'05')
 for x,z in [(277.6,13.11),(281.5,13.11),(279.9,15.55),(284.6,15.55)]:
  cut(shell,box('cut',(x,17.52*d,z),(1.75,7.59,.79 if z>14 else 1.17),'01',.16))
# triangular nose reinforcement
for d in [-1,1]:
 for y in [1.02,2.97,5.28,7.42,9.64,11.52]:
  extr('Stem • web',[(335.36,17.19),(336.62,19.63),(336.23,19.63),(335.32,17.8)],d*y-.052,d*y+.052,1,'01')
