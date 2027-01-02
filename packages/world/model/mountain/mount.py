import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from kit import *
WORK=os.environ.get('WORK','work').rstrip('/')+'/'
import numpy as np
A=dict(a.split('=') for a in sys.argv[1:]); PX=int(A.get('px',270)); K=14; R=.30; P=K*R; UP=.2; LEFT=2.2; DEEP=5.2
def perlin(x,y,px,fx,fy,s):
    """Repeats along x every P. fx, fy: waves in one unit."""
    n=max(1,round(P*fx)); r=np.random.RandomState(s); M=64; g=r.rand(M,n)*2*np.pi; gx,gy=np.cos(g),np.sin(g); X=x/P*n; Y=y*fy+500; x0=np.floor(X).astype(int); y0=np.floor(Y).astype(int); u,v=X-x0,Y-y0; f=lambda t:t*t*t*(t*(t*6-15)+10)
    def c(i,j): a=(x0+i)%n; b=(y0+j)%M; return gx[b,a]*(u-i)+gy[b,a]*(v-j)
    a,b=f(u),f(v); return ((c(0,0)*(1-a)+c(1,0)*a)*(1-b)+(c(0,1)*(1-a)+c(1,1)*a)*b)*1.45
def fb(x,y,f,g,s,o=5): return sum(perlin(x,y,P,f*2.03**i,g*2.03**i,s+i)*.5**i for i in range(o))
def rg(x,y,f,g,s,o=5):
    w=1.;t=0.;m=0.
    for i in range(o): r=np.clip(1-np.abs(perlin(x,y,P,f*2.05**i,g*2.05**i,s+i))*1.6,0,1)**2*w; w=np.clip(r*1.7,0,1); t=t+r*.5**i; m+=.5**i
    return t/m
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def T(x):
    x=np.asarray(x,float); k=np.floor(x/R); f=x-k*R; t=UP*(k+ss(.5*R,.92*R,f)); return np.where(x<.5*R,-.34*np.clip(-x,0,None)**.9,t)
