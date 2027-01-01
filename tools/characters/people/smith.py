"""the smith of the myths: a grown man, felt cap, curls, a full beard, an apron and a leg brace of bronze. his drawings: smith-head.png (the face), and smith-front, -back and -side (how he stands)"""
import sys,os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','kit')); from head import *; from rest import *; from locks import strips,wear,curl,lap,even,NS; import core,head
OUT=f'{core.WORK}/smith'; os.makedirs(OUT,exist_ok=True)
# ================================================================ the head, in the places of the drawing
K_=1400/1200; q=lambda *P:[((x+200)*K_,(y+160)*K_) for x,y in P]
SKIN='#e2a072'
RAMPS=dict(dark=(2,['#231d1b','#2b2422','#352c29','#3d3430']),mid=(2,['#2b2422','#3b322e','#4b403a','#574b44']),grey=(1,['#332b28','#4e443e','#6a5f58','#7f746d']))
BX,BY,BW=q((205,430))[0][0],q((205,430))[0][1],440*K_      # the part of the drawing that the beard wears
def bmap(P): P=np.asarray(P,float); return np.stack([700+np.clip((P[:,0]-BX)/BW,0.002,.998)*700,np.clip((P[:,1]-BY)/BW,.002,.998)*700],1)
BEARD=[(203,520),(210,600),(221,640),(230,690),(243,725),(262,765),(285,800),(300,818),(345,842),(392,858),(425,851),(470,835),(500,810),(560,752),(600,700),(622,655),(630,600),(636,540),(640,480),(640,440),(600,425),(605,500),(604,560),(598,607),(584,622),(569,644),(559,661),(548,670),(538,657),(533,630),(517,611),(500,601),(477,596),(430,600),(395,604),(375,611),(345,606),(307,612),(287,622),(276,635),(271,645),(267,661),(250,666),(238,645),(221,603)]
HOLE=[(301,657),(296,680),(304,711),(319,728),(342,743),(358,732),(364,714),(423,714),(431,730),(450,743),(469,730),(485,714),(504,695),(509,664),(505,638),(495,632),(470,637),(440,643),(410,645),(388,643),(375,634),(370,641),(355,648),(330,652)]
HL=lambda a:np.interp(np.abs(a),[0,20,38,50,57,60,88,100,114,180],[-300,-292,-262,-215,-150,30,30,40,200,214])
RIM=lambda a:np.interp(np.abs(np.mod(np.asarray(a,float)+180,360)-180),[0,30,60,90,120,150,180],[-424,-388,-292,-176,-95,-42,-24])
def head_(out):
    setup(name='smith',pic=f'{core.DRAW}/smith-head.png',crop=(0,0,1200),psi=18.,dele=-6.,roll=6.4,U0=q((369,0))[0][0],V0=q((0,470))[0][1],fitpsi=5.,hairw=(.26,.25))
    fitface(q((205,520),(213,580),(225,640),(242,690),(262,730),(288,765),(318,792),(352,808),(385,815)),q((412,815),(462,801),(512,772),(553,732),(588,690)))
    dome=lambda m,low,a=2.5,b=.46:[18,*[m*(1-(1-np.clip((k+668)/568,0,1))**a)**b for k in Hs.K[1:7]],*[m*x for x in low]]; sethair(dome(312,(1.0,.98,.95,.90)),dome(318,(1.,1.,.98,.95)),dome(300,(.98,.94,.90,.86)),[40,.72])      # as wide and as deep as the cap in the drawings from the front and from the side
    print('W',np.round(Fc.W),'J',np.round(Fc.J)); setface(W=[130,250,302,*Fc.W[3:]],nose=(8,70,158,21,20)); face(SKIN); volume(); FS=head.FS; HSd=head.HS
    # read off the drawing at 5 times its size
    E1=dict(white=q((237.5,481),(243,471),(250,463.5),(262,457),(276,452.5),(292,451.5),(304,455),(311,462),(318,471),(316,480),(306,484.6),(292,488.4),(274,490.6),(256,491.4),(244,487)),upper=4,iris=(*q((286,469.5))[0],23*K_,23*K_,0),pupil=(*q((288,468))[0],9*K_,10*K_),hi=(*q((276,463.6))[0],6*K_,5*K_,0),hi2=(*q((300.4,470.4))[0],3.8*K_,3.4*K_),
        lash=q((228,481.6),(233,470),(240,457),(254,450),(270,446),(288,444.4),(304,447),(314,455),(321.4,471),(318,469),(311,460),(300,453),(286,451),(270,453),(258,458),(247,465),(240,474),(238,481),(244,488.6),(238,486.5)),crease=q((231,459),(238,448),(252,439.6),(270,435),(288,433),(304,435),(318,448)),cw=6,low=q((254,492),(274,491),(292,489),(308,484)))
    E0=dict(white=q((442,458),(449,446),(458,438),(470,434),(490,432),(510,436),(522,441),(533.6,453),(529,460),(518,465),(500,469.6),(476,470.4),(455,469.6),(447,464)),upper=4,iris=(*q((490,448))[0],24.4*K_,23.5*K_,0),pupil=(*q((490,449))[0],9.5*K_,10*K_),hi=(*q((478.4,443.6))[0],6*K_,5*K_,0),hi2=(*q((503.6,450.4))[0],4*K_,3.6*K_),
        lash=q((438,457),(440,448),(446,437),(456,429),(472,424.4),(490,423.4),(508,425.6),(526,433),(545.6,450),(530,461),(533,452),(524,443),(512,437),(490,432.4),(470,434.4),(458,438.4),(449,446),(443,456)),crease=q((432.4,425),(442,418),(456,413.6),(474,412.6),(494,414),(510,417.6)),cw=6,low=q((456,470),(476,471),(500,470),(520,465.4)))
    eye(E0,0,low='#1d1110',crease='#451d12',lash='#0c0707'); eye(E1,1,low='#1d1110',crease='#451d12',lash='#0c0707')
    brow(q((195,440),(200,419),(218,400),(246,391),(270,386.4),(290,386.4),(308,396),(321,417)),q((198,449.6),(210,439),(226,428),(244,418),(266,415.6),(292,416),(319,420)),'#2f2726','#0f0a0a',7)
    brow(q((401,403),(406,386),(416,376),(432,368.4),(460,365),(484,363),(510,362),(532,370),(552,387),(570,409.6)),q((403,405),(430,400),(456,395),(480,391.6),(504,391.4),(528,395.6),(550,404),(567,412.4)),'#2f2726','#0f0a0a',7)
    INKN='#4a2015'; R=lambda P,w,c_=INKN,a=1.,l=3.4:ribbon('fline',FS,q(*P),w,c_,l,alpha=a,n=20)
    R(((399,403),(400,388),(409.6,369.4)),[2,7,2],'#120c0b'); R(((308,389),(316,400),(320,413)),[2,6,2],'#120c0b')
    nose_lines(q((319,417),(332,434),(341,454),(341,490),(337,525),(331.5,560),(335.5,586),(347.5,600),(366,609.5)),(3,5,6,5.5,5,6.5,9,9,3),INKN,hole=q((384,597.5),(392.5,589.4),(402.5,586),(415,587.5)),hw=8.5,
        under=q((335,585),(352.5,592.5),(370,589),(387.5,579.5),(405,577.5),(430,580),(420,595),(395,602.5),(377.5,611),(362.5,609),(345,599)),shade='#a2583c',sa=.85,hi=q((342,520),(345,545),(343,566),(339,568),(338,545)),light='#f8d3ae',la=.85)
    R(((323,556),(316,572.5),(317.5,586),(331,598)),[2,7,7,3]); R(((420,549),(431,562.5),(435,575),(432.5,584),(422.5,591)),[2,6,8,6,2]); p,v,f=patch(FS,closed(q((356,566),(359,560),(363,561),(362,566),(359,568)),20),5,3.); add('nhi','ink',v,f,np.r_[hexc('#fbdcbd'),.9],[.5,.5,20,0],o=2)
    # the smile
    mouth_open(q((301,654),(320,656),(350,657),(382.5,655),(420,651),(457.5,645),(482.5,637.5),(499,631),(482.5,652.5),(460,666),(435,675),(405,680),(375,681.7),(350,678.7),(330,672.5),(312.5,660)),teeth=q((327.5,661),(370,660),(420,653.7),(460,647.5),(481,643),(470,656),(445,668.7),(415,676),(375,678.7),(345,675)),shut=q((303,653),(350,664),(400,666),(450,657),(497,633)),dark='#1a0f0e',white='#fbf8f4',ink='#120b0a',w=7)
    for o in head.OUT:
        if o['name']=='mouth' : o['o']=4
    p,v,f=patch(FS,closed(q((310,653),(370,651),(420,645),(470,633.7),(490,632.5),(470,640),(420,650),(370,655),(320,657)),50),6,3.2); add('lip','ink',v,f,np.r_[hexc('#a4603f'),.9],[.5,.5,20,0],o=3)
    R(((352.5,710),(370,713.7),(405,708.7),(430,706),(445,702.5)),[3,7,7,5,2],'#5a2a1c')
    # what the years drew in his face
    for P,w in((((453.7,566),(475,580),(500,593.7),(517.5,609)),[2,4,6,8]),(((232,507),(242,511),(250,514)),[2,4,2]),(((286,517),(300,511),(312,502),(322,494)),[2,5,5,2]),(((262,516),(270,517),(276,516.5)),[2,3,2]),(((213,486),(219,486.5),(226,485)),[2,4,2]),(((214,508),(219,501),(226,496)),[2,5,2]),(((550,455),(562,453),(574,449)),[2,5,2]),(((545,467),(553,464),(564,466),(574,474)),[2,5,5,2]),(((545,478),(553,480),(559,485)),[2,3,2]),(((525,425),(535,431),(545,439)),[2,3.5,2]),(((433,480),(448,489),(463,496),(476,500)),[2,6,5,2]),(((512,493),(525,487),(538,480)),[2,4,2]),(((416,467),(418,476),(428,487)),[2,4,2]),
        (((376,384),(378,395),(383,405)),[2,4,2]),(((284,344),(305,347),(340,344)),[2,3.5,2]),(((372,339),(395,331),(412,324),(436,321)),[2,4,3.5,2]),(((450,321),(462,321),(474,323)),[2,3,2]),(((536,312),(537,325),(539,340)),[2,4,2])): R(P,w,'#6a3322' if w[1]<5 else INKN,.9)
    for P,a,c_ in((((309,581),(293,596),(283,612),(276,630),(284,622),(296,606),(306,592)),.6,'#a9613f'),(((590,520),(575,550),(560,570),(566,562),(584,540)),.5,'#a9613f')): p,v,f=patch(FS,closed(q(*P),40),7,2.4); add('grease','ink',v,f,np.r_[hexc(c_),a],[.5,.5,20,0],o=1)
    for P in(((592,522),(580,543),(567,562)),((584,530),(575,546),(563,560))): R(P,[2,4,2],'#8a4c34',.8)
    earp=q((641,470),(643,452),(655,440),(672,438),(690,445),(702,468),(705,500),(702,527),(690,552),(672,580),(655,601),(640,608),(633,602),(636,560),(640,520))
    ear(earp,[(q((647,512),(646,495),(655,470),(667,456),(680,454),(692,466),(695,486)),11),(q((650,499),(662,496),(673,507),(675,530)),7),(q((647,512),(654,528),(650,542),(642,556),(643,566),(660,556)),9),(q((664,474),(675,490)),6),(q((691,520),(686,540),(676,551)),5)],skin='#dd9a6c',ink='#170d0b',line='#2f1510',sh=Card(q((668,520))[0],-215,14),w=13,rim=earp[1:13])
    jawline('#170d0b',11,under='#a35f42')
    skull('#241d1b')
    for o in head.OUT:                               # the skull stays under the cap
        if o['name'] in('face','skull'): v=o['v']; o['v']=v=np.where(v[:,1:2]>150,v*[1,.80,1]+[0,30,0],v)
        if o['name'] in('skull','chinunder'): g=(.10*sm((-262-v[:,2])/60) if o['name']=='chinunder' else np.full(len(v),.10))[:,None]; o['v']=(v-[0,0,-250])*(1-g*[1,0,1])+[0,0,-250]
    skinpaint([q((200,330),(240,270),(560,270),(600,340),(604,500),(598,607),(540,680),(500,760),(430,812),(385,815),(318,792),(262,730),(225,640),(203,520)),earp],out,holes=[E1['white'],E1['lash'],E0['white'],E0['lash'],q((195,440),(200,415),(246,386),(300,382),(326,418),(326,440),(343,460),(343,560),(336,590),(370,612),(440,596),(438,560),(420,545),(420,600),(330,602),(312,580),(322,556),(334,556),(334,460),(319,425),(200,452)),q((392,410),(396,370),(420,360),(515,356),(560,380),(574,414),(500,398)),q((300,650),(500,628),(510,640),(470,668),(400,686),(330,680)),q((345,704),(450,698),(450,712),(350,718)),q(*BEARD[20:]),q((200,240),(560,240),(560,310),(490,315),(520,260),(440,250),(400,310),(330,310),(300,280),(280,335),(200,330))],
        skin_ok=lambda c,l,s:(l>.44)&(c[...,0]>c[...,2]+.2),eyes=[E0,E1],fringe='~',lid='#d08d63',shade=(.80,.60,.52),fr=0,hair_polys=[q((80,20),(740,20),(740,300),(560,300),(540,240),(440,235),(400,300),(330,300),(300,260),(240,320),(200,330),(120,420))]+[q(*BEARD),],
        mix=[('spot',(*q((300,560))[0],40,30,0),None,0,'#d98d62',.35),('spot',(*q((520,540))[0],60,40,0),None,0,'#d98d62',.35)],
        mul=[('line',q((206,400),(208,480),(213,560),(222,640)),20,5,(.80,.60,.52),.3),('line',q((230,330),(300,300),(400,296),(500,300),(585,350),(602,440)),26,6,(.80,.60,.52),.55),('poly',q((396,410),(388,440),(400,452),(425,440),(444,428),(460,400),(476,394),(430,400)),0,2,(.80,.60,.52),.25),('poly',q((300,420),(318,421),(334,440),(341,458),(340,520),(334,520),(332,470),(318,440)),0,2,(.80,.60,.52),.25)])
    hairpic(out)
    hair_(out,FS,HSd); beard(FS); cap_()
    hairpic(out)
    C.look=dict(ei0=[.045,.032,.028],ei1=[.46,.36,.29],ei2=[.20,.15,.12],lid=[.87,.61,.43],shine=.22,hi0=[.36,.31,.28],hi1=[.52,.46,.43],hull=[.045,.032,.030])
