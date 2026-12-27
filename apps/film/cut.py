"""Join rendered shots in the order of the render manifest. python3 cut.py DIR film.mp4"""
import json,subprocess,sys
from pathlib import Path
d,o=Path(sys.argv[1]),sys.argv[2];book=d/'Manifest.json'
S=json.loads((book if book.exists() else Path(__file__).resolve().parent/'Shots.json').read_text())['shots']
fs=[f for s in S for f in sorted(d.glob(s['id']+'-*.jpg'))];l=d/'list.txt';l.write_text(''.join(f"file '{f.resolve()}'\nduration {1/24}\n" for f in fs))
subprocess.run(['ffmpeg','-v','error','-y','-r','24','-f','concat','-safe','0','-i',str(l),'-r','24','-c:v','libx264','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-movflags','+faststart',o],check=True);print(len(fs),'frames',o)
