"""All of it together: the skin, the locks and the eyes, with one picture."""
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw, ImageFilter
from flow import flow, H
from body import HEAD
from tufts import grow
fine,L=np.load('fine.npz'),np.load('light.npz'); fv,fn,ff=fine['V'],fine['N'],np.load('flow.npy'); V,F,UV,N=L['V'],L['F'],L['UV'],L['N']
q=np.load('pos.npz'); S=q['pos'].shape[0]; Y,X=np.nonzero(q['ok']); T=cKDTree(q['pos'][Y,X]); inside=np.array(Image.fromarray(q['ok']).filter(ImageFilter.MinFilter(3))) ; near=lambda p:(lambda i:np.c_[(X[i]+.5)/S,1-(Y[i]+.5)/S])(T.query(p)[1])
P,Pn,I,R=grow(fv,fn,ff)
uv=near(P); root=near(fv[R]); far=np.linalg.norm(uv-root,axis=1).reshape(-1,5).max(1)>.045; far=np.repeat(far,5)
step=np.tile(np.array([[-1,-3],[1,-3],[-1.4,1],[1.4,1],[0,4]])/S,(len(R)//5,1)); uv[far]=(root+step*.5)[far]
# one list of corners for the skin: a corner has its own place in the picture
key=np.round(UV.reshape(-1,2),6); full=np.c_[F.reshape(-1),key]; u,inv=np.unique(full,axis=0,return_inverse=True); vi=u[:,0].astype(int); SV,SN,SU,SF=V[vi],N[vi],u[:,1:],inv.reshape(-1,3)
N2=fn[cKDTree(fv).query(SV)[1]]
AV,AN,AU,AF=np.vstack([SV,P]),np.vstack([N2,Pn]),np.vstack([SU,uv]),np.vstack([SF,I+len(SV)])
# the eye lies on the skin as a sheet of its own
c0,c,s=map(np.array,HEAD); h=(fv-c)/s+c0; e=np.c_[h[:,0]-34.05,h[:,1]-46.05]; a=np.array([.93,-.37]); b=np.array([.37,.93]); U,W=e@a,e@b
def eye(side,n=11,m=7):
    ok=(np.sign(fv[:,2])==side)&(np.abs(U)<2.6)&(np.abs(W)<1.9)&(np.abs(h[:,2])>1.2); t=cKDTree(np.c_[U[ok],W[ok]]); G=np.array([(x,y) for y in np.linspace(-1.12,1.12,m) for x in np.linspace(-2,2,n)]); d,i=t.query(G,k=6); w=1/(d+.03); w/=w.sum(1,keepdims=True)
    p=(fv[ok][i]*w[...,None]).sum(1); nn=(fn[ok][i]*w[...,None]).sum(1); nn/=np.linalg.norm(nn,axis=1,keepdims=True); p=p+nn*(.10+.22*np.clip(1-(G[:,0]/1.5)**2-(G[:,1]/.8)**2,0,1))[:,None]
    f=[]
    for y in range(m-1):
        for x in range(n-1):
            o=y*n+x; q=[(o,o+1,o+n+1),(o,o+n+1,o+n)]; f+=q if side>0 else [v[::-1] for v in q]
    return p,nn,np.c_[(G[:,0]+2)/4,(G[:,1]+1.12)/2.24],np.array(f)
E1,E2=eye(1),eye(-1); EV,EN,EU,EF=np.vstack([E1[0],E2[0]]),np.vstack([E1[1],E2[1]]),np.vstack([E1[2],E2[2]]),np.vstack([E1[3],E2[3]+len(E1[0])])
def eyes():
    K=4; w,hh=320*K,180*K; im=Image.new('RGBA',(w,hh),(29,21,27,0)); d=ImageDraw.Draw(im); X=lambda x:(x+2)/4*w; Yy=lambda y:hh-(y+1.12)/2.24*hh
    t=np.linspace(-1,1,60); top=[(X(1.6*v),Yy(.94*(1-abs(v)**2.2)**.62+.08*v*-1)) for v in t]; low=[(X(1.6*v),Yy(-.80*(1-abs(v)**2.0)**.7+.10*v*-1)) for v in t[::-1]]; d.polygon(top+low,fill=(38,24,28,255))
    m=Image.new('L',(w,hh)); dm=ImageDraw.Draw(m); k=.86; cx,cy=X(0),Yy(.02); dm.polygon([(cx+(x-cx)*.90,cy+(y-cy)*.84+3) for x,y in top+low],fill=255)
    i=Image.new('RGBA',(w,hh),(120,58,22,255)); di=ImageDraw.Draw(i); r=1.0/4*w; ex,ey=X(-.06),Yy(.05)
    for j in range(40):
        q=1-j/40; col=np.array([196,104,26])*(1-(1-q)**1.4)+np.array([255,206,84])*(1-q)**1.4; di.ellipse([ex-r*q,ey-r*q,ex+r*q,ey+r*q],fill=tuple(int(v) for v in col)+(255,))
    di.ellipse([ex-r,ey-r,ex+r,ey+r],outline=(84,36,18,255),width=9*K//2)
    di.polygon([(X(-1.7),Yy(1)),(X(1.7),Yy(1)),(X(1.7),Yy(.52)),(X(-1.7),Yy(.60))],fill=(70,30,20,150))
    sh=Image.new('RGBA',(w,hh),(0,0,0,0)); ds=ImageDraw.Draw(sh); ds.rectangle([0,0,w,Yy(.56)],fill=(50,20,22,150)); i=Image.alpha_composite(i,sh.filter(ImageFilter.GaussianBlur(10))); di=ImageDraw.Draw(i)
    di.ellipse([ex-r*.40,ey-r*.60,ex+r*.40,ey+r*.60],fill=(22,14,18,255)); di.ellipse([ex-r*.62,ey-r*.66,ex-r*.18,ey-r*.24],fill=(255,252,240,255)); di.ellipse([ex+r*.26,ey+r*.26,ex+r*.46,ey+r*.46],fill=(255,236,190,220))
    im.paste(i,(0,0),m); return im.resize((320,180),Image.LANCZOS)
eyes().save('eye.png'); np.savez('all.npz',V=AV,N=AN,UV=AU,F=AF,EV=EV,EN=EN,EU=EU,EF=EF,skin=len(SV),root=np.r_[np.full(len(SV),-1),R]); print('skin',len(SF),'locks',len(I),'eyes',len(EF),'corners',len(AV))
