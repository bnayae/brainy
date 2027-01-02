# The pictures of the valley with the dam, and the depths behind them, become what the app shows. python pack_dam.py LAB OUT [ONLY...]
# LAB: where dam.py and post2.py left o-PART-wide.npy and p-PART-wide.png. OUT: packages/world/assets/town/states
import sys,json,gzip,struct,os,pickle,functools
import numpy as np; from PIL import Image,ImageDraw; from scipy import ndimage as nd; from scipy.spatial import Delaunay
LAB,OUT=sys.argv[1:3]; ONLY=sys.argv[3:]; os.makedirs(OUT,exist_ok=True); CJ=json.load(open('val/damcam.json')); CX,CZ,R_=1.3,-15.4,15.5; TOP,HIGH,COURSES=.95,.495,9; LOW=TOP-HIGH*COURSES
DOWN=.07   # the stones of the ledge come up to the ground that one walks on
CROP=(.33,.0,.67,.60); BACK=(.16,.28,.90,.64)
o,t,fov=[np.array(q,float) if i<2 else q for i,q in enumerate(CJ['cam'])]
load=lambda p:np.load(f'{LAB}/o-{p}-wide.npy',mmap_mode='r')
H,W=1728,2496; near=lambda a:a if a.shape[:2]==(H,W) else a[((np.arange(H)+.5)*a.shape[0]/H).astype(int)][:,((np.arange(W)+.5)*a.shape[1]/W).astype(int)]
FINE=dict(ledge=np.array(load('ledge')[...,6])); dist={p:near(np.array(load(p)[...,6])) for p in ('vsnow','vbare')};
def clean(q):   # a grain where nothing was seen, or something right before the eye, is no part of the land
    hole=q<=0; q=np.where(hole,200,q); m=nd.median_filter(q,9); return np.where(hole|(q<.75*m)|(q>1.33*m),m,q)
dist={p:clean(q) for p,q in dist.items()}
dist['ledge']=near(FINE['ledge'])
f=t-o; f/=np.linalg.norm(f); r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,f); F=H/2/np.tan(np.radians(fov)/2); S=H/864
def world(px,py,d):
    v=(px+.5-W/2)[:,None]/F*r-(py+.5-H/2)[:,None]/F*u+f; return o+v/np.linalg.norm(v,axis=1,keepdims=True)*d[:,None]-[0,DOWN,0]
def seen(p,h=H,w=W):
    v=np.asarray(p,float)-o; z=v@f; k=F*h/H; return w/2+v@r/z*k,h/2-v@u/z*k
