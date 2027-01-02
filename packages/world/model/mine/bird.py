"""The canary, feather by feather. `python bird.py OUT` makes its fine shape and a light one with one picture.

She stands on y = 0 and looks along z. Her parts move by themselves in the app: the head, both wings, the tail, the lower
half of her beak and her eyelids, each around a point that is written in the file.
"""
import math
import sys

import numpy as np
from skimage.measure import marching_cubes
from stone import noise, normals, smin

A = np.asarray
TAU = 2 * math.pi
BODY, HEAD, LEFT, RIGHT, TAIL, JAW, LID, LEG, EYE = range(9)
#: Around what each part turns.
PIVOTS = {HEAD: (0, .1165, .0150), LEFT: (.0330, .1010, .0180), RIGHT: (-.0330, .1010, .0180), TAIL: (0, .0560, -.0440), JAW: (0, .1352, .0520), LID: (0, .1450, .0385)}
#: How far a lid is rolled back while she is awake.
OPEN = 1.25


def egg(p, at, half, pitch=0.):
    c, s = math.cos(pitch), math.sin(pitch)
    q = p - A(at, 'f4')
    y, z = q[:, 1] * c - q[:, 2] * s, q[:, 1] * s + q[:, 2] * c
    q = np.c_[q[:, 0], y, z] / A(half, 'f4')
    l = np.linalg.norm(q, axis=1)
    g = np.linalg.norm(q / A(half, 'f4'), axis=1)
    return l * (l - 1) / np.maximum(g, 1e-6)


def skin(p):
    """How far a point is from her body."""
    d = egg(p, (0, .0760, -.0080), (.0365, .0345, .0560), .72)
    d = smin(d, egg(p, (0, .0820, .0130), (.0375, .0420, .0350), .25), .022)
    d = smin(d, egg(p, (0, .1165, .0170), (.0270, .0300, .0250)), .026)
    d = smin(d, egg(p, (0, .1400, .0245), (.0262, .0245, .0285)), .012)
    d = smin(d, egg(p, (0, .1400, .0410), (.0150, .0145, .0170)), .012)
    d = smin(d, egg(p, (0, .0560, -.0440), (.0165, .0125, .0260), .55), .020)
    for s in (-1, 1):
        d = smin(d, egg(p, (s * .0150, .0520, .0030), (.0140, .0170, .0160)), .012)
    return d


def up(p, e=6e-4):
    g = np.stack([skin(p + np.eye(3, dtype='f4')[i] * e) - skin(p - np.eye(3, dtype='f4')[i] * e) for i in range(3)], 1)
    return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)


def onto(p, over=0., n=3):
    for _ in range(n):
        p = p - up(p) * skin(p)[:, None]
    return p + up(p) * over


def shell(over, cell):
    lo, hi = A((-.055, .015, -.090)), A((.055, .180, .075))
    m = np.ceil((hi - lo) / cell).astype(int)
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(m[i]) * cell for i in range(3)], indexing='ij'), -1).reshape(-1, 3).astype('f4')
    v, f, _, _ = marching_cubes(skin(g).reshape(m), over, spacing=(cell,) * 3)
    v = v + lo
    f = f.astype(int)
    if (normals(v, f) * up(v.astype('f4'))).sum() < 0:
        f = f[:, ::-1]
    return v.astype('f4'), f


YELLOW, WARM, PALE, DEEP, WING = (A(c) for c in ((.93, .60, .030), (.95, .44, .012), (.96, .80, .28), (.52, .25, .012), (.40, .235, .045)))


def tone(p):
    """Her colour: warmest on the breast and the crown, pale below."""
    low = np.clip((.062 - p[:, 1]) / .03, 0, 1)[:, None]
    front = np.clip((p[:, 2] - .012) / .03, 0, 1)[:, None] * np.clip(1 - np.abs(p[:, 1:2] - .098) / .035, 0, 1)
    crown = np.clip((p[:, 1:2] - .148) / .016, 0, 1)
    c = YELLOW * (1 - low) + PALE * low
    c = c * (1 - .65 * front) + WARM * .65 * front
    return c * (1 - .40 * crown) + WARM * .40 * crown


