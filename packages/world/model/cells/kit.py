"""The folk of the city of cells: shapes as distances, a skeleton, and a painting that is put on in the place where each dot of it lies.

A figure is a list of parts. Each part has a shape (a distance, or a net of its own), the bones that it follows, and how it is painted:
a function of where a dot is on the body. So a line of the pen goes over a sleeve as it does in the drawing, and it is sharp from near.
Needs numpy, scipy, scikit-image, Pillow, xatlas and fast-simplification.
"""
import gzip, json, struct
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

A = np.asarray
V = lambda *a: np.array(a, float)
INK = (0.055, 0.045, 0.085)
def rgb(h): h = h.lstrip("#"); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def ss(a, b, t): t = np.clip((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def nrm(v): return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def mix(a, b, t): t = np.clip(t, 0, 1); t = t[..., None] if np.ndim(t) else t; return A(a) * (1 - t) + A(b) * t

# ---- noise, the same everywhere on the body
def _h(i, s):
    i = i.astype(np.int64).astype(np.uint32)
    n = i[..., 0] * np.uint32(374761393) ^ i[..., 1] * np.uint32(668265263) ^ i[..., 2] * np.uint32(2246822519) ^ np.uint32(s * 1274126177 & 0xFFFFFFFF)
    for m, r in ((2654435769, 16), (3266489917, 13), (668265263, 15)): n = (n ^ (n >> np.uint32(r))) * np.uint32(m)
    return ((n ^ (n >> np.uint32(16))) & np.uint32(0xFFFFFF)) / float(0xFFFFFF)
def noise(p, s=0):
    i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f); o = 0.0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
                o = o + w * _h(i + [a, b, c], s)
    return o

# ---- shapes
def ball(c, r): c, r = A(c, "f4"), A(r if np.ndim(r) else (r, r, r), "f4"); return lambda p: (np.linalg.norm((p - c) / r, axis=-1) - 1) * float(r.min())
def block(c, r, k=3.2):
    """A box that is a little blown up."""
    c, r = A(c, "f4"), A(r, "f4"); return lambda p: ((np.abs((p - c) / r) ** k).sum(-1) ** (1 / k) - 1) * float(r.min())
def box(c, r, soft=.02): c, r = A(c, "f4"), A(r, "f4") - soft; return lambda p: (lambda q: np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - soft)(np.abs(p - c) - r)
def rod(a, b, ra, rb=None):
    a = A(a, "f4"); d = A(b, "f4") - a; rb = ra if rb is None else rb; q = max(float(d @ d), 1e-9)
    def f(p): t = np.clip(((p - a) @ d) / q, 0, 1); return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
    return f
def curve(P, n=8):
    P = A(P, float); Q = np.r_[[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]; o = []
    for i in range(1, len(Q) - 2):
        for t in np.linspace(0, 1, n, endpoint=False): a, b, c, d = Q[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return A(o + [P[-1]])
def way(P, r, n=5):
    """Along a bent line, thicker and thinner."""
    Q = curve(P, n); R = np.interp(np.linspace(0, 1, len(Q)), np.linspace(0, 1, len(r)), r); return join(*[rod(a, b, s, t) for a, b, s, t in zip(Q, Q[1:], R, R[1:])])
def join(*F): return lambda p: np.minimum.reduce([f(p) for f in F])
def melt(k, *F): return lambda p: -k * np.log(np.maximum(sum(np.exp(-np.clip(f(p), -3, 3) / k) for f in F), 1e-30))
def cut(f, *G): return lambda p: np.maximum.reduce([f(p)] + [-g(p) for g in G])
def both(f, *G): return lambda p: np.maximum.reduce([f(p)] + [g(p) for g in G])
def shell(f, w): return lambda p: np.abs(f(p)) - w
def turned(f, R, o=(0, 0, 0)): R = A(R, "f4"); o = A(o, "f4"); return lambda p: f((p - o) @ R + o)
def trunk(Y, X, Z, lo, hi, soft=.02, at=(0, 0), power=2.3):
    """What goes around a body: half as wide as X at the heights Y, and half as deep as Z."""
    def f(p):
        y = p[..., 1]; a, b = np.interp(y, Y, X), np.interp(y, Y, Z); q = (np.abs((p[..., 0] - at[0]) / a) ** power + np.abs((p[..., 2] - at[1]) / b) ** power) ** (1 / power)
        d = (q - 1) * np.minimum(a, b); e = np.maximum(lo - y, y - hi) + soft; d = d + soft
        return np.minimum(np.maximum(d, e), 0) + np.sqrt(np.maximum(d, 0) ** 2 + np.maximum(e, 0) ** 2) - soft
    return f
def disc(c, axis, r, half, soft=.004, hole=0.):
    c, n = A(c, "f4"), A(nrm(A(axis, float)), "f4")
    def f(p):
        q = p - c; h = q @ n; d = np.linalg.norm(q - h[..., None] * n, axis=-1); a, b = d - r + soft, np.abs(h) - half + soft; o = np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - soft
        return np.maximum(o, hole - d) if hole else o
    return f
def ringed(c, axis, R, r):
    c, n = A(c, "f4"), A(nrm(A(axis, float)), "f4")
    def f(p): q = p - c; h = q @ n; d = np.linalg.norm(q - h[..., None] * n, axis=-1); return np.hypot(d - R, h) - r
    return f
def tube(P, R, seg=10, cap=True):
    """A net along a line."""
    P = A(P, float); R = np.broadcast_to(R, (len(P),)).astype(float); T = nrm(np.gradient(P, axis=0)); u = np.cross(T[0], [0, 1, 0]); u = u if np.linalg.norm(u) > .1 else np.cross(T[0], [1, 0, 0]); O = []
    for p, t, r in zip(P, T, R): u = nrm(u - t * (u @ t)); w = np.cross(t, u); a = np.linspace(0, 2 * np.pi, seg, endpoint=False)[:, None]; O.append(p + r * (np.cos(a) * u + np.sin(a) * w))
    X = np.concatenate(O); i = np.arange(seg); j = (i + 1) % seg; F = np.concatenate([np.r_[np.c_[i + k * seg, j + k * seg, i + (k + 1) * seg], np.c_[j + k * seg, j + (k + 1) * seg, i + (k + 1) * seg]] for k in range(len(P) - 1)])
    if cap: n = len(X); X = np.r_[X, [P[0] - T[0] * R[0] * .6, P[-1] + T[-1] * R[-1] * .6]]; e = (len(P) - 1) * seg; F = np.r_[F, np.c_[np.full(seg, n), j, i], np.c_[np.full(seg, n + 1), i + e, j + e]]
    return X, F
def boxes(*B, soft=.02):
    """Boxes with their edges cut off: both the distance, and a net with few triangles. Each: middle, half sizes."""
    import itertools; L = []
    for c, r in B:
        c, r = A(c, float), A(r, float); e = min(soft, r.min() * .6); P = [V(*[sg[i] * (r[i] - (0 if i == k else e)) for i in range(3)]) for sg in itertools.product((-1, 1), repeat=3) for k in range(3)]
        from scipy.spatial import ConvexHull
        P = A(P); H = ConvexHull(P); f = H.simplices.copy(); k = np.einsum("ij,ij->i", np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]), H.equations[:, :3]) < 0; f[k] = f[k][:, ::-1]; L.append((P + c, f))
    return dict(f=join(*[box(c, r, min(soft, min(r) * .6)) for c, r in B]), net=nets(L))
def nets(L): n = 0; X, F = [], []; [(X.append(v), F.append(f + n), n := n + len(v)) for v, f in L]; return np.concatenate(X), np.concatenate(F)

# ---- how a part is painted
class Dots:
    """All the dots of one part: where each is (p), which way it looks (n), and how near the other parts are (near)."""
    def __init__(s, p, n, near, ao, size): s.p, s.n, s.near, s.ao, s.size = p, n, near, ao, size; s.c = None; s.f = None
    def base(s, light, dark, brush=14., deep=.5, hue=None):
        """Two flat tones, with the strokes of a dry brush where they meet."""
        q = s.p * [brush, brush * 2.6, brush]; w = .55 * noise(q, 3) + .45 * noise(s.p * brush * 3.1, 5); t = ss(.50, .62, w * .62 + (1 - s.ao) * .75 + .10); s.c = mix(rgb(light), rgb(dark), t * deep); s.c = s.c * (.965 + .07 * noise(s.p * brush * 5, 9))[..., None]; return s
    def over(s, colour, m): s.c = mix(s.c, rgb(colour) if isinstance(colour, str) else A(colour), m); return s
    def pen(s, lines, w=.004, colour=INK, soft=None, k=1.):
        """Lines of the pen: each one a list of points near the body, thin at both of its ends."""
        P, R = [], []
        for L in lines:
            L = A(L, float); d = np.linalg.norm(np.diff(L, axis=0), axis=1).sum(); n = max(8, int(d / (w * .35))); a = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; t = np.linspace(0, a[-1], n); P.append(np.stack([np.interp(t, a, L[:, i]) for i in range(3)], -1)); u = t / a[-1]; R.append(w * (.35 + .65 * np.minimum(1, 5 * np.minimum(u, 1 - u))))
        P, R = np.concatenate(P), np.concatenate(R)
        if s.f is not None:  # the pen stays on the body
            for _ in range(4): P = P - Folk.grad(s.f, P) * s.f(P.astype("f4"))[:, None]
        D, I = cKDTree(P).query(s.p, distance_upper_bound=w * 3, k=4); I = np.minimum(I, len(P) - 1); d = (D - R[I]).min(1); return s.over(colour, k * ss(s.size * .8, -s.size * .8, d))
    def seams(s, w=.005, k=1.): return s.over(INK, k * ss(w + s.size, w - s.size, np.abs(s.near)))
    def shade(s, colour, m, k=.6): return s.over(colour, m * k)
    def shine(s, d, colour="#ffffff", size=.16, k=.7, rough=.05):
        d = nrm(A(d, float)); a = np.arccos(np.clip(s.n @ d, -1, 1)) + rough * (noise(s.p * 30, 11) - .5); return s.over(colour, k * ss(size + .05, size - .05, a))

class Folk:
    def __init__(s, bones):
        """bones: name, which one it hangs on, and where it turns."""
        s.bones = [(n, p, A(at, float)) for n, p, at in bones]; s.at = {n: i for i, (n, _, _) in enumerate(s.bones)}; s.parts = []
    def add(s, name, shape, paint, bones, box=None, h=.008, tris=900, net=None, soft=.03, ways=None, ink=1., alone=False, keep=False, thing=None, glow=0.):
        """bones: what it follows. Two or more: what lies between them follows both."""
        s.parts.append(dict(name=name, f=shape, paint=paint, bones=[bones] if isinstance(bones, str) else bones, box=box, h=h, tris=tris, net=net, soft=soft, ways=ways, ink=ink, alone=alone, keep=keep, thing=thing, glow=glow)); return s
    def net(s, q):
        import fast_simplification as fs
        if q["net"] is not None: v, f = q["net"]; return A(v, float), A(f, int)
        lo, hi = A(q["box"][0], float), A(q["box"][1], float); g = np.stack(np.meshgrid(*[np.linspace(lo[i], hi[i], 24) for i in range(3)], indexing="ij"), -1).astype("f4"); d = q["f"](g); st = (hi - lo) / 23; w = np.argwhere(d < np.linalg.norm(st) * 1.1); hi = np.minimum(hi, lo + (w.max(0) + 1.5) * st); lo = lo + np.maximum(w.min(0) - 1.5, 0) * st
        h = q["h"]; n = np.ceil((hi - lo) / h).astype(int) + 3; X = [(lo[i] - h + h * np.arange(n[i])).astype("f4") for i in range(3)]; D = np.stack([q["f"](np.stack(np.meshgrid(x, X[1], X[2], indexing="ij"), -1))[0] for x in X[0][:, None]]); D = np.pad(D[1:-1, 1:-1, 1:-1], 1, constant_values=1.)
        v, f, _, _ = marching_cubes(D, 0, spacing=(h,) * 3); v = v + lo - h
        if len(f) > q["tris"]: v, f = fs.simplify(v.astype("f4"), f.astype("i4"), 1 - q["tris"] / len(f), agg=3)
        if len(f) > q["tris"] * 1.25: v, f = fs.simplify(A(v, "f4"), A(f, "i4"), 1 - q["tris"] / len(f), agg=8)
        v, f = A(v, float), A(f, int)
        for _ in range(3): v = v - s.grad(q["f"], v) * q["f"](v)[:, None] * .8
        k = np.einsum("ij,ij->i", np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), s.grad(q["f"], v[f].mean(1))); return v, f if (k > 0).mean() > .5 else f[:, ::-1]
    @staticmethod
    def grad(f, p, e=.0015):
        k = A([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float); return nrm(sum(a * f(p + a * e)[..., None] for a in k))
    def weights(s, q, v):
        ids = [s.at[b] for b in q["bones"]]; W = np.zeros((len(v), 4)); J = np.zeros((len(v), 4), int)
        if len(ids) == 1: J[:, 0] = ids[0]; W[:, 0] = 1; return J, W
        if q["ways"] is not None: w = q["ways"](v)
        else:
            # Along the line of its joints: near a joint both bones hold it.
            P = [s.bones[i][2] for i in ids]; w = np.zeros((len(v), len(ids))); w[:, 0] = 1
            for i in range(1, len(ids)):
                n = nrm(P[i + 1] - P[i]) if i + 1 < len(ids) else nrm(P[i] - P[i - 1]); t = ss(-q["soft"], q["soft"], (v - P[i]) @ n)
                w[:, i] = t * w[:, i - 1]; w[:, i - 1] -= w[:, i]
        o = np.argsort(-w, 1)[:, :4]; W[:, :o.shape[1]] = np.take_along_axis(w, o, 1); J[:, :o.shape[1]] = A(ids)[o]; W /= W.sum(1, keepdims=True); return J, W
    def build(s, size=2048, ao=.10, pad=4, scale=None):
        import xatlas
        VV, FF, PP, NN = [], [], [], []; n = 0; fs_ = [q["f"] for q in s.parts]
        for i, q in enumerate(s.parts):
            v, f = s.net(q); others = [g for j, g in enumerate(fs_) if j != i and g is not None and not s.parts[j]["alone"] and s.parts[j]["thing"] == q["thing"]]
            if others and not q["alone"] and not q["keep"]:
                d = np.minimum.reduce([g(v.astype("f4")) for g in others]); gone = (d[f] < -.006).all(1); f = f[~gone]; use, inv = np.unique(f, return_inverse=True); v, f = v[use], inv.reshape(-1, 3)
            m = s.grad(q["f"], v) if q["f"] is not None else s.flat(v, f); q["n"] = len(f); VV.append(v); NN.append(m); FF.append(f + n); PP.append(np.full(len(v), i)); n += len(v)
        v, f, part, m = np.concatenate(VV), np.concatenate(FF), np.concatenate(PP), np.concatenate(NN); print({q["name"]: q["n"] for q in s.parts}, len(f))
        # How much room there is around each point.
        occ = np.ones(len(v)); D = [.18, .4, .75, 1.]
        for th in dict.fromkeys(q["thing"] for q in s.parts):
            solid = [g for g, q in zip(fs_, s.parts) if g is not None and not q["alone"] and q["thing"] == th]; w = A([q["thing"] == th for q in s.parts])[part]
            if solid: occ[w] = sum(np.clip(np.minimum.reduce([g((v[w] + m[w] * ao * t).astype("f4")) for g in solid]) / (ao * t), 0, 1) for t in D) / len(D)
        at = xatlas.Atlas(); at.add_mesh(v.astype("f4"), f.astype("u4"), m.astype("f4")); co, po = xatlas.ChartOptions(), xatlas.PackOptions(); co.max_cost = 3.; po.padding = pad; po.resolution = size; po.bilinear = True
        if scale: po.texels_per_unit = scale
        at.generate(co, po); vm, idx, uv = at[0]; print("atlas", at.atlas_count, at.width, at.height, round(at.utilization, 2), "dots a unit", round(at.texels_per_unit)); assert at.atlas_count == 1
        k = max(at.width, at.height); uv = A(uv, float) * [at.width, at.height] / k * size; v, m, part, occ = v[vm], m[vm], part[vm], occ[vm]; f = A(idx, int); dot = k / size / at.texels_per_unit
        ids = np.full((size, size), -1); B = np.zeros((size, size, 3), "f4"); T = uv[f]
        for i, t in enumerate(T):
            x0, y0 = np.floor(t.min(0) - 1).astype(int).clip(0); x1, y1 = np.ceil(t.max(0) + 1).astype(int).clip(0, size - 1); d = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
            if abs(d) < 1e-9: continue
            X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); a = ((t[1, 1] - t[2, 1]) * (X - t[2, 0]) + (t[2, 0] - t[1, 0]) * (Y - t[2, 1])) / d; b = ((t[2, 1] - t[0, 1]) * (X - t[2, 0]) + (t[0, 0] - t[2, 0]) * (Y - t[2, 1])) / d; c = 1 - a - b; e = -.75 / max(1., abs(d) ** .5); ok = (a > e) & (b > e) & (c > e) & ((ids[y0:y1 + 1, x0:x1 + 1] < 0) | ((a > 0) & (b > 0) & (c > 0)))
            ids[y0:y1 + 1, x0:x1 + 1][ok] = i; B[y0:y1 + 1, x0:x1 + 1][ok] = np.stack([a, b, c], -1)[ok]
        yy, xx = np.nonzero(ids >= 0); t = ids[yy, xx]; b = B[yy, xx].clip(0, 1); b /= b.sum(1, keepdims=True); mixd = lambda a: np.einsum("ij,ijk->ik", b, a[f[t]]) if a.ndim == 2 else (b * a[f[t]]).sum(1)
        p, no, oc, pt = mixd(v), nrm(mixd(m)), mixd(occ), part[f[t, 0]]; C = np.zeros((size, size, 3)); out = np.zeros((len(p), 3))
        for i, q in enumerate(s.parts):
            w = pt == i
            if not w.any(): continue
            P = p[w]; near = np.full(len(P), 9.); others = [g for j, g in enumerate(fs_) if j != i and g is not None and not s.parts[j]["alone"] and s.parts[j]["thing"] == q["thing"]]
            if q["f"] is not None:
                for _ in range(2): P = P - s.grad(q["f"], P) * q["f"](P)[:, None]
            if others and not q["alone"]: near = np.minimum.reduce([g(P.astype("f4")) for g in others])
            o = Dots(P, no[w], near, oc[w], dot); o.f = q["f"]; q["paint"](o); out[w] = o.c
        C[yy, xx] = out; ix = nd.distance_transform_edt(ids < 0, return_distances=False, return_indices=True); C = C[ix[0], ix[1]]; s.picture = Image.fromarray((C.clip(0, 1) * 255 + .5).astype("u1"))
        J, W = np.zeros((len(v), 4), int), np.zeros((len(v), 4))
        for i, q in enumerate(s.parts): w = part == i; J[w], W[w] = s.weights(q, v[w])
        # Where the line of the pen around a figure is thinner, by part.
        line = A([q["ink"] for q in s.parts])[part]
        # The line around it goes along a normal that is the same for every copy of a point.
        key = np.unique(np.round(v, 5), axis=0, return_inverse=True)[1].ravel(); o = np.zeros((key.max() + 1, 3)); np.add.at(o, key, m); o = nrm(o)[key]
        things, at_ = {}, 0
        for q in s.parts: n = q["n"]; t = things.setdefault(q["thing"], [at_, 0]); assert t[0] + t[1] == at_; t[1] += n; at_ += n  # the parts of one thing follow each other
        s.things = {k: [a * 3, n * 3] for k, (a, n) in things.items() if k}; glow = A([q["glow"] for q in s.parts])[part]
        s.data = dict(G=glow, P=v, N=m, O=o, U=uv / size, J=J, W=W, L=line, A=occ, I=f); return s
    @staticmethod
    def flat(v, f): a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); o = np.zeros_like(v); [np.add.at(o, f[:, i], a) for i in range(3)]; return nrm(o)
    def save(s, name, out, quality=88, **more):
        d = s.data; lo, hi = d["P"].min(0), d["P"].max(0); st = (hi - lo) / 65535; w = np.floor(d["W"] * 255 + .5).astype(int); w[:, 0] += 255 - w.sum(1)
        parts = dict(bones=[[n, -1 if p is None else s.at[p], [round(float(x), 5) for x in a]] for n, p, a in s.bones], at=[lo.tolist(), st.tolist()], **(dict(things=s.things) if s.things else {}), **more,
            P=np.round((d["P"] - lo) / st).astype("u2"), N=np.round(d["N"] * 127).astype("i1"), O=np.round(d["O"] * 127).astype("i1"), U=np.round(np.c_[d["U"][:, 0], d["U"][:, 1]].clip(0, 1) * 65535).astype("u2"), J=d["J"].astype("u1"), W=w.astype("u1"), L=np.round(d["L"] * 200).clip(0, 255).astype("u1"), A=np.round(d["A"] * 255).astype("u1"), **(dict(G=np.round(d["G"] * 255).astype("u1")) if d["G"].any() else {}), I=d["I"].astype("u2" if len(d["P"]) < 65536 else "u4"))
        b = blob(parts); open(f"{out}/{name}.bin", "wb").write(b); s.picture.save(f"{out}/{name}.webp", quality=quality, method=6); import os; print(name, len(d["I"]), "triangles", len(d["P"]), "points", len(b) // 1024, "KB and", os.path.getsize(f"{out}/{name}.webp") // 1024, "KB")
def blob(parts):
    """Several arrays in one file, as src/street/load.ts opens it."""
    head, data, at = {}, [], 0
    for k, a in parts.items():
        if not isinstance(a, np.ndarray): head[k] = a; continue
        b = np.ascontiguousarray(a).tobytes(); head[k] = dict(at=at, type=a.dtype.name, size=list(a.shape)); b += b"\0" * (-len(b) % 4); data.append(b); at += len(b)
    j = json.dumps(head, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); return gzip.compress(struct.pack("<I", len(j)) + j + b"".join(data), 9, mtime=0)
def turn(axis, a):
    k = nrm(A(axis, float)); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
