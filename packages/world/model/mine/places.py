"""The two floors of the mine: what was cut out of the stone, what stands there, and what gives light."""
import math

import numpy as np
import things as th
from shapes import A, Heap, dressed, turn
from stone import box, cells, fbm, noise, smin, way, well, ball

WARM, FIRE, COOL = (1, .56, .24), (1, .36, .09), (.42, .66, 1.)
ROUGH = [dressed((.30, .22, .165), 21), dressed((.20, .17, .19), 22), dressed((.36, .27, .19), 23)]


def ground(x, z, track=None):
    """How high the ground is: trodden earth, with worn slabs in it."""
    p = np.c_[x, 0 * x, z]
    a, b, w = cells(p + .12 * np.c_[noise(p, .7, 93), 0 * x, noise(p, .7, 94)], (.95, 1, .80), 15)
    slab = np.clip((b - a) / .15, 0, 1)
    return .040 * noise(p, 1.7, 91, 3) + .045 * (w - .5) * slab - .045 * (1 - slab) + .010 * fbm(p, .22, 95, 3)


def rubble(h, where, seed=0):
    rng = np.random.default_rng(seed)
    for x, z, r in where:
        for i in range(4):
            s = r * (1 if i == 0 else rng.uniform(.25, .55))
            a = rng.uniform(0, math.tau)
            d = 0 if i == 0 else r * rng.uniform(.9, 1.5)
            with h.at(x + math.cos(a) * d, s * .30, z + math.sin(a) * d, turn(*rng.uniform(0, 6, 3))):
                h.lump((s, s * .78, s * .9), ROUGH[int(rng.integers(3))], int(rng.integers(9999)))


