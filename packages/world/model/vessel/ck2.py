# Characters alone, drawn with light: shapes, matter and a quiet studio. Mitsuba 3.
import numpy as np, mitsuba as mi, drjit as dr, time, sys
mi.set_variant('llvm_ad_rgb')
from mitsuba import ScalarTransform4f as X
from skimage.measure import marching_cubes
A=np.array
def lin(h): h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return A([x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c])
def rgb(c,k=1.): return {'type':'rgb','value':[float(x*k) for x in (lin(c) if isinstance(c,str) else c)]}
def ss(a,b,t): t=np.clip((t-a)/(b-a),0,1); return t*t*(3-2*t)
def nrm(v): return v/np.maximum(1e-9,np.linalg.norm(v,axis=-1))[...,None]
# ---- noise
def _h(i,s):
    i=i.astype(np.uint32); n=i[...,0]*np.uint32(374761393)^(i[...,1]*np.uint32(668265263)+np.uint32(0x9e3779b9))^(i[...,2]*np.uint32(2246822519)+np.uint32(s*1274126177&0xffffffff))
    for m,r in ((2654435769,16),(3266489917,13),(668265263,15)): n=(n^(n>>np.uint32(r)))*np.uint32(m)
    return ((n^(n>>np.uint32(16)))&np.uint32(0xffffff))/float(0xffffff)
ROT=A([[.36,.48,-.8],[-.8,.6,0.],[.48,.64,.6]])
def noise(p,s=0):
    """Gradient noise, on a lattice that is turned, so that it never shows."""
    p=p@ROT.T; i=np.floor(p).astype(np.int64); f=p-i; u=f*f*f*(f*(f*6-15)+10); o=0.
    for a in (0,1):
        for b in (0,1):
            for c in (0,1):
                j=i+A([a,b,c]); t=_h(j,s)*2*np.pi; z=_h(j,s+101)*2-1; r=np.sqrt(1-z*z); d=f-A([a,b,c]); g=d[...,0]*r*np.cos(t)+d[...,1]*r*np.sin(t)+d[...,2]*z
                o=o+g*(u[...,0] if a else 1-u[...,0])*(u[...,1] if b else 1-u[...,1])*(u[...,2] if c else 1-u[...,2])
    return o*1.55
def fbm(p,n=4,s=0,g=.5): return sum(noise(p*2.03**k+k*3.7,s+k)*g**k for k in range(n))/sum(g**k for k in range(n))
def ridge(p,n=3,s=0): return sum((1-np.abs(noise(p*2.1**k+k*5.1,s+k)*1.6).clip(0,1))**2*.5**k for k in range(n))/sum(.5**k for k in range(n))
def cells(p,s=0):
    """Distance to the nearest point and to the next one."""
    i=np.floor(p).astype(np.int64); d1=np.full(p.shape[:-1],9.); d2=d1.copy(); who=np.zeros(p.shape[:-1])
    for a in (-1,0,1):
        for b in (-1,0,1):
            for c in (-1,0,1):
                j=i+A([a,b,c]); q=j+np.stack([_h(j,s),_h(j,s+7),_h(j,s+13)],-1)*.8+.1; d=np.linalg.norm(q-p,axis=-1); w=d<d1; d2=np.where(w,d1,np.minimum(d2,d)); who=np.where(w,_h(j,s+21),who); d1=np.where(w,d,d1)
    return d1,d2,who
# ---- shapes: (v,f)
_ico={}
def ico(n):
    if n in _ico: return _ico[n]
    t=(1+5**.5)/2; v=nrm(A([[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]],float)); f=A([[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]])
    for _ in range(n):
        e=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1); u,inv=np.unique(e,axis=0,return_inverse=True); inv=inv.ravel(); m=nrm(v[u].mean(1)); k=len(f); a,b,c=[inv[i*k:(i+1)*k]+len(v) for i in range(3)]; v=np.r_[v,m]; f=np.r_[np.c_[f[:,0],a,c],np.c_[f[:,1],b,a],np.c_[f[:,2],c,b],np.c_[a,b,c]]
    _ico[n]=(v,f); return v,f
