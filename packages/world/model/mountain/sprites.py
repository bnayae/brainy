import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from kit import *
WORK=os.environ.get('WORK','work').rstrip('/')+'/'
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'first.py')).read()
what=sys.argv[1]; U=int(sys.argv[2]) if len(sys.argv)>2 else 420; S=int(sys.argv[3]) if len(sys.argv)>3 else 96; rnd=random.Random(4)
def view(x0,x1,z0,z1,tilt=8):
    W,H=round((x1-x0)*U),round((z1-z0)*U); s=fresh(W,H,S,100,.03); s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'; e=math.radians(tilt); cx,cz=(x0+x1)/2,(z0+z1)/2
    C=camera((cx,-10*math.cos(e),cz+10*math.sin(e)),(cx,0,cz)); C.data.type='ORTHO'; C.data.sensor_fit='VERTICAL'; C.data.ortho_scale=z1-z0
    aim(light('SUN',(0,0,0),'#a9c0ff',3.4,.04),(1.3,.75,-1.25)); aim(light('SUN',(0,0,0),'#ff8fb8',.9,.3),(-1.4,-.35,-.12)); w=N('w',True); s.world=w.out(w.n('Background',Color='#5663c9',Strength=.42).outputs[0]); return s
def cut(a,b): return src[src.index(a):src.index(b)]
def go(s,name): s.render.filepath=WORK+'s/'+name+'.png'; bpy.ops.render.render(write_still=True)
mats='def mats():\n    global wood,iron,fire,paper,off\n    wood=diffuse("wood","#4a2f2a",.8); iron=diffuse("iron","#2a2233",.45)\n    '+cut("fire=glow('fire'","def lantern(").strip()
exec(mats); exec(cut("def tube(","fire=glow('fire'")); exec(cut("def lantern(","spots=[]"))
if what=='lamps':
    for on in (1,0):
        s=view(-.07,.17,-.03,.30); mats(); lantern(0,0,0,bool(on),.225,1.6,.0,True,.9); go(s,'lamp-on' if on else 'lamp-off')
elif what=='firs':
    for q in range(4):
        s=view(-.14,.14,-.04,.40); ps=N('pinesnow'); geo=ps.n('NewGeometry'); nn=ps.n('SeparateXYZ',_0=geo.outputs['Normal']).outputs[2]; psm=ps.out(ps.n('BsdfDiffuse',Color=ps.mix(ps.smooth(nn,.35,.6),'#24505a','#e8ecff')).outputs[0]); k=1.25; x=q*.37
        for l in range(4):
            r=.075*k*(1-l*.2)*(1+.08*rnd.uniform(-1,1)); hh=.12*k; V=[];F=[];n=13
            for i in range(n): a=i/n*6.283; qq=1+.18*math.sin(a*5+x*40+l); V.append((r*qq*math.cos(a),r*qq*math.sin(a),(.04+l*.058)*k-.012*k*math.cos(a*5+x*40+l)))
            V.append((0,0,(.04+l*.058)*k+hh)); F=[(i,(i+1)%n,n) for i in range(n)]; mesh('f',V,F,psm)
        tube([(0,0,-.03),(0,0,.1)],.008,diffuse('t','#3a2630')); go(s,'fir%d'%q)
elif what=='stands':
    for w in sys.argv[4:]:
        s=view(-.26,.30,-.03,.62); mats(); who=person(w+'-lantern',(0,0,0),math.radians(152),.33); hp=hand(who,'RightHand') if w!='builder' else Vector((.165,0,.53)); lantern(hp.x,hp.y,hp.z+.005,True,0,1.7,0,False,1.5); go(s,'stand-'+w); print('HAND',w,tuple(hp))
