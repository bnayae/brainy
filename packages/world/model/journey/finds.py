"""python3 finds.py OUT : what one sees through the lens in the canyon, painted here: in the floor of the sea a shell, in the
dune the tracks of a scorpion, in the mud a leaf. And what the three rocks themselves are made of, side by side."""
import sys
from pathlib import Path

import numpy as np
import scipy.ndimage as nd
from PIL import Image, ImageDraw

W, H = 1180, 720
yy, xx = np.mgrid[0:H, 0:W].astype(float)
INK = np.array([58, 34, 34.0])


def noise(sx, sy, k, shape=(H, W)):
    z = nd.gaussian_filter(np.random.default_rng(k).normal(size=shape), (sy, sx), mode="reflect")
    return z / z.std()


def strokes(c, k, much=1.0, sx=60, sy=8):
    a, b = noise(sx, sy, k), noise(sx * 0.5, sy * 0.28, k + 1)
    step = np.where(a > 0.7, 11.0, np.where(a < -0.75, -13.0, 0)) + np.where(b > 1.8, 14.0, np.where(b < -1.8, -18.0, 0))
    return c + nd.gaussian_filter(step, 0.7)[..., None] * np.array([1, 0.92, 0.8]) * much


def over(c, color, a):
    return c * (1 - a[..., None]) + np.asarray(color, float) * a[..., None]


def ink(c, far, thick=3.4, strong=0.9):
    wob = thick * (1 + 0.35 * noise(40, 40, 7))
    return over(c, INK, np.clip(1 - (abs(far) - wob / 2) / 1.2, 0, 1) * strong)


def relief(c, h, much):
    """Light from the upper left on what stands out (or lies deeper, below nought)."""
    gy, gx = np.gradient(nd.gaussian_filter(h, 1.2))
    d = np.clip((gx + gy * 1.15) * much, -1, 1)
    return c + (np.clip(d, 0, 1) * 62)[..., None] * np.array([1, 0.97, 0.88]) - (np.clip(-d, 0, 1) * 84)[..., None] * np.array([0.82, 0.95, 1])


def mask(draw, k=3):
    im = Image.new("L", (W * k, H * k))
    draw(ImageDraw.Draw(im), k)
    return np.asarray(im.resize((W, H), Image.LANCZOS)).astype(float) / 255


def far_of(m):
    return nd.distance_transform_edt(m < 0.5) - nd.distance_transform_edt(m >= 0.5)


def lime(k=1):
    """Lime out of a sea: full of small broken pieces of shells."""
    c = strokes(np.ones((H, W, 1)) * np.array([226, 207, 172.0]), k)
    r = np.random.default_rng(k)
    h = np.zeros((H, W))
    edge = np.full((H, W), 99.0)
    for _ in range(64):
        x, y, s, t = r.uniform(0, W), r.uniform(0, H), r.uniform(9, 24), r.uniform(0, 6.3)
        u, v = (xx - x) * np.cos(t) + (yy - y) * np.sin(t), (yy - y) * np.cos(t) - (xx - x) * np.sin(t)
        if r.random() < 0.35:
            d = abs(np.hypot(u, v) - s * 0.62) - s * 0.24  # a disc of a sea lily, with its hole
        else:
            d = np.maximum(np.hypot(u, v * 2.1) - s, -(np.hypot(u, v * 2.1 - s * 0.8) - s * 0.94))  # a splinter
        h = np.maximum(h, np.clip(-d, 0, 5))
        edge = np.minimum(edge, abs(d))
    c = relief(c, h, 0.55)
    return ink(c, edge, 1.7, 0.55)


