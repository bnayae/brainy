"""The rock stage in the city as a light model for a phone: built from the design's kit, after the approved drawing (design/2026-12-30-painted), with its light painted on beforehand.

python stage.py shot NAME [SAMPLES]        a picture of it, to look at while building: play, wide or show
python stage.py mesh                       builds it and writes the visible faces to work/stage.npz, and what Blender needs to work/stage.blend
python stage.py bake MAP LIGHT SIZE SPP    paints one map (near, ground) in one light (house, left, right, back), or its shade alone, for the drawing
python stage.py sky                        the city around the stage after sunset, as one wide picture
The squares of light, the rays, the tubes behind the drums, the sparks and the people aren't here: they move, so the game makes them.
In metres: x goes right, y away from us and z up. The ground is 0, the front edge of the stage is y = 0, and its top is 1.
"""
import sys, os, math, random, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get("STAGE_WORK", HERE + "/work"); CITY = os.environ.get("CITY", HERE + "/../../../design/2026-12-29-first-screens/city")
sys.path.insert(0, CITY); os.makedirs(WORK, exist_ok=True)
import bpy
import kit as K
from kit import *

_out = K.Nodes.out
K.Nodes.out = lambda s, sh, fog=True: _out(s, sh, False)
TAU = 6.283185
VIOLET, TEAL, PINK, AMBER = "#8b2cff", "#19d3e0", "#ff3d8b", "#ffb347"
TOP, WIDE, DEEP = 1.0, 14, 11        # the squares: 14 across and 11 deep, and the band stands behind them
# The lamps on the bridges, for the game too (yard/set.ts): the ones over the band look down at the squares, the ones behind over the drums.
FRONT = [(x, 11.2, 8.15) for x in (-6.3, -4.2, -2.1, 0.0, 2.1, 4.2, 6.3)]
BACK = [(x, 15.4, 8.15) for x in (-5.6, -2.8, 2.8, 5.6)]
SIDES = [(s * 7.8, -.75, z) for s in (-1, 1) for z in (5.0, 6.6)]
EYES = [(x, y, z) for x in (-9, 0, 9) for (y, z) in ((-21, 15), (-14, 9), (-17, 12), (-9, 2.2), (-13, 4))]

# ---- Materials
def black(): return plain("#24262e", .42, coat=.2)
def soft(): return metal("#343843", .5, .12)
def chrome(): return plain("#cfd3da", .16, 1.0)
def brass(): return plain("#d9a13a", .2, 1.0)
def _cab(g, col):
    """The cloth in front of a speaker: a fine weave with a shine."""
    uv = g.uv(); w = g.n("TexChecker", Vector=uv, Scale=70.0).outputs[1]; p = g.pos()
    c = g.mix(w, rgb(col), "#050506"); c = g.mix(g.m("MULTIPLY", g.noise(2.2, 4, .6, p), .35), c, "#3b3d46")
    g.out(bsdf(g, Base_Color=c, Roughness=.7, Normal=g.bump(w, .002)).outputs[0])
def cloth(col="#2a2c35"): return material("cab", _cab, col)
def _mesh(g):
    uv = g.uv(); v = g.n("TexVoronoi", {"feature": "F1"}, Vector=uv, Scale=24.0, Randomness=0.0).outputs[0]; f = g.ramp(v, (.30, 0.0), (.38, 1.0))
    g.out(bsdf(g, Base_Color=g.mix(f, "#050506", "#4b4f5a"), Roughness=.4, Metallic=.5, Normal=g.bump(f, .004)).outputs[0])
def grille(): return material("grille", _mesh)
def _deck(g):
    """Stage boards: dark, worn by shoes, with a shine that takes the light of the lamps."""
    uv = g.uv(); p = g.pos()
    k = g.n("TexBrick", {"offset": .5}, Vector=uv, Color1=rgb("#4a4652"), Color2=rgb("#3b3843"), Mortar=rgb("#0d0c10"), Scale=1.0, Mortar_Size=.012, Mortar_Smooth=.1, Brick_Width=2.4, Row_Height=1.2)
    grain = g.n("Mapping", Vector=p); grain.inputs["Scale"].default_value = (1.2, 22, 1); n = g.noise(1.6, 6, .65, grain.outputs[0], .3)
    c = g.mix(g.m("MULTIPLY", n, .55), k.outputs[0], "#211e29"); wear = g.ramp(g.noise(.55, 6, .68, p), (.45, 0.0), (.72, 1.0)); c = g.mix(g.m("MULTIPLY", wear, .45), c, "#7b7386")
    sc = g.n("Mapping", Vector=p); sc.inputs["Scale"].default_value = (.7, 5, 1); sc.inputs["Rotation"].default_value = (0, 0, .7); s1 = g.ramp(g.noise(7, 2, .5, sc.outputs[0]), (.70, 0.0), (.73, 1.0)); c = g.mix(g.m("MULTIPLY", s1, .4), c, "#a79fb2")
    r = g.m("ADD", .30, g.m("MULTIPLY", wear, .3)); g.out(bsdf(g, Base_Color=c, Roughness=r, Normal=g.bump(g.m("SUBTRACT", g.m("MULTIPLY", n, .3), k.outputs[1]), .006)).outputs[0])
def deck(): return material("deck", _deck)
def _burst(g, a, b, c):
    """A guitar body: bright in the middle and dark at the edge."""
    uv = g.uv(); l = g.n("VectorMath", {"operation": "LENGTH"}); g.set(l.inputs[0], uv); d = l.outputs["Value"]
    g.out(bsdf(g, Base_Color=g.ramp(d, (.05, a), (.19, b), (.30, c)), Roughness=.14, Coat_Weight=.9, Coat_Roughness=.05).outputs[0])
def burst(a, b, c): return material("burst", _burst, a, b, c)
def tape(col): return plain(col, .7)
def lamp(col, p): return material("bulb", K._plain, col, .5, 0.0, 0.0, p, 0.0, .5)

