# The snow and the dam, drawn again with one low sun. One camera in the middle of all the places where the game looks from,
# and each layer by itself. python dam.py PART wide K SPP     PART: snow bare wall cap ledge all
import sys,os,pickle
from state import *
import world, kit
PART=sys.argv[1]; W,H=1248,864; world.W,world.H=W,H
CAM=((.15,4.35,5.4),(.35,4.35-np.tan(np.radians(17))*12.4,-7.0),62)
ALL=PART=='all'; SNOW='bare' not in PART; FAR=ALL or PART in('vsnow','vbare','backsnow','backbare')
SUN=(.80,-.50,-.33)   # it travels from the left and a little from behind: one side of everything is warm, and the other one cold
if SNOW: sun(SUN,'#ffbe80',3.3); sun((-.5,-.6,-.5),'#9db2ff',.42); amb('#8ea2ee',.52)
else: sun(SUN,'#ffd49a',3.6); sun((-.5,-.6,-.5),'#a9bcff',.42); amb('#9bb0f0',.50)
gx=lambda z: 1.3+.5*ss(-12,-4,z)+1.7*np.sin((z+16)*.085)*ss(-17,-26,z)
CX,CZ,R_=1.3,-15.4,15.5; TOP=.95; HIGH=.495; COURSES=9; LOW=TOP-HIGH*COURSES
def arc(s): a=s/R_; return CX+R_*np.sin(a),CZ+R_*(1-np.cos(a)),-np.degrees(a)   # along the crest: x, z and how it is turned. It bends towards whoever looks at its two ends
# ---- the land behind
if FAR:
    def range_():
        bg=pic('pe/far.png',(0,0,2650,800)); k_=skymask(bg)*0+1; bg=Image.fromarray((np.clip(bg,0,1)*255).astype('uint8')).resize((5300,1600),3); PX=5300/190; v=Image.open(A+'rift/mountains.avif').convert('RGBA').crop((1040,10,2000,470))
        for w,x0,y0,fl,g,far in ((60,-62,0,1,(1.0,.98,1.04),.38),(62,66,0,0,(1.0,.98,1.04),.38),(42,-25,1,0,(1.02,.98,1.03),.30),(44,31,0,1,(1.02,.98,1.03),.30),(40,3.6,2.2,0,(1.05,1.0,1.02),.10)):
            q=v.transpose(0) if fl else v; h=w*q.height/q.width*1.12; q=q.resize((int(w*PX*1.15),int(h*PX*1.15)),3); c=np.asarray(q).astype(float); c[...,:3]=c[...,:3]*np.array(g)*(1-far)+np.array([176,196,232])*far; e_=np.linspace(0,1,c.shape[1]); c[...,3]*=np.clip(np.minimum(e_,1-e_)/.08,0,1)[None]; c[...,:3]=np.clip(c[...,:3],0,255); q=Image.fromarray(c.astype('uint8')); bg.paste(q,(int((x0+95)*PX-q.width/2),int(1600-(y0+3)*PX-q.height)),q)
        return np.asarray(bg).astype('f4')/255
    backdrop(range_(),190,-96,-3,1.0)
    RISERS=((-25.5,2.5),(-34.5,2.7),(-45.,2.4),(-57.,2.0))   # where the stream falls, and how deep
    bed=lambda z: -3.6+.02*np.clip(-z-20,0,60)+sum(h*ss(a,a-1.1,z) for a,h in RISERS)
    def shape(x,z):
        """A valley between two rows of rocky shoulders. They rise in steps, so that there is a face to light and a top to lie on."""
        w=4.6+.9*n2(x*0,z,.16,2,7)-.8*ss(-24,-40,z); d=np.abs(x-gx(z)); L_=x<gx(z); b=bed(z); far=ss(-17,-25,z)
        W=w*.55*far+(1-far)*(6.5+.5*ss(-12,-4,z)*(~L_)+.75*n2(x*.6,z,.35,2,91)); h=np.clip((d-W)/1.0,0,None); up=(1-np.exp(-h/4.6))*(5.0+1.3*np.sin(z*.21+np.where(L_,.4,2.6)))*(.72+.28*far)+.10*h*far+2.6*n2(x,z,.075,3,3)*ss(1.,6,h)*(.35+.65*far)+ss(20,46,d)*6+(1-far)*(3.0*ss(8.2,10.2,d+.5*n2(x,z,.5,2,77))*ss(-4.5,-8.5,z)+.5*ss(9,12,d))
        st=(2.1+.5*np.sin(z*.13))*far+(1-far)*1.35; q=(up+.9*n2(x,z,.16,3,21)*ss(.5,3,h)+.35*n2(x,z,.6,3,23)*ss(.3,1.5,h))/st; f=np.floor(q); t=q-f; step=st*(f+ss(.50,.96,t)*.86+.14*t)
        y=b+np.where(h>0,step,0); return y-.35*far*(1-ss(0,1.,h))*(1-np.clip(d/np.maximum(W,.1),0,1)**2)
    RK=painted('forge/cave.avif',(0,1150,2048,1536),1,3.0,'#d8c0b0')
    def piece(x0,x1,z0,z1,nx,nz):
        k_=float(os.environ.get('QUICK','1')); nx,nz=max(40,int(nx*k_)),max(40,int(nz*k_)); X_,Z_=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(z0,z1,nz)); x,z=X_.ravel(),Z_.ravel(); hx,hz=(x1-x0)/(nx-1),(z1-z0)/(nz-1)
        slope=lambda q:(lambda g:1/np.sqrt(1+(g[1]/hx)**2+(g[0]/hz)**2))(np.gradient(q)); y0=shape(x,z); s=slope(nd.gaussian_filter(y0.reshape(nz,nx),(.12/hz,.12/hx))).ravel(); rk=ss(.74,.50,s); wob=n2(x,z,.2,2,31); u=(z*.95+x*.35)/7.; v=-y0/3.0+.1*wob
        mid=np.abs(x-gx(z))+.25*n2(x,z,.9,2,8); far=ss(-17,-20,z); ch=ss(2.5,1.8,mid)*far; ribs=np.abs(np.sin(x*3.6+1.8*n2(x,z*.3,.8,2,12)))**.55
        y=y0+rk*(.62*(samp(RK[1],u,v)-.5)+.34*(1-2*np.abs(n2(x*1.3,z*1.3+y0*.9,.9,3,41)))-.1)+ch*rk*.55*ribs
        lie=(1-rk)*(.34+.26*n2(x,z,.35,3,51))*(1-ch); saw=((z*.42+x*.30+1.1*n2(x,z,.22,3,8))%1); keepn=n2(x,z,.25,3,61); y=y+(lie*(1+.16*(saw**.8*ss(1,.80,saw))) if SNOW else .25*lie*ss(.1,.4,keepn)); s2=slope(y.reshape(nz,nx)).ravel()
        q=n2(x,z,.7,4,5); c=samp(RK[0],u,v); c=c*.15+c.mean(1,keepdims=True)*.85; band=.5+.5*np.sin(y0*6.5+2.2*wob*2); c=c*mixc(L('#a3a0bd')*1.22,L('#dcd0cc')*1.22,np.clip(.45+q*.9+.25*(band-.5),0,1)); sn=ss(.52,.66,s2+.10*q); full=lambda h:np.broadcast_to(L(h),c.shape)
        white=mixc(full('#e9edfb'),full('#f8f6fb'),np.clip(.5+q,0,1)); ch=ss(2.35,1.95,mid)*far; steep=ss(.80,.5,s2); q2=n2(x*1.3,z*.5,1.3,3,15)
        if SNOW: c=mixc(c,white,sn); ice=mixc(mixc(full('#4f93c4'),full('#9fd0ea'),np.clip(.5+1.2*q2,0,1)),full('#eefaff'),np.clip(steep*(ribs*1.25-.15)+.25*ss(.12,.3,q2),0,1)); c=mixc(c,ice,ch)
        else:
            grass=mixc(full('#5d7a3c'),full('#a3a65c'),np.clip(.5+q*1.3,0,1)); keep=ss(.06,.20,keepn+.006*(-z-40)); c=mixc(c,grass,sn*(1-keep)); c=mixc(c,white,sn*keep); wet=ss(1.1,.2,np.abs(np.abs(x-gx(z))-2.3)); c=c*(1-.45*wet*far)[:,None]; c=mixc(c,mixc(full('#5fa9c6'),full('#f4fbff'),np.clip(.15+1.1*steep*(.45+.55*ribs)+.7*q2,0,1)),ch)
        V=np.c_[x,y,z]; i=np.arange(nx*nz).reshape(nz,nx); A_,B_,E_,D_=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); U=np.c_[(x-x0)/(x1-x0)*(nx-1)/nx+.5/nx,(z-z0)/(z1-z0)*(nz-1)/nz+.5/nz]
        mesh(V,np.r_[np.c_[A_,E_,B_],np.c_[B_,E_,D_]],U,{'type':'twosided','b':{'type':'principled','base_color':{'type':'bitmap','data':mi.TensorXf(np.clip(c,0,1).reshape(nz,nx,3).astype('f4')),'raw':True,'wrap_mode':'clamp'},'roughness':.85,'specular':.2}},None,True); print('land',nx,nz,flush=True)
        return lambda a,b:float(y[min(nz-1,max(0,int(round((b-z0)/hz))))*nx+min(nx-1,max(0,int(round((a-x0)/hx))))])
    Yf=piece(-64,64,-72,-22.9,1500,640); Yn=piece(-34,34,-23,-11,1200,260); piece(-19,21,-11,3,900,360); Y=lambda a,b:Yf(a,b) if b<-22.9 else Yn(a,b)
    GREYROCK=(lambda g:np.clip(g.mean(-1,keepdims=True)*np.array([1.02,.97,1.05])*.95+g*.12,0,1))(GREY())
    BM=[rock(*c,70+i,.85,.25,.8) for i,c in enumerate((('#5d5a68','#aba4a8'),('#6a6068','#b8aaa4')))]; bb=np.random.default_rng(4); T_=[]
    for k_ in range(170):
        z=bb.uniform(-46,-20) if k_<110 else bb.uniform(-13.5,-2); a=bb.choice([-1,1])*bb.uniform(2.2 if k_<110 else .3,15 if k_<110 else 9.5); x=float(gx(z))+a; r_=bb.uniform(.25,.75); y=Y(x,z)
        if k_>=110 and abs(Y(x+.4,z)-Y(x-.4,z))+abs(Y(x,z+.4)-Y(x,z-.4))>.55: continue
        boulder((x,y+r_*.2,z),(r_*1.15,r_*.8,r_),BM[int(bb.integers(2))],int(bb.integers(99)),.32)
        if SNOW: boulder((x,y+r_*.72,z),(r_*.98,r_*.36,r_*.86),paint('#eef1fb'),int(bb.integers(99)),.14)
    for _ in range(700):
        x,z=bb.uniform(-44,46),bb.uniform(-58,-19); d=abs(x-gx(z)); e=.5; sl=abs(Y(x+e,z)-Y(x-e,z))+abs(Y(x,z+e)-Y(x,z-e))
        if d>4.6 and sl<.95 and n2(np.array([x]),np.array([z]),.10,2,81)[0]>-.12: T_.append((x,Y(x,z)-.15,z,bb.uniform(2.4,4.8)*(1+.012*(-z-20))))
    pines(T_,('#3a7060','#4f8a6c','#2b5c55'),.44 if SNOW else .10,sn='#eaf0ff')
