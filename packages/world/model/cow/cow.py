"""Four cows of ours. Each is a set of numbers and a pose. python3 cow.py <id> <pose> <out>"""
import sys,json,time
import numpy as np
from sdf import *
SUN=np.array([-0.472,0.454,0.756]);SUN/=np.linalg.norm(SUN)
D=dict
COWS={
 # round and small, a big fringe over her eyes
 "round":D(body=D(y=.66,r=(.50,.375,.375),chest=(.30,.05,.30),rump=(-.26,.02,.32)),leg=D(x=(.29,-.31),z=.175,r=(.105,.082),top=.52),neck=(.40,.80,.21),head=D(c=(.66,1.02),s=1.12,muz=(.165,.118,.172),muzc=(.185,-.105),skull=(.205,.20,.205),cheek=.125),
   eye=D(r=.073,c=(.122,.040,.098)),ear=D(l=.235,w=.078,a=(-.10,-.10)),horn=.055,tail=1.,fringe="big",lash=1),
 # tall and curious, all legs, neck and ears
 "tall":D(body=D(y=.98,r=(.56,.30,.28),chest=(.37,.04,.27),rump=(-.36,.03,.26)),leg=D(x=(.37,-.40),z=.14,r=(.084,.058),top=.84),neck=(.52,1.10,.165),head=D(c=(.82,1.49),s=1.06,muz=(.165,.108,.150),muzc=(.215,-.115),skull=(.19,.185,.17),cheek=.105),
   eye=D(r=.074,c=(.104,.060,.094)),ear=D(l=.31,w=.082,a=(-.06,-.06)),horn=.05,tail=1.1,fringe="tuft",lash=1),
 # a shy calf: a big head on a small body, and knees that touch
 "calf":D(body=D(y=.60,r=(.345,.235,.225),chest=(.21,.02,.20),rump=(-.22,.02,.20)),leg=D(x=(.215,-.235),z=.12,r=(.072,.058),top=.50),neck=(.27,.72,.135),head=D(c=(.47,.95),s=1.16,muz=(.120,.092,.128),muzc=(.165,-.105),skull=(.205,.205,.20),cheek=.12),
   eye=D(r=.086,c=(.108,.030,.098)),ear=D(l=.27,w=.088,a=(-.42,-.42)),horn=0,tail=.75,fringe="curl",lash=1),
 # a playful, clumsy one: a big nose, and one ear that never stands
 "clumsy":D(body=D(y=.83,r=(.56,.36,.35),chest=(.38,.03,.33),rump=(-.34,-.02,.29)),leg=D(x=(.36,-.37),z=.18,r=(.105,.078),top=.66),neck=(.50,.95,.21),head=D(c=(.82,1.18),s=1.14,muz=(.185,.130,.190),muzc=(.215,-.115),skull=(.19,.185,.185),cheek=.125),
   eye=D(r=.068,c=(.100,.078,.084)),ear=D(l=.27,w=.080,a=(.22,-.1),bent=1),horn=.085,tail=1.,fringe="mess",lash=0),
}
# up: metres over the ground. sq: how flat. feet: how much each foot is lifted and pushed. eye: 1 open, 0 shut, happy: shut from below
P0=D(up=0,pitch=0,roll=0,sq=1,yaw=-.75,nod=.04,tilt=.06,hx=0,hy=0,hz=.05,eye=1,happy=0,mouth=0,ears=0,tail=0,feet=((0,0),(0,0),(0,0),(0,0)),gaze=(0,0),bite=0,sad=.22)
POSES={
 "stand":{},
 "down":D(up=-.09,sq=.86,nod=.16,hy=-.07,eye=.75,ears=.25,mouth=.15,tail=-.2),
 "jump":D(up=.42,sq=1.07,pitch=.16,nod=-.12,hy=.05,eye=0,happy=1,mouth=1,ears=-.55,tail=.9,feet=((.20,.66),(.26,.80),(-.26,.86),(-.20,.74))),
 "land":D(up=-.02,sq=.93,pitch=-.05,nod=.02,eye=0,happy=1,mouth=.7,ears=.4,tail=.4),
 "eat":D(nod=.05,mouth=.25,eye=.85,ears=.1),
 "rest":D(yaw=0,nod=0,tilt=0,hz=0,mouth=.35),
 "proud":D(nod=-.06,mouth=.55,eye=0,happy=1,ears=-.1,tail=.3),
}
OWN={"round":{"eat":D(nod=-.20,hy=.05,hx=.03,mouth=.35,tilt=.0,eye=1),"stand":D(mouth=.25),"jump":D(up=.36,pitch=.06,sq=1.0,feet=((.16,.84),(.20,.92),(-.18,.92),(-.14,.84)))},
 "tall":{"stand":D(tilt=.26,mouth=.0,nod=.10,hx=.05,eye=1),"jump":D(up=.30,pitch=.36,feet=((.26,.52),(.34,.66),(-.16,.98),(-.05,.96)))},
 "calf":{"eat":D(nod=-.30,hy=.11,hx=.05,mouth=.35,tilt=.08,eye=1,sad=.34,ears=-.1),"stand":D(sad=.42,nod=.20,tilt=-.12,hy=-.05,ears=.22,yaw=-.85,gaze=(0,.12)),"jump":D(up=.46,pitch=-.04,sq=1.10,nod=-.05,feet=((.02,.93),(.06,.95),(-.03,.95),(.0,.93)))},
 "clumsy":{"eat":D(nod=-.14,hy=.03,mouth=.75,tilt=-.10,yaw=-.7,eye=1),"stand":D(mouth=.6,tilt=-.16,yaw=-.7),"jump":D(roll=.20,up=.40,pitch=.10,tilt=-.30,feet=((.30,.74),(.05,.56),(-.05,.62),(-.36,.86)))}}
