"""E04. Rust under the wires and worn centre line in the deck wear map, measured in the orthographic crop of photo 7694421.
Reads Textures/Wear_Deck_D14.jpg and writes Textures/Wear_Deck.jpg, so it can run again. The map multiplies the paint color."""
import cv2,numpy as np,math
from pathlib import Path
H=Path(__file__).resolve().parent;T=next(p for p in(H.parent/'Textures',H.parents[1]/'Textures') if p.exists());a=cv2.imread(str(T/'Wear_Deck_D14.jpg')).astype('f')/255
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);enc=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-6,1)**(1/2.4)-.055)
h,w=a.shape[:2];L=lin(a);X,Y=np.meshgrid((np.arange(w)+.5)/w*340,42-(np.arange(h)+.5)/h*85);r=np.random.default_rng(4)
def noise(sx,sy):n=cv2.resize(r.random((max(2,int(h/sy)),max(2,int(w/sx)))).astype('f'),(w,h),interpolation=cv2.INTER_CUBIC);return np.clip(n,0,1)
# the old map holds faint plates about a metre from their true place. The plates are geometry now, so fill the map there
PL=[((60.7,16.0),(65.1,11.7)),((71.8,18.8),(77.7,14.3)),((85.7,20.8),(90.3,16.8)),((65.3,-12.6),(68.3,-7.3)),((68.4,-7.6),(71.8,-2.6)),((79.1,-9.2),(81.1,-5.4)),((81.2,-5.6),(83.7,-.8)),((90.2,-8.4),(93.5,-3.0))]
k=np.zeros((h,w),'u1');px=lambda x,y:(int(x/340*w),int((42-y)/85*h))
for p,q in PL:cv2.line(k,px(*p),px(*q),255,34)
for x,y in((59,17.5),(71,19.6),(83.6,21.8)):cv2.circle(k,px(x-.8,y-1),20,0,-1)
L=lin(cv2.inpaint((a*255).round().astype('u1'),k,6,cv2.INPAINT_TELEA).astype('f')/255);g_=cv2.GaussianBlur(k.astype('f')/255,(0,0),3)[...,None];L=lin(a)*(1-g_)+L*g_
fine=.5*noise(6,2.2)+.3*noise(16,4)+.2*noise(1.5,1.5);u=(math.cos(math.radians(9.11)),math.sin(math.radians(9.11)));F=-u[1]*X+u[0]*Y
# rust streaks: ends on the deck, half width at the middle, strength
for (x0,y0),(x1,y1),hw,k in(((60.6,5.6),(61.6,-1.8),.20,.75),((72.6,8.0),(73.9,.0),.34,.8),((85.2,10.0),(86.4,1.9),.62,1.)):
 d=np.array([x1-x0,y1-y0]);n=np.hypot(*d);d/=n;t=((X-x0)*d[0]+(Y-y0)*d[1])/n;o=np.abs((X-x0)*d[1]-(Y-y0)*d[0]);e=hw*np.sin(np.pi*np.clip(t,0,1))**.7+.05
 m=(np.clip((e-o)/.10+.5,0,1)*((t>0)&(t<1))*np.clip(k*(.1+1.0*fine),0,.8))[...,None];L=L*(1-m)+np.array([.055,.21,.60])*m   # blue, green, red
# centre line: scraped by hooks and tires between the wires
line=(F>-8.32)&(F<-7.34);g=np.clip((X-57)/3,0,1)*np.clip((101-X)/6,0,1)*(.45+.55*np.clip((X-60)/10,0,1));m=(line*g*np.clip(3.2*(fine-.30),0,1))[...,None]
L=L*(1-m)+L*np.array([.34,.27,.24])*m
cv2.imwrite(str(T/'Wear_Deck.jpg'),(enc(np.clip(L,0,1))*255).round().astype('u1'),[1,94]);print('wear map written',a.shape)
