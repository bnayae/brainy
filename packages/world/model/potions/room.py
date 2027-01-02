"""python room.py base|glow|mask HIGH SAMPLES   The room of potions, from the eye of whoever plays.

base: the room with its lamps, and its glass empty. glow: what the cauldron throws on it when what is in it is white, and nothing
else. mask: red where the cauldron can hold something, green for the three bottles, blue for the copper before the cauldron. The
game puts them together (packages/world/src/potions). plates.py takes the noise away, inks them and writes what the game loads.
Needs mitsuba (BSD) and pyoidn with OIDN (Apache 2).
"""
import sys; from scipy import ndimage as nd; from kit import *
HIGH,spp=int(sys.argv[2]),int(sys.argv[3]); R=np.random.default_rng(4)
# In the glow nothing but the cauldron gives light, and in the mask things have no colour of their own.
if MASK:
    def _black(*a,**k): return {'type':'twosided','b':{'type':'diffuse','reflectance':{'type':'rgb','value':[0,0,0]}}}
    paint=metal=satin=tex=_black
def lit(e): return None if LAYER!='base' else e
WHITE={'type':'rgb','value':[1.,1.,1.]}
STONE=('harbour/setts.avif',(0,430,1240,930)); WOOD=('forge/shop.avif',(1046,218,1270,304)); CU='#d9844a'; BR='#c89a45'; DK='#3a2c34'
# floor: worn stone, and a ring of copper let into it
def paving():
    # The stones don't meet where the picture ends: from side to side only their light differs, and along the room it is mirrored.
    a=np.asarray(Image.open(A+'forge/paving.avif').convert('RGB')).astype(float); soft=lambda e:nd.gaussian_filter1d(e.mean(1),14,axis=0,mode='wrap')
    d=(soft(a[:,:16])-soft(a[:,-16:]))[:,None]; w=a.shape[1]; fall=np.clip(1-np.arange(w)/(w*.3),0,1)[None,:,None]
    a=a-d/2*fall+d/2*fall[:,::-1]; f=TMP+'/paving.png'; Image.fromarray(np.vstack([a,a[::-1]]).clip(0,255).astype('uint8')).save(f); return f
mesh([[-14,0,8],[14,0,8],[14,0,-13],[-14,0,-13]],[[0,1,2],[0,2,3]],[[-.61,-.369],[5.61,-.369],[5.61,2.131],[-.61,2.131]],bsdf=tex(paving(),tint='#fff0dc'),smooth=False)
for r in (2.35,2.62): ring((.55,.012,-3.7),r,.03,metal(BR))
C=(0,0,-4.2); RR=6.6; H=8.2
# the round wall, with a tall window in the middle of it
W=1.55; half=np.arcsin(W/RR); mid=-np.pi/2+.10
st=tex(*STONE,rep=(1,1),tint='#ffdcb8',gain=.95)
AL,AQ=2.08,1.88
for q,AR in ((mid+half,AQ),(mid-half-AL,AL)): lathe([(RR,0),(RR,H+1)],C,40,st,uvs=(2.3*AR/1.8,1.75),arc=AR,start=q,flip=True)
lathe([(RR,0),(RR,1.9)],C,12,st,uvs=(.6,.45),arc=2*half,start=mid-half,flip=True)
def rim(a,h,r=RR): return [C[0]+r*np.cos(a),h,C[2]+r*np.sin(a)]
# the arch of the window
n=18; ys=lambda t:5.1+1.55*np.sin(np.pi*t)
for i in range(n):
    a0,a1=[mid-half+2*half*q/n for q in (i,i+1)]; y0,y1=ys(i/n),ys((i+1)/n); quad(rim(a0,y0),rim(a1,y1),rim(a1,H+1),rim(a0,H+1),st,uv=tuple((.6*(i+u)/n,yy/5.3) for u,yy in ((0,y0),(1,y1),(1,H+1),(0,H+1))))
