"""Bow galleries and the white line along the deck edge, both from photo 7694421."""
def T(P,*xs):return [P.tx(x) for x in xs]
L=Line([(258.9,19.8),(335.5,12.8)],1);B=Bay('port bow',L);catwalk(B,*T(L,259.6,333.6),ladders=T(L,287.6,318.0),seed=31,dense=1.15,bulwark=[T(L,262,264.5),T(L,300,304)])
bottles(B,*T(L,295.0,297.4));B.done()
L=Line([(258.6,-18.9),(309.0,-15.5),(335.5,-12.8)],-1);B=Bay('starboard bow',L);t1=T(L,309.0)[0]
catwalk(B,*T(L,259.4,309.0),ladders=T(L,279.0),seed=32,dense=1.15,bulwark=[T(L,283,287)]);catwalk(B,t1,T(L,333.6)[0],ladders=T(L,326.0),seed=33,dense=1.1);bottles(B,*T(L,276.0,278.6));B.done()
E_=[('stern',[(6.3,18.3),(31.3,18.3),(31.3,34.7),(38.2,38.5),(47.9,38.5)],1),('port',[(74.1,38.5),(89,38.5)],1),('port',[(89,40.1),(105.1,40.1),(112.4,37),(179.8,37),(201.2,41.6),(226.1,41.6),(258.9,19.8),(335.2,12.8)],1),('port lift aft',[(48.4,38.5),(73.6,38.5)],1),('starboard',[(22.2,-36.4),(52.8,-36.4)],-1),('starboard',[(69.3,-36.4),(90.9,-36.4)],-1),('starboard lift aft',[(91.4,-36.4),(116.6,-36.4)],-1),('starboard',[(117.1,-36.4),(166.6,-36.4)],-1),('starboard lift forward',[(167.1,-36.4),(192.3,-36.4)],-1),('starboard',[(192.8,-36.4),(238.7,-36.4),(258.6,-18.9),(309,-15.5),(335.2,-12.8)],-1)]
for n,p,s_ in E_:
 L=Line(p,s_)
 if n=='stern':a,b=[np.array(q) for q in([(6.3,17.98),(31.62,17.98),(31.62,34.52),(38.28,38.18),(47.9,38.18)],[(6.3,18.22),(31.38,18.22),(31.38,34.66),(38.22,38.42),(47.9,38.42)])]
 else:a,b=L.off(-.38),L.off(-.08)
 M=MB()
 for i in range(len(p)-1):M.prism([tuple(a[i]),tuple(b[i]),tuple(b[i+1]),tuple(a[i+1])],19.985,20.028)
 M.make('Deck edge | %s line'%n,'Marking White')
 # painted coaming on the vertical deck edge above the galleries
 a,b=(L.off(-.05),L.off(.045)) if n!='stern' else ([(6.3,18.25),(31.35,18.25),(31.35,34.68),(38.2,38.45),(47.9,38.45)],[(6.3,18.345),(31.255,18.345),(31.255,34.73),(38.18,38.545),(47.9,38.545)])
 M=MB()
 for i in range(len(p)-1):M.prism([tuple(a[i]),tuple(b[i]),tuple(b[i+1]),tuple(a[i+1])],18.86,19.99)
 M.make('Deck edge | %s coaming'%n,'Haze Gray Hull')
