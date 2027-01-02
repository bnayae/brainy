"""The picture and the small file that the game reads."""
import numpy as np,json,struct,gzip,os,sys
from PIL import Image
z=np.load('monkey.npz');m=json.load(open('monkey.json'));OUT=sys.argv[1] if len(sys.argv)>1 else '.'
im=Image.open('monkey.png');im.save(f'{OUT}/monkey.avif',quality=int(sys.argv[2]) if len(sys.argv)>2 else 62,speed=3)
q=lambda x,k,t:np.round(np.clip(x,-1 if t!=np.uint8 and t!=np.uint16 else 0,1)*k).astype(t);n=len(z['p'])
w=np.round(z['w']*255);w[:,0]+=255-w.sum(1)
parts=dict(positions=np.round(np.c_[z['p']/2,z['l'][:,None]]*32767).astype(np.int16),normals=q(np.c_[z['n'],z['t'][:,None]*.5],127,np.int8),uvs=q(z['uv'],65535,np.uint16),bones=z['i'].astype(np.uint8),weights=w.astype(np.uint8),index=z['tri'].reshape(-1).astype(np.uint16))
head=dict(m);data=[];at=0
for a,x in parts.items():
    b=np.ascontiguousarray(x).tobytes();head[a]=dict(at=at,type=x.dtype.name,size=list(x.shape));b+=b'\0'*(-len(b)%4);data.append(b);at+=len(b)
r=lambda x:round(x,5) if isinstance(x,float) else [r(y) for y in x] if isinstance(x,list) else {k:r(y) for k,y in x.items()} if isinstance(x,dict) else x
t=json.dumps(r(head),separators=(',',':')).encode();t+=b' '*(-len(t)%4)
open(f'{OUT}/monkey.bin','wb').write(gzip.compress(struct.pack('<I',len(t))+t+b''.join(data),9,mtime=0));print(n,os.path.getsize(f'{OUT}/monkey.bin')//1024,os.path.getsize(f'{OUT}/monkey.avif')//1024,'KB');print(json.dumps(r(m)))
