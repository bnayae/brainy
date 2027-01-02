"""The head of the gang and the machine: a bunch of golden balls, as the bacterium grows, on a motorcycle whose motor and tail are those that real swimming bacteria have.
python boss.py [OUT]. In metres, +z is forward. Measured on the approved drawing."""
import sys
from kit import *
GOLD, AMBER, BROWN = "#fac530", "#dd981c", "#9a5b12"
S = {}; P = lambda n, on, *at: S.update({n: (on, V(*at))})
P("root", None, 0, 0, 0); P("body", "root", 0, .4, 0); P("steer", "body", 0, 1.12, .47); P("frontW", "steer", 0, .445, .78); P("rearW", "root", 0, .42, -.72); P("motor", "body", 0, .58, -.02)
P("hips", "body", 0, .96, -.28); P("chest", "hips", 0, 1.18, -.22); P("neck", "chest", 0, 1.62, -.10); P("head", "neck", 0, 1.68, -.05)
for k, sd in (("L", 1), ("R", -1)):
    P("arm" + k, "chest", sd * .28, 1.53, -.12); P("elbow" + k, "arm" + k, sd * .47, 1.27, -.05); P("hand" + k, "elbow" + k, sd * .50, 1.43, .17); P("leg" + k, "hips", sd * .12, .94, -.24); P("knee" + k, "leg" + k, sd * .25, .86, .14); P("foot" + k, "knee" + k, sd * .235, .50, .05)
TAIL = [V(0, .93, -.62), V(.02, .90, -.82), V(.03, .80, -1.02), V(.02, .68, -1.22), V(0, .62, -1.44), V(-.02, .66, -1.66), V(-.02, .76, -1.86)]
for i, q in enumerate(TAIL[:-1]): P(f"tail{i}", "body" if i == 0 else f"tail{i - 1}", *q)
F = Folk([(n, on, at) for n, (on, at) in S.items()]); at = lambda n: S[n][1]; LIGHT = nrm(V(-.5, .72, .42)); W = .0085

def gold(s, k=5.5, w=W, dots=.25, low=1.):
    s.base(GOLD, AMBER, k, .10); d = s.n @ LIGHT; s.shade("#dd9420", ss(.80, -.35, d), .62 * low); s.shade("#b06a14", ss(.05, -.8, d), .60 * low); s.shade(BROWN, ss(-.35, -.85, d + .10 * (noise(s.p * 14, 2) - .5)), .5 * low)
    s.over("#ffe07c", .6 * ss(.74, .9, d)); s.over("#a8650f", dots * ss(.80, .84, noise(s.p * 46, 21)) * ss(.3, -.2, d)); s.seams(w)
def bead(s, **k): gold(s, **k); s.shine((-.40, .66, .64), "#fff6cf", .20, .9, .05); s.shine((-.60, .42, .68), "#fff6cf", .06, .8, .02); s.shine((.40, .70, -.60), "#fff0b8", .18, .75, .05)
def berry(n, c, r, bone, tris=420, **k):
    c, r = V(*c), A(r if np.ndim(r) else (r,) * 3, float); F.add(n, ball(c, r), bead, bone, (c - r - .04, c + r + .04), float(r.min()) / 9, tris, **k)
