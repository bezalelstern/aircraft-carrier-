p=open('prev.py').read().replace('17.5,17.9','17.5,17.46').replace('5.3,27,29.85,30.45','5.3,29,29.85,30.45')
p=p.replace("json.dump(M",open("extra").read()+"\njson.dump(M")
p=p.replace("r=1","r=1").replace("x,d*(u-.52),8.3,21.9,1.68,9.9","x,d*17.94,8.3,21.9,.55,9.9")
p=p.replace("t=np.unique", "t=np.unique").replace("np.linspace(.965,1,25)","np.linspace(.965,1,32),1-np.geomspace(.00003,.002,12)")
p=p.replace('for i in range(len(d)-1):','''for i in range(len(d)-1):''').replace('if z[i]<8.4 else 1','if z[i]<8.4 else 3')
p=p.replace(' loft(n,rings,True,(0,0,0))',''' # denser, ordered transverse bands for hangar recesses
 if d[0,0]==0:
  loc=np.array([q for q in t])
  for x0,sign in [(62.7,1),(106.8,-1),(183.9,-1)]:
   for edge in [x0-10.65,x0+10.65]:
    loc=np.r_[loc,(edge-5.3)/324.18]
  # apply dedicated door jambs in local face groups instead of cutting low stations
  rs=[]
  for ring in rings:
   h=ring[0][2];r=ring[:len(t)]
   orig=np.array(r);x=orig[:,0];u=orig[:,1]
   tx=x.copy()
   for c,sign in [(62.7,1),(106.8,-1),(183.9,-1)]:
    for x0 in (c-10.72,c+10.72):
     j=np.searchsorted(t,(x0-5.3)/324.18)
     tx[j-1:j+1]=[x0-.085,x0+.085]
   side=np.interp(tx,x,u)
   a=np.c_[tx,side,np.full(len(tx),h)];b=a.copy();b[:,1]*=-1
   for c,sign in [(62.7,1),(106.8,-1),(183.9,-1)]:
    mask=abs(tx-c)<10.72
    if h>=8.4:
     (a if sign<0 else b)[mask,1]=sign*17.8
   rs.append(list(a)+list(b[::-1]))
  rings=rs
 loft(n,rings,True,(0,0,0))''')
# at waterline preserve seam and interpolate horizontal station change into upper portion
p=p.replace('tx[j-1:j+1]=[x0-.085,x0+.085]', 'tx[j-1:j+1]=x[j-1:j+1]*(1-min(h/7,1))+np.array([x0-.085,x0+.085])*min(h/7,1)')
p=p.replace('side=np.interp(tx,x,u)','assert min(np.diff(tx))>0,(h,tx[np.diff(tx,append=1e6)<0]);side=np.interp(tx,x,u)')
# refine bulb tip with rounded sections
p=p.replace('y=P(f,w)(t)\n   rings','''y=P(f,w)(t)
   if h<-.1:
    k=t>.992
    r=(1-t[k])/.008
    y[k]=w[-1]+(w[-3]-w[-1])*(r**.54)
   rings''')
open('ship.py','w').write(p)
