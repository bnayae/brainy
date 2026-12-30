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
