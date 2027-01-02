"""The plate of the square: the skeleton as an old anatomical print, for stone and bronze.

    python packages/world/model/body/plate.py SRC DOG OUT

Runs after anatomy.py, with the same folders. OUT gets plate.png (red: the lines of bronze, green: the heart and its vessels,
blue: where bone is), plate-bones.bin (512 x 512: which bone is nearest, for whoever walks there) and plate.json with the names.
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from anatomy import X, Y, Z, human, shapes

OUT = sys.argv[3]
SIZE, FINE = 2048, 4096
LAID = dict(
    shoulder_l=[(Z, 28)], shoulder_r=[(Z, -28)], elbow_l=[(Z, 10)], elbow_r=[(Z, -10)], hip_l=[(Z, 9)], hip_r=[(Z, -9)],
    ankle_l=[(X, 50), (Y, 10)], ankle_r=[(X, 50), (Y, -10)],
)  # fmt: skip
NAMES = [
    ("skull", "גולגולת"), ("mandible", "לסת תחתונה"), ("spine", "עמוד השדרה"), ("ribs", "צלעות"), ("sternum", "עצם החזה"),
    ("clavicle", "עצם הבריח"), ("scapula", "עצם השכם"), ("humerus", "עצם הזרוע"), ("forearm", "עצמות האמה"), ("hand", "עצמות כף היד"),
    ("pelvis", "אגן"), ("femur", "עצם הירך"), ("patella", "פיקת הברך"), ("lower_leg", "שוקה ושוקית"), ("foot", "עצמות כף הרגל"),
]  # fmt: skip


def named(group):
    group = {"teeth": "skull"}.get(group, group)
    return next((k + 1 for k, (key, _) in enumerate(NAMES) if group.startswith(key)), 1)


def raster(parts, scale, top):
    """Seen from the front: how near every point is, which way it looks, and which part it is."""
    near = np.full((FINE, FINE), -1e9, np.float32)
    looks = np.zeros((FINE, FINE, 3), np.float32)
    which = np.zeros((FINE, FINE), np.int32)
    for k, (p, i) in enumerate(parts):
        q = np.stack([FINE / 2 + p[:, 0] * scale, top - p[:, 1] * scale, p[:, 2]], 1)
        face = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]])
        soft = np.zeros_like(p)
        for c in range(3):
            np.add.at(soft, i[:, c], face)
        soft /= np.linalg.norm(soft, axis=1)[:, None] + 1e-12
        for f in np.nonzero(face[:, 2] > 0)[0]:
            a, b, c = q[i[f]]
            x0, y0 = (int(max(0, min(a[d], b[d], c[d]))) for d in (0, 1))
            x1, y1 = (int(min(FINE - 1, max(a[d], b[d], c[d]) + 1)) for d in (0, 1))
            area = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if x1 < x0 or y1 < y0 or abs(area) < 1e-9:
                continue
            x, y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
            u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / area
            v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / area
            w = 1 - u - v
            z = u * a[2] + v * b[2] + w * c[2]
            here = np.s_[y0 : y1 + 1, x0 : x1 + 1]
            m = (u >= -1e-4) & (v >= -1e-4) & (w >= -1e-4) & (z > near[here])
            if not m.any():
                continue
            n = soft[i[f]]
            near[here][m] = z[m]
            looks[here][m] = (u[..., None] * n[0] + v[..., None] * n[1] + w[..., None] * n[2])[m]
            which[here][m] = k + 1
    return near, looks, which


def main():
    body = human(LAID)
    scale = FINE * 0.425
    top = FINE * 0.5 + 0.865 * scale
    near, looks, which = raster([(p, i) for _, p, i, _ in body], scale, top)
    bone = which > 0
    yy, xx = np.mgrid[0:FINE, 0:FINE]
    # Lines where one bone ends and where it is deep, and strokes in its shade.
    deep = ndimage.gaussian_filter(np.where(bone, near, near[bone].min()), 1)
    edge = ndimage.maximum_filter(which, 3) != ndimage.minimum_filter(which, 3)
    edge |= ndimage.maximum_filter(deep, 3) - ndimage.minimum_filter(deep, 3) > 0.008
    light = np.clip(looks @ np.array([-0.45, 0.5, 0.74]), 0, 1)
    stroke = ((yy + 0.5 * xx + looks[..., 0] * 16) % 11) / 11
    line = ndimage.binary_dilation(edge, iterations=2)
    line |= bone & (abs(stroke - 0.5) * 2 < np.clip((0.8 - light) * 1.5, 0, 0.9))
    # The heart and the great arteries.
    red = [(p, i) for g, l, p, i in shapes("organs") if g == "heart" and l.startswith("wall")]
    for _, l, p, i in shapes("vessels"):
        great = ("arter" in l or "aort" in l) and len(i) > 300
        if great and abs(p[:, 0]).max() < 0.13 and p[:, 1].min() > 0.8 and p[:, 1].max() < 1.56:
            red.append((p, i))
    blood = raster(red, scale, top)[2] > 0
    # Around it a ring with marks, as on an old instrument.
    c = FINE / 2
    frame = Image.fromarray((line * 255).astype(np.uint8))
    draw = ImageDraw.Draw(frame)
    for r, w in ((0.492, 16), (0.478, 5), (0.418, 5), (0.408, 12)):
        draw.ellipse([c - r * FINE, c - r * FINE, c + r * FINE, c + r * FINE], outline=255, width=w)
    on = lambda a, r: (c + np.cos(a) * r * FINE, c + np.sin(a) * r * FINE)
    for k in range(360):
        a = np.radians(k)
        draw.line([*on(a, 0.478), *on(a, 0.466 if k % 5 else 0.452)], fill=255, width=4 if k % 5 else 8)
    for k in range(72):
        a = np.radians(k * 5 + 2.5)
        (x, y), q = on(a, 0.435), 0.0065 * FINE
        o, s = np.array([np.cos(a), np.sin(a)]) * q, np.array([-np.sin(a), np.cos(a)]) * q
        draw.polygon([(x + d[0], y + d[1]) for d in (o * 1.6, s * 0.7, -o * 1.6, -s * 0.7)], fill=255)
    out = np.hypot(xx - c, yy - c) > 0.408 * FINE
    lines = np.asarray(frame) / 255.0
    lines[out & (line > 0) & (np.hypot(xx - c, yy - c) < 0.407 * FINE)] = 0
    picture = np.stack([lines, np.where(out, 0, blood & ~line), np.where(out, 0, ndimage.gaussian_filter(bone.astype(np.float32), 1))], 2)
    small = Image.fromarray((np.clip(picture, 0, 1) * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS)
    small.save(f"{OUT}/plate.png")
    # Which bone is under a foot: the nearest one, when it is near enough.
    group = np.array([0] + [named(g) for *_, g in body])[which][4::8, 4::8]
    far, (j, i) = ndimage.distance_transform_edt(group == 0, return_indices=True)
    under = np.where(far < 14, group[j, i], 0).astype(np.uint8)
    under[np.hypot(*(np.mgrid[0:512, 0:512] - 255.5)) > 0.405 * 512] = 0
    open(f"{OUT}/plate-bones.bin", "wb").write(under.tobytes())
    json.dump({"side": 512, "names": [n for _, n in NAMES]}, open(f"{OUT}/plate.json", "w"), ensure_ascii=False)
    print("plate", {n: int((under == k + 1).sum()) for k, (_, n) in enumerate(NAMES)})


if __name__ == "__main__":
    main()