elif what in ('grass','bag'):
    def blades(pts):
        VV=[];FF=[];cols=[]
        for x,y,z,h in pts:
            l=rnd.uniform(-.5,.5)*h; ww=.0075; j=len(VV); VV+=[(x-ww,y,z),(x+ww,y,z),(x+l,y,z+h)]; FF.append((j,j+1,j+2)); cols+=[rnd.choice(('#2f7f7c','#3f9a85','#256a70','#63b48f'))]*3
        o=mesh('grass',VV,FF,None,False); at_=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT'); at_.data.foreach_set('color',[q for c in cols for q in hexa(c)]); g=N('blade'); c=g.n('Attribute',{'attribute_name':'Col'}).outputs[0]; o.data.materials.append(g.out(g.n('MixShader',_0=.4,_1=g.n('BsdfDiffuse',Color=c).outputs[0],_2=g.n('BsdfTranslucent',Color=c).outputs[0]).outputs[0]))
    if what=='grass':
        s=view(0,4,-.95,.22); hz=lambda x,y:.05*math.sin(x*math.pi/2+.6)+.02*math.sin(x*math.pi*2.5)-.25*max(0,-y-.9)**1.5*0-(.9*(y-.1)**1.4 if y>.1 else 0)
        V=[];F=[];n,m=160,60
        for j in range(m):
            for i in range(n): x=-.5+5*i/(n-1); y=-6+6.8*j/(m-1); V.append((x,y,hz(x,y)))
        for j in range(m-1):
            for i in range(n-1): a=j*n+i; F.append((a,a+1,a+n+1,a+n))
        g=N('turf'); mesh('hill',V,F,g.out(g.n('BsdfDiffuse',Color='#1d4a58').outputs[0])); pts=[]
        for _ in range(21000):
            x=rnd.uniform(0,4); y=.25-6.1*rnd.random()**1.35; h=.13*rnd.uniform(.5,1.35)
            for q in (-4,0,4):
                if -.3<x+q<4.3: pts.append((x+q,y,hz(x,y)-.01,h))
        st=rnd.getstate(); blades(pts)
        aim(light('SUN',(0,0,0),'#ffd2a6',.8,.3),(-.6,1,-.7)); go(s,'grass')
    else:
        s=view(-.56,.56,-.12,1.02); e=.74; q=.18; bx,by,bz=0,0,0
        leather=diffuse('leather','#b5713a',.55); dark=diffuse('strap','#5a3324',.6); brass=diffuse('brass','#f0c05a',.3,'#ffb84a',.4)
        exec(cut("    def box(c,sz","    q=.18").replace("\n    ","\n").strip())
        exec(cut("    box((bx,by,bz+e*.36)","    if 'area' in A: fogx=0").replace("\n    ","\n").strip())
        blades([(rnd.gauss(0,.33),-.3-abs(rnd.gauss(0,.1)),-.07,.15*rnd.uniform(.5,1.2)) for _ in range(700)]); aim(light('AREA',(2.1,-4,2.7),'#ffd2a6',50,1.5),Vector((-.1,0,.3))); go(s,'bag')
elif what=='sits':
    for w in sys.argv[4:]:
        s=view(-.95,.95,-.22,1.15,8); k=.95; me=person(w+'-sit',(0,0,-k*.40),math.pi+.16,k)
        VV=[];FF=[];cols=[]
        for _ in range(1500):
            x=rnd.gauss(0,.42); y=-.28-abs(rnd.gauss(0,.22)); z=-.06-.10*abs(y+.28); h=.15*rnd.uniform(.5,1.3)*math.exp(-(x/.7)**4); l=rnd.uniform(-.5,.5)*h; ww=.0085; j=len(VV); VV+=[(x-ww,y,z),(x+ww,y,z),(x+l,y,z+h)]; FF.append((j,j+1,j+2)); cols+=[rnd.choice(('#2f7f7c','#3f9a85','#256a70','#63b48f'))]*3
        o=mesh('grass',VV,FF,None,False); at_=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT'); at_.data.foreach_set('color',[q for c in cols for q in hexa(c)]); g=N('blade'); c=g.n('Attribute',{'attribute_name':'Col'}).outputs[0]; o.data.materials.append(g.out(g.n('MixShader',_0=.4,_1=g.n('BsdfDiffuse',Color=c).outputs[0],_2=g.n('BsdfTranslucent',Color=c).outputs[0]).outputs[0]))
        aim(light('AREA',(2.1,-4,2.7),'#ffd2a6',50,1.5),Vector((-.1,0,.3))); aim(light('AREA',(-2.7,2.4,2.7),'#a9c4ff',80,1.5),Vector((0,0,.6))); go(s,'sit-'+w)
