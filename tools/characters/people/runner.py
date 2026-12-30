"""the runner in the puddle: a girl of curls and wide clothes, light under her shoes. her drawing is character-5.png"""
import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','kit')); from head import *; from rest import *; import core,head
from PIL import ImageFilter as IF
OUT=f'{core.WORK}/runner'; os.makedirs(OUT,exist_ok=True)
# ================================================================ the head, in the places of the drawing
X0,Y0,SZ=335,150,315; K_=1400/SZ; q=lambda *P:[((x-X0)*K_,(y-Y0)*K_) for x,y in P]
SKIN='#c78f61'
def around(c,a,u): t=np.radians(a); return lambda *P:[(c[0]+(x*u[0])*np.cos(t)-(y*u[1])*np.sin(t),c[1]+(x*u[0])*np.sin(t)+(y*u[1])*np.cos(t)) for x,y in P]      # eyes are drawn straight and turned with the head
def eyeof(c,a,u,s):
    """an open eye for a face that the drawing shows laughing: the same places, lids as wide as her brows allow. s: 1 when the outer corner is on the left"""
    e=around(c,a,u); m=lambda *P:q(*e(*[(x*s,y) for x,y in P])); r=u[0]*K_
    w=m((-1,.10),(-.86,-.24),(-.6,-.50),(-.22,-.67),(.15,-.70),(.52,-.58),(.82,-.30),(.95,.10),(.84,.36),(.5,.56),(.08,.64),(-.36,.60),(-.76,.40))
    return dict(white=w,upper=3,iris=(*m((.02,-.02))[0],r*.56,u[1]*K_*.66,a),pupil=(*m((.02,.02))[0],r*.21,u[1]*K_*.26),hi=(*q(*e((-.14,-.28)))[0],r*.15,u[1]*K_*.16,0),hi2=(*q(*e((.20,.24)))[0],r*.09,u[1]*K_*.08),
        lash=m((-1.10,.08),(-1.26,-.10),(-1.08,-.18),(-1.12,-.34),(-.92,-.36),(-.66,-.66),(-.24,-.86),(.16,-.89),(.56,-.76),(.86,-.46),(1.02,.02),(.95,.02),(.80,-.34),(.50,-.60),(.14,-.71),(-.22,-.68),(-.58,-.50),(-.84,-.22),(-.97,.06)),
        crease=m((-.62,-.92),(-.24,-1.08),(.18,-1.10),(.58,-.96)),cw=4.5,low=m((-.5,.62),(.05,.70),(.55,.60)))
ARC=[q((470,317),(477,314.6),(485,314.8),(492,319),(498,326)),q((528,341),(534,338.4),(539,339.6),(545,343.6),(549,349))]
def smiling(i,arc,sd):
    """she closes her eyes from below, like in her drawing: the lash comes to the drawn arc"""
    o=[x for x in head.OUT if x['name']=='lash'][i]; E=(E0,E1)[i]; g=np.array(E['lash']); p,v,f=patch(head.FS,E['lash'],7,4.5); L=cr_(arc,60); LX,LU,LD=lids(E); x=np.clip((p[:,0]-g[:,0].min())/np.ptp(g[:,0]),0,1); a=np.array([L[0,0]+(L[-1,0]-L[0,0])*x]).T; th=(np.interp(p[:,0],LX,LU)-p[:,1])*1.05; q_=np.c_[a[:,0],np.interp(a[:,0],L[:,0],L[:,1])-th+3]; o['mo']['blink'+sd]=head.FS.hit(q_,5.5)-v
# ---------------------------------------------------------------- curls: painted strips, and ways to lay them
STRIPS=dict(dark=(0,3),mid=(3,3),warm=(6,3)); NS=10
def strips(out):
    """the picture that all her curls wear. ten strips from root to tip: dark ones, middle ones, and ones the sun behind her colours at the tip"""
    W=1400; i=Image.new('RGB',(W,W),'#2f2628'); d=ImageDraw.Draw(i); sw=W/NS; rng=np.random.default_rng(8); mixc=lambda a,b,t:tuple(int(x*255) for x in(hexc(a)*(1-t)+hexc(b)*t))
    RA=dict(dark=['#30282a','#3d3132','#4b3c38','#57443b'],mid=['#352b2c','#4e3d38','#775a45','#966d48'],warm=['#453637','#735542','#a87646','#d59d5c'])
    def col(kind,t): r=RA[kind]; x=t*3; j=min(int(x),2); return hexc(r[j])*(1-(x-j))+hexc(r[j+1])*(x-j)
    a=np.zeros((W,W,3)); y=np.linspace(0,1,W)
    for s in range(NS):
        kind=next((k for k,(b,n) in STRIPS.items() if b<=s<b+n),'dark'); x0,x1=int(s*sw),int((s+1)*sw); g=np.linspace(0,1,x1-x0); c=np.array([col(kind,t) for t in y])[:,None].repeat(len(g),1)
        ph=rng.uniform(0,6,4); wob=.045*np.sin(y*9+ph[0])+.03*np.sin(y*23+ph[1]); sh=(g[None]>(.60+wob)[:,None]).astype(float); c=c*(1-.36*sh[...,None])      # the hard shade along one side
        for k,(ce,wd,al) in enumerate(((.30,.075,.55),(.16,.03,.35),(.46,.022,.3))):                # strands that catch light, broken
            br=np.clip(np.sin(y*(7+3*k)+ph[2]+k*2)*1.6+.35,0,1); m=np.clip(1-np.abs(g[None]-(ce+wob*1.3)[:,None])/(wd*(.4+.6*br))[:,None],0,1)**.6*br[:,None]*al; c=c+(np.array([col(kind,min(1,t*.55+.52)) for t in y])[:,None]*1.28-c)*m[...,None]
        for ce in(.72,.86): c=c*(1-.35*(np.abs(g[None]-(ce+wob)[:,None])<.012)[...,None])
        a[:,x0:x1]=c
    Image.fromarray((np.clip(np.stack([GF(a[...,k],1.1) for k in range(3)],-1),0,1)*255+.5).astype(np.uint8)).save(out+'/paint-hair.png')
