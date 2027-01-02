# The land of the physics street: sky, mountains, ground, trees, stones, lamps and the people of the app.
import sys, json, os
from stone import *
A='/home/user/brainy/packages/world/assets/town/'
import kit; kit.A=A
ORI=sys.argv[2] if len(sys.argv)>2 else 'up'; TALL=ORI=='up'; W,H=(412,892) if TALL else (892,412)
KIDS='/home/user/work/kids/'
J={}
def lin(im): a=np.asarray(im.convert('RGB')).astype('f4')/255; return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4).astype('f4')
def sky(src='square/sky.avif',k=1.,cut=.60,R=120,y0=-6,y1=78,mid=-np.pi/2,arc=None,tint=None,flip=False,box_=None,night=0):
    im=Image.open(A+src).convert('RGB'); im=im.crop((0,0,im.width,int(im.height*cut))) if box_ is None else im.crop(box_)
    if flip: im=im.transpose(0)
    arc=arc or min(3.0,(y1-y0)*im.width/im.height/R)
    a=lin(im)*k
    if tint is not None: a=a*np.array(srgb(tint),'f4')*1.6
    n=80; t=np.linspace(mid-arc/2,mid+arc/2,n); V=[];U=[];F=[]
    m=12
    for j in range(m):
        s=j/(m-1); y=y0+(y1-y0)*s; r=R*np.cos(.55*s)
        for i,q in enumerate(t): V.append([r*np.cos(q),y,r*np.sin(q)]); U.append([i/(n-1),1-s])
    for j in range(m-1):
        for i in range(n-1): q=j*n+i; F+=[[q,q+1,q+n],[q+1,q+n+1,q+n]]
    mesh(V,F,U,paint('#000000'),{'type':'bitmap','data':mi.TensorXf(a[::-1].copy() if False else a),'raw':True,'wrap_mode':'mirror'},True)
def sheet(fn,x0,x1,z0,z1,nx,nz,col,rough=.9,smooth=True,spec=.15):
    """A piece of land: height by fn(x,z), colour by col(x,z,y,slope) as linear rgb."""
    k_=float(os.environ.get('QUICK','1')); nx,nz=max(40,int(nx*k_)),max(40,int(nz*k_))
    gx,gz=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(z0,z1,nz)); y=fn(gx.ravel(),gz.ravel()).reshape(nz,nx)
    dy,dx=np.gradient(y,(z1-z0)/(nz-1),(x1-x0)/(nx-1)); sl=1/np.sqrt(1+dx**2+dy**2); c=col(gx.ravel(),gz.ravel(),y.ravel(),sl.ravel()).reshape(nz,nx,3).astype('f4')
    V=np.c_[gx.ravel(),y.ravel(),gz.ravel()]; i=np.arange(nx*nz).reshape(nz,nx); a,b,e,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); F=np.r_[np.c_[a,e,b],np.c_[b,e,d]]; U=np.c_[(gx.ravel()-x0)/(x1-x0)*(nx-1)/nx+.5/nx,(gz.ravel()-z0)/(z1-z0)*(nz-1)/nz+.5/nz]
    return mesh(V,F,U,{'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','data':mi.TensorXf(c),'raw':True,'wrap_mode':'clamp'},'roughness':rough,'specular':spec}},None,smooth)
def L(h): return np.array(srgb(h))
def mixc(a,b,t): return a*(1-t[:,None])+b*t[:,None]
def n2(x,z,f=1.,o=4,seed=0,g=.5): return noise(np.c_[x,0*x,z],f,o,g,seed)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def ridge(x0,x1,z0,z1,hh,seed,rock_=('#3c4260','#6a6f92'),snow='#eef2ff',line=.45,f=.045,n=380,base=-6,side=0.,green=None):
    """Mountains: ridged noise, snow where it is high and not steep."""
    def fn(x,z):
        r=1-np.abs(n2(x,z,f,4,seed,.38)*1.5); r2=1-np.abs(n2(x,z,f*2.3,3,seed+3,.4)*1.5); e=ss(z1,z1-(z1-z0)*.45,z)*ss(z0-1,z0+(z1-z0)*.2,z); v=np.clip(r,0,1)**2*.75+np.clip(r2,0,1)**2*.25; return base+hh*v*e*(1+side*np.abs(x)/max(abs(x0),1))
    def col(x,z,y,s):
        q=n2(x,z,.6,4,seed+9); c=mixc(L(rock_[0]),L(rock_[1]),np.clip(.5+q,0,1)); k=ss(line-.08,line+.08,(y-base)/hh+q*.10)*ss(.42,.62,s+q*.12)
        if green: c=mixc(c,L(green),ss(.35,.12,(y-base)/hh+q*.1)*ss(.5,.75,s))
        return mixc(c,L(snow),k)
    return sheet(fn,x0,x1,z0,z1,n,n,col)
