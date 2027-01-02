"""python3 cedar.py OUT : the wood of a canoe that is carved from one trunk, painted here. Its grain goes along the picture,
and an adze left one small hollow beside the other. It repeats in both directions."""
import sys
from pathlib import Path

import numpy as np
import scipy.ndimage as nd
from PIL import Image

W, H = 1024, 512
yy, xx = np.mgrid[0:H, 0:W].astype(float)


def noise(sx, sy, k):
    z = nd.gaussian_filter(np.random.default_rng(k).normal(size=(H, W)), (sy, sx), mode="wrap")
    return z / z.std()


def hollows(k):
    """Where each point is in the hollow that is nearest to it: how deep, and how far its edge is."""
    r = np.random.default_rng(k)
    far, second = np.full((H, W), 9.0), np.full((H, W), 9.0)
    for row in range(8):
        for i in range(12):
            x = (i + 0.5 * (row % 2) + r.uniform(-0.16, 0.16)) * W / 12
            y = (row + 0.5 + r.uniform(-0.16, 0.16)) * H / 8
            dx, dy = (xx - x + W / 2) % W - W / 2, (yy - y + H / 2) % H - H / 2
            d = np.hypot(dx / 62, dy / 41)
            second = np.where(d < far, far, np.minimum(second, d))
            far = np.minimum(far, d)
    return far, second - far


far, edge = hollows(5)
c = np.ones((H, W, 1)) * np.array([196, 120, 74.0])
grain = noise(90, 2.2, 1) + 0.6 * noise(46, 1.1, 2)
step = np.where(grain > 0.9, 14.0, np.where(grain < -1, -18.0, 0))
c = c + nd.gaussian_filter(step, 0.7, mode="wrap")[..., None] * np.array([1, 0.9, 0.72])
c = c + (noise(120, 34, 3) * 7)[..., None]
# The light comes from above: the lower half of each hollow is lit, and the upper one lies in its shade.
depth = -np.clip(1 - far, 0, 1)
gy = np.gradient(nd.gaussian_filter(depth, 2, mode="wrap"), axis=0)
c = c - (np.clip(gy * 1500, -24, 30))[..., None] * np.array([0.9, 1, 0.9])
c = c * (1 - 0.34 * np.clip(1 - edge / 0.09, 0, 1)[..., None] * np.clip(0.6 + 0.5 * noise(30, 20, 8), 0, 1)[..., None])
line = np.clip(-noise(160, 1.5, 9) - 2.1, 0, 1)
c = c * (1 - 0.5 * line[..., None])
file = Path(sys.argv[1]) / "cedar.avif"
Image.fromarray(c.clip(0, 255).astype("uint8")).save(file, quality=54, speed=4)
print(file.stat().st_size)
