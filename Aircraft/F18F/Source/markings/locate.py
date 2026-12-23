"""Where the marking corners picked in the photos land on the airframe. Run: python locate.py tri.npz (written by build.py)"""
import numpy as np
from cams import ray
z=np.load(__import__('sys').argv[1]); P=z['P']; n=list(z['names']); keep=~np.isin(z['OB'],[n.index('F18F_GearExtended_Ref')]); P=P[keep]
a=P[:,0]; e1=P[:,1]-a; e2=P[:,2]-a
def hit(o,d):
    h=np.cross(d,e2); det=(e1*h).sum(1); det=np.where(abs(det)<1e-12,1e-12,det); s=o-a; u=(s*h).sum(1)/det; q=np.cross(s,e1); v=(q@d)/det; t=(e2*q).sum(1)/det
    ok=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(t>.1); return o+d*t[ok].min() if ok.any() else None
if __name__=='__main__':
    c=lambda x,y:((122+x/4)*1.86,(133+y/4)*1.86); f=lambda x,y:(960+x/4,110+y/4)        # zoomed fin pictures
    b=lambda x,y:(280+x/4,255+y/4); s=lambda x,y:(630+x/7.385,370+y/7.375); r=lambda x,y:(640+x/8,370+(y)/8)
    L=dict(stbd={'modex bl':(1065.3,431.5),'modex tr':(1097.9,416.6),'star':(946.7,444.1),'star L':(923,444),'star R':(973,444),'tip TL':b(148,76),'tip BR':b(243,130),'A top':b(258,290),'A bot':b(300,400),'J bot':b(350,505),'J r':b(368,480),'strip top':b(303,293),'strip bot':b(408,462),'lion L':b(455,500),'lion R':b(638,540),'lion top':b(590,425),'lion bot':b(500,560),'VFA L':r(195,140),'VFA R':r(695,130),'VFA top':r(530,115),'VFA bot':r(530,240)},
           port={'modex tl':(251,550),'modex bl':(255,581),'modex tr':(297,541),'modex br':(299,572),'star':(420,562),'tip TL':f(735,112),'tip BL':f(705,203),'tip TR':f(855,88),'tip BR':f(825,165),'A top':f(655,455),'A bot':f(565,630),'J top':f(520,700),'J bot':f(455,850),'strip top':f(598,475),'strip bot':f(440,745),'lion nose':f(240,775),'lion tail':f(372,860),'lion foot':f(175,970),'lion top':f(270,757),'VFA L top':s(165,265),'VFA L bot':s(215,440),'VFA R top':s(585,145),'VFA R bot':s(625,330)})
    for k,q in L.items():
        x=np.load(k+'.npy'); print(k)
        for m,uv in q.items(): h=hit(*ray(x,uv)); print('  %-10s'%m,None if h is None else h.round(2))
