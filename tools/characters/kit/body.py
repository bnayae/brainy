"""the body: the drawing's pose is solved on the shared skeleton, and every part is made at rest from what was read off the drawing"""
from core import *; import core,head
_D=os.path.dirname(os.path.abspath(__file__)); _HANDS=np.load(_D+'/hands.npz')        # only the hands come from outside: MakeHuman, CC0
BASE=json.load(open(_D+'/skeleton.json'))                                              # the skeleton that all characters share
BN=[b['n'] for b in BASE]; bi={n:i for i,n in enumerate(BN)}; PAR={b['n']:(BN[b['p']] if b['p']>=0 else None) for b in BASE}
unp=lambda p,d:np.stack([(np.asarray(p,float)[...,0]-C.CX)*(C.DD-d)/C.DD,-(np.asarray(p,float)[...,1]-C.HZ)*(C.DD-d)/C.DD,np.broadcast_to(np.asarray(d,float),np.shape(np.asarray(p)[...,0]))],-1)
prj=lambda P:np.stack([C.CX+P[...,0]*C.DD/(C.DD-P[...,2]),C.HZ-P[...,1]*C.DD/(C.DD-P[...,2])],-1)
at={}; R={}; PJ={}; PARTS=[]; OTH={'Left':'Right','Right':'Left'}
def reach(p,j,l):
    """the point on the sight line through j that is l away from p, the nearest to j"""
    e=np.array([0,0,C.DD]); d=nz(j-e); b=(e-p)@d; c=(e-p)@(e-p)-l*l; q=b*b-c; t0=np.linalg.norm(j-e); t=[-b-np.sqrt(q),-b+np.sqrt(q)] if q>0 else [-b]
    if q<0: print('   too far by %.0f px'%(np.sqrt(-q)))
    return e+d*min(t,key=lambda x:abs(x-t0))
NECK=.47      # how much of a neck there is between the collar and the chin. look.py measures it
def rig(J,yaw,prop={},feet={},twist=None,headdepth=None):
    """J: joint -> (x,y,depth) in the drawing. prop: size against the decoder: torso, arm, fore, leg, shin, shoulder, hip, neck, hand"""
    global HO,HOb,HR,ANK; pr=dict(torso=1,arm=1,fore=1,leg=1,shin=1,shoulder=1,hip=1,neck=1,hand=1); pr.update(prop); o={b['n']:np.array(b['at'])/C.S for b in BASE}; gr=lambda a,b:o[b]-o[a]; C.prop=pr
    ANK=o['LeftFoot'][1]; at['LeftFoot']=np.array([o['LeftUpLeg'][0]*pr['hip'],ANK,0]); hy=ANK+pr['shin']*(o['LeftLeg'][1]-ANK)+pr['leg']*(o['LeftUpLeg'][1]-o['LeftLeg'][1])
    at['Hips']=np.array([0,hy+gr('LeftUpLeg','Hips')[1],0])
    for a,b in(('Hips','Spine'),('Spine','Spine1'),('Spine1','Spine2'),('Spine2','Neck')): at[b]=at[a]+gr(a,b)*pr['torso']
    at['Head']=at['Neck']+gr('Neck','Head')*pr['neck']*NECK
    for s,g in(('Left',1),('Right',-1)):
        for n in('Shoulder','Arm'): d=gr('Neck',s+n).copy(); d[0]*=pr['shoulder']; at[s+n]=at['Neck']+d
        at[s+'ForeArm']=at[s+'Arm']+gr(s+'Arm',s+'ForeArm')*pr['arm']; at[s+'Hand']=at[s+'ForeArm']+gr(s+'ForeArm',s+'Hand')*pr['fore']; at[s+'Elbow1']=at[s+'Elbow2']=at[s+'ForeArm']
        x=o[s+'UpLeg'][0]*pr['hip']; at[s+'UpLeg']=np.array([x,hy,0]); at[s+'Leg']=np.array([x,ANK+pr['shin']*(o['LeftLeg'][1]-ANK),0]); at[s+'Foot']=np.array([x,ANK,0]); at[s+'Knee']=at[s+'Leg']; at[s+'ToeBase']=at[s+'Foot']+gr(s+'Foot',s+'ToeBase')
        for n in BN:
            if n.startswith(s+'Hand') and n!=s+'Hand': at[n]=at[s+'Hand']+gr(s+'Hand',n)*pr['hand']
    HR=np.stack([fromimg([1.,0],0.)-fromimg([0.,0],0.),fromimg([0.,0],0.)-fromimg([0.,1],0.),core.RV]); hj=np.array([0,-330.,-235.]); HOb=at['Head']-hj/C.k
    for n in BN:
        if n.startswith('hair'): at[n]=at['Head']+(o[n]-o['Head'])
    J={k:unp(v[:2],v[2]) for k,v in J.items()}; Lg=lambda a,b:np.linalg.norm(at[a]-at[b]); Rb=rot([0,1,0],np.radians(yaw))
    J['Neck']=reach(J['Hips'],J['Neck'],Lg('Hips','Neck')) if 'Spine1' not in J else J['Neck']; sp=['Hips','Spine','Spine1','Spine2','Neck']; h=[at[n][1]-at['Hips'][1] for n in sp]
    cur='Spine1' in J
    if cur: K=np.array([J['Hips'],J['Spine1'],J['Neck']]); pts=cr_(K,60); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; L*=h[-1]/L[-1]
    for i in(1,2,3): J[sp[i]]=np.array([np.interp(h[i],L,pts[:,k]) for k in range(3)]) if cur else J['Hips']+(J['Neck']-J['Hips'])*h[i]/h[-1]
    for i,(a,b) in enumerate(zip(sp[:-1],sp[1:])): Y=Rb if not twist else rot([0,1,0],np.radians(yaw+twist*i/3)); R[a]=align(Y@np.array([0,1.,0]),J[b]-J[a])@Y
    PJ['Hips']=J['Hips']
    for a,b in zip(sp[:-1],sp[1:]): PJ[b]=PJ[a]+R[a]@(at[b]-at[a])
    hx=np.array([C.crop[0]+C.U0/C.k,C.crop[1]+C.V0/C.k]); best=None
    for d in np.linspace(-400,900,1301):
        e=abs(np.linalg.norm(unp(hx,d)+HR@hj/C.k-PJ['Neck'])-Lg('Neck','Head'))+(.02*abs(d-headdepth) if headdepth is not None else .002*abs(d-PJ['Neck'][2]))
        if best is None or e<best[0]: best=(e,d)
    HO=unp(hx,best[1]); print('head depth',best[1],'gap',round(best[0],1)); R['Head']=HR; PJ['Head']=HO+HR@hj/C.k; R['Neck']=align(R['Spine2']@(at['Head']-at['Neck']),PJ['Head']-PJ['Neck'])@R['Spine2']; UPN[:]=R['Neck'].T@(PJ['Head']-PJ['Neck'])-(at['Head']-at['Neck'])      # a drawn neck is stretched; at rest it has its own length
    for s in OTH:
        R[s+'Shoulder']=R['Spine2']; PJ[s+'Shoulder']=PJ['Spine2']+R['Spine2']@(at[s+'Shoulder']-at['Spine2']); sh=PJ['Spine2']+R['Spine2']@(at[s+'Arm']-at['Spine2'])
        if s+'Arm' in J: q=reach(PJ[s+'Shoulder'],J[s+'Arm'],Lg(s+'Shoulder',s+'Arm')); R[s+'Shoulder']=align(R['Spine2']@(at[s+'Arm']-at[s+'Shoulder']),q-PJ[s+'Shoulder'])@R['Spine2']; sh=q
        PJ[s+'Arm']=sh; J[s+'ForeArm']=reach(sh,J[s+'ForeArm'],Lg(s+'Arm',s+'ForeArm')); J[s+'Hand']=reach(J[s+'ForeArm'],J[s+'Hand'],Lg(s+'ForeArm',s+'Hand')); PJ[s+'UpLeg']=PJ['Hips']+R['Hips']@(at[s+'UpLeg']-at['Hips']); J[s+'Leg']=reach(PJ[s+'UpLeg'],J[s+'Leg'],Lg(s+'UpLeg',s+'Leg')); J[s+'Foot']=reach(J[s+'Leg'],J[s+'Foot'],Lg(s+'Leg',s+'Foot'))
        for p,a,b in((s+'Shoulder','Arm','ForeArm'),(s+'Arm','ForeArm','Hand'),('Hips','UpLeg','Leg'),(s+'UpLeg','Leg','Foot')): P_=R[p]; R[s+a]=align(P_@(at[s+b]-at[s+a]),J[s+b]-(PJ[s+a] if s+a in PJ else J[s+a]))@P_; PJ[s+b]=J[s+b]
        for i in(1,2): R[s+'Elbow%d'%i]=R[s+'Arm']@slerp(R[s+'Arm'].T@R[s+'ForeArm'],i/3); PJ[s+'Elbow%d'%i]=PJ[s+'ForeArm']
        R[s+'Knee']=R[s+'UpLeg']@slerp(R[s+'UpLeg'].T@R[s+'Leg'],.5); PJ[s+'Knee']=PJ[s+'Leg']; f=feet.get(s); R[s+'Foot']=R[s+'Leg'] if f is None else frame(f[0],f[1]); R[s+'ToeBase']=R[s+'Foot']; R[s+'Hand']=R[s+'ForeArm']
    fk()
    for k in('Neck','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftLeg','RightLeg','LeftFoot','RightFoot'): print('  ',k,prj(PJ[k]).round(),'depth',round(PJ[k][2]))
