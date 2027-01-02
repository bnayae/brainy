"""One monkey of all its parts: smooth normals, tufts of hair, bones, a place for each part in one picture, and that picture. Writes monkey.{png,bin}"""
import numpy as np,xatlas,json,struct,gzip,sys
from PIL import Image
from scipy import ndimage as ni
from scipy.spatial import cKDTree
from shape import U,CX,PEL,K,HX,PX,TOPB,TOPH,Y,HY,WR,AN,HAND0,ss
d=np.load('mk.npz'); rng=np.random.default_rng(4)
def norms(p,t,it=3):
    n=np.zeros_like(p); f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for i in range(3): np.add.at(n,t[:,i],f)
    n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-15
    for _ in range(it):
        m=n.copy()
        for a,b in((0,1),(1,2),(2,0)): np.add.at(m,t[:,a],n[t[:,b]]); np.add.at(m,t[:,b],n[t[:,a]])
        n=m/(np.linalg.norm(m,axis=1,keepdims=True)+1e-15)
    return n
def from_full(p,t,P,T_,it):
    N=norms(P,T_,it); own=norms(p,t,1); _,i=cKDTree(P).query(p,k=6); w=np.einsum('ij,ikj->ik',own,N[i]); j=w.argmax(1); return N[i[np.arange(len(p)),j]]
part={}
for k,it in(('body',14),('hand',3),('head',9)): part[k]=(d[k+'p'],d[k+'t'],from_full(d[k+'p'],d[k+'t'],d[k.capitalize()+'p'],d[k.capitalize()+'t'],it))
part['tail']=(d['tailp'],d['tailt'],norms(d['tailp'],d['tailt'],1))
# ---- the bones, where each begins
J=dict(pelvis=(0,.06,0),spine=(0,.18,0),chest=(0,.34,0),head=(0,.572,-.012),jaw=(0,.60,.05))
for e,s in(('L',1),('R',-1)):
    J['arm'+e]=(s*.145,.512,0);J['fore'+e]=(s*.326,.487,0);J['hand'+e]=(s*.4716,.520,0);J['fing'+e]=(s*.545,.502,0);J['tips'+e]=(s*.588,.500,0);J['thumb'+e]=(s*.512,.530,0)
    J['leg'+e]=(s*.080,.035,-.005);J['shin'+e]=(s*.116,-.179,0);J['foot'+e]=(s*.109,-.438,0);J['toes'+e]=(s*.109,-.475,.062)
for i in range(8): J[f'tail{i}']=(0,.075,-.10-.1*i)
NAMES=list(J); ID={n:i for i,n in enumerate(NAMES)}
def cap(p,a,b,r0,r1):
    a=np.array(a,float);b=np.array(b,float);v=b-a;h=np.clip(((p-a)@v)/(v@v),0,1);return np.linalg.norm(p-a-h[:,None]*v,axis=1)-(r0+(r1-r0)*h)
def soft(p,fs,k):
    D=np.stack([f for _,f in fs],1);W=np.exp(-(D-D.min(1,keepdims=True))/k);W[W<.03]=0;ix=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,ix,1);w/=w.sum(1,keepdims=True);I=np.array([ID[b] for b,_ in fs])[ix];z=4-I.shape[1]
    return np.pad(I,((0,0),(0,max(0,z)))),np.pad(w,((0,0),(0,max(0,z))))
def w_body(p):
    f=[('pelvis',cap(p,(0,.02,0),(0,.10,0),.11,.115)),('spine',cap(p,(0,.16,0),(0,.28,0),.115,.115)),('chest',cap(p,(0,.33,0),(0,.48,0),.125,.11)),('head',cap(p,(0,.60,0),(0,.64,0),.06,.06))]
    for e,s in(('L',1),('R',-1)):
        f+=[('arm'+e,cap(p,(s*.165,.51,0),J['fore'+e],.055,.045)),('fore'+e,cap(p,J['fore'+e],J['hand'+e],.045,.035)),('leg'+e,cap(p,(s*.088,-.02,0),J['shin'+e],.07,.055)),('shin'+e,cap(p,J['shin'+e],J['foot'+e],.055,.035))]
    return soft(p,f,.016)
