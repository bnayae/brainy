"""python look.py OUT [layout|SHEET ...]   Pictures of the forge without any paint: from the eye of the drawing, and each sheet that is painted."""
import math
import sys

import numpy as np
from PIL import Image
from place import EYE, LIVE, SHEETS, SPOTS
from shapes import Rays, normals, open_sky, part, put, turned

GREY = 0.85


def shade(T, C, ids, hit, w, h, light, rays, ground, depth):
    n = normals(T)
    k = np.clip(np.abs(n[ids]) @ np.abs(light) * 0.2 + np.maximum(0, n[ids] @ light) * 0.5 + 0.42, 0, 1.1)
    c = np.full((w * h, 3), ground)
    c[hit] = C[ids[hit]] * k[hit, None]
    # A thin line wherever one thing ends in front of another, or a face turns.
    d = np.where(hit, depth, 1e3).reshape(h, w)
    m = np.where(hit[:, None], n[ids], 0).reshape(h, w, 3)
    e = np.zeros((h, w))
    for ax in (0, 1):
        dd = np.abs(np.diff(d, axis=ax)) > 0.10 + 0.012 * np.minimum(d, 60).take(range(d.shape[ax] - 1), ax)
        nn = (np.diff(m, axis=ax) ** 2).sum(2) > 0.55
        q = np.pad((dd | nn).astype(float), [(1, 0), (0, 0)] if ax == 0 else [(0, 0), (1, 0)])
        e = np.maximum(e, q)
    return c.reshape(h, w, 3) * (1 - 0.7 * e[..., None])


def small(im, w, h):
    return Image.fromarray((np.clip(im, 0, 1) * 255).astype("uint8")).resize((w, h), Image.LANCZOS)


def view(item):
    """How a part lies on its sheet: from its own place to right, up, and towards the painter."""
    name, x, y, t, top, k = item
    if t == "roof":  # seen from the ground, with the far end of the cave on the left
        return np.array([[0, 0, 1.0], [-1.0, 0, 0], [0, -1.0, 0]]) * k, (x, y)
    c, s = math.cos(t), math.sin(t)
    m = np.array([[c, 0, s], [0, 1.0, 0], [-s, 0, c]])
    if top:
        m = np.array([[1.0, 0, 0], [0, 0, -1.0], [0, 1.0, 0]]) @ m
    return m * k, (x, y)


def on_sheet(item, p):
    m, (x, y) = view(item)
    q = p @ m.T
    return q + np.array([x, y, 0])


def sheet(name, q=2):
    wide, (w, h), items = SHEETS[name]
    high = wide * h / w
    T, C, who = [], [], []
    for i, it in enumerate(items):
        t, c, _ = part(it[0])
        T.append(on_sheet(it, t))
        C.append(c)
        who += [i] * len(t)
    T, C = np.concatenate(T), np.concatenate(C)
    rays = Rays(T)
    W, H = w * q, h * q
    x, y = np.meshgrid((np.arange(W) + 0.5) / W * wide - wide / 2, high - (np.arange(H) + 0.5) / H * high)
    o = np.stack([x.ravel(), y.ravel(), np.full(W * H, 60.0)], 1)
    ids, t = rays.hit(o, np.tile([0, 0, -1.0], (W * H, 1)))
    hit = ids >= 0
    return small(shade(T, C, np.maximum(ids, 0), hit, W, H, np.array([-0.35, 0.5, 0.79]), rays, GREY, t), w, h)


def everything(live=True):
    T, C = [], []
    for n, spots in SPOTS.items():
        for s in spots:
            t, c = put(n, s)
            T.append(t)
            C.append(c)
    if live:
        for n, s in LIVE.items():
            if s and "frame" not in n:
                t, c = put(n, s)
                T.append(t)
                C.append(c)
    return np.concatenate(T), np.concatenate(C)


def layout(w=1600, h=900, q=2, eye=EYE):
    T, C = everything()
    g = np.array([[[-40, 0, -40], [-40, 0, 40], [40, 0, 40]], [[-40, 0, -40], [40, 0, 40], [40, 0, -40]]], float)
    T, C = np.concatenate([T, g]), np.concatenate([C, [[0.42, 0.38, 0.40]] * 2])
    rays = Rays(T)
    W, H = w * q, h * q
    f = 1 / math.tan(math.radians(eye["fov"]) / 2)
    x, y = np.meshgrid(((np.arange(W) + 0.5) / W * 2 - 1) * W / H / f, (1 - (np.arange(H) + 0.5) / H * 2) / f)
    d = np.stack([x.ravel(), y.ravel(), -np.ones(W * H)], 1)
    a, b = eye["pitch"], eye["yaw"]
    d = np.stack([d[:, 0], d[:, 1] * math.cos(a) - d[:, 2] * math.sin(a), d[:, 1] * math.sin(a) + d[:, 2] * math.cos(a)], 1)
    d = np.stack([d[:, 0] * math.cos(b) + d[:, 2] * math.sin(b), d[:, 1], d[:, 2] * math.cos(b) - d[:, 0] * math.sin(b)], 1)
    o = np.tile(eye["at"], (W * H, 1)).astype(float)
    ids, t = rays.hit(o, d)
    return small(shade(T, C, np.maximum(ids, 0), ids >= 0, W, H, np.array([-0.3, 0.6, 0.74]), rays, np.array([0.55, 0.45, 0.65]), t), w, h)


if __name__ == "__main__":
    out, *names = sys.argv[1:]
    for n in names or ["layout", *SHEETS]:
        (layout() if n == "layout" else sheet(n)).save(f"{out}/{n}.png")
        print(n)
