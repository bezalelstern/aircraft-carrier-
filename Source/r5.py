for n,x,y,w in [('Between lifts',131,-1,7.5),('Between lifts',159,-1,6),('Island shoulder',66,-1,5),('Angled deck | middle',169,1,12),('Angled deck | middle',139,1,6.5),('Angled deck | after',93,1,5)]:
 a=get(n)
 cut(a,box('cutter',(x,31*y,12.64),(w,14.5,3.15),'05',.19))
 box('Recess • sill',(x,26*y,11.08),(w+.22,4.8,.18),'05')
 box('Recess • beam',(x,27*y,13.94),(w+.2,.5,.52),'05')
 for u in [-.32,0,.32]:
  box('Recess • mullion',(x+u*w,26.9*y,12.55),(.16,.25,3.07),'05')
for a,b,d,y in [(32,93,-1,36.4288),(120.2,170.51,-1,36.4288),(197.3,238,-1,36.4288),(107,179,1,36.95),(202,225,1,41.6)]:
 box('Gallery • outer girder',((a+b)/2,d*(y-.21),17.69),(b-a,.39,.94),'05')
 for x in np.arange(a+.65,b,3.8):
  beam('Gallery • underside knee',(x,d*(y-4.95),15.04),(x,d*(y-.28),17.64),.15,'05',6)
  box('Gallery • crossbeam',(x,d*(y-1.66),17.87),(.22,3.28,.32),'05')
for x,d,y in [(106.8,-1,36.4288),(183.9,-1,36.4288),(62.7,1,38.45)]:
 for t in [-1,1]:
  box('Lift • column',(x+t*10.36,d*20.95,12.72),(.45,.59,9.35),'05')
 for u in np.arange(-10,10.5,2.5):
  box('Lift • lower stiffener',(x+u,d*22.33,7.32),(.23,.48,1.67),'05')
