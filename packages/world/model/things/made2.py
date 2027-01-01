"""The things of the other shelves that are our own design."""

from made import *


def outward(m):
    """turns a body that is inside out, also when it is open at an end"""
    if (
        np.einsum(
            "ij,ij->i",
            m.triangles_center - m.centroid,
            np.cross(m.triangles[:, 1] - m.triangles[:, 0], m.triangles[:, 2] - m.triangles[:, 0]),
        ).sum()
        < 0
    ):
        m.invert()
    return m


MADE2 = {}


def made(f):
    MADE2[f.__name__.strip("_")] = f
    return f


def paint(h, f=8, k=0.12, seed=3):
    c = hexc(h)
    return lambda p, n: c * (1 + k * noise(p, f, seed, 2))[:, None]


@made
def cheese():
    # a wedge with holes that go in
    a = np.linspace(-0.42, 0.42, 9)
    R = 0.95
    V = [(0, 0, 0), (0, 0.42, 0)]
    for t in a:
        V += [(R * np.sin(t), 0, R * np.cos(t)), (R * np.sin(t), 0.42, R * np.cos(t))]
    F = []
    n = len(a)
    for i in range(n - 1):
        x = 2 + 2 * i
        F += [[x, x + 2, x + 3], [x, x + 3, x + 1], [0, x + 2, x], [1, x + 1, x + 3]]
    F += [[0, 2, 3], [0, 3, 1], [0, 2 * n + 1, 2 * n], [0, 1, 2 * n + 1]]
    m = T.Trimesh(V, F, process=False)
    m.fix_normals()
    holes = [
        (0.30, 0.3, 1, 0.075),
        (0.62, 0.17, 1, 0.1),
        (0.8, 0.33, 1, 0.05),
        (0.34, 0.1, 1, 0.045),
        (0.33, 0.26, -1, 0.08),
        (0.66, 0.3, -1, 0.06),
        (0.7, 0.12, -1, 0.085),
        (0.4, 0.1, -1, 0.04),
    ]
    top = [(0.05, 0.72, 0.09), (-0.13, 0.5, 0.06), (0.16, 0.5, 0.05), (-0.18, 0.78, 0.05), (0, 0.3, 0.045)]

    def c(p, n):
        y, rind, dk, lt = map(hexc, ("#f5c33b", "#e08a2b", "#b9741d", "#ffdc6e"))
        o = np.tile(y, (len(p), 1))
        r = np.hypot(p[:, 0], p[:, 2])
        back = (r > R * 0.96) & (abs(n[:, 1]) < 0.5)
        o[back] = rind
        an = np.arctan2(p[:, 0], p[:, 2])
        for q, h, s, w in holes:
            f = (abs(n[:, 1]) < 0.5) & (r < R * 0.95) & (np.sign(an) == s)
            d = np.hypot(r - q, (p[:, 1] - h)) / w
            o[f & (d < 1)] = dk
            o[f & (d < 1) & ((p[:, 1] - h) / w < -0.25)] = rind * 0.5 + y * 0.5
        for x, z, w in top:
            f = n[:, 1] > 0.5
            d = np.hypot(p[:, 0] - x, (p[:, 2] - z)) / w
            o[f & (d < 1)] = dk
            o[f & (d < 1) & ((p[:, 2] - z) / w > 0.2)] = rind * 0.5 + y * 0.5
        o[(r > R * 0.965) & (n[:, 1] > 0.5)] = rind
        return o * (1 + 0.05 * noise(p, 7, 2, 2))[:, None]

    return built([Part(m, c)]), dict(turn=(0, 112, 0), ink=40, faces=300, angle=40)


@made
def carrot():
    prof = [
        (0, 0),
        (0.022, 0.02),
        (0.05, 0.14),
        (0.078, 0.3),
        (0.105, 0.48),
        (0.125, 0.6),
        (0.118, 0.67),
        (0.07, 0.70),
        (0, 0.70),
    ]
    b = turned(prof, 16)

    def c(p, n):
        o = np.tile(hexc("#f0832a"), (len(p), 1))
        a = np.arctan2(p[:, 2], p[:, 0])
        s = np.sin(p[:, 1] * 46 + 2.2 * np.sin(a * 2 + p[:, 1] * 9))
        g = (s > 0.9) & (np.sin(a * 1.5 + np.floor(p[:, 1] * 7.3) * 2) > 0.1)
        o[g] = hexc("#b9531a")
        o[p[:, 1] > 0.675] = hexc("#c8651f")
        return o * (1 + 0.06 * noise(p, 6, 2, 2))[:, None]

    P = [Part(b, c)]
    gr = lambda p, n: mix(
        np.tile(hexc("#2f7a3c"), (len(p), 1)),
        hexc("#8cc152"),
        np.clip((p[:, 1] - 0.72) / 0.3 + 0.25 * noise(p, 20, 2), 0, 1),
    )
    rng = np.random.default_rng(3)
    for i in range(7):
        t = i * 2.4
        l = 0.06 + 0.1 * (i > 0) + 0.03 * rng.random()
        q = np.array([l * np.cos(t), 0.34 - 0.06 * (i > 3), l * np.sin(t)])
        path = [(0, 0.69, 0), (q[0] * 0.35, 0.69 + q[1] * 0.5, q[2] * 0.35), (q[0], 0.69 + q[1], q[2])]
        P.append(Part(tube(path, [0.014, 0.012, 0.006], 5), "#5d9a3e"))
        for k in (0.5, 0.72, 0.95):
            P.append(
                Part(
                    blob(
                        (q[0] * k, 0.69 + q[1] * k, q[2] * k),
                        0.055 - 0.018 * (k > 0.9),
                        i * 3 + int(k * 10),
                        1,
                        1.25,
                        0.3,
                    ),
                    gr,
                )
            )
    return built(P), dict(turn=(0, 0, -28), faces=1300, angle=60)


@made
def corn():
    prof = [
        (0, 0),
        (0.05, 0.0),
        (0.105, 0.06),
        (0.13, 0.2),
        (0.135, 0.4),
        (0.12, 0.62),
        (0.085, 0.8),
        (0.04, 0.9),
        (0, 0.92),
    ]
    b = turned(prof, 18)

    def c(p, n):
        a = np.arctan2(p[:, 2], p[:, 0]) / (2 * np.pi) * 16
        y = p[:, 1] * 21 + 0.5 * (np.floor(a) % 2)
        d = np.maximum(abs(a % 1 - 0.5), abs(y % 1 - 0.5))
        r = np.hypot((a % 1 - 0.5), (y % 1 - 0.5))
        o = np.tile(hexc("#f7c52e"), (len(p), 1))
        o[r < 0.2] = hexc("#ffe480")
        o[d > 0.41] = hexc("#c98516")
        return o

    P = [Part(b, c)]
    gr = lambda p, n: mix(
        np.tile(hexc("#3f8a3a"), (len(p), 1)),
        hexc("#a9d062"),
        np.clip(p[:, 1] * 0.9 + 0.35 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 26), 0, 1),
    )
    for t, l, w, out in ((0.5, 0.74, 0.95, 0.20), (2.6, 0.66, 1.0, 0.24), (4.5, 0.70, 0.95, 0.16)):

        def f(u, v, t=t, l=l, w=w, out=out):
            k = np.sin(np.pi * np.minimum(1, v * 0.55 + 0.45)) ** 0.8
            an = t + (u - 0.5) * 2 * w * np.maximum(0.02, (1 - v**2.2))
            r = 0.125 + 0.03 * v + out * np.maximum(0, v - 0.45) ** 1.5 * 2.2 - 0.10 * np.maximum(0, 0.12 - v) / 0.12
            return (r * np.cos(an), -0.03 + l * v, r * np.sin(an))

        P.append(Part(grid(f, 7, 8, 0.014), gr))
    P.append(Part(tube([(0, -0.12, 0), (0, 0.03, 0)], [0.035, 0.05], 8), "#8fb354"))
    return built(P), dict(turn=(0, 20, -16), faces=1100, angle=45)


@made
def sandwich():
    def slab(y0, y1, k=1.0, wav=0, seed=0):
        q = np.array([(-0.5, 0.28), (0.5, 0.28), (0, -0.3)]) * k
        if not wav:
            pts = q
        else:
            pts = []
            for a, b in zip(q, np.roll(q, -1, 0)):
                for t in np.linspace(0, 1, 7)[:-1]:
                    pts.append(a * (1 - t) + b * t)
            pts = np.array(pts)
        rng = np.random.default_rng(seed)
        n = len(pts)
        d = wav * np.sin(np.arange(n) * 2.6) * 1.0
        pts = pts * (1 + wav * rng.random((n, 1)))
        V = (
            [(x, y0 + d[i], z) for i, (x, z) in enumerate(pts)]
            + [(x, y1 + d[i], z) for i, (x, z) in enumerate(pts)]
            + [(0, y0, 0), (0, y1, 0)]
        )
        F = []
        for i in range(n):
            j = (i + 1) % n
            F += [[i, j, n + j], [i, n + j, n + i], [2 * n, j, i], [2 * n + 1, n + i, n + j]]
        m = T.Trimesh(V, F, process=False)
        m.fix_normals()
        return m

    def bread(p, n):
        cr, cu, sp = map(hexc, ("#f6e3b8", "#b8742f", "#dcae6a"))
        o = np.tile(cr, (len(p), 1))
        cut = p[:, 2] > 0.27
        top = abs(n[:, 1]) > 0.6
        o[~cut & ~top] = cu
        e = np.minimum((p[:, 2] + 0.3) * 0.5 + 0 * p[:, 0], 1)
        edge = np.minimum(0.86 * (p[:, 2] + 0.3) * 0.5 - 0.5 * abs(p[:, 0]) * 0.86 + 0, 1)
        o[top & (edge < 0.045)] = cu
        s = noise(p, 38, 6, 2)
        o[(s > 0.5) & ~(~cut & ~top)] = sp
        return o

    P = [
        Part(slab(0, 0.11), bread),
        Part(slab(0.28, 0.39), bread),
        Part(slab(0.11, 0.145, 1.1, 0.03, 1), "#6fb043"),
        Part(slab(0.15, 0.185, 1.0), "#d9473a"),
        Part(slab(0.187, 0.215, 1.03), "#f5b932"),
        Part(slab(0.217, 0.245, 0.98), "#e79a8e"),
        Part(slab(0.245, 0.278, 1.1, 0.03, 5), "#8cc850"),
    ]
    return built(P), dict(turn=(0, 24, 0), ink=40, faces=700, angle=35)


@made
def monkey():
    fur, lt, dk = map(hexc, ("#8a5530", "#eebd8c", "#3a2116"))
    coat = (
        lambda p, n: fur * (1 + 0.16 * noise(p, 9, 3, 2) + 0.05 * np.sin(p[:, 1] * 90 + noise(p, 14, 2) * 6))[:, None]
    )
    skin = lambda p, n: lt * (1 + 0.05 * noise(p, 6, 3, 2))[:, None]

    def head(p, n):
        o = coat(p, n)
        x, y, z = p[:, 0], p[:, 1] - 0.74, p[:, 2]
        f = z > 0.05
        d = np.minimum(np.hypot((abs(x) - 0.062) / 0.075, (y - 0.02) / 0.09), np.hypot(x / 0.11, (y + 0.075) / 0.07))
        o[f & (d < 1)] = lt
        e = np.hypot((abs(x) - 0.062) / 0.026, (y - 0.025) / 0.034)
        o[f & (e < 1)] = dk
        g = np.hypot((abs(x) - 0.053) / 0.008, (y - 0.038) / 0.010)
        o[f & (g < 1)] = 1
        return o

    def muz(p, n):
        o = skin(p, n)
        x, y = p[:, 0], p[:, 1] - 0.665
        f = n[:, 2] > 0.1
        o[f & (abs(y + 0.018 - 4.2 * x**2) < 0.0065) & (abs(x) < 0.062)] = dk
        o[f & (np.hypot((abs(x) - 0.017) / 0.008, (y - 0.032) / 0.007) < 1)] = dk
        return o

    def tum(p, n):
        o = coat(p, n)
        o[(np.hypot(p[:, 0] / 0.115, (p[:, 1] - 0.33) / 0.17) < 1) & (p[:, 2] > 0.02)] = lt
        return o

    S = lambda at, r, c, s=2: Part(
        (lambda m: (setattr(m, "vertices", m.vertices * r + at), m)[1])(C.icosphere(s, 1.0)), c
    )
    P = [
        S((0, 0.35, 0), (0.175, 0.27, 0.15), tum, 3),
        S((0, 0.74, 0.02), (0.17, 0.165, 0.15), head, 3),
        S((0, 0.665, 0.135), (0.085, 0.06, 0.065), muz),
    ]
    for s in (1, -1):
        P += [
            S((s * 0.175, 0.75, 0), (0.06, 0.07, 0.03), skin),
            Part(
                tube([(s * 0.12, 0.47, 0.02), (s * 0.25, 0.37, 0.07), (s * 0.2, 0.2, 0.19)], [0.06, 0.045, 0.04], 8),
                coat,
            ),
            S((s * 0.19, 0.165, 0.2), (0.05, 0.045, 0.05), skin),
            Part(
                tube([(s * 0.09, 0.17, 0.02), (s * 0.23, 0.19, 0.17), (s * 0.2, 0.05, 0.2)], [0.08, 0.065, 0.05], 8),
                coat,
            ),
            S((s * 0.2, 0.035, 0.25), (0.055, 0.035, 0.095), skin),
        ]
    P.append(
        Part(
            tube(
                [
                    (0, 0.13, -0.1),
                    (0.13, 0.08, -0.28),
                    (0.31, 0.16, -0.3),
                    (0.38, 0.38, -0.24),
                    (0.3, 0.52, -0.22),
                    (0.22, 0.47, -0.22),
                    (0.26, 0.4, -0.22),
                ],
                [0.035, 0.034, 0.032, 0.03, 0.028, 0.026, 0.022],
                7,
            ),
            coat,
        )
    )
    return built(P), dict(turn=(0, -24, 0), faces=1400, angle=70)


def ball_(at, r, c, s=2):
    m = C.icosphere(s, 1.0)
    m.vertices = m.vertices * r + at
    return Part(m, c)


def lay(m, x=0, y=0, z=0):
    m.apply_transform(TT.euler_matrix(*np.radians((x, y, z))))
    return m


@made
def clock():
    R = 0.5
    rim = lay(
        turned(
            [
                (0, -0.05),
                (R * 0.97, -0.05),
                (R, -0.03),
                (R, 0.05),
                (R * 0.97, 0.075),
                (R * 0.87, 0.075),
                (R * 0.86, 0.045),
                (0, 0.045),
            ],
            30,
        ),
        90,
    )

    def c(p, n):
        x, y = p[:, 0], p[:, 1]
        r = np.hypot(x, y)
        o = np.tile(hexc("#c23f33"), (len(p), 1))
        f = (r < R * 0.865) & (p[:, 2] > 0)
        o[f] = hexc("#fbf3df")
        a = np.arctan2(x, y) % (2 * np.pi)
        t = (a + np.pi / 60) % (np.pi / 30)
        big = (a + np.pi / 24) % (np.pi / 6) - np.pi / 24
        o[f & (r > R * 0.74) & (r < R * 0.82) & (abs(t - np.pi / 60) * r < 0.004)] = hexc("#8a7a68")
        four = (a + 0.3) % (np.pi / 2) - 0.3
        o[f & (r > R * 0.64) & (r < R * 0.82) & (abs(big) * r < 0.011)] = hexc("#3a2a25")
        o[f & (r > R * 0.58) & (r < R * 0.82) & (abs(four) * r < 0.018)] = hexc("#3a2a25")
        return o

    hand = lambda a, l, w, z: (lambda m: m.apply_transform(TT.rotation_matrix(-np.radians(a), [0, 0, 1])))(
        box(w, l, 0.018, (0, l / 2 - 0.05, z))
    )
    return built(
        [
            Part(rim, c),
            Part(hand(305, 0.27, 0.034, 0.07), "#2d2422"),
            Part(hand(60, 0.38, 0.024, 0.085), "#2d2422"),
            Part(lay(turned([(0, 0.05), (0.035, 0.05), (0.035, 0.105), (0, 0.11)], 12), 90), "#d9a441"),
        ]
    ), dict(turn=(0, -24, 0), faces=560, angle=40)


@made
def glass():
    def c(p, n):
        r = np.hypot(p[:, 0], p[:, 2])
        y = p[:, 1]
        a = np.arctan2(p[:, 2], p[:, 0])
        o = np.tile(hexc("#cfeaf2"), (len(p), 1))
        w = y < 0.66
        o[w] = hexc("#63b9dd")
        o[(y < 0.66) & (y > 0.635)] = hexc("#e9f8fc")
        o[y < 0.06] = hexc("#a9d5e4")
        o[y > 0.965] = hexc("#f6fdff")
        for t, d in ((1.95, 0.10), (2.3, 0.04)):
            o[(abs(a - t) < d) & (y > 0.12) & (y < 0.9) & (n[:, 1] < 0.5)] = hexc("#f2fcff")
        for s in range(3):
            o[(abs(a - s * 2.1 - 0.2) < 0.03) & (y > 0.1) & (y < 0.58)] = hexc("#8fd0e8")
        top = (n[:, 1] > 0.7) & (y > 0.5) & (y < 0.8)
        o[top] = hexc("#8fd6ec")
        return o

    b = turned(
        [
            (0, 0),
            (0.245, 0),
            (0.265, 0.03),
            (0.33, 0.98),
            (0.335, 1.0),
            (0.31, 1.0),
            (0.305, 0.97),
            (0.288, 0.665),
            (0, 0.665),
        ],
        22,
    )
    return built([Part(b, c)]), dict(faces=420, angle=50, turn=(0, 0, 0))


@made
def empty():
    """The same glass, after somebody drank the water."""

    def c(p, n):
        r = np.hypot(p[:, 0], p[:, 2])
        y = p[:, 1]
        a = np.arctan2(p[:, 2], p[:, 0])
        o = np.tile(hexc("#9dbfcb"), (len(p), 1))
        inside = (r < 0.302) & (r < 0.24 + 0.07 * y)
        o[inside] = hexc("#6f97a6")
        # A little milk is left at the bottom, and where it ran down.
        o[(y < 0.15) & (n[:, 1] < 0.5)] = hexc("#fbf7ec")
        o[(y < 0.15 + 0.5 * np.clip(1 - 9 * abs(a - 1.2), 0, 1)) & (n[:, 1] < 0.5)] = hexc("#fbf7ec")
        o[y < 0.045] = hexc("#7ea5b3")
        o[y > 0.955] = hexc("#f6fdff")
        for t, d in ((1.95, 0.08), (2.25, 0.035)):
            o[(abs(a - t) < d) & (y > 0.2) & (y < 0.9) & ~inside] = hexc("#f2fcff")
        return o

    b = turned(
        [
            (0, 0),
            (0.245, 0),
            (0.265, 0.03),
            (0.33, 0.98),
            (0.335, 1.0),
            (0.31, 1.0),
            (0.3, 0.97),
            (0.235, 0.07),
            (0, 0.07),
        ],
        22,
    )
    return built([Part(b, c)]), dict(faces=420, angle=50, turn=(0, 0, 0))


@made
def full():
    """The same glass, with milk in it."""

    def c(p, n):
        r = np.hypot(p[:, 0], p[:, 2])
        y = p[:, 1]
        a = np.arctan2(p[:, 2], p[:, 0])
        o = np.tile(hexc("#9dbfcb"), (len(p), 1))
        o[y < 0.85] = hexc("#fbf7ec")
        o[(r < 0.302) & (n[:, 1] > 0.5)] = hexc("#fffdf6")
        o[y < 0.045] = hexc("#7ea5b3")
        o[y > 0.955] = hexc("#f6fdff")
        return o

    b = turned(
        [(0, 0), (0.245, 0), (0.265, 0.03), (0.33, 0.98), (0.335, 1.0), (0.31, 1.0), (0.305, 0.97), (0.3, 0.86), (0, 0.86)],
        22,
    )
    return built([Part(b, c)]), dict(faces=420, angle=50, turn=(0, 0, 0))


@made
def planter():
    """A box of planks with soil in it, and a hollow where something is about to grow."""

    def wood(p, n):
        plank = np.floor(p[:, 1] / 0.145)
        o = hexc("#b9793f") * (1 + 0.06 * np.sin(plank * 2.4) + 0.06 * noise(p * [1, 6, 1], 5, 3, 2))[:, None]
        o[abs(p[:, 1] / 0.145 - np.round(p[:, 1] / 0.145)) < 0.05] = hexc("#6d4020")
        o[n[:, 1] > 0.6] = hexc("#d59a5c")
        return o

    def soil(p, n):
        o = hexc("#5a3a26") * (1 + 0.22 * noise(p, 14, 5, 2))[:, None]
        o[np.hypot(p[:, 0] * 1.0, p[:, 2] * 1.3) < 0.1] = hexc("#2e1c13")
        o[noise(p, 30, 9, 1) > 0.5] = hexc("#7d5536")
        return o

    P = [Part(box(1.0, 0.58, 0.05, (0, 0.29, z)), wood) for z in (-0.25, 0.25)]
    P += [Part(box(0.05, 0.58, 0.5, (x, 0.29, 0)), wood) for x in (-0.475, 0.475)]
    P += [Part(box(0.09, 0.64, 0.09, (x, 0.32, z)), wood) for x in (-0.48, 0.48) for z in (-0.25, 0.25)]
    earth = grid(
        lambda u, v: (
            (u - 0.5) * 0.92,
            0.53 + 0.045 * np.sin(u * 9 + 1) * np.sin(v * 7) - 0.07 * np.exp(-((u - 0.5) ** 2 + (v - 0.5) ** 2) * 60),
            (0.5 - v) * 0.46,
        ),
        19,
        11,
    )
    P.append(Part(earth, soil))
    return built(P), dict(faces=620, angle=40, turn=(0, 0, 0))


