"""python packages/world/model/body/boards.py   The planks over the two gates between the living garden and the hall of skeletons, one
under the other: wood like that of the other signs, each with its own word. Both places take them from this one small picture."""
import tempfile

import numpy as np
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont

TOWN = "packages/world/assets/town/"
SIZE, EDGE = (512, 256), 8
# The plank of the fields without its word: what is beside the word is laid over it.
PLANK, EMPTY = (9, 890, 501, 1001), (132, 364)
# What is written, how its wood is coloured (red, green and blue from the light of the green one), and the shade of the word.
BOARDS = [
    ("היכל השלדים", [(0.10, 1.02), (0.02, 0.56), (0.02, 0.46)], (104, 30, 24)),
    ("הגן החי", None, (26, 54, 26)),
]
plank = Image.open(f"{TOWN}biology/boards.avif").convert("RGB").crop(PLANK)
left = plank.crop((60, 0, EMPTY[0] - 6, plank.height))
whole = plank.copy()
x, turn = EMPTY[0] - 6, True
while x < EMPTY[1] + 90:
    piece = left.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if turn else left
    plank.paste(piece.crop((0, 0, min(piece.width, EMPTY[1] + 90 - x), piece.height)), (x, 0))
    x, turn = x + piece.width, not turn
# Behind the word the laid wood goes over into what was there.
ease = Image.new("L", plank.size, 0)
ease.paste(Image.linear_gradient("L").rotate(90).resize((90, plank.height)), (EMPTY[1], 0))
ease.paste(255, (EMPTY[1] + 90, 0, *plank.size))
plank.paste(whole, (0, 0), ease)
with tempfile.NamedTemporaryFile(suffix=".ttf") as f:
    font = instantiateVariableFont(TTFont("node_modules/@fontsource-variable/rubik/files/rubik-hebrew-wght-normal.woff2"), {"wght": 700})
    font.flavor = None
    font.save(f.name)
    face = ImageFont.truetype(f.name, 66 * 4, layout_engine=ImageFont.Layout.BASIC)
sheet = Image.new("RGB", SIZE, (70, 52, 46))
for n, (word, wood, shade) in enumerate(BOARDS):
    out = plank
    if wood:
        light = np.asarray(plank.convert("L")).astype(float) / 255
        tone = np.clip((light - 0.12) / 0.48, 0, 1.25)
        out = Image.fromarray((np.clip(np.stack([a + (b - a) * tone for a, b in wood], -1), 0, 1) * 255).astype(np.uint8))
    size = (SIZE[0] - 2 * EDGE, SIZE[1] // 2 - 2 * EDGE + 4)
    out = out.resize((size[0] * 4, size[1] * 4), Image.LANCZOS)
    draw = ImageDraw.Draw(out)
    at = (out.width / 2, out.height * 0.5)
    draw.text((at[0] + 9, at[1] + 9), word[::-1], font=face, fill=shade, anchor="mm")
    draw.text(at, word[::-1], font=face, fill=(255, 250, 236), anchor="mm")
    sheet.paste(out.resize(size, Image.LANCZOS), (EDGE, n * SIZE[1] // 2 + EDGE - 2))
sheet.save(f"{TOWN}body/boards.avif", quality=62, speed=3, subsampling="4:4:4", range="full")
sheet.save("/tmp/z.png")
