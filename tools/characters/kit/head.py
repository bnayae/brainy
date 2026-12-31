"""the parts of a head: everything is read off the drawing in the 1400 px space of the head crop and lifted onto the face and the hair volume"""
from core import *; import core
OUT=[]; MIR=[]; META={}; INK='#1a1112'
def add(name,m,v,f,c=(1,1,1,1),a=None,n=None,o=0,t=None,mo=None,w=None):
    v=np.asarray(v,float); f=[list(map(int,q)) for q in f]; c=np.asarray(c,float); c=np.broadcast_to(c,(len(v),c.shape[-1])); c=np.c_[c,np.ones(len(v))] if c.shape[1]==3 else np.array(c); n=vn(v,f) if n is None else n
    a=np.zeros((len(v),4)) if a is None else np.broadcast_to(np.asarray(a,float),(len(v),4)).copy()
    if t is None and m=='hair': r=nz(v-[0,-150,Hs.ZC]); q=toimg(v); hw=getattr(C,'hairw',(.12,.35)); wq=sm((r@core.RV-hw[0])/hw[1]); t=np.c_[q,toimg(v*[-1,1,1]),wq]
    elif t is None: q=toimg(v); t=np.c_[q,toimg(v*[-1,1,1]),sm((n@core.RV-.05)/.25)]
    elif np.shape(t)[1]==2: t=np.c_[t,t,np.ones(len(v))]
    OUT.append(dict(name=name,m=m,v=v,f=f,n=n,c=c,a=a,o=o,t=np.asarray(t,float)/[1400,1400,1400,1400,1],mo=mo,w=w)); return OUT[-1]
def patch(sh,poly,step,lift): p,f=fill(poly,step); v=sh.hit(p,lift); return p,v,face_out(v,f,core.RV)
def ribbon(name,sh,pts,w,col=INK,lift=3,n=26,taper=(0,0),m='ink',alpha=1,o=3,mo=None):
    """an ink line on a surface. w: one width, or one for each of a few places along it"""
    P=cr_(pts,n); u=np.linspace(0,1,n); W=np.interp(u,np.linspace(0,1,len(w)),w) if np.ndim(w) else float(w)*np.minimum(1,taper[0]+(1-taper[0])*sm(u/.45))*np.minimum(1,taper[1]+(1-taper[1])*sm((1-u)/.25)); W=np.maximum(W,.6)
    t=nz(np.gradient(P,axis=0)); nn=np.c_[-t[:,1],t[:,0]]; v=np.stack([sh.hit(P+nn*(W*k)[:,None],lift) for k in(-.5,0,.5)],1).reshape(-1,3); A=np.zeros((len(v),4)); A[:,0]=np.tile([0,.5,1],n); A[:,1]=np.repeat(u,3); A[:,2]=np.repeat(W,3)
    return add(name,m,v,face_out(v,quads(n,3,False),core.RV),np.r_[hexc(col),alpha],A,o=o,mo=mo)
# ------------------------------------------------ face
def undercap(V):
    """the skull stays under the hair"""
    y=V[:,1]; dn=np.where(y>150,-(150+(y-150)/Hs.SH[1]),-y); dn=np.clip(dn,-667,470); zc=Hs.ZC-Hs.SH[0]*np.clip((-dn-150)/518,0,1)**2; th=np.arctan2(V[:,0],V[:,2]-zc); H=hpt(th,dn); r=np.hypot(V[:,0],V[:,2]-zc); rh=np.hypot(H[:,0],H[:,2]-zc); f=np.minimum(1,.93*rh/np.maximum(r,1)); g=sm((y+60)/120)[:,None]; W=V.copy(); W[:,0]=V[:,0]*f; W[:,2]=zc+(V[:,2]-zc)*f; return V*(1-g)+W*g
def face(skin):
    global FV,FF,FS; FV,FF,(fn,fm)=facegrid(); FV=undercap(FV); FS=Shell(FV,FF); wn=vn(FV,FF); sn=nz(FV*[1.25,.55,1]+[0,-60,330]); fk=sm((FV[:,2]+230)/120)[:,None]      # lit like a smooth ball
    ri=sorted(set(range(0,fn,2))|{fn-1}); ci=list(range(0,fm,2)); ix=np.array([[r*fm+q for q in ci] for r in ri]).ravel(); add('face','skin',FV[ix],quads(len(ri),len(ci),False),hexc(skin),n=nz(wn*(1-fk)+sn*fk)[ix]); return FS
