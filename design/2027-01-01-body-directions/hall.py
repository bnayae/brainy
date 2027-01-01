exec(open('lib.py').read())
which,out,K,SM=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4])
# the hall after closing: twenty metres wide, a vault of iron and glass, and the moon
world((.015,.03,.12),.22); sky('sky-night.webp',.30,span=150)
W2,Y0,Y1,SP=10.5,-9,50,9.5; BAY=6.2
iron=plain((.03,.04,.055),.4,.6); brass=plain((.8,.42,.14),.25,1); stone_=Mat('wall'); c=stone_.img(PT+'setts.webp',stone_.map(stone_.n('UVMap').outputs[0],(1,.62,1))); bw=stone_.n('RGBToBW'); stone_.l(c,bw.inputs[0]); WALL=stone_.prin(stone_.mix(1.,c,(.36,.42,.62),'MULTIPLY'),.7,bump=bw.outputs[0],bstr=.6)
smooth_=plain((.20,.22,.30),.5,scale=1.2)
PY=8.4; PL=plate((0,PY),14.6,glowk=.55); GR=floor('hexes.webp',.10,(.6,.7,.95),wet=.95,puddle=.05,dark=.5,bstr=.25)
raw('ground',[(-30,-20,0),(30,-20,0),(30,60,0),(-30,60,0)],[(0,1,2),(0,2,3)],GR); lathe([(0,.02),(7.18,.02),(7.2,.02),(7.3,0)],PL,96,at(0,PY,0))
n=int((Y1-Y0)/BAY)
# a wall with arches, two storeys: below niches, above windows for the moon
def wall(s):
    X=s*W2
    for k in range(n):
        y=Y0+BAY*(k+.5); 
        for z0,zs,rw,top in((0,2.9,1.9,5.3),(5.3,6.6,1.9,9.5)):
            a=np.linspace(math.pi,0,17); arc=[(y-rw,z0)]+[(y+rw*math.cos(t),zs+rw*math.sin(t)) for t in a]+[(y+rw,z0)]; V=[(X,*p) for p in arc]; U=[(p[0]/5,p[1]/5) for p in arc]; I=[]
            # the wall round the arch: to the edge of the bay
            edge=[(y-BAY/2,z0)]+[(y+max(-BAY/2,min(BAY/2,math.cos(t)*4)),top) if abs(math.cos(t))*4<BAY/2 or t in(a[0],a[-1]) else (y+math.copysign(BAY/2,math.cos(t)),min(top,zs+4*math.sin(t))) for t in a]+[(y+BAY/2,z0)]
            edge[1]=(y-BAY/2,zs); edge[-2]=(y+BAY/2,zs)
            V+=[(X,*p) for p in edge]; U+=[(p[0]/5,p[1]/5) for p in edge]; m=len(arc)
            for j in range(m-1): I+=[(j,j+1,m+j+1),(j,m+j+1,m+j)]
            raw('WALL',V,I,WALL,U,smooth=False)
            tube([(X-s*.06,*p) for p in arc],.16,smooth_,6); D=1.5 if z0==0 else .7
            V=[(X,*p) for p in arc]+[(X+s*D,*p) for p in arc]; raw('deep',V,[q for j in range(m-1) for q in((j,j+1,m+j+1),(j,m+j+1,m+j))],smooth_)
            if z0==0: raw('back',[(X+s*D,y-2,0),(X+s*D,y+2,0),(X+s*D,y+2,5),(X+s*D,y-2,5)],[(0,1,2),(0,2,3)],WALL,[(0,0),(.8,0),(.8,1),(0,1)],smooth=False)
            else:
                for q in(-.95,0,.95): tube([(X+s*.6,y+q,z0),(X+s*.6,y+q,8.4)],.05,iron,4)
                for q in(6.1,7.2): tube([(X+s*.6,y-1.9,q),(X+s*.6,y+1.9,q)],.05,iron,4)
        # the pillar between two bays, and the rib of the vault
        yy=Y0+BAY*k; box(min(X,X-s*.7),max(X,X-s*.7),yy-.42,yy+.42,0,SP,smooth_,.08); box(min(X,X-s*1.),max(X,X-s*1.),yy-.6,yy+.6,0,.7,smooth_,.08); box(min(X,X-s*.95),max(X,X-s*.95),yy-.58,yy+.58,SP-.5,SP,smooth_,.08)
    box(min(X,X-s*.35),max(X,X-s*.35),Y0,Y1,5.15,5.5,smooth_,.05)
for s in(-1,1): wall(s)
R=W2-.5
for k in range(n+1):
    yy=Y0+BAY*k; arc=lambda r:[(r*math.cos(t),yy,SP+r*math.sin(t)) for t in np.linspace(0,math.pi,13)]
    tube(arc(R),.17,iron,6); tube(arc(R-.9),.09,iron,5)