def frame(z,y):
    """a turned foot: where the toes point, and what is up"""
    z=nz(np.asarray(z,float)); y=np.asarray(y,float); y=nz(y-z*(y@z)); return np.stack([np.cross(y,z),y,z],1)
UPN=np.zeros(3)
def fk():
    global MR,MT
    for n in BN:
        p=PAR[n]
        if n not in R: R[n]=R[p]
        if p: PJ[n]=PJ[p]+R[p]@(at[n]-at[p]+(UPN if n=='Head' else 0))
    MR=np.array([R[n] for n in BN]); MT=np.array([PJ[n]-R[n]@at[n] for n in BN])
def pose(P,W): return np.einsum('nb,bij,nj->ni',W,MR,P)+W@MT
def skin(P,W): A=np.einsum('nb,bij->nij',W,MR); return np.linalg.solve(A,(P-W@MT)[...,None])[...,0]
def wt(n,**k):
    W=np.zeros((n,len(BN)))
    for b,v in k.items(): W[:,bi[b]]=v
    return W
def chain(t,keys):
    W=np.zeros((len(t),len(BN))); T=[k[0] for k in keys]
    for i,(_,b) in enumerate(keys): W[:,bi[b]]+=np.interp(t,T,[1. if j==i else 0. for j in range(len(T))])
    return W
def swapW(W):
    o=np.zeros_like(W)
    for b,i in bi.items(): o[:,bi[b.replace('Left','#').replace('Right','Left').replace('#','Right')]]=W[:,i]
    return o
def put(name,mat,V,F,W,C_=(1,1,1,1),A=None,T=None,o=0,N=None,mo=None,posed=False,mirror=False):
    """V at rest (or as it stands in the drawing, with posed)"""
    W=np.asarray(W,float); W=W/W.sum(1,keepdims=True); V=skin(V,W) if posed else np.asarray(V,float); F=tri(F); n=len(V); C_=np.asarray(C_,float); C_=np.r_[C_,1.] if C_.shape==(3,) else C_
    q=dict(name=name,m=mat,v=V,f=F,n=vn(V,F) if N is None else N,c=np.array(np.broadcast_to(C_,(n,4))),a=(np.ones if mat=='cloth' else np.zeros)((n,4)) if A is None else np.array(np.broadcast_to(np.asarray(A,float),(n,4))),t=np.zeros((n,5)) if T is None else T[:,:5],w=W,o=o,mo=mo); PARTS.append(q)
    if mirror: PARTS.append(mirrored(q))
    return q
def mirrored(q): return dict(q,name=q['name']+'~',v=q['v']*[-1,1,1],n=q['n']*[-1,1,1],f=q['f'][:,::-1],w=swapW(q['w']))
# ------------------------------------------------------------ the atlas: the colours of the drawing, part by part
SKY=None; K=1.; AW=1024; atlas=np.zeros((AW,AW,3)); shelf=[0,0,0]
def atlas_size(w,k): global AW,K,atlas; AW,K=w,k; atlas=np.zeros((w,w,3))
def box(P,g=6): P=np.array(P,float).reshape(-1,2); return tuple(int(v) for v in(*(P.min(0)-g),*(P.max(0)+g)))
def place(r):
    h,w=r.shape[:2]
    global SKY
    if SKY is None or len(SKY)!=AW: SKY=np.zeros(AW,int)
    best=min(((SKY[x:x+w].max(),x) for x in range(0,AW-w+1,4))); y,x=best; assert y+h<=AW,f'atlas full: {w}x{h} at {y}'; atlas[y:y+h,x:x+w]=r; SKY[x:x+w]=y+h; shelf[1]=int(SKY.max()); return x,y
def paint(poly,holes=(),lines=(),lw=6,er=2.,rg=6,soft=0,keep=None,scale=1.,gain=(1,1,1),dark=.55,light=1.45,bx=None):
    """the drawing's colours inside poly, spread past its edges. holes: what lies in front. rg: how wide the ring is where outline ink is looked for"""
    poly=np.asarray(poly,float); b=bx or box(poly); k_=K*scale; w,h=int((b[2]-b[0])*k_),int((b[3]-b[1])*k_); c=np.asarray(C.PIC.crop(b).resize((w,h),Image.LANCZOS)).astype(float)/255; M=rast([poly],(h,w),sc=k_,off=b); k=ER(M,iterations=max(1,int(er*k_))); L=c.mean(-1); md=np.median(L[M]); ring=k&~ER(M,iterations=max(1,int(rg*k_))); k&=~(DI(ring&((L<md*dark)|(L>md*light)),iterations=2)&ring)
    if len(holes): k&=~DI(rast(holes,(h,w),sc=k_,off=b),iterations=max(1,int(2.5*k_)))
    if len(lines): k&=~rast([],(h,w),lines,lw,k_,b)
    if keep is not None: k&=keep(c)
    r=fillout(c,k); s=np.stack([GF(r[...,i],3) for i in range(3)],-1); a=GF(k.astype(float),1.2)[...,None]; r=r*a+s*(1-a)
    if soft: r=np.stack([GF(r[...,i],soft*k_) for i in range(3)],-1)
    x,y=place(np.clip(r*np.array(gain),0,1)); return (x,y,b,k_)