def skull(col,y=-40.,z=-262.):
    """the back of the skull and behind the ears is as dark as the roots of the hair, so no skin shows between the locks"""
    for o in OUT:
        if o['name']!='face': continue
        v=o['v']; b=(v[:,2]<z)&(v[:,1]>y-230); F=[f for f in o['f'] if b[f].all()]; o['f']=[f for f in o['f'] if not b[f].all()]; ix=np.unique(np.array(F).ravel()); m=np.full(len(v),-1); m[ix]=np.arange(len(ix)); add('skull','toon',v[ix],[[int(m[i]) for i in f] for f in F],hexc(col),n=o['n'][ix]); return
def nose_lines(line,w=(3,5,7,7.5,6,3),ink='#5a2c1e',hole=None,hw=6,under=None,shade='#b07a5a',sa=.8,hi=None,light='#ffe9d0',la=.85,side=None,si=.35):
    """the nose, as sharp as an eye: the line from the bridge round the tip (thick where it turns), the nostril, the hard shadow under the tip, the spot of light on the bridge. all of it is drawn and none of it is painted into the skin, so it stays sharp up close"""
    P=lambda nm,g,c,a,l,o: (lambda r:add(nm,'ink',r[1],r[2],np.r_[hexc(c),a],[.5,.5,20,0],o=o))(patch(FS,closed(g,48),5,l))
    if side is not None: P('nside',side,shade,si,1.8,1)
    if under is not None: P('nsh',under,shade,sa,2.2,1)
    if hi is not None: P('nhi',hi,light,la,2.6,2)
    ribbon('nose',FS,line,list(w),ink,4,n=34)
    if hole is not None: ribbon('nos',FS,hole,[hw*.45,hw,hw*.9,hw*.35],ink,4)
def on_face(P,lift=3.):
    r=[FS.b.find_nearest(Vector(p)) for p in P]; return np.array([np.array(a[0])+np.array(a[1])*(lift if np.dot(a[1],p-np.array([0,-100.,-220]))>0 else -lift) for a,p in zip(r,np.asarray(P,float))])
def jawline(col=INK,w=12.,to=108.,lift=2.5,under='#7f5038'):
    """the line under the cheek and the chin. from the front it is the edge of the face, and from the side it still parts the jaw from the neck. under: the colour of the shade below it"""
    for o in OUT:
        if o['name']=='face': y=np.array(fpt(np.radians(np.linspace(-180,180,161)),Fc.jaw(np.abs(np.linspace(-180,180,161)))))[:,1]; v=o['v']; an=np.degrees(np.arctan2(v[:,0],v[:,2]-ZC(-v[:,1]))); m=v[:,1]<np.interp(an,np.linspace(-180,180,161),y)-1.; F=[f for f in o['f'] if m[f].sum()>=3]; o['f']=[f for f in o['f'] if m[f].sum()<3]; ix=np.unique(np.array(F).ravel()); g=np.full(len(v),-1); g[ix]=np.arange(len(ix)); add('chinunder','plain',v[ix],[[int(g[i]) for i in f] for f in F],hexc(under),n=o['n'][ix]); break
    th=np.linspace(-180,180,161); r=149; V=FV.reshape(-1,161,3); N=vn(FV,FF).reshape(-1,161,3); i=np.where(np.abs(th)<=to)[0]; N=N*np.sign((N[r]*(V[r]-[0,-100,-200])).sum()); L=V[r][i]; o=nz(N[r]+N[r-1])[i]; L=L+o*lift; a=np.abs(th[i])/to; W=w*(.85+.15*sm(a/.35))*(1-sm((a-.62)/.38)*.85); t=nz(np.gradient(L,axis=0)); b=nz(np.cross(t,o))
    v=np.stack([L+b*(W*k)[:,None] for k in(-.5,0,.5)],1).reshape(-1,3); A=np.zeros((len(v),4)); A[:,0]=np.tile([0,.5,1],len(i)); A[:,1]=.5; A[:,2]=w; add('jaw','ink',v,face_out(v,quads(len(i),3,False),np.repeat(o,3,0)),np.r_[hexc(col),1],A,o=3)