# ---- Parts
def truss(b, a, c, s=.42, step=.6, M=None):
    """A lattice of pipes between two points, square in section."""
    M = M or plain("#aab0ba", .3, .9); a, c = Vector(a), Vector(c); d = c - a; L = d.length; d.normalize(); u = Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0)); v = d.cross(u).normalized(); u = v.cross(d).normalized(); h = s / 2
    C = [u * h * i + v * h * j for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1))]
    for q in C: b.cyl(M, a + q, c + q, .032, n=8)
    n = max(1, round(L / step))
    for i in range(n):
        p, q = a + d * (L * i / n), a + d * (L * (i + 1) / n)
        for k in range(4): b.cyl(M, p + C[k], q + C[(k + 1) % 4], .015, n=5, caps=False); b.cyl(M, p + C[k], p + C[(k + 1) % 4], .015, n=5, caps=False)
def head(b, p, up=False, aim=(0, 5, 0)):
    """A moving lamp: a base, a fork and a barrel that looks to the stage. The game draws its ray from the lens."""
    x, y, z = p; s = 1 if up else -1; B, S = black(), soft()
    b.box(S, (x, y + .05, z - s * .40), (.42, .34, .16)); b.box(B, (x, y + .05, z - s * .30), (.30, .22, .05))
    for q in (-1, 1): b.box(B, (x + q * .20, y + .05, z - s * .10), (.05, .20, .42))
    d = (Vector(aim) - Vector(p)).normalized(); c = Vector((x, y + .05, z)); b.cyl(B, c - d * .22, c + d * .10, .125, .150, n=22); b.cyl(S, c + d * .10, c + d * .17, .165, .165, n=22); b.cyl(B, c - d * .30, c - d * .22, .07, .125, n=22)
    b.cyl(lamp("#efe6ff", 5), c + d * .171, c + d * .175, .135, n=22)
def par(b, x, y, z, aim, col, r=.13):
    c = Vector((x, y, z)); d = (Vector(aim) - c).normalized(); b.cyl(black(), c - d * .30, c, r * .8, r, n=18); b.cyl(lamp(col, 9), c + d * .001, c + d * .006, r * .86, n=18); b.cyl(soft(), c - d * .1 + Vector((0, 0, .02)), c - d * .1 + Vector((0, 0, r + .16)), .015, n=6)
def cab(b, w=.86, h=.80, d=.40, cones=(2, 2), badge=True):
    b.box(black(), (0, d / 2, h / 2), (w, d, h)); b.box(cloth(), (0, -.004, h / 2), (w - .07, .03, h - .07)); C, R = plain("#0b0b0e", .6), plain("#2a2c33", .4)
    for i in range(cones[0]):
        for j in range(cones[1]):
            x = (i - (cones[0] - 1) / 2) * w / cones[0] * .94; z = h / 2 + (j - (cones[1] - 1) / 2) * h / cones[1] * .92; r = min(w / cones[0], h / cones[1]) * .40
            b.cyl(R, (x, -.018, z), (x, -.030, z), r, r * .94, n=24); b.cyl(C, (x, -.030, z), (x, -.012, z), r * .86, r * .3, n=24, caps=False); b.cyl(R, (x, -.012, z), (x, -.026, z), r * .28, r * .18, n=16)
    for sx in (-1, 1):
        for sz in (0, 1): b.box(chrome(), (sx * (w / 2 - .02), .02, .02 + sz * (h - .04)), (.06, .06, .06))
def amp_head(b, w=.80, face="#d9a441"):
    b.box(black(), (0, .15, .14), (w, .30, .28)); b.box(plain(face, .28, .8), (0, -.004, .10), (w - .08, .02, .11)); b.box(cloth(), (0, -.004, .205), (w - .08, .02, .08))
    for i in range(7): b.cyl(plain("#101014", .3, coat=.5), (-w / 2 + .12 + i * .082, -.014, .10), (-w / 2 + .12 + i * .082, -.045, .10), .021, .017, n=12)
    b.cyl(lamp("#ff4a3d", 14), (w / 2 - .08, -.014, .10), (w / 2 - .08, -.024, .10), .012, n=10); b.pipe(black(), [(-.16, .15, .28), (-.14, .15, .325), (.14, .15, .325), (.16, .15, .28)], .013, n=6)
def smooth(P, n=5):
    """A closed curve through points."""
    out = []; m = len(P)
    for i in range(m):
        p0, p1, p2, p3 = (P[(i + k - 1) % m] for k in range(4))
        for t in (j / n for j in range(n)): out.append(tuple(.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3) for a in (0, 1)))
    return out
BODY = smooth([(0, -.235), (-.13, -.215), (-.178, -.12), (-.150, -.02), (-.118, .045), (-.140, .120), (-.168, .205), (-.115, .225), (-.062, .150), (.0, .128), (.058, .140), (.098, .200), (.142, .185), (.140, .105), (.120, .040), (.150, -.03), (.180, -.12), (.132, -.215)])
def guitar(b, mat, bass=False, guard="#f1ead8"):
    """An electric guitar of our own shape, standing up: 0 is the middle of the body, and it looks to -y."""
    k = 1.08 if bass else 1.0; n = .60 if not bass else .74; N_ = plain("#b9834a", .3, coat=.6); F_ = plain("#2a1a12", .35, coat=.3)
    b.prism(mat, [(x * k, z * k) for x, z in BODY], -.024, .024); b.prism(plain(guard, .25, coat=.6), smooth([(-.10, .06), (-.02, .10), (.05, .09), (.075, .02), (.055, -.06), (.10, -.13), (.06, -.175), (.0, -.12), (-.04, -.02)], 4), -.030, -.024)
    b.box(N_, (0, -.012, .10 + n / 2), (.050, .026, n)); b.box(F_, (0, -.029, .06 + n / 2), (.052, .010, n + .06)); [b.box(chrome(), (0, -.0345, .13 + n * (1 - 2 ** (-i / 9))* 1.0), (.050, .003, .0035)) for i in range(1, 17)]
    b.prism(mat, [(-.030, .10 + n), (.030, .10 + n), (.050, .15 + n), (.030, .245 + n), (-.010, .265 + n), (-.052, .235 + n), (-.045, .14 + n)], -.014, .010)
    for i in range(3 if not bass else 2):
        for s in (-1, 1): b.cyl(chrome(), (s * .040, -.002, .145 + n + i * .034), (s * .075, -.002, .145 + n + i * .034), .010, n=8); 
    for z in (.075, .0, -.075) if not bass else (.03, -.05): b.box(plain("#111114", .3, coat=.5), (0, -.034, z * k), (.078, .016, .026))
    b.box(chrome(), (0, -.036, -.135 * k), (.085, .018, .034)); [b.cyl(brass(), (.085 + i * .022, -.028, -.115 - i * .035), (.085 + i * .022, -.050, -.115 - i * .035), .013, n=12) for i in range(3)]
    for i in range(6 if not bass else 4): x = (i - (2.5 if not bass else 1.5)) * (.0075 if not bass else .011); b.cyl(chrome(), (x, -.046, -.130 * k), (x * .8, -.038, .10 + n), .0013 if not bass else .002, n=3, caps=False)
