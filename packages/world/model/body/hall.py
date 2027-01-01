"""The hall of skeletons: its stone, its iron, and the light of an evening on all of it.

    python packages/world/model/body/hall.py SHAPES TEXTURES [SAMPLES]

Runs after anatomy.py and plate.py, with their folder. TEXTURES holds the paintings as textures.py cuts them. Every point of
the hall is lit here once, by Blender (bpy 5.3.1, GPL, only on the machine that builds), and keeps its light. Only the sun isn't
in it: the app throws its shadows by itself. SHAPES gets hall.json and hall.bin for hall.mjs, and light.bin for the floor.

Here x goes right, y goes in, and z goes up. In the app z comes towards us, so it is -y.
"""
import json
import math
import sys

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

SHAPES, TEX = sys.argv[1:3]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 384
PI = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

# ---- the plan, in metres
WALL, FRONT, BAY, BAYS, SPRING = 10.6, -12.0, 6.6, 7, 10.4
BACK = FRONT + BAY * BAYS
PLATE, WIDE = 9.6, 14.2
HEART = (0, 28.5, 5.55)
DOG, MAN, BRAIN, HELIX = (-6.5, 17.7), (6.9, 17.7), (6.3, 30.5), (-6.3, 30.5)
FIRES = [(-3.5, 23.4), (3.5, 23.4), (-7.9, 9.2), (7.9, 9.2)]
CELL = 5  # the niche on the left, where the white cell stands


# ---- what is drawn
class Group:
    def __init__(self):
        self.parts = []


groups = {}
INDEX = {}


def normals(p, i):
    """Soft ones, also where points of two triangles only lie in the same place."""
    face = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]])
    _, one = np.unique((p * 2e3).round().astype(np.int64), axis=0, return_inverse=True)
    one = one.ravel()
    n = np.zeros((one.max() + 1, 3))
    for c in range(3):
        np.add.at(n, one[i[:, c]], face)
    n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    return n[one]


def put(group, p, i, paint, line=0.014, shine=0.05, n=None, soft=True, m=None, tag=None):
    p, i = np.asarray(p, float), np.asarray(i, int).reshape(-1, 3)
    if m is not None:
        m = np.array(m)
        p = p @ m[:3, :3].T + m[:3, 3]
        if n is not None:
            n = n @ np.linalg.inv(m[:3, :3])
            n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    if not soft:
        p, i = p[i.ravel()], np.arange(i.size).reshape(-1, 3)
        n = np.repeat(np.cross(p[1::3] - p[::3], p[2::3] - p[::3]), 3, 0)
        n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
        # Points that share a face are one again.
        key = np.concatenate([(p * 2e3).round(), (n * 50).round()], 1).astype(np.int64)
        _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
        p, n, i = p[first], n[first], back.ravel()[i]
    elif n is None:
        n = normals(p, i)
    else:
        # The side that is lit is the one it looks to.
        away = (np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]]) * n[i].mean(1)).sum(1) < 0
        i = np.where(away[:, None], i[:, ::-1], i)
    tag = np.zeros(len(p), np.uint8) if tag is None else tag
    groups.setdefault(group, Group()).parts.append(dict(p=p, n=n, i=i, paint=paint, line=line, shine=shine, tag=tag))


def at(x, y, z, s=1, rz=0, rx=0, ry=0):
    return (
        Matrix.Translation((x, y, z))
        @ Euler((math.radians(rx), math.radians(ry), math.radians(rz)), "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((s, s, s, 1))
    )


def grid(a, b, c, d, nu, nv):
    """A face with four corners, cut so finely that the light on it can change."""
    a, b, c, d = (np.array(v, float) for v in (a, b, c, d))
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
    u, v = u.reshape(-1, 1), v.reshape(-1, 1)
    p = (1 - v) * ((1 - u) * a + u * b) + v * ((1 - u) * d + u * c)
    w = nu + 1
    i = [t for y in range(nv) for x in range(nu) for o in [y * w + x] for t in ((o, o + 1, o + w + 1), (o, o + w + 1, o + w))]
    return p, np.array(i)


def box(group, x0, x1, y0, y1, z0, z1, paint, line=0.014, cut=1.1, m=None, shut=""):
    """`shut`: the sides that nobody sees, as -x, +x and so on."""
    n = lambda a, b: max(1, round(abs(b - a) / cut))
    faces = {
        "-x": ((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), n(y0, y1), n(z0, z1)),
        "+x": ((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1), n(y0, y1), n(z0, z1)),
        "-y": ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), n(x0, x1), n(z0, z1)),
        "+y": ((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1), n(x0, x1), n(z0, z1)),
        "-z": ((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0), n(x0, x1), n(y0, y1)),
        "+z": ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), n(x0, x1), n(y0, y1)),
    }
    P, I, k = [], [], 0
    for side, f in faces.items():
        if side in shut:
            continue
        p, i = grid(*f)
        P.append(p)
        I.append(i + k)
        k += len(p)
    put(group, np.concatenate(P), np.concatenate(I), paint, line, soft=False, m=m)


def lathe(group, line_, paint, round_=32, m=None, ink=0.014, shine=0.05, crease=40):
    """A thing turned around its middle. Where its line bends sharply, so does the light."""
    q = np.array(line_, float)
    q[:, 0] = np.maximum(q[:, 0], 1e-3)
    runs, run = [], [q[0]]
    for k in range(1, len(q)):
        run.append(q[k])
        if k < len(q) - 1:
            a, b = q[k] - q[k - 1], q[k + 1] - q[k]
            if abs(math.degrees(math.atan2(a[0] * b[1] - a[1] * b[0], a @ b))) > crease:
                runs.append(run)
                run = [q[k]]
    runs.append(run)
    t = np.linspace(0, 2 * PI, round_, endpoint=False)
    P, N, I, k = [], [], [], 0
    for run in runs:
        r = np.array(run)
        d = np.gradient(r, axis=0) if len(r) > 1 else r
        out = np.stack([d[:, 1], -d[:, 0]], 1)
        out /= np.linalg.norm(out, axis=1)[:, None] + 1e-12
        for (a, z), (o, h) in zip(r, out):
            P.append(np.stack([a * np.cos(t), a * np.sin(t), np.full(round_, z)], 1))
            N.append(np.stack([o * np.cos(t), o * np.sin(t), np.full(round_, h)], 1))
        for j in range(len(r) - 1):
            for e in range(round_):
                a, b = k + j * round_ + e, k + j * round_ + (e + 1) % round_
                I += [(a, b, b + round_), (a, b + round_, a + round_)]
        k += len(r) * round_
    P, N, I = np.concatenate(P), np.concatenate(N), np.array(I)
    # Lines may be given from above as well as from below.
    face = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    big = np.linalg.norm(face, axis=1)
    if (face * N[I[:, 0]]).sum() < 0:
        I = I[:, ::-1]
    mid = P.mean(0)
    if ((P - mid) * N).sum() < 0:
        N, I = -N, I[:, ::-1]
    put(group, P, I[big > 1e-9], paint, ink, shine, n=N, m=m)


