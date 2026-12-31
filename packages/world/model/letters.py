"""Letters that are built out of what they talk about: strands of DNA, flat molecules, and the ribbons of a protein.

What stands here is right, and not only a look:
- DNA turns to the right, ten pairs to a turn, a wide groove beside a narrow one, and green goes only with red, yellow only with blue.
- The molecules are rings of six that share their sides, as in graphite. All the angles are 120 degrees, and `bonds` proves that every carbon has four.
- A protein is one chain: coils that turn to the right, flat arrows that point to its end, and loose loops between them.
"""
import math

from kit import *

TAU = math.tau
BASES = dict(A="#43c463", T="#f2564d", G="#ffc93c", C="#4a9bff")
WITH = dict(A="T", T="A", G="C", C="G")
# Every letter as strokes of (across, up), two units tall. Hebrew goes to the left, so 0 is the left side of the letter.
LINES = {
    "כ": [[(0.0, 2.3), (0.9, 2.3), (1.35, 1.9), (1.35, 0.4), (0.9, 0.0), (0.0, 0.0)]],
    "י": [[(0.0, 2.3), (0.5, 2.3), (0.55, 1.25)]],
    "מ": [[(0.0, 0.0), (0.12, 0.9), (0.55, 1.75), (0.1, 2.35)], [(0.75, 1.95), (1.35, 2.3), (1.95, 1.8), (1.95, 0.45), (1.6, 0.0), (0.95, 0.0)]],
    "ה": [[(0.0, 2.3), (1.0, 2.3), (1.5, 1.9), (1.5, 0.0)], [(0.12, 1.3), (0.12, 0.0)]],
}
# The same letters as rings of six: (column, half steps up). The two add up to an even number.
CELLS = {
    "כ": [(0, 8), (1, 7), (2, 8), (3, 7), (3, 5), (3, 3), (3, 1), (2, 0), (1, 1), (0, 0)],
    "י": [(0, 8), (1, 7), (1, 5)],
    "מ": [(0, 8), (1, 7), (2, 8), (3, 7), (4, 8), (5, 7), (5, 5), (5, 3), (5, 1), (4, 0), (3, 1), (1, 5), (0, 4), (0, 2), (0, 0)],
    "ה": [(0, 8), (1, 7), (2, 8), (3, 7), (3, 5), (3, 3), (3, 1), (3, -1), (0, 2), (0, 0)],
}
# And as chains: what kind of piece, and where it starts and ends.
CHAINS = {
    "כ": [[("arrow", (0.0, 2.3), (1.0, 2.3)), ("coil", (1.4, 1.95), (1.4, 0.35)), ("arrow", (1.0, 0.0), (0.0, 0.0))]],
    "י": [[("loop", (-0.12, 2.42), (0.05, 2.46)), ("coil", (0.35, 2.28), (0.35, 1.1))]],
    "מ": [[("arrow", (0.0, 0.0), (0.42, 1.5)), ("arrow", (0.62, 1.95), (1.55, 2.35)), ("coil", (2.0, 1.95), (2.0, 0.35)), ("arrow", (1.6, 0.0), (0.85, 0.0))]],
    "ה": [[("arrow", (0.0, 2.3), (1.1, 2.3)), ("coil", (1.5, 1.95), (1.5, 0.0))], [("arrow", (0.12, 1.45), (0.12, 0.0))]],
}


def smooth(P, step=0.03):
    """A line with soft corners, as points that are all the same distance apart."""
    Q = [P[0]]
    for i in range(1, len(P) - 1):
        a, c, d = P[i - 1], P[i], P[i + 1]
        near = lambda q: tuple(u + (v - u) * min(0.45, 0.42 / max(math.dist(c, q), 1e-6)) for u, v in zip(c, q))
        p, r = near(a), near(d)
        Q += [tuple((1 - t) ** 2 * u + 2 * t * (1 - t) * v + t * t * w for u, v, w in zip(p, c, r)) for t in [k / 10 for k in range(11)]]
    Q.append(P[-1])
    far = [0]
    for a, c in zip(Q, Q[1:]):
        far.append(far[-1] + math.dist(a, c))
    n = max(2, round(far[-1] / step))
    out, j = [], 0
    for k in range(n + 1):
        s = far[-1] * k / n
        while j < len(far) - 2 and far[j + 1] < s:
            j += 1
        t = (s - far[j]) / max(far[j + 1] - far[j], 1e-9)
        out.append(tuple(u + (v - u) * t for u, v in zip(Q[j], Q[j + 1])))
    return out, far[-1]


