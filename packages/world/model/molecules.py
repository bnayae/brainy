"""Molecules to stand in the street, and more of the glass that a laboratory is full of.

The shapes in molecules.json were worked out from the formulas with RDKit (MMFF94), so the lengths, the angles and which
hand each one turns to are the real ones. `check` counts the bonds of every atom before anything is built. One angstrom is `K`.
"""
import json, math, os

from kit import *

TAU = math.tau
HANDS = dict(H=1, O=2, N=3, C=4)
# The colours are those of the atom table, where each kind of atom has its letter.
TONE = dict(H="#f7f7f2", O="#e23b32", C="#30363d", N="#3f6fe0")
SIZE = dict(H=0.34, O=0.52, C=0.56, N=0.54)
SHAPES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "molecules.json")))
K = 0.50


def check(m):
    held = [0] * len(m["atoms"])
    for p, q, n in m["bonds"]:
        held[p] += n
        held[q] += n
    for (kind, *_), n in zip(m["atoms"], held):
        assert HANDS[kind] == n, (kind, n)


def molecule(b, name, k=K):
    """Round the point one stands at. A double bond is two rods."""
    from parts import bead

    m = SHAPES[name]
    check(m)
    rod = plain("#c9ced2", 0.25, coat=0.8)
    at = [tuple(v * k for v in p) for _, *p in m["atoms"]]
    for (kind, *_), p in zip(m["atoms"], at):
        bead(b, plain(TONE[kind], 0.22, coat=1), p, SIZE[kind] * k, 14 if kind != "H" else 10, 9 if kind != "H" else 6)
    for i, j, n in m["bonds"]:
        p, q = at[i], at[j]
        # Two rods lie side by side in the face of the molecule, square to the bond.
        d = math.dist(p, q)
        sx, sz = -(q[2] - p[2]) / d, (q[0] - p[0]) / d
        for s in (-1, 1) if n == 2 else (0,):
            o = 0.17 * k * s
            b.cyl(rod, (p[0] + sx * o, p[1], p[2] + sz * o), (q[0] + sx * o, q[1], q[2] + sz * o), (0.12 if n == 2 else 0.17) * k, n=6, caps=False)


def plate(b, z, name, formula, w=2.3):
    """What it is called and what it is made of, for both sides. The small numbers stand low, as chemists write them."""
    from parts import BRASS, text

    b.box(BRASS(), (0, 0, z), (w + 0.12, 0.10, 0.98))
    b.box(plain("#141d33", 0.4, coat=0.4), (0, 0, z), (w, 0.14, 0.86))
    light_ = plain("#fdf6e4", 0.5, em=0.35)
    for turn in (0, math.pi):
        with b.push(0, 0, 0, turn):
            text(b, name, 0, -0.08, z + 0.19, 0.34, light_)
            wide = [0.13 if c.isdigit() else 0.24 for c in formula]
            x = -sum(wide) / 2
            for c, u in zip(formula, wide):
                text(b, c, x + u / 2, -0.08, z - (0.24 if c.isdigit() else 0.17), 0.17 if c.isdigit() else 0.28, light_)
                x += u


def post(b, h):
    from parts import BRASS

    b.box(concrete("#cfc8ba"), (0, 0, 0.12), (0.9, 0.9, 0.24))
    b.cyl(metal("#28343a", 0.5, 0.1), (0, 0, 0.2), (0, 0, h), 0.09, 0.07, n=12)
    b.cyl(BRASS(), (0, 0, 0.24), (0, 0, 0.42), 0.16, n=14)


def stand(b, shape, name, formula, w=2.3, k=K):
    """A molecule of something that everybody knows, on a post, high enough to walk under."""
    atoms = SHAPES[shape]["atoms"]
    middle = 3.4 - min(p[3] for p in atoms) * k
    # The post holds the atom that hangs lowest near the middle, and the rest stands free around it.
    _, x, y, z = min((p for p in atoms if p[0] != "H"), key=lambda p: p[3] + abs(p[1]) * 0.8)
    post(b, middle + z * k)
    plate(b, 2.35, name, formula, w)
    with b.push(-x * k, -y * k, middle):
        molecule(b, shape, k)