def sand(k=11):
    """Sand that the wind laid down: round grains, in bands that lie slanting."""
    c = strokes(np.ones((H, W, 1)) * np.array([236, 178, 108.0]), k, 0.9)
    slant = yy + xx * 0.34 + 20 * np.sin(xx / 210)
    c = np.where(((slant // 62) % 3 == 1)[..., None], c - np.array([16, 20, 22]), c + 4)
    c = ink(c, (slant % 62) - 31, 1.8, 0.5)
    r = np.random.default_rng(k)
    im = Image.new("RGBA", (W * 2, H * 2))
    d = ImageDraw.Draw(im)
    for _ in range(2600):
        x, y, s = r.uniform(0, W * 2), r.uniform(0, H * 2), r.uniform(3.4, 7.5)
        tone = [(255, 222, 164), (206, 138, 76), (248, 204, 140), (184, 116, 70)][r.integers(4)]
        d.ellipse((x - s, y - s, x + s, y + s), fill=tone + (255,), outline=(122, 72, 48, 255), width=1)
    g = np.asarray(im.convert("RGBa").resize((W, H), Image.LANCZOS)).astype(float)
    return c * (1 - 0.72 * g[..., 3:] / 255) + g[..., :3] * 0.72


def mud(k=21):
    """Mud of a river: smooth, and in thin leaves."""
    c = strokes(np.ones((H, W, 1)) * np.array([190, 92, 66.0]), k, 1.2, 90, 9)
    slow = noise(150, 30, k + 2)
    for i in range(12):
        y0 = (i + 0.4) * H / 12 + slow * 12 + noise(40, 8, k + 4 + i) * 3
        on = np.clip(noise(110, 20, k + 30 + i) + 0.35, 0, 1)
        c = c + (np.clip(1 - abs(yy - y0 - 6) / 5, 0, 1) * on * 20)[..., None]
        c = over(c, INK, np.clip(1 - (abs(yy - y0) - 0.9) / 1.2, 0, 1) * on * 0.7)
    return c


def shell():
    c = lime()
    x0, y0, size = 590, 380, 268
    u, v = (xx - x0) / size, (yy - y0) / size
    u, v = u * 0.985 + v * 0.17, v * 0.985 - u * 0.17
    t = np.arctan2(u, -(v - 0.72))
    far = np.hypot(u, v - 0.72)
    rim = 1.36 - 0.12 * (t / 0.9) ** 2 + 0.03 * np.cos(t * 26)
    d = np.maximum(far - rim, (abs(t) - 0.92) * far) * size
    body = d < 0
    dome = np.clip(-d, 0, 90) ** 0.5 * 9
    ribs = np.cos(t * 26) * 6.5 * np.clip(far * 1.3, 0, 1)
    rings = np.where((far * 9.5 + 0.1 * np.cos(t * 26)) % 1 < 0.12, -6.0, 0)
    h = np.where(body, dome + ribs + nd.gaussian_filter(rings, 1.5), 0)
    c = np.where(body[..., None], strokes(np.ones((H, W, 1)) * np.array([240, 222, 190.0]), 5, 0.7), c)
    c = c - (np.clip(1 - (d - 2) / 30, 0, 1) * (d > 0) * 46)[..., None]
    c = relief(c, h, 0.26)
    valley = body * np.clip(1 - abs(((t * 26 / np.pi - 1) % 2) - 1) / 0.1 * 1.0, 0, 1)
    c = over(c, INK, valley * 0.5 * np.clip(far * 2 - 0.5, 0, 1))
    return ink(c, d, 5.6, 1)


def tracks():
    c = sand()
    m = np.zeros((H, W))

    def draw(d, k):
        for i in range(-1, 15):
            s = i / 13
            x, y = 90 + s * 1010, 590 - s * 440 + 46 * np.sin(s * 5)
            a = np.arctan2(-440 + 230 * np.cos(s * 5), 1010)
            for w in (-1, 1):
                for j, (q, z) in enumerate(((0, 62), (17, 82), (38, 96), (62, 104))):
                    lag = 26 if w > 0 else 0
                    u, v = q * 0.62 + lag - 20, w * z * 0.78
                    px, py = x + u * np.cos(a) - v * np.sin(a), y + u * np.sin(a) + v * np.cos(a)
                    b = a + w * (0.9 - j * 0.2)
                    for n in range(7):
                        f = n / 6
                        r_ = (9.4 - 6.4 * f) * k
                        gx, gy = (px + np.cos(b) * 27 * f) * k, (py + np.sin(b) * 27 * f) * k
                        d.ellipse((gx - r_, gy - r_, gx + r_, gy + r_), fill=255)

    m = mask(draw)
    d = far_of(m)
    c = np.where((d < 0)[..., None], c * np.array([0.66, 0.58, 0.56]), c)
    c = relief(c, -np.clip(6 - d, 0, 12), 0.34)
    return ink(c, d, 3.2, 0.95)


def leaf():
    c = mud()

    def draw(d, k):
        n = 30
        t = np.linspace(0, 1, n)
        px = 120 + 940 * t
        py = 560 - 400 * t + 74 * np.sin(t * 3)
        for i in range(2, n - 1):
            a = np.arctan2(py[i + 1] - py[i - 1], px[i + 1] - px[i - 1])
            long = 168 * np.sin(np.pi * (0.16 + 0.8 * t[i])) + 16
            for w in (-1, 1):
                b = a + w * 1.02
                e = np.array([np.cos(b), np.sin(b)])
                q = np.array([-e[1], e[0]])
                o = np.array([px[i], py[i]])
                pts = [o + e * long * f + q * z * 13 for f, z in ((0, 0.3), (0.3, 1), (0.66, 0.86), (1, 0), (0.66, -0.8), (0.3, -0.95), (0, -0.3))]
                d.polygon([tuple(p * k) for p in pts], fill=255)
        for i in range(n - 1):
            d.line((px[i] * k, py[i] * k, px[i + 1] * k, py[i + 1] * k), fill=255, width=round((13 - 9 * t[i]) * k))

    m = mask(draw)
    d = far_of(m)
    dark = strokes(np.ones((H, W, 1)) * np.array([84, 52, 50.0]), 44, 0.9, 30, 5)
    c = np.where((d < 0)[..., None], c * 0.28 + dark * 0.72, c)
    c = relief(c, -np.clip(3 - d, 0, 9), 0.2)
    return ink(c, d, 2.6, 0.9)


def grains():
    """The three rocks side by side, in the order in which they lie."""
    c = np.zeros((H, W, 3))
    for i, rock in enumerate((lime(3), sand(13), mud(23))):
        here = (yy >= i * H / 3 + 9 * noise(90, 20, 60 + i) * (i > 0))
        c = np.where(here[..., None], rock, c)
    for i in (1, 2):
        c = ink(c, yy - i * H / 3 - 9 * noise(90, 20, 60 + i), 7, 1)
    return c


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[2:] or ["shell", "tracks", "leaf", "grains"]:
        Image.fromarray(globals()[name]().clip(0, 255).astype("uint8")).save(out / f"{name}.avif", quality=56, speed=4)
        print(name, (out / f"{name}.avif").stat().st_size)
