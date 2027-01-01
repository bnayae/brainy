"""A cow that can move: her shape at rest, and which bones hold each point. python3 rig.py <id> <out> [fine]"""
import sys,json,time
import numpy as np
import cow as C
from sdf import *
B={n:i for i,n in enumerate(["body","neck","head","jaw","earL","earR","tail0","tail1","tail2","tail3","tuft"]+[f"leg{i}{p}" for i in range(4) for p in("a","b","c")]+["fringe","brow","tongue"])}
def rig(id,out,fine=1.):
    t0=time.time();c=C.Cow(id,"rest");L=c.d["leg"];LX=[(L["x"][0],1),(L["x"][0],-1),(L["x"][1],1),(L["x"][1],-1)];legs=[c.leg(i,*LX[i]) for i in range(4)]
    n=c.d["neck"];na=c.b2w((n[0]-.06,n[1]-c.by-.06,0));tail=[np.array(p) for p in c.tail(np.zeros((1,3),f4))[1]];tj=[tail[0],tail[2],tail[4],tail[6],tail[8]]
    h=c.d["head"];mc,mr=h["muzc"],h["muz"];piv=dict(body=c.T,neck=na,head=c.Hc,jaw=c.h2w((mc[0]-.17,mc[1]-.035,0)),earL=c.h2w((-.035,.085,.150)),earR=c.h2w((-.035,.085,-.150)),tail=tj,legs=[[q for q in l] for l in legs],tongue=c.h2w((mc[0]-.06,mc[1]-mr[1]*.98-.012,0)),crown=c.h2w((-.03,h["skull"][1],0)))
    parts=[]
    def soft(P,fs,k):
        """The nearest bones hold a point, and it goes over softly from one to the next."""
        D=np.stack([chunks(f,P) for _,f in fs],1);W=np.exp(-(D-D.min(1,keepdims=True))/k);W[W<.02]=0;ix=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,ix,1);w/=w.sum(1,keepdims=True);I=np.array([b for b,_ in fs])[ix];z=4-I.shape[1];return np.pad(I,((0,0),(0,z))),np.pad(w,((0,0),(0,z)))
    def one(P,b): return np.tile([b,0,0,0],(len(P),1)),np.tile([1.,0,0,0],(len(P),1))
    def coatw(P):
        seg=lambda i,a,b,ra,rb:(lambda x:cap(x,tuple(legs[i][a]),tuple(legs[i][b]),ra,rb));r=L["r"];fs=[(B["body"],c.body),(B["neck"],c.neck)]
        for i in range(4):fs+=[(B[f"leg{i}a"],seg(i,0,1,r[0],r[1])),(B[f"leg{i}b"],seg(i,1,2,r[1],r[1]))]
        si,sw=soft(P,fs+[(B["head"],lambda x:c.halves(x)[0]*c.hs)],.026)
        d,j,_=[chunks(lambda x,q=q:c.halves(x)[q]*c.hs,P) if q<2 else 0 for q in range(3)];e=chunks(c.ears,P);q=c.ph(P);out=np.zeros((len(P),len(B)));np.put_along_axis(out,si,sw,1)
        hd=out[:,B["head"]].copy();jw=1/(1+np.exp(np.clip((j-d)/.007,-40,40)))*(hd>.5);ew=1/(1+np.exp(np.clip((e/.75-d)/.012+.6,-40,40)))*(hd>.3)*(np.abs(q[:,2])>.13)
        out[:,B["jaw"]]+=hd*jw*(1-ew);out[:,B["earL"]]+=hd*ew*(q[:,2]>0);out[:,B["earR"]]+=hd*ew*(q[:,2]<0);out[:,B["head"]]=hd*(1-ew)*(1-jw)
        ix=np.argsort(-out,1)[:,:4];w=np.take_along_axis(out,ix,1);return ix,w/w.sum(1,keepdims=True)
    def tailw(P):return soft(P,[(B[f"tail{i}"],(lambda i:lambda x:cap(x,tuple(tj[i]),tuple(tj[i+1]),.02,.02))(i)) for i in range(4)],.030)
    def footw(P):
        k=np.argmin(np.stack([np.linalg.norm(P-l[2],axis=1) for l in legs],1),1);return np.stack([np.array([B[f"leg{i}c"] for i in range(4)])[k],*[np.zeros(len(P),int)]*3],1),np.tile([1.,0,0,0],(len(P),1))
    def neckbody(P):return soft(P,[(B["body"],c.body),(B["neck"],c.neck)],.05)
    W=dict(coat=coatw,hoof=footw,skin=lambda P:one(P,B["body"]),hair=lambda P:one(P,B["fringe"]),horn=lambda P:one(P,B["head"]),tail=tailw,tuft=lambda P:one(P,B["tuft"]),tongue=lambda P:one(P,B["tongue"]),lid=lambda P:one(P,B["head"]),lash=lambda P:one(P,B["head"]),smile=lambda P:one(P,B["head"]),brow=lambda P:one(P,B["brow"]),fold=lambda P:one(P,B["body"]),cheek=lambda P:one(P,B["head"]),chest=neckbody,foot=footw)
    # everything that a still cow has, from the same place
    C.build(id,"rest",out+"-tmp",fine);J=json.load(open(out+"-tmp.json"));raw=open(out+"-tmp.bin","rb").read();bin=b"";info=[]
    def put(a,t):
        nonlocal bin
        a=np.ascontiguousarray(a.astype(t));o=[len(bin),int(a.size)];bin+=a.tobytes();return o
    def part(name,arr,state=None):
        P=arr["p"].reshape(-1,3);si,sw=W[name](P);info.append(dict(name=name,state=state,**{k:put(v,np.uint32 if k=="t" else f4) for k,v in arr.items()},si=put(si,f4),sw=put(sw,f4)))
    for p in J["parts"]:
        if p["name"] in("lid","lash","smile"):continue
        part(p["name"],{k:np.frombuffer(raw,np.uint32 if k=="t" else f4,p[k][1],p[k][0]) for k in("p","n","t","qb","qh","k","ear","st")})
    hb=lambda r:(c.Hc-r*c.hs,c.Hc+r*c.hs)
    def extra(name,o,f,box,h,state):
        p,n,T=mesh(f,*hb(box),h)
        if len(T):z=len(p);part(name,dict(p=p,n=n,t=T,qb=c.pb(p),qh=c.ph(p),k=np.tile(np.array([1,1,1,0],f4),(z,1)),ear=np.zeros(z,f4),st=np.zeros((z,2),f4)),state)
    for st,o in(("open",dict(eye=1.)),("half",dict(eye=.66)),("low",dict(eye=.36)),("happy",dict(eye=0,happy=1))):
        e=C.Cow(id,"rest");e.p.update(o);extra("lid",e,e.lids,.32,.0048*fine,st);extra("lash",e,e.lash,.36,.0034*fine,st)
    e=C.Cow(id,"rest");e.p.update(mouth=0);extra("smile",e,e.smile,.42,.0036*fine,"shut")
    J["parts"]=info;J["bones"]=B;J["piv"]=json.loads(json.dumps(piv,default=lambda a:np.asarray(a).tolist()));J["rest"]=dict(mouth=.35,up=0,hipTop=L["top"],legz=L["z"]);J["r"]=L["r"]
    J["tris"]=int(sum(q["t"][1] for q in info)//3);open(out+".bin","wb").write(bin);json.dump(J,open(out+".json","w"));print(id,J["tris"],"tris",round(len(bin)/1e6,1),"MB",round(time.time()-t0,1),"s",flush=True)
if __name__=="__main__":rig(sys.argv[1],sys.argv[2],float(sys.argv[3]) if len(sys.argv)>3 else 1.)
