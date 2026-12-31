"""Signs of glass tubes that glow. Few parts and strong contrast, so that a sign is read from the far end of a street.

Every letter is drawn as the lines of its tubes, 200 units tall, in the words that `bend` knows:
M starts a tube, L goes straight, Q bends (the corner first, and then the end).
"""
import math

from kit import *

TAU = math.tau
LETTERS = {
    "כ": (120, ["M0 200 L52 200 Q100 200 100 152 L100 48 Q100 0 52 0 L0 0"]),
    "י": (58, ["M0 200 L12 200 Q46 200 46 164 L46 104"]),
    # The leg goes over into the arch in one bend, and the short tube of the corner ends on it.
    "מ": (156, ["M0 0 Q2 78 34 140 Q62 200 98 200 Q140 200 140 152 L140 0 L74 0", "M2 200 L34 140"]),
    "ה": (124, ["M0 200 L62 200 Q104 200 104 158 L104 0", "M0 118 L0 0"]),
}
# A flask with flat shoulders: its lip, its outline, and the line of what is in it.
FLASK = ["M36 188 L108 188", "M50 188 L50 128 L4 32 Q-8 0 24 0 L120 0 Q152 0 140 32 L94 128 L94 188"]
LEVEL = "M22 66 L122 66"


def bend(line, step=6):
    """The points along a tube."""
    out, at = [], None
    words = line.split()
    while words:
        w = words.pop(0)
        k, x, y = w[0], float(w[1:]), float(words.pop(0))
        if k == "Q":
            ex, ey = float(words.pop(0)), float(words.pop(0))
            n = max(4, round((math.dist(at, (x, y)) + math.dist((x, y), (ex, ey))) / step / 2))
            out += [((1 - t) ** 2 * at[0] + 2 * t * (1 - t) * x + t * t * ex, (1 - t) ** 2 * at[1] + 2 * t * (1 - t) * y + t * t * ey) for t in [i / n for i in range(1, n + 1)]]
            x, y = ex, ey
        else:
            out.append((x, y))
        at = (x, y)
    return out


def halo(b, colour, P, r, y):
    """The light that a tube throws on the board behind it: one flat band along the tube, with round ends."""
    way = [math.atan2(w - z, u - x) for (x, z), (u, w) in zip(P, P[1:])]
    left, right = [], []
    for i, (x, z) in enumerate(P):
        a, c = way[max(0, i - 1)], way[min(len(way) - 1, i)]
        turn = (c - a + math.pi) % TAU - math.pi
        k, m = r / max(0.4, math.cos(turn / 2)), a + turn / 2 + TAU / 4
        left.append((x + k * math.cos(m), z + k * math.sin(m)))
        right.append((x - k * math.cos(m), z - k * math.sin(m)))
    end = lambda p, a: [(p[0] + r * math.cos(a + t), p[1] + r * math.sin(a + t)) for t in [TAU / 4 - TAU / 2 * i / 8 for i in range(9)]]
    m = plain(colour, 0.6, em=0.7)
    for a, c, d, e in zip(left, left[1:], right[1:], right):
        b.face(m, [(p, y, q) for p, q in (e, d, c, a)])
    b.face(m, [(p, y, q) for p, q in end(P[-1], way[-1])[::-1]])
    b.face(m, [(p, y, q) for p, q in end(P[0], way[0] + TAU / 2)[::-1]])


def tube(b, glow, back, P, r=0.105, out=0.3, k=0):
    """One glowing tube in front of its board, with its light behind it. The ends are round. `k` keeps two bands that meet apart."""
    from parts import bead

    halo(b, back, P, r * 2.5, -0.106 - 0.004 * k)
    m = plain(glow, 0.25, coat=0.4, em=2.4)
    b.pipe(m, [(x, -out, z) for x, z in P], r, n=10)
    for x, z in P:
        bead(b, m, (x, -out, z), r, 10, 6)


def neon_sign(b, word="כימיה", glow="#ff3d9f", back="#7d1b58"):
    """The name of the chemistry street in pink light, after a blue flask that boils over. The same from both sides."""
    from parts import bead

    u, gap = 2.3 / 200, 40
    wide = sum(LETTERS[c][0] for c in word) + gap * (len(word) - 1) + 66 + 144
    W, H, z0, R = wide * u + 1.5, 3.9, 1.15, 0.6
    S = metal("#28343a", 0.5, 0.1)
    corner = lambda x, z, k: [(x + R * math.cos(TAU * (k + i / 12) / 4), z + R * math.sin(TAU * (k + i / 12) / 4)) for i in range(13)]
    X, Z0, Z1 = W / 2 - R, z0 + R, z0 + H - R
    edge = corner(X, Z1, 0) + corner(-X, Z1, 1) + corner(-X, Z0, 2) + corner(X, Z0, 3)
    b.prism(plain("#0a1130", 0.6), edge[::-1], -0.1, 0.1)
    b.pipe(metal("#39445e", 0.4, 0.1), [(x, 0, z) for x, z in edge + edge[:1]], 0.13, n=8)
    for x, z in edge:
        bead(b, metal("#39445e", 0.4, 0.1), (x, 0, z), 0.13, 8, 6)
    for s in (-1, 1):
        x = s * (W / 2 - 1.2)
        b.cyl(S, (x, 0, 0.2), (x, 0, z0), 0.17, n=12)
        b.box(concrete("#cfc8ba"), (x, 0, 0.12), (1.3, 1.3, 0.24))
    blue, sea, sun = "#22b4ff", "#103f78", plain("#ffbf00", 0.3, coat=0.4, em=1.8)
    for turn in (0, math.pi):
        with b.push(0, 0, 0, turn):
            put = lambda line, x: [(x + p * u, z0 + 0.72 + q * u) for p, q in bend(line)]
            x = wide * u / 2 - 144 * u
            for k, line in enumerate(FLASK):
                tube(b, blue, sea, put(line, x), k=k)
            # What boils in it, up to its line, and the bubbles that come out on top.
            full = [(x + p * u, z0 + 0.72 + q * u) for p, q in ((20, 60), (124, 60), (133, 36), (138, 18), (120, 8), (24, 8), (6, 18), (11, 36))]
            b.face(plain("#0f7fd0", 0.4, em=0.9), [(p, -0.12, q) for p, q in full][::-1])
            tube(b, blue, sea, put(LEVEL, x), 0.07, k=2)
            for p, q, r in ((52, 30, 0.12), (92, 38, 0.16), (72, 98, 0.1), (74, 146, 0.12), (60, 222, 0.14), (92, 244, 0.19), (64, 268, 0.11)):
                bead(b, sun, (x + p * u, -0.26, z0 + 0.72 + q * u), r, 12, 8)
            x -= 66 * u
            for c in word:
                x -= LETTERS[c][0] * u
                for k, line in enumerate(LETTERS[c][1]):
                    tube(b, glow, back, put(line, x), k=k)
                x -= gap * u
