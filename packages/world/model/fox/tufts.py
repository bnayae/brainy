"""Locks of fur that stand out of the skin, so its edge is hair. Each wears the coat of the spot it grows from."""
import numpy as np
from scipy.spatial import cKDTree
from flow import H
from body import HEAD
rng=np.random.default_rng(11)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def plan(V,N):
    """How long the hair is, and how much it stands out."""
    x,y,z=V[:,0],V[:,1],np.abs(V[:,2]); c0,c,s=map(np.array,HEAD); h=(V-c)/s+c0; hx,hy=h[:,0],h[:,1]; up=N[:,1]
    L=np.full(len(V),2.2); lift=np.full(len(V),.10); m=np.ones(len(V))
    def put(w,l,k): 
        nonlocal L,lift; L=L*(1-w)+l*w; lift=lift*(1-w)+k*w
    put(ss(-22,-32,x),4.6,.24); put(ss(-46,-54,x),5.0,.16)
    put(ss(-.2,-.8,up)*ss(-14,-8,x)*ss(18,12,x)*ss(18,22,y),3.0,.30)              # belly
    put(ss(13,18,x)*ss(.1,.6,N[:,0])*ss(42,38,y)*ss(22,26,y),4.2,.32)             # chest
    put(ss(8,16,x)*ss(.2,.7,up)*ss(33,37,y),3.2,.20)                             # nape
    ch=ss(29.6,27.4,hx)*ss(23.5,25,hx)*ss(46,43.5,hy)*ss(38,40,hy); put(ch,3.6,.34)
    put(ss(-15,-20,x)*ss(18,24,y)*ss(-.1,-.5,N[:,0]),3.4,.34)                     # the back of the thighs
    put(ss(10.5,8.5,x)*ss(4,6,x)*ss(14,18,y)*ss(27,24,y)*ss(0,-.5,N[:,0]),2.8,.34)     # the elbow
    m*=1-ss(17.5,14,y); m*=1-ss(29.5,31,hx)*ss(38,40,hy); m*=1-ss(48.3,49.3,hy)*ss(24,25,hx)
    return L,lift,m
def grow(V,N,f,count=1500):
    L,lift,m=plan(V,N); p=m*(.25+lift*3.4)/ (1); p=p/p.sum(); idx=[]; taken=np.zeros(len(V),bool); T=cKDTree(V); order=rng.choice(len(V),len(V),replace=False,p=np.maximum(p,1e-12)/np.maximum(p,1e-12).sum())
    for i in order:
        if len(idx)>=count: break
        if taken[i] or m[i]<.3: continue
        idx.append(i); taken[T.query_ball_point(V[i],max(.62,L[i]*(.42-lift[i]*.72)))]=True
    P,Nn,R,W,I=[],[],[],[],[]
    for k,i in enumerate(idx):
        n,t=N[i],f[i]; b=np.cross(n,t); a=rng.normal(0,.16); t=t*np.cos(a)+b*np.sin(a); b=np.cross(n,t); l=L[i]*rng.uniform(.75,1.2); w=l*rng.uniform(.13,.19); q=lift[i]*rng.uniform(.7,1.3)
        r=V[i]-n*.35-t*l*.12; g=b*rng.normal(0,.08)*l
        pts=[r-b*w,r+b*w,r+t*l*.5+n*(l*q*.75+.35)-b*w*.72,r+t*l*.5+n*(l*q*.75+.35)+b*w*.72,r+t*l*1.15+n*(l*q+.05)+g]
        o=5*k; P+=pts; ns=[n,n,(n-b*.5),(n+b*.5),n+t*.3]; Nn+=[v/np.linalg.norm(v) for v in ns]; R+=[i]*5; I+=[(o,o+3,o+1),(o,o+2,o+3),(o+2,o+4,o+3)]
    return np.array(P),np.array(Nn),np.array(I),np.array(R)
