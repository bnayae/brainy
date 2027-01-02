# Parts for a room, rendered with Mitsuba. Metres, y up.
import numpy as np, mitsuba as mi, os, sys, time, json
from PIL import Image
mi.set_variant('llvm_ad_rgb')
from mitsuba import ScalarTransform4f as X
HERE=os.path.dirname(os.path.abspath(__file__)); A=HERE+'/../../assets/town/'; TMP='/tmp/potions-'+'-'.join(sys.argv[1:3])+str(os.getpid()); os.makedirs(TMP,exist_ok=True)
S={}; N=[0]
LAYER=sys.argv[1]; MASK=LAYER=='mask'; GLOW=LAYER=='glow'
FLIP=True
def add(d,name=None):
    N[0]+=1; k=name or f's{N[0]}'; S[k]=d; return k
def srgb(h):
    if isinstance(h,(tuple,list)): return list(h)
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]
def rgb(c): return {'type':'rgb','value':srgb(c)}
def paint(c): return {'type':'twosided','b':{'type':'diffuse','reflectance':rgb(c)}}
def metal(c,r=.28): return {'type':'twosided','b':{'type':'principled','base_color':rgb(c),'metallic':.9,'roughness':r,'specular':.6}}
def satin(c,r=.35): return {'type':'twosided','b':{'type':'principled','base_color':rgb(c),'metallic':0.,'roughness':r,'specular':.5,'clearcoat':.4,'clearcoat_gloss':.8}}
_t={}
def tex(src,box=None,rep=(1,1),gain=1.,tint=None,metalic=0,rough=.8):
    k=(src,box,gain,str(tint)); 
    if k not in _t:
        i=Image.open(src if src[0]=='/' else A+src).convert('RGB')
        if box: i=i.crop(box)
        a=np.asarray(i).astype(float)/255*gain
        if tint is not None: a=a*np.array([int(tint[j:j+2],16)/255 for j in (1,3,5)])
        f=f'{TMP}/t{len(_t)}.png'; Image.fromarray((a.clip(0,1)*255).astype('uint8')).save(f); _t[k]=f
    b={'type':'bitmap','filename':_t[k],'to_uv':X().scale([rep[0],rep[1],1]),'wrap_mode':'repeat'}
    return {'type':'twosided','b':{'type':'diffuse','reflectance':b}} if not metalic else {'type':'twosided','b':{'type':'principled','base_color':b,'metallic':metalic,'roughness':rough}}
BLACK={'type':'twosided','b':{'type':'diffuse','reflectance':{'type':'rgb','value':[0,0,0]}}}
GLASS={'type':'thindielectric','int_ior':1.35}
THICK={'type':'dielectric','int_ior':1.45}
def mesh(v,f,uv=None,bsdf=None,emit=None,smooth=True,name=None,T=None):
    v=np.asarray(v,'f4'); f=np.asarray(f,'i4')
    if T is not None: v=(np.c_[v,np.ones(len(v))]@np.asarray(T).T)[:,:3].astype('f4')
    fn=f'{TMP}/m{N[0]}.ply'
    a=v[f[:,1]]-v[f[:,0]]; b=v[f[:,2]]-v[f[:,0]]; n=np.cross(a,b)
    if smooth:
        vn=np.zeros_like(v); 
        for i in range(3): np.add.at(vn,f[:,i],n)
        vn/=np.maximum(1e-9,np.linalg.norm(vn,axis=1))[:,None]
    else:
        v=v[f].reshape(-1,3); uv=None if uv is None else np.asarray(uv)[f].reshape(-1,2); n=n/np.maximum(1e-12,np.linalg.norm(n,axis=1))[:,None]; vn=np.repeat(n,3,0); f=np.arange(len(v)).reshape(-1,3)
    uv=np.zeros((len(v),2)) if uv is None else np.asarray(uv,float)
    d=np.zeros(len(v),dtype=[(q,'f4') for q in ('x','y','z','nx','ny','nz','u','v')]); 
    for i,q in enumerate('xyz'): d[q]=v[:,i]; d['n'+q]=vn[:,i]
    d['u']=uv[:,0]; d['v']=uv[:,1]
    F=np.zeros(len(f),dtype=[('n','u1'),('i','i4',3)]); F['n']=3; F['i']=f
    with open(fn,'wb') as o:
        o.write(('ply\nformat binary_little_endian 1.0\nelement vertex %d\n'%len(v)+''.join(f'property float {q}\n' for q in ('x','y','z','nx','ny','nz','u','v'))+'element face %d\nproperty list uchar int vertex_indices\nend_header\n'%len(f)).encode()); o.write(d.tobytes()); o.write(F.tobytes())
    q={'type':'ply','filename':fn}
    if bsdf is not None: q['bsdf']=bsdf
    if emit is not None: q['emitter']={'type':'area','radiance':emit if isinstance(emit,dict) else rgb(emit)}
    return add(q,name)
