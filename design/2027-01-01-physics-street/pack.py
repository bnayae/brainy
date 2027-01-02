# python pack.py : puts all of it into packages/world/assets/town/physics
import sys; sys.argv=['pack','x','1','8']
import gzip,json,struct,os,pickle,math,subprocess
import numpy as np; from PIL import Image; from scipy import ndimage as nd
from land import *; from walls import stones
TOWN='/home/user/brainy/packages/world/assets/town'; OUT=TOWN+'/physics'; os.makedirs(OUT,exist_ok=True)
T=pickle.load(open('out/tree.pkl','rb')); parts=[]
# what falls needs free air before and behind it: nothing of the big tree hangs low over the path
low=lambda v:((v[:,0]+HERO[0]<1.0)&(v[:,1]<4.15))|((v[:,0]+HERO[0]<1.75)&(v[:,1]<3.0))
h=T['hero']; h['C']=[c for c in h['C'] if not (c[0]+HERO[0]<1.9 and c[1]<(4.5 if c[0]+HERO[0]<1.1 else 3.9))]; h['C']=[c for c in h['C'] if not ((c[0]+HERO[0]<1.5 and c[1]>4.9) or (c[0]+HERO[0]<2.6 and c[1]>5.5))]; h['A']=[c for c in h['A'] if not (c[0]+HERO[0]<1.5 and c[1]<4.3)]
v=np.asarray(h['V']); h['I']=np.asarray(h['I']).reshape(-1,3); h['I']=h['I'][~low(v)[h['I']].any(1)]
def add(name,sheet,P,U,I,S=None,live=True,spots=((0,0,0,0),)):
    P=np.asarray(P,float); parts.append(dict(name=name,sheet=sheet,spots=[list(map(float,s)) for s in spots],live=live,P=P,U=np.asarray(U,float),I=np.asarray(I).reshape(-1),S=np.full(len(P),255) if S is None else S)); print(f'{name:10}{len(P):6} points{len(np.asarray(I).reshape(-1))//3:7} triangles')
def line(a,b,n,mid,tight):
    # close together around `mid`, and far apart where nobody walks
    t=np.linspace(np.arcsinh((a-mid)/tight),np.arcsinh((b-mid)/tight),n); return mid+np.sinh(t)*tight
xs,zs=line(-46,46,56,0,9),line(-64,34,74,-9,13); gx,gz=np.meshgrid(xs,zs); y=high(gx.ravel(),gz.ravel()); y=np.where((np.abs(gx.ravel())<4)&(gz.ravel()>-12.6)&(gz.ravel()<15),0,y)
i=np.arange(len(y)).reshape(len(zs),len(xs)); a,b,e,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel()
add('land','near',np.c_[gx.ravel(),y,gz.ravel()],np.zeros((len(y),2)),np.r_[np.c_[a,e,b],np.c_[b,e,d]])
for k in ('hero','tree'): t=T[k]; add(k,'leaves',t['V'],t['U'],t['I'])
# a worn stone, in three shapes; one metre each way
def stone(seed):
    r=np.random.default_rng(seed); g=np.array([-1,-.80,.80,1]); V=[];F=[];U=[];n=4
    for ax in range(3):
        for sg in (-1,1):
            p,q=np.meshgrid(g,g,indexing='ij'); v=np.zeros((16,3)); o=[i for i in range(3) if i!=ax]; v[:,ax]=sg; v[:,o[0]]=p.ravel(); v[:,o[1]]=q.ravel(); k=len(V)*16; V.append(v); U.append(np.c_[p.ravel(),q.ravel()])
            q4=[(5,9,6,10),(0,12,5,9),(15,3,10,6),(3,0,6,5),(12,15,9,10)]
            for a_,b_,c_,d_ in q4:
                w=[k+a_,k+b_,k+c_,k+d_]; t=[[w[0],w[1],w[2]],[w[2],w[1],w[3]]]; fl=(sg>0)!=(ax!=1); F+=[x[::-1] if fl else x for x in t]
    V=np.concatenate(V); inner=np.clip(V,-.80,.80); d=V-inner; l=np.linalg.norm(d,axis=1,keepdims=True); V=inner+d/np.maximum(l,1e-6)*.20
    key=np.round(V*50).astype(int)@np.array([1,1000,1000000]); _,inv=np.unique(key,return_inverse=True); off=r.normal(0,.035,(inv.max()+1,3)); V=(V+off[inv.ravel()])*.5
    return V,np.concatenate(U),np.array(F)
for k in range(3): add(f'stone-{k}','leaves',*stone(k+3))
def read(where):
    b=gzip.open(f'{TOWN}/{where}/place.bin').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); k={'uint8':np.uint8,'uint16':np.uint16,'uint32':np.uint32}; return h,lambda e:np.frombuffer(b,k[e['type']],e['size'][0],4+n+e['at'])
def lent(where,name,spots,live=False):
    h,get=read(where); i=next(i for i,p in enumerate(h['place']['parts']) if p['name']==name); p=h['place']['parts'][i]; real=lambda k,m:get(h[f'{k}{i}']).reshape(-1,len(m[0]))*np.array(m[1])+np.array(m[0]); add(name,p['sheet'],real('P',p['at']),real('U',p['on']),get(h[f'I{i}']),get(h[f'S{i}']),live,spots); return h['place']
