"""The explorer: hood, headphones, a face made of light, a backpack. Built from soft solids, posed by its joints."""
import numpy as np, math, bpy
from skimage.measure import marching_cubes
from mathutils import Vector, Matrix
from kit import *
import kit as K

def cap(P, a, b, r0, r1, flat=None):
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = d @ d
    t = np.clip(((P - a) @ d) / L, 0, 1); q = P - a - t[..., None] * d
    if flat: q = q / np.array(flat)
    return np.linalg.norm(q, axis=-1) * (min(flat) if flat else 1) - (r0 + (r1 - r0) * t)
def ell(P, c, r):
    q = (P - np.array(c)) / np.array(r); k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r)
def rbox(P, c, s, r, R=None):
    q = P - np.array(c)
    if R is not None: q = q @ np.array(R)
    q = np.abs(q) - (np.array(s) / 2 - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def sm(a, b, k=.04): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def cut(a, b, k=.01): return -sm(-a, b, k)
_no = None
def folds(P, f, a, seed=0):
    r = np.random.RandomState(seed); out = np.zeros(P.shape[:-1])
    for i in range(7):
        d = r.randn(3); d /= np.linalg.norm(d); out += np.sin((P @ d) * f * (1 + r.rand()) + r.rand() * 6 + 1.6 * np.sin(P @ np.roll(d, 1) * f * .6))
    return out / 7 * a
def solid(name, fn, lo, hi, mat, res=.011, smooth=True):
    lo, hi = np.array(lo, float), np.array(hi, float); n = np.ceil((hi - lo) / res).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * res for i in range(3)]; P = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
    v, f, _, _ = marching_cubes(fn(P), 0, spacing=(res,) * 3); v = v + lo
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f[:, ::-1].tolist()); me.shade_smooth(); me.materials.append(mat)
    o = bpy.data.objects.new(name, me); s = o.modifiers.new("s", "SMOOTH"); s.factor = .5; s.iterations = 8
    return o
def _cloth(g, col, scale, col2, zcut):
    p = g.n("TexCoord").outputs["Object"]; c = g.mix(g.ramp(g.noise(6, 5, .6, p), (.35, .0), (.7, .35)), rgb(col), "#22222c", "MULTIPLY")
    c = g.mix(g.m("MULTIPLY", g.noise(420, 2, .6, p), .25), c, g.mix(1.0, c, "#777777", "MULTIPLY"))
    h = g.m("ADD", g.noise(13, 5, .55, p, 1.4), g.m("MULTIPLY", g.noise(420, 2, .6, p), .05))
    s = bsdf(g, Base_Color=c, Roughness=.88, Sheen_Weight=.25, Sheen_Roughness=.4, Normal=g.bump(h, .016)); g.out(s.outputs[0])
def cloth(col, scale=1500.0, col2=None, zcut=0.0): return material("cloth", _cloth, col, scale, col2, zcut)

def _visor(g):
    f = g.n("LayerWeight", Blend=.4).outputs[1]; c = g.ramp(f, (0.0, "#0a0b16"), (.45, "#3a1f8a"), (.75, "#d13aa8"), (1.0, "#ffb347")); s = bsdf(g, Base_Color=c, Metallic=.85, Roughness=.09, Coat_Weight=1.0, Coat_Roughness=.03); g.out(s.outputs[0])
