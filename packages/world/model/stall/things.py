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
def clear(c,t):   # at its edge, without what is left of the colour that it was painted on
    d=ni.distance_transform_edt(t>.5);m=(d<16)&((np.minimum(c[...,0],c[...,2])-c[...,1]>-2)|(c[...,0]>c[...,1]*1.2)&(c[...,1]>110));m=ni.binary_dilation(m,iterations=2)|(t<.9)
    i=ni.distance_transform_edt(m,return_distances=False,return_indices=True);n=c[i[0],i[1]];l=c.max(-1,keepdims=True);return np.where(m[...,None]&(l>90),n,np.where(m[...,None],np.minimum(c,c[...,1:2]*1.05),c))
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
RIMS=.30;RIMH=.20   # the baskets: how far down the middle of their opening is, and half of how high it is
CUT=dict(upper=(247,1195,92),thigh=(1590,1140,100))
W=2048;items=[]
for n,(s,b,k,j) in L.items():
    c,t=sh[s];c=c[b[1]:b[3],b[0]:b[2]];t=t[b[1]:b[3],b[0]:b[2]]
    if n in CUT: cx,cy,r=CUT[n];t=round_end(t,cx-b[0],cy-b[1],r)
    if n in('upper','fore'): c=clear(c,t)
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
    c,t,p=pose.piece(n);items[:]=[i for i in items if i[0]!=n];OFF[n]=p;add(n,clear(c,t),t,P,{})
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
# ---- what the other two stands sell, and what it lies in. Each piece is found by itself: row after row, from left to right
def pieces(name):
    c,t=key(np.asarray(pic(name)).astype(np.float32));l,_=ni.label(ni.binary_dilation(t>.3,iterations=3));o=[]
    for i,b in enumerate(ni.find_objects(l),1):
        if (l[b]==i).sum()<4000: continue
        m=np.where(l[b]==i,t[b],0);ys,xs=np.nonzero(m>.3);q=(slice(ys.min(),ys.max()+1),slice(xs.min(),xs.max()+1));o.append((b[0].start+ys.min(),b[1].start+xs.min(),c[b][q],m[q]))
    mid=np.mean([y+t_.shape[0]/2 for y,_,_,t_ in o]);return sorted((q for q in o if q[0]+q[3].shape[0]/2<mid),key=lambda q:q[1])+sorted((q for q in o if q[0]+q[3].shape[0]/2>=mid),key=lambda q:q[1])
def alike(names,got,deep,px):
    """Pieces of one kind are as wide and lie in boxes that are as large: 240 points are 1. `deep`: from their middle down to their foot"""
    k=[240/t.shape[1] for _,_,_,t in got];h=max(t.shape[0]*q for (_,_,_,t),q in zip(got,k))+8;W_,H_=256,round(h)
    for n,(_,_,c,t),q in zip(names,got,k):
        w_,h_=240,round(t.shape[0]*q);C=np.zeros((H_*2,W_*2,3),np.float32);A_=np.zeros((H_*2,W_*2),np.float32);im=np.asarray(Image.fromarray(c.clip(0,255).astype(np.uint8)).resize((w_*2,h_*2),Image.LANCZOS)).astype(np.float32);al=np.asarray(Image.fromarray((t*255).astype(np.uint8)).resize((w_*2,h_*2),Image.LANCZOS)).astype(np.float32)/255
        y_,x_=(H_-4-h_)*2,16;C[y_:y_+h_*2,x_:x_+w_*2]=im;A_[y_:y_+h_*2,x_:x_+w_*2]=al;add(n,C,A_,px/480,dict(mid=(W_,(H_-4-deep*240)*2)))
        items[-1]=(n,items[-1][1],(0,0,W_,H_),px/240,dict(mid=(W_/2,H_-4-deep*240)))
B_=pieces('fruit-c');alike([f'berry{i}' for i in range(6)]+['dipped'],pieces('fruit-a')[:6]+[B_[4]],.58,150)
for i in range(3):   # the baskets, and their front edges before what lies in them
    _,_,c,t=B_[i];h,w=t.shape;k=360/w;add(f'punnet{i}',c,t,k,{});cut=round(h*RIMS);y,x=np.mgrid[:h,:w];edge=h*RIMS+h*RIMH*np.sqrt(np.clip(1-((x-w/2)/(w/2*.96))**2,0,1));m=t*np.clip((y-edge)/2+.5,0,1);add(f'punnetFront{i}',c[cut:],m[cut:],k,{})
