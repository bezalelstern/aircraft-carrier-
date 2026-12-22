import sys;sys.argv.append("7");exec(open("refine.py").read().split("if i==1:")[0])
exec(open('helper').read())
for a,b in [(39,49),(77,88)]:
 for x in [a+.5,(a+b)/2,b-.5]:
  B('Gallery • hanger',(x,38.28,17.86),(.22,.25,1.6),'05')
for o in sc.objects:
 if o.name.startswith(('Lift • underbeam','Lift • fascia')):
  lift=min([get(u) for u in ('Starboard aft','Starboard forward','Port aft')],key=lambda a:abs(a.location.x-o.location.x))
  o.parent=lift;o.matrix_parent_inverse=lift.matrix_world.inverted()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('r7.blend'),compress=True)
