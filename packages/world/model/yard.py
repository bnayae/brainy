"""Draws the two pictures of the yard of chalk behind the board of the cafe: what is drawn on its slate, and its sky.

  python packages/world/model/yard.py

Into packages/world/assets/town/math go chalk.avif and sky.avif. Where the doors stand is in src/ways/spots.ts, and the same here.
"""
import math
import pathlib

import numpy as np
from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).resolve().parents[1]
OUT = HERE / "assets/town/math"
DOORS = [(-2.85, -5.7), (2.95, -5.7), (-1.55, -11.4), (1.75, -11.4)]
# The middle of the great circle, and how many metres the picture is wide (yard.mjs has both).
MIDDLE, SPAN = (0, -1.2), 30
DOTS = 2048
MORE = 3


def ground():
    """The great circle with what one draws to build shapes in it, and a dashed way to each of the doors."""
    m = DOTS * MORE / SPAN
    img = Image.new("L", (DOTS * MORE, DOTS * MORE))
    d = ImageDraw.Draw(img)

    def at(p):
        return (p[0] * m + DOTS * MORE / 2, p[1] * m + DOTS * MORE / 2)

    def line(a, b, w, much):
        d.line([at(a), at(b)], fill=int(255 * much), width=max(1, round(w * m)))

    def ring(r, w, much):
        n = 240
        p = [(math.cos(i * 2 * math.pi / n) * r, math.sin(i * 2 * math.pi / n) * r) for i in range(n + 1)]
        for a, b in zip(p, p[1:]):
            line(a, b, w, much)

    for i in range(-15, 16):
        line((i, -15), (i, 15), 0.018, 0.17)
        line((-15, i), (15, i), 0.018, 0.17)
    for r, w, much in ((2.6, 0.05, 0.95), (2.74, 0.02, 0.6), (3.3, 0.03, 0.7)):
        ring(r, w, much)
    # It is divided as a protractor is.
    for deg in range(0, 360, 5):
        a = math.radians(deg)
        r = 2.92 if deg % 30 == 0 else 3.08 if deg % 15 == 0 else 3.18
        line((math.cos(a) * r, math.sin(a) * r), (math.cos(a) * 3.3, math.sin(a) * 3.3), 0.04 if deg % 30 == 0 else 0.02, 0.85)
    for n, off, w, much in ((3, -math.pi / 2, 0.036, 0.85), (4, -math.pi / 4, 0.024, 0.5), (6, 0, 0.02, 0.42)):
        p = [(math.cos(off + i * 2 * math.pi / n) * 2.6, math.sin(off + i * 2 * math.pi / n) * 2.6) for i in range(n + 1)]
        for a, b in zip(p, p[1:]):
            line(a, b, w, much)
    for x, z in DOORS:
        u, v = x - MIDDLE[0], z - MIDDLE[1]
        r = math.hypot(u, v)
        a, b = (u / r * 3.5, v / r * 3.5), (u * 0.93, v * 0.93 + 0.3)
        long = math.dist(a, b)
        k = 0
        while k < long:
            e = min(long, k + 0.16)
            p = [(a[0] + (b[0] - a[0]) * t / long, a[1] + (b[1] - a[1]) * t / long) for t in (k, e)]
            line(*p, 0.05, 0.9)
            k += 0.29
    return img.resize((DOTS, DOTS), Image.LANCZOS).convert("RGB")


def noise(w, h, size, seed):
    """Soft noise that meets itself at its sides."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w))
    much = 0.5
    for _ in range(5):
        gw, gh = max(2, round(w / size)), max(2, round(h / size)) + 2
        g = rng.random((gh, gw))
        x = np.arange(w) / w * gw
        y = np.arange(h) / size
        i, j = np.floor(x).astype(int), np.floor(y).astype(int)
        fx, fy = x - i, (y - j)[:, None]
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a, b = g[j][:, i % gw], g[j][:, (i + 1) % gw]
        c, d = g[j + 1][:, i % gw], g[j + 1][:, (i + 1) % gw]
        out += much * ((a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy)
        much, size = much / 2, max(2, size / 2)
    return out


def sky():
    """A slate that was wiped: dark at the edge of the ground, and smears of chalk over it. v is from 5 degrees under it up to 85."""
    w, h = 1024, 512
    s = noise(w, h, 190, 3)
    s = np.clip(noise(w, h, 120, 9) * 0.55 + s * 0.6, 0, 1)
    up = np.sin(np.radians(85 - np.arange(h) / h * 90))[:, None]
    step = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
    low, high, dust = np.array([0.030, 0.048, 0.060]), np.array([0.085, 0.125, 0.145]), np.array([0.10, 0.12, 0.125])
    c = low + (high - low) * (step(-0.02, 0.5, up) * 0.7)[..., None] * np.ones((h, w, 1))
    c = c + dust * (s**2.2 * 1.25 * step(-0.02, 0.25, up))[..., None]
    # The app darkens a sky a little (scene.ts), and that is taken back here. A little grain keeps the dark smooth.
    c = (c / np.array([0.96, 0.96, 1.05])) ** (1 / 1.12)
    c += (np.random.default_rng(1).random((h, w, 1)) - 0.5) / 255 * 1.6
    return Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype("uint8"))


OUT.mkdir(parents=True, exist_ok=True)
ground().save(OUT / "chalk.avif", quality=58, speed=3)
sky().save(OUT / "sky.avif", quality=72, speed=3)
for f in ("chalk", "sky"):
    print(f, round((OUT / f"{f}.avif").stat().st_size / 1000), "KB")