def swatch(col,s=8): x,y=place(np.ones((s,s,3))*(hexc(col) if isinstance(col,str) else np.array(col))); return (x,y,(0,0,s,s),1.)
def uv(p,A): x,y,b,k=A; p=np.asarray(p,float); return np.stack([(x+(np.clip(p[...,0],b[0]+1.2/k,b[2]-1.2/k)-b[0])*k)/AW,(y+(np.clip(p[...,1],b[1]+1.2/k,b[3]-1.2/k)-b[1])*k)/AW],-1)
def flat(A,n): x,y,b,k=A; q=np.array([(x+(b[2]-b[0])*k/2)/AW,(y+(b[3]-b[1])*k/2)/AW]); return np.tile(np.r_[q,q,1.],(n,1))
def ax(P,n,k=None): P=np.asarray(P,float); k=np.linspace(0,1,len(P)) if k is None else np.asarray(k,float); return PI(k,P)(np.linspace(k[0],k[-1],n))
def _two(uvF,uvB,f): return np.concatenate([uvF,uvB,f[...,None]],-1).reshape(-1,5)
# ------------------------------------------------------------ sleeves and trouser legs
KEYS=dict(arm=lambda s:[(-.12,'Spine2'),(.02,s+'Shoulder'),(.16,s+'Arm'),(.76,s+'Arm'),(.92,s+'Elbow1'),(1.08,s+'Elbow2'),(1.24,s+'ForeArm'),(1.86,s+'ForeArm'),(2.05,s+'Hand')],leg=lambda s:[(-.12,'Hips'),(.13,s+'UpLeg'),(.86,s+'UpLeg'),(1.0,s+'Knee'),(1.14,s+'Leg'),(9,s+'Leg')])
def limb(name,s,kind,rows,A,B_=None,ts=None,ratio=.9,n=36,m=22,mat='cloth',mirror=False,only=None,off=1.,width=1.,spread=.62,pw=2.,cuff=None,C_=(1,1,1,1),keys=None,hug=None,mo=None,depth=None,prows=None,add=True):
    """rows: pairs of picture points on the two outlines from the body to the end. every row becomes a ring around the bone at the same share of its length, so bends in the drawing straighten out.
    ts: share for each row: 0 the shoulder or hip, 1 the elbow or knee, 2 the wrist or ankle. hug: how far a ring's middle may leave the bone, against its width. cuff: colour of the dark mouth"""
    b3=[s+x for x in(('Arm','ForeArm','Hand') if kind=='arm' else('UpLeg','Leg','Foot'))]; L3=np.array([PJ[b] for b in b3]); L2=prj(L3); r=np.array(rows,float); mid=r.mean(1)
    def share(q):
        best=None
        for i in(0,1):
            d=L2[i+1]-L2[i]; t=((q-L2[i])@d)/(d@d); t=np.clip(t,-.3 if i==0 else 0,1 if i==0 else 1.3); e=np.linalg.norm(L2[i]+d*t-q)
            if best is None or e<best[0]: best=(e,i+t)
        return best[1]
    T=np.array([share(q) for q in mid]) if ts is None else np.asarray(ts,float); T=np.maximum.accumulate(T+np.arange(len(T))*1e-4); kk=np.linspace(0,1,len(r)); a,b,t=ax(r[:,0],n),ax(r[:,1],n),ax(T,n); rt=np.interp(np.linspace(0,1,n),np.linspace(0,1,np.size(ratio)),np.atleast_1d(ratio)); P2=[]; cen=[]; E1=[]; E2=[]; Hh=[]
    rj=np.array([at[x] for x in b3]); x0,x1=nz(rj[1]-rj[0]),nz(rj[2]-rj[1])
    for i in range(n):
        tt=t[i]; k=min(1,max(0,int(np.floor(tt)))); fr=tt-k; j3=L3[k]+(L3[k+1]-L3[k])*fr; j2=prj(j3); bl=sm((tt-.72)/.56); Rt=R[b3[0]]@slerp(R[b3[0]].T@R[b3[1]],bl); axr=nz(x0*(1-bl)+x1*bl); u=nz(b[i]-a[i]); uw=np.array([u[0],-u[1],0.]); sc=(C.DD-(j3[2] if depth is None else depth))/C.DD; h=np.linalg.norm(b[i]-a[i])/2*sc*width; e=Rt.T@uw; e=nz(e-axr*(e@axr)); e2=np.cross(axr,e); e2*=np.sign(e2@(Rt.T@np.array([0,0,1.]))+1e-9); o=((a[i]+b[i])/2-j2)@u*sc*off
        if hug is not None: o=np.clip(o,-h*hug,h*hug)
        cen.append(rj[k]+(rj[k+1]-rj[k])*fr+0*e*o); E1.append(e); E2.append(e2); Hh.append((h,o))
    E1,E2=[nz(GF(np.array(q),(1.5,0),mode='nearest')) for q in(E1,E2)]; cen=GF(np.array(cen),(1.2,0),mode='nearest'); Hh=np.array(Hh); cen=cen+E1*Hh[:,1:]; ph=np.linspace(0,2*np.pi,m,endpoint=False); c,sn=np.cos(ph),np.sin(ph); ee=2/pw; cq,sq=np.sign(c)*np.abs(c)**ee,np.sign(sn)*np.abs(sn)**ee
    P=cen[:,None]+E1[:,None]*(-cq[None]*Hh[:,:1])[...,None]+E2[:,None]*(sq[None]*Hh[:,:1]*rt[:,None])[...,None]; F=outward(P.reshape(-1,3),quads(n,m),np.repeat(cen,m,0)); q=np.where(ph>np.pi,2*np.pi-ph,ph); tp=(1-np.cos(q))/2; tc=tp+(q/np.pi-tp)*spread; pr_=np.array(rows if prows is None else prows,float); pa,pb=[np.array([np.interp(np.linspace(0,1,n),np.linspace(0,1,len(pr_)),pr_[:,z,i]) for i in(0,1)]).T for z in(0,1)] if prows is not None else (a,b); p2=pa[:,None]+(pb-pa)[:,None]*tc[None,:,None]; f=np.broadcast_to(sm((sn[None]+.12)/.24),(n,m)); W=np.repeat(chain(t,(keys or KEYS[kind](s))),m,0); T5=_two(uv(p2,A),uv(p2,B_ or A),f); V=P.reshape(-1,3)
    if cuff is not None:       # the cloth turns in, and the inside is dark
        e=P[-1]; cc=e.mean(0); d=nz(cen[-1]-cen[-3]); V=np.r_[V,cc+(e-cc)*.93+d*.6,cc+(e-cc)*.90-d*Hh[-1,0]*.25]; F=F+[[n*m-m+k*m+j,n*m+k*m+j,n*m+k*m+(j+1)%m,n*m-m+k*m+(j+1)%m][::1 if F[0]==quads(n,m)[0] else -1] for k in(0,1) for j in range(m)]; W=np.r_[W,W[-m:],W[-m:]]; T5=np.r_[T5,T5[-m:],T5[-m:]]; V2=np.r_[cc+(e-cc)*.90-d*Hh[-1,0]*.1,cc+(e-cc)*.84-d*Hh[-1,0]*.8,(cc-d*Hh[-1,0]*.85)[None]]; F2=[[j,m+j,m+(j+1)%m,(j+1)%m] for j in range(m)]+[[m+j,2*m,m+(j+1)%m] for j in range(m)]; put(name+'_in','plain',V2,F2,np.repeat(W[-1:],2*m+1,0),(*cuff,1.),mirror=mirror)
    o=put(name,mat,V,F,W,C_,T=T5,mirror=mirror,mo=mo); o['only']=only; o['cen']=cen; o['m_']=m; return o
