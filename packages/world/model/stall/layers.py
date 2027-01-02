"""Cuts the painting into layers and lifts each of them back into the street. Writes stall-apples.png (one picture), stall.npz and stall.json.
Another van (python3 layers.py berries van-red) has the same outline and the same shape, so only its picture is written"""
import numpy as np,json,sys
from PIL import Image,ImageDraw
from scipy import ndimage as ni
from cam import F,ray
from pic import pic
H=2720/1536;OY=395          # the cutout is so much finer than the painting, and begins at this row of it
NAME,SRC=sys.argv[1:3] if len(sys.argv)>2 else ('apples','van-green');FIRST=NAME=='apples'
A=np.asarray(pic(SRC)).astype(np.float32);G0=np.asarray(pic('van-green')).astype(np.float32)
# the last rows of the others weren't painted again: there only the foot of the sack is
if not FIRST: A=A.copy();A[1484:]=G0[1484:]
C=np.asarray(pic('clean').crop((0,OY,1536,OY+864)).resize((2720,1530),Image.LANCZOS)).astype(np.float32)
def key(a):
    m=np.minimum(a[...,0],a[...,2])-a[...,1];t=1-np.clip((m-18)/(225-18),0,1)
    c=(a-(1-t[...,None])*np.array([255,0,255.]))/np.maximum(t[...,None],.05);c=np.clip(c,0,255)
    return c,t
c,t=key(A);h,w=t.shape
def poly(*p):
    i=Image.new('L',(w,h));ImageDraw.Draw(i).polygon([(x*H,y*H) for x,y in p],fill=255);return np.asarray(i)>127
soft=lambda m,s=1.:ni.gaussian_filter(m.astype(np.float32),s)
# through its windows one sees the street of the painting
for win in(poly((195,265),(400,265),(402,400),(190,400)),poly((140,385),(200,225),(212,260),(165,385))):
    k=win&(t<.98);c[k]=C[k];t[k]=1
LID=poly((366,10),(1184,10),(1184,64),(1150,70),(1112,176),(1000,179),(540,179),(437,176),(396,70),(366,64))
OPEN=poly((447,215),(456,192),(480,183),(1070,183),(1094,190),(1107,212),(1109,548),(444,548))
RODL=poly((396,60),(424,60),(466,330),(444,338));RODR=poly((1125,60),(1153,60),(1106,336),(1083,330))
COUNTER=poly((428,606),(450,549),(1101,549),(1121,606),(1118,612),(430,612))
CHAIN=poly((436,455),(458,455),(458,592),(436,592))|poly((1092,455),(1114,455),(1114,592),(1092,592))
k=lambda *p:poly(*[((x+1203)/H,(y+746)/H) for x,y in p])
THINGS=k((1003,556),(1014,551),(1187,488),(1256,528),(1250,506),(1325,472),(1420,520),(1420,600),(1450,700),(1380,740),(1250,735),(1115,752),(996,690))
# ---- each layer, and what lies under the ones before it
def fill(c,hole,known):
    i=ni.distance_transform_edt(~(known&~hole),return_distances=False,return_indices=True);o=c.copy();o[hole]=c[i[0],i[1]][hole]
    b=np.stack([ni.gaussian_filter(o[...,q],5) for q in range(3)],-1);e=soft(hole,2)[...,None];return o*(1-e)+b*e