def peaks(L_,x0,x1,z0,z1,rock_=('#3c4260','#6a6f92'),snow='#eef2ff',line=.45,seed=1,n=420,base=-6,green=None,am=1.):
    '''Mountains with a summit each: [(x,z,height,radius)].'''
    top=max(p[2] for p in L_)
    def fn(x,z):
        w=n2(x,z,.05,3,seed,.45)*9; y=np.full_like(x,0.)
        for i,(a,b,h,r) in enumerate(L_):
            dx,dz=x-a+w,z-b+w*.6; d=np.hypot(dx,dz); t=np.arctan2(dz,dx); rr=r*(1+.20*np.cos(3*t+i)+.13*np.cos(5*t+2*i)+.08*np.cos(8*t+i)); y=np.maximum(y,h*np.clip(1-d/rr,0,1)**1.12)
        k=np.clip(y/top*3,0,1); return base+y+am*k*(3.2*(1-2*np.abs(n2(x,z,.085,3,seed+2,.45)))-1.4+1.1*n2(x,z,.24,3,seed+5))
    def col(x,z,y,s):
        q=n2(x,z,.35,4,seed+9); c=mixc(L(rock_[0]),L(rock_[1]),np.clip(.5+q,0,1)); k=ss(line-.10,line+.08,(y-base)/top+q*.16)*ss(.38,.60,s+q*.16)
        if green: c=mixc(c,L(green),ss(.5,.2,(y-base)/top+q*.1)*ss(.45,.7,s))
        return mixc(c,L(snow),k)
    return sheet(fn,x0,x1,z0,z1,n,n,col)
def floorarrow(x,z0,z1,w=.11,y=.04,col='#ffd35a',k=3.2):
    '''An arrow of light painted on the ground, from z0 away to z1.'''
    h=w*3.2; V=[(x-w/2,y,z0),(x+w/2,y,z0),(x+w/2,y,z1+h),(x-w/2,y,z1+h),(x-w*1.5,y,z1+h),(x+w*1.5,y,z1+h),(x,y,z1)]; mesh(V,[[0,1,2],[0,2,3],[4,5,6]],None,paint('#000000'),glow(col,k),False)
# ---- a painted floor of the app, given body: what is dark in the painting lies lower
_g={}
def painted(src,box_=None,size=2.4,gain=1.,tint=None):
    k=(src,box_,gain,str(tint))
    if k not in _g:
        im=Image.open(src if src[0]=='/' else A+src).convert('RGB'); im=im.crop(box_) if box_ else im; a=lin(im)*gain
        if tint: a=a*np.array(srgb(tint),'f4')*1.5
        l=np.asarray(im.convert('L')).astype('f4')/255; hgt=np.clip((nd.gaussian_filter(l,3,mode='wrap')-np.percentile(l,8))/(np.percentile(l,60)-np.percentile(l,8)+1e-3),0,1.1); _g[k]=(a.clip(0,1),hgt)
    return _g[k]
def samp(a,u,v):
    h,w=a.shape[:2]; c=[(v%1)*h-.5,(u%1)*w-.5]
    if a.ndim==2: return nd.map_coordinates(a,c,order=1,mode='grid-wrap')
    return np.stack([nd.map_coordinates(a[...,i],c,order=1,mode='grid-wrap') for i in range(3)],-1)
