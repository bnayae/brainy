"""python square.py QUALITY SPP VIEW,...   The square again, as the middle of a real city: houses all around, a canal on one side, a tram on the other."""
import sys, json, math; sys.path.insert(0, ".")
import kit as K, world as W, lines
from future import *
from world import go, put, who, lamp
from scenes3d import V
OUT = "shots/plaza"; ELEV, OFF = 34, 205
def quay(b):
    """The ground: the square, the canal, the far bank and the two streets that leave it."""
    S = tiles("#a89f93", "#8d857a", .42, .21, .5); K2 = concrete("#b9b1a4"); D = tiles("#6f6a66", "#5d5955", .30, .15, .5)
    b.slab(S, [(-17, -60), (34, -60), (34, 170), (-17, 170)], -3, 0, group="flat"); b.slab(S, [(-60, -60), (-25, -60), (-25, 170), (-60, 170)], -3, 0, group="flat")
    for x in (-17.0, -25.0): b.box(K2, (x, 55, .10), (.7, 230, .32)); b.box(K2, (x + (.1 if x < -20 else -.1), 55, -1.4), (.5, 230, 2.8))
    b.box(shallow("#1f7f86"), (-21, 55, -1.55), (8, 230, .1), group="flat")
    for x in (13.6, 15.05): b.box(steel("#8a8d90"), (x, 55, .012), (.07, 230, .03))                      # tram rails
    b.box(D, (14.3, 55, .004), (3.4, 230, .012)); [b.box(K2, (14.3 + s * 1.75, 55, .01), (.16, 230, .03)) for s in (-1, 1)]
    for R0, R1, a, c in ((7.6, 8.0, "#d8cfc0", "#c9bfae"), (11.4, 12.4, "#5f5a57", "#4c4846"), (12.4, 12.7, "#d8cfc0", "#c9bfae")): ring(b, tiles(a, c, .5, .5), (0, 0), R0, R1, -.05, .012, 96)
    for i in range(24):
        a = TAU * i / 24
        if i % 2 == 0: b.box(tiles("#d8cfc0", "#c9bfae", .5, .5), (math.cos(a) * 9.7, math.sin(a) * 9.7, .004), (3.4, .34, .012), (0, 0, a))
def basin(b):
    """Three dark steps, a still pool, and a band of bronze that turns over once. Water runs off its edge."""
    St = concrete("#6d6963"); Lt = concrete("#c2baac"); Br = metal("#8a5f3a", .34, .5, 1.0)
    for i, (r, h) in enumerate(((7.0, .18), (6.4, .36), (5.8, .54))): ring(b, Lt if i == 2 else St, (0, 0), 4.7, r, 0, h, 96)
    ring(b, St, (0, 0), 4.7, 5.15, 0, .86, 96); disc(b, shallow("#2a7f86"), (0, 0), 4.75, 96, z=.68)
    def f(u, v): t = u * TAU - math.pi / 2; q = (v - .5) * 1.9; k = 3.0 + q * math.cos(u * math.pi); return (math.cos(t) * k * .92, q * math.sin(u * math.pi) * 1.15, math.sin(t) * k * 1.28 + 5.0)
    surf(b, Br, f, 160, 10); e = .10
    for v in (0, 1): b.pipe(Br, [f(i / 160, v) for i in range(161)], .085, n=10)
    surf(b, fall(), lambda u, v: (-1.6 + 3.2 * u, .02 * math.sin(u * 40), 7.75 - .32 * (2 * u - 1) ** 2 - v * 7.0), 60, 8, su=7, sv=3)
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
def mural(b, art, w, h): b.box(plaster("#cdbfa6", .5), (0, .04, h / 2), (w, .1, h)); b.pic(image(art, "", .30), (0, -.02, h / 2), w * .94, h * .94)
def arrows(b, x=-9.4, y=-11.5):
    """A signpost at the edge of the square: the way to three neighbourhoods."""
    b.cyl(metal("#22282c", .4, .2), (x, y, 0), (x, y, 4.1), .06, n=16); b.cyl(metal("#22282c", .4, .2), (x, y, 4.1), (x, y, 4.25), .10, .02, n=16)
    for i, (t, c, a, s) in enumerate((("גאומטריה", "#1f8f96", .12, -1), ("שברים", "#c9472b", -.10, 1), ("חילוק", "#5b3fb0", .22, -1))):
        L = width(t, .34) + .55
        with b.push(x, y, 3.65 - i * .52, a): q = [(.05, -.2), (L, -.2), (L + .24, 0), (L, .2), (.05, .2)]; b.prism(plain(c, .4, coat=.4), [(u * s, v) for u, v in q][::s], -.11, -.06); txt(b, t, (s * (L / 2 + .06), -.12, -.115), .34, plain("#ffffff", .4), .015)
