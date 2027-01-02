"""The canary, after her drawing. `python bird.py OUT` makes her shape and her sheet.

She was drawn once from the side, from the front and from behind (canary/), all three in the same size. Her body takes its
outline from those three, and its paint too: every point gets it from the drawing that looks at it. She stands on y = 0 and
looks along z. The head, both wings, the tail, the lower half of the beak and the lids move by themselves in the app.
"""
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import PchipInterpolator as Curve

A = np.asarray
TAU = 2 * math.pi
BODY, HEAD, LEFT, RIGHT, TAIL, JAW, LID, LEG, EYE = range(9)
#: One point of a drawing in metres, the line on which she stands, and the middle of each drawing.
S, FOOT, MID, FACE = .0002137, 737, 285, 398
#: Around what each part turns.
PIVOTS = {HEAD: (0, .1090, .0080), LEFT: (.0330, .0960, .0040), RIGHT: (-.0330, .0960, .0040), TAIL: (0, .0120, -.0560), JAW: (0, .1252, .0330), LID: (0, .1314, .0268)}
SEES, WIDE = (.0151, .1314, .0268), .0052
OPEN = 1.25
INK, ROSE, DEEP, PALE = (A(c) for c in ((.060, .024, .026), (.76, .36, .31), (.30, .045, .050), (.97, .84, .52)))


def rows(**k):
    return {n: Curve(*A(v, float).T) for n, v in k.items()}


#: Her outline in the drawings, as (down, across): her front and her back from the side, and half of her from the front.
LINE = rows(
    front=((33, 192), (40, 158), (52, 130), (70, 108), (95, 94), (125, 92), (155, 95), (180, 99), (215, 99), (250, 96), (290, 91), (340, 90), (390, 96), (440, 110), (490, 131), (535, 160), (575, 195), (600, 226), (620, 268), (637, 330), (652, 405), (672, 458), (697, 492), (722, 520)),
    back=((33, 200), (40, 238), (52, 268), (75, 298), (105, 322), (140, 343), (175, 358), (210, 382), (245, 410), (290, 443), (340, 472), (390, 495), (440, 511), (490, 525), (540, 540), (590, 556), (640, 573), (690, 590), (722, 602)),
    half=((33, 4), (40, 42), (52, 64), (70, 80), (95, 92), (125, 99), (160, 108), (190, 117), (215, 126), (240, 142), (265, 160), (295, 176), (335, 187), (385, 190), (435, 186), (480, 177), (525, 163), (565, 147), (605, 126), (645, 100), (685, 76), (722, 60)),
)


def skin(y, a, over=0.):
    """A point of her body: `y` as in the drawings, and `a` goes round her from her left side to her front."""
    f, b, w = (LINE[k](y) for k in ('front', 'back', 'half'))
    c, s = np.cos(a), np.sin(a)
    # Her face is narrower in front, so that both eyes look forward.
    thin = 1 - .30 * np.maximum(s, 0) * np.exp(-((y - 128) / 46) ** 2)
    z = MID - ((f + b) / 2 - (b - f) / 2 * s)
    return np.stack([w * thin * c * S, (FOOT - y) * S, z * S], -1)


def sheet(many, round_):
    """Her whole body as rows of points, closer together at the top of her head."""
    t = np.linspace(0, 1, many)
    y = 33 + (722 - 33) * (t ** 1.35 * .55 + t * .45)
    a = np.linspace(0, TAU, round_ + 1)
    Y, a = np.meshgrid(y, a, indexing='ij')
    v = skin(Y.ravel(), a.ravel())
    i = np.arange(len(v)).reshape(Y.shape)
    p, q, r, s = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    f = np.r_[np.c_[p, r, q], np.c_[p, s, r]]
    return v, f, Y.ravel()


def inside(p, poly):
    x, y = p.T
    poly = A(poly, float)
    on = np.zeros(len(p), bool)
    for (x0, y0), (x1, y1) in zip(poly, np.roll(poly, -1, 0)):
        on ^= ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / (y1 - y0 + 1e-9) + x0)
    return on


