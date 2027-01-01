# A character drawn for light becomes one for a phone: few triangles, one picture, and which of its points glow.
# python bake.py neu|gang TRIANGLES SIZE OUT
import sys,json,types
# The neutrophil looks straight ahead here, and his jets are straight behind him
if sys.argv[1]=='neu':
    src=open('hero.py').read(); a_="F=turned(.42+.06*sw,.02,-.10+.05*np.sin(W*2)); B=Ball((.42,.10+.05*np.sin(W*2),.35),.80,F); tl=nrm(A([-.62,-.16,-.78]))"; assert a_ in src
    src=src.replace(a_,"F=np.eye(3); B=Ball((0,0,0),.80,F); tl=nrm(A([0,-.06,-1.]))"); m=types.ModuleType('hero'); m.__file__='hero.py'; sys.modules['hero']=m; exec(compile(src,'hero.py','exec'),m.__dict__)
import vil,hero,ck2; from vil import *; import fast_simplification as fs, xatlas; from scipy.spatial import cKDTree; from PIL import Image
kind,want,SZ,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
GOT=[]; PART=[0]
def catch(vf,bsdf,col=None,emit=None,n=None,raw=None):
    v,f=vf; b=bsdf.get('b',bsdf); t=b.get('type')
    if t=='dielectric': return
    if emit is not None: c=raw if raw is not None else np.tile(A(emit['value']),(len(v),1)); g=1.
    elif col is not None: c=col; g=0.
    else: bc=b.get('base_color') or b.get('reflectance'); c=np.tile(A(bc['value']),(len(v),1)); g=0.
    GOT.append((A(v,float),A(f),normals(v,f) if n is None else n,A(c,float),g,PART[0],b.get('metallic',0.) or 0.))
for m in (vil,hero): m.put=catch
ol,op=hero.limb,hero.paw
def limb(*a,**k): LIMB[0]+=1; PART[0]=LIMB[0]; r=ol(*a,**k); return r
def paw(*a,**k): r=op(*a,**k); PART[0]=0; return r
LIMB=[0]; hero.limb=limb; hero.paw=paw; vil.FILM=0
if kind=='gang':
    for i,md in enumerate(('boss','giggle','angry')): PART[0]=i+1; vil.bomb(A([i*4.-4,0,0],float),1.,np.eye(3),i+3,2,md,0.,1.,1.,fz={'ang':(.1,1.2),'L':.75} if i==0 else None,lv=7)
else: hero.scene(kind,0.)
# flames and sparks are made while one plays
def gone(x):
    v,f,n,c,g,p,mt=x
    if kind=='neu' and g and np.allclose(c[0],lin('#46d8ff')*3.2): return True
    if kind=='gang' and g and (np.allclose(c[0],lin('#ffd35a')*11.) or np.allclose(c[0],lin('#ffa022')*8.)): SP.append(v.mean(0)); return True
    return False
SP=[]; GOT=[x for x in GOT if not gone(x)]
area=lambda v,f:np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1).sum()*.5
W_=A([area(x[0],x[1])**.62 for x in GOT]); W_/=W_.sum(); LV,LF,LG,LP,LI=[],[],[],[],[]; o=0; HEAVY=[]
for i,x in enumerate(GOT):
    v,f=x[0],x[1]; t=max(12,int(want*W_[i])); 
    u,inv=np.unique(np.round(v,5),axis=0,return_inverse=True); f2=inv.reshape(-1)[f]; f2=f2[(f2[:,0]!=f2[:,1])&(f2[:,1]!=f2[:,2])&(f2[:,0]!=f2[:,2])]
    if len(f2)>t: a,b=fs.simplify(u.astype('f4'),f2.astype('i4'),target_count=t,agg=4)
    else: a,b=u.astype('f4'),f2
    LV.append(a); LF.append(b+o); LG.append(np.full(len(a),x[4])); LP.append(np.full(len(a),x[5])); LI.append(np.full(len(a),i)); o+=len(a); HEAVY.append((len(b),t,len(f)))