# ---- the head: one ball before the rest of the bunch
H, R = V(0, 1.855, .0), .257
def face(s): gold(s, 4.5, dots=.12, low=.9); s.shine((-.42, .76, .50), "#fff6cf", .15, .9, .05); s.shine((-.64, .55, .54), "#fff6cf", .05, .8, .02)
F.add("head", ball(H, R), face, "head", (H - .3, H + .3), .016, 1500)
for i, a in enumerate((-106, -63, -21, 22, 65, 108)): t = np.deg2rad(a); berry(f"bunch{i}", (np.sin(t) * .300, 1.870 + np.cos(t) * .285, -.095 - .01 * (i % 2)), .118, "head", 460)
for i, (x, y, z, r) in enumerate(((-.12, 1.785, -.23, .125), (.13, 1.805, -.23, .125), (0, 1.985, -.22, .125), (-.17, 1.955, -.18, .10), (.18, 1.975, -.18, .10))): berry(f"back{i}", (x, y, z), r, "head", 340)
# ---- the body
F.add("trunk", melt(.05, ball((0, 1.44, -.13), (.22, .20, .13)), ball((0, 1.12, -.145), (.18, .22, .125)), rod((0, 1.55, -.10), (0, 1.68, -.06), .10, .10)), gold, ["hips", "chest", "neck"], ((-.35, .8, -.45), (.35, 1.85, .15)), .022, 800, soft=.10)
for sd in (-1, 1): berry("pec" + "RL"[sd > 0], (sd * .098, 1.455, -.030), (.118, .125, .098), "chest", 460); berry("side" + "RL"[sd > 0], (sd * .115, 1.085, -.085), (.112, .105, .10), "hips", 340)
berry("belly", (0, 1.265, -.030), (.135, .128, .105), "chest", 420)
# ---- the leather
def leather(s, w=W, k=7):
    s.base("#3b3944", "#24222c", k, .6); d = s.n @ LIGHT; s.shade("#17151e", ss(.1, -.7, d), .6); s.over("#6d6b7c", .55 * ss(.60, .74, noise(s.p * [9, 22, 9], 31)) * ss(.15, .8, d)); s.seams(w)
Y = [.98, 1.10, 1.25, 1.42, 1.56, 1.64]; X = [.235, .235, .250, .292, .300, .235]; Z = [.180, .180, .190, .208, .192, .150]; mid = (0, -.145)
outer = trunk(Y, X, Z, .955, 1.655, .03, mid, 2.5); inner = trunk(Y, [x - .030 for x in X], [x - .030 for x in Z], .5, 2., .03, mid, 2.5)
def opening(p): y = p[..., 1]; w = np.interp(y, [.9, 1.15, 1.40, 1.66], [.112, .098, .092, .150]); return np.maximum(np.abs(p[..., 0]) - w, -(p[..., 2] + .12)) * .8
vest = cut(outer, inner, opening, *[ball((sd * .30, 1.53, -.125), (.105, .145, .125)) for sd in (-1, 1)])
def waist(a0, a1, y0, y1, n=16, k=1.):
    o = []
    for t in np.linspace(0, 1, n): a, y = a0 + (a1 - a0) * t, y0 + (y1 - y0) * t; x, z = np.interp(y, Y, X) * k, np.interp(y, Y, Z) * k; o.append((x * np.sin(a), y, mid[1] + z * np.cos(a)))
    return o
def waistcoat(s):
    leather(s); L, T = [], []
    for sd in (-1, 1):
        L += [[(sd * .165, 1.62, .0), (sd * .215, 1.47, .0), (sd * .190, 1.45, .0), (sd * .150, 1.36, .02)], [(sd * .215, 1.47, .0), (sd * .245, 1.49, -.02)], waist(sd * 1.0, sd * 1.45, 1.17, 1.13), waist(sd * 1.0, sd * 1.45, 1.145, 1.105), waist(sd * 1.5, sd * 1.5, 1.36, .98)]; T += [(sd * .140, y, .02) for y in np.arange(1.0, 1.36, .022)]
    L += [waist(np.pi - 1.2, np.pi + 1.2, 1.53, 1.53, 20), waist(np.pi, np.pi, 1.53, .98), waist(-np.pi, np.pi, 1.005, 1.005, 60)]; s.pen(L, .0070, (.05, .045, .07))
    b = np.abs(opening(s.p.astype("f4"))); s.over("#8f93a2", ss(.016, .012, b) * (s.p[:, 2] > -.1) * (s.p[:, 1] < 1.35) * (np.sin(s.p[:, 1] * 420) > -.2)); s.over("#8b8a9c", .7 * ss(.008, .002, b))
    q = np.array([(sd * x, y, .0) for sd in (-1, 1) for x, y in ((.185, 1.575), (.20, 1.53), (.195, 1.49))]); r = np.min(np.hypot(s.p[:, None, 0] - q[None, :, 0], s.p[:, None, 1] - q[None, :, 1]), 1) + (s.p[:, 2] < -.14); s.over("#dfe3ea", ss(.0125, .0095, r)); s.over(INK, ss(.0036, .0012, np.abs(r - .0125)))
    # On the back: the sign of the gang, a bunch of balls.
    for x, y in ((-.068, 1.40), (0, 1.412), (.068, 1.40), (-.036, 1.345), (.036, 1.345), (.002, 1.288)): r = np.hypot(s.p[:, 0] - x, s.p[:, 1] - y) + 9 * (s.p[:, 2] > -.2); s.over(GOLD, ss(.034, .030, r)); s.over(INK, ss(.0060, .0025, np.abs(r - .033)))
