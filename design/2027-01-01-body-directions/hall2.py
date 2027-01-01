exec(open('lib.py').read())
# hall2.py p|w OUT K SAMPLES evening|night : the hall of skeletons in stone, bronze and bone
which,out,K,SM=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]); EVE=(sys.argv[5] if len(sys.argv)>5 else 'evening')=='evening'
M2=np.load('/tmp/b3/more.npz'); TX='/tmp/b3/tx/'
W2,Y0,SP=10.6,-10,10.4; BAY=6.32; n=7; Y1=Y0+BAY*n
# ---------- what things are made of
def deep(a,dist=.5,low=.25):
    x=a.n('AmbientOcclusion'); x.samples=6; x.inputs['Distance'].default_value=dist; return a.ramp(x.outputs['AO'],[(.35,(low,low*.85,low*1.05)),(.85,(1,1,1))])
def worn(a,c,k=.35,scale=1.6):
    """strokes of a dry brush"""
    w=a.obj(True); n1=a.ramp(a.noise(scale,6,a.map(w,(1,1,.45)),dist=.6),[(.35,(1-k,1-k,1-k*.8)),(.65,(1,1,1))]); n2=a.ramp(a.noise(scale*5,4,a.map(w,(1,1,.25))),[(.35,(1-k*.5,)*3),(.6,(1,1,1))]); return a.mix(1.,a.mix(1.,c,n1,'MULTIPLY'),n2,'MULTIPLY')
def boxmap(a,img,size,turn=0):
    """a painted sheet on every side of a thing"""
    t=a.n('TexImage'); t.image=bpy.data.images.load(TX+img,check_existing=True); t.extension='MIRROR'; t.projection='BOX'; t.projection_blend=.15; a.l(a.map(a.obj(True),(1/size[0],1/size[0],1/size[1])),t.inputs[0]); return t.outputs[0]
def stone(img,size,tint,k=.3,rough=.75,bstr=.5,bdist=.08,aod=.7,low=.3):
    a=Mat('stone'); c=boxmap(a,img,size); bw=a.n('RGBToBW'); a.l(c,bw.inputs[0]); return a.prin(a.mix(1.,worn(a,a.mix(1.,c,tint,'MULTIPLY'),k),deep(a,aod,low),'MULTIPLY'),rough,bump=bw.outputs[0],bstr=bstr,bdist=bdist)
WALL=stone('blocks.png',(10.6,5.0),(.95,.80,.66)); SLAB=stone('slab.png',(2.3,1.9),(.86,.78,.68),.3); DARK=stone('slab.png',(3.1,2.4),(.33,.30,.36),.4); BACK=stone('blocks.png',(10.6,5.0),(.34,.29,.33))
def metal(c,dark,rough=.34,scale=2.2,green=None):
    a=Mat('bronze'); n=a.noise(scale,7,a.obj(True),dist=.8); col=a.mix(a.ramp(n,[(.32,(0,0,0)),(.62,(1,1,1))]),dark,c)
    if green: col=a.mix(a.ramp(a.noise(scale*.7,6,a.map(a.obj(True),(1,1,.35))),[(.60,(0,0,0)),(.72,(.6,.6,.6))]),col,green)
    r=a.math('ADD',rough-.08,a.math('MULTIPLY',n,.3)); return a.prin(a.mix(1.,col,deep(a,.25,.22),'MULTIPLY'),r,.82,bump=n,bstr=.15)