fr=[rim(mid-half,1.9,RR-.05)]+[rim(mid-half+2*half*i/n,ys(i/n),RR-.05) for i in range(n+1)]+[rim(mid+half,1.9,RR-.05)]
tube(fr,.13,tex('harbour/setts.avif',(0,0,300,40),tint='#e9c9a0')); box(rim(mid,1.86,RR-.2),(3.5,.16,.6),tex('harbour/setts.avif',(0,430,900,560),tint='#e0bd94'))
for q in (.33,.67): a=mid-half+2*half*q; tube([rim(a,1.9),rim(a,ys(q))],.045,paint(DK))
for h in (2.95,4.0,5.05): tube([rim(mid-half+2*half*i/8,h) for i in range(9)],.035,paint(DK))
# evening outside
i=Image.open(A+'chemistry/sky.avif').convert('RGB'); i.transpose(1).save(TMP+'/sky1.png')
quad([-9,-1.5,-19],[9,-1.5,-19],[9,9.2,-19],[-9,9.2,-19],paint('#000000'),lit({'type':'bitmap','filename':TMP+'/sky1.png','to_uv':X().scale([.62,1,1]),'raw':False}))
# ribs and rings of copper high above
for h,r,t in ((6.5,5.0,.07),(7.0,3.6,.055),(7.4,2.2,.05)): ring((0,h,-4.2),r,t,metal(CU),(6,3))
ring((.55,6.35,-3.7),1.5,.05,metal(BR),(24,10)); ring((.55,6.35,-3.7),1.28,.035,metal(CU),(-35,20)); ball((.55,6.35,-3.7),.33,paint('#000000'),lit(glow('#ffb04d',5.5)))
tube([(.55,9,-3.7),(.55,6.7,-3.7)],.025,metal(BR))
# shelves along the wall, with glass that shines a little
cols=['#ff8a3c','#ffc14d','#ff5d6c','#8be36b','#4fd0c8','#7aa2ff','#c98bff','#ffe08a']
kinds=['round','cone','tube','jar','drop','beaker']
for side in (-1,1):
    for h,a0,a1 in [(h,mid+side*(half+o),mid+side*(half+o+w)) for o,w in ((.14,1.02),(1.24,.30)) for h in (1.55,2.75,3.95,5.1)]:
        A_=np.linspace(a0,a1,12)
        inn,out=[rim(a,h,RR-.55) for a in A_],[rim(a,h,RR) for a in A_]; v=[];f=[]
        for p,q in zip(inn,out): v+=[p,q,[p[0],h-.1,p[2]],[q[0],h-.1,q[2]]]
        for k in range(11): b=4*k; f+=[[b,b+1,b+4],[b+1,b+5,b+4],[b,b+4,b+2],[b+4,b+6,b+2]]
        uv=[[j//4/3,(j%4)/4] for j in range(len(v))]; mesh(v,f,uv,tex(*WOOD,tint='#e8b98a'),smooth=False)
        for a in np.linspace(a0+side*.06,a1-side*.05,9 if abs(a1-a0)>.5 else 3):
            if R.random()<.06: continue
            k=kinds[R.integers(6)]; hh=R.uniform(.55,.95); p=rim(a,h,RR-.28); c=cols[R.integers(8)]
            if R.random()<.28: # a book or a tin among them
                box((p[0],h+hh*.36,p[2]),(.14,hh*.72,.3),satin(['#8c3b3b','#2f5d62','#b07a2e','#5b4378'][R.integers(4)]),ry=-np.degrees(a)+90); continue
            vessel(k,(p[0],h,p[2]),hh,c,R.uniform(.35,.75),R.uniform(.5,1.1),seg=22)
# three great bottles over the cauldron, each with its pipe and tap
M=(.55,0,-3.7); top=2.02
big=[]
for j,(dx,dz,c) in enumerate(zip((-1.75,0,1.75),(-.9,-1.55,-.9),(None,)*3)):
    x,z,y=M[0]+dx,M[2]+dz,3.35+(.45 if j==1 else 0); big.append((x,y+1.25,z))
    vessel('round',(x,y,z),1.25,'#000000',.93 if MASK else 0,seg=64,emit={'type':'rgb','value':[0,1,0]}); ring((x,y+.52,z),.55,.035,metal(BR)); ring((x,y+.02,z),.3,.03,metal(BR))
    for q in range(3): t=q*2.094+.5; tube([(x+.55*np.cos(t),y+.52,z+.55*np.sin(t)),(x+.3*np.cos(t),y,z+.3*np.sin(t))],.022,metal(BR),seg=8)
    tube([(x,y+1.25,z),(x,9,z)],.018,paint(DK),seg=6)
    P=curve([(x,y,z),(x,y-.35,z),(x*.6+M[0]*.4,y-.6,z*.6+M[2]*.4),(x*.28+M[0]*.72,top+.55,z*.28+M[2]*.72),(x*.28+M[0]*.72,top+.28,z*.28+M[2]*.72)]); tube(P,.055,metal(CU)); q=P[14]; ring(tuple(q),.11,.025,metal('#e0b34f'),(70,20))
# the cauldron: glass between ribs of copper, so that one sees what happens in it
cz=[(.16,.42),(.62,.46),(.98,.68),(1.18,1.05),(1.16,1.45),(1.0,1.8),(.94,2.0)]; cz=[tuple(q) for q in curve(np.c_[np.array(cz),np.zeros(len(cz))],6)[:,:2]]
if not MASK: lathe(cz,M,96,GLASS)
lv=1.62; cut=1.93 if MASK else lv; Q=[(r*.965,max(h,.47)) for r,h in cz if h<cut]; r=np.interp(cut,[h for _,h in cz],[r for r,_ in cz])*.965
if LAYER!='base': lathe(Q+[(r,cut),(.001,cut)],M,96,paint('#000000'),{'type':'rgb','value':[1,0,0]} if MASK else WHITE)
def front(t): return {'type':'rgb','value':[0,0,1]} if MASK and np.sin(t)>-.05 else None
for h,a,t in ((2.0,.97,.075),(1.05,1.19,.045),(.5,.66,.07)):
    for q in range(2): # the half that is before the glass and the half that is behind it
        b=np.linspace(0,np.pi,50)+q*np.pi; tube([(M[0]+a*np.cos(c),h,M[2]+a*np.sin(c)) for c in b],t,metal(CU),front(b[25]))
for q in range(8): t=q*np.pi/4+.39; tube([(M[0]+a*1.015*np.cos(t),h,M[2]+a*1.015*np.sin(t)) for a,h in cz],.032,metal(CU),front(t),seg=12)
for q in range(3): t=q*2.094+.55; tube(curve([(M[0]+.72*np.cos(t),.6,M[2]+.72*np.sin(t)),(M[0]+1.15*np.cos(t),.42,M[2]+1.15*np.sin(t)),(M[0]+1.22*np.cos(t),.05,M[2]+1.22*np.sin(t))]),.07,metal(CU),front(t)); ball((M[0]+1.22*np.cos(t),.07,M[2]+1.22*np.sin(t)),.11,metal(BR))
lathe([(1.75,0),(1.75,.16),(1.6,.2),(.0,.2)],M,6,tex('harbour/setts.avif',(0,430,700,800),tint='#e2b88c'),uvs=(4,1),smooth=False)
# a tap before it, and a track of copper under that, on which one's own bottles go round
x,z=M[0],M[2]; tube(curve([(x,.80,z+1.08),(x,.82,z+1.26),(x,.78,z+1.37),(x,.66,z+1.38)]),.05,metal(CU),front(1.57)); ring((x,.66,z+1.38),.06,.02,metal(BR)); tube([(x-.13,.93,z+1.24),(x+.13,.93,z+1.24)],.028,metal(BR),front(1.57)); tube([(x,.82,z+1.24),(x,.93,z+1.24)],.022,metal(BR),front(1.57),seg=8)
for r in (1.28,1.48): ring((x,.215,z),r,.018,metal(BR))
# the workbench at the side, low, with what one takes
for s,x,z in ((1,2.75,-1.5),(-1,-2.55,-2.1)):
    box((x,.86,z),(1.5,.12,.8),tex(*WOOD,tint='#dca878'),ry=-16*s); 
    for a in (-.6,.6): box((x+a*np.cos(.28*s),.4,z+a*np.sin(.28*s)*1),(.12,.8,.6),tex(*WOOD,tint='#a97b58'),ry=-16*s)
    for q,(k,c) in enumerate(zip(R.permutation(kinds)[:4],R.permutation(cols)[:4])): vessel(k,(x-.5+q*.34,.92,z+R.uniform(-.1,.12)),R.uniform(.36,.55),c,.6,1.1,seg=28)
# lamps
L=[(-4.3,4.6,-3.2),(4.6,4.7,-3.4),(-3.6,2.9,1.2),(3.9,3.0,1.0)]
for x,y,z in L[:2]: lathe(np.clip(curve([(.02,-.05,0),(.2,.05,0),(.26,.3,0),(.16,.5,0),(.02,.55,0)],8)[:,:2],[.01,-9],None),(x,y,z),48,paint('#201006'),lit(glow('#ffb14f',9))); tube([(x,y+.5,z),(x,9,z)],.02,paint(DK),seg=6); ring((x,y+.05,z),.22,.03,metal(BR))
for p,c,k in (((-3.9,5.3,1.6),'#ffd0a0',88),((4.1,5.0,2.0),'#ffbe8c',74),((.55,5.6,-3.5),'#ffd29a',36),((0,3.0,7.4),'#9a90ff',40),((-3.8,3.4,-3.0),'#ffc07a',15),((4.3,3.4,-3.2),'#ffc07a',15)):
    if LAYER=='base': point(p,c,k)
if LAYER=='base': add({'type':'constant','radiance':glow('#7a70b0',.30)})
lathe([(RR,H+1),(5.2,10.6),(3,11.6),(.2,12)],C,40,tex(*WOOD,tint='#8f7ea0'),uvs=(14,3),flip=True)
cam=((0,2.75,6.7),(0,2.62,-3.7),62); wide=round(HIGH*2940/2340)
finish(cam,wide,HIGH,spp,f'/tmp/potions-{LAYER}',3 if MASK else 7,None,1)
