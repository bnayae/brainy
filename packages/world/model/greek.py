"""The places of the Greek stories: columns, a cave, a forge, and the bronze giant that is built in it.

Every part is in metres, stands on the ground at 0, 0, and looks towards us (-y), like all shared parts (parts.py).
What moves in the game is a part of its own: a sheet of bronze that is added, an arm that waves, a bellows.
"""
import math
import random

from kit import *

TAU, PI = math.tau, math.pi

# ---- What things are made of
marble = lambda: concrete("#cdbfa8")
rock = lambda: concrete("#83727e")
stone = lambda: concrete("#77706c")
timber = lambda: wood("#5f3d25", "#94643c", 0.16)
bronze = lambda: plain("#c98a45", 0.3, metallic=0.4)
frame = lambda: plain("#4a3d38", 0.8)
hide = lambda: plain("#8a4a2c", 0.7)
iron = lambda: plain("#565860", 0.4, metallic=0.5)
METALS = {"copper": "#d06c4a", "tin": "#c3ccd2", "bronze": "#c98a45", "gold": "#eeb834"}
bar_of = lambda kind: plain(METALS[kind], 0.3, metallic=0.4)


# ---- Shapes
def turned(b, mat, rows, n=24, at=(0, 0), start=0.0, skip=None, wave=None):
    """A thing off the lathe: rows of radius and height, from the bottom up. `wave` changes the radius with the angle."""
    x, y = at

    def p(i, j):
        r, z = rows[j]
        a = start + TAU * i / n
        r *= wave(a, z) if wave else 1
        return (x + math.sin(a) * r, y - math.cos(a) * r, z)

    for i in range(n):
        for j in range(len(rows) - 1):
            if skip and skip(start + TAU * (i + 0.5) / n, (rows[j][1] + rows[j + 1][1]) / 2):
                continue
            q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]
            if rows[j][0] < 1e-6:
                q = q[1:]
            if rows[j + 1][0] < 1e-6:
                q = q[:-1]
            b.face(mat, q, group="r")


def limb(b, mat, points, radii, n=12, ends=True, side=(1, 0, 0)):
    """A body along a line. Each point has a radius to its side and one to its front."""
    P = [Vector(p) for p in points]
    rows = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        u = Vector(side) - d * Vector(side).dot(d)
        u.normalize()
        v = d.cross(u)
        r, q = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
        rows.append([p + u * math.cos(TAU * k / n) * r + v * math.sin(TAU * k / n) * q for k in range(n)])
    for lower, upper in zip(rows, rows[1:]):
        for k in range(n):
            m = (k + 1) % n
            b.face(mat, [lower[k], lower[m], upper[m], upper[k]], group="r")
    if ends:
        b.face(mat, list(reversed(rows[0])), group="r")
        b.face(mat, rows[-1], group="r")


def round_limb(b, mat, points, radii, n=12, side=(1, 0, 0)):
    """The same, with round ends, and smooth between the points."""
    P = [Vector(p) for p in points]
    R = [r if isinstance(r, tuple) else (r, r) for r in radii]
    if len(P) > 2:
        P, R = bent(P, R)
    a, z = (P[0] - P[1]).normalized(), (P[-1] - P[-2]).normalized()
    cap = lambda p, d, r: [(p + d * min(r) * s, (r[0] * c, r[1] * c)) for s, c in ((0.94, 0.34), (0.62, 0.78))]
    rows = cap(P[0], a, R[0]) + list(zip(P, R)) + list(reversed(cap(P[-1], z, R[-1])))
    limb(b, mat, [p for p, _ in rows], [r for _, r in rows], n, side=side)


def bent(P, R):
    """Points between the points, on a line without corners."""
    p, q = [], []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        m, n = (c - a) * 0.5, (d - b) * 0.5
        for t in (0, 0.5):
            p.append(b * (2 * t**3 - 3 * t**2 + 1) + m * (t**3 - 2 * t**2 + t) + c * (3 * t**2 - 2 * t**3) + n * (t**3 - t**2))
            q.append(tuple(u + (v - u) * t * t * (3 - 2 * t) for u, v in zip(R[i], R[i + 1])))
    return [*p, P[-1]], [*q, R[-1]]


def rough(x, y, z, k=1.0):
    """A number from -1 to 1 that goes up and down like rock, always the same for the same place."""
    s = 0.0
    for f, a in ((0.55, 0.55), (1.27, 0.3), (2.9, 0.15)):
        s += a * math.sin(x * f * 1.3 + 1.7 * math.sin(y * f + 0.4)) * math.cos(z * f * 1.1 + 1.3 * math.sin(x * f * 0.7 + 2.0))
    return s * k


# ---- Stone
def column(b, h=9.4, r=0.78):
    M = marble()
    b.box(M, (0, 0, 0.17), (2.5, 2.5, 0.34))
    turned(b, M, [(1.16, 0.34), (1.2, 0.5), (1.1, 0.66), (0.96, 0.72), (1.02, 0.84), (0.9, 0.98), (r, 1.08)], 24)
    # The flutes are real, so that its edge isn't a straight line. It is thinner at the top.
    flute = lambda a, z: 1 - 0.035 * abs(math.cos(a * 8))
    turned(b, M, [(r, 1.08), (r * 0.985, 3.2), (r * 0.95, 5.6), (r * 0.88, h - 1.0)], 32, wave=flute)
    turned(b, M, [(r * 0.9, h - 1.0), (r * 0.94, h - 0.86), (r * 0.9, h - 0.8), (1.12, h - 0.46), (1.16, h - 0.36)], 24)
    b.box(M, (0, 0, h - 0.18), (2.4, 2.4, 0.36))


