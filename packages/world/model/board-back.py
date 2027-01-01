"""python packages/world/model/board-back.py   What the board of the clocks shows behind it, in the street of countries: the map of the globe
that stands there, printed on paper, with a pin in every city that has a clock in front. It is measured and not drawn by hand, so a
pin is where its city is. The part itself is put there by board-back.mjs."""
import tempfile

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

TOWN = "packages/world/assets/town/"
K = 2  # Drawn twice as large.
W, H = 1024 * K, 436 * K
FRAME, EDGE = 24 * K, 13 * K
NORTH, SOUTH = 82, -58
# In the order of the clocks in front: name, north, east, and on which side of the pin the name has room.
CITIES = [("ירושלים", 31.78, 35.22, 1), ("לונדון", 51.51, -0.13, -1), ("ניו יורק", 40.71, -74.01, 1), ("טוקיו", 35.68, 139.69, 1)]

# The board itself, with the frame of its front.
front = Image.open(f"{TOWN}countries/boards.webp").convert("RGB").crop((26, 323, 613, 573))
out = front.resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(3, 90, 2))
ImageDraw.Draw(out).rectangle((FRAME, FRAME, W - FRAME, H - FRAME), fill=(44, 40, 38))

# The map, as printed: a little lighter and warmer than the globe, with the grain of paper.
x0, y0, x1, y1 = FRAME + EDGE, FRAME + EDGE, W - FRAME - EDGE, H - FRAME - EDGE
m = Image.open(f"{TOWN}globe/map.webp").convert("RGB")
tall = m.height
m = m.crop((0, round((90 - NORTH) / 180 * tall), m.width, round((90 - SOUTH) / 180 * tall)))
rim = 9 * K
inner = (x0 + rim, y0 + rim, x1 - rim, y1 - rim)
paper = Image.new("RGB", (x1 - x0, y1 - y0), (236, 222, 190))
paper.paste(m.resize((inner[2] - inner[0], inner[3] - inner[1]), Image.LANCZOS), (rim, rim))
paper = Image.blend(paper, ImageChops.multiply(paper, Image.new("RGB", paper.size, (255, 238, 205))), 0.75)
paper = Image.blend(paper, Image.new("RGB", paper.size, (240, 226, 196)), 0.12)
grain = Image.effect_noise((paper.width // 3, paper.height // 3), 16).resize(paper.size, Image.BICUBIC).convert("RGB")
paper = Image.blend(paper, ImageChops.overlay(paper, grain), 0.35)
# Once it was folded.
fold = Image.new("L", paper.size, 0)
d = ImageDraw.Draw(fold)
for i in (1, 2, 3):
    d.line([(paper.width * i // 4, 0), (paper.width * i // 4, paper.height)], fill=90, width=2 * K)
d.line([(0, paper.height // 2), (paper.width, paper.height // 2)], fill=90, width=2 * K)
fold = fold.filter(ImageFilter.GaussianBlur(1.6 * K))
paper.paste(Image.new("RGB", paper.size, (92, 72, 50)), (0, 0), fold)
shadow = Image.new("L", out.size, 0)
ImageDraw.Draw(shadow).rectangle((x0 + 3 * K, y0 + 4 * K, x1 + 3 * K, y1 + 4 * K), fill=170)
out.paste(Image.new("RGB", out.size, (18, 15, 14)), (0, 0), shadow.filter(ImageFilter.GaussianBlur(3 * K)))
out.paste(paper, (x0, y0))

draw = ImageDraw.Draw(out, "RGBA")
draw.rectangle(inner, outline=(66, 52, 40, 255), width=round(1.3 * K))
at = lambda north, east: (
    inner[0] + (east + 180) / 360 * (inner[2] - inner[0]),
    inner[1] + (NORTH - north) / (NORTH - SOUTH) * (inner[3] - inner[1]),
)
# The lines that the signs of the street stand on, in the colours of those signs.
for north, colour in ((23.44, (226, 128, 52)), (-23.44, (226, 128, 52)), (66.56, (70, 116, 206)), (0, (58, 140, 66))):
    y = at(north, 0)[1]
    x = inner[0]
    while x < inner[2]:
        draw.line([(x, y), (min(x + 11 * K, inner[2]), y)], fill=(*colour, 235), width=round(1.9 * K))
        x += 17 * K if north else 11 * K

with tempfile.NamedTemporaryFile(suffix=".ttf") as f:
    font = instantiateVariableFont(TTFont("node_modules/@fontsource-variable/rubik/files/rubik-hebrew-wght-normal.woff2"), {"wght": 700})
    font.flavor = None
    font.save(f.name)
    face = ImageFont.truetype(f.name, 23 * K, layout_engine=ImageFont.Layout.BASIC)
soft = Image.new("L", out.size, 0)
words = ImageDraw.Draw(soft)
put = []
for name, north, east, side in CITIES:
    x, y = at(north, east)
    put.append((name[::-1], x, y, (x + side * 13 * K, y - 4 * K), "lm" if side > 0 else "rm"))
for word, x, y, to, anchor in put:
    words.text(to, word, font=face, fill=255, anchor=anchor, stroke_width=3 * K, stroke_fill=255)
    words.ellipse((x - 6 * K, y - 2 * K, x + 11 * K, y + 9 * K), fill=220)
out.paste(Image.new("RGB", out.size, (16, 22, 34)), (0, 0), soft.filter(ImageFilter.GaussianBlur(3 * K)).point(lambda v: round(v * 0.72)))
draw = ImageDraw.Draw(out, "RGBA")


def pin(x, y, r, colour):
    draw.ellipse((x - r, y - r, x + r, y + r), fill=colour, outline=(40, 22, 20, 255), width=round(1.2 * K))
    draw.ellipse((x - r * 0.55, y - r * 0.65, x - r * 0.02, y - r * 0.1), fill=(255, 255, 255, 190))


for word, x, y, to, anchor in put:
    draw.text(to, word, font=face, fill=(255, 250, 236, 255), anchor=anchor)
    pin(x, y, 7 * K, (214, 62, 52, 255))
for x in (x0 + 8 * K, x1 - 8 * K):
    for y in (y0 + 8 * K, y1 - 8 * K):
        pin(x, y, 5 * K, (206, 164, 82, 255))

out = out.resize((W // K, H // K), Image.LANCZOS)
out.save(f"{TOWN}countries/back.webp", quality=74, method=6)
out.save("/tmp/back.png")
