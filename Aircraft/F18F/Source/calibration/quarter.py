from solve import *
c=(693,433)
L=[('nose',NT,(851,596),1),('fin S rear',FR,(59.5,94),1),('fin S front',FF,(82,89),1),('fin P front',m(FF),(603,96.5),1),('fin P rear',m(FR),(566,101),.7),('antenna',an,(457.5,314),1),('windshield base',CF,(690,407),.5)]
X=np.array([l[1] for l in L]); uv=np.array([l[2] for l in L],float); w=np.array([l[3] for l in L])
cams=[((25,-12,0),(2,0,0),3000),((35,-20,0),(2,0,0),5000),((18,-8,0),(2,0,0),1800)]
x=fit(X,uv,w,c,cams); np.save('quarter.npy',x)
for l,r in zip(L,proj(x,X,c)-uv): print(f'{l[0]:14}',r.round(1))
print('camera',cam(x)[0].round(2),'f',round(np.exp(x[6])))
M=[('main hub S',(178,756),-1.72),('main bottom S',(205,819),-1.605),('nose hub S',(589,804),-.30),('nose bottom S',(598,850),-.215)]
rng=np.random.default_rng(0); B=[[at_y(q,u,c,y) for n,u,y in M] for q in (fit(X,uv+rng.normal(0,1.5,uv.shape),w,c,cams[:1]) for _ in range(30))]; sd=np.array(B).std(0)
for i,(n,u,y) in enumerate(M): print(n,at_y(x,u,c,y).round(3),'+-',sd[i].round(3))
# contact height if the station is taken from the side photo
o,d=ray(x,(205,819),c); print('main contact z at X=.353:',(o+d*((.353-o[0])/d[0])).round(3)); o,d=ray(x,(598,850),c); print('nose contact z at X=6.15:',(o+d*((6.15-o[0])/d[0])).round(3))