def architrave(b, length=8.6):
    """What lies on two columns."""
    M = marble()
    b.box(M, (0, 0, 0.45), (length, 1.5, 0.9))
    b.box(M, (0, 0, 1.02), (length, 1.74, 0.24))


def balustrade(b, length=4.0):
    M = marble()
    b.box(M, (0, 0, 0.09), (length, 0.42, 0.18))
    b.box(M, (0, 0, 1.0), (length, 0.44, 0.16))
    n = 7
    for i in range(n):
        x = (i + 0.5 - n / 2) * length / n
        turned(b, M, [(0.12, 0.18), (0.07, 0.27), (0.145, 0.5), (0.065, 0.74), (0.12, 0.92)], 8, at=(x, 0))


# ---- The cave. Its walls are one long vault around a room, and a wall at each end
ROOM = dict(wide=13.0, high=14.5, near=-22.0, far=23.5)
# Where the cave is open to the sea: the middle of the arch, half its width, and its height
MOUTHS = ((-6.6, 5.4, 8.6), (6.4, 4.9, 8.2))
# Where the sky comes in over the giant
SKYLIGHT = (3.2, 15.8, 4.2)


def vault(t, y, push=1.0):
    """A point on the vault. t goes from 0, the ground on the right, over the top, to 1, the ground on the left."""
    a = PI * t
    c, s = math.cos(a), math.sin(a)
    x = ROOM["wide"] * math.copysign(abs(c) ** 0.55, c)
    z = ROOM["high"] * abs(s) ** 0.72
    k = rough(x * 0.8, y, z) * 0.95 * push * min(1, 0.35 + z / 5)
    out = Vector((c, 0, s * 0.9)).normalized()
    return Vector((x, y, z)) + out * k


def mouth(y, z):
    """Less than 0 where the wall is open."""
    d = 9.0
    for y0, w, h in MOUTHS:
        v = (y - y0) / w
        top = h * max(0.0, 1 - abs(v) ** 2.6) ** 0.5
        edge = 0.35 * math.sin(y * 2.1) + 0.2 * math.sin(y * 5.3 + 1)
        d = min(d, max(abs(y - y0) - w, z - top - edge * 0.6))
    return d


def opened(b, mat, faces, inside, lip=None):
    """Faces with a hole in them. `inside` is less than 0 in the hole, and the cut follows it. `lip` pulls its edge outwards."""
    for q in faces:
        for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
            d = [inside(p) for p in t]
            keep, edge = [], []
            for k in range(3):
                a, c, u, v = t[k], t[(k + 1) % 3], d[k], d[(k + 1) % 3]
                if u >= 0:
                    keep.append(a)
                if (u >= 0) != (v >= 0):
                    m = a.lerp(c, u / (u - v)) if u >= 0 else c.lerp(a, v / (v - u))
                    keep.append(m)
                    edge.append(m)
            if len(keep) > 2:
                b.face(mat, keep, group="flat")
            if lip and len(edge) == 2 and (edge[0] - edge[1]).length > 1e-3:
                a, c = edge
                b.face(mat, [a, c, c + lip(c), a + lip(a)], group="flat")


def cave_side(b, side):
    """One long wall. The left one has two wide mouths to the sea, with thick edges."""
    ny = round((ROOM["far"] - ROOM["near"]) / 0.95)
    Y = [ROOM["near"] + (ROOM["far"] - ROOM["near"]) * i / ny for i in range(ny + 1)]
    T = [0.375 * (i / 14) ** 1.25 for i in range(15)]
    P = [[vault(t if side > 0 else 1 - t, y) for y in Y] for t in T]
    F = [[P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]][::-side] for i in range(len(T) - 1) for j in range(ny)]
    hole = (lambda p: mouth(p.y, p.z)) if side < 0 else (lambda p: 1)
    rim = lambda p: Vector((-2.6, 0.5 * math.sin(p.z * 1.7), 0.35 + 0.3 * math.sin(p.y * 2.3)))
    opened(b, rock(), F, hole, rim)


def cave_roof(b):
    ny = round((ROOM["far"] - ROOM["near"]) / 1.05)
    Y = [ROOM["near"] + (ROOM["far"] - ROOM["near"]) * i / ny for i in range(ny + 1)]
    # It lies a little over the walls, so that no light comes through where they meet.
    T = [0.35 + 0.3 * i / 14 for i in range(15)]
    P = [[vault(t, y, 1.03) for y in Y] for t in T]
    x0, y0, r = SKYLIGHT
    F = [[P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]] for i in range(14) for j in range(ny)]
    edge = lambda p: r + 0.5 * math.sin(3 * math.atan2(p.y - y0, p.x - x0)) + 0.25 * math.sin(7 * math.atan2(p.y - y0, p.x - x0))
    # A shaft goes up from the hole.
    opened(b, rock(), F, lambda p: math.hypot(p.x - x0, p.y - y0) - edge(p), lambda p: Vector(((p.x - x0) * 0.05, (p.y - y0) * 0.05, 12.0)))


