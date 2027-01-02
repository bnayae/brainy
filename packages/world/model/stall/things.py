"""The board, the apples, the basket and all parts of the monkey in one picture. Writes things.png, things.json (where each is, and its joints)"""
import numpy as np,json
from PIL import Image,ImageDraw
from scipy import ndimage as ni
from pic import pic
def key(a):
    m=np.minimum(a[...,0],a[...,2])-a[...,1];t=1-np.clip((m-18)/(225-18),0,1)
    c=(a-(1-t[...,None])*np.array([255,0,255.]))/np.maximum(t[...,None],.05);c=np.clip(c,0,255)
    i=ni.distance_transform_edt(t<.96,return_distances=False,return_indices=True);c=np.where((t<.96)[...,None],c[i[0],i[1]],c);return c,t
sh={n:key(np.asarray(pic(f'{n}-parts')).astype(np.float32)) for n in('board','monkey')}
# name: sheet, box, scale, joints, and what of it is cut away
def round_end(t,cx,cy,r,below=True):
    y,x=np.mgrid[:t.shape[0],:t.shape[1]];q=np.hypot(x-cx,y-cy);m=np.clip(r-q+.5,0,1);return np.where(y>cy,np.minimum(t,m),t) if below else np.where(y<cy,np.minimum(t,m),t)
A=.6;M=.5;P=.42
L=dict(board=('board',(135,46,2622,712),.5,{}),hole=('board',(590,1140,884,1434),.4,{}),leg=('board',(1284,1092,1436,1484),.5,{}),basket=('board',(1852,1094,2138,1480),.62,dict(hook=(1992,1102))))
for i,x in enumerate((242,572,902,1233,1564,1894,2225)): L[f'apple{i}']=('board',(x,756,x+256,1028),A,dict(mid=(x+125,905)))
for i,(n,x) in enumerate((('smile',135),('open',658),('happy',1176),('thinks',1694))): L[n]=('monkey',(x-8,140,x+412,592),M,dict(neck=(x+205,455),chin=(x+135,545)))
L|=dict(torso=('monkey',(2174,92,2636,780),M,dict(neck=(2395,205),hip=(2450,640))),
 upper=('monkey',(150,814,384,1290),M,dict(a=(285,925),b=(247,1195))),fore=('monkey',(490,850,690,1336),M,dict(a=(580,930),b=(570,1290))),
 grip=('monkey',(776,972,1046,1192),M,dict(a=(815,1040),b=(960,1085))),palm=('monkey',(1086,960,1436,1268),M,dict(a=(1385,1205),b=(1235,1120))),
 thigh=('monkey',(1504,830,1840,1250),M,dict(a=(1735,945),b=(1580,1150))),shin=('monkey',(1892,896,2180,1456),M,dict(a=(2035,985),b=(1965,1290))),
 tail=('monkey',(2174,820,2634,1442),M,{}))
HOLE=.74
CUT=dict(upper=(247,1195,92),thigh=(1590,1140,100))
W=2048;items=[]
for n,(s,b,k,j) in L.items():
    c,t=sh[s];c=c[b[1]:b[3],b[0]:b[2]];t=t[b[1]:b[3],b[0]:b[2]]
    if n in CUT: cx,cy,r=CUT[n];t=round_end(t,cx-b[0],cy-b[1],r)
    if n=='torso':   # where its neck was cut there is fur, and the arm goes on from its shoulder
        y,x=np.mgrid[:t.shape[0],:t.shape[1]];pass
    if n=='hole':   # only what is inside its rim, with a thin dark line around it
        y,x=np.mgrid[:t.shape[0],:t.shape[1]];q=np.hypot(x-(t.shape[1]-1)/2,y-(t.shape[0]-1)/2);R=HOLE*t.shape[0]/2;t=np.clip(R+5-q,0,1);l=np.clip((q-R+9)/5,0,1)[...,None];c=c*.92*(1-l)+np.array([30,14,12.])*l
    w,h=int(round((b[2]-b[0])*k)),int(round((b[3]-b[1])*k));im=Image.fromarray(np.dstack([c,t*255]).clip(0,255).astype(np.uint8)[...,:3]).resize((w,h),Image.LANCZOS);al=Image.fromarray((t*255).astype(np.uint8)).resize((w,h),Image.LANCZOS)
    items.append((n,np.dstack([np.asarray(im),np.asarray(al)]),b,k,j))