def wear(kind,seed,u0=.02,u1=.98): b,n=STRIPS[kind]; s=b+int(seed*97)%n; f=1 if int(seed*31)%2 else 0; return lambda u,g:np.stack([(s+.05+.90*(g if f else 1-np.asarray(g)))*1400/NS,(u0+(u1-u0)*np.asarray(u))*1400],1)
def curl(P,w,hook=0,rho=26,side=None,kind='dark',seed=.3,n=16,k=5,a=.22,turn=230,shade=1.,flat=.5,outline=True,tip=0.):
    """a lock through points of space, that may end in a hook. hook: 1 or -1 which way it winds, side: the axis it winds around"""
    P=np.asarray(P,float); Q=cr_(P,70)
    if hook:
        d=nz(Q[-1]-Q[-3]); ax_=nz(np.asarray(side,float)); ax_=nz(ax_-d*(ax_@d)); nn=np.cross(ax_,d)*hook; m=14; an=np.radians(np.linspace(0,turn,m+1)[1:]); r=rho*np.linspace(1,.52,m); H=[Q[-1]]; dr=np.radians(turn/m)
        for i in range(m): dd=d*np.cos(an[i]-dr/2)+nn*np.sin(an[i]-dr/2); H.append(H[-1]+dd*r[i]*dr)
        Q=np.r_[Q,np.array(H[1:])]
    L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; Q=np.stack([np.interp(L[-1]*np.linspace(0,1,n)**(.68 if hook else .9),L,Q[:,i]) for i in range(3)],1); up=nz(Q-np.array([0,-120,Hs.ZC])); u=np.linspace(0,1,n); W=w*np.where(u<a,.72+.28*sm(u/a),np.maximum(tip,1-np.clip((u-a)/(1-a),0,1)**1.9))+1.6
    horn(Q,W,up,wear(kind,seed),seed,flat,k,shade=shade,outline=outline)
def drawn(P,w,kind='warm',base=-30,dz=-20,seed=.5,n=22,**kw):
    """a curl that the drawing shows against the sky: its middle line, at the depth of the hair under its root"""
    c=cr_(q(*P),40); r0=BS.hit(c[:1])[0]; d0=(r0-fromimg(c[0],0.))@core.RV+base; u=np.linspace(0,1,40); Q=fromimg(c,0.)+core.RV*(d0+dz*u)[:,None]; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; Q=np.stack([np.interp(np.linspace(0,L[-1],n),L,Q[:,i]) for i in range(3)],1); u=np.linspace(0,1,n); W=w*K_*np.where(u<.2,.8+.2*sm(u/.2),1-np.clip((u-.2)/.8,0,1)**2.1)+1.6; horn(Q,W,core.RV,wear(kind,seed),seed,.5,6,**kw)
class Ball:
    """the mass of her curls: a big soft ball that leans to her right, and comes down to the scalp where the face begins"""
    c=np.array([0,150.,-190.]); R,L,T,D,F,B=735.,590.,412.,545.,335.,560.
    HL=staticmethod(lambda a:np.interp(np.abs(np.mod(np.asarray(a,float)+180,360)-180),[0,20,38,52,64,78,92,104,118,180],[-268,-262,-222,-130,-60,-30,-10,140,340,345]))      # where hair ends, down from the eyes
def ball(a,f,lift=0.):
    """a: the angle around, 0 in front and 90 her left. f: 0 the crown, 1 the hem, more than 1 hangs free under it"""
    a,f,lift=np.broadcast_arrays(np.asarray(a,float),np.asarray(f,float),np.asarray(lift,float)); t=np.radians(a); s,c=np.sin(t),np.cos(t); rx=np.where(s>0,Ball.L,Ball.R); rz=np.where(c>0,Ball.F,Ball.B); y=-Ball.HL(a)-Ball.c[1]; ph=np.arccos(np.clip(y/np.where(y>0,Ball.T,Ball.D),-.93,1)); g=np.minimum(f,1)*ph; ry=np.where(g<np.pi/2,Ball.T,Ball.D)
    d=np.stack([rx*s*np.sin(g),ry*np.cos(g),rz*c*np.sin(g)],-1); o=nz(np.stack([s*np.sin(g)/rx,np.cos(g)/ry,c*np.sin(g)/rz],-1)); P=Ball.c+d
    front=1-sm((np.abs(np.mod(a+180,360)-180)-92)/20); dn=-P[...,1]; zf=np.where(dn<-150,Fc.zf(np.clip(dn,-420,0)),Fc.zf(np.clip(dn,-150,0))); sc=np.stack([300*s,P[...,1],np.where(c>0,-200+(zf+212)*np.abs(c)**.9,-200+330*c)],-1); k=(front*(1-sm((1-f)*ph/.62)))[...,None]; P=P*(1-k)+sc*k; o=nz(o*(1-k)+nz(np.stack([s,0*s,c],-1))*k)
    return P+o*lift[...,None]+np.stack([.18*s,-np.ones_like(s),.18*c],-1)*(np.maximum(f-1,0)*600)[...,None]
def mass():
    """the dark volume under the curls, and its outline"""
    an=np.linspace(-180,180,73); fs=np.linspace(0,1,22); V=np.array([ball(an,f) for f in fs]).reshape(-1,3); fq=quads(22,73,False); o=V-Ball.c; A=np.zeros((len(V),4)); A[:,0]=.5; A[:,1]=np.repeat(fs,73); A[:,2]=.33; A[:,3]=-2; tri=np.abs(np.mod(np.tile(an,22)/14+.16*np.sin(np.repeat(fs,73)*26+np.tile(an,22)/17),2)-1); add('cap','hair',V,face_out(V,fq,o),[.72,.72,.72,1],A,t=np.stack([(.08+2.84*tri)*1400/NS,(.1+.6*np.repeat(fs,73))*1400],1)); add('hull','hull',V,face_out(V,fq,o),np.r_[hexc(EDGEC)*.8,1])
    e=ball(an,1.); I=[e*(1-u)+np.array([0,-60.,-190.])*u+np.array([0,60*np.sin(np.pi*u),0]) for u in np.linspace(0,.6,6)]; V=np.array(I).reshape(-1,3); A=np.zeros((len(V),4)); A[:,0]=.5; A[:,1]=.5; A[:,3]=-2; add('under','hair',V,face_out(V,quads(6,73,False),np.tile([0,-1.,0],(len(V),1))),[.42,.40,.42,1],A,t=np.stack([(.08+2.84*np.abs(np.mod(np.tile(an,6)/11+.2*np.sin(np.repeat(np.arange(6),73)*2.),2)-1))*1400/NS,(.2+.1*np.repeat(np.arange(6),73))*1400],1))