def cave_end(b, far=True):
    """The wall behind the giant, and the one that one comes in from."""
    M = rock()
    y = ROOM["far"] if far else ROOM["near"]
    nx, nz = 24, 13
    P = []
    for i in range(nx + 1):
        row = []
        for j in range(nz + 1):
            x = -15 + 30 * i / nx
            z = 16.5 * j / nz
            bulge = 1.3 * (z / 16) ** 2 + rough(x, 3, z) * 1.0
            row.append(Vector((x, y + (-bulge if far else bulge), z)))
        P.append(row)
    for i in range(nx):
        for j in range(nz):
            q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]
            b.face(M, q if far else q[::-1], group="flat")


# ---- The furnace
DOOR = dict(half=1.02, high=1.62, sill=0.72)


def dome(z):
    """How wide the furnace is at a height."""
    if z < 0.62:
        return 2.72
    t = min(1.0, (z - 0.62) / 3.3)
    return max(0.86, 2.55 * (1 - t**2.35) ** 0.62)


def furnace(b):
    S = stone()
    door = lambda a, z: abs(math.sin(a)) * dome(z) < DOOR["half"] + 0.2 and math.cos(a) > 0 and DOOR["sill"] - 0.1 < z < DOOR["sill"] + DOOR["high"] + 0.05
    turned(b, S, [(2.78, 0), (2.8, 0.5), (2.72, 0.62), (2.55, 0.62)], 32)
    rows = [(dome(z), z) for z in (0.62, 1.05, 1.5, 1.95, 2.4, 2.8, 3.15, 3.45, 3.68)]
    bump = lambda a, z: 1 + 0.018 * math.sin(a * 9 + z * 5) + 0.012 * math.sin(a * 17 - z * 7)
    turned(b, S, rows, 48, skip=door, wave=bump)
    turned(b, S, [(0.98, 3.6), (1.0, 4.0), (0.92, 4.5), (1.02, 4.56), (1.02, 4.86), (0.74, 4.86), (0.7, 4.2)], 24)
    # The arch of the door: stones that stand out, and the deep inside of it.
    n, w, h, z0 = 9, DOOR["half"], DOOR["high"], DOOR["sill"]
    line = [(-w, z0)] + [(-w * math.cos(PI * i / (n - 1)), z0 + h - w + w * math.sin(PI * i / (n - 1))) for i in range(n)] + [(w, z0)]
    out = [(x * 1.36, z0 + (z - z0) * 1.17 if z > z0 else z0 - 0.1) for x, z in line]
    front = lambda x, z: -math.sqrt(max(0.1, (dome(max(0.62, z)) + 0.16) ** 2 - x * x))
    for i in range(len(line) - 1):
        (x0, a0), (x1, a1), (u0, c0), (u1, c1) = line[i], line[i + 1], out[i], out[i + 1]
        f = min(front(u0, c0), front(u1, c1), front(x0, a0), front(x1, a1)) - 0.02
        A, B, C, D = (x0, f, a0), (x1, f, a1), (u1, f + 0.05, c1), (u0, f + 0.05, c0)
        b.face(S, [A, D, C, B][::-1], group="flat")
        b.face(S, [D, C, (u1, f + 0.9, c1), (u0, f + 0.9, c0)], group="flat")
        b.face(plain("#7a3b22", 0.9), [A, B, (x1 * 0.96, -0.5, a1), (x0 * 0.96, -0.5, a0)][::-1], group="flat")
    b.face(plain("#5a2415", 0.9), [(x, -0.5, z) for x, z in line], group="flat")
    # Between the round arch and the square that is left open in the dome.
    ring = [(x, z) for x, z in out if z > z0 + 0.2]
    for (u0, c0), (u1, c1) in zip(ring, ring[1:]):
        far = lambda x, z: (max(-1.6, min(1.6, x * 1.35)), min(z0 + h * 1.36, z0 + (z - z0) * 1.3))
        (v0, e0), (v1, e1) = far(u0, c0), far(u1, c1)
        b.face(S, [(u0, front(u0, c0) + 0.1, c0), (u1, front(u1, c1) + 0.1, c1), (v1, front(v1, e1) + 0.34, e1), (v0, front(v0, e0) + 0.34, e0)], group="flat")
    # The lip that the metal runs over.
    b.box(S, (0, -2.45, 0.36), (3.0, 1.2, 0.72))
    b.box(S, (0, -3.15, 0.31), (1.3, 0.9, 0.62))


CHANNEL = 2.6


def channel(b, length=CHANNEL):
    """A trough of stone, open above, that runs towards us. Its bed is 0.42 high."""
    S = stone()
    for s in (-1, 1):
        for i in range(3):
            q = length / 3
            b.box(S, (s * 0.42, -(i + 0.5) * q, 0.3), (0.34, q * 0.985, 0.6))
    b.box(S, (0, -length / 2, 0.2), (0.6, length, 0.4))


def mould(b):
    """Where the plate is cast: a low square basin."""
    S = stone()
    for x, y, w, d in ((-0.98, 0, 0.4, 2.3), (0.98, 0, 0.4, 2.3), (0, -0.98, 1.6, 0.4), (0.62, 0.98, 0.36, 0.4), (-0.62, 0.98, 0.36, 0.4)):
        b.box(S, (x, y, 0.34), (w, d, 0.68))
    b.box(S, (0, 0, 0.2), (1.7, 1.9, 0.4))


def bellows_stand(b):
    T = timber()
    b.box(T, (0, 0, 0.16), (0.86, 1.2, 0.32))
    b.box(T, (0, 0.72, 0.42), (0.24, 0.5, 0.24))


