"""Stage 1: one adult body with a 53-bone game skeleton, from MPFB (MakeHuman, CC0 assets).
Run: BLENDER_USER_RESOURCES=DIR python3 body.py OUT.blend   (DIR/extensions/user_default/mpfb holds the add-on)"""
import sys, bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
m = TargetService.get_default_macro_info_dict()
m.update(gender=.92, age=.42, muscle=.62, weight=.5, proportions=.62, height=.56)
import os
# Optional authoring variants. Keep default dimensions and the game rig
# unchanged when building the original character. Bake each into its own file.
profiles = {
    'original': {},
    'compact': dict(height=.39, muscle=.54, weight=.47, proportions=.51),
    'broad': dict(height=.60, muscle=.77, weight=.64, proportions=.57),
    'lean': dict(height=.68, muscle=.48, weight=.39, proportions=.69),
}
profile = os.environ.get('FORD_CREW_PROFILE', 'original')
if profile not in profiles:
    raise ValueError('FORD_CREW_PROFILE must be one of ' + ', '.join(profiles))
if profile != 'original' and not os.path.basename(sys.argv[1]).endswith('-' + profile + '.blend'):
    raise ValueError('Use a separate output named body-' + profile + '.blend')
m.update(profiles[profile])
print('CREW PROFILE', profile)
m['race'] = {'asian': .2, 'caucasian': .5, 'african': .3}
body = HumanService.create_human(macro_detail_dict=m, mask_helpers=False) if 'mask_helpers' in HumanService.create_human.__code__.co_varnames else HumanService.create_human(macro_detail_dict=m)
rig = HumanService.add_builtin_rig(body, 'game_engine')
for mo in list(body.modifiers): body.modifiers.remove(mo)
bpy.context.view_layer.objects.active = body
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True)
if body.data.shape_keys: bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
body.name = 'Body'; rig.name = 'Rig'
print('BODY', body.dimensions[:], len(body.data.vertices), [g.name for g in body.vertex_groups if 'joint' not in g.name][:80])
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[1])