def around(P, i, r, a):
    """A point beside the line, turned to the right by the angle `a`."""
    p, q = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]
    d = math.dist(p, q)
    tx, tz = (q[0] - p[0]) / d, (q[1] - p[1]) / d
    # u lies in the face of the letter, v goes into it, and u, v and the way forward make a right hand.
    ux, uz = -tz, tx
    vy = tz * ux - tx * uz
    return (P[i][0] + ux * r * math.cos(a), vy * r * math.sin(a), P[i][1] + uz * r * math.cos(a))


def dna(b, c, step=0.05, sides=7, seed=1):
    """A letter of DNA. The two sides are its rails, and every step between them is a pair."""
    import random

    draw = random.Random(seed)
    rails = [plain("#f4f1ff", 0.3, coat=0.7), plain("#a98bff", 0.3, coat=0.7)]
    turn, wide, groove = 1.15, 0.29, math.radians(145)
    for line in LINES[c]:
        P, L = smooth(line, step)
        at = lambda i: TAU * L * i / (len(P) - 1) / turn
        for m, off in zip(rails, (0, groove)):
            b.pipe(m, [around(P, i, wide, at(i) + off) for i in range(len(P))], 0.062, n=sides)
        pairs = round(L / turn * 10)
        for k in range(pairs + 1):
            i = round((len(P) - 1) * (k + 0.5) / (pairs + 1))
            p, q = around(P, i, wide, at(i)), around(P, i, wide, at(i) + groove)
            one = draw.choice("ATGC")
            share = 0.56 if one in "AG" else 0.44  # A and G are the bigger ones
            mid = tuple(u + (v - u) * share for u, v in zip(p, q))
            b.cyl(plain(BASES[one], 0.35, coat=0.5, em=0.25), p, mid, 0.036, n=5, caps=False)
            b.cyl(plain(BASES[WITH[one]], 0.35, coat=0.5, em=0.25), mid, q, 0.036, n=5, caps=False)


def bonds(cells):
    """The carbons of a flat molecule: who holds whom, and which of the bonds are double. Fails when a carbon can't have its four."""
    near = {}
    for c, h in cells:
        ring = [(3 * c + dx, h + dz) for dx, dz in ((2, 0), (1, 1), (-1, 1), (-2, 0), (-1, -1), (1, -1))]
        for p, q in zip(ring, ring[1:] + ring[:1]):
            near.setdefault(p, set()).add(q)
            near.setdefault(q, set()).add(p)
    # Every bond joins one of these to one of those, so the double ones are a matching between the two halves.
    half = {}
    for start in near:
        todo = [] if start in half else [(start, 0)]
        while todo:
            p, k = todo.pop()
            if p not in half:
                half[p] = k
                todo += [(q, 1 - k) for q in near[p]]
    mate = {}

    def pair(p, seen):
        for q in sorted(near[p] - seen):
            seen.add(q)
            if q not in mate or pair(mate[q], seen):
                mate[q] = p
                return True
        return False

    assert all(pair(p, set()) for p in near if half[p] == 0) and 2 * len(mate) == len(near), "a carbon is left without its fourth bond"
    double = {frozenset(m) for m in mate.items()}
    for p, q in near.items():
        hydrogen = 3 - len(q)
        assert hydrogen in (0, 1) and len(q) + hydrogen + sum(p in d for d in double) == 4
    return near, double


def molecule(b, c, colour, a=0.27, grey="#2b323b"):
    """A letter that is a flat molecule of carbon and hydrogen. A double line is a double bond."""
    from parts import bead

    u = a * math.sqrt(3) / 2
    left = min(3 * c_ - 2 for c_, _ in CELLS[c])
    put = lambda p, y=0.0: ((p[0] - left) * a / 2, y, (p[1] + 1) * u)
    near, double = bonds(CELLS[c])
    for q, h in CELLS[c]:
        hexagon = [put((3 * q + dx, h + dz)) for dx, dz in ((2, 0), (1, 1), (-1, 1), (-2, 0), (-1, -1), (1, -1))]
        b.prism(plain(colour, 0.3, coat=0.5, em=0.12), [(p[0], p[2]) for p in hexagon][::-1], -0.035, 0.035)
    stick, dark = plain("#c3cad3", 0.3, coat=0.6), plain(grey, 0.25, coat=1)
    white = plain("#ffffff", 0.25, coat=1)
    for p in near:
        bead(b, dark, put(p), a * 0.31, 10, 6)
        for q in near[p]:
            if p < q:
                for y in (-0.055, 0.055) if frozenset((p, q)) in double else (0.0,):
                    b.cyl(stick, put(p, y), put(q, y), a * (0.10 if y else 0.13), n=5, caps=False)
        if len(near[p]) == 2:  # the hydrogen points away from the other two
            x, _, z = put(p)
            away = [2 * x - sum(put(q)[0] for q in near[p]) , 2 * z - sum(put(q)[2] for q in near[p])]
            d = math.hypot(*away)
            end = (x + away[0] / d * a * 0.76, 0, z + away[1] / d * a * 0.76)
            b.cyl(stick, (x, 0, z), end, a * 0.11, n=6, caps=False)
            bead(b, white, end, a * 0.20, 8, 5)


