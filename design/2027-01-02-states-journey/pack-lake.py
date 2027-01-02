# The painting of the lake and the depths behind it become what the app shows. python pack_lake.py LAB OUT
import sys,json
import numpy as np
LAB,OUT=sys.argv[1:3]
src=open('/home/user/work/st/pack_states.py').read()
pre=src[:src.index("z=dist['bare']; z=np.where")]
pre=pre.replace("/home/user/work/val/cam.json","/home/user/work/val/lakecam.json").replace("cx,WZ=CJ['cx'],CJ['WZ']","cx=WZ=0").replace("DOWN=.10","DOWN=0.").replace("('snow','bare','flood','wall','ledge')","('land',)").replace("dist['bare'].shape","dist['land'].shape").replace("('wall','ledge')","()")
exec(pre)
wr=src[src.index("def write("):src.index("# the pictures")]; exec(wr)
def img(a,f,q,sub='4:2:0'): i=Image.fromarray((np.clip(a,0,1)*255).round().astype('uint8')); i.save(f'{OUT}/{f}.avif',quality=q,subsampling=sub,speed=4); print(f,i.size,os.path.getsize(f'{OUT}/{f}.avif')//1000,'KB')
z=dist['land']; z=np.where(z<=0,200,z); yy,xx=np.mgrid[0:H,0:W]; P3=world(xx.ravel().astype(float),yy.ravel().astype(float),z.ravel()).reshape(H,W,3)
ice=(np.abs(P3[...,1])<.012)&(P3[...,2]>-26)          # the lake is drawn live, so the painting has a hole there
PAD=int(.16*W); zp=np.pad(z,PAD,'reflect'); mp=~np.pad(nd.binary_erosion(ice,iterations=int(3*S)),PAD,'constant'); mp[H+PAD:]=False
layer('land','land',zp,mp,9000,pad=PAD)
a=np.asarray(Image.open(LAB+'/p-land-wide.png').convert('RGB')).astype('f4')/255; img(a,'land',56)
c=np.asarray(Image.open(LAB+'/p-land-core-wide.png').convert('RGB')).astype('f4')/255; img(c,'land-core',58)
box=dict(core=[.30,1-.60,.40,.58]); v=lambda a:[round(float(q),5) for q in a]
head=dict(pictures=['land','land-core'],boxes={},cards=[],numbers=[],cables=[],lamps=[],lights=[],floor=dict(side=2,map='land',dry=True,paint='vec3 c=vec3(0.);discard;'),
 mood=dict(day=True,mist=[.75,.85,.95],shade=[1.1,1.1,1.1],dark=[.62,.6,.68],warm=[1,1,1],top=[.1,.3,.7]),start=[.42,1.15,0],
 walk=dict(room=[-3.4,3.4,-4.6,2.4],posts=[],boxes=[],solids=[]),gates=[dict(to='square',x=0,z=40,turn=3.14159,stops=dict(boxes=[],solids=[]))],hole=dict(middle=1,reach=[1]),
 lake=dict(eye=v(o),to=v(t),fov=fov,aspect=W/H,box=box))
write(f'{OUT}/place.bin',head,parts); print('place.bin',os.path.getsize(f'{OUT}/place.bin')//1000,'KB')
