import record as r
from record import Path,csv
r.historic=True
titles="""First complete silhouette
Keel and bulbous bow
Stem and forward supports
Stern galleries
Quarter extensions
Deck-edge recesses
Transom openings
Aircraft lift bays
Bow plating and ribs
Flight deck markings
Revised projections
Terraces and trusses
Equipment platforms
Lift guides and thresholds
Island superstructure
Bridge glazing
Mast and rigging
Bridge wings and returns
Antenna platforms
Shelter and hull number
Bow profile correction
Stem and transom frames
Port bridge windows
Starboard galleries""".splitlines()
parent=None
for i,(k,title) in enumerate(zip('Base A01 A02 A03 A04 A05 A06 A07 A08 B01 B02 B03 B04 B05 C01 C02 C03 C04 C05 C06 A09 A10 C07 C08'.split(),titles,strict=True)):
 view='wide' if i<10 and i!=8 else ('bow' if k.startswith('A') else 'edge' if k.startswith('B') else 'island')
 r.archive(k,parent,title,Path(f'Snapshots/Ford-{k}.blend'),view,'2026-12-22')
 parent=k
for i in range(3):r.flatten(Path(f'Frames/intro{i}.png'),Path(f'Frames/intro{i}.jpg'))
parent=None
for row in csv.DictReader(open('measurements.csv')):
 if row['View']!='Hero':continue
 k=row['Round']
 r.archive(k,parent,'Ocean study',Path(f'Snapshots/{k}.html'),'Hero','2026-12-23',Path(f'Frames/{k}Hero.jpg'),row)
 parent=k