RAINBOW = ("#3a6bff", "#25a7f0", "#1fc7b6", "#46cf5c", "#c3dd35", "#ffd02e", "#ff9a2b", "#ff5a3d", "#f0357c")


def ribbon(b, colour, edge, thick=0.035):
    """A band between two lines, with a face on both sides. `edge(t)` gives both edges and the way it faces."""
    n = edge.n
    E = [edge(i / n) for i in range(n + 1)]
    off = lambda p, f, k: tuple(x + y * k for x, y in zip(p, f))
    for i, ((p, q, f), (r, s, g)) in enumerate(zip(E, E[1:])):
        m = plain(colour(i / n), 0.35, coat=0.6, em=0.18)
        A, B, C, D = off(p, f, thick), off(q, f, thick), off(s, g, thick), off(r, g, thick)
        A_, B_, C_, D_ = off(p, f, -thick), off(q, f, -thick), off(s, g, -thick), off(r, g, -thick)
        for face in ([A, B, C, D], [D_, C_, B_, A_], [A, D, D_, A_], [B, B_, C_, C]) + (([A, A_, B_, B],) if i == 0 else ()) + (([D, C, C_, D_],) if i == n - 1 else ()):
            b.face(m, face, group="b")


def protein(b, c, first=0.0, last=1.0):
    """A letter that is a protein. The colour runs along the chain, from where it starts to where it ends."""
    span = lambda k: RAINBOW[max(0, min(len(RAINBOW) - 1, int((first + (last - first) * k) * len(RAINBOW))))]
    for chain in CHAINS[c]:
        whole = [chain[0][1]] + [p for _, *ends in chain for p in ends][1:]
        total = sum(math.dist(p, q) for p, q in zip(whole, whole[1:]))
        gone = 0
        for k, (kind, p, q) in enumerate(chain):
            L = math.dist(p, q)
            t, o = ((q[0] - p[0]) / L, (q[1] - p[1]) / L), gone
            n_ = (-t[1], t[0])
            tone = lambda s, o=o, L=L: span((o + s * L) / total)
            if kind == "coil":
                turn, R, w = 0.46, 0.27, 0.15
                vy = t[1] * n_[0] - t[0] * n_[1]

                def edge(s, p=p, t=t, n_=n_, L=L, vy=vy):
                    a, g = TAU * L * s / turn + math.pi, min(1, s * 9, (1 - s) * 9)
                    f = (n_[0] * math.cos(a), vy * math.sin(a), n_[1] * math.cos(a))
                    x, y, z = p[0] + t[0] * L * s + f[0] * R * g, f[1] * R * g, p[1] + t[1] * L * s + f[2] * R * g
                    h = w * (0.35 + 0.65 * g)
                    return (x - t[0] * h, y, z - t[1] * h), (x + t[0] * h, y, z + t[1] * h), f

                edge.n = max(8, round(L / turn * 14))
                ribbon(b, tone, edge)
            elif kind == "loop":
                b.pipe(plain(tone(0.5), 0.35, coat=0.6, em=0.18), [(p[0], 0, p[1]), (q[0], 0, q[1])], 0.07, n=8)
            else:
                head = min(0.5, L * 0.45)

                def edge(s, p=p, t=t, n_=n_, L=L, head=head):
                    s = [0, 0.33, 0.66, 1 - 1e-4, 1, 1.5, 2][round(s * 6)]
                    s, h = ((L - head) * s / L, 0.17) if s < 1 else ((L - head + head * (s - 1)) / L, 0.34 * (2 - s) + 0.01)
                    x, z = p[0] + t[0] * L * s, p[1] + t[1] * L * s
                    return (x - n_[0] * h, 0, z - n_[1] * h), (x + n_[0] * h, 0, z + n_[1] * h), (0, -1, 0)

                edge.n = 6
                ribbon(b, tone, edge, 0.06)
            gone += L
            if k + 1 < len(chain):  # a loose loop on to the next piece
                r, d = chain[k + 1][1], chain[k + 1][2]
                m = math.dist(r, d)
                away = ((d[0] - r[0]) / m, (d[1] - r[1]) / m)
                g = math.dist(q, r)
                A, B = (q[0] + t[0] * g * 0.6, q[1] + t[1] * g * 0.6), (r[0] - away[0] * g * 0.6, r[1] - away[1] * g * 0.6)
                line = [tuple((1 - s) ** 3 * u + 3 * s * (1 - s) ** 2 * v + 3 * s * s * (1 - s) * w + s**3 * x for u, v, w, x in zip(q, A, B, r)) for s in [i / 8 for i in range(9)]]
                b.pipe(plain(span((gone + g / 2) / total), 0.35, coat=0.6, em=0.18), [(x, 0, z) for x, z in line], 0.07, n=8)
                gone += g