@made
def cafe():
    """A little round table with a cloth of squares."""

    def cloth(p, n):
        a = np.arctan2(p[:, 2], p[:, 0])
        r = np.hypot(p[:, 0], p[:, 2])
        top = n[:, 1] > 0.7
        s = np.where(top, p[:, 0], a * 0.46)
        t = np.where(top, p[:, 2], p[:, 1])
        q = (np.floor(s / 0.085) + np.floor(t / 0.085)) % 2
        o = np.where(q[:, None] > 0, hexc("#e8604f"), hexc("#fff3e2"))
        o = np.where(((np.floor(s / 0.085) % 2 == 0) & (q == 0))[:, None], hexc("#f5a08f"), o)
        o[(p[:, 1] < 0.655) & ~top] = hexc("#fff3e2")
        o[top & (abs(r - 0.465) < 0.008)] = hexc("#c94b3d")
        return o

    def iron(p, n):
        return hexc("#3b4a58") * (1 + 0.16 * np.clip(n[:, 0], -1, 1))[:, None]

    P = [Part(turned([(0, 0.79), (0.45, 0.79), (0.48, 0.775), (0.5, 0.63), (0.47, 0.63), (0.45, 0.76), (0, 0.76)], 28), cloth)]
    china = lambda p, n: np.where((abs(np.hypot(p[:, 0], p[:, 2]) - 0.34) < 0.02)[:, None], hexc("#4f8fc4"), hexc("#fbfaf5"))
    P.append(Part(turned([(0, 0.8), (0.27, 0.8), (0.36, 0.83), (0.37, 0.825), (0.28, 0.79), (0, 0.79)], 28), china))
    P.append(Part(turned([(0, 0.77), (0.045, 0.77), (0.035, 0.1), (0.07, 0.06), (0, 0.06)], 10), iron))
    for i in range(3):
        a = 2 * np.pi * i / 3 + 0.5
        c, s = np.cos(a), np.sin(a)
        P.append(Part(tube([(0.03 * c, 0.1, 0.03 * s), (0.2 * c, 0.09, 0.2 * s), (0.33 * c, 0.02, 0.33 * s)], 0.026, 6), iron))
    return built(P), dict(faces=620, angle=45, turn=(0, 0, 0))


@made
def slice():
    """A sixth of a cake, with its tip in the middle of the plate."""

    def c(p, n):
        y = p[:, 1]
        o = hexc("#f0c987") * (1 + 0.1 * noise(p, 26, 3, 2))[:, None]
        o[abs(y - 0.17) < 0.03] = hexc("#fff6ea")
        o[abs(y - 0.17) < 0.011] = hexc("#e0485a")
        r = np.hypot(p[:, 0], p[:, 2])
        drip = 0.285 - 0.05 * (0.5 + 0.5 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 17))
        o[(y > 0.325) | ((r > 0.455) & (y > drip))] = hexc("#f7a9b8")
        o[(r > 0.455) & (y <= drip)] = hexc("#fff1df")
        return o

    a = np.linspace(-np.pi / 6 + 0.03, np.pi / 6 - 0.03, 7)
    ring = [(0.012, 0)] + [(0.47 * np.cos(t), 0.47 * np.sin(t)) for t in a]
    body = T.Trimesh([(x, y, z) for x, z in ring for y in (0, 0.35)]).convex_hull
    P = [Part(body, c)]
    P.append(Part(ball_((0.34, 0.385, 0), 0.07, "#fffaf2", 2).m, "#fffaf2"))

    def berry(p, n):
        o = np.tile(hexc("#e23a4c"), (len(p), 1))
        o[noise(p, 60, 2, 1) > 0.45] = hexc("#ffd28a")
        o[p[:, 1] > 0.505] = hexc("#5fa044")
        return o

    P.append(Part(ball_((0.34, 0.455, 0), 0.062, "#e23a4c", 2).m, berry))
    return built(P), dict(faces=300, angle=45, turn=(0, 0, 0))


def _kraft(p, n):
    o = hexc("#3fa7a0") * (1 + 0.05 * noise(p, 6, 3, 2))[:, None]
    x, y, z = p.T
    face = np.where(abs(n[:, 0]) > 0.5, z, x)
    o[abs(face) < 0.075] = hexc("#ffcf5c")
    o[abs(abs(face) - 0.082) < 0.01] = hexc("#c98d1f")
    star = (np.sin(x * 23 + 1) * np.sin(y * 23 + 2) * np.sin(z * 23 + 1.5)) > 0.55
    o[star & (abs(face) > 0.1)] = hexc("#8fdad2")
    return o


@made
def crate():
    """A box with something in it. Its lid is another thing."""

    def c(p, n):
        o = _kraft(p, n)
        x, y, z = p.T
        o[(abs(x) < 0.425) & (abs(z) < 0.375) & (y < 0.69)] = hexc("#1f4d52")
        o[(abs(x) < 0.425) & (abs(z) < 0.375) & (y < 0.3)] = hexc("#123338")
        o[y > 0.69] = hexc("#2c7f7a")
        return o

    P = [Part(box(0.9, 0.7, 0.035, (0, 0.35, z)), c) for z in (-0.3825, 0.3825)]
    P += [Part(box(0.035, 0.7, 0.8, (x, 0.35, 0)), c) for x in (-0.4325, 0.4325)]
    P.append(Part(box(0.86, 0.03, 0.76, (0, 0.03, 0)), c))
    return built(P), dict(faces=200, angle=35, turn=(0, 0, 0), ink=60)


@made
def lid():
    """The lid of that box, with its bow."""
    P = [Part(rbox(1.0, 0.16, 0.9, 0.015, (0, 0.08, 0), 1), _kraft)]
    gold = lambda p, n: hexc("#ffcf5c") * (1 + 0.14 * n[:, 1])[:, None]
    for s in (-1, 1):
        t = np.linspace(0, 2 * np.pi, 15)
        loop = np.c_[s * (0.17 - 0.17 * np.cos(t)), 0.19 + 0.11 * np.sin(t) * (0.35 + 0.65 * (0.5 - 0.5 * np.cos(t))) + 0.05 * (1 - np.cos(t)), 0 * t]
        P.append(Part(tube(loop, 0.035, 6), gold))
    P.append(Part(ball_((0, 0.2, 0), 0.06, "#ffcf5c", 2).m, gold))
    return built(P), dict(faces=420, angle=45, turn=(0, 0, 0))


@made
def lectern():
    """A desk to write at while one stands, with its top leaning to whoever looks."""

    def wood(p, n):
        o = hexc("#8d5a34") * (1 + 0.08 * noise(p * [1, 0.3, 1], 9, 3, 2))[:, None]
        o[np.sin(p[:, 0] * 60 + 2 * noise(p, 6, 2, 2)) > 0.93] = hexc("#6f4325")
        return o

    top = box(0.82, 0.05, 0.62)
    top.apply_transform(TT.rotation_matrix(np.radians(58), [1, 0, 0]))
    top.apply_translation([0, 0.72, 0])
    edge = box(0.86, 0.06, 0.07)
    edge.apply_transform(TT.rotation_matrix(np.radians(58), [1, 0, 0]))
    edge.apply_translation([0, 0.455, 0.2])
    P = [Part(top, wood), Part(edge, wood)]
    P.append(Part(tube([(0, 0.66, -0.04), (0, 0.06, -0.04)], [0.055, 0.045], 10), wood))
    for a in (0.6, 2.5, 4.7):
        P.append(Part(tube([(0, 0.1, -0.04), (0.3 * np.cos(a), 0.02, -0.04 + 0.26 * np.sin(a))], [0.045, 0.032], 7), wood))
    return built(P), dict(faces=420, angle=40, turn=(0, 0, 0))


@made
def stool():
    """A round stool of wood, for a glass that stands too close to its edge."""

    def wood(p, n):
        ring = np.hypot(p[:, 0] + 0.05, p[:, 2]) * 46 + 1.6 * noise(p, 7, 3, 2)
        top = n[:, 1] > 0.6
        o = hexc("#b9743d") * (1 + 0.07 * noise(p, 5, 4, 2))[:, None]
        o[top & (np.sin(ring) > 0.72)] = hexc("#9a5a2b")
        o[~top & (np.sin(p[:, 1] * 70 + 3 * noise(p, 9, 5, 2)) > 0.86)] = hexc("#8a4f27")
        return o

    top = turned([(0, 0.9), (0.44, 0.9), (0.5, 0.925), (0.5, 0.985), (0.47, 1.0), (0, 1.0)], 26)
    P = [Part(top, wood)]
    for i in range(3):
        a = 2 * np.pi * i / 3 + 0.52
        c, s = np.cos(a), np.sin(a)
        P.append(Part(tube([(0.3 * c, 0.93, 0.3 * s), (0.42 * c, 0, 0.42 * s)], [0.055, 0.042], 8), wood))
    ring = [(0.35 * np.cos(t), 0.36, 0.35 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 25)]
    P.append(Part(tube(ring, 0.024, 6), wood))
    return built(P), dict(faces=700, angle=45, turn=(0, 0, 0))


@made
def painted():
    """The box after somebody painted it."""

    def c(p, n):
        o = hexc("#7a4bd0") * (1 + 0.07 * noise(p * [5, 1, 5], 5, 3, 2))[:, None]
        x, y, z = p.T
        t = n[:, 1] > 0.5
        o[t] = hexc("#8f62e0")
        side = abs(n[:, 1]) < 0.5
        u = np.where(abs(n[:, 0]) > 0.5, z, x)
        # The paint ran down, and at the bottom one still sees the box.
        low = 0.10 + 0.06 * np.sin(u * 19 + 1) + 0.05 * np.sin(u * 41)
        o[side & (y < low)] = hexc("#c9965c")
        o[side & (abs(y - low - 0.012) < 0.012)] = hexc("#5f35b0")
        star = np.hypot(x + 0.02, y - 0.4)
        w = np.arctan2(y - 0.4, x + 0.02)
        o[(n[:, 2] > 0.5) & (star < 0.11 + 0.055 * np.cos(5 * (w - np.pi / 2)))] = hexc("#ffcf5a")
        return o

    return built([Part(rbox(0.86, 0.68, 0.66, 0.012, (0, 0.34, 0), 1), c)]), dict(
        turn=(0, -30, 0), faces=200, angle=35, ink=60
    )


@made
def ajar():
    """The door of the first shelf, open: one sees what is behind it, and the leaf stands to the side."""
    w, h = 0.5, 1.0
    red, dk = hexc("#c8402f"), hexc("#8e2a22")
    wood = lambda p, n: hexc("#a8703c") * (
        1 + 0.14 * np.sin(p[:, 1] * 9 + 6 * noise(p * [6, 1, 6], 3, 1))[:, None]
    )
    a = np.radians(-68)
    hinge = np.array([-w / 2 + 0.04, 0, 0.03])
    turn = TT.translation_matrix(hinge) @ TT.rotation_matrix(a, [0, 1, 0]) @ TT.translation_matrix(-hinge)
    back = np.linalg.inv(turn)

    def leaf(p, n):
        q = p @ back[:3, :3].T + back[:3, 3]
        m = n @ back[:3, :3].T
        o = np.tile(red, (len(p), 1))
        f = abs(m[:, 2]) > 0.5
        for cx in (-0.105, 0.105):
            for y0, y1 in ((0.1, 0.42), (0.52, 0.9)):
                e = np.maximum(abs(q[:, 0] - cx) / 0.078, abs(q[:, 1] - (y0 + y1) / 2) / ((y1 - y0) / 2))
                o[f & (e < 1)] = red * 0.86
                o[f & (e < 1) & (e > 0.86)] = dk
        return o

    def light(p, n):
        # A warm room, brighter in its middle.
        d = np.hypot(p[:, 0] / 0.24, (p[:, 1] - 0.45) / 0.5)
        return mix(np.tile(hexc("#ffe9a8"), (len(p), 1)), hexc("#e8953f"), np.clip(d, 0, 1))

    door = box(w - 0.08, h - 0.05, 0.05, (0, h / 2 - 0.02, 0)).apply_transform(turn)
    knob = C.icosphere(2, 0.032).apply_translation((0.155, 0.47, 0.05)).apply_transform(turn)
    P = [
        Part(box(w - 0.06, h - 0.04, 0.02, (0, h / 2, -0.045)), light),
        Part(door, leaf),
        Part(box(0.07, h, 0.11, (-w / 2, h / 2, 0)), wood),
        Part(box(0.07, h, 0.11, (w / 2, h / 2, 0)), wood),
        Part(box(w + 0.14, 0.085, 0.13, (0, h + 0.01, 0)), wood),
        Part(box(w + 0.1, 0.04, 0.14, (0, 0, 0)), wood),
        Part(knob, "#efbf45"),
    ]
    return built(P), dict(turn=(0, -8, 0), ink=40, faces=560)


@made
def towel():
    P = []
    A, B = hexc("#3f9fb5"), hexc("#f4ead2")

    def c(k):
        def f(p, n):
            o = np.tile(k, (len(p), 1))
            e = abs(p[:, 0])
            o[(e > 0.33) & (e < 0.37)] = B
            o[(e > 0.39) & (e < 0.41)] = B
            return o * (1 + 0.10 * np.sign(noise(p, 60, 3, 1)))[:, None]

        return f

    def fold(y, h, w, d, col, seed):
        prof = [(d * np.cos(t) if abs(np.cos(t)) > 0.2 else d * np.cos(t), 0) for t in (0,)]
        n = 8
        z = []
        for t in np.linspace(-np.pi / 2, np.pi / 2, n):
            z.append((d + h * 0.5 * np.cos(t), y + h / 2 + h / 2 * np.sin(t)))
        z += [(-d, y + h), (-d - 0.01, y + h * 0.75), (-d + 0.02, y + h * 0.5), (-d - 0.01, y + h * 0.25), (-d, y)]
        X = np.linspace(-w, w, 7)
        V = []
        F = []
        k = len(z)
        rng = np.random.default_rng(seed)
        for x in X:
            V += [(x, yy + 0.012 * np.sin(x * 5 + seed) * (yy > y + h * 0.5), zz + 0.01 * rng.normal()) for zz, yy in z]
        for i in range(len(X) - 1):
            for j in range(k):
                a = i * k + j
                b = i * k + (j + 1) % k
                F += [[a, b, b + k], [a, b + k, a + k]]
        for e in (0, len(X) - 1):
            V.append((X[e], y + h / 2, 0))
            q = len(V) - 1
            F += [[q, e * k + j, e * k + (j + 1) % k] for j in range(k)]
        m = T.Trimesh(V, F, process=False)
        m.fix_normals()
        return Part(m, c(col))

    P = [
        fold(0, 0.17, 0.48, 0.25, A, 1),
        fold(0.175, 0.16, 0.46, 0.24, hexc("#f0a04b"), 2),
        fold(0.34, 0.15, 0.44, 0.23, hexc("#e77a72"), 3),
    ]
    return built(P), dict(turn=(0, -28, 0), faces=900, angle=50)


@made
def soap():
    m = C.box((0.8, 0.26, 0.5))
    m = m.subdivide().subdivide().subdivide()
    v = m.vertices
    q = v / [0.4, 0.13, 0.25]
    L = (abs(q) ** 5).sum(1) ** (1 / 5)
    m.vertices = q / np.maximum(L, 1e-6)[:, None] * np.maximum(abs(q).max(1), 1e-6)[:, None] * [0.4, 0.13, 0.25] + [
        0,
        0.14,
        0,
    ]

    def c(p, n):
        o = np.tile(hexc("#f08fa6"), (len(p), 1))
        t = n[:, 1] > 0.5
        e = np.hypot(p[:, 0] / 0.27, p[:, 2] / 0.14)
        o[t & (e < 1)] = hexc("#f7b4c3")
        o[t & (abs(e - 1) < 0.09)] = hexc("#cf6a84")
        return o

    P = [Part(m, c)]
    bub = lambda at, r: ball_(
        at,
        r,
        lambda p, n, at=np.array(at): mix(
            np.tile(hexc("#d9f1fa"), (len(p), 1)), hexc("#ffffff"), ((n @ np.array([-0.5, 0.7, 0.5])) > 0.62) * 1.0
        ),
    )
    for at, r in (
        ((0.30, 0.33, 0.12), 0.10),
        ((0.16, 0.34, 0.2), 0.065),
        ((0.38, 0.22, 0.24), 0.075),
        ((0.25, 0.44, 0.05), 0.05),
        ((-0.34, 0.29, -0.05), 0.06),
        ((0.42, 0.08, 0.2), 0.06),
    ):
        P.append(bub(at, r))
    return built(P), dict(turn=(12, -24, 0), faces=1000, angle=60)


@made
def sheep():
    wool = lambda p, n: hexc("#f3ead6") * (1 + 0.07 * np.sign(noise(p, 34, 3, 2)))[:, None]
    dk, pk = hexc("#3b302f"), hexc("#d99a94")
    P = []
    rng = np.random.default_rng(6)
    for x in np.linspace(-0.27, 0.27, 4):
        for k, (y, z) in enumerate(((0.60, 0), (0.50, 0.15), (0.50, -0.15), (0.38, 0.11), (0.38, -0.11))):
            P.append(
                Part(
                    blob(
                        (x + 0.02 * rng.normal(), y - 0.04 * (abs(x) > 0.2), z),
                        0.155 - 0.02 * (k > 2),
                        int(x * 100) + k * 7 + 90,
                        2,
                        1.0,
                        0.12,
                    ),
                    wool,
                )
            )
    P += [ball_((0.40, 0.60, 0), (0.13, 0.14, 0.14), wool)]

    def face(p, n):
        o = np.tile(dk, (len(p), 1))
        d = np.hypot((p[:, 1] - 0.655) / 0.030, (abs(p[:, 2]) - 0.062) / 0.022)
        o[(d < 1) & (p[:, 0] > 0.5)] = 1
        d = np.hypot((p[:, 1] - 0.652) / 0.016, (abs(p[:, 2]) - 0.058) / 0.012)
        o[(d < 1) & (p[:, 0] > 0.5)] = hexc("#120d0d")
        o[(np.hypot((p[:, 1] - 0.56) / 0.016, (abs(p[:, 2]) - 0.022) / 0.012) < 1) & (p[:, 0] > 0.55)] = pk
        return o

    P += [ball_((0.52, 0.62, 0), (0.105, 0.12, 0.088), face, 3), ball_((0.445, 0.745, 0), (0.085, 0.065, 0.10), wool)]
    for s in (1, -1):
        P.append(
            Part(
                tube(
                    [(0.47, 0.68, s * 0.07), (0.45, 0.655, s * 0.15), (0.44, 0.60, s * 0.20)], [0.022, 0.034, 0.012], 6
                ),
                lambda p, n: dk * 1.25,
            )
        )
        for x in (-0.2, 0.2):
            P.append(
                Part(
                    tube([(x, 0.34, s * 0.1), (x, 0.15, s * 0.11), (x + 0.01, 0, s * 0.11)], [0.045, 0.036, 0.040], 8),
                    lambda p, n: np.where((p[:, 1] < 0.045)[:, None], dk * 0.6, dk),
                )
            )
    P.append(ball_((-0.44, 0.52, 0), (0.07, 0.07, 0.06), wool))
    return built(P), dict(turn=(0, -52, 0), faces=1300, angle=70)


@made
def lamp():
    base = turned(
        [
            (0, 0),
            (0.19, 0),
            (0.19, 0.03),
            (0.13, 0.055),
            (0.05, 0.08),
            (0.032, 0.14),
            (0.06, 0.22),
            (0.085, 0.30),
            (0.06, 0.39),
            (0.028, 0.46),
            (0.022, 0.60),
            (0, 0.60),
        ],
        18,
    )
    sh = turned([(0.33, 0.52), (0.19, 0.98), (0.175, 0.98), (0.31, 0.52), (0.33, 0.52)], 24)

    def c(p, n):
        o = np.tile(hexc("#3f8f8a"), (len(p), 1))
        y = p[:, 1]
        o[y < 0.075] = hexc("#8a5a34")
        o[y > 0.43] = hexc("#d9a441")
        o[abs(y - 0.30) < 0.014] = hexc("#f0d48a")
        return o

    def s(p, n):
        o = np.tile(hexc("#f7d98c"), (len(p), 1))
        y = p[:, 1]
        o[(y < 0.56) | (y > 0.945)] = hexc("#e0913f")
        a = np.arctan2(p[:, 2], p[:, 0])
        o[(abs(np.sin(a * 9)) < 0.10) & (y > 0.56) & (y < 0.945)] = hexc("#efc46b")
        i = (p[:, 0] * n[:, 0] + p[:, 2] * n[:, 2]) < 0
        o[i] = hexc("#fff3c4")
        return o

    return built([Part(base, c), Part(sh, s), ball_((0, 0.66, 0), (0.06, 0.08, 0.06), "#fff6d2")]), dict(
        faces=900, angle=45
    )