def monument(b, shape, name, formula, k=0.8, under=2.9):
    """One molecule, big and by itself: a round step of stone, one post, and the balls stand clear against the sky."""
    from parts import BRASS, STONE, bead

    m = SHAPES[shape]
    check(m)
    low = min(p[3] for p in m["atoms"])
    z = under + (0.5 - low) * k
    _, x, y, h = min((p for p in m["atoms"] if p[0] != "H"), key=lambda p: p[3] + abs(p[1]) * 0.8)
    b.cyl(STONE(), (0, 0, 0), (0, 0, 0.22), 2.3, n=40)
    b.cyl(STONE(), (0, 0, 0.2), (0, 0, 0.5), 1.7, 1.62, n=40)
    b.cyl(metal("#28343a", 0.5, 0.1), (0, 0, 0.5), (0, 0, z + h * k), 0.17, 0.12, n=16)
    b.cyl(BRASS(), (0, 0, 0.5), (0, 0, 0.72), 0.3, n=20)
    for y in (-0.22, 0.22):  # in front of the post, on both of its sides
        with b.push(0, y, 0):
            plate(b, 1.35, name, formula, 2.6)
    rod = plain("#d3d8dc", 0.25, coat=0.8)
    at = [((p[1] - x) * k, (p[2] - y) * k, z + p[3] * k) for p in m["atoms"]]
    for (kind, *_), p in zip(m["atoms"], at):
        bead(b, plain(TONE[kind], 0.2, coat=1), p, SIZE[kind] * k, 20 if kind != "H" else 16, 12 if kind != "H" else 9)
    for i, j, n in m["bonds"]:
        p, q = at[i], at[j]
        d = math.dist(p, q)
        sx, sz = -(q[2] - p[2]) / d, (q[0] - p[0]) / d
        for s in (-1, 1) if n == 2 else (0,):
            o = 0.18 * k * s
            b.cyl(rod, (p[0] + sx * o, p[1], p[2] + sz * o), (q[0] + sx * o, q[1], q[2] + sz * o), (0.11 if n == 2 else 0.16) * k, n=10, caps=False)


def ball(b, R=1.25):
    """Sixty carbons in a ball: twelve faces with five sides and twenty with six, as on a football. A lamp burns in it."""
    from parts import bead

    g = (1 + math.sqrt(5)) / 2
    P = []
    for x, y, z in ((0, 1, 3 * g), (1, 2 + g, 2 * g), (g, 2, 2 * g + 1)):
        for sx in (-1, 1) if x else (1,):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    p = (x * sx, y * sy, z * sz)
                    P += [p, (p[1], p[2], p[0]), (p[2], p[0], p[1])]
    k = R / math.dist(P[0], (0, 0, 0))
    bonds = [(i, j) for i in range(60) for j in range(i) if abs(math.dist(P[i], P[j]) - 2) < 1e-6]
    near = {i: [q for p in bonds for q in p if i in p and q != i] for i in range(60)}
    assert len(P) == 60 and len(bonds) == 90 and all(len(q) == 3 for q in near.values())
    # The double bonds lie between two faces with six sides. A side of a face with five is on a ring of five.
    five = lambda i, j: any(e in near[d] for a in near[i] if a != j for c in near[j] if c != i for d in near[a] for e in (c,) if d not in (i, j))
    double = {p for p in bonds if not five(*p)}
    assert len(double) == 30 and all(sum(i in p for p in double) == 1 for i in range(60))
    z = 3.3 + R
    post(b, z)
    plate(b, 2.35, "כדור פחמן", "C60", 2.3)
    with b.push(0, 0, z):
        bead(b, plain("#ffcf7a", 0.4, em=2.6), (0, 0, 0), R * 0.42, 18, 11)
        at = [tuple(v * k for v in p) for p in P]
        for p in at:
            bead(b, plain(TONE["C"], 0.22, coat=1), p, 0.115, 8, 5)
        for p in bonds:
            b.cyl(plain("#e8a13a" if p in double else "#c9ced2", 0.3, coat=0.7), at[p[0]], at[p[1]], 0.062 if p in double else 0.045, n=5, caps=False)


def salt(b, a=0.62):
    """Table salt from close: sodium and chlorine take turns in every direction, and that is why a grain of it is a cube."""
    from parts import bead

    b.cyl(STONE_(), (0, 0, 0), (0, 0, 0.9), 1.25, 1.15, n=8)
    with b.push(0, 0, 1.28, 0.5):
        for i in range(-1, 2):
            for j in range(-1, 2):
                for k in range(3):
                    big = (i + j + k) % 2 == 0
                    bead(b, plain("#5cc46a" if big else "#9a6be8", 0.22, coat=1), (i * a, j * a, k * a), 0.36 if big else 0.22, 14, 9)
    with b.push(0, -1.24, -1.86):
        plate(b, 2.35, "מלח", "NaCl", 1.5)


def STONE_():
    from parts import STONE

    return STONE()


def water_line(b, L=22.0, n=6):
    """Drops of water across the street. Each is one oxygen with two hydrogens, 104.5 degrees apart."""
    from parts import bead

    sag = lambda x: 1.3 * ((2 * x / L) ** 2 - 1)
    b.pipe(metal("#28343a", 0.5, 0.1), [(-L / 2 + L * i / 24, 0, sag(-L / 2 + L * i / 24)) for i in range(25)], 0.035, n=5)
    half, d = math.radians(104.5 / 2), 0.96 * 0.95
    for i in range(n):
        x = (i - (n - 1) / 2) * L / (n + 0.6)
        z = sag(x) - 1.1 - 0.35 * (i % 2)
        b.cyl(metal("#28343a", 0.5, 0.1), (x, 0, sag(x)), (x, 0, z), 0.02, n=4)
        with b.push(x, 0, z, 0.5 * (i % 3 - 1), 0, (0.25, -0.2, 0.1)[i % 3]):
            bead(b, plain(TONE["O"], 0.22, coat=1), (0, 0, 0), 0.46, 16, 10)
            for s in (-1, 1):
                h = (s * math.sin(half) * d, 0, -math.cos(half) * d)
                b.cyl(plain("#c9ced2", 0.25, coat=0.8), (0, 0, 0), h, 0.10, n=6, caps=False)
                bead(b, plain(TONE["H"], 0.22, coat=1), h, 0.29, 12, 8)