def one(p,n): return np.tile([ID[n],0,0,0],(len(p),1)),np.tile([1.,0,0,0],(len(p),1))
def w_hand(p,e):
    u=np.abs(p[:,0]);a=ss(.530,.560,u);b=ss(.576,.600,u);th=ss(.532,.548,p[:,1])*ss(.487,.503,u)
    a=a*(1-th);b=b*(1-th); return np.tile([ID['hand'+e],ID['fing'+e],ID['tips'+e],ID['thumb'+e]],(len(p),1)),np.stack([(1-a)*(1-th),a-b*a,a*b,th],1)
def w_foot(p,e):
    a=ss(.045,.080,p[:,2]); return np.tile([ID['foot'+e],ID['toes'+e],0,0],(len(p),1)),np.stack([1-a,a,a*0,a*0],1)
def w_head(p):
    r=TOPH+(PEL-U*p[:,1]-TOPB)*K; j=ss(880,985,r)*ss(.090,.060,np.abs(p[:,0]))*ss(.03,.085,p[:,2]); return np.tile([ID['head'],ID['jaw'],0,0],(len(p),1)),np.stack([1-j,j,j*0,j*0],1)
def w_tail(p):
    s=(-.10-p[:,2])/.1; i=np.clip(np.floor(s-.5),-1,6).astype(int); f=ss(0,1,np.clip(s-.5-i,0,1)); a=np.clip(i,0,7); return np.stack([a+ID['tail0'],i+1+ID['tail0'],a*0,a*0],1),np.stack([1-f,f,f*0,f*0],1)
# ---- pictures, grown over their own line, so that it isn't on the shape
def img(n): return np.asarray(Image.open(n+'.webp').convert('RGB')).astype(np.float32)
def msk(n): return np.asarray(Image.open(n+'-m.png'))>127
def grown(a,m,by):
    dist,ix=ni.distance_transform_edt(m,return_distances=True),None
    far=dist<by; i=ni.distance_transform_edt(far,return_distances=False,return_indices=True); return a[i[0],i[1]]
BI,BM,HI,HM,FI,FM=img('body'),msk('body'),img('head'),msk('head'),img('faces'),msk('faces')
front=grown(BI[:,:1360],BM[:,:1360],10); back=grown(BI[:,1360:],BM[:,1360:],10)
# the cut tail is painted over with the hair beside it
def patch(a,box,src,feather=14):
    x0,y0,x1,y1=box; h,w=y1-y0,x1-x0; p=a[src[1]:src[1]+h,src[0]:src[0]+w].copy(); yy,xx=np.mgrid[:h,:w]; k=np.clip(np.minimum(np.minimum(xx,w-1-xx),np.minimum(yy,h-1-yy))/feather,0,1)[...,None]; a[y0:y1,x0:x1]=a[y0:y1,x0:x1]*(1-k)+p*k
BX=1996-1360  # its middle from the back
patch(back,(BX-62,812,BX+62,962),(BX-62,655))
hf=grown(HI[:,:960],HM[:,:960],9); hs=grown(HI[:,960:1800],HM[:,960:1800],9); hb=grown(HI[:,1800:],HM[:,1800:],9)
hbx=(1830+2616)/2-1800
# the ear of the profile goes, because there is a real one: light hair before it, and dark hair behind it
def unear(a):
    a=a.copy(); src=a.copy(); x0,x1,xm=470,684,590; yy,xx=np.mgrid[500:830,x0:x1]
    jag=14*np.sin(yy*.16)+9*np.sin(yy*.41+1); l=src[yy,np.clip(x0-8-np.abs((xx-x0)%180-90),0,839)]; r=src[yy,np.clip(x1+6+np.abs((xx-x1)%70-35)*.6,0,839).astype(int)]
    k=np.clip((xx-xm+(yy-660)*.05-jag)/7+.5,0,1)[...,None]; new=l*(1-k)+r*k; e=np.clip(np.minimum(np.minimum(xx-x0,x1-1-xx)/10,np.minimum(yy-500,829-yy)/16),0,1)[...,None]; a[500:830,x0:x1]=src[500:830,x0:x1]*(1-e)+new*e; return a
hs=unear(hs)
def sample(a,x,y):
    return np.stack([ni.map_coordinates(a[...,c],[np.clip(y,0,a.shape[0]-1),np.clip(x,0,a.shape[1]-1)],order=1) for c in range(3)],-1)