def curls():
    rng=np.random.default_rng(11); U=rng.uniform; N=0
    def wave(a0,f0,f1,w,amp,wl,l0,l1,drift=0,hang=0,**kw):
        nonlocal N; L=np.linalg.norm(ball(a0,min(f1,1.))-ball(a0,f0))+max(0,f1-1)*600; m=28; t=np.linspace(0,1,m); f=f0+(f1-f0)*t; base=ball(np.full(m,a0),f); r=np.maximum(130,np.hypot(base[:,0]-Ball.c[0],base[:,2]-Ball.c[2])); ph=U(0,6.28); x=ph+6.28*L/wl*t; am=amp*sm(t/.25+.2)
        P=ball(a0+drift*t+np.degrees(am*np.sin(x)/r),f,l0+(l1-l0)*t**1.6+am*.45*np.cos(x)); out_=nz(P[-1]-Ball.c); sd=np.cross(nz(P[-1]-P[-2]),out_); s=U(); side=sd if s<.6 else out_; N+=1; curl(P,w,hook=0 if hang==0 and U()<.7 else 1 if (s<.6 or s<.8) else -1,side=side,**kw)
    def kind(a,f): s=np.mod(a,360); lit=20<s<150; u=U(); return 'warm' if (lit and u<.22+.35*(f>.8)) else 'mid' if u<(.55 if lit or f>.95 else .28) else 'dark'
    for i,(f0,f1,n,w,o_) in enumerate([(.02,.40,16,88,10),(.12,.64,22,84,16),(.34,.86,27,78,24),(.55,1.02,30,70,34),(.74,1.12,30,60,44),(.86,1.22,28,50,30)]):
        for j in range(n):
            a=-180+360*(j+U(.1,.9))/n; e=f1+U(-.07,.07); face_=abs(a)<84
            if face_: e=min(e,1.0+U(-.05,.04)); 
            if face_ and i>3: continue
            wave(a,max(.0,f0+U(-.05,.05)),e,w*U(.82,1.2)*(.8 if face_ and i==3 else 1),U(24,36)*(1.15 if i<3 else .9),U(270,370) if i<4 else U(170,240),12+i*2,o_+U(0,30),drift=U(-7,7),rho=U(20,36),kind=kind(a,e),seed=U(),turn=U(130,280),shade=U(.92,1.1),n=26 if i<4 else 20,k=5 if i<3 else 4,flat=.40,hang=1 if i>2 else 0)
    for a in np.arange(-180,180,11.):                # the ends that stand out against the sky
        for f0 in((.16,.44,.72) if abs(a)>75 else (.10,)):
            if U()<.5: a1=a+U(-5,5); f=f0+U(-.08,.08); l=U(70,125); z=U(5,11)*(1 if U()<.5 else -1); p=ball(a1,f-.10,-20); q1=ball(a1+z,f+.03,l*.42); q2=ball(a1-z*.6,f+.17,l*.62); q3=ball(a1+z*.5,f+.27,l*1.15); o_=nz(q3-Ball.c); N+=1; curl([p,q1,q2,q3],U(40,56),hook=1 if U()<.7 else -1,side=np.cross(o_,[0,1.,0])+U(-.35,.35,3),rho=U(24,40),turn=U(170,280),kind=kind(a1,.95),seed=U(),n=20,k=4,flat=.45)
    for g in(1,-1):                                  # behind the ears, close to the neck
        for a,f0,f1,l in((97,.62,1.0,-60),(103,.55,1.06,-40),(110,.6,1.1,-30),(117,.66,1.16,-10),(100,.7,1.12,-100),(108,.7,1.2,-90)): wave(g*a,f0,f1,58,26,230,l,l+20,kind='mid' if g>0 else 'dark',seed=U(),rho=26,n=20,k=4,flat=.4,hang=1)
    print('curls',N)
