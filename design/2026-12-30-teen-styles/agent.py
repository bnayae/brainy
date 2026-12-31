"""Two figures with grown-up proportions, for the styles in 3D.  python agent.py street|droid QUALITY SPP [close]"""
import sys, math, os; C = os.environ.get("CITY", "../2026-12-29-first-screens/city"); sys.path.insert(0, C)
import numpy as np, bpy, kit as K, hero as HM
from mathutils import Matrix, Vector
from kit import *
from cast import tint, ramp, blend, hexa, soft, skin, curve, tube, ball, pal2, V3, chain
from hero import cap, ell, rbox, sm, cut, solid
N_ = np.linalg.norm
_solid = solid
def solid(name, *a, **k):
    try: return _solid(name, *a, **k)
    except ValueError as e: print("EMPTY", name, a[1], a[2]); return ball((0, 0, -9), .001, steel())
def along(P, pts):
    """Distance to a bent line, and how far along it the nearest point is."""
    best = s_ = None; L = 0
    for a, b in zip(pts, pts[1:]):
        a, b = V3(*a), V3(*b); d = b - a; l = N_(d); t = np.clip(((P - a) @ d) / (l * l), 0, 1); q = N_(P - a - t[..., None] * d, axis=-1); s = L + t * l
        if best is None: best, s_ = q, s
        else: k = q < best; best = np.where(k, q, best); s_ = np.where(k, s, s_)
        L += l
    return best, s_, L
HAND = math.pi
def puff(s, step, k=.62): return np.sqrt(np.sin(np.pi * s / step) ** 2 + .004) ** k
def smax(a, b, k): return -sm(-a, -b, k)
def cloth2(rough=.62, sheen=.35, grain=1.0): return material("cloth2", _cloth2, rough, sheen, grain)
def _cloth2(g, rough, sheen, grain):
    p = g.n("TexCoord").outputs["Object"]; c = g.n("Attribute", {"attribute_name": "col"}).outputs[0]
    h = g.m("ADD", g.noise(26, 5, .55, p, .8), g.m("MULTIPLY", g.noise(700, 2, .5, p), .12)); s = bsdf(g, Base_Color=c, Roughness=rough, Sheen_Weight=sheen, Sheen_Roughness=.4, Normal=g.bump(h, .004 * grain)); g.out(s.outputs[0], fog=False)
def shell(rough=.22, metal=0.0, coat=1.0): return material("shell", _shell, rough, metal, coat)
def _shell(g, rough, metal, coat):
    p = g.n("TexCoord").outputs["Object"]; c = g.n("Attribute", {"attribute_name": "col"}).outputs[0]; n = g.noise(9, 6, .65, p); s = bsdf(g, Base_Color=c, Metallic=metal, Roughness=g.m("ADD", rough - .06, g.m("MULTIPLY", n, .14)), Coat_Weight=coat, Coat_Roughness=.05); g.out(s.outputs[0], fog=False)

def shoe(ft, R, col, acc, obs):
    Q = lambda P: (P - ft) @ R; lo, hi = ft - .24, ft + .24
    up = lambda P: sm(sm(cap(Q(P), (0, .055, .02), (0, -.10, -.005), .056, .050), cap(Q(P), (0, .05, .03), (0, .055, .105), .054, .058), .05), ell(Q(P), (0, -.135, -.012), (.060, .072, .050)), .03)
    obs.append(tint(solid("upper", lambda P: np.maximum(up(P), -.045 - Q(P)[..., 2]), lo, hi, skin(.5, .2, .1, .4), .0045), lambda P: (lambda q: blend(blend(ramp(q[:, 2], (0, col), (9, col)), hexa(acc), soft(np.abs(q[:, 1] + .02 + q[:, 2] * .9) - .016, .004) * (q[:, 2] > -.03)), hexa("#15131f"), soft(q[:, 1] + .118 - .3 * q[:, 2], .004) * soft(q[:, 2] - .0, .004)))(Q(P))))
    sole = lambda P: np.maximum(up(P) - .016 - .006 * np.sin(Q(P)[..., 1] * 95) * (Q(P)[..., 2] < -.055), np.abs(Q(P)[..., 2] + .058) - .024)
    obs.append(solid("sole", sole, lo, hi, plain("#f3f1ea", .45, coat=.3), .0045)); obs.append(solid("tread", lambda P: np.maximum(up(P) - .010, np.abs(Q(P)[..., 2] + .088) - .009), lo, hi, plain(acc, .5, coat=.2), .0045))
    for i in range(4): t = i / 3; a = [ft + R @ V3(x, -.028 - t * .055, .072 - t * .032) for x in (-.034, 0, .034)]; a[1] = a[1] + R @ V3(0, 0, .012); obs.append(tube(curve(a, 8), .0055, plain("#f3f1ea", .6), "lace"))