def roots(HL,col,a0=-86.,a1=86.,step=3.4,long=(16,46),w=19.,seed=4,up=22.):
    """the short hairs where the hair begins, so its edge is not a straight cut. HL: the hairline, how far down it is at each angle"""
    rng=np.random.default_rng(seed); vs=[]; fs=[]; n=6
    for a in np.arange(a0,a1,step):
        a=a+rng.uniform(-1.,1.); L=rng.uniform(*long); u=np.linspace(0,1,n); dr=rng.uniform(-2.5,2.5)+a*.02; dn=float(HL(a))-up+(L+up)*u; P=on_face(fpt(np.radians(a+dr*u**1.5),dn),4.); t=nz(np.gradient(P,axis=0)); o=nz(P-np.array([0,-100.,-220])); b=nz(np.cross(t,o)); W=w*rng.uniform(.7,1.3)*(1-u)**.8+.4; k=len(vs)*2*n
        vs.append(np.stack([P-b*W[:,None]/2,P+b*W[:,None]/2],1).reshape(-1,3)); fs+=[[k+i*2,k+i*2+1,k+i*2+3,k+i*2+2] for i in range(n-1)]
    v=np.concatenate(vs); add('roots','ink',v,face_out(v,fs,nz(v-np.array([0,-100.,-220]))),np.r_[hexc(col),1],[.5,.5,20,0],o=2)
def hatch(lines,col,w=3.2,alpha=.7):
    """a few short strokes of the pen, for a blush or a shadow"""
    for l in lines: ribbon('hatch',FS,l,[w*.4,w,w*.4],col,2.8,n=8,alpha=alpha,o=1)
def lids(E):
    G=closed(E['white'],400); x=np.linspace(G[:,0].min()+1,G[:,0].max()-1,120); return x,np.array([G[np.abs(G[:,0]-q)<4,1].min() for q in x]),np.array([G[np.abs(G[:,0]-q)<4,1].max() for q in x])
def eye(E,s,low='#7a4632',crease='#5e2a1b',lash='#160b0c'):
    """E: white, iris (x,y,rx,ry,turn), pupil (x,y,rx,ry), hi (x,y,rx,ry,turn), hi2 (x,y,rx,ry), lash, crease, low, upper: which point of white is the middle of the upper lid. s: 0 her left eye, 1 her right"""
    LX,LU,LD=lids(E); fu=lambda q:np.interp(q,LX,LU); fd=lambda q:np.interp(q,LX,LD); sd='R' if s else 'L'; p,v,f=patch(FS,closed(E['white'],90),7,2.2); ix,iy,rx,ry,ro=E['iris']; r=np.radians(ro); q=p-[ix,iy]; A=np.zeros((len(p),4)); A[:,0]=(q[:,0]*np.cos(r)+q[:,1]*np.sin(r))/rx; A[:,1]=(-q[:,0]*np.sin(r)+q[:,1]*np.cos(r))/ry
    A[:,2]=p[:,1]-E['white'][E['upper']][1]; A[:,3]=s; cc=np.zeros((len(p),4)); cc[:,1]=fd(p[:,0])-fu(p[:,0]); cc[:,0]=(p[:,1]-fu(p[:,0]))/np.maximum(cc[:,1],6); px,py,pr,ps=E['pupil']; hx,hy,hr,hs,ha=E['hi']
    k=lambda X,Y:(((X-ix)*np.cos(r)+(Y-iy)*np.sin(r))/rx,(-(X-ix)*np.sin(r)+(Y-iy)*np.cos(r))/ry); META[s]=dict(pupil=k(px,py)+(pr/rx,ps/ry),hi=k(hx,hy)+(hr/rx,hs/ry,np.radians(ha-ro)),hi2=k(E['hi2'][0],E['hi2'][1])+(E['hi2'][2]/rx,E['hi2'][3]/ry)); add('eye%d'%s,'eye',v,f,cc,A,o=1)
    p,v,f=patch(FS,E['lash'],7,4.5); q=p.copy(); d=fd(p[:,0])-fu(p[:,0]); q[:,1]+=d*.97+(fu(p[:,0])-p[:,1])*.45; add('lash','ink',v,f,np.r_[hexc(lash),1],[.5,.5,20,0],o=2,mo={'blink'+sd:FS.hit(q,5.5)-v})
    if E.get('crease'): ribbon('crease',FS,E['crease'],E.get('cw',9),crease,3.5,taper=(.55,.2),alpha=.85)
    if E.get('low'): ribbon('low',FS,E['low'],5.5,low,3.5,taper=(.3,.2),alpha=.7)
