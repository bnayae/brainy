"""hair that is made of separate locks: curls, waves and dreadlocks. every lock is a volume with an outline, and wears a painted strip"""
from head import *; import core,head
NS=10
class Strips: kinds={}
def strips(out,ramps,seed=8,knots=0.,light=1.28,shine=None,dark=(.64,.64,.64),fine=1.):
    """the picture that the locks wear: ten strips from root to tip. ramps: name -> (how many strips, four colours from root to tip). knots: how deep the rings of a dreadlock are. fine: how strong the thin strands are, low for broad soft locks. dark: what the shaded side of a lock is multiplied by, so that orange goes to red and not to olive. shine: (where along the lock, how long, colour, strength), the jagged band of light on smooth hair"""
    from PIL import Image; W=1400; sw=W/NS; rng=np.random.default_rng(seed); b=0; a=np.zeros((W,W,3)); y=np.linspace(0,1,W); Strips.kinds={}
    for k,(n,_) in ramps.items(): Strips.kinds[k]=(b,n); b+=n
    def col(kind,t): r=ramps[kind][1]; x=t*3; j=min(int(x),2); return hexc(r[j])*(1-(x-j))+hexc(r[j+1])*(x-j)
    first=next(iter(ramps))
    for s in range(NS):
        kind=next((k for k,(b,n) in Strips.kinds.items() if b<=s<b+n),first); x0,x1=int(s*sw),int((s+1)*sw); g=np.linspace(0,1,x1-x0); c=np.array([col(kind,t) for t in y])[:,None].repeat(len(g),1)
        ph=rng.uniform(0,6,4); wob=.045*np.sin(y*9+ph[0])+.03*np.sin(y*23+ph[1]); sh=(g[None]>(.60+wob)[:,None]).astype(float); c=c*(1-(1-np.array(dark))*sh[...,None])      # the hard shade along one side
        for k,(ce,wd,al) in enumerate(((.30,.075,.55),(.16,.03,.35),(.46,.022,.3))):                # strands that catch light, broken
            br=np.clip(np.sin(y*(7+3*k)+ph[2]+k*2)*1.6+.35,0,1); m=np.clip(1-np.abs(g[None]-(ce+wob*1.3)[:,None])/(wd*(.4+.6*br))[:,None],0,1)**.6*br[:,None]*al*fine; c=c+(np.array([col(kind,min(1,t*.55+.52)) for t in y])[:,None]*light-c)*m[...,None]
        for ce in(.72,.86): c=c*(1-.35*fine*(np.abs(g[None]-(ce+wob)[:,None])<.012)[...,None])
        if knots:                                     # rings that don't go all the way around
            t=0.
            while t<1: t+=rng.uniform(.018,.036); a0=rng.uniform(-.1,.5); a1=a0+rng.uniform(.35,.8); yy=t+.010*np.sin(g*3.1); m=(np.abs(y[:,None]-yy[None])<.0024)&((g>a0)&(g<a1))[None]; hi=(np.abs(y[:,None]-yy[None]-.007)<.004)&((g>a0+.05)&(g<min(a1,.55)))[None]; c=np.where(m[...,None],c*(1-knots),c); c=np.where(hi[...,None],c*(1+knots*.35),c)
        if shine:
            u0,ln,sc,al=shine; z=np.abs(np.mod(g*rng.uniform(2.6,3.8)+rng.uniform(),1)*2-1); up=u0+rng.uniform(-.02,.02)-ln*(.15+.55*z)*rng.uniform(.7,1.2); dn=u0+ln*(.10+.45*(1-z)); m=np.clip((y[:,None]-up[None])/.006,0,1)*np.clip((dn[None]-y[:,None])/.006,0,1)*np.clip(np.minimum(g/.10,(.62-g)/.10),0,1)[None]; c=c+(hexc(sc)-c)*(m*al)[...,None]
        a[:,x0:x1]=c
    Image.fromarray((np.clip(np.stack([GF(a[...,k],1.1) for k in range(3)],-1),0,1)*255+.5).astype(np.uint8)).save(out+'/paint-hair.png')
def wear(kind,seed,u0=.02,u1=.98): b,n=Strips.kinds[kind]; s=b+int(seed*97)%n; f=1 if int(seed*31)%2 else 0; return lambda u,g:np.stack([(s+.05+.90*(g if f else 1-np.asarray(g)))*1400/NS,(u0+(u1-u0)*np.asarray(u))*1400],1)
def even(Q,n,p=1.): L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; return np.stack([np.interp(L[-1]*np.linspace(0,1,n)**p,L,Q[:,i]) for i in range(3)],1)
def curl(P,w,hook=0,rho=26,side=None,kind='dark',seed=.3,n=16,k=5,a=.22,turn=230,shade=1.,flat=.5,outline=True,tip=0.):
    """a lock through points of space, that may end in a hook. hook: 1 or -1 which way it winds, side: the axis it winds around"""
    P=np.asarray(P,float); Q=cr_(P,70)
    if hook:
        d=nz(Q[-1]-Q[-3]); ax_=nz(np.asarray(side,float)); ax_=nz(ax_-d*(ax_@d)); nn=np.cross(ax_,d)*hook; m=14; an=np.radians(np.linspace(0,turn,m+1)[1:]); r=rho*np.linspace(1,.52,m); H=[Q[-1]]; dr=np.radians(turn/m)
        for i in range(m): dd=d*np.cos(an[i]-dr/2)+nn*np.sin(an[i]-dr/2); H.append(H[-1]+dd*r[i]*dr)
        Q=np.r_[Q,np.array(H[1:])]
    Q=even(Q,n,.68 if hook else .9); up=nz(Q-np.array([0,-120,Hs.ZC])); u=np.linspace(0,1,n); W=w*np.where(u<a,.72+.28*sm(u/a),np.maximum(tip,1-np.clip((u-a)/(1-a),0,1)**1.9))+1.6
    horn(Q,W,up,wear(kind,seed),seed,flat,k,shade=shade,outline=outline)
def dread(P,w,kind='dark',seed=.3,n=20,k=6,shade=1.,flat=.86,root=.8,up=None,outline=True,u0=.02,bump=.05):
    """a dreadlock: as thick all the way, a little uneven, with a blunt round end"""
    Q=even(cr_(np.asarray(P,float),70),n); L=np.linalg.norm(np.diff(Q,axis=0),axis=1).sum(); u=np.linspace(0,1,n); t=(1-u)*L/(w*.55); W=w*(root+(1-root)*sm(u/.2))*(1+bump*np.sin(u*L/w*2.1+seed*40))*np.sqrt(np.clip(1-(1-np.clip(t,0,1))**2,.10,1)); up=nz(Q-np.array([0,-120,Hs.ZC])) if up is None else up; horn(Q,W,up,wear(kind,seed,u0,min(.98,u0+L/1500)),seed,flat,k,shade=shade,outline=outline)

def lap(P,w,kind='mid',seed=.3,n=18,k=6,flat=.30,a=.34,root=.55,up=None,tip=2.1,**kw):
    """a flat smooth lock, wide in the middle and sharp at its end"""
    Q=even(cr_(np.asarray(P,float),70),n); u=np.linspace(0,1,n); W=w*np.where(u<a,root+(1-root)*sm(u/a),1-np.clip((u-a)/(1-a),0,1)**tip)+1.4; up=nz(Q-np.array([0,-120,Hs.ZC])) if up is None else up; horn(Q,W,up,wear(kind,seed),seed,flat,k,**kw)
