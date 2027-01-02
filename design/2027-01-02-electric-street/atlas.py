"""python atlas.py : the painted pieces of the electric street on one picture, packages/world/assets/town/electric/street.avif.

parts-1.webp and parts-2.webp are the paintings, each thing seen exactly from the front. `RECTS` says what is taken from them, and
where it lies on the picture: ../../packages/world/model/electric.mjs reads it from rects.json.
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + "/../../packages/world/assets/town/electric"
WIDE, HIGH = 2048, 1856
# name: painting, x, y, wide and high there, how large it is here, and where it lies here
RECTS = {
    "wall": (1, 46, 54, 1182, 576, 1.0, 4, 4),
    "meter": (1, 1300, 56, 610, 672, .62, 1196, 4),
    "shop": (1, 1952, 52, 716, 580, .62, 1584, 4),
    "bridge": (1, 52, 690, 1842, 646, .66, 4, 592),
    "tower": (2, 12, 20, 536, 1488, .5, 1232, 432),
    "clock": (2, 552, 32, 616, 616, .5, 4, 1040),
    "lit": (2, 1350, 48, 260, 1464, .68, 1860, 432),
    "dark": (2, 1730, 48, 260, 1464, .68, 1676, 432),
}


def alone(a):
    """The plain ground between the things takes the colour of the thing beside it, so that no light line shows at an edge."""
    near = np.abs(a.astype(int) - 218).max(2) < 15
    label, n = nd.label(near)
    sizes = nd.sum(near, label, range(1, n + 1))
    ground = np.isin(label, [i + 1 for i, s in enumerate(sizes) if s > 2500 and np.median(np.ptp(a[label == i + 1].reshape(-1, 3).astype(int), axis=1)) < 5])
    ground = nd.binary_dilation(ground, iterations=3)
    _, (y, x) = nd.distance_transform_edt(ground, return_indices=True)
    return a[y, x], ground


def evening(a, name):
    """The bridge and the tower of the drawing stand in the evening: dark red brick whose joints are a little darker than it, grey stone
    that no lamp turns to gold, and a railing of black iron. The painting has light joints, which the lamps would light up."""
    b = a.astype(float) / 255; L = b @ [.3, .59, .11]
    red = nd.gaussian_filter(np.clip((b[..., 0] - b[..., 2] - .10) / .10, 0, 1), 5); red = np.clip((red - .25) / .3, 0, 1)[..., None]
    calm = np.stack([nd.median_filter(b[..., c], 15) for c in range(3)], -1); off = (L - calm @ [.3, .59, .11])[..., None]
    # A dark line stays, and a light one becomes a soft dark one.
    brick = calm * ([1.06, .90, .86] if name == "tower" else [.98, .84, .82]) * (1 + np.where(off < 0, off * .5, -off * (1.9 if name == "tower" else 1.1)))
    stone = (b * .45 + L[..., None] * .55) * ([.80, .74, .80] if name == "tower" else [.62, .58, .62])
    return (np.clip(brick * red + stone * (1 - red), 0, 1) * 255).astype(np.uint8)


def sign(text, wide, high, letters, frame, size):
    """A sign of glass tubes, as it is when it is lit. The street takes its light away when the power is off."""
    import io
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    from PIL import ImageDraw, ImageFilter, ImageFont
    font = instantiateVariableFont(TTFont(HERE + "/../../node_modules/@fontsource-variable/fredoka/files/fredoka-hebrew-wght-normal.woff2"), {"wght": 500})
    font.flavor = None; ttf = io.BytesIO(); font.save(ttf); k = 4
    def face(s): ttf.seek(0); return ImageFont.truetype(ttf, s * k)
    im = Image.new("RGB", (wide * k, high * k), "#211d2e")
    d = ImageDraw.Draw(im); d.rectangle((0, 0, wide * k - 1, high * k - 1), outline="#0f0e16", width=6 * k)
    line = Image.new("L", im.size); e = ImageDraw.Draw(line); m = 17 * k
    e.rounded_rectangle((m, m, wide * k - m, high * k - m), 22 * k, outline=255, width=9 * k)
    word = Image.new("L", im.size); w = ImageDraw.Draw(word); w.text((wide * k / 2, high * k / 2), text, 255, face(size), "mm")
    for mask, colour in ((line, frame), (word, letters)):
        # The tube throws its colour on the board, then comes its dark edge, its colour and the white in its middle.
        halo = mask.filter(ImageFilter.GaussianBlur(11 * k)).point(lambda v: min(255, int(v * .75)))
        im.paste(colour, mask=halo)
        im.paste("#14121c", mask=mask.filter(ImageFilter.MaxFilter(4 * k + 1)))
        im.paste(colour, mask=mask)
        thin = mask
        for _ in range(5): thin = thin.filter(ImageFilter.MinFilter(k * 1 + 1))
        im.paste("#ffffff", mask=thin.filter(ImageFilter.GaussianBlur(k)).point(lambda v: int(v * .6)))
    return im.resize((wide, high), Image.LANCZOS)


# Where the signs lie, which are drawn here and not painted: text, x, y, wide, high, colour of the letters and of the frame.
SIGNS = {
    "name": ("רחוב החשמל", 330, 1040, 880, 220, "#ff6aae", "#54dcf0", 128),
    "lamps": ("פנסים", 330, 1290, 280, 200, "#ffd25a", "#62e84f", 78),
    "bakery": ("מאפייה", 614, 1290, 280, 200, "#54dcf0", "#ffb52e", 60),
    "cafe": ("קפה ניצוץ", 898, 1290, 312, 200, "#ffd25a", "#ff4f93", 50),
}

# Fallen leaves, each on a square whose corners aren't seen: x and y there, the colour, and how wide.
LEAVES = {"oak": (1250, 1200, "#c9702f", 150), "ash": (1410, 1200, "#a9562a", 150)}

# Windows with somebody at home: x and y there. They are 2.14 metres wide and 2.24 high.
HOMES = {"curtain": (8, 1544), "person": (328, 1544)}
HOME = (300, 306)


def home(person):
    """A lit window behind its bars, as in the drawing: a warm room, curtains that hold the blue of the evening, and dark iron."""
    from PIL import ImageDraw, ImageFilter
    k = 3; W, H = HOME[0] * k, HOME[1] * k; x = np.linspace(0, 1, W)[None]; y = np.linspace(0, 1, H)[:, None]
    mix = lambda a, b, t: a + (b - a) * t[..., None]
    hexed = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)
    step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
    rng = np.random.default_rng(5 + person); stroke = nd.gaussian_filter(rng.normal(0, 1, (H, W)), (60, 7)); stroke /= np.abs(stroke).max()
    far = np.hypot((x - (.52 if person else .45)) * 1.25, (y - .55) * .8) + stroke * .08
    c = mix(mix(hexed("#f2cf74"), hexed("#d99f45"), step(far, .05, .42)), hexed("#96703e"), step(far, .40, .75))
    # Curtains on both sides, open in the middle, with folds.
    for left in (True, False):
        u = x if left else 1 - x
        edge = (.27 if left else .25) + .05 * np.sin(y * 2.6 + left) + .012 * stroke
        fold = .5 + .5 * np.sin((u + .02 * np.sin(y * 3)) * 74)
        cloth = mix(hexed("#56647a"), hexed("#c2a667"), step(u / edge + (fold - .5) * .35, .25, 1.05) * (.55 + .45 * step(y, 0, .5)))
        cloth = cloth * (.80 + .24 * np.round(fold * 2) / 2)[..., None]
        on = step(edge - u, -.002, .004); c = mix(c, cloth, on * np.ones_like(y))
        line = np.exp(-((u - edge) / .0035) ** 2) * np.ones_like(y); c = mix(c, hexed("#3a2c22"), line * .8)
    im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); P = lambda *v: [(a * W, b * H) for a, b in v]
    if person:
        d.ellipse([.455 * W, .66 * H, .575 * W, .79 * H], fill="#6b5233"); d.polygon(P((.37, 1), (.385, .88), (.44, .82), (.50, .78), (.585, .81), (.64, .88), (.655, 1)), fill="#6b5233")
    else:
        d.polygon(P((.47, 1), (.49, .86), (.63, .86), (.65, 1)), fill="#7a4a2c"); [d.line(P((.56, .88), (a, b)), fill="#41502f", width=9 * k // 2) for a, b in ((.47, .70), (.52, .64), (.57, .61), (.62, .66), (.67, .72))]
    d.polygon(P((0, 0), (1, 0), (1, .05), (0, .10)), fill="#4a4038")  # what the lintel throws on the glass
    for at in (.25, .5, .75):
        for a, b in (((at, 0), (at, 1)), ((0, at), (1, at))): d.line(P(a, b), fill="#14181c", width=9 * k); d.line(P(a, b), fill="#39434a", width=4 * k)
    d.rectangle([0, 0, W - 1, H - 1], outline="#14181c", width=10 * k); d.rectangle([5 * k, 5 * k, W - 5 * k, H - 5 * k], outline="#39434a", width=3 * k)
    return im.resize(HOME, Image.LANCZOS)


def leaf(colour, side):
    """A leaf from above, with its ribs, in ink and two tones."""
    from PIL import ImageDraw
    k = 4; n = side * k; im = Image.new("RGB", (n, n), "#1c1210"); d = ImageDraw.Draw(im); c = n / 2
    edge = [(x * n, y * n) for x, y in ((.5, .0), (.90, .34), (.74, .78), (.5, 1.), (.26, .78), (.10, .34))]
    small = [(c + (x - c) * .87, c + (y - c) * .87) for x, y in edge]
    d.polygon(small, fill=colour)
    half = Image.new("L", im.size); ImageDraw.Draw(half).polygon([p for p in small if p[0] >= c], fill=70)
    im.paste("#ffcf8a", mask=half)
    for a, b in (((c, .14 * n), (c, n)), ((c, .62 * n), (.72 * n, .40 * n)), ((c, .62 * n), (.28 * n, .40 * n)), ((c, .80 * n), (.64 * n, .68 * n)), ((c, .80 * n), (.36 * n, .68 * n))):
        d.line((a, b), fill="#1c1210", width=4 * k)
    return im.resize((side, side), Image.LANCZOS)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    sheets = {i: np.asarray(Image.open(f"{HERE}/parts-{i}.webp").convert("RGB")) for i in (1, 2)}
    filled = {i: alone(a) for i, a in sheets.items()}
    page = np.zeros((HIGH, WIDE, 3), np.uint8) + 40
    used = np.zeros((HIGH, WIDE), bool)
    for name, (i, x, y, w, h, k, to_x, to_y) in RECTS.items():
        piece = Image.fromarray(filled[i][0][y:y + h, x:x + w]).resize((round(w * k), round(h * k)), Image.LANCZOS)
        if name in ("bridge", "tower"): piece = Image.fromarray(evening(np.asarray(piece), name))
        W, H = piece.size
        assert to_x + W <= WIDE and to_y + H <= HIGH, (name, to_x + W, to_y + H)
        assert not used[to_y:to_y + H, to_x:to_x + W].any(), name
        page[to_y:to_y + H, to_x:to_x + W] = piece; used[to_y:to_y + H, to_x:to_x + W] = True
    for name, (text, x, y, w, h, letters, frame, size) in SIGNS.items():
        page[y:y + h, x:x + w] = np.asarray(sign(text, w, h, letters, frame, size)); used[y:y + h, x:x + w] = True
    for name, (x, y, colour, side) in LEAVES.items():
        page[y:y + side, x:x + side] = np.asarray(leaf(colour, side)); used[y:y + side, x:x + side] = True
    for name, (x, y) in HOMES.items():
        page[y:y + HOME[1], x:x + HOME[0]] = np.asarray(home(name == "person")); used[y:y + HOME[1], x:x + HOME[0]] = True
    page = np.where(used[..., None], page, page[tuple(nd.distance_transform_edt(~used, return_indices=True)[1])])
    im = Image.fromarray(page)
    im.save(OUT + "/street.avif", quality=66, subsampling="4:4:4", speed=4); im.save("/tmp/atlas.png")
    print(im.size, os.path.getsize(OUT + "/street.avif") // 1000, "KB")
    json.dump({"size": [WIDE, HIGH], "rects": {n: dict(zip(("sheet", "x", "y", "wide", "high", "scale", "toX", "toY"), r)) for n, r in RECTS.items()}, "leaves": {n: {"x": v[0], "y": v[1], "side": v[3]} for n, v in LEAVES.items()}, "homes": {n: {"x": x, "y": y, "wide": HOME[0], "high": HOME[1]} for n, (x, y) in HOMES.items()}, "signs": {n: {"x": v[1], "y": v[2], "wide": v[3], "high": v[4]} for n, v in SIGNS.items()}}, open(HERE + "/rects.json", "w"), indent="\t")
