"""Cuts the animals of a painting out of it, so that they move and what is behind them stays (src/town/globe/living.ts).

  python3 packages/world/model/living.py [COUNTRY/PAINTING ...]

For each animal with `cut` in src/town/globe/beasts.ts there is a row in alive-PAINTING.avif, with two squares of its box and a margin of a
tenth around it: what is behind the animal, and where it is (red: the animal itself, green: a little further, where the first square
counts, blue: whether there is anything behind it at all). It finds the animal by itself (GrabCut); SEEDS help where it doesn't see it,
in parts of the box. Needs opencv-python-headless, numpy and Pillow.
"""
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

WORLD = Path(__file__).resolve().parents[1]
ASSETS = WORLD / "assets/town"
MARGIN = 0.1
TILE = {"near": 320, "far": 160, "far-up": 160}
# Lines that are surely the animal, each with how thick it is as a part of the height of the box, and points that surely aren't.
SEEDS = {
    "israel/near": {
        "is": [
            (0.07, [(0.1, 0.24), (0.22, 0.33), (0.39, 0.48), (0.55, 0.58)]),
            (0.035, [(0.55, 0.58), (0.69, 0.62), (0.82, 0.67), (0.875, 0.77), (0.83, 0.87), (0.75, 0.94)]),
            (0.03, [(0.3, 0.5), (0.31, 0.66), (0.28, 0.8)]),
            (0.03, [(0.5, 0.62), (0.54, 0.7), (0.6, 0.8)]),
        ],
        "not": [(0.4, 0.75), (0.72, 0.81), (0.12, 0.52), (0.5, 0.35), (0.7, 0.45), (0.9, 0.5), (0.02, 0.45), (0.06, 0.44), (0.1, 0.43), (0.14, 0.45), (0.05, 0.6)],
    },
    "usa/near": {
        "is": [
            (0.09, [(0.655, 0.214), (0.58, 0.32), (0.51, 0.414), (0.443, 0.586)]),
            (0.07, [(0.4, 0.62), (0.264, 0.63), (0.175, 0.686), (0.2, 0.77), (0.25, 0.8)]),
            (0.03, [(0.57, 0.42), (0.63, 0.5)]),
            (0.03, [(0.43, 0.68), (0.5, 0.68)]),
        ],
        "not": [(0.7, 0.62), (0.3, 0.45), (0.8, 0.3), (0.35, 0.8), (0.45, 0.2), (0.1, 0.55)],
    },
    "canada/near": {
        "is": [(0.04, [(0.56, 0.25), (0.634, 0.257)]), (0.06, [(0.12, 0.786), (0.058, 0.843), (0.0, 0.865)])],
        "not": [(0.5, 0.75), (0.2, 0.95), (0.75, 0.4)],
    },
    "norway/near": {
        "is": [
            (0.03, [(0.096, 0.33), (0.15, 0.29), (0.2, 0.25)]),
            (0.02, [(0.2, 0.2), (0.25, 0.17), (0.32, 0.157), (0.39, 0.18), (0.43, 0.24)]),
        ],
        "not": [(0.804, 0.214), (0.8, 0.3), (0.8, 0.05)],
    },
    "iceland/near": {
        "is": [
            (0.02, [(0.27, 0.16), (0.31, 0.117), (0.36, 0.107), (0.41, 0.13)]),
            (0.02, [(0.57, 0.24), (0.61, 0.2), (0.66, 0.19), (0.7, 0.23)]),
            (0.04, [(0.575, 0.42), (0.57, 0.52), (0.6, 0.62)]),
            (0.04, [(0.72, 0.5), (0.8, 0.66), (0.85, 0.74)]),
        ],
        "not": [(0.63, 0.886), (0.35, 0.83), (0.5, 0.86), (0.55, 0.5), (0.47, 0.7)],
    },
    # The tips of the horns, and the ears.
    "israel/far": {
        "is": [
            (0.03, [(0.257, 0.087), (0.38, 0.018), (0.486, 0.04), (0.51, 0.15)]),
            (0.03, [(0.15, 0.03), (0.28, 0.018), (0.365, 0.09), (0.365, 0.17)]),
            (0.025, [(0.03, 0.205), (0.06, 0.25)]),
            (0.025, [(0.25, 0.2), (0.2, 0.26)]),
        ],
        "not": [],
    },
    "israel/far-up": {
        "is": [
            (0.03, [(0.17, 0.126), (0.275, 0.027), (0.4, 0.012), (0.507, 0.07), (0.528, 0.165)]),
            (0.03, [(0.085, 0.153), (0.127, 0.027), (0.255, 0.012), (0.36, 0.084), (0.376, 0.167)]),
            (0.025, [(0.022, 0.21), (0.05, 0.25)]),
            (0.025, [(0.24, 0.21), (0.19, 0.27)]),
        ],
        "not": [],
    },
    "madagascar/near": {"is": [], "not": [(0.1, 0.95), (0.75, 0.93), (0.95, 0.9), (0.05, 0.82), (0.6, 0.97), (0.1, 0.88)]},
}


