"""The living fox, in centimetres: x forward, y up, z to its right. One closed skin out of rounded shapes that melt together."""
import numpy as np
from skimage.measure import marching_cubes
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def cone(p,a,ra,b,rb,flat=1.):
    """A rounded cone from a to b. flat: how wide it is to the side for its height."""
    a,b=np.array(a,float),np.array(b,float); q=p-a; q=q*np.array([1,1,1/flat]); d=(b-a)*np.array([1,1,1/flat]); t=np.clip((q@d)/(d@d),0,1); return (np.linalg.norm(q-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t))*min(1,flat)
def ball(p,c,r):
    r=np.array(r,float)*np.ones(3); q=(p-np.array(c,float))/r; l=np.linalg.norm(q,axis=-1); return (l-1)*r.min()
def unit(v): v=np.array(v,float); return v/np.linalg.norm(v)
def spline(P,n=9):
    """A smooth line through the points, with its thickness."""
    P=np.array(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); out=[]
    for a,b,c,d in zip(Q,Q[1:],Q[2:],Q[3:]):
        for t in np.arange(n)/n: out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.vstack([out,P[-1:]])
def tube(p,P,flat=1.,n=9):
    S=spline(P,n); lo,hi=S[:,:3].min(0)-S[:,3].max()-3,S[:,:3].max(0)+S[:,3].max()+3; m=np.all((p>lo)&(p<hi),-1); d=np.maximum(np.maximum(lo-p,p-hi).max(-1),0)+2.9; q=p[m]
    if len(q): d[m]=np.min([cone(q,a[:3],a[3],b[:3],b[3],flat) for a,b in zip(S,S[1:])],0)
    return d
EAR=dict(base=(26.9,48.3,3.0),tip=(25.3,56.9,4.9),face=(.80,.05,.60),wide=2.95)
def ear(p):
    b,t=np.array(EAR['base']),np.array(EAR['tip']); L=np.linalg.norm(t-b); u=unit(t-b); n=np.array(EAR['face']); n=unit(n-(n@u)*u); v=np.cross(u,n); q=p-b; U,V,N=q@u/L,q@v,q@n
    c=np.clip(U,0,1); w=EAR['wide']*(1-c**1.7)*(1+.10*np.sin(c*np.pi)); bend=.16*V**2-.25   # a shell that is open to the front
    return smax(smax((np.abs(N-bend)-(.55-.2*c))*.75,(np.abs(V)-w)*.85,.6),(-.15-U)*L,.5)
HEAD=((28.8,46.2,0),(25.9,43.4,0),1.16)   # its middle as it is written here, where that is on the body, and how big
def head(p):
    c0,c,s=np.array(HEAD[0]),np.array(HEAD[1]),HEAD[2]; p=(p-c)/s+c0
    h=ball(p,(28.6,46.0,0),(5.2,4.4,4.4))                               # skull
    h=smin(h,tube(p,[(30.5,45.6,0,3.5),(33.5,44.8,0,2.75),(37.5,43.9,0,1.95),(41.0,43.3,0,1.35)],.95,4),1.5)   # muzzle
    h=smin(h,tube(p,[(30.0,43.0,0,2.3),(34.5,42.3,0,1.5),(39.6,41.95,0,.85)],.95,4),1.1)                        # lower jaw
    h=smin(h,tube(p,[(31.4,44.0,2.3,2.2),(28.4,42.9,3.5,2.6),(25.6,41.2,4.3,1.7)],1,4),1.8)                     # cheek and its ruff
    h=smin(h,ball(p,(32.6,47.3,1.8),(1.7,1.0,1.2)),1.2)                 # brow
    h=smax(h,-ball(p,(34.0,46.0,3.05),(1.45,.9,1.0)),.6)                # where the eye lies
    h=smin(h,ball(p,(41.75,43.85,0),(.95,.8,.95)),.5)                   # nose
    return smin(h,ear(p),1.1)*s
def right(p):
    """Everything on one side, the middle included. The other side is its mirror."""
    d=tube(p,[(-20.5,32.6,0,4.6),(-15,31.8,0,6.9),(-7,31.4,0,7.1),(2,30.7,0,7.4),(10,30.4,0,8.0),(16,31.0,0,7.2)],.80)   # rump, loins and ribs
    d=smin(d,tube(p,[(11,33.0,0,6.0),(17,36.0,0,6.1),(21.5,39.6,0,5.6),(25,42.6,0,4.8)],.86),3)                            # neck
    d=smin(d,tube(p,[(15.5,27.6,0,4.2),(19.8,31.5,0,4.8),(22.3,36.5,0,4.5)],.9),3)                                        # the fur of the chest
    d=smin(d,head(p),2.6)
    f=cone(p,(11.6,29.2,3.8),4.9,(8.8,23.2,4.7),3.2,.8); f=smin(f,tube(p,[(8.8,23.2,4.7,3.1),(9.8,17.5,4.6,2.35),(11.4,11.4,4.3,1.85),(12.0,7.5,4.3,1.6),(12.4,3.8,4.3,1.6)],1,5),1.6)
    f=smin(f,cone(p,(12.7,2.9,4.3),1.85,(15.3,1.8,4.4),1.55),1.0)
    for i,z in enumerate((3.0,3.95,4.9,5.8)): f=smin(f,ball(p,(16.4+(.5 if i in(1,2) else 0),1.25,z),(1.4,1.1,.66)),.4)
    d=smin(d,f,2.6)
    g=tube(p,[(-15.6,30.5,3.2,6.6),(-12.2,25.4,4.2,5.0),(-10.6,21.2,4.8,3.5)],.8,5); g=smin(g,tube(p,[(-10.6,21.4,4.8,3.3),(-15.0,16.6,4.6,2.45),(-19.4,12.4,4.4,1.85),(-18.4,8,4.4,1.6),(-17.4,3.8,4.4,1.6)],1,5),1.8)
    g=smin(g,cone(p,(-17.0,2.9,4.4),1.85,(-14.4,1.8,4.5),1.55),1.0)
    for i,z in enumerate((3.1,4.05,5.0,5.9)): g=smin(g,ball(p,(-13.3+(.5 if i in(1,2) else 0),1.25,z),(1.4,1.1,.66)),.4)
    d=smin(d,g,2.6)
    return smin(d,tube(p,[(-20,33.4,0,3.2),(-27,31.6,0,3.9),(-35,27.4,0,5.4),(-43,22.2,0,6.0),(-51,17.4,0,4.9),(-57,14.2,0,2.7),(-61,12.4,0,.5)],1),2.4)
def field(p): q=p.copy(); q[...,2]=np.abs(q[...,2]); return right(q)
def skin(h=.45):
    x,y,z=np.arange(-63,46,h),np.arange(-1.2,61,h),np.arange(-14*1.0,14+h,h); z=z-z.mean(); X=np.stack(np.meshgrid(x,y,z,indexing='ij'),-1).astype(np.float32); v=np.concatenate([field(X[i:i+24]) for i in range(0,len(x),24)])
    V,F,_,_=marching_cubes(v,0,spacing=(h,h,h)); V=V+np.array([x[0],y[0],z[0]]); return V,F
if __name__=='__main__':
    import sys; V,F=skin(float(sys.argv[1]) if len(sys.argv)>1 else .45); np.savez('skin.npz',V=V,F=F); print(V.shape,F.shape,V.min(0),V.max(0))
