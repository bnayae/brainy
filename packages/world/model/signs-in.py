"""python packages/world/model/signs-in.py en [square/boards …]   The painted signs of the town in another language: the same wood, tiles and stone, with other words.

The Hebrew word goes, what is under it is drawn on from beside it, and the new word is painted in the same way. Each picture is
written beside the one it is made from, as boards.en.avif beside boards.avif, and the build takes it for that language by its name
(apps/web/texts.ts). What is missing here stays in Hebrew, so a new sign with a word in it needs a line here."""
import json, os, shutil, subprocess, sys, tempfile

import cv2
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

TOWN = "packages/world/assets/town/"
LANGUAGE = sys.argv[1]
WORDS = json.load(open(f"languages/{LANGUAGE}/signs.json"))
CREAM, K = (255, 250, 236), 4
_faces = {}


def face(size, weight=700):
    if weight not in _faces:
        font = TTFont("node_modules/@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2")
        font = instantiateVariableFont(font, {"wght": weight})
        font.flavor = None
        _faces[weight] = tempfile.mktemp(suffix=".ttf")
        font.save(_faces[weight])
    return ImageFont.truetype(_faces[weight], size, layout_engine=ImageFont.Layout.BASIC)


def mask_of(size, word, box, high, weight=700):
    """The word as light on black, in the middle of a box, as high as asked and never wider than the box."""
    x0, y0, x1, y1 = box
    big = Image.new("L", ((x1 - x0) * K, (y1 - y0) * K), 0)
    at = high * K
    while face(round(at), weight).getlength(word) > big.width:
        at *= 0.97
    ImageDraw.Draw(big).text((big.width / 2, big.height / 2), word, font=face(round(at), weight), fill=255, anchor="mm")
    out = Image.new("L", size, 0)
    out.paste(big.resize((x1 - x0, y1 - y0), Image.LANCZOS), (x0, y0))
    return out


def paint(im, word, box, high, ink, shade=None, off=(2, 2), only=None, weight=700):
    m = mask_of(im.size, word, box, high, weight)
    if only is not None:
        m = ImageChops.multiply(m, only)
    if shade:
        im.paste(shade, (0, 0), ImageChops.offset(m, *off))
    im.paste(ink, (0, 0), m)


def clear(im, box, is_ink, grow=7, radius=5, grain=2.5):
    """Takes out what `is_ink` finds in a box, and goes on with what is around it."""
    a = np.asarray(im.crop(box)).copy()
    m = (is_ink(a.astype(int)) * 255).astype(np.uint8)
    m = cv2.dilate(m, np.ones((grow, grow), np.uint8))
    out = cv2.inpaint(a, m, radius, cv2.INPAINT_TELEA).astype(float)
    noise = np.random.default_rng(3).normal(0, grain, m.shape)[..., None]
    out += noise * (m[..., None] > 0)
    im.paste(Image.fromarray(out.clip(0, 255).astype(np.uint8)), box[:2])


def plank(im, box, empty):
    """Wood without its word: what is beside the word is laid over it, and turned each time."""
    p = im.crop(box)
    left = p.crop((60, 0, empty[0] - 6, p.height))
    whole, (x, turn) = p.copy(), (empty[0] - 6, True)
    end = empty[1] + 60
    while x < end:
        piece = left.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if turn else left
        p.paste(piece.crop((0, 0, min(piece.width, end - x), piece.height)), (x, 0))
        x, turn = x + piece.width, not turn
    ease = Image.new("L", p.size, 0)
    ease.paste(Image.linear_gradient("L").rotate(90).resize((60, p.height)), (empty[1], 0))
    ease.paste(255, (empty[1] + 60, 0, *p.size))
    p.paste(whole, (0, 0), ease)
    im.paste(p, box[:2])


light = lambda a: a.min(-1) > 175
white = lambda a: (a.min(-1) > 165) & (a.max(-1) - a.min(-1) < 60)


def planks(im):
    """The four gates to the places that are games."""
    for name, box, empty, shade in (
        ("roofs", (9, 754, 503, 868), (140, 352), (44, 66, 112)),
        ("stage", (521, 754, 1014, 868), (140, 350), (78, 46, 92)),
        ("fields", (9, 888, 503, 1002), (128, 364), (30, 62, 30)),
        ("square", (521, 888, 1014, 1002), (140, 350), (120, 62, 20)),
    ):
        plank(im, box, empty)
        paint(im, WORDS[name], (box[0] + 40, box[1], box[2] - 40, box[3] - 2), 62, CREAM, shade, (3, 3))


