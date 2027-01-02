# Stone, water, letters: what the two sounds are made of.
from kit import *
from scipy import ndimage as nd
import trimesh, shapely, shapely.affinity as SA
from shapely.geometry import Polygon, MultiPolygon, box as sbox, LineString
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
rng=np.random.default_rng(4)
_L=np.random.default_rng(77).standard_normal((32,32,32)).astype('f4')
def noise(p,f=1.,oct=4,gain=.5,seed=0):
    p=np.asarray(p,float)*f+seed*7.31; o=np.zeros(len(p)); a=1.; t=0
    for i in range(oct): o+=a*nd.map_coordinates(_L,(p*2**i+i*3.7).T,order=1 if i>2 else 3,mode='grid-wrap',prefilter=i<=2); t+=a; a*=gain
    return o/t
def noisetex(w,h,scale,lo,hi,seed=0,contrast=1.,mid=None,rough=False):
    r=np.random.default_rng(seed); a=sum(nd.gaussian_filter(r.standard_normal((h,w)),s,mode='wrap')*s for s in (1.2,3,8*scale,22*scale)); a=(a-a.mean())/a.std()*.22*contrast+.5; a=a.clip(0,1)[...,None]; lo,hi=np.array(srgb(lo)),np.array(srgb(hi)); im=lo+(hi-lo)*a
    f=f'{TMP}/n{N[0]}_{seed}.png'; N[0]+=1; Image.fromarray(((im.clip(0,1))**(1/2.2)*255).astype('uint8')).save(f); return f
def rock(lo,hi,seed=0,rough=.75,spec=.35,rep=1.,metal_=0.):
    return {'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','filename':noisetex(512,512,1,lo,hi,seed),'wrap_mode':'repeat','to_uv':X().scale([rep,rep,1])},'roughness':rough,'specular':spec,'metallic':metal_}}
def block(c,s,bsdf,amp=.03,bev=.05,n=9,seed=0,ry=0,rz=0,rx=0,f=2.2,chip=.0):
    """One cut stone, its edges worn and its faces struck."""
    s=np.array(s,float)/2; g=np.linspace(-1,1,n); V=[];F=[];U=[]
    for ax in range(3):
        for sg in (-1,1):
            a,b=np.meshgrid(g,g,indexing='ij'); q=np.zeros((n*n,3)); o=[i for i in range(3) if i!=ax]; q[:,ax]=sg; q[:,o[0]]=a.ravel(); q[:,o[1]]=b.ravel(); k=len(V)*n*n; V.append(q); U.append(np.c_[a.ravel()*s[o[0]],b.ravel()*s[o[1]]])
            for i in range(n-1):
                for j in range(n-1):
                    w=[k+i*n+j,k+(i+1)*n+j,k+i*n+j+1,k+(i+1)*n+j+1]; t=[[w[0],w[1],w[2]],[w[2],w[1],w[3]]]; flip=(sg>0)!=(ax!=1); F+=[x[::-1] if flip else x for x in t]
    V=np.concatenate(V)*s; U=np.concatenate(U); b=np.minimum(bev,s.min()*.8); inner=np.clip(V,-(s-b),s-b); d=V-inner; l=np.linalg.norm(d,axis=1,keepdims=True); nn=d/np.maximum(l,1e-6); V=inner+nn*b
    w=V+np.array(c)*1.; q=noise(w,f,4,seed=seed); V=V+nn*(q*amp)[:,None]
    T=np.array(X().translate(list(map(float,c))).rotate([0,1,0],ry).rotate([1,0,0],rx).rotate([0,0,1],rz).matrix); return mesh(V,F,U*.6+np.array([seed*.37%1,seed*.61%1]),bsdf,T=T)
