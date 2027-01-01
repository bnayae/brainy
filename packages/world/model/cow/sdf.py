"""Distance fields in numpy, and a mesh from them (surface nets, laid exactly on the field)."""
import numpy as np
f4=np.float32
def V(*a): return np.array(a,f4)
def ell(p,c,r):
    q=p-V(*c); r=V(*r); a=np.sqrt(((q/r)**2).sum(-1)); b=np.sqrt(((q/(r*r))**2).sum(-1)); return a*(a-1)/np.maximum(b,1e-6)
def sph(p,c,r): return np.sqrt(((p-V(*c))**2).sum(-1))-r
def cap(p,a,b,ra,rb):
    a=V(*a);b=V(*b);ba=b-a;pa=p-a;h=np.clip((pa@ba)/max(float(ba@ba),1e-9),0,1);return np.sqrt(((pa-h[:,None]*ba)**2).sum(-1))-(ra+(rb-ra)*h)
def smin(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*h*k/6
def smax(a,b,k): return -smin(-a,-b,k)
def chain(p,pts,rs,k=.02):
    d=None
    for i in range(len(pts)-1):
        e=cap(p,pts[i],pts[i+1],rs[i],rs[i+1]); d=e if d is None else smin(d,e,k)
    return d
def curve(ctrl,n=7):
    """A soft line through its points."""
    c=np.array(ctrl,float);m=len(c)-1;out=[]
    for i in range(n):
        t=i/(n-1)*m;j=min(int(t),m-1);u=t-j;P=[c[max(j-1,0)],c[j],c[j+1],c[min(j+2,m)]]
        out.append(.5*((2*P[1])+(-P[0]+P[2])*u+(2*P[0]-5*P[1]+4*P[2]-P[3])*u*u+(-P[0]+3*P[1]-3*P[2]+P[3])*u**3))
    return [tuple(x) for x in out]
def Rx(a):c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def Ry(a):c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def Rz(a):c,s=np.cos(a),np.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def grad(f,p,e=.003):
    k=np.array([[1,-1,-1],[-1,-1,1],[-1,1,-1],[1,1,1]],f4);g=sum(q[None]*f(p+q*e)[:,None] for q in k);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
def chunks(f,p,n=60000): return np.concatenate([f(p[i:i+n]) for i in range(0,len(p),n)]) if len(p) else np.zeros(0,f4)
def mesh(f,lo,hi,h):
    lo=np.array(lo,float);hi=np.array(hi,float);C=6;H=h*C
    n=np.ceil((hi-lo)/H).astype(int);ax=[lo[i]+(np.arange(n[i])+.5)*H for i in range(3)]
    cen=np.stack(np.meshgrid(*ax,indexing="ij"),-1).reshape(-1,3).astype(f4);d=chunks(f,cen);near=np.abs(d)<H*1.25
    N=n*C+1;F=np.repeat(np.repeat(np.repeat(np.sign(d+1e-9).reshape(n)*9.,C,0),C,1),C,2).astype(f4);F=np.pad(F,((0,1),)*3,mode="edge")
    idx=np.stack(np.nonzero(near.reshape(n)),-1)*C;off=np.stack(np.meshgrid(*[np.arange(C+1)]*3,indexing="ij"),-1).reshape(-1,3)
    g=(idx[:,None]+off[None]).reshape(-1,3);key=np.unique(g[:,0]*N[1]*N[2]+g[:,1]*N[2]+g[:,2]);g=np.stack([key//(N[1]*N[2]),key//N[2]%N[1],key%N[2]],-1)
    F[g[:,0],g[:,1],g[:,2]]=chunks(f,(lo+g*h).astype(f4))
    S=F<0;c=tuple(slice(0,-1) for _ in range(3))
    acc=np.zeros((*[m-1 for m in F.shape],3),f4);cnt=np.zeros([m-1 for m in F.shape],f4)
    for a in range(3):
        o1,o2=[i for i in range(3) if i!=a]
        for u in(0,1):
            for v in(0,1):
                def sl(w):
                    s=[None]*3;s[a]=slice(w,F.shape[a]-1+w);s[o1]=slice(u,F.shape[o1]-1+u);s[o2]=slice(v,F.shape[o2]-1+v);return tuple(s)
                A,B=F[sl(0)],F[sl(1)];x=(A<0)!=(B<0);t=np.where(x,A/np.where(x,A-B,1),0);t=np.clip(t,0,1);cnt+=x;acc[...,a]+=t*x;acc[...,o1]+=u*x;acc[...,o2]+=v*x
    on=cnt>0;ids=np.full(on.shape,-1,np.int64);ids[on]=np.arange(on.sum());cell=np.stack(np.nonzero(on),-1);p=(lo+(cell+acc[on]/cnt[on][:,None])*h).astype(f4)
    tri=[]
    for a in range(3):
        o1,o2=(a+1)%3,(a+2)%3
        s0=[slice(1,-1)]*3;s1=[slice(1,-1)]*3;s0[a]=slice(0,-1);s1[a]=slice(1,None)
        A,B=S[tuple(s0)],S[tuple(s1)]
        for flip in(0,1):
            w=np.stack(np.nonzero((A&~B) if flip==0 else (~A&B)),-1)
            if not len(w):continue
            base=w.copy();base[:,o1]+=1;base[:,o2]+=1
            def at(d1,d2):
                q=base.copy();q[:,o1]+=d1;q[:,o2]+=d2;return ids[q[:,0],q[:,1],q[:,2]]
            q=[at(-1,-1),at(0,-1),at(0,0),at(-1,0)]
            if flip:q=q[::-1]
            tri+=[np.stack([q[0],q[1],q[2]],-1),np.stack([q[0],q[2],q[3]],-1)]
    if not tri:return p[:0],p[:0],np.zeros((0,3),np.uint32)
    T=np.concatenate(tri);T=T[(T>=0).all(1)]
    for _ in range(2):
        n_=chunks(lambda x:grad(f,x),p);dd=chunks(f,p);p=(p-n_*np.clip(dd,-h,h)[:,None]).astype(f4)
    return p,chunks(lambda x:grad(f,x),p).astype(f4),T.astype(np.uint32)