def glow(c,k): return {'type':'rgb','value':[x*k for x in srgb(c)]}
def lathe(p,at=(0,0,0),seg=48,bsdf=None,emit=None,smooth=True,uvs=(1,1),arc=2*np.pi,start=0,name=None,T=None,flip=False):
    """p: list of (radius, height), from the bottom."""
    p=np.array(p,float); m=len(p); a=start+np.linspace(0,arc,seg+1); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; L/=max(L[-1],1e-9)
    v=np.array([[r*np.cos(t)+at[0],h+at[1],r*np.sin(t)+at[2]] for r,h in p for t in a]); uv=np.array([[i/seg*uvs[0],L[j]*uvs[1]] for j in range(m) for i in range(seg+1)])
    f=[]; w=seg+1
    for j in range(m-1):
        for i in range(seg):
            q=j*w+i; f+=[[q,q+w,q+1],[q+1,q+w,q+w+1]]
    f=np.array(f); 
    if flip: f=f[:,::-1]
    return mesh(v,f,uv,bsdf,emit,smooth,name,T)
def box(c,s,bsdf=None,emit=None,ry=0,uvm=None,name=None,rx=0,rz=0,bev=0):
    """c: middle, s: size. uvm: metres of a repeat of the texture."""
    x,y,z=np.array(s)/2; F=[([-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z],s[0],s[1]),([x,-y,-z],[-x,-y,-z],[-x,y,-z],[x,y,-z],s[0],s[1]),([x,-y,z],[x,-y,-z],[x,y,-z],[x,y,z],s[2],s[1]),([-x,-y,-z],[-x,-y,z],[-x,y,z],[-x,y,-z],s[2],s[1]),([-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z],s[0],s[2]),([-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z],s[0],s[2])]
    v,f,uv=[],[],[]
    for q in F:
        n=len(v); v+=q[:4]; a,b=(q[4],q[5]) if uvm is None else (q[4]/uvm[0],q[5]/uvm[1]); uv+=[[0,0],[a,0],[a,b],[0,b]] if uvm else [[0,0],[1,0],[1,1],[0,1]]; f+=[[n,n+1,n+2],[n,n+2,n+3]]
    T=X().translate(list(c)).rotate([0,1,0],ry).rotate([1,0,0],rx).rotate([0,0,1],rz).matrix
    return mesh(v,f,uv,bsdf,emit,False,name,np.array(T))
def tube(P,r,bsdf=None,emit=None,seg=14,name=None,closed=False):
    P=np.array(P,float); n=len(P); t=np.gradient(P,axis=0) if not closed else np.roll(P,-1,0)-np.roll(P,1,0); t/=np.linalg.norm(t,axis=1)[:,None]
    u=np.cross(t[0],[0,1,0]) if abs(t[0][1])<.9 else np.cross(t[0],[1,0,0]); u/=np.linalg.norm(u); v=[];uv=[]
    R=np.broadcast_to(r,(n,))
    for i in range(n):
        u=u-t[i]*(u@t[i]); u/=np.linalg.norm(u); w=np.cross(t[i],u)
        for k in range(seg): a=2*np.pi*k/seg; v.append(P[i]+R[i]*(np.cos(a)*u+np.sin(a)*w)); uv.append([k/seg,i/n])
    f=[]
    for i in range(n if closed else n-1):
        for k in range(seg): a=i*seg+k; b=i*seg+(k+1)%seg; c=((i+1)%n)*seg+k; d=((i+1)%n)*seg+(k+1)%seg; f+=[[a,b,c],[b,d,c]]
    return mesh(v,f,uv,bsdf,emit,True,name)
def curve(P,n=12):
    """A smooth line through points."""
    P=np.array(P,float); Q=np.r_[[2*P[0]-P[1]],P,[2*P[-1]-P[-2]]]; o=[]
    for i in range(1,len(Q)-2):
        for t in np.linspace(0,1,n,endpoint=False):
            a,b,c,d=Q[i-1:i+3]; o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(o+[P[-1]])