# ------------------------------------------------------------ what goes around the body
SPK=[('Hips',.0),('Spine',.0),('Spine1',0.),('Spine2',0.)]
def spine_at(q2=None,h=None):
    pass
def torsoW(V,arm=.45,ax0=.62):
    y=V[:,1]; Y=[at[k][1] for k in('Hips','Spine','Spine1','Spine2')]; g=Y[3]-Y[2]; h=[Y[0]+.12*g,(Y[1]+Y[2])/2-.12*g,(Y[2]+Y[3])/2,Y[3]+.2*g]; W=np.zeros((len(y),len(BN)))
    for i,b in enumerate(('Hips','Spine','Spine1','Spine2')): W[:,bi[b]]=np.interp(y,h,[1. if j==i else 0. for j in range(4)])
    for s,q in(('Left',1),('Right',-1)): xa=abs(at['LeftArm'][0]); k=arm*sm((q*V[:,0]-xa*ax0)/(xa*.42))*sm((y-Y[3]-.12*g)/(.35*g)); W*=(1-k)[:,None]; W[:,bi[s+'Shoulder']]+=k*.5; W[:,bi[s+'Arm']]+=k*.5
    return W
def wrap(name,rows,A,B_,ratio=.62,hs=None,open_=None,n=40,m=40,mat='cloth',pw=2.2,W=None,weights=torsoW,spread=.62,lining=None,front_off=0.,C_=(1,1,1,1),ink=True,grow=0.,only=None,drop=None,sag=0.,skirt=None,holes=None):
    """a garment around the body. rows: pairs of outline points in the picture, from the neck down. hs: height of each row at rest (from the hips up, in px), found along the spine if not given.
    ratio: depth against width. open_: for an open jacket, the pair of edge points of each row. lining: colour of the inside"""
    sp=['Hips','Spine','Spine1','Spine2','Neck']; L3=np.array([PJ[k] for k in sp]); hR=np.array([at[k][1] for k in sp]); L3=np.r_[[L3[0]-(L3[1]-L3[0])*4],L3,[L3[-1]+(L3[-1]-L3[-2])]]; hR=np.r_[hR[0]-(hR[1]-hR[0])*4,hR,2*hR[-1]-hR[-2]]; L2=prj(L3); r=np.array(rows,float); mid=r.mean(1)
    if hs is None:
        g=np.linspace(0,len(L2)-1,900); i=np.minimum(g.astype(int),len(L2)-2); f=(g-i)[:,None]; line=L2[i]*(1-f)+L2[i+1]*f; hh=hR[i]*(1-f[:,0])+hR[i+1]*f[:,0]; hs=[hh[np.argmin(np.linalg.norm(line-q,axis=1))]-at['Hips'][1] for q in mid]
    hs=np.minimum.accumulate(np.asarray(hs,float)-np.arange(len(r))*1e-3)+at['Hips'][1]; a,b,h=ax(r[:,0],n),ax(r[:,1],n),ax(hs,n); rt=np.interp(np.linspace(0,1,n),np.linspace(0,1,np.size(ratio)),np.atleast_1d(ratio)); O=None if open_ is None else (ax(np.array(open_,float)[:,0],n),ax(np.array(open_,float)[:,1],n)); V=np.zeros((n,m,3)); Q=np.zeros((n,m,2)); fr=np.zeros((n,m)); cen=np.zeros((n,3)); ks=['Hips','Spine','Spine1','Spine2']; Y=[at[k][1] for k in ks]
    for i in range(n):
        y=h[i]; j3=np.array([np.interp(y,hR,L3[:,k]) for k in range(3)]); k=int(np.clip(np.searchsorted(Y,y)-1,0,3)); Rt=R[ks[k]] if k==3 else R[ks[k]]@slerp(R[ks[k]].T@R[ks[k+1]],sm((y-Y[k])/(Y[k+1]-Y[k])));  u=nz(b[i]-a[i]); uw=Rt.T@np.array([u[0],-u[1],0.]); sc=(C.DD-j3[2])/C.DD; hw=np.linalg.norm(b[i]-a[i])/2*sc; o=((a[i]+b[i])/2-prj(j3))@u*sc; ux,uz=uw[0],uw[2]; nr=np.hypot(ux,uz); ux,uz=ux/nr,uz/nr; w=hw/np.sqrt(ux*ux+(rt[i]*uz)**2); d=rt[i]*w; th0=np.arctan2(d*uz,w*ux); vw=Rt.T@np.array([0,0,1.]); c0=np.array([o*ux,0,o*uz+front_off]); w,d=w+grow,d+grow
        if O is None: ph=np.linspace(0,2*np.pi,m,endpoint=False)
        else:
            s1,s2=[np.clip(((O[z][i]-a[i])@u)/np.linalg.norm(b[i]-a[i]),.002,.998) for z in(0,1)]; p1,p2=[np.arccos(1-2*s_) for s_ in(s1,s2)]; ph=np.linspace(p1,p2-2*np.pi,m)
        # the ring point that stands at share (1-cos ph)/2 across the picture, on the side of the viewer for 0..pi
        th=th0+np.pi-ph; e=2/pw; c_,s_=np.cos(th),np.sin(th); X=np.stack([w*np.sign(c_)*np.abs(c_)**e,0*c_,d*np.sign(s_)*np.abs(s_)**e],-1); t1=th0+np.pi/2; 
        if np.array([w*np.cos(t1),0,d*np.sin(t1)])@vw<0: th=th0-np.pi+ph; c_,s_=np.cos(th),np.sin(th); X=np.stack([w*np.sign(c_)*np.abs(c_)**e,0*c_,d*np.sign(s_)*np.abs(s_)**e],-1)
        V[i]=X+c0+[0,y,0]; cen[i]=c0+[0,y,0]; pm=np.mod(ph,2*np.pi); q=np.where(pm>np.pi,2*np.pi-pm,pm); tp=(1-np.cos(q))/2; tc=tp+(q/np.pi-tp)*spread; Q[i]=a[i]+(b[i]-a[i])*tc[:,None]; fr[i]=sm((np.sin(pm)+.10)/.20)
        if drop is not None: V[i,:,1]-=np.interp(i/(n-1),np.linspace(0,1,len(drop)),drop)*np.clip(X[:,2]/d,0,1)
    P=V.reshape(-1,3); F=outward(P,quads(n,m,O is None),np.repeat(cen,m,0)); Wt=weights(P); T5=_two(uv(Q,A),uv(Q,B_ or A),fr); q=put(name,mat,P,F,Wt,C_,T=T5); q.update(only=only,cen=cen,m_=m,n_=n,Q=Q)
    if lining is not None:     # the inside of the cloth, a little closer to the body
        Ni=nz(P-np.repeat(cen,m,0)); put(name+'_in','plain',P-Ni*2.2,[f[::-1] for f in F],Wt,(*lining,1.))['only']=only
    return q
