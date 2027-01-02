# The journey of the states of matter: snow on one side, an arid canyon on the other. python state.py SCENE ORI K SPP
from world import *
from PIL import ImageDraw, ImageFilter, ImageEnhance
P_='/mnt/project-files/pictures/globe-lands/painted/'
MIST=[]
def puff(c,r,a=.5,col=(238,242,252),n=1,s=(0,0,0),seed=1,fade=1.):
    """Mist, foam, spray: soft clouds that are laid over the picture afterwards, each at its own distance."""
    q=np.random.default_rng(seed)
    for i in range(n): p=np.array(c,float)+q.normal(0,1,3)*np.array(s); MIST.append([*map(float,p),float(r*q.uniform(.6,1.35)),float(a*q.uniform(.5,1.)),*col])
def pic(f,box=None,grade=None,size=None):
    i=Image.open(f if f[0]=='/' else P_+f).convert('RGB'); i=i.crop(box) if box else i; i=i.resize(size,3) if size else i
    a=np.asarray(i).astype('f4')/255; return grade(a) if grade else a
def tolin(a): return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4).astype('f4')
def hsv(a):
    mx,mn=a.max(-1),a.min(-1); d=mx-mn+1e-6; r,g,b=a[...,0],a[...,1],a[...,2]; h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))/6; return h,d/(mx+1e-6),mx
def skymask(a,th=.34):
    """What is open sky in a painting: bright, and joined to its top edge. The mountains are drawn round with ink."""
    l=nd.gaussian_filter(a.mean(-1),1.0); e=nd.gaussian_gradient_magnitude(a.mean(-1),1.6); ok=(l>th)&(e<.045); ok=nd.binary_erosion(ok,iterations=3); lab,n=nd.label(ok); keep=np.unique(lab[2:8]); keep=keep[keep>0]; m=np.isin(lab,keep); m=nd.binary_closing(np.pad(nd.binary_dilation(m,iterations=4),40,mode='edge'),iterations=12)[40:-40,40:-40]; return nd.gaussian_filter(nd.binary_fill_holes(m).astype('f4'),1.5)[...,None]
def winter(a,warm=.0):
    """The same painting after a night of snow: the sky stays as it was."""
    a0=a; sk=skymask(a)
    h,s,v=hsv(a); leaf=np.clip((s-.22)/.2,0,1)*((h<.47)|(h>.9)); l=a.mean(-1,keepdims=True); up=np.clip((nd.gaussian_filter(v,1.2)-nd.gaussian_filter(np.roll(v,-5,0),2.0))*5+.25+1.5*(v-nd.gaussian_filter(v,18)),0,1)[...,None]
    cold=l*np.array([.62,.72,.98])*.72+.03; white=np.array([.86,.91,1.])*(.55+.55*l); fir=cold*(1-up*.75)+white*up*.75; a=a*(1-leaf[...,None])+fir*leaf[...,None]
    rock_=np.clip(1-s*2.4,0,1)[...,None]*np.clip((v-.42)/.25,0,1)[...,None]; a=a*(1-rock_*.45)+np.array([.90,.94,1.])*rock_*.45*(.5+.6*l); a=np.clip(a*(1+warm*np.array([.10,.02,-.06])),0,1); return a*(1-sk)+a0*sk
def night(a,k=.55): l=a.mean(-1,keepdims=True); return np.clip((a*.45+l*.55)*np.array([.34,.46,.95])*k*1.9,0,1)
def backdrop(a,w,z,y0,k=1.,x0=0,bend=.0):
    """A painting that stands far behind, as in the other streets."""
    a=tolin(a)*k; h=w*a.shape[0]/a.shape[1]; n=30; t=np.linspace(-1,1,n); V=[];U=[];F=[]
    for j in (0,1):
        for i,q in enumerate(t): V.append([x0+q*w/2,y0+h*j,z+bend*q*q]); U.append([i/(n-1),1-j])
    for i in range(n-1): F+=[[i,i+1,i+n],[i+1,i+n+1,i+n]]
    mesh(V,F,U,paint('#000000'),{'type':'bitmap','data':mi.TensorXf(a),'raw':True,'wrap_mode':'clamp'},True)