@made
def knife():
    def blade():
        o = [(-0.055, 0), (-0.06, 0.30), (-0.045, 0.42), (0.0, 0.50), (0.045, 0.515), (0.055, 0.48), (0.055, 0)]
        z = 0.012
        V = [(x, y + 0.42, (z if x < 0.0 else 0.004) * s) for s in (1, -1) for x, y in o]
        n = len(o)
        F = (
            [[0, i + 1, i] for i in range(1, n - 1)]
            + [[n, n + i, n + i + 1] for i in range(1, n - 1)]
            + [q for i in range(n) for j in [(i + 1) % n] for q in ([i, j, n + j], [i, n + j, n + i])]
        )
        m = T.Trimesh(V, F, process=False)
        m.fix_normals()
        return m

    def b(p, n):
        o = np.tile(hexc("#cfdde6"), (len(p), 1))
        o[p[:, 0] > 0.028] = hexc("#f4fafc")
        o[abs(p[:, 0] - 0.03) < 0.005] = hexc("#8ea3b2")
        return o

    def h(p, n):
        o = (
            np.tile(hexc("#8f4f2b"), (len(p), 1))
            * (1 + 0.12 * np.sin(p[:, 1] * 16 + 6 * noise(p * [5, 1, 5], 3, 2)))[:, None]
        )

    def hd(p, n):
        o = np.tile(hexc("#9a5a30"), (len(p), 1)) * (1 + 0.12 * np.sin(p[:, 0] * 90 + 3 * noise(p, 4, 2)))[:, None]
        for y in (0.09, 0.21, 0.33):
            o[np.hypot(p[:, 0], p[:, 1] - y) < 0.016] = hexc("#e8c96a")
        return o

    hm = turned(
        [(0, 0), (0.045, 0.0), (0.064, 0.03), (0.056, 0.16), (0.05, 0.30), (0.058, 0.39), (0.05, 0.42), (0, 0.42)], 14
    )
    hm.vertices = hm.vertices * [1, 1, 0.62]
    return built([Part(blade(), b), Part(hm, hd), Part(box(0.125, 0.025, 0.07, (0, 0.425, 0)), "#b9c7d0")]), dict(
        turn=(0, -18, -28), faces=420, angle=40
    )


@made
def toothbrush():
    h = tube(
        [
            (0, 0, 0),
            (0, 0.02, 0),
            (0, 0.22, 0.012),
            (0, 0.42, 0.0),
            (0, 0.58, 0.0),
            (0, 0.70, 0),
            (0, 0.97, 0),
            (0, 1.0, 0),
        ],
        [0.028, 0.042, 0.046, 0.036, 0.024, 0.036, 0.036, 0.022],
        12,
    )
    h.vertices = h.vertices * [1, 1, 0.72]

    def c(p, n):
        o = np.tile(hexc("#2f9ad6"), (len(p), 1))
        o[(p[:, 1] > 0.10) & (p[:, 1] < 0.40) & (abs(np.sin(p[:, 1] * 62)) > 0.75) & (p[:, 2] > 0.0)] = hexc("#f4f8fb")
        return o

    P = [Part(h, c)]
    for j, y in enumerate(np.linspace(0.73, 0.94, 6)):
        P.append(
            Part(
                box(0.062, 0.026, 0.085 + 0.014 * (j % 2), (0, y, 0.062)),
                lambda p, n, j=j: np.where(
                    (p[:, 2] > 0.088)[:, None], hexc("#3fb6c9") if j % 2 else hexc("#f2f6f8"), hexc("#e6eef2")
                ),
            )
        )
    return built(P), dict(turn=(0, -52, -32), faces=520, angle=40)


@made
def sock():
    t = tube(
        [
            (0, 1.0, 0),
            (0, 0.97, 0),
            (0, 0.8, 0),
            (0, 0.58, 0),
            (0, 0.40, 0.01),
            (0, 0.24, 0.03),
            (0, 0.15, 0.13),
            (0, 0.125, 0.27),
            (0, 0.12, 0.40),
            (0, 0.125, 0.47),
        ],
        [0.135, 0.15, 0.145, 0.13, 0.125, 0.145, 0.14, 0.125, 0.105, 0.05],
        14,
    )
    t.vertices = t.vertices * [0.82, 1, 1]

    def c(p, n):
        y, z = p[:, 1], p[:, 2]
        a, b, k = map(hexc, ("#e4573d", "#fbe9c6", "#2e7f8c"))
        u = np.where(z > 0.10, 1.0 + z * 1.0, 1 - y + 0.1)
        o = np.tile(b, (len(p), 1))
        o[(u * 9.5) % 1 < 0.5] = a
        o[y > 0.86] = k
        o[(z > 0.37)] = k
        o[(z < -0.02) & (y < 0.27) | ((z < 0.06) & (y < 0.12))] = k
        o[(y > 0.86) & (abs(np.sin(np.arctan2(p[:, 2], p[:, 0]) * 14)) < 0.3)] = k * 0.75
        o[(y > 0.99)] = k * 0.5
        return o

    return built([Part(t, c)]), dict(turn=(0, 58, 0), faces=520, angle=60)


@made
def scarf():
    def col(p, n, u):
        o = np.tile(hexc("#d9483b"), (len(u), 1))
        o[(u % 1) < 0.34] = hexc("#f6dfae")
        o[((u % 1) > 0.34) & ((u % 1) < 0.40) | ((u % 1) > 0.94)] = hexc("#9c2c2a")
        return o * (1 + 0.08 * np.sign(np.sin(p[:, 1] * 150) * np.sin(p[:, 0] * 150)))[:, None]

    a = np.linspace(0, 2 * np.pi, 21)[:-1]
    V = []
    F = []
    n = len(a)
    pr = [(0.30, 0.62), (0.37, 0.66), (0.40, 0.75), (0.37, 0.85), (0.30, 0.88), (0.27, 0.75)]
    k = len(pr)
    for t in a:
        V += [((r + 0.012 * np.sin(t * 5)) * np.cos(t), y + 0.05 * np.sin(t), (r * 0.82) * np.sin(t)) for r, y in pr]
    for i in range(n):
        for j in range(k):
            x = i * k + j
            y = i * k + (j + 1) % k
            q = ((i + 1) % n) * k
            F += [[x, y, q + (j + 1) % k], [x, q + (j + 1) % k, q + j]]
    loop = T.Trimesh(V, F, process=False)
    loop.fix_normals()
    P = [Part(loop, lambda p, n: col(p, n, np.arctan2(p[:, 2], p[:, 0]) * 1.9))]

    def tail(x, l, rot, z):
        f = lambda u, v: (
            (u - 0.5) * 0.21 + 0.02 * np.sin(v * 5),
            0.72 - l * v,
            z + 0.018 * np.sin(u * 9 + v * 3) + 0.05 * np.sin(v * 2.2),
        )
        g = grid(f, 5, 9, 0.035)
        g.apply_translation((0, -0.72, 0))
        g.apply_transform(TT.rotation_matrix(rot, [0, 0, 1]))
        g.apply_translation((x, 0.72, 0))
        return g

    for x, l, r, z in ((0.10, 0.66, 0.10, 0.33), (-0.06, 0.52, -0.16, 0.36)):
        P.append(Part(tail(x, l, r, z), lambda p, n: col(p, n, p[:, 1] * 5.4)))
        for q in np.linspace(-0.085, 0.085, 5):
            e = np.array([x + q * np.cos(r) + np.sin(r) * l, 0.72 - np.cos(r) * l + q * np.sin(r), z + 0.01])
            P.append(Part(tube([e + [0, 0.03, 0], e + [0, -0.07, 0.0]], [0.013, 0.010], 5), "#f6dfae"))
    P.append(ball_((0.03, 0.72, 0.35), (0.11, 0.10, 0.075), lambda p, n: col(p, n, p[:, 1] * 5.4 + 0.3)))
    return built(P), dict(turn=(0, -16, 0), faces=1100, angle=55)


@made
def necklace():
    P = []
    N = 22
    for i in range(N):
        t = -np.pi / 2 + (i + 0.5) * 2 * np.pi / N
        r = 0.046 if i % 2 else 0.036
        x = 0.36 * np.cos(t)
        y = 0.62 + 0.38 * np.sin(t) * (1 if np.sin(t) > 0 else 1.08)
        P.append(ball_((x, y, 0), r, "#f3e9da" if i % 2 else "#3aa6b9", 1))
    path = [
        (0.36 * np.cos(t), 0.62 + 0.38 * np.sin(t) * (1 if np.sin(t) > 0 else 1.08), 0)
        for t in np.linspace(0, 2 * np.pi, 23)
    ]
    P.append(Part(tube(path, [0.011] * 23, 5), "#d9a441"))
    h = []
    for t in np.linspace(0, 2 * np.pi, 25)[:-1]:
        h.append(
            (
                0.0085 * 16 * np.sin(t) ** 3,
                0.0085 * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)),
            )
        )

    def heart(k, z0, z1, col):
        V = [(x * k, 0.085 + y * k, z) for z in (z1, z0) for x, y in h]
        n = len(h)
        V += [(0, 0.085 + 0.02 * k, z1 + 0.02), (0, 0.085 + 0.02 * k, z0 - 0.02)]
        F = [
            q
            for i in range(n)
            for j in [(i + 1) % n]
            for q in ([2 * n, j, i], [2 * n + 1, n + i, n + j], [i, j, n + j], [i, n + j, n + i])
        ]
        m = T.Trimesh(V, F, process=False)
        m.fix_normals()
        return Part(m, col)

    P += [heart(1.0, -0.03, 0.03, "#e0ab3f"), heart(0.72, -0.045, 0.05, "#d8343f")]
    return built(P), dict(turn=(0, -20, 0), faces=1300, angle=55)


@made
def button():
    b = lay(
        turned(
            [
                (0, -0.05),
                (0.43, -0.05),
                (0.49, -0.02),
                (0.5, 0.02),
                (0.47, 0.065),
                (0.41, 0.075),
                (0.36, 0.045),
                (0, 0.035),
            ],
            28,
        ),
        90,
    )

    def c(p, n):
        x, y = p[:, 0], p[:, 1]
        o = np.tile(hexc("#3f9fd0"), (len(p), 1))
        r = np.hypot(x, y)
        o[r > 0.40] = hexc("#2f7fb5")
        f = p[:, 2] > 0
        h = np.hypot(abs(x) - 0.095, abs(y) - 0.095)
        o[h < 0.052] = hexc("#1c3346")
        th = (abs(abs(x) - abs(y)) < 0.022) & (abs(x) < 0.105) & f
        o[th] = hexc("#f5e3b8")
        return o

    return built([Part(b, c)]), dict(turn=(0, -26, 0), faces=480, angle=45)


def rbox(w, h, d, r, at=(0, 0, 0), s=3):
    """a box with round edges"""
    m = C.box((1, 1, 1))
    for _ in range(s):
        m = m.subdivide()
    v = m.vertices * [w, h, d]
    k = np.array([w / 2 - r, h / 2 - r, d / 2 - r])
    c = np.clip(v, -k, k)
    e = v - c
    L = np.linalg.norm(e, axis=1, keepdims=True)
    m.vertices = c + np.where(L > 1e-9, e / np.maximum(L, 1e-9) * r, 0) + at
    return m


def flat(h):
    c = hexc(h)
    return lambda p, n: np.tile(c, (len(p), 1))


@made
def watch():
    strap = []
    a = np.linspace(0, 2 * np.pi, 29)[:-1]
    w = 0.105
    V = []
    F = []
    for t in a:
        for r, x in ((0.37, -w), (0.37, w), (0.335, w), (0.335, -w)):
            V.append((x, 0.40 + r * np.sin(t), r * 0.86 * np.cos(t)))
    n = len(a)
    for i in range(n):
        for j in range(4):
            x = i * 4 + j
            y = i * 4 + (j + 1) % 4
            q = ((i + 1) % n) * 4
            F += [[x, y, q + (j + 1) % 4], [x, q + (j + 1) % 4, q + j]]
    s = T.Trimesh(V, F, process=False)
    s.fix_normals()

    def st(p, n):
        o = np.tile(hexc("#a65a2c"), (len(p), 1))
        o[(abs(abs(p[:, 0]) - 0.085) < 0.006) & (np.sin(np.arctan2(p[:, 1] - 0.4, p[:, 2]) * 70) > 0)] = hexc("#f2d9a8")
        return o

    face = lay(
        turned([(0, 0), (0.20, 0), (0.215, 0.02), (0.215, 0.05), (0.19, 0.075), (0.18, 0.06), (0, 0.06)], 26), 90
    )
    face.apply_translation((0, 0.40, 0.30))

    def c(p, n):
        x, y = p[:, 0], p[:, 1] - 0.40
        r = np.hypot(x, y)
        o = np.tile(hexc("#e0ab3f"), (len(p), 1))
        f = (r < 0.181) & (p[:, 2] > 0.35)
        o[f] = hexc("#fdf6e4")
        a = np.arctan2(x, y)
        big = (a + np.pi / 12) % (np.pi / 6) - np.pi / 12
        o[f & (r > 0.135) & (r < 0.165) & (abs(big) * r < 0.007)] = hexc("#3a2a25")
        for an, l, w in ((-55, 0.085, 0.011), (60, 0.125, 0.008)):
            t = np.radians(an)
            u = x * np.sin(t) + y * np.cos(t)
            v = abs(x * np.cos(t) - y * np.sin(t))
            o[f & (u > -0.02) & (u < l) & (v < w)] = hexc("#2d2422")
        o[f & (r < 0.016)] = hexc("#c8402f")
        return o

    crown = lay(C.cylinder(0.022, 0.05, sections=8), 0, 90)
    crown.apply_translation((0.235, 0.40, 0.33))
    return built([Part(s, st), Part(face, c), Part(crown, "#c98f2c")]), dict(turn=(-14, -30, 0), faces=900, angle=45)


@made
def notebook():
    w, h = 0.72, 0.94
    cov, wh = hexc("#3c9a8f"), hexc("#fdf6e6")

    def c(p, n):
        o = np.tile(cov, (len(p), 1))
        f = n[:, 2] > 0.5
        x, y = p[:, 0], p[:, 1]
        l = (x > -0.16) & (x < 0.24) & (y > 0.58) & (y < 0.80)
        o[f & l] = wh
        o[f & l & ((abs(y - 0.73) < 0.008) | (abs(y - 0.665) < 0.008)) & (x > -0.12) & (x < 0.20)] = hexc("#8aa6b8")
        o[f & (x > 0.28) & (x < 0.31)] = hexc("#f2b632")
        return o

    def pg(p, n):
        o = np.tile(wh, (len(p), 1))
        o[np.sin(p[:, 2] * 300) > 0.4] = hexc("#d8cbb0")
        return o

    P = [
        Part(rbox(w, h, 0.03, 0.012, (0, h / 2, 0.045), 2), c),
        Part(rbox(w, h, 0.03, 0.012, (0, h / 2, -0.045), 2), c),
        Part(box(w - 0.05, h - 0.05, 0.06, (-0.0, h / 2, 0)), pg),
    ]
    for y in np.linspace(0.08, 0.86, 10):
        a = np.linspace(0, 2 * np.pi, 11)
        P.append(Part(tube([(-0.36 + 0.055 * np.cos(t), y, 0.085 * np.sin(t)) for t in a], [0.011] * 11, 5), "#5a5f68"))
    return built(P), dict(turn=(0, -24, 0), faces=1000, angle=40)


@made
def ruler():
    L, h = 1.0, 0.2
    b = box(L, h, 0.03, (0, h / 2, 0))
    digit = {
        1: "010110010010111",
        2: "110001010100111",
        3: "110001010001110",
        4: "101101111001001",
        5: "111100110001110",
        6: "011100111101111",
        7: "111001010010010",
        8: "111101111101111",
        9: "111101111001110",
    }

    def c(p, n):
        o = np.tile(hexc("#f6c335"), (len(p), 1))
        f = n[:, 2] > 0.5
        x, y = p[:, 0] + L / 2, p[:, 1]
        u = (x - 0.05) / 0.9 * 10
        k = np.round(u)
        d = abs(u - k) / 10 * 0.9
        half = np.round(u * 2) / 2
        d2 = abs(u - half) / 10 * 0.9
        ok = (u > -0.1) & (u < 10.1)
        ink = hexc("#5a3212")
        o[f & ok & (d < 0.0045) & (y > 0.125)] = ink
        o[f & ok & (d2 < 0.0035) & (y > 0.155)] = ink
        for g, bits in digit.items():
            cx = 0.05 + 0.09 * g
            gx = np.floor((x - cx + 0.021) / 0.014).astype(int)
            gy = np.floor((0.105 - y) / 0.014).astype(int)
            q = f & (gx >= 0) & (gx < 3) & (gy >= 0) & (gy < 5)
            B = np.array([int(z) for z in bits])
            i = np.nonzero(q)[0]
            on = B[gy[i] * 3 + gx[i]] == 1
            o[i[on]] = ink
        return o

    return built([Part(b, c)]), dict(turn=(-12, 0, 24), faces=60, angle=30, ink=40)


@made
def computer():
    dk, sc = hexc("#59636e"), hexc("#2c6fb0")

    def lid(p, n):
        o = np.tile(dk, (len(p), 1))
        f = n[:, 2] > 0.5
        x, y = p[:, 0], p[:, 1]
        i = f & (abs(x) < 0.455) & (y > 0.05) & (y < 0.60)
        o[i] = sc
        hill = 0.20 + 0.06 * np.sin(x * 7) + 0.03 * np.sin(x * 15 + 1)
        o[i & (y < hill)] = hexc("#7cc46a")
        hill = 0.14 + 0.05 * np.sin(x * 9 + 2)
        o[i & (y < hill)] = hexc("#3f9a57")
        o[i & (np.hypot(x - 0.24, y - 0.45) < 0.075)] = hexc("#ffd75e")
        for cx, cy in ((-0.22, 0.47), (-0.12, 0.49), (-0.17, 0.505), (-0.27, 0.455)):
            o[i & (np.hypot(x - cx, (y - cy) * 1.3) < 0.06)] = hexc("#f3f8fb")
        return o

    def base(p, n):
        o = np.tile(hexc("#c9d1d8"), (len(p), 1))
        t = n[:, 1] > 0.5
        x, z = p[:, 0], p[:, 2]
        k = t & (abs(x) < 0.44) & (z > 0.07) & (z < 0.37)
        u, v = (x + 0.44) / 0.88 * 12, (z - 0.07) / 0.30 * 5
        o[k & (abs(u % 1 - 0.5) < 0.38) & (abs(v % 1 - 0.5) < 0.34)] = hexc("#3d464f")
        o[t & (abs(x) < 0.14) & (z > 0.42) & (z < 0.59)] = hexc("#aab4bd")
        return o

    l = rbox(1.0, 0.66, 0.035, 0.014, (0, 0.33, 0), 2)
    l.apply_transform(TT.rotation_matrix(-0.28, [1, 0, 0]))
    l.apply_translation((0, 0.03, 0))
    R = TT.rotation_matrix(0.28, [1, 0, 0])[:3, :3]
    return built(
        [
            Part(l, lambda p, n: lid((p - [0, 0.03, 0]) @ R.T, n @ R.T)),
            Part(rbox(1.0, 0.05, 0.64, 0.016, (0, 0.025, 0.32), 2), base),
        ]
    ), dict(turn=(0, -26, 0), faces=500, angle=40, ink=60)


