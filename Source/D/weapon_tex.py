"""F02. Palette maps for the moving weapon parts: 4 x 4 swatches in one material, so that every moving node is one draw call."""
import cv2,numpy as np
from pathlib import Path
T=Path(__file__).resolve().parent/'../Textures';S=256
def hx(h):c=np.array([int(h[i:i+2],16) for i in(0,2,4)])/255;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
CELL={'HG':(hx('8E9496'),.48,0),'WG':((.58,.59,.58),.38,0),'GG':(hx('5C6165'),.55,0),'GM':((.052,.054,.057),.42,.55),'DI':((.014,.016,.018),.9,0),'RD':((.42,.045,.03),.5,0),'CB':((.105,.075,.05),.85,0),'CR':((.45,.41,.33),.85,0),'ST':((.42,.41,.40),.45,.9),'GL':((.012,.02,.026),.08,0),'LG':(hx('A3A8A9'),.42,0),'YL':(hx('F2A900')*.8,.6,0)}
ORDER=list(CELL)
if __name__=='__main__':
 g=cv2.imread(str(T/'Paint_BaseColor.jpg'),0).astype('f')/255;g=cv2.resize(g,(S,S),interpolation=cv2.INTER_AREA);g=g/g.mean();r=cv2.resize(cv2.imread(str(T/'Paint_ORM.jpg')),(S,S),interpolation=cv2.INTER_AREA).astype('f')/255;gn=r[...,1]/r[...,1].mean()
 B=np.zeros((4*S,4*S,3),'f');O=np.ones((4*S,4*S,3),'f');rng=np.random.default_rng(4)
 for i,k in enumerate(ORDER):
  c,ro,me=CELL[k];y,x=divmod(i,4);q=(slice(y*S,y*S+S),slice(x*S,x*S+S));soft=cv2.GaussianBlur(rng.normal(size=(S,S)).astype('f'),(0,0),22);soft=1+soft/soft.std()*.035
  v=np.clip(np.array(c)[None,None]*((g-1)*1.2+1)[...,None]*soft[...,None],0,1);B[q]=np.where(v<=.0031308,v*12.92,1.055*v**(1/2.4)-.055);O[q]=np.stack((np.ones((S,S)),np.clip(ro*gn,.04,1),np.full((S,S),me)),-1)
 cv2.imwrite(str(T/'Weapon_BaseColor.jpg'),(B[...,::-1]*255).round().astype('u1'),[1,94]);cv2.imwrite(str(T/'Weapon_ORM.jpg'),(O[...,::-1]*255).round().astype('u1'),[1,94]);print('swatches',len(ORDER))
