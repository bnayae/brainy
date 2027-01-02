"""The pictures and the shape that the game reads"""
import numpy as np,json,struct,gzip,os,sys
from PIL import Image
OUT=sys.argv[1]
for n,to,q in(*((f'stall-{k}',f'stall-{k}',66) for k in('apples','berries','fruit') if os.path.exists(f'stall-{k}.png')),('things','things-painted',70),('ground','stall-ground',55)):
    Image.open(f'{n}.png').save(f'{OUT}/{to}.avif',quality=q,speed=3);print(to,os.path.getsize(f'{OUT}/{to}.avif')//1024,'KB')
z=np.load('stall.npz');j=json.load(open('stall.json'))
parts=dict(positions=np.round(z['p']/4*32767).astype(np.int16),uvs=np.round(z['uv']*65535).clip(0,65535).astype(np.uint16),layers=z['la'].astype(np.uint8),index=z['t'].reshape(-1).astype(np.uint16))
head=dict(names=j['names']);data=[];at=0
for a,x in parts.items():
    b=np.ascontiguousarray(x).tobytes();head[a]=dict(at=at,type=x.dtype.name,size=list(x.shape));b+=b'\0'*(-len(b)%4);data.append(b);at+=len(b)
t=json.dumps(head,separators=(',',':')).encode();t+=b' '*(-len(t)%4)
open(f'{OUT}/stall.bin','wb').write(gzip.compress(struct.pack('<I',len(t))+t+b''.join(data),9,mtime=0));print('bin',os.path.getsize(f'{OUT}/stall.bin'))
