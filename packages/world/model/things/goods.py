"""The flat pictures of the first sixteen things, for the circles of the letters and the library: goods.avif.

    node page.mjs goods /tmp/goods.png && python3 goods.py /tmp/goods.png
"""

import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).parents[2] / "assets/town/languages/goods.avif"
ACROSS, CELL = 4, 264

all_ = Image.open(sys.argv[1]).convert("RGBA")
side = all_.width // ACROSS
out = Image.new("RGBA", (ACROSS * CELL, ACROSS * CELL))
for i in range(ACROSS * ACROSS):
    x, y = i % ACROSS, i // ACROSS
    one = all_.crop((x * side, y * side, (x + 1) * side, (y + 1) * side))
    one = one.crop(one.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
    # Each of them fills its square.
    k = min(0.93 * CELL / max(one.size), 0.5)
    one = one.resize((round(one.width * k), round(one.height * k)), Image.LANCZOS)
    out.alpha_composite(one, (x * CELL + (CELL - one.width) // 2, y * CELL + (CELL - one.height) // 2))
out.save(OUT, quality=62, speed=2)
