"""the roof surfer: orange hair in the wind, a clear raincoat, a leg of metal and light. her drawing is character-1.png"""
import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','kit')); from head import *; from rest import *; from locks import strips,wear,curl,lap,even,NS; import core,head
OUT=f'{core.WORK}/surfer'; os.makedirs(OUT,exist_ok=True)
# ================================================================ the head, in the places of the drawing
X0,Y0,SZ=335,165,370; K_=1400/SZ; q=lambda *P:[((x-X0)*K_,(y-Y0)*K_) for x,y in P]
SKIN='#f0c3a0'
RAMPS=dict(dark=(3,['#c97a4f','#bd6c47','#a95a3f','#924839']),mid=(4,['#cf8156','#cb7a50','#c06e49','#ab5a40']),warm=(3,['#d2865a','#d2855a','#d38858','#dc9864']))
def head_(out):
    setup(name='surfer',pic=f'{core.DRAW}/character-1.png',crop=(X0,Y0,SZ),psi=-30.,dele=-3.,roll=-16.,U0=q((595,0))[0][0],V0=q((0,373))[0][1],fitpsi=3.,hairw=(.26,.25))
    fitface(q((627,396),(622,411),(618,425),(610,440),(600,452),(586,465),(572,474),(560,477.5)),q((548,474),(535,466),(518,456),(506,445)))
    fithair(q((465,222),(500,208),(540,203),(580,212),(612,230),(640,252)),c0=q((540,330))[0])
    setface(W=[*Fc.W[:3],343,325,314,298,262,212,142,121],J=[402,397,383,350,268,214,198],nose=(4,42,140,20,19)); calm(46); face(SKIN); volume(); FS=head.FS
    E1=dict(white=q((537.6,363),(540.4,358.6),(546,356),(553,354.8),(561,354.8),(568,357),(572.8,361.6),(574.8,368),(571.8,376),(565.4,382.4),(557.6,383.6),(549,380.6),(541.6,372.6)),upper=3,iris=(*q((560.6,369.8))[0],39,51,0),pupil=(*q((560.4,369.6))[0],14.5,21),hi=(*q((566.2,364.4))[0],7.5,10.5,0),hi2=(*q((554.4,376))[0],7,6),
        lash=q((529.8,355.4),(534.4,355.6),(538,351.8),(540,349.8),(545.6,350.4),(553,348.8),(561,349),(569.4,352),(575.4,357),(581.4,361.4),(576.8,361.8),(577.6,368.6),(574.8,367.4),(572.6,361.4),(567.6,357.2),(560,354.8),(551,355),(544,357.2),(539.8,361),(539.4,368),(535.8,364.8),(533,358.6)),crease=q((553,347.4),(561,346),(570,347.6),(577,351.4),(581.4,357.4)),cw=6,low=q((544,377.6),(551,382.4),(558,384.6),(563,385)))
    # her other eye is so narrow in the drawing that it can't be traced: it is the same eye, on the other side of the face
    mir=lambda P:[tuple(x) for x in toimg(FS.hit(np.array(P,float))*[-1,1,1])]
    def other(E):
        r={k:mir(E[k]) for k in('white','lash','crease','low')}; c=np.array(E['iris'][:2]); c2=np.array(mir([c])[0]); rx=np.linalg.norm(np.array(mir([c+[E['iris'][2],0]])[0])-c2); r['iris']=(*c2,rx,E['iris'][3],E['iris'][4]); f=rx/E['iris'][2]
        for k in('pupil','hi','hi2'): v=E[k]; d=(np.array(v[:2])-c)*[f*(-1 if k=='pupil' else 1),1]; r[k]=(*(c2+d),v[2]*f,*v[3:])
        return dict(r,upper=E['upper'],cw=E['cw'])
    E0=other(E1)
    eye(E0,0,low='#7a4432',crease='#6e3626',lash='#241110'); eye(E1,1,low='#7a4432',crease='#6e3626',lash='#241110')
    b1,b2=q((541,331.4),(550,328.8),(560,329),(572,331),(582.4,335),(592,342)),q((543,332.8),(551,331.4),(560,332.4),(571,334.6),(580.6,338.8),(589.6,344.8))
    for m in(lambda P:P,mir): brow(m(b1),m(b2),'#6b3626','#4c2218',3)
    # the nose and the mouth, read off the drawing at 8 times its size. in the drawing they are the thinnest lines of all, so here they are as thick as the lash line of the decoder's nose
    nose_lines(q((602.2,398.4),(604.2,403.4),(607.8,409),(609.8,413.4),(608,417.4),(603,421.6),(598,425.4)),(2.6,4.4,5.2,6.8,7.2,6,2.6),'#5c2a1d',hole=q((588.8,419),(591.8,417.8),(595,418.6)),hw=7,
        under=q((591,419.6),(598,418.6),(605,416.4),(608.4,416.6),(603,421.6),(597.6,425),(592.4,423.4)),shade='#d9977a',sa=.8,hi=q((604.4,405.6),(607,409.6),(607.4,413),(605,414),(603,410.4)),light='#ffe3cb',la=.5)
    mouth_open(q((558,438.2),(564,437),(570,436.8),(578,436),(585,437),(590,439.6),(586,443.8),(580.4,447.8),(574,448.6),(566.6,446),(561.6,442.2)),teeth=q((570,437.4),(578,436.8),(586,438.4),(588,440),(581,441.4),(574,440.8)),tongue=q((561.6,441),(569,440.4),(577.6,442.4),(580,447),(574,448),(566,445.2)),shut=q((559,441),(568,443),(579,442.6),(589,440.2)),dark='#5a2521',white='#fbf4ec',red='#d17f70',ink='#3a1411',w=8,lip=q((562.4,453.4),(568,454.6),(576,454.2),(572.6,457.8),(567,458.2)),lipc='#c47a62')
    ribbon('mc',FS,q((555.8,438.4),(559,438),(562.6,437.6)),[3,10,5],'#3a1411',4.4); ribbon('mc',FS,q((586,438),(589.6,439.6),(591.8,440.2)),[5,9,3],'#3a1411',4.4); ribbon('lipl',FS,q((562,453.2),(568,454.8),(576.4,454)),[2,6,2],'#9a523f',3.4)
    hatch([q((539,389),(543,395)),q((544.6,390),(549,397)),q((550,391.6),(553.4,397))],'#d98468',4,.75)
    jawline('#3a1712',11,under='#c48a72')
    earp=q((469,389),(462,384),(456,373),(452.5,360),(453,347),(458,337),(466,332.6),(473,335),(478,343),(479,355),(476,370))
    ear(earp,[(q((458,358),(457,347),(461,339.6),(467,338),(473,343),(475,352)),5.5),(q((475,352),(473,360),(467,362),(464,369),(469,374)),4.5),(q((461,362),(466,352),(471,352)),4)],skin='#e6b08e',line='#6b3224',sh=Card(q((466,360))[0],-262,26),w=11,rim=earp[1:]+[q((474,376))[0]])
    # ---- the hair starts at one place over her forehead, and the wind takes it back
    strips(out,RAMPS,light=1.12,shine=(.30,.085,'#ffd3a0',.68),dark=(.87,.80,.81),fine=.38); HSd=head.HS; rng=np.random.default_rng(12); U=rng.uniform
    c0=np.array([0,120.,-240.]); Ht=np.array([hpt(np.radians(a),y) for y in np.linspace(-668,330,90) for a in np.linspace(-180,177.5,144)]); from scipy.spatial import cKDTree; KD=cKDTree(nz(Ht-c0)); RR=np.linalg.norm(Ht-c0,axis=1)
    def on(D,l): D=nz(D); dd,ii=KD.query(D,k=6); w=1/(dd+.01); return c0+D*((RR[ii]*w).sum(1)/w.sum(1)+l)[:,None]
    wh=HSd.hit(q((604,250)))[0]; dw=nz(wh-c0)
    def flow(a,y,w,l0,l1,flip,kind,seed,st=.0,swing=0.,n=26,ln=None,**kw):
        """from the crown to the place (a, y) at the hem, then out into the air"""
        fl=ln or flip_len; e=hpt(np.radians(a),y); d1=nz(e-c0); om=np.arccos(np.clip(dw@d1,-1,1)); u=np.linspace(st,1,14); D=(np.sin((1-u)*om)[:,None]*dw+np.sin(u*om)[:,None]*d1)/np.sin(om); sd=nz(np.cross(dw,d1)); D=D+sd*(np.sin(np.pi*u)*swing)[:,None]; P=on(D,0); P=c0+(P-c0)*(1+((l0+(l1-l0)*u**1.5)/np.linalg.norm(P-c0,axis=1))[:,None]); t=nz(P[-1]-P[-2]); o=nz((P[-1]-np.array([0,P[-1][1],Hs.ZC]))); ex=[P[-1]+(t+o*flip*.20)*fl*.5,P[-1]+(t*.92+o*flip*.62+np.array([0,.10*flip,-.12]))*fl]; lap(np.r_[P,ex],w,kind,seed,n=n,**kw)
    flip_len=100; N=0; kn=lambda a:'warm' if U()<(.55 if 0<a<120 else .12) else 'mid' if U()<.72 else 'dark'
    for i,(y0,y1,a0,step,w,l0,l1,st) in enumerate([(205,262,100,12,150,2,14,.20),(110,175,96,15,168,10,34,.12),(10,80,92,22,186,18,50,.05),(-140,-50,84,27,200,24,56,.0)]):
        for a in np.arange(a0,361-a0,step): flow(a+U(-4,4),U(y0,y1),w*U(.85,1.15),l0,l1+U(0,16),U(.1,.75),kn(a) if i else 'dark',U(),st,U(-.05,.05)); N+=1
    HF=lambda a:np.interp(np.abs(a),[0,30,52,66,84],[-250,-232,-160,-90,-20])      # and to the face: the roots that the fringe lies on
    for a in np.r_[np.arange(-90,91,15.)]: flow(a+U(-2,2),HF(a)-U(20,34),U(140,160),0,U(6,12),.0,kn(a),U(),.02,U(-.04,.04),n=16,ln=30)
    def fr(P,w,kind='mid',l0=20,l1=24,seed=None,far=0,both=False,**kw):
        """a lock over the face or before the ear, in the places of the drawing"""
        c=cr_(q(*P),26); u=np.linspace(0,1,26); a=HSd.hit(c,0)@core.RV; b=FS.hit(c,0)@core.RV; b=np.where(np.isfinite(b),b,b[np.isfinite(b)].mean()); base=fromimg(c,0.); z=(np.minimum(a,b+34)-base@core.RV); z=np.maximum(GF(z,2.5),b-base@core.RV+14); P_=base+core.RV*(z+l0*np.sin(np.pi*u)*.5+far*u)[:,None]; lap(P_,w*K_,kind,U() if seed is None else seed,up=core.RV,n=20,**kw)
        if both: lap(P_*[-1,1,1],w*K_*.9,'warm',U(),up=np.array(core.RV)*[-1,1,1],n=20)
    for P,w,kd in [(((602,250),(575,272),(545,300),(525,322),(505,336),(498,338)),36,'mid'),(((604,250),(588,282),(566,312),(546,336),(534,342)),36,'mid'),(((606,250),(600,285),(592,318),(585,346),(581,373)),34,'warm'),(((608,250),(615,285),(612,320),(604,345),(594,366)),30,'warm'),(((610,250),(634,285),(643,325),(643,360),(633,396)),33,'warm'),(((612,250),(645,280),(664,315),(673,350),(668,374),(658,392)),32,'warm'),(((614,250),(650,275),(674,315),(683,350),(677,378)),13,'warm'),
        (((641,330),(641,375),(630,418),(611,452),(601,476),(607,494)),25,'warm'),(((645,360),(648,400),(652,432),(648,452),(636,464)),11,'warm'),(((646,380),(654,402),(663,418),(672,420)),8,'mid')]: fr(P,w,kd,far=-230 if P[-1][0]>600 and P[-1][1]>410 else 0,both=P[-1][0]<520)
    for g in(-1,1):                                  # the long locks before the ears hang free of the jaw
        side=lambda d,o,z:np.array([g*(float(Fc.w(min(d,220)))+o),-d,z])
        for z,o,w,t,kd in((-60,30,158,335,'mid'),(-124,30,130,362,'mid' if g<0 else 'warm'),(6,24,70,150,'mid')): P=np.r_[on(np.array([nz(dw*(1-u)+nz(side(-230,60,z-20)-c0)*u) for u in(.05,.4,.75)]),14),[side(-230,46,z-10),side(-90,o+6,z),side(60,o+2,z+4),side(t*.72,o-10,z+16),side(t,o-34-(20 if t>200 else 0),z+34)]]; lap(P,w,kd,U(),n=24,a=.5)
    def air(P,w,kind='warm',base=-20,dz=-20,**kw):
        c=cr_(q(*P),30); r0=HSd.hit(c[:1])[0]; d0=(r0-fromimg(c[0],0.))@core.RV+base; u=np.linspace(0,1,30); lap(fromimg(c,0.)+core.RV*(d0+dz*u)[:,None],w*K_,kind,U(),root=.10,up=core.RV,n=20,**kw)
    for P,w,kd in [(((615,255),(632,246),(645,232),(643,215),(630,200),(612,191),(592,190)),10,'warm'),(((520,212),(490,204),(455,208),(430,222),(415,240)),9,'mid'),(((640,250),(660,280),(676,296),(700,300)),9,'warm'),(((510,225),(460,246),(420,256),(396,247),(384,232),(388,217)),19,'mid'),(((490,255),(430,264),(385,280),(364,298),(362,318)),24,'mid'),(((470,280),(415,298),(385,318),(371,338),(371,351)),22,'mid'),(((458,304),(418,322),(396,342),(383,360),(384,372)),22,'dark'),(((452,322),(428,342),(414,362),(408,380)),20,'dark'),(((452,346),(430,366),(420,384),(427,400)),20,'dark')]: air(P,w,kd,**(dict(base=-70) if P[0][1]>300 else {}))
    HB=lambda an:np.interp(np.abs(np.mod(np.asarray(an)+180,360)-180),[0,30,52,66,78,88,96,103,112,140,180],[-300,-290,-230,-180,-125,-75,30,150,190,195,195]); an=np.linspace(-180,180,73); s=np.linspace(0,1,22)**1.2; V=np.array([hpt(np.radians(an),-668+(HB(an)+668)*u,-2-6*sm((u-.45)/.4)) for u in s]).reshape(-1,3); fq=quads(22,73,False); o=V-np.array([0,0,Hs.ZC]); A=np.zeros((len(V),4)); A[:,0]=.5; A[:,1]=.3; A[:,3]=-2; tri=np.abs(np.mod(np.tile(an,22)/16,2)-1); add('cap','hair',V,face_out(V,fq,o),np.concatenate([np.array([.55,.47,.52])*(1-.42*sm((np.repeat(s,73)-.35)/.3))[:,None],np.ones((len(V),1))],1),A,t=np.stack([(.08+2.84*tri)*1400/NS,(.45+.4*np.repeat(s,73))*1400],1)); add('hull','hull',V,face_out(V,fq,o),np.r_[hexc(EDGEC)*.8,1])
    skull('#96503a')
    skinpaint([q((500,330),(540,320),(600,320),(640,350),(636,380),(627,396),(618,425),(600,452),(572,474),(560,477),(535,466),(506,445),(492,410),(492,360)),earp],out,holes=[E1['white'],E1['lash'],E0['white'],E0['lash'],q((552,432),(594,432),(592,448),(570,452),(554,445)),q((596,396),(616,400),(614,424),(596,430)),q((538,326),(565,322),(597,340),(597,350),(565,338),(540,340)),q((490,320),(620,320),(612,370),(598,378),(575,376),(580,350),(560,335),(530,345),(505,345)),q((475,320),(510,330),(506,400),(500,482),(480,480)),q((616,350),(650,350),(650,370),(616,366)),q((630,380),(640,380),(630,440),(604,470),(612,440)),q((560,451),(580,451),(576,461),(562,461)),q((558,466),(588,446),(634,396),(642,430),(616,472),(584,488),(558,486)),q((495,420),(515,440),(545,468),(530,474),(500,450))],
        skin_ok=lambda c,l,s:(l>.52)&(c[...,0]>c[...,2]+.10)&(s<.52),eyes=[E0,E1],fringe='~',lid='#dc9f82',shade=(.88,.72,.70),fr=0,hair_polys=[q((340,170),(690,170),(690,320),(630,330),(600,318),(545,318),(500,335),(470,320),(340,420))],
        mix=[('spot',(*q((546,394))[0],50,24,16),None,0,'#ec957a',.5),('spot',(*q((617,414))[0],18,24,10),None,0,'#ee9f86',.36),('spot',(*q((596,408))[0],22,26,-14),None,0,'#eda489',.42),('spot',(*q((566,470))[0],50,14,16),None,0,'#ffd9b8',.2)],
        mul=[('line',q((500,345),(540,338),(575,344),(605,352),(634,366)),24,6,(.90,.74,.72),.55),('line',q((497,360),(498,405),(508,444),(535,464)),26,10,(.88,.74,.74),.5)])
    strips(out,RAMPS,light=1.12,shine=(.30,.085,'#ffd3a0',.68),dark=(.87,.80,.81),fine=.38)
    C.look=dict(ei0=[.22,.13,.05],ei1=[.86,.64,.26],ei2=[.62,.42,.14],lid=[.90,.68,.56],shine=.5,hi0=[.36,.16,.12],hi1=[.52,.24,.16],hull=[.30,.11,.075],hullw=.0008,linew=.0015)