def guitar_stand(b):
    M = black(); b.pipe(M, [(0, .16, .02), (0, .10, .55), (0, .08, .95)], .013, n=7); [b.pipe(M, [(0, .12, .38), (s * .22, -.16 if s else .3, .015)], .012, n=7) for s in (-1, 1)]; b.pipe(M, [(0, .12, .38), (0, .34, .015)], .012, n=7); [b.box(plain("#2b2d34", .8), (s * .11, .0, .335), (.05, .13, .035)) for s in (-1, 1)]
def drum(b, c, r, h, col, tilt=(0, 0), legs=False):
    """A drum with its rims and its skin. The axis goes up, tilted to the drummer."""
    c = Vector(c); d = Vector((tilt[0], tilt[1], 1)).normalized(); S = plain(col, .18, .35, coat=.9); a, e = c - d * h / 2, c + d * h / 2; b.cyl(S, a, e, r, n=36); u = d.orthogonal().normalized(); v = d.cross(u)
    for p in (a, e): b.cyl(chrome(), p - d * .014, p + d * .014, r + .012, n=36)
    b.cyl(plain("#efece4", .5), e + d * .0145, e + d * .016, r - .012, n=36)
    for i in range(8): t = TAU * i / 8; q = (u * math.cos(t) + v * math.sin(t)) * (r + .014); b.cyl(chrome(), a + q, e + q, .008, n=5, caps=False)
def cymbal(b, c, r, tilt=(0, 0), stand=True, floor=0.0):
    c = Vector(c); d = Vector((tilt[0], tilt[1], 1)).normalized(); b.cyl(brass(), c, c + d * .022, r, r * .32, n=40); b.cyl(brass(), c + d * .022, c + d * .055, r * .24, r * .10, n=24); b.cyl(brass(), c - d * .001, c - d * .003, r, r * .3, n=40)
    if stand:
        foot = Vector((c.x, c.y + .10, floor)); b.pipe(chrome(), [tuple(c + d * .09), tuple(c - Vector((0, -.02, .25))), (foot.x, foot.y, floor + .30)], .012, n=7)
        for i in range(3): t = TAU * i / 3 + .5; b.cyl(chrome(), (foot.x, foot.y, floor + .42), (foot.x + math.cos(t) * .30, foot.y + math.sin(t) * .30, floor + .012), .010, n=6)
def drum_kit(b, col="#8b2cff"):
    S = plain(col, .18, .35, coat=.9); b.cyl(S, (0, -.23, .32), (0, .23, .32), .31, n=44)
    for y in (-.23, .23): b.cyl(plain(col, .2, coat=.8), (0, y - .02, .32), (0, y + .02, .32), .335, n=44)
    b.cyl(plain("#101014", .35, coat=.4), (0, -.252, .32), (0, -.254, .32), .312, n=44); b.pic(material("kick", _kick), (0, -.244, .32), .50, .50)
    for i in range(8): t = TAU * i / 8 + .2; b.cyl(chrome(), (math.cos(t) * .335, -.22, .32 + math.sin(t) * .335), (math.cos(t) * .335, .22, .32 + math.sin(t) * .335), .008, n=5, caps=False)
    for s in (-1, 1): b.cyl(chrome(), (s * .27, -.1, .22), (s * .42, -.22, .01), .012, n=7)
    drum(b, (-.20, -.02, .82), .165, .22, col, (0, .30)); drum(b, (.20, -.02, .82), .18, .23, col, (0, .30)); drum(b, (.66, .34, .42), .225, .40, col); drum(b, (-.56, .36, .64), .185, .15, "#cfd3da", (.05, .1))
    [b.cyl(chrome(), (.66 + math.cos(t) * .235, .34 + math.sin(t) * .235, .5), (.66 + math.cos(t) * .245, .34 + math.sin(t) * .245, .01), .010, n=6) for t in (0, 2.1, 4.2)]; b.cyl(chrome(), (-.56, .36, .56), (-.56, .36, .2), .014, n=7); [b.cyl(chrome(), (-.56, .36, .3), (-.56 + math.cos(t) * .26, .36 + math.sin(t) * .26, .012), .010, n=6) for t in (.4, 2.5, 4.6)]
    b.pipe(chrome(), [(-.2, .06, .74), (0, .02, .72), (.2, .06, .74)], .014, n=7); b.cyl(chrome(), (0, .02, .60), (0, .02, .74), .016, n=7)
    cymbal(b, (-.86, .14, .92), .19, (0, .05)); cymbal(b, (-.86, .14, .955), .19, (0, .05), False); cymbal(b, (-.72, -.26, 1.34), .26, (.22, .30)); cymbal(b, (.74, -.24, 1.36), .28, (-.22, .30)); cymbal(b, (1.02, .22, 1.10), .27, (-.2, .18))
    b.cyl(black(), (0, .78, .50), (0, .78, .56), .19, .185, n=26); b.cyl(chrome(), (0, .78, .02), (0, .78, .5), .022, n=9); [b.cyl(chrome(), (0, .78, .2), (math.cos(t) * .24, .78 + math.sin(t) * .24, .012), .012, n=6) for t in (.3, 2.4, 4.5)]
def _kick(g):
    """The front of the big drum: the diamond of the name, in light."""
    uv = g.n("UVMap", {"uv_map": "uv"}).outputs[0]; sp = g.n("SeparateXYZ", Vector=uv); d = g.m("ADD", g.m("ABSOLUTE", g.m("SUBTRACT", sp.outputs[0], .5)), g.m("ABSOLUTE", g.m("SUBTRACT", sp.outputs[1], .5))); f = g.ramp(d, (.17, 1.0), (.18, 0.0)); r = g.ramp(g.m("ABSOLUTE", g.m("SUBTRACT", d, .30)), (.022, 1.0), (.03, 0.0)); s = g.m("MAXIMUM", f, r)
    e = bsdf(g, Base_Color=g.mix(s, "#101014", "#ffe11f"), Roughness=.35); e.inputs["Emission Color"].default_value = rgb("#ffe11f"); g.set(e.inputs["Emission Strength"], g.m("MULTIPLY", s, .7)); g.out(e.outputs[0])