F.add("vest", vest, waistcoat, ["hips", "chest"], ((-.33, .9, -.38), (.33, 1.72, .1)), .0115, 2600, soft=.10, keep=True)
neckband = cut(trunk([1.60, 1.66, 1.735], [.205, .165, .190], [.135, .125, .145], 1.60, 1.735, .012, (0, -.125)), trunk([1.5, 1.66, 1.8], [.175, .137, .168], [.105, .097, .118], 1.4, 1.9, .02, (0, -.125)), lambda p: np.maximum(np.abs(p[..., 0]) - .10 - (1.74 - p[..., 1]) * .3, -(p[..., 2] + .1)))
F.add("band", neckband, leather, "chest", ((-.26, 1.55, -.33), (.26, 1.78, .08)), .010, 800)
for k, sd in (("L", 1), ("R", -1)):
    F.add("lapel" + k, melt(.01, way([(sd * .135, 1.66, -.02), (sd * .155, 1.60, .035), (sd * .165, 1.50, .062), (sd * .125, 1.38, .066), (sd * .105, 1.28, .060)], [.030, .038, .042, .032, .014]), ball((sd * .195, 1.515, .050), (.055, .035, .022))), leather, "chest", ((min(0, sd * .28), 1.2, -.1), (max(0, sd * .28), 1.72, .16)), .0095, 520)
def steel(s, w=.006): s.base("#e3e6ee", "#9ca4b8", 9, .5); d = s.n @ LIGHT; s.shade("#6d7590", ss(.1, -.6, d), .7); s.shine((-.4, .8, .45), "#ffffff", .30, .9); s.seams(w)
for k, sd in (("L", 1), ("R", -1)):
    sp = []
    for j, (x, z) in enumerate(((.165, -.02), (.215, -.07), (.235, -.13), (.215, -.19), (.165, -.23))): a = V(sd * x, 1.625 - abs(j - 2) * .004, z); sp.append(rod(a, a + nrm(V(sd * (x - .05), .10, (z + .125) * 1.1)) * .075, .017, .0015))
    F.add("spikes" + k, join(*sp), steel, "chest", ((min(0, sd * .34), 1.55, -.32), (max(0, sd * .34), 1.74, .08)), .006, 420)
    a, b, c = at("arm" + k), at("elbow" + k), at("hand" + k)
    berry("shoulder" + k, a + V(sd * .055, -.010, .010), (.122, .130, .122), ["chest", "arm" + k], 460, soft=.05)
    u = nrm(b - a); berry("biceps" + k, a + (b - a) * .60 + V(sd * .012, .005, .022), (.090, .102, .092), "arm" + k, 380); berry("elbowball" + k, b, .066, "elbow" + k, 260)
    g = nrm(c - b); F.add("forearm" + k, melt(.02, rod(b + g * .03, c - g * .05, .062, .045), ball(b + g * .085, (.078, .078, .078))), bead, "elbow" + k, (np.minimum(b, c) - .11, np.maximum(b, c) + .11), .010, 420)
    # The hand holds the grip: the bar goes through it.
    bar = nrm(V(sd * .18, -.07, -.10)); G = c + V(0, .012, .03); out = nrm(V(0, .15, 1) - bar * (V(0, .15, 1) @ bar)); upw = np.cross(bar, out) * (1 if np.cross(bar, out)[1] > 0 else -1); fing = []
    for j in range(4): o = G + bar * (-.045 + .030 * j); fing.append(way([o + upw * .034 - out * .020, o + upw * .040 + out * .018, o + out * .044 + upw * .004, o + out * .024 - upw * .032], [.0185, .0195, .0190, .0165], 3))
    fist = melt(.005, *fing, ball(G - out * .026 + upw * .006, (.060, .040, .040)), way([G - bar * .050 - out * .03 + upw * .01, G - bar * .066 + out * .004 + upw * .012, G - bar * .050 + out * .034 - upw * .006], [.020, .019, .016], 3))
    def knuckles(s, G=G, bar=bar, out=out, upw=upw): gold(s, w=.007); s.pen([[G + bar * o + upw * .05 + out * .0, G + bar * o + upw * .05 + out * .045, G + bar * o + out * .07] for o in (-.030, 0, .030)], .006)
    F.add("fist" + k, fist, knuckles, "hand" + k, (G - .12, G + .12), .0075, 900)