def tube(group, points, r, paint, sides=6, ink=0.008, shine=0.05, closed=False, smooth=0, m=None):
    P = np.array(points, float)
    R = np.full(len(P), r, float) if np.isscalar(r) else np.array(r, float)
    if smooth:
        long = len(P) if closed else len(P) - 1
        t = np.linspace(0, long, long * smooth + 1)[: -1 if closed else None]
        k = np.minimum(t.astype(int), long - 1)
        u = (t - k)[:, None]
        g = (lambda v, j: v[j % len(P)]) if closed else (lambda v, j: v[np.clip(j, 0, len(P) - 1)])
        spline = lambda v: 0.5 * (2 * g(v, k) + (g(v, k + 1) - g(v, k - 1)) * u + (2 * g(v, k - 1) - 5 * g(v, k) + 4 * g(v, k + 1) - g(v, k + 2)) * u**2 + (3 * g(v, k) - g(v, k - 1) - 3 * g(v, k + 1) + g(v, k + 2)) * u**3)
        P, R = spline(P), spline(R[:, None])[:, 0]
    n = len(P)
    D = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else np.gradient(P, axis=0)
    D /= np.linalg.norm(D, axis=1)[:, None] + 1e-12
    up = np.array([0, 0, 1.0]) if abs(D[0][2]) < 0.9 else np.array([0, 1.0, 0])
    V, N = [], []
    a = np.linspace(0, 2 * PI, sides, endpoint=False) + PI / sides
    for p, d, q in zip(P, D, R):
        up = up - d * (up @ d)
        up /= np.linalg.norm(up)
        side = np.cross(d, up)
        o = np.outer(np.cos(a), side) + np.outer(np.sin(a), up)
        V.append(p + o * q)
        N.append(o)
    I = []
    for j in range(n if closed else n - 1):
        for e in range(sides):
            x, y = j * sides + e, j * sides + (e + 1) % sides
            z, w = ((j + 1) % n) * sides + e, ((j + 1) % n) * sides + (e + 1) % sides
            I += [(x, y, w), (x, w, z)]
    put(group, np.concatenate(V), np.array(I)[:, ::-1], paint, ink, shine, n=np.concatenate(N), m=m)


