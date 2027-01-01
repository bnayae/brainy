# The body's side and the viruses: python hero.py KIND SIZE SPP OUT [T]
# mac neu tk th bc ab comp | adeno flu corona clones
import sys; import vil; from vil import *; import ck2
WHITE='#eef4fa'; BLUE='#2f7fe0'; DEEP='#0f2a63'; VIO='#7a3cff'; PINK='#e0146e'; CYA='#4fe6ff'
def clean(v,s,edge,c=WHITE): f_=vil.grain(v,s)[1]; return lin(c)*(1+.05*f_-.10*edge)[:,None]
def visor(ax,ay):
    """Ski goggles, round and open: where the bandits have a mask."""
    a=np.abs(ax); return .335*np.clip(1-np.clip(a/.90,0,1)**4.5,0,1)**.5-np.abs(ay-.205)-.02*np.exp(-(a/.12)**2)-(a>.90)*.3
def good(): vil.paint=clean; vil.mask=visor; vil.INKY=DEEP; vil.DK=hide(.34,.6,.6,'#16367c',.25); vil.PT=hide(.24,.6,1.,None,.0); vil.LIP[:]=[.026,.012]
KEEP=dict(paint=vil.paint,mask=vil.mask,INKY=vil.INKY,DK=vil.DK,PT=vil.PT)
CUT=[None]; TONE=[None]
def hull(B,i,m=None,op=1.,lv=7,col=WHITE,cut=None,tone=None,bend=None,tcol=BLUE,**k):
    """The same shell as the villains have, with a window cut in it, a stripe of blue and a body that can be pulled."""
    old=vil.put
    def catch(vf,bs,c=None,**q):
        v,f=vf; u=(v-B.c)@B.F/B.r
        if cut is not None: d=nrm(u)@nrm(A(cut[0],float)); f=f[~(d[f]>np.cos(cut[1])).all(1)]
        if tone is not None: t=tone(nrm(u))[:,None]; lum=np.clip(c.mean(1,keepdims=True)/lin(col).mean(),0,1.1); wh=ss(.03,.10,np.linalg.norm(c-lin(DEEP),axis=1))[:,None]; c=c*(1-t*wh)+lin(tcol)*lum*t*wh
        if bend is not None: v=B.c+(bend(u)*B.r)@B.F.T
        old((v,f),bs,c,**q)
    vil.put=catch
    try: shell(B,i,m,op,lv=lv,col=col,**k)
    finally: vil.put=old
def smile(B,m,op=1.,inside='#0b2a5c',glow=CYA,k_=.55,tooth=.30):
    w,h,y0,sm,lean,_=m['mouth']; X,Y=np.meshgrid(np.linspace(-w*1.02,w*1.02,420),np.linspace(-1.05,1.05,150)); t=X/w; yc=y0+sm*X*X*.9+lean*X*.45; hh=h*op*np.sqrt(np.clip(1-np.abs(t)**2.6,0,1)); ay=yc+Y*hh
    def patch(k,mask,bs,**q):
        p,_=B.at(X,ay,k); n,mm=X.shape[1],X.shape[0]; id=np.arange(n*mm).reshape(mm,n); M=mask&(hh>.004); a,b,c_,d_=id[:-1,:-1],id[:-1,1:],id[1:,:-1],id[1:,1:]; ok=M[:-1,:-1]&M[:-1,1:]&M[1:,:-1]&M[1:,1:]; F=np.r_[np.c_[a[ok],b[ok],c_[ok]],np.c_[b[ok],d_[ok],c_[ok]]]; put((p.reshape(-1,3),F),bs,**{a_:b_.reshape(-1,3) if hasattr(b_,'reshape') else b_ for a_,b_ in q.items()})
    e=np.exp(-((Y+.35)/.5)**2)*np.clip(1-np.abs(t),0,1)**.5; patch(.89,np.abs(Y)<1.03,BK,raw=lin(inside)[None,None]*.5+lin(glow)[None,None]*(k_*e)[...,None],emit={'type':'mesh_attribute','name':'vertex_color'})
    if tooth: lo=.95-tooth*2+.10*t*t; g=np.minimum((Y-lo)*hh,(1.-np.abs(Y))*hh*1.2); patch(.945+.05*ss(0,.05,g),(Y>lo)&(np.abs(Y)<1.),{'type':'twosided','b':hide(.2,.6,1.,None,.0)},col=np.broadcast_to(lin('#f6f9ff'),X.shape+(3,)).copy())
