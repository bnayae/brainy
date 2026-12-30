"""the kit: turns one drawing into one living figure. a character file sets the numbers and calls the parts
units: 1 px of the drawing in the world, S metres each. the head has its own units: k of them in one px, the eyes at 0 and the chin at 402"""
import bpy,sys,os,json,struct,zlib,numpy as np
from mathutils.bvhtree import BVHTree; from mathutils import Vector; from mathutils.geometry import delaunay_2d_cdt
from scipy.interpolate import PchipInterpolator as PI,CubicSpline; from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as GF,binary_erosion as ER,binary_dilation as DI,distance_transform_edt as EDT
from PIL import Image,ImageDraw
sm=lambda t:(lambda x:x*x*(3-2*x))(np.clip(t,0,1))
hexc=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)])/255
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def rot(ax,a): ax=nz(np.asarray(ax,float)); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def align(a,b): a,b=nz(a),nz(b); c=np.cross(a,b); s=np.linalg.norm(c); return np.eye(3) if s<1e-6 else rot(c/s,np.arctan2(s,a@b))
def slerp(R,t): a=np.arccos(np.clip((np.trace(R)-1)/2,-1,1)); return np.eye(3) if a<1e-6 else rot([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]],a*t)
def vn(v,f):
    f=tri(f); n=np.zeros_like(v); a=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); [np.add.at(n,f[:,k],a) for k in range(3)]; return nz(n)
def tri(F): 
    if isinstance(F,np.ndarray) and F.ndim==2 and F.shape[1]==3: return F
    return np.array([t for q in F for t in([q[0],q[k],q[k+1]] for k in range(1,len(q)-1))],int).reshape(-1,3)
def cr_(P,n):
    """a smooth open curve through points"""
    P=np.asarray(P,float)
    if len(P)==2: return P[0]+(P[1]-P[0])*np.linspace(0,1,n)[:,None]
    t=np.r_[0,np.cumsum(np.maximum(np.linalg.norm(np.diff(P,axis=0),axis=1),1e-6)**.5)]; q=CubicSpline(t/t[-1],P,bc_type='natural')(np.linspace(0,1,1500)); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
    return np.array([np.interp(np.linspace(0,L[-1],n),L,q[:,i]) for i in range(P.shape[1])]).T
def closed(P,n):
    P=np.asarray(P,float); Q=np.r_[P,P[:1]]; t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1)**.5)]; return CubicSpline(t/t[-1],Q,bc_type='periodic')(np.linspace(0,1,n,endpoint=False))
def inside(P,g):
    r=np.zeros(len(g),bool)
    for (x1,y1),(x2,y2) in zip(P,np.roll(P,-1,0)): r^=((y1>g[:,1])!=(y2>g[:,1]))&(g[:,0]<(x2-x1)*(g[:,1]-y1)/((y2-y1) or 1e-9)+x1)
    return r
def fill(poly,step):
    """a polygon in the picture -> points and triangles"""
    poly=np.asarray(poly,float); x0,y0=poly.min(0); x1,y1=poly.max(0); gx,gy=np.meshgrid(np.arange(x0+step/2,x1,step),np.arange(y0+step/2,y1,step)); g=np.c_[gx.ravel(),gy.ravel()]; g=g[inside(poly,g)] if len(g) else g
    if len(g): g=g[cKDTree(poly).query(g)[0]>step*.45]
    n=len(poly); r=delaunay_2d_cdt([tuple(p) for p in np.r_[poly,g]],[],[list(range(n))],1,1e-5); return np.array([tuple(p) for p in r[0]]),[list(q) for q in r[2]]
def face_out(v,f,to):
    o=[]
    for q in f: a=np.cross(v[q[1]]-v[q[0]],v[q[2]]-v[q[0]]); o.append(q if a@(to if np.ndim(to)==1 else to[q[0]])>0 else q[::-1])
    return o
def quads(n,m,wrap=True): return [[i*m+j,(i+1)*m+j,(i+1)*m+(j+1)%m,i*m+(j+1)%m] for i in range(n-1) for j in range(m if wrap else m-1)]
def outward(P,F,C):
    """turn all faces so that they look away from the middle C (one for each point)"""
    return F if (vn(P,F)*(P-C)).sum()>0 else [q[::-1] for q in F]
