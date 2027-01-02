# python cards.py I SPP : one of the six things of the atlas, seen from afar with a soft light. 0-3 bundles of apple leaves, 4-5 firs
import sys; I=int(sys.argv[1]); SPP=int(sys.argv[2]); sys.argv=['cards',str(I),'1','8']
from world import *
sun((.55,-.75,-.45),'#fff0d8',2.3); amb('#c9d4ff',.62)
if I<4:
    r=np.random.default_rng(30+I); cols=('#4a7a30','#639638','#8fb045','#35602a','#aebf52'); N_=165
    for s in range(7): a=r.uniform(0,6.28); e=np.array([.30*np.cos(a),.30*np.sin(a),r.uniform(-.1,.1)]); tube(curve([(0,0,0),e*.5+r.normal(0,.04,3),e],6),[.010]*13,paint('#5b4630'),seg=5)
    q=r.normal(0,1,(N_,3)); q/=np.linalg.norm(q,axis=1)[:,None]; c=q*(r.random(N_)**.45)[:,None]*np.array([.40,.37,.24]); g=r.integers(len(cols),size=N_)
    for i,cc in enumerate(cols):
        p=c[g==i]; n=len(p); nn=r.normal(0,.7,(n,3))+np.array([-.2,.55,1.0]); nn/=np.linalg.norm(nn,axis=1)[:,None]; d=p/np.maximum(np.linalg.norm(p,axis=1)[:,None],.05)+r.normal(0,.6,(n,3)); u=d-nn*(d*nn).sum(1)[:,None]; u/=np.linalg.norm(u,axis=1)[:,None]; v=np.cross(nn,u); s=(r.uniform(.8,1.25,n)*.095)[:,None]
        # a leaf with a point and a fold
        Q=np.stack([p-u*s,p-u*s*.35+v*s*.46+nn*s*.14,p+u*s*.35+v*s*.38+nn*s*.10,p+u*s*1.15,p+u*s*.35-v*s*.38+nn*s*.10,p-u*s*.35-v*s*.46+nn*s*.14,p+u*s*.1],1).reshape(-1,3); q_=np.arange(n)[:,None]*7
        mesh(Q,np.concatenate([q_+np.array(t) for t in ((0,6,1),(1,6,2),(2,6,3),(3,6,4),(4,6,5),(5,6,0))]),None,{'type':'twosided','b':{'type':'principled','base_color':rgb(cc),'roughness':.5,'specular':.45}},None,False)
    o,hh,ww=[0,0,4],.5,1.
else:
    pines([(0,0,0,7.)],('#3d6a4a','#4d7d55','#2f5740'),seed=I*3); o,hh,ww=[0,3.55,20],3.6,1.
f=dict(S); f['type']='scene'; f['integrator']={'type':'aov','aovs':'nn:sh_normal,dd:depth,al:albedo','img':{'type':'path','max_depth':5}}
asp=1. if I<4 else .5; px=768
f['sensor']={'type':'orthographic','to_world':X().look_at(origin=o,target=[0,o[1],0],up=[0,1,0]).scale([hh*asp,hh*asp,1]),'film':{'type':'hdrfilm','width':int(px*asp),'height':px,'pixel_format':'rgb','rfilter':{'type':'box'}},'sampler':{'type':'independent','sample_count':SPP}} if I<4 else {'type':'perspective','fov':2*np.degrees(np.arctan(3.6/20)),'fov_axis':'y','to_world':X().look_at(origin=o,target=[0,o[1],0],up=[0,1,0]),'film':{'type':'hdrfilm','width':int(px*asp),'height':px,'pixel_format':'rgb','rfilter':{'type':'box'}},'sampler':{'type':'independent','sample_count':SPP}}
np.save(f'/home/user/work/phys/out/card-{I}.npy',np.array(mi.render(mi.load_dict(f),spp=SPP)).astype('f4'))
