"""The things of the mine, each of them made once: arches, doors, lanterns, rails and a cart, the lift, and the fire that
makes the wind. Each function builds on a `Heap`, with the middle of its foot at 0 and its front towards us (+z)."""
import math

import numpy as np
from shapes import TAU, A, brass, coal, dressed, glass, iron, ore, rope, turn, toward, wood

OLD, DARK, NEW = wood((.30, .165, .085), .55), wood((.20, .110, .060), .5, 2), wood((.44, .25, .12), .25, 4)
IRON, RUST, BLACK, BRASS, GOLD = iron(), iron((.11, .09, .09), .9), iron((.05, .048, .055), .25), brass(), brass((.80, .52, .20), .18)
STONE, ROPE = dressed(), rope()


def arch(h, wide=2.5, spring=1.85, deep=.62, seed=1, key=True, thick=.42):
    """Cut stones around an opening: two posts, and a round of wedges that hold each other."""
    rng = np.random.default_rng(seed)
    r = wide / 2
    for s in (-1, 1):
        y = -.06
        while y < spring - .12:
            hi = min(rng.uniform(.36, .52), spring - y)
            if spring - y - hi < .2:
                hi = spring - y
            w = thick * rng.uniform(.94, 1.24)
            with h.at(s * (r + w / 2 - .015), y + hi / 2, rng.uniform(-.03, .03), turn(0, rng.normal(0, .02), rng.normal(0, .008))):
                h.block((w, hi - .018, deep * rng.uniform(.94, 1.06)), dressed(seed=int(rng.integers(99))), .045, warp=.006, seed=int(rng.integers(99)))
            y += hi
    n = 11
    for i in range(n):
        a = math.pi * (i + .5) / n
        mid = key and i == n // 2
        t = thick * (1.34 if mid else rng.uniform(.92, 1.10))
        half = math.pi / n / 2
        inner, outer = r - (.05 if mid else 0), r + t

        def bulge(v, inner=inner, t=t, half=half):
            # The stone is a wedge: it is wider further out.
            y = v[:, 1] + t / 2
            v[:, 0] *= (inner + y) / (inner + t / 2)
            return v
        with h.at(math.cos(a) * (inner + t / 2), spring + math.sin(a) * (inner + t / 2), rng.uniform(-.02, .03) + (.05 if mid else 0), turn(z=a - math.pi / 2)):
            h.block((2 * (inner + t / 2) * math.tan(half) - .016, t, deep * (1.12 if mid else rng.uniform(.95, 1.06))), dressed(seed=int(rng.integers(99))), .045, bulge=bulge, seed=int(rng.integers(99)))


def frame(h, wide=2.5, spring=1.85, deep=.16):
    """The wood that the door closes against: two posts and a round head."""
    r = wide / 2 - .09
    for s in (-1, 1):
        with h.at(s * r, spring / 2):
            h.block((.17, spring, deep), DARK, .02, warp=.004, seed=3 + s)
    a = np.linspace(0, math.pi, 13)
    h.pipe(np.c_[np.cos(a) * r, spring + np.sin(a) * r, 0 * a], .088, DARK, seg=6)


def leaf(h, wide, high, side, spring):
    """Half of a door, hinged at x = 0 and going to `side`. Its head follows the round of the arch."""
    n = 5
    w = wide / n
    R = wide
    for i in range(n):
        x = (i + .5) * w
        high_ = lambda q: spring + np.sqrt(np.maximum(0, R * R - q * q)) * .93 - .10

        def bulge(v, x=x):
            # Its head is cut along the arch.
            v[:, 1] = np.where(v[:, 1] > 0, (v[:, 1] + high / 2) * high_(R - np.clip(x + side * v[:, 0], 0, R)) / high, v[:, 1] + high / 2)
            return v
        with h.at(side * x, 0):
            h.block((w - .012, high, .075), wood((.335, .165, .075), .35, 11 + i + (side > 0) * 7), .014, bulge=bulge, seed=i)
    for y in (.38, 1.18, 1.95):
        with h.at(side * wide * .47, y, .052):
            h.block((wide * .90, .105, .026), IRON, .008, .75)
        with h.at(side * .035, y, .045):
            h.turned([(.036, -.10), (.036, .10)], IRON, .75, 10)
        for i in range(n):
            with h.at(side * (i + .5) * w, y, .066, turn(x=math.pi / 2)):
                h.turned([(.030, 0), (.026, .012), (.012, .020), (.0005, .022)], BLACK, .8, 8, caps=False)
    with h.at(side * (wide - .13), 1.06, .06):
        h.pipe([(0, .12, .03), (0, .09, .075), (0, 0, .09), (0, -.09, .075), (0, -.12, .03)], .013, BRASS, .95, 6)


