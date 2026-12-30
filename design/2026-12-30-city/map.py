"""python map.py QUALITY SPP VIEW,... [ink]   The world map: one city by the sea. Every neighbourhood goes on into the next, each way between two of them has its own nature,
and everything in the streets comes from the parts in parts.py."""
import sys, os, json, math, random, time
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model"]; os.chdir(CITY)
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box as sbox
from shapely.ops import unary_union
from shapely import affinity
from scipy.spatial import Voronoi
import kit as K, world as W, lines, parts as P
from future import *
from scenes3d import V, rider
WL = -1.6; R_ = random.Random(12); TAU = math.tau
HOME = dict(square=(0, 0, 0, 0), geometry=(-84, 120, 0, .10), fractions=(66, 112, .1, 0), division=(-4, 212, 0, 0), times=(134, 22, 0, 0), words=(92, -108, 6, 0), dna=(-140, 8, 0, 0), earth=(-78, -112, 9, .1), next=(-18, -150, 0, 0))

# ---- Land and water
def curve(pts, n=10):
    """A smooth line through the points."""
    p = [Vector((*q, 0)) for q in pts]; p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]; out = []
    for i in range(1, len(p) - 2):
        for k in range(n): t = k / n; a, b, c, d = p[i - 1:i + 3]; q = .5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); out.append((q.x, q.y))
    return out + [tuple(pts[-1])]
COAST = [(-900, -40), (-420, -46), (-300, -66), (-232, -52), (-196, -34), (-150, -52), (-112, -44), (-84, -50), (-52, -62), (-24, -58), (0, -72), (24, -66), (38, -84), (34, -120), (52, -152), (92, -166), (132, -156), (152, -124), (146, -92), (152, -72)]
COAST2 = [(168, -58), (200, -46), (236, -52), (262, -30), (330, -44), (460, -30), (900, -60)]
LAND0 = Polygon(curve(COAST) + curve(COAST2) + [(900, 1100), (-900, 1100)]).buffer(0)
river = LineString(curve([(-4, 176), (4, 164), (8, 140), (10, 110), (16, 78), (34, 58), (56, 40), (68, 16), (68, -14), (80, -38), (112, -54), (150, -64), (210, -110)])).buffer(8.5)
CAN = [([(12, 84), (34, 80), (62, 84), (92, 78), (118, 88)], 3.6), ([(66, 60), (63, 84), (66, 112), (64, 140), (66, 166)], 3.4), ([(118, 88), (120, 112), (114, 140), (118, 168)], 3.6), ([(30, 80), (34, 112), (30, 140), (33, 166)], 3.0), ([(56, 42), (74, 58), (98, 62), (112, 74), (118, 88)], 3.0)]
canals = unary_union([LineString(curve(c)).buffer(w) for c, w in CAN] + [LineString(curve([(0, 164), (34, 167), (66, 166), (118, 168), (190, 176), (260, 170), (420, 190), (620, 176), (930, 240)])).buffer(7.6)])
hx, hy = HOME["division"][:2]
basin_ = unary_union([sbox(hx + x - 4.6, hy - 36, hx + x + 4.6, hy + 15) for x in (-13.4, 0, 13.4)] + [sbox(hx - 24, hy - 50, hx + 24, hy - 32).buffer(4), sbox(hx - 20, hy + 13, hx + 20, hy + 20)])
sq_canal = LineString([(-21, -90), (-21, 62)]).buffer(4)                                    # the canal beside the square
sq_canal = unary_union([sq_canal, LineString(curve([(-21, 61), (-17, 76), (-6, 84), (12, 84)])).buffer(4)])
WATER = unary_union([river, canals, basin_, sq_canal])
def island(x, y, r, s): return Polygon(blob(x, y, r, s, k=.14))
ISLES = [island(-158, -118, 11, 3), island(206, -128, 13, 6), island(-18, -152, 19, 23), island(-196, -92, 7, 9), island(258, -92, 8, 4)]
LAND = LAND0.difference(WATER); HILL = Polygon(curve([(46, -96), (60, -76), (92, -68), (126, -78), (140, -108), (124, -142), (92, -152), (58, -140), (44, -118), (46, -96)])).buffer(0)
def polys(g): return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.geom_type == "Polygon" and p.area > .5]
def area(b, mat, g, z):
    for p in polys(g):
        for t in shapely.constrained_delaunay_triangles(p.simplify(.05)).geoms: q = list(shapely.geometry.polygon.orient(t).exterior.coords)[:3]; b.face(mat, [(x, y, z) for x, y in q], [(x, y) for x, y in q], group="flat")
def rims(g): return [r for p in polys(g) for r in (p.exterior, *p.interiors)]
def walls_(b, mat, g, z0, z1, out=True):
    for p in polys(g):
        p = shapely.geometry.polygon.orient(p.simplify(.05))
        for r in (p.exterior, *p.interiors):
            c = list(r.coords); t = 0
            for (x0, y0), (x1, y1) in zip(c, c[1:]): L = math.hypot(x1 - x0, y1 - y0); b.face(mat, [(x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1)], [(t, z0), (t + L, z0), (t + L, z1), (t, z1)], group="flat"); t += L

