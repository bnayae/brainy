import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from kit import *
WORK=os.environ.get('WORK','work').rstrip('/')+'/'
import kit
A=dict(a.split('=') for a in sys.argv[1:]); W,H=int(A.get('w',1080)),int(A.get('h',2340)); s=fresh(W,H,int(A.get('s',48)),int(A.get('p',33))); rnd=random.Random(4)
D=json.load(open(HERE+'data.json')); pts=[p[1] for p in D['math']]; X0,X1,UP,Z0=-1.42,1.0,.2,.34
if 'young' in A: pts=[24,58]; X1=.05
X=lambda d:X0+(X1-X0)*d/D['days']; at=[X(d) for d in pts]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
NEXT=1.36 if 'young' not in A else .52
def T(x):
    z=Z0
    for a in at: z+=UP*ss(a-.085,a+.0,x)
    z+=UP*ss(NEXT-.12,NEXT-.02,x)+(.9*max(0,x-NEXT-.1)**1.2 if 'area' not in A else .55*ss(NEXT+.1,NEXT+.7,x)-.95*max(0,x-NEXT-.75)**1.1)
    return z-.5*max(0,-1.5-x)
# ---- the mountain: its edge is the line itself
nx,ny=int(A.get('nx',520)),int(A.get('ny',260)); V=[];F=[]
for j in range(ny):
    v=j/(ny-1); y=-3.4+6.4*v
    for i in range(nx):
        x=-3.1+6.4*i/(nx-1); t=T(x); wob=.05*fbm(x*1.1,3)
        q=y-wob; w=.10; 
        if abs(q)<w: h=t
        else:
            d=abs(q)-w; side=ridged(x*.75+3,y*.55+9,0,6); steep=(1.55 if q<0 else 1.1)*(.62+.85*side)
            h=t-steep*d**.86-.16*min(1,d*5)*ridged(x*2.6,y*2.2,4,4)-.035*min(1,d*8)*ridged(x*9,y*8,7,3)
            # shelves, where snow lies
            k=h*2.1+.5*fbm(x*.9,y*.9,2); h+= .10*min(1,d*2.5)*(ss(.25,.75,k-math.floor(k))-(k-math.floor(k)))
        V.append((x,y,h-.012*fbm(x*14,y*14)))
for j in range(ny-1):
    for i in range(nx-1): a=j*nx+i; F.append((a,a+1,a+nx+1,a+nx))
def rockmat(far=0.,name='rock'):
    g=N(name); geo=g.n('NewGeometry'); pos=geo.outputs['Position']; mp=g.n('Mapping',_0=pos); mp.inputs['Scale'].default_value=(.42,.42,.85)
    im=g.n('TexImage',{'projection':'BOX','projection_blend':.35},_0=mp.outputs[0]); im.image=image(HERE+'tex/rock.png'); im.extension='MIRROR'; c=g.mix(1.,im.outputs[0],'#d9c6f2','MULTIPLY'); c=g.n('HueSaturation',Color=c); c.inputs['Saturation'].default_value=1.05; c.inputs['Value'].default_value=1.5; c=c.outputs[0]
    nz=g.n('SeparateXYZ',_0=geo.outputs['Normal']).outputs[2]; n1=g.n('TexNoise',_0=pos); n1.inputs['Scale'].default_value=3.2; n1.inputs['Detail'].default_value=6; up=g.math('ADD',nz,g.math('MULTIPLY',g.math('SUBTRACT',n1.outputs[0],.5),.55)); z=g.n('SeparateXYZ',_0=pos).outputs[2]
    snow=g.smooth(g.math('ADD',up,g.math('MULTIPLY',z,.045)),.54,.64); c=g.mix(snow,c,'#eef1ff')
    b=g.n('BsdfPrincipled',Base_Color=c,Roughness=.85); g.set(b.inputs['Subsurface Weight'],g.math('MULTIPLY',snow,.25)); b.inputs['Subsurface Radius'].default_value=(.05,.07,.12); b.inputs['Subsurface Scale'].default_value=.4
    bu=g.n('Bump',Height=g.n('TexNoise',_0=pos,_2=22.).outputs[0]); bu.inputs['Strength'].default_value=.18; bu.inputs['Distance'].default_value=.02; g.set(b.inputs['Normal'],bu.outputs[0])
    sh=b.outputs[0]
    if far: sh=g.n('MixShader',_0=far,_1=sh,_2=g.n('Emission',Color='#565fb4',Strength=.55).outputs[0]).outputs[0]
    return g.out(sh)
