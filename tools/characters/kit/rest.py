"""what the later characters taught: painted skin shade, a neck with light in it, collars made at rest, livelier hands"""
from body import *; import body,head,core
M=lambda p:np.asarray(p,float)/C.S                   # metres at rest -> px
# ------------------------------------------------------------ the painted face
def skinpaint(skin_polys,out,holes=(),hair_ok=None,skin_ok=None,hair_er=5,skin_blur=5,skin_er=10,mul=(),mix=(),ink=(),eyes=(),fringe='B',lid='#cf9b80',base=None,shade=(.80,.64,.58),hair_polys=None,noise=1.,fr=.6):
    """like head.paint, but sharp: the drawing's own shade with little blur, and on top shapes of light and shade in the places of the head picture (1400 px)
    mul/mix: (kind, points or numbers, width, blur, colour, strength). kind: 'line','poly','spot' (x,y,rx,ry,turn)"""
    pic=np.asarray(C.HD).astype(float)/255; lum=pic.mean(-1); sat=(pic.max(-1)-pic.min(-1))/np.maximum(pic.max(-1),1e-3); L_=head.LOCKS; H=rast([np.r_[cr_(L['L'],40),cr_(L['R'],40)[::-1]] for L in L_]+list(hair_polys or []),(1400,1400)); S=rast(skin_polys,(1400,1400))&~H; k=ER(H,iterations=hair_er)
    if hair_ok is not None: k&=hair_ok(pic,lum,sat)
    h=fillout(pic,k); a=GF(k.astype(float),2)[...,None]; b=np.stack([GF(h[...,i],5) for i in range(3)],-1); h=h*a+b*(1-a); s=ER(S,iterations=skin_er)
    if holes: s&=~DI(rast(holes,(1400,1400)),iterations=10)
    if skin_ok is not None: s&=skin_ok(pic,lum,sat)
    q=fillout(pic,s); a=GF(s.astype(float),6)[...,None]; q=np.stack([GF(q[...,i],skin_blur) for i in range(3)],-1)*a+np.stack([GF(q[...,i],16) for i in range(3)],-1)*(1-a); Z=1.5; W=int(1400*Z); q=np.stack([np.asarray(Image.fromarray(q[...,i].astype(np.float32)).resize((W,W),Image.BICUBIC)) for i in range(3)],-1)
    def mask(kind,P,w,b):
        if kind=='spot':
            x,y,rx,ry=P[:4]; r=np.radians(P[4] if len(P)>4 else 0); Y,X=np.mgrid[0:W,0:W]/Z; u=((X-x)*np.cos(r)+(Y-y)*np.sin(r))/rx; v=(-(X-x)*np.sin(r)+(Y-y)*np.cos(r))/ry; return np.exp(-(u*u+v*v)**(w or 1.2))
        m=Image.new('L',(W,W)); d=ImageDraw.Draw(m)
        if kind=='line': d.line([tuple(p*Z) for p in cr_(P,60)],fill=255,width=max(1,int(w*Z)),joint='curve')
        else: d.polygon([tuple(p*Z) for p in (closed(P,80) if kind=='poly' else np.asarray(P,float))],fill=255)
        return GF(np.asarray(m).astype(float)/255,b*Z)
    def MU(m,c,a):
        nonlocal q; q=q*(1-np.clip(m*a,0,1)[...,None]*(1-np.array(c)))
    def MI(m,c,a):
        nonlocal q; m=np.clip(m*a,0,1)[...,None]; q=q*(1-m)+hexc(c)*m
    hm=np.asarray(Image.fromarray((rast([np.r_[cr_(L['L'],40),cr_(L['R'],40)[::-1]] for L in L_ if L['n'][0] in fringe],(1400,1400))*255).astype(np.uint8)).resize((W,W))).astype(float)/255
    if fr: MU(GF(np.roll(np.roll(hm,int(18*Z),0),int(-4*Z),1),2.2*Z),shade,fr); MU(GF(np.roll(hm,int(34*Z),0),15*Z),(.90,.80,.77),.5*fr)
    for E in eyes:
        w=np.array(E['white'],float); LX,LU,LD=head.lids(E); up=np.c_[LX,LU]; lo=np.c_[LX,LD]; g=lo[:,1].max()-up[:,1].min(); wd=np.ptp(LX); c=np.array(E['crease'],float) if E.get('crease') else up+[0,-.22*g]
        MU(mask('line',c+[0,3],.10*g,3),shade,.5); MI(mask('p',np.r_[c+[0,.05*g],up[::-1][::6]+[0,-.03*g]],0,2.5),lid,.4); MU(mask('line',c+[0,-.08*g],.14*g,7),(.88,.78,.74),.4); q_=lo[len(lo)//6:-len(lo)//8][::8]; MU(mask('line',q_+[0,.10*g],.07*g,4),(.82,.68,.63),.5); MI(mask('line',q_+[0,.03*g],.04*g,1.6),'#e8b79a' if q.mean()>.5 else '#d2997f',.6)
    for o in mul: MU(mask(*o[:4]),o[4],o[5])
    for o in mix: MI(mask(*o[:4]),o[4],o[5])
    rng=np.random.default_rng(5); n=sum(np.asarray(Image.fromarray(rng.normal(size=(z,z)).astype(np.float32)).resize((W,W),Image.BICUBIC))*a_ for z,a_ in((14,.008),(40,.006),(110,.004)))*noise; q=np.clip(q*(1+n[...,None]),0,1)
    for nm,a_,z in(('hair',h,1400),('skin',q,1200)): Image.fromarray((np.clip(a_,0,1)*255+.5).astype(np.uint8)).resize((z,z),Image.LANCZOS).save(f'{out}/paint-{nm}.png')
# ------------------------------------------------------------ the neck
class NK: pass
def neck2(lit,shade,rad=.054,flare=.03,dz=.0,edge=None,top=(.012,.002),bottom=(-.030,.010),jaw=.5,mid=.004,lines=(),glow=(),line='#7a3f30',n=30,m=56,spread=.38,taper=.22,pic=None):
    """rad, flare: metres. lines and glow: points as (angle, height): angle 0 in front, plus is her or his left; height 0 at the collar bone, 1 at the skull"""
    C0=at['Neck']+M([0,bottom[0],bottom[1]]); C1=at['Head']+M([0,top[0],top[1]]); r=lambda u:M(rad-mid*np.sin(u*np.pi)+flare*np.clip(1-u/spread,0,1)**1.7-rad*taper*sm((u-.5)/.35))
    def P(an,u,l=0): an=np.radians(np.asarray(an,float)); u=np.asarray(u,float); R_=(r(u)+l)[...,None]; return C0+(C1-C0)*u[...,None]+np.stack([np.sin(an),0*an,np.cos(an)*.94],-1)*R_
    aa=np.tile(np.linspace(-180,180,m,endpoint=False),n); uu=np.repeat(np.linspace(0,1,n),m); V=P(aa,uu); W=chain(uu,[(0,'Spine2'),(.35,'Neck'),(.75,'Neck'),(1,'Head')]); e=edge(aa) if edge else jaw-.16*sm((np.abs(aa)-10)/60)-.10*sm((aa)/60); s=sm((uu-e)/.05)[:,None]; c=hexc(lit)*(1-s)+hexc(shade)*s; F=quads(n,m); F=outward(V,F,np.repeat(P(np.zeros(n),np.linspace(0,1,n))*[0,1,0]+(C0+(C1-C0)*np.linspace(0,1,n)[:,None])*[1,0,1],m,0)); NK.P=P
    if pic is None: put('neck','plain',V,F,W,np.c_[c,np.ones(len(V))])
    else: b=own(pic); b_=b[2]; tx=uv(np.c_[b_[0]+(b_[2]-b_[0])*(.004+.992*np.clip((aa+180)/360,0,1)),b_[1]+(b_[3]-b_[1])*(.004+.992*(1-uu))],b); put('neck','cloth',V,F,W,(1,1,1,1),T=np.c_[tx,tx,np.ones(len(tx))])
    def strip(nm,mat,pts,w,col,al,l,o):
        q=cr_(pts,26); u=np.linspace(0,1,26); w_=M(w)*np.minimum(1,.45+u*4)*np.minimum(1,.3+(1-u)*4); c0=P(q[:,0],q[:,1],l); t=nz(np.gradient(c0,axis=0)); nn=nz(c0-(C0+(C1-C0)*q[:,1:])); b=nz(np.cross(t,nn)); V=np.stack([c0+b*(w_*k)[:,None] for k in(-.5,0,.5)],1).reshape(-1,3); A=np.zeros((78,4)); A[:,0]=np.tile([0,.5,1],26); A[:,1]=np.repeat(u,3); put(nm,mat,V,face_out(V,quads(26,3,False),np.repeat(nn,3,0)),chain(np.repeat(q[:,1],3),[(0,'Spine2'),(.35,'Neck'),(.75,'Neck'),(1,'Head')]),(*hexc(col),al),A=A,o=o)
    for pts,w,*a in lines: strip('nline','ink',pts,w,a[0] if a else line,.8,1.2,2)
    for pts,w in glow: strip('seamd','ink',pts,w*2.,'#a5673a',.75,1.4,3); strip('seam','glow',pts,w*1.15,'#ffd98a',1,2.2,4)
# ------------------------------------------------------------ lines and strips in space
def rail3(Q,out,w,W,col='#1b1214',al=1.,lift=1.,both=False,name='rail',o=2):
    """an ink line along a curve at rest (px). out: where the surface looks, for each point. w: width px"""
    Q=np.asarray(Q,float); n=len(Q); out=np.broadcast_to(nz(np.asarray(out,float)),Q.shape); t=nz(np.gradient(Q,axis=0)); b=nz(np.cross(t,out)); u=np.linspace(0,1,n); w=np.broadcast_to(np.asarray(w,float),n)
    for g in((1,-1) if both else(1,)): V=np.stack([Q+out*lift*g+b*(w*k)[:,None] for k in(-.5,0,.5)],1).reshape(-1,3); A=np.zeros((3*n,4)); A[:,0]=np.tile([0,.5,1],n); A[:,1]=np.repeat(u,3); Wt=W(V) if callable(W) else (np.repeat(W,3,0) if isinstance(W,np.ndarray) else wt(3*n,**W)); put(name,'ink',V,face_out(V,quads(n,3,False),np.repeat(out*g,3,0)),Wt,(*hexc(col),al),A=A,o=o)
def restW(*names):
    """weights copied from the nearest place on other parts at rest"""
    P=np.concatenate([o['v'] for o in PARTS if o['name'] in names]); W=np.concatenate([o['w'] for o in PARTS if o['name'] in names]); t=cKDTree(P)
    def f(V,pp=None): d,i=t.query(V,k=8); g=1/np.maximum(d,2)**2; w=np.einsum('nk,nkb->nb',g,W[i]); return w/w.sum(1,keepdims=True)
    return f
def outer(*names):
    """how far the named parts reach from the middle axis at rest, for an angle and a height"""
    P=np.concatenate([o['v'] for o in PARTS if o['name'] in names]); an=np.degrees(np.arctan2(P[:,0],P[:,2])); r=np.hypot(P[:,0],P[:,2]); t=cKDTree(np.c_[an*1.2,P[:,1]]); X=np.r_[an,an+360,an-360]; t=cKDTree(np.c_[X*1.2,np.tile(P[:,1],3)]); rr=np.tile(r,3)
    def f(V): a=np.degrees(np.arctan2(V[:,0],V[:,2])); d,i=t.query(np.c_[a*1.2,V[:,1]],k=5); g=1/np.maximum(d,2)**2; return (rr[i]*g).sum(1)/g.sum(1)
    return f
def flap(name,fold,edge_,A,pfold,pedge,over=None,gap=7,n=40,m=12,bulge=10,W=None,lining=None,stand=None,ink=3.2,umin=.0,inkfold=False,puffy=0,mat='cloth',C_=(1,1,1,1)):
    """a collar or a lapel at rest: from the fold line to the outer edge. fold, edge_: points in px at rest from the back to the front tip. pfold, pedge: the same two lines in the picture
    over: parts it lies on. stand: the line inside at the neck where it is sewn on"""
    f,e=cr_(fold,n),cr_(edge_,n); v=np.linspace(0,1,m); V=f[:,None]*(1-v[None,:,None])+e[:,None]*v[None,:,None]; mid=np.array([0,1,0])*V; o=V-mid; rr=np.linalg.norm(o,axis=-1,keepdims=True); on=o/np.maximum(rr,1); V=V+on*(np.sin(v*np.pi)**.7*bulge)[None,:,None]; P=V.reshape(-1,3)
    if over:
        fr=outer(*over); need=fr(P)+gap; r=np.hypot(P[:,0],P[:,2]); k=np.tile(sm((v-.12)/.3),n); s=np.maximum(1,1+(need/np.maximum(r,1)-1)*k); s=np.where(need>r,s,1); P=P*np.stack([s,np.ones(len(s)),s],1); P=np.stack([GF(P[:,i].reshape(n,m),(1.2,.8),mode='nearest').ravel() for i in range(3)],1)
    pf,pe=cr_(pfold,n),cr_(pedge,n); u=np.linspace(0,1,n); uu=np.clip((u-umin)/(1-umin),0,1); pf=np.stack([np.interp(uu,u,pf[:,i]) for i in(0,1)],1); pe=np.stack([np.interp(uu,u,pe[:,i]) for i in(0,1)],1); Q=pf[:,None]*(1-v[None,:,None])+pe[:,None]*v[None,:,None]; T=uv(Q.reshape(-1,2),A); W=W or wt(len(P),Spine2=1.); W=W(P) if callable(W) else W; ot=np.repeat(on[:,m//2],m,0); F=face_out(P,quads(n,m,False),ot+np.array([0,.6,0])); q=put(name,mat,P,F,W,C_,T=np.c_[T,T,np.ones(len(P))]); G=P.reshape(n,m,3); N_=vn(P,F).reshape(n,m,3); q['grid']=(n,m)
    put(name+'_u','plain',P-N_.reshape(-1,3)*2.5,[t[::-1] for t in F],W,(*(lining if lining is not None else (.35,.31,.27)),1.))
    WW=W.reshape(n,m,-1)
    for L in(G[:,-1],G[-1]):
        i=0 if L is G[-1] else 1
    if ink: rail3(G[:,-1],N_[:,-1],ink,WW[:,-1],lift=1.5); rail3(G[-1],N_[-1],ink,WW[-1],lift=1.5)
    if ink and inkfold: rail3(G[:,0],N_[:,0],ink*.8,WW[:,0],lift=1.5)
    if stand is not None: s_=cr_(stand,n); V=np.stack([f*(1-k)+s_*k for k in np.linspace(0,1,5)],1).reshape(-1,3); put(name+'_s','plain',V,face_out(V,quads(n,5,False),-np.repeat(on[:,0],5,0)),W[:len(V)] if len(W)>=len(V) and not callable(W) else W,(*(lining if lining is not None else (.35,.31,.27)),1.))
    return q
def neckline(name,f,n=5):
    """gives a shirt its opening. f(angle in radians) -> x, y, z of the edge at rest in px. the first n rings follow"""
    o=[q for q in PARTS if q['name']==name][0]; N,m=o['n_'],o['m_']; V=o['v'].reshape(N,m,3); an=np.arctan2(V[n,:,0],V[n,:,2]); E=np.stack([np.array(f(a),float) for a in an])
    for i in range(n): t=sm(1-i/n); u=i/n; V[i]=E*(1-u)+V[n]*u+np.stack([np.sin(an),0*an,np.cos(an)],1)*(np.sin(u*np.pi)*3)[...,None]
    o['v']=V.reshape(-1,3); o['n']=vn(o['v'],o['f']); W=o['w'].reshape(N,m,-1); r=np.r_[np.arange(m),0]; out=nz(E*[1,0,1]+[0,40,0])
    rail3(E[r],out[r],3.2,W[0][r],lift=1.2); k=.62; q=V[1]*k+V[2]*(1-k); rail3(q[r],out[r],1.8,W[1][r],lift=1.6,al=.7)
def edgeline(name,w=3.,sides=(0,-1),end=True,lift=1.4,both=True,skip=0):
    """ink along the open edges of a garment, and along its hem"""
    o=[q for q in PARTS if q['name']==name][0]; N,m=o['n_'],o['m_']; V=o['v'].reshape(N,m,3); n=vn(o['v'],o['f']).reshape(N,m,3); W=o['w'].reshape(N,m,-1)
    for j in sides: rail3(V[skip:,j],n[skip:,j],w,W[skip:,j],lift=lift,both=both)
    if end: rail3(V[-1],n[-1],w,W[-1],lift=lift,both=both)
# ------------------------------------------------------------ hands with life
def handlife(names,ao=1.,tip='#d98a6c',tipk=.25):
    """darker where the skin folds in, warmer at the finger tips and the joints"""
    for o in PARTS:
        if o['name'] not in names: continue
        V,F=o['v'],np.asarray(o['f']); n=vn(V,F); s=np.zeros_like(V); c=np.zeros(len(V))
        E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; np.add.at(s,E[:,0],V[E[:,1]]); np.add.at(c,E[:,0],1); d=((s/np.maximum(c,1)[:,None]-V)*n).sum(1)
        for _ in range(2): s=np.zeros(len(V)); np.add.at(s,E[:,0],d[E[:,1]]); d=.5*d+.5*s/np.maximum(c,1)
        q=np.clip(d/np.percentile(np.abs(d),92),-1,1); k=1-.30*ao*np.clip(q,0,1)**.8+.05*np.clip(-q,0,1); col=o['c'][:,:3]*np.stack([k**.55,k**1.05,k**1.1],1); ids=[i for i,b in enumerate(BN) if b.endswith('3') and 'Hand' in b]; w=np.clip(o['w'][:,ids].sum(1),0,1)*tipk; w=w[:,None]; o['c'][:,:3]=np.clip(col*(1-w)+hexc(tip)*w,0,1)
# ================================================================ clothes made at rest, in metres. nothing here depends on the pose of the drawing
import contextlib
@contextlib.contextmanager
def resting():
    """inside, every tool that reads places in the picture reads them in front of the standing figure: P(x, height) in metres"""
    s=(body.MR,body.MT,dict(R),dict(PJ),C.CX,C.HZ,C.DD); u_=body.UPN.copy(); body.UPN[:]=0
    for n in BN: R[n]=np.eye(3); PJ[n]=at[n]
    body.fk(); C.CX,C.HZ,C.DD=0.,0.,1e7
    try: yield
    finally:
        R.clear(); R.update(s[2]); PJ.clear(); PJ.update(s[3]); C.CX,C.HZ,C.DD=s[4:]; body.MR,body.MT=s[0],s[1]; body.UPN[:]=u_
def P(*q): q=np.array(q,float); return q*[1,-1]/C.S
def quadmap(rows,A,ts=None,spread=.62,B_=None,flip=False):
    """a tube wears a limb of the drawing. rows: pairs of outline points in the picture along it, ts: at which share each stands. gives the uv for an angle around (0 in front, 1 a full turn) and a share"""
    r=np.array(rows,float); t0=np.linspace(0,1,len(r)) if ts is None else np.asarray(ts,float)
    if flip: r=r[:,::-1]
    def f(a,t):
        a=np.mod(np.asarray(a,float)+.25,1)*2*np.pi; q=np.where(a>np.pi,2*np.pi-a,a); tp=(1-np.cos(q))/2; tc=tp+(q/np.pi-tp)*spread; g=lambda j:np.stack([np.interp(t,t0,r[:,j,i]) for i in(0,1)],-1); p=g(0)+(g(1)-g(0))*tc[...,None]; return uv(p,A)
    return f
def wrapmap(A,turns=1.,off=0.,mirror=False):
    """a flat picture of ours around the whole tube or garment"""
    b=A[2]; 
    def f(a,t): a=np.mod(np.asarray(a,float)*turns+off+.5,1.); a=np.abs(2*a-1) if mirror else a; return uv(np.stack([b[0]+(b[2]-b[0])*(.004+.992*a),b[1]+(b[3]-b[1])*(.004+.992*np.clip(t,0,1))],-1),A)
    return f
def tube(name,s,kind,rows,uvf,n=30,m=22,mat='cloth',C_=(1,1,1,1),pw=2.1,cuff=None,cap_=False,mirror=False,keys=None,t01=None,o=0):
    """a sleeve or a trouser leg at rest. rows: (share, half width, half depth, sideways, forward) in metres; share 0 the shoulder or hip, 1 the elbow or knee, 2 the wrist or ankle"""
    b3=[s+x for x in(('Arm','ForeArm','Hand') if kind=='arm' else('UpLeg','Leg','Foot'))]; J3=np.array([at[b] for b in b3]); r=np.array([list(q)+[0]*(5-len(q)) for q in rows],float); k=np.linspace(0,1,len(r)); q=np.stack([PI(k,r[:,i])(np.linspace(0,1,n)) for i in range(5)],1); t=np.maximum.accumulate(q[:,0]); g=1 if s=='Left' else -1; ph=np.linspace(0,1,m,endpoint=False); V=[]; cen=[]
    d0,d1=nz(J3[1]-J3[0]),nz(J3[2]-J3[1])
    for i in range(n):
        u=t[i]; c=J3[0]+(J3[1]-J3[0])*u if u<=1 else J3[1]+(J3[2]-J3[1])*(u-1); b=sm((u-.75)/.5); d=nz(d0*(1-b)+d1*b); fw=nz(np.array([0,0,1.])-d*d[2]) if abs(d[2])<.9 else np.array([0,1.,0]); sd=nz(np.cross(d,fw))*-1; sd=sd*np.sign(sd[0]+1e-9); w,dp,ox,oz=q[i,1:]/C.S; c=c+sd*g*ox+fw*oz; a=ph*2*np.pi; e=2/pw; ca,sa=np.cos(a),np.sin(a); V.append(c+sd*(np.sign(sa)*np.abs(sa)**e*w)[:,None]+fw*(np.sign(ca)*np.abs(ca)**e*dp)[:,None]); cen.append(c)
    V=np.array(V); cen=np.array(cen); F=outward(V.reshape(-1,3),quads(n,m),np.repeat(cen,m,0)); W=np.repeat(chain(t,(keys or KEYS[kind](s))),m,0); T=uvf(np.tile(ph,n),np.repeat(t if t01 is None else (t-t01[0])/(t01[1]-t01[0]),m)) if uvf else np.zeros((n*m,2)); T=np.c_[T,T,np.ones(len(T))]; P_=V.reshape(-1,3)
    if cuff is not None:
        e=V[-1]; cc=e.mean(0); d=nz(cen[-1]-cen[-3]); h=q[-1,1]/C.S; V2=np.r_[e,cc+(e-cc)*.9-d*h*.12,cc+(e-cc)*.8-d*h*1.1,(cc-d*h*1.1)[None]]; F2=[[i*m+j,(i+1)*m+j,(i+1)*m+(j+1)%m,i*m+(j+1)%m] for i in(0,1) for j in range(m)]+[[2*m+j,3*m,2*m+(j+1)%m] for j in range(m)]; put(name+'_in','plain',V2,F2,np.repeat(W[-1:],len(V2),0),(*(hexc(cuff) if isinstance(cuff,str) else cuff),1.),mirror=mirror)
    q_=put(name,mat,P_,F,W,(*hexc(C_),1.) if isinstance(C_,str) else C_,T=T if uvf else None,mirror=mirror,o=o); q_.update(n_=n,m_=m,cen=cen,t_=t); return q_
def ringat(q,k,w,col='#1b1214',al=1.,lift=1.2,o=2):
    """an ink line around a tube or a garment at ring k (a share of its length)"""
    n,m=q['n_'],q['m_']; V=q['v'].reshape(n,m,3); N=q['n'].reshape(n,m,3); W=q['w'].reshape(n,m,-1); i=min(n-2,int(k*(n-1))); f=k*(n-1)-i; r=np.arange(m) if q.get('open') else np.r_[np.arange(m),0]; L=lambda X:(X[i]*(1-f)+X[i+1]*f)[r]; rail3(L(V),L(N),w,L(W),col,al,lift,o=o)
def lineon(q,pts,w,col='#1b1214',al=1.,lift=1.2,name='rail',mat=None,n=24,taper=True):
    """a line on a tube or garment. pts: (angle share, length share)"""
    N_,m=q['n_'],q['m_']; X=lambda A,p:_bil(q,A,p); p=cr_(pts,n); V=X(q['v'],p); N=nz(X(q['n'],p)); W=X(q['w'],p); u=np.linspace(0,1,n); ww=w*np.minimum(1,.3+u*5)*np.minimum(1,.25+(1-u)*4) if taper else np.full(n,float(w)); k0=len(PARTS); rail3(V,N,ww,W,col,al,lift,name=name)
    if mat: PARTS[-1]['m']=mat
def _bil(q,A,p):
    n,m=q['n_'],q['m_']; A=np.asarray(A).reshape(n,m,-1); y=np.clip(p[:,1],0,1)*(n-1); i=np.minimum(y.astype(int),n-2); f=(y-i)[:,None]
    if q.get('open'): x=np.clip(p[:,0],0,1)*(m-1); j=np.minimum(x.astype(int),m-2); g=(x-j)[:,None]; j2=j+1
    else: x=np.mod(p[:,0],1)*m; j=x.astype(int)%m; g=(x-np.floor(x))[:,None]; j2=(j+1)%m
    return (A[i,j]*(1-g)+A[i,j2]*g)*(1-f)+(A[i+1,j]*(1-g)+A[i+1,j2]*g)*f
def coat(name,rows,uvf,open_=None,n=36,m=48,mat='cloth',C_=(1,1,1,1),pw=2.2,weights=torsoW,lining=None,smooth_=0.,only=None,o=0):
    """a garment around the body at rest. rows from the top down: (height, half width, front depth, back depth, sideways, forward) in metres. open_: for each row, where the two front edges stand (her right, her left), in metres
    uvf(angle share: 0 in front, .25 her left, .5 behind, share of the height from the top)"""
    r=np.array([list(q)+[0]*(6-len(q)) for q in rows],float); k=np.linspace(0,1,len(r)); q=np.stack([PI(k,r[:,i])(np.linspace(0,1,n)) for i in range(6)],1)/C.S; e=2/pw; V=[]; TH=[]
    pt=lambda th,z:np.stack([np.sign(np.sin(th))*np.abs(np.sin(th))**e*z[1]+z[4],np.full(np.shape(th),z[0]),np.where(np.cos(th)>=0,z[2],z[3])*np.sign(np.cos(th))*np.abs(np.cos(th))**e+z[5]],-1)
    if open_ is not None: oo=np.array(open_,float)/C.S; oo=np.stack([PI(k,oo[:,i])(np.linspace(0,1,n)) for i in(0,1)],1)
    for i in range(n):
        if open_ is None: th=np.linspace(0,2*np.pi,m,endpoint=False)
        else: g=np.linspace(-np.pi/2,np.pi/2,400); xs=pt(g,q[i])[:,0]; a,b=np.interp(oo[i,0],xs,g),np.interp(oo[i,1],xs,g); th=np.linspace(b,2*np.pi+a,m)
        V.append(pt(th,q[i])); TH.append(th/2/np.pi)
    V=np.array(V); cen=np.stack([q[:,4],q[:,0],q[:,5]],1); P_=V.reshape(-1,3); F=outward(P_,quads(n,m,open_ is None),np.repeat(cen,m,0)); W=weights(P_); h=np.repeat(np.linspace(0,1,n),m); T=uvf(np.array(TH).ravel(),h) if uvf else np.zeros((n*m,2)); T=np.c_[T,T,np.ones(len(T))]; q_=put(name,mat,P_,F,W,(*hexc(C_),1.) if isinstance(C_,str) else C_,T=T if uvf else None,o=o); q_.update(n_=n,m_=m,cen=cen,open=open_ is not None,only=only)
    if lining is not None: Ni=nz(P_-np.repeat(cen,m,0)); put(name+'_in','plain',P_-Ni*2.4,[f[::-1] for f in F],W,(*(hexc(lining) if isinstance(lining,str) else lining),1.))
    return q_
def lathe(name,c,axis,prof,col='#55585f',mat='metal',m=24,W=None,T=None,A=None,o=0,mirror=False):
    """a turned piece: prof is (along the axis, radius) in metres, c its middle"""
    d=nz(np.asarray(axis,float)); u=nz(np.cross(d,[0,1.,0] if abs(d[1])<.9 else [1.,0,0])); v=np.cross(d,u); th=np.linspace(0,2*np.pi,m,endpoint=False); c=M(c); pr=np.array(prof,float)/C.S; V=np.concatenate([c+d*a+(np.outer(np.cos(th),u)+np.outer(np.sin(th),v))*r_ for a,r_ in pr]); n=len(pr); cc=np.repeat(c+d*pr[:,:1]*.98,m,0); F=quads(n,m); nn=vn(V,F); out=V-(c+d*pr[:,0].mean()); F=F if (nn*out).sum()>0 else [q[::-1] for q in F]; W_=wt(len(V),**W) if isinstance(W,dict) else W(V); return put(name,mat,V,F,W_,(*hexc(col),1.),T=None if A is None else np.c_[flat(A,len(V))[:,:4],np.ones(len(V))],o=o,mirror=mirror)
def pipe(name,pts,r,W,col='#33343a',mat='toon',k=8,n=None,flat_=1.,rs=None,A=None,mirror=False,side=None):
    """a cord, cable, strap or bar through points at rest, in metres"""
    n=n or max(8,6*len(pts)); Q=cr_(M(pts),n); rr=M(r) if rs is None else ax(np.array(rs)/C.S,n); w=W if isinstance(W,dict) else W(Q); q=cord3(name,Q,rr,w if isinstance(W,dict) else 'Hips',A,None if A else col,k,mat,None if isinstance(W,dict) else w,flat_,mirror,side=side)
    return q
def disc(q,a,h,r,col,mat='toon',lift=2.,ink='#1b1214',m=14):
    """a button on a garment, at (angle share, height share)"""
    p=np.array([[a,h]]); c=_bil(q,q['v'],p)[0]; N=nz(_bil(q,q['n'],p)[0]); W=_bil(q,q['w'],p); u=nz(np.cross(N,[0,1.,0])); v=np.cross(N,u); th=np.linspace(0,2*np.pi,m,endpoint=False); r=M(r)
    for rr,cc,l,mt in((r*1.22,ink,lift,'plain'),(r,col,lift+1.,mat)): V=np.r_[(c+N*l)[None],c+N*l+(np.outer(np.cos(th),u)+np.outer(np.sin(th),v))*rr]; F=[[0,1+j,1+(j+1)%m] for j in range(m)]; put('disc',mt,V,face_out(V,F,N),np.repeat(W,len(V),0),(*hexc(cc),1.))

# ------------------------------------------------ light under the skin
def skinband(lit,shade,edge,cracks,deep='#9a4f38',W=1080,H=380,seed=3,lines=()):
    """a picture to wrap around a neck: skin, the hard shadow of the chin, and cracks of light. cracks: (points as (angle, height), width in px), thick in the middle, forking to nothing. they lie in the skin and don't stand on it"""
    from PIL import ImageFilter as IF; rng=np.random.default_rng(seed); X=np.linspace(-180,180,W); Y=np.linspace(1,0,H); e=edge(X); s=sm((Y[:,None]-e[None])/.03+.5)[...,None]; a=hexc(lit)*(1-s)+hexc(shade)*s; q=lambda p:((p[0]+180)/360*W,(1-p[1])*H)
    big=2; lay=lambda:Image.new('L',(W*big,H*big),0); halo,edge_,core_=lay(),lay(),lay(); D=[ImageDraw.Draw(i) for i in(halo,edge_,core_)]
    for pts,w in cracks:
        P=np.array([q(p) for p in pts],float)*big; L=[]                      # straight bits with small breaks, like a crack
        for u,v in zip(P[:-1],P[1:]): k=max(2,int(np.linalg.norm(v-u)/34)); t=np.linspace(0,1,k+1)[:-1]; z=u+(v-u)*t[:,None]; nn=nz(np.array([-(v-u)[1],(v-u)[0]])); z[1:]+=nn*rng.uniform(-4.5,4.5,(k-1,1)); L+=list(z)
        L.append(P[-1]); L=np.array(L); n=len(L); t=np.linspace(0,1,n); wd=w*big*(.30+.70*np.sin(np.pi*np.clip(t*.9+.05,0,1))**.8)*rng.uniform(.75,1.2,n)
        for i in range(n-1):
            for d,g,o in((D[0],5.2,120),(D[1],2.1,255),(D[2],1.,255)): r0,r1=wd[i]*g/2,wd[i+1]*g/2; v=nz(L[i+1]-L[i]); m=np.array([-v[1],v[0]]); d.polygon([tuple(x) for x in(L[i]+m*r0,L[i+1]+m*r1,L[i+1]-m*r1,L[i]-m*r0)],fill=o); d.ellipse((*(L[i+1]-r1),*(L[i+1]+r1)),fill=o)
    g=lambda i,b:np.asarray(i.filter(IF.GaussianBlur(b*big)).resize((W,H),Image.LANCZOS)).astype(float)[...,None]/255
    h,ed,co=g(halo,9),g(edge_,1.1),g(core_,.6); a=a+(hexc('#ffc37a')-a)*h*.62; a=a+(hexc('#c9803f')-a)*ed*.75; a=a+(hexc('#ffe9b0')-a)*np.clip(co*1.15,0,1); i=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).resize((W*big,H*big)); d=ImageDraw.Draw(i)
    for pts,w,col in lines: c=cr_(np.array([q(p) for p in pts])*big,24); [d.line([tuple(c[k]),tuple(c[k+1])],fill=col,width=max(1,int(w*big*(.35+.65*np.sin(np.pi*(k+.5)/23))))) for k in range(23)]
    return i.resize((W,H),Image.LANCZOS)
def clothpic(w,h,base,dark,light,line,seams=(),stitch=None,seed=1,folds=7,edge=True):
    """a piece of cloth painted like the drawings: flat colour, a few soft-edged patches of shade and light, seams with their stitches. seams: ([(x,y)...] from 0 to 1, width). for collars, cuffs and flaps, where the drawing shows too little"""
    from PIL import ImageFilter as IF; q=3; rng=np.random.default_rng(seed); W,H=int(w*q),int(h*q); i=Image.new('RGB',(W,H),base)
    for k in range(folds):
        x,y,a,b=rng.uniform(.05,.95)*W,rng.uniform(.0,1.)*H,rng.uniform(.05,.16)*W,rng.uniform(.18,.5)*H; g=rng.uniform(-.5,.5)*a*2; m=Image.new('L',(W,H)); ImageDraw.Draw(m).polygon([(x-a,y-b*.3),(x-a*.2,y-b),(x+a*.7,y-b*.5),(x+a+g,y+b*.4),(x+g,y+b),(x-a*.8+g,y+b*.5)],fill=int(rng.uniform(110,190))); i.paste(Image.new('RGB',(W,H),dark if k%2 else light),(0,0),m.filter(IF.GaussianBlur(q*1.6)))
    d=ImageDraw.Draw(i); L=lambda P,wd,c:d.line([(a*W,b*H) for a,b in P],fill=c,width=max(1,int(wd*q)),joint='curve')
    for P,wd in seams:
        L(P,wd,line)
        if stitch: L([(a,b+.045*(1 if b<.5 else -1)*(h>0)) for a,b in P],wd*.55,stitch)
    return i.resize((int(w),int(h)),Image.LANCZOS)
def garment(w,h,base,shades=(),lights=(),lines=(),dark='#3f6068',light='#8fb7b3',ink='#1b1a20',grain=.02,seed=2,first=None,folds=()):
    """a whole piece of clothing as a flat picture: the shade and the light are shapes with one hard edge, as the drawings have them, and the lines swell and thin out. every place is a share from 0 to 1
    shades, lights: (points, strength) or (points, strength, colour). lines: (points, width) or (points, width, colour). first(draw, w, h): patterns that lie under the shade"""
    from PIL import ImageFilter as IF; q=2; W,H=int(w*q),int(h*q); i=Image.new('RGB',(W,H),base); d=ImageDraw.Draw(i)
    if first: first(d,W,H)
    a=np.asarray(i).astype(float)/255; S=lambda P:[(x*W,y*H) for x,y in cr_(np.r_[np.array(P,float),np.array(P[:1],float)],90)]
    for group,col in((shades,dark),(lights,light)):
        for s in group:
            m=Image.new('L',(W,H)); ImageDraw.Draw(m).polygon(S(s[0]),fill=255); f=lambda b:np.asarray(m.filter(IF.GaussianBlur(b*q))).astype(float)/255; k=(f(1.1)*(.62+.38*f(12)))[...,None]*s[1]; c=hexc(s[2] if len(s)>2 else col); t=c/np.maximum(hexc(base),.05); a=np.where(True,a*(1-k)+(a*t if group is shades else a+(c-hexc(base)))*k,a)
    for f_ in folds:                                  # a fold: a line that swells, and a thin crescent of shade on one side of it. (points, how wide the shade is in px, line width)
        c=cr_(np.array(f_[0],float)*[W,H],50); u_=np.linspace(0,1,50); dn=nz(np.gradient(c,axis=0)); n_=np.c_[-dn[:,1],dn[:,0]]*np.sign(f_[1]); pr=np.sin(np.pi*u_**.8)
        for k_,al in((1.,.80),(2.3,.34)):
            m=Image.new('L',(W,H)); ImageDraw.Draw(m).polygon([tuple(x) for x in np.r_[c,(c+n_*(pr*abs(f_[1])*q*k_)[:,None])[::-1]]],fill=255); k=(np.asarray(m.filter(IF.GaussianBlur((.9 if al>.5 else 2.2)*q))).astype(float)/255)[...,None]*al; a=a*(1-k)+a*(hexc(dark)/np.maximum(hexc(base),.05))*k
    lines=list(lines)+[(f_[0],f_[2] if len(f_)>2 else 2.) for f_ in folds]
    i=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)); d=ImageDraw.Draw(i)
    for l in lines:
        P=cr_(np.array(l[0],float)*[W,H],40); u=np.linspace(0,1,40); wd=l[1]*q*np.minimum(1,.35+u*5)*np.minimum(1,.3+(1-u)*4); c=l[2] if len(l)>2 else ink
        for k in range(39): d.line([tuple(P[k]),tuple(P[k+1])],fill=c,width=max(1,int(round(wd[k])))); r=wd[k]/2; d.ellipse((P[k][0]-r,P[k][1]-r,P[k][0]+r,P[k][1]+r),fill=c)
    i=i.resize((int(w),int(h)),Image.LANCZOS)
    if grain: a=np.asarray(i).astype(float)/255; g=np.random.default_rng(seed); n=sum(np.asarray(Image.fromarray(g.normal(size=(max(2,int(h/z)),max(2,int(w/z)))).astype(np.float32)).resize((int(w),int(h)),Image.BICUBIC))*b for z,b in((90,1.),(34,.7),(12,.4))); i=Image.fromarray((np.clip(a*(1+grain*n[...,None]),0,1)*255+.5).astype(np.uint8))
    return i
