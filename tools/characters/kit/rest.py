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
def neck2(lit,shade,rad=.054,flare=.03,dz=.0,edge=None,top=(.012,.002),bottom=(-.030,.010),jaw=.5,mid=.004,lines=(),glow=(),line='#7a3f30',n=30,m=56,spread=.38,taper=.22):
    """rad, flare: metres. lines and glow: points as (angle, height): angle 0 in front, plus is her or his left; height 0 at the collar bone, 1 at the skull"""
    C0=at['Neck']+M([0,bottom[0],bottom[1]]); C1=at['Head']+M([0,top[0],top[1]]); r=lambda u:M(rad-mid*np.sin(u*np.pi)+flare*np.clip(1-u/spread,0,1)**1.7-rad*taper*sm((u-.5)/.35))
    def P(an,u,l=0): an=np.radians(np.asarray(an,float)); u=np.asarray(u,float); R_=(r(u)+l)[...,None]; return C0+(C1-C0)*u[...,None]+np.stack([np.sin(an),0*an,np.cos(an)*.94],-1)*R_
    aa=np.tile(np.linspace(-180,180,m,endpoint=False),n); uu=np.repeat(np.linspace(0,1,n),m); V=P(aa,uu); W=chain(uu,[(0,'Spine2'),(.35,'Neck'),(.75,'Neck'),(1,'Head')]); e=edge(aa) if edge else jaw-.16*sm((np.abs(aa)-10)/60)-.10*sm((aa)/60); s=sm((uu-e)/.05)[:,None]; c=hexc(lit)*(1-s)+hexc(shade)*s; F=quads(n,m); F=outward(V,F,np.repeat(P(np.zeros(n),np.linspace(0,1,n))*[0,1,0]+(C0+(C1-C0)*np.linspace(0,1,n)[:,None])*[1,0,1],m,0)); put('neck','plain',V,F,W,np.c_[c,np.ones(len(V))]); NK.P=P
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
def edgeline(name,w=3.,sides=(0,-1),end=True,lift=1.4,both=True):
    """ink along the open edges of a garment, and along its hem"""
    o=[q for q in PARTS if q['name']==name][0]; N,m=o['n_'],o['m_']; V=o['v'].reshape(N,m,3); n=vn(o['v'],o['f']).reshape(N,m,3); W=o['w'].reshape(N,m,-1)
    for j in sides: rail3(V[:,j],n[:,j],w,W[:,j],lift=lift,both=both)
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