# ---- Ways between neighbourhoods. A strip here stays free of houses.
tramway = curve([(-8, 30), (-22, 58), (-44, 78), (-62, 92)]); forest = curve([(-40, 6), (-66, 12), (-90, 6), (-112, 10)]); via = [(26 + 13 * i, 6 + 1.0 * i) for i in range(5)]
promenade = curve([(-26, 176), (-38, 164), (-46, 150), (-54, 138)]); stairway = [(30, -40), (62, -78)]
FREE = [LineString(tramway).buffer(9), LineString(forest).buffer(9), LineString([(20, 5), (98, 13)]).buffer(6), LineString([(16, -30), (70, -88)]).buffer(9.5), LineString(promenade).buffer(6), LineString([(112, -40), (106, -78)]).buffer(8), LineString([(36, 146), (36, 190)]).buffer(6), LineString([(-120, -20), (-112, -48)]).buffer(7), Point(132, -8).buffer(7)]
PLAZA = dict(square=sbox(-27, -70, 27, 34), geometry=Point(HOME["geometry"][:2]).buffer(41), fractions=Point(66, 114).buffer(28), division=sbox(hx - 44, hy - 36, hx + 44, hy + 36), times=sbox(134 - 42, 22 - 31, 134 + 40, 22 + 32), words=Point(92, -106).buffer(29), dna=Point(-140, 8).buffer(41))
AVOID = unary_union(FREE + list(PLAZA.values()))

# ---- What stands where
SETS = dict(
    square=("city-loft city-cream city-white city-teal city-red city-pale city-rose".split(), None),
    geometry=("shape-triangle shape-hexagon shape-wedge shape-triangle city-white shape-hexagon".split(), None),
    fractions=("canal-house-1 canal-house-2 canal-house-3 canal-house-4".split(), "#d9a066 #c9735a #e2c48f #d98f6c #b9674a #e8d3ae #cf8a7a #a8b59a #d7b27c".split()),
    division=("warehouse-1 warehouse-2 garden-house-1 warehouse-1 garden-house-2".split(), None),
    times=("row-house-1 row-house-2 row-house-3 row-house-1 row-house-2".split(), None),
    words=("old-house-1 old-house-2".split(), None), dna=("garden-house-1 garden-house-2".split(), None),
    far=("city-loft city-cream city-white city-red city-pale city-rose garden-house-2 row-house-2 city-teal".split(), None))
CENTRES = {k: Vector(HOME[k][:2]) for k in SETS if k != "far"}; REACH = dict(square=74, geometry=74, fractions=72, division=80, times=80, words=60, dna=72)
def zone(x, y):
    k = min(CENTRES, key=lambda n: (CENTRES[n] - Vector((x, y))).length / REACH[n]); return k if (CENTRES[k] - Vector((x, y))).length < REACH[k] else "far"
FIELDS = []; DONE = []; MURALS = ["mural-pi", "mural-sigma", "mural-three-quarters", "mural-half"]; P_W = {"city-white": 14.6, "city-pale": 15.0, "city-cream": 12.0, "row-house-1": 12.8, "row-house-2": 16.0}; SZ = {}; FLAT = {n: 4.2 + 3.3 * f + .1 for n, f in {"city-loft": 5, "city-cream": 4, "city-white": 6, "city-teal": 5, "city-pale": 5, "city-rose": 4, "row-house-1": 6, "row-house-2": 4}.items()}
def foot(n):
    if n not in SZ: SZ[n] = P.size(n)
    return SZ[n]
def seeds():
    """The middle of every block. Each neighbourhood is cut its own way: six-sided blocks for shapes, straight rows for tables, crooked ones in the old parts."""
    S = []; r = random.Random(5)
    def lattice(k, s, a, jit, hexa, R):
        c = CENTRES[k]; n = int(R / s) + 3
        for i in range(-n, n + 1):
            for j in range(-n, n + 1):
                x, y = (i + (j % 2) * .5 * hexa) * s, j * s * (.866 if hexa else 1); X, Y = c.x + x * math.cos(a) - y * math.sin(a), c.y + x * math.sin(a) + y * math.cos(a)
                if zone(X, Y) == k: S.append((X + r.uniform(-jit, jit) * s, Y + r.uniform(-jit, jit) * s))
    lattice("square", 44, .0, .08, 0, 90); lattice("geometry", 44, .1, .0, 1, 90); lattice("fractions", 25, .1, .22, 1, 95); lattice("division", 42, .0, .1, 0, 95); lattice("times", 40, 0, 0, 0, 95); lattice("words", 23, .3, .2, 1, 80); lattice("dna", 40, .4, .25, 1, 90)
    x = -430
    while x < 440:
        y = -60
        while y < 640:
            s = 46 + max(0, y - 280) * .06
            if zone(x, y) == "far": S.append((x + r.uniform(-9, 9), y + r.uniform(-9, 9)))
            y += s
        x += 47
    return S