def told():
    """The animals of every painting, as beasts.ts has them."""
    code = (
        "import { beasts } from './src/town/globe/beasts.ts';"
        "console.log(JSON.stringify(Object.fromEntries(Object.entries(beasts).flatMap(([c, w]) => Object.entries(w).map(([k, all]) =>"
        " [`${c}/${{ near: 'near', far: 'far', farUp: 'far-up' }[k]}`, all.filter((a) => a.cut).map((a) => ({ in: a.in, cut: a.cut }))])))))"
    )
    out = subprocess.run(["node", "--no-warnings", "--input-type=module", "-e", code], cwd=WORLD, check=True, capture_output=True)
    return {k: v for k, v in json.loads(out.stdout).items() if v}


def read(path):
    return cv2.cvtColor(np.array(Image.open(path).convert("RGBA")), cv2.COLOR_RGBA2BGRA)


def line(shape, points, thick, place):
    m = np.zeros(shape, np.uint8)
    cv2.polylines(m, [np.int32([place(p) for p in points])], False, 1, max(1, round(thick)), cv2.LINE_AA)
    return m


def animal(name, rgb, hole, place, high):
    """Where the animal is, from 0 to 1."""
    h, w = rgb.shape[:2]
    mask = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    (x0, y0), (x1, y1) = place((0, 0)), place((1, 1))
    mask[:y0], mask[y1:], mask[:, :x0], mask[:, x1:] = (cv2.GC_BGD,) * 4
    mask[hole] = cv2.GC_BGD
    seeds = SEEDS.get(name, {"is": [], "not": []})
    for thick, points in seeds["is"]:
        mask[line((h, w), points, thick * high, place) > 0] = cv2.GC_FGD
    for p in seeds["not"]:
        cv2.circle(mask, place(p), max(2, round(high * 0.025)), cv2.GC_BGD, -1)
    back, front = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(rgb, mask, None, back, front, 10, cv2.GC_INIT_WITH_MASK)
    m = ((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype(np.uint8)
    # The largest piece and what is nearly as large: what is left over is never an animal. Its line of ink belongs to it.
    n, labels, stats, _ = cv2.connectedComponentsWithStats(m)
    large = max(stats[1:, cv2.CC_STAT_AREA], default=0)
    m = np.isin(labels, [i for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] > large * 0.3]).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    # A small hole in it is an eye or a mark, and not something one sees through it.
    n, labels, stats, _ = cv2.connectedComponentsWithStats(1 - m)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] < m.sum() * 0.012:
            m[labels == i] = 1
    return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))


