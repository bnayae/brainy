"""python3 mexico.py FAR FAR_WIDE NEAR MAN : the files of the yard in Mexico, from the paintings of the country and of the
man who cuts the paper. NEAR and MAN lie on flat magenta, which is taken away here. The stones of the yard are painted here."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree

OUT = Path(__file__).parents[2] / "assets/town/journey/mexico"
OUT.mkdir(parents=True, exist_ok=True)
FAR, WIDE, NEAR, MAN = sys.argv[1:5]


def keep(name, picture, quality):
    file = OUT / f"{name}.avif"
    picture.save(file, quality=quality, speed=4)
    print(name, picture.size, file.stat().st_size)


def cut(picture, also=None):
    """Takes the flat magenta away, and its glow from every edge. `also`: a box where every spot of it is ground."""
    im = np.asarray(picture.convert("RGB")).astype(float)
    r, g, b = (im[..., i] for i in range(3))
    low = np.minimum(r, b)
    pink = np.clip((low - g) / 255, 0, 1)
    spots, _ = nd.label((pink > 0.45) & (g / np.maximum(low, 1) < 0.28) & (abs(r - b) < 45))
    is_ground = np.bincount(spots.ravel()) > 2
    is_ground[0] = False
    ground = is_ground[spots]
    if also:
        x, y, right, down = also
        box = np.zeros_like(ground)
        box[y:down, x:right] = True
        ground |= box & (pink > 0.45)
    near = nd.binary_dilation(ground, iterations=4)
    a = np.where(near, 1 - pink, 1.0)
    a[ground & (pink > 0.7)] = 0
    a = np.clip((a - 0.07) / 0.89, 0, 1)
    solid = np.maximum(a, 0.14)[..., None]
    c = np.where(near[..., None], (im - (1 - a[..., None]) * np.array([255, 0, 255])) / solid, im)
    glow = np.clip(np.minimum(c[..., 0], c[..., 2]) - c[..., 1], 0, None) * nd.binary_dilation(ground, iterations=7)
    c[..., 0] -= glow
    c[..., 2] -= glow
    # Under what is see-through lies the colour beside it, so that no edge gets a light line when it is made smaller.
    _, (iy, ix) = nd.distance_transform_edt(a < 0.5, return_indices=True)
    c = np.where(a[..., None] < 0.5, c[iy, ix], c)
    return np.dstack([c.clip(0, 255), a * 255])


def box_of(im):
    ys, xs = np.nonzero(im[..., 3] > 20)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def picture(im, wide):
    p = Image.fromarray(im.clip(0, 255).astype("uint8"), "RGBA")
    return p.resize((wide, round(wide * p.height / p.width)), Image.LANCZOS)


def stones(size=2048, across=7, seed=5):
    """Flat stones that fit together, each with its own colour, and a line of ink that isn't the same everywhere."""
    rng = np.random.default_rng(seed)
    step = size / across
    at = np.array([[(i + 0.5 * (j % 2) + rng.uniform(0.12, 0.88)) * step, (j + rng.uniform(0.14, 0.86)) * step]
                   for j in range(across) for i in range(across)]) % size
    n = len(at)
    shifts = np.array([[x, y] for x in (-size, 0, size) for y in (-size, 0, size)])
    every = (at[None] + shifts[:, None]).reshape(-1, 2)
    who = np.tile(np.arange(n), 9)
    yy, xx = np.mgrid[0:size, 0:size].astype(float)

    def noise(sx, sy, k):
        z = nd.gaussian_filter(np.random.default_rng(k).normal(size=(size, size)), (sy, sx), mode="wrap")
        return z / z.std()

    # The edges are a little crooked.
    px, py = xx + noise(26, 26, 1) * 7 + noise(7, 7, 2) * 1.6, yy + noise(26, 26, 3) * 7 + noise(7, 7, 4) * 1.6
    d, i = cKDTree(every).query(np.stack([px, py], -1).reshape(-1, 2), k=3)
    p = every[i]
    q = np.stack([px, py], -1).reshape(-1, 2)

    def border(k):
        way = p[:, k] - p[:, 0]
        return (((p[:, k] + p[:, 0]) / 2 - q) * way).sum(1) / np.linalg.norm(way, axis=1)

    one, two = border(1), border(2)
    # The smaller one, with a round corner where both are near.
    r = 26.0
    edge = -r * np.log(np.exp(-np.clip(one, -50, 900) / r) + np.exp(-np.clip(two, -50, 900) / r))
    edge = edge.reshape(size, size)
    stone = who[i[:, 0]].reshape(size, size)
    colours = np.array([[219, 184, 140], [226, 193, 150], [208, 172, 134], [216, 180, 156], [203, 182, 160], [229, 199, 161],
                        [212, 170, 126]], float)
    own = colours[rng.integers(0, len(colours), n)] + rng.normal(0, 4, (n, 1))
    lean = rng.uniform(-0.5, 0.5, n)[stone]
    c = own[stone]
    # Broad strokes of a brush, and then a few dry ones.
    wash = noise(70, 16, 6) * np.cos(lean) + noise(16, 60, 7) * np.sin(lean)
    c = c + np.where(wash > 0.75, 9.0, np.where(wash < -0.8, -11.0, 0))[..., None] * np.array([1, 0.92, 0.75])
    dry = noise(38, 3.2, 8)
    c = c + np.where(dry > 1.9, 13.0, np.where(dry < -2.0, -16.0, 0))[..., None] * np.array([1, 0.95, 0.85])
    c = c + (noise(1.1, 1.1, 9) * 2.2)[..., None]
    gap = 9 + noise(40, 40, 10) * 2.5
    # The upper edge takes the light, and the lower one is in the shade.
    ty = np.gradient(nd.gaussian_filter(edge, 3, mode="wrap"), axis=0)
    rim = np.clip(1 - (edge - gap) / 20, 0, 1)
    c = c + (rim * np.where(ty > 0.25, 15, np.where(ty < -0.25, -26, -6)))[..., None]
    joint = np.array([150, 124, 104]) + (noise(12, 12, 11) * 7)[..., None]
    k = np.clip((edge - gap) / 1.6 + 0.5, 0, 1)[..., None]
    c = joint * (1 - k) + c * k
    thick = np.clip(2.7 + noise(45, 45, 12) * 2.0, 0.0, 6) * np.where(ty < 0.1, 1.15, 0.7)
    ink = np.clip(1 - (abs(edge - gap) - thick / 2) / 1.3, 0, 1) * np.clip(thick, 0, 1)
    c = c * (1 - 0.86 * ink[..., None]) + np.array([58, 40, 36]) * 0.86 * ink[..., None]
    return Image.fromarray(c.clip(0, 255).astype("uint8"))