def head_(out):
    global E0,E1,BS
    setup(name='runner',pic=f'{core.DRAW}/character-5.png',crop=(X0,Y0,SZ),psi=-21.,dele=6.,roll=-21.,U0=q((514,0))[0][0],V0=q((0,328))[0][1],fitpsi=5.,hairw=(.26,.25))
    fitface(q((560,318),(557,334),(549,352),(541,371),(528,388),(510,401),(487,409.5)),q((470,400),(455,385),(446,368),(440,350)))
    setface(nose=(4,40,140,24,24)); face(SKIN); volume()
    for o in head.OUT:
        if o['name']=='face': v=o['v']; k=(sm((v[:,1]-120)/160)*sm((-60-v[:,2])/120))[:,None]; o['v']=v*(1-k)+(np.array([0,120.,-190])+(v-[0,120.,-190])*.72)*k      # the skull stays under the hair
    E1=eyeof((484.5,317.5),21,(16.4,14.5),1); E0=eyeof((538.5,341),24,(12.6,13.6),-1)
    eye(E0,0,low='#8a5a3c',crease='#6b3f28',lash='#1a1012'); eye(E1,1,low='#8a5a3c',crease='#6b3f28',lash='#1a1012'); smiling(0,ARC[1],'L'); smiling(1,ARC[0],'R')
    brow(q((471,297),(478,293.6),(488,293.2),(499,297),(508,303),(514,309)),q((471,298),(479,295.8),(488,296.4),(498,301),(506,307),(513,309.5)),'#2b1c1a','#1c1214',3)
    brow(q((538,320),(545,317.6),(552,320),(557,325),(559.5,331.5)),q((538,322),(545,321),(551,324),(555.6,328.4),(559,332)),'#2b1c1a','#1c1214',3)
    FS=head.FS
    p,v,f=patch(FS,closed(q((503,353),(511,350),(519,345),(521,352),(515,359),(507,357)),40),6,2.2); add('nsh','ink',v,f,np.r_[hexc('#a96d47'),.55],[.5,.5,20,0],o=1)
    ribbon('nose',FS,q((516,345),(520,350),(521,354.5),(516,359)),[2,5,6,3],'#6a3a26',4); ribbon('nos',FS,q((505,353),(507.5,352.4),(510,354)),4,'#5a3020',4)
    mouth_open(q((471.5,357.5),(481,357),(493,360),(505,365.5),(516.5,374.5),(513,382),(505,388),(497,390),(487,388),(479,380),(474,369)),teeth=q((475,358.6),(484,358.4),(495,362),(506,367),(514.5,374.6),(510.5,376),(500,372.4),(488,366.6),(477,362.6)),tongue=q((475.6,370),(482,369),(491,374),(499,383),(500,388.6),(495,389.6),(486,386.5),(479,379)),shut=q((473,362),(484,370),(496,376),(507,378),(515,375.6)),dark='#6e3a36',white='#f4ede6',red='#c9716a',ink='#2e1716',w=7)
    ribbon('chin',FS,q((481,391),(487,396),(494,397)),[2,5,2],'#8f5a3a',3.5)
    ear(q((441,347),(433,347),(426,340),(420.5,330),(418.5,320),(421,311.5),(428,308),(434,311),(437.5,319),(440,332)),[(q((424,322),(424,315),(429,311.5),(433.5,315),(435,322)),6),(q((435,322),(433,327),(435,333),(434,339)),5),(q((433,338),(428,333),(426,326),(429,322)),4.5)],skin='#b87f54',line='#5b2f20',sh=earplane(q((437,330))[0],.6,-10),w=9)
    BS=Shell(np.array([ball(np.linspace(-180,180,73),f) for f in np.linspace(0,1,22)]).reshape(-1,3),quads(22,73,False)); curls()
    for i,(P,w,kd) in enumerate([
        (((440,205),(431,190),(424,178),(414,176),(405,184),(396,186),(391,177),(394,170),(401,169)),9,'mid'),(((530,215),(528,200),(516,192),(503,191),(498,178),(492,176),(485,181),(478,184),(471,180),(468,170),(473,164),(481,164)),8.5,'warm'),
        (((560,225),(570,212),(568,200),(558,192),(557,181),(551,178),(542,181),(537,174),(541,166),(549,167)),9,'warm'),(((395,222),(379,215),(376,204),(369,197),(360,197),(355,204),(358,212)),7,'dark'),(((370,250),(352,240),(341,230),(343,221),(351,218)),5,'dark'),
        (((365,262),(345,252),(330,251),(319,260),(317,270),(321,278)),8.5,'mid'),(((360,300),(345,300),(330,304),(321,298),(319,290),(325,286)),5,'dark'),(((365,315),(345,311),(328,312),(322,322),(328,330)),8.5,'mid'),(((375,335),(355,336),(340,338),(331,346),(335,355),(341,356)),8,'mid'),(((385,345),(368,346),(355,350),(355,360),(365,364),(372,358)),6.5,'warm'),
        (((580,245),(595,247),(606,249),(614,242),(613,232),(606,228),(602,231)),7.5,'warm'),(((590,265),(602,278),(615,280),(625,284),(630,292),(625,300),(622,307),(630,312),(639,308),(642,299)),9,'warm'),(((590,310),(603,325),(610,336),(622,336),(630,344),(624,352),(627,359),(634,357)),9.5,'warm'),
        (((575,340),(588,355),(600,362),(609,371),(605,382),(597,388),(602,393),(610,391)),9,'warm'),(((560,350),(568,370),(583,380),(585,392),(577,400),(579,408),(586,407)),8,'warm'),(((548,360),(550,380),(560,392),(556,402),(558,412),(566,413)),8,'warm'),(((525,385),(535,395),(540,405),(534,414)),7,'mid')]): drawn(P,w,kd,seed=.13+i*.117%1,base=-90 if i<10 else -110)
    # the small ones over the face
    for i,(P,w) in enumerate([(((517,255),(512,268),(513,277),(504,282),(503,290),(509,292)),7),(((560,272),(548,290),(541,296),(548,302),(547,308),(538,309),(535,317)),6),(((444,303),(452,317),(447,324),(455,331),(455,338),(448,342),(452,350)),7.5),(((506,256),(494,274),(481,284),(468,287),(463,297),(458,307)),8.5),(((470,276),(460,290),(459,300),(464,305),(458,312)),6),(((535,262),(545,272),(552,280),(557,292),(553,300)),7)]):
        c=cr_(q(*P),22); u=np.linspace(0,1,22); Q=head.FS.hit(c,0)+core.RV*(26+26*np.sin(np.pi*np.clip(u*1.1,0,1)))[:,None]; horn(Q,w*K_*np.where(u<.2,.8+.2*sm(u/.2),1-np.clip((u-.2)/.8,0,1)**2.1)+1.6,core.RV,wear('dark',.3+i*.21),.3+i*.21,.5,5)
    mass()
    earp=q((441,347),(433,347),(426,340),(420.5,330),(418.5,320),(421,311.5),(428,308),(434,311),(437.5,319),(440,332))
    lp=lambda a,h:[(x,y-h) for x,y in a]+[(x,y+h) for x,y in a[::-1]]
    skinpaint([q((462,300),(480,285),(490,275),(515,268),(550,285),(560,300),(557,335),(541,371),(528,388),(510,400),(487,409),(470,400),(455,385),(445,366),(440,350),(447,322)),earp],out,holes=[E1['white'],E0['white'],q((468,310),(485,309),(502,325),(498,332),(485,322),(468,324)),q((525,334),(540,333),(553,345),(550,354),(535,345),(525,346)),q((468,353),(500,358),(520,372),(512,388),(495,394),(480,388)),q((468,298),(478,290),(500,293),(517,309),(508,312),(488,300)),q((534,322),(545,314),(556,318),(563,332),(553,330)),q((503,348),(514,341),(524,350),(518,363),(504,358)),q((444,316),(460,316),(459,352),(445,350)),q((498,262),(518,262),(520,284),(511,297),(500,292)),q((534,288),(552,280),(560,300),(545,314),(538,322),(530,312))],
        skin_ok=lambda c,l,s:(l>.36)&(c[...,0]>c[...,2]+.10),eyes=[E0,E1],fringe='~',lid='#c18a5f',shade=(.80,.64,.58),fr=0,hair_polys=[q((340,170),(600,170),(600,260),(550,275),(500,262),(455,300),(420,300),(340,340))],
        mix=[('spot',(*q((478,331))[0],62,30,21),None,0,'#d0805c',.40),('spot',(*q((544,354))[0],34,26,25),None,0,'#d0805c',.36),('spot',(*q((519,349))[0],9,16,-8),None,0,'#e3b083',.6),('spot',(*q((490,402))[0],50,14,20),None,0,'#d9a273',.3)],
        mul=[('line',q((443,350),(449,370),(461,390),(478,403)),26,10,(.82,.66,.60),.5),('line',q((468,292),(490,279),(515,272),(548,287)),18,5,(.80,.64,.58),.55),('line',q((452,312),(449,330),(446,350)),16,6,(.80,.64,.58),.5)])
    strips(out)
    C.look=dict(ei0=[.20,.10,.05],ei1=[.72,.40,.16],ei2=[.50,.26,.10],lid=[.74,.52,.36],shine=.35,hi0=[.20,.15,.14],hi1=[.34,.25,.20],hull=[.075,.055,.06])