def street(pal):
    """Hood, a face of light, a cropped puffer jacket, wide trousers with straps. Nobody's face, so anyone's."""
    obs = []; hip, chest, neck, head = V3(.03, 0, .95), V3(-.01, -.015, 1.33), V3(-.015, -.02, 1.49), V3(-.02, -.045, 1.655)
    A = {"L": [(.20, -.01, 1.425), (.335, .05, 1.20), (.245, -.07, 1.00)], "R": [(-.215, -.01, 1.42), (-.375, -.02, 1.19), (-.33, -.27, 1.225)]}
    # trousers
    LG = {"L": [(.12, .0, .90), (.175, -.03, .50), (.215, .03, .13)], "R": [(-.06, .0, .90), (-.115, -.06, .49), (-.15, -.02, .12)]}
    def legs(P):
        o = ell(P, hip + V3(0, .005, -.02), (.170, .130, .115))
        for s in "LR":
            q, t, L = along(P, LG[s]); r = np.interp(t, [0, .18, .42, .62, .74, .80], [.112, .108, .098, .100, .088, .060]); f = .010 * np.sin(t * 74 + P[..., 0] * 22) * np.exp(-((t - .70) / .09) ** 2) + .006 * np.sin(t * 60 + P[..., 1] * 30) * np.exp(-((t - .40) / .07) ** 2); g = (q - r) * .9 - f
            k = 1 if s == "L" else -1; a, m = V3(*LG[s][0]), V3(*LG[s][1]); g = sm(g, rbox(P, a * .35 + m * .65 + V3(.085 * k, .005, 0), (.055, .13, .17), .018), .012); o = sm(o, g, .035)
        return o + HM.folds(P, 17, .006, 4)
    obs.append(tint(solid("legs", legs, V3(-.36, -.3, .02), V3(.42, .3, 1.07), cloth2(.8, .3, 1.6), .0062), lambda P: blend(ramp(P[:, 2], (.05, pal["pants2"]), (1.0, pal["pants"])), hexa(pal["block2"]), soft(np.abs(P[:, 1] + .0) - .030, .004) * (np.abs(P[:, 0] - .03) > .09))))
    for s in "LR":
        a, m, f = [V3(*p) for p in LG[s]]; k = 1 if s == "L" else -1
        p = a * .35 + m * .65 + V3(.085 * k, .005, 0); obs.append(tint(solid("flap", lambda P: np.maximum(rbox(P, p + V3(.010 * k, 0, .062), (.062, .142, .050), .012), -.5), p - .2, p + .2, cloth2(.7, .3), .0045), pal2(pal["acc2"]))); obs.append(ball(p + V3(.044 * k, 0, .050), (.006, .011, .011), steel("#f0f0f0")))
        q = curve([a + V3(.10 * k, .01, .03), a + V3(.115 * k, .02, -.12), m + V3(.13 * k, .02, .06)], 14)
    # shoes
    for s, tw, dz in (("L", .55, 0), ("R", -.12, 0)): f = V3(*LG[s][2]); shoe(V3(f[0], f[1] - .02, .098), np.array(Matrix.Rotation(tw, 3, "Z")), pal["shoe"], pal["acc"], obs)
    # shirt under the jacket
    ax = (chest - hip) / N_(chest - hip); lc = lambda P, z: (hip + (chest - hip) * ((z - hip[2]) / (chest[2] - hip[2]))[..., None])
    def trunk(P): c = lc(P, P[..., 2]); q = (P - c); r = np.interp(P[..., 2], [.9, 1.05, 1.25, 1.42, 1.50], [.150, .138, .165, .160, .09]); return (np.sqrt(q[..., 0] ** 2 + (q[..., 1] / .74) ** 2) - r) * .74
    obs.append(tint(solid("shirt", lambda P: np.maximum(np.maximum(trunk(P) + HM.folds(P, 24, .004, 2), .93 - P[..., 2]), P[..., 2] - 1.50), V3(-.3, -.25, .88), V3(.3, .25, 1.55), cloth2(.8, .2), .006), pal2(pal["shirt"])))
    # the jacket: rows of down, cropped, a little open
    st = .078
    def coat(P):
        c = lc(P, P[..., 2]); q = P - c; z = P[..., 2]; r = np.interp(z, [1.02, 1.10, 1.30, 1.40, 1.46, 1.52], [.186, .204, .222, .214, .165, .125]); o = (np.sqrt(q[..., 0] ** 2 + (q[..., 1] / .78) ** 2) - r) * .78 - .026 * puff(z - 1.02 + .05 * np.abs(q[..., 0]), st) + .012
        o = sm(o, cap(P, (.10, 0, 1.415), (-.115, 0, 1.415), .088, .088) - .012, .05); o = np.maximum(o, 1.012 - z); o = np.maximum(o, z - 1.50)
        gap = .020 + .16 * np.clip(1.50 - z, 0, .5) * 0 + .05 * np.clip((1.30 - z) / .3, 0, 1); return smax(o, -(np.maximum(np.abs(q[..., 0] + .01) - gap, q[..., 1])), .012)
    def cc(P): z = P[:, 2]; b = ramp(z, (1.0, pal["coat2"]), (1.24, pal["coat"]), (1.5, pal["coat"])); b = blend(b, hexa(pal["block"]), soft(1.335 - .25 * np.abs(P[:, 0]) - z, .004)); return blend(b, hexa("#120e20"), .55 * (1 - puff(z - 1.02 + .05 * np.abs(P[:, 0]), st, .35)))
    obs.append(tint(solid("coat", coat, V3(-.36, -.32, .98), V3(.36, .32, 1.56), skin(.36, .2, .40, .30), .0052), cc))
    for x in (-1, 1): obs.append(tube([(-.012 + x * (.028 + .05 * np.clip((1.30 - z) / .3, 0, 1)), -np.interp(z, [1.02, 1.10, 1.30, 1.40, 1.47], [.150, .163, .186, .178, .135]) - .022, z) for z in np.linspace(1.02, 1.44, 20)], .0075, plain(pal["acc"], .3, metallic=.2, coat=.8), "zip"))
    # sleeves, cuffs, gloves
    for s in "LR":
        p = curve(A[s], 14); w, e = V3(*A[s][2]), V3(*A[s][1]); d = (w - e) / N_(w - e); lo = np.min(p, 0) - .15; hi = np.max(p, 0) + .15
        def slv(P): q, t, L = along(P, p); return np.maximum((q - np.interp(t / L, [0, .4, .55, .9, 1], [.084, .076, .072, .068, .056]) - .018 * puff(t, .066) + .008) * .9, (P - w) @ d + .045)
        def sc(P): q, t, L = along(P, p); u = t / L; b = blend(ramp(u, (0, pal["coat"]), (1, pal["coat"])), hexa(pal["block"]), soft(np.abs(u - .40) - .075, .008)); return blend(b, hexa("#120e20"), .5 * (1 - puff(t, .066, .35)))
        obs.append(tint(solid("sleeve", slv, lo, hi, skin(.36, .2, .40, .30), .005), sc)); obs.append(tint(solid("cuff", lambda P: cap(P, w - d * .052, w - d * .016, .047, .043) + .0014 * np.sin(np.arctan2((P - w)[..., 0], (P - w)[..., 1]) * 34), w - .12, w + .12, cloth2(.8, .3), .004), pal2("#1b1828")))
        kind = "cup" if s == "R" else "soft"; tw = np.array(Matrix.Rotation(HAND if s == "R" else 0, 3, Vector(d))); S = 1.12
        obs.append(tint(solid("glove", lambda P: np.minimum(HM.hand((w + (P - w) @ tw) / S, w / S, e / S, kind, 1 if s == "L" else -1) * S, cap(P, w - d * .02, w + d * .03, .034, .036)), w - .24, w + .24, skin(.55, .2, .15, .5), .0042), lambda P: blend(pal2("#211d33")(P), hexa(pal["acc"]), soft(.105 - (P - w) @ d, .004) * .0)))
    # hood
    Rn = np.array(Matrix.Rotation(.16, 3, "Z") @ Matrix.Rotation(.10, 3, "X")); T = lambda P: (P - head) @ Rn; H = lambda v: head + Rn @ V3(*v)
    op = lambda q: ell(q, (0, -.235, -.012), (.103, .22, .128))
    def hood(P):
        q = T(P); o = ell(q, (0, .035, .012), (.142, .165, .172)); o = sm(o, ell(q, (0, .12, .085), (.085, .10, .085)), .07); o = sm(o, cap(q, (0, -.09, .135), (0, .05, .165), .035, .05), .05); o = sm(o, cap(P, neck + V3(0, .03, -.02), head + V3(0, .05, -.07), .118, .10), .06); o = sm(o, ell(P, neck + V3(0, .01, -.035), (.150, .125, .055)), .05)
        o = o - .006 * np.sin(P[..., 2] * 90 + 8 * np.abs(q[..., 0]) * 9) * np.exp(-((P[..., 2] - 1.53) / .035) ** 2); return cut(o + HM.folds(P, 20, .0035, 7), op(q), .018)
    obs.append(tint(solid("hood", hood, head - V3(.24, .24, .27), head + V3(.24, .30, .26), cloth2(.8, .45, 1.4), .0052), lambda P: blend(blend(ramp(P[:, 2], (1.45, pal["hood2"]), (1.85, pal["hood"])), hexa(pal["acc"]), soft(np.abs(op(T(P)) - .017) - .0055, .006)), hexa("#0c0a16"), soft(op(T(P)) - .004, .004))))
    # a neck warmer pulled up over the nose, and wide goggles
    def gait(P):
        q = T(P); o = ell(q, (0, .0, -.015), (.104, .132, .135)); o = sm(o, ell(q, (0, -.092, -.034), (.026, .036, .030)), .035); o = o - .0035 * np.sin(q[..., 2] * 150 + 5 * np.cos(q[..., 0] * 22)) * np.exp(-((q[..., 2] + .075) / .045) ** 2); return o
    obs.append(tint(solid("gaiter", gait, head - .19, head + .19, cloth2(.8, .4, 1.2), .0038), lambda P: (lambda q: blend(ramp(q[:, 2], (-.12, pal["warm2"]), (.0, pal["warm"])), hexa("#f4f2ff"), soft(np.abs(((q[:, 0] * 26 + 40) % 1) - .5) * .038 - .006, .002) * soft(np.abs(q[:, 2] + .062) - .020 - .012 * np.sin(q[:, 0] * 81), .003)))(T(P))))
    gz = lambda q: .024 + .10 * np.abs(q[..., 0]) * 0
    def gog(P, g=0.0): q = T(P); x, z = q[..., 0], q[..., 2] - .026; e = (np.abs(x / .098) ** 3.2 + np.abs((z + .10 * np.abs(x)) / .050) ** 3.2) ** (1 / 3.2); e = e + .55 * np.maximum(0, .020 - np.abs(x)) * (z < 0) / .020 * np.clip(-z / .05, 0, 1); o = np.maximum((e - 1) * .05, ell(q, (0, .0, .02), (.122, .160, .175)) - g); return np.maximum(o, -ell(q, (0, .0, -.005), (.090, .118, .12)))
    obs.append(tint(solid("frame", lambda P: smax(gog(P), -(gog(P, .02) + .0095), .004), head - .20, head + .20, shell(.3, 0, .8), .0036), pal2(pal["acc"]))); obs.append(solid("lens", lambda P: np.maximum(gog(P, -.004) + .0075, T(P)[..., 1] + .02), head - .20, head + .20, HM.visor_mat(), .0036))
    lens = lambda P: gog(P, -.004) + .0075
    def front(x, z): y = np.linspace(-.22, .0, 900); Q = np.stack([np.full_like(y, x), y, np.full_like(y, z)], -1); d = lens(head + Q @ Rn.T); return H((x, y[int(np.argmax(d < 0))] - .0014, z))
    lt = light(pal["eye"], 2.4)
    for k in (-1, 1):
        O = [(k * x, z) for x, z in ((.030, .012), (.030, .034), (.064, .036), (.066, .022), (.052, .012))]; cx = np.mean(O, 0); m = len(O) * 4; ring = [cx + (np.array(a) + (np.array(b) - a) * t - cx) * f for f in (1, .66, .33) for a, b in zip(O, O[1:] + O[:1]) for t in (0, .25, .5, .75)]; me = bpy.data.meshes.new("eye"); V = [tuple(front(*p)) for p in ring] + [tuple(front(*cx))]
        me.from_pydata(V, [], [(r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m, (r + 1) * m + i) for r in range(2) for i in range(m)] + [(2 * m + i, 2 * m + (i + 1) % m, 3 * m) for i in range(m)]); me.materials.append(lt); obs.append(bpy.data.objects.new("eye", me))
    # a small shape of light over the open hand: today's puzzle
    hx = V3(*A["R"][2]) + V3(.015, -.095, .165); r = .078; g = (1 + 5 ** .5) / 2; V = [V3(*v) / N_(V3(*v)) for v in ((-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1))]
    FF = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    cs = ("#35f0ff", "#ffd21f", "#ff4fa0", "#8f5bff"); ms = [light(c, 1.25) for c in cs]
    for i, f in enumerate(FF): me = bpy.data.meshes.new("gem"); n = sum(V[k] for k in f) / 3; me.from_pydata([tuple(hx + (V[k] * .92 + n * .10) * r) for k in f], [], [(0, 1, 2)]); me.materials.append(ms[(i * 7) % 4]); obs.append(bpy.data.objects.new("gem", me))
    obs.append(ball(hx, r * .80, plain("#1b1440", .2, coat=1.0)))
    # headphones, bag strap, a patch
    b = Build("gear"); M = plain(pal["acc2"], .25, coat=1.0); D = plain("#15131f", .4, coat=.4)
    for k in (-1, 1): a, c = H((k * .128, .03, .0)), H((k * .182, .03, .0)); u = c - a; b.cyl(D, tuple(a), tuple(a + u * .5), .050, .052, n=40); b.cyl(M, tuple(a + u * .5), tuple(c), .052, .042, n=40); b.cyl(light(pal["eye"], 2.2), tuple(c), tuple(c + u * .03), .030, n=40); b.cyl(D, tuple(c), tuple(c + u * .06), .016, n=32)
    ring = [H((math.cos(t) * .160, .03, .02 + math.sin(t) * .186)) for t in np.linspace(.0, math.pi, 30)]; obs.append(tube(ring, .0135, M, "band"))
    st_ = [(-.13, .10, 1.50), (-.12, -.06, 1.515), (-.075, -.185, 1.38), (.04, -.215, 1.20), (.15, -.18, 1.05), (.20, -.04, .98)]; q = curve(st_, 40)
    for o_ in (-.014, -.005, .005, .014): obs.append(tube([(p[0] + o_ * .7, p[1] - .018, p[2] + o_ * .7) for p in q], .0062, D, "strap"))
    b.done(.002, 2)
    return obs
