"""The fruit van out of its drawings: the side, both ends and the roof. One shape and one picture. Writes van.npz, van-t.png"""
import numpy as np,json
from PIL import Image
from scipy import ndimage as ni
S=.002132;Q=1.16;SX=S*.92*Q;BK=.72;GR=1433.;MX=1360.          # of the side: units in a point, the ground and the middle
S2=2.45/744.;F0=513.;R0=1360.;G2=1175.        # of both ends: the middle of the front and of the rear
IN=(-1.098*Q,1.157*Q,.893,1.50,2.31)              # Q: so much longer than it was drawn, BK: so much flatter behind its middle. What opens: left, right, its sill, where both parts meet, its upper edge
img=lambda n:np.asarray(Image.open(n).convert('RGB')).astype(np.float32); side=img('van.webp');ends=img('ends.webp');msk=lambda n:np.asarray(Image.open(n))>127
def grown(a,m,by):
    d=ni.distance_transform_edt(m);i=ni.distance_transform_edt(d<by,return_distances=False,return_indices=True);return a[i[0],i[1]]
side=grown(side,msk('van-m.png'),7);em=msk('ends-m.png')
# ---- how it goes round: where it begins and ends at each height, and how deep it is there
L=np.array([(330,145),(255,155),(205,180),(188,222),(180,240),(150,300),(125,345),(101,400),(82,470),(77,560),(88,622)],float)
Rr=np.array([(1050,145),(1150,160),(1215,190),(1240,222),(1248,240),(1266,300),(1278,380),(1284,440),(1286,560),(1282,622)],float)
yy=lambda h:(GR-2*h)*S; xx=lambda h:(2*h-MX)*SX
def prof(P,y): o=np.argsort(yy(P[:,1]));return np.interp(y,yy(P[:,1])[o],xx(P[:,0])[o])
YG=2.165
def deep(y):
    k=np.clip((y-YG)/(2.452-YG),0,1);return np.where(y>YG,.935*np.sqrt(np.maximum(0,1-k**2.3)),np.interp(y,[.38,.55,.95,1.5,YG],[1.03,1.055,1.07,1.045,.935]))
YS=np.r_[np.linspace(.40,IN[2],6),np.linspace(IN[2],IN[3],5)[1:],np.linspace(IN[3],YG,5)[1:],[YG+.05,YG+.10,IN[4]],[2.36,2.40,2.43,2.447,2.452]]
def ring(y):
    """A rounded box from above, from the back of its front to the front, along the street, and round its rear."""
    a,b,D=float(prof(L,y)),float(prof(Rr,y)),float(deep(y)); k=np.clip((y-YG)/.28,0,1);rf,rr=.56+.1*k,.42+.34*k; n=2.5
    t=np.linspace(0,1,9); z=np.sin(t*np.pi/2); ox=lambda z,r:r*(1-(1-np.clip(z,0,1)**n)**(1/n))
    fr=[(a+ox(q,rf),D*q) for q in z]; rb=[(b-ox(q,rr),D*q) for q in z]
    xs=np.r_[np.linspace(a+rf,IN[0],5)[1:],np.linspace(IN[0],IN[1],9)[1:],np.linspace(IN[1],b-rr,5)[1:-1]]
    st=[(x,D) for x in xs]; h=fr+st+rb[::-1]; half=np.array(h); back=half[::-1][1:-1]*[1,-BK]; return np.r_[half,back]
