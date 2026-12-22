exec(open('helper').read())
for o in list(sc.objects):
 if o.users_collection[0].name.startswith('06') and not o.name.startswith(('Aft cantilever','Quarter gallery')):drop(o)
# central stepped opening in the aft shell
a=math.pi/2
p=[(-11.95,7.44)]+arc(-10.7,14.88,1.25,2*a,a)+[(-2.7,16.13),(.65,15.87)]+arc(1.05,14.87,1.0,a,0)+[(2.05,14.25)]+arc(2.7,14.25,.65,2*a,3*a)+arc(7.92,12.28,1.32,a,0)+[(9.24,10.65)]+arc(9.67,10.65,.43,2*a,3*a)+arc(11.67,9.08,1.14,a,0)+[(12.81,7.44)]
# bore actual relief
wall=B('Transom • facade',(4.67,0,12.88),(1.65,32.91,11.88))
for target in [wall,get('Hull • topsides')]:
 cut(target,extr('Recess',p,2.17,11.65))
for j in range(6):
 y=3.36+1.33*j
 cut(wall,box('Glazing void',(4.5,y,15.57),(3,1.07 if j<5 else .67,1.09),'06',.18))
B('Window reveal',(5.47,6.61,15.6),(.19,8.65,1.34))
for d in [-1,1]:
 B('Shoulder jamb',(4.88,16.74*d,12.01),(1.35,1.5,9.22))
 B('Vertical reveal',(3.83,15.54*d,12.33),(.22,.13,10.17))
 for y in [3.4,7.65]:
  B('Bay post',(10.96,y*d,10.44),(1.48,.61,6.27))
  B('Bay cross tie',(9.46,y*d,12.33),(5,.45,.49))
 B('Apron riser',(4.88,8.83*d,7.06),(3.5,7.87,1.18))
 shelf=[(.61,5.15),(1.41,4.47),(7.14,4.47),(7.14,13.29),(1.57,13.29),(.61,12.37)]
 extr('Wing balcony',[(x,y*d) for x,y in shelf],6.82,7.62,2)
 for y in [5.32,8.5,11.94]:
  extr('Wing bracket',[(.83,6.87),(5.83,4.52),(5.83,6.92)],y*d-.14,y*d+.14,1)
 rail('Apron edge',(.74,5.25*d),(.74,12.3*d),7.61)
 rail('Apron return',(1.64,13.14*d),(4.65,13.14*d),7.61)
 for y in [1.28,2.88,4.33]:
  B('Fender',(1.66,d*y,3.17),(.58,.39,5.82))
  tube('Fender cross tie',(1.71,d*y,2.27),(5.97,d*y,2.27),.13)
  tube('Fender roller',(1.66,d*y-.38,5.84),(1.66,d*y+.38,5.84),.51,k=24)
 # outboard notched wing
 w=extr('Quarter ear',[(30.7*d,10.93),(33.91*d,13.33),(33.91*d,13.7),(30.7*d,13.7)],5.47,9.66)
 cut(w,beam('Pocket',(4.9,31.94*d,12.93),(10.1,31.94*d,12.93),.53,k=24))
 rail('Outer rim',(5.67,33.75*d),(9.52,33.75*d),13.69)
 rail('Aft rim',(5.59,17.62*d),(5.59,30.89*d),16.54)
B('Stern sill',(3.02,0,6.45),(6.04,10.24,.87))
for h in [1.31,2.23,3.15,4.07,4.99]:
 B('Transom bar',(2.37,0,h),(.98,9.34,.25))
B('Recess • mezzanine',(6.96,-3.7,10.14),(8.7,7.64,.36))
B('Raised deck',(8.65,4.12,7.6),(6.6,9.34,.54))
for y in [-6.83,-.5]:B('Inner stanchion',(5.35,y,8.6),(.36,.33,3.15))
rail('Mezzanine edge',(2.74,-7.46),(2.74,-.1),10.31)
rail('Mezzanine return',(2.74,-.1),(8.7,-.1),10.31)
for y in [-9,-5,-2,0,4,7]:
 B('Aft service bay',(11.36,y,9.95),(.82,1.46,4.29))
