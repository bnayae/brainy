"""python packages/world/model/states-board.py   The sign over the gate of the journey on the mountain: a plank like those of
the other signs, and on it ice, water and vapour, from side to side. There is no word on it, so it is the same in every language.
It is a picture of its own (packages/world/assets/town/chemistry/journey.avif), because the boards are shared by six streets."""
import math

from PIL import Image, ImageDraw

SHEET, OUT = "packages/world/assets/town/square/boards.avif", "packages/world/assets/town/chemistry/journey.avif"
# The blue plank of the square, without its word: what is beside it is laid over it.
PLANK, EMPTY, SIZE = (12, 757, 500, 865), (140, 352), (480, 112)
CREAM, SHADE, K = (255, 250, 236), (44, 66, 112), 4
plank = Image.open(SHEET).convert("RGB").crop(PLANK)
left = plank.crop((50, 0, EMPTY[0] - 10, plank.height))
x, turn = EMPTY[0] - 10, True
while x < EMPTY[1]:
    piece = left.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if turn else left
    plank.paste(piece.crop((0, 0, min(piece.width, EMPTY[1] - x), piece.height)), (x, 0))
    x, turn = x + piece.width, not turn
# The last piece melts into the end of the plank.
end = Image.open(SHEET).convert("RGB").crop(PLANK).crop((EMPTY[1], 0, EMPTY[1] + 60, plank.height))
over = left.resize((60, plank.height))
plank.paste(Image.composite(end, over, Image.linear_gradient("L").rotate(90).resize(end.size)), (EMPTY[1], 0))
out = plank.resize((SIZE[0] * K, SIZE[1] * K), Image.LANCZOS)
ink = Image.new("L", out.size, 0)
draw = ImageDraw.Draw(ink)


def line(points, wide):
    """A line with round ends."""
    points = [(px * K, py * K) for px, py in points]
    draw.line(points, fill=255, width=round(wide * K), joint="curve")
    for px, py in points:
        r = wide * K / 2
        draw.ellipse((px - r, py - r, px + r, py + r), fill=255)


def ice(cx, cy, r):
    for i in range(6):
        a = math.radians(60 * i + 30)
        way = lambda far, turn=0: (cx + far * math.cos(a + turn), cy + far * math.sin(a + turn))
        line([(cx, cy), way(r)], 5)
        knee = way(r * 0.56)
        for side in (-1, 1):
            b = a + side * math.radians(52)
            line([knee, (knee[0] + r * 0.36 * math.cos(b), knee[1] + r * 0.36 * math.sin(b))], 4.4)


def water(cx, cy, r):
    """A drop: its sides come down from the tip and go over into the round of it."""
    at = []
    for i in range(121):
        t = math.tau * i / 120
        wide = math.sin(t) * math.sin(t / 2) ** 1.5
        at.append(((cx + r * 0.84 * wide) * K, (cy - r * math.cos(t)) * K))
    draw.polygon(at, fill=255)


def vapour(cx, cy, r):
    for i in (-1, 0, 1):
        high = r * (1 if i == 0 else 0.78)
        line([(cx + i * r * 0.62 + r * 0.17 * math.sin(v / 24 * math.tau), cy + high * (1 - v / 12)) for v in range(25)], 5.6)


mid = SIZE[1] / 2 - 1
ice(SIZE[0] * 0.24, mid, 33)
water(SIZE[0] * 0.5, mid, 33)
vapour(SIZE[0] * 0.76, mid, 31)
out.paste(SHADE, (3 * K, 3 * K), ink)
out.paste(CREAM, (0, 0), ink)
# The light in the drop.
shine = ImageDraw.Draw(out)
c = (SIZE[0] * 0.5 * K, (mid + 12) * K)
shine.arc((c[0] - 14 * K, c[1] - 14 * K, c[0] + 14 * K, c[1] + 14 * K), 95, 165, fill=(120, 164, 214), width=4 * K)
out = out.resize(SIZE, Image.LANCZOS)
out.save(OUT, quality=75, speed=3)
out.save("/tmp/board.png")