def brow(up,lo,col,edge=INK,w=5):
    k0=len(OUT); a,b=cr_(up,24),cr_(lo,24); p,v,f=patch(FS,np.r_[a,b[::-1]],7,3); add('brow','ink',v,f,np.r_[hexc(col),1],[.5,.5,20,0],o=2)
    if w: ribbon('b1',FS,up,w,edge,4,taper=(.4,.3)); ribbon('b2',FS,lo,w,edge,4,taper=(.6,.3))
    for o in OUT[k0:]: g=np.sign(o['v'][:,0].mean()); inn=sm((230-np.abs(o['v'][:,0]))/150); o['mo']={'focus':np.stack([-g*10*inn,-26*inn,0*inn],1),'wide':np.stack([0*inn,22+0*inn,-6+0*inn],1)}
def mouth_line(P,w,col='#4a1c10',lip=None,lipc='#8a5138',lipa=.85):
    o=ribbon('mouth',FS,P,w,col,3,n=40); x=o['v'][:,0]; mc=x.mean(); r=np.abs(x-mc).max(); e=(x-mc)/r; o['mo']={'smile':np.stack([e*16,30*np.abs(e)**2.2-8,-10*np.abs(e)**2],1)}
    if lip is not None: p,v,f=patch(FS,closed(lip,40),6,2.4); add('lip','ink',v,f,np.r_[hexc(lipc),lipa],[.5,.5,20,0],o=1)
def mouth_open(out,teeth=None,tongue=None,line=None,shut=None,dark='#4a1f20',white='#f3ece4',red='#b5605a',ink=INK,w=9,lip=None,lipc='#8a5138'):
    """an open mouth. shut: the line it closes to. the shape 'open' is 1 in the drawing and 0 when the mouth is a line"""
    L=cr_(shut,60); f=lambda p:np.c_[p[:,0],np.interp(p[:,0],L[:,0],L[:,1])]; k0=len(OUT); G=closed(out,70); xs=(G[:,0].min(),G[:,0].max()); ls=(L[:,0].min(),L[:,0].max()); fx=lambda p:np.c_[np.interp(p[:,0],xs,ls),p[:,1]]
    for nm,P,c,o,l in(('mo',out,dark,1,2.),('tongue',tongue,red,2,2.6),('teeth',teeth,white,2,3.)):
        if P is None: continue
        p,v,q=patch(FS,closed(P,60),7,l); add(nm,'ink',v,q,np.r_[hexc(c),1],[.5,.5,20,0],o=o,mo={'shut':FS.hit(f(fx(p)),l)-v})
    n=90; P=closed(out,n); t=nz(np.roll(P,-1,0)-np.roll(P,1,0)); nn=np.c_[-t[:,1],t[:,0]]; W=np.full(n,float(w)); R=[P+nn*(W*k)[:,None] for k in(-.5,0,.5)]; v=np.stack([FS.hit(r,4) for r in R],1).reshape(-1,3); Q=f(fx(P)); ds=[np.c_[Q[:,0],Q[:,1]+k*W*.62] for k in(-.5,0,.5)]; A=np.zeros((3*n,4)); A[:,0]=np.tile([0,.5,1],n); A[:,1]=.5; A[:,2]=w
    F=[[i*3+k,((i+1)%n)*3+k,((i+1)%n)*3+k+1,i*3+k+1] for i in range(n) for k in(0,1)]; add('mouth','ink',v,face_out(v,F,core.RV),np.r_[hexc(ink),1],A,o=3,mo={'shut':np.stack([FS.hit(d,4) for d in ds],1).reshape(-1,3)-v})
    if lip is not None: p,v,q=patch(FS,closed(lip,40),6,2.4); add('lip','ink',v,q,np.r_[hexc(lipc),.6],[.5,.5,20,0],o=1,mo={'shut':np.tile([0,38,0],(len(v),1))})
class At:
    """a flat card behind or beside something: points keep their place in the picture and stand at depth d on the sight line"""
    def __init__(s,sh,l): s.sh,s.l=sh,l
    def hit(s,uv,lift=0): return s.sh.hit(uv,s.l+lift)
class Plane:
    """a flat sheet through the point O with the normal n"""
    def __init__(s,O,n): s.O,s.n=np.asarray(O,float),nz(np.asarray(n,float))
    def hit(s,uv,lift=0): o=fromimg(np.atleast_2d(np.asarray(uv,float)),3000.); r=np.array(core.RAY); return o+r*((((s.O-o)@s.n)/(r@s.n))-lift)[:,None]