def blob(P,r,join_=None,k=.035,h=.02,m=.9,chain=True,c=.055):
    P=[A(p,float) for p in P]; fn=lambda p:smin([np.linalg.norm(p-q.astype('f4'),axis=-1)-x for q,x in zip(P,r)]+([cap(p,a,b,c) for a,b in zip(P,P[1:])] if chain else []),k); m=max(r)*1.35; v,f=grid(fn,np.min(P,0)-m,np.max(P,0)+m,h); n=normals(v,f); return v+n*(.010*fbm(v*9,3,4))[:,None],f
LOBES=dict(neu=([(-.46,.0,.02),(-.14,.12,.10),(.18,-.02,.10),(.48,.08,.0)],(.20,.19,.20,.17)),mac=([(-.34,-.10,0),(-.34,.14,.03),(-.10,.27,.05),(.18,.24,.04),(.34,.04,0)],(.19,.20,.20,.20,.18)),round=([(0,.0,0),(.05,.02,.02)],(.46,.46)))
def dome(B,d,a,kind,k=1.,lift=.0,push=.72):
    """The window, and in it the nucleus: violet in every cell of the body."""
    d=nrm(A(d,float)); D=B.F@d; z=D; x=nrm(np.cross(B.F[:,1],z) if abs(B.F[:,1]@z)<.95 else B.F[:,0]); y=np.cross(z,x); R_=np.sin(a)*1.02; c0=B.c+D*B.r*(np.cos(a)+lift)
    put(torus(c0,D,B.r*R_,B.r*.062,110),hide(.25,.6,.3,'#c9d4e6',.85)); v,f=ico(6); g=v*A([1,1,.80])*B.r*R_*.99; g=c0+g[:,:1]*x+g[:,1:2]*y+g[:,2:]*z; put((g,f),{'type':'dielectric','int_ior':1.10,'specular_transmittance':rgb('#dff3ff')})
    P,r=LOBES[kind]; v,f=blob(P,r,h=.022); s=B.r*R_*k*1.02; v=v*s; lit_((c0+D*B.r*.10+v[:,:1]*x+v[:,1:2]*y+v[:,2:]*z*.8,f),VIO,1.5)
    bk=ico(5); q=bk[0]*A([1,1,.55])*B.r*R_*.98; q[:,2]-=B.r*.42*R_; put((c0+q[:,:1]*x+q[:,1:2]*y+q[:,2:]*z,bk[1]),hide(.5,.4,.2,'#123a86',.2))
def lit_(vf,col,k=1.,key=(-.5,.7,.5)):
    v,f=vf; n=normals(v,f); d=n@nrm(A(key,float)); h=np.clip(n@nrm(A(key,float)+A([0,0,1.])),0,1); c=lin(col)*(.16+.84*np.clip(.5+.5*d,0,1)**1.6)[:,None]+.55*(h**40)[:,None]+lin(col)*.8*((1-np.clip(n[:,2],0,1))**3)[:,None]; put(vf,BK,emit={'type':'mesh_attribute','name':'vertex_color'},n=n,raw=c*k)
