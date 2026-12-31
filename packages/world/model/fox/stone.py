"""The same fox out of small stones, and which stone of the floor becomes which stone of the body."""
import numpy as np, sys
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.optimize import linear_sum_assignment
from PIL import Image
pass
rng=np.random.default_rng(2); z=np.load('fine.npz'); V,N=z['V'],z['N']; q=np.load('pos.npz'); pos,ok=q['pos'],q['ok']; S=len(ok); coat=np.array(Image.open('coat.png').convert('RGB')).astype(float)
T=cKDTree(V); left=np.ones(len(V),bool); seeds=[]
for i in rng.permutation(len(V)):
    if left[i]: seeds.append(i); r=1.0 if V[i,1]<8 or V[i,0]>30 else 1.35; left[T.query_ball_point(V[i],r)]=False
seeds=np.array(seeds); P=V[seeds]; t=cKDTree(P); Y,X=np.nonzero(ok); d,i=t.query(pos[Y,X],k=3); gap=d[:,1]-d[:,0]
cy,cx=(lambda k:(Y[k],X[k]))(cKDTree(pos[Y,X]).query(P)[1]); c=gaussian_filter(coat,(3,3,0))[cy,cx]; c=(c-c.mean(1,keepdims=True))*1.12+c.mean(1,keepdims=True); c*=rng.uniform(.86,1.14,len(P))[:,None]
col=c[i[:,0]]; bevel=np.clip(gap/.42,0,1); j=np.clip((gap-.07)/.10,0,1)[:,None]; img=np.zeros((S,S,3)); img[Y,X]=(col*(.82+.24*bevel[:,None]))*j+np.array([66,34,30])*(1-j)
_,(a,b)=distance_transform_edt(~ok,return_indices=True); Image.fromarray(np.clip(img[a,b],0,255).astype('u1')).save('stone.png'); print('stones on the body',len(P))
# the floor
from tiles import X0,Y1,K; from shape import P as parts
f=np.load('tiles.npz')['seeds']; f=f[f[:,0]>=2]; u=np.c_[f[:,1]/K+X0,Y1-f[:,2]/K]
import importlib.util; 
# where each lies in the side view of the living one: part by part, from the drawing to the body
to={'tip':(-56,15),'tail':(-37,26),'rump':(-17,31),'body':(0,31),'chest':(18,31),'head':(28,44.5),'snout':(38,42),'ear1':(25.6,50),'ear2':(25.6,50),'fore1':(10,19),'fore2':(10,19),'hind':(-14,19),'hind2':(-14,19),'paw1':(13,4),'paw2':(13,4),'paw3':(-17,4),'paw4':(-17,4)}
mid=np.array([np.mean(parts[int(r)-2][2],0) for r in f[:,0]]); goal=np.array([to[parts[int(r)-2][0]] for r in f[:,0]])+(u-mid)*3.2; name=np.array([parts[int(r)-2][0] for r in f[:,0]]); side=np.where(np.isin(name,['fore2','paw2','hind2','paw4','ear1']),-1,np.where(np.isin(name,['fore1','paw1','hind','paw3','ear2']),1,0))
n=len(f); sub=P if len(P)>=n else np.vstack([P,P[rng.integers(len(P),size=n-len(P))]]); C=((goal[:,None,0]-sub[None,:,0])**2+(goal[:,None,1]-sub[None,:,1])**2)+np.where(side[:,None]*sub[None,:,2]<-.5,900,0); a,b=linear_sum_assignment(C); src=np.r_[seeds,seeds[rng.integers(len(seeds),size=max(0,n-len(P)))]] if len(P)<n else seeds
B=src[b]; tc=np.array(Image.open('all.png').convert('RGB')).astype(float); fc=gaussian_filter(tc,(4,4,0))[f[:,2].astype(int),f[:,1].astype(int)]
bc=c[np.searchsorted(np.arange(len(seeds)),np.minimum(b,len(seeds)-1))]
np.savez('fly.npz',floor=u[a],body=V[B],bodyN=N[B],fine=B,floorC=fc[a],bodyC=bc,part=f[a,0]); print('stones of the floor',n)
