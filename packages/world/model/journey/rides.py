"""python3 rides.py : takes what is alive out of the paintings of the ship and the train, since a painted bird stays where it
is. In the game they fly and dive there by themselves (src/journey/alive.ts). It reads the small files of the app and writes
them anew, so it runs once: on paintings that are clear already it only blurs a little more."""
import os

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../assets/town/journey")
# A box around each of them, and how far beside it the sky or the water is taken from. The gulls first, then the whale.
ALIVE = {
    "ship-tall": [
        ((352, 980, 424, 1034), 80),
        ((390, 1062, 448, 1106), 70),
        ((842, 1050, 926, 1104), -100),
        ((900, 1040, 962, 1076), 76),
        ((960, 1050, 1026, 1092), -140),
        ((930, 814, 994, 856), -72),
        ((172, 985, 330, 1100), 210),
    ],
    "ship-wide": [
        ((674, 345, 758, 416), 96),
        ((736, 436, 806, 476), 80),
        ((1760, 424, 1870, 476), -125),
        ((1868, 412, 1940, 456), 130),
        ((1982, 420, 2052, 464), 84),
        ((1916, 226, 1998, 270), -96),
        ((380, 365, 605, 474), 300),
    ],
    "rail-tall": [((698, 640, 804, 716), -110)],
    "rail-wide": [((1336, 108, 1462, 194), -130)],
}


def clear(im, box, aside, soft=7):
    x0, y0, x1, y1 = box
    there, here = im[y0:y1, x0 + aside : x1 + aside].copy(), im[y0:y1, x0:x1]
    k = np.zeros(here.shape[:2])
    k[soft:-soft, soft:-soft] = 1
    k = nd.gaussian_filter(k, soft / 2)[..., None]
    # Each line keeps the light it has at its two ends.
    edge = np.r_[0:4, here.shape[1] - 4 : here.shape[1]]
    light = nd.gaussian_filter1d((here[:, edge] - there[:, edge]).mean(axis=1), 5, axis=0)[:, None]
    im[y0:y1, x0:x1] = here * (1 - k) + (there + light) * k


for name, boxes in ALIVE.items():
    path = f"{HERE}/{name}.avif"
    im = np.asarray(Image.open(path).convert("RGB")).astype(float).copy()
    for box, aside in boxes:
        clear(im, box, aside)
    Image.fromarray(im.clip(0, 255).astype("uint8")).save(path, quality=62, speed=2)
    print(name, os.path.getsize(path))
