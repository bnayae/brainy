"""Three takes on one idea, a mix of a kid and a robot, from more kid to more robot:
"wave" is a kid with hair of light and a lens, "lamp" is a hooded kid whose face is a screen, "bee" is a robot whose outline is the letter b.
Soft solids, like the city's explorer. One unit is the size of a head; they face -Y."""
import math, numpy as np, bpy
from mathutils import Matrix, Vector
from kit import *
import kit as K, hero as HM
from hero import cap, ell, rbox, sm, cut, solid
V3 = lambda *a: np.array(a, float)
def hexa(h): return np.array(rgb(h)[:3])
def _skin(g, rough, sheen, coat, grain):
    p = g.n("TexCoord").outputs["Object"]; c = g.n("Attribute", {"attribute_name": "col"}).outputs[0]
    s = bsdf(g, Base_Color=c, Roughness=rough, Sheen_Weight=sheen, Sheen_Roughness=.35, Coat_Weight=coat, Coat_Roughness=.12, Subsurface_Weight=.12, Subsurface_Scale=.08, Normal=g.bump(g.noise(60, 3, .6, p), .004 * grain)); g.out(s.outputs[0], fog=False)
def skin(rough=.42, sheen=.3, coat=.25, grain=1.0): return material("skin", _skin, rough, sheen, coat, grain)
def tint(o, fn):
    """Colours a solid point by point. fn takes N x 3 points and returns N x 3 colours."""
    n = len(o.data.vertices); P = np.empty(n * 3); o.data.vertices.foreach_get("co", P); C = np.ones((n, 4)); C[:, :3] = fn(P.reshape(-1, 3))
    a = o.data.color_attributes.new("col", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", C.ravel()); return o
def ramp(t, *stops):
    xs = [s[0] for s in stops]; cs = np.array([hexa(s[1]) for s in stops]); return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1)
def blend(a, b, f): return a + (b - a) * np.clip(f, 0, 1)[..., None]
def soft(d, w=.02): return .5 - d / w / 2
def chain(P, pts, rs, flat=None):
    o = None
    for (a, b), (r, s) in zip(zip(pts, pts[1:]), zip(rs, rs[1:])): c = cap(P, a, b, r, s, flat); o = c if o is None else np.minimum(o, c)
    return o
def curve(ctrl, n=28):
    """A smooth path through the given points."""
    c = [2 * np.array(ctrl[0]) - ctrl[1]] + [np.array(x, float) for x in ctrl] + [2 * np.array(ctrl[-1]) - ctrl[-2]]; out = []; m = len(ctrl) - 1
    for i in range(n + 1):
        u = min(i / n * m, m - 1e-6); k = int(u); t = u - k; a, b, d, e = c[k:k + 4]; out.append(.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t ** 2 + (3 * b - a - 3 * d + e) * t ** 3))
    return out
def tube(pts, r, mat, name="tube"):
    q = bpy.data.curves.new(name, "CURVE"); q.dimensions = "3D"; q.bevel_depth = 1; q.bevel_resolution = 6; q.use_fill_caps = True; s = q.splines.new("POLY"); s.points.add(len(pts) - 1)
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = r[i] if hasattr(r, "__len__") else r
    s.use_smooth = True; q.materials.append(mat); return bpy.data.objects.new(name, q)
def ball(c, r, mat): m = bpy.data.meshes.new("ball"); import bmesh; b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=40, v_segments=24, radius=1); b.to_mesh(m); b.free(); m.shade_smooth(); m.materials.append(mat); o = bpy.data.objects.new("ball", m); o.matrix_world = Matrix.Translation(tuple(c)) @ Matrix.Diagonal((*(r if hasattr(r, "__len__") else (r, r, r)), 1)); return o
def onto(fn, x, z, y0=-2.2, y1=.4, out=0.0):
    """The point where a look straight at the face meets it."""
    y = np.linspace(y0, y1, 1300); P = np.stack([np.full_like(y, x), y, np.full_like(y, z)], -1); d = fn(P); i = int(np.argmax(d < 0)); return V3(x, y[i] - out, z)
