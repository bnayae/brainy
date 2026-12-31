"""The city's building kit: materials, walls, windows, streets, trees. Everything is modelled here, in code."""
import bpy, math, random, os
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__))
TEX = HERE + "/tex/"
FOG = {"color": (0.72, 0.70, 0.74), "density": 0.0032, "start": 14.0}
rnd = random.Random(5)
DRY = False
VIEW = "AgX"

def rgb(h, a=1.0):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (a,)

class Nodes:
    """Short words for shader nodes."""
    def __init__(s, nt): s.nt = nt; s.nt.nodes.clear()
    def n(s, kind, props=None, **inp):
        k = s.nt.nodes.new("ShaderNode" + kind)
        for a, v in (props or {}).items(): setattr(k, a, v)
        for a, v in inp.items():
            i = k.inputs[int(a[1:])] if a[0] == "_" and a[1:].isdigit() else k.inputs[a.replace("_", " ")]
            s.set(i, v)
        return k
    def set(s, i, v):
        if hasattr(v, "is_output"): s.nt.links.new(v, i)
        else:
            if isinstance(v, str): v = rgb(v)
            i.default_value = v
    def uv(s): return s.n("UVMap", {"uv_map": "m"}).outputs[0]
    def pos(s): return s.n("NewGeometry").outputs["Position"]
    def noise(s, scale, detail=4, rough=0.55, vec=None, dist=0.0):
        k = s.n("TexNoise", Scale=scale, Detail=detail, Roughness=rough, Distortion=dist)
        s.set(k.inputs["Vector"], vec if vec is not None else s.pos()); return k.outputs["Fac"] if "Fac" in k.outputs else k.outputs[0]
    def ramp(s, f, *stops, mode="LINEAR"):
        k = s.n("ValToRGB"); e = k.color_ramp; e.interpolation = mode
        while len(e.elements) < len(stops): e.elements.new(0.5)
        for el, (p, c) in zip(e.elements, stops): el.position = p; el.color = rgb(c) if isinstance(c, str) else (c, c, c, 1)
        s.set(k.inputs[0], f); return k.outputs[0]
    def mix(s, f, a, b, mode="MIX"):
        k = s.n("Mix", {"data_type": "RGBA", "blend_type": mode}); s.set(k.inputs[0], f); s.set(k.inputs[6], a); s.set(k.inputs[7], b); return k.outputs[2]
    def m(s, op, a, b=0.0, c=0.0):
        k = s.n("Math", {"operation": op}); s.set(k.inputs[0], a); s.set(k.inputs[1], b); s.set(k.inputs[2], c); return k.outputs[0]
    def bump(s, h, dist=0.01, strength=1.0, normal=None):
        k = s.n("Bump", Strength=strength, Distance=dist, Height=h)
        if normal is not None: s.set(k.inputs["Normal"], normal)
        return k.outputs[0]
    def out(s, sh, fog=True):
        o = s.nt.nodes.new("ShaderNodeOutputMaterial")
        if fog:
            cam = s.n("CameraData").outputs["View Distance"]
            d = s.m("MULTIPLY", s.m("MAXIMUM", s.m("SUBTRACT", cam, FOG["start"]), 0.0), -FOG["density"])
            f = s.m("SUBTRACT", 1.0, s.m("EXPONENT", d))
            f = s.m("MULTIPLY", f, s.n("LightPath").outputs["Is Camera Ray"])
            e = s.n("Emission", Color=FOG["color"] + (1,), Strength=1.0)
            x = s.n("MixShader"); s.set(x.inputs[0], f); s.set(x.inputs[1], sh); s.set(x.inputs[2], e.outputs[0]); sh = x.outputs[0]
        s.nt.links.new(sh, o.inputs[0])

_m = {}
def material(name, fn, *a, **k):
    key = (name, a, tuple(sorted(k.items())))
    if key not in _m:
        x = bpy.data.materials.new(name); x.use_nodes = True
        fn(Nodes(x.node_tree), *a, **k); _m[key] = x
    return _m[key]
def bsdf(g, **i): return g.n("BsdfPrincipled", **i)

def grime(g, col, amount=0.5, floor=True):
    """Streaks that run down the wall, soft stains, and dirt near the ground."""
    p = g.pos(); sep = g.n("SeparateXYZ", Vector=p)
    mp = g.n("Mapping", Vector=p); mp.inputs["Scale"].default_value = (2.3, 2.3, 0.16)
    streak = g.ramp(g.noise(1.0, 5, 0.62, mp.outputs[0]), (0.42, 0.0), (0.72, 1.0))
    blot = g.ramp(g.noise(0.35, 6, 0.6, p), (0.38, 0.0), (0.7, 1.0))
    f = g.m("MULTIPLY", g.m("ADD", g.m("MULTIPLY", streak, 0.55), g.m("MULTIPLY", blot, 0.5)), amount)
    if floor:
        low = g.m("SUBTRACT", 1.0, g.m("DIVIDE", sep.outputs[2], 0.9), 0); low = g.m("MAXIMUM", low, 0.0)
        f = g.m("ADD", f, g.m("MULTIPLY", g.m("MULTIPLY", low, g.noise(3, 4, .6, p)), 0.9 * amount))
    return g.mix(g.m("MINIMUM", f, 0.85), col, g.mix(1.0, col, "#4a4038", "MULTIPLY"))

def brick_base(g, a, b, mortar, bw=.24, rh=.078):
    uv = g.uv()
    k = g.n("TexBrick", {"offset": 0.5}, Vector=uv, Color1=rgb(a), Color2=rgb(b), Mortar=rgb(mortar), Scale=1.0, Mortar_Size=.009, Mortar_Smooth=.25, Bias=-.1, Brick_Width=bw, Row_Height=rh)
    c = g.mix(g.ramp(g.noise(1.4, 5, .6, uv), (0.3, 0.0), (0.75, 0.5)), k.outputs[0], "#a08468", "SOFT_LIGHT")
    c = g.mix(g.m("MULTIPLY", g.noise(38, 3, .7, uv), 0.35), c, "#201512", "MULTIPLY")
    h = g.m("ADD", g.m("MULTIPLY", g.m("SUBTRACT", 1.0, k.outputs[1]), 1.0), g.m("MULTIPLY", g.noise(60, 4, .7, uv), 0.22))
    return c, h
def _brick(g, a, b, mortar, dirt=.55):
    c, h = brick_base(g, a, b, mortar)
    s = bsdf(g, Base_Color=grime(g, c, dirt), Roughness=.86, Normal=g.bump(h, .012)); g.out(s.outputs[0])
def brick(a="#86452f", b="#653025", mortar="#9c8d7c", dirt=.6): return material("brick", _brick, a, b, mortar, dirt)

def plaster_base(g, col):
    p = g.pos(); n = g.noise(7, 6, .65, p); f = g.noise(90, 3, .6, p)
    c = g.mix(g.ramp(g.noise(.9, 6, .62, p), (.35, 0.0), (.7, .35)), col, g.mix(1.0, col, "#8d8a86", "MULTIPLY"))
    v = g.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=g.n("Mapping", Vector=p).outputs[0], Scale=.55, Randomness=1.0)
    w = g.m("ADD", v.outputs[0], g.m("MULTIPLY", g.m("SUBTRACT", g.noise(4, 5, .7, p), .5), .12))
    crack = g.m("MULTIPLY", g.ramp(g.m("ABSOLUTE", w), (0.0, 1.0), (.007, 0.0)), g.ramp(g.noise(.4, 2, .5, p), (.52, 0.0), (.6, 1.0)))
    c = g.mix(g.m("MULTIPLY", crack, .8), c, "#2b2623")
    h = g.m("SUBTRACT", g.m("ADD", g.m("MULTIPLY", n, .5), g.m("MULTIPLY", f, .18)), crack)
    return c, h