head_(OUT)
# ================================================================ the pose in the drawing, solved on the shared skeleton
C.CX,C.HZ,C.DD=426.,640.,1250.; C.hairmove=.6
J=dict(Hips=(440,700,-330),Neck=(474,452,0),LeftArm=(560,440,-20),RightArm=(385,430,40),LeftForeArm=(640,480,-60),LeftHand=(712,400,-20),RightForeArm=(250,470,160),RightHand=(145,470,340),LeftLeg=(520,850,0),LeftFoot=(575,1035,180),RightLeg=(400,880,-150),RightFoot=(300,1040,-420))
rig(J,-14.,feet=dict(Left=((.62,.30,.75),(-.35,.90,-.1)),Right=((.10,-.35,.9),(-.1,.9,.35))),prop=dict(torso=.92,shoulder=.98,neck=.8,arm=.96,fore=.96))
atlas_size(1560,1.); print('AT error',{k:(v*C.S).round(3).tolist() for k,v in at.items() if k in('Hips','Spine','Spine1','Spine2','Neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','LeftHandMiddle1')})
TEAL='#6b8f8e'; INK_='#1b1a20'; CREAM='#e4dccb'
rng=np.random.default_rng(3)
def ribs(col,line,n,stripes=(),cream=CREAM):
    """a knitted band: thin ribs, and the two pale stripes of a school jacket"""
    def f(d,W,H):
        d.rectangle((0,0,W,H),fill=col)
        for a,b in stripes: d.rectangle((0,a*H,W,b*H),fill=cream); d.line([(0,a*H),(W,a*H)],fill=INK_,width=2); d.line([(0,b*H),(W,b*H)],fill=INK_,width=2)
        for k in range(n): x=(k+.5)*W/n; d.line([(x,H*.04),(x+W/n*.2,H*.96)],fill=line,width=2)
    return f
# ---- the jacket, open and wide. its picture goes around her: from her left front edge, over the back, to her right front edge
def snapline(d,W,H):
    d.rectangle((0,0,W,H),fill=TEAL)
def jacketpic():
    L=[]; F=[]; G=[]
    for g in(0,1):
        m=lambda *P:[(x if g==0 else 1-x,y) for x,y in P]
        F+=[(m((.05,.0),(.10,.02),(.09,.25),(.06,.5),(.04,.75),(.045,.4)),.75),(m((.20,.12),(.27,.10),(.285,.32),(.25,.55),(.235,.35)),.85),(m((.10,.62),(.20,.58),(.24,.70),(.17,.80),(.08,.84),(.13,.72)),.7),(m((.26,.55),(.33,.50),(.35,.80),(.28,.86),(.30,.68)),.7)]
        G+=[(m((.115,.10),(.18,.08),(.17,.24),(.14,.40),(.12,.28)),.7),(m((.17,.44),(.21,.42),(.20,.56),(.15,.66),(.16,.54)),.55),(m((.34,.14),(.40,.13),(.41,.34),(.37,.46),(.36,.28)),.5)]
        L+=[(m((.035,.0),(.035,.45),(.035,.985)),2.2),(m((.22,.16),(.245,.28),(.225,.40)),2.6),(m((.255,.20),(.262,.30),(.25,.38)),2),(m((.11,.66),(.17,.62),(.225,.64)),2.4),(m((.09,.80),(.15,.77),(.20,.79)),2.2),(m((.29,.58),(.31,.70),(.29,.82)),2.4),(m((.06,.30),(.075,.42),(.07,.50)),1.8)]
    F+=[([(.42,.0),(.58,.0),(.57,.08),(.5,.11),(.43,.08)],.8),([(.44,.70),(.50,.60),(.57,.72),(.53,.86),(.47,.86)],.6)]; G+=[([(.455,.18),(.53,.17),(.545,.40),(.49,.52),(.46,.36)],.55)]
    L+=[([(.44,.72),(.48,.64),(.50,.62)],2.2),([(.56,.74),(.53,.66),(.51,.63)],2.2),([(.41,.16),(.5,.185),(.59,.16)],2.)]
    return garment(1000,560,TEAL,F,G,L,dark='#3e5c63',light='#98b8ae')