def tx(a,rough=.85,spec=.2,**k): return {'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','data':mi.TensorXf(tolin(a) if k.pop('srgb',True) else a.astype('f4')),'raw':True,'wrap_mode':'mirror'},'roughness':rough,'specular':spec,**k}}
RED=lambda: pic('us/far.png',(0,10,440,760)); RED2=lambda: pic('us/far.png',(2290,60,2650,700)); GREY=lambda: pic('no/far.png',(1930,260,2180,760))
def cliff(a,b,h,im,amp=.5,n=150,m=170,seed=1,y0=-.3,uvw=5.,strata=.35,lean=.10,top=.25,cap=None,uo=0.):
    """A wall of rock in layers: each layer stands out or lies back, and the painting is laid on it."""
    a,b=np.array(a,float),np.array(b,float); d=b-a; Ln=np.hypot(*d); d/=Ln; nr=np.array([-d[1],d[0]]); u=np.linspace(0,Ln,n); v=np.linspace(0,1,m); uu,vv=np.meshgrid(u,v); uu,vv=uu.ravel(),vv.ravel(); r=np.random.default_rng(seed)
    H=h*(1+top*noise(np.c_[uu*.35,0*uu,0*uu+seed],1,3,seed=seed)); y=y0+vv*H; w=noise(np.c_[uu*.25,0*uu,0*uu],1,2,seed=seed+4)*.35
    k=(y+w)/strata; layer=np.floor(k); fr=k-layer; off=r.random(400)[layer.astype(int)%400]; off2=r.random(400)[(layer.astype(int)+1)%400]; o=off*(1-ss(.72,1,fr))+off2*ss(.72,1,fr)
    bx=noise(np.c_[uu*.9,y*.25,0*uu],1,3,seed=seed+2); ck=np.abs(noise(np.c_[uu*1.3,y*.3,0*uu],1,2,seed=seed+6)); z=amp*(o*.55+bx*1.5-.35*ss(.10,.0,ck)+.16*noise(np.c_[uu,y,0*uu],3,3,seed=seed+8))-lean*y
    X_=a[0]+d[0]*uu+nr[0]*z; Z_=a[1]+d[1]*uu+nr[1]*z; V=np.c_[X_,y,Z_]; i=np.arange(n*m).reshape(m,n); A_,B_,E_,D_=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); asp=im.shape[0]/im.shape[1]
    U=np.c_[uu/uvw+uo,1-(y-y0)/(uvw*asp)]; mesh(V,np.r_[np.c_[A_,B_,E_],np.c_[B_,D_,E_]],U,tx(im),None,True)
def snowland(fn,x0,x1,z0,z1,nx,nz,bare=None,rock_=('#3c4260','#7a7f9c'),col='#dfe7fb',seed=1,marks=()):
    """Snow with wind in it; where `bare` says so, the rock shows."""
    f=lambda x,z: fn(x,z)+.05*n2(x,z,.8,3,seed)+.018*np.sin(7*(z+.5*x+1.2*n2(x,z,.4,2,seed+3)))*ss(.0,.3,n2(x,z,.3,2,seed+5))
    def c(x,z,y,s):
        q=n2(x,z,1.6,4,seed+1); k=np.clip(1.02+.16*q,0,1.1)[:,None]*L(col); 
        if bare is not None: w=np.clip(bare(x,z,y,s),0,1); k=k*(1-w[:,None])+mixc(L(rock_[0]),L(rock_[1]),np.clip(.5+q*1.2,0,1))*w[:,None]
        return np.clip(k,0,1)
    return sheet(f,x0,x1,z0,z1,nx,nz,c,.75,spec=.25)