GATE=(0.,11.6,math.pi); home=lent('rain','gate',[[GATE[0],0,GATE[1],GATE[2]]]); lamp=lent('square','lamp',[[x,Y(x,z)-.02,z,0] for x,z in LAMPS],True)
# what stops one at it, and the camera too, which sees through its opening
g0=read('biology')[0]['place']['gates'][0]; by=GATE[2]-g0['turn']
def moved(v): dx,dz=v[0]-g0['x'],v[1]-g0['z']; return [GATE[0]+dx*math.cos(by)+dz*math.sin(by),GATE[1]-dx*math.sin(by)+dz*math.cos(by),v[2]+by,*v[3:]]
STOPS={k:[moved(v) for v in g0['stops'][k]] for k in ('boxes','solids')}
def write(path,head,parts):
    slots,listed={},[]
    for i,p in enumerate(parts):
        on=[]
        for k in ('P','U'):
            lo,hi=p[k].min(0),p[k].max(0); step=np.where(hi>lo,(hi-lo)/65535,1); slots[f'{k}{i}']=np.round((p[k]-lo)/step).astype('<u2').ravel(); on.append([lo.tolist(),step.tolist()])
        slots[f'S{i}']=np.asarray(p['S']).astype('uint8').ravel(); slots[f'I{i}']=np.asarray(p['I']).astype('<u4' if len(p['P'])>65535 else '<u2').ravel()
        listed.append({'name':p['name'],'sheet':p['sheet'],'spots':p['spots'],'at':on[0],'on':on[1],**({'live':True} if p['live'] else {})})
    head,at={'place':{**head,'parts':listed}},0
    for k,v in slots.items(): head[k]={'at':at,'type':v.dtype.name,'size':[len(v)]}; at+=-(-v.nbytes//4)*4
    text=json.dumps(head,separators=(',',':'),ensure_ascii=False).encode(); text+=b' '*(-len(text)%4); body=b''.join(v.tobytes()+b'\0'*(-v.nbytes%4) for v in slots.values())
    open(path,'wb').write(gzip.compress(struct.pack('<I',len(text))+text+body,9,mtime=0))
r3=lambda v:[round(float(q),3) for q in v]
ST=[[*r3(c),*r3(s),round(float(t),3),*( [k,0] if not isinstance(k,tuple) else [k[0],round(float(k[1]),3)])] for c,s,t,k in stones()]
def img(a,f,q,size=None,sub='4:2:0'):
    im=a if isinstance(a,Image.Image) else Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8')); im=im.resize(size,Image.LANCZOS) if size else im; im.save(f'{OUT}/{f}.avif',quality=q,subsampling=sub,speed=4); print(f,im.size,os.path.getsize(f'{OUT}/{f}.avif')//1000,'KB')
for h in ('noon','night'): img(Image.open(f'out/{h}.png'),h,58)
img(Image.open('out/leaves.png'),'leaves',58)
BOX=dict(near=(-8,8,-19,11),far=(-44,44,-64,30))
for w,(x0,x1,z0,z1) in BOX.items():
    a,b=[nd.gaussian_filter(np.load(f'out/{w}-{k}.npy'),s) for k,s in (('sun',.9),('sky',2.2))]; h,n=a.shape; X_,Z_=np.meshgrid(x0+(x1-x0)*(np.arange(n)+.5)/n,z0+(z1-z0)*(np.arange(h)+.5)/h); img(np.stack([a,b,path(X_.ravel(),Z_.ravel()).reshape(h,n)],-1),w,55,(n*3//4,h*3//4) if w=='near' else (n//2,h//2),'4:4:4')
head=dict(pictures=['near','far','noon','night','leaves','grass','paving','things','globe','gate'],boxes={},cards=[],numbers=[],cables=[],lamps=[],lights=[],
 floor=dict(side=2,map='paving',dry=True,paint='vec3 c=vec3(0.);discard;'),
 mood=dict(day=True,mist=[.75,.85,.95],shade=[1.1,1.1,1.1],dark=[.62,.6,.68],warm=[1,1,1],top=[.1,.3,.7]),start=[0,2.4,0],
 walk=dict(room=[-2.35,2.5,-12.4,14.8],posts=[[HERO[0],HERO[1],.45],*[[x,z,.2] for x,z in LAMPS[:4]]],boxes=[],solids=[]),
 gates=[dict(to='square',x=GATE[0],z=GATE[1],turn=GATE[2],stops=STOPS)],hole=home['hole'],
 orchard=dict(hero=[HERO[0],0,HERO[1]],trees=[[x,round(Y(x,z)-.05,3),z,s,t] for x,z,s,t in TREES],firs=[[x,round(Y(x,z)-.12,3),z,h,k] for x,z,h,k in PINES],stones=ST,lamps=[[x,round(Y(x,z),3),z] for x,z in LAMPS],bundles={k:[r3(c) for c in T[k]['C']] for k in T},apples={k:[r3(c) for c in T[k]['A']] for k in T},crown={k:r3(T[k]['M']) for k in T},box=BOX,top=[TOP[0],HIGH,TOP[1]],sun=r3(SUN)))
G=[]; rr=np.random.default_rng(11)
n=60000; x,z=rr.uniform(-12,12,n),rr.uniform(-24,12,n); ok=rr.random(n)<(1-path(x,z))*ss(1.45,1.9,dp(x,z))*(.25+.75*ss(-.2,.35,n2(x,z,.8,2,4)))*ss(19,9,np.hypot(x*1.3,z+4))*(.5+.5*ss(4,1.9,dp(x,z))); g=np.c_[x,high(x,z),z][ok][:1700]; head['orchard']['grass']=[r3(p) for p in g]; print('grass',len(g),ok.sum())
write(f'{OUT}/place.bin',head,parts); print('place.bin',os.path.getsize(f'{OUT}/place.bin')//1000,'KB; all',sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))//1000)