def sweep(group, points, half, thick, paint, up=(0, 1, 0), ink=0.014):
    """A flat bar along points: `half` of its width lies along `up`."""
    P, U = np.array(points, float), np.array(up, float)
    D = np.gradient(P, axis=0)
    D /= np.linalg.norm(D, axis=1)[:, None]
    V = np.cross(D, U)
    ring = [P + U * half * a + V * thick * b for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for k in range(4):
        a, b = ring[k], ring[(k + 1) % 4]
        out = ((a + b) / 2 - P).copy()
        out /= np.linalg.norm(out, axis=1)[:, None]
        n = len(P)
        I = np.array([t for j in range(n - 1) for t in ((j, j + 1, n + j + 1), (j, n + j + 1, n + j))])
        p = np.concatenate([a, b])
        f = np.cross(p[I[:, 1]] - p[I[:, 0]], p[I[:, 2]] - p[I[:, 0]])
        put(group, p, I if (f * out[I[:, 0] % n]).sum() > 0 else I[:, ::-1], paint, ink, n=np.concatenate([out, out]))


# ---- what anatomy.py made
drawn = json.load(open(f"{SHAPES}/shapes.json"))
raw = open(f"{SHAPES}/shapes.bin", "rb").read()


def real(name):
    """Its points, its normals, its triangles, and which of the five bones each point is of."""
    d = drawn[name]
    take = lambda at, many, kind: np.frombuffer(raw, kind, many, at)
    p = take(d["at"][0], d["n"] * 3, "<f4").reshape(-1, 3).astype(float)
    n = take(d["at"][1], d["n"] * 3, "<f4").reshape(-1, 3).astype(float)
    stand = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
    return stand(p), stand(n), take(d["at"][2], d["t"] * 3, "<u4").reshape(-1, 3).astype(int), take(d["at"][3], d["n"], "u1")


def body(group, name, paint, m, line, shine=0.1, own=True):
    """`own`: it is lit as the full shape was. The heart has walls with an inside, so its own points say where it looks."""
    p, n, i, tag = real(name)
    n = n if own else None
    put(group, p, i, paint, line, shine, n=n, m=m, tag=tag)


# ---- the walls, one bay like the other
def opening(group, X, s, y, z0, zs, r, top, deep, paint, inner):
    """A wall with an arch in it. `X`: where it is, and `s`: 1 on the right, -1 on the left."""
    H = BAY / 2
    low = np.linspace(z0, zs, max(2, round((zs - z0) / 0.6) + 1))[:-1]
    t = np.linspace(PI, 0, 19)
    arc = [(y - r, z) for z in low] + [(y + r * math.cos(a), zs + r * math.sin(a)) for a in t] + [(y + r, z) for z in low[::-1]]
    over = top - zs
    far = []
    for a in t:
        c, q = math.cos(a), math.sin(a)
        k = min(H / max(abs(c), 1e-9), over / max(q, 1e-9))
        far.append((y + k * c, zs + k * q))
    edge = [(y - H, z) for z in low] + far + [(y + H, z) for z in low[::-1]]
    # The two upper corners belong to the wall as well.
    corner = math.atan2(over, H)
    near = lambda a: int(np.argmin(abs(t - a)))
    edge[len(low) + near(corner)] = (y + H, top)
    edge[len(low) + near(PI - corner)] = (y - H, top)
    arc, edge = np.array(arc), np.array(edge)
    m, rows = len(arc), 5
    P = np.concatenate([np.stack([np.full(m, X), *(arc + (edge - arc) * k / rows).T], 1) for k in range(rows + 1)])
    I = np.array([q for k in range(rows) for j in range(m - 1) for o in [k * m + j] for q in ((o, o + 1, o + m + 1), (o, o + m + 1, o + m))])
    put(group, P, I, paint, 0, n=np.tile([-s, 0, 0], (len(P), 1)).astype(float))
    cuts = max(1, round(deep / 0.45))
    Q = np.concatenate([np.stack([np.full(m, X + s * deep * k / cuts), *arc.T], 1) for k in range(cuts + 1)])
    I = np.array([q for k in range(cuts) for j in range(m - 1) for o in [k * m + j] for q in ((o, o + 1, o + m + 1), (o, o + m + 1, o + m))])
    mid = np.array([X, y, zs])
    n = np.cross(Q[I[:, 1]] - Q[I[:, 0]], Q[I[:, 2]] - Q[I[:, 0]])
    put(group, Q, I if (n * (mid - Q[I[:, 0]])).sum() > 0 else I[:, ::-1], inner, 0)


BLOCK = [(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6), (0, 4, 5), (0, 5, 1), (1, 5, 6), (1, 6, 2), (2, 6, 7), (2, 7, 3), (3, 7, 4), (3, 4, 0)]


def wedge(group, P, paint, line):
    """One stone of an arch: four corners behind and four in front."""
    P = np.array(P, float)
    I = np.array(BLOCK)
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    if (f * (P[I].mean(1) - P.mean(0))).sum() < 0:
        I = I[:, ::-1]
    put(group, P, I, paint, line, soft=False)


def stones(group, X, s, y, zs, r, wide, many=11, out=0.28):
    for k in range(many):
        a, b = PI * k / many + 0.014, PI * (k + 1) / many - 0.014
        key = k == many // 2
        far, front = r + wide * (1.35 if key else 1), out * (1.5 if key else 1)
        wedge(group, [(x, y + q * math.cos(t), zs + q * math.sin(t)) for x in (X + 0.05 * s, X - s * front) for q, t in ((r, a), (r, b), (far, b), (far, a))], "slab", 0.02)


def column(group, x, y, high, r=0.52):
    flutes = 18
    t = np.linspace(0, 2 * PI, flutes * 4, endpoint=False)
    dent = np.abs(np.sin(t * flutes / 2)) ** 0.55
    P, I = [], []
    Z = np.array([0, 0.03, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 0.97, 1])
    for z in Z:
        q = r * (1 - 0.16 * z**1.4) - 0.075 * dent * min(1, min(z, 1 - z) * 30)
        P.append(np.stack([x + q * np.cos(t), y + q * np.sin(t), np.full(len(t), 1.02 + z * (high - 2.02))], 1))
    w = len(t)
    for j in range(len(Z) - 1):
        for k in range(w):
            a, b = j * w + k, j * w + (k + 1) % w
            I += [(a, b, b + w), (a, b + w, a + w)]
    put(group, np.concatenate(P), I, "slab", 0.018)
    m = at(x, y, 0)
    lathe(group, [(r * 1.42, 0.5), (r * 1.5, 0.58), (r * 1.5, 0.68), (r * 1.38, 0.76), (r * 1.2, 0.80), (r * 1.16, 0.86), (r * 1.28, 0.9), (r * 1.28, 0.98), (r * 1.04, 1.04)], "slab", 28, m, 0.016)
    lathe(group, [(r * 0.86, high - 1.05), (r * 0.95, high - 1), (r * 0.95, high - 0.93), (r * 0.86, high - 0.9), (r * 0.88, high - 0.72), (r * 1.25, high - 0.5), (r * 1.32, high - 0.42)], "slab", 28, m, 0.016)
    for half, a, b in ((r * 1.55, high - 0.42, high - 0.12), (r * 1.75, 0, 0.5)):
        box(group, x - half, x + half, y - half, y + half, a, b, "slab", 0.018, 0.5, shut="-z" if not a else "+z")


SMALL = [("skull", 4.6), ("dogskull", 6.5), ("hand", 5.5)]


def niche(group, X, s, y, k):
    x = X + s * 0.55
    box(group, x - 0.5, x + 0.5, y - 0.5, y + 0.5, 0, 0.95, "dark", 0.014, 0.4, shut="-z")
    box(group, x - 0.58, x + 0.58, y - 0.58, y + 0.58, 0.95, 1.08, "brass", 0.01, 0.5)
    if not (s < 0 and k == CELL):
        name, big = SMALL[(k + (2 if s > 0 else 0)) % 3]
        p, n, i, _ = real(name)
        p = p - (p.min(0) + p.max(0)) / 2
        turn = 90 * s + (180 if s > 0 else 0) + (90 if name == "dogskull" else 0)
        m = at(x, y, 1.08 - p[:, 2].min() * big, big, turn)
        put("small", p, i, "bone", 0.006, 0.1, n=n, m=m)
    m = at(x - s * 0.1, y, 0)
    lathe(group, [(0.02, 3.9), (0.10, 3.88), (0.22, 3.72), (0.24, 3.64)], "brass", 14, m, 0.008)
    lathe(group, [(0.02, 3.72), (0.09, 3.68), (0.07, 3.6), (0.01, 3.57)], "flame", 10, m, 0)
    tube(group, [(x - s * 0.1, y, 3.9), (x - s * 0.1, y, 4.72)], 0.02, "iron", 4, 0)
    spot((x - s * 0.1, y, 3.55), (x, y, 1.2), 100, 200, (1, 0.66, 0.34), 0.6, 0.06)


def along(group, line_, paint, y0, y1, s, X, cut=1.1, ink=0.016):
    """A moulding along the wall. `line_`: how far it comes out of it, and how high, from below."""
    q = np.array([(X - s * a, z) for a, z in line_], float)
    Y = np.linspace(y0, y1, max(2, round((y1 - y0) / cut) + 1))
    for a, b in zip(q[:-1], q[1:]):
        p = np.array([(v[0], y, v[1]) for v in (a, b) for y in Y])
        n = len(Y)
        I = np.array([t for j in range(n - 1) for t in ((j, j + 1, n + j + 1), (j, n + j + 1, n + j))])
        d = b - a
        out = np.array([d[1], 0, -d[0]]) * (1 if s < 0 else -1)
        f = np.cross(p[I[0, 1]] - p[I[0, 0]], p[I[0, 2]] - p[I[0, 0]])
        put(group, p, I if f @ out > 0 else I[:, ::-1], paint, ink, n=np.tile(out / (np.linalg.norm(out) + 1e-12), (len(p), 1)))


# ---- light. The sun is the app's own, so here it only comes back from the stones it falls on.
def aim(light, loc, to=(0, 0, 0)):
    o = bpy.data.objects.new(light.name, light)
    S.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def spot(loc, to, angle, power, colour, blend=0.35, r=0.10):
    light = bpy.data.lights.new("spot", "SPOT")
    light.energy, light.color, light.spot_size, light.spot_blend, light.shadow_soft_size = power, colour, math.radians(angle), blend, r
    return aim(light, loc, to)


def point(loc, power, colour, r=0.18):
    light = bpy.data.lights.new("point", "POINT")
    light.energy, light.color, light.shadow_soft_size = power, colour, r
    return aim(light, loc)


for s in (-1, 1):
    X = s * WALL
    for k in range(BAYS):
        g = f"wall-{'left' if s < 0 else 'right'}-{min(2, k * 3 // BAYS)}"
        y = FRONT + BAY * (k + 0.5)
        opening(g, X, s, y, 0, 3.0, 1.75, 5.9, 1.35, "blocks", "slab")
        stones(g, X, s, y, 3.0, 1.75, 0.52)
        p, i = grid((X + s * 1.3, y - s * 2, 0), (X + s * 1.3, y + s * 2, 0), (X + s * 1.3, y + s * 2, 5), (X + s * 1.3, y - s * 2, 5), 6, 7)
        put(g, p, i, "shade", 0, n=np.tile([-s, 0, 0], (len(p), 1)).astype(float))
        opening(g, X, s, y, 5.9, 7.7, 1.45, SPRING, 0.6, "blocks", "slab")
        stones(g, X, s, y, 7.7, 1.45, 0.38, 11, 0.2)
        a, b = sorted((X + s * 0.4, X - s * 0.35))
        box(g, a, b, y - 1.9, y + 1.9, 6.0, 6.22, "slab", 0.016)
        for q in (-0.7, 0, 0.7):
            tube(g, [(X + s * 0.45, y + q, 6.2), (X + s * 0.45, y + q, 7.7 + math.sqrt(1.45**2 - q * q))], 0.045, "brass", 4, 0)
        for q in (6.9, 7.7):
            tube(g, [(X + s * 0.45, y - 1.45, q), (X + s * 0.45, y + 1.45, q)], 0.045, "brass", 4, 0)
        tube(g, [(X + s * 0.45, y + 0.75 * math.cos(t), 7.7 + 0.75 * math.sin(t)) for t in np.linspace(0, PI, 9)], 0.04, "brass", 4, 0)
        for q in (-1, 1):
            a, b = sorted((X, X - s * 0.16))
            u, v = sorted((y + q * 1.75, y + q * 2.3))
            box(g, a, b, u, v, 2.82, 3.06, "slab", 0.012, shut="+x" if s > 0 else "-x")
        if k:
            niche(g, X, s, y, k)
        y0, y1 = y - BAY / 2, y + BAY / 2
        along(g, [(0, 5.55), (0.30, 5.55), (0.30, 5.72), (0.52, 5.72), (0.52, 5.98), (0.44, 5.98), (0.44, 6.06), (0, 6.06)], "slab", y0, y1, s, X)
        along(g, [(0, SPRING - 0.12), (0.62, SPRING - 0.12), (0.62, SPRING + 0.1), (0.95, SPRING + 0.1), (0.95, SPRING + 0.36), (1.1, SPRING + 0.36), (1.1, SPRING + 0.5), (0, SPRING + 0.5)], "slab", y0, y1, s, X)
        for u, v in ((y0, y - 1.77), (y + 1.77, y1)):
            along(g, [(0.16, 0), (0.16, 0.55), (0, 0.6)], "slab", u, v, s, X)
        for j in range(10):
            a, b = sorted((X - s * 0.55, X - s * 0.86))
            u = y0 + (j + 0.5) * BAY / 10
            box(g, a, b, u - 0.15, u + 0.15, SPRING - 0.1, SPRING + 0.1, "slab", 0.01, shut="+z" + ("+x" if s > 0 else "-x"))
        if k:
            column(g, X - s * 0.72, y0, SPRING)

# ---- the roof of iron and glass
R = WALL - 0.35


def bow(r, y, many=36):
    return [(r * math.cos(t), y, SPRING + 0.5 + r * 0.93 * math.sin(t)) for t in np.linspace(0, PI, many + 1)]


for k in range(BAYS + 1):
    y = FRONT + BAY * k
    sweep("roof", bow(R, y), 0.26, 0.07, "iron", ink=0.02)
    sweep("roof", bow(R - 0.62, y), 0.20, 0.06, "iron", ink=0.02)
    P, Q = bow(R, y, 40), bow(R - 0.62, y, 40)
    for j in range(1, 40, 2):
        a = [Q[j - 1], P[j], Q[j + 1]] if j % 4 == 1 else [P[j - 1], Q[j], P[j + 1]]
        tube("roof", a, 0.035, "iron", 4, 0)
    for j in range(2, 40, 4):
        lathe("roof", [(0.10, 0), (0.08, 0.06), (0, 0.08)], "brass", 8, at(Q[j][0], y - 0.2, Q[j][2], 1.3, 0, 90), 0.008)
for k in range(0, 41, 5):
    p = bow(R, 0, 40)[k]
    tube("roof", [(p[0], FRONT + BAY * j / 2, p[2]) for j in range(BAYS * 2 + 1)], 0.07, "iron", 4, 0.012)
for y in np.arange(FRONT, BACK, BAY / 4):
    tube("bars", bow(R + 0.05, y, 14), 0.022, "iron", 3, 0)

# ---- both ends: a wall of stone with a round window
RW, ZW = 4.9, 11.0


def end(group, y, way):
    """`way`: 1 is the end with the heart, and -1 is where one comes in."""
    t = np.linspace(0, 2 * PI, 73)
    edge = []
    for a in t:
        c, q = math.cos(a), math.sin(a)
        k = np.linspace(RW, 26, 1400)
        x, z = k * c, ZW + k * q
        roof = SPRING + 0.5 + 0.93 * np.sqrt(np.maximum(R * R - x * x, 0))
        ok = (abs(x) <= WALL) & (z >= 0) & (z <= roof)
        edge.append((k[ok].max() * c, ZW + k[ok].max() * q))
    for x in (-WALL, WALL):
        edge[min(range(73), key=lambda j: math.dist(edge[j], (x, 0)))] = (x, 0)
    edge = np.array(edge)
    ring = np.stack([RW * np.cos(t), ZW + RW * np.sin(t)], 1)
    rows = 9
    P = np.concatenate([np.stack([(ring + (edge - ring) * k / rows)[:, 0], np.full(73, y), (ring + (edge - ring) * k / rows)[:, 1]], 1) for k in range(rows + 1)])
    I = np.array([q for k in range(rows) for j in range(72) for o in [k * 73 + j] for q in ((o, o + 1, o + 74), (o, o + 74, o + 73))])
    put(group, P, I, "blocks", 0, n=np.tile([0, -way, 0], (len(P), 1)).astype(float))
    Q = np.concatenate([np.stack([ring[:, 0], np.full(73, y + way * 0.9 * k / 2), ring[:, 1]], 1) for k in range(3)])
    I = np.array([q for k in range(2) for j in range(72) for o in [k * 73 + j] for q in ((o, o + 1, o + 74), (o, o + 74, o + 73))])
    f = np.cross(Q[I[:, 1]] - Q[I[:, 0]], Q[I[:, 2]] - Q[I[:, 0]])
    put(group, Q, I if (f * ([0, y, ZW] - Q[I[:, 0]])).sum() > 0 else I[:, ::-1], "slab", 0)
    for k in range(28):
        a, b = 2 * PI * k / 28 + 0.01, 2 * PI * (k + 1) / 28 - 0.01
        wedge(group, [(r * math.cos(u), v, ZW + r * math.sin(u)) for v in (y + way * 0.05, y - way * 0.34) for r, u in ((RW, a), (RW, b), (RW + 0.62, b), (RW + 0.62, a))], "slab", 0.024)
    for r, q in ((RW - 0.05, 0.10), (RW * 0.62, 0.08), (RW * 0.25, 0.09)):
        tube(group, [(r * math.cos(u), y + way * 0.5, ZW + r * math.sin(u)) for u in np.linspace(0, 2 * PI, 41)[:-1]], q, "brass", 6, 0.01, closed=True)
    for u in np.linspace(0, 2 * PI, 13)[:-1]:
        tube(group, [(k * math.cos(u), y + way * 0.5, ZW + k * math.sin(u)) for k in (RW * 0.25, RW)], 0.06, "brass", 5, 0.008)
    for z0, z1, out in ((0, 0.9, 0.3), (5.72, 6.06, 0.34), (SPRING - 0.12, SPRING + 0.1, 0.3)):
        for x0, x1 in [(-WALL, WALL)] if z0 < 5.9 else [(-WALL, -RW - 0.62), (RW + 0.62, WALL)]:
            if way < 0 and z0 < 1:
                for a, b in ((x0, -2.5), (2.5, x1)):
                    box(group, a, b, *sorted((y, y - way * out)), z0, z1, "slab", 0.016, shut="-z")
            else:
                box(group, x0, x1, *sorted((y, y - way * out)), z0, z1, "slab", 0.016, shut="-z" if not z0 else "")


end("end", BACK, 1)
end("front", FRONT, -1)
# The doors one came in by: wood with bands of bronze, under an arch.
t = np.linspace(0, PI, 15)
door = [(1.9, 0.02)] + [(1.9 * math.cos(a), 2.6 + 1.9 * math.sin(a)) for a in t] + [(-1.9, 0.02)]
P = [(0, FRONT + 0.06, 2.2)] + [(x, FRONT + 0.06, z) for x, z in door]
put("front", P, [(0, j + 1, j + 2) for j in range(len(door) - 1)] + [(0, len(door), 1)], "wood", 0, n=np.tile([0, 1.0, 0], (len(P), 1)))
for z in (0.7, 2.3):
    for a, b in ((-1.85, -0.05), (0.05, 1.85)):
        box("front", a, b, FRONT + 0.06, FRONT + 0.12, z, z + 0.16, "brass", 0.008)
box("front", -0.04, 0.04, FRONT + 0.06, FRONT + 0.1, 0.02, 4.4, "iron", 0)
for k in range(13):
    a, b = PI * k / 13 + 0.012, PI * (k + 1) / 13 - 0.012
    wedge("front", [(r * math.cos(u), v, 2.6 + r * math.sin(u)) for v in (FRONT - 0.02, FRONT + 0.36) for r, u in ((1.9, a), (1.9, b), (2.5, b), (2.5, a))], "slab", 0.02)
for x in (-2.2, 2.2):
    box("front", x - 0.3, x + 0.3, FRONT, FRONT + 0.34, 0, 2.58, "slab", 0.018, 0.6, shut="-z-y")


# ---- what stands here
def stand(x, y, r, high, group="stands"):
    m = at(x, y, 0)
    lathe(group, [(0, high), (r - 0.06, high), (r, high - 0.06), (r, high - 0.2), (r - 0.1, high - 0.26), (r - 0.1, 0.42), (r + 0.06, 0.34), (r + 0.16, 0.24), (r + 0.16, 0)], "dark", 48, m, 0.018)
    lathe(group, [(r - 0.11, high - 0.33), (r - 0.04, high - 0.36), (r - 0.04, high - 0.46), (r - 0.11, high - 0.49)], "brass", 48, m, 0.008, crease=180)


lathe("stands", [(WIDE * 0.4915, 0.0), (WIDE * 0.4945, 0.045), (WIDE * 0.505, 0.045), (WIDE * 0.508, 0.0)], "brass", 96, at(0, PLATE, 0), 0.01)
hx, hy, hz = HEART
stand(hx, hy, 3.9, 0.5)
stand(hx, hy, 3.0, 1.35)
for t in np.linspace(0, 2 * PI, 7)[:-1] + 0.52:
    c, q = math.cos(t), math.sin(t)
    tube("stands", [(1.9 * c, hy + 1.6 * q, 1.3), (2.5 * c, hy + 2.1 * q, 2.0), (2.1 * c, hy + 1.8 * q, 2.9), (1.35 * c, hy + 1.15 * q, 3.55)], [0.15, 0.12, 0.11, 0.13], "brass", 8, 0.012, smooth=4)
tube("stands", [(1.45 * math.cos(t), hy + 1.25 * math.sin(t), 3.5) for t in np.linspace(0, 2 * PI, 25)[:-1]], 0.13, "brass", 8, 0.012, closed=True)
tube("stands", [(0, hy, 1.3), (0, hy, 3.3)], 0.26, "brass", 12, 0.012)
HEART_AT = at(hx, hy, hz, 1.36, 8) @ Matrix.Translation((-1.35, 3.1, -21.2))
for name, paint, line in (("muscle", "muscle", 0.03), ("atrium", "atrium", 0.03), ("red", "red", 0.03), ("blue", "blue", 0.03), ("crown", "crown", 0.012)):
    body("heart", f"heart-{name}", paint, HEART_AT, line, 0.5 if name != "crown" else 0.3, False)
bx, by = BRAIN
stand(bx, by, 1.45, 2.0)
lathe("stands", [(0.02, 2.0), (0.9, 2.0), (0.7, 2.14), (0.35, 2.3), (0.3, 2.62), (0.75, 2.78), (0.02, 2.8)], "brass", 28, at(bx, by, 0), 0.01)
body("brain", "brain", "folds", at(bx, by, 3.35, 1.55, 18), 0.014, 0.25)
body("brain", "strip", "strip", at(bx, by, 3.36, 1.56, 18), 0.01, 0.4)
body("leap", "leap", "bone", at(0.5, 17.6, 9.6, 8.2), 0.012)
for x, z in ((-2.6, 10.5), (2.8, 11.3)):
    tube("bars", [(x, 17.6, z), (x * 0.95, 17.6, 19.6)], 0.028, "iron", 4, 0)
dx, dy = DOG
stand(dx, dy, 2.5, 1.0)
body("still", "still", "bone", at(dx, dy, 0.98, 5.6, 38), 0.008)
tube("stands", [(dx, dy, 1), (dx, dy, 3.7)], 0.07, "brass", 8, 0.008)
mx, my = MAN
stand(mx, my, 1.75, 1.0)
body("walk", "walk", "bone", at(mx, my, 0.9, 3.7, -26), 0.008)
tube("stands", [(mx, my + 0.3, 1), (mx, my + 0.28, 4.6)], 0.07, "brass", 8, 0.008)
FOX = at(0.1, 13.6, 15.6, 1.9, 180, -52)
body("fox", "fox", "bone", FOX, 0.008)
for x in (-2.3, 2.7):
    tube("bars", [(x, 13.6, 15.7), (x * 0.95, 13.6, 19.6)], 0.022, "iron", 4, 0)
for x, y in FIRES:
    for t in (0, 2.1, 4.2):
        c, q = math.cos(t), math.sin(t)
        tube("stands", [(x + 0.42 * c, y + 0.42 * q, 0), (x + 0.24 * c, y + 0.24 * q, 0.82), (x + 0.34 * c, y + 0.34 * q, 1.5)], 0.04, "brass", 6, 0.008, smooth=3)
    lathe("stands", [(0.02, 1.38), (0.3, 1.44), (0.5, 1.6), (0.54, 1.66), (0.5, 1.67), (0.3, 1.54), (0.02, 1.5)], "brass", 24, at(x, y, 0), 0.01, crease=180)

# The strand of DNA turns in the app, so it is lit as if it stood in the open. A is always with T, and C with G.
qx, qy = HELIX
stand(qx, qy, 1.45, 1.2)
lathe("stands", [(0.02, 1.2), (0.8, 1.2), (0.62, 1.34), (0.3, 1.46), (0.26, 1.7), (0.02, 1.72)], "brass", 28, at(qx, qy, 0), 0.01)
radius, tall, turns, steps = 1.0, 4.9, 1.35, 17
strand = lambda t, k: np.array([math.cos(t * turns * 2 * PI + k * 2.2) * radius, math.sin(t * turns * 2 * PI + k * 2.2) * radius, t * tall])
for k in (0, 1):
    tube("helix", [strand(j / 30, k) + [qx, qy, 1.75] for j in range(31)], 0.14, "brass", 8, 0.012, 0.3, smooth=2)
for j in range(steps):
    a, b = (strand((j + 0.5) / steps, k) + [qx, qy, 1.75] for k in (0, 1))
    mid = (a + b) / 2
    pair = ("AT", "TA", "CG", "GC")[(j * 7 + (j >> 1)) % 4]
    for p, q, letter in ((a, mid, pair[0]), (mid, b, pair[1])):
        tube("helix", [p, p + (q - p) * 0.97], 0.105, letter, 8, 0.01, 0.3)


# ---- what it is made of, for the light that comes back from it, and as a colour where there is no painting
class Look:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name)
        s.m.use_nodes = True
        s.t = s.m.node_tree
        s.t.nodes.clear()
        s.out = s.t.nodes.new("ShaderNodeOutputMaterial")

    def node(s, kind, **k):
        x = s.t.nodes.new("ShaderNode" + kind)
        for a, v in k.items():
            setattr(x, a, v)
        return x

    def join(s, a, b):
        s.t.links.new(a, b)

    def put(s, socket, v):
        if isinstance(v, bpy.types.NodeSocket):
            s.join(v, socket)
        else:
            socket.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and len(socket.default_value) == 4 else v

    def mix(s, much, a, b, how="MIX"):
        x = s.node("Mix", data_type="RGBA", blend_type=how)
        for k, v in ((0, much), (6, a), (7, b)):
            s.put(x.inputs[k], v)
        return x.outputs[2]

    def ramp(s, v, stops):
        x = s.node("ValToRGB")
        e = x.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for q, (p, c) in zip(e, stops):
            q.position, q.color = p, (*c, 1)
        s.join(v, x.inputs[0])
        return x.outputs[0]

    def noise(s, scale, detail=6, stretch=(1, 1, 1), dist=0.0):
        x, m = s.node("TexNoise"), s.node("Mapping")
        m.inputs["Scale"].default_value = stretch
        s.join(s.node("NewGeometry").outputs["Position"], m.inputs[0])
        s.join(m.outputs[0], x.inputs["Vector"])
        for k, v in (("Scale", scale), ("Detail", detail), ("Distortion", dist)):
            x.inputs[k].default_value = v
        return x.outputs[0]

    def deep(s, dist, low=0.25):
        x = s.node("AmbientOcclusion")
        x.samples = 8
        x.inputs["Distance"].default_value = dist
        return s.ramp(x.outputs["AO"], [(0.35, (low, low * 0.85, low * 1.05)), (0.85, (1, 1, 1))])

    def done(s, colour):
        x = s.node("BsdfDiffuse")
        s.put(x.inputs[0], colour)
        s.join(x.outputs[0], s.out.inputs[0])
        return s.m