def _plaster(g, col, dirt, rough):
    c, h = plaster_base(g, rgb(col))
    s = bsdf(g, Base_Color=grime(g, c, dirt), Roughness=rough, Normal=g.bump(h, .008)); g.out(s.outputs[0])
def plaster(col, dirt=.5, rough=.82): return material("plaster", _plaster, col, dirt, rough)

def _concrete(g, col, seams):
    c, h = plaster_base(g, rgb(col)); uv = g.uv()
    if seams:
        k = g.n("TexBrick", {"offset": 0.0}, Vector=uv, Scale=1.0, Mortar_Size=.012, Mortar_Smooth=.1, Brick_Width=seams, Row_Height=seams * .6)
        c = g.mix(g.m("MULTIPLY", k.outputs[1], .7), c, "#3a3734"); h = g.m("SUBTRACT", h, g.m("MULTIPLY", k.outputs[1], 1.6))
    s = bsdf(g, Base_Color=grime(g, c, .5), Roughness=.8, Normal=g.bump(h, .01)); g.out(s.outputs[0])
def concrete(col="#a9a49b", seams=0.0): return material("concrete", _concrete, col, seams)

def _asphalt(g, wet):
    p = g.pos(); f = g.noise(130, 2, .6, p); b = g.noise(.5, 6, .6, p)
    c = g.mix(b, "#2c2d31", "#46464a"); c = g.mix(g.ramp(f, (.52, 0.0), (.72, .5)), c, "#8c8a86")
    v = g.n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=p, Scale=.33)
    w = g.m("ADD", v.outputs[0], g.m("MULTIPLY", g.m("SUBTRACT", g.noise(3, 6, .7, p), .5), .18))
    crack = g.m("MULTIPLY", g.ramp(g.m("ABSOLUTE", w), (0.0, 1.0), (.008, 0.0)), g.ramp(g.noise(.25, 2, .5, p), (.45, 0.0), (.55, 1.0)))
    c = g.mix(crack, c, "#121214")
    wet = -4.0 if DRY else wet
    pud = g.ramp(g.noise(.22, 3, .5, p), (.60 - wet * .1, 0.0), (.66 - wet * .1, 1.0))
    c = g.mix(g.m("MULTIPLY", pud, .7), c, "#0c0d10")
    r = g.n("Mix"); g.set(r.inputs[0], pud); g.set(r.inputs[2], g.m("ADD", .62, g.m("MULTIPLY", b, .25))); g.set(r.inputs[3], .04)
    h = g.m("SUBTRACT", g.m("MULTIPLY", f, .6), crack)
    st = g.m("SUBTRACT", 1.0, pud)
    s = bsdf(g, Base_Color=c, Roughness=r.outputs[0], Normal=g.bump(h, .006, st)); g.out(s.outputs[0])
def asphalt(wet=1.0): return material("asphalt", _asphalt, wet)

def _tiles(g, a, b, w, h_, offs):
    uv = g.uv()
    k = g.n("TexBrick", {"offset": offs}, Vector=uv, Color1=rgb(a), Color2=rgb(b), Mortar=rgb("#4c4742"), Scale=1.0, Mortar_Size=.008, Mortar_Smooth=.2, Brick_Width=w, Row_Height=h_)
    p = g.pos(); c = g.mix(g.ramp(g.noise(.7, 6, .65, p), (.35, 0.0), (.75, .6)), k.outputs[0], "#7b736a", "MULTIPLY")
    c = g.mix(g.ramp(g.noise(6, 2, .5, p), (.68, 0.0), (.71, .6)), c, "#3a3633")
    h = g.m("ADD", g.m("SUBTRACT", 1.0, k.outputs[1]), g.m("MULTIPLY", g.noise(50, 3, .6, p), .15))
    s = bsdf(g, Base_Color=c, Roughness=g.m("ADD", .5, g.m("MULTIPLY", g.noise(2, 4, .6, p), .35)), Normal=g.bump(h, .008)); g.out(s.outputs[0])
def tiles(a="#a79f95", b="#8f887f", w=.6, h=.6, offs=.0): return material("tiles", _tiles, a, b, w, h, offs)

def _metal(g, col, rough, chips, metal, ribs):
    p = g.pos(); c = rgb(col)
    n = g.noise(5, 7, .7, p); f = g.ramp(n, (.60, 0.0), (.63, 1.0)); c2 = g.mix(g.noise(18, 4, .6, p), "#5d2f1a", "#8f5230")
    base = g.mix(g.ramp(g.noise(.8, 5, .6, p), (.3, 0.0), (.8, .5)), c, g.mix(1.0, c, "#777777", "MULTIPLY"))
    f = g.m("MULTIPLY", f, chips); cc = g.mix(f, base, c2)
    r = g.m("ADD", rough, g.m("ADD", g.m("MULTIPLY", f, .4), g.m("MULTIPLY", g.noise(9, 4, .6, p), .15)))
    s = bsdf(g, Base_Color=grime(g, cc, .3 * min(1, chips * 2)), Metallic=metal, Roughness=r, Normal=g.bump(g.m("SUBTRACT", g.noise(70, 2, .5, p), g.m("MULTIPLY", f, 2)), .0015)); g.out(s.outputs[0])
def metal(col="#2b2e33", rough=.35, chips=.25, metallic=0.0, ribs=0): return material("metal", _metal, col, rough, chips, metallic, ribs)
def steel(col="#9aa0a6", rough=.28): return metal(col, rough, .1, 1.0)

def _plain(g, col, rough, metal, coat, em, sheen, spec):
    s = bsdf(g, Base_Color=rgb(col), Roughness=rough, Metallic=metal, Coat_Weight=coat, Coat_Roughness=.06, Sheen_Weight=sheen, Specular_IOR_Level=spec)
    if em: s.inputs["Emission Color"].default_value = rgb(col); s.inputs["Emission Strength"].default_value = em
    g.out(s.outputs[0], fog=True)
def plain(col, rough=.5, metallic=0.0, coat=0.0, em=0.0, sheen=0.0, spec=.5): return material("plain", _plain, col, rough, metallic, coat, em, sheen, spec)
def light(col, power=8.0): return plain(col, .5, em=power)

def _glass(g, tint):
    """A window: what is behind it is in the color attribute, and the street is reflected on it."""
    a = g.n("Attribute", {"attribute_name": "win"}); uv = g.uv()
    r = g.n("LayerWeight", Blend=.35).outputs[1]
    wob = g.bump(g.noise(.8, 2, .4, g.pos()), .02, .25)
    s = bsdf(g, Base_Color=a.outputs[0], Roughness=.035, Specular_IOR_Level=1.0, IOR=1.75, Normal=wob, Coat_Weight=.6, Coat_Roughness=.02)
    lit = g.m("MULTIPLY", a.outputs["Alpha"], g.m("ADD", .55, g.m("MULTIPLY", g.noise(1.7, 3, .6, uv), .9)))
    s.inputs["Emission Color"].default_value = (1, .62, .28, 1); g.set(s.inputs["Emission Color"], a.outputs[0]); g.set(s.inputs["Emission Strength"], g.m("MULTIPLY", lit, 1.25))
    g.out(s.outputs[0])
def glass(tint="x"): return material("glass", _glass, tint)