# ---- the dam: cut stones in an arch, thicker below, with two towers beside the place where it is weak
SC=(('#77717c','#b3aaa6'),('#827a80','#bdb2ab'),('#6c6b7a','#a6a2aa'))
def stones():
    r=np.random.default_rng(6); B=[]
    for j in range(COURSES):
        y=LOW+(j+.5)*HIGH; out=.055*(COURSES-1-j); s=-13.2-.45*(j%2)
        while s<13.2:
            w=r.uniform(.86,1.38); m=s+w/2; x,z,ry=arc(m); n=np.array([np.sin(np.radians(ry)),np.cos(np.radians(ry))]); o_=out+r.normal(0,.022)
            B.append(((x+n[0]*o_,y,z+n[1]*o_),(w-.028,HIGH-.022,1.0),float(ry),'wall',float(m))); s+=w
    for m0 in (-3.55,3.55):   # the towers
        for j in range(COURSES+3):
            y=LOW+(j+.5)*HIGH; k=2; ww=1.62+.05*max(0,COURSES-j)
            for i in range(k):
                sh=(.18 if j%2 else -.18); a=-ww/2 if i==0 else sh; b=sh if i==0 else ww/2; m=m0+(a+b)/2; x,z,ry=arc(m0); t=np.radians(ry); ax=np.array([np.cos(t),-np.sin(t)]); n=np.array([np.sin(t),np.cos(t)]); o_=.62+.055*max(0,COURSES-1-j)+r.normal(0,.014); c=(a+b)/2
                B.append(((x+ax[0]*c+n[0]*o_,y,z+ax[1]*c+n[1]*o_),(b-a-.028,HIGH-.022,1.55),float(ry),'tower',float(m)))
    return B