def points(z,m,n,seed=1):
    H,W=z.shape
    """Where the land bends one needs many points, and on both sides of every edge."""
    g=np.random.default_rng(seed); q=1/np.where(m,z,np.nan); q=np.where(np.isfinite(q),q,0); s=nd.gaussian_filter(q,1.5*S); k=np.abs(nd.gaussian_laplace(q,2.0*S))/np.maximum(s,1e-4); k=np.clip(k,0,.02/S/S)**.6; k=k/k[m].mean()+.12
    a=np.hypot(*np.gradient(np.log(np.where(m,z,1e9)))); edge=(a>.035)&m; p=(k*m).ravel(); p/=p.sum(); i=g.choice(p.size,int(n*.72),False,p); P=[np.c_[i%W,i//W]]
    for side in (1,-1):
        e=np.argwhere(edge&(side*(z-nd.uniform_filter(np.where(m,z,z[m].max()),int(5*S)))>0)); e=e[g.permutation(len(e))[:int(n*.14)]]; P.append(e[:,::-1])
    yy,xx=np.mgrid[0:H:int(48*S),0:W:int(48*S)]; P.append(np.c_[xx.ravel(),yy.ravel()][m[yy.ravel(),xx.ravel()]])
    if m.all(): b=np.linspace(0,1,70); P+=[np.c_[b*(W-1),0*b],np.c_[b*(W-1),0*b+H-1],np.c_[0*b,b*(H-1)],np.c_[0*b+W-1,b*(H-1)]]
    else: e=np.argwhere(m&~nd.binary_erosion(m)); P.append(e[g.permutation(len(e))[:n//3]][:,::-1])
    return np.unique(np.concatenate(P).astype(int),axis=0)
parts=[]
def add(name,sheet,V,I): V=np.asarray(V,float); I=np.asarray(I).reshape(-1); parts.append(dict(name=name,sheet=sheet,V=V,I=I)); print(name,len(V),'points',len(I)//3,'triangles',flush=True)
def layer(name,sheet,z,m,n,tear=None,pad=0,more=None):
    if not m.all(): i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); z=z[i[0],i[1]]; m=nd.binary_dilation(m,iterations=int(3*S)+3)
    P=points(z,m,n) if more is None else np.unique(np.concatenate([points(z,m,n),more]),axis=0); T=Delaunay(P).simplices; c=P[T].mean(1).astype(int); T=T[m[c[:,1],c[:,0]]]; d=z[P[:,1],P[:,0]]
    a=P[T]; k=(a[:,1,0]-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,1,1]-a[:,0,1])*(a[:,2,0]-a[:,0,0]); T=np.where((k>0)[:,None],T[:,::-1],T)
    if tear: q=d[T]; T=T[q.max(1)/q.min(1)<tear]
    used=np.unique(T); at=np.full(len(P),-1); at[used]=np.arange(len(used)); add(name,sheet,world(P[used,0].astype(float)-pad,P[used,1].astype(float)-pad,d[used]),at[T])
yy,xx=np.mgrid[0:H,0:W]; z=dist['vbare']; z=np.where(z<=0,200,z); Pz=world(xx.ravel().astype(float),yy.ravel().astype(float),z.ravel()).reshape(H,W,3)
ml=nd.binary_erosion(dist['ledge']>0,iterations=3)
# ---- the stones of the dam that break out, and those beside them that stay and show how thick it is
B=pickle.load(open('val/dam.pkl','rb')); rng=np.random.default_rng(5)
def breaks(b): (x,y,z_),sz,ry,kind,m=b; return kind=='wall' and np.hypot(m/2.45,(y-1.1)/4.9)<1-.10*abs(rng.normal()) and abs(m)<2.45
GO=[b for b in B if breaks(b)]; go=set(id(b) for b in GO)
SIDE=[b for b in B if id(b) not in go and b[3]=='wall' and any(abs(b[4]-c[4])<(b[1][0]+c[1][0])/2+.12 and abs(b[0][1]-c[0][1])<HIGH*1.2 for c in GO)]
def arc(s,off=0): a=s/R_; return CX+(R_-off)*np.sin(a),CZ+R_-(R_-off)*np.cos(a)
def hole_():
    k=2; m=Image.new('L',(W*k//2,H*k//2),0); h,w=H*k//2,W*k//2; dr=ImageDraw.Draw(m); e=.016
    for c,sz,ry,_,mm in GO:
        t_=np.radians(ry); ax=np.array([np.cos(t_),0,-np.sin(t_)]); n=np.array([np.sin(t_),0,np.cos(t_)]); q=[]
        for a,b in ((-1,-1),(1,-1),(1,1),(-1,1)): q.append(seen(np.array(c)+ax*a*(sz[0]/2+e)+np.array([0,b*(sz[1]/2+e),0])+n*sz[2]/2,h,w))
        dr.polygon(q,fill=255)
    top=[b for b in GO if b[0][1]>TOP-HIGH]; a=min(b[4]-b[1][0]/2 for b in top)+.06; b_=max(b[4]+b[1][0]/2 for b in top)-.06; s=np.linspace(a,b_,40); q=[]
    for i,v in enumerate(s): x,z_=arc(v,.55); q.append(seen((x,TOP-.06,z_),h,w))
    for i,v in enumerate(s[::-1]): x,z_=arc(v,-.5); q.append(seen((x,TOP+1.5,z_),h,w))
    cap=Image.new('L',(w,h),0); ImageDraw.Draw(cap).polygon(q,fill=255); d=np.minimum(np.where(dist['vsnow']>0,dist['vsnow'],200),z); d=np.asarray(Image.fromarray(d.astype('f4')).resize((w,h),0)); cap=np.asarray(cap)*(d<23.4)
    m=np.maximum(np.asarray(m),nd.binary_dilation(cap>0,iterations=2)*255).astype('f4'); J=Image.new('L',(w*2,h*2),0); dj=ImageDraw.Draw(J); rr=np.random.default_rng(12)
    for c,sz,ry,_,mm in GO:   # around every stone, and through some of them
        t_=np.radians(ry); ax=np.array([np.cos(t_),0,-np.sin(t_)]); n=np.array([np.sin(t_),0,np.cos(t_)]); at_=lambda a,b:tuple(seen(np.array(c)+ax*a*(sz[0]/2+e)+np.array([0,b*(sz[1]/2+e),0])+n*sz[2]/2,h*2,w*2))
        q=[at_(a,b) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1),(-1,-1))]; dj.line(q,fill=255,width=5)
        if rr.random()<.7: x=rr.uniform(-.5,.5); dj.line([at_(x+rr.uniform(-.25,.25),-1),at_(x+.06,-.3),at_(x-.08,.25),at_(x+rr.uniform(-.25,.25),1)],fill=255,width=4)
    J=np.asarray(J.resize((w,h),Image.LANCZOS)).astype('f4')/255; return np.where(m>127,255*(1-.32*J),0),(a,b_)
HOLE,SPAN=hole_(); print('the gap goes from',SPAN,'with',len(GO),'stones and',len(SIDE),'beside it')
V=dict(stays=([],[],[]),breaks=([],[],[]))
def chunk(c,sz,ry,name,rough,cut=.14):
    """A stone as it was hewn: its corners and edges are knocked off, each in another way."""
    h=np.array(sz)/2; k=min(h)*cut; P=[]
    for sx in(-1,1):
        for sy in(-1,1):
            for s_ in(-1,1):
                g=np.array([sx,sy,s_])*h
                for a in range(3): q=g.copy(); j=k*rng.uniform(.5,1.9); q[(a+1)%3]-=np.sign(q[(a+1)%3])*j; q[(a+2)%3]-=np.sign(q[(a+2)%3])*j*rng.uniform(.6,1.2); P.append(q)
    P=np.array(P)+rng.normal(0,rough,(24,3)); from scipy.spatial import ConvexHull
    hull=ConvexHull(P); I=hull.simplices.copy(); nn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); fl=(nn*hull.equations[:,:3]).sum(1)<0; I[fl]=I[fl][:,::-1]
    t_=np.radians(ry); M=np.array([[np.cos(t_),0,np.sin(t_)],[0,1,0],[-np.sin(t_),0,np.cos(t_)]]); w=V[name]; n=sum(map(len,w[0])); w[0].append(P@M.T+np.array(c)-[0,DOWN,0]); w[1].append(I+n); w[2].append(np.tile(np.array(c)-[0,DOWN,0],(24,1)))
for c,sz,ry,_,m in SIDE: chunk(c,(sz[0],sz[1],sz[2]),ry,'stays',.008,.09)
for c,sz,ry,_,m in GO:   # a stone falls into pieces, and no two of them are alike
    t_=np.radians(ry); ax=np.array([np.cos(t_),0,-np.sin(t_)]); n=np.array([np.sin(t_),0,np.cos(t_)]); a=rng.uniform(.3,.7); b=rng.uniform(.38,.62); way=rng.random()
    cells=[(0,1,0,b),(0,1,b,1)] if way<.34 else [(0,a,0,1),(a,1,0,b),(a,1,b,1)] if way<.7 else [(0,a,0,b),(a,1,0,b),(0,a,b,1),(a,1,b,1)]
    for x0,x1,z0,z1 in cells: chunk(np.array(c)+ax*sz[0]*((x0+x1)/2-.5)+n*sz[2]*((z0+z1)/2-.5),(sz[0]*(x1-x0),sz[1],sz[2]*(z1-z0)),ry,'breaks',.016,.20)
    for _ in range(2): chunk(np.array(c)+ax*rng.uniform(-.45,.45)*sz[0]+n*rng.uniform(.1,.55)+[0,rng.uniform(-.25,.25),0],tuple(rng.uniform(.07,.22,3)),rng.uniform(0,180),'breaks',.012,.24)
# The snow on the dam is a layer of its own: it is gone when it melts, and the lake is seen where it lay. And where the dam ends the shape has as many points as it needs.
zs=np.where(dist['vsnow']<=0,200,dist['vsnow']); DAM=(Pz[...,2]>CZ-1.2)&(np.abs(np.hypot(Pz[...,0]-CX,Pz[...,2]-CZ-R_)-R_+.45)<1.75)&(Pz[...,2]<-7.5)&(np.abs(Pz[...,0]-CX)<11.7)&(Pz[...,1]>-3.5); DAM=nd.binary_opening(DAM,iterations=2)
Ps=world(xx.ravel().astype(float),yy.ravel().astype(float),zs.ravel()).reshape(H,W,3); CAP=(Ps[...,1]>TOP-DOWN+.02)&(np.abs(np.hypot(Ps[...,0]-CX,Ps[...,2]-CZ-R_)-R_+.3)<1.5)&(Ps[...,2]<-7)&(np.abs(Ps[...,0]-CX)<12.6)&(zs<z-.02)&(zs<32); CAP=nd.binary_closing(nd.binary_opening(CAP,iterations=2),iterations=3)
def by2(m,z):
    q=m&nd.binary_erosion(m,iterations=4); jump=(nd.grey_dilation(z,size=(3,3))-nd.grey_erosion(np.where(m,z,99),size=(3,3))>.35)&q; e=np.argwhere(jump); e=e[np.random.default_rng(4).permutation(len(e))[:900]]; return e[:,::-1]
def rim(m,step=3):
    P=[]
    for q in (m&~nd.binary_erosion(m,iterations=2),nd.binary_dilation(m,iterations=2)&~m): e=np.argwhere(q); e=e[np.random.default_rng(2).permutation(len(e))]; P.append(e[:len(e)//(2*step)])
    return np.concatenate(P)[:,::-1]
PAD=int(.16*W); ALLDAM=nd.binary_closing(DAM|CAP,iterations=2); ALLDAM=nd.binary_fill_holes(ALLDAM); ALLDAM=nd.binary_opening(ALLDAM,iterations=3); _l,_n=nd.label(ALLDAM); ALLDAM=_l==1+np.argmax(nd.sum(ALLDAM,_l,range(1,_n+1)))
zb=np.where(ALLDAM,np.nan,z); c0,c1,c2,c3=BACK; bd=np.array(load('backbare-crop')[...,6]); bd=clean(bd); y0,x0=int(c1*H),int(c0*W); ZB=z.copy(); e=np.minimum(np.arange(bd.shape[1]),np.arange(bd.shape[1])[::-1])[None]; e=np.clip(e/90,0,1); k=e*e*(3-2*e); was=ZB[y0:y0+bd.shape[0],x0:x0+bd.shape[1]]; ZB[y0:y0+bd.shape[0],x0:x0+bd.shape[1]]=1/(k/bd+(1-k)/was); zb=np.where(ALLDAM,ZB,z); zp=np.pad(zb,PAD,'reflect')
layer('far','bare',zp,np.ones_like(zp,bool),5600,pad=PAD,more=rim(ALLDAM,7)+PAD)
layer('cap','bare',np.where(CAP,zs,1e9),CAP,900,1.25)
def dam_():
    """The dam itself, as it was built: one band for each row of stones with the narrow step above it, its crest, and the towers row by row. So every edge of it is straight from wherever one looks."""
    V,I=[],[]; n=lambda:sum(map(len,V))
    def grid(a,b):   # two lines of points, one over the other
        k=len(a); o_=n(); V.append(np.r_[a,b]); i=np.arange(k-1); I.append(np.r_[np.c_[i,i+1,i+k]+o_,np.c_[i+1,i+k+1,i+k]+o_])
    S_=np.linspace(-13.3,13.3,60); line=lambda off,y:np.array([(arc(v,off)[0],y,arc(v,off)[1]) for v in S_])
    for q in range(COURSES):
        y=LOW+q*HIGH; off=.5+.055*(COURSES-1-q)+.012; grid(line(off,y-(.7 if q==0 else 0)),line(off,y+HIGH)); grid(line(off,y+HIGH),line(off-.06,y+HIGH))
    grid(line(.72,TOP-.02),line(.72,TOP+.165)); grid(line(.72,TOP+.165),line(-.60,TOP+.165))
    def box(m0,off,y0,y1,hw,hd):
        a=m0/R_; t_=-a; ax=np.array([np.cos(t_),0,-np.sin(t_)]); nn=np.array([np.sin(t_),0,np.cos(t_)]); x,z_=arc(m0); c=np.array([x,0,z_])+nn*off; P=[c+ax*sx*hw+nn*sz*hd for sx,sz in ((-1,-1),(-1,1),(1,1),(1,-1),(-1,-1))]; lo=np.array(P)+[0,y0,0]; hi=np.array(P)+[0,y1,0]; grid(lo,hi); grid(hi[:2][::-1],hi[2:4])
    for m0 in (-3.55,3.55):
        for q in range(COURSES+3): box(m0,.62+.055*max(0,COURSES-1-q),LOW+q*HIGH-(.7 if q==0 else 0),LOW+(q+1)*HIGH,.815+.025*max(0,COURSES-q),.79)
        y=LOW+(COURSES+3)*HIGH; box(m0,.62,y-.012,y+.232,.995,.975)
    add('dam','bare',np.concatenate(V)-[0,DOWN,0],np.concatenate(I))
dam_()
layer('ledge','ledge',np.where(ml,dist['ledge'],1e9),ml,2100,1.6)
parts[-1]['V'][:,1]-=.064   # the circles that one stands in lie on it, so no stone comes up through them
for k,(a,I,c) in V.items(): add(k,'ledge',np.concatenate(a),np.concatenate(I)); add(k+'-of','ledge',np.concatenate(c),np.zeros(3))
# ---- the water before the dam: how high it runs, and how high the land below it is
NX,NZ=52,66; X0,X1,Z0,Z1=-9.5,12.5,-15.2,4.6; gx,gz=np.meshgrid(np.linspace(X0,X1,NX),np.linspace(Z0,Z1,NZ)); P=Pz[(Pz[...,2]>Z0-.3)&(Pz[...,2]<Z1+.3)&(Pz[...,0]>X0-.3)&(Pz[...,0]<X1+.3)&(Pz[...,1]<3)]
ix=np.round((P[:,0]-X0)/(X1-X0)*(NX-1)).astype(int).clip(0,NX-1); iz=np.round((P[:,2]-Z0)/(Z1-Z0)*(NZ-1)).astype(int).clip(0,NZ-1); k=iz*NX+ix; n=np.bincount(k,minlength=NX*NZ); s=np.bincount(k,P[:,1],NX*NZ); land=np.where(n>0,s/np.maximum(n,1),np.nan).reshape(NZ,NX); i=nd.distance_transform_edt(np.isnan(land),return_distances=False,return_indices=True); land=nd.gaussian_filter(land[i[0],i[1]],.7)
top=-2.35-.045*(gz+15)-.05*np.abs(gx-1.2)*.4; i=np.arange(NX*NZ).reshape(NZ,NX); a,b,c,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); wet=nd.binary_dilation(land<top+.25,iterations=1).ravel(); I=np.r_[np.c_[a,c,b],np.c_[b,c,d]]; I=I[wet[I].any(1)]
add('flood','ledge',np.c_[gx.ravel(),top.ravel(),gz.ravel()],I); add('flood-of','ledge',np.c_[gx.ravel(),land.ravel(),gz.ravel()],np.zeros(3)); print('land',land.min(),land.max(),'water',top.min(),top.max())
def write(path,head,parts):
    slots,listed={},[]
    for i,p in enumerate(parts):
        lo,hi=p['V'].min(0),p['V'].max(0); st=np.where(hi>lo,(hi-lo)/65535,1); slots[f'P{i}']=np.round((p['V']-lo)/st).astype('<u2').ravel(); slots[f'U{i}']=np.zeros(0,'<u2'); slots[f'S{i}']=np.full(len(p['V']),255,'uint8'); slots[f'I{i}']=p['I'].astype('<u2').ravel(); assert len(p['V'])<65536
        listed.append(dict(name=p['name'],sheet=p['sheet'],spots=[[0,0,0,0]],live=True,at=[lo.tolist(),st.tolist()],on=[[0,0],[1,1]]))
    head,at={'place':{**head,'parts':listed}},0
    for k,v in slots.items(): head[k]={'at':at,'type':v.dtype.name,'size':[len(v)]}; at+=-(-v.nbytes//4)*4
    text=json.dumps(head,separators=(',',':'),ensure_ascii=False).encode(); text+=b' '*(-len(text)%4); body=b''.join(v.tobytes()+b'\0'*(-v.nbytes%4) for v in slots.values()); open(path,'wb').write(gzip.compress(struct.pack('<I',len(text))+text+body,9,mtime=0))
# ---- the pictures
@functools.lru_cache(None)
def im(p):
    """Without the dots of ink that single points of the land leave."""
    core=p.endswith('-core'); K_=2 if core else 1; a=np.asarray(Image.open(f"{LAB}/p-{p}-wide.png").convert('RGB')).astype('f4')/255; l=a.mean(-1); k=int(4*S*K_)|1; md=nd.median_filter(l,k); dark=(md-l>.10); bad=nd.binary_dilation(dark&(nd.uniform_filter(dark.astype('f4'),k*2+1)<.10),iterations=1)
    i=nd.distance_transform_edt(bad,return_distances=False,return_indices=True); return a[i[0],i[1]]
def spread(a,m): m=nd.binary_erosion(m,iterations=max(1,int(S))); i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); return a[i[0],i[1]]
def img(a,f,q,size=None,sub='4:2:0'):
    if ONLY and f not in ONLY: return
    i=Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8')); i=i.resize(size,Image.LANCZOS) if size else i; i.save(f'{OUT}/{f}.avif',quality=q,subsampling=sub,speed=4); print(f,i.size,os.path.getsize(f'{OUT}/{f}.avif')//1000,'KB',flush=True)
def cut(name,q):
    m=FINE[name]>0; h,w=m.shape; s=h/864; ys,xs=np.where(m); pad=int(6*s); y0,y1,x0,x1=max(0,ys.min()-pad),min(h,ys.max()+pad),max(0,xs.min()-pad),min(w,xs.max()+pad)
    if not ONLY or name in ONLY: a=spread(im(name),m); al=nd.gaussian_filter(m.astype('f4'),.5*s); k=min(1,2048/max(x1-x0,y1-y0)); img(np.concatenate([a,al[...,None]],-1)[y0:y1,x0:x1],name,q,(round((x1-x0)*k),round((y1-y0)*k)),'4:4:4')
    return [round(float(v),5) for v in (x0/w,1-y1/h,(x1-x0)/w,(y1-y0)/h)]
box={}; box['ledge']=cut('ledge',60)
c0,c1,c2,c3=BACK; h,w=HOLE.shape; y0,y1,x0,x1=int(c1*h),int(c3*h),int(c0*w),int(c2*w); box['dam']=[round(float(v),5) for v in (x0/w,1-y1/h,(x1-x0)/w,(y1-y0)/h)]; soft=lambda a:nd.gaussian_filter(a[y0:y1,x0:x1].astype('f4'),1.0); img(np.stack([soft(ALLDAM),soft(HOLE/255.),soft(CAP)],-1),'dam',66,None,'4:4:4')
for k in ('snow','bare'): img(im(f'back{k}-crop'),'back-'+k,54)
c0,c1,c2,c3=CROP; box['core']=[c0,round(1-c3,5),round(c2-c0,5),round(c3-c1,5)]
for k,n in (('snow','vsnow'),('bare','vbare')):
    if not ONLY or k in ONLY: img(im(n),k,56)
    if os.path.exists(f'{LAB}/p-{n}-core-wide.png') and (not ONLY or k+'-core' in ONLY): img(im(n+'-core'),k+'-core',56,(2048,round(2048*im(n+'-core').shape[0]/im(n+'-core').shape[1])))
# When it melts: first where it is thin and on the sunny side, and last high up the mountain. Green: where snow lies. Blue: the sky and the mountains far away.
if not ONLY or 'melt' in ONLY:
    g=np.random.default_rng(3); sky=(z>150).astype('f4'); sn=im('vsnow'); nz=lambda s:(lambda a:nd.zoom((a-a.mean())/a.std(),4,order=1)[:H,:W])(nd.gaussian_filter(g.standard_normal((H//4+1,W//4+1)),s)); diff=np.abs(sn-im('vbare')).mean(-1)
    edge=nd.gaussian_filter((diff>.12).astype('f4'),10*S); al_=np.array(load('vbare')[...,7:10]).mean(-1); rock=nd.gaussian_filter((near(al_)<.40).astype('f4'),5*S); T=np.clip(.46+.07*nz(16)+.07*nz(30)+.16*np.clip((-Pz[...,2]-10)/40,0,1)-.25*np.clip(rock*1.4,0,1)-.06*(Pz[...,2]>-14),.10,.90)
    cov=np.clip((nd.gaussian_filter(sn.min(-1)/np.maximum(sn.max(-1),.01),1.5*S)-.55)/.14,0,1)*np.clip((nd.gaussian_filter(sn.max(-1),1.5*S)-.30)/.15,0,1)*(1-sky); img(np.stack([np.where(sky>0,.95,T),cov,sky],-1),'melt',62,(W//3,H//3),'4:4:4')
v=lambda a:[round(float(q),5) for q in a]
head=dict(pictures=['snow','bare','snow-core','bare-core','melt','dam','back-snow','back-bare','ledge'],boxes={},cards=[],numbers=[],cables=[],lamps=[],lights=[],floor=dict(side=2,map='ledge',dry=True,paint='vec3 c=vec3(0.);discard;'),
 mood=dict(day=True,mist=[.75,.85,.95],shade=[1.1,1.1,1.1],dark=[.62,.6,.68],warm=[1,1,1],top=[.1,.3,.7]),start=[.42,-2.5,0],
 walk=dict(room=[-3.25,1.05,-2.55,3.0],posts=[],boxes=[],solids=[]),gates=[dict(to='square',x=0,z=40,turn=3.14159,stops=dict(boxes=[],solids=[]))],hole=dict(middle=1,reach=[1]),
 valley=dict(eye=v(o-[0,DOWN,0]),to=v(t-[0,DOWN,0]),fov=fov,aspect=W/H,box=box,gap=[CX,CZ+.5],round=[CX,CZ+R_,R_],span=v(SPAN),full=TOP-.14-DOWN,bed=-3.6-DOWN))
write(f'{OUT}/place.bin',head,parts); print('place.bin',os.path.getsize(f'{OUT}/place.bin')//1000,'KB')
