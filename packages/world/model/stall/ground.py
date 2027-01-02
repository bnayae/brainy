"""What the stand does to the stones before it: the light on them and its shadow. The painting divided by the street as the game
draws it without the stand (nude), so that 2 x street x this is the painting. ground.png, and where it lies"""
import numpy as np,json
from PIL import Image,ImageDraw
from scipy import ndimage as ni
from cam import on
from pic import pic
O=lambda f:np.asarray(pic(f).resize((1536,2730),Image.LANCZOS)).astype(np.float32)
G=O('nude');C=O('clean');D=O('drawing')
def mask(f):
    m=Image.new('L',(1536,2730),0);f(ImageDraw.Draw(m));return np.asarray(m)>0
K=1536/864
def R(d,a): d.polygon([(x*K,y*K) for x,y in a],fill=255)
def E(d,x,y,rx,ry): d.ellipse([(x-rx)*K,(y-ry)*K,(x+rx)*K,(y+ry)*K],fill=255)
# on the game: the circles, the girl, the number, what stands behind
rings=lambda d:[E(d,x,988,142,100) for x in(182,433,685)]
badG=mask(lambda d:(E(d,122,672,26,28),R(d,[(770,390),(864,390),(864,520),(770,520)])))
# on the painting: the van, the box and the sack
van=mask(lambda d:(R(d,[(30,240),(200,225),(662,225),(800,290),(838,560),(800,600),(742,600),(742,650),(632,650),(632,598),(242,598),(242,652),(130,652),(130,600),(36,590)]),R(d,[(698,612),(838,608),(842,692),(735,700),(698,676)]),E(d,28,811,14,14)))
badD=mask(lambda d:(rings(d),R(d,[(158,600),(704,600),(704,745),(688,800),(658,800),(655,745),(208,745),(206,800),(158,800)]),R(d,[(125,735),(222,735),(235,990),(125,990)]),E(d,122,672,26,28)))
def low(a,ok,s):
    w=ok.astype(np.float32);b=ni.gaussian_filter(w,s);return np.stack([ni.gaussian_filter(a[...,i]*w,s) for i in range(3)],-1)/np.maximum(b,1e-4)[...,None],b
def ratio(P,ok,s):
    a,b=low(P,ok,s);c,_=low(G,ok,s);return (a+2)/(c+2),b
def both(P,ok):
    r=None
    for s in(3.5,7,18,45,110):   # where little is known, what is around it
        q,b=ratio(P,ok,s);k=np.clip(b*3-1.2,0,1)[...,None]
        r=(q,k) if r is None else (r[0]*r[1]+q*(1-r[1]),np.maximum(r[1],k))
    return r[0]
rc=both(C,~(badG|van));rd=both(D,~(badG|van|badD))
# under the circles the street is known on neither: there the clean painting is read on its own, next to its surroundings
a,_=low(C,~van,9);c,_=low(G,~badG,60);rr=(a+2)/(c+2);m=ni.gaussian_filter((badG).astype(np.float32),10)[...,None];rc=rc*(1-m)+rr*m
# the shadow under the board is only in the drawing
y,x=np.mgrid[:2730,:1536];s=np.clip((y/K-735)/16,0,1)*np.clip((850-y/K)/75,0,1)*np.clip((x/K-165)/70,0,1)*np.clip((725-x/K)/70,0,1)
r=rc*(1-s[...,None])+np.minimum(rc,rd)*s[...,None]
# under the van itself it is dark
u=ni.gaussian_filter((van&(y>560*K)).astype(np.float32),8)[...,None];r=r*(1-u*.55)
# where the circle shone, nothing is known of it
q=ni.gaussian_filter(mask(lambda d:E(d,182,985,168,128)).astype(np.float32),14)[...,None];r=1+(r-1)*(1-q)
r=np.where((y[...,None]>600*K),r,ni.gaussian_filter(r,(14,30,0)))
# and it ends softly
e=np.clip((y/K-575)/40,0,1)*np.clip((1230-y/K)/170,0,1)*np.clip(x/K/50,0,1)*np.clip((864-x/K)/50,0,1);r=1+(r-1)*e[...,None]
box=(0,int(570*K),1536,int(1235*K));r=r*np.minimum(1,2/np.maximum(r.max(-1,keepdims=True),1e-3))   # twice as bright is the most, in the same colour
t=np.clip(r/2*255,0,255)[box[1]:box[3],box[0]:box[2]]
Image.fromarray(t.astype(np.uint8)).resize((1024,round(1024*t.shape[0]/t.shape[1])//4*4),Image.LANCZOS).save('ground.png')
# a plane that lies on the ground: a picture that was seen from there is straight only if each point of it says where it is
n=(9,9);gx,gy=np.meshgrid(np.linspace(0,1,n[0]),np.linspace(0,1,n[1]));q=np.stack([box[0]+gx*(box[2]-box[0]),box[1]+gy*(box[3]-box[1])],-1)
p=on(q,1,.012);json.dump(dict(box=box,corners=np.round(p[[0,0,-1,-1],[0,-1,0,-1]],4).tolist()),open('ground.json','w'))
