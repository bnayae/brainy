"""The city's parts. Each one is a real 3D model that is made once and then stands wherever it is needed, as often as needed.

place("canal-house-2", x, y, rz=.3, tint="#d99a6c")     a copy costs nothing: all copies share one mesh
python parts.py list                                    what there is, with sizes
python parts.py sheet                                   a picture of every part
python parts.py export [NAME,NAME]                      every part as a light GLB with its paint on one picture, and parts.json, into packages/world/parts
A new thing in the world is a new line here first. A scene never builds a house of its own.
"""
import sys, os, json, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../../../design/2026-12-29-first-screens/city"); OUT = os.path.abspath(HERE + "/../parts")
sys.path.insert(0, CITY); os.chdir(CITY)
import bpy
import kit as K
from kit import *
from future import *
from neon import neon_sign
import molecules as MOL
from greek import PARTS as GREEK
from labs import LABS as LAB_PARTS

# ---- Paint that is chosen for each copy
def _tinted(g, dirt):
    t = g.n("Attribute", {"attribute_type": "INSTANCER", "attribute_name": "tint"}).outputs[0]; c, h = plaster_base(g, t)
    s = bsdf(g, Base_Color=grime(g, c, dirt), Roughness=.84, Normal=g.bump(h, .008)); g.out(s.outputs[0])
def tinted(dirt=.55): return material("tinted", _tinted, dirt)
STONE = lambda: concrete("#d8cdb9"); DARK = lambda: metal("#20262b", .4, .1)

# ---- Houses. The front looks to -y, the middle of its foot is at 0, and the house goes back to +y.
def city_house(b, w, d, floors, style, seed, tank=False, awns=(), **over):
    q, H = building("x", 0, 0, 0, w, d, floors, style, seed=seed, tank=tank, awns=[(x, k, c) for x, k, c in awns], over=over); merge(b, q)
def merge(b, q):
    for k, (v, f, mu, uu, w) in q.d.items():
        V, F, MU, UU, WW = b.d.setdefault(k, ([], [], [], [], [])); i = len(V); V.extend(tuple(b.M @ Vector(p)) for p in v); F.extend(tuple(j + i for j in t) for t in f); MU.extend(mu); UU.extend(uu); WW.extend(w)
def plan(b, pts, floors, o, r, back=()):
    """Walls with windows around any outline (counter-clockwise), and a dark body inside."""
    n = len(pts); H = 0; cx, cy = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]; L = math.hypot(x1 - x0, y1 - y0)
        with b.push((x0 + x1) / 2, (y0 + y1) / 2, 0, math.atan2(y1 - y0, x1 - x0)): H = wall(b, L - .03, floors, o, i in back, r)      # a little short, so two walls never lie in one plane at a corner
    b.slab(plain("#151210", .9), [(cx + (x - cx) * .86, cy + (y - cy) * .86) for x, y in pts], 0, H - .1, group="flat"); return H
def gable(b, w, d, H, rise, col, wallm):
    """A roof of clay tiles, with its ridge along the street."""
    e = .4; tiled(b, -w / 2 - .12, w / 2 + .12, -e, H - .08, d / 2, H + rise, col); tiled(b, -w / 2 - .12, w / 2 + .12, d + e, H - .08, d / 2, H + rise, col)
    for s in (-1, 1): p = [(s * w / 2, 0, H - .1), (s * w / 2, d, H - .1), (s * w / 2, d / 2, H + rise - .06)]; b.face(wallm, p if s > 0 else p[::-1], [(q[1], q[2]) for q in p], group="flat")
    b.cyl(metal(col, .75, .3), (-w / 2 - .14, d / 2, H + rise + .03), (w / 2 + .14, d / 2, H + rise + .03), .17, n=8)
def chimney(b, x, y, z, h=1.7): b.box(brick("#9a5a40", "#7a4030"), (x, y, z + h / 2), (.75, .75, h)); b.box(STONE(), (x, y, z + h), (.95, .95, .14)); [b.cyl(metal("#8a4a34", .7, .3), (x + s * .18, y, z + h), (x + s * .18, y, z + h + .4), .11, n=8) for s in (-1, 1)]
def shutters(b, w, floors, o, r, col):
    gh, fh, n = o["gh"], o["fh"], max(1, round(w / o["bay"])); bw = w / n; ww = bw * o["ww"]; G = plain(col, .6)
    for f in range(floors):
        for i in range(n):
            if r.random() < .16: continue
            x = -w / 2 + (i + .5) * bw; z = gh + f * fh + fh * o["sill"]; h = fh * o["wh"]
            for s in (-1, 1): b.box(G, (x + s * (ww / 2 + .30), -.06, z + h / 2), (.52, .06, h)); [b.box(G, (x + s * (ww / 2 + .30), -.10, z + .16 + q * .22), (.42, .03, .05)) for q in range(int(h / .22) - 1)]
def balcony(b, x, z, w, out=1.0, col="#22282c", green=0, seed=1):
    M = metal(col, .4, .15); b.box(STONE(), (x, -out / 2, z), (w, out, .14))
    for k in range(int(w / .16) + 1): b.box(M, (x - w / 2 + k * w / int(w / .16), -out + .04, z + .55), (.022, .022, 1.0))
    for s in (-1, 1): b.box(M, (x + s * w / 2, -out / 2, z + 1.05), (.04, out, .04)); b.box(M, (x + s * w / 2, -out / 2, z + .55), (.03, .03, 1.0))
    b.box(M, (x, -out + .04, z + 1.06), (w, .05, .05))
    if green: leaves(b, (x, -out + .1, z + .35), (w * .9, .5, .8), green, random.Random(seed), s=.10)
def canal_house(b, w=7.2, d=9.5, floors=3, seed=1, roofc="#b5532f", shut="#2f6f5e", rise=2.3, arch=False):
    """A tall narrow house that stands with its feet by the water."""
    r = random.Random(seed); W_ = tinted(); o = dict(wall=W_, trim=STONE(), frame=plain("#f1ece0", .5), win="two", ww=.40, wh=.60, sill=.20, bay=2.4, ac=.05, gh=3.6, fh=3.25, lit=.30, noshop=True, band=seed % 2 == 0)
    with b.push(0, 0, 0): wall(b, w, floors, o, False, r)
    with b.push(0, d, 0, math.pi): wall(b, w, floors, o, False, r)
    for s in (-1, 1):
        with b.push(s * w / 2, d / 2, 0, s * math.pi / 2): wall(b, d, floors, {**o, "bay": 3.6, "ww": .26}, False, r)
    H = 3.6 + 3.25 * floors; b.box(plain("#151210", .9), (0, d / 2, H / 2), (w - 1.0, d - 1.0, H - .3)); b.box(STONE(), (0, d / 2, .35), (w + .12, d + .12, .7)); shutters(b, w, floors, o, r, shut)
    b.box(STONE(), (0, -.02, 1.35), (1.75, .3, 2.7)); b.box(plain(shut, .5, coat=.2), (0, -.16, 1.2), (1.2, .1, 2.3)); b.box(light("#ffc27a", 6), (.0, -.24, 2.95), (.22, .16, .3))
    b.box(STONE(), (0, d / 2, H - .06), (w + .34, d + .5, .2)); gable(b, w, d, H, rise, roofc, W_); chimney(b, w * .28, d * .36, H + rise * .45)
    if seed % 3 == 1: balcony(b, 0, 3.6 + 3.25 * (floors - 1) + .5, w * .62, .9, green=60, seed=seed)
    if seed % 3 == 2: q = 3.6 + 3.25 + .55; [(b.box(wood(), (x, -.24, q), (1.0, .26, .24)), leaves(b, (x, -.26, q + .1), (1.1, .4, .5), 60, r, ("#2d5a24", "#e0567a"), .09)) for x in (-w * .28, w * .28)]
def old_house(b, w=8.5, d=9, floors=2, seed=1, roofc="#8f4a30"):
    """A house of the old town, of warm stone, with an arcade to walk under."""
    r = random.Random(seed); S = brick("#cdb48a", "#b89a6e", "#d9c9a8", .5); o = dict(wall=S, trim=STONE(), frame=metal("#3a2c22", .5, .1), win="loft", ww=.36, wh=.56, sill=.24, bay=2.8, ac=0, gh=3.9, fh=3.2, lit=.34, noshop=True)
    H = plan(b, [(-w / 2, 0), (w / 2, 0), (w / 2, d), (-w / 2, d)], floors, o, r); n = max(2, round(w / 2.9)); bw = w / n; R = bw * .36
    b.box(plain("#241c16", .9), (0, -.05, 1.75), (w - .5, .12, 3.3)); A = [(math.cos(math.pi * i / 10) * R, math.sin(math.pi * i / 10) * R + 2.0) for i in range(11)]
    for i in range(n):                                                  # the arches of the arcade
        x = -w / 2 + (i + .5) * bw; P = [(-bw / 2, 0), (-R, 0), (-R, 2.0)] + A[::-1][1:-1] + [(R, 2.0), (R, 0), (bw / 2, 0), (bw / 2, 3.7), (-bw / 2, 3.7)]
        with b.push(x, 0, 0): b.prism(S, P, -2.1, -1.7)
        if i % 2 == 0: b.box(light("#ffc98a", 5), (x, -.13, 1.6), (bw * .5, .03, 1.6))
    b.box(S, (0, -.95, 3.8), (w, 2.3, .22)); b.box(STONE(), (0, -1.02, 3.98), (w + .2, 2.4, .16)); b.box(STONE(), (0, d / 2, H - .05), (w + .3, d + .4, .2)); gable(b, w, d, H, 2.1, roofc, S); chimney(b, -w * .25, d * .6, H + 1.0)
def garden_house(b, w=11, d=10, floors=3, seed=1):
    """Floors that step back, with a garden on every step."""
    r = random.Random(seed); Wd = wood("#8a5f3c", "#c89a66", .16); F_ = metal("#2a3230", .4, .1); W_ = plaster("#ece5d6", .4); fh = 3.3
    for f in range(floors):
        k = f * 1.9; ww = w - k * .5; z = f * fh; dd = d - k; o = dict(wall=W_ if (f + seed) % 2 else Wd, trim=None, frame=F_, win="two", ww=.78, wh=.72, sill=.10, bay=2.9, ac=0, gh=fh, fh=fh, lit=.3, noshop=True)
        with b.push(0, k, z):
            for x, y, a, L in ((0, 0, 0, ww), (0, dd, math.pi, ww), (ww / 2, dd / 2, math.pi / 2, dd), (-ww / 2, dd / 2, -math.pi / 2, dd)):
                with b.push(x, y, 0, a): wall(b, L, 0, o, False, r)
            b.box(plain("#151210", .9), (0, dd / 2, fh / 2), (ww - 1, dd - 1, fh - .3)); b.box(concrete("#d9d3c6"), (0, dd / 2 - .4, fh), (ww + .9, dd + 1.5, .26)); b.box(plain("#4f8a3a", .9), (0, -.62, fh + .36), (ww + .5, .7, .55)); leaves(b, (0, -.65, fh + .2), (ww, .9, 1.0), 520, r, s=.15); leaves(b, (0, -1.0, fh - .5), (ww * .9, .3, 1.2), 160, r, s=.12)
    z = floors * fh; k = (floors - 1) * 1.9; b.box(plain("#4f8a3a", .9), (0, k + (d - k) / 2, z + .24), (w - k * .5 - .3, d - k - .3, .30)); leaves(b, (0, k + (d - k) / 2, z + .1), (w - k * .5 - .4, d - k - .4, 1.3), 900, r, s=.17); b.box(plain("#19324a", .12, .2, coat=1), (w * .15, k + (d - k) * .55, z + 1.3), (3.2, 1.9, .08), (.4, 0, 0))
def facet_house(b, kind="tri", s=11, floors=5, seed=1, col="#c9472b"):
    """A house whose plan is a triangle, a hexagon or a wedge."""
    r = random.Random(seed); C = plain(col, .4, coat=.3); fh = 3.35; h_ = s * .866; T = concrete("#dcd6ca")
    pts = {"tri": [(-s / 2, 0), (s / 2, 0), (0, h_)], "hex": [(math.cos(-2 * math.pi / 3 + TAU * i / 6) * s * .55, math.sin(-2 * math.pi / 3 + TAU * i / 6) * s * .55 + s * .476) for i in range(6)], "wedge": [(-s / 2, 0), (s / 2, 0), (s / 2, 9.5), (-s / 2, 9.5)]}[kind]
    o = dict(wall=plaster("#efece4", .35), trim=None, frame=metal("#1d2226", .35, 0.0), win="two", ww=.74, wh=.68, sill=.16, bay=2.5, ac=0, gh=4.2, fh=fh, deep=.28, lit=.24); H = plan(b, pts, floors, {**o, "noshop": True}, r)
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts); G = lambda k: [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in pts]
    for f in range(floors + 1): b.slab(T if f % 2 else C, G(1.07), 4.2 + (f - 0) * fh - .16 if f <= floors else 0, 4.2 + f * fh + .04)
    if kind == "wedge":                                                 # a saw-tooth roof of three triangles
        for i in range(3): x0 = -s / 2 + i * s / 3; b.prism(C if i == 1 else T, [(x0, H), (x0 + s / 3, H), (x0 + s / 3, H + 2.6)], 0, 9.5); b.face(glass(), [(x0 + s / 3 + .02, .3, H + .2), (x0 + s / 3 + .02, 9.2, H + .2), (x0 + s / 3 + .02, 9.2, H + 2.2), (x0 + s / 3 + .02, .3, H + 2.2)], win=lit(r, .5), group="flat")
    elif kind == "tri":
        a = Vector((cx, cy, H + 5.5))
        for i in range(3): p, q = pts[i], pts[(i + 1) % 3]; b.face(glass() if i else C, [(*p, H), (*q, H), tuple(a)], win=lit(r, .4), group="flat"); b.cyl(T, (*p, H), a, .13, n=6)
    else: leaves(b, (cx, cy, H + .1), (s * .8, s * .8, 1.4), 600, r, s=.17); b.slab(C, G(.4), H, H + 2.4)
def grid_house(b, w=13, d=11, floors=6, seed=1, cols=("#c9472b", "#e0a33a", "#2f7f86")):
    """White, in straight rows, with a balcony in color for every room: rows times columns."""
    r = random.Random(seed); o = STYLES["white"](); o.update(bay=w / round(w / 3.2), ww=.70, lit=.28); q, H = building("x", 0, 0, 0, w, d, floors, "white", seed=seed, over=dict(bay=w / round(w / 3.2), lit=.28)); merge(b, q); n = round(w / 3.2); bw = w / n
    for f in range(floors):
        for i in range(n):
            x = -w / 2 + (i + .5) * bw; z = 4.2 + f * 3.3 + .35; C = plain(cols[(f if seed % 2 else i) % len(cols)], .4, coat=.3); b.box(STONE(), (x, -.65, z - .08), (bw * .84, 1.3, .16)); b.box(C, (x, -1.27, z + .42), (bw * .84, .07, .84)); [b.box(C, (x + s * bw * .42, -.65, z + .42), (.07, 1.3, .84)) for s in (-1, 1)]
            if r.random() < .35: leaves(b, (x, -1.0, z + .8), (bw * .6, .4, .7), 50, r, s=.11)
def warehouse(b, w=12, d=13, floors=3, seed=1, brickc=("#8a4a34", "#6a3528", "#a89a88"), gate="#1f6f78"):
    """A brick store by the harbour, its gable to the water, with a hoist."""
    r = random.Random(seed); S = brick(*brickc, .7); o = dict(wall=S, trim=concrete("#b9b0a2"), frame=metal("#1b1d20", .45, .15), win="loft", ww=.6, wh=.6, sill=.2, bay=3.0, ac=0, gh=4, fh=3.5, lit=.25, noshop=True); H = plan(b, [(-w / 2, 0), (w / 2, 0), (w / 2, d), (-w / 2, d)], floors, o, r); R = 4.4; M = metal("#4a5258", .5, .4)
    b.prism(S, [(-w / 2, H - .1), (w / 2, H - .1), (0, H + R)], 0, .4); b.prism(S, [(-w / 2, H - .1), (w / 2, H - .1), (0, H + R)], d - .4, d)
    for s in (-1, 1):
        a = math.atan2(R, w / 2); L = math.hypot(R, w / 2) + .5; b.box(M, (s * (w / 4 + .1), d / 2, H + R / 2 + .02), (L, d + .5, .18), (0, s * a, 0))
        for k in range(int(d / .8)): b.box(M, (s * (w / 4 + .1), .4 + k * .8, H + R / 2 + .13), (L, .06, .09), (0, s * a, 0))
    pane(b, 0, -.02, H + .6, 1.8, 1.9, 1, r=r); b.box(M, (0, -.9, H + R - .7), (.24, 2.2, .28)); b.cyl(M, (0, -1.8, H + R - .8), (0, -1.8, H - 2.5), .03, n=5)      # what hangs on it is a part of its own
    wide = round(w / 3) % 2 == 0 and w > 11; fw, fh = (5.4, 3.8) if wide else (3.5, 3.5)      # with an even row of windows the gate stands between two of them, so its stone frame takes their place
    b.box(concrete("#b9b0a2"), (0, -.04, fh / 2), (fw, .34, fh)); b.box(plain(gate, .55, coat=.15), (0, -.20, 1.62), (2.9, .12, 3.2)); [b.box(plain(gate, .7), (x, -.27, 1.62), (.05, .04, 3.2)) for x in (-1.0, -.5, 0, .5, 1.0)]; [b.box(metal("#1b1d20", .45, .15), (0, -.28, z), (2.9, .05, .12)) for z in (.5, 2.75)]; b.box(metal("#1b1d20", .45, .15), (0, -.24, 3.36), (4.9 if wide else 3.4, .14, .16)); b.box(BRASS(), (1.1, -.32, 1.5), (.07, .08, .4))
def glass_tower(b, w=17, d=14, H=58, seed=3): merge(b, tower("x", 0, 0, 0, w, d, H, seed))
def stepped_tower(b, s=15, seed=1, n=4, fh=3.5, col="#d8cdb9"):
    """A tall house of stone fins, each part narrower than the one below."""
    r = random.Random(seed); z = 0; W_ = plaster(col, .3); Fr = metal("#23282c", .35, .1)
    for k in range(n):
        w = s * (1 - .17 * k); m = (6, 5, 4, 3)[k % 4]; h = m * fh; c = (0, s / 2)
        for i in range(4):
            a = i * math.pi / 2
            with b.push(c[0], c[1], z, a):
                q = max(3, round(w / 1.9))
                for f in range(m):
                    for j in range(q): x0 = -w / 2 + j * w / q; x1 = x0 + w / q; b.face(glass(), [(x0, -w / 2 + .3, f * fh + .7), (x1, -w / 2 + .3, f * fh + .7), (x1, -w / 2 + .3, f * fh + fh), (x0, -w / 2 + .3, f * fh + fh)], win=lit(r, .24), group="flat")
                    b.box(W_, (0, -w / 2 + .35, f * fh + .35), (w, .3, .7), group="far")
                for j in range(q + 1): b.box(W_, (-w / 2 + j * w / q, -w / 2 + .15, h / 2), (.34, .5, h), group="far")
        b.box(W_, (*c, z + h + .1), (w + .3, w + .3, .5), group="far"); leaves(b, (*c, z + h + .3), (w * .96, w * .96, 1.0), 260, r, s=.2); z += h
    b.cyl(steel(), (*c, z), (*c, z + 11), .2, .04, n=8)

# ---- Things of the square
def basin(b):
    """Three dark steps, a still pool, and a band of bronze that turns over once. Water runs off its edge."""
    St = concrete("#6d6963"); Lt = concrete("#c2baac"); Br = metal("#8a5f3a", .34, .5, 1.0)
    for i, (r, h) in enumerate(((7.0, .18), (6.4, .36), (5.8, .54))): ring(b, Lt if i == 2 else St, (0, 0), 4.7, r, 0, h, 96)
    ring(b, St, (0, 0), 4.7, 5.15, 0, .86, 96); disc(b, shallow("#2a7f86"), (0, 0), 4.75, 96, z=.68)
    def f(u, v): t = u * TAU - math.pi / 2; q = (v - .5) * 1.9; k = 3.0 + q * math.cos(u * math.pi); return (math.cos(t) * k * .92, q * math.sin(u * math.pi) * 1.15, math.sin(t) * k * 1.28 + 5.0)
    surf(b, Br, f, 160, 10); e = .10
    for v in (0, 1): b.pipe(Br, [f(i / 160, v) for i in range(161)], .085, n=10)
    surf(b, fall(), lambda u, v: (-1.6 + 3.2 * u, -.42 - .10 * v + .02 * math.sin(u * 40), 7.75 - .32 * (2 * u - 1) ** 2 - v * 7.0), 60, 8, su=7, sv=3)
    r = random.Random(2)
    for i in range(22): a = TAU * i / 22; jet(b, (math.cos(a) * 4.0, math.sin(a) * 4.0, .68), .38 + .14 * math.sin(i * 1.7), .014)
    ring(b, light("#ffd9a0", 7), (0, 0), 5.78, 5.80, .40, .46, 96)
def prow(b, R=7.5, L=16, floors=7, seed=5):
    """The corner house between the two streets: a round nose of stone and glass, with a garden on every third floor."""
    r = random.Random(seed); fh = 3.4; gh = 4.6; St = plaster("#dcd3c2", .45); Fr = metal("#23282c", .35, .1); T = concrete("#cfc6b6")
    def P(u): 
        A = math.pi * R; tot = A + 2 * L; d = u * tot
        if d < L: return (-R, L - d)
        if d > L + A: return (R, d - L - A)
        a = math.pi + (d - L) / R; return (math.cos(a) * R, math.sin(a) * R)
    n = 44
    def band(z0, z1, k, M): Q = [P(i / n) for i in range(n + 1)]; b.slab(M, [(x * k if abs(x) == R else x * k, y if y > 0 else y * k) for x, y in Q], z0, z1, group="b")
    b.slab(plain("#151210", .9), [(x * .86, y * .86 + .4) for x, y in [P(i / n) for i in range(n + 1)]], 0, gh + fh * floors, group="flat")
    for f in range(-1, floors):
        z = 0 if f < 0 else gh + f * fh; h = gh if f < 0 else fh; set_ = 1.0 if f < 5 else .86; band(z + h - .62, z + h, 1.0 * set_, St); band(z + h - .12, z + h + .04, 1.045 * set_, T)
        if f >= 0: band(z, z + .55, 1.0 * set_, St)
        lo, hi = (.35 if f < 0 else .55), h - .62
        for i in range(n):
            (x0, y0), (x1, y1) = P(i / n), P((i + 1) / n); k = .955 * set_; p = [(x0 * k, y0 * (k if y0 < 0 else 1), z + lo), (x1 * k, y1 * (k if y1 < 0 else 1), z + lo), (x1 * k, y1 * (k if y1 < 0 else 1), z + hi), (x0 * k, y0 * (k if y0 < 0 else 1), z + hi)]
            b.face(glass(), p, win=lit(r, .85 if f < 0 else .26), group="flat"); m = (x0 * set_, y0 * (set_ if y0 < 0 else 1)); w_ = .34 if i % 2 == 0 else .10; M = St if i % 2 == 0 else Fr
            if i % 2 == 0: b.cyl(M, (m[0] * .985, m[1] * .985, z + lo - .1), (m[0] * .985, m[1] * .985, z + hi + .1), w_ / 1.5, n=4)
            else: b.cyl(M, p[0], p[3], .045, n=5, caps=False)
        if f in (2, 4, 6): [leaves(b, (x * 1.01 * set_, y * (1.01 * set_ if y < 0 else 1), z + h + .02), (1.5, 1.0, .75), 90, r) for x, y in [P(i / 22) for i in range(23)]]
    H = gh + fh * floors
    for i in range(7): tree_ = (math.cos(math.pi + i * .52) * R * .5, math.sin(math.pi + i * .52) * R * .5); leaves(b, (*tree_, H), (2.4, 2.4, 2.2), 260, r)
    return H
def tram(b, L=15.5, col="#d8472b"):
    Bd = plain("#ece7dc", .28, coat=.7); C = plain(col, .28, coat=.8); Bk = plain("#15181b", .3, coat=.6); w = 2.5; r = random.Random(3)
    for s, x0 in ((0, 0), (1, L / 2 + .25)):
        l = L / 2 - .1; y = x0 + l / 2
        b.box(Bk, (0, y, .32), (w - .3, l - .5, .4)); b.box(C, (0, y, .82), (w, l, .75), group="cap"); b.box(Bk, (0, y, 1.95), (w - .06, l - .06, 1.6), group="b"); b.box(Bd, (0, y, 2.95), (w, l, .55), group="cap"); b.box(plain("#b8b5ae", .5), (0, y, 3.3), (w * .6, l * .6, .28))
        for k in range(6):
            for sx in (-1, 1): yy = x0 + (k + .5) * l / 6; X = sx * (w / 2 - .015); q = [(X, yy - .52, 1.25), (X, yy + .52, 1.25), (X, yy + .52, 2.6), (X, yy - .52, 2.6)]; b.face(glass(), q if sx > 0 else q[::-1], win=(1, .74, .42, .55), group="flat")
    for yy in (-.02, L + .1): b.face(glass(), [(-1.05, yy, 1.25), (1.05, yy, 1.25), (1.0, yy + (.06 if yy < 1 else -.06), 2.62), (-1.0, yy + (.06 if yy < 1 else -.06), 2.62)][::1 if yy < 1 else -1], win=(.03, .05, .06, 0), group="flat")
    for sx in (-.8, .8): b.box(light("#fff2d0", 16), (sx, -.03, .82), (.34, .03, .13))
    b.box(light("#ffb648", 5), (0, -.05, 2.86), (1.2, .02, .2)); b.pipe(Bk, [(0, L * .3, 3.4), (0, L * .3 + .9, 4.2), (0, L * .3, 5.2)], .035); b.box(Bk, (0, L * .3, 5.2), (1.5, .06, .05))
def cafe(b, n=3, col="#d9cdb8", seed=1):
    """Tables, chairs and a big plain parasol."""
    r = random.Random(seed); M = metal("#22272a", .4, .2); Wd = wood("#7a4f30", "#b98253")
    for i in range(n):
        x = i * 3.1; b.cyl(M, (x, 0, 0), (x, 0, 2.7), .035, n=10); b.cyl(M, (x, 0, 0), (x, 0, .09), .34, n=24); Cv = plain(col, .85, sheen=.4)
        for k in range(8): a, c = TAU * k / 8, TAU * (k + 1) / 8; b.face(Cv, [(x + math.cos(a) * 1.55, math.sin(a) * 1.55, 2.38), (x + math.cos(c) * 1.55, math.sin(c) * 1.55, 2.38), (x, 0, 2.86)], group="flat"); b.face(Cv, [(x + math.cos(a) * 1.55, math.sin(a) * 1.55, 2.2), (x + math.cos(c) * 1.55, math.sin(c) * 1.55, 2.2), (x + math.cos(c) * 1.55, math.sin(c) * 1.55, 2.38), (x + math.cos(a) * 1.55, math.sin(a) * 1.55, 2.38)], group="flat")
        b.cyl(Wd, (x, 0, .72), (x, 0, .76), .46, n=28); b.cyl(plain("#f4f1ea", .3), (x + .18, .1, .76), (x + .18, .1, .85), .04, .05, n=12)
        for k in range(3):
            a = r.random() * .6 + k * 2.1; cx, cy = x + math.cos(a) * .85, math.sin(a) * .85
            with b.push(cx, cy, 0, a + math.pi / 2): b.box(Wd, (0, 0, .45), (.42, .42, .04)); b.box(Wd, (0, -.2, .78), (.42, .03, .3), (.1, 0, 0)); [b.cyl(M, (sx * .18, sy * .18, 0), (sx * .18, sy * .18, .45), .014, n=6) for sx in (-1, 1) for sy in (-1, 1)]; [b.cyl(M, (sx * .18, -.19, .45), (sx * .18, -.23, .95), .014, n=6) for sx in (-1, 1)]
def stone_bridge(b, x0=-25.2, x1=-16.8, w=4.2, rise=1.25):
    """A small old bridge over the canal, with steps."""
    St = brick("#a08a70", "#8a7460", "#c9bda8"); Tp = concrete("#cfc6b6"); n = 18; c = (x0 + x1) / 2; h = lambda t: rise * math.sin(math.pi * t) ** .8 + .12
    P = [(x0 + (x1 - x0) * i / n, h(i / n)) for i in range(n + 1)]; A = [(c + math.cos(math.pi * i / 16) * 3.3, -1.7 + math.sin(math.pi * i / 16) * 2.45) for i in range(17)]
    for s in (-1, 1): b.prism(St, [(x0, -1.7)] + P + [(x1, -1.7)] + A, s * w / 2 - .22, s * w / 2 + .22, group="b"); [b.box(St, ((P[i][0] + P[i + 1][0]) / 2, s * w / 2, (P[i][1] + P[i + 1][1]) / 2 + .42), ((x1 - x0) / n + .02, .36, .95)) or b.box(Tp, ((P[i][0] + P[i + 1][0]) / 2, s * w / 2, (P[i][1] + P[i + 1][1]) / 2 + .92), ((x1 - x0) / n + .06, .5, .12), (0, -math.atan2(P[i + 1][1] - P[i][1], (x1 - x0) / n), 0)) for i in range(n)]
    for i in range(n): b.box(Tp, ((P[i][0] + P[i + 1][0]) / 2, 0, (P[i][1] + P[i + 1][1]) / 2 - .1), ((x1 - x0) / n + .02, w - .3, .24))
    b.pipe(St, [(x, 0, z - .05) for x, z in A], .02, n=4)

# ---- Bridges and ways. They go along x, with the middle at 0, and their ends rest on the ground.
def brick_viaduct(b, L=13.0, h=8.6, w=7.0):
    """One arch of the railway. Put them in a row, 13 m apart: so many arches, so many shops under them."""
    S = brick("#a4634a", "#84493a", "#b8a994", .6); T = concrete("#cfc4b0"); R = L * .37; A = [(math.cos(math.pi * i / 18) * R, h - R - 1.5 + math.sin(math.pi * i / 18) * R) for i in range(19)]
    P = [(-L / 2, -3), (-R, -3)] + A[::-1] + [(R, -3), (L / 2, -3), (L / 2, h), (-L / 2, h)]
    b.prism(S, P, -w / 2, w / 2); b.box(T, (0, 0, h + .1), (L + .02, w + .7, .3)); [b.box(S, (0, s * (w / 2 + .15), h + .7), (L + .02, .3, .9)) or b.box(T, (0, s * (w / 2 + .15), h + 1.2), (L + .02, .46, .14)) or b.box(T, (-L / 2, s * (w / 2 + .06), h - R * .6 - 1.4), (1.7, .4, .34)) for s in (-1, 1)]
    for s in (-1, 1): b.pipe(T, [(x * 1.03, s * (w / 2 + .04), z) for x, z in A], .2, n=6); b.box(steel("#8a8d90"), (0, s * .72, h + .34), (L, .08, .12))
    [b.box(wood("#4a3626", "#6a4e38"), (-L / 2 + .4 + k * .8, 0, h + .27), (.24, 2.3, .1)) for k in range(int(L / .8))]
def train(b, col="#c9472b"):
    """Two cars, on rails at 0."""
    Bd = plain(col, .28, coat=.8); Cr = plain("#efe8da", .3, coat=.6); Bk = plain("#15181b", .4)
    for s in (-1, 1):
        x = s * 6.6; b.box(Bk, (x, 0, .5), (11.4, 2.1, .7)); b.box(Bd, (x, 0, 1.4), (12.8, 2.7, 1.2), group="cap"); b.box(Cr, (x, 0, 2.6), (12.7, 2.66, 1.3)); b.box(Cr, (x, 0, 3.4), (12.6, 2.5, .5), group="cap")
        for q in (-1, 1):
            for k in range(7): c = x - 5.3 + k * 1.77; y = q * 1.345; P = [(c - .7, y, 2.1), (c + .7, y, 2.1), (c + .7, y, 3.05), (c - .7, y, 3.05)]; b.face(glass(), P if q < 0 else P[::-1], win=(1, .74, .42, .6), group="flat")
def draw_bridge(b, gap=15.0, w=6.0, a=.62):
    """A bridge of two halves that lift to let boats through."""
    S = brick("#a08a70", "#8a7460", "#c9bda8"); M = metal("#2f6f73", .4, .3); T = concrete("#cfc6b6"); Wd = wood(); L = gap / 2 + .1
    for s in (-1, 1):
        x0 = s * gap / 2
        for y in (-1, 1): b.box(S, (x0 + s * 1.4, y * (w / 2 + 1.0), 1.4), (3.0, 2.0, 8.8)); b.box(T, (x0 + s * 1.4, y * (w / 2 + 1.0), 5.9), (3.4, 2.4, .3)); b.cyl(metal("#3c4146", .5, .2), (x0 + s * 1.4, y * (w / 2 + 1.0), 6.05), (x0 + s * 1.4, y * (w / 2 + 1.0), 8.2), 1.55, .05, n=4)
        with b.push(x0, 0, .25, 0 if s < 0 else math.pi, 0, -a):
            b.box(Wd, (L / 2, 0, 0), (L, w, .2)); [b.box(M, (L / 2, y * w / 2, .1), (L, .3, .8)) for y in (-1, 1)]; [b.box(M, (L * k / 6, 0, -.25), (.2, w, .35)) for k in range(7)]; [b.pipe(M, [(L * .02, y * w / 2, .4), (L, y * w / 2, 1.4)], .06, n=6) for y in (-1, 1)]
        for y in (-1, 1): b.cyl(metal("#1b1b1b", .4), (x0 + s * .2, y * w / 2, 5.6), (x0 - s * L * math.cos(a) * .9, y * w / 2, .3 + L * math.sin(a) * .9), .05, n=5)