def blocks():
    S = seeds(); far = [(-4000, -4000), (4000, -4000), (-4000, 4000), (4000, 4000)]; v = Voronoi(np.array(S + far)); out = []; free = LAND.buffer(-3.2).difference(AVOID).difference(HILL.buffer(3)); wet = LAND.buffer(-1.3).difference(AVOID).difference(HILL.buffer(3))
    hill = HILL.buffer(-2.5).difference(PLAZA["words"]).difference(FREE[3])
    for i, s in enumerate(S):
        q = v.regions[v.point_region[i]]
        if -1 in q or not q: continue
        c = Polygon([v.vertices[j] for j in q]); k = zone(*s); st = dict(fractions=2.1, words=2.0, far=4.6).get(k, 4.2)
        if k == "far" and math.hypot(s[0] * .82, s[1] - 80) > 225 + 26 * math.sin(math.atan2(s[1] - 80, s[0]) * 5): continue       # here the city ends
        for z, g in ((0, wet if k == "fractions" else free), (6, hill)):
            for p in polys(c.buffer(-st, join_style=2).intersection(g).buffer(-1.2).buffer(1.2)):
                if p.area > 90: out.append((k, p, z, s))
    return out
TREES = ["tree-1", "tree-2", "tree-3"]; COUNT = [0]
def houses(k, p, z, r, y):
    """Houses along the edges of the block, their fronts to the street, and a garden in the middle."""
    names, tints = SETS[k]; put = []; ends = []; dist = math.hypot(p.centroid.x * .82, p.centroid.y - 80)
    if k == "far" and r.random() < (dist - 170) / 110: return p
    if k == "far" and r.random() < .10: return p                                              # a park now and then
    ring_ = shapely.geometry.polygon.orient(p.simplify(1.2)); c = list(ring_.exterior.coords)[:-1]; E = sorted(range(len(c)), key=lambda i: -math.dist(c[i], c[(i + 1) % len(c)])); last = None
    for i in E:
        a, b = Vector(c[i]), Vector(c[(i + 1) % len(c)]); L = (b - a).length
        if L < 7: continue
        d = (b - a) / L; n = Vector((d.y, -d.x)); t = 0; rz = math.atan2(d.y, d.x)
        while t < L - 6:
            for nm in r.sample(names, len(names)):
                if nm == last and r.random() < .7: continue
                lo, hi = foot(nm); w = hi[0] - lo[0] - .5; D = hi[1]
                if t + w > L + 1.0: continue
                m = a + d * (t + w / 2); q = Polygon([tuple(m + d * sx * (w / 2 - .25) - n * dy) for sx, dy in ((-1, .2), (1, .2), (1, D - .4), (-1, D - .4))])
                if not p.buffer(1.0).contains(q) or any(q.intersection(o).area > .8 for o in put): continue
                put.append(q); last = nm; low = dict(geometry=.70, far=r.uniform(.58, .9), square=r.uniform(.66, .92)).get(k, 1); P.place(nm, m.x, m.y, z, rz, (1, 1, low), tint=r.choice(tints) if tints else None); COUNT[0] += 1
                if nm in ("city-white", "row-house-1", "city-pale", "city-cream", "row-house-2"): lo, hi = foot(nm); ends.append((m, d, n, dict(P_W).get(nm, hi[0] - lo[0]), D, nm, (FLAT[nm]) * low))
                if nm in FLAT and r.random() < .75: e = m - n * 5.6; P.place(r.choice(("roof-garden", "roof-garden", "roof-terrace")), e.x, e.y, z + FLAT[nm] * low, rz)
                t += w + (.0 if k in ("fractions", "words", "square") else r.choice((0, 0, 2.5))); break
            else: t += 2.0
    for m, d, n, w, D, nm, h in ends:                                                            # a painting on a wall that has no neighbour
        for sx in (-1, 1):
            g = m + d * sx * (w / 2 + 2.5) - n * 6
            if (d * sx).y < .35 and not any(o.contains(Point(g.x, g.y)) for o in put) and r.random() < .5:
                e = m + d * sx * (w / 2 + (.32 if nm.startswith("row") else .02)) - n * 6; P.place(r.choice(MURALS), e.x, e.y, z + h * r.uniform(.42, .5), math.atan2((d * sx).y, (d * sx).x) + math.pi / 2)
    DONE.extend(put); yard = p.buffer(-2).difference(unary_union([q.buffer(.8) for q in put])).buffer(-.8).buffer(.6) if put else p.buffer(-2)
    return yard
