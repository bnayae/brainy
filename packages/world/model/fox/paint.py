import numpy as np, json, sys
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, distance_transform_edt
from shape import P
from tiles import X0,X1,Y0,Y1,K,W,H,BORDER,px
z=np.load('tiles.npz'); lab,idm,gap,seeds=z['lab'],z['idm'],z['gap'],z['seeds']; rng=np.random.default_rng(3); n=len(seeds)
hexc=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
pal={'orange':['#f08a2e','#ea7424','#f59b3c','#e0651f','#f7ad52'],'deep':['#c4501f','#b5431c','#d2602a','#a63a1a','#dd7434'],'cream':['#fbefd6','#f5e2bf','#fff7e6','#eed5ab','#f8e6c9'],'dark':['#4a3340','#5a3d47','#3b2935','#6a4a50','#46303c']}
night=['#23306e','#2a3b80','#1d2860','#33489a','#28367a']; 
reg=seeds[:,0].astype(int); base=np.zeros((n,3))
sx,sy=seeds[:,1]/K+X0,Y1-seeds[:,2]/K
foxd=distance_transform_edt(lab<2); sd=foxd[np.clip(seeds[:,2].astype(int),0,H-1),np.clip(seeds[:,1].astype(int),0,W-1)]/K
for i in range(1,n):
    r=reg[i]
    if r==1:
        c=hexc(rng.choice(night)); 
        # lighter rows go round the fox like light, and calm down further off
        w=np.exp(-((sd[i]%1.45)-.35)**2/.03)*np.exp(-sd[i]/3.2); c=c*(1-w*.55)+hexc('#6f8fe0')*w*.55
        if rng.random()<.009 and sd[i]>1.4 and sy[i]>5: c=hexc(rng.choice(['#ffd98a','#fff0c4','#ffc65e']))
        base[i]=c*rng.uniform(.9,1.1)
    else:
        k=P[r-2][1]; c=hexc(rng.choice(pal[k])); p=np.array(P[r-2][2]); t=(sy[i]-p[:,1].min())/(np.ptp(p[:,1])+1e-6); base[i]=c*(.9+.16*t)*rng.uniform(.94,1.06)
def compose(lit):
    """lit: names of the parts that have their colour. The rest are bare stone."""
    col=base.copy()
    for i in range(1,n):
        r=reg[i]
        if r>=2 and P[r-2][0] not in lit:
            g=hexc('#8d87a6')*np.random.default_rng(i).uniform(.8,1.08); col[i]=g*.62+hexc('#5c5a86')*.3
    im=col[idm]
    # each stone is a little rounded: light from the upper left, and dark in the joint
    h=np.clip(gap/7.,0,1); hs=gaussian_filter(h,1.6); gy,gx=np.gradient(hs); shade=1+np.clip((gx+gy)*1.6,-.26,.3)
    tex=gaussian_filter(rng.normal(size=(H,W)),5)*2.4+gaussian_filter(rng.normal(size=(H,W)),22)*7
    im=im*shade[...,None]*(1+np.clip(tex,-1,1)[...,None]*.07)
    j=np.clip((gap-1.2)/3.2,0,1)[...,None]; grout=np.where((lab>=2)[...,None],np.array([70,34,30.]),np.array([20,22,52.])); im=im*j+grout*(1-j)
    im=np.clip(im,0,255).astype(np.uint8); out=Image.fromarray(im); 
    # border: a stone band with triangles
    d=ImageDraw.Draw(out); b=BORDER; band=['#efe0c2','#2f9a9a','#e2604f','#f0b64a','#7a549c']
    o=Image.new('RGB',(W,H),'#3a3560'); e=ImageDraw.Draw(o); m=Image.new('L',(W,H),0); f=ImageDraw.Draw(m); f.rectangle([0,0,W,H],fill=255); f.rectangle([*px(X0+b,Y1-b),*px(X1-b,Y0+b)],fill=0)
    g=.3
    def zig(at,L,n):
        pts=[at(i*L/n, g if i%2 else b-g) for i in range(n+1)]
        e.line([c for q in pts for c in px(*q)],fill='#1f1a3a',width=26,joint='curve'); e.line([c for q in pts for c in px(*q)],fill='#d9a64c',width=11,joint='curve')
    A,B=X1-X0-2*b,Y1-Y0-2*b
    zig(lambda t,h:(X0+b+t,Y0+h),A,46); zig(lambda t,h:(X0+b+t,Y1-h),A,46); zig(lambda t,h:(X0+h,Y0+b+t),B,24); zig(lambda t,h:(X1-h,Y0+b+t),B,24)
    for (cx,cy) in ((X0+b/2,Y0+b/2),(X1-b/2,Y0+b/2),(X0+b/2,Y1-b/2),(X1-b/2,Y1-b/2)):
        q=[px(cx+a,cy+c) for a,c in ((0,.36),(.36,0),(0,-.36),(-.36,0))]; e.polygon(q,fill='#d9a64c',outline='#1f1a3a',width=6)
    na=np.array(o).astype(float)*(1+np.clip(tex,-1,1)[...,None]*.09); o=Image.fromarray(np.clip(na,0,255).astype(np.uint8)); out.paste(o,(0,0),m)
    d=ImageDraw.Draw(out); r=[*px(X0+b,Y1-b),*px(X1-b,Y0+b)]; d.rectangle(r,outline='#231c34',width=26); d.rectangle([r[0]+7,r[1]+7,r[2]-7,r[3]-7],outline='#e8b757',width=12); d.rectangle([0,0,W-1,H-1],outline='#2a2238',width=14)
    # the parts are set in brass
    for wd,cc in ((22,'#2b1a24'),(9,'#f3c667')):
        for nm,c,p in P:
            a=[px(*q) for q in p]; d.line(a+a[:2],fill=cc,width=wd,joint='curve')
    ex,ey=22.5,11.7; a=px(ex-.36,ey+.36); c=px(ex+.36,ey-.36); on='head' in lit
    d.ellipse([*a,*c],fill='#231622' if on else '#4c4862',outline='#2b1a24',width=6); a=px(ex-.02,ey+.24); c=px(ex+.2,ey+.02); d.ellipse([*a,*c],fill='#fff6e0' if on else '#8d87a6')
    return out
if __name__=='__main__':
    ALL=[p[0] for p in P]; some=['tail','tip','rump','hind','paw3','hind2','paw4']
    compose(ALL).save('all.png'); compose(some).save('some.png'); compose([]).save('none.png')
    for f in ('all','some'): Image.open(f+'.png').resize((1200,700)).save(f+'-s.jpg')
    # the place it stood in, when it is gone
    from PIL import ImageEnhance
    a=np.array(Image.open('none.png')).astype(float); m=(lab>=2)[...,None]; b=gaussian_filter((lab>=2).astype(float),9)[...,None]
    q=np.where(m,a*np.array([.34,.3,.5]),a); Image.fromarray(q.clip(0,255).astype('uint8')).save('gone.png')
