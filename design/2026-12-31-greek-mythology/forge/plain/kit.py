"""The words of the building kit (design/2026-12-29-first-screens/city/kit.py) in plain numbers, without Blender.

A shared part that uses only these words is read here as points and faces, each with its colour and its group.
"""
import math

import numpy as np


class Vector:
    def __init__(s, v=(0, 0, 0)):
        s.v = np.array([float(a) for a in v])

    x = property(lambda s: s.v[0], lambda s, a: s.v.__setitem__(0, a))
    y = property(lambda s: s.v[1], lambda s, a: s.v.__setitem__(1, a))
    z = property(lambda s: s.v[2], lambda s, a: s.v.__setitem__(2, a))
    length = property(lambda s: float(np.linalg.norm(s.v)))
    __iter__ = lambda s: iter(s.v)
    __len__ = lambda s: 3
    __getitem__ = lambda s, i: s.v[i]
    __add__ = lambda s, o: Vector(s.v + np.array(list(o)))
    __radd__ = __add__
    __sub__ = lambda s, o: Vector(s.v - np.array(list(o)))
    __mul__ = lambda s, k: Vector(s.v * k)
    __rmul__ = __mul__
    __truediv__ = lambda s, k: Vector(s.v / k)
    __neg__ = lambda s: Vector(-s.v)
    dot = lambda s, o: float(s.v @ o.v)
    cross = lambda s, o: Vector(np.cross(s.v, o.v))
    normalized = lambda s: Vector(s.v / (np.linalg.norm(s.v) or 1))
    lerp = lambda s, o, t: Vector(s.v + (o.v - s.v) * t)
    copy = lambda s: Vector(s.v)

    def normalize(s):
        s.v = s.v / (np.linalg.norm(s.v) or 1)


def turn(axis, a):
    c, s = math.cos(a), math.sin(a)
    m = np.eye(4)
    i, j = {"X": (1, 2), "Y": (2, 0), "Z": (0, 1)}[axis]
    m[i, i] = m[j, j] = c
    m[i, j], m[j, i] = -s, s
    return m


def move(x, y, z):
    m = np.eye(4)
    m[:3, 3] = x, y, z
    return m


_material = lambda name: lambda colour="#999999", *a, **k: (name, colour)
concrete, plain, wood, metal, steel, tiles, brick, plaster, paint = map(_material, "concrete plain wood metal steel tiles brick plaster paint".split())


class Build:
    def __init__(s, name="b"):
        s.name, s.M, s.st, s.k, s.faces = name, np.eye(4), [], 0, []

    def push(s, x=0, y=0, z=0, rz=0, rx=0, ry=0, sc=1):
        s.st.append(s.M)
        s.M = s.M @ move(x, y, z) @ turn("Z", rz) @ turn("Y", ry) @ turn("X", rx) @ np.diag([sc, sc, sc, 1])
        return s

    def pop(s):
        s.M = s.st.pop()

    __enter__ = lambda s: s
    __exit__ = lambda s, *a: s.pop()

    def face(s, mat, pts, m=None, uv=None, win=None, group="b"):
        p = np.array([list(q) for q in pts])
        s.faces.append((mat, group, p @ s.M[:3, :3].T + s.M[:3, 3]))

    def box(s, mat, c, size, r=(0, 0, 0), group="b", off=(0, 0), skip=""):
        s.k = (s.k + 1) % 11
        e = s.k * 0.0005
        a, b, h = (q / 2 + e for q in size)
        R = move(*c) @ turn("Z", r[2]) @ turn("Y", r[1]) @ turn("X", r[0])
        P = lambda i, j, k: (R @ [i * a, j * b, k * h, 1])[:3]
        sides = dict(
            f=[(-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)],
            k=[(1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1)],
            r=[(1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)],
            l=[(-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1)],
            t=[(-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)],
            b=[(-1, 1, -1), (1, 1, -1), (1, -1, -1), (-1, -1, -1)],
        )
        for name, q in sides.items():
            if name not in skip:
                s.face(mat, [P(*p) for p in q], group=group)

    def slab(s, mat, pts, z0, z1, group="b"):
        s.face(mat, [(x, y, z1) for x, y in pts], group=group)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
            s.face(mat, [(x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1)], group=group)
