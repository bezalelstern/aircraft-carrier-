exec(open('helper').read())
# openings behind the 3 lift faces, with radiused head & floor corners
shell=get('Hull • topsides')
for x,d,y in [(106.8,-1,36.4288),(183.9,-1,36.4288),(62.7,1,38.45)]:
 back=min([o for o in sc.objects if o.name.startswith('Hangar aperture')],key=lambda o:abs(o.location.x-x))
 for o in list(sc.objects):
  if o.name.startswith('Hangar shutter rib') and abs(o.location.x-x)<11:drop(o)
 a=math.pi/2;w=9.78;r=1.18
 outline=arc(x+w-r,9.42+r,r,-a,0)+arc(x+w-r,16.73-r,r,0,a)+arc(x-w+r,16.73-r,r,a,2*a)+arc(x-w+r,9.42+r,r,2*a,3*a)
 for obj in (back,shell):
  cut(obj,extr('Hangar opening',outline,11.8*d,23.8*d,1,'05'))
 B('Recessed shutter',(x,12.01*d,13.05),(19.4,.52,7.3),'05')
 for u in [-8.1,-5.4,-2.7,0,2.7,5.4,8.1]:
  B('Shutter joint',(x+u,12.3*d,13.05),(.14,.27,7.12),'05')
 B('Lift • threshold',(x,16.29*d,9.39),(18.7,8.7,.18),'05')
 for q in [-1,1]:
  B('Lift • jamb',(x+q*10.29,d*19.3,13.27),(.5,2.63,8.41),'05')
  extr('Cheek plate',[(d*19.03,17.61),(d*19.03,14.26),(d*26.8,17.61)],x+q*10.29-.18,x+q*10.29+.18,0,'05')
 for xx in np.arange(x-9.1,x+10,2.02):
  B('Lift • underbeam',(xx,(y-7.86)*d,18.56),(.22,14.66,.56),'04')
 B('Lift • fascia',(x,d*(y-.24),18.51),(25.27,.39,.72),'04')
# back the three edge galleries with lightweight structural supports and projecting ledges
for a,b,d,y in [(35,91,-1,36.43),(121,170,-1,36.43),(198,236,-1,36.43),(107,178,1,36.95),(39,49,1,38.45),(77,88,1,38.45)]:
 B('Gallery • channel',((a+b)/2,d*(y-.17),17.25),(b-a,.28,.2),'05')
 for x in np.arange(a+1,b-.4,3.85):
  extr('Web • tapered support',[(d*(y-4.96),14.67),(d*(y-4.96),17.89),(d*(y-.32),17.89),(d*(y-.32),17.42)],x-.09,x+.09,0,'05')
# secondary gallery returns
for x,w,d,y in [(45,11,-1,35.52),(141.8,11,-1,35.52),(208,10,-1,35.52),(123,10,1,38.05),(157,10,1,38.14),(233,9,-1,35.52)]:
 B('Gallery • landing',(x,d*(y-.99),15.95),(w,3.7,.3),'05')
 rail('Gallery • rail',(x-w/2,d*(y+.81)),(x+w/2,d*(y+.81)),16.09,'05',1.02)
 for sign in (-1,1):
  xx=x+sign*(w/2-.33)
  extr('Gallery • return',[(d*(y-5.92),13.57),(d*(y-5.92),15.88),(d*(y+.76),15.88),(d*(y+.76),15.43)],xx-.18,xx+.18,0,'05')
# port underside step & outboard opening edge returns
for x,d,z,dy,w in [(131,-1,11.08,27.1,7.5),(159,-1,11.08,27.1,6),(169,1,11.08,28,12),(139,1,11.08,28,6.5),(93,1,11.08,28.6,5)]:
 B('Recess • projected shelf',(x,dy*d,z),(w+.16,2.61,.29),'05')
 rail('Recess • guard',(x-w*.48,d*(dy+1.24)),(x+w*.48,d*(dy+1.24)),z+.13,'05',.81)