GAP=2.05
if ALL or PART in('vsnow','vbare'):
    B=stones(); r=np.random.default_rng(5); M_=[rock(*c,7+i,.86,.22,.8) for i,c in enumerate(SC)]
    for c,sz,ry,k,m in B: block(c,sz,M_[r.integers(3)],.026,.05,8,int(r.integers(999)),ry=ry)
    for m in np.arange(-13,13.1,.94):      # its crest: flat slabs that stand out a little, and the two towers wear a cap
        if abs(abs(m)-3.55)<1.15: continue
        x,z,ry=arc(m); t=np.radians(ry); block((x-np.sin(t)*-.06,TOP+.075,z+np.cos(t)*.06),(.92,.17,1.30),M_[r.integers(3)],.02,.045,7,int(r.integers(999)),ry=ry)
    for m in (-3.55,3.55): x,z,ry=arc(m); t=np.radians(ry); y=LOW+(COURSES+3)*HIGH; block((x+np.sin(t)*.62,y+.11,z+np.cos(t)*.62),(1.98,.24,1.94),M_[1],.02,.05,9,3,ry=ry)
    pickle.dump(B,open('val/dam.pkl','wb'))
    lathe([(0.001,0)],(0,0,0),4,paint('#fff')) if False else None
def lump(mid,half,tk,y,seed,n=160,m=26):
    """Snow that lies on a flat top: thick in the middle, round at its edge, and hanging over here and there."""
    (x,z,ry),(a,b)=mid,half; u=np.linspace(-1,1,n); v=np.linspace(-1,1,m); uu,vv=np.meshgrid(u,v); uu,vv=uu.ravel(),vv.ravel(); return uu,vv