# ---- the legs and the boots
for k, sd in (("L", 1), ("R", -1)):
    a, b, c = at("leg" + k), at("knee" + k), at("foot" + k)
    F.add("thigh" + k, melt(.03, rod(a, b - (b - a) * .12, .098, .066), ball(a + (b - a) * .50 + V(0, .01, 0), (.105, .10, .12))), bead, ["hips", "leg" + k], (np.minimum(a, b) - .15, np.maximum(a, b) + .15), .016, 520, soft=.06)
    berry("kneeball" + k, b + V(0, 0, .01), .092, "knee" + k, 340); berry("calf" + k, b * .52 + c * .48 + V(0, 0, -.015), (.074, .095, .080), "knee" + k, 320)
    shaft = melt(.014, rod(c + V(0, .085, -.005), c + V(0, -.06, -.02), .088, .074), ball(c + V(0, -.125, .010), (.072, .062, .095)), ball(c + V(sd * .004, -.140, .095), (.070, .050, .085))); shaft = cut(both(shaft, lambda p, y=c[1]: y - .178 - p[..., 1]), ball(c + V(0, .125, 0), (.072, .07, .072)))
    def boot(s, c=c, sd=sd):
        leather(s, k=9); q = s.p - c; s.over("#121018", .9 * ss(.012, .006, np.abs(q[:, 1] + .020 + q[:, 2] * .2) - .004)); s.over("#121018", .9 * ss(.012, .006, np.abs(q[:, 1] + .108 - q[:, 2] * .5) - .004) * (q[:, 2] < .09)); r = np.maximum(np.abs(q[:, 2] + .01), np.abs(q[:, 1] + .020)) + .1 * (q[:, 0] * sd < 0); s.over("#c9cfdc", ss(.020, .017, r)); s.over(INK, ss(.005, .002, np.abs(r - .0185)) + ss(.009, .006, r))
        s.pen([[c + V(x, y, z) for x in (-.05, 0, .05)] for y, z in ((-.06, .08), (-.085, .11), (.03, .09))] + [[c + V(x, -.105, .17) for x in (-.05, 0, .05)]], .006)
    F.add("boot" + k, shaft, boot, "foot" + k, (c + V(-.13, -.22, -.14), c + V(.13, .14, .22)), .0095, 900)
    sole = both(ball(c + V(0, -.178, .045), (.080, .04, .158)), lambda p, y=c[1]: p[..., 1] - (y - .170), lambda p, y=c[1]: y - .204 - p[..., 1]); F.add("sole" + k, sole, lambda s: (s.base("#4c3527", "#2e1f18", 12, .6), s.seams(.007)), "foot" + k, (c + V(-.12, -.24, -.16), c + V(.12, -.13, .24)), .009, 240)
# ---- the machine
def pipe(s, every=.085, along=None):
    gold(s, 7, dots=.1); s.c = s.c * [.90, .84, .78]; s.shine((-.35, .86, .36), "#fff0c0", .24, .6, .02)
    if along is not None:
        Q = curve(along, 24); D, I = cKDTree(Q).query(s.p); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))][I]; T = nrm(np.gradient(Q, axis=0))[I]; L = L + np.einsum("ij,ij->i", s.p - Q[I], T); t = np.abs((L / every) % 1 - .5) * every; s.over("#7d4a10", ss(.0085, .0060, t)); s.over(INK, .9 * ss(.0035, .0018, np.abs(t - .0085)))