WORD, GAP, SIDE = "כימיה", 0.42, 0.16
GLOW = ("#e8322e", "#f08a10", "#12a866", "#1c74e8", "#8a3fe0")


def width(kind, c, a=0.27):
    if kind == "molecule":
        x = [q for q, _ in CELLS[c]]
        return (1.5 * (max(x) - min(x)) + 2) * a
    return max(p[0] for line in LINES[c] for p in line) + 2 * SIDE


def chemistry_sign(b, kinds, big=1.25):
    """The name of the street on a dark glass board, the same from both sides. `kinds` says what each letter is built of."""
    from parts import BRASS, GLASS, bead, lathe, liquid

    wide = [width(k, c) for k, c in zip(kinds, WORD)]
    L = sum(wide) + GAP * 4
    M, S = BRASS(), metal("#28343a", 0.5, 0.1)
    w, H, z0, R = L * big + 1.9, 4.2, 1.15, 0.7
    corner = lambda x, z, k: [(x + R * math.cos(TAU * (k + i / 6) / 4), z + R * math.sin(TAU * (k + i / 6) / 4)) for i in range(7)]
    X, Z0, Z1 = w / 2 - R, z0 + R, z0 + H - R
    edge = corner(X, Z1, 0) + corner(-X, Z1, 1) + corner(-X, Z0, 2) + corner(X, Z0, 3)
    b.prism(plain("#101a3a", 0.18, coat=1), edge[::-1], -0.09, 0.09)
    b.pipe(M, [(x, 0, z) for x, z in edge + edge[:1]], 0.13, n=8)
    b.pipe(plain("#58e0d0", 0.4, em=1.6), [(x * (1 - 0.32 / w), s * 0.1, z + (z0 + H / 2 - z) * 0.09) for s in (-1, 1) for x, z in edge + edge[:1]], 0.035, n=5)
    for s in (-1, 1):
        x = s * (w / 2 - 1.1)
        b.cyl(S, (x, 0, 0.2), (x, 0, z0), 0.17, n=12)
        b.box(concrete("#cfc8ba"), (x, 0, 0.12), (1.3, 1.3, 0.24))
        for side in (-1, 1):  # lamps on long necks, so that the name is lit at dusk as well
            b.pipe(S, [(x, 0, z0 + H), (x, side * 0.35, z0 + H + 0.5), (x, side * 0.95, z0 + H + 0.55)], 0.05, n=6)
            b.cyl(M, (x, side * 0.95, z0 + H + 0.62), (x, side * 0.90, z0 + H + 0.32), 0.08, 0.26, n=14)
            b.cyl(plain("#ffe2a0", 0.4, em=3), (x, side * 0.90, z0 + H + 0.33), (x, side * 0.90, z0 + H + 0.29), 0.2, n=12)
    # A rack of test tubes grows along the top, each as full as the next note of a scale.
    n = 7
    b.box(wood("#6b4326", "#b98253", 0.2), (0, 0, z0 + H + 0.42), (n * 0.62 + 0.3, 0.62, 0.12))
    for s in (-1, 1):
        b.cyl(M, (s * 2.1, 0, z0 + H), (s * 2.1, 0, z0 + H + 0.95), 0.06, n=8)
    b.box(wood("#6b4326", "#b98253", 0.2), (0, 0, z0 + H + 0.95), (n * 0.62 + 0.3, 0.5, 0.1))
    for k in range(n):
        with b.push((k - (n - 1) / 2) * 0.62, 0, z0 + H + 0.08):
            fill = 0.35 + 0.75 * k / n
            lathe(b, GLASS(), [(0.17, fill), (0.17, 1.4), (0.22, 1.42), (0.22, 1.48), (0.12, 1.48)], 12)
            lathe(b, liquid(RAINBOW[k + 1], 0.5), [(0.0, 0.04), (0.13, 0.1), (0.18, 0.22), (0.18, fill), (0, fill + 0.01)], 12)
    for turn in (0, math.pi):
        with b.push(0, 0, 0, turn):
            x = L / 2 * big
            for k, (kind, c, wd) in enumerate(zip(kinds, WORD, wide)):
                x -= wd * big
                with b.push(x + (0 if kind == "molecule" else SIDE * big), -0.56, z0 + 0.68, sc=big):
                    if kind == "dna":
                        dna(b, c, seed=k + 1)
                    elif kind == "molecule":
                        molecule(b, c, GLOW[k])
                    else:
                        protein(b, c)
                x -= GAP * big