def painted(name, file, size, tint):
    """The painting itself, so that what comes back from it has its colour."""
    a = Look(name)
    x = a.node("TexImage", projection="BOX", projection_blend=0.1, extension="MIRROR")
    x.image = bpy.data.images.load(f"{TEX}/{file}")
    m = a.node("Mapping")
    m.inputs["Scale"].default_value = (1 / size[0], 1 / size[0], 1 / size[1])
    a.join(a.node("NewGeometry").outputs["Position"], m.inputs[0])
    a.join(m.outputs[0], x.inputs[0])
    return a.done(a.mix(1.0, x.outputs[0], tint, "MULTIPLY"))


def flesh(name, mid, light):
    """Only its large patches: the fibres are finer than its points, so the app paints them (paint.ts)."""
    a = Look(name)
    c = a.mix(a.ramp(a.noise(0.5, 3), [(0.35, (0, 0, 0)), (0.65, (1, 1, 1))]), mid, light)
    return a.done(a.mix(1.0, c, a.deep(0.4, 0.45), "MULTIPLY"))


def bones():
    a = Look("bone")
    edge = a.ramp(a.node("NewGeometry").outputs["Pointiness"], [(0.44, (0, 0, 0)), (0.52, (1, 1, 1))])
    c = a.mix(a.ramp(a.noise(3, 7, (1, 1, 0.5), 0.7), [(0.34, (0, 0, 0)), (0.60, (1, 1, 1))]), (0.88, 0.70, 0.45), (1.0, 0.90, 0.68))
    c = a.mix(edge, (0.50, 0.32, 0.18), c)
    return a.done(a.mix(1.0, c, a.deep(0.30, 0.28), "MULTIPLY"))