def wob(x): return .05*fb(x,0*x,1.1,1.,300,3)
if __name__=='__main__':
    SA,SB=float(A.get('sa',.72)),float(A.get('sb',.75))
    nx,ny=int(A.get('nx',1500)),int(A.get('ny',800)); M0,M1=-LEFT-.5,P+.9
    x=np.linspace(M0,M1,nx); v=np.linspace(0,1,ny); y=np.concatenate([-7.2*(1-v[:int(ny*.85)]/v[int(ny*.85)-1])**1.35-.0, np.linspace(.02,1.1,ny-int(ny*.85))]); y[0]=y[1]-.12; X,Y=np.meshgrid(x,y); t=T(X); q=Y-wob(X); w=.10; d=np.clip(np.abs(q)-w,0,None)
    side=rg(X+.3,Y,.45,.40,11,5); steep=np.where(q<0,1.55,1.1)*(.62+.85*side); h=t-steep*d**.86-.20*np.minimum(1,d*4)*rg(X,Y,1.35,1.0,30,4)-.018*np.minimum(1,d*8)*rg(X,Y,6,4,50,3)
    sl=.0; k=(h-UP/R*X*.0)*2.1+.5*fb(X,Y,.9,.9,70,2); k=(h-t)*1.35+.6*fb(X,Y,.7,.7,70,2)
    h=h+.20*np.minimum(1,d*2.5)*(ss(.25,.75,k-np.floor(k))-(k-np.floor(k)))-.012*fb(X,Y,14,14,90,3)*(d>0); h[0]-=6
    W=int(round((LEFT+P)*PX)); top=UP*K+.75; H=int(round((top+DEEP)*PX)); s=fresh(W,H,int(A.get('s',48)),100,.05); s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'
    me=bpy.data.meshes.new('m'); co=np.stack([X,Y,h],-1).reshape(-1,3); a=(np.arange(ny-1)[:,None]*nx+np.arange(nx-1)[None]).ravel(); fc=np.stack([a,a+1,a+nx+1,a+nx],1)
    me.vertices.add(nx*ny); me.vertices.foreach_set('co',co.ravel().astype('f')); me.loops.add(len(fc)*4); me.loops.foreach_set('vertex_index',fc.ravel()); me.polygons.add(len(fc)); me.polygons.foreach_set('loop_start',np.arange(len(fc))*4); me.update(); me.polygons.foreach_set('use_smooth',[True]*len(fc)); o=put(bpy.data.objects.new('mount',me))
    
    def blur(a,sx,sy):
        for ax,sg in ((1,sx),(0,sy)):
            q=int(sg*3); k=np.exp(-.5*(np.arange(-q,q+1)/sg)**2); k/=k.sum(); a=np.apply_along_axis(lambda v: np.convolve(np.pad(v,q,mode='edge'),k,'valid'),ax,a)
        return a
    hs=blur(h,9,5); g1=np.gradient(hs,x,axis=1); g0=np.gradient(hs,y,axis=0); flat=1/np.sqrt(1+(.55*g1)**2+(.62*g0)**2)
    sn=ss(SA,SB,flat+.26*fb(X,Y,1.7,1.5,110,3)+.05*fb(X,Y,7,7,113,2)-.075*np.clip((t-h)-.45,0,1.6)); cap=ss(.0,.014,(.045+.05*fb(X,0*Y,4.5,1.,120,3)+.02)-np.where(q<0,-q-w,0)); sn=np.maximum(sn,cap*(np.abs(q)<.4)); h=h+.022*blur(sn,3,2); co=np.stack([X,Y,h],-1).reshape(-1,3); me.vertices.foreach_set('co',co.ravel().astype('f')); me.update(); sn[:3]=0; at=me.color_attributes.new('Up','FLOAT_COLOR','POINT'); at.data.foreach_set('color',np.stack([sn,sn,sn,np.ones_like(sn)],-1).ravel().astype('f'))
    g=N('rock'); geo=g.n('NewGeometry'); pos=geo.outputs['Position']; mp=g.n('Mapping',_0=pos); mp.inputs['Scale'].default_value=(.30,.28,.42)
    im=g.n('TexImage',{'projection':'BOX','projection_blend':.35},_0=mp.outputs[0]); im.image=image(HERE+'tex/rock.png'); im.extension='MIRROR'; c=g.mix(1.,im.outputs[0],'#d9c6f2','MULTIPLY'); c=g.n('HueSaturation',Color=c); c.inputs['Saturation'].default_value=1.05; c.inputs['Value'].default_value=float(A.get('v',1.5)); c=c.outputs[0]
    snow=g.smooth(g.n('Attribute',{'attribute_name':'Up'}).outputs[2],.35,.65); c=g.mix(snow,c,'#eef1ff')
    b=g.n('BsdfPrincipled',Base_Color=c,Roughness=.85); g.set(b.inputs['Subsurface Weight'],g.math('MULTIPLY',snow,.25)); b.inputs['Subsurface Radius'].default_value=(.05,.07,.12); b.inputs['Subsurface Scale'].default_value=.4
    bu=g.n('Bump',Height=g.n('TexNoise',_0=pos,_2=22.).outputs[0]); bu.inputs['Strength'].default_value=.18; bu.inputs['Distance'].default_value=.02; g.set(b.inputs['Normal'],bu.outputs[0]); me.materials.append(g.out(b.outputs[0]))
    rnd=random.Random(4); stone=diffuse('stone','#b9a7c8',.8); xs=-LEFT-.1; SV=[];SF=[]
    while xs<P+.2:
        ys=float(wob(np.array([xs]))[0])+rnd.uniform(-.025,.025); z=float(T(np.array([xs]))[0]); r=rnd.uniform(.022,.034); k0=len(SV)
        for j in range(5):
            a=j/4*math.pi/2
            for i in range(10): b_=i/10*6.283; qq=1+.16*noise.noise(Vector((math.cos(b_)*1.3+xs*9,math.sin(b_)*1.3+j,0))); SV.append((xs+r*qq*math.cos(b_)*math.cos(a)**.5,ys-.01+r*.8*qq*math.sin(b_)*math.cos(a)**.5,z-.006+.014*math.sin(a)))
        for j in range(4):
            for i in range(10): SF.append((k0+j*10+i,k0+j*10+(i+1)%10,k0+(j+1)*10+(i+1)%10,k0+(j+1)*10+i))
        xs+=.0625
    mesh('stones',SV,SF,stone)
    # where firs may stand, as they are seen: x, how far under the top of the picture, and how large
    gx=np.gradient(h,x,axis=1); gy=np.gradient(h,y,axis=0); e=math.radians(8); firs=[]; tries=0
    while len(firs)<30 and tries<60000:
        tries+=1; i=rnd.randrange(nx); j=rnd.randrange(int(ny*.8)); xx,yy,zz=x[i],y[j],h[j,i]
        if not(-LEFT<xx<P) or yy>-.25 or abs(gx[j,i])>3.2 or abs(gy[j,i])>3.4 or t[j,i]-zz<.34 or t[j,i]-zz>4.6: continue
        # nothing in front of it
        if np.any(h[:j,i]*math.cos(e)-y[:j]*-math.sin(e)*-1 > 1e9): continue
        vis=zz*math.cos(e)+yy*math.sin(e)
        if np.any(h[:j,i]*math.cos(e)+y[:j]*math.sin(e)>vis+.03): continue
        if any(abs(xx-f[0])<.13 and abs(vis-f[1])<.17 for f in firs): continue
        # they grow in groups
        if firs and rnd.random()<.72 and not any(math.hypot(xx-f[0],vis-f[1])<.5 for f in firs): continue
        firs.append([float(xx),float(vis),rnd.uniform(1.5,2.5),rnd.randrange(4)])
    firs=[[round(f[0],3),round(top-f[1],3),round(f[2],2),f[3]] for f in sorted(firs,key=lambda f:-f[1])]
    aim(light('SUN',(0,0,0),'#a9c0ff',3.4,.04),(1.3,.75,-1.25)); aim(light('SUN',(0,0,0),'#ff8fb8',.9,.3),(-1.4,-.35,-.12)); wd=N('w',True); s.world=wd.out(wd.n('Background',Color='#5663c9',Strength=.42).outputs[0])
    cx=(P-LEFT)/2; cz=(top-DEEP)/2; C=camera((cx,-30*math.cos(e),cz+30*math.sin(e)),(cx,0,cz)); C.data.type='ORTHO'; C.data.sensor_fit='VERTICAL'; C.data.ortho_scale=top+DEEP
    json.dump({'unit':PX,'left':LEFT,'top':top,'run':R,'up':UP*math.cos(e),'steps':K,'size':[W,H],'firs':firs},open(A.get('json',WORK+'mount.json'),'w')); s.render.filepath=A.get('out',WORK+'mount.png'); bpy.ops.render.render(write_still=True)
