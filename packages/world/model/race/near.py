"""The things of the race that one sees from close by, when one stops and learns two words: a sheep, a tree, a ball and a three.

Each is made of soft shapes (../cow/sdf.py). Its colours are no painting that is laid around it: a row of its tile is one
material, from its deepest shade to its brightest light, and each point knows how deep it lies. So it is sharp from any distance.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "cow"))
from sdf import cap, chain, chunks, ell, mesh, smin, sph

TILE = 256


def rgb(h: str) -> np.ndarray:
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], float)


class Made:
    """Parts of different materials, as one thing."""

    def __init__(self, paints: dict[str, tuple[str, str, str]], rough: float = 1):
        """`rough`: how much coarser it is than the one from close by, for when there are many small ones."""
        self.rough = rough
        self.rows = {k: i for i, k in enumerate(paints)}
        self.v, self.n, self.uv, self.f, self.count = [], [], [], [], 0
        ramp = np.zeros((TILE, TILE, 3))
        t = np.linspace(0, 1, TILE)[:, None]
        for i, (deep, mid, light) in enumerate(map(lambda c: map(rgb, c), paints.values())):
            row = np.where(t < 0.5, deep + (mid - deep) * t * 2, mid + (light - mid) * (t * 2 - 1))
            ramp[i * TILE // len(paints) : (i + 1) * TILE // len(paints)] = row
        self.img = Image.fromarray(ramp.clip(0, 255).astype(np.uint8))

    def add(self, v, n, f, paint: str, shade) -> None:
        shade = np.broadcast_to(shade, len(v)).clip(0, 1)
        row = (self.rows[paint] + 0.5) / len(self.rows)
        self.v.append(np.asarray(v, float))
        self.n.append(np.asarray(n, float))
        self.uv.append(np.stack([0.02 + 0.96 * shade, np.full(len(v), row)], 1))
        self.f.append(np.asarray(f, int) + self.count)
        self.count += len(v)
        self.each = [*getattr(self, "each", []), (paint, len(f))]

    def soft(self, field, lo, hi, step, paint, near=None, shade=None, bend=None) -> None:
        """A soft shape. `near`: all that stands around it and takes the light. `bend`: turns its normals, for wool and leaves."""
        v, n, f = mesh(field, lo, hi, step * self.rough)
        shut = np.zeros(len(v))
        for k in range(1, 5):
            d = 0.03 * k
            shut += np.clip(d - chunks(near or field, (v + n * d).astype(np.float32)), 0, None) / d * 0.5**k
        s = 0.78 - 1.0 * shut
        if shade is not None:
            s = s + shade(v, n)
        self.add(v, bend(v, n) if bend else n, f, paint, s)

    def done(self) -> dict:
        v = np.concatenate(self.v)
        lo, hi = v.min(0), v.max(0)
        # Its longest side is one, as with all the things.
        k = 1 / (hi - lo).max()
        v = (v - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * k
        f = np.concatenate(self.f).astype(np.uint16)
        return {"v": v, "n": np.concatenate(self.n), "uv": np.concatenate(self.uv), "f": f, "img": self.img}


def tufts(c, r, n: int, seed: int) -> np.ndarray:
    """Places all over an egg, about as far from each other."""
    rng = np.random.default_rng(seed)
    i = np.arange(n) + 0.5
    y = 1 - 2 * i / n
    a = np.pi * (1 + 5**0.5) * i
    w = np.sqrt(1 - y * y)
    p = np.stack([np.cos(a) * w, y, np.sin(a) * w], 1) + rng.normal(0, 0.05, (n, 3))
    return np.array(c) + p / np.linalg.norm(p, axis=1, keepdims=True) * np.array(r)


def many(p, at, r, k):
    d = None
    for q, s in zip(at, np.broadcast_to(r, len(at))):
        e = sph(p, q, s)
        d = e if d is None else smin(d, e, k)
    return d


def unit(n):
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def sheep(rough: float = 1) -> dict:
    """Round wool in soft locks, a dark face that looks at us, and eyes with a light in them."""
    m = Made(
        {
            "wool": ("#8a7d9a", "#cfc4bc", "#e6ddd2"),
            "face": ("#2c2327", "#574846", "#77655e"),
            "muzzle": ("#4b3b3b", "#84706a", "#a18b81"),
            "ear": ("#5a3f42", "#a67c76", "#c29a90"),
            "white": ("#bdb6bf", "#eeeaea", "#ffffff"),
            "eye": ("#0c090c", "#1a1214", "#2c2022"),
            "hoof": ("#1b1619", "#332a2c", "#4a3e3e"),
        },
        rough,
    )
    middle, egg = np.array([0, 0.52, 0]), np.array([0.34, 0.235, 0.235])
    locks = tufts(middle, egg, 52, 4)
    size = 0.104 + 0.016 * np.sin(np.arange(52) * 2.4)
    # The head is turned to whoever looks.
    yaw = 0.62
    ahead, left = np.array([np.cos(yaw), 0, np.sin(yaw)]), np.array([np.sin(yaw), 0, -np.cos(yaw)])
    head = np.array([0.40, 0.70, 0.06])

    def at(x, y, z):
        return tuple(head + ahead * x + np.array([0, y, 0]) + left * z)

    top = [
        at(-0.05, 0.115, 0),
        at(0.015, 0.135, 0.05),
        at(0.015, 0.135, -0.05),
        at(0.06, 0.115, 0),
        at(-0.07, 0.07, 0.085),
        at(-0.07, 0.07, -0.085),
    ]
    neck = [(0.27, 0.60, 0.03), (0.33, 0.66, 0.05), (0.30, 0.55, 0.10), (0.32, 0.55, -0.04)]

    def wool(p):
        d = smin(ell(p, middle, egg * 1.02), many(p, locks, size, 0.035), 0.02)
        d = smin(d, many(p, neck, 0.10, 0.04), 0.04)
        d = smin(d, many(p, top, [0.075, 0.062, 0.062, 0.05, 0.062, 0.062], 0.03), 0.04)
        return smin(d, many(p, [(-0.36, 0.56, 0), (-0.41, 0.51, 0), (-0.42, 0.45, 0)], [0.07, 0.062, 0.05], 0.03), 0.03)

    def face(p):
        d = smin(ell(p, at(0, 0.02, 0), (0.108, 0.118, 0.108)), cap(p, at(0.05, -0.02, 0), at(0.135, -0.065, 0), 0.088, 0.066), 0.05)
        return d

    def ear(s):
        return lambda p: chain(
            p, [at(-0.035, 0.055, s * 0.09), at(-0.04, 0.045, s * 0.15), at(-0.035, 0.005, s * 0.205)], [0.026, 0.037, 0.016], 0.03
        )

    legs = [(0.20, 0.135), (0.20, -0.135), (-0.20, 0.135), (-0.20, -0.135)]

    def leg(x, z):
        return lambda p: chain(p, [(x, 0.46, z * 0.8), (x - 0.008, 0.20, z), (x, 0.055, z)], [0.044, 0.038, 0.035], 0.02)

    def all_(p):
        d = np.minimum(wool(p), face(p))
        for x, z in legs:
            d = np.minimum(d, leg(x, z)(p))
        return d

    lo, hi = np.array([-0.55, 0.1, -0.42]), np.array([0.62, 1.0, 0.46])
    m.soft(
        wool, lo, hi, 0.043, "wool", all_,
        # Under the belly it is darker, and above it has the last light of the day.
        lambda v, n: 0.24 * (v[:, 1] - 0.58) + 0.10 * n[:, 1],
        # Locks that are as round as they are would be a heap of balls: the light goes over them as over one soft coat.
        lambda v, n: unit(0.62 * n + 0.38 * unit((v - middle) / egg**2)),
    )  # fmt: skip
    h = head
    m.soft(face, h - 0.26, h + 0.26, 0.031, "face", all_, lambda v, n: 0.10 * n[:, 1])
    for s in (1, -1):
        m.soft(ear(s), h - 0.3, h + 0.3, 0.028, "face", all_)
        m.soft(lambda p, s=s: ell(p, at(0.193, -0.050, s * 0.020), (0.011, 0.007, 0.009)), h - 0.3, h + 0.3, 0.0085, "eye")
        # An eye: the white, the dark of it, and a light.
        m.soft(lambda p, s=s: sph(p, at(0.070, 0.046, s * 0.060), 0.032), h - 0.2, h + 0.3, 0.017, "white", None, lambda v, n: 0.1)
        m.soft(lambda p, s=s: sph(p, at(0.0815, 0.045, s * 0.064), 0.0265), h - 0.2, h + 0.3, 0.0155, "eye")
        m.soft(
            lambda p, s=s: sph(p, at(0.104, 0.056, s * 0.064 - 0.007), 0.0072), h - 0.2, h + 0.3, 0.0062, "white", None, lambda v, n: 1.0
        )
        # The lid over it: she looks calmly, and doesn't stare.
        m.soft(
            lambda p, s=s: np.maximum(
                sph(p, at(0.070, 0.047, s * 0.060), 0.0385), (head[1] + 0.056 - p[:, 1]) * 0.9 + 0.35 * ((p - head) @ ahead - 0.075)
            ),
            h - 0.2,
            h + 0.3,
            0.019,
            "face",
            None,
            lambda v, n: 0.05,
        )
    m.soft(
        lambda p: ell(p, at(0.150, -0.066, 0), (0.050, 0.050, 0.060)), h - 0.3, h + 0.3, 0.023, "muzzle", None, lambda v, n: 0.1 * n[:, 1]
    )
    for x, z in legs:
        m.soft(leg(x, z), (x - 0.1, 0.03, z - 0.1), (x + 0.1, 0.42, z + 0.1), 0.046, "face", all_)
        m.soft(
            lambda p, x=x, z=z: np.maximum(cap(p, (x, 0.02, z), (x + 0.008, 0.045, z), 0.046, 0.042), -p[:, 1]),
            (x - 0.1, -0.03, z - 0.1),
            (x + 0.1, 0.13, z + 0.1),
            0.036,
            "hoof",
        )
    return m.done()


def tree(rough: float = 1) -> dict:
    """A round crown in some big heaps of leaves, and a trunk with its branches and its roots."""
    m = Made({"leaf": ("#1f4a3a", "#4f8f3e", "#a3c552"), "bark": ("#3d2a2c", "#7a563f", "#a37a55")}, rough)
    heaps = [(0, 0.80, 0, 0.215), (-0.25, 0.63, 0.05, 0.19), (0.25, 0.64, -0.02, 0.19), (0.05, 0.60, 0.18, 0.18), (0.0, 0.62, -0.19, 0.18), (-0.14, 0.82, -0.05, 0.16), (0.16, 0.82, 0.06, 0.165), (-0.13, 0.61, 0.17, 0.15)]  # fmt: skip
    small = np.concatenate([tufts(h[:3], [h[3]] * 3, 15, i) for i, h in enumerate(heaps)])
    wide = np.concatenate([np.full(15, h[3] * 0.40) for h in heaps])
    big = np.array(heaps)

    def crown(p):
        return smin(many(p, big[:, :3], big[:, 3], 0.05), many(p, small, wide, 0.02), 0.02)

    def wood(p):
        d = chain(p, [(0, -0.02, 0), (0.012, 0.16, 0), (-0.01, 0.32, 0.01), (0.02, 0.55, 0)], [0.075, 0.055, 0.05, 0.04], 0.03)
        d = smin(d, chain(p, [(0, 0.28, 0), (-0.11, 0.42, 0.03), (-0.2, 0.55, 0.03)], [0.036, 0.03, 0.022], 0.03), 0.04)
        d = smin(d, chain(p, [(0, 0.31, 0), (0.12, 0.44, -0.01), (0.21, 0.56, 0)], [0.036, 0.03, 0.022], 0.03), 0.04)
        for a in (0.4, 1.7, 3.0, 4.2, 5.4):
            d = smin(d, cap(p, (0, 0.06, 0), (0.125 * np.cos(a), -0.005, 0.125 * np.sin(a)), 0.045, 0.02), 0.05)
        return np.maximum(d, -p[:, 1])

    def round_(v, n):
        i = np.argmin(np.linalg.norm(v[:, None] - big[None, :, :3], axis=2) - big[None, :, 3], axis=1)
        return unit(0.34 * n + 0.66 * unit(v - big[i, :3]))

    both = lambda p: np.minimum(crown(p), wood(p))
    m.soft(
        crown, (-0.55, 0.38, -0.5), (0.55, 1.12, 0.5), 0.046, "leaf", both, lambda v, n: 0.55 * (v[:, 1] - 0.72) + 0.12 * n[:, 1], round_
    )
    m.soft(wood, (-0.28, -0.04, -0.2), (0.28, 0.62, 0.2), 0.036, "bark", both, lambda v, n: 0.06 * np.sin(v[:, 1] * 60 + 9 * v[:, 0]))
    return m.done()


def ball() -> dict:
    """A ball for the beach, of six strips, each with its own edge."""
    m = Made(
        {"red": ("#a01722", "#d8232b", "#ee4a44"), "white": ("#b9b2c2", "#ece6dd", "#fbf7ee"), "blue": ("#123a8c", "#1f5fc9", "#3d86e6")}
    )
    tilt = 0.42
    R = np.array([[np.cos(tilt), -np.sin(tilt), 0], [np.sin(tilt), np.cos(tilt), 0], [0, 0, 1]])
    for s in range(6):
        v, f, A, B = [], [], 6, 17
        for j in range(B):
            e = 0.16 + (np.pi - 0.32) * j / (B - 1)
            for i in range(A):
                a = 2 * np.pi * (s + i / (A - 1)) / 6
                v.append((np.sin(e) * np.cos(a), np.cos(e), np.sin(e) * np.sin(a)))
        for j in range(B - 1):
            for i in range(A - 1):
                a = j * A + i
                f += [(a, a + 1, a + A), (a + 1, a + A + 1, a + A)]
        v = np.array(v) @ R.T
        m.add(v * 0.5, v, f, ("red", "white", "blue")[s % 3], 0.55 + 0.3 * v[:, 1])
    for up in (1, -1):
        N = 24
        v = [(0, up, 0)] + [
            (np.sin(0.175) * np.cos(a), up * np.cos(0.175), np.sin(0.175) * np.sin(a)) for a in np.linspace(0, 2 * np.pi, N + 1)
        ]
        v = np.array(v) @ R.T
        m.add(v * 0.504, v, [(0, i + 1, i + 2)[::up] for i in range(N)], "white", 0.75)
    return m.done()


def three() -> dict:
    """The number 3, a fat toy of painted wood: two arcs that meet in one short bar in the middle."""
    m = Made({"red": ("#8f2030", "#e04b38", "#f6775a"), "gold": ("#b8761f", "#f7c443", "#ffdf78")})
    N, R = 14, 0.135
    parts = []
    # From the end above to the middle, and from the middle to the end below.
    for (y, r), turn in (((0.745, 0.245), (155, -90)), ((0.215, 0.285), (90, -155))):
        arc = [(r * 0.98 * np.cos(a), y + r * np.sin(a)) for a in np.radians(np.linspace(*turn, 20))]
        bar = [(x, arc[-1 if turn[1] == -90 else 0][1]) for x in np.linspace(-0.02, -0.07, 3)]
        parts.append(arc + bar if turn[1] == -90 else bar[::-1] + arc)
    for p in map(np.array, parts):
        far = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        d = np.gradient(p, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        side = np.stack([d[:, 1], -d[:, 0]], 1)
        ends = [(np.sin(b), np.cos(b)) for b in np.radians([88, 66, 44, 22])]
        rings = [(0, -a, c) for a, c in ends] + [(i, 0.0, 1.0) for i in range(len(p))] + [(len(p) - 1, a, c) for a, c in reversed(ends)]
        v, n, s = [], [], []
        for i, along, thick in rings:
            t = np.linspace(0, 2 * np.pi, N, endpoint=False)
            o = np.c_[side[i][0] * np.cos(t), side[i][1] * np.cos(t), np.sin(t)] * thick + np.r_[d[i], 0] * along
            v.append(np.r_[p[i], 0] + o * R)
            n.append(o)
            s.append(far[i] / far[-1])
        # A strip in the middle of each arc, and the bar where they meet: three that one can count.
        above = p[0][1] > 0.6
        for i in range(len(rings) - 1):
            k = (s[i] + s[i + 1]) / 2
            x = (v[i][:, 0].mean() + v[i + 1][:, 0].mean()) / 2
            meets = x < 0.04 and ((k > 0.8) if above else (k < 0.2))
            gold = meets or abs(k - (0.42 if above else 0.58)) < 0.075
            f = [q for j in range(N) for q in ((j, j + N, (j + 1) % N), ((j + 1) % N, j + N, (j + 1) % N + N))]
            w, o = np.concatenate([v[i], v[i + 1]]), np.concatenate([n[i], n[i + 1]])
            m.add(w, o, f, "gold" if gold else "red", 0.58 + 0.22 * o[:, 1])
    return m.done()


if __name__ == "__main__":
    for make in (sheep, tree, ball, three):
        r = make()
        print(make.__name__, len(r["v"]), "points", len(r["f"]), "triangles")
