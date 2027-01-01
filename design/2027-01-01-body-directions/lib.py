import bpy, numpy as np, json, math, os, sys
from mathutils import Matrix, Vector, Euler
N=np.load('/tmp/b3/body.npz'); PT='/home/user/brainy/design/2026-12-30-painted/painted/'
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; rnd=np.random.default_rng(7)
# ---------- geometry
def mesh(name,p,i,mat,uv=None,col=None,smooth=True,m=None):
    """p is y up, front +z -> blender z up, front -y"""
    p=np.asarray(p,'f4'); i=np.asarray(i,'i4'); p=np.stack([p[:,0],-p[:,2],p[:,1]],1)
    return raw(name,p,i,mat,uv,col,smooth,m)
def raw(name,p,i,mat,uv=None,col=None,smooth=True,m=None):
    p=np.asarray(p,'f4'); i=np.asarray(i,'i4').reshape(-1,3)
    me=bpy.data.meshes.new(name); me.vertices.add(len(p)); me.vertices.foreach_set('co',p.ravel())
    me.loops.add(i.size); me.loops.foreach_set('vertex_index',i.ravel()); me.polygons.add(len(i)); me.polygons.foreach_set('loop_start',np.arange(0,i.size,3,dtype='i4'))
    if uv is not None: l=me.uv_layers.new(name='uv'); l.data.foreach_set('uv',np.asarray(uv,'f4')[i.ravel()].ravel())
    if col is not None: a=me.color_attributes.new('c','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([np.asarray(col,'f4'),np.ones((len(p),1),'f4')],1).ravel())
    me.polygons.foreach_set('use_smooth',np.full(len(i),smooth)); me.update(calc_edges=True); me.validate()
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o)
    if mat: me.materials.append(mat)
    if m is not None: o.matrix_world=m
    return o
def weld(p,i,eps=1e-5):
    u,b=np.unique((p/eps).round().astype('i8'),axis=0,return_inverse=True); q=np.zeros((len(u),3)); q[b.ravel()]=p; i=b.ravel()[i]; k=(i[:,0]!=i[:,1])&(i[:,1]!=i[:,2])&(i[:,2]!=i[:,0]); return q,i[k]
def body(key,mat,m=None,name=None,cut=None,eps=1e-5):
    p,i=weld(N[key+'_p'].astype('f8'),N[key+'_i'],eps)
    if cut: i=i[cut(p)[i].all(1)]
    return mesh(name or key,p,i,mat,m=m)
