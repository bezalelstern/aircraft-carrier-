from solve import *
c=(669.5,448.5)
L=[('nose',NT,(1296,566),1),('fin rear',FR,(187,327.5),1),('fin front',FF,(269,328),1),('far fin front',m(FF),(322,342),1),('antenna',an,(555.5,445.5),1),('canopy front',CF,(1069,491),1),('canopy rear',CR,(772,448),.7)]
X=np.array([l[1] for l in L]); uv=np.array([l[2] for l in L],float); w=np.array([l[3] for l in L]); cams=[((2,-60,0),(2,0,0),4000),((15,-100,-2),(2,0,0),7000)]
M=[('main axle',(502,645),-1.72),('main bottom',(502,669),-1.605),('nose axle',(912,652.5),-.30),('nose bottom',(912,669.5),-.215)]
x=fit(X,uv,w,c,cams); np.save('side.npy',x); print('rms px',np.sqrt(((proj(x,X,c)-uv)**2).sum(1).mean()).round(2)); base={n:at_y(x,u,c,y) for n,u,y in M}
rng=np.random.default_rng(0); B=[]
for i in range(40):
    y_=fit(X,uv+rng.normal(0,1.5,uv.shape),w,c,cams[:1]); B.append([at_y(y_,(u[0],u[1]+rng.normal(0,1)),c,y) for n,u,y in M])
sd=np.array(B).std(0)
for i,(n,_,_) in enumerate(M): print(n,base[n].round(3),'+-',sd[i].round(3))
q=A[(A[:,1]>.95)&(A[:,2]<.35)&(A[:,0]>1.5)&(A[:,0]<3.6)&(A[:,1]<1.5)]; q=np.unique(q.round(3),axis=0); q=q[np.argsort(-q[:,0])]; print('intake cands',q[:40].tolist())
