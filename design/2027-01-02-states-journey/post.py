# Takes the noise away, and draws it as the rest of the game: ink at the edges, calm areas of colour, light that spreads.
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
import pyoidn, os
HAZE=float(os.environ.get('HAZE','.34'))
def denoise(c,al,nn):
    import pyoidn as o
    d=o.Device(); d.commit(); f=o.Filter(d,'RT')
    c,al,nn=[np.ascontiguousarray(x.astype('f4')) for x in (c,al,nn)]; r=np.zeros_like(c)
    f.set_image('color',c,o.OIDN_FORMAT_FLOAT3,*c.shape[:2][::-1]); f.set_image('albedo',al,o.OIDN_FORMAT_FLOAT3,*c.shape[:2][::-1]); f.set_image('normal',nn,o.OIDN_FORMAT_FLOAT3,*c.shape[:2][::-1]); f.set_image('output',r,o.OIDN_FORMAT_FLOAT3,*c.shape[:2][::-1]); f.set_bool('hdr',True); f.commit(); f.execute(); return r
def kuwahara(a,r):
    best=None; out=np.zeros_like(a); k=r+1
    for dy in (-1,1):
        for dx in (-1,1):
            o=(dy*(r//2),dx*(r//2)); m=np.stack([nd.uniform_filter(a[...,i],k) for i in range(3)],-1); s=sum(nd.uniform_filter(a[...,i]**2,k)-m[...,i]**2 for i in range(3)); m=np.roll(m,o,(0,1)); s=np.roll(s,o,(0,1))
            if best is None: best=s; out=m
            else: q=s<best; out[q]=m[q]; best=np.where(q,s,best)
    return out
def tone(x): x=np.maximum(x,0)*.9; return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
def run(f,out,exp=1.,K=3,sat=1.12,bloom=.5,ink=.42,lift=(.012,.010,.022)):
    a=np.load(f+'.npy'); c,nn,dd,al=a[...,:3],a[...,3:6],a[...,6],a[...,7:10]; c=np.minimum(np.nan_to_num(c),60)
    try: c=denoise(c,np.clip(al,0,1),nn)
    except Exception as e: print('no denoiser',repr(e)[:200])
    c=c*exp+np.array(lift); lum=c.max(-1,keepdims=True); hot=c*np.clip((lum-.9)/1.6,0,1); hot=hot/np.maximum(1,hot.max(-1,keepdims=True)/5)
    b=sum(np.stack([nd.gaussian_filter(hot[...,i],s*K) for i in range(3)],-1)*w for s,w in ((2,.35),(7,.3),(22,.35))); s=c+b*bloom; s=tone(s)**(1/2.2)
    g=s.mean(-1,keepdims=True); s=np.clip(g+(s-g)*sat,0,1); kw=max(2,int(1.3*K)); s=kuwahara(s,kw)*.5+s*.5
    hz=np.clip((np.where(dd<=0,26,dd)-7)/16,0,1)**1.2*HAZE; col=np.stack([nd.gaussian_filter(np.minimum(s[...,i],.9),26*K) for i in range(3)],-1)*.55+np.array([.20,.19,.36])*.45; s=s*(1-hz[...,None])+col*1.12*hz[...,None]
    yy,xx=np.mgrid[0:s.shape[0],0:s.shape[1]]; cx0,cy0,cx1,cy1=[float(v) for v in os.environ.get('CROP','0,0,1,1').split(',')]; vg=((cx0+(cx1-cx0)*xx/s.shape[1]-.5)**2*1.0+(cy0+(cy1-cy0)*yy/s.shape[0]-.48)**2*.8); s=s*(1-np.clip(vg-.06,0,1)*float(os.environ.get('VIG','1')))[...,None]
    # ink: where the direction of a surface changes, or how far it is
    z=np.where(dd<=0,200,dd); ed=np.zeros(z.shape); w=1
    n=nd.gaussian_filter(nn,(.7,.7,0))
    for ax in (0,1): 
        d=np.roll(n,-w,ax)-np.roll(n,w,ax); e1=np.linalg.norm(d,axis=-1); l=np.abs(np.roll(z,-w,ax)+np.roll(z,w,ax)-2*z)/z; ed=np.maximum(ed,np.maximum(np.clip((e1-.28)/.5,0,1)*.75,np.clip((l-.018)/.05,0,1)))
    if os.environ.get('ROCKS'):   # far away the edge between rock and snow has a line of its own, as in the drawing
        q=nd.gaussian_filter(np.clip(al,0,1).mean(-1),.55*K); g_=nd.gaussian_gradient_magnitude(q,.5*K)*K; line=np.clip((g_-.075)/.06,0,1)*(z>21)*(z<84); line*=q<nd.gaussian_filter(q,1.6*K)+.02; line*=nd.minimum_filter(q,int(5*K)|1)<.34;   # ice and wet snow have none
        rock=nd.maximum_filter(line,1)
    ed=nd.gaussian_filter(nd.grey_dilation(ed,size=(K,K)),.55); fade=np.clip(1.25-z/40,.25,1); bright=np.clip(1-(lum[...,0]-1.0)/1.4,.12,1); small=nd.uniform_filter(ed,9*K); ed=np.clip(ed*fade*bright*ink*np.clip(1.25-small*1.5,.35,1),0,.88)[...,None]
    s=s*(1-ed)+np.array([.055,.04,.085])*ed
    if os.environ.get('ROCKS'): r_=(nd.gaussian_filter(rock,.3*K)*.74)[...,None]; s=s*(1-r_)+np.array([.16,.13,.27])*r_
    Image.fromarray((np.clip(s,0,1)*255).astype('uint8')).save(out); return s
if __name__=='__main__': run(sys.argv[1],sys.argv[2],float(sys.argv[3]) if len(sys.argv)>3 else 1.,int(sys.argv[4]) if len(sys.argv)>4 else 3)
