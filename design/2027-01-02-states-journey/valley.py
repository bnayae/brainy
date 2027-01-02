# The valley of the snow and the wall, for the running game: one camera in the middle of all the places where the game looks from,
# and each layer by itself. python valley.py PART wide K SPP     PART: snow bare wall ledge
import sys
from state import *
import world, kit
PART=sys.argv[1]; W,H=1248,864; world.W,world.H=W,H
CAM=((.15,4.35,5.4),(.35,4.35-np.tan(np.radians(17))*12.4,-7.0),62)
FAR=PART in('snow','bare','flood','sky'); SNOW=PART=='snow'
gx=lambda z: 1.3+1.0*ss(-12,-4,z)+1.5*np.sin(z*.10+.9)*ss(-16,-24,z)
bed=lambda z: -3.6+ss(-24,-64,z)*7.5
WZ=-14.6; cx=gx(WZ)
if SNOW: SUN=(.80,-.30,-.16); sun(SUN,'#ffc890',2.5); sun((-.5,-.6,-.4),'#a9bcff',.55); amb('#9aabf0',.62)
else: SUN=(.58,-.50,-.10); sun(SUN,'#ffdfa8',3.3); sun((-.5,-.6,-.4),'#bcd0ff',.5); amb('#a5b8f0',.55)
SC=(('#5d5668','#b0a2a4'),('#6b6070','#c0b0aa'),('#59586a','#9f9aa6'))
if FAR:
    # the painting far behind: the sky of the app, and its snowy mountains three times, in one picture, so that no edge of one is inked
    bg=Image.fromarray((pic('pe/far.png',(0,0,2650,800))*255).astype('uint8')).resize((5300,1600),3); PX=5300/190; v=Image.open(A+'rift/mountains.avif').convert('RGBA').crop((1040,10,2000,470))
    for w,x0,y0,fl,g in ((60,47,.5,0,(1,1.02,1.08)),(56,-40,.5,1,(1,1.02,1.08)),(50,3.0,-.4,0,(1.04,1.02,1.04))):
        q=v.transpose(0) if fl else v; h=w*q.height/q.width; q=q.resize((int(w*1.28*PX),int(h*1.28*PX)),3); c=np.asarray(q).astype(float); c[...,:3]=np.clip(c[...,:3]*np.array(g)*1.08,0,255); q=Image.fromarray(c.astype('uint8')); bg.paste(q,(int((x0*1.25+95)*PX-q.width/2),int(1600-(y0+2)*PX-q.height)),q)
    if PART=='sky':
        a=np.zeros((1600,5300),'f4')+255
        for w,x0,y0,fl,g in ((60,47,.5,0,0),(56,-40,.5,1,0),(50,3.0,-.4,0,0)):
            q=v.transpose(0) if fl else v; h=w*q.height/q.width; q=q.resize((int(w*1.28*PX),int(h*1.28*PX)),3); i=Image.fromarray(a.astype('uint8')); i.paste(0,(int((x0*1.25+95)*PX-q.width/2),int(1600-(y0+2)*PX-q.height)),q.split()[3]); a=np.asarray(i)
        bg=Image.fromarray(a).convert('RGB')
    backdrop(np.asarray(bg).astype('f4')/255,190,-90,-2,1.0)
    RIV=[np.array(p,float) for p in (((-9,-60),(-6,-50),(-4.5,-43),(0,-36)),((8,-60),(5,-52),(4.5,-44),(2.2,-37)),((-11,-44),(-7.5,-38),(-6.5,-33),(-3,-28)),((12,-46),(8.5,-39),(7.5,-34),(4.8,-29)),((2,-63),(.5,-56),(1.5,-50),(1,-44)))]
    from scipy.spatial import cKDTree
    RP=np.concatenate([curve([(x,0,z) for x,z in p],30)[:,[0,2]] for p in RIV]); RT=cKDTree(RP)
    def bare_(x,z):
        w=3.0+3.4*ss(-13,-20,z)*ss(-34,-24,z)+.9*n2(x,z,.25,2,7); d=np.abs(x-gx(z)); side=ss(w*.55,w*2.1,d); b=bed(z)
        F_=ss(-15,-23,z); near=b+side*4.0+ss(8,24,d)*4*ss(-60,-30,z)+ss(20,46,d)*9+.45*n2(x,z,.22,4,3)*(1-.9*F_)
        # two thick banks of snow: a steep face down to the stream, a rounded edge, and a top that is nearly flat
        L_=x<gx(z); f=face(x,z); h=np.where(L_,5.2,4.9)+.9*np.sin(z*.24+np.where(L_,1.0,3.2))*ss(-26,-32,z); knoll=1.0*np.sin(x*.30+np.where(L_,2.2,.4))*ss(-48,-58,z)+2.0*np.exp(-((z+37)/4.2)**2-((x+6.2)/4.4)**2)+1.2*np.exp(-((z+47)/5.)**2-((x-9.5)/4.6)**2)
        far=b+f*h+f*(knoll+.07*np.maximum(d-5,0)+.5*n2(x,z,.10,2,33))+ss(20,46,d)*7
        return near*(1-F_)+far*F_
    def face(x,z): w=3.0+2.0*ss(-14,-20,z)*ss(-34,-26,z)+.7*n2(x*0,z,.22,2,7); d=np.abs(x-gx(z)); t=np.clip((d-w*.58)/(w*1.45),0,1); return 1-(1-t)**2.3*(1+1.6*t)
    # bare rock on the steep faces: it runs down with the slope, is wider below, and its edge with the snow is broken. (side, z, how wide, top, bottom)
    ROCKS=((-1,-28.5,1.5,.86,.10),(-1,-33.2,1.9,.93,.05),(-1,-38.4,1.1,.70,.05),(-1,-43.5,2.0,.95,.12),(-1,-51,1.9,.85,.1),(1,-27.5,1.6,.80,.05),(1,-33.0,1.0,.66,.05),(1,-37.5,2.1,.94,.05),(1,-45,1.5,.75,.1),(1,-53,2.2,.9,.1))
    def rocks_(x,z,k=1.):
        f=face(x,z); sd=np.where(x<gx(z),-1,1); jag=.75*n2(x*.45,z*1.9,.9,3,61)+.35*n2(x*1.6,z*3.4,1.,2,62); m=0*x-9
        for s_,zc,wd,top,bot in ROCKS:
            t=(top-f)/(top-bot); q=wd*k*(.16+.84*np.clip(t,0,1)**.8)*ss(-.02,.10,t)*ss(1.06,.90,t)-np.abs(z-zc-1.1*(t-.5)*s_)+.62*jag*np.clip(wd*k,0,1.2); m=np.maximum(m,np.where((sd==s_)&(t>-.05)&(t<1.06),q,-9))
        return ss(-.05,.12,m)*ss(-15,-22,z)
    bed_=lambda x,z: ss(2.2,4.6,np.abs(x-gx(z))+.8*n2(x,z,.5,2,11)) if True else 0
    GR=painted('rift/grass.avif',None,1,1.5); RK=painted('forge/cave.avif',(0,1150,2048,1536),1,3.0,'#d8c0b0'); GV=painted(*GRAVEL,1,1.1,'#d8ccc0')
    def rocky(x,z,y): u=(z*.95+x*.25)/8.; v=-y/3.2+.1*n2(x,z,.2,2,31); return u,v
    def slope(x,z,e=.25): return 1/np.sqrt(1+((bare_(x+e,z)-bare_(x-e,z))/(2*e))**2+((bare_(x,z+e)-bare_(x,z-e))/(2*e))**2)
    def land(x,z):
        y=bare_(x,z); s0=slope(x,z); u,v=rocky(x,z,y); rk=ss(.80,.55,s0); F_=ss(-15,-23,z); y=y+.55*rk*(1-.45*F_)*(samp(RK[1],u,v)-.5)+.10*(1-.9*F_)*(1-rk)*n2(x,z,1.4,3,13)+.10*ss(3.2,1.5,np.abs(x-gx(z)))*(samp(GV[1],x/2.6,z/1.6)-.3)
        if not SNOW: return y
        t=(.34+.55*ss(-16,-34,z)+.30*(1-.85*F_)*n2(x,z,.55,3,21))*(.05+.95*(bed_(x,z)*(1-F_)+F_*ss(1.5,2.6,np.abs(x-gx(z)))))*(ss(.50,.74,s0+.12*n2(x,z,.9,3,23))*(1-F_)+F_*(1-.8*rocks_(x,z,.55))); saw=((z*.55+x*.32+1.1*n2(x,z,.30,3,8))%1); return y+np.clip(t,0,1.4)+.085*(1-F_)*ss(.05,.4,t)*(saw**.8*ss(1,.90,saw))*(.5+.5*ss(-.1,.3,n2(x,z,.22,2,9)))
    def col(x,z,y,s):
        q=n2(x,z,.7,4,5); s0=slope(x,z); y0=bare_(x,z); u,v=rocky(x,z,y0); rk=samp(RK[0],u,v); rk=(rk*.45+rk.mean(1,keepdims=True)*.55)*mixc(L('#c9c4dc')*1.05,L('#fff2e6')*1.1,np.clip(.5+q,0,1)); d=np.abs(x-gx(z)); stones=samp(GV[0],x/2.6,z/1.6); rk=mixc(rk,stones,ss(3.0,1.6,d+.6*q)*ss(-26,-22,z))
        gr=samp(GR[0],x/3.4,z/3.4)*mixc(L('#b8d070')*1.2,L('#ffffff')*1.15,np.clip(.5+q*1.4,0,1))
        F_=ss(-15,-23,z); q1=n2(x,z,.22,2,55); sn=ss(-15,-27,z+6*q)*ss(.50,.60,s0+.25*q)*(1-F_)+F_*(1-rocks_(x,z)); g=ss(.62,.80,s0+.15*q)*(1-sn)*(1-F_)*ss(.0,1.6,y0+3.0); rk=mixc(rk,rk*np.array([.52,.46,.78]),F_*.75); gxs=(bare_(x+.3,z)-bare_(x-.3,z))/.6+.05*q1; blue=F_*(ss(-.42,-.56,gxs)*.62+ss(-.95,-1.1,gxs)*.38); fc=face(x,z); drift=F_*ss(.80,.93,fc)*ss(.16,.20,n2(x+4,z*1.7,.115,2,93)+.05*n2(x,z*2,.6,2,94)); blue=np.maximum(blue,drift*.46); white=mixc(np.broadcast_to(L('#eef3ff'),rk.shape),np.broadcast_to(L('#8fa9ea'),rk.shape),blue); c=mixc(rk,gr,g)
        if SNOW: g_=samp(RK[1],u*1.7,v*1.7); cov=ss(.075,.115,y-y0-.55*ss(.80,.55,s0)*(samp(RK[1],u,v)-.5)-.05*q+.09*(.55-g_)+.03*n2(x,z,4.,3,77)); cov=cov*(1-F_)+F_*(1-rocks_(x,z,.55)); return np.clip(mixc(rk*.85,white,cov),0,1)
        c=mixc(c,white,sn); d=RT.query(np.c_[x+.35*n2(x,z,.9,2,8),z])[0]; wet=ss(1.3,.25,d)*sn; c=mixc(c,L('#8fc0e2'),wet*.80); run_=ss(.50,.30,d)*ss(-26,-28,z); c=mixc(c,L('#5fa6d2'),run_*.90)
        return np.clip(c,0,1)
    sheet(land,-62,62,-66,-21.9,1300,560,col,.8); sheet(land,-26,26,-22,-11.98,1800,350,col,.8); sheet(land,-9,11,-12,2.5,1800,1300,col,.8); sheet(land,-26,-8.98,-12,2.5,600,500,col,.8); sheet(land,10.98,26,-12,2.5,520,500,col,.8); sheet(land,-62,-26,-22,2.5,500,420,col,.8); sheet(land,26,62,-22,2.5,500,420,col,.8); Y=at(bare_)
    bb=np.random.default_rng(4); BM=[rock(*c,70+i,.85,.25,.8) for i,c in enumerate((('#5d5a68','#aba4a8'),('#6a6068','#b8aaa4')))]
    for _ in range(90):
        z=bb.uniform(-27,1); a=bb.choice([-1,1])*bb.uniform(1.2,7.5); x=float(gx(z))+a; r_=bb.uniform(.16,.5)*(1 if abs(a)<4 else 1.25); boulder((x,Y(x,z)+r_*.25+(.15 if SNOW and abs(a)>3 else 0),z),(r_,r_*.75,r_),BM[int(bb.integers(2))],int(bb.integers(99)),.32)
    rr=np.random.default_rng(9); T_=[]
    for _ in range(230):
        x,z=rr.uniform(-56,56),rr.uniform(-40,-5); d=abs(x-gx(z))
        if d>6.6+.05*abs(z) and z>-36 and abs(x)<14+1.25*(6-z): T_.append((x,Y(x,z)-.2,z,rr.uniform(3.4,6.2)))
    pines(T_,('#22493f','#31604c','#1a3a38'),.50 if SNOW else .08)
    wr=lambda z: 1.55+.20*np.sin(z*.38)+.07*np.sin(z*1.7+1)
    water(-5,8,-62,-17,0,420,760,*(('#a3c4e6','#f6f9ff') if SNOW else ('#8fb6c8','#eef7fb')),.16,.8,3,foam=lambda x,z:(.62 if SNOW else .84)-.80*ss(.84,.97,np.abs(x-gx(z))/wr(z)),fn=lambda x,z:bare_(gx(z),z)+.62*(1-np.clip(np.abs(x-gx(z))/wr(z),0,1.7)**4),flow=.35)