def hairpic(out):
    """the picture of the hair: five painted strips on the left, and the drawn beard on the right"""
    strips(out,RAMPS,light=1.35,shine=(.34,.10,'#8d827b',.55),dark=(.60,.58,.58),fine=.45); f=out+'/paint-hair.png'; i=Image.open(f); pic=np.asarray(C.HD.crop(tuple(int(v) for v in(BX,BY,BX+BW,BY+BW))).resize((700,700),Image.LANCZOS)).astype(float)/255
    T=lambda P:[((x-BX)/BW*700,(y-BY)/BW*700) for x,y in q(*P)]; m=rast([T(BEARD)],(700,700))&~rast([T(HOLE)],(700,700)); m=ER(m,iterations=5); m&=(pic[...,0]-pic[...,2]<.16)&(pic.mean(-1)<.62); r=fillout(pic,m); a=GF(m.astype(float),1.2)[...,None]; s=np.stack([GF(r[...,k],4) for k in range(3)],-1); r=r*a+s*(1-a); r=r+(r-np.stack([GF(r[...,k],3) for k in range(3)],-1))*.9; r=.20+(r-.20)*1.22; i.paste(Image.fromarray((np.clip(r,0,1)*255+.5).astype(np.uint8)),(700,0)); i.save(f)
def beard(FS):
    """the beard is a shell on the jaw: its edge is read off the near side of the drawing, and it hangs below the chin"""
    E=[(393,713),(423,713),(431,730),(450,743.5),(469,730),(484.6,714.6),(502,697),(509.6,664.6),(507,642),(513,622),(520,618),(530,630),(538.5,657),(548,668),(559.6,659),(569,643.5),(584.6,622),(598,600),(603,560),(605,520),(606,480),(602,440)]
    V=FS.hit(q(*E)); an=np.degrees(np.arctan2(V[:,0],V[:,2]-ZC(-V[:,1]))); dn=-V[:,1]; an[0]=0; an=np.maximum.accumulate(an+np.arange(len(an))*.01); print('beard edge',np.c_[an.round(),dn.round()].tolist()); bk=FS.hit(q((640,470),(636,520),(632,560),(629,610),(627,650))); print('sideburn back',np.degrees(np.arctan2(bk[:,0],bk[:,2]-ZC(-bk[:,1]))).round()); aa=np.r_[an,an[-1]+30]; dd=np.r_[dn,dn[-1]-10]
    AM=74.; n=175; A_=np.linspace(-AM,AM,n); rng=np.random.default_rng(3); top=np.interp(np.abs(A_),aa,dd); jag=np.where(np.arange(n)%3==1,1.,0.)*rng.uniform(4,17,n); jag=jag*np.where(np.abs(A_)>AM-3,0,1); top=top-jag; jw=Fc.jaw(np.abs(A_)); aa_=np.abs(A_)
    L=np.interp(aa_,[0,30,50,64,AM],[34,32,26,18,9]); H=np.interp(aa_,[0,18,40,55,66,AM],[50,46,34,24,15,8])*(1+.10*np.sin(A_*.55+1)+.05*np.sin(A_*1.3)); th=np.radians(A_); us=np.r_[np.linspace(0,1,15)**1.15]; R_=[]; P0=[]
    for u in us:
        d=top+(jw-top)*u; p=fpt(th,d); p=nose(p); o=nz(np.stack([np.sin(th),0*th,np.cos(th)],1)); l=L*sm(np.clip((d-top)/60,0,1)*.9+.02)+1.5; R_.append(p+o*l[:,None]); P0.append(p)
    jp=nose(fpt(th,jw)); o=nz(np.stack([np.sin(th),0*th,np.cos(th)],1)); cen=np.array([0,0,-235.])
    for f in np.radians([22,45,66,84,98]): R_.append(jp+o*(L*np.cos(f)+1.5)[:,None]-np.array([0,1.,0])*(H*np.sin(f))[:,None]-o*(np.maximum(0,np.degrees(f)-60)/38*14))
    e=R_[-1]
    for t in(.3,.65,1.): x=e+(cen*[1,0,1]-e*[1,0,1])*t*.42; x[:,1]=e[:,1]+(jp[:,1]-e[:,1]+4)*sm(t); R_.append(x)
    tooth=np.array([0,.7,1.,.2,.5,0,.9,.3])[np.arange(n)%8]*rng.uniform(5,13,n)*(1-.5*aa_/AM)
    for k,m_ in((16,.35),(17,.8),(18,1.)): R_[k]=R_[k]+np.stack([0*tooth,-tooth*m_,0*tooth],1)
    V=np.array(R_); N=len(V); V=V.reshape(-1,3); F=quads(N,n,False); C0=np.tile(np.array([0,-250.,-190]),(len(V),1)); F=face_out(V,F,V-C0); t1=toimg(V); t2=toimg(V*[-1,1,1]); nn=vn(V,F); T=bmap(np.where(V[:,:1]<0,t2,t1)); T=np.c_[T,T,np.ones(len(T))]; A=np.zeros((len(V),4)); A[:,0]=.5; A[:,1]=.5; A[:,3]=-2; sh=np.ones((N,n)); sh[15:]=np.interp(np.arange(N-15),[0,3,5,8],[1,.9,.6,.45])[:,None]; add('beard','hair',V,F,np.repeat(sh.reshape(-1,1),3,1),A,t=T); add('hull','hull',V,F,np.r_[hexc(EDGEC)*.6,1])
    # the moustache: a cushion on the lip, its hairs are the drawn ones
    M=q((276,640),(283,626),(297,617),(318,610),(345,605.5),(365,611),(380,611),(395,603.7),(415,600),(445,598),(477,596),(500,601),(517,611),(530,626),(533,646),(520,652),(509,640),(495,632.5),(470,637),(440,643),(410,645),(388,643),(375,635),(368,642),(355,648),(330,652),(303,653),(288,662),(276,656)); P,f=fill(dense2(M,110),8); k=110; from scipy.spatial import cKDTree; D=cKDTree(dense2(M,500)).query(P)[0]; D[:k]=0; l=17*np.sqrt(np.clip(1-(1-np.clip(D/22,0,1))**2,0,1))+3; V=FS.hit(P,0)+core.RV*l[:,None]; F=face_out(V,f,core.RV); A=np.zeros((len(V),4)); A[:,0]=.5; A[:,1]=.5; A[:,3]=-2; T=bmap(P); mo={'smile':np.zeros((len(V),3))}; add('beard','hair',V,F,(1,1,1),A,t=np.c_[T,T,np.ones(len(T))]); B=FS.hit(P,-6); add('hull','hull',V,F,np.r_[hexc(EDGEC)*.6,1])