def house_bridge(b, L=30.0, w=13.0, seed=2):
    """An old bridge with houses and shops standing on it."""
    S = brick("#cdb48a", "#b89a6e", "#d9c9a8", .5); T = STONE(); n = 3; sp = L / n; R = sp * .40; top = .55
    for i in range(n):
        x = -L / 2 + (i + .5) * sp; A = [(x + math.cos(math.pi * k / 16) * R, -2.6 + math.sin(math.pi * k / 16) * R * .72) for k in range(17)]; b.prism(S, [(x - sp / 2, -4), (x - R, -4)] + A[::-1] + [(x + R, -4), (x + sp / 2, -4), (x + sp / 2, top), (x - sp / 2, top)], -w / 2, w / 2)
        if i: b.prism(T, [(x - sp / 2 - 1.1, -4), (x - sp / 2 + 1.1, -4), (x - sp / 2 + .8, -.6), (x - sp / 2 - .8, -.6)], -w / 2 - 1.4, w / 2 + 1.4)
    b.box(tiles("#a79f95", "#8f887f", .5, .3, .5), (0, 0, top + .02), (L, w, .1)); r = random.Random(seed); C = ["#d9a066", "#c9735a", "#e2c48f", "#b98a5c", "#d98f6c"]
    for s in (-1, 1):
        x = -L / 2 + 1.0; i = 0
        while x < L / 2 - 4:
            k = 4.2 + r.random() * 1.4; f = 1 + (r.random() < .45); o = dict(wall=plaster(C[(i + (s > 0) * 2) % 5], .7), trim=T, frame=plain("#f1ece0", .5), win="two", ww=.46, wh=.56, sill=.22, bay=2.2, ac=0, gh=3.3, fh=2.9, lit=.4, noshop=True)
            with b.push(x + k / 2, s * (w / 2 + .5), top, 0 if s < 0 else math.pi): H = plan(b, [(-k / 2, 0), (k / 2, 0), (k / 2, 4.0), (-k / 2, 4.0)], f, o, r); gable(b, k, 4.0, H, 1.2, "#a84e30", o["wall"]); [b.box(wood(), (q * k * .3, .1, -.5), (.2, .9, .2), (.7, 0, 0)) for q in (-1, 0, 1)]
            x += k; i += 1
def treetop_way(b, L=14.0, h=6.5):
    """A piece of a wooden path between the trees, on tall posts."""
    Wd = wood("#6b4a30", "#b58a5c", .2); R = plain("#d9c39a", .9); b.box(Wd, (0, 0, h), (L, 2.4, .16)); n = 14
    for x in (-L / 2, 0): b.pipe(bark(), [(x, -.9, 0), (x, -.3, h)], .2, n=8); b.pipe(bark(), [(x, .9, 0), (x, .3, h)], .2, n=8)
    for s in (-1, 1): [b.cyl(Wd, (-L / 2 + k * L / 7, s * 1.15, h), (-L / 2 + k * L / 7, s * 1.15, h + 1.15), .05, n=6) for k in range(8)]; [b.pipe(R, [(-L / 2 + k * L / n, s * 1.15, h + z - .12 * math.sin(math.pi * (k % 2))) for k in range(n + 1)], .03, n=5) for z in (.45, .8, 1.12)]
