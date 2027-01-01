# The wall of a vessel, painted: long flat cells that lie along the flow, each with its nucleus. It repeats in both directions.
import numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G
H,W=2048,2048; g=np.random.default_rng(11); CX,CY=7,4   # across, along; one picture is CX cells round and CY long
y,x=np.mgrid[0:H,0:W]; u=x/W*CX; v=y/H*CY
pts=[(i+.5*(j%2)+g.uniform(-.13,.13),j+.5+g.uniform(-.14,.14)) for j in range(CY) for i in range(CX)]; 
def per(f,sx,sy,s):
    q=np.random.default_rng(s).normal(size=(1024,1024)); q=np.asarray(Image.fromarray(np.tile(G(q,(sy,sx),mode='wrap'),(1,1)).astype('f4')).resize((W,H),Image.BICUBIC)); return q/q.std()
wu=u+.10*per(0,26,60,1)+.03*per(0,9,22,2); wv=v+.07*per(0,40,40,3)
d=[]; 
for a,b in pts:
    du=(wu-a+CX/2)%CX-CX/2; dv=(wv-b+CY/2)%CY-CY/2; d.append(np.hypot(du*1.0,dv*.86)+.16*np.abs(dv)**2*0)
d=np.stack(d); o=np.argsort(d,0); d1=np.take_along_axis(d,o[:1],0)[0]; d2=np.take_along_axis(d,o[1:2],0)[0]; who=o[0]; edge=(d2-d1)
ss=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1))
lin=lambda h:np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
tone=g.uniform(0,1,len(pts))[who]; A_=np.array(pts); du=(wu-A_[who,0]+CX/2)%CX-CX/2; dv=(wv-A_[who,1]+CY/2)%CY-CY/2
line=1-ss(.010,.045,edge); rim=ss(.03,.07,edge)*(1-ss(.07,.20,edge)); dome=ss(.0,.55,edge)
lit=np.clip(-du*.9-dv*.25,-1,1)             # the light falls from one side, as on the other places
c=lin('#b8455a')[None,None]*np.ones((H,W,1)); c=c+(lin('#cf6070')-c)*(tone*.55)[...,None]; c=c+(lin('#9c3450')-c)*((tone<.3)*.35)[...,None]
c=c+(lin('#e88e8c')-c)*(dome*.38*(.55+.45*lit))[...,None]; c=c+(lin('#8a2a48')-c)*((1-dome)*.34*(.5-.5*lit))[...,None]; c=c+(lin('#f2a8a0')-c)*(rim*.34*ss(-.2,.5,lit))[...,None]
brush=per(0,2.2,26,5)*.5+per(0,7,60,6)*.5; c=c*(1+.022*brush)[...,None]
sx=u+.03*per(0,60,80,8); sy=v+.03*per(0,60,80,9); Du=(sx-A_[who,0]+CX/2)%CX-CX/2; Dv=(sy-A_[who,1]+CY/2)%CY-CY/2   # the nuclei stay smooth
n=np.hypot(Du/.135,Dv/.17); nuc=1-ss(.86,1.0,n); c=c+(lin('#8f3a63')-c)*(nuc*.72)[...,None]; c=c+(lin('#c8698a')-c)*(nuc*(1-ss(.1,.75,np.hypot((Du+.04)/.135,(Dv+.05)/.17)))*.55)[...,None]; ring=np.exp(-((n-1.0)/.07)**2); c=c+(lin('#7a2848')-c)*(ring*.45)[...,None]
c=c+(lin('#5f1a36')-c)*(line*.88)[...,None]
Image.fromarray((np.clip(c,0,1)*255).astype('u1')).save('b/wall.png'); print('ok')
