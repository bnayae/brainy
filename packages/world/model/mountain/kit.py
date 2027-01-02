import bpy,json,math,random,os
from mathutils import Vector,noise
import os
HERE=os.environ.get('WORK','work').rstrip('/')+'/'
def fresh(w,h,samples=32,scale=100,thr=.06):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; r=s.render; r.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=thr
    s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'; s.cycles.max_bounces=5; s.cycles.volume_bounces=1; s.cycles.diffuse_bounces=3; s.cycles.transparent_max_bounces=12; s.cycles.caustics_reflective=s.cycles.caustics_refractive=False; s.cycles.sample_clamp_indirect=3; s.cycles.use_light_tree=True
    r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=scale; r.threads_mode='AUTO'; s.view_settings.view_transform='Standard'; s.view_settings.look='None'; r.image_settings.file_format='PNG'; r.use_persistent_data=True
    return s
def put(o): bpy.context.scene.collection.objects.link(o); return o
def mesh(name,V,F,mat=None,smooth=True,uv=None):
    m=bpy.data.meshes.new(name); m.from_pydata(V,[],F); m.update()
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    if uv:
        l=m.uv_layers.new(name='UVMap'); 
        for lp in m.loops: l.data[lp.index].uv=uv[lp.vertex_index]
    o=put(bpy.data.objects.new(name,m))
    if mat: m.materials.append(mat)
    return o
class N:
    """A small way to write a material."""
    def __init__(s,name,world=False):
        s.m=bpy.data.worlds.new(name) if world else bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.end=s.t.nodes.new('ShaderNodeOutputWorld' if world else 'ShaderNodeOutputMaterial')
    def n(s,kind,props=None,**inp):
        k=s.t.nodes.new('ShaderNode'+kind)
        for a,b in (props or {}).items(): setattr(k,a,b)
        for a,b in inp.items(): s.set(k.inputs[a.replace('_',' ')] if not a[1:].isdigit() else k.inputs[int(a[1:])],b)
        return k
    def set(s,i,v):
        if hasattr(v,'links'): s.t.links.new(v,i)
        else: i.default_value=v if not isinstance(v,str) else hexa(v)
    def math(s,op,a,b=0.,c=0.): return s.n('Math',{'operation':op},_0=a,_1=b,_2=c).outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        k=s.n('Mix',{'data_type':'RGBA','blend_type':mode}); s.set(k.inputs[0],f); s.set(k.inputs[6],a); s.set(k.inputs[7],b); return k.outputs[2]
    def ramp(s,f,stops,interp='LINEAR'):
        k=s.t.nodes.new('ShaderNodeValToRGB'); s.set(k.inputs[0],f); e=k.color_ramp.elements; k.color_ramp.interpolation=interp
        while len(e)<len(stops): e.new(1)
        for q,(p,c) in zip(e,stops): q.position=p; q.color=hexa(c) if isinstance(c,str) else (c,c,c,1)
        return k.outputs[0]
    def smooth(s,f,a,b): return s.n('MapRange',{'interpolation_type':'SMOOTHSTEP'},_0=f,_1=a,_2=b,_3=0.,_4=1.).outputs[0]
    def out(s,x,slot='Surface'): s.t.links.new(x,s.end.inputs[slot]); return s.m
def hexa(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def image(p,nc=False):
    i=bpy.data.images.load(p,check_existing=True); 
    if nc: i.colorspace_settings.name='Non-Color'
    return i
def diffuse(name,col,rough=.9,emit=None,e=0):
    g=N(name); b=g.n('BsdfPrincipled',Base_Color=col,Roughness=rough)
    if emit: g.set(b.inputs['Emission Color'],emit); b.inputs['Emission Strength'].default_value=e
    return g.out(b.outputs[0])
def glow(name,col,e): g=N(name); return g.out(g.n('Emission',Color=col,Strength=e).outputs[0])
def person(which,loc,turn=0,size=1.,warm=True):
    """One of the app's characters, in a pose, with its own painted clothes. turn 0 looks to the camera (-y)."""
    d=json.load(open(HERE+f'r/{which}.json')); who=which.split('-')[0]; root=put(bpy.data.objects.new(which,None)); 
    for i,p in enumerate(d['parts']):
        if p['name']=='' or p['name'].endswith('-line') : continue
        P=p['P']; V=[(P[k],-P[k+2],P[k+1]) for k in range(0,len(P),3)]; I=p['I']; F=[tuple(I[k:k+3]) for k in range(0,len(I),3)]
        uv=[(p['U'][k],1-p['U'][k+1]) for k in range(0,len(p['U']),2)] if p['U'] else None
        g=N(which+p['name']); pic=f"{HERE}tex/{who}-{i}-map.png"
        if os.path.exists(pic) and uv: im=g.n('TexImage'); im.image=image(pic); col=im.outputs[0]
        else: at=g.n('Attribute',{'attribute_name':'Col'}); col=at.outputs[0]
        b=g.n('BsdfPrincipled',Base_Color=col,Roughness=.75); g.set(b.inputs['Sheen Weight'],.25)
        if 'clear' in p['name']:
            sh=g.n('MixShader',_0=.25,_1=g.n('BsdfTransparent').outputs[0],_2=b.outputs[0]); m=g.out(sh.outputs[0])
        else: m=g.out(b.outputs[0])
        o=mesh(which+p['name'],V,F,m,uv=uv); C=p['C']
        if C: 
            a=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT'); n=C['n']; a.data.foreach_set('color',[x for k in range(0,len(C['a']),n) for x in (C['a'][k:k+3]+[1])])
        o.parent=root
    root.location=loc; root.rotation_euler=(0,0,turn); root.scale=(size,)*3
    M=lambda q:(q[0],-q[2],q[1]); root['hands']=json.dumps({k:M(v) for k,v in d['hands'].items()}); return root
def hand(root,name):
    bpy.context.view_layer.update(); return root.matrix_world@Vector(json.loads(root['hands'])[name])
def light(kind,loc,col,power,size=.1,rot=None):
    l=bpy.data.lights.new('l',kind); l.color=hexa(col)[:3]; l.energy=power
    if kind=='SUN': l.angle=size
    elif kind=='AREA': l.size=size
    else: l.shadow_soft_size=size
    o=put(bpy.data.objects.new('l',l)); o.location=loc
    if rot: o.rotation_euler=rot
    return o
def aim(o,to): o.rotation_euler=(Vector(to)-o.location).to_track_quat('-Z','Y').to_euler()
def camera(loc,to,lens=85,sensor=36,fit='AUTO'):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.sensor_width=sensor; c.sensor_fit=fit; c.clip_end=2000; o=put(bpy.data.objects.new('c',c)); o.location=loc; aim(o,to); bpy.context.scene.camera=o; return o
def fbm(x,y,z=0,o=5): return noise.fractal(Vector((x,y,z)),1.,2.03,o,noise_basis='PERLIN_ORIGINAL')
def ridged(x,y,z=0,o=5):
    a=1;s=0;f=1;w=1;m=0
    for i in range(o):
        r=1-abs(noise.noise(Vector((x*f+i*7.1,y*f-i*3.3,z*f)))*1.6); r=max(0,r)**2*w; w=min(1,max(0,r*1.7)); s+=r*a; m+=a; a*=.5; f*=2.05
    return s/m