def bellows(b):
    """One bag of leather between two boards. The game presses it down. It is 0.74 high, and stands on 0."""
    T, H = timber(), hide()
    leaf = lambda w, d: [(math.sin(TAU * i / 16) * w * (1 - 0.18 * math.cos(TAU * i / 16)), -math.cos(TAU * i / 16) * d) for i in range(16)]
    b.slab(T, leaf(0.44, 0.62), 0, 0.09)
    folds = 4
    for i in range(folds * 2):
        z0, z1 = 0.09 + 0.55 * i / (folds * 2), 0.09 + 0.55 * (i + 1) / (folds * 2)
        w0, w1 = (0.93, 0.74) if i % 2 else (0.74, 0.93)
        A, B = leaf(0.44 * w0, 0.62 * w0), leaf(0.44 * w1, 0.62 * w1)
        for k in range(16):
            m = (k + 1) % 16
            b.face(H, [(*A[k], z0), (*A[m], z0), (*B[m], z1), (*B[k], z1)], group="flat")
    b.slab(T, leaf(0.47, 0.66), 0.64, 0.74)
    b.box(T, (0, 0.78, 0.69), (0.16, 0.4, 0.08))


# ---- The workshop
BENCH = (4.4, 1.9, 1.02)


def work_bench(b):
    S = stone()
    w, d, h = BENCH
    r = random.Random(4)
    edge = []
    for (x0, y0), (x1, y1) in (((-w, -d), (w, -d)), ((w, -d), (w, d)), ((w, d), (-w, d)), ((-w, d), (-w, -d))):
        n = 7 if x0 != x1 else 3
        for i in range(n):
            t = i / n
            k = 1 - (0.035 * r.random() if i else 0.03)
            edge.append(((x0 + (x1 - x0) * t) / 2 * k, (y0 + (y1 - y0) * t) / 2 * k))
    b.slab(S, edge, h - 0.24, h)
    for s in (-1, 1):
        b.box(S, (s * w * 0.34, 0, (h - 0.24) / 2), (0.86, d * 0.78, h - 0.24))
    b.box(S, (0, 0.2, 0.3), (w * 0.62, 0.5, 0.6))


def scale_post(b):
    """The post of a pair of scales. Its beam turns in the game, 1.16 above its foot."""
    G = bar_of("gold")
    turned(b, G, [(0.3, 0), (0.29, 0.05), (0.1, 0.1), (0.05, 0.2), (0.045, 0.62), (0.075, 0.68), (0.045, 0.74), (0.04, 1.1), (0.085, 1.17), (0.03, 1.26), (0.05, 1.32), (0.0, 1.38)], 14)


def scale_beam(b):
    G = bar_of("gold")
    arc = [(x, 0, 0.09 * math.cos(x / 0.78 * PI * 0.9) - 0.03) for x in (-0.78, -0.55, -0.3, -0.1, 0.1, 0.3, 0.55, 0.78)]
    limb(b, G, arc, [0.026, 0.03, 0.036, 0.045, 0.045, 0.036, 0.03, 0.026], 8, side=(0, 1, 0))


def scale_pan(b):
    """A pan on its three chains. It hangs from 0 and is 0.72 deep."""
    G = bar_of("gold")
    turned(b, G, [(0.0, -0.74), (0.2, -0.72), (0.33, -0.655), (0.36, -0.63), (0.32, -0.64), (0.19, -0.695), (0.0, -0.71)], 18)
    for i in range(3):
        a = TAU * i / 3 + 0.5
        limb(b, G, [(math.sin(a) * 0.33, -math.cos(a) * 0.33, -0.64), (0, 0, 0)], [0.011, 0.011], 4, ends=False, side=(math.cos(a), math.sin(a), 0))


def ingot(b, kind, at=(0, 0, 0), turn=0.0, size=(0.46, 0.2, 0.13)):
    """A bar, narrower at the top."""
    w, d, h = size
    k = 0.72
    with b.push(*at, turn):
        lo = [(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, d / 2, 0), (-w / 2, d / 2, 0)]
        t = (w - d * (1 - k)) / w
        hi = [(x * t, y * k, h) for x, y, _ in lo]
        M = bar_of(kind)
        b.face(M, hi, group="flat")
        for i in range(4):
            j = (i + 1) % 4
            b.face(M, [lo[i], lo[j], hi[j], hi[i]], group="flat")


SHELF = dict(wide=5.2, deep=1.1, rows=(0.5, 1.42, 2.34, 3.26))


def metal_shelf(b):
    """Four boards, and on each one metal: gold at the bottom, then bronze, tin and copper."""
    T = timber()
    w, d = SHELF["wide"], SHELF["deep"]
    for x in (-w / 2, 0, w / 2):
        for y in (-d / 2 + 0.08, d / 2 - 0.08):
            b.box(T, (x, y, 1.95), (0.17, 0.17, 3.9))
    for z, kind in zip(SHELF["rows"], ("gold", "bronze", "tin", "copper")):
        b.box(T, (0, 0, z - 0.06), (w + 0.1, d, 0.12))
        # Heaps of six bars: three, two and one.
        for k in range(4):
            x0 = -w / 2 + 0.72 + k * (w - 1.44) / 3
            for row, many in enumerate((3, 2, 1)):
                for i in range(many):
                    ingot(b, kind, (x0 + (i - (many - 1) / 2) * 0.25, -0.12, z + row * 0.15), PI / 2, (0.66, 0.24, 0.15))