def at(fn): return lambda x,z: float(fn(np.array([float(x)]),np.array([float(z)]))[0])
BRZ=lambda: metal('#c98a3a',.26)
def sunwheel(at_,ry=0,turn=0.,R=.80,sun_=1.,lit=.7,y=1.16):
    """One big wheel of bronze: sun on one side of its rim, snowflake on the other. Who turns it moves the sun."""
    T0=X().translate(list(map(float,at_))).rotate([0,1,0],ry); T=np.array(T0.matrix); B=BRZ(); D=metal('#5a4636',.4); S_=rock('#5d5870','#a59aa6',5,.8,.3,1)
    P=lambda p:(np.c_[np.array(p,float).reshape(-1,3),np.ones(len(np.array(p).reshape(-1,3)))]@T.T)[:,:3]
    a=np.linspace(0,2*np.pi,96,endpoint=False); C=lambda r,z=0:np.c_[r*np.cos(a),y+r*np.sin(a),0*a+z]
    tube(P(C(R)),.036,B,closed=True,seg=12); tube(P(C(R*.72)),.018,B,closed=True,seg=8); tube(P(C(R*.20)),.03,B,closed=True,seg=8)
    for i in range(8): q=turn+i*np.pi/4; c,s=np.cos(q),np.sin(q); tube(P([(R*.2*c,y+R*.2*s,0),(R*1.0*c,y+R*1.0*s,0)]),.016,B,seg=8); tube(P([(R*c,y+R*s,0),(R*1.15*c,y+R*1.15*s,0)]),.030,rock('#5a3a22','#9a6a40',9,.6,.35,1.3),seg=8); ball(P([(R*1.16*c,y+R*1.16*s,0)])[0],.036,B)
    tube(P([(0,y,-.34),(0,y,.10)]),.055,D,seg=12)
    for s in (-1,1): tube(P([(s*.50,0,-.28),(s*.05,y+.02,-.28)]),.05,D,seg=10)
    tube(P([(-.62,.03,-.28),(.62,.03,-.28)]),.055,D,seg=10)
    c,s=np.cos(turn+np.pi/2),np.sin(turn+np.pi/2); p=P([(R*.47*c,y+R*.47*s,.02)])[0]; ball(p,.105,paint('#000000'),glow('#ffc24a',3.2*lit+.4)); 
    for i in range(12): q=i*np.pi/6; o=np.array([R*.47*c,y+R*.47*s,.02]); tube(P([o+[.135*np.cos(q),.135*np.sin(q),0],o+[.19*np.cos(q),.19*np.sin(q),0]]),.011,paint('#000000'),glow('#ffc24a',2.6*lit+.3),seg=5)
    o=np.array([-R*.47*c,y-R*.47*s,.03])
    for i in range(6):
        q=i*np.pi/3; e=np.array([np.cos(q),np.sin(q),0]); tube(P([o,o+e*.17]),.012,paint('#000000'),glow('#bfe6ff',1.4),seg=5)
        for w in (-.6,.6): f=np.array([np.cos(q+w),np.sin(q+w),0]); tube(P([o+e*.10,o+e*.10+f*.06]),.009,paint('#000000'),glow('#bfe6ff',1.4),seg=5)
    J['wheel']=tuple(P([(0,y,0)])[0]); return P
def water(x0,x1,z0,z1,y,nx,nz,lo='#0f4a5e',hi='#8fd0d8',amp=.05,f=1.2,seed=1,rough=.08,foam=None,fn=None,flow=1.):
    """Water with waves; foam where `foam` says so."""
    h=(fn or (lambda x,z:0*x+y)); g=lambda x,z:h(x,z)+amp*n2(x,z*flow,f,4,seed)
    def c(x,z,yy,s):
        q=n2(x,z*flow,f*1.4,4,seed+3); k=mixc(L(lo),L(hi),np.clip(.32+q*1.1,0,1))
        if foam is not None: w=np.clip(foam(x,z),0,1)*ss(-.25,.25,n2(x,z*flow,f*3,4,seed+5)+.9*(np.clip(foam(x,z),0,1)-.5)); k=k*(1-w[:,None])+L('#f2f8ff')*w[:,None]
        return np.clip(k,0,1)
    return sheet(g,x0,x1,z0,z1,nx,nz,c,rough,spec=.7)
