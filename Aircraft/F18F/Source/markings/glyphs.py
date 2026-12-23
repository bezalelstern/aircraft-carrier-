"""Stencil-free block letters with cut corners, and an original lion drawing. All shapes are drawn here, none are traced."""
import cairocffi as C,numpy as np,math
W,T,K=.60,.165,.17                      # letter width, stroke and corner cut, as a share of letter height
def _poly(ch):
    a,b=T/2,W-T/2; lo,hi=T/2,1-T/2; m=.5; k=K
    return {'0':[([(a+k,lo),(b-k,lo),(b,lo+k),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,lo+k)],1)],
     '1':[([(W/2+.05,0),(W/2+.05,1)],0),([(W/2+.05,hi),(W/2-.11,hi-.10)],0)],
     '2':[([(a,hi-k-.06),(a,hi-k),(a+k,hi),(b-k,hi),(b,hi-k),(b,m+.10),(b-.04,m-.01),(a+.03,lo+.21),(a,lo+.12),(a,lo),(W,lo)],0)],
     '3':[([(a,hi-k-.06),(a,hi-k),(a+k,hi),(b-k,hi),(b,hi-k),(b,m+k*.8),(b-k*.8,m),(b,m-k*.8),(b,lo+k),(b-k,lo),(a+k,lo),(a,lo+k),(a,lo+k+.06)],0),([(b-k*.8,m),(a+.12,m)],0)],
     '4':[([(b-.05,0),(b-.05,1)],0),([(b-.05,1-T*.4),(a,.32),(W,.32)],0)],
     '5':[([(W,hi),(a,hi),(a,m+.07),(b-k,m+.07),(b,m+.07-k),(b,lo+k),(b-k,lo),(a+k,lo),(a,lo+k),(a,lo+k+.05)],0)],
     '6':[([(b,hi-k-.04),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,lo+k),(a+k,lo),(b-k,lo),(b,lo+k),(b,m+.05-k*.9),(b-k,m+.05),(a,m+.05)],0)],
     '7':[([(0,hi),(b,hi),(b,hi-.10),(a+.14,0)],0)],
     '8':[([(a+k,lo),(b-k,lo),(b,lo+k),(b,m-k*.7),(b-k*.7,m),(b,m+k*.7),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,m+k*.7),(a+k*.7,m),(a,m-k*.7),(a,lo+k)],1),([(a+k*.7,m),(b-k*.7,m)],0)],
     '9':[([(a,lo+k+.04),(a,lo+k),(a+k,lo),(b-k,lo),(b,lo+k),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,m-.05+k*.9),(a+k,m-.05),(b,m-.05)],0)],
     'A':[([(a,0),(a+.10,hi-.03),(a+.16,hi),(b-.16,hi),(b-.10,hi-.03),(b,0)],0),([(a+.05,.33),(b-.05,.33)],0)],
     'V':[([(a,1),(W/2,T*.55),(b,1)],0)],'F':[([(a,0),(a,hi),(W-.02,hi)],0),([(a,m+.02),(b-.02,m+.02)],0)],
     'J':[([(b,1),(b,lo+k),(b-k,lo),(a+k,lo),(a,lo+k),(a,lo+k+.10)],0)],'-':[([(a-.02,m),(b+.02,m)],0)]}[ch]
def _surf(w,h,H): s=C.ImageSurface(C.FORMAT_A8,w,h); c=C.Context(s); return s,c
def _out(s): s.flush(); w,h,t=s.get_width(),s.get_height(),s.get_stride(); return np.frombuffer(bytes(s.get_data()),np.uint8).reshape(h,t)[:,:w].copy()
def text(t,H=512,gap=.17):
    """alpha image of a line of text, H pixels high; returns image and width over height"""
    wd=sum(W for _ in t)+gap*(len(t)-1); s,c=_surf(math.ceil(wd*H),H,H); c.translate(0,H); c.scale(H,-H); c.set_line_width(T); c.set_line_join(C.LINE_JOIN_MITER); x=0
    for ch in t:
        c.save(); c.rectangle(x,0,W,1); c.clip()
        for pts,cl in _poly(ch):
            c.move_to(x+pts[0][0],pts[0][1]); [c.line_to(x+p,q) for p,q in pts[1:]]; cl and c.close_path(); c.stroke()
        c.restore(); x+=W+gap
    return _out(s),wd
