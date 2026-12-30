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
        with b.push((x0 + x1) / 2, (y0 + y1) / 2, 0, math.atan2(y1 - y0, x1 - x0)): H = wall(b, L, floors, o, i in back, r)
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
            b.box(plain("#151210", .9), (0, dd / 2, fh / 2), (ww - 1, dd - 1, fh - .3)); b.box(concrete("#d9d3c6"), (0, dd / 2 - .4, fh), (ww + .9, dd + 1.5, .26)); leaves(b, (0, -.55, fh + .1), (ww, 1.0, 1.0), 420, r, s=.15); leaves(b, (0, -1.0, fh - .5), (ww * .9, .3, 1.2), 160, r, s=.12)
    z = floors * fh; k = (floors - 1) * 1.9; leaves(b, (0, k + (d - k) / 2, z + .1), (w - k * .5 - .4, d - k - .4, 1.3), 900, r, s=.17); b.box(plain("#19324a", .12, .2, coat=1), (w * .15, k + (d - k) * .55, z + 1.3), (3.2, 1.9, .08), (.4, 0, 0))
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
def warehouse(b, w=12, d=13, floors=3, seed=1, brickc=("#8a4a34", "#6a3528", "#a89a88")):
    """A brick store by the harbour, its gable to the water, with a hoist."""
    r = random.Random(seed); S = brick(*brickc, .7); o = dict(wall=S, trim=concrete("#b9b0a2"), frame=metal("#1b1d20", .45, .15), win="loft", ww=.6, wh=.6, sill=.2, bay=3.0, ac=0, gh=4, fh=3.5, lit=.25, noshop=True); H = plan(b, [(-w / 2, 0), (w / 2, 0), (w / 2, d), (-w / 2, d)], floors, o, r); R = 4.4; M = metal("#4a5258", .5, .4)
    b.prism(S, [(-w / 2, H - .1), (w / 2, H - .1), (0, H + R)], 0, .4); b.prism(S, [(-w / 2, H - .1), (w / 2, H - .1), (0, H + R)], d - .4, d)
    for s in (-1, 1):
        a = math.atan2(R, w / 2); L = math.hypot(R, w / 2) + .5; b.box(M, (s * (w / 4 + .1), d / 2, H + R / 2 + .02), (L, d + .5, .18), (0, s * a, 0))
        for k in range(int(d / .8)): b.box(M, (s * (w / 4 + .1), .4 + k * .8, H + R / 2 + .13), (L, .06, .09), (0, s * a, 0))
    pane(b, 0, -.02, H + .6, 1.8, 1.9, 1, r=r); b.box(M, (0, -.9, H + R - .7), (.24, 2.2, .28)); b.cyl(M, (0, -1.8, H + R - .8), (0, -1.8, H - 2.5), .03, n=5); b.box(wood(), (0, -1.8, H - 3.1), (1.1, 1.1, 1.0))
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
STATUES = (([(-1.7, .1), (1.3, .5), (-.5, 2.9)], "#19b5bd"), ([(-1.5, 0), (1.5, 0), (-1.5, 2.6)], "#ff5a3c"), ([(-1.8, .9), (1.8, 0), (.4, 1.9)], "#ffc21f"))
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

A_ = lambda *c: ("#efe7d8",) + c
# name: (how it is made, what it is for, its paint, how round its edges are)
PARTS = {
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
    "tree-1": (lambda b: tree(b, 7.4, 1, 9000), "green", None), "tree-2": (lambda b: tree(b, 6.8, 4, 9000, col=("#3f6a1e", "#9fb03c")), "green", None), "tree-3": (lambda b: tree(b, 8.6, 9, 10000, 2.0, ("#24502a", "#5f8f3a")), "green", None), "palm": (lambda b: palm(b, 7, 2), "green", None),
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