def keyboard(b, w=1.36):
    B = plain("#c4302f", .22, coat=.7); b.box(B, (0, 0, .96), (w, .36, .10)); b.box(plain("#101014", .3, coat=.4), (0, .06, 1.013), (w - .06, .20, .012)); n = 29; k = (w - .16) / n
    for i in range(n): b.box(plain("#f4f1ea", .25, coat=.5), (-w / 2 + .08 + (i + .5) * k, -.10, 1.018), (k * .90, .15, .018)); (i % 7) not in (2, 6) and b.box(plain("#0c0c0f", .25, coat=.6), (-w / 2 + .08 + (i + 1) * k, -.075, 1.034), (k * .55, .095, .020))
    b.box(lamp(TEAL, 5), (-.20, .09, 1.021), (.26, .07, .006)); [b.cyl(plain("#dadde4", .3, .8), (.10 + i * .07, .09, 1.018), (.10 + i * .07, .09, 1.042), .016, .013, n=12) for i in range(7)]
    for y in (-.13, .13): [b.cyl(black(), (s * -.42, y, .02), (s * .42, y, .90), .018, n=8) for s in (-1, 1)]; [b.cyl(black(), (s * .42, -.24, .02), (s * .42, .24, .02), .018, n=8) for s in (-1, 1)]
def mic(b, h=1.5, boom=0.0):
    b.cyl(black(), (0, 0, 0), (0, 0, .03), .15, .13, n=26); b.cyl(chrome(), (0, 0, .03), (0, 0, h - .06), .011, n=8); a = Vector((0, 0, h - .06)); e = a + Vector((boom, -.16, .10)); b.cyl(black(), a, e, .017, .022, n=10); b.cyl(plain("#8f949e", .5, .8), e, e + (e - a).normalized() * .055, .030, .024, n=16)
def monitor(b):
    b.prism(black(), [(-.30, 0), (.30, 0), (.30, .12), (.12, .40), (-.30, .40)], -.32, .32)
def wedge(b):
    """A monitor that looks up to whoever plays."""
    P = [(0, 0), (.52, 0), (.52, .10), (.16, .40), (0, .40)]
    with b.push(0, 0, 0, math.pi / 2): b.prism(black(), P, -.33, .33); d = Vector((-.36, 0, .30)).normalized(); n = Vector((.30, 0, .36)).normalized(); c = Vector((.34, 0, .25)); b.face(grille(), [tuple(c + d * s * .19 + Vector((0, t * .29, 0)) + n * .006) for s, t in ((-1, -1), (-1, 1), (1, 1), (1, -1))], [(-.3, -.2), (.3, -.2), (.3, .2), (-.3, .2)])
def pa(b, n=8, R=5.6):
    """Speakers that hang in a curve."""
    z, y, a = 0.0, 0.0, -.05
    for i in range(n):
        with b.push(0, y, z, 0, a): b.box(black(), (0, .24, -.18), (1.06, .48, .34)); b.box(grille(), (0, -.006, -.18), (1.00, .02, .29)); [b.box(chrome(), (s * .54, .3, -.18), (.02, .10, .30)) for s in (-1, 1)]
        z -= .355 * math.cos(a); y -= -.355 * math.sin(a); a += .035 + i * .014
def case(b, w=.9, d=.55, h=.6):
    b.box(plain("#24242b", .55), (0, 0, h / 2), (w, d, h)); C = plain("#b9bec8", .25, .9)
    for sx in (-1, 1):
        for sy in (-1, 1): b.box(C, (sx * w / 2, sy * d / 2, h / 2), (.035, .035, h)); 
        for z in (0, h): b.box(C, (0, sx * d / 2, z), (w, .035, .035)); b.box(C, (sx * w / 2, 0, z), (.035, d, .035))
    b.box(C, (0, -d / 2 - .01, h * .62), (.14, .03, .10))

def can(b, p, aim, col):
    """A theatre lamp: a fork, a barrel with ribs, and four doors around its light."""
    p = Vector(p); d = (Vector(aim) - p).normalized(); B, S = black(), soft(); e = p + d * .30; b.cyl(B, p - d * .30, e, .15, .19, n=20); [b.cyl(S, p - d * (.05 + i * .07), p - d * (.075 + i * .07), .178, .178, n=20) for i in range(3)]; b.cyl(lamp(col, 7), e - d * .012, e - d * .008, .165, n=20)
    u = d.cross(Vector((0, 0, 1))).normalized(); v = u.cross(d).normalized()
    for a_, c_ in ((u, v), (-u, v), (v, u), (-v, u)): q = [e + a_ * .19 + c_ * .15, e + a_ * .19 - c_ * .15, e + a_ * .31 + d * .16 - c_ * .19, e + a_ * .31 + d * .16 + c_ * .19]; b.face(B, [tuple(k) for k in q]); b.face(B, [tuple(k) for k in reversed(q)])
    for k in (-1, 1): b.cyl(S, p + u * k * .21, p + u * k * .21 + Vector((0, 0, .42)), .018, n=6)
    b.cyl(S, p - u * .21 + Vector((0, 0, .42)), p + u * .21 + Vector((0, 0, .42)), .018, n=6)
def speaker(b, w=1.75, h=1.2, d=1.5):
    """One big box of a stack, with two cones."""
    b.box(metal("#4a4448", .6, .5), (0, d / 2, h / 2), (w, d, h)); b.box(cloth("#2a2c33"), (0, -.012, h / 2), (w - .10, .03, h - .10)); C, R = plain("#15161b", .5, coat=.3), plain("#5a5e6a", .35, .3)
    def funnel(M, x, rings, n=32):
        """Rings from outside to inside, and the faces between them look at us."""
        P = [[(x + q * math.cos(i * 2 * math.pi / n), y, h / 2 + q * math.sin(i * 2 * math.pi / n)) for i in range(n)] for q, y in rings]
        for u, v in zip(P, P[1:]): [b.face(M, [u[i], u[(i + 1) % n], v[(i + 1) % n], v[i]]) for i in range(n)]
    for s in (-1, 1): x = s * w * .235; funnel(R, x, ((.362, -.026), (.350, -.062), (.318, -.066), (.306, -.050))); funnel(C, x, ((.306, -.050), (.285, -.040), (.262, -.052), (.125, -.030))); funnel(plain("#8a90a4", .3, .4), x, ((.125, -.030), (.100, -.048), (.055, -.060), (.001, -.064)))
    for sx in (-1, 1):
        for z in (0, h): b.box(chrome(), (sx * (w / 2 - .03), .03, abs(z - .03)), (.09, .09, .09))
    b.box(black(), (w / 2 + .005, d * .55, h * .55), (.02, .5, .34)); b.box(black(), (-w / 2 - .005, d * .55, h * .55), (.02, .5, .34))
