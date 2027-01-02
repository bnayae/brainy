"""python tools/quality/gate.py scene.json : is a still of the game as sharp and clear as the drawing that an owner approved?

scene.json names the two pictures and the same things in both of them, each as a part of the picture (x, y, wide, high, from 0 to 1):
  {"game": "still.png", "drawing": "approved.png", "parts": {"wall": {"game": [x, y, w, h], "drawing": [x, y, w, h]}, "sign": {..., "text": true}}}
The still is taken at the phone's own pixels (1080 across for a Galaxy A16, localStorage "brainy.street.hold" = 3), and never from a film.
Needs numpy, scipy and Pillow. What the numbers mean, and where the marks come from, is in docs/quality.md.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ACROSS = 1080
# What a part has to reach, as a share of what the drawing has there. Set from scenes that the owners praised and refused.
MARKS = {"sharp": 0.75, "ink": 0.6, "contrast": 0.75, "colour": 14.0, "letters": 0.75}


def lab(rgb):
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    xyz = c @ np.array([[0.4124, 0.2126, 0.0193], [0.3576, 0.7152, 0.1192], [0.1805, 0.0722, 0.9505]]) / np.array([0.9505, 1.0, 1.089])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def looks(rgb):
    """What one sees in a part of a picture, in numbers. Lightness goes from 0 to 100."""
    c = lab(rgb.astype(float))
    L = nd.gaussian_filter(c[..., 0], 0.5)  # the grain of the paper isn't sharpness
    fine = L - nd.gaussian_filter(L, 1.6)
    # Ink: a thin line that is darker than what lies on both its sides.
    dark = nd.grey_closing(L, size=(9, 9)) - L
    ink = (dark > 9) & (L < 42)
    edge = np.hypot(nd.sobel(L, 0), nd.sobel(L, 1)) / 8
    return {
        "sharp": float(fine.std()),
        "ink": float(ink.mean() * 100),
        "contrast": float(np.subtract(*np.percentile(L, [95, 5]))),
        "letters": float(np.percentile(edge, 97)),
        "mean": c.reshape(-1, 3).mean(0),
        "all": np.sort(c.reshape(-1, 3), 0)[np.linspace(0, c.shape[0] * c.shape[1] - 1, 64).astype(int)],
    }


def cut(im, part, size=None):
    x, y, w, h = part
    W, H = im.size
    p = im.crop((round(x * W), round(y * H), round((x + w) * W), round((y + h) * H)))
    return np.asarray(p.resize(size, Image.LANCZOS) if size else p)


def open_still(path):
    im = Image.open(path).convert("RGB")
    short = min(im.size)
    if short == ACROSS: return im
    k = ACROSS / short
    # As the screen shows it: fewer pixels are stretched.
    return im.resize((round(im.width * k), round(im.height * k)), Image.BILINEAR if k > 1 else Image.LANCZOS)


def compare(scene, folder="."):
    at = lambda p: p if os.path.isabs(p) else os.path.join(folder, p)
    game = open_still(at(scene["game"]))
    drawing = Image.open(at(scene["drawing"])).convert("RGB")
    rows = []
    for name, part in scene["parts"].items():
        a = cut(game, part["game"])
        # The same thing, as large as it is in the game.
        b = cut(drawing, part["drawing"], (a.shape[1], a.shape[0]))
        g, d = looks(a), looks(b)
        row = {k: g[k] / max(d[k], 0.05) for k in ("sharp", "ink", "contrast", "letters")}
        row["colour"] = float(np.linalg.norm(g["all"] - d["all"], axis=1).mean())
        row["shift"] = (g["mean"] - d["mean"]).round(1).tolist()
        row["has"] = {k: (round(g[k], 2), round(d[k], 2)) for k in ("sharp", "ink", "contrast", "letters")}
        fails = [k for k in ("sharp", "contrast") if row[k] < MARKS[k]]
        if d["ink"] > 1 and row["ink"] < MARKS["ink"]: fails.append("ink")
        if row["colour"] > MARKS["colour"]: fails.append("colour")
        if part.get("text") and row["letters"] < MARKS["letters"]: fails.append("letters")
        rows.append((name, row, fails))
    return rows


if __name__ == "__main__":
    bad = 0
    for path in sys.argv[1:]:
        print(path)
        print(f"  {'':12}{'sharp':>7}{'ink':>7}{'contr.':>8}{'letters':>9}{'colour':>8}   lighter, redder, yellower")
        for name, r, fails in compare(json.load(open(path)), os.path.dirname(path) or "."):
            bad += len(fails) > 0
            print(f"  {name:12}{r['sharp']:7.2f}{r['ink']:7.2f}{r['contrast']:8.2f}{r['letters']:9.2f}{r['colour']:8.1f}   {r['shift']}  {'PASS' if not fails else 'FAIL ' + ', '.join(fails)}")
    sys.exit(1 if bad else 0)