_F={}
def glyph(ch,w=700):
    if w not in _F: f=TTFont('/home/user/work/gl/node_modules/@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2'); _F[w]=instantiateVariableFont(f,{'wght':w})
    f=_F[w]; gs=f.getGlyphSet(); n=f.getBestCmap()[ord(ch)]; p=DecomposingRecordingPen(gs); gs[n].draw(p); R=[];cur=[]
    for op,a in p.value:
        if op=='moveTo': cur=[a[0]]
        elif op=='lineTo': cur.append(a[0])
        elif op=='qCurveTo':
            pts=list(a); P0=cur[-1]
            for i in range(len(pts)-1):
                c=pts[i]; e=pts[i+1] if i==len(pts)-2 else ((pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2)
                for t in np.linspace(0,1,9)[1:]: cur.append(((1-t)**2*P0[0]+2*t*(1-t)*c[0]+t*t*e[0],(1-t)**2*P0[1]+2*t*(1-t)*c[1]+t*t*e[1]))
                P0=e
        elif op in('closePath','endPath'): R.append(Polygon(cur).buffer(0))
    R.sort(key=lambda q:-q.area); o=R[0]
    for q in R[1:]: o=o.difference(q) if o.contains(q.representative_point()) else o.union(q)
    return SA.scale(o,1/700,1/700,origin=(0,0)),f['hmtx'][n][0]/700      # a capital is about 1 high
def solid(poly,depth,bev=.03,cut=.06):
    """A letter with body: cut from a thick plate, its edges bevelled, in small faces so that it can be worn."""
    L=[]; 
    for off,z in ((-bev,depth/2),(-bev*.35,depth/2-bev*.3),(0,depth/2-bev),(0,-depth/2+bev),(-bev*.35,-depth/2+bev*.3),(-bev,-depth/2)): L.append((poly.buffer(off,join_style=1),z))
    V=[];F=[]; k=0
    def ringpts(r,n): d=np.linspace(0,r.length,n,endpoint=False); return np.array([r.interpolate(x).coords[0] for x in d])
    ps=list(poly.geoms) if isinstance(poly,MultiPolygon) else [poly]
    m=trimesh.creation.extrude_polygon(poly.buffer(-bev),depth) if not isinstance(poly,MultiPolygon) else trimesh.util.concatenate([trimesh.creation.extrude_polygon(q.buffer(-bev),depth) for q in ps if q.buffer(-bev).area>0]); m.apply_translation([0,0,-depth/2])
    b=trimesh.creation.extrude_polygon(poly,depth-2*bev) if not isinstance(poly,MultiPolygon) else trimesh.util.concatenate([trimesh.creation.extrude_polygon(q,depth-2*bev) for q in ps]); b.apply_translation([0,0,-depth/2+bev])
    # walls that join them
    for q in ps:
        for r in [q.exterior]+list(q.interiors):
            n=max(24,int(r.length/cut)); A=ringpts(r,n); c=r.centroid; nr=np.roll(A,-1,0)-np.roll(A,1,0); nr=np.c_[nr[:,1],-nr[:,0]]/np.maximum(np.linalg.norm(nr,axis=1)[:,None],1e-9); t=A+nr*1e-3; 
            if (shapely.contains_xy(q,t[:,0],t[:,1])).mean()>.5: nr=-nr
            for s_ in (-1,1):
                P=[np.c_[A-nr*bev*(1-np.cos(a)),np.full(n,s_*(depth/2-bev+bev*np.sin(a)))] for a in np.linspace(0,np.pi/2,4)]
                for i in range(3):
                    base=k; V.append(P[i]);V.append(P[i+1]); k+=2*n
                    for j in range(n): a_,b_,c_,d_=base+j,base+(j+1)%n,base+n+j,base+n+(j+1)%n; F+=[[a_,b_,c_],[b_,d_,c_]]
    v=[m.vertices,b.vertices]; f=[m.faces,b.faces+len(m.vertices)]; o=len(m.vertices)+len(b.vertices); return np.concatenate(v+V),np.concatenate(f+[np.array(F)+o])
def fine(v,f,edge): 
    v,f=trimesh.remesh.subdivide_to_size(v,f,edge,max_iter=12); m=trimesh.Trimesh(v,f,process=True); return m
def letter(ch,at,h,bsdf,depth=.3,ry=0,amp=0,wt=700,emit=None,bev=.03,edge=.05,poly=None,name=None,fr=3.,shrink=0,smooth=False,seed=1):
    p=poly if poly is not None else glyph(ch,wt)[0]; x0,y0,x1,y1=p.bounds; p=SA.translate(p,-(x0+x1)/2,0)
    if shrink: p=p.buffer(-shrink)
    v,f=solid(p,depth/h,bev); 
    if amp:
        m=fine(v,f,edge); v,f=np.array(m.vertices),np.array(m.faces); nn=np.array(m.vertex_normals); q=noise(v*h,fr,4,seed=seed); v=v+nn*(q*amp/h)[:,None]
    T=np.array(X().translate(list(map(float,at))).rotate([0,1,0],ry).scale(h).matrix); uv=np.c_[v[:,0]+v[:,2],v[:,1]]
    return mesh(v,f,uv,bsdf,emit,bool(amp) or smooth,name,T)
def shine(ch,at,h,hue,k,depth=.3,ry=0,poly=None,T=None,bev=.05,seed=3,hi='#ffffff'):
    """A letter of glass with slow light inside it."""
    p=poly if poly is not None else glyph(ch,800)[0]
    if poly is None: a,b,c,d=p.bounds; p=SA.translate(p,-(a+c)/2,0)
    T=np.array(X().translate(list(map(float,at))).rotate([0,1,0],ry).scale(h).matrix) if T is None else T
    v,f=solid(p,depth/h,bev); m=fine(v,f,.06); v,f=np.array(m.vertices),np.array(m.faces); nn=np.array(m.vertex_normals); x0,y0,x1,y1=p.bounds; v=v+nn*(noise(v*h,2.2,3,seed=seed)*.016/h)[:,None]; uv=np.c_[(v[:,0]-x0)/(x1-x0)*.5+v[:,2]*.5+.1,1-(v[:,1]-y0)/(y1-y0)*.9]
    # deeper in the middle of the glass, clear at its rims
    b=p.boundary; d=np.array([b.distance(shapely.Point(a,c)) for a,c in v[:,:2]]); r=np.random.default_rng(seed); hh,ww=512,512; a=sum(nd.gaussian_filter(r.standard_normal((hh,ww)),(q*2.2,q*.8),mode='wrap')*q for q in (5,11,24)); a=(a-a.min())/np.ptp(a); base=np.array(srgb(hue)); top=np.array(srgb(hi)); s1=np.clip((a-.5)*6,0,1)**1.6
    im=(base*(.16+.9*np.clip((a-.25)*1.4,0,1))[...,None]+top*(s1*.55)[...,None])*k; mesh(v,f,uv,{'type':'twosided','b':{'type':'principled','base_color':rgb(hue),'roughness':.10,'specular':.9,'clearcoat':.9,'clearcoat_gloss':.95}},{'type':'bitmap','data':mi.TensorXf(im.astype('f4')),'raw':True,'wrap_mode':'repeat'},True,T=T)
def ripple(x0,x1,z0,z1,y,col,n=220,amp=.012,seed=1):
    gx,gz=np.meshgrid(np.linspace(x0,x1,n),np.linspace(z0,z1,n)); q=noise(np.c_[gx.ravel()*1.,gz.ravel()*0,gz.ravel()*2.2],1.7,3,seed=seed); V=np.c_[gx.ravel(),y+q*amp,gz.ravel()]; i=np.arange(n*n).reshape(n,n); a,b,c,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); mesh(V,np.r_[np.c_[a,c,b],np.c_[b,c,d]],None,{'type':'twosided','b':{'type':'principled','base_color':rgb(col),'roughness':.07,'specular':.9}})
