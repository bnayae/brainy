"""python packages/world/model/pictures-in.py en   The pictures of the streets, with the signs of another language.

arrivals.mjs takes them again with these signs (LANGUAGE=en). On the near map only the sign is new then: all around it stays
what the map has now, so that both languages look at the same street. What is seen through a gate comes out of the picture
of whoever arrives there, where that one shows the sign as well.
"""
import os, sys
from PIL import Image, ImageFilter

LANGUAGE = sys.argv[1]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/")
# Around each sign, in points of the picture.
MAPS = {
    "biology": [(741, 470, 866, 536)],
    "chemistry": [(140, 815, 430, 975)],
    "countries": [(140, 620, 420, 830), (285, 830, 395, 895), (325, 215, 425, 290), (540, 425, 660, 485), (600, 1085, 690, 1145)],
    "fractions": [(176, 480, 345, 580)],
    "times": [(115, 290, 375, 480)],
}
# From what part of the picture of arriving: 1024 by 576 of it.
VIEWS = {"biology": ".avif", "chemistry": ".webp", "countries": ".avif", "times": ".avif"}


def main():
    for name, boxes in MAPS.items():
        new = f"{ROOT}town/maps/{name}.{LANGUAGE}.webp"
        had, now = Image.open(f"{ROOT}town/maps/{name}.webp").convert("RGB"), Image.open(new).convert("RGB")
        much = Image.new("L", had.size, 0)
        for box in boxes:
            much.paste(255, box)
        had.paste(now, (0, 0), much.filter(ImageFilter.GaussianBlur(4)))
        had.save(new, quality=72, method=6)
    for name, kind in VIEWS.items():
        seen = Image.open(f"{ROOT}ways/to/{name}.{LANGUAGE}{kind}").convert("RGB")
        w, h = seen.size
        high = round(w * 9 / 16)
        seen.crop((0, h // 7, w, h // 7 + high)).resize((1024, 576), Image.LANCZOS).save(f"{ROOT}town/views/{name}.{LANGUAGE}.webp", quality=74, method=6)
        if kind == ".avif":
            seen.save(f"{ROOT}ways/to/{name}.{LANGUAGE}{kind}", quality=58, speed=2)


main()
