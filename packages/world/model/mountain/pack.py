from PIL import Image
import json,os
WORK=os.environ.get('WORK','work').rstrip('/')+'/'
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../apps/web/src/path/pictures/'); os.makedirs(O,exist_ok=True); S=WORK+'s/'
def save(i,n,q): i.save(O+n+'.webp',quality=q,method=6,alpha_quality=90); print(n,i.size,os.path.getsize(O+n+'.webp')//1024,'KB')
def row(fs):
    i=[Image.open(S+f+'.png') for f in fs]; W=Image.new('RGBA',(sum(a.width for a in i),i[0].height)); x=0
    for a in i: W.paste(a,(x,0)); x+=a.width
    return W
import numpy as np
m=np.array(Image.open(WORK+'mount.png').convert('RGBA')); F=200; k=np.linspace(1,0,F); m[-F:,:,3]=(m[-F:,:,3]*(k*k*(3-2*k))[:,None]).astype('uint8'); save(Image.fromarray(m),'rock',80)
b=WORK+'back.png'; b=b if os.path.exists(b) else WORK+'b0.png'; save(Image.open(b).convert('RGB'),'sky',82)
save(row(['lamp-on','lamp-off']),'lamps',88); save(row(['fir%d'%k for k in range(4)]),'firs',84)
for w in ('decoder','runner','builder','android','surfer'): save(Image.open(S+'stand-%s.png'%w),'stand-'+w,88); save(Image.open(S+'sit-%s.png'%w),'sit-'+w,88)
save(Image.open(S+'grass.png'),'grass',80); save(Image.open(S+'bag.png'),'bag',86)
d=json.load(open(WORK+'mount.json')); json.dump(d['firs'],open(O+'firs.json','w')); print({k:v for k,v in d.items() if k!='firs'})