import shape as Z
_mb=cKDTree(np.r_[Z.pb,Z.ph]); _rb=np.r_[Z.rb,Z.rh]
def around(p,n):
    """Where it is in the drawing when that is laid around it, and not pressed on it: no streaks along the sides."""
    _,i=_mb.query(p[:,:2]); r=_rb[i]; s=np.linalg.norm(n[:,:2],axis=1); a=np.arcsin(np.clip(s,0,1))/(np.pi/2); by=r*np.clip(s-.80*a,0,1); return p[:,:2]-n[:,:2]/(s[:,None]+1e-9)*by[:,None]
def paint_body(p,n):
    p=np.column_stack([around(p,n),p[:,2]])
    y=PEL-p[:,1]*U; f=sample(front,CX+p[:,0]*U,y); b=sample(back,BX-p[:,0]*U,y); k=ss(-.30,.42,n[:,2])[:,None]; return b*(1-k)+f*k
def paint_head(p,n):
    y=TOPH+(PEL-U*p[:,1]-TOPB)*K; f=sample(hf,HX+p[:,0]*U*K,y); s=sample(hs,PX-960-p[:,2]*U*K,y); b=sample(hb,hbx-p[:,0]*U*K,y)
    w=np.stack([ss(.28,.6,n[:,2]),ss(.30,.75,np.abs(n[:,0])),ss(.0,.5,-n[:,2])],1)+1e-3; w[:,1]*=1.2; w[np.abs(p[:,0])>.115,1]=0; w/=w.sum(1,keepdims=True); return f*w[:,:1]+s*w[:,1:2]+b*w[:,2:]
dark=back[1120:1300,560:632]  # the hair of a shin
def paint_tail(p,n):
    u=(np.arctan2(p[:,1]-.075,p[:,0])/np.pi+1)*36; v=(-.10-p[:,2])*U*.9; tri=lambda q,m:np.abs((q%(2*m))-m); c=sample(dark,tri(u,70),tri(v,176)); return c*(1+.10*n[:,1:2])
# ---- tufts: thin points of hair that lie on it and come off at their ends
def tufts():
    V=[];N=[];T=[];B=[];W=[];root=[]
    def add(p,n,way,long,wide,wf,home):
        n=n/np.linalg.norm(n); way=way-n*(way@n); way/=np.linalg.norm(way); side=np.cross(n,way); i=len(V); tip=p+way*long+n*long*.33
        pts=[p-side*wide-n*.006,p+side*wide-n*.006,p+n*.006,tip]
        for q in pts: V.append(q); N.append(n); root.append(p if q is not tip else p+way*long*.4)
        for a in((0,1,3),(1,2,3),(2,0,3)):
            f=np.cross(V[i+a[1]]-V[i+a[0]],V[i+a[2]]-V[i+a[0]]); c=(V[i+a[0]]+V[i+a[1]]+V[i+a[2]])/3-(p+way*long*.3); T.append([i+a[0],i+a[1],i+a[2]] if f@c>0 else [i+a[0],i+a[2],i+a[1]])
        ix,w=wf(p[None]); B.extend([ix[0]]*4); W.extend([w[0]]*4); kind.extend([home]*4)
    kind=[]
    P,T_=d['Bodyp'],d['Bodyt']; NN=norms(P,T_,10); tr=cKDTree(P)
    def at(q,away=None):
        _,i=tr.query(q); return P[i],NN[i]
    for s in(-1,1):
        for x,cnt in((.20,3),(.25,3),(.30,4),(.345,4),(.39,4),(.44,5)):
            for a in np.linspace(0,2*np.pi,cnt,endpoint=False)+rng.uniform(0,6): 
                p,n=at(np.array([s*x,.50+.06*np.cos(a),.06*np.sin(a)])); add(p,n,np.array([s*1.,-.35,0]),rng.uniform(.030,.048),.011,w_body,'body')
        for y,cnt in((.0,2),(-.08,4),(-.15,4),(-.22,4),(-.29,4),(-.36,4),(-.415,6)):
            for a in np.linspace(0,2*np.pi,cnt,endpoint=False)+rng.uniform(0,6):
                p,n=at(np.array([s*(.10+.07*np.cos(a)),y,.07*np.sin(a)])); add(p,n,np.array([s*.15,-1,0]),rng.uniform(.030,.050),.012,w_body,'body')
        for y in(.42,.34,.26,.18,.10):
            p,n=at(np.array([s*.16,y,rng.uniform(-.05,.05)])); add(p,n,np.array([s*.3,-1,0]),.045,.013,w_body,'body')
        for x,z in((.10,.03),(.06,.06),(.11,-.04),(.05,-.07)):
            p,n=at(np.array([s*x,.58,z])); add(p,n,np.array([s*1.,.1,z*6]),.045,.014,w_body,'body')
    P,T_=d['Headp'],d['Headt']; NH=norms(P,T_,8); th=cKDTree(P)
    def on(q): _,i=th.query(q); return P[i],NH[i]
    for s in(-1,1):
        # the cheeks, as they are drawn from the front
        for r,x in((840,345),(880,330),(915,300),(950,262),(980,222)):
            for z in(.055,.02,-.02):
                p,n=on(np.array([s*(x/(U*K)),HY(r),z if r<960 else z+.02])); add(p,n,np.array([s*.55*(x/340),-1,-.15]),rng.uniform(.030,.046),.013,w_head,'head')
        for r,x,z in((480,300,.0),(450,280,.03),(410,230,.02),(360,150,.03),(330,80,.02),(315,20,.0),(520,305,-.04),(420,250,-.04)):
            p,n=on(np.array([s*(x/(U*K)),HY(r),z])); add(p,n,np.array([s*.8,.45,-.7]),.032,.012,w_head,'head')
        for r,x in((700,300),(760,300),(820,280),(880,240)):
            p,n=on(np.array([s*(x/(U*K)),HY(r),-.07])); add(p,n,np.array([s*.3,-1,-.2]),.04,.013,w_head,'head')
    for x in(-.05,-.025,0,.025,.05):
        p,n=on(np.array([x,HY(960),-.08])); add(p,n,np.array([x,-1,-.3]),.05,.014,w_head,'head')
    return [np.array(q,float) for q in(V,N)]+[np.array(T),np.array(B),np.array(W,float),np.array(root),np.array(kind)]