#: The folded wing, as one sees it from the side and from behind.
WING = ((182, 292), (205, 276), (250, 290), (330, 330), (410, 372), (470, 398), (505, 420), (545, 500), (585, 590), (612, 690), (560, 676), (505, 650), (440, 606), (390, 572), (338, 528), (300, 512), (250, 470), (205, 418), (186, 370), (176, 325))
WING_BACK = ((203, 300), (300, 330), (365, 395), (384, 470), (386, 590), (392, 716), (360, 712), (300, 655), (262, 600), (236, 545), (214, 470), (198, 400))


def away(p, poly):
    """How far inside an outline each point is."""
    poly = A(poly, float)
    a, b = poly, np.roll(poly, -1, 0)
    k = np.clip(((p[:, None] - a) * (b - a)).sum(-1) / ((b - a) ** 2).sum(-1), 0, 1)
    far = np.linalg.norm(p[:, None] - a - k[..., None] * (b - a), axis=-1).min(1)
    return np.where(inside(p, poly), far, -far)


def cut(v, n, f, d):
    """What is left of a shape where `d` is above nought, with a clean edge."""
    v, n, d, F, new = list(v), list(n), list(d), [], {}
    def edge(a, b):
        k = (min(a, b), max(a, b))
        if k not in new:
            t = d[a] / (d[a] - d[b])
            new[k] = len(v)
            v.append(v[a] + (v[b] - v[a]) * t)
            n.append(n[a] + (n[b] - n[a]) * t)
            d.append(0.)
        return new[k]
    for t in f:
        way = []
        for a, b in zip(t, np.roll(t, -1)):
            if d[a] > 0:
                way.append(a)
            if d[a] * d[b] < 0:
                way.append(edge(a, b))
        F += [(way[0], way[i], way[i + 1]) for i in range(1, len(way) - 1)]
    v, f, ix = less(A(v), A(F))
    return v, A(n)[ix], f, A(d)[ix]


def drawn(p):
    """Where a point is in the drawing from the side, and in those from the front and from behind."""
    y = FOOT - p[:, 1] / S
    return np.c_[MID - p[:, 2] / S, y], np.c_[FACE - np.abs(p[:, 0]) / S, y]


def normals(v, f):
    n = np.zeros_like(v)
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3):
        np.add.at(n, f[:, k], c)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def tube(pts, r, seg=6):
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


def ball(at, r, rows_=9, cols=14):
    u, w = np.meshgrid(np.linspace(0, math.pi, rows_), np.linspace(0, TAU, cols + 1), indexing='ij')
    n = np.stack([np.sin(u) * np.cos(w), np.cos(u), np.sin(u) * np.sin(w)], -1).reshape(-1, 3)
    i = np.arange(len(n)).reshape(rows_, cols + 1)
    a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    return A(at) + n * r, np.r_[np.c_[a, c, b], np.c_[a, d, c]], n


class Parts:
    """`c`: a colour of its own at every point, or nothing where the drawings paint it. `how`: 0 the body, 1 a wing, 2 the tail."""
    def __init__(self):
        self.all = []

    def add(self, v, f, tag, c=None, how=0, gloss=0.):
        own = c is not None
        c = np.broadcast_to(A(c if own else (0, 0, 0), 'f4'), (len(v), 3))
        self.all.append((A(v, 'f4'), A(f, int), c, np.full(len(v), tag), np.full(len(v), gloss), np.full(len(v), 9 if own else how)))

    def done(self):
        o, F = 0, []
        for p in self.all:
            F.append(p[1] + o)
            o += len(p[0])
        v, c, t, g, h = (np.concatenate([p[i] for p in self.all]) for i in (0, 2, 3, 4, 5))
        return dict(v=v, f=np.concatenate(F), c=c, tag=t, gloss=g, how=h)


def less(v, f):
    """Only the points that are used."""
    ix, g = np.unique(f, return_inverse=True)
    return v[ix], g.reshape(-1, 3), ix


