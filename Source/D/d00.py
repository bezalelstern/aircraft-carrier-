from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
add_cameras()
g=hidden('98   D00 | 2016 yard state, service shelter')
n=0
for o in visible():
 if col(o).name[:2] in('32','29') and base(o).startswith(('Shelter','Drum •','Cabinet • utility')):retire(o,g);n+=1
print('Hidden shelter parts',n)
save('D00','Baseline cameras, 2016 shelter hidden')
