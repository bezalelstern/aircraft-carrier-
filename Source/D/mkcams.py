"""Collect every solved reference camera in ship coordinates -> cameras.json"""
import sys,json,numpy as np,cv2
sys.path.insert(0,'/home/claude/work/audit/island');sys.path.insert(0,'/home/claude/work/audit/hull/s')
import os
from sfm import C,cams,pp,unpack
z=np.load('/home/claude/work/audit/island/sfm.npz');cp,_=unpack(z['x']);O=np.array((76.0,-28.55,20))  # island origin corrected from the overhead photo
F={'55':'55-Port.jpg','1':'1-Starboard.jpg','10':'10-Oblique.jpg','18':'18-Aft.jpg','38':'38-Forward.jpg','0':'0-Bow.jpg','412':'high7694412.jpg','413':'high7694413.jpg','17':'17.jpg','z37':'z37.jpg'}
out={}
for j,c in enumerate(cams):
 R=cv2.Rodrigues(cp[j,:3])[0];cc=-R.T@cp[j,3:6]*100+O
 x0,y0,s,W,H=C[c];out['I_'+c]=dict(R=R.tolist(),C=cc.tolist(),f=float(np.exp(cp[j,6])*1000),w=W,h=H,photo=F[c],crop=[x0,y0,900/s if 0 else 0,0])
os.chdir('/home/claude/work/audit/hull/s')
from scipy.spatial.transform import Rotation as Rr
import z37,r1cam,r18cam,resect
for n,q,wh,ph in [('H_port',z37.q,(4760,2681),'z37.jpg'),('H_starboard',r1cam.q,(4880,1840),'1-Starboard.jpg'),('H_stern',r18cam.q,(2000,1600),'18-Aft.jpg')]:
 out[n]=dict(R=Rr.from_rotvec(q[3:6]).as_matrix().tolist(),C=q[:3].tolist(),f=float(np.exp(q[6])*1000),w=wh[0],h=wh[1],photo=ph)
# overhead: pinhole fitted to the tie-down lattice solution
from met import *
g=np.array([(u,v) for u in np.arange(240,1950,45.) for v in np.arange(500,880,30.)])
L=lat(g);X=np.c_[(L[:,0]-59.85)*2.448+335.45,-(L[:,1]+5.545)*1.512,np.full(len(L),20.)]
q,e=resect.solve(X,g,(1999,1333),(170,-10,1500),(170,0,20),9000)
print('overhead rms',np.sqrt((e**2).mean()),q[:3],np.exp(q[6])*1000)
out['H_deck']=dict(R=Rr.from_rotvec(q[3:6]).as_matrix().tolist(),C=q[:3].tolist(),f=float(np.exp(q[6])*1000),w=1999,h=1333,photo='high7694421.jpg')
st=json.load(open('/home/claude/work/stern_cams.json'))
for n,k,wh,ph in(('S_stern413','a',(1999,1333),'high7694413.jpg'),('S_stern18','c',(2000,1600),'18-Aft.jpg')):
 q=np.array(st[k]);out[n]=dict(R=Rr.from_rotvec(q[3:6]).as_matrix().tolist(),C=q[:3].tolist(),f=float(np.exp(q[6])*1000),w=wh[0],h=wh[1],photo=ph)
del out['H_stern']
json.dump(out,open('/home/claude/work/D/Scripts/cameras.json','w'),indent=1);print({k:(np.round(v['C']).tolist(),round(v['f'])) for k,v in out.items()})