def people():
    """The player, and others on their way."""
    who("walk", -3.6, -15.2, math.pi * .93, sc=1.0)
    for i, (p, x, y, a, h, s, t) in enumerate((("walk", 7.4, -10.4, 2.0, "#c9472b", "#2b2f38", "#3a4660"), ("stand", 8.6, 4.6, -1.2, "#e9e2d2", "#e9e2d2", "#2b2f38"), ("walk", -9.6, 9.5, 2.9, "#3a3f74", "#c9c4b8", "#23262f"), ("walk", 3.2, 24.5, .5, "#6a8f3f", "#2b2f38", "#4a3f38"), ("stand", 17.0, -13.5, 1.9, "#b0567a", "#2b2140", "#23262f"), ("walk", 11.2, 22, 3.0, "#2b2f38", "#d8a23a", "#5a4a3a"))): W.HM.hero(p, (x, y, 0), a, .96 + .02 * (i % 3), hoodie=h, sleeves=s, pants=t, pack=i % 3 == 0, bag="#5a4632", res=.016)
def houses():
    J = [("w1", -29, -34, 1, 15, 12, 5, "loft", dict(awns=[(-4.6, 4.2, ("#efe7d8", "#2c5d63"))])), ("w2", -29, -20.2, 1, 12, 12, 4, "cream", dict(awns=[(-3, 3.4, ("#e8e2d5", "#b5532f")), (3.2, 3.4, ("#e8e2d5", "#b5532f"))])), ("w3", -29, -6.6, 1, 14.6, 12, 6, "white", dict(over=dict(lit=.3))), ("w4", -29, 7.6, 1, 13.2, 12, 5, "teal", dict(awns=[(-3.2, 3.6, ("#efe7d8", "#c98a2a"))])), ("w5", -29, 21.6, 1, 14, 12, 4, "red", {}), ("w6", -29, 36, 1, 14, 12, 6, "pale", {}), ("w7", -29, 51, 1, 15, 12, 5, "cream", {}), ("w8", -29, 67, 1, 16, 12, 7, "loft", {}),
         ("e1", 25, -31, -1, 15, 12, 5, "pale", dict(awns=[(-3.4, 3.8, ("#efe7d8", "#2f6f5e")), (3.4, 3.8, ("#efe7d8", "#2f6f5e"))])), ("e2", 25, -16.4, -1, 13.4, 12, 6, "red", dict(tank=True, awns=[(0, 3.6, ("#e8e2d5", "#d8432e"))])), ("e3", 25, -2.4, -1, 14, 12, 4, "rose", dict(awns=[(-3.6, 3.6, ("#efe7d8", "#29364d")), (3.6, 3.6, ("#efe7d8", "#29364d"))])), ("e4", 25, 12.6, -1, 15.4, 12, 7, "white", dict(over=dict(lit=.32))), ("e5", 25, 28, -1, 14.6, 12, 5, "loft", {}), ("e6", 25, 43, -1, 14.6, 12, 6, "cream", dict(tank=True)), ("e7", 25, 59, -1, 16, 12, 5, "red", {})]
    for i, (n, x, y, s, w, d, f, st, k) in enumerate(J): b, H = building(n, x, y, s * math.pi / 2, w, d, f, st, seed=i + 3, **k); b.done(.012)
