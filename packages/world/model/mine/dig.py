"""python dig.py OUT : where they dig: the broken face of the rock, what fell down from it, a cart that waits for it, and the
lantern that lights whoever works there. It is lit while one plays, like everything of move.py.

Written where it stands in the hall, from CREW on, so that nothing of it has to be moved in the app.
"""
import math
import sys

import move
import numpy as np
import things as th
from bake import unwrap
from places import ROUGH
from shapes import Heap, dressed, ore, turn

#: The middle of the place, on the floor.
CREW = (3.9, 0, -13.2)
#: How high the upper boards are.
HIGH = 1.6
#: Where each of the four crews strikes the rock, from there, and where its lantern burns. Two work below, and two above.
STRIKES = ((-1.25, .66, .62), (1.20, .70, .40), (-1.14, HIGH + .66, -.86), (1.20, HIGH + .66, -.86))
LAMPS = ((-1.14, 1.13, -.50), (1.02, 1.13, -.50), (-1.14, HIGH + .98, -1.20), (1.10, HIGH + .84, -1.20))
PALE = dressed((.46, .36, .27), 31)
BOARD = (.36, .21, .11)


def face(h, at, side, seed):
    """A shoulder of rock that they work on. Where the pick strikes it is pale and freshly broken. `side`: -1 to the left."""
    rng = np.random.default_rng(seed)
    x, y0, z = at
    y0 -= .66
    for dx, y, dz, r in ((.44, .22, .04, .56), (.34, .16, .42, .38), (.46, .66, .10, .46), (.50, .26, -.50, .52), (.48, .98, -.20, .38)):
        with h.at(x + dx * side, y0 + y, z + dz, turn(*rng.uniform(0, 6, 3))):
            h.lump((r, r * .86, r * .94), ROUGH[int(rng.integers(3))], int(rng.integers(999)))
    for dx, y, dz, r in ((.17, .52, .02, .17), (.13, .34, .18, .15), (.20, .70, .12, .13)):
        with h.at(x + dx * side, y0 + y, z + dz, turn(*rng.uniform(0, 6, 3))):
            h.lump((r, r * .9, r), PALE, int(rng.integers(999)))
    # What came down lies in front of it.
    for i in range(8):
        a, d = rng.uniform(-.4, 1.5), rng.uniform(.05, .42)
        r = rng.uniform(.028, .080) * (1.25 - d)
        with h.at(x - side * (.02 + math.sin(a) * d * .8), y0 + r * .45, z + .08 + math.cos(a) * d, turn(*rng.uniform(0, 6, 3))):
            h.lump((r, r * .75, r * .9), PALE if i % 3 else ore, int(rng.integers(999)))


def boards(h):
    """The upper boards, on posts that stand before and behind, and the ladder that leads up to them."""
    long, deep = 3.5, 1.16
    x0, z0 = .05, -1.16
    for i in range(5):
        with h.at(x0, HIGH - .03, z0 + (i - 2) * deep / 5):
            h.block((long + .1 * (i % 3), .06, deep / 5 - .012), th.wood(BOARD, .6, 40 + i), .01, warp=.004, seed=i)
    for z in (z0 - deep * .42, z0 + deep * .42):
        with h.at(x0, HIGH - .13, z):
            h.block((long, .14, .12), th.wood((.29, .165, .085), .6, 51), .014, warp=.004, seed=3)
        for i, x in enumerate((-1.52, .05, 1.62)):
            with h.at(x0 + x, (HIGH - .2) / 2, z):
                h.block((.13, HIGH - .2, .13), th.wood((.27, .15, .08), .6, 60 + i), .016, warp=.005, seed=i)
            if x and z > z0:
                # A short beam across the corner keeps it from leaning.
                with h.at(x0 + x * .80, HIGH - .36, z, turn(z=math.copysign(.78, x))):
                    h.block((.52, .07, .07), th.wood((.27, .15, .08), .6, 70 + i), .01, .0)
    with h.at(.05, 0, z0 + deep * .5 + .10, turn(x=-.10)):
        th.ladder(h, HIGH + .55)


def work(h):
    for i, at in enumerate(STRIKES):
        face(h, at, -1 if i % 2 == 0 else 1, 6 + i)
    boards(h)
    with h.at(-.62, 0, -1.30, turn(y=1.45)):
        th.cart(h, seg=7)
    for i, (x, y, z) in enumerate(LAMPS):
        with h.at(x, y, z):
            th.lantern(h, 1.5)
    # Those below hang from the boards, and those above on a post behind them.
    for x, y, z in LAMPS[:2]:
        h.pipe([(x, y + .42, z), (x, HIGH - .18, z), (x, HIGH - .10, z - .06)], .008, th.IRON, .9, 5)
    for i, (x, y, z) in enumerate(LAMPS[2:]):
        side = -1 if i == 0 else 1
        with h.at(x + side * .24, HIGH + .62, z - .1):
            h.block((.085, 1.24, .085), th.wood((.27, .15, .08), .6, 80 + i), .012, warp=.004, seed=i)
        h.pipe([(x + side * .24, y + .50, z - .06), (x, y + .50, z), (x, y + .42, z)], .010, th.IRON, .9, 5)


if __name__ == '__main__':
    move.OUT = OUT = sys.argv[1]
    light, fine = (Heap(k) for k in (False, True))
    work(light)
    work(fine)
    light, fine = light.done(), fine.done()
    ix, f, uv = unwrap(light['v'], light['f'], move.SIZE, 4, light['n'])
    light = dict(v=light['v'][ix], n=light['n'][ix], m=light['m'][ix], f=f, uv=uv)
    print(len(f), 'triangles')
    move.bake('dig', light, fine, .03, 0)
    np.savez(f'{OUT}/dig.npz', **light)