mesh('mount',V,F,rockmat())
# ---- far ranges, each one more in the air
def far(y,amp,base,seed,f,mix):
    V=[];F=[];n,m=420,60
    for j in range(m):
        for i in range(n):
            x=(-.5+i/(n-1))*-y*-1.0*.55*2 if 0 else (-.5+i/(n-1))*(20+y)*.34*2; v=j/(m-1); k=ridged(x*f+seed,seed*2.,0,6); top=base+amp*(k+.25*fbm(x*f*.5+seed,1)); V.append((x,y+(1-v)*-3.2,top*v+(-3)*(1-v)-.35*ridged(x*f*3,v*4+seed)*(1-v)*2*v))
    for j in range(m-1):
        for i in range(n-1): a=j*n+i; F.append((a,a+1,a+n+1,a+n))
    mesh('far',V,F,rockmat(mix,'far%d'%seed))
far(16,1.9,-.9,3,.42,.46); far(30,3.6,-.9,8,.25,.60); far(52,6.0,-.6,5,.15,.78)
# ---- the path, and a lantern for every thing one knows
stone=diffuse('stone','#b9a7c8',.8); wood=diffuse('wood','#4a2f2a',.8); iron=diffuse('iron','#2a2233',.45)
def blob(x,y,z,r,sz,mat,seg=10):
    V=[];F=[];n=seg
    for j in range(5):
        a=j/4*math.pi/2
        for i in range(n): b=i/n*6.283; q=1+.16*fbm(math.cos(b)*1.3+x*9,math.sin(b)*1.3+j); V.append((x+r*q*math.cos(b)*math.cos(a)**.5,y+r*.8*q*math.sin(b)*math.cos(a)**.5,z+sz*math.sin(a)))
    for j in range(4):
        for i in range(n): F.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    return mesh('b',V,F,mat)
x=-1.9
while x<X1+.02:
    y=.05*fbm(x*1.1,3)+rnd.uniform(-.025,.025); blob(x,y-.01,T(x)-.006,rnd.uniform(.022,.034),.014,stone); x+=.058
def tube(pts,r,mat,n=7):
    V=[];F=[]
    for k,p in enumerate(pts):
        p=Vector(p); d=(Vector(pts[min(k+1,len(pts)-1)])-Vector(pts[max(0,k-1)])).normalized(); u=d.orthogonal().normalized(); w=d.cross(u)
        rr=r if not hasattr(r,'__len__') else r[k]
        for i in range(n): a=i/n*6.283; V.append(tuple(p+u*math.cos(a)*rr+w*math.sin(a)*rr))
    for k in range(len(pts)-1):
        for i in range(n): F.append((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i))
    return mesh('t',V,F,mat)