def floor(x0,x1,z0,z1,step,layers,fn=lambda x,z:0*x,spec=.3,rough=.6):
    """layers: [(src, box, metres of a repeat, depth, weight(x,z) or None, gain, tint)], the later ones lie over the earlier."""
    nx,nz=int((x1-x0)/step),int((z1-z0)/step); C=[None]
    gx,gz=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(z0,z1,nz)); x,z=gx.ravel(),gz.ravel(); col=None; dep=0*x
    for src,bx,m,d,wf,gain,tint in layers:
        im,hg=painted(src,bx,m,gain,tint); asp=im.shape[0]/im.shape[1]; c=samp(im,x/m,z/(m*asp)); h_=samp(hg,x/m,z/(m*asp))*d; w=np.ones_like(x) if wf is None else np.clip(wf(x,z),0,1)
        col=c if col is None else col*(1-w[:,None])+c*w[:,None]; dep=dep*(1-w)+h_*w
    y=fn(x,z)+dep; col=col*(1+.22*n2(x,z,.5,3,5))[:,None]
    V=np.c_[x,y,z]; i=np.arange(nx*nz).reshape(nz,nx); a,b,e,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); F=np.r_[np.c_[a,e,b],np.c_[b,e,d]]; U=np.c_[(x-x0)/(x1-x0)*(nx-1)/nx+.5/nx,(z-z0)/(z1-z0)*(nz-1)/nz+.5/nz]
    return mesh(V,F,U,{'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','data':mi.TensorXf(col.reshape(nz,nx,3).clip(0,1).astype('f4')),'raw':True,'wrap_mode':'clamp'},'roughness':rough,'specular':spec}},None,True)
STONE=('globe-norway/ground.webp',None); HEX=('globe-iceland/ground.avif',None); SAND=('globe-egypt/ground.avif',None); WARMST=('globe-greece/ground.webp',None); GRASS=('biology/turf.avif',(10,10,600,690)); GRAVEL=('biology/turf.avif',(640,0,1240,698)); TILE=('square/sky.avif',None)
# ---- grass: blades in a few greens
def blades(pts,hgt=(.10,.26),cols=('#3f6b2c','#5d8a34','#7fa545','#2f5526'),seed=1,wd=.012,lean=.45):
    r=np.random.default_rng(seed); pts=np.asarray(pts); g=r.integers(len(cols),size=len(pts))
    for k,c in enumerate(cols):
        p=pts[g==k]; n=len(p)
        if not n: continue
        a=r.uniform(0,2*np.pi,n); h_=r.uniform(*hgt,n); d=np.c_[np.cos(a),0*a,np.sin(a)]; s=np.c_[-np.sin(a),0*a,np.cos(a)]*wd; l=r.uniform(.1,lean,n)[:,None]*h_[:,None]; up=np.c_[0*a,h_,0*a]
        V=np.stack([p-s,p+s,p+up*.55+d*l*.35-s*.8,p+up*.55+d*l*.35+s*.8,p+up*.95+d*l],1).reshape(-1,3); b=np.arange(n)[:,None]*5; F=np.concatenate([b+np.array([0,1,2]),b+np.array([1,3,2]),b+np.array([2,3,4])]); mesh(V,F,None,paint(c),None,False)
def scatter(n,x0,x1,z0,z1,keep,fn=lambda x,z:0*x,seed=1):
    r=np.random.default_rng(seed); x,z=r.uniform(x0,x1,n),r.uniform(z0,z1,n); k=r.random(n)<keep(x,z); return np.c_[x[k],fn(x[k],z[k]),z[k]]
# ---- an apple tree
def apple(at,s=.05,col='#c22a22',rz=0,lit=None,leaf=True,ry=0):
    t=np.linspace(-np.pi/2,np.pi/2,22); rr=np.cos(t)*(1+.10*np.sin(t)); hh=np.sin(t)*.92; rr[-4:]*=np.array([1,.97,.8,.35]); hh[-3:]-=np.array([.03,.12,.30]); rr[0]=.001; rr[-1]=.001; hh[0]+=.10; hh[1]+=.02
    T=np.array(X().translate(list(map(float,at))).rotate([0,0,1],rz).rotate([0,1,0],ry).scale(s).matrix)
    f=noisetex(128,256,.6,col,'#e0702c',7,1.5); b={'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','filename':f},'roughness':.25,'specular':.6,'clearcoat':.5}}
    lathe(np.c_[rr,hh].tolist(),(0,0,0),30,b,lit,T=T); P=np.c_[np.array([[0,.62,0],[.05,1.0,0],[.16,1.35,0]]),np.ones(3)]@T.T; tube(curve(P[:,:3],5),.07*s,paint('#4a2f1c'),seg=6)
    if leaf: Q=np.array([[.1,1.05,0],[.45,1.25,.22],[.95,1.15,.05],[.5,1.1,-.2]]); mesh(Q,[[0,1,2],[0,2,3]],None,paint('#5d8a34'),None,False,T=T)
