from pathlib import Path
exec(open('/home/claude/work/D/Scripts/lib.py').read())
import pickle
d=[]
for o in visible():
 w=verts(o);k=col(o).name[:2];keep=len(w)<400 or re.match(r'CVN|Landing|Deck •|Round|Hull|Wire|CAT|JBD|Centre',o.name)
 d.append((o.name,k,w.min(0),w.max(0),w if keep else None))
pickle.dump(d,open('/home/claude/work/%s.pkl'%sys.argv[2],'wb'));print(len(d))
