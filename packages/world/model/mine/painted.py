"""The painted stone of the mine, from the stone that was painted for the forge, so that both are one world.

`quilt` cuts pieces out of a painting and sews them along the seams where they differ least, mostly along the ink between two
stones, into a tile that goes on over its own edges.
"""
import numpy as np
from PIL import Image

A = np.asarray


def _seam(e):
    """The cheapest way from the top to the bottom through what two pieces differ in."""
    c = e.copy()
    for y in range(1, len(c)):
        up = c[y - 1]
        c[y] += np.minimum(up, np.minimum(np.r_[np.inf, up[:-1]], np.r_[up[1:], np.inf]))
    x = int(c[-1].argmin())
    out = np.zeros(len(c), int)
    for y in range(len(c) - 1, -1, -1):
        out[y] = x
        if y:
            lo = max(0, x - 1)
            x = lo + int(c[y - 1][lo:x + 2].argmin())
    return out


def quilt(sources, size=1024, block=256, lap=96, seed=3, tries=260):
    rng = np.random.default_rng(seed)
    step = block
    whole = block + lap
    n = size // step
    out = np.zeros((size, size, 3), 'f4')
    on = np.zeros((size, size), bool)
    used = []
    for j in range(n):
        for i in range(n):
            ys, xs = (np.arange(whole) + j * step) % size, (np.arange(whole) + i * step) % size
            at = np.ix_(ys, xs)
            have, was = on[at], out[at]
            best = None
            for _ in range(tries):
                k = int(rng.integers(len(sources)))
                s = sources[k]
                y, x = int(rng.integers(s.shape[0] - whole + 1)), int(rng.integers(s.shape[1] - whole + 1))
                new = s[y:y + whole, x:x + whole]
                e = (((new - was) ** 2).sum(-1) * have).sum() / max(1, have.sum())
                e += sum(.012 * np.exp(-((y - b) ** 2 + (x - c) ** 2) / 9000) for a, b, c in used if a == k)
                if best is None or e < best[0]:
                    best = (e, new, k, y, x)
            _, new, k, y, x = best
            used.append((k, y, x))
            d = ((new - was) ** 2).sum(-1) + 1e-5
            take = np.ones((whole, whole), bool)
            yy, xx = np.mgrid[:whole, :whole]
            if have[lap:-lap, :lap].all():
                take &= xx >= _seam(d[:, :lap])[:, None]
            if have[lap:-lap, -lap:].all():
                take &= xx < whole - lap + _seam(d[:, -lap:])[:, None]
            if have[:lap, lap:-lap].all():
                take &= yy >= _seam(d[:lap].T)[None]
            if have[-lap:, lap:-lap].all():
                take &= yy < whole - lap + _seam(d[-lap:].T)[None]
            take |= ~have
            out[at] = np.where(take[..., None], new, was)
            on[at] = True
    return out


def even(im, much=.75, wide=90):
    """The large lights and darks of a painting go, so that a tile doesn't show where it begins again."""
    from scipy import ndimage as nd
    l = im.mean(-1)
    far = nd.gaussian_filter(l, wide, mode='wrap')
    return np.clip(im * ((l.mean() / far) ** much)[..., None], 0, 1)


def wall(path):
    im = A(Image.open(path).convert('RGB'), 'f4') / 255
    return even(quilt([im[1104:1530, 90:1950], im[2:398, 250:1010]]))


def rubbed(v, f, uv, size):
    """For every point of a sheet: where it is in the world, which triangle it is on, or -1."""
    at = np.zeros((size, size, 3), 'f4')
    who = np.full((size, size), -1, int)
    T = uv[f] * size
    for k, (t, p) in enumerate(zip(T, v[f])):
        lo, hi = np.floor(t.min(0) - 1).astype(int), np.ceil(t.max(0) + 1).astype(int)
        x, y = np.meshgrid(np.arange(max(0, lo[0]), min(size, hi[0] + 1)), np.arange(max(0, lo[1]), min(size, hi[1] + 1)))
        if not x.size:
            continue
        q = np.stack([x + .5, y + .5], -1) - t[0]
        a, b = t[1] - t[0], t[2] - t[0]
        d = a[0] * b[1] - a[1] * b[0]
        if abs(d) < 1e-9:
            continue
        i, j = (q[..., 0] * b[1] - q[..., 1] * b[0]) / d, (a[0] * q[..., 1] - a[1] * q[..., 0]) / d
        r = 1.2 / max(1e-6, np.sqrt(abs(d)))
        on = (i > -r) & (j > -r) & (i + j < 1 + r)
        inner = (i >= 0) & (j >= 0) & (i + j <= 1)
        on &= inner | (who[y, x] < 0)
        at[y[on], x[on]] = p[0] + i[on][:, None] * (p[1] - p[0]) + j[on][:, None] * (p[2] - p[0])
        who[y[on], x[on]] = k
    return at, who