BRONZE=metal((.78,.42,.15),(.30,.13,.06),green=(.10,.25,.20)); IRON=metal((.13,.12,.14),(.05,.045,.06),.45)
def bones(light=(1.,.90,.68),mid=(.88,.70,.45),dark=(.30,.15,.08),scale=5,size=1.):
    a=Mat('bone'); g=a.n('NewGeometry'); pt=a.ramp(g.outputs['Pointiness'],[(.455,(0,0,0)),(.515,(1,1,1))]); o=a.obj(); n1=a.noise(scale,7,a.map(o,(1,1,.5)),dist=.7); st=a.noise(scale*6,5,a.map(o,(1,1,.3)))
    c=a.mix(a.ramp(n1,[(.34,(0,0,0)),(.60,(1,1,1))]),mid,light); c=a.mix(a.ramp(st,[(.60,(0,0,0)),(.75,(.45,.45,.45))]),c,dark); c=a.mix(pt,dark,c); return a.prin(a.mix(1.,c,deep(a,.22*size,.3),'MULTIPLY'),.5,bump=n1,bstr=.2,bdist=.03,sss=.04,sssr=(.3,.15,.08))
# ---------- the floor: stones of the forge, and the plate of bronze in them
PY=9.6; PS=14.2
a=Mat('floor'); w=a.obj(True); c=a.img(TX+'paving.png',a.map(w,(.115,.153,1))); bw=a.n('RGBToBW'); a.l(c,bw.inputs[0]); base=worn(a,a.mix(1.,c,(1.7,1.42,1.36) if EVE else (1.25,1.3,1.6),'MULTIPLY'),.25,.5)
FLOOR=a.prin(a.mix(1.,base,deep(a,.6,.4),'MULTIPLY'),a.math('ADD',.42,a.math('MULTIPLY',a.noise(.5,5,w),.3)),bump=bw.outputs[0],bstr=1.,bdist=.14)
raw('ground',[(-30,-20,0),(30,-20,0),(30,60,0),(-30,60,0)],[(0,1,2),(0,2,3)],FLOOR)
a=Mat('plate'); w=a.obj(True); tex=a.img('/tmp/b3/plate.png',a.map(w,(1/PS,1/PS,1),(.5,.5-PY/PS,0)),True,'CLIP'); s=a.n('SeparateColor'); a.l(tex,s.inputs[0]); R,G,B=s.outputs; c=a.img(TX+'paving.png',a.map(w,(.09,.12,1),(.3,.2,0))); bw=a.n('RGBToBW'); a.l(c,bw.inputs[0]); dk=worn(a,a.mix(1.,c,(.85,.76,.86),'MULTIPLY'),.25,.5)
lin=a.ramp(R,[(.25,(0,0,0)),(.5,(1,1,1))]); lb=a.n('RGBToBW'); a.l(lin,lb.inputs[0]); f=lb.outputs[0]; n_=a.noise(1.1,6,w,dist=.5); br=a.mix(a.ramp(n_,[(.3,(0,0,0)),(.65,(1,1,1))]),(.46,.21,.08),(.92,.52,.20)); bn=a.mix(a.math('MULTIPLY',B,.42),dk,(.50,.30,.15)); bn=a.mix(a.math('MULTIPLY',G,.8),bn,(.36,.03,.025))
rr=a.math('SUBTRACT',a.math('ADD',.45,a.math('MULTIPLY',n_,.2)),a.math('MULTIPLY',f,.20)); h=a.math('ADD',bw.outputs[0],a.math('MULTIPLY',f,.35)); PLATE=a.prin(a.mix(f,bn,br),rr,a.math('MULTIPLY',f,.72),bump=h,bstr=.5,bdist=.05)
lathe([(0,.025),(PS*.49,.025),(PS*.4915,.025)],PLATE,128,at(0,PY,0)); lathe([(PS*.4915,.03),(PS*.495,.05),(PS*.505,.05),(PS*.508,.0)],BRONZE,128,at(0,PY,0))
# ---------- the walls
def voussoirs(X,s,y,zs,r,wd,mat,m=11,dp=.28,start=0.,end=math.pi):
    for k in range(m):
        t0,t1=start+(end-start)*k/m+.012,start+(end-start)*(k+1)/m-.012; key=k==m//2; R1=r+wd*(1.35 if key else 1); d=dp*(1.5 if key else 1); P=[]
        for x in(X+.05*s,X-s*d):
            for rr_,t in((r,t0),(r,t1),(R1,t1),(R1,t0)): P.append((x,y+rr_*math.cos(t),zs+rr_*math.sin(t)))
        o=raw('VOUSS',P,[(0,1,2),(0,2,3),(4,6,5),(4,7,6),(0,4,5),(0,5,1),(1,5,6),(1,6,2),(2,6,7),(2,7,3),(3,7,4),(3,4,0)],mat,smooth=False); b=o.modifiers.new('b','BEVEL'); b.width=.025; b.segments=2
