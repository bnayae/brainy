"""Everything of the fox, small: python shape..stone in this folder first (README), then this one. Writes packages/world/assets/mosaic."""
import gzip, json, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,HERE+'/..']; OUT=HERE+'/../../assets/mosaic'; os.makedirs(OUT,exist_ok=True)
from rig import J
from shape import P
from tiles import W,H,K,X0,X1,Y0,Y1,BORDER,px
def blob(parts):
    head,data,at={},[],0
    for k,a in parts.items():
        if isinstance(a,(list,dict,int,float)): head[k]=a; continue
        a=np.ascontiguousarray(a); b=a.tobytes(); head[k]=dict(at=at,type=a.dtype.name,size=list(a.shape)); b+=b'\0'*(-len(b)%4); data.append(b); at+=len(b)
    j=json.dumps(head,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); return struct.pack('<I',len(j))+j+b''.join(data)
def put(name,b): open(f'{OUT}/{name}','wb').write(b); print(name,len(b)//1000,'KB')
def save(im,name,**k): im.save(f'{OUT}/{name}',method=6,**k); print(name,im.size,os.path.getsize(f'{OUT}/{name}')//1000,'KB')
A=np.load('rigged.npz'); fly=np.load('fly.npz')
# where a corner is, in hundredths of a centimetre
i2=lambda v:np.clip(np.round(np.asarray(v)*100),-32767,32767).astype('i2'); i1=lambda v:np.clip(np.round(np.asarray(v)*127),-127,127).astype('i1'); u2=lambda v:np.round(np.clip(v,0,1)*65535).astype('u2')
four=lambda a:np.concatenate([a,np.zeros((len(a),1),a.dtype)],1)
def w1(w):
    q=np.floor(w*255).astype(int); q[:,0]+=255-q.sum(1); return q.astype('u1')
i=cKDTree(A['V']).query(fly['body'])[1]; col=lambda c:four(np.clip(np.round(c),0,255).astype('u1'))
assert len(A['V'])<65536
bare=int((A['F'].max(1)<int(A['skin'])).sum())*3; assert (A['F'][:bare//3]<int(A['skin'])).all()
put('fox.bin',gzip.compress(blob(dict(
 bare=bare, # as many corners of F are the skin without its locks: enough for the shadow
 joints=[[n,(list(J).index(q) if q else -1),[float(v) for v in h],[float(v) for v in t]] for n,(q,h,t) in J.items()],
 V=four(i2(A['V'])),N=four(i1(A['N'])),U=u2(A['UV']),F=A['F'].reshape(-1).astype('u2'),S=A['S'].astype('u1'),W=w1(A['W']),
 EV=four(i2(A['EV'])),EN=four(i1(A['EN'])),EU=u2(A['EU']),EF=A['EF'].reshape(-1).astype('u2'),ES=A['ES'].astype('u1'),EW=w1(A['EW']),
 floor=i2(fly['floor']*3),body=i2(fly['body']),bodyN=i1(fly['bodyN']),floorC=col(fly['floorC']),bodyC=col(fly['bodyC']),tS=A['S'][i].astype('u1'),tW=w1(A['W'][i]))),9,mtime=0))
save(Image.open('coat.png').convert('RGB'),'coat.webp',quality=84); save(Image.open('stone.png').convert('RGB').resize((512,512),Image.LANCZOS),'coat-stone.webp',quality=80); save(Image.open('eye.png'),'eye.webp',quality=90)
# the floor
a=Image.open('all.png').convert('RGB'); big=(2048,round(2048*H/W)); save(a.resize(big,Image.LANCZOS),'city-stones.webp',quality=70)
z=np.load('tiles.npz'); idm,gap,seeds,lab=z['idm'],z['gap'],z['seeds'],z['lab']; reg=seeds[:,0].astype(int); y=Y1-seeds[:,2]/K; x=seeds[:,1]/K+X0
order=np.zeros(len(seeds)); rng=np.random.default_rng(5)
for r in range(2,len(P)+2):
    m=np.nonzero(reg==r)[0]; q=(y[m]+.12*x[m]*0+rng.uniform(-.12,.12,len(m))).argsort().argsort(); order[m]=(q+.5)/len(m)
lum=np.asarray(gaussian_filter(np.asarray(a.convert('L')).astype(float),3)); tone=np.zeros(len(seeds)); s=seeds[:,1:].astype(int); tone[1:]=lum[np.clip(s[1:,1],0,H-1),np.clip(s[1:,0],0,W-1)]/255
part=np.where(reg>=2,reg-1,0); part[0]=0
m=np.stack([(part*8)[idm],np.round(order*250)[idm],np.round(tone*255)[idm]],-1).astype('u1'); m[lab==0]=0
wide=1480; k=W/wide; yy,xx=np.meshgrid((np.arange(round(H/k))+.5)*k,(np.arange(wide)+.5)*k,indexing='ij'); m=m[yy.astype(int),xx.astype(int)]
save(Image.fromarray(m),'order.webp',lossless=True,quality=100)
# the same floor with ink on paper: a line around every stone, and thick ones around the parts
g=np.clip(1-(gap-1.4)/2.2,0,1)*.72; d=np.asarray(a.convert('RGB')).astype(int); brass=(lab==0)&(d[...,0]>150)&(d[...,2]<130)
l=Image.new('L',(W,H)); e=ImageDraw.Draw(l); b=BORDER; e.rectangle([*px(X0+b,Y1-b),*px(X1-b,Y0+b)],outline=255,width=12); e.rectangle([0,0,W-1,H-1],outline=255,width=16)
for _,_,p in P: q=[px(*v) for v in p]; e.line(q+q[:2],fill=255,width=13,joint='curve')
c,f=px(22.14,12.06),px(22.86,11.34); e.ellipse([*c,*f],fill=255); c,f=px(22.48,11.94),px(22.7,11.72); e.ellipse([*c,*f],fill=0)
ink=np.maximum(np.where(lab>0,g,0),np.maximum(gaussian_filter(brass.astype(float),1.6),np.asarray(l)/255.))
save(Image.fromarray((255*(1-np.clip(ink,0,1)*.94)).astype('u1')).resize(big,Image.LANCZOS),'sketch-stones.webp',quality=45)
# how it lies on the square, seen by who walks there: with bare stones, and once the fox was finished
c=np.asarray(a.resize((1024,round(1024*H/W)),Image.LANCZOS)).astype(float)/255; o=np.asarray(Image.fromarray(m).resize((1024,c.shape[0]),Image.NEAREST)).astype(float); t=o[...,2]/255
l=(c@[.30,.59,.11])/np.maximum(t,.12); bare=np.array([.40,.385,.50])*(1-t[...,None])+np.array([.56,.535,.63])*t[...,None]; bare*=(.35+.65*np.clip(l,0,1.15))[...,None]
for name,p in (('lying',np.where(o[...,:1]>0,bare,c)),('lying-done',c)): save(Image.fromarray((np.clip(p,0,1)*255).astype('u1')),name+'.webp',quality=64)
