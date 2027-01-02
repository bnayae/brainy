"""python packages/world/model/potions-board.py FONT   The sign over the gate of the room of potions: the violet plank of the
other signs with its own word. FONT: Rubik with Hebrew letters, as a file. It goes to an empty spot of the picture of the boards
of the street of chemistry, and prints where that is."""
import sys

from PIL import Image, ImageDraw, ImageFont

SHEET = "packages/world/assets/town/chemistry/boards.avif"
SPOT = (656, 600, 1018, 684)
PLANK, EMPTY = (524, 756, 1016, 868), (140, 352)
sheet = Image.open(SHEET).convert("RGB")
plank = sheet.crop(PLANK)
left = plank.crop((40, 0, EMPTY[0] - 4, plank.height))
x, turn = EMPTY[0] - 4, True
while x < EMPTY[1]:
    piece = left.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if turn else left
    plank.paste(piece.crop((0, 0, min(piece.width, EMPTY[1] - x), piece.height)), (x, 0))
    x, turn = x + piece.width, not turn
# The last piece melts into the end of the plank.
end = sheet.crop(PLANK).crop((EMPTY[1], 0, EMPTY[1] + 40, plank.height)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
fade = Image.linear_gradient("L").rotate(90).resize(end.size)
plank.paste(end, (EMPTY[1] - 40, 0), fade)
k = 4
size = (SPOT[2] - SPOT[0], SPOT[3] - SPOT[1])
out = plank.resize((size[0] * k, size[1] * k), Image.LANCZOS)
draw = ImageDraw.Draw(out)
font = ImageFont.truetype(sys.argv[1], 52 * k, layout_engine=ImageFont.Layout.BASIC)
font.set_variation_by_axes([700])
word = "השיקויים"[::-1]
at = (out.width / 2, out.height * 0.49)
draw.text((at[0] + 2 * k, at[1] + 2 * k), word, font=font, fill=(58, 34, 74), anchor="mm")
draw.text(at, word, font=font, fill=(255, 244, 224), anchor="mm")
sheet.paste(out.resize(size, Image.LANCZOS), SPOT[:2])
sheet.save(SHEET, quality=65, speed=0)
sheet.crop((640, 590, 1024, 700)).resize((1152, 330)).save("/tmp/t.png")
print([round(v, 4) for v in (SPOT[0] / 1024, 1 - SPOT[3] / 1024, SPOT[2] / 1024, 1 - SPOT[1] / 1024)])