def dense2(P,n): P=np.asarray(P,float); Q=np.r_[P,P[:1]]; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; return np.array([np.interp(np.linspace(0,L[-1],n,endpoint=False),L,Q[:,i]) for i in(0,1)]).T
CAPC='#cdb184'; CAPL=lambda y:10+0*np.asarray(y,float)
def cap_():
    """a felt cap that sits on the curls: low behind, high in front"""
    n=97; an=np.linspace(-180,180,n); s=np.linspace(0,1,34)**1.15; rim=RIM(an); G=np.array([hpt(np.radians(an),-668+(rim+668)*u,9+7*sm((u-.55)/.4)) for u in s]); G[0]=G[0].mean(0); lo=np.array([hpt(np.radians(an),rim+6,12),hpt(np.radians(an),rim-6,2),hpt(np.radians(an),rim-40,-4)]); V=np.r_[G,lo]; N=len(V); V=V.reshape(-1,3); o=V-np.array([0,-60,Hs.ZC]); F=face_out(V[:34*n],quads(34,n,False),o[:34*n]); add('hat','toon',V[:34*n],F,hexc(CAPC)); W=V[33*n:]; F=face_out(W,quads(4,n,False),np.tile([0,-1.,0],(len(W),1))); add('hatin','plain',W,F,hexc('#6f5637')); add('hull','hull',V[:34*n],face_out(V[:34*n],quads(34,n,False),o[:34*n]),np.r_[hexc('#1c1210'),1])
    line=lambda f,w,l:railc(np.array([hpt(np.radians(a),f(a),l) for a in np.linspace(-180,180,120)]).reshape(-1,3),w)
    line(lambda a:RIM(a)-78,8,20); line(lambda a:RIM(a)-2,10,24)
