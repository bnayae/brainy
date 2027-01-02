"""The capuchin out of its drawings: what is round is as thick as it is wide, and the head has its profile too. Writes mk.npz"""
import numpy as np, sys
from PIL import Image
from scipy import ndimage as ni
from scipy.spatial import cKDTree
from skimage.morphology import medial_axis
from skimage.measure import marching_cubes
import fast_simplification as fs
U=950.; CX=720.; PEL=920.          # points of the drawing in one unit, its middle, and the height of the seat
K=2.787; HX=496.; PX=1484.         # the heads are drawn so much larger; their middle; where the neck is in the profile
TOPB,TOPH=151.,304.                # the top of the head in both drawings
Y=lambda r:(PEL-r)/U
HY=lambda r:Y(TOPB+(r-TOPH)/K)     # a row of the heads, as a height of the body
mask=lambda n:np.asarray(Image.open(n+'-m.png'))>127
B=mask('body'); B=B[:,:1360]
def balls(m,step=2,cx=CX):
    s=m[::step,::step]; ax,d=medial_axis(s,return_distance=True); r,c=np.nonzero(ax&(d>1.2)); return np.stack([(c*step-cx)/U,Y(r*step)],1),d[r,c]*step/U
def union(P,pts,rad):
    R=rad.max()*1.0001; t=cKDTree(np.column_stack([pts,np.zeros(len(pts)),np.sqrt(R*R-rad**2)])); d,_=t.query(np.column_stack([P,np.zeros(len(P))]),workers=-1); q=d*d-R*R
    return np.sign(q)*np.sqrt(np.abs(q))  # below zero inside
def surface(f,lo,hi,h,blur=.8,most=3000,keep=True):
    n=[int(np.ceil((b-a)/h)) for a,b in zip(lo,hi)]; ax=[lo[i]+np.arange(n[i])*h for i in range(3)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3)
    v=np.clip(f(G),-.02,.02).reshape(n); v=np.pad(v,2,constant_values=.02); v=ni.gaussian_filter(v,blur)
    p,t,_,_=marching_cubes(v,0.); p=(p-2)*h+np.array(lo); t=t[:,::-1]
    if keep:
        # only the largest piece
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        _,l=connected_components(coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),shape=(len(p),)*2)); big=np.bincount(l).argmax(); ok=l==big; i=np.cumsum(ok)-1; t=i[t[ok[t[:,0]]]]; p=p[ok]
    vol=np.einsum('ij,ij->i',p[t[:,0]],np.cross(p[t[:,1]],p[t[:,2]])).sum()
    if vol<0: t=t[:,::-1]
    full=(p.copy(),t.copy())
    if len(t)>most: p,t=fs.simplify(p.astype(np.float32),t.astype(np.int32),target_count=most,agg=4)
    return np.asarray(p,float),np.asarray(t,int),full
ss=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1))
# ---- the body without the head, the hands and the feet
WR=272.; WL=1440-272.; AN=1338.
m=B.copy(); m[:392]=False; 
yy,xx=np.mgrid[:B.shape[0],:B.shape[1]]
body=m&(xx>WR-26)&(xx<WL+26)&(yy<AN+22)
sm0=ni.gaussian_filter(body.astype(float),9)>.5; pb,rb=balls(sm0)
# the neck goes up into the head
nk=np.linspace(Y(424),Y(330),10); pb=np.r_[pb,np.stack([nk*0,nk],1)]; rb=np.r_[rb,np.linspace(.105,.062,10)]
def deep(x,y):
    """How deep it is for its width, and how far its middle is to the front."""
    torso=ss(.19,.13,np.abs(x))*ss(-.06,.02,y); s=1-.14*torso
    z0=torso*(.012*ss(.35,.15,y)-.018*ss(.2,.4,y))-.012*ss(.05,-.05,y)*ss(-.2,-.05,y)
    return s,z0
def fbody(P):
    s,z0=deep(P[:,0],P[:,1]); d=union(np.column_stack([P[:,0],P[:,1],(P[:,2]-z0)/s]),pb,rb)
    # its seat, and a little belly
    for c,r in (((.05,.045,-.035),.078),((-.05,.045,-.035),.078),((0,.17,.025),.103)): d=np.minimum(d,np.linalg.norm(P-np.array(c),axis=1)-r)
    return d
# ---- a hand, and the same once more for a foot. u: along the fingers, v: to the thumb, w: out of the palm
hand=B&(xx<WR+30)&(yy>340)&(yy<540); ph,rh=balls(hand,1); 
def fhand(P):
    s=.80-.32*ss(.47,.52,-P[:,0])*ss(.635,.58,-P[:,0]); return union(np.column_stack([P[:,0],P[:,1],P[:,2]/s]),ph,rh)
HAND0=np.array([(WR-CX)/U,Y(426),0.])   # the wrist
# ---- the head: from the front, the side and the back
H=mask('head'); F=H[:,:960]; S=H[:,960:1800]
row=np.arange(H.shape[0]); 
def span(M,lo,hi):
    a=np.full(len(M),np.nan);b=a.copy()
    for r in range(len(M)):
        c=np.nonzero(M[r,lo:hi])[0]
        if len(c): a[r],b[r]=c[0]+lo,c[-1]+lo
    return a,b
