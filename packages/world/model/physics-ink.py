"""Draws ink lines and flat shade into the panorama and the leaves of the street of physics.

The panorama is the same land in three lights, so one drawing of lines fits all three: a line is where both
noon and dusk change, and clouds, which aren't the same in the two, get none.
The paintings without lines are in the history of the repository, at commit e12d0142.
Runs once, on those:  python3 physics-ink.py <folder of the originals> <folder to write to>
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
INK = np.array([0.055, 0.045, 0.10])


def load(name):
    return np.asarray(Image.open(SRC / f"{name}.avif").convert("RGBA")).astype(np.float32) / 255


def front(u, share):
    """How far round a column looks, from -1 to 1, where the front third of the way round takes `share` of the picture."""
    side, k = np.sign(u - 0.5), abs(u - 0.5) * 2
    return side * np.where(k < share, k / share / 3, 1 / 3 + (k - share) / (1 - share) * 2 / 3)


def turned(a):
    """The originals gave .6 of the picture to the front, and what one sees to the sides was coarse. Now it is .42."""
    h, w = a.shape[:2]
    way = np.abs(front((np.arange(w) + 0.5) / w, 0.42))
    side = np.sign((np.arange(w) + 0.5) / w - 0.5)
    k = np.where(way < 1 / 3, way * 3 * 0.6, 0.6 + (way - 1 / 3) * 1.5 * 0.4)
    x = (0.5 + 0.5 * side * k) * w - 0.5
    i, f = np.floor(x).astype(int), (x - np.floor(x))[None, :, None].astype(np.float32)
    return a[:, i % w] * (1 - f) + a[:, (i + 1) % w] * f


def blur(a, s, wrap=True):
    r = max(1, int(s * 3))
    k = np.exp(-(np.arange(-r, r + 1) ** 2) / (2 * s * s))
    k /= k.sum()
    for axis, mode in ((1, "wrap" if wrap else "edge"), (0, "edge")):
        pad = [(0, 0)] * a.ndim
        pad[axis] = (r, r)
        b = np.pad(a, pad, mode=mode)
        a = sum(w * np.take(b, np.arange(i, i + a.shape[axis]), axis) for i, w in enumerate(k))
    return a


def step(lo, hi, v):
    t = np.clip((v - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def box(a, r):
    """The mean over a square of r + 1, which begins at the point."""
    p = np.pad(a, [(r, r), (r, r)] + [(0, 0)] * (a.ndim - 2), mode="edge")
    c = np.pad(p.cumsum(0).cumsum(1), [(1, 0), (1, 0)] + [(0, 0)] * (a.ndim - 2))
    n = r + 1
    return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / (n * n)


def flat(a, r):
    """Each point takes the calmest of the four squares around it: soft shade turns into patches with an edge (Kuwahara)."""
    h, w = a.shape[:2]
    lum = a @ np.array([0.3, 0.59, 0.11], np.float32)
    mean, sq, one = box(a, r), box(lum[..., None] ** 2, r)[..., 0], box(lum[..., None], r)[..., 0]
    var = sq - one**2
    best, out = np.full((h, w), 9.0), np.zeros_like(a)
    for dy in (0, r):
        for dx in (0, r):
            v, m = var[dy : dy + h, dx : dx + w], mean[dy : dy + h, dx : dx + w]
            better = v < best
            best = np.where(better, v, best)
            out = np.where(better[..., None], m, out)
    return out


def change(a, s):
    a = blur(a, s)
    x = np.roll(a, -1, 1) - np.roll(a, 1, 1)
    y = np.pad(a, [(1, 1), (0, 0), (0, 0)], mode="edge")
    y = y[2:] - y[:-2]
    return np.sqrt((x**2 + y**2).sum(-1)), np.sqrt((x**2).sum(-1)), np.sqrt((y**2).sum(-1)), a


def crest(g, gx, gy):
    """Only the top of a change is a line, so that it is thin."""
    side = (g >= np.roll(g, 1, 1)) & (g >= np.roll(g, -1, 1)) & (gx >= gy)
    up = np.pad(g, [(1, 1), (0, 0)], mode="edge")
    tall = (g >= up[:-2]) & (g >= up[2:]) & (gy > gx)
    return side | tall


def noise(h, w, sx, sy, seed):
    r = np.random.default_rng(seed).random((int(h / sy) + 2, int(w / sx) + 1)).astype(np.float32)
    return np.asarray(Image.fromarray(r).resize((w, h), Image.BICUBIC))


def panorama():
    light = {n: turned(load(n)[..., :3]) for n in ("noon", "dusk", "night")}
    h, w = light["noon"].shape[:2]
    calm = {n: blur(flat(flat(a, 5), 4), 0.7) for n, a in light.items()}
    gn, gx, gy, _ = change(calm["noon"], 1.0)
    gd = change(calm["dusk"], 1.0)[0]
    both = np.minimum(gn / 0.10, gd / 0.07)
    # The land is what is under the highest line of each column.
    strong = blur((both > 0.9).astype(np.float32), 1.5) > 0.35
    top = np.where(strong.any(0), strong.argmax(0), h)
    wide = np.pad(top, 50, mode="wrap")
    calmest = np.median(np.stack([wide[i : i + w] for i in range(101)]), 0)
    top = np.where(abs(top - calmest) > 40, calmest, top)
    land = step(-6, 2, np.arange(h)[:, None] - top[None])
    # Against the sky also a faint edge is drawn.
    near = np.exp(-((np.arange(h)[:, None] - top[None]) ** 2) / 90)
    line = (crest(gn, gx, gy) & (both > 0.55 - 0.33 * near)).astype(np.float32) * np.clip(both + 0.4 * near, 0, 1.4)
    # Against the sky also a faint edge is drawn.
    near = np.exp(-((np.arange(h)[:, None] - top[None]) ** 2) / 90)
    line = (crest(gn, gx, gy) & (both > 0.55 - 0.33 * near)).astype(np.float32) * np.clip(both + 0.4 * near, 0, 1.4)
    # Kept soft in a picture of its own: whoever looks closer cuts it where it is sharp, so that it stays a thin line.
    pen = np.clip(blur(line, 1.5) * 2.6, 0, 1) * land * step(0.90, 0.86, np.arange(h)[:, None] / h)
    Image.fromarray((pen * 255 + 0.5).astype(np.uint8)).save(OUT / "lines.avif", quality=60, speed=3)
    # Strokes down the slopes, more of them in the shade.
    lum = blur(light["noon"] @ np.array([0.3, 0.59, 0.11], np.float32)[:, None], 2)[..., 0]
    fir = (step(0.42, 0.34, lum) * step(0.0, 0.03, light["noon"][..., 1] - light["noon"][..., 2]))[..., None]
    fir = blur(fir, 1.2)
    under = np.arange(h)[:, None] / h
    rock = step(0.36, 0.42, light["noon"][..., 2] / (light["noon"].sum(-1) + 1e-3) + 0.06) * land
    n = noise(h, w, 4, 40, 3) * 0.6 + noise(h, w, 7, 90, 4) * 0.4
    hatch = step(0.66, 0.74, n) * step(0.80, 0.45, lum) * rock * (1 - fir[..., 0])
    ink = hatch * 0.55 * land * step(0.90, 0.86, under)
    ink = ink[..., None]
    for name, a in light.items():
        c = a + (calm[name] - a) * land[..., None] * (1 - 0.85 * fir)
        # A little further apart, light from shade.
        c = c + (c - blur(c, 14)) * 0.35 * land[..., None]
        dark = INK * (0.35 if name == "night" else 1)
        c = c + (dark - c) * ink * 0.88
        Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / f"{name}.avif", quality=62, speed=3)


def leaves():
    a = load("leaves")
    c, solid = a[..., :3].copy(), a[..., 3]
    lum = blur((c @ np.array([0.3, 0.6, 0.1], np.float32))[..., None], 0.6, False)[..., 0]
    ink = np.zeros_like(lum)
    for dy, dx in ((0, 3), (0, -3), (3, 0), (-3, 0)):
        other, there = np.roll(lum, (dy, dx), (0, 1)), np.roll(solid, (dy, dx), (0, 1))
        rise = step(0.05, 0.10, abs(other - lum)) * 0.9 * (lum > other)
        ink = np.maximum(ink, np.maximum(step(0.55, 0.35, there), rise))
    dark = INK * 0.35
    c = c + (dark - c) * ink[..., None]
    # Outside of it the colour is the line's, so that nothing pale shows at the edge.
    c = np.where(solid[..., None] < 0.1, dark, c)
    out = (np.clip(np.dstack([c, solid]), 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(out).save(OUT / "leaves.avif", quality=66, speed=3)


if __name__ == "__main__":
    panorama()
    leaves()
