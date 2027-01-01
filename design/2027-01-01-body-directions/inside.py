exec(open('lib.py').read())
which,out,K,SM=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4])
# inside the body: ribs as the arches of a cathedral, the back is the ridge of the roof
world((.05,.01,.03),.25)
TOP=11.6; B3=bone((.80,.64,.44),(.30,.10,.07),.5); HY=17; END=33
def turned(key):
    p,i=weld(N[key+'_p'].astype('f8'),N[key+'_i']); x,y,z=p.T; front=np.polyval(FRONT,np.clip(y,YS[0],YS[1]))-.004; return np.stack([x*52,-(z-front)*52*1.12+TOP,y*0+ (y-y.mean())*52*.55],1),i     # x, up, along
FRONT=np.load('/tmp/b3/front.npy'); YS=np.load('/tmp/b3/ys.npy')
step=3.1; ys=np.arange(-7.6,END+.1,step); hw=8.6; cz=5.0; hh=TOP+.5-cz; A=np.linspace(-.42,math.pi+.42,41)
def arch_(t,k=1.): return (k*hw*math.cos(t),cz+k*hh*math.sin(t)) if math.sin(t)>0 else (k*hw*math.cos(t),cz+math.sin(t)*cz/.41)
for k,y in enumerate(ys):
    for s in(-1,1):
        T=np.linspace(1.50,-.36,26); pts=[]; wd=[]
        for j_,t in enumerate(T): x,z=arch_(t,.955); u=j_/25; pts.append((s*x,y+.9*u*u-.25*math.sin(u*3.1),z)); wd.append((.20+.26*math.sin(min(1,u*1.25)*math.pi)**.7+(.10 if u<.06 else 0)+.10*(u>.93),.15+.07*math.sin(u*math.pi)))
        sweep(pts,wd,B3,(0,1,0),14,'RIB')
p,i=turned('vert6'); p[:,1]-=0; o=raw('VERT',np.stack([p[:,0]*1.15,p[:,2]*1.35,p[:,1]],1),i[:,::-1],B3,m=at(0,0,-90))
for y in ys: dup(o,at(0,y+.2,0))
# the skin between them, alive: small vessels shine through it
a=Mat('flesh'); w=a.obj(True); v1=a.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); dn=a.n('TexNoise'); dn.inputs['Scale'].default_value=.7; a.l(w,dn.inputs['Vector']); mixv=a.mix(.35,w,dn.outputs[1],'ADD'); a.l(mixv,v1.inputs['Vector']); v1.inputs['Scale'].default_value=.55; v2=a.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); a.l(mixv,v2.inputs['Vector']); v2.inputs['Scale'].default_value=1.9
e1=a.ramp(v1.outputs[0],[(.0,(1,1,1)),(.045,(.25,.25,.25)),(.11,(0,0,0))]); e2=a.ramp(v2.outputs[0],[(0,(.35,.35,.35)),(.05,(0,0,0))]); ee=a.mix(1.,e1,e2,'ADD'); nn=a.noise(.35,6,w); base=a.mix(a.ramp(nn,[(.3,(0,0,0)),(.7,(1,1,1))]),(.03,.004,.02),(.20,.018,.04)); side=a.n('SeparateXYZ'); a.l(w,side.inputs[0]); col=a.mix(a.math('GREATER_THAN',side.outputs[0],0),(.10,.18,1.),(1,.07,.03)); e_=a.mix(1.,ee,col,'MULTIPLY')
FL=a.prin(base,.38,bump=nn,bstr=.8,bdist=.5,emit=e_,estr=.75,coat=.7)
V=[];I=[]; L=np.arange(-12,END+4.1,.75); m=len(A)
for j,y in enumerate(L):
    bulge=1+.035*math.cos(2*math.pi*(y+step/2)/step)
    for t in A: V.append((hw*bulge*math.cos(t),y,cz+hh*bulge*math.sin(t) if math.sin(t)>0 else cz+math.sin(t)*cz/.41))
for j in range(len(L)-1):
    for k in range(m-1): q=j*m+k; I+=[(q,q+1,q+m+1),(q,q+m+1,q+m)]
raw('SKIN',V,I,FL)
# beside every rib its two vessels
RD,BL=neon((1,.03,.015),2.6),neon((.05,.16,1),2.6)
for k,y in enumerate(ys[:-1]):
    for s in(-1,1):
        for d,mt in((.62,RD),(.95,BL)): tube([(s*(hw*.985)*math.cos(t),y+d+.25*math.sin(t*2),max(.1,cz+hh*.985*math.sin(t) if math.sin(t)>0 else cz+math.sin(t)*cz/.41)) for t in np.linspace(-.38,1.42,10)],list(np.linspace(.05,.13,10)),mt,6)