# ------------------------------------------------ machines: pieces of metal that sit on the bones
def block(name,c,R_,size,W,A=None,win=(0,0,1,1),col='#b9b2a6',mat='cloth',bev=.30,n=9,m=20,o=0,taper=(1,1),mirror=False):
    """a box with soft edges. c: its middle and size: its three measures, in metres. R_: its axes as columns. win: which part of the picture A it wears (x, y, w, h as shares). taper: how wide its two ends are along the second axis"""
    e=bev; sp=lambda x:np.sign(x)*np.abs(x)**e; v=np.linspace(-np.pi/2,np.pi/2,n); u=np.linspace(0,2*np.pi,m,endpoint=False); V=[]; T=[]
    for i,a in enumerate(v):
        y=sp(np.sin(a)); k=taper[0]+(taper[1]-taper[0])*(y+1)/2; r=np.abs(np.cos(a))**e
        for b in u: V.append((sp(np.cos(b))*r*k,y,sp(np.sin(b))*r*k)); T.append((abs(2*((b/2/np.pi+.125)%1)-1),(y+1)/2))
    V=np.array(V)*np.array(size,float)/2; c=np.asarray(c,float); P_=(c+V@np.asarray(R_,float).T)/C.S; F=outward(P_,quads(n,m),np.repeat(c[None]/C.S,len(V),0)); W_=wt(len(V),**W) if isinstance(W,dict) else W(P_); T=np.array(T); t=None
    if A is not None: b=A[2]; t=uv(np.stack([b[0]+(b[2]-b[0])*(win[0]+win[2]*T[:,0]),b[1]+(b[3]-b[1])*(win[1]+win[3]*(1-T[:,1]))],-1),A); t=np.c_[t,t,np.ones(len(t))]
    return put(name,mat,P_,F,W_,(1,1,1) if A is not None else (*hexc(col),1.),T=t,o=o,mirror=mirror)