def sky(z,x,y0,y1):
    im=Image.open(A+'chemistry/sky.webp').convert('RGB').transpose(1); im.save(TMP+'/sky.png'); quad([-x,y0,z],[x,y0,z],[x,y1,z],[-x,y1,z],paint('#000000'),{'type':'bitmap','filename':TMP+'/sky.png','raw':False})
def setts(x0,x1,z0,z1,step,size=.34,hue=('#23242f','#4b4a58'),wet=.0,seed=2,grooves=None,h=.05):
    """A floor of stones, wet in its hollows."""
    r=np.random.default_rng(seed); nx,nz=int((x1-x0)/step),int((z1-z0)/step); gx,gz=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(z0,z1,nz)); rows=np.floor(gz/size).astype(int); off=(rows%2)*.5+r.uniform(-.12,.12,4000)[rows%4000]; cx=gx/(size*1.35)+off; ci=np.floor(cx).astype(int); u=np.abs(cx-ci-.5)*2; v=np.abs(gz/size-rows-.5)*2
    e=np.maximum(u**5,v**5); y=h*(1-np.clip((e-.35)/.65,0,1)**1.4); k=r.uniform(0,1,(997,))[(ci*31+rows*57)%997]; y+=k*.014; P=np.c_[gx.ravel(),gz.ravel()*0,gz.ravel()]; y=y.ravel()+noise(P,2.6,4)*.010+noise(P,.35,2)*.035
    if grooves is not None: y=grooves(gx.ravel(),gz.ravel(),y)
    V=np.c_[gx.ravel(),y,gz.ravel()]; i=np.arange(nx*nz).reshape(nz,nx); a,b,c,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); F=np.r_[np.c_[a,c,b],np.c_[b,c,d]]
    b={'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','filename':noisetex(1024,1024,1.5,hue[0],hue[1],seed,1.3),'wrap_mode':'repeat','to_uv':X().scale([.22,.22,1])},'roughness':.30,'specular':.55}}
    mesh(V,F,np.c_[gx.ravel(),gz.ravel()],b); quad([x0,wet,z1],[x1,wet,z1],[x1,wet,z0],[x0,wet,z0],{'type':'twosided','b':{'type':'principled','base_color':rgb('#0b0e18'),'roughness':.04,'specular':.9}})
def sparks(c,n,spread,k=9,col='#ffb04a',up=1.,seed=5,size=.012):
    r=np.random.default_rng(seed)
    for _ in range(n):
        d=r.normal(0,1,3)*np.array(spread); d[1]=abs(d[1])*up; p=np.array(c)+d; v=d/np.linalg.norm(d)+np.array([0,-.5*np.linalg.norm(d),0]); L=r.uniform(.03,.13); tube([p,p+v*L*.5,p+v*L+np.array([0,-L*.12,0])],[size,size*.8,size*.3],paint('#1a0800'),glow(col if r.random()>.3 else '#ffe0a0',k*r.uniform(.5,1.4)),seg=5)