head_(OUT)
C.CX,C.HZ,C.DD=426.,640.,1300.; C.hairmove=.8
J=dict(Hips=(260,800,-250),Neck=(505,500,0),LeftArm=(560,560,-60),RightArm=(330,540,60),LeftForeArm=(560,750,-120),LeftHand=(590,920,0),RightForeArm=(190,650,40),RightHand=(330,850,200),LeftLeg=(630,800,120),LeftFoot=(560,960,-150),RightLeg=(450,960,250),RightFoot=(570,1350,200))
rig(J,-30.,prop=dict(torso=.92,shoulder=1.0,neck=.80,arm=.97,fore=.97,leg=.98,shin=.98))
atlas_size(1700,1.); print('AT error',{k:(v*C.S).round(3).tolist() for k,v in at.items() if k in('Hips','Spine2','Neck','Head','LeftArm','LeftForeArm','LeftHand','LeftUpLeg','LeftLeg','LeftFoot')})
INK_='#17161c'; wm=lambda A,**k:wrapmap(A,mirror=True,**k); flatmap=lambda A:(lambda a,t:uv(np.stack([A[2][2]*np.clip(a,.003,.997),A[2][3]*np.clip(t,.004,.996)],-1),A)); TEAL='#35b3b5'
# ---- the hoodie
NV='#40414e'
HP=own(garment(560,520,NV,[([(.0,.62),(.30,.62),(.36,.88),(.0,.90)],.35),([(.0,.94),(1,.94),(1,1),(0,1)],.5)],[([(.07,.14),(.16,.10),(.18,.26),(.10,.34)],.45)],[([(.02,.60),(.28,.60)],2.2),([(.28,.60),(.335,.74),(.36,.885)],2.4),([(.0,.93),(.5,.93),(1,.93)],2.2)]+[([(x/40,.945),(x/40,.995)],1.2,'#24242e') for x in range(1,40)],dark='#26262f',light='#5b5c69',ink=INK_,folds=shirtfolds(.9)[:3]+shirtfolds(.9)[5:9]))
hq=coat('hoodie',[(1.172,.076,.052,.064),(1.150,.104,.064,.076),(1.12,.118,.078,.086),(1.04,.118,.092,.090),(.94,.118,.096,.092),(.84,.126,.100,.098),(.76,.136,.107,.108),(.715,.140,.108,.110),(.685,.130,.098,.102)],wrapmap(HP,off=.0,mirror=True),n=36,m=40)
def NL(a): x,y,z=np.sin(a)*.056,1.166-.060*np.maximum(0,np.cos(a))**2.2+.016*np.maximum(0,-np.cos(a)),np.cos(a)*(.070 if np.cos(a)>0 else .040)+.002; return x/C.S,y/C.S,z/C.S
neckline('hoodie',NL); edgeline('hoodie',sides=())
HD=own(garment(420,140,NV,[],[([(.1,.1),(.4,.05),(.42,.3),(.12,.4)],.5),([(.6,.1),(.85,.08),(.86,.34),(.62,.36)],.5)],dark='#26262f',light='#62636f',ink=INK_,folds=[([(.0,.5),(.25,.42),(.5,.5)],8),([(.3,.8),(.5,.66),(.8,.78)],-8),([(.6,.45),(.8,.55),(1,.45)],7)]))
tw=lambda Q:torsoW(Q)
pipe('hoodr',[(0,1.112,.092),(.024,1.132,.086),(.056,1.160,.060),(.082,1.186,.018),(.080,1.204,-.040),(.045,1.200,-.086),(0,1.196,-.100),(-.045,1.200,-.086),(-.080,1.204,-.040),(-.082,1.186,.018),(-.056,1.160,.060),(-.024,1.132,.086),(0,1.112,.092)],.02,tw,k=12,n=60,flat_=.72,rs=[.010,.018,.026,.032,.038,.044,.046,.044,.038,.032,.026,.018,.010],A=HD,mat='cloth')
block('hoodb',(0,1.120,-.128),np.eye(3),(.205,.170,.075),tw,HD,(.0,.1,1.,.8),bev=.62,taper=(.62,1.05),n=11,m=24)
for g in(1,-1):
    pipe('cord',[(g*.030,1.118,.100),(g*.036,1.070,.110),(g*.034,1.005,.114),(g*.040,.950,.116)],.0042,tw,col=TEAL,k=6,n=16); lathe('eyelet',(g*.030,1.120,.099),(g*.3,.2,1),[(-.004,.007),(.003,.0075),(.004,.004)],col='#b9bcc2',mat='metal',W=tw,m=12)
