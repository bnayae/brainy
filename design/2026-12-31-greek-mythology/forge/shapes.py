"""The parts of the forge as triangles, ready to be looked at, painted and packed."""
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE + "/plain", HERE + "/../../../packages/world/model"]
import greek  # noqa: E402
import kit  # noqa: E402
from embreex import rtcore_scene as rtcs  # noqa: E402
from embreex.mesh_construction import TriangleMesh  # noqa: E402

rgb = lambda h: np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)])


def split(tri, most):
    """Cuts long triangles in two until none has a side over `most`."""
    out = []
    todo = [np.array(t) for t in tri]
    while todo:
        t = todo.pop()
        d = [np.linalg.norm(t[(i + 1) % 3] - t[i]) for i in range(3)]
        k = int(np.argmax(d))
        if d[k] <= most:
            out.append(t)
            continue
        a, b, c = t[k], t[(k + 1) % 3], t[(k + 2) % 3]
        m = (a + b) / 2
        todo += [np.array([a, m, c]), np.array([m, b, c])]
    return out


FINE = {"greek-beam": 1.6, "work-bench": 0.7, "casting-channel": 0.6, "casting-mould": 0.5, "talos-seat": 1.6, "forge-furnace": 0.9}
_parts = {}


def part(name):
    """Triangles (n, 3, 3), their colours, and which face each came from. x right, y up, z towards us."""
    if name not in _parts:
        b = kit.Build(name)
        greek.PARTS[name][0](b)
        T, C, W = [], [], []
        for k, ((mat, colour), _, p) in enumerate(b.faces):
            p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
            fan = [[p[0], p[i], p[i + 1]] for i in range(1, len(p) - 1)]
            for t in split(fan, FINE.get(name, 99)):
                if np.linalg.norm(np.cross(t[1] - t[0], t[2] - t[0])) < 1e-8:
                    continue
                T.append(t)
                C.append(rgb(colour))
                W.append(k)
        _parts[name] = np.array(T), np.array(C), np.array(W)
    return _parts[name]


def turned(p, t):
    c, s = math.cos(t), math.sin(t)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    return np.stack([x * c + z * s, y, z * c - x * s], -1)


def put(name, spot):
    T, C, _ = part(name)
    x, y, z, t = spot[:4]
    return turned(T, t) + np.array([x, y, z]), C


def normals(T):
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


class Rays:
    def __init__(s, T):
        s.scene = rtcs.EmbreeScene()
        s.mesh = TriangleMesh(s.scene, T.astype(np.float32))

    def hit(s, o, d):
        """Which triangle each ray meets first, and how far away. -1 is none."""
        r = s.scene.run(o.astype(np.float32), d.astype(np.float32), output=1)
        return r["primID"].astype(int), r["tfar"]

    def free(s, o, d, far=1e9):
        i, t = s.hit(o, d)
        return (i < 0) | (t > far)


def around(n, count, seed=0):
    """Directions over a surface, more of them straight up from it."""
    r = np.random.default_rng(seed)
    v = r.normal(size=(len(n), count, 3))
    v /= np.linalg.norm(v, axis=2, keepdims=True)
    v = v + n[:, None, :]
    return v / np.maximum(np.linalg.norm(v, axis=2, keepdims=True), 1e-9)


def open_sky(rays, p, n, count=48, far=6.0):
    """How much of its surroundings a point sees, from 0 to 1."""
    d = around(n, count).reshape(-1, 3)
    o = np.repeat(p + n * 0.02, count, 0)
    i, t = rays.hit(o, d)
    near = np.where(i < 0, 1.0, np.clip(t / far, 0, 1) ** 0.6)
    return near.reshape(-1, count).mean(1)
