"""The soft picture that joins the maps of the places into one city (src/town/atlas.ts).

    python3 packages/world/model/atlas.py

It lies over the pictures in assets/town/maps: clear over the middle of each, and soft over their edges and wherever there
is no place, in the colours of what is close by. So two pictures that were never drawn next to each other still meet. Run
it again after a place has moved in src/town/atlas.json or has a new picture. Needs Pillow, numpy and scipy.
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

HERE = Path(__file__).parent.parent
MAPS = HERE / "assets/town/maps"
DOTS = 6  # for each metre, while it is made
SAVED = 2  # and in the file
AROUND = 24  # the same as in atlas.ts

above = json.loads((HERE / "src/town/maps.json").read_text())
plots = {}
for name, (left, top) in json.loads((HERE / "src/town/atlas.json").read_text()).items():
    (a, *_), (_, e, f), (_, h, i) = above[name]["ground"]
    w, high = above[name]["size"]
    metre = a / (h * (-f / e) + i) * w / 2
    plots[name] = (left, top, w / metre, high / metre)

x0 = min(p[0] for p in plots.values()) - AROUND
y0 = min(p[1] for p in plots.values()) - AROUND
x1 = max(p[0] + p[2] for p in plots.values()) + AROUND
y1 = max(p[1] + p[3] for p in plots.values()) + AROUND
W, H = round((x1 - x0) * DOTS), round((y1 - y0) * DOTS)

seen, spread, much = np.zeros((H, W), int), np.zeros((H, W, 3)), np.zeros((H, W))
for n, (name, (left, top, wide, high)) in enumerate(plots.items(), 1):
    size = round(wide * DOTS), round(high * DOTS)
    picture = Image.open(MAPS / f"{name}.webp").convert("RGB").resize(size, Image.LANCZOS)
    x, y = round((left - x0) * DOTS), round((top - y0) * DOTS)
    part = np.s_[y : y + size[1], x : x + size[0]]
    spread[part] += np.asarray(picture) / 255
    much[part] += 1
    seen[part] = n

# How far each dot is from the nearest edge that one sees.
edge = np.zeros((H, W), bool)
edge[:, 1:] |= seen[:, 1:] != seen[:, :-1]
edge[1:] |= seen[1:] != seen[:-1]
far = distance_transform_edt(~edge) / DOTS
clear = np.clip((far - 0.2) / 2.3, 0, 1)
clear = gaussian_filter(np.where(seen > 0, clear * clear * (3 - 2 * clear), 0), 0.4 * DOTS)


def soft(picture, metres):
    return np.stack([gaussian_filter(picture[..., c], metres * DOTS) for c in range(3)], -1)


near, wide = gaussian_filter(much, 5 * DOTS), gaussian_filter(much, 22 * DOTS)
colour = (soft(spread, 5) + 0.08 * soft(spread, 22)) / (near + 0.08 * wide + 1e-4)[..., None]
colour = soft(colour * np.where(seen > 0, 0.86, 0.62)[..., None], 2)

# At its own border it ends softly as well.
yy, xx = np.mgrid[0:H, 0:W] / DOTS
rim = np.minimum(np.minimum(xx, W / DOTS - xx), np.minimum(yy, H / DOTS - yy))
rim = np.clip(rim / (AROUND - 4), 0, 1)
cover = (1 - clear) * rim * rim * (3 - 2 * rim)
out = np.clip(np.dstack([colour, cover]), 0, 1) * 255
image = Image.fromarray(out.astype("uint8")).resize((W * SAVED // DOTS, H * SAVED // DOTS), Image.BOX)
image.save(MAPS / "around.webp", quality=88, method=6)
print((MAPS / "around.webp").stat().st_size, image.size)