def lantern(h, s=1., hook=True):
    """A miner's lamp: bronze above and below, glass between bars. Its flame is at y = 0."""
    k = s
    base = [(.0005, -.155), (.088, -.155), (.094, -.147), (.094, -.118), (.082, -.108), (.082, -.085), (.066, -.078)]
    top = [(.066, .088), (.082, .094), (.088, .102), (.088, .118), (.070, .132), (.056, .172), (.058, .182), (.050, .190), (.030, .214), (.0005, .220)]
    for line in (base, top):
        h.turned([(a * k, b * k) for a, b in line], GOLD, 1., 16)
    for i in range(5):
        a = TAU * i / 5 + .3
        h.pipe([(math.cos(a) * .074 * k, -.088 * k, math.sin(a) * .074 * k), (math.cos(a) * .074 * k, .098 * k, math.sin(a) * .074 * k)], .0058 * k, GOLD, 1., 5)
    t = np.linspace(0, math.pi, 9)
    if hook:
        h.pipe(np.c_[np.cos(t) * .060 * k, .19 * k + np.sin(t) * .105 * k, 0 * t], .0055 * k, IRON, .9, 5)


def chimney_glass(h, s=1.):
    h.turned([(.058 * s, -.080 * s), (.064 * s, -.03 * s), (.064 * s, .05 * s), (.056 * s, .088 * s)], glass, 0, 14, caps=False)


def bracket(h, out=.55):
    """An iron arm on a wall: the wall is at z = 0, and the lantern hangs at `out`."""
    with h.at(0, .05, .012):
        h.block((.10, .42, .024), BLACK, .008, .8)
    h.pipe([(0, .18, .02), (0, .22, out * .5), (0, .19, out - .03), (0, .16, out)], .017, BLACK, .8, 6)
    t = np.linspace(0, 1, 8)
    h.pipe(np.c_[0 * t, -.10 + .29 * t**1.6, .02 + (out - .16) * t], .011, BLACK, .8, 5)


def chain(h, long, link=.072):
    for i in range(max(1, int(long / link))):
        t = np.linspace(0, TAU, 9)[:-1]
        p = np.c_[np.cos(t) * .019, np.sin(t) * .046, 0 * t]
        with h.at(0, -(i + .5) * link, 0, turn(y=(i % 2) * math.pi / 2)):
            h.pipe(p, .0068, BLACK, .85, 4, closed=True)


def props_set(h, wide, high, seed=0, lag=True):
    """Two posts and a beam over them, as they hold up the roof of a passage."""
    rng = np.random.default_rng(seed)
    for s in (-1, 1):
        lean = s * .045
        with h.at(s * wide / 2, 0, rng.normal(0, .03), turn(z=lean)):
            r = rng.uniform(.115, .135)
            h.turned([(r * 1.08, 0), (r * 1.02, high * .3), (r, high * .6), (r * .94, high)], wood((.29, .165, .09), .6, int(rng.integers(50))), 0, 10)
        with h.at(s * (wide / 2 - .26), high - .30, 0, turn(z=s * .80)):
            h.block((.10, .74, .11), DARK, .014, warp=.004, seed=seed + s)
    with h.at(0, high + .11, 0, turn(z=rng.normal(0, .008))):
        h.block((wide + .62, .25, .25), wood((.27, .15, .08), .6, int(rng.integers(50))), .03, warp=.012, seed=seed)
    if lag:
        for i in range(6):
            with h.at((i - 2.5) * (wide + .2) / 6, high + .262, rng.uniform(-.08, .08), turn(y=rng.normal(0, .03))):
                h.block(((wide + .2) / 6 - .03, .05, 1.15), wood((.33, .20, .11), .6, int(rng.integers(50))), .010, warp=.006, seed=seed + i)