def folds():
    a = Look("folds")
    edge = a.ramp(a.node("NewGeometry").outputs["Pointiness"], [(0.43, (0, 0, 0)), (0.52, (1, 1, 1))])
    c = a.mix(edge, (0.17, 0.06, 0.07), a.mix(a.noise(4, 6), (0.48, 0.27, 0.25), (0.74, 0.52, 0.45)))
    return a.done(a.mix(1.0, c, a.deep(0.3, 0.25), "MULTIPLY"))


def metal(name, light, dark, scale=2.2, green=None):
    a = Look(name)
    c = a.mix(a.ramp(a.noise(scale, 7, dist=0.8), [(0.32, (0, 0, 0)), (0.62, (1, 1, 1))]), dark, light)
    if green:
        c = a.mix(a.ramp(a.noise(scale * 0.7, 6, (1, 1, 0.35)), [(0.60, (0, 0, 0)), (0.72, (0.5,) * 3)]), c, green)
    return a.done(a.mix(1.0, c, a.deep(0.25, 0.25), "MULTIPLY"))


def plain(name, colour):
    a = Look(name)
    return a.done(colour)


BLOCKS, SLAB = ("blocks.png", (10.6, 5.0)), ("slab.png", (2.3, 1.9))
LOOKS = {
    # Each: its look here, its paint in the app, and for a painting what the app multiplies it by.
    "blocks": (painted("blocks", *BLOCKS, (0.95, 0.80, 0.66)), "blocks", (0.95, 0.80, 0.66)),
    "shade": (painted("shade", *BLOCKS, (0.34, 0.29, 0.33)), "blocks", (0.34, 0.29, 0.33)),
    "slab": (painted("slab", *SLAB, (0.86, 0.78, 0.68)), "slab", (0.86, 0.78, 0.68)),
    "dark": (painted("dark", *SLAB, (0.42, 0.37, 0.42)), "slab", (0.42, 0.37, 0.42)),
    "iron": (metal("iron", (0.13, 0.12, 0.14), (0.05, 0.045, 0.06)), "iron", None),
    "brass": (metal("brass", (0.78, 0.42, 0.15), (0.30, 0.13, 0.06), green=(0.10, 0.25, 0.20)), "brass", None),
    "wood": (metal("wood", (0.20, 0.10, 0.05), (0.08, 0.035, 0.02), 1.2), "wood", None),
    "flame": (plain("flame", (1.0, 0.8, 0.5)), "flame", None),
    "bone": (bones(), "bone", None),
    "folds": (folds(), "folds", None),
    "strip": (metal("strip", (0.95, 0.62, 0.22), (0.6, 0.3, 0.1)), "brass", None),
    "muscle": (flesh("muscle", (0.34, 0.030, 0.024), (0.50, 0.075, 0.048)), "muscle", None),
    "atrium": (flesh("atrium", (0.38, 0.060, 0.055), (0.54, 0.135, 0.100)), "muscle", None),
    "red": (flesh("red", (0.60, 0.17, 0.11), (0.72, 0.29, 0.19)), "vessel", None),
    "blue": (flesh("blue", (0.15, 0.17, 0.34), (0.25, 0.29, 0.48)), "vessel", None),
    "crown": (flesh("crown", (0.74, 0.43, 0.18), (0.86, 0.60, 0.30)), "vessel", None),
    "A": (plain("A", (0.62, 0.09, 0.07)), "enamel", None),
    "T": (plain("T", (0.72, 0.42, 0.05)), "enamel", None),
    "C": (plain("C", (0.07, 0.38, 0.17)), "enamel", None),
    "G": (plain("G", (0.07, 0.20, 0.62)), "enamel", None),
}

