import sys; M='/home/user/brainy/packages/world/model/body'; sys.path.insert(0,M); sys.argv=['x','/tmp/body-src','/home/user/work/anat/dl/dog/dm_control/suite','/tmp/b3']
import numpy as np, anatomy as A
from anatomy import X,Y,Z
D={}
def put(n,parts):
    p,i=A.whole([(q[0],q[1],q[2]) for q in parts]); D[n+'_p']=p.astype('f4'); D[n+'_i']=i.astype('i4'); print(n,len(p),len(i),p.min(0).round(2),p.max(0).round(2))
up=lambda parts:[(n,np.stack([p[:,0],p[:,2],-p[:,1]],1),i) for n,p,i in parts]
put('leap',up(A.dog(A.leap()))); put('still',up(A.dog(A.still()))); put('run',A.human(A.RUN)); f,m=A.flying_fox(); put('fox',f)
STAND=dict(shoulder_l=[(Z,8)],shoulder_r=[(Z,-8)],elbow_l=[(Z,6)],elbow_r=[(Z,-6)],head=[(X,6)])
put('stand',A.human({})); put('sway',A.human(STAND))
REACH=dict(spine=[(X,4)],head=[(X,14)],neck=[(X,6)],shoulder_r=[(X,-62),(Z,-10)],elbow_r=[(X,-38)],wrist_r=[(X,10)],shoulder_l=[(Z,10)],elbow_l=[(X,-16)],hip_l=[(X,-14)],knee_l=[(X,10)],hip_r=[(X,9)],knee_r=[(X,4)])
put('reach',A.human(REACH))
fo,st=A.brain(); put('brain',fo); put('strip',st)
org=A.shapes('organs'); put('brainall',[(l,p,i) for g,l,p,i in org if g in('brain','brainstem','cerebellum')])
for k,v in A.heart().items(): put('heart_'+k,v)
b,s=A.chest(); put('ribs',[q for q in b if 'rib' in q[0] or 'stern' in q[0]]); 
for s_ in 'lr':
  R=[(l,p,i) for g,l,p,i in A.BONES if g=='ribs_'+s_ and 'costal' not in l]; R.sort(key=lambda q:-q[1][:,1].mean()); print([q[0] for q in R]); 
  for k,q in enumerate(R): put(f'rib_{s_}{k}',[q])
V=[(l,p,i) for g,l,p,i in A.BONES if g=='spine_thoracic' and 'disk' not in l]; V.sort(key=lambda q:-q[1][:,1].mean()); print([q[0] for q in V])
for k,q in enumerate(V): put(f'vert{k}',[q])
ves=A.shapes('vessels')
red=[(l,p,i) for g,l,p,i in ves if g.startswith(('arter','aorta','carotid'))]; blue=[(l,p,i) for g,l,p,i in ves if g.startswith(('vein','vena'))]; pul=[(l,p,i) for g,l,p,i in ves if g.startswith('pulm')]
put('art',red); put('ven',blue); put('pul',pul); put('coro',[(l,p,i) for g,l,p,i in ves if g.startswith('coron')])
put('hwall',[(l,p,i) for g,l,p,i in org if g=='heart' and l.startswith('wall')])
put('skull',[(l,p,i) for g,l,p,i in A.BONES if g in('skull','mandible','teeth') or 'skull' in g])
import collections; print(collections.Counter(b[0] for b in A.BONES))
np.savez('/tmp/b3/body.npz',**D)
