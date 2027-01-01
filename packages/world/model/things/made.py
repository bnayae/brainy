"""The things of the first shelf that are our own design."""

from things import *


def box(w, h, d, at=(0, 0, 0)):
    return C.box((w, h, d), TT.translation_matrix(at))


def grid(fn, nu, nv, double=0.0):
    """a surface from a function of u and v"""
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv))
    p = np.array(fn(u.ravel(), v.ravel())).T
    f = []
    for j in range(nv - 1):
        for i in range(nu - 1):
            a = j * nu + i
            f += [[a, a + 1, a + nu + 1], [a, a + nu + 1, a + nu]]
    m = T.Trimesh(p, f, process=False)
    if double:
        n = m.vertex_normals
        q = p - n * double
        k = len(p)
        g = np.array(f)
        ring = []
        b = (
            list(range(nu))
            + [j * nu + nu - 1 for j in range(1, nv)]
            + [(nv - 1) * nu + i for i in range(nu - 2, -1, -1)]
            + [j * nu for j in range(nv - 2, 0, -1)]
        )
        for a, c in zip(b, b[1:] + b[:1]):
            ring += [[a, c + k, c], [a, a + k, c + k]]
        m = T.Trimesh(np.concatenate([p, q]), np.concatenate([g, g[:, ::-1] + k, np.array(ring)]), process=False)
    return m


def turned(prof, n=28):
    """a round thing from its outline: radius and height"""
    return C.revolve(np.array(prof, float), sections=n).apply_transform(TT.rotation_matrix(-np.pi / 2, [1, 0, 0]))