SLP=own(garment(320,420,NV,[],[([(.10,.10),(.24,.08),(.26,.34),(.14,.36)],.45)],dark='#26262f',light='#5b5c69',ink=INK_,folds=[([(.05,.26),(.18,.33),(.34,.30)],7),([(.60,.16),(.50,.30),(.36,.40)],-8),([(.06,.50),(.22,.46),(.40,.54)],8),([(.95,.48),(.75,.54),(.56,.50)],7),([(.08,.62),(.24,.60),(.40,.66)],-6),([(.60,.72),(.44,.78),(.26,.76)],7),([(.05,.88),(.22,.85),(.44,.90)],6)]))
arm_=lambda d:[(-.115,.014+d,.028+d,-.048),(-.085,.030+d,.046+d,-.040),(-.02,.044+d,.059+d,-.022),(.09,.052+d,.066+d,-.008),(.28,.054+d,.066+d,-.002),(.70,.050+d,.055+d),(1.0,.049+d,.052+d),(1.35,.047+d,.048+d),(1.66,.042+d,.043+d)]
RIBN=own(garment(300,90,'#363744',first=lambda d,W,H:(d.rectangle((0,0,W,H),fill='#363744'),[d.line([((k+.5)*W/40,4),((k+.5)*W/40,H-4)],fill='#22222b',width=2) for k in range(40)]),grain=.01))
for s in('Left','Right'):
    tube('slv'+s,s,'arm',arm_(0)+[(1.76,.036,.037)],wm(SLP),n=36,m=22,t01=(-.115,1.76)); cu=tube('cuff'+s,s,'arm',[(1.70,.036,.037),(1.76,.034,.035),(1.96,.030,.031)],wm(RIBN),n=7,m=20,cuff='#1b1b22',t01=(1.70,1.96)); ringat(cu,.98,2.8); ringat(cu,.02,2.4)