def ball(p,r,mat,sq=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=r,location=p); o=bpy.context.object; o.scale=sq; o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o
fire=glow('fire','#ffb347',26); paper=N('paper'); pb=paper.n('BsdfPrincipled',Base_Color='#ffcf7d',Roughness=.5); paper.set(pb.inputs['Emission Color'],'#ff9a2e'); pb.inputs['Emission Strength'].default_value=5.; paper=paper.out(pb.outputs[0]); off=diffuse('off','#6d6a96',.4,'#7f86d8',.25)
def lantern(x,y,z,on=True,tall=.20,k=1.,lean=.0,post=True,power=2.2):
    top=Vector((x+lean,y,z+tall)); arm=top+Vector((.055,-.01,.006))
    if post: tube([(x,y,z-.02),(x+lean*.5,y,z+tall*.5),top,(x+lean+.03,y-.005,z+tall+.02),arm],[.0095,.0085,.0075,.0065,.005],wood)
    c=(arm if post else Vector((x,y,z)))+Vector((0,0,-.048*k)); r=.029*k
    ball(c,r,paper if on else off,(1,1,1.18))
    for dz,rr in ((.034,.019),(-.034,.017)): 
        bpy.ops.mesh.primitive_cylinder_add(vertices=14,radius=rr*k,depth=.010*k,location=c+Vector((0,0,dz*k))); bpy.context.object.data.materials.append(iron)
    for a in range(4):
        b=a*math.pi/2+.4; tube([c+Vector((math.cos(b)*r*q*1.06,math.sin(b)*r*q*1.06,h*k)) for h,q in ((-.033,.55),(-.017,.9),(0,1),(.017,.9),(.033,.55))],.0014*k,iron,4)
    if on: light('POINT',c+Vector((0,-.07*k,-.01)),'#ff9a3c',power,.03)
    return c
spots=[]
for i,a in enumerate(at):
    y=.05*fbm(a*1.1,3)+.065; c=lantern(a-.005,y,T(a+.01),True,.205+.03*rnd.random(),1.55,rnd.uniform(-.014,.014)); spots.append(c)
cn=lantern(NEXT,.06,T(NEXT+.02),False,.23,1.6,-.01); spots.append(cn)
# ---- who plays stands today, and lights the way
xp=X1
if 'area' not in A: who=person('decoder-lantern',(xp+.03,-.01,T(xp+.03)),math.radians(152),.33); hp=hand(who,'RightHand'); hl=lantern(hp.x,hp.y,hp.z+.005,True,0,1.7,0,False,3.2)
# ---- firs and tufts
pine=diffuse('pine','#2c5a5e',.9); ps=N('pinesnow'); geo=ps.n('NewGeometry'); nn=ps.n('SeparateXYZ',_0=geo.outputs['Normal']).outputs[2]; psm=ps.out(ps.n('BsdfDiffuse',Color=ps.mix(ps.smooth(nn,.35,.6),'#24505a','#e8ecff')).outputs[0])
def height(x,y):
    i=min(nx-2,max(0,int((x+3.1)/6.4*(nx-1)))); j=min(ny-2,max(0,int((y+3.4)/6.4*(ny-1)))); return V0[j*nx+i][2]
V0=V if len(V)==nx*ny else None
V0=[tuple(v.co) for v in bpy.data.objects['mount'].data.vertices]
def fir(x,y,k):
    z=height(x,y)-.02
    for l in range(4):
        r=.075*k*(1-l*.2); hh=.12*k; V=[];F=[];n=13
        for i in range(n): a=i/n*6.283; q=1+.18*math.sin(a*5+x*40+l); V.append((x+r*q*math.cos(a),y+r*q*math.sin(a),z+(.04+l*.058)*k-.012*k*math.cos(a*5+x*40+l)))
        V.append((x,y,z+(.04+l*.058)*k+hh)); F=[(i,(i+1)%n,n) for i in range(n)]; mesh('f',V,F,psm)
n=0
while n<46:
    x,y=rnd.uniform(-2.1,2.3),rnd.uniform(-1.9,-.25); z=height(x,y); sl=abs(height(x+.05,y)-height(x-.05,y))+abs(height(x,y+.05)-height(x,y-.05))
    if sl<.26 and z>-.5 and (T(x)-z)>.28: fir(x,y,rnd.uniform(.8,1.5)*(1.15 if y<-1 else 1)); n+=1
    else: n+=.02