def visor_mat(): return material("visor", _visor)
REST = dict(hip=(0, 0, .93), chest=(0, 0, 1.30), neck=(0, 0, 1.47), head=(0, -.01, 1.66), shL=(.185, 0, 1.40), shR=(-.185, 0, 1.40), elL=(.275, .04, 1.16), elR=(-.275, .04, 1.16), haL=(.28, -.08, .92), haR=(-.28, -.08, .92), knL=(.11, -.03, .50), knR=(-.11, -.03, .50), ftL=(.12, .02, .09), ftR=(-.12, .02, .09), dirL=0, dirR=0, look=0, nod=0, handL="soft", handR="soft", upL=0, upR=0)
POSES = {
    "stand": dict(knL=(.12, -.05, .50), ftL=(.17, -.06, .09), ftR=(-.13, .05, .09), dirL=.35, dirR=-.25),
    "walk": dict(hip=(0, 0, .92), knL=(.10, -.16, .52), ftL=(.10, -.26, .11), upL=-.3, knR=(-.10, .06, .50), ftR=(-.10, .36, .17), upR=.75, elL=(.28, .17, 1.18), haL=(.27, .10, .94), elR=(-.28, -.10, 1.17), haR=(-.24, -.29, 1.05), chest=(0, -.03, 1.30), neck=(0, -.05, 1.47), head=(0, -.07, 1.66), shL=(.205, .03, 1.405), shR=(-.205, -.06, 1.405)),
    "point": dict(shR=(-.205, -.02, 1.42), elR=(-.42, -.20, 1.47), haR=(-.52, -.44, 1.60), handR="point", look=.25, nod=-.12, ftL=(.16, -.06, .09), dirL=.3),
    "swing": dict(chest=(.02, -.03, 1.29), neck=(.02, -.06, 1.46), head=(.0, -.11, 1.64), shR=(-.20, -.08, 1.42), shL=(.21, -.03, 1.40), elR=(-.22, -.34, 1.36), haR=(-.06, -.50, 1.30), elL=(.24, -.28, 1.24), haL=(.04, -.46, 1.16), handR="grip", handL="grip", knL=(.17, -.18, .52), ftL=(.19, -.20, .09), ftR=(-.18, .22, .09), knR=(-.14, .04, .5), nod=.25),
    "throw": dict(shR=(-.20, .04, 1.43), elR=(-.42, .12, 1.52), haR=(-.44, .02, 1.79), handR="cup", elL=(.33, -.20, 1.30), haL=(.24, -.42, 1.42), handL="soft", knL=(.13, -.16, .52), ftL=(.14, -.22, .09), ftR=(-.16, .26, .10), upR=.35, chest=(0, .02, 1.30), nod=-.15),
    "cheer": dict(shR=(-.205, 0, 1.43), elR=(-.40, -.04, 1.55), haR=(-.37, -.06, 1.83), handR="fist", elL=(.33, .06, 1.17), haL=(.17, -.02, 1.02), handL="fist", ftL=(.17, -.05, .09), dirL=.35, dirR=-.3, ftR=(-.15, .02, .09), nod=-.05),
    "sit": dict(hip=(0, .05, .50), chest=(0, .10, .86), neck=(0, .07, 1.03), head=(0, .05, 1.22), shL=(.205, .09, .965), shR=(-.205, .09, .965), elL=(.27, .14, .72), haL=(.24, .02, .50), elR=(-.29, .15, .72), haR=(-.27, .06, .50), knL=(.13, -.38, .52), ftL=(.13, -.42, .08), knR=(-.14, -.38, .50), ftR=(-.17, -.36, .06), upR=0),
    "glide": dict(shR=(-.205, 0, 1.45), shL=(.205, 0, 1.45), elR=(-.33, -.06, 1.66), haR=(-.30, -.10, 1.92), elL=(.33, -.06, 1.66), haL=(.30, -.10, 1.92), handR="fist", handL="fist", knL=(.11, -.10, .52), ftL=(.10, .16, .20), upL=.9, knR=(-.11, .02, .50), ftR=(-.10, .30, .24), upR=1.1, nod=.2),
}
def hand(P, w, e, kind, s, res_only=False):
    w, e = np.array(w), np.array(e); d = w - e; d /= np.linalg.norm(d); up = np.array([0, 0, 1.]) if abs(d[2]) < .9 else np.array([0, 1., 0]); a = np.cross(d, up); a /= np.linalg.norm(a); u = np.cross(a, d)
    if abs(d[2]) >= .9: a, u = np.array([0, 1., 0]) * 1.0, np.array([1., 0, 0]) * -s
    c = w + d * .055; o = cap(P, c - a * .022, c + a * .022, .036, .036)
    for i, k in enumerate((-.036, -.012, .012, .036)):
        b = c + a * k + d * .03; r = .0145
        if kind == "point" and i == (0 if s < 0 else 3): o = sm(o, cap(P, b, b + d * .115, r, r * .9), .012); continue
        curl = {"soft": .55, "fist": 1.7, "grip": 1.5, "point": 1.7, "cup": .75}[kind]; m = b + d * .036; t = m + (d * math.cos(curl) - u * math.sin(curl)) * .038; q = t + (d * math.cos(curl * 1.7) - u * math.sin(curl * 1.7)) * .03
        o = sm(o, np.minimum(np.minimum(cap(P, b, m, r, r), cap(P, m, t, r, r)), cap(P, t, q, r, r * .9)), .010)
    k = -s; b = c + a * .036 * k - d * .02; m = b + a * .03 * k + d * .035 - u * .012; return sm(o, np.minimum(cap(P, b, m, .019, .016), cap(P, m, m + d * .035 - u * .015, .016, .014)), .014)

