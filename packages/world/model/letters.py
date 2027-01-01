"""Letters that are built out of what they talk about: strands of DNA, and the ribbons of a protein.

No place uses them yet. They wait for the biology area, and for two proteins that meet.

What stands here is right, and not only a look:
- DNA turns to the right, ten pairs to a turn, a wide groove beside a narrow one, and green goes only with red, yellow only with blue.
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