# ---- clouds below
def cloud(y,z,amp,seed,col,x0=-1,den=.0,e=.0):
    V=[];F=[];n,m=300,70; w=(20+y)*.34
    for j in range(m):
        for i in range(n):
            x=(-.5+i/(n-1))*2*w; yy=y+1.6*j/(m-1)*(1+max(0,y)*.12); q=ridged(x*.9/(1+max(0,y)*.05)+seed,yy*.9+seed,0,2); b=noise.noise(Vector((x*.55+seed,yy*.5,1))); c=(1-abs(noise.noise(Vector((x*2.1+seed,yy*2.1,3))))*1.5); c2=(1-abs(noise.noise(Vector((x*5+seed,yy*5,3))))*1.5); V.append((x,yy,z+amp*(.9*b+.42*c+.14*c2)-1.2*(1-j/(m-1))**3*.5))
    for j in range(m-1):
        for i in range(n-1): a=j*n+i; F.append((a,a+1,a+n+1,a+n))
    g=N('cloud%d'%seed); b=g.n('BsdfPrincipled',Base_Color=col,Roughness=1.); b.inputs['Subsurface Weight'].default_value=.6; b.inputs['Subsurface Radius'].default_value=(.5,.5,.7); b.inputs['Subsurface Scale'].default_value=.5
    lw=g.n('LayerWeight'); lw.inputs[0].default_value=.35; sh=g.n('MixShader',_0=g.smooth(lw.outputs[1],.45,1.),_1=b.outputs[0],_2=g.n('BsdfTransparent').outputs[0]); mesh('cloud',V,F,g.out(sh.outputs[0]))
def fog(y0,y1,z0,z1,x,den,scale,col,seed,em=0.):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,(y0+y1)/2,(z0+z1)/2)); o=bpy.context.object; o.scale=(x*2,y1-y0,z1-z0); g=N('fog%d'%seed); p=g.n('NewGeometry').outputs['Position']; z=g.n('SeparateXYZ',_0=p).outputs[2]
    mp=g.n('Mapping',_0=p); mp.inputs['Scale'].default_value=(1,.8,1.35); mp.inputs['Location'].default_value=(seed*3.1,0,0); n=g.n('TexNoise',_0=mp.outputs[0]); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=5; n.inputs['Roughness'].default_value=.56; n.inputs['Distortion'].default_value=.25
    h=g.n('MapRange',_0=z,_1=z0,_2=z1,_3=.42,_4=-.30).outputs[0]; q=g.smooth(g.math('ADD',n.outputs[0],h),.50,.62)
    v=g.n('VolumePrincipled',Color=col,Density=g.math('MULTIPLY',q,den)); v.inputs['Anisotropy'].default_value=.35; g.set(v.inputs['Emission Color'],'#8f96e6'); g.set(v.inputs['Emission Strength'],g.math('MULTIPLY',q,em)); g.out(v.outputs[0],'Volume'); o.data.materials.append(g.m)
