"""python look.py android [--no-build]    builds a character and puts it beside its drawing
work/android-head.png and work/android-body.png: the drawing, and the character at the same angle and crop
work/android-turn.png: close from the front with the eyes shut, from both sides and from behind
work/android-move.png: standing, walking and running in the light of the game"""
import sys,os,json,struct,subprocess,zlib; from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); WORK=os.environ.setdefault('WORK',HERE+'/work'); DRAW=os.environ.setdefault('DRAWINGS','drawings'); who=sys.argv[1]; os.environ['WORK']=WORK=os.path.abspath(WORK); os.environ['DRAWINGS']=DRAW=os.path.abspath(DRAW)
if '--no-build' not in sys.argv:
    r=subprocess.run([sys.executable,f'{HERE}/people/{who}.py'],capture_output=True,text=True); print('\n'.join(l for l in (r.stdout+r.stderr).split('\n') if any(k in l for k in('rror','line ','triangles','too far','miss')))[-3000:])
    if r.returncode: sys.exit(1)
d=open(f'{WORK}/{who}/fig.bin','rb').read(); d=zlib.decompress(d) if d[0]==0x78 else d; h=json.loads(d[4:4+struct.unpack('<I',d[:4])[0]]); pic=Image.open(f"{DRAW}/{h['drawing']}").convert('RGB'); jobs=[]
for k,b in h['views'].items(): jobs.append((k,[f"v={','.join(map(str,b))}"+('&far=6' if k=='head' else '')],b))

def neck():
    """how much neck shows under the chin when the character stands, from the front. longer than 4.5 cm reads as too long"""
    import numpy as np; b0=4+struct.unpack('<I',d[:4])[0]; g=lambda p:np.array(p['q'][:3])+np.frombuffer(d,np.uint16,p['P'][1],b0+p['P'][0]).reshape(-1,3)*p['q'][3]; mid=lambda P:P[(abs(P[:,0])<.022)&(P[:,2]>0)]
    F=mid(g(next(p for p in h['parts'] if p['name']=='face'))); chin=F[:,1].min(); T=[Q[:,1].max() for Q in(mid(g(p)) for p in h['parts'] if p['m']=='cloth' and p['name']!='neck' and not p['name'].startswith('sleeve')) if len(Q)]; top=max(t for t in T if t<chin+.02); print(f'neck {100*(chin-top):.1f} cm between the chin and the collar'+('  TOO LONG' if chin-top>.045 else ''))
neck(); y=h.get('eye',1.42); jobs+=[('turn',[f'{q}&d=1.3&y={y}&idle=1&g=1' for q in('a=10&blinkL=1&blinkR=1&shut=1','a=60','a=-70','a=200')],None),('move',['a=25&d=3.9&y=.85&idle=1&g=1','a=-40&d=3.9&y=.85&walk=1&g=1','a=60&d=3.9&y=.85&run=1&n=70&g=1','a=165&d=3.9&y=.85&run=1&n=78&g=1'],None)]; S=900; sh=[]
for k,q,b in jobs: sh+=[f'{WORK}/_{k}{i}.png|{S if k!="move" else 560}|{S}|c={who}&{x}' for i,x in enumerate(q)]
subprocess.run(['node',HERE+'/shot.mjs',*sh],check=True)
for k,q,b in jobs:
    p=[Image.open(f'{WORK}/_{k}{i}.png').convert('RGB') for i in range(len(q))]
    if b: p=[pic.crop(tuple(map(int,b))).resize((S,S),Image.LANCZOS)]+p
    o=Image.new('RGB',(sum(i.width for i in p),S)); x=0
    for i in p: o.paste(i,(x,0)); x+=i.width
    o.save(f'{WORK}/{who}-{k}.png'); [os.remove(f'{WORK}/_{k}{i}.png') for i in range(len(q))]; print(f'{WORK}/{who}-{k}.png')