class Cow:
    def __init__(s,id,pose):
        s.id=id;s.d=d=COWS[id];s.p=p={**P0,**POSES[pose],**OWN[id].get(pose,{})}
        b=d["body"];s.by=b["y"];s.R=Rz(p["pitch"])@Rx(p["roll"]);q=p["sq"];s.S=np.array([q**-.5,q,q**-.5]);s.T=np.array([0,s.by+p["up"],0])
        s.low=1-q
        hc=d["head"]["c"];s.hs=d["head"]["s"];s.Hc=s.b2w((hc[0]+p["hx"],hc[1]-s.by+p["hy"],p["hz"]),False);s.HR=s.R@Ry(p["yaw"])@Rz(-p["nod"])@Rx(p["tilt"])
    def b2w(s,q,sq=True): return s.T+s.R@(np.array(q)*(s.S if sq else 1))
    def pb(s,P): return (((P-s.T)@s.R)/s.S).astype(f4)
    def ph(s,P): return (((P-s.Hc)@s.HR)/s.hs).astype(f4)
    def h2w(s,q): return s.Hc+s.HR@(np.array(q)*s.hs)
    # ---- the coat: body, neck, legs and head
    def body(s,P):
        q=s.pb(P);b=s.d["body"];r=b["r"];d=ell(q,(0,0,0),r);c=b["chest"];u=b["rump"]
        d=smin(d,sph(q,(c[0],c[1],0),c[2]),.14);d=smin(d,sph(q,(u[0],u[1],0),u[2]),.14);return d*.95
    def legs(s,P):
        L=s.d["leg"];out=None
        for i,(x,z) in enumerate([(L["x"][0],1),(L["x"][0],-1),(L["x"][1],1),(L["x"][1],-1)]):
            hip,knee,ank,_=s.leg(i,x,z);e=chain(P,[hip,knee,ank],[L["r"][0],L["r"][1]*1.05,L["r"][1]],.05);out=e if out is None else np.minimum(out,e)
        return out
    def leg(s,i,x,z):
        L=s.d["leg"];f=s.p["feet"][i];w=L["z"]*z;calf=s.id=="calf"
        hip=s.b2w((x,L["top"]-s.by-.02,w*.95));lift=max(s.p["up"],0)
        foot=np.array([x+f[1]*2.2+(.035 if i in(1,2) else -.02),lift*.80+f[0]+.0,w*(1.18 if not calf else 1.35)])
        if s.p["up"]>.1:
            ln=L["top"]-.02;fx,fy=s.p["feet"][i];foot=s.b2w((x+fx,L["top"]-s.by-.02-ln*fy,w),False);u=s.R@np.array([0,1,0]);a=foot+u*.085;v=a-hip;D_=np.linalg.norm(v);l=max(ln*.50,D_/2+.004);h=np.sqrt(max(l*l-D_*D_/4,0));fw=s.R@np.array([1 if x>0 else -1,0,0]);v/=D_;fw=fw-v*(fw@v);fw/=np.linalg.norm(fw);return hip,(hip+a)/2+fw*h,a,foot
        a=foot+np.array([0,.085,0]);bow=(-.03 if x>0 else -.07)+(.10*lift if x>0 else -.12*lift)-(.10*s.low)
        knee=(hip+a)/2+np.array([bow,-.01,(-.055*z if calf else 0)]);return hip,knee,a,foot
    def along(s,P):
        """How far down its leg a point is: 0 at the hip and 1 at the hoof."""
        L=s.d["leg"];best=np.full(len(P),9.);out=np.zeros(len(P))
        for i,(x,z) in enumerate([(L["x"][0],1),(L["x"][0],-1),(L["x"][1],1),(L["x"][1],-1)]):
            h,k,a,_=s.leg(i,x,z)
            for A,B,t0 in((h,k,0),(k,a,.5)):
                v=B-A;t=np.clip(((P-A)@v)/(v@v),0,1);d=np.linalg.norm(P-A-t[:,None]*v,axis=1);m=d<best;best=np.where(m,d,best);out=np.where(m,t0+t*.5,out)
        return out
    def neck(s,P):
        n=s.d["neck"];a=s.b2w((n[0]-.06,n[1]-s.by-.06,0));b=s.h2w((-.09,-.07,0));m=(a+b)/2+np.array([.02,-.01,0]);r=n[2];return chain(P,[a,m,b],[r,r*.92,.135*s.hs],.06)
    def head(s,P):
        d,j,m=s.halves(P);return smin(d,j,.012 if m>.05 else .010)*s.hs*.96
    def halves(s,P):
        q=s.ph(P);h=s.d["head"];m=s.p["mouth"];sk=h["skull"];k=np.stack([q[:,0],q[:,1],np.abs(q[:,2])],-1)
        d=ell(q,(0,0,0),sk);d=smin(d,sph(k,(.055,-.075,.075),h["cheek"]),.07)
        mc=h["muzc"];mr=h["muz"]
        d=smin(d,ell(q,(mc[0]-.10,mc[1]+.045,0),(.14,mr[1]*.98,mr[2]*.80)),.07)
        mz=ell(q,(mc[0],mc[1],0),mr);mz=smin(mz,ell(k,(mc[0]+.02,mc[1]+.015,mr[2]*.45),(mr[0]*.82,mr[1]*.85,mr[2]*.58)),.05);d=smin(d,mz,.055)
        # the lower jaw opens around a joint far back
        a=.42*m;jx,jy=mc[0]-.17,mc[1]-.035;u=q.copy();x,y=q[:,0]-jx,q[:,1]-jy;u[:,0]=x*np.cos(a)-y*np.sin(a)+jx;u[:,1]=x*np.sin(a)+y*np.cos(a)+jy
        j=ell(u,(mc[0]-.02,mc[1]-mr[1]*.80,0),(mr[0]*.80,mr[1]*.42,mr[2]*.72))
        if m>.05:
            hole=ell(q,(mc[0]+.05,mc[1]-mr[1]*.80-.02*m,0),(mr[0]*.92,mr[1]*(.12+.40*m),mr[2]*.70));d=smax(d,-hole,.012)
            j=smax(j,-ell(u,(mc[0]+.02,mc[1]-mr[1]*.42,0),(mr[0]*.80,mr[1]*.36,mr[2]*.56)),.012)
        # eye sockets, nostrils
        e=s.d["eye"];d=smax(d,-sph(k,e["c"],e["r"]*1.0),.020)
        nx=mc[0]+mr[0]*.86;kk=k-V(nx-.012,mc[1]+mr[1]*.34,mr[2]*.56);v=np.stack([kk[:,0],kk[:,1]*.86-kk[:,2]*.5,kk[:,1]*.5+kk[:,2]*.86],-1);d=smax(d,-ell(v,(0,0,0),(.032,.016,.027)),.014)
        return d,j,m
    def ears(s,P):
        q=s.ph(P);E=s.d["ear"];out=None
        for z,i in((1,0),(-1,1)):
            base=np.array([-.035,.085,.150*z]);a=E["a"][i]-s.p["ears"]*.8;dr=np.array([-.10,np.sin(a),np.cos(a)*z]);dr/=np.linalg.norm(dr)
            bent=E.get("bent") and i==0;L=E["l"]
            up=np.array([-.05,1,0.])-dr*(dr@np.array([-.05,1,0.]));up/=np.linalg.norm(up);fw=np.cross(up,dr);fw*=np.sign(fw[0]) or 1
            r=q-base.astype(f4);t=r@dr.astype(f4);y=r@up.astype(f4);x=r@fw.astype(f4)
            if bent: # it folds over in the middle
                m=L*.50;o=t>m;tt=np.where(o,m+(m-t)*.25-y*.0,t);v=np.where(o,0,0)
                pts=curve([(0,0),(L*.30,.030),(L*.58,.022),(L*.74,-.050),(L*.76,-.130)],9);ds=None;xx=x+.012-.030*np.clip((.04-y)/.12,0,1)
                for g in range(8):
                    A,B=pts[g],pts[g+1];ba=np.array([B[0]-A[0],B[1]-A[1]]);pa=np.stack([t-A[0],y-A[1]],-1);hh=np.clip((pa@ba)/(ba@ba),0,1);dd=np.sqrt(((pa-hh[:,None]*ba)**2).sum(-1));u=(g+hh)/8
                    wd=E["w"]*.86*np.maximum(np.sin(np.pi*np.clip(u**.72*.93+.07,0,1)),0)**.75;c=np.sqrt(np.maximum(dd-wd,0)**2+np.maximum(np.abs(xx)-.005,0)**2)-.012;ds=c if ds is None else smin(ds,c,.02)
                e=ds
            else:
                u=np.clip(t/L,0,1);wd=E["w"]*np.maximum(np.sin(np.pi*np.clip(u**.72*.93+.07,0,1)),0)**.75;cu=x+.040*u-(y*y)*2.6/(E["w"]/.08)-.012
                e=np.sqrt(np.maximum(np.abs(y)-wd,0)**2+np.maximum(np.abs(cu)-.005,0)**2+np.maximum(np.abs(t-L/2)-L/2,0)**2)-.011
            e=smin(e,cap(q,tuple(base*np.array([1,1,.75])),tuple(base+dr*.05),.050,.022),.03);out=e if out is None else np.minimum(out,e)
        return out*s.hs*.75
    def coat(s,P):
        b=s.body(P);d=smin(b,s.legs(P),.10);d=smin(d,s.neck(P),.13);d=smin(d,s.head(P),.045);d=smin(d,s.ears(P),.018)
        return d
    # ---- parts of their own
    def hooves(s,P):
        """One hoof, split in two: the split shows as one short line in front."""
        L=s.d["leg"];out=None;r=L["r"][1]
        for i,(x,z) in enumerate([(L["x"][0],1),(L["x"][0],-1),(L["x"][1],1),(L["x"][1],-1)]):
            f=s.leg(i,x,z)[3];q=(P-f.astype(f4)).copy();q[:,0]-=(.10-q[:,1])*.26-.004;R=r*1.50
            two=None
            for w in(1,-1):
                c=q.copy();c[:,2]-=w*R*.30;rad=np.sqrt((c[:,0]/1.12)**2+(c[:,2]/.72)**2);e=smax(rad-(R*1.0-c[:,1]*.38),np.abs(c[:,1]-.058)-.058,.022);two=e if two is None else smin(two,e,.007)
            out=two if out is None else np.minimum(out,two)
        return out*.72
    def udder(s,P):
        b=s.d["body"];r=b["r"];q=s.pb(P);k=np.stack([q[:,0],q[:,1],np.abs(q[:,2])],-1);x=s.d["leg"]["x"][1]+.17;y=-r[1]*.93
        if s.id=="calf":return np.full(len(P),9.,f4)
        d=ell(q,(x,y,0),(.13,.085,.12));return smin(d,cap(k,(x+.03,y-.06,.05),(x+.035,y-.105,.055),.020,.015),.02)
    def fringe(s,P):
        """Only a soft shape under the locks, for the shade that they give."""
        t=s.d["head"]["skull"][1];q=s.ph(P);return ell(q,(.0,t*.86,0),(.13,.07,.12 if s.id=="round" else .07))*s.hs*.9
    def locks(s):
        """Hair as an artist draws it: whole locks with a sharp end, each with its own line. In the space of the head."""
        K=s.d["fringe"];t=s.d["head"]["skull"][1];out=[]
        def L(c,w,**k):out.append((c,w,k))
        if K=="big":
            for z,l in((-.09,.30),(.0,.33),(.09,.30)):L([(.03,t+.005,z*.3),(-.09,t+.035,z*.9),(-.185,t*.72,z*1.25),(-.215,t*.72-l*.42,z*1.3)],.070)
            for z in(-1,1):L([(-.02,t+.010,.03*z),(-.03,t+.030,.115*z),(-.045,t*.60,.215*z),(-.02,.035,.232*z)],.062);L([(.02,t+.012,.03*z),(.045,t+.035,.115*z),(.055,t*.62,.208*z),(.075,.055,.215*z)],.060)
            for z,x,y,w in((-.150,.172,.085,.056),(.155,.165,.075,.056),(-.088,.222,.050,.060),(.098,.215,.060,.058),(.040,.238,.015,.060),(-.030,.236,.040,.062)):L([(-.05,t+.0,z*.15),(.055,t+.055,z*.45),(.165,t*.78+.03,z*.92),(x,y,z*1.10+(.018 if z>0 else -.012))],w)
        elif K=="tuft":
            for z,x,y,w in((.050,-.09,.225,.036),(-.050,-.08,.215,.036),(.0,-.115,.245,.040)):L([(.02,t-.01,z*.3),(-.03,t+.05,z*.8),(x,y,z*1.7)],w)
            for z,x,y,w in((-.070,.120,.125,.038),(.078,.115,.115,.038),(-.026,.172,.085,.042),(.036,.165,.105,.040)):L([(-.055,t-.02,z*.2),(.005,t+.052,z*.5),(.105,t*.80+.035,z*.95),(x,y,z*1.35)],w)
        elif K=="curl":
            for z,x,y,w in((.095,-.110,.150,.046),(-.095,-.105,.155,.046),(.0,-.165,.165,.050)):L([(.03,t-.005,z*.2),(-.03,t+.030,z*.8),(x,y,z*1.45)],w)
            for z,x,y,e,w in((-.10,.105,.190,-.030,.040),(.105,.110,.175,.030,.040),(-.045,.180,.135,-.030,.044),(.05,.172,.150,.035,.044),(.0,.190,.105,.0,.040)):L([(-.055,t-.02,z*.2),(.01,t+.062,z*.5),(.115,t*.82+.050,z),(x+.018,y,z*1.25+e*.4),(x+.004,y-.022,z*1.3+e)],w)
        else:
            for z,x,y,w in((.11,-.10,.185,.052),(-.12,-.09,.180,.052),(.02,-.16,.215,.056),(-.045,-.03,.315,.046),(.055,.01,.300,.044)):L([(.02,t-.02,z*.25),(-.01,t+.06,z*.7),(x,y,z*1.6)],w)
            for z,x,y,w in((-.120,.120,.125,.040),(.115,.125,.145,.040),(-.055,.195,.045,.046),(.060,.178,.115,.044),(.005,.200,.080,.046)):L([(-.055,t-.02,z*.2),(.01,t+.065,z*.45),(.120,t*.80+.04,z*.95),(x,y,z*1.3+.015)],w)
        return out
    def tufts(s):
        """The same for soft places of the coat, in the world: cheeks, chest, over the hooves, and the end of the tail."""
        out=[];H=lambda c:[s.h2w(p) for p in c];u=1. if s.id!="calf" else .9
        for z in(1,-1):
            for x,y,l,w in((-.050,.005,.095,.034),(-.020,-.055,.105,.038),(.025,-.105,.090,.034)):out.append(("cheek",H([(x+.05,y+.035,.135*z),(x-.005,y+.0,.186*z*u),(x-.045,y-l*.72,.196*z*u)]),w*s.hs,s.Hc))
        n=s.d["neck"];a=s.b2w((n[0],n[1]-s.by-.06,0));R_=n[2];ctr=a-s.R@np.array([.25,0,0])
        for z,y,l in((-.10,-.02,.13),(.10,-.02,.13),(-.055,-.085,.14),(.06,-.095,.14),(.0,-.03,.15)):out.append(("chest",[a+s.R@np.array(v) for v in((R_*.80-abs(z)*.5,y+.07,z*.9),(R_*1.06-abs(z)*.75,y,z*1.1),(R_*1.02-abs(z)*.7,y-l*.75,z*.9))],.050,ctr))
        L=s.d["leg"];rr=L["r"][1]
        for i,(x,z) in enumerate([(L["x"][0],1),(L["x"][0],-1),(L["x"][1],1),(L["x"][1],-1)]):
            _,_,A,f=s.leg(i,x,z)
            for j in range(8):
                t=j/8*2*np.pi+.39+.3*i;v=np.array([np.cos(t),0,np.sin(t)]);e=.010*(j%2);out.append(("foot",[A+v*rr*.70+np.array([0,.085,0]),A+v*rr*1.06+np.array([0,.045,0]),A+v*rr*1.30+np.array([0,-.004-e,0])],rr*.66,A))
        c=s.tail(np.zeros((1,3),f4))[1];e=np.array(c[-1]);v=e-np.array(c[-3]);v/=np.linalg.norm(v);sd=np.cross(v,[0,0,1.]);sd/=np.linalg.norm(sd)
        for a_,z,l in((.040,.02,.19),(-.040,-.02,.20),(.0,.035,.24),(.018,-.045,.18),(-.012,.050,.21),(.020,.045,.22)):
            q=sd*a_+np.array([0,0,z]);out.append(("tuft",[e-v*.045,e+v*l*.30+q*.9,e+v*l*.70+q,e+v*l*1.05+q*.3],.046,e+v*l*.3))
        return out
    def horns(s,P):
        h=s.d["horn"]
        if not h:return np.full(len(P),9.,f4)
        q=s.ph(P);k=np.stack([q[:,0],q[:,1],np.abs(q[:,2])],-1);t=s.d["head"]["skull"][1];return chain(k,curve([(-.03,t*.72,.10),(-.03,t*.72+h*.75,.135),(-.02,t*.72+h*1.7,.128)],5),[.030,.027,.023,.018,.011],.01)*s.hs*.95
    def tail(s,P):
        b=s.d["body"];r=b["r"];w=s.p["tail"];L=s.d["tail"];x=-r[0]*.97;pts=[(x+.05,r[1]*.55,0),(x-.07,r[1]*.50+.09*w,.0),(x-.16,.0+.36*w*L,.04),(x-.17-.10*w,-.20*L+.62*w*L,.07),(x-.13-.10*w,-.33*L+.86*w*L,.08)]
        c=[s.b2w(p) for p in curve(pts,9)];return chain(P,c,[.040,.034,.028,.024,.021,.019,.018,.017,.010],.02),c
    def tuft(s,P):
        c=s.tail(P[:1])[1];e=np.array(c[-1]);v=e-np.array(c[-3]);v/=np.linalg.norm(v);d=None;sd=np.cross(v,[0,0,1.]);sd/=np.linalg.norm(sd)
        for a,z,l in((0,0,.21),(.05,.03,.17),(-.05,-.02,.18),(.02,-.045,.15),(-.025,.045,.16)):
            g=chain(P,[tuple(e-v*.03),tuple(e+v*l*.4+sd*a*.9+np.array([0,0,z*.9])),tuple(e+v*l*.75+sd*a*.9+np.array([0,0,z])),tuple(e+v*l+sd*a*.2+np.array([0,0,z*.4]))],[.020,.040,.030,.004],.012);d=g if d is None else smin(d,g,.012)
        return d
    def tongue(s,P):
        m=s.p["mouth"]
        if m<.1:return np.full(len(P),9.,f4)
        q=s.ph(P);mc=s.d["head"]["muzc"];mr=s.d["head"]["muz"];out=.03 if s.id=="clumsy" else 0
        c=[(mc[0]-.06,mc[1]-mr[1]*.98-.035*m,0),(mc[0]+mr[0]*.45,mc[1]-mr[1]*.95-.05*m,0.),(mc[0]+mr[0]*.80+out,mc[1]-mr[1]*1.02-.075*m-out,.01)]
        u=q.copy();u[:,2]*=.62;return chain(u,c,[.035,.038,.028],.02)*s.hs*.9
    def lids(s,P):
        """The upper lid closes from above, the lower one rises when she is happy."""
        q=s.ph(P);e=s.d["eye"];k=np.stack([q[:,0],q[:,1],np.abs(q[:,2])],-1);r=e["r"];c=np.array(e["c"]);w=k-c.astype(f4);o=s.p["eye"];hp=s.p["happy"]
        shell=np.abs(np.sqrt((w**2).sum(-1))-(r*1.065))-.0075
        ax=np.array([.80,0,.60]);f=w@ax.astype(f4);y=w[:,1]
        lat=w@np.array([-.60,0,.80],f4);top=y*.94-f*(-.46+1.20*o)+lat*s.p['sad'];d=smax(shell,-(top),.004)
        if hp:d=smax(shell,-f-.02,.004)
        elif o<.8: # half shut: an edge that bends with the ball, and falls gently to the outside
            la=w@np.array([-.60,0,.80],f4);u=np.arctan2(la,f);el=np.arcsin(np.clip(y/np.maximum(np.sqrt((w**2).sum(-1)),1e-5),-1,1));d=smax(smax(shell,-(el-s.edge(u))*r,.003),-f-.02,.004)
        return d*s.hs*.8
    def edge(s,u):
        o=s.p['eye'];e0=-.62+1.42*o;return e0-.34*u*u-.16*u
    def lash(s,P):
        if not s.d["lash"] and not s.p["happy"]:return np.full(len(P),9.,f4)
        q=s.ph(P);e=s.d["eye"];k=np.stack([q[:,0],q[:,1],np.abs(q[:,2])],-1);r=e["r"]*1.085;c=np.array(e["c"]);o=s.p["eye"];hp=s.p["happy"];d=None
        b0=.70-(1.1*(1-o)) if not hp else -.02
        if hp:
            m=np.array([.80,0,.60]);side=np.array([-.60,0,.80]);pts=[]
            for u in np.linspace(-1.05,1.05,9):
                el=.42-.62*u*u;v=m*np.cos(u)+side*np.sin(u);v=v*np.cos(el)+np.array([0,np.sin(el),0]);pts.append(tuple(c+v*r*1.015))
            g=chain(k,pts,[.0050,.0085,.0105,.0115,.0118,.0115,.0108,.0090,.0055],.004);d=g
        elif o<.8:
            m=np.array([.80,0,.60]);side=np.array([-.60,0,.80]);on=lambda u,k:c+((m*np.cos(u)+side*np.sin(u))*np.cos(s.edge(u))+np.array([0,np.sin(s.edge(u)),0]))*r*k
            d=chain(k,[tuple(on(u,1.0)) for u in np.linspace(-1.0,1.12,9)],[.0030,.0050,.0062,.0070,.0076,.0080,.0080,.0072,.0045],.004)
            for i,u in enumerate((.42,.72,1.02) if s.d['lash'] else ()):
                p0=on(u,1.0);n=(p0-c)/r;out=n*.5+side*.55+np.array([0,.10-.10*i,0]);out/=np.linalg.norm(out);l=.028+.007*i;d=np.minimum(d,chain(k,[tuple(p0),tuple(p0+out*l*.55),tuple(p0+out*l+np.array([0,.007,0]))],[.0050,.0040,.0012],.004))
        for i,a in enumerate((.62,.85,1.08,1.30) if s.d['lash'] and not hp and o>=.8 else ()):
            el=b0*(1-.16*i)+(0 if not hp else -.10*i*.5);n=np.array([np.cos(el)*np.cos(a+.1),np.sin(el),np.cos(el)*np.sin(a+.1)]);p0=c+n*r;out=n*.5+np.array([.0,.42 if not hp else -.10,.62]);out/=np.linalg.norm(out);l=.026+.008*i
            g=chain(k,[tuple(p0),tuple(p0+out*l*.55),tuple(p0+out*l+np.array([0,.009 if not hp else -.004,0]))],[.0045,.0036,.0012],.004);d=g if d is None else np.minimum(d,g)
        return d*s.hs*.9
    def lay(s,pts,out=.0):
        p=np.array([s.h2w(v) for v in pts],f4)
        for _ in range(6):n=grad(s.head,p);p=p-n*(s.head(p)-out)[:,None]
        return [tuple(v) for v in p]
    def smile(s,P):
        if s.p["mouth"]>.05:return np.full(len(P),9.,f4)
        h=s.d["head"];mc=h["muzc"];mr=h["muz"];U=np.linspace(-1,1,13)
        pts=s.lay([(mc[0]+mr[0]*(1.0-.55*u*u),mc[1]-mr[1]*(.46-.62*abs(u)**2.6),mr[2]*1.02*u) for u in U],.001);d=chain(P,pts,[.0030+.0034*(1-abs(u)**4) for u in U],.004)
        q=s.lay([(mc[0]+mr[0]*1.1,mc[1]-mr[1]*t,0) for t in(.30,.38,.46)],.001);return smin(d,chain(P,q,[.0035,.0040,.0045],.004),.006)
    def brows(s,P):
        e=s.d["eye"];c=np.array(e["c"]);r=e["r"];d=None;up=1.62+.28*s.p["happy"];sad=s.p["sad"]
        for z in(1,-1):
            pts=[]
            for u in np.linspace(-.62,.72,6):pts.append((c[0]+r*.50-.30*r*u,c[1]+r*(up-.28*u*u-sad*1.1*u),(c[2]+r*u*1.0)*z))
            g=chain(P,s.lay(pts,.003),[.006,.0125,.0150,.0140,.0100,.0035],.01);d=g if d is None else np.minimum(d,g)
        return d+.0012*np.sin(P[:,2]*420+P[:,1]*260)
    def folds(s,P):
        """A few lines of ink where a leg goes over into the body."""
        L=s.d["leg"];r=s.d["body"]["r"];d=None
        for z in(1,):
            for c in([(L["x"][0]-.045,r[1]*.12),(L["x"][0]-.115,-r[1]*.30),(L["x"][0]-.100,-r[1]*.78)],[(L["x"][1]+.07,r[1]*.16),(L["x"][1]+.165,-r[1]*.26),(L["x"][1]+.118,-r[1]*.80)]):
                m=curve([(x,y,0) for x,y in c],8);p=np.array([s.b2w((x,y,(r[2]+.05)*z)) for x,y,_ in m],f4)
                for _ in range(8):n=grad(s.coat,p);p=p-n*s.coat(p)[:,None]*.9
                w=[.0010+.0032*np.sin(np.pi*min(1,i/7*.9+.08)) for i in range(8)];g=chain(P,[tuple(v) for v in p],w,.003);d=g if d is None else np.minimum(d,g)
        return d
    def eyes(s): e=s.d["eye"];return [(s.h2w((e["c"][0],e["c"][1],e["c"][2]*z)),e["r"]*s.hs) for z in(1,-1)]