fog(-3.3,-1.5,-2.6,.95,3.2,8.,1.15,'#e9e6ff',1,.9); fog(.6,4.5,-2.4,.95 if 'area' in A else .55,3.8,5.,.8,'#dfe0ff',4); fog(6,14,-2.2,.95,8,2.6,.42,'#d8d8ff',2); fog(20,29,-2.5,1.9,13,1.2,.24,'#cfd0ff',3)
# ---- sky
g=N('sky',True); tc=g.n('TexCoord').outputs['Window']; sep=g.n('SeparateXYZ',_0=tc); v=sep.outputs[1]; u=sep.outputs[0]
c=g.ramp(v,[(0,'#5a4fa6'),(.34,'#6a58ae'),(.50,'#3e4399'),(.70,'#1e2768'),(1,'#0c1140')])
w=g.n('TexNoise',_0=g.n('Mapping',{'vector_type':'POINT'},_0=tc).outputs[0]); mp=w.inputs[0].links[0].from_node; mp.inputs['Scale'].default_value=(1.3,7.,1.); w.inputs['Scale'].default_value=2.1; w.inputs['Detail'].default_value=5; w.inputs['Distortion'].default_value=.7
c=g.mix(g.math('MULTIPLY',g.smooth(w.outputs[0],.5,.72),.34),c,'#b18fd6')
vo=g.n('TexVoronoi',{'feature':'DISTANCE_TO_EDGE'} if 0 else None,_0=g.n('Mapping',_0=tc).outputs[0]); vm=vo.inputs[0].links[0].from_node; vm.inputs['Scale'].default_value=(W/H,1,1); vo.inputs['Scale'].default_value=60; st=g.math('MULTIPLY',g.math('SUBTRACT',1.,g.smooth(vo.outputs[0],.02,.07)),g.smooth(g.n('SeparateColor',_0=vo.outputs[1]).outputs[0],.45,.9)); st=g.math('MULTIPLY',st,g.smooth(v,.5,.75))
c=g.mix(st,c,'#fff6e0')
MU,MV,MR=(.735,.535,.066) if 'area' in A else (.27,.715,.09)
du=g.math('SUBTRACT',u,MU); dv=g.math('MULTIPLY',g.math('SUBTRACT',v,MV),H/W); r2=g.math('SQRT',g.math('ADD',g.math('MULTIPLY',du,du),g.math('MULTIPLY',dv,dv)))
c=g.mix(g.math('MULTIPLY',g.math('POWER',g.math('SUBTRACT',1.,g.smooth(r2,.05,.62)),2.2),.75),c,'#93a5f0'); c=g.mix(g.math('SUBTRACT',1.,g.smooth(r2,MR-.002,MR+.003)),c,g.mix(g.n('TexNoise',_0=tc,_2=9.).outputs[0],'#fff8e4','#e9dcd8')); bg=g.n('Background',Color=c,Strength=1.); amb=g.n('Background',Color='#5663c9',Strength=.42); lp=g.n('LightPath').outputs[0]; s.world=g.out(g.n('MixShader',_0=lp,_1=amb.outputs[0],_2=bg.outputs[0]).outputs[0])
aim(light('SUN',(0,0,0),'#a9c0ff',3.4,.04),(1.3,.75,-1.25)); aim(light('SUN',(0,0,0),'#ff8fb8',.9,.3),(-1.4,-.35,-.12))
if A.get('joy'): pass
C=camera((0,-20,3.6),(0,0,0),100,36,'HORIZONTAL')
# the line stands at once between two heights of the screen: 100 px are one unit
d=20.3; C.data.lens=36*d/3.6; vz=(-1.9+1.9)  # the middle of the screen
MID=float(A.get('mid',1.95)); aim(C,(0,0,MID))
if 'look' in A: q=[float(v) for v in A['look'].split(',')]; C.location=q[:3]; aim(C,q[3:6]); C.data.lens=q[6]
# a glow round the lanterns
pass
if 'area' in A:
    # from a hill across the valley, where the player sits beside the bag
    C.data.lens=36*20.3/5.5; aim(C,(0,0,float(A.get('mid',3.0))))
    P=lambda px,py,dist:(lambda o,f,u,rt:o+(f+rt*((px-180)/360*36/C.data.lens)+u*((390-py)/360*36/C.data.lens))*dist)(C.location,C.matrix_world.to_quaternion()@Vector((0,0,-1)),C.matrix_world.to_quaternion()@Vector((0,1,0)),C.matrix_world.to_quaternion()@Vector((1,0,0)))
    bpy.context.view_layer.update(); D0=9.; base=P(225,735,D0); u=D0*36/C.data.lens/360
    hz=lambda x,y:base.z+u*(8*math.sin(x/u/95+.6)-((x-base.x)/u)**2*.0006)+(.0 if y<base.y+.25 else -1.1*(y-base.y-.25)**1.3)+.02*fbm(x*3,y*3)
    V=[];F=[];n,m=200,90
    for j in range(m):
        for i in range(n): x=-2.2+4.4*i/(n-1); y=base.y-1.5+2.8*j/(m-1); V.append((x,y,hz(x,y)))
    for j in range(m-1):
        for i in range(n-1): a=j*n+i; F.append((a,a+1,a+n+1,a+n))
    g=N('turf'); mesh('hill',V,F,g.out(g.n('BsdfDiffuse',Color='#1d4a58').outputs[0]))
    VV=[];FF=[];cols=[]
    for _ in range(30000):
        x,y=rnd.uniform(-1.5,1.5),rnd.uniform(base.y-1.4,base.y+.6)
        if abs(x-base.x)<.16 and base.y-.3<y<base.y+.1 and rnd.random()<.8: continue
        z=hz(x,y)-.004; h=.055*rnd.uniform(.5,1.35); l=rnd.uniform(-.5,.5)*h; w=.0036; k=len(VV); VV+=[(x-w,y,z),(x+w,y,z),(x+l,y,z+h)]; FF.append((k,k+1,k+2)); cols+=[rnd.choice(('#2f7f7c','#3f9a85','#256a70','#63b48f'))]*3
    o=mesh('grass',VV,FF,None,False); at_=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT'); at_.data.foreach_set('color',[q for c in cols for q in hexa(c)]); g=N('blade'); c=g.n('Attribute',{'attribute_name':'Col'}).outputs[0]; o.data.materials.append(g.out(g.n('MixShader',_0=.4,_1=g.n('BsdfDiffuse',Color=c).outputs[0],_2=g.n('BsdfTranslucent',Color=c).outputs[0]).outputs[0]))
    k=u*118; me=person('decoder-sit',(base.x,base.y-.05,hz(base.x,base.y)-k*.40),math.pi+.16,k)
    # the bag
    leather=diffuse('leather','#b5713a',.55); dark=diffuse('strap','#5a3324',.6); brass=diffuse('brass','#f0c05a',.3,'#ffb84a',.4); bx,by=P(95,0,D0).x,base.y-.1; bz=hz(bx,by); e=u*74
    def box(c,sz,mat,bev=.25,rot=0):
        bpy.ops.mesh.primitive_cube_add(size=1,location=c,rotation=(0,0,rot)); o=bpy.context.object; o.scale=sz; bpy.ops.object.transform_apply(scale=True,location=False,rotation=False); b=o.modifiers.new('b','BEVEL'); b.width=min(sz)*bev; b.segments=5; o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o
    q=.18
    box((bx,by,bz+e*.36),(e,e*.5,e*.76),leather,.3,q); box((bx,by-.006,bz+e*.58),(e*1.04,e*.56,e*.42),leather,.3,q)
    for dx in (-.25,.25): cx,cy=bx+dx*e*math.cos(q),by+dx*e*math.sin(q)-e*.27; box((cx,cy-.004,bz+e*.46),(e*.13,e*.06,e*.5),dark,.3,q); box((cx,cy-.014,bz+e*.34),(e*.17,e*.05,e*.12),brass,.3,q)
    tube([(bx+e*.24*math.cos(a),by,bz+e*.76+e*.26*math.sin(a)) for a in [math.pi*i/14 for i in range(15)]],e*.035,dark,10)
    if 'area' in A: fogx=0
    aim(light('AREA',(base.x+.7,base.y-1.3,base.z+.9),'#ffd2a6',5.5,.5),base+Vector((-.1,0,.1))); aim(light('AREA',(base.x-.9,base.y+.8,base.z+.9),'#a9c4ff',9,.5),base+Vector((0,0,.2)))
s.render.filepath=HERE+A.get('out','r/mount.png'); bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view as wv
json.dump({'spots':[[*wv(s,C,c)][:2] for c in spots],'months':[wv(s,C,Vector((X(d),0,Z0)))[0] for d in (0,29,57,83)]},open(HERE+('r/spots-area.json' if 'area' in A else 'r/spots-young.json' if 'young' in A else 'r/spots-share.json' if 'look' in A else 'r/spots.json'),'w'))
bpy.ops.render.render(write_still=True)