def leaf(base, along, side, long, wide, lift, colours, rows=9, cols=7, bend=0., hug=True, tip=.55, stand=.0006, ragged=0):
    """One feather: where it grows, which way it lies, and how it lifts at its end."""
    u, w = np.meshgrid(np.linspace(0, 1, rows), np.linspace(-1, 1, cols), indexing='ij')
    u, w = u.ravel(), w.ravel()
    half = wide / 2 * np.minimum(1, (u + .10) * 3.2) * np.sqrt(np.clip(1 - np.clip((u - tip) / (1.001 - tip), 0, 1) ** 2, 0, 1))
    if ragged:
        # Its end is loose: every barb is a little longer or shorter than the next.
        u = u * (1 - .17 * np.clip(u - .45, 0, 1) * (1 + np.sin(w * 23 + ragged) + .7 * np.sin(w * 51 + ragged * 2)))
    p = A(base) + np.outer(u * long, along) + np.outer(w * half + bend * u * u * long, side)
    if hug:
        p = onto(p.astype('f4'), 0, 2)
        q = up(p)
        p = p + q * (stand + lift * u**1.5 + .0007 * (1 - w * w))[:, None]
    i = np.arange(rows * cols).reshape(rows, cols)
    a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    f = np.r_[np.c_[a, b, c], np.c_[a, c, d]]
    col = colours(u, w, p)
    return p, f, col


def soft(c, seed):
    """A small feather: deep at its root, bright at its edge, with the fine lines of its barbs."""
    def g(u, w, p):
        k = (.62 + .46 * u)[:, None]
        barb = 1 + .07 * np.sin(40 * (u * 1.2 - np.abs(w) * .55) + seed)
        return np.clip(c * k * barb[:, None] * (1 + .10 * (np.abs(w) < .10))[:, None], 0, 1)
    return g


def flight(seed, dark=.75):
    """A long one of the wing or the tail: a dark vane with a yellow edge."""
    def g(u, w, p):
        edge = np.clip((np.abs(w) - .42) / .25, 0, 1)[:, None]
        c = (WING * dark + YELLOW * (1 - dark)) * (1 - edge) + A((.97, .72, .12)) * edge
        barb = 1 + .10 * np.sin(38 * (u * 1.1 - np.abs(w) * .22) + seed)
        quill = np.exp(-(w / .07) ** 2)[:, None]
        return np.clip(c * barb[:, None] * (.82 + .25 * u)[:, None] * (1 - .35 * quill) + .10 * quill, 0, 1)
    return g


def ball(at, half, rows=24, cols=32):
    u, w = np.meshgrid(np.linspace(0, math.pi, rows), np.linspace(0, TAU, cols + 1), indexing='ij')
    n = np.stack([np.sin(u) * np.cos(w), np.cos(u), np.sin(u) * np.sin(w)], -1).reshape(-1, 3)
    i = np.arange(len(n)).reshape(rows, cols + 1)
    a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    return A(at) + n * A(half), np.r_[np.c_[a, c, b], np.c_[a, d, c]], n