# ---- all of them together
P=[];N=[];T=[];I=[];W=[];home=[];src=[];line=[];tone=[];off=0
def put(p,n,t,iw,h,s=None,ln=1.,tn=1.):
    global off
    P.append(p);N.append(n);T.append(t+off);I.append(iw[0]);W.append(iw[1]);home.extend([h]*len(p) if isinstance(h,str) else h);src.append(p if s is None else s);line.append(np.full(len(p),ln));tone.append(np.full(len(p),tn));off+=len(p)
p,t,n=part['body'];put(p,n,t,w_body(p),'body')
p,t,n=part['head'];put(p,n,t,w_head(p),'head')
p,t,n=part['tail'];put(p,n,t,w_tail(p),'tail')
V,NV,TT,BB,WW,RR,KK=tufts(); p,t,n=part['hand'];base=off;put(p,n,t,w_hand(p,'R'),'body',None,.62)
P0=np.concatenate(P);N0=np.concatenate(N);T0=np.concatenate(T);H0=np.array(home);S0=np.concatenate(src)
# the front of the head has its own place, as it is drawn
SW,SH=2048,1024; RS=.66; fx0,fy0,fx1,fy1=96,296,898,1092  # of the drawing of the heads
fw,fh=int((fx1-fx0)*RS),int((fy1-fy0)*RS)
fn=np.cross(P0[T0[:,1]]-P0[T0[:,0]],P0[T0[:,2]]-P0[T0[:,0]]);fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-15
isF=(H0[T0]=='head').all(1)&(fn[:,2]>.30)
rest=T0[~isF]; used=np.unique(rest); mp=-np.ones(len(P0),int);mp[used]=np.arange(len(used))
Q=P0[used].copy(); sc=np.ones(len(used)); sc[H0[used]=='head']=1.25; sc[used>=base]=1.5; sc[H0[used]=='tail']=.62; Q*=sc[:,None]
# what stands in the other pictures: three more faces
tx0,ty0,tx1,ty1=236,530,756,1070; tw,th_=int((tx1-tx0)*RS),int((ty1-ty0)*RS)
RESTW=SW-fw-tw-16
at=xatlas.Atlas();at.add_mesh(Q,mp[rest],N0[used]);co=xatlas.ChartOptions();co.max_iterations=4;co.normal_deviation_weight=1.4;co.max_cost=5.
po=xatlas.PackOptions();po.padding=4;po.bilinear=True;po.bruteForce=True;po.texels_per_unit=float(sys.argv[1]) if len(sys.argv)>1 else 640;po.resolution=0
at.generate(co,po);vm,ix,uv=at[0];print('charts',at.chart_count,'atlas',at.width,at.height,'room',RESTW,SH,'use',at.utilization)
AW,AH=at.width,at.height
# positions in the picture, in points, y down
idx=used[vm]; XY=uv*[AW,AH]
if AH>SH: XY=np.stack([XY[:,1],XY[:,0]],1);AW,AH=AH,AW
ffaces=T0[isF];fu=np.unique(ffaces);fm=-np.ones(len(P0),int);fm[fu]=np.arange(len(fu))
FX=RESTW+8;fxy=np.stack([FX+(HX+P0[fu,0]*U*K-fx0)*RS,(TOPH+(PEL-U*P0[fu,1]-TOPB)*K-fy0)*RS],1)
allv=np.r_[idx,fu];xy=np.r_[XY,fxy];tri=np.r_[np.asarray(ix,int),fm[ffaces]+len(idx)]
pic=np.zeros((SH,SW,3),np.float32);have=np.zeros((SH,SW),bool)
if AW>RESTW or AH>SH: print('TOO BIG');
# painted point by point
def rasters(tr):
    for a,b,c in tr:
        X=xy[[a,b,c]]; x0,y0=np.floor(X.min(0)-1).astype(int);x1,y1=np.ceil(X.max(0)+1).astype(int);x0=max(x0,0);y0=max(y0,0);x1=min(x1,SW-1);y1=min(y1,SH-1)
        gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); A=(X[1,0]-X[0,0])*(X[2,1]-X[0,1])-(X[2,0]-X[0,0])*(X[1,1]-X[0,1])
        if abs(A)<1e-9: continue
        w1=((gx-X[0,0])*(X[2,1]-X[0,1])-(X[2,0]-X[0,0])*(gy-X[0,1]))/A;w2=((X[1,0]-X[0,0])*(gy-X[0,1])-(gx-X[0,0])*(X[1,1]-X[0,1]))/A
        k=(w1>=-.06)&(w2>=-.06)&(w1+w2<=1.06); yield (a,b,c),(gx[k]-.5).astype(int),(gy[k]-.5).astype(int),np.stack([1-w1-w2,w1,w2],-1)[k]