def normals(v,f):
    n=np.zeros_like(v); c=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for i in range(3): np.add.at(n,f[:,i],c)
    return nrm(n)
def tube(P,R,seg=12,cap=True):
    P=A(P,float); R=np.broadcast_to(R,(len(P),)).astype(float); T=nrm(np.gradient(P,axis=0)); u=np.cross(T[0],[0,1,0]); u=u if np.linalg.norm(u)>.1 else np.cross(T[0],[1,0,0]); u=nrm(u); V=[]
    for p,t,r in zip(P,T,R): u=nrm(u-t*(u@t)); w=np.cross(t,u); a=np.linspace(0,2*np.pi,seg,endpoint=False)[:,None]; V.append(p+r*(np.cos(a)*u+np.sin(a)*w))
    V=np.concatenate(V); i=np.arange(seg); j=(i+1)%seg; F=np.concatenate([np.r_[np.c_[i+k*seg,j+k*seg,i+(k+1)*seg],np.c_[j+k*seg,j+(k+1)*seg,i+(k+1)*seg]] for k in range(len(P)-1)])
    if cap:
        n=len(V); V=np.r_[V,[P[0]-T[0]*R[0]*.6,P[-1]+T[-1]*R[-1]*.6]]; e=(len(P)-1)*seg; F=np.r_[F,np.c_[np.full(seg,n),j,i],np.c_[np.full(seg,n+1),i+e,j+e]]
    return V,F
def curve(P,n=24):
    P=A(P,float); Q=np.r_[[2*P[0]-P[1]],P,[2*P[-1]-P[-2]]]; o=[]
    for i in range(1,len(Q)-2):
        for t in np.linspace(0,1,n,endpoint=False): a,b,c,d=Q[i-1:i+3]; o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return A(o+[P[-1]])
def join(L):
    V=[];F=[];n=0
    for v,f in L: V.append(v); F.append(f+n); n+=len(v)
    return np.concatenate(V),np.concatenate(F)
def grid(fn,lo,hi,h):
    lo=A(lo,float); hi=A(hi,float); n=np.ceil((hi-lo)/h).astype(int)+1; x,y,z=[(lo[i]+h*np.arange(n[i])).astype('f4') for i in range(3)]; D=np.empty(n,'f4')
    for i in range(0,n[0],24): G=np.stack(np.meshgrid(x[i:i+24],y,z,indexing='ij'),-1); D[i:i+24]=fn(G)
    v,f,_,_=marching_cubes(np.pad(D[1:-1,1:-1,1:-1],1,constant_values=1.),0,spacing=(h,)*3); return (v+lo).astype(float),f
def cap(p,a,b,ra,rb=None): a=A(a,'f4'); d=A(b,'f4')-a; t=np.clip(((p-a)@d)/max(float(d@d),1e-9),0,1); return np.linalg.norm(p-a-t[...,None]*d,axis=-1)-(ra+((ra if rb is None else rb)-ra)*t)
def smin(L,k):
    s=0.
    for d in L: s=s+np.exp(-np.clip(d,-3,3)/k)
    return -k*np.log(np.maximum(s,1e-30))
