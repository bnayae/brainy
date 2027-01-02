"""python sky.py : the sky of the electric street, painted anew in the colours of the drawing that the owners approved.

The sky of the town is a photo-like one with 11 dots for a degree, and a phone shows 35. This one is made for its place: dark clouds with a
ragged edge and a few strokes of the brush in them, pink low over the roofs, and the grain of the paper (which the shader adds, pen.ts).
It is 180 degrees wide and runs over its own edge, and goes from 4 degrees under the horizon up to 64.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + "/../../packages/world/assets/town/electric/sky.avif"
WIDE, HIGH, LOW, TOP = 3072, 1160, -4.0, 64.0
# How high, in degrees, and the colour between the clouds there, and that of the clouds. Read from end-tall-lit.png.
AIR = [(-4, "#c8707a", "#84506a"), (13.6, "#c8747a", "#80506c"), (18.2, "#c0727a", "#77506e"), (20.9, "#996376", "#6a4c6c"), (23.1, "#80607a", "#5c466a"), (25.6, "#745b7c", "#4c3c62"), (28.1, "#5f5279", "#40365e"), (31.6, "#4c4976", "#332e58"), (35.0, "#343868", "#232549"), (40.0, "#282b55", "#1c1e42"), (52.0, "#212449", "#171936"), (64.0, "#1b1d42", "#13142f")]
rng = np.random.default_rng(11)


def noise(cells_x, cells_y):
    """Smooth noise that runs over its own left and right edge."""
    g = rng.random((cells_y + 3, cells_x)); g = np.concatenate([g, g[:, :3]], 1)
    y, x = np.meshgrid(np.linspace(0, cells_y, HIGH, endpoint=False), np.linspace(0, cells_x, WIDE, endpoint=False), indexing="ij")
    return lambda dx=0., dy=0.: nd.map_coordinates(g, [np.clip(y + dy * cells_y / HIGH, 0, cells_y + 2), (x + dx * cells_x / WIDE) % cells_x], order=3, mode="nearest", prefilter=True)


def fbm(x0, y0, octaves, dx=0., dy=0., fall=.5):
    total, much = 0., 0.
    for o in range(octaves):
        total = total + noise(x0 * 2 ** o, y0 * 2 ** o)(dx, dy) * fall ** o; much += fall ** o
    return total / much


def strokes(a, r):
    """What a brush does: every spot takes the colour of its calmest quarter (Kuwahara)."""
    L = a.mean(2); best = None
    for sy in (-1, 1):
        for sx in (-1, 1):
            o = (sy * ((r - 1) // 2), sx * ((r - 1) // 2))
            mean = np.stack([nd.uniform_filter(a[..., c], r, origin=o, mode="wrap") for c in range(3)], -1)
            m = nd.uniform_filter(L, r, origin=o, mode="wrap"); v = nd.uniform_filter(L * L, r, origin=o, mode="wrap") - m * m
            if best is None: best, out = v, mean
            else:
                take = v < best; best = np.where(take, v, best); out = np.where(take[..., None], mean, out)
    return out


if __name__ == "__main__":
    el = TOP - (np.arange(HIGH) + .5) / HIGH * (TOP - LOW)
    rgb = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    at = [a[0] for a in AIR]
    air, dark = (np.stack([np.interp(el, at, [rgb(a[k])[c] for a in AIR]) for c in range(3)], -1)[:, None] for k in (1, 2))
    # The clouds are wide and flat, and their edge is ragged because the wind turns it.
    wx, wy = (fbm(16, 11, 5, fall=.58) - .5) * 300, (fbm(16, 11, 5, fall=.58) - .5) * 210
    big = fbm(11, 9, 2, wx * .6, wy * .6) * .66 + fbm(30, 26, 5, wx, wy, .60) * .34
    far = fbm(20, 30, 2, wx * .5, wy * .3) * .66 + fbm(56, 60, 4, wx, wy, .58) * .34
    E = el[:, None]
    line = .520 - .012 * np.clip((E - 30) / 20, 0, 1)
    edge = lambda v, l, soft: np.clip((v - l) / soft + .5, 0, 1)
    smooth = lambda t: t * t * (3 - 2 * t)
    # Mostly the paper was wet and the colour ran. Here and there the brush left an edge.
    wet = .045 + .13 * np.clip((fbm(16, 12, 3) - .44) * 5 + .2, 0, 1)
    body = smooth(edge(big, line + .01, wet)) * .62 + smooth(edge(big, line + .045, .10)) * .38
    low = smooth(edge(far, .545, wet * .9)) * np.clip((32 - E) / 8, 0, 1) * np.clip((E - 6) / 5, 0, 1)
    page = air * (1.04 + .34 * (fbm(13, 16, 5, wx, wy, .6) - .5))[..., None]
    # Light catches the air right beside a cloud.
    rim = np.clip(nd.gaussian_filter(body, (22, 34), mode="wrap") * 2 - body * 3, 0, 1)
    page = page * (1 + .22 * rim[..., None])
    inside = dark * (1.04 + .75 * (fbm(20, 24, 5, wx, wy, .6) - .5)[..., None])
    page = page * (1 - body[..., None]) + inside * body[..., None]
    page = page * (1 - low[..., None] * .85) + (dark * 1.08) * low[..., None] * .85
    page = page.astype(np.float32); page = strokes(page, 5) * .5 + nd.gaussian_filter(page, (1.2, 1.2, 0), mode="wrap") * .5
    im = Image.fromarray(np.clip(page, 0, 255).astype(np.uint8))
    im.save(OUT, quality=62, subsampling="4:2:0", speed=4); im.save("/tmp/sky.png")
    print(im.size, os.path.getsize(OUT) // 1000, "KB")
