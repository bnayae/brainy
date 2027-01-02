# What is frozen into the ice, as distances, so that it is sharp at every size: a piece of 6 x 6 metres that repeats.
# Red: the long cracks. Green: the bubbles. Blue: the fine ones that lie only on top.
import sys,numpy as np; from scipy import ndimage as nd; from PIL import Image,ImageDraw
OUT=sys.argv[1]; N=1024; K=2; M=6.; P=N*K/M; r=np.random.default_rng(12)
def sheet(draw):
    i=Image.new('L',(N*K*3,N*K*3),0); d=ImageDraw.Draw(i); draw(d); a=np.asarray(i)>127; n=N*K; t=np.zeros((n,n),bool)
    for x in range(3):
        for y in range(3): t|=a[y*n:(y+1)*n,x*n:(x+1)*n]
    return t
def far(t,reach):
    q=np.pad(t,200,'wrap'); d=(nd.distance_transform_edt(~q)-nd.distance_transform_edt(q)+.5)[200:-200,200:-200]/P/reach; d=np.clip(.5-d*.5,0,1); return d.reshape(N,K,N,K).mean((1,3))
def walk(a,b,t,n,step,wob):
    Q=[(a,b)]
    for i in range(n):
        if r.random()<.10: t+=r.choice((-1,1))*r.uniform(.25,.6)
        t+=r.normal(0,wob); a+=np.cos(t)*step; b+=np.sin(t)*step; Q.append((a,b))
    return Q,t
def long(d):
    o=N*K
    for i in range(7):
        a,b,t=r.uniform(o,2*o),r.uniform(o,2*o),r.uniform(0,6.28); Q,_=walk(a,b,t,r.integers(26,44),P*.16,.10); d.line(Q,fill=255,width=3,joint='curve')
        for _ in range(3):
            j=r.integers(4,len(Q)-2); R,_=walk(*Q[j],np.arctan2(Q[j+1][1]-Q[j][1],Q[j+1][0]-Q[j][0])+r.choice((-1,1))*r.uniform(.5,1.1),r.integers(5,13),P*.12,.10); d.line(R,fill=255,width=3,joint='curve')
def fine(d):
    o=N*K
    for i in range(46):
        Q,_=walk(r.uniform(o,2*o),r.uniform(o,2*o),r.uniform(0,6.28),r.integers(3,9),P*.09,.16); d.line(Q,fill=255,width=2,joint='curve')
def bubbles(d):
    o=N*K; C=[(r.uniform(o,2*o),r.uniform(o,2*o)) for _ in range(34)]
    for i in range(620):
        c=C[r.integers(len(C))]; f=r.random()<.72; a=c[0]+r.normal(0,P*.20) if f else r.uniform(o,2*o); b=c[1]+r.normal(0,P*.20) if f else r.uniform(o,2*o); s=P*min(.034,.007+r.exponential(.0075)); d.ellipse([a-s,b-s,a+s,b+s],fill=255)
a=np.stack([far(sheet(long),.06),far(sheet(bubbles),.03),far(sheet(fine),.04)],-1); Image.fromarray((a*255).round().astype('uint8')).save(OUT+'/frozen.avif',quality=72,subsampling='4:4:4',speed=4)
Image.fromarray((a*255).astype('uint8')).save('/tmp/fr.png')
import os; print(os.path.getsize(OUT+'/frozen.avif')//1000)