def city():
    r = random.Random(8); G = Build("ground"); Y = Build("yards"); PV = dict(square=("#b3aa9d", "#a39a8d"), geometry=("#d9d0bf", "#cbc1ae"), fractions=("#c9a582", "#b98f6c"), division=("#a99f92", "#988e81"), times=("#ccd0d2", "#bcc1c4"), words=("#d3b78a", "#c3a577"), dna=("#c9c0a6", "#b7ae92"), far=("#aaa39a", "#9c958c"))
    n = 0
    BL = blocks()
    for k, p, z, s in BL:
        far = p.centroid.y > 330 or abs(p.centroid.x) > 260
        area(G, tiles(*PV[k], .9, .9), p.buffer(1.6), z + .10); yard = houses(k, p, z, r, p.centroid.y); n += 1
        if yard.area > 30:
            area(Y, grass(), yard, z + .16)
            for g in polys(yard):
                x0, y0, x1, y1 = g.bounds
                for _ in range(int(min(60, g.area / (34 if g.area < 700 else 26))) + 1):
                    q = Point(r.uniform(x0, x1), r.uniform(y0, y1))
                    if g.buffer(-1.0).contains(q): P.place(r.choice(TREES), q.x, q.y, z + .1, r.random() * 6, r.uniform(.7, 1.15))
    print("blocks", n, "houses", COUNT[0], flush=True)
    base = tiles("#8f877d", "#7f776d", .5, .25, .5); land = LAND.difference(HILL); near = land.intersection(unary_union([Polygon(p[1]).buffer(6) for p in BL]).buffer(3).buffer(-3).union(sbox(-200, -90, 200, 200))); area(G, base, near, 0); out = land.difference(near); area(G, plain("#6c8748", .95), out, -.02); q = random.Random(4); used = []
    for _ in range(900):                                                                       # fields around the city
        x, y = q.uniform(-620, 760), q.uniform(0, 620); g = affinity.rotate(sbox(x - q.uniform(16, 34), y - q.uniform(14, 26), x + q.uniform(16, 34), y + q.uniform(14, 26)), q.choice((8, 14, 98, -12))).buffer(2)
        if not out.buffer(-7).contains(g) or any(g.intersects(u) for u in used): continue
        used.append(g.buffer(3)); area(G, plain(q.choice(("#c9b257", "#d9c878", "#8fa650", "#a3b45a", "#8a74a8", "#b98a52", "#7f9b4c")), .95), g, .0)
        if len(used) > 120: break
    s_ = unary_union(used); FIELDS.append(s_)
    stone = brick("#a08a70", "#8a7460", "#c9bda8"); cop = concrete("#cfc6b6"); L2 = LAND.intersection(sbox(-460, -400, 460, 700)); walls_(G, stone, L2, -5, .05); edge = LAND.difference(LAND.buffer(-.7)).intersection(sbox(-455, -400, 455, 690)); area(G, cop, edge, .26); walls_(G, cop, edge, 0, .26)
    area(G, tiles("#d3b78a", "#c3a577", .7, .35, .5), HILL, 6); walls_(G, brick("#cdb48a", "#b89a6e", "#d9c9a8", .5), HILL, -.2, 6.0); e = HILL.difference(HILL.buffer(-.7)).difference(LineString(stairway).buffer(8)); area(G, cop, e, 7.0); walls_(G, cop, e, 5.9, 7.0)
    for i, g in enumerate(ISLES): land_ = sand() if i in (0, 3) else grass(); area(G, sand(), g, -.9); walls_(G, sand(), g, -4, -.9); area(G, grass(), g.buffer(-2.4), -.3); walls_(G, rock(), g.buffer(-2.4), -.95, -.3)
    pave = dict(geometry=("#e9e2d4", "#d9d0bf"), fractions=("#c98f6a", "#e0b48c"), times=("#c9d2dc", "#e6ebf0"), division=("#b9ada0", "#a99c8e"))
    for k, c in pave.items(): area(G, tiles(*c, 1.4, 1.4), PLAZA[k].intersection(LAND.buffer(-.7)), .08)
    area(G, grass(), PLAZA["dna"].intersection(LAND.buffer(-3)), .08); G.done(0); Y.done(0)
    s = Build("sea"); s.box(water(), (0, 0, WL), (9000, 9000, .2)); area(s, shallow("#2a9aa4"), ISLES[0].buffer(5).union(ISLES[2].buffer(5)).union(ISLES[3].buffer(4)).union(ISLES[1].buffer(5)), WL + .13); area(s, shallow("#1f7f86"), WATER.buffer(.5).intersection(LAND0.buffer(-2)), WL + .12); s.done(0)

# ---- The neighbourhoods' own landmarks, as he liked them, now standing in the city
def no(*a, **k): pass
def marks_():
    W.ground = W.beach = W.rim = no; W.capsules = no; P.place("warehouse-2", HOME["division"][0] + 33, HOME["division"][1] + 22, .1, -.3); W.HERO[0] = False; W.place = lambda n: HOME[n]
    for n in ("geometry", "fractions", "division", "dna", "words", "earth"): t = time.time(); W.T[0] = HOME[n]; W.DO[n](); print(n, round(time.time() - t, 1), flush=True)
    W.T[0] = (0, 0, 0, 0)
def times_():
    """The times tables: a square where everything can be counted by rows. Every part comes from the shelf."""
    X, Y = HOME["times"][:2]; put = lambda n, x, y, z=.09, a=0.0, k=1.0: P.place(n, X + x, Y + y, z, a, k); q = math.pi / 2
    put("table-house", 0, 14); put("floor-table", 0, -1.5, .12); put("sign-times", -16.6, .5, .09, .2); put("jet-rows", -15.5, -11, .1); put("fruit-stand-1", 14.5, -7.5, .09, -.35); put("fruit-stand-2", 14, .5, .09, -.30)
    for n, y in (("24", -8), ("12", 7.6), ("18", 22.6)): put("count-house-" + n, -29, y, .09, q)
    for n, y in (("28", -10), ("20", 6.6), ("16", 18.6)): put("count-house-" + n, 29, y, .09, -q)
    for i in range(3):                                                     # an orchard of three rows of four
        for j in range(4): x, y = 17.5 + i * 3.6, 6.2 + j * 3.6; put("tree-2", x, y, .09, i + j * 2, .72); put("tree-grate", x, y, .1)
    for x, y, a in ((-23, -20, 0), (-10.4, 9.6, 0), (10.6, 10, math.pi)): put("lamp", x, y, .09, a + q)
    for x, y, a in ((21.5, -14, -q), (21.5, -10.5, -q), (-22.5, 8, q)): put("bench", x, y, .09, a)
    put("cafe-cream", 22.6, -20, .1, q)
