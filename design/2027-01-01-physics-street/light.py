# python light.py N SPP near|far : how much sun and how much sky reaches each point of the ground
import sys; PX=int(sys.argv[1]); SPP=int(sys.argv[2]); W_=sys.argv[3]; WHAT=sys.argv[4]; sys.argv=['light','x','1','8']
from world import *; import kit, pickle
from land import *
x0,x1,z0,z1=(-8,8,-19,11) if W_=='near' else (-44,44,-64,30)
sheet(high,x0-4,x1+4,z0-4,z1+4,420,420,lambda x,z,y,s:np.full((len(x),3),.5),1.,True,0)
T=pickle.load(open('/home/user/work/phys/out/tree.pkl','rb')); blk=paint('#333333')
def put(at,s,ry,key):
    t=T[key]; M=np.array(X().translate(list(map(float,at))).rotate([0,1,0],float(np.degrees(ry))).scale(float(s)).matrix); mesh(t['V'],t['I'],None,blk,None,False,T=M)
    c=t['C']; r=np.random.default_rng(3); n=len(c)*9; p=np.repeat(c[:,:3],9,0)+r.normal(0,.20,(n,3)); a=r.normal(0,1,(n,3)); a/=np.linalg.norm(a,axis=1)[:,None]; u=np.cross(a,[0.,1,.1]); u/=np.linalg.norm(u,axis=1)[:,None]; v=np.cross(a,u); k=.085
    Q=np.stack([p-u*k,p+v*k*.8,p+u*k,p-v*k*.8],1).reshape(-1,3); q=np.arange(n)[:,None]*4; mesh(Q,np.r_[q+np.array([0,1,2]),q+np.array([0,2,3])],None,blk,None,False,T=M)
put((HERO[0],0,HERO[1]),1,0,'hero')
for x,z,s,t in TREES: put((x,Y(x,z)-.05,z),s,t,'tree')
pines([(x,Y(x,z)-.1,z,h) for x,z,h,_ in PINES],('#222222',)*3)
from walls import stones
for c,s,t,_ in stones(): box(c,s,blk,ry=float(np.degrees(t)))
for x,z in LAMPS: tube([(x,Y(x,z),z),(x,Y(x,z)+2.4,z)],.05,blk); ball((x,Y(x,z)+2.5,z),.16,blk)
import drjit as dr
sc=mi.load_dict({**S,'type':'scene'}); Z_=int(PX*(z1-z0)/(x1-x0)); gx,gz=np.meshgrid(x0+(x1-x0)*(np.arange(PX)+.5)/PX,z0+(z1-z0)*(np.arange(Z_)+.5)/Z_); px,pz=gx.ravel(),gz.ravel(); py=high(px,pz)+.03
def go(D,jit,rng):
    a=px+rng.uniform(-.5,.5,len(px))*(x1-x0)/PX; b=pz+rng.uniform(-.5,.5,len(px))*(x1-x0)/PX
    r=mi.Ray3f(mi.Point3f(a.astype('f4'),py.astype('f4'),b.astype('f4')),mi.Vector3f(*[D[:,k].astype('f4') for k in range(3)])); return ~np.array(sc.ray_test(r))
rng=np.random.default_rng(1); out=np.zeros(len(px))
for k in range(SPP):
    if WHAT=='sun': d=SUN+rng.normal(0,.022,(len(px),3))
    else:
        u,v=rng.random((2,len(px))); q=np.sqrt(u); d=np.c_[q*np.cos(2*np.pi*v),np.sqrt(1-u)+1e-3,q*np.sin(2*np.pi*v)]
    out+=go(d/np.linalg.norm(d,axis=1)[:,None],0,rng)
np.save(f'/home/user/work/phys/out/{W_}-{WHAT}.npy',(out/SPP).reshape(Z_,PX).astype('f4')); print('light',W_,WHAT)
