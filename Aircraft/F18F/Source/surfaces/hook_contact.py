import bpy
bpy.ops.wm.open_mainfile(filepath='../../Models/F18F-G04.blend'); R=bpy.data.objects['F18F']; R.animation_data.action=None; h=bpy.data.objects['F18F_Hook']
for t in(.5,.6,.65,.7,.75,.8,.85,1):
    R['hook']=float(t); R.update_tag(); bpy.context.view_layer.update(); M=h.matrix_world; print(t,round(min((M@v.co).z for v in h.data.vertices),3))