def tube(pts, r, seg=10):
    pts, r = A(pts, float), np.broadcast_to(A(r, float), (len(pts),))
    d = np.gradient(pts, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    V = []
    for p, q, k in zip(pts, d, r):
        x = np.cross(q, (.3, .1, .9))
        x /= np.linalg.norm(x)
        y = np.cross(q, x)
        t = np.arange(seg) * TAU / seg
        V.append(p + k * (np.cos(t)[:, None] * x + np.sin(t)[:, None] * y))
    V = np.concatenate(V + [pts[-1:]])
    i = np.arange(len(pts) * seg).reshape(-1, seg)
    j = np.roll(i, -1, 1)
    F = [np.c_[i[:-1].ravel(), i[1:].ravel(), j[1:].ravel()], np.c_[i[:-1].ravel(), j[1:].ravel(), j[:-1].ravel()], np.c_[i[-1], np.full(seg, len(V) - 1), j[-1]]]
    return V, np.concatenate(F)


class Parts:
    def __init__(self):
        self.all = []

    def add(self, v, f, c, tag, gloss=0.):
        v, f = A(v, 'f4'), A(f, int)
        c = np.broadcast_to(A(c, 'f4'), (len(v), 3))
        self.all.append((v, f, c, np.full(len(v), tag), np.full(len(v), gloss)))

    def done(self):
        o, F = 0, []
        for p in self.all:
            F.append(p[1] + o)
            o += len(p[0])
        v, c, t, g = (np.concatenate([p[i] for p in self.all]) for i in (0, 2, 3, 4))
        return v, np.concatenate(F), c, t, g


def wing(out, side, fine):
    """A folded wing: long feathers that lie over each other like a fan that is closed, and short ones on them."""
    tag = LEFT if side > 0 else RIGHT
    root = A(PIVOTS[LEFT]) * (side, 1, 1)
    end = A((side * .0110, .0520, -.0830))
    rows, cols = (34, 15) if fine else (5, 3)
    n = 13
    for i in range(n):
        k = i / (n - 1)
        # The first lie lowest and reach furthest back.
        base = root + A((side * (.001 - .004 * k), -.022 + .034 * k, -.010 - .022 * k))
        to = end + A((side * (.003 + .012 * k), .001 + .040 * k**1.3, .002 + .050 * k**1.3))
        d = to - base
        long = np.linalg.norm(d)
        d /= long
        m = up((base + d * long * .3)[None].astype('f4'))[0]
        s = np.cross(m, d)
        s /= np.linalg.norm(s)
        if s[1] > 0:
            s = -s
        p, f, c = leaf(base, d, s, long, .0115 + .003 * k, .0004, flight(i * 2.1, .90 - .30 * k), rows, cols, tip=.72, stand=.0010 + .00030 * i)
        out.add(p, f, c, tag)
    for row, (many, size, high, back) in enumerate(((8, .0250, .0030, .012), (9, .0185, .0037, .005), (9, .0140, .0043, -.001), (8, .0105, .0048, -.0065))):
        for i in range(many):
            k = i / (many - 1)
            base = root + A((side * .002, -.020 + .030 * k, -back - .010 * k + .006))
            d = A((side * -.10, -.28 - .25 * (1 - k), -1.))
            d /= np.linalg.norm(d)
            m = up(base[None].astype('f4'))[0]
            s = np.cross(m, d)
            s /= np.linalg.norm(s)
            tint = YELLOW * (1 - (.34, .20, .09, 0)[row]) + WING * (.34, .20, .09, 0)[row]
            p, f, c = leaf(base, d, s, size, size * .46, .0004, soft(tint, i + row * 7), *((15, 9) if fine else (4, 3)), stand=high * .75 + .00016 * i, ragged=(i + row * 5 + 1) * fine)
            out.add(p, f, c, tag)


def tail(out, fine):
    root = A((0, .0560, -.0440))
    n = 10
    for i in range(n):
        k = (i - (n - 1) / 2) / ((n - 1) / 2)
        d = A((.24 * k, -.60, -.80))
        d /= np.linalg.norm(d)
        s = A((1., 0, 0)) - d * d[0]
        s /= np.linalg.norm(s)
        if k < 0:
            s = -s
        m = np.cross(s, d)
        m = m if m[1] > 0 else -m
        rows, cols = (34, 15) if fine else (5, 3)
        p, f, c = leaf(root + m * (.0014 - .0012 * abs(k)) + A((.0042 * k, 0, 0)), d, s, .0720 - .0035 * abs(k) * 2, .0130, 0, flight(i * 1.7, .8), rows, cols, bend=.03, hug=False, tip=.88)
        u = ((p - root) @ d)[:, None]
        p = p + m * 6. * u**2 * .35
        out.add(p, f, c, TAIL)


def coat(out, seed=3):
    """Everything that is small and soft: about two thousand feathers, each over the next one behind it."""
    rng = np.random.default_rng(seed)
    v, f = shell(0, .0016)
    a = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1)
    pick = rng.choice(len(f), 40000, p=a / a.sum())
    w = rng.dirichlet((1, 1, 1), 40000)
    p = (v[f[pick]] * w[..., None]).sum(1)
    size = .0052 + .0085 * np.clip((.134 - p[:, 1]) / .035, 0, 1) - .0016 * np.clip((p[:, 2] - .03) / .02, 0, 1)
    # They keep a distance, closer on the face.
    from scipy.spatial import cKDTree
    tree, free, keep = cKDTree(p), np.ones(len(p), bool), []
    for i in range(len(p)):
        if free[i]:
            keep.append(i)
            free[tree.query_ball_point(p[i], size[i] * .24)] = False
    p, size = onto(p[keep].astype('f4')), size[keep]
    n = up(p)
    beak = A((0, .1385, .0600))
    away = p - beak
    down = np.where(p[:, 1:2] > .118, away, A((0, -.62, -.78)) + .25 * away / np.linalg.norm(away, axis=1, keepdims=True))
    down[(p[:, 2] > .010) & (p[:, 1] <= .118)] += (0, -.9, .35)
    d = down - n * (down * n).sum(1, keepdims=True)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    d += rng.normal(0, .07, d.shape)
    d -= n * (d * n).sum(1, keepdims=True)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    c = tone(p) * (1 + rng.normal(0, .045, (len(p), 1)))
    # None where the eyes and the beak are.
    eyes = np.minimum(np.linalg.norm(p - (.0250, .1450, .0405), axis=1), np.linalg.norm(p - (-.0250, .1450, .0405), axis=1))
    ok = (eyes > .0062) & (np.linalg.norm((p - (0, .1365, .0530)) * (1, 1, .7), axis=1) > .0078)
    for i in np.nonzero(ok)[0]:
        s = np.cross(n[i], d[i])
        q, g, col = leaf(p[i], d[i], s, size[i] * 1.45, size[i] * .66, .00035 + .00055 * (size[i] > .011), soft(c[i], i), 15, 11, tip=.30, stand=.0002, ragged=i + 1)
        out.add(q, g, col, BODY)
    print('small feathers', int(ok.sum()))