def grand_steps(b, w=16.0, h=6.0, n=24):
    """Wide steps up to a higher part of the city, with a garden in the middle. They climb along +y from 0."""
    S = tiles("#cdbb98", "#b9a580", .8, .4, .5); T = STONE(); q = .42; r = random.Random(4)
    for i in range(n): b.box(S, (0, i * q + q / 2 + (n - i) * q / 2, h * (i + .5) / n), (w, (n - i) * q, h / n + .01), group="flat")
    for s in (-1, 1): b.prism(T, [(0, 0), (n * q, 0), (n * q, h + .9), (0, .9)], 0, .0) if False else [b.box(T, (s * (w / 2 + .5), i * q * 4 + q * 2, h * (i * 4 + 4) / n / 2 + .4), (1.0, q * 4, h * (i * 4 + 4) / n + .8)) for i in range(n // 4)]
    for i in range(n // 4): z = h * (i * 4 + 4) / n; b.box(T, (0, i * q * 4 + q * 2, z / 2 + .2), (2.6, q * 4, z + .4)); leaves(b, (0, i * q * 4 + q * 2, z + .4), (2.2, q * 4, .9), 170, r, [("#2d5a24", "#86ad3a"), ("#8a3a6a", "#e07ab0")][i % 2], .12)
def city_gate(b, w=15, h=15):
    """The gate of the old town."""
    S = brick("#cdb48a", "#b89a6e", "#d9c9a8", .5); T = STONE(); R = 3.1; A = [(math.cos(math.pi * i / 18) * R, 5 + math.sin(math.pi * i / 18) * R) for i in range(19)]
    b.prism(S, [(-w / 2, 0), (-R, 0)] + A[::-1] + [(R, 0), (w / 2, 0), (w / 2, h * .68), (-w / 2, h * .68)], -2.2, 2.2); b.pipe(T, [(x * 1.06, -2.24, z) for x, z in A], .28, n=6)
    for s in (-1, 1): b.box(S, (s * (w / 2 - .6), 0, h / 2), (4.0, 5.6, h)); b.box(T, (s * (w / 2 - .6), 0, h + .15), (4.5, 6.1, .4)); [b.box(S, (s * (w / 2 - .6) + i * 1.1, j * 2.7, h + .8), (.7, .6, 1.0)) for i in (-1.6, -.55, .55, 1.6) for j in (-1, 1)]; [b.box(plain("#241c16", .9), (s * (w / 2 - .6), -2.82, z), (.5, .06, 1.8)) for z in (h * .45, h * .75)]
    b.box(T, (0, 0, h * .68 + .15), (w - 4, 4.8, .4)); [b.box(S, (-w / 2 + 2.4 + i * 1.5, -2.0, h * .68 + .8), (.9, .5, 1.0)) for i in range(int((w - 4) / 1.5))]
def cable_post(b, h=17):
    M = metal("#d8d3c8", .4, .15); [b.pipe(M, [(sx * 1.6, sy * 1.6, 0), (sx * .35, sy * .35, h)], .16, n=8) for sx in (-1, 1) for sy in (-1, 1)]; [b.pipe(M, [(sx * (1.6 - 1.25 * k), -(1.6 - 1.25 * k), h * k), (-sx * (1.6 - 1.25 * k), (1.6 - 1.25 * k), h * k)], .08, n=6) for k in (.25, .5, .75) for sx in (-1, 1)]; b.box(M, (0, 0, h), (.5, 6.4, .4)); [b.cyl(metal("#c9472b", .4, .1), (0, s * 3.0, h + .25), (0, s * 3.2, h + .25), .5, n=20) for s in (-1, 1)]
def cable_cabin(b, col="#c9472b"):
    """It hangs from the cable at 0."""
    C = plain(col, .3, coat=.8); b.cyl(steel(), (0, 0, 0), (0, 0, -1.7), .06, n=8); b.box(C, (0, 0, -1.8), (2.3, 1.7, .25), group="cap"); b.box(C, (0, 0, -3.75), (2.4, 1.8, .9), group="cap"); b.box(plain("#101c22", .05, coat=1), (0, 0, -2.55), (2.25, 1.66, 1.6)); [b.box(C, (sx * 1.12, sy * .82, -2.6), (.12, .12, 1.7)) for sx in (-1, 1) for sy in (-1, 1)]
def foot_bridge(b, L=18): bridge(b, (-L / 2, 0), (L / 2, 0), 3.4, 1.2, n=26, arch=(0, 1))
def canal_bridge(b): stone_bridge(b, -4.2, 4.2)

# ---- Things
def pier(b, L=22, w=3.2): Wd = wood("#6b4a30", "#a8845c", .2); b.box(Wd, (0, -L / 2, .0), (w, L, .2)); [b.cyl(bark(), (s * (w / 2 - .1), -k * 3.2 - 1, -4), (s * (w / 2 - .1), -k * 3.2 - 1, .8), .16, n=8) for s in (-1, 1) for k in range(int(L / 3.2))]
def sail_boat(b, col="#efe8da", hull="#22405a"): surf(b, plain(hull, .25, coat=.8), lambda u, v: ((v - .5) * 7.5, math.cos(math.pi + u * math.pi) * 1.2 * math.sin(v * math.pi) ** .6, math.sin(math.pi + u * math.pi) * .9 * math.sin(v * math.pi) ** .4 + .7), 16, 22); surf(b, wood(), lambda u, v: ((v - .5) * 7.2, (u - .5) * 2.2 * math.sin(v * math.pi) ** .6, .68), 4, 22); b.cyl(wood(), (.3, 0, .6), (.3, 0, 10.5), .08, .05, n=8); surf(b, plain(col, .8, sheen=.3), lambda u, v: (.2 - u * (1 - v) * 3.4, .5 * math.sin(u * math.pi) * (1 - v), 1.6 + v * 8.6), 8, 12); surf(b, plain(col, .8, sheen=.3), lambda u, v: (.5 + u * (1 - v) * 2.9, .4 * math.sin(u * math.pi) * (1 - v), 1.3 + v * 7.4), 8, 12)
def light_house(b, h=17): W_ = plaster("#f1ede4", .5); R_ = plaster("#b5432c", .5); [b.cyl(W_ if i % 2 else R_, (0, 0, h * i / 5), (0, 0, h * (i + 1) / 5), 2.4 - .22 * i, 2.4 - .22 * (i + 1), n=32) for i in range(5)]; b.cyl(metal("#23282c", .4, .1), (0, 0, h), (0, 0, h + .3), 1.9, n=32); b.cyl(clear(), (0, 0, h + .3), (0, 0, h + 2.4), .95, n=20); b.cyl(light("#ffe0a0", 22), (0, 0, h + .7), (0, 0, h + 1.9), .4, n=14); b.cyl(metal("#b5432c", .4, .2), (0, 0, h + 2.4), (0, 0, h + 3.8), 1.25, .05, n=24)
def harbour_crane(b): from city import crane; crane(b)
def clock_house(b): clock_tower(b, 5.6, 24)

def roof_garden(b, w=10.5, d=8.4): r = random.Random(6); b.box(grass(), (0, 0, .12), (w, d, .24)); [leaves(b, (sx * w * .38, sy * d * .3, .3), (3.0, 2.6, 1.7), 170, r, s=.17) for sx in (-1, 1) for sy in (-1, 1)]; b.box(wood(), (0, 0, .27), (2.2, d * .9, .1)); b.box(plain("#19324a", .12, .2, coat=1), (w * .2, 0, .9), (2.6, 3.4, .08), (.35, 0, 0))
def roof_terrace(b, w=10.5, d=8.4): b.box(wood(), (0, 0, .08), (w, d, .16)); [b.cyl(plain(c, .85, sheen=.3), (x, y, 2.3), (x, y, 2.9), 1.5, .05, n=8) or b.cyl(metal("#22272a", .4, .2), (x, y, .1), (x, y, 2.4), .05, n=6) or b.box(wood("#7a4f30", "#b98253"), (x, y, .7), (1.1, 1.1, .08)) for x, y, c in ((-3.2, -1.6, "#e3d8c4"), (.4, 1.8, "#c9472b"), (3.4, -1.2, "#e0a33a"))]; [leaves(b, (sx * w * .46, 0, .2), (.8, d * .9, 1.1), 160, random.Random(3), s=.14) for sx in (-1, 1)]
def painting(b, art, w, h, back="#e6dfd0"): b.box(plaster(back, .4), (0, -.03, 0), (w, .06, h)); b.pic(image(art, "", .22), (0, -.07, 0), w * .9, h * .88)
# ---- Lettering as real geometry: a part carries its own letters, and a sign can be cut or broken together with what is written on it
_G = {}
def glyphs(t, h):
    """The outline of a line of text, its middle at 0,0."""
    from shapely.geometry import Polygon; from shapely.ops import unary_union; from shapely import affinity
    if t not in _G:
        q = bpy.data.curves.new("t", "FONT"); q.font = bpy.data.fonts.load(K.HERE + "/fonts/" + ("heb.ttf" if heb(t) else "lat.ttf"), check_existing=True); q.body = t[::-1] if heb(t) else t; q.resolution_u = 5
        o = bpy.data.objects.new("t", q); m = o.to_mesh(); g = unary_union([Polygon([(m.vertices[i].co.x, m.vertices[i].co.y) for i in f.vertices]).buffer(1e-5) for f in m.polygons]).simplify(.001); o.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.curves.remove(q); x0, y0, x1, y1 = g.bounds; _G[t] = affinity.translate(g, -(x0 + x1) / 2, -(y0 + y1) / 2)
    return affinity.scale(_G[t], h, h, origin=(0, 0))
def solid(b, mat, g, y0, y1, side=None):
    """A flat outline in x and z, holes and all, pulled along y. `side` is another paint for the cut edges."""
    import shapely
    for p in getattr(g, "geoms", [g]):
        if p.geom_type != "Polygon" or p.area < 1e-6: continue
        p = shapely.geometry.polygon.orient(p)
        for t in shapely.constrained_delaunay_triangles(p).geoms: c = list(shapely.geometry.polygon.orient(t).exterior.coords)[:3]; b.face(mat, [(x, y0, z) for x, z in c], group="flat"); b.face(mat, [(x, y1, z) for x, z in c[::-1]], group="flat")
        for r in (p.exterior, *p.interiors):
            for (x0, z0), (x1, z1) in zip(r.coords, r.coords[1:]): b.face(side or mat, [(x1, y0, z1), (x0, y0, z0), (x0, y1, z0), (x1, y1, z1)], [(x1 + z1, y0), (x0 + z0, y0), (x0 + z0, y1), (x1 + z1, y1)], group="flat")
_W = {}
def text(b, t, x, y, z, h, mat, depth=.03):
    """Letters and numbers as a shape. Their paint is a copy called "bulb", and that is how the drawing knows to fill them in black (ink.py)."""
    from shapely import affinity
    if h < 2 and mat.name not in _W: q = mat.copy(); q.name = "bulb"; _W[mat.name] = q
    solid(b, _W[mat.name] if h < 2 else mat, affinity.translate(glyphs(t, h), x, z), y - depth, y)
ENAMEL = lambda c="#16324f": plain(c, .22, coat=.8); IVORY = lambda: plain("#f4eedd", .35, coat=.4); BRASS = lambda: metal("#c08a3a", .32, .15, 1.0)

# ---- Small things that tell the subject: maths in the street
def blade(b, t, x, z, out=1.05, R=.62, col="#16324f"):
    """A round enamel number on an arm, to be read along the street."""
    M = metal("#22282c", .4, .2); b.cyl(M, (x, 0, z + R + .12), (x, -out - R, z + R + .12), .03, n=8); b.cyl(M, (x, -out, z + R + .12), (x, -out, z + R - .05), .02, n=6); b.cyl(IVORY(), (x - .04, -out, z), (x + .04, -out, z), R, n=40); b.cyl(ENAMEL(col), (x - .055, -out, z), (x + .055, -out, z), R * .9, n=40)
    for s in (-1, 1):
        with b.push(x + s * .055, -out, z, s * math.pi / 2): text(b, t, 0, 0, 0, R * (1.15 if len(t) < 2 else .95), IVORY(), .02)
def depth_gauge(b):
    """A water gauge on a quay: numbers above zero, and below it."""
    b.box(IVORY(), (0, -.05, -.45), (.62, .08, 3.7)); D = plain("#1b2a38", .4)
    for i in range(-22, 14): b.box(D, (-.31 + (.16 if i % 5 else .24) / 2, -.095, i / 10), (.16 if i % 5 else .24, .02, .045))
    for v in (1, 0, -1, -2): text(b, str(v).replace("-", "\u2212"), .10, -.09, v, .42, plain("#c9472b" if v < 0 else "#1b2a38", .4), .02)
    b.box(plain("#2f7f86", .4), (0, -.10, 0), (.62, .015, .03))
def cup(x, z, s=1.0): from shapely.geometry import Point, box as B; from shapely import affinity; c = Point(0, .12).buffer(.30).intersection(B(-1, -1, 1, .12)).union(B(-.30, .10, .30, .16)); h = Point(.33, .0).buffer(.12).difference(Point(.33, .0).buffer(.07)).difference(B(-1, -1, .24, 1)); return affinity.translate(affinity.scale(c.union(h).union(B(-.34, -.26, .34, -.21)), s, s, origin=(0, 0)), x, z)
def cake(x, z, s=1.0): from shapely.geometry import Point; from shapely import affinity; g = Point(0, 0).buffer(.27); [g := g.difference(Point(a, c).buffer(.045)) for a, c in ((-.1, .1), (.1, .08), (0, -.05), (-.13, -.09), (.12, -.12))]; return affinity.translate(affinity.scale(g, s, s, origin=(0, 0)), x, z)
def puzzle_board(b):
    """The cafe's board: the prices are two equations, and the last line is for whoever solves them."""
    Wd = wood("#5a3a22", "#a87548"); S = plain("#1d2624", .85); C = plain("#f1efe6", .9)
    for s in (-1, 1):
        with b.push(0, s * .36, 0, 0 if s < 0 else math.pi, -.17):
            b.box(S, (0, 0, .95), (1.16, .04, 1.45)); [b.box(Wd, (e * .61, 0, .88), (.07, .08, 1.76)) for e in (-1, 1)]; [b.box(Wd, (0, 0, z), (1.2, .08, .07)) for z in (.22, 1.70)]
            for z, L, r in ((1.36, (cup, cup), "24"), (.94, (cup, cake), "19"), (.52, (cake,), "?")):
                for i, f in enumerate(L): solid(b, C, f(-.45 + i * .46 if len(L) > 1 else .01, z, .36), -.028, -.02)
                if len(L) > 1: text(b, "+", -.20, -.022, z, .17, C, .008)
                text(b, "=", .245, -.022, z, .16, C, .008); text(b, r, .42, -.022, z, .20, C if r != "?" else plain("#ffc94a", .8), .008)
def barrel(b): W_ = wood("#6b4326", "#b98253", .1); surf(b, W_, lambda u, v: (math.cos(u * TAU) * (.34 + .1 * math.sin(v * math.pi)), math.sin(u * TAU) * (.34 + .1 * math.sin(v * math.pi)), v * 1.05), 24, 8); disc(b, W_, (0, 0), .34, 24, 1.02); [b.cyl(metal("#3a3f44", .5, .3), (0, 0, z), (0, 0, z + .07), r, n=24, caps=False) for z, r in ((.12, .392), (.40, .44), (.62, .442), (.88, .395))]

# ---- The signpost of the square: every board is made of its own subject. A board starts at the pole, x = 0, and goes to +x (s = 1) or to -x (s = -1).
def pole(b, h=4.9): M = metal("#22282c", .4, .2); b.cyl(M, (0, 0, 0), (0, 0, h), .07, n=16); b.cyl(M, (0, 0, h), (0, 0, h + .2), .12, .02, n=16); b.cyl(M, (0, 0, 0), (0, 0, .35), .16, .10, n=16)
def arrow(s, L, h, tip): return [(.06 * s, -h / 2), (L * s, -h / 2), ((L + tip) * s, 0), (L * s, h / 2), (.06 * s, h / 2)]
def board_fractions(b, s=1, L=2.5, h=.72):
    """Broken into four equal parts. Three still hold, and the last one hangs from a single screw."""
    from shapely.geometry import Polygon, box as B; from shapely import affinity
    r = random.Random(11); G = Polygon(arrow(s, L, h, .34)); T = affinity.translate(glyphs("שברים", .56), s * (L / 2 + .16), 0); q = (L + .34 - .06) / 4; zz = [[.06 + q * k + (.0 if k in (0, 4) else (.075 if i % 2 else -.06) + (r.random() - .5) * .07) for i in range(8)] for k in range(5)]
    P = plain("#c23a1e", .5, coat=.12); W_ = wood("#8a5a34", "#e0b27c", .08); b.box(steel("#7d8388"), (s * L * .46, .075, 0), (L * .92, .03, .10))
    for k in range(4):
        edge = lambda c: [(s * (c[i] if c not in (zz[0], zz[4]) else (c[i] - 1 if c is zz[0] else c[i] + 1)), -h * .6 + 1.2 * h * i / 7) for i in range(8)]
        cut = Polygon(edge(zz[k]) + edge(zz[k + 1])[::-1]).buffer(-.013, join_style=2); piece, word = G.intersection(cut), T.intersection(cut); x, z, a = (0, 0, 0) if k < 3 else (s * (.06 + 3 * q + .15), .22, s * .62)
        with b.push(x + s * (0, .012, .024, .17)[k], (0, -.012, 0, -.03)[k], z + (0, .012, -.018, -.07)[k], 0, 0, a + (0, .012, -.02, 0)[k]): f = lambda g: affinity.translate(g, -x, -z); solid(b, P, f(piece), -.05, -.035); solid(b, W_, f(piece), -.036, .045); solid(b, P, f(piece), .044, .055); solid(b, IVORY(), f(word), -.068, -.05); b.cyl(steel(), (s * (.06 + (k + .14) * q) - x, -.052, .24 - z), (s * (.06 + (k + .14) * q) - x, -.072, .24 - z), .028, n=10)
    for i in range(6): b.box(W_, (s * (.06 + 3 * q) + (r.random() - .5) * .3, -.03 + r.random() * .1, -.62 - r.random() * .5), (.03 + r.random() * .05, .02, .02 + r.random() * .04), (r.random(), r.random() * 3, 0))
def board_geometry(b, s=-1, L=2.9, h=.62):
    """A ruler, and at its end a set square that shows the way."""
    from shapely.geometry import Polygon
    b.box(wood("#c99a5a", "#ecc98c", 3), (s * (.06 + L / 2), 0, 0), (L, .07, h)); D = plain("#2a2018", .5)
    for i in range(1, int(L * 20)): m = .20 if i % 10 == 0 else .14 if i % 5 == 0 else .08; b.box(D, (s * (.06 + i / 20), -.037, h / 2 - m / 2), (.010, .006, m))
    text(b, "גאומטריה", s * (.06 + L / 2), -.036, -.09, .47, plain("#1f6f78", .4, coat=.4), .022); x = L + .10; A = Polygon([(s * x, .56), (s * (x + .80), 0), (s * x, -.56)]); I = Polygon([(s * (x + .15), .27), (s * (x + .52), 0), (s * (x + .15), -.27)]); solid(b, plain("#22a0a8", .15, coat=1), A.difference(I), -.03, .03); b.box(steel("#7d8388"), (s * (L + .06), .045, 0), (.5, .02, .1))
    for i in range(1, 11): b.box(IVORY(), (s * (x + .035), -.034, -.5 + i / 11), (.05 if i % 2 else .08, .006, .010))
def board_division(b, s=-1, a=.52):
    """Five equal shares, and a small remainder."""
    M = metal("#22282c", .4, .2); g = .07; n = 5; L = n * a + (n - 1) * g + .62; b.box(M, (s * (.06 + L / 2), .0, .40), (L, .05, .05))
    for i, c in enumerate("חילוק"):
        x = s * .12 + (s * (n * a + (n - 1) * g) if s < 0 else 0) + (n - 1 - i + .5) * (a + g) - g / 2 + (0 if s > 0 else 0); [b.cyl(M, (x + e * a * .3, 0, .27), (x + e * a * .3, 0, .39), .012, n=6) for e in (-1, 1)]; b.box(ENAMEL("#5b3fb0"), (x, 0, 0), (a, .07, a)); text(b, c, x, -.036, {"ק": -.03, "י": .07}.get(c, 0), .46, IVORY(), .022)
    x = s * (.12 + n * (a + g) + .22); b.box(ENAMEL("#e0a33a"), (x, 0, .13), (.24, .07, .24), (0, .16, 0)); b.cyl(M, (x, 0, .25), (x, 0, .39), .012, n=6)
def board_times(b, s=1, k=.155):
    """Rows and columns of small tiles, all the way to the tip."""
    n, m = 19, 5; E = [ENAMEL("#1f6f78"), ENAMEL("#23808a"), ENAMEL("#1b636c")]
    for j in range(m):
        for i in range(n + 3 - abs(j - m // 2) * 1): b.box(E[(i * 7 + j * 3) % 3], (s * (.13 + i * k), 0, (j - (m - 1) / 2) * k), (k - .012, .06, k - .012))
    b.box(metal("#22282c", .4, .2), (s * (.06 + n * k / 2), .035, 0), (n * k, .02, m * k * .9)); text(b, "לוח הכפל", s * (.13 + n * k / 2), -.034, 0, .47, IVORY(), .024)

# ---- The times tables: here everything stands in rows and columns
def table_house(b, lit_=(8, 7), n=10, m=10, cw=2.7, ch=3.05, d=12.0, g0=5.4, head=True, on=None):
    """The multiplication table as a house of ten floors with ten windows each. The lit windows are an exercise, and the corner window shows its answer.
    Without its head it is any house of n windows on m floors, and on(floor, window) says which light burns where."""
    r = random.Random(4); S = concrete("#e2d8c6"); S2 = brick("#a8553a", "#8a4430", "#c9b7a2", .4); F_ = metal("#2b2521", .35, .1); mx = 1.9 if head else .5; W_ = n * cw + mx + .5; X0 = -W_ / 2 + mx; H = g0 + m * ch; up = 2.0 if head else .9; top = H + up; A, B_ = lit_
    o = dict(wall=S2, trim=S, frame=F_, win="two", ww=.62, wh=.62, sill=.2, bay=2.9, ac=0, gh=g0, fh=ch, lit=.2, noshop=True)
    for x, y, a, L in ((W_ / 2, d / 2, math.pi / 2, d), (-W_ / 2, d / 2, -math.pi / 2, d), (0, d, math.pi, W_)):
        with b.push(x, y, 0, a): wall(b, L, m, o, False, r); b.box(S2, (0, .2, H + up / 2), (L, .4, up)); b.box(S, (0, .1, top + .12), (L + .5, .8, .3))
    b.box(plain("#151210", .9), (0, d / 2 + .6, H / 2), (W_ - 1.2, d - 2.4, H)); b.box(roofing(), (0, d / 2, top - .5), (W_ - .4, d - .4, .1))
    b.box(S, (0, -.10, top - up / 2 + .1), (W_ + .1, .9, up - .1)); b.box(S, (-W_ / 2 + mx / 2, -.10, (g0 + H) / 2), (mx, .9, H - g0)); b.box(S, (W_ / 2 - .25, -.10, (g0 + H) / 2), (.5, .9, H - g0)); b.box(S, (0, -.2, top + .15), (W_ + .7, 1.3, .35))
    for i in range(n + 1): b.box(S, (X0 + i * cw, -.12, (g0 + H) / 2), (.42, .86, H - g0))
    for j in range(m + 1): b.box(S, (X0 + n * cw / 2, -.05, g0 + j * ch), (n * cw, .78, .40))
    for j in range(m):                                                     # the first row is on top, as it is written on paper
        z = H - (j + 1) * ch + .2; h = ch - .4
        for i in range(n):
            x = X0 + (i + .5) * cw; w = cw - .42; c = on(m - 1 - j, i) if on else None; burn = bool(c) if on else i < A and j < B_; last = head and i == A - 1 and j == B_ - 1; b.box(S2, (x, .25, z + .32), (w, .3, .64)); y = .22
            c = c or ((1.0, .50 + r.random() * .08, .12 + r.random() * .05, 1.05 + r.random() * .4) if burn else dark(r))
            if last: b.box(light("#ffb43c", 1.6), (x, y, z + .64 + (h - .64) / 2), (w, .05, h - .64)); text(b, str(A * B_), x, y - .03, z + .64 + (h - .64) / 2, 1.5, plain("#1a1410", .5), .06)
            else: b.face(glass(), [(x - w / 2, y, z + .64), (x + w / 2, y, z + .64), (x + w / 2, y, z + h), (x - w / 2, y, z + h)], win=c, group="flat"); b.box(F_, (x, y - .03, z + .64 + (h - .64) / 2), (.07, .08, h - .64))
            for e in (-1, 1): b.box(F_, (x + e * (w / 2 - .04), y - .03, z + .64 + (h - .64) / 2), (.08, .1, h - .64))
            b.box(F_, (x, y - .03, z + .68), (w, .1, .08)); b.box(F_, (x, y - .03, z + h - .04), (w, .1, .08)); b.box(S, (x, -.02, z + .62), (w, .5, .10))
            if not burn and r.random() < .16: leaves(b, (x, -.05, z + .72), (w * .8, .4, .5), 40, r, s=.10)
    if head:
        P = [(X0, H), (X0 + A * cw, H), (X0 + A * cw, H - B_ * ch), (X0, H - B_ * ch), (X0, H)]; b.pipe(led("#ffb43c", 6), [(x, -.60, z) for x, z in P], .10, n=8); [b.box(metal("#c9472b", .4, .1), (X0 - mx / 2 - .1, -.62 - k * .02, top - .95), (1.5, .16, .30), (0, .785 - 1.57 * k, 0)) for k in (0, 1)]
        for i in range(n): text(b, str(i + 1), X0 + (i + .5) * cw, -.55, top - .95, 1.35, ENAMEL("#c9472b") if i == A - 1 else F_, .12)
        for i in range(m): text(b, str(i + 1), X0 - mx / 2 - .1, -.55, H - (i + .5) * ch, 1.25, ENAMEL("#c9472b") if i == B_ - 1 else F_, .12)
    for i in range(0, n + 1, 2): b.box(S, (X0 + i * cw, -.12, g0 / 2), (.8, .9, g0))                     # an arcade with shops
    b.box(S, (-W_ / 2 + .4, -.12, g0 / 2), (.8, .9, g0)); b.box(S, (W_ / 2 - .4, -.12, g0 / 2), (.8, .9, g0)); b.box(plain("#1a1613", .8), (0, 1.7, g0 / 2), (W_ - 1, .3, g0)); b.box(light("#ffcf96", 3.4), (0, .9, g0 - .35), (W_ - 2, .5, .06)); q = cw - .6
    for i in range(n // 2):
        x = X0 + (i * 2 + 1) * cw; b.face(glass(), [(x - q, 1.3, .5), (x + q, 1.3, .5), (x + q, 1.3, g0 - 1.5), (x - q, 1.3, g0 - 1.5)], win=(1, .56, .24, .55), group="flat"); [b.box(F_, (x + e * q, 1.26, g0 / 2 - .5), (.09, .1, g0 - 1.8)) for e in (-1, -.33, .33, 1)]; b.box(F_, (x, 1.26, .42), (q * 2 + .1, .14, .4)); awn(b, x, g0 - .5, q * 2 + .1, ("#efe7d8", ("#1f6f78", "#c9472b", "#d9a03a", "#5b3fb0", "#2f6f5e")[i]), 1.5)
    [b.box(plain("#c9c7c1", .5), (x * W_, d * .6, top - .1), (2, 1.6, 1.3)) for x in (-.2, .14)]; b.cyl(steel(), (W_ * .27, d * .5, top - .5), (W_ * .27, d * .5, top + 5), .05, n=8)
def count_house(b, cols, rows, style, seed=1, col="#f1ece0", ac_="#1f6f78"):
    """A house whose number is the number of its windows."""
    N = str(cols * rows); w = cols * 2.9; q, H = building("x", 0, 0, 0, w, 11, rows, style, blank="rl", seed=seed, over=dict(bay=2.9, lit=.34, ac=0), awns=[(-w / 2 + 2.9 * (i + .5) * (cols // 2) , 2.9 * (cols // 2) - .6, ("#efe7d8", ac_)) for i in range(2)] if cols % 2 == 0 else [(0, w - 2, ("#efe7d8", ac_))]); merge(b, q)
    for s in (-1, 1):
        with b.push(s * w / 2, 5.5, 0, s * math.pi / 2): text(b, N, 0, -.004, 4.2 + rows * 1.65, min(6.2, rows * 1.7), paint(col, .30), .012)
    blade(b, N, -w / 2 + .9, 4.9); blade(b, N, w / 2 - .9, 4.9)
def mosaic(b, t="לוח הכפל", k=.21):
    """A name in ceramic tiles, as in an old station: one square, and one square, and one square."""
    from PIL import Image, ImageDraw, ImageFont, features
    f = ImageFont.truetype(K.HERE + "/fonts/heb.ttf", 15); im = Image.new("L", (90, 24)); ImageDraw.Draw(im).text((2, 18), t if features.check("raqm") else t[::-1], font=f, fill=255, anchor="ls"); im = im.crop(im.getbbox()); a = np.asarray(im) > 120; r = random.Random(2)
    h, w = a.shape; m = 3; Hh, W_ = h + 2 * m, w + 2 * m; z0 = 1.25; Br = brick("#8a4a34", "#6a3528", "#b9a792"); S = STONE(); L = W_ * k; T = Hh * k; b.box(Br, (0, .35, (z0 + T + .3) / 2), (L + 1.0, .7, z0 + T + .3)); b.box(S, (0, .35, z0 + T + .38), (L + 1.4, 1.0, .22)); b.box(S, (0, .30, .22), (L + 1.3, 1.0, .44)); b.box(wood("#7a4f30", "#c08a58"), (0, -.42, .62), (L * .86, .62, .10)); [b.box(S, (x * L * .36, -.32, .30), (.35, .5, .6)) for x in (-1, 0, 1)]
    pale = [plain(c, .16, coat=1) for c in ("#f3ecdb", "#eee5d0", "#f7f2e6", "#e9e0ca")]; blue = [material("bulb", K._plain, c, .16, 0.0, 1.0, 0, 0.0, .5) for c in ("#0f5a66", "#14697a", "#0c4c5a")]; rim_ = [plain(c, .16, coat=1) for c in ("#c9472b", "#d9a03a")]
    b.box(plain("#8d857a", .9), (0, -.005, z0 + T / 2), (L, .03, T))
    for j in range(Hh):
        for i in range(W_): e = min(i, j, W_ - 1 - i, Hh - 1 - j); on = m <= j < m + h and m <= i < m + w and a[j - m, i - m]; b.box(rim_[(i + j) % 2] if e == 0 else r.choice(blue if on else pale), ((i - (W_ - 1) / 2) * k, -.03, z0 + (Hh - 1 - j + .5) * k), (k - .014, .035, k - .014))
def floor_table(b, k=1.5, n=10):
    """The whole table in the paving, to walk on. The square numbers, 1, 4, 9 and on to 100, are of brass."""
    A_ = [concrete("#d9d1c2"), concrete("#c7bdac")]; D = plain("#2b2f33", .5); b.box(concrete("#6f6862"), (0, 0, .0), (n * k + .5, n * k + .5, .05))
    for j in range(n):
        for i in range(n):
            x, y = (i - (n - 1) / 2) * k, ((n - 1) / 2 - j) * k; b.box(BRASS() if i == j else A_[(i + j) % 2], (x, y, .02), (k - .05, k - .05, .06))
            with b.push(x, y, .052, 0, -math.pi / 2): text(b, str((i + 1) * (j + 1)), 0, 0, 0, .78 if (i + 1) * (j + 1) < 100 else .62, D, .006)
def fruit_stand(b, seed=1):
    """Crates of fruit in even rows. The slate gives the rows and the columns, and leaves the rest to you."""
    Wd = wood("#6b4a30", "#b98a5c"); Cr = wood("#a87b48", "#e0b87c", .1); S = plain("#1d2624", .85); C = plain("#f1efe6", .9); b.box(Wd, (0, 0, .78), (4.5, 1.5, .10)); [b.box(Wd, (x, y, .38), (.12, .12, .76)) for x in (-2.1, 2.1) for y in (-.6, .6)]; b.box(Wd, (0, .1, .28), (4.2, 1.1, .06))
    for i, (rw, cl, c) in enumerate((((3, 4, "#e8862a"), (4, 5, "#7a2f52"), (2, 6, "#e6c23a")), ((4, 6, "#c43a2a"), (3, 3, "#6a9a3a"), (5, 5, "#e8862a")))[seed % 2]):
        x = (i - 1) * 1.48
        with b.push(x, -.12, .98, 0, .30):
            b.box(Cr, (0, 0, 0), (1.34, 1.06, .06)); [b.box(Cr, (0, s * .53, .10), (1.38, .05, .24)) for s in (-1, 1)]; [b.box(Cr, (s * .67, 0, .10), (.05, 1.06, .24)) for s in (-1, 1)]; dx, dy = 1.22 / cl, .96 / rw; q = min(dx, dy) * .47
            for j in range(rw):
                for k in range(cl): bead(b, plain(c, .42, coat=.25), ((k - (cl - 1) / 2) * dx, (j - (rw - 1) / 2) * dy, .05 + q), q, 14, 9)
        b.box(S, (x, -.80, .62), (.86, .04, .40), (-.12, 0, 0)); text(b, f"{rw} \u00d7 {cl}", x, -.835, .62, .30, C, .008)
    for x in (-2.25, 2.25): [b.cyl(metal("#22282c", .4, .2), (x, y, 0), (x, y, 2.75 if y < 0 else 3.15), .035, n=8) for y in (-.95, .75)]
    b.box(awning("#efe7d8", ("#c9472b", "#1f6f78")[seed % 2]), (0, -.15, 2.98), (4.9, 2.2, .04), (.22, 0, 0)); b.box(awning("#efe7d8", ("#c9472b", "#1f6f78")[seed % 2]), (0, -1.21, 2.63), (4.9, .03, .28)); b.cyl(light("#ffd9a0", 14), (0, 0, 2.55), (0, 0, 2.68), .12, .06, n=12)
def jet_rows(b, cols=6, rows=4, k=1.5):
    """Water that comes straight out of the paving, in rows."""
    b.box(tiles("#8f979c", "#7f878c", k / 2, k / 2), (0, 0, .01), (cols * k + .4, rows * k + .4, .05)); b.box(shallow("#5f8a90"), (0, 0, .02), (cols * k, rows * k, .045), group="flat")
    for j in range(rows):
        for i in range(cols): x, y = (i - (cols - 1) / 2) * k, (j - (rows - 1) / 2) * k; b.cyl(steel(), (x, y, .03), (x, y, .07), .16, n=16); jet(b, (x, y, .05), .9 + .5 * j, .045)
# ---- The place of shapes. The three houses under the roofs and the stands of the statues have the sizes of the game that is played there (packages/world, rooftops), which puts its own triangles on them.
ROOF_HOUSES = ((4.0, 2, 1), (3.6, 1, 2), (6.4, 3, 3))                          # width, windows, seed
ROOFS = (([(-2.0, 0), (2.0, 0), (-2.0, 2.9)], "#1f5fc4"), ([(-1.8, 0), (1.8, 0), (0, 3.0)], "#e2431f"), ([(-3.2, 0), (3.2, 0), (.6, 1.6)], "#6a2fc0"))      # one with a right angle, one with only sharp angles, one with a wide angle
def roof_house(b, i):
    """A low house with a flat top, for a roof to stand on."""
    w, n, seed = ROOF_HOUSES[i]; Wm = (brick("#cbb694", "#b39b78", "#d8cdb9"), brick(), plaster("#e9e6df", .3))[i]; r = random.Random(seed); H = 3.3; F = metal("#1b1f24", .35, 0.0); d = 4.2; bw = w / n; dr = n // 2 if n % 2 else 0
    for k in range(n + 1): b.box(Wm, (max(-w / 2 + .15, min(w / 2 - .15, -w / 2 + k * bw)), .2, H / 2), (.62 if 0 < k < n else .34, .4, H))
    b.box(Wm, (0, .194, H - .25), (w, .4, .5))
    for k in range(n):
        q = -w / 2 + (k + .5) * bw; ww = bw - .5
        if k == dr:
            b.box(plain("#ffc21f" if i != 1 else "#1f6f78", .4, coat=.4), (q, .26, 1.15), (min(ww, 1.1), .08, 2.3)); b.box(F, (q, .22, 2.55), (ww, .08, .5)); b.box(concrete(), (q, -.3, .06), (1.5, .8, .14)); b.cyl(steel(), (q + .36, .20, 1.0), (q + .36, .20, 1.3), .025, n=6)
            [b.box(F, (q + s * (ww / 2 + min(ww, 1.1) / 2) / 2, .26, 1.2), (max(.02, ww / 2 - min(ww, 1.1) / 2), .08, 2.6)) for s in (-1, 1)]
        else: b.box(Wm, (q, .19, .4), (bw - .03, .4, .8)); window(b, q, .8, ww, H - 1.3, .2, F, None, "loft", .7, r=r)
    for s in (-1, 1):
        with b.push(s * w / 2, d / 2, 0, s * math.pi / 2): b.box(Wm, (0, .2, H / 2), (d, .4, H))
    b.box(Wm, (0, d - .2, H / 2), (w, .4, H)); b.box(concrete("#c9c2b4"), (0, d / 2 - .08, H), (w + .22, d + .3, .10))
def tri_roof(b, i, d=4.2):
    """A roof that is a triangle with a true angle in it."""
    pts, col = ROOFS[i]; Rm = metal(col, .32, .08); cx, cz = sum(p[0] for p in pts) / 3, sum(p[1] for p in pts) / 3
    b.prism(plaster("#f0ece2", .25), pts, .08, d); b.prism(glass(), [(cx + (x - cx) * .62, cz + (z - cz) * .62) for x, z in pts], .04, .09, group="flat")
    for k in range(3):
        (x0, z0), (x1, z1) = pts[k], pts[(k + 1) % 3]; L = math.hypot(x1 - x0, z1 - z0); a = math.atan2(z1 - z0, x1 - x0); up = k != 0; t = .22 if up else .16; e = .5 if up else .3; nx, nz = math.sin(a), -math.cos(a)
        b.box(Rm, ((x0 + x1) / 2 + nx * t / 2, d / 2 - .1, (z0 + z1) / 2 + nz * t / 2), (L + t * 1.2, d + e, t), (0, -a, 0))
        if up: [b.box(Rm, ((x0 + x1) / 2 + nx * (t + .02) + math.cos(a) * q, d / 2 - .1, (z0 + z1) / 2 + nz * (t + .02) + math.sin(a) * q), (.05, d + e, .07), (0, -a, 0)) for q in (-L / 2 + j * .45 for j in range(int(L / .45) + 1))]
STATUES = (([(-1.7, .1), (1.3, .5), (-.5, 2.9)], "#19b5bd"), ([(-1.5, 0), (1.5, 0), (-1.5, 2.6)], "#ff5a3c"), ([(-1.9, .9), (1.9, 0), (.1, 1.5)], "#ffc21f"))      # the wide angle is far from a right one, so it is seen at once
def statue_stand(b):
    """What a statue stands on. The game puts its own triangle on it."""
    b.box(concrete("#d3cbbd"), (0, 0, .42), (2.3, 1.3, .84)); b.box(concrete("#ece6da"), (0, 0, .80), (2.6, 1.6, .12))
def statue(b, i):
    """A triangle as big as a person, on its stand."""
    pts, col = STATUES[i]; m = min(z for _, z in pts); P_ = [(x, z - m + .86) for x, z in pts]; cx, cz = sum(p[0] for p in P_) / 3, sum(p[1] for p in P_) / 3
    M = metal(col, .3, .05); b.prism(M, P_, -.22, .22); [b.prism(plaster("#f4efe4", .2), [(cx + (x - cx) * .66, cz + (z - cz) * .66) for x, z in P_], s * .24 - .02, s * .24 + .02) for s in (-1, 1)]
def art_brick_wall(b, L=13.0, h=2.6, arts=("sigma", "pi", "tags1")):
    """A low wall of brick to paint on."""
    b.box(brick(), (0, 0, h / 2), (L, .4, h)); b.box(concrete("#c2baac"), (0, 0, h + .04), (L + .2, .62, .16)); [b.pic(image(a, "brick", .35), ((i - 1) * L * .32, -.2, h * .5), L * .25, h * .82) for i, a in enumerate(arts)]
def shape_wall(b, L=13.0, h=2.6):
    """The same low wall, with a row of big shapes laid in it. The row has an order, and the last place is still empty."""
    b.box(brick(), (0, 0, h / 2), (L, .4, h)); b.box(concrete("#c2baac"), (0, 0, h + .04), (L + .2, .62, .16)); W_ = plain("#f4efe4", .5); C_ = ("#e2532f", "#f0b429", "#1fa3ab", "#6a3fc0", "#d2457c")
    for i, n in enumerate((3, 4, 5, 6, 7, 0)):
        x = -5.3 + i * 2.12; f = lambda R: [(x + math.cos(math.pi / 2 + math.pi / max(n, 1) * (n % 2 == 0) + TAU * k / max(n, 24 * (n == 0))) * R, 1.3 + math.sin(math.pi / 2 + math.pi / max(n, 1) * (n % 2 == 0) + TAU * k / max(n, 24 * (n == 0))) * R) for k in range(n or 24)]
        b.prism(W_, f(.98), -.235, -.20); b.prism(plain(C_[i], .5) if n else plain("#3a3d46", .8), f(.80), -.25, -.23)
def hive_house(b):
    """The honeycomb tower, with a six-sided way in."""
    hive(b, 8.5, 26, 22, 1); G = metal("#e8a72c", .3, .05); hx = lambda R: [(math.cos(math.pi / 6 + TAU * i / 6) * R, 1.75 + math.sin(math.pi / 6 + TAU * i / 6) * R) for i in range(6)]
    b.prism(G, hx(2.25), -9.7, -7.2); b.prism(plain("#1d2226", .5), hx(1.95), -9.76, -9.5); [b.box(plain("#ffd58a", .5, em=1.2), (s * .74, -9.80, 1.45), (1.34, .06, 2.6)) or b.cyl(steel(), (s * .16, -9.88, 1.2), (s * .16, -9.88, 1.7), .03, n=6) for s in (-1, 1)]; b.box(concrete("#d6cfc2"), (0, -10.1, .06), (4.6, 1.6, .12))
def pyramid_house(b):
    """The glass pyramid, with a way in that is a triangle too."""
    pyramid(b, 19, 15.5); G = gold(); T_ = [(-2.3, 0), (2.3, 0), (0, 4.0)]; b.prism(G, T_, -10.6, -7.0); b.prism(plain("#12343a", .4), [(x * .86, .0 + z * .86) for x, z in T_], -10.66, -10.4); [b.prism(plain("#ffd58a", .5, em=1.2), [(s * .06, .05), (s * 1.0, .05), (s * 1.0, 1.55), (s * .06, 2.9)], -10.72, -10.62) for s in (-1, 1)]
def loop_gate(b): mobius(b, 9, 4.6)
def corner_cube(b): tipcube(b, 7.0, col="#e2532f")
def tent(b, i, R=4.4, h=8.2):
    """A tent of six flat triangles of cloth, open in front."""
    n = 6; A, B_, E = (("#e2532f", "#f4ead6", "#f0b429"), ("#1f8f96", "#f4ead6", "#5b35a0"))[i]; P0 = [(math.cos(-math.pi / 2 - math.pi / n + TAU * k / n) * R, math.sin(-math.pi / 2 - math.pi / n + TAU * k / n) * R) for k in range(n)]; top = Vector((0, 0, h)); M = metal("#22282c", .4, .2)
    for k in range(n):
        p, q = Vector((*P0[k], .02)), Vector((*P0[(k + 1) % n], .02)); at_ = lambda a, v: p.lerp(q, a).lerp(top, v); c1, c2 = (A, B_) if k % 2 == 0 else (B_, A)
        if k == 0:                                                          # the way in is a triangle too
            d0, d1, d2 = at_(.24, 0), at_(.76, 0), at_(.5, .46); [b.face(plain(c1, .85), f, group="flat") for f in ([p, d0, d2, top], [d1, q, top, d2])]; inn = Vector((0, .9, 0)); b.face(plain("#ffd58a", .5, em=1.0), [d0 + inn, d1 + inn, d2 + inn * .6], group="flat"); [b.cyl(plain(E, .5), a, c, .06, n=6) for a, c in ((d0, d2), (d1, d2))]
        else:
            m0, m1, m2 = at_(.5, 0), (at_(0, .5)), (at_(1, .5)); b.face(plain(c1, .85), [p, m0, m1], group="flat"); b.face(plain(c1, .85), [m0, q, m2], group="flat"); b.face(plain(c2, .85), [m0, m2, m1], group="flat"); b.face(plain(c1, .85), [m1, m2, top], group="flat")
    for k in range(n): e = Vector((*P0[k], 0)); b.cyl(M, e, e + (top - e) * 1.12, .07, .04, n=8)
    b.slab(wood(), [(x * .97, y * .97) for x, y in P0], .0, .05, group="b")
def protractor(b, R=4.4, wd=1.15):
    """A gate that is half a circle, with a line for every ten degrees and a number for every thirty."""
    Y = metal("#f2c230", .3, .05); K_ = plain("#1d2226", .6); n = 60; P_ = [(math.cos(math.pi * i / n) * R, math.sin(math.pi * i / n) * R) for i in range(n + 1)] + [(math.cos(math.pi * i / n) * (R - wd), math.sin(math.pi * i / n) * (R - wd)) for i in range(n, -1, -1)]
    b.prism(Y, P_, -.22, .22); [b.box(concrete("#d3cbbd"), (s * (R - wd / 2), 0, .10), (wd + .7, 1.2, .24)) for s in (-1, 1)]
    for i in range(1, 36):
        a = math.pi * i / 36; L = .42 if i % 6 == 0 else .30 if i % 2 == 0 else .17; q = R - .06 - L / 2; [b.box(K_, (math.cos(a) * q, s * .225, math.sin(a) * q), (L, .015, .035 if i % 2 else .05), (0, -a, 0)) for s in (-1, 1)]
    for i in range(0, 7):
        a = math.pi * i / 6; q = R - .80; h = .26; z = max(.42, math.sin(a) * q - h / 2)
        for s in (-1, 1):
            with b.push(0, 0, 0, 0 if s < 0 else math.pi): text(b, str(180 - 30 * i if s > 0 else 180 - 30 * i), math.cos(a) * q, -.235, z, h, K_, .012)
def big_compass(b):
    """A drawing compass as tall as a lamp, on the circle that it has just drawn."""
    S = metal("#d9dde0", .25, .05, .6); O_ = plain("#ff6a3c", .35, coat=.6); K_ = plain("#1d2226", .6); top = (0, 0, 5.4); f0, f1 = (0, 0, 0), (2.6, 0, .0); top = (1.0, 0, 5.4)
    b.cyl(S, (.02, 0, .35), (top[0] - .06, 0, 5.2), .07, .15, n=10); b.cyl(K_, f0, (.05, 0, .4), .01, .05, n=8); b.cyl(S, (2.32, 0, 1.0), (top[0] + .06, 0, 5.2), .07, .15, n=10); b.cyl(plain("#ffc21f", .4), (2.55, 0, .22), (2.22, 0, 1.35), .11, .11, n=6); b.cyl(wood(), (2.6, 0, 0), (2.55, 0, .22), .01, .11, n=6)
    b.cyl(O_, (1.0, -.24, 5.3), (1.0, .24, 5.3), .42, n=24); b.cyl(S, (1.0, -.28, 5.3), (1.0, .28, 5.3), .14, n=16); b.cyl(O_, (1.0, 0, 5.6), (1.0, 0, 6.4), .10, .12, n=12); b.cyl(S, (.55, 0, 3.0), (1.62, 0, 3.0), .035, n=8); b.cyl(O_, (1.08, 0, 2.86), (1.08, 0, 3.14), .15, n=16)
    b.pipe(plain("#f4f2ea", .6), [(math.cos(t) * 2.6, math.sin(t) * 2.6, .0) for t in [TAU * i / 60 for i in range(61)]], .03, n=5)
def ruler_bench(b):
    """A bench: the seat is a ruler, and it stands on two set squares."""
    W_ = wood("#b98a4a", "#ecc98a", .3); K_ = plain("#1d2226", .6); b.box(W_, (0, 0, .50), (4.0, .62, .09))
    for i in range(41): L = .22 if i % 10 == 0 else .16 if i % 5 == 0 else .10; b.box(K_, (-1.95 + i * .0975, -.29 + L / 2, .548), (.014, L, .004)); i % 10 == 0 and i not in (0, 40) and text(b, str(i), -1.95 + i * .0975, -.318, .468, .06, K_, .006)
    for s in (-1, 1): b.prism(plain("#19b5bd" if s < 0 else "#ff5a3c", .35, coat=.6), [(s * 1.3 - .42, .0), (s * 1.3 + .42, .0), (s * 1.3 - s * .42, .455)], -.24, .24)
KITE = {"square": [(-.42, -.42), (.42, -.42), (.42, .42), (-.42, .42)], "rhombus": [(0, -.62), (.42, 0), (0, .62), (-.42, 0)], "kite": [(0, -.72), (.44, .16), (0, .52), (-.44, .16)], "triangle": [(-.55, -.34), (.55, -.34), (0, .56)], "hexagon": [(math.cos(TAU * i / 6) * .5, math.sin(TAU * i / 6) * .5) for i in range(6)]}
def kite_stall(b):
    """A stall of kites. Every kite is a shape with a name, and one hook is still empty."""
    Wd = wood("#6b4a30", "#b98a5c"); M = metal("#22282c", .4, .2); b.box(Wd, (0, 0, .82), (4.2, 1.0, .10)); [b.box(Wd, (x, y, .40), (.12, .12, .80)) for x in (-1.95, 1.95) for y in (-.4, .4)]; b.box(Wd, (0, .1, .28), (4.0, .8, .06)); b.box(Wd, (0, -.48, .5), (4.2, .05, .55))
    for x in (-2.1, 2.1): [b.cyl(M, (x, y, 0), (x, y, 3.0 if y < 0 else 3.4), .04, n=8) for y in (-.55, .95)]
    b.box(awning("#efe7d8", "#e0a33a"), (0, .1, 3.24), (4.7, 1.9, .04), (.22, 0, 0)); b.box(awning("#efe7d8", "#e0a33a"), (0, -.82, 2.93), (4.7, .03, .28)); b.cyl(M, (-2.1, .1, 2.72), (2.1, .1, 2.72), .025, n=6)
    for i, (k, c, e) in enumerate((("square", "#e2431f", "#f4efe4"), ("rhombus", "#1f8f96", "#ffc21f"), ("kite", "#6a2fc0", "#f4efe4"), (None, "", ""), ("triangle", "#ffc21f", "#1d2f45"), ("hexagon", "#d8347a", "#f4efe4"))):
        x = -1.72 + i * .69 + (.05 if i > 2 else 0); b.cyl(M, (x, .1, 2.46), (x, .1, 2.72), .012, n=5)
        if k: P_ = [(x + a * .72, 1.92 + z * .72) for a, z in KITE[k]]; cx, cz = sum(p[0] for p in P_) / len(P_), sum(p[1] for p in P_) / len(P_); b.prism(plain(c, .6), P_, .07, .10); b.prism(plain(e, .6), [(cx + (a - cx) * .45, cz + (z - cz) * .45) for a, z in P_], .05, .075)
    for i in range(5): b.cyl(plain(("#e2431f", "#1f8f96", "#ffc21f", "#6a2fc0", "#f4efe4")[i], .6), (-1.6 + i * .8, -.1, .87), (-1.6 + i * .8, -.1, 1.12), .13, n=12)
def flying_kite(b, k="kite", c="#6a2fc0", e="#f4efe4"): P_ = [(a * 1.6, z * 1.6) for a, z in KITE[k]]; b.prism(plain(c, .6), P_, -.02, .02); b.prism(plain(e, .6), [(a * .45, z * .45) for a, z in P_], -.035, .035)
def letters_on_shapes(b):
    """The name of the place: every letter stands on a shape of its own."""
    from future import poly
    C_ = ["#e2532f", "#f0b429", "#1fa3ab", "#6a3fc0", "#d2457c", "#4f9f57", "#2f6fc4", "#e8862a"]; S_ = [poly(3, 1.35, math.pi / 2), poly(4, 1.12, math.pi / 4), poly(6, 1.02, 0), poly(40, .95), poly(5, 1.06, math.pi / 2), [(-1.1, -.75), (.75, -.75), (1.1, .75), (-.75, .75)], poly(8, 1.02, math.pi / 8), [(0, 1.3), (-.95, 0), (0, -1.3), (.95, 0)]]
    for i, c in enumerate("גאומטריה"):
        x = 7.2 - i * 2.06; z = 3.0 + math.sin(i * 1.15) * .45; b.cyl(steel("#d8dde0"), (x, .1, 0), (x, .1, z), .08, n=12); W_ = plain("#f4efe4", .5)
        b.prism(W_, [(x + a * 1.0, z + q * 1.0) for a, q in S_[i]], -.20, .20); b.prism(plain(C_[i], .35, coat=.5), [(x + a * .88, z + q * .88) for a, q in S_[i]], -.24, -.18); text(b, c, x, -.25, z - (.26 if i == 0 else 0), .82, W_, .03)

# ---- The living garden. What is built here is built the way living things are: right-handed threads, pairs that fit, a room for every job
PAIRS = (("#e2502f", "#f0b429"), ("#2f9e5b", "#2f6fc4"))                          # A with T, G with C, and never another way
def spin(f, n=24, k=12, mat=None): return lambda b, m=None: surf(b, m or mat, lambda u, v: (math.cos(u * math.tau) * f(v)[0], math.sin(u * math.tau) * f(v)[0], f(v)[1]), n, k)
def dna_tower(b, R=3.5, H=17.0, turns=1.75):
    """A double thread with a lookout on top. The threads turn to the right, as they do in us, and every rung is one of the two pairs."""
    r = random.Random(9); p = lambda t, a, q=1.0, z=0: (math.cos(t * turns * math.tau + a) * R * q, math.sin(t * turns * math.tau + a) * R * q, .4 + t * H + z); S_ = plain("#eef0ea", .3, coat=.8); n = 21
    b.cyl(concrete("#cfcabb"), (0, 0, 0), (0, 0, .4), 5.0, n=48); b.cyl(plain("#dfe3dc", .35, coat=.5), (0, 0, .4), (0, 0, H + .4), .42, n=20)
    for a in (0, math.pi): b.pipe(S_, [p(i / 72, a) for i in range(73)], .34, n=10)
    for i in range(n):
        t = (i + .5) / n; c = PAIRS[r.random() < .5]; c = c[::-1] if r.random() < .5 else c
        for a, q in ((0, c[0]), (math.pi, c[1])): x, y, z = p(t, a, .5); b.cyl(plain(q, .35, coat=.6), (x * .22, y * .22, z), (x * 1.94, y * 1.94, z), .20, n=10); b.cyl(plain("#f6f1e2", .4), (x * .20, y * .20, z), (x * .30, y * .30, z), .26, n=10)
    z0 = H + .2; top = [(.5, z0), (3.0, z0 + .5), (4.6, z0 + 1.5), (4.9, z0 + 2.3)]; b.pipe(plain("#6fd0c0", .3, em=2.5), [(math.cos(math.tau * i / 48) * 4.95, math.sin(math.tau * i / 48) * 4.95, z0 + 2.3) for i in range(49)], .10, n=6)
    line = lambda P: lambda v: (lambda i, g: (P[i][0] + (P[i + 1][0] - P[i][0]) * g, P[i][1] + (P[i + 1][1] - P[i][1]) * g))(min(len(P) - 2, int(v * (len(P) - 1))), v * (len(P) - 1) - min(len(P) - 2, int(v * (len(P) - 1))))
    spin(line(top), 36, 6)(b, S_); spin(lambda v: (4.5 * math.cos(v * 1.57) ** .75, z0 + 2.4 + 3.5 * math.sin(v * 1.57)), 36, 9)(b, plain("#2b4a58", .12, coat=1))
    for i in range(12): a = math.tau * i / 12; b.pipe(S_, [(math.cos(a) * 4.56 * math.cos(v * 1.57) ** .75, math.sin(a) * 4.56 * math.cos(v * 1.57) ** .75, z0 + 2.4 + 3.55 * math.sin(v * 1.57)) for v in [j / 8 for j in range(9)]], .10, n=6)
    b.pipe(S_, [(math.cos(math.tau * i / 36) * 3.6, math.sin(math.tau * i / 36) * 3.6, z0 + 4.5) for i in range(37)], .10, n=6); b.cyl(BRASS(), (0, 0, z0 + 5.8), (0, 0, z0 + 7.2), .09, n=8); bead(b, plain("#9ff0dc", .3, em=4), (0, 0, z0 + 7.3), .28, 14, 9)
    b.box(plain("#d2457c", .4, coat=.4), (0, -4.98, 1.55), (1.5, .24, 2.3)); b.box(S_, (0, -4.9, 1.6), (2.0, .3, 2.75)); b.box(S_, (0, -4.0, 2.95), (2.0, 2.2, .2)); [b.box(S_, (x, -4.0, 1.6), (.2, 2.0, 2.6)) for x in (-.95, .95)]
def mushroom(b, h=7.0, R=3.6, col="#6a3fc0", seed=1):
    """A mushroom as tall as a house. Under its cap are gills, and that is where the light comes from."""
    r = random.Random(seed); S_ = plain("#efe6d2", .6); st = lambda v: (.42 + .5 * (1 - v) ** 3 + .16 * v ** 5, v * (h - .2)); spin(st, 18, 9)(b, S_); spin(lambda v: (.62 + .55 * v, h * .70 - .28 * v), 18, 3)(b, S_)
    spin(lambda v: (R * math.sin((1 - v) * 1.57), h - .1 + R * .50 * math.cos((1 - v) * 1.57)), 30, 7)(b, plain(col, .4, coat=.6)); spin(lambda v: (.4 + (R * .99 - .4) * v, h + .12 - .24 * v), 30, 2)(b, plain("#ffc46a", .5, em=.7))
    for i in range(30): a = math.tau * i / 30; c, s_ = math.cos(a), math.sin(a); b.face(plain("#ff9f4a", .5, em=.5), [(c * .5, s_ * .5, h + .10), (c * R * .96, s_ * R * .96, h - .10), (c * R * .90, s_ * R * .90, h - .34), (c * .5, s_ * .5, h - .16)], group="flat")
    for i in range(15): a, q = r.random() * 6.28, .25 + r.random() * .65; t = q * 1.57; bead(b, plain("#fff3d8", .5), (R * math.sin(t) * math.cos(a), R * math.sin(t) * math.sin(a), h - .1 + R * .50 * math.cos(t)), .14 + r.random() * .24, 10, 6)
CELL = 3.5
def round_cell(b):
    """A greenhouse built like the cell of an animal: a skin, a core that keeps the plan, power stations, and the folds where things are made."""
    R = CELL; S_ = plain("#e9ece4", .3, coat=.7); zc = R * .82; ring(b, concrete("#cfcabb"), (0, 0), R * .92, R * 1.12, 0, .42, 36); b.cyl(plain("#2c5a55", .5), (0, 0, .02), (0, 0, .16), R * .94, n=36)
    for i in range(8): a = math.pi * i / 8; b.pipe(S_, [(math.cos(a) * math.sin(t) * R, math.sin(a) * math.sin(t) * R, zc - math.cos(t) * R * .9) for t in [math.tau * k / 36 for k in range(37)] if zc - math.cos(t) * R * .9 > .2], .07, n=6) if False else None
    for i in range(10): a = math.tau * i / 10; b.pipe(S_, [(math.cos(a) * math.sin(t) * R, math.sin(a) * math.sin(t) * R, zc - math.cos(t) * R * .9) for t in [.62 + (3.14 - .62) * k / 12 for k in range(13)]], .075, n=6)
    for t in (1.15, 1.75, 2.35): b.pipe(S_, [(math.cos(a) * math.sin(t) * R, math.sin(a) * math.sin(t) * R, zc - math.cos(t) * R * .9) for a in [math.tau * k / 40 for k in range(41)]], .06, n=6)
    bead(b, plain("#c45fc8", .3, coat=.8, em=.6), (.5, .3, 2.5), 1.18, 26, 16); bead(b, plain("#ffd0f4", .4, em=2.5), (.35, -.62, 2.75), .42, 16, 10)
    for x, y, z, a, t in ((-1.9, -.7, 1.5, .5, .3), (-1.3, -1.1, 3.6, -.7, -.4), (1.9, -1.2, 1.3, 1.2, .5), (.2, -2.2, 1.0, 0, 0), (-1.6, 1.5, 2.6, .9, .4), (1.7, 1.5, 3.6, 2.1, .3)):      # the power stations, with their folds
        with b.push(x, y, z, a, 0, t): surf(b, plain("#f08a2f", .35, coat=.6), lambda u, v: ((v - .5) * 1.35, math.cos(u * math.tau) * .36 * math.sin(v * math.pi) ** .4, math.sin(u * math.tau) * .32 * math.sin(v * math.pi) ** .4), 14, 8); b.pipe(plain("#ffe0a0", .4, em=1.2), [(-.5 + i * .1, -.355, (.13 if i % 2 else -.13)) for i in range(11)], .035, n=5)
    for k in range(4): b.pipe(plain("#3fb0a0", .35, coat=.6), [(-1.9 + k * .30 + .10 * math.sin(t * 5), -.2 + t * .5, 2.0 + math.sin(t * 3.1) * (.9 - .1 * k)) for t in [i / 10 for i in range(11)]], .10, n=7)
    for k in range(4): b.pipe(plain("#f2c23c", .35, coat=.6), [(1.2 + math.sin(t) * (.95 - k * .14), -1.6 + .1 * k, 3.1 + k * .20 - math.cos(t) * .18) for t in [-1.2 + 2.4 * i / 8 for i in range(9)]], .085, n=7)
    b.box(S_, (0, -R * .98, 1.35), (1.7, .5, 2.7)); b.box(plain("#d2457c", .4, coat=.4), (0, -R * .98 - .27, 1.25), (1.25, .08, 2.3)); b.box(BRASS(), (.42, -R * .98 - .33, 1.25), (.07, .06, .34))
def leaf_cell(b, w=7.4, d=5.6, h=4.9):
    """A greenhouse built like the cell of a leaf. It has what the round one has, and three things more: a stiff wall, a big tank of water, and the green rooms that eat light."""
    G = plain("#5aa04a", .45, coat=.3); c = 1.3; P_ = [(-w / 2 + c, 0), (w / 2 - c, 0), (w / 2, c), (w / 2, d - c), (w / 2 - c, d), (-w / 2 + c, d), (-w / 2, d - c), (-w / 2, c)]
    b.slab(concrete("#cfcabb"), [(x * 1.05, y * 1.05 - .14) for x, y in P_], 0, .36); b.slab(plain("#2c5a45", .5), P_, .30, .40)
    for z in (.42, h): b.pipe(G, [(x, y, z) for x, y in P_ + P_[:1]], .24, n=8)
    for x, y in P_: b.cyl(G, (x, y, .3), (x, y, h), .24, n=10)
    for i in (1, 3, 5, 7): (x0, y0), (x1, y1) = P_[i], P_[(i + 1) % 8]; b.cyl(G, ((x0 + x1) / 2, (y0 + y1) / 2, .3), ((x0 + x1) / 2, (y0 + y1) / 2, h), .10, n=6)
    b.box(G, (0, d / 2, h + .02), (.24, d, .22)); b.box(G, (0, d / 2, h + .02), (w, .24, .22)); b.box(G, (-1.5, -.02, h * .5), (.12, .12, h)); b.box(G, (1.7, -.02, h * .5), (.12, .12, h))
    surf(b, plain("#58b8e0", .15, coat=1), lambda u, v: (.55 + math.cos(u * math.tau) * 1.75 * math.sin(v * math.pi) ** .6, d * .55 + math.sin(u * math.tau) * 1.45 * math.sin(v * math.pi) ** .6, 2.35 - math.cos(v * math.pi) * 1.6), 26, 14)
    bead(b, plain("#c45fc8", .3, coat=.8, em=.6), (-2.3, 1.7, 3.5), .82, 20, 12); bead(b, plain("#ffd0f4", .4, em=2.5), (-2.4, 1.02, 3.65), .28, 12, 8)
    for x, y, z, a in ((-2.5, 1.0, 1.1, .2), (-1.1, .9, .95, -.2), (2.7, 1.3, 1.2, .3), (2.8, 1.5, 3.6, -.4), (1.0, .7, 4.2, .1), (-.6, .8, 4.0, -.1), (2.6, 4.3, 2.3, .5), (-2.6, 4.2, 2.2, .1)):      # the green rooms, with their stacks
        with b.push(x, y, z, a): surf(b, plain("#3f9a3f", .35, coat=.6), lambda u, v: ((v - .5) * 1.25, math.cos(u * math.tau) * .34 * math.sin(v * math.pi) ** .45, math.sin(u * math.tau) * .40 * math.sin(v * math.pi) ** .45), 14, 8); [b.box(plain("#b8e65a", .4, em=.9), (-.32 + i * .32, -.33, (j - 1) * .15), (.22, .06, .09)) for i in range(3) for j in range(3)]
    b.box(G, (-.1, -.06, 1.35), (1.8, .4, 2.6)); b.box(plain("#f0b429", .4, coat=.4), (-.1, -.29, 1.25), (1.3, .08, 2.2)); b.box(BRASS(), (.34, -.35, 1.25), (.07, .06, .34))
def leaf_roof(b, L=9.0, w=4.6, h=4.6, col="#4f9a3a"):
    """A leaf to stand under. Its veins branch the way real ones do: from one to many, and nothing is far from water."""
    G = plain(col, .45, coat=.3); V_ = plain("#c4e07a", .4, em=.7); wd = lambda t: w / 2 * math.sin(math.pi * min(1, t * 1.02) ** .82) ** .8; sp = lambda t: (0, -L * .42 + L * t, h + .9 * math.sin(t * 2.6) - .4 * t); at = lambda t, s: (s * wd(t), sp(t)[1] + abs(s) * .55, sp(t)[2] - .55 * abs(s) ** 1.6)
    P = lambda u, v: at(v, u * 2 - 1); surf(b, G, P, 12, 16); surf(b, G, lambda u, v: tuple(q - (.05 if i == 2 else 0) for i, q in enumerate(P(1 - u, v))), 12, 16); b.pipe(V_, [sp(i / 14)[:2] + (sp(i / 14)[2] - .02,) for i in range(15)], .11, n=7)
    for i in range(1, 8):
        t = i / 8.5
        for s in (-1, 1): b.pipe(V_, [at(t + .05 * k / 5, s * .96 * k / 5)[:2] + (at(t + .05 * k / 5, s * .96 * k / 5)[2] - .02,) for k in range(6)], .045, n=5)
    b.pipe(plain("#6f8a3a", .6), [(0, -L * .42 + .1, h), (0, -L * .47, h * .8), (0, -L * .47 - .1, h * .4), (0, -L * .44, 0)], .16, n=9); b.pipe(plain("#6f8a3a", .6), [(0, L * .12, h + .8), (0, L * .10, h * .5), (.0, L * .06, 0)], .13, n=9)
def whale_ribs(b, n=9, gap=1.45):
    """The bones of a whale, to walk through. Every rib has its twin on the other side, and every pair hangs from a bone of its own."""
    B_ = plain("#efe6d0", .6); L = (n - 1) * gap; D = concrete("#b9b1a4"); top = lambda y: 5.2 + .7 * math.sin(math.pi * (y / L + .5))
    for i in range(n):
        y = -L / 2 + i * gap; k = .72 + .28 * math.sin(math.pi * (i + 1.2) / (n + 1.4)); z = top(y); b.cyl(B_, (0, y - .42, z), (0, y + .42, z), .36, n=12); b.box(B_, (0, y, z + .62), (.14, .5, .9)); [b.box(B_, (s * .6, y, z + .10), (.9, .32, .16), (0, -s * .25, 0)) for s in (-1, 1)]
        for s in (-1, 1): P = [(s * (3.05 * k * math.sin(t) ** .8 + .1), y + .55 * (1 - math.cos(t)) * .5, max(.0, z * .5 + z * .5 * math.cos(t) * 1.02)) for t in [2.75 * j / 14 for j in range(1, 15)]]; b.pipe(B_, P, .155, n=8); b.cyl(D, (P[-1][0], P[-1][1], 0), (P[-1][0], P[-1][1], .30), .36, n=12)
    for j in range(1, 6): y = L / 2 + .3 + j * .85; b.cyl(B_, (0, y - .3, top(L / 2) - .28 * j), (0, y + .3, top(L / 2) - .28 * j - .1), .34 - .045 * j, n=10)
    y0 = -L / 2 - .7; surf(b, B_, lambda u, v: (math.cos(u * math.tau) * (1.25 - .95 * v ** .8), y0 - 4.6 * v, 5.0 + math.sin(u * math.tau) * (.85 - .62 * v) - .55 * v ** 2), 18, 10)
    for s in (-1, 1): b.pipe(B_, [(s * (1.15 + .95 * math.sin(math.pi * t) - .85 * t), y0 + .2 - 5.0 * t, 4.4 - 1.1 * math.sin(math.pi * t * .9) - .2 * t) for t in [j / 12 for j in range(13)]], .17, n=8); bead(b, plain("#2a2622", .8), (s * .93, y0 - 1.0, 4.98), .26, 12, 8); b.cyl(metal("#3a3f44", .4, .2), (s * 1.3, y0 - 2.3, 0), (s * .9, y0 - 2.3, 4.2), .06, n=7)
def microscope(b):
    """A microscope as tall as two people. On its table lies a slide, and on the round screen beside it is what it sees."""
    W_ = plain("#eceee8", .35, coat=.6); D = metal("#2a3036", .4, .2); T = plain("#1fa3ab", .35, coat=.5); b.box(D, (0, .5, .22), (2.6, 3.4, .44)); b.pipe(W_, [(0, 1.75, .4), (0, 2.05, 1.6), (0, 2.0, 3.2), (0, 1.5, 4.5), (0, .7, 5.0)], .34, n=12); b.box(D, (0, .3, 2.05), (2.2, 1.9, .20)); b.box(W_, (0, 1.6, 2.0), (.7, 1.2, .5)); b.box(plain("#bfe6ee", .1, coat=1), (0, .1, 2.18), (1.7, .55, .05)); b.cyl(plain("#d2457c", .4, em=1.0), (0, .1, 2.2), (0, .1, 2.23), .2, n=18)
    b.cyl(W_, (0, .35, 4.2), (0, .55, 6.0), .42, n=20); b.cyl(D, (0, .56, 6.0), (0, .68, 6.6), .34, .40, n=20); b.cyl(T, (0, .30, 3.7), (0, .35, 4.2), .55, n=22)
    for a, l in ((0, .95), (2.1, .7), (4.2, .75)): dx, dy = math.sin(a) * .28, -math.cos(a) * .28; b.cyl(BRASS(), (dx, .28 + dy, 3.75), (dx * 1.5, .22 + dy * (1.0 if a == 0 else 1.5), 3.75 - l), .15, .10, n=12)
    [b.cyl(T, (s * .34, 1.75, 2.9), (s * .62, 1.75, 2.9), .34, n=20) for s in (-1, 1)]; b.cyl(plain("#fff2c0", .4, em=4), (0, .1, .46), (0, .1, .8), .34, .2, n=16)
    b.cyl(D, (2.7, .6, 0), (2.7, .6, 1.6), .10, n=10); b.cyl(W_, (2.7, .72, 2.9), (2.7, .48, 2.9), 1.42, n=44); b.cyl(plain("#123a44", .3, em=.3), (2.7, .49, 2.9), (2.7, .44, 2.9), 1.24, n=44); r = random.Random(4)
    for x, z, q in ((-.45, .35, .40), (.42, .42, .36), (.0, -.42, .46), (-.72, -.40, .25), (.70, -.30, .27), (0, .86, .22)): b.cyl(plain("#6fd0a0", .4, em=.8), (2.7 + x, .44, 2.9 + z), (2.7 + x, .42, 2.9 + z), q, n=20); b.cyl(plain("#c45fc8", .4, em=1.2), (2.7 + x + .05, .42, 2.9 + z), (2.7 + x + .05, .40, 2.9 + z), q * .36, n=14)
def grown_sign(b):
    """The name of the place. The letters grow on a fence like a climbing plant."""
    from shapely import affinity
    Wd = wood("#6b4a30", "#a8845c"); G = plain("#8fd45a", .4, em=1.3); L = 10.6; r = random.Random(6); T = affinity.translate(glyphs("ביולוגיה", 2.3), 0, 2.75)
    for x in (-L / 2, -L / 6, L / 6, L / 2): b.box(Wd, (x, .16, 2.0), (.18, .16, 4.2))
    for z in (.9, 2.0, 3.6): b.box(Wd, (0, .10, z), (L + .5, .07, .10))
    solid(b, plain("#1f4a3a", .5), T.buffer(.07), -.02, .06); solid(b, G, T, -.12, -.02); [leaves(b, (x, .05, .1), (1.6, .7, 1.6), 90, r, ("#2f6a34", "#7fbf4a"), .13) for x in (-4.4, -2.2, 0, 2.2, 4.4)]
    for i in range(46): x = (r.random() - .5) * L; z = 1.0 + r.random() * 2.9; K.one_leaf(b, leaf("#3f8a3a", "#a8e05a"), (x, -.12, z), .16 + r.random() * .08, r)
    for x in (-4.7, -1.5, 1.6, 4.8): b.pipe(plain("#4f8a3a", .6), [(x + .25 * math.sin(k * 1.3), .02, k * .42) for k in range(10)], .035, n=5)
def life_circle(b, R=4.4):
    """Egg, caterpillar, chrysalis, butterfly, and round again: a picture in the ground with four equal parts."""
    St = lambda c: concrete(c); disc(b, St("#d8cfbc"), (0, 0), R, 64, .012); ring(b, St("#8f9a8a"), (0, 0), R, R + .35, -.05, .02, 64); G = plain("#4f9a3a", .5); [b.box(St("#8f9a8a"), (math.cos(a) * R * .60, math.sin(a) * R * .60, .02), (R * .78, .12, .02), (0, 0, a)) for a in (0, Q_, 2 * Q_, 3 * Q_)]; b.cyl(St("#8f9a8a"), (0, 0, 0), (0, 0, .03), .95, n=36); E = [(-1, 1), (1, 1), (1, -1), (-1, -1)]; q = R * .50
    P = lambda x, y, pts, c, z=.03: b.slab(plain(c, .5), [(x + u, y + v) for u, v in pts], .0, z, group="flat"); o = lambda rx, ry, n=22: [(math.cos(math.tau * i / n) * rx, math.sin(math.tau * i / n) * ry) for i in range(n)]
    x, y = -q, q; P(x, y, [(-1.0, -.5), (-.2, -.75), (.8, -.3), (1.0, .4), (.2, .7), (-.7, .3)], "#4f9a3a"); [P(x + a * .24 - .1, y + e * .24, o(.13, .13), "#f6e9b0", .05) for a, e in ((-1, 0), (0, .2), (1, .3), (-.4, -.9), (.6, -.7))]
    x, y = q, q; [P(x - .95 + i * .36, y + .16 * math.sin(i * 1.1), o(.27, .30), ("#8fc43a", "#e8c12c")[i % 2], .04 + .004 * i) for i in range(6)]; P(x + 1.0, y - .1, o(.30, .32), "#e2502f", .08)
    x, y = q, -q; P(x, y, [(-1.1, .62), (1.1, .80), (1.1, .68), (-1.1, .50)], "#7a5232"); P(x, y, [(0, .72), (.36, .3), (.40, -.2), (.16, -.85), (0, -1.0), (-.18, -.8), (-.40, -.1), (-.30, .4)], "#5fb08a", .05); [P(x, y + e, [(-.32, 0), (.32, .03), (.32, -.03), (-.32, -.06)], "#3f8a6a", .06) for e in (-.4, -.1, .2)]
    x, y = -q, -q; [P(x, y, [(s * .08, .10), (s * .5, .85), (s * 1.15, .80), (s * 1.10, .15), (s * .5, -.02)], "#f08a2f", .045) or P(x, y, [(s * .08, .0), (s * .85, -.08), (s * .90, -.6), (s * .45, -.85), (s * .1, -.35)], "#d2457c", .045) or P(x + s * .82, y + .55, o(.15, .15), "#ffe9b0", .06) for s in (-1, 1)]; P(x, y, o(.09, .62), "#2a2622", .07)
    for i in range(4): a = math.pi / 2 - i * math.pi / 2; c, s_ = math.cos(a) * 1.0 * 0 + math.cos(a) * R * .97, math.sin(a) * R * .97; t = a - math.pi / 2; P(c * .82, s_ * .82, [(math.cos(t) * u - math.sin(t) * v, math.sin(t) * u + math.cos(t) * v) for u, v in ((-.34, .26), (.34, 0), (-.34, -.26))], "#c9472b", .05)
Q_ = math.pi / 2

# ---- The street of words. Letters are things here: they are cast in metal, set in a row and printed
WORDS = {"every": ("כל", "Every", "#d9482b"), "word": ("מילה", "word", "#1a8f96"), "opens": ("פותחת", "opens", "#e29a1f"), "door": ("דלת", "door", "#2c62b8"), "new": ("חדשה", "a new", "#7a3fb0")}      # the same word has the same colour in both languages
LEAD = lambda: metal("#6f7680", .42, .3); PAPER = lambda: plain("#f7f0de", .85)
def backwards(t, h):
    """A letter as it is cast: the wrong way round, so that it prints the right way."""
    from shapely import affinity
    return affinity.scale(glyphs(t, h), -1, 1, origin=(0, 0))
def slug(b, t, x, y, w=1.1, h=1.9, d=1.1, a=0.0, tz=0.0):
    """One piece of type: a block of metal with a notch, and a letter that stands out of its face."""
    with b.push(x, y, tz, a): L = LEAD(); b.box(L, (0, 0, h / 2), (w, d, h)); b.box(plain("#23272d", .7), (0, -d / 2 - .004, h * .16), (w * .98, .02, .10)); solid(b, metal("#b9bfc6", .3, .1), affinity_(backwards(t, h * .62), 0, h * .60), -d / 2 - .14, -d / 2)
def affinity_(g, x, z):
    from shapely import affinity
    return affinity.translate(g, x, z)
def type_sign(b):
    """The name of the place, set in metal type in a printer's stick, and over it the sheet it printed. In the type the word runs the other way."""
    M = metal("#c08a3a", .32, .15, 1.0); Wd = wood("#5b3a22", "#94683f"); T = "שפות"; [b.box(Wd, (x, .25, .5), (.3, .9, 1.0)) for x in (-3.4, 3.4)]; b.box(M, (0, .1, 1.08), (8.2, 1.5, .16)); b.box(M, (0, .80, 1.95), (8.2, .12, 1.9)); b.box(M, (-4.04, .1, 1.8), (.12, 1.5, 1.4)); b.box(M, (3.1, .1, 1.8), (.16, 1.5, 1.4)); b.cyl(M, (3.1, -.7, 1.8), (3.1, -.95, 1.8), .26, n=6)
    for i, c in enumerate(T): slug(b, c, -3.05 + i * 1.72, .05, 1.62, 2.1, 1.2, 0, 1.16)      # read from left to right, because it is a mirror
    [b.cyl(Wd, (x, .55, 1.0), (x, .55, 6.9), .10, n=10) for x in (-3.7, 3.7)]; b.cyl(Wd, (-4.1, .55, 6.75), (4.1, .55, 6.75), .09, n=10); f = lambda u, v: ((u - .5) * 6.9, .42 - .10 * math.sin(u * 9) * (1 - v) - .16 * math.sin(v * 3.1), 4.0 + 2.66 * v); surf(b, PAPER(), f, 24, 6); surf(b, PAPER(), lambda u, v: (lambda p: (p[0], p[1] + .03, p[2]))(f(1 - u, v)), 24, 6); solid(b, plain("#b3261e", .6), affinity_(glyphs(T, 1.75), 0, 5.35), .20, .235); [b.box(plain("#b3261e", .6), (0, .22, z), (5.8, .02, .05)) for z in (4.32, 6.38)]
def printing_press(b):
    """A hand press two floors tall. The type lies in its bed, and the sheet that hangs in front has just come out."""
    I = plain("#26313a", .35, coat=.5); G = BRASS(); R_ = plain("#a8322a", .35, coat=.6); Wd = wood("#5b3a22", "#94683f"); [b.box(I, (x, .4, .3), (.9, 3.6, .6)) for x in (-1.9, 1.9)]
    for x in (-1.9, 1.9): b.pipe(I, [(x, .4, .5), (x * 1.06, .4, 2.0), (x * .92, .4, 4.0), (x, .4, 5.9)], .36, n=12); [b.cyl(G, (x, .4, z - .10), (x, .4, z + .10), .50, n=20) for z in (.95, 5.35)]
    b.box(I, (0, .4, 6.2), (5.4, 1.2, 1.0)); b.box(G, (0, -.22, 6.2), (4.4, .06, .62)); text(b, "1 2 3 A B C", 0, -.26, 6.2, .36, plain("#26313a", .6), .03); bead(b, G, (0, .4, 7.1), .46, 20, 12); b.pipe(G, [(math.cos(math.pi * i / 16) * 2.2, .4, 6.6 + math.sin(math.pi * i / 16) * 1.0) for i in range(17)], .12, n=8)
    b.cyl(plain("#c9ced4", .25, coat=.6), (0, .4, 3.7), (0, .4, 5.8), .30, n=20); [b.cyl(G, (0, .4, 3.9 + i * .26), (0, .4, 3.98 + i * .26), .37, n=20) for i in range(7)]; b.pipe(I, [(0, .4, 4.3), (1.2, -.6, 4.25), (2.6, -1.2, 4.2)], .10, n=8); b.cyl(Wd, (2.5, -1.16, 4.2), (3.4, -1.5, 4.18), .15, n=12); b.box(R_, (0, .4, 3.45), (3.0, 2.3, .5)); b.box(I, (0, .4, 3.15), (2.8, 2.1, .14))
    b.box(Wd, (0, -.6, 1.55), (3.1, 6.2, .22)); [b.box(I, (x, -.6, 1.75), (.12, 6.2, .18)) for x in (-1.3, 1.3)]; [b.box(Wd, (x, -3.4, .72), (.24, .24, 1.45)) for x in (-1.2, 1.2)]; b.box(LEAD(), (0, -2.1, 1.80), (2.4, 2.4, .26)); b.cyl(G, (1.75, -1.6, 1.5), (1.95, -1.6, 1.5), .75, n=28); b.cyl(I, (1.95, -1.6, 1.5), (2.0, -1.6, 1.5), .55, n=28)
    L_ = ("אבגדה", "וזחטי", "כלמנס", "עפצקר", "ABCDE", "FGHIJ")      # the type in the bed, letter after letter, each the wrong way round
    for j, row in enumerate(L_):
        for i, c in enumerate(row): g = backwards(c, .28); x, y = -.9 + i * .45, -1.15 - j * .38; [b.face(metal("#c9ced4", .3, .1), [(x + u, y + v, 1.945) for u, v in q], group="flat") for q in tri_(g)]
    b.box(Wd, (0, -4.6, 3.55), (2.9, .12, .12)); [b.cyl(Wd, (x, -4.6, 0), (x, -4.6, 3.6), .06, n=8) for x in (-1.4, 1.4)]; b.box(PAPER(), (0, -4.62, 2.45), (2.3, .03, 2.1)); T_ = plain("#26313a", .7)
    for j, row in enumerate(L_): text(b, row, 0, -4.64, 3.25 - j * .31, .21, T_ if j % 2 else plain("#b3261e", .6), .01)
    b.cyl(R_, (-3.0, -1.6, 0), (-3.0, -1.6, .9), .42, n=22); b.cyl(plain("#14181d", .2, coat=1), (-3.0, -1.6, .9), (-3.0, -1.6, .92), .36, n=22)
def tri_(g):
    import shapely
    return [list(shapely.geometry.polygon.orient(t).exterior.coords)[:3] for p in getattr(g, "geoms", [g]) if p.area > 1e-6 for t in shapely.constrained_delaunay_triangles(p).geoms]
def word_house(b, w, floors, seed, roofc):
    """A house of the old town with a shop behind its arches. The door is under the middle one."""
    old_house(b, w, 9, floors, seed, roofc); n = max(2, round(w / 2.9)); bw = w / n; x = 0 if n % 2 else -bw / 2; b.box(STONE(), (x, -.10, 1.40), (1.72, .14, 2.8)); b.box(plain("#1f5a52", .45, coat=.3), (x, -.17, 1.28), (1.36, .08, 2.4)); b.box(plain("#7fb9c4", .15, coat=1), (x, -.22, 1.85), (.9, .03, .9)); b.box(BRASS(), (x + .5, -.25, 1.15), (.08, .06, .3)); r = random.Random(seed)
    for i in range(3): q = -w * .34 + i * w * .34; b.box(wood(), (q, -2.05, 4.18), (1.3, .32, .26)); b.box(plain("#4f8a3a", .9), (q, -2.05, 4.40), (1.25, .34, .22)); leaves(b, (q, -2.08, 4.34), (1.4, .5, .6), 110, r, ("#3f7a2a", "#e0567a"), .09)
def shop_sign(b, key, k):
    he, en, c = WORDS[key]; t = (he, en)[k]; b.box(wood("#5b3a22", "#94683f"), (0, 0, 0), (3.5, .14, 1.16)); b.box(plain(c, .4, coat=.5), (0, -.09, 0), (3.3, .06, .96)); solid(b, plain("#fbf3df", .5), affinity_(glyphs(t, .66 if k == 0 else .60), 0, 0), -.17, -.12); [b.cyl(BRASS(), (x, -.12, 0), (x, -.16, 0), .06, n=12) for x in (-1.5, 1.5)]
PAGES = ("שלום", "Hello", "Hola", "Ciao", "Bonjour", "Ahoj", "Merhaba")
def book_house(b):
    """The library under an open book."""
    book_hall(b, 24, 13, 9); W_ = plain("#f4ead2", .8)
    top = lambda x: (lambda u: 5.36 + 3.1 * math.sin(u * 2.5) * (1 - .25 * u) - .5)(abs(x) / 12); pane = lambda x0, x1, z0=0: b.face(glass(), [(x0, -5.37, z0), (x1, -5.37, z0), (x1, -5.37, top(x1)), (x0, -5.37, top(x0))], win=(1, .55, .22, .6), group="flat")
    [pane(s * x - .33, s * x + .33, max(0, min(top(s * x - .33), top(s * x + .33)) - 1.6)) for s in (-1, 1) for x in [.54 + i * .66 for i in range(17)]]; pane(-.54, 0, 2.9); pane(0, .54, 2.9)      # the glass follows the roof, over the door too
    for s in (-1, 1):                                                           # the edges of its pages, all of them together
        f = lambda u, s=s: (s * u * 12, 5.58 + 3.1 * math.sin(u * 2.5) * (1 - .25 * u) - .2)
        for y, t in ((-6.5, -1), (6.5, 1)): b_ = [(f(i / 24), f((i + 1) / 24)) for i in range(24)]; [b.face(W_, ((lambda Q_: Q_ if (t < 0) == (s > 0) else Q_[::-1])([(p[0], y, p[1] - .80), (q[0], y, q[1] - .80), (q[0], y, q[1] - .02), (p[0], y, p[1] - .02)])), group="flat") for p, q in b_]
        x, z = f(1); b.face(W_, (lambda Q_: Q_ if s > 0 else Q_[::-1])([(x, -6.5, z - .8), (x, 6.5, z - .8), (x, 6.5, z - .02), (x, -6.5, z - .02)]), group="flat")
    [b.box(BRASS(), (0, y, .06), (5.0 - k * .8, .9, .12 + k * .12)) for k, y in enumerate((-7.2, -6.6))]; b.box(plain("#5b3a22", .5), (0, -5.72, 1.55), (2.6, .18, 3.1)); [b.box(plain("#c43f74", .4, coat=.4), (x, -5.84, 1.45), (1.05, .08, 2.7)) for x in (-.56, .56)]; [b.box(BRASS(), (x, -5.92, 1.4), (.07, .06, .5)) for x in (-.12, .12)]
def page_line(b, turn=0, w=21.6):
    """Fresh sheets that dry on a line across the street. Each says hello in another language."""
    f = lambda t: ((t - .5) * w, 0, -1.5 * 4 * t * (1 - t)); b.pipe(plain("#3a2c22", .7), [f(i / 30) for i in range(31)], .035, n=6); C = [q[2] for q in WORDS.values()]
    for i in range(7):
        t = PAGES[(i * 3 + turn) % 7]; x, _, z = f((i + 1) / 8); g = glyphs(t, .52); gw = g.bounds[2] - g.bounds[0]; k = min(1, 1.62 / gw); h = 2.3 - .25 * (i % 2); y = lambda v: -.16 * v * v * (1 if i % 2 else -1); col = plain(C[(i + turn) % 5], .6)
        surf(b, PAPER(), lambda u, v: (x + (u - .5) * 1.95, y(1 - v), z - .05 - h * (1 - v)), 2, 5); surf(b, PAPER(), lambda u, v: (x + (.5 - u) * 1.95, y(1 - v) + .02, z - .05 - h * (1 - v)), 2, 5); [b.box(wood("#c49a62", "#e0b87c"), (x + q, 0, z), (.07, .08, .22)) for q in (-.7, .7)]
        for s in (-1, 1):
            with b.push(x, y(.45), z - .05 - h * .45, 0 if s < 0 else math.pi): solid(b, col, affinity_(glyphs(t, .52 * k), 0, 0), -.055, -.035); b.box(col, (0, -.04, -.55), (1.3, .012, .05)); b.box(col, (0, -.04, .50), (1.3, .012, .05))
def comma_bench(b):
    """A comma, lying down: a place to stop for a moment."""
    from shapely.geometry import Point, Polygon; from shapely.ops import unary_union
    R_ = plain("#d9482b", .3, coat=.6); g = unary_union([Point(0, 0).buffer(.86, 24), Polygon([(.84, .1), (.98, -.5), (.86, -1.15), (.45, -1.75), (-.15, -2.2), (-.42, -2.05), (-.05, -1.65), (.20, -1.15), (.24, -.7), (-.1, -.5)])]).buffer(.08).buffer(-.08).simplify(.01); f = lambda k: [(x, y + .5) for x, y in list(g.buffer(k).simplify(.01).exterior.coords)[:-1]]
    side = lambda P: P if sum(a[0] * b_[1] - a[1] * b_[0] for a, b_ in zip(P, P[1:] + P[:1])) > 0 else P[::-1]; b.slab(plain("#2a2420", .8), side(f(-.12)), 0, .17); b.slab(R_, side(f(0)), .16, .50)
def wow_post(b):
    """An exclamation mark that keeps cars out."""
    c = plain("#e29a1f", .35, coat=.6); b.cyl(c, (0, 0, .02), (0, 0, .24), .17, n=18); b.cyl(plain("#26313a", .5), (0, 0, .24), (0, 0, .34), .05, n=10); b.cyl(c, (0, 0, .34), (0, 0, 1.16), .11, .19, n=18); bead(b, c, (0, 0, 1.16), .19, 18, 10)
def aside(b):
    """Two round brackets with a bench between them: a quiet place inside the street."""
    c = plain("#7a3fb0", .4, coat=.5); Wd = wood("#8a5f3c", "#c89a66")
    for s in (-1, 1):
        A = [math.radians(-62 + 124 * i / 24) for i in range(25)]; w = lambda t: .10 + .22 * math.cos(t) ** 1.2; P = [(s * (math.cos(t) * (2.5 + w(t)) - .55), math.sin(t) * (2.5 + w(t) * .3)) for t in A] + [(s * (math.cos(t) * (2.5 - w(t)) - .55), math.sin(t) * (2.5 - w(t) * .3)) for t in A[::-1]]; b.slab(c, P if s > 0 else P[::-1], 0, 1.9)
        with b.push(s * 1.15, 0, 0): b.box(Wd, (0, 0, .46), (.55, 2.6, .10)); [b.box(Wd, (0, y, .22), (.45, .12, .44)) for y in (-1, 1)]
def book_stall(b):
    """A stall of old books in five languages. On every spine is the word for book."""
    Wd = wood("#6b4a30", "#b98a5c"); M = metal("#22282c", .4, .2); b.box(Wd, (0, 0, .80), (4.8, 1.5, .10)); [b.box(Wd, (x, y, .39), (.12, .12, .78)) for x in (-2.25, 2.25) for y in (-.6, .6)]; b.box(Wd, (0, -.72, .50), (4.8, .05, .52)); T = ("ספר", "book", "libro", "livre", "Buch"); C = ("#d9482b", "#1a8f96", "#e29a1f", "#2c62b8", "#7a3fb0", "#3f7a4a"); r = random.Random(3)
    b.box(Wd, (0, .52, 1.55), (4.7, .10, 1.4)); [b.box(Wd, (0, .25, z), (4.7, .62, .06)) for z in (1.42, 2.12)]
    for z in (.85, 1.45):
        x = -2.2; i = 0
        while x < 2.05: w = .20 + r.random() * .10; h = .42 + r.random() * .10; c = C[(i * 5 + int(z * 7)) % 6]; b.box(plain(c, .5, coat=.3), (x + w / 2, .14 if z > 1 else -.2, z + h / 2), (w - .015, .42, h)); [b.box(plain("#f0d9a0", .5), (x + w / 2, (.14 if z > 1 else -.2) - .215, z + h * q), (w - .015, .012, .02)) for q in (.12, .88)]; x += w; i += 1
    for i, t in enumerate(T):
        x = -1.8 + i * .9
        with b.push(x, -.52, .98, 0, .75): b.box(plain(C[i], .5, coat=.3), (0, 0, 0), (.74, .12, .96)); b.box(PAPER(), (.02, .0, 0), (.72, .09, .90)); text(b, t, 0, -.062, .10, .22 if len(t) < 5 else .19, plain("#fbf3df", .5), .02); [b.box(plain("#f0d9a0", .5), (0, -.064, q), (.58, .01, .02)) for q in (-.32, .36)]
    [b.cyl(M, (x, y, .8), (x, y, 2.9), .04, n=8) for x in (-2.3, 2.3) for y in (-.6, .6)]; A_ = ("#efe7d8", "#1a8f96"); [b.face(awning(*A_, axis="x") if False else plain(A_[i % 2], .8), [(-2.7 + i * .54, -1.15, 2.72), (-2.16 + i * .54, -1.15, 2.72), (-2.16 + i * .54, .85, 3.32), (-2.7 + i * .54, .85, 3.32)], group="flat") for i in range(10)]; [b.box(plain(A_[i % 2], .8), (-2.43 + i * .54, -1.16, 2.56), (.54, .03, .32)) for i in range(10)]
def type_heap(b):
    """Loose type, waiting to be put away. Set in a row it would say something."""
    slug(b, "א", 0, 0, 1.0, 1.5, 1.0, .25); slug(b, "R", 1.5, -.35, 1.05, 1.5, 1.0, -.2); slug(b, "ש", .55, .1, 1.15, 1.4, 1.0, .05, 1.5); slug(b, "é", -1.3, -.5, .85, 1.2, .9, .5)
def ladders(b):
    """Two ladders of words for the ground. In every line one letter changes."""
    HE, EN = ("עיר", "שיר", "שור", "אור"), ("CAT", "COT", "DOT", "DOG"); K_ = concrete("#5f5a57"); b.box(K_, (0, 0, -.03), (11.4, 6.6, .06), group="flat")
    for k, (L, cx) in enumerate(((EN, -2.8), (HE, 2.8))):
        for j, w in enumerate(L):
            for i in range(3):
                c = w[i] if k == 0 else w[2 - i]; old = None if j == 0 else (L[j - 1][i] if k == 0 else L[j - 1][2 - i]); x, y = cx + (i - 1) * 1.6, 2.4 - j * 1.6; new = old is not None and old != c; b.box(plain("#e29a1f" if new else "#efe5cf", .6), (x, y, .0), (1.5, 1.5, .04), group="flat")
                [b.face(plain("#2b2420", .7), [(x + u, y + v, .05) for u, v in q], group="flat") for q in tri_(glyphs(c, 1.0))]

# ---- The street that runs from the equator to the pole. Every house is built for its weather
def sphere_land(b, mat, c, R, tilt=0.0, turn=0.0, up=1.012):
    """The lands of the world on a globe (Natural Earth, public domain), without borders. It leans as the world does."""
    from shapely.geometry import Polygon, box; from shapely.ops import unary_union
    import shapely
    L = [Polygon(q).buffer(0) for q in json.load(open(os.path.dirname(os.path.abspath(__file__)) + "/land.txt"))]; g = unary_union(L); ct, st = math.cos(tilt), math.sin(tilt)
    def at(lon, lat, r): a, e = math.radians(lon) + turn, math.radians(lat); x, y, z = math.cos(e) * math.sin(a), -math.cos(e) * math.cos(a), math.sin(e); return (c[0] + (x * ct + z * st) * r, c[1] + y * r, c[2] + (z * ct - x * st) * r)
    for i in range(-180, 180, 12):
        for j in range(-90, 90, 10):
            q = g.intersection(box(i, j, i + 12, j + 10))
            for P in getattr(q, "geoms", [q]):
                if P.geom_type != "Polygon" or P.area < .3: continue
                for t in shapely.constrained_delaunay_triangles(P).geoms: b.face(mat(j + 5), [at(x, y, R * up) for x, y in list(shapely.geometry.polygon.orient(t).exterior.coords)[:3]], group="r")
    return at
TILT = math.radians(23.44)
def globe(b):
    """The world, leaning the way it leans. The ring round it is the equator, and the two pins are the poles."""
    R = 2.5; c = (0, 0, 4.0); G = BRASS(); ice, green, sand_ = plain("#f1f4f2", .6), plain("#5f9e4a", .7), plain("#dcb968", .8); bead(b, plain("#2673b4", .25, coat=.8), c, R, 44, 26); at = sphere_land(b, lambda lat: ice if lat > 68 or lat < -62 else sand_ if 13 < lat < 33 else green, c, R, TILT, math.radians(-35))
    b.pipe(G, [at(l, 0, R * 1.10) for l in range(0, 361, 6)], .06, n=8); ax = [at(0, 90, R * k) for k in (1.0, 1.30)], [at(0, -90, R * k) for k in (1.0, 1.30)]; [b.cyl(G, *a, .09, n=10) for a in ax]; [bead(b, plain("#d9482b", .3, coat=.8), a[1], .17, 14, 9) for a in ax]
    n = ax[0][1]; b.pipe(G, [(math.sin(t + TILT) * R * 1.24, .0, 4.0 + math.cos(t + TILT) * R * 1.24) for t in [math.pi * i / 30 for i in range(31)]], .13, n=10); b.cyl(plain("#26313a", .4, coat=.4), (0, 0, .5), (0, 0, 1.0), .5, .30, n=20); b.cyl(concrete("#cfcabb"), (0, 0, 0), (0, 0, .5), 1.9, 1.7, n=36); b.cyl(plain("#26313a", .4), (0, 0, .9), (.0, 0, 1.35), .16, n=12)
def flat_board(b, t, x, z, w, h, col="#20262d", ink="#ffd23f", k=.7):
    """One card of a board that flips."""
    b.box(plain(col, .45, coat=.3), (x, -.02, z), (w, .10, h)); solid(b, plain(ink, .5), affinity_(glyphs(t, h * k), x, z), -.10, -.07); b.box(plain("#0c0f13", .8), (x, -.105, z), (w, .012, .025))
def departures(b):
    """The board of a station: the name of the place on cards that flip, and under it what time it is now in four cities. In winter."""
    F_ = plain("#3a4650", .4, coat=.4); G = BRASS(); T = "ארצות"; [b.box(F_, (x, .15, 2.1), (.34, .4, 4.2)) for x in (-4.2, 4.2)]; b.box(F_, (0, .15, 4.35), (9.4, .5, 4.0)); b.box(plain("#141a20", .7), (0, -.09, 4.35), (9.0, .06, 3.6)); b.box(G, (0, -.14, 6.30), (9.4, .05, .10))
    for i, c in enumerate(T):
        with b.push(0, -.12, 0): flat_board(b, c, 3.0 - i * 1.5, 5.15, 1.36, 1.7)
    for i, (n, h) in enumerate((("ירושלים", 12), ("לונדון", 10), ("ניו יורק", 5), ("טוקיו", 19))):
        x = 3.36 - i * 2.24; text(b, n, x, -.125, 3.92, .30, plain("#f4eedd", .6), .02); b.cyl(IVORY(), (x, -.10, 3.22), (x, -.17, 3.22), .46, n=30); D = plain("#20262d", .6); [b.box(D, (x + math.sin(math.tau * k / 12) * .39, -.175, 3.22 + math.cos(math.tau * k / 12) * .39), (.03, .01, .07), (0, math.tau * k / 12, 0)) for k in range(12)]; a = math.tau * (h % 12) / 12; b.box(D, (x + math.sin(a) * .12, -.185, 3.22 + math.cos(a) * .12), (.055, .012, .25), (0, a, 0)); b.box(plain("#d9482b", .5), (x, -.195, 3.22 + .17), (.035, .012, .36)); b.cyl(plain("#26313a" if h > 17 or h < 6 else "#ffc531", .5), (x + .72, -.10, 3.22), (x + .72, -.14, 3.22), .13, n=16)
def stilt_house(b, w=9.0, d=7.5):
    """On the equator: it stands on legs above the floods, the wind blows under it, and the steep roof throws the rain off."""
    Wd = wood("#7a5232", "#b98a5c"); B_ = plain("#c9a55c", .8); Th = plain("#a8854a", .95); P = 2.3; r = random.Random(5)
    for x in (-w / 2 + .4, -w / 6, w / 6, w / 2 - .4): [b.cyl(Wd, (x, y, 0), (x, y, P), .15, n=9) for y in (.4, d / 2, d - .4)]
    b.box(Wd, (0, d / 2 - .4, P + .1), (w + .4, d + 1.4, .22)); b.box(B_, (0, d / 2 + .5, P + 1.6), (w - 1.0, d - 1.6, 2.9)); [b.box(Wd, (x, 1.22, P + 1.6), (.12, .10, 2.9)) for x in [-w / 2 + .6 + i * (w - 1.2) / 8 for i in range(9)]]; [b.box(plain("#2d4a3a", .5), (x, 1.2, P + 1.7), (1.5, .08, 1.2)) for x in (-2.7, 2.7)]; b.box(Wd, (0, 1.18, P + 1.25), (1.5, .10, 2.4)); b.box(plain("#1f8a7a", .5, coat=.3), (0, 1.10, P + 1.18), (1.2, .08, 2.15))
    H = P + 3.0; [b.face(Th, q, group="flat") for q in ([(-w / 2 - .9, -1.5, H - .5), (w / 2 + .9, -1.5, H - .5), (w / 2 - .6, d / 2, H + 3.6), (-w / 2 + .6, d / 2, H + 3.6)], [(w / 2 + .9, d + 1.0, H - .5), (-w / 2 - .9, d + 1.0, H - .5), (-w / 2 + .6, d / 2, H + 3.6), (w / 2 - .6, d / 2, H + 3.6)], [(w / 2 + .9, -1.5, H - .5), (w / 2 + .9, d + 1.0, H - .5), (w / 2 - .6, d / 2, H + 3.6)], [(-w / 2 - .9, d + 1.0, H - .5), (-w / 2 - .9, -1.5, H - .5), (-w / 2 + .6, d / 2, H + 3.6)])]; b.box(plain("#8a6a38", .95), (0, d / 2, H + 3.6), (w - .8, .5, .35)); b.box(plain("#8a6a38", .95), (0, -1.48, H - .55), (w + 1.8, .14, .26))
    for k in range(7): b.box(Wd, (0, -1.1 - (6 - k) * .28, .30 + k * .31), (1.7, .30, .09))
    [b.cyl(Wd, (s * .9, -3.0, .1), (s * .9, -.9, P + .1), .07, n=8) for s in (-1, 1)]; [b.cyl(Wd, (x, -1.0, P + .2), (x, -1.0, P + 1.1), .05, n=7) for x in (-4.4, -3.3, -2.2, -1.1, 1.1, 2.2, 3.3, 4.4)]; [b.cyl(Wd, (s * 1.1, -1.0, P + 1.1), (s * 4.5, -1.0, P + 1.1), .05, n=7) for s in (-1, 1)]
def mud_house(b, w=9.4, d=8.0):
    """In the desert: thick walls of earth, small windows, and a tower that catches the wind and sends it down into the house."""
    M_ = plaster("#d9b07a", .5); r = random.Random(2); Tq = plain("#1f8f96", .45, coat=.3); D = plain("#3a2c20", .9)
    def block(x, y, w_, d_, h, t=.05): P = lambda k: [(x + sx * w_ / 2 * k, y + d_ / 2 + sy * d_ / 2 * k) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; lo, hi = P(1), P(1 - t); [b.face(M_, [(*lo[i], 0), (*lo[(i + 1) % 4], 0), (*hi[(i + 1) % 4], h), (*hi[i], h)], group="flat") for i in range(4)]; b.face(M_, [(*p, h) for p in hi], group="flat"); b.box(M_, (x, y + d_ / 2, h + .08), (w_ * (1 - t) + .16, d_ * (1 - t) + .16, .22))
    block(-1.2, 0, 7.0, d, 5.0); block(3.4, .8, 2.6, 2.6, 9.6, .10); block(3.2, 3.6, 3.0, 4.2, 3.6); surf(b, M_, lambda u, v: (-2.4 + math.cos(u * math.tau) * 2.0 * math.cos(v * 1.57), 4.2 + math.sin(u * math.tau) * 2.0 * math.cos(v * 1.57), 5.1 + 2.3 * math.sin(v * 1.57) ** .9), 28, 9); b.cyl(BRASS(), (-2.4, 4.2, 7.3), (-2.4, 4.2, 8.0), .05, n=7)
    for i in range(3): b.box(D, (2.75 + i * .65, .92, 8.1), (.34, .5, 1.9))
    [b.cyl(wood("#6b4a30"), (x, -.35, z), (x, .5, z), .09, n=8) for z in (4.35,) for x in (-4.2, -3.2, -2.2, -1.2, -.2, .8, 1.8)]; [b.cyl(wood("#6b4a30"), (x, .55, 6.4), (x, 1.2, 6.4), .08, n=8) for x in (2.8, 3.4, 4.0)]
    A = [(math.cos(math.pi * i / 10) * .85, 1.75 + math.sin(math.pi * i / 10) * .95) for i in range(11)]; b.prism(Tq, [(-1.05 - 1.2, 0), (1.05 - 1.2, 0), (1.05 - 1.2, 3.0), (-1.05 - 1.2, 3.0)], -.10, .3); b.prism(plain("#7a4a2a", .6), [(.85 - 1.2, 0)] + [(x - 1.2, z) for x, z in A] + [(-.85 - 1.2, 0)], -.16, .2); b.cyl(BRASS(), (-.75, -.16, 1.3), (-.75, -.24, 1.3), .09, n=12)
    for x, z in ((-3.6, 3.4), (1.2, 3.4), (-3.6, 1.7), (1.2, 1.7)): b.box(Tq, (x, .10, z), (.78, .3, 1.0)); b.box(D, (x, .02, z), (.5, .3, .72))
def beam_house(b, w=9.2, d=8.0):
    """Where it rains and freezes in turn: beams and plaster, a roof of tiles, windows that open to the garden."""
    W_ = plaster("#f1e7d2", .3); Wd = plain("#5a3a24", .7); r = random.Random(7); H = 6.4; b.box(W_, (0, d / 2, H / 2), (w, d, H)); b.box(brick("#a8674a", "#8a5038", "#cdbda4"), (0, d / 2, .55), (w + .10, d + .10, 1.1)); R = 4.2; b.prism(W_, [(-w / 2, H), (w / 2, H), (0, H + R)], 0, .2); b.prism(W_, [(-w / 2, H), (w / 2, H), (0, H + R)], d - .2, d)
    for s in (-1, 1): a = math.atan2(R, w / 2); L = math.hypot(R, w / 2) + .8; b.box(brick("#b5532f", "#97432a", "#7a3524"), (s * (w / 4 + .2), d / 2, H + R / 2 - .05), (L, d + 1.0, .24), (0, s * a, 0))
    for z in (1.15, 3.6, 6.3): b.box(Wd, (0, -.05, z), (w + .1, .16, .24))
    for x in (-w / 2 + .12, -1.55, 1.55, w / 2 - .12): b.box(Wd, (x, -.05, 3.7), (.24, .16, 5.2))
    for s in (-1, 1): b.box(Wd, (s * 3.05, -.045, 4.95), (3.3, .13, .18), (0, s * .62, 0)); b.box(Wd, (s * 1.35, -.05, H + 1.45), (3.4, .16, .2), (0, s * .75, 0))
    b.box(Wd, (0, -.05, H + 1.6), (.22, .16, 3.4)); F = plain("#f6f1e4", .5)
    for x, z, k in ((-3.0, 2.45, 1), (3.0, 2.45, 1), (0, 4.95, 1), (-3.0, 5.0, .9), (3.0, 5.0, .9)): pane_on(b, x, z, 1.25 * k, 1.35 * k, F); [b.box(plain("#3f7a4a", .5), (x + s * 1.0 * k, -.12, z), (.45 * k, .08, 1.5 * k)) for s in (-1, 1)]
    for x in (-3.0, 3.0): b.box(Wd, (x, -.3, 1.55), (1.7, .4, .3)); b.box(plain("#4f8a3a", .9), (x, -.32, 1.80), (1.6, .4, .3)); leaves(b, (x, -.36, 1.74), (1.8, .5, .6), 90, r, ("#3f7a2a", "#e0567a"), .09)
    b.box(Wd, (0, -.06, 1.4), (1.7, .2, 2.8)); b.box(plain("#2c62b8", .5, coat=.3), (0, -.18, 1.3), (1.3, .1, 2.5)); b.box(BRASS(), (.45, -.26, 1.25), (.08, .06, .3)); b.box(concrete("#b9b0a2"), (0, -.6, .10), (2.2, 1.0, .20)); b.box(brick("#a8674a", "#8a5038"), (2.4, d * .6, H + 3.6), (.9, .9, 2.6))
def snow_cap(b, P, h=.3):
    """Snow that lies on a slope or a flat place."""
    b.face(plain("#f4f7fb", .7), P, group="flat")
def log_house(b, w=9.0, d=7.6):
    """In the north: whole logs that hold the warmth, a small door, and a roof so steep that the snow slides off."""
    Lg = [wood("#7a4f2e", "#a8774a"), wood("#6b4427", "#96683f")]; Sn = plain("#f4f7fb", .7); Wd = plain("#4a3020", .7); n = 9; k = .42; b.box(plain("#2a1c14", .9), (0, d / 2, n * k / 2), (w - .5, d - .5, n * k)); b.box(concrete("#8f8a86"), (0, d / 2, .16), (w + .4, d + .4, .32))
    for i in range(n): z = .32 + k * (i + .5); [b.cyl(Lg[i % 2], (-w / 2 - .4, y, z), (w / 2 + .4, y, z), k * .53, n=10) for y in (.1, d - .1)]; [b.cyl(Lg[(i + 1) % 2], (x, -.3, z + k * .5), (x, d + .3, z + k * .5), k * .53, n=10) for x in (-w / 2 + .1, w / 2 - .1)]
    H = .32 + n * k; R = 5.6; [b.prism(Lg[1], [(-w / 2, H), (w / 2, H), (0, H + R)], y0, y0 + .2) for y0 in (0, d - .2)]
    for s in (-1, 1): a = math.atan2(R, w / 2); L = math.hypot(R, w / 2) + 1.2; b.box(Wd, (s * (w / 4 + .28), d / 2, H + R / 2 - .28), (L, d + 1.6, .16), (0, s * a, 0)); b.box(Sn, (s * (w / 4 + .36), d / 2, H + R / 2 - .06), (L, d + 1.7, .34), (0, s * a, 0))
    F = plain("#c9472b", .5); pane_on(b, -2.7, 2.2, 1.1, 1.1, F); pane_on(b, 2.7, 2.2, 1.1, 1.1, F); pane_on(b, 0, H + 1.6, 1.2, 1.2, F); b.box(F, (0, -.16, 1.45), (1.6, .24, 2.7)); b.box(plain("#2f6f5e", .5, coat=.3), (0, -.28, 1.36), (1.2, .1, 2.4)); b.box(BRASS(), (.42, -.35, 1.3), (.07, .06, .28)); b.box(concrete("#8f8a86"), (2.0, d * .55, H + 4.3), (.95, .95, 3.4)); b.box(Sn, (2.0, d * .55, H + 6.05), (1.1, 1.1, .22))
    [b.cyl(Lg[(i + j) % 2], (3.0 + i * .34 + (j % 2) * .17, -1.2, .20 + j * .30), (3.0 + i * .34 + (j % 2) * .17, -.35, .20 + j * .30), .16, n=9) for j in range(3) for i in range(4 - j)]
def ice_station(b, w=9.0):
    """At the pole: a station on legs, so the storm blows the snow away under it. The legs can grow when the snow rises."""
    R_ = plain("#d9402b", .35, coat=.6); W_ = plain("#eef1f2", .35, coat=.5); M = metal("#4a545c", .4, .2); D = plain("#17303f", .12, coat=1); P = 2.2; prof = [(0, 0), (.9, -.75), (2.4, -.75), (3.3, 0)]; prof = [(z, y) for z, y in ((0, -.1), (.8, -.85), (2.5, -.85), (3.4, -.1))]; d = 5.6
    ring_ = [(prof[0][1], prof[0][0]), (prof[1][1], prof[1][0]), (prof[2][1], prof[2][0]), (prof[3][1], prof[3][0]), (d + .1, 3.4), (d + .85, 2.5), (d + .85, .8), (d + .1, 0)]
    for x0, x1, m in ((-w / 2, -1.3, R_), (-1.3, 1.3, W_), (1.3, w / 2, R_)):
        for i in range(8): (y0, z0), (y1, z1) = ring_[i], ring_[(i + 1) % 8]; b.face(m, [(x0, y0, P + z0), (x0, y1, P + z1), (x1, y1, P + z1), (x1, y0, P + z0)][::-1] if False else [(x1, y0, P + z0), (x1, y1, P + z1), (x0, y1, P + z1), (x0, y0, P + z0)], group="flat")
    for x, s in ((-w / 2, -1), (w / 2, 1)): b.face(R_, [(x, y, P + z) for y, z in (ring_ if s < 0 else ring_[::-1])][::-1] if False else [(x, y, P + z) for y, z in (ring_[::-1] if s > 0 else ring_)], group="flat")
    [b.box(M, (x, d / 2, P + 1.7), (.16, d + 1.9, 3.6)) for x in (-1.3, 1.3)]; [b.box(D, (x, -.87, P + 1.7), (1.9, .06, 1.1)) for x in (-2.9, 2.9)]; b.box(M, (0, -.88, P + 1.35), (1.5, .1, 2.4)); b.box(plain("#f0b429", .4, coat=.4), (0, -.95, P + 1.3), (1.15, .08, 2.1))
    for x in (-3.6, 3.6):
        for y in (.6, d - .6): b.cyl(M, (x, y, 0), (x, y, P + .1), .17, n=12); b.cyl(plain("#c9ced4", .3), (x, y, .3), (x, y, 1.2), .23, n=12); b.box(M, (x, y, .08), (1.1, 1.1, .16))
    for k in range(7): b.box(M, (0, -1.15 - (6 - k) * .30, .28 + k * .32), (1.5, .30, .07))
    [b.cyl(M, (s * .8, -3.1, .1), (s * .8, -1.0, P + .1), .06, n=8) for s in (-1, 1)]; surf(b, W_, lambda u, v: (2.6 + math.cos(u * math.tau) * 1.25 * math.cos(v * 1.57), d / 2 + math.sin(u * math.tau) * 1.25 * math.cos(v * 1.57), P + 3.45 + 1.35 * math.sin(v * 1.57)), 22, 7); b.cyl(M, (-2.6, d / 2, P + 3.4), (-2.6, d / 2, P + 7.0), .07, n=8); [b.cyl(M, (-2.6 - q, d / 2, z + P), (-2.6 + q, d / 2, z + P), .035, n=6) for q, z in ((.9, 5.2), (.7, 5.9), (.45, 6.5))]
def back_hill(b, kind, w=13.4):
    """What rises behind the houses, a piece for every climate: forest, dunes, hills, snowy woods, ice. It is only seen from the front, so it is painted as one cut-out."""
    r = random.Random(len(kind) * 7 + 1); ph = [r.random() * 6 for _ in range(5)]; H = dict(jungle=6.0, dune=5.6, hill=5.4, taiga=6.4, ice=13.0)[kind]; M_ = dict(jungle=plain("#24502a", .9), dune=plain("#e3bd7c", .95), hill=plain("#7fae52", .9), taiga=plain("#e6edf2", .85), ice=plain("#bfe2ee", .3, coat=.5))[kind]
    top = lambda x: H * (.80 + .20 * math.sin(x * .42 + ph[0]))
    def ground(u, v): x = (u - .5) * w; return x, 5.5 * v ** 1.4, top(x) * math.sin(v * 1.57) + .10 * math.sin(x * 2.1 + v * 7 + ph[2])
    def spots(n, lo, hi):      # from the back to the front, so what is nearer hides what is behind it
        for i in range(n): v = hi + (lo - hi) * i / max(1, n - 1); yield ground(.07 + .86 * ((i * .618 + .31) % 1), v)
    if kind == "ice":
        x = -w / 2
        for row, (dy, k) in enumerate(((2.4, 1.0), (0, .62))):
            x = -w / 2 + row * .5
            while x < w / 2 - .6:
                q = 1.0 + r.random() * 1.5; h = H * k * (.55 + r.random() * .45); y = dy + r.random() * 1.2; c = x + q / 2; P = [(c - q * .62, y - .2), (c + q * .1, y - .8 - r.random() * .5), (c + q * .62, y), (c + q * .5, y + 1.6), (c - q * .5, y + 1.6)]; T_ = [(c + (u - c) * .42 + (r.random() - .5) * .4, y + 1 + (v - y - 1) * .5) for u, v in P]; z = [h * (.78 + r.random() * .22) for _ in P]
                [b.face(M_ if i % 2 else plain("#e4f3f8", .3, coat=.5), [(*P[i], 0), (*P[(i + 1) % 5], 0), (*T_[(i + 1) % 5], z[(i + 1) % 5]), (*T_[i], z[i])], group="flat") for i in range(5)]; b.face(plain("#f4f9fc", .5), [(*T_[i], z[i]) for i in range(5)], group="flat"); x += q
        return
    narrow = .80 if kind == "jungle" else 1.0; surf(b, M_, lambda u, v: ground(.5 + (u - .5) * narrow, v), 22, 12)
    if kind == "jungle":
        for i, (x, y, z) in enumerate(spots(5, .75, .95)): b.push(x, y - .2, z - 1.2, r.random() * 6); palm(b, 5.6 + r.random() * 1.6, i + 3); b.pop()
        for i, (x, y, z) in enumerate(spots(19, .05, .95)): b.push(x, y - .5, z - .9, r.random() * 6); banana(b, 3.6 + r.random() * 1.8, i + 2); b.pop()
        for i, (x, y, z) in enumerate(spots(9, .0, .35)): b.push(x, y - 1.0, z - .1, r.random() * 6); fern(b, 1.7 + r.random() * .7, i + 1); b.pop()
    if kind == "dune":
        for i, (x, y, z) in enumerate(spots(3, .35, .8)): b.push(x, y - .2, z - .3, r.random() * 6); palm(b, 4.6 + r.random() * 1.6, i + 5); b.pop()
        surf(b, M_, lambda u, v: ((u - .5) * w, -1.6 + 2.0 * v, 2.6 * (.55 + .45 * math.sin(u * 4.4 + 2.2)) * math.sin(v * 1.57)), 22, 6)
    if kind == "hill":
        for i, (x, y, z) in enumerate(spots(7, .2, .95)): b.push(x, y - .2, z - .3, r.random() * 6); tree(b, 3.6 + r.random() * 1.8, i + 3, 5200, 2.3, ("#3f7a2a", "#9cc24a") if i % 2 else ("#2f6a2a", "#7fae3e")); b.pop()
    if kind == "taiga":
        for i, (x, y, z) in enumerate(spots(15, .05, .95)): b.push(x, y - .3, z - .3, r.random() * 6); fir(b, 3.8 + r.random() * 2.8, i + 2); b.pop()
def balloon(b):
    """A balloon that is tied by a rope. Hot air is lighter, so it goes up."""
    C = ("#d9482b", "#f4eedd", "#1a8f96", "#f4eedd", "#e29a1f", "#f4eedd"); f = lambda u, v: (lambda R: (math.cos(u * math.tau) * R, math.sin(u * math.tau) * R, 6.2 + 7.6 * v))(3.7 * max(0, math.sin(math.pi * (.04 + .96 * v ** 1.5))) ** .72 + .02)
    for i in range(12): surf(b, plain(C[i % 6], .55, coat=.2), lambda u, v, i=i: f((i + u) / 12, v), 3, 14)
    Wk = wood("#8a5f3c", "#c89a66"); b.box(Wk, (0, 0, 3.2), (1.7, 1.7, 1.2)); b.box(plain("#5a3a24", .7), (0, 0, 3.82), (1.86, 1.86, .14)); [b.cyl(plain("#3a2c22", .7), (x * .8, y * .8, 3.85), (x * 1.0, y * 1.0, 6.3), .03, n=5) for x in (-1, 1) for y in (-1, 1)]; b.cyl(BRASS(), (0, 0, 4.5), (0, 0, 5.1), .18, n=12); b.cyl(plain("#ffb347", .4, em=3), (0, 0, 5.1), (0, 0, 5.8), .13, .02, n=10); b.cyl(plain("#c9b08a", .8), (0, 0, 0), (0, 0, 2.6), .035, n=6); b.cyl(concrete("#8f8a86"), (0, 0, 0), (0, 0, .3), .5, .4, n=16)
def lat_stone(b, deg, name=None):
    """A stone in the ground that says how far north you are."""
    b.slab(concrete("#efe8d8"), [(math.cos(math.tau * i / 8 + .3927) * .95, math.sin(math.tau * i / 8 + .3927) * .95) for i in range(8)], 0, .05); b.cyl(BRASS(), (0, 0, .05), (0, 0, .06), .84, n=40); b.cyl(concrete("#f6f1e4"), (0, 0, .06), (0, 0, .066), .78, n=40); [b.face(plain("#26313a", .7), [(x, y, .072) for x, y in q], group="flat") for q in tri_(glyphs(f"{deg}°", .62))]
def frond(b, m, root, turn, L, w, up, fall, n=12, fold=.35):
    """One long leaf that rises from its root and bends down with its own weight."""
    c, s_ = math.cos(turn), math.sin(turn); mid = lambda t: (root[0] + c * L * t * (1 - .12 * t), root[1] + s_ * L * t * (1 - .12 * t), root[2] + up * t - fall * t * t)
    def at(t, side): x, y, z = mid(t); k = w / 2 * math.sin(math.pi * min(1, .06 + t * .94) ** .75) ** .7 * side; return (x - s_ * k, y + c * k, z + abs(k) * fold)
    for i in range(n):
        for side in (-1, 1): q = [mid(i / n), at(i / n, side), at((i + 1) / n, side), mid((i + 1) / n)]; u = .25 + .5 * i / n + .15 * side; b.face(m, q if side < 0 else q[::-1], win=(u, u, u, 1), group="flat")
def banana(b, h=5.0, seed=1):
    """The wide leaves of a warm wood, taller than a grown-up."""
    r = random.Random(seed); G = (leaf("#3f8a2e", "#8fc24a"), leaf("#2f7a34", "#6fae3e"))
    for k, (x, y, s) in enumerate(((0, 0, 1), (.55, .3, .74), (-.5, .35, .62))):
        H = h * .42 * s; b.cyl(plain("#7f9a4c", .7), (x, y, 0), (x * 1.1, y, H), .17 * s, .10 * s, n=10)
        for i in range(8): a = math.tau * i / 8 + r.random() * .5; frond(b, G[(i + k) % 2], (x * 1.1, y, H - .1), a, h * .52 * s, .95 * s, h * (.62 + r.random() * .28) * s, h * (.34 + r.random() * .22) * s)
def fern(b, h=1.7, seed=1):
    """Fronds that open from one point, each a row of small leaves on both sides."""
    r = random.Random(seed); G = (leaf("#2f7a34", "#6fae3e"), leaf("#4a9a3a", "#a4cf58"))
    for i in range(30):
        a = math.tau * i / 30 + r.random() * .3; L = h * (.75 + r.random() * .45); up, fall = h * (.9 + r.random() * .7), h * (.6 + r.random() * .5); c, s_ = math.cos(a), math.sin(a)
        for j in range(1, 15):
            t = j / 14.5; x, y, z = c * L * t, s_ * L * t, .05 + up * t - fall * t * t; w = .44 * h * .6 * math.sin(math.pi * (.12 + t * .86)) ** .8
            for side in (-1, 1): b.face(G[i % 2], [(x, y, z), (x - s_ * w * side + c * w * .5, y + c * w * side + s_ * w * .5, z - w * .62), (x + c * .17 * h * .6, y + s_ * .17 * h * .6, z + .01)], win=(t, t, t, 1), group="flat")
def fir(b, h=7.6, seed=1):
    """A tree of the cold north. Its branches slope down, so the snow slides off before it breaks them."""
    r = random.Random(seed); G = (leaf("#1f4a3a", "#3f7a58"), leaf("#24573f", "#4f8f66")); N_ = plain("#eef4fb", .6); b.cyl(bark(), (0, 0, 0), (0, 0, h * .97), .20, .03, n=9); n = 15
    for k in range(n):
        z = .9 + (h - 1.0) * (k / n) ** .92; R = (h * .27) * (1 - k / n) ** .85 + .22; m = 15 if k < 10 else 9
        for i in range(m):
            a = math.tau * (i + .5 * (k % 2)) / m + r.random() * .16; L = R * (.84 + r.random() * .3); c, s_ = math.cos(a), math.sin(a)
            for j, (u, w) in enumerate(((.30, .46), (.62, .36), (1.0, .20))):
                g = lambda t, q, e=0: (c * L * t - s_ * q, s_ * L * t + c * q, z + .16 - L * t * .46 + e); w_ = w * (.5 + R * .32); b.face(G[(i + j) % 2], [g(max(0, u - .42), -w_ * .30), g(u, -w_), g(u + .10, 0), g(u, w_), g(max(0, u - .42), w_ * .30)][::-1], win=(u * .8,) * 3 + (1,), group="flat")
                if r.random() < .62: b.face(N_, [g(max(0, u - .34), -w_ * .2, .05), g(u - .04, -w_ * .66, .05), g(u + .03, 0, .06), g(u - .04, w_ * .66, .05), g(max(0, u - .34), w_ * .2, .05)][::-1], group="flat")
LATS = {0: "קו המשווה", 23: "חוג הסרטן", 66: "חוג הקוטב", 90: "הקוטב הצפוני"}
def lat_sign(b, deg):
    """An arrow post at the lines that have a name."""
    Wd = wood("#6b4a30", "#a8845c"); c = {0: "#2f7a38", 23: "#d98a1f", 66: "#2c62b8", 90: "#7a3fb0"}[deg]; b.box(Wd, (0, 0, 1.15), (.16, .16, 2.3)); b.box(plain(c, .4, coat=.5), (0, -.12, 1.95), (2.9, .08, .66)); text(b, LATS[deg], 0, -.17, 1.95, .36, plain("#fbf3df", .5), .02); b.box(plain("#fbf3df", .5), (0, -.12, 1.36), (1.2, .08, .42)); text(b, {0: "0°", 23: "23.4°", 66: "66.6°", 90: "90°"}[deg], 0, -.17, 1.36, .28, plain("#26313a", .6), .02)
def camp(b):
    """A sledge with what you take to the pole."""
    Wd = wood("#8a5f3c", "#c89a66"); [b.pipe(Wd, [(x, -1.3, .45), (x, -1.15, .16), (x, -.8, .06), (x, 1.3, .06)], .06, n=8) for x in (-.4, .4)]; [b.box(Wd, (0, y, .34), (.95, .14, .07)) for y in (-.7, -.2, .3, .8, 1.2)]; [b.cyl(Wd, (x, y, .06), (x, y, .34), .04, n=6) for x in (-.4, .4) for y in (-.7, .3, 1.2)]; b.box(plain("#d9402b", .5), (0, .1, .66), (.8, .9, .56)); b.box(plain("#2c62b8", .5), (0, .95, .58), (.8, .6, .42)); b.cyl(plain("#e29a1f", .6), (-.45, -.42, .62), (.45, -.42, .62), .2, n=14); [b.box(plain("#26313a", .7), (0, y, .66), (.84, .05, .60)) for y in (-.1, .3)]

PI_ = math.pi
# ---- The harbour of equal shares. One river, three equal falls; everything here is shared out, and what is left over stands beside it
FALL = (-13, 0, 13)
def falls_wall(b, w=40.0, h=11.0, d=5.0, half=2.6):
    """A dam at the end of the harbour. The river comes along its top and falls through three openings of the same size."""
    S = brick("#a9a08e", "#8f8676", "#d6cebd", .5); T = concrete("#e0d8c8"); D = plain("#22282c", .5); M = metal("#22282c", .4, .2); E = (-w / 2,) + tuple(x + s * half for x in FALL for s in (-1, 1)) + (w / 2,)
    b.box(S, (0, d / 2, h / 2 - 1), (w, d, h + 2)); b.box(T, (0, -.10, .25), (w, .5, .5)); b.box(T, (0, -.16, h * .52), (w, .5, .34))
    for i in range(0, len(E), 2): x0, x1 = E[i], E[i + 1]; b.box(S, ((x0 + x1) / 2, d / 2, h + .9), (x1 - x0, d, 1.8)); b.box(T, ((x0 + x1) / 2, d / 2, h + 1.92), (x1 - x0 + .3, d + .4, .26))
    b.box(shallow("#35bfc0"), (0, d / 2 + .4, h + .2), (w - .8, d - 1.0, .3), group="flat")
    for i, x in enumerate(FALL):
        b.box(T, (x, -.55, h - .06), (half * 2 + .5, 1.5, .34)); b.box(plain("#51707a", .5), (x, -.03, h / 2 - .4), (half * 2 + .2, .12, h - .8)); [b.box(T, (x + s * (half + .35), -.45, h * .5 - .5), (.5, 1.1, h + 1)) for s in (-1, 1)]; C = plain(("#1fa3ab", "#2f6fc4", "#6a3fc0")[i], .4, coat=.4)
        b.box(M, (x, 1.2, h + 4.2), (half * 2 + 1.4, .5, .4)); [b.box(M, (x + s * (half + .45), 1.2, h + 3.0), (.36, .5, 2.6)) for s in (-1, 1)]; b.box(C, (x, 1.2, h + 2.95), (half * 2, .24, 1.7)); [b.box(M, (x + s * 1.2, 1.2, h + 4.1), (.14, .14, 1.6)) for s in (-1, 1)]; b.cyl(BRASS(), (x, .9, h + 4.95), (x, .7, h + 4.95), .62, n=24); b.cyl(M, (x, .72, h + 4.95), (x, .66, h + 4.95), .46, n=24)
        [b.box(IVORY(), (x + (k - 2) * half * .4, 1.04, h + 2.95), (.10, .06, 1.1)) for k in range(5)]
    for x in (-19.0, -6.5, 6.5, 19.0): b.box(S, (x, -.5, h / 2 - .5), (1.9, 1.4, h + 1)); b.box(T, (x, -.5, h + .1), (2.3, 1.8, .4)); b.box(S, (x, -.5, h + 1.6), (1.5, 1.3, 2.7)); b.box(T, (x, -.5, h + 3.05), (2.0, 1.8, .3)); b.cyl(T, (x, -.5, h + 3.2), (x, -.5, h + 4.0), .62, .2, n=8); b.box(T, (x, -1.24, h * .72), (1.1, .12, 1.7)); b.box(plain("#2f6f73", .5), (x, -1.31, h * .72), (.8, .06, 1.4))
def pour(b, half=2.5, h=11.0): surf(b, fall(), lambda u, v: ((u - .5) * 2 * half, -1.35 - .35 * v, h + .15 - v * (h + 1.1)), 24, 12, su=5, sv=3)
def barge(b, col="#c9472b"):
    """A flat boat for cargo. There is room on it for four barrels, two and two."""
    H_ = plain(col, .4, coat=.3); Wd = wood("#7a5232", "#b78a5a", .2); P_ = [(-3.3, .75), (-2.9, 1.25), (1.9, 1.25), (3.0, .8), (3.7, 0), (3.0, -.8), (1.9, -1.25), (-2.9, -1.25), (-3.3, -.75)][::-1]; b.slab(H_, P_, -.35, .52); b.slab(plain("#f1ead9", .4, coat=.3), [(x * 1.015, y * 1.03) for x, y in P_], .40, .56); b.slab(Wd, [(x * .93, y * .88) for x, y in P_], .50, .585)
    b.box(plain("#f1ead9", .4, coat=.3), (-2.35, 0, 1.15), (1.2, 1.5, 1.2)); b.box(H_, (-2.35, 0, 1.82), (1.5, 1.8, .16)); [b.box(plain("#22343c", .15, coat=1), (x, y, 1.3), (sx, sy, .5)) for x, y, sx, sy in ((-1.735, 0, .04, 1.1), (-2.35, -.76, .8, .04), (-2.35, .76, .8, .04), (-2.965, 0, .04, 1.1))]; b.cyl(metal("#22282c", .4, .2), (-2.7, .4, 1.9), (-2.7, .4, 2.5), .10, n=10); [b.cyl(metal("#22282c", .4, .2), (2.7, y, .5), (2.7, y, .95), .06, n=8) for y in (-.4, .4)]
def crate(b, k=.78, c="#c9a064"): Wd = wood("#a87a45", "#dcb67c", .13); D = wood("#7d5630", "#a87a45", .2); b.box(Wd, (0, 0, k / 2), (k * .94, k * .94, k * .94)); [b.box(D, (x, y, z), sz) for a in (-1, 1) for c_ in (-1, 1) for x, y, z, sz in ((a * k * .46, c_ * k * .46, k / 2, (k * .11, k * .11, k)), (a * k * .46, 0, k / 2 + c_ * k * .455, (k * .11, k, k * .11)), (0, a * k * .46, k / 2 + c_ * k * .455, (k, k * .11, k * .11)))]
def hand_cart(b, col="#1f8f96"):
    """A cart from the store, with its three crates. All the carts carry the same."""
    M = metal("#22282c", .4, .2); b.box(wood("#7a5232", "#b78a5a", .2), (0, 0, .52), (1.9, 1.05, .10)); b.box(plain(col, .45, coat=.3), (0, 0, .43), (1.98, 1.12, .12))
    for x in (-.6, .6): [b.cyl(M, (x, y - .05, .26), (x, y + .05, .26), .26, n=20) or b.cyl(plain("#f0b429", .4, coat=.4), (x, y - .06, .26), (x, y + .06, .26), .13, n=14) for y in (-.5, .5)]
    for y in (-.42, .42): b.cyl(M, (-.95, y, .5), (-1.35, y, 1.25), .03, n=6)
    b.cyl(M, (-1.35, -.42, 1.25), (-1.35, .42, 1.25), .035, n=8)
    for x, y, z, a in ((-.44, 0, .57, .04), (.44, .02, .57, -.05), (.02, 0, 1.35, .12)):
        with b.push(x, y, z, a): crate(b)
def slate(b, t="17 : 5"):
    """A slate on legs. It asks, and the things that stand beside it are the answer."""
    Wd = wood("#6b4a30", "#b98a5c"); b.box(Wd, (0, .04, 1.25), (1.9, .10, 1.25), (.14, 0, 0)); b.box(plain("#1d2624", .85), (0, -.02, 1.25), (1.66, .06, 1.02), (.14, 0, 0)); [b.box(Wd, (x, -.10, .55), (.10, .08, 1.15), (.14, 0, 0)) for x in (-.8, .8)]; [b.box(Wd, (x, .36, .62), (.08, .06, 1.3), (-.30, 0, 0)) for x in (-.8, .8)]
    with b.push(0, -.06, 1.25, 0, .14): text(b, t, 0, 0, 0, .56, plain("#f1efe6", .9), .012)
def marble_stall(b):
    """Four jars with five marbles in each, and a tray with what was left over: 23 shared by 4."""
    Wd = wood("#6b4a30", "#b98a5c"); M = metal("#22282c", .4, .2); A2 = ("#efe7d8", "#2f6fc4"); C = ("#e8622f", "#f0b429", "#1fa3ab", "#6a3fc0", "#d2457c"); b.box(Wd, (0, 0, .80), (4.8, 1.4, .10)); [b.box(Wd, (x, y, .39), (.12, .12, .78)) for x in (-2.25, 2.25) for y in (-.55, .55)]; b.box(Wd, (0, -.66, .5), (4.8, .05, .52)); b.box(plain("#1d2624", .85), (0, -.71, .5), (1.5, .04, .46)); text(b, "23 : 4", 0, -.735, .5, .34, plain("#f1efe6", .9), .008)
    for i in range(4):
        x = -1.85 + i * .92; b.cyl(plain("#dfeeee", .12, coat=1), (x, .1, .86), (x, .1, .98), .40, n=24); ring(b, clear(), (x, .1), .36, .38, 1.02, 1.62, 24); ring(b, BRASS(), (x, .1), .33, .43, 1.60, 1.70, 24)
        for k, (dx, dy, dz) in enumerate(((-.21, -.12, .15), (.0, -.20, .15), (.21, -.12, .15), (-.11, -.14, .39), (.11, -.14, .39))): bead(b, plain(C[(k + i) % 5], .15, coat=1), (x + dx, .1 + dy, .98 + dz), .13, 14, 9)
    b.box(wood("#a87b48", "#e0b87c", .1), (1.85, -.05, .88), (.95, .8, .08)); [b.box(wood("#a87b48", "#e0b87c", .1), (1.85, y, .95), (.99, .05, .18)) for y in (-.46, .36)]; [bead(b, plain(C[k], .15, coat=1), (1.60 + k * .25, -.05 + (k % 2) * .1, 1.07), .15, 14, 9) for k in range(3)]
    for x in (-2.4, 2.4): [b.cyl(M, (x, y, 0), (x, y, 2.75 if y < 0 else 3.15), .035, n=8) for y in (-.9, .75)]
    b.box(awning(*A2), (0, -.12, 2.98), (5.2, 2.1, .04), (.22, 0, 0)); b.box(awning(*A2), (0, -1.14, 2.64), (5.2, .03, .28))
def crate_sign(b):
    """The name of the place: five crates on one beam, a letter to each, and the same room between them."""
    M = metal("#e8a12c", .4, .4); D = metal("#22282c", .4, .2); C = ("#1f8f96", "#c9472b", "#2f6fc4", "#e8a12c", "#6a3fc0"); L = 9.4
    for x in (-L / 2, L / 2): b.box(M, (x, 0, 3.0), (.42, .42, 6.0)); b.box(concrete("#cfc6b6"), (x, 0, .2), (1.1, 1.1, .4)); [b.box(M, (x, s * .55, .95), (.16, .16, 1.7), (s * .6, 0, 0)) for s in (-1, 1)]
    b.box(M, (0, 0, 5.95), (L + 1.6, .5, .5)); [b.box(D, (0, s * .26, 5.95), (L + 1.6, .03, .10)) for s in (-1, 1)]
    for i, c in enumerate("חילוק"):
        x = 3.44 - i * 1.72; b.box(D, (x, 0, 5.62), (.5, .6, .22)); [b.cyl(D, (x + s * .0, 0, 5.5), (x + s * .55, 0, 4.72), .022, n=5) for s in (-1, 1)]
        with b.push(x, 0, 3.32): crate(b, 1.42)
        for t in (0, PI_):
            with b.push(x, 0, 4.03, t): b.box(plain(C[i], .45, coat=.3), (0, -.70, 0), (1.04, .06, 1.04)); text(b, c, 0, -.73, 0, .86, IVORY(), .025)
def iron_deck(b, L=8.6, w=3.0, rise=.75):
    """The stones of that bridge."""
    T = tiles("#8f979c", "#7f878c", .5, .25, .5); k = 18; Pt = [(-L / 2 + L * i / k, deck(i / k, rise)) for i in range(k + 1)]
    for (x0, z0), (x1, z1) in zip(Pt, Pt[1:]): b.box(T, ((x0 + x1) / 2, 0, (z0 + z1) / 2 - .06), (math.hypot(x1 - x0, z1 - z0) + .02, w, .12), (0, -math.atan2(z1 - z0, x1 - x0), 0))
def iron_bridge(b, L=8.6, w=3.0, rise=.75):
    """A small riveted bridge from pier to pier. Every one of the three is the same."""
    M = metal("#1f6f78", .4, .4); D = metal("#174f57", .4, .3); k = 18; Pt = [(-L / 2 + L * i / k, deck(i / k, rise)) for i in range(k + 1)]
    iron_deck(b, L, w, rise)
    for y in (-w / 2, w / 2):
        b.prism(M, ([(x, z + .06) for x, z in Pt] + [(x, z - .5 - .5 * abs(2 * i / k - 1) ** 2) for i, (x, z) in list(enumerate(Pt))[::-1]])[::-1], y - .10, y + .10); b.pipe(M, [(x, y, z + 1.05) for x, z in Pt], .06, n=6)
        for i in range(0, k + 1, 3): x, z = Pt[i]; b.box(M, (x, y, z + .5), (.12, .12, 1.1)); bead(b, BRASS(), (x, y, z + 1.16), .10, 10, 6)
        for i in range(0, k, 3): (x0, z0), (x1, z1) = Pt[i], Pt[i + 3]; b.cyl(D, (x0, y, z0 + .1), (x1, y, z1 + .98), .03, n=5); b.cyl(D, (x0, y, z0 + .98), (x1, y, z1 + .1), .03, n=5)

# ---- The place of fractions. Everything here is cut into parts that are truly equal, and the numbers on a thing say what is seen of it
def frac(b, n, m, x, y, z, h, mat, depth=.02):
    """A fraction as it is written: one number over the other. h is the height of the whole of it."""
    if not m: return text(b, str(n), x, y, z, h * .72, mat, depth)
    text(b, str(n), x, y, z + h * .29, h * .42, mat, depth); text(b, str(m), x, y, z - h * .29, h * .42, mat, depth); b.box(mat, (x, y - depth / 2, z), (h * .36 * max(len(str(n)), len(str(m))) ** .6, depth, h * .055))
HALF = dict(w=5.4, d=8.0, gap=2.8, lean=.05)
def broken_half(b, seed=1):
    """One half of a house that broke in two. The same half, turned round, is the other one: that is what makes them halves. The break is at -x."""
    with b.push(HALF["gap"] / 2, -HALF["d"] / 2, 0, 0, 0, HALF["lean"]): half_house(b, HALF["w"], HALF["d"], 2, "#dcb27a", seed)
def loose_bricks(b):
    """What still hangs in the air between the halves, higher than a head."""
    r = random.Random(12); M_ = [brick("#a8603f", "#8a4a34"), plaster("#dcb27a", .7), brick("#a8603f", "#8a4a34"), wood()]
    for i in range(26): z = 3.0 + r.random() ** 1.3 * 7.4; s = .20 + r.random() * .34; b.box(r.choice(M_), ((r.random() - .5) * (1.7 + z * .10), (r.random() - .5) * 6.6, z), (s * 1.5, s * .8, s * .62), (r.random() * 1.2 - .6, r.random() * 1.2 - .6, r.random() * 3))
QUARTER = 5.2; QCOL = ("#e8622f", "#f0b429", "#1fa3ab", "#6a3fc0")
def pane_on(b, x, z, w, h, F, bars=(1, 1)):
    """A window that sits on a wall, with its bars."""
    b.box(F, (x, -.06, z), (w + .22, .14, h + .22)); b.box(plain("#2d5a6e", .12, coat=1), (x, -.10, z), (w, .10, h)); [b.box(F, (x - w / 2 + w * (k + 1) / (bars[0] + 1), -.16, z), (.07, .05, h)) for k in range(bars[0])]; [b.box(F, (x, -.16, z - h / 2 + h * (k + 1) / (bars[1] + 1)), (w, .05, .07)) for k in range(bars[1])]
def quarter(b, i):
    """A quarter of a house: a room of the same size as the other three, with its own colour. Four of them are one house."""
    s, d, C = QUARTER, 7.2, plain(QCOL[i], .4, coat=.4); W_ = plaster("#f1ebdf", .3); F = metal("#22282c", .4, .1); r = random.Random(i + 3); b.box(W_, (0, d / 2, s / 2), (s - .1, d, s - .1))
    for x in (-1, 1): b.box(C, (x * (s / 2 - .16), d / 2, s / 2), (.34, d + .24, s))
    for z in (.17, s - .17): b.box(C, (0, d / 2, z), (s, d + .24, .34))
    if i < 2:                                                               # below: a door and a window
        x = (-1, 1)[i]; b.box(C, (x * 1.05, -.05, 1.52), (1.6, .16, 2.4)); b.box(plain("#f6efe0", .4, coat=.3), (x * 1.05, -.12, 1.46), (1.24, .1, 2.2)); b.cyl(BRASS(), (x * 1.05 - x * .42, -.24, 1.4), (x * 1.05 - x * .42, -.24, 1.75), .03, n=6); [b.box(F, (x * 1.05, -.18, z), (.9, .03, .05)) for z in (1.0, 1.7)]
        pane_on(b, -x * .98, 2.25, 1.7, 2.1, F); b.box(C, (-x * .98, -.10, .95), (2.0, .34, .12)); leaves(b, (-x * .98, -.16, 1.02), (1.9, .4, .45), 70, r, ("#3f7a34", ("#e8622f", "#f0b429")[i]), .08)
    else:                                                                   # above: one wide window, and a small round one
        pane_on(b, 0, 2.35, 3.5, 2.4, F, (3, 1)); b.box(C, (0, -.10, .95), (3.9, .34, .12)); leaves(b, (0, -.16, 1.02), (3.6, .4, .42), 110, r, ("#3f7a34", ("#1fa3ab", "#a06ae0")[i - 2]), .08)
    for x in (-1, 1):
        with b.push(x * (s / 2 + .012), d / 2, s / 2, x * PI_ / 2): frac(b, 1, 4, 0, 0, 0, 3.9, plain("#f6eedd", .5), .012)
    b.cyl(IVORY(), (0, -.10, s - .78), (0, -.16, s - .78), .42, n=36); b.cyl(C, (0, -.09, s - .78), (0, -.13, s - .78), .50, n=36); frac(b, 1, 4, 0, -.162, s - .78, .60, plain("#22282c", .5), .02)
def three_quarters(b):
    """Three quarters of the house stand. The place of the last one is still open."""
    s = QUARTER; [b.push(x * s / 2, 0, z * s) and quarter(b, i) or b.pop() for i, x, z in ((0, -1, 0), (1, 1, 0), (2, -1, 1))]; b.box(concrete("#cfc6b6"), (0, 3.6, .03), (s * 2 + .8, 8.4, .10)); [b.cyl(steel(), (s / 2 + x, y, s), (s / 2 + x, y, s + .55), .035, n=6) for x in (-1.9, 0, 1.9) for y in (.7, 3.6, 6.5)]
def last_quarter(b):
    """The quarter that hangs from the crane. Its hook is 3.4 m over it."""
    quarter(b, 3); s = QUARTER; M = metal("#22282c", .4, .2)
    for x in (-1, 1):
        for y in (.7, 6.5): b.cyl(M, (x * 1.9, y, s), (0, 3.6, s + 3.1), .035, n=5)
    b.box(plain("#f0b429", .4, coat=.4), (0, 3.6, s + 3.3), (.7, .5, .6)); b.cyl(M, (0, 3.6, s + 3.5), (0, 3.6, s + 4.1), .06, n=6)
def yellow_crane(b, h=20.2, out=7.2):
    """A tower crane. It stands at 0,0 and its arm goes to -x; the hook hangs from the arm at -out, 1.2 m under it."""
    Y_ = metal("#f0b01c", .4, .4); n = 10; k = h / n
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): b.box(Y_, (sx * .62, sy * .62, h / 2), (.17, .17, h))
    for j in range(n):
        for p, q in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): b.cyl(Y_, (p[0] * .62, p[1] * .62, j * k), (q[0] * .62, q[1] * .62, (j + 1) * k), .05, n=4, caps=False); b.box(Y_, ((p[0] + q[0]) * .31, (p[1] + q[1]) * .31, j * k), (1.3 if p[1] == q[1] else .1, 1.3 if p[0] == q[0] else .1, .1))
    b.box(concrete("#cfc6b6"), (0, 0, .3), (2.8, 2.8, .6)); b.box(plain("#f4efe4", .4), (-.2, -1.35, h - 1.1), (1.5, 1.3, 1.9)); b.box(plain("#2a4a5a", .2, coat=1), (-.2, -2.02, h - .9), (1.3, .06, 1.1)); L = out + 8.5; m = 13
    for sy in (-.5, .5): b.box(Y_, ((6 - L) / 2, sy, h), (L + 6, .15, .15))
    b.box(Y_, ((-L) / 2, 0, h + 1.25), (L, .15, .15)); b.cyl(Y_, (0, 0, h), (0, 0, h + 4.2), .13, n=6); [b.cyl(metal("#22282c", .4, .2), (0, 0, h + 4.2), (x, 0, h + z), .035, n=5) for x, z in ((-L * .62, 1.3), (5.6, .1))]
    for j in range(m):
        x = -L * j / m; e = -L / m
        for sy in (-.5, .5): b.cyl(Y_, (x, sy, h), (x + e / 2, 0, h + 1.25), .045, n=4, caps=False); b.cyl(Y_, (x + e / 2, 0, h + 1.25), (x + e, sy, h), .045, n=4, caps=False)
    b.box(concrete("#b9b1a4"), (5.0, 0, h - .7), (1.8, 1.3, 1.7)); b.box(metal("#22282c", .4, .2), (-out, 0, h - .3), (1.0, 1.2, .3)); b.cyl(metal("#22282c", .4, .2), (-out, 0, h - .3), (-out, 0, h - 1.2), .05, n=6)
def sliced_tower(b, w=6.0, q=4.6):
    """A clock tower over the canal, cut into four equal slices that slid apart. It is a quarter past ten, and the quarter of the clock that has passed is painted."""
    r = random.Random(3); W_ = plaster("#e0b985", .6); T = concrete("#efe4cd"); S = brick("#cdb48a", "#b89a6e", "#d9c9a8", .5); base = 5.4; R = 3.7; A = [(math.cos(PI_ * i / 16) * R, math.sin(PI_ * i / 16) * R - .2) for i in range(17)]
    b.prism(S, [(-7.6, -1.7), (-R, -1.7)] + A[::-1] + [(R, -1.7), (7.6, -1.7), (7.6, base), (-7.6, base)], 0, 8.0); b.box(T, (0, 4.0, base + .06), (15.8, 8.5, .34)); [b.pipe(T, [(x, y, z + .02) for x, z in A], .20, n=8) for y in (-.02, 8.02)]
    for x in (-5.65, 5.65): b.box(plain("#2f6f5e", .5, coat=.2), (x, -.06, 1.25), (1.5, .16, 2.5)); b.box(T, (x, -.05, 2.62), (1.9, .3, .26)); b.box(plain("#f0b429", .4, coat=.4), (x + .45, -.17, 1.2), (.08, .06, .3))
    for i, (dx, dy, a) in enumerate(((0, 0, 0), (.75, -.1, .07), (-.55, 0, -.10), (.35, -.1, .06))):
        with b.push(dx, 4.0 + dy, base + .24 + i * (q + .5), a):
            b.box(W_, (0, 0, q / 2), (w, w, q)); [b.box(T, (0, 0, z), (w + .36, w + .36, .26)) for z in (.13, q - .13)]; b.box(plain(QCOL[i], .4, coat=.4), (0, 0, q + .12), (w * .94, w * .94, .26)); i and b.box(plain("#4a3a30", .9), (0, 0, -.12), (w * .5, w * .5, .3))
            for t in range(4):
                with b.push(0, 0, 0, t * PI_ / 2):
                    if i < 3:
                        for x in (-1.35, 1.35): b.box(T, (x, -w / 2 - .02, q / 2), (1.5, .16, 2.7)); b.box(plain("#22343c", .2, coat=1), (x, -w / 2 - .08, q / 2), (1.12, .08, 2.3)); b.box(plain("#f4ead6", .5), (x, -w / 2 - .13, q / 2), (.09, .05, 2.3)); b.box(plain("#f4ead6", .5), (x, -w / 2 - .13, q / 2 + .3), (1.12, .05, .09)); b.box(T, (x, -w / 2 - .12, q / 2 - 1.4), (1.7, .4, .16))
                    else: y = -w / 2; R_ = 1.86; z0 = q / 2; D = plain("#22282c", .5); b.cyl(BRASS(), (0, y, z0), (0, y - .16, z0), R_ + .16, n=48); b.cyl(plain("#fbf6ea", .4), (0, y - .02, z0), (0, y - .20, z0), R_, n=48); b.prism(plain("#f0b429", .4, coat=.3), [(0, z0)] + [(math.sin(PI_ / 2 * k / 12) * (R_ - .06), z0 + math.cos(PI_ / 2 * k / 12) * (R_ - .06)) for k in range(13)][::-1], y - .23, y - .19); [b.box(D, (math.sin(math.tau * k / 12) * 1.58, y - .25, z0 + math.cos(math.tau * k / 12) * 1.58), (.10 if k % 3 else .17, .04, .30 if k % 3 else .40), (0, math.tau * k / 12, 0)) for k in range(12)]; [b.box(D, (math.sin(g) * l / 2, y - .29, z0 + math.cos(g) * l / 2), (t_, .05, l), (0, g, 0)) for g, l, t_ in ((math.tau * 10.25 / 12, .95, .17), (math.tau / 4, 1.42, .11))]; b.cyl(BRASS(), (0, y - .2, z0), (0, y - .34, z0), .14, n=16)
            if i == 3:
                e = w / 2 + .45; top = q + 3.5
                for t in range(4):
                    with b.push(0, 0, 0, t * PI_ / 2): b.face(metal("#b5532f", .7, .2, ribs=.34), [(-e, -e, q + .2), (e, -e, q + .2), (0, 0, top)], [(-e, 0), (e, 0), (0, 5)], group="flat")
                b.cyl(BRASS(), (0, 0, top - .2), (0, 0, top + 1.5), .07, n=8); bead(b, BRASS(), (0, 0, top + .7), .24, 14, 9)
PIE_R = 5.6; PIE_C = ("#e8622f", "#f0b429", "#f1e4c8", "#d2457c", "#c98a4a")
def pie_square(b):
    """A round place in eight equal parts. Three of them are water. The rest is dry: how much is that?"""
    for i in range(8):
        a0, a1 = math.tau * i / 8, math.tau * (i + 1) / 8; am = (a0 + a1) / 2; o = (math.cos(am) * .10, math.sin(am) * .10); P_ = [(o[0], o[1])] + [(math.cos(a0 + (a1 - a0) * t / 8) * PIE_R + o[0] * .5, math.sin(a0 + (a1 - a0) * t / 8) * PIE_R + o[1] * .5) for t in range(9)]
        b.slab(shallow("#35bfc0") if i in (1, 2, 3) else tiles(PIE_C[(i - 4) % 8 % 5], PIE_C[(i - 4) % 8 % 5], .5, .25, .5), P_, -.1, .10 if i in (1, 2, 3) else .20, group="flat")
        b.box(concrete("#efe6d4"), (math.cos(a0) * PIE_R / 2, math.sin(a0) * PIE_R / 2, .10), (PIE_R, .20, .28), (0, 0, a0))
    ring(b, concrete("#e2d8c6"), (0, 0), PIE_R, PIE_R + .75, -.1, .30, 64); b.cyl(concrete("#efe6d4"), (0, 0, 0), (0, 0, .34), .55, n=32)
def pie_jets(b): r = random.Random(4); [jet(b, (math.cos(a) * q, math.sin(a) * q, .1), 1.0 + r.random() * .9, .03) for i in (1, 2, 3) for k in range(5) for a, q in [(math.tau * (i + .16 + .68 * r.random()) / 8, PIE_R * (.38 + .5 * r.random()))]]
def deck(t, rise): return rise * max(0, math.sin(math.pi * t)) ** .8 + .12
def bridge_deck(b, n=4, L=9.6, w=3.6, rise=1.15):
    """The planks of that bridge. A yellow plank marks every part of the way."""
    Wd = wood("#8a5a38", "#c08a58", .2); k = 48; Pt = [(-L / 2 + L * i / k, deck(i / k, rise)) for i in range(k + 1)]
    for i in range(k): (x0, z0), (x1, z1) = Pt[i], Pt[i + 1]; b.box((Wd, plain("#f0b429", .5))[i % (k // n) in (0, k // n - 1) and 0 < i < k - 1], ((x0 + x1) / 2, 0, (z0 + z1) / 2 - .06), (math.hypot(x1 - x0, z1 - z0) - .02, w, .12), (0, -math.atan2(z1 - z0, x1 - x0), 0))
def line_bridge(b, n=4, L=9.6, w=3.6, rise=1.15):
    """A white bridge that is a line of numbers: 0 on one bank, 1 on the other, and the parts of the way between them. Whoever crosses it walks the fractions."""
    W_ = plain("#f1efe8", .35, coat=.4); k = 48; Pt = [(-L / 2 + L * i / k, deck(i / k, rise)) for i in range(k + 1)]; M = metal("#d9dde0", .35, .1); D = plain("#22282c", .5)
    bridge_deck(b, n, L, w, rise)
    A = [(-L / 2 + .3 + (L - .6) * i / 24, -1.55 + 1.75 * math.sin(math.pi * i / 24) ** .7) for i in range(25)]
    for s in (-1, 1):
        y = s * w / 2; b.prism(W_, [(x, z + .02) for x, z in Pt[::2]] + A[::-1], y - .11, y + .11); H = [(-L / 2 + .15 + (L - .3) * i / 24, .1 + 3.1 * math.sin(math.pi * i / 24) ** .62) for i in range(25)]
        b.pipe(W_, [(x, y, z) for x, z in H], .13, n=8); b.pipe(M, [(x, y, z + 1.0) for x, z in Pt[::2]], .045, n=6)
        for i in range(2, 23, 2): x, z = H[i]; zz = deck((x + L / 2) / L, rise); b.cyl(M, (x, y, zz), (x, y, z), .028, n=5)
        for i in range(n + 1):
            x = -L / 2 + L * i / n; x = max(-L / 2 + .42, min(L / 2 - .42, x)); z = deck((x + L / 2) / L, rise) + .74; e = s * .13; a, m = (i, n) if 0 < i < n else (i // n, 0); g = math.gcd(a, m) if m else 1
            b.cyl(plain(("#1f6f78", "#c9472b")[n == 3], .35, coat=.5), (x, y - e, z), (x, y + e, z), .50, n=32); b.cyl(IVORY(), (x, y - e * 1.25, z), (x, y + e * 1.25, z), .42, n=32)
            for t in (0, math.pi):
                with b.push(x, y, z, t): frac(b, a // g, m // g if m else 0, 0, -abs(e) * 1.25, 0, .62, D, .02)
def pie_stall(b):
    """A stall of round pies, cut into halves, quarters and eighths. The slate says how much is left of each."""
    Wd = wood("#6b4a30", "#b98a5c"); M = metal("#22282c", .4, .2); S = plain("#1d2624", .85); C = plain("#f1efe6", .9); A_ = ("#efe7d8", "#d2457c"); b.box(Wd, (0, 0, .80), (4.8, 1.5, .10)); [b.box(Wd, (x, y, .39), (.12, .12, .78)) for x in (-2.25, 2.25) for y in (-.6, .6)]; b.box(Wd, (0, .1, .28), (4.5, 1.1, .06))
    for i, (n, have, crust, top) in enumerate(((2, 1, "#c98a48", "#b8324a"), (4, 3, "#d09a55", "#e8a12c"), (8, 5, "#c08040", "#5b3a8a"))):
        x = (i - 1) * 1.56
        with b.push(x, -.10, 1.02, 0, .34):
            b.cyl(IVORY(), (0, 0, -.05), (0, 0, .0), .72, n=40)
            for k in range(have): a0, a1 = [math.pi / 2 + math.tau * (k + e) / n for e in (0, 1)]; am = (a0 + a1) / 2; f = lambda R: [(math.cos(am) * .02, math.sin(am) * .02)] + [(math.cos(a0 + (a1 - a0) * (t + .0) / 10) * R + math.cos(am) * .02, math.sin(a0 + (a1 - a0) * t / 10) * R + math.sin(am) * .02) for t in range(11)]; b.slab(plain(crust, .7), f(.64), 0, .15); b.slab(plain(top, .3, coat=.6), f(.54), .1, .17)
        b.box(S, (x, -.80, .52), (.72, .04, .66), (-.10, 0, 0)); frac(b, have, n, x, -.835, .52, .54, C, .008)
    for x in (-2.4, 2.4): [b.cyl(M, (x, y, 0), (x, y, 2.75 if y < 0 else 3.15), .035, n=8) for y in (-.95, .75)]
    b.box(awning(*A_), (0, -.15, 2.98), (5.2, 2.2, .04), (.22, 0, 0)); b.box(awning(*A_), (0, -1.21, 2.63), (5.2, .03, .28))
def fill_tubes(b):
    """Three tall glasses of the same size. The rings cut each of them into three equal parts, and the water says how many are full."""
    b.box(concrete("#cfc6b6"), (0, 0, .32), (4.6, 1.5, .64)); H = 3.0
    for i, c in enumerate(("#e8622f", "#f0b429", "#1fa3ab")):
        x = (i - 1) * 1.45; b.cyl(plain("#e6f1f0", .15, coat=1), (x, 0, .64 + H * (i + 1) / 3), (x, 0, .7 + H), .47, n=28); b.cyl(plain(c, .15, coat=1), (x, 0, .64), (x, 0, .64 + H * (i + 1) / 3), .50, n=28); [ring(b, BRASS(), (x, 0), .48, .58, .64 + H * k / 3 - .05, .64 + H * k / 3 + .05, 28) for k in range(4)]; b.cyl(BRASS(), (x, 0, .7 + H), (x, 0, .92 + H), .52, .14, n=28); frac(b, *((i + 1, 3) if i < 2 else (1, 0)), x, -.76, .32, .52, plain("#22282c", .5), .02)
def fraction_wall(b, L=11.4, h=.74):
    """One, two halves, three thirds, four quarters, six sixths: every row of the wall is as long as the others."""
    rows = (1, 2, 3, 4, 6); C = ("#c9472b", "#e8a12c", "#1f8f96", "#5b3fb0", "#c43f74"); b.box(concrete("#cfc6b6"), (0, .1, .10), (L + .4, .9, .2))
    for j, n in enumerate(rows):
        for i in range(n): w = L / n; x = -L / 2 + (i + .5) * w; b.box(plaster(C[j], .35), (x, 0, .2 + (j + .5) * h), (w - .06, .56, h - .05)); [b.push(0, 0, 0, a) and frac(b, 1, n if n > 1 else 0, x if a == 0 else -x, -.285, .2 + (j + .5) * h, .56, IVORY(), .02) or b.pop() for a in (0, math.pi)]
    b.box(concrete("#e2d8c6"), (0, 0, .2 + 5 * h + .07), (L + .2, .74, .16))
def broken_sign(b, w=7.6, h=3.0):
    """The name of the place, on a board that broke through its middle letter. What is written broke with it."""
    from shapely.geometry import Polygon, box as B; from shapely import affinity
    r = random.Random(7); R_ = plain("#c8451f", .45, coat=.3); W_ = plain("#f6eedd", .5, coat=.2); E = metal("#8a9196", .4, .2); zz = [((.42 if i % 2 else -.30) + (r.random() - .5) * .30 + (i - 3.5) * .11, -h / 2 + h * i / 7) for i in range(8)]; T = [(affinity.translate(glyphs("שברים", 1.62), 0, .42), plain("#c8451f", .4, coat=.4)), (affinity.translate(glyphs("חלקים שווים", .62), 0, -.98), plain("#17323a", .5))]
    for s, x, z, a in ((-1, -.34, 4.15, .10), (1, .44, 4.62, -.08)):
        side = Polygon(zz + [(s * 9, h / 2), (s * 9, -h / 2)]).buffer(-.012, join_style=2)
        with b.push(x, 0, z, 0, 0, a):
            solid(b, R_, B(-w / 2, -h / 2, w / 2, h / 2).intersection(side), -.10, .12); solid(b, W_, B(-w / 2 + .16, -h / 2 + .16, w / 2 - .16, h / 2 - .16).intersection(side), -.14, -.099); solid(b, W_, B(-w / 2 + .16, -h / 2 + .16, w / 2 - .16, h / 2 - .16).intersection(side), .119, .16)
            for g, m in T: solid(b, m, g.intersection(side), -.19, -.139); solid(b, m, affinity.scale(g, -1, 1, origin=(0, 0)).intersection(side), .159, .21)
            b.cyl(E, (s * w * .36, .0, -z + .0), (s * w * .36, .0, -h / 2), .12, n=12); b.cyl(concrete("#cfc6b6"), (s * w * .36, 0, -z - .1), (s * w * .36, 0, -z + .24), .34, n=16)
    for i in range(16): z = 1.6 + r.random() * 1.3; q = .10 + r.random() * .20; b.box((W_, R_)[i % 2], ((r.random() - .5) * 1.0, (r.random() - .5) * .3, z), (q, .10, q * .8), (0, r.random() * 3, 0))

A_ = lambda *c: ("#efe7d8",) + c
# name: (how it is made, what it is for, its paint, how round its edges are)
# ---- The street of chemistry. Whoever checks finds it right: 118 elements in their places, atoms with as many hands as they have, and angles as they are in nature
GLASS = lambda: plain("#dcefee", .10, coat=1)
def liquid(c, glow=.35): return plain(c, .12, coat=1, em=glow)
def lathe(b, mat, P, n=36):
    """A round thing out of its outline, from the bottom up: (radius, height), ..."""
    for (r0, z0), (r1, z1) in zip(P, P[1:]): b.cyl(mat, (0, 0, z0), (0, 0, z1 + 1e-4), max(r0, 1e-3), max(r1, 1e-3), n=n, caps=False)
def marks_up(b, R, z0, z1, n, mat, wide=.9):
    """The lines on the side of a measuring glass. Every fifth one is longer."""
    for i in range(1, n):
        z = z0 + (z1 - z0) * i / n; a = wide * (.62 if i % 5 else 1) / R; b.pipe(mat, [(math.sin(t) * (R + .03), -math.cos(t) * (R + .03), z) for t in [-a / 2 + a * k / 6 for k in range(7)]], .045, n=5)
ELEMENTS = ("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn "
            "Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og").split()
FAMILY = dict(alkali="#e4574a", earth="#ee9a3a", metal="#5b8fd0", after="#4fa9a4", half="#7f9f4a", non="#f1c944", halogen="#a7d05a", noble="#a673d8", lanth="#e27fa8", actin="#c9686a")
COLOUR = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "element_colours.json")))      # one colour for an element everywhere in the street, as chemistry books and programs have it (Jmol)
def element_at(z):
    """Where an element lives: its column 1 to 18 and row 1 to 7. The two long rows that stand below are 8 and 9."""
    for row, (first, last) in enumerate(((1, 2), (3, 10), (11, 18), (19, 36), (37, 54), (55, 86), (87, 118)), 1):
        if not first <= z <= last: continue
        i = z - first
        if row == 1: return (1 if i == 0 else 18), row
        if row < 4: return (i + 1 if i < 2 else i + 11), row
        if row < 6: return i + 1, row
        return (i + 1, row) if i < 2 else (i + 1, row + 2) if i < 17 else (i - 13, row)      # La to Lu, and Ac to Lr
def family(z):
    c, r = element_at(z)
    if r > 7: return "lanth" if r == 8 else "actin"
    if z == 1 or z in (6, 7, 8, 15, 16, 34): return "non"
    if z in (5, 14, 32, 33, 51, 52): return "half"
    return "alkali" if c == 1 else "earth" if c == 2 else "noble" if c == 18 else "halogen" if c == 17 else "metal" if c <= 12 else "after"
def element_house(b, cw=1.34, ch=1.52, d=7.0):
    """A house whose front is the periodic table: every element is a window, and the roof steps down where the table does. The two long rows are the balcony below it."""
    w = 18 * cw; g0, g1 = 3.5, 7.0; S = brick("#6f3d31", "#542c25", "#a58c7c"); T = concrete("#a39b92"); F = plain("#26313a", .4, coat=.4); ink = plain("#14181d", .5); top = lambda c: 7 - (0 if c in (1, 18) else 1 if c == 2 or c >= 13 else 3)
    for c in range(1, 19): H = g1 + ch * top(c); x = (c - 9.5) * cw; b.box(S, (x, d / 2, H / 2), (cw, d, H), skip="b"); b.box(T, (x, d / 2, H + .09), (cw + (.02 if 2 < c < 17 else .1), d + .3, .18))
    b.box(T, (0, -.10, g1 - .12), (w + .3, .5, .24)); b.box(T, (0, -.62, g0), (w * 15 / 18 + .5, 1.5, .24)); b.box(S, (0, -.55, (g0 + g1) / 2 - .1), (w * 15 / 18 + .2, 1.1, g1 - g0 - .5))
    for z, name in enumerate(ELEMENTS, 1):
        c, r = element_at(z); x, y, zz = ((c - 9.5) * cw, -.04, g1 + ch * (7 - r + .5)) if r < 8 else ((c - 10) * cw, -1.14, g1 - .62 - (r - 8) * 1.42 - .28); h = ch if r < 8 else 1.34; k = COLOUR[name]; on = ink if sum(int(k[i:i + 2], 16) * q for i, q in ((1, .3), (3, .59), (5, .11))) > 105 else plain("#f6f7fb", .5)
        b.box(F, (x, y - .02, zz), (cw * .90, .12, h * .90)); b.box(plain(k, .3, coat=.6, em=.55), (x, y - .09, zz), (cw * .78, .05, h * .78)); text(b, name, x, y - .12, zz - .06, .56 if len(name) < 2 else .50, on, .02); text(b, str(z), x - cw * .22, y - .12, zz + h * .27, .20, on, .02)
    for r, t, f in ((6, "57-71", "lanth"), (7, "89-103", "actin")): x, zz = -6.5 * cw, g1 + ch * (7 - r + .5); b.box(F, (x, -.06, zz), (cw * .90, .12, ch * .90)); b.box(plain("#5a6076", .3, coat=.6, em=.3), (x, -.13, zz), (cw * .78, .05, ch * .78)); text(b, t, x, -.16, zz, .25 if r == 6 else .21, ink, .02)      # whose place is on the balcony
    for i in range(7):                                                      # the arches below, and the door in the middle one
        x = (i - 3) * 2.9; A = [(math.cos(math.pi * k / 10) * 1.05, math.sin(math.pi * k / 10) * 1.05 + 1.9) for k in range(11)]; b.prism(plain("#ffce8a", .5, em=1.6) if i != 3 else plain("#1f5a52", .4, coat=.5), [(-1.05 + x, .02), (1.05 + x, .02)] + [(q + x, z) for q, z in A], -.06, .0); b.box(T, (x + 1.45, -.12, 1.7), (.34, .3, 3.4))
    b.box(T, (-10.15, -.12, 1.7), (.34, .3, 3.4)); b.box(BRASS(), (.6, -.12, 1.3), (.08, .08, .4)); b.box(plain("#8fd0d0", .15, coat=1), (0, -.08, 2.2), (1.2, .04, .9))
def lab_wall(b, w, floors, seed, a="#a86a4c", c="#8a5138", d=8.0):
    """A plain brick house for the big glass to stand on or in front of. Two doors' width of shop below, lofts above."""
    r = random.Random(seed); S = brick(a, c, "#d0bda6", .5); o = dict(wall=S, trim=STONE(), frame=metal("#28343a", .5, .1), win="loft", ww=.44, wh=.58, sill=.22, bay=2.9, ac=0, gh=3.9, fh=3.1, lit=.55, noshop=True)
    H = plan(b, [(-w / 2, 0), (w / 2, 0), (w / 2, d), (-w / 2, d)], floors, o, r); b.box(STONE(), (0, d / 2, H + .02), (w + .3, d + .4, .22)); b.box(S, (0, -.02, 1.85), (w - .1, .10, 3.7)); return H
def lab_door(b, x, col, y=0):
    b.box(STONE(), (x, y - .10, 1.45), (1.9, .22, 2.9)); b.box(plain(col, .4, coat=.5), (x, y - .22, 1.30), (1.44, .08, 2.5)); b.box(plain("#ffd89a", .4, em=1.4), (x, y - .27, 1.92), (.96, .03, .84)); b.box(BRASS(), (x + .52, y - .30, 1.2), (.08, .07, .34))
def beaker_house(b, col="#ff7f6a", w=8.6):
    """A brick house with a measuring glass for its upper floors."""
    H = lab_wall(b, w, 1, 3); lab_door(b, 0, "#1f6f78"); R = 3.55; z = H + .13; M = plain("#f6fbfa", .4)
    for x in (-2.75, 2.75): b.box(STONE(), (x, -.08, 1.9), (2.1, .18, 2.3)); b.box(plain("#ffd89a", .4, em=1.2), (x, -.16, 1.9), (1.8, .06, 2.0)); [b.box(metal("#28343a", .5, .1), (x + q, -.20, 1.9), (.07, .05, 2.0)) for q in (-.45, .45)]
    with b.push(0, 4.0, z):
        lathe(b, GLASS(), [(R - .25, 0), (R, .25), (R, 7.0), (R + .22, 7.3), (R + .22, 7.42), (R - .05, 7.42), (R - .1, 7.0)]); lathe(b, liquid(col), [(R + .015, .35), (R + .015, 4.35), (R - .2, 4.40), (0, 4.42)]); marks_up(b, R + .03, .6, 6.8, 15, M, 1.9)
        b.prism(GLASS(), [(-.5, 7.05), (.5, 7.05), (.9, 7.42), (-.9, 7.42)], -R - .75, -R + .1)      # the lip it pours from
        for i in range(9): a = i * 2.4; b.cyl(plain("#fff4ea", .2, coat=1), (math.sin(a) * (R + .02), -math.cos(a) * (R + .02), 1 + (i * .83) % 3.1), (math.sin(a) * (R + .06), -math.cos(a) * (R + .06), 1 + (i * .83) % 3.1), .10 + .05 * (i % 3), n=14)
    [b.cyl(BRASS(), (s * 3.9, .4, z), (s * 3.9, .4, z + 5.4), .07, n=8) for s in (-1, 1)]; [ring(b, BRASS(), (0, 4.0), R + .06, R + .2, z + q - .08, z + q + .08, 40) for q in (.7, 5.2)]
TUBES = (("#ff5f57", .42), ("#ffb03a", .58), ("#f4e04d", .74), ("#46c98a", .52), ("#4aa3ff", .66), ("#a06bf0", .36))
def tube_house(b, w=11.6):
    """A house behind a rack of test tubes. In every tube the liquid stands at another height, so with a stick each of them sounds another note."""
    H = lab_wall(b, w, 3, 5, "#c9b79a", "#ab9674"); lab_door(b, 0, "#8a3f6a"); W_ = wood("#6b4326", "#b98253", .2); n = 6; bw = w / n; R = .70; z0 = 4.5; top = 10.6
    for z in (4.35, 8.7): b.box(W_, (0, -.95, z), (w, 1.9, .34))
    for x in (-w / 2 + .16, w / 2 - .16): b.box(W_, (x, -.95, 4.6), (.32, 1.9, 9.2))
    for i, (c, f) in enumerate(TUBES):
        with b.push(-w / 2 + (i + .5) * bw, -1.0, 0): lathe(b, GLASS(), [(R - .04, z0 + .5), (R, z0 + .8), (R, top), (R + .16, top + .08), (R + .16, top + .22), (R - .1, top + .22)], 26); k = z0 + .3 + (top - z0) * f; lathe(b, liquid(c), [(0, z0 + .17), (R * .5, z0 + .24), (R * .87, z0 + .48), (R + .012, z0 + .8), (R + .012, k), (0, k + .02)], 26)
    for x in (-3.9, 3.9): b.box(STONE(), (x, -.08, 1.9), (2.6, .18, 2.3)); b.box(plain("#ffd89a", .4, em=1.2), (x, -.16, 1.9), (2.3, .06, 2.0)); [b.box(metal("#28343a", .5, .1), (x + q, -.20, 1.9), (.07, .05, 2.0)) for q in (-.6, 0, .6)]
def still_house(b, w=8.6):
    """A distillery: what boils in the round flask climbs, cools in the slanting tube, and comes down clean on the other side."""
    H = lab_wall(b, w, 2, 8, "#8f9ea6", "#74838b"); lab_door(b, 1.9, "#d9822b"); M = BRASS(); G = GLASS(); z = 4.15; b.box(STONE(), (0, -1.0, 4.0), (w, 2.0, .3)); [b.box(STONE(), (s * (w / 2 - .2), -1.8, 1.95), (.36, .36, 3.9)) for s in (-1, 1)]
    with b.push(-2.35, -1.0, z): lathe(b, G, [(1.0, .02)] + [(1.45 * math.sin(t), 1.75 - 1.45 * math.cos(t)) for t in [.45 + 2.35 * i / 12 for i in range(13)]] + [(.34, 3.3), (.34, 5.0), (.46, 5.1)]); lathe(b, liquid("#ff9a3c", .6), [(1.46 * math.sin(t), 1.75 - 1.46 * math.cos(t)) for t in [.45 + 1.25 * i / 8 for i in range(9)]] + [(0, 1.93)]); ring(b, M, (0, 0), .9, 1.12, 0, .34, 28); b.cyl(M, (1.75, .3, 0), (1.75, .3, 5.6), .08, n=10); b.cyl(M, (0, 0, 4.4), (1.75, .3, 4.4), .06, n=8)
    a, q = (-2.35, -1.0, z + 4.4), (2.3, -1.0, z + 2.5); m = lambda t: tuple(u + (v - u) * t for u, v in zip(a, q)); b.cyl(G, a, m(.98), .22, n=16); b.cyl(plain("#9fe0ea", .12, coat=1), m(.2), m(.82), .46, n=20); [b.cyl(M, m(t), m(t + .03), .52, n=20) for t in (.19, .5, .8)]; b.pipe(G, [q, (2.6, -1.0, z + 2.3), (2.7, -1.0, z + 1.9)], .16, n=10)
    with b.push(2.7, -1.0, z): lathe(b, G, [(1.0, .02), (1.05, .15), (.30, 1.45), (.30, 1.85), (.40, 1.92)]); lathe(b, liquid("#7fe6f2", .5), [(1.02, .05), (1.07, .15), (.72, .75), (0, .77)])
    for x in (-2.2,): b.box(STONE(), (x, -.08, 1.9), (2.9, .18, 2.3)); b.box(plain("#ffd89a", .4, em=1.2), (x, -.16, 1.9), (2.6, .06, 2.0)); [b.box(metal("#28343a", .5, .1), (x + q_, -.20, 1.9), (.07, .05, 2.0)) for q_ in (-.65, 0, .65)]
def potion_house(b):
    """The corner of the wizards: a crooked house with a round flask for an attic. All that is brewed here is made up, and it looks nothing like the rest of the street."""
    r = random.Random(4); W_ = plaster("#6d4a86", .5); T = wood("#3b2618", "#6b4326", .3); y0 = 3.4
    for i, (h, w, dx) in enumerate(((3.6, 7.4, 0), (3.3, 8.1, .25), (2.9, 7.0, -.15))):
        z = sum((3.6, 3.3, 2.9)[:i]); b.box(W_, (dx, y0, z + h / 2), (w, 6.4, h)); b.box(T, (dx, y0, z + h), (w + .5, 6.9, .26))
        for x in (-w / 2, -w / 6, w / 6, w / 2): b.box(T, (dx + x * .985, y0 - 3.22, z + h / 2), (.26, .12, h))
        if i:
            for x in (-w / 3, w / 3): b.cyl(T, (dx + x, y0 - 3.22, z + h * .52), (dx + x, y0 - 3.34, z + h * .52), .92, n=8); b.cyl(plain("#ffe08a", .4, em=2.0), (dx + x, y0 - 3.3, z + h * .52), (dx + x, y0 - 3.38, z + h * .52), .74, n=8); b.box(T, (dx + x, y0 - 3.4, z + h * .52), (.07, .05, 1.5)); b.box(T, (dx + x, y0 - 3.4, z + h * .52), (1.5, .05, .07))
    z = 9.93
    with b.push(-.15, y0, z):
        lathe(b, GLASS(), [(2.95 * math.sin(t), 2.75 - 2.95 * math.cos(t)) for t in [.40 + 2.40 * i / 16 for i in range(17)]] + [(.86, 6.9), (1.1, 7.05), (1.1, 7.2), (.8, 7.2)]); lathe(b, liquid("#b04fe8", .8), [(2.97 * math.sin(t), 2.75 - 2.97 * math.cos(t)) for t in [.40 + 1.36 * i / 10 for i in range(11)]] + [(0, 3.33)]); ring(b, BRASS(), (0, 0), 1.2, 1.7, -.1, .5, 32); b.cyl(wood("#a87a45", "#dcb67c", .3), (0, 0, 7.0), (0, 0, 7.9), .74, .86, n=22)
        for i in range(7): a = i * 2.1; star = [(math.cos(math.pi * k / 5) * (.34 if k % 2 == 0 else .14), math.sin(math.pi * k / 5) * (.34 if k % 2 == 0 else .14)) for k in range(10)]; zz = 1.0 + (i * .77) % 2.1; R = 2.97 * math.sin(math.acos(max(-1, min(1, (2.75 - zz) / 2.97)))); [b.push(math.sin(a) * R, -math.cos(a) * R, zz, a), b.prism(plain("#fff0b0", .3, em=2.4), star, -.16, -.04), b.pop()]
    b.box(T, (0, .1, 1.5), (2.0, .3, 3.0)); b.box(plain("#2f7a5a", .4, coat=.4), (0, -.08, 1.35), (1.5, .1, 2.6)); b.cyl(plain("#ffe08a", .4, em=2), (0, -.12, 2.0), (0, -.18, 2.0), .34, n=5); b.box(BRASS(), (.5, -.18, 1.2), (.08, .08, .32))
    for s in (-1, 1):                                                       # bottles in both windows
        b.box(T, (s * 2.35, .1, 1.95), (2.2, .24, 2.3)); b.box(plain("#ffd070", .4, em=1.6), (s * 2.35, -.04, 1.95), (1.9, .06, 2.0)); b.box(T, (s * 2.35, -.16, 1.75), (1.9, .3, .08)); b.box(T, (s * 2.35, -.16, .92), (1.9, .3, .1))
        for i in range(6): c = ("#ff5fa8", "#5fe0c0", "#ffd23f", "#6aa8ff", "#ff8a3c", "#c07af0")[(i + (s > 0) * 2) % 6]; x, zz = s * 2.35 - .6 + (i % 3) * .6, (1.79 if i < 3 else .97); b.cyl(liquid(c), (x, -.18, zz), (x, -.18, zz + .36), .17, .15, n=12); b.cyl(GLASS(), (x, -.18, zz + .36), (x, -.18, zz + .56), .06, n=8)
    b.cyl(BRASS(), (3.6, .1, 5.2), (4.7, -.6, 5.2), .05, n=8); b.cyl(plain("#24304a", .3, coat=.6), (4.6, -.66, 4.5), (4.68, -.72, 4.5), .62, n=24); b.cyl(plain("#ffe08a", .4, em=2), (4.52, -.60, 4.5), (4.72, -.76, 4.5), .40, n=5)
def cauldron(b):
    """A pot of moon drops and star dust. The steam draws a question mark: what would you put in next?"""
    M = metal("#2a2f36", .5, .3); [b.cyl(M, (math.cos(a) * .75, math.sin(a) * .75, 0), (math.cos(a) * .95, math.sin(a) * .95, .7), .12, n=8) for a in (.5, 2.6, 4.7)]
    lathe(b, M, [(.2, .30), (.9, .45), (1.25, .95), (1.2, 1.5), (1.0, 1.75), (1.18, 1.86), (1.18, 1.98), (.98, 1.98)]); b.cyl(liquid("#58f0c0", 1.4), (0, 0, 1.80), (0, 0, 1.88), 1.0, n=30); [bead(b, liquid("#a8ffe0", 1.2), (x, y, 1.92), q, 14, 9) for x, y, q in ((.3, -.3, .22), (-.35, .1, .30), (.1, .45, .17), (-.1, -.6, .14))]
    S_ = plain("#bff5e6", .5, em=.9); b.pipe(S_, [(-.55 + .55 * (1 - math.cos(t)) + .0, 0, 4.25 + .62 * math.sin(t)) for t in [-.2 + 3.6 * i / 14 for i in range(15)]] + [(.42, 0, 3.75), (.10, 0, 3.45), (.02, 0, 3.05)], .15, n=10); bead(b, S_, (.02, 0, 2.55), .19, 14, 9)
    with b.push(1.75, .5): b.box(wood(), (0, 0, .35), (.9, .7, .7)); b.cyl(liquid("#ffd23f", 1), (-.2, 0, .7), (-.2, 0, 1.15), .18, .14, n=12); b.cyl(liquid("#8ab8ff", 1), (.22, .1, .7), (.22, .1, 1.05), .2, .15, n=12); [b.cyl(GLASS(), (x, y, z), (x, y, z + .22), .07, n=8) for x, y, z in ((-.2, 0, 1.15), (.22, .1, 1.05))]
ATOMS = dict(H=("#f7f7f2", .62), O=("#e23b32", .92), C=("#30363d", 1.0), N=("#3f6fe0", .96))
def atom(b, k, p, s=1.0, sign=True, look=0.0):
    c, R = ATOMS[k]; bead(b, plain(c, .22, coat=1), p, R * s, 30, 18)
    if sign:
        with b.push(*p, look): text(b, k, 0, -R * s * .985, 0, R * s * .78, plain("#f7f7f2" if k != "H" else "#22282c", .4), .05)
def bond(b, p, q, s=1.0, side=0.0): b.cyl(plain("#c9ced2", .25, coat=.8), tuple(u + (0, 0, side)[i] for i, u in enumerate(p)), tuple(u + (0, 0, side)[i] for i, u in enumerate(q)), .15 * s, n=14)
def water_statue(b):
    """One drop of water is made of these: an oxygen with its two hands, and a hydrogen in each. Between the hands there are 104.5 degrees."""
    ring(b, concrete("#d8d2c4"), (0, 0), 2.7, 3.2, 0, .55, 48); b.cyl(shallow("#35b7c4"), (0, 0, .05), (0, 0, .40), 2.72, n=48); b.cyl(STONE(), (0, 0, .1), (0, 0, 1.5), .75, .55, n=24); z = 3.35; a = math.radians(104.5 / 2); L = 2.15; s = 1.45
    b.cyl(BRASS(), (0, 0, 1.4), (0, 0, z), .13, n=12); atom(b, "O", (0, 0, z), s)
    for q in (-1, 1): p = (q * math.sin(a) * L, 0, z + math.cos(a) * L); bond(b, (0, 0, z), p, s); atom(b, "H", p, s)
    [arc_jet(b, (math.cos(t) * 2.4, math.sin(t) * 2.4, .4), (math.cos(t) * .9, math.sin(t) * .9, .42), .5, .04) for t in [math.tau * i / 8 + .2 for i in range(8)]]
def methane_statue(b):
    """Carbon has four hands, and they keep as far from each other as they can."""
    b.cyl(STONE(), (0, 0, 0), (0, 0, .5), 1.3, n=32); b.cyl(BRASS(), (0, 0, .5), (0, 0, 2.5), .11, n=10); z = 2.7; L = 1.75; atom(b, "C", (0, 0, z), 1.0); k = math.radians(109.47); D = [(0, 0, 1)] + [(math.sin(k) * math.cos(t), math.sin(k) * math.sin(t), math.cos(k)) for t in [-math.pi / 2 + math.tau * i / 3 for i in range(3)]]
    for d in D: p = (d[0] * L, d[1] * L, z + d[2] * L); bond(b, (0, 0, z), p); atom(b, "H", p, 1.0)
def carbon_dioxide_bench(b):
    """A bench out of three atoms in one line. They hold on with two hands each."""
    for x, k in ((-1.7, "O"), (0, "C"), (1.7, "O")): atom(b, k, (x, 0, .62), .66)
    for s in (-.14, .14): bond(b, (-1.7, 0, .62), (1.7, 0, .62), .8, s)
    b.box(wood("#8a5f3c", "#c89a66"), (0, 0, 1.24), (3.9, .8, .12))
def atom_table(b):
    """Where molecules are put together: a tray for every kind of atom, and each atom has as many pegs as it has hands."""
    W_ = wood("#7a5030", "#c08a55", .3); b.box(W_, (0, 0, 1.0), (6.4, 2.2, .2)); [b.box(W_, (x, y, .45), (.24, .24, .9)) for x in (-2.9, 2.9) for y in (-.8, .8)]; b.box(W_, (0, 1.0, 2.0), (6.4, .16, 2.0)); P_ = plain("#c9ced2", .25, coat=.8); hands = dict(H=1, O=2, N=3, C=4)
    for i, k in enumerate("HONC"):
        x = -2.4 + i * 1.6; b.box(plain(ATOMS[k][0], .4, coat=.4), (x, .86, 2.1), (1.3, .10, 1.5)); text(b, k, x - .22, .80, 2.22, .74, plain("#f7f7f2" if k != "H" else "#22282c", .4), .03); text(b, str(hands[k]), x + .36, .80, 1.72, .36, plain("#f7f7f2" if k != "H" else "#22282c", .4), .03)
        for j, y in enumerate((-.45, .30)):
            R = .30 if k == "H" else .38; c = (x + (.2 if j else -.2), y, 1.12 + R); bead(b, plain(ATOMS[k][0], .22, coat=1), c, R, 20, 12)
            for h in range(hands[k]): a = math.tau * h / hands[k] + .5 * j + .3; b.cyl(P_, (c[0] + math.cos(a) * R * .8, c[1], c[2] + math.sin(a) * R * .8), (c[0] + math.cos(a) * (R + .24), c[1], c[2] + math.sin(a) * (R + .24)), .065, n=8)
def mixer(b):
    """Two liquids, one tap, and two ends. With the right one the bowl fills with crystals. With another one the foam comes up as a hat, and that is a find of its own."""
    M = BRASS(); D = metal("#28343a", .5, .1); G = GLASS(); b.box(concrete("#cfc8ba"), (0, 0, .2), (8.4, 3.0, .4))
    for x in (-1.9, 1.9): [b.cyl(D, (x + q, y, .4), (x + q, y, 4.4), .09, n=8) for q in (-.75, .75) for y in (-.6, .6)]
    for x, c in ((-1.9, "#ff8a3c"), (1.9, "#2fc3d6")):
        with b.push(x, 0, 4.4): lathe(b, G, [(.35, -.75), (1.25, .15), (1.25, 2.5), (1.32, 2.6), (1.0, 2.75), (.3, 2.85)]); lathe(b, liquid(c, .5), [(.36, -.74), (1.265, .16), (1.265, 1.7), (0, 1.72)]); [ring(b, M, (0, 0), 1.27, 1.38, q - .06, q + .06, 32) for q in (.2, 2.4)]
        b.pipe(M, [(x, 0, 3.7), (x, 0, 3.2), (x * .35, 0, 2.75), (0, 0, 2.7)], .14, n=10)
    b.cyl(M, (0, 0, 2.9), (0, 0, 2.2), .22, n=14); b.cyl(M, (0, -.2, 2.72), (0, -.62, 2.72), .06, n=8); b.pipe(plain("#d9412f", .35, coat=.6), [(math.cos(math.tau * i / 24) * .42, -.62, 2.72 + math.sin(math.tau * i / 24) * .42) for i in range(25)], .07, n=8); [b.cyl(plain("#d9412f", .35), (-.4 * math.cos(a), -.62, 2.72 - .4 * math.sin(a)), (.4 * math.cos(a), -.62, 2.72 + .4 * math.sin(a)), .04, n=6) for a in (0, math.pi / 2)]
    for s in (-1, 1): b.pipe(M, [(0, 0, 2.3), (s * 1.2, -.2, 2.1), (s * 2.6, -.3, 1.95), (s * 3.0, -.3, 1.75)], .12, n=10); [b.push(s * 3.0, -.3, .4), lathe(b, G, [(.5, 0), (.95, .35), (1.05, .95), (1.12, 1.0), (.98, 1.0)]), b.pop()]
    W_ = plain("#fbf6ff", .75); b.cyl(W_, (-3.0, -.3, 1.36), (-3.0, -.3, 1.52), 1.28, n=28); b.cyl(W_, (-3.0, -.3, 1.5), (-3.0, -.3, 3.1), .70, .84, n=26); [bead(b, W_, (-3.0 + math.cos(a) * q, -.3 + math.sin(a) * q, z), k, 12, 8) for a, q, z, k in [(i * .7, 1.15, 1.45, .22) for i in range(9)] + [(i * 1.05, .52, 3.08, .26) for i in range(6)]]; ring(b, plain("#b06bd8", .5), (-3.0, -.3), .74, .82, 1.58, 1.78, 28)
    r = random.Random(3); [crystal(b, (3.0 + r.uniform(-.5, .5), -.3 + r.uniform(-.45, .45), 1.2), .9 + r.random() * .9, .15 + r.random() * .07, r.uniform(-.5, .5), r.uniform(-.5, .5), "#58e0e8") for _ in range(9)]
def crystal(b, p, h, R, tx, ty, col, em=.5):
    """A stem with six sides and a point, as quartz grows."""
    with b.push(*p, 0, ty, tx): M = plain(col, .12, coat=1, em=em); b.cyl(M, (0, 0, -.3), (0, 0, h * .76), R, R * .94, n=6, group="b"); b.cyl(M, (0, 0, h * .76), (0, 0, h), R * .94, .01, n=6, group="b")
def crystals(b, col="#ff9ecf", seed=1, k=1.0):
    """What grows here in place of bushes."""
    r = random.Random(seed); [bead(b, concrete("#8d8a92"), (r.uniform(-.8, .8) * k, r.uniform(-.5, .5) * k, .05), (.35 + r.random() * .3) * k, 10, 6) for _ in range(5)]
    for i in range(11): a = math.tau * i / 11 + r.random(); q = (.15 + .65 * r.random()) * k; crystal(b, (math.cos(a) * q, math.sin(a) * q * .7, .1), (2.4 - 1.5 * q / k + r.random() * .5) * k, (.20 + r.random() * .10) * k, math.cos(a) * q / k * .75, -math.sin(a) * q / k * .75, col)
PH = ("#d7263d", "#e8432f", "#f26a21", "#f79320", "#fbb829", "#f7d938", "#c5d93a", "#5cb947", "#2fa56a", "#1f9a96", "#2580b8", "#2c5fae", "#3f449c", "#53338c", "#5c2478")
def ph_stone(b, n):
    """A stone of the ruler in the street: from 0, the most sour, over 7, clean water, to 14."""
    b.cyl(STONE(), (0, 0, 0), (0, 0, .05), 1.02, n=44); b.cyl(plain(PH[n], .35, coat=.6, em=.25), (0, 0, .05), (0, 0, .07), .90, n=44)
    with b.push(0, 0, .085, 0, -math.pi / 2): text(b, str(n), 0, 0, 0, 1.0 if n < 10 else .86, plain("#fbfaf4", .5) if n not in (4, 5, 6) else plain("#22282c", .5), .015)
def ph_stand(b, kind):
    """What people know from home, at its place along the ruler. Nothing here is a cleaner or a poison: only what stands on a table."""
    n = dict(lemon=2, tomato=4, water=7, egg=8, soap=10)[kind]; b.cyl(STONE(), (0, 0, 0), (0, 0, .16), .74, n=32); b.cyl(plain("#f0ece2", .4, coat=.3), (0, 0, .16), (0, 0, 1.15), .46, .40, n=28); b.cyl(STONE(), (0, 0, 1.15), (0, 0, 1.28), .62, n=32); b.box(plain(PH[n], .35, coat=.6), (0, -.47, .72), (.56, .08, .44)); text(b, str(n), 0, -.51, .72, .32, plain("#fbfaf4" if n != 4 else "#22282c", .5), .02)
    if kind == "lemon": surf(b, plain("#ffd92e", .45, coat=.4), lambda u, v: ((v - .5) * 1.25, math.cos(u * math.tau) * .43 * math.sin(math.pi * v) ** .62, 1.74 + math.sin(u * math.tau) * .43 * math.sin(math.pi * v) ** .62), 26, 18); b.box(plain("#3f8a3a", .5), (.55, 0, 2.06), (.42, .2, .03), (0, -.4, .3))
    if kind == "tomato": surf(b, plain("#e2382a", .2, coat=1), lambda u, v: (math.cos(u * math.tau) * .56 * math.sin(math.pi * v) ** .8, math.sin(u * math.tau) * .56 * math.sin(math.pi * v) ** .8, 1.74 - .45 * math.cos(math.pi * v)), 26, 14); [b.box(plain("#3f8a3a", .6), (math.cos(a) * .2, math.sin(a) * .2, 2.2), (.36, .10, .03), (0, 0, a)) for a in [math.tau * i / 5 for i in range(5)]]; b.cyl(plain("#3f8a3a", .6), (0, 0, 2.15), (.04, 0, 2.42), .04, n=7)
    if kind == "water": lathe(b, GLASS(), [(0, 1.29), (.34, 1.30), (.46, 2.42), (.42, 2.42)]); lathe(b, liquid("#8fe0f0", .3), [(.345, 1.36), (.425, 2.10), (0, 2.12)])
    if kind == "egg": surf(b, plain("#f6e6d0", .5), lambda u, v: (math.cos(u * math.tau) * .44 * math.sin(math.pi * v) * (1 + .13 * math.cos(math.pi * v)), math.sin(u * math.tau) * .44 * math.sin(math.pi * v) * (1 + .13 * math.cos(math.pi * v)), 1.92 - .57 * math.cos(math.pi * v)), 26, 16); ring(b, plain("#4a7fc0", .4, coat=.6), (0, 0), .26, .40, 1.28, 1.56, 26)
    if kind == "soap": b.box(plain("#f3a9c4", .4, coat=.5), (0, 0, 1.46), (.95, .60, .34)); [bead(b, plain("#eaf8ff", .08, coat=1), p, q, 14, 9) for p, q in (((.25, -.1, 1.80), .19), ((-.12, .1, 1.86), .26), ((.06, -.2, 2.14), .14), ((-.36, -.14, 1.76), .13))]
STROKES = {"כ": [[(.0, .0), (.95, .0), (1.3, .3), (1.3, 1.7), (.95, 2.0), (.0, 2.0)]], "י": [[(.0, 2.0), (.45, 2.0), (.45, 1.15)]], "מ": [[(.05, 0), (.42, 1.45), (.05, 2.0)], [(.42, 1.45), (.95, 2.0), (1.5, 1.6), (1.5, .0), (.75, .0)]], "ה": [[(.0, 2.0), (1.0, 2.0), (1.35, 1.65), (1.35, .0)], [(.12, 1.25), (.12, .0)]]}
def tube_sign(b):
    """The name of the street, blown out of glass. What drips in at the first letter runs through all of them."""
    M = BRASS(); C = ("#ff5f57", "#ffb03a", "#46c98a", "#4aa3ff", "#b36bf0"); wide = [max(p[0] for S_ in STROKES[c] for p in S_) for c in "כימיה"]; gap = .62; x = (sum(wide) + 4 * gap) / 2; z0 = 2.0
    for k, (c, w) in enumerate(zip("כימיה", wide)):
        x -= w
        for S_ in STROKES[c]:
            P_ = [(x + u, 0, z0 + v) for u, v in S_]; F = [P_[0]]
            for i in range(1, len(P_) - 1): F += [tuple(a + (m - a) * t for a, m in zip(P_[i], P_[j])) for j, t in ((i - 1, .16), (i + 1, .16))]      # softer corners
            F.append(P_[-1]); b.pipe(liquid(C[k], 1.1), F, .235, n=14); [bead(b, liquid(C[k], 1.1), p, .235, 14, 9) for p in (F[0], F[-1])]
        b.cyl(M, (x + w / 2, .30, .2), (x + w / 2, .30, z0 + 2.35), .055, n=8); b.cyl(M, (x + w / 2, .30, z0 + (2.0 if c != "מ" else 1.72)), (x + w / 2, .0, z0 + (2.0 if c != "מ" else 1.72)), .05, n=7); x -= gap
    L = sum(wide) + 4 * gap; b.box(wood("#6b4326", "#b98253", .2), (0, .2, .1), (L + 1.2, 1.5, .2)); b.cyl(M, (-L / 2 - .3, .30, z0 + 2.3), (L / 2 + .3, .30, z0 + 2.3), .06, n=8)
    with b.push(L / 2 + .35, 0, z0 + 2.45): lathe(b, GLASS(), [(.08, -.45), (.10, -.1), (.48, .45), (.54, .48)], 20); lathe(b, liquid("#ff5f57", 1), [(.105, -.08), (.40, .30), (0, .31)], 20)
    with b.push(-L / 2 - .15, -.1, .2): lathe(b, GLASS(), [(.55, 0), (.58, .1), (.18, .95), (.18, 1.3), (.25, 1.36)], 24); lathe(b, liquid("#b36bf0", 1), [(.56, .02), (.60, .1), (.36, .58), (0, .59)], 24)
def goggles_post(b):
    """First of all, eyes. A pair for everyone who comes in."""
    W_ = wood("#7a5030", "#c08a55", .3); [b.box(W_, (x, .1, 1.3), (.18, .18, 2.6)) for x in (-1.5, 1.5)]; b.box(W_, (0, .1, 2.45), (3.4, .2, .9)); b.box(W_, (0, .1, 1.25), (3.2, .16, .16))
    for i, c in enumerate(("#ff8a3c", "#2fc3d6", "#b36bf0")):
        x = -1.0 + i; b.cyl(BRASS(), (x, .05, 1.55), (x, -.2, 1.55), .03, n=6); [goggle(b, x + s * .21, 1.34, c) for s in (-1, 1)]; b.pipe(plain("#22282c", .7), [(x - .40, -.14, 1.36), (x - .30, .0, 1.52), (x, -.04, 1.60), (x + .30, .0, 1.52), (x + .40, -.14, 1.36)], .035, n=6)
    [goggle(b, s * .42, 2.46, "#ffd23f", 1.9) for s in (-1, 1)]; b.box(plain("#ffd23f", .4), (0, -.08, 2.46), (.2, .1, .14))
def goggle(b, x, z, c, k=1.0): b.pipe(plain(c, .4, coat=.6), [(x + math.cos(math.tau * i / 22) * .19 * k, -.17, z + math.sin(math.tau * i / 22) * .17 * k) for i in range(23)], .05 * k, n=8); b.cyl(plain("#bfeaf2", .08, coat=1), (x, -.13, z), (x, -.17, z), .17 * k, n=20)
def glass_way(b, L=22.0, h=.9, seed=1):
    """A pipe over the street that brings a liquid from one house to the other, with a turn in it to cool down."""
    c = ("#58d0c4", "#ff9a5a")[seed % 2]; P_ = [(-L / 2, 0, 0), (-3.2, 0, h * .5)] + [(-3.2 + 6.4 * t + .9 * math.sin(t * math.tau * 3), .9 * math.cos(t * math.tau * 3) - .9, h * .5 + .9 * (1 - math.cos(t * math.tau * 3)) * .5) for t in [i / 48 for i in range(1, 48)]] + [(3.2, 0, h * .5), (L / 2, 0, 0)]
    b.pipe(liquid(c, .5), P_, .15, n=10); [b.cyl(BRASS(), (x - .1, 0, z), (x + .1, 0, z), .22, n=14) for x, z in ((-L / 2 + .2, .01), (-3.4, h * .48), (3.4, h * .48), (L / 2 - .2, .01))]

PARTS = {
    # Greek mythology: the forge and what is in it (greek.py)
    **GREEK,
    # houses of the middle of the city
    "city-loft": (lambda b: city_house(b, 14, 12, 5, "loft", 3, awns=[(-4.2, 4.2, A_("#2c5d63"))]), "house", None),
    "city-cream": (lambda b: city_house(b, 12, 12, 4, "cream", 4, awns=[(-3, 3.4, A_("#b5532f")), (3.2, 3.4, A_("#b5532f"))]), "house", None),
    "city-white": (lambda b: city_house(b, 14.6, 12, 6, "white", 5, lit=.3), "house", None),
    "city-teal": (lambda b: city_house(b, 13.2, 12, 5, "teal", 6, awns=[(-3.2, 3.6, A_("#c98a2a"))]), "house", None),
    "city-red": (lambda b: city_house(b, 13.4, 12, 6, "red", 11, tank=True, awns=[(0, 3.6, A_("#d8432e"))]), "house", None),
    "city-pale": (lambda b: city_house(b, 15, 12, 5, "pale", 10, awns=[(-3.4, 3.8, A_("#2f6f5e")), (3.4, 3.8, A_("#2f6f5e"))]), "house", None),
    "city-rose": (lambda b: city_house(b, 14, 12, 4, "rose", 12, awns=[(-3.6, 3.6, A_("#29364d")), (3.6, 3.6, A_("#29364d"))]), "house", None),
    "city-corner": (lambda b: prow(b), "house", None),
    # by the canals
    "canal-house-1": (lambda b: canal_house(b, 7.2, 9.5, 3, 1), "house", "#d9a066"),
    "canal-house-2": (lambda b: canal_house(b, 6.4, 9.5, 4, 2, "#a84e30", "#3a5a78", 2.0), "house", "#c9735a"),
    "canal-house-3": (lambda b: canal_house(b, 9.4, 9.5, 2, 3, "#b5532f", "#7a3a2a", 2.5), "house", "#e2c48f"),
    "canal-house-4": (lambda b: canal_house(b, 8.2, 9.5, 3, 5, "#9a4a34", "#2f4f3a", 2.2), "house", "#d98f6c"),
    # the old town, the green houses, the houses of shapes, the houses in rows, the harbour
    "old-house-1": (lambda b: old_house(b, 8.6, 9, 2, 1), "house", None), "old-house-2": (lambda b: old_house(b, 11.6, 9, 3, 2, "#9a5236"), "house", None),
    "garden-house-1": (lambda b: garden_house(b, 11, 10, 3, 1), "house", None), "garden-house-2": (lambda b: garden_house(b, 14, 11, 4, 2), "house", None),
    "shape-triangle": (lambda b: facet_house(b, "tri", 13, 5, 1, "#c9472b"), "house", None), "shape-hexagon": (lambda b: facet_house(b, "hex", 13, 7, 2, "#2f7f86"), "house", None), "shape-wedge": (lambda b: facet_house(b, "wedge", 14, 3, 3, "#d9a03a"), "house", None),
    "row-house-1": (lambda b: grid_house(b, 12.8, 11, 6, 1), "house", None), "row-house-2": (lambda b: grid_house(b, 16, 11, 4, 2, ("#5b3fb0", "#2f7f86", "#e0a33a")), "house", None), "row-house-3": (lambda b: grid_house(b, 9.6, 11, 9, 3), "house", None),
    "warehouse-1": (lambda b: warehouse(b, 12, 13, 3, 1), "house", None), "warehouse-2": (lambda b: warehouse(b, 10, 13, 2, 2, ("#a4634a", "#84493a", "#b8a994")), "house", None),
    "tower-glass-1": (lambda b: glass_tower(b, 17, 14, 58, 3), "house", None), "tower-glass-2": (lambda b: glass_tower(b, 14, 14, 78, 5), "house", None), "tower-stone": (lambda b: stepped_tower(b), "house", None), "tower-twist": (lambda b: twist(b, 4, 9, 60, 1.75), "house", None),
    # ways across, each with its own nature
    "bridge-stone": (canal_bridge, "bridge", None), "bridge-arch": (brick_viaduct, "bridge", None), "bridge-lift": (draw_bridge, "bridge", None), "bridge-houses": (house_bridge, "bridge", None), "bridge-white": (foot_bridge, "bridge", None), "way-treetops": (treetop_way, "bridge", None), "steps": (grand_steps, "bridge", None), "gate": (city_gate, "bridge", None), "cable-post": (cable_post, "bridge", None), "cable-cabin": (cable_cabin, "bridge", None),
    # green
    "tree-1": (lambda b: tree(b, 7.4, 1, 9000), "green", None), "tree-2": (lambda b: tree(b, 6.8, 4, 9000, col=("#3f6a1e", "#9fb03c")), "green", None), "tree-3": (lambda b: tree(b, 8.6, 9, 10000, 2.0, ("#24502a", "#5f8f3a")), "green", None), "palm": (lambda b: palm(b, 7, 2), "green", None), "tree-blossom-1": (lambda b: tree(b, 6.4, 3, 9000, col=("#d2688c", "#ffd9e4")), "green", None), "tree-blossom-2": (lambda b: tree(b, 7.2, 8, 9000, col=("#e39ab0", "#fff0ee")), "green", None),
    "planter": (lambda b: planter(b, 2.2, .7, 2), "green", None), "hedge": (lambda b: leaves(b, (0, 0, 0), (4.4, 1.3, 1.3), 520, random.Random(5), s=.13), "green", None),
    # the times tables, and the small things that tell a subject
    "table-house": (lambda b: table_house(b), "house", None), "count-house-12": (lambda b: count_house(b, 4, 3, "teal", 6, ac_="#c98a2a"), "house", None), "count-house-24": (lambda b: count_house(b, 6, 4, "loft", 3), "house", None), "count-house-18": (lambda b: count_house(b, 6, 3, "cream", 4, "#1f4f58", "#b5532f"), "house", None), "count-house-20": (lambda b: count_house(b, 4, 5, "red", 11, ac_="#c98a2a"), "house", None), "count-house-28": (lambda b: count_house(b, 7, 4, "pale", 10, "#8a3a28", "#2f6f5e"), "house", None), "count-house-16": (lambda b: count_house(b, 4, 4, "rose", 12, ac_="#29364d"), "house", None),
    "sign-times": (lambda b: mosaic(b), "thing", None), "floor-table": (lambda b: floor_table(b), "thing", None), "fruit-stand-1": (lambda b: fruit_stand(b, 0), "thing", None), "fruit-stand-2": (lambda b: fruit_stand(b, 1), "thing", None), "jet-rows": (lambda b: jet_rows(b), "effect", None),
    "signpost": (lambda b: pole(b), "thing", None), "board-fractions": (lambda b: board_fractions(b), "thing", None), "board-geometry": (lambda b: board_geometry(b), "thing", None), "board-division": (lambda b: board_division(b), "thing", None), "board-times": (lambda b: board_times(b), "thing", None),
    "depth-gauge": (depth_gauge, "thing", None), "puzzle-board": (puzzle_board, "thing", None), "barrel": (barrel, "thing", None), **{f"number-{q}": (lambda b, q=q: blade(b, "?" if q == "next" else q, 0, 0, .9, .75, "#c9472b" if q == "next" else "#16324f"), "thing", None) for q in ("1", "2", "3", "5", "8", "13", "next")},
    # the place of shapes
    **{f"roof-house-{i + 1}": (lambda b, i=i: roof_house(b, i), "house", None) for i in range(3)}, **{f"roof-{i + 1}": (lambda b, i=i: tri_roof(b, i), "roof", None) for i in range(3)}, **{f"statue-{i + 1}": (lambda b, i=i: statue(b, i), "thing", None) for i in range(3)}, **{f"statue-stand-{i + 1}": (lambda b: statue_stand(b), "thing", None) for i in range(3)},
    "hive": (hive_house, "house", None), "pyramid": (pyramid_house, "house", None), "loop": (loop_gate, "house", None), "cube": (corner_cube, "house", None), "tent-1": (lambda b: tent(b, 0), "house", None), "tent-2": (lambda b: tent(b, 1), "house", None),
    "shape-wall": (shape_wall, "thing", None), "art-wall": (art_brick_wall, "thing", None), "protractor": (protractor, "thing", None), "compass": (big_compass, "thing", None), "ruler-bench": (ruler_bench, "thing", None), "kite-stall": (kite_stall, "thing", None), "kite-1": (flying_kite, "thing", None), "kite-2": (lambda b: flying_kite(b, "rhombus", "#e2431f", "#ffc21f"), "thing", None), "sign-shapes": (letters_on_shapes, "thing", None),
    # the place of fractions
    "half-house": (broken_half, "house", None), "loose-bricks": (loose_bricks, "thing", None), "three-quarters": (three_quarters, "house", None), "last-quarter": (last_quarter, "house", None), "crane-yellow": (yellow_crane, "thing", None), "tower-slices": (sliced_tower, "house", None), "pie-square": (pie_square, "thing", None), "pie-jets": (pie_jets, "effect", None),
    "bridge-quarters": (lambda b: line_bridge(b, 4), "bridge", None), "bridge-thirds": (lambda b: line_bridge(b, 3), "bridge", None), "deck-quarters": (lambda b: bridge_deck(b, 4), "bridge", None), "deck-thirds": (lambda b: bridge_deck(b, 3), "bridge", None), "pie-stall": (pie_stall, "thing", None), "fill-tubes": (fill_tubes, "thing", None), "fraction-wall": (fraction_wall, "thing", None), "sign-broken": (broken_sign, "thing", None),
    # the harbour of equal shares
    "warehouse-3": (lambda b: warehouse(b, 14, 13, 4, 5, ("#c9a878", "#b08e60", "#e0d3b8"), "#c9472b"), "house", None), "falls-wall": (falls_wall, "house", None), "falls-water": (pour, "effect", None), "barge": (barge, "ride", None), "crate": (crate, "thing", None), "hand-cart": (hand_cart, "thing", None), "slate-17-5": (slate, "thing", None), "marble-stall": (marble_stall, "thing", None), "sign-crates": (crate_sign, "thing", None), "bridge-iron": (iron_bridge, "bridge", None), "deck-iron": (iron_deck, "bridge", None),
    # the living garden
    "dna-tower": (dna_tower, "house", None), **{f"mushroom-{i + 1}": (lambda b, q=q: mushroom(b, *q), "house", None) for i, q in enumerate(((8.6, 4.2, "#6a3fc0", 1), (6.2, 3.1, "#1f9a94", 2), (4.4, 2.3, "#d2457c", 3)))}, "round-cell": (round_cell, "house", None), "leaf-cell": (leaf_cell, "house", None), "leaf-roof": (leaf_roof, "thing", None), "whale-ribs": (whale_ribs, "thing", None), "microscope": (microscope, "thing", None), "sign-grown": (grown_sign, "thing", None), "life-circle": (life_circle, "thing", None),
    # the street of words
    "word-house-1": (lambda b: word_house(b, 8.6, 2, 1, "#a5482e"), "house", None), "word-house-2": (lambda b: word_house(b, 11.6, 3, 2, "#8f4a30"), "house", None), **{f"word-{k}-{e}": (lambda b, k=k, i=i: shop_sign(b, k, i), "thing", None) for k in WORDS for i, e in enumerate(("he", "en"))}, "type-sign": (type_sign, "thing", None), "printing-press": (printing_press, "thing", None), **{f"page-line-{i + 1}": (lambda b, i=i: page_line(b, i * 2), "thing", None) for i in range(2)}, "comma-bench": (comma_bench, "thing", None), "wow-post": (wow_post, "thing", None), "brackets": (aside, "thing", None), "book-stall": (book_stall, "thing", None), "type-heap": (type_heap, "thing", None), "ladders": (ladders, "thing", None), "book-hall": (book_house, "house", None),
    # the street of chemistry
    **LAB_PARTS,
    "element-house": (element_house, "house", None), "beaker-house": (beaker_house, "house", None), "tube-house": (tube_house, "house", None), "still-house": (still_house, "house", None), "potion-house": (potion_house, "house", None),
    "mol-caffeine": (lambda b: MOL.stand(b, "caffeine", "קפאין", "C8H10N4O2"), "thing", None), "mol-vanilla": (lambda b: MOL.stand(b, "vanilla", "ריח הווניל", "C8H8O3"), "thing", None), "mol-orange": (lambda b: MOL.stand(b, "orange", "ריח התפוז", "C10H16"), "thing", None), "mol-sugar": (lambda b: MOL.stand(b, "sugar", "סוכר ענבים", "C6H12O6", 2.6), "thing", None),
    "mol-coffee": (lambda b: MOL.monument(b, "caffeine", "קפאין", "C8H10N4O2"), "thing", None), "mol-ice-cream": (lambda b: MOL.monument(b, "vanilla", "ריח הווניל", "C8H8O3"), "thing", None), "mol-giant": (lambda b: MOL.monument(b, "caffeine", "קפאין", "C8H10N4O2", 1.25, 3.4), "thing", None), "mol-ball": (MOL.ball, "thing", None), "mol-salt": (MOL.salt, "thing", None), "water-line": (MOL.water_line, "thing", None), "tube-organ": (MOL.tube_organ, "thing", None), "tube-rack": (MOL.tube_rack, "thing", None), "flasks": (MOL.flasks, "thing", None),
    "cauldron": (cauldron, "thing", None), "water-statue": (water_statue, "thing", None), "methane-statue": (methane_statue, "thing", None), "co2-bench": (carbon_dioxide_bench, "thing", None), "atom-table": (atom_table, "thing", None), "mixer": (mixer, "thing", None), "tube-sign": (tube_sign, "thing", None), "sign-neon": (neon_sign, "thing", None), "goggles-post": (goggles_post, "thing", None), "glass-way": (glass_way, "thing", None),
    **{f"ph-{n}": (lambda b, n=n: ph_stone(b, n), "thing", None) for n in range(15)}, **{f"ph-stand-{k}": (lambda b, k=k: ph_stand(b, k), "thing", None) for k in ("lemon", "tomato", "water", "egg", "soap")}, **{f"crystals-{i + 1}": (lambda b, i=i: crystals(b, ("#ff8fc8", "#6fd8f0", "#b58af5")[i], i + 1, (1.0, 1.25, .8)[i]), "thing", None) for i in range(3)},
    # from the equator to the pole
    "banana": (banana, "green", None), "fern": (fern, "green", None), "fir": (fir, "green", None),
    "globe": (globe, "thing", None), "departures": (departures, "thing", None), "stilt-house": (stilt_house, "house", None), "mud-house": (mud_house, "house", None), "beam-house": (beam_house, "house", None), "log-house": (log_house, "house", None), "ice-station": (ice_station, "house", None), **{f"back-{k}": (lambda b, k=k: back_hill(b, k), "house", None) for k in ("jungle", "dune", "hill", "taiga", "ice")}, "balloon": (balloon, "thing", None), **{f"lat-{d}": (lambda b, d=d: lat_stone(b, d), "thing", None) for d in (0, 15, 30, 45, 60, 75, 90)}, **{f"lat-sign-{d}": (lambda b, d=d: lat_sign(b, d), "thing", None) for d in LATS}, "sledge": (camp, "thing", None),
    # in the street
    "fountain-ring": (lambda b: basin(b), "thing", None), "lamp": (lamp_post, "thing", None), "bench": (bench, "thing", None), "bin": (bin_, "thing", None), "bollard": (bollard, "thing", None), "cafe-cream": (lambda b: cafe(b, 3, "#e3d8c4", 2), "thing", None), "cafe-red": (lambda b: cafe(b, 3, "#b9523a", 5), "thing", None), "cafe-green": (lambda b: cafe(b, 3, "#2f6f73", 7), "thing", None), "scooter": (scooter, "thing", None), "tree-grate": (grate, "thing", None), "stall-red": (lambda b: stall(b, "#c9472b", 1), "thing", None), "stall-blue": (lambda b: stall(b, "#2f7f86", 2), "thing", None), "clock-tower": (clock_house, "thing", None), "lighthouse": (light_house, "thing", None), "crane": (harbour_crane, "thing", None), "pier": (pier, "thing", None),
    # what moves
    "tram": (lambda b: tram(b), "ride", None), "train": (train, "ride", None), "boat": (lambda b: skiff(b, "#7a3a22"), "ride", None), "boat-blue": (lambda b: skiff(b, "#1f6f78"), "ride", None), "sail-boat": (sail_boat, "ride", None),
    # on the roofs
    "roof-garden": (roof_garden, "roof", None), "roof-terrace": (roof_terrace, "roof", None),
    # paintings for bare walls: numbers and signs, as street art
    "mural-pi": (lambda b: painting(b, "pi", 9.0, 9.0), "art", None), "mural-sigma": (lambda b: painting(b, "sigma", 9.4, 9.4, "#d8d2c4"), "art", None), "mural-three-quarters": (lambda b: painting(b, "three4", 9.4, 9.0, "#1d2230"), "art", None), "mural-half": (lambda b: painting(b, "half", 8.6, 9.6, "#d9a066"), "art", None),
    # effects
    "water-jet": (lambda b: jet(b, (0, 0, 0), 1.0, .03), "effect", None), "waterfall": (lambda b: surf(b, fall(), lambda u, v: (-2 + 4 * u, .05 * math.sin(u * 30), 8 - v * 8), 30, 10, su=6, sv=3), "effect", None), "string-lights": (lambda b: strings(b, (-6, 0, 5.6), (6, 0, 5.6), 12, .8), "effect", None),
}
_made = {}; USED = {}
def made(name):
    """The one model of this part. The first call builds it."""
    if name not in _made:
        fn, kind, tint = PARTS[name]; c = bpy.data.collections.new("part-" + name); b = Build(name); fn(b); b.done(.012 if kind != "effect" else 0, 1, coll=c); _made[name] = c
    return _made[name]
def place(name, x, y, z=0.0, rz=0.0, sc=1.0, tint=None):
    o = bpy.data.objects.new(name, None); o.instance_type = "COLLECTION"; o.instance_collection = made(name); o.location = (x, y, z); o.rotation_euler = (0, 0, rz); o.scale = sc if isinstance(sc, tuple) else (sc,) * 3
    o["tint"] = list(rgb(tint or PARTS[name][2] or "#ffffff")[:3]); bpy.context.scene.collection.objects.link(o); USED[name] = USED.get(name, 0) + 1; return o
def size(name):
    P = [o.matrix_world @ Vector(v.co) for o in made(name).objects for v in o.data.vertices]; lo = [min(p[i] for p in P) for i in range(3)]; hi = [max(p[i] for p in P) for i in range(3)]; return lo, hi

def light_model(name, out, px=1024):
    """The same part for the game. Thin bars and small things leave the shape and stay as paint, so a house is a few thousand triangles and one picture."""
    import bmesh, numpy as np
    fn, kind, tint = PARTS[name]; px = px if kind in ("house", "bridge", "ride") else 512; K.leaf_share = .16; b = Build(name); fn(b); K.leaf_share = 1; L = b.done(0, 1); s = bpy.context.scene; s.render.engine = "CYCLES"
    bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    hi = bpy.context.view_layer.objects.active; hi["tint"] = list(rgb(tint or "#ffffff")[:3]); lo = hi.copy(); lo.data = hi.data.copy(); s.collection.objects.link(lo); lo.name = lo.data.name = name
    for m in {q for q in hi.data.materials if q}:
        for n in [n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"]:
            for l in list(n.inputs["Metallic"].links): m.node_tree.links.remove(l)
            n.inputs["Metallic"].default_value = 0; n.inputs["Transmission Weight"].default_value = 0
    leafy = [m is not None and m.name.startswith("leaf") for m in hi.data.materials]; bm = bmesh.new(); bm.from_mesh(lo.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.faces.ensure_lookup_table(); seen = set(); drop = []; big = max(hi.dimensions); thin = .14 if big > 5 else .03
    for f in bm.faces:
        if f.index in seen: continue
        st = [f]; isle = []; seen.add(f.index)
        while st:
            g = st.pop(); isle.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen: seen.add(h.index); st.append(h)
        if leafy[f.material_index] and kind in ("green", "roof"): continue
        P = [v.co for g in isle for v in g.verts]; d = sorted(max(c[i] for c in P) - min(c[i] for c in P) for i in range(3))
        if d[1] < thin or d[2] < thin * 3 or (leafy[f.material_index] and kind == "house"): drop += isle
    bmesh.ops.delete(bm, geom=drop, context="FACES"); bmesh.ops.dissolve_limit(bm, angle_limit=.02, verts=bm.verts, edges=bm.edges); bm.to_mesh(lo.data); bm.free()
    tri = sum(len(f.vertices) - 2 for f in lo.data.polygons); top = dict(green=5000).get(kind, 6500)
    bpy.ops.object.select_all(action="DESELECT"); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    if tri > top: q = lo.modifiers.new("d", "DECIMATE"); q.ratio = top / tri; bpy.ops.object.modifier_apply(modifier="d")
    uv = lo.data.uv_layers.new(name="paint"); lo.data.uv_layers.active = uv
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.002, scale_to_bounds=False); bpy.ops.object.mode_set(mode="OBJECT")
    pics = [bpy.data.images.new(f"{name}-{k}", px, px) for k in ("colour", "light")]; M = bpy.data.materials.new(name); M.use_nodes = True; n = M.node_tree.nodes; t = n.new("ShaderNodeTexImage"); n.active = t; lo.data.materials.clear(); lo.data.materials.append(M); [setattr(f, "material_index", 0) for f in lo.data.polygons]
    s.cycles.samples = 4; s.render.bake.margin = 3; hi.select_set(True)
    for q, k in zip(pics, ("DIFFUSE", "EMIT")): t.image = q; bpy.ops.object.bake(type=k, pass_filter={"COLOR"} if k == "DIFFUSE" else set(), use_selected_to_active=True, cage_extrusion=.22, max_ray_distance=.5, uv_layer="paint")
    A = [np.empty(px * px * 4, np.float32) for _ in pics]; [q.pixels.foreach_get(a) for q, a in zip(pics, A)]; c = np.clip(A[0] + np.clip(A[1], 0, 1) * .8, 0, 1); c[3::4] = 1; pics[0].pixels.foreach_set(c); pics[0].pack(); t.image = pics[0]
    M.node_tree.links.new(t.outputs[0], n["Principled BSDF"].inputs["Base Color"]); n["Principled BSDF"].inputs["Roughness"].default_value = .8; bpy.data.objects.remove(hi)
    for u in [u.name for u in lo.data.uv_layers if u.name != "paint"]: lo.data.uv_layers.remove(lo.data.uv_layers[u])
    for a in [a.name for a in lo.data.color_attributes]: lo.data.color_attributes.remove(lo.data.color_attributes[a])
    del lo["tint"]; path = os.path.join(out, name + ".glb"); bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format="GLB", export_image_format="WEBP", export_image_quality=78, export_normals=False, export_yup=True)
    tri = sum(len(f.vertices) - 2 for f in lo.data.polygons); d = [round(v, 2) for v in lo.dimensions]; bpy.data.objects.remove(lo); return dict(name=name, kind=kind, file=name + ".glb", tint=bool(tint), size=[d[0], d[2], d[1]], triangles=tri, bytes=os.path.getsize(path))

if __name__ == "__main__":
    K.reset(); what = sys.argv[1]
    if what == "list":
        for n in PARTS: lo, hi = size(n); print(f"{n:18} {PARTS[n][1]:7} {hi[0]-lo[0]:6.1f} x {hi[1]-lo[1]:6.1f} x {hi[2]-lo[2]:6.1f}  faces {sum(len(o.data.polygons) for o in made(n).objects)}")
    if what == "export":
        os.makedirs(OUT, exist_ok=True); L = [light_model(n, OUT) for n in (sys.argv[2].split(",") if len(sys.argv) > 2 else PARTS)]; f = OUT + "/parts.json"; old = {q["name"]: q for q in json.load(open(f))} if os.path.exists(f) else {}; old.update({q["name"]: q for q in L})
        with open(f, "w") as o: json.dump([old[n] for n in PARTS if n in old], o, indent=2); o.write("\n")
        for q in L: print("part", q["name"], q["triangles"], q["bytes"] // 1024, "KB")
    if what == "sheet":                                                     # the low ones in front, the tall ones behind
        q, spp = float(sys.argv[2]), int(sys.argv[3]); only = sys.argv[4].split(",") if len(sys.argv) > 4 else PARTS; K.FOG.update(density=0, start=1e6); wide = 118 if len(only) > 20 else 60; x = y = deep = 0
        g = Build("floor"); g.box(tiles("#cfc6b8", "#c4baab", 1.2, 1.2), (0, 100, -.5), (1600, 1600, 1)); g.done(0)
        for n in sorted(only, key=lambda n: (size(n)[1][2] > 5, size(n)[1][2])):
            lo, hi = size(n); up = .05 - lo[2] if lo[2] < -.6 else 0
            if x + hi[0] - lo[0] > wide: x = 0; y += deep + 4; deep = 0
            place(n, x - lo[0] - wide / 2, y - lo[1], up); x += hi[0] - lo[0] + 3; deep = max(deep, hi[1] - lo[1])
        K.size(1800, 1200, q); K.camera((0, -wide * .74, wide * .66), (0, y * .50, 0), 45); K.sky(38, 205, .5, .15, 5.2, "#ffd9b0", 1.5); K.shoot("shots/parts.png", spp)