def rails(h, line, gauge=.66, every=.62):
    """Two rails on sleepers, along a line on the ground (x, z)."""
    from shapes import smooth
    p = smooth(np.c_[A(line)[:, 0], np.zeros(len(line)), A(line)[:, 1]], False, .04)
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.c_[d[:, 2], 0 * d[:, 0], -d[:, 0]]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    rng = np.random.default_rng(5)
    for k, a in enumerate(np.arange(.25, s[-1], every)):
        i = np.searchsorted(s, a)
        with h.at(p[i, 0], .045, p[i, 2], turn(y=math.atan2(d[i, 0], d[i, 2]) + rng.normal(0, .03))):
            h.block((gauge + .46 + rng.uniform(-.05, .05), .11, .17), wood((.25, .145, .085), .7, k), .017, warp=.010, seed=k)
            for g in (-1, 1):
                with h.at(g * (gauge / 2 + .05), .06, 0):
                    h.block((.035, .03, .035), BLACK, .006, .7)
    step = 1 if h.fine else 9
    for g in (-1, 1):
        c = p + side * g * gauge / 2
        idx = np.unique(np.r_[np.arange(0, len(c), step), len(c) - 1])
        for (w, y, b) in ((.030, .122, .060), (.046, .168, .022)):
            _bar(h, c[idx], side[idx], w / 2, y, b / 2, RUST if b > .03 else iron((.30, .28, .29), .15), .5 if b > .03 else 1.)


def _bar(h, c, side, w, y, b, paint, metal):
    """A square bar that follows a line."""
    n = len(c)
    ring = [(-w, -b), (w, -b), (w, b), (-w, b)]
    V, F = [], []
    for k in range(4):
        (x0, y0), (x1, y1) = ring[k], ring[(k + 1) % 4]
        o = len(V) * 2 * n
        V.append(np.r_[c + side * x0 + (0, y + y0, 0), c + side * x1 + (0, y + y1, 0)])
        i = np.arange(n - 1)
        F += [np.c_[i, i + 1, n + i + 1] + o, np.c_[i, n + i + 1, n + i] + o]
    h.put(np.concatenate(V), np.concatenate(F), paint, metal, 2, swell=.4)


def wheel(h, r=.17, w=.06, seg=18):
    """It turns around x."""
    with h.at(0, 0, 0, turn(z=-math.pi / 2)):
        h.turned([(r * 1.16, -w / 2), (r * 1.16, -w / 2 + .016), (r, -w / 2 + .02), (r * .98, w / 2), (r * .80, w / 2), (r * .76, w / 4), (r * .32, w / 5), (r * .30, w * .7), (.0005, w * .72)], IRON, .8, seg, caps=True)


