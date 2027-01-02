"""The patrol: a white blood cell, first on the scene. python patrol.py [OUT]. Measured on the approved drawing: seen from behind in the street, and from the front on the sheet."""
import sys
from kit import *
NAVY, DEEP, CYAN, CYAN2, MILK, GREY = "#3a5487", "#293d6b", "#4fc3cf", "#2f93a2", "#f6f4ec", "#c3c8d6"
J = {n: V(*p) for n, p in dict(hips=(0, .36, 0), chest=(0, .50, 0), neck=(0, .69, 0), head=(0, .72, 0), armL=(.118, .640, 0), elbowL=(.196, .505, -.004), handL=(.232, .378, .012), legL=(.068, .35, 0), kneeL=(.078, .245, .004), footL=(.085, .135, -.004), feelL=(.098, .985, 0), frontL=(.090, .027, .072), backL=(.090, .027, -.036)).items()}
for n in [k for k in J if k.endswith("L")]: J[n[:-1] + "R"] = J[n] * [-1, 1, 1]
up = dict(hips=None, chest="hips", neck="chest", head="neck", armL="chest", elbowL="armL", handL="elbowL", legL="hips", kneeL="legL", footL="kneeL", feelL="head", frontL="footL", backL="footL"); up.update({k[:-1] + "R": (v[:-1] + "R" if v[-1:] == "L" else v) for k, v in up.items() if k.endswith("L")})
F = Folk([(n, up[n], J[n]) for n in up]); H = V(0, .845, 0); R = .172; cam = V(0, .5, 0)

def milk(s):
    s.base(MILK, MILK, 5, 0); s.shade("#b9c0d4", ss(.45, -.8, s.n @ nrm(V(-.5, .75, .1))), .55); s.seams(.0042)
head = ball(H, R)
def face(s): milk(s); s.shine((-.55, .72, .42), "#ffffff", .20, .9); s.shine((.60, .66, -.45), "#ffffff", .15, .7)
F.add("head", head, face, "head", ((-.2, .65, -.2), (.2, 1.05, .2)), .010, 1500)
nuc = melt(.010, ball((-.050, 1.000, -.004), (.044, .030, .044)), ball((.004, 1.014, .010), (.040, .024, .040)), ball((.052, 1.012, -.006), (.046, .040, .048)))
def violet(s): s.base("#b78ae6", "#7a4fb8", 22, .9); s.shade("#5f3c9e", ss(.35, -.15, s.n[:, 1]), .55); s.shine((-.35, .9, .30), "#efdcff", .30, .85); s.shine((.35, .9, -.35), "#efdcff", .30, .85); s.seams(.0040)
F.add("nucleus", nuc, violet, "head", ((-.13, .94, -.1), (.13, 1.08, .1)), .005, 800)
# What it feels with: a receptor. A socket, into which the tail of a marker fits.
for k, sd in (("L", 1), ("R", -1)):
    root, tip = V(sd * .088, .972, 0), V(sd * .150, 1.076, .004); d = nrm(tip - root); cup = tip + d * .020; ax = nrm(V(sd * .45, .62, .64)); mouth = cup + ax * .020
    stalk = way([root, root + V(sd * .016, .040, 0), tip], [.0165, .0115, .0125]); bowl = melt(.004, both(ball(cup, .0345), lambda p, c=cup, n=ax: (p - (c + n * .019)) @ n.astype("f4")), disc(cup + ax * .014, ax, .0330, .0065, .004))
    def horn(s, c=cup, ax=ax):
        milk(s); q = s.p - c; h = q @ ax; d = q - h[:, None] * ax; r = np.linalg.norm(d, axis=1); top = (h > .012) & (s.n @ ax > .7); s.over("#63dcea", (r < .0235) * top); s.over("#1f8ca6", ss(.004, -.004, np.linalg.norm(q - ax * h[:, None] + V(0, .012, 0) - ax * (ax @ V(0, .012, 0)), axis=1) - .0225) * 0 + (r < .0235) * top * ss(.006, .014, d @ nrm(V(0, 1, 0) - ax * ax[1]))); s.over(INK, ss(.0030, .0014, np.abs(r - .0235)) * top)
    F.add("feel" + k, melt(.006, stalk, bowl), horn, ["head", "feel" + k], (np.minimum(root, cup) - .05, np.maximum(root, cup) + .05), .0028, 1300, soft=.02)