def crestsnow(s0,s1,seed):
    n=int((s1-s0)*26); m=30; s=np.linspace(s0,s1,n); v=np.linspace(0,np.pi,m); ss_,vv=np.meshgrid(s,v); ss_,vv=ss_.ravel(),vv.ravel(); a=ss_/R_; e=np.minimum(ss_-s0,s1-ss_); en=ss(0,.35,e)
    nz=n2(ss_,0*ss_,.55,3,seed); d=.70+.07*n2(ss_,vv*.2,1.3,3,seed+1); hi=(.30+.20*nz+.05*n2(ss_,vv,2.2,3,seed+3))*(.55+.45*en); pr=np.sign(np.cos(vv))*np.abs(np.cos(vv))**.55; off=.06+d*pr; y=TOP+.15+hi*np.abs(np.sin(vv))**.62-(.13+.10*np.clip(nz,0,1))*np.clip((np.abs(pr)-.90)/.10,0,1)*0
    x=CX+(R_-off)*np.sin(a); z=CZ+R_-(R_-off)*np.cos(a); i=np.arange(n*m).reshape(m,n); A_,B_,E_,D_=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); F=np.r_[np.c_[A_,B_,E_],np.c_[B_,D_,E_]]; mesh(np.c_[x,y,z],F,None,{'type':'twosided','b':{'type':'principled','base_color':rgb('#eef1fb'),'roughness':.8,'specular':.2}},None,True)
    # icicles below its edge
    g=np.random.default_rng(seed)
    for _ in range(int((s1-s0)*3.2)):
        q=g.uniform(s0+.2,s1-.2); a_=q/R_; l=g.uniform(.12,.42)*(1 if g.random()<.75 else 1.6); o_=.70; X_=CX+(R_-o_)*np.sin(a_); Z_=CZ+R_-(R_-o_)*np.cos(a_); tube([(X_,TOP+.17,Z_),(X_,TOP+.17-l*.5,Z_),(X_,TOP+.17-l,Z_)],[.034,.021,.003],{'type':'twosided','b':{'type':'principled','base_color':rgb('#cfe6f7'),'roughness':.15,'specular':.8}},seg=7)
if PART in('cap','all','vsnow'):
    crestsnow(-13,-4.33,11); crestsnow(-2.77,2.77,12); crestsnow(4.33,13,13)
    for m in (-3.55,3.55):
        x,z,ry=arc(m); t=np.radians(ry); y=LOW+(COURSES+3)*HIGH+.2; u=np.linspace(-1,1,60); uu,vv=np.meshgrid(u,u); r8=(np.abs(uu)**5+np.abs(vv)**5)**.2; h=.52*np.clip(1-r8**3,0,1)**.5*(1+.25*n2(uu.ravel()*1.5+m,vv.ravel()*1.5,1.,3,5).reshape(uu.shape)); px,pz=uu*1.02,vv*1.0; i=np.arange(3600).reshape(60,60); A_,B_,E_,D_=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(); cs,sn=np.cos(t),np.sin(t); zz=pz+.62; V=np.c_[(x+px*cs+zz*sn).ravel(),(y+h).ravel(),(z-px*sn+zz*cs).ravel()]; mesh(V,np.r_[np.c_[A_,E_,B_],np.c_[B_,E_,D_]],None,paint('#eef1fb'),None,True)
if ALL or PART=='ledge':   # only to look at: the floor, and how high the water will lie
    X0,X1,Z0,Z1=-3.9,1.55,-3.75,3.9; floor(X0,X1,Z0,Z1,.02,[(*STONE,2.3,.06,None,1.15,'#d8ccc8')],lambda x,z:.05+0*x); wall((X1-.12,-4,Z0),(X1-.12,-4,4.2),4.05,.34,.5,SC,3); wall((X0,-3,Z0+.05),(X1+.03,-3,Z0+.05),3.05,.34,.5,SC,5)
json.dump(dict(cam=CAM,W=W,H=H,cx=float(CX),WZ=CZ),open('val/damcam.json','w'))
go(CAM)