def arched(X,s,y,z0,zs,rw,top,D,mat,inner):
    a=np.linspace(math.pi,0,19); arc=[(y-rw,z0)]+[(y+rw*math.cos(t),zs+rw*math.sin(t)) for t in a]+[(y+rw,z0)]; H=BAY/2; edge=[(y-H,z0),(y-H,zs)]+[(y+max(-H,min(H,math.cos(t)/max(abs(math.cos(t)),math.sin(t)/((top-zs)/H)+1e-9)*H)),min(top,zs+math.sin(t)/max(abs(math.cos(t))*(top-zs)/H,math.sin(t))*(top-zs))) for t in a[1:-1]]+[(y+H,zs),(y+H,z0)]
    m=len(arc); raw('WALL',[(X,*p) for p in arc]+[(X,*p) for p in edge],[q for j in range(m-1) for q in((j,j+1,m+j+1),(j,m+j+1,m+j))],mat,smooth=False); raw('deep',[(X,*p) for p in arc]+[(X+s*D,*p) for p in arc],[q for j in range(m-1) for q in((j,j+1,m+j+1),(j,m+j+1,m+j))],inner)
def column(x,y,h,r=.52):
    q=20; N_=q*8; Z=np.linspace(0,1,15); V=[];I=[]
    for z in Z:
        rr=r*(1-.16*z**1.4); 
        for k in range(N_): t=2*math.pi*k/N_; fl=abs(math.sin(t*q/2))**.55; e=min(1,min(z,1-z)*18); V.append(((rr-.065*fl*e)*math.cos(t),(rr-.065*fl*e)*math.sin(t),1.02+z*(h-2.02)))
    for j in range(len(Z)-1):
        for k in range(N_): a_,b_=j*N_+k,j*N_+(k+1)%N_; I+=[(a_,b_,b_+N_),(a_,b_+N_,a_+N_)]
    return [raw('COL',V,I,SLAB,m=at(x,y,0)),lathe([(r*1.42,.5),(r*1.5,.58),(r*1.5,.68),(r*1.38,.76),(r*1.2,.80),(r*1.16,.86),(r*1.28,.9),(r*1.28,.98),(r*1.04,1.04)],SLAB,48,at(x,y,0)),lathe([(r*.86,h-1.05),(r*.95,h-1.0),(r*.95,h-.93),(r*.86,h-.9),(r*.88,h-.72),(r*1.25,h-.5),(r*1.32,h-.42)],SLAB,48,at(x,y,0)),box(x-r*1.55,x+r*1.55,y-r*1.55,y+r*1.55,h-.42,h-.12,SLAB,.05),box(x-r*1.75,x+r*1.75,y-r*1.75,y+r*1.75,0,.5,SLAB,.06)]