body=c.copy();bt=t.copy()
# the roof behind the lid: from one side of it to the other
x0,x1=int(392*H),int(1157*H);top=int(112*H);bot=int(214*H)
g=np.linspace(0,1,x1-x0)[None,:,None];body[top:bot,x0:x1]=body[top:bot,x0-6:x0].mean(1,keepdims=True)*(1-g)+body[top:bot,x1:x1+6].mean(1,keepdims=True)*g
bt[top:bot,x0:x1]=bt[top:bot,x0-1:x0]*(1-g[...,0])+bt[top:bot,x1:x1+1]*g[...,0];bt[:top,x0-40:x1+40]=0;bt[:int(118*H),x0-46:x1+46]=0
rods=ni.binary_dilation(RODL|RODR,iterations=4);rods[:bot]=False
body=fill(body,(rods|CHAIN)&~OPEN,(bt>.9)&~OPEN&~COUNTER)
# under the counter, and the wheel behind the box
ck=ni.binary_dilation(COUNTER,iterations=5);y0=int(613*H);body[ck]=body[y0+6][np.nonzero(ck)[1]];bt[ck]=1
sh=(1573,0);yy,xx=np.nonzero(ni.binary_dilation(THINGS,iterations=5));body[yy,xx]=c[yy-sh[1],xx-sh[0]];q=t[yy-sh[1],xx-sh[0]];bt[yy,xx]=q
bt=bt*(1-soft(ni.binary_erosion(OPEN,iterations=5),.8))
inn=c.copy();it=np.ones_like(t)*soft(ni.binary_dilation(OPEN,iterations=7),1)
inn=fill(inn,rods|(~OPEN),OPEN&(t>.9))
lid=c.copy();lt=t*soft(LID,.7)
# its rods have a line of ink around them
rt=t*soft(RODL|RODR,.7)*(1-soft(LID,.7))
cnt=c.copy();ct=t*soft(COUNTER|CHAIN,.7)
thi=c.copy();tt=t*soft(THINGS,.7)
# the wheel must not be seen at the edge of the box
LAYERS=dict(body=(body,bt),inside=(inn,it),counter=(cnt,ct),rods=(c,rt),lid=(lid,lt),things=(thi,tt))
# ---- how far each of them is
def at(x,y,z):
    q=np.stack([np.asarray(x,float),np.asarray(y,float)+OY],-1);v=ray(q);s=(z-F[2])/v[...,2];return F+v*s[...,None]
def zat(y,high):   # where a ray of this row comes to this height
    v=ray(np.array([768.,y+OY]));s=(high-F[1])/v[1];return F[2]+v[2]*s
SIDE=.93
hc=at(768,551,SIDE)[1];zc=zat(598,hc);hl=at(768,172,.92);print('counter',hc,zc,'hinge',hl,'lid edge',at(768,62,1.34),at(768,18,1.3),'roof',at(768,122,.2),'gutter',at(768,250,1.0),'wheel',at(330,765,1.05))
lerp=lambda a,b,k:a+(b-a)*np.clip(k,0,1)
def zbody(x,y):
    z=np.full(np.broadcast(x,y).shape,SIDE);s0=250-78*np.clip(np.minimum(x-385,1165-x)/55,0,1);k=np.clip((s0-y)/(s0-118),0,1);z=z-.06*np.clip((560-y)/300,0,1);z=lerp(z,.12,1-np.sqrt(np.maximum(0,1-k**2)))
    l=np.clip((235-x)/170,0,1);r=np.clip((x-1370)/95,0,1);z=z-.8*l**2-.5*r**2
    # what comes down to the stones stands on them: the ground must not hide the foot of a wheel
    low=np.broadcast_to(y,z.shape).astype(float);v=ray(np.stack([np.full(z.shape,768.),low+OY],-1));foot=ray(np.array([768.,785+OY]));foot=F[2]+foot[2]*(.02-F[1])/foot[1]
    wheel=np.exp(-(np.minimum(abs(x-330),abs(x-1290))/130)**4);z=lerp(z,np.maximum(z,foot),wheel*np.clip((low-590)/190,0,1));return np.where(low>600,np.maximum(z,F[2]+v[...,2]*(.02-F[1])/v[...,1]),z)
LIP=191.   # over this row one sees the edge of the roof, and under it what is inside
def zin(x,y):
    b=.12;e=np.minimum(np.clip((x-446)/46,0,1),np.clip((1108-x)/40,0,1));z=lerp(SIDE-.08,b,e);z=np.where(y<LIP,.9,z)
    return np.where(y>392,np.maximum(z,lerp(.34,1.02,(y-392)/130)),z)