def wheeled_table(b):
    """Hephaestus made tables with golden wheels, that went by themselves."""
    G = bar_of("gold")
    turned(b, G, [(0.0, 0.84), (0.6, 0.84), (0.66, 0.88), (0.66, 0.94), (0.6, 0.96), (0.0, 0.95)], 24)
    turned(b, G, [(0.05, 0.3), (0.05, 0.85)], 8)
    for i in range(3):
        a = TAU * i / 3
        p = lambda r, z: (math.sin(a) * r, -math.cos(a) * r, z)
        side = (math.cos(a), math.sin(a), 0)
        limb(b, G, [p(0.5, 0.86), p(0.44, 0.66), p(0.3, 0.45), p(0.4, 0.24), p(0.58, 0.16)], [0.045, 0.04, 0.036, 0.036, 0.04], 6, side=side)
        limb(b, G, [p(0.05, 0.4), p(0.3, 0.42)], [0.025, 0.025], 5, side=side)
        x, y, _ = p(0.62, 0)
        u = Vector(side)
        limb(b, G, [Vector((x, y, 0.15)) - u * 0.04, Vector((x, y, 0.15)) + u * 0.04], [0.15, 0.15], 14, side=(0, 0, 1))


def anvil(b):
    I = iron()
    turned(b, timber(), [(0.42, 0), (0.4, 0.5), (0.0, 0.5)], 14)
    b.box(I, (0, 0, 0.56), (0.62, 0.36, 0.12))
    b.box(I, (0, 0, 0.7), (0.34, 0.24, 0.18))
    b.box(I, (0.06, 0, 0.88), (0.86, 0.34, 0.2))
    limb(b, I, [(-0.37, 0, 0.9), (-0.62, 0, 0.93), (-0.84, 0, 0.97)], [(0.15, 0.07), (0.1, 0.05), (0.02, 0.02)], 8, side=(0, 1, 0))


# The hammer: from the middle of its head to the face that strikes, how high its middle lies, and where along x that is.
HAMMER = dict(face=0.165, high=0.09, at=0.3)
STEEL, WOOD, BRONZE = "#6f7688", "#96623a", "#be7e3c"


def hammer(b):
    """Heavy and short: a steel head of eight sides with two bands of bronze, on a handle of ash. It lies on 0, with its
    handle along x and its head across it. In the game it is lifted."""
    H, F, X = HAMMER["high"], HAMMER["face"], HAMMER["at"]
    steel, wood, bronze = plain(STEEL, 0.3), plain(WOOD, 0.6), plain(BRONZE, 0.3)

    def loft(mat, rings, n, along):
        """Rings of `n` points: (radius, place on the axis). The first and the last are closed."""
        rows = []
        for r, t in rings:
            q = [(r * math.cos(TAU * (i + 0.5) / n), r * math.sin(TAU * (i + 0.5) / n)) for i in range(n)]
            rows.append([(X + u, t, H + v) if along == "y" else (t, u, H + v) for u, v in q])
        for lower, upper in zip(rows, rows[1:]):
            for k in range(n):
                m = (k + 1) % n
                b.face(mat, [lower[k], lower[m], upper[m], upper[k]], group="r")
        b.face(mat, list(reversed(rows[0])), group="r")
        b.face(mat, rows[-1], group="r")

    loft(steel, [(0.071, -F), (0.09, -F + 0.02), (0.09, -0.086), (0.077, -0.064), (0.077, 0.064), (0.09, 0.086), (0.09, F - 0.02), (0.071, F)], 8, "y")
    for s in (-1, 1):
        loft(bronze, [(0.08, s * 0.075 - 0.014), (0.095, s * 0.075 - 0.008), (0.095, s * 0.075 + 0.008), (0.08, s * 0.075 + 0.014)], 8, "y")
    # It is a little thicker in the hands, and at its end, so that it can't slip out.
    loft(wood, [(0.0245, -0.165), (0.0245, -0.1), (0.0235, 0.0), (0.0225, 0.1), (0.022, 0.2)], 14, "x")
    loft(bronze, [(0.025, 0.166), (0.031, 0.176), (0.033, 0.226)], 14, "x")
    loft(bronze, [(0.025, -0.196), (0.033, -0.19), (0.033, -0.17), (0.026, -0.16)], 14, "x")


def tongs(b):
    I = iron()
    for s in (-1, 1):
        limb(b, I, [(-0.5, s * 0.12, 0.03), (-0.1, s * 0.04, 0.03), (0.12, -s * 0.04, 0.03), (0.3, -s * 0.09, 0.03), (0.42, -s * 0.01, 0.03)], [0.02, 0.022, 0.026, 0.024, 0.018], 6, side=(0, 0, 1))


def jars(b):
    """Two clay jars for oil and water."""
    C = plain("#b5653c", 0.7)
    for x, y, k in ((0, 0, 1.0), (0.72, 0.3, 0.74)):
        turned(b, C, [(0.16 * k, 0), (0.36 * k, 0.4 * k), (0.4 * k, 0.72 * k), (0.2 * k, 1.05 * k), (0.15 * k, 1.16 * k), (0.23 * k, 1.28 * k), (0.12 * k, 1.27 * k)], 16, at=(x, y))
        for s in (-1, 1):
            limb(b, C, [(x + s * 0.16 * k, y, 1.14 * k), (x + s * 0.36 * k, y, 1.08 * k), (x + s * 0.36 * k, y, 0.86 * k)], [0.03 * k] * 3, 5, side=(0, 1, 0))


