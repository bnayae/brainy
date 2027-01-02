"""Where a picture of the game is smeared, with no drawing to compare with: python3 tools/quality/smear.py still.png ...

A dot of a painting that is stretched over several of the screen leaves soft edges and nothing fine. So each small square is asked two
things: is there something in it, and how much of that is as fine as the screen can show. The share of soft squares ranks the places,
and --show writes a picture beside each still with those squares in red. Clouds and mist are soft on purpose, so only the lower part
counts, from where the ground begins (--from, 0.35). It needs the phone's own pixels (brainy.street.hold = 3)."""
import sys
import numpy as np
from PIL import Image, ImageFilter

SIDE = 30
THERE = 2.2
SOFT = 0.34


def smeared(path, top=0.35):
    im = Image.open(path).convert("L")
    im = im.crop((0, int(im.height * top), im.width, im.height))
    a = np.asarray(im, float)
    near, far = (np.asarray(im.filter(ImageFilter.GaussianBlur(r)), float) for r in (1.1, 4.5))
    h, w = a.shape[0] // SIDE, a.shape[1] // SIDE
    mean = lambda x: x[: h * SIDE, : w * SIDE].reshape(h, SIDE, w, SIDE).mean((1, 3))
    fine, coarse = mean(np.abs(a - near)), mean(np.abs(near - far))
    there = coarse > THERE
    return there, there & (fine / np.maximum(coarse, 0.1) < SOFT), int(Image.open(path).height * top)


if __name__ == "__main__":
    show = "--show" in sys.argv
    top = float(sys.argv[sys.argv.index("--from") + 1]) if "--from" in sys.argv else 0.35
    rows = []
    for path in [p for p in sys.argv[1:] if p.endswith((".png", ".jpg", ".webp"))]:
        there, soft, y0 = smeared(path, top)
        rows.append((soft.sum() / max(there.sum(), 1), path))
        if show:
            a = np.asarray(Image.open(path).convert("RGB")).copy()
            for j, i in zip(*np.nonzero(soft)):
                box = a[y0 + j * SIDE : y0 + (j + 1) * SIDE, i * SIDE : (i + 1) * SIDE]
                box[:] = box * 0.55 + np.array([255, 30, 30]) * 0.45
            Image.fromarray(a).save(path.rsplit(".", 1)[0] + ".soft.png")
    for share, path in sorted(rows, reverse=True):
        print(f"{share:6.1%}  {path}")
