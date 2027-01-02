"""python mouth.py OUT TO [mouth|stones] : the opening behind the furnace of Hephaestus that leads down into the mine, and what tells where
metal comes from: a piece of malachite, one of cassiterite, and an old jug of copper that turned green.

The opening is lit by one lantern of its own, which is baked apart from the rest (`lamp`), so that it can go on and off.
Its middle is on the ground under the arch, and one comes to it from +z.
"""
import math
import sys

import mitsuba as mi
import move
import numpy as np
import pack
import things as th
from bake import Sheet, plain_ply, shape, unwrap
import calm
from shapes import A, TAU, Heap, dressed, ore, smooth, turn, wood
from stone import cells, fbm, noise

SIZE = 2048
#: Where its lantern burns.
LAMP = (-.60, 2.06, -.95)
#: How far down the way one sees.
DEEP = 4.3


def malachite(p, n, long):
    """Green in bands, as where it grew layer over layer. The green is the copper in it."""
    near = np.min([np.linalg.norm(p - A(q) * .17, axis=1) for q in ((.55, .35, .5), (-.6, .25, .45), (0., .7, -.2), (.1, .1, -.9))], axis=0)
    b = ((near / .17 + .09 * fbm(p, .10, 15, 3)) * 6.) % 1.
    edge = np.clip(b / .16, 0, 1) * np.clip((1 - b) / .42, 0, 1)
    deep, mid, pale = A([.005, .070, .050]), A([.016, .185, .120]), A([.070, .370, .240])
    k = np.clip((b - .42) / .40, 0, 1)[:, None]
    c = deep * (1 - edge[:, None]) + (mid * (1 - k) + pale * k) * edge[:, None]
    return c * (1 + .10 * noise(p, .05, 17))[:, None], .0008 * edge


def patina(p, n, long):
    """Copper that stood in the rain for many years: green, and red where hands and cloth keep it bare."""
    red, green, pale = A([.58, .185, .105]), A([.085, .345, .245]), A([.24, .52, .41])
    y = p[:, 1]
    bare = np.clip(.5 + 1.9 * fbm(p, .09, 81, 4) + 1.2 * np.clip((y - .20) / .06, 0, 1) - .9 * np.clip((.13 - y) / .13, 0, 1), 0, 1)
    # Where the green ends it has a dark edge of its own, as from a pen, and in it stand darker and lighter spots.
    edge = np.exp(-((bare - .52) / .030)**2)[:, None]
    bare = np.clip((bare - .50) / .05, 0, 1)[:, None]
    k = np.clip(.45 + 1.5 * fbm(p, .045, 82, 4), 0, 1)[:, None]
    spot = np.clip((.20 - cells(p, .016, 84)[0]) / .07, 0, 1)[:, None] * (cells(p, .016, 84)[2] > .55)[:, None]
    drip = np.clip(1.6 * noise(p * (1, .12, 1), .012, 85), 0, 1)[:, None]
    g = (green * (1 - k) + pale * k) * (1 - .45 * drip) * (1 - .55 * spot)
    r = red * (1 + .35 * fbm(p * (1, 2.5, 1), .03, 86, 3))[:, None]
    return (g * (1 - bare) + r * bare) * (1 - .78 * edge), .0008 * cells(p, .03, 83)[0] + .0010 * (1 - bare[:, 0])


def tinstone(p, n, long):
    """Brown, nearly black, and it shines."""
    k = np.clip(.5 + .8 * fbm(p, .08, 91, 3), 0, 1)[:, None]
    return A([.060, .030, .022]) * (1 - k) + A([.190, .090, .045]) * k, .0005 * noise(p, .02, 92)


def nodule(h, r=.17, seed=1):
    """Round upon round: it grew out of several middles."""
    m = 280 if h.fine else 22
    u, w = np.meshgrid(np.linspace(0, math.pi, m), np.linspace(0, TAU, 2 * m - 1), indexing='ij')
    d = np.stack([np.sin(u) * np.cos(w), np.cos(u), np.sin(u) * np.sin(w)], -1).reshape(-1, 3)
    i = np.arange(12)
    mids = np.c_[np.sin(i * 2.4 + seed), np.cos(i * 1.7 + seed * 2), np.sin(i * 3.1 + 1 + seed)]
    mids /= np.linalg.norm(mids, axis=1)[:, None]
    far = np.arccos(np.clip(d @ mids.T, -1, 1)) / .74
    k = np.sqrt(np.maximum(0, 1 - far ** 2)).max(1)
    v = d * (.72 + .28 * k)[:, None] * r
    v[:, 0] *= 1.2
    v[:, 1] = np.maximum(v[:, 1] * .82, -.42 * r)
    a = (np.arange(m - 1)[:, None] * (2 * m - 1) + np.arange(2 * m - 2)).ravel()
    f = np.r_[np.c_[a, a + 1, a + 2 * m - 1], np.c_[a + 1, a + 2 * m, a + 2 * m - 1]]
    h.put(v, f, malachite, .12)