def earplane(uv,out=.6,back=0): p=FS.hit([uv])[0]; g=np.sign(p[0]); return Plane(p-[g*back,0,0],[g,0,out])
def ear(poly,lines=(),skin='#a96e53',ink=INK,line='#4c2116',lift=-62,mirror=True,sh=None,w=12,shade=None,rim=None):
    """rim: the part of its edge that is drawn with a line, if not all of it: an ear has none where it grows out of the cheek"""
    k0=len(OUT); E=sh or At(HS,lift); p,v,f=patch(E,closed(poly,60),14,0); add('ear','skin',v,f,hexc(skin),o=1); ribbon('earl',E,rim or poly,w,ink,5,n=40,taper=(.5,.5) if rim else (.7,.7))
    for P,wd in lines: ribbon('eari',E,P,wd,line,5,taper=(.4,.3))
    if mirror:
        for o in OUT[k0:]: MIR.append(dict(o,v=o['v']*[-1,1,1],n=o['n']*[-1,1,1],f=[q[::-1] for q in o['f']],name='m_'+o['name']))
# ------------------------------------------------ hair
LOCKS=[]; EDGEC='#2a2022'
def volume():
    global HS,HV,HF; HV,HF,_=hairgrid(); HS=Shell(HV,HF); return HS
def donor(name,t,g,w0=.3,w1=.6):
    a=[L for L in LOCKS if L['n']==name][0]; l,r=cr_(a['L'],80),cr_(a['R'],80); k=np.clip((t*70).astype(int),0,79); w=(w0+(w1-w0)*g)[:,None]; return l[k]*(1-w)+r[k]*w
def lock(L,seed,n=30,m=7):
    """n name, L and R the two long edges from root to tip, lift, ink: from where each edge is inked, cut: a cut end, D: take the paint of another lock, sh: another surface"""
    l,r=cr_(L['L'],n),cr_(L['R'],n); g=np.linspace(0,1,m); uv=l[:,None]*(1-g[None,:,None])+r[:,None]*g[None,:,None]; bul=1-(2*g-1)**2; q=uv.reshape(-1,2); V=(L.get('sh') or HS).hit(q,0).reshape(n,m,3); root=sm(np.linspace(0,1,n)/.35); V=V+core.RV*((L['lift']*root+L.get('base',0))[:,None,None]+(L.get('bul',7)*root)[:,None,None]*bul[None,:,None]); V=V.reshape(-1,3)
    A=np.zeros((n*m,4)); A[:,0]=np.tile(g,n); A[:,1]=np.repeat(np.linspace(0,1,n),m); A[:,2]=seed; A[:,3]=L.get('dark',0); t=donor(L['D'],A[:,1],A[:,0]) if L.get('D') else q
    add('lock','hair',V,face_out(V,quads(n,m,False),core.RV),[1,1,1,1],A,t=t); V=V.reshape(n,m,3)
    for side,e in((0,L['L']),(1,L['R'])):
        k=L.get('ink',(0,0))[side]
        if k is None: continue
        P=cr_(e,60)[int(k*59):]; V2=V[:,0 if side==0 else -1]; edge(np.array([np.interp(np.linspace(k,1,26),np.linspace(0,1,n),V2[:,j]) for j in range(3)]).T,P,L.get('w',8.))
    if L.get('cut'): q=V[-1]; edge(np.array([np.interp(np.linspace(0,1,26),np.linspace(0,1,m),q[:,j]) for j in range(3)]).T,np.array([L['L'][-1],L['R'][-1]]),None)
def edge(Q,P,w,n=26):
    q=cr_(P,n); d=nz(np.gradient(q,axis=0)); nn=np.c_[-d[:,1],d[:,0]]; u=np.linspace(0,1,n); W=np.full(n,5.5) if w is None else w*sm(u/.55+.10)*(.55+.45*sm((1-u)/.12)); s=[fromimg([1.,0],0.)-fromimg([0.,0],0.),fromimg([0.,1],0.)-fromimg([0.,0],0.)]
    v=np.stack([Q+(nn[:,:1]*s[0]+nn[:,1:]*s[1])*(W*k)[:,None]+core.RV*5 for k in(-.5,0,.5)],1).reshape(-1,3); A=np.zeros((3*n,4)); A[:,0]=np.tile([0,.5,1],n); A[:,1]=np.repeat(u,3); A[:,2]=np.repeat(W,3); add('hink','ink',v,face_out(v,quads(n,3,False),core.RV),np.r_[hexc(EDGEC),1],A,o=3)
