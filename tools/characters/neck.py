"""python neck.py <id> 0.02    lowers the head of a finished figure (work/<id>/fig.bin) by so many metres, and shortens its neck by the same
for a character whose people/<id>.py isn't in the kit. the others set `neck` in `rig`"""
import json,os,struct,sys,zlib; import numpy as np
who,by=sys.argv[1],float(sys.argv[2]); f=f"{os.environ.get('WORK','work')}/{who}/fig.bin"; b=open(f,'rb').read(); d=bytearray(zlib.decompress(b) if b[0]==0x78 else b); n=struct.unpack('<I',d[:4])[0]; h=json.loads(d[4:4+n]); buf=d[4+n:]
B=h['bones']; up=[False]*len(B)
for i,x in enumerate(B): up[i]=x['n']=='Head' or (x['p']>=0 and up[x['p']]); x['at'][1]-=by*up[i]
up=np.array(up,float); get=lambda e:np.frombuffer(bytes(buf[e[0]:e[0]+e[1]*np.dtype(e[2]).itemsize]),e[2])
for p in h['parts']:
    P=np.array(p['q'][:3])+get(p['P']).reshape(-1,3)*p['q'][3]; J=get(p['J']).reshape(-1,4); W=get(p['W']).reshape(-1,4)/255.; P[:,1]-=by*(up[J]*W).sum(1); lo=P.min(0); sc=max(float((P.max(0)-lo).max()),1e-6)/65535; p['q']=[*lo.tolist(),sc]; o=((P-lo)/sc).round().astype(np.uint16).tobytes(); buf[p['P'][0]:p['P'][0]+len(o)]=o
j=json.dumps(h,separators=(',',':')).encode(); j+=b' '*((-len(j))%4); open(f,'wb').write(zlib.compress(struct.pack('<I',len(j))+j+bytes(buf),9)); print(who,'head lower by',by)