# ---- the clear raincoat: glass, white edges, and the light that lies on its folds
GL=(.80,.87,.93,.34); WH='#f4f8fb'
rq=coat('rain',[(1.186,.090,.066,.084),(1.162,.118,.080,.100),(1.12,.136,.096,.114),(1.02,.140,.112,.122),(.90,.148,.120,.126),(.76,.164,.130,.142),(.62,.184,.138,.158),(.50,.204,.146,.176)],None,open_=[(-.074,.074),(-.082,.082),(-.090,.090),(-.100,.100),(-.112,.112),(-.130,.130),(-.150,.150),(-.170,.170)],n=30,m=52,mat='glass',C_=GL)
def edge2(q_,w,col,al=1.,off=0,lift=2.,bottom=True):
    n,m=q_['n_'],q_['m_']; V,N,W=q_['v'].reshape(n,m,3),q_['n'].reshape(n,m,3),q_['w'].reshape(n,m,-1)
    for j in((off,-1-off) if q_.get('open') else ()): rail3(V[:,j],N[:,j],np.full(n,float(w)),W[:,j],col,al,lift,both=True)
    if bottom: r=np.arange(m) if q_.get('open') else np.r_[np.arange(m),0]; rail3(V[-1,r],N[-1,r],np.full(len(r),float(w)),W[-1,r],col,al,lift,both=True)
