"""The picture that one sees through the gate to the mountain: python gate-view.py   It takes /tmp/v3.png, a still of the running place
(2048 x 1152, without words and without whoever plays), and draws the ice of the fall and the clefts of the rock with clear edges.
/tmp/gate.avif goes to assets/town/states, for whoever stands before the gate, and /tmp/small.avif to assets/town/views/states.avif, for the map."""
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
im=Image.open('/tmp/v3.png').convert('RGB'); ox=620; S=3
a=np.asarray(im).astype('f4')/255
# crisper: what has an edge gets it back, and the lines of ink are darker
bl=nd.gaussian_filter(a,(1.6,1.6,0)); a=np.clip(a+(a-bl)*.9,0,1); l=a.mean(-1); dk=np.clip((nd.gaussian_filter(l,5)-l-.05)/.16,0,1)[...,None]; a=a*(1-dk*.45)+np.array([.13,.10,.24])*dk*.45
# the clefts of rock in the snow: clear shapes in two tones with a line of ink, and no soft stain
Y,X_=np.mgrid[0:a.shape[0],0:a.shape[1]]; z=np.zeros(Y.shape,bool)
for p,q,r,t in ((435,450,830,684),(878,412,955,520),(868,560,925,642),(1155,188,1292,410),(1108,570,1155,655),(1288,518,1448,684),(1462,632,1660,684)): z[q:t,p:r]=True
g=nd.gaussian_filter(a.mean(-1),2.2); loc=nd.gaussian_filter(a.mean(-1),34)
def shape(th,least):
    k=nd.gaussian_filter((((loc-g)>th)&z).astype('f4'),2.4)>.5; lb,n=nd.label(k); sz=nd.sum(k,lb,range(1,n+1)); return np.isin(lb,1+np.flatnonzero(sz>least))
out=shape(.085,500); inn=shape(.19,160)&out; c_=nd.gaussian_filter(a,(7,7,0)); sm=lambda k,s=.8: nd.gaussian_filter(k.astype('f4'),s)[...,None]
warm=(c_[...,0]>c_[...,2]*.93)[...,None]; one=np.where(warm,np.array([.52,.34,.46]),np.array([.37,.35,.60])); two=np.where(warm,np.array([.30,.19,.33]),np.array([.20,.18,.38]))
grain=nd.gaussian_filter(np.random.default_rng(3).standard_normal(g.shape),(9,1.4)); grain=(grain/grain.std()>.9)[...,None]*.10
a=a*(1-sm(out))+(one+grain)*sm(out); a=a*(1-sm(inn))+two*sm(inn); ring=nd.binary_dilation(out,iterations=2)&~nd.binary_erosion(out,iterations=1); a=a*(1-sm(ring)*.9)+np.array([.13,.10,.24])*sm(ring)*.9
im=Image.fromarray((np.clip(a,0,1)*255).astype('uint8'))
x0,y0,x1,y1=880,330,1140,700; w,h=(x1-x0)*S,(y1-y0)*S
L=[(352,372),(372,392),(384,418),(380,470),(364,520),(334,578),(312,640),(300,700)]; R=[(468,382),(474,425),(486,470),(480,520),(474,580),(468,640),(462,700)]
def along(P,t):
    P=np.array(P,float); y=P[:,1]; return np.interp(t,y,P[:,0])
ys=np.arange(y0,y1,1/S); lx=along(L,ys)+ox; rx=along(R,ys)+ox
top=368
rng=np.random.default_rng(11)
can=Image.new('RGB',(w,h),(74,118,186)); d=ImageDraw.Draw(can); P=lambda x,y:((x-x0)*S,(y-y0)*S)
ed=lambda u,y: np.interp(y,ys,lx)*(1-u)+np.interp(y,ys,rx)*u
# columns of ice, the far ones first: each hangs from a shelf, is light at its left and dark at its right, and ends in a point
INK=(34,44,92)
def column(u,wd,ya,yb,tone,ink=3.2):
    n=40; t=np.linspace(0,1,n); y=ya+(yb-ya)*t; c=ed(u,y)+2.2*np.sin(t*7+u*30); g=wd*(1-.10*t)*np.clip((1-t)*3.2,0,1)**.6*(1+.10*np.sin(t*17+u*50)); g=np.maximum(g,.2)
    lf=[P(a,b) for a,b in zip(c-g,y)]; rt=[P(a,b) for a,b in zip(c+g,y)]
    d.polygon(lf+rt[::-1],fill=tone[1])
    m=[P(a,b) for a,b in zip(c-g*.30,y)]; d.polygon(lf+m[::-1],fill=tone[0])
    m2=[P(a,b) for a,b in zip(c+g*.45,y)]; d.polygon(m2+rt[::-1],fill=tone[2])
    hl=[P(a,b) for a,b in zip(c[3:-9]-g[3:-9]*.62,y[3:-9])]; d.line(hl,fill=(255,255,255),width=int(1.6*S),joint='curve')
    d.line(lf+rt[::-1],fill=INK,width=int(ink*S*.62),joint='curve')