# ------------------------------------------------------------ pieces that are puffed up from their outline: pockets, collars, bags, plates, shells
def puff(name,poly,depth,bone,A=None,thick=12,R_=None,back=1.,step=6,mat='cloth',n=60,smooth=True,mirror=False,C_=(1,1,1,1),W=None,o=0,pre=None,backpaint=None,only=None):
    """poly: outline in the picture. depth: how far to the viewer it stands, a number or a function of the picture points. thick: how far it swells, R_: over which distance from the edge"""
    G=closed(poly,n) if smooth else cr_(np.r_[np.asarray(poly,float),np.asarray(poly[:1],float)],n+1)[:-1] if smooth is None else dense(poly,n); p,f=fill(G,step); k=len(G); D=cKDTree(dense(G,400)).query(p)[0]; D[:k]=0; R_=R_ or D.max(); h=thick*np.sqrt(np.clip(1-(1-np.clip(D/R_,0,1))**2,0,1)); d0=depth(p) if callable(depth) else np.full(len(p),float(depth)); X1=unp(p,d0+h); inn=np.arange(len(p))>=k; ix=np.where(inn)[0]; mp=np.arange(len(p)); mp[ix]=len(p)+np.arange(len(ix)); X2=unp(p[ix],d0[ix]-h[ix]*back); V=np.r_[X1,X2]; f=face_out(X1,f,np.array([0,0,1.])); F=f+[[mp[j] for j in q[::-1]] for q in f]; pp=np.r_[p,p[ix]]
    if W is None: W=wt(len(V),**({bone:1.} if isinstance(bone,str) else bone))
    elif callable(W): W=W(V,pp)
    T=None if A is None else _two(uv(pp,A),uv(pp,backpaint or A),np.r_[np.ones(len(p)),np.zeros(len(ix))]); q=put(name,mat,V,F,W,C_,T=T,posed=True,mirror=mirror,o=o); q['only']=only; q['pp']=pp; return q
def dense(P,n): P=np.asarray(P,float); Q=np.r_[P,P[:1]]; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; return np.array([np.interp(np.linspace(0,L[-1],n,endpoint=False),L,Q[:,i]) for i in(0,1)]).T
def surface(*names):
    """how far to the viewer the named parts stand, as a function of the picture"""
    from scipy.interpolate import LinearNDInterpolator as LN,NearestNDInterpolator as NN; U=[];Z=[]
    for o in PARTS:
        if o['name'] in names: q=pose(o['v'],o['w']); n=vn(q,o['f']); k=n[:,2]>.05; U.append(prj(q)[k]); Z.append(q[k,2])
    U,Z=np.concatenate(U),np.concatenate(Z); a,b=LN(U,Z),NN(U,Z)
    def f(p,l=0): r=a(p); m=np.isnan(r); r[m]=b(np.asarray(p)[m]); return r+l
    return f
def cord(name,path,r,bone,depth,A=None,col=None,n=30,k=8,mat='toon',W=None,flat_=1.,mirror=False,rs=None,o=0):
    """a round cord, strap or cable along a line of the picture"""
    q=cr_(path,n); d=depth(q) if callable(depth) else np.interp(np.linspace(0,1,n),np.linspace(0,1,np.size(depth)),np.atleast_1d(depth)); Q=unp(q,d); return cord3(name,Q,r if rs is None else ax(rs,n),bone,A,col,k,mat,W,flat_,mirror,o,posed=True)
def cord3(name,Q,r,bone,A=None,col=None,k=8,mat='toon',W=None,flat_=1.,mirror=False,o=0,posed=False,side=None,caps=True,T=None):
    Q=np.asarray(Q,float); n=len(Q); r=np.broadcast_to(np.asarray(r,float),n); d=nz(np.gradient(Q,axis=0)); u=np.array([0,0,1.]) if side is None else np.asarray(side,float); u=u if abs(d[0]@nz(u))<.95 else np.array([1.,0,0]); x=nz(np.cross(d[0],u)); N=[]
    for i in range(n): x=nz(x-d[i]*(x@d[i])); N.append(x)
    N=np.array(N); B=np.cross(d,N); th=np.linspace(0,2*np.pi,k,endpoint=False); V=(Q[:,None]+(N[:,None]*np.cos(th)[None,:,None]+B[:,None]*np.sin(th)[None,:,None]*flat_)*r[:,None,None]).reshape(-1,3); F=outward(V,quads(n,k),np.repeat(Q,k,0))
    if caps: V=np.r_[V,Q[:1]-d[:1]*r[0]*.15,Q[-1:]+d[-1:]*r[-1]*.15]; e=[[(j+1)%k,j,n*k] for j in range(k)]; e2=[[(n-1)*k+j,(n-1)*k+(j+1)%k,n*k+1] for j in range(k)]; e=e if vn(V,e)[n*k]@d[0]<0 else [q[::-1] for q in e]; e2=e2 if vn(V,e2)[n*k+1]@d[-1]>0 else [q[::-1] for q in e2]; F=F+e+e2
    if W is None: W=wt(len(V),**({bone:1.} if isinstance(bone,str) else bone))
    elif len(W)!=len(V): W=np.repeat(W,k,0); W=np.r_[W,W[:1],W[-1:]][:len(V)]
    if T is None and A is not None: T=flat(A,len(V)) if not posed else _two(uv(prj(V),A),uv(prj(V),A),np.ones(len(V)))
    return put(name,mat,V,F,W,(1,1,1) if col is None else hexc(col) if isinstance(col,str) else col,T=T,posed=posed,mirror=mirror,o=o)
def nearW(*names):
    """weights copied from the nearest place on other parts, as they stand in the drawing"""
    P=np.concatenate([pose(o['v'],o['w']) for o in PARTS if o['name'] in names]); W=np.concatenate([o['w'] for o in PARTS if o['name'] in names]); t=cKDTree(P)
    def f(V,pp=None): d,i=t.query(V,k=6); g=1/np.maximum(d,1)**2; w=np.einsum('nk,nkb->nb',g,W[i]); return w/w.sum(1,keepdims=True)
    return f
def seam(path,w,on,col='#ffd98a',dark='#a5673a',lift=2.5,n=30,bone=None,mirror=False):
    """a line of light in a surface, along a line of the picture. on: names of the parts it lies on"""
    sf=surface(*on); wf=nearW(*on) if bone is None else None; q=cr_(path,n); t=nz(np.gradient(q,axis=0)); nn=np.c_[-t[:,1],t[:,0]]; u=np.linspace(0,1,n); W_=w*np.minimum(1,.5+u*4)*np.minimum(1,.5+(1-u)*4)
    for nm,wd,c,m,l,o,al in(('seamd',1.7,dark,'ink',lift,3,.8),('seam',1.,col,'glow',lift+1.5,4,1)):
        p=np.stack([q+nn*(W_*wd*k)[:,None] for k in(-.5,0,.5)],1).reshape(-1,2); V=unp(p,sf(p,l)); A=np.zeros((len(p),4)); A[:,0]=np.tile([0,.5,1],n); A[:,1]=np.repeat(u,3); put(nm,m,V,face_out(V,quads(n,3,False),np.array([0,0,1.])),wt(len(V),**{bone:1.}) if bone else wf(V),(*hexc(c),al),A=A,o=o,posed=True,mirror=mirror)
