"""Cuts a painted person into the parts that move, and paints what was hidden behind them.

    python3 packages/world/model/people/cut.py WHO WHOLE.png OUT.png

The whole painting stays at the left of the picture, without the parts. They lie beside it. Where they were and how they are
turned is in `packages/world/src/people/rigs.ts`, in the pixels of the whole painting.

The whole paintings are in the history: `git show 858e8181:packages/world/assets/town/journey/mexico/who.avif`.
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

INK = (26, 24, 30)
PEOPLE = {
    "mexico": {
        "parts": {
            "sleeve": [(58, 196), (74, 201), (90, 218), (102, 244), (110, 272), (108, 300), (99, 322), (92, 344), (88, 362), (90, 384), (86, 414), (78, 415), (72, 403), (58, 396), (44, 395), (28, 398), (19, 402), (14, 419), (-4, 412), (-4, 360), (8, 330), (16, 280), (34, 236)],
            "thumb": [(416, 358), (422, 340), (438, 325), (452, 324), (454, 338), (442, 354), (428, 362)],
            "fingers": [(403, 402), (406, 391), (417, 387), (423, 393), (428, 385), (440, 385), (447, 391), (452, 381), (463, 385), (468, 398), (459, 406), (447, 404), (447, 414), (432, 411), (430, 421), (415, 424), (404, 413)],
            "fore": [(10, 400), (78, 400), (77, 432), (73, 468), (75, 500), (82, 519), (87, 534), (96, 548), (105, 570), (113, 592), (110, 599), (103, 595), (99, 589), (127, 606), (141, 593), (158, 592), (174, 601), (176, 613), (169, 634), (167, 646), (161, 659), (155, 662), (149, 674), (124, 671), (110, 656), (117, 640), (121, 626), (118, 621), (93, 604), (93, 613), (82, 619), (68, 613), (38, 594), (28, 566), (-4, 548), (-4, 516), (16, 514), (35, 536), (34, 500), (10, 440)],
        },
        # Its upper end goes on under the cuff.
        "longer": {"fore": (402, 15)},
        # What was behind them: its shape, and its edge in ink.
        "behind": [
            {"shape": [(56, 222), (57, 204), (65, 195), (80, 188), (96, 196), (112, 240), (118, 430), (99, 426), (89, 418), (86, 398), (85, 372), (87, 340), (84, 300), (78, 256), (60, 244)], "like": (126, 300, 148, 350), "dark": 0.8},
            {"shape": [(86, 486), (103, 486), (103, 634), (80, 634), (82, 580)], "like": None},
            {"shape": [(98, 540), (182, 585), (182, 684), (98, 684)], "like": None},
        ],
        "ink": [[(55, 205), (66, 198), (81, 190)], [(78, 256), (83, 290), (86, 345), (85, 385), (88, 412), (97, 427)], [(87, 500), (83, 560), (81, 636)], [(99, 540), (98, 690)], [(127, 575), (127, 604), (131, 616), (144, 623), (178, 624)]],
    },
    "canyon": {
        "parts": {
            "point": [(8, 446), (14, 436), (30, 424), (84, 424), (100, 435), (154, 436), (164, 426), (190, 416), (211, 411), (225, 413), (223, 425), (208, 434), (198, 438), (199, 445), (213, 454), (234, 456), (252, 448), (261, 451), (275, 452), (277, 461), (269, 467), (271, 473), (263, 478), (246, 482), (236, 489), (205, 494), (170, 484), (155, 479), (110, 486), (60, 490), (18, 485), (11, 462)],
            "glass": [(302, 458), (338, 452), (350, 480), (366, 540), (378, 590), (396, 640), (398, 668), (394, 682), (420, 684), (452, 700), (452, 768), (400, 772), (372, 745), (370, 712), (378, 700), (356, 700), (330, 660), (328, 628), (338, 600), (326, 556), (312, 510), (303, 486)],
            "cuff": [(-4, 380), (30, 374), (60, 392), (92, 398), (94, 418), (84, 431), (62, 428), (38, 431), (22, 437), (13, 449), (-4, 455)],
            "cuff2": [(296, 404), (336, 398), (352, 448), (338, 458), (320, 464), (304, 470), (296, 456)],
        },
        "longer": {"point": None, "glass": (462, 26)},
        "behind": [
            {"shape": [(104, 424), (160, 405), (285, 395), (285, 500), (97, 496), (100, 470)], "like": None},
            {"shape": [(296, 455), (308, 462), (306, 500), (330, 510), (331, 585), (318, 585), (300, 520)], "like": None},
        ],
        "ink": [[(105, 430), (103, 455), (98, 494)], [(301, 466), (303, 485), (304, 500)], [(236, 424), (235, 455), (233, 492)], [(250, 424), (251, 455), (251, 486)]],
    },
}


def chisel():
    """A chisel as it stands in the hand: a handle of wood, a ring of brass, and a blade of steel with a straight edge."""
    k, x0, y0, wide, high = 6, 418, 288, 28, 208
    im = Image.new("RGBA", (wide * k, high * k))
    d = ImageDraw.Draw(im)

    def shape(pts, color, light, dark):
        q = [(x * k, y * k) for x, y in pts]
        m = Image.new("L", im.size)
        ImageDraw.Draw(m).polygon(q, fill=255)
        xs = [x for x, _ in pts]
        lo, hi = min(xs), max(xs)
        t = np.clip((np.arange(im.width) / k - lo) / (hi - lo), 0, 1)
        tone = np.interp(t, [0, 0.28, 0.55, 1], [0.35, 1, 0.45, -0.7])[None, :, None]
        c = np.array(color, float)
        col = np.where(tone > 0, c + (np.array(light) - c) * tone, c + (np.array(dark) - c) * -tone)
        col = np.broadcast_to(col, (im.height, im.width, 3)).copy()
        rough = ndimage.gaussian_filter(np.random.default_rng(len(pts)).normal(0, 1, col.shape[:2]), (60, 3))
        col += rough[..., None] * 90
        im.paste(Image.fromarray(col.clip(0, 255).astype(np.uint8)), (0, 0), m)
        d.line([*q, q[0], q[1]], fill=(*INK, 255), width=int(2.1 * k), joint="curve")

    shape([(10.5, 104), (17.5, 104), (17, 176), (11, 176)], (150, 158, 170), (226, 232, 238), (84, 90, 104))
    shape([(11, 174), (17, 174), (22, 192), (22, 204), (6, 204), (6, 192)], (160, 168, 180), (238, 242, 246), (92, 98, 112))
    shape([(6, 12), (9, 4), (19, 4), (22, 12), (20.5, 50), (22, 78), (19, 96), (9, 96), (6, 78), (7.5, 50)], (186, 104, 46), (232, 160, 92), (112, 54, 30))
    shape([(8.5, 94), (19.5, 94), (19, 106), (9, 106)], (196, 150, 62), (246, 214, 128), (120, 84, 38))
    return (x0, y0, x0 + wide, y0 + high), im.resize((wide, high), Image.LANCZOS)


PEOPLE["mexico"]["tools"] = {"chisel": chisel}


def inside(size, shape, soft=0.0):
    k = 4
    m = Image.new("L", (size[0] * k, size[1] * k))
    ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in shape], fill=255)
    a = np.asarray(m.resize(size, Image.BOX)).astype(float) / 255
    return ndimage.gaussian_filter(a, soft) if soft else a


def down(rgb, known, want):
    """Fills `want` from what is known above and below it, softly from the one to the other, with the grain of a painting."""
    out = rgb.copy()
    soft = rgb.copy()
    w = ndimage.gaussian_filter(known.astype(float), (2, 5)) + 1e-6
    for c in range(3):
        soft[..., c] = ndimage.gaussian_filter(rgb[..., c] * known, (2, 5)) / w
    high = rgb.shape[0]
    for x in np.nonzero(want.any(0))[0]:
        ys = np.nonzero(want[:, x])[0]
        for run in np.split(ys, np.nonzero(np.diff(ys) > 1)[0] + 1):
            a, b = run[0] - 1, run[-1] + 1
            while a > 0 and not known[a, x] and run[0] - a < 9:
                a -= 1
            while b < high - 1 and not known[b, x] and b - run[-1] < 9:
                b += 1
            up, low = (soft[a, x] if known[a, x] else None), (soft[b, x] if known[b, x] else None)
            if up is None and low is None:
                continue
            up, low = (low if up is None else up), (up if low is None else low)
            k = ((run - run[0]) / max(1, len(run) - 1))[:, None]
            k = k * k * (3 - 2 * k)
            out[run, x] = up * (1 - k) + low * k
    rough = np.random.default_rng(3).normal(0, 1, rgb.shape[:2])
    grain = ndimage.gaussian_filter(rough, (7, 1.6)) * 14 + ndimage.gaussian_filter(rough, 1) * 2
    for c in range(3):
        done = ndimage.gaussian_filter(out[..., c], (1.5, 2.5))
        out[..., c] = np.where(want, done * (1 + grain / 100), out[..., c])
    return out


def main(who, whole, to):
    p = PEOPLE[who]
    im = Image.open(whole).convert("RGBA")
    px = np.asarray(im).astype(float)
    rgb, alpha = px[..., :3], px[..., 3] / 255
    masks = {n: inside(im.size, s) for n, s in p["parts"].items()}
    # What lies on top of another part isn't a hole behind it.
    over = [n for n in masks if n.startswith(("cuff", "thumb", "fingers"))]
    gone = np.zeros(alpha.shape)
    for n, m in masks.items():
        if n not in over:
            gone = np.maximum(gone, m)
    hole = ndimage.binary_dilation(gone > 0.02, iterations=2)
    for n in over:
        hole &= ~(masks[n] > 0.5)
    known = (alpha > 0.95) & ~ndimage.binary_dilation(hole, iterations=1)
    base, see = rgb.copy(), np.where(hole, 0, alpha)
    for b in p["behind"]:
        shape = inside(im.size, b["shape"], 0.6)
        want = (shape > 0.02) & hole
        if b["like"]:
            x0, y0, x1, y1 = b["like"]
            tone = rgb[y0:y1, x0:x1].reshape(-1, 3).mean(0)
            side = np.linspace(b["dark"], 1, alpha.shape[1])
            xs = np.arange(alpha.shape[1])
            lo, hi = min(x for x, _ in b["shape"]), max(x for x, _ in b["shape"])
            side = np.interp(xs, [lo, hi], [b["dark"] * 0.78, 1.0])
            rough = ndimage.gaussian_filter(np.random.default_rng(5).normal(0, 1, alpha.shape), (16, 4)) * 5
            fill = tone[None, None] * (side[None, :, None] * (1 + 0.5 * rough[..., None]))
        else:
            fill = down(base, known, want)
        base = np.where(want[..., None], fill, base)
        see = np.where(want, np.maximum(see, shape), see)
    k = 4
    line = Image.new("L", (im.width * k, im.height * k))
    d = ImageDraw.Draw(line)
    for path in p["ink"]:
        pts = np.array(path, float)
        t = np.arange(len(pts))
        s = np.linspace(0, len(pts) - 1, 160)
        fine = np.stack([ndimage.gaussian_filter1d(np.interp(s, t, pts[:, i]), 6, mode="nearest") for i in (0, 1)], 1) * k
        d.line([tuple(q) for q in fine], fill=255, width=int(2.3 * k), joint="curve")
    ink = np.asarray(line.resize(im.size, Image.BOX)).astype(float) / 255 * hole * 0.9
    base = base * (1 - ink[..., None]) + np.array(INK) * ink[..., None]
    see = np.maximum(see, ink)
    # The colour goes on beyond every edge, so that no light comes in from there.
    def bleed(c, a):
        near = ndimage.distance_transform_edt(a < 0.5, return_distances=False, return_indices=True)
        return np.where((a < 0.5)[..., None], c[near[0], near[1]], c)

    sheets = []
    for n, m in masks.items():
        c, a = rgb.copy(), alpha * m
        more = p["longer"].get(n)
        if more:
            row, many = more
            # Near the joint only the limb itself, and nothing of the cloth over it.
            near = slice(row - 2, row + 30)
            cloth = ndimage.binary_dilation(c[near, :, 2] > c[near, :, 0] * 0.9, iterations=2)
            a[near] *= 1 - ndimage.gaussian_filter(cloth.astype(float), 0.7)
            xs = np.nonzero(a[row] > 0.3)[0]
            for i in range(1, many):
                c[row - i, xs[0] : xs[-1] + 1] = c[row, xs[0] : xs[-1] + 1]
                a[row - i, xs[0] : xs[-1] + 1] = a[row, xs[0] : xs[-1] + 1]
            if n == "fore":
                # Far up, the elbow looks out of the cuff: there it ends in a line, as all of him does.
                for i, k in ((many - 1, 0.5), (many - 2, 1), (many - 3, 0.6)):
                    c[row - i] = c[row - i] * (1 - k) + np.array(INK, float) * k
        ys, xs = np.nonzero(a > 0.02)
        box = (max(0, xs.min() - 3), max(0, ys.min() - 3), min(im.width, xs.max() + 4), min(im.height, ys.max() + 4))
        c = bleed(c, a)
        cut = np.dstack([c, a * 255]).clip(0, 255).astype(np.uint8)[box[1] : box[3], box[0] : box[2]]
        sheets.append((n, box, Image.fromarray(cut, "RGBA")))
    for n, tool in p.get("tools", {}).items():
        sheets.append((n, *tool()))
    # No crumbs of a line that went with a part.
    spots, _ = ndimage.label(see > 0.05)
    sizes = np.bincount(spots.ravel())
    see = np.where(sizes[spots] < 400, 0, see)
    base = bleed(base, see)
    full = Image.fromarray(np.dstack([base, see * 255]).clip(0, 255).astype(np.uint8), "RGBA")
    wide = im.width + 4 + max(s.width for _, _, s in sheets)
    out = Image.new("RGBA", (wide, im.height))
    out.paste(full, (0, 0))
    y = 2
    for n, box, s in sheets:
        out.paste(s, (im.width + 3, y))
        print(f"{n}: {{ from: [{box[0]}, {box[1]}, {box[2]}, {box[3]}], at: [{im.width + 3}, {y}] }},")
        y += s.height + 4
    assert y <= im.height, "the parts don't fit under each other"
    print("size", out.size)
    out.save(to)


main(*sys.argv[1:4])
