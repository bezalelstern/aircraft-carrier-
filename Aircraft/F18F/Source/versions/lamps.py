"""Where the exterior lights sit on parked aircraft. python lamps.py G06.blend OUT.json
The aircraft file lists every lens for spread wings. This moves them with the folded wings, in glTF axes, aircraft origin on the deck."""
import sys
exec(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'base.py')).read())
src,out=[os.path.abspath(p) for p in sys.argv[1:3]];O=load(src);R=O['F18F'];L=json.loads(R['lamps']);yv=lambda v:[round(float(q),4)+0. for q in(v[0],v[2],-v[1])]
state(O);rest={l['object']:O[l['object']].matrix_world.copy() for l in L};J={}
for name,pose in(('folded',PARKED),('spread',dict(CATAPULT,flaps=0))):
 state(O,**pose);J[name]=[]
 for l in L:
  if l['group'] not in('position','formation','strobe'):continue
  M=O[l['object']].matrix_world@rest[l['object']].inverted();r=M.to_3x3();a=Vector(l['axis']);J[name].append(dict(group=l['group'],color=l['color'],p=yv(M@Vector(l['p'])),n=yv(r@Vector(l['n'])),a=yv(r@a),w=round(l['area_cm2']/1e4/max(.02,2*a.length)/2,4),k=l.get('k',1.)))
json.dump(dict(about='Lens patches of the F/A-18F in two poses. p centre, n outward direction, a half length, w half width, in metres and glTF axes. Origin on the deck, midway between the main wheels.',**J),open(out,'w'),separators=(',',':'));print({k:len(v) for k,v in J.items()},J['folded'][-6]['p'],J['spread'][-6]['p'])