skylight=(1,.62,.34) if EVE else (.34,.50,.95)
def showcase(X,s,y,k):
    """in every niche stands something small, and over it a lamp"""
    x=X+s*.55; box(x-.5,x+.5,y-.5,y+.5,0,.95,DARK,.05); box(x-.58,x+.58,y-.58,y+.58,.95,1.08,BRONZE,.03); f_=[('skull',4.6),('dogskull',6.5),('hand',5.5),('skull',4.6)][k%4]; p,i=weld(M2[f_[0]+'_p'].astype('f8'),M2[f_[0]+'_i']); p=(p-(p.min(0)+p.max(0))/2); p[:,1]-=p[:,1].min()
    if f_[0]=='hand': p=p*[1,-1,1]; p[:,1]-=p[:,1].min()
    mesh('SMALL',p,i,BN,m=at(x,y,1.08,f_[1],90*(-s)*-1+(180 if s>0 else 0)+(90 if f_[0]=='dogskull' else 0)))
    lathe([(.02,3.9),(.10,3.88),(.22,3.72),(.24,3.66)],BRONZE,20,at(x-s*.1,y,0)); lathe([(.02,3.72),(.09,3.68),(.07,3.6),(.01,3.58)],glow((1,.66,.30),7),12,at(x-s*.1,y,0)); tube([(x-s*.1,y,3.9),(x-s*.1,y,4.7)],.02,IRON,4)
    spot((x-s*.1,y,3.6),(x,y,1.2),95,200 if EVE else 130,(1,.66,.34),.6,.06)
BN=bones(size=.5)
for s in(-1,1):
    X=s*W2
    for k in range(n):
        y=Y0+BAY*(k+.5); arched(X,s,y,0,3.0,1.75,5.9,1.35,WALL,SLAB); voussoirs(X,s,y,3.0,1.75,.52,SLAB); raw('back',[(X+s*1.3,y-2,0),(X+s*1.3,y+2,0),(X+s*1.3,y+2,5),(X+s*1.3,y-2,5)],[(0,1,2),(0,2,3)],BACK,smooth=False)
        arched(X,s,y,5.9,7.7,1.45,SP,.6,WALL,SLAB); voussoirs(X,s,y,7.7,1.45,.38,SLAB,11,.2); box(min(X+s*.4,X-s*.35),max(X+s*.4,X-s*.35),y-1.9,y+1.9,6.0,6.22,SLAB,.04)
        for q in(-.7,0,.7): tube([(X+s*.45,y+q,6.2),(X+s*.45,y+q,7.7+math.sqrt(1.45**2-q*q))],.045,BRONZE,5)
        for q in(6.9,7.7): tube([(X+s*.45,y-1.45,q),(X+s*.45,y+1.45,q)],.045,BRONZE,5)
        tube([(X+s*.45,y+.75*math.cos(t),7.7+.75*math.sin(t)) for t in np.linspace(0,math.pi,9)],.04,BRONZE,5)
        for q in(-1,1): box(min(X,X-s*.16),max(X,X-s*.16),y+q*1.75-(.55 if q<0 else 0),y+q*1.75+(0 if q<0 else .55),2.82,3.06,SLAB,.04)
        if s>0 and y>-3 or s<0 and y>-3: showcase(X,s,y,k+(2 if s>0 else 0))
    for q in((5.55,5.72,.30),(5.72,5.98,.52),(5.98,6.06,.44),(SP-.12,SP+.1,.62),(SP+.1,SP+.36,.95),(SP+.36,SP+.5,1.1),(0,.55,.16)): box(min(X,X-s*q[2]),max(X,X-s*q[2]),Y0,Y1,q[0],q[1],SLAB,.03)
    for k in range(int((Y1-Y0)/.62)): yy=Y0+.31+k*.62; box(min(X-s*.55,X-s*.86),max(X-s*.55,X-s*.86),yy-.15,yy+.15,SP-.1,SP+.1,SLAB,.02)
    for k in range(1,n): column(X-s*.72,Y0+BAY*k,SP)
# ---------- the roof of iron and glass
R=W2-.35
def arc(r,y): return [(r*math.cos(t),y,SP+.5+r*.93*math.sin(t)) for t in np.linspace(0,math.pi,41)]
for k in range(n+1):
    yy=Y0+BAY*k; sweep(arc(R,yy),[(.26,.07)]*41,IRON,(0,1,0),8,'RIBI'); sweep(arc(R-.62,yy),[(.20,.06)]*41,IRON,(0,1,0),8,'RIBI')
    P1,P2=arc(R,yy),arc(R-.62,yy)
    for j in range(1,40,2): tube([P2[j-1],P1[j],P2[j+1]] if j%4==1 else [P1[j-1],P2[j],P1[j+1]],.035,IRON,4)['noink']=True
    for j in range(0,41,4): lathe([(.0,0),(.10,0),(.08,.06),(0,.08)],BRONZE,10,at(P2[j][0],yy-.2,P2[j][2],1,0,90))
