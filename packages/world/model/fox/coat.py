"""Paints the coat: every dot of the picture knows where on the fox it is, which way the hair lies there, and what colour grows there."""
import numpy as np, sys
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, gaussian_filter
from PIL import Image
from flow import flow, H
from body import HEAD
S=int(sys.argv[1]) if len(sys.argv)>1 else 1024
fine=np.load('fine.npz'); L=np.load('light.npz'); V,F,UV,N=L['V'],L['F'],L['UV'],L['N']
fv,fn=fine['V'],fine['N']; ff=flow(fv,fn); np.save('flow.npy',ff); tree=cKDTree(fv)
def raster(S):
    pos=np.zeros((S,S,3)); ok=np.zeros((S,S),bool)
    for t in range(len(F)):
        a=UV[t]*[S,-S]+[0,S]; lo=np.maximum(np.floor(a.min(0)-1).astype(int),0); hi=np.minimum(np.ceil(a.max(0)+1).astype(int),S-1)
        if (hi<lo).any(): continue
        X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); e1,e2=a[1]-a[0],a[2]-a[0]; D=e1[0]*e2[1]-e1[1]*e2[0]
        if abs(D)<1e-9: continue
        q0,q1=X+.5-a[0,0],Y+.5-a[0,1]; b=(q0*e2[1]-q1*e2[0])/D; c=(q1*e1[0]-q0*e1[1])/D; m=(b>=-.02)&(c>=-.02)&(b+c<=1.02); p=V[F[t]]
        pos[Y[m],X[m]]=p[0]+b[m][:,None]*(p[1]-p[0])+c[m][:,None]*(p[2]-p[0]); ok[Y[m],X[m]]=True
    return pos,ok
rng=np.random.default_rng(4); G=rng.random((64,64,64)).astype(np.float32)
def noise(p):
    i=np.floor(p).astype(int); f=p-i; f=f*f*(3-2*f); r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r=r+G[(i[:,0]+a)&63,(i[:,1]+b)&63,(i[:,2]+c)&63]*np.where(a,f[:,0],1-f[:,0])*np.where(b,f[:,1],1-f[:,1])*np.where(c,f[:,2],1-f[:,2])
    return r
def hair(p,size,long,steps=9):
    """Noise that is pulled out along the way the hair lies: strokes."""
    r=0; 
    for sgn in (1,-1):
        q=p.copy()
        for _ in range(steps):
            r=r+noise(q/size); _,i=tree.query(q); q=q+sgn*ff[i]*long/steps
    return r/(2*steps)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def even(v): o=np.argsort(np.argsort(v)); return o/len(v)     # spread evenly from 0 to 1