def railc(Q,w):
    d=nz(np.gradient(Q,axis=0)); o=nz(Q-np.array([0,-60,Hs.ZC])); s=nz(np.cross(d,o)); n=len(Q); v=np.stack([Q+s*w*k for k in(-.5,0,.5)],1).reshape(-1,3); A=np.zeros((len(v),4)); A[:,0]=np.tile([0,.5,1],n); A[:,1]=.5; A[:,2]=w; add('hatline','ink',v,face_out(v,quads(n,3,False),np.repeat(o,3,0)),np.r_[hexc('#2a1a14'),1],A,o=3)
def hair_(out,FS,HSd):
    rng=np.random.default_rng(5); U=rng.uniform; c0=np.array([0,-60.,Hs.ZC])
    # the ground under the curls
    an=np.linspace(-180,180,73); s=np.linspace(0,1,20); top=RIM(an)-60; low=HL(an)+4; V=np.array([hpt(np.radians(an),top+(low-top)*u,-20) for u in s]); ax_=np.array([0,0,-250.]); FA=np.array([fpt(np.radians(an),top+(low-top)*u) for u in s]); rv=np.hypot(V[...,0],V[...,2]+250); rf=np.hypot(FA[...,0],FA[...,2]+250)+9; front=np.abs(an)<100; k=np.where(front[None],np.maximum(1,rf/rv),1)[...,None]; V=((V-ax_)*np.concatenate([k,k*0+1,k],-1)+ax_).reshape(-1,3); fq=quads(20,73,False); o=V-np.array([0,0,Hs.ZC]); A=np.zeros((len(V),4)); A[:,0]=.5; A[:,1]=.3; A[:,3]=-2; tri=np.abs(np.mod(np.tile(an,20)/16,2)-1); add('cap','hair',V,face_out(V,fq,o),[.42,.42,.42,1],A,t=np.stack([(.08+1.84*tri)*1400/NS,(.52+.4*np.repeat(s,73))*1400],1)); add('hull','hull',V,face_out(V,fq,o),np.r_[hexc(EDGEC)*.6,1])
    def fr(P,w,kind='mid',l=20,far=0,a=.36,seed=None,**kw):
        """a curl as it is drawn: its middle line and its width. it lies on the hair, and near the face it comes down on the forehead"""
        c=cr_(q(*P),30); u=np.linspace(0,1,30); z1=HSd.hit(c,0)@core.RV+30; z2=FS.hit(c,0)@core.RV+40; b=fromimg(c,0.)@core.RV; z=np.maximum(GF(np.minimum(z1,z2+60*sm(1-u*1.5)),2.),z2-14); Q=fromimg(c,0.)+core.RV*(z-b+l*np.sin(np.pi*u)**.7+far*u)[:,None]; lap(Q,w*K_,kind,U() if seed is None else seed,up=core.RV,n=20,k=6,flat=.42,a=a,root=.6,**kw)
    front=[(((330,150),(372,146),(410,142),(450,152),(478,180)),52,'mid'),(((478,165),(515,170),(545,192),(562,222),(560,250)),52,'mid'),(((372,178),(335,156),(306,132),(302,112),(316,100)),44,'mid'),(((272,190),(232,196),(207,182),(208,162),(230,150)),32,'dark'),(((330,172),(290,170),(250,182),(215,205),(190,235)),56,'mid'),
        (((255,190),(226,222),(212,262),(214,300),(234,326),(262,331)),58,'mid'),(((365,180),(318,190),(284,222),(276,262),(298,292),(342,301)),58,'mid'),(((372,178),(402,192),(424,222),(424,262),(408,288),(381,304)),52,'mid'),(((440,186),(484,192),(518,220),(530,258),(522,292),(496,308)),56,'mid'),(((350,182),(350,206),(338,226),(318,238)),26,'dark'),(((370,186),(376,206),(388,222),(396,236)),26,'dark'),
        (((205,200),(170,232),(138,254),(118,254),(112,236)),40,'mid'),(((205,235),(160,262),(122,292),(110,330),(124,362)),52,'mid'),(((195,300),(150,320),(122,350),(108,374),(92,370)),40,'dark'),(((200,335),(162,362),(142,398),(130,430),(108,434)),44,'mid'),(((192,385),(174,410),(158,440),(154,484)),30,'dark'),(((196,250),(196,300),(194,350),(188,400),(196,440)),40,'dark'),
        (((552,206),(590,232),(620,252),(642,246),(640,226)),40,'dark'),(((550,240),(590,268),(624,280),(654,268),(654,243)),44,'mid'),(((545,262),(578,286),(604,306),(612,336),(598,358)),44,'mid'),(((590,300),(640,322),(690,350),(728,356),(746,338)),50,'mid'),(((600,340),(650,372),(700,388),(738,376),(746,352)),44,'grey'),(((620,372),(668,398),(706,424),(738,442),(757,428)),42,'grey'),(((640,410),(672,436),(700,470),(724,488),(744,476)),40,'dark'),(((604,330),(600,370),(606,410),(614,450),(618,500)),40,'grey'),(((622,350),(630,390),(634,430),(634,470),(628,520)),34,'grey')]
    front=[(((420,190),(370,200),(300,196),(240,214),(200,250)),60,'dark'),(((400,180),(460,196),(520,214),(572,262)),60,'dark')]+front
    for i,(P,w,k) in enumerate(front):
        k0=len(head.OUT); fr(P,w,k,l=26 if i>1 else 4,far=-46 if P[-1][0]>690 or P[-1][0]<135 else 0)
        if P[0][0]>=590: MIR.extend(dict(o,v=o['v']*[-1,1,1],n=o['n']*[-1,1,1],f=[f[::-1] for f in o['f']],name='m_'+o['name']) for o in head.OUT[k0:])
    # the sides and the back, that the drawing doesn't show: big curls that turn out under the cap
    def hook(a,y,L,w,dirn,kind,out_=46,lift=6):
        t=np.array([0,.3,.62,.84,1.]); aa=a+dirn*np.array([0,3,8,17,25])*1.; yy=y+L*np.array([0,.42,.86,.98,.86]); l=lift+out_*np.array([.0,.35,.55,.95,1.25]); lap([hpt(np.radians(x),d,z) for x,d,z in zip(aa,yy,l)],w,kind,U(),n=16,k=6,flat=.44,a=.36,root=.7)
    for row,(y0,L,w,st) in enumerate(((0,150,74,17),(70,150,70,16),(140,140,62,15))):
        for a in np.arange((96,112,124)[row],(266,250,238)[row],st):
            y=float(RIM(a))-34+y0
            if y+L*.8>float(HL(a))+58: continue
            hook(a+U(-4,4),y+U(-10,10),L*U(.85,1.1),w*U(.85,1.15),1 if U()<.5 else -1,'mid' if U()<.6 else 'dark',U(30,52),2+row*-6)
    for a in np.arange(124,238,11.): hook(a+U(-3,3),110+U(-14,10),U(100,130),U(48,58),1 if U()<.5 else -1,'dark' if U()<.6 else 'mid',U(14,34),-16)
head_(OUT)
# ================================================================ he stands as in the drawings from the front, the back and the side. everything is in metres, 1 px of those three is PX of them
C.CX,C.HZ,C.DD=569.,630.,9000.; C.hairmove=.18; PX=.00113
o_={b['n']:np.array(b['at'])/C.S for b in BASE}; turn=rot([0,1,0],np.radians(-18.))
rig({k:(lambda p:(C.CX+p[0],C.HZ+420-p[1],p[2]))(turn@(o_[k]-o_['Neck'])) for k in('Hips','Neck','LeftArm','RightArm','LeftForeArm','LeftHand','RightForeArm','RightHand','LeftLeg','LeftFoot','RightLeg','RightFoot')},-18.,prop=dict(torso=1.07,shoulder=1.27,arm=1.24,fore=1.0,leg=1.03,shin=.97,hip=1.22))
atlas_size(1700,1.); import rest; thin=rest.rail3; LW=3.
def rail3(Q,out,w,W,col='#1b1214',al=1.,lift=1.,**k): return thin(Q,out,np.asarray(w)*LW,W,col,al,lift*2.2,**k)      # his drawing is three times as close as the others', so a line of the kit is three times as wide in its px
rest.rail3=rail3
INK_='#17110f'; PICS={k:Image.open(f'{core.DRAW}/smith-{k}.png').convert('RGB') for k in('front','side','back')}
hx=lambda x:(x-430)*PX; hy=lambda y:(1440-y)*PX; wm=lambda A,**k:wrapmap(A,mirror=True,**k)
def lift(name,poly,holes=(),k=1.2,**kw):
    """the colours of a piece as it is drawn from the front, the side or the back, without its ink"""
    old=C.PIC; C.PIC=PICS[name]; A=paint(poly,holes,scale=k,**kw); C.PIC=old; return A