WHITE = lambda: plain("#fdfcf8", .16, coat=1.0)
def eye(c, r, look, iris, lid=None, lidcol=None, big=1.0, low=None):
    """An eyeball with an iris that looks somewhere, and a lid (height, tilt). big widens the pupil."""
    c = np.array(c, float); r = np.array(r if hasattr(r, "__len__") else (r, r, r), float); g = V3(look[0], -1, look[1]); g /= np.linalg.norm(g); h = c + g * r; a = r.min(); lo, hi = c - r * 1.2, c + r * 1.2; out = []
    out.append(solid("white", lambda P: ell(P, c, r), lo, hi, WHITE(), a / 34)); dst = lambda P: np.linalg.norm(P - h, axis=-1)
    o = solid("iris", lambda P: np.maximum(ell(P, c, r * 1.012), dst(P) - a * .66), lo, hi, skin(.12, 0, 1.0, 0), a / 60)
    tint(o, lambda P: blend(ramp(P[:, 2] - h[2], (-a * .6, iris[0]), (a * .5, iris[1])), hexa("#0b0a18"), np.maximum(soft(dst(P) - a * .42 * big, a * .04), soft(a * .60 - dst(P), a * .06)))); out.append(o)
    k = h + V3(-a * .20, -a * .16, a * .26); out.append(ball(k, (a * .15, a * .06, a * .17), light("#ffffff", 3.2))); k = h + V3(a * .20, -a * .12, -a * .20); out.append(ball(k, (a * .065, a * .04, a * .065), light("#ffffff", 2.4)))
    for L, s in ((lid, 1), (low, -1)):
        if L is None: continue
        o = solid("lid", lambda P: cut(ell(P, c, r * 1.085), s * (-(P[..., 2] - c[2] - L[0] * r[2] - L[1] * (P[..., 0] - c[0]))) * -1 if False else np.where(True, s * ((P[..., 2] - c[2]) - L[0] * r[2] - L[1] * (P[..., 0] - c[0])), 0), .02) if False else np.maximum(ell(P, c, r * 1.085), -s * ((P[..., 2] - c[2]) - L[0] * r[2] - L[1] * (P[..., 0] - c[0]))), lo, hi, skin(), a / 34); tint(o, lidcol); out.append(o)
    return out
def smile(fn, c, w, bend, mat, r=.035, tilt=0.0, n=30):
    """A mouth drawn on the face: bend up is a smile. The corners are a little thicker."""
    pts = []; rs = []
    for i in range(n + 1): t = i / n * 2 - 1; x = c[0] + t * w; z = c[1] + bend * (t * t) + tilt * t; pts.append(onto(fn, x, z)); rs.append(r * (1.25 - .45 * (1 - t * t)))
    return [tube(pts, rs, mat, "mouth")]
def grin(c, w, h):
    """The opening of a laughing mouth, as a solid to cut from the head."""
    return lambda P: np.maximum(ell(P, (c[0], c[1], c[2] + h * .55), (w, .52, h * 1.5)), P[..., 2] - c[2] - h * .35 - .28 * ((P[..., 0] - c[0]) / w) ** 2 * h)
def inside(G, head, c, w, h):
    """A tongue and a row of teeth that stay inside the mouth and follow the face."""
    lo, hi = V3(c[0] - w - .1, -1.4, c[2] - 1.1 * h - .1), V3(c[0] + w + .1, -.2, c[2] + h + .1)
    t = solid("tongue", lambda P: np.maximum(np.maximum(ell(P, (c[0], c[1] + .30, c[2] - h * .74), (w * .62, .34, h * .52)), G(P) + .004), head(P) + .05), lo, hi, skin(.3, 0, .8, 0), .014)
    e = solid("teeth", lambda P: np.maximum(np.maximum(G(P) + .008, np.abs(head(P) + .085) - .045), c[2] + h * .02 + .28 * ((P[..., 0] - c[0]) / w) ** 2 * h - P[..., 2]), lo, hi, WHITE(), .012); return [tint(t, pal2("#ff5d86")), e]

ARMS = {"wave": dict(R=((-.60, -.05, 1.00), (-1.06, -.10, .98), (-1.46, -.34, 1.52), "soft", 1.35), L=((.60, -.05, 1.00), (.96, -.02, .74), (.74, -.40, .52), "fist", 0)),
        "point": dict(R=((-.60, -.05, 1.00), (-1.04, -.10, .92), (-1.42, -.36, 1.50), "point", 1.2), L=((.60, -.05, 1.00), (.98, .02, .74), (.78, -.40, .50), "fist", 0)),
        "oops": dict(R=((-.60, -.05, 1.00), (-1.00, -.02, .76), (-1.38, -.42, .98), "soft", .2), L=((.60, -.05, 1.00), (1.00, -.02, .76), (1.38, -.42, .98), "soft", -.2)),
        "walk": dict(R=((-.60, -.05, 1.00), (-1.04, -.12, .98), (-1.42, -.42, 1.50), "soft", 1.35), L=((.60, -.05, 1.00), (.92, .22, .78), (.94, .10, .36), "fist", 0))}
