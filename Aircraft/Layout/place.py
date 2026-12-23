"""Put a layout of parked aircraft on a ship file, for Timelapse rounds and renders.
python place.py SHIP.blend PARKED.blend CATAPULT.blend A|B OUT.blend

SHIP is a tagged snapshot. Aircraft already in it are replaced, so the script also moves from one layout to the other.
Every spot keeps its tl_id between layouts. The result contains the CC BY-NC-SA airframe: non-commercial use only."""
import bpy,sys,json,math
from pathlib import Path
from mathutils import Matrix
ship,parked,cat,layout,out=sys.argv[1:6];here=Path(__file__).resolve().parent;J=json.load(open(here/'Placement.json'))
P=dict(J['layouts'][layout]);P.update(J['active_in_B'] if layout=='B' else {})
bpy.ops.wm.open_mainfile(filepath=str(Path(ship).resolve()),use_scripts=False);s=bpy.context.scene
for o in [o for o in s.objects if str(o.get('tl_id','')).startswith('AIR:')]:bpy.data.objects.remove(o)
for c in [c for c in bpy.data.collections if c.name.endswith('F/A-18F aircraft')]:bpy.data.collections.remove(c)
bpy.data.orphans_purge(do_recursive=True)
# Collection numbers that start with 52 stay out of the ship export
g=bpy.data.collections.new('52   Aircraft | F/A-18F aircraft');s.collection.children.link(g)
def jet(path,tag):
 with bpy.data.libraries.load(str(Path(path).resolve())) as(a,b):b.objects=[n for n in a.objects if n.startswith('F18F_Medium')]
 for o in b.objects:o.data.name=f'F18F {tag} {o.name.split("_")[2].split(".")[0]}'
 return {o.name.split('_')[2].split('.')[0]:o for o in b.objects}
K={'folded':jet(parked,'folded')}
if any(p.get('wings')=='spread' for p in P.values()):K['spread']=jet(cat,'spread')
tint={'Paint':(.66,.69,.72,1),'Plain':(.80,.82,.83,1),'Glass':(.10,.12,.14,1)};n=0
for spot,p in P.items():
 M=Matrix.Translation((p['x'],p['y'],20))@Matrix.Rotation(math.radians(p['heading']),4,'Z')
 for part,src in K[p.get('wings','folded')].items():
  o=bpy.data.objects.new(f'F/A-18F {spot} | {part}',src.data);g.objects.link(o);o.matrix_world=M;o.color=tint[part]
  o['tl_id']=f'AIR:{spot}:{part}';o['rig_id']='Aircraft_'+spot;o['modex']=p.get('modex','202');n+=1
for k in K.values():
 for o in k.values():bpy.data.objects.remove(o)
t=bpy.data.texts.get('AIRCRAFT LICENSE') or bpy.data.texts.new('AIRCRAFT LICENSE');t.clear()
t.write('The F/A-18F aircraft in this file use the airframe "Boeing F/A-18F Super Hornet - Free" by bohmerang, CC BY-NC-SA 4.0.\nNon-commercial use only. See Aircraft/F18F/LICENSE.md. The ship and its equipment are not covered by this license.\n');t.use_fake_user=True
bpy.data.orphans_purge(do_recursive=True);bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(Path(out).resolve()),compress=True);print('layout',layout,len(P),'aircraft',n,'objects')