down = [V(0, 1.08, .40), V(0, .80, .40), V(0, .50, .33), V(0, .31, .14), V(0, .27, -.10), V(0, .31, -.34)]
F.add("frame", way(down, [.052, .056, .058, .058, .056, .050]), lambda s: pipe(s, along=down), "body", ((-.1, .15, -.45), (.1, 1.2, .5)), .013, 1000)
bits = [rod((0, 1.03, .42), (0, .90, -.20), .036)] + [q for sd in (-1, 1) for q in (rod((sd * .07, .88, -.34), (sd * .145, .42, -.72), .026, .024), rod((sd * .05, .31, -.30), (sd * .145, .42, -.72), .030, .026), rod((0, .31, -.28), (sd * .05, .31, -.30), .035), rod((0, .30, .02), (sd * .30, .285, .05), .020))]
F.add("stays", join(*bits), pipe, "body", ((-.34, .2, -.8), (.34, 1.1, .5)), .011, 1100)
for sd in (-1, 1):
    ex = [V(sd * .15, .62, .10), V(sd * .20, .44, .16), V(sd * .205, .36, -.04), V(sd * .205, .37, -.50), V(sd * .215, .42, -.98)]; F.add("exhaust" + "RL"[sd > 0], cut(way(ex, [.030, .032, .034, .044, .058]), ball(ex[-1] + V(0, 0, -.03), (.046, .046, .06))), lambda s, ex=ex: pipe(s, .16, ex), "body", ((min(0, sd * .3), .25, -1.1), (max(0, sd * .3), .72, .25)), .011, 620)
# The motor: rings around a shaft, as in the wall of a bacterium.
M = at("motor"); rings = [disc(M + V(x, 0, 0), (1, 0, 0), r, h, .008) for x, r, h in ((0, .185, .030), (.062, .150, .018), (-.062, .150, .018), (.105, .172, .018), (-.105, .172, .018), (.145, .125, .016), (-.145, .125, .016), (.175, .075, .020), (-.175, .075, .020))]
def motor(s): gold(s, 9, dots=0); s.c = s.c * [.92, .87, .8]; q = s.p - M; a = np.arctan2(q[:, 1], q[:, 2]); r = np.hypot(q[:, 1], q[:, 2]); flat = np.abs(s.n[:, 0]) > .6; s.over("#7d4a10", .85 * (r > .135) * ss(.14, .09, np.abs((a * 16 / 2 / np.pi) % 1 - .5))); s.over("#fff0b0", flat * ss(.5, .7, np.cos(a * 2 - .9)) * .35); s.over(INK, flat * ss(.006, .003, np.abs(r - .050))); s.over("#dfe3ea", (r < .042) * flat)
F.add("motor", join(*rings, rod(M - V(.2, 0, 0), M + V(.2, 0, 0), .035)), motor, "motor", (M - .24, M + .24), .009, 1500, ink=.8)
T = V(0, 1.045, .145)
def tank(s):
    top = s.p[:, 1] - T[1] - .035 - .008 * np.sin(s.p[:, 2] * 22 + s.p[:, 0] * 9); s.base("#d3222f", "#9c1526", 8, .5); d = s.n @ LIGHT; q = noise(s.p * [26, 26, 26], 41); s.over("#ff8a3c", ss(.78, .84, q)); s.over("#7c0f20", .5 * ss(-.1, -.8, d)); s.over("#f4dfe0", (top > 0) * 1.); s.over("#c9a8b6", (top > 0) * .6 * ss(.2, -.5, d)); s.over("#ff6a5e", ss(.012, .006, np.abs(top + .008))); s.over(INK, ss(.0045, .002, np.abs(top))); s.shine((-.55, .55, .60), "#ffffff", .17, .9); s.shine((.60, .40, .60), "#ffffff", .10, .7); s.seams(.008)