def cut(name,box_,poly,holes=(),k=1.6,flip=False):
    """the same, as a picture of its own"""
    b=box_; w,h=int((b[2]-b[0])*k),int((b[3]-b[1])*k); c=np.asarray(PICS[name].crop(b).resize((w,h),Image.LANCZOS)).astype(float)/255; T=lambda P:[((x-b[0])*k,(y-b[1])*k) for x,y in P]; m=ER(rast([T(poly)],(h,w)),iterations=int(5*k))
    if len(holes): m&=~DI(rast([T(p) for p in holes],(h,w)),iterations=int(2.5*k))
    i=Image.fromarray((np.clip(fillout(c,m),0,1)*255+.5).astype(np.uint8)); return i.transpose(Image.FLIP_LEFT_RIGHT) if flip else i
def inset(R_,k=.10):
    """rows of outline points, moved in from the ink"""
    return [((a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k),(b[0]+(a[0]-b[0])*k,b[1]+(a[1]-b[1])*k)) for a,b in R_]
def hipleg(Q):
    W=np.zeros((len(Q),len(BN))); k=sm((.70-Q[:,1]*C.S)/.20)*.55; l=sm((Q[:,0]*C.S+.05)/.10); W[:,bi['Hips']]=1-k; W[:,bi['LeftUpLeg']]=k*l; W[:,bi['RightUpLeg']]=k*(1-l); return W
def skirtW(Q): a=torsoW(Q); b=hipleg(Q); k=sm((.80-Q[:,1]*C.S)/.08)[:,None]; return a*(1-k)+b*k
# ---- the linen shirt
LIN='#e4d7ba'; LD='#b3a184'; LL='#f3ead2'
TEE=own(garment(640,560,LIN,[([(.60,.10),(.72,.30),(.70,.55),(.58,.45)],.5),([(.30,.35),(.42,.30),(.44,.60),(.34,.62)],.55),([(.55,.78),(.70,.74),(.72,.98),(.58,.98)],.45),([(.86,.72),(.93,.76),(.92,.98),(.84,.98)],.4)],[([(.80,.10),(.95,.08),(.96,.3),(.82,.32)],.5)],[([(.0,.965),(.5,.965),(1,.965)],1.4,'#9c8a6d')],dark=LD,light=LL,ink=INK_,folds=shirtfolds()+[([(.95,.55),(.90,.66),(.93,.80)],7,1.8),([(.80,.60),(.77,.72),(.80,.86)],-7,1.8)]))
tq=coat('tee',[(1.266,.074,.050,.066),(1.245,.112,.062,.078),(1.215,.150,.082,.096),(1.12,.164,.112,.118),(1.0,.158,.126,.112),(.90,.148,.132,.094),(.86,.146,.134,.088),(.80,.160,.136,.104),(.72,.178,.124,.118),(.686,.183,.118,.122)],wrapmap(TEE,mirror=True),n=44,m=72,weights=skirtW,lining='#8f7f66')
def NL(a): c=np.cos(a); return np.sin(a)*.088/C.S,(1.262-.036*max(0,c)**1.4-.052*max(0,1-abs(a)/.30)+.004*max(0,-c))/C.S,(c*(.078 if c>0 else .060)+.004+.016*max(0,1-abs(a)/.3))/C.S
neckline('tee',NL,12); edgeline('tee',sides=())
for o in PARTS:                                  # the inside follows the opening
    if o['name']=='tee_in': o['v']=tq['v']-tq['n']*2.4; o['n']=-tq['n']
for x in(-1,1): lineon(tq,[(x*.004,.085),(x*.022,.10),(x*.026,.14)],1.6,al=.7)
ch=coat('chest',[(1.268,.070,.060,.045),(1.245,.086,.062,.05),(1.215,.100,.073,.05),(1.18,.106,.088,.05),(1.14,.108,.100,.05)],None,n=12,m=40,mat='toon',C_=SKIN)
for P in([(.97,.30),(.93,.36),(.87,.33)],[(.03,.30),(.07,.36),(.13,.33)],[(.985,.42),(.99,.62)]): lineon(ch,P,3.,'#5a2a1a',.8,1.6)
SL=own(garment(320,240,LIN,[([(.55,.05),(.72,.10),(.70,.60),(.56,.70)],.5)],[([(.10,.10),(.26,.06),(.28,.3),(.14,.36)],.5)],dark=LD,light=LL,ink=INK_,folds=[([(.05,.30),(.18,.42),(.34,.46)],8),([(.60,.20),(.52,.42),(.38,.60)],-9),([(.95,.35),(.80,.48),(.64,.50)],9),([(.08,.66),(.22,.62),(.36,.74)],7)]))
for s in('Left','Right'):
    sl=tube('slv'+s,s,'arm',[(-.13,.018,.032,-.056),(-.09,.040,.056,-.046),(-.01,.054,.068,-.024),(.12,.060,.076,-.010),(.32,.063,.076,-.002),(.55,.064,.074,.002),(.74,.063,.071,.002),(.82,.062,.068,.002)],wm(SL,off=.21),n=28,m=28,t01=(-.13,.85))
    ro=tube('roll'+s,s,'arm',[(.70,.063,.070,.002),(.715,.071,.079,.002),(.80,.074,.081,.002),(.84,.070,.077,.002),(.86,.073,.080,.002),(.93,.074,.080,.002),(.965,.067,.073,.002)],wm(SL,off=.27),n=18,m=28,cuff='#8f7f66',t01=(.35,1.15)); ringat(ro,.98,3.); ringat(ro,.03,2.8); ringat(ro,.55,2.2,al=.8)
# ---- arms, and gloves of thick leather
FA=lift('front',[(152,586),(170,583),(205,592),(232,612),(215,650),(192,686),(150,664),(132,656)],k=1.6)
GL=lift('front',[(112,660),(150,657),(180,670),(201,699),(163,744),(160,762),(98,762),(100,740),(106,700)],k=1.6); LEATH='#6d4c37'
for s in('Left','Right'):
    tube('fore'+s,s,'arm',[(.72,.044,.050),(.98,.047,.049),(1.12,.047,.047),(1.35,.042,.043),(1.55,.036,.037)],quadmap(inset([((150,586),(234,614)),((142,615),(222,640)),((132,656),(196,684))]),FA,ts=[.85,1.15,1.5]),n=20,m=22)
    g=tube('cuffg'+s,s,'arm',[(1.38,.053,.055),(1.42,.054,.056),(1.60,.048,.049),(1.80,.039,.041),(1.90,.036,.038),(1.96,.038,.040),(2.04,.033,.036)],quadmap(inset([((110,660),(202,699)),((106,700),(184,722)),((99,742),(163,746)),((98,762),(160,762))]),GL,ts=[1.38,1.62,1.92,2.04]),n=24,m=24,mirror=False); ringat(g,.015,3.4); ringat(g,.09,1.6,al=.7); ringat(g,.74,2.4,al=.8); ringat(g,.88,2.,al=.7)
    e=g['v'].reshape(24,24,3)[0]; c=e.mean(0); d=nz(at[s+'Hand']-at[s+'ForeArm']); V=np.r_[e,c+(e-c)*.90+d*2,c+(e-c)*.80+d*60]; put('cuffin','plain',V,[[i*24+j,(i+1)*24+j,(i+1)*24+(j+1)%24,i*24+(j+1)%24][::1 if s=='Left' else 1] for i in(0,1) for j in range(24)],np.repeat(g['w'][:1],72,0),(*hexc('#2a1b14'),1.)); q_=PARTS[-1]; PARTS.append(dict(q_,f=q_['f'][:,::-1],n=-q_['n']))