def bone(a,b,side=(1,0,0)):
    """the frame of a bone at rest: a function that gives a point at a share of its way with an offset, and its axes (sideways, back up the bone, forward)"""
    p,q_=at[a]*C.S,at[b]*C.S; d=nz(q_-p); x=nz(np.asarray(side,float)-d*(np.asarray(side,float)@d)); z=np.cross(d,x); z=z if z[2]>0 or abs(z[2])<1e-6 else -z; M_=np.stack([x,-d,z],1); return (lambda t,x_=0,z_=0:p+(q_-p)*t+M_[:,0]*x_+M_[:,2]*z_),M_
def metalpic(w=420,h=420,base='#b5ada0',seed=4,rust=.5,seams=6,bolts=10,rustc='#b5622f',dark='#6d665e',light='#ded7c8'):
    """old painted metal, as in the drawings: big soft planes of light and shade, rust that eats in from the edges, seams and bolts"""
    r=np.random.default_rng(seed); U=r.uniform; F=[];G=[];L=[]
    blob=lambda x,y,a,b,k=9:[(x+a*np.cos(t)*U(.6,1.2),y+b*np.sin(t)*U(.6,1.2)) for t in np.linspace(0,2*np.pi,k,endpoint=False)]
    for i in range(5): F.append((blob(U(0,1),U(0,1),U(.08,.16),U(.14,.3)),U(.5,.8))); G.append((blob(U(0,1),U(0,1),U(.04,.09),U(.14,.3)),U(.5,.8)))
    for i in range(int(9*rust)): x,y=U(0,1),U(0,1); G.append((blob(x,y,U(.02,.06),U(.03,.10)),U(.5,.95),rustc)); G.append((blob(x+U(-.03,.03),y+U(-.04,.04),.014,.02),.8,'#5b3322'))
    for i in range(seams): x,y=U(.05,.95),U(.05,.95); L.append(([(x,y),(x+U(-.02,.02),y+U(.1,.25))] if i%2 else [(x,y),(x+U(.12,.3),y+U(-.02,.02))],1.6,'#2a2523'))
    for i in range(18): x,y=U(0,1),U(0,1); L.append(([(x,y),(x+U(-.02,.02),y+U(-.03,.03))],1.2,'#5a524a'))
    def f(d,W,H):
        for i in range(bolts): x,y=U(.04,.96)*W,U(.04,.96)*H; d.ellipse((x-9,y-9,x+9,y+9),fill='#2a2523'); d.ellipse((x-6,y-6,x+6,y+6),fill='#8f877b'); d.line((x-4,y+3,x+4,y-3),fill='#2a2523',width=2)
    return garment(w,h,base,F,G,L,dark=dark,light=light,first=f,grain=.03)