F.add("tank", ball(T, (.135, .150, .195)), tank, "body", (T - .24, T + .24), .014, 700)
F.add("cap", join(disc(T + V(0, .150, .0), (0, 1, 0), .042, .016, .005), disc(T + V(0, -.01, -.19), (0, 0, 1), .07, .012, .004)), steel, "body", (T - .24, T + .24), .009, 300)
def seat(s): s.base("#8c2330", "#5a1420", 9, .6); d = s.n @ LIGHT; s.shade("#3d0c18", ss(.1, -.7, d), .6); s.over("#c8525a", .5 * ss(.7, .95, d)); s.pen([[(x, 1.0, -.1), (x, 1.02, -.4), (x, 1.0, -.62)] for x in (-.05, .05)], .006); s.seams(W)
F.add("seat", melt(.03, ball((0, .895, -.32), (.150, .055, .22)), ball((0, .935, -.52), (.120, .060, .12))), seat, "body", ((-.2, .8, -.7), (.2, 1.05, -.05)), .014, 520)
# ---- what turns with the handlebar
st = at("steer"); ax, up = at("frontW"), nrm(V(0, 1.12, .47) - at("frontW")); leg_ = [rod(ax + V(sd * .125, 0, 0), V(sd * .125, 1.20, .445), .030, .027) for sd in (-1, 1)]; low = [rod(ax + V(sd * .125, 0, 0) + up * -.02, ax + V(sd * .125, 0, 0) + up * .34, .040, .038) for sd in (-1, 1)]
F.add("fork", join(*leg_, *low, rod((-.15, .99, .54), (.15, .99, .54), .034), rod((-.15, 1.17, .46), (.15, 1.17, .46), .034), rod((0, .95, .48), (0, 1.22, .41), .045)), pipe, "steer", ((-.2, .38, .35), (.2, 1.28, .86)), .011, 1300)
BAR = lambda sd: [V(0, 1.215, .44), V(sd * .09, 1.225, .44), V(sd * .17, 1.33, .42), V(sd * .24, 1.475, .37), V(sd * .34, 1.495, .30), V(sd * .46, 1.46, .22), V(sd * .66, 1.38, .11)]
F.add("bar", join(*[way(BAR(sd), [.0195] * 7) for sd in (-1, 1)]), steel, "steer", ((-.7, 1.15, .05), (.7, 1.55, .5)), .009, 900)
for k, sd in (("L", 1), ("R", -1)):
    B = BAR(sd); g0, g1 = B[5] + (B[6] - B[5]) * -.05, B[6] + (B[6] - B[5]) * .05; gd = nrm(g1 - g0)
    def grip(s, g0=g0, gd=gd): s.base("#35333d", "#1d1b24", 14, .5); s.over("#0f0d15", .9 * (np.sin(((s.p - g0) @ gd) * 260) > .3)); s.over("#77758a", .4 * ss(.7, .95, s.n @ LIGHT)); s.seams(.006)
    F.add("grip" + k, join(rod(g0, g1, .029, .030), rod(B[4] + V(sd * .05, -.01, .03), B[5] + V(sd * .12, -.03, .085), .010, .007)), grip, "steer", (np.minimum(g0, g1) - .12, np.maximum(g0, g1) + .12), .008, 420)
