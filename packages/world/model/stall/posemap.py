"""Where the joints of the painted monkey are: in its painting (shares of each part), and as the monkey itself sees them"""
import json,numpy as np
from cam import *
SITS=np.array([.646,2.4,1.458]);SIZE=1.2;Z=1.42;S=5.05
off=json.load(open('off.json'));d=json.load(open('things.json'))['parts']
L=lambda q,z=Z:[round(float(v),4) for v in (on(np.array(q,float),2,z)-SITS)/SIZE]
fr=lambda n,q:[round((q[i]-off[n][i])*S/d[n]['size'][i],4) for i in(0,1)]
J=dict(body=((915,575),(922,700)),armR=((1018,447),(955,545)),armL=((882,592),(797,682)),smile=((912,590),(905,512)))
out={n:dict(a=fr(n,a),b=fr(n,b),**{'from':L(a),'to':L(b)}) for n,(a,b) in J.items()}
T=[(431,51,50),(306,181,60),(146,246,62),(71,366,62),(61,466,60),(126,566,54),(216,578,50),(291,526,46),(291,436,44),(236,416,42),(184,420,42)]
tail=dict(path=[list(t) for t in T],at=[L((off['tail'][0]+x/S,off['tail'][1]+y/S)) for x,y,_ in T])
p0=on(np.array([915.,600.]),2,Z);D=(p0-F)@f;ppu=975*k/D*1536/900
pts=dict(mouth=L((899,594),1.58),shoulders=[L((884,596),1.47),L((946,588),1.47)],palm=L((797,684),1.5))
s=f'''// Written by model/stall/posemap.py. Do not edit.

/** The monkey as it hangs in the painting: for each part, two points of it (in shares of its painting), and where they are. */
export const POSE = {json.dumps(out)} as const;
export const TAIL = {json.dumps(tail)} as const;
export const SPOTS = {json.dumps(pts)} as const;
/** How large a point of these paintings is, as the monkey sees it. */
export const POINT = {1/(S*ppu*SIZE):.7f};
'''
open('../../src/town/plays/pose-map.ts','w').write(s)
