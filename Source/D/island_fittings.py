"""F03 step 2, runs in Blender: small parts on the island walls, as sources of rust and dirt runs. Adds them to island_drips.json."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent;exec(open(HERE_/'lib.py').read());J=json.loads((HERE_/'island_drips.json').read_text());F={k:[] for k in'spfa'}
for o in visible():
 w=verts(o);a,b=w.min(0),w.max(0);c=(a+b)/2;d=b-a
 if not(57<c[0]<97 and -46.5<c[1]<-7.5 and 20.3<a[2]<75) or o.data.materials[0].name.startswith(('Tractor','Chock','Chain')) or d.max()>2.6 or d.max()<.12 or col(o).name[:2] in('52',):continue
 for k,i,sg in(('s',1,-1),('p',1,1),('f',0,1),('a',0,-1)):
  j=1-i;F[k].append([round(float(c[j]),2),round(float(a[2]),2),round(float(d[j]),2),round(float(b[2]-a[2]),2),round(float((b if sg>0 else a)[i]),2)])
J['fit']=F;(HERE_/'island_drips.json').write_text(json.dumps(J,separators=(',',':')));print('FIT',{k:len(v) for k,v in F.items()})