@made
def phone():
    def c(p, n):
        o = np.tile(hexc("#30353d"), (len(p), 1))
        f = n[:, 2] > 0.5
        x, y = p[:, 0], p[:, 1]
        i = f & (abs(x) < 0.215) & (y > 0.05) & (y < 0.95)
        t = np.clip((y - 0.05) / 0.9, 0, 1)[:, None]
        o[i] = (hexc("#7a5bd0") * (1 - t) + hexc("#39a9d6") * t)[i]
        cols = [
            "#f2b632",
            "#e4573d",
            "#55b560",
            "#f7f2e6",
            "#ee7fa5",
            "#3f7fd0",
            "#f28a3a",
            "#2fb3a5",
            "#c05bd0",
            "#55b560",
            "#f2b632",
            "#e4573d",
        ]
        for k in range(12):
            cx, cy = (-0.135 + 0.135 * (k % 3)), 0.80 - 0.135 * (k // 3)
            q = np.maximum(abs(x - cx), abs(y - cy))
            rr = (abs(x - cx) / 0.047) ** 4 + (abs(y - cy) / 0.047) ** 4
            o[i & (rr < 1)] = hexc(cols[k])
        o[i & (abs(y - 0.12) < 0.008) & (abs(x) < 0.07)] = 1
        o[f & (y > 0.965) & (y < 0.975) & (abs(x) < 0.05)] = hexc("#8a929c")
        return o

    return built([Part(rbox(0.48, 1.0, 0.07, 0.033, (0, 0.5, 0), 3), c)]), dict(turn=(0, -26, 8), faces=420, angle=50)


@made
def desk():
    wd, lt = hexc("#a8683a"), hexc("#c98a4e")
    wood = lambda k, ax=0: (
        lambda p, n: k
        * (1 + 0.10 * np.sin(p[:, 1 - ax] * 30 + 6 * noise(p * [1 + 3 * (ax == 1), 1 + 3 * (ax == 0), 3], 3, 2)))[
            :, None
        ]
    )

    def dr(p, n):
        o = wood(lt)(p, n)
        f = n[:, 2] > 0.5
        y = p[:, 1]
        e = ((y - 0.045) / 0.165) % 1
        o[f & ((e < 0.05) | (e > 0.95))] = hexc("#6a3c20")
        return o

    P = [
        Part(rbox(1.0, 0.05, 0.5, 0.015, (0, 0.585, 0), 2), wood(lt, 1)),
        Part(box(0.30, 0.50, 0.42, (0.31, 0.305, 0)), dr),
        Part(box(0.045, 0.56, 0.42, (-0.45, 0.28, 0)), wood(wd)),
        Part(box(0.60, 0.22, 0.025, (-0.13, 0.44, -0.18)), wood(wd)),
    ]
    for y in (0.127, 0.292, 0.457):
        k = C.icosphere(1, 0.022)
        k.apply_translation((0.31, y, 0.225))
        P.append(Part(k, "#f0c55a"))
    # an open copybook and a pencil pot, so that it is a desk to learn at
    P += [
        Part(box(0.17, 0.012, 0.20, (-0.235, 0.618, 0.06)), "#fdf6e6"),
        Part(box(0.17, 0.012, 0.20, (-0.06, 0.618, 0.06)), "#f6ecd2"),
        Part(turned([(0, 0.61), (0.045, 0.61), (0.05, 0.72), (0.04, 0.72), (0, 0.66)], 12), "#3c9a8f"),
    ]
    for x, z, cl in ((0.01, 0.01, "#f2b632"), (-0.015, -0.01, "#e4573d"), (0.0, -0.02, "#3f7fd0")):
        P.append(Part(tube([(x * 0.4, 0.65, z * 0.4), (x * 2.2, 0.80, z * 2.2)], [0.010, 0.009], 6), cl))
    for q in P[-4:]:
        q.m.apply_translation((0.33, 0, -0.06))
    return built(P), dict(turn=(8, -28, 0), faces=620, angle=40, ink=60)


@made
def globe():
    S = 720
    im = Image.new("L", (S * 2, S), 0)
    d = ImageDraw.Draw(im)
    for q in json.load(open(Path(__file__).parents[1] / "land.txt")):
        d.polygon([((x + 180) / 360 * S * 2, (90 - y) / 180 * S) for x, y in q], fill=255)
    L = np.asarray(im) > 0
    R = 0.34
    ctr = np.array([0, 0.60, 0])
    tl = np.radians(-23)
    Q = TT.rotation_matrix(tl, [0, 0, 1])[:3, :3]

    def earth(p, n):
        q = (p - ctr) @ Q
        q /= np.linalg.norm(q, axis=1, keepdims=True)
        la = np.arcsin(np.clip(q[:, 1], -1, 1))
        lo = np.arctan2(q[:, 0], q[:, 2]) + np.radians(25)
        lo = (lo + np.pi) % (2 * np.pi) - np.pi
        i = np.clip(((np.pi / 2 - la) / np.pi * S).astype(int), 0, S - 1)
        j = np.clip(((lo + np.pi) / (2 * np.pi) * S * 2).astype(int), 0, S * 2 - 1)
        g = L[i, j]
        o = np.tile(hexc("#3f9bd1"), (len(p), 1))
        k = abs(np.degrees(la))
        o[g] = hexc("#6fb04a")
        o[g & (k > 12) & (k < 32) & (noise(q, 5, 4) > -0.1)] = hexc("#dfc06a")
        o[g & (k > 62)] = hexc("#f2f4ef")
        o[k > 76] = hexc("#f2f4ef")
        return o

    P = [ball_(tuple(ctr), R, earth, 3)]
    gold = "#d9a441"
    a = np.linspace(np.radians(-70), np.radians(112), 12)
    P.append(
        Part(tube([((R + 0.045) * np.cos(t), 0.60 + (R + 0.045) * np.sin(t), 0) for t in a], [0.018] * 12, 6), gold)
    )
    for s in (1, -1):
        e = ctr + Q @ np.array([0, s * (R + 0.045), 0])
        P.append(Part(tube([tuple(ctr + Q @ np.array([0, s * (R - 0.02), 0])), tuple(e)], [0.016, 0.02], 6), gold))
    P.append(
        Part(
            turned(
                [
                    (0, 0),
                    (0.22, 0),
                    (0.225, 0.035),
                    (0.15, 0.06),
                    (0.04, 0.09),
                    (0.028, 0.17),
                    (0.03, 0.235),
                    (0, 0.235),
                ],
                18,
            ),
            lambda p, n: hexc("#8a4f2b") * (1 + 0.10 * np.sin(p[:, 1] * 80))[:, None],
        )
    )
    P.append(Part(tube([(0, 0.21, 0), (0.06, 0.215, 0), (0.132, 0.245, 0)], [0.022, 0.02, 0.018], 6), gold))
    return built(P), dict(turn=(0, -14, 0), faces=1300, angle=60)


@made
def crayon():
    b = turned(
        [
            (0, 0),
            (0.082, 0),
            (0.085, 0.01),
            (0.085, 0.74),
            (0.075, 0.76),
            (0.062, 0.765),
            (0.028, 0.975),
            (0.018, 1.0),
            (0, 1.0),
        ],
        16,
    )

    def c(p, n):
        y = p[:, 1]
        o = np.tile(hexc("#e5443a"), (len(p), 1))
        w = (y > 0.05) & (y < 0.72)
        o[w] = hexc("#f0685c")
        dk = hexc("#7a1f22")
        o[w & ((y < 0.10) | (y > 0.67))] = dk
        a = np.arctan2(p[:, 0], p[:, 2])
        o[w & (((a / 0.55) ** 2 + ((y - 0.385) / 0.17) ** 2) < 1)] = dk
        o[w & (((a / 0.45) ** 2 + ((y - 0.385) / 0.15) ** 2) < 1)] = hexc("#f0685c")
        s = (abs(y - 0.385 - 0.05 * np.sin(a * 9)) < 0.016) & (abs(a) < 0.30)
        o[w & s] = dk
        return o

    return built([Part(b, c)]), dict(turn=(0, 0, -34), faces=300, angle=45)


@made
def doll():
    sk, hr, dr, wh = hexc("#f3c9a2"), hexc("#c4552d"), hexc("#3f8fb5"), hexc("#fdf3df")
    P = []

    def head(p, n):
        o = np.tile(sk, (len(p), 1))
        x, y, z = p[:, 0], p[:, 1] - 0.76, p[:, 2]
        f = z > 0.03
        o[f & (np.hypot(abs(x) - 0.062, y - 0.01) < 0.021)] = hexc("#2b2320")
        o[f & (np.hypot(abs(x) - 0.056, y - 0.016) < 0.006)] = 1
        o[f & (np.hypot(abs(x) - 0.10, y + 0.045) < 0.026)] = hexc("#ef9a8a")
        o[f & (abs(y + 0.062 - 3.2 * x**2) < 0.006) & (abs(x) < 0.055)] = hexc("#b5392f")
        o[f & (np.hypot(x, (y + 0.02)) < 0.011)] = hexc("#e0885e")
        return o

    P.append(ball_((0, 0.76, 0), (0.165, 0.155, 0.145), head, 3))
    yarn = lambda p, n: hr * (1 + 0.16 * np.sign(np.sin(p[:, 0] * 120 + p[:, 1] * 60)))[:, None]
    P.append(ball_((0, 0.80, -0.035), (0.185, 0.165, 0.155), yarn))
    P.append(
        Part(
            tube(
                [
                    (-0.15, 0.855, 0.06),
                    (-0.07, 0.885, 0.11),
                    (0, 0.875, 0.125),
                    (0.07, 0.885, 0.11),
                    (0.15, 0.855, 0.06),
                ],
                [0.03, 0.042, 0.040, 0.042, 0.03],
                6,
            ),
            yarn,
        )
    )
    for s in (1, -1):
        P.append(
            Part(
                tube(
                    [
                        (s * 0.16, 0.80, -0.01),
                        (s * 0.235, 0.75, 0),
                        (s * 0.25, 0.66, 0.01),
                        (s * 0.235, 0.58, 0.02),
                        (s * 0.24, 0.53, 0.02),
                    ],
                    [0.05, 0.052, 0.05, 0.032, 0.045],
                    7,
                ),
                yarn,
            )
        )
        P.append(ball_((s * 0.238, 0.575, 0.02), (0.045, 0.022, 0.045), "#f2b632", 1))
        P.append(
            Part(
                tube([(s * 0.10, 0.57, 0), (s * 0.20, 0.50, 0.02), (s * 0.285, 0.41, 0.04)], [0.05, 0.045, 0.036], 7),
                lambda p, n, s=s: np.where((abs(p[:, 0]) < 0.19)[:, None], wh, sk),
            )
        )
        P.append(ball_((s * 0.30, 0.385, 0.045), (0.042, 0.045, 0.035), sk * 1.0 if 0 else "#f3c9a2", 1))
        P.append(
            Part(
                tube([(s * 0.075, 0.24, 0), (s * 0.08, 0.10, 0.0), (s * 0.08, 0.04, 0.01)], [0.046, 0.042, 0.045], 8),
                lambda p, n: np.where((np.sin(p[:, 1] * 95) > 0)[:, None], wh, hexc("#e4573d")),
            )
        )
        P.append(ball_((s * 0.08, 0.035, 0.035), (0.052, 0.038, 0.08), "#4a2a20", 1))
    dress = turned([(0, 0.60), (0.085, 0.60), (0.10, 0.50), (0.12, 0.42), (0.23, 0.20), (0.215, 0.195), (0, 0.26)], 18)

    def dc(p, n):
        o = np.tile(dr, (len(p), 1))
        y = p[:, 1]
        a = np.arctan2(p[:, 0], p[:, 2])
        o[y < 0.235] = wh
        o[(abs(y - 0.425) < 0.014)] = hexc("#f2b632")
        g = (
            (np.hypot(((a * 3 + np.floor(y * 13) * 0.5) % 1 - 0.5), ((y * 13) % 1 - 0.5)) < 0.2)
            & (y < 0.40)
            & (y > 0.24)
        )
        o[g] = wh
        o[(a**2 / 0.16 + ((y - 0.37) / 0.10) ** 2 < 1) & (y < 0.41) & (p[:, 2] > 0)] = wh
        return o

    P.append(Part(dress, dc))
    return built(P), dict(turn=(0, -20, 0), faces=1500, angle=65)


@made
def kite():
    V = [(0, 1.0, 0), (0.33, 0.64, 0), (0, 0.16, 0), (-0.33, 0.64, 0), (0, 0.64, 0.07), (0, 0.64, 0.05)]
    F = [[4, 0, 3], [4, 3, 2], [4, 2, 1], [4, 1, 0], [5, 3, 0], [5, 2, 3], [5, 1, 2], [5, 0, 1]]
    m = T.Trimesh(V, F, process=False)

    def c(p, n):
        x, y = p[:, 0], p[:, 1]
        u = y > 0.64
        r = x > 0
        o = np.zeros((len(p), 3))
        o[u & r] = hexc("#f2b632")
        o[u & ~r] = hexc("#e4573d")
        o[~u & r] = hexc("#3f9fd0")
        o[~u & ~r] = hexc("#55b560")
        o[(abs(x) < 0.012) | (abs(y - 0.64) < 0.012)] = hexc("#8a5a34")
        return o

    path = [(0, 0.17, 0), (0.05, 0.10, 0), (-0.03, 0.02, 0.02), (0.06, -0.07, 0), (0.0, -0.16, 0.02), (0.09, -0.24, 0)]
    P = [Part(m, c), Part(tube(path, [0.008] * 6, 5), "#f5e3b8")]
    for (x, y, z), k in zip(path[1:], ("#e4573d", "#f2b632", "#3f9fd0", "#55b560", "#e4573d")):
        for s in (1, -1):
            P.append(
                Part(
                    T.Trimesh(
                        [
                            (x, y, z - 0.01),
                            (x + s * 0.085, y + 0.045, z),
                            (x + s * 0.085, y - 0.045, z),
                            (x, y, z + 0.02),
                        ],
                        (
                            [[0, 1, 2], [3, 2, 1], [0, 2, 3], [0, 3, 1]]
                            if s < 0
                            else [[0, 2, 1], [3, 1, 2], [0, 3, 2], [0, 1, 3]]
                        ),
                        process=False,
                    ),
                    k,
                )
            )
    return built(P), dict(turn=(0, -16, -20), faces=400, angle=30, ink=60)


def rot(m, about, ang, at=(0, 0, 0)):
    m.apply_transform(TT.rotation_matrix(np.radians(ang), about, at))
    return m


def wood(h, ax=1, f=30):
    c = hexc(h)
    return (
        lambda p, n: c
        * (
            1
            + 0.11
            * np.sin(p[:, ax] * f + 6 * noise(p * [1 + 3 * (ax != 0), 1 + 3 * (ax != 1), 1 + 3 * (ax != 2)], 3, 2))
        )[:, None]
    )


@made
def balloon():
    b = turned(
        [
            (0, 0.34),
            (0.035, 0.33),
            (0.02, 0.365),
            (0.03, 0.38),
            (0.13, 0.46),
            (0.24, 0.60),
            (0.285, 0.74),
            (0.25, 0.90),
            (0.14, 0.985),
            (0, 1.0),
        ],
        20,
    )

    def c(p, n):
        o = np.tile(hexc("#e8413a"), (len(p), 1))
        d = n @ np.array([-0.5, 0.62, 0.6])
        o[d > 0.90] = hexc("#ff9a8c")
        o[d > 0.965] = hexc("#ffe3dc")
        o[p[:, 1] < 0.38] = hexc("#b82a2a")
        return o

    return built(
        [
            Part(b, c),
            Part(
                tube(
                    [
                        (0, 0.34, 0),
                        (0.03, 0.27, 0),
                        (-0.02, 0.19, 0.01),
                        (0.03, 0.11, 0),
                        (0, 0.03, 0),
                        (0.02, -0.03, 0),
                    ],
                    [0.010] * 6,
                    5,
                ),
                "#f6ead0",
            ),
        ]
    ), dict(turn=(0, 0, -10), faces=520, angle=60)


@made
def board():
    W, H = 1.0, 0.66
    fr = wood("#9a5a30", 0, 26)

    def c(p, n):
        o = np.tile(hexc("#2f6b55"), (len(p), 1)) * (1 + 0.05 * noise(p, 4, 2, 3))[:, None]
        f = n[:, 2] > 0.5
        x, y = p[:, 0], p[:, 1] - 0.40
        w = hexc("#f3f1e2")
        L = lambda a, b, t=0.010: (
            lambda d, e: np.linalg.norm(
                np.stack([x, y], 1)
                - (np.array(a) + np.clip(((np.stack([x, y], 1) - a) @ d) / (d @ d), 0, 1)[:, None] * d),
                axis=1,
            )
            < t
        )(np.array(b, float) - np.array(a, float), 0)
        q = np.zeros(len(p), bool)
        for a, b in (
            ((-0.38, -0.06), (-0.31, 0.16)),
            ((-0.31, 0.16), (-0.24, -0.06)),
            ((-0.35, 0.02), (-0.27, 0.02)),
            ((-0.14, -0.06), (-0.14, 0.16)),
        ):
            q |= L(a, b)
        for cy, r in ((0.105, 0.052), (-0.005, 0.060)):
            d = np.hypot(x + 0.14, y - cy)
            q |= (abs(d - r) < 0.010) & (x > -0.14)
        d = np.hypot(x - 0.07, y - 0.05)
        q |= (abs(d - 0.105) < 0.010) & ~((x > 0.11) & (abs(y - 0.05) < 0.07))
        o[f & q] = w
        k = f & (np.hypot(x - 0.32, y - 0.09) < 0.05)
        o[k] = hexc("#f5d36a")
        a = np.arctan2(y - 0.09, x - 0.32)
        r = np.hypot(x - 0.32, y - 0.09)
        o[f & (r > 0.068) & (r < 0.105) & (abs(((a / (np.pi / 4)) % 1) - 0.5) > 0.40)] = hexc("#f5d36a")
        q = abs(y + 0.16 - 0.012 * np.sin(x * 40)) < 0.008
        o[f & q & (x > -0.38) & (x < 0.16)] = hexc("#a9dff0")
        return o

    P = [
        Part(box(W - 0.06, H - 0.06, 0.03, (0, 0.72, 0)), lambda p, n: c(p - [0, 0.32, 0], n)),
        Part(box(W, 0.055, 0.06, (0, 0.72 + H / 2 - 0.02, 0)), fr),
        Part(box(W, 0.055, 0.06, (0, 0.72 - H / 2 + 0.02, 0)), fr),
        Part(box(W - 0.1, 0.02, 0.10, (0, 0.72 - H / 2 + 0.03, 0.06)), fr),
    ]
    for s in (1, -1):
        P += [
            Part(box(0.055, H + 0.0, 0.06, (s * (W / 2 - 0.02), 0.72, 0)), wood("#9a5a30", 1, 26)),
            Part(box(0.05, 0.44, 0.05, (s * (W / 2 - 0.04), 0.20, 0)), wood("#8a4f2b", 1, 26)),
            Part(box(0.055, 0.05, 0.36, (s * (W / 2 - 0.04), 0.02, 0)), wood("#8a4f2b", 2, 26)),
        ]
    P += [
        Part(box(0.09, 0.022, 0.022, (-0.2, 0.45, 0.08)), "#fdfbf2"),
        Part(box(0.11, 0.04, 0.05, (0.18, 0.455, 0.075)), "#d9734a"),
    ]
    return built(P), dict(turn=(0, -24, 0), faces=300, angle=35, ink=60)


@made
def train():
    red, blk, gold, cream = map(hexc, ("#d13f35", "#3a3f47", "#e6b243", "#f7ead0"))
    P = []
    cyl = lambda r, l, at, ax="z", s=20: (
        lambda m: (lay(m, 0, 90, 0) if ax == "x" else lay(m, 90, 0, 0) if ax == "y" else m, m.apply_translation(at), m)[
            2
        ]
    )(C.cylinder(r, l, sections=s))

    def boiler(p, n):
        o = np.tile(red, (len(p), 1))
        x = p[:, 0]
        o[(abs(x - 0.30) < 0.014) | (abs(x - 0.06) < 0.014) | (abs(x + 0.12) < 0.014)] = gold
        f = n[:, 0] > 0.8
        o[f] = blk
        r = np.hypot(p[:, 1] - 0.40, p[:, 2])
        o[f & (abs(r - 0.11) < 0.012)] = gold
        o[f & (r < 0.035)] = gold
        return o

    P.append(Part(cyl(0.155, 0.62, (0.15, 0.40, 0), "x", 22), boiler))
    P.append(Part(rbox(0.98, 0.07, 0.34, 0.012, (0, 0.215, 0), 1), flat("#3a3f47")))

    def cab(p, n):
        o = np.tile(red, (len(p), 1))
        y, z, x = p[:, 1], p[:, 2], p[:, 0]
        s = abs(n[:, 2]) > 0.5
        w = s & (abs(x + 0.32) < 0.085) & (y > 0.47) & (y < 0.66)
        o[w] = hexc("#8fd0e6")
        o[s & (np.maximum(abs(x + 0.32) / 0.10, abs(y - 0.565) / 0.11) < 1) & ~w] = gold
        f = abs(n[:, 0]) > 0.5
        w = f & (abs(z) < 0.10) & (y > 0.58) & (y < 0.68)
        o[w] = hexc("#8fd0e6")
        o[y < 0.285] = gold
        return o

    P += [
        Part(box(0.30, 0.48, 0.36, (-0.32, 0.49, 0)), cab),
        Part(rbox(0.38, 0.05, 0.44, 0.02, (-0.32, 0.755, 0), 2), flat("#3a3f47")),
    ]
    P.append(
        Part(
            (
                lay(
                    turned(
                        [
                            (0, 0),
                            (0.05, 0),
                            (0.045, 0.13),
                            (0.085, 0.19),
                            (0.085, 0.215),
                            (0.055, 0.215),
                            (0.05, 0.17),
                            (0, 0.17),
                        ],
                        16,
                    )
                ).apply_translation((0.33, 0.54, 0))
                if 0
                else (lambda m: (m.apply_translation((0.33, 0.54, 0)), m)[1])(
                    turned(
                        [
                            (0, 0),
                            (0.05, 0),
                            (0.045, 0.13),
                            (0.085, 0.19),
                            (0.085, 0.215),
                            (0.055, 0.215),
                            (0.05, 0.17),
                            (0, 0.17),
                        ],
                        16,
                    )
                )
            ),
            lambda p, n: np.where((p[:, 1] > 0.72)[:, None], gold, blk),
        )
    )
    P.append(
        Part(
            (lambda m: (m.apply_translation((0.09, 0.54, 0)), m)[1])(
                turned([(0, 0), (0.055, 0), (0.055, 0.05), (0.035, 0.085), (0, 0.095)], 14)
            ),
            flat("#e6b243"),
        )
    )

    def wh(p, n, cx, r0):
        x, y = p[:, 0] - cx, p[:, 1] - r0
        r = np.hypot(x, y)
        o = np.tile(blk, (len(p), 1))
        k = abs(n[:, 2]) > 0.5
        o[k & (r < r0 * 0.80)] = red
        a = np.arctan2(y, x)
        o[k & (r < r0 * 0.80) & (r > r0 * 0.25) & (abs(((a / (np.pi / 3)) % 1) - 0.5) > 0.33)] = cream
        o[k & (r < r0 * 0.22)] = gold
        return o

    for s in (1, -1):
        for cx, r in ((-0.33, 0.135), (-0.02, 0.135), (0.24, 0.095), (0.42, 0.095)):
            P.append(Part(cyl(r, 0.05, (cx, r, s * 0.185), "z", 18), lambda p, n, cx=cx, r=r: wh(p, n, cx, r)))
        P.append(Part(box(0.36, 0.03, 0.02, (-0.17, 0.135, s * 0.22)), flat("#e6b243")))
    g = T.Trimesh(
        [
            (0.49, 0.24, -0.17),
            (0.49, 0.24, 0.17),
            (0.49, 0.03, -0.17),
            (0.49, 0.03, 0.17),
            (0.63, 0.03, 0),
            (0.50, 0.24, 0),
        ],
        [[0, 2, 4], [0, 4, 5], [1, 4, 3], [1, 5, 4], [2, 3, 4], [0, 5, 1], [0, 1, 3], [0, 3, 2]],
        process=False,
    )
    g.fix_normals()
    P.append(Part(g, lambda p, n: np.where((np.sin(p[:, 2] * 70) > 0.3)[:, None], gold, blk)))
    return built(P), dict(turn=(0, -42, 0), faces=1300, angle=45)


@made
def rocket():
    b = turned(
        [
            (0, 0.14),
            (0.09, 0.14),
            (0.13, 0.18),
            (0.165, 0.34),
            (0.17, 0.52),
            (0.15, 0.70),
            (0.10, 0.86),
            (0.04, 0.97),
            (0, 1.0),
        ],
        20,
    )
    R, W = hexc("#d8402f"), hexc("#f6f1e4")

    def c(p, n):
        y = p[:, 1]
        o = np.tile(W, (len(p), 1))
        o[y > 0.76] = R
        o[(y < 0.23)] = hexc("#8c97a3")
        o[abs(y - 0.27) < 0.018] = R
        a = np.arctan2(p[:, 0], p[:, 2])
        r = np.hypot(a * 0.165, y - 0.58)
        o[r < 0.082] = hexc("#8c97a3")
        o[r < 0.060] = hexc("#49a8d8")
        o[(r < 0.060) & ((a * 0.165 + y - 0.58) > 0.035)] = hexc("#bfe6f5")
        r = np.hypot(a * 0.165, y - 0.41)
        o[r < 0.042] = hexc("#8c97a3")
        o[r < 0.028] = hexc("#49a8d8")
        return o

    P = [Part(b, c)]
    for k in range(4):
        t = k * np.pi / 2 + np.pi / 4
        V = [(0.14, 0.46, 0), (0.155, 0.20, 0), (0.31, 0.05, 0), (0.315, 0.20, 0), (0.22, 0.38, 0)]
        V = [(x, y, z + s * 0.018) for s in (1, -1) for x, y, z in V]
        n = 5
        F = (
            [[0, i, i + 1] for i in range(1, 4)]
            + [[n, n + i + 1, n + i] for i in range(1, 4)]
            + [q for i in range(n) for j in [(i + 1) % n] for q in ([i, n + j, j], [i, n + i, n + j])]
        )
        m = T.Trimesh(V, F, process=False)
        m.fix_normals()
        rot(m, [0, 1, 0], np.degrees(t))
        P.append(Part(m, flat("#d8402f")))
    P.append(
        Part(
            turned([(0, 0.15), (0.06, 0.14), (0.085, 0.07), (0.05, -0.03), (0, -0.13)], 12),
            lambda p, n: mix(
                np.tile(hexc("#ffe07a"), (len(p), 1)),
                hexc("#f0702a"),
                np.clip((0.08 - p[:, 1]) / 0.18 + 0.35 * noise(p, 14, 3), 0, 1),
            ),
        )
    )
    return built(P), dict(turn=(0, 0, -16), faces=760, angle=45)


@made
def sign():
    def arrow(y, s, w, h=0.17):
        q = [
            (-w * 0.45 * s, -h / 2),
            (w * 0.40 * s, -h / 2),
            (w * 0.62 * s, 0),
            (w * 0.40 * s, h / 2),
            (-w * 0.45 * s, h / 2),
        ]
        V = [(x, y + v, z) for z in (0.085, 0.03) for x, v in q]
        n = 5
        F = (
            [[0, i, i + 1] for i in range(1, 4)]
            + [[n, n + i + 1, n + i] for i in range(1, 4)]
            + [q for i in range(n) for j in [(i + 1) % n] for q in ([i, n + j, j], [i, n + i, n + j])]
        )
        m = T.Trimesh(V, F, process=False)
        m.fix_normals()
        return m

    def face(cy, s, w, col):
        c0 = hexc(col)

        def f(p, n):
            o = wood(col, 0, 22)(p, n)
            k = n[:, 2] > 0.5
            x, y = p[:, 0] * s, p[:, 1] - cy
            ink = hexc("#fdf3dc")
            o[k & (abs(y) < 0.016) & (x > -w * 0.30) & (x < w * 0.36)] = ink
            o[k & (abs(abs(y) + (x - w * 0.44) * 0.9) < 0.020) & (x > w * 0.26) & (x < w * 0.46)] = ink
            return o

        return f

    P = [
        Part(box(0.085, 1.0, 0.06, (0, 0.5, 0)), wood("#8a5a34", 1, 24)),
        Part(arrow(0.83, 1, 0.72), face(0.83, 1, 0.72, "#3f8fa8")),
        Part(arrow(0.60, -1, 0.66), face(0.60, -1, 0.66, "#d9683a")),
        Part(arrow(0.37, 1, 0.52), face(0.37, 1, 0.52, "#6aa04a")),
    ]
    for i, (x, z) in enumerate(((-0.10, 0.05), (0.09, 0.07), (0.02, -0.09), (0.0, 0.11))):
        P.append(Part(blob((x, 0.03, z), 0.07, i + 4, 1, 0.7, 0.2), flat("#9a9186")))
    return built(P), dict(turn=(0, -16, 0), faces=420, angle=40, ink=60)


@made
def bridge():
    n = 17
    X = np.linspace(-0.55, 0.55, n)
    top = 0.20 + 0.20 * (1 - (X / 0.55) ** 2)
    ar = lambda x: np.where(abs(x) < 0.30, np.sqrt(np.maximum(0, 1 - (x / 0.30) ** 2)) * 0.26, 0)
    V = []
    F = []
    d = 0.16
    for z in (d, -d):
        for x, t in zip(X, top):
            V += [(x, float(ar(x)), z), (x, t, z)]
    for i in range(n - 1):
        a = 2 * i
        k = 2 * n
        F += [
            [a, a + 2, a + 3],
            [a, a + 3, a + 1],
            [k + a, k + a + 3, k + a + 2],
            [k + a, k + a + 1, k + a + 3],
            [a + 1, a + 3, k + a + 3],
            [a + 1, k + a + 3, k + a + 1],
            [a, k + a + 2, a + 2],
            [a, k + a, k + a + 2],
        ]
    F += [
        [0, 1, 2 * n + 1],
        [0, 2 * n + 1, 2 * n],
        [2 * n - 2, 4 * n - 1, 2 * n - 1],
        [2 * n - 2, 4 * n - 2, 4 * n - 1],
    ]
    m = T.Trimesh(V, F, process=False)
    m.fix_normals()

    def st(p, n):
        x, y = p[:, 0], p[:, 1]
        s = abs(n[:, 2]) > 0.5
        r = np.hypot(x / 0.30, y / 0.26)
        v = y * 16
        u = x * 9 + 0.5 * (np.floor(v) % 2)
        br = (abs(v % 1 - 0.5) > 0.42) | (abs(u % 1 - 0.5) > 0.45)
        k = noise(np.c_[np.floor(u), np.floor(v), 0 * u], 2.3, 7)
        o = hexc("#b9a68c") * (1 + 0.16 * k)[:, None]
        o[s & br] = hexc("#7c6a58")
        a = np.arctan2(y / 0.26, x / 0.30) * 7 / np.pi * 1.6
        ring = s & (r < 1.26)
        o[ring] = (hexc("#cdb999") * (1 + 0.1 * np.sign(np.sin(a * np.pi)))[:, None])[ring]
        o[ring & (abs(a % 1 - 0.5) > 0.44)] = hexc("#7c6a58")
        o[s & (abs(r - 1.27) < 0.02)] = hexc("#7c6a58")
        t = n[:, 1] > 0.5
        o[t] = hexc("#a8825a")
        o[t & (abs((x * 15) % 1 - 0.5) > 0.44)] = hexc("#6f4f36")
        return o

    P = [Part(m, st)]
    for s in (1, -1):
        pth = [(x, t + 0.075, s * (d - 0.015)) for x, t in zip(X[::2], top[::2])]
        P.append(Part(tube(pth, [0.022] * len(pth), 6), flat("#8f7d68")))
        for x, t in zip(X[::2], top[::2]):
            P.append(Part(box(0.045, 0.10, 0.045, (x, t + 0.035, s * (d - 0.015))), flat("#a8967e")))
    w = C.cylinder(0.56, 0.03, sections=26)
    lay(w, 90)
    w.vertices = w.vertices * [1.05, 1, 0.62]
    w.apply_translation((0, -0.015, 0))

    def wt(p, n):
        o = np.tile(hexc("#4fb0d6"), (len(p), 1))
        o[abs(np.sin(p[:, 2] * 38 + np.sin(p[:, 0] * 16) * 1.3)) > 0.95] = hexc("#c4ecf7")
        g = abs(p[:, 0]) > 0.36 + 0.03 * np.sin(p[:, 2] * 20)
        o[g] = hexc("#7db04f")
        return o

    P.append(Part(w, wt))
    return built(P), dict(turn=(6, -26, 0), faces=900, angle=45)


@made
def house():
    w, h, d = 0.66, 0.46, 0.52
    roof = hexc("#cf4f35")

    def wall(p, n):
        o = np.tile(hexc("#f4e3bd"), (len(p), 1))
        x, y, z = p.T
        f = abs(n[:, 2]) > 0.5
        s = abs(n[:, 0]) > 0.5
        o[y < 0.06] = hexc("#a08a74")
        fr, gl = hexc("#fbf7ea"), hexc("#79c3e0")

        def win(m, u, v, cu, cv, a=0.075):
            e = np.maximum(abs(u - cu) / a, abs(v - cv) / a)
            o[m & (e < 1.28)] = fr
            i = m & (e < 1)
            o[i] = gl
            o[i & ((abs(u - cu) < 0.007) | (abs(v - cv) < 0.007))] = fr

        win(f, x, y, 0.19, 0.27)
        win(f, x, y, 0, 0.57, 0.055)
        win(s, z, y, -0.12, 0.27)
        win(s, z, y, 0.12, 0.27)
        dr = f & (z > 0) & (abs(x + 0.14) < 0.075) & (y < 0.33)
        o[f & (z > 0) & (abs(x + 0.14) < 0.092) & (y < 0.348)] = fr
        o[dr] = hexc("#3f7f8f")
        o[dr & (np.hypot(x + 0.095, y - 0.17) < 0.011)] = hexc("#f2c24a")
        win(f & (z < 0), x, y, -0.15, 0.27)
        return o

    pk = 0.80
    V = [(-w / 2, 0, d / 2), (w / 2, 0, d / 2), (w / 2, h, d / 2), (0, pk - 0.03, d / 2), (-w / 2, h, d / 2)]
    V = V + [(x, y, -z) for x, y, z in V]
    n = 5
    F = [[0, 1, 2], [0, 2, 3], [0, 3, 4]]
    F += [[a + 5, c + 5, b + 5] for a, b, c in F] + [
        q for i in range(n) for j in [(i + 1) % n] for q in ([i, n + j, j], [i, n + i, n + j])
    ]
    m = T.Trimesh(V, F, process=False)
    m.fix_normals()
    P = [Part(m, wall)]
    for s in (1, -1):
        L = np.hypot(w / 2 + 0.07, pk - h + 0.06)
        b = box(L, 0.045, d + 0.12, (0, 0, 0))
        rot(b, [0, 0, 1], -s * np.degrees(np.arctan2(pk - h + 0.045, w / 2 + 0.07)))
        b.apply_translation((s * (w / 4 + 0.035), (pk + h) / 2 + 0.005, 0))

        def rf(p, n):
            u = p[:, 1] * 22
            v = p[:, 2] * 11 + 0.5 * (np.floor(u) % 2)
            o = roof * (1 + 0.13 * noise(np.c_[np.floor(u), np.floor(v), 0 * u], 2.7, 3))[:, None]
            o[(u % 1 < 0.14) | (abs(v % 1 - 0.5) > 0.45)] = hexc("#8c2f24")
            return o

        P.append(Part(b, rf))
    P.append(
        Part(
            box(0.10, 0.22, 0.10, (0.18, 0.80, -0.08)),
            lambda p, n: np.where((((p[:, 1] * 26) % 1 < 0.15))[:, None], hexc("#7a3a2c"), hexc("#b5664c")),
        )
    )
    P.append(Part(box(0.13, 0.03, 0.13, (0.18, 0.915, -0.08)), flat("#8f7d68")))
    P.append(Part(box(0.22, 0.03, 0.10, (-0.14, 0.015, d / 2 + 0.05)), flat("#a08a74")))
    for x in (0.14, 0.25):
        P.append(
            Part(
                blob((x, 0.06, d / 2 + 0.05), 0.07, int(x * 100), 1, 1.0, 0.2), leaves("#a9cf5c", "#5d9a3e", "#34703a")
            )
        )
    return built(P), dict(turn=(0, -32, 0), faces=420, angle=35, ink=60)


def slab(pts, t, z=0.0):
    """a flat shape with a thickness, from its outline"""
    from shapely.geometry import Polygon

    q = C.extrude_polygon(Polygon(pts), t)
    q.apply_translation((0, 0, z - t / 2))
    return q


def dome(pts, mid, t, r=0.5):
    """a flat shape that swells towards its middle"""
    n = len(pts)
    V = []
    for k, z in ((1.0, 0), (0.86, t * 0.55), (r, t * 0.92)):
        V += [(mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k, z) for x, y in pts]
    for k, z in ((0.86, -t * 0.55), (r, -t * 0.92)):
        V += [(mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k, z) for x, y in pts]
    V += [(mid[0], mid[1], t), (mid[0], mid[1], -t)]
    F = []
    for i in range(n):
        j = (i + 1) % n
        for a, b in ((0, n), (n, 2 * n)):
            F += [[a + i, a + j, b + j], [a + i, b + j, b + i]]
        F.append([2 * n + i, 2 * n + j, 5 * n])
        for a, b in ((0, 3 * n), (3 * n, 4 * n)):
            F += [[a + i, b + j, a + j], [a + i, b + i, b + j]]
        F.append([4 * n + i, 5 * n + 1, 4 * n + j])
    m = T.Trimesh(V, F, process=False)
    m.fix_normals()
    return m


@made
def pen():
    b = turned(
        [
            (0, 0),
            (0.010, 0.0),
            (0.014, 0.035),
            (0.030, 0.11),
            (0.036, 0.13),
            (0.036, 0.34),
            (0.032, 0.36),
            (0.034, 0.90),
            (0.030, 0.93),
            (0.014, 0.935),
            (0.014, 1.0),
            (0, 1.0),
        ],
        14,
    )

    def c(p, n):
        y = p[:, 1]
        o = np.tile(hexc("#2f74c8"), (len(p), 1))
        o[y < 0.125] = hexc("#d3dbe2")
        g = (y > 0.13) & (y < 0.35)
        o[g] = hexc("#20304a")
        o[g & (np.sin(y * 190) > 0.5)] = hexc("#3a4f74")
        o[y > 0.93] = hexc("#d3dbe2")
        o[abs(y - 0.64) < 0.012] = hexc("#d3dbe2")
        return o

    return built(
        [
            Part(b, c),
            Part(box(0.020, 0.24, 0.012, (0, 0.80, 0.052)), flat("#d3dbe2")),
            Part(box(0.020, 0.02, 0.03, (0, 0.915, 0.04)), flat("#d3dbe2")),
        ]
    ), dict(turn=(0, 0, -30), faces=420, angle=45)


@made
def trafficlight():
    P = [
        Part(rbox(0.30, 0.76, 0.20, 0.05, (0, 0.62, 0), 3), flat("#f0b52e")),
        Part(box(0.34, 0.04, 0.06, (0, 0.62, -0.10)), flat("#3a3f47")),
        Part(turned([(0, 0), (0.11, 0), (0.11, 0.04), (0.045, 0.06), (0.045, 0.26), (0, 0.26)], 12), flat("#4a515b")),
    ]
    for y, cl, hi in ((0.86, "#e63a2e", "#ff8f7a"), (0.62, "#f2c21f", "#ffe78a"), (0.38, "#3fae49", "#9be58f")):
        d = C.cylinder(0.088, 0.03, sections=20)
        d.apply_translation((0, y, 0.105))
        P.append(
            Part(
                d,
                lambda p, n, y=y, cl=cl, hi=hi: np.where(
                    (np.hypot(p[:, 0] + 0.028, p[:, 1] - y - 0.030) < 0.026)[:, None],
                    hexc(hi),
                    np.where((np.hypot(p[:, 0], p[:, 1] - y) > 0.078)[:, None], hexc("#3a3f47"), hexc(cl)),
                ),
            )
        )
        a = np.linspace(np.radians(8), np.radians(172), 9)
        V = []
        F = []
        for t in a:
            for r, z in (
                (0.098, 0.10),
                (0.098, 0.20 * (0.55 + 0.45 * np.sin(t)) + 0.02),
                (0.086, 0.20 * (0.55 + 0.45 * np.sin(t)) + 0.02),
                (0.086, 0.10),
            ):
                V.append((r * np.cos(t), y + r * np.sin(t), z))
        for i in range(8):
            for j in range(4):
                q = i * 4 + j
                w = i * 4 + (j + 1) % 4
                F += [[q, w, w + 4], [q, w + 4, q + 4]]
        v = T.Trimesh(V, F, process=False)
        v.fix_normals()
        P.append(Part(v, flat("#3a3f47")))
    return built(P), dict(turn=(0, -26, 0), faces=900, angle=45)


@made
def flower():
    P = [
        Part(
            tube([(0, 0, 0), (0.02, 0.2, 0), (-0.01, 0.42, 0), (0, 0.64, 0.0)], [0.024, 0.02, 0.018, 0.02], 7),
            flat("#4f9a3e"),
        )
    ]

    def pet(p, n):
        r = np.hypot(p[:, 0], p[:, 1] - 0.72)
        return mix(
            np.tile(hexc("#f05a78"), (len(p), 1)),
            hexc("#ffc1cb"),
            np.clip((r - 0.10) / 0.17 + 0.25 * np.sin(np.arctan2(p[:, 1] - 0.72, p[:, 0]) * 40) * 0.3, 0, 1),
        )

    for k in range(7):
        t = k * 2 * np.pi / 7 + 0.2
        e = C.icosphere(2, 1.0)
        e.vertices = e.vertices * [0.125, 0.078, 0.030] + [0.165, 0, 0]
        rot(e, [0, 1, 0], -16)
        rot(e, [0, 0, 1], np.degrees(t))
        e.apply_translation((0, 0.72, 0.02))
        P.append(Part(e, pet))
    P.append(
        ball_(
            (0, 0.72, 0.055),
            (0.088, 0.088, 0.05),
            lambda p, n: np.where((noise(p, 70, 5, 1) > 0.1)[:, None], hexc("#ffd24a"), hexc("#e79a22")),
        )
    )
    for s, y in ((1, 0.20), (-1, 0.30)):
        f = lambda u, v, s=s, y=y: (
            s * (0.02 + 0.30 * v),
            y + 0.16 * np.sin(v * 2.0) + 0.0 * u,
            (u - 0.5) * 0.17 * np.sin(np.pi * np.minimum(1, v * 0.93 + 0.07)) ** 0.8 + 0 * v,
        )
        P.append(
            Part(
                grid(f, 5, 7, 0.012),
                lambda p, n, y=y: np.where((abs(p[:, 2]) < 0.006)[:, None], hexc("#bfe08a"), hexc("#5faa45")),
            )
        )
    return built(P), dict(turn=(0, -18, 0), faces=1100, angle=60)


@made
def leaf():
    def sh(v):
        return 0.25 * np.sin(np.pi * np.clip(v, 0, 1) ** 0.78) ** 0.9

    f = lambda u, v: (
        (u - 0.5) * 2 * sh(v * 0.985 + 0.008) + 0.0,
        0.16 + 0.82 * v,
        0.10 * np.sin(v * 3) + 0.07 * abs(u - 0.5) * 2 * np.sin(np.pi * v),
    )
    g = grid(f, 7, 13, 0.016)

    def c(p, n):
        x, y = p[:, 0], (p[:, 1] - 0.16) / 0.82
        o = mix(
            np.tile(hexc("#7cc04a"), (len(p), 1)), hexc("#3f8f3a"), np.clip(abs(x) * 3.2 + 0.2 * noise(p, 7, 2), 0, 1)
        )
        o[abs(x) < 0.010] = hexc("#d3eb9a")
        q = (y * 9 - abs(x) * 13) % 1
        o[(abs(q - 0.5) > 0.445) & (abs(x) > 0.01)] = hexc("#b9dd7c")
        return o

    return built(
        [
            Part(g, c),
            Part(
                tube([(0, 0.17, 0), (0.005, 0.08, -0.01), (0.035, 0, -0.03)], [0.013, 0.015, 0.018], 6), flat("#6fae45")
            ),
        ]
    ), dict(turn=(-10, -22, -26), faces=420, angle=60)


@made
def sun():
    P = [
        ball_(
            (0, 0.5, 0),
            (0.27, 0.27, 0.27),
            lambda p, n: mix(
                np.tile(hexc("#ffc62e"), (len(p), 1)),
                hexc("#ffe98a"),
                np.clip((n @ np.array([-0.4, 0.6, 0.6])) * 1.3 - 0.2, 0, 1),
            ),
            3,
        )
    ]
    for k in range(12):
        t = k * np.pi / 6
        L = 0.50 if k % 2 == 0 else 0.41
        w = 0.062
        a = np.array([np.cos(t), np.sin(t), 0])
        b = np.array([-np.sin(t), np.cos(t), 0])
        z = np.array([0, 0, 1])
        o = np.array([0, 0.5, 0])
        V = [
            o + a * 0.285 + b * w,
            o + a * 0.285 + z * w * 0.8,
            o + a * 0.285 - b * w,
            o + a * 0.285 - z * w * 0.8,
            o + a * L,
        ]
        m = T.Trimesh(V, [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [0, 3, 2], [0, 2, 1]], process=False)
        m.fix_normals()
        P.append(Part(m, flat("#f59a23")))
    return built(P), dict(turn=(0, -14, 0), faces=720, angle=40)


@made
def moon():
    a = np.linspace(np.radians(62), np.radians(298), 15)
    b = np.linspace(np.radians(290), np.radians(70), 13)
    R = 0.48
    pts = [(R * np.cos(t), 0.5 + R * np.sin(t)) for t in a]
    c0 = np.array([0.235, 0.5])
    r = np.hypot(R * np.cos(a[0]) - c0[0], R * np.sin(a[0]))
    e0 = np.arctan2(R * np.sin(a[-1]), R * np.cos(a[-1]) - c0[0]) % (2 * np.pi)
    e1 = np.arctan2(R * np.sin(a[0]), R * np.cos(a[0]) - c0[0])
    pts += [(c0[0] + r * np.cos(t), 0.5 + r * np.sin(t)) for t in np.linspace(e0, e1, 13)[1:-1]]
    # a crescent: round from side to side along its back
    n = 17
    A = np.linspace(0, 1, n)
    V = []
    F = []
    k = 8
    for s in A:
        t = np.radians(62) + s * np.radians(236)
        o = np.array([R * np.cos(t), 0.5 + R * np.sin(t)])
        q = e1 - 0 * s
        tt = e1 + (e0 - e1) * s
        i = np.array([c0[0] + r * np.cos(tt), 0.5 + r * np.sin(tt)])
        m = (o + i) / 2
        h = np.linalg.norm(o - i) / 2 + 1e-3
        d = (o - i) / (2 * h)
        for j in range(k):
            an = j * 2 * np.pi / k
            V.append((m[0] + d[0] * h * np.cos(an), m[1] + d[1] * h * np.cos(an), h * 0.62 * np.sin(an)))
    for i in range(n - 1):
        for j in range(k):
            x = i * k + j
            y = i * k + (j + 1) % k
            F += [[x, y, y + k], [x, y + k, x + k]]
    m = T.Trimesh(V, F, process=False)
    outward(m)

    def c(p, n):
        o = np.tile(hexc("#f6e3a1"), (len(p), 1)) * (1 + 0.05 * noise(p, 5, 3, 2))[:, None]
        for x, y, w in (
            (-0.36, 0.62, 0.045),
            (-0.30, 0.40, 0.060),
            (-0.41, 0.50, 0.028),
            (-0.20, 0.23, 0.038),
            (-0.17, 0.80, 0.036),
        ):
            d = np.hypot(p[:, 0] - x, p[:, 1] - y)
            o[d < w] = hexc("#dcc27a")
            o[(d < w) & ((p[:, 0] - x - (p[:, 1] - y)) < -0.35 * w)] = hexc("#c2a55e")
        return o

    return built([Part(m, c)]), dict(turn=(0, -16, -14), faces=520, angle=70)


@made
def star():
    pts = []
    for k in range(5):
        t = np.pi / 2 + k * 2 * np.pi / 5
        pts += [
            (0.5 * np.cos(t - 0.10), 0.5 + 0.47 * np.sin(t - 0.10)),
            (0.5 * np.cos(t + 0.10) * 1.0, 0.5 + 0.47 * np.sin(t + 0.10)),
            (0.235 * np.cos(t + np.pi / 5), 0.5 + 0.235 * np.sin(t + np.pi / 5)),
        ]
    m = dome(pts, (0, 0.5), 0.13, 0.45)

    def c(p, n):
        o = np.tile(hexc("#fcc52f"), (len(p), 1))
        d = n @ np.array([-0.45, 0.6, 0.65])
        o[d > 0.86] = hexc("#ffe78a")
        o[abs(p[:, 2]) < 0.035] = hexc("#ef9c20")
        return o

    return built([Part(m, c)]), dict(turn=(0, -20, -8), faces=300, angle=38, ink=55)


@made
def cloud():
    cl = lambda p, n: mix(
        np.tile(hexc("#a9c9e2"), (len(p), 1)),
        hexc("#ffffff"),
        np.clip(0.35 + 0.9 * n[:, 1] + (p[:, 1] - 0.2) * 0.9, 0, 1),
    )
    P = []
    for x, y, z, r in (
        (0, 0.34, 0, 0.24),
        (-0.25, 0.24, 0.03, 0.18),
        (0.26, 0.25, 0.02, 0.19),
        (-0.13, 0.24, 0.13, 0.16),
        (0.13, 0.23, 0.13, 0.17),
        (-0.42, 0.17, 0, 0.11),
        (0.43, 0.17, 0.01, 0.12),
        (0.13, 0.42, -0.03, 0.16),
        (0, 0.2, -0.13, 0.16),
    ):
        e = C.icosphere(2, 1.0)
        v = e.vertices * r * [1, 1, 0.9] + [x, y, z]
        v[:, 1] = np.maximum(v[:, 1], 0.10 + 0.02 * np.sin(v[:, 0] * 9))
        e.vertices = v
        P.append(Part(e, cl))
    return built(P), dict(turn=(0, -18, 0), faces=950, angle=75)


@made
def stone():
    def c(p, n):
        o = hexc("#9aa0a6") * (1 + 0.13 * noise(p, 7, 3, 3) + 0.10 * n[:, 1])[:, None]
        k = abs(noise(p, 3.2, 9, 2)) < 0.018
        o[k] = hexc("#5f666e")
        g = (n[:, 1] > 0.55) & (noise(p, 5, 12, 2) > 0.28)
        o[g] = hexc("#86a95a")
        return o

    a = blob((0, 0.25, 0), 0.42, 5, 2, 0.66, 0.34)
    a.vertices[:, 1] = np.maximum(a.vertices[:, 1], 0)
    b = blob((0.40, 0.10, 0.16), 0.17, 8, 1, 0.8, 0.3)
    b.vertices[:, 1] = np.maximum(b.vertices[:, 1], 0)
    d = blob((-0.38, 0.07, 0.20), 0.11, 3, 1, 0.8, 0.3)
    d.vertices[:, 1] = np.maximum(d.vertices[:, 1], 0)
    return built([Part(a, c), Part(b, c), Part(d, c)]), dict(turn=(0, -24, 0), faces=520, angle=34)


@made
def mountain():
    n = 11
    P = []

    def peak(cx, cz, R, H, seed, snow):
        rng = np.random.default_rng(seed)
        V = [(cx, H, cz)]
        F = []
        rings = [(0.16, 0.82), (0.36, 0.58), (0.62, 0.30), (0.85, 0.11), (1.0, 0)]
        for k, (r, h) in enumerate(rings):
            for i in range(n):
                t = i * 2 * np.pi / n
                w = 1 + (0.20 if i % 2 else -0.12) * (1 - 0.35 * k / 4) + 0.08 * rng.normal()
                V.append(
                    (
                        cx + R * r * w * np.cos(t),
                        H * h * (1 + (0.05 * rng.normal() if k < 4 else 0)),
                        cz + R * r * w * np.sin(t) * 0.85,
                    )
                )
        for i in range(n):
            j = (i + 1) % n
            F.append([0, 1 + j, 1 + i])
            for k in range(4):
                a = 1 + k * n
                F += [[a + i, a + j, a + n + j], [a + i, a + n + j, a + n + i]]
        V.append((cx, 0, cz))
        F += [[len(V) - 1, 1 + 4 * n + i, 1 + 4 * n + (i + 1) % n] for i in range(n)]
        m = T.Trimesh(V, F, process=False)
        m.fix_normals()

        def c(p, q):
            y = p[:, 1] / H
            o = (
                hexc("#8b7f8c")
                * (1 + 0.15 * noise(p, 9, seed, 3) + 0.08 * np.sin(p[:, 1] * 60 + 3 * noise(p, 5, 2)))[:, None]
            )
            o[y < 0.20 + 0.06 * noise(p, 12, 4)] = hexc("#6fa650")
            o[y > snow + 0.10 * np.sin(np.arctan2(p[:, 2] - cz, p[:, 0] - cx) * n / 1.0) + 0.05 * noise(p, 14, 3)] = (
                hexc("#fbfdff")
            )
            return o

        return Part(m, c)

    P = [
        peak(-0.07, 0, 0.42, 0.86, 2, 0.60),
        peak(0.27, 0.10, 0.27, 0.52, 5, 0.66),
        peak(-0.36, 0.12, 0.22, 0.38, 8, 2.0),
    ]
    for x, z, s in ((0.02, 0.36, 0.13), (0.11, 0.40, 0.10), (-0.16, 0.37, 0.11)):
        P.append(
            Part(
                C.cone(s * 0.42, s, sections=7)
                .apply_transform(TT.rotation_matrix(-np.pi / 2, [1, 0, 0]))
                .apply_translation((x, 0, z)),
                lambda p, q: hexc("#2f6b45") * (1 + 0.25 * q[:, 1])[:, None],
            )
        )
    return built(P), dict(turn=(0, -14, 0), faces=700, angle=30)


@made
def rainbow():
    cols = ["#e5483d", "#f28a2e", "#f7cf3b", "#5bb653", "#3f8fd6", "#7a55c0"]
    R = 0.48
    w = 0.045
    a = np.linspace(0, np.pi, 19)
    V = []
    F = []
    k = 4
    for t in a:
        for r, z in ((R, 0.055), (R - 6 * w, 0.055), (R - 6 * w, -0.055), (R, -0.055)):
            V.append((r * np.cos(t), 0.06 + r * np.sin(t), z))
    for i in range(18):
        for j in range(k):
            x = i * k + j
            y = i * k + (j + 1) % k
            F += [[x, y, y + k], [x, y + k, x + k]]
    F += [[0, 2, 1], [0, 3, 2], [72, 73, 74], [72, 74, 75]]
    m = T.Trimesh(V, F, process=False)
    m.fix_normals()

    def c(p, n):
        r = np.hypot(p[:, 0], p[:, 1] - 0.06)
        i = np.clip(((R - r) / w).astype(int), 0, 5)
        return np.array([hexc(x) for x in cols])[i]

    cl = lambda p, n: mix(np.tile(hexc("#a9c9e2"), (len(p), 1)), hexc("#ffffff"), np.clip(0.45 + 0.8 * n[:, 1], 0, 1))
    P = [Part(m, c)]
    for s in (1, -1):
        for x, y, z, r in (
            (0.34, 0.10, 0, 0.14),
            (0.47, 0.07, 0.03, 0.10),
            (0.22, 0.07, 0.03, 0.10),
            (0.34, 0.06, 0.10, 0.10),
        ):
            P.append(ball_((s * x, y, z), (r, r * 0.85, r * 0.85), cl, 2))
    return built(P), dict(turn=(0, -16, 0), faces=1000, angle=55)


@made
def feather():
    def sh(v):
        return 0.135 * np.clip(np.sin(np.pi * np.clip(v, 0, 1) ** 0.62), 0, 1) ** 0.75

    cx = lambda v: 0.16 * (v - 0.3) ** 2
    f = lambda u, v: (
        cx(v) + (u - 0.5) * 2 * sh(v * 0.97 + 0.02) * (1 + 0.03 * np.sin(v * 60)),
        0.22 + 0.78 * v,
        0.05 * abs(u - 0.5) * 2 * np.sin(np.pi * v),
    )
    g = grid(f, 7, 17, 0.014)

    def c(p, n):
        v = (p[:, 1] - 0.22) / 0.78
        x = p[:, 0] - cx(v)
        o = mix(np.tile(hexc("#3f8fd0"), (len(p), 1)), hexc("#f4f8fb"), np.clip((0.42 - v) * 3.2, 0, 1))
        o[(v > 0.80)] = hexc("#23486e")
        o[(v > 0.62) & (v < 0.70)] = hexc("#23486e")
        q = (v * 24 - abs(x) * 30) % 1
        o[(q < 0.16)] *= 0.80
        o[abs(x) < 0.010] = hexc("#fdf6e0")
        return o

    return built(
        [
            Part(g, c),
            Part(
                tube([(cx(0), 0.24, 0), (0.02, 0.12, -0.0), (0.035, 0, -0.01)], [0.011, 0.012, 0.007], 6),
                flat("#fdf6e0"),
            ),
        ]
    ), dict(turn=(0, -24, -30), faces=520, angle=60)


@made
def nest():
    P = []
    rng = np.random.default_rng(4)
    b = turned(
        [(0, 0.03), (0.20, 0), (0.36, 0.10), (0.42, 0.24), (0.37, 0.28), (0.30, 0.20), (0.18, 0.11), (0, 0.09)], 18
    )
    b.vertices = b.vertices * (1 + 0.03 * noise(b.vertices, 9, 2)[:, None])
    tw = (
        lambda p, n: hexc("#9a6a3a")
        * (1 + 0.38 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 3 + p[:, 1] * 85 + 5 * noise(p, 8, 6, 2)))[:, None]
    )
    P.append(Part(b, tw))
    for i in range(15):
        t = rng.uniform(0, 6.28)
        l = rng.uniform(0.5, 1.1)
        r = 0.38 + rng.uniform(-0.03, 0.045)
        y = rng.uniform(0.10, 0.28)
        P.append(
            Part(
                tube(
                    [
                        (
                            r * np.cos(t + k * l),
                            y + 0.03 * np.sin(k * 5 + i) + (0.04 if k in (0, 1) else 0) * rng.uniform(-1, 1.5),
                            r * np.sin(t + k * l),
                        )
                        for k in (0, 0.33, 0.66, 1)
                    ],
                    [0.010, 0.014, 0.013, 0.008],
                    5,
                ),
                ["#c08a4c", "#7a4f2b", "#a87540"][i % 3],
            )
        )
    for x, z, a in ((-0.10, 0.03, 20), (0.10, 0.05, -25), (0.0, -0.11, 5)):
        e = C.icosphere(2, 1.0)
        e.vertices = e.vertices * [0.085, 0.115, 0.085]
        rot(e, [0, 0, 1], a)
        e.apply_translation((x, 0.24, z))
        P.append(Part(e, lambda p, n: np.where((noise(p, 42, 8, 1) > 0.72)[:, None], hexc("#6a7f8a"), hexc("#a9d9e0"))))
    return built(P), dict(turn=(18, -10, 0), faces=1400, angle=60)