def edges(v, f, sharp=32, step=.006):
    """Points along every edge where a thing bends sharply, and whether it stands out there (1) or folds in (-1)."""
    _, w = np.unique(np.round(v * 2500).astype(int), axis=0, return_inverse=True)
    w = w.ravel()
    F = w[f]
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    mid = v[f].mean(1)
    seen = {}
    for k in range(3):
        a, b = F[:, k], F[:, (k + 1) % 3]
        for t, (x, y) in enumerate(zip(np.minimum(a, b).tolist(), np.maximum(a, b).tolist())):
            if x != y:
                seen.setdefault((x, y), []).append((t, f[t, k], f[t, (k + 1) % 3]))
    P, S = [], []
    c = np.cos(np.radians(sharp))
    for two in seen.values():
        t, a, b = two[0]
        if len(two) == 1:
            kind = 1
        else:
            u = two[1][0]
            if n[t] @ n[u] > c:
                continue
            kind = 1 if (mid[u] - mid[t]) @ n[t] < 0 else -1
        long = np.linalg.norm(v[b] - v[a])
        k = np.linspace(0, 1, max(2, int(long / step) + 1))[:, None]
        P.append(v[a] * (1 - k) + v[b] * k)
        S.append(np.full(len(k), kind))
    return np.concatenate(P).astype('f4'), np.concatenate(S)


INK = A((.030, .016, .030), 'f4')


def inked(paint, v, f, uv, line=.010, shine=.026, sharp=32):
    """Draws over a sheet what a painter would: ink along the edges, a bright stroke beside it, and two clear tones. What is small has a thin line, and all of it is as small."""
    from scipy import ndimage as nd
    from scipy.spatial import cKDTree
    size = len(paint)
    at, who = rubbed(v, f, uv, size)
    on = who >= 0
    k = min(1., line / .010)
    P, S = edges(v, f, sharp, .006 * k)
    d, i = cKDTree(P).query(at[on], distance_upper_bound=.2, workers=-1)
    s = np.where(np.isfinite(d), S[np.minimum(i, len(S) - 1)], 0)
    d = np.where(np.isfinite(d), d, 1.)
    c = np.clip(paint[on].astype('f4'), 0, 1)
    # The line is thick and thin by turns, as of a pen.
    q = at[on]
    w = line * (.72 + .5 * np.sin(q[:, 0] * 9 + q[:, 1] * 7) * np.sin(q[:, 2] * 8 - q[:, 1] * 5))
    ink = np.clip(1.5 - d / w, 0, 1)
    bright = np.clip((d - w) / (.004 * k), 0, 1) * np.clip((shine * (w / line) - d) / (.008 * k) + .5, 0, 1) * (s > 0)
    deep = np.exp(-d / (.05 * k)) * (s < 0)
    # Fewer tones, and more colour in them.
    l = c @ A((.3, .59, .11), 'f4')
    c = l[:, None] + (c - l[:, None]) * 1.25
    c = c * (1 - .45 * deep[:, None])
    c = c + (c * .9 + .05 * k) * bright[:, None]
    c = c * (1 - ink[:, None]) + INK * ink[:, None]
    out = paint.astype('f4').copy()
    out[on] = np.clip(c, 0, 1)
    # Beyond the edge of a patch its own colour goes on.
    far, (y, x) = nd.distance_transform_edt(~on, return_indices=True)
    grow = (~on) & (far < 6)
    out[grow] = out[y[grow], x[grow]]
    return out


if __name__ == '__main__':
    import sys
    Image.fromarray((wall(sys.argv[1]) * 255).astype('u1')).save(sys.argv[2])