def rail(Q,W):
    """an ink line along a curve in space, on the volume of the hair, outside and inside"""
    n=len(Q); d=nz(np.gradient(Q,axis=0)); o=nz(Q-np.array([0,-150,Hs.ZC])); s=nz(np.cross(d,o))
    for io in(5,-5): v=np.stack([Q+s*(W*k)[:,None]+o*io for k in(-.5,0,.5)],1).reshape(-1,3); A=np.zeros((len(v),4)); A[:,0]=np.tile([0,.5,1],n); A[:,1]=np.repeat(np.linspace(0,1,n),3); A[:,2]=np.repeat(W,3); add('hink','ink',v,face_out(v,quads(n,3,False),np.repeat(o*io,3,0)),np.r_[hexc(EDGEC),1],A,o=3)
def locks(L):
    LOCKS.extend(L)
    for i,q in enumerate(L):
        k0=len(OUT); lock(q,(i*.618)%1)
        if q.get('both'): MIR.extend(dict(o,v=o['v']*[-1,1,1],n=o['n']*[-1,1,1],f=[f[::-1] for f in o['f']],name='m_'+o['name']) for o in OUT[k0:])      # the same lock on the side that the drawing doesn't show
def lockS(a0,a1,hem0,hem1,lift,seed,don,rng,ink=(.45,.6),top=-600,tip=.10,n=26,m=7,curl=0):
    """a lock around the back, in the coordinates of the volume: from angle a0 to a1 (0 is the face, 180 the back)"""
    t=np.linspace(0,1,n); g=np.linspace(0,1,m); V=np.zeros((n,m,3)); mid=(a0+a1)/2; lo=rng.uniform(.08,.35); g2=lo+.57*(1-g if rng.random()<.5 else g)
    for i,u in enumerate(t): sh=1-tip*sm((u-.72)/.28); k=.55+.45*sm(u/.35); a=mid+(a0-mid)*sh*k+(a1-a0)*sh*k*g; V[i]=hpt(np.radians(a),top+(hem0+(hem1-hem0)*g-top)*u,lift*sm(u/.35)+9*(1-(2*g-1)**2)*sm(u/.35)-curl*sm((u-.75)/.25))
    A=np.zeros((n*m,4)); A[:,0]=np.tile(g,n); A[:,1]=np.repeat(t,m); A[:,2]=seed; A[:,3]=-2; P=V.reshape(-1,3); add('lock','hair',P,face_out(P,quads(n,m,False),P-np.array([0,0,Hs.ZC])),[1,1,1,1],A,t=donor(don,A[:,1],np.tile(g2,n),0,1)); u=np.linspace(0,1,26)
    for side,k in((0,ink[0]),(m-1,ink[1])):
        if k is not None: rail(np.array([np.interp(np.linspace(k,1,26),t,V[:,side,j]) for j in range(3)]).T,8*sm(u/.6+.1)*(.55+.45*sm((1-u)/.12)))
    if tip<.8: rail(np.array([np.interp(np.linspace(0,1,14),g,V[-1,:,j]) for j in range(3)]).T,np.full(14,5.5))
def cap(HEM,HULL,donfold=(-35,95),nt=91,ns=30,hull=.1,hl=20):
    """the rest of the volume. HEM, HULL: how low it goes at each angle, HULL is the dark copy that draws the outline"""
    an=np.linspace(-180,180,nt); s=np.linspace(0,1,ns)**1.3; V=np.array([hpt(np.radians(an),-668+(HEM(an)+668)*q) for q in s]).reshape(-1,3); f=quads(ns,nt,False); lo,hi=donfold; x=np.mod(an-lo,2*(hi-lo)); fo=lo+np.where(x>hi-lo,2*(hi-lo)-x,x); T=toimg(np.array([hpt(np.radians(fo),-668+(HEM(an)+668)*q) for q in s]).reshape(-1,3))
    A=np.zeros((len(V),4)); A[:,0]=.5; A[:,1]=(-V[:,1]+668)/1000; A[:,2]=.33; add('cap','hair',V,face_out(V,f,V-np.array([0,0,Hs.ZC])),[1,1,1,1],A,t=T)
    a2=np.linspace(-180,180,73); s=np.linspace(0,1,24)**1.3; am=np.abs(a2); O=np.array([hpt(np.radians(a2),-668+(HULL(a2)+668)*q,hl*sm((q-.12)/.5)*(hull+(1-hull)*sm((am-95)/50))) for q in s]).reshape(-1,3); add('hull','hull',O,face_out(O,quads(24,73,False),O-np.array([0,0,Hs.ZC])),np.r_[hexc(EDGEC)*.8,1])
