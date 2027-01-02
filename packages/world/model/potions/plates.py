"""python plates.py   From the three pictures of room.py to what the game loads: assets/town/potions/{base,glow,mask}.avif.

base and glow are drawn as the rest of the world: no noise, calm areas of colour, ink at the edges, light that spreads. They are
kept as they look on the screen, and the game takes that back to light, adds them, and looks at the sum the same way (`tone`).
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from post import denoise, kuwahara, tone

OUT = os.path.dirname(os.path.abspath(__file__)) + "/../../assets/town/potions/"
WIDE, HIGH = 2940, 2340


def planes(name):
    a = np.load(f"/tmp/potions-{name}.npy")
    return np.nan_to_num(a[..., :3]), a[..., 3:6], a[..., 6], a[..., 7:10]


def ink(nn, dd, lum, K):
    """Where the direction of a surface changes, or how far it is. K: how many dots a unit of the picture has."""
    z = np.where(dd <= 0, 200, dd); ed = np.zeros(z.shape, "f4"); n = nd.gaussian_filter(nn, (.7, .7, 0))
    for ax in (0, 1):
        d = np.roll(n, -1, ax) - np.roll(n, 1, ax); e = np.linalg.norm(d, axis=-1)
        far = np.abs(np.roll(z, -1, ax) + np.roll(z, 1, ax) - 2 * z) / z
        ed = np.maximum(ed, np.maximum(np.clip((e - .28) / .5, 0, 1) * .75, np.clip((far - .018) / .05, 0, 1)))
    # The picture ends there, and no thing does.
    ed[:2] = ed[-2:] = 0; ed[:, :2] = ed[:, -2:] = 0
    size = round(K); ed = nd.gaussian_filter(nd.grey_dilation(ed, size=(size, size)), .55)
    bright = np.clip(1 - (lum - 1.) / 1.4, .12, 1); small = nd.uniform_filter(ed, int(9 * K))
    return np.clip(ed * np.clip(1.25 - z / 40, .25, 1) * bright * np.clip(1.25 - small * 1.5, .35, 1), 0, .88)


def look(c, K, exp=1.05, bloom=.5, sat=1.12, lift=(.012, .010, .022)):
    c = c * exp + np.array(lift, "f4"); lum = c.max(-1, keepdims=True)
    hot = c * np.clip((lum - .9) / 1.6, 0, 1); hot /= np.maximum(1, hot.max(-1, keepdims=True) / 5)
    b = sum(np.stack([nd.gaussian_filter(hot[..., i], s * K) for i in range(3)], -1) * w for s, w in ((2, .35), (7, .3), (22, .35)))
    s = tone(c + b * bloom) ** (1 / 2.2); g = s.mean(-1, keepdims=True); s = np.clip(g + (s - g) * sat, 0, 1).astype("f4")
    return kuwahara(s, 2 * round(K) - 1) * .75 + s * .25, lum[..., 0]


def save(a, name, size, quality):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype("uint8")).resize(size, Image.LANCZOS)
    im.save(OUT + name + ".avif", quality=quality, subsampling="4:4:4", speed=4); im.save(f"/tmp/plate-{name}.png"); print(name, im.size, os.path.getsize(OUT + name + ".avif") // 1000, "KB", flush=True)


os.makedirs(OUT, exist_ok=True)
what = sys.argv[1:] or ["base", "glow", "mask"]
if "base" in what:
    c, nn, dd, al = planes("base"); K = c.shape[0] / 780; c = denoise(np.minimum(c, 60), np.clip(al, 0, 1), nn)
    s, lum = look(c, K, exp=1.24); line = ink(nn, dd, lum, K)[..., None]
    save(s * (1 - line) + np.array([.055, .04, .085]) * line, "base", (WIDE, HIGH), 62)
if "mask" in what:
    m, nn, dd, al = planes("mask"); K = m.shape[0] / 780; line = ink(nn, dd, np.zeros(dd.shape), K)[..., None]
    m = np.clip(m / np.array([.9, .9, 1.]), 0, 1); m[..., :2] *= 1 - line; save(m, "mask", (WIDE, HIGH), 70)
if "glow" in what:
    c, nn, dd, al = planes("glow"); K = c.shape[0] / 780
    c = denoise(np.minimum(c, 60), np.clip(al, 0, 1), nn)
    # As bright as what is in the cauldron mostly is, so that it spreads as it would. The game divides by it (GLOWS).
    s, lum = look(c, K, exp=2.6, lift=(0, 0, 0), sat=1.); line = ink(nn, dd, np.zeros(dd.shape), K)
    save(s * (1 - line[..., None]), "glow", (WIDE // 2, HIGH // 2), 62)
