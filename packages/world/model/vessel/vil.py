# The bacteria as villains: bombs, a chain of them, a poison pill and a spring with a drill.
# python vil.py gang|chain|pill|spring LEVEL(1 a hint, 2 a face, 3 a whole character) SIZE SPP [out] [time]
import sys; sys.modules['ck']=__import__('ck2'); from ck2 import *; import ck2
YEL='#f0a010'; REDP='#d6300a'; INKY='#14161c'; FILM=0
BUF={}
def put(vf,bsdf,col=None,emit=None,n=None,raw=None):
    """What is of one matter becomes one mesh: much faster to draw."""
    v,f=vf; BUF.setdefault((repr(bsdf),repr(emit),col is None,raw is None),(bsdf,emit,[]))[2].append((v,f,normals(v,f) if n is None else n,col,raw))
def flush():
    for b,e,L in BUF.values(): o=np.cumsum([0]+[len(x[0]) for x in L]); ck2.put((np.concatenate([x[0] for x in L]),np.concatenate([x[1]+k for x,k in zip(L,o)])),b,None if L[0][3] is None else np.concatenate([x[3] for x in L]),e,n=np.concatenate([x[2] for x in L]),raw=None if L[0][4] is None else np.concatenate([x[4] for x in L]))
    BUF.clear()