JK=own(jacketpic())
rows=[(1.176,.070,.052,.066),(1.160,.098,.064,.078),(1.128,.122,.080,.092),(1.06,.124,.100,.104),(.95,.128,.110,.110),(.83,.138,.116,.118),(.74,.156,.128,.142),(.695,.168,.138,.152),(.672,.166,.136,.150)]
op=[(-.046,.046),(-.053,.053),(-.058,.058),(-.068,.066),(-.080,.078),(-.093,.091),(-.108,.106),(-.111,.109),(-.108,.106)]
flatmap=lambda A:(lambda a,t:uv(np.stack([A[2][2]*np.clip(a,.003,.997),A[2][3]*np.clip(t,.004,.996)],-1),A))
jk=coat('jacket',rows,flatmap(JK),open_=op,n=40,m=64,lining='#33515c')
HM=own(garment(900,90,'#587c7f',first=ribs('#587c7f','#3f6066',110,((.18,.32),(.48,.62))),grain=.01))
hm=coat('hem',[(.684,.170,.140,.154),(.670,.170,.141,.154),(.640,.170,.142,.154),(.612,.167,.140,.151)],flatmap(HM),open_=[(-.111,.109),(-.111,.109),(-.110,.108),(-.106,.104)],n=8,m=64,lining='#33515c')
CLp=own(garment(420,60,'#587c7f',first=ribs('#587c7f','#3f6066',60,((.30,.50),)),grain=.01))
cl=coat('collar',[(1.214,.064,.044,.060,0,-.004),(1.196,.072,.050,.066),(1.172,.080,.056,.070)],flatmap(CLp),open_=[(-.040,.040),(-.047,.047),(-.050,.050)],n=8,m=40,lining='#33515c',weights=lambda V:torsoW(V))
for y in(.06,.26,.46,.66,.86):
    for a in(.0165,.9835): disc(jk,a,y,.0085,'#e9e3d6',mat='toon')
for a in(.0165,.9835): disc(hm,a,.45,.0075,'#e9e3d6',mat='toon')
for g in(0,1):                                      # the pocket: a pale slanted strip
    m=lambda *P:[(x if g==0 else 1-x,y) for x,y in P]; lineon(jk,m((.115,.70),(.150,.655),(.190,.615)),17,col=INK_,lift=1.6,taper=False); lineon(jk,m((.117,.698),(.150,.656),(.188,.617)),11.5,col=CREAM,lift=2.6,taper=False)
for n_ in('jacket','hem','collar'): edgeline(n_,w=3.2)
# ---- sleeves in the drawing's own paint
slp=[(405,380),(330,384),(270,395),(214,403),(205,430),(204,470),(215,498),(262,490),(330,492),(372,496),(396,470),(404,430)]
SLV=paint(slp,holes=[],bx=(145,372,410,505),er=3,rg=6,scale=1.7)
srows=[((395,384),(385,492)),((352,384),(352,492)),((300,390),(300,490)),((262,397),(262,489)),((236,401),(238,492)),((222,404),(226,494)),((211,408),(214,493))]
for s in('Left','Right'):
    sl=tube('slv'+s,s,'arm',[(-.115,.016,.030,-.048,0),(-.085,.032,.048,-.040,0),(-.02,.049,.064,-.022,0),(.09,.060,.076,-.008,0),(.22,.064,.079,-.002,0),(.35,.064,.074),(.72,.062,.068),(1.0,.063,.066),(1.35,.064,.064),(1.62,.060,.060),(1.76,.044,.045)],quadmap(srows,SLV,ts=[0,.2,.55,.95,1.3,1.55,1.78],flip=s=='Left'),n=44,m=26,cuff=None,o=0); ringat(sl,.30,2.6); ringat(sl,.32,1.4,col='#3f6066')
CU=own(garment(420,110,'#587c7f',first=ribs('#587c7f','#3f6066',60,((.22,.36),(.52,.66))),grain=.01))
for s in('Left','Right'):
    cu=tube('cuff'+s,s,'arm',[(1.70,.043,.044),(1.76,.040,.041),(1.90,.036,.037),(1.97,.033,.034)],wrapmap(CU,mirror=True),n=10,m=24,cuff='#2b2226',t01=(1.70,1.97)); ringat(cu,.02,3.); ringat(cu,.985,3.)
# ---- the striped shirt
def tee():
    def f(d,W,H):
        d.rectangle((0,0,W,H),fill='#e9e0d6'); n=17
        for k in range(n):
            y=(k+.75)/n*H; x=np.linspace(0,W,60); up=y+np.sin(x/W*7+k*.5)*H*.0035; d.polygon([*zip(x,up),*zip(x[::-1],(up+H/n*.40)[::-1])],fill='#94817a')
    return garment(560,470,'#e9e0d6',[([(.0,.55),(.10,.45),(.22,.55),(.16,.70),(.03,.78)],.55),([(.28,.0),(.45,.05),(.42,.40),(.33,.75),(.30,.4)],.7),([(.5,.3),(.62,.2),(.66,.6),(.55,.85),(.52,.6)],.6),([(.0,.9),(.5,.86),(1,.9),(1,1),(0,1)],.5)],[([(.06,.12),(.16,.10),(.18,.28),(.08,.36)],.5)],[([(.30,.30),(.24,.42),(.14,.50)],2,'#6b5a55'),([(.34,.52),(.26,.62),(.14,.68)],2,'#6b5a55'),([(.02,.80),(.14,.76),(.26,.80)],2,'#6b5a55')],dark='#a99a9b',light='#fbf3ea',first=f)