RG=[ring(y) for y in YS];N=len(RG[0]);IX=lambda i,j:i*N+j%N
V=np.array([(p[0],y,p[1]) for y,R in zip(YS,RG) for p in R])
nf=9;ns0=nf+3;ns1=ns0+8 # the columns between which it opens
quads=[(i,j) for i in range(len(YS)-1) for j in range(N)]
row=lambda y:int(np.argmin(np.abs(YS-y)))
opens=lambda i,j:ns0<=j<ns1 and row(IN[2])<=i<row(IN[4])
# ---- the picture
W,H=2048,1024;T=np.zeros((H,W,3),np.float32);T[:]=(70,48,40)
def paste(a,box,x,y,w,h): x0,y0,x1,y1=[int(round(v)) for v in box];T[y:y+h,x:x+w]=np.asarray(Image.fromarray(np.clip(a[y0:y1,x0:x1],0,255).astype(np.uint8)).resize((w,h),Image.LANCZOS))
SB=(100,276,2620,1440);SW,SH=1440,int(1440*(1440-276)/2520);paste(side,SB,0,0,SW,SH)
fe=grown(ends,em,6);EB=(0,420,1024,1180)
FB=(180,424,846,1180);paste(fe,FB,1448,0,360,408);RB=(1027,424,1693,1180);paste(fe,RB,1448,412,360,408)
TB=(1900,300,2525,1390);top=np.rot90(fe,1)   # its front goes to the left
TW=fe.shape[1];tb=(TB[1],TW-TB[2],TB[3],TW-TB[0]);paste(top,tb,0,SH+4,620,354);ROOF=(0,SH+4,620,354)
# green all over, for what is shut and for the side that nobody sees
g=side[1020:1232,820:1940].copy();g=np.concatenate([g[::-1],g,g[::-1],g],0)[:700]
CL=np.asarray(Image.fromarray(np.clip(g,0,255).astype(np.uint8)).resize((1180,700)))[:].astype(np.float32)
strip=side[790:868,1960:2040]   # the light stripe
def lay(a,y0,y1,c): a[y0:y1]=c
oy=lambda py:int(round((py-340)*700/(1020-340)))
st=np.asarray(Image.fromarray(np.clip(side[792:862,1965:2110],0,255).astype(np.uint8)).resize((1180,oy(862)-oy(792)))).astype(np.float32);CL[oy(792):oy(862)]=st
for y,w in((oy(790),4),(oy(864),4),(oy(475),5),(oy(483),3)): CL[y-w//2:y+w//2+1]=(22,32,28)
CL[oy(476):oy(483)]*=1.25
for x in(3,1176): CL[:,x-3:x+3]=(22,32,28)
paste(CL,(0,0,1180,700),624,SH+4,420,354);SHUT=(624,SH+4,420,354)
# out of the drawing of the street: the inside of what opens, and the board
st_=Image.open('street.webp').convert('RGB');k=1536/1125
def persp(q,w,h):
    A=[];B=[]
    for (X,Y),(x,y) in zip(q,((0,0),(w,0),(w,h),(0,h))): A+=[[x,y,1,0,0,0,-X*x,-X*y],[0,0,0,x,y,1,-Y*x,-Y*y]];B+=[X,Y]
    return st_.transform((w,h),Image.PERSPECTIVE,np.linalg.solve(np.array(A,float),np.array(B,float)),Image.BICUBIC)
hf=np.asarray(persp([(301*k,334*k),(569*k,334*k),(569*k,421*k),(329*k,421*k)],250,170)).astype(np.float32)
inner=np.concatenate([hf,hf[:,::-1]],1);paste(inner,(0,0,500,170),1048,SH+4,390,170);INNER=(1048,SH+4,390,170)
bd=np.asarray(persp([(326*k,697*k),(812*k,697*k),(817*k,727*k),(319*k,727*k)],640,80)).astype(np.float32);paste(bd,(0,0,640,80),1048,SH+178,390,84);BOARD=(1048,SH+178,390,84)
# wood from the shelves, and the planks behind them with the light of the lamp
paste(side,(880,660,1860,692),1048,SH+266,390,40);SHELF=(1048,SH+266,390,40)
bk=side[432:572,850:1910].copy();paste(bk,(0,0,1060,140),1812,0,236,300);BACK=(1812,0,236,300)
def chip(x,y,c,w=28,h=28): T[y:y+h,x:x+w]=c;return (x,y,w,h)
DARK=chip(1448,830,(30,22,26));IRON=chip(1480,830,(92,92,100));WARM=chip(1512,830,(255,226,160));ROPE=chip(1544,830,(176,136,88));TYRE=chip(1576,830,(50,47,50))
CHROME=(1448,864,120,40);paste(fe,(375,1026,640,1062),*CHROME)
# the sacking and the baskets
# ---- the shape
P=[];UV=[];TRI=[];PART=[];LN=[];SHD=[];off=0
px=lambda r,u,v:((r[0]+.6+u*(r[2]-1.2))/W,(r[1]+.6+v*(r[3]-1.2))/H)
def add(p,uv,t,part=0,ln=1.,sh=1.):
    global off
    p=np.array(p,float);n=len(p);P.append(p);UV.append(np.array(uv,float));TRI.append(np.array(t,int)+off);PART.append(np.full(n,part,float) if np.isscalar(part) else np.array(part,float));LN.append(np.full(n,ln) if np.isscalar(ln) else np.array(ln,float));SHD.append(np.full(n,sh) if np.isscalar(sh) else np.array(sh,float));off+=n
def u_side(x,y): return (((x/SX+MX)-SB[0])/(SB[2]-SB[0])*SW/W,((GR-y/S)-SB[1])/(SB[3]-SB[1])*SH/H)
def u_end(z,y,rear): 
    z=z if z>0 else z/BK
    q=(R0+z/S2*-1 if rear else F0+z/S2);b=RB if rear else FB;r=(1448,412 if rear else 0,360,408);return px(r,np.clip((q-b[0])/(b[2]-b[0]),0,1),np.clip(((G2-y/S2)-b[1])/(b[3]-b[1]),0,1))
def u_roof(x,z): return px(ROOF,np.clip((x+2.42*Q)/(4.84*Q),0,1),np.clip(.5+(z if z>0 else z/BK)/2.14,0,1))
def u_shut(x,y): return px(SHUT,np.clip((x-IN[0])/(IN[1]-IN[0]),0,1),np.clip((IN[4]-y)/(IN[4]-IN[2]),0,1))
def quad_uv(q,nr,c,street):
    if abs(nr[0])>.72 and abs(nr[0])>nr[1]: return [u_end(a[2],a[1],nr[0]>0) for a in q]
    if nr[1]>.62: return [u_roof(a[0],a[2]) for a in q]
    return [u_side(a[0],a[1]) for a in q]
cen=V.mean(0)
def face(q):
    n=np.cross(q[1]-q[0],q[3]-q[0])+np.cross(q[2]-q[1],q[3]-q[1]);l=np.linalg.norm(n);return n/l if l>1e-9 else np.array([0,1,0.])
for i,j in quads:
    q=V[[IX(i,j),IX(i,j+1),IX(i+1,j+1),IX(i+1,j)]];n=face(q);c=q.mean(0);flip=(n@(c-np.array([np.clip(c[0],-1.7,1.7),min(c[1],1.9),.1])))<0
    if flip: n=-n
    t=[[0,2,1],[0,3,2]] if flip else [[0,1,2],[0,2,3]]
    if opens(i,j):
        up=YS[i]>=IN[3]-1e-6;part=1 if up else 2;add(q,[u_shut(a[0],a[1]) for a in q],t,part,.8,1.)
        m=q-n*.045; uv=[px(INNER,(a[0]-IN[0])/(IN[1]-IN[0]),(a[1]-IN[3])/(IN[4]-IN[3])) for a in q] if up else [px(BOARD,(a[0]-IN[0])/(IN[1]-IN[0]),(a[1]-IN[2])/(IN[3]-IN[2])) for a in q]
        add(m,uv,[x[::-1] for x in t],part,0,1.16 if up else 1.1);continue
    back=c[2]<-.3 and abs(n[2])>.5
    if back and IN[0]<c[0]<IN[1] and IN[2]<c[1]<IN[4]: uv=[u_shut(a[0],a[1]) for a in q]
    else: uv=quad_uv(q,n,c,not back)
    add(q,uv,t,0,1.)
# the roof ends in a line, and what is under it is dark
bot=V[:N];add(np.r_[bot,[[0,.42,0]]],[px(DARK,.5,.5)]*(N+1),[[N,(j+1)%N,j] if 1 else 0 for j in range(N)],0,0,.6)
# edges of what opens
def rim(pts,part,r,sh=1.,th=.045,nrm=None):
    pts=np.array(pts,float);n=len(pts);m=pts-np.array(nrm)*th;q=[];uv=[];t=[]
    for a in range(n-1):
        b=len(q);q+=[pts[a],pts[a+1],m[a+1],m[a]];uv+=[px(r,.1,.2),px(r,.9,.2),px(r,.9,.8),px(r,.1,.8)];t+=[[b,b+1,b+2],[b,b+2,b+3],[b,b+2,b+1],[b,b+3,b+2]]
    add(q,uv,t,part,0,sh)
rows=[i for i in range(len(YS)) if IN[3]-1e-6<=YS[i]<=IN[4]+1e-6];rowsb=[i for i in range(len(YS)) if IN[2]-1e-6<=YS[i]<=IN[3]+1e-6];cols=range(ns0,ns1+1)
out=np.array([0,.25,.97]);iron=IRON
m3=row(IN[3]);rim([V[IX(m3,j)] for j in cols],1,IRON,1.,.045,[0,.02,1]);rim([V[IX(m3,j)] for j in cols],2,BOARD,1.05,.045,[0,.02,1])
for j in(ns0,ns1): rim([V[IX(i,j)] for i in rows],1,IRON,1.,.045,out);rim([V[IX(i,j)] for i in rowsb],2,BOARD,1.,.045,[0,0,1])
# ---- inside: a floor, a back of planks, sides and a ceiling
def box(c,s,r,part=0,ln=1.,sh=1.,turn=None,faces='xXyYzZ',uvw=None):
    c=np.array(c,float);h=np.array(s,float)/2;q=[];uv=[];t=[]
    for f in faces:
        a='xyz'.index(f.lower());e=1 if f.isupper() else -1;o1,o2=[(2,1),(0,2),(0,1)][a]
        b=len(q)
        for u,v in((0,0),(1,0),(1,1),(0,1)):
            p=np.zeros(3);p[a]=e*h[a];p[o1]=(2*u-1)*h[o1];p[o2]=(2*v-1)*h[o2];q.append(p);lu,lv=s[o1],s[o2]
            uv.append(px(r,u,1-v) if lu>=lv else px(r,1-v,u))
        n=np.cross(q[b+1]-q[b],q[b+3]-q[b]);t+=[[b,b+1,b+2],[b,b+2,b+3]] if n[a]*e>0 else [[b,b+2,b+1],[b,b+3,b+2]]
    q=np.array(q)
    if turn is not None: q=q@np.array(turn).T
    add(q+c,uv,t,part,ln,sh)
Rx=lambda a:np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]])
zb=-.05;x0,x1,y0,_,y1=IN;zf=.80
add([(x0,y0,zb),(x1,y0,zb),(x1,y1,zb),(x0,y1,zb)],[px(BACK,0,1),px(BACK,1,1),px(BACK,1,0),px(BACK,0,0)],[[0,1,2],[0,2,3]],0,0,[-.62,-.62,-1.,-1.])
for x,e in((x0,1),(x1,-1)):
    add([(x,y0,zb),(x,y0,1.06),(x,y1,zf),(x,y1,zb)],[px(BACK,.0,1),px(BACK,.35,1),px(BACK,.35,0),px(BACK,0,0)],[[0,2,1],[0,3,2]] if e<0 else [[0,1,2],[0,2,3]],0,0,[-.45,-.75,-.85,-.7])
