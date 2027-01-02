# post.py of the physics street, and then the mist, each cloud at its own distance. python post2.py SCENE ORI K EXP HAZE INK
import sys, json, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
sc,ori,K,ex,hz,ink=sys.argv[1],sys.argv[2],int(float(sys.argv[3])),float(sys.argv[4]),sys.argv[5],float(sys.argv[6])
os.environ['HAZE']=hz
import post
TAG=os.environ.get('TAG',''); f=f'o-{sc}{TAG}-{ori}'; s=post.run(f,f'p-{sc}{TAG}-{ori}.png',ex,K,ink=ink,sat=float(os.environ.get('SAT','1.14')))
J=json.load(open(f+'.json')); M=json.load(open(f'm-{sc}-{ori}.json')); a=np.load(f+'.npy',mmap_mode='r'); dd=np.array(a[...,6]); dd=np.where(dd<=0,999,dd); H,W=dd.shape
o,t,fov=[np.array(q,float) if i<2 else q for i,q in enumerate(J['cam'])]; d=t-o; d/=np.linalg.norm(d); r=np.cross(d,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,d); F=H/2/np.tan(np.radians(fov)/2)
rng=np.random.default_rng(5); N=sum(nd.gaussian_filter(rng.standard_normal((512,512)),q,mode='wrap')*q for q in (6,14,30)); N=(N-N.mean())/N.std()
L=[]
for m in M:
    q=np.array(m[:3])-o; z=q@d
    if z>.3: L.append((z,W/2+q@r/z*F,H/2-q@u/z*F,m[3]/z*F,m[4],np.array(m[5:8])/255.,np.linalg.norm(q)))
for z,x,y,R,al,c,dist in sorted(L,key=lambda l:-l[0]):
    x0,x1,y0,y1=[int(v) for v in (max(0,x-R),min(W,x+R),max(0,y-R),min(H,y+R))]
    if x1<=x0 or y1<=y0: continue
    yy,xx=np.mgrid[y0:y1,x0:x1]; e=np.hypot((xx-x)/R,(yy-y)/R); k=1/max(R/170,.25); n=N[((yy*k+int(x)*3).astype(int))%512,((xx*k+int(y)*5).astype(int))%512]; w=np.clip(1-e*(1+.16*n),0,1); w=w*w*(3-2*w)*al*np.clip(.9+.35*n,.2,1.3)
    w=w*np.clip((dd[y0:y1,x0:x1]-dist)/(.25*R/F*z*2+.15)+.5,0,1); s[y0:y1,x0:x1]=s[y0:y1,x0:x1]*(1-w[...,None])+c*w[...,None]
if os.environ.get('SKETCH'):
    nn=np.array(a[...,3:6]); z=np.where(dd>900,200,dd); e=np.zeros(z.shape)
    for ax in (0,1):
        q=np.roll(nn,-1,ax)-np.roll(nn,1,ax); e=np.maximum(e,np.clip((np.linalg.norm(q,axis=-1)-.30)/.5,0,1)*.8); l=np.abs(np.roll(z,-1,ax)+np.roll(z,1,ax)-2*z)/z; e=np.maximum(e,np.clip((l-.014)/.03,0,1))
    l=s.mean(-1); g=np.abs(l-nd.gaussian_filter(l,1.6*K)); e=np.maximum(e,np.clip(g*5-.10,0,.75)); wob=nd.gaussian_filter(nd.grey_dilation(e,size=(max(1,K-1),max(1,K-1))),.5); pn=rng.standard_normal(l.shape); pn=nd.gaussian_filter(pn,1.1)*2.2; yy,xx=np.mgrid[0:H,0:W]; hat=(np.sin((xx+yy)*2*np.pi/(3.2*K))>.35)*np.clip((.42-nd.gaussian_filter(l,2*K))*2.4,0,.55)
    paper=np.array([.955,.945,.92])*(1+.018*pn[...,None]); tint=nd.gaussian_filter(s,(2*K,2*K,0)); c=paper*(1-.30)+tint*.30*1.05; c=c*(.86+.14*np.clip(l*1.5,0,1))[...,None]; w=np.clip(wob*(.85+.25*pn)+hat*.45,0,.92)[...,None]; s=c*(1-w)+np.array([.16,.17,.27])*w
Image.fromarray((np.clip(s,0,1)*255).astype('uint8')).save(f'p-{sc}{TAG}-{ori}.png')