# The floor: its own light is a picture, so its points lie on a grid.
FINE = 0.125
NX, NY = round(2 * (WALL + 1.3) / FINE), round(BAY * BAYS / FINE)
p, i = grid((-WALL - 1.3, FRONT, 0), (WALL + 1.3, FRONT, 0), (WALL + 1.3, BACK, 0), (-WALL - 1.3, BACK, 0), NX - 1, NY - 1)
LOOKS["floor"] = (painted("floor", "paving.png", (8.7, 6.5), (0.9, 0.75, 0.72)), "", (1, 1, 1))
put("floor", p, i, "floor", 0, n=np.tile([0, 0, 1.0], (len(p), 1)))


# ---- every point gets its light
def made(name, g):
    """A group as one thing of Blender, with exactly the points that the app gets."""
    k, out = 0, dict(p=[], n=[], i=[], slot=[], line=[], shine=[], tag=[], paint=[])
    slots = sorted({q["paint"] for q in g.parts})
    for q in g.parts:
        many = len(q["p"])
        out["p"].append(q["p"])
        out["n"].append(q["n"])
        out["i"].append(q["i"] + k)
        out["slot"].append(np.full(len(q["i"]), slots.index(q["paint"])))
        for key in ("line", "shine"):
            out[key].append(np.full(many, q[key], float))
        out["tag"].append(q["tag"])
        out["paint"].append(np.full(many, slots.index(q["paint"])))
        k += many
    d = {key: np.concatenate(v) for key, v in out.items()}
    me = bpy.data.meshes.new(name)
    me.vertices.add(k)
    me.vertices.foreach_set("co", d["p"].astype("f4").ravel())
    me.loops.add(d["i"].size)
    me.loops.foreach_set("vertex_index", d["i"].astype("i4").ravel())
    me.polygons.add(len(d["i"]))
    me.polygons.foreach_set("loop_start", np.arange(0, d["i"].size, 3, dtype="i4"))
    for s in slots:
        me.materials.append(LOOKS[s][0])
    me.polygons.foreach_set("material_index", d["slot"].astype("i4"))
    me.polygons.foreach_set("use_smooth", np.ones(len(d["i"]), bool))
    me.update(calc_edges=True)
    me.normals_split_custom_set_from_vertices([tuple(v) for v in d["n"]])
    light = me.color_attributes.new("light", "FLOAT_COLOR", "POINT")
    me.color_attributes.active_color = light
    o = bpy.data.objects.new(name, me)
    S.collection.objects.link(o)
    return o, d, slots


