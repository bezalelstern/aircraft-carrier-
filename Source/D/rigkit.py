"""Pivots, drivers and merged parts for moving rounds. exec after gal.py with GRP set."""
rig=group('60   Rig | pivots');EM={}
def pivot(n,loc,par=None):
 e=bpy.data.objects.new('RIG | '+n,None);rig.objects.link(e);e.empty_display_type='ARROWS';e.empty_display_size=.6;e.rotation_mode='XYZ';e['rig_id']=n;e['pivot']=1
 if par:e.parent=EM[par];e.location=Vector(loc)-EM[par].matrix_world.translation
 else:e.location=loc
 EM[n]=e;bpy.context.view_layer.update();return e
def ride(o,n):
 o['rig_id']=n;m=o.matrix_world.copy();o.parent=EM[n];o.matrix_parent_inverse=EM[n].matrix_world.inverted();o.matrix_world=m
def drive(e,ch,i,src,prop,xs,ys):
 d=e.driver_add(ch,i);d.driver.type='AVERAGE';v=d.driver.variables.new();v.targets[0].id=src;v.targets[0].data_path='["%s"]'%prop
 while d.modifiers:d.modifiers.remove(d.modifiers[0])
 d.keyframe_points.add(len(xs))
 for k,x,y in zip(d.keyframe_points,xs,ys):k.co=(x,y);k.interpolation='LINEAR'
 d.update()
def prop(e,n,mx,desc):e[n]=0.;e.id_properties_ui(n).update(min=0.,max=mx,soft_min=0.,soft_max=mx,description=desc)
class Part:
 def __init__(s,n):s.n=n;s.m={}
 def __call__(s,p,m):return s.m.setdefault((p,m),MB())
 def done(s,node=None):
  r=[]
  for (p,m),b in s.m.items():
   o=b.make('%s | %s'%(s.n,p),m);r.append(o)
   if node:ride(o,node)
  return r
