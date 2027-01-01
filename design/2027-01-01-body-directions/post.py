"""post.py NAME [exposure] [bloom] [ink] [sat] : light, lines and paint -> /tmp/b3/NAME.png"""
import sys,bpy,numpy as np; from scipy import ndimage as N; from PIL import Image
n=sys.argv[1]; A=[float(v) for v in sys.argv[2:]]+[None]*6; ex,bl,ink,sat,pa=(A[0] or 1),(1 if A[1] is None else A[1]),(1 if A[2] is None else A[2]),(1.15 if A[3] is None else A[3]),(1 if A[4] is None else A[4])
def exr(f): i=bpy.data.images.load(f); w,h=i.size; i.colorspace_settings.name='Non-Color'; a=np.empty(w*h*4,'f4'); i.pixels.foreach_get(a); return a.reshape(h,w,4)[::-1,:,:3]
c=np.maximum(np.nan_to_num(exr(f'/tmp/b3/{n}.exr')),0)*ex; H,W=c.shape[:2]; u=max(H,W)/2340
G=lambda a,s:N.gaussian_filter(a,(s,s,0))
# a brush: the calmest of eight strokes around every point
def brush(c,r):
    l=np.log1p(c*6); y=l.mean(2); best=None
    for k in range(8):
        t=k*np.pi/4; d=(np.sin(t)*r*.7,np.cos(t)*r*.7); m=N.shift(N.gaussian_filter(l,(r*.45,r*.45,0)),(*d,0),order=1,mode='nearest'); q=N.shift(N.gaussian_filter(y*y,r*.45),d,order=1,mode='nearest'); v=np.maximum(q-m.mean(2)**2,0)+1e-5; w=(1/v**4)[...,None].astype('f8')
        best=(w*m,w) if best is None else (best[0]+w*m,best[1]+w)
    return np.expm1(best[0]/best[1]).astype('f4')/6
if pa: c=c*(1-.8*pa)+brush(c,4.2*u)*.8*pa
if ink:
    i=exr(f'/tmp/b3/{n}-ink.exr'); nx,ny,d=i[...,0],i[...,1],i[...,2]
    def lap(a,s): a=N.gaussian_filter(a,s); return np.hypot(N.sobel(a,0),N.sobel(a,1))/8
    hole=d<=1e-6; dd=np.where(hole,1/300,d); gl=np.hypot(N.sobel(dd,0),N.sobel(dd,1))/8/dd; gn=np.hypot(lap(nx,.9),lap(ny,.9))
    far=np.clip(dd*26,0,1)**.5                                             # lines get thin far away
    e=np.maximum(np.clip((gl-.03)/.10,0,1),np.clip((gn-.055)/.10,0,1)*.85); e=N.gaussian_filter(N.maximum_filter(e,int(2+2*u)),.8*u+.3)*far; e=np.clip(e*1.15,0,1); e=e[:H*2,:W*2].reshape(H,2,W,2).mean((1,3))[...,None]
    hot=np.clip(c.max(2,keepdims=True)-1.1,0,1); c=c*(1-e*ink*.92*(1-hot*.8))+np.array([.006,.004,.014])*e*ink
b=np.maximum(c-.9,0); b=np.minimum(b,14); bloom=G(b,6*u)*.35+G(b,22*u)*.35+G(b,70*u)*.35+G(b,190*u)*.22; c=c+bloom*bl*.62
c=c*1.0; L=c@[.2126,.7152,.0722]; c=np.maximum(L[...,None]+(c-L[...,None])*sat,0)
t=lambda x:(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14)                         # film curve
m=c.max(2,keepdims=True); k=t(m*.8)/np.maximum(m,1e-6); soft=c*k; chan=t(c*.8); o=np.clip(soft*.5+chan*.5,0,1); o=np.clip((o-.004)*1.02,0,1); o=np.where(o<=.0031308,o*12.92,1.055*np.power(np.maximum(o,1e-9),1/2.4)-.055)
yy,xx=np.mgrid[-1:1:H*1j,-1:1:W*1j]; o=o*(1-.20*np.clip(xx**2*.6+yy**2*.6-.25,0,1))[...,None]; g=np.random.default_rng(1).normal(0,.008,(H,W,1)); o=np.clip(o+g,0,1)
Image.fromarray((o*255+.5).astype('u1')).save(f'/tmp/b3/{n}.png')
