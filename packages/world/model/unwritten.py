"""
Takes the writing off the paintings of the street of words, so that the app writes there in the language that somebody
chose (src/town/words/written.ts). It runs once, after town.mjs has copied the paintings:

    python packages/world/model/unwritten.py

Where the writing is stands in src/town/words/places.json. Only its ink goes, and the paint around it closes over it.
Needs Pillow, numpy and opencv-python-headless (HPND, BSD and Apache 2.0).
"""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

world = Path(__file__).parents[1]
sheets = json.loads((world / "src/town/words/places.json").read_text())
# How far from the paint around it a dot has to be to count as ink, and by how much its edge is widened.
INK = {"words": (20, 5), "print": (16, 5), "ladder": (34, 7)}

for name, places in sheets.items():
    file = world / f"assets/town/languages/{name}.webp"
    a = np.asarray(Image.open(file).convert("RGB")).copy()
    far, wide = INK[name]
    for p in places:
        x, y, w, h = (round(v) for v in p["wipe"])
        m = 26
        y0, y1, x0, x1 = max(0, y - m), min(a.shape[0], y + h + m), max(0, x - m), min(a.shape[1], x + w + m)
        part = a[y0:y1, x0:x1].copy()
        inner = np.zeros(part.shape[:2], bool)
        inner[y - y0 : y - y0 + h, x - x0 : x - x0 + w] = True
        lab = cv2.cvtColor(part, cv2.COLOR_RGB2LAB).astype(float)
        own = lab[inner]
        # What most of it is made of is the paint, and the rest is ink. Light falls across it, so it is measured softly.
        bins = (own // 12).astype(int)
        keys, n = np.unique(bins, axis=0, return_counts=True)
        paint = own[(abs(bins - keys[n.argmax()]) <= 1).all(1)].mean(0)
        ink = inner & (np.sqrt((((lab - paint) * [0.8, 1.2, 1.2]) ** 2).sum(-1)) > far)
        ink = cv2.dilate(ink.astype(np.uint8), np.ones((wide, wide), np.uint8)) & inner.astype(np.uint8)
        clean = cv2.inpaint(part[..., ::-1].copy(), ink, 5, cv2.INPAINT_TELEA)[..., ::-1]
        soft = cv2.GaussianBlur(ink.astype(np.float32), (0, 0), 1.2)[..., None]
        a[y0:y1, x0:x1] = np.where(ink[..., None] > 0, clean, part * (1 - soft * 0.5) + clean * soft * 0.5).astype(np.uint8)
    Image.fromarray(a).save(file, quality=80, method=6)
    print(name, file.stat().st_size)