def countries(im, xs=(92, 186, 280, 374, 467), flap=(84, 345, 450), line=(396, 400), high=62, at=(108, 248, 389, 529), down=474, small=15, half=63):
    """A board of flaps, a letter on each, and the clocks of four cities."""
    wide, top, low = flap
    for i, letter in enumerate(WORDS["flaps"]):
        x0 = xs[i]
        box = (x0 + wide // 7, top + 5, x0 + wide - wide // 8, low)
        a = np.asarray(im.crop(box)).astype(float)
        edge = (a[:, :3].mean(1, keepdims=True) + a[:, -3:].mean(1, keepdims=True)) / 2
        a[:] = edge + np.random.default_rng(i).normal(0, 2, (*a.shape[:2], 1))
        im.paste(Image.fromarray(a.clip(0, 255).astype(np.uint8)), box[:2])
        was = im.copy()
        paint(im, letter, (x0, top, x0 + wide, low), high, (232, 200, 122))
        # The flap is in two halves, and the line between them goes over the letter.
        im.paste(was.crop((x0, line[0], x0 + wide, line[1])), (x0, line[0]))
    for name, x in zip(WORDS["cities"], at):
        clear(im, (x - half * 2 // 3, down - 12, x + half * 2 // 3 + 4, down + 12), lambda a: a.min(-1) > 95, 5, 3, 1.5)
        paint(im, name, (x - half, down - 13, x + half, down + 13), small, (236, 232, 220), weight=500)


def travel(im):
    """The same board again as it stands in the street of the countries, and its four lines of latitude."""
    countries(im, (91, 155, 219, 283, 347), (58, 489, 558), (522, 525), 42, (104, 200, 295, 390), 573, 11, 42)
    lines(im)


def myths(im):
    """A word that was cut into stone: dark above, and the colour that is left in it below."""
    box = (676, 586, 992, 658)
    clear(im, box, lambda a: (a[..., 0] - a[..., 2] > 52) | (a.max(-1) < 120), 9, 7, 3)
    m = mask_of(im.size, WORDS["forge"], box, 62)
    fill = np.zeros((im.height, im.width, 3))
    t = np.clip((np.arange(im.height) - 596) / 52, 0, 1)[:, None, None]
    fill[:] = np.array([118, 66, 26]) * (1 - t) + np.array([204, 122, 48]) * t
    im.paste((250, 240, 214), (0, 0), ImageChops.offset(m, 1, 2))
    im.paste(Image.fromarray(fill.astype(np.uint8)), (0, 0), m)
    inner = ImageChops.subtract(m, ImageChops.offset(m, 2, 3))
    im.paste((62, 32, 14), (0, 0), inner)


def biology(im):
    """In Hebrew the vines are cut along their letters. Here it is a plank of the same green (src/town/whole.ts)."""
    bare = Image.open(f"{TOWN}square/boards.avif").convert("RGB")
    plank(bare, (9, 888, 503, 1002), (128, 364))
    box = (8, 8, 632, 126)
    im.paste(bare.crop((12, 890, 500, 1000)).resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    m = mask_of(im.size, WORDS["biology"], box, 76)
    im.paste((28, 62, 30), (0, 0), m.filter(ImageFilter.MaxFilter(7)))
    im.paste((176, 232, 140), (0, 0), m)


def boards(im):
    planks(im)
    countries(im)


def rain(im):
    """The gate to the cycle of the water, on the boards of the countries."""
    box = (657, 544, 1019, 630)
    # Its word is nearly as long as it is, so it gets the wood of the other blue one.
    bare = Image.open(f"{TOWN}square/boards.avif").convert("RGB")
    plank(bare, (9, 754, 503, 868), (140, 352))
    im.paste(bare.crop((14, 758, 500, 866)).resize((362, 86), Image.LANCZOS), box[:2])
    paint(im, WORDS["rain"], (box[0] + 24, box[1], box[2] - 24, box[3] - 2), 46, CREAM, (44, 66, 112), (2, 2))


def hall(im):
    """The gates of the hall of skeletons and of the garden, each on the planks of the other."""
    for name, box, shade in (("body", (8, 6, 504, 122), (110, 34, 24)), ("garden", (8, 134, 504, 250), (30, 62, 30))):
        inner = (box[0] + 50, box[1] + 30, box[2] - 50, box[3] - 24)
        clear(im, inner, lambda a: (a.min(-1) > 165) | (a.max(-1) < 125), 9, 9, 3)
        paint(im, WORDS[name], (box[0] + 36, box[1], box[2] - 36, box[3] - 2), 56, CREAM, shade, (3, 3))


def lines(im):
    """Four lines of latitude, each on a plank at the side of the way."""
    for word, x in zip(WORDS["lines"], (145, 418, 691, 963)):
        clear(im, (x - 92, 54, x + 92, 86), lambda a: a.min(-1) > 150, 5, 4, 2)
        paint(im, word, (x - 104, 52, x + 104, 88), 23, CREAM, (40, 44, 50), (1, 2))


def divided(im):
    """The sign of division, on the two boards of the harbour."""
    for box, word, high, ink in (((1206, 440, 1318, 475), WORDS["sums"][0], 28, (224, 212, 184)), ((1112, 672, 1246, 728), WORDS["sums"][1], 52, (236, 236, 226))):
        clear(im, box, lambda a: a.min(-1) > 118, 7, 5, 2)
        paint(im, word, box, high, ink)


def crates(im):
    """Five crates that hang over the quay, a letter on each."""
    for letter, x in zip(WORDS["tags"], (1237, 1303, 1369, 1435, 1502)):
        box = (x - 22, 701, x + 22, 741)
        clear(im, box, lambda a: (a.min(-1) > 165) | (a.max(-1) < 75), 5, 5, 2)
        m = mask_of(im.size, letter, box, 33)
        im.paste((46, 38, 44), (0, 0), m.filter(ImageFilter.MaxFilter(5)))
        im.paste((240, 236, 240), (0, 0), m)


def shapes(im):
    """Eight signs of the road, each another shape and with a letter of its own."""
    for letter, (x, y) in zip(WORDS["shapes"], ((98, 337), (210, 346), (322, 372), (433, 381), (545, 367), (656, 343), (767, 340), (878, 374))):
        box = (x - 21, y - 20, x + 21, y + 21)
        clear(im, box, lambda a: a.min(-1) > 178, 7, 5, 2)
        paint(im, letter, box, 32, (250, 250, 246))
    # And one word among the sums that somebody sprayed on the wall.
    wall = (714, 678, 782, 708)
    clear(im, wall, lambda a: (a[..., 0] > 170) & (a[..., 2] < 110), 7, 5, 2)
    paint(im, WORDS["sprayed"], wall, 20, (240, 140, 62))


def broken(im, pieces):
    """A sign that broke in two: each half has its own part of the words, as it hangs now, and nothing falls into the crack."""
    solid = np.asarray(pieces.filter(ImageFilter.MinFilter(9))) > 0
    # The half that hangs lower has its frame where the other one has its letters.
    for left, right, mid, tops, apart in (
        (12, 440, 231, (114, 90), ((-20, 20), (-42, 26))),
        (452, 882, 665, (90, 114), ((-20, 20), (-26, 38))),
    ):
        blue = (mid - 104, 172, mid + 98, 226)
        here = lambda box: solid[box[1] : box[3], box[0] : box[2]]
        for red in ((mid - 126, tops[0], mid, 172), (mid, tops[1], mid + 118, 172)):
            clear(im, red, lambda a, red=red: (a[..., 0] - a[..., 2] > 60) & (a[..., 1] < 165) & here(red), 9, 6, 2)
        clear(im, blue, lambda a: (a[..., 2] - a[..., 0] > 18) & (a[..., 0] < 175) & here(blue), 7, 6, 2)
        for half, (turn, a, b) in enumerate(((-6, left, mid), (5, mid, right))):
            side = Image.new("L", im.size, 0)
            side.paste(255, (a, 0, b, im.height))
            only = ImageChops.multiply(side, pieces.filter(ImageFilter.MinFilter(3)))
            for line, (y, high, ink) in enumerate(((133, 50, (222, 84, 70)), (196, 24, (52, 92, 140)))):
                words = WORDS["broken"][line]
                edge = mid + apart[line][half]
                m = mask_of(im.size, words[half], (edge - 400, y - 32, edge + 400, y + 32), high)
                # The left one ends at the crack, and the right one begins there.
                x0, _, x1, _ = m.getbbox()
                m = ImageChops.offset(m, edge - (x0 if half else x1), 0).rotate(turn, Image.BICUBIC, center=(mid, y))
                im.paste(ink, (0, 0), ImageChops.multiply(m, only))


def grown(im):
    """The sign of the garden was cut along its letters too. What hangs on its fence now is a plank (src/town/whole.ts)."""
    bare = Image.open(f"{TOWN}square/boards.avif").convert("RGB")
    plank(bare, (9, 888, 503, 1002), (128, 364))
    box = (1106, 72, 1466, 164)
    im.paste(bare.crop((12, 890, 500, 1000)).resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    m = mask_of(im.size, WORDS["biology"], box, 50)
    im.paste((28, 62, 30), (0, 0), m.filter(ImageFilter.MaxFilter(5)))
    im.paste((190, 250, 110), (0, 0), m)


def signs(im, pieces):
    """The signpost of the square: a ruler, tags, something broken, and tiles."""
    # The ruler.
    clear(im, (290, 92, 600, 152), lambda a: (a[..., 2] - a[..., 0] > -30), 9, 6)
    paint(im, WORDS["geometry"], (215, 92, 680, 152), 50, (66, 128, 160), (190, 150, 92), (1, 2))
    # Five tags, a letter on each.
    for letter, x0 in zip(WORDS["tags"], (188, 290, 392, 494, 595)):
        clear(im, (x0 + 14, 274, x0 + 82, 340), light, 9, 6)
        paint(im, letter, (x0, 268, x0 + 92, 346), 54, (246, 242, 250), (66, 58, 128), (2, 3))
    # What broke is one word over its pieces.
    solid = np.asarray(pieces.filter(ImageFilter.MinFilter(3)).crop((938, 62, 1184, 142))) > 0
    gaps = im.copy()
    clear(im, (938, 62, 1184, 142), lambda a: white(a) & solid, 9, 6)
    im.paste(gaps, (0, 0), ImageChops.invert(pieces))
    paint(im, WORDS["fractions"], (872, 62, 1196, 140), 58, (250, 242, 234), (120, 34, 30), (2, 3), only=pieces)
    # Tiles: those without a letter are laid where the letters were.
    a = np.asarray(im).copy()
    step = 26.85
    for i in range(11):
        to, of = round(950 + i * step), round(842 + (i % 3) * step)
        a[250:380, to : to + 27] = a[250:380, of : of + 27]
    # Under the word there were no gaps, so between these tiles there is mortar.
    under = a[250:380, 940:1250]
    under[white(under.astype(int))] = (30, 84, 92)
    im.paste(Image.fromarray(a), (0, 0))
    paint(im, WORDS["times"], (840, 276, 1320, 352), 56, (252, 250, 244), (20, 70, 78), (2, 3), only=pieces)


def neon(im):
    """Light in glass: a wide glow, a narrow one, the tube, and white in its middle."""
    a = np.asarray(im).astype(float)
    # The board alone, darker towards its edges, as between the letters.
    plain = np.array([44, 38, 92.0]) * np.ones((im.height, im.width, 1))
    keep = np.zeros((im.height, im.width))
    keep[:, 386:] = 1
    keep[:16] = keep[-16:] = 1
    keep[:, :14] = 1
    keep = cv2.GaussianBlur(keep, (0, 0), 5)[..., None]
    plain += np.random.default_rng(1).normal(0, 2, plain.shape[:2])[..., None]
    im.paste(Image.fromarray((a * keep + plain * (1 - keep)).clip(0, 255).astype(np.uint8)), (0, 0))
    box = (24, 40, 384, 140)
    tube = mask_of(im.size, WORDS["chemistry"], box, 84, 400)
    core = mask_of(im.size, WORDS["chemistry"], box, 84, 300).filter(ImageFilter.MinFilter(3))
    glow = np.zeros((im.height, im.width))
    for wide, much in ((16, 1.5), (6, 1.1), (2, 0.6)):
        glow += cv2.GaussianBlur(np.asarray(tube) / 255, (0, 0), wide) * much
    lit = np.asarray(im).astype(float) + glow[..., None] * np.array([255, 40, 170])
    im.paste(Image.fromarray(lit.clip(0, 255).astype(np.uint8)), (0, 0))
    im.paste((255, 92, 200), (0, 0), tube)
    im.paste((255, 226, 246), (0, 0), core)


# Letters of whole tiles, 11 high. A small font that is cut into tiles loses the middle of an M.
TILES = {
    "T": ["######"] * 2 + ["..##.."] * 9,
    "I": ["##"] * 11,
    "M": ["##...##", "###.###", "#######", "#######", "##.#.##", "##.#.##"] + ["##...##"] * 5,
    "E": ["####"] * 2 + ["##.."] * 2 + ["###."] * 2 + ["##.."] * 3 + ["####"] * 2,
    "S": [".####", "#####", "##...", "##...", "####.", ".####", "...##", "...##", "...##", "#####", "####."],
    "A": [".####.", "######"] + ["##..##"] * 4 + ["######"] * 2 + ["##..##"] * 3,
    "B": ["####.", "#####", "##.##", "##.##", "####.", "####.", "##.##", "##.##", "##.##", "#####", "####."],
    "L": ["##.."] * 9 + ["####"] * 2,
    " ": ["."] * 11,
}


def tiled(word, across):
    """Which tiles are of the word."""
    rows = [".".join(TILES[c][j] for c in word) for j in range(11)]
    left = (across - len(rows[0])) // 2
    return {(left + i, j + 2) for j, row in enumerate(rows) for i, c in enumerate(row) if c == "#"}


def mosaic(im):
    """A name in tiles, as in an old station: each tile is of the word, or isn't."""
    a = np.asarray(im).copy()
    x0, y0, wide, high, across, down = 68.3, 210.3, 16.508, 14.6, 63, 16
    cell = lambda i, j: (round(x0 + i * wide), round(y0 + j * high))
    blue = lambda i, j: (lambda c: c[2] - c[0] > 50)(
        a[cell(i, j)[1] + 4 : cell(i, j)[1] + 11, cell(i, j)[0] + 4 : cell(i, j)[0] + 13].reshape(-1, 3).mean(0).astype(int)
    )
    is_blue = {(i, j): blue(i, j) for i in range(across) for j in range(down)}
    take = lambda want: [ij for ij, b in is_blue.items() if b == want]
    tile = {k: [a[y : y + 15, x : x + 17].copy() for x, y in (cell(*ij) for ij in take(k))] for k in (True, False)}
    # Only whole tiles: a blue one is as blue all over, and a pale one has no blue at its edge.
    tone = lambda t: (t[2:13, 3:15, 2].astype(int) - t[2:13, 3:15, 0]).reshape(-1)
    tile[True] = [t for t in tile[True] if (tone(t) > 30).mean() > 0.86]
    tile[False] = [t for t in tile[False] if (tone(t) > 14).mean() < 0.01 and tone(t).min() > -48]
    word = tiled(WORDS["mosaic"], across)
    pick = np.random.default_rng(5)
    for i in range(across):
        for j in range(down):
            on = (i, j) in word
            if on or is_blue[i, j] or any(is_blue.get((i + d, j + e)) for d in (-1, 0, 1) for e in (-1, 0, 1)):
                x, y = cell(i, j)
                of = tile[on]
                a[y : y + 15, x : x + 17] = of[pick.integers(len(of))]
    im.paste(Image.fromarray(a), (0, 0))


def pieces_of(place, sheet, size):
    """Where the 3D shows a picture: what lies between the pieces of a sign isn't there in the world."""
    read = """
      import { open } from "./packages/world/model/place-file.mjs";
      const all = open(process.argv[1]).parts.filter((p) => p.sheet === process.argv[2]).flatMap(({ on: [from, by], own }) =>
        Array.from(own.I, (i) => [from[0] + own.U[2 * i] * by[0], 1 - from[1] - own.U[2 * i + 1] * by[1]]));
      console.log(JSON.stringify(all));"""
    points = json.loads(
        subprocess.check_output(["node", "--input-type=module", "-e", read, f"{TOWN}{place}/place.bin", sheet])
    )
    m = Image.new("L", size, 0)
    for i in range(0, len(points), 3):
        ImageDraw.Draw(m).polygon([(x * size[0], y * size[1]) for x, y in points[i : i + 3]], fill=255)
    return m


def save(im, path):
    out = f"{TOWN}{path}.{LANGUAGE}.avif"
    im.save(out, quality=62, speed=3, subsampling="4:4:4", range="full")
    print(out, os.path.getsize(out), "was", os.path.getsize(f"{TOWN}{path}.avif"))


def main():
    look = lambda path: Image.open(f"{TOWN}{path}.avif").convert("RGB")

    def make(path, *ways):
        if len(sys.argv) > 2 and not any(path.startswith(only) for only in sys.argv[2:]):
            return
        im = look(path)
        for way in ways:
            way(im)
        save(im, path)

    make("square/boards", boards, myths, biology)
    make("square/signs", lambda im: signs(im, pieces_of("square", "signs", im.size)))
    make("square/neon", neon)
    make("times/boards", boards)
    make("times/things", mosaic)
    # The same boards stand in six streets, and a build keeps one of them.
    for street in ("fractions", "harbour", "geometry", "biology", "chemistry", "forge"):
        shutil.copy(f"{TOWN}times/boards.{LANGUAGE}.avif", f"{TOWN}{street}/boards.{LANGUAGE}.avif")
    make("countries/boards", boards, rain)
    make("countries/travel", travel)
    make("body/boards", hall)
    make("biology/cells", grown)
    make("harbour/dock", divided)
    make("harbour/stores-tall", crates)
    make("fractions/walls", lambda im: broken(im, pieces_of("fractions", "walls", im.size)))
    make("../geometry/marks", shapes)


main()