def division_():
    """Three boats with four barrels each, and one that is left on the quay: that is long division."""
    X, Y = HOME["division"][:2]; r = random.Random(3)
    for i, x in enumerate((-13.4, 0, 13.4)): [P.place("barrel", X + x + (-.27 if k % 2 else .27), Y - 16.7 - i * 3 + (k // 2) * .55, WL + .13, r.random() * 6, .55) for k in range(4)]
    P.place("barrel", X - 6.9, Y - 25.4, .1, 1)
def square_():
    b = Build("sq"); S = tiles("#c4b49c", "#a89880", .42, .21, .5); area(b, S, sbox(-16.3, -90, 24.5, 62).union(sbox(-40, -90, -25, -30)).union(sbox(24, -90, 40, -26)).intersection(LAND.buffer(-.7)), .12)
    for a, c, R0, R1 in (("#d8cfc0", "#c9bfae", 7.6, 8.0), ("#5f5a57", "#4c4846", 11.4, 12.4), ("#d8cfc0", "#c9bfae", 12.4, 12.7)): ring(b, tiles(a, c, .5, .5), (0, 0), R0, R1, .05, .135, 72)
    for x in (-10.5, 5.5): g = sbox(x - 5.6, -40, x + 5.6, -20).buffer(1.5); area(b, concrete("#d8cfc0"), g.buffer(.5), .16); area(b, grass(), g, .2); [P.place(TREES[(i + j) % 3], x - 3.4 + i * 3.4, -38 + j * 5.4, .2, i + j * 2, .95) for i in (0, 2) for j in range(4)]
    b.box(tiles("#6f6a66", "#5d5955", .30, .15, .5), (14.3, 10, .12), (3.4, 110, .03)); b.done(0); P.place("fountain-ring", 0, 0, .12)
    H = P.SETS_ = "city-teal city-cream city-loft city-white city-rose city-red city-pale".split()
    for i, y in enumerate((-22.6, -8, 6.8, 21.6, 36.4)): P.place(H[i % 7], -29.5, y, .1, math.pi / 2)
    for i, y in enumerate((-16.4, -1.4, 13.6, 28.6, 43.4)): P.place(H[(i + 3) % 7], 25.2, y, .1, -math.pi / 2)
    P.place("city-corner", -1.4, 40, .1)
    for y in (13.5, -30, 48): P.place("bridge-stone", -21, y, .1)
    for x, y in ((-13.6, -23), (-13.8, -8.5), (-13.6, 6.5), (-13.7, 20.5), (10.2, 21), (18.2, 18), (10.4, -21)): P.place(TREES[int(abs(x + y)) % 3], x, y, .1, x, 1)
    P.place("cafe-cream", 19.3, -22, .12, math.pi / 2); P.place("cafe-red", 19.4, -4.5, .12, math.pi / 2); P.place("cafe-green", -4.8, 28.6, .12); P.place("tram", 14.3, 20, .14)
    for i in range(7): P.place("stall-red" if i % 2 else "stall-blue", -9 + i * 4.6, -44 - (i % 2) * .6, .12, math.pi)
    for i in range(9): P.place("palm", -14 + i * 4.7, -56, .12, i * 1.3, 1.1)
    for y in (-52, -26, -4, 26): P.place("boat", -21, y, WL + .1, math.pi / 2)
def path(b, mat, pts, w, z): area(b, mat, LineString(pts).buffer(w / 2, cap_style=2), z)
def along(pts, step, start=0.0):
    g = LineString(pts); s = start
    while s < g.length: p, q = g.interpolate(s), g.interpolate(min(g.length, s + .5)); a = g.interpolate(max(0, s - .5)); yield p.x, p.y, math.atan2(q.y - a.y, q.x - a.x); s += step
def ways():
    b = Build("ways")
    # 1 the square to geometry: a boulevard with a tram and two rows of trees
    path(b, tiles("#6f6a66", "#5d5955", .30, .15, .5), tramway, 7.4, .13); path(b, grass(), tramway, 3.0, .15)
    for s in (-.72, .72): path(b, steel("#8a8d90"), [(x - math.sin(a) * s, y + math.cos(a) * s) for x, y, a in along(tramway, 3)], .12, .17)
    for i, (x, y, a) in enumerate(along(tramway, 7.5, 3)): [P.place(TREES[(i + (s > 0)) % 3], x - math.sin(a) * 6.4 * s, y + math.cos(a) * 6.4 * s, .1, i * 1.3, 1.05) for s in (-1, 1)]
    x, y, a = list(along(tramway, 1))[34]; P.place("tram", x, y, .17, a - math.pi / 2)
    # 2 the square to fractions: small stone bridges, one after another, over the canals
    for (x, y, a, s) in ((66.0, 128, 0, 1), (33.6, 100, 0, .95), (31.2, 130, .1, .95), (119.5, 104, 0, 1), (115.5, 132, 0, 1), (48, 81.5, 1.6, 1), (80, 80, 1.45, 1), (104, 82, 1.9, 1), (86, 60.5, 1.45, .95)): P.place("bridge-stone", x, y, .1, a, (s, 1, 1))
    for x, y, a in ((9.5, 100, .05), (30, 60.5, .95), (12, 72, .3)): P.place("bridge-stone", x, y, .1, a, (2.25, 1.35, 1.7))
    # 3 the square to the times tables: a brick railway, with shops under it
    for x, y in via: P.place("bridge-arch", x + 6.5, y + .5, 0, math.atan2(1.0, 13))
    P.place("train", 60, 8.8, 8.95, math.atan2(1.0, 13))
    # 4 the square to words: wide steps up the hill, and the gate of the old town
    ang = math.atan2(stairway[1][1] - stairway[0][1], stairway[1][0] - stairway[0][0]); P.place("steps", 48.2, -82.5 + 12, .1, ang - math.pi / 2); P.place("gate", 60.5, -83.5, 6, ang - math.pi / 2, .85)
    # 5 the square to biology: the street turns into a wood, and a path goes up between the trees
    path(b, wood("#6b4a30", "#b58a5c", .2), forest[4:14], 2.6, .14); g = LineString(forest); 
    for x, y, a in along(forest[12:], 13.6, 6): P.place("way-treetops", x, y, .1, a)
    # 6 fractions to division: a bridge of two halves that opens for boats
    P.place("bridge-lift", 36, 167, .2, math.pi / 2, (1.02, 1, 1)); P.place("sail-boat", 84, 166.6, WL + .1, .05, 1.0); P.place("sail-boat", 150, 171, WL + .1, .02, .9, "#e9b44c")
    # 7 biology to the earth: a cable car over the bay
    A, B_ = Vector((-122, -30, 17.7)), Vector((-96, -104, 33)); P.place("cable-post", -122, -30, .1, -.3); mid = Vector((-117, -43, 17.7))
    rope(b, (-122, -30, 17.6), tuple(B_), 5); [P.place("cable-cabin", *(tuple(A.lerp(B_, t))[:2]), A.lerp(B_, t).z - 5 * 4 * t * (1 - t) * .95, .3) for t in (.3, .62)]
    # 8 words to the times tables: an old bridge with houses standing on it
    P.place("bridge-houses", 109, -60, .1, math.atan2(38, -5), (1.05, .9, 1))
    # 9 geometry to division: a quiet way along the water, with boats
    path(b, wood("#8a6a48", "#c9a274", .2), promenade, 4.4, .13)
    for i, (x, y, a) in enumerate(along(promenade, 6, 2)): P.place("bench" if i % 2 else "lamp", x - math.sin(a) * 2.6, y + math.cos(a) * 2.6, .1, a); P.place("palm" if i % 3 == 0 else "tree-2", x + math.sin(a) * 3.6, y - math.cos(a) * 3.6, .1, i, .9)
    b.done(0)
def life():
    """Harbour, boats, islands, trees by the water, and towers far away."""
    r = random.Random(3); P.place("pier", 6, -70, .1, 0); P.place("pier", -40, -60, .1, -.1); P.place("pier", 214, -48, .1, .15); P.place("pier", -172, -44, .1, -.2)
    for x, y, a, n in ((14, -84, .4, "sail-boat"), (-52, -84, 2.6, "sail-boat"), (-8, -112, .9, "sail-boat"), (190, -84, .3, "sail-boat"), (240, -120, 2.9, "sail-boat"), (-214, -84, .5, "sail-boat"), (1.8, -80, 1.57, "boat"), (10, -88, 1.57, "boat-blue"), (-44, -74, 1.5, "boat"), (68, 4, 1.5, "boat"), (69, -18, 1.7, "boat-blue"), (10, 124, 1.5, "boat"), (12, 96, 1.3, "boat-blue"), (64.6, 104, 1.5, "boat"), (64.6, 134, 1.6, "boat-blue"), (40, 79.6, .1, "boat"), (100, 79.5, .4, "boat"), (118, 120, 1.7, "boat"), (90, -45, 2.8, "boat"), (140, -61, 2.9, "boat-blue"), (150, 172, .1, "sail-boat")): P.place(n, x, y, WL + .1, a, 1.5 if "sail" in n else 1.2)
    P.place("lighthouse", -158, -118, -.3); P.place("lighthouse", 206, -128, -.3, 0, 1.1)
    for g in ISLES:
        x0, y0, x1, y1 = g.bounds
        for _ in range(12): q = Point(r.uniform(x0, x1), r.uniform(y0, y1)); g.buffer(-3.5).contains(q) and q.distance(g.centroid) > 4 and P.place("palm", q.x, q.y, -.3, r.random() * 6, r.uniform(.8, 1.2))
    P.place("crane", -15, -156, -.3, .5, .6); W.T[0] = HOME["next"]; P.place("shape-wedge", -24, -148, -.3, .2, .8)           # the next neighbourhood is still being built
    W.T[0] = (0, 0, 0, 0)
    wood_ = unary_union([LineString(forest).buffer(9), PLAZA["dna"].difference(Point(-140, 8).buffer(33))]).intersection(LAND.buffer(-3)); x0, y0, x1, y1 = wood_.bounds
    for _ in range(420):
        q = Point(r.uniform(x0, x1), r.uniform(y0, y1)); t = max(0, min(1, (-q.x - 34) / 60))
        if wood_.contains(q) and LineString(forest).distance(q) > 2.6 and r.random() < .15 + t: P.place(TREES[r.randrange(3)], q.x, q.y, .1, r.random() * 6, r.uniform(.8, 1.5))
    for _ in range(5200):
        x, y = r.uniform(-620, 640), r.uniform(-30, 700); d = math.hypot(x * .82, y - 80)
        if d > 262 and math.sin(x * .021 + 1) + math.sin(y * .027) + math.sin((x + y) * .013) > -.5 and LAND.buffer(-6).contains(Point(x, y)) and not FIELDS[0].contains(Point(x, y)): P.place(TREES[r.randrange(3)], x, y, 0, r.random() * 6, r.uniform(1.1, 2.2))
    front = LAND.buffer(-3.6).difference(AVOID).difference(HILL)                                  # trees along the shore and the river
    for ln in rims(front):
        for x, y, a in along(list(ln.coords), 11, 3):
            if -330 < x < 340 and y < 300 and AVOID.distance(Point(x, y)) > 2 and zone(x, y) not in ("fractions", "words"): P.place("palm" if y < -30 and r.random() < .6 else TREES[r.randrange(3)], x, y, .1, r.random() * 6, r.uniform(.8, 1.1))
    for x, y, n, s in [(r.uniform(-330, 330), r.uniform(300, 560), r.choice(("tower-glass-1", "tower-glass-2", "tower-stone", "tower-twist")), r.uniform(.8, 1.35)) for _ in range(0)] + [(r.uniform(-120, 170), r.uniform(256, 345), r.choice(("tower-glass-1", "tower-glass-2", "tower-stone", "tower-twist")), r.uniform(.8, 1.2)) for _ in range(40)] + [(196, 128, "tower-twist", .8), (-206, 110, "tower-stone", .6)]:
        g = Point(x, y + 7 * s).buffer(11.5 * s)
        if LAND.buffer(-1).contains(g) and not any(g.intersects(o) for o in DONE) and PLAZA["division"].distance(g) > 6: DONE.append(g.buffer(5)); P.place(n, x, y, 0, r.random() * .5, s)
    b = Build("hills")                                                                         # mountains, far to the north
    for i, (z, h, c) in enumerate(((760, 46, "#5f7d5c"), (880, 90, "#6f8a7c"), (1040, 150, "#8aa0a4"))):
        q = [r.random() * 6 for _ in range(4)]; f = lambda x: h * (.55 + .25 * math.sin(x * .006 + q[0]) + .16 * math.sin(x * .017 + q[1]) + .09 * math.sin(x * .041 + q[2])); xs = [-1500 + j * 30 for j in range(101)]
        for x0, x1 in zip(xs, xs[1:]): b.face(plain(c, 1.0), [(x0, z, -2), (x1, z, -2), (x1, z + h * .8, f(x1)), (x0, z + h * .8, f(x0))], group="flat")
    b.done(0)
def folk():
    """The player in every neighbourhood, for pictures from the ground."""
    for n, p, x, y, a in (("times", "walk", 3.0, -13.2, math.pi * 1.03), ("times", "stand", -4.4, -5.6, .4), ("times", "walk", 10.6, -9.6, 2.2), ("fractions", "point", 6.2, -22.5, math.pi * .90), ("division", "stand", -6.7, -20, math.pi * .94), ("geometry", "walk", 5.2, -21, math.pi * .96), ("dna", "walk", -3.4, -20, math.pi * 1.02), ("words", "walk", 2.2, -15, math.pi * .97), ("earth", "cheer", 2.6, -11.5, .3)):
        W.T[0] = HOME[n]; kw = {} if p != "walk" or x < 10 else dict(hoodie="#c9472b", sleeves="#2b2f38", pants="#3a4660"); W.HM.hero(p, W.at(x, y, 4.5 if n == "earth" else .1), a + HOME[n][3], 1.1, **kw)
    W.T[0] = (0, 0, 0, 0); rider((-15.5, -116, 41.6), math.pi * 1.04); rider((12, -92, 38), math.pi * .9, 1.0, "#c9472b")
def build(landmarks=True):
    t = time.time(); city(); print("city", round(time.time() - t, 1), flush=True); square_(); ways(); life(); print("ways", round(time.time() - t, 1), flush=True)
    if landmarks: marks_(); times_(); division_()
    print("copies", sum(P.USED.values()), "of", len(P.USED), "parts", round(time.time() - t, 1), flush=True)
SHOT = dict(wide=V((-10, -330, 232), (2, 12, 0), 37), phone=V((-10, -330, 232), (2, 18, 0), 37), page=V((2, -330, 240), (0, 8, 0), 43, (-.150, .01)), pagephone=V((2, -330, 240), (0, 12, 0), 43, (-.185, 0)), c1=V((-13, 27, 14), (-46, 84, 3), 52), c2=V((34, 52, 24), (66, 100, 0), 52), c3=V((60, -26, 13), (68, 14, 5), 56), c4=V((22, -52, 20), (64, -88, 9), 50), c5=V((-54, 14, 11.5), (-96, 6, 6), 56), c6=V((66, 170, 9), (30, 166, 4), 46), c7=V((-134, -62, 27), (-96, -104, 22), 56), c8=V((150, -76, 17), (106, -60, 3), 42), c9=V((-33, 141, 8), (-37, 172, 2.4), 58), top=V((0, 60, 760), (0, 61, 0), 40), mid=V((40, -60, 60), (60, 110, 0), 50), low=V((-10, -130, 46), (10, 40, 6), 52), west=V((-60, -130, 60), (-110, 60, 0), 50), east=V((190, -190, 70), (90, -20, 4), 48))
def near(n, f, t, fov, sh=(0, 0)):
    """A camera that stands inside one neighbourhood."""
    W.T[0] = HOME[n]; q = V(W.at(*f), W.at(*t), fov, sh); W.T[0] = (0, 0, 0, 0); return q
SHOT.update(n_times=near("times", (-1.5, -30.5, 5.6), (.6, 14, 13.6), 59), n_division=near("division", (-4, -45, 8.5), (0, 12, 8.5), 46), n_fractions=near("fractions", (1, -40, 7), (0, 8, 8.8), 50), n_geometry=near("geometry", (3, -40, 6.4), (0, 10, 11), 52), n_dna=near("dna", (0, -40, 6), (0, 6, 11), 50), n_words=near("words", (3, -30, 6.4), (0, 10, 8), 58), n_earth=near("earth", (3, -64, 8), (3, 0, 11.5), 46),
    login_wide=V((-14, -128, 46), (22, 30, 6), 48, (0, .02)), login_tall=V((-14, -128, 46), (-3, 30, 0), 60, (0, .10)),
    door_wide=near("fractions", (-3.2, -30, 2.8), (-11, 0, 5.4), 47, (-.17, 0)), door_phone=near("fractions", (-3.2, -29, 2.7), (-11, 0, 4.7), 41, (-.21, 0)),
    d_stand=near("times", (12.2, -13.4, 2.2), (14.7, -7.4, 1.05), 44), d_number=near("times", (17, -4.5, 4.2), (29, 7, 8.6), 52), d_floor=near("times", (1.5, -13.5, 5.2), (.6, -1, 0), 50), d_boats=near("division", (-8.6, -25.4, 3.6), (-1.5, -13, -1.2), 50))
SIZE = dict(login_tall=(720, 1560), door_phone=(1560, 720), phone=(1560, 720), pagephone=(1560, 720))
MARK = dict(geometry=("geometry", 0, 15, 26), fractions=("fractions", 4, 14, 24), tower=("times", 0, 15, 32), division=("division", 0, 20, 24), dna=("dna", 0, 5, 27), words=("words", 0, 16, 16), globe=("earth", 2, 6, 34), next=("next", 0, 2, 20), me=("square", 0, -13, 5))
def NAME(v): return "shots/" + (v + "-wide" if v[0] == "n" else v.replace("_", "-")) if v.startswith(("n_", "login", "door", "d_")) else "shots/" + dict(page="map-wide", pagephone="map-phone", wide="n_map-wide").get(v, v.replace("c", "way-") if v[1:].isdigit() else "city-" + v)
if __name__ == "__main__":
    q, spp, L = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split(","); K.reset(); K.FOG.update(density=.00030, start=380); build("bare" not in sys.argv); any(v.startswith(("n_", "login", "door", "d_")) for v in L) and folk()
    for v in L:
        if v.startswith("door") and not any(o.get("door") for o in bpy.data.objects): n0 = set(bpy.data.objects); W.T[0] = HOME["fractions"]; W.HM.hero("stand", W.at(-5.6, -21.5, .1), math.pi * 1.06, 1.1); W.T[0] = (0, 0, 0, 0); [o.__setitem__("door", 1) for o in set(bpy.data.objects) - n0]
        w, h = SIZE.get(v, (1920, 1200)); K.size(w, h, q); W.cam(None, SHOT[v]); bpy.context.view_layer.update(); json.dump({k: K.mark((HOME[p[0]][0] + p[1], HOME[p[0]][1] + p[2], HOME[p[0]][2] + p[3])) for k, p in MARK.items()}, open(f"{NAME(v)}.json", "w")); W.light_(0, 34, off=205, s=5.2, clouds=.55, st=.14, warm="#ffcf9c"); t = time.time(); spp and K.shoot(f"{NAME(v)}.png", spp); print(v, round(time.time() - t, 1), flush=True)
        if "ink" in sys.argv: K.size(w, h, min(.9, q * 1.34)); lines.passes(NAME(v), 5)