@made
def cactus():
    def g(p, n, cx, cz):
        a = np.arctan2(p[:, 2] - cz, p[:, 0] - cx)
        o = np.tile(hexc("#4f9f4a"), (len(p), 1))
        k = np.sin(a * 9)
        o[k > 0.45] = hexc("#7cc35e")
        o[k < -0.75] = hexc("#2f6f3e")
        s = (k > 0.8) & (np.sin(p[:, 1] * 88) > 0.86)
        o[s] = hexc("#fdf6d8")
        return o

    P = [
        Part(
            tube(
                [(0, 0.20, 0), (0, 0.30, 0), (0, 0.60, 0), (0, 0.86, 0), (0, 0.95, 0), (0, 0.985, 0)],
                [0.12, 0.135, 0.14, 0.13, 0.085, 0.03],
                14,
            ),
            lambda p, n: g(p, n, 0, 0),
        )
    ]
    for s, y, t in ((1, 0.46, 0.30), (-1, 0.56, 0.24)):
        pth = [
            (s * 0.10, y, 0),
            (s * 0.20, y + 0.0, 0),
            (s * 0.265, y + 0.05, 0),
            (s * 0.275, y + 0.14, 0),
            (s * 0.275, y + t - 0.04, 0),
            (s * 0.275, y + t, 0),
            (s * 0.275, y + t + 0.02, 0),
        ]
        P.append(
            Part(
                tube(pth, [0.062, 0.064, 0.068, 0.07, 0.066, 0.045, 0.015], 10),
                lambda p, n, s=s, y=y: np.where(
                    (abs(p[:, 0]) > 0.20)[:, None] & (p[:, 1] > y + 0.06)[:, None],
                    g(p, n, s * 0.275, 0),
                    g(p[:, [1, 0, 2]], n, y, 0),
                ),
            )
        )
    for x, y, z, c in ((0, 1.0, 0, "#f0608a"), (-0.275, 0.82, 0, "#f2a03a")):
        for k in range(5):
            t = k * 1.257
            P.append(ball_((x + 0.035 * np.cos(t), y, z + 0.035 * np.sin(t)), (0.030, 0.022, 0.030), c, 1))
        P.append(ball_((x, y + 0.015, z), (0.020, 0.018, 0.020), "#ffe07a", 1))
    pot = turned(
        [(0, 0), (0.13, 0), (0.17, 0.20), (0.19, 0.20), (0.19, 0.265), (0.155, 0.265), (0.15, 0.235), (0, 0.235)], 18
    )
    P.append(
        Part(
            pot,
            lambda p, n: np.where(
                (p[:, 1] > 0.228)[:, None] & (np.hypot(p[:, 0], p[:, 2]) < 0.152)[:, None],
                hexc("#6a4630"),
                np.where((p[:, 1] > 0.20)[:, None], hexc("#d9774a"), hexc("#c8623a")),
            ),
        )
    )
    return built(P), dict(turn=(0, -20, 0), faces=1100, angle=60)


