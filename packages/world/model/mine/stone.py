"""The rock of the mine: a room that is cut out of stone, as one fine shape with a colour at every point.

A room is a function of distance (below 0: air). What is cut out of it gets the layers of the earth, the blocks that break off
along cracks, and the marks of the tools, and then it becomes triangles. x goes right, y goes up and z comes towards us, in metres.
"""
import multiprocessing

import numpy as np
from scipy import ndimage as nd
from skimage.measure import marching_cubes

N = 32
_tables = {}


def _table(seed):
    if seed not in _tables:
        _tables[seed] = nd.spline_filter(np.random.default_rng(seed).uniform(-1, 1, (N, N, N)).astype('f4'), order=3, mode='grid-wrap').astype('f4')
    return _tables[seed]


def noise(p, size, seed=0, order=1):
    """Soft noise from -1 to 1, whose lumps are so many metres wide."""
    q = (np.asarray(p, 'f4') / np.asarray(size, 'f4')).T % N
    t = _table(seed) if order == 3 else np.random.default_rng(seed).uniform(-1, 1, (N, N, N)).astype('f4')
    if order == 1:
        f = np.floor(q)
        k = q - f
        q = f + k * k * (3 - 2 * k)
    return nd.map_coordinates(t, q, order=order, mode='grid-wrap', prefilter=False)


def fbm(p, size, seed=0, octaves=4, fall=.5):
    s, a = 0, 1
    for i in range(octaves):
        s = s + a * noise(p, np.asarray(size) / 2**i, seed + i)
        a *= fall
    return s


def cells(p, size, seed=0, jitter=.9):
    """How far it is to the nearest point of a loose grid and to the one after it, and a number for that cell."""
    size = np.asarray(size, 'f4')
    q = np.asarray(p, 'f4') / size
    base = np.floor(q).astype(int)
    one = np.full(len(q), 9., 'f4')
    two = one.copy()
    who = np.zeros(len(q), 'f4')
    rng = np.random.default_rng(seed)
    at = rng.uniform(.5 - jitter / 2, .5 + jitter / 2, (16, 16, 16, 3)).astype('f4')
    val = rng.uniform(0, 1, (16, 16, 16)).astype('f4')
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for k in (-1, 0, 1):
                c = base + (i, j, k)
                m = tuple((c % 16).T)
                d = np.linalg.norm(c + at[m] - q, axis=1)
                near = d < one
                two = np.where(near, one, np.minimum(two, d))
                who = np.where(near, val[m], who)
                one = np.where(near, d, one)
    return one, two, who