for k in range(0,41,5): p=arc(R,0)[k]; tube([(p[0],Y0,p[2]),(p[0],Y1,p[2])],.07,IRON,5)
for yy in np.arange(Y0,Y1,BAY/4): tube(arc(R+.05,yy)[::4],.022,IRON,4)['noink']=True
# ---------- the end: a wall of stone with a round window
RW,ZW=4.9,11.0; a_=np.linspace(0,2*math.pi,65); P=[(RW*math.cos(t),Y1,ZW+RW*math.sin(t)) for t in a_]; E=[]
for t in a_:
    c_,s_=math.cos(t),math.sin(t); ks=np.linspace(RW,26,900); X_,Z_=ks*c_,ZW+ks*s_; ok=(np.abs(X_)<=W2)&(Z_>=0)&(Z_<=SP+.5+.93*np.sqrt(np.maximum(R*R-X_*X_,0))+(np.abs(X_)>R)*0); k=ks[ok].max(); E.append((k*c_,Y1,ZW+k*s_))
raw('WALL',P+E,[q for j in range(64) for q in((j,j+1,66+j),(j,66+j,65+j))],WALL,smooth=False); raw('deep',P+[(p[0],Y1+.9,p[2]) for p in P],[q for j in range(64) for q in((j,j+1,66+j),(j,66+j,65+j))],SLAB)
for k in range(28):
    t0,t1=2*math.pi*k/28+.01,2*math.pi*(k+1)/28-.01; V=[(r*math.cos(t),y_,ZW+r*math.sin(t)) for y_ in(Y1+.05,Y1-.34) for r,t in((RW,t0),(RW,t1),(RW+.62,t1),(RW+.62,t0))]; o=raw('VOUSS',V,[(0,1,2),(0,2,3),(4,6,5),(4,7,6),(0,4,5),(0,5,1),(1,5,6),(1,6,2),(2,6,7),(2,7,3),(3,7,4),(3,4,0)],SLAB,smooth=False); b=o.modifiers.new('b','BEVEL'); b.width=.03
for r,q in((RW-.05,.10),(RW*.62,.08),(RW*.25,.09)): tube([(r*math.cos(t),Y1+.5,ZW+r*math.sin(t)) for t in np.linspace(0,2*math.pi,33)[:-1]],q,BRONZE,6,closed=True)
for t in np.linspace(0,2*math.pi,13)[:-1]: tube([(RW*.25*math.cos(t),Y1+.5,ZW+RW*.25*math.sin(t)),(RW*math.cos(t),Y1+.5,ZW+RW*math.sin(t))],.06,BRONZE,5)
for q in((SP-.12,SP+.1,.3),(0,.9,.3),(5.72,6.06,.34)):
    for x0,x1 in((-W2,-RW-.5),(RW+.5,W2)) if q[0]>5.9 else ((-W2,W2),): box(x0,x1,Y1-q[2],Y1,q[0],q[1],SLAB,.03)