@made
def fire():
    def tong(r, h, x, z, lean, seed, cols):
        V = []
        F = []
        n = 10
        L = 8
        for k in range(L):
            v = k / (L - 1)
            w = r * (np.sin(np.pi * (v * 0.80 + 0.20)) ** 1.1) * (1 if k < L - 1 else 0.0) + 0.002
            tw = 0.35 * v
            for i in range(n):
                t = i * 2 * np.pi / n + tw
                q = w * (1 + 0.16 * np.sin(3 * t + seed + v * 3))
                V.append(
                    (
                        x + lean * v**1.8 + 0.06 * np.sin(v * 6 + seed) * v + q * np.cos(t),
                        0.06 + h * v,
                        z + q * np.sin(t) * 0.85,
                    )
                )
        for k in range(L - 1):
            for i in range(n):
                a = k * n + i
                b = k * n + (i + 1) % n
                F += [[a, b, b + n], [a, b + n, a + n]]
        m = T.Trimesh(V, F, process=False)
        outward(m)
        a, b, c = map(hexc, cols)
        return Part(
            m,
            lambda p, q: mix(
                mix(np.tile(a, (len(p), 1)), b, np.clip((p[:, 1] / h + 0.25 * noise(p, 8, seed, 2)) * 2, 0, 1)),
                c,
                np.clip((p[:, 1] / h + 0.2 * noise(p, 8, seed, 2)) * 2 - 1, 0, 1),
            ),
        )

    P = [
        tong(0.20, 0.84, 0, 0, 0.05, 1, ("#ffe36a", "#ff9a2b", "#e5452a")),
        tong(0.14, 0.56, -0.17, 0.05, -0.10, 3, ("#ffe36a", "#ff9a2b", "#e5452a")),
        tong(0.14, 0.50, 0.17, 0.04, 0.10, 5, ("#ffe36a", "#ffa22f", "#e5452a")),
        tong(0.115, 0.40, 0.02, 0.15, -0.02, 7, ("#fff3b0", "#ffe36a", "#ffb13a")),
    ]
    for a in (18, -18, 90):
        l = C.cylinder(0.055, 0.72, sections=10)
        lay(l, 0, a + 90 if a != 90 else 0, 0)
        l.apply_translation((0, 0.055 + (0.05 if a == 90 else 0), 0 if a != 90 else 0))
        P.append(
            Part(
                l,
                lambda p, n: np.where(
                    (np.hypot(p[:, 0], p[:, 2]) > 0.352)[:, None],
                    hexc("#e0b27a"),
                    hexc("#7a4a2a") * (1 + 0.25 * np.sin(p[:, 1] * 90 + 4 * noise(p, 6, 2)))[:, None],
                ),
            )
        )
    return built(P), dict(turn=(0, -20, 0), faces=1000, angle=60)


@made
def nail():
    b = turned(
        [
            (0, 0),
            (0.012, 0.03),
            (0.040, 0.12),
            (0.040, 0.90),
            (0.115, 0.93),
            (0.12, 0.95),
            (0.115, 0.985),
            (0.09, 1.0),
            (0, 1.0),
        ],
        14,
    )

    def c(p, n):
        t = np.clip(0.55 + 0.5 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 2 + 1), 0, 1)[:, None]
        o = hexc("#7d8a96") * (1 - t) + hexc("#dde6ec") * t
        y = p[:, 1]
        o[(y > 0.80) & (y < 0.91) & (np.sin(y * 210) > 0.2)] *= 0.72
        return o

    return built([Part(b, c)]), dict(turn=(0, 0, -32), faces=300, angle=40)


@made
def rope():
    P = []
    tw = lambda p, n, R: 0

    def col(ph):
        return (
            lambda p, n: hexc("#d9ae6c")
            * (
                1
                + 0.26
                * np.sin(
                    np.arctan2(p[:, 2], p[:, 0]) * 34
                    + ph
                    + np.arctan2(p[:, 1] - ph * 0, np.hypot(p[:, 0], p[:, 2]) - 0.34) * 2
                )
            )[:, None]
        )

    for k, (y, R) in enumerate(
        ((0.05, 0.38), (0.135, 0.36), (0.22, 0.375), (0.05, 0.29), (0.14, 0.275), (0.225, 0.285))
    ):
        a = np.linspace(0, 2 * np.pi, 25)
        P.append(
            Part(
                tube([(R * np.cos(t), y + 0.012 * np.sin(3 * t + k), R * np.sin(t)) for t in a], [0.047] * 25, 7),
                (
                    lambda y, R: lambda p, n: hexc("#dcb271")
                    * (
                        1
                        + 0.30
                        * np.sin(
                            np.arctan2(p[:, 2], p[:, 0]) * 36
                            + 2 * np.arctan2(p[:, 1] - y, np.hypot(p[:, 0], p[:, 2]) - R)
                        )
                    )[:, None]
                )(y, R),
            )
        )
    st = lambda p, n: hexc("#dcb271") * (1 + 0.30 * np.sin(p[:, 0] * 80 + p[:, 1] * 60 + p[:, 2] * 40))[:, None]
    P.append(
        Part(
            tube(
                [(0.28, 0.25, 0.16), (0.36, 0.29, 0.26), (0.46, 0.17, 0.34), (0.54, 0.05, 0.40), (0.66, 0.045, 0.36)],
                [0.045] * 5,
                7,
            ),
            st,
        )
    )
    P.append(Part(tube([(0.66, 0.045, 0.36), (0.72, 0.045, 0.335)], [0.055, 0.05], 7), flat("#a8402f")))
    a = np.linspace(0, 2 * np.pi, 11)
    P.append(
        Part(
            tube(
                [(-0.33 + 0.115 * np.cos(t), 0.135 + 0.155 * np.sin(t), 0.0 + 0.02 * np.sin(2 * t)) for t in a],
                [0.03] * 11,
                6,
            ),
            flat("#a8402f"),
        )
    )
    return built(P), dict(turn=(18, -20, 0), faces=1400, angle=70)