def tube3(name,Q,r,m='hair',k=8,t=None,c=(1,1,1,1),w=None,cap_=True,flat=1.,o=0,A=None,hullw=None):
    """a round strand along Q (head units) with radius r"""
    Q=np.asarray(Q,float); n=len(Q); r=np.broadcast_to(np.asarray(r,float),n); d=nz(np.gradient(Q,axis=0)); u=np.array([0,0,1.]) if abs(d[0][2])<.9 else np.array([1.,0,0]); N=[]; x=nz(np.cross(d[0],u))
    for i in range(n): x=nz(x-d[i]*(x@d[i])); N.append(x)
    N=np.array(N); B=np.cross(d,N); th=np.linspace(0,2*np.pi,k,endpoint=False); V=(Q[:,None]+(N[:,None]*np.cos(th)[None,:,None]+B[:,None]*np.sin(th)[None,:,None]*flat)*r[:,None,None]).reshape(-1,3); F=quads(n,k); F=outward(V,F,np.repeat(Q,k,0)); 
    if cap_: V=np.r_[V,Q[-1:]+d[-1:]*r[-1]*.8]; e=[[(n-1)*k+j,(n-1)*k+(j+1)%k,n*k] for j in range(k)]; F=F+(e if (vn(V,e)[n*k]@d[-1])>0 else [q[::-1] for q in e])
    if A is None: A=np.zeros((len(V),4)); A[:n*k,0]=np.tile(th/np.pi/2,n); A[:,1]=np.r_[np.repeat(np.linspace(0,1,n),k),1][:len(V)]
    if t is not None: t=np.asarray(t); t=np.r_[t,t[-1:]] if len(t)<len(V) else t
    return add(name,m,V,F,c,A,t=t,w=w,o=o)
# ------------------------------------------------ paint of the head
def paint(skin_poly,out,holes=(),hair_ok=None,skin_ok=None,hair_er=5,skin_blur=14,ink_lum=.12,hair_polys=None,skin_er=12):
    """hair and skin each fill a whole picture, with ink and background taken out"""
    pic=np.asarray(C.HD).astype(float)/255; lum=pic.mean(-1); sat=(pic.max(-1)-pic.min(-1))/np.maximum(pic.max(-1),1e-3); H=rast([np.r_[cr_(L['L'],40),cr_(L['R'],40)[::-1]] for L in LOCKS]+list(hair_polys or []),(1400,1400)); S=rast([skin_poly],(1400,1400))&~H; k=ER(H,iterations=hair_er)
    if hair_ok is not None: k&=hair_ok(pic,lum,sat)
    h=fillout(pic,k); a=GF(k.astype(float),2)[...,None]; b=np.stack([GF(h[...,i],5) for i in range(3)],-1); h=h*a+b*(1-a); s=ER(S,iterations=skin_er)
    if holes: s&=~DI(rast(holes,(1400,1400)),iterations=10)
    if skin_ok is not None: s&=skin_ok(pic,lum,sat)
    q=fillout(pic,s); q=np.stack([GF(q[...,i],skin_blur) for i in range(3)],-1)
    for n,a,z in(('hair',h,1024),('skin',q,512)): Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).resize((z,z),Image.LANCZOS).save(f'{out}/paint-{n}.png')
# ------------------------------------------------ solid locks: pointed volumes with an outline from every side
def horn(Q,W,up,T,seed=.3,flat=.42,k=8,shade=1.,outline=True,name='horn'):
    """a pointed lock along Q (head units), W wide. up: which way its face looks, one vector or one for each point. T: places in the picture for (along, across)"""
    Q=np.asarray(Q,float); n=len(Q); d=nz(np.gradient(Q,axis=0)); up=np.broadcast_to(np.asarray(up,float),(n,3)); s=nz(np.cross(d,up)); o=nz(np.cross(s,d)); th=np.linspace(0,2*np.pi,k,endpoint=False); W=np.asarray(W,float); H=W*flat; H=H*(.45+.55*sm(np.linspace(0,1,n)/.25))
    V=(Q[:,None]+s[:,None]*(np.cos(th)*W[:,None]/2)[...,None]+o[:,None]*(np.sin(th)*H[:,None]/2)[...,None]).reshape(-1,3); F=outward(V,quads(n,k),np.repeat(Q,k,0)); V=np.r_[V,Q[-1:]+d[-1:]*2]; e=[[(n-1)*k+j,(n-1)*k+(j+1)%k,n*k] for j in range(k)]; F=F+(e if (vn(V,e)[n*k]@d[-1])>0 else [q[::-1] for q in e])
    u=np.r_[np.repeat(np.linspace(0,1,n),k),1]; g=np.r_[np.tile(.5+.5*np.cos(th),n),.5]; A=np.zeros((len(V),4)); A[:,0]=g; A[:,1]=u; A[:,2]=seed; A[:,3]=-2; under=np.r_[np.tile(np.sin(th),n),0]; c=np.repeat((shade*(1-.16*sm(-under))*(.94+.06*sm(u/.4)))[:,None],3,1); add(name,'hair',V,F,c,A,t=T(u,g))
    if outline: add('hull','hull',V,F,np.r_[hexc(EDGEC)*.8,1])