# ---- matter and scene
S={}; N=[0]
XF=[None]   # a turn with a size, and a place, for whatever is put now
import os,tempfile; TMP=tempfile.mkdtemp()
def put(vf,bsdf,col=None,emit=None,med=None,name=None,n=None,raw=None):
    """A mesh, with a colour for each point, light of its own or something cloudy inside."""
    v,f=vf; N[0]+=1; k=name or f'x{N[0]}'; n=normals(v,f) if n is None else n
    if XF[0] is not None: R_,t_=XF[0]; v=v@R_.T+t_; n=nrm(n@R_.T)
    fn=f'{TMP}/{k}.ply'
    d=np.zeros(len(v),dtype=[(q,'f4') for q in ('x','y','z','nx','ny','nz')]); F=np.zeros(len(f),dtype=[('n','u1'),('i','i4',3)]); F['n']=3; F['i']=f
    for i,q in enumerate('xyz'): d[q]=v[:,i]; d['n'+q]=n[:,i]
    with open(fn,'wb') as o: o.write(('ply\nformat binary_little_endian 1.0\nelement vertex %d\n'%len(v)+''.join(f'property float {q}\n' for q in d.dtype.names)+'element face %d\nproperty list uchar int vertex_indices\nend_header\n'%len(f)).encode()); o.write(d.tobytes()); o.write(F.tobytes())
    q={'type':'ply','filename':fn}
    if bsdf is not None: q['bsdf']=bsdf
    if med is not None: q['interior']=med
    if emit is not None: q['emitter']={'type':'area','radiance':emit}
    m=mi.load_dict(q)
    if col is not None: m.add_attribute('vertex_color',mi.TensorXf(np.clip(col,0,1).astype('f4')))
    if raw is not None: m.add_attribute('vertex_color',mi.TensorXf(raw.astype('f4')))
    S[k]=m; return m
def lit(vf,col,k=1.,key=(-.5,.7,.5),name=None):
    """What stands inside of glass: its light is painted on it, so that it is clean and always seen."""
    v,f=vf; n=normals(v,f); d=n@nrm(A(key,float)); h=np.clip(n@nrm(A(key,float)+A([0,0,1.])),0,1); c=lin(col)*(.16+.84*np.clip(.5+.5*d,0,1)**1.6)[:,None]+.55*(h**40)[:,None]+lin(col)*.8*((1-np.clip(n[:,2],0,1))**3)[:,None]
    m=put(vf,{'type':'diffuse','reflectance':rgb([0,0,0])},col=None,emit={'type':'mesh_attribute','name':'vertex_color'},n=n,raw=c*k); return m
ATT={'type':'mesh_attribute','name':'vertex_color'}
def hide(rough=.34,spec=.6,coat=.7,col=None,metal=0.,sheen=0.): return {'type':'principled','base_color':ATT if col is None else rgb(col),'roughness':rough,'specular':spec,'clearcoat':coat,'clearcoat_gloss':.9,'metallic':metal,'sheen':sheen}
def jelly(ior=1.33,alpha=.08): return {'type':'roughdielectric','int_ior':ior,'alpha':alpha,'distribution':'ggx'} if alpha else {'type':'dielectric','int_ior':ior}
def fog(col,dens,albedo=None): return {'type':'homogeneous','sigma_t':float(dens),'albedo':rgb(col) if albedo is None else albedo,'phase':{'type':'hg','g':.35}}
def lamp(x,y,z,w,h,c,k): S[f'l{len(S)}']={'type':'rectangle','to_world':X().look_at(origin=[x,y,z],target=[0,0,0],up=[0,1,.01])@X().scale([w,h,1]),'emitter':{'type':'area','radiance':rgb(c,k)}}
def ball(p,r,c,k): N[0]+=1; S[f'b{N[0]}']={'type':'sphere','center':[float(x) for x in p],'radius':float(r),'emitter':{'type':'area','radiance':rgb(c,k)}}
def studio(a='#1b2a4a',b='#05070f',key=('#fff3e0',9.),rim=('#7fc4ff',16.),rim2=('#ff9a5a',9.),amb=.10,big=1.):
    if 'wall' in S: return
    n=256; y,x=np.mgrid[0:n,0:n]/(n-1)*2-1; r=np.clip(np.hypot(x,(y-.05))/1.05,0,1)[...,None]; im=lin(a)*(1-ss(0,1,r))+lin(b)*ss(0,1,r)
    S['wall']={'type':'rectangle','to_world':X().translate([0,0,-5])@X().scale([8.6,5.2,1]),'bsdf':{'type':'diffuse','reflectance':rgb([0,0,0])},'emitter':{'type':'area','radiance':{'type':'bitmap','bitmap':mi.Bitmap(im.astype('f4')),'raw':True}}}
    q=1. if big<1.01 else big; lamp(-4.,5.,4.5,1.7*q,1.7*q,key[0],key[1]/q**1.5); lamp(8.6,3.,-4.,.7*q,2.6,rim[0],rim[1]/q*2.1); lamp(-9.2,-.8,-4.,.6*q,2.4,rim2[0],rim2[1]/q*2.1); S['amb']={'type':'constant','radiance':rgb('#8fa6d8',amb)}