# ---------- the heart: muscle and not neon, in a ring of bronze
HY=28.5; HZ=5.55; HM=at(0,HY,HZ,1.36,8)@HC
def flesh(d,m_,l,name,rough=.38,fib=(1,1,3.4),scale=1.5,fatc=None,coat=.35):
    a=Mat(name); o=a.obj(); n1=a.noise(scale,7,a.map(o,fib),dist=1.6); n2=a.noise(scale*3.2,5,a.map(o,fib),dist=.8); c=a.ramp(n1,[(.32,d),(.50,m_),(.66,l)]); c=a.mix(a.ramp(n2,[(.56,(0,0,0)),(.66,(.55,.55,.55))]),c,d)
    if fatc: c=a.mix(a.ramp(a.noise(.55,5,a.map(o,(1,1,1),(3,1,2)),dist=1.),[(.60,(0,0,0)),(.66,(.85,.85,.85))]),c,a.mix(n2,tuple(v*.7 for v in fatc),fatc))
    return a.prin(a.mix(1.,c,deep(a,.5,.22),'MULTIPLY'),rough,bump=a.math('ADD',n1,a.math('MULTIPLY',n2,.5)),bstr=.55,bdist=.12,coat=coat,sss=.06,sssr=(.5,.12,.08))
MU=flesh((.13,.010,.012),(.33,.026,.022),(.52,.085,.055),'muscle',fatc=(.72,.47,.22)); AT=flesh((.16,.02,.03),(.38,.06,.055),(.55,.15,.11),'atrium',fatc=(.70,.46,.23)); RE=flesh((.34,.06,.04),(.60,.17,.11),(.74,.33,.22),'aorta',fib=(1,1,1),scale=1.1); BL_=flesh((.07,.075,.17),(.15,.17,.34),(.28,.32,.50),'vein',fib=(1,1,1),scale=1.1); CR=flesh((.45,.18,.08),(.74,.43,.18),(.86,.62,.32),'crown',scale=3,coat=.2)
for key,mt,ct in(('heart_muscle',MU,None),('heart_atrium',AT,None),('heart_red',RE,lambda p:p[:,1]>19.2),('heart_blue',BL_,lambda p:(p[:,1]>19.6)&(p[:,0]>-1.5)),('heart_crown',CR,None)):
    o=body(key,mt,HM,eps=1e-3 if key!='heart_crown' else 1e-4,cut=ct)
    if key!='heart_crown': q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=1
    else: fat(o,.018)