def ball(c,r,bsdf=None,emit=None,name=None):
    q={'type':'sphere','center':list(map(float,c)),'radius':float(r)}
    if bsdf is not None: q['bsdf']=bsdf
    if emit is not None: q['emitter']={'type':'area','radiance':emit if isinstance(emit,dict) else rgb(emit)}
    return add(q,name)
def quad(a,b,c,d,bsdf=None,emit=None,uv=((0,0),(1,0),(1,1),(0,1)),name=None): return mesh([a,b,c,d],[[0,1,2],[0,2,3]],uv,bsdf,emit,False,name)
def ring(c,r,t,bsdf,tilt=(0,0),seg=90):
    a=np.linspace(0,2*np.pi,seg,endpoint=False); P=np.c_[r*np.cos(a),0*a,r*np.sin(a)]; M=np.array(X().rotate([0,0,1],tilt[0]).rotate([1,0,0],tilt[1]).matrix)[:3,:3]
    return tube(P@M.T+np.array(c),t,bsdf,closed=True)
def light(at,c,k,r=.12): return add({'type':'sphere','center':list(at),'radius':r,'emitter':{'type':'area','radiance':glow(c,k)}})
def point(at,c,k): return add({'type':'point','position':list(at),'intensity':glow(c,k)})
_w={}
def swirl(c,k,hi='#ffffff',seed=1,lo=.35,mix=.35):
    """Light with slow currents in it, and darker towards the bottom."""
    key=(c,hi,seed,lo,mix)
    if key not in _w:
        from scipy import ndimage as nd
        r=np.random.default_rng(seed); h,w=256,512; a=sum(nd.gaussian_filter(r.standard_normal((h,w)),(s*.55,s*1.7),mode=('nearest','wrap'))*s for s in (9,18,34)); a=(a-a.min())/np.ptp(a); y=np.linspace(0,1,h)[:,None]
        a=np.roll(a,0); b=np.clip((a-.5)*9,0,1)*.55+np.clip((a-.66)*12,0,1)*.45; base=np.array(srgb(c)); top=np.array(srgb(hi)); g=(lo+(1-lo)*(1-y)**.7)[...,None]; im=base*g*(1+.25*b[...,None])+top*(b[...,None]*mix)*g
        m=im.max(); f=f'{TMP}/w{len(_w)}.png'; Image.fromarray((np.clip(im/m,0,1)**(1/2.2)*255).astype('uint8')).save(f); _w[key]=(f,m)
    f,m=_w[key]; im=np.asarray(Image.open(f)).astype('f4')/255; im=im**2.2*m*k
    return {'type':'bitmap','data':mi.TensorXf(im[::-1].copy() if False else im),'raw':True,'wrap_mode':'repeat'}
LAMPS=[(.55,6.35,-3.7),(-4.3,4.6,-3.2),(4.6,4.7,-3.4)]; EYE=np.array((0,2.75,6.7))
def inked(Q,at,c,k):
    """What is in a small glass, laid on it as a painter would, seen from the eye that never moves: a lit side and a shaded
    one, darker where it turns away and where it ends, a bright line at its surface, a streak of light, and less light the
    further it stands from a lamp."""
    Q=np.array(Q,float); at=np.array(at,float); h,w=72,96; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]; L/=L[-1]; t=(np.arange(h)+.5)/h
    r,y=np.interp(t,L,Q[:,0]),np.interp(t,L,Q[:,1]); dr,dy=np.gradient(r),np.gradient(y); n=np.hypot(dr,dy)+1e-9; a=(np.arange(w)+.5)/w*2*np.pi
    N=np.stack([np.outer(dy/n,np.cos(a)),np.outer(-dr/n,np.ones(w)),np.outer(dy/n,np.sin(a))],-1); P=np.stack([np.outer(r,np.cos(a)),np.outer(y,np.ones(w)),np.outer(r,np.sin(a))],-1)+at
    V=EYE-P; V/=np.linalg.norm(V,axis=-1,keepdims=True); f=(N*V).sum(-1); right=np.cross(-V.mean((0,1)),(0,1,0)); right/=np.linalg.norm(right); s=(N*right).sum(-1)
    D=[np.linalg.norm(np.array(l)-at) for l in LAMPS]; l=np.array(LAMPS[int(np.argmin(D))])-at; l/=np.linalg.norm(l); d=(N*l).sum(-1); far=min(D); much=1.12 if far<3.2 else .86 if far<4.6 else .66
    step=lambda x,e,o=.06: np.clip((x-e)/o+.5,0,1)
    top=Q[-2,1]; foot=Q[0,1]; v=(y-foot)/max(top-foot,1e-6); g=.58+.42*step(d,.12); g*=.5+.5*step(f,.34,.1); g*=(.72+.28*np.clip(v*1.6,0,1))[:,None]
    flat=(np.arange(h)+.5)/h>L[-2]; base=np.array(srgb(c)); im=base*g[...,None]; line=step(v,.93,.03)*(~flat); im=im*(1-line[:,None,None])+(base*1.5+.10)*line[:,None,None]
    im[flat]=base*1.25+.05; streak=step(-np.abs(s+.52),-.085,.04)*step(v,.16)[:,None]*step(-v,-.84)[:,None]*step(f,.2); im=im*(1-.75*streak[...,None])+np.array((1.35,1.25,1.15))*.75*streak[...,None]
    return {'type':'bitmap','data':mi.TensorXf((im*much*k).astype('f4')[::-1].copy()),'raw':True,'wrap_mode':'clamp'}