def ground_(g):
    """The square: big worn slabs with dark joints, and damp here and there. Water like a mirror would be frozen into the picture as it is seen from above."""
    uv = g.uv(); p = g.pos(); k = g.n("TexBrick", {"offset": 0.0}, Vector=uv, Color1=rgb("#8b8391"), Color2=rgb("#746c7c"), Mortar=rgb("#2e2a35"), Scale=1.0, Mortar_Size=.018, Mortar_Smooth=.1, Brick_Width=1.0, Row_Height=1.0)
    c = g.mix(g.ramp(g.noise(.5, 6, .65, p), (.35, 0.0), (.75, .55)), k.outputs[0], "#5d5566"); c = g.mix(g.ramp(g.noise(7, 2, .5, p), (.70, 0.0), (.73, .55)), c, "#443e4c"); pud = g.ramp(g.noise(.21, 3, .5, p, .4), (.60, 0.0), (.615, 1.0)); c = g.mix(g.m("MULTIPLY", pud, .62), c, "#2a2540")
    r = g.n("Mix"); g.set(r.inputs[0], pud); g.set(r.inputs[2], .62); g.set(r.inputs[3], .5); h = g.m("MULTIPLY", g.m("SUBTRACT", 1.0, pud), g.m("SUBTRACT", g.m("MULTIPLY", g.noise(40, 3, .6, p), .15), k.outputs[1])); g.out(bsdf(g, Base_Color=c, Roughness=r.outputs[0], Normal=g.bump(h, .008)).outputs[0])
def slabs(): return material("slabs", ground_)

def build(sky_only=False):
    K.reset(); r = random.Random(3); z = TOP
    g = Build("ground"); g.box(slabs(), (0, 4.5, -.1), (27, 35, .2), skip="b"); g.done(0)
    b = Build("near"); S, B = soft(), black()
    # The stage: a frame of steel around the squares, a skirt, a line of light, and three steps
    b.box(B, (0, 8.0, z / 2 - .02), (WIDE + .5, 16.5, z - .04)); b.box(deck(), (0, (DEEP + 16.25) / 2, z - .02), (WIDE + .5, 16.25 - DEEP, .05)); b.box(plain("#0b0b10", .12, coat=1.0), (0, DEEP / 2, z - .018), (WIDE, DEEP, .01))
    for s in (-1, 1): b.box(S, (s * (WIDE / 2 + .13), DEEP / 2, z), (.24, DEEP + .3, .07))
    b.box(S, (0, -.13, z), (WIDE + .5, .24, .07)); b.box(S, (0, DEEP + .10, z), (WIDE + .5, .16, .05)); b.box(lamp(PINK, 7), (0, -.262, z - .10), (WIDE + .5, .03, .06)); [b.box(lamp(PINK, 7), (s * (WIDE / 2 + .262), 8, z - .10), (.03, 16.5, .06)) for s in (-1, 1)]
    for x in range(-7, 8, 2): b.box(S, (x * 1.02, -.27, .42), (.05, .03, .78))
    for i in range(3): h = z * (3 - i) / 4 + .02; b.box(plain("#4b4e59", .4, .6), (0, -.45 - i * .36, h - .03), (4.4, .36, .06)); b.box(plain("#8d93a3", .3, .8), (0, -.62 - i * .36, h - .025), (4.4, .03, .07)); [b.box(B, (s * 2.1, -.45 - i * .36, h / 2), (.06, .30, h - .06)) for s in (-1, 1)]
    # The band's place behind the squares
    b.box(B, (0, 13.35, z + .22), (4.3, 2.9, .44)); b.box(lamp(VIOLET, 6), (0, 11.89, z + .40), (4.3, .03, .035))
    # What the band plays on is a piece of its own, because the players bring theirs.
    q = Build("kit")
    with q.push(0, 13.05, z + .44, 0, sc=1.22): drum_kit(q, "#d42a2e")
    for x, s, f in ((-4.1, -1, "#d9a441"), (4.1, 1, "#c9ced8")):
        for i in (0, 1):
            with b.push(x + (i - .5) * 1.1, 14.1, z, -s * .10, sc=1.10): cab(b); b.push(0, 0, .81); cab(b); b.pop(); b.push(0, .04, 1.62); amp_head(b, face=f); b.pop()
    for x, c, bass in ((3.2, burst("#ffe66a", "#f0b01c", "#8a4a08"), False), (4.75, burst("#ffd0c0", "#f0643c", "#7a1810"), True), (6.2, burst("#8ff3ff", "#2a7fe0", "#0b1c5d"), False)):
        with q.push(x, 12.1, z, r.uniform(-.2, .2), sc=1.22): guitar_stand(q); q.push(0, .02, .60, 0, -.13); guitar(q, c, bass); q.pop()
    with q.push(-5.4, 12.3, z, .36, sc=1.14): keyboard(q)
    q.done(0)
    for x, bo in ((-2.9, .06), (2.0, -.06)): b.push(x, 11.5, z, sc=1.14); mic(b, 1.46, bo); b.pop()
    # The bridges on four towers, with their lamps
    M = plain("#7d8494", .35, .85)
    for sx in (-1, 1):
        for y in (-.75, 15.4): truss(b, (sx * 8.0, y, 0), (sx * 8.0, y, 8.8), .46, .62, M); b.box(S, (sx * 8.0, y, .05), (1.1, 1.1, .10))
        truss(b, (sx * 8.0, -.75, 8.6), (sx * 8.0, 15.4, 8.6), .46, .7, M)
    for y in (11.2, 15.4): truss(b, (-8.0, y, 8.6), (8.0, y, 8.6), .46, .62, M)
    for i, p in enumerate(FRONT): can(b, p, (p[0] * .55, 4.5, z), (AMBER, "#ffe2b0", VIOLET, "#fff4e4", TEAL, "#c8fbff", TEAL)[i])
    for i, p in enumerate(BACK): can(b, p, (p[0] * .6, 9, z), (PINK, AMBER, TEAL, PINK)[i])
    for i, p in enumerate(SIDES): can(b, p, (p[0] * .2, 5.5, z), (AMBER, PINK, TEAL, VIOLET)[i])
    # Two stacks of speakers on the ground, and cables to everything
    for s in (-1, 1):
        for i in range(3): b.push(s * (10.55 + (.05, -.04, .03)[i]), -.4 + (0, .05, .0)[i], i * 1.21, s * (.16 + (0, .03, -.02)[i])); speaker(b); b.pop()
    C = plain("#121218", .5)
    def cable(a, c, k, zz=.02): b.pipe(C, [(a[0] + (c[0] - a[0]) * t + k * math.sin(t * math.pi) + .10 * math.sin(t * 9), a[1] + (c[1] - a[1]) * t + .10 * math.cos(t * 7), zz) for t in (i / 16 for i in range(17))], .024, n=5)
    for a, c, k in (((-9.7, -.9), (-7.3, -.7), .1), ((9.7, -.9), (7.3, -.7), -.1), ((-7.2, -.6), (-2.3, -.9), .2), ((7.2, -.6), (2.3, -.9), -.2), ((-15.5, -2.4), (-11.2, -.9), .3), ((15.5, -1.6), (11.2, -.7), -.3)): cable(a, c, k)
    for a, c, k in (((3.2, 12.3), (3.7, 13.9), .3), ((4.75, 12.3), (4.4, 13.9), .3), ((6.2, 12.3), (4.9, 13.9), .4), ((-2.9, 11.6), (-3.7, 13.9), -.3), ((-5.4, 12.6), (-4.6, 14), .3), ((2.0, 11.6), (2.4, 13.4), .2)): cable(a, c, k, z + .02)
    for x, y, a, q in ((-6.3, 14.9, .1, 1.1), (6.4, 14.8, -.2, 1.2)): b.push(x, y, z, a, sc=q); case(b); b.pop()
    b.done(0); house()