for t in np.linspace(0,math.pi,13): tube([(R*math.cos(t),Y0,SP+R*math.sin(t)),(R*math.cos(t),Y1,SP+R*math.sin(t))],.06,iron,4)
# the end: a great round window, and before it the heart
E_=Y1-3
for r in(R,6.4,3.2): tube([(r*math.cos(t),Y1,SP+r*math.sin(t)) for t in np.linspace(0,6.283,33)[:-1]],.14,iron,6,closed=True)
for t in np.linspace(0,6.283,17)[:-1]: tube([(3.2*math.cos(t),Y1,SP+3.2*math.sin(t)),(R*math.cos(t),Y1,SP+R*math.sin(t))],.07,iron,4)
box(-W2,W2,Y1,Y1+.5,0,1.2,smooth_)
HY=37; heart(at(0,HY,6.6,1.5,8)@HC,1.35); body('brain',bone((.3,.3,.3)),at(0,0,-60,1)); brain(at(0,Y1-5,13.6,3.9),k=.9)
for z in(2.3,11.9): tube([(4.9*math.cos(a),HY+4.0*math.sin(a),z) for a in np.linspace(0,6.283,25)[:-1]],.13,brass,closed=True)
lathe([(0,2.2),(5.2,2.2),(5.3,2.05),(5.3,.5),(5.9,.4),(5.9,0)],plain((.06,.06,.09),.2),72,at(0,HY,0)); lathe([(5.31,1.1),(5.35,1.1),(5.35,1.2),(5.31,1.2)],glow((1,.12,.04),9),72,at(0,HY,0))
ped=plain((.05,.05,.075),.18)
def stand(x,y,r,h,c=(1,.7,.35)): lathe([(0,h),(r,h),(r+.06,h-.1),(r+.06,.35),(r+.35,.28),(r+.35,0)],ped,56,at(x,y,0)); lathe([(r+.07,h*.55),(r+.1,h*.55),(r+.1,h*.55+.06),(r+.07,h*.55+.06)],glow(c,7),56,at(x,y,0))
warm=lambda: bone((.95,.82,.60),(.22,.11,.07),5)
# the skeletons: one leaps over the way, one runs, one flies
stand(-5.2,17,1.3,.7); stand(5.2,17,1.3,.7); body('leap',warm(),at(0,17,8.0,7.9,0,0,0),'LEAP'); tube([(-5.2,17,.7),(-5.0,17,5),(-2.6,17,8.2)],.085,brass); tube([(5.2,17,.7),(5.0,17,5),(2.6,17,8.8)],.085,brass)
stand(6.6,12.6,1.45,.7); body('run',warm(),at(6.4,12.6,.35,3.5,-38),'RUN'); stand(-6.9,13.5,2.1,.7); body('still',warm(),at(-6.9,13.5,.7,4.9,58),'STILL'); body('fox',warm(),at(.1,15,15.2,2.0,180,-50,0),'FOX')
for q in(-2.5,2.9): tube([(q,15,15.2),(q*.9,15,19)],.025,iron,4)
for l,t,a,p,c,sh in(((-3.5,10,16.5),(0,17,8.2),40,9000,(1,.78,.48),1),((3.4,5,14.5),(6.6,12.6,2.6),26,7000,(1,.80,.52),1),((-3.4,6,14.5),(-6.9,13.5,2),26,7000,(1,.80,.52),1),((.3,4,4),(.1,15,15.2),50,14000,(1,.85,.62),0),((0,2,17),(0,PY,0),42,2200,(1,.8,.55),0)):
    spot(l,t,a,p,c,.25,.08)
    if sh and (which=='w' or l[1]>8): d=(Vector(t)-Vector(l)); e=Vector(l)+d*((l[2]-.1)/(l[2]-t[2])); r=(e-Vector(l)).length*math.tan(math.radians(a/2))*.8; shaft(l,tuple(e),.15,r,c,.13)
for l,t,p in (((3.6,8.6,.5),(6.4,12.6,3.6),1900),((-3.8,9.,.5),(-6.9,13.5,2.8),1900),((-1.5,9.5,.6),(0,17,8.4),5200),((2.5,9,.6),(.1,15,15.2),9000)): spot(l,t,52,p,(1,.66,.34),.5,.25)
for k in range(1,n): y=Y0+BAY*(k+.5); shaft((W2+.5,y,8.6),(W2-13.5,y+1.2,.0),1.3,2.4,(.15,.45,1),.05)
for s in(-1,1):
    for k in range(n): y=Y0+BAY*(k+.5); point((s*(W2+.6),y,.7),260,(.05,.55,.95) if k%2 else (.45,.12,.95),.3)
point((0,HY-4.4,6.5),1500,(1,.1,.04),.6); sun((18,-3,17),1.1,(.22,.45,1),.6); mist(-W2,W2,Y0,Y1,0,SP+R,.006,(.75,.85,1),.45)
CX=-.8 if which=='w' else 0; CY=4.4 if which=='w' else 2.9; child(CX,CY,180); spot((3,CY+4.6,6),(CX,CY,1),32,560,(1,.72,.45)); area((-2.5,CY-5.9,4),(CX,CY,1),3,120,(.5,.65,1))
W,Hh={'p':(1080,2340),'w':(1920,1080)}[which]; W,Hh=int(W*K),int(Hh*K)
if which=='p': camera((0,-3.4,3.0),(0,HY,8.3),72,W,Hh)
else: camera((-3.6,-5.2,2.3),(.8,HY,7.4),74,W,Hh)
render('/tmp/b3/'+out,SM)
