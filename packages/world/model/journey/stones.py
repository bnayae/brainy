"""python3 stones.py OUT : what lies by the canoe, painted here. stones: stones that glow in the fire, from near. whale: the
back of a grey whale that comes up, with its blow. tree: a cedar from which one strip of bark was taken."""
import sys
from pathlib import Path

import numpy as np
import scipy.ndimage as nd
from PIL import Image

from finds import INK, H, W, ink, noise, over, relief, strokes, xx, yy


def stones():
    c = strokes(np.ones((H, W, 1)) * np.array([58, 30, 30.0]), 3, 0.8)
    glow = np.clip(0.55 + 0.35 * noise(70, 50, 5), 0, 1)
    c = over(c, (255, 96, 28), glow * 0.75)
    c = over(c, (255, 196, 84), np.clip(noise(26, 22, 6) - 0.5, 0, 1) * 0.8)
    r = np.random.default_rng(4)
    spots = [(150, 190, 128), (430, 130, 140), (720, 170, 150), (1010, 150, 138), (60, 430, 130), (300, 400, 150), (590, 420, 165), (880, 410, 150), (1130, 420, 130), (170, 640, 140), (450, 660, 150), (760, 660, 158), (1040, 650, 140)]
    for i, (x, y, s) in enumerate(spots):
        t = r.uniform(-0.5, 0.5)
        u, v = (xx - x) * np.cos(t) + (yy - y) * np.sin(t), (yy - y) * np.cos(t) - (xx - x) * np.sin(t)
        d = (np.hypot(u / 1.12, v / 0.84) - s * (1 + 0.035 * noise(60, 60, 20 + i))) * 0.95
        inside = np.clip(0.5 - d, 0, 1)
        gray = [(132, 118, 122), (112, 104, 116), (150, 130, 124)][i % 3]
        rock = strokes(np.ones((H, W, 1)) * np.array(gray, float), 40 + i, 1.1, 34, 9)
        dome = np.clip(-d, 0, 70) ** 0.5 * 9
        rock = relief(rock, np.where(d < 0, dome, 0), 0.3)
        # It glows from below, where it lies in the fire.
        heat = np.clip((v + s * 0.15) / (s * 0.9), 0, 1) ** 1.3 * np.clip(0.8 + 0.3 * noise(24, 18, 60 + i), 0, 1)
        rock = over(rock, (255, 92, 30), heat * 0.86)
        rock = over(rock, (255, 206, 104), np.clip(heat - 0.62, 0, 1) * 1.6)
        c = over(c, (26, 10, 14), np.clip(1 - (d + 4) / 18, 0, 1) * 0.5)
        c = c * (1 - inside[..., None]) + rock * inside[..., None]
        c = ink(c, d, 5, 0.95)
    return c


def tree():
    """The trunk from near: reddish bark in long strips, and one of them was taken, so that the light wood shows."""
    c = np.ones((H, W, 1)) * np.array([132, 84, 66.0])
    wave = xx + 26 * np.sin(yy / 190) + 7 * noise(30, 120, 3)
    strips = np.sin(wave / 15 + 0.9 * noise(40, 220, 4))
    c = c + (np.clip(strips, -1, 1) * 20 + noise(3, 70, 5) * 9)[..., None] * np.array([1, 0.86, 0.78])
    c = ink(c, (wave % 74) - 37 + 6 * noise(14, 60, 6), 2.6, 0.75)
    c = c - (np.clip(abs(xx - W / 2) / W - 0.22, 0, 1) * 190)[..., None] * np.array([1, 0.9, 0.7])
    # The strip: narrow, from the foot up to where it ends in a point.
    mid = W * 0.5 - 20 + 20 * np.sin(yy / 190)
    half = np.clip((yy - 44) / 420, 0, 1) ** 0.6 * 74
    d = abs(xx - mid) - half + 2.5 * noise(5, 26, 8)
    d = np.where(yy < 46, 30 + 46 - yy, d)
    bare = np.ones((H, W, 1)) * np.array([232, 176, 118.0]) + (noise(2.4, 90, 9) * 7)[..., None]
    c = over(c, (40, 18, 18), np.clip(1 - (d - 1) / 12, 0, 1) * (d > 0) * 0.55)
    a = np.clip(0.5 - d, 0, 1)[..., None]
    c = c * (1 - a) + bare * a
    return ink(c, d, 5, 0.95)


def whale():
    """It is long and low, without a fin: only a row of knuckles towards its tail."""
    x = xx / W
    top = 470 - 150 * np.clip(np.sin(np.clip((x - 0.1) / 0.8, 0, 1) * np.pi), 0, 1) ** 0.75
    for i in range(7):
        at = 0.24 + i * 0.045
        top = top - (8 + i * 1.2) * np.exp(-(((x - at) / 0.011) ** 2))
    inside = (x > 0.1) & (x < 0.9)
    d = np.where(inside, top - yy, 40)
    d = np.maximum(d, yy - 486 - 4 * np.sin(x * 70))
    c = strokes(np.ones((H, W, 1)) * np.array([104, 116, 132.0]), 71, 1, 60, 8)
    light = np.clip(1 - (yy - top) / 46, 0, 1)
    c = c + (light * 46 - np.clip((yy - top) / 150, 0, 1) * 40)[..., None]
    patch = np.clip(noise(11, 7, 73) - 1.35, 0, 1) * 1.6
    c = over(c, (216, 218, 214), np.clip(patch, 0, 1) * 0.8)
    c = ink(c, d, 5, 1)
    a = np.clip(0.5 - (d - 2.5), 0, 1) * inside
    # Its blow is low and wide, like a heart.
    u, v = (x - 0.7) * W, yy - 350
    puff = np.clip(1 - np.hypot((abs(u) - 44 - np.clip(-v, 0, 300) * 0.13) / (46 + np.clip(-v, 0, 300) * 0.16), (v + 150) / 150) + 0.3 * noise(18, 18, 75), 0, 1)
    mist = np.clip(puff * 2.2, 0, 1) * 0.86 * np.clip((top + 20 - yy) / 40, 0, 1)
    foam = np.clip(1 - abs(yy - 486 - 5 * np.sin(x * 62)) / 9, 0, 1) * np.clip((0.44 - abs(x - 0.5)) * 12, 0, 1)
    c = over(c, (240, 250, 252), np.maximum(foam, mist * (1 - a)))
    return np.dstack([c.clip(0, 255), np.maximum(a, np.maximum(mist, foam * 0.9)) * 255])


out = Path(sys.argv[1])
for name in sys.argv[2:] or ["stones", "tree", "whale"]:
    a = globals()[name]()
    im = Image.fromarray(a.clip(0, 255).astype("uint8"), "RGBA" if a.shape[2] == 4 else "RGB")
    if name == "whale":
        im = im.crop((0, 20, W, 510))
    im.save(out / f"{name}.avif", quality=56, speed=4)
    print(name, im.size, (out / f"{name}.avif").stat().st_size)