def zlid(x,y): return lerp(1.34,.92,(y-62)/110)-.03*np.clip((40-y)/25,0,1)
def zcnt(x,y): return lerp(SIDE,zc,(y-551)/47)
def zrod(x,y): return lerp(1.33,1.09,(y-62)/270)
def zthi(x,y): return np.full(np.broadcast(x,y).shape,1.82)
Z=dict(body=zbody,inside=zin,counter=zcnt,rods=zrod,lid=zlid,things=zthi)
STEP=dict(body=40,inside=24,counter=24,rods=60,lid=40,things=60)
# ---- one picture
S=1.22;W=2048;P=[];UV=[];T=[];LA=[];out={};x=y=row=0;rects=[]
SHAPE=LAYERS if FIRST else None
if not FIRST: K=json.load(open('stall.json'));out=K['out'];place={k:tuple(v) for k,v in K['place'].items()};W,HH=K['size']
for n,(a,m) in LAYERS.items() if FIRST else ():
    ys,xs=np.nonzero(m>.02);b=[xs.min()/H-2,ys.min()/H-2,xs.max()/H+3,ys.max()/H+3];out[n]=b;rects.append((n,int(np.ceil((b[2]-b[0])*S)),int(np.ceil((b[3]-b[1])*S))))
if FIRST:
    rects.sort(key=lambda r:-r[2]);place={}
    for n,rw,rh in rects:
        if x+rw>W: x=0;y+=row+4;row=0
        place[n]=(x,y,rw,rh);x+=rw+4;row=max(row,rh)
    HH=y+row;HH+=-HH%4;print(place,W,HH)
im=np.zeros((HH,W,4),np.uint8);off=0
# the ceiling goes on as the open roof is lined: the same panels, in the shade at its edge and warm where the bulbs are
RX,RY=place['things'][0]+place['things'][2]+6,place['things'][1]+2;RW,RH=1700,188
def lining():
    (bx,by)=out['lid'][:2];top,end=by+70,by+148;ks=np.linspace(end,top,RH)*H;g=np.linspace(0,1,RW);o=np.zeros((RH,RW,3),np.float32);a=c[...,:3]
    for i,y_ in enumerate(ks):
        k=(y_/H-top)/(end-top);l,q=(bx+84+30*k)*H,(bx+734-22*k)*H;xs__=l+(q-l)*g
        for j in range(3): o[i,:,j]=np.interp(xs__,np.arange(w),a[int(y_),:,j])
    v=np.linspace(0,1,RH)[:,None,None];return np.clip(o*(.46+.5*v**1.6)*np.array([1.06,.93,.74],np.float32),0,255).astype(np.uint8)
