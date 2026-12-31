"""python ring.py OUT   A twelfth of the paving round the fountain, rolled out straight: the ring is drawn once and laid twelve times. Up is out from the middle, from 7.485 to 11.015 m."""
import sys, random
from PIL import Image, ImageDraw
W, H, k = 4.712, 3.53, 292; r = random.Random(3); im = Image.new("RGB", (round(W * k), round(H * k)), "#6b5f63"); d = ImageDraw.Draw(im); Y = lambda q: (11.015 - q) * k
def row(q0, q1, n, col, off=0):
    d.rectangle((0, Y(q1), im.width, Y(q0)), fill="#2a272d")
    for i in range(-1, n + 1): m, w = r.uniform(.86, 1.06), r.uniform(-.03, .03); c = tuple(min(255, int(int(col[j:j + 2], 16) * m * (1 + w * (3 - j) / 2))) for j in (1, 3, 5)); d.rectangle(((i + off) * im.width / n + 3, Y(q1) + 3, (i + off + 1) * im.width / n - 3, Y(q0) - 3), fill=c)
for j in range(17): row(7.485 + j * .21, 7.485 + (j + 1) * .21, 11, "#a08f92", .5 * (j % 2))
row(7.6, 8.0, 8, "#d8cfc0"); row(9.8, 10.6, 6, "#4f535e"); row(10.6, 10.9, 8, "#d8cfc0")
x = im.width / 2; d.rectangle((x - .17 * k, Y(9.8), x + .17 * k, Y(8.0)), fill="#2a272d"); [d.rectangle((x - .17 * k + 3, Y(8 + (i + 1) * .45) + 3, x + .17 * k - 3, Y(8 + i * .45) - 3), fill="#d8cfc0") for i in range(4)]
im.save(sys.argv[1], quality=93); print(im.size)
if len(sys.argv) > 2:                                                           # and the plain bricks beside it: 4.2 m, one side goes on in the other
    n = 1376; im = Image.new("RGB", (n, n), "#2a272d"); d = ImageDraw.Draw(im); a, h = n / 10, n / 20
    for j in range(20):
        C = []
        for i in range(10): m, w = r.uniform(.84, 1.06), r.uniform(-.03, .03); C.append(tuple(min(255, int(q * m * (1 + w * (1 - z)))) for z, q in enumerate((160, 143, 146))))
        for i in range(-1, 11): x = (i + .5 * (j % 2)) * a; d.rectangle((x + 3, j * h + 3, x + a - 3, (j + 1) * h - 3), fill=C[i % 10])
    im.save(sys.argv[2], quality=93)