if PART=='flood':
    TOP=.95
    water(-30,30,-50,WZ-.3,TOP,1100,700,'#1f6478','#8fd0dc',.05,1.1,2,foam=lambda x,z:.95*ss(1.15,.55,np.hypot((x-cx)/2.0,(z-WZ)/1.8))+.25*ss(.3,.6,n2(x,z*2.2,.5,3,4)),rough=.12)
    def jet(x,z): t=ss(WZ-.5,WZ+7.5,z); c=cx+(gx(z)-cx)*t; w=1.55+1.35*t; d=(x-c)/w; yy=.55*(1-ss(WZ-.6,WZ+1.2,z))-.45-2.35*t**1.1+.65*np.exp(-d*d*2)*(1-.3*t)+.30*n2(x,z*.6,1.1,3,2); return np.where(np.abs(d)<1,yy-.5*np.abs(d)**3,-7)
    water(-6,10,WZ-.8,3.5,0,620,1100,'#5f97a8','#e6f1f4',.30,1.3,6,foam=lambda x,z:.97-.50*ss(WZ+3,WZ+13,z),fn=jet,flow=.45)
if PART=='wheel':
    R=1.0; B=BRZ(); a_=np.linspace(0,2*np.pi,160,endpoint=False); C=lambda r,z=0:np.c_[r*np.cos(a_),r*np.sin(a_),0*a_+z]; HW_=rock('#5a3a22','#a8703f',9,.6,.35,1.3); D=metal('#5a4636',.4)
    tube(C(R),.055,B,closed=True,seg=18); tube(C(R*.80),.026,B,closed=True,seg=12)
    for i in range(8): q=i*np.pi/4; c,s_=np.cos(q),np.sin(q); tube([(R*.40*c,R*.40*s_,0),(R*c,R*s_,0)],.028,B,seg=12); tube([(R*c,R*s_,0),(R*1.08*c,R*1.08*s_,0)],.030,B,seg=12); tube([(R*1.06*c,R*1.06*s_,0),(R*1.20*c,R*1.20*s_,0)],.046,HW_,seg=12); ball((R*1.21*c,R*1.21*s_,0),.050,B)
    tube(C(R*.40),.034,B,closed=True,seg=12)
