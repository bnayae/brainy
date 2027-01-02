"""The suitcase of the journey and the stickers it is given, in one picture.

  python3 case.py SUITCASE.png OUT.avif

The suitcase was painted for the journey, and what is on a sticker is our own landscape of that country. The top of the
picture is the suitcase, and the six stickers stand under it in two rows, in the order of packages/world/src/journey/case.ts.
"""
import sys
from pathlib import Path

from PIL import Image, ImageFilter

TOWN = Path(__file__).resolve().parents[2] / "assets/town"
# Each with how much nearer one looks than all of its landscape, and at which part of it.
LANDS = {
    "egypt": (1.5, 0.66, 0.46), "tanzania": (1.5, 0.5, 0.5), "japan": (1.4, 0.62, 0.5),
    "peru": (1.5, 0.5, 0.5), "brazil": (1.5, 0.5, 0.5), "iceland": (1.3, 0.4, 0.5),
}
# Brazil is seen from its bay.
LOOK = {"brazil": "bay"}
WIDE, HIGH = 480, 392
STICKER = 160, 118


def solid(im):
    """What is under the clear part gets the colour beside it, or the edge is seen in the wrong one."""
    clear = im.getchannel("A").point(lambda a: 255 if a > 250 else 0).filter(ImageFilter.MinFilter(5))
    out = Image.composite(im.convert("RGB"), Image.new("RGB", im.size, (70, 38, 24)), clear)
    near = out.filter(ImageFilter.GaussianBlur(4))
    out = Image.composite(out, near, clear).convert("RGBA")
    out.putalpha(im.getchannel("A"))
    return out


case = solid(Image.open(sys.argv[1]).convert("RGBA")).resize((WIDE, HIGH), Image.LANCZOS)
sheet = Image.new("RGBA", (WIDE, HIGH + 2 * STICKER[1]), (70, 38, 24, 255))
sheet.paste(case, (0, 0))
for i, (land, (near, fx, fy)) in enumerate(LANDS.items()):
    far = Image.open(next((TOWN / f"globe-{land}").glob(LOOK.get(land, "far") + ".*"))).convert("RGBA")
    side = min(far.width, far.height * STICKER[0] / STICKER[1]) / near
    high = side * STICKER[1] / STICKER[0]
    x = min(max(far.width * fx - side / 2, 0), far.width - side)
    y = min(max(far.height * fy - high / 2, 0), far.height - high)
    part = far.crop((round(x), round(y), round(x + side), round(y + high))).resize(STICKER, Image.LANCZOS)
    sheet.paste(part, (i % 3 * STICKER[0], HIGH + i // 3 * STICKER[1]))
sheet.save(sys.argv[2], quality=62, speed=2)
sheet.save("/tmp/case.png")
