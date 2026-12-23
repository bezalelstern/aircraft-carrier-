"""Solve deck positions from the overhead photo and compare. Aircraft origin = deck between the main wheels."""
import sys,json,numpy as np;from scipy.optimize import least_squares
from pathlib import Path;RP=str(Path(__file__).resolve().parents[3])+'/';C=json.load(open(RP+'Source/D/cameras.json'))
def proj(k,P):
 c=C[k];q=(np.asarray(P,float)-c['C'])@np.array(c['R']).T;return np.c_[c['w']/2+c['f']*q[:,0]/q[:,2],c['h']/2+c['f']*q[:,1]/q[:,2]]
def world(P,s):h=s[2];return np.asarray(P,float)@np.array([[np.cos(h),np.sin(h),0],[-np.sin(h),np.cos(h),0],[0,0,1]])+[s[0],s[1],20]
# local points: E-2D nose tip and dome centre, helicopter nose tip, hub and end of the tail
e=np.load('e2d_parts.npz',allow_pickle=True)['v'];d=e[(e[:,2]>4.8)&(abs(e[:,0]+1.7)<4)&(abs(e[:,1])<3.8)];EN=e[e[:,0].argmax()];ED=(d.min(0)+d.max(0))/2;print('E-2D nose',EN.round(2),'dome',ED.round(2))
L={k:np.load(f'mh60{k.lower()}_parts.npz') for k in 'RS'};HP={}
for k in 'RS':v=L[k]['spread_v'];b=v[abs(v[:,1])<.6];HP[k]=(np.array([v[(abs(v[:,1])<.4)&(v[:,2]<2)][:,0].max(),0,1.0]),np.array([-1.08,0,3.4]),np.array([(-7.53-2.94),0,1.55]));print(k,[p.round(2).tolist() for p in HP[k]])
A={'E2-A':([EN,ED],[(1264,614),(1317.1,598)],(214,18.5,np.pi+.13)),'E2-B':([EN,ED],[(1383,664.7),(1328.6,668.1)],(214,4,.17)),
'H2':([HP['R'][0],HP['R'][2]],[(875.9,550.3),(802.7,547.8)],(122,29,0)),'H3':([HP['R'][0],HP['R'][2]],[(1173.1,551.8),(1102.8,550.4)],(180,29,0)),'H4':([HP['S'][0],HP['S'][2]],[(1319.6,511.5),(1253.2,508.6)],(209,38,0)),
'H1':([HP['S'][0],HP['S'][1]],[(510.0,828.2),(510.2,794)],(56,-24,-np.pi/2))}
S={}
for k,(P,q,s0) in A.items():
 r=least_squares(lambda s:(proj('H_deck',world(P,s))-q).ravel(),s0);S[k]=[*r.x[:2],np.degrees(r.x[2])%360];print(k,np.round(S[k],2),'residual px',np.round(r.fun,1))
json.dump(S,open('poses0.json','w'))