def rod(name,c,axis,r,l,W,col='#35322f',steps=0,mat='metal',m=18):
    """a round bar with rings cut into it"""
    p=[(-l/2,.001),(-l/2,r)]+[x for k in range(steps) for x in((-l/2+l*(k+.25)/steps,r),(-l/2+l*(k+.35)/steps,r*.86),(-l/2+l*(k+.75)/steps,r*.86),(-l/2+l*(k+.85)/steps,r))]+[(l/2,r),(l/2,.001)]; return lathe(name,c,axis,p,col=col,mat=mat,W=W,m=m)

def legfolds(kn=.62,k=1.,bunch=True):
    """the folds of a trouser leg for garment(folds=). across: 0 the front, .5 the side, 1 the back. down: a share of the leg, kn the knee"""
    F=[([(.06,.05),(.16,.095),(.30,.105)],7),([(.06,.15),(.14,.165),(.25,.15)],6),([(.30,.15),(.365,.30),(.32,.46)],10),([(.13,.24),(.16,.36),(.13,.47)],-6),([(.07,kn-.065),(.17,kn-.07),(.33,kn-.03)],8),([(.58,kn-.09),(.44,kn-.04),(.28,kn-.055)],-7),([(.96,kn-.02),(.76,kn),(.57,kn-.05)],9),([(.97,kn+.045),(.80,kn+.035),(.60,kn+.075)],-8),([(.12,kn+.055),(.23,kn+.075),(.38,kn+.04)],8),([(.35,kn+.10),(.42,kn+.19),(.37,kn+.27)],9),([(.10,kn+.14),(.135,kn+.21),(.09,kn+.27)],-6),([(.72,.12),(.78,.24),(.74,.40)],9),([(.90,.10),(.86,.2),(.90,.32)],-6)]
    if bunch: F+=[([(.05,.92),(.15,.925),(.30,.89)],7),([(.20,.955),(.36,.93),(.52,.96)],-7),([(.55,.90),(.70,.93),(.87,.895)],7),([(.05,.965),(.14,.98),(.24,.965)],5),([(.66,.965),(.8,.955),(.95,.975)],-5)]
    return [(p,w*k,1.9) for p,w in F]
def shirtfolds(k=1.):
    """the folds of a loose shirt: from the armpits down and in, and where it gathers at the hem"""
    return [(p,w*k,1.9) for p,w in [([(.36,.20),(.28,.30),(.15,.38)],9),([(.40,.30),(.33,.44),(.22,.54)],8),([(.07,.50),(.13,.57),(.25,.62)],-6),([(.34,.60),(.27,.74),(.14,.82)],8),([(.06,.86),(.14,.845),(.26,.90)],6),([(.46,.24),(.43,.42),(.45,.62)],9),([(.60,.20),(.66,.36),(.80,.46)],-9),([(.56,.50),(.66,.62),(.82,.68)],8),([(.55,.82),(.68,.88),(.86,.84)],7),([(.40,.80),(.44,.88),(.42,.97)],-6)]]
