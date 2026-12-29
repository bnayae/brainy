#!/usr/bin/env python3
"""Draws the app icon, the splash picture and Google Play's feature graphic. Needs only numpy and Pillow.

Run from anywhere: python3 docs/store/graphics/draw.py
The letter follows the approved "brainy" graffiti in design/2026-12-29-first-screens, drawn here from plain shapes,
so it stays sharp at every size and needs no font.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
RES = ROOT / "apps/android/android/app/src/main/res"
PICTURES = ROOT / "design/2026-12-29-first-screens/city/pictures"

INK = (13, 14, 22)
NIGHT, VIOLET = (30, 18, 84), (92, 40, 190)
TOP, BOTTOM = (255, 225, 60), (255, 106, 26)


def hexa(rgb):
    return "#%02x%02x%02x" % rgb


class Canvas:
    """A square of `size` pixels. Shapes are distances in a 100 x 100 space, so an outline is just a larger distance."""

    def __init__(self, size, view=(0, 0, 100)):
        self.size, self.over = size, 3
        n = size * self.over
        left, top, span = view
        axis = (np.arange(n) + 0.5) / n * span
        self.x, self.y = np.meshgrid(axis + left, axis + top)
        self.unit = span / n
        self.rgb = np.zeros((n, n, 3))
        self.a = np.zeros((n, n))

    def paint(self, distance, color, alpha=1.0):
        """Fills where distance < 0. Color is one color or an array of colors."""
        m = np.clip(0.5 - distance / self.unit, 0, 1) * alpha
        color = np.broadcast_to(np.asarray(color, float), self.rgb.shape)
        out = m + self.a * (1 - m)
        safe = np.where(out == 0, 1, out)[..., None]
        self.rgb = (color * m[..., None] + self.rgb * (self.a * (1 - m))[..., None]) / safe
        self.a = out

    def image(self):
        """Shrinks with the color weighted by alpha, so edges don't pick up a dark rim."""
        n, o = self.size, self.over
        a = self.a.reshape(n, o, n, o).mean((1, 3))
        rgb = (self.rgb * self.a[..., None]).reshape(n, o, n, o, 3).mean((1, 3)) / np.where(a == 0, 1, a)[..., None]
        return Image.fromarray(np.dstack([rgb, a * 255]).round().clip(0, 255).astype("uint8"), "RGBA")


def box(x, y, cx, cy, hw, hh, r):
    qx, qy = np.abs(x - cx) - hw + r, np.abs(y - cy) - hh + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def disc(x, y, cx, cy, r):
    return np.hypot(x - cx, y - cy) - r


def turn(x, y, degrees, cx=50, cy=52):
    t = np.radians(degrees)
    return (x - cx) * np.cos(t) + (y - cy) * np.sin(t) + cx, -(x - cx) * np.sin(t) + (y - cy) * np.cos(t) + cy


def letter(x, y):
    """A fat, soft "b": a stem and a bowl. The hole is separate, so outlines grow around the letter and not into it."""
    x, y = turn(x, y, 7)
    stem = box(x, y, 40.5, 51, 9.5, 25, 8.5)
    bowl = disc(x, y, 52.5, 58.5, 17.5)
    k = 5.0  # softens the corner where the two meet
    h = np.clip(0.5 + (bowl - stem) / (2 * k), 0, 1)
    return bowl * (1 - h) + stem * h - k * h * (1 - h), disc(x, y, 53.5, 58.5, 5.2)


def crown(x, y):
    x, y = turn(x, y, 14, 39, 20)
    points = [(28, 24.5), (26, 12.5), (33, 18), (39, 9.5), (45, 18), (52, 12.5), (50, 24.5)]
    d = np.full(x.shape, np.inf)
    inside = np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(points, points[1:] + points[:1]):
        ex, ey = bx - ax, by - ay
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - t * ex, y - ay - t * ey))
        if ay != by:
            inside ^= ((ay > y) != (by > y)) & (x < (y - ay) * ex / ey + ax)
    return np.where(inside, -d, d)