GLOVE=hide(.26,.6,1.,'#2f7fe0',.0); CER=hide(.22,.6,1.,WHITE,.0); NAVY=hide(.4,.5,.3,'#16367c',.2); STL=hide(.25,.6,.3,'#c9d4e6',.85)
def glowring(c,ax,R_,r,k=5.,col=CYA): put(torus(c,ax,R_,r,60),BK,emit=rgb(col,k))
def limb(P_,r0,r1,seg=6,hand=None,s=1.,glow=True):
    """A soft arm in armour: a dark core and white rings of shell, with one of light."""
    P_=curve([A(p,float) for p in P_],30); n=len(P_); t=np.linspace(0,1,n); r=r0+(r1-r0)*t; put(tube(P_,r*.68,20),NAVY); L=max(3,n//seg)
    for k in range(seg):
        a,b=k*L+1,min(n-1,(k+1)*L-1); q=P_[a:b+1]
        if len(q)<4: continue
        e=np.linspace(-1,1,len(q)); put(tube(q,r[a:b+1]*(1.05-.22*e**4),26),CER if k%3!=2 else GLOVE)
    if glow: i=2*L; glowring(P_[i],nrm(P_[i+1]-P_[i-1]),r[i]*.80,r[i]*.16,4.)
    e=nrm(P_[-1]-P_[-3]); return P_[-1],e
def paw(p,e,s,F,open_=1.,up=(0,1,0)):
    """A friendly mitt: three round fingers and a thumb."""
    u=nrm(np.cross(e,F[:,2]+.01)); w=np.cross(e,u); put(torus(p,e,s*.62,s*.20,50),STL); v,f=ico(5); q=v*A([.78,.50,.72]); put((p+e*s*.55+s*(q[:,:1]*u+q[:,1:2]*w+q[:,2:]*e),f),GLOVE)
    for a,l in ((-.62,.62),(0.,.72),(.62,.62)): d=nrm(e+u*a*open_*.85); t=np.linspace(0,1,14)[:,None]; b=p+e*s*.78+u*a*s*.75; put(tube(b+d*l*s*t*1.25+F[:,2]*s*.30*np.sin(t*2.2)*(1.2-open_*.5),s*.235*(1-.12*t[:,0]),16),GLOVE); put((ico(4)[0]*s*.208+b+d*l*s*1.25+F[:,2]*s*.30*np.sin(2.2)*(1.2-open_*.5),ico(4)[1]),GLOVE)
    d=nrm(e*.5-u*1.0); t=np.linspace(0,1,12)[:,None]; b=p+e*s*.35-u*s*.55; put(tube(b+d*s*.55*t,s*.24,16),GLOVE); put((ico(4)[0]*s*.238+b+d*s*.55,ico(4)[1]),GLOVE)
WGL=hide(.26,.6,1.,'#f4f8fd',.0)
def fist(p,e,s,F):
    """A boxing glove."""
    u=nrm(np.cross(e,F[:,1]+.01)); w=np.cross(e,u); v,f=ico(6); q=v*A([.92,.86,1.06]); q=q*(1+.10*np.clip(q[:,2:],0,1)); put((p+e*s*.95+s*(q[:,:1]*u+q[:,1:2]*w+q[:,2:]*e),f),WGL); v=ico(5)[0]*A([.34,.40,.62]); put((p+e*s*.80+s*(v[:,:1]*u+v[:,1:2]*w+v[:,2:]*e)+(-w*.62+u*.55)*s,ico(5)[1]),WGL); put(lathe([(.50*s,-.18*s),(.60*s,-.14*s),(.60*s,.16*s),(.50*s,.2*s)],p,e,60),GLOVE); glowring(p+e*s*.20,e,s*.56,s*.055,4.); glowring(p+e*s*1.05,nrm(e*.25+w),s*.99,s*.030,3.)
HM=dict(
 mac=dict(lid=(.22,.22),slant=.16,low=.0,look=(.06,-.02),pup=.42,mouth=(.74,.37,-.52,.30,.0,0)),
 neu=dict(lid=(.26,.26),slant=.36,low=.10,look=(.22,-.02),pup=.40,mouth=(.50,.155,-.44,.62,.22,0)),
 tk=dict(lid=(.34,.34),slant=.52,low=.14,look=(.06,-.06),pup=.38,mouth=(.48,.13,-.44,.50,.30,0)),
 th=dict(lid=(.16,.16),slant=.06,low=.06,look=(-.20,.10),pup=.42,mouth=(.44,.24,-.47,.34,.0,0)),
 bc=dict(lid=(.0,.0),slant=.0,low=.20,look=(.10,.20),pup=.44,mouth=(.58,.22,-.44,.62,.0,0)),
 ab=dict(lid=(.20,.20),slant=.26,low=.0,look=(.12,.04),pup=.44,mouth=(.46,.14,-.42,.62,.16,0)),
 comp=dict(lid=(.16,.16),slant=.20,low=.0,look=(0,.0),pup=.44,mouth=(.44,.13,-.42,.62,.0,0)))
def face(B,i,mood,lids=1.,op=1.,E_=.285,ex=.355,cut=None,tone=None,bend=None,lv=7,brows=False,col=WHITE,tcol=BLUE,**k):
    m=HM[mood]; hull(B,i,m,op,lv=lv,cut=cut,tone=tone,bend=bend,col=col,tcol=tcol); smile(B,m,op,**k)
    for s_ in (-1,1): eye(B,s_*ex,.205,E_,m,s_,lids,glow='#ffffff',iris='#0fa8ff',skin=col)
    if brows: [brow(B,s_*ex,.235,E_*1.08,s_,m['slant'],.16,1.15) for s_ in (-1,1)]
def pod(B,s_,ax,ay,s=.24): p,n=B.at(ax*s_,ay,.96); put(lathe([(s*B.r,0),(s*1.1*B.r,.05),(s*.9*B.r,.13),(.0001,.14)],p,n,50),GLOVE); glowring(p+n*.125,n,s*.62*B.r,.018,5.)
def ybit(p,d,s,F,k=1.,eyes=False):
    """A Y: what an antibody is, and what a B cell wears."""
    d=nrm(d); u=nrm(np.cross(d,F[:,2])); put(tube(A([p,p+d*s*.5,p+d*s]),s*.13,16),CER)
    for q in (-1,1): e=nrm(d*.8+u*q*.75); a=p+d*s*.95; put(tube(A([a,a+e*s*.35,a+e*s*.72]),s*.13,16),GLOVE); put((ico(4)[0]*s*.17+a+e*s*.74,ico(4)[1]),BK,emit=rgb(CYA,2.4*k))
    put((ico(4)[0]*s*.17+p+d*s*.95,ico(4)[1]),CER)
def scene(kind,T=0.,lids=1.,op=1.):
    W=2*np.pi*T; sw=np.sin(W)
    if kind in('adeno','flu','corona','clones'): return virus(kind,T,lids,op)
    good()
    if kind=='mac':
        F=turned(-.16+.05*sw,.02,.04*sw); B=Ball((0,.02+.05*np.sin(W),0),1.12,F); D=(-.18,.90,.42); stripe=lambda v:ss(.0,.02,.13-np.abs(v[:,1]+.72))+ss(0,.02,.10-np.abs(v[:,0]))*ss(0,.05,v[:,1])*0
        face(B,1,'mac',lids,op,E_=.27,ex=.34,cut=(D,.52),tone=stripe,k_=1.3,tooth=.15,brows=True); dome(B,D,.52,'mac',1.25)
        a=.10*np.sin(W*2)
        for q,(P_,s,o) in enumerate([([(.80,-.10,.35),(1.45,-.30+a,.55),(1.55,.35+a,.95)],.33,1.1),([(-.80,-.10,.35),(-1.45,-.34-a,.5),(-1.66,.25-a,.9)],.33,1.1),([(.78,.50,-.2),(1.45,.85,-.2),(1.62,1.45+a,.05)],.24,1.),([(-.80,.48,-.2),(-1.50,.72,-.25),(-1.80,1.25-a,.0)],.24,1.),([(.45,-.82,.1),(.75,-1.35,.3),(1.25,-1.50-a*.5,.55)],.24,1.),([(-.45,-.82,.1),(-.72,-1.35,.3),(-1.22,-1.52+a*.5,.5)],.24,1.)]): p,e=limb([B.c+A(x) for x in P_],.27 if q<2 else .20,.17 if q<2 else .125,6); paw(p,e,s,F,o)
        return 46,(0,.02,0)
    if kind=='neu':
        F=turned(.42+.06*sw,.02,-.10+.05*np.sin(W*2)); B=Ball((.42,.10+.05*np.sin(W*2),.35),.80,F); tl=nrm(A([-.62,-.16,-.78])); pull=lambda u:u+tl*(np.clip(u@tl,0,2)**1.6*.95)[:,None]-(u-np.outer(u@tl,tl))*(.24*np.clip(u@tl,0,1)**1.5)[:,None]; D=(-.05,.88,.46); stripe=lambda v:ss(0,.02,.10-np.abs(v@tl-.30))+ss(0,.02,.06-np.abs(v@tl-.62))
        face(B,2,'neu',lids,op,cut=(D,.50),tone=stripe,bend=pull,brows=True,col='#3b93f2',tcol=WHITE); dome(B,D,.50,'neu',1.28)
        g=np.random.default_rng(int(T*999)); td=B.F@tl
        for a in (0,2.1,4.2): u=nrm(np.cross(td,[0,1,.1])); w=np.cross(td,u); c=B.c+td*B.r*1.86+(np.cos(a)*u+np.sin(a)*w)*B.r*.24; put(lathe([(.10*B.r,-.1),(.17*B.r,0),(.20*B.r,.20),(.16*B.r,.22),(.11*B.r,.06)],c,td,40),STL); l=.55+.18*g.uniform(); put(lathe([(.14*B.r,.16),(.13*B.r,.30),(.07*B.r,.30+l*.5),(.0006,.30+l)],c,td,30),BK,emit=rgb('#46d8ff',3.2))
        for s_ in (-1,1): p,n=B.at(s_*1.45,.10,.97); put(lathe([(.24*B.r,0),(.26*B.r,.05),(.22*B.r,.12),(.0001,.13)],p,n,50),GLOVE); glowring(p+n*.115,n,.15*B.r,.02,5.)
        for s_,P_ in ((1,[(.55,-.45,.35),(1.0,-.62,.65),(1.22,-.20+.1*np.sin(W*2),.95)]),(-1,[(-.45,-.55,.35),(-.62,-1.0,.75),(-.25,-1.12-.08*np.sin(W*2),1.1)])): p,e=limb([B.c+F@(A(x)*.8) for x in P_],.12,.085,5,glow=False); paw(p,e,.155,F,1.)
        return 37,(.05,.0,0)
    if kind in('tk','th'):
        F=turned(-.14+.07*sw,.02,.05*sw); B=Ball((0,.05*sw,0),.92,F); D=(0,.96,.28); stripe=lambda v:ss(0,.02,.15-np.abs(v[:,1]+.80))
        face(B,3 if kind=='tk' else 4,kind,lids,op,cut=(D,.72),tone=stripe,brows=kind=='tk',**(dict(col='#2a50c4',tcol=WHITE) if kind=='tk' else dict(tcol='#12b5ad'))); dome(B,D,.72,'round',1.62)
        if kind=='tk':
            a=.34*max(0,np.sin(W*2))
            for s_,P_ in ((1,[(.80,-.20,.25),(1.45,-.50,.45),(1.30,.05,1.15+a)]),(-1,[(-.80,-.20,.25),(-1.45,-.60,.35),(-1.42,-.02,.95)])): p,e=limb([B.c+F@A(x) for x in P_],.17,.12,5); fist(p,nrm(e*.4+F@A([-.10*s_,.18,.9])),.36,F)
            return 43,(0,.04,0)
        # the one who calls: a dish, a headset
        p,n=B.at(-1.50,.25,.96); put(lathe([(.24,0),(.27,.06),(.22,.14),(.0001,.15)],p,n,50),GLOVE); p2,n2=B.at(1.50,.25,.96); put(lathe([(.24,0),(.27,.06),(.22,.14),(.0001,.15)],p2,n2,50),GLOVE); q=curve([p2+n2*.1,B.at(1.05,-.30,1.25)[0],B.at(.55,-.62,1.16)[0]],20); put(tube(q,.030,12),NAVY); put((ico(4)[0]*.085+q[-1],ico(4)[1]),GLOVE)
        m_=p+n*.10+F@A([-.05,.62,.0]); put(tube(A([p+n*.10,m_]),.045,14),STL); ax_=nrm(F@A([-.55,.60,.62])); put(lathe([(.03,0),(.16,.03),(.30,.11),(.40,.24),(.42,.25),(.31,.09),(.16,.0),(.03,-.03)],m_,ax_,80),{'type':'twosided','b':CER}); put(tube(A([m_,m_+ax_*.30]),.02,10),STL); put((ico(4)[0]*.06+m_+ax_*.32,ico(4)[1]),BK,emit=rgb(CYA,6.))
        o=m_+ax_*.32; dr=np.arctan2(.62,-.60)
        for j in range(3): q=((j+T*3)%3)/3; r=.24+.66*q; a=np.linspace(-.62,.62,40)+dr; put(tube(o+np.c_[np.cos(a)*r,np.sin(a)*r,0*a+.1],.026*(1-.45*q),12),BK,emit=rgb(CYA,5.*(1-.75*q)))
        p3,e3=limb([B.c+F@A(x) for x in [(.80,-.25,.25),(1.35,-.55,.5),(1.45,.10+.1*sw,.85)]],.15,.105,5); paw(p3,e3,.20,F,1.1); p3,e3=limb([B.c+F@A(x) for x in [(-.80,-.25,.25),(-1.30,-.70,.4),(-1.05,-.85,.95)]],.15,.105,5); paw(p3,e3,.20,F,.8)
        return 41,(-.06,.12,0)
    if kind=='bc':
        F=turned(.10+.07*sw,.02,-.04*sw); B=Ball((0,-.05+.05*sw,0),.90,F); D=(0,.97,.24); face(B,5,'bc',lids,op,cut=(D,.70),tone=lambda v:ss(0,.02,.12-np.abs(v[:,1]+.62)),col='#1fb9c2',tcol=WHITE); dome(B,D,.70,'round',1.62)
        for ax,ay in ((1.25,.45),(1.35,-.15),(1.15,-.75),(-1.25,.45),(-1.35,-.15),(-1.15,-.75),(.45,-1.15),(-.45,-1.15),(2.1,.6),(-2.1,.6),(2.0,-.1),(-2.0,-.1)): p,n=B.at(ax,ay,.96); put(torus(p,n,.10,.035,40),STL); ybit(p,n,.34,F)
        for j,(x,y,z,a) in enumerate(((1.62,.95,.5,.5),(-1.70,.80,.4,-.45),(1.30,-1.35,.6,2.3))): k=(T+j*.33)%1; ybit(A([x,y+.10*np.sin(W+j*2),z]),A([np.sin(a),np.cos(a),0]),.30,F,1.6)
        return 40,(0,.0,0)
    if kind=='ab':
        F=turned(-.16+.10*sw,.02,.10*sw+.06); B=Ball((0,-.12+.06*sw,.1),.50,F); up=F[:,1]; rt=F[:,0]; face(B,6,'ab',lids,op,E_=.34,ex=.40,lv=7,tone=lambda v:ss(0,.02,-.72-v[:,1]))
        b=B.c-up*.42; 
        for s_ in (-1,1): put(tube(curve([b+rt*s_*.13,b+rt*s_*.15-up*.5,b+rt*s_*.13-up*1.05],14),.125,24),CER); put((ico(5)[0]*.135+b+rt*s_*.13-up*1.05,ico(5)[1]),GLOVE)
        for h in (.30,.62): glowring(b-up*h,up,.255,.030,3.5); put(torus(b-up*(h+.07),up,.26,.035,60),STL)
        for s_ in (-1,1):
            a=B.c+rt*s_*.30+up*.30; d=nrm(rt*s_*.78+up*.82); u=np.cross(d,F[:,2]); o=.16+.05*np.sin(W*3)
            for z_ in (-1,1): put(tube(curve([a+u*z_*.10,a+u*z_*.14+d*.55,a+u*z_*.13+d*1.05],14),.120,22),CER if z_<0 else GLOVE)
            put(torus(a+d*.62,d,.24,.035,60),STL); glowring(a+d*.52,d,.235,.028,3.5); e=a+d*1.08
            put((ico(5)[0]*.20+e,ico(5)[1]),STL)
            for z_ in (-1,1): t=np.linspace(0,1,22)[:,None]; q=e+u*z_*(.12+.30*np.sin(t*2.5)*(.8+o))+d*(.62*t); put(tube(q,.085*(1-.45*t[:,0]),16),CER); put((ico(4)[0]*.055+q[-1],ico(4)[1]),BK,emit=rgb(CYA,5.))
        return 38,(0,.02,0)
    if kind=='comp':
        n=14; tilt=rot((1,0,0),1.02+.05*sw)@rot((0,1,0),W/n); ax_=rot((1,0,0),1.02+.05*sw)@A([0,1.,0]); R_=1.12
        for i in range(n):
            a=2*np.pi*i/n; d=tilt@A([np.sin(a),0,np.cos(a)]); c=d*R_*A([1,1,1])+A([0,.10,0]); z=nrm(d*1.0+A([0,.15,1.3])); x=nrm(np.cross([0,1,0],z)); F=np.stack([x,np.cross(z,x),z],1); B=Ball(c,.235,F); hull(B,20+i,None,lv=5,seams=False); m=dict(HM['comp']); l=1.-.95*np.exp(-((T-.1-.05*i)/.03)**2) if T else 1.
            put(torus(c+z*.07,z,.215,.035,60),hide(.3,.6,.6,'#16367c',.3)); eye(B,0,.02,.72,m,1,l,glow='#ffffff',iris='#0fa8ff',skin=WHITE,lv=4)
            s=nrm(np.cross(ax_,d)); put(tube(A([c+s*.17,c+s*.33]),.085,16),STL)
            t=A([(.085*(1-h)**.8+.0005,-.05+.42*h) for h in np.linspace(0,1,20)]); put(lathe([(.10,-.03),(.12,.03),(.10,.07)],c-ax_*.20,-ax_,30),GLOVE); put(lathe([tuple(q) for q in t+A([0,.07])],c-ax_*.20,-ax_,30),STL)
        glowring(A([0,.10,0]),ax_,R_-.30,.022,5.); glowring(A([0,.10,0])-ax_*.30,ax_,R_-.34,.018,4.); return 30,(0,-.02,0)
def icosa(r):
    p=(1+5**.5)/2; V=nrm(A([(-1,p,0),(1,p,0),(-1,-p,0),(1,-p,0),(0,-1,p),(0,1,p),(0,-1,-p),(0,1,-p),(p,0,-1),(p,0,1),(-p,0,-1),(-p,0,1)],float)); F=A([(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]); return V*r,F
VS=hide(.20,.6,1.,PINK,.15); VD=hide(.35,.5,.4,'#2a0822',.3); VP=hide(.25,.6,1.,'#ff5fa2',.1); VM=dict(lid=(.30,.30),slant=.0,low=.20,look=(.0,.0),pup=.30,mouth=(.4,.1,-.4,.5,.2,0))
def smirk(B,y=-.50,w=.42,k=3.): x=np.linspace(-1,1,40); q,_=B.at(x*w+.04,y+.16*x*x+.13*x*(x>0)*x,1.03); put(tube(q,B.r*.036*(1-.75*np.abs(x)**3),12),BK,emit=rgb('#fff27a',k)); [put(lathe([(B.r*.045,0),(B.r*.03,B.r*.09),(.0004,B.r*.15)],q[i],-B.F[:,1],16),BK,emit=rgb('#fff8c8',k)) for i in (12,27)]
def veye(B,y,R_,lids,sl=.0,look=(0,0)):
    """One cold eye, with a slit."""
    m=dict(VM); m['look']=look; old=(vil.PT,vil.DK); vil.PT=hide(.22,.6,1.,None,.15); vil.DK=VD; ip=vil.paint; vil.paint=lambda v,s,e,c=PINK:np.tile(lin(c),(len(v),1)); eye(B,0,y,R_,m,1,lids,glow='#fff27a',iris='#ffb400',skin=PINK); vil.PT,vil.DK=old; vil.paint=ip
def one(kind,c,r,F,i,T,lids):
    B=Ball(c,r,F); g=np.random.default_rng(5)
    if kind=='adeno':
        # a crystal: twenty flat sides, a fibre with a knob at each corner; one side looks at us
        V,Fc=icosa(1.); fn=nrm(V[Fc].mean(1)); k0=0; z=fn[k0]; x=nrm(V[Fc[k0][0]]-z*(V[Fc[k0][0]]@z)); R0=np.stack([np.cross(x,z),x,z],1); V=V@R0; fn=fn@R0; P=c+V@F.T*r*1.12
        for j,q in enumerate(Fc):
            a=P[q]; m=a.mean(0); n=nrm(np.cross(a[1]-a[0],a[2]-a[0])); n=n*np.sign(n@(m-c)); b=m+(a-m)*.90; lo=b-n*r*.03; hi=m+(a-m)*.80+n*r*.045; vv=np.r_[lo,hi]; ff=A([(3,4,5),(0,1,4),(0,4,3),(1,2,5),(1,5,4),(2,0,3),(2,3,5)]); vv2=vv[ff].reshape(-1,3); f2=np.arange(len(vv2)).reshape(-1,3); nn=np.cross(vv2[1::3]-vv2[::3],vv2[2::3]-vv2[::3]); ce=vv2.reshape(-1,3,3).mean(1)-(m-n*r*.02); flip=(nn*ce).sum(1)<0; f2[flip]=f2[flip][:,::-1]; nn[flip]*=-1; put((vv2,f2),VS if j%2 else VP if False else VS,n=np.repeat(nrm(nn),3,0))
        inn=c+V@F.T*r*1.07; put((inn[Fc].reshape(-1,3),np.arange(60).reshape(-1,3)),{'type':'twosided','b':VD})
        for v in P: d=nrm(v-c); put(lathe([(r*.16,-.06*r),(r*.17,.03*r),(r*.10,.08*r)],v,d,40),VD); put(tube(A([v,v+d*r*.28,v+d*r*.56]),r*.040,14),VD); put((ico(4)[0]*r*.115+v+d*r*.60,ico(4)[1]),BK,emit=rgb('#ff8cc0',1.5)) if False else put((ico(4)[0]*r*.115+v+d*r*.60,ico(4)[1]),VP)
        B2=Ball(c,r*.97,F); veye(B2,.10,.36,lids); smirk(B2,-.42,.30)
    else:
        n=46 if kind=='flu' else 22; rr=r; v,f=ico(6); q=v*(1+.018*fbm(v*7,2,3))[:,None]; put((c+q@F.T*rr,f),VS); i_=np.arange(n)+.5; ph=np.arccos(1-2*i_/n); th=np.pi*(1+5**.5)*i_; D=A([np.sin(ph)*np.cos(th),np.cos(ph),np.sin(ph)*np.sin(th)]).T
        for j,d in enumerate(D):
            if d[2]>.50 and abs(d[0])<.62 and -.72<d[1]<.72: continue
            w=F@d; p=c+w*rr*.98
            if kind=='flu':
                if j%4: put(tube(A([p,p+w*r*.12,p+w*r*.26]),r*.062,12),VP); put((ico(3)[0]*r*.088+p+w*r*.28,ico(3)[1]),VP)
                else: put(tube(A([p,p+w*r*.12,p+w*r*.24]),r*.030,12),VD); put(lathe([(.0004,0),(.13*r,.02*r),(.14*r,.07*r),(.0004,.12*r)],p+w*r*.20,w,24),hide(.25,.6,1.,'#ffb400',.1))
            else: put(tube(A([p,p+w*r*.14,p+w*r*.28]),r*.055,14),VD); u=nrm(np.cross(w,[.3,.5,.81])); u2=np.cross(w,u); put(join([(ico(4)[0]*r*.120+p+w*r*.36+(np.cos(a)*u+np.sin(a)*u2)*r*.095,ico(4)[1]) for a in (0,2.094,4.189)]),VP)
        for s_ in (-1,0,1)[:0]: pass
        veye(B,.12,.42,lids); smirk(B,-.52,.38)
def virus(kind,T,lids,op):
    for a,b in KEEP.items(): setattr(vil,a,b)
    vil.LIP[:]=[.045,None]
    W=2*np.pi*T; sw=np.sin(W)
    if kind=='clones':
        for j,(c,r,y) in enumerate([((0,.05,.55),.62,0.),((-1.35,.45,-.1),.52,.2),((1.35,.50,-.1),.52,-.2),((-.95,-.95,.25),.50,.14),((1.0,-.90,.25),.50,-.14),((.02,1.35,-.5),.46,0.)]): one('corona',A(c,float)+A([0,.06*sw,0]),r,turned(y+.16*sw,.02,.10*sw),0,T,lids)
        return 38,(0,.15,0)
    one(kind,A([0,.05*sw,0]),1. if kind!='adeno' else .98,turned(-.10+.12*sw,.03,.06*np.sin(W*2)),0,T,lids); return (30 if kind=='flu' else 32 if kind=='corona' else 35),(0,0,0)
def draw(kind,size,spp,out,T=None):
    from PIL import Image
    S.clear(); N[0]=0; t=T or 0.; W=2*np.pi*t; bl=1.-.97*np.exp(-((t-.62)/.022)**2) if T is not None else 1.; op=.62+.5*ss(.16,.30,t)*(1-ss(.80,.95,t)) if T is not None else 1.
    light(); fov,at=scene(kind,t,bl,op); kk=max(1.,np.tan(np.radians(fov/2))/np.tan(np.radians(18))); S['wall']['to_world']=X().translate([0,0,-5])@X().scale([8.6*kk,5.2*kk,1]); flush(); im=shoot(out,size,spp,14,fov=fov,cam=(at[0],at[1]+.25,6.2),at=at); develop(im,out+'.png',1.1); d=im[...,-1]; a=np.clip((9.5-d)/.6,0,1); q=Image.open(out+'.png').convert('RGB'); q.putalpha(Image.fromarray((a*255).astype('u1'))); q.save(out+'-a.png')
if __name__=='__main__':
    sz=sys.argv[2]; sz=tuple(map(int,sz.split('x'))) if 'x' in sz else int(sz); draw(sys.argv[1],sz,int(sys.argv[3]),sys.argv[4],float(sys.argv[5]) if len(sys.argv)>5 else None)