def scaffold(b, floors=3, w=3.0, d=2.0, step=2.7):
    """Poles, boards and a ladder."""
    T = timber()
    H = floors * step
    for x in (-w / 2, w / 2):
        for y in (-d / 2, d / 2):
            b.box(T, (x, y, (H + 0.9) / 2), (0.16, 0.16, H + 0.9))
    for f in range(1, floors + 1):
        z = f * step
        b.box(T, (0, 0, z), (w + 0.5, d + 0.3, 0.12))
        for y in (-d / 2, d / 2):
            b.box(T, (0, y, z - 0.16), (w + 0.6, 0.12, 0.16))
        long = math.hypot(w, step)
        s = 1 if f % 2 else -1
        for y in (-d / 2 - 0.06, d / 2 + 0.06):
            b.box(T, (0, y, z - step / 2), (long * 0.98, 0.09, 0.12), (0, -s * math.atan2(step, w), 0))
    for y in (-d / 2, d / 2):
        b.box(T, (0, y, H + 0.8), (w + 0.2, 0.09, 0.1))
    with b.push(0.2, -d / 2 - 0.55, 0, 0, -0.17):
        ladder(b, step * 1.08)


def ladder(b, h=3.0):
    T = timber()
    for s in (-1, 1):
        b.box(T, (s * 0.27, 0, h / 2), (0.08, 0.08, h))
    for i in range(int(h / 0.36)):
        b.box(T, (0, 0, 0.3 + i * 0.36), (0.5, 0.06, 0.06))


def lifting_crane(b, h=10.5):
    """One mast, one arm, a rope and a hook."""
    T = timber()
    b.box(T, (0, 0, h / 2), (0.4, 0.4, h))
    for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        b.box(T, (x * 0.7, y * 0.7, 0.7), (0.2 + abs(x) * 0.1, 0.2 + abs(y) * 0.1, 1.9), (0.7 * y, -0.7 * x, 0))
    limb(b, T, [(-1.0, 0, h - 1.3), (4.4, 0, h + 1.9)], [0.19, 0.16], 6, side=(0, 1, 0))
    limb(b, T, [(0, 0, h - 3.6), (2.2, 0, h + 0.5)], [0.13, 0.13], 6, side=(0, 1, 0))
    R = plain("#b89868", 0.9)
    limb(b, R, [(4.2, 0, h + 1.7), (4.2, 0, h - 2.4)], [0.05, 0.05], 5, side=(0, 1, 0))
    turned(b, iron(), [(0.05, h - 2.9), (0.17, h - 2.7), (0.17, h - 2.5), (0.05, h - 2.35)], 8, at=(4.2, 0))


def cave_lamp(b):
    """A bowl of fire on three legs."""
    B = bronze()
    turned(b, B, [(0.0, 1.32), (0.22, 1.36), (0.44, 1.56), (0.48, 1.7), (0.4, 1.7), (0.2, 1.5), (0.0, 1.46)], 18)
    for i in range(3):
        a = TAU * i / 3 + 0.3
        p = lambda r, z: (math.sin(a) * r, -math.cos(a) * r, z)
        limb(b, B, [p(0.42, 0), p(0.26, 0.7), p(0.3, 1.48)], [0.05, 0.035, 0.03], 6, side=(math.cos(a), math.sin(a), 0))


# ---- Talos, the bronze giant who guards Crete. He sits, 13 metres high, and eight of his parts are missing at first
def _torso(b, m, k=0.0):
    round_limb(b, m, [(0, 0.1, 6.1), (0, 0.0, 7.0), (0, -0.1, 8.0), (0, 0.0, 8.9), (0, 0.05, 9.5)], [(1.62 + k, 1.0 + k), (1.95 + k, 1.15 + k), (2.3 + k, 1.3 + k), (2.35 + k, 1.2 + k), (1.5 + k, 0.85 + k)], 18)
    # Two broad plates over his chest, square like armour.
    for s in (-1, 1):
        limb(b, m, [(s * 1.0, -1.05, 7.75), (s * 1.02, -1.18, 7.95), (s * 1.06, -1.16, 8.7), (s * 1.08, -0.86, 9.25)], [(0.86, 0.12), (0.98, 0.3), (1.02, 0.3), (0.86, 0.12)], 14)


def _belly(b, m, k=0.0):
    round_limb(b, m, [(0, 0.05, 4.7), (0, 0.0, 5.4), (0, 0.0, 6.2)], [(1.5 + k, 0.98 + k), (1.42 + k, 0.92 + k), (1.56 + k, 0.98 + k)], 18)


def _hips(b, m):
    round_limb(b, m, [(0, 0.1, 4.15), (0, 0.0, 4.9)], [(1.95, 1.3), (1.72, 1.15)], 18)
    # The cloth between his knees.
    n = 8
    for i in range(n):
        x0, x1 = -1.5 + 3.0 * i / n, -1.5 + 3.0 * (i + 1) / n
        fold = lambda x: 0.12 * math.sin(x * 6)
        P = [(x, y + fold(x), z) for x in (x0, x1) for y, z in ((-1.0, 4.95), (-2.9, 4.95 - 0.35 * (1 - (x / 1.5) ** 2)), (-3.15, 3.7 + 0.5 * (x / 1.5) ** 2))]
        for j in (0, 1):
            q = [P[j], P[j + 1], P[3 + j + 1], P[3 + j]]
            b.face(m, q, group="flat")