edge2(rq,8.,'#33323a'); edge2(rq,5.4,WH,lift=3.); edge2(rq,5.0,TEAL,off=1,lift=3.2,bottom=False)
sh=lambda q_,P,w,al=.55:lineon(q_,P,w,col=WH,al=al,lift=1.8,name='gleam')
for m_ in(lambda x:x,lambda x:1-x):
    for P,w,al in [([(.10,.10),(.14,.24),(.12,.40)],16,.55),([(.13,.12),(.17,.26),(.155,.40)],6,.7),([(.20,.36),(.23,.52),(.20,.70)],14,.45),([(.11,.55),(.16,.66),(.15,.84)],15,.50),([(.185,.62),(.21,.76),(.19,.92)],7,.7),([(.27,.20),(.29,.40),(.27,.60)],10,.45),([(.33,.55),(.35,.72),(.32,.90)],16,.42),([(.40,.15),(.42,.34),(.40,.52)],12,.42),([(.45,.62),(.46,.78),(.44,.92)],8,.6)]: sh(rq,[(m_(x),y) for x,y in P],w,al)
    pk=[(.095,.66),(.175,.63),(.182,.80),(.102,.835),(.095,.66)]
    for a_,b_ in zip(pk[:-1],pk[1:]): lineon(rq,[(m_(a_[0]),a_[1]),(m_((a_[0]+b_[0])/2),(a_[1]+b_[1])/2),(m_(b_[0]),b_[1])],3.4,col=WH,al=.95,lift=2.2,taper=False)
    lineon(rq,[(m_(.095),.70),(m_(.135),.685),(m_(.177),.67)],2.6,col=WH,al=.8,lift=2.2,taper=False)