class Air:
    """The floor of the wind: air comes down one shaft, and goes up the other."""
    lo, hi, cell = (-8.2, -.35, -19.2), (9.6, 13.0, 10.6), .055
    cold, hot, short, long, lift = (-3.0, -3.4), (-.2, -15.0), (-.2, -7.6), (3.4, -7.6), (6.9, 2.2)
    crew = (3.9, -13.4)
    triangles = 15000

    def room(self, p):
        d = smin(box(p, (0, 2.6, .8), (6.3, 4.6, 8.5), 1.7), ball(p, (0, 3.6, .6), (6.3, 4.9, 8.2)), .9)
        d = smin(d, well(p, *self.cold, 1.75, 4, 20), .45)
        d = smin(d, np.maximum(box(p, (self.lift[0] + .3, 1.5, self.lift[1]), (1.9, 2.2, 1.55), .25), -9), .2)
        d = np.minimum(d, well(p, *self.lift, 1.45, 1, 20))
        w = np.minimum(way(p, [(self.short[0], -6.6), (self.short[0], -13)], 2.56, 3.16), way(p, [(3.4, -6.6), (3.45, -9), (3.9, -13.2), (3.0, -15.6), (.3, -15.6)], 2.66, 3.2))
        w = smin(w, ball(p, (self.hot[0], 1.4, self.hot[1]), (3.1, 4.4, 3.0)), .5)
        w = smin(w, ball(p, (self.crew[0] + .5, 1.2, self.crew[1]), (2.3, 2.9, 2.2)), .5)
        w = smin(w, well(p, *self.hot, 1.35, 3, 20), .4)
        return np.minimum(d, w)

    def eyes(self):
        """From where anybody looks."""
        at = [(x, y, z) for x in (-5, -2.5, 0, 2.5, 4.8) for z in (-6.3, -3.5, -.5, 2.5, 5.5, 8.4) for y in (1.0, 2.4)]
        return at + [(x, 1.9, z) for x, z in ((-.2, -8.8), (-.2, -11), (3.5, -9.5), (3.9, -12), (1.6, -14.5), (6.6, 2.2))]

    def still(self, p):
        """Around the stones of an arch the wall is flat."""
        k = np.ones(len(p), 'f4')
        for x, z in (self.short, self.long):
            q = np.hypot(p[:, 0] - x, np.maximum(p[:, 1] - 1.85, 0)) 
            k = np.minimum(k, 1 - .88 * np.clip((2.15 - q) / .6, 0, 1) * np.clip((1.2 - np.abs(p[:, 2] - z)) / .5, 0, 1))
        for x, z, r in ((*self.cold, 1.95), (*self.hot, 1.5)):
            q = np.hypot(p[:, 0] - x, p[:, 2] - z)
            k = np.minimum(k, 1 - .75 * np.clip((r + .4 - q) / .5, 0, 1) * np.clip((p[:, 1] - 4) / 1.5, 0, 1))
        return k

    def floor(self, q):
        return ground(q[:, 0], q[:, 1]).astype('f4')

    track = [(6.9, 2.3), (5.4, 2.2), (4.1, .9), (3.45, -1.6), (3.4, -5), (3.4, -9), (3.65, -11.6), (3.9, -13)]

    def still_things(self, h):
        for (x, z), s in ((self.short, 1), (self.long, 4)):
            with h.at(x, 0, z + .02):
                th.arch(h, seed=s)
                if s == 1:
                    th.frame(h)
        with h.at(self.long[0], 0, self.long[1] - .05):
            th.frame(h)
        th.rails(h, self.track)
        with h.at(3.42, 0, -2.3, turn(y=.02)):
            th.cart(h)
        for x, z in (self.cold, self.hot):
            with h.at(x, 0, z):
                th.brazier(h, seed=int(x * 3) % 9)
        with h.at(self.cold[0], 7.05, self.cold[1]):
            th.collar(h, 1.72)
        with h.at(self.hot[0], 4.9, self.hot[1]):
            th.collar(h, 1.34, 5, 12)
        with h.at(self.lift[0] + .35, .02, self.lift[1], turn(y=math.pi / 2)):
            th.lift(h)
        with h.at(5.55, 0, self.lift[1], turn(y=math.pi / 2)):
            th.props_set(h, 3.0, 3.25, 9, lag=False)
        for z, s in ((-9.6, 1), (-11.9, 2)):
            with h.at(3.45 + (.18 if s == 2 else 0), 0, z, turn(y=.10 * (s - 1))):
                th.props_set(h, 2.35, 2.5, s)
        for (x, y, z), t, out in self.lanterns:
            if out is None:
                with h.at(x, y, z):
                    th.lantern(h, 1.3)
                h.pipe([(x, y + .37, z), (x, y + (.5 if x > 6 else 5), z)], .014, th.ROPE, 0, 5, twist=150)
            else:
                with h.at(x, y, z, turn(y=t)):
                    with h.at(0, .36, -out):
                        th.bracket(h, out)
                    th.lantern(h, 1.3)
        with h.at(-5.1, 0, 1.6, turn(y=.5)):
            th.crate(h, .72, 1)
        with h.at(-5.35, .74, 1.55, turn(y=.95)):
            th.crate(h, .50, 2)
        with h.at(-4.55, 0, 2.55, turn(y=-.2)):
            th.crate(h, .58, 3)
        with h.at(-5.25, 0, 3.4):
            th.barrel(h, 1)
        with h.at(-5.35, 0, -.2):
            th.barrel(h, 2)
        with h.at(-2.75, .0, -6.75, turn(x=-.20, z=-.05)):
            th.pick(h, 1.15)
        with h.at(-3.1, .0, -6.8, turn(x=-.22, z=.16)):
            th.pick(h, 1.1)
        with h.at(-4.3, 0, -5.7):
            th.coil(h, 2)
        with h.at(-5.0, 0, -2.1):
            th.kibble(h)
        with h.at(5.1, 0, -4.6, turn(y=.3)):
            th.crate(h, .66, 6)
        with h.at(5.25, 0, -6.1):
            th.barrel(h, 5)
        with h.at(-5.55, 0, -3.7, turn(y=math.pi / 2, x=.04)):
            th.ladder(h, 8.4)
        rubble(h, [(-5.6, -6.3, .42), (5.4, -7.0, .36), (1.62, -7.05, .2), (-5.7, .8, .30), (5.5, -2.0, .36), (-5.4, 5.6, .5), (4.8, 6.6, .55), (-2.2, -16.6, .4), (1.9, -16.9, .35), (5.5, -14.9, .45), (5.4, -12.3, .28)], 4)

    # Where the flame is, which way the arm turns, and how long it is. Without an arm it hangs on a rope.
    lanterns = [((1.60, 2.62, -6.85), 0, .62), ((5.55, 2.7, -3.3), -math.pi / 2, .55), ((-5.5, 2.75, 1.5), math.pi / 2, .55), ((1.5, 4.3, .6), 0, None), ((6.9, 2.35, 2.9), 0, None)]
    crew_lamps = [((4.95, 1.25, -12.6), 0, None), ((2.95, 2.1, -14.6), 0, None)]

    groups = ('cold', 'lamps', 'crew', 'fire', 'other', 'sky')

    def emitters(self, lamp, sky, which=groups):
        """Each light is white here, and gets its colour and its strength in the app."""
        e, w = {}, (1, 1, 1)
        if 'cold' in which:
            e['cold'] = sky(*self.cold, 12.6, 1.5, w, 60)
        if 'lamps' in which:
            e |= {f'l{i}': lamp(at, w, 200, .075) for i, (at, _, _) in enumerate(self.lanterns)}
        if 'crew' in which:
            e |= {f'c{i}': lamp(at, w, 200, .075) for i, (at, _, _) in enumerate(self.crew_lamps)}
        if 'fire' in which:
            e['fire'] = lamp((self.hot[0], 1.25, self.hot[1]), w, 30, .42)
        if 'other' in which:
            e['other'] = lamp((self.cold[0], 1.25, self.cold[1]), w, 30, .42)
        if 'sky' in which:
            # A little of everything, from everywhere: what the eye gets used to.
            e |= {f'a{i}': lamp(at, w, 1.2, .5) for i, at in enumerate(((0, 5.5, 2), (0, 5, -4), (3.4, 2.4, -13), (-1, 3.2, -15)))}
        return e

    looks = [((.4, 2.4, 9.0), (.35, 2.75, -6), 62), ((1.6, 2.2, 1.5), (1.5, 2.3, -8), 64), ((-2.0, 2.0, -1.0), (6, 1.9, 2.2), 64), ((3.4, 1.8, -6.2), (3.9, 1.5, -13), 62)]