def _image(g, file, on, wear, em, rough, alpha):
    im = bpy.data.images.load(TEX + file + ".png", check_existing=True)
    t = g.n("TexImage", {"image": im, "interpolation": "Cubic", "extension": "CLIP"}, Vector=g.n("UVMap", {"uv_map": "uv"}).outputs[0])
    p = g.pos(); a = t.outputs[1]; c = t.outputs[0]; nrm = None; extra = {}
    if on == "brick":
        _, h = brick_base(g, "#999999", "#888888", "#777777"); nrm = g.bump(h, .011)
        k = g.n("TexBrick", {"offset": .5}, Vector=g.uv(), Scale=1.0, Mortar_Size=.009, Mortar_Smooth=.25, Brick_Width=.24, Row_Height=.078)
        c = g.mix(g.m("MULTIPLY", k.outputs[1], .45), c, "#1a1512", "MULTIPLY")
    elif on == "wall": _, h = plaster_base(g, rgb("#888888")); nrm = g.bump(h, .008)
    if wear:
        a = g.m("MULTIPLY", a, g.ramp(g.noise(5, 8, .72, p), (.26, 1 - wear), (.36, 1.0)))
        c = g.mix(g.m("MULTIPLY", g.ramp(g.noise(.8, 5, .6, p), (.4, 0.0), (.75, .5)), wear), c, "#6b5d52", "MULTIPLY")
    s = bsdf(g, Base_Color=c, Roughness=rough, Alpha=a if alpha else 1.0)
    if nrm is not None: g.set(s.inputs["Normal"], nrm)
    if em: g.set(s.inputs["Emission Color"], c); s.inputs["Emission Strength"].default_value = em
    g.out(s.outputs[0])
def image(file, on="", wear=0.0, em=0.0, rough=.5, alpha=True): return material("img_" + file, _image, file, on, wear, em, rough, alpha)

def _leaf(g, a, b):
    o = g.n("ObjectInfo").outputs["Random"]; at = g.n("Attribute", {"attribute_name": "win"}).outputs[0]
    c = g.mix(at, a, b); c = g.mix(g.m("MULTIPLY", o, .3), c, "#9a8f2e")
    s = bsdf(g, Base_Color=c, Roughness=.45, Specular_IOR_Level=.4); t = g.n("BsdfTranslucent", Color=g.mix(.5, c, "#b7d53a"))
    x = g.n("MixShader"); x.inputs[0].default_value = .42; g.set(x.inputs[1], s.outputs[0]); g.set(x.inputs[2], t.outputs[0]); g.out(x.outputs[0])
def leaf(a="#2f5a1f", b="#6f9a2c"): return material("leaf", _leaf, a, b)
def _bark(g):
    p = g.n("Mapping", Vector=g.pos()); p.inputs["Scale"].default_value = (9, 9, 1.6); n = g.noise(1.6, 7, .7, p.outputs[0])
    s = bsdf(g, Base_Color=g.ramp(n, (.3, "#2b2018"), (.7, "#7d6a55")), Roughness=.9, Normal=g.bump(n, .03)); g.out(s.outputs[0])
def bark(): return material("bark", _bark)
def _wood(g, a, b, plank):
    uv = g.uv(); mp = g.n("Mapping", Vector=uv); mp.inputs["Scale"].default_value = (1.1, 14, 1); n = g.noise(1.5, 7, .65, mp.outputs[0], 1.2)
    k = g.n("TexBrick", {"offset": .37}, Vector=uv, Color1=(0, 0, 0, 1), Color2=(1, 1, 1, 1), Mortar=(0, 0, 0, 1), Scale=1.0, Mortar_Size=.005, Brick_Width=2.6, Row_Height=plank)
    c = g.mix(n, a, b); c = g.mix(g.m("MULTIPLY", k.outputs[0], .35), c, "#3a2415", "MULTIPLY"); c = g.mix(k.outputs[1], c, "#120b07")
    s = bsdf(g, Base_Color=c, Roughness=g.m("ADD", .42, g.m("MULTIPLY", n, .3)), Normal=g.bump(g.m("SUBTRACT", g.m("MULTIPLY", n, .4), k.outputs[1]), .006)); g.out(s.outputs[0])
def wood(a="#6b4326", b="#b98253", plank=.14): return material("wood", _wood, a, b, plank)
def _sand(g):
    p = g.pos(); s = bsdf(g, Base_Color=g.mix(g.noise(.4, 6, .6, p), "#c9ae7d", "#e8d6ab"), Roughness=.95, Normal=g.bump(g.noise(6, 5, .6, p), .05)); g.out(s.outputs[0])
def sand(): return material("sand", _sand)
def _shallow(g, a):
    p = g.pos(); s = bsdf(g, Base_Color=a, Roughness=.12, IOR=1.33, Normal=g.bump(g.noise(.5, 5, .6, p), .3, .5)); g.out(s.outputs[0])
def shallow(a="#1fa7b0"): return material("shallow", _shallow, a)
def _water(g):
    p = g.pos(); mp = g.n("Mapping", Vector=p); mp.inputs["Scale"].default_value = (1, .45, 1)
    h = g.m("ADD", g.noise(.35, 5, .6, mp.outputs[0]), g.m("MULTIPLY", g.noise(1.9, 5, .6, mp.outputs[0]), .4))
    s = bsdf(g, Base_Color="#04363f", Roughness=.06, IOR=1.33, Normal=g.bump(h, .35, .7)); g.out(s.outputs[0])
def water(): return material("water", _water)
def _awning(g, a, b):
    uv = g.uv(); x = g.n("SeparateXYZ", Vector=uv).outputs[0]; f = g.ramp(g.m("FRACT", g.m("MULTIPLY", x, 1.6)), (0, 0.0), (.5, 1.0), mode="CONSTANT")
    s = bsdf(g, Base_Color=grime(g, g.mix(f, a, b), .3, False), Roughness=.8, Normal=g.bump(g.noise(160, 2, .5, uv), .002)); g.out(s.outputs[0])
def awning(a="#e8e2d5", b="#d8432e"): return material("awning", _awning, a, b)
def _roofing(g):
    p = g.pos(); s = bsdf(g, Base_Color=g.mix(g.noise(40, 4, .7, p), "#5d5852", "#9a938a"), Roughness=.95, Normal=g.bump(g.noise(60, 3, .7, p), .02)); g.out(s.outputs[0])
def roofing(): return material("roofing", _roofing)

