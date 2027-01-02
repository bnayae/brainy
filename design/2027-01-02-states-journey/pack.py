# The pictures of the valley and the depths behind them become what the app shows. python pack_states.py LAB OUT
# LAB: where valley.py and post2.py left o-PART-wide.npy and p-PART-wide.png. OUT: packages/world/assets/town/states
import sys,json,gzip,struct,os,pickle
import numpy as np; from PIL import Image; from scipy import ndimage as nd; from scipy.spatial import Delaunay
LAB,OUT=sys.argv[1:3]; ONLY=sys.argv[3:]; os.makedirs(OUT,exist_ok=True); CJ=json.load(open('/home/user/work/val/cam.json')); cx,WZ=CJ['cx'],CJ['WZ']
DOWN=.10   # the stones of the ledge come up to the ground that one walks on
o,t,fov=[np.array(q,float) if i<2 else q for i,q in enumerate(CJ['cam'])]
load=lambda p:np.load(f'{LAB}/o-{p}-wide.npy',mmap_mode='r')
dist={p:np.array(load(p)[...,6]) for p in ('snow','bare','flood','wall','ledge')}; H,W=dist['bare'].shape
# What stands near is painted larger, so that it is as sharp as the phone: its own size for the picture, and the common one for the shape.
FINE={p:dist[p] for p in ('wall','ledge')}
for p in FINE: h,w=FINE[p].shape; dist[p]=FINE[p][((np.arange(H)+.5)*h/H).astype(int)][:,((np.arange(W)+.5)*w/W).astype(int)]
f=t-o; f/=np.linalg.norm(f); r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,f); F=H/2/np.tan(np.radians(fov)/2)
def world(px,py,d):
    v=(px+.5-W/2)[:,None]/F*r-(py+.5-H/2)[:,None]/F*u+f; return o+v/np.linalg.norm(v,axis=1,keepdims=True)*d[:,None]-[0,DOWN,0]
