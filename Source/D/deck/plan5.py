p=open('bplan.py').read().replace("bplan.json","layout5.json")
p=p.replace('[(228,-17.22),(333,-8.2)]','[(229.3,-17.08),(332.7,-8.86)]').replace('[(227.5,3.21),(333,6.15)]','[(227.4,3.18),(332.7,6.21)]').replace('[(131,17.2),(237,25.55)]','[(132.0,17.54),(237.45,26.67)]').replace('[(113.7,30.72),(219.7,30.1)]','[(114.5,30.8),(219.5,30.32)]')
p=p.replace('204.6,204,113.5,94.8','205.55,204.9,114.1,95.44')
p=p.replace('buffer(1.68,cap_style=3)','buffer(1.34,cap_style=2)').replace('M(-1,side*1.62),M(L+.15,side*1.62)','M(0,side*1.525),M(L,side*1.525)').replace('np.arange(0,L,2.9)','np.arange(.06,L,1.14)').replace('side*1.6)],.076','side*1.52)],.076')
p=p.replace("dash('Bow guides',(207,h),(319,h+3.5),.13,1.73,1.95)","dash('Bow guides',(207,h),(322,h+(3.18 if h<-8 else 9.21)),.129,1.72,1.89)")
p=p.replace('3.55-.92*x','3.83-.954*x').replace('320.5+y','320.9+y')
p=p.replace('poly=decks[i].buffer(-.52','poly=decks[i].buffer(-.37').replace(".62,'rust'",".41,'rust'").replace(".42,.37,.37,'ochre'",".29,.27,.28,'ochre'")
p=p.replace('for a,b in zip(coords,coords[1:]):','''for a,b in zip(coords,coords[1:]):
  if abs(a[1]-b[1])<.01 and abs(a[1])>34:continue''')
p=p.replace('for x in [127.3,159,200.3]:','''for x,d,y in lifts:
 for side in [-1,1]:
  dash('Lift edge guides',(x+side*13.57,d*(y-.22)),(x+side*11.23,d*(y-16.4)),.135,.47,.62,'pale')
 dash('Lift edge guides',(x-11.13,d*(y-16.4)),(x+11.13,d*(y-16.4)),.135,.47,.62,'pale')
for x in [127.3,159,200.3]:''')
p=p.replace('for part in decks',"""line('Bow auxiliary datum',octo((233,-6.7),.46,.83,.18),.14)
line('Bow square',octo((238.7,-3.19),.57,.57,.09),.115)
for x in [253.1,277.8,300.12]:
 M=frame(*tracks[1]);t=(x-227.4)*1.0004
 line('Forward stops',[M(t,-4.68),M(t,9.04)],.15,'pale')
 for k in [-1,1]:
  line('Forward parking brackets',[M(t+k*2.55,4),M(t+k*7.85,4),M(t+k*7.85,4.56),M(t+k*2.55,4.56),M(t+k*2.55,4)],.11,'ivory')
for x in [4.7,33,61.3,89.6]:
 dash('Aft parking stripes',(x,12.73),(x+26.6,16.84),.139,1.7,1.47,'pale')
for x in [32.65,55.8,78.2]:
 line('Deck service square',octo((x,14.75),.455,.455,.071),.115)
for part in decks""")
p=p.replace('i*3.048+(j%2)*1.524,j*2.64','i*2.287+(j%2)*1.1435,j*1.524').replace('range(111) for j in range(-14,16)','range(148) for j in range(-24,28)')
exec(p)