G0 = -.27   # where the ground is, under a figure
LEGS = {"stand": ((-.27, -.02, -.10, -.22), (.27, -.06, -.10, .22)), "walk": ((-.24, -.62, .02, -.1), (.26, .44, -.05, .12))}
def figure(pose, legs, top, sleeve, trim, trousers, shoe, stripe, gloves=None, hose=()):
    """The body they share: a short trunk in a sweatshirt, round arms, big hands, big shoes. top, sleeve and trousers colour points."""
    A, L = ARMS[pose], LEGS[legs]; out = []; fold = lambda P, f, a, s: HM.folds(P, f, a, s)
    o = solid("top", lambda P: np.maximum(sm(cap(P, (0, 0, .52), (0, 0, 1.0), .54, .50, (1, .80, 1)), cap(P, (-.42, 0, 1.04), (.42, 0, 1.04), .27, .27), .12) + fold(P, 9, .012, 3) - .012 * np.sin(P[..., 2] * 26 + P[..., 0] * 5) * np.exp(-((P[..., 2] - .52) / .14) ** 2), .34 - P[..., 2]), V3(-1, -.8, .2), V3(1, .8, 1.7), skin(.85, .5, 0, 3), .02); out.append(tint(o, top))
    o = solid("hem", lambda P: np.maximum(cap(P, (0, 0, .30), (0, 0, .42), .535, .55, (1, .80, 1)) + .008 * np.sin(np.arctan2(P[..., 1], P[..., 0]) * 60), np.abs(P[..., 2] - .36) - .065), V3(-.8, -.8, .1), V3(.8, .8, .7), skin(.8, .4, 0, 2), .016); out.append(tint(o, trim))
    for s, sg in (("R", -1), ("L", 1)):
        a, e, w, kind, tw = A[s]; a, e, w = V3(*a), V3(*e), V3(*w); d = (w - e) / np.linalg.norm(w - e); p = curve([a, e, w], 12); lo = np.minimum(np.minimum(a, e), w) - .42; hi = np.maximum(np.maximum(a, e), w) + .42; t = lambda P: (P - w) @ d
        RB = s in hose; f = (lambda P: np.maximum(chain(P, p, [.165] * 13) - .022 * np.sin(np.minimum(np.linalg.norm(P - a, axis=-1), 9) * 46), t(P) + .10)) if RB else lambda P: np.maximum(chain(P, p, np.linspace(.235, .185, 13)) + fold(P, 10, .012, 5) - .012 * np.sin(t(P) * 34) * np.exp(-((t(P) + .25) / .16) ** 2), t(P) + .10); out.append(tint(solid("sleeve", f, lo, hi, skin(.35, .1, .4, 0) if RB else skin(.85, .5, 0, 3), .017), pal2("#cfd6f2") if RB else sleeve))
        out.append(tint(solid("cuff", lambda P: cap(P, w - d * .11, w - d * .04, .175, .165), w - .4, w + .4, skin(.8, .4, 0, 2), .014), trim)); S = 4.3; g = (gloves or {}).get(s) or pal2("#fbfaf5"); TW = np.array(Matrix.Rotation(-tw, 3, Vector(d)))
        out.append(tint(solid("hand", lambda P: np.minimum(HM.hand((w + (P - w) @ TW) / S, w / S, e / S, kind, 1 if s == "L" else -1) * S, cap(P, w - d * .05, w + d * .14, .13, .13)), w - .95, w + .95, skin(.4, .2, .3, 0), .018), g))
    for (x, y, z, turn), sg in zip(L, (-1, 1)):
        hip = V3(.25 * sg, 0, .42); kn = V3(x * 1.05, y * .5 - .08, .20); ft = V3(x, y, z); R = np.array(Matrix.Rotation(turn, 3, "Z")); up = .0 if y > -.3 else -.35; R = R @ np.array(Matrix.Rotation(up, 3, "X")); Q = lambda P: (P - ft) @ R
        out.append(tint(solid("leg", lambda P: chain(P, [hip, kn, ft + V3(0, .04, .06)], (.24, .215, .19)) + fold(P, 12, .014, 8), np.minimum(hip, ft) - .4, np.maximum(hip, ft) + .4, skin(.85, .3, 0, 3), .02), trousers))
        U = lambda P: sm(sm(cap(Q(P), (0, .10, .02), (0, -.30, -.01), .205, .19), cap(Q(P), (0, .10, .05), (0, .10, .20), .20, .20), .08), ell(Q(P), (0, -.36, -.01), (.225, .23, .165)), .06)
        lo, hi = ft - .75, ft + .75; out.append(tint(solid("shoe", lambda P: np.maximum(U(P), -.09 - Q(P)[..., 2]), lo, hi, skin(.35, .1, .5, 0), .016), shoe)); out.append(solid("sole", lambda P: np.maximum(U(P) - .035, np.abs(Q(P)[..., 2] + .085) - .058), lo, hi, plain("#ffffff", .4, coat=.4), .016)); out.append(solid("stripe", lambda P: np.maximum(U(P) - .012, np.maximum(np.abs(Q(P)[..., 1] + .10 + Q(P)[..., 2] * .7) - .042, .0 - Q(P)[..., 2] - .03)), lo, hi, plain(stripe, .3, coat=.6), .012))
    return out