def build():
    out = Parts()
    v, f, y = sheet(46, 40)
    out.add(v, f, BODY)
    # Her wings are a sheet over her body: thin at the shoulder, and a little way off at their tips.
    v, f, y = sheet(58, 58)
    n = normals(v, f)
    side, back = drawn(v)
    for s, tag in ((1, LEFT), (-1, RIGHT)):
        back_ = np.clip((-.45 - n[:, 2]) / .35, 0, 1)
        d = away(side, WING) * (1 - back_) + away(back, WING_BACK) * back_
        d = np.minimum(d, v[:, 0] * s / S - 3)
        w, m, g, d = cut(v, n, f, d)
        far = np.clip((-.005 - w[:, 2]) / .06, 0, 1)
        w = w + m * (.0002 + .0012 * np.clip(d / 9, 0, 1) + .0022 * far)[:, None]
        # The long ones go on beyond her back.
        w = w + A((0, -.0040, -.0085)) * (np.clip((.045 - w[:, 1]) / .04, 0, 1) ** 1.5)[:, None]
        out.add(w, g, tag, how=1)
    # The soft feathers where the tail begins.
    v, f, n = ball((0, 0, 0), 1., 9, 14)
    d = A((0, -.86, -.51))
    v = A((0, .0125, -.0545)) + np.c_[n[:, 0] * .0135, 0 * n[:, 0], 0 * n[:, 0]] + np.outer(n[:, 1] * .0235, -d) + np.outer(n[:, 2] * .0095, np.cross((1, 0, 0), d))
    out.add(v, f, BODY)
    # The tail: a shallow roof of long feathers, with a notch at its end.
    m, k = 15, 13
    t, x = np.meshgrid(np.linspace(0, 1, m), np.linspace(-1, 1, k), indexing='ij')
    t, x = t.ravel(), x.ravel()
    wide = .0118 + .0066 * t
    end = 1 - .085 * (t > .99) * np.clip(1 - np.abs(x) * 1.6, 0, 1) - .03 * (t > .99) * np.abs(x) ** 6
    base, tip = A((0, .0250, -.0500)), A((0, -.0520, -.0900))
    d = (tip - base) / np.linalg.norm(tip - base)
    up = np.cross(d, (1, 0, 0))
    up = up if up[1] > 0 else -up
    long = np.linalg.norm(tip - base)
    v = base + np.outer(t * end * long, d) + np.c_[wide * x, 0 * x, 0 * x] + np.outer(.0085 * (1 - x * x) - .0025 * np.sin(t * math.pi), up)
    i = np.arange(m * k).reshape(m, k)
    a, b, c, e = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    f = np.r_[np.c_[a, b, c], np.c_[a, c, e]]
    if (normals(v, f) @ up).sum() < 0:
        f = f[:, ::-1]
    out.add(v, f, TAIL, how=2)
    out.add(v - up * .0009, f[:, ::-1], TAIL, how=3)
    # Her beak: two halves that meet in a line of ink.
    m = (10, 13)
    for tag, sgn, long, high, at in ((HEAD, 1, .0245, .0118, .1252), (JAW, -1, .0210, .0080, .1252)):
        u, w = np.meshgrid(np.linspace(0, 1, m[0]), np.linspace(0, math.pi, m[1]), indexing='ij')
        u, w = u.ravel(), w.ravel()
        r = (1 - u ** 1.25) ** .92
        v = np.c_[np.cos(w) * .0104 * r, at + np.sin(w) ** .8 * high * r * sgn - .0022 * u, .0300 + u * long]
        i = np.arange(len(v)).reshape(m)
        a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
        f = np.r_[np.c_[a, b, c], np.c_[a, c, d]]
        ridge = np.exp(-((np.sin(w) - 1) / .05) ** 2)[:, None] * .65 * (sgn > 0)
        col = ROSE * (1.08 if sgn > 0 else .84) * (1 - .18 * (u > .55))[:, None]
        col = col * (1 - ridge) + A((.96, .72, .64)) * ridge
        meet = (np.sin(w) < .05)[:, None]
        out.add(v, f if sgn > 0 else f[:, ::-1], tag, np.where(meet, INK, col), gloss=.3)
        flat = v.copy()
        flat[:, 1] = at - .0022 * u - sgn * .0002
        out.add(flat, f[:, ::-1] if sgn > 0 else f, tag, DEEP * (1.25 if sgn < 0 else .8), gloss=.1)
    for s in (-1, 1):
        at = A((s * SEES[0], *SEES[1:]))
        v, f, n = ball(at, WIDE, 11, 16)
        out.add(v, f, EYE, (.03, .013, .012), gloss=1.)
        o = A((s * .82, .05, .57))
        o /= np.linalg.norm(o)
        x = np.cross(o, (0, 1, 0))
        x /= np.linalg.norm(x)
        y = np.cross(x, o)
        t = np.linspace(0, TAU, 17)
        for r, lift, wide, c in ((.0052, .0006, .0008, INK), (.0064, -.0002, .0011, PALE)):
            out.add(*tube(at + o * lift + r * (np.cos(t)[:, None] * x * 1.05 + np.sin(t)[:, None] * y), wide, 4), HEAD, c)
        # A lid is a shell over the eye, kept closed here. Whoever shows her awake rolls it back into the head (OPEN).
        v, f, n = ball(at, WIDE * 1.10, 9, 14)
        low = (n[:, 1:2] < .34)
        out.add(v, f[n[f].mean(1)[:, 1] > .02], LID, np.where(low, INK, A((.86, .52, .085))))
    for s in (-1, 1):
        r = .0017
        x = s * .0228
        v, f, n = ball((s * .0158, .0300, -.0110), 1., 8, 12)
        v = A((s * .0158, .0290, -.0110)) + n * (.0070, .0095, .0085)
        out.add(v, f, BODY)
        out.add(*tube([(s * .0160, .0300, -.0110), (s * .0172, .0200, -.0085), (s * .0205, .0105, -.0035), (x, .0040, .0005)], (.0042, .0024, r, r * 1.25), 7), LEG, ROSE * .92)
        for a, long in ((-.50, .0110), (.02, .0125), (.52, .0110), (math.pi, .0090)):
            d = A((math.sin(a) * s, 0, math.cos(a)))
            p0 = A((x, .0036, .0005))
            way = [p0, p0 + d * long * .45 + (0, .0008, 0), p0 + d * long * .78 - (0, .0030, 0), p0 + d * long * .74 - (0, .0085, 0)]
            out.add(*tube(way, (r * 1.1, r * 1.2, r * 1.1, r * .7), 5), LEG, ROSE * .98)
            tip = way[-1]
            out.add(*tube([tip, tip - d * .0012 - (0, .0026, 0), tip - d * .0034 - (0, .0040, 0)], (r * .66, r * .42, r * .1), 4), LEG, INK * 2.6)
    return out.done()