def crystals(h):
    """Short ones with pointed ends, grown together."""
    for i, (x, y, z, s, a, b) in enumerate((
            (0, .05, 0, .100, .2, .1), (.10, .035, .03, .072, .7, 1.1), (-.095, .035, .035, .078, -.6, .5),
            (.02, .030, .095, .066, .3, 2.0), (-.03, .125, -.015, .062, .5, 2.6), (.065, .095, -.05, .055, -.4, .9), (-.06, .03, -.08, .07, 1.1, .2))):
        with h.at(x, y, z, turn(a, b, a * .7)):
            k, t = s * .62, s
            ring = [(k, k), (-k, k), (-k, -k), (k, -k)]
            v = [(p, -t * .45, q) for p, q in ring] + [(p, t * .45, q) for p, q in ring] + [(0, -t * 1.05, 0), (0, t * 1.05, 0)]
            f = []
            for j in range(4):
                n = (j + 1) % 4
                f += [(j, j + 4, n), (n, j + 4, n + 4), (j + 4, 9, n + 4), (n, 8, j)]
            v, f = A(v, float), A(f)
            if h.fine:
                for _ in range(4):
                    mid = [(v[f[:, e]] + v[f[:, (e + 1) % 3]]) / 2 for e in range(3)]
                    k0 = len(v)
                    m = len(f)
                    v = np.r_[v, mid[0], mid[1], mid[2]]
                    p, q, r = (k0 + np.arange(m) + m * e for e in range(3))
                    f = np.r_[np.c_[f[:, 0], p, r], np.c_[p, f[:, 1], q], np.c_[r, q, f[:, 2]], np.c_[p, q, r]]
            h.put(v, f, tinstone, .42, smooth=False)


def jug(h):
    line = [(.0005, 0), (.060, 0), (.066, .008), (.088, .045), (.100, .085), (.096, .125), (.072, .165), (.052, .195), (.050, .225), (.062, .250), (.070, .256), (.066, .262), (.056, .250), (.044, .225), (.0005, .200)]
    h.turned(smooth(A(line), False, .016 if not h.fine else .003), patina, .30, 34, caps=False, step=.003, round=200)
    h.pipe(smooth(A([(.060, .240, 0), (.105, .235, 0), (.128, .190, 0), (.118, .130, 0), (.092, .105, 0)], float), False, .012), .0095, patina, .30, 9)


def inside(h):
    """The way into the rock, and where it ends."""
    k, m = (120, 90) if h.fine else (17, 9)
    a, b = np.meshgrid(np.linspace(0, 1, k), np.linspace(0, 1, m), indexing='ij')
    r, spring = 1.36, 1.85
    long = 2 * spring + math.pi * r
    s = a * long
    left, right = s < spring, s > long - spring
    t = (s - spring) / r
    x = np.where(left, r, np.where(right, -r, r * np.cos(t)))
    y = np.where(left, s, np.where(right, long - s, spring + r * np.sin(t)))
    z = -.22 - b * (DEEP - .2)
    nx, ny = np.where(left, 1., np.where(right, -1., np.cos(t))), np.where(left | right, 0., np.sin(t))
    p = np.stack([x, y, z], -1).reshape(-1, 3)
    out = (.20 * fbm(p, .85, 41, 4) + .10 + .14 * np.clip(.5 - cells(p, .62, 42)[0], 0, 1)) * np.clip((-.2 - p[:, 2]) / .35, 0, 1)
    p = p + np.c_[nx.ravel() * out, ny.ravel() * out, 0 * out]
    p[:, 1] = np.where(a.ravel() < .001, -.05, np.where(a.ravel() > .999, -.05, p[:, 1]))
    i = (np.arange(k - 1)[:, None] * m + np.arange(m - 1)).ravel()
    f = np.r_[np.c_[i, i + 1, i + m], np.c_[i + 1, i + m + 1, i + m]]
    rock = dressed((.27, .19, .19), 22)
    h.put(p, f, rock)
    # The end of it, and the floor.
    for size, at, seed in (((3.4, 3.7, .2), (0, 1.75, -DEEP - .02), 5), ((3.2, .10, DEEP), (0, -.045, -DEEP / 2 - .1), 7)):
        with h.at(*at):
            h.block(size, rock if seed == 5 else dressed((.26, .19, .17), 9), .02, step=.05, warp=.03 if seed == 5 else .008, seed=seed)