TEE=own(tee()); wm=lambda A:wrapmap(A,mirror=True)
tq=coat('tee',[(1.190,.070,.046,.058),(1.165,.098,.058,.066),(1.13,.112,.070,.074),(1.05,.112,.086,.082),(.95,.112,.092,.086),(.85,.118,.094,.090),(.76,.130,.100,.102),(.715,.137,.106,.108),(.690,.132,.100,.102)],wm(TEE),n=34,m=40)
s_=lambda *v:[x/C.S for x in v]
def NL(a): x,y,z=np.sin(a)*(.058+.002*np.cos(a)),1.166-.026*np.maximum(0,np.cos(a))**1.5+.018*np.maximum(0,-np.cos(a)),np.cos(a)*(.060 if np.cos(a)>0 else .040)+.002; return x/C.S,y/C.S,z/C.S
neckline('tee',NL); edgeline('tee',sides=())
# ---- wide dark trousers that end above the ankle
GREY='#4d4b4a'
def tro():
    F=[([(.0,.0),(.5,.0),(.30,.05),(.10,.07)],.7),([(.34,.08),(.50,.12),(.47,.30),(.40,.46),(.36,.40),(.40,.24)],.65),([(.62,.10),(.74,.08),(.76,.35),(.68,.52),(.66,.34)],.6),([(.02,.50),(.20,.47),(.36,.52),(.30,.555),(.14,.535)],.8),([(.05,.60),(.20,.58),(.33,.615),(.18,.635)],.6),([(.44,.60),(.58,.64),(.64,.80),(.56,.93),(.54,.78)],.7),([(.0,.88),(.20,.85),(.40,.90),(.30,1.),(.0,1.)],.7),([(.75,.80),(.95,.78),(1.,1.),(.75,1.)],.6)]
    G=[([(.10,.14),(.20,.12),(.23,.30),(.16,.42),(.12,.30)],.45),([(.08,.66),(.20,.65),(.24,.76),(.14,.82)],.4),([(.84,.16),(.93,.18),(.92,.44),(.86,.46)],.35)]
    L=[([(.36,.10),(.44,.24),(.40,.42)],2.4),([(.03,.505),(.18,.475),(.34,.52)],2.6),([(.07,.60),(.22,.585),(.32,.615)],2.2),([(.44,.60),(.57,.68),(.60,.84)],2.6),([(.10,.88),(.20,.85),(.36,.885)],2.4),([(.02,.94),(.14,.915),(.24,.94)],2.),([(.66,.22),(.72,.38),(.68,.52)],2.4),([(.5,.0),(.5,.4),(.5,1.)],1.8),([(.80,.88),(.9,.85),(.98,.88)],2.2)]
    return garment(620,720,GREY,F,G,L,dark='#2b2a2c',light='#6b675f',ink='#141318')
TR=own(tro())
coat('hips',[(.745,.122,.092,.098),(.715,.128,.098,.104),(.66,.142,.106,.112),(.60,.148,.110,.120),(.555,.138,.100,.118)],lambda a,t:wm(TR)(a,np.asarray(t)*.22),n=16,m=36)
for s in('Left','Right'):
    lg=tube('leg'+s,s,'leg',[(-.10,.066,.100,.000),(.06,.074,.106,.002),(.22,.080,.106,.004),(.40,.084,.100,.006),(.80,.078,.088,.004),(1.0,.076,.086,.003),(1.22,.076,.085,.002),(1.40,.077,.084),(1.52,.071,.076),(1.575,.053,.056)],wm(TR),n=44,m=28,t01=(-.10,1.58))
RB=own(garment(300,90,'#3f3d3e',first=ribs('#3f3d3e','#26262b',44),grain=.01))
for s in('Left','Right'): rb=tube('rib'+s,s,'leg',[(1.54,.055,.058),(1.60,.052,.055),(1.67,.049,.052),(1.715,.047,.050)],wm(RB),n=8,m=24,cuff='#201c22',t01=(1.54,1.715)); ringat(rb,.02,2.6); ringat(rb,.98,2.8)
for x0,(a,b,c) in((-.016,(-.034,.668,.004)),(.016,(.036,.664,.004))):          # the drawstring: a loop and an end on each side
    g=np.sign(x0); W_=dict(Hips=1.); pipe('string',[(g*.004,.716,.112),(g*.024,.728,.114),(g*.040,.706,.120),(g*.030,.682,.124),(g*.010,.704,.116)],.0032,W_,col='#8d8a86',k=6,n=18); pipe('string',[(g*.004,.714,.114),(g*.012,.688,.122),(g*.018,.650,.130),(g*.026,.612,.128)],.0032,W_,col='#8d8a86',k=6,n=14)
# ---- bare shins, one sock of each pair, and shoes that shine from below
for s in('Left','Right'): tube('shin'+s,s,'leg',[(1.55,.040,.044),(1.75,.036,.039),(1.98,.030,.033)],None,n=10,m=18,mat='toon',C_=SKIN)
def sockL(d,W,H):
    d.rectangle((0,0,W,H),fill='#f1dfe0')
    for k in range(-6,12): x=k*W/6; d.polygon([(x,H),(x+W/12,H),(x+W/12+W*.34,0),(x+W*.34,0)],fill='#cf6f8c')
    d.rectangle((0,0,W,H*.12),fill='#cf6f8c')
def sockR(d,W,H):
    d.rectangle((0,0,W,H),fill='#2f9a94')
    for r in range(9):
        for k in range(12): x=(k+(r%2)*.5)*W/12; y=(r+.3)*H/9; d.polygon([(x,y),(x+W/40,y-H/40),(x+W/20,y),(x+W/40,y+H/40)],fill='#63c0b5')
    d.rectangle((0,0,W,H*.12),fill='#23807c')
for s,f in(('Left',sockL),('Right',sockR)):
    A=own(garment(260,170,'#ffffff',[([(.55,0),(1,0),(1,1),(.62,1),(.5,.5)],.45)],first=f,dark='#9c8fa8',grain=.01)); sk=tube('sock'+s,s,'leg',[(1.795,.0405,.044),(1.84,.041,.045),(1.95,.039,.044),(2.06,.040,.046)],wrapmap(A,off=.25,mirror=True),n=12,m=22,t01=(1.80,2.06)); ringat(sk,.02,2.8)