V=np.concatenate(LV); F=np.concatenate(LF); G_=np.concatenate(LG); P=np.concatenate(LP); I=np.concatenate(LI); print(sorted(HEAVY)[-8:]); print('triangles',len(F),'pieces',len(GOT))
at=xatlas.Atlas(); at.add_mesh(V.astype('f4'),F.astype('u4')); po=xatlas.PackOptions(); po.resolution=SZ; po.padding=3; po.bilinear=True; co=xatlas.ChartOptions(); co.max_iterations=3; at.generate(co,po); vm,ix,uv=at[0]; W,H=at.width,at.height; print('atlas',W,H,at.chart_count); uv=uv.copy()
V2=V[vm]; G2=G_[vm]; P2=P[vm]; I2=I[vm]; N2=normals(V2,ix)
# normals from the fine shape, so that few triangles look round
NV=np.zeros_like(V2)
trees=[cKDTree(x[0]) for x in GOT]
for i in range(len(GOT)): m=I2==i; d,j=trees[i].query(V2[m]); NV[m]=GOT[i][2][j]
fl=(NV*N2).sum(1)<-.2; 
# the picture, point by point
pos=np.zeros((SZ,SZ,3)); pid=np.full((SZ,SZ),-1); nor=np.zeros((SZ,SZ,3)); UV=uv*A([SZ-1,SZ-1]) if uv.max()<=1.01 else uv
for t in ix:
    a,b,c=UV[t]; x0,y0=np.floor(np.minimum(np.minimum(a,b),c)-1).astype(int); x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)+1).astype(int); x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,SZ-1),min(y1,SZ-1)
    X_,Y_=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
    if abs(d)<1e-9: continue
    w1=((X_-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y_-a[1]))/d; w2=((b[0]-a[0])*(Y_-a[1])-(X_-a[0])*(b[1]-a[1]))/d; w0=1-w1-w2; e=-.02-1.2/np.sqrt(abs(d)); ok=(w0>e)&(w1>e)&(w2>e); inn=(w0>=0)&(w1>=0)&(w2>=0); ok&=inn|(pid[Y_,X_]<0)
    yy,xx=Y_[ok],X_[ok]; w=np.stack([w0[ok],w1[ok],w2[ok]],1).clip(0,1); w/=w.sum(1,keepdims=True); pos[yy,xx]=w@V2[t]; nor[yy,xx]=w@NV[t]; pid[yy,xx]=I2[t[0]]
col=np.zeros((SZ,SZ,3)); hi_n=np.zeros((SZ,SZ,3)); hi_p=np.zeros((SZ,SZ,3))
for i,x in enumerate(GOT):
    m=pid==i
    if not m.any(): continue
    d,j=trees[i].query(pos[m],k=min(4,len(x[0]))); d=d.reshape(len(d),-1); j=j.reshape(len(j),-1); w=1/(d+1e-4)**2; w/=w.sum(1,keepdims=True); col[m]=(x[3][j]*w[...,None]).sum(1); hi_n[m]=nrm(nor[m]); hi_p[m]=x[0][j[:,0]]
# how much is hidden around each point
import mitsuba as mi, drjit as dr
S.clear(); S['type']='scene'; 
for i,x in enumerate(GOT): ck2.put((x[0],x[1]),{'type':'twosided','b':{'type':'diffuse'}},name=f'm{i}')
sc=mi.load_dict(S); m=pid>=0; p=(hi_p[m]+hi_n[m]*.012).astype('f4'); nn=hi_n[m].astype('f4'); g=np.random.default_rng(1); ao=np.zeros(len(p)); K=48
for k in range(K):
    d=nrm(nn+nrm(g.normal(size=p.shape))*.98).astype('f4'); r=mi.Ray3f(mi.Point3f(*p.T),mi.Vector3f(*d.T)); r.maxt=mi.Float(1.1); ao+=1-np.array(sc.ray_test(r)).astype(float)
ao=(ao/K); AO=np.ones((SZ,SZ)); AO[m]=ao; glow=np.zeros((SZ,SZ),bool); 
for i,x in enumerate(GOT):
    if x[4]: glow|=pid==i
AO=.30+.70*AO**.9; c=np.where(glow[...,None],np.clip(col,0,None)/(1+np.clip(col,0,None).max(-1,keepdims=True)*.35)*1.1,col*AO[...,None]); c=np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-6,1)**(1/2.4)-.055); im=(np.clip(c,0,1)*255).astype('u1')
from scipy.ndimage import distance_transform_edt as edt
j=edt(~m,return_distances=False,return_indices=True); im=im[j[0],j[1]]; Image.fromarray(im).save(out+'.png')
NV[fl]*=1; np.savez(out+'.npz',v=V2,n=nrm(NV),uv=UV/(SZ-1),f=ix,glow=G2,part=P2,sparks=A(SP) if SP else np.zeros((0,3))); print('points',len(V2),'sparks',SP[:2])