hands(LEATH,size=1.10); handlife(['handLeft','handRight'],ao=.9,tip='#7d5a42',tipk=.3)
# ---- trousers
TRO='#554c3e'
TR=own(garment(600,700,TRO,[([(.55,.0),(.72,.02),(.70,.5),(.58,.4)],.5)],[([(.10,.12),(.20,.12),(.23,.30),(.15,.34)],.5),([(.08,.70),(.2,.68),(.22,.82),(.1,.84)],.4)],[([(.5,.0),(.5,.5),(.5,1)],1.8)],dark='#332d26',light='#70654f',ink=INK_,folds=legfolds(.60)))
coat('hips',[(.80,.138,.100,.092),(.74,.150,.104,.108),(.68,.158,.106,.116),(.63,.160,.106,.116),(.585,.148,.098,.108)],lambda a,t:wm(TR)(a,np.asarray(t)*.2),n=16,m=36)
tube('legR','Right','leg',[(-.10,.074,.104,.0),(.10,.084,.106,.0),(.35,.086,.100,.002),(.70,.080,.089,.002),(.95,.073,.081,.002),(1.10,.075,.083,.002),(1.28,.077,.084,.0),(1.40,.066,.070,.0),(1.46,.058,.062,.0)],wrapmap(TR,off=-.24,mirror=True),n=44,m=28,t01=(-.10,1.46))
tube('legL','Left','leg',[(-.10,.074,.104,.0),(.10,.082,.104,.0),(.35,.079,.090,.002),(.70,.070,.076,.002),(.95,.060,.064,.0),(1.10,.058,.062,.0),(1.35,.055,.060,-.0),(1.70,.045,.050,.0),(2.0,.042,.046,.0)],wrapmap(TR,off=.24,mirror=True),n=40,m=26,t01=(-.10,2.0))
# ---- boots
BO=own(cut('side',(306,1322,508,1440),[(303,1316),(398,1316),(400,1335),(430,1362),(455,1380),(490,1395),(505,1405),(512,1430),(470,1442),(400,1438),(372,1428),(352,1436),(305,1430),(300,1400)]))
SHF=own(cut('side',(298,1245,402,1345),[(300,1248),(330,1258),(398,1256),(396,1310),(402,1330),(400,1345),(305,1345),(310,1310)],flip=True)); CUF=own(cut('side',(284,1178,418,1258),[(296,1180),(340,1192),(400,1192),(398,1204),(392,1256),(330,1257),(285,1236)],flip=True))
for s in('Left','Right'):
    o=boot(s,BO,scale=1.0,wo=(8,26,33,35,35,42,41,30,9),wi=(8,26,32,31,31,38,39,29,9),top=(56,84,100,106,90,70,59,48,26),lift=(4,1,2,2,8))
sh_=tube('shaft','Right','leg',[(1.50,.056,.060),(1.72,.053,.058),(1.86,.050,.055,0,.0),(1.95,.053,.058,0,.004),(2.05,.046,.054,0,.004)],wm(SHF),n=18,m=26,t01=(1.50,2.05)); ringat(sh_,.80,2.,al=.7)
cu=tube('bootcuff','Right','leg',[(1.36,.066,.070),(1.375,.074,.078),(1.50,.075,.079),(1.64,.077,.081)],wm(CUF),n=14,m=30,cuff='#33211a',t01=(1.36,1.64)); ringat(cu,.05,3.); ringat(cu,.98,3.2)
# ---- the apron
APRON=[(323,414),(537,414),(545,450),(556,500),(568,545),(571,580),(566,600),(572,622),(562,646),(566,690),(573,800),(578,900),(582,985),(520,1000),(430,1012),(360,1004),(310,992),(254,980),(262,900),(274,800),(286,700),(294,680),(296,648),(284,622),(292,600),(288,580),(290,562),(306,500),(316,450)]
TAILS=[[(294,640),(330,652),(400,662),(408,656),(446,654),(456,662),(520,656),(564,642),(566,672),(520,682),(462,688),(476,720),(483,794),(460,822),(446,690),(420,692),(408,690),(400,838),(372,812),(382,740),(400,686),(330,682),(295,668)]]
AP=lift('front',APRON,TAILS+[[(324,400),(354,400),(354,452),(324,452)],[(502,400),(532,400),(532,452),(502,452)]],k=1.25,er=3.)
EL=lambda y:np.interp(y,[414,450,500,562,600,622,648,690,800,900,985],[323,316,306,290,292,285,295,286,273,262,254]); ER_=lambda y:np.interp(y,[414,450,500,545,600,622,648,690,800,900,985],[537,545,556,568,567,572,562,566,573,578,582])
def drape(name,rows,uvf,n=52,m=61,W=skirtW,pw=2.25,hem=0.,lining=None):
    """a sheet around the front of the body. rows from the top: (height, half width, front depth, back depth, how far around in degrees)"""
    r=np.array(rows,float); k=np.linspace(0,1,len(r)); g=np.stack([PI(k,r[:,i])(np.linspace(0,1,n)) for i in range(5)],1); e=2/pw; V=[]; U=[]; s=np.linspace(-1,1,m); u=np.linspace(0,1,n)
    for i in range(n):
        th=np.radians(g[i,4])*s; x=np.sign(np.sin(th))*np.abs(np.sin(th))**e*g[i,1]; z=np.where(np.cos(th)>=0,g[i,2],g[i,3])*np.sign(np.cos(th))*np.abs(np.cos(th))**e; low=sm((u[i]-.6)/.4); z=z+low*.007*np.cos(th*7+.6)*np.cos(th/2); y=np.full(m,g[i,0])-hem*u[i]**6*np.cos(np.clip(th,-1.57,1.57)); V.append(np.stack([x,y,z],1)/C.S); X=x/max(np.abs(x).max(),1e-6); q_=np.clip(np.abs(s),0,1); U.append(np.stack([np.sign(s)*(np.abs(X)*(1-sm((q_-.35)/.4))+(.80+.20*q_)*np.abs(X)**.3*q_**.5*sm((q_-.35)/.4)),np.full(m,g[i,0])],1))
    V=np.array(V); U=np.array(U).reshape(-1,2); P_=V.reshape(-1,3); F=face_out(P_,quads(n,m,False),P_*[1,0,1]); T=uvf(U); q_=put(name,'cloth',P_,F,W(P_),T=np.c_[T,T,np.ones(len(T))]); q_.update(n_=n,m_=m,open=True)
    if lining: put(name+'_in','plain',P_-vn(P_,F)*2.6,[f[::-1] for f in F],W(P_),(*hexc(lining),1.))
    return q_
