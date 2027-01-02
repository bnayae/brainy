# python pano.py noon|night K SPP : what stands far around, eight pictures of 60 degrees that pano2.py sews together
import sys; HOUR=sys.argv[1]; KK=float(sys.argv[2]); SPP=int(sys.argv[3]); sys.argv=['pano',HOUR+'up',str(KK),str(SPP)]
from world import *; import kit
from land import high
night=HOUR=='night'
dusk=HOUR=='dusk'
rk,sn=(('#5a4876','#8a6a90'),'#ffd9b8') if dusk else (('#5c6690','#8d93b4'),'#fff3e2') if not night else (('#232d55','#3c4a7a'),'#aebfee')
gr,gg=(('#5a5560','#8a7a62'),'#857a48') if dusk else ((('#5b6f58','#86976a'),'#7d9450') if not night else (('#1e3040','#2d4650'),'#2f4a4a'))
# the high ones ahead, and lower ones all around
peaks([(-34,-92,44,36),(-5,-112,34,30),(34,-98,48,40),(70,-84,36,36),(-72,-80,36,36)],-120,120,-150,-52,rk,sn,.42,7,n=520)
def turned(k,f):
    n0=len(S); f(); R=X().rotate([0,1,0],k)
    for name in list(S)[n0:]: S[name]['to_world']=R
for a,s in ((90,1),(180,2),(270,3)): turned(a,lambda:peaks([(-50,-112,26,36),(-8,-120,32,38),(40,-112,28,36),(78,-100,24,32)],-110,110,-160,-70,rk,sn,.55,7+s,n=300))
for a,s in ((0,0),(90,1),(180,2),(270,3)): turned(a,lambda:ridge(-84,84,-84,-40,17 if a else 15,12+s,gr,'#e8c8a0' if dusk else '#dfe6d0' if not night else '#8fa5c0',.95,.028,n=300,base=-3,green=gg))
r=np.random.default_rng(4); L_=[]
for i in range(300):
    a=r.integers(0,26)/26*2*np.pi+r.normal(0,.075)+.1; d=r.uniform(52,76); L_.append((d*np.sin(a),-1+r.uniform(2,9)*((d-46)/28),-d*np.cos(a),r.uniform(6,11)))
pines(L_,('#4c5a48','#66704c','#7c7c50') if dusk else ('#4a7350','#5b8658','#6f9560') if not night else ('#1c3d40','#264c4a','#17343a'))
g=np.linspace(0,2*np.pi,90); 
sheet(lambda x,z:-1.2+.06*np.maximum(np.hypot(x,z)-36,0),-95,95,-95,95,60,60,lambda x,z,y,s:mixc(L(gg),L(gg)*1.25,np.clip(.5+n2(x,z,.1),0,1)))
if dusk: sun((-.86,-.24,.16),'#ff9a5e',3.0); sun((.5,-.6,-.4),'#ffc9a0',.7); amb('#9a86cc',.60)
elif not night: sun((.62,-.42,-.55),'#ffcf8c',3.6); amb('#a9bbee',.55)
else: sun((.62,-.52,-.55),'#8fb0ff',1.0); amb('#5d72c0',.45)
f=dict(S); f['type']='scene'; f['integrator']={'type':'aov','aovs':'nn:sh_normal,dd:depth,al:albedo','img':{'type':'path','max_depth':4}}
sc=mi.load_dict(f)
for i in range(8):
    a=np.radians(i*45); cam=mi.load_dict({'type':'perspective','fov':66,'fov_axis':'y','far_clip':2000.,'to_world':X().look_at(origin=[0,2.3,2],target=[float(100*np.sin(a)),2.3+38,float(2-100*np.cos(a))],up=[0,1,0]),'film':{'type':'hdrfilm','width':int(620*KK),'height':int(620*KK),'pixel_format':'rgb','rfilter':{'type':'box'}},'sampler':{'type':'independent','sample_count':SPP}})
    np.save(f'/home/user/work/phys/out/pano-{HOUR}-{i}.npy',np.array(mi.render(sc,sensor=cam,spp=SPP,seed=i)).astype('f4')); print(i,flush=True)