@made
def box_():
    def c(p, n):
        o = hexc("#c9965c") * (1 + 0.05 * noise(p, 6, 3, 2))[:, None]
        x, y, z = p.T
        t = n[:, 1] > 0.5
        o[t & (abs(z) < 0.006)] = hexc("#7a5230")
        tp = hexc("#ead7a6")
        o[t & (abs(z) < 0.055)] = tp
        o[t & (abs(z) < 0.005)] = hexc("#cdb782")
        s = abs(n[:, 0]) > 0.5
        o[s & (abs(z) < 0.055) & (y > 0.52)] = tp
        f = n[:, 2] > 0.5
        ink = hexc("#7a4a2a")
        for cx in (0.16, 0.27):
            o[f & (abs(x - cx) < 0.011) & (y > 0.12) & (y < 0.24)] = ink
            o[f & (abs(y - 0.24 + abs(x - cx) * -1 + 0) < 0.014) & (abs(x - cx) < 0.042) & (y < 0.25)] = ink
        o[f & (abs(y - 0.095) < 0.010) & (x > 0.10) & (x < 0.33)] = ink
        o[f & (np.maximum(abs(x + 0.19) / 0.13, abs(y - 0.50) / 0.075) < 1)] = hexc("#f7f0df")
        for k, w in ((0.53, 0.08), (0.50, 0.09), (0.47, 0.05)):
            o[f & (abs(y - k) < 0.006) & (x > -0.29) & (x < -0.29 + w * 2)] = hexc("#8a93a0")
        return o

    return built([Part(rbox(0.86, 0.68, 0.66, 0.012, (0, 0.34, 0), 1), c)]), dict(
        turn=(0, -30, 0), faces=200, angle=35, ink=60
    )


@made
def flashlight():
    b = lay(
        turned(
            [
                (0, 0),
                (0.085, 0),
                (0.095, 0.02),
                (0.095, 0.56),
                (0.105, 0.60),
                (0.185, 0.74),
                (0.195, 0.78),
                (0.195, 0.90),
                (0.175, 0.925),
                (0.165, 0.90),
                (0, 0.90),
            ],
            20,
        ),
        0,
    )

    def c(p, n):
        y = p[:, 1]
        r = np.hypot(p[:, 0], p[:, 2])
        o = np.tile(hexc("#d8402f"), (len(p), 1))
        g = (y > 0.10) & (y < 0.46)
        o[g] = hexc("#3a3f47")
        o[g & (np.sin(np.arctan2(p[:, 2], p[:, 0]) * 16) > 0.55)] = hexc("#555d68")
        o[y > 0.79] = hexc("#3a3f47")
        l = (y > 0.88) & (r < 0.168)
        o[l] = hexc("#fff3b8")
        o[l & (r < 0.09)] = hexc("#ffffff")
        o[l & (r > 0.13)] = hexc("#ffe27a")
        return o

    bt = rbox(0.05, 0.11, 0.05, 0.018, (0, 0.64, 0.125), 2)
    rot(bt, [1, 0, 0], 30, (0, 0.64, 0.125))
    return built([Part(b, c), Part(bt, flat("#f2c33a"))]), dict(turn=(58, 0, -38), faces=620, angle=45)


@made
def drum():
    b = turned(
        [
            (0, 0.0),
            (0.40, 0.0),
            (0.43, 0.01),
            (0.43, 0.08),
            (0.40, 0.09),
            (0.40, 0.47),
            (0.43, 0.48),
            (0.43, 0.55),
            (0.40, 0.565),
            (0, 0.56),
        ],
        28,
    )

    def c(p, n):
        y = p[:, 1]
        r = np.hypot(p[:, 0], p[:, 2])
        a = np.arctan2(p[:, 2], p[:, 0])
        o = np.tile(hexc("#3f7fc8"), (len(p), 1))
        o[(y < 0.088) | (y > 0.475)] = hexc("#e0493a")
        t = (y > 0.55) & (r < 0.395)
        o[t] = hexc("#fbf3df")
        o[t & (r > 0.36)] = hexc("#e6d7b4")
        m = (y > 0.09) & (y < 0.475)
        u = (a / (2 * np.pi) * 10) % 1
        v = (y - 0.09) / 0.385
        o[m & (abs(abs(u - 0.5) * 2 - v) < 0.085)] = hexc("#fdf3dc")
        return o

    P = [Part(b, c)]
    for s, an in ((1, 24), (-1, -32)):
        k = tube([(0, 0, -0.42), (0, 0, 0.30)], [0.020, 0.016], 7)
        q = ball_((0, 0, 0.33), (0.042, 0.042, 0.052), "#f6e2b4")
        for z in (k, q.m):
            rot(z, [0, 1, 0], an)
            z.apply_translation((s * 0.08, 0.60 + (s < 0) * 0.035, 0.02))
        P += [Part(k, flat("#a8693a")), q]
    return built(P), dict(turn=(16, -16, 0), faces=900, angle=50)