def aprmap(U): y=1440-U[:,1]/PX; a,b=EL(y),ER_(y); return uv(np.stack([(a+b)/2+(b-a)/2*U[:,0]*.985,y],1),AP)
ap=drape('apron',[(1.158,.123,.150,.10,62),(1.13,.132,.151,.10,66),(1.06,.150,.154,.11,78),(.99,.166,.158,.116,96),(.93,.168,.164,.108,118),(.895,.162,.160,.102,128),(.86,.158,.150,.098,124),(.80,.172,.160,.112,112),(.70,.194,.166,.126,103),(.60,.198,.170,.130,99),(.515,.204,.172,.134,97)],aprmap,hem=.022,lining='#33241c')
edgeline('apron',w=3.4); G=ap['v'].reshape(52,61,3); N_=ap['n'].reshape(52,61,3); W_=ap['w'].reshape(52,61,-1); rail3(G[0],N_[0],3.4,W_[0],lift=1.4,both=True); lineon(ap,[(.03,.03),(.03,.3),(.028,.5)],1.4,al=.55); lineon(ap,[(.97,.03),(.97,.3),(.972,.5)],1.4,al=.55); lineon(ap,[(.03,.975),(.3,.978),(.7,.978),(.97,.975)],1.6,al=.6,n=40)
# ---- its belt, with a knot
BEL=own(garment(420,56,'#6a4534',[([(.0,.6),(1,.62),(1,1),(0,1)],.5)],[([(.10,.2),(.30,.2),(.30,.45),(.10,.45)],.6),([(.6,.2),(.7,.2),(.7,.5),(.6,.5)],.5)],[([(.10,.5),(.25,.42),(.40,.5)],1.4),([(.6,.55),(.72,.48),(.85,.56)],1.4)],dark='#44291f',light='#86604a',ink=INK_)); STR=own(garment(70,420,'#6a4838',[([(.62,.0),(1,.0),(1,1),(.62,1)],.6)],[([(.1,.1),(.35,.1),(.35,.3),(.1,.3)],.5),([(.15,.55),(.4,.5),(.4,.75),(.15,.8)],.5)],[],dark='#46302a',light='#86654f',ink=INK_))
bl=coat('belt',[(.896,.164,.163,.104),(.892,.170,.169,.110),(.862,.169,.167,.110),(.858,.163,.161,.104)],wm(BEL),n=8,m=52,weights=skirtW); ringat(bl,.10,3.); ringat(bl,.92,3.)
block('knot',(.0,.874,.176),np.eye(3),(.052,.050,.034),dict(Hips=.6,Spine=.4),BEL,(.1,.1,.3,.8),bev=.62); PARTS[-1]['v'];
def strap(name,Q,N,w,th,W,A,ends=True,o=0):
    """a flat strip of leather. Q: its way in px, N: where its face looks, w and th in metres"""
    n=len(Q); d=nz(np.gradient(Q,axis=0)); N=nz(N-d*(N*d).sum(1,keepdims=True)); b=np.cross(d,N); w=np.broadcast_to(np.asarray(w,float),n)[:,None]/C.S/2; h=th/C.S; V=np.stack([Q-b*w,Q-b*w*.96+N*h,Q+b*w*.96+N*h,Q+b*w],1).reshape(-1,3); F=outward(V,quads(n,4),np.repeat(Q+N*h/2,4,0)); k=(n-1)*4; F=F+[[0,1,2,3],[3,2,1,0],[k,k+1,k+2,k+3],[k+3,k+2,k+1,k]]; Wt=np.repeat(W(Q),4,0); L=np.linspace(.02,.98,n); T=uv(np.stack([A[2][2]*np.tile([.02,.05,.95,.98],n),A[2][3]*np.repeat(L,4)],1),A); put(name,'cloth',V,F,Wt,T=np.c_[T,T,np.ones(len(T))],o=o)
    for g in(-1,1): rail3(Q+b*w*g*.97+N*h,N,3.,W(Q),lift=1.2)
for g,x1,y1,x0 in((-1,-.050,.688,.012),(1,.034,.698,.014)):      # its two tails
    P=cr_(M([(g*.016,.870,.186),(x0*g*1.9,.842,.190),(g*.036,.78,.184),(x1,y1,.182)]),24); strap('tail',P,np.tile([0,.1,1.],(24,1)),ax([.022,.028,.036,.044],24),.006,skirtW,STR)
# ---- the straps over his shoulders: they cross on his back
def hug(P,on=('tee',),l=2.):
    """a way through space, laid on the parts it is close to"""
    V=np.concatenate([o['v'] for o in PARTS if o['name'] in on]); k=0; F=[]
    for o in PARTS:
        if o['name'] in on: F+=[[int(i)+k for i in f] for f in o['f']]; k+=len(o['v'])
    b=BVHTree.FromPolygons([tuple(v) for v in V],F); Q=[]; N=[]
    for p in P: a=b.find_nearest(Vector(p)); n=np.array(a[1]); n=n*np.sign(n@(p-np.array([0,p[1]-20,0]))+1e-9); Q.append(np.array(a[0])); N.append(n)
    N=nz(GF(np.array(N),(2.5,0),mode='nearest')); Q=GF(np.array(Q),(1.6,0),mode='nearest'); return Q+N*l,N
tw=restW('tee')
for g in(-1,1):
    P=cr_(M([(g*.100,1.128,.170),(g*.098,1.17,.150),(g*.094,1.215,.125),(g*.092,1.250,.080),(g*.092,1.275,.02),(g*.090,1.268,-.05),(g*.080,1.235,-.105),(g*.040,1.15,-.135),(-g*.002,1.075,-.135),(-g*.056,.985,-.125),(-g*.114,.872,-.105)]),60); Q,N=hug(P,l=4. if g>0 else 6.); fr=sm((np.linspace(0,1,60)-.10)/.06)[:,None]; fz=np.array([np.interp(p[1],G[::-1,30,1],G[::-1,30,2]) for p in P]); Q0=np.stack([P[:,0],P[:,1],np.array([G[np.argmin(np.abs(G[:,30,1]-p[1]))][np.argmin(np.abs(G[0,:,0]-p[0]))][2] for p in P])+3],1); Q=Q0*(1-fr)+Q*fr; N=nz(np.array([0,.05,1.])*(1-fr)+N*fr); Q=GF(Q,(1.5,0),mode='nearest'); strap('strap',Q,N,.032,.006,tw,STR); c=M([g*.100,1.142,0]); z=Q[2,2]+9
    lathe('rivet',np.array([g*.100,1.143,z*C.S]),(0,0,1),[(-.001,.0085),(.002,.0085),(.0035,.005),(.004,.001)],col='#b08a62',mat='metal',W=dict(Spine2=1.),m=14)
# ---- the brace on his left leg, that he made himself: bronze plates in front, bars and discs beside, straps behind
BRZ='#c08f3e'
def plate(name,rows,amax,t0,t1,A,xc,s='Left',n=16,m=25,lift_=.0,rim=3.2,scl=1.):
    """a shaped plate in front of the leg. rows: (share, half width, half depth). t0, t1: its upper and lower edge, as shares, in the middle and at the sides"""
    J=[at[s+b]*C.S for b in('UpLeg','Leg','Foot')]; r=np.array(rows,float); al=np.radians(np.linspace(-amax,amax,m)); w=(1-np.cos(al))/(1-np.cos(np.radians(amax))); V=[]; TT=[]
    for i in range(n):
        u=i/(n-1); t=(t0[0]+(t0[1]-t0[0])*w)*(1-u)+(t1[0]+(t1[1]-t1[0])*w)*u; c=np.array([J[0]+(J[1]-J[0])*q if q<=1 else J[1]+(J[2]-J[1])*(q-1) for q in t]); hw,hd=np.interp(t,r[:,0],r[:,1])+lift_,np.interp(t,r[:,0],r[:,2])+lift_; V.append(np.stack([c[:,0]+np.sin(al)*hw,c[:,1],c[:,2]+np.cos(al)*hd],1)); TT.append(t)
    V=np.array(V); P_=V.reshape(-1,3)/C.S; t=np.array(TT).ravel(); F=face_out(P_,quads(n,m,False),(V-np.array([J[0][0],0,0])).reshape(-1,3)*[1,0,1]); W=chain(t,KEYS['leg'](s)); T=uv(np.stack([xc+(V[...,0].ravel()-J[0][0])/PX*scl,1440-V[...,1].ravel()/PX],1),A); q_=put(name,'cloth',P_,F,W,T=np.c_[T,T,np.ones(len(T))]); put(name+'_in','plain',P_-q_['n']*4,[f[::-1] for f in F],W,(*hexc('#5a3f1c'),1.)); q_.update(n_=n,m_=m,open=True); G_=P_.reshape(n,m,3); N1=q_['n'].reshape(n,m,3); W1=W.reshape(n,m,-1)
    for L in(np.s_[0],np.s_[-1],np.s_[:,0],np.s_[:,-1]): rail3(G_[L],N1[L],rim,W1[L],lift=1.4,both=True)
    return q_
