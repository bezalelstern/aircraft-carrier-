"""D16. Island weather bands and radar arrays, bow surface, anchors (R-03, R-06, R-07, R-08)."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read())
exec(open(HERE_/'d16a.py').read())
if (HERE_/'d16b.py').exists():exec(open(HERE_/'d16b.py').read())
bad=health();print('open or inverted',len(bad),bad[:8])
save('D16','Radar arrays, weather bands, bow surface, anchors')
