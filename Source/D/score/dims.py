"""Measured photo dimensions against geometry read from the two model files."""
import json,re,numpy as np
from pts import load,model
T=[]
def build(m):
 D=load(m);M=model(m);o=np.array([77.2,-26.25,20]) if m=='C08' else np.array([76.0,-28.55,20]);r={}
 g=lambda rx:[(n,)+D[n] for n in D if re.match(rx,n)]
 # deck
 w=np.vstack([q[4] for q in g(r'Centreline')])[:,:2];c=w-w.mean(0);u=np.linalg.svd(c,full_matrices=False)[2][0];r['Landing angle, deg']=abs(np.degrees(np.arctan(u[1]/u[0])))
 a=w.mean(0)
 for i in(1,2,3):
  p=g(r'Wire %d  \|  pendant'%i)[0][4][:,:2];c=p.mean(0);v=np.linalg.svd(p-c,full_matrices=False)[2][0];s=np.linalg.solve(np.c_[u,-v],c-a);r['Wire %d at centreline, X'%i]=(a+u*s[0])[0]
 for i in range(1,5):
  p=g(r'JBD %02d  \|  six plates'%i)[0][4][:,:2];h=p[:,:];q=(p.min(0)+p.max(0))/2
  e=p[:4];d=e[1]-e[0];d2=e[2]-e[1];L=d if np.linalg.norm(d)>np.linalg.norm(d2) else d2;ang=abs(np.degrees(np.arctan2(L[0],L[1])));ang=min(ang,180-ang);ang=min(ang,abs(90-ang));r['Deflector %d rotation, deg'%i]=ang;r['Deflector %d centre'%i]=q
  t=g(r'CAT %02d  \|  track bed'%i)[0][4][:,:2];lo=t[t[:,0]<t[:,0].mean()].mean(0);hi=t[t[:,0]>t[:,0].mean()].mean(0);r['Catapult %d after end'%i]=lo;r['Catapult %d length'%i]=np.linalg.norm(hi-lo)
 for n in('Starboard aft','Starboard forward','Port aft'):a_,b_=D[n][1:3];r['Lift '+n.lower()+', centre X']=(a_[0]+b_[0])/2
 x=g(r'Service centres')[0][4][:,0]
 for i,t in enumerate((125.3,156.5,198.0)):r['Weapons elevator %d, X'%(i+1)]=x[np.argsort(abs(x-t-2))[:8]].mean() if m=='C08' else x[np.argsort(abs(x-t))[:8]].mean()
 r['Bow deck half width']=(M['bow deck corner port'][1]-M['bow deck corner stbd'][1])/2
 n=g(r'CVN 78')[0];r['Bow number centre Y']=(n[2][1]+n[3][1])/2;r['Bow number after edge X']=n[2][0]
 # sides
 q=g(r'Port • recessed unit');r['Port CIWS, X']=np.mean([(k[2][0]+k[3][0])/2 for k in q])
 op={'C08':{1:[(162.9,175.1),(135.6,142.4),(90.4,95.6)],-1:[(127.1,134.9),(155.9,162.1),(63.4,68.6)]},}.get(m)
 if op is None:
  op={1:[],-1:[]}
  for k in D:
   if '• lining' in k:a_,b_=D[k][1:3];op[1 if a_[1]>0 else -1].append((a_[0],b_[0]))
 for s,t,n in((1,99.6,'port aft'),(1,178.0,'port large'),(1,207.5,'port small'),(-1,63.0,'stbd upper'),(-1,75.5,'stbd aft'),(-1,126.0,'stbd boat bay 1'),(-1,204.5,'stbd boat bay 2'),(-1,217.1,'stbd working bay')):r['Opening %s, centre X'%n]=min([(a_+b_)/2 for a_,b_ in op[s]],key=lambda v:abs(v-t))
 # stern and tower
 r['Auxiliary tower dome']=M['auxiliary tower dome top']
 rd=g(r'Deck \| round-down');r['Round-down drop']=float(np.ptp(np.sort(rd[0][4][:,2])[[0,-1]])-.42) if rd else 0.
 # bow
 k=[q for q in g(r'Hull • (red bottom|keel)') if q[2][2]<-10][0][4];r['Bulb width']=np.ptp(k[(k[:,0]>324)][:,1])
 r['Boot-top upper edge Z']=g(r'Hull • boot-top')[0][3][2] if g(r'Hull • boot-top') else np.nan
 r['Anchor bolster X']=np.mean([(q[2][0]+q[3][0])/2 for q in g('Anchor bolster')]) if g('Anchor bolster') else np.nan
 for n,rx in(('Edge mast X','Edge mast • column'),('Whip aft X',r'Whip aft$'),('Whip forward X',r'Whip forward$')):
  q=g(rx);r[n]=(q[0][2][0]+q[0][3][0])/2 if q else np.nan
 # island in island axes
 L=lambda p:M[p]-o
 r['Island position']=o[:2];r['Mast head dome top, height']=L('mast head dome top')[2];r['Upper yard height']=L('upper yard port end')[2];r['Lower yard height']=L('lower yard port end')[2]
 r['Upper yard stbd reach']=L('upper yard stbd end')[1];r['Upper yard port reach']=L('upper yard port end')[1];r['Lower yard stbd reach']=L('lower yard stbd end')[1];r['Lower yard port reach']=L('lower yard port end')[1]
 r['Truck top disc height']=max(q[3][2] for q in g(r'Truck . cap'))-20
 F={}
 for q in g(r'Face \d+ • border'):F.setdefault(q[0][5:7],[]).append((q[2]+q[3])/2)
 for i,n in(('00','Lower forward array'),('03','Upper forward array'),('01','Lower port-aft array'),('04','Upper port-aft array')):r[n+' centre']=np.mean(F[i],0)-o
 r['Lower radar face bottom height']=L('lower radar face, stbd bottom corner')[2]
 r['Roof edge height']=[q for q in g(r'Crown • perimeter|Crown \| roof edge')][0][2][2]-20
 return r
