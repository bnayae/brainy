"""What people brought down into the mine, as shapes: beams, bronze, lanterns, rails. Each shape is made twice: fine, with the
grain of its wood and the dents of its iron, for the light to be worked out on it, and light, for a phone to draw.

A `Heap` keeps them. `h.at(...)` moves what comes next. x goes right, y goes up and z comes towards us, in metres.
"""
import math

import numpy as np
from stone import cells, fbm, noise

TAU = 2 * math.pi
A = np.asarray


def turn(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = (f(a) for a in (x, y, z) for f in (math.cos, math.sin))
    X = A([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], float)
    Y = A([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], float)
    Z = A([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], float)
    return Y @ X @ Z


def toward(d, up=(0, 1, 0)):
    """A turn that brings z to `d`."""
    d = A(d, float) / np.linalg.norm(d)
    up = A(up, float)
    if abs(d @ up) > .99:
        up = A((1., 0, 0))
    x = np.cross(up, d)
    x /= np.linalg.norm(x)
    return np.stack([x, np.cross(d, x), d], 1)


# ---- Paints: from a point of the thing itself to a colour as light gives it back, and how deep it lies there, in metres
def wood(tone=(.33, .175, .085), worn=.5, seed=0):
    def f(p, n, long):
        # The grain goes along the longest side.
        q = np.roll(p, 2 - long, axis=1) + seed * 1.37
        ring = np.hypot(q[:, 0] + .05 * noise(q, (1, 1, .9), 7), q[:, 1] + .06 + .04 * noise(q, (1, 1, .7), 8))
        knot = np.exp(-(cells(q, (.16, .16, .62), 9 + seed)[0] / .16) ** 2)
        g = .5 + .5 * np.sin((ring * 210 + 2.2 * noise(q, (.10, .10, .9), 10) + 9 * knot))
        fine = noise(q, (.006, .006, .16), 11)
        split = np.clip(noise(q, (.035, .035, .8), 12) - .62, 0, 1) * 2.6
        c = A(tone) * (.74 + .42 * g + .16 * fine)[:, None] * (1 - .45 * knot)[:, None]
        grey = worn * np.clip(.35 + .6 * fbm(q, (.25, .25, .7), 13, 3), 0, 1)
        c = c * (1 - .55 * grey[:, None]) + A([.20, .165, .145]) * (.55 * grey[:, None])
        c = c * (1 - .8 * np.clip(split, 0, 1))[:, None]
        return c, .0018 * g - .005 * np.clip(split, 0, 1) + .0035 * noise(q, (.09, .09, .5), 14)
    return f


def iron(tone=(.105, .100, .110), rust=.45):
    def f(p, n, long):
        r = np.clip(rust * 1.5 * (fbm(p, .22, 21, 4) + .25), 0, 1)
        ham = cells(p, .035, 22)[0]
        c = A(tone) * (1 + .25 * noise(p, .05, 23))[:, None]
        c = c * (1 - r[:, None]) + A([.27, .105, .045]) * (.75 + .4 * noise(p, .02, 24))[:, None] * r[:, None]
        return c, .0016 * ham - .0012 * r
    return f


def brass(tone=(.72, .46, .17), dull=.35):
    def f(p, n, long):
        d = np.clip(dull * 1.6 * (fbm(p, .16, 31, 4) + .2), 0, 1)
        c = A(tone) * (1 + .08 * noise(p, .03, 32))[:, None]
        c = c * (1 - .62 * d[:, None]) + A([.085, .105, .070]) * (.62 * d[:, None])
        return c, .0006 * cells(p, .03, 33)[0]
    return f


def dressed(tone=(.345, .300, .290), seed=0):
    """Stone that a mason has cut."""
    def f(p, n, long):
        q = p + seed * 3.1
        g = fbm(q, .30, 41, 5)
        pits = np.clip(.30 - cells(q, .045, 42)[0], 0, 1)
        tint = .5 + .5 * noise(q, .9, 43)
        c = (A(tone) * (1 - tint[:, None]) + A([.40, .315, .235]) * tint[:, None]) * (1 + .26 * g - .9 * pits)[:, None]
        chisel = noise(q @ turn(.3, .4, .7), (.012, .25, .25), 44)
        return c, .016 * g - .012 * pits + .0022 * chisel
    return f


def rope(tone=(.46, .33, .18)):
    def f(p, n, long):
        return A(tone) * (.8 + .35 * noise(p, .012, 51))[:, None], .002 * noise(p, .012, 51)
    return f


def ore(p, n, long):
    c = A([.215, .180, .190]) * (1 + .3 * fbm(p, .12, 61, 3))[:, None]
    v = np.exp(-(noise(p, .16, 62, 3) / .10) ** 2)[:, None]
    g = np.exp(-(noise(p + 5, .22, 63, 3) / .07) ** 2)[:, None]
    c = c * (1 - .8 * v) + A([.07, .36, .29]) * .8 * v
    c = c * (1 - .9 * g) + A([.78, .52, .20]) * .9 * g
    return c, .012 * fbm(p, .09, 64, 3)


def glass(p, n, long):
    return np.tile(A([.85, .80, .66]), (len(p), 1)), np.zeros(len(p))


def coal(p, n, long):
    return A([.035, .030, .034]) * (1 + .5 * fbm(p, .08, 71, 3))[:, None], .010 * fbm(p, .07, 72, 3)


class Heap:
    """Shapes, and what each is made of. `metal`: 0 stone and wood, 1 polished; `tag`: what it belongs to."""

    def __init__(self, fine=True):
        self.fine = fine
        self.v, self.n, self.f, self.c, self.m, self.t, self.many = [], [], [], [], [], [], 0
        self.R, self.T = np.eye(3), np.zeros(3)
        self._was = []
        self.tag = 0

    def at(self, x=0, y=0, z=0, R=None):
        self._was.append((self.R, self.T))
        self.T = self.R @ A((x, y, z), float) + self.T
        self.R = self.R @ (np.eye(3) if R is None else R)
        return self

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.R, self.T = self._was.pop()

    def put(self, v, f, paint, metal=0., long=None, smooth=True, swell=1.):
        v, f = A(v, float), A(f, int).reshape(-1, 3)
        if not smooth:
            v, f = v[f.ravel()], np.arange(f.size).reshape(-1, 3)
        n = _normals(v, f)
        if long is None:
            long = int(np.ptp(v, axis=0).argmax())
        # What is painted lies where the thing itself is, and not where it stands, so every copy has another grain.
        q = v + (self.T * (1.7, .9, 1.3)) % 7
        c, deep = paint(q.astype('f4'), n, long)
        if self.fine and swell:
            # Points that lie in one place move together.
            _, one = np.unique((v * 4e3).round().astype(np.int64), axis=0, return_inverse=True)
            one = one.ravel()
            m = np.zeros((one.max() + 1, 3))
            for k in range(3):
                m[:, k] = np.bincount(one, n[:, k])
            m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
            v = v + m[one] * (deep * swell)[:, None]
            n = _normals(v, f)
        self.v.append(v @ self.R.T + self.T)
        self.n.append(n @ self.R.T)
        self.f.append(f + self.many)
        self.c.append(c)
        self.m.append(np.full(len(v), metal))
        self.t.append(np.full(len(v), self.tag))
        self.many += len(v)

    def done(self):
        return {k: np.concatenate(getattr(self, k)) for k in 'vnfcmt'}

    # ---- Shapes
    def block(self, size, paint, bevel=.02, metal=0., step=.022, bulge=None, long=None, warp=0., seed=0):
        """A box with soft edges. `warp`: how crooked it is, in metres."""
        half = A(size, float) / 2
        r = min(bevel, half.min() * .98)
        V, F, k = [], [], 0
        for ax in range(3):
            a, b = [i for i in range(3) if i != ax]
            lines = []
            for i in (a, b):
                inner = half[i] - r
                if self.fine:
                    m = max(2, int(2 * inner / step) + 1)
                    lines.append(np.r_[-half[i], -inner - r * .55, np.linspace(-inner, inner, m), inner + r * .55, half[i]])
                elif r < .018:
                    # So small an edge is only in the light that lies on it.
                    lines.append(A([-half[i], half[i]]))
                else:
                    lines.append(A([-half[i], -inner, inner, half[i]]))
            for s in (-1, 1):
                g, h = np.meshgrid(*lines, indexing='ij')
                v = np.zeros((g.size, 3))
                v[:, a], v[:, b], v[:, ax] = g.ravel(), h.ravel(), s * half[ax]
                x, y = g.shape
                i = np.arange(x * y).reshape(x, y)
                q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
                t = np.r_[q[:, (0, 1, 2)], q[:, (0, 2, 3)]]
                # The corners of a light one would only be folded.
                if (s > 0) != (ax != 1):
                    t = t[:, ::-1]
                V.append(v)
                F.append(t + k)
                k += len(v)
        V = np.concatenate(V)
        if self.fine or r >= .018:
            inner = np.clip(V, -(half - r), half - r)
            d = V - inner
            V = inner + d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9) * r
        if bulge is not None:
            V = bulge(V)
        if warp:
            rng = np.random.default_rng(seed + 77)
            l = int(half.argmax())
            u = V[:, l] / half[l]
            for i in range(3):
                if i != l:
                    a = rng.normal(0, warp, 3)
                    V[:, i] += a[0] * (u**2 - .4) + a[1] * u + .5 * a[2] * np.sin(u * 4 + seed)
        self.put(V, _weld(V, np.concatenate(F)), paint, metal, long)

    def turned(self, line, paint, metal=0., seg=None, caps=True, step=.02, round=48):
        """Turned on a lathe around y: `line` is radius and height, from the bottom up."""
        line = A(line, float)
        if self.fine:
            pts = [line[:1]]
            for a, b in zip(line[:-1], line[1:]):
                m = max(1, int(np.linalg.norm(b - a) / step))
                pts.append(a + (b - a) * (np.arange(1, m + 1) / m)[:, None])
            line = np.concatenate(pts)
        seg = seg or (56 if self.fine else 14)
        if self.fine:
            seg = max(seg, round)
        t = np.arange(seg + 1) * TAU / seg
        r, y = line[:, 0][:, None], line[:, 1][:, None]
        V = np.stack([r * np.cos(t), np.broadcast_to(y, (len(line), seg + 1)), r * np.sin(t)], -1).reshape(-1, 3)
        i = np.arange(len(line) * (seg + 1)).reshape(len(line), seg + 1)
        a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
        F = [np.c_[a, b, c], np.c_[a, c, d]]
        if caps:
            for k, up in ((0, -1), (len(line) - 1, 1)):
                if line[k, 0] > 1e-4:
                    V = np.r_[V, [[0, line[k, 1], 0]], V[i[k]]]
                    o = len(V) - seg - 2
                    j = np.arange(seg)
                    F.append(np.c_[np.full(seg, o), o + 1 + j, o + 2 + j][:, ::-1 if up > 0 else 1])
        self.put(V, np.concatenate(F), paint, metal, 1)

    def pipe(self, pts, r, paint, metal=0., seg=8, closed=False, flat=1., twist=0.):
        """A round bar along a line. `flat`: below 1 it is a band. `twist`: strands of a rope."""
        pts = A(pts, float)
        r = A(r, float)
        if self.fine:
            old = len(pts)
            pts = smooth(pts, closed, .016 if r.max() < .05 else .03)
            if r.ndim:
                r = np.interp(np.linspace(0, 1, len(pts)), np.linspace(0, 1, old), r)
            seg = max(seg * 2, 16)
        else:
            # What is thin needs no more than four or five sides, and a ring no more than two dozen corners.
            seg = min(seg, 4 if r.max() < .016 else 5 if r.max() < .032 else seg)
            if closed and len(pts) > 30:
                pts = pts[::2]
        n = len(pts)
        d = np.roll(pts, -1, 0) - np.roll(pts, 1, 0) if closed else np.gradient(pts, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12
        up = A((0., 1, 0)) if abs(d[0] @ (0, 1, 0)) < .9 else A((1., 0, 0))
        X, Y = [], []
        for k in range(n):
            x = np.cross(up, d[k])
            x /= np.linalg.norm(x) + 1e-12
            up = np.cross(d[k], x)
            X.append(x)
            Y.append(up)
        X, Y = A(X), A(Y)
        t = np.arange(seg) * TAU / seg
        rr = np.broadcast_to(r, (n,))[:, None]
        if twist and self.fine:
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))][:, None]
            rr = rr * (1 + .16 * np.abs(np.sin(1.5 * (t + s * twist))) - .08)
        V = (pts[:, None] + (rr * np.cos(t))[..., None] * X[:, None] + flat * (rr * np.sin(t))[..., None] * Y[:, None]).reshape(-1, 3)
        i = np.arange(n * seg).reshape(n, seg)
        j = np.roll(i, -1, 1)
        up_, lo = (np.roll(i, -1, 0), i) if closed else (i[1:], i[:-1])
        ju, jl = (np.roll(j, -1, 0), j) if closed else (j[1:], j[:-1])
        F = [np.c_[lo.ravel(), ju.ravel(), up_.ravel()], np.c_[lo.ravel(), jl.ravel(), ju.ravel()]]
        if not closed:
            V = np.r_[V, pts[:1], pts[-1:]]
            k = np.arange(seg)
            F += [np.c_[np.full(seg, n * seg), (k + 1) % seg, k], np.c_[np.full(seg, n * seg + 1), i[-1][k], i[-1][(k + 1) % seg]]]
        self.put(V, np.concatenate(F), paint, metal)

    def lump(self, r, paint, seed=0, metal=0., rough=.28):
        """A broken stone."""
        m = 26 if self.fine else 4 if max(r) < .3 else 6
        u, w = np.meshgrid(np.linspace(0, math.pi, m), np.linspace(0, TAU, 2 * m - 1), indexing='ij')
        V = np.stack([np.sin(u) * np.cos(w), np.cos(u), np.sin(u) * np.sin(w)], -1).reshape(-1, 3)
        rng = np.random.default_rng(seed)
        # Flat faces: everything beyond a plane is cut off.
        k = np.ones(len(V))
        for _ in range(11):
            d = rng.normal(size=3)
            d /= np.linalg.norm(d)
            k = np.minimum(k, rng.uniform(1 - rough * 1.6, .95) / np.maximum(V @ d, 1e-3))
        V = V * k[:, None] * A(r, float)
        i = np.arange(len(V)).reshape(m, -1)
        a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
        self.put(V, np.r_[np.c_[a, c, b], np.c_[a, d, c]], paint, metal, 0)


def smooth(pts, closed=False, step=.02):
    """More points along a line that bends softly."""
    p = np.r_[pts[-1:], pts, pts[:2]] if closed else np.r_[2 * pts[:1] - pts[1:2], pts, 2 * pts[-1:] - pts[-2:-1]]
    out = []
    for a, b, c, d in zip(p[:-3], p[1:-2], p[2:-1], p[3:]):
        m = max(1, int(np.linalg.norm(c - b) / step))
        t = (np.arange(m) / m)[:, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    if not closed:
        out.append(pts[-1:])
    return np.concatenate(out)


def _weld(v, f):
    """Triangles without those that are folded into a line."""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    return f[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10]


def _normals(v, f):
    """Soft ones, also where two sides only meet in one place, unless the edge between them is sharp."""
    a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    _, one = np.unique((v * 4e3).round().astype(np.int64), axis=0, return_inverse=True)
    one = one.ravel()
    n = np.zeros((one.max() + 1, 3))
    for i in range(3):
        for k in range(3):
            n[:, k] += np.bincount(one[f[:, i]], a[:, k], len(n))
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    return n[one]
