"""The paint of the hammer. It isn't on the painted sheets: it goes all around, so its steel, wood and bronze are painted
here in the same way (flat tones, soft brush strokes, dark ink on the edges) and laid on empty spots of the sheet."""
import math

import numpy as np
from scipy.ndimage import gaussian_filter

from shapes import greek, normals, part, rgb

TAU = 2 * math.pi
INK = np.array([34, 24, 34.0])
# On the packed sheet of the shop, in pixels from its upper left corner: left, top, width, height
SPOTS = {"side": (692, 392, 176, 270), "face": (1050, 312, 88, 88), "wood": (1050, 222, 216, 80), "bronze": (1150, 312, 100, 60)}
KIND = {k: rgb(getattr(greek, v)) for k, v in (("steel", "STEEL"), ("wood", "WOOD"), ("bronze", "BRONZE"))}
FACE, HIGH, X = (greek.HAMMER[k] for k in ("face", "high", "at"))
WOOD = (-0.17, 0.21)


def noise(h, w, y, x, seed):
    """Soft brush strokes: from about -1 to 1, stretched by y and x."""
    v = gaussian_filter(np.random.default_rng(seed).standard_normal((h, w)), (y, x), mode="wrap")
    return v / max(1e-6, np.abs(v).max())


def mix(a, b, k):
    return a + (np.asarray(b, float) - a) * np.clip(k, 0, 1)[..., None]


def steel(a):
    """The light in the cave is violet, and would make steel look like lilac: it is painted against it, so that one sees a
    cool grey. Ink stays ink."""
    much = np.clip((a.mean(2, keepdims=True) - 34) / 36, 0, 1)
    return a * (1 + much * (np.array([0.82, 1.0, 0.8]) * 1.22 - 1))


def side():
    """Of the head: around it from the top down, and along it from face to face."""
    _, _, w, h = SPOTS["side"]
    y, x = np.mgrid[0:h, 0:w] + 0.5
    along = (x / w - 0.5) * 2 * FACE
    lane = y / h * 8
    k, u = lane.astype(int) % 8, lane % 1
    a = np.zeros((h, w, 3)) + [92, 96, 108]
    a *= (1 + 0.13 * np.array([0.6, -0.5, 0.9, -0.2, 0.3, -0.8, 0.7, -0.4]))[k][..., None]
    a *= (1 + 0.16 * noise(h, w, 3, 16, 1) + 0.09 * noise(h, w, 1.2, 5, 2))[..., None]
    # A light that glides over each side, and scratches of work.
    glide = np.exp(-(((along + 0.09 - 0.05 * u) % 0.165 - 0.07) / 0.016) ** 2)
    a = mix(a, [150, 158, 176], 0.55 * glide * (u > 0.12) * (u < 0.86))
    a = mix(a, [52, 52, 64], (noise(h, w, 0.7, 9, 3) > 0.52) * 0.5)
    # The rims are worn bright, and between the parts there is ink.
    rim = FACE - np.abs(along)
    a = mix(a, [146, 152, 168], (rim < 0.021) * 0.75)
    edge = np.minimum(u, 1 - u) * h / 8
    a = mix(a, [158, 166, 184], np.exp(-((u * h / 8 - 3.2) / 1.0) ** 2) * 0.7)
    a = mix(a, INK, 1 - np.clip(edge - 0.9, 0, 1))
    for at in (FACE - 0.021, 0.0905, 0.0595):
        a = mix(a, INK, np.exp(-((np.abs(along) - at) / 0.0022) ** 2) * 0.95)
    return steel(a).clip(0, 250)


def face():
    """What strikes: worn bright in its middle, with small dents."""
    _, _, w, h = SPOTS["face"]
    y, x = np.mgrid[0:h, 0:w] + 0.5
    p, q = (x / w - 0.5) * 2.1, (y / h - 0.5) * 2.1
    r = np.max([p * math.cos(TAU * i / 8) + q * math.sin(TAU * i / 8) for i in range(8)], 0)
    a = np.zeros((h, w, 3)) + [104, 109, 122]
    a *= (1 + 0.18 * noise(h, w, 4, 7, 5))[..., None]
    a = mix(a, [148, 155, 172], np.exp(-((r / 0.62) ** 2)) * (0.6 + 0.4 * noise(h, w, 3, 3, 6)))
    a = mix(a, [66, 68, 82], (noise(h, w, 1.8, 1.8, 7) > 0.5) * 0.55)
    return steel(mix(a, INK, np.clip((r - 0.86) / 0.05, 0, 1))).clip(0, 250)