def cans(c, r, wide, col, glow, b, tilt=0.0):
    """Headphones: a band over the head and two round cups that light up."""
    c = np.array(c, float); M = plain(col, .22, coat=1.0); D = plain("#17152a", .5, coat=.3); ring = [c + V3(math.cos(t) * wide, tilt * math.sin(t), math.sin(t) * r) for t in [math.pi * i / 40 for i in range(41)]]; out = [tube(ring, .085, M, "band")]
    for k in (-1, 1):
        a = c + V3(k * wide * .90, 0, 0); X = V3(k, 0, 0); p = lambda t: tuple(a + X * t); b.cyl(D, p(0), p(.14), .36, .37, n=48); b.cyl(M, p(.14), p(.30), .37, .30, n=48); b.cyl(light(glow, 1.6), p(.30), p(.315), .215, n=48); b.cyl(M, p(.30), p(.34), .15, n=48)
    return out

def bee(mood="happy", pose="wave", legs="stand", body=True):
    """A robot whose outline is the letter b. The stem is a gauge that fills with light as you learn."""
    z = 2.12; out = []; ear = {"happy": [(-.70, .02, z - .62), (-.72, .02, z + .5), (-.74, .02, z + 1.25), (-.80, -.02, z + 1.98)], "curious": [(-.70, .02, z - .62), (-.72, .02, z + .5), (-.70, .02, z + 1.3), (-.62, -.10, z + 2.10)], "oops": [(-.70, .02, z - .62), (-.74, .02, z + .5), (-.86, -.02, z + 1.22), (-1.36, -.18, z + 1.44), (-1.74, -.30, z + 1.02)]}[mood]; E = curve(ear, 26); rs = np.full(27, .335)
    m = (.145, -.88, z - .36); w, h = .36, .26; G = grin(m, w, h) if mood == "happy" else None
    def head(P):
        o = ell(P, (.13, 0, z), (1.03, .86, .96)); o = sm(o, chain(P, E, rs), .10)
        return o
    H = (lambda P: cut(head(P), G(P), .03)) if G else head
    pal = lambda P: ramp(P[:, 2], (z - 1.0, "#ff4d1c"), (z - .1, "#ff8412"), (z + .75, "#ffb014"), (z + 1.9, "#ffdf2e"))
    F = lambda P: ell(P, (.135, -.95, z - .02), (.845, .9, .80)); shell = head; head = lambda P: shell(P) + .035 * np.exp(-(F(P) / .022) ** 2) * (P[..., 1] < 0)
    def col(P):
        c = pal(P); f = P[:, 1] < -.1; c = blend(c, ramp(P[:, 2], (z - .7, "#33148f"), (z + .7, "#120a3c")), soft(F(P) + .01, .015) * f); c = blend(c, hexa("#fff0a8"), soft(np.abs(F(P) - .015) - .022, .015) * f)
        if G: c = blend(c, hexa("#5a0a3a"), soft(G(P) - .004, .012))
        return c
    out.append(tint(solid("head", H, V3(-2.2, -1.2, z - 1.15), V3(1.4, 1.1, z + 2.6), skin(.38, .35, .35), .019), col)); ec = [(-.235, -.70, z + .20), (.505, -.70, z + .20)]; er = (.375, .28, .43)
    L = {"happy": dict(look=(.04, .02), lid=((.74, .06), (.74, -.06)), low=None, big=1.1), "curious": dict(look=(-.20, .42), lid=((.96, 0), (.80, .06)), low=None, big=1.12), "oops": dict(look=(-.42, .05), lid=((.60, .24), (.60, -.24)), low=None, big=1.0)}[mood]
    for i in (0, 1): out += eye(ec[i], er, L["look"], ("#19d3ff", "#1246d8"), L["lid"][i], lambda P: pal(P) * .93, L["big"], L["low"][i] if L["low"] else None)
    M_ = lambda c: light(c, 1.5)
    if mood == "happy": out += inside(G, head, m, w, h)
    if mood == "curious": out.append(tube([onto(head, .16 + .10 * math.cos(t), z - .44 + .115 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 40)], .042, M_("#ffb53a"), "o"))
    if mood == "oops": out += smile(head, (.16, z - .46), .27, .09, M_("#ffb53a"), .040, .07)
    b = Build("bcans"); k = 13; e, e2 = E[k], E[k + 1]; d = (e2 - e) / np.linalg.norm(e2 - e)
    for t, c in ((-.10, "#7a35ff"),): b.cyl(plain(c, .25, coat=1.0), tuple(e + d * t), tuple(e + d * (t + .12)), .378, n=56)
    full = {"happy": 4, "curious": 3, "oops": 1}[mood]   # the gauge: how much is lit
    for i, k in enumerate((16, 18.4, 20.8, 23.2)):
        k0 = int(k); f_ = k - k0; c = E[k0] * (1 - f_) + E[k0 + 1] * f_; d = E[k0 + 1] - E[k0]; d = d / np.linalg.norm(d); Y = V3(0, -1, 0); Y = Y - d * (Y @ d); Y /= np.linalg.norm(Y); X = np.cross(d, Y)
        for r_, m_ in ((.075, plain("#7d1f0c", .4)), (.052, light("#19d9ff", 1.7) if i < full else plain("#3b1220", .3, coat=.6))): out.append(tube([c + (Y * math.cos(a) + X * math.sin(a)) * (.302 + (.035 if r_ < .06 else 0)) for a in np.linspace(-.95, .95, 18)], r_, m_, "bar"))
    a = V3(1.06, .0, z + .02); X = V3(1, 0, .06); p = lambda t: tuple(a + X * t); M = plain("#7a35ff", .22, coat=1.0); b.cyl(plain("#17152a", .5), p(0), p(.13), .37, .38, n=48); b.cyl(M, p(.13), p(.28), .38, .31, n=48); b.cyl(light("#19d9ff", 1.7), p(.28), p(.295), .22, n=48); b.cyl(M, p(.28), p(.32), .15, n=48)
    out.append(tube([V3(.13, 0, z) + V3(math.cos(t) * 1.17, .06, math.sin(t) * 1.05) for t in np.linspace(.05, 2.02, 34)], .075, M, "band")); out += b.done(.008, 2)
    if body: out += figure(pose, legs, lambda P: ramp(P[:, 2], (.3, "#3a1bd0"), (1.2, "#7a35ff")), lambda P: ramp(P[:, 2], (.3, "#7a35ff"), (1.4, "#8d4bff")), lambda P: ramp(P[:, 2], (0, "#22c6ea"), (9, "#22c6ea")), lambda P: ramp(P[:, 2], (0, "#1b1836"), (9, "#1b1836")), lambda P: ramp(P[:, 2], (0, "#ff3f8e"), (9, "#ff3f8e")), "#ffdf2e", {"L": pal2("#ff8a14"), "R": pal2("#ff8a14")}, hose=("L", "R")); out.append(ball((0, -.49, .98), (.13, .05, .13), light("#19d9ff", 1.7)))
    return out