things = {name: made(name, g) for name, g in groups.items()}
# The strand turns, and the heart beats: neither throws its own shadow on the other things for good.
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.color, sun.angle = 7.0, (1, 0.58, 0.28), math.radians(0.6)
SUN = aim(sun, (15, 7, 15.5))
for x, y in FIRES:
    point((x, y, 2.35), 420, (1, 0.50, 0.18))
spot((5.5, BACK - 0.8, 13.5), (0, hy, 6.5), 60, 2600, (1, 0.60, 0.42), 0.4, 0.2)
for loc, to, angle, power, colour in (
    ((-2.5, 5.5, 9.6), (0, 17.6, 9.2), 48, 2300, (1, 0.80, 0.55)),
    ((-4.2, 21.5, 12.5), (0, hy, 5.4), 52, 1900, (1, 0.84, 0.68)),
    ((-1.5, 8.5, 9.5), (dx, dy, 2.8), 38, 2300, (1, 0.80, 0.55)),
    ((1.5, 7.5, 9.5), (mx, my, 4), 40, 2300, (1, 0.80, 0.55)),
    ((0.2, 3, 8), (0.1, 13.6, 15.6), 44, 3600, (1, 0.84, 0.62)),
    ((3.5, 20, 9), (bx, by, 3.3), 26, 1500, (1, 0.78, 0.56)),
    ((-3.5, 20, 9), (qx, qy, 3.9), 30, 1500, (1, 0.78, 0.56)),
    ((3, 2, 9), (0, PLATE, 0), 60, 900, (1, 0.82, 0.62)),
    ((0, 2, 9), (0, FRONT, 4), 80, 900, (1, 0.72, 0.48)),
):
    spot(loc, to, angle, power * 2.3, colour)