def hero(pose="stand", at=(0, 0, 0), rz=0, sc=1.0, hoodie="#128f97", sleeves="#ece9e1", pants="#23262f", bag="#f5a800", face="visor", tool=None, pack=True, res=.0105):
    J = {**REST, **POSES.get(pose, {})}; N = lambda k: np.array(J[k], float); obs = []
    hip, chest, neck, head = N("hip"), N("chest"), N("neck"), N("head")
    lo = np.array([min(J[k][0] for k in J if isinstance(J[k], tuple)) - .2, min(J[k][1] for k in J if isinstance(J[k], tuple)) - .35, 0 - .05]); hi = np.array([max(J[k][0] for k in J if isinstance(J[k], tuple)) + .2, max(J[k][1] for k in J if isinstance(J[k], tuple)) + .35, max(J[k][2] for k in J if isinstance(J[k], tuple)) + .28])
    Rn = np.array((Matrix.Rotation(J["look"], 3, "Z") @ Matrix.Rotation(J["nod"], 3, "X")))
    H = lambda v: head + Rn @ np.array(v, float)
    def arms(P):
        o = None
        for s in "LR":
            a = sm(cap(P, N("sh" + s), N("el" + s), .078, .066), cap(P, N("el" + s), N("el" + s) + (N("ha" + s) - N("el" + s)) * .93, .066, .056), .03)
            w = N("ha" + s); e = N("el" + s); d = (w - e) / np.linalg.norm(w - e); a = sm(a, cap(P, w - d * .055, w - d * .035, .061, .061), .02)
            o = a if o is None else np.minimum(o, a)
        return o
    ax = (chest - hip) / np.linalg.norm(chest - hip)
    def core(P):
        F = (1, .76, 1); o = cap(P, hip + ax * -.10, chest, .148, .160, F); o = sm(o, cap(P, N("shL") - [.07, 0, .02], N("shR") + [.07, 0, -.02], .088, .088), .08)
        for s in "LR": o = sm(o, cap(P, N("sh" + s), N("sh" + s) * .62 + N("el" + s) * .38, .080, .074), .035)
        return o
    def body(P):
        o = core(P); o = sm(o, ell(P, neck + [0, .06, -.005], (.150, .115, .080)), .045)
        d = head - neck; o = sm(o, cap(P, neck, neck + d * .3, .095, .10), .05); q = (P - head) @ Rn
        h = ell(q, (0, .030, .022), (.148, .170, .180)); h = sm(h, ell(q, (0, .12, .0), (.085, .10, .115)), .07); h = cut(h, ell(q, (0, -.215, -.010), (.124, .195, .135)), .022); o = sm(o, h, .03)
        t = (P - hip) @ ax; y = P[..., 1] - hip[1]
        o = o - .0075 * np.exp(-((t - .03) / .05) ** 2) * (1 + np.sin(np.arctan2(y, P[..., 0]) * 9 + t * 60)) - .006 * np.sin(t * 46 + P[..., 0] * 16) * np.exp(-((t - .20) / .13) ** 2)
        for s in "LR": o = np.maximum(o, -(cap(P, N("el" + s) * .62 + N("sh" + s) * .38, N("ha" + s), .5, .5) if False else np.full(o.shape, 1.0)))
        return np.maximum(o + folds(P, 30, .004, 3), -t - .035)
    white = cloth(sleeves)
    obs.append(solid("hoodie", body, lo + [0, 0, hip[2] - .16], hi, cloth(hoodie), res))
    def sleeve(P, s):
        a, e, w = N("sh" + s), N("el" + s), N("ha" + s); d = (w - e) / np.linalg.norm(w - e); u = (e - a) / np.linalg.norm(e - a)
        o = sm(cap(P, a + u * .055, e, .072, .066), cap(P, e, w - d * .05, .066, .057), .03); o = sm(o, cap(P, w - d * .075, w - d * .05, .062, .062), .02); t = (P - e) @ d; v = (P - a) @ u
        o = o - .0075 * np.sin(t * 95 + P[..., 2] * 12) * np.exp(-(t / .06) ** 2) - .006 * np.sin(t * 120) * np.exp(-((t - np.linalg.norm(w - e) + .08) / .05) ** 2)
        return np.maximum(o + folds(P, 34, .0035, 11), .095 - v)
    for s in "LR":
        A = np.minimum(np.minimum(N("sh" + s), N("el" + s)), N("ha" + s)) - .12; B_ = np.maximum(np.maximum(N("sh" + s), N("el" + s)), N("ha" + s)) + .12
        obs.append(solid("sleeve", lambda P: sleeve(P, s), A, B_, white, .009))
    obs.append(solid("hem", lambda P: np.maximum(cap(P, hip + ax * -.12, hip + ax * .0, .150, .152, (1, .78, 1)) + .0025 * np.sin(np.arctan2(P[..., 1] - hip[1], P[..., 0]) * 64), np.abs((P - hip) @ ax + .045) - .030), hip - [.25, .25, .25], hip + [.25, .25, .2], cloth("#0f5b60"), .008))
    for s in "LR":
        w, e = N("ha" + s), N("el" + s); d = (w - e) / np.linalg.norm(w - e); obs.append(solid("cuff", lambda P: cap(P, w - d * .035, w - d * .002, .049, .046), w - .1, w + .1, cloth("#0f5b60"), .007))
        obs.append(solid("glove", lambda P: np.minimum(hand(P, w, e, J["hand" + s], 1 if s == "L" else -1), cap(P, w - d * .03, w + d * .02, .034, .036)), w - .22, w + .22, plain("#22242c", .7, sheen=.3), .0055))
    def legs(P):
        o = ell(P, hip + [0, 0, -.03], (.172, .135, .125))
        for s, k in (("L", 1), ("R", -1)):
            a, m, f = hip + [.088 * k, 0, -.05], N("kn" + s), N("ft" + s); d = (f - m) / np.linalg.norm(f - m); g = sm(cap(P, a, m, .094, .074), cap(P, m, f - d * .09, .074, .062), .03); g = sm(g, cap(P, f - d * .13, f - d * .10, .074, .070), .025); pk = rbox(P, a * .45 + m * .55 + [.075 * k, 0, 0], (.05, .12, .17), .02); g = sm(g, pk, .015); o = sm(o, g, .035)
        return o + folds(P, 30, .006, 8) + folds(P, 66, .0026, 9)
    obs.append(solid("pants", legs, lo, np.array([hi[0], hi[1], hip[2] + .1]), cloth(pants), res))
    b = Build("gear")
    for s, k in (("L", 1), ("R", -1)):
        f, m = N("ft" + s), N("kn" + s); d = (m - f) / np.linalg.norm(m - f)
        R = Matrix.Rotation(J["dir" + s], 3, "Z") @ Matrix.Rotation(J["up" + s], 3, "X"); R_ = np.array(R); T = lambda v: f + R_ @ np.array(v, float); L = lambda P: (P - f) @ R_
        A, B = f - .3, f + .3
        obs.append(solid("shoe", lambda P: sm(sm(cap(L(P), (0, .03, -.005), (0, -.135, -.032), .058, .046), cap(L(P), (0, .035, .0), (0, .035, .075), .053, .055), .03), ell(L(P), (0, -.155, -.03), (.056, .062, .042)), .02) + .0012 * np.sin(L(P)[..., 1] * 260) * (L(P)[..., 2] > 0), A, B, plain("#f4f3ef", .45, coat=.15), .006))
        obs.append(solid("sole", lambda P: np.maximum(np.maximum(sm(cap(L(P) * [1, 1, .25], (0, .045, -.017), (0, -.05, -.017), .062, .058), cap(L(P) * [1, 1, .25], (0, -.05, -.017), (0, -.165, -.017), .058, .060), .02), L(P)[..., 2] + .042), -.09 - L(P)[..., 2] + .004), A, B, plain("#ffffff", .5), .006))
        obs.append(solid("stripe", lambda P: np.maximum(sm(cap(L(P), (0, .03, -.005), (0, -.135, -.032), .0605, .0485), cap(L(P), (0, .035, .0), (0, .035, .075), .0555, .0575), .03), np.abs(L(P)[..., 1] + .035 + L(P)[..., 2] * .8) - .014), A, B, plain("#ffb81c", .4, coat=.4), .006))
    # The face: a dark curved screen that shows a smile
    v = solid("visor", lambda P: np.maximum(ell((P - head) @ Rn, (0, -.004, -.006), (.128, .156, .136)), ((P - head) @ Rn)[..., 1] + .02), head - .22, head + .22, visor_mat(), .007); obs.append(v)
    im = image("visor", em=9.0); n = 24; pts = []
    for i in range(n + 1):
        for j in range(13):
            a = (i / n - .5) * 1.75; z = (j / 12 - .5) * .13; r = math.sqrt(max(0, 1 - (z / .136) ** 2)); pts.append(tuple(H((math.sin(a) * .1295 * r, -.004 - math.cos(a) * .1575 * r, -.006 + z))))
    for i in range(n):
        for j in range(12): q = [i * 13 + j, (i + 1) * 13 + j, (i + 1) * 13 + j + 1, i * 13 + j + 1]; uv = [(k // 13 / n, k % 13 / 12) for k in q]; b.face(im, [pts[k] for k in q], uv=uv, group="flat")
    # Headphones over the hood
    M = plain("#f5f5f2", .3, coat=.6); dk = plain("#191a20", .4, coat=.4)
    ring = [H((math.cos(t) * .166, .03, .03 + math.sin(t) * .182)) for t in [math.pi * i / 26 for i in range(27)]]
    for p, q in zip(ring, ring[1:]):
        b.cyl(M, tuple(p), tuple(q), .0155, n=12)
    for k in (-1, 1):
        a, c = H((k * .140, .025, .0)), H((k * .196, .025, .0)); b.cyl(dk, tuple(a), tuple(a + (c - a) * .55), .060, .062, n=32); b.cyl(M, tuple(a + (c - a) * .55), tuple(c), .062, .050, n=32); b.cyl(light("#35f0ff", 7), tuple(c), tuple(c + (c - a) * .03), .036, n=32); b.cyl(M, tuple(c + (c - a) * .02), tuple(c + (c - a) * .06), .028, n=32)
    if pack:
        c = (hip + chest) / 2 + [0, .205, .10]; d = chest - hip; t = math.atan2(-d[1], d[2]); R = np.array(Matrix.Rotation(t, 3, "X")); bagm = cloth(bag, 900.0)
        obs.append(solid("bag", lambda P: sm(rbox(P, c, (.31, .17, .44), .065, R), rbox(P, c + R @ np.array([0, .095, -.09]), (.25, .08, .20), .035, R), .012) + folds(P, 26, .003, 5), c - .36, c + .36, bagm, .009))
        obs.append(solid("bagtop", lambda P: rbox(P, c + R @ np.array([0, .01, .15]), (.325, .19, .17), .06, R) + folds(P, 26, .003, 6), c - .36, c + .36, cloth("#20222b", 900.0), .009))
        with b.push(*c, rx=t):
            b.box(dk, (0, .0, .245), (.10, .025, .03)); b.cyl(light("#ffffff", 3.0), (0, .118, .10), (0, .121, .10), .052, n=40); b.cyl(plain("#20222b", .5), (0, .1, .10), (0, .119, .10), .060, n=40)
            with b.push(0, .124, .10, rz=math.pi): b.pic(image("logo_b", rough=.4), (0, 0, 0), .075, .075, sink=0)
            for z in (-.02, -.175): b.box(dk, (0, .137, z), (.20, .008, .012))
            for sx in (-1, 1): b.box(dk, (sx * .10, .10, .0), (.022, .012, .40)); b.box(steel(), (sx * .10, .108, .03), (.032, .01, .024))
        for k in (-1, 1):
            def strap(P):
                z = (P - chest) @ ax; x = P[..., 0] - chest[0] - k * (.105 + .03 * np.clip(-z / .2, 0, 1)); q = core(P) - .012
                return np.maximum(np.maximum(q, np.abs(x) - .021), np.maximum(-.20 - z, (P[..., 1] - chest[1]) - .11))
            obs.append(solid("strap", strap, chest - [.3, .3, .3], chest + [.3, .3, .3], cloth("#20222b", 900.0), .0075))
    for o in b.done(0): obs.append(o)
    M4 = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Scale(sc, 4); sc_ = bpy.context.scene.collection
    for o in obs:
        if o.name not in sc_.objects: sc_.objects.link(o)
        o.matrix_world = M4 @ o.matrix_world
    return {k: M4 @ Vector(J[k]) for k in ("haL", "haR", "head")}, M4, J