def _thigh(b, m, s, k=0.0):
    round_limb(b, m, [(s * 1.2, -0.3, 4.75), (s * 1.45, -2.2, 4.95), (s * 1.62, -3.9, 4.95)], [(0.98 + k, 0.95 + k), (0.92 + k, 0.9 + k), (0.82 + k, 0.82 + k)], 14)


def _shin(b, m, s, k=0.0):
    x = s * 1.66
    round_limb(b, m, [(x, -4.0, 4.9), (x, -4.12, 3.9), (x, -3.95, 2.9), (x, -4.0, 1.7), (x, -4.05, 1.0)], [(0.86 + k, 0.86 + k), (0.76 + k, 0.8 + k), (0.74 + k, 0.84 + k), (0.5 + k, 0.55 + k), (0.46 + k, 0.52 + k)], 14)
    round_limb(b, m, [(x, -4.55, 5.0), (x, -4.72, 4.55)], [(0.62 + k, 0.36 + k), (0.5 + k, 0.3 + k)], 10)


def _foot(b, m, s, k=0.0):
    x = s * 1.66
    limb(b, m, [(x, -3.3, 0.42), (x, -4.2, 0.62), (x, -5.1, 0.46), (x + s * 0.05, -5.8, 0.3)], [(0.46 + k, 0.42), (0.55 + k, 0.62), (0.66 + k, 0.46), (0.66 + k, 0.28)], 12)
    for i in range(5):
        t = x + s * 0.05 + s * (0.5 - i * 0.255)
        round_limb(b, m, [(t, -5.7, 0.24), (t, -6.12 - 0.1 * (i > 2), 0.2)], [0.17 + 0.012 * i, 0.15 + 0.014 * i], 8)
    b.box(m, (x, -4.6, 0.06), (1.42 + 2 * k, 2.9, 0.12))


def _shoulder(b, m, s, k=0.0):
    round_limb(b, m, [(s * 2.2, 0.0, 9.5), (s * 2.75, -0.02, 9.25), (s * 3.0, -0.04, 8.75)], [(0.7 + k, 0.8 + k), (0.86 + k, 0.92 + k), (0.8 + k, 0.86 + k)], 14, side=(0, 1, 0))


# Viewed from the front: the left arm rests on his knee, and the right one is up in the air
ELBOW, WRIST = (-3.75, -0.9, 6.85), (-2.35, -2.75, 6.05)
ELBOW_UP, WRIST_UP = (4.45, -0.5, 8.15), (4.2, -1.1, 10.5)


def _upper(b, m, elbow, k=0.0):
    s = math.copysign(1, elbow[0])
    top = Vector((s * 2.85, -0.03, 8.85))
    e = Vector(elbow)
    round_limb(b, m, [top, top.lerp(e, 0.5), e], [0.66 + k, 0.68 + k, 0.54 + k], 14, side=(0, 1, 0))


def _fore(b, m, elbow, wrist, k=0.0):
    e, w = Vector(elbow), Vector(wrist)
    round_limb(b, m, [e, e.lerp(w, 0.4), w], [0.58 + k, 0.6 + k, 0.4 + k], 14, side=(0, 1, 0))


def _hand(b, m, wrist, up, k=0.0):
    x, y, z = wrist
    if up:
        round_limb(b, m, [(x, y, z + 0.1), (x - 0.04, y - 0.02, z + 0.62), (x - 0.06, y, z + 1.0)], [(0.36 + k, 0.24 + k), (0.56 + k, 0.27 + k), (0.54 + k, 0.24 + k)], 12)
        for i, long in enumerate((0.78, 0.92, 0.86, 0.68)):
            t = x - 0.46 + i * 0.27
            round_limb(b, m, [(t, y, z + 1.05), (t + (i - 1.5) * 0.06, y - 0.05, z + 1.1 + long * 0.55), (t + (i - 1.5) * 0.12, y - 0.16, z + 1.05 + long)], [0.145 + k, 0.135 + k, 0.115 + k], 8)
        round_limb(b, m, [(x + 0.42, y - 0.05, z + 0.42), (x + 0.82, y - 0.16, z + 0.8), (x + 0.92, y - 0.22, z + 1.12)], [0.17 + k, 0.15 + k, 0.12 + k], 8)
        return
    round_limb(b, m, [(x, y, z), (x + 0.18, y - 0.5, z - 0.12), (x + 0.26, y - 0.86, z - 0.16)], [(0.36 + k, 0.26 + k), (0.54 + k, 0.24 + k), (0.52 + k, 0.2 + k)], 12)
    for i, long in enumerate((0.62, 0.78, 0.74, 0.58)):
        t = x + 0.26 - 0.4 + i * 0.265
        round_limb(b, m, [(t, y - 0.9, z - 0.16), (t + (i - 1.5) * 0.04, y - 0.95 - long * 0.6, z - 0.2), (t + (i - 1.5) * 0.06, y - 0.95 - long, z - 0.42)], [0.14 + k, 0.13 + k, 0.11 + k], 8)
    round_limb(b, m, [(x + 0.55, y - 0.3, z - 0.1), (x + 0.86, y - 0.72, z - 0.22)], [0.16 + k, 0.13 + k], 8)


