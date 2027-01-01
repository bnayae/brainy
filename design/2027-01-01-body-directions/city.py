exec(open('lib.py').read())
which,out,K,SM=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4])
world((.03,.025,.08),.45); sky('sky-dusk.webp',.40,span=130,tint=(.75,.75,1.2))
HY=27; HM=at(0,HY,6.9,1.75,8)@HC; heart(HM,1.15)
iron=plain((.035,.04,.055),.35,.7); brass=plain((.8,.42,.14),.25,1)
# the frame that holds the heart, and its foot
for s in(-1,1):
    for d in(-1,1): tube([(s*3.6,HY+d*2.4,0),(s*4.9,HY+d*2.2,5),(s*4.2,HY+d*1.6,10.4),(0,HY+d*.6,12.6)],.17,iron)
for z,r in((2.2,4.25),(10.2,4.25)): tube([(r*1.03*math.cos(a),HY+r*.55*math.sin(a),z) for a in np.linspace(0,6.283,13)[:-1]],.13,brass,closed=True)
lathe([(0,.5),(3.0,.5),(3.05,.3),(3.6,.25),(3.6,0)],plain((.05,.05,.07),.2),64,at(0,HY,0))
# the brain on its tower
TY=44; house('lab1',0,TY,13,10,13,'-y',tint=(.6,.5,.85),lit=3); house('corner',0,TY+2,9,8,19.5,'-y',tint=(.45,.4,.75),lit=3)
brain(at(0,TY+4,23.4,6.4,0),k=.95); lathe([(5,18),(6.6,19.6),(6.9,20.2),(6.3,20.6)],brass,64,at(0,TY+4,0)); 
PY=10.5; PL=plate((0,PY),12.6,glowk=.8); GR=floor('paving.webp',.16,(.95,.8,1.1),wet=.70)
raw('ground',[(-60,-20,0),(60,-20,0),(60,120,0),(-60,120,0)],[(0,1,2),(0,2,3)],GR); lathe([(0,.02),(6.18,.02),(6.2,.02),(6.3,0)],PL,96,at(0,PY,0))
river([(1.2,HY-2),(3.5,HY-5),(6.5,PY+4.5),(7.2,PY),(6.6,PY-5),(5.4,PY-9),(5.6,-10)],[.7,1.0,1.1,1.1,1.1,1.1,1.1],(1,.035,.015),3.4,90,rim=iron); river([(-1.2,HY-2),(-3.5,HY-5),(-6.5,PY+4.5),(-7.2,PY),(-6.6,PY-5),(-5.4,PY-9),(-5.6,-10)],[.7,1.0,1.1,1.1,1.1,1.1,1.1],(.05,.14,1),3.0,60,rim=iron,cellc=(.25,.3,1))
TN=(.68,.55,.85); nerve=neon((.12,.85,1),3.2)
L=[('lab1',0,10.5,10.4),('lab3',9.9,8,10.7),('lab1',20,10.5,10.4),('lab2',29.5,7,12)]; Rr=[('lab3',-.8,8,10.7),('lab1',9,10.5,10.4),('lab2',18,6.5,11.1),('lab3',26,8,10.7)]
for s,row in((-1,L),(1,Rr)):
    f='+x' if s<0 else '-x'; X=s*8.6
    for kd,y,w,h in row: house(kd,X,y,w,8,h,f,tint=TN,lit=3.6)
    for y0 in((9.3,15.2,25) if s<0 else (7.6,14.2,22)): climb(X,y0,0,1,12.5,[neon((1,.04,.015),2.6) if s>0 else neon((.06,.16,1),2.6)],n=1,r=.16,face=-s,depth=5)
    # nerves: from the brain to every house
    for y,h in((4,10.5),(13,10.8),(22,11.)):
        a,b=np.array([s*2.5,TY+2,18.]),np.array([X-s*.2,y,h]); P=[tuple(a+(b-a)*t-np.array([0,0,4.6*t*(1-t)*2])) for t in np.linspace(0,1,9)]; tube(P,.045,nerve,6)
        for t in rnd.uniform(.15,.9,3): q=a+(b-a)*t-np.array([0,0,9.2*t*(1-t)]); lathe([(0,-.17),(.12,-.12),(.17,0),(.12,.12),(0,.17)],glow((.5,.95,1),22),12,at(*q))
# the flying fox over the street
fx=bone((.98,.88,.68),(.35,.2,.14),2,emit=(1,.78,.5),estr=.30); 
body('fox',fx,at(.2,13,15.4,1.5,180,-62,0),'FOX')['noink']=True; spot((0,5,3),(.2,13,15.4),50,14000,(1,.80,.58)); 
ped=plain((.06,.055,.08),.3)
for x,y,key,s,rz,z in((-5.9,20.4,'run',2.5,38,0),(5.9,21,'still',3.4,-62,0)):
    lathe([(0,.9),(1.25,.9),(1.3,.8),(1.3,.25),(1.55,.2),(1.55,0)],ped,40,at(x,y,0)); lathe([(1.31,.5),(1.34,.5),(1.34,.56),(1.31,.56)],glow((1,.55,.2),8),40,at(x,y,0)); body(key,bone((.98,.86,.64),(.32,.17,.1),6,emit=(1,.75,.45),estr=.22),at(x,y,.9,s,rz),key); spot((x*.45,y-6,.6),(x,y,3),45,3200,(1,.62,.32))
point((0,HY-3.6,6.5),900,(1,.13,.04),.8); point((0,HY+4,7),700,(1,.1,.05),.8); point((0,TY-3,19),900,(.6,.3,1),1); sun((-.5,-.5,1),.25,(.5,.5,1)); mist(-40,40,-15,90,0,26,.011,(.75,.55,1),.3,9)
CX=-1.3 if which=='w' else 0; CY=5.6 if which=='w' else 3.7; child(CX,CY,180); spot((3,CY+4.8,5),(CX,CY,1),35,420,(1,.5,.4)); area((-2.5,CY-5.7,4),(CX,CY,1),3,110,(.6,.7,1))
W,Hh={'p':(1080,2340),'w':(1920,1080)}[which]; W,Hh=int(W*K),int(Hh*K)
if which=='p': camera((0,-2.6,3.0),(0,HY,7.6),72,W,Hh)
else: camera((-4.6,-4.4,2.5),(.9,HY,7.2),74,W,Hh)
render('/tmp/b3/'+out,SM)