im[RY:RY+RH,RX:RX+RW,:3]=lining();im[RY:RY+RH,RX:RX+RW,3]=255
for li,(n,(a,m)) in enumerate(LAYERS.items()):
    b=out[n];px,py,rw,rh=place[n]
    # colours go on under the edge, so that nothing of the magenta comes in
    i=ni.distance_transform_edt(m<.85,return_distances=False,return_indices=True);a=np.where((m<.85)[...,None],a[i[0],i[1]],a)
    box=(b[0]*H,b[1]*H,b[0]*H+rw/S*H,b[1]*H+rh/S*H);r=lambda q:np.asarray(Image.fromarray(q).resize((rw,rh),Image.LANCZOS,box=(max(0,box[0]),max(0,box[1]),min(w,box[2]),min(h,box[3]))))
    im[py:py+rh,px:px+rw,:3]=r(np.clip(a,0,255).astype(np.uint8));im[py:py+rh,px:px+rw,3]=r(np.clip(m*255,0,255).astype(np.uint8))
    if not FIRST: continue
    st=STEP[n];gx=np.linspace(b[0],b[0]+rw/S,int((b[2]-b[0])/st)+2);gy=np.linspace(b[1],b[1]+rh/S,int((b[3]-b[1])/st)+2)
    if n=='lid': gy=np.unique(np.r_[gy,62]);
    if n=='inside': gy=np.unique(np.r_[gy,LIP-1e-3,LIP,392])
    X,Y=np.meshgrid(gx,gy);p=at(X,Y,Z[n](X,Y)).reshape(-1,3);u=np.stack([(px+(X-b[0])*S)/W,(py+(Y-b[1])*S)/HH],-1).reshape(-1,2)
    nx,ny=len(gx),len(gy)
    for r_ in range(ny-1):
        for q in range(nx-1):
            # nothing is there: no need to draw it
            s=m[int(max(0,gy[r_]*H)):int(gy[r_+1]*H)+1,int(max(0,gx[q]*H)):int(gx[q+1]*H)+1]
            if not s.size or s.max()<.03 or n=='inside' and gy[r_]==LIP-1e-3: continue
            a0=off+r_*nx+q;T+=[[a0,a0+nx,a0+1],[a0+1,a0+nx,a0+nx+1]]
    if n=='inside':
        # its ceiling, which one sees only from below: from the edge straight to the back, and down to where that is painted. Dark wood.
        xs_=np.linspace(446,1109,8);e=at(xs_,np.full(8,LIP),.9);d=at(xs_,np.full(8,LIP+1),zin(xs_,np.full(8,LIP+1)));f=np.stack([d[:,0]*1.02,e[:,1],d[:,2]],-1);k0=len(p)
        # its two ends go on behind the edge of what is open, so that nothing of the street shows there from the side
        ends=np.array([426.,1129]);e0=at(ends,np.full(2,LIP),.8);e0[:,1]=e[0,1];f0=at(ends,np.full(2,LIP+1),.1);f0[:,1]=e[0,1];g0=at(ends,np.full(2,400.),.8)
        p=np.r_[p,e,f,d];dk=[(px+(480-b[0])*S)/W,(py+(230-b[1])*S)/HH];bk_=at(np.array([440.,1114,440,1114]),np.array([205.,205,400,400]),.07);bk_[:2,1]=e[0,1];p=np.r_[p,bk_];roof=lambda a,v:np.stack([(RX+4+(RW-8)*np.asarray(a))/W,np.full(len(a),(RY+2+(RH-4)*v)/HH)],-1);g8=np.linspace(.035,.965,8);u=np.r_[u,roof(g8,0),roof(g8,1),roof(g8,1),np.tile(dk,(4,1))];a0=off+k0+24;T+=[[a0,a0+2,a0+1],[a0+1,a0+2,a0+3]]
        # left and right: a strip of the ceiling, and a dark wall under it
        h0=at(ends,np.full(2,400.),.1);ex=np.r_[e0,f0,g0,h0];k1=len(p);p=np.r_[p,ex,e[[0,7]],f[[0,7]],e0,f0];u=np.r_[u,np.tile(dk,(8,1)),roof(g8[[0,7]],0),roof(g8[[0,7]],1),roof([0,1],0),roof([0,1],1)]
        for s_ in(0,1): w0=off+k1+s_;T+=[[w0+12,w0+14,w0+8],[w0+8,w0+14,w0+10],[w0,w0+4,w0+2],[w0+2,w0+4,w0+6]]
        for r_ in range(2):
            for q in range(7): a0=off+k0+r_*8+q;T+=[[a0,a0+8,a0+1],[a0+1,a0+8,a0+9]]
    P.append(p);UV.append(u);LA.append(np.full(len(p),li));off+=len(p)
Image.fromarray(im).save(f'stall-{NAME}.png')
if not FIRST: sys.exit()
P=np.concatenate(P);UV=np.concatenate(UV);LA=np.concatenate(LA);T=np.array(T);use=np.unique(T);re=np.zeros(len(P),int);re[use]=np.arange(len(use));P,UV,LA,T=P[use],UV[use],LA[use],re[T]
np.savez('stall.npz',p=P,uv=UV,la=LA,t=T);json.dump(dict(names=list(LAYERS),size=[W,HH],out={k:[float(q) for q in v] for k,v in out.items()},place=place),open('stall.json','w'));print(len(P),len(T),P.min(0),P.max(0))