def lion(H=640):
    """Walking lion facing left, with one raised, tufted tail. Original drawing in the box 0..1.5 x 0..1."""
    A=1.5; s,c=_surf(int(A*H),H,H); c.scale(H,H)
    def blob(p):                                             # closed Catmull-Rom curve
        n=len(p); c.move_to(*p[0])
        for i in range(n):
            a,b,d,e=p[i-1],p[i],p[(i+1)%n],p[(i+2)%n]; c.curve_to(b[0]+(d[0]-a[0])/6,b[1]+(d[1]-a[1])/6,d[0]-(e[0]-b[0])/6,d[1]-(e[1]-b[1])/6,*d)
        c.fill()
    def spline(p,n=16):
        p=np.array(p,float); q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); o=[]
        for i in range(1,len(q)-2):
            for t in np.linspace(0,1,n,endpoint=False): a,b,d,e=q[i-1:i+3]; o.append(.5*(2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t**3))
        return o+[q[-2]]
    def limb(p):                                             # points with a width: x, y, w
        for x,y,w in spline(p): c.arc(x,y,max(w,.01)/2,0,2*math.pi); c.fill()
    blob([(.44,.40),(.60,.345),(.80,.375),(1.00,.36),(1.15,.385),(1.225,.47),(1.20,.575),(1.08,.60),(.92,.575),(.76,.615),(.60,.665),(.47,.60)])      # body
    # mane: locks swept back from the face
    lock=[(.30,.17),(.36,.06),(.43,.15),(.52,.08),(.545,.19),(.655,.17),(.625,.285),(.725,.32),(.66,.40),(.735,.49),(.625,.50),(.645,.615),(.54,.575),(.52,.69),(.445,.60),(.385,.68),(.35,.565),(.27,.60),(.275,.47)]
    c.move_to(*lock[0])
    for k in range(1,len(lock)): a,b=lock[k-1],lock[k]; m=((a[0]+b[0])/2+.018,(a[1]+b[1])/2+.012); c.curve_to(*m,*m,*b)
    c.close_path(); c.fill()
    blob([(.335,.185),(.415,.20),(.44,.32),(.40,.43),(.31,.475),(.225,.485),(.205,.455),(.155,.425),(.115,.375),(.135,.335),(.20,.315),(.245,.235)])    # head
    c.move_to(.36,.215); c.curve_to(.35,.13,.40,.115,.425,.135); c.curve_to(.45,.17,.43,.22,.41,.25); c.fill()
    limb([(.53,.54,.21),(.42,.68,.135),(.30,.755,.095),(.215,.835,.075),(.175,.885,.075),(.115,.895,.055)])
    limb([(.62,.56,.21),(.635,.70,.125),(.60,.82,.085),(.585,.905,.075),(.515,.925,.055)])
    limb([(1.06,.49,.27),(1.125,.62,.17),(1.165,.72,.095),(1.115,.80,.07),(1.135,.90,.075),(1.065,.925,.055)])
    limb([(1.00,.50,.24),(.985,.64,.15),(.955,.735,.09),(.875,.80,.07),(.87,.90,.075),(.80,.925,.055)])
    limb([(1.17,.43,.075),(1.27,.445,.055),(1.36,.38,.045),(1.375,.27,.042),(1.32,.18,.04),(1.325,.10,.04)])
    blob([(1.30,.13),(1.265,.075),(1.31,.005),(1.40,.01),(1.415,.065),(1.36,.12)])
    c.set_operator(C.OPERATOR_CLEAR); c.arc(.245,.33,.013,0,2*math.pi); c.fill(); c.set_line_width(.012); c.move_to(.12,.418); c.curve_to(.17,.425,.21,.43,.25,.405); c.stroke(); c.set_operator(C.OPERATOR_OVER)
    im=_out(s); return im,A
if __name__=='__main__':
    import cv2
    a,_=text('0123456789',200); b,_=text('VFA-213',200); d,_=text('AJ',200); l,_=lion(400); g=np.zeros((840,1300),np.uint8); g[10:210,10:10+a.shape[1]]=a[:,:1290]; g[220:420,10:10+b.shape[1]]=b; g[220:420,1000:1000+d.shape[1]]=d; g[430:830,10:610]=l; cv2.imwrite('ref/gl.png',255-g)
