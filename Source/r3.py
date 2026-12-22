# Stepped stern galleries and undercuts
for d in [-1,1]:
 for y in (6.6,10.2,13.7):
  box('Stern • knee web',(4.22,y*d,5.89), (2.3,.22,1.38))
  beam('Stern • diagonal',(1.48,y*d,6.63),(5.65,y*d,4.11),.17,k=8)
 for j in range(5):
  y=d*(5.7+j*2.36)
  box('Stern • gallery pier',(4.69,y,8.66),(.67,.27,3.26))
 box('Stern • half landing',(3.33,d*8.15,10.08),(4.14,6.52,.39),rad=.13)
 box('Stern • brow',(3.54,d*9.24,14.81),(2.84,6.87,.58),rad=.2)
 beam('Stern • arch',(3.88,d*11.49,12.04),(3.88,d*8.41,15.99),.62,k=8)
 box('Stern • transom foot',(1.64,d*10.44,6.91),(.38,10.91,.68))
for y in [-4.7,-2.34,0,2.34,4.7]:
 box('Transom • projecting frame',(1.76,y,3.16),(1.7,.44,5.63),rad=.1)
for z in [1.29,2.6,3.91,5.22]:beam('Transom • crossmember',(1.67,-4.86,z),(1.67,4.86,z),.18)
box('Transom • center mezzanine',(3.29,0,11.3),(4.28,8.81,.43),rad=.18)
for y in [-3.74,3.74]:box('Stern • support',(3.12,y,8.92),(.52,.46,4.52))