for y in(.16,.42,.68):
    for a in(.045,.955): disc(rq,a,y,.0072,'#8d9198',mat='metal')
for s in('Left','Right'):
    g_=tube('rslv'+s,s,'arm',arm_(.013)+[(1.72,.055,.056)],None,n=34,m=22,mat='glass',C_=GL)
    for P,w,al in [([(.06,.12),(.10,.26),(.07,.42)],14,.55),([(.12,.16),(.15,.30),(.12,.44)],5,.7),([(.20,.30),(.26,.44),(.22,.60)],12,.45),([(.05,.56),(.10,.70),(.06,.86)],13,.5),([(.80,.20),(.84,.40),(.80,.58)],14,.45),([(.90,.55),(.93,.70),(.90,.88)],8,.6),([(.45,.25),(.5,.5),(.46,.7)],12,.4)]: sh(g_,P,w,al)
    ringat(g_,.985,6.,col='#33323a'); ringat(g_,.985,4.,col=WH,lift=2.); ringat(g_,.90,8.,col=TEAL,lift=2.4,al=.95)
pipe('rhood',[(.074,1.176,.068),(.104,1.206,.018),(.108,1.232,-.046),(.066,1.240,-.112),(0,1.240,-.134),(-.066,1.240,-.112),(-.108,1.232,-.046),(-.104,1.206,.018),(-.074,1.176,.068)],  .0036,tw,col=WH,k=6,n=44)
b_=block('rhoodb',(0,1.120,-.150),np.eye(3),(.250,.215,.110),tw,None,col='#ccdeed',mat='glass',bev=.62,taper=(.60,1.08),n=11,m=24); b_['c'][:]=GL
# ---- trousers: long on her left leg, and cut at the knee on her right, where the machine begins
OLV='#474640'
TR=own(garment(620,720,OLV,[],[([(.10,.12),(.20,.12),(.23,.28),(.15,.36)],.45),([(.05,.56),(.18,.55),(.24,.63),(.12,.70)],.5,'#77725f'),([(.82,.2),(.92,.2),(.90,.42),(.85,.42)],.35)],[([(.5,.0),(.5,.4),(.5,1.)],1.8),([(.04,.55),(.16,.53),(.30,.56)],1.6),([(.04,.70),(.16,.71),(.30,.69)],1.6)],dark='#28282a',light='#67645a',ink=INK_,folds=legfolds(.63,1.)))
coat('hips',[(.74,.120,.088,.094),(.70,.128,.096,.104),(.65,.140,.104,.114),(.60,.146,.108,.120),(.555,.134,.098,.112)],lambda a,t:wm(TR)(a,np.asarray(t)*.2),n=16,m=36)
leg_=[(-.10,.064,.096,.0),(.06,.072,.102,.002),(.22,.076,.102,.004),(.55,.070,.086,.003),(.90,.064,.075,.002)]
tube('legLeft','Left','leg',leg_+[(1.08,.064,.074,.002),(1.35,.062,.070),(1.56,.060,.066),(1.66,.048,.052)],wrapmap(TR,off=.11,mirror=True),n=42,m=26,t01=(-.10,1.66))
rb=tube('ribLeft','Left','leg',[(1.62,.050,.054),(1.70,.047,.050),(1.80,.043,.046)],wm(RIBN),n=7,m=22,cuff='#1b1b22',t01=(1.62,1.80)); ringat(rb,.02,2.6); ringat(rb,.98,2.8)
rl=tube('legRight','Right','leg',leg_+[(1.02,.063,.073,.002),(1.10,.060,.070,.002)],wrapmap(TR,off=-.11,mirror=True),n=34,m=26,cuff='#1b1b1e',t01=(-.10,1.66)); ringat(rl,.985,3.6); ringat(rl,.93,1.6)
for s,g,ts in(('Left',1,(.42,)),('Right',-1,(.30,.66))):
    for t in ts: st=tube('strap'+s,s,'leg',[(t-.030,.0745 if t<.5 else .0725,.0975 if t<.5 else .087,.003),(t-.026,.0785 if t<.5 else .0765,.1015 if t<.5 else .091,.003),(t+.026,.0775 if t<.5 else .0755,.0985 if t<.5 else .088,.003),(t+.030,.0735 if t<.5 else .0715,.0945 if t<.5 else .084,.003)],None,n=7,m=26,mat='toon',C_='#26262a'); ringat(st,.05,2.4); ringat(st,.95,2.4)
    bu,Bu=bone(s+'UpLeg',s+'Leg',(g,0,0)); block('buckle',bu(ts[0],.020,.100),Bu,(.034,.022,.012),{s+'UpLeg':1.},None,col='#4d4c4b',mat='metal',bev=.35)