def fat(o,k): d=o.modifiers.new('d','DISPLACE'); d.strength=k; d.mid_level=0; return o
def at(x,y,z,s=1,rz=0,rx=0,ry=0): return Matrix.Translation((x,y,z))@Euler((math.radians(rx),math.radians(ry),math.radians(rz)),'XYZ').to_matrix().to_4x4()@Matrix.Diagonal((*( (s,s,s) if np.isscalar(s) else s),1))
def box(x0,x1,y0,y1,z0,z1,mat,bevel=0,name='box',m=None):
    p=np.array([(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],'f4'); f=[(0,1,3),(0,3,2),(4,6,7),(4,7,5),(0,4,5),(0,5,1),(2,3,7),(2,7,6),(0,2,6),(0,6,4),(1,5,7),(1,7,3)]
    o=raw(name,p,f,mat,smooth=False,m=m)
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=2
    return o
def tube(pts,r,mat,round_=10,name='tube',closed=False):
    """r: number or list, smooth curve"""
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=max(1,round_//4); c.use_fill_caps=True; c.resolution_u=8
    s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); R=[r]*len(pts) if np.isscalar(r) else r
    for b,p,q in zip(s.bezier_points,pts,R): b.co=p; b.radius=q; b.handle_left_type=b.handle_right_type='AUTO'
    s.use_cyclic_u=closed; o=bpy.data.objects.new(name,c); S.collection.objects.link(o); c.materials.append(mat); return o
def lathe(prof,mat,n=48,m=None,name='lathe',smooth=True):
    prof=[(max(r,.01) if k in(0,) else r,z) for k,(r,z) in enumerate(prof)]; a=np.linspace(0,2*np.pi,n,endpoint=False); P=np.array([(r*np.cos(t),r*np.sin(t),z) for r,z in prof for t in a]); I=[]
    for k in range(len(prof)-1):
        for j in range(n): a_,b_=k*n+j,k*n+(j+1)%n; I+= [(a_,b_,b_+n),(a_,b_+n,a_+n)]
    o=raw(name,P,I,mat,smooth=smooth,m=m); return o
def dup(o,m): q=o.copy(); S.collection.objects.link(q); q.matrix_world=m; return q
# ---------- materials
class Mat:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.t.nodes.new('ShaderNodeOutputMaterial')
    def n(s,t,**k):
        x=s.t.nodes.new('ShaderNode'+t)
        for a,v in k.items():
            if a.startswith('i_'): x.inputs[a[2:].replace('_',' ')].default_value=v
            else: setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def math(s,op,a,b=0,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for k,v in enumerate((a,b)):
            if isinstance(v,(int,float)): x.inputs[k].default_value=v
            else: s.l(v,x.inputs[k])
        return x.outputs[0]
    def mix(s,f,a,b,t='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=t)
        for v,k in ((f,0),(a,6),(b,7)):
            if isinstance(v,(int,float,tuple)): x.inputs[k].default_value=v if not isinstance(v,tuple) or len(v)==4 else (*v,1)
            else: s.l(v,x.inputs[k])
        return x.outputs[2]
    def ramp(s,f,stops):
        x=s.n('ValToRGB'); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for q,(p,c) in zip(e,stops): q.position=p; q.color=(*c,1) if len(c)==3 else c
        s.l(f,x.inputs[0]); return x.outputs[0]
    def noise(s,scale,detail=5,vec=None,rough=.55,dist=0):
        x=s.n('TexNoise'); x.inputs['Scale'].default_value=scale; x.inputs['Detail'].default_value=detail; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist
        s.l(vec or s.obj(),x.inputs['Vector']); return x.outputs[0]
    def obj(s,world=False):
        if world: return s.n('NewGeometry').outputs['Position']
        return s.n('TexCoord').outputs['Object']
    def prin(s,base,rough=.5,metal=0,bump=None,bstr=.3,bdist=.05,emit=None,estr=1,sss=0,sssr=(1,.2,.1),trans=0,coat=0,alpha=None):
        x=s.n('BsdfPrincipled')
        def put(k,v):
            i=x.inputs[k]
            if isinstance(v,(int,float)): i.default_value=v if not hasattr(i.default_value,'__len__') else (v,v,v,1)
            elif isinstance(v,tuple): i.default_value=(*v,1) if len(i.default_value)==4 else v
            else: s.l(v,i)
        put('Base Color',base); put('Roughness',rough); put('Metallic',metal)
        if emit is not None: put('Emission Color',emit); put('Emission Strength',estr)
        if sss: put('Subsurface Weight',sss); put('Subsurface Radius',sssr); x.inputs['Subsurface Scale'].default_value=.25
        if trans: put('Transmission Weight',trans)
        if coat: put('Coat Weight',coat); x.inputs['Coat Roughness'].default_value=.08
        if alpha is not None: put('Alpha',alpha)
        if bump is not None: b=s.n('Bump'); b.inputs['Strength'].default_value=bstr; b.inputs['Distance'].default_value=bdist; s.l(bump,b.inputs['Height']); s.l(b.outputs[0],x.inputs['Normal'])
        s.l(x.outputs[0],s.out.inputs[0]); return s.m
    def img(s,path,vec=None,raw=False,ext='REPEAT'):
        x=s.n('TexImage'); x.image=bpy.data.images.load(path,check_existing=True); x.extension=ext
        if raw: x.image.colorspace_settings.name='Non-Color'
        if vec: s.l(vec,x.inputs[0])
        return x.outputs[0]
    def map(s,vec,scale=(1,1,1),loc=(0,0,0),rot=(0,0,0)):
        x=s.n('Mapping'); x.inputs['Scale'].default_value=scale; x.inputs['Location'].default_value=loc; x.inputs['Rotation'].default_value=rot; s.l(vec,x.inputs[0]); return x.outputs[0]
def glow(c,k,name='glow'):
    a=Mat(name); e=a.n('Emission'); e.inputs[0].default_value=(*c,1); e.inputs[1].default_value=k; a.l(e.outputs[0],a.out.inputs[0]); return a.m
def neon(c,k,name='neon'):
    """white hot in the middle, colour at the rim"""
    a=Mat(name); f=a.n('LayerWeight'); f.inputs[0].default_value=.35; col=a.mix(f.outputs[1],tuple(min(1,v*.9+.10) for v in c),c); e=a.n('Emission'); a.l(col,e.inputs[0]); e.inputs[1].default_value=k; a.l(e.outputs[0],a.out.inputs[0]); return a.m
def plain(c,rough=.6,metal=0,name='plain',scale=3,vary=.35,bstr=.15,coat=0):
    a=Mat(name); n=a.noise(scale,6); col=a.mix(a.ramp(n,[(.3,(0,0,0)),(.7,(1,1,1))]),tuple(v*(1-vary) for v in c),tuple(min(1,v*(1+vary*.5)) for v in c)); return a.prin(col,rough,metal,bump=a.noise(scale*4,6),bstr=bstr,coat=coat)
def bone(light=(.88,.76,.55),dark=(.30,.17,.09),scale=6,emit=None,estr=0,rough=.42):
    a=Mat('bone'); g=a.n('NewGeometry'); pt=a.ramp(g.outputs['Pointiness'],[(.44,(0,0,0)),(.53,(1,1,1))]); n=a.ramp(a.noise(scale,7),[(.35,(.55,.55,.55)),(.65,(1,1,1))]); f=a.mix(1.,pt,n,'MULTIPLY')
    return a.prin(a.mix(f,dark,light),rough,bump=a.noise(scale*7,6),bstr=.12,emit=emit,estr=estr,sss=.08,sssr=(.3,.15,.08))
# the floor: painted stone, wet
def floor(img,scale,tint=(1,1,1),wet=.5,dark=.55,puddle=.12,bstr=.5,extra=None,rot=0):
    a=Mat('floor'); w=a.obj(True); v=a.map(w,(scale,scale,scale),rot=(0,0,rot)); c=a.img(PT+img,v); bw=a.n('RGBToBW'); a.l(c,bw.inputs[0])
    n=a.noise(puddle,4,w,dist=.4); pud=a.ramp(n,[(.5-.12*wet,(1,1,1)),(.52+.1*(1-wet),(0,0,0))]); base=a.mix(1.,c,tuple(t*dark for t in tint),'MULTIPLY'); base=a.mix(pud,a.mix(.55,base,(0,0,0)),base)
    r=a.n('MapRange'); r.inputs[3].default_value=.38; r.inputs[4].default_value=.05; pb=a.n('RGBToBW'); a.l(pud,pb.inputs[0]); a.l(pb.outputs[0],r.inputs[0]); rough=a.math('ADD',r.outputs[0],a.math('MULTIPLY',a.noise(3,5,w),.12))
    b=a.math('MULTIPLY',bw.outputs[0],a.math('SUBTRACT',1,a.math('MULTIPLY',pb.outputs[0],.85)))
    if extra: return extra(a,w,base,rough,b)
    return a.prin(base,rough,bump=b,bstr=bstr,bdist=.06)
def plate(centre,size,wet_img='hexes.webp',bronze=(.95,.48,.16),glowk=.5,dark=(.018,.022,.03),turn=0):
    """the skeleton of bronze in dark stone: plate.png, red lines, green heart, blue bone"""
    a=Mat('plate'); w=a.obj(True); v=a.map(w,(1/size,1/size,1),(.5-centre[0]/size,.5-centre[1]/size,0)); c=a.img('/tmp/b3/plate.png',v,True,'CLIP'); s=a.n('SeparateColor'); a.l(c,s.inputs[0]); R,G,B=s.outputs
    st=a.img(PT+'paving.webp',a.map(w,(.16,.16,1))); stone=a.mix(1.,st,(.11,.12,.16),'MULTIPLY'); red=a.mix(a.math('MULTIPLY',G,.85),stone,(.6,.02,.02)); line=a.ramp(R,[(.25,(0,0,0)),(.55,(1,1,1))]); base=a.mix(line,red,bronze)
    lb=a.n('RGBToBW'); a.l(line,lb.inputs[0]); f=lb.outputs[0]; rough=a.math('ADD',.17,a.math('MULTIPLY',a.noise(1.3,5,w),.22))
    e=a.mix(G,tuple(v*glowk for v in (1,.42,.10)),(3.,.05,.03)); ek=a.math('ADD',a.math('MULTIPLY',f,glowk),a.math('MULTIPLY',G,.5))
    return a.prin(base,rough,a.math('MULTIPLY',f,.9),emit=e,estr=ek,bump=f,bstr=.35,bdist=.03)
def facade(img,crop,wall,lit=3.,win=(1,.62,.25),tint=(1,1,1)):
    """a painted front: its yellow windows shine"""
    a=Mat('front'); u=a.n('UVMap').outputs[0]; c=a.img(PT+img,u); h=a.n('SeparateColor',mode='HSV'); a.l(c,h.inputs[0])
    yel=a.math('MULTIPLY',a.math('MULTIPLY',a.math('GREATER_THAN',h.outputs[2],.52),a.math('GREATER_THAN',h.outputs[1],.5)),a.math('MULTIPLY',a.math('GREATER_THAN',h.outputs[0],.065),a.math('LESS_THAN',h.outputs[0],.17)))
    base=a.mix(1.,c,tint,'MULTIPLY'); bw=a.n('RGBToBW'); a.l(c,bw.inputs[0]); em=a.mix(yel,a.mix(1.,base,tuple(v*AMB for v in AMBC),'MULTIPLY'),a.mix(1.,c,tuple(v*lit for v in win),'MULTIPLY'))
    return a.prin(base,.7,bump=bw.outputs[0],bstr=.5,bdist=.08,emit=em,estr=1)
AMB,AMBC=.16,(.8,.75,1.2)
# sheets: image, its size, the front, the side
SH=dict(lab1=('labs-1.webp',1920,1080,(1,80,1001,1068),(1029,80,1811,1068)),lab3=('labs-3.webp',1920,1080,(8,403,510,1073),(533,403,930,1073)),lab2=('labs-2.webp',1920,1080,(20,403,412,1073),(423,403,820,1073)),
 store1=('stores-tall.webp',2720,1530,(40,250,960,1500),(40,250,960,1500)),old2=('old.webp',2720,1530,(1318,470,1980,1290),(1318,470,1980,1290)),old3=('old.webp',2720,1530,(690,660,1200,1290),(690,660,1200,1290)),corner=('corner.webp',2030,1523,(173,260,911,1500),(173,260,911,1500)))
FM={}
def house(kind,x,y,w,d,h,face='+x',tint=(1,1,1),lit=3.,roof=(.05,.05,.07)):
    """a house whose painted front looks at the street. x: the front plane, y: its middle along the street"""
    im,W,H,f,s=SH[kind]; k=(kind,tint,lit)
    if k not in FM: FM[k]=facade(im,f,None,lit,tint=tint)
    def quad(P,c,m):
        x0,y0,x1,y1=c; uv=[(x0/W,1-y1/H),(x1/W,1-y1/H),(x1/W,1-y0/H),(x0/W,1-y0/H)]; return raw('front',P,[(0,1,2),(0,2,3)],m,uv,smooth=False)
    g=1 if face=='+x' else -1; X=x-g*d; a,b=(y+w/2,y-w/2) if g>0 else (y-w/2,y+w/2)
    if face in('+x','-x'):
        # seen from the street the left side of a front is at a
        L,R=(y-w/2,y+w/2) if g>0 else (y+w/2,y-w/2)
        L,R=(L,R) if g>0 else (L,R)
        quad([(x,L,0),(x,R,0),(x,R,h),(x,L,h)],f,FM[k]); 
        for yy in (y-w/2,y+w/2): quad([(X,yy,0),(x,yy,0),(x,yy,h),(X,yy,h)],s,FM[k])
        raw('roof',[(x,L,h),(x,R,h),(X,R,h),(X,L,h)],[(0,1,2),(0,2,3)],ROOF,smooth=False)
        box(min(x,x+g*.25),max(x,x+g*.25),y-w/2-.1,y+w/2+.1,h-.35,h+.15,TRIM,.04)
    else:
        quad([(x-w/2,y,0),(x+w/2,y,0),(x+w/2,y,h),(x-w/2,y,h)],f,FM[k])
        for xx in(x-w/2,x+w/2): quad([(xx,y,0),(xx,y+d,0),(xx,y+d,h),(xx,y,h)],s,FM[k])
        box(x-w/2-.1,x+w/2+.1,y-.25,y,h-.35,h+.15,TRIM,.04)
ROOF=plain((.06,.06,.09),.5); TRIM=plain((.16,.15,.2),.6)
# ---------- light
def area(loc,to,size,power,c=(1,1,1),sy=None,spread=180):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.color=c; l.size=size; l.spread=math.radians(spread)
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    return aim(l,loc,to)
def spot(loc,to,angle,power,c=(1,1,1),blend=.4,r=.15):
    l=bpy.data.lights.new('s','SPOT'); l.energy=power; l.color=c; l.spot_size=math.radians(angle); l.spot_blend=blend; l.shadow_soft_size=r; return aim(l,loc,to)
def point(loc,power,c=(1,1,1),r=.2): l=bpy.data.lights.new('p','POINT'); l.energy=power; l.color=c; l.shadow_soft_size=r; return aim(l,loc,(0,0,0))
def sun(d,k,c,ang=1): l=bpy.data.lights.new('n','SUN'); l.energy=k; l.color=c; l.angle=math.radians(ang); return aim(l,d,(0,0,0))
def aim(l,loc,to): o=bpy.data.objects.new(l.name,l); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def mist(x0,x1,y0,y1,z0,z1,density,c=(1,1,1),aniso=.3,fall=None):
    a=Mat('mist'); v=a.n('VolumePrincipled'); v.inputs['Color'].default_value=(*c,1); v.inputs['Anisotropy'].default_value=aniso
    if fall: s=a.n('SeparateXYZ'); a.l(a.obj(True),s.inputs[0]); k=a.math('EXPONENT',a.math('DIVIDE',s.outputs[2],-fall)); a.l(a.math('MULTIPLY',k,density),v.inputs['Density'])
    else: v.inputs['Density'].default_value=density
    a.l(v.outputs[0],a.out.inputs[1]); o=box(x0,x1,y0,y1,z0,z1,a.m,name='MIST'); return o
def sky(img,k,turn=0,tint=(1,1,1),low=.0,high=1.,span=120):
    """a painted sky far away: a part of a cylinder"""
    a=Mat('sky'); u=a.n('UVMap').outputs[0]; e=a.n('Emission'); a.l(a.mix(1.,a.img(PT+img,u),tint,'MULTIPLY'),e.inputs[0]); e.inputs[1].default_value=k; a.l(e.outputs[0],a.out.inputs[0])
    n=24; r=230; h=2*r*math.radians(span)/2*1530/2720*1.; A=np.radians(90+span/2-np.linspace(0,1,n+1)*span+turn); P=[];U=[];I=[]
    for j,t in enumerate(A):
        for z in(0,1): P.append((r*np.cos(t),r*np.sin(t),-14+z*h)); U.append((j/n,low+z*(high-low)))
    for j in range(n): I+=[(2*j,2*j+2,2*j+3),(2*j,2*j+3,2*j+1)]
    o=raw('SKY',P,I,a.m,U); return o
def world(c,k): w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=k
CHK=.12
def child(x,y,turn=180,h=1.55,z=0):
    """turn 180: seen from behind when one looks at +y"""
    P=json.load(open('/tmp/b3/ch.json')); al=np.concatenate([np.array(p['P']).reshape(-1,3) for p in P if 'clear' not in p['name']]); lo,hi=al[:,1].min(),al[:,1].max(); s=h/(hi-lo); m=at(x,y,z-lo*s,s,turn); tex=dict(cloth=2,skin=1,hair=0,eye0=3,eye1=4); out=[]
    for p in P:
        if 'clear' in p['name'] or 'hull' in p['name']: continue
        a=Mat('CH-'+p['mat'])
        if p['mat'] in tex: u=a.n('UVMap').outputs[0]; f=f"/tmp/b3/ch-{tex[p['mat']]}.webp"; c=a.img(f,u)
        else: q=a.n('VertexColor'); q.layer_name='c'; c=q.outputs[0]
        a.prin(c,.75,emit=c,estr=CHK); uv=np.array(p['U']).reshape(-1,2)*[1,-1]+[0,1] if p['U'] else None; col=np.array(p['C']).reshape(-1,3) if p['C'] else None
        out.append(mesh('CHILD',np.array(p['P']).reshape(-1,3),np.array(p['I']).reshape(-1,3),a.m,uv,col,m=m))
    return out
# ---------- what the scenes share
def heart(m,k=1.,body_c=(.62,.03,.02),glowc=(1,.10,.025),rough=.32):
    """the real heart. k: how much it shines from inside"""
    a=Mat('muscle'); f=a.n('LayerWeight'); f.inputs[0].default_value=.5; fib=a.noise(1.6,7,a.map(a.obj(),(1,1,3.2)),dist=1.4); face=a.math('SUBTRACT',1,f.outputs[1]); vein=a.ramp(fib,[(.36,(.12,.01,.01)),(.5,(1,.55,.3)),(.66,(1,1,1))]); base=a.mix(a.ramp(fib,[(.3,(0,0,0)),(.7,(1,1,1))]),tuple(v*.35 for v in body_c),body_c)
    em=a.mix(1.,vein,glowc,'MULTIPLY'); a.prin(base,rough,bump=fib,bstr=.35,bdist=.12,emit=em,estr=a.math('MULTIPLY',a.math('POWER',face,2.2),2.4*k),coat=.6)
    b=Mat('atrium'); n=b.noise(2.2,6); b.prin(b.mix(n,(.25,.01,.03),(.75,.06,.05)),rough,bump=n,bstr=.3,emit=(1,.05,.03),estr=.5*k,coat=.5)
    r=Mat('red'); n=r.noise(1.5,5); r.prin(r.mix(n,(.45,.01,.01),(.9,.07,.03)),.3,bump=n,bstr=.25,emit=(1,.06,.02),estr=.7*k,coat=.6)
    l=Mat('blue'); n=l.noise(1.5,5); l.prin(l.mix(n,(.02,.05,.28),(.08,.2,.75)),.3,bump=n,bstr=.25,emit=(.05,.2,1),estr=.6*k,coat=.6)
    out=[body('heart_muscle',a.m,m,eps=1e-3),body('heart_atrium',b.m,m,eps=1e-3),body('heart_red',r.m,m,eps=1e-3),body('heart_blue',l.m,m,eps=1e-3,cut=lambda p:(p[:,1]>19.6)&(p[:,0]>-1.5)),body('heart_crown',neon((1,.62,.16),2.2*k,'crown'),m,eps=1e-4)]
    for o in out[:4]: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=1
    return out
HC=Matrix.Translation((-1.35,3.1,-21.2))                                  # brings the middle of the heart to 0 (blender axes)
def brain(m,c=(.75,.35,1.),k=1.,cable=(.25,.85,1.)):
    a=Mat('folds'); g=a.n('NewGeometry'); pt=a.ramp(g.outputs['Pointiness'],[(.42,(0,0,0)),(.52,(1,1,1))]); f=a.n('LayerWeight'); f.inputs[0].default_value=.5; n=a.noise(3,5); bw=a.n('RGBToBW'); a.l(pt,bw.inputs[0])
    deep=a.math('SUBTRACT',1,bw.outputs[0]); em=a.mix(deep,c,cable); a.prin(a.mix(pt,(.06,.02,.16),tuple(v*.7 for v in c)),.35,emit=em,estr=a.math('ADD',a.math('MULTIPLY',deep,3.2*k),.28*k),coat=.5,bump=n,bstr=.2)
    return [body('brain',a.m,m,eps=1e-4),body('strip',neon((1,.75,.2),1.2*k),m,eps=1e-4)]
def river(pts,w,c,k=3.,cells=0,z=.03,rim=None,cellc=(1,.05,.03)):
    """light that flows in the floor along points"""
    from mathutils.geometry import interpolate_bezier
    P=np.array(pts,float); t=np.linspace(0,len(P)-1,len(P)*14); i=np.clip(t.astype(int),0,len(P)-2); u=(t-i)[:,None]; g=lambda j:P[np.clip(j,0,len(P)-1)]; Q=.5*((2*g(i))+(-g(i-1)+g(i+1))*u+(2*g(i-1)-5*g(i)+4*g(i+1)-g(i+2))*u*u+(-g(i-1)+3*g(i)-3*g(i+1)+g(i+2))*u**3)
    d=np.gradient(Q,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]+1e-9; s=np.stack([-d[:,1],d[:,0]],1); W=np.full(len(Q),w) if np.isscalar(w) else np.interp(t,np.arange(len(P)),w)
    V=[];I=[]; m=len(Q)
    for a,b in zip(Q-s*W[:,None]/2,Q+s*W[:,None]/2): V+=[(*a,z),(*b,z)]
    for j in range(m-1): I+=[(2*j,2*j+1,2*j+3),(2*j,2*j+3,2*j+2)]
    a=Mat('river'); wv=a.noise(1.1,5,a.obj(True),dist=1.5); col=a.ramp(wv,[(.3,tuple(v*.25 for v in c)),(.5,c),(.68,tuple(min(1.6,v+.35) for v in c))]); a.prin((.02,.0,.0),.08,emit=col,estr=k,bump=wv,bstr=.25); raw('RIVER',V,I,a.m,smooth=False)
    if rim:
        for e in(-1,1): tube([(*(q+n_*(x/2+.06)*e),z+.02) for q,n_,x in list(zip(Q,s,W))[::5]],.07,rim,6)
    if cells:
        a=Mat('cell'); a.prin(tuple(v*.45 for v in cellc),.3,emit=cellc,estr=.35); pr=[(0,-.05),(.16,-.07),(.27,-.12),(.36,-.11),(.42,0),(.36,.11),(.27,.12),(.16,.07),(0,.05)]; o=lathe(pr,a.m,20,at(0,0,-50),'cell')
        for j in rnd.choice(m,cells): q=Q[j]+s[j]*rnd.uniform(-.36,.36)*W[j]; z_=rnd.uniform(.6,1.15)*min(1,W[j]/1.6); dup(o,Matrix.Translation((*q,z+rnd.uniform(.02,.22)))@Euler(rnd.uniform(-.7,.7,3)).to_matrix().to_4x4()@Matrix.Scale(z_,4))
    return Q
def climb(x,y0,z0,w,h,mats,n=3,r=.11,face=1,depth=4,lean=0):
    """vessels that climb a wall: they part like real ones. x: the wall"""
    def go(y,z,a,r,dep,left):
        pts=[(x+face*r,y,z)]; st=left/5
        for k in range(5): a+=rnd.normal(0,.17); a*=.93; y+=math.sin(a)*st; z+=math.cos(a)*st; pts.append((x+face*(r+.03),y,z))
        tube(pts,list(np.linspace(r,r*.68,len(pts))),mats[0 if dep<2 else -1],8)
        if dep<depth and r>.014:
            for q in(-1,1): go(y,z,a+q*rnd.uniform(.35,.75),r*.68*rnd.uniform(.75,1),dep+1,left*rnd.uniform(.62,.86))
    for k in range(n): go(y0+(k-(n-1)/2)*w/max(n,1),z0,rnd.normal(0,.1),r,0,h*.42)
def xray(c=(.10,.55,1.),k=1.,clear=.72):
    """a bone one sees through: its edge shines"""
    a=Mat('xray'); f=a.n('LayerWeight'); f.inputs[0].default_value=.42; e=a.n('Emission'); a.l(a.mix(f.outputs[1],tuple(v*.55 for v in c),tuple(min(1,v+.25) for v in c)),e.inputs[0]); a.l(a.math('MULTIPLY',a.math('ADD',a.math('POWER',f.outputs[1],1.6),.10),1.5*k),e.inputs[1])
    p=a.n('BsdfPrincipled'); p.inputs['Base Color'].default_value=(.5,.72,.95,1); p.inputs['Roughness'].default_value=.3; ad=a.n('AddShader'); a.l(p.outputs[0],ad.inputs[0]); a.l(e.outputs[0],ad.inputs[1]); t=a.n('BsdfTransparent'); m=a.n('MixShader'); a.l(a.math('MULTIPLY',a.math('SUBTRACT',1,f.outputs[1]),clear),m.inputs[0]); a.l(ad.outputs[0],m.inputs[1]); a.l(t.outputs[0],m.inputs[2]); a.l(m.outputs[0],a.out.inputs[0]); return a.m
def shaft(a_,b_,r0,r1,c,k=.25,name='MISTshaft'):
    """a beam of light one sees in the air"""
    a=Mat('shaft'); u=a.n('UVMap').outputs[0]; s=a.n('SeparateXYZ'); a.l(u,s.inputs[0]); f=a.n('LayerWeight'); f.inputs[0].default_value=.5; fc=a.math('POWER',a.math('SUBTRACT',1,f.outputs[1]),1.8); fall=a.math('MULTIPLY',a.math('POWER',a.math('SUBTRACT',1,s.outputs[1]),1.1),a.math('ADD',.75,a.math('MULTIPLY',a.noise(.35,4,a.obj(True)),.5)))
    e=a.n('Emission'); e.inputs[0].default_value=(*c,1); a.l(a.math('MULTIPLY',a.math('MULTIPLY',fc,fall),k),e.inputs[1]); t=a.n('BsdfTransparent'); ad=a.n('AddShader'); a.l(e.outputs[0],ad.inputs[0]); a.l(t.outputs[0],ad.inputs[1]); a.l(ad.outputs[0],a.out.inputs[0])
    n=40; A=Vector(a_);B=Vector(b_); q=(B-A).to_track_quat('Z','Y'); P=[];U=[];I=[]
    for j in range(7):
        t_=j/6; r=r0+(r1-r0)*t_
        for i in range(n): w=2*math.pi*i/n; P.append(tuple(A+(B-A)*t_+q@Vector((r*math.cos(w),r*math.sin(w),0)))); U.append((i/n,t_))
    for j in range(6):
        for i in range(n): x,y=j*n+i,j*n+(i+1)%n; I+=[(x,y,y+n),(x,y+n,x+n)]
    o=raw(name,P,I,a.m,U); o.visible_shadow=False; o.visible_diffuse=False; return o
def sweep(pts,sizes,mat,up=(0,1,0),n=12,name='sweep'):
    """a flat round bar along points. sizes: (width along up, thickness)"""
    P=np.array(pts,float); D=np.gradient(P,axis=0); D/=np.linalg.norm(D,axis=1)[:,None]; U0=np.array(up,float); V=[];I=[]; m=len(P)
    for p,d,(w,t) in zip(P,D,sizes):
        u=U0-d*(U0@d); u/=np.linalg.norm(u); v=np.cross(d,u)
        for k in range(n): a=2*math.pi*k/n; V.append(p+u*w*math.cos(a)+v*t*math.sin(a))
    for j in range(m-1):
        for k in range(n): x,y=j*n+k,j*n+(k+1)%n; I+=[(x,y,y+n),(x,y+n,x+n)]
    for j,f in((0,-1),(m-1,1)): V.append(P[j]); I+=[(len(V)-1,j*n+(k if f>0 else (k+1)%n),j*n+((k+1)%n if f>0 else k)) for k in range(n)]
    return raw(name,V,I,mat)
# ---------- render
def camera(loc,to,fov,w,h,shift=0):
    """fov: of the longer side"""
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.angle=math.radians(fov); c.shift_y=shift; c.clip_end=600; S.camera=o; S.render.resolution_x=w; S.render.resolution_y=h; S.render.resolution_percentage=100
def render(out,samples=64,ink=True,bounces=6):
    r=S.render; r.engine='CYCLES'; c=S.cycles; c.samples=samples; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.max_bounces=bounces; c.diffuse_bounces=2; c.glossy_bounces=3; c.transmission_bounces=6; c.volume_bounces=0; c.transparent_max_bounces=48; c.sample_clamp_indirect=6; c.caustics_reflective=c.caustics_refractive=False; c.use_light_tree=True
    r.threads_mode='AUTO'; r.use_persistent_data=True; r.image_settings.file_format='OPEN_EXR'; r.image_settings.color_depth='16'; r.image_settings.color_mode='RGB'; S.view_settings.view_transform='Raw'; r.filepath=out+'.exr'; bpy.ops.render.render(write_still=True)
    if not ink: return
    hid=[o for o in S.objects if o.name.startswith(('MIST','SKY')) or o.type=='LIGHT' or o.get('noink')]
    for o in hid: o.hide_render=True
    a=Mat('ink'); g=a.n('NewGeometry'); cam=a.n('CameraData'); vt=a.n('VectorTransform',vector_type='NORMAL',convert_from='WORLD',convert_to='CAMERA'); a.l(g.outputs['Normal'],vt.inputs[0]); s=a.n('SeparateXYZ'); a.l(vt.outputs[0],s.inputs[0]); k=a.n('CombineColor'); a.l(a.math('ADD',a.math('MULTIPLY',s.outputs[0],.5),.5),k.inputs[0]); a.l(a.math('ADD',a.math('MULTIPLY',s.outputs[1],.5),.5),k.inputs[1]); a.l(a.math('DIVIDE',1,cam.outputs['View Distance']),k.inputs[2]); e=a.n('Emission'); a.l(k.outputs[0],e.inputs[0]); a.l(e.outputs[0],a.out.inputs[0])
    world((0,0,0),0); S.view_layers[0].material_override=a.m; c.samples=4; c.use_denoising=False; c.max_bounces=0; r.image_settings.color_depth='32'; w,h=r.resolution_x,r.resolution_y; r.resolution_percentage=200; r.filter_size=.6; r.filepath=out+'-ink.exr'; bpy.ops.render.render(write_still=True)
