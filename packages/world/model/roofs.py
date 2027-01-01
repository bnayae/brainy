"""The plain city around the places on the near map, where there is nothing to go to.

    python3 packages/world/model/roofs.py

Its houses and trees are cut out of the pictures in assets/town/maps, so they are seen from the same side and drawn by the
same hand. `roofs.webp` repeats in both directions, and the light of the places lies on it (atlas.py). It is quiet on purpose:
what one can go to is what stands out. Needs Pillow and numpy.
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

MAPS = Path(__file__).parent.parent / "assets/town/maps"
DOTS = 20  # for each metre, as in the maps
WIDE, HIGH = 42, 36  # metres, the same as in src/town/atlas.ts
SAVED = 13

maps = {n: Image.open(MAPS / f"{n}.webp").convert("RGB") for n in ("fractions", "geometry", "chemistry", "harbour", "square")}


def straight(name, corners, size):
    """Four corners of something, as a rectangle: left and right at the top, then right and left at the bottom."""
    a, b, c, d = corners
    return maps[name].transform(size, Image.Transform.QUAD, (*a, *d, *c, *b), Image.Resampling.BICUBIC)


def house(roof, front, shade=1.0):
    w = front.width
    out = Image.new("RGBA", (w + 10, roof.height + front.height + 4))
    out.paste(ImageEnhance.Brightness(front).enhance(0.86 * shade), (5, roof.height))
    out.paste(ImageEnhance.Brightness(roof.resize((w + 10, roof.height))).enhance(shade), (0, 0))
    d = ImageDraw.Draw(out)
    line = (38, 30, 44, 255)
    d.rectangle([0, 0, w + 9, roof.height], outline=line, width=2)
    d.rectangle([5, roof.height, w + 4, roof.height + front.height - 1], outline=line, width=2)
    # The eaves throw a shadow on the wall.
    dark = Image.new("RGBA", out.size)
    ImageDraw.Draw(dark).rectangle([5, roof.height + 1, w + 4, roof.height + 9], fill=(20, 16, 40, 110))
    return Image.alpha_composite(out, dark)


def cut(name, points):
    xs, ys = zip(*points)
    box = min(xs), min(ys), max(xs), max(ys)
    mask = Image.new("L", maps[name].size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    out = maps[name].crop(box).convert("RGBA")
    out.putalpha(mask.crop(box).filter(ImageFilter.GaussianBlur(0.6)))
    return out


def tree(name, box, green):
    p = maps[name].crop(box).convert("RGB")
    a = np.asarray(p).astype(float)
    keep = green(a[..., 0], a[..., 1], a[..., 2])
    mask = Image.fromarray((keep * 255).astype("uint8")).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(0.8))
    out = p.convert("RGBA")
    out.putalpha(mask)
    return out


tiles = straight("fractions", [(377, 259), (497, 259), (503, 366), (381, 366)], (130, 92))
shutters = straight("fractions", [(381, 372), (494, 372), (489, 498), (379, 503)], (120, 128))
low = shutters.crop((0, 0, 120, 86))
cream = straight("fractions", [(187, 390), (290, 383), (300, 455), (200, 470)], (110, 78))
metal = straight("harbour", [(2, 62), (62, 62), (64, 106), (2, 108)], (150, 70))
brick = straight("chemistry", [(166, 714), (322, 712), (322, 808), (168, 808)], (150, 96))
slate = straight("chemistry", [(160, 560), (176, 560), (176, 660), (162, 660)], (150, 84))
purple = cut("geometry", [(981, 272), (1067, 253), (1130, 279), (1131, 356), (1125, 400), (986, 400), (981, 356)])
blue = cut("geometry", [(706, 235), (806, 279), (806, 356), (800, 400), (715, 400), (702, 356)])
coral = cut("geometry", [(901, 232), (947, 279), (947, 356), (940, 400), (863, 400), (856, 356), (857, 279)])
houses = {
    "tall": house(tiles, shutters),
    "cream": house(tiles.transpose(Image.Transpose.FLIP_LEFT_RIGHT), cream, 0.94),
    "low": house(tiles, low, 1.04),
    "brick": house(slate, brick, 1.12),
    "metal": house(metal, low, 0.96),
    "purple": purple,
    "blue": blue,
    "coral": coral,
}
trees = [
    tree("geometry", (1119, 215, 1215, 308), lambda r, g, b: (g > b * 1.25) & (g > r * 0.96) | (r + g + b < 200)),
    tree("geometry", (870, 120, 950, 184), lambda r, g, b: (g > b * 1.25) & (g > r * 0.96) | (r + g + b < 200)),
]


def quiet(picture, colour=0.5, contrast=0.72, light=0.84):
    a = np.asarray(picture).astype(float)
    grey = a[..., :3] @ [0.3, 0.59, 0.11]
    rgb = grey[..., None] + (a[..., :3] - grey[..., None]) * colour
    rgb = ((rgb - 118) * contrast + 118) * light
    a[..., :3] = np.clip(rgb, 0, 255)
    return Image.fromarray(a.astype("uint8"), picture.mode)


def put(page, thing, x, y, scale=1.0):
    """By the middle of its foot. What runs over an edge goes on at the other side."""
    thing = thing.resize((round(thing.width * scale), round(thing.height * scale)), Image.Resampling.LANCZOS)
    for dx in (-page.width, 0, page.width):
        for dy in (-page.height, 0, page.height):
            at = round(x * DOTS - thing.width / 2) + dx, round(y * DOTS - thing.height) + dy
            if -thing.width < at[0] < page.width and -thing.height < at[1] < page.height:
                page.alpha_composite(thing, (max(0, at[0]), max(0, at[1])), (max(0, -at[0]), max(0, -at[1])))


# The ground: paving of the square, made to repeat.
w, h = WIDE * DOTS, HIGH * DOTS
ground = maps["harbour"].crop((520, 690, 760, 860)).resize((280, 240))
page = Image.new("RGBA", (w, h))
for x in range(0, w, 280):
    for y in range(0, h, 240):
        page.paste(ground, (x, y))

# Houses by the middle of their foot, and how large. No two rows are alike, and here and there is a small garden.
homes = [
    ("tall", 3.2, 10.4, 1.06), ("blue", 9.0, 11.6, 1.1), ("metal", 15.4, 10.6, 1.0), ("coral", 24.6, 11.8, 1.14),
    ("low", 30.4, 10.5, 1.04), ("purple", 37.0, 11.9, 1.06),
    ("brick", 6.6, 22.8, 1.04), ("cream", 13.3, 23.9, 1.1), ("purple", 19.9, 22.6, 1.0), ("tall", 26.4, 24.1, 1.08),
    ("coral", 31.9, 22.9, 1.0), ("metal", 40.4, 23.4, 1.06),
    ("coral", 2.4, 35.2, 1.1), ("low", 8.0, 34.2, 1.06), ("blue", 18.0, 35.6, 1.16), ("brick", 24.6, 34.5, 1.06),
    ("cream", 31.2, 35.7, 1.08), ("tall", 36.9, 34.6, 1.04),
]  # fmt: skip
green = [
    (0, 20.1, 11.2, 1.5), (1, 18.9, 12.6, 1.3), (1, 41.7, 12.4, 1.4), (0, 6.1, 12.7, 1.0), (0, 33.6, 12.8, 1.1),
    (0, 35.9, 23.0, 1.5), (1, 34.6, 24.6, 1.2), (1, 1.4, 24.4, 1.3), (0, 16.6, 24.9, 1.1), (1, 23.0, 24.9, 1.0),
    (1, 13.0, 34.4, 1.5), (0, 12.0, 36.0, 1.4), (0, 41.0, 35.9, 1.3), (1, 27.9, 36.6, 1.1), (1, 5.2, 36.4, 1.0),
]  # fmt: skip
things = [(y, houses[n], x, k) for n, x, y, k in homes] + [(y, trees[i], x, k) for i, x, y, k in green]
# From the back to the front.
for y, thing, x, scale in sorted(things, key=lambda t: t[0]):
    shadow = Image.new("RGBA", thing.size, (14, 12, 34, 0))
    shadow.putalpha(thing.getchannel("A").point(lambda v: v * 0.42).filter(ImageFilter.GaussianBlur(3)))
    put(page, shadow, x + 0.9, y + 0.5, scale)
    put(page, thing, x, y, scale)
page = quiet(page).convert("RGB")
page.resize((WIDE * SAVED, HIGH * SAVED), Image.Resampling.LANCZOS).save(MAPS / "roofs.webp", quality=42, method=6)

print((MAPS / "roofs.webp").stat().st_size)
