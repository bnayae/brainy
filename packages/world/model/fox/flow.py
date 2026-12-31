"""Which way the fur lies, and what grows where."""
import numpy as np
from scipy.spatial import cKDTree
from body import HEAD
def H(p):  # from how the head is written, to where it is on the body
    c0,c,s=map(np.array,HEAD); return (np.array(p,float)-c0)*s+c
# lines the fur follows, from the nose backwards and down the legs: points, and how far each reaches
S=[('head',[H((41.8,44.2,0)),H((37,45.4,0)),H((33.5,47.2,0)),H((29,49.5,0)),(20.5,43.8,0),(14,38.6,0),(3,37.6,0),(-8,38,0),(-18,37.6,0),(-27,35,0),(-36,31.5,0),(-46,24.5,0),(-55,17,0),(-61.5,12.2,0)]),
('jaw',[H((40,41.6,0)),H((35,41.2,0)),H((30,40.4,0)),(24,36.5,0),(22.4,30,0),(17,23.6,0),(8,22.6,0),(-4,24.8,0),(-13,25.5,0)]),
('cheek',[H((40.5,43,1.2)),H((36,43.4,2.3)),H((32,43.4,4.2)),H((28,42.2,6.1)),H((24.6,40.2,6)),(16,33,6.6),(6,31,6.8),(-6,31,6.2),(-15,31,6),(-22,30,3),(-33,26,5),(-44,20,6),(-54,14.5,3.5),(-61,12.2,0)]),
('fore',[(13,32,6.4),(9.5,24,7),(10,17,6.4),(11.4,11,6),(12.2,5,5.8),(16,1.5,5.4)]),('fore in',[(11,25,2),(10,17,2.4),(11.2,11,2.6),(12.2,5,2.8),(16,1.5,3.2)]),
('hind',[(-14,33,6.8),(-11.5,24,8),(-13.5,18,6.8),(-19.6,12.6,6),(-18,6,5.8),(-13.5,1.5,5.6)]),('hind in',[(-13,24,2),(-14.5,17,2.6),(-19.5,12,2.8),(-18,6,3),(-13.5,1.5,3.4)]),
('ear',[H((28,48,3.4)),H((26.6,52.6,4.2)),H((25.4,56.6,4.9))])]
def lines():
    P,D=[],[]
    for _,l in S:
        l=np.array(l,float)
        for a,b in zip(l,l[1:]):
            n=max(2,int(np.linalg.norm(b-a)/.8)); t=(np.arange(n)+.5)/n; P.append(a+(b-a)*t[:,None]); D.append(np.tile((b-a)/np.linalg.norm(b-a),(n,1)))
    P,D=np.vstack(P),np.vstack(D); m=np.array([1,1,-1]); return np.vstack([P,P*m]),np.vstack([D,D*m])
def flow(V,N):
    P,D=lines(); d,i=cKDTree(P).query(V,k=10); w=1/(d**3+.05); f=(D[i]*w[...,None]).sum(1); f-=N*(f*N).sum(1,keepdims=True); f/=np.linalg.norm(f,axis=1,keepdims=True)+1e-9
    _,j=cKDTree(V).query(V,k=24)
    for _ in range(4): f=f[j].mean(1); f-=N*(f*N).sum(1,keepdims=True); f/=np.linalg.norm(f,axis=1,keepdims=True)+1e-9
    return f
