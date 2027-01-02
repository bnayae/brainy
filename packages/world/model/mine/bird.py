"""The canary, after her drawing. `python bird.py OUT` makes her shape and her sheet.

She was drawn once from the side, from the front and from behind (canary/), all three in the same size. Her body takes its
outline from those three, and its paint too: every point gets it from the drawing that looks at it. She stands on y = 0 and
looks along z. The head, both wings, the tail, the lower half of the beak and the lids move by themselves in the app.

She is made twice, each time from a drawing of her own: well, and tired, when all of her feathers stand off. So both are as
sharp as they were drawn, and neither is the other one blown up.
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
OPEN = 1.25
INK, ROSE, DEEP, PALE = (A(c) for c in ((.060, .024, .026), (.76, .36, .31), (.30, .045, .050), (.97, .84, .52)))


def rows(**k):
    return {n: Curve(*A(v, float).T) for n, v in k.items()}


#: What her drawings say, for each of the two. `S`: one point of a drawing in metres. `FOOT`: the line on which she stands.
#: `MID`, `FACE`: the middle of her from the side and from the front. `LINE`: her outline as (down, across): her front and
#: her back from the side, and half of her from the front. `WING`, `WING_BACK`: the folded wing, from the side and from
#: behind. `PIVOTS`: around what each part turns. `SEES`, `WIDE`: her eyes.
WELL = dict(
    name='', S=.0002137, FOOT=737, MID=285, FACE=398, top=33, end=722,
    PIVOTS={HEAD: (0, .1090, .0080), LEFT: (.0330, .0960, .0040), RIGHT: (-.0330, .0960, .0040), TAIL: (0, .0120, -.0560), JAW: (0, .1252, .0330), LID: (0, .1314, .0268)},
    SEES=(.0151, .1314, .0268), WIDE=.0052,
    LINE=rows(
    front=((33, 192), (40, 158), (52, 130), (70, 108), (95, 94), (125, 92), (155, 95), (180, 99), (215, 99), (250, 96), (290, 91), (340, 90), (390, 96), (440, 110), (490, 131), (535, 160), (575, 195), (600, 226), (620, 268), (637, 330), (652, 405), (672, 458), (697, 492), (722, 520)),
    back=((33, 200), (40, 238), (52, 268), (75, 298), (105, 322), (140, 343), (175, 358), (210, 382), (245, 410), (290, 443), (340, 472), (390, 495), (440, 511), (490, 525), (540, 540), (590, 556), (640, 573), (690, 590), (722, 602)),
    half=((33, 4), (40, 42), (52, 64), (70, 80), (95, 92), (125, 99), (160, 108), (190, 117), (215, 126), (240, 142), (265, 160), (295, 176), (335, 187), (385, 190), (435, 186), (480, 177), (525, 163), (565, 147), (605, 126), (645, 100), (685, 76), (722, 60)),
),
    WING=((182, 292), (205, 276), (250, 290), (330, 330), (410, 372), (470, 398), (505, 420), (545, 500), (585, 590), (612, 690), (560, 676), (505, 650), (440, 606), (390, 572), (338, 528), (300, 512), (250, 470), (205, 418), (186, 370), (176, 325)),
    WING_BACK=((203, 300), (300, 330), (365, 395), (384, 470), (386, 590), (392, 716), (360, 712), (300, 655), (262, 600), (236, 545), (214, 470), (198, 400)),
    thin=(.30, 128), beak=(.1252, .0300, .0245, .0118, .0210, .0080, .0104), rump=(.0125, -.0545, .0135), tail=((0, .0250, -.0500), (0, -.0520, -.0900), .0118, .0066), stands=.0300,
    eyes=((170, 122, 36), (67, 122, 29)), face=((136, 84, 190), (48, 98, 196)), below=636,
    tails=(1028, 690, 1.02, 398, 952, 690, .86, 398), tail_y=(-.0505, .0215), perch=(732, 784), tufts=0, sharp=7,
)
TIRED = dict(
    name='-tired', S=.000195, FOOT=754, MID=300, FACE=398, top=27, end=744,
    PIVOTS={HEAD: (0, .0960, .0040), LEFT: (.0450, .0880, .0000), RIGHT: (-.0450, .0880, .0000), TAIL: (0, .0120, -.0620), JAW: (0, .1086, .0310), LID: (0, .1162, .0262)},
    SEES=(.0208, .1162, .0266), WIDE=.0056,
    LINE=rows(
        front=((27, 232), (45, 160), (70, 126), (95, 106), (120, 98), (145, 97), (195, 90), (220, 80), (245, 76), (295, 65), (320, 52), (345, 46), (395, 40), (445, 40), (495, 54), (545, 72), (595, 94), (645, 136), (670, 166), (695, 196), (715, 250), (735, 330), (744, 390)),
        back=((27, 240), (45, 314), (70, 358), (95, 384), (120, 408), (145, 418), (195, 444), (245, 489), (295, 539), (345, 572), (395, 597), (445, 622), (495, 648), (545, 662), (595, 668), (645, 658), (690, 636), (715, 596), (735, 520), (744, 450)),
        half=((27, 8), (45, 100), (70, 126), (95, 140), (120, 149), (145, 158), (170, 173), (195, 187), (220, 195), (245, 208), (270, 229), (295, 248), (320, 262), (345, 272), (395, 285), (445, 291), (495, 291), (545, 285), (595, 272), (645, 246), (695, 198), (720, 160), (735, 105), (744, 40)),
    ),
    WING=((318, 320), (330, 296), (380, 275), (450, 268), (520, 290), (570, 350), (600, 420), (650, 480), (690, 545), (708, 610), (704, 625), (735, 680), (762, 740), (650, 682), (560, 624), (500, 580), (430, 522), (380, 472), (352, 430), (346, 400), (330, 362)),
    WING_BACK=((172, 292), (235, 300), (300, 380), (345, 425), (352, 500), (352, 570), (352, 620), (330, 650), (350, 752), (338, 762), (270, 692), (215, 622), (165, 552), (140, 500), (118, 450), (118, 380), (138, 320)),
    thin=(.30, 158), beak=(.1086, .0290, .0285, .0138, .0240, .0088, .0126), rump=(.0125, -.0620, .0170), tail=((0, .0250, -.0560), (0, -.0570, -.0850), .0128, .0104), stands=.0120,
    eyes=((221, 158, 42), (94, 156, 36)), face=((168, 132, 238), (68, 130, 246)), below=742,
    tails=(1062, 760, 1.0, 371, 1040, 815, .86, 398), tail_y=(-.0570, .0150), perch=(752, 812), tufts=110, sharp=11,
)


def use(state):
    globals().update(state)

def skin(y, a, over=0.):
    """A point of her body: `y` as in the drawings, and `a` goes round her from her left side to her front."""
    f, b, w = (LINE[k](y) for k in ('front', 'back', 'half'))
    c, s = np.cos(a), np.sin(a)
    # Her face is narrower in front, so that both eyes look forward.
    narrow = 1 - thin[0] * np.maximum(s, 0) * np.exp(-((y - thin[1]) / 46) ** 2)
    z = MID - ((f + b) / 2 - (b - f) / 2 * s)
    return np.stack([w * narrow * c * S, (FOOT - y) * S, z * S], -1)


def sheet(many, round_):
    """Her whole body as rows of points, closer together at the top of her head."""
    t = np.linspace(0, 1, many)
    y = top + (end - top) * (t ** 1.35 * .55 + t * .45)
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

    def add(self, v, f, tag, c=None, how=0, gloss=0., n=None):
        # `n`: which way all of it looks, where that isn't as it is shaped.
        own = c is not None
        c = np.broadcast_to(A(c if own else (0, 0, 0), 'f4'), (len(v), 3))
        self.all.append((A(v, 'f4'), A(f, int), c, np.full(len(v), tag), np.full(len(v), gloss), np.full(len(v), 9 if own else how), np.broadcast_to(A((0, 0, 0) if n is None else n, 'f4'), (len(v), 3))))

    def done(self):
        o, F = 0, []
        for p in self.all:
            F.append(p[1] + o)
            o += len(p[0])
        v, c, t, g, h, n = (np.concatenate([p[i] for p in self.all]) for i in (0, 2, 3, 4, 5, 6))
        f = np.concatenate(F)
        return dict(v=v, f=f, n=np.where(np.abs(n).sum(1, keepdims=True) > 0, n, normals(v, f)), c=c, tag=t, gloss=g, how=h)


def less(v, f):
    """Only the points that are used."""
    ix, g = np.unique(f, return_inverse=True)
    return v[ix], g.reshape(-1, 3), ix


def build():
    out = Parts()
    v, f, y = sheet(46, 40)
    out.add(v, f, BODY)
    # Where she is fluffed up, tufts of feathers stand out of her outline.
    any_ = np.random.default_rng(5)
    for i in range(tufts):
        y = 250 + 460 * any_.random() ** .8
        a = any_.random() * TAU
        p = skin(A([y, y + 2, y]), A([a, a, a + .02]))
        o = np.cross(p[1] - p[0], p[2] - p[0])
        o /= np.linalg.norm(o)
        o = o if o @ (p[0] * (1, 0, 1) - (0, 0, .004)) > 0 else -o
        down = (p[1] - p[0]) / np.linalg.norm(p[1] - p[0])
        w = np.cross(o, down) * (.0036 + .002 * any_.random())
        long = .010 + .006 * any_.random()
        root = p[0] - o * .0012
        v = A([root - w, root + w, root + down * long * .62 - w * .62 + o * .0018, root + down * long * .62 + w * .62 + o * .0018, root + down * long + o * .0036])
        f = A([(0, 2, 1), (1, 2, 3), (2, 4, 3)])
        f = f if normals(v, f)[2] @ o > 0 else f[:, ::-1]
        out.add(v, f, BODY, n=o)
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
    v = A((0, *rump[:2])) + np.c_[n[:, 0] * rump[2], 0 * n[:, 0], 0 * n[:, 0]] + np.outer(n[:, 1] * .0235, -d) + np.outer(n[:, 2] * .0095, np.cross((1, 0, 0), d))
    out.add(v, f, BODY)
    # The tail: a shallow roof of long feathers, with a notch at its end.
    m, k = 15, 13
    t, x = np.meshgrid(np.linspace(0, 1, m), np.linspace(-1, 1, k), indexing='ij')
    t, x = t.ravel(), x.ravel()
    wide = tail[2] + tail[3] * t
    notch = 1 - .085 * (t > .99) * np.clip(1 - np.abs(x) * 1.6, 0, 1) - .03 * (t > .99) * np.abs(x) ** 6
    base, tip = A(tail[0]), A(tail[1])
    d = (tip - base) / np.linalg.norm(tip - base)
    up = np.cross(d, (1, 0, 0))
    up = up if up[1] > 0 else -up
    long = np.linalg.norm(tip - base)
    v = base + np.outer(t * notch * long, d) + np.c_[wide * x, 0 * x, 0 * x] + np.outer(.0085 * (1 - x * x) - .0025 * np.sin(t * math.pi), up)
    i = np.arange(m * k).reshape(m, k)
    a, b, c, e = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    f = np.r_[np.c_[a, b, c], np.c_[a, c, e]]
    if (normals(v, f) @ up).sum() < 0:
        f = f[:, ::-1]
    out.add(v, f, TAIL, how=2)
    out.add(v - up * .0009, f[:, ::-1], TAIL, how=3)
    # Her beak: two halves that meet in a line of ink.
    m = (10, 13)
    at, front, *k = beak
    for tag, sgn, long, high in ((HEAD, 1, *k[:2]), (JAW, -1, *k[2:4])):
        u, w = np.meshgrid(np.linspace(0, 1, m[0]), np.linspace(0, math.pi, m[1]), indexing='ij')
        u, w = u.ravel(), w.ravel()
        r = (1 - u ** 1.25) ** .92
        v = np.c_[np.cos(w) * k[4] * r, at + np.sin(w) ** .8 * high * r * sgn - .0022 * u, front + u * long]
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
        for r, lift, wide, c in ((WIDE, .0006, .0008, INK), (WIDE + .0012, -.0002, .0011, PALE)):
            out.add(*tube(at + o * lift + r * (np.cos(t)[:, None] * x * 1.05 + np.sin(t)[:, None] * y), wide, 4), HEAD, c)
        # A lid is a shell over the eye, kept closed here. Whoever shows her awake rolls it back into the head (OPEN).
        v, f, n = ball(at, WIDE * 1.10, 9, 14)
        low = (n[:, 1:2] < .34)
        out.add(v, f[n[f].mean(1)[:, 1] > .02], LID, np.where(low, INK, A((.86, .52, .085))))
    for s in (-1, 1):
        r = .0017
        x = s * .0228
        if stands > .02:
            v, f, n = ball((s * .0158, .0300, -.0110), 1., 8, 12)
            v = A((s * .0158, .0290, -.0110)) + n * (.0070, .0095, .0085)
            out.add(v, f, BODY)
            out.add(*tube([(s * .0160, .0300, -.0110), (s * .0172, .0200, -.0085), (s * .0205, .0105, -.0035), (x, .0040, .0005)], (.0042, .0024, r, r * 1.25), 7), LEG, ROSE * .92)
        else:
            out.add(*tube([(s * .0215, stands, -.0040), (s * .0222, .0080, -.0020), (x, .0040, .0005)], (.0030, .0024, r * 1.3), 7), LEG, ROSE * .92)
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
        a = A(Image.open(f'{os.path.dirname(os.path.abspath(__file__))}/canary/{name.strip("-") + "-" if name else ""}{n}.webp').convert('RGB'), 'f4') / 255
        im[n] = a ** 2.2
    yy, xx = np.mgrid[:1075, :800]
    f, b, w = (np.interp(yy[:, 0], np.arange(top, end + 1), LINE[k](np.arange(top, end + 1)))[:, None] for k in ('front', 'back', 'half'))
    body = (yy > top + 14) & (yy < end - 6)
    good = dict(side=body & (xx > f + 10) & (xx < b - 10), front=body & (np.abs(xx - FACE) < w - 10), back=body & (np.abs(xx - FACE) < w - 10))
    near = lambda x, y, r: np.hypot(xx - x, yy - y) < r
    (ex, ey, er), (fx, fy, fr) = eyes
    (bx, b0, b1), (cx, c0, c1) = face
    good['side'] &= ~near(ex, ey, er) & ~((xx < bx) & (yy > b0) & (yy < b1))
    good['front'] &= ~near(FACE - fx, fy, fr) & ~near(FACE + fx, fy, fr) & ~((np.abs(xx - FACE) < cx) & (yy > c0) & (yy < c1)) & (yy < below)
    good['front'] |= (np.abs(xx - FACE) < 50) & (yy >= below) & (yy < end - 6)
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
    n = np.where(np.abs(light['n'][f] - light['n'][f[:, :1]]).sum((1, 2))[:, None] < 1e-6, light['n'][f[:, 0]], light['n'][f].mean(1) * .8 + n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12) * .2)
    how = light['how'][f[:, 0]]
    side, back = drawn(p)
    def take(im, q):
        return np.stack([nd.map_coordinates(im[..., k], [q[:, 1], q[:, 0]], order=1, mode='nearest') for k in range(3)], -1)
    w = np.stack([np.abs(n[:, 0]) * 1.12, np.maximum(n[:, 2], 0) + .25 * np.maximum(n[:, 1], 0), np.maximum(-n[:, 2], 0) * 1.05], 1) ** sharp
    w /= w.sum(1, keepdims=True) + 1e-9
    c = np.zeros((len(p), 3), 'f4')
    for im, ok in ((bare, how == 0), (full, how == 1)):
        for k, (from_, q) in enumerate((('side', side), ('front', back), ('back', back))):
            c[ok] += w[ok, k:k + 1] * take(im[from_], q[ok])
    # The tail from behind, and from below as it is seen from the front.
    for k, side_, (y0, y1, wide, mid) in ((2, 'back', tails[:4]), (3, 'front', tails[4:])):
        ok = how == k
        t = (p[ok, 1] - tail_y[0]) / (tail_y[1] - tail_y[0])
        q = np.c_[mid - p[ok, 0] / S * wide, y0 - t * (y0 - y1)]
        im = raw[side_]
        grey = (im.max(-1) - im.min(-1) < .06) & (im.min(-1) > .5)
        down = np.mgrid[:1075, :800][0]
        wood = (down > perch[0]) & (down < perch[1])
        good = ~nd.binary_dilation(grey, iterations=2) & (~wood if k == 3 else True)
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
    for state in (WELL, TIRED):
        use(state)
        d = build()
        n = d['n']
        # What is looked at from close gets more of the sheet.
        ix, f, uv = unwrap(d['v'] * np.where(d['how'] == 9, 1.25, 1.)[:, None], d['f'], 1024, 5)
        light = dict(v=d['v'][ix], n=n[ix], f=f, uv=uv, **{k: d[k][ix] for k in ('c', 'tag', 'gloss', 'how')})
        np.savez(f'{OUT}/bird{name}-sheet.npz', im=painted(light, 1024))
        np.savez(f'{OUT}/bird{name}.npz', **light)
        print(len(f), 'triangles', len(ix), 'points')