# ---- Meshes
class Build:
    """Collects simple solids by material. Every face has two maps: `m` in metres, for bricks and tiles, and `uv` for pictures."""
    def __init__(s, name="b"): s.name = name; s.d = {}; s.M = Matrix.Identity(4); s.st = []
    def push(s, x=0, y=0, z=0, rz=0, rx=0, ry=0, sc=1):
        s.st.append(s.M.copy()); s.M = s.M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rx, 4, "X") @ Matrix.Scale(sc, 4); return s
    def pop(s): s.M = s.st.pop()
    def __enter__(s): return s
    def __exit__(s, *a): s.pop()
    def face(s, mat, pts, m=None, uv=None, win=None, group="b"):
        v, f, mu, uu, w = s.d.setdefault((mat.name, group), ([], [], [], [], []))
        i = len(v); v.extend(tuple(s.M @ Vector(p)) for p in pts); f.append(tuple(range(i, i + len(pts))))
        mu.extend(m or [(p[0], p[2]) for p in pts]); uu.extend(uv or [(0, 0)] * len(pts)); w.extend([win or (.018, .030, .040, 0)] * len(pts))
    def box(s, mat, c, size, r=(0, 0, 0), group="b", off=(0, 0), skip=""):
        s.k = (getattr(s, "k", 0) + 1) % 11; e = s.k * .0005          # no two boxes share a plane, or both turn black
        x, y, z = c; a, b, h = size[0] / 2 + e, size[1] / 2 + e, size[2] / 2 + e
        rot = Matrix.Translation((x, y, z)) @ Matrix.Rotation(r[2], 4, "Z") @ Matrix.Rotation(r[1], 4, "Y") @ Matrix.Rotation(r[0], 4, "X")
        P = lambda i, j, k: tuple(rot @ Vector((i * a, j * b, k * h)))
        turned = any(r)
        def q(ps, ax):
            pts = [P(*p) for p in ps]
            L = [(p[0] * a, p[1] * b, p[2] * h) for p in ps] if turned else pts
            m = [((l[1], l[2]) if ax == 0 else (l[0], l[2]) if ax == 1 else (l[0], l[1])) for l in L]
            s.face(mat, pts, [(u + off[0], v + off[1]) for u, v in m], group=group)
        if "f" not in skip: q([(-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)], 1)
        if "k" not in skip: q([(1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1)], 1)
        q([(1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)], 0); q([(-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1)], 0)
        q([(-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)], 2)
        if "b" not in skip: q([(-1, 1, -1), (1, 1, -1), (1, -1, -1), (-1, -1, -1)], 2)
    def pic(s, mat, c, w, h, face="f", tilt=0.0, sink=.012):
        """A picture on a wall that looks to -y (f), or lies on the ground (t)."""
        x, y, z = c; co, si = math.cos(tilt), math.sin(tilt)
        q = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]; q = [(a * co - b * si, a * si + b * co) for a, b in q]
        pts = [(x + a, y - sink, z + b) if face == "f" else (x + a, y + b, z + sink) for a, b in q]
        s.face(mat, pts, [(p[0], p[2]) if face == "f" else (p[0], p[1]) for p in pts], [(0, 0), (1, 0), (1, 1), (0, 1)], group="pic")
    def cyl(s, mat, a, b, r0, r1=None, n=20, caps=True, group="r"):
        a, b = Vector(a), Vector(b); r1 = r0 if r1 is None else r1; d = (b - a); L = d.length; d.normalize()
        u = d.orthogonal().normalized(); v = d.cross(u)
        A = [a + (u * math.cos(t) + v * math.sin(t)) * r0 for t in (2 * math.pi * i / n for i in range(n))]; B = [b + (u * math.cos(t) + v * math.sin(t)) * r1 for t in (2 * math.pi * i / n for i in range(n))]
        for i in range(n):
            j = (i + 1) % n; k0, k1 = i * r0 * 6.283 / n, (i + 1) * r0 * 6.283 / n
            s.face(mat, [A[i], A[j], B[j], B[i]], [(k0, 0), (k1, 0), (k1, L), (k0, L)], group=group)
        if caps:
            s.face(mat, [tuple(p) for p in reversed(A)], [(p[0], p[1]) for p in reversed(A)], group=group)
            if r1 > 1e-4: s.face(mat, [tuple(p) for p in B], [(p[0], p[1]) for p in B], group=group)
    def pipe(s, mat, pts, r, n=10, group="r"):
        for a, b in zip(pts, pts[1:]): s.cyl(mat, a, b, r, n=n, group=group)
    def prism(s, mat, pts, y0, y1, group="b"):
        """An outline in x and z, pulled along y."""
        n = len(pts)
        s.face(mat, [(x, y0, z) for x, z in pts], group=group); s.face(mat, [(x, y1, z) for x, z in reversed(pts)], group=group)
        t = 0
        for i in range(n):
            (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % n]; L = math.hypot(x1 - x0, z1 - z0)
            s.face(mat, [(x1, y0, z1), (x0, y0, z0), (x0, y1, z0), (x1, y1, z1)], [(t + L, y0), (t, y0), (t, y1), (t + L, y1)], group=group); t += L
    def slab(s, mat, pts, z0, z1, group="b"):
        """An outline on the ground, pulled up."""
        n = len(pts)
        s.face(mat, [(x, y, z1) for x, y in pts], [(x, y) for x, y in pts], group=group)
        t = 0
        for i in range(n):
            (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]; L = math.hypot(x1 - x0, y1 - y0)
            s.face(mat, [(x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1)], [(t, z0), (t + L, z0), (t + L, z1), (t, z1)], group=group); t += L
    def done(s, bevel=.012, seg=2, coll=None):
        out = []
        for (mn, group), (v, f, mu, uu, w) in s.d.items():
            me = bpy.data.meshes.new(s.name); me.from_pydata(v, [], f)
            a = me.uv_layers.new(name="uv"); b = me.uv_layers.new(name="m"); c = me.color_attributes.new("win", "FLOAT_COLOR", "CORNER")
            a.data.foreach_set("uv", [q for p in uu for q in p]); b.data.foreach_set("uv", [q for p in mu for q in p]); c.data.foreach_set("color", [q for p in w for q in p])
            o = bpy.data.objects.new(s.name + "_" + mn, me); me.materials.append(bpy.data.materials[mn])
            if group == "r":
                import bmesh
                bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(me); bm.free()
                me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38))
            if group == "cap":
                import bmesh
                bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(me); bm.free()
                q = o.modifiers.new("bevel", "BEVEL"); q.width = .42; q.segments = 6; q.limit_method = "ANGLE"; q.angle_limit = math.radians(40); q.use_clamp_overlap = True; me.shade_smooth()
            if group == "b" and bevel:
                import bmesh
                bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4) if len(v) < 60000 else None; bm.to_mesh(me); bm.free()
                k = o.modifiers.new("bevel", "BEVEL"); k.width = bevel; k.segments = seg; k.limit_method = "ANGLE"; k.angle_limit = math.radians(40); k.use_clamp_overlap = True; k.harden_normals = False
                me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(60))
            (coll or bpy.context.scene.collection).objects.link(o); out.append(o)
        return out

def clone(objs, x, y, z=0, rz=0, sc=1, tilt=0):
    for o in objs:
        k = o.copy(); k.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(tilt, 4, "X") @ Matrix.Scale(sc, 4); bpy.context.scene.collection.objects.link(k)
def prototype(fn, *a, bevel=.01, **k):
    c = bpy.data.collections.new("p"); b = Build("p"); fn(b, *a, **k); return b.done(bevel, coll=c)

# ---- Windows and walls
WARM = [(1.0, .50, .17), (1.0, .56, .24), (.95, .44, .13), (1.0, .64, .34)]
def pane(b, x, y, z, w, h, lit=.12, cool=None, r=rnd):
    q = r.random()
    if cool: c = (*cool, 1.0)
    elif q < lit: c = (*r.choice(WARM), .55 + r.random() * .5)
    elif q < lit + .3: k = .10 + r.random() * .22; c = (k, k * .95, k * .86, 0)
    else: k = .012 + r.random() * .03; c = (k, k * 1.15, k * 1.3, 0)
    b.face(glass(), [(x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h)], win=c, group="flat")
def window(b, x, z, w, h, depth, frame, trim, style="sash", lit=.12, cool=None, r=rnd):
    y = depth; t = .055
    pane(b, x, y, z, w, h, lit, cool, r)
    for sx in (-1, 1): b.box(frame, (x + sx * (w / 2 - t / 2), y - .03, z + h / 2), (t, .09, h))
    for zz in (z + t / 2, z + h - t / 2): b.box(frame, (x, y - .03, zz), (w, .09, t))
    if style == "sash": b.box(frame, (x, y - .02, z + h * .52), (w, .07, .05))
    elif style == "loft":
        n = max(2, round(w / .55)); m = max(2, round(h / .6))
        for i in range(1, n): b.box(frame, (x - w / 2 + w * i / n, y - .015, z + h / 2), (.035, .05, h))
        for j in range(1, m): b.box(frame, (x, y - .015, z + h * j / m), (w, .05, .035))
    elif style == "two": b.box(frame, (x + w * .16, y - .02, z + h / 2), (.05, .07, h))
    if trim:
        b.box(trim, (x, -.05, z - .05), (w + .22, .2 + depth, .1)); b.box(trim, (x, -.02, z + h + .11), (w + .26, .1, .22))
