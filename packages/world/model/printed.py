"""The figures that the press prints, as if in three inks: PRINTED.webp from the poses of printed.mjs.

    python3 packages/world/model/printed.py POSES

What one eats and drinks is put into the hand from the pictures of the words (goods.webp).
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[1] / "assets/town/languages"
SIDE = 340
# The part of each pose that is printed, in dots of its picture: from the left, from the top, and its side.
POSES = {"run": (115, 180, 500), "wave": (150, 135, 540), "eat": (205, 150, 250), "drink": (205, 150, 250)}
# What is in the hand: the column and row in goods.webp, its middle and its side, in shares of the picture.
HELD = {"eat": (0, 0, 0.83, 0.51, 0.34), "drink": (0, 3, 0.78, 0.5, 0.34)}
DARK, MIDDLE, RED, PALE = (43, 46, 54), (122, 58, 62), (214, 92, 74), (250, 240, 218)


def main(folder: Path) -> None:
    goods = Image.open(HERE / "goods.webp").convert("RGBA")
    cell = goods.width // 4
    out = Image.new("RGBA", (2 * SIDE, 2 * SIDE))
    for i, (name, (x, y, side)) in enumerate(POSES.items()):
        pose = Image.open(folder / f"{name}.png").convert("RGBA").crop((x, y, x + side, y + side))
        big = pose.resize((2 * SIDE, 2 * SIDE), Image.LANCZOS)
        if name in HELD:
            column, row, at, down, much = HELD[name]
            thing = goods.crop((column * cell, row * cell, (column + 1) * cell, (row + 1) * cell))
            size = round(2 * SIDE * much)
            thing = thing.resize((size, size), Image.LANCZOS)
            if name == "drink":
                thing = thing.transpose(Image.FLIP_LEFT_RIGHT).rotate(24, Image.BICUBIC)
            big.alpha_composite(thing, (round(2 * SIDE * at - size / 2), round(2 * SIDE * down - size / 2)))
        a = np.asarray(big).astype(float) / 255
        light = a[..., 0] * 0.3 + a[..., 1] * 0.55 + a[..., 2] * 0.15
        ink = np.empty((*light.shape, 3))
        ink[:] = PALE
        ink[light < 0.66] = RED
        ink[light < 0.33] = MIDDLE
        ink[light < 0.2] = DARK
        rgba = np.dstack([ink, (a[..., 3] > 0.5) * 255.0]).astype(np.uint8)
        # Twice as large and back again, so that the edges are soft.
        small = Image.fromarray(rgba, "RGBA").resize((SIDE, SIDE), Image.LANCZOS)
        out.paste(small, (i % 2 * SIDE, i // 2 * SIDE))
    to = HERE / "printed.webp"
    out.save(to, quality=70, alpha_quality=60, method=6)
    print(f"{to.stat().st_size} bytes")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