PX_,PY_,PP,PN,PH=[],[],[],[],[]
code=dict(body=0,head=1,tail=2)
for v,x,y,w in rasters(tri[:len(ix)]):
    g=allv[list(v)]; PX_.append(x);PY_.append(y);PP.append(w@S0[g]);PN.append(w@N0[g]);PH.append(np.full(len(x),code[H0[g[0]]]))
X_,Y_,PP,PN,PH=[np.concatenate(q) for q in(PX_,PY_,PP,PN,PH)];PN/=np.linalg.norm(PN,axis=1,keepdims=True)+1e-12
col=np.zeros((len(X_),3))
for c,f in((0,paint_body),(1,paint_head),(2,paint_tail)):
    k=PH==c; col[k]=f(PP[k],PN[k])
pic[Y_,X_]=col;have[Y_,X_]=True
ii=ni.distance_transform_edt(~have[:,:RESTW],return_distances=False,return_indices=True);pic[:,:RESTW]=pic[:,:RESTW][ii[0],ii[1]]
# the whites of the eyes, without what looks out of them
EYES=[(399,669),(596,669)]; ER=(47,33); 
def whites(a):
    a=a.copy(); yy,xx=np.mgrid[:a.shape[0],:a.shape[1]]
    for x,y in EYES:
        q=np.sqrt(((xx-x)/(ER[0]-3))**2+((yy-y)/(ER[1]-2))**2); k=np.clip((1-q)*12,0,1)[...,None]; g=np.clip((yy-y)/ER[1],-1,1)[...,None]
        w=np.array([236,226,214.])*(.90+.10*g)-18*np.clip(-g-.25,0,1); a=a*(1-k)+w*k
    return a
crop=lambda a,x0,y0,x1,y1,w,h:np.asarray(Image.fromarray(np.clip(a[y0:y1,x0:x1],0,255).astype(np.uint8)).resize((w,h),Image.LANCZOS)).astype(np.float32)
# no sharp teeth
def blunt(a):
    a=a.copy()
    for x0,x1 in((412,447),(551,587)):
        b=a[896:922,x0:x1]; b[b.sum(2)>250]=(60,25,21)
    for x0,x1 in((424,462),(530,570)):
        b=a[970:990,x0:x1]; k=b.sum(2)>400; b[k]=b[k]*.35+np.array([70,28,26])*.65
    return a