def wood():
    """Ash along the handle: long grain that bends around a knot, lit warm, with dark lines."""
    _, _, w, h = SPOTS["wood"]
    y, x = np.mgrid[0:h, 0:w] + 0.5
    v = y / h
    a = np.zeros((h, w, 3)) + [147, 97, 58]
    a *= (1 + 0.2 * noise(h, w, 2.2, 30, 11) + 0.08 * noise(h, w, 1, 6, 12))[..., None]
    bend = 0.05 * noise(h, w, 9, 34, 13)
    for cx, cy in ((0.4, 0.3), (0.83, 0.74)):
        d = ((x / w - cx) / 0.075) ** 2 + ((v - cy) / 0.09) ** 2
        bend += 0.05 * np.sign(v - cy) * np.exp(-d)
        a = mix(a, [84, 48, 30], np.exp(-d * 3.2) * 0.8)
    ring = np.sin((v + bend) * TAU * 7)
    a = mix(a, [150, 112, 74], np.clip(-ring, 0, 1) ** 3 * 0.5)
    a = mix(a, [70, 38, 26], np.clip((ring - 0.9) / 0.08, 0, 1) * (0.35 + 0.65 * (noise(h, w, 1, 22, 14) > -0.1)))
    # Two lines cut around it, over and under the hands, and it is darker where hands held it for years.
    at = WOOD[0] + x / w * (WOOD[1] - WOOD[0])
    a *= (1 - 0.16 * np.exp(-(((at - 0.015) / 0.09) ** 4)))[..., None]
    for c in (0.147, 0.158, -0.142, -0.15):
        a = mix(a, INK, np.exp(-((at - c) / 0.0019) ** 2) * 0.8)
    return a


def bronze():
    _, _, w, h = SPOTS["bronze"]
    y, x = np.mgrid[0:h, 0:w] + 0.5
    a = np.zeros((h, w, 3)) + [176, 112, 52]
    a *= (1 + 0.16 * noise(h, w, 4, 8, 21))[..., None]
    a = mix(a, [236, 178, 98], np.exp(-((y / h - 0.42) / 0.1) ** 2) * 0.85)
    return mix(a, INK, np.clip(1.6 - np.minimum(y, h - y) / 2.4, 0, 1))


def paint(sheet):
    """Lays all of it on the packed sheet, and a little beyond, so that nothing else shines through from afar."""
    for name, make in (("side", side), ("face", face), ("wood", wood), ("bronze", bronze)):
        x, y, w, h = SPOTS[name]
        around = "wrap" if name in ("side", "wood") else "edge"
        # A side that begins half an edge before the seam is painted there once more.
        beyond = 20 if name == "side" else 6
        a = np.pad(np.pad(make(), ((beyond, beyond), (0, 0), (0, 0)), around), ((0, 0), (6, 6), (0, 0)), "edge")
        sheet[y - beyond : y + h + beyond, x - 6 : x + w + 6] = a


def dress(size):
    """Where on the sheet each triangle of the hammer finds its paint."""
    T, C, _ = part("smith-hammer")
    n = normals(T)
    uv = np.zeros((len(T), 3, 2))
    is_ = lambda k: np.abs(C - KIND[k]).max(1) < 0.01

    def put(on, name, u, v):
        x, y, w, h = SPOTS[name]
        uv[on] = np.stack([(x + u * w) / size[0], 1 - (y + v * h) / size[1]], -1)

    def turn(p, q):
        """How far around, from 0 to 1, with no triangle that goes back over the seam."""
        a = np.arctan2(q, p) / TAU
        mid = np.arctan2(q.mean(1), p.mean(1)) / TAU
        return (a - mid[:, None] + 0.5) % 1 - 0.5 + (mid % 1)[:, None]

    up = T[..., 1] - HIGH
    head = np.abs(T[..., 0] - X).max(1) < 0.11
    flat = np.abs(n[:, 2]) > 0.98
    on = is_("steel") & ~flat
    put(on, "side", (T[on][..., 2] / FACE + 1) / 2, turn(T[on][..., 0] - X, up[on]) - 0.5 / 8)
    on = is_("steel") & flat
    put(on, "face", 0.5 + (T[on][..., 0] - X) / 0.16, 0.5 + up[on] / 0.16)
    on = is_("wood")
    put(on, "wood", (T[on][..., 0] - WOOD[0]) / (WOOD[1] - WOOD[0]), turn(T[on][..., 2], up[on]))
    on = is_("bronze") & head
    z = T[on][..., 2]
    put(on, "bronze", turn(T[on][..., 0] - X, up[on]) % 1.0001, 0.5 + (z - np.sign(z) * 0.075) / 0.03)
    on = is_("bronze") & ~head
    x = T[on][..., 0]
    put(on, "bronze", turn(T[on][..., 2], up[on]) % 1.0001, np.where(x > 0, (x - 0.16) / 0.07, (x + 0.2) / 0.044).clip(0, 1))
    return uv