def tree(at,h=4.6,seed=3,leaves=16000,spread=1.,cols=('#3d6a2a','#5a8a30','#86a83e','#2c5224','#a8b84a'),apples=26,bark=('#3a2b22','#7b6552'),size=.085,fruit='#c22a22',branch=None,keep=None):
    r=np.random.default_rng(seed); segs=[]; tips=[]
    def grow(p,d,l,w,dep):
        n=5; P=[p]; 
        for i in range(n): d=d+r.normal(0,.13,3)+np.array([0,.03 if dep else .0,0]); d/=np.linalg.norm(d); P.append(P[-1]+d*l/n)
        segs.append((np.array(P),np.linspace(w,w*.68,n+1))); 
        if dep>=5: tips.append(P[-1]); tips.append(P[-3]); return
        if dep>=3: tips.append(P[-1])
        k=3 if dep<2 else 2
        a0=r.uniform(0,6.28)
        for j in range(k):
            a=a0+j*2*np.pi/k+r.normal(0,.3); q=r.uniform(.45,.85)*(1.15 if dep==0 else 1)*spread; u=np.cross(d,[0,1,0]); u=u/np.linalg.norm(u) if np.linalg.norm(u)>.1 else np.array([1.,0,0]); v=np.cross(d,u); e=d*np.cos(q)+(u*np.cos(a)+v*np.sin(a))*np.sin(q); e[1]=max(e[1],-.05); e/=np.linalg.norm(e); grow(P[-1],e,l*r.uniform(.66,.82),w*.64,dep+1)
    at=np.array(at,float); grow(at,np.array([.06,1,0.]),h*.30,h*.040,0)
    if branch is not None: P=curve([at+np.array([0,h*.33,0]),*[np.array(b,float) for b in branch]],8); segs.append((P,np.linspace(h*.024,h*.008,len(P)))); tips+= [q for q in P[-9:]]
    b=rock(*bark,seed,.85,.2,2.)
    V=[];F=[];U=[];k=0
    for P,w in segs: tube(P,w,b,seg=9 if w[0]>.03 else 6) if w[0]>.016 else None
    small=[s for s in segs if s[1][0]<=.016]
    for P,w in small:
        for i in range(len(P)-1): a_,c_=P[i],P[i+1]; s=np.array([w[i],0,0]); t=np.array([0,0,w[i]]); V+=[a_-s,a_+s,c_,a_-t,a_+t]; F+=[[k,k+1,k+2],[k+3,k+4,k+2]]; k+=5
    if V: mesh(V,F,None,paint(bark[0]),None,False)
    T=np.array(tips); T=T if keep is None else T[keep(T)]; g=r.integers(len(cols),size=leaves); c=T[r.integers(len(T),size=leaves)]+r.normal(0,.17*h/4.6,(leaves,3))*np.array([1.15,.8,1.15])
    for i,cc in enumerate(cols):
        p=c[g==i]; n=len(p); n_=r.normal(0,1,(n,3))+np.array([0,.9,.3]); n_/=np.linalg.norm(n_,axis=1)[:,None]; u=np.cross(n_,r.normal(0,1,(n,3))); u/=np.linalg.norm(u,axis=1)[:,None]; v=np.cross(n_,u); s=(r.uniform(.7,1.3,n)*size)[:,None]
        Q=np.stack([p-u*s,p+v*s*.45-u*s*.1+n_*s*.12,p+u*s*1.1,p-v*s*.45-u*s*.1+n_*s*.12],1).reshape(-1,3); q=np.arange(n)[:,None]*4; mesh(Q,np.r_[q+np.array([0,1,2]),q+np.array([0,2,3])],None,{'type':'twosided','b':{'type':'principled','base_color':rgb(cc),'roughness':.55,'specular':.4}},None,False)
    low=T[np.argsort(T[:,1])]; out=[]
    for i in range(apples): p=low[int(r.integers(int(len(low)*.75)))]+np.array([r.normal(0,.1),-.12,r.normal(0,.1)]); apple(p,.052*h/4.6,fruit,r.normal(0,10)); out.append(p)
    return T
