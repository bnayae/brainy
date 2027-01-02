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

#: The middle of the place, on the floor, and where the pick strikes, from there.
CREW = (3.9, 0, -13.2)
STRIKES = (-1.03, .66, .86)
PALE = dressed((.46, .36, .27), 31)


def face(h):
    """A shoulder of rock that they work on. Where the pick strikes it is pale and freshly broken."""
    rng = np.random.default_rng(6)
    x, _, z = STRIKES
    for dx, y, dz, r in ((-.44, .22, .04, .62), (-.30, .16, .56, .46), (-.44, .66, .22, .48), (-.50, .26, -.56, .58), (-.46, 1.04, -.16, .40), (-.20, .12, -.16, .34)):
        with h.at(x + dx, y, z + dz, turn(*rng.uniform(0, 6, 3))):
            h.lump((r, r * .86, r * .94), ROUGH[int(rng.integers(3))], int(rng.integers(999)))
    for dx, y, dz, r in ((-.17, .52, .02, .17), (-.13, .34, .18, .15), (-.20, .70, .14, .13)):
        with h.at(x + dx, y, z + dz, turn(*rng.uniform(0, 6, 3))):
            h.lump((r, r * .9, r), PALE, int(rng.integers(999)))
    # What came down lies in front of it.
    for i in range(13):
        a, d = rng.uniform(-.5, 1.9), rng.uniform(.05, .55)
        r = rng.uniform(.028, .085) * (1.25 - d)
        with h.at(x + .05 + math.sin(a) * d * .8, r * .45, z + .10 + math.cos(a) * d, turn(*rng.uniform(0, 6, 3))):
            h.lump((r, r * .75, r * .9), PALE if i % 3 else ore, int(rng.integers(999)))


def work(h):
    face(h)
    with h.at(.08, 0, -.80, turn(y=.06)):
        th.cart(h, seg=10)
    # The lantern by whose light they work, on a stump.
    with h.at(1.05, 0, .58, turn(y=.35)):
        h.turned([(.27, 0), (.235, .10), (.22, .50), (.225, .84), (.205, .865), (.0005, .87)], th.wood((.33, .19, .10), .6, 12), 0, 11)
    with h.at(1.05, 1.095, .58):
        th.lantern(h, 1.45)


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