bu,Bu=bone('RightUpLeg','RightLeg',(-1,0,0)); block('cargo',bu(.50,.078,.004),Bu,(.034,.104,.092),dict(RightUpLeg=1.),TR,(.05,.1,.3,.2),bev=.36); block('cargof',bu(.345,.082,.004),Bu,(.036,.040,.098),dict(RightUpLeg=1.),TR,(.3,.4,.2,.1),bev=.42)
# ---- the leg of metal
MG=own(metalpic(420,420,base='#7a7a78',light='#a8a8a4',dark='#45454a',rust=0,seams=5,bolts=7,seed=6)); f_,Fa=bone('RightLeg','RightFoot',(-1,0,0)); LL=dict(RightLeg=1.); K_n=at['RightLeg']*C.S; A_n=at['RightFoot']*C.S; X=np.array([1.,0,0]); KJ=dict(RightUpLeg=.5,RightLeg=.5)
rod('knee',K_n+[0,-.030,0],X,.036,.100,KJ,'#3a3a3d',steps=5)
for g in(1,-1): lathe('kneed',K_n+[g*.0,-.030,0],(g,0,0),[(.040,.001),(.040,.040),(.044,.043),(.054,.043),(.058,.039),(.058,.029),(.054,.027),(.054,.018),(.060,.017),(.061,.009),(.057,.007),(.057,.001)],col='#8f8f8d',mat='metal',W=KJ,m=28)
block('thp',bu(1.03,.0,.052),Bu,(.074,.070,.030),dict(RightUpLeg=1.),MG,(.1,.1,.4,.3),bev=.32)
rod('core',f_(.55),Fa[:,1],.023,.22,LL,'#2e2e32',steps=7)
block('shinf',f_(.36,.0,.024),Fa,(.086,.150,.056),LL,MG,(.0,.1,.5,.6),bev=.34,taper=(.70,1.04)); block('shinl',f_(.62,.0,.020),Fa,(.060,.110,.046),LL,MG,(.4,.4,.4,.4),bev=.34,taper=(.74,1.02)); block('calf',f_(.40,.0,-.032),Fa,(.074,.150,.056),LL,None,col='#3c3c42',mat='metal',bev=.55,taper=(.60,1.)); 
for g in(1,-1): rod('strut',f_(.72,g*.024,-.020),Fa[:,1],.0062,.12,LL,'#a9a9a6')
lathe('ankle',A_n+[0,.012,0],X,[(-.044,.001),(-.044,.022),(-.038,.027),(-.024,.027),(-.024,.020),(.024,.020),(.024,.027),(.038,.027),(.044,.022),(.044,.001)],col='#8f8f8d',mat='metal',W=dict(RightLeg=.5,RightFoot=.5),m=22); rod('ankr',f_(.90),Fa[:,1],.026,.050,LL,'#55555a',steps=2)
def light(P,W=LL,r=.0040):
    pipe('ledd',P,r*1.5,W,col='#0f4f55',k=6,n=14,flat_=.6); q_=pipe('led',[p+np.array([0,0,.0]) for p in P],r,W,col='#7ff3ee',mat='plain',k=6,n=14)