add([(x0,y0,1.06),(x1,y0,1.06),(x1,y0,zb),(x0,y0,zb)],[px(SHELF,0,1),px(SHELF,1,1),px(SHELF,1,0),px(SHELF,0,0)],[[0,1,2],[0,2,3]],0,0,[-.8,-.8,-.5,-.5])
add([(x0,y1,zf),(x1,y1,zf),(x1,y1,zb),(x0,y1,zb)],[px(BACK,0,0),px(BACK,1,0),px(BACK,1,.4),px(BACK,0,.4)],[[0,2,1],[0,3,2]],0,0,-.9)
# a frame of wood around it
for x in(x0+.025,x1-.025): box((x,(y0+y1)/2,.60),(.05,y1-y0,.05),SHELF,0,.5,-.9)
# its shelf at the back with small boxes, and the trays that lean to the street
box(((x0+x1)/2,1.50,.13),(x1-x0-.06,.045,.36),SHELF,0,.7,-1.)
for c in(-.84,-.42,0.03,.47,.90): box((c*Q,1.60,.15),(.36*Q,.15,.24),BOARD,0,.7,-1.05,Rx(.25))
TR=Rx(.50)
for c in(-.735,.03,.795):
    w=.735*Q
    o=np.array([c*Q,1.13,.70]);place=lambda q:o+TR@np.array(q)
    box(place((0,-.12,0)),(w,.03,.66),BOARD,0,0,-.7,TR);box(place((0,-.03,.33)),(w,.19,.03),BOARD,0,.8,-1.15,TR);box(place((0,-.03,-.33)),(w,.19,.03),BOARD,0,.6,-.9,TR)
    for e in(-1,1): box(place((e*(w/2-.015),-.03,0)),(.03,.19,.66),BOARD,0,.5,-1.,TR)
