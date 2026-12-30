"""python eyes.py work/android    paints the two eyes of a built character as pictures, the same as the shader in view/shaders.js does, for the glTF file"""
import json,struct,sys,zlib,numpy as np; from PIL import Image
d=open(sys.argv[1]+'/fig.bin','rb').read(); d=zlib.decompress(d) if d[0]==0x78 else d; h=json.loads(d[4:4+struct.unpack('<I',d[:4])[0]]); E=h['eyes']; L=h.get('look',{}); e0,e1,e2=[np.array(L.get(k,v)) for k,v in(('ei0',(.30,.20,.165)),('ei1',(.60,.445,.375)),('ei2',(.52,.385,.33)))]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); f=lambda i,c,t:np.asarray(i)*(1-t[...,None])+np.array(c)*t[...,None]
n=512; g=(np.arange(n)+.5)/n*5.2-2.6; x,y=np.meshgrid(g,g); r=np.hypot(x,y); an=np.arctan2(x,y); rng=np.random.default_rng(2); v=np.interp(an,np.linspace(-np.pi,np.pi,90),rng.random(90))*.6+np.interp(an,np.linspace(-np.pi,np.pi,220),rng.random(220))*.4
for s,e in E.items():
    w=f(np.ones((n,n,3))*(.60,.54,.545),(.925,.885,.87),ss(-1.15,-.55,y+x*.1))*(1-.16*ss(1.32,1.,r))[...,None]; i=f(np.ones((n,n,3))*e0,e1,ss(-.20,.72,y)); i=f(i,e2,ss(.55,.9,np.abs(x))*.5*ss(-.5,.2,y)); i=i*(1+(v-.5)*.55*ss(.25,.9,r)*ss(-.3,.3,y))[...,None]+e1*(.2*ss(.62,0,np.hypot((x-.05)/.62,(y-.62)/.26)))[...,None]
    i=f(i,e0*.24,ss(.74,.87,r)); i=f(i,(.075,.045,.05),ss(-.12,.45,-(y+.35*np.abs(x)))); p=e['pupil']; i=f(i,(.055,.034,.04),1-ss(.88,1.02,np.hypot((x-p[0])/p[2],(y-p[1])/p[3])))
    k=ss(.985,1.015,r)[...,None]; c=w*k+i*(1-k); q=e['hi']; qx,qy=x-q[0],y-q[1]; a=q[4]; z=np.hypot((qx*np.cos(a)+qy*np.sin(a))/q[2],(-qx*np.sin(a)+qy*np.cos(a))/q[3]); c=f(c,(.74,.66,.72),.55*(1-ss(.9,1.35,z))); c=f(c,(1,.975,.98),1-ss(.86,.98,z)); q=e['hi2']; c=f(c,(.56,.53,.56),.8*(1-ss(.55,1.05,np.hypot((x-q[0])/q[2],(y-q[1])/q[3]/1.35)))); c=f(c,(.92,.86,.84),.75*(1-ss(.6,1.,np.hypot((x-.40)/.13,(y-.50)/.10))))
    Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).save(f'{sys.argv[1]}/eye{s}.png')