def mouth(h):
    th.arch(h, seed=4)
    with h.at(0, 0, -.16):
        th.frame(h)
    inside(h)
    th.rails(h, [(0, -1.42), (0, -.4), (0, .8), (0, 2.1)])
    with h.at(0, .03, -2.45, turn(y=math.pi)):
        th.lift(h, 1.9, 1.75, 2.42)
    with h.at(*LAMP):
        th.lantern(h, 1.35)
    h.pipe([(LAMP[0], LAMP[1] + .36, LAMP[2]), (LAMP[0], 2.95, LAMP[2])], .010, th.IRON, .9, 5)
    with h.at(1.98, 0, 1.55, turn(y=-.42)):
        th.cart(h, seg=8)
        rng = np.random.default_rng(12)
        for i in range(8):
            r = rng.uniform(.085, .135)
            with h.at(rng.uniform(-.24, .24), 1.10 - r * .1, rng.uniform(-.38, .42), turn(*rng.uniform(0, 6, 3))):
                h.lump((r * 1.15, r * .8, r), malachite, int(rng.integers(999)), .12)


#: What shares a picture: how large that is, and of each thing how much more of the picture it gets than its size, and how
#: thick its ink is and the bright stroke beside it, in metres, and how sharply it bends where it has ink.
SHEETS = {
    'mouth': (1536, 50, (('mouth', mouth, 1., (.010, .026)),)),
    'stones': (1024, 48, (('malachite', nodule, 1., (.0042, .009, 48)), ('tinstone', crystals, .9, (.0034, .008)), ('jug', jug, .95, (.0030, .007, 60)))),
}
#: How far apart they stand while they are baked.
STEP = 9.


def joined(things, fine):
    out, k = {x: [] for x in ('v', 'n', 'f', 'c', 'm', 'who')}, 0
    for i, (_, make, *_) in enumerate(things):
        h = Heap(fine)
        make(h)
        d = h.done()
        d['v'] = d['v'] + A([i * STEP, 0, 0])
        d['f'], d['who'] = d['f'] + k, np.full(len(d['v']), i)
        k += len(d['v'])
        for x in out:
            out[x].append(d[x])
    return {x: np.concatenate(q) for x, q in out.items()}


def bake(OUT, TO, sheet):
    size, quality, things = SHEETS[sheet]
    light, fine = joined(things, False), joined(things, True)
    grown = (light['v'] - A([STEP, 0, 0]) * light['who'][:, None]) * A([g for _, _, g, _ in things])[light['who']][:, None]
    ix, f, uv = unwrap(grown, light['f'], SIZE, 5, light['n'])
    light = dict(f=f, uv=uv, **{k: light[k][ix] for k in ('v', 'n', 'm', 'who')})
    one = [light['who'] == i for i in range(len(things))]
    only = [(np.cumsum(on) - 1)[f[on[f].all(1)]] for on in one]
    for (name, *_), g in zip(things, only):
        print('  ', name, len(g), 'triangles')
    path = f'{OUT}/{sheet}-fine.ply'
    plain_ply(path, fine['v'], fine['f'], fine['n'], fine['c'])
    s = Sheet(light['v'], light['n'], f, uv, SIZE, OUT)
    ok = s.onto(mi.load_dict({'type': 'scene', 'm': shape(path)}), .03 if sheet == 'mouth' else .008)
    paint = np.where(ok[:, None], s.paint, .3)
    im, on = s.whole(paint)
    way, _ = s.whole(s.hn)

    def lit(kind, spp, deep):
        e, _ = s.whole(s.light(mi.load_dict({'type': 'scene', 'm': shape(path), 'light': kind}), paint, spp, deep))
        return calm.denoise(np.repeat(e, 3, 2), im.clip(0, 1), way)[..., 0]
    open_ = lit({'type': 'constant', 'radiance': {'type': 'rgb', 'value': 1.}}, 32, 3)
    print('   found', ok.mean().round(3), 'open', float(open_[on].mean()))
    im = im.astype('f4') * (.22 + .78 * np.clip(open_ / np.quantile(open_[on], .97), 0, 1))[..., None]
    for mine, g, (*_, pen) in zip(one, only, things):
        im = pack.inked(im, light['v'][mine], g, uv[mine], *pen)
    pack.TO = TO
    pack.picture(np.clip(im, 0, 1) ** (1 / 2.2), sheet, size, quality, '4:4:4')
    if sheet == 'mouth':
        lamp = lit({'type': 'sphere', 'center': list(LAMP), 'radius': .11, 'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': 800.}}}, 48, 5)
        print('   lamp', [float(np.quantile(lamp[on], q)) for q in (.1, .5, .9, .99)])
        pack.picture(np.repeat(pack.squeezed(lamp)[..., None], 3, 2), 'mouth-lamp', 512, 50)
    light['v'] = light['v'] - A([STEP, 0, 0]) * light['who'][:, None]
    parts = []
    for mine, g, (name, *_) in zip(one, only, things):
        parts += pack.part(name, light['v'][mine], light['n'][mine], g, uv[mine], light['m'][mine])
    pack.write(f'{TO}/{sheet}.bin', dict(gates=[], start=[0, 0, 0], walk=dict(boxes=[], solids=[])), parts)


if __name__ == '__main__':
    for one in sys.argv[3:] or SHEETS:
        bake(*sys.argv[1:3], one)