JUICE = ("#ff5f57", "#ff8a3c", "#ffb03a", "#f4e04d", "#9bd64a", "#46c98a", "#2fc3d6", "#4aa3ff", "#7a6bf0", "#c06bf0")


def tube(b, x, y, z, r, h, full, colour):
    """A test tube: round below, open above, with a rim."""
    from parts import GLASS, lathe, liquid

    with b.push(x, y, z):
        fill = r + (h - r) * full
        lathe(b, GLASS(), [(r, fill), (r, h), (r * 1.22, h + 0.05), (r * 1.22, h + 0.14), (r * 0.86, h + 0.14)], 16)
        lathe(b, liquid(colour, 0.5), [(0.0, 0.0), (r * 0.55, r * 0.17), (r * 0.9, r * 0.56), (r * 1.01, r), (r * 1.01, fill), (0, fill + 0.01)], 16)


def tube_organ(b, n=9):
    """Tubes that grow from step to step. The taller the liquid, the lower the note, so it is also something to play on."""
    W = wood("#6b4326", "#b98253", 0.2)
    step = 0.62
    L = n * step
    b.box(W, (0, 0, 0.16), (L + 0.4, 1.0, 0.32))
    for y in (-0.30, 0.30):
        b.box(W, (0, y, 1.25), (L + 0.4, 0.10, 0.22))
    for s in (-1, 1):
        b.box(W, (s * (L / 2 + 0.1), 0, 0.75), (0.2, 0.8, 1.4))
    for i in range(n):
        tube(b, (i - (n - 1) / 2) * step, 0, 0.34, 0.23, 1.5 + 0.19 * i, 0.86, JUICE[i])


def tube_rack(b, n=5):
    """A rack as high as a grown-up, with a shelf that holds the tubes and one that they go through."""
    W = wood("#7a5030", "#c08a55", 0.3)
    step = 0.74
    L = n * step
    for z, d in ((0.5, 0.95), (1.75, 0.95)):
        b.box(W, (0, 0, z), (L + 0.3, d, 0.14))
    for s in (-1, 1):
        b.box(W, (s * (L / 2 + 0.12), 0, 1.0), (0.16, 0.95, 2.0))
    for i in range(n):
        tube(b, (i - (n - 1) / 2) * step, 0, 0.56, 0.28, 2.15, (0.35, 0.7, 0.5, 0.85, 0.6)[i % 5], JUICE[(i * 3 + 1) % 10])


def flasks(b):
    """Three of the shapes that glass gets in a laboratory: a cone, a ball, and a tall one with lines to measure by."""
    from parts import BRASS, GLASS, lathe, liquid, marks_up, ring

    b.cyl(STONE_(), (0, 0, 0), (0, 0, 0.3), 1.75, 1.7, n=28)
    with b.push(-0.72, -0.35, 0.3):
        lathe(b, GLASS(), [(0.36, 1.05), (0.24, 1.35), (0.24, 1.85), (0.32, 1.92), (0.2, 1.92)], 18)
        lathe(b, liquid("#2fc3d6", 0.5), [(0.0, 0.01), (0.74, 0.02), (0.8, 0.1), (0.36, 1.05), (0, 1.06)], 18)
    with b.push(0.62, -0.5, 0.3):
        ring(b, BRASS(), (0, 0), 0.30, 0.42, 0, 0.16, 18)
        lathe(b, GLASS(), [(0.62, 0.72)] + [(0.62 * math.sin(t), 0.72 - 0.62 * math.cos(t)) for t in (1.9, 2.2, 2.5, 2.75)] + [(0.2, 1.9), (0.28, 1.96)], 18)
        lathe(b, liquid("#ff8a3c", 0.5), [(0.625 * math.sin(t), 0.72 - 0.625 * math.cos(t)) for t in [0.3 + 1.27 * i / 7 for i in range(8)]] + [(0, 0.73)], 18)
    with b.push(0.05, 0.72, 0.3):
        lathe(b, GLASS(), [(0.36, 1.7), (0.36, 2.9), (0.44, 2.98), (0.3, 2.98)], 18)
        lathe(b, liquid("#b36bf0", 0.5), [(0.6, 0), (0.6, 0.1), (0.37, 0.14), (0.37, 1.7), (0, 1.71)], 18)
        marks_up(b, 0.37, 0.4, 2.8, 12, plain("#f6fbfa", 0.4), 0.5)