# ---- Shapes of air
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def box(p, at, half, r=.5):
    q = np.abs(p - np.asarray(at, 'f4')) - (np.asarray(half, 'f4') - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def ball(p, at, half):
    """A ball that is wider one way than another."""
    h = np.asarray(half, 'f4')
    q = (p - np.asarray(at, 'f4')) / h
    l = np.linalg.norm(q, axis=1)
    return (l - 1) * h.min() * np.clip(l, .6, 1.5)


def well(p, x, z, r, y0, y1):
    d = np.hypot(p[:, 0] - x, p[:, 2] - z) - r
    return np.maximum(d, np.maximum(y0 - p[:, 1], p[:, 1] - y1))


def way(p, pts, wide, high):
    """A passage along a line on the ground, with a round roof."""
    best = np.full(len(p), 99., 'f4')
    pts = np.asarray(pts, 'f4')
    for a, b in zip(pts[:-1], pts[1:]):
        d = b - a
        q = p[:, (0, 2)] - a
        t = np.clip((q @ d) / max(d @ d, 1e-6), 0, 1)
        best = np.minimum(best, np.linalg.norm(q - t[:, None] * d, axis=1))
    half, spring = wide / 2, high - wide / 2
    over = np.hypot(best, np.maximum(p[:, 1] - spring, 0)) - half
    return np.maximum(over, -p[:, 1] - .4)


# ---- What the stone is like
def layer(p):
    """Which layer of the earth a point is in: they lie a little askew, and wave."""
    return p[:, 1] + .09 * p[:, 0] - .05 * p[:, 2] + .55 * noise(p, (9, 30, 9), 5) + .10 * noise(p, (1.6, 3, 1.6), 6)


def ledges(h, n=7):
    """Hard layers stand out, and soft ones are eaten away: from 0 to 1."""
    edges = np.cumsum([.55, .28, .74, .36, .22, .62, .44, .30, .80, .26, .52])
    total = edges[-1]
    t = h % total
    i = np.searchsorted(edges, t)
    lo = np.r_[0, edges][i]
    hi = edges[np.minimum(i, len(edges) - 1)]
    u = (t - lo) / (hi - lo)
    hard = np.array([.9, .15, .75, .35, 1., .05, .8, .3, .95, .1, .6])[np.minimum(i, 10)]
    # The edge of a layer is round above and sharp below.
    return hard * np.clip(u / .10, 0, 1) ** .6 * np.clip((1 - u) / .22, 0, 1) ** .7, i, u


def relief(p, hewn=None):
    """How far the stone stands out into the room, in metres."""
    h, _, _ = ledges(layer(p))
    one, two, who = cells(p + .25 * np.c_[noise(p, 1.4, 31), noise(p, 1.4, 32), noise(p, 1.4, 33)], (1.25, .74, 1.1), 3)
    crack = np.clip((two - one) / .16, 0, 1)
    a, b, w2 = cells(p, (.46, .30, .42), 4)
    small = np.clip((b - a) / .22, 0, 1)
    out = .42 * noise(p, 3.4, 11, 3) + .20 * (h - .4) + .30 * (who - .5) * crack - .09 * (1 - crack)
    out = out + .085 * (w2 - .5) * small - .020 * (1 - small) + .035 * fbm(p, .30, 41, 3)
    return out


PAINTS = np.array([[.345, .262, .235], [.190, .185, .235], [.455, .350, .285], [.255, .215, .250], [.530, .430, .350], [.150, .150, .205], [.400, .275, .245], [.300, .275, .305], [.480, .320, .245], [.200, .180, .225], [.430, .375, .345]], 'f4')


def colour(p, n, out):
    """The paint of the stone as light gives it back. `out`: its relief, so that what is deep is darker."""
    _, i, u = ledges(layer(p))
    c = PAINTS[np.minimum(i, 10)].copy()
    streak = fbm(p * (1, 6, 1), 1.1, 51, 4)
    c *= (1 + .22 * streak)[:, None]
    _, _, who = cells(p, (1.25, .74, 1.1), 3)
    c *= (.86 + .30 * who)[:, None]
    # Rust runs down from the cracks, and water leaves something pale.
    run = np.clip(fbm(p * (1, .16, 1), .34, 61, 3) - .25, 0, 1) * np.clip(1 - np.abs(n[:, 1]), 0, 1)
    c = c * (1 - .55 * run[:, None]) + np.array([.36, .145, .060]) * (.55 * run[:, None])
    pale = np.clip(fbm(p * (1, .14, 1) + 40, .5, 71, 3) - .45, 0, 1) * np.clip(1 - np.abs(n[:, 1]), 0, 1)
    c += pale[:, None] * np.array([.16, .17, .17])
    # A thin vein of copper: green, with a bright line in its middle.
    v = np.abs(noise(p, (2.6, 1.7, 2.6), 81, 3) + .35 * noise(p, .7, 82, 3))
    where = np.clip(noise(p, 5.5, 83, 3) * 2.2 - .15, 0, 1)
    vein = np.exp(-(v / .035) ** 2) * where
    halo = np.exp(-(v / .11) ** 2) * where
    above = np.clip((p[:, 1] - .25) / .3, 0, 1)
    vein, halo = vein * above, halo * above
    c = c * (1 - .5 * halo[:, None]) + np.array([.045, .235, .190]) * (.5 * halo[:, None])
    c = c * (1 - .9 * vein[:, None]) + np.array([.52, .44, .24]) * (.9 * vein[:, None])
    return np.clip(c, .02, .85), vein


def _part(at):
    return _one(at)


def cut(room, lo, hi, cell=.06, floor=None, block=64, seam=1.1, still=None):
    """The stone around a room, as points and triangles. `floor`: how high the ground is. `still`: where it is flat, 0."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    n = np.ceil((hi - lo) / cell).astype(int) + 1
    vol = np.ones(n, 'f4')
    ax = [lo[i] + np.arange(n[i]) * cell for i in range(3)]

    def one(at):
        g = [ax[i][at[i]:at[i] + block] for i in range(3)]
        shape = tuple(len(v) for v in g)
        mid = np.array([[v.mean() for v in g]], 'f4')
        # Far away from any wall nothing has to be worked out.
        far = float(room(mid)[0])
        if abs(far) > (.5 * block * cell * 1.74 + seam) * 1.25:
            d = np.full(shape, far, 'f4')
        else:
            p = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3).astype('f4')
            d = room(p).astype('f4')
            near = np.abs(d) < seam
            if near.any():
                d[near] += relief(p[near]) * (1 if still is None else still(p[near]))
            d = d.reshape(shape)
        if floor is not None and g[1][0] < 1:
            p = np.stack(np.meshgrid(g[0], g[2], indexing='ij'), -1).reshape(-1, 2).astype('f4')
            f = floor(p).reshape(len(g[0]), 1, len(g[2]))
            d = np.maximum(d, (f - g[1][None, :, None]).astype('f4'))
        return d

    at = [(a, b, c) for a in range(0, n[0], block) for b in range(0, n[1], block) for c in range(0, n[2], block)]
    global _one
    _one = one
    with multiprocessing.get_context('fork').Pool(4) as pool:
        for (a, b, c), d in zip(at, pool.imap(_part, at)):
            vol[a:a + block, b:b + block, c:c + block] = d
    vol[0], vol[-1], vol[:, 0], vol[:, -1], vol[:, :, 0], vol[:, :, -1] = (1,) * 6
    v, f, _, _ = marching_cubes(vol, 0, spacing=(cell,) * 3)
    # Their front is where the air is.
    return (v + lo).astype('f4'), f[:, ::-1].astype('u4')


def normals(v, f):
    a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n = np.zeros_like(v, 'f8')
    for i in range(3):
        for k in range(3):
            n[:, k] += np.bincount(f[:, i], a[:, k], len(v))
    return (n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)).astype('f4')