def _neck(b, m):
    round_limb(b, m, [(0, 0.0, 9.6), (0, -0.05, 10.5)], [(0.62, 0.6), (0.56, 0.56)], 12)


def _head(b, m, k=0.0):
    round_limb(b, m, [(0, -0.25, 10.55), (0, -0.2, 11.1), (0, -0.05, 11.7), (0, 0.02, 12.2)], [(0.55 + k, 0.56 + k), (0.8 + k, 0.86 + k), (0.9 + k, 1.0 + k), (0.78 + k, 0.86 + k)], 18)


def _face(b, m, k=0.05):
    """A helmet with a crest, and under it a kind face."""
    _head(b, m, k)
    round_limb(b, m, [(0, -1.06, 11.62), (0, -1.26, 11.25), (0, -1.2, 11.12)], [(0.12, 0.1), (0.17, 0.15), (0.19, 0.12)], 8)
    limb(b, m, [(-0.92, -0.38, 11.78), (-0.5, -0.98, 11.82), (0, -1.16, 11.86), (0.5, -0.98, 11.82), (0.92, -0.38, 11.78)], [(0.12, 0.09)] * 5, 8, side=(0, 0, 1))
    P = [(0, 0.95 * math.cos(t) * 1.02, 11.75 + 1.12 * math.sin(t)) for t in [PI * (0.16 + 0.74 * i / 10) for i in range(11)]]
    limb(b, m, [(x, y, z + 0.14) for x, y, z in P], [(0.13, 0.3)] * 11, 8)
    for s in (-1, 1):
        round_limb(b, m, [(s * 0.96, -0.1, 11.6), (s * 0.98, -0.2, 11.2)], [(0.1, 0.24), (0.09, 0.2)], 8)


def talos_seat(b):
    S = marble()
    b.box(S, (0, 1.0, 1.7), (5.0, 4.0, 3.4))
    b.box(S, (0, 0.8, 0.25), (5.8, 5.0, 0.5))


def talos_body(b):
    """What is ready from the first day: his chest, his hips, his right leg."""
    m = bronze()
    _hips(b, m)
    _torso(b, m)
    _neck(b, frame())
    _thigh(b, m, 1)
    _shin(b, m, 1)
    _foot(b, m, 1)
    _shoulder(b, m, 1)
    _upper(b, m, ELBOW_UP)


def talos_arm(b):
    """The arm that waves. It turns at the elbow: see ELBOW_UP."""
    m = bronze()
    _fore(b, m, ELBOW_UP, WRIST_UP)
    _hand(b, m, WRIST_UP, True)


# The eight parts, in the order that they are made. Each one is first only a frame of bars
PLATES = {
    "foot": lambda b, m, k: _foot(b, m, -1, k),
    "shin": lambda b, m, k: _shin(b, m, -1, k),
    "thigh": lambda b, m, k: _thigh(b, m, -1, k),
    "belly": lambda b, m, k: _belly(b, m, k),
    "shoulder": lambda b, m, k: _shoulder(b, m, -1, k),
    "upper": lambda b, m, k: _upper(b, m, ELBOW, k),
    "fore": lambda b, m, k: (_fore(b, m, ELBOW, WRIST, k), _hand(b, m, WRIST, False, k)),
    "face": lambda b, m, k: _face(b, m) if k else _head(b, m),
}
talos_plate = lambda name: lambda b: PLATES[name](b, bronze(), 0.05)
talos_frame = lambda name: lambda b: PLATES[name](b, frame(), 0.0)

PARTS = {
    "greek-column": (column, "thing", None),
    "greek-beam": (architrave, "thing", None),
    "balustrade": (balustrade, "thing", None),
    "cave-left": (lambda b: cave_side(b, -1), "house", None),
    "cave-right": (lambda b: cave_side(b, 1), "house", None),
    "cave-roof": (cave_roof, "house", None),
    "cave-back": (cave_end, "house", None),
    "cave-front": (lambda b: cave_end(b, False), "house", None),
    "forge-furnace": (furnace, "thing", None),
    "casting-channel": (channel, "thing", None),
    "casting-mould": (mould, "thing", None),
    "bellows-stand": (bellows_stand, "thing", None),
    "bellows": (bellows, "thing", None),
    "work-bench": (work_bench, "thing", None),
    "scale-post": (scale_post, "thing", None),
    "scale-beam": (scale_beam, "thing", None),
    "scale-pan": (scale_pan, "thing", None),
    **{f"bar-{k}": (lambda b, k=k: ingot(b, k), "thing", None) for k in METALS},
    "metal-shelf": (metal_shelf, "thing", None),
    "wheeled-table": (wheeled_table, "thing", None),
    "anvil": (anvil, "thing", None),
    "smith-hammer": (hammer, "thing", None),
    "smith-tongs": (tongs, "thing", None),
    "clay-jars": (jars, "thing", None),
    "scaffold": (scaffold, "thing", None),
    "lifting-crane": (lifting_crane, "thing", None),
    "cave-lamp": (cave_lamp, "thing", None),
    "talos-seat": (talos_seat, "thing", None),
    "talos-body": (talos_body, "thing", None),
    "talos-arm": (talos_arm, "thing", None),
    **{f"talos-plate-{k}": (talos_plate(k), "thing", None) for k in PLATES},
    **{f"talos-frame-{k}": (talos_frame(k), "thing", None) for k in PLATES},
}