base_=whites(hf); pic[:fh,FX:FX+fw]=crop(base_,fx0,fy0,fx1,fy1,fw,fh)
tiles=[(FX,0)];TX=FX+fw+8-0
faces=[whites(blunt(FI[:,0:960])),FI[:,864:1824],FI[:,1727:2687]]
for i,a in enumerate(faces): pic[i*(th_+0):i*th_+min(th_,SH-i*th_),TX:TX+tw]=crop(a,tx0,ty0,tx1,ty1,tw,th_)[:SH-i*th_]
print('face',fw,fh,'tile',tw,th_,3*th_,'x',TX+tw)
# a tuft has the colour of the place where it grows
def graze(h):
    k=(H0[allv]==h)&((h!='head')|(np.abs(P0[allv][:,0])<.104)); return cKDTree(P0[allv][k]),np.nonzero(k)[0]
# the other hand, and the feet: the same hand once more
nh=len(part['hand'][0]); is_h=allv>=base; hv=np.nonzero(is_h)[0]; hm=-np.ones(len(allv),int);hm[hv]=np.arange(len(hv)); ht=tri[is_h[tri].all(1)]
AP,AN_,AI,AW_=P0[allv],N0[allv],np.concatenate(I)[allv],np.concatenate(W)[allv];AL,AT=np.concatenate(line)[allv],np.concatenate(tone)[allv]
out=dict(p=[AP],n=[AN_],i=[AI],w=[AW_],l=[AL],t=[AT],xy=[xy]);TR=[tri];o=len(allv)
mir=np.array([-1,1,1.])
def more(p,n,iw,flip,ln,tn):
    global o
    out['p'].append(p);out['n'].append(n);out['i'].append(iw[0]);out['w'].append(iw[1]);out['l'].append(np.full(len(p),ln));out['t'].append(np.full(len(p),tn));out['xy'].append(xy[hv]);q=hm[ht]+o;TR.append(q[:,::-1] if flip else q);o+=len(p)
hp,hn=AP[hv],AN_[hv]; more(hp*mir,hn*mir,w_hand(hp*mir,'L'),True,.62,1.)
q=hp-HAND0; u,v,w=-q[:,0],q[:,1],q[:,2]; S=1.12
fp=np.stack([v*S*1.05,-w*1.5*S-.028-.10*u*(u>0),u*S-.034],1); fn_=np.stack([hn[:,1],-hn[:,2],-hn[:,0]],1)
for e,s in(('R',1),('L',-1)):
    m=np.array([s,1,1.]); a=.18*s; c_,s_=np.cos(a),np.sin(a); R=np.array([[c_,0,-s_],[0,1,0],[s_,0,c_]]); g=(fp*m)@R.T; gn=(fn_*m)@R.T; iw=w_foot(g,e); more(g+np.array(J['foot'+e]),gn,iw,s<0,.62,.80)
txy=np.zeros((len(V),2))
for h in('body','head'):
    tr_,who=graze(h);k=KK==h;_,j=tr_.query(V.reshape(-1,4,3)[:,2].repeat(4,0)[k]);txy[k]=xy[who[j]]
tn_=np.tile([.86,.86,.95,1.12],len(V)//4)
out['p'].append(V);out['n'].append(NV);out['i'].append(BB);out['w'].append(WW);out['l'].append(np.tile([.1,.1,.5,.25],len(V)//4));out['t'].append(tn_);out['xy'].append(txy);TR.append(TT+o);o+=len(V)
p,n,i,w,l,tn,xy_=[np.concatenate(out[k]) for k in('p','n','i','w','l','t','xy')];tri=np.concatenate(TR)
print('points',len(p),'triangles',len(tri))
Image.fromarray(np.clip(pic,0,255).astype(np.uint8)).save('monkey.png')
np.savez('monkey.npz',p=p,n=n,i=i,w=w,l=l,t=tn,uv=xy_/[SW,SH],tri=tri)
meta=dict(names=ID,joints={k:[round(float(x),4) for x in v] for k,v in J.items()},face=[FX/SW,0,fw/SW,fh/SH],
  tile=[TX/SW,0,tw/SW,th_/SH],of=[FX/SW+(tx0-fx0)*RS/SW,(ty0-fy0)*RS/SH],per=[U*K*RS/SW,U*K*RS/SH],
  eyes=[[(FX+(x-fx0)*RS)/SW,(y-fy0)*RS/SH] for x,y in EYES],eye=[ER[0]*RS/SW,ER[1]*RS/SH])
json.dump(meta,open('monkey.json','w'))
