import numpy as np,json,struct,gzip,os,sys
from PIL import Image
z=np.load('van.npz');m=json.load(open('van.json'));OUT=sys.argv[1]
Image.open('van-t.png').save(f'{OUT}/van.avif',quality=60,speed=3);n=len(z['p'])
parts=dict(positions=np.round(np.c_[z['p']/3,np.zeros(n)]*32767).astype(np.int16),normals=np.round(np.c_[z['n'],z['ln']]*127).astype(np.int8),outs=np.round(np.c_[z['o'],z['part']/2]*127).astype(np.int8),uvs=np.round(z['uv']*65535).astype(np.uint16),shades=np.round(z['sh']*40).astype(np.int8),index=z['t'].reshape(-1).astype(np.uint16))
head=dict(m);data=[];at=0
for a,x in parts.items(): b=np.ascontiguousarray(x).tobytes();head[a]=dict(at=at,type=x.dtype.name,size=list(x.shape));b+=b'\0'*(-len(b)%4);data.append(b);at+=len(b)
t=json.dumps(head,separators=(',',':')).encode();t+=b' '*(-len(t)%4);open(f'{OUT}/van.bin','wb').write(gzip.compress(struct.pack('<I',len(t))+t+b''.join(data),9,mtime=0))
print(n,os.path.getsize(f'{OUT}/van.bin')//1024,os.path.getsize(f'{OUT}/van.avif')//1024,'KB')
