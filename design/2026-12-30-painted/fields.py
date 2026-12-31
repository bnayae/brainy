"""python fields.py QUALITY SPP OUT [grown]   The fields beside the city, for the game of areas: only the plain blocks that its two drawings are made on. The beds are squares of one metre on the same 14 by 9 as the stage. With "grown": after a success."""
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model", HERE + "/../2026-12-30-city"]; os.chdir(CITY)
import bpy, kit as K, world as W, parts as P, square as S
from kit import *
Q, TAU = math.pi / 2, math.tau; H = .22
LEFT, RIGHT, ROAD = (0, 1, 6, 4), (7, 1, 7, 5), 10      # a field is column, row, how many across, how many deep; the road is cut along column 10, from the back to the front
def build(grown):
    b = Build("fields"); r = random.Random(3); Wd = wood("#8a6238", "#c49a62", .2); So = [plain("#6b4a33", .95), plain("#76533a", .95)]; Wet = plain("#4a3122", .7); Gr = plain("#7fa848", .95); Mt = metal("#4a5058", .4, .2)
    b.box(Gr, (0, 150, -.06), (420, 400, .1)); b.box(tiles("#cfc4ae", "#bfb39c", .9, .9), (0, -7.2, -.04), (60, 13.2, .1), skip="b")
    X = lambda c: c - 7
    def sprout(x, y, z): [K.one_leaf(b, leaf("#4f8f35", "#9ccc52"), (x + r.gauss(0, .05), y + r.gauss(0, .05), z + .06), .07, r) for _ in range(5)]
    def sunflower(x, y, z, h): b.cyl(plain("#5f9a3a", .6), (x, y, z), (x, y, z + h), .022, n=5); [K.one_leaf(b, leaf("#3f8430", "#7fbf45"), (x + r.gauss(0, .10), y + r.gauss(0, .10), z + h * (.25 + r.random() * .55)), .15, r) for _ in range(6)]; b.cyl(plain("#ffc21f", .5), (x, y - .02, z + h), (x, y - .07, z + h + .03), .17, n=14); b.cyl(plain("#5a3418", .8), (x, y - .07, z + h + .03), (x, y - .10, z + h + .045), .085, n=12)
    def wheat(x, y, z, h): dx, dy = r.gauss(0, .04), r.gauss(0, .04); b.cyl(plain("#d9b54a", .7), (x, y, z), (x + dx, y + dy, z + h), .010, n=4); b.cyl(plain("#f0c95a", .6), (x + dx, y + dy, z + h), (x + dx * 1.6, y + dy * 1.6, z + h + .20), .030, .012, n=6)
    def field(F, kind, cut=None, diag=False):
        c0, r0, w, d = F
        b.box(plain("#a98a62", .95), (X(c0) + w / 2, r0 + d / 2, .03), (w + .24, d + .24, .08))
        for c in range(w):
            for k in range(d):
                x, y = X(c0 + c), r0 + k
                if cut == c0 + c: b.box(plain("#c2a071", .95), (x + .5, y + .5, .09), (1.0, 1.0, .06)); continue
                b.box(Wet if grown else So[(c + k) % 2], (x + .5, y + .5, H / 2 + .04), (.90, .90, H))
                for i in range(3): b.cyl(Wet if grown else So[(c + k + 1) % 2], (x + .08, y + .22 + i * .28, H + .02), (x + .92, y + .22 + i * .28, H + .02), .07, n=8)
                n = {"sun": 9, "wheat": 64}[kind] if grown else 9
                for i in range(n):
                    px, py = (x + .2 + (i % 3) * .3, y + .22 + (i // 3) * .28) if n == 9 else (x + .07 + r.random() * .86, y + .07 + r.random() * .86); up = (px - X(c0)) / w - (py - r0) / d
                    if diag and abs(up) < .035: continue
                    if grown and (not diag or up > 0): (sunflower if kind == "sun" else wheat)(px, py, H, (.62 if kind == "sun" else .55) + r.random() * .22)
                    else: sprout(px, py, H)
    field(LEFT, "sun", diag=True); field(RIGHT, "wheat", cut=ROAD)
    if not grown: b.box(plain("#7a5a3c", .95), (X(ROAD) + .5, 1.4, .12), (.96, .8, .10)); [sprout(X(ROAD) + .2 + (i % 4) * .2, 1.2 + (i // 4) * .25, .16) for i in range(12)]
    c0, r0, w, d = LEFT; n = 7      # the trees that cut the rectangle into two triangles, corner to corner
    for i in range(n): t = (i + .5) / n; x, y = X(c0) + w * t, r0 + d * t; b.cyl(Wd, (x, y, .2), (x, y, .72), .045, n=7); [K.one_leaf(b, leaf("#2f6f2c", "#74b542"), (x + v[0] * .30, y + v[1] * .30, 1.08 + v[2] * .46), .13, r) for v in [(r.gauss(0, .5), r.gauss(0, .5), r.gauss(0, .5)) for _ in range(150)]]
    from shapely import affinity
    def post(x, y, s, a=0):      # how long a side is, on a small wooden sign
        with b.push(x, y, 0, a): b.box(Wd, (0, 0, .15), (.09, .07, .30)); b.box(Wd, (0, -.04, .50), (.74, .07, .54)); P.solid(b, plain("#fff6e0", .5), affinity.translate(P.glyphs(s, .42), 0, .5), -.10, -.07)
    post(X(3), .62, "6"); post(X(-.75), 3.7, "4"); post(X(10.5), .62, "7"); post(X(15.25), 3.2, "5")
    # the tractor: electric, quiet, ours. It cuts a road as wide as one bed
    tx, ty, ta = (8.5, 7.0, -2.3) if grown else (X(ROAD) + .5, 2.95, -Q)
    with b.push(tx, ty, .10, ta):
        C = plain("#e8532f", .3, coat=.8); D = plain("#22262e", .7); Gl = plain("#8fd4e6", .1, coat=1); L = plain("#f4efe2", .4)
        for s in (-1, 1):
            b.cyl(D, (-.55, s * .30, .52), (-.55, s * .50, .52), .52, n=26); b.cyl(L, (-.55, s * .50, .52), (-.55, s * .52, .52), .27, n=20); b.cyl(D, (.72, s * .32, .32), (.72, s * .47, .32), .32, n=22); b.cyl(L, (.72, s * .47, .32), (.72, s * .49, .32), .16, n=16)
        b.box(C, (.35, 0, .78), (1.25, .56, .46)); b.box(L, (.98, 0, .80), (.04, .44, .30)); b.box(C, (-.52, 0, .74), (.80, .60, .36)); b.box(Gl, (-.48, 0, 1.32), (.78, .62, .74)); [b.box(D, (-.48 + a * .38, e * .30, 1.32), (.05, .05, .76)) for a in (-1, 1) for e in (-1, 1)]; b.box(C, (-.48, 0, 1.73), (.96, .78, .10)); [b.cyl(plain("#fff4c8", .4, em=5), (.99, e * .17, .92), (1.02, e * .17, .92), .06, n=12) for e in (-1, 1)]
        b.box(D, (1.22, 0, .18), (.36, .94, .16)); b.cyl(C, (1.30, -.46, .26), (1.30, .46, .26), .15, n=16)
    # water: a channel behind the beds, a pump, and the pipes that lead to them
    b.box(concrete("#cfc6b4"), (0, 8.1, .12), (15.6, 1.3, .24)); b.box(plain("#3fa9cf", .08, coat=1), (0, 8.1, .25), (15.2, .9, .02)); b.cyl(plain("#2f7f9a", .3, coat=.6), (.5 - 7 + 6, 7.2, 0), (-.5, 7.2, 1.1), .16, n=14); b.pipe(plain("#2f7f9a", .3, coat=.6), [(-.5, 7.2, 1.0), (-.5, 6.9, 1.15), (-.5, 6.6, 1.0)], .09, n=10); S.ring(b, plain("#e8532f", .3, coat=.6), (-.5, 7.2), .20, .30, 1.12, 1.17, 24)
    for x, F in ((-.5, 0),): b.pipe(Mt, [(x, 6.9, .10), (x, .9, .10)], .05, n=8)
    if grown:      # water in the air
        for F in (LEFT, RIGHT):
            for i in range(130): x, y = X(F[0]) + r.random() * F[2], F[1] + r.random() * F[3]; P.bead(b, plain("#d8f4ff", .05, em=.8, coat=1), (x, y, 1.0 + r.random() * 1.5), .02 + r.random() * .025, 7, 5)
        for i, c in enumerate(("#ff5a4a", "#ffa52f", "#ffe04a", "#5fcf5a", "#3fa9ff", "#8a5fe0")): b.pipe(plain(c, .6, em=.5), [(math.cos(t) * (30 - i * .6) + 6, 60, math.sin(t) * (21 - i * .6) - .5) for t in [math.pi * k / 40 for k in range(41)]], .30, n=6)
    # round about: a fence, a barn whose front is a rectangle and a triangle, bales in a pile of 1, 2, 3
    for s in (-1, 1):
        for i in range(8): b.box(Wd, (s * 9.6, -.2 + i * 1.35, .5), (.12, .12, 1.0))
        for z in (.45, .82): b.box(Wd, (s * 9.6, 4.5, z), (.06, 9.6, .10))
    Rd = [plain("#b8402f", .7), plain("#c94c38", .7)]; Wh = plain("#f4efe2", .6); bx, by = -14.5, 13.5
    for i in range(16): b.box(Rd[i % 2], (bx - 3.75 + i * .5, by, 2.0), (.49, .2, 4.0))
    b.prism(Rd[0], [(-4.0, 4.0), (4.0, 4.0), (0, 7.2)], -.1, .1) if False else b.face(Rd[1], [(bx - 4, by - .1, 4), (bx + 4, by - .1, 4), (bx, by - .1, 7.2)], group="flat"); b.box(Rd[0], (bx, by + 4, 2), (7.9, 8, 4))
    for s in (-1, 1): b.face(plain("#4a5460", .5), [(bx + s * 4.5, by - .6, 3.6), (bx, by - .6, 7.3), (bx, by + 8.4, 7.3), (bx + s * 4.5, by + 8.4, 3.6)][::s], group="flat"); b.box(Wh, (bx + s * 2.1, by - .56, 5.55), (5.4, .08, .22), (0, s * .688, 0))
    b.box(Wh, (bx, by - .14, 1.6), (3.3, .1, 3.2)); b.box(Rd[0], (bx, by - .18, 1.55), (2.9, .1, 2.9)); [b.box(Wh, (bx, by - .25, 1.55), (4.0, .06, .16), (0, s * .78, 0)) for s in (-1, 1)]; b.cyl(Wh, (bx, by - .12, 5.3), (bx, by - .2, 5.3), .6, n=28); b.cyl(plain("#2b4a58", .2), (bx, by - .2, 5.3), (bx, by - .24, 5.3), .46, n=28)
    Hay = plain("#dcb458", .9); hx, hy = 12.2, 7.4
    for k in range(3):
        for i in range(3 - k): x = hx + (i - (2 - k) / 2) * 1.5; z = .75 + k * 1.3; b.cyl(Hay, (x, hy, z), (x, hy + 1.3, z), .75, n=30); [b.pipe(plain("#b8903e", .9), [(x + math.cos(t) * q, hy - .01, z + math.sin(t) * q) for t in [TAU * j / 20 for j in range(21)]], .02, n=4) for q in (.22, .42, .6)]
    for x, y, h in ((13, 34, 10), (23, 42, 12), (-3, 46, 11)):      # wind machines: three blades, a third of a turn apart
        b.cyl(Wh, (x, y, 0), (x, y, h), .35, .18, n=14); b.cyl(Wh, (x, y - .7, h), (x, y + .5, h), .32, n=14)
        for k in range(3): a = k * TAU / 3 + x; b.cyl(Wh, (x, y - .6, h), (x + math.cos(a) * 4, y - .6, h + math.sin(a) * 4), .26, .05, n=8)
    L_ = plain("#f4f2ea", .6); [(S.ring(b, L_, (x, -2.0), 1.0, 1.1, .0, .02, 48), b.face(paint(c, .1), [(x + math.cos(TAU * i / 40), -2.0 + math.sin(TAU * i / 40), .012) for i in range(40)], group="pic")) for x, c in ((-4.6, "#5b35a0"), (0, "#e8533a"), (4.6, "#1fa3ab"))]
    b.done(.01, 1)
    for i in range(30): a = r.random(); P.place(("tree-1", "tree-2")[i % 2], -56 + i * 4 + r.random() * 2, 42 + r.random() * 12, 0, i, .8 + a * .4)
    for i, (x, y) in enumerate(((-12.4, 1.0), (13.4, 1.6), (-17, 6), (18.5, 9))): P.place(("tree-1", "tree-2")[i % 2], x, y, 0, i * 1.7, .72)
    for n, x, y, a in (("tower-glass-1", -52, 190, 0), ("tower-stone", -22, 205, 0), ("tower-twist", 12, 195, 0), ("tower-glass-2", 44, 210, 0), ("tower-stone", 78, 190, 0), ("tower-glass-1", 100, 215, 0), ("tower-glass-2", -90, 200, 0)): P.place(n, x, y, 0, a)
    for i in range(14): P.place(("count-house-24", "count-house-28", "count-house-20", "count-house-18")[i % 4], -104 + i * 16, 150 + 9 * (i % 3), 0, 0)

if __name__ == "__main__":
    q, spp, out = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; K.reset(); K.FOG.update(density=.0022, start=30); W.T[0] = (0, 0, 0, 0); build(len(sys.argv) > 4); K.size(1920, 1080, q); K.camera((0, -8.6, 7.6), (0, 8.6, 0), 60); W.light_(34, 32, off=215, s=2.6, clouds=.5, st=.45, warm="#fff0d8"); K.shoot(out, spp)
