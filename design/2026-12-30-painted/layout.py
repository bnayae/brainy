"""python layout.py AREA QUALITY SPP VIEW,...   An area out of its plain blocks, tight enough to stand in: what its drawing is made on. What stands where comes from areas.py, and only the ground is written here."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model", HERE + "/../2026-12-30-city"]; os.chdir(CITY)
import random, bpy, kit as K, world as W, parts as P, square as S
from kit import *
Q, PI, TAU = math.pi / 2, math.pi, math.tau
from areas import AREAS, lat, VEIN, POOLS, BLOOM, CANAL, WATER, CUT, FALLS, SEA, BEHIND, PHC                   # what stands where: the page takes the same numbers
AREA = sys.argv[1]; KIND = AREA.split("-")[0]; THINGS = [(n, *q) for n, _, L in AREAS[AREA]["parts"] for q in L if not n.startswith("deck") and n != "quay"] + ([(f"back-{k}", *q) for k, *q in BEHIND] if AREA == "countries" else [])
# the floor: warm stone, and here and there a stone that is cut into equal parts with one part in colour. The page does the same sum (view/world.js), so the same stones are cut
CELL, SHARE, SEED, INLAY = CUT["cell"], CUT["share"], CUT["seed"], CUT["colours"]
fr = lambda v: v - math.floor(v)
def rnd(x, y): x, y = fr(x * .1031), fr(y * .1030); d = x * (y + 33.33) + y * (x + 33.33); x += d; y += d; return fr((x + y) * x * 7.)
def parts_of(kind):
    """The equal parts of a square from 0 to 1, for one way to cut it. The first is the one in colour."""
    c = (.5, .5); R = [(0, 0), (.5, 0), (1, 0), (1, .5), (1, 1), (.5, 1), (0, 1), (0, .5)]
    if kind == 0: return [[(0, 0), (1, 0), (1, 1)], [(0, 0), (1, 1), (0, 1)]]
    if kind == 1: return [[(i / 3, 0), ((i + 1) / 3, 0), ((i + 1) / 3, 1), (i / 3, 1)] for i in range(3)]
    if kind == 2: return [[(i / 2, j / 2), ((i + 1) / 2, j / 2), ((i + 1) / 2, (j + 1) / 2), (i / 2, (j + 1) / 2)] for i, j in ((0, 0), (1, 0), (1, 1), (0, 1))]
    if kind == 3: return [[c, R[i], R[i + 2] if i < 6 else R[0]] for i in (0, 2, 4, 6)]
    return [[c, R[i], R[(i + 1) % 8]] for i in range(8)]
def fractions(b):
    T = tiles("#d39a72", "#c98a62", 1.2, 1.2); K2 = concrete("#d8cbb6"); x0, x1, y0 = CANAL
    for a, c in ((-60, x0), (x1, 60)): b.slab(T, [(a, -60), (c, -60), (c, 170), (a, 170)], -3, 0, group="flat")
    b.slab(T, [(x0, -60), (x1, -60), (x1, y0), (x0, y0)], -3, 0, group="flat")
    for x, s in ((x0, -1), (x1, 1)): b.box(K2, (x + s * .1, 75, .08), (.7, 192, .28)); b.box(brick("#b08a68", "#96704f", "#cdbda4"), (x + s * .2, 75, -1.4), (.5, 192, 2.8))
    b.box(K2, (0, y0 - .1, .08), (8.6, .7, .28)); b.box(shallow("#2f9aa0"), (0, 75, WATER - .1), (8, 192, .1), group="flat"); J = plain("#7a5038", .9)
    for i in range(-12, 13):
        for j in range(-10, 14):
            if rnd(i + SEED[0], j + SEED[1]) > SHARE or abs((i + .5) * CELL) < 5.8: continue
            x, y = i * CELL, j * CELL; kind = int(rnd(i + SEED[0] + 7, j + SEED[1] + 3) * 5); col = INLAY[int(rnd(i + SEED[0] + 19, j + SEED[1] + 11) * 5)]
            for k, G in enumerate(parts_of(kind)):
                m = [sum(p[e] for p in G) / len(G) for e in (0, 1)]; b.slab(paint(col, .15) if k == 0 else tiles("#ead9bd", "#e2cfb0", 2.4, 2.4), [(x + (m[0] + (u - m[0]) * .955) * CELL, y + (m[1] + (v - m[1]) * .955) * CELL) for u, v in G], -.02, .006 + .001 * (k == 0), group="flat")
def harbour(b):
    T = tiles("#8b9096", "#747a82", 1.3, .65, .5); K2 = concrete("#b9b1a4"); X = [-60] + [x + s * 3.5 for x in FALLS for s in (-1, 1)] + [60]; M = steel("#6d747a"); y0 = -11
    b.slab(T, [(-60, -60), (60, -60), (60, y0), (-60, y0)], -3, 0, group="flat"); [b.slab(T, [(X[i], y0), (X[i + 1], y0), (X[i + 1], 60), (X[i], 60)], -3, 0, group="flat") for i in range(0, 8, 2)]
    for x in FALLS:
        b.box(shallow("#2b7f86"), (x, 8, SEA - .1), (7, 38, .1), group="flat"); b.box(K2, (x, y0 - .1, .08), (7.6, .7, .28))
        for s in (-1, 1): b.box(K2, (x + s * 3.6, 7.5, .08), (.7, 37, .28)); b.box(brick("#8f8676", "#736b5e", "#bdb4a4"), (x + s * 3.7, 7.5, -1.4), (.5, 37, 2.8))
        c = lambda y, x=x: x * (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (y + 21) / 7)))      # one track that parts into three
        for s in (-.5, .5): b.pipe(M, [(c(y) + s, y, .0) for y in [-30 + .5 * i for i in range(38)]], .04, n=5)
def biology(b):
    b.box(plain("#3f7a34", .95), (0, 30, -.08), (160, 200, .1)); St = tiles("#cfc8b2", "#aba892", .5, .4); L = plain("#6fffc8", .4, em=2.0)
    for x0, z0, x1, z1, w in VEIN:
        F_ = lambda t: Vector((x0 + (x1 - x0) * t, -(z0 + (z1 - z0) * t) - (0 if x0 == x1 else .78 * math.sin(PI * t)), 0)); n = 24; A = []; B = []
        for i in range(n + 1): t = i / n; d = (F_(min(1, t + .01)) - F_(max(0, t - .01))).normalized(); q = Vector((-d.y, d.x, 0)); r = w * (1 - (.35 * t if x0 != x1 else 0)); p = F_(t); A.append(p + q * r); B.append(p - q * r)
        k = .002 * (1 if x0 == x1 else 2); [b.face(St, [(*A[i][:2], k), (*A[i + 1][:2], k), (*B[i + 1][:2], k), (*B[i][:2], k)][::-1], group="flat") for i in range(n)]
        for E_ in (A, B): b.pipe(L, [(*p[:2], .0) for p in E_[2:]], .03, n=5)
    P.disc(b, St, (0, .6), 5.4, 48, .006)
    for x, y, r in POOLS: P.disc(b, shallow("#1f8f96"), (x, y), r, 40, .012); P.ring(b, concrete("#aba892"), (x, y), r, r + .5, -.05, .10, 40)
def languages(b):
    b.box(tiles("#c9b08a", "#a98d6a", .5, .4, .5), (0, 0, -.05), (120, 140, .1), skip="b")
def countries(b):
    C = ("#5a4a28", "#e3bd7c", "#6fa548", "#dfe8ee", "#c6e6f0"); [b.box(plain(c, .95), (0, y, -.05), (80, h, .1)) for c, y, h in ((C[0], -40, 50), (C[1], -10, 10), (C[2], 0, 10), (C[3], 10, 10), (C[4], 40, 50))]; b.box(tiles("#d8cfbc", "#c4b9a2", 1.25, .62, .5), (0, 0, -.04), (3.1, 90, .1), group="flat"); G = P.BRASS(); b.box(G, (0, 0, .012), (.10, 42, .012)); [b.box(G, (0, lat(e), .012), (27, .10, .012)) for e in (0, 23.44, 66.56)]
def chemistry(b):
    """Dark six-sided stones, wet, with one thin line of light in the stones of the way: from sour to its opposite."""
    F = AREAS[AREA]["floor"]; side = F["side"]; trail = F["trail"]; h = side * math.sqrt(3); G = [plain(c, .22, coat=.6) for c in ("#3a3644", "#322f3d", "#433e4c", "#2c2a38")]; r = random.Random(4)
    b.box(plain("#15131c", .6), (0, 0, -.08), (160, 170, .1), skip="b")
    for i in range(-24, 25):
        for j in range(-32, 33): x, y = i * side * 1.5, (j + .5 * (i % 2)) * h; b.slab(r.choice(G), [(x + math.cos(k * PI / 3) * side * .97, y + math.sin(k * PI / 3) * side * .97) for k in range(6)], -.05, 0, group="flat")
    for k, (p, q) in enumerate(zip(trail, trail[1:])):
        for t in range(4): u, v = (t + .06) / 4, (t + .94) / 4; b.pipe(plain(PHC[k], .4, em=5), [(p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w, .01) for w in (u, v)], .05, n=5)
def stand_ins(b):
    """What is made of glass, plainly: the page draws it better."""
    from labs import GLASS_AT
    for n, _, L in AREAS[AREA]["parts"]:
        for x, y, z, t, k in L:
            for kind, gx, gy, gz, r, H, c, f in GLASS_AT.get(n, ()):
                with b.push(x, y, z, t):
                    with b.push(gx, gy, gz):
                        P_ = dict(tube=[(.1, 0), (r * .8, .3), (r, .8), (r, H)], jar=[(r, 0), (r, H * .8), (r * .5, H)], beaker=[(r, 0), (r, H), (r * 1.06, H + .1)], cone=[(r, 0), (r, .2), (r * .28, H * .75), (r * .28, H)], flask=[(r * .55, .35), (r * .9, 1.4), (r, 2.7), (r * .8, 4.2), (r * .27, 5.2), (r * .27, H)])[kind]; P.lathe(b, plain("#b8cfe6", .08, coat=1), P_, 24)
                        if f: P.lathe(b, plain(c, .2, em=2.2), [(q * 1.02, w) for q, w in P_ if w < f * H] + [(r * 1.02 if kind != "cone" else r * .6, f * H)], 24)
def build():
    b = Build("q"); globals()[KIND](b); KIND == "chemistry" and stand_ins(b); b.done(.02, 1); [P.place(*t) for t in THINGS]
    if AREA == "languages": P.place("ladders", 0, -9.6, .03)
    if AREA == "fractions": [P.place(f"tree-blossom-{i % 2 + 1}", x, y, 0, i * 1.7, s) for i, (x, y, s) in enumerate(BLOOM)]
    else: [P.place(*{"palm": ("palm",), "fir": ("fir",), "banana1": ("banana",), "banana2": ("banana",), "fern1": ("fern",), "fern2": ("fern",)}.get(k, (("tree-1", "tree-2")[i % 2],)), x, -z, 0, i * 1.7, h / {"palm": 7.2, "fir": 7.6, "bana": 4.4, "fern": 1.25}.get(k[:4], 7.4)) for i, (k, x, z, h, *_) in enumerate(AREAS[AREA]["cards"]) if k != "bush"]
    if AREA == "harbour": [P.place("falls-water", x, 26, 0) for x in FALLS]
    for i, (x, z, w, H, *_) in enumerate(q for q in AREAS[AREA]["towers"] if q[1] < 0): S.tower("tw", x, -z, 0, w, 14, H, seed=i + 4).done(0)
SHOT = dict(fractions=dict(drawing=dict(at=(6.6, -18.6, 2.2), to=(.4, 8, 6.4), fov=68, size=(1920, 1080)), high=dict(at=(4, -52, 44), to=(0, 6, 0), fov=54, size=(1920, 1080)), left=dict(at=(-9, -17, 2.0), to=(-4, 8, 6.0), fov=70, size=(1920, 1080)), right=dict(at=(9, -17.5, 2.0), to=(14, 8, 7.4), fov=70, size=(1920, 1080)), bridge=dict(at=(2.0, -14, 2.0), to=(0, -5, 1.6), fov=52, size=(1920, 1080))),
    harbour=dict(drawing=dict(at=(4.6, -17.0, 2.7), to=(2.6, 8, 6.2), fov=70, size=(1920, 1080)), high=dict(at=(2, -52, 40), to=(0, 6, 0), fov=54, size=(1920, 1080)), left=dict(at=(2, -22, 2.0), to=(-16, 4, 4.0), fov=62, size=(1920, 1080))),
    countries=dict(drawing=dict(at=(2.0, -26.2, 2.7), to=(-.1, 8, 5.2), fov=70, size=(1920, 1080)), high=dict(at=(2, -52, 40), to=(0, 6, 0), fov=54, size=(1920, 1080))),
    languages=dict(drawing=dict(at=(2.2, -21.6, 2.4), to=(-.2, 8, 5.6), fov=68, size=(1920, 1080)), high=dict(at=(2, -52, 40), to=(0, 6, 0), fov=54, size=(1920, 1080))),
    chemistry=dict(drawing=dict(at=(2.6, -24.6, 2.8), to=(-.1, 8, 5.9), fov=66, size=(1920, 1080)), high=dict(at=(2, -52, 40), to=(0, 6, 0), fov=54, size=(1920, 1080)), left=dict(at=(4, -8, 2.2), to=(-12, 8, 3.6), fov=62, size=(1920, 1080)), right=dict(at=(-4, -10, 2.2), to=(13, 4, 4.4), fov=62, size=(1920, 1080))),
    biology=dict(drawing=dict(at=(3.4, -21.0, 2.5), to=(-.4, 8, 7.2), fov=68, size=(1920, 1080)), high=dict(at=(2, -52, 40), to=(0, 6, 0), fov=54, size=(1920, 1080))))[KIND]
SUN = dict(chemistry=dict(el=4, off=20, s=1.0, clouds=.8, st=.12, warm="#ff9a7a"), fractions=dict(el=24, off=140, s=4.8, clouds=.5, st=.17, warm="#ffd9b0"), harbour=dict(el=38, off=222, s=3.6, clouds=1.6, st=.26, warm="#fff0d8"), biology=dict(el=30, off=200, s=1.5, clouds=.4, st=.07, warm="#a9c4ff"), countries=dict(el=46, off=222, s=3.6, clouds=.6, st=.22, warm="#fff2de"), languages=dict(el=38, off=128, s=4.4, clouds=.5, st=.18, warm="#ffd090"))[KIND]
SHOT |= {k: dict(at=at, to=to, fov=fov, size=(1920, 1080)) for k, (at, to, fov) in AREAS[AREA].get("layout", {}).items()}
if __name__ == "__main__":
    q, spp, L = float(sys.argv[2]), int(sys.argv[3]), sys.argv[4].split(","); K.reset(); K.FOG.update(density=.0022, start=36); W.T[0] = (0, 0, 0, 0); build(); os.makedirs("shots/paint", exist_ok=True)
    for v in L: s = SHOT[v]; K.size(*s["size"], q); K.camera(s["at"], s["to"], s["fov"]); W.light_(0, SUN["el"], **{k: v for k, v in SUN.items() if k != "el"}); K.shoot(f"shots/paint/{AREA}-{v}.png", spp); print(v)