if len(sys.argv) < 6 or "floor" in sys.argv[5]:
    keep("floor", stones(), 50)
far = Image.open(FAR).convert("RGB")
keep("far-tall", far.crop((0, round(far.height * 0.1), far.width, round(far.height * 0.74))).resize((1400, round(1400 * 0.64 * far.height / far.width)), Image.LANCZOS), 52)
wide = Image.open(WIDE).convert("RGB")
keep("far-wide", wide.resize((2200, round(2200 * wide.height / wide.width)), Image.LANCZOS), 50)
near = cut(Image.open(NEAR))
for name, (left, right), wide_px in (("cactus", (0, 1200), 900), ("house", (1500, near.shape[1]), 1138)):
    part = near[:, left:right].copy()
    # Its own stones end in a ragged edge: there they go over softly into those of the yard.
    low = part[1130:]
    solid = low[..., 3] > 128
    inside = nd.distance_transform_edt(np.pad(solid, ((0, 60), (0, 0)), mode="edge"))[: len(low)]
    fade = np.clip(inside / 46, 0, 1)
    rows = np.clip((np.arange(len(low)) - 40) / 60, 0, 1)[:, None]
    low[..., 3] *= fade * rows + (1 - rows)
    # And where the painting itself ends: below, and at the side.
    low[..., 3] *= np.clip((len(low) - 1 - np.arange(len(low))) / 110, 0, 1)[:, None]
    if name == "cactus":
        side = np.clip(np.arange(low.shape[1]) / 90, 0, 1)[None]
        low[..., 3] *= side * rows + (1 - rows)
    # A last glow of the magenta on the stones, which have nothing pink themselves.
    r, g, b = (low[..., i] for i in range(3))
    glow = (r > g * 1.03) & (b > g * 0.97)
    low[..., 1] = np.where(glow, np.maximum(g, r * 0.8), g)
    low[..., 2] = np.where(glow, low[..., 1] * 0.84, b)
    x, y, r, d = box_of(part)
    keep(name, picture(part[y:d, x:r], wide_px), 58)
man = cut(Image.open(MAN), (296, 440, 322, 500))
x, y, r, d = box_of(man)
keep("man", Image.fromarray(man[y:d, x:r].clip(0, 255).astype("uint8"), "RGBA"), 64)