z=json.load(open('photo_island.json'))
P={'Landing angle, deg':(9.1,.1),'Wire 1 at centreline, X':(60.8,.7),'Wire 2 at centreline, X':(73.0,.7),'Wire 3 at centreline, X':(85.7,.7),
**{'Deflector %d rotation, deg'%i:(0,2.5) for i in range(1,5)},**{'Deflector %d centre'%(i+1):(c,1.0) for i,c in enumerate([(203.5,-19.4),(203.4,3.3),(111.7,18.9),(93.3,32.4)])},
**{'Catapult %d after end'%(i+1):(c,1.0) for i,c in enumerate([(226.9,-17.7),(225.8,4.4),(131.8,20.5),(113.5,32.5)])},**{'Catapult %d length'%i:(106.8,.5) for i in range(1,5)},
'Lift starboard aft, centre X':(104.0,.7),'Lift starboard forward, centre X':(179.7,.7),'Lift port aft, centre X':(61.0,.7),'Weapons elevator 1, X':(125.3,.7),'Weapons elevator 2, X':(156.5,.7),'Weapons elevator 3, X':(198.0,.7),
'Bow deck half width':(12.8,.4),'Bow number centre Y':(0,.4),'Bow number after edge X':(319.8,.4),'Port CIWS, X':(169,1.5),
'Opening port aft, centre X':(99.6,3),'Opening port large, centre X':(178,3),'Opening port small, centre X':(207.5,3),'Opening stbd upper, centre X':(63,3),'Opening stbd aft, centre X':(75.5,3),'Opening stbd boat bay 1, centre X':(126,3),'Opening stbd boat bay 2, centre X':(204.5,3),'Opening stbd working bay, centre X':(217.1,3),
'Auxiliary tower dome':((56.4,-40.0,27.9),1.5),'Round-down drop':(1.35,.4),'Bulb width':(4.9,.4),'Boot-top upper edge Z':(2.3,.3),'Anchor bolster X':(322,1.5),'Edge mast X':(242.5,2),'Whip aft X':(78.1,1.5),'Whip forward X':(123.4,1.5),
'Island position':((76.0,-28.55),1.0),**{k:(v[0],v[1]) for k,v in z.items()}}
import sys
LAST='D07'
A,B=build('C08'),build(LAST);rows=[]
f=lambda v:'missing' if np.any(np.isnan(np.atleast_1d(v))) else ', '.join('%.2f'%q for q in np.atleast_1d(v))
for k,(t,tol) in P.items():
 ea,eb=[np.linalg.norm(np.atleast_1d(R[k])-np.atleast_1d(t)) for R in(A,B)];rows.append(dict(name=k,photo=f(t),tol=tol,c08=f(A[k]),d05=f(B[k]),ec=None if np.isnan(ea) else float(ea),ed=None if np.isnan(eb) else float(eb),okc=bool(ea<=tol+.005),okd=bool(eb<=tol+.005)))
 print('%-36s %-20s ±%-4s | %-22s %s | %-22s %s'%(k,f(t),tol,f(A[k]),'OK' if rows[-1]['okc'] else 'x ',f(B[k]),'OK' if rows[-1]['okd'] else 'x '))
print(len(rows),'C08',sum(r['okc'] for r in rows),'D05',sum(r['okd'] for r in rows));json.dump(rows,open('dims_'+LAST+'.json','w'))
