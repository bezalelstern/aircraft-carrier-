from solve import *
c=(669.5,448.5)
IU=np.array([3.129,1.334,.075])
L=[('nose',NT,(672,605),1),('fin S',FF,(368,22),1),('fin P',m(FF),(998,22),1),('canopy front',CF,(686,328),.5),('intake S',m(IU),(398,496),1),('intake P',IU,(965,498),1),('stab S',np.array([-6.0,-3.58,.03]),(112,541),.4),('stab P',np.array([-6.0,3.58,.03]),(1255,539),.4)]
X=np.array([l[1] for l in L]); uv=np.array([l[2] for l in L],float); w=np.array([l[3] for l in L])
# image x runs to the aircraft's port side
cams=[((d,0,-.3),(0,0,-.3),f) for d,f in((30,3500),(45,6000),(70,9000))]
x=fit(X,uv,w,c,cams); np.save('front.npy',x)
for l,r in zip(L,proj(x,X,c)-uv): print(f'{l[0]:14}',r.round(1))
print('camera',cam(x)[0].round(2),'f',round(np.exp(x[6])))
def at_x(uv_,xx): o,d=ray(x,uv_,c); return o+d*((xx-o[0])/d[0])
fr=.353+.36
print('main tyre S inner/outer',at_x((345,820),fr).round(3),at_x((403,820),fr).round(3),'P',at_x((961,820),fr).round(3),at_x((1019,820),fr).round(3))
print('main bottom S/P at X .5',at_x((374,894),.5).round(3),at_x((990,894),.5).round(3))
print('nose tyres',at_x((609,870),6.4).round(3),at_x((648,870),6.4).round(3),at_x((707,870),6.4).round(3),at_x((749,870),6.4).round(3))
print('nose oleo width',(at_x((689,860),6.2)-at_x((664,860),6.2)).round(3))
