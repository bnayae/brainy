"""python tower.py OUT   The glass front of the far towers, drawn by rule: 12 windows by 30 floors, dark ink between them and a light here and there."""
import sys, random
from PIL import Image, ImageDraw, ImageFilter
W, H = 1024, 2048; r = random.Random(8); im = Image.new("RGB", (W, H), "#23263a"); d = ImageDraw.Draw(im); a, h = W / 12, H / 30
for j in range(30):
    d.rectangle((0, j * h, W, j * h + h * .20), fill="#7f86a6"); d.line((0, j * h, W, j * h), fill="#1d1e2e", width=4)
    for i in range(12):
        lit = r.random() < .13; c = r.choice(("#f6cf83", "#eebc6c", "#f9dfa6")) if lit else r.choice(("#56648a", "#4c5a80", "#617098", "#6d7da6")); x, y = i * a + 5, j * h + h * .24; d.rectangle((x, y, x + a - 10, j * h + h - 3), fill=c)
        if not lit and r.random() < .5: d.polygon([(x + a * .2, y), (x + a * .55, y), (x + a * .25, j * h + h - 3), (x, j * h + h - 3), (x, y + h * .4)], fill=r.choice(("#7486b0", "#6a7ca8")))
        if lit: d.rectangle((x, j * h + h * .74, x + a - 10, j * h + h - 3), fill="#d79a55")
im.filter(ImageFilter.GaussianBlur(.8)).save(sys.argv[1], quality=90)