def build():
    b = Build("q"); quay(b); b.done(.02, 1); go("ft", basin, 0, 0, bev=.03); houses()
    go("prow", prow, -1.4, 39, 0, 0); go("tm", tram, 14.32, 17, 0, 0); go("br", stone_bridge, 0, 13.5, 0, 0); go("br", stone_bridge, 0, 46, 0, 0)
    go("cf", cafe, 19.3, -22, 0, math.pi / 2, 4, "#e3d8c4", 2); go("cf", cafe, 19.4, -4.5, 0, math.pi / 2, 3, "#b9523a", 5); go("cf", cafe, -4.8, 28.6, 0, 0, 3, "#2f6f73", 7)
    for i, (x, y, a, c) in enumerate(((-21.2, -17, math.pi / 2, "#7a3a22"), (-22.4, 1, math.pi / 2, "#1f6f78"), (-19.6, 24, math.pi / 2, "#c98a2a"))): go("sk", skiff, x, y, -1.45, a, c, sc=1.0)
    TR = [prototype(tree, seed=1, n=15000, h=7.4), prototype(tree, seed=4, n=15000, h=6.8, col=("#3f6a1e", "#9fb03c"))]
    for i, (x, y, s) in enumerate(((-13.6, -23, 1.0), (-13.8, -8.5, .95), (-13.6, 6.5, 1.05), (-13.7, 20.5, 1.0), (-13.6, 35, 1.0), (10.2, 21, .95), (10.3, 33.5, 1.0), (18.2, 18, .9), (18.4, 34, .95), (10.4, -21, .9))): put(TR[i % 2], x, y, 0, i * 1.7, s); go("gr", grate, x, y, bev=0)
    for x, y, a in ((-11, -15, 0), (-11, 13, 0), (9.6, 11, math.pi), (9.6, -12, math.pi), (-11, 28, 0)): go("lp", lamp_post, x, y, 0, a + math.pi / 2, bev=.006)
    for x, y, a in ((-11.4, -3, math.pi / 2), (-11.4, 1.6, math.pi / 2), (10, 3, -math.pi / 2), (-11.4, -18.6, math.pi / 2)): go("bn", bench, x, y, 0, a)
    for x, y in ((-12, -12.6), (9.2, -8.6), (9.4, 16)): go("bi", bin_, x, y)
    for i in range(9): go("bo", bollard, 12.0, -30 + i * 5.6, bev=.004)
    for i, (x, y, a, c) in enumerate(((-11.7, 8.4, .3, "#17c3b2"), (-11.9, 9.2, .4, "#ffc21f"), (9.7, 13.2, -.5, "#ff6a3c"))): go("sc", scooter, x, y, 0, a, c, bev=.004)
    for i in range(4): go("pl", planter, 22.6, -26 + i * 13.6, 0, math.pi / 2, 2.2, .7, i)
    b = Build("st"); strings(b, (24.9, -9.4, 6.4), (10.1, -12, 5.6), 12, .8); strings(b, (24.9, 5, 6.4), (10.1, 11, 5.6), 12, .8); strings(b, (-28.9, -1, 6.6), (-11, -15, 5.6), 14, .9); strings(b, (-28.9, 14, 6.6), (-11, 13, 5.6), 12, .8)
    for y in (-20, 6, 32): b.pipe(plain("#1b1b1b", .5), [(9.6, y, 6.2), (24.9, y, 6.6)], .012, n=4)
    b.pipe(plain("#1b1b1b", .5), [(14.32, -60, 5.4), (14.32, 120, 5.4)], .012, n=4); b.done(0)
    b = Build("mu"); 
    with b.push(-28.86, -26.7, 5.0, math.pi / 2): pass
    b.done(0)
    # the neighbourhoods go on from the ends of the streets
    go("tw", twist, -20.5, 108, 0, 0, 4, 9, 60, 1.75); go("py", pyramid, -13, 84, 0, .12, 15, 13); go("mo", mobius, -46, 128, 4, .1, 15, 7)
    go("sh", split_house, 9.6, 78, 0, -.06, 2.6, .07, 1); go("cl", clock_tower, 21.5, 88, 0, -.05, 6, 26)
    for i, (x, y, w, H) in enumerate(((-66, 120, 18, 62), (48, 118, 20, 74), (70, 90, 18, 52), (-52, 88, 16, 44), (30, 150, 22, 88), (4, 175, 20, 66))): tower("tw", x, y, 0, w, 14, H, seed=i + 4).done(0)
    b = Build("sg"); arrows(b); b.done(.01)
    people()
SHOT = dict(wide=V((-6.4, -29, 3.4), (.4, 20, 7.6), 58), phone=V((-6.4, -29, 3.4), (.4, 20, 6.4), 47), tall=V((-5.0, -29, 3.4), (.6, 20, 9.5), 74), high=V((4, -48, 26), (-1, 14, 3), 52))
SIZE = dict(phone=(1560, 720), tall=(720, 1560), wide=(1920, 1200), high=(1920, 1200))
if __name__ == "__main__":
    q, spp, L = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split(","); ink = "ink" in sys.argv; K.reset(); K.FOG.update(density=.0016, start=60); build(); W.T[0] = (0, 0, 0, 0)
    for v in L:
        w, h = SIZE[v]; K.size(w, h, q); a = W.cam(None, SHOT[v]); W.light_(0, ELEV, off=OFF, s=5.4, clouds=.6, st=.14, warm="#ffc48a"); K.shoot(f"{OUT}-{v}.png", spp)
        if ink: K.size(w, h, min(.9, q * 1.34)); lines.passes(f"{OUT}-{v}", 5)