def paints():
    """The three drawings, without what moves by itself, and each with its own colours going on beyond its edge."""
    im = {}
    for n in ('side', 'front', 'back'):
        a = A(Image.open(f'{os.path.dirname(os.path.abspath(__file__))}/canary/{n}.webp').convert('RGB'), 'f4') / 255
        im[n] = a ** 2.2
    yy, xx = np.mgrid[:1075, :800]
    f, b, w = (np.interp(yy[:, 0], np.arange(33, 723), LINE[k](np.arange(33, 723)))[:, None] for k in ('front', 'back', 'half'))
    body = (yy > 47) & (yy < 716)
    good = dict(side=body & (xx > f + 10) & (xx < b - 10), front=body & (np.abs(xx - FACE) < w - 10), back=body & (np.abs(xx - FACE) < w - 10))
    near = lambda x, y, r: np.hypot(xx - x, yy - y) < r
    good['side'] &= ~near(170, 122, 36) & ~((xx < 136) & (yy > 84) & (yy < 190))
    good['front'] &= ~near(330, 122, 29) & ~near(464, 122, 29) & ~((np.abs(xx - FACE) < 48) & (yy > 98) & (yy < 196)) & (yy < 636)
    good['front'] |= (np.abs(xx - FACE) < 50) & (yy >= 636) & (yy < 716)
    bare = {k: v.copy() for k, v in good.items()}
    p = np.c_[xx.ravel(), yy.ravel()].astype(float)
    q = np.c_[FACE - np.abs(xx.ravel() - FACE), yy.ravel()].astype(float)
    on = nd.binary_dilation(inside(p, WING).reshape(xx.shape), iterations=7)
    bare['side'] &= ~on
    bare['back'] &= ~nd.binary_dilation(inside(q, WING_BACK).reshape(xx.shape), iterations=7)
    def spread(a, ok):
        _, (y, x) = nd.distance_transform_edt(~ok, return_indices=True)
        o = a[y, x]
        s = np.stack([nd.gaussian_filter(o[..., k], 5) for k in range(3)], -1)
        return np.where(ok[..., None], a, s)
    return {k: spread(im[k], good[k]) for k in im}, {k: spread(im[k], bare[k]) for k in im}, im