def lights(name, on):
    """One group of lamps. In a bake only one of them burns, so the game can turn each on by itself."""
    for o in bpy.data.objects:
        if o.type == "LIGHT": o.hide_render = o.get("group") != name if on else False
def beam(group, p, look, col, power, size=22, r=.12):
    l = bpy.data.lights.new("s", "SPOT"); l.energy = power; l.color = rgb(col)[:3]; l.spot_size = math.radians(size); l.spot_blend = .55; l.shadow_soft_size = r; o = bpy.data.objects.new("s", l); o.location = p; o.rotation_euler = (Vector(p) - Vector(look)).to_track_quat("Z", "Y").to_euler(); o["group"] = group; bpy.context.scene.collection.objects.link(o)
def area(group, p, look, col, power, w, h=None):
    l = bpy.data.lights.new("a", "AREA"); l.shape = "RECTANGLE"; l.size = w; l.size_y = h or w; l.energy = power; l.color = rgb(col)[:3]; o = bpy.data.objects.new("a", l); o.location = p; o.rotation_euler = (Vector(p) - Vector(look)).to_track_quat("Z", "Y").to_euler(); o["group"] = group; bpy.context.scene.collection.objects.link(o)
def house():
    """Just after sunset, before the show: the sky, warm windows around, and a little of every lamp."""
    s = bpy.context.scene; w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; g = K.Nodes(w.node_tree); v = g.n("TexCoord").outputs["Generated"]; sp = g.n("SeparateXYZ", Vector=v)
    c = g.ramp(sp.outputs[2], (0.0, "#e0958f"), (.10, "#b377a8"), (.35, "#6a5fae"), (1.0, "#454a90")); b = g.n("Background", Color=c, Strength=1.05); o = g.nt.nodes.new("ShaderNodeOutputWorld"); g.nt.links.new(b.outputs[0], o.inputs[0]); z = TOP
    area("house", (-20, -14, 14), (0, 6, 1), "#ffb98a", 4200, 8); area("house", (18, -12, 17), (0, 8, 1), "#a99cff", 3800, 9)
    for x, col in ((-4.6, AMBER), (0, "#ffd9a8"), (4.8, "#9fefff")): beam("house", (x, 8.0, 10.5), (x * .95, 13.4, z + .8), col, 3000, 50, .3)
    for x in (-3.5, 3.5): beam("house", (x, 15.6, 8.9), (x * .6, 11.5, z), "#c9b2ff", 1500, 44, .4)
    for i, (x, col) in enumerate(((-3, AMBER), (-1.4, PINK), (0, VIOLET), (1.4, PINK), (3, AMBER))): beam("house", (x, 15.9, z + 2.6 + (i == 2)), (x * 1.2, 10.5, z), col, 420, 120, .5)
    for s_ in (-1, 1): beam("house", (s_ * 13, -9, 6), (s_ * 10.4, 0, 1.6), "#ffd0a0", 1500, 60, .5)
    for x in range(-14, 21, 7): area("house", (x, 21.6, 3.0), (x, 15, 0), "#ffb46a", 130, 3)
    for s_ in (-1, 1): [area("house", (s_ * 13.1, y, 3.0), (s_ * 7, y, 0), "#ffb46a", 130, 3) for y in range(-10, 24, 7)]
    # The show: white here, and coloured by the game
    for x in (-6.3, -4.2, -2.1): beam("left", (x, 10.2, 8.0), (x * .4 + 1.0, 4.5, z), "#ffffff", 9000, 40); beam("left", (x, 4.0, 10), (x * .9, 13.4, z + .9), "#ffffff", 15000, 40)
    for x in (6.3, 4.2, 2.1): beam("right", (x, 10.2, 8.0), (x * .4 - 1.0, 4.5, z), "#ffffff", 9000, 40); beam("right", (x, 4.0, 10), (x * .9, 13.4, z + .9), "#ffffff", 15000, 40)
    beam("left", (-9, -11, 7), (-10.2, 0, 1.6), "#ffffff", 9000, 40); beam("right", (9, -11, 7), (10.2, 0, 1.6), "#ffffff", 9000, 40); beam("left", (-3, 1, 8), (-6, -4, 0), "#ffffff", 9000, 60); beam("right", (3, 1, 8), (6, -4, 0), "#ffffff", 9000, 60)
    area("back", (0, 15.9, z + 2.6), (0, 6, 1.2), "#ffffff", 2600, 8, 3.6); beam("back", (0, 5.0, 8.5), (0, 13.2, z + 1.0), "#ffffff", 15000, 38); area("back", (0, -.6, .7), (0, -5, 0), "#ffffff", 700, 14, .5)