def wall(b, width, floors, o, blank=False, r=rnd):
    """One side of a building, looking to -y, from x = -width/2 to width/2."""
    W, T = o["wall"], o.get("trim"); gh, fh = o.get("gh", 4.2), o.get("fh", 3.3); H = gh + fh * floors; dp = o.get("deep", .22); th = .4
    if blank:
        b.box(W, (0, th / 2, H / 2), (width, th, H)); return H
    n = max(1, round(width / o.get("bay", 2.7))); bw = width / n; ww, wh = bw * o.get("ww", .55), fh * o.get("wh", .58); sill = fh * o.get("sill", .24)
    z0 = 0 if o.get("noshop") else gh
    fl = range(-1 if o.get("noshop") else 0, floors)
    for f in fl:
        z = gh + f * fh if f >= 0 else gh - fh
        if f == -1 and gh > fh: b.box(W, (0, th / 2, (gh - fh) / 2), (width, th, gh - fh))
        b.box(W, (0, th / 2, z + sill / 2), (width, th, sill)); b.box(W, (0, th / 2, z + (sill + wh + fh) / 2), (width, th, fh - sill - wh))
        for i in range(n + 1):
            x = -width / 2 + i * bw; a = (bw - ww) / 2; x0 = max(-width / 2, x - a); x1 = min(width / 2, x + a)
            b.box(W, ((x0 + x1) / 2, th / 2, z + sill + wh / 2), (x1 - x0, th, wh))
        for i in range(n):
            x = -width / 2 + (i + .5) * bw
            window(b, x, z + sill, ww, wh, dp, o["frame"], T, o.get("win", "sash"), o.get("lit", .12), r=r)
            if r.random() < o.get("ac", .1) and f >= 0:
                with b.push(x, -.05, z + sill - .02): ac(b)
        if o.get("band") and f >= 0: b.box(T or W, (0, -.03, z), (width + .06, .16, .2))
    return H
def ac(b):
    m = plain("#d9d6cf", .5); b.box(m, (0, -.16, -.34), (.78, .34, .52)); b.cyl(plain("#2a2a2c", .6), (-.12, -.335, -.34), (-.12, -.345, -.34), .19, n=20)
    for i in range(5): b.box(m, (-.12, -.348, -.48 + i * .07), (.4, .01, .012))
    for x in (-.3, .3): b.box(steel(), (x, -.15, -.64), (.04, .36, .04))