zf=(PX-960-span(S,0,S.shape[1])[0])/(U*K); zb=(PX-960-span(S,0,S.shape[1])[1])/(U*K)
E=960  # the head ends here, under the chin
CHIN=1044
# the profile goes from the chin back to the neck
sm=lambda a,s:ni.gaussian_filter1d(np.nan_to_num(a),s)
def heads():
    h=.0030; lo=np.array([-.165,HY(1075),-.115]); hi=np.array([.165,HY(286),.205]); n=np.ceil((hi-lo)/h).astype(int); ax=[lo[i]+np.arange(n[i])*h for i in range(3)]
    rows=TOPH+(PEL-U*ax[1]-TOPB)*K; X,_=np.meshgrid(ax[0],ax[1],indexing='ij')
    ri=np.clip(np.round(rows).astype(int),0,H.shape[0]-1)
    px=np.clip(np.round(HX+ax[0]*U*K).astype(int),0,959)
    inside=F[ri][:,px].T            # in the drawing from the front
    # without the ears: how far the hair goes at each height, from the eye outwards
    a=np.zeros(len(ri)); ears=np.zeros_like(inside)
    EAR=(200/1,) 
    for j,r in enumerate(rows):
        c=np.nonzero(F[ri[j]])[0]
        w=(c[-1]-c[0])/2 if len(c) else 0
        if 505<r<800:  # the ears are here: the hair goes on between what is over them and under them
            k=(r-505)/295; w=284+(312-284)*k
        w=min(w,np.interp(r,[300,960,985,1010,1040,1075],[999,999,225,170,120,70]))
        a[j]=w/(U*K)
    a=ni.gaussian_filter1d(a,3.2)+1e-4
    t=np.abs(X)/a[None]
    F1=sm(np.where(np.isnan(zf),0,zf),4)[ri]; B1=sm(np.where(np.isnan(zb),0,zb),10)[ri]
    # the plane of the face under the muzzle
    r=rows; plane=np.interp(r,[304,420,520,600,700,800,900,1000,1075],[.02,.085,.108,.104,.100,.098,.088,.055,.02])
    plane=np.minimum(plane,F1)
    mid=np.interp(r,[304,500,800,1000,1075],[-.02,-.005,.01,.02,.01])
    back=np.interp(r,[304,420,560,760,880,980,1075],[-.01,-.070,-.088,-.083,-.070,-.062,-.055])
    g=lambda t,n:np.clip(1-np.clip(t,0,1)**n,0,1)**(1/n)
    nose=np.interp(r,[500,600,690,760,830,900,980,1050],[.035,.034,.042,.060,.078,.082,.074,.05])   # how wide what stands out is
    bump=np.maximum(F1-plane,0)[None]*np.exp(-(np.abs(X)/nose[None])**2.6)*(t<1)
    front=mid+(plane-mid)*g(t,2.5)+bump*ss(1.02,.8,t)
    rear=mid+(back-mid)*g(t,2.1)
    Z=ax[2][None,None]
    v=np.maximum(Z-front[...,None],rear[...,None]-Z); v=np.where((t<1)[...,None]&inside[...,None],v,.02)
    # a thin ear that looks to the front and to the side
    ear=inside&(t>=.9)&((rows>505)&(rows<800))[None]
    ex=(np.abs(X)-a[None]); zc=.008-1.15*ex; cup=.010*np.cos(np.clip((rows-650)/150,-1,1)*1.5)[None]
    e=np.abs(Z-(zc-cup*ss(0,.03,ex))[...,None])-.0085; e=np.where(ear[...,None],e,.02); v=np.minimum(v,e)
    v=ni.gaussian_filter(np.pad(np.clip(v,-.02,.02),2,constant_values=.02),1.0)
    p,tr,_,_=marching_cubes(v,0.); p=(p-2)*h+lo; tr=tr[:,::-1]
    if np.einsum('ij,ij->i',p[tr[:,0]],np.cross(p[tr[:,1]],p[tr[:,2]])).sum()<0: tr=tr[:,::-1]
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _,l=connected_components(coo_matrix((np.ones(len(tr)*2),(np.r_[tr[:,0],tr[:,1]],np.r_[tr[:,1],tr[:,2]])),shape=(len(p),)*2)); c=np.bincount(l); ok=c[l]>200; i=np.cumsum(ok)-1; tr=i[tr[ok[tr[:,0]]]]; p=p[ok]
    full=(p,tr); p,tr=fs.simplify(p.astype(np.float32),tr.astype(np.int32),target_count=2600,agg=4); return np.asarray(p,float),np.asarray(tr,int),full
def tail():
    n,k=26,9; L=.80; T0=np.array([0,.075,-.10]); v=[];t=[]
    for i in range(n+1):
        s=i/n; r=(.036-.012*s)*(1 if s<.93 else np.sqrt(max(0,1-((s-.93)/.07)**2))*.98+.02)
        for j in range(k): a=j/k*2*np.pi; v.append(T0+[np.cos(a)*r,np.sin(a)*r,-s*L])
    for i in range(n):
        for j in range(k): a,b=i*k+j,i*k+(j+1)%k; t+=[[a,a+k,b],[b,a+k,b+k]]
    v=np.array(v);t=np.array(t)
    if np.einsum('ij,ij->i',v[t[:,0]],np.cross(v[t[:,1]],v[t[:,2]])).sum()<0:t=t[:,::-1]
    return v,t
if __name__=='__main__':
    out={}
    lo=[-.50,Y(AN+24),-.17]; hi=[.50,Y(330),.17]; p,t,f=surface(fbody,lo,hi,.0055,1.5,3400); print('body',len(p),len(t)); out['body']=(p,t); out['Body']=f
    p,t,f=surface(fhand,[(95-CX)/U,Y(545),-.05],[(WR+34-CX)/U,Y(340),.05],.0030,.8,760); print('hand',len(p),len(t)); out['hand']=(p,t); out['Hand']=f
    p,t,f=heads(); print('head',len(p),len(t)); out['head']=(p,t); out['Head']=f; out['tail']=tail()
    np.savez('mk.npz',**{k+a:x for k,(p,t) in out.items() for a,x in (('p',p),('t',t))})
