"""python move.py OUT : what moves in the mine: both halves of a door, the cage and its small parts, the feather, and the canary.

They are lit while one plays, so each of them gets its colours with the shade in its own corners (`paint`), and which way
every point of the fine shape looks (`way`).
"""
import math
import sys

import mitsuba as mi
import numpy as np

mi.set_variant('llvm_ad_rgb')
mi.set_log_level(mi.LogLevel.Error)
import calm  # noqa: E402
import things as th  # noqa: E402
from bake import Sheet, plain_ply, shape, unwrap  # noqa: E402
from shapes import A, TAU, Heap, turn  # noqa: E402

SIZE = 1024


def plain(c, lower=1.):
    """One colour, and darker where the quill is."""
    def paint(p, n, long):
        return np.tile(A([c], 'f4') * lower, (len(p), 1)), np.zeros(len(p), 'f4')
    return paint


def valve(h):
    """The small wheel on the bottle. It turns around x."""
    t = np.linspace(0, TAU, 25)[:-1]
    red = plain((.62, .10, .07))
    h.pipe(np.c_[0 * t, np.cos(t) * .034, np.sin(t) * .034], .0062, red, .3, 7, closed=True)
    for k in range(3):
        a = math.pi * k / 3
        h.pipe([(0, math.cos(a) * .034, math.sin(a) * .034), (0, -math.cos(a) * .034, -math.sin(a) * .034)], .0042, red, .3, 6)
    h.pipe([(-.014, 0, 0), (.012, 0, 0)], .009, th.GOLD, 1., 9)


def gate(h):
    """The round door of the cage. Its hinge is at x = 0, and it goes to +x."""
    R = .146
    t = np.linspace(0, TAU, 41)[:-1]
    h.pipe(np.c_[R + np.cos(t) * R, np.sin(t) * R, 0 * t], .0085, th.GOLD, 1., 7, closed=True)
    for k in range(-3, 4):
        x = k * R * .25
        y = math.sqrt(R * R - x * x)
        h.pipe([(R + x, -y, 0), (R + x, y, 0)], .0042, th.GOLD, 1., 5)


def feather(h):
    """Soft and pale, as long as a hand. Its quill points down."""
    n = 22
    long = .22
    for side in (-1, 1):
        for i in range(n):
            t = i / (n - 1)
            w = .030 * math.sin(math.pi * min(1, .10 + t * .93)) ** .75 * (1 if i % 5 else .82)
            y = -.06 + t * long * .80
            p = [(0, y, 0), (side * w * .55, y + .012, .004 + .010 * t), (side * w, y + .030, .010 * t - .004)]
            pale = plain((.93, .90, .86), .86 + .14 * t)
            h.pipe(p, np.array([.0036, .0040, .0008]), pale, 0, 5)
    h.pipe([(0, -.115, -.006), (0, -.05, 0), (0, .06, .006), (0, .125, 0)], np.array([.0030, .0030, .0022, .0006]), plain((.86, .78, .66)), 0, 6)


def pick(h):
    """As a hand swings it: its head is at 0, its handle goes to -x, and it strikes down."""
    with h.at(-.86, 0, 0, turn(z=-math.pi / 2)):
        th.pick(h)


def parts():
    return {
        'leaf-left': lambda h: th.leaf(h, 1.155, 2.96, 1, 1.85),
        'leaf-right': lambda h: th.leaf(h, 1.155, 2.96, -1, 1.85),
        'cage': th.cage, 'valve': valve, 'gate': gate, 'feather': feather, 'pick': pick,
    }


def bake(name, light, fine, far, apart):
    """`apart`: how far each part stands from the next one, so that none of them shades another."""
    v, n, f, uv = light['v'], light['n'], light['f'], light['uv']
    plain_ply(f'{OUT}/{name}-fine.ply', fine['v'], fine['f'], fine['n'], fine['c'])
    s = Sheet(v, n, f, uv, SIZE, OUT)
    one = mi.load_dict({'type': 'scene', 'm': shape(f'{OUT}/{name}-fine.ply')})
    ok = s.onto(one, far)
    paint = np.where(ok[:, None], s.paint, .3)
    lit = mi.load_dict({'type': 'scene', 'm': shape(f'{OUT}/{name}-fine.ply'), 'sky': {'type': 'constant', 'radiance': {'type': 'rgb', 'value': 1.}}})
    e = s.light(lit, paint, 24, 3)
    im, on = s.whole(paint)
    way, _ = s.whole(s.hn)
    open_, _ = s.whole(e / math.pi if e.mean() > 1.5 else e)
    open_ = calm.denoise(np.repeat(open_, 3, 2), im.clip(0, 1), way)[..., :1]
    print('  ', name, 'found', ok.mean().round(3), 'open', float(open_[on].mean()))
    np.savez(f'{OUT}/{name}-sheet.npz', im=im.astype('f2'), way=way.astype('f2'), open=open_.astype('f2'))


def main():
    lights, fines, names, at = [], [], [], 0.
    for name, make in parts().items():
        for fine, into in ((False, lights), (True, fines)):
            h = Heap(fine)
            make(h)
            into.append(h.done())
        names.append(name)
    step = 6.
    def joined(all_):
        k, out = 0, {x: [] for x in 'vnfcmt'}
        who = []
        for i, d in enumerate(all_):
            for x in 'ncm':
                out[x].append(d[x])
            out['v'].append(d['v'] + A([i * step, 0, 0]))
            out['f'].append(d['f'] + k)
            who.append(np.full(len(d['v']), i))
            k += len(d['v'])
        return {**{x: np.concatenate(out[x]) for x in 'vnfcm'}, 'who': np.concatenate(who)}
    light, fine = joined(lights), joined(fines)
    # What is small is seen from close, so it gets more of the picture.
    grown = light['v'] * np.where(light['who'] < 2, .42, np.where(light['who'] == 6, .5, 1.))[:, None]
    ix, f, uv = unwrap(grown, light['f'], SIZE, 4, light['n'])
    light = dict(v=light['v'][ix], n=light['n'][ix], m=light['m'][ix], who=light['who'][ix], f=f, uv=uv)
    bake('moving', light, fine, .02, step)
    light['v'] = light['v'] - np.c_[light['who'] * step, 0 * light['who'], 0 * light['who']]
    np.savez(f'{OUT}/moving.npz', names=names, **light)

    b, d = np.load(f'{OUT}/bird-light.npz'), np.load(f'{OUT}/bird-fine.npz')
    from stone import normals
    ix, f, uv = unwrap(b['v'], b['f'], SIZE, 4)
    v = b['v'][ix]
    n = normals(b['v'], b['f'])[ix]
    light = dict(v=v, n=n, f=f, uv=uv, tag=b['tag'][ix], gloss=b['gloss'][ix])
    bake('bird', light, dict(v=d['v'], f=d['f'], n=normals(d['v'], d['f']), c=d['c']), .006, 0)
    np.savez(f'{OUT}/bird.npz', **light)


if __name__ == '__main__':
    OUT = sys.argv[1]
    main()