def tube(path, r, n=8):
    path = np.array(path, float)
    r = np.broadcast_to(r, len(path))
    t = np.gradient(path, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    up = np.array([0, 0, 1.0]) if abs(t[0][2]) < 0.9 else np.array([1.0, 0, 0])
    V = []
    for p, d, k in zip(path, t, r):
        x = np.cross(d, up)
        x /= np.linalg.norm(x)
        up = np.cross(x, d)
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        V += list(p + k * (np.cos(a)[:, None] * x + np.sin(a)[:, None] * up))
    F = []
    L = len(path)
    for j in range(L - 1):
        for i in range(n):
            a = j * n + i
            b = j * n + (i + 1) % n
            F += [[a, b, b + n], [a, b + n, a + n]]
    V += [path[0], path[-1]]
    for i in range(n):
        F += [[L * n, (i + 1) % n, i], [L * n + 1, (L - 1) * n + i, (L - 1) * n + (i + 1) % n]]
    m = T.Trimesh(V, F, process=False)
    m.fix_normals()
    return m


mix = lambda a, b, k: a * (1 - k[:, None]) + b * k[:, None]


def milk():
    w, h = 0.5, 0.86
    b = box(w, h, w, (0, h / 2, 0))
    top = T.Trimesh(
        [
            [-w / 2, h, -w / 2],
            [w / 2, h, -w / 2],
            [w / 2, h, w / 2],
            [-w / 2, h, w / 2],
            [-w / 2, h + 0.24, 0],
            [w / 2, h + 0.24, 0],
        ],
        [[0, 4, 5], [0, 5, 1], [3, 5, 4], [3, 2, 5], [0, 3, 4], [1, 5, 2]],
    )
    fin = box(w, 0.1, 0.035, (0, h + 0.28, 0))

    def c(p, n):
        white, blue, deep = map(hexc, ("#f6f1e4", "#3f8fc4", "#2b6a9e"))
        y = p[:, 1]
        s = p[:, 0] + p[:, 2]
        wave = 0.33 + 0.045 * np.sin(s * 11) + 0.02 * np.sin(s * 23 + 1)
        o = np.tile(white, (len(p), 1))
        o[y < wave] = blue
        o[y < wave - 0.14] = deep
        o[y > h + 0.005] = blue * 0.5 + white * 0.5 * 0 + blue * 0.5
        # a drop on each side
        for a, bx in ((0, 2), (2, 0)):
            f = abs(n[:, bx]) > 0.9
            x = p[:, a]
            yy = (y - 0.58) / 0.17
            r = (
                np.where(
                    yy < 0,
                    np.sqrt(np.maximum(0, 1 - yy**2)),
                    np.maximum(0, 1 - yy / 1.5) ** 0.9 * np.sqrt(np.maximum(0, 1 - (yy / 1.5) ** 2)),
                )
                * 0.125
            )
            o[f & (abs(x) < r) & (yy > -1) & (yy < 1.5)] = blue
            g = f & (((x + 0.045) / 0.022) ** 2 + ((yy + 0.25) / 0.3) ** 2 < 1)
            o[g] = white
        return o

    return built([Part(b, c), Part(top, c), Part(fin, "#f6f1e4")]), dict(turn=(0, -28, 0), ink=40, faces=400)


def book():
    w, h, d = 0.66, 0.9, 0.17
    t = 0.028
    cov, gold = hexc("#1f78a8"), hexc("#f2b632")

    def front(p, n):
        o = np.tile(cov, (len(p), 1))
        f = abs(n[:, 2]) > 0.9
        x, y = p[:, 0] - 0.01, p[:, 1] - h * 0.56
        e = np.maximum(abs(p[:, 0] - 0.01) / (w / 2 - 0.055), abs(p[:, 1] - h / 2) / (h / 2 - 0.06))
        o[f & (e < 1) & (e > 0.955)] = gold
        a = np.arctan2(x, y) % (2 * np.pi / 5)
        a = np.minimum(a, 2 * np.pi / 5 - a)
        r = np.hypot(x, y)
        R = 0.17 * np.cos(np.pi / 5) * 0.62 / np.cos(np.abs(a - np.pi / 5) * 0 + a * 0 + 0)
        k = 0.17 * 0.45
        lim = 0.17 * k * np.sin(np.pi / 5) / (0.17 * np.sin(a) + k * np.sin(np.pi / 5 - a))
        o[f & (r < lim)] = gold
        o[f & (abs(y + 0.3) < 0.012) & (abs(x) < 0.13)] = gold
        return o

    P = [Part(box(w, h, t, (0, h / 2, z)), front) for z in (d / 2, -d / 2)]
    sp = [(-w / 2 + 0.005 - 0.05 * np.sin(a), 0, -d / 2 * np.cos(a) * 1.16) for a in np.linspace(0, np.pi, 7)]
    q = np.array(sp)
    V = []
    F = []
    for k, y in enumerate((0, h)):
        for s in (1, 0.72):
            V += [(x if s == 1 else -w / 2 + 0.012 - (-(x + w / 2)) * 0.3, y, z * s) for x, _, z in sp]
    n = 7
    for i in range(n - 1):
        F += [
            [i, i + 2 * n, i + 1],
            [i + 1, i + 2 * n, i + 1 + 2 * n],
            [i + n, i + 1 + n, i + 3 * n],
            [i + 1 + n, i + 1 + 3 * n, i + 3 * n],
            [i, i + 1, i + n],
            [i + 1, i + 1 + n, i + n],
            [i + 2 * n, i + 3 * n, i + 1 + 2 * n],
            [i + 1 + 2 * n, i + 3 * n, i + 1 + 3 * n],
        ]
    s = T.Trimesh(V, F, process=False)
    P.append(
        Part(
            s,
            lambda p, n: np.where(
                (abs(p[:, 1] - 0.14) < 0.012)[:, None] | (abs(p[:, 1] - h + 0.14) < 0.012)[:, None], gold, cov * 0.92
            ),
        )
    )
    pages = box(w - 0.05, h - 0.06, d - t, (-0.005, h / 2, 0))
    P.append(
        Part(
            pages,
            lambda p, n: mix(
                np.tile(hexc("#f5e9cb"), (len(p), 1)), hexc("#cdb88c"), (np.sin(p[:, 2] * 420) > 0.35) * 0.7
            ),
        )
    )
    return built(P), dict(turn=(0, 26, 0), ink=40, faces=420)


def door():
    w, h = 0.5, 1.0
    red, dk, wd = hexc("#c8402f"), hexc("#8e2a22"), hexc("#a8703c")

    def c(p, n):
        o = np.tile(red, (len(p), 1))
        f = abs(n[:, 2]) > 0.5
        for cx in (-0.105, 0.105):
            for y0, y1 in ((0.1, 0.42), (0.52, 0.9)):
                e = np.maximum(abs(p[:, 0] - cx) / 0.078, abs(p[:, 1] - (y0 + y1) / 2) / ((y1 - y0) / 2))
                o[f & (e < 1)] = red * 0.86
                o[f & (e < 1) & (e > 0.86)] = dk
        return o

    wood = lambda p, n: wd * (1 + 0.14 * np.sin(p[:, 1] * 9 + 6 * noise(p * [6, 1, 6], 3, 1))[:, None])
    P = [
        Part(box(w - 0.08, h - 0.05, 0.05, (0, h / 2 - 0.02, 0)), c),
        Part(box(0.07, h, 0.11, (-w / 2, h / 2, 0)), wood),
        Part(box(0.07, h, 0.11, (w / 2, h / 2, 0)), wood),
        Part(box(w + 0.14, 0.085, 0.13, (0, h + 0.01, 0)), wood),
        Part(box(w + 0.1, 0.04, 0.14, (0, 0, 0)), wood),
    ]
    k = C.icosphere(2, 0.032)
    k.apply_translation((0.155, 0.47, 0.05))
    P.append(Part(k, "#efbf45"))
    return built(P), dict(turn=(0, -22, 0), ink=40, faces=520)


def blob(at, r, seed, sub=3, flat=1.0, rough=0.2):
    m = C.icosphere(sub, 1.0)
    d = 1 + rough * noise(m.vertices, 2.6, seed, 2) + 0.11 * np.abs(noise(m.vertices, 8.5, seed + 50, 1))
    m.vertices = m.vertices * d[:, None] * [1, flat, 1] * r + at
    return m


def leaves(light, mid, dark, f=26):
    a, b, c = map(hexc, (light, mid, dark))

    def k(p, n):
        t = np.clip(0.5 + 0.5 * n[:, 1] + 0.35 * noise(p, f * 0.35, 5), 0, 1)
        o = mix(np.tile(c, (len(p), 1)), b, np.clip(t * 2, 0, 1))
        o = mix(o, a, np.clip(t * 2 - 1, 0, 1))
        s = noise(p, f, 7, 2)
        o[s > 0.34] = o[s > 0.34] * 0.55 + a * 0.45
        o[s < -0.4] = o[s < -0.4] * 0.5 + c * 0.5
        return o

    return k


bark = lambda p, n: hexc("#8a5a34") * (
    1 + 0.22 * np.sign(np.sin(np.arctan2(p[:, 2], p[:, 0]) * 7 + p[:, 1] * 5 + 3 * noise(p, 6, 2)))[:, None] * 0.6
)


def tree():
    lf = leaves("#9dbb4c", "#5d8f3c", "#34653a")
    P = [
        Part(
            tube([(0, 0, 0), (0.01, 0.14, 0), (-0.01, 0.3, 0.01), (0.02, 0.46, 0)], [0.085, 0.055, 0.05, 0.045], 9),
            bark,
        ),
        Part(tube([(0, 0.28, 0), (-0.12, 0.42, 0.03), (-0.2, 0.52, 0.02)], [0.035, 0.028, 0.02], 6), bark),
        Part(tube([(0, 0.3, 0), (0.12, 0.44, -0.02), (0.2, 0.54, 0)], [0.035, 0.028, 0.02], 6), bark),
    ]
    for i, (x, y, z, r) in enumerate(
        [
            (0, 0.78, 0, 0.21),
            (-0.24, 0.62, 0.04, 0.19),
            (0.25, 0.63, -0.02, 0.19),
            (0.02, 0.6, 0.17, 0.19),
            (0, 0.62, -0.18, 0.18),
            (-0.13, 0.8, -0.08, 0.16),
            (0.15, 0.8, 0.06, 0.17),
        ]
    ):
        P.append(Part(blob((x, y, z), r, i + 1, 2, 0.9, 0.22), lf))
    return built(P), dict(faces=1500, angle=70, wash=0.03)


def pine():
    """a conifer: a straight trunk, and boughs in rows that get smaller, each with its points hanging"""
    a, b, c = map(hexc, ("#6fa851", "#2f7046", "#173f38"))
    rows = [(0.27, 0.37, 0.28), (0.41, 0.32, 0.26), (0.55, 0.265, 0.235), (0.68, 0.205, 0.21), (0.80, 0.145, 0.2)]
    P = [Part(tube([(0, 0, 0), (0.004, 0.12, 0), (0, 0.3, 0)], [0.07, 0.052, 0.045], 9), bark)]

    def paint(y0, h, R):
        def k(p, n):
            r = np.hypot(p[:, 0], p[:, 2]) / R
            t = np.clip(r * 1.05 + 0.16 * noise(p, 16, 4, 2), 0, 1)
            o = mix(np.tile(b * 0.82 + c * 0.18, (len(p), 1)), a, np.clip((t - 0.45) * 1.9, 0, 1))
            an = np.arctan2(p[:, 2], p[:, 0])
            s = np.sin(an * 44 + r * 9 + 5 * noise(p, 9, 8, 1))
            o[(s > 0.62) & (r > 0.28)] = o[(s > 0.62) & (r > 0.28)] * 0.6 + c * 0.4
            d = n[:, 1] < -0.15
            o[d] = c * 0.9 + b * 0.1
            return o

        return k

    rng = np.random.default_rng(4)
    for i, (y, R, h) in enumerate(rows):
        N = [11, 10, 9, 8, 7][i]
        V = [(0, y + h, 0)]
        F = []
        off = i * 0.37
        K = N * 2
        for ring, (q, dy) in enumerate(((0.42, 0.52), (0.76, 0.2), (1.0, 0))):
            for m in range(K):
                out = m % 2 == 0
                an = off + m * np.pi / N
                r = R * q * ((1 + 0.07 * rng.normal()) if out else [0.93, 0.84, 0.70][ring])
                V.append(
                    (
                        r * np.cos(an),
                        y + h * dy - (0.045 * ring * R / 0.4 * (1.2 if out else 0.1)) + (0 if out else 0.02 * ring),
                        r * np.sin(an),
                    )
                )
        low = len(V)
        V.append((0, y + 0.06, 0))
        for m in range(K):
            n = (m + 1) % K
            F.append([0, 1 + n, 1 + m])
            for g in range(2):
                x = 1 + g * K
                F += [[x + m, x + n, x + K + n], [x + m, x + K + n, x + K + m]]
            x = 1 + 2 * K
            F.append([low, x + m, x + n])
        t = T.Trimesh(V, F, process=False)
        t.fix_normals()
        P.append(Part(t, paint(y, h, R)))
        # a few cones, the sign of a pine
        for an in {0: (1.15, 2.2, 4.1), 1: (0.6, 1.75), 2: (1.3,)}.get(i, ()):
            e = C.icosphere(1, 1.0)
            e.vertices = e.vertices * [0.034, 0.055, 0.034] + [R * 0.84 * np.cos(an), y - 0.03, R * 0.93 * np.sin(an)]
            P.append(
                Part(
                    e,
                    lambda p, n: hexc("#a2683a")
                    * (1 + 0.3 * np.sign(np.sin(p[:, 1] * 190) * np.sin(np.arctan2(n[:, 2], n[:, 0]) * 4)))[:, None],
                )
            )
    return built(P), dict(faces=1500, angle=38, wash=0.04, ink=75)


def pin():
    a = turned(
        [
            (0, 0.49),
            (0.2, 0.49),
            (0.235, 0.52),
            (0.235, 0.56),
            (0.2, 0.6),
            (0.095, 0.66),
            (0.085, 0.8),
            (0.1, 0.885),
            (0.17, 0.9),
            (0.2, 0.93),
            (0.2, 0.97),
            (0.17, 1.0),
            (0, 1.0),
        ],
        20,
    )
    b = turned([(0, 0), (0.018, 0.12), (0.022, 0.49), (0, 0.49)], 8)
    return built(
        [
            Part(a, lambda p, n: np.where((abs(p[:, 1] - 0.9) < 0.0)[:, None], hexc("#9e2a24"), hexc("#d33a30"))),
            Part(b, "#c3cad0"),
        ]
    ), dict(turn=(0, 0, -24), faces=620, angle=42)


def maps():
    f = lambda u, v: ((u - 0.5) * 1.0, 0.02 + 0.06 * abs(((u * 4) % 2) - 1) + 0.0 * v, (v - 0.5) * 0.7)
    m = grid(f, 17, 7, 0.012)

    def c(p, n):
        x, z = p[:, 0], p[:, 2]
        s = noise(np.c_[x, 0 * x, z], 4.2, 21, 3) + 0.15 * np.cos(x * 5)
        o = np.tile(hexc("#7fc0d6"), (len(p), 1))
        o[s > 0.0] = hexc("#e8d79a")
        o[s > 0.06] = hexc("#9cc56a")
        o[s > 0.42] = hexc("#6ea553")
        o[abs(s) < 0.02] = hexc("#3f6f86")
        b = np.maximum(abs(x) / 0.5, abs(z) / 0.35)
        o[b > 0.93] = hexc("#f6ead0")
        t = np.clip((x + 0.34) / 0.62, 0, 1)
        zz = 0.16 - 0.3 * t + 0.07 * np.sin(t * 7)
        on = (x > -0.34) & (x < 0.26) & (abs(z - zz) < 0.014) & ((t * 12) % 1 < 0.62)
        o[on] = hexc("#c4302b")
        X, Z = x - 0.3, z + 0.1
        o[((abs(X - Z) < 0.02) | (abs(X + Z) < 0.02)) & (np.maximum(abs(X), abs(Z)) < 0.06)] = hexc("#c4302b")
        o[n[:, 1] < 0] = hexc("#efe2c2")
        return o

    return built([Part(m, c)]), dict(turn=(52, 0, 0), faces=500, angle=25, size=256)


def cape():
    def f(u, v):
        a = (u - 0.5) * 2 * np.pi * (0.52 + 0.12 * v)
        r = 0.15 + 0.25 * v**1.15 + 0.034 * v * np.cos(u * 2 * np.pi * 5)
        return (
            r * np.sin(a) * 1.15,
            0.93 - 0.9 * v + 0.05 * v * v * np.cos(a * 2),
            -r * np.cos(a) * (0.75 + 0.5 * v) + 0.06,
        )

    def col(u, v):
        a = (u - 0.5) * 2 * np.pi * 0.6
        r = 0.145 + 0.055 * v
        return (r * np.sin(a) * 1.1, 0.92 + 0.13 * v * (1 + 0.25 * np.cos(a)), -r * np.cos(a) + 0.06)

    def c(p, n):
        o = np.tile(hexc("#c8382f"), (len(p), 1))
        o[p[:, 1] < 0.085 + 0.03 * np.cos(p[:, 0] * 3)] = hexc("#efb33a")
        inn = (n * (p * [1, 0, 1] - [0, 0, 0.06])).sum(1) < -0.02
        o[inn] = hexc("#8b2434")
        return o

    P = [Part(grid(f, 44, 14, 0.012), c), Part(grid(col, 20, 4, 0.016), "#a5242d")]
    for x in (-0.115, 0.115):
        k = C.icosphere(2, 0.034)
        k.apply_translation((x, 0.925, 0.115))
        P.append(Part(k, "#efbf45"))
    P.append(Part(tube([(-0.115, 0.92, 0.12), (0, 0.895, 0.15), (0.115, 0.92, 0.12)], 0.011, 6), "#efbf45"))
    return built(P), dict(turn=(0, 28, 0), faces=1200, angle=55)


def can():
    r = 0.27
    m = turned(
        [
            (0, 0),
            (0.2, 0),
            (0.215, 0.02),
            (r, 0.07),
            (r, 0.86),
            (0.225, 0.94),
            (0.225, 0.965),
            (0.205, 0.965),
            (0.2, 0.94),
            (0, 0.94),
        ],
        26,
    )

    def c(p, n):
        y = p[:, 1]
        a = np.arctan2(p[:, 0], p[:, 2])
        o = np.tile(hexc("#f08a24"), (len(p), 1))
        w = 0.46 + 0.07 * np.sin(a * 2 + 0.6)
        o[(y < w)] = hexc("#d9482b")
        o[abs(y - w) < 0.022] = hexc("#fbf3df")
        o[(y < 0.075) | (y > 0.865)] = hexc("#c9ced2")
        x = a * r
        for cx in (0, np.pi * r):
            d = np.hypot(((x - cx + np.pi * r) % (2 * np.pi * r)) - np.pi * r, y - 0.5)
            o[d < 0.15] = hexc("#fbf3df")
            o[d < 0.125] = hexc("#f6b62e")
            q = np.arctan2(((x - cx + np.pi * r) % (2 * np.pi * r)) - np.pi * r, y - 0.5)
            o[(d < 0.105) & (abs(((q / (2 * np.pi / 8)) % 1) - 0.5) < 0.42) & (d > 0.02)] = hexc("#ee8a25")
        return o

    tab = box(0.05, 0.012, 0.12, (0, 0.955, 0.02))
    return built([Part(m, c), Part(tab, "#9aa3aa")]), dict(turn=(0, -12, 0), faces=620, ink=48, angle=40)


def cane():
    R = 0.13
    p = [(0, y, 0) for y in np.linspace(0, 0.86, 8)] + [
        (R - R * np.cos(a), 0.86 + R * np.sin(a), 0) for a in np.linspace(0.2, np.pi * 1.08, 12)
    ]
    w = lambda p, n: hexc("#9a5f33") * (1 + 0.16 * np.sin(p[:, 1] * 22 + 5 * noise(p * [8, 1, 8], 3, 1))[:, None])

    def c(p, n):
        o = w(p, n)
        o[p[:, 1] < 0.05] = hexc("#3a322e")
        o[(p[:, 1] > 0.74) & (p[:, 1] < 0.785) & (p[:, 0] < 0.08)] = hexc("#f0c04a")
        return o

    return built([Part(tube(p, [0.03] + [0.033] * 18 + [0.03], 9), c)]), dict(turn=(0, 0, 0), faces=500, angle=60)


MADE = dict(pin=pin, milk=milk, book=book, door=door, tree=tree, pine=pine, map=maps, cape=cape, can=can, cane=cane)