S=H/864
def points(z,m,n,seed=1,rim=None):
    H,W=z.shape
    """Where the land bends one needs many points, and on both sides of every edge."""
    g=np.random.default_rng(seed); q=1/np.where(m,z,np.nan); q=np.where(np.isfinite(q),q,0); s=nd.gaussian_filter(q,1.5*S); k=np.abs(nd.gaussian_laplace(q,2.0*S))/np.maximum(s,1e-4); k=np.clip(k,0,.02/S/S)**.6; k=k/k[m].mean()+.12
    a=np.hypot(*np.gradient(np.log(np.where(m,z,1e9)))); edge=(a>.035)&m; p=(k*m).ravel(); p/=p.sum(); i=g.choice(p.size,int(n*.72),False,p); P=[np.c_[i%W,i//W]]
    for side in (1,-1):
        e=np.argwhere(edge&(side*(z-nd.uniform_filter(np.where(m,z,z[m].max()),int(5*S)))>0)); e=e[g.permutation(len(e))[:int(n*.14)]]; P.append(e[:,::-1])
    yy,xx=np.mgrid[0:H:int(48*S),0:W:int(48*S)]; P.append(np.c_[xx.ravel(),yy.ravel()][m[yy.ravel(),xx.ravel()]])
    if m.all(): b=np.linspace(0,1,70); P+=[np.c_[b*(W-1),0*b],np.c_[b*(W-1),0*b+H-1],np.c_[0*b,b*(H-1)],np.c_[0*b+W-1,b*(H-1)]]
    else:
        e=np.argwhere(m&~nd.binary_erosion(m)); P.append(e[g.permutation(len(e))[:n//3]][:,::-1])
    return np.unique(np.concatenate(P).astype(int),axis=0)
parts=[]
def add(name,sheet,V,I): V=np.asarray(V,float); I=np.asarray(I).reshape(-1); parts.append(dict(name=name,sheet=sheet,V=V,I=I,U=np.zeros((len(V),2)))); print(name,len(V),'points',len(I)//3,'triangles')
def layer(name,sheet,z,m,n,tear=None,pad=0,more=None):
    if not m.all():   # a little wider than what was painted: the picture itself cuts the edge
        i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); z=z[i[0],i[1]]; m=nd.binary_dilation(m,iterations=int(3*S)+3)
    P=points(z,m,n) if more is None else np.unique(np.concatenate([points(z,m,n),more]),axis=0); T=Delaunay(P).simplices; c=P[T].mean(1).astype(int); keep=m[c[:,1],c[:,0]]; T=T[keep]; d=z[P[:,1],P[:,0]]
    a=P[T]; k=(a[:,1,0]-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,1,1]-a[:,0,1])*(a[:,2,0]-a[:,0,0]); T=np.where((k>0)[:,None],T[:,::-1],T)
    if tear: q=d[T]; T=T[q.max(1)/q.min(1)<tear]
    used=np.unique(T); at=np.full(len(P),-1); at[used]=np.arange(len(used)); add(name,sheet,world(P[used,0].astype(float)-pad,P[used,1].astype(float)-pad,d[used]),at[T])
z=dist['bare']; z=np.where(z<=0,200,z); PAD=int(.16*W); zp=np.pad(z,PAD,'reflect')   # beyond its edges the picture goes on as in a mirror, for a very wide screen
yy,xx=np.mgrid[0:H,0:W]; Pz=world(xx.ravel().astype(float),yy.ravel().astype(float),z.ravel()).reshape(H,W,3); by=np.argwhere((np.abs(Pz[...,2]-WZ)<.75)&(np.abs(Pz[...,1]+1.2)<3)); by=by[np.random.default_rng(8).permutation(len(by))[:1600]][:,::-1]+PAD
layer('far','bare',zp,np.ones_like(zp,bool),9000,pad=PAD,more=by)
# the flood in front of the gap: nearer than the dry land, and not the lake behind
zf=dist['flood']; yy,xx=np.mgrid[0:H,0:W]; Pf=world(xx.ravel().astype(float),yy.ravel().astype(float),zf.ravel()).reshape(H,W,3); mf=(zf>0)&(zf<z*.9985)&(Pf[...,2]>WZ-.9)&(Pf[...,1]<1.2)&(Pf[...,1]>-5); lab,n=nd.label(mf); mf=lab==1+np.argmax(nd.sum(mf,lab,range(1,n+1))); mf=nd.binary_closing(mf,iterations=3); layer('flood','flood',np.where(mf,zf,1e9),mf&(zf>0),2200)
ml=nd.binary_erosion(dist['ledge']>0,iterations=3); layer('ledge','ledge',np.where(ml,dist['ledge'],1e9),ml,4300,1.6)   # where an edge is painted half of a point is air, and so its depth isn't true
# the stones of the wall, each a block with soft edges, that wears the picture as it stood when it was painted
B=pickle.load(open('/home/user/work/val/blocks.pkl','rb')); s=1-.13
def blocky(c,sz,rz):
    sz=(sz[0]+.035,.445,sz[2]) if sz[2]>.9 else sz
    h=np.array(sz)/2; b=min(h)*.16; V=[];I=[];N=[]; cs,sn=np.cos(np.radians(rz)),np.sin(np.radians(rz))
    for ax,sg in ((2,1),(1,1),(0,1),(0,-1),(1,-1),(2,-1)):
        a1,a2=[i for i in range(3) if i!=ax]; k=len(V)
        for p,q in ((-1,-1),(1,-1),(1,1),(-1,1)): v=np.zeros(3); v[ax]=sg*h[ax]; v[a1]=p*(h[a1]-b); v[a2]=q*(h[a2]-b); V.append(v); N.append((ax,sg))
        I+=[[k,k+1,k+2],[k,k+2,k+3]] if (sg>0)!=(ax==1) else [[k,k+2,k+1],[k,k+3,k+2]]
    V=np.array(V); face=np.repeat(np.arange(6),4); find=lambda fc,p:int(np.argmin(np.where(face==fc,np.abs(V-p).sum(1),9)))
    F=[(2,1),(1,1),(0,1),(0,-1),(1,-1),(2,-1)]
    for i in range(6):
        for j in range(i+1,6):
            (a,sa),(c_,sc)=F[i],F[j]
            if a==c_: continue
            e=3-a-c_; p=np.zeros(3); p[a]=sa*h[a]; p[c_]=sc*h[c_]; q=[]
            for w in (-1,1): g=p.copy(); g[e]=w*(h[e]-b); g1=g.copy(); g1[c_]-=sc*b; g2=g.copy(); g2[a]-=sa*b; q.append((find(i,g1),find(j,g2)))
            t=[[q[0][0],q[0][1],q[1][1]],[q[0][0],q[1][1],q[1][0]]]; m=V[t[0]]; nn=np.cross(m[1]-m[0],m[2]-m[0]); out=np.zeros(3); out[a]=sa; out[c_]=sc; I+=t if nn@out>0 else [x[::-1] for x in t]
    for sx in (-1,1):
        for sy in (-1,1):
            for sz_ in (-1,1):
                g=np.array([sx,sy,sz_])*h; q=[find(F.index((a,int(np.sign(g[a])))),np.where(np.arange(3)==a,g,g-np.sign(g)*b)) for a in range(3)]; m=V[q]; nn=np.cross(m[1]-m[0],m[2]-m[0]); I.append(q if nn@g>0 else q[::-1])
    # what was never seen from the front wears the front
    R=V.copy(); R[:,2]=np.where(np.array([a==1 and sg>0 for a,sg in N]),R[:,2],h[2]); sd=np.array([a==0 for a,sg in N]); R[sd,0]=np.clip(V[sd,2],-h[0]+b,h[0]-b)*.9; lo=np.array([a==1 and sg<0 for a,sg in N]); R[lo,1]=np.clip(V[lo,2],-h[1]+b,h[1]-b)*.9
    turn=lambda Q:np.c_[Q[:,0]*cs-Q[:,1]*sn,Q[:,0]*sn+Q[:,1]*cs,Q[:,2]]+np.array(c)-[0,DOWN,0]
    return turn(V),turn(R),np.array(I)
def cube(c,sz):
    """A small one, with sharp corners."""
    q=np.array([[x,y,z] for x in(-1,1) for y in(-1,1) for z in(-1,1)],float); V=q*np.array(sz)/2+rng.normal(0,.012,(8,3)); F=np.array([[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]])
    return V+np.array(c)-[0,DOWN,0],V*[1,1,0]+np.array(c)+[0,-DOWN,.5],F
hole=lambda x,y:np.hypot((x-cx)/1.95,(y-.1)/3.1); rng=np.random.default_rng(5); W_=dict(stays=([],[],[],[]),breaks=([],[],[],[]))
def put(c,sz,rz,breaks,rough=0.):
    V,R,I=cube(c,sz) if max(sz)<.18 else blocky(c,sz,rz); w=W_['breaks' if breaks else 'stays']; k=sum(map(len,w[0]))
    if rough and len(V)>8: V=V+rng.normal(0,rough,V.shape)
    w[0].append(V); w[1].append(R); w[2].append(I+k); w[3].append(np.tile(np.array(c)-[0,DOWN,0],(len(V),1)))
def broken(c,sz):
    """A stone of the gap falls into pieces, and no two of them are alike."""
    a=rng.uniform(.36,.64); b=rng.uniform(.38,.62); x0=c[0]-sz[0]/2; z0=c[2]-sz[2]/2
    for xa,xb in ((0,a),(a,1)):
        for za,zb in ((0,b),(b,1)):
            e=.5 if rng.random()<.35 else 1
            for ya,yb in (((0,e),(e,1)) if e<1 else ((0,1),)): yield (x0+sz[0]*(xa+xb)/2,c[1]-sz[1]/2+sz[1]*(ya+yb)/2,z0+sz[2]*(za+zb)/2),(sz[0]*(xb-xa),sz[1]*(yb-ya),sz[2]*(zb-za))
for c,sz,rz in B:
    if hole(c[0],c[1])<1+.13*rng.normal():
        for p,q in broken(c,sz): put(p,q,0,True,.012)
        for _ in range(3): put((c[0]+rng.uniform(-.4,.4)*sz[0],c[1]+rng.uniform(-.3,.3)*sz[1],c[2]+rng.uniform(-.2,.4)),tuple(rng.uniform(.06,.17,3)),0,True,.014)
    else: put(c,sz,rz,False)
for k,(V,R,I,C) in W_.items():
    add(k,'wall',np.concatenate(V),np.concatenate(I)); add(k+'-was','wall',np.concatenate(R),np.zeros(3)); add(k+'-of','wall',np.concatenate(C),np.zeros(3))
def write(path,head,parts):
    slots,listed={},[]
    for i,p in enumerate(parts):
        lo,hi=p['V'].min(0),p['V'].max(0); st=np.where(hi>lo,(hi-lo)/65535,1); slots[f'P{i}']=np.round((p['V']-lo)/st).astype('<u2').ravel(); slots[f'U{i}']=np.zeros(0,'<u2'); slots[f'S{i}']=np.full(len(p['V']),255,'uint8'); slots[f'I{i}']=p['I'].astype('<u2').ravel(); assert len(p['V'])<65536
        listed.append(dict(name=p['name'],sheet=p['sheet'],spots=[[0,0,0,0]],live=True,at=[lo.tolist(),st.tolist()],on=[[0,0],[1,1]]))
    head,at={'place':{**head,'parts':listed}},0
    for k,v in slots.items(): head[k]={'at':at,'type':v.dtype.name,'size':[len(v)]}; at+=-(-v.nbytes//4)*4
    text=json.dumps(head,separators=(',',':'),ensure_ascii=False).encode(); text+=b' '*(-len(text)%4); body=b''.join(v.tobytes()+b'\0'*(-v.nbytes%4) for v in slots.values()); open(path,'wb').write(gzip.compress(struct.pack('<I',len(text))+text+body,9,mtime=0))
# the pictures
def calm(a,p,K_):
    """The snow far away lies in large clean shapes: small dents go, and the edge of every shade stays as sharp as it was."""
    if p.split('-')[0] not in ('snow','bare'): return a
    o=load(p); d=np.array(o[...,6]); al=np.array(o[...,7:10]); far=(d>21)&(d<84)&(al.min(-1)>.45); far=nd.gaussian_filter(nd.binary_erosion(far,iterations=int(2*S*K_)).astype('f4'),1.5*S*K_)
    h,w=d.shape; k=K_*2; lo=np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).resize((w//k,h//k),Image.BOX)).astype('f4')/255
    lo=np.stack([nd.median_filter(lo[...,c],15 if p[0]=='s' else 11) for c in range(3)],-1); m=np.stack([np.asarray(Image.fromarray(lo[...,c]).resize((w,h),Image.BICUBIC)) for c in range(3)],-1)
    yy_,xx_=np.mgrid[0:h,0:w]; qx,qy=(.30+.42*xx_/w,.02+.56*yy_/h) if K_==2 else (xx_/w,yy_/h); jet=np.clip(1.25-np.hypot((qx-.508)/.048,(qy-.37)/.17),0,.25)*4; far=far*(1-jet)   # the frozen stream keeps its own lines
    ld=np.log(np.maximum(d,1)); jump=nd.grey_dilation(ld,size=(3,3))-nd.grey_erosion(ld,size=(3,3)); far=far*(1-nd.gaussian_filter(nd.binary_dilation(jump>.06,iterations=int(1.5*S*K_)).astype('f4'),.6*S*K_))   # a ridge keeps its line
    t=np.clip((.36-np.abs(nd.gaussian_filter(a.mean(-1),1.2*K_)-m.mean(-1)))/.08,0,1)*far; return a*(1-t[...,None])+m*t[...,None]
def im(p):
    """Without the dots of ink that single points of the land leave."""
    K_=2 if p.endswith('-core') else 1
    a=np.asarray(Image.open(LAB+'/p-'+p.replace('-core','')+('-core' if K_==2 else '')+'-wide.png').convert('RGB')).astype('f4')/255; l=a.mean(-1); k=int(4*S*K_)|1; md=nd.median_filter(l,k); bad=nd.binary_dilation((md-l>.10)&(nd.uniform_filter((md-l>.10).astype('f4'),k*2+1)<.12),iterations=1)
    i=nd.distance_transform_edt(bad,return_distances=False,return_indices=True); return calm(a[i[0],i[1]],p,K_)
import functools; im=functools.lru_cache(None)(im)
def spread(a,m,n=8):
    """What lies beside a thing gets its colour, so that no edge of it shows the sky it was painted on."""
    m=nd.binary_erosion(m,iterations=max(1,int(S))); i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); return a[i[0],i[1]]
def img(a,f,q,size=None,sub='4:2:0'):
    if ONLY and f not in ONLY: return
    i=Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8')); i=i.resize(size,Image.LANCZOS) if size else i; i.save(f'{OUT}/{f}.avif',quality=q,subsampling=sub,speed=4); print(f,i.size,os.path.getsize(f'{OUT}/{f}.avif')//1000,'KB')
def grout(a,d):
    """Between the stones of the wall is a line of ink, as in the drawing that was approved."""
    from PIL import ImageDraw
    h,w=d.shape; k=h/H; f2=F*k; m=Image.new('L',(w*2,h*2),0); dr=ImageDraw.Draw(m)
    for c,sz,rz in B:
        cs,sn=np.cos(np.radians(rz)),np.sin(np.radians(rz)); q=[]
        for x,y in ((-1,-1),(1,-1),(1,1),(-1,1)):
            px,py=x*(sz[0]/2-.016),y*(sz[1]/2-.016); v=np.array([c[0]+px*cs-py*sn,c[1]+px*sn+py*cs,c[2]+.5])-o; zz=v@f; q.append(((w/2+v@r/zz*f2)*2,(h/2-v@u/zz*f2)*2))
        dr.polygon(q,fill=255)
    m=np.asarray(m.resize((w,h),Image.LANCZOS)).astype('f4')/255; n=nd.gaussian_filter(np.random.default_rng(4).standard_normal((h,w)),3*k); n/=n.std(); ink=np.clip(nd.gaussian_filter(1-m,.55*k)*(1.15+.22*n),0,1)*(d>0); soft=nd.gaussian_filter(1-m,3.2*k)*(d>0)
    a=a*(1-.34*np.clip(soft*1.6,0,1))[...,None]; return a*(1-.88*ink[...,None])+np.array([.12,.085,.16])*.88*ink[...,None]
def cut(name,m,q):
    global S
    if name in FINE: m=FINE[name]>0
    h,w=m.shape; was=S; S=h/864; ys,xs=np.where(m); pad=int(6*S); y0,y1,x0,x1=max(0,ys.min()-pad),min(h,ys.max()+pad),max(0,xs.min()-pad),min(w,xs.max()+pad); b_=[round(float(v),5) for v in (x0/w,1-y1/h,(x1-x0)/w,(y1-y0)/h)]
    if not ONLY or name in ONLY:
        a=spread(im(name),m); a=grout(a,FINE[name]) if name=='wall' else a; al=np.clip(nd.gaussian_filter(m.astype('f4'),.5*S)*1.0,0,1); side=max(x1-x0,y1-y0); k=min(1,2048/side); img(np.concatenate([a,al[...,None]],-1)[y0:y1,x0:x1],name,q,(round((x1-x0)*k),round((y1-y0)*k)),'4:4:4')
    S=was; return b_
box={}
box['wall']=cut('wall',dist['wall']>0,60); box['ledge']=cut('ledge',ml,60); box['flood']=cut('flood',mf|((Pf[...,1]>.6)&(Pf[...,1]<1.1)&(zf<z*.9985)&(zf>0)),58)
for k in ('snow','bare'):
    if not ONLY or k in ONLY: img(im(k),k,56)
    if not ONLY or k+'-core' in ONLY: img(im(k+'-core'),k+'-core',56)   # the middle, twice as large
box['core']=[.30,1-.58,.42,.56]
# when it melts: first where it is thin and on the sunny side, and last high up the mountain. Green: where snow lies. Blue: the open sky.
Pz=world(xx.ravel().astype(float),yy.ravel().astype(float),z.ravel()).reshape(H,W,3); diff=np.abs(im('snow')-im('bare')).mean(-1); g=np.random.default_rng(3)
def nz(s): a=nd.gaussian_filter(g.standard_normal((H//4+1,W//4+1)),s); a=(a-a.mean())/a.std(); return nd.zoom(a,4,order=1)[:H,:W]
# The rocks come out first, each as a whole, and what is snow in both stays longest.
al_=np.array(load('bare')[...,7:10]).mean(-1); rock=nd.gaussian_filter(nd.binary_dilation(nd.binary_opening((al_<.40)&(z>20)&(z<80),iterations=2),iterations=int(5*S)).astype('f4'),4*S)
T=.58+.07*nz(16)+.07*nz(30)-.50*np.clip(rock*1.5,0,1)+.14*np.clip((-Pz[...,2]-6)/30,0,1); STRIP=(z>80)&nd.binary_dilation(nd.binary_closing((z>80)&(dist['snow']<80)&(dist['snow']>0),iterations=int(5*S)),iterations=1); T=np.where((z>80)&~STRIP,1,np.clip(T,.10,.88)); sn=im('snow'); cov=np.clip((nd.gaussian_filter(sn.min(-1)/np.maximum(sn.max(-1),.01),1.5*S)-.62)/.12,0,1)*np.clip((nd.gaussian_filter(sn.max(-1),1.5*S)-.32)/.15,0,1)*(dist['snow']<80)
sky=np.asarray(Image.open(f'{LAB}/sky.png').convert('L').resize((W,H))).astype('f4')/255 if os.path.exists(f'{LAB}/sky.png') else 0*T
# Blue, from the land to the sky: 0 the land, .3 where the snow stood higher than it and the mountain behind comes out, .6 that mountain, 1 the sky.
sky=np.where(z>80,np.where(STRIP,.3,.6+.4*sky),0); cov=np.where(z>80,0,cov); T=np.where(z>80,.45,T)
img(np.stack([T,cov,sky],-1),'melt',60,(W//3,H//3),'4:4:4')
w=Image.open(f'{LAB}/p-wheel-wide.png').convert('RGB'); a=np.asarray(w).astype('f4')/255; d=np.array(load('wheel')[...,6]); m=d>0; S0=S; S=w.width/768; img(np.concatenate([spread(a,m),nd.gaussian_filter(m.astype('f4'),.5*S)[...,None]],-1),'wheel',66,(1024,1024),'4:4:4'); S=S0
b=Image.open(f'{LAB}/../../brainy/packages/world/assets/town/globe-norway/ground.webp').size
v=lambda a:[round(float(q),5) for q in a]
head=dict(pictures=['snow','bare','snow-core','bare-core','melt','flood','wall','ledge','wheel'],boxes={},cards=[],numbers=[],cables=[],lamps=[],lights=[],floor=dict(side=2,map='ledge',dry=True,paint='vec3 c=vec3(0.);discard;'),
 mood=dict(day=True,mist=[.75,.85,.95],shade=[1.1,1.1,1.1],dark=[.62,.6,.68],warm=[1,1,1],top=[.1,.3,.7]),start=[.42,-2.5,0],
 walk=dict(room=[-3.25,1.05,-2.55,3.0],posts=[],boxes=[],solids=[]),gates=[dict(to='square',x=0,z=40,turn=3.14159,stops=dict(boxes=[],solids=[]))],hole=dict(middle=1,reach=[1]),
 valley=dict(eye=v(o-[0,DOWN,0]),to=v(t-[0,DOWN,0]),fov=fov,aspect=W/H,box=box,gap=[round(cx,3),WZ],full=.95-DOWN,bed=-3.6-DOWN))
write(f'{OUT}/place.bin',head,parts); print('place.bin',os.path.getsize(f'{OUT}/place.bin')//1000,'KB')