def drops(P,r,col='#eef8ff',k=.25):
    """Many small drops in one mesh."""
    P=np.asarray(P,float); r=np.broadcast_to(r,(len(P),)); b=np.array([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],float); f=np.array([[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]]); V=(P[:,None]+b[None]*r[:,None,None]).reshape(-1,3); F=(f[None]+np.arange(len(P))[:,None,None]*6).reshape(-1,3); mesh(V,F,None,satin(col,.15),glow(col,k),True)
def rope(a,b,sag=.1,r=.014,col='#c9a878'): a,b=np.array(a,float),np.array(b,float); t=np.linspace(0,1,14)[:,None]; P=a+(b-a)*t; P[:,1]-=sag*4*(t[:,0]*(1-t[:,0])); tube(P,r,paint(col),seg=6)
def save_mist(): json.dump(MIST,open(f'/home/user/work/lab/m-{sys.argv[1]}-{ORI}.json','w'))
def go(cam,depth=6): save_mist(); run(cam,depth=depth)
def lantern(at_,level=.6,s=1.,hang=False):
    """What the child carries all along: a lantern that holds heat. It fills when something freezes, and empties when something melts."""
    x,y,z=at_; B=BRZ(); D=metal('#5a4636',.4); h=lambda q:y+q*s
    lathe([(r*s,q*s) for r,q in ((.001,0),(.15,0),(.16,.03),(.13,.06),(.11,.07))],(x,y,z),28,B); lathe([(r*s,q*s) for r,q in ((.13,.36),(.155,.38),(.10,.46),(.045,.50),(.001,.505))],(x,y,z),28,B)
    for i in range(6): a=i*np.pi/3; tube([(x+.135*s*np.cos(a),h(.05),z+.135*s*np.sin(a)),(x+.135*s*np.cos(a),h(.38),z+.135*s*np.sin(a))],.009*s,B,seg=6)
    a=np.linspace(0,2*np.pi,40); tube(np.c_[x+.085*s*np.cos(a),h(.575)+.085*s*np.sin(a),0*a+z],.011*s,B,seg=6)
    top=.07+.29*level; lathe([(r*s,q*s) for r,q in ((.001,.07),(.105,.07),(.115,.10),(.115,top),(.001,top+.004))],(x,y,z),28,paint('#000000'),swirl('#ff8a2a',3.4,'#ffe08a',seed=4)); lathe([(.120*s,.07*s),(.120*s,.365*s)],(x,y,z),28,GLASS)
    point((x,h(.22),z+.22*s),'#ff9a4a',1.5*level*s); J['lantern']=(x,h(.66),z); J['lant0']=(x,h(.2),z)