for s,mt in((-1.35,RD),(1.35,BL)): tube([(s,y,TOP-.75+.1*math.sin(y)) for y in np.arange(-8,END,3)],.10,mt,8)
nerve=neon((.1,.95,1),3.5); tube([(0,y,TOP-1.75) for y in np.arange(-8,END,3)],.05,nerve,8)
# the way: dark stone between two streams
PY=9.5; PL=plate((0,PY),9.6,glowk=.9); GR=floor('paving.webp',.19,(1.,.62,.75),wet=.72)
raw('ground',[(-3.6,-14,.0),(3.6,-14,.0),(3.6,END,0),(-3.6,END,0)],[(0,1,2),(0,2,3)],GR); lathe([(0,0),(4.73,0),(4.75,0),(4.8,-.05),(4.8,-.6)],PL,80,at(0,PY,.03)); edge=plain((.55,.42,.32),.5,scale=2)
for s in(-1,1):
    c,cc=((1,.035,.015),(1,.25,.18)) if s>0 else ((.05,.12,1),(.28,.25,1))
    river([(s*5.3,-14),(s*5.3,0),(s*5.9,PY-3),(s*6.2,PY),(s*5.9,PY+3),(s*5.3,PY+8),(s*5.2,HY+2),(s*5.2,END)],[3.4,3.4,2.4,2.1,2.4,3.4,3.4,3.4],c,2.3,110,z=-.12,cellc=cc)
    tube([(s*3.62,y,.02) for y in np.arange(-14,PY-3.2,2)],.16,edge,6); tube([(s*3.62,y,.02) for y in np.arange(PY+3.4,END,2)],.16,edge,6)
    tube([(4.85*math.cos(t),PY+4.85*math.sin(t),.02) for t in (np.linspace(-.72,.72,9)+(0 if s>0 else math.pi))],.15,edge,6)
heart(at(0,HY,3.35,.80,8)@HC,1.35)
lathe([(0,.45),(2.2,.45),(2.25,.3),(2.7,.25),(2.7,0)],plain((.05,.03,.05),.2),64,at(0,HY,0))
for x,y,z,x2,mt in((-1.2,0,9,-.75,RD),(1.4,.5,9.,.75,BL)): tube([(x*.4,HY+y,5.0),(x*.9,HY+y,7.4),(x2*1.8,HY+1.5,TOP-.8)],.17,mt,10)
# at the far end the roof opens, and there is the brain
BY=END+13; brain(at(0,BY,11.6,7.0,0,-6),k=1.25,c=(.30,.55,1.),cable=(.12,.95,1.))
dome=Mat('dome'); dn_=dome.noise(.25,6,dome.obj(True)); vo=dome.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value=.22; dome.l(dome.obj(True),vo.inputs['Vector']); DM=dome.prin(dome.mix(dn_,(.01,.01,.05),(.04,.05,.16)),.5,bump=dn_,bstr=.9,bdist=.6,emit=dome.mix(1.,dome.ramp(vo.outputs[0],[(0,(1,1,1)),(.05,(0,0,0))]),(.06,.45,1),'MULTIPLY'),estr=.10)
A_,B_=np.meshgrid(np.linspace(.02,math.pi*.8,34),np.linspace(0,2*math.pi,65)); V=np.stack([27*np.sin(A_)*np.cos(B_),END+14+27*np.sin(A_)*np.sin(B_),8+27*np.cos(A_)],-1).reshape(-1,3); I=np.array([t for a in range(64) for b in range(33) for t in((a*34+b,a*34+b+1,a*34+b+35),(a*34+b,a*34+b+35,a*34+b+34))]); raw('DOME',V,I[(V[I][:,:,1]>END-1).all(1)],DM)
for k in range(7): t=.5+k*.36; tube([(4.5*math.cos(t),BY-3,11.6+4*math.sin(t)),(10*math.cos(t),BY-5,14+9*math.sin(t)),(17*math.cos(t),BY-2,14+15*math.sin(t))],[.10,.06,.03],nerve,6)
tube([(0,BY+1,11.5),(0,BY-4,8.5),(0,END+2,10.2),(0,END-2,TOP-1.75)],[.5,.34,.16,.06],nerve,10)
for k in range(70): v=rnd.normal(0,1,3); v/=np.linalg.norm(v); r=rnd.uniform(9,15); q_=np.array([0,BY-3,15])+v*[r,r*.5,r*.8]; lathe([(0,-.15),(.13,0),(0,.15)],glow((.4,.9,1),rnd.uniform(6,18)),8,at(*q_))
for k in range(12): box(-3.4,3.4,END-5+k*.9,BY,k*.34,k*.34+.34,edge,.05)
point((0,BY-9,12),9000,(.12,.55,1),2); point((0,BY,24),6000,(.2,.4,1),2)
point((0,END-1,8.5),700,(.15,.65,1),1.); point((0,HY-4,6),420,(1,.20,.06),.8); point((0,HY+3.5,6),600,(1,.12,.04),.8); point((0,11,7.6),520,(1,.80,.55),.8); point((0,2,8),420,(1,.80,.55),.8); point((0,-4,7),200,(.5,.5,1),.8); point((-5,4,1),160,(.15,.3,1),.4); point((5,4,1),160,(1,.1,.05),.4)
0 and mist(-11,11,-14,END+4,-1,16,.004,(1,.6,.6),.35)
CX=-.2 if which=='w' else 0; CY=4.8 if which=='w' else 3.3; child(CX,CY,180); spot((2.5,CY+4.7,5),(CX,CY,1),35,420,(1,.5,.32)); area((-2.5,CY-5.3,4),(CX,CY,1),3,110,(.45,.75,1))
W,Hh={'p':(1080,2340),'w':(1920,1080)}[which]; W,Hh=int(W*K),int(Hh*K)
if which=='p': camera((0,-2.8,3.0),(0,HY,5.5),72,W,Hh)
else: camera((-1.9,-4.,2.3),(.4,HY,5.4),78,W,Hh)
render('/tmp/b3/'+out,SM)