TH=lift('front',[(476,1005),(580,990),(588,1040),(560,1024),(530,1026),(508,1040),(490,1052)],k=1.6); DO=lift('front',[(494,1080),(505,1060),(530,1043),(556,1041),(578,1056),(590,1078),(586,1112),(565,1132),(540,1138),(512,1128),(497,1110)],k=1.8); SN=lift('front',[(495,1145),(508,1145),(525,1156),(550,1160),(575,1152),(590,1132),(600,1190),(592,1260),(592,1312),(594,1334),(575,1322),(555,1322),(535,1328),(524,1342),(515,1290),(500,1220)],k=1.6); AN=lift('front',[(530,1352),(545,1340),(565,1334),(585,1336),(612,1374),(585,1366),(560,1370),(536,1386)],k=1.6)
plate('thighpl',[(.2,.092,.108),(.5,.088,.100),(.86,.078,.088)],78,(.42,.36),(.70,.86),TH,538)
plate('shinpl',[(1.2,.064,.076),(1.5,.063,.074),(1.8,.053,.062),(2.0,.052,.062)],80,(1.30,1.22),(1.90,1.98),SN,547,n=26)
kc=np.array([.093,.404,.050]); a_=np.linspace(0,1,12); th=np.linspace(0,2*np.pi,30,endpoint=False); V=[]
for u in a_: rr=np.sin(u*np.pi/2); V.append(np.stack([kc[0]+np.cos(th)*rr*.056,kc[1]+np.sin(th)*rr*.055*(1-.10*np.abs(np.cos(th))),kc[2]+.056*np.cos(u*np.pi/2)**.9-.030*(np.cos(th)*rr)**2],1))
V=np.array(V).reshape(-1,3); F=face_out(V,quads(12,30),V-kc+[0,0,.06]); Kw=wt(len(V),LeftLeg=.35,LeftKnee=.65); T=uv(np.stack([542+(V[:,0]-kc[0])/PX*.86,1089-(V[:,1]-kc[1])/PX*.90],1),DO); q_=put('kneepl','cloth',V/C.S,F,Kw,T=np.c_[T,T,np.ones(len(T))]); R0=q_['v'].reshape(12,30,3)[-1]; R1=q_['n'].reshape(12,30,3)[-1]; ix=np.r_[0:30,0]; rail3(R0[ix],R1[ix],3.4,Kw[ix],lift=1.4,both=True); X=q_['v'].reshape(12,30,3)[8]; rail3(X[ix],q_['n'].reshape(12,30,3)[8][ix],1.6,Kw[ix],lift=1.4,al=.55)
P=[]
for t_,z_,h_ in((0,.060,.128),(.33,.082,.110),(.66,.104,.092),(1.,.126,.076)): P.append([(x_*(.040+.006*t_),h_-.35*(abs(x_)**2.4)*.05,z_-.030*abs(x_)**2.2) for x_ in np.linspace(-1,1,17)])
V=np.array(P)+[.093,0,0]; V=np.array([cr_(V[:,j],10) for j in range(17)]).transpose(1,0,2); n_=10; Fw=wt(170,LeftFoot=.8,LeftLeg=.2); P_=V.reshape(-1,3)/C.S; F=face_out(P_,quads(10,17,False),np.array([0,1.,1.])); U_=np.stack(np.meshgrid(np.linspace(0,1,10),np.linspace(-1,1,17),indexing='ij'),-1).reshape(-1,2); T=uv(np.stack([569+U_[:,1]*30+U_[:,0]*4,1342+U_[:,0]*30+np.abs(U_[:,1])**2*10],1),AN); q_=put('anklepl','cloth',P_,F,Fw,T=np.c_[T,T,np.ones(170)]); G_=P_.reshape(10,17,3); N1=q_['n'].reshape(10,17,3)
for L in(np.s_[0],np.s_[-1],np.s_[:,0],np.s_[:,-1]): rail3(G_[L],N1[L],3.,Fw.reshape(10,17,-1)[L],lift=1.4,both=True)
lt=lambda P:chain(np.clip(np.where(P[:,1]*C.S>at['LeftLeg'][1]*C.S,(at['LeftUpLeg'][1]-P[:,1])/(at['LeftUpLeg'][1]-at['LeftLeg'][1]),1+(at['LeftLeg'][1]-P[:,1])/(at['LeftLeg'][1]-at['LeftFoot'][1])),0,1.99),KEYS['leg']('Left'))
for g in(-1,1):
    top_=.600 if g>0 else .52; pipe('bar',[(.093+g*.094,top_,-.004),(.093+g*.090,.50,-.004),(.093+g*.076,.415,-.004)],.0085,lt,col=BRZ,mat='metal',k=8,n=14,flat_=.55,side=(1,0,0)); pipe('bar',[(.093+g*.076,.405,-.004),(.093+g*.072,.30,-.004),(.093+g*.060,.19,-.004),(.093+g*.056,.108,.0)],.0085,lt,col=BRZ,mat='metal',k=8,n=18,flat_=.55,side=(1,0,0))
    for y_,x_,r_ in((.404,.074,.034),(.112,.054,.022)): lathe('hinge',(.093+g*x_,y_,-.004),(g,0,0),[(-.004,.001),(-.004,r_*.96),(.002,r_),(.008,r_*.94),(.010,r_*.70),(.007,r_*.64),(.010,r_*.42),(.013,.001)],col=BRZ,mat='metal',W=lt,m=26)
for t_,w_,d_ in((.37,.089,.101),(.66,.084,.093),(1.02,.066,.070),(1.44,.066,.073),(1.84,.054,.061)):
    bt=tube('legstrap','Left','leg',[(t_-.055,w_-.002,d_-.002,0,-.004),(t_-.045,w_+.003,d_+.003,0,-.004),(t_+.045,w_+.002,d_+.002,0,-.004),(t_+.055,w_-.003,d_-.003,0,-.004)],wm(BEL),n=6,m=28,t01=(t_-.055,t_+.055)); ringat(bt,.12,2.6); ringat(bt,.88,2.6)
    k=(np.cos(np.linspace(0,1,28,endpoint=False)*2*np.pi)>.45)      # in front the plates cover them
    for g in(1,): block('buckle',(.093+g*(w_+.006),at['LeftUpLeg'][1]*C.S-(at['LeftUpLeg'][1]-at['LeftLeg'][1])*C.S*t_ if t_<=1 else (at['LeftLeg'][1]-(at['LeftLeg'][1]-at['LeftFoot'][1])*(t_-1))*C.S,.012),np.eye(3),(.012,.036,.030),lt,None,col='#5a3c2c',mat='toon',bev=.35)
neck2(SKIN,'#a8623f',top=(.040,-.012),bottom=(-.030,.004),rad=.056,flare=.026,line='#5a2a1a',jaw=.62,lines=[([(38,.55),(30,.30),(20,.06)],.0026),([(-38,.55),(-30,.30),(-20,.06)],.0026)])
C.views=dict(head=(200,100,1000,1100))
take_head(); write(OUT)