def leaf(n,w,a=.30,tip=.0,root=.62):
    """how wide a lock is along its way: from the root to its widest place, and to a point"""
    u=np.linspace(0,1,n); return w*np.where(u<a,root+(1-root)*sm(u/a),np.maximum(tip,1-np.clip((u-a)/(1-a),0,1)**1.55))+1.2
def tuft(L,dz=-30.,base=None,n=16,seed=None,flat=.42,k=8,**kw):
    """a lock from its two edges in the drawing, as a volume. dz: how much deeper its tip is than its root, base: how deep the root is against the surface"""
    l,r=cr_(L['L'],n),cr_(L['R'],n); c=(l+r)/2; d=nz(np.gradient(c,axis=0)); w=np.abs((r-l)[:,0]*-d[:,1]+(r-l)[:,1]*d[:,0]); w=np.maximum(w,1.5); r0=HS.hit(c[:1])[0]; d0=(r0-fromimg(c[0],0.))@core.RV+(L.get('base',0) if base is None else base)+L.get('lift',0)*.5; u=np.linspace(0,1,n); Q=fromimg(c,0.)+core.RV*(d0+dz*u**1.3)[:,None]
    horn(Q,w,core.RV,lambda u_,g:np.stack([np.interp(u_,u,l[:,i])*(1-g)+np.interp(u_,u,r[:,i])*g for i in(0,1)],1),seed if seed is not None else (hash(L['n'])%97)/97,flat,k,**kw)
def sprig(P,w,don,seed=.3,flat=.42,n=14,k=8,a=.32,g=(.2,.8),turn=0,**kw):
    """a lock anywhere on the head. P: its way as (angle, down, off the volume). don: whose paint it takes"""
    P=np.asarray(P,float); q=np.array([hpt(np.radians(x),y,z) for x,y,z in P]).reshape(-1,3); Q=cr_(q,n); up=nz(Q-np.array([0,-150,Hs.ZC])); horn(Q,leaf(n,w,a),up,lambda u,x:donor(don,.06+.9*u,x,*g),seed,flat,k,**kw)
def calm(gap=44):
    """the fringe hangs close to the forehead. the drawing can't tell how far in front it stands, and a guess too far looks like the peak of a cap from the side"""
    K=np.array(Hs.K,float); F=np.array(Hs.F,float); low=np.array([Fc.zf(k)-Hs.ZC+gap for k in K]); r=min(1,(low/F)[K>=-250].min()); G=np.where(K>=-250,np.minimum(F,low),F*(1-(1-low[K>=-250][0]/F[K>=-250][0])*sm((K+668)/418))) if r<1 else F; print('fringe from',F.round(),'to',G.round()); sethair(F=G)
class Card:
    """a sheet at the side of the head for an ear: it keeps the ear's drawn shape, stands where an ear stands, and leans out and back. uv: the middle of the drawn ear, z: how far back, out: how far off the side"""
    def __init__(s,uv,z=-205.,out=14.,flare=.34,wide=1.12):
        p=fromimg(np.array(uv,float),z); s.g=np.sign(p[0]); s.uv=np.array(uv,float); s.O=np.array([s.g*(float(Fc.w(np.clip(-p[1],-100,60)))+out),p[1],z]); s.ax=nz(np.array([s.g*flare,0,-1.])); s.n=nz(np.array([s.g,0,flare])); s.w=wide
    def hit(s,uv,lift=0):
        d=np.atleast_2d(np.asarray(uv,float))-s.uv; x=d[:,0]*core.cr-d[:,1]*core.sr; y=d[:,0]*core.sr+d[:,1]*core.cr; return s.O+np.outer(x*s.g*np.sign(C.psi)*s.w*np.sign(C.psi*s.g),s.ax)+np.outer(-y,[0,1.,0])+s.n*lift