def veil(x0,x1,y0,y1,z,col,k,seed=3,bow=0.,alpha=.5):
    """Falling water, thin and lit from behind."""
    r=np.random.default_rng(seed); w,h=768,1024; a=nd.gaussian_filter(r.standard_normal((h,w)),(90,2.2),mode='wrap')*60+nd.gaussian_filter(r.standard_normal((h,w)),(40,7),mode='wrap')*55+nd.gaussian_filter(r.standard_normal((h,w)),(16,1.1),mode='wrap')*14; a=(a-a.min())/np.ptp(a); b=np.clip((a-.42)*3.0,0,1)**1.5
    c0,c1=np.array(srgb(col)),np.array(srgb('#eafaff')); im=(c0*(.10+.5*a[...,None])+c1*b[...,None]*.75)*k; op=np.clip(alpha*.6+b*.5,0,1)
    n=40; X0=np.linspace(x0,x1,n); V=[];U=[];F=[]
    for j,y in enumerate((y0,y1)):
        for i,x in enumerate(X0): V.append([x,y,z+bow*np.sin(i/(n-1)*np.pi)+.03*np.sin(i*1.3)]); U.append([i/(n-1),j])
    for i in range(n-1): F+=[[i,i+1,n+i],[i+1,n+i+1,n+i]]
    m=mi.TensorXf(im.astype('f4')); o=mi.TensorXf(op[...,None].astype('f4'))
    mesh(V,F,U,{'type':'mask','opacity':{'type':'bitmap','data':o,'raw':True},'b':paint('#000000')},{'type':'bitmap','data':m,'raw':True,'wrap_mode':'clamp'})

def fall(x0,x1,y0,y1,z,col,k,seed=3,bow=0.,alpha=.5,spread=.18):
    """A waterfall: it rolls over a ledge, tears into strands at its sides and widens as it drops."""
    r=np.random.default_rng(seed); w,h=768,1024; g=lambda s:nd.gaussian_filter(r.standard_normal((h,w)),s,mode='wrap')
    a=g((90,2.2))*60+g((40,7))*55+g((16,1.1))*14; a=(a-a.min())/np.ptp(a); b=np.clip((a-.42)*3.0,0,1)**1.5
    yy=np.linspace(0,1,h)[:,None]; xx=np.linspace(0,1,w)[None]; e=g((70,10))*60; side=np.clip((np.minimum(xx,1-xx)-.05+.035*e)/.10,0,1); torn=np.clip((side*1.6-.35+a*.5),0,1)*np.clip(side*3,0,1)
    c0,c1=np.array(srgb(col)),np.array(srgb('#eafaff')); im=(c0*(.10+.5*a[...,None])+c1*b[...,None]*.75)*k; op=np.clip(alpha*.6+b*.5,0,1)*torn
    n=40; X0=np.linspace(0,1,n); L=[(y0,0,1),(y0+(y1-y0)*.5,0,.6)]+[(y1-.45*(1-np.sin(t)),-.55*(1-np.cos(t)),.15*(1-t/1.6)) for t in np.linspace(0,np.pi/2,9)]+[(y1+.03,-1.3,0)]; V=[];U=[];F=[]; cx=(x0+x1)/2; s0=0; prev=None; Y=[]
    for y,dz,sp in L:
        if prev: s0+=np.hypot(y-prev[0],dz-prev[1])
        prev=(y,dz); Y.append(s0)
    for (y,dz,sp),d in zip(L,Y):
        for i,u in enumerate(X0): x=x0+(x1-x0)*u; V.append([cx+(x-cx)*(1+spread*sp),y,z+dz+bow*np.sin(u*np.pi)+.05*np.sin(i*.9+seed)]); U.append([u,d/Y[-1]])
    F=[t for j in range(len(L)-1) for i in range(n-1) for q in [j*n+i] for t in ([q,q+1,q+n],[q+1,q+n+1,q+n])]
    m=mi.TensorXf(im.astype('f4')); o=mi.TensorXf(op[...,None].astype('f4'))
    mesh(np.array(V),F,np.array(U),{'type':'mask','opacity':{'type':'bitmap','data':o,'raw':True,'wrap_mode':'clamp'},'b':paint('#000000')},{'type':'bitmap','data':m,'raw':True,'wrap_mode':'clamp'})
def boulder(c,s,bsdf,seed=0,amp=.3):
    V,F=(lambda q:(np.array(q.vertices),np.array(q.faces)))(trimesh.creation.icosphere(4)); q=noise(V+seed*3.7,1.5,4); V=V*(1+q[:,None]*amp)*np.array(s)+np.array(c); mesh(V,F,V[:,:2]*.5,bsdf)