def shop(b, width, gh, o, name=None, neon=None, lit=1.0, r=rnd):
    """The street floor: big windows with light inside, a door, a sign and an awning."""
    F, W = o["frame"], o["wall"]; n = max(2, round(width / 3.2)); bw = width / n; door = o.get("door", n // 2); base = .55
    b.box(W, (0, .2, gh - .5), (width, .4, 1.0)); top = gh - 1.0
    for i in range(n + 1):
        x = -width / 2 + i * bw; x = max(-width / 2 + .16, min(width / 2 - .16, x)); b.box(o.get("pier", W), (x, .17, top / 2), (.42, .46, top))
    for i in range(n):
        x = -width / 2 + (i + .5) * bw; w = bw - .42
        if i == door: doorway(b, x, w, top, F, o.get("doorc", F))
        elif i in o.get("shut", {}): shutter(b, x, w, top, o["shut"][i])
        else:
            b.box(o.get("pier", W), (x, .2, base / 2), (w, .36, base)); interior(b, x, base, w, top - base, lit, r); window(b, x, base, w, top - base, .2, F, None, "two", 0, r=r) if False else frame_only(b, x, base, w, top - base, .16, F)
    b.box(F, (0, -.05, gh - .48), (width - .3, .14, .78))
    if o.get("trim"): b.box(o["trim"], (0, -.06, gh + .02), (width + .12, .34, .18))
def frame_only(b, x, z, w, h, y, F):
    t = .07
    for sx in (-1, 1): b.box(F, (x + sx * (w / 2 - t / 2), y, z + h / 2), (t, .1, h))
    for zz in (z + t / 2, z + h - t / 2, z + h * .76): b.box(F, (x, y, zz), (w, .1, t))
    g = clear(); b.face(g, [(x - w / 2, y + .02, z), (x + w / 2, y + .02, z), (x + w / 2, y + .02, z + h), (x - w / 2, y + .02, z + h)], group="flat")
def _clear(g):
    a = g.n("BsdfTransparent"); s = g.n("BsdfGlossy", Roughness=.02); f = g.n("Fresnel", IOR=1.6).outputs[0]; x = g.n("MixShader"); g.set(x.inputs[0], g.m("MULTIPLY", f, 1.3)); g.set(x.inputs[1], a.outputs[0]); g.set(x.inputs[2], s.outputs[0]); g.out(x.outputs[0])
def clear(): return material("clear", _clear)
def interior(b, x, z, w, h, lit, r=rnd):
    """A shallow lit room behind a shop window, with shelves and boxes."""
    c = r.choice(["#e9c9a0", "#d9d2c2", "#c7a27e", "#b9c4c4"]); D = 1.6
    b.box(plain(c, .8), (x, .3 + D, z + h / 2), (w, .05, h)); b.box(plain("#8a6a4a", .6), (x, .3 + D / 2, z - .02), (w, D, .04))
    for sx in (-1, 1): b.box(plain(c, .8), (x + sx * w / 2, .3 + D / 2, z + h / 2), (.04, D, h))
    b.box(light("#ffc98a", 9 * lit), (x, .3 + D * .5, z + h - .06), (w * .8, .22, .04))
    for k in range(3):
        zz = z + .45 + k * .62
        if zz > z + h - .5: break
        b.box(wood(), (x, .3 + D - .2, zz), (w * .92, .32, .04))
        q = -w * .42
        while q < w * .42:
            s = .1 + r.random() * .22; hh = .14 + r.random() * .3
            if r.random() < .82: b.box(plain(r.choice(["#e2542f", "#f2c23c", "#1c8f96", "#efe7d8", "#29364d", "#c43f74", "#6aa04a"]), .45), (x + q + s / 2, .3 + D - .2, zz + .02 + hh / 2), (s * .86, .2, hh))
            q += s + .03
def doorway(b, x, w, top, F, D):
    b.box(D, (x, .42, 1.12), (min(w, 1.25), .06, 2.24)); b.box(plain("#ffd9a0", .3, em=2.2), (x, .385, 1.35), (min(w, 1.25) * .62, .01, 1.25)); b.box(F, (x, .4, top - (top - 2.3) / 2), (w, .1, top - 2.3))
    b.cyl(steel("#d8b060"), (x + min(w, 1.25) * .38, .36, .95), (x + min(w, 1.25) * .38, .36, 1.35), .018, n=8)
    if w > 1.35:
        for sx in (-1, 1): b.box(F, (x + sx * (w / 2 + .625) / 2, .4, 1.12), (w / 2 - .625, .1, 2.24))
    b.box(concrete(), (x, .1, .05), (w, .7, .1))
def shutter(b, x, w, top, art):
    """A roller shutter that is down, with a piece on it."""
    M = metal("#8d9296", .42, .3); n = int(top / .11)
    for i in range(n): b.box(M, (x, .16, .06 + i * top / n), (w, .05, top / n * .8))
    b.box(M, (x, .2, top / 2), (w, .03, top)); b.box(metal("#54585c", .4, .2), (x, .05, top - .12), (w + .1, .34, .3))
    if art: b.pic(image(art, "", .35, rough=.45), (x, .13, top * .47), w * 1.02, top * .9, sink=0)
def awn(b, x, z, w, col, out=1.25):
    m = awning(*col); a = .42; L = out / math.cos(a)
    b.box(m, (x, -out / 2 - .05, z - math.tan(a) * out / 2), (w, L, .03), (a, 0, 0)); b.box(m, (x, -out - .05, z - math.tan(a) * out - .12), (w, .02, .24))
    for sx in (-1, 1): b.cyl(steel(), (x + sx * (w / 2 - .06), -.05, z - .75), (x + sx * (w / 2 - .06), -out - .03, z - math.tan(a) * out), .016, n=8)
def fire_escape(b, x, z0, fh, n, w=3.0):
    M = metal("#1d1f22", .5, .4); D = 1.05
    for i in range(n):
        z = z0 + i * fh + .15
        for k in range(9): b.box(M, (x, -.12 - k * D / 8.4, z), (w, .055, .03))
        for sx in (-1, 1): b.box(M, (x + sx * w / 2, -D / 2, z), (.05, D, .07))
        for h in (.5, 1.0):
            b.box(M, (x, -D, z + h), (w, .035, .035))
            for sx in (-1, 1): b.box(M, (x + sx * w / 2, -D / 2, z + h), (.035, D, .035))
        for k in range(16): b.box(M, (x - w / 2 + k * w / 15, -D, z + .5), (.018, .018, 1.0))
        if i < n - 1:
            for sy in (-.32, -.75):
                a = Vector((x - w * .36, sy, z)); c = Vector((x + w * .36, sy, z + fh)); b.cyl(M, a, c, .028, n=6)
            for k in range(1, 12): q = k / 12; b.box(M, (x - w * .36 + w * .72 * q, -.535, z + fh * q), (.2, .43, .025))
def cornice(b, w, d, H, m):
    for (h, e) in ((.16, .10), (.22, .26), (.12, .40)):
        b.box(m, (0, d / 2, H + h / 2), (w + e * 2, d + e * 2, h)); H += h
    return H
def roof(b, w, d, H, r=rnd, tank=False, junk=1.0):
    b.box(roofing(), (0, d / 2, H + .02), (w - .3, d - .3, .04))
    for (x, y, a, c) in ((0, .12, w, .24), (0, d - .12, w, .24)): b.box(concrete("#b1a99d"), (x, y, H + .4), (a, c, .8))
    for sx in (-1, 1): b.box(concrete("#b1a99d"), (sx * (w / 2 - .12), d / 2, H + .4), (.24, d, .8))
    if tank: water_tank(b, w * .22, d * .55, H)
    for i in range(int(3 * junk)):
        x, y = (r.random() - .5) * (w - 3), 1.5 + r.random() * max(.5, d - 3)
        if tank and abs(x - w * .22) < 2.6: continue
        k = r.random()
        if k < .5:
            b.box(plain("#c9c7c1", .5), (x, y, H + .6), (1.5, 1.1, 1.0)); b.cyl(plain("#26272a", .5), (x, y, H + 1.1), (x, y, H + 1.16), .42, n=24)
        elif k < .8: b.cyl(steel(), (x, y, H), (x, y, H + 1.1), .16, n=14); b.cyl(steel(), (x, y, H + 1.1), (x, y, H + 1.35), .3, .05, n=14)
        else: b.pipe(steel(), [(x, y, H), (x, y, H + 3.6)], .025); [b.box(steel(), (x, y, H + 2.4 + j * .35), (1.2 - j * .25, .02, .02)) for j in range(4)]
def water_tank(b, x, y, z):
    M = metal("#2a2422", .6, .5)
    for sx in (-1, 1):
        for sy in (-1, 1): b.box(M, (x + sx * .9, y + sy * .9, z + 1.3), (.12, .12, 2.6))
    b.box(M, (x, y, z + 2.62), (2.3, 2.3, .12)); b.cyl(wood("#4a3020", "#8a6240", .16), (x, y, z + 2.7), (x, y, z + 5.1), 1.25, 1.2, n=36)
    for h in (2.95, 3.5, 4.1, 4.75): b.cyl(steel("#55504a"), (x, y, z + h), (x, y, z + h + .05), 1.265, n=36)
    b.cyl(metal("#3c4146", .5, .2), (x, y, z + 5.1), (x, y, z + 6.0), 1.42, .05, n=36)
STYLES = {
    "red": lambda: dict(wall=brick(), trim=concrete("#cdbfa8"), frame=metal("#20262b", .4, .1), win="sash", band=True, ac=.18),
    "loft": lambda: dict(wall=brick("#8a4a34", "#6a3528", "#a89a88"), trim=concrete("#b9b0a2"), frame=metal("#1b1d20", .45, .15), win="loft", ww=.74, wh=.68, sill=.16, bay=3.4, ac=.04),
    "cream": lambda: dict(wall=plaster("#dcc9a4"), trim=concrete("#efe6d4"), frame=plain("#f1ece0", .45), win="two", ww=.5, wh=.6, band=True, ac=.2),
    "teal": lambda: dict(wall=plaster("#3f8f8c"), trim=concrete("#e4dccb"), frame=plain("#f1ece0", .45), win="sash", ww=.48, wh=.6, band=True, ac=.15),
    "rose": lambda: dict(wall=plaster("#c9735a"), trim=concrete("#efe0cc"), frame=plain("#23343a", .45), win="two", ww=.5, wh=.6, band=True, ac=.15),
    "pale": lambda: dict(wall=brick("#cbb694", "#b39b78", "#d8cdb9"), trim=concrete("#e6dcc8"), frame=metal("#2c4a4a", .4, .1), win="sash", ww=.52, wh=.62, band=True, ac=.12),
    "glass": lambda: dict(wall=metal("#30363d", .3, 0.0), trim=None, frame=metal("#22272c", .3, 0.0), win="two", ww=.94, wh=.8, sill=.12, bay=2.0, deep=.08, ac=0, lit=.22),
    "white": lambda: dict(wall=plaster("#e9e6df", .35), trim=None, frame=metal("#1d2226", .35, 0.0), win="two", ww=.7, wh=.66, bay=3.2, ac=0, deep=.3),
}
def building(name, x, y, rz, w, d, floors, style, shops=True, blank="", tank=False, escape=None, awns=None, bevel=.012, seed=1, over=None, flat=False):
    """A whole building. `blank` names the sides with no windows: f front, r right, l left. Its front looks to -y before the turn."""
    r = random.Random(seed); o = STYLES[style]()
    o.update(over or {}); b = Build(name); b.push(x, y, 0, rz)
    gh, fh = o.get("gh", 4.2), o.get("fh", 3.3); H = gh + fh * floors
    if not shops: o["noshop"] = True
    with b.push(0, 0, 0): wall(b, w, floors, o, "f" in blank, r)
    if shops and "f" not in blank: shop(b, w, gh, o, r=r)
    oo = dict(o); oo["noshop"] = True
    with b.push(w / 2, d / 2, 0, math.pi / 2): wall(b, d, floors, oo, "r" in blank, r)
    with b.push(-w / 2, d / 2, 0, -math.pi / 2): wall(b, d, floors, oo, "l" in blank, r)
    if not flat:
        with b.push(0, d, 0, math.pi): wall(b, w, floors, oo, True, r)
    b.box(plain("#151210", .9), (0, d / 2, H / 2 - .1), (w - 1.1, d - 1.1, H - .4) if not shops else (w - 1.1, d - 4.6, H - .4)) if shops else b.box(plain("#151210", .9), (0, d / 2, H / 2 - .1), (w - 1.1, d - 1.1, H - .4))
    if shops: b.box(plain("#151210", .9), (0, d / 2, gh + (H - gh) / 2), (w - 1.1, d - 1.1, H - gh - .4))
    top = cornice(b, w, d, H, o["trim"]) if o.get("trim") else H
    roof(b, w, d, top, r, tank)
    if escape is not None: fire_escape(b, escape, gh, fh, floors)
    for a in awns or []: awn(b, a[0], gh - .85, a[1], a[2])
    # A drain pipe at the corner
    b.pipe(metal("#4a4d50", .5, .3), [(w / 2 - .22, -.09, .2), (w / 2 - .22, -.09, H)], .055)
    return b, H
def tower(name, x, y, rz, w, d, H, seed=3, tint=(.02, .04, .055), lit=.18, step=3.4):
    """A glass office tower for the skyline."""
    r = random.Random(seed); b = Build(name); b.push(x, y, 0, rz); F = metal("#3b434b", .3, 0.0); n = int(H / step)
    for (ww, M) in ((w, (0, 0, 0)), (d, (w / 2, d / 2, math.pi / 2)), (d, (-w / 2, d / 2, -math.pi / 2))):
        with b.push(M[0], M[1], 0, M[2]):
            k = max(2, round(ww / 1.7))
            for f in range(n):
                for i in range(k):
                    c = (*r.choice(WARM), .5 + r.random() * .5) if r.random() < lit else tuple(t * (.6 + r.random()) for t in tint) + (0,)
                    x0 = -ww / 2 + i * ww / k; x1 = x0 + ww / k; z0 = f * step
                    b.face(glass(), [(x0, 0, z0 + .5), (x1, 0, z0 + .5), (x1, 0, z0 + step), (x0, 0, z0 + step)], win=c, group="flat")
                b.box(F, (0, 0, f * step + .25), (ww, .14, .5), skip="k", group="far")
            for i in range(k + 1): b.box(F, (-ww / 2 + i * ww / k, -.05, H / 2), (.07, .16, H), skip="k", group="far")
    b.box(F, (0, d / 2, H + .3), (w + .1, d + .1, 1.0), group="far"); b.box(F, (0, d / 2, H + 2), (w * .5, d * .5, 3), group="far"); b.cyl(steel(), (0, d / 2, H + 3), (0, d / 2, H + 13), .12, .03, n=8)
    return b

# ---- Things in the street
def lamp_post(b):
    M = metal("#1c2226", .4, .15); b.cyl(M, (0, 0, 0), (0, 0, .5), .13, .1, n=20); b.cyl(M, (0, 0, .5), (0, 0, 5.2), .06, .045, n=16)
    b.pipe(M, [(0, 0, 5.2), (0, -.35, 5.55), (0, -1.1, 5.62)], .035); b.box(M, (0, -1.35, 5.62), (.26, .7, .09)); b.box(light("#ffd9a0", 14), (0, -1.38, 5.57), (.18, .52, .02))
def bench(b):
    for x in (-.75, .75): b.box(metal("#1c1f22", .4, .2), (x, 0, .22), (.07, .5, .44)); b.box(metal("#1c1f22", .4, .2), (x, .24, .62), (.07, .07, .5), (-.15, 0, 0))
    for k in range(4): b.box(wood(), (0, -.19 + k * .125, .46), (1.9, .1, .045))
    for k in range(3): b.box(wood(), (0, .245 + k * .02, .6 + k * .13), (1.9, .04, .1), (-.15, 0, 0))
def bin_(b):
    b.cyl(metal("#24464a", .45, .4), (0, 0, .05), (0, 0, .85), .27, .29, n=24); b.cyl(metal("#1a1d1f", .4, .2), (0, 0, .85), (0, 0, .92), .31, n=24)
def cone(b):
    b.box(plain("#22201f", .7), (0, 0, .02), (.4, .4, .04)); b.cyl(plain("#ff5a1c", .45), (0, 0, .04), (0, 0, .72), .15, .035, n=24); b.cyl(plain("#f2f2f0", .35), (0, 0, .3), (0, 0, .46), .112, .076, n=24)
def bollard(b):
    b.cyl(metal("#2a2f33", .4, .3), (0, 0, 0), (0, 0, .9), .08, n=18); b.cyl(plain("#ffc21f", .4), (0, 0, .68), (0, 0, .78), .084, n=18); b.cyl(metal("#2a2f33", .4, .3), (0, 0, .9), (0, 0, .95), .09, .05, n=18)
def planter(b, w=1.8, d=.7, seed=1):
    b.box(concrete("#c9c2b6"), (0, 0, .28), (w, d, .56)); b.box(plain("#2a1d13", .95), (0, 0, .555), (w - .14, d - .14, .03)); shrub(b, w, d, .57, seed)
def shrub(b, w, d, z, seed, n=900):
    r = random.Random(seed); L = leaf("#2d5a24", "#7fa638")
    for i in range(n):
        x, y = (r.random() - .5) * w * .95, (r.random() - .5) * d * .95; h = .42 * (1 - (abs(x) / (w * .55)) ** 3) * (.55 + r.random() * .6); one_leaf(b, L, (x, y, z + r.random() * h), .055 + r.random() * .05, r)
    for i in range(26): x, y = (r.random() - .5) * w * .9, (r.random() - .5) * d * .9; b.cyl(plain(r.choice(["#ffcf3f", "#ff5c8a", "#ffffff"]), .5), (x, y, z + .4), (x, y, z + .42), .045, .05, n=7)
leaf_share = 1; _few = random.Random(9)             # a light model for the game keeps few leaves, and makes them larger
def one_leaf(b, L, p, s, r):
    if leaf_share < 1:
        if _few.random() > leaf_share: return
        s *= leaf_share ** -.42
    a, c, t = r.random() * 6.283, (r.random() - .3) * 1.7, r.random() * 6.283
    R = Matrix.Rotation(a, 3, "Z") @ Matrix.Rotation(c, 3, "X") @ Matrix.Rotation(t * .2, 3, "Y"); P = Vector(p); k = r.random()
    q = [P + R @ Vector(v) * s for v in ((0, 0, 0), (.42, .5, .12), (0, 1.25, 0), (-.42, .5, .12))]; b.face(L, q, win=(k, k, k, 1), group="flat")
def tree(b, h=6.5, seed=1, n=11000, spread=2.3, col=("#2f5a1f", "#7d9f2e")):
    r = random.Random(seed); B = bark(); tips = []
    def grow(p, d, L, rad, k):
        q = p + d * L; b.cyl(B, p, q, rad, rad * .72, n=max(6, 14 - k * 2), caps=False, group="r")
        if k >= 5: tips.append(q); return
        if k >= 3: tips.append(p.lerp(q, .6))
        for i in range(2 if k else 4):
            v = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(.25, .5))).normalized(); e = (d * (1.0 if k else .7) + v * .85).normalized(); e.z = max(e.z, -.12); grow(q, e.normalized(), L * (.66 + r.random() * .22) * (1 if k else .62), rad * .64, k + 1)
    grow(Vector((0, 0, 0)), Vector((.03, .02, 1)).normalized(), h * .36, .15, 0); L = leaf(*col); per = n // len(tips)
    for t in tips:
        for i in range(per):
            v = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, .75))) * .33 * spread / 2.3; one_leaf(b, L, t + v, .075 + r.random() * .06, r)