E_ = V(0, 1.085, .69); dn = nrm(V(0, -.05, 1))
def housing(s): gold(s, 7); s.c = s.c * [.92, .87, .8]; s.shine((-.35, .86, .36), "#fff6cf", .22, .8, .02)
F.add("lamp", melt(.01, both(ball(E_ - dn * .02, (.132, .132, .150)), lambda p: (p - E_) @ dn.astype("f4")), ringed(E_, dn, .118, .019)), housing, "steer", (E_ - .22, E_ + .22), .011, 620)
def glass(s): q = s.p - E_; r = np.hypot(q[:, 0], q[:, 1]); a = np.arctan2(q[:, 1], q[:, 0]); s.base("#fff3b0", "#ffe27a", 8, .6); s.over("#fffdf0", ss(.065, .030, r)); s.over("#f3c64a", .5 * ss(.10, .05, np.abs((a * 14 / 2 / np.pi) % 1 - .5)) * ss(.05, .07, r)); s.seams(.006)
F.add("glass", ball(E_ - dn * .012, (.110, .110, .038)), glass, "steer", (E_ - .18, E_ + .18), .012, 300, glow=1.)
# ---- the wheels, in hairy tyres
def wheel(n, c, R, r, hairs, seed):
    c = V(*c); rng = np.random.default_rng(seed)
    def tyre(s): q = s.p - c; a = np.arctan2(q[:, 1], q[:, 2]); d = np.hypot(q[:, 1], q[:, 2]); s.base("#7a5533", "#50341f", 9, .7); s.shade("#2f1d14", ss(.0, -.7, s.n @ LIGHT), .5); s.over("#a47a4c", .5 * ss(.66, .74, noise(np.c_[a * 26, q[:, 0] * 30, d * 20], seed))); t = (a * 22 / 2 / np.pi + .5 * np.sign(q[:, 0]) * .5 + np.abs(q[:, 0]) * 6) % 1; s.over("#2b1a12", .85 * (d > R + r * .25) * ss(.10, .06, np.abs(t - .5))); s.over(INK, ss(.075, .045, np.abs(d - (R - r * .72)) * 3))
    F.add(n + "tyre", ringed(c, (1, 0, 0), R, r), tyre, n, (c - [r + .03, R + r + .03, R + r + .03], c + [r + .03, R + r + .03, R + r + .03]), .019, 1500, alone=True)
    rim = R - r * .92; F.add(n + "rim", ringed(c, (1, 0, 0), rim, .026), pipe, n, (c - [.05, R, R], c + [.05, R, R]), .012, 760)
    sp = []
    for i in range(12): a = i / 12 * 2 * np.pi; sd = 1 if i % 2 else -1; d = V(0, np.sin(a), np.cos(a)); t = V(0, np.sin(a + .35 * sd), np.cos(a + .35 * sd)); sp.append(tube([c + V(sd * .038, 0, 0) + t * .045, c + d * rim], .0078, 5, False))
    F.add(n + "spokes", None, lambda s: (s.base("#e0a52a", "#b67a18", 9, .4), s.seams(.004)), n, net=nets(sp), ink=.55, keep=True)
    F.add(n + "hub", join(disc(c, (1, 0, 0), .060, .050, .01), rod(c - V(.15, 0, 0), c + V(.15, 0, 0), .024)), pipe, n, (c - .17, c + .17), .009, 420)
    hr = []
    for i in range(hairs): a = (i + rng.uniform(-.3, .3)) / hairs * 2 * np.pi; e = rng.uniform(-.9, .9); d = V(np.sin(e), np.cos(e) * np.sin(a), np.cos(e) * np.cos(a)); o = c + V(0, np.sin(a), np.cos(a)) * R + d * r * .96; l = rng.uniform(.045, .085); b = nrm(d + V(rng.uniform(-.3, .3), np.cos(a) * .5, -np.sin(a) * .5)); hr.append(tube([o, o + b * l], [.0085, .0022], 3, False))
    F.add(n + "hair", None, lambda s: s.base("#2a1913", "#1a0f0d", 9, .5), n, net=nets(hr), ink=0, alone=True)
wheel("frontW", at("frontW"),   .345, .100, 104, 3); wheel("rearW", at("rearW"), .320, .100, 96, 5)
# ---- the tail: the whip that real ones swim with
def whip(p):
    w = np.zeros((len(p), 6)); t = np.interp(-p[:, 2], [-q[2] for q in TAIL], np.arange(7)) - .5; i = np.floor(t).astype(int); f = t - i; n = np.arange(len(p)); w[n, i.clip(0, 5)] += 1 - f; w[n, (i + 1).clip(0, 5)] += f; return w
Q = curve(TAIL, 9); F.add("whip", None, pipe, [f"tail{i}" for i in range(6)], net=tube(Q, np.interp(np.linspace(0, 1, len(Q)), [0, .15, 1], [.040, .030, .011]), 8), ways=whip)
if __name__ == "__main__": F.build(2048, ao=.16).save("boss", sys.argv[1] if len(sys.argv) > 1 else ".")
