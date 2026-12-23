for i,(a,b) in enumerate(tracks,1):
 m=segment(a,b);L=math.dist(a,b);g=Group();u=Group();f=Group()
 for d in [-1,1]:
  for t in np.arange(.06,L,1.14):
   g.box(m,t,.998*d,.061,.672,20.023,20.034)
  for t in np.arange(.59,L,1.14):
   for y in [1.79,2.05]:
    P=m(t,d*y);u.rod(z(P,19.998),z(P,20.014),.044,8)
  for t in [0,L]:
   f.box(m,t,d*.357,.31,.61,20.031,20.038)
 g.finish('Cat %d • transverse ticks'%i,'11','ivory')
 u.finish('Cat %d • outer studs'%i,'11','light')
 f.finish('Cat %d • ends'%i,'11','steel')
