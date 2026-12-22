# Raised lips on the sloped prow, matched to dry dock reference
o=get('Hull • topsides')
normal=Vector((1,0,-1.164)).normalized()
for y,z,r in [(0,13.26,.67),(-2.29,13.84,.49),(2.29,13.84,.49)]:
 p=Vector((325.54+1.164*(z-8.4),y,z))
 cut(o,beam('bore',p-normal*1.5,p+normal*1.2,r*.84,'01',32))
 bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=r*.18,major_segments=40,minor_segments=10,location=p+normal*.045,rotation=normal.to_track_quat('Z','Y').to_euler())
 a=part(bpy.context.object,'Stem • rolled lip','01')
 for f in a.data.polygons:f.use_smooth=True
for d in [-1,1]:
 for j in range(5):
  x=296+4.9*j
  y=15.95-.086*(x-296)
  beam('Forward gallery knee',(x,d*(y-2.1),15.9),(x,d*(y+.12),18.03),.124,'05',6)