def painted(light, size):
    from painted import rubbed
    at, who = rubbed(light['v'], light['f'], light['uv'], size)
    on = who >= 0
    full, bare, raw = paints()
    f = light['f'][who[on]]
    p = at[on]
    n = np.cross(light['v'][f[:, 1]] - light['v'][f[:, 0]], light['v'][f[:, 2]] - light['v'][f[:, 0]])
    n = (light['n'][f].mean(1) * .8 + n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12) * .2)
    how = light['how'][f[:, 0]]
    side, back = drawn(p)
    def take(im, q):
        return np.stack([nd.map_coordinates(im[..., k], [q[:, 1], q[:, 0]], order=1, mode='nearest') for k in range(3)], -1)
    w = np.stack([np.abs(n[:, 0]) * 1.12, np.maximum(n[:, 2], 0) + .25 * np.maximum(n[:, 1], 0), np.maximum(-n[:, 2], 0) * 1.05], 1) ** 7
    w /= w.sum(1, keepdims=True) + 1e-9
    c = np.zeros((len(p), 3), 'f4')
    for im, ok in ((bare, how == 0), (full, how == 1)):
        for k, (name, q) in enumerate((('side', side), ('front', back), ('back', back))):
            c[ok] += w[ok, k:k + 1] * take(im[name], q[ok])
    # The tail from behind, and from below as it is seen from the front.
    for k, name in ((2, 'back'), (3, 'front')):
        ok = how == k
        t = (p[ok, 1] + .0505) / (.0215 + .0505)
        q = np.c_[FACE - p[ok, 0] / S * (1.02 if k == 2 else .86), (1028 - t * (1028 - 690)) if k == 2 else (952 - t * (952 - 690))]
        im = raw[name]
        grey = (im.max(-1) - im.min(-1) < .06) & (im.min(-1) > .5)
        perch = (np.mgrid[:1075, :800][0] > 732) & (np.mgrid[:1075, :800][0] < 784) if k == 3 else np.zeros(grey.shape, bool)
        good = ~nd.binary_dilation(grey, iterations=2) & ~perch
        _, (y, x) = nd.distance_transform_edt(~good, return_indices=True)
        c[ok] = take(im[y, x], q)
    own = how == 9
    c[own] = light['c'][f[own]].mean(1)
    im = np.zeros((size, size, 3), 'f4')
    im[on] = c
    _, (y, x) = nd.distance_transform_edt(~on, return_indices=True)
    return im[y, x]


if __name__ == '__main__':
    from bake import unwrap
    OUT = sys.argv[1]
    d = build()
    n = normals(d['v'], d['f'])
    # What is looked at from close gets more of the sheet.
    ix, f, uv = unwrap(d['v'] * np.where(d['how'] == 9, 1.25, 1.)[:, None], d['f'], 1024, 5)
    light = dict(v=d['v'][ix], n=n[ix], f=f, uv=uv, **{k: d[k][ix] for k in ('c', 'tag', 'gloss', 'how')})
    im = painted(light, 1024)
    np.savez(f'{OUT}/bird.npz', **light)
    np.savez(f'{OUT}/bird-sheet.npz', im=im)
    print(len(f), 'triangles', len(ix), 'points')
