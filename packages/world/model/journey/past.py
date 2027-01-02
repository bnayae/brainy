"""python3 past.py OUT : what the canyon was like when each of its layers came to be, painted here: a shallow sea, dunes,
and a river plain. Each is wide, and what matters is in its middle, because an upright screen sees only that."""
import sys
from pathlib import Path
import numpy as np
import scipy.ndimage as nd
from PIL import Image, ImageDraw

W, H = 2600, 1463
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
INK = np.array([54, 30, 38.0])


def noise(sx, sy, k):
    z = nd.gaussian_filter(np.random.default_rng(k).normal(size=(H // 2, W // 2)).astype(np.float32), (sy / 2, sx / 2), mode="reflect")
    z = np.asarray(Image.fromarray(z / z.std()).resize((W, H), Image.BICUBIC))
    return z


def over(c, color, a):
    return c * (1 - a[..., None]) + np.asarray(color, float) * a[..., None]


def strokes(c, k, much=1.0, sx=46, sy=7):
    """Broad strokes of a brush, and a few dry ones."""
    a, b = noise(sx, sy, k), noise(sx * 0.5, sy * 0.3, k + 1)
    step = np.where(a > 0.75, 12.0, np.where(a < -0.8, -14.0, 0)) + np.where(b > 1.7, 15.0, np.where(b < -1.8, -18.0, 0))
    return c + nd.gaussian_filter(step, 0.7)[..., None] * np.array([1, 0.92, 0.8]) * much


def ramp(stops):
    ys = [s[0] * H for s in stops]
    return np.stack([np.interp(np.arange(H), ys, [s[1][i] for s in stops]) for i in range(3)], -1)[:, None] * np.ones((1, W, 1))


def ridge(base, k, big=60, small=14, far=1.0):
    """The height of a hill at each column."""
    r = np.random.default_rng(k)
    x = np.arange(W)
    line = nd.gaussian_filter1d(r.normal(size=W), 170 * far, mode="reflect")
    fine = nd.gaussian_filter1d(r.normal(size=W), 22 * far, mode="reflect")
    return base * H + big * line / line.std() + small * 0.35 * fine / fine.std()


def land(c, line, color, k, ink=3.2, fade=0.0, much=1.0, low=None):
    """A piece of land under a line: its light, its strokes and its edge of ink."""
    deep = yy - line[None]
    body = np.ones((H, W, 1)) * np.asarray(color, float)
    if low is not None:
        t = np.clip(deep / (H * 0.3), 0, 1)[..., None]
        body = body * (1 - t) + np.asarray(low, float) * t
    body = strokes(body, k, much)
    body = body + (np.clip(1 - deep / 16, 0, 1) * 22)[..., None]
    a = np.clip(deep + 0.5, 0, 1)
    c = c * (1 - a[..., None]) + body * a[..., None]
    wob = ink * (1 + 0.5 * noise(60, 30, k + 5))
    return over(c, INK, np.clip(1 - (abs(deep) - wob / 2) / 1.2, 0, 1) * (0.85 - fade))


class Draw:
    """Shapes with an edge of ink, drawn three times as large and made smaller."""

    def __init__(self, box):
        self.box = [int(v) for v in box]
        w, h = self.box[2] - self.box[0], self.box[3] - self.box[1]
        self.im = Image.new("RGBA", (w * 3, h * 3))
        self.d = ImageDraw.Draw(self.im)

    def _p(self, pts):
        return [((x - self.box[0]) * 3, (y - self.box[1]) * 3) for x, y in pts]

    def shape(self, pts, color, ink=2.4):
        p = self._p(pts)
        if ink:
            self.d.line(p + p[:2], fill=(54, 30, 38, 255), width=round(ink * 6), joint="curve")
            for q in p:
                r = ink * 3
                self.d.ellipse((q[0] - r, q[1] - r, q[0] + r, q[1] + r), fill=(54, 30, 38, 255))
        self.d.polygon(p, fill=tuple(int(v) for v in color) + (255,))

    def taper(self, pts, wide, color, ink=2.2):
        """A stroke that gets thinner. `wide`: at its beginning and at its end."""
        pts = np.asarray(pts, float)
        way = np.gradient(pts, axis=0)
        n = np.stack([-way[:, 1], way[:, 0]], 1) / np.maximum(np.hypot(way[:, 0], way[:, 1]), 1e-6)[:, None]
        half = np.linspace(wide[0], wide[1], len(pts))[:, None] / 2
        self.shape([*map(tuple, pts + n * half), *map(tuple, (pts - n * half)[::-1])], color, ink)

    def onto(self, c, light=True):
        w, h = self.im.width // 3, self.im.height // 3
        a = np.asarray(self.im.convert("RGBa").resize((w, h), Image.LANCZOS)).astype(float)
        x, y = self.box[:2]
        x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
        part = a[y0 - y : y1 - y, x0 - x : x1 - x]
        k = part[..., 3:] / 255
        col = part[..., :3]
        if light:
            col = col + (noise(20, 20, 77)[y0:y1, x0:x1] * 5)[..., None] * k
        c[y0:y1, x0:x1] = c[y0:y1, x0:x1] * (1 - k) + col
        return c


def curve(x, y, high, lean, bend, n=14):
    t = np.linspace(0, 1, n)
    return np.stack([x + lean * t + bend * np.sin(t * np.pi), y - high * t], 1)


def crinoid(c, x, y, high, color, k):
    """A sea lily, which is an animal: roots that hold on to the sand, a thin stalk of small discs, and arms like feathers
    that close around its mouth like a cup. No arm hangs down, or it would look like a palm."""
    r = np.random.default_rng(k)
    lean, bend = r.uniform(-60, 60), r.uniform(-26, 26)
    s = high / 330
    d = Draw((x - 260 * s - 70, y - high - 270 * s, x + 260 * s + 70, y + 60))
    dark = np.array(color) * 0.74
    stalk = curve(x, y, high, lean, bend, 26)
    for q in (-2.4, -1.5, -0.7, 0.6, 1.4, 2.3):
        t = np.linspace(0, 1, 9)
        root = np.stack([x + q * 24 * s * t, y - 8 * s + (20 - abs(q) * 3) * s * t + 5 * s * np.sin(t * 9 + q)], 1)
        d.taper(root, (9 * s, 2.5 * s), dark)
    d.taper(stalk, (14 * s, 9 * s), color)
    for i in range(1, len(stalk) - 1):
        (a, b), w = stalk[i], (14 - 5 * i / 26) * s / 2
        d.d.line(d._p([(a - w, b), (a + w, b)]), fill=(54, 30, 38, 190), width=max(2, round(3 * s)))
    a, b = stalk[-1]
    arms = [(-1) ** i * (i // 2 + (0.5 if 0 else 0)) for i in range(1, 12)]
    for q in sorted(arms, key=lambda q: -abs(q)):
        t = np.linspace(0, 1, 12)
        out, up = q * 25 * s, (222 - abs(q) * 15) * s
        p = np.stack([a + out * np.sin(t * 1.62 + 0.1) * (1.1 - 0.12 * t + 0.16 * t**4), b - up * t ** (1 + abs(q) * 0.06)], 1)
        for j in range(2, 12):
            for w in (-1, 1):
                u, v = p[j]
                e = [(u, v), (u + w * 15 * s, v - 13 * s), (u + w * 20 * s, v - 24 * s)]
                d.d.line(d._p(e), fill=(54, 30, 38, 255), width=round(6.2 * s))
                d.d.line(d._p(e), fill=tuple(int(z) for z in (dark if w < 0 else color)) + (255,), width=round(3.2 * s))
        d.taper(p, (11 * s, 3 * s), color if q <= 0 else dark, 1.7)
    cup = [(a - 15 * s, b - 16 * s), (a - 9 * s, b + 10 * s), (a + 9 * s, b + 10 * s), (a + 15 * s, b - 16 * s)]
    d.shape(cup, dark)
    return d.onto(c)


def shell(c, x, y, size, turn, color):
    """A brachiopod that lies on the ground: a fan with ribs."""
    d = Draw((x - size - 8, y - size - 8, x + size + 8, y + size + 8))
    t = np.linspace(-1.95, 1.95, 40)
    rib = 1 + 0.035 * np.cos(t * 16)
    pts = np.stack([np.sin(t) * size * 0.95 * rib, -np.cos(t) * size * 0.72 * rib], 1)
    pts = np.vstack([pts, [[size * 0.28, size * 0.62], [0, size * 0.72], [-size * 0.28, size * 0.62]]])
    co, si = np.cos(turn), np.sin(turn)
    place = lambda p: [(x + a * co - b * si, y + a * si + b * co) for a, b in p]
    d.shape(place(pts), color, 2.2)
    for q in np.linspace(-1.6, 1.6, 9):
        d.d.line(d._p(place([(0, size * 0.6), (np.sin(q) * size * 0.86, -np.cos(q) * size * 0.62)])), fill=(96, 58, 52, 255), width=5)
    return d.onto(c)


def fern(c, x, y, size, k, color, many=9):
    """A seed fern: fronds out of one foot, each with two rows of small leaves."""
    r = np.random.default_rng(k)
    d = Draw((x - size * 1.15, y - size * 1.2, x + size * 1.15, y + 20))
    spread = np.linspace(-1.35, 1.35, many) + r.uniform(-0.06, 0.06, many)
    for i in np.argsort(-abs(spread)):
        q = spread[i]
        long = size * r.uniform(0.86, 1.05) * (1 - 0.14 * abs(q))
        t = np.linspace(0, 1, 16)
        ang = q * (0.35 + 0.95 * t)
        step = long / 15
        p = np.cumsum(np.stack([np.sin(ang) * step, -np.cos(ang) * step], 1), 0) + [x, y]
        shade = np.array(color) * r.uniform(0.74, 1.12)
        for j in range(3, 16):
            leaf = long * 0.17 * np.sin(np.pi * (0.18 + 0.78 * j / 15))
            way = np.array([np.sin(ang[j]), -np.cos(ang[j])])
            side = np.array([-way[1], way[0]])
            for w in (-1, 1):
                tip = p[j] + side * w * leaf + way * leaf * 0.55
                mid = p[j] + side * w * leaf * 0.6 + way * leaf * 0.14
                mid2 = p[j] + side * w * leaf * 0.5 + way * leaf * 0.5
                d.shape([tuple(p[j]), tuple(mid), tuple(tip), tuple(mid2)], shade * (1 if w < 0 else 0.84), 1.5)
        d.taper(p, (size * 0.03, 2), shade * 0.72, 1.3)
    return d.onto(c)


def sea():
    c = ramp([(0, (196, 240, 232)), (0.1, (120, 214, 214)), (0.42, (44, 158, 180)), (0.72, (26, 112, 146)), (1, (22, 92, 124))])
    c = strokes(c, 1, 0.55, 90, 12)
    # The light of the surface, and rays that come down from it.
    wave = np.sin(xx / 46 + 2.2 * noise(70, 16, 2)) + 0.8 * noise(60, 9, 3)
    top = np.clip(1 - yy / (H * 0.16), 0, 1)
    c = over(c, (246, 255, 244), np.clip(wave - 0.7, 0, 1) * top * 0.85)
    for x, w, a in ((420, 90, 0.2), (820, 60, 0.15), (1130, 110, 0.24), (1420, 54, 0.17), (1700, 120, 0.2), (2160, 80, 0.16)):
        off = abs(xx - x - (yy - 0) * 0.16) / (w * (0.6 + yy / H * 1.5))
        c = over(c, (214, 255, 240), np.clip(1 - off, 0, 1) ** 0.7 * a * np.clip(1.15 - yy / H, 0, 1))
    # Far away the garden of sea lilies is only a shade in the water.
    for i, x in enumerate((180, 420, 660, 980, 1210, 1390, 1640, 1900, 2170, 2420)):
        far = crinoid(c.copy(), x, H * 0.76, 190 + (i * 73) % 110, (66, 150, 168), 30 + i)
        c = c * 0.55 + far * 0.45
    c = land(c, ridge(0.735, 4, 12, 9), (72, 146, 150), 5, 2, 0.45, 0.6, (60, 122, 130))
    c = land(c, ridge(0.8, 6, 16, 12), (176, 190, 158), 7, 2.6, 0.2, 0.8, (150, 158, 130))
    c = land(c, ridge(0.86, 8, 14, 10), (222, 206, 160), 9, 3, 0, 1, (186, 164, 124))
    # They stand in groups, one higher than the other. The yellow one before us is the one that one may touch
    # (packages/world/src/journey/canyon/canyon.ts, LILY).
    plan = [(300, 1290, 360, (232, 150, 112)), (420, 1310, 230, (214, 118, 134)), (600, 1300, 280, (226, 196, 118)), (880, 1292, 330, (214, 112, 120)),
            (1010, 1312, 200, (236, 172, 120)), (1530, 1306, 300, (236, 190, 96)), (1680, 1296, 400, (224, 126, 112)), (1800, 1314, 230, (236, 172, 120)),
            (2050, 1300, 290, (214, 118, 134)), (2330, 1290, 370, (236, 172, 120))]
    for i, (x, y, high, col) in enumerate(plan):
        c = crinoid(c, x, y, high, col, 50 + i)
    r = np.random.default_rng(3)
    for i in range(26):
        x = (i + r.uniform(0.15, 0.85)) * W / 26
        c = shell(c, x, r.uniform(0.925, 0.985) * H, r.uniform(24, 46), r.uniform(-0.9, 0.9), [(240, 226, 196), (232, 196, 160), (214, 176, 150)][i % 3])
    return c


def dunes():
    c = ramp([(0, (110, 176, 214)), (0.28, (196, 220, 214)), (0.5, (250, 232, 190)), (1, (250, 226, 176))])
    c = strokes(c, 101, 0.5, 120, 10)
    sun = np.hypot(xx - 1560, yy - 300)
    c = over(c, (255, 250, 222), np.clip(1 - sun / 300, 0, 1) ** 2 * 0.6)
    c = over(c, (255, 252, 232), np.clip((64 - sun) / 1.5, 0, 1))
    rows = [(0.5, 111, 44, (236, 200, 150), (222, 178, 128)), (0.57, 122, 62, (236, 184, 120), (214, 150, 96)), (0.67, 133, 74, (238, 178, 102), (210, 138, 78)), (0.81, 144, 66, (244, 190, 112), (216, 146, 82))]
    for i, (base, k, big, col, low) in enumerate(rows):
        line = ridge(base, k, big, 0, 1.5 - i * 0.1)
        c = land(c, line, col, k + 1, 2 + i * 0.5, 0.35 - i * 0.1, 0.5 + i * 0.12, low)
        # The side of a dune that the wind doesn't reach lies in the shade, and its edge runs down from the top in a bend.
        smooth = nd.gaussian_filter1d(line, 40)
        x = np.arange(W)
        tops_ = [j for j in range(60, W - 60) if smooth[j] == smooth[j - 60 : j + 61].min()]
        lows = [0] + [j for j in range(60, W - 60) if smooth[j] == smooth[j - 60 : j + 61].max()] + [W]
        for j in tops_:
            end = min(q for q in lows if q > j)
            down = yy - line[j]
            bend = j - 6 + down * 0.5 + 34 * np.sin(down / 74) + noise(30, 20, k + 9) * 3
            a = np.clip((xx - bend) / 1.6, 0, 1) * np.clip((yy - line) / 2, 0, 1) * np.clip((end + 40 - xx) / 150, 0, 1)
            a = a * np.clip(1.2 - down / (300 + 90 * i), 0, 1)
            shade = strokes(np.ones((H, W, 1)) * np.array(low) * np.array([0.78, 0.66, 0.68]), k + 11, 0.8)
            c = c * (1 - 0.72 * a[..., None]) + shade * 0.72 * a[..., None]
        # Small waves of sand.
        rip = (yy - line) / (5 + 2.4 * i) + 2.2 * np.sin(xx / 150 + i) + 1.3 * noise(120, 26, k + 3)
        k2 = np.clip(1 - abs(((rip % 6) - 3)) / 0.35, 0, 1) * np.clip(noise(80, 20, k + 4) + 0.2, 0, 1) * np.clip((yy - line - 20) / 30, 0, 1)
        c = over(c, np.array(low) * 0.72, k2 * (0.3 + 0.1 * i))
    return c


def river():
    c = ramp([(0, (132, 184, 214)), (0.3, (222, 220, 196)), (0.5, (252, 214, 160)), (1, (240, 190, 140))])
    c = strokes(c, 201, 0.55, 120, 10)
    for i, (x, y, w) in enumerate(((500, 170, 250), (1250, 120, 300), (1900, 210, 280), (2380, 110, 200))):
        puff = np.clip(1 - np.hypot((xx - x) / w, (yy - y) / (w * 0.26)) + 0.34 * noise(46, 22, 210 + i), 0, 1)
        c = over(c, (255, 246, 226), np.clip((puff - 0.12) * 16, 0, 1) * (0.55 + 0.4 * np.clip(puff * 2, 0, 1)))
    c = land(c, ridge(0.47, 221, 22, 16), (176, 132, 128), 222, 2, 0.4, 0.5, (196, 140, 116))
    c = land(c, ridge(0.52, 223, 14, 18), (190, 110, 84), 224, 2.4, 0.2, 0.7, (176, 84, 58))
    for i, x in enumerate((90, 330, 560, 800, 1010, 1660, 1880, 2120, 2330, 2520)):
        c = fern(c, x, H * (0.575 + 0.008 * (i % 3)), 92 + (i * 37) % 46, 240 + i, (112, 138, 84), 5)
    # The river comes in bends out of the plain, and gets wide before us.
    t = np.clip((yy - H * 0.56) / (H * 0.44), 0, 1)
    mid = W * 0.5 + np.sin(t * 7.2 + 0.4) * (60 + 420 * t) * (1 - t * 0.55)
    half = 5 + 429 * t**1.55
    edge = half - abs(xx - mid) + noise(70, 9, 230) * (3 + 16 * t)
    bank = np.where(yy > H * 0.56, edge, -99)
    water = ramp([(0, (150, 196, 200)), (0.56, (186, 190, 178)), (0.74, (136, 180, 184)), (1, (84, 136, 150))])
    water = strokes(water, 231, 0.9, 110, 5)
    glint = np.clip(noise(70, 2.6, 233) - 1.15, 0, 1)
    water = over(water, (255, 250, 232), glint * 0.9)
    wet = np.clip(1 - abs(bank + 16) / (8 + 20 * t), 0, 1) * (bank < 0)
    c = over(c, (122, 54, 42), wet * 0.6)
    a = np.clip(bank, 0, 1)
    c = c * (1 - a[..., None]) + water * a[..., None]
    c = over(c, INK, np.clip(1 - (abs(bank) - (1.2 + 2.2 * t)) / 1.2, 0, 1) * 0.8 * (yy > H * 0.565))
    # Mud that dried and broke, near us.
    big = [(70, 1160, 330), (330, 1290, 380), (620, 1120, 250), (760, 1420, 300), (1860, 1400, 320), (1985, 1130, 270), (2270, 1290, 380), (2530, 1150, 320)]
    for i, (x, y, s) in enumerate(sorted(big, key=lambda b: b[1])):
        c = fern(c, x, y, s, 260 + i, [(96, 138, 72), (126, 150, 74), (82, 126, 82)][i % 3], 7)
    return c


out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
which = sys.argv[2:] or ["sea", "dunes", "river"]
for name in which:
    im = Image.fromarray(globals()[name]().clip(0, 255).astype("uint8"))
    im.save(out / f"was-{name}.avif", quality=54, speed=4)
    print(name, (out / f"was-{name}.avif").stat().st_size)