_,_,c,t=B_[3];add('paper',c,t,150/t.shape[1],{})
_,_,c,t=B_[5];add('bowl',c,t,220/t.shape[1],{})
g=pieces('fruit-b');alike([f'orange{i}' for i in range(4)],g[:4],.5,150);alike(['melon0','melon1'],g[4:6],.5,230)
for n,(_,_,c,t),p_ in zip(('orangeHalf','melonHalf'),B_[6:8],(200,300)): add(n,c,t,p_/t.shape[1],{})
# what is in an apple, the leaves that are left of a strawberry, a leaf of an orange, the juice and its straw, and the knife
D_=pieces('fruit-d')
for n,i,p_ in(('appleHalf',0,260),('crown',1,200),('leaf',3,200),('knife',5,420)): _,_,c,t=D_[i];add(n,c,t,p_/t.shape[1],{})
y0,x0,c,t=D_[2];top=505-y0;c=c.copy()
for y in range(top,865-y0):   # without the straw that one sees through it
    m=1964+272-163*(y+y0-520)/350-x0;a,b=int(m-33),int(m+36);k=np.linspace(0,1,b-a)[:,None];c[y,a:b]=c[y,a-5:a].mean(0)*(1-k)+c[y,b:b+14].mean(0)*k
c[top:865-y0]=ni.gaussian_filter(c[top:865-y0],(6,3,0))
# as it lies around the glass: from its left side to its right one in each row
j_=np.zeros((t.shape[0]-top-14,300,3),np.float32)
for y in range(len(j_)):
    q=np.nonzero(t[top+min(y,len(j_)-50)]>.9)[0];k=np.linspace(q[0]+5,q[-1]-5,300)
    for i in range(3): j_[y,:,i]=np.interp(k,np.arange(t.shape[1]),c[top+y,:,i])
add('juice',j_,np.ones(j_.shape[:2],np.float32),.5,{})
import math
a_,b_=np.array([1184+1207.,122]),np.array([1184+1095.,395]);l_=b_-a_;n_=int(np.hypot(*l_));l_/=n_;e_=np.array([l_[1],-l_[0]]);yy,xx=np.mgrid[:n_,-17:18]
q=a_+yy[...,None]*l_+xx[...,None]*e_;sd,_=key(np.asarray(pic('fruit-d')).astype(np.float32));st=np.stack([ni.map_coordinates(sd[...,j],[q[...,1],q[...,0]],order=1) for j in range(3)],-1);add('straw',st,np.ones(st.shape[:2],np.float32),.7,{})
# the corner was painted over a picture of its shapes: where each part of that picture lies is known
Cn=json.load(open('corner.json'));cc,ct=key(np.asarray(pic('corner')).astype(np.float32))
for n,q in Cn.items():
    (x0,y0),(w,h)=q['to'],q['size'];add(n,cc[y0:y0+h,x0:x0+w],ct[y0:y0+h,x0:x0+w],520/w if n=='barrel' else 430/w,{});items[-1]=(*items[-1][:2],(0,0,w/q['k'],h/q['k']),items[-1][3]*q['k'],dict(corner=q['at']))
items.sort(key=lambda q:-q[1].shape[0]);rows=[];out={};pos=[]
for it in items:   # each in the first row that has room for it
    h,w=it[1].shape[:2];q=next((q for q in rows if q[2]+w<=W),None)
    if q is None: q=[sum(p[1]+4 for p in rows),h,0];rows.append(q)
    pos.append((q[2],q[0]));q[2]+=w+4
y,row=rows[-1][:2]
H=y+row;H+=-H%4;T=np.zeros((H,W,4),np.uint8)
for (n,a,b,k,j),(x,y) in zip(items,pos):
    h,w=a.shape[:2];T[y:y+h,x:x+w]=a;q=lambda p:[round((p[0]-b[0])*k/w,4),round((p[1]-b[1])*k/h,4)]
    out[n]=dict(at=[x/W,y/H,w/W,h/H],size=[b[2]-b[0],b[3]-b[1]],**{a:(p if a=='corner' else q(p)) for a,p in j.items()})
im=Image.fromarray(T);im.save('things.png');json.dump(dict(size=[W,H],parts=out),open('things.json','w'),indent=0);print(W,H)