# ---- the jacket
Y = [.345, .395, .46, .55, .62, .665, .700]; X = [.146, .153, .151, .143, .133, .116, .074]
coat = trunk(Y, X, [x * .80 for x in X], .342, .704, .022)
def navy(s, folds=(), w=.0042, k=17):
    s.base(NAVY, DEEP, k, .45); s.shade("#22335f", ss(.2, -.7, s.n @ nrm(V(-.5, .7, .1))), .45); s.over("#4c6a9f", .32 * ss(.60, .78, noise(s.p * [16, 40, 16], 8)) * ss(.0, .6, s.n @ nrm(V(-.6, .6, .2))))
    if len(folds): s.pen(folds, w * .62)
def round_(f, y, a0, a1, n=24, dy=0.):
    """A line around the body, from one side of it to another. 0 is in front."""
    o = []
    for t in np.linspace(0, 1, n):
        a = a0 + (a1 - a0) * t; yy = y + dy * t; x, z = np.interp(yy, Y, X), np.interp(yy, Y, X) * .80; o.append((x * np.sin(a), yy, z * np.cos(a)))
    return o
def jacket(s):
    navy(s); p = s.p; a = np.arctan2(p[:, 0], p[:, 2])
    # One band over the left shoulder, down to the right hip, in front and behind.
    band = p[:, 1] - (.552 + p[:, 0] * .72); on = (np.abs(band) < .0235) & (p[:, 1] < .70); edge = np.abs(np.abs(band) - .0235); s.over(CYAN, on * 1.); s.shade(CYAN2, on * ss(.45, .6, noise(p * [20, 34, 20], 6)), .55); s.over(INK, ss(.0027, .0015, edge) * (np.abs(band) < .03))
    s.over(DEEP, .55 * (p[:, 1] < .384)); ribs = np.abs((a * .14 / .0125) % 1 - .5); s.over(INK, .55 * (p[:, 1] < .380) * ss(.12, .06, ribs) * (p[:, 1] > .350)); s.pen([round_(0, .3845, -np.pi, np.pi, 90)], .0044)
    front = p[:, 2] > 0; s.pen([[(.004, .39, .13), (.006, .52, .125), (.003, .69, .1)], [(.018, .39, .13), (.019, .52, .125), (.017, .68, .1)]], .0030)
    for sd in (-1, 1): s.pen([[(sd * .070, .470, .118), (sd * .105, .420, .105)], [(sd * .080, .480, .116), (sd * .115, .430, .100)], [(sd * .070, .470, .118), (sd * .080, .480, .116)], [(sd * .105, .420, .105), (sd * .115, .430, .100)]], .0026)
    s.pen([round_(0, .46, 2.35, 2.9, 12, .035), round_(0, .47, -2.2, -2.75, 12, -.03), [(0, .60, -.108), (.004, .53, -.118), (0, .47, -.122)], round_(0, .60, -1.9, -1.35, 12, -.10), round_(0, .60, 1.9, 1.35, 12, -.10), round_(0, .45, 1.2, .8, 10, -.03), round_(0, .45, -1.2, -.8, 10, -.03)], .0026); s.seams(.0046)