def shoot(out,size=700,spp=128,depth=10,fov=26,cam=(0,.35,6.2),at=(0,0,0),vol=False,aov=False):
    t=time.time(); W,H=size if isinstance(size,tuple) else (size,size)
    S['type']='scene'; S['sensor']={'type':'perspective','fov':fov,'fov_axis':'smaller','to_world':X().look_at(origin=list(cam),target=list(at),up=[0,1,0]),'film':{'type':'hdrfilm','width':W,'height':H,'rfilter':{'type':'box'},'pixel_format':'rgb'},'sampler':{'type':'independent','sample_count':spp}}
    S['integrator']={'type':'aov','aovs':'al:albedo,nn:sh_normal,dd:depth','img':{'type':'volpath' if vol else 'path','max_depth':depth,'rr_depth':12,'hide_emitters':False}}
    sc=mi.load_dict(S); im=0.; K=max(4,min(16,spp//12)); P=max(4,spp//K); L=[np.array(mi.render(sc,spp=P,seed=i+1),dtype='f4') for i in range(K)]
    # a few rays that went mad are left out: the brightest quarter of the goes at each point
    C=np.nan_to_num(np.stack([a[...,:3] for a in L])); lu=C.sum(-1); lim=np.sort(lu,0)[-(K//4+1)]; C=C*np.minimum(1,(lim*1.15+.02)/np.maximum(lu,1e-6))[...,None]; im=np.concatenate([C.mean(0),np.mean([a[...,3:] for a in L],0)],-1); del L,C
    im=np.nan_to_num(im); np.save(out+'.npy',im.astype('f4')); print(out,round(time.time()-t),'s'); return im
def denoise(im):
    import pyoidn as o
    d=o.Device(); d.commit(); f=o.Filter(d,'RT'); w=im.shape[1],im.shape[0]; c,al,nn=[np.ascontiguousarray(x.astype('f4')) for x in (np.minimum(im[...,:3],80),np.clip(im[...,3:6],0,1),im[...,6:9])]; r=np.zeros_like(c)
    for k,x in (('color',c),('albedo',al),('normal',nn),('output',r)): f.set_image(k,x,o.OIDN_FORMAT_FLOAT3,*w)
    f.set_bool('hdr',True); f.commit(); f.execute(); return r
def develop(im,out,gain=1.,sat=1.06,bloom=.10):
    from PIL import Image; from scipy.ndimage import gaussian_filter as G
    c=im[...,:3].astype('f4')
    try: c=denoise(im)
    except Exception as e: print('denoise',e)
    c=c*gain; hi=np.maximum(0,c-.9); hi=hi/(1+hi*.25); b=sum(G(hi,(s,s,0)) for s in (3,9,26))/3; c=c+bloom*6*b
    a,b_,c_,d,e=2.51,.03,2.43,.59,.14; c=c*.72; c=np.clip(c*(a*c+b_)/(c*(c_*c+d)+e),0,1); g=c.mean(-1,keepdims=True); c=np.clip(g+(c-g)*sat,0,1)
    Image.fromarray((np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)*255+.5).astype('u1')).save(out)
