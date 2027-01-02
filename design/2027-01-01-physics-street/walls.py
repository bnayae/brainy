# The dry stone walls and the arch at the top, stone by stone: middle, size, turn, which shape.
import numpy as np
from land import *
def stones():
    r=np.random.default_rng(7); O=[]
    for k,((ax,az),(bx,bz),h) in enumerate(WALLS):
        a,b=np.array([ax,az]),np.array([bx,bz]); d=b-a; L=np.hypot(*d); d/=L; t=-np.arctan2(d[1],d[0]); bl=.56; hc=.245; n=int(round(h/hc))
        for j in range(n):
            x=-r.uniform(0,bl*.5)
            while x<L:
                w=bl*r.uniform(.7,1.4); s,e=max(x,0),min(x+w,L); x+=w
                if e-s<.1: continue
                lim=h*(1-.20*(.5+.5*np.sin(x*1.3+k))-.12*r.random())
                if (j+1)*hc>lim+.14: continue
                p=a+d*(s+e)/2; O.append(((p[0],min(Y(*(a+d*s)),Y(*(a+d*e)))+(j+.42)*hc,p[1]),(e-s-.012,hc*r.uniform(.94,1.02),.40*r.uniform(.9,1.1)),t,int(r.integers(3))))
    # the arch at the top
    x,z=TOP; R=2.1; B=HIGH
    for s in (-1,1):
        for j in range(6): O.append(((x+s*R,B+.24+j*.47,z),(.62*r.uniform(.94,1.06),.46,.72*r.uniform(.94,1.06)),0.,int(r.integers(3))))
    m=13
    for i in range(m): q=np.pi*(i+.5)/m; O.append(((x+R*np.cos(q),B+2.95+R*np.sin(q),z),(.60,.50,.72*r.uniform(.94,1.06)),(0.,q),int(r.integers(3))))
    for s in (-1,1):
        for j in range(4):
            for i in range(5-j): O.append(((x+s*(R+.66+i*.62),B+.24+j*.47,z+r.uniform(-.05,.05)),(.60*r.uniform(.9,1.02),.46,.66*r.uniform(.9,1.1)),0.,int(r.integers(3))))
    return [(c,s,(t if not isinstance(t,tuple) else 0.),(k if not isinstance(t,tuple) else (k,t[1]))) for c,s,t,k in O]
if __name__=='__main__': print(len(stones()))