# ---- glassware. What is inside shines by itself, as in the street
def vessel(kind,at,h,colour,full=.6,k=1.4,seg=40,glass=True,emit=None):
    x,y,z=at; P={'round':[(.02,0),(.22,.02),(.36,.12),(.42,.28),(.38,.44),(.24,.58),(.13,.66),(.12,.96),(.155,1)],'cone':[(.02,0),(.40,.01),(.42,.05),(.15,.70),(.14,.95),(.17,1)],'beaker':[(.02,0),(.36,0),(.38,.03),(.38,.97),(.41,1)],'tube':[(.01,0),(.07,.02),(.10,.07),(.11,.12),(.11,.97),(.125,1)],'jar':[(.02,0),(.30,0),(.33,.03),(.33,.72),(.26,.82),(.25,.95),(.29,1)],'drop':[(.01,0),(.14,.02),(.26,.10),(.31,.24),(.27,.38),(.15,.52),(.08,.66),(.07,.95),(.10,1)]}[kind]
    P=np.array(P)
    if kind in ('round','drop'): P=np.clip(curve(np.c_[P,np.zeros(len(P))],6)[:,:2],0,None)
    P=P*h
    if glass and not MASK: lathe(P,at,seg,GLASS)
    if full>0:
        hh=P[:,1]; top=full*h; Q=[(r*.93,max(a,.012*h)) for r,a in P if a<top]; Q.append((np.interp(top,hh,P[:,0])*.93,top)); Q.append((0.0005,top))
        lathe(Q,at,seg,BLACK if MASK or not GLOW else {'type':'twosided','b':{'type':'diffuse','reflectance':rgb(colour)}},emit if MASK else None if GLOW else inked(Q,at,colour,k))
    return P
def finish(cam,w,h,spp,out,depth=7,sky=None,K=3,hide=False):
    o,t,fov=cam; import mitsuba as mi
    f=dict(S); f['type']='scene'
    f['integrator']={'type':'aov','aovs':'nn:sh_normal,dd:depth,al:albedo','img':{'type':'path','max_depth':depth,'rr_depth':5,'hide_emitters':hide}}
    f['sensor']={'type':'perspective','fov':fov,'fov_axis':'y','to_world':X().look_at(origin=list(o),target=list(t),up=[0,1,0]),'film':{'type':'hdrfilm','width':w*K,'height':h*K,'pixel_format':'rgb','rfilter':{'type':'box'}},'sampler':{'type':'independent','sample_count':spp}}
    if sky: f['sky']=sky
    t0=time.time(); sc=mi.load_dict(f); im=None; each=max(1,min(16,int(3e7/(w*h*K*K)))); n=max(1,int(np.ceil(spp/each)))
    for i in range(n):
        a=np.array(mi.render(sc,spp=each,seed=i)); im=a if im is None else im+a
    im/=n; np.save(out+'.npy',im.astype('f4')); print(out,im.shape,round(time.time()-t0,1),'s',flush=True)
def project(cam,w,h):
    o,t,fov=[np.array(q,float) if i<2 else q for i,q in enumerate(cam)]; d=t-o; d/=np.linalg.norm(d); r=np.cross(d,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,d); F=h/2/np.tan(np.radians(fov)/2)
    def p(q): q=np.array(q,float)-o; z=q@d; return [float(w/2+q@r/z*F),float(h/2-q@u/z*F),float(z)]
    return p