F.add("jacket", coat, jacket, ["hips", "chest"], ((-.19, .32, -.16), (.19, .72, .16)), .008, 2200, soft=.07, keep=True)
badge = disc((.062, .572, .104), (.10, .10, 1), .024, .006, .003)
def steel(s): s.base("#dfe3ea", "#9aa3b6", 30, .7); s.seams(.003); c = V(.062, .572, .104); r = np.hypot(s.p[:, 0] - c[0], s.p[:, 1] - c[1]); s.over(INK, ss(.0026, .0012, np.abs(r - .0165))); s.over(CYAN, (r < .0150) * 1.)
F.add("badge", badge, steel, "chest", ((.02, .53, .07), (.10, .62, .13)), .003, 200)
collar = cut(trunk([.66, .70, .742], [.108, .100, .104], [.098, .092, .096], .664, .742, .010), ball((0, .80, 0), (.088, .09, .084)))
def neck(s): navy(s); s.pen([[(.006, .668, .11), (.006, .742, .11)]], .003); s.seams(.0046)
F.add("collar", collar, neck, ["chest", "neck"], ((-.13, .64, -.13), (.13, .76, .13)), .006, 520, soft=.02)
for k, sd in (("L", 1), ("R", -1)):
    a, b, c = J["arm" + k], J["elbow" + k], J["hand" + k]; i = V(-sd * .022, .010, 0); d = nrm(c - b); sleeve = melt(.012, rod(a + i, b, .053, .046), rod(b, c - d * .030, .046, .0385), rod(c - d * .030, c - d * .006, .037, .030)); cuff = rod(c - d * .010, c + d * .004, .0425, .0405)
    def arm(s, a=a, b=b, c=c, sd=sd, d=d):
        navy(s); t = (s.p - c) @ d; g = nrm(b - a)
        for o in (V(sd, .25, -1.1), V(sd, .25, 1.1)):
          q = a + g * .030 + nrm(o - g * (o @ g)) * .05; e = np.linalg.norm((s.p - q) @ np.stack([g / .033, np.cross(g, nrm(o)) / .026], 1), axis=1)
          side = ((s.p - a) @ nrm(o) > 0); s.over("#a9b0bd", (e < 1) * side * 1.); s.shade("#7f8799", (e < 1) * side * ss(.4, .7, noise(s.p * 40, 2)), .6); s.over(INK, ss(.11, .05, np.abs(e - 1)) * side)
        n1, n2 = np.cross(g, V(0, 0, 1)), V(0, 0, 1); s.pen([[b + n2 * .046 + n1 * x * .03 + d * (.012 + y) for x, y in ((-1, .012), (0, 0), (1, .010))] for y in (0,)] + [[b - n2 * .046 + n1 * x * .030 - g * (.012 + .008 * abs(x)) for x in (-1, 0, 1)], [b - n2 * .044 + n1 * x * .024 + d * (.014 + .006 * abs(x)) for x in (-1, 0, 1)], [b + n2 * .044 + n1 * x * .024 - g * (.020 + .006 * abs(x)) for x in (-1, 0, 1)]], .0026); s.seams(.0044)
    F.add("sleeve" + k, sleeve, arm, ["chest", "arm" + k, "elbow" + k], (np.minimum(a, c) - .08, np.maximum(a, c) + .08), .006, 1400, soft=.045, keep=True)
    def ribbed(s, c=c, d=d): navy(s); q = s.p - c; u = nrm(np.cross(d, V(0, 0, 1))); w = np.cross(d, u); an = np.arctan2(q @ u, q @ w); s.over(INK, .6 * ss(.12, .05, np.abs((an * 2.9) % 1 - .5))); s.seams(.0044)
    F.add("cuff" + k, cuff, ribbed, "elbow" + k, (c - .07, c + .07), .005, 260)
    # A soft white hand: four fingers, a little bent.
    u = nrm(V(0, 0, 1) - d * d[2]); w = np.cross(d, u) * sd; P = c + d * .046; rods = [rod(c - d * .01, c + d * .02, .027, .031), melt(.006, *[rod(P + u * o - d * .012, P + u * o + d * .010, .0185, .0175) for o in (-.018, 0, .018)])]; L = []
    for j, (off, long, out) in enumerate(((-.0315, .030, -.42), (-.0108, .041, -.13), (.0108, .041, .13), (.0315, .032, .42))): q = P + u * off * .86 + d * .018; e = q + nrm(d + u * out) * long; rods.append(way([q - d * .012, (q + e) / 2 + w * -.002, e + w * .004], [.0125, .0122, .0108], 3))
    th = P + u * .020 - d * .022; rods.append(way([th, th + u * .026 + d * .008 + w * .004, th + u * .040 + d * .026 + w * .006], [.0145, .0130, .0108], 3)); hand = melt(.0028, *rods)
    def glove(s, P=P, u=u, d=d, w=w):
        s.base(MILK, GREY, 8, .06); s.shade("#aab2cc", ss(.35, -.6, s.n @ nrm(V(-.5, .7, .1))), .5); L = []
        for off, out in ((-.021, -.27), (0, 0), (.021, .27)): L += [[P + u * off * .9 + nrm(d + u * out) * (.014 + .010 * t) + side * .02 for t in (0, 1, 2)] for side in (w, -w)]
        s.pen(L, .0026); s.pen([[P + u * .020 - d * .020 + w * .028, P + u * .008 - d * .008 + w * .030, P - u * .006 - d * .012 + w * .03]], .0024); s.seams(.0042)
    F.add("hand" + k, hand, glove, "hand" + k, (P - .11, P + .11), .0036, 1500)
