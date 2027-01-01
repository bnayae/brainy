"""python packages/world/model/rain-board.py   The sign over the gate of the rain cycle: a plank like those of the other signs, with
its own word. It goes to an empty spot of the picture of the boards of the countries, which boards.py leaves there."""
import tempfile

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont

SHEET = "packages/world/assets/town/countries/boards.webp"
WORD, SPOT = "מעגל הגשם", (657, 545, 1019, 631)
# The blue plank of the roofs, without its word: what is beside it is laid over it.
PLANK, EMPTY = (15, 759, 501, 865), (150, 360)
sheet = Image.open(SHEET).convert("RGB")
plank = sheet.crop(PLANK)
w = plank.width
left = plank.crop((60, 0, EMPTY[0] - 10, plank.height))
x, turn = EMPTY[0] - 10, True
while x < EMPTY[1]:
    piece = left.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if turn else left
    plank.paste(piece.crop((0, 0, min(piece.width, EMPTY[1] - x), piece.height)), (x, 0))
    x, turn = x + piece.width, not turn
k = 4
size = (SPOT[2] - SPOT[0], SPOT[3] - SPOT[1])
out = plank.resize((size[0] * k, size[1] * k), Image.LANCZOS)
with tempfile.NamedTemporaryFile(suffix=".ttf") as f:
    font = instantiateVariableFont(TTFont("node_modules/@fontsource-variable/rubik/files/rubik-hebrew-wght-normal.woff2"), {"wght": 700})
    font.flavor = None
    font.save(f.name)
    face = ImageFont.truetype(f.name, 56 * k, layout_engine=ImageFont.Layout.BASIC)
draw = ImageDraw.Draw(out)
at = (out.width / 2, out.height * 0.5)
draw.text((at[0] + 2 * k, at[1] + 2 * k), WORD[::-1], font=face, fill=(38, 58, 100), anchor="mm")
draw.text(at, WORD[::-1], font=face, fill=(255, 250, 236), anchor="mm")
sheet.paste(out.resize(size, Image.LANCZOS), SPOT[:2])
sheet.save(SHEET, quality=84, method=6)
print([SPOT[0] / 1024, 1 - SPOT[3] / 1024, SPOT[2] / 1024, 1 - SPOT[1] / 1024])
