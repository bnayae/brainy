"""The picture and the small file that the game reads, from low.py and the two pictures of bake.mjs."""
import json,sys,numpy as np
from PIL import Image
OUT,WIDE,Q=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
J=json.load(open("low.json"));B=open("low.bin","rb").read();n=J["n"]
get=lambda k:np.frombuffer(B,np.float32,n*J["at"][k][1],J["at"][k][0]).reshape(n,-1)
im=Image.open("bake0.png").convert("RGBA");w,h=J["size"];high=round(WIDE*h/w);S=im.size[0]
a=np.asarray(im,np.float32).copy();on=a[...,3]>0;c=a[...,:3]*on[...,None];m=on.astype(np.float32)
# The colour goes on around every piece, so that no black comes in from between them.
for _ in range(14):
    s=np.zeros_like(c);k=np.zeros_like(m)
    for d,ax in((1,0),(-1,0),(1,1),(-1,1)):s+=np.roll(c*m[...,None],d,ax);k+=np.roll(m,d,ax)
    new=(m==0)&(k>0);c[new]=s[new]/k[new][:,None];m[new]=1
c[m==0]=(150,130,125)
Image.fromarray(np.clip(c+.5,0,255).astype(np.uint8)).resize((WIDE,high),Image.LANCZOS).save(OUT+".webp",quality=Q,method=6)
uv=get("uv");g=np.asarray(Image.open("bake1.png").convert("L"),np.float32)/255
gloss=g[np.clip(((1-uv[:,1])*S).astype(int),0,S-1),np.clip((uv[:,0]*S).astype(int),0,S-1)]
kind,line,k=get("kind")[:,0],get("line")[:,0],get("k")
# Every number is kept as small as it can be: a point in 2 metres of 32767 steps, and shares of one.
parts=dict(
    positions=np.concatenate([get("p")/2,line[:,None]],1)*32767,normals=np.concatenate([get("n"),np.zeros((n,1))],1)*127,uvs=uv*65535,
    bones=get("si"),weights=(lambda w:np.concatenate([w[:,:1]+255-w.sum(1,keepdims=True),w[:,1:]],1))(np.round(get("sw")*255)),
    tones=np.clip(np.stack([k[:,0],k[:,1],gloss,(kind==9)*1.],1),0,1)*255)
KINDS=dict(positions=np.int16,normals=np.int8,uvs=np.uint16,bones=np.uint8,weights=np.uint8,tones=np.uint8)
parts={a:np.round(x).astype(KINDS[a]) for a,x in parts.items()}
ix=np.frombuffer(B,np.uint32,J["tris"]*3,J["t"]);assert ix.max()<65536;parts["index"]=ix.astype(np.uint16)
# What is always there comes first, and after it the faces one after another.
groups={}
for p in J["parts"]:
    s=p["state"] or "all";o=groups.setdefault(s,[p["start"]*3,0]);assert o[0]+o[1]==p["start"]*3,s;o[1]+=p["count"]*3
r=lambda x:round(x,4) if isinstance(x,float) else [r(y) for y in x] if isinstance(x,list) else {q:r(y) for q,y in x.items()} if isinstance(x,dict) else x
head=r(dict(faces=groups,eyes=J["eyes"],muzzle=dict(at=J["mc"],size=J["mr"]),size=J["hs"],names=J["bones"],joints=J["piv"]))
import gzip,os,struct
data=[];at=0
for a,x in parts.items():
    b=np.ascontiguousarray(x).tobytes();head[a]=dict(at=at,type=x.dtype.name,size=list(x.shape));b+=b"\0"*(-len(b)%4);data.append(b);at+=len(b)
t=json.dumps(head,separators=(",",":")).encode();t+=b" "*(-len(t)%4)
open(OUT+".bin","wb").write(gzip.compress(struct.pack("<I",len(t))+t+b"".join(data),9,mtime=0))
print(n,"points",J["tris"],"triangles",groups,os.path.getsize(OUT+".bin")//1024,"KB",os.path.getsize(OUT+".webp")//1024,"KB",(WIDE,high))