for g in(1,-1): light([f_(.16,g*.0445,.012),f_(.26,g*.0455,.030),f_(.38,g*.044,.026),f_(.48,g*.040,.004),f_(.58,g*.0335,.002)]); light([f_(.70,g*.0315,.020),f_(.80,g*.029,.020)],r=.0032)
light([f_(.20,-.012,.0535),f_(.20,.010,.0535),f_(.235,.012,.0535)],r=.0030); light([f_(.29,-.020,.0528),f_(.33,-.020,.0528)],r=.0030); light([bu(1.0,-.012,.0685),bu(1.0,.012,.0685)],dict(RightUpLeg=1.),r=.0034)
# ---- a bare ankle and a sneaker with bright laces; a shoe with straps on the machine
tube('shinLeft','Left','leg',[(1.55,.038,.042),(1.78,.034,.038),(2.02,.029,.034)],None,n=9,m=18,mat='toon',C_=SKIN)
def shoepic(up,dk,lt,acc,straps=False):
    i=Image.new('RGB',(780,450),up); d=ImageDraw.Draw(i); X_=lambda P:[(x*780,y*450) for x,y in P]; pl=lambda P,c,w=6:(d.polygon(X_(P),fill=c),d.line(X_(P+[P[0]]),fill=INK_,width=w,joint='curve') if w else None)
    pl([(0,0),(.36,0),(.42,.32),(.24,.72),(0,.72)],dk); pl([(.76,.46),(.88,.42),(1,.50),(1,.76),(.72,.76)],lt); pl([(.03,.12),(.12,.08),(.14,.62),(.03,.62)],acc if not straps else dk)
    if straps:
        for x in(.44,.58): pl([(x,.16+(x-.44)*1.1),(x+.10,.22+(x-.44)*1.1),(x+.06,.74),(x-.05,.74)],lt)
    else:
        pl([(.24,.74),(.34,.40),(.42,.42),(.36,.74)],acc,4)
        for k in range(5): x,y=.43+k*.06,.22+k*.066; d.line(X_([(x,y),(x+.10,y+.05)]),fill=INK_,width=20); d.line(X_([(x,y),(x+.10,y+.05)]),fill=acc,width=11)
    d.rectangle((0,.76*450,780,450),fill='#c9c4b8' if not straps else '#4d4b46'); d.line(X_([(0,.76),(1,.76)]),fill=INK_,width=7)
    for k in range(13): d.line(X_([(.03+k*.078,.90),(.05+k*.078,1)]),fill='#7e7a70' if not straps else '#26262a',width=8)
    return i.resize((390,225),Image.LANCZOS)
S1=own(shoepic('#6f6b62','#57544e','#8a8576',TEAL)); S2=own(shoepic('#4b4740','#3b3833','#5f5a4f',TEAL,True))
for s,A in(('Left',S1),('Right',S2)):
    o=boot(s,A,scale=1.02,wo=(8,29,38,37,36,43,43,31,9),wi=(8,29,36,32,31,38,39,31,9),top=(66,98,104,100,80,63,53,42,24),lift=(10,3,0,3,12)); V=o['v'].reshape(34,30,3); N=o['n'].reshape(34,30,3)
    if s=='Left':
        for k in range(5): i0=13+k*2; p=[V[i0,4]+N[i0,4]*4,V[i0,7]+N[i0,7]*7,V[i0+1,8]+N[i0+1,8]*7,V[i0+1,11]+N[i0+1,11]*4]; cord3('lace',cr_(np.array(p),12),3.2,s+'Foot',None,TEAL,6,'toon')
        for g in(1,-1): t0=V[13,7]+N[13,7]*8; cord3('lace',cr_(np.array([t0,t0+np.array([g*20,12,10]),t0+np.array([g*34,-2,18]),t0+np.array([g*20,-8,16]),t0+np.array([g*4,0,4])]),14),2.8,s+'Foot',None,TEAL,6,'toon')
    else:
        for i0 in(14,19):
            for d_ in(0,1,2): p=[V[i0+d_,j]+N[i0+d_,j]*5 for j in(2,4,6,8,10,12)]; cord3('strap',cr_(np.array(p),16),6.5,s+'Foot',None,'#5f5a4f',6,'toon')
edgeN=lambda a:.50-.22*np.exp(-((a+16)/36)**2)-.08*sm((a-20)/60); neck2(SKIN,'#c48a72',top=(.040,-.016),rad=.0355,flare=.005,line='#8a4c38',pic=skinband(SKIN,'#c48a72',edgeN,[],lines=[([(-52,.05),(-28,.10),(-8,.05)],2.2,'#a06850'),([(56,.08),(38,.10),(22,.03)],2.2,'#a06850'),([(62,.9),(26,.42),(12,.12)],1.7,'#cf9a7c')]))
hands(SKIN,wrist=(-.016,-.006,.006,.018,.028,.036)); handlife(['handLeft','handRight'],ao=.55,tip='#e59a80')
C.views=dict(head=(335,165,705,535),body=(0,180,852,1032))
take_head(); write(OUT)
