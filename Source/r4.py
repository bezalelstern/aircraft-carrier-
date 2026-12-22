for d in (-1,1):
 # aft projecting wings with chamfered lower margins
 a=box('Quarter • outer face',(17.14,d*30.73,13.62),(23.68,1.19,5.55),'05',.15)
 for j in range(9):
  cut(a,box('profile',(10.05+j*1.91,d*30.73,12.18),(1.03 if j%3 else 1.34,2.36,1.39),'05',.16))
 box('Quarter • cantilever bed',(17.14,d*24.95,11.19),(23.62,10.46,.78),'05',.21)
 box('Quarter • deck return',(17.14,d*30.6,16.47),(23.92,1.67,.28),'05',.06)
 box('Quarter • end wall',(5.61,d*24,13.67),(.76,13.45,5.64),'05',.1)
 for x in [6.4,12.1,17.7,23.4,28.1]:
  beam('Quarter • gusset',(x,d*16.23,7.2),(x,d*25.4,11.06),.38,'05',6)
 box('Quarter • inner wall',(28.65,d*24,13.66),(.65,13.75,5.49),'05',.1)
