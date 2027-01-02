"""python3 sea.py IN : the small files of the window under the sea, from what sea.mjs painted."""
import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).parents[2] / "assets/town/journey/sea"
SIZES = {
    "water-tall": (1400, 50),
    "water-wide": (2000, 50),
    "dolphin": (1024, 60),
    "blue-shark": (1024, 60),
    "whale-shark": (1536, 58),
    "grey-whale": (1536, 58),
    "jelly": (560, 62),
    "jelly-light": (420, 60),
    "floor": (1024, 52),
}
for name, (wide, quality) in SIZES.items():
    picture = Image.open(f"{sys.argv[1]}/{name}.png").convert("RGBA")
    if name not in ("jelly", "jelly-light"):
        picture = picture.convert("RGB")
    picture = picture.resize((wide, round(wide * picture.height / picture.width)), Image.LANCZOS)
    file = OUT / f"{name}.avif"
    picture.save(file, quality=quality, speed=4)
    print(name, picture.size, file.stat().st_size)