def view(name):
    if name == "play": K.size(720, 1560); K.camera((0, -18.4, 14.2), (0, 3.6, 1.0), 52, shift=(0, .02))
    if name == "wide": K.size(1560, 720); K.camera((1, -13.2, 9.0), (1, 5.0, 1.6), 46)
    if name == "show": K.size(720, 1560); K.camera((-1.6, -10.5, 2.2), (0, 9, 4.4), 66)
    if name == "gear": K.size(900, 700); K.camera((8.0, -7.5, 2.6), (10.4, 0, 1.7), 40)
def shot(name, spp=24):
    build(); view(name); bpy.context.scene.view_settings.exposure = 0
    for o in bpy.data.objects:
        if o.type == "LIGHT" and o.get("group") != "house" and "+" not in sys.argv: o.hide_render = True
    K.shoot(f"{WORK}/shot-{name}.png", spp, look="AgX - Medium High Contrast")
def shops():
    """The light of the shops on the square: the same for the picture of the city and for the ground of the stage."""
    for x in range(-20, 24, 7): spot((x, 26.8, 3.2), 3, "#ffb46a", 190, (x, 23, 0))
    for s in (-1, 1): [spot((s * 18.0, y, 3.2), 3, "#ffb46a", 190, (s * 14, y, 0)) for y in range(-24, 24, 7)]
def city():
    """What is around the stage: a square with its shops still open, houses with their lights on, and towers behind them."""
    K.FOG.update(density=.0016, start=60); b = Build("square"); b.box(slabs(), (0, 20, -.1), (260, 200, .2), skip="b", group="flat"); [b.box(concrete("#b9b1a4"), (0, 26.0, .05), (200, .5, .12)) for _ in (0,)]; b.done(0); A = (("#efe9dc", "#d8432e"), ("#efe9dc", "#e2a02c"), ("#efe9dc", "#1f7f86"), ("#efe9dc", "#27406b"))
    J = (("teal", -13.2, 12.4, 3), ("white", 0, 13.2, 4), ("loft", 13.4, 12.8, 5), ("rose", 26.6, 13, 4), ("cream", -27, 14, 5)); k = 0
    for i, (n, x, w, f) in enumerate(J): q, H = building("h", x, 27.5, 0, w, 11, f, n, seed=i + 3, bevel=0, over=dict(lit=.38), awns=[(-w / 4 - .2, w / 2 - 1.2, A[i % 4]), (w / 4 + .2, w / 2 - 1.2, A[i % 4])]); q.done(0)
    side = (("red", 13, 4), ("cream", 12.5, 3), ("loft", 13.5, 5), ("pale", 13, 4)); other = (("red", 13.5, 4), ("pale", 12.6, 5), ("rose", 13, 3), ("teal", 13, 4))
    for s, L in ((-1, side), (1, other)):
        for i, (n, w, f) in enumerate(L): q, H = building("s", s * (18.8 + i * .7), 19.5 - i * 13.6, s * -math.pi / 2 - s * .06, w, 11, f, n, seed=i * 2 + 20 + s, bevel=0, over=dict(lit=.4), awns=[(-w / 4 - .2, w / 2 - 1.2, A[(i + (s > 0) * 2) % 4]), (w / 4 + .2, w / 2 - 1.2, A[(i + (s > 0) * 2) % 4])]); q.done(0)
    for i, (x, y, w, H) in enumerate(((-46, 70, 18, 54), (-22, 84, 16, 72), (-4, 76, 17, 46), (14, 92, 20, 84), (34, 74, 17, 58), (58, 86, 19, 66), (-70, 60, 20, 48), (78, 60, 20, 50))): tower("tw", x, y, 0, w, 14, H, seed=i + 4, lit=.30).done(0)
    t = [prototype(tree, seed=1, n=5200), prototype(tree, seed=8, h=6.6, n=5200)]
    for i, (x, y) in enumerate(((-14.6, 16.5), (14.8, 15.5), (-15.6, 3), (15.8, 1.5), (-6.8, 23.6), (7.2, 23.8))): clone(t[i % 2], x, y, 0, i, .82)
    l = prototype(lamp_post)
    for x, y in ((-14.6, 9.5), (14.8, 8.5), (-13.4, -5), (13.6, -6), (0, 24.6)): clone(l, x, y, 0); spot((x, y - .3, 5), .5, "#ffb870", 260, (x, y - 1, 0))
    shops()
    b = Build("st"); [strings(b, (s * 18.6, y, 7.4), (s * 8.2, 15.4, 8.7), 14, .9) for s in (-1, 1) for y in (6, 22)]; b.done(0)