def s_shade(allf):
    def ao(x):
        P,N=x[:,:3],x[:,3:];v=np.zeros(len(P),f4);w=1.
        for e in(.012,.03,.07,.14,.24):v+=w*np.clip(e-np.minimum(allf(P+N*e),(P+N*e)[:,1]+.03),0,e)/e;w*=.8
        return np.clip(1-v*.42,0,1)
    def su(x):
        P,N=x[:,:3],x[:,3:];r=np.ones(len(P),f4);t=np.full(len(P),.028,f4)
        for _ in range(16):d=allf(P+N*.010+t[:,None]*SUN.astype(f4));r=np.minimum(r,14*d/t);t+=np.clip(d,.02,.09)
        return np.clip(r,0,1)
    return lambda p,n:(chunks(ao,np.concatenate([p,n],1).astype(f4)),chunks(su,np.concatenate([p,n],1).astype(f4)))
def tube(pts,w,mid,N=16,M=14,flat=.40):
    """One lock: wide where it lies, flat, and sharp at its end."""
    c=np.array(curve(pts,N));T=np.gradient(c,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);o=c-np.array(mid);o-=T*(o*T).sum(1,keepdims=True);o/=np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-6);sd=np.cross(T,o)
    t=np.linspace(0,1,N);W=w*np.clip(.62+1.1*t-.2*t*t,0,1)*np.sqrt(np.clip(1-t**2.6,0,1))*(1-.30*t);W[-1]=.0006;a=np.arange(M)/M*2*np.pi;p=[];n=[];st=[]
    for i in range(N):
        for k in a:
            x,y=np.cos(k),np.sin(k);p.append(c[i]+sd[i]*W[i]*x+o[i]*W[i]*flat*y);v=sd[i]*x*flat+o[i]*y;n.append(v/np.linalg.norm(v));st.append((x if y>=0 else x,t[i]))
    p=np.array(p);n=np.array(n);tri=[]
    for i in range(N-1):
        for k in range(M):
            A,B,C,D_=i*M+k,i*M+(k+1)%M,(i+1)*M+k,(i+1)*M+(k+1)%M;tri+=[(A,B,C),(B,D_,C)]
    tri=np.array(tri);f=np.cross(p[tri[:,1]]-p[tri[:,0]],p[tri[:,2]]-p[tri[:,0]]);
    if ((f*n[tri[:,0]]).sum(1)).mean()<0:tri=tri[:,::-1]
    return p,n,tri,np.array(st)