if PART=='wall':
    import pickle
    r=np.random.default_rng(5); M_=[rock(*c,7+i,.85,.25,.8) for i,c in enumerate(SC)]; HW=9.5; B=[]
    for j in range(11):
        y=-3.5+j*.44+.22; x=cx-HW-.4*(j%2)
        while x<cx+HW:
            w=r.uniform(.62,1.05); c=x+w/2; top=-.35 if False else 0
            b=((c,y,WZ+r.normal(0,.03)),(w-.03,.42,1.0),float(r.normal(0,.6))); block(*b[:2],M_[r.integers(3)],.022,.06,7,int(r.integers(999)),rz=b[2]); B.append(b); x+=w
    pickle.dump(B,open('/home/user/work/val/blocks.pkl','wb'))
if PART=='ledge':
    X0,X1,Z0,Z1=-3.9,1.55,-3.75,3.9
    floor(X0,X1,Z0,Z1,.02,[(*STONE,2.3,.06,None,1.15,'#d8ccc8')],lambda x,z:.05+0*x)
    wall((X1-.12,-4,Z0),(X1-.12,-4,4.2),4.05,.34,.5,SC,3); wall((X0,-3,Z0+.05),(X1+.03,-3,Z0+.05),3.05,.34,.5,SC,5); wall((X0,0,Z0+.1),(-2.3,0,Z0+.1),.5,.3,.45,SC,8); wall((X0+.1,0,Z0),(X0+.1,0,4.2),.62,.34,.5,SC,11)
    # the stand of the wheel and the posts of the rope are drawn live (packages/world/src/states/stand.ts)
json.dump(dict(cam=CAM,W=W,H=H,cx=float(cx),WZ=WZ),open('/home/user/work/val/cam.json','w'))
if PART=='wheel': world.W=world.H=768; go(((0,0,40),(0,0,0),float(np.degrees(2*np.arctan(1.3/40)))))
else: go(CAM)