_t = tint
def tint(o, fn): return o if o.name.startswith("ball") else _t(o, fn)
def droid():
    """An android with a crest of light. Hard shells, dark glass, stickers from the city's walls."""
    obs = []; hd = V3(0, -.01, 1.66); Rn = np.array(Matrix.Rotation(-.10, 3, "Z") @ Matrix.Rotation(.07, 3, "X") @ Matrix.Rotation(.07, 3, "Y")); T = lambda P: (P - hd) @ Rn; H = lambda v: hd + Rn @ V3(*v); lo, hi = hd - .24, hd + .24; W, G, D = "#23213a", "#9aa0c8", "#0b0a14"
    def skull(q):
        a = np.abs(q[..., 0]); o = ell(q, (0, .012, .010), (.116, .146, .148)); o = smax(o, a * .90 - q[..., 2] * .44 - .112, .010); o = smax(o, -q[..., 1] * .80 - q[..., 2] * .60 - .132, .012); o = smax(o, a - .106, .012); return smax(o, -q[..., 2] - .128, .02)
    def fz(q): x, z = np.abs(q[..., 0]), q[..., 2] + .008; return np.maximum(np.maximum(np.maximum(x - .080 - .10 * z, z - .070 + .22 * x), -z - .078 + .62 * np.maximum(0, x - .030)), q[..., 1] + .02)
    groove = lambda o, d, w=.0016, k=.0045: np.maximum(o, np.minimum(k - np.abs(o) * 0 + o * 0 - (-o), 9) * 0 + np.where(np.abs(d) < w, o + k, o))
    def shellf(P):
        q = T(P); o = skull(q); o = smax(o, -(np.maximum(fz(q), -(o + .016))), .003); a = np.abs(q[..., 0])
        for d in (a - .034 - .0 * q[..., 2], (q[..., 1] - .050 + .35 * q[..., 2]), (q[..., 2] + .070 - .2 * q[..., 1]) * np.where(q[..., 1] > -.02, 1, 9)): o = np.where((np.abs(d) < .0015) & (fz(q) > .012), o + .004, o)
        return o
    obs.append(tint(solid("skull", shellf, lo, hi, shell(.34, .25, .55), .0023), lambda P: (lambda q: blend(blend(blend(pal2(W)(P), hexa("#ff5a1f"), soft(np.abs(q[:, 0]) - .034, .0035) * (fz(q) > .008)), hexa("#12b8a6"), soft(-(q[:, 1] - .050 + .35 * q[:, 2]), .005)), hexa(D), soft(np.abs(fz(q) - .004) - .003, .003) * 0 + soft(fz(q) - .003, .0035)))(T(P))))
    glassf = lambda P: np.maximum(skull(T(P)) + .010, fz(T(P)) - .004); obs.append(solid("glass", glassf, lo, hi, plain("#07060f", .06, coat=1.0, spec=.9), .0032))
    def front(x, z): y = np.linspace(-.24, .0, 900); Q = np.stack([np.full_like(y, x), y, np.full_like(y, z)], -1); d = glassf(hd + Q @ Rn.T); return H((x, y[int(np.argmax(d < 0))] - .0016, z))
    cy, mg, yl = "#35f0ff", "#ff3fa4", "#ffd21f"
    for k in (-1, 1): obs.append(tube([front(k * x, z) for x, z in curve([(.020, .004), (.034, .014), (.060, .022)], 10)], [.0052 * v for v in np.interp(np.linspace(0, 1, 21), [0, .1, .9, 1], [.7, 1, 1, .7])] if False else .0050, light(cy, 2.6), "eye")); obs.append(tube([front(k * x, z) for x, z in ((.026, -.006), (.054, .004))], .0022, light(cy, 1.6), "eye2"))
    obs.append(tube([front(x, z) for x, z in curve([(-.012, -.046), (.010, -.048), (.028, -.038)], 10)], .0026, light(yl, 1.8), "smirk"))
    # the crest: blades of light
    n = 13
    for i in range(n):
        t = i / (n - 1); a = math.radians(-42 + t * 170); r0, h = .137, (.085 + .075 * math.sin(math.pi * min(1, t * 1.25)) ** 1.2) * (1 - .35 * max(0, t - .7) / .3); lean = .55; dr = V3(0, math.sin(a), math.cos(a)); up = V3(0, math.sin(a + lean), math.cos(a + lean)); c0 = V3(0, .012, .010) + dr * r0
        col = "#%02x%02x%02x" % tuple(int(round(v * .80)) for v in (np.array([255, 30, 140]) * (1 - t) + np.array([40, 90, 255]) * t if t > .5 else np.array([255, 120, 10]) * (1 - 2 * t) + np.array([255, 30, 140]) * 2 * t)); w = .0085
        side = V3(1, 0, 0); f = np.cross(side, up); q0 = [c0 - f * .0115 - up * .01, c0 + f * .0115 - up * .01, c0 + f * .0095 + up * h * .82, c0 - f * .001 + up * h, c0 - f * .0115 + up * h * .88]
        for sx, wd, m in ((0, w * .72, plain(col, .38, coat=.3, em=.35)),):
            me = bpy.data.meshes.new("blade"); V = [tuple(H(p + side * k * wd)) for k in (-1, 1) for p in q0]; me.from_pydata(V, [], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(j, (j + 1) % 5 + 0, (j + 1) % 5 + 5, j + 5) for j in range(5)]); me.materials.append(m); ob = bpy.data.objects.new("blade", me); bv = ob.modifiers.new("b", "BEVEL"); bv.width = .002; bv.segments = 2; obs.append(ob)
    b = Build("ears"); M = plain(G, .25, metallic=.9); D_ = plain(D, .4, coat=.5)
    for k in (-1, 1):
        a, c = H((k * .098, .020, -.004)), H((k * .150, .020, -.004)); u = c - a; b.cyl(D_, tuple(a), tuple(a + u * .45), .046, .048, n=48); b.cyl(plain("#ff5a1f", .25, coat=1.0), tuple(a + u * .45), tuple(c), .048, .040, n=48); b.cyl(light(cy, 2.4), tuple(c), tuple(c + u * .04), .030, n=48); b.cyl(D_, tuple(c), tuple(c + u * .10), .022, n=48)
        obs.append(tube(curve([H((k * .112, .055, .03)), H((k * .135, .090, .10)), H((k * .140, .130, .20))], 12), [.008 - .005 * i / 24 for i in range(25)], M, "aerial")) if k > 0 else None
    # neck: rings and two pistons
    nk = [V3(0, .030, z) for z in np.linspace(1.40, 1.585, 12)]
    for i, p in enumerate(nk): b.cyl(D_ if i % 2 else M, tuple(p), tuple(p + V3(0, -.001, .012)), .062 - .001 * i, n=48)
    b.cyl(D_, (0, .03, 1.38), (0, .02, 1.60), .052, n=40)
    for k in (-1, 1): b.cyl(M, (k * .052, -.055, 1.42), (k * .040, -.050, 1.57), .0085, n=20); b.cyl(plain("#ff5a1f", .3, coat=.8), (k * .055, -.058, 1.40), (k * .048, -.054, 1.49), .013, n=20)
    # body: a bomber jacket over shells
    def torso(P):
        z = P[..., 2]; r = np.interp(z, [.95, 1.10, 1.28, 1.40, 1.45], [.165, .185, .225, .200, .13]); o = (np.sqrt(P[..., 0] ** 2 + ((P[..., 1] - .01) / .70) ** 2) - r) * .72; o = sm(o, cap(P, (.13, .01, 1.375), (-.13, .01, 1.375), .092, .092), .05); return np.maximum(o, .90 - z)
    def vest(P):
        x, z = np.abs(P[..., 0]), P[..., 2]; o = torso(P) - .020; o = smax(o, x * .96 + z * .28 - .582, .012); o = smax(o, -(np.maximum(x - .020 - .34 * np.maximum(0, z - 1.16), P[..., 1])), .006); return smax(o, z - 1.452, .01) + HM.folds(P, 20, .0045, 5)
    obs.append(tint(solid("core", lambda P: np.where(np.abs(P[..., 2] - 1.25) < .0018, torso(P) + .004, np.where(np.abs(P[..., 0]) < .0018, torso(P) + .004, torso(P))), V3(-.34, -.28, .92), V3(.34, .30, 1.50), shell(.28, .1, .8), .0046), lambda P: blend(pal2("#2b2850")(P), hexa("#3d3870"), soft(1.31 - P[:, 2], .007))))
    obs.append(tint(solid("vest", vest, V3(-.36, -.30, .92), V3(.36, .32, 1.50), cloth2(.7, .35, 1.4), .0046), lambda P: blend(ramp(P[:, 2], (1.0, "#15112c"), (1.4, "#2a2450")), hexa("#ff4a12"), soft(np.abs(np.abs(P[:, 0]) - .028 - .34 * np.maximum(0, P[:, 2] - 1.16)) - .009, .007) * (P[:, 1] < 0))))
    def col_(P):
        q = P - V3(0, .025, 1.445); h = q[..., 2] - .10 * q[..., 1]; r = np.sqrt(q[..., 0] ** 2 + (q[..., 1] / .92) ** 2) - .118 - .30 * h; o = np.maximum(np.abs(r) - .010, np.abs(h - .018) - .048 - .10 * np.maximum(0, q[..., 1])); return smax(o, -(np.maximum(np.abs(q[..., 0]) - .030 - .55 * np.maximum(0, h + .02), q[..., 1])), .006)
    obs.append(tint(solid("collar", col_, V3(-.24, -.2, 1.34), V3(.24, .26, 1.60), cloth2(.7, .4), .0036), lambda P: blend(pal2("#2a2450")(P), hexa("#ff4a12"), soft(1.490 + .10 * (P[:, 1] - .025) - P[:, 2] - 0 + .0, .006) * 0 + soft(-(P[:, 2] - 1.445 - .10 * (P[:, 1] - .025) - .056), .006))))
    b.cyl(plain("#14121f", .3, coat=1.0), (0, -.135, 1.225), (0, -.158, 1.225), .046, n=6); b.cyl(light("#35f0ff", 1.5), (0, -.157, 1.225), (0, -.1595, 1.225), .038, n=6); b.cyl(plain("#14121f", .3, coat=1.0), (0, -.159, 1.225), (0, -.161, 1.225), .029, n=6)
    for k in (-1, 1):   # arms
        S0, E0 = V3(k * .262, .012, 1.345), V3(k * .345, .02, 1.02); d = (E0 - S0) / N_(E0 - S0)
        def pad(P): o = ell(P, S0 + V3(k * .012, 0, .006), (.098, .104, .104)); o = smax(o, k * (P[..., 0] - S0[0]) * -.80 - .60 * (P[..., 2] - S0[2]) - .030, .008); return np.where(np.abs((P - S0) @ d - .030) < .0017, o + .004, o)
        obs.append(tint(solid("pad", pad, S0 - .15, S0 + .15, shell(.24, .05, .9), .0036), lambda P: blend(pal2(W if k < 0 else "#ff4a12")(P), hexa("#ff4a12" if k < 0 else W), soft(np.abs((P - S0) @ d - .050) - .012, .005))))
        obs.append(tint(solid("arm", lambda P: cap(P, S0, E0, .058, .050) - .0035 * np.sin(((P - S0) @ d) * 330), np.minimum(S0, E0) - .1, np.maximum(S0, E0) + .1, shell(.35, .3, .4), .0042), pal2("#2a2742")))
    for f, x, z, s_, r_ in (("lightning", -.115, 1.235, .085, .2), ("smile", .118, 1.225, .080, -.15)):
        if os.path.exists(C + "/tex/" + f + ".png"):
            with b.push(x, -.196, z, ry=r_): b.pic(image(f, rough=.5), (0, 0, 0), s_, s_, sink=0)
    obs += b.done(.0012, 2)
    return obs
