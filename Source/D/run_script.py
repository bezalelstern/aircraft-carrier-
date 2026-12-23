import bpy,sys
scene,script=sys.argv[1:3];sys.argv=['blender','--']+sys.argv[3:]
bpy.ops.wm.open_mainfile(filepath=scene)
exec(compile(open(script).read(),script,'exec'),{'__name__':'__main__','__file__':script})