def rot(ax,a): ax=nrm(A(ax,float)); K=A([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def turned(yaw=0.,pitch=0.,roll=0.): return rot((0,1,0),yaw)@rot((1,0,0),-pitch)@rot((0,0,1),roll)   # columns: its right, up and front
ST=hide(.30,.6,.3,'#7c8493',.92); DK=hide(.42,.5,.25,'#1b1e26',.55); RED=BK={'type':'diffuse','reflectance':rgb([0,0,0])}; PT=hide(.33,.55,.75,None,.12); STC=hide(.30,.6,.3,None,.85)
def lathe(p,c,ax,seg=40): u=nrm(np.cross(ax,[.21,1,.3])); w=np.cross(u,ax); a=np.linspace(0,2*np.pi,seg,endpoint=False); V=A([c+ax*h+rr*(np.cos(t)*u+np.sin(t)*w) for rr,h in p for t in a]); i=np.arange(seg); j=(i+1)%seg; return V,np.concatenate([np.r_[np.c_[i+k*seg,i+(k+1)*seg,j+k*seg],np.c_[j+k*seg,i+(k+1)*seg,j+(k+1)*seg]] for k in range(len(p)-1)])
def torus(c,ax,R_,r,seg=72): u=nrm(np.cross(ax,[.21,1,.3])); w=np.cross(ax,u); a=np.linspace(0,2*np.pi,seg+1); return tube(c+R_*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*w),r,12,False)
MEM={}
def grain(v,s):
    k=(s,len(v),v[0].tobytes(),v[len(v)//3].tobytes())
    if k not in MEM: MEM[k]=(fbm(v*16,3,s+4),fbm(v*8,3,s))
    return MEM[k]
ICO={}
def ico(l):
    if l not in ICO: ICO[l]=ck2.ico(l)
    return ICO[l]
def paint(v,s,edge,c=YEL): g,f_=grain(v,s); z=ss(.42,.56,f_*.5+.45*edge); c=lin(c)*(1+.14*g)[:,None]; return c*(1-z*.8)[:,None]+lin('#3a3432')*(z*.8)[:,None]
MOOD=dict( # lid: how far down, and how much it slants; low: the lower lid; look; pupil; mouth: wide, high, where, smile, lean, gap
 boss=dict(lid=(.34,.34),slant=.50,low=.18,look=(.10,-.05),pup=.34,mouth=(.70,.215,-.47,.62,.10,.030)),
 sly=dict(lid=(.52,.20),slant=.30,low=.26,look=(.42,-.02),pup=.36,mouth=(.60,.15,-.47,.50,.34,.022)),
 mad=dict(lid=(.0,.10),slant=.12,low=.0,look=(-.06,.05),pup=.20,big=(1.12,.90),mouth=(.80,.30,-.46,.66,-.04,.085)),
 angry=dict(lid=(.42,.42),slant=.74,low=.22,look=(0,-.12),pup=.32,mouth=(.58,.19,-.46,-.42,.0,.026)),
 giggle=dict(lid=(.50,.50),slant=-.10,low=.62,look=(0,.1),pup=.36,mouth=(.66,.27,-.47,.66,.0,.12)),
 bored=dict(lid=(.66,.66),slant=.05,low=.10,look=(-.35,-.15),pup=.36,mouth=(.40,.10,-.46,-.10,.22,.016)),
 scared=dict(lid=(.0,.0),slant=-.34,low=.0,look=(.3,.2),pup=.18,mouth=(.48,.16,-.50,-.5,.0,.03)))
class Ball:
    """Where a face sits: a sphere."""
    def __init__(s,c,r,F): s.c,s.r,s.F=A(c,float),r,F
    def at(s,ax,ay,k=1.): ax,ay=np.broadcast_arrays(A(ax,float),A(ay,float)); q=np.stack([np.sin(ax)*np.cos(ay),np.sin(ay),np.cos(ax)*np.cos(ay)],-1); return s.c+(q*(s.r*np.broadcast_to(k,ax.shape))[...,None])@s.F.T,q@s.F.T
class Can(Ball):
    """Or the side of a pill, round only to the sides."""
    def at(s,ax,ay,k=1.): ax,ay=np.broadcast_arrays(A(ax,float),A(ay,float)); q=np.stack([np.sin(ax),0*ax,np.cos(ax)],-1); return s.c+(q*(s.r*np.broadcast_to(k,ax.shape))[...,None]+np.stack([0*ax,ay*s.r,0*ax],-1))@s.F.T,q@s.F.T
def mouthmap(x,y,m,op=1.):
    w,h,y0,sm,lean,_=m; t=x/w; yc=y0+sm*x*x*.9+lean*x*.45; hh=h*op*np.sqrt(np.clip(1-np.abs(t)**2.6,0,1)); return t,y-yc,hh
def mask(ax,ay):
    """How deep a point is in the black mask round the eyes: the dark belt where it is about to split, drawn as a bandit's."""
    a=np.abs(ax); u=np.clip((a-.40)/.66,-1,1); h=np.where(a<.40,.155+.165*ss(.0,.36,a),.32*np.clip(1-np.clip(u,0,1)**1.5,0,1)); yc=.20+.42*np.clip(a-.42,0,2)**1.25; return np.where(a<1.06,h-np.abs(ay-yc),-.2)
def eye(B,ex,ey,R_,m,side,lids=1.,glow='#fff2b0',iris='#ff3d14',lv=5,skin=None):
    p,n=B.at(ex,ey,1.); r=R_*B.r; F=B.F; c=p-n*r*.42; f=nrm(n*.72+F[:,2]*.42); up=nrm(F[:,1]-f*(F[:,1]@f)); ri=np.cross(up,f); g=nrm(f+ri*m['look'][0]+up*m['look'][1]); v,fc=ico(lv+1); th=np.arccos(np.clip(v@g,-1,1)); P=m['pup']*1.15; I_=P*1.85; aa=.035
    sc=lin(glow)*(.50+.62*np.clip(v@nrm(f+up*.5-ri*.3),0,1)**1.2)[:,None]*1.1; ir=lin(iris)*(.75+.9*ss(P,I_,th))[:,None]*1.25; col=sc+(ir-sc)*(1-ss(I_-aa,I_+aa,th))[:,None]; col=col*ss(P-aa,P+aa,th)[:,None]+lin('#080406')*(1-ss(P-aa,P+aa,th))[:,None]; gl=nrm(g+up*.34-ri*.30); col=col+1.7*(1-ss(.10,.16,np.arccos(np.clip(v@gl,-1,1))))[:,None]
    put((v*r+c,fc),BK,emit={'type':'mesh_attribute','name':'vertex_color'},raw=np.maximum(col,0)*1.25)
    def lid(amount,sg,sl):
        if amount<=.01: return
        nn=nrm(up*sg+ri*side*sl*1.0); h=1.-amount*2.; L=1.10; k=(v@nn); keep=(k>h)&(v@f>-.45); ff=fc[keep[fc].all(1)]; col=paint(v*3+ex,int(ex*40)+50,np.zeros(len(v)),skin or YEL)*.92; put((v*r*L+c,ff),{'type':'twosided','b':PT},col); q=nn*h*r*L; rr=r*L*np.sqrt(max(.01,1-h*h)); a=np.linspace(0,2*np.pi,90); u=nrm(np.cross(nn,f)); w=np.cross(u,nn); pts=c+q+rr*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*w); ok=((pts-c)@f)>-.45*r; pts=pts[np.argsort(~ok,kind='stable')][:ok.sum()] if not ok.all() else pts; a2=a[ok] if not ok.all() else a; o=np.argsort(np.where(a2>np.pi*1.0,a2-2*np.pi,a2)); pts=pts[o]; put(tube(pts,r*.075,10),DK)
    i=0 if side<0 else 1; lid(min(1.,m['lid'][i]+(1-lids)*(1-m['lid'][i])),1,-m['slant']); lid(m['low'],-1,0.)
def grin(B,m,op=1.,teeth=8,fire='#ff7a14'):
    w,h,y0,sm,lean,gap=m['mouth']; X,Y=np.meshgrid(np.linspace(-w*1.02,w*1.02,520),np.linspace(-1.05,1.05,190)); t=X/w; yc=y0+sm*X*X*.9+lean*X*.45; hh=h*op*np.sqrt(np.clip(1-np.abs(t)**2.6,0,1)); ay=yc+Y*hh; d=(1-np.abs(Y))*hh
    def patch(k,mask,bs,col=None,raw=None,emit=None):
        p,_=B.at(X,ay,k); n,mm=X.shape[1],X.shape[0]; id=np.arange(n*mm).reshape(mm,n); q=mask&(hh>.004); a,b,c_,d_=id[:-1,:-1],id[:-1,1:],id[1:,:-1],id[1:,1:]; ok=q[:-1,:-1]&q[:-1,1:]&q[1:,:-1]&q[1:,1:]; F=np.r_[np.c_[a[ok],b[ok],c_[ok]],np.c_[b[ok],d_[ok],c_[ok]]]; put((p.reshape(-1,3),F),bs,col=None if col is None else col.reshape(-1,3),raw=None if raw is None else raw.reshape(-1,3),emit=emit)
    e=np.exp(-(Y/.55)**2)*np.clip(1-np.abs(t),0,1)[...]**.5; patch(.90,np.abs(Y)<1.03,BK,raw=(lin(fire)[None,None]*(.25+1.9*e)[...,None]),emit={'type':'mesh_attribute','name':'vertex_color'})
    u=(t*.5+.5)*teeth; tri=np.abs((u%1)-.5)*2; zig=(tri-.5)*.95*hh*np.clip(1.15-np.abs(t)*.5,0,1); g_=(Y*hh)-zig; G_=gap*(.55+.45*op)*np.clip(1.2-np.abs(t),0,1)+.006; near=np.minimum(np.abs(g_)-G_*.5,d*1.2); cut=np.where(g_>0,np.minimum((u%1),1-(u%1)),np.minimum(((u+.5)%1),1-((u+.5)%1)))*(2*w/teeth); near=np.minimum(near,cut*1.1); k=.945+.060*ss(0,.045,near); col=lin('#efe6cf')*(.35+.65*ss(.0,.03,near))[...,None]; patch(k,(np.abs(g_)>G_*.5)&(np.abs(Y)<1.0),{'type':'twosided','b':STC if False else hide(.22,.6,1.,None,.0)},col=col)
LIP=[.045,None]
def shell(B,i,m=None,op=1.,band=None,seams=True,lv=7,col=YEL):
    """The body of a bomb, with its mouth cut in."""
    v,f=ico(lv); x,y,z=v[:,0],v[:,1],v[:,2]; ax=np.arctan2(x,z); ay=np.arcsin(np.clip(y,-1,1)); lon=np.abs(((np.arctan2(z,x)/(np.pi/3)+.5)%1)-.5)*(np.pi/3)*np.sqrt(np.clip(1-y*y,0,1)); se=np.minimum(lon,np.abs(np.abs(y)-.64)) if seams else np.full(len(v),9.); k=np.ones(len(v)); dark=np.zeros(len(v))
    if m:
        w,h,y0,sm,lean,_=m['mouth']; t,dy,hh=mouthmap(ax,ay,m['mouth'],op); d=np.where((np.abs(t)<1),np.abs(dy)-hh,np.hypot((np.abs(t)-1)*w,dy)); fr=z>0; rim=np.exp(-((d-.045)/.035)**2)*fr; hole=(d<0)&fr; near=(d<.16)&fr; se=np.where(near,9.,se); k=k+LIP[0]*rim; k=np.where(hole,.90,k); dark=np.maximum(dark,rim*.85 if LIP[1] is None else (d>-.02)*ss(LIP[1]+.012,LIP[1],d)*fr)
        mk=np.where(fr,mask(ax,ay),-.2); dark=np.maximum(dark,ss(-.006,.010,mk)); k=k-.022*ss(.0,.03,mk); se=np.where(mk>-.05,9.,se)
    if band is not None: b=np.abs(y-band[0])<band[1]; k=np.where(b,.955,k); dark=np.where(b,1.,dark); se=np.where(np.abs(y-band[0])<band[1]+.05,9.,se)
    g=ss(0,.020,se); edge=1-ss(.01,.09,se); c=paint(v*1.0+i*1.7,i,edge,col)*(.25+.75*g)[:,None]; c=c*(1-dark)[:,None]+lin(INKY)*dark[:,None]; p=B.c+(v*(B.r*(k-.014*(1-g)))[:,None])@B.F.T
    if m: f=f[~((hole)[f].all(1))]
    put((p,f),{'type':'twosided','b':PT},c)
def brow(B,ex,ey,R_,side,sl,lift=0.,k=1.): a=np.linspace(-1,1,15); x=ex+a*R_*1.15; y=ey+R_*(1.30+lift)+side*sl*-a*R_*-.75*1.0-.10*R_*a*a; p,n=B.at(x,y,1.05); put(tube(p,B.r*.085*k*(1-.35*a*a),14),DK)
def fuse(B,i,T=0.,ang=(.0,1.15),L=.62,lit_=True,s=1.):
    p,n=B.at(ang[0],ang[1],.97); r=B.r*s; put(lathe([(.24*r,-.05*r),(.27*r,.02*r),(.27*r,.12*r),(.22*r,.15*r),(.22*r,.22*r),(.14*r,.24*r),(.0001,.24*r)],p,n,48),DK); g=np.random.default_rng(i); d=nrm(g.normal(size=3)*A([1,.2,.4])); t=np.linspace(0,1,60); burn=1-.45*T; q=p+n*r*.22+np.outer(t*burn,n*r*L*.75)+np.outer(np.sin(t*burn*3.0)*.30,d*r)+np.outer((t*burn)**2*.22,A([0,-1.,0])*r*.0); a=np.linspace(0,26*burn,60); v,f=tube(q,r*.050*(1+.16*np.sin(a*6)),14); put((v,f),hide(.7,.3,.0),np.tile(lin('#b8895a'),(len(v),1)))
    if lit_: spark(q[-1],r*.13,i+int(T*997))
    return q[-1]
def spark(c,r,s,k=1.):
    g=np.random.default_rng(s); put((ico(3)[0]*r*.62+c,ico(3)[1]),BK,emit=rgb('#ffd35a',11.*k)); o=[]
    for _ in range(15): d=nrm(g.normal(size=3)+A([0,.25,.15])); l=r*g.uniform(1.2,3.1); o.append(tube(np.stack([c+d*r*.5,c+d*(r*.5+l*.5),c+d*(r*.5+l)]),A([.10,.07,.008])*r,5))
    put(join(o),BK,emit=rgb('#ffa022',8.*k))
def horn(p,n,r,k=1.): put(lathe([(r*.17,-.03*r),(r*.17,.05*r),(r*.12,.07*r),(r*.11,.18*r),(r*.085,.21*r)],p,n,26),ST); put(lathe([(r*.085,.205*r),(r*.085,.25*r),(r*.055,.29*r),(.0001,.30*r)],p,n,26),RED,emit=rgb('#ff4a10',1.8*k))
def arm(B,ax,ay,to,bend,T=0.,s=1.4):
    """A short grapple: bacteria do hold on with such threads."""
    p,n=B.at(ax,ay,.98); F=B.F; e=p+(F@A(to,float))*B.r; mid=(p+e)/2+(F@A(bend,float))*B.r; q=curve([p,mid,e],18); put(tube(q,B.r*.060*s,14),DK)
    for j in (6,12,18,24,30): put(torus(q[j],nrm(q[j+1]-q[j-1]),B.r*.062*s,B.r*.018*s,28),ST)
    d=nrm(q[-1]-q[-3]); u=nrm(np.cross(d,F[:,2])); w=np.cross(d,u); put((ico(4)[0]*B.r*.105*s+e,ico(4)[1]),ST)
    for a in (0,2.1,4.2): h=np.cos(a+.4)*u+np.sin(a+.4)*w; t=np.linspace(0,1,16)[:,None]; put(tube(e+(d*.30*t+h*(.20*np.sin(t*2.6)))*B.r*s,B.r*.045*s*(1-.6*t[:,0]),10),STC,np.tile(lin('#c9ced8'),(16*10+2,1)))
def slits(B,m,lids=1.,col='#ffb21c',y=.0,wd=.46):
    """Only eyes, in the dark belt where it is about to split."""
    for s_ in (-1,1):
        x=np.linspace(-1,1,60); up=.155*np.sqrt(np.clip(1-x*x,0,1))*lids; cx=s_*wd; X=cx+x*.255; lean=-s_*x*.11*(m['slant']/.5); hi=y+lean+up*(.95-.0*x); lo=y+lean*.55-up*.55; hi=np.minimum(hi,y+.17); K=np.linspace(0,1,14)[:,None]; Y_=lo+(hi-lo)*K; Xg=np.broadcast_to(X,Y_.shape); p,_=B.at(Xg,Y_,.985); n=60; i=np.arange(59); F=np.concatenate([np.r_[np.c_[i+k*n,i+1+k*n,i+(k+1)*n],np.c_[i+1+k*n,i+1+(k+1)*n,i+(k+1)*n]] for k in range(13)]); g=1-np.abs(K-.5)*.9; q=(x-m['look'][0]*s_*0-m['look'][0])/.20; pu=ss(.55,1.1,np.abs(q))[None,:]; raw=(lin(col)*3.1)[None,None]*(g*np.ones_like(x))[...,None]*(.10+.90*pu)[...,None]; put((p.reshape(-1,3),F),BK,emit={'type':'mesh_attribute','name':'vertex_color'},raw=raw.reshape(-1,3))
def bomb(c,r,F,i,level,mood,T=0.,lids=1.,op=1.,horns=True,fz=None,skip=(),arms=False,lv=7):
    B=Ball(c,r,F); m=MOOD[mood]
    if level==1: shell(B,i,None,band=(.02,.20),lv=lv); slits(B,m,lids); [put(torus(B.at(0,np.arcsin(y_),1.)[0]*0+B.c+F[:,1]*y_*r,F[:,1],r*np.sqrt(1-y_*y_)*1.0,r*.030,110),DK) for y_ in (.225,-.185)]
    elif level==0: shell(B,i,None,band=(0,.06),lv=6)
    else:
        big=m.get('big',(1.,1.)); shell(B,i,m,op,lv=lv); grin(B,m,op); E_=.285 if level==2 else .305
        for s_,bb in zip((-1,1),big): eye(B,s_*.385,.205,E_*bb,m,s_,lids)
        if level==3: [brow(B,s_*.385,.205,E_*bb,s_,m['slant'],m.get('lift',0.)-.55*m['lid'][0 if s_<0 else 1]+(.0)) for s_,bb in zip((-1,1),big)]
    if horns:
        for ax,ay in ((1.45,.55),(-1.45,.55),(1.35,-.62),(-1.35,-.62),(0,-1.25),(2.4,.3),(-2.4,.3),(0,1.35)):
            p,n=B.at(ax,ay,.97)
            if fz is not None and ay>1.2: continue
            if any(n@s>.72 for s in skip): continue
            horn(p,n,r)
    if fz is not None: fuse(B,i,T,**(fz if isinstance(fz,dict) else {}))
    if arms: arm(B,1.25,-.25,(.34,.30,.95),(.45,-.25,.25))
    if arms is True: arm(B,-1.25,-.25,(-.30,-.30,.95),(-.45,-.30,.25))
    return B
def bubbles(c,F,r,hh,seed,T):
    g=np.random.default_rng(seed); o=[]
    for _ in range(26): a=g.uniform(0,6.28); q=g.uniform(0,.72)**.5; y=(g.uniform(0,1)+T*g.uniform(.5,1.))%1; o.append((ico(3)[0]*r*g.uniform(.04,.15)+c+F@A([q*r*np.cos(a),-hh*.0+(y-1)*hh,q*r*np.sin(a)]),ico(3)[1]))
    return join(o)
def scene(kind,level,T=0.,wob=0.,lids=1.,op=1.):
    """T goes from 0 to 1 in one go of the film."""
    W=2*np.pi*T
    if kind=='gang':
        G=[((-.02,.30,.62),.78,(-.05,.02,.03),'boss'),((-1.16,-.06,.10),.60,(.38,.0,-.10),'giggle'),((1.10,.06,.14),.62,(-.36,.02,.08),'angry'),((-.52,-.92,.52),.52,(.16,-.02,.10),'sly'),((.62,-.86,.58),.54,(-.16,-.02,-.08),'mad'),((-.70,1.06,-.18),.50,(.26,.10,.16),'scared'),((.78,1.02,-.16),.50,(-.26,.06,-.12),'bored')]; C=[A(g[0]) for g in G]
        for i,(c,r,(y,p,ro),md) in enumerate(G):
            s=.035*np.sin(W*(1+i%2)+i*1.7); c=A(c,float)+A([0,s,0]); l=lids if i%3==0 else min(1.,1.-.95*np.exp(-((T-.15-.11*i)/.035)**2)); bomb(c,r,turned(y+.10*np.sin(W+i),p,ro+.06*np.sin(W*2+i)),i+3,level,md if level>1 else ('boss' if i!=5 else 'mad'),T,l,op*(1+.18*np.sin(W*2+i)) if md in('giggle','mad') else op,fz={'ang':(.1,1.2),'L':.75} if i==0 and level>1 or (level==3 and i in(5,)) else None,skip=[nrm(q-c) for j,q in enumerate(C) if j!=i],arms=level==3 and i==0,lv=7 if i==0 or not FILM else 6)
        return 36,(0,.10,0)
    if kind=='chain':
        P=curve([(-1.85,-.75,.0),(-1.05,-.30,.15),(-.30,-.52,.1),(.45,-.05,.2),(1.45,.48,.55)],40); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; rs=[.34,.36,.37,.39,.42,.60]; at=[0]; 
        for a,b in zip(rs,rs[1:]): at.append(at[-1]+(a+b)*.99)
        at=A(at)/at[-1]*L[-1]; Q=np.stack([np.interp(at,L,P[:,i]) for i in range(3)],-1); Q[:,1]+=.07*np.sin(W*1+np.arange(6)*-1.0); md=['bored','sly','giggle','angry','sly','boss']
        for i,(q,r) in enumerate(zip(Q,rs)):
            hd=i==5; l=lids if hd else 1.-.95*np.exp(-((T-.1-.13*i)/.035)**2); nb=[nrm(Q[j]-q) for j in (i-1,i+1) if 0<=j<6]; bomb(q,r,turned(-.16+.12*np.sin(W+i) if not hd else -.24,.0,.10*np.sin(W-i) if not hd else .07*np.sin(W)),i+9,(level if hd or level>1 else 1),md[i],T,l,op*(1+.15*np.sin(W*3+i)),fz={'ang':(.0,1.15),'L':.55} if hd and level>1 else None,arms='right' if hd and level==3 else False,skip=nb,lv=7 if hd or not FILM else 6)
            if i: a=Q[i-1]; m_=(a*r+q*rs[i-1])/(r+rs[i-1]); d=nrm(q-a); put(torus(m_,d,r*.30,r*.10,48),ST); put(tube(A([m_-d*r*.3,m_,m_+d*r*.3]),r*.22,24),DK)
        return (33 if level==3 else 30),(.24 if level==3 else .10,.24,0)
    if kind=='pill':
        F=turned(-.12+.10*np.sin(W),.02,-.42+.05*np.sin(W)); r=.66; c=A([.30,.34,.2])+A([0,.05*np.sin(W),0]); B=Can(c,r,F); up=F[:,1]; m=dict(MOOD['sly' if level==2 else 'boss']); m['mouth']=tuple(x*k for x,k in zip(m['mouth'],(1.,1.05,1.,.8,1.,1.))); top=.62; bot=-.95
        # the upper half, of metal
        y=np.r_[np.linspace(bot,top,150),top+np.sin(np.linspace(0,np.pi/2,60)[1:])*1.0]; rr=np.r_[np.ones(150),np.cos(np.linspace(0,np.pi/2,60)[1:])]; n=420; a=np.linspace(0,2*np.pi,n,endpoint=False); Ax,Y_=np.meshgrid(a,y); Rr=np.repeat(rr[:,None],n,1); ax=(Ax+np.pi)%(2*np.pi)-np.pi; k=np.ones_like(Y_); dark=np.zeros_like(Y_); se=np.minimum(np.abs(((ax/(np.pi/3)+.5)%1)-.5)*(np.pi/3)*Rr,np.abs(Y_-.95)); hole=np.zeros(Y_.shape,bool)
        if level>1:
            w,h,y0,sm,lean,_=m['mouth']; t,dy,hh=mouthmap(ax,Y_,m['mouth'],op); d=np.where(np.abs(t)<1,np.abs(dy)-hh,np.hypot((np.abs(t)-1)*w,dy)); rim=np.exp(-((d-.045)/.035)**2); hole=d<0; se=np.where(d<.16,9.,se); k=k+.045*rim; k=np.where(hole,.90,k); dark=np.maximum(dark,rim*.85)
            mk=mask(ax,Y_); dark=np.maximum(dark,ss(-.006,.010,mk)); k=k-.022*ss(.0,.03,mk); se=np.where(mk>-.05,9.,se)
        else: b=np.abs(Y_-.05)<.20; k=np.where(b,.955,k); dark=np.where(b,1.,dark); se=np.where(np.abs(Y_-.05)<.26,9.,se)
        g=ss(0,.020,se); edge=1-ss(.01,.09,se); loc=np.stack([np.sin(ax)*Rr,Y_,np.cos(ax)*Rr],-1); col=paint((loc*1.1).reshape(-1,3),5,edge.reshape(-1),REDP).reshape(loc.shape)*(.25+.75*g)[...,None]; col=col*(1-dark)[...,None]+lin(INKY)*dark[...,None]; q=loc*np.stack([k-.014*(1-g),np.ones_like(k),k-.014*(1-g)],-1)*r; V=c+q.reshape(-1,3)@F.T; H_=len(y); i=np.arange(n); j=(i+1)%n; K=np.arange(H_-1)[:,None]; f=np.r_[np.c_[(K*n+i).ravel(),(K*n+j).ravel(),((K+1)*n+i).ravel()],np.c_[(K*n+j).ravel(),((K+1)*n+j).ravel(),((K+1)*n+i).ravel()]]; f=f[~hole.reshape(-1)[f].all(1)]; put((V,f),{'type':'twosided','b':PT},col.reshape(-1,3))
        e=c+up*bot*r; put(torus(e,up,r*1.0,r*.085,130),DK); s=ss(-.05,.05,np.sin(a*9)); z=np.linspace(-.20,.0,10); V2=(np.stack([np.stack([np.sin(a)*1.045,np.full(n,bot+.02+h_),np.cos(a)*1.045],-1) for h_ in z+.24])*r).reshape(-1,3)@F.T+c; i=np.arange(n); j=(i+1)%n; f2=np.concatenate([np.r_[np.c_[i+k_*n,j+k_*n,i+(k_+1)*n],np.c_[j+k_*n,j+(k_+1)*n,i+(k_+1)*n]] for k_ in range(9)]); st=A([ss(-.12,.12,np.sin(a*10+h_*22)) for h_ in z]).reshape(-1); put((V2,f2),PT,lin(YEL)*st[:,None]+lin(INKY)*(1-st)[:,None])
        # the lower half, of glass, with what is in it
        def cap_(R_,L_,lv=70): yy=np.r_[np.linspace(0,-L_,20),-L_-np.sin(np.linspace(0,np.pi/2,lv)[1:])*R_]; rr=np.r_[np.full(20,R_),np.cos(np.linspace(0,np.pi/2,lv)[1:])*R_]; return [(a_,b_) for a_,b_ in zip(rr,yy)]
        gl=lathe([(0.0001,0)]+cap_(r*.985,r*.70),e,up,160); put((gl[0],gl[1][:,::-1]),dict({'type':'dielectric','int_ior':1.18},specular_transmittance=rgb('#e6ffd0'))); lv_=-.10*r; q=lathe([(0.0001,lv_),(r*.80,lv_)]+[(a_*.0+max(a_,1e-4),b_+lv_) for a_,b_ in cap_(r*.86,r*.56)],e,up,120); q=(q[0],q[1][:,::-1]); n_=normals(*q); h_=(q[0]-e)@up; base=lin('#3fd40c')*(.06+1.05*np.clip(.5+.5*n_@nrm(A([-.55,.75,.55])),0,1)**1.9)[:,None]+lin('#9dff2e')*(.75*(1-np.clip(n_[:,2],0,1))**3.5)[:,None]; base=base+lin('#c8ff3a')*(.9*np.exp(-((h_-lv_)/.05)**2))[:,None]; put(q,BK,emit={'type':'mesh_attribute','name':'vertex_color'},raw=base*1.0,n=n_)
        bb=bubbles(e,F,r*.92,r*1.25,4,T); bb=(bb[0]+F[:,2]*r*.28,bb[1]); lit(bb,'#d8ff6a',1.5)
        eb=e-up*r*1.66; put(lathe([(.34*r,.10*r),(.36*r,.0),(.30*r,-.10*r),(.22*r,-.14*r),(.0001,-.15*r)],eb,up,60),ST); g=np.random.default_rng(3); tl=[]
        for i_ in range(4): a_=i_*np.pi/2+W*3; rt=eb-up*r*.12+(F[:,0]*np.cos(a_)+F[:,2]*np.sin(a_))*r*.14; t=np.linspace(0,1,130); ph=a_; am=.19*np.minimum(1,t*4)*r; tl.append(tube(rt-np.outer(t*1.75*r,up)+np.outer(am*np.cos(t*13+ph),F[:,0])+np.outer(am*np.sin(t*13+ph),F[:,2])-np.outer(t*t*.35*r,F[:,0]),r*.042*(1-.45*t),9))
        put(join(tl),ST)
        if level==1: slits(B,MOOD['boss'],lids,y=.05,col='#8dff2a')
        else:
            grin(B,m,op,fire='#57ff1e')
            for s_ in (-1,1): eye(B,s_*.395,.205,.285 if level==2 else .305,m,s_,lids,glow='#f2ffc4',iris='#37c800',skin=REDP)
            if level==3: [brow(B,s_*.395,.205,.305,s_,m['slant'],-.10) for s_ in (-1,1)]; arm(B,1.42,-.25,(.50,.55,.45),(.42,-.15,.1)); arm(B,-1.42,-.25,(-.55,-.22,.45),(-.25,-.25,.1))
        if level>=2: fuse_=B.at(0,0)[0]; p=c+up*r*(top+.99); put(lathe([(.20*r,-.03*r),(.20*r,.05*r),(.13*r,.07*r),(.13*r,.17*r),(.0001,.20*r)],p,up,40),ST); put(lathe([(.10*r,.18*r),(.09*r,.26*r),(.0001,.29*r)],p,up,30),RED,emit=rgb('#7dff2a',2.4+1.2*np.sin(W*4)))
        return 33,(.02,-.16,0)
    if kind=='spring':
        hd=A([.98,.70,.45])+A([.10*np.sin(W*2),.06*np.sin(W*2+1),0]); r=.66; n=900; t=np.linspace(0,1,n); a0=A([-1.55,-.80,0]); ax=nrm(hd-a0-A([0,.1,0])); L_=np.linalg.norm(hd-a0)-r*.55; u=nrm(np.cross(ax,[0,0,1])); w=np.cross(ax,u); k=5.0; sq=t+.035*np.sin(W*2-t*9)*np.sin(np.pi*t); am=(.36-.05*t)*np.minimum(1,t*9+.35); P=a0+np.outer(sq*L_,ax)+np.outer(am*np.cos(t*k*2*np.pi),u)+np.outer(am*np.sin(t*k*2*np.pi),w)+np.outer(np.sin(np.pi*t)*.16*np.sin(W*2+.6),u); v,f=tube(P,.135,40); se=np.abs(((t*38)%1)-.5); se=np.r_[np.repeat(se,40),1,1]; g=ss(.02,.10,se); n_=normals(v,f); st=ss(-.1,.1,np.sin(np.r_[np.repeat(t,40),0,1]*38*np.pi)); col=paint(v*1.5,2,1-ss(.05,.25,se))*st[:,None]+lin(INKY)*(1-st)[:,None]; put((v-n_*(.014*(1-g))[:,None],f),PT,col)
        d=nrm(P[0]-P[14]); put(lathe([(.14,-.03),(.17,.0),(.17,.07),(.14,.09)],P[0],d),DK); V,F_=lathe([(.145*(1-h)**.9+.0006,.11+.52*h) for h in np.linspace(0,1,70)],P[0],d,110); u2=nrm(np.cross(d,[.21,1,.3])); w2=np.cross(u2,d); q=V-P[0]; an=np.arctan2(q@w2,q@u2); h=q@d; rr=q-np.outer(h,d); put((P[0]+np.outer(h,d)+rr*(1-.24*ss(.1,.9,np.sin(an*2+h*22+W*6)))[:,None],F_),ST)
        F=turned(-.22+.10*np.sin(W*2),.02,.16*np.sin(W*2)); B=bomb(hd,r,F,7,level,'mad' if level>1 else 'mad',T,lids,op*(1+.12*np.sin(W*4)),horns=False,lv=7); p,nn=B.at(.12,1.18,.98); put(lathe([(.40*r,-.10*r),(.44*r,.0),(.44*r,.09*r),(.36*r,.12*r)],p,nn,64),DK); V,F_=lathe([(.36*r*(1-h)**.85+.0006,.12*r+.95*r*h) for h in np.linspace(0,1,80)],p,nn,120); u2=nrm(np.cross(nn,[.21,1,.3])); w2=np.cross(u2,nn); q=V-p; an=np.arctan2(q@w2,q@u2); h=q@nn; rr=q-np.outer(h,nn); put((p+np.outer(h,nn)+rr*(1-.24*ss(.1,.9,np.sin(an*2+h*15+W*6)))[:,None],F_),ST)
        for s_ in (-1,1):
            p,nn=B.at(s_*1.5,.05,.96); put(lathe([(.20*r,0),(.20*r,.10*r),(.13*r,.13*r),(.0001,.14*r)],p,nn,40),ST)
        if level==3: arm(B,1.35,-.45,(.50,.30,.55),(.45,-.2,.1)); arm(B,-1.35,-.45,(-.62,-.05,.50),(-.25,-.30,.1))
        return 34,(-.10,.42,0)
def light(): studio('#2c4a7c','#060913',('#fff4e4',19.),('#ffdca0',24.),('#7fc0ff',20.),.70,1.3)
if __name__=='__main__':
    kind,level=sys.argv[1],int(sys.argv[2]); SZ=sys.argv[3]; SZ=tuple(map(int,SZ.split('x'))) if 'x' in SZ else int(SZ); SP=int(sys.argv[4]); out=sys.argv[5] if len(sys.argv)>5 else f'f/v-{kind}{level}'; T=float(sys.argv[6]) if len(sys.argv)>6 else .0
    W=2*np.pi*T; bl=1.-.97*(np.exp(-((T-.62)/.022)**2)+np.exp(-((T-.72)/.022)**2)) if len(sys.argv)>6 else 1.; op=.50+.62*ss(.16,.30,T)*(1-ss(.80,.95,T))+.07*np.sin(W*9)*ss(.2,.3,T)*(1-ss(.72,.85,T)) if len(sys.argv)>6 else 1.; light(); fov,at=scene(kind,level,T,0.,bl,op); 
    flush(); im=shoot(out,SZ,SP,10,fov=fov,cam=(at[0],at[1]+.25,6.2),at=at); develop(im,out+'.png',1.1)

    from PIL import Image; d=im[...,-1]; a=np.clip((9.5-d)/.6,0,1); q=Image.open(out+'.png').convert('RGB'); q.putalpha(Image.fromarray((a*255).astype('u1'))); q.save(out+'-a.png')
