# The apple tree of the street: branches as tubes, and where its bundles of leaves are. Written to out/tree.pkl.
import numpy as np, pickle
from world import curve
def grow(h,seed,spread,branch=None,keep=None,seg0=9,limit=3,most=420):
    r=np.random.default_rng(seed); segs=[]; tips=[]
    def go(p,d,l,w,dep):
        n=4; P=[p]
        for i in range(n): d=d+r.normal(0,.13,3)+np.array([0,.03 if dep else 0,0]); d/=np.linalg.norm(d); P.append(P[-1]+d*l/n)
        segs.append((np.array(P),np.linspace(w,w*.68,n+1),dep))
        if dep>=5: tips.append(P[-1]); tips.append(P[-3]); return
        if dep>=3: tips.append(P[-1])
        k=3 if dep<2 else 2; a0=r.uniform(0,6.28)
        for j in range(k):
            a=a0+j*2*np.pi/k+r.normal(0,.3); q=r.uniform(.45,.85)*(1.15 if dep==0 else 1)*spread; u=np.cross(d,[0,1,0]); u=u/np.linalg.norm(u) if np.linalg.norm(u)>.1 else np.array([1.,0,0]); v=np.cross(d,u); e=d*np.cos(q)+(u*np.cos(a)+v*np.sin(a))*np.sin(q); e[1]=max(e[1],-.05); e/=np.linalg.norm(e); go(P[-1],e,l*r.uniform(.66,.82),w*.64,dep+1)
    go(np.zeros(3),np.array([.06,1,0.]),h*.30,h*.040,0)
    if branch is not None:
        P=curve([np.array([0,h*.30,0]),*[np.array(b,float) for b in branch]],5); segs.append((P,np.linspace(h*.026,h*.007,len(P)),1)); tips+=list(P[-16:])*3
    V=[];F=[];U=[];k=0
    for P,w,dep in segs:
        if dep>limit: continue
        s=[seg0,7,5,4,3,3][dep]; t=np.gradient(P,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; u=np.cross(t[0],[0,1,0]) if abs(t[0][1])<.9 else np.cross(t[0],[1,0,0]); u/=np.linalg.norm(u); L=0
        for i in range(len(P)):
            u=u-t[i]*(u@t[i]); u/=np.linalg.norm(u); q=np.cross(t[i],u); L+=0 if not i else np.linalg.norm(P[i]-P[i-1]); rr=w[i]*(1+(.55 if dep==0 and i==0 else 0))
            for j in range(s+1): a=2*np.pi*j/s; V.append(P[i]+rr*(np.cos(a)*u+np.sin(a)*q)); U.append((j/s*max(1,round(rr*18)),L))
        for i in range(len(P)-1):
            for j in range(s): a=k+i*(s+1)+j; F+=[[a,a+1,a+s+1],[a+1,a+s+2,a+s+1]]
        k+=len(P)*(s+1)
    T=np.array(tips); T=T if keep is None else T[keep(T)]
    # a bundle for every tip, and more where there is a hole; no two in the same place
    c=T[r.permutation(len(T))]+r.normal(0,.10*h/4.6,(len(T),3)); out=[]
    for p in np.concatenate([c,c+r.normal(0,.3*h/4.6,c.shape)]):
        if len(out)>=most: break
        if not out or np.min(np.linalg.norm(np.array(out)-p,axis=1))>.17*h/4.6: out.append(p)
    C=np.array(out); m=T.mean(0)
    C=np.c_[C,r.uniform(.46,.72,len(C))*h/5,r.uniform(0,6.28,len(C)),r.integers(0,4,len(C))]
    low=T[np.argsort(T[:,1])][:int(len(T)*.7)]; A_=low[r.choice(len(low),30,replace=False)]+np.c_[r.normal(0,.12,30),np.full(30,-.2*h/5),r.normal(0,.12,30)]
    return dict(V=np.array(V,'f4'),U=np.array(U,'f4'),I=np.array(F,'i4'),C=C.astype('f4'),M=m,A=A_.astype('f4'))
HX,HZ=2.15,-4.9
hero=grow(6.0,5,1.0,[(1.5-HX,3.0,-4.5-HZ),(.5-HX,4.55,-3.9-HZ),(-.7-HX,4.75,-3.7-HZ),(-1.5-HX,4.7,-3.6-HZ)],lambda T:~((T[:,0]+HX<-.7)&(T[:,1]<4.45))&~((T[:,0]+HX<1.2)&(T[:,1]<4.2)&(T[:,2]+HZ>-4.6)),limit=4,most=560)
tree=grow(5.0,9,1.05,limit=3,seg0=7,most=230)
pickle.dump(dict(hero=hero,tree=tree),open('/home/user/work/phys/out/tree.pkl','wb'))
for k,t in (('hero',hero),('tree',tree)): print(k,len(t['V']),len(t['I']),'triangles',len(t['C']),'bundles',t['C'][:,:3].min(0),t['C'][:,:3].max(0))