import pose,heads
def add(n,c,t,k,j):
    h,w=t.shape;W0,H0=round(w*k),round(h*k);i=ni.distance_transform_edt(t<.96,return_distances=False,return_indices=True);c=np.where((t<.96)[...,None],c[i[0],i[1]],c)
    im=np.asarray(Image.fromarray(c.clip(0,255).astype(np.uint8)).resize((W0,H0),Image.LANCZOS));al=np.asarray(Image.fromarray((t*255).clip(0,255).astype(np.uint8)).resize((W0,H0),Image.LANCZOS));items.append((n,np.dstack([im,al]),(0,0,w,h),k,j))
OFF={}
for n in('body','armR','armL','tail'):
    c,t,p=pose.piece(n);items[:]=[i for i in items if i[0]!=n];OFF[n]=p;add(n,c,t,P,{})
for n in('smile','open','happy','thinks','torso','shin','thigh'): items[:]=[i for i in items if i[0]!=n]
OFF['smile']=pose.piece('head')[2]
for n,(c,t) in heads.out.items(): add(n,c,t,P,{})
json.dump(OFF,open('off.json','w'))
cb=key(np.asarray(pic('cloth-basket')).astype(np.float32))
items[:]=[i for i in items if i[0]!='basket']
for n,(x0,y0,x1,y1),kk in(('basket',(132,115,872,1415),.36),('cloth',(960,452,2590,1140),.6)):
    l,_=ni.label(cb[1]>.3);m=np.zeros_like(cb[1]);keep=np.unique(l[y0:y1,x0:x1]);sz=ni.sum(cb[1]>.3,l,keep[keep>0]);m=np.isin(l,[q for q,z in zip(keep[keep>0],sz) if z>3000]);m=ni.binary_dilation(m,iterations=4)
    t_=np.where(m,cb[1],0)
    if n=='cloth': t_=np.where(t_>.05,t_,0)
    add(n,cb[0][y0:y1,x0:x1],t_[y0:y1,x0:x1],kk,{})
    if n=='basket':   # its front edge and one side of its handle again, before what lies in it
        g=Image.new('L',(740,1300));d=ImageDraw.Draw(g);d.polygon([(0,860),(40,845),(58,872),(92,915),(150,948),(250,975),(380,986),(480,975),(545,952),(552,900),(548,640),(540,600),(610,600),(612,900),(628,935),(690,880),(740,840),(740,1300),(0,1300)],fill=255)
        g=ni.gaussian_filter(np.asarray(g).astype(np.float32)/255,1.5);add('front',cb[0][y0+620:y1,x0:x1],(t_[y0:y1,x0:x1]*g)[620:],kk,{})
items.sort(key=lambda q:-q[1].shape[0]);x=y=row=0;out={};pos=[]
for it in items:
    h,w=it[1].shape[:2]
    if x+w>W: x=0;y+=row+4;row=0
    pos.append((x,y));x+=w+4;row=max(row,h)
H=y+row;H+=-H%4;T=np.zeros((H,W,4),np.uint8)
for (n,a,b,k,j),(x,y) in zip(items,pos):
    h,w=a.shape[:2];T[y:y+h,x:x+w]=a;q=lambda p:[round((p[0]-b[0])*k/w,4),round((p[1]-b[1])*k/h,4)]
    out[n]=dict(at=[x/W,y/H,w/W,h/H],size=[b[2]-b[0],b[3]-b[1]],**{a:q(p) for a,p in j.items()})
im=Image.fromarray(T);im.save('things.png');json.dump(dict(size=[W,H],parts=out),open('things.json','w'),indent=0);print(W,H)
