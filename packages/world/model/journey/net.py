# distances by sea (grid over Natural Earth land, canals opened) and by rail / road (Natural Earth lines)
import json,heapq,math,sys,numpy as np
from PIL import Image,ImageDraw
N='/tmp/ne/'; S=8  # cells per degree
W,H=360*S,180*S
im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im)
def px(p): return ((p[0]+180)*S,(90-p[1])*S)
for f in json.load(open(N+'ne_10m_land.geojson'))['features']:
    g=f['geometry']; P=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    for poly in P:
        d.polygon([px(p) for p in poly[0]],fill=255,outline=255)
        for h in poly[1:]: d.polygon([px(p) for p in h],fill=0)
import os
sea=np.asarray(im).copy()==0
op=Image.new('L',(W,H),0); o=ImageDraw.Draw(op)
for line in json.load(open('open.json')): o.line([px(p) for p in line],fill=255,width=2)
sea|=np.asarray(op)>0
lat=90-(np.arange(H)+.5)/S
sea[lat>68]=False; sea[lat<-57]=False
R=6371
def gc(a,b):
    (x,y),(u,v)=[(math.radians(p),math.radians(q)) for p,q in (a,b)]
    return 2*R*math.asin(math.sqrt(math.sin((v-y)/2)**2+math.cos(y)*math.cos(v)*math.sin((u-x)/2)**2))
# moves: 16 directions so that the way isn't too angular
MV=[(a,b) for a in range(-3,4) for b in range(-3,4) if math.gcd(a,b)==1]
near=lambda p:(int((90-p[1])*S),int((p[0]+180)*S)%W)
def snap(p):
    r,c=near(p); best=None
    for k in range(0,20):
        for i in range(-k,k+1):
            for j in range(-k,k+1):
                if max(abs(i),abs(j))==k and sea[(r+i),(c+j)%W]:
                    q=i*i+j*j
                    if best is None or q<best[0]: best=(q,r+i,(c+j)%W)
        if best: return best[1:]
ll=lambda r,c:(-180+(c+.5)/S,90-(r+.5)/S)
step={}
for r in range(H):
    step[r]=[(a,b,gc(ll(r,0),ll(r+a,b)) if 0<=r+a<H else 9e9) for a,b in MV]
def ship(p,q):
    s,t=snap(p),snap(q); T=ll(*t); D={s:0}; prev={}; done=set(); h=[(gc(ll(*s),T),s)]
    while h:
        _,u=heapq.heappop(h)
        if u in done: continue
        done.add(u)
        if u==t: break
        r,c=u; du=D[u]
        for a,b,w in step[r]:
            y,x=r+a,(c+b)%W
            if not(0<=y<H) or not sea[y,x]: continue
            if max(abs(a),abs(b))>1:
                m=max(abs(a),abs(b)); 
                if not all(sea[r+round(a*i/m),(c+round(b*i/m))%W] for i in range(1,m)): continue
            n=du+w
            if n<D.get((y,x),9e9): D[y,x]=n; prev[y,x]=u; heapq.heappush(h,(n+gc(ll(y,x),T)*.985,(y,x)))
    path=[t]
    while path[-1]!=s: path.append(prev[path[-1]])
    path=[ll(*u) for u in path[::-1]]
    return D[t]+gc(p,ll(*s))+gc(q,T),path
import collections
def graph(files,skip,join=12):
    G=collections.defaultdict(dict); k=lambda p:(round(p[0],2),round(p[1],2))
    for f in files:
        for x in json.load(open(N+f))['features']:
            if x['properties'].get('type') in skip: continue
            g=x['geometry']
            if not g: continue
            for L in [g['coordinates']] if g['type']=='LineString' else g['coordinates']:
                for a,b in zip(L,L[1:]):
                    a_,b_=k(a),k(b); w=gc(a_,b_)
                    if a_!=b_ and w<G[a_].get(b_,9e9): G[a_][b_]=G[b_][a_]=w
    from scipy.spatial import cKDTree
    K=list(G); xyz=lambda p:(math.cos(math.radians(p[1]))*math.cos(math.radians(p[0])),math.cos(math.radians(p[1]))*math.sin(math.radians(p[0])),math.sin(math.radians(p[1])))
    t=cKDTree([xyz(p) for p in K])
    for i,j in t.query_pairs(join/R): 
        w=gc(K[i],K[j])
        if w<G[K[i]].get(K[j],9e9): G[K[i]][K[j]]=G[K[j]][K[i]]=w+.01
    return G,K,t,xyz
def land(g,p,q):
    G,K,t,xyz=g; s,e=[K[t.query(xyz(v))[1]] for v in (p,q)]; D={s:0}; prev={}; h=[(0,s)]; done=set()
    while h:
        du,u=heapq.heappop(h)
        if u in done: continue
        done.add(u)
        if u==e: break
        for v,w in G[u].items():
            if du+w<D.get(v,9e9): D[v]=du+w; prev[v]=u; heapq.heappush(h,(du+w,v))
    if e not in D: return None,None
    path=[e]
    while path[-1]!=s: path.append(prev[path[-1]])
    return D[e],path[::-1]