def shadowed(shape, x, y, reach):
    """The shape pulled down and to the right, like a block letter."""
    d = shape(x, y)
    for i in np.linspace(0, reach, 13)[1:]:
        d = np.minimum(d, shape(x - i, y - i))
    return d


def draw_letter(c):
    x, y = c.x, c.y
    face, hole = letter(x, y)
    block = shadowed(lambda u, v: letter(u, v)[0], x, y, 5)
    top = crown(x, y)
    c.paint(np.minimum(block - 5.2, top - 4.0), (255, 255, 255))
    c.paint(block - 2.4, INK)
    ramp = np.clip((y - 24) / 54, 0, 1)[..., None]
    body = np.array(TOP) * (1 - ramp) + np.array(BOTTOM) * ramp
    c.paint(np.maximum(face, -hole), body)
    inner = np.maximum(face + 1.2, -(hole - 1.2))
    # printed dots that fade in toward the foot
    step = 2.6
    dots = np.hypot((x + y) % step - step / 2, (x - y) % step - step / 2) - np.clip((y - 50) / 28, 0, 1) * 0.95
    c.paint(np.maximum(dots, inner), (235, 62, 40), 0.55)
    u, v = turn(x, y, 7)
    c.paint(np.maximum(box(u, v, 35.6, 40, 1.7, 9.5, 1.7), inner), (255, 255, 255), 0.9)
    c.paint(np.maximum(disc(u, v, 35.6, 53.6, 1.7), inner), (255, 255, 255), 0.9)
    c.paint(top - 1.7, INK)
    c.paint(top, (255, 213, 30))


def draw_wall(c):
    x, y = c.x, c.y
    glow = np.clip(1 - np.hypot(x - 50, y - 46) / 72, 0, 1)[..., None]
    c.paint(np.full(x.shape, -9.0), np.array(NIGHT) * (1 - glow) + np.array(VIOLET) * glow)
    for cx, cy, r, color, alpha in [
        (80, 22, 9, (255, 79, 163), 0.95), (90, 36, 4, (255, 79, 163), 0.95), (17, 74, 7.5, (47, 214, 224), 0.95),
        (10, 60, 3, (47, 214, 224), 0.95), (85, 82, 5, (255, 225, 31), 0.95), (14, 20, 4, (124, 92, 255), 1),
    ]:
        c.paint(disc(x, y, cx, cy, r), color, alpha)


def app_icon():
    c = Canvas(512)
    draw_wall(c)
    draw_letter(c)
    c.image().save(HERE / "icon-512.png", optimize=True)


def android():
    # Android cuts the icon to a shape. The middle circle, 66 of 108, always shows, so the letter is fitted inside it.
    span = 152
    view = (51.5 - span / 2, 46 - span / 2, span)
    for name, size, part in [("ic_brainy", 432, "drawable-xxxhdpi"), ("splash_brainy", 864, "drawable-xxhdpi")]:
        c = Canvas(size, view)
        draw_letter(c)
        (RES / part).mkdir(exist_ok=True)
        c.image().save(RES / part / f"{name}.webp", lossless=True, method=6)


def feature():
    w, h = 1024, 500
    world = Image.open(PICTURES / "login-wide.webp").convert("RGB")
    world = world.resize((w, round(world.height * w / world.width)), Image.LANCZOS).crop((0, 95, w, 95 + h))
    logo = Image.open(PICTURES / "logo.webp")
    lw = 620
    logo = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
    world.paste(logo, ((w - lw) // 2, 4), logo)
    world.save(HERE / "feature-1024x500.png", optimize=True)


if __name__ == "__main__":
    app_icon()
    android()
    feature()
    print("Wall colors, also in res/values/colors.xml:", hexa(NIGHT), hexa(VIOLET))
