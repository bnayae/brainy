# python pano2.py : sews the eight pictures to one around, the front with more points. u: front +-60 degrees take .6 of it.
import numpy as np, sys; from PIL import Image; from scipy import ndimage as nd
from post import denoise, tone, kuwahara
W,H=4096,600; FR=60.; SH=.6; LO,HI=-8.,36.
u=(np.arange(W)+.5)/W*2-1; az=np.where(np.abs(u)<SH,u/SH*FR,np.sign(u)*(FR+(np.abs(u)-SH)/(1-SH)*(180-FR)))
el=HI-(np.arange(H)+.5)/H*(HI-LO)
A,E=np.radians(np.meshgrid(az,el)); D=np.stack([np.sin(A)*np.cos(E),np.sin(E),-np.cos(A)*np.cos(E)],-1)
t=np.degrees(np.arctan2(38,100))
for hour in sys.argv[1:] or ('noon','night'):
    out=np.zeros((H,W,3)); wt=np.zeros((H,W,1)); cov=np.zeros((H,W,1))
    for i in range(8):
        a=np.load(f'out/pano-{hour}-{i}.npy'); hit=(a[...,6]>0).astype('f4'); c=np.nan_to_num(np.minimum(a[...,:3],40)); c=denoise(c,np.clip(a[...,7:10],0,1),a[...,3:6]); idx=nd.distance_transform_edt(hit<.5,return_indices=True,return_distances=False); c=c[tuple(idx)]; n=len(c)
        q=np.radians(i*45); f=np.array([np.sin(q)*100,38,-np.cos(q)*100.]); f/=np.linalg.norm(f); r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); up=np.cross(r,f); F=n/2/np.tan(np.radians(33))
        z=D@f; x=n/2+(D@r)/np.maximum(z,1e-3)*F-.5; y=n/2-(D@up)/np.maximum(z,1e-3)*F-.5; ok=(z>.1)&(x>1)&(x<n-2)&(y>1)&(y<n-2); w=np.where(ok,np.clip(np.minimum(np.minimum(x,n-x),np.minimum(y,n-y))/60,0.01,1),0)[...,None]
        s=np.stack([nd.map_coordinates(c[...,k],[y,x],order=1,mode='nearest') for k in range(3)],-1); out+=s*w; wt+=w; cov+=nd.map_coordinates(nd.gaussian_filter(hit,.5),[y,x],order=1,mode='nearest')[...,None]*w
    bad=wt[...,0]<1e-6; im=out/np.maximum(wt,1e-6); print(hour,'empty',bad.mean())
    s=tone(im*(1.05 if hour=='noon' else 1.2 if hour=='dusk' else 1.15)+np.array([.012,.010,.022]))**(1/2.2); g=s.mean(-1,keepdims=True); s=np.clip(g+(s-g)*1.12,0,1); s=kuwahara(s,3)*.55+s*.45
    cov/=np.maximum(wt,1e-6)
    # the sky of the street of tables, twice around, with other clouds where it meets itself
    S_=np.asarray(Image.open('/home/user/brainy/packages/world/assets/town/times/sky.avif').convert('RGB')).astype('f4')/255; S_=S_[:int(len(S_)*.655)]; h,w=S_.shape[:2]
    def sky(az,el): p=np.abs(((az/180+.5+.06)+1)%2-1); v=(1-np.clip((el+3)/40,0,1)**.92)*(h-1); return np.stack([nd.map_coordinates(S_[...,k],[v,p*(w-1)],order=1,mode='nearest') for k in range(3)],-1),p
    if hour=='dusk':
        # the sky of the forge, above its sea: where the sun goes down is to the right, and it is colder across from there
        S_=np.asarray(Image.open('/home/user/brainy/packages/world/assets/town/forge/sky.avif').convert('RGB')).astype('f4')/255; S_=S_[:int(len(S_)*.915)]; h,w=S_.shape[:2]
        def sky(az,el): p=np.abs((.49+(az-90)/180+1)%2-1); v=(1-np.clip((el+1)/37,0,1)**1.55)*(h-1); return np.stack([nd.map_coordinates(S_[...,k],[v,p*(w-1)],order=1,mode='nearest') for k in range(3)],-1),p*0+.5
    a_,e_=np.meshgrid(az,el); k,p=sky(a_,e_); k2,_=sky(a_+83,e_); m=np.minimum(p,1-p); q=((1-np.clip((m-.06)/.14,0,1)))[...,None]; q=q*q*(3-2*q); k=k*(1-q)+k2*q
    if hour=="dusk": k=np.clip(k*1.12,0,1)*(1-.30*np.clip((np.abs((a_-90+180)%360-180)-60)/110,0,1)[...,None]*np.array([1.,.75,.2]))
    elif hour=='night':
        l=(k@np.array([.35,.5,.15]))[...,None]; k=np.array([.035,.06,.19])*(1-l)+np.array([.50,.66,.98])*np.clip((l-.16)*1.15,0,1)**1.25+np.array([.0,.01,.05]); r=np.random.default_rng(2)
        for _ in range(900):
            x,y=int(r.integers(2,W-2)),int(r.integers(2,int(H*.62))); b=r.uniform(.25,1)**2*np.clip(1-l[y,x,0]*2.2,0,1); k[y,x]+=b; k[y,x+1]+=b*.5; k[y+1,x]+=b*.5
    else:
        # by day there are no stars, and the blue is that of noon
        k=np.stack([nd.median_filter(k[...,c],9) for c in range(3)],-1); k=np.clip(k*np.array([1.02,1.06,1.0])+np.array([.10,.20,.27])*(1-.55*k.mean(-1,keepdims=True)),0,1)
    cov=np.clip(cov,0,1); s=s*cov+k*(1-cov); top=k[:6].mean((0,1)); print('top',hour,top.round(3).tolist())
    E0=np.clip((e_-28)/8,0,1)[...,None]; s=s*(1-E0)+top*E0
    # more air before what is far and low
    e=np.degrees(E)[...,None]; hz=np.clip(1-(e+1)/15,0,1)*(.30 if hour=='noon' else .22); s=s*(1-hz)+np.array([.72,.79,.90] if hour=='noon' else [.86,.62,.62] if hour=='dusk' else [.13,.19,.38])*hz
    Image.fromarray((np.clip(s,0,1)*255).astype('uint8')).save(f'out/{hour}.png')
