# The frozen lake, for the running game: one camera in the middle of all the places where the game looks from.
# python lakegame.py PART wide K SPP     PART: land (mountains, shore, trees, lamps) or soft (the same with its ice, for what is mirrored in it)
import sys,os
from state import *
import world
PART=sys.argv[1]; world.W,world.H=1248,864
CAM=((0,2.95,6.5),(.05,.55,-3.6),62)
def range_():
    """The sky of the app, and its snowy mountains four times, in one picture, so that no edge of one is inked. Cold, before the sun is up."""
    p_=pic('pe/far.png',(0,0,2650,800)); h_,s_,v_=hsv(p_); k_=nd.gaussian_filter(nd.binary_closing((h_>.02)&(h_<.47)&((s_>.20)|(v_<.62)),iterations=6).astype('f4'),2)[...,None]; yy=np.arange(800)[:,None,None]; k_=k_*np.clip((yy-215)/20,0,1); l_=p_.mean(-1,keepdims=True); t_=np.clip((l_-.15)/.7,0,1); p_=p_*(1-k_)+(p_*.25+.75*(np.array([.40,.47,.68])*(1-t_)+np.array([.93,.97,1.])*t_))*k_
    bg=Image.fromarray((np.clip(p_,0,1)*255).astype('uint8')).resize((5300,1600),3); PX=5300/190; v=Image.open(A+'rift/mountains.avif').convert('RGBA').crop((1040,10,2000,470)); v0=v
    for w,x0,y0,fl,g in ((34,2.5,4.5,0,(.98,1.03,1.10)),(62,-76,-1,1,(.92,.97,1.10)),(64,78,-1,0,(.92,.97,1.10)),(62,-47,-1,0,(.90,.96,1.10)),(64,50,-1,1,(.90,.96,1.10)),(62,-22,1.5,1,(.92,.98,1.12)),(70,28,1,0,(.92,.98,1.12))):
        q=v.transpose(0) if fl else v; h=w*q.height/q.width*1.12; q=q.resize((int(w*PX),int(h*PX)),3); c=np.asarray(q).astype(float); l=c[...,:3].mean(-1,keepdims=True)/255; t=np.clip((l-.30)/.62,0,1)**1.25; cold_=(np.array([.20,.25,.38])*(1-t)+np.array([.86,.91,.98])*t)*255; c[...,:3]=np.clip((c[...,:3]*.38+cold_*.62)*np.array(g),0,255); e_=np.linspace(0,1,c.shape[1]); c[...,3]*=np.clip(np.minimum(e_,1-e_)/.10,0,1)[None]; q=Image.fromarray(c.astype('uint8')); bg.paste(q,(int((x0+95)*PX-q.width/2),int(1600-(y0+2)*PX-q.height)),q)
    a=np.asarray(bg).astype('f4')/255; return np.clip(a*np.array([.93,.99,1.04]),0,1)
im=range_()
if PART=='sky': Image.fromarray((im*255).astype('uint8')).save('/tmp/cold.png'); sys.exit()
backdrop(im,190,-90,-4,1.0)
sun((.62,-.36,-.30),'#ffc08a',2.5); sun((-.4,-.7,.3),'#aebcff',.5); amb('#8fa4ea',.50)
lf=lambda x,z: -.25+ss(6.2,9.5,np.abs(x-.02*z))*2.3+ss(-19.5,-27,z)*3.0+(.17+.18*ss(5.5,8,np.abs(x))+.18*ss(-17,-22,z))*n2(x,z,.3,3,4)
snowland(lf,-20,20,-40,7.5,520,620,bare=lambda x,z,y,s:ss(.86,.70,s)*.9,seed=2)
Y=at(lf); rr=np.random.default_rng(8); T_=[]
for x,z,h in [(-10.5,-10,6.2),(-8.6,-12,6.6),(9.0,-12,6.0),(10.6,-13.5,7.4),(-7.8,-14,6.4),(8.2,-16,6.6),(-9.6,-18,8),(10.5,-19,8)]+[(x,-22-abs(rr.normal(0,1.8)),rr.uniform(3.6,6.2)) for x in np.linspace(-9,-2.2,8)]+[(x,-22-abs(rr.normal(0,1.8)),rr.uniform(3.6,6.2)) for x in np.linspace(2.6,10,8)]: T_.append((x,Y(x,z)-.15,z,h))
pines(T_,('#1f3b46','#2b4c55','#172c38'),.42)
for i,(x,z,s) in enumerate(((-4.9,1.2,.55),(-5.5,-1.2,.8),(5.0,-.6,.6),(5.9,-3.4,.9),(-6.2,-7,.7))): boulder((x,.05,z),(s,s*.55,s*.8),rock('#4b5068','#8a90ac',i,.8,.3),i+2,.16); boulder((x,.05+s*.42,z),(s*.82,s*.22,s*.68),paint('#e8eefc'),i+2,.10)
lamp((-1.3,Y(-1.3,-21.2),-21.2),2.4,12,pk=16); lamp((1.5,Y(1.5,-21.2),-21.2),2.4,12,pk=16)
V=[[-24,0,-42],[24,0,-42],[24,0,8],[-24,0,8]]
mesh(V,[[0,2,1],[0,3,2]],None,{'type':'twosided','b':{'type':'diffuse','reflectance':rgb('#8fb3c8')}},None,False)
json.dump(dict(cam=CAM,W=1248,H=864),open('/home/user/work/val/lakecam.json','w'))
go(CAM)
