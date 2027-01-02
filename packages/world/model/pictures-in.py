"""python packages/world/model/pictures-in.py en [countries …]   The pictures of the streets, with the signs of another language.

arrivals.mjs takes them again with these signs (LANGUAGE=en). On the near map only the sign is new then: all around it stays
what the map has now, so that both languages look at the same street. What is seen through a gate comes out of the picture
of whoever arrives there, where that one shows the sign as well. The signpost of the square stands where its arms are read
from no longer, so its picture stays and the signs in it are laid over: from the sheet of signs, in the same light.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

LANGUAGE = sys.argv[1]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/")
# Around each sign, in points of the picture.
MAPS = {
    "biology": [(741, 470, 866, 536)],
    "chemistry": [(140, 815, 430, 975)],
    "countries": [(140, 620, 420, 830), (285, 830, 395, 895), (325, 215, 425, 290), (540, 425, 660, 485), (600, 1085, 690, 1145)],
    "fractions": [(176, 480, 345, 580)],
    "times": [(115, 290, 375, 480)],
}
# From what part of the picture of arriving: 1024 by 576 of it.
VIEWS = {"biology": ".avif", "chemistry": ".webp", "countries": ".avif", "times": ".avif"}

# The signs in the picture of the square. On the sheet and in the picture, both in points: the corners from the left above and
# round, and what of it changes.
SQUARE = [
    ([(131, 35), (465, 35), (465, 106), (131, 106)], [(138.87, 291.66), (277.46, 295.71), (275.04, 322.05), (134.39, 319.93)], [(150, 62, 455, 103)]),
    ([(553, 30), (790, 27), (787, 110), (553, 112)], [(284.89, 264.73), (367.25, 264.63), (364.69, 292.64), (281.6, 292.54)], [(566, 40, 790, 102)]),
    ([(553, 165), (909, 165), (909, 253), (553, 253)], [(278.84, 325.82), (407.18, 327.0), (405.51, 357.71), (276.37, 357.39)], [(570, 185, 895, 234)]),
    ([(125, 173), (457, 173), (457, 234), (125, 234)], [(123.27, 360.76), (267.95, 363.22), (265.59, 385.79), (119.12, 384.96)], [(x, 185, x + 42, 229) for x in (134, 202, 270, 338, 406)]),
]


def across(to, of):
    """What takes the points `to` to the points `of`, as Pillow wants it."""
    rows = [r for (x, y), (u, v) in zip(to, of) for r in ([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y])]
    return np.linalg.solve(np.array(rows), np.array(of).reshape(8))


def square():
    at = f"{ROOT}town/square/signs"
    had, new = (Image.open(at + end).convert("RGB") for end in (".avif", f".{LANGUAGE}.avif"))
    k = had.width / 1000  # the points of the sheet are of one that is a thousand wide
    view = Image.open(f"{ROOT}town/views/square.webp").convert("RGB")
    big = (view.width * 4, view.height * 4)
    for corners, seen, parts in SQUARE:
        way = across([(x * 4, y * 4) for x, y in seen], [(x * k, y * k) for x, y in corners])
        lay = lambda sheet: sheet.transform(big, Image.PERSPECTIVE, way, Image.BICUBIC).resize(view.size, Image.BOX)
        much = Image.new("L", had.size, 0)
        for box in parts:
            much.paste(255, [round(v * k) for v in box])
        # Through a crack one sees the street, and on both sheets only paper.
        paper = np.all([np.array(s).min(2) > 205 for s in (had, new)], 0)
        much = Image.fromarray(np.where(paper, 0, np.array(much)).astype("uint8"))
        on = np.array(lay(much)) > 200
        # The light that lies on the sign there: what makes the old sheet look like the picture does it to the new one too.
        was, now = (np.c_[np.array(lay(s), float).reshape(-1, 3), np.ones(view.width * view.height)] for s in (had, new))
        light = np.linalg.lstsq(was[on.ravel()], np.array(view, float).reshape(-1, 3)[on.ravel()], rcond=None)[0]
        lit = Image.fromarray(np.clip(now @ light, 0, 255).astype("uint8").reshape(view.height, view.width, 3))
        view.paste(lit, (0, 0), lay(much.filter(ImageFilter.GaussianBlur(1))))
    view.save(f"{ROOT}town/views/square.{LANGUAGE}.webp", quality=80, method=6)


def main():
    only = sys.argv[2:]
    asked = lambda all: {name: it for name, it in all.items() if not only or name in only}
    for name, boxes in asked(MAPS).items():
        new = f"{ROOT}town/maps/{name}.{LANGUAGE}.webp"
        had, now = Image.open(f"{ROOT}town/maps/{name}.webp").convert("RGB"), Image.open(new).convert("RGB")
        much = Image.new("L", had.size, 0)
        for box in boxes:
            much.paste(255, box)
        had.paste(now, (0, 0), much.filter(ImageFilter.GaussianBlur(4)))
        had.save(new, quality=72, method=6)
    for name, kind in asked(VIEWS).items():
        seen = Image.open(f"{ROOT}ways/to/{name}.{LANGUAGE}{kind}").convert("RGB")
        w, h = seen.size
        high = round(w * 9 / 16)
        seen.crop((0, h // 7, w, h // 7 + high)).resize((1024, 576), Image.LANCZOS).save(f"{ROOT}town/views/{name}.{LANGUAGE}.webp", quality=74, method=6)
        if kind == ".avif":
            seen.save(f"{ROOT}ways/to/{name}.{LANGUAGE}{kind}", quality=58, speed=2)
    if not only or "square" in only:
        square()


main()