def fillout(c,k,ss=(1.5,3,6,12,24,48,96,192)):
    """spread the known colours k over the rest"""
    have=k.copy(); res=np.where(k[...,None],c,0.)
    for s in ss:
        b=GF(k.astype(float),s); ok=(b>.04)&~have
        for i in range(3): res[...,i][ok]=(GF(c[...,i]*k,s)/np.maximum(b,1e-6))[ok]
        have|=ok
    if (~have).any() and k.any(): res[~have]=c[k].mean(0)      # too far from anything known
    return res
def rast(polys,shape,lines=(),w=0,sc=1.,off=(0,0)):
    im=Image.new('L',shape[::-1]); d=ImageDraw.Draw(im); T=lambda P:[((x-off[0])*sc,(y-off[1])*sc) for x,y in P]
    for P in polys: d.polygon(T(P),fill=255)
    for P in lines: d.line(T(P),fill=255,width=max(1,int(w*sc)),joint='curve')
    return np.asarray(im)>127

# ============================================================ the picture and the head's camera
DRAW=os.environ.get('DRAWINGS','drawings'); WORK=os.environ.get('WORK',os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','work')); os.makedirs(WORK,exist_ok=True)
class C: pass                      # the numbers of this character
def setup(**k):
    [setattr(C,a,b) for a,b in k.items()]; setcam(C.psi,C.dele,C.roll); C.PIC=Image.open(C.pic).convert('RGB'); C.k=1400/C.crop[2]      # crop: x, y, size
    C.HD=C.PIC.crop((C.crop[0],C.crop[1],C.crop[0]+C.crop[2],C.crop[1]+C.crop[2])).resize((1400,1400),Image.LANCZOS); C.S=getattr(C,'S',None) or .000264*C.k
def setcam(psi,dele,roll):
    global cp,sp,cd,sd,cr,sr,RAY,RV; P,D,L=np.radians([psi,dele,roll]); cp,sp,cd,sd,cr,sr=np.cos(P),np.sin(P),np.cos(D),np.sin(D),np.cos(L),np.sin(L); RAY=Vector(unview(np.array([0,0,-1.]))); RV=-np.array(RAY)
def view(P): P=np.asarray(P,float); X,Y,Z=P[...,0],P[...,1],P[...,2]; x=X*cp-Z*sp; z=X*sp+Z*cp; return np.stack([x,Y*cd-z*sd,Y*sd+z*cd],-1)
def unview(q): x,y,z=q[...,0],q[...,1],q[...,2]; Y=y*cd+z*sd; zz=-y*sd+z*cd; return np.stack([x*cp+zz*sp,Y,-x*sp+zz*cp],-1)
def toimg(P): q=view(P); x=q[...,0]; d=-q[...,1]; return np.stack([C.U0+x*cr+d*sr,C.V0-x*sr+d*cr],-1)
def fromimg(uv,depth): uv=np.asarray(uv,float); a=uv[...,0]-C.U0; b=uv[...,1]-C.V0; x=a*cr-b*sr; d=a*sr+b*cr; return unview(np.stack([x,-d,np.broadcast_to(depth,x.shape)],-1))
class Shell:
    def __init__(s,V,F): s.V=np.asarray(V,float); s.F=F; s.b=BVHTree.FromPolygons([tuple(v) for v in s.V],[list(map(int,f)) for f in F])
    def hit(s,uv,lift=0):
        """head picture points -> points on the shell. a point beside the shell goes to its nearest edge, at the asked place in the picture"""
        uv=np.atleast_2d(np.asarray(uv,float)); O=fromimg(uv,3000.); out=np.zeros((len(uv),3))
        for i,o in enumerate(O):
            o=Vector(o); h=s.b.ray_cast(o,RAY)
            if h[0] is None:
                best=None
                for d in np.linspace(-900,600,61):
                    n=s.b.find_nearest(Vector(fromimg(uv[i],d)))
                    if best is None or n[3]<best[0]: best=(n[3],d)
                p=np.array(fromimg(uv[i],best[1]))
            else: p=np.array(h[0])
            out[i]=p-np.array(RAY)*lift
        return out
class Lift:
    """the same shell, a step further out"""
    def __init__(s,sh,l): s.sh,s.l=sh,l
    def hit(s,uv,lift=0): return s.sh.hit(uv,s.l+lift)

# ============================================================ the head without hair
class Fc:
    W=[150,285,350,371,367,336,320,290,230,150,128]; J=[402,395,381,348,233,188,170]; nose=(6,92,157,20,17); z=[-300,-140,-22,12,10,0,6,16,22,14,14,16,2]
KW=[-560,-470,-330,-150,0,80,150,220,300,360,430]; KZ=[-560,-470,-330,-190,-90,0,70,150,230,275,330,380,430]
def setface(W=None,J=None,z=None,nose=None):
    if W is not None: Fc.W=W
    if J is not None: Fc.J=J
    if z is not None: Fc.z=z
    if nose is not None: Fc.nose=nose
    Fc.w,Fc.zf=PI(KW,Fc.W),PI(KZ,Fc.z); Fc.jaw=PI([0,14,30,50,75,100,180],Fc.J)
setface()
ZC=PI([-560,0,200,300,402,440],[-300,-255,-235,-205,-170,-165]); ZB=-640.
def fpt(th,dn):
    w=Fc.w(dn); zc=ZC(dn); b=Fc.zf(dn)-zc; fr=np.cos(th)>=0; p=np.interp(dn,[-300,0,150,300,402],[2.25,2.35,2.3,2.05,1.9]); bb=np.where(fr,b,zc-ZB); c,s=np.cos(th),np.sin(th); r=(np.abs(s/w)**p+np.abs(c/bb)**p)**(-1/p); return np.stack([r*s,-dn+0*r,zc+r*c],-1)
def nose(P):
    a0,a1,yl,w0,w1=Fc.nose; x,y=P[...,0],-P[...,1]; t=np.clip((y-5)/(yl-5),0,1.); ridge=a0+a1*t**1.75; low=1-sm((y-yl)/30); wd=w0+w1*t; a=np.exp(-np.abs(x/wd)**1.7)*ridge*low*sm((y+40)/60); return P+np.stack([0*a,0*a,a],-1)
def facegrid(nt=161,ns=150,cap=8):
    th=np.radians(np.linspace(-180,180,nt)); T=-560.; jw=Fc.jaw(np.degrees(np.abs(th))); V=[nose(fpt(th,T+q*(jw-T))) for q in np.linspace(0,1,ns)]; L=V[-1]
    for k in range(1,cap+1): t=k/cap; e=L.copy(); e[:,0]*=1-.62*sm(t); e[:,2]=-300+(e[:,2]+300)*(1-.60*sm(t*.9)); e[:,1]=L[:,1]-10*np.sin(t*np.pi/2); V.append(e)
    V=np.array(V); n=V.shape[0]; return V.reshape(-1,3),quads(n,nt,False),(n,nt)
def cached(n,k,f):
    import hashlib,pickle; p='%s/fit-%s-%s-%s.pkl'%(WORK,C.name,n,hashlib.md5(np.round(np.r_[np.ravel(k),C.psi,C.dele,C.roll,C.U0,C.V0],3).tobytes()).hexdigest()[:10])
    if os.path.exists(p): return pickle.load(open(p,'rb'))
    s=f(); r=type('R',(),{}); from types import SimpleNamespace as N; r=N(x=s.x,fun=s.fun); pickle.dump(r,open(p,'wb')); return r
def fitface(far,near,psi=None):
    """widths of the face and the line of the jaw, so that the outline runs through the drawn cheek and chin"""
    from scipy.optimize import least_squares
    con=np.array(list(far)+list(near),float); w0=np.array([371,367,336,320,290,230,150.]); j0=np.array([395,381,348,233.]); ps0=C.psi; fv=np.array([getattr(C,'fitpsi',4.)])
    def st(p): setcam(ps0+p[0],C.dele,C.roll); w=p[1:8]; setface(W=[150,285,350,*w,w[-1]*.85],J=[402,*p[8:12],p[11]-45,p[11]-60])
    def res(p):
        st(p); th=np.radians(np.linspace(-150,150,121)); jw=Fc.jaw(np.degrees(np.abs(th))); uv=toimg(np.array([fpt(th,np.minimum(dn,jw)) for dn in np.linspace(-140,402,55)])).reshape(-1,2); c0=toimg(np.array([0,-120.,0])); r=[]
        for c in con: d=c-c0; L=np.linalg.norm(d); d/=L; q=uv-c0; al=q@d; pe=np.abs(q[:,0]*d[1]-q[:,1]*d[0]); m=pe<16; r.append((al[m].max() if m.any() else 0)-L)
        return np.r_[np.array(r)/6,[p[0]/fv[0]],np.diff(np.r_[p[1:8]-w0],1)/28,(p[1]-w0[0])/60,(p[1:8]-w0)/110,(p[8:]-j0)/30,np.maximum(0,np.diff(np.r_[402,p[8:12]])+4)/1.5,np.maximum(0,np.diff(np.diff(p[1:8])/np.diff(KW[3:10])))*16,np.maximum(0,np.diff(np.diff(np.r_[402,p[8:12]])/np.diff([0,14,30,50,75])))*5]      # cheek and jaw only ever bend one way, so no step is left at the chin
    s=cached('face4',con,lambda:least_squares(res,np.r_[0,w0,j0],diff_step=.01,x_scale=np.r_[5,np.full(11,50.)],max_nfev=30)); st(s.x); C.psi=ps0+s.x[0]; print('face fit',s.x.round(1),'miss',(s.fun[:len(con)]*6).round(1)); return s
# ============================================================ the volume of the hair
class Hs:
    K=np.array([-668,-650,-600,-520,-400,-250,-100,50,200,330,480.]); W=[18,146,258,352,436,492,512,527,510,490,465]; F=[18,63,126,188,256,321,375,391,401,401,395]; B=[18,185,326,436,517,555,561,549,529,512,493]; ZC=-265.; SH=[113.6,.918]
def sethair(W=None,F=None,B=None,SH=None):
    for n,v in(('W',W),('F',F),('B',B),('SH',SH)):
        if v is not None: setattr(Hs,n,list(v))
    Hs.w,Hs.f,Hs.b=PI(Hs.K,Hs.W),PI(Hs.K,Hs.F),PI(Hs.K,Hs.B)
sethair()
def hpt(th,dn,lift=0):
    zc=Hs.ZC-Hs.SH[0]*np.clip((-dn-150)/518,0,1)**2; w=Hs.w(dn)+lift; b=np.where(np.cos(th)>=0,Hs.f(dn),Hs.b(dn))+lift; p=np.where(np.cos(th)>=0,2.35,2.05); c,s=np.cos(th),np.sin(th); r=(np.abs(s/w)**p+np.abs(c/b)**p)**(-1/p)
    return np.stack([r*s,np.where(dn<-150,150+(-dn-150)*Hs.SH[1],-dn)+lift*np.clip((-dn-500)/150,0,1)+0*r,zc+r*c],-1)
def hairgrid(nt=181,d0=-668,d1=480,ns=110,lift=0): D=d0+(d1-d0)*np.linspace(0,1,ns)**1.5; th=np.linspace(-np.pi,np.pi,nt); V=np.array([hpt(th,d,lift) for d in D]); return V.reshape(-1,3),quads(ns,nt,False),(ns,nt)
def fithair(SIL,c0=(615,520),low=((522,505,485,461),(445,456,456,450),(590,568,550,530)),x0=None):
    """each side a round dome down to the widest place, so that the outline runs through the points of SIL"""
    from scipy.optimize import least_squares
    v0=(507,427,603); K=Hs.K; SIL=np.array(SIL,float); c0=np.array(c0,float)
    x0=np.array([.99,507,2,.5,427,2,.5,603,2,.5,60]) if x0 is None else np.array(x0,float)
    def dome(x):
        o=[]
        for j in range(3): m,a,b=x[1+j*3:4+j*3]; a,b=np.clip(a,1.5,3.2),np.clip(b,.36,.62); u=np.clip((K[:7]-K[0])/(-100-K[0]),0,1); v=m*(1-(1-u)**a)**b; v[0]=18; o.append(np.r_[v,np.array(low[j])*m/x0[1+j*3]])
        return o
    x0=np.array([.99,507,2,.5,427,2,.5,603,2,.5,60]) if x0 is None else np.array(x0,float)
    def res(x):
        W,F,B=dome(x); sethair(W,F,B,[x[10],x[0]]); V,_,_=hairgrid(121,ns=90); uv=toimg(V); r=[]
        for s in SIL: d=s-c0; L=np.linalg.norm(d); d/=L; q=uv-c0; al=q@d; pe=np.abs(q[:,0]*d[1]-q[:,1]*d[0]); k=pe<12; r.append(al[k].max()-L)
        return np.r_[np.array(r)/4,(x-x0)/[.06,60,1,.2,60,1,.2,60,1,.2,120]*.5]
    s=cached('hair',np.r_[SIL.ravel(),x0,np.ravel(low),C.psi,C.dele,C.roll],lambda:least_squares(res,x0,diff_step=.02,max_nfev=25)); W,F,B=dome(s.x); sethair(W,F,B,[s.x[10],s.x[0]]); print('hair fit',s.x.round(2),'miss',np.round(s.fun[:len(SIL)]*4).astype(int))