@made
def magnet():
    a = np.linspace(-np.pi / 2 - 0.0, np.pi / 2 + 0.0, 13)
    R = 0.27
    w = 0.085
    path = [(-R, 1.0 - 0.10 - 0.42 - 0.0, 0)]
    pth = (
        [(-R, 0.0), (-R, 0.18), (-R, 0.19), (-R, 0.42)]
        + [(-R * np.cos(t), 0.50 + R * np.sin(t)) for t in np.linspace(0, np.pi, 11)]
        + [(R, 0.42), (R, 0.19), (R, 0.18), (R, 0)]
    )
    V = []
    F = []
    pts = np.array(pth)
    d = np.gradient(pts, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    N = np.stack([-d[:, 1], d[:, 0]], 1)
    for p, n in zip(pts, N):
        for s, z in ((1, 1), (1, -1), (-1, -1), (-1, 1)):
            V.append((p[0] + n[0] * s * w, p[1] + n[1] * s * w, z * 0.075))
    L = len(pts)
    for i in range(L - 1):
        for j in range(4):
            x = i * 4 + j
            y = i * 4 + (j + 1) % 4
            F += [[x, y, y + 4], [x, y + 4, x + 4]]
    F += [[0, 2, 1], [0, 3, 2], [4 * L - 4, 4 * L - 3, 4 * L - 2], [4 * L - 4, 4 * L - 2, 4 * L - 1]]
    m = T.Trimesh(V, F, process=False)
    outward(m)

    def c(p, n):
        o = np.tile(hexc("#e0443a"), (len(p), 1))
        o[p[:, 1] < 0.185] = hexc("#d5dee5")
        return o

    P = [Part(m, c)]
    for s in (1, -1):
        for k, an in enumerate((-35, 0, 35)):
            z = np.radians(an)
            q = box(0.022, 0.085, 0.03, (0, -0.085, 0))
            rot(q, [0, 0, 1], an)
            q.apply_translation((s * R + 0.0, -0.03, 0))
            P.append(Part(q, flat("#f5c84a")))
    return built(P), dict(turn=(0, -22, 14), faces=420, angle=40)


@made
def bee():
    def bd(p, n):
        x = p[:, 0]
        o = np.tile(hexc("#f9c22e"), (len(p), 1))
        o[(np.sin(x * 23 + 1.1) > 0.15) & (x < 0.16)] = hexc("#4a2c1c")
        return o * (1 + 0.06 * noise(p, 40, 2, 1))[:, None]

    def hd(p, n):
        o = np.tile(hexc("#f9c22e"), (len(p), 1))
        y, z = p[:, 1] - 0.44, p[:, 2]
        f = p[:, 0] > 0.33
        o[f & (np.hypot((abs(z) - 0.085) / 0.042, (y - 0.035) / 0.060) < 1)] = hexc("#2b1a14")
        o[f & (np.hypot((abs(z) - 0.078) / 0.014, (y - 0.060) / 0.018) < 1)] = 1
        o[f & (abs(y + 0.045 - 3.6 * z**2) < 0.009) & (abs(z) < 0.06)] = hexc("#8a3b1e")
        o[f & (np.hypot(abs(z) - 0.135, y + 0.03) < 0.026)] = hexc("#f08a5a")
        return o

    b = ball_((0, 0.40, 0), (0.30, 0.225, 0.225), bd, 3)
    b.m.vertices[:, 1] += -0.05 * (b.m.vertices[:, 0] < -0.1) * abs(b.m.vertices[:, 0] + 0.1) * 2
    P = [b, ball_((0.31, 0.44, 0), (0.165, 0.165, 0.17), hd, 3)]
    P.append(Part(tube([(-0.28, 0.36, 0), (-0.37, 0.33, 0)], [0.035, 0.004], 6), flat("#3a2116")))
    for s in (1, -1):
        P.append(
            Part(
                tube(
                    [(0.36, 0.57, s * 0.05), (0.40, 0.67, s * 0.08), (0.47, 0.72, s * 0.10)], [0.012, 0.011, 0.011], 5
                ),
                flat("#3a2116"),
            )
        )
        P.append(ball_((0.475, 0.725, s * 0.10), (0.026, 0.026, 0.026), "#3a2116", 1))
        for x, l, t in ((0.02, 0.30, 18), (-0.14, 0.21, 38)):
            e = C.icosphere(2, 1.0)
            e.vertices = e.vertices * [l * 0.42, l, 0.014] + [0, l * 0.95, 0]
            rot(e, [0, 0, 1], t)
            rot(e, [1, 0, 0], s * 38)
            e.apply_translation((x, 0.58, s * 0.05))
            P.append(
                Part(
                    e,
                    lambda p, n: np.where((abs(noise(p, 11, 3, 1)) < 0.05)[:, None], hexc("#8fc4de"), hexc("#dff3fb")),
                )
            )
        for x in (0.12, 0, -0.12):
            P.append(
                Part(
                    tube(
                        [(x, 0.24, s * 0.12), (x + 0.02, 0.16, s * 0.19), (x + 0.0, 0.09, s * 0.18)],
                        [0.017, 0.014, 0.012],
                        5,
                    ),
                    flat("#3a2116"),
                )
            )
    return built(P), dict(turn=(0, -52, 6), faces=1300, angle=65)


@made
def tent():
    w, h, d = 0.52, 0.62, 0.46
    V = [(-w, 0, d), (w, 0, d), (0, h, d * 0.92), (-w, 0, -d), (w, 0, -d), (0, h, -d * 0.92)]
    F = [[1, 4, 5], [1, 5, 2], [0, 2, 5], [0, 5, 3], [3, 5, 4], [0, 3, 4], [0, 4, 1]]
    m = T.Trimesh(V, F, process=False)

    def c(p, n):
        o = np.tile(hexc("#ef8f35"), (len(p), 1))
        s = abs(n[:, 0]) > 0.3
        o[s & (p[:, 1] < 0.07)] = hexc("#c5602a")
        o[s & (abs(p[:, 2]) < 0.010)] = hexc("#c5602a")
        o[s & (p[:, 1] > 0.36) & (p[:, 1] < 0.44)] = hexc("#f9d27a")
        return o

    fr = T.Trimesh([(-w, 0, d), (w, 0, d), (0, h, d * 0.92)], [[0, 1, 2]], process=False)

    def fc(p, n):
        x, y = p[:, 0], p[:, 1]
        o = np.tile(hexc("#f2a04a"), (len(p), 1))
        g = y / h + abs(x) / (w * 0.62) < 1 - 0.06
        o[y < 0.05] = hexc("#c5602a")
        o[g] = hexc("#4a2c3c")
        o[g & (y < 0.06 + 0.5 * abs(x) * 0) & (abs(x) < 0.28)] = hexc("#6a86b0")
        return o

    P = [Part(m, c), Part(fr, fc)]
    for s in (1, -1):
        fl = T.Trimesh(
            [
                (s * 0.315, 0.02, d + 0.005),
                (s * 0.43, 0.02, d + 0.07),
                (s * 0.015, h * 0.93, d * 0.93 + 0.02),
                (s * 0.20, 0.30, d + 0.075),
            ],
            [[0, 1, 3], [0, 3, 2]] if s > 0 else [[0, 3, 1], [0, 2, 3]],
            process=False,
        )
        P.append(Part(fl, flat("#fbd58a")))
        P.append(
            Part(
                tube([(s * w * 0.97, 0.02, d * 0.9), (s * (w + 0.16), 0.0, d + 0.14)], [0.008, 0.008], 4),
                flat("#f3e6c6"),
            )
        )
        P.append(
            Part(
                tube([(s * (w + 0.15), 0.07, d + 0.13), (s * (w + 0.17), -0.01, d + 0.15)], [0.018, 0.014], 5),
                flat("#7a4a2a"),
            )
        )
        P.append(
            Part(tube([(0, h - 0.02, s * d * 0.92), (0, h + 0.07, s * d * 0.95)], [0.016, 0.014], 6), flat("#7a4a2a"))
        )
    return built(P), dict(turn=(0, -30, 0), faces=300, angle=35, ink=60)


@made
def flag():
    f = lambda u, v: (
        0.03 + 0.66 * u,
        0.94 - 0.42 * v - 0.03 * u + 0.02 * np.sin(u * 6),
        0.07 * np.sin(u * 7.5 + v * 0.8) * np.minimum(1, u * 3),
    )
    g = grid(f, 13, 5, 0.016)

    def c(p, n):
        u = (p[:, 0] - 0.03) / 0.66
        v = (0.94 - p[:, 1] - 0.03 * u + 0.02 * np.sin(u * 6)) / 0.42
        o = np.tile(hexc("#e0463a"), (len(p), 1))
        o[v > 0.5] = hexc("#f4e6c4")
        d = np.hypot((u - 0.45) * 1.57, v - 0.5)
        o[d < 0.30] = hexc("#f7c23a")
        a = np.arctan2(u * 1.57 - 0.45 * 1.57, 0.5 - v) % (2 * np.pi / 5)
        a = np.minimum(a, 2 * np.pi / 5 - a)
        lim = 0.24 * 0.10 * np.sin(np.pi / 5) / (0.24 * np.sin(a) + 0.10 * np.sin(np.pi / 5 - a))
        o[d < lim] = hexc("#fff8e2")
        return o

    P = [
        Part(g, c),
        Part(tube([(0, 0, 0), (0, 0.5, 0), (0, 1.0, 0)], [0.024, 0.022, 0.020], 9), wood("#a8703c", 1, 20)),
        ball_((0, 1.015, 0), (0.038, 0.038, 0.038), "#f2c23a", 2),
    ]
    return built(P), dict(turn=(0, -16, 0), faces=520, angle=50)


@made
def castle():
    st = lambda h: (lambda p, n: stone_(p, n, h))

    def stone_(p, n, h):
        x = np.where(abs(n[:, 0]) > abs(n[:, 2]), p[:, 2], p[:, 0])
        v = p[:, 1] * 17
        u = x * 12 + 0.5 * (np.floor(v) % 2)
        o = hexc("#cbbba4") * (1 + 0.10 * noise(np.c_[np.floor(u), np.floor(v), 0 * u], 2.9, 5))[:, None]
        o[((v % 1) < 0.12) | ((u % 1) < 0.09)] = hexc("#a08f7c")
        s = abs(n[:, 1]) < 0.5
        return o

    P = []

    def tower(x, z, r, h, roof, ht):
        t = turned([(0, 0), (r, 0), (r, h), (r * 1.22, h + 0.03), (r * 1.22, h + 0.09), (0, h + 0.09)], 12)
        t.apply_translation((x, 0, z))

        def c(p, n):
            a = np.arctan2(p[:, 0] - x, p[:, 2] - z)
            v = p[:, 1] * 17
            u = a * r * 12 + 0.5 * (np.floor(v) % 2)
            o = hexc("#cbbba4") * (1 + 0.10 * noise(np.c_[np.floor(u), np.floor(v), 0 * u], 2.9, 5))[:, None]
            o[((v % 1) < 0.12) | ((u % 1) < 0.09)] = hexc("#a08f7c")
            w = (abs(a - 0.0) * r < 0.026) & (abs(p[:, 1] - h * 0.74) < 0.055)
            o[w] = hexc("#4a3b46")
            return o

        P.append(Part(t, c))
        k = turned([(0, 0), (r * 1.32, 0), (0, ht)], 12)
        k.apply_translation((x, h + 0.085, z))
        P.append(Part(k, lambda p, n: hexc(roof) * (1 + 0.12 * np.sign(np.sin(p[:, 1] * 80)))[:, None]))
        fl = T.Trimesh(
            [(x, h + ht + 0.20, z), (x + 0.13, h + ht + 0.155, z), (x, h + ht + 0.11, z)],
            [[0, 1, 2], [0, 2, 1]],
            process=False,
        )
        P.append(Part(tube([(x, h + ht + 0.05, z), (x, h + ht + 0.20, z)], [0.008, 0.008], 4), flat("#7a4a2a")))
        P.append(Part(fl, flat("#f2c23a")))

    for s in (1, -1):
        tower(s * 0.33, 0.20, 0.105, 0.44, "#c8463a", 0.24)
        tower(s * 0.30, -0.20, 0.095, 0.50, "#3f74a8", 0.22)
    tower(0, -0.08, 0.15, 0.62, "#c8463a", 0.28)

    def front(p, n):
        o = stone_(p, n, 0)
        f = n[:, 2] > 0.5
        x, y = p[:, 0], p[:, 1]
        g = (abs(x) < 0.085) & ((y < 0.17) | (np.hypot(x, y - 0.17) < 0.085))
        q = (abs(x) < 0.11) & ((y < 0.17) | (np.hypot(x, y - 0.17) < 0.11))
        o[f & q] = hexc("#8d7b69")
        o[f & g] = hexc("#7a4a2a")
        o[f & g & ((abs((x * 24) % 1 - 0.5) > 0.42) | (abs(y - 0.10) < 0.008) | (abs(y - 0.19) < 0.008))] = hexc(
            "#4f2d1a"
        )
        return o

    P.append(Part(box(0.66, 0.32, 0.09, (0, 0.16, 0.20)), front))
    for s in (1, -1):
        P.append(Part(box(0.08, 0.32, 0.42, (s * 0.33, 0.16, 0)), lambda p, n: stone_(p, n, 0)))
    P.append(Part(box(0.62, 0.32, 0.08, (0, 0.16, -0.20)), lambda p, n: stone_(p, n, 0)))
    for x in np.linspace(-0.20, 0.20, 5):
        P.append(Part(box(0.055, 0.06, 0.09, (x, 0.345, 0.20)), lambda p, n: stone_(p, n, 0)))
    b = C.cylinder(0.56, 0.05, sections=24)
    lay(b, 90)
    b.vertices = b.vertices * [1, 1, 0.78]
    b.apply_translation((0, -0.02, 0))
    P.append(
        Part(
            b,
            lambda p, n: np.where(((abs(p[:, 0]) < 0.07) & (p[:, 2] > 0.2))[:, None], hexc("#d9bd8a"), hexc("#7db04f")),
        )
    )
    return built(P), dict(turn=(6, -22, 0), faces=1100, angle=40)


@made
def coin():
    b = lay(
        turned(
            [
                (0, -0.055),
                (0.46, -0.055),
                (0.49, -0.04),
                (0.49, 0.04),
                (0.46, 0.055),
                (0.41, 0.055),
                (0.40, 0.035),
                (0, 0.035),
            ],
            32,
        ),
        90,
    )

    def c(p, n):
        x, y = p[:, 0], p[:, 1]
        r = np.hypot(x, y)
        o = np.tile(hexc("#f5bf33"), (len(p), 1))
        e = r > 0.485
        o[e & (np.sin(np.arctan2(y, x) * 60) > 0.2)] = hexc("#c98a1e")
        f = p[:, 2] > 0
        o[f & (r < 0.40)] = hexc("#eeb02a")
        o[f & (r < 0.40) & (r > 0.375)] = hexc("#c98a1e")
        a = np.arctan2(x, y) % (2 * np.pi / 5)
        a = np.minimum(a, 2 * np.pi / 5 - a)
        lim = 0.27 * 0.125 * np.sin(np.pi / 5) / (0.27 * np.sin(a) + 0.125 * np.sin(np.pi / 5 - a))
        o[f & (r < lim + 0.022)] = hexc("#c98a1e")
        o[f & (r < lim)] = hexc("#ffe186")
        return o

    return built([Part(b, c)]), dict(turn=(0, -32, 0), faces=420, angle=45)


@made
def letter():
    w, h = 0.96, 0.64

    def c(p, n):
        x, y = p[:, 0], p[:, 1]
        f = n[:, 2] > 0.5
        o = np.tile(hexc("#fbf1da"), (len(p), 1))
        ln = hexc("#c9b48a")
        yy = h - y
        d = yy - (w / 2 - abs(x)) * 0.80
        k = f & (d < 0)
        o[k] = hexc("#f3e2bd")
        o[f & (abs(d) < 0.012)] = ln
        o[f & ~k & (abs((y) - (w / 2 - abs(x)) * 0.0 - (w / 2 - abs(x)) * 0.62) < 0.008) & (abs(x) > 0.10)] = ln
        r = np.hypot(x, y - 0.285)
        o[f & (r < 0.095 + 0.008 * np.sin(np.arctan2(y - 0.285, x) * 9))] = hexc("#c8362f")
        o[f & (r < 0.066)] = hexc("#e0554a")
        q = np.hypot(abs(x) - 0.020, (y - 0.297)) < 0.024
        o[f & (q | ((y < 0.30) & (y > 0.245) & (abs(x) < (y - 0.245) * 0.78)))] = hexc("#f9d5c8")
        b = n[:, 2] < -0.5
        u = -x
        s = b & (u > 0.24) & (u < 0.42) & (y > 0.40) & (y < 0.58)
        o[s] = hexc("#3f9fb5")
        o[s & (np.hypot(u - 0.33, y - 0.49) < 0.05)] = hexc("#f7d98c")
        for k_, l in ((0.34, 0.24), (0.27, 0.30), (0.20, 0.18)):
            o[b & (abs(y - k_) < 0.009) & (u > -0.16) & (u < -0.16 + l)] = hexc("#6a7f95")
        return o

    return built([Part(rbox(w, h, 0.045, 0.018, (0, h / 2, 0), 2), c)]), dict(turn=(-8, -20, 8), faces=160, angle=45)


@made
def newspaper():
    w, h = 0.72, 0.92

    def pr(p, n):
        x, y = p[:, 0], p[:, 1]
        o = np.tile(hexc("#f4eedd"), (len(p), 1))
        f = n[:, 2] > 0.3
        ink, gr = hexc("#2f2c2a"), hexc("#8b857a")
        o[f & (abs(y - 0.845) < 0.032) & (abs(x) < 0.30) & (abs(((x * 17)) % 1 - 0.5) < 0.40)] = ink
        o[f & (abs(y - 0.795) < 0.005) & (abs(x) < 0.32)] = ink
        o[f & (abs(y - 0.745) < 0.016) & (x > -0.32) & (x < 0.10)] = ink
        im = f & (x > -0.32) & (x < 0.02) & (y > 0.44) & (y < 0.70)
        o[im] = hexc("#a9cfe0")
        o[im & (y < 0.52 + 0.05 * np.sin(x * 16))] = hexc("#7fa85e")
        o[im & (np.hypot(x + 0.08, y - 0.64) < 0.035)] = hexc("#f5cf5a")
        t = f & (abs((y * 34) % 1 - 0.5) < 0.24)
        col = (
            ((x > 0.055) & (x < 0.32) & (y < 0.70) & (y > 0.07))
            | ((x > -0.32) & (x < -0.165) & (y < 0.40) & (y > 0.07))
            | ((x > -0.135) & (x < 0.025) & (y < 0.40) & (y > 0.07))
        )
        o[t & col & (noise(np.c_[np.floor(y * 34), x * 3, 0 * x], 3, 4) > -0.55)] = gr
        return o

    P = []
    for k, (dz, dx, a) in enumerate(((0, 0, 0), (-0.035, 0.014, 1.5), (-0.07, -0.010, -1.2))):
        b = rbox(w, h, 0.030, 0.012, (dx, h / 2, dz), 2)
        b.vertices[:, 2] += 0.05 * np.sin((b.vertices[:, 0] / w + 0.5) * np.pi) + 0.0
        rot(b, [0, 0, 1], a)
        P.append(Part(b, pr if k == 0 else flat("#e6ddc6")))
    return built(P), dict(turn=(-14, -22, -6), faces=520, angle=45)


@made
def medal():
    disc = lay(
        turned(
            [
                (0, -0.035),
                (0.25, -0.035),
                (0.27, -0.02),
                (0.27, 0.02),
                (0.25, 0.035),
                (0.22, 0.035),
                (0.21, 0.02),
                (0, 0.02),
            ],
            28,
        ),
        90,
    )
    disc.apply_translation((0, 0.28, 0))

    def c(p, n):
        x, y = p[:, 0], p[:, 1] - 0.28
        r = np.hypot(x, y)
        o = np.tile(hexc("#f5bf33"), (len(p), 1))
        f = p[:, 2] > 0
        o[f & (r < 0.21)] = hexc("#e9a926")
        o[f & (abs(r - 0.208) < 0.010)] = hexc("#b8761a")
        one = (
            ((abs(x - 0.005) < 0.024) & (abs(y) < 0.105))
            | ((abs(y + 0.098) < 0.018) & (abs(x) < 0.066))
            | ((abs(y - 0.075 - (x + 0.03) * 0.8) < 0.022) & (x > -0.06) & (x < 0))
        )
        o[f & one] = hexc("#fff0b8")
        return o

    def rb(s):
        f = lambda u, v: (
            (1 - v) * (s * 0.20) + v * (s * 0.025) + (u - 0.5) * 0.155,
            1.0 - 0.47 * v,
            0.012 * s + 0.0 * u,
        )
        return grid(f, 4, 4, 0.018)

    col = lambda p, n, s: np.where(
        (abs(p[:, 0] - ((1 - (1.0 - p[:, 1]) / 0.47) * (s * 0.20) + ((1.0 - p[:, 1]) / 0.47) * (s * 0.025))) < 0.026)[
            :, None
        ],
        hexc("#fbf3df"),
        hexc("#3f78c0") if s > 0 else hexc("#d8433a"),
    )
    P = [
        Part(disc, c),
        Part(rb(1), lambda p, n: col(p, n, 1)),
        Part(rb(-1), lambda p, n: col(p, n, -1)),
        Part(rbox(0.13, 0.06, 0.05, 0.018, (0, 0.565, 0), 2), flat("#d99a24")),
    ]
    return built(P), dict(turn=(0, -18, 0), faces=720, angle=45)


@made
def compass():
    b = lay(
        turned(
            [
                (0, -0.07),
                (0.38, -0.07),
                (0.43, -0.04),
                (0.44, 0.02),
                (0.42, 0.07),
                (0.37, 0.085),
                (0.355, 0.05),
                (0, 0.05),
            ],
            30,
        ),
        90,
    )
    b.apply_translation((0, 0.45, 0))

    def c(p, n):
        x, y = p[:, 0], p[:, 1] - 0.45
        r = np.hypot(x, y)
        o = np.tile(hexc("#d9a23a"), (len(p), 1))
        f = (r < 0.352) & (p[:, 2] > 0)
        o[f] = hexc("#fbf3dc")
        a = np.arctan2(x, y)
        o[f & (abs(r - 0.315) < 0.006)] = hexc("#a8823a")
        t = (a + np.pi / 32) % (np.pi / 16) - np.pi / 32
        o[f & (r > 0.318) & (r < 0.345) & (abs(t) * r < 0.005)] = hexc("#6a4a2a")
        for k in range(8):
            an = k * np.pi / 4
            u = x * np.sin(an) + y * np.cos(an)
            v = x * np.cos(an) - y * np.sin(an)
            L = 0.20 if k % 2 == 0 else 0.13
            w = 0.040 * (1 - u / L)
            g = f & (u > 0) & (u < L) & (abs(v) < w)
            o[g] = hexc("#c9b27a")
            o[g & (v > 0)] = hexc("#e9dbb0")
        ink = hexc("#3a2a25")
        N = (abs(abs(x) - 0.034) < 0.009) & (abs(y - 0.258) < 0.040) | (abs(x - 0.0 + (y - 0.258) * 0.85) < 0.011) & (
            abs(y - 0.258) < 0.040
        )
        o[f & N] = hexc("#c8362f")
        S = y < -0.20
        yy = y + 0.258
        o[
            f
            & (abs(x) < 0.030)
            & (
                (abs(yy - 0.034) < 0.008)
                | (abs(yy) < 0.008)
                | (abs(yy + 0.034) < 0.008)
                | ((abs(x + 0.024) < 0.008) & (yy > 0) & (yy < 0.036))
                | ((abs(x - 0.024) < 0.008) & (yy < 0) & (yy > -0.036))
            )
        ] = ink
        xx = x - 0.258
        o[
            f
            & (abs(y) < 0.040)
            & (
                (abs(xx + 0.022) < 0.008)
                | ((abs(xx) < 0.028) & ((abs(y - 0.034) < 0.008) | (abs(y) < 0.007) | (abs(y + 0.034) < 0.008)))
            )
        ] = ink
        xx = x + 0.258
        o[
            f
            & (abs(y) < 0.040)
            & (
                (abs(abs(xx) - 0.038 + (0.034 - y) * 0.16) < 0.009)
                | ((abs(abs(xx) - (0.034 + y) * 0.35) < 0.009) & (y < 0.012))
            )
        ] = ink
        return o

    def ned(s, col):
        V = [(0, 0.27 * s, 0.085), (0.042, 0, 0.085), (-0.042, 0, 0.085), (0, 0, 0.110), (0, 0, 0.072)]
        m = T.Trimesh(V, [[0, 1, 3], [0, 3, 2], [1, 0, 4], [0, 2, 4], [1, 4, 3], [2, 3, 4]], process=False)
        outward(m)
        rot(m, [0, 0, 1], -24)
        m.apply_translation((0, 0.45, 0))
        return Part(m, flat(col))

    P = [Part(b, c), ned(1, "#d8362f"), ned(-1, "#3f6f95"), ball_((0, 0.45, 0.10), (0.026, 0.026, 0.022), "#f2c95a", 1)]
    a = np.linspace(0, 2 * np.pi, 13)
    P.append(
        Part(tube([(0.075 * np.cos(t), 0.965 + 0.075 * np.sin(t), 0) for t in a], [0.018] * 13, 6), flat("#c98f2c"))
    )
    P.append(Part(tube([(0, 0.87, 0), (0, 0.92, 0)], [0.04, 0.032], 8), flat("#c98f2c")))
    return built(P), dict(turn=(0, -24, 0), faces=760, angle=45)


@made
def parachute():
    n = 16
    V = [(0, 0.98, 0)]
    F = []
    rg = [(0.16, 0.955), (0.31, 0.88), (0.42, 0.77), (0.475, 0.64)]
    for k, (r, y) in enumerate(rg):
        for i in range(n):
            t = i * 2 * np.pi / n
            o = i % 2
            V.append(
                (
                    r * np.cos(t) * (1 if o else 0.965),
                    y + (0 if o else -0.0) + (-0.035 if (k == 3 and not o) else 0) + (0.012 * k if o else 0) * 0,
                    r * np.sin(t) * (1 if o else 0.965),
                )
            )
    for i in range(n):
        j = (i + 1) % n
        F.append([0, 1 + j, 1 + i])
        for k in range(3):
            a = 1 + k * n
            F += [[a + i, a + j, a + n + j], [a + i, a + n + j, a + n + i]]
    m = T.Trimesh(V, F, process=False)
    q = m.copy()
    q.vertices = q.vertices * [0.97, 0.985, 0.97]
    q.invert()
    whole = T.util.concatenate([m, q])
    cols = np.array([hexc(x) for x in ("#e5483d", "#fbf3df")])

    def c(p, nn):
        a = (np.arctan2(p[:, 2], p[:, 0]) / (2 * np.pi) * 8 + 0.25) % 8
        o = cols[(np.floor(a) % 2).astype(int)]
        o[p[:, 1] > 0.945] = hexc("#3f78c0")
        return o

    P = [Part(whole, c)]
    for i in range(0, n, 2):
        t = i * 2 * np.pi / n
        P.append(
            Part(
                tube(
                    [(0.46 * np.cos(t), 0.61, 0.46 * np.sin(t)), (0.05 * np.cos(t), 0.24, 0.05 * np.sin(t))],
                    [0.006, 0.006],
                    4,
                ),
                flat("#f3e6c6"),
            )
        )
    P.append(
        Part(
            rbox(0.20, 0.18, 0.20, 0.02, (0, 0.12, 0), 2),
            lambda p, n: np.where(
                ((abs(p[:, 0]) < 0.02) | ((abs(p[:, 2]) < 0.02)))[:, None], hexc("#f2c23a"), hexc("#a8703c")
            ),
        )
    )
    P.append(Part(tube([(0, 0.20, 0), (0, 0.26, 0)], [0.03, 0.035], 6), flat("#f2c23a")))
    return built(P), dict(turn=(4, -16, 0), faces=620, angle=45)


@made
def paddle():
    bl = [
        (0.030, 0.34),
        (0.085, 0.30),
        (0.115, 0.20),
        (0.110, 0.08),
        (0.070, 0.0),
        (0, -0.015),
        (-0.070, 0.0),
        (-0.110, 0.08),
        (-0.115, 0.20),
        (-0.085, 0.30),
        (-0.030, 0.34),
    ]
    m = dome(bl, (0, 0.15), 0.030, 0.35)

    def c(p, n):
        o = wood("#c98a4e", 0, 40)(p, n)
        k = p[:, 1] < 0.085
        o[k] = hexc("#e0493a")
        o[(p[:, 1] > 0.085) & (p[:, 1] < 0.115)] = hexc("#fbf3df")
        return o

    P = [
        Part(m, c),
        Part(tube([(0, 0.28, 0), (0, 0.6, 0), (0, 0.95, 0)], [0.026, 0.023, 0.022], 9), wood("#b8763e", 1, 16)),
        Part(
            lay(
                tube([(0, -0.095, 0), (0, -0.085, 0), (0, 0.085, 0), (0, 0.095, 0)], [0.02, 0.030, 0.030, 0.02], 8),
                0,
                0,
                90,
            ).apply_translation((0, 0.965, 0)),
            flat("#e0493a"),
        ),
    ]
    return built(P), dict(turn=(0, -22, -30), faces=420, angle=50)


@made
def camera():
    def body(p, n):
        x, y = p[:, 0], p[:, 1]
        o = np.tile(hexc("#3a3f47"), (len(p), 1))
        o[(noise(p, 60, 3, 1) > 0.25)] = hexc("#464c55")
        o[y > 0.40] = hexc("#d5dde3")
        o[y < 0.045] = hexc("#d5dde3")
        o[abs(y - 0.40) < 0.007] = hexc("#8a96a1")
        f = n[:, 2] > 0.5
        o[f & (abs(x - 0.33) < 0.055) & (abs(y - 0.455) < 0.028)] = hexc("#4a86a8")
        o[f & (np.hypot(x + 0.36, y - 0.33) < 0.022)] = hexc("#e0463a")
        return o

    P = [Part(rbox(0.96, 0.52, 0.26, 0.045, (0, 0.26, 0), 3), body)]
    ln = lay(
        turned(
            [
                (0, 0),
                (0.215, 0),
                (0.215, 0.05),
                (0.195, 0.055),
                (0.195, 0.13),
                (0.21, 0.135),
                (0.21, 0.20),
                (0.175, 0.21),
                (0.165, 0.17),
                (0, 0.155),
            ],
            26,
        ),
        90,
    )
    ln.apply_translation((0.02, 0.245, 0.12))

    def lens(p, n):
        x, y = p[:, 0] - 0.02, p[:, 1] - 0.245
        r = np.hypot(x, y)
        z = p[:, 2]
        o = np.tile(hexc("#2f343b"), (len(p), 1))
        a = np.arctan2(y, x)
        o[(r > 0.20) & (z > 0.25) & (np.sin(a * 30) > 0.3)] = hexc("#555d68")
        o[z < 0.172] = hexc("#c3ccd4")
        f = (r < 0.168) & (z > 0.2)
        o[f] = hexc("#2b5f86")
        o[f & (r < 0.115)] = hexc("#3f8fc0")
        o[f & (r < 0.060)] = hexc("#1c3448")
        o[f & (np.hypot(x + 0.055, y - 0.06) < 0.034)] = hexc("#e6f6fc")
        o[f & (np.hypot(x - 0.05, y + 0.055) < 0.016)] = hexc("#a5d8ee")
        return o

    P.append(Part(ln, lens))
    P.append(
        Part(
            rbox(0.26, 0.13, 0.20, 0.03, (0.02, 0.565, 0), 2),
            lambda p, n: np.where(
                ((n[:, 2] > 0.5) & (abs(p[:, 0] - 0.02) < 0.085) & (abs(p[:, 1] - 0.57) < 0.032))[:, None],
                hexc("#fff4c4"),
                hexc("#c3ccd4"),
            ),
        )
    )
    for x, r, h, c in ((-0.30, 0.055, 0.045, "#e0463a"), (0.33, 0.075, 0.05, "#8a96a1")):
        k = turned([(0, 0.52), (r, 0.52), (r, 0.52 + h), (r * 0.8, 0.53 + h), (0, 0.53 + h)], 14)
        k.apply_translation((x, 0, 0))
        P.append(Part(k, flat(c)))
    a = [
        (-0.48, 0.43, 0),
        (-0.56, 0.52, -0.02),
        (-0.52, 0.74, -0.06),
        (-0.25, 0.90, -0.10),
        (0.05, 0.93, -0.11),
        (0.34, 0.87, -0.10),
        (0.54, 0.72, -0.06),
        (0.56, 0.52, -0.02),
        (0.48, 0.43, 0),
    ]
    P.append(Part(tube(a, [0.016] * 9, 5), flat("#a65a2c")))
    return built(P), dict(turn=(4, -24, 0), faces=1000, angle=45)


@made
def bottle():
    b = turned(
        [
            (0, 0),
            (0.125, 0),
            (0.145, 0.02),
            (0.145, 0.20),
            (0.135, 0.215),
            (0.145, 0.23),
            (0.145, 0.56),
            (0.135, 0.575),
            (0.145, 0.59),
            (0.13, 0.68),
            (0.075, 0.79),
            (0.05, 0.83),
            (0.05, 0.88),
            (0, 0.88),
        ],
        20,
    )
    k = turned([(0, 0.86), (0.064, 0.86), (0.064, 0.97), (0.056, 0.985), (0, 0.985)], 16)

    def c(p, n):
        y = p[:, 1]
        a = np.arctan2(p[:, 2], p[:, 0])
        o = np.tile(hexc("#a9dcf0"), (len(p), 1))
        o[y > 0.70] = hexc("#dff4fb")
        o[(abs(y - 0.69) < 0.008)] = hexc("#ffffff")
        l = (y > 0.25) & (y < 0.54)
        o[l] = hexc("#2f7fc4")
        o[l & ((y < 0.28) | (y > 0.51))] = hexc("#f4f8fb")
        r = np.hypot((a - 1.57) * 0.145, y - 0.385)
        d = (r < 0.058) & (y < 0.40) | ((abs((a - 1.57) * 0.145) < (0.475 - y) * 0.62) & (y >= 0.40) & (y < 0.475))
        o[l & d] = hexc("#dff4fb")
        o[(abs(a - 2.25) < 0.07) & ~l & (y > 0.05) & (y < 0.66)] = hexc("#f2fcff")
        return o

    return built(
        [
            Part(b, c),
            Part(
                k,
                lambda p, n: np.where(
                    (np.sin(np.arctan2(p[:, 2], p[:, 0]) * 16) > 0.5)[:, None], hexc("#1f5f9c"), hexc("#2f7fc4")
                ),
            ),
        ]
    ), dict(faces=560, angle=45, turn=(0, 0, 0))


@made
def ambulance():
    W, R, G = hexc("#fbf8f0"), hexc("#e0463a"), hexc("#8fd0e6")

    def bx(p, n):
        x, y, z = p.T
        o = np.tile(W, (len(p), 1))
        s = abs(n[:, 2]) > 0.5
        st = (y > 0.20) & (y < 0.27)
        o[st] = R
        o[(y > 0.285) & (y < 0.30)] = R
        d = np.hypot(x + 0.14, y - 0.46)
        o[s & (d < 0.095)] = hexc("#2f7fc4")
        u = x + 0.14
        h = np.where(abs(u) < 0.05, 0.055 * np.sin(u * np.pi / 0.05 * 1.0) * np.sign(1), 0)
        o[s & (d < 0.085) & (abs(y - 0.46 - h) < 0.013)] = W
        b = n[:, 0] < -0.5
        o[b & (abs(z) < 0.006)] = hexc("#9aa4ad")
        o[b & (y > 0.42) & (y < 0.56) & (abs(abs(z) - 0.09) < 0.055)] = G
        return o

    def cab(p, n):
        x, y, z = p.T
        o = np.tile(W, (len(p), 1))
        o[(y > 0.20) & (y < 0.27)] = R
        s = abs(n[:, 2]) > 0.5
        o[s & (y > 0.33) & (y < 0.475) & (x > 0.24) & (x < 0.365 - (y - 0.33) * 0.45)] = G
        f = (n[:, 0] > 0.3) & (y > 0.335) & (y < 0.48)
        o[f & (abs(z) < 0.15)] = G
        g = (n[:, 0] > 0.5) & (y < 0.20)
        o[g & (abs(z) < 0.10) & (np.sin(y * 140) > 0)] = hexc("#5a636d")
        o[(n[:, 0] > 0.5) & (np.hypot(abs(z) - 0.145, y - 0.215) < 0.035)] = hexc("#ffe9a0")
        return o

    V = [(0.18, 0.10), (0.50, 0.10), (0.50, 0.30), (0.455, 0.325), (0.375, 0.50), (0.18, 0.50)]
    n = 6
    w = 0.185
    Q = [(x, y, w) for x, y in V] + [(x, y, -w) for x, y in V]
    F = (
        [[0, i, i + 1] for i in range(1, 5)]
        + [[n, n + i + 1, n + i] for i in range(1, 5)]
        + [q for i in range(n) for j in [(i + 1) % n] for q in ([i, n + j, j], [i, n + i, n + j])]
    )
    c = T.Trimesh(Q, F, process=False)
    c.fix_normals()
    outward(c)
    P = [
        Part(rbox(0.70, 0.56, 0.42, 0.03, (-0.16, 0.38, 0), 2), bx),
        Part(c, cab),
        Part(box(1.02, 0.05, 0.38, (0, 0.105, 0)), flat("#3a3f47")),
        Part(box(0.05, 0.05, 0.40, (0.515, 0.12, 0)), flat("#8a96a1")),
        Part(
            rbox(0.09, 0.06, 0.26, 0.02, (0.27, 0.53, 0), 2),
            lambda p, n: np.where((p[:, 2] > 0)[:, None], hexc("#3f8fe0"), hexc("#3f8fe0")),
        ),
        Part(rbox(0.05, 0.05, 0.08, 0.018, (-0.47, 0.685, 0.13), 1), flat("#3f8fe0")),
        Part(rbox(0.05, 0.05, 0.08, 0.018, (-0.47, 0.685, -0.13), 1), flat("#3f8fe0")),
    ]
    for x in (-0.30, 0.32):
        for s in (1, -1):
            t = C.cylinder(0.105, 0.075, sections=18)
            t.apply_translation((x, 0.105, s * 0.185))
            P.append(
                Part(
                    t,
                    lambda p, n, x=x: (
                        lambda r: np.where(
                            (r < 0.030)[:, None],
                            hexc("#8a96a1"),
                            np.where((r < 0.058)[:, None], hexc("#d5dde3"), hexc("#2f343b")),
                        )
                    )(np.hypot(p[:, 0] - x, p[:, 1] - 0.105)),
                )
            )
    return built(P), dict(turn=(0, -40, 0), faces=900, angle=40)