def band(name,C0,rx,rz,y0,y1,a0,a1,A,W,flare=0,n=26,m=5,mat='cloth',tilt=0,lining=None,T=None,C_=(1,1,1,1)):
    """a standing strip around an axis at rest: a collar, a belt. angles in degrees, 0 in front, 180 behind"""
    an=np.radians(np.linspace(a0,a1,n)); h=np.linspace(0,1,m); V=np.stack([C0+np.stack([np.sin(an)*(rx+flare*q),np.full(n,y0+(y1-y0)*q)+tilt*np.cos(an)*q,np.cos(an)*(rz+flare*q)],1) for q in h]).reshape(-1,3); F=outward(V,quads(m,n,abs(a1-a0)>=359.9),V*[1,0,1]*0+C0*[1,0,1]+V*[0,1,0]); x,y,b,k=A; uvv=uv(np.stack([b[0]+(b[2]-b[0])*(.1+.8*np.tile(np.linspace(0,1,n),m)),b[1]+(b[3]-b[1])*(.15+.7*np.repeat(1-h,n))],1),A); W=W(V) if callable(W) else wt(len(V),**W); return put(name,mat,V,F,W,C_,T=np.c_[uvv,uvv,np.ones(len(V))])
def own(img,b=None):
    """a small picture of our own in the atlas. b: the place in the drawing that it stands for"""
    r=np.asarray(img.convert('RGB')).astype(float)/255; x,y=place(r); return (x,y,b or (0,0,r.shape[1],r.shape[0]),1. if b is None else r.shape[1]/(b[2]-b[0]))
def touch(A,lines=(),dots=(),fills=()):
    """lines, fills and dots drawn into the paint of a part, in the places of the drawing: (points, width, colour, strength)"""
    global atlas; x,y,b,k=A; q=3; w,h=int((b[2]-b[0])*k),int((b[3]-b[1])*k); r=atlas[y:y+h,x:x+w]; T=lambda P:[((u-b[0])*k*q,(v-b[1])*k*q) for u,v in P]
    def lay(f,col,a):
        nonlocal r; m=Image.new('L',(r.shape[1]*q,r.shape[0]*q)); f(ImageDraw.Draw(m)); m=np.asarray(m.resize((r.shape[1],r.shape[0]),Image.BOX)).astype(float)[...,None]/255*a; r=r*(1-m)+hexc(col)*m
    for P,col,a in fills: lay(lambda d:d.polygon(T(closed(P,60)),fill=255),col,a)
    for P,lw,col,a in lines: lay(lambda d:d.line(T(cr_(P,40)),fill=255,width=max(1,int(lw*k*q)),joint='curve'),col,a)
    for (u,v),rad,col,a in dots: lay(lambda d:d.ellipse([(u-rad-b[0])*k*q,(v-rad*1.15-b[1])*k*q,(u+rad-b[0])*k*q,(v+rad*1.15-b[1])*k*q],fill=255),col,a)
    atlas[y:y+h,x:x+w]=r
def top(*names,back=False):
    """the outermost of several parts, as seen from the viewer, or from behind"""
    from scipy.interpolate import LinearNDInterpolator as LN; L=[]
    for nm in names:
        for o in PARTS:
            if o['name']==nm: q=pose(o['v'],o['w']); n=vn(q,o['f']); k=(n[:,2]<-.05) if back else (n[:,2]>.05); L.append(LN(prj(q)[k],q[k,2]))
    allf=surface(*names)
    def f(p,l=0):
        p=np.asarray(p,float); R_=np.array([a(p) for a in L]); r=(np.nanmin if back else np.nanmax)(np.where(np.isnan(R_),1e9 if back else -1e9,R_),0); m=np.abs(r)>1e8; r[m]=np.interp(np.arange(len(p))[m],np.arange(len(p))[~m],r[~m]) if (~m).any() else 0; return r+l
    return f
def boot(s,A,scale=1.,shaft=None,**k):
    """a shoe with a side picture of our own: heel left, toe right"""
    n0=len(PARTS); shoe(s,A,src=s,scale=scale,**k); o=PARTS[-1]; m_=30; R_=o['v'].reshape(-1,m_,3); R_[0]=R_[0].mean(0)-[0,0,1.5]; R_[-1]=R_[-1].mean(0)+[0,0,1.5]; o['v']=R_.reshape(-1,3); o['n']=vn(o['v'],o['f'])      # the first and the last ring close to a point, or one looks into the toe
    v=o['v']-at[s+'Foot']*[1,0,1]; k_=.00132/C.S*scale; z=(v[:,2]/k_+58)/179; y=v[:,1]/k_/100; w,h=A[2][2],A[2][3]; q=uv(np.stack([np.clip(z,0,1)*w,(1-np.clip(y,0,1))*h],1),A); o['t']=np.c_[q,q,np.ones(len(v))]; return o
def rings(sides=('Left','Right'),col='#ffd98a',dark='#9a5c34',r0=1.05,w=2.2,joints=(1,2,3)):
    """a line of light around the joints of the fingers"""
    for s in sides:
        H=[o for o in PARTS if o['name']=='hand'+s][0]
        for f in('Thumb','Index','Middle','Ring','Pinky'):
            for j in joints:
                b=s+'Hand'+f+str(j); 
                if b not in bi or (f=='Thumb' and j==1): continue
                nx=s+'Hand'+f+str(j+1) if s+'Hand'+f+str(j+1) in bi else None; d=nz(at[nx]-at[b]) if nx else nz(at[b]-at[s+'Hand'+f+str(j-1)]); v=H['v']; ids=[bi[x] for x in BN if x.startswith(s+'Hand'+f)]; k=(H['w'][:,ids].sum(1)>.6)&(np.abs((v-at[b])@d-(6 if j==1 else 0))<5)
                if k.sum()<5: continue
                q=v[k]; c=(q.max(0)+q.min(0))/2; e=q-c; e=e-np.outer(e@d,d); u=nz(np.cross(d,[0,0,1.] if abs(d[2])<.9 else [1.,0,0])); g=np.cross(d,u); th=np.arctan2(e@g,e@u); rr=np.linalg.norm(e,axis=1); m=14; tt=np.linspace(0,2*np.pi,m,endpoint=False); R_=np.array([np.max(np.r_[rr[np.abs((th-t+np.pi)%(2*np.pi)-np.pi)<.5],rr.mean()*.8]) for t in tt]); R_=np.maximum(GF(R_,.8,mode='wrap'),1)*r0
                for wd,cc,mt,rk,o_ in((w*1.7,dark,'ink',1.,0),(w,col,'glow',1.03,0)): V=np.concatenate([c+d*h+(np.outer(np.cos(tt),u)+np.outer(np.sin(tt),g))*(R_*rk)[:,None] for h in(-wd,0,wd)]); A=np.zeros((3*m,4)); A[:,0]=np.repeat([0,.5,1],m); A[:,1]=.5; put('ring',mt,V,outward(V,quads(3,m),np.repeat(c[None],3*m,0)),wt(3*m,**{b:1.}),(*hexc(cc),1),A=A,o=o_)
