"""python packages/world/model/mirrors-board.py LIPS.png   The sign over the gate of the two mirrors: a plank like those of the
other signs, and on it two small round mirrors with a mouth in each. There is no word on it, because nothing is written in the
street of languages before one chose a language. LIPS.png is two mouths beside each other, 420 dots each, as the mouth of
packages/world/src/mouth draws them. It goes to an empty spot of the picture of the boards of that street."""
import sys

from PIL import Image, ImageDraw

SHEET = "packages/world/assets/town/languages/boards.avif"
SPOT = (657, 545, 1019, 631)
# The orange plank of the square, without its word: what is beside it is laid over it.
PLANK, EMPTY = (521, 891, 1006, 999), (140, 350)
sheet = Image.open(SHEET).convert("RGB")
plank = sheet.crop(PLANK)
w = plank.width
# Its left end isn't drawn whole, so it takes the other one.
plank.paste(plank.crop((w - 46, 0, w, plank.height)).transpose(Image.Transpose.FLIP_LEFT_RIGHT), (0, 0))
left = plank.crop((50, 0, EMPTY[0] - 10, plank.height))
x, turn = EMPTY[0] - 10, True
while x < EMPTY[1]:
    piece = left.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if turn else left
    plank.paste(piece.crop((0, 0, min(piece.width, EMPTY[1] - x), piece.height)), (x, 0))
    x, turn = x + piece.width, not turn
k = 4
size = (SPOT[2] - SPOT[0], SPOT[3] - SPOT[1])
out = plank.resize((size[0] * k, size[1] * k), Image.LANCZOS)
draw = ImageDraw.Draw(out)
lips = Image.open(sys.argv[1]).convert("RGB")
r = 35 * k
for n, at in enumerate((size[0] * 0.33 * k, size[0] * 0.67 * k)):
    y = out.height / 2
    for wide, colour in ((6, (74, 40, 18)), (4.6, (214, 150, 62)), (2.2, (255, 214, 128)), (1, (96, 54, 24))):
        q = r + wide * k
        draw.ellipse((at - q, y - q, at + q, y + q), fill=colour)
    face = lips.crop((n * 420 + 40, 0, n * 420 + 380, 340)).resize((2 * r, 2 * r), Image.LANCZOS)
    mask = Image.new("L", face.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, 2 * r, 2 * r), fill=255)
    out.paste(face, (round(at - r), round(y - r)), mask)
sheet.paste(out.resize(size, Image.LANCZOS), SPOT[:2])
sheet.save(SHEET, quality=75, speed=3)
print([round(v, 4) for v in (SPOT[0] / 1024, 1 - SPOT[3] / 1024, SPOT[2] / 1024, 1 - SPOT[1] / 1024)])