def grate(b): b.box(metal("#24211f", .6, .6), (0, 0, .01), (1.5, 1.5, .03)); b.box(plain("#2a1d13", .95), (0, 0, .02), (.6, .6, .03))
def scooter(b, col="#17c3b2"):
    M = plain("#16181b", .35, coat=.4); C = plain(col, .3, coat=.8)
    for y in (-.45, .48): b.cyl(plain("#0f0f10", .8), (-.035, y, .12), (.035, y, .12), .12, n=28); b.cyl(steel(), (-.038, y, .12), (.038, y, .12), .05, n=18)
    b.box(M, (0, 0, .17), (.16, .78, .07)); b.box(plain("#2d2d2f", .9), (0, .02, .208), (.13, .6, .008)); b.cyl(C, (0, -.42, .2), (0, -.3, 1.12), .026, n=14); b.cyl(M, (-.24, -.3, 1.12), (.24, -.3, 1.12), .018, n=12); b.box(light("#ffffff", 6), (0, -.375, 1.0), (.05, .02, .04))
def strings(b, a, c, n=16, sag=.7, col="#ffcf8a", power=26):
    a, c = Vector(a), Vector(c); pts = []
    for i in range(n * 2 + 1): t = i / (n * 2); p = a.lerp(c, t); p.z -= sag * 4 * t * (1 - t); pts.append(p)
    b.pipe(plain("#151515", .6), pts, .01, n=5)
    for i in range(1, n * 2, 2): p = pts[i]; b.cyl(plain("#1b1b1b", .5), p, p - Vector((0, 0, .05)), .016, n=8); b.cyl(light(col, power), p - Vector((0, 0, .05)), p - Vector((0, 0, .12)), .022, .034, n=10); b.cyl(light(col, power), p - Vector((0, 0, .12)), p - Vector((0, 0, .15)), .034, .012, n=10)