def hard(out, fine):
    """The beak, the eyes with their lids, and the legs."""
    horn, rosy = A((.86, .56, .42)), A((.80, .42, .34))
    m = (18, 24) if fine else (7, 10)
    for tag, sgn, long, high in ((BODY, 1, .0175, .0078), (JAW, -1, .0140, .0050)):
        u, w = np.meshgrid(np.linspace(0, 1, m[0]), np.linspace(0, math.pi, m[1]), indexing='ij')
        u, w = u.ravel(), w.ravel()
        r = np.sqrt(np.clip(1 - u**1.35, 0, 1))
        x, y = np.cos(w) * .0068 * r, np.sin(w) * high * r * sgn
        v = np.c_[x, .1372 + y - .0042 * u**2 - (sgn < 0) * .0002, .0475 + u * long]
        i = np.arange(len(v)).reshape(m)
        a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
        f = np.r_[np.c_[a, b, c], np.c_[a, c, d]]
        col = horn * (1.02 - .22 * u)[:, None]
        out.add(v, f if sgn > 0 else f[:, ::-1], col, HEAD if tag == BODY else JAW, .6)
        # Inside it is rosy.
        flat = v.copy()
        flat[:, 1] = .1372 - .0042 * u**2 - sgn * .0001
        out.add(flat, f[:, ::-1] if sgn > 0 else f, rosy * .55, HEAD if tag == BODY else JAW, .2)
    for s in (-1, 1):
        at = (s * .0192, .1450, .0385)
        v, f, n = ball(at, (.0072, .0078, .0078), *((24, 32) if fine else (8, 12)))
        out.add(v, f, (.012, .009, .010), EYE, 1.)
        # A lid is a shell over the eye. It waits above it.
        v, f, n = ball(at, (.0079, .0085, .0085), *((24, 32) if fine else (9, 12)))
        keep = (n[f].mean(1)[:, 1] > .02)
        # It is kept closed here. Whoever shows her awake rolls it back into the head (OPEN).
        out.add(v, f[keep], tone(A([at])) * .78, LID)
    for s in (-1, 1):
        r = .0017
        out.add(*tube([(s * .0135, .0420, .0045), (s * .0140, .0270, .0000), (s * .0140, .0120, .0020), (s * .0140, .0030, .0030)], (.0030, .0021, r, r * 1.1), 12 if fine else 5), rosy, LEG, .3)
        for a, long in ((-.45, .016), (0, .019), (.45, .016), (math.pi, .012)):
            d = A((math.sin(a) * s, 0, math.cos(a)))
            p0 = A((s * .0140, .0030, .0030))
            out.add(*tube([p0, p0 + d * long * .45 + (0, .0022, 0), p0 + d * long * .85 - (0, .0026, 0), p0 + d * long - (0, .0070, 0)], (r, r, r * .9, r * .35), 10 if fine else 4), rosy * .95, LEG, .3)


def fluff(out, fine, seed=8):
    """A few ends of feathers that stand out, so that her outline is soft."""
    rng = np.random.default_rng(seed)
    for lo, hi, many, long in (((-.03, .035, -.03), (.03, .060, .03), 46, .016), ((-.022, .152, .0), (.022, .170, .045), 26, .010), ((-.025, .088, .03), (.025, .125, .05), 30, .011)):
        for _ in range(many):
            p = onto(rng.uniform(lo, hi, (1, 3)).astype('f4'))
            n = up(p)[0]
            d = A((0, -.5, -.85)) if p[0, 1] > .13 else A((0, -1., -.25))
            d = d - n * (d @ n) * .86 + n * .16
            d /= np.linalg.norm(d)
            s = np.cross(n, d)
            s /= np.linalg.norm(s)
            c = tone(p)[0]
            v, f, col = leaf(p[0] - d * long * .3, d, s, long, long * .5, 0, soft(c * 1.05, 1), *((11, 7) if fine else (3, 3)), hug=False, tip=.3)
            out.add(v, f, col, BODY)


def build(fine):
    out = Parts()
    if fine:
        v, f = shell(0, .0016)
        out.add(v, f, tone(v) * (.5 + .4 * np.clip((v[:, 2:] - .046) / .004, 0, 1)), BODY)
        coat(out)
    else:
        import fast_simplification as fs
        v, f = shell(.0019, .0022)
        v, f = fs.simplify(v.astype('f4'), f.astype('i4'), target_count=2600, agg=3)
        out.add(v, f, tone(v), BODY)
    for s in (1, -1):
        wing(out, s, fine)
    tail(out, fine)
    hard(out, fine)
    fluff(out, fine)
    return out.done()


if __name__ == '__main__':
    import time
    t = time.time()
    for fine in (False, True):
        v, f, c, tag, gloss = build(fine)
        print('fine' if fine else 'light', len(f), 'triangles', round(time.time() - t, 1))
        np.savez(f'{sys.argv[1]}/bird-{"fine" if fine else "light"}.npz', v=v, f=f, c=c, tag=tag, gloss=gloss)