def shoepic():
    i=Image.new('RGB',(780,450),'#ab9c86'); d=ImageDraw.Draw(i); X=lambda *P:[(x*780,y*450) for x,y in P]; pl=lambda P,c,w=5:(d.polygon(X(*P),fill=c),d.line(X(*P,P[0]),fill=INK_,width=w,joint='curve') if w else None)
    pl([(0,0),(.40,0),(.44,.28),(.30,.60),(.0,.62)],'#8f8172',0); pl([(.0,.10),(.13,.06),(.17,.34),(.12,.62),(.0,.62)],'#7e7264'); pl([(.0,.40),(.17,.44),(.30,.56),(.48,.64),(.48,.72),(.0,.70)],'#5f7f92'); pl([(.22,.16),(.40,.22),(.36,.52),(.26,.50)],'#c3b49a'); pl([(.27,.22),(.36,.25),(.335,.44),(.285,.43)],'#a9c4cb',4)
    pl([(.80,.50),(.88,.44),(1.0,.52),(1,.74),(.74,.74),(.75,.60)],'#bfae93'); pl([(.44,.30),(.52,.34),(.70,.56),(.72,.74),(.56,.74),(.52,.54)],'#9a8b77')
    for k in range(5): x,y=.455+k*.055,.24+k*.062; d.line(X((x,y),(x+.09,y+.05)),fill=INK_,width=20); d.line(X((x,y),(x+.09,y+.05)),fill='#e2d6bf',width=11)
    d.rectangle((0,.72*450,780,.84*450),fill='#ece4da'); d.line(X((0,.72),(1,.72)),fill=INK_,width=6); d.line(X((.08,.79),(.4,.765),(.95,.79)),fill='#c9bfb4',width=4); d.rectangle((0,.84*450,780,450),fill='#b13a68'); d.line(X((0,.84),(1,.84)),fill='#7d2248',width=5)
    for k in range(9): x=.05+k*.112; d.line(X((x,.915),(x+.03,1)),fill='#ff9dcb',width=9)
    d.line(X((0,.915),(1,.915)),fill='#ff9dcb',width=6)
    return i.resize((390,225),Image.LANCZOS)
SH=own(shoepic())
for s in('Left','Right'):
    o=boot(s,SH,scale=1.06,wo=(8,30,40,39,38,45,45,31,9),wi=(8,30,38,34,33,40,41,31,9),top=(62,98,106,102,82,64,54,43,24),lift=(12,3,0,3,13)); V=o['v'].reshape(34,30,3); N=o['n'].reshape(34,30,3); W=o['w'].reshape(34,30,-1)
    side=lambda j,z0,z1:[(V[i,j],N[i,j],W[i,j]) for i in range(z0,z1)]; h=.0150/C.S      # the line of light runs around the sole, where it meets the pale layer
    def atH(i,g):
        r=range(8) if g>0 else range(15,7,-1); r=[k%30 for k in(range(-6,8) if g>0 else range(21,7,-1))]; y=V[i,r,1]; k=int(np.argmin(np.abs(y-V[i,:,1].min()-h))); return V[i,r[k]],N[i,r[k]],W[i,r[k]]
    tip=lambda i,z:(np.array([V[i,:,0].mean(),V[i,:,1].min()+h,(V[i,:,2].max() if z>0 else V[i,:,2].min())+z*2.]),np.array([0,0,float(z)]),W[i,0])
    loop=[tip(0,-1)]+[atH(i,1) for i in range(1,32)]+[tip(33,1)]+[atH(i,-1) for i in range(31,0,-1)]+[tip(0,-1)]; a,b,c=(np.array([l[k] for l in loop]) for k in range(3)); a=np.stack([GF(a[:,k],1.2,mode='wrap') for k in range(3)],1)
    rail3(a,b,np.full(len(a),8.5),c,'#8f2450',1.,2.2,name='soled'); rail3(a,b,np.full(len(a),4.6),c,'#ff8fc0',1.,3.4,name='sole',o=4); PARTS[-1]['m']='glow'
    f=o['v'][o['f'][0][0]]*0; z=lambda i,j:(V[i,j],N[i,j],W[i,j])
    for k in range(5):
        i0=13+k*2; p=[V[i0,4]+N[i0,4]*4,V[i0,7]+N[i0,7]*7,V[i0+1,8]+N[i0+1,8]*7,V[i0+1,11]+N[i0+1,11]*4]; cord3('lace',cr_(np.array(p),12),3.2,wt(12,**{s+'Foot':1.}) if False else s+'Foot',None,'#d9ccb3',6,'toon')
    for g in(1,-1): t0=V[13,7]+N[13,7]*8; cord3('lace',cr_(np.array([t0,t0+np.array([g*22,16,10]),t0+np.array([g*38,2,18]),t0+np.array([g*24,-6,16]),t0+np.array([g*4,2,4])]),16),2.8,s+'Foot',None,'#d9ccb3',6,'toon')
# ---- headphones around the neck
W2=dict(Spine2=.8,Neck=.2)
for g in(1,-1):
    c=np.array([g*.074,1.142,.078]); a=nz(np.array([g*.80,.08,.62]))
    lathe('cup',c,a,[(-.026,.004),(-.026,.026),(-.020,.034),(-.008,.036),(.0,.032)],col='#1d1c21',mat='toon',W=W2); lathe('cup',c,a,[(-.004,.030),(.002,.038),(.012,.038),(.017,.034),(.017,.030),(.013,.029),(.013,.022),(.019,.020),(.021,.012),(.021,.002)],col='#6a6d76',mat='metal',W=W2); lathe('cupr',c,a,[(.0165,.0345),(.0185,.0335),(.0185,.0305),(.0165,.0295)],col='#26262c',mat='toon',W=W2)
    pipe('arm',[c+a*.006+[0,.034,-.004],(g*.090,1.196,.040),(g*.088,1.206,.010)],.0065,W2,col='#55585f',mat='metal',flat_=.6)
pipe('bow',[(.089,1.200,.018),(.082,1.214,-.026),(.050,1.224,-.066),(0,1.228,-.080),(-.050,1.224,-.066),(-.082,1.214,-.026),(-.089,1.200,.018)],.0085,W2,col='#2c2c33',k=8,n=40,flat_=.55)
neck2(SKIN,'#a06a45',top=(.040,-.016),rad=.038,flare=.004,line='#5b2f20')
hands(SKIN,wrist=(-.016,-.006,.006,.018,.028,.036)); handlife(['handLeft','handRight'],ao=.55,tip='#c9775a')
C.views=dict(head=(320,150,660,490),body=(40,100,852,912))
take_head(); write(OUT)
