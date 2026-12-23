"""D11 to D13. Assign final materials to one zone. argv: round zones(comma) note"""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read())
sys.path.insert(0,str(HERE_));import matlib as ML
from collections import Counter
rnd,zones,note=sys.argv[2:5];zones=zones.split(',');cnt=Counter();ex={}
for o in visible():
 if ML.ZONE.get(col(o).name[:2],'island') not in zones:continue
 n=ML.pick(col(o).name[:2],base(o),0,o.color);o.data.materials.clear();o.data.materials.append(ML.build(n));o['D08 color']=list(o.color);o.color=(*ML.M[n][1],1)
 for p in o.data.polygons:p.material_index=0
 cnt[n]+=1;ex.setdefault(n,Counter())[re.sub(r'[\d.]+','#',base(o))[:24]]+=1
print(rnd,zones,sum(cnt.values()),dict(cnt));[print('  ',k,', '.join(x for x,_ in v.most_common(9))) for k,v in ex.items()]
print('without material',sum(not o.data.materials for o in visible()))
save(rnd,note)