def pines(L_,cols=('#1f3a3a','#2a4a44','#16302f'),snow=0.,seed=1,sn='#dfe8ff'):
    """[(x,y,z,h)]: firs, each of many drooping boughs, in a few meshes."""
    r=np.random.default_rng(seed); G={c:[] for c in (*cols,sn)}; Tk=[]
    for x,y,z,h_ in L_:
        n=int(150+h_*26); t=np.sort(r.random(n))**.8; yy=h_*(.10+.90*t); rad=h_*.21*(1-t)**.85*r.uniform(.75,1.12,n)+.03; a=r.uniform(0,6.28,n); c=np.c_[np.full(n,x),y+yy,np.full(n,z)]; d=np.c_[np.cos(a),0*a,np.sin(a)]; s=np.c_[-np.sin(a),0*a,np.cos(a)]; w=(rad*.42)[:,None]
        tip=c+d*rad[:,None]-np.c_[0*a,rad*.42,0*a]; m=c+d*rad[:,None]*.5+np.c_[0*a,rad*.06,0*a]; q=np.stack([c,m-s*w,tip,m+s*w],1); g=r.integers(len(cols),size=n); sw=r.random(n)<snow
        for i,cc in enumerate(cols): G[cc].append(q[(g==i)&~sw])
        G[sn].append(q[sw]); Tk.append((x,y,z,h_))
    for c,Q in G.items():
        Q=np.concatenate(Q) if Q else np.zeros((0,4,3))
        if len(Q): q=np.arange(len(Q))[:,None]*4; mesh(Q.reshape(-1,3),np.r_[q+np.array([0,1,2]),q+np.array([0,2,3])],None,paint(c),None,False)
    for x,y,z,h_ in Tk: tube([(x,y-.3,z),(x,y+h_*.5,z)],[h_*.022,h_*.01],paint('#3a2b26'),seg=6)
def cloudbank(c,s,n=26,seed=1,col='#f4f6ff',g=.06):
    r=np.random.default_rng(seed)
    for _ in range(n): p=np.array(c)+r.normal(0,1,3)*np.array(s); ball(p,r.uniform(.25,.6)*s[1]*1.6,paint(col),glow(col,g))
def wall(a,b,h_,tk=.34,bl=.42,cols=(('#6a655e','#b3aa9c'),('#5b5c62','#9b9a9c'),('#716352','#b59e84')),seed=1,ruin=0.,bev=.035,amp=.016,cap=True):
    """A dry stone wall, course by course, and broken where `ruin` says so."""
    r=np.random.default_rng(seed); M=[rock(*c,seed+i,.8,.3,.8) for i,c in enumerate(cols)]; a,b=np.array(a,float),np.array(b,float); d=b-a; Ln=np.hypot(d[0],d[2]); d/=Ln; ry=-np.degrees(np.arctan2(d[2],d[0])); hc=bl*.52; n=max(1,int(h_/hc))
    for j in range(n):
        x=-r.uniform(0,bl*.5)
        while x<Ln:
            w=bl*r.uniform(.7,1.35); e=min(x+w,Ln); s=max(x,0)
            lim=h_*(1-ruin*(.5+.5*np.sin(x*1.7+seed)+.35*r.random()))
            if e-s>.06 and (j+1)*hc<=lim+.02: c=a+d*((s+e)/2)+np.array([0,(j+.5)*hc,0]); block(c,(e-s-.015,hc-.012,tk*r.uniform(.92,1.08)),M[r.integers(len(M))],amp,bev,6,int(r.integers(999)),ry=ry)
            x+=w
def lamp(at,h_=2.3,k=9,col='#ffbf6a',pk=7,post=True):
    x,y,z=at; I=metal('#2b2a33',.45)
    if post: tube([(x,y,z),(x,y+h_,z)],.035,I,seg=10); lathe([(.12,0),(.10,.10),(.05,.18),(.035,.3)],(x,y,z),14,I); tube(curve([(x,y+h_*.9,z),(x+.0,y+h_+.10,z)]),.03,I)
    t=y+h_; lathe([(.05,0),(.10,.04),(.13,.30),(.16,.31)],(x,t,z),6,GLASS,smooth=False); lathe([(.19,.30),(.11,.40),(.03,.47),(.02,.54),(.001,.55)],(x,t,z),6,I,smooth=False); lathe([(.001,-.02),(.07,-.02),(.11,.03)],(x,t,z),6,I,smooth=False); ball((x,t+.15,z),.062,paint('#000000'),glow(col,k)); point((x,t+.15,z+.001),col,pk)