def pal2(c): return lambda P: ramp(P[:, 2], (0, c), (9, c))

def lamp(mood="happy", pose="wave", legs="stand", body=True):
    """A hooded kid whose face is a screen, with a little lamp on a bending arm that shines at whatever is interesting. Anyone could be inside."""
    z = 2.08; out = []; tip = {"happy": [(-.10, .10, z + .92), (-.30, .16, z + 1.42), (.02, .04, z + 1.86), (.46, -.10, z + 1.80), (.60, -.18, z + 1.52)], "curious": [(-.10, .10, z + .92), (-.12, .20, z + 1.45), (-.22, .10, z + 1.95), (-.62, -.10, z + 2.10), (-.88, -.22, z + 1.86)], "oops": [(-.10, .10, z + .92), (.02, .22, z + 1.34), (.50, .14, z + 1.52), (.92, .00, z + 1.22), (.98, -.06, z + .86)]}[mood]; C = curve(tip, 40)
    O = lambda P: ell(P, (0, -1.05, z - .06), (.80, .95, .70))
    def hood(P):
        o = ell(P, (0, .06, z), (1.06, 1.0, .99)); o = sm(o, cap(P, (-.10, .10, z + .82), (-.10, .10, z + .98), .27, .22), .10); o = sm(o, cap(P, (0, .12, z - .7), (0, .1, z - .95), .66, .60, (1, .85, 1)), .15); o = sm(o, np.maximum(np.abs(O(P) - .03) - .075, ell(P, (0, .06, z), (1.12, 1.06, 1.05))), .05)
        o = o + .02 * np.exp(-(P[..., 0] / .018) ** 2) * (P[..., 2] > z + .3); return cut(o + HM.folds(P, 7, .008, 4), O(P), .04)
    pal = lambda P: ramp(P[:, 2] - .25 * P[:, 0], (z - 1.0, "#4a18e0"), (z - .1, "#8128ff"), (z + .7, "#d42cf0"), (z + 1.1, "#ff3fa4"))
    out.append(tint(solid("hood", hood, V3(-1.5, -1.3, z - 1.4), V3(1.5, 1.3, z + 1.4), skin(.72, .5, .05, 2.5), .019), lambda P: blend(blend(pal(P), hexa("#ffd42e"), soft(np.abs(O(P) - .055) - .038, .015)), hexa("#241060"), soft(O(P) - .012, .02))))
    out.append(tube(C, .082, plain("#e8ecff", .2, coat=1.0), "arm")); d = (C[-1] - C[-2]); d /= np.linalg.norm(d); b = Build("lamp"); out += [tube([C[k], C[k] + (C[k + 1] - C[k]) * .45], .118, plain("#19d9ff" if k % 6 else "#ffd21f", .25, coat=1.0), "ring") for k in range(3, 39, 3)]; q = lambda t: tuple(C[-1] + d * t)
    b.cyl(plain("#ff7a1c", .22, coat=1.0), q(-.04), q(.12), .14, .20, n=40); b.cyl(plain("#ff7a1c", .22, coat=1.0), q(.12), q(.30), .20, .33, n=48); b.cyl(plain("#fff2c0", .3), q(.30), q(.315), .30, n=48); out.append(ball(C[-1] + d * .33, .245, light("#ffd21f", 2.2))); out += b.done(.01, 2)
    S = V3(.84, .80, .76); sc = V3(0, -.02, z - .06); out.append(tint(solid("face", lambda P: ell(P, sc, S), sc - 1.1, sc + 1.1, skin(.07, 0, 1.0, 0), .02), lambda P: ramp(P[:, 2], (z - .8, "#1a0f4a"), (z + .6, "#0a0820"))))
    def on(x, zz, o=.012): x_, z_ = x / S[0], zz / S[2]; return sc + V3(x, -math.sqrt(max(0, 1 - x_ * x_ - z_ * z_)) * S[1] - o, zz)
    def draw(ps, r, c): return tube([on(*p) for p in ps], r, light(c, 1.7), "glow")
    arc = lambda cx, cz, rx, rz, a, b, n=24: [(cx + rx * math.cos(a + (b - a) * i / n), cz + rz * math.sin(a + (b - a) * i / n)) for i in range(n + 1)]; Y, B = "#ffe14a", "#4df0ff"; pi = math.pi
    def fill(ps, c):
        bm = bpy.data.meshes.new("fill"); q = [on(*p, .02) for p in ps]; k = sum(ps[i][0] for i in range(len(ps))) / len(ps), sum(p[1] for p in ps) / len(ps); q.append(on(*k, .03)); n = len(ps); bm.from_pydata([tuple(a) for a in q], [], [(i, (i + 1) % n, n) for i in range(n)]); bm.materials.append(light(c, 1.7)); return bpy.data.objects.new("fill", bm)
    if mood == "happy": out += [draw(arc(-.30, .02, .155, .20, pi * .96, pi * .04), .058, B), draw(arc(.30, .02, .155, .20, pi * .96, pi * .04), .058, B), draw(arc(0, -.20, .20, .15, pi * 1.04, pi * 1.96), .045, Y)]
    if mood == "curious": out += [fill(arc(-.30, .10, .17, .20, 0, 2 * pi * 23 / 24, 23), B), fill(arc(.30, .12, .20, .24, 0, 2 * pi * 23 / 24, 23), B), draw(arc(.04, -.28, .06, .06, 0, 2 * pi), .035, Y)]
    if mood == "oops": out += [draw([(-.44, .20), (-.20, .07), (-.44, -.06)], .055, B), draw([(.44, .20), (.20, .07), (.44, -.06)], .055, B), draw([(x, -.27 + .035 * math.sin(x * 22)) for x in np.linspace(-.20, .20, 30)], .040, Y)]
    b = Build("kcans"); out += cans((0, .10, z), 1.10, 1.12, "#ff7a1c", "#ffe14a", b, .03); out += b.done(.008, 2)
    if body:
        out += figure(pose, legs, lambda P: ramp(P[:, 2], (.3, "#2a1b9e"), (1.3, "#5a22e0")), lambda P: ramp(P[:, 2], (0, "#fff4dc"), (9, "#fff4dc")), pal2("#ff4fb4"), pal2("#1d1a30"), pal2("#22c6ea"), "#ffe14a", {"L": pal2("#ff7a1c"), "R": pal2("#ff7a1c")})
        for s in (-1, 1): out.append(tube(curve([(s * .22, -.52, 1.28), (s * .25, -.56, 1.0), (s * .24, -.55, .80)], 12), .028, plain("#ffe14a", .4), "string"))
    return out