def ped(x,y,r,h,mat=DARK): lathe([(0,h),(r-.06,h),(r,h-.06),(r,h-.2),(r-.1,h-.26),(r-.1,.42),(r+.06,.34),(r+.16,.24),(r+.16,0)],mat,64,at(x,y,0)); lathe([(r-.09,h-.34),(r-.05,h-.36),(r-.05,h-.46),(r-.09,h-.48)],BRONZE,64,at(x,y,0))
ped(0,HY,3.9,.5); ped(0,HY,3.0,1.35)
for t in np.linspace(0,2*math.pi,7)[:-1]+.52: c_,s_=math.cos(t),math.sin(t); tube([(1.9*c_,HY+1.6*s_,1.3),(2.5*c_,HY+2.1*s_,2.0),(2.1*c_,HY+1.8*s_,2.9),(1.35*c_,HY+1.15*s_,3.55)],[.15,.12,.11,.13],BRONZE,8)
tube([(1.45*math.cos(t),HY+1.25*math.sin(t),3.5) for t in np.linspace(0,2*math.pi,25)[:-1]],.13,BRONZE,8,closed=True); tube([(0,HY,1.3),(0,HY,3.3)],.26,BRONZE,12)
# ---------- the brain, quiet, on a shelf under the window
a=Mat('folds'); g=a.n('NewGeometry'); pt=a.ramp(g.outputs['Pointiness'],[(.43,(0,0,0)),(.52,(1,1,1))]); n_=a.noise(4,6,dist=.5); c=a.mix(pt,(.17,.06,.07),a.mix(n_,(.48,.27,.25),(.74,.52,.45))); FO=a.prin(a.mix(1.,c,deep(a,.3,.25),'MULTIPLY'),.5,bump=n_,bstr=.25,coat=.2)
BX,BY,BS,BH=(6.9,30.2,1.55,0) if which=='w' else (5.0,32.4,1.2,.9)
ped(BX,BY,BS*.94,2.0+BH); body('brain',FO,at(BX,BY,3.35+BH,BS,18),eps=1e-4); lathe([(.02,2.0),(.9,2.0),(.7,2.14),(.35,2.3),(.3,2.62),(.75,2.78),(.02,2.8)],BRONZE,40,at(BX,BY,BH)); body('strip',metal((.95,.62,.22),(.6,.3,.1)),at(BX,BY,3.36+BH,BS+.01,18),eps=1e-4)
# ---------- the skeletons
def name_(x,y,r,t): box(-.55,.55,-.03,.03,0,.3,BRONZE,.02,m=at(x+(r+.02)*math.sin(math.radians(t)),y-(r+.02)*math.cos(math.radians(t)),.55,1,t))
BO=bones(); body('leap',BO,at(.5,17.6,9.6,8.2,0),'LEAP')
for x,z in((-2.6,10.5),(2.8,11.3)): tube([(x,17.6,z),(x*.95,17.6,19.3)],.028,IRON,4)
SX=5.0 if which=='w' else 4.85; SYL=17.0 if which=='w' else 21.; SYR=16.2 if which=='w' else 20.6
DX=-6.1 if which=='w' else -5.7; ped(DX,SYL,2.5,1.0); body('still',BO,at(DX,SYL,.98,5.6,38),'STILL'); tube([(DX,SYL,1),(DX,SYL,3.7)],.07,BRONZE,8)
WX=SX+.3 if which=='w' else 5.75; ped(WX,SYR,1.75,1.0); p,i=weld(M2['walk_p'].astype('f8'),M2['walk_i']); mesh('WALK',p,i,BO,m=at(WX,SYR,.9,3.7,-26)); tube([(WX,SYR+.3,1),(WX,SYR+.28,4.6)],.07,BRONZE,8)
body('fox',BO,at(.1,13.6,15.6,1.9,180,-52,0),'FOX'); 
for q in(-2.3,2.7): tube([(q,13.6,15.7),(q*.95,13.6,19.5)],.022,IRON,4)
# lamps of bronze, as in the forge: a bowl with a small fire
def brazier(x,y,h=1.5):
    for t in(0,2.1,4.2): tube([(x+.42*math.cos(t),y+.42*math.sin(t),0),(x+.24*math.cos(t),y+.24*math.sin(t),h*.55),(x+.34*math.cos(t),y+.34*math.sin(t),h)],.04,BRONZE,6)
    lathe([(.02,h-.12),(.3,h-.06),(.5,h+.1),(.54,h+.16),(.5,h+.17),(.3,h+.04),(.02,h)],BRONZE,32,at(x,y,0)); a=Mat('fire'); z=a.n('SeparateXYZ'); a.l(a.obj(),z.inputs[0]); e=a.n('Emission'); a.l(a.ramp(z.outputs[2],[(0,(1,.30,.05)),(.35,(1,.52,.12)),(.8,(1,.80,.38))]),e.inputs[0]); e.inputs[1].default_value=2.0; a.l(e.outputs[0],a.out.inputs[0])
    PR=[(0,0),(.07,.03),(.13,.09),(.165,.18),(.175,.27),(.165,.37),(.14,.48),(.105,.59),(.07,.70),(.04,.81),(.016,.91),(.002,1.)]
    for q in range(4):
        t=q*2.1+x; r_=.0 if q==0 else .17; H_=.95 if q==0 else .55; V=[];I=[]; m=16
        for rr,zz in PR:
            for k in range(m): w_=2*math.pi*k/m; V.append((rr*math.cos(w_)+.10*math.sin(zz*4.2+q)*zz,rr*math.sin(w_)+.06*math.cos(zz*5+q)*zz,zz))
        for j_ in range(len(PR)-1):
            for k in range(m): a1,b1=j_*m+k,j_*m+(k+1)%m; I+=[(a1,b1,b1+m),(a1,b1+m,a1+m)]
        o=raw('FIRE',V,I,a.m,m=at(x+r_*math.cos(t),y+r_*math.sin(t),h+.02,H_)); o['noink']=True; o.visible_shadow=False
    point((x,y,h+.75),380 if EVE else 260,(1,.50,.18),.18)