def cart(h, full=True, seed=3, seg=18):
    """It stands on rails that go along z."""
    L, top, W = 1.35, .62, .78
    for s in (-1, 1):
        # The sides lean out.
        with h.at(s * W * .44, .66, 0, turn(z=-s * .16)):
            for i in range(3):
                with h.at(0, (i - 1) * .205, 0):
                    h.block((.05, .198, L), wood((.27, .15, .08), .5, 20 + i + s), .012, warp=.003, seed=i)
            for z in (-.52, 0, .52):
                with h.at(s * .034, 0, z):
                    h.block((.022, .66, .075), IRON, .007, .8)
        with h.at(0, .66, s * L * .47, turn(x=s * .10)):
            for i in range(3):
                with h.at(0, (i - 1) * .205, 0):
                    h.block((W * (.78 + .09 * (i - 1) + .06), .198, .05), wood((.27, .15, .08), .5, 30 + i + s), .012, warp=.003, seed=i)
            for x in (-.26, .26):
                with h.at(x, 0, s * .034):
                    h.block((.075, .66, .022), IRON, .007, .8)
        with h.at(s * .25, .31, 0):
            h.block((.09, .12, L * 1.08), DARK, .014, .0)
        for z in (-.38, .38):
            with h.at(s * .33, .19 + .17, z):
                wheel(h, seg=seg)
    for z in (-.38, .38):
        h.pipe([(-.36, .36, z), (.36, .36, z)], .026, IRON, .8, 6)
    rim = [(-W * .5 - .02, .985, -L * .52), (W * .5 + .02, .985, -L * .52), (W * .5 + .02, .985, L * .52), (-W * .5 - .02, .985, L * .52)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        h.pipe([a, b], .022, IRON, .85, 6)
    if full:
        rng = np.random.default_rng(seed)
        for i in range(34 if h.fine else 18):
            u, v = rng.uniform(-1, 1, 2)
            r = rng.uniform(.09, .165)
            y = .90 + .24 * max(0, 1 - u * u) * max(0, 1 - v * v) - r * .3
            with h.at(u * W * .36, y, v * L * .40, turn(*rng.uniform(0, 6, 3))):
                h.lump((r, r * .8, r * .9), ore, seed + i)


def brazier(h, r=.52, seed=0):
    """An iron basket on a ring of stones, full of coal, under the shaft whose air has to rise."""
    rng = np.random.default_rng(seed)
    for i in range(13):
        a = TAU * i / 13
        with h.at(math.sin(a) * (r + .24), .13, math.cos(a) * (r + .24), turn(y=a + rng.normal(0, .05))):
            h.block((TAU * (r + .24) / 13 - .03, .30 + rng.uniform(-.04, .05), .30), dressed((.25, .22, .22), i + seed), .05, warp=.006, seed=i)
    for i in range(12):
        a = TAU * i / 12
        x, z = math.sin(a), math.cos(a)
        h.pipe([(x * r * .55, .17, z * r * .55), (x * r * .86, .30, z * r * .86), (x * r, .62, z * r), (x * r * 1.13, .84, z * r * 1.13)], .019, BLACK, .6, 5)
    for y, k in ((.34, .90), (.62, 1.0), (.84, 1.13)):
        t = np.linspace(0, TAU, 25)[:-1]
        h.pipe(np.c_[np.cos(t) * r * k, 0 * t + y, np.sin(t) * r * k], .021, BLACK, .6, 5, closed=True)
    for i in range(30 if h.fine else 15):
        a, q = rng.uniform(0, TAU), rng.uniform(0, 1) ** .5 * r * .82
        s = rng.uniform(.08, .13)
        with h.at(math.cos(a) * q, .58 + .20 * (1 - (q / r) ** 2) + rng.uniform(-.03, .03), math.sin(a) * q, turn(*rng.uniform(0, 6, 3))):
            h.lump((s, s * .8, s), coal, seed + 40 + i)


def collar(h, r, seed=0, n=14):
    """Where a shaft opens in the roof: a ring of heavy beams, held by iron."""
    for i in range(n):
        a = TAU * (i + .5) / n
        with h.at(math.sin(a) * (r + .10), 0, math.cos(a) * (r + .10), turn(y=a)):
            h.block((TAU * (r + .22) / n - .01, .46, .30), wood((.34, .185, .09), .4, seed + i), .017, warp=.006, seed=i)
    t = np.linspace(0, TAU, 49)[:-1]
    for y in (-.16, .16):
        h.pipe(np.c_[np.cos(t) * (r - .065), 0 * t + y, np.sin(t) * (r - .065)], .026, BRASS, 1., 6, closed=True)


def ladder(h, high, wide=.42, every=.30):
    for s in (-1, 1):
        with h.at(s * wide / 2, high / 2):
            h.block((.065, high, .085), wood((.36, .21, .11), .5, 60 + s), .014, warp=.006, seed=s + 5)
    for i in range(int(high / every)):
        y = (i + .6) * every
        h.pipe([(-wide / 2, y, 0), (wide / 2, y, 0)], .021, wood((.40, .24, .13), .3, i), 0, 6)


def kibble(h):
    """The bucket of a shaft."""
    h.turned([(.20, 0), (.235, .10), (.25, .26), (.235, .44), (.215, .50), (.195, .50), (.205, .10), (.0005, .09)], wood((.30, .17, .085), .5, 70), 0, 16, caps=True)
    t = np.linspace(0, TAU, 21)[:-1]
    for y, r in ((.07, .234), (.40, .247)):
        h.pipe(np.c_[np.cos(t) * r, 0 * t + y, np.sin(t) * r], .014, IRON, .85, 5, closed=True)
    u = np.linspace(0, math.pi, 9)
    h.pipe(np.c_[np.cos(u) * .235, .44 + np.sin(u) * .34, 0 * u], .013, IRON, .85, 5)


def crate(h, k=.66, seed=0):
    for ax in range(3):
        for s in (-1, 1):
            for i in range(4):
                at, size = [0, 0, 0], [0, 0, 0]
                a, b = [j for j in range(3) if j != ax]
                at[ax], size[ax] = s * k * .46, .03
                at[b], size[b] = (i - 1.5) * k * .225, k * .215
                size[a] = k * .92
                with h.at(at[0], at[1] + k / 2, at[2]):
                    h.block(size, wood((.42, .25, .13), .4, seed + i + ax * 5), .006, warp=.002, seed=i)
    for x in (-1, 1):
        for z in (-1, 1):
            with h.at(x * k * .485, k / 2, z * k * .485):
                h.block((.07, k * 1.01, .07), wood((.34, .19, .10), .4, seed + 30), .010)
            with h.at(0, k / 2 + x * k * .47, z * k * .485):
                h.block((k, .07, .05), wood((.34, .19, .10), .4, seed + 33), .010)


def barrel(h, seed=0):
    R, H = .30, .84
    n = 14
    if not h.fine:
        h.turned([(R + .014 + .065 * (1 - (y / (H / 2) - 1) ** 2), y) for y in (0, .2, .42, .64, H)], OLD, 0, 14, caps=False)
    for i in range(n if h.fine else 0):
        a = TAU * i / n

        def bulge(v, R=R, H=H):
            r = R + .065 * (1 - (v[:, 1] / (H / 2)) ** 2)
            v[:, 0] *= r / (R + .03)
            v[:, 2] += r
            return v
        with h.at(0, H / 2, 0, turn(y=a)):
            h.block((TAU * (R + .03) / n - .004, H, .03), wood((.36, .20, .10), .4, seed + i), .008, bulge=bulge, step=.03)
    with h.at(0, H - .05):
        h.turned([(.0005, 0), (R - .01, 0), (R - .01, .02), (.0005, .02)], wood((.40, .24, .13), .4, seed), 0, 14)
    t = np.linspace(0, TAU, 23)[:-1]
    for y in (.10, .27, .57, .74):
        r = R + .065 * (1 - ((y - H / 2) / (H / 2)) ** 2) + .018
        h.pipe(np.c_[np.cos(t) * r, 0 * t + y, np.sin(t) * r], .024, IRON, .8, 6, closed=True, flat=.35)


def pick(h, s=1.):
    """It lies along y, with its head up."""
    h.pipe([(0, 0, 0), (.004, .30 * s, 0), (-.004, .62 * s, 0), (0, .88 * s, 0)], A([.020, .017, .016, .021]), wood((.48, .30, .16), .25, 80), 0, 7)
    t = np.linspace(-1, 1, 11)
    h.pipe(np.c_[t * .34 * s, .86 * s - .085 * t**2 * s, 0 * t], .006 + .022 * (1 - np.abs(t) ** 1.4), iron((.20, .19, .20), .25), .95, 6, flat=.8)
    with h.at(0, .855 * s):
        h.block((.075, .07, .055), BLACK, .010, .8)


def coil(h, seed=0):
    """A rope that lies there."""
    rng = np.random.default_rng(seed)
    t = np.linspace(0, TAU * 4.6, 90 if not h.fine else 90)
    r = .25 + .025 * np.sin(t * .83) + .012 * np.sin(t * 2.3)
    h.pipe(np.c_[np.cos(t) * r, .024 + .030 * t / TAU, np.sin(t) * r], .022, ROPE, 0, 6, twist=130)


def lift(h, wide=2.3, deep=1.9, high=2.9):
    """The cage of the lift: an iron frame with a floor of planks, and a roof that hangs on a chain. Open towards -z."""
    for x in (-1, 1):
        for z in (-1, 1):
            with h.at(x * wide / 2, high / 2, z * deep / 2):
                h.block((.11, high, .11), IRON, .014, .8)
        for y in (.09, 1.02, high - .06):
            with h.at(x * wide / 2, y, 0):
                h.block((.075, .11, deep), BRASS if y == 1.02 else IRON, .016, .95)
        for i in range(9):
            h.pipe([(x * wide / 2, .12, (i - 4) * deep / 9.4), (x * wide / 2, 1.0, (i - 4) * deep / 9.4)], .013, IRON, .85, 5)
    for y in (.09, high - .06):
        for z in (-1, 1):
            with h.at(0, y, z * deep / 2):
                h.block((wide, .13, .09), IRON, .016, .8)
    for i in range(9):
        with h.at((i - 4) * wide / 9, .05, 0):
            h.block((wide / 9 - .012, .07, deep), wood((.34, .20, .11), .5, 90 + i), .012, warp=.003, seed=i)
    for i in range(9):
        h.pipe([((i - 4) * wide / 9.4, .12, deep / 2), ((i - 4) * wide / 9.4, 1.0, deep / 2)], .013, IRON, .85, 5)
    with h.at(0, 1.02, deep / 2):
        h.block((wide, .11, .075), BRASS, .016, .95)
    a, b = A((-wide / 2, high, 0)), A((wide / 2, high, 0))
    top = A((0, high + .85, 0))
    for z in (-deep / 2, deep / 2):
        for p in (a, b):
            h.pipe([p + (0, 0, z), top], .030, IRON, .85, 6)
    with h.at(0, high + .9):
        t = np.linspace(0, TAU, 17)[:-1]
        h.pipe(np.c_[np.cos(t) * .13, np.sin(t) * .13, 0 * t], .030, BRASS, 1., 7, closed=True)
    h.pipe([(0, high + .98, 0), (0, high + 9, 0)], .028, ROPE, 0, 6, twist=90)


def guides(h, wide=2.7, high=9.):
    """The beams that the lift slides along."""
    for s in (-1, 1):
        with h.at(s * wide / 2, high / 2):
            h.block((.16, high, .2), DARK, .02, warp=.01, seed=s + 3, step=.04)
        for i in range(int(high / 1.5)):
            with h.at(s * (wide / 2 + .12), i * 1.5 + 1.2, 0):
                h.block((.30, .17, .24), OLD, .02)


def plaque(h, dots, s=1.):
    """A bronze plate with one, two or three dots."""
    h.block((.46 * s, .34 * s, .035), GOLD, .012, 1.)
    for x in (-1, 1):
        for y in (-1, 1):
            with h.at(x * .19 * s, y * .13 * s, .018, turn(x=math.pi / 2)):
                h.turned([(.014, 0), (.012, .008), (.0005, .011)], BLACK, .9, 7, caps=False)
    for i in range(dots):
        with h.at((i - (dots - 1) / 2) * .115 * s, 0, .016, turn(x=math.pi / 2)):
            h.turned([(.040 * s, 0), (.040 * s, .010), (.030 * s, .020), (.0005, .024)], dressed((.85, .80, .70)), .2, 12, caps=False)


def plinth(h, wide=1.25, deep=.95, high=.86):
    """A table of stone."""
    with h.at(0, high - .09, 0):
        h.block((wide, .18, deep), dressed((.46, .33, .245), 5), .045, warp=.004)
    with h.at(0, (high - .18) / 2, 0):
        h.block((wide * .70, high - .18, deep * .68), dressed((.30, .27, .30), 8), .04)
    with h.at(0, .08, 0):
        h.block((wide * .84, .18, deep * .82), dressed((.33, .285, .28), 9), .04)


def cage(h):
    """The box in which a canary went down: bars, a round door in front, and a small bottle of oxygen on its roof. Without the
    door and the bottle's wheel, which move. Its floor is at y = 0."""
    W, H, D = .46, .42, .34
    with h.at(0, .018):
        h.block((W + .05, .036, D + .05), NEW, .012, step=.012)
    x, y, z = W / 2, H, D / 2
    for sx in (-1, 1):
        for sz in (-1, 1):
            h.pipe([(sx * x, .03, sz * z), (sx * x, y, sz * z)], .0135, GOLD, 1., 7)
            with h.at(sx * x, y, sz * z):
                h.turned([(.0005, -.020), (.015, -.012), (.020, 0), (.015, .012), (.0005, .020)], GOLD, 1., 9, caps=False)
    for yy in (.045, y):
        for sz in (-1, 1):
            h.pipe([(-x, yy, sz * z), (x, yy, sz * z)], .0115, GOLD, 1., 7)
        for sx in (-1, 1):
            h.pipe([(sx * x, yy, -z), (sx * x, yy, z)], .0115, GOLD, 1., 7)
    for i in range(1, 6):
        zz = -z + 2 * z * i / 6
        for sx in (-1, 1):
            h.pipe([(sx * x, .045, zz), (sx * x, y, zz)], .0042, GOLD, 1., 5)
        h.pipe([(-x, y, zz), (x, y, zz)], .0042, GOLD, 1., 5)
    for i in range(1, 9):
        h.pipe([(-x + 2 * x * i / 9, .045, -z), (-x + 2 * x * i / 9, y, -z)], .0042, GOLD, 1., 5)
    # The round opening in front, and what holds it.
    R, cy = .158, .222
    t = np.linspace(0, TAU, 41)[:-1]
    h.pipe(np.c_[np.cos(t) * R, cy + np.sin(t) * R, 0 * t + z], .0125, GOLD, 1., 7, closed=True)
    for a in (.25, .75, 1.25, 1.75):
        c, s = math.cos(a * math.pi), math.sin(a * math.pi)
        h.pipe([(c * R, cy + s * R, z), (math.copysign(x, c), .045 if s < 0 else y, z)], .0075, GOLD, 1., 6)
    for sx in (-1, 1):
        h.pipe([(sx * R, cy, z), (sx * x, cy, z)], .0075, GOLD, 1., 6)
    # Where she sits.
    h.pipe([(-x, .135, 0), (0, .132, 0), (x, .135, 0)], .0085, wood((.46, .29, .15), .2, 91), 0, 7)
    # The bottle lies on two cradles.
    steel = iron((.40, .47, .52), .04)
    with h.at(0, y + .105, 0, turn(z=math.pi / 2)):
        h.turned([(.0005, -.205), (.030, -.202), (.050, -.185), (.060, -.160), (.060, .120), (.054, .145), (.036, .172), (.022, .184), (.022, .205), (.0005, .206)], steel, 1., 18)
    for s in (-1, 1):
        with h.at(s * .115, y + .030, 0):
            h.block((.028, .066, .13), GOLD, .008, 1.)
        t2 = np.linspace(-.15 * math.pi, 1.15 * math.pi, 13)
        h.pipe(np.c_[0 * t2 + s * .115, y + .105 + np.sin(t2) * .064, np.cos(t2) * .064], .0062, GOLD, 1., 6)
    h.pipe([(-.205, y + .105, 0), (-.245, y + .105, 0), (-.262, y + .080, .01), (-.262, y + .01, .02), (-.252, y - .05, .03), (-.222, y - .075, .03)], .0062, brass((.62, .30, .16), .15), 1., 6)
    u = np.linspace(0, math.pi, 13)
    h.pipe(np.c_[np.cos(u) * .15, y + .01 + np.sin(u) * .235, 0 * u], .0095, GOLD, 1., 7)