def sheet(f,poly,lift=0,deg=2):
    """a smooth sheet that lies on a rough surface f under the whole of poly"""
    P,_=fill(poly,8); z=f(P); c=P.mean(0); s_=np.ptp(P,0).max(); B=lambda p:np.stack([((p[:,0]-c[0])/s_)**i*((p[:,1]-c[1])/s_)**j for i in range(deg+1) for j in range(deg+1-i)],1); w=np.linalg.lstsq(B(P),z,rcond=None)[0]; up=np.percentile(z-B(P)@w,96); return lambda p:B(np.asarray(p,float))@w+up+lift
# ------------------------------------------------------------ neck, hands, shoes, head
def neck(lit,shade,r=30/1.32*1.32,front=8,edge=None,rad=None,A=None,flare=26):
    k=.00132/C.S; n,m=30,56; a=np.linspace(0,2*np.pi,m,endpoint=False); C0,C1=at['Neck']+np.array([0,-34,10])*k,at['Head']+np.array([0,16,2])*k; us=np.linspace(0,1,n); V=np.concatenate([C0+(C1-C0)*u+np.stack([np.sin(a)*q,0*a,np.cos(a)*q*.92],1) for u in us for q in[((rad or 30)-2.5*np.sin(u*np.pi)+flare*np.clip(1-u/.30,0,1)**1.6)*k]])
    uu=np.repeat(us,m); aa=np.tile(np.degrees(a),n); aa=(aa+180)%360-180; W=chain(uu,[(0,'Spine2'),(.35,'Neck'),(.75,'Neck'),(1,'Head')]); e=.47-.32*sm((-aa+6)/70)-.16*sm(aa/50) if edge is None else edge(aa); s=sm((uu-e)/.07)[:,None]; c=hexc(lit)*(1-s)+hexc(shade)*s; put('neck','plain' if A is None else 'cloth',V,[[i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j] for i in range(n-1) for j in range(m)],W,np.c_[c,np.ones(len(V))]); return V
HAND={}
def hand_pose(s,along,normal,curls,spread={},thumb=(0,0,0),thumbspread=0):
    """along: where the fingers point in the drawing's space, normal: where the palm looks. curls: finger -> three bends"""
    a=nz(at[s+'HandMiddle1']+at[s+'HandIndex1']-2*at[s+'Hand']); i,p=at[s+'HandIndex1']-at[s+'Hand'],at[s+'HandPinky1']-at[s+'Hand']; n=nz(np.cross(i,p))*(1 if s=='Right' else -1); n=nz(n-a*(n@a)); A=np.stack([a,n,np.cross(a,n)],1); b=nz(np.asarray(along,float)); q=np.asarray(normal,float); q=nz(q-b*(q@b)); R[s+'Hand']=np.stack([b,q,np.cross(b,q)],1)@A.T; HAND[s]=(a,n); axs=nz(np.cross(a,n))
    for f,dg in list(curls.items())+[('Thumb',thumb)]:
        pr=s+'Hand'
        for j,d in enumerate(dg): b_=s+'Hand'+f+str(j+1); R[b_]=R[pr]@rot(axs,np.radians(d))@(rot(n,np.radians(thumbspread if f=='Thumb' else spread.get(f,0))) if j==0 else np.eye(3)); pr=b_
    fk()
def hands(col,sides=('Left','Right'),paints={},wrist=(-.016,-.006,.006,.022,.04,.055),to=None,size=1.):
    """paints: side -> (paint, shows): the colours of the drawn hand, laid on where it shows"""
    S0=.00132; ON=[str(n) for n in _HANDS['names']]; old={n:_HANDS['at'][i] for i,n in enumerate(ON)}; P,Jx,Wx,F=_HANDS['P'],_HANDS['J'],_HANDS['W']/255.,_HANDS['I'].astype(int); KH=1.12*C.prop['hand']*size
    for s in sides:
        ids=[i for i,n in enumerate(ON) if n.startswith(s+'Hand')]; k=(np.isin(Jx,ids)*Wx).sum(1); q=P-old[s+'Hand']; axs=nz(old[s+'Hand']-old[s+'ForeArm']); use=(k>.02)&(q@axs>-46*S0); f=F[use[F].all(1)]; u,inv=np.unique(f,return_inverse=True); f=inv.reshape(-1,3); W=np.zeros((len(u),len(BN)))
        for c in range(4):
            for r,(j_,w_) in enumerate(zip(Jx[u,c],Wx[u,c])): n=ON[j_]; W[r,bi[n] if n in bi and n.startswith(s+'Hand') else bi[s+'Hand']]+=w_
        v=at[s+'Hand']+q[u]*KH/C.S; A=paints.get(s); T=None
        if A is not None: z=pose(v,W); nn=vn(z,f); eye=nz(np.array([0,0,C.DD])-z); g=sm(((nn*eye).sum(1)-.05)/.25); T=np.c_[uv(prj(z),A),flat(A,len(v))[:,:2],g]
        put('hand'+s,'toon' if A is None else 'cloth',v,f,W,hexc(col) if A is None else (1,1,1),T=T)
        up=nz(at[s+'ForeArm']-at[s+'Hand']); t=(v-at[s+'Hand'])@up; ring=v[t>t.max()-.012/C.S]; c0=ring.mean(0); r_=ring-c0; r_=r_-np.outer(r_@up,up); _,_,V_=np.linalg.svd(r_,full_matrices=False); e1=V_[0]; e2=nz(np.cross(up,e1)); r1,r2=np.abs(r_@e1).max(),np.abs(r_@e2).max(); m=16; th=np.linspace(0,2*np.pi,m,endpoint=False); hs=np.array(wrist)/C.S*1.; gr=np.interp(np.linspace(0,1,len(hs)),[0,.2,.5,.8,1],[.86,.95,.98,.95,.75] if to is None else [.86,.95,1.0,1.08,1.14]); Q=np.concatenate([c0+up*h+(np.outer(np.cos(th),e1)*r1+np.outer(np.sin(th),e2)*r2)*g for h,g in zip(hs,gr)]); wf=np.repeat(np.interp(hs*C.S,[-.016,.0,.035],[0,.2,1]),m); Ww=np.zeros((len(Q),len(BN))); Ww[:,bi[s+'Hand']]=1-wf; Ww[:,bi[s+'ForeArm']]=wf; put('hand'+s+'W','toon' if A is None else 'cloth',Q,outward(Q,quads(len(hs),m),np.repeat(c0+up*hs[:,None],m,0)),Ww,hexc(col) if A is None else (1,1,1),T=None if A is None else flat(A,len(Q)))