# ---- trousers, boots and wheels
for k, sd in (("L", 1), ("R", -1)):
    a, b, c = J["leg" + k], J["knee" + k], J["foot" + k]; leg = melt(.014, ball((sd * .050, .365, 0), (.074, .045, .088)), rod(a, b, .066, .054), rod(b, c + V(0, .030, 0), .054, .049), rod(c + V(0, .030, 0), c, .048, .036))
    def cloth(s, a=a, b=b, c=c, sd=sd):
        navy(s, k=15); p = s.p; x = (p[:, 0] - b[0]) * sd; z = p[:, 2] - .006; an = np.arctan2(z, x); on = (np.abs(an) < .17) & (x > 0); s.over(CYAN, on * 1.); s.shade(CYAN2, on * ss(.45, .6, noise(p * 26, 6)), .5); s.over(INK, ss(.055, .025, np.abs(np.abs(an) - .17)) * (x > 0))
        L = [[b + V(x0 * .044, y0 + .006 * x0, z0 * .050) for x0 in (-.8, -.2, .4)] for y0, z0 in ((.006, -1), (-.018, -1), (.030, 1), (-.028, 1))]; L += [[(sd * .012, .345, z0 * .07), (sd * .035, .318, z0 * .075)] for z0 in (-1, 1)]; s.pen(L, .0026); s.seams(.0046)
    F.add("leg" + k, leg, cloth, ["hips", "leg" + k, "knee" + k], ((min(0, sd * .16) - .03, .08, -.13), (max(0, sd * .16) + .03, .43, .13)), .007, 1300, soft=.030)
    x = J["foot" + k][0]; boot = melt(.012, rod((x, .146, -.006), (x, .100, -.010), .0560, .050), ball((x, .083, .004), (.049, .034, .064)), ball((x + sd * .003, .076, .060), (.047, .032, .052))); boot = both(boot, lambda p: .047 - p[..., 1])
    def skate(s, x=x, sd=sd):
        s.base("#72dadd", "#3ba3b0", 12, .4); p = s.p; s.shade("#2b8796", ss(.1, -.7, s.n @ nrm(V(-.5, .7, .1))), .5); s.shine((-.5, .75, .3), "#b6f2ef", .25, .8); q = np.hypot((p[:, 1] - .125) / .020, (p[:, 2] - (-.004)) / .020); s.over(INK, ss(.14, .07, np.abs(q - 1)) * ((p[:, 0] - x) * sd > .03)); 
        s.pen([[(x - .03, .118, .052), (x, .124, .056), (x + .03, .118, .052)], [(x - .032, .104, .074), (x, .112, .080), (x + .032, .104, .074)], [(x - .035, .136, .044), (x, .142, .046), (x + .035, .136, .044)], [(x - .045, .096, .034), (x - .03, .118, .052)], [(x + .045, .096, .034), (x + .03, .118, .052)], [(x - .05, .128, -.02), (x - .046, .100, -.046), (x - .02, .082, -.062)], [(x + .05, .128, -.02), (x + .046, .100, -.046), (x + .02, .082, -.062)]], .0028); s.over(INK, ss(.0026, .0012, np.abs(p[:, 1] - .158))); s.seams(.0044)
    F.add("boot" + k, boot, skate, "foot" + k, ((x - .08, .03, -.09), (x + .08, .22, .13)), .006, 900)
    sole = both(trunk([0, 1], [.0475, .0475], [.088, .088], .036, .050, .004, (x + sd * .001, .022)), lambda p: -p[..., 1])
    def grey(s): s.base("#8a90a2", "#50566c", 20, .8); s.seams(.0035)
    F.add("sole" + k, sole, grey, "foot" + k, ((x - .07, .02, -.1), (x + .07, .07, .14)), .005, 260); F.add("hanger" + k, join(rod((x, .034, .072), (x, .027, .072), .010), rod((x, .034, -.036), (x, .027, -.036), .010), rod((x - .028, .027, .072), (x + .028, .027, .072), .006), rod((x - .028, .027, -.036), (x + .028, .027, -.036), .006)), grey, "foot" + k, ((x - .06, .0, -.07), (x + .06, .06, .11)), .004, 260)
    for n, z in (("front", .072), ("back", -.036)):
        w = join(*[disc((x + e * .034, .027, z), (1, 0, 0), .027, .0125, .006) for e in (-1, 1)])
        def wheel(s, z=z): s.base("#43aebb", "#237484", 30, .9); r = np.hypot(s.p[:, 1] - .027, s.p[:, 2] - z); s.over("#9fe3e6", (r < .0135) * (np.abs(s.n[:, 0]) > .7)); s.over(INK, ss(.0024, .0011, np.abs(r - .0135)) * (np.abs(s.n[:, 0]) > .7)); s.over(INK, (r < .005) * (np.abs(s.n[:, 0]) > .7)); an = np.arctan2(s.p[:, 1] - .027, s.p[:, 2] - z); s.over("#1b5f70", (np.abs(s.n[:, 0]) > .7) * (r > .016) * ss(.10, .05, np.abs((an * 3 / 2 / np.pi) % 1 - .5)) * .8)
        F.add(n + k, w, wheel, n + k, ((x - .06, -.01, z - .04), (x + .06, .07, z + .04)), .004, 520)
if __name__ == "__main__": F.build(2048).save("patrol", sys.argv[1] if len(sys.argv) > 1 else ".", tall=1.0)