def earth(p):
    """What one walks on: packed earth and slabs, and damp under the shaft."""
    q = np.c_[p[:, 0], 0 * p[:, 0], p[:, 2]]
    a, b, w = cells(q + .12 * np.c_[noise(q, .7, 93), 0 * q[:, 0], noise(q, .7, 94)], (.95, 1, .80), 15)
    slab = np.clip((b - a) / .15, 0, 1)[:, None]
    tone = A([.285, .250, .262]) * (1 - w[:, None]) + A([.400, .320, .262]) * w[:, None]
    dirt = A([.165, .118, .098])
    c = dirt * (1 - slab) + tone * slab
    return c * (1 + .22 * fbm(q, .5, 96, 4) + .10 * noise(q, .03, 97))[:, None]


class Song:
    """The floor of the canary: three passages, and in one of them hides what nobody sees or smells."""
    lo, hi, cell = (-8.4, -.35, -17.2), (8.4, 11.0, 9.4), .055
    doors, lift = ((-3.15, -6.2), (0., -6.6), (3.15, -6.2)), (-6.6, 3.0)
    table = (0., -.9)
    triangles = 12000

    def room(self, p):
        d = smin(box(p, (0, 2.2, .4), (5.9, 3.7, 7.2), 1.6), ball(p, (0, 2.9, .2), (6.0, 4.2, 7.3)), .9)
        d = smin(d, box(p, (self.lift[0] - .3, 1.5, self.lift[1]), (1.9, 2.2, 1.55), .25), .2)
        d = np.minimum(d, well(p, *self.lift, 1.45, 1, 20))
        for (x, z), bend in zip(self.doors, (-1.2, .5, 1.3)):
            d = np.minimum(d, way(p, [(x, z + 1), (x, z - 2.4), (x + bend, z - 5.5), (x + bend * 1.6, z - 9)], 2.26, 2.9))
        return d

    def eyes(self):
        at = [(x, y, z) for x in (-4.6, -2.3, 0, 2.3, 4.6) for z in (-5.0, -2.5, 0, 2.5, 5, 7) for y in (1.0, 2.4)]
        return at + [(x, 1.8, z) for x, z in ((-3.2, -7.6), (0, -8.2), (3.2, -7.6), (-6.3, 3))]

    def still(self, p):
        k = np.ones(len(p), 'f4')
        for x, z in self.doors:
            q = np.hypot(p[:, 0] - x, np.maximum(p[:, 1] - 1.65, 0))
            k = np.minimum(k, 1 - .88 * np.clip((1.95 - q) / .6, 0, 1) * np.clip((1.2 - np.abs(p[:, 2] - z)) / .5, 0, 1))
        return k

    floor = Air.floor

    def still_things(self, h):
        for i, (x, z) in enumerate(self.doors):
            with h.at(x, 0, z + .02):
                th.arch(h, 2.1, 1.65, seed=11 + i, thick=.38)
                th.frame(h, 2.1, 1.65)
            with h.at(x, 3.42, z + .42, turn(x=.10)):
                th.plaque(h, i + 1, 1.35)
            with h.at(x + (-.35, .1, .4)[i], 0, z - 3.3, turn(y=(.2, -.06, -.22)[i])):
                th.props_set(h, 2.0, 2.15, 20 + i)
        with h.at(self.table[0], 0, self.table[1]):
            th.plinth(h)
        with h.at(self.lift[0] - .35, .02, self.lift[1], turn(y=-math.pi / 2)):
            th.lift(h)
        with h.at(-5.25, 0, self.lift[1], turn(y=math.pi / 2)):
            th.props_set(h, 3.0, 3.25, 19, lag=False)
        for (x, y, z), t, out in self.lanterns:
            with h.at(x, y, z, turn(y=t)):
                th.lantern(h, 1.3)
                if out is not None:
                    with h.at(0, .36, -out):
                        th.bracket(h, out)
                else:
                    h.pipe([(0, .37, 0), (0, .5 if x < -6 else 5, 0)], .014, th.ROPE, 0, 5, twist=150)
        for x, z, k, s, t in ((4.9, 1.2, .72, 1, .4), (4.25, 2.1, .55, 2, -.2), (-4.9, -2.6, .66, 3, -.35)):
            with h.at(x, 0, z, turn(y=t)):
                th.crate(h, k, s)
        with h.at(4.95, .74, 1.15, turn(y=.9)):
            th.crate(h, .48, 4)
        for x, z, s in ((5.0, .1, 7), (-5.0, -3.6, 8), (5.0, -4.3, 9)):
            with h.at(x, 0, z):
                th.barrel(h, s)
        with h.at(4.7, 0, -3.1):
            th.kibble(h)
        with h.at(-4.3, 0, -1.9):
            th.coil(h, 5)
        for x, a in ((1.58, .07), (-1.60, -.09)):
            with h.at(x, 0, -5.55, turn(x=-.20, z=a)):
                th.pick(h, 1.1)
        rubble(h, [(-5.3, -5.4, .42), (5.2, -5.6, .4), (-5.2, .2, .32), (-3.9, -11.6, .35), (.6, -12.2, .3), (4.6, -11.8, .35)], 9)

    lanterns = [((-1.58, 2.55, -5.5), 0, .62), ((1.58, 2.55, -5.5), 0, .62), ((5.2, 2.6, -1.0), -math.pi / 2, .5), ((-5.2, 2.6, -1.2), math.pi / 2, .5), ((.0, 4.2, 1.9), 0, None), ((-6.6, 2.35, 3.7), 0, None)]
    inner = [((-3.6, 1.95, -9.7), 0, None), ((.1, 1.95, -10.0), 0, None), ((3.65, 1.95, -9.7), 0, None)]
    groups = ('lamps', 'left', 'middle', 'right', 'sky', 'cold')

    def emitters(self, lamp, sky, which=groups):
        e, w = {}, (1, 1, 1)
        if 'lamps' in which:
            e |= {f'l{i}': lamp(at, w, 200, .075) for i, (at, _, _) in enumerate(self.lanterns)}
        if 'cold' in which:
            e['cold'] = sky(*self.lift, 10.6, 1.3, w, 60)
        for k, (at, _, _) in zip(('left', 'middle', 'right'), self.inner):
            if k in which:
                e[k] = lamp(at, w, 200, .075)
        if 'sky' in which:
            e |= {f'a{i}': lamp(at, w, 1.2, .5) for i, at in enumerate(((0, 4.8, 2), (0, 4.5, -3)))}
        return e

    looks = [((.2, 2.3, 8.2), (0., 2.3, -5), 62), ((0, 2.1, 3.2), (0, 1.7, -7), 62), ((3, 2.0, 0), (-6, 1.7, 2.9), 64)]