PAL = dict(coat="#ff5a1f", coat2="#ff3d3d", block="#1f1b3a", block2="#20c5b5", pants="#2a2744", pants2="#1d1a33", shirt="#e9e6df", hood="#20c5b5", hood2="#12857f", acc="#ffd21f", warm="#6a2be0", warm2="#2a1670", acc2="#7a35ff", shoe="#7a35ff", eye="#35f0ff")
def put(obs):
    s = bpy.context.scene.collection
    for o in obs:
        if o.name not in s.objects and o.name not in bpy.context.scene.objects: s.objects.link(o)
if __name__ == "__main__":
    who, q, spp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); close = "close" in sys.argv; K.VIEW = "Khronos PBR Neutral"; K.reset(); K.sky(16, 215, .4, .05, .6, "#ffb070", 1.5)
    if who == "street":
        put(street(PAL)); K.spot((-1.7, -2.2, 2.9), 1.2, "#fff0e0", 115, (0, 0, 1.35)); K.spot((1.5, 1.1, 2.1), .8, "#ff3f98", 170, (0, 0, 1.4)); K.spot((-1.6, 1.0, 2.2), .8, "#25a8ff", 170, (0, 0, 1.4)); K.spot((1.4, -2.2, .9), 1.4, "#8f7bff", 26, (0, 0, 1.2)); K.size(960, 1200, q)
        K.camera((-.62, -4.2, 1.0), (-.03, 0, 1.385), 14.2) if not close else K.camera((-.45, -3.4, 1.45), (-.02, -.05, 1.56), 11)
    else:
        put(droid()); K.spot((-1.5, -1.9, 2.7), 1.0, "#fff4e8", 95, (0, 0, 1.55)); K.spot((1.3, .9, 2.1), .7, "#ff3f98", 130, (0, 0, 1.55)); K.spot((-1.4, .9, 2.0), .7, "#25a8ff", 130, (0, 0, 1.55)); K.spot((1.5, -1.9, 1.2), 1.2, "#8f7bff", 20, (0, 0, 1.5)); K.size(960, 1200, q)
        K.camera((1.0, -3.6, 1.46), (.0, 0, 1.625), 9.9) if not close else K.camera((.9, -3.4, 1.60), (0, .01, 1.725), 7.6)
    K.shoot(f"{who}{'-close' if close else ''}.png", spp, 0.0, "None", True)