T=[((214,230,250),(160,190,234),(104,136,206)),((230,241,253),(180,206,242),(120,152,218)),((198,218,247),(144,176,228),(92,122,196))]
for i,u in enumerate(np.linspace(.06,.94,7)): column(u,15+rng.uniform(-2,3),top+4,top+190+rng.uniform(-20,20),T[i%3],2.6)
for i,u in enumerate(np.linspace(.04,.97,8)): column(u,16+rng.uniform(-3,4),top+150+rng.uniform(-14,14),700+40,T[(i+1)%3],2.8)
for i,u in enumerate((.13,.33,.52,.71,.88)): column(u+rng.uniform(-.02,.02),15+rng.uniform(-2,5),top-2,top+rng.uniform(115,215),T[(i*2+1)%3],3.2)
SHELF=[]
for i,u in enumerate((.20,.47,.70,.90)): yy_=top+185+rng.uniform(-10,24); column(u,15+rng.uniform(-1,4),yy_,top+rng.uniform(300,345),T[i%3],3.2); SHELF.append((u,yy_))
for u,yy_ in SHELF:
    c=ed(u,yy_); d.polygon([P(c-17,yy_+5),P(c-9,yy_-5),P(c+6,yy_-6),P(c+17,yy_+4),P(c+9,yy_+9),P(c,yy_+6),P(c-8,yy_+10)],fill=(248,246,252),outline=INK,width=int(1.6*S))
# snow on the edge that it comes over
n=60; t=np.linspace(0,1,n); up=[P(ed(0,top)+(ed(1,top)-ed(0,top))*q,top-3-5*np.sin(q*3.14)) for q in t]; lo=[P(ed(0,top)+(ed(1,top)-ed(0,top))*q,top+9+5*np.sin(q*19+1)+3*np.sin(q*31)) for q in t]
d.polygon(up+lo[::-1],fill=(250,246,250)); d.line(lo,fill=INK,width=int(1.7*S),joint='curve'); d.line(up,fill=INK,width=int(2*S),joint='curve')
m=Image.new('L',(w,h),0); q=ImageDraw.Draw(m); yy=ys[ys>=top-9]; body=[P(a,b) for a,b in zip(np.interp(yy,ys,lx),yy)]+[P(a,b) for a,b in zip(np.interp(yy,ys,rx),yy)][::-1]
q.polygon([P(ed(0,top)-2,top-9),P(ed(1,top)+2,top-9)]+[P(a,b) for a,b in zip(np.interp(yy,ys,rx),yy)]+[P(a,b) for a,b in zip(np.interp(yy,ys,lx),yy)][::-1],fill=255)
# its banks have a line of ink too
for s_ in (lx,rx): d.line([P(a,b) for a,b in zip(s_[ys>=top],ys[ys>=top])],fill=INK,width=int(5*S),joint='curve')
# never over the wall
wall=np.zeros((h,w),bool); wall[int((688-y0)*S):]=True; mm=np.asarray(m).copy(); mm[wall]=0
# above its edge only the snow
ab=np.zeros((h,w),bool); ab[:int((top-3-y0)*S)]=True; mm[ab]=0
c=can.resize((x1-x0,y1-y0),Image.LANCZOS); m=Image.fromarray(mm).resize((x1-x0,y1-y0),Image.LANCZOS)
im.paste(c,(x0,y0),m); im.save('/tmp/v4.png'); im.crop((620,200,1400,800)).save('/tmp/v4c.png')
im.save('/tmp/gate.avif',quality=58,speed=3); im.resize((1024,576),Image.LANCZOS).save('/tmp/small.avif',quality=46,speed=3)
import os; print(os.path.getsize('/tmp/gate.avif'),os.path.getsize('/tmp/small.avif'))
