# Both shapes in one file, as street/load.ts opens it, and the pictures beside it.
import numpy as np,gzip,json,struct,sys; from PIL import Image
OUT=sys.argv[1]; head,data,at={},[],0
def add(k,a):
    global at
    b=a.tobytes(); head[k]=dict(at=at,type=a.dtype.name,size=list(a.shape)); b+=b"\0"*(-len(b)%4); data.append(b); at+=len(b)
for k in ('neu','gang'):
    d=np.load(f'b/{k}.npz'); v=d['v']; s=float(np.abs(v).max()/32767); head[k+'Scale']=s
    add(k+'Position',np.round(v/s).astype('i2')); add(k+'Normal',np.round(d['n']*127).astype('i1')); add(k+'Uv',np.round(np.clip(d['uv'],0,1)*65535).astype('u2')); add(k+'Index',d['f'].astype('u2')); add(k+'Kind',np.stack([(d['glow']>0)*255,d['part']],1).astype('u1'))
    head[k+'Sparks']=[[float(x) for x in p] for p in d['sparks'][:1]]
j=json.dumps(head,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT+'/cast.bin','wb').write(gzip.compress(struct.pack('<I',len(j))+j+b''.join(data),9,mtime=0))
for n,q in (('wall',62),('tissue',58),('neu',66),('gang',64)): Image.open(f'b/{n}.png').convert('RGB').save(f'{OUT}/{n}.avif',quality=q,speed=3)
