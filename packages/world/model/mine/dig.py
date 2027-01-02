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
from shapes import Heap, dressed, ore, turn
from stone import fbm, noise

#: The middle of the place, on the floor.
CREW = (3.9, 0, -13.2)
#: How high the upper boards are.
HIGH = 1.6
#: Where each of the four strikes the wall, from there, and where its lantern burns (place.ts). Two work below, and two above.
STRIKES = ((-1.22, .95, .50), (1.22, .95, .12), (-1.16, HIGH + .90, -.95), (1.20, HIGH + .90, -1.10))
LAMPS = ((-1.14, 1.13, -.50), (1.02, 1.13, -.50), (-1.14, HIGH + .98, -1.20), (1.10, HIGH + .84, -1.20))
PALE = dressed((.50, .36, .27), 31)
#: How much of `metal` says that the app paints it with the stone of the hall (moving.ts).
STONE = .05
A = np.asarray
BOARD = (.36, .21, .11)


def wall(h, side):
    """The rock at the side that they work on, in one piece: great broken faces with cracks between them. Where a pick strikes it
    there is a hollow, pale and fresh, and in it is the green that they look for."""
    rng = np.random.default_rng(50 + side)
    Z, Y = np.linspace(1.15, -2.0, 28), np.linspace(-.05, 4.1, 36)
    y, z = np.meshgrid(Y, Z, indexing='ij')
    # Every face leans its own way, and the nearest one is seen.
    at = np.c_[rng.uniform(Z.min(), Z.max(), 44), rng.uniform(0, 4.1, 44)]
    lean, out = rng.uniform(-.34, .34, (44, 2)), rng.uniform(-.10, .11, 44)
    d = np.hypot(z[..., None] - at[:, 0], (y[..., None] - at[:, 1]) * .8)
    i = d.argmin(-1)
    near = np.sort(d, -1)
    crack = np.clip(1 - (near[..., 1] - near[..., 0]) / .07, 0, 1)
    x = 1.47 + out[i] + lean[i, 0] * (z - at[i, 0]) + lean[i, 1] * (y - at[i, 1]) + .05 * crack
    # It bends away at the front, where one looks in, and under the roof.
    x += .9 * np.clip((z - .55) / .6, 0, 1)**2 + .55 * np.clip((y - 3.3) / .8, 0, 1)**2
    fresh = np.zeros_like(x)
    for sx, sy, sz in STRIKES[0 if side < 0 else 1::2]:
        r = np.hypot((z - sz) * 1.15, (y - sy))
        # It comes forward to the pick, and where the pick goes in there is a hollow.
        k = np.exp(-(r / .42)**2)
        x = x * (1 - k) + (abs(sx) + .02 + .35 * r + .03 * rng.normal(size=x.shape) * (r < .3)) * k
        fresh = np.maximum(fresh, np.clip(1.5 - r / .30, 0, 1))
    for lx, ly, lz in LAMPS[0 if side < 0 else 1::2]:
        x = np.maximum(x, (abs(lx) + .19) * (np.hypot(z - lz, y - ly) < .36))
    if h.fine:
        # The same wall, with more points for its paint.
        from scipy.ndimage import zoom
        y, z, x, fresh = (zoom(a, 5, order=1, grid_mode=False) for a in (y, z, x, fresh))

    def paint(p, n, long):
        f = np.clip(fresh.ravel() + .30 * fbm(p, .16, 81, 3), 0, 1)[:, None]
        layer = .5 + .5 * np.sin(p[:, 1] * 5.2 + 1.3 * fbm(p, .8, 82, 3) + p[:, 2] * .8)
        c = A([.36, .205, .155]) * (1 - layer[:, None]) + A([.44, .270, .190]) * layer[:, None]
        c = c * (1 - f) + A([.66, .47, .345]) * f
        v = (np.exp(-(noise(p, .21, 83, 3) / .16)**2) * np.clip(f[:, 0] * 2.2 - .2, 0, 1))[:, None]
        return c * (1 - .85 * v) + A([.06, .42, .31]) * .85 * v, .010 * fbm(p, .10, 84, 3)

    m, k = x.shape
    i = np.arange(m * k).reshape(m, k)
    a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    f = np.r_[np.c_[a, b, c], np.c_[a, c, d]]
    h.put(np.stack([side * x, y, z], -1).reshape(-1, 3), f if side < 0 else f[:, ::-1], paint, STONE, 0)


def rubble(h, at, side, seed):
    """What came down lies in front of the wall."""
    rng = np.random.default_rng(seed)
    x, y0, z = at
    y0 = HIGH if y0 > HIGH else 0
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
        rubble(h, at, -1 if i % 2 == 0 else 1, 6 + i)
    wall(h, -1)
    wall(h, 1)
    # Great stones that broke off stand at the foot of the wall.
    for x, y, z, r, seed in ((1.50, .20, .92, .46, 77), (1.72, .12, 1.36, .30, 78), (1.20, .10, .52, .20, 79), (1.34, .22, -1.62, .46, 80)):
        with h.at(x, y, z, turn(.3, .5 * seed, .1)):
            h.lump((r, r * .8, r * .9), PALE, seed, STONE)
    boards(h)
    with h.at(-.62, 0, -1.30, turn(y=1.45)):
        th.cart(h, seg=7)
    for i, (x, y, z) in enumerate(LAMPS):
        with h.at(x, y, z):
            th.lantern(h, 1.5)
    # Those below hang from the boards, and those above from a hook in the rock.
    for x, y, z in LAMPS[:2]:
        h.pipe([(x, y + .42, z), (x, HIGH - .18, z), (x, HIGH - .10, z - .06)], .008, th.IRON, .9, 5)
    for x, y, z in LAMPS[2:]:
        side = math.copysign(1, x)
        h.pipe([(x + side * .55, y + .52, z - .04), (x, y + .50, z), (x, y + .42, z)], .010, th.IRON, .9, 5)


if __name__ == '__main__':
    move.OUT = OUT = sys.argv[1]
    light, fine = (Heap(k) for k in (False, True))
    work(light)
    work(fine)
    light, fine = light.done(), fine.done()
    # The stone of the wall comes from the hall, so its own paint may be coarser, and all the rest is finer.
    ix, f, uv = unwrap(light['v'] * np.where(light['m'] == STONE, .6, 1.)[:, None], light['f'], move.SIZE, 4, light['n'])
    light = dict(v=light['v'][ix], n=light['n'][ix], m=light['m'][ix], f=f, uv=uv)
    print(len(f), 'triangles')
    move.bake('dig', light, fine, .03, 0)
    np.savez(f'{OUT}/dig.npz', **light)