def kid(name,at,ry=180,size=1.,gain=1.,skip=()):
    """ry 180: seen from behind. Returns the places of its hands and head in the world."""
    q=json.load(open(KIDS+name+'.json')); T=np.array(X().translate(list(map(float,at))).rotate([0,1,0],ry).scale(size).matrix); who=name.split('-')[0]
    for m in q['meshes']:
        nm=m['name']
        if not nm or nm.startswith(('lens','glass','ink1-','ink2-','ink3-')) or nm in skip: continue
        v=np.array(m['v']).reshape(-1,3); f=np.array(m['f']).reshape(-1,3)
        if m['pic']: mesh(v,f,np.array(m['uv']).reshape(-1,2),{'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','filename':m['pic']},'roughness':.62,'specular':.3}},None,True,None,T); continue
        C=np.array(m['c']).reshape(-1,3) if m['c'] else np.ones((len(v),3))*.2; u,i=np.unique(C.round(2),axis=0,return_inverse=True); i=i.ravel(); pal=np.clip(u*gain,0,1)[None].astype('f4'); fi=i[f[:,0]]; v3_=v[f].reshape(-1,3); U=np.c_[(np.repeat(fi,3)+.5)/len(u),np.full(len(v3_),.5)]; vn=None
        mesh(v,f,np.c_[(i+.5)/len(u),np.full(len(v),.5)],{'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','data':mi.TensorXf(np.repeat(pal,2,0)),'raw':True,'filter_type':'nearest','wrap_mode':'clamp'},'roughness':.6,'specular':.3}},glow('#ff6a2a',2) if nm.startswith('glow') else None,True,None,T)
    return {k:(np.r_[np.array(p),1]@T.T)[:3] for k,p in q['J'].items()}
def disc(x,z,r=.5,y=.115,on=False,col=None,k=None):
    """A circle painted on the floor, as in the other streets: teal, and lit in violet when one stands in it."""
    a=np.linspace(0,2*np.pi,72,endpoint=False); v='#a06bff'
    for q,t in ((r*.94,.020),(r*.79,.006)): tube(np.c_[x+q*np.cos(a),0*a+y+.008,z+q*np.sin(a)],t,paint('#000000'),glow('#efe4ff' if on else '#eef8f6',2.6 if on else .9),closed=True,seg=6)
    if on: tube(np.c_[x+r*1.0*np.cos(a),0*a+y+.004,z+r*1.0*np.sin(a)],.034,paint('#000000'),glow(v,2.6),closed=True,seg=6)
    lathe([(.001,0),(r-.01,0)],(x,y,z),48,{'type':'twosided','b':{'type':'principled','base_color':rgb('#6b46c8' if on else '#1d6f78'),'roughness':.5,'specular':.4}},glow('#8b5cf0',.55) if on else glow('#1d6f78',.10),flip=True)
    if on: point((x,y+.35,z),'#a887ff',1.2)
    J.setdefault('spots',[]).append((x,y,z,r))
def dots(P,r=.03,col='#ffffff',k=4,every=1,fade=False):
    for i,p in enumerate(P[::every]): ball(p,r*(1 if not fade else .5+.5*i/len(P)),paint('#000000'),glow(col,k))
def moon(at,r,k=1.6,tex_=True):
    n=256; rr=np.random.default_rng(5); a=sum(nd.gaussian_filter(rr.standard_normal((n,2*n)),s,mode='wrap')*s for s in (5,11,22)); a=(a-a.mean())/a.std(); im=np.clip(.80+.13*a,.35,1)[...,None]*np.array(srgb('#fbf3dd'))*k; q={'type':'sphere','center':[0,0,0],'radius':1.,'to_world':X().translate(list(map(float,at))).rotate([0,1,0],60).scale(float(r)),'bsdf':paint('#000000'),'emitter':{'type':'area','radiance':{'type':'bitmap','data':mi.TensorXf(im.astype('f4')),'raw':True}}}; add(q)
