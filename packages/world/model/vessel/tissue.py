# The tissue behind the wall, painted: fibres that cross each other, and the cells between them. It repeats in both directions.
import numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G
S=1024; g=np.random.default_rng(5); y,x=np.mgrid[0:S,0:S]
def per(sx,sy,s): q=np.random.default_rng(s).normal(size=(S,S)); q=G(q,(sy,sx),mode='wrap'); return q/q.std()
lin=lambda h:np.array([int(h[i:i+2],16)/255 for i in (1,3,5)]); ss=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1))
c=lin('#8e3a3c')[None,None]*np.ones((S,S,1)); b=per(40,40,1); c=c+(lin('#5e2136')-c)*(ss(-.2,1.6,-b)*.7)[...,None]; c=c+(lin('#b8594a')-c)*(ss(.1,1.8,b)*.6)[...,None]
# cells between the fibres
for i in range(26):
    px,py,r=g.uniform(0,S),g.uniform(0,S),g.uniform(38,66); dx=(x-px+S/2)%S-S/2; dy=(y-py+S/2)%S-S/2; a=g.uniform(0,3.14); u=(dx*np.cos(a)+dy*np.sin(a))/r/1.5; v=(-dx*np.sin(a)+dy*np.cos(a))/r/.8; d=np.hypot(u,v)+.05*per(30,30,40+i); m=1-ss(.90,1.,d); l=np.clip(.5-.5*(dx+dy*1.2)/r,0,1)
    c=c+(lin('#c96a5c')-c)*(m*.85)[...,None]; c=c+(lin('#f0a484')-c)*(m*(1-ss(.1,1.,d))*l*.6)[...,None]; c=c+(lin('#571a32')-c)*(np.exp(-((d-1.)/.06)**2)*.7)[...,None]; n=np.hypot(u*2.1,v*2.1); c=c+(lin('#7d2c52')-c)*((1-ss(.8,1.,n))*.8)[...,None]
# fibres: each a rope with a light side, lying one over the other
for i in range(34):
    kx,ky=[(1,0),(0,1),(1,1),(1,-1),(2,1),(1,2),(2,-1),(1,-2)][g.integers(8)]; L=np.hypot(kx,ky); t=((x*-ky+y*kx)/S+g.uniform(0,1)+.018*per(70,70,90+i)) ; d=((t+.5)%1-.5)*S/L; w=g.uniform(4,11); m=1-ss(w*.75,w,np.abs(d)); tone=[lin('#e0a07a'),lin('#c97a62'),lin('#efc096'),lin('#b2604f')][g.integers(4)]
    c=c*(1-.45*np.exp(-((d-w*.9)/(w*.8))**2))[...,None]; q=tone*(0.62+.5*np.sqrt(np.clip(1-(d/w)**2,0,1))*np.clip(.75-.45*d/w,0,1.2))[...,None]*(1+.05*per(3,3,200+i))[...,None]; c=c+(q-c)*(m*.94)[...,None]
Image.fromarray((np.clip(c,0,1)*255).astype('u1')).save('b/tissue.png')