def build(id,pose,out,fine=1.):
    t0=time.time();c=Cow(id,pose);b=c.d["body"];top=c.Hc[1]+.52;L=b["r"][0]+.35;lo=(-L,-.02,-.55);hi=(L+.75,top,.75)
    hb=lambda r:(c.Hc-r*c.hs,c.Hc+r*c.hs);allf=lambda P:np.minimum(np.minimum(c.coat(P),c.fringe(P)),c.udder(P));parts=[]
    first=s_shade(allf)
    def add(name,f,lo,hi,h,occ=True):
        lo=np.array(lo,float);hi=np.array(hi,float);lo[1]=max(lo[1],-.03);p,n,T=mesh(f,lo,hi,h)
        if not len(T):return
        a=np.ones(len(p),f4);sh=np.ones(len(p),f4)
        if occ:
            a,sh=first(p,n)
        qb=c.pb(p);qh=c.ph(p)
        w=np.zeros(len(p),f4);lg=np.zeros(len(p),f4);ear=np.zeros(len(p),f4)
        if name=="coat":
            db,dh,dl,dn,de=[chunks(g,p) for g in(c.body,c.head,c.legs,c.neck,c.ears)];w=np.clip(.5+(np.minimum(db,dn)-np.minimum(dh,de))/.05,0,1);lg=np.clip(.5+(np.minimum(db,dn)-dl)/.07,0,1);ear=np.clip(.5+(dh-de)/.02,0,1)*(np.abs(de)<.02)*(w>.3)
        parts.append(D(name=name,p=p,n=n,t=T,qb=qb,qh=qh,k=np.stack([a,sh,w,lg],-1),ear=ear,st=np.stack([np.zeros(len(p)),c.along(p) if name=='coat' else np.zeros(len(p))],-1).astype(f4)))
    def strands(name,items,wh):
        P=[];Nn=[];T=[];S=[];o=0
        for pts,w,mid in items:
            p,n,t,st=tube(pts,w,mid);P.append(p);Nn.append(n);T.append(t+o);S.append(st);o+=len(p)
        p=np.concatenate(P).astype(f4);n=np.concatenate(Nn).astype(f4);a,sh=first(p+n*.02,n);parts.append(D(name=name,p=p,n=n,t=np.concatenate(T),qb=c.pb(p),qh=c.ph(p),k=np.stack([.35+.65*a,sh,np.full(len(p),wh,f4),np.full(len(p),1. if name=='foot' else 0.,f4)],-1),ear=np.zeros(len(p),f4),st=np.concatenate(S) if name!='foot' else np.concatenate(S).astype(f4)))
    H=lambda r:hb(np.array(r) if np.ndim(r) else r)
    add("coat",c.coat,lo,hi,.0085*fine)
    add("hoof",c.hooves,lo,(hi[0],c.T[1]+.2,hi[2]),.010)
    add("skin",c.udder,(-L,lo[1],-.35),(.4,c.T[1],.35),.010)
    strands("hair",[([c.h2w(p) for p in q],w*c.hs,c.h2w((0,-.02,0))) for q,w,_ in c.locks()],1.)
    for nm,wh in(("cheek",1.),("chest",0.),("foot",0.),("tuft",0.)):strands(nm,[t[1:] for t in c.tufts() if t[0]==nm],wh)
    add("fold",c.folds,(lo[0],.1,0),(lo[0]+2*L,c.T[1]+.5,.6),.0045,False)
    add("brow",c.brows,*H(.36),.0046*fine)
    add("smile",c.smile,*H(.42),.0034*fine)
    add("horn",c.horns,*H(.45),.0075)
    add("tail",lambda P:c.tail(P)[0],(-L-.45,0,-.3),(-b["r"][0]*.6,c.T[1]+1.1,.4),.009)
    add("tongue",c.tongue,*H(.45),.0065)
    add("lid",c.lids,*H(.32),.0048*fine,False)
    add("lash",c.lash,*H(.36),.0030*fine)
    bin=b"";info=[]
    for q in parts:
        o={}
        for k in("p","n","t","qb","qh","k","ear","st"):
            a=np.ascontiguousarray(q[k].astype(np.uint32 if k=="t" else f4));o[k]=[len(bin),a.size];bin+=a.tobytes()
        info.append(D(name=q["name"],**o))
    f=c.HR@np.array([1,0,0]);e=c.d["eye"]
    J=D(id=id,pose=pose,parts=info,eyes=[D(c=[float(x) for x in a],r=float(r)) for a,r in c.eyes()],head=c.HR.tolist(),headc=c.Hc.tolist(),hs=c.hs,gaze=c.p["gaze"],eye=c.p["eye"],happy=c.p["happy"],mc=c.d["head"]["muzc"],mr=c.d["head"]["muz"],skull=c.d["head"]["skull"],ec=e["c"],br=b["r"],tris=int(sum(len(q["t"]) for q in parts)))
    open(out+".bin","wb").write(bin);json.dump(J,open(out+".json","w"));print(id,pose,J["tris"],"tris",round(time.time()-t0,1),"s",flush=True)
if __name__=="__main__":build(sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]) if len(sys.argv)>4 else 1.)