def sun(d,c,k): add({'type':'directional','direction':list(d),'irradiance':glow(c,k)})
def amb(c,k): add({'type':'constant','radiance':glow(c,k)})
def sled(at,ry=0,load=None,col='#b5482e',size=1.,rz=0,rx=0):
    """A wooden sled with steel runners, as they were always built."""
    T0=X().translate(list(map(float,at))).rotate([0,1,0],ry).rotate([1,0,0],rx).scale(size); T=np.array(T0.matrix); W_=rock('#7a4a28','#c08a55',11,.55,.4,1.4); M=metal('#c9ced8',.25); C=satin(col,.4)
    def P(p): return (np.c_[np.array(p,float),np.ones(len(p))]@T.T)[:,:3]
    for s in (-1,1):
        tube(P(curve([(s*.24,.30,-.78),(s*.24,.12,-.74),(s*.24,.02,-.52),(s*.24,.015,0),(s*.24,.02,.55)],8)),.018*size,M,seg=8); tube(P([(s*.24,.235,-.62),(s*.24,.235,.55)]),.022*size,C,seg=8)
        for z in (-.42,.0,.42): tube(P([(s*.24,.02,z),(s*.24,.235,z)]),.018*size,C,seg=8)
    tube(P([(-.24,.30,-.78),(.24,.30,-.78)]),.022*size,C,seg=8)
    for i in range(5): x=-.22+i*.11; v=np.array([[x-.045,.245,-.68],[x+.045,.245,-.68],[x+.045,.245,.58],[x-.045,.245,.58],[x-.045,.275,-.68],[x+.045,.275,-.68],[x+.045,.275,.58],[x-.045,.275,.58]]); mesh(v,[[4,6,5],[4,7,6],[0,1,5],[0,5,4],[2,3,7],[2,7,6],[1,2,6],[1,6,5],[3,0,4],[3,4,7]],np.c_[v[:,0]*3,v[:,2]],W_,None,False,T=T)
    if load=='stones':
        r=np.random.default_rng(4)
        for p,s in (((-.12,.40,-.34),.15),((.12,.41,-.30),.16),((-.10,.41,.0),.16),((.13,.40,.05),.15),((.0,.42,.34),.17),((.0,.62,-.16),.15),((.03,.62,.18),.14)): q=P([p])[0]; boulder(q,(s*size,s*.82*size,s*size),rock('#5b5c66','#a5a3a6',int(s*100),.8,.3),int(s*1000)%17,.18)
    return P
def arrow3(a,b,col='#ffd35a',k=4,w=.035):
    a,b=np.array(a,float),np.array(b,float); d=b-a; l=np.linalg.norm(d); d/=l; tube([a,b-d*w*4.5],w,paint('#000000'),glow(col,k),seg=10); M_=trimesh.geometry.align_vectors([0,1,0],d); T=np.eye(4); T[:3,:3]=M_[:3,:3]; T[:3,3]=b-d*w*5.6; lathe([(w*3,0),(.001,w*6)],(0,0,0),18,paint('#000000'),glow(col,k),T=T); lathe([(.001,0),(w*3,.001)],(0,0,0),18,paint('#000000'),glow(col,k),T=T)
def line3(a,b,w=.012,col='#dff4ff',k=1.1): tube([a,b],w,paint('#000000'),glow(col,k),seg=6)
def run(cam,spp=None,depth=6,name=None,K=None,exp=None):
    K=K or float(sys.argv[3]) if len(sys.argv)>3 else 1; spp=spp or (int(sys.argv[4]) if len(sys.argv)>4 else 8)
    n=name or f'/home/user/work/lab/o-{sys.argv[1]}{os.environ.get("TAG","")}-{ORI}'; p=project(cam,W,H); O={'cam':[list(map(float,cam[0])),list(map(float,cam[1])),float(cam[2])],'W':W,'H':H}
    for k,v in J.items(): O[k]=[list(map(float,q)) for q in v] if isinstance(v,list) else list(map(float,v))
    json.dump(O,open(n+'.json','w')); finish(cam,W,H,spp,n,depth,K=K)
