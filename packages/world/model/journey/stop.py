"""python3 stop.py NAME FAR FAR_WIDE NEAR WHO [FLOOR] : the files of a stop in a country, from the paintings of its land and of
whoever lives there. NEAR and WHO lie on flat magenta, which is taken away here. Without FLOOR the stones of the yard in
Mexico are painted here, and the wall of rock in the canyon always is."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree

NAME, FAR, WIDE, NEAR, WHO = sys.argv[1:6]
FLOOR = sys.argv[6] if len(sys.argv) > 6 else None
# For each country: from where to where of the height of the upright painting one sees, where its two sides are cut out of
# NEAR, and a box in the painting of the person where every spot of the magenta is ground.
STOPS = {
    "mexico": {"sky": (0.1, 0.74), "left": (0, 1200), "right": (1500, 2717), "ground": 1130, "box": (296, 440, 322, 500)},
    "canyon": {"sky": (0.0, 0.64), "left": (0, 1200), "right": (1440, 2718), "ground": 1130, "box": None},
    "inlet": {"sky": (0.06, 0.7), "left": (0, 1200), "right": (1440, 2718), "ground": 1130, "box": None},
}
STOP = STOPS[NAME]
OUT = Path(__file__).parents[2] / "assets/town/journey" / NAME
OUT.mkdir(parents=True, exist_ok=True)


def keep(name, picture, quality):
    file = OUT / f"{name}.avif"
    picture.save(file, quality=quality, speed=4)
    print(name, picture.size, file.stat().st_size)


def cut(picture, also=None, loose=False):
    """Takes the flat magenta away, and its glow from every edge. `also`: a box where every spot of it is
    ground. `loose`: also where it is seen through something, as between the bars of a rail."""
    im = np.asarray(picture.convert("RGB")).astype(float)
    r, g, b = (im[..., i] for i in range(3))
    low = np.minimum(r, b)
    pink = np.clip((low - g) / 255, 0, 1)
    spots, _ = nd.label((pink > (0.3 if loose else 0.45)) & (g / np.maximum(low, 1) < (0.45 if loose else 0.28)) & (abs(r - b) < (80 if loose else 45)))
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




ROOM = 32


def wall(wide=1280, seed=11):
    """A model of the wall of the canyon in four layers, from the sea floor above to what was folded deep down. They
    come one under the other with room between them, because in the game each falls into its place by itself."""
    rng = np.random.default_rng(seed)
    heights = [250, 260, 240, 330]
    high = sum(heights)
    yy, xx = np.mgrid[0:high, 0:wide].astype(float)

    def noise(sx, sy, k):
        z = nd.gaussian_filter(np.random.default_rng(seed * 100 + k).normal(size=(high, wide)), (sy, sx), mode="reflect")
        return z / z.std()

    def strokes(c, k, much=1.0):
        """Broad strokes of a brush along the layers, and a few dry ones."""
        wash = noise(70, 9, k)
        dry = noise(34, 2.2, k + 1)
        c = c + np.where(wash > 0.7, 11.0, np.where(wash < -0.75, -13.0, 0))[..., None] * np.array([1, 0.9, 0.78]) * much
        return c + np.where(dry > 1.8, 15.0, np.where(dry < -1.8, -20.0, 0))[..., None] * np.array([1, 0.92, 0.85]) * much

    def ink(c, far, thick, strong=0.86):
        """A line where `far` is nought, as thick as `thick` says in each place."""
        k = np.clip(1 - (abs(far) - thick / 2) / 1.2, 0, 1) * np.clip(thick, 0, 1) * strong
        return c * (1 - k[..., None]) + np.array([58, 36, 34]) * k[..., None]

    slow, quick = noise(120, 26, 20), noise(16, 6, 21)
    uneven = np.clip(2.6 + noise(40, 20, 22) * 1.7, 0, 6)
    picture_ = np.zeros((high, wide, 3))
    tops = np.cumsum([0] + heights)
    edges = [tops[i] + slow * 7 + quick * 2.2 for i in range(5)]

    def beds(c, top, n, each, k, tall_cracks=True):
        """Beds of stone on each other, broken into blocks: each block has its own light."""
        for i in range(n):
            y0 = top + i * each + slow * 6 + quick * 1.8
            inside = (yy >= y0) & (yy < y0 + each)
            cuts = np.sort(rng.uniform(0, wide, 5 if i % 2 else 4)) if tall_cracks else []
            block = np.zeros_like(xx)
            lean = (yy - y0) * rng.uniform(-0.12, 0.12) + noise(5, 26, 30 + k + i) * 4
            for cut_ in cuts:
                block += xx > cut_ + lean
            shade = rng.normal(0, 9, 8)[block.astype(int) % 8]
            c = np.where(inside[..., None], c + shade[..., None], c)
            rim = np.clip(1 - (yy - y0) / 13, 0, 1) * inside
            low = np.clip(1 - (y0 + each - yy) / 22, 0, 1) * inside
            c = c + (rim * 24)[..., None] - (low * 34)[..., None] * np.array([1, 0.95, 0.8])
            for cut_ in cuts:
                c = np.where(inside[..., None], ink(c, xx - cut_ - lean, uneven * 0.9), c)
            if i:
                c = ink(c, yy - y0, uneven)
        return c

    base = np.ones((high, wide, 1))
    # The floor of a sea: pale, in thick beds.
    sea = strokes(base * np.array([226, 206, 172.0]), 1)
    sea = beds(sea, tops[0], 3, heights[0] / 3, 0)
    # Dunes that became stone: the wind laid them down slanting, one over the other.
    sand = strokes(base * np.array([232, 172, 104.0]), 3)
    dune = sand
    for i in range(3):
        y0 = tops[1] + i * heights[1] / 3 + slow * 14 + 16 * np.sin(xx / 190 + i * 2)
        inside = (yy >= y0)[..., None]
        way = 1 if i % 2 else -1
        slant = (yy - y0) * 1.0 + way * xx * 0.42 + 26 * np.sin(xx / 260 + i) + quick * 1.5
        bands = (slant % 46) - 23
        here = np.where((slant // 46 % 3)[..., None] == 1, sand - np.array([14, 18, 20]), sand + 5)
        here = ink(here, bands, np.clip(uneven * 0.55, 0, 2.4), 0.7)
        here = here + (np.clip(1 - (yy - y0) / 12, 0, 1) * 20)[..., None]
        dune = np.where(inside, here, dune)
        if i:
            dune = ink(dune, yy - y0, uneven)
    # The mud of rivers: red, and in many thin leaves.
    mud = strokes(base * np.array([186, 88, 62.0]), 5, 1.15)
    for i in range(13):
        y0 = tops[2] + i * heights[2] / 13 + slow * 7 + noise(30, 5, 60 + i) * 2.4
        on = np.clip(noise(60, 8, 80 + i) + 0.55, 0, 1)
        mud = mud + ((np.clip(1 - abs(yy - y0 - 7) / 5, 0, 1)) * 16)[..., None]
        mud = ink(mud, yy - y0, uneven * on * 0.85, 0.8)
    # What was folded and baked deep down: dark, with light veins that run through it.
    fold = (yy - tops[3]) + 54 * np.sin(xx / 105 + yy / 160) + 24 * np.sin(xx / 47 - yy / 90) + slow * 14
    deep = strokes(base * np.array([92, 84, 104.0]), 7, 0.8)
    deep = np.where(((fold // 34) % 2)[..., None] == 0, deep + np.array([20, 16, 18]), deep)
    deep = ink(deep, (fold % 34) - 17, np.clip(uneven * 0.6, 0, 2.6), 0.75)
    for a, b, t in ((0.55, 190, 26), (-0.7, 1010, 19), (0.3, 620, 11)):
        vein = xx - b - a * (yy - tops[3]) - 26 * np.sin(yy / 60) - quick * 4
        k = np.clip((t * (1 + 0.3 * slow) - abs(vein)) / 1.5, 0, 1)[..., None]
        deep = deep * (1 - k) + (np.array([204, 146, 130.0]) + strokes(base * 0.0, 9, 0.8)) * k
        deep = ink(deep, abs(vein) - t * (1 + 0.3 * slow), uneven * 0.7)
    for i, layer in enumerate((sea, dune, mud, deep)):
        picture_ = np.where((yy >= edges[i])[..., None], layer, picture_)
    for i in (1, 2, 3):
        # A harder layer stands out over a softer one, and throws a shadow on it.
        under = np.clip(1 - (yy - edges[i]) / 30, 0, 1) * (yy >= edges[i])
        picture_ = picture_ - (under * 42)[..., None] * np.array([1, 0.95, 0.75])
        picture_ = ink(picture_, yy - edges[i], uneven * 1.5 + 1.2, 0.95)
    picture_ = picture_ + (noise(1.1, 1.1, 50) * 2.4)[..., None]
    # Its outline: in steps, because the soft layers were worn away more than the hard ones.
    worn = np.select([yy < edges[1], yy < edges[2], yy < edges[3]], [14.0, 30.0, 44.0], 12.0)
    worn = nd.gaussian_filter(worn, (5, 0)) + noise(11, 9, 51) * 6 + noise(3, 3, 52) * 1.4
    side = np.minimum(xx - worn, wide - worn * 0.9 - xx)
    top = yy - 16 - slow * 7 - quick * 4
    out = np.minimum(side, top)
    solid = out > 0
    spots, many = nd.label(solid)
    solid = spots == 1 + np.argmax(nd.sum(solid, spots, range(1, many + 1)))
    solid = nd.binary_fill_holes(solid)
    out = np.where(solid, nd.distance_transform_edt(np.pad(solid, ((0, 9), (0, 0)), mode="edge"))[:high], 0)
    light = np.clip(1 - (xx - worn) / 60, 0, 1) * 20 - np.clip(1 - (wide - worn * 0.9 - xx) / 90, 0, 1) * 46
    picture_ = picture_ + light[..., None] * np.array([1, 0.95, 0.8])
    picture_ = ink(picture_, out - 3.5, np.full_like(xx, 7.0), 1.0)
    alpha = np.clip(out / 1.5, 0, 1) * 255
    edges[0], edges[4] = np.full_like(xx, -99), np.full_like(xx, high + 99)
    every = []
    for i in range(4):
        # Each goes on a little under the one above it, so that no light comes through between them.
        mine = np.clip(yy - edges[i] + (4 if i else 0), 0, 1) * np.clip(edges[i + 1] - yy, 0, 1)
        whole = np.pad(np.dstack([picture_.clip(0, 255), alpha * mine]), ((ROOM, ROOM), (0, 0), (0, 0)))
        every.append(whole[tops[i] : tops[i + 1] + 2 * ROOM])
    return Image.fromarray(np.vstack(every).astype("uint8"), "RGBA"), heights


def petals(near, size=192):
    """Three petals and a flower that lie on the ground of the painting, one beside the other."""
    row = Image.new("RGBA", (size * 4, size))
    for i, (x, y, r) in enumerate(((1792, 1435, 24), (2056, 1396, 24), (2208, 1414, 24), (2142, 1382, 34))):
        im = np.asarray(near.convert("RGB").crop((x - r, y - r, x + r, y + r)).resize((size, size), Image.LANCZOS)).astype(float)
        red, green, blue = (im[..., k] for k in range(3))
        orange = (red > 175) & (green > 62) & (green < 205) & (blue < 96) & (red - blue > 110)
        spots, _ = nd.label(nd.binary_opening(orange, iterations=2))
        mid = spots[size // 4 : -size // 4, size // 4 : -size // 4]
        mine = spots == np.argmax(np.bincount(mid[mid > 0]))
        mine = nd.binary_fill_holes(nd.binary_closing(np.pad(mine, 20), iterations=9))[20:-20, 20:-20]
        # Its line of ink is drawn anew, where the painting has the glow of the magenta.
        out = nd.gaussian_filter(nd.distance_transform_edt(~mine) - nd.distance_transform_edt(mine), 1.6)
        ink = np.clip((out + 3) / 2.5, 0, 1)[..., None]
        _, (iy, ix) = nd.distance_transform_edt(out > -5, return_indices=True)
        c = im[iy, ix] * (1 - ink) + np.array([92, 40, 22]) * ink
        row.paste(Image.fromarray(np.dstack([c, np.clip((5 - out) / 2, 0, 1) * 255]).astype("uint8"), "RGBA"), (i * size, 0))
    return row


def bird(painting, box):
    """The condor of the painting by itself, and the sky behind it closed again, so that in the game it can fly."""
    im = np.asarray(painting.crop(box)).astype(float)
    dark = nd.gaussian_filter(im.mean(axis=2), 0.7) < 158
    spots, many = nd.label(nd.binary_dilation(dark, iterations=2))
    mine = spots == 1 + np.argmax(nd.sum(dark, spots, range(1, many + 1)))
    mine = nd.binary_fill_holes(nd.binary_closing(np.pad(mine, 20), iterations=2))[20:-20, 20:-20]
    solid = nd.binary_erosion(mine, iterations=2)
    hole = nd.binary_dilation(mine, iterations=7)
    # What is missing is taken from around it, from near first and then from farther away, with the grain of the paper.
    sky, known = im.copy(), ~hole
    for far in (6, 14, 30, 60, 120):
        weight = nd.gaussian_filter(known.astype(float), far)
        smooth = np.dstack([nd.gaussian_filter(im[..., k] * known, far) for k in range(3)]) / np.maximum(weight, 1e-6)[..., None]
        new = hole & (weight > 0.12)
        sky[new] = smooth[new]
        hole = hole & ~new
    gone = nd.gaussian_filter(nd.binary_dilation(mine, iterations=7).astype(float), 3)[..., None]
    soft = np.dstack([nd.gaussian_filter(sky[..., k], 16) for k in range(3)])
    grain = (im - np.dstack([nd.gaussian_filter(im[..., k], 5) for k in range(3)]))[:110, :110].clip(-7, 7)
    grain = np.tile(np.hstack([grain, grain[:, ::-1]]), (1 + len(im) // 110, 1 + im.shape[1] // 220, 1))[: len(im), : im.shape[1]]
    sky = im * (1 - gone) + (soft + grain) * gone
    whole = painting.copy()
    whole.paste(Image.fromarray(sky.clip(0, 255).astype("uint8")), box[:2])
    # Its edge keeps the line of ink, and nothing of the sky around it.
    out = nd.distance_transform_edt(~solid) - nd.distance_transform_edt(solid)
    _, (iy, ix) = nd.distance_transform_edt(out > -2, return_indices=True)
    alpha = np.clip(0.5 - nd.gaussian_filter(out, 0.6), 0, 1) * 255
    return whole, Image.fromarray(np.dstack([im[iy, ix], alpha]).clip(0, 255).astype("uint8"), "RGBA")


if NAME == "mexico":
    keep("petals", petals(Image.open(NEAR)), 62)
if NAME == "canyon":
    rock, tops_ = wall()
    print("layers are so high", tops_, "with", ROOM, "above and below each")
    keep("wall", rock, 58)
if FLOOR:
    keep("floor", Image.open(FLOOR).convert("RGB"), 50)
elif NAME == "mexico":
    keep("floor", stones(), 50)
far = Image.open(FAR).convert("RGB")
if NAME == "canyon":
    far, _ = bird(far, (700, 210, 1250, 680))
top, low = (round(far.height * k) for k in STOP["sky"])
far = far.crop((0, top, far.width, low))
keep("far-tall", far.resize((1400, round(1400 * far.height / far.width)), Image.LANCZOS), 52)
wide = Image.open(WIDE).convert("RGB")
if NAME == "canyon":
    wide, condor = bird(wide, (1440, 70, 1930, 450))
    keep("condor", condor, 62)
keep("far-wide", wide.resize((2200, round(2200 * wide.height / wide.width)), Image.LANCZOS), 50)
near = cut(Image.open(NEAR), loose=True)
for name in ("left", "right"):
    left, right = STOP[name]
    part = near[:, left:right].copy()
    # Its own ground ends in a ragged edge: there it goes over softly into that of the game.
    below = part[STOP["ground"] :]
    solid = below[..., 3] > 128
    inside = nd.distance_transform_edt(np.pad(solid, ((0, 60), (0, 0)), mode="edge"))[: len(below)]
    fade = np.clip(inside / 46, 0, 1)
    rows = np.clip((np.arange(len(below)) - 40) / 60, 0, 1)[:, None]
    below[..., 3] *= fade * rows + (1 - rows)
    # And where the painting itself ends: below, and at the left.
    below[..., 3] *= np.clip((len(below) - 1 - np.arange(len(below))) / 110, 0, 1)[:, None]
    if name == "left":
        side = np.clip(np.arange(below.shape[1]) / 90, 0, 1)[None]
        below[..., 3] *= side * rows + (1 - rows)
    # A last glow of the magenta on the stones, which have nothing pink themselves.
    r, g, b = (below[..., i] for i in range(3))
    glow = (r > g * 1.03) & (b > g * 0.97)
    below[..., 1] = np.where(glow, np.maximum(g, r * 0.8), g)
    below[..., 2] = np.where(glow, below[..., 1] * 0.84, b)
    x, y, r, d = box_of(part)
    keep(name, picture(part[y:d, x:r], min(r - x, 1138)), 58)
who = cut(Image.open(WHO), STOP["box"])
x, y, r, d = box_of(who)
who = Image.fromarray(who[y:d, x:r].clip(0, 255).astype("uint8"), "RGBA")
# So many pixels are enough for the size in which one sees them.
if who.height > 1200:
    who = who.resize((round(who.width * 1200 / who.height), 1200), Image.LANCZOS)
keep("who", who, 64)
