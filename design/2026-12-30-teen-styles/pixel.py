import numpy as np, math
from PIL import Image, ImageDraw
W, H = 150, 188; PAL = [tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) for h in "0a0820 17103f 2a1a6e 46279e 6d38d6 a35cff ff2f6e c01a63 7a1258 ff7a9c ff8a2a ffc21f fff0a0 19e6ff 1496d8 125a9e e8fbff b9b3e6 7d74bd 4a4186 ff4fd0 211a52 0f3f6e d9804a".split()]
def quant(a, dith=0.0):
    P = np.array(PAL, float); h, w = a.shape[:2]; B = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47; a = a + np.tile(B, (h // 4 + 1, w // 4 + 1))[:h, :w, None] * dith; w3 = np.array([.55, 1.0, .45]); d = (((a[:, :, None] - P) ** 2) * w3).sum(-1); return P[d.argmin(-1)]
y, x = np.mgrid[0:H, 0:W]; t = y / H; g = np.stack([np.interp(t, [0, .35, .62, .80], [10, 42, 160, 255]), np.interp(t, [0, .35, .62, .80], [8, 22, 40, 120]), np.interp(t, [0, .35, .62, .80], [32, 110, 170, 110])], -1); bg = Image.fromarray(quant(g, 46).astype("uint8")); d = ImageDraw.Draw(bg); r = np.random.RandomState(5)
for i in range(46): X, Y = r.randint(W), r.randint(70); d.point((X, Y), PAL[16] if i % 3 else PAL[13])
d.ellipse((88, 24, 128, 64), fill=PAL[11]); [d.line((86, Y, 130, Y), fill=c) for Y, c in ((50, PAL[3]), (55, PAL[3]), (56, PAL[3]), (60, PAL[4]), (61, PAL[4]))]
for lay, (c, hi, lo, hh) in enumerate(((PAL[3], PAL[4], 95, 40), (PAL[2], PAL[3], 112, 52), (PAL[1], PAL[21], 132, 62))):
    X = -r.randint(8)
    while X < W:
        w = r.randint(12, 26); top = lo - r.randint(hh); d.rectangle((X, top, X + w - 2, H), fill=c); d.line((X, top, X, H), fill=hi); d.line((X, top, X + w - 2, top), fill=hi)
        if r.rand() < .5: d.line((X + w // 2, top - r.randint(4, 12), X + w // 2, top), fill=hi)
        if r.rand() < .35: d.polygon([(X, top), (X + w // 2, top - w // 2), (X + w - 2, top)], fill=c)
        for wy in range(top + 4, H, 5):
            for wx in range(X + 3, X + w - 4, 4):
                if r.rand() < (.30, .32, .26)[lay]: d.rectangle((wx, wy, wx + 1, wy + 1), fill=PAL[(11, 10, 13, 20)[r.randint(4)]] if lay else PAL[5])
        X += w + r.randint(0, 3)
# rooftops he flies over
d.rectangle((0, 168, W, H), fill=PAL[0]); d.line((0, 168, W, 168), fill=PAL[13]); d.line((0, 169, W, 169), fill=PAL[15])
for X in range(0, W, 9): d.line((X, 176, X + 4, 176), fill=PAL[4])
im = Image.open("rider.png").convert("RGBA"); n = 142; im = im.crop((40, 20, 980, 960)); a = np.asarray(im).astype(float); k = a.shape[0] / n
big = np.asarray(Image.fromarray((np.dstack([a[..., :3] * a[..., 3:] / 255, a[..., 3]])).astype("uint8")).resize((n, n), Image.BOX)).astype(float); al = big[..., 3] > 118; c = np.where(al[..., None], big[..., :3] * 255 / np.maximum(big[..., 3:], 1), 0); c = np.clip((c - 128) * 1.18 + 134, 0, 255); q = quant(c, 10)
from scipy.ndimage import binary_dilation as dil
edge = dil(al, np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]])) & ~al; sp = np.zeros((n, n, 4), "uint8"); sp[al] = np.dstack([q, np.full((n, n), 255)])[al]; sp[edge] = (*PAL[0], 255); sp = Image.fromarray(sp); at = (4, 26)
for i, (X, Y, L_) in enumerate(((2, 118, 22), (0, 128, 14), (6, 140, 30), (118, 122, 20), (126, 134, 24), (0, 150, 24))): d.line((X, Y, X + L_, Y), fill=PAL[13 if i % 2 else 16])
bg.paste(sp, at, sp); bg.save("pixel-small.png"); bg.resize((W * 8, H * 8), Image.NEAREST).save("pixel.png")