hexc=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
def coat(p,n,f):
    x,y,z=p[:,0],p[:,1],np.abs(p[:,2]); c0,c,s=map(np.array,HEAD); h=(p-c)/s+c0; hx,hy,hz=h[:,0],h[:,1],np.abs(h[:,2])
    st=even(hair(p,.55,2.6)); big=even(hair(p,1.5,5.)); j=(big-.5)*2+(st-.5)*1.4                  # the edge between two colours is made of hair
    orange,light,back,cream,white,sock,ink=map(hexc,('#e07a2c','#f2a24e','#b4521f','#f4dfc0','#fff6e8','#33232a','#1d151b'))
    col=np.tile(orange,(len(p),1)); mix=lambda c,w:col*(1-w[:,None])+c*w[:,None]
    onhead=ss(17,23,x)*ss(33,40,y)
    up=n[:,1]; col=mix(back,ss(.25,.95,up+j*.16)*(1-onhead*.75)*.85*ss(20,30,y)); col=mix(light,ss(.15,-.5,up+j*.1)*.8)
    # belly, chest and throat
    bel=ss(.05,-.55,up+j*.18)*ss(-13,-6,x)*ss(1.,.4,ss(24,30,y)); col=mix(cream,bel*.95)
    bib=ss(5.6,3.2,z+j*.8)*ss(12,16.5,x+j)*ss(.1,.5,n[:,0]+j*.12-.15*(y-34)/8)*ss(20,24,y)*ss(43.5,40,y); col=mix(white,np.clip(bib,0,1))
    # the head: a white muzzle and cheek under an orange mask
    inh=ss(24.4,26.4,hx)*ss(38,40,hy)
    line=43.9+.09*(hx-36)-.55*ss(36,40,hx)+ss(33,28,hx)*(-.9)                 # above it orange, under it white
    wh=ss(.35,-.35,hy-line+j*.35)*inh*(1-ss(25.8,24.6,hx+j*.5)); col=mix(white,wh)
    br=ss(.75,.35,np.hypot((hx-33.3)/1.5,(hy-47.55)/.55))*ss(1.,1.6,hz)*inh; col=mix(light,br*.8)
    tear=ss(.62,.25,np.abs(hy-(45.3-.36*(hx-35.0)))+j*.08)*ss(34.6,35.4,hx)*ss(39,37.2,hx)*ss(.9,1.4,hz); col=mix(hexc('#7a3418'),tear*.75)
    # legs
    fore=ss(4,7,x)*ss(19.5,14.5,y+j*1.6); hind=ss(-6,-9,x)*ss(-26,-22,x)*ss(15.5,10,y+j*1.6+np.where(x<-18,2,0)); col=mix(sock,np.clip(fore+hind,0,1)); 
    # the tail: darker on its top, a dusky ring, and a white tip
    tl=ss(-24,-31,x); col=mix(back,tl*ss(.1,.8,up+j*.25)*.5); col=mix(hexc('#7e3a1c'),tl*ss(-44,-49,x+j*1.6)*.55); col=mix(white,ss(-49.5,-52,x+j*2.2))
    # ears: dark behind, cream and shaded inside
    ear=ss(49.3,50.3,hy+j*.15)*inh+ss(49.3,50.3,hy)*ss(26.4,24.4,hx); ear=np.clip(ear,0,1)*ss(1.5,2.3,hz-.12*(52-hy).clip(0,4)); inn=ss(.1,.45,n@np.array([.80,.05,0])+np.abs(n[:,2])*.5*np.sign(n[:,2]*p[:,2]))
    col=mix(sock,ear*(1-inn)*ss(50.2,52.5,hy+j*.6)); col=mix(hexc('#e9b98a'),ear*inn); col=mix(hexc('#8a4a3c'),ear*inn*ss(1.35,.5,np.abs(hz-(3.4+.22*(hy-49))))*ss(56,52,hy)*.7)
    strokes=np.interp(st,[0,.12,.3,.72,.9,1],[.70,.84,.95,1.03,1.13,1.22])*np.interp(big,[0,.2,.6,1],[.86,.95,1.01,1.07]); short=ss(34,37,hx)*inh; strokes=strokes*(1-short*.6)+short*.6
    nose=ss(1.35,1.1,np.linalg.norm((h-[42.0,43.95,0])*[1,1.1,1],axis=1)); strokes=np.where(nose>.5,1,strokes)
    lum=col.mean(1); k=np.where(lum<70,.6,1); col=col*(1+(strokes-1)*k)[:,None]
    # it lies in its own shade underneath, painted cool
    under=ss(.05,-.95,up)*(1-.5*onhead); col=col*(1-under[:,None]*np.array([.34,.32,.20]))
    col=mix(ink,nose); shine=ss(.42,.2,np.hypot(hx-42.2,(hy-44.55)*1.2)+hz*.5); col=mix(hexc('#8d8796'),shine*.8)
    # lips, and the rim of the eye
    lip=ss(.17,.07,np.abs(hy-(42.62+.055*(hx-36)-ss(35.5,33.2,hx)*-.45)))*ss(33.4,34.4,hx)*ss(.15,.5,np.abs(n[:,2])+.2)*inh; col=mix(ink,lip*.85)
    e=np.c_[hx-34.05,hy-46.05]; a=np.array([.93,-.37]); u=e@a; w=e@np.array([.37,.93]); al=np.abs(w)-(.86*np.sqrt(np.clip(1-(u/1.62)**2,0,1))); rim=ss(.24,.04,al)*ss(1.9,1.7,np.abs(u))*ss(1.6,2.,hz)*inh; col=mix(ink,rim)
    return np.clip(col,0,255)
if __name__=='__main__':
    pos,ok=raster(S); Y,X=np.nonzero(ok); p=pos[Y,X]; d,i=tree.query(p); n=fn[i]; f=ff[i]; c=np.zeros((S,S,3))
    for a in range(0,len(p),1<<20): c[Y,X]=coat(p,n,f)
    _,(iy,ix)=distance_transform_edt(~ok,return_indices=True); c=c[iy,ix]; Image.fromarray(c.astype('uint8')).save('coat.png'); np.savez('pos.npz',pos=pos.astype('f4'),ok=ok); print('filled',ok.mean())