# ---- a line of bulbs, the rods that hold what is open, wheels, bumpers and lamps
def tube(pts,r,rc,part=0,k=6,ln=.5,sh=1.,cap=False):
    pts=np.array(pts,float);q=[];uv=[];t=[];pr=[];m=len(pts)
    for i,p in enumerate(pts):
        d=pts[min(i+1,m-1)]-pts[max(i-1,0)];d/=np.linalg.norm(d)+1e-12;a=np.cross(d,[0,0,1]) if abs(d[2])<.9 else np.cross(d,[0,1,0]);a/=np.linalg.norm(a);b=np.cross(d,a);rr=r[i] if np.ndim(r) else r
        for j in range(k): w=j/k*2*np.pi;q.append(p+rr*(np.cos(w)*a+np.sin(w)*b));uv.append(px(rc,.5+.4*np.cos(w),.5+.4*np.sin(w)));pr.append(part[i] if np.ndim(part) else part)
    for i in range(m-1):
        for j in range(k): a,b=i*k+j,i*k+(j+1)%k;t+=[[a,b,a+k],[b,b+k,a+k]]
    q=np.array(q);tt=np.array(t);c=q[tt].mean(1);f=np.cross(q[tt[:,1]]-q[tt[:,0]],q[tt[:,2]]-q[tt[:,0]]);ax=pts[np.minimum(tt[:,0]//k,m-1)]
    if (f*(c-ax)).sum()<0:tt=tt[:,::-1]
    add(q,uv,tt,pr if np.ndim(part) else part,ln,sh)
bx=np.linspace(x0+.06,x1-.06,25);by=lambda x:2.235-.055*np.abs(np.sin((x-x0)/(x1-x0)*np.pi*4));tube([(x,by(x),.86) for x in bx],.008,DARK,0,4,0,.8)
BULB=[]
for x in np.linspace(x0+.22,x1-.22,6):
    y=by(x);tube([(x,y,.86),(x,y-.045,.86)],.018,DARK,0,6,.4);tube([(x,y-.042,.86),(x,y-.065,.86),(x,y-.10,.86),(x,y-.125,.86),(x,y-.135,.86)],[.014,.03,.036,.022,.002],WARM,0,8,.35,3.);BULB.append([round(x,3),round(y-.09,3),.86])
hz=float(deep(IN[4]));HINGE=(IN[4],hz);SILL=(IN[2],float(deep(IN[2])))
for x in(x0+.06,x1-.06): tube([(x,1.62,.93),(x,1.66,float(deep(1.66))-.04)],.014,IRON,[0,1],6,.5)
for x,e in((xx(289),1),(xx(1090),1)):
    for s in(1,-1):
        r=.372;n=22;zo=1.085*(1 if s>0 else -BK);q=[(x,r,zo)];uv=[u_side(x,.369)];
        for a in np.linspace(0,2*np.pi,n,endpoint=False): q.append((x+r*np.cos(a),r+r*np.sin(a),zo));uv.append(u_side(x+(r-.008)*np.cos(a)*.92*Q,.369+(r-.008)*np.sin(a)))
        t=[[0,1+j,1+(j+1)%n] if s>0 else [0,1+(j+1)%n,1+j] for j in range(n)];add(q,uv,t,0,0,1.)
        q=[];uv=[]
        for a in np.linspace(0,2*np.pi,n,endpoint=False):
            for zz in(zo,zo-.30*s): q.append((x+r*np.cos(a),r+r*np.sin(a),zz));uv.append(px(TYRE,.5,.5))
        t=[]
        for j in range(n): a,b=2*j,2*((j+1)%n);t+=[[a,a+1,b],[b,a+1,b+1]] if s>0 else [[a,b,a+1],[b,b+1,a+1]]
        add(q,uv,t,0,1.,.9)
def bumper(y,front,o=.075):
    R=ring(y);k=[j for j in range(N) if (R[j][0]<-1.98*Q if front else R[j][0]>2.02*Q)];pts=[]
    R=np.array([R[j] for j in k]);ang=np.arctan2(R[:,1],(R[:,0]-(-1.8 if front else 1.9))*(-1 if front else 1));R=R[np.argsort(ang)];c=np.array([-1.8 if front else 1.9,0])
    for p in R: d=(p-c);d/=np.linalg.norm(d);pts.append((p[0]+d[0]*o,y,p[1]+d[1]*o))
    pts=np.array(pts);m=len(pts);q=[];uv=[];t=[];K=7
    for i,p in enumerate(pts):
        d=p-np.array([c[0],y,0]);d/=np.linalg.norm(d)
        for j in range(K): w=j/K*2*np.pi;q.append(p+d*np.cos(w)*.04+np.array([0,1,0])*np.sin(w)*.062);uv.append(px(CHROME,i/(m-1),.5-.42*np.sin(w)))
    for i in range(m-1):
        for j in range(K): a,b=i*K+j,i*K+(j+1)%K;t+=[[a,b,a+K],[b,b+K,a+K]]
    q=np.array(q);tt=np.array(t);f=np.cross(q[tt[:,1]]-q[tt[:,0]],q[tt[:,2]]-q[tt[:,0]]);ct=q[tt].mean(1)-pts[tt[:,0]//K]
    if (f*ct).sum()<0:tt=tt[:,::-1]
    add(q,uv,tt,0,.9,.80)
bumper(.50,True);bumper(.50,False)
def dome(c,d,r,h,uvf,ln=.8):
    c=np.array(c,float);d=np.array(d,float)/np.linalg.norm(d);a=np.cross(d,[0,1,0]);a/=np.linalg.norm(a);b=np.cross(a,d);q=[c+d*h];n=12
    for e,l in((.6,.8),(1,.0)):
        for j in range(n): w=j/n*2*np.pi;q.append(c+d*h*l+r*e*(np.cos(w)*a+np.sin(w)*b))
    t=[[0,1+j,1+(j+1)%n] for j in range(n)]+[x for j in range(n) for x in([1+j,1+n+j,1+(j+1)%n],[1+(j+1)%n,1+n+j,1+n+(j+1)%n])]
    q=np.array(q);tt=np.array(t);f=np.cross(q[tt[:,1]]-q[tt[:,0]],q[tt[:,2]]-q[tt[:,0]])
    if (f@d).sum()<0:tt=tt[:,::-1]
    add(q,[uvf(p) for p in q],tt,0,ln,1.06)
for e in(-1,1):
    z=e*.685;y=.93;R=ring(y);fz=np.interp(abs(z),R[:9,1],R[:9,0]);dome((fz-.0,y,z if z>0 else z*BK),(-1,0,e*.25),.165,.10,lambda p:u_end(p[2],p[1],False))
# ---- smooth normals by place, and hard where it turns sharply
p=np.concatenate(P);uv=np.concatenate(UV);t=np.concatenate(TRI);part=np.concatenate(PART);ln=np.concatenate(LN);sh=np.concatenate(SHD)
ar=np.linalg.norm(np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]),axis=1);t=t[ar>1e-9]
fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);own=np.zeros_like(p)
for i in range(3):np.add.at(own,t[:,i],fn)
own/=np.linalg.norm(own,axis=1,keepdims=True)+1e-15
key=np.round(np.c_[p*2000,part*9]).astype(int);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.reshape(-1);grp={}
for i,g_ in enumerate(inv):grp.setdefault(g_,[]).append(i)
ar=np.linalg.norm(fn,axis=1);wt=np.zeros(len(p));
for i in range(3):np.add.at(wt,t[:,i],ar)
nn=own.copy();out3=own.copy()
for g_ in grp.values():
    for i in g_:
        k=[j for j in g_ if own[j]@own[i]>.72];s=sum(own[j]*wt[j] for j in k);nn[i]=s/(np.linalg.norm(s)+1e-12)
    s=sum(own[j] for j in g_);s/=np.linalg.norm(s)+1e-12
    for i in g_: out3[i]=s if s@own[i]>.2 else own[i]
# points that are alike in everything become one
key=np.round(np.c_[p*4000,uv*8192,nn*60,part,ln*50,sh*60,out3*40]).astype(int);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);t=inv[t];p,uv,nn,part,ln,sh,out3=[a[first] for a in(p,uv,nn,part,ln,sh,out3)]
print('points',len(p),'triangles',len(t),'hinge',HINGE,SILL)
Image.fromarray(np.clip(T,0,255).astype(np.uint8)).save('van-t.png');np.savez('van.npz',p=p,n=nn,o=out3,uv=uv,part=part,ln=ln,sh=sh,t=t)
json.dump(dict(hinge=[round(float(v),4) for v in HINGE],sill=[round(float(v),4) for v in SILL],open=list(IN),bulbs=BULB),open('van.json','w'))
