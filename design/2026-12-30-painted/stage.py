"""python stage.py QUALITY SPP OUT   A rock stage in the city, for the game of areas: only the plain blocks that its drawing is made on. The floor is squares of one metre, 14 across and 9 deep, and every one can be lit."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model", HERE + "/../2026-12-30-city"]; os.chdir(CITY)
import bpy, kit as K, world as W, parts as P, square as S
from kit import *
Q, TAU = math.pi / 2, math.tau; H, N, D = 1.1, 14, 9
LIT = {**{(c, r): "a" for c in range(2, 6) for r in range(1, 4)}, **{(c, 5): "b" for c in range(8, 12)}, **{(11, r): "b" for r in range(1, 5)}}      # a rectangle of 4 by 3, and a shape like the letter resh
def build():
    b = Build("stage"); Bk = plain("#1b1e28", .5); Mt = metal("#3a3f4c", .35, .1); G = [plain("#2c334c", .25, coat=.8), plain("#3b4465", .25, coat=.8)]; on = {"a": plain("#ffc531", .4, em=2.2), "b": plain("#22c4d6", .4, em=2.0)}
    b.box(tiles("#8f8a92", "#7f7a84", .9, .9), (0, -10, -.05), (90, 90, .1), skip="b"); b.box(Bk, (0, D / 2, H / 2 - .03), (N + .5, D + .5, H - .06))
    for c in range(N):
        for r in range(D): k = LIT.get((c, r)); b.box(on[k] if k else G[(c + r) % 2], (c - N / 2 + .5, r + .5, H - .02), (.92, .92, .08))
    b.box(plain("#ff4f7b", .4, em=2.0), (0, -.27, H - .12), (N + .5, .04, .07))
    for i in range(4): b.box(Mt, (0, -.55 - i * .36, H - .25 - i * .27 - .1), (4.2, .38, .12))
    X, Y0, Y1, Z = N / 2 + .7, -.1, D + .6, 7.6      # the trusses: four posts, beams between them
    def truss(p, q, w=.36):
        p, q = Vector(p), Vector(q); d = (q - p).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); v = d.cross(u); L = (q - p).length; n = max(2, int(L / .6)); C = [(u * a + v * e) * w / 2 for a, e in ((1, 1), (1, -1), (-1, -1), (-1, 1))]
        for c in C: b.cyl(Mt, p + c, q + c, .035, n=6)
        for i in range(n):
            for k in range(4): b.cyl(Mt, p + d * (L * i / n) + C[k], p + d * (L * (i + 1) / n) + C[(k + 1) % 4], .018, n=5)
    for x in (-X, X): truss((x, Y0, 0), (x, Y0, Z)); truss((x, Y1, 0), (x, Y1, Z)); truss((x, Y0, Z), (x, Y1, Z))
    truss((-X, Y0, Z), (X, Y0, Z)); truss((-X, Y1, Z), (X, Y1, Z)); truss((-X, 4.6, Z), (X, 4.6, Z))
    def lamp(x, y, tx, ty, col):      # a real projector: a yoke, a body and a lens, turned to what it lights
        p = Vector((x, y, Z - .62)); d = (Vector((tx, ty, H)) - p).normalized(); [b.box(Bk, (x + s * .24, y, Z - .42), (.05, .08, .5)) for s in (-1, 1)]; b.cyl(Bk, p - d * .32, p + d * .22, .20, n=16); b.cyl(Bk, p + d * .22, p + d * .40, .20, .27, n=16); b.cyl(plain(col, .3, em=6), p + d * .38, p + d * .41, .23, n=16)
    for i in range(7): lamp(-6 + i * 2, Y0, -5.5 + i * 1.8, 2.6, ("#fff0c8", "#ffc531", "#7fe9f5")[i % 3])
    for i in range(6): lamp(-5 + i * 2, 4.6, -4 + i * 1.6, 1.5, ("#ff7aa0", "#fff0c8")[i % 2])
    for i in range(6): lamp(-6 + i * 2.4, Y1, -3 + i * 1.2, 4, "#a48bff")
    for i in range(9):      # the back: ribs that open like a fan
        a = math.radians(20 + i * 17.5); b.cyl(plain(("#5b35a0", "#d2457c", "#e8a72c")[i % 3], .4, em=.6), (0, Y1 + 1.2, H + .3), (math.cos(a) * 9.5, Y1 + 1.8, H + .3 + math.sin(a) * 8.2), .10, .22, n=8)
    Dr = metal("#c62f4c", .25, .1); Sk = plain("#f2eee4", .5); Br = metal("#e2b13c", .25, .1)      # drums on their own low stand, at the back in the middle
    b.box(Bk, (0, 7.6, H + .16), (3.0, 2.2, .24)); b.cyl(Dr, (0, 6.85, H + .75), (0, 7.45, H + .75), .48, n=28); b.cyl(Sk, (0, 6.82, H + .75), (0, 6.86, H + .75), .46, n=28)
    for x, y, z, r, h in ((-.42, 7.3, 1.35, .20, .26), (.42, 7.3, 1.35, .20, .26), (-1.0, 7.5, .85, .24, .20), (1.05, 7.7, .62, .30, .52)): b.cyl(Dr, (x, y, H + z - .1), (x, y, H + z - .1 + h), r, n=20); b.cyl(Sk, (x, y, H + z - .1 + h), (x, y, H + z - .08 + h), r * .97, n=20)
    for x, y, z in ((-1.15, 7.0, 1.55), (1.15, 7.0, 1.70), (-1.35, 7.8, 1.05)): b.cyl(Br, (x, y, H + z), (x, y, H + z + .03), .34, n=24); b.cyl(Mt, (x, y, H), (x, y, H + z), .02, n=6)
    for s in (-1, 1):      # amplifiers, two on two
        for i in range(2):
            for j in range(2): b.box(Bk, (s * (3.2 + i * 1.1), 8.3, H + .5 + j * .98), (1.02, .6, .94)); b.cyl(plain("#4a4f5e", .8), (s * (3.2 + i * 1.1), 7.98, H + .46 + j * .98), (s * (3.2 + i * 1.1), 7.96, H + .46 + j * .98), .34, n=20)
        for j in range(3): b.box(Bk, (s * (N / 2 + 2.6), .5, .75 + j * 1.45), (1.7, 1.2, 1.4)); [b.cyl(plain("#4a4f5e", .8), (s * (N / 2 + 2.6) + q * .42, -.12, .75 + j * 1.45), (s * (N / 2 + 2.6) + q * .42, -.14, .75 + j * 1.45), .34, n=20) for q in (-1, 1)]
    b.box(Bk, (-5.6, 6.2, H + .98), (1.9, .5, .16), (0, 0, .5)); [b.box(plain("#f4f1e8", .4), (-5.6 + math.cos(.5) * (-.8 + i * .115) + .07, 6.2 + math.sin(.5) * (-.8 + i * .115) - .12, H + 1.07), (.10, .28, .03), (0, 0, .5)) for i in range(15)]; [b.cyl(Mt, (-5.6 + s * .7, 6.2 + s * .38, H), (-5.6 - s * .7, 6.2 - s * .38, H + .92), .03, n=6) for s in (-1, 1)]
    def guitar(x, y, a, col, bass=0):
        with b.push(x, y, H + .1, a): C = plain(col, .25, coat=.8); b.prism(C, [(math.cos(t) * (.21 + .05 * math.cos(2 * t)) * (1 + .25 * (math.sin(t) < 0)), .38 + math.sin(t) * .30) for t in [TAU * i / 24 for i in range(24)]], -.05, .02); b.box(wood("#6b4326"), (0, -.06, 1.02 + bass * .08), (.06, .03, .84 + bass * .16)); b.box(wood("#6b4326"), (0, -.06, 1.52 + bass * .16), (.11, .03, .22)); [b.cyl(Mt, (s * .22, .22, -.1), (0, .05, .55), .02, n=6) for s in (-1, 1)]
    guitar(5.0, 6.6, -.35, "#e8532f"); guitar(5.9, 6.3, -.5, "#2f6fd4", 1); guitar(4.1, 6.9, -.2, "#f0b92e")
    for x in (-2.6, 3.0): b.cyl(Mt, (x, 5.6, H), (x, 5.6, H + 1.5), .02, n=6); b.cyl(Bk, (x, 5.6, H + 1.5), (x, 5.42, H + 1.62), .05, n=10); b.cyl(Mt, (x, 5.6, H), (x, 5.6, H + .03), .2, n=16)
    L = plain("#f4f2ea", .6); [(S.ring(b, L, (x, -4.6), 1.0, 1.1, .0, .02, 48), b.face(paint(c, .1), [(x + math.cos(TAU * i / 40), -4.6 + math.sin(TAU * i / 40), .012) for i in range(40)], group="pic")) for x, c in ((-4.6, "#5b35a0"), (0, "#e8533a"), (4.6, "#1fa3ab"))]
    b.done(.01, 1)
    for n, x, y, a in (("count-house-24", -22, 3, Q), ("count-house-16", -22, 18.3, Q), ("count-house-12", -22, -12, Q), ("count-house-28", 22, 2, -Q), ("count-house-20", 22, 18.8, -Q), ("count-house-18", 0, 26, 0), ("count-house-24", 18, 28, 0), ("count-house-12", -16, 28, 0)): P.place(n, x, y, 0, a)
    for i, (x, y) in enumerate(((-14.5, 9), (14.5, 9.5), (-15, -5), (15.4, -5.5))): P.place(("tree-1", "tree-2")[i % 2], x, y, 0, i * 1.7, .8)
if __name__ == "__main__":
    q, spp, out = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; K.reset(); K.FOG.update(density=.001, start=60); W.T[0] = (0, 0, 0, 0); build(); K.size(1920, 1080, q); K.camera((0, -12.6, 8.0), (0, 4.0, 2.5), 60); W.light_(0, 8, off=205, s=1.4, clouds=.7, st=.25, warm="#ffd0a0"); K.shoot(out, spp)