def aside(rgb, far, points):
    """What is behind a tail: it goes on from the side that is away from the body. From the other side its leg would smear into it."""
    out = rgb.copy()
    left = points[-1][0] < points[0][0]
    for y in range(far.shape[0]):
        xs = np.flatnonzero(far[y])
        if len(xs):
            a, b = xs[0], xs[-1] + 1
            near = rgb[y, max(0, a - 5) : a] if left else rgb[y, b : b + 5]
            if len(near):
                out[y, a:b] = near.mean(0)
    soft = cv2.GaussianBlur(out, (0, 0), 1.5)
    return np.where(far[:, :, None] > 0, soft, rgb)


def main():
    asked = sys.argv[1:]
    for name, all_ in told().items():
        if asked and name not in asked:
            continue
        country, painting = name.split("/")
        here = ASSETS / f"globe-{country}"
        im = read(here / f"{painting}.avif")
        high, wide = im.shape[:2]
        size = TILE[painting]
        rows = []
        for a in all_:
            l, t, r, b = a["in"]
            mx, my = MARGIN * (r - l), MARGIN * (b - t)
            at = [(l - mx) * wide, (t - my) * high, (r + mx) * wide, (b + my) * high]
            # A box may stand over the edge of the painting: then its edge goes on.
            pad = 400
            big = cv2.copyMakeBorder(im, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
            x0, y0, x1, y1 = (round(v) + pad for v in at)
            q = big[y0:y1, x0:x1]
            h, w = q.shape[:2]
            tall = (b - t) * high

            def place(p, w=w, h=h):
                return (round((p[0] + MARGIN) / (1 + 2 * MARGIN) * w), round((p[1] + MARGIN) / (1 + 2 * MARGIN) * h))

            rgb, alpha = q[:, :, :3].copy(), q[:, :, 3]
            hole = alpha < 128
            seen = rgb.copy()
            seen[hole] = (225, 205, 180)
            if a["cut"] is True:
                m = animal(name, seen, hole, place, tall)
            else:
                m = line((h, w), a["cut"]["line"], a["cut"]["thick"] * tall, place)
            # What is behind it is guessed from around it. A hole stays a hole, and goes on under the animal from its nearest edge.
            whole = a["cut"] is True
            far = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)), iterations=2 if whole else 1)
            if not whole:
                # Where it begins it still is the body.
                far[: place(a["cut"]["line"][0])[1] + round(0.06 * h)] = 0
            behind = cv2.inpaint(rgb, far, 4, cv2.INPAINT_TELEA) if whole else aside(rgb, far, a["cut"]["line"])
            solid = cv2.inpaint((alpha.astype(np.uint8)), far, 4, cv2.INPAINT_TELEA)
            solid = np.where(far > 0, np.where(solid > 128, 255, 0), alpha).astype(np.uint8)
            soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.8)
            wider = cv2.dilate(far, np.ones((3, 3), np.uint8)) if whole else far
            wider = cv2.GaussianBlur(wider.astype(np.float32), (0, 0), 1.2 if whole else 0.6)
            marks = np.dstack([solid.astype(np.float32), wider * 255, soft * 255])
            # Only what is near its edge is ever seen: the middle needs no detail.
            inner = cv2.erode(m, np.ones((3, 3), np.uint8), iterations=max(4, round(tall * 0.06))).astype(np.float32)
            inner = cv2.GaussianBlur(inner, (0, 0), 3)[:, :, None] * whole
            behind = behind * (1 - inner) + cv2.GaussianBlur(behind, (0, 0), 12) * inner
            rows.append(
                np.hstack([cv2.resize(np.float32(v), (size, size), interpolation=cv2.INTER_AREA) for v in (behind, marks)])
            )
        sheet = np.clip(np.vstack(rows), 0, 255).astype(np.uint8)
        out = here / f"alive-{painting}.avif"
        Image.fromarray(cv2.cvtColor(sheet, cv2.COLOR_BGR2RGB)).save(out, quality=62, subsampling="4:4:4", speed=3)
        print(name, len(rows), f"{out.stat().st_size / 1024:.1f} KB")


main()