def wave(mood="happy", pose="wave", legs="stand", body=True):
    """The most like a kid: warm skin, freckles that glow, hair like a wave of light, a lens on one eye and one robot hand."""
    z = 2.10; out = []; m = (.02, -.90, z - .42); w, h = .36, .25; G = grin(m, w, h) if mood == "happy" else None; SK = "#c67a48"
    def head(P):
        o = ell(P, (0, 0, z), (.94, .86, .92)); o = sm(o, ell(P, (0, -.22, z - .38), (.76, .62, .50)), .2); o = sm(o, ell(P, (0, -.93, z - .13), (.115, .13, .10)), .06)
        for s in (-1, 1): o = sm(o, ell(P, (s * .50, -.52, z - .30), (.26, .22, .20)), .16)
        return sm(o, cap(P, (0, .05, z - .7), (0, .05, z - 1.1), .30, .30), .1)
    H = (lambda P: cut(head(P), G(P), .03)) if G else head
    def col(P):
        c = ramp(P[:, 2], (z - 1, "#b0643a"), (z + .4, SK)); f = P[:, 1] < -.1
        for s in (-1, 1): c = blend(c, hexa("#ff5a4a"), .5 * np.exp(-(((P[:, 0] - s * .54) / .18) ** 2 + ((P[:, 2] - z + .30) / .13) ** 2)) * f)
        return blend(c, hexa("#4a0a2c"), soft(G(P) - .012, .02)) if G else c
    out.append(tint(solid("head", H, V3(-1.2, -1.25, z - 1.3), V3(1.2, 1.1, z + 1.1), skin(.45, .25, .2), .019), col))
    # Hair: a cap of locks, and one big wave that rolls over the forehead
    roll = {"happy": 0.0, "curious": .22, "oops": -.30}[mood]; R1 = curve([(.72, .46, z + .30), (.40, .42, z + 1.02), (-.18, .16, z + 1.40 + roll * .6), (-.76, -.22, z + 1.36 + roll), (-1.10, -.40, z + .98 + roll), (-.92, -.52, z + .72 + roll), (-.70, -.55, z + .88 + roll)], 40); rr = np.interp(np.linspace(0, 1, 41), [0, .3, .6, .85, 1], [.42, .60, .46, .22, .10])
    R2 = curve([(.30, .10, z + .80), (.70, -.30, z + .98), (1.02, -.42, z + .74), (1.10, -.38, z + .46)], 20); r2 = np.linspace(.40, .10, 21)
    def hair(P):
        o = np.maximum(ell(P, (0, .10, z + .08), (1.02, .96, 1.00)), -(P[..., 1] + .30 + .55 * np.clip(z + .50 - P[..., 2], -.9, .35) * -1 if False else P[..., 1] * 1.0 + .16 + 1.25 * np.clip(P[..., 2] - z - .42, 0, 1))); o = np.maximum(o, z - .62 - P[..., 2]); o = sm(o, chain(P, R1, rr), .16); o = sm(o, chain(P, R2, r2), .14)
        g = np.arctan2(P[..., 2] - z - .55, P[..., 0]) ; return o - .022 * np.sin(np.linalg.norm(P - V3(-.62, -.3, z + .72 + roll), axis=-1) * 27)
    ho = solid("hair", hair, V3(-1.65, -1.2, z - .75), V3(1.6, 1.3, z + 2.2), material("glowhair", _glowhair), .021); out.append(tint(ho, lambda P: ramp(np.linalg.norm(P - V3(-.70, -.4, z + .80 + roll), axis=-1), (.1, "#fff04a"), (.45, "#4dffb8"), (1.0, "#12c8ff"), (1.7, "#5a3bff"), (2.3, "#c22cff"))))
    L = {"happy": dict(look=(.02, .02), lid=((.80, .10), (.80, -.10)), low=None, big=1.12), "curious": dict(look=(-.30, .40), lid=((.96, 0), (.86, .06)), low=None, big=1.15), "oops": dict(look=(.45, .0), lid=((.56, .22), (.56, -.22)), low=((-.66, 0), (-.66, 0)), big=.95)}[mood]
    for i, x in enumerate((-.34, .34)): out += eye((x, -.66, z + .10), (.285, .24, .33), L["look"], ("#38f0c8", "#0a7fae"), L["lid"][i], pal2("#b96d3e"), L["big"], L["low"][i] if L["low"] else None)
    for x, s in ((-.36, -1), (.36, 1)):
        zz = z + .53 + (.06 if mood == "curious" and s > 0 else 0); t = {"happy": .05, "curious": .02, "oops": -.07}[mood]; out.append(tube([onto(head, x + k * .21, zz + .055 * (1 - k * k) - t * k * s, out=.02) for k in np.linspace(-1, 1, 14)], [.052 * (1 - .55 * abs(k)) for k in np.linspace(-1, 1, 14)], plain("#3a2ac8", .5), "brow"))
    D = plain("#4a0a2c", .4, coat=.4)
    if mood == "happy": out += inside(G, head, m, w, h)
    if mood == "curious": out += smile(head, (.06, z - .50), .20, .06, D, .030, .05)
    if mood == "oops": out += smile(head, (.03, z - .52), .24, .09, D, .030, -.05)
    for s in (-1, 1):
        for dx, dz in ((0, 0), (.115, .045), (.075, -.075)): p = onto(head, s * (.52 + dx), z - .24 + dz, out=-.004); out.append(ball(p, (.026, .018, .026), light("#4df0d0", 1.6)))
    # The robot side: ear discs, a lens around one eye, a ringed neck
    b = Build("gear"); M = plain("#f4f6ff", .2, coat=1.0); K_ = plain("#1a1836", .45, coat=.4)
    for k in (-1, 1): a = V3(k * .90, .02, z + .0); X = V3(k, 0, 0); p = lambda t: tuple(a + X * t); b.cyl(K_, p(0), p(.10), .30, .31, n=48); b.cyl(M, p(.10), p(.24), .31, .24, n=48); b.cyl(light("#ff3f98", 1.6), p(.24), p(.252), .165, n=48); b.cyl(M, p(.24), p(.275), .10, n=48)
    for i in range(3): b.cyl(K_ if i % 2 == 0 else light("#12c8ff", 1.6), (0, .05, z - 1.02 + i * .07), (0, .05, z - .95 + i * .07), .335 - .01 * (i % 2), n=48)
    out += b.done(.01, 2); T_ = np.array(Matrix.Rotation(.30, 3, "Z") @ Matrix.Rotation(-.06, 3, "X")); ring = [V3(.375, -.80, z + .11) + T_ @ V3(.375 * math.cos(a), 0, .42 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 64)]; out.append(tube(ring, .055, M, "lens")); out.append(tube([p + V3(0, -.055, 0) for p in ring], .024, light("#12e0ff", 1.6), "lensglow")); out.append(tube(curve([ring[1], V3(.94, -.46, z + .10), V3(1.02, -.20, z + .06), V3(1.06, .0, z + .02)], 14), .045, M, "stay"))
    if body:
        out += figure(pose, legs, lambda P: ramp(P[:, 2], (.3, "#ffb400"), (1.3, "#ffd42e")), pal2("#ffd42e"), pal2("#ff4fa0"), pal2("#23306e"), pal2("#f4f6ff"), "#12c8ff", {"L": pal2(SK), "R": pal2("#f4f6ff")}, hose=("R",)); out.append(tube([(0, -.50 - .03 * math.sin(t * 3), .40 + t * .8) for t in np.linspace(0, 1, 12)], .022, plain("#ff4fa0", .3), "zip"))
    return out
def _glowhair(g):
    c = g.n("Attribute", {"attribute_name": "col"}).outputs[0]; f = g.n("LayerWeight", Blend=.45).outputs[1]; s = bsdf(g, Base_Color=c, Roughness=.32, Coat_Weight=.6, Coat_Roughness=.1, Subsurface_Weight=.2, Subsurface_Scale=.15)
    g.set(s.inputs["Emission Color"], c); g.set(s.inputs["Emission Strength"], g.m("ADD", .12, g.m("MULTIPLY", f, .55))); g.out(s.outputs[0], fog=False)
CAST = {"bee": bee, "lamp": lamp, "wave": wave}
def put(obs, at=(0, 0, 0), rz=0.0, sc=1.0, rx=0.0, ry=0.0):
    M = Matrix.Translation((at[0], at[1], at[2] - G0 * sc)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rx, 4, "X") @ Matrix.Scale(sc, 4); s = bpy.context.scene.collection
    for o in obs:
        if o.name not in s.objects: s.objects.link(o)
        o.matrix_world = M @ o.matrix_world
