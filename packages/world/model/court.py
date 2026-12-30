"""Takes the edges of the paint out of the maps of the ground: the game draws them itself, sharp from any distance (src/street/court.ts).

python court.py        after pack.py. Around the paint only asphalt is left, inside of it only paint, and in the sketch only paper.
"""
import json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as N
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + "/../assets/"; W, H = 4096, 2048; C = json.load(open(HERE + "/../src/street/rooftops/court.json"))
at = lambda x, y: ((x + 30) / 90 * W, (1 - (y + 26) / 40) * H)
ids = Image.new("I", (W, H), 0); d = ImageDraw.Draw(ids)
for i, s in enumerate(C["shapes"]):
    for k in (0, 1): d.polygon([at(x, 2 * s["ends"] - y if k else y) for x, y in s["points"]], fill=i + 1)
ids = np.asarray(ids); X, Y = np.meshgrid((np.arange(W) + .5) / W * 90 - 30, (1 - (np.arange(H) + .5) / H) * 40 - 26); rings = np.zeros((H, W), bool)
for c in C["circles"]:
    for y in (c["at"][1], 2 * c["ends"] - c["at"][1]): rings |= abs(np.hypot(X - c["at"][0], Y - y) - c["radius"]) < .16
for name, q in (("city", 80), ("sketch", 72)):
    a = np.asarray(Image.open(f"{OUT}{name}-ground.webp").convert("RGB")).copy()
    if name == "sketch":
        a[N.binary_dilation(ids > 0, iterations=4) | N.binary_dilation(rings, iterations=2)] = 255
        # The side of the kerb takes the one row of the map at its edge, so that row stays paper, with a line on each side of it.
        for y, x, v in ((1.60, .11, 255), (1.685, .03, 17), (1.515, .03, 17)): a[abs(Y - y) < x] = v
    else:
        for i in np.unique(ids)[::-1]:        # each kind of ground gets its own colour back at its edge
            here = ids == i; good = N.binary_erosion(here, iterations=5) & ~rings
            if i == 0: here = N.binary_dilation(here, iterations=3) & N.binary_dilation(ids > 0, iterations=12)        # a little under the paint too, which the game lays over it
            ix = N.distance_transform_edt(~good, return_distances=False, return_indices=True); bad = here & ~good; a[bad] = a[ix[0][bad], ix[1][bad]]
    Image.fromarray(a).save(f"{OUT}{name}-ground.webp", quality=q, method=6); print(name, os.path.getsize(f"{OUT}{name}-ground.webp") // 1024, "KB")
