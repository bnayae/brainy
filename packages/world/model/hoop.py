"""Paints the lines of the basketball board into the maps of the near street: a frame, and the square above the rim.

python hoop.py        once after pack.py near, for both looks. It needs work/street.npz, to know where on the map the board is.
"""
import os
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get("STREET_WORK", HERE + "/work"); OUT = HERE + "/../assets/"; D = np.load(WORK + "/street.npz")
V, L, T, U = (D["map_near_" + c] for c in "vltu"); P = V[L[T]]; n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); a = np.linalg.norm(n, axis=1)
i = next(i for i in range(len(T)) if .9 < a[i] / 2 < 1.05 and n[i, 1] / a[i] < -.99 and P[i, :, 2].min() > 3 and P[i, :, 2].max() < 4.4)
x0, z0 = P[:, :, 0][i].min(), P[:, :, 2][i].min()        # the board is 1.8 x 1.1 metres
A = np.linalg.solve(np.c_[P[i][:, 0] - x0, P[i][:, 2] - z0, np.ones(3)], U[T[i]]); S = 4
LINES = [((.045, .045, 1.755, 1.055), .055), ((.60, .16, 1.20, .62), .05)]
for look, q, ink in (("city", 80, ("#d8451f", "#1c1d24")), ("sketch", 72, ("#111111", "#111111"))):
    path = f"{OUT}{look}-near.webp"; im = Image.open(path).convert("RGB"); W, H = im.size
    at = lambda x, z: tuple((np.array([x, z, 1]) @ A * [1, -1] + [0, 1]) * [W, H])
    c = np.array([at(x, z) for x in (0, 1.8) for z in (0, 1.1)]); lo, hi = np.floor(c.min(0)).astype(int), np.ceil(c.max(0)).astype(int); board = im.crop((*lo, *hi)); big = board.resize((board.width * S, board.height * S), Image.BICUBIC); d = ImageDraw.Draw(big)
    for ((x, z, x2, z2), w), col in zip(LINES, ink):
        for r in ((x - w / 2, z - w / 2, x2 + w / 2, z + w / 2), (x - w / 2, z2 - w / 2, x2 + w / 2, z2 + w / 2), (x - w / 2, z, x + w / 2, z2), (x2 - w / 2, z, x2 + w / 2, z2)):
            p = np.array([at(r[0], r[1]), at(r[2], r[3])]); p = (p - lo) * S; d.rectangle([*p.min(0), *p.max(0)], fill=col)
    im.paste(big.resize(board.size, Image.BOX), tuple(int(k) for k in lo)); im.save(path, quality=q, method=6); print(look, os.path.getsize(path) // 1024, "KB")
