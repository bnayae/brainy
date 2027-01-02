"""python packages/world/model/race-board.py   The sign over the gate of the race by ear: the blue plank of the other signs, and
on it an ear that hears, and a way that parts in two. There is no word on it, as on that of the mirrors (mirrors-board.py). It
goes to an empty spot of the picture of the boards of the street of languages."""
from PIL import Image, ImageDraw

SHEET = "packages/world/assets/town/languages/boards.avif"
SPOT = (657, 645, 1019, 731)
# The blue plank of the rooftops, without its word: what is beside it is laid over it.
PLANK, EMPTY = (12, 756, 504, 868), (140, 348)
CREAM, DARK = (255, 246, 224), (28, 48, 84)
K = 4

sheet = Image.open(SHEET).convert("RGB")
plank = sheet.crop(PLANK)
whole = plank.copy()
left = plank.crop((40, 0, EMPTY[0] - 10, plank.height))
x, turn = EMPTY[0] - 10, True
while x < EMPTY[1]:
    piece = left.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if turn else left
    plank.paste(piece.crop((0, 0, min(piece.width, EMPTY[1] - x), piece.height)), (x, 0))
    x, turn = x + piece.width, not turn
# It goes over softly into what was there.
soft = Image.new("L", plank.size, 0)
for i in range(46):
    soft.paste(round(255 * i / 45), (EMPTY[1] - 46 + i + 30, 0, EMPTY[1] - 45 + i + 30, plank.height))
soft.paste(255, (EMPTY[1] + 30, 0, plank.width, plank.height))
plank.paste(piece.crop((piece.width - 30, 0, piece.width, piece.height)), (EMPTY[1], 0))
plank.paste(whole, (0, 0), soft)
size = (SPOT[2] - SPOT[0], SPOT[3] - SPOT[1])
out = plank.resize((size[0] * K, size[1] * K), Image.LANCZOS)
draw = ImageDraw.Draw(out)


def curve(a, b, c, d, n=40):
    """A curve from a to d, drawn to b and c on its way."""
    for i in range(n + 1):
        t, s = i / n, 1 - i / n
        yield tuple(s**3 * p + 3 * s * s * t * q + 3 * s * t * t * r + t**3 * u for p, q, r, u in zip(a, b, c, d))


def line(points, wide, colour):
    r = wide * K / 2
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        n = max(1, round(max(abs(bx - ax), abs(by - ay)) * K))
        for i in range(n + 1):
            px, py = (ax + (bx - ax) * i / n) * K, (ay + (by - ay) * i / n) * K
            draw.ellipse((px - r, py - r, px + r, py + r), fill=colour)


def path(*curves):
    return [p for c in curves for p in curve(*c)]


X, Y = 96, 43
ear = [
    path(
        ((X - 17, Y - 6), (X - 18, Y - 34), (X + 22, Y - 34), (X + 19, Y - 4)),
        ((X + 19, Y - 4), (X + 17, Y + 8), (X + 5, Y + 10), (X + 4, Y + 20)),
        ((X + 4, Y + 20), (X + 2, Y + 32), (X - 15, Y + 30), (X - 14, Y + 17)),
    ),
    path(
        ((X - 8, Y - 7), (X - 7, Y - 20), (X + 11, Y - 20), (X + 9, Y - 5)),
        ((X + 9, Y - 5), (X + 7, Y + 3), (X - 3, Y + 3), (X - 2, Y + 12)),
    ),
]
# Two waves that come to it.
waves = [
    path(((x, Y - 11 - i * 5), (x + 6 + i, Y - 4), (x + 6 + i, Y + 4), (x, Y + 11 + i * 5)))
    for i, x in enumerate((X + 31, X + 43))
]
# The way, its two sides, and a head of an arrow on each.
W = 262
way = [[(W, Y + 29), (W, Y + 12)]]
for s in (-1, 1):
    way.append(path(((W, Y + 12), (W, Y - 4), (W + s * 26, Y + 2), (W + s * 30, Y - 20))))
    way.append([(W + s * 30 - 11, Y - 12), (W + s * 30, Y - 24), (W + s * 30 + 11, Y - 12)])
for grows, colour in ((4.6, DARK), (0, CREAM)):
    for p in ear:
        line(p, 5.4 + grows, colour)
    for p in waves:
        line(p, 5 + grows, colour)
    for p in way:
        line(p, 7 + grows, colour)

sheet.paste(out.resize(size, Image.LANCZOS), SPOT[:2])
sheet.save(SHEET, quality=75, speed=3)
print([round(v, 4) for v in (SPOT[0] / 1024, 1 - SPOT[3] / 1024, SPOT[2] / 1024, 1 - SPOT[1] / 1024)])