def airship(C,L_,R_,YAW,slack=.30,sz=1.):
    C=np.array(C,float)
    def hull(nu,nv,slack=slack):
        u=np.linspace(0,1,nu); t=np.linspace(0,2*np.pi,nv); uu,tt=np.meshgrid(u,t,indexing='ij'); s=uu*2-1; r_=R_*np.clip(1-np.abs(s+.12)**2.5*np.where(s<-.12,1.05,.98),0,1)**.55; r_[0]=0; r_[-1]=0
        G=12; g=1-.035*np.abs(np.cos(G*tt/2))**.35*0-.045*(np.abs(np.sin(G*tt/2)))**12*1.0; low=np.clip(-np.sin(tt)-.15,0,1)/.85; r2=r_*g*(1-slack*low**1.5*(.75+.25*np.sin(uu*40+3*np.sin(tt*5)))*np.clip(1-np.abs(s)*.8,0,1)); r2=r2*(1+.018*low*np.sin(uu*70+tt*3))
        return s*L_,r2*np.sin(tt),r2*np.cos(tt),uu,tt
    ex,ey,ez,uu,tt=hull(220,240); ca,sa=np.cos(YAW),np.sin(YAW); V=np.c_[C[0]+(ex*ca+ez*sa).ravel(),C[1]+ey.ravel(),C[2]+(-ex*sa+ez*ca).ravel()]
    i=np.arange(ex.size).reshape(ex.shape); A_,B2,E_,D_=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); F=np.r_[np.c_[A_,B2,E_],np.c_[B2,D_,E_]]
    im=np.zeros((240,220,3)); g=np.linspace(0,12,240,endpoint=False); uq=np.linspace(0,1,220)
    for a in range(240):
        k=int(g[a]); base=L('#d9573a') if k%2==0 else L('#f3e3c6'); im[a]=base
    bd=(np.abs(uq-.30)<.035)|(np.abs(uq-.72)<.035); im[:,bd]=L('#2f5f7a'); seam=np.minimum(g%1,1-g%1)<.05; im[seam]*=.55
    for q in np.linspace(.08,.92,15): im[:,np.abs(uq-q)<.0032]*=.72
    U=np.c_[uu.ravel(),1-tt.ravel()/(2*np.pi)]; im=np.kron(im,np.ones((3,3,1)))*(1+.07*np.random.default_rng(3).standard_normal((720,660,1)))
    mesh(V,F,U,{'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','data':mi.TensorXf(im[::-1].copy().clip(0,1).astype('f4')),'raw':True},'roughness':.62,'specular':.3,'sheen':.3}},None,True)
    def W_(x,y,z): return np.array([C[0]+x*ca+z*sa,C[1]+y,C[2]-x*sa+z*ca])
    # the fins at its tail, sewn on ribs
    for (dy,dz) in ((1,0),(-1,0),(0,1),(0,-1)):
        q=[(.70*L_,.64*R_),(1.06*L_,.18*R_),(1.20*L_,.90*R_),(.95*L_,1.2*R_)]; P=[W_(a,dy*b,dz*b) for a,b in q]; mesh(P,[[0,1,2],[0,2,3]],None,{'type':'twosided','b':{'type':'principled','base_color':rgb('#2f5f7a'),'roughness':.6}},None,False)
        for a,b in ((0,3),(3,2),(2,1)): tube([P[a],P[b]],.035,rock('#5a3a22','#a8764a',9,.6,.35,1.3),seg=8)
    # its basket of wood, hung on ropes
    bk=W_(-.2,-R_-1.6*sz,0); WD=rock('#6a4026','#b9814e',9,.6,.35,1.2)
    def bx(x,y,z,s,b): T=np.array(X().translate([float(q) for q in bk]).rotate([0,1,0],float(np.degrees(YAW))).scale(sz).translate([x,y,z]).matrix); v=np.array([[i*s[0]/2,j*s[1]/2,k*s[2]/2] for i in (-1,1) for j in (-1,1) for k in (-1,1)]); F=[[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]]; V3=v[np.array(F)].reshape(-1,3); mesh(V3,np.arange(36).reshape(-1,3),np.c_[V3[:,0]*1.2+V3[:,2],V3[:,1]*2],b,None,False,None,T)
    bx(0,0,0,(2.0,.10,1.0),WD)
    for j in range(4):
        for s in (-1,1): bx(0,.15+j*.17,s*.48,(2.0,.14,.05),WD); bx(s*.98,.15+j*.17,0,(.05,.14,.94),WD)
    for a in (-1,1):
        for b in (-1,1): bx(a*.98,.42,b*.48,(.08,.90,.08),WD); p=bk+sz*np.array([a*.98*ca+b*.48*sa,.85,-a*.98*sa+b*.48*ca]); tube([p,W_(-.2+a*.40*L_,-.78*R_,b*.43*R_)],.016,paint('#d8bd8e'),seg=6)
    bx(0,.86,.48,(2.1,.06,.08),BRZ()); bx(0,.86,-.48,(2.1,.06,.08),BRZ())
    return W_