CENTER, LON, LAT = (0, -12, 7), (-115, 115), (-62, 52)
def sky_(w=2560, spp=40):
    """All that is seen around the stage from its middle. The game lays it on the ground, on the houses and on the sky."""
    from PIL import Image
    from scipy import ndimage as N
    K.reset(); s = bpy.context.scene; cam = bpy.data.cameras.new("p"); o = bpy.data.objects.new("p", cam); s.collection.objects.link(o); s.camera = o; o.location = CENTER; o.rotation_euler = (math.pi / 2, 0, 0)
    cam.type = "PANO"; cam.panorama_type = "EQUIRECTANGULAR"; cam.longitude_min, cam.longitude_max = [math.radians(q) for q in LON]; cam.latitude_min, cam.latitude_max = [math.radians(q) for q in LAT]; cam.clip_end = 2000
    s.render.resolution_x, s.render.resolution_y = w, round(w * (LAT[1] - LAT[0]) / (LON[1] - LON[0])); K.sky(elev=3.2, rot=-24, clouds=.75, strength=.10, sun=.9, warm="#ff9a6a", dust=4.0, night=.25)
    K.shoot(WORK + "/clouds.png", 8); city(); area("house", (0, -40, 60), (0, 20, 0), "#b79bff", 42000, 60); K.shoot(WORK + "/houses.png", spp, clear=True)
    a = np.asarray(Image.open(WORK + "/houses.png"), np.float32) / 255; c = np.asarray(Image.open(WORK + "/clouds.png").convert("L"), np.float32) / 255; H = len(a); lat = np.linspace(LAT[1], LAT[0], H)
    # The colours of the evening: warm where the sun went down, and violet above. The clouds keep their shapes.
    hexs = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); stops = ((-5, "#ffb27a"), (4, "#f58a86"), (13, "#b85f9f"), (26, "#5f4197"), (52, "#231f52")); g = np.stack([np.interp(lat, [q[0] for q in stops], [hexs(q[1])[k] for q in stops]) for k in range(3)], -1)[:, None]
    lit = np.stack([np.interp(lat, [0, 14, 40], [hexs(h)[k] for h in ("#ffd9a0", "#ff9d9a", "#9a78cc")]) for k in range(3)], -1)[:, None]; m = c - N.gaussian_filter(c, w / 14); m = np.clip(m / max(1e-3, np.percentile(np.abs(m[: H // 2]), 96)) * .55 + .28, 0, 1)[..., None]
    sky = g * (1 - m) + lit * m; al = a[..., 3:]; h = a[..., :3]; gray = h.mean(-1, keepdims=True); h = gray + (h - gray) * 1.12; out = h * al + sky * (1 - al); haze = np.clip((lat[:, None, None] + 3) / 26, 0, 1) * .16; out = out * (1 - haze * al) + np.array(hexs("#b06a9c")) * haze * al
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(WORK + "/around-city.png"); Image.fromarray((al[..., 0] * 255).astype(np.uint8)).save(WORK + "/around-alpha.png")

# ---- The light model
def mesh():
    """Only what is seen from where the camera goes, in two pieces: the ground, and all that stands on it."""
    import street as S
    t = time.time(); S.EYES[:] = EYES; build(); P = S.soup(); print("faces", len(P), round(time.time() - t, 1), flush=True); P, hidden = S.visible(P); print("seen", len(P), round(time.time() - t, 1), flush=True)
    G = dict(ground=[p for p in P if p[6].startswith("ground")], near=[p for p in P if not p[6].startswith(("ground", "kit"))] + [p for p in P if p[6].startswith("kit")]); kit = sum(p[6].startswith("kit") for p in P); old = [o for o in bpy.data.objects if o.type == "MESH"]; S.join("rest", hidden); [bpy.data.objects.remove(o) for o in old]; d = {}
    for n in ("ground", "near"):
        o = S.join("map_" + n, G[n]); me = o.data
        if n == "ground":
            a = me.uv_layers["atlas"].data
            for l in me.loops: v = me.vertices[l.vertex_index].co; a[l.index].uv = ((v.x + 13.5) / 27, (v.y + 13) / 35)
        else: S.unwrap(o, .0011)
        me.calc_loop_triangles(); V = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", V); L = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", L); T = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get("loops", T); u = np.empty(len(me.loops) * 2); me.uv_layers["atlas"].data.foreach_get("uv", u); pt = np.empty(len(me.loop_triangles), int); me.loop_triangles.foreach_get("polygon_index", pt); mi = np.empty(len(me.polygons), int); me.polygons.foreach_get("material_index", mi)
        d |= {n + "_v": V.reshape(-1, 3), n + "_l": L, n + "_t": T.reshape(-1, 3), n + "_u": u.reshape(-1, 2), n + "_pt": pt, n + "_mi": mi, n + "_m": np.array([m.name for m in me.materials])}; print(n, "tris", len(T) // 3, round(time.time() - t, 1), flush=True)
    d["kit_n"] = np.array([kit]); view("play"); np.savez(WORK + "/stage.npz", **d); bpy.ops.wm.save_as_mainfile(filepath=WORK + "/stage.blend", compress=True)
def bake(name, light_, w, spp):
    import street as S
    bpy.ops.wm.open_mainfile(filepath=WORK + "/stage.blend"); s = S.setup(spp); s.camera = next(o for o in bpy.data.objects if o.type == "CAMERA"); h = round(w * 35 / 27) if name == "ground" else w; t = time.time(); o = bpy.data.objects["map_" + name]; bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
    o.data.uv_layers.active = o.data.uv_layers["atlas"]; b = s.render.bake; b.view_from = "ACTIVE_CAMERA"; b.margin = 5; b.margin_type = "EXTEND"; plain_ = light_ == "plain"; lights("house" if light_ == "shade" else light_, not plain_); show = light_ in ("left", "right", "back")
    if show:       # only these lamps, in the dark
        for n in s.world.node_tree.nodes:
            if n.type == "BACKGROUND": n.inputs[1].default_value = 0
        for m in bpy.data.materials:
            for n in (m.node_tree.nodes if m.node_tree else ()):
                if n.type == "BSDF_PRINCIPLED": [m.node_tree.links.remove(k) for k in n.inputs["Emission Strength"].links]; n.inputs["Emission Strength"].default_value = 0
    im = bpy.data.images.new("b", w, h, float_buffer=True, alpha=False); im.colorspace_settings.name = "Linear Rec.709"; s.cycles.samples = 4 if plain_ else spp; s.cycles.use_denoising = False
    for m in o.data.materials: q = m.node_tree.nodes.new("ShaderNodeTexImage"); q.image = im; m.node_tree.nodes.active = q
    if plain_: bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"})
    elif light_ == "shade": bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
    else: bpy.ops.object.bake(type="COMBINED", pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "GLOSSY", "TRANSMISSION", "EMIT"})
    if light_ == "house": S.show(im, f"{WORK}/{name}-house.png")
    a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); np.save(f"{WORK}/{name}-{light_}.npy", a.reshape(h, w, -1)[::-1, :, :3].astype(np.float16)); print(name, light_, w, round(time.time() - t, 1), "s", flush=True)
if __name__ == "__main__":
    a = sys.argv[1:]
    dict(shot=lambda: shot(a[1], int(a[2]) if len(a) > 2 else 24), sky=lambda: sky_(*map(int, a[1:])), mesh=mesh, bake=lambda: bake(a[1], a[2], int(a[3]), int(a[4])))[a[0]]()