w = bpy.data.worlds.new("w")
S.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.34, 0.62, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.62

r, c = S.render, S.cycles
r.engine = "CYCLES"
r.threads_mode = "AUTO"
r.use_persistent_data = True
c.use_denoising = False
c.use_adaptive_sampling = False
c.max_bounces = c.diffuse_bounces = 4
c.glossy_bounces = 0
c.sample_clamp_indirect = 8
c.caustics_reflective = c.caustics_refractive = False
r.bake.target = "VERTEX_COLORS"
r.bake.margin = 0


def baked(o, samples, **passes):
    c.samples = samples
    for q in S.objects:
        q.select_set(q is o)
    bpy.context.view_layer.objects.active = o
    for k in ("direct", "indirect", "color"):
        setattr(r.bake, f"use_pass_{k}", passes.get(k, False))
    bpy.ops.object.bake(type="DIFFUSE")
    a = np.empty(len(o.data.vertices) * 4, "f4")
    o.data.color_attributes["light"].data.foreach_get("color", a)
    return a.reshape(-1, 4)[:, :3].astype(float)


lamps = [o for o in S.objects if o.type == "LIGHT" and o is not SUN]
back = {}
# First with the sun alone: what comes back from where it falls. Then everything else, without it.
for o in lamps:
    o.hide_render = True
w.node_tree.nodes["Background"].inputs[1].default_value = 0
for name, (o, d, _) in things.items():
    back[name] = baked(o, SAMPLES // 2, indirect=True)
for o in lamps:
    o.hide_render = False
SUN.hide_render = True
w.node_tree.nodes["Background"].inputs[1].default_value = 0.62
head, out, place = [], [], 0
for name, (o, d, slots) in things.items():
    light = baked(o, SAMPLES, direct=True, indirect=True) + back[name]
    if name == "floor":
        light.reshape(NY, NX, 3).astype("<f4").tofile(f"{SHAPES}/light.bin")
        continue
    colour = baked(o, 16, color=True)
    for k, s in enumerate(slots):
        mine = d["paint"] == k
        if LOOKS[s][2]:
            colour[mine] = LOOKS[s][2]
        if s == "flame":
            light[mine] = (2.4, 1.9, 1.3)
    d["tint"] = light * colour
    app = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    slots_ = [app(d["p"]).astype("<f4"), app(d["n"]).astype("<f4"), d["tint"].astype("<f4"), d["line"].astype("<f4"), d["shine"].astype("<f4"),
              d["paint"].astype("<u4"), d["tag"].astype("<u4"), d["i"].astype("<u4")]  # fmt: skip
    at_ = []
    for s in slots_:
        at_.append(place)
        out.append(s.tobytes())
        place += len(out[-1])
    head.append(dict(name=name, n=len(d["p"]), t=len(d["i"]), at=at_, paints=[LOOKS[s][1] for s in slots]))
    print(f"{name:14} {len(d['p']):6} points {len(d['i']):6} triangles, light {light.mean(0).round(2)} most {light.max().round(1)}", flush=True)
V = lambda *v: [round(float(a), 3) for a in v]
json.dump(
    dict(
        groups=head, floor=[NX, NY, *V(-WALL - 1.3, WALL + 1.3, -BACK, -FRONT)], wall=WALL, front=-FRONT, back=-BACK, bay=BAY, bays=BAYS, spring=SPRING,
        plate=[0, -PLATE, WIDE], heart=V(hx, hz, -hy), helix=V(qx, 1.75, -qy), window=V(0, ZW, -BACK, RW),
        stands=[V(x, -y, r_) for x, y, r_ in ((0, hy, 4.06), (bx, by, 1.61), (qx, qy, 1.61), (dx, dy, 2.66), (mx, my, 1.91))],
        fires=[V(x, 1.52, -y) for x, y in FIRES], cell=V(-WALL - 0.55, 1.75, -(FRONT + BAY * (CELL + 0.5))),
        fox=[V(*row) for row in np.array(FOX)], marks=drawn["marks"],
    ),
    open(f"{SHAPES}/hall.json", "w"),
)
open(f"{SHAPES}/hall.bin", "wb").write(b"".join(out))