def container(b, col, label=None, L=6.0, w=2.4, h=2.55):
    M = metal(col, .42, .55)
    for x in (-L / 2 + .06, L / 2 - .06):
        for y in (.06, w - .06): b.box(M, (x, y, h / 2), (.14, .14, h))
    for z in (.08, h - .06):
        for y in (.06, w - .06): b.box(M, (0, y, z), (L, .12, .16))
        for x in (-L / 2 + .06, L / 2 - .06): b.box(M, (x, w / 2, z), (.12, w, .16))
    n = int(L / .28)
    for y in (.08, w - .08):
        for i in range(n):
            x = -L / 2 + .16 + i * (L - .32) / n + .07; b.box(M, (x, y - (.02 if y < 1 else -.02), h / 2), (.13, .05, h - .24)); 
        b.box(M, (0, y + (.03 if y < 1 else -.03), h / 2), (L - .1, .03, h - .1))
    m = int(w / .28)
    for i in range(m): b.box(M, (L / 2 - .05, .16 + i * (w - .32) / m + .07, h / 2), (.05, .13, h - .24)); b.box(M, (-L / 2 + .05, .16 + i * (w - .32) / m + .07, h / 2), (.05, .13, h - .24))
    b.box(M, (0, w / 2, h - .05), (L - .1, w - .1, .05))
def crossing(b, x, y, w, L, rz=0, n=8):
    P = paint()
    with b.push(x, y, 0, rz):
        for i in range(n): b.pic(P, (-w / 2 + (i + .5) * w / n, 0, 0), w / n * .55, L, "t", sink=.006)
def _paint(g, col, worn):
    p = g.pos(); a = g.ramp(g.m("ADD", g.m("MULTIPLY", g.noise(9, 7, .75, p), .7), g.m("MULTIPLY", g.noise(80, 2, .6, p), .3)), (worn, 0.0), (worn + .08, 1.0))
    s = bsdf(g, Base_Color=g.mix(g.m("MULTIPLY", g.noise(2, 5, .6, p), .45), col, "#8f8a82"), Roughness=.6, Alpha=a, Normal=g.bump(g.noise(130, 2, .6, p), .003)); g.out(s.outputs[0])
def paint(col="#e9e6dc", worn=.36): return material("paint", _paint, col, worn)

# ---- Sky, camera, picture
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _m.clear()
def sky(elev=14, rot=118, clouds=.5, strength=.16, sun=3.2, warm="#ffb066", dust=2.0, night=0.0):
    s = bpy.context.scene; w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; g = Nodes(w.node_tree)
    k = g.n("TexSky", {"sky_type": "MULTIPLE_SCATTERING", "sun_disc": False, "sun_elevation": math.radians(elev), "sun_rotation": math.radians(rot), "aerosol_density": dust, "altitude": 30}).outputs[0]
    v = g.n("TexCoord").outputs["Generated"]; sp = g.n("SeparateXYZ", Vector=v); z = g.m("MAXIMUM", sp.outputs[2], .0)
    d = g.m("ADD", z, .16); c = g.n("CombineXYZ"); g.set(c.inputs[0], g.m("DIVIDE", sp.outputs[0], d)); g.set(c.inputs[1], g.m("DIVIDE", sp.outputs[1], d))
    n = g.noise(.75, 9, .56, c.outputs[0], .35); off = g.n("VectorMath", {"operation": "ADD"}); g.set(off.inputs[0], c.outputs[0]); a = math.radians(rot); off.inputs[1].default_value = (math.sin(a) * .16, math.cos(a) * .16, 0)
    n2 = g.noise(.75, 6, .56, off.outputs[0], .35); den = g.ramp(n, (.60 - clouds * .16, 0.0), (.74 - clouds * .1, 1.0)); lit = g.m("SUBTRACT", n, n2); lit = g.m("ADD", .5, g.m("MULTIPLY", lit, 5.0))
    cc = g.mix(g.ramp(lit, (.25, 0.0), (.8, 1.0)), (.42, .42, .55, 1), (1.45, 1.12, .86, 1)); cc = g.mix(night, cc, (.10, .10, .2, 1))
    sc = g.mix(1.0, k, (strength,) * 3 + (1,), "MULTIPLY"); fade = g.ramp(z, (.0, 0.0), (.12, 1.0)); m = g.mix(g.m("MULTIPLY", g.m("MULTIPLY", den, fade), .88), sc, cc)
    haze = g.ramp(z, (0.0, .8), (.16, 0.0)); m = g.mix(haze, m, FOG["color"] + (1,))
    b = g.n("Background", Color=m, Strength=1.0); o = g.nt.nodes.new("ShaderNodeOutputWorld"); g.nt.links.new(b.outputs[0], o.inputs[0])
    l = bpy.data.lights.new("sun", "SUN"); l.energy = sun; l.color = rgb(warm)[:3]; l.angle = math.radians(.8); q = bpy.data.objects.new("sun", l); s.collection.objects.link(q)
    e, r = math.radians(elev), math.radians(rot); dirn = Vector((math.sin(r) * math.cos(e), math.cos(r) * math.cos(e), math.sin(e))); q.rotation_euler = dirn.to_track_quat("Z", "Y").to_euler()
def spot(p, size, col, power, look=None):
    l = bpy.data.lights.new("a", "AREA"); l.energy = power; l.color = rgb(col)[:3]; l.size = size; o = bpy.data.objects.new("a", l); o.location = p
    o.rotation_euler = (Vector(p) - Vector(look or (p[0], p[1], p[2] - 1))).to_track_quat("Z", "Y").to_euler(); bpy.context.scene.collection.objects.link(o)
def camera(frm, to, fov=50, shift=(0, 0), focus=None, f=4.0, clip=2000):
    """fov is the vertical one. shift is in shares of the picture: the middle of the view moves by that much."""
    s = bpy.context.scene; c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); s.collection.objects.link(o); s.camera = o
    o.location = frm; o.rotation_euler = (Vector(frm) - Vector(to)).to_track_quat("Z", "Y").to_euler(); W, H = s.render.resolution_x, s.render.resolution_y
    c.sensor_fit = "VERTICAL"; c.angle_y = math.radians(fov); big = 1.0; c.clip_end = clip
    c.shift_x = -shift[0] * W / H; c.shift_y = -shift[1]
    if focus: c.dof.use_dof = True; c.dof.focus_distance = (Vector(frm) - Vector(focus)).length; c.dof.aperture_fstop = f
    return o
def size(w, h, q=1.0): s = bpy.context.scene; s.render.resolution_x = round(w * q); s.render.resolution_y = round(h * q); s.render.resolution_percentage = 100
def shoot(path, spp=48, exposure=0.0, look="AgX - Medium High Contrast", clear=False):
    import time
    s = bpy.context.scene; s.render.engine = "CYCLES"; c = s.cycles; c.device = "CPU"; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_prefilter = "ACCURATE"
    c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transparent_max_bounces = 12; c.transmission_bounces = 3; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 6; c.use_light_tree = True
    s.render.use_persistent_data = True; s.render.film_transparent = clear
    s.view_settings.view_transform = VIEW
    try: s.view_settings.look = look
    except Exception as e: print(e)
    s.view_settings.exposure = exposure; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA" if clear else "RGB"; s.render.filepath = path
    t = time.time(); bpy.ops.render.render(write_still=True); print("shot", path, round(time.time() - t, 1), "s")
def mark(p):
    from bpy_extras.object_utils import world_to_camera_view as f
    bpy.context.view_layer.update(); v = f(bpy.context.scene, bpy.context.scene.camera, Vector(p)); return [v.x, 1 - v.y]
