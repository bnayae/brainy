"""Fewer triangles for a cow that was made by rig.py, one mesh with a place in one picture, and everything that the picture is painted from."""
import json,sys,numpy as np,xatlas,fast_simplification as fs
SRC=sys.argv[1];SIZE=int(sys.argv[2]) if len(sys.argv)>2 else 2048
J=json.load(open(SRC+".json"));B=open(SRC+".bin","rb").read()
at=lambda p,k,n:np.frombuffer(B,np.uint32 if k=="t" else np.float32,p[k][1],p[k][0]).reshape(-1,n)
MOST=dict(coat=4600,hoof=420,skin=260,hair=700,cheek=120,chest=100,foot=640,tuft=170,fold=110,brow=90,horn=150,tail=260,tongue=220,lid=420,lash=170,smile=150)
KIND=dict(coat=0,hoof=1,skin=2,hair=3,horn=4,tail=5,tuft=6,tongue=7,lid=8,lash=9,smile=9,brow=3,fold=9,cheek=10,chest=10,foot=10)
LINE=dict(coat=1,hoof=.8,skin=.6,hair=.60,horn=.7,tail=.8,tuft=.7,tongue=.4,lid=.62,lash=0,smile=0,brow=.45,fold=0,cheek=.42,chest=.42,foot=0)
NAMES=("qb","qh","k","ear","st","si","sw");W=dict(qb=3,qh=3,k=4,ear=1,st=2,si=4,sw=4)
out={k:[] for k in("p","n",*NAMES,"kind","line")};T=[];parts=[];base=0
for p in J["parts"]:
    P,N,F=at(p,"p",3),at(p,"n",3),at(p,"t",3).astype(np.int64)
    # points that are in the same place are one, or the mesh would tear
    key=np.round(P/1e-6).astype(np.int64);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1);Q=P[first];G=inv[F];G=G[(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,0]!=G[:,2])]
    most=MOST[p["name"]]
    q,t=(Q,G) if len(G)<=most else fs.simplify(Q.astype(np.float32),G.astype(np.int32),target_count=most,agg=3)
    q=np.asarray(q,np.float32);t=np.asarray(t,np.int64)
    # its own way out, to choose between two sides of a thin thing
    fn=np.cross(q[t[:,1]]-q[t[:,0]],q[t[:,2]]-q[t[:,0]]);vn=np.zeros_like(q)
    for i in range(3):np.add.at(vn,t[:,i],fn)
    vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
    near=np.zeros(len(q),int)
    for i in range(0,len(q),256):
        d=((q[i:i+256,None]-P[None])**2).sum(2);d=np.sqrt(d)+.02*(1-(vn[i:i+256,None]*N[None]).sum(2));near[i:i+256]=d.argmin(1)
    out["p"].append(q);out["n"].append(N[near])
    for k in NAMES:out[k].append(at(p,k,W[k])[near])
    out["kind"].append(np.full((len(q),1),KIND[p["name"]],np.float32));out["line"].append(np.full((len(q),1),LINE[p["name"]],np.float32))
    parts.append((p["name"],p.get("state"),len(t)));T.append(t+base);base+=len(q);print(p["name"],p.get("state"),len(F),"->",len(t),len(q))
a={k:np.concatenate(v).astype(np.float32) for k,v in out.items()};t=np.concatenate(T).astype(np.uint32)
# The head and what is near to the eye gets more of the picture.
big=np.ones(len(a["p"]),np.float32);hd=a["k"][:,2];big+=.55*hd;big[a["kind"][:,0]==9]=.25
order=t.copy();atlas=xatlas.Atlas()
# How much of the picture a part gets, for its size: little for wool and hair, and more for the face.
SHARE=dict(foot=.55,hair=.75,tail=.6,hoof=.6,horn=.6,tongue=.5,tuft=.6,skin=.9,cheek=.7,chest=.6,fold=.3,lash=.4,smile=.4,brow=.7,lid=1.1)
Pm=a["p"].copy();Pm+=(Pm-np.array(J["headc"],np.float32))*(.35*hd*(a["kind"][:,0]==0))[:,None]
i=0
for (name,_,_),q in zip(parts,out["p"]):Pm[i:i+len(q)]*=SHARE.get(name,1);i+=len(q)
atlas.add_mesh(Pm,t,a["n"])
c=xatlas.ChartOptions();c.max_iterations=4;c.normal_deviation_weight=1.2;c.max_cost=6.
o=xatlas.PackOptions();o.padding=4;o.resolution=SIZE;o.bilinear=True;o.create_image=False;o.bruteForce=True
atlas.generate(c,o);v,ix,uv=atlas[0];print("charts",atlas.chart_count,"use",atlas.utilization,"verts",len(v),"atlas",atlas.width,atlas.height,atlas.atlas_count)
b={k:x[v] for k,x in a.items()};b["uv"]=np.asarray(uv,np.float32);ix=np.asarray(ix,np.uint32)
head=dict(n=len(v),tris=len(ix),size=[atlas.width,atlas.height],parts=[],at={});raw=b"";i=0
for n,s,c_ in parts:head["parts"].append(dict(name=n,state=s,start=i,count=c_));i+=c_
for k,x in b.items():x=np.ascontiguousarray(x,np.float32);head["at"][k]=[len(raw),x.shape[1]];raw+=x.tobytes()
head["t"]=len(raw);raw+=ix.astype(np.uint32).tobytes()
for k in("mc","mr","skull","ec","eyes","hs","headc","bones","piv","gaze"):head[k]=J[k]
json.dump(head,open("low.json","w"));open("low.bin","wb").write(raw)
