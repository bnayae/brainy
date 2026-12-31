"""python packages/world/model/tablet.py   The sign over the gate of the forge: a slab of the marble of its own painting, with a word cut
into it and filled with bronze. It goes to an empty spot of the picture of the boards in the square, which boards.py leaves there."""
import tempfile
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

TOWN = "packages/world/assets/town"
WORD, SPOT = "מיתולוגיה", (650, 536, 1018, 700)
marble = Image.open(f"{TOWN}/forge/talos.webp").convert("RGB")
k = 4
w, h = (SPOT[2] - SPOT[0]) * k, (SPOT[3] - SPOT[1]) * k
# The slab with its frame: the corners stay as they are, and only what is between them gets longer.
slab = marble.crop((1640, 138, 1898, 356))
edge, side = 40, h * 40 // slab.height
out = Image.new("RGB", (w, h))
xs = [(0, edge, 0, side), (edge, slab.width - edge, side, w - side), (slab.width - edge, slab.width, w - side, w)]
ys = [(0, edge, 0, side), (edge, slab.height - edge, side, h - side), (slab.height - edge, slab.height, h - side, h)]
for x0, x1, a0, a1 in xs:
    for y0, y1, b0, b1 in ys:
        out.paste(slab.crop((x0, y0, x1, y1)).resize((a1 - a0, b1 - b0), Image.LANCZOS), (a0, b0))
with tempfile.NamedTemporaryFile(suffix=".ttf") as f:
    font = instantiateVariableFont(TTFont("node_modules/@fontsource-variable/rubik/files/rubik-hebrew-wght-normal.woff2"), {"wght": 700})
    font.flavor = None
    font.save(f.name)
    face = ImageFont.truetype(f.name, 74 * k, layout_engine=ImageFont.Layout.BASIC)
word = Image.new("L", (w, h))
ImageDraw.Draw(word).text((w / 2, h * 0.5), WORD[::-1], font=face, fill=255, anchor="mm")
move = lambda m, d: ImageChops.offset(m, d, d)
soft = lambda m, r: m.filter(ImageFilter.GaussianBlur(r))
out.paste((255, 250, 236), mask=ImageChops.subtract(move(word, 2 * k), word))
bronze = Image.new("RGB", (w, h), (150, 88, 38))
bronze.paste((196, 126, 58), mask=move(word, 2 * k))
bronze.paste((62, 34, 22), mask=ImageChops.subtract(word, soft(move(word, 3 * k), k)))
out.paste(bronze, mask=word)
out = out.resize((w // k, h // k), Image.LANCZOS)
sheet = Image.open(f"{TOWN}/square/boards.webp").convert("RGB")
sheet.paste(out, SPOT[:2])
sheet.save(f"{TOWN}/square/boards.webp", quality=84, method=6)
print([SPOT[0] / 1024, 1 - SPOT[3] / 1024, SPOT[2] / 1024, 1 - SPOT[1] / 1024])