for x,y in(((-3.3,23.2),(3.3,23.2),(-7.6,10.2),(7.7,9.6)) if which=='w' else ((-2.9,24.6),(2.9,24.6))): brazier(x,y)
# ---------- light
spot((5.5,Y1-.8,13.5),(1,HY,6.5),60,2600 if EVE else 2600,(1,.60,.42) if EVE else (.45,.62,1),.4,.2)
world((.42,.34,.62) if EVE else (.16,.20,.46),.62 if EVE else .62)
def sky2(img,k,tint,low,high):
    a=Mat('sky'); u=a.n('UVMap').outputs[0]; e=a.n('Emission'); a.l(a.mix(1.,a.img(img,u),tint,'MULTIPLY'),e.inputs[0]); e.inputs[1].default_value=k; a.l(e.outputs[0],a.out.inputs[0]); A=np.radians(np.linspace(185,-5,25)); P=[];U=[];I=[]
    for j,t in enumerate(A):
        for z in(0,1): P.append((150*math.cos(t),150*math.sin(t),-10+z*190)); U.append((j/24,low+z*(high-low)))
    for j in range(24): I+=[(2*j,2*j+2,2*j+3),(2*j,2*j+3,2*j+1)]
    o=raw('SKY',P,I,a.m,U); o.visible_diffuse=False; o.visible_shadow=False
if EVE: sky2(TX+'evening.png',1.0,(1,.95,1.05),.02,1.0); sun((15,7,15.5),7.,(1,.58,.28),.5)
else: sky2(PT+'sky-night.webp',.75,(.9,1,1.25),.05,1.); sun((15,7,17),4.0,(.36,.54,1),.5)
WK=2.3 if EVE else 1.7
for l,t,a_,p,c in(((-2.5,5.5,9.6),(0,17.6,9.2),48,2300,(1,.80,.55)),((-4.2,21.5,12.5),(0,HY,5.4),52,1900,(1,.84,.68)),((-1.5,8.5,9.5),(DX,SYL,2.8),38,2300,(1,.80,.55)),((1.5,7.5,9.5),(SX+.3,SYR,4),40,2300,(1,.80,.55)),((.2,3,8),(.1,13.6,15.6),44,3600,(1,.84,.62)),((3.5,20,9),(BX,BY,3.3+BH),26,1500,(1,.78,.56)),((-3.5,20,9),(-6.9,30.2,3.6),28,900,(1,.78,.56)),((3,2,9),(0,PY,0),60,900,(1,.82,.62))): spot(l,t,a_,p*WK,c,.35,.10)
SHK=.07 if EVE else .06
shaft((-2.2,10,19),(0.4,18.6,7.0),.3,2.9,(1,.85,.62),SHK*1.3)
if which=='w' or 1:
    for k in range(2,n-1): y=Y0+BAY*(k+.5); shaft((W2+.3,y+.6,8.4),(W2-9.,y-6.2,.2),1.1,1.8,skylight,SHK)
CX=-.8 if which=='w' else 0; CY=4.4 if which=='w' else 2.9; child(CX,CY,180); spot((3.2,CY+1.5,6.5),(CX,CY,1),30,620,(1,.74,.48)); area((-3,CY-4.5,4),(CX,CY,1),2.5,150,(.62,.66,1))
W,Hh={'p':(1080,2340),'w':(1920,1080)}[which]; W,Hh=int(W*K),int(Hh*K)
if which=='p': camera((0,-3.4,3.0),(0,HY,7.2),72,W,Hh)
else: camera((-3.4,-5.0,2.5),(.7,HY,6.3),72,W,Hh)
render('/tmp/b3/'+out,SM)