def shoe(s,A,src=None,scale=1.,wo=(4,24,34,33,33,41,40,25,5),wi=(4,24,32,28,28,36,36,25,5),top=(52,88,98,96,78,60,49,38,20),lift=(22,7,0,3,14),cx=(0,0,3,-2),z=(-58,121),nz_=34,m=30,B_=None):
    """sections from heel to toe in the frame of the foot. the paint comes from shoe src as it stands in the drawing; its hidden side takes the mirrored place"""
    k=.00132/C.S*scale; g=1 if s=='Left' else -1; src=src or s; sf=PI([0,.04,.15,.35,.5,.68,.84,.95,1],wo),PI([0,.04,.15,.35,.5,.68,.84,.95,1],wi),PI([0,.05,.16,.34,.50,.66,.82,.94,1],top),PI([0,.12,.6,.85,1],lift),PI([0,.4,.7,1],cx); Z=np.linspace(*z,nz_); u=np.linspace(0,1,nz_); th=np.linspace(0,2*np.pi,m,endpoint=False); c,sn=np.cos(th),np.sin(th); V=[]
    for i in range(nz_): a,b,t,l,x0=[float(q(u[i])) for q in sf]; x=np.where(c>0,a,b)*np.sign(c)*np.abs(c)**.72; h=t-l; y=np.where(sn>0,24+(h-24)*np.abs(sn)**.85,24-24*np.abs(sn)**.45); x=x*np.where(sn>0,1-.42*np.clip(sn,0,1)**1.6*np.clip((h-45)/40,0,1),1+.03*np.abs(sn)); V.append(np.stack([g*(x+x0),l+np.clip(y,0,None),np.full(m,Z[i])],1))
    V=np.array(V)*k; cen=np.repeat(V.mean(1),m,0); V=V.reshape(-1,3); F=outward(V,quads(nz_,m),cen); ends=[(V[:m].mean(0),range(m)),(V[-m:].mean(0),range((nz_-1)*m,nz_*m))]; foot=at[s+'Foot']*[1,0,1]; W=np.zeros((len(V),len(BN))); q=sm((V[:,2]/k-74)/36); W[:,bi[s+'Foot']]=1-q; W[:,bi[s+'ToeBase']]=q
    fr=at[src+'Foot']*[1,0,1]; mv=np.array([1 if s==src else -1,1,1]); W2=wt(len(V),**{src+'Foot':1.}); Q=pose(fr+V*mv,W2); Q2=pose(fr+V*mv*[-1,1,1],W2); nn=vn(V,F)*mv@R[src+'Foot'].T; f=sm(((nn*nz(np.array([0,0,C.DD])-Q)).sum(1)-.10)/.25); put('shoe'+s,'cloth',foot+V,F,W,T=np.c_[uv(prj(Q),A),uv(prj(Q2),B_ or A),f])
def hairW(v):
    an=np.degrees(np.arctan2(v[:,0],v[:,2]-Hs.ZC)); dn=-v[:,1]; W=np.zeros((len(v),len(BN))); ks=[('hairF',0),('hairL',78),('hairBL',150),('hairBR',-150),('hairR',-78)]; g=np.stack([np.exp(-((an-a+180)%360-180)**2/(2*34**2)) for _,a in ks],1); g/=g.sum(1,keepdims=True); st=getattr(C,'hairstiff',(170,300,90,260)); k1=sm((dn+st[0])/st[1])*.95*getattr(C,'hairmove',1.); k2=sm((dn-st[2])/st[3])
    for i,(b,_) in enumerate(ks): W[:,bi[b]]=g[:,i]*k1*(1-k2); W[:,bi[b+'2']]=g[:,i]*k1*k2
    W[:,bi['Head']]=1-k1; return W
def take_head():
    for o in head.OUT+head.MIR:
        v=o['v']; PARTS.append(dict(name=o['name'],m=o['m'],v=HOb+v/C.k,f=tri(o['f']),n=o['n'],c=o['c'],a=o['a'],t=o['t'],w=(hairW(v) if o['m'] in('hair','hull') or o['name'] in('hink','hs','m_hink') else wt(len(v),Head=1.)) if o['w'] is None else o['w'],o=o['o'],mo=o.get('mo')))
# ------------------------------------------------------------ out
def write(out,extra={}):
    """one packed file: numbers are rounded to what the eye can see, and the whole is deflated"""
    os.makedirs(out,exist_ok=True); h={'v':2,'bones':[{'n':b,'p':bi[PAR[b]] if PAR[b] else -1,'at':(at[b]*C.S).round(6).tolist()} for b in BN],'pose':{b:R[b].tolist() for b in BN},'root':(PJ['Hips']*C.S).tolist(),'neck':(UPN*C.S).tolist(),'S':C.S,'cam':[C.CX,C.HZ,C.DD,0],'eyes':head.META,'look':getattr(C,'look',{}),'views':getattr(C,'views',{}),'drawing':os.path.basename(C.pic),'HOb':HOb.tolist(),'parts':[],**extra}; buf=bytearray()
    def app(a): i=len(buf); buf.extend(a.tobytes()); buf.extend(b'\0'*((-len(buf))%4)); return [i,int(a.size),a.dtype.name]
    for o in PARTS:
        w=np.asarray(o['w']); j=np.argsort(-w,1)[:,:4]; q=np.take_along_axis(w,j,1); q/=q.sum(1,keepdims=True); qi=(q*255).round(); qi[:,0]+=255-qi.sum(1); A=o['a']; e={'m':o['m'],'name':o['name'],'o':o['o']}; P=o['v']*C.S; lo=P.min(0); sc=max(float((P.max(0)-lo).max()),1e-6)/65535; e['q']=[*lo.tolist(),sc]
        if o.get('only'): e['only']=o['only']
        if np.ptp(A,0).max()<1e-6: e['Ac']=A[0].round(5).tolist()
        else: al=A.min(0); as_=np.maximum(np.ptp(A,0),1e-6)/65535; e['aq']=[al.tolist(),as_.tolist()]; e['A']=app(((A-al)/as_).round().astype(np.uint16))
        e['P']=app(((P-lo)/sc).round().astype(np.uint16)); e['N']=app(np.clip(o['n']*127,-127,127).round().astype(np.int8)); e['C']=app((np.clip(o['c'],0,1.27)*200).round().astype(np.uint8)); e['T']=app((np.clip(o['t'],0,1)*65535).round().astype(np.uint16)); e['J']=app(j.astype(np.uint8)); e['W']=app(qi.astype(np.uint8)); e['I']=app(o['f'].astype(np.uint16 if len(P)<65536 else np.uint32))
        if o.get('mo'): e['mo']={}; 
        for k,d in (o.get('mo') or {}).items(): d=d*C.S/C.k; s=max(np.abs(d).max(),1e-9)/32767; e['mo'][k]=app((d/s).round().astype(np.int16))+[s]
        h['parts'].append(e)
    js=json.dumps(h).encode(); js+=b' '*((-len(js))%4); raw=struct.pack('<I',len(js))+js+bytes(buf); z=zlib.compress(raw,9); open(out+'/fig.bin','wb').write(z); Image.fromarray((np.clip(atlas,0,1)*255+.5).astype(np.uint8)).save(out+'/paint-body.png'); print(out,len(PARTS),'parts',sum(len(o['f']) for o in PARTS),'triangles',round(len(z)/1e6,2),'MB','atlas',shelf)
