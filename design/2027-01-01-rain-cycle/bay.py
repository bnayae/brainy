"""python bay.py SOURCE   Turns the paintings of the bay into the place of the rain cycle: packages/world/assets/town/rain.

SOURCE holds wide-0 (dry), wide-2 (rain) and wide-3 (after) .png: the same picture at three hours, pixel on pixel. And
bare-dry and bare-after, the same land with nothing standing on it, and clouds, a sheet of clouds on blue.
Everything in the painting gets its distance (cuts.py), so what is near moves before what is far, and behind it one sees
the bare land. Needs numpy, scipy, opencv and Pillow.
"""
import gzip
import json
import math
import os
import struct
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.spatial import Delaunay

from cuts import CUTS, EYE, FOCUS, HORIZON, LAND, ORDER, SKYLINE, TALL, WIDE

HERE = os.path.dirname(os.path.abspath(__file__))
TOWN = HERE + "/../../packages/world/assets/town"
OUT = TOWN + "/rain"
SOURCE = sys.argv[1]
LOOK = sys.argv[2] if len(sys.argv) > 2 else None
os.makedirs(OUT, exist_ok=True)


def picture(name):
    return cv2.imread(f"{SOURCE}/{name}.png")


dry, wet, after = picture("wide-0"), picture("wide-2"), picture("wide-3")
# The bare ones were painted a hair higher.
lower = lambda a: cv2.warpAffine(a, np.float32([[1, 0, 0], [0, 1, 1.2]]), a.shape[1::-1], flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
bare, bare_after = lower(picture("bare-dry")), lower(picture("bare-after"))
H, W = dry.shape[:2]
K = W / WIDE
# A few lines of rain stayed on the mountain in the last picture.
m = np.zeros((H, W), np.float32)
cv2.fillPoly(m, [np.array([(1905, 190), (2400, 190), (2400, 400), (1905, 400)])], 1)
m = cv2.GaussianBlur(m, (0, 0), 14)[..., None]
after = (after * (1 - m) + dry * m).astype(np.uint8)


def filled(points):
    a = np.zeros((H, W), np.uint8)
    cv2.fillPoly(a, [np.round(np.array(points) * K * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return a


def refine(mask, band):
    """The hand gives the outline, and the paint says where exactly it runs."""
    b = int(band * K)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * b + 1, 2 * b + 1))
    sure, maybe = cv2.erode(mask, k) > 127, cv2.dilate(mask, k) > 127
    g = np.full((H, W), cv2.GC_BGD, np.uint8)
    g[maybe] = cv2.GC_PR_BGD
    g[mask > 127] = cv2.GC_PR_FGD
    g[sure] = cv2.GC_FGD
    ys, xs = np.nonzero(maybe)
    p = 40
    y0, y1, x0, x1 = max(0, ys.min() - p), ys.max() + p, max(0, xs.min() - p), xs.max() + p
    part = g[y0:y1, x0:x1].copy()
    cv2.grabCut(dry[y0:y1, x0:x1], part, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    out = np.zeros((H, W), np.uint8)
    out[y0:y1, x0:x1] = np.where((part == 1) | (part == 3), 255, 0)
    out = cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # Only its big pieces.
    n, lab, stat, _ = cv2.connectedComponentsWithStats(out)
    for i in range(1, n):
        if stat[i, cv2.CC_STAT_AREA] < 500:
            out[lab == i] = 0
    return out


BAND = {"pine": 7, "hill": 5, "farm": 0, "rocks": 0, "bridge": 0}
masks = {}
for name in ORDER + ["ledge"]:
    a = filled(CUTS[name]["outline"])
    b = BAND.get(name, 0)
    masks[name] = refine(a, b) if b else a
# What is in front hides what is behind.
for i, name in enumerate(ORDER):
    for other in ORDER[i + 1 :]:
        masks[name][masks[other] > 127] = 0
# The sky: blue, smooth, and joined to the top.
sky = filled([*SKYLINE, (WIDE, 0), (0, 0)])
# Trees on the crest and rocks have an ink line around them: it belongs to them.
lum = dry.max(2).astype(int)
blue = (dry[..., 0].astype(int) - dry[..., 2] > 62) & (lum > 150)
near = cv2.dilate(sky, np.ones((15, 15), np.uint8)) > 0
deep = cv2.erode(sky, np.ones((15, 15), np.uint8)) > 0
sky = (deep | (near & blue & (np.arange(H)[:, None] < (HORIZON - 0.5) * K))).astype(np.uint8) * 255
n, lab = cv2.connectedComponents(sky)
sky = np.where(lab == lab[2, 2], 255, 0).astype(np.uint8)
land = 255 - sky

# ---- What was hidden
TERRACE = 716.0
hidden = np.zeros((H, W), np.uint8)
for name, a in masks.items():
    hidden |= a
hidden[int(TERRACE * K) :] = 255
grown = cv2.dilate(hidden, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))


# ---- Shapes
def depth_of(cut):
    if "along" in cut:
        x, d = np.array(cut["along"]).T
        return lambda p: np.interp(p[:, 0], x, d)
    d = cut["d"]
    if np.isscalar(d):
        return lambda p: np.full(len(p), float(d))
    return sheet(d)


def sheet(points):
    """One over the distance is flat on a flat thing, so that is what runs smoothly between the points."""
    a = np.array(points, float)
    _, i = np.unique(a[:, :2], axis=0, return_index=True)
    a = a[i]
    f = RBFInterpolator(a[:, :2] / 1000, 1 / a[:, 2], kernel="thin_plate_spline", neighbors=min(40, len(a)), smoothing=1e-5)
    return lambda p: 1 / np.clip(f(p / 1000), 1 / 420, 1 / 2.5)


def before(depth):
    """Nothing sinks into the land behind it."""
    return lambda p: np.minimum(depth(p), ground(p) * 0.975)


def place(p, d):
    """From the picture into the world."""
    x = EYE[0] + d * (p[:, 0] - WIDE / 2) / FOCUS
    y = EYE[1] + d * (HORIZON - p[:, 1]) / FOCUS
    return np.stack([x, y, EYE[2] - d], 1)


def mesh(mask, depth, step, edge=2.0):
    """A net over the mask: its outline exactly, and a grid inside."""
    a = np.pad(mask, 1)
    lines, _ = cv2.findContours((a > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    rim = []
    for line in lines:
        if cv2.contourArea(line) < 60:
            continue
        line = cv2.approxPolyDP(line, 0.9, True)[:, 0].astype(float)
        # No long side, or the grid inside would cut through it.
        for p, q in zip(line, np.roll(line, -1, 0)):
            n = max(1, int(np.ceil(np.hypot(*(q - p)) / (edge * 4))))
            rim += [p + (q - p) * t / n for t in range(n)]
    rim = np.array(rim) - 1
    gy, gx = np.mgrid[0 : H + step * K : step * K, 0 : W + step * K : step * K]
    gx, gy = np.clip(gx, 0, W - 1), np.clip(gy, 0, H - 1)
    inner = cv2.erode(a, np.ones((3, 3), np.uint8), iterations=max(1, int(step * K / 4)))[1:-1, 1:-1]
    grid = np.stack([gx.ravel(), gy.ravel()], 1)
    grid = grid[inner[grid[:, 1].astype(int), grid[:, 0].astype(int)] > 127]
    p = np.unique(np.round(np.concatenate([rim, grid]), 2), axis=0)
    t = Delaunay(p).simplices
    on = lambda q: mask[np.clip(np.round(q[:, 1]).astype(int), 0, H - 1), np.clip(np.round(q[:, 0]).astype(int), 0, W - 1)] > 127
    a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
    good = on((a + b + c) / 3) & on((a * 2 + b + c) / 4) & on((a + b * 2 + c) / 4) & on((a + b + c * 2) / 4)
    t = t[good]
    used, t = np.unique(t, return_inverse=True)
    p = p[used]
    # Its rim is where the picture ends, so that nothing opens between it and its mirror image.
    at = p * [WIDE / (W - 1), TALL / (H - 1)]
    return dict(P=place(at, depth(at)), U=np.stack([at[:, 0] / WIDE, 1 - at[:, 1] / TALL], 1), I=t.reshape(-1))


parts = []


def add(name, sheet_, m, shade=None, live=True, spots=((0, 0, 0, 0),)):
    m["S"] = np.full(len(m["P"]), 255) if shade is None else shade
    parts.append(dict(name=name, sheet=sheet_, spots=[list(s) for s in spots], live=live, **m))
    print(f"{name:12} {len(m['P']):6} points {len(m['I']) // 3:6} triangles")


whole = land.copy()
ground = sheet(LAND)
add("land", "dry", mesh(whole, ground, 18, 3))
for name in ORDER:
    flat = np.isscalar(CUTS[name].get("d", []))
    add(name, "dry", mesh(masks[name], before(depth_of(CUTS[name])), 40 if flat else 12))


# ---- The terrace: real stones, all around
def quad(P, U, I, S, corners, uv, shade=1.0, cuts=(1, 1)):
    """A flat wall, cut so that its shade can change along it."""
    a, b, c, d = [np.array(v, float) for v in corners]
    (u0, v0), (u1, v1) = uv
    nx, ny = cuts
    base = sum(len(p) for p in P)
    for j in range(ny + 1):
        for i in range(nx + 1):
            s, t = i / nx, j / ny
            P.append(np.array([(a * (1 - s) + b * s) * (1 - t) + (d * (1 - s) + c * s) * t]))
            U.append(np.array([(u0 + (u1 - u0) * s, v0 + (v1 - v0) * t)]))
            S.append(shade(s, t) if callable(shade) else shade)
    for j in range(ny):
        for i in range(nx):
            k = base + j * (nx + 1) + i
            I += [k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1]


EDGE, LEFT, RIGHT, BACK, LOW, HIGH = -1.24, -5.1, 4.75, 9.4, 0.53, 2.2
# From here on to the back the wall towards the sea is high as well, and the one on the other side begins.
TURN, SIDE, WAIST = 3.4, 1.9, 1.05


def walls():
    P, U, I, S = [], [], [], []
    q = lambda c, size, shade=1.0, cuts=(1, 1), at=(0, 0): quad(P, U, I, S, c, (at, (at[0] + size[0] / 1.08, at[1] + size[1] / 1.265)), shade, cuts)
    foot = lambda s, t: 0.62 + 0.38 * min(1, t * 3)
    # The low wall towards the sea.
    L, l = LEFT, LEFT - 0.55
    q([(L, 0, EDGE - 0.14), (L, 0, BACK), (L, LOW, BACK), (L, LOW, EDGE - 0.14)], (BACK - EDGE, LOW), foot, (8, 3))
    q([(l, -1, EDGE - 0.14), (L, -1, EDGE - 0.14), (L, LOW, EDGE - 0.14), (l, LOW, EDGE - 0.14)], (0.55, LOW + 1), 0.85, (1, 1), (0.3, 0.1))
    q([(l, -1, BACK), (l, -1, EDGE - 0.14), (l, LOW, EDGE - 0.14), (l, LOW, BACK)], (BACK - EDGE, LOW + 1), 0.8)
    q([(L, LOW, TURN), (L, LOW, BACK), (L, HIGH, BACK), (L, HIGH, TURN)], (BACK - TURN, HIGH - LOW), 1.0, (1, 1), (TURN - EDGE + 0.14, LOW))
    q([(l, LOW, TURN), (L, LOW, TURN), (L, HIGH, TURN), (l, HIGH, TURN)], (0.55, HIGH - LOW), 0.85, (1, 1), (0.3, LOW))
    q([(l, LOW, BACK), (l, LOW, TURN), (l, HIGH, TURN), (l, HIGH, BACK)], (BACK - TURN, HIGH - LOW), 0.8)
    # The high ones, on the side of the mountain and behind.
    for a, b, top in ((SIDE, TURN, WAIST), (TURN, BACK, HIGH)):
        q([(RIGHT, 0, b), (RIGHT, 0, a), (RIGHT, top, a), (RIGHT, top, b)], (b - a, top), foot, (6, 6), (a, 0))
        q([(RIGHT, -1, a), (RIGHT + 0.6, -1, a), (RIGHT + 0.6, top, a), (RIGHT, top, a)], (0.6, top + 1), 0.8, (1, 1), (0.4, 0.2))
    q([(LEFT - 0.55, 0, BACK), (RIGHT, 0, BACK), (RIGHT, HIGH, BACK), (LEFT - 0.55, HIGH, BACK)], (RIGHT - LEFT + 0.55, HIGH), foot, (10, 6))
    q([(LEFT - 0.55, -1, BACK + 0.6), (LEFT - 0.55, -1, BACK), (LEFT - 0.55, HIGH, BACK), (LEFT - 0.55, HIGH, BACK + 0.6)], (0.6, HIGH + 1), 0.8)
    return P, U, I, S


def caps():
    """Flat stones over the walls: a slab each, with an edge that hangs over a little."""
    P, U, I, S = [], [], [], []
    r = np.random.default_rng(5)
    def stone(x0, x1, z0, z1, y, h, n):
        o = r.random(2)
        box = lambda c, u, shade: quad(P, U, I, S, c, (o, o + np.array(u) * 0.4), shade)
        t = y + h
        box([(x0, t, z1), (x1, t, z1), (x1, t, z0), (x0, t, z0)], (x1 - x0, z1 - z0), 1.0)
        for (a, b), (c, d) in (((x0, z1), (x1, z1)), ((x1, z1), (x1, z0)), ((x1, z0), (x0, z0)), ((x0, z0), (x0, z1))):
            box([(a, y, b), (c, y, d), (c, t, d), (a, t, b)], (abs(a - c) + abs(b - d), h), 0.72)
    def row(a, b, put):
        at = a
        while at < b - 0.2:
            n = min(b, at + 0.75 + r.random() * 0.5)
            if b - n < 0.4:
                n = b
            put(at + 0.012, n - 0.012)
            at = n
    row(EDGE - 0.2, TURN - 0.02, lambda a, b: stone(LEFT - 0.6, LEFT + 0.05, a, b, LOW, 0.13 + 0.02 * r.random(), 0))
    row(TURN - 0.06, BACK, lambda a, b: stone(LEFT - 0.6, LEFT + 0.05, a, b, HIGH, 0.15 + 0.03 * r.random(), 0))
    row(SIDE - 0.06, TURN - 0.02, lambda a, b: stone(RIGHT - 0.05, RIGHT + 0.65, a, b, WAIST, 0.14 + 0.02 * r.random(), 0))
    row(TURN - 0.06, BACK, lambda a, b: stone(RIGHT - 0.05, RIGHT + 0.65, a, b, HIGH, 0.15 + 0.03 * r.random(), 0))
    row(LEFT - 0.6, RIGHT + 0.65, lambda a, b: stone(a, b, BACK - 0.05, BACK + 0.65, HIGH, 0.15 + 0.03 * r.random(), 0))
    return P, U, I, S


# The walls take the stones of Peru, and what lies on them the paving of Egypt: src/rain/land.ts gives them the colours of the bay.
for name, sheet_, (P, U, I, S) in (("walls", "bricks", walls()), ("caps", "paving", caps())):
    add(name, sheet_, dict(P=np.concatenate(P), U=np.concatenate(U), I=np.array(I)), np.round(np.array(S) * 255))


# ---- The gate back, and its sign, are those of the other places
def read(where):
    b = gzip.open(f"{TOWN}/{where}/place.bin").read()
    n = struct.unpack("<I", b[:4])[0]
    h = json.loads(b[4 : 4 + n])
    k = {"uint8": np.uint8, "uint16": np.uint16, "uint32": np.uint32}
    return h, lambda e: np.frombuffer(b, k[e["type"]], e["size"][0], 4 + n + e["at"])


def lent(where, name, spots):
    h, get = read(where)
    i = next(i for i, p in enumerate(h["place"]["parts"]) if p["name"] == name)
    p = h["place"]["parts"][i]
    real = lambda k, m: get(h[f"{k}{i}"]).reshape(-1, len(m[0])) * np.array(m[1]) + np.array(m[0])
    P, U, I, S = real("P", p["at"]), real("U", p["on"]), get(h[f"I{i}"]), get(h[f"S{i}"])
    # Lighter than where it is from: only the points that are still used.
    asks = json.dumps(dict(xyz=P.ravel().tolist(), uv=U.ravel().tolist(), index=I.tolist()))
    less = json.loads(subprocess.run(["node", f"{os.path.dirname(os.path.abspath(__file__))}/thin.mjs"], input=asks, text=True, stdout=subprocess.PIPE, check=True).stdout)
    used, I = np.unique(less, return_inverse=True)
    add(name, p["sheet"], dict(P=P[used], U=U[used], I=I), S[used], live=False, spots=spots)
    return h["place"]


GATE = (0.0, 8.3, math.pi)
home = lent("countries", "gate", [[GATE[0], 0, GATE[1], GATE[2]]])


def write(path, head, parts):
    slots, listed = {}, []
    for i, p in enumerate(parts):
        on = []
        for k in ("P", "U"):
            lo, hi = p[k].min(0), p[k].max(0)
            step = np.where(hi > lo, (hi - lo) / 65535, 1)
            slots[f"{k}{i}"] = np.round((p[k] - lo) / step).astype("<u2").ravel()
            on.append([lo.tolist(), step.tolist()])
        slots[f"S{i}"] = np.asarray(p["S"]).astype("uint8").ravel()
        slots[f"I{i}"] = np.asarray(p["I"]).astype("<u4" if len(p["P"]) > 65535 else "<u2").ravel()
        listed.append({"name": p["name"], "sheet": p["sheet"], "spots": p["spots"], "at": on[0], "on": on[1], **({"live": True} if p["live"] else {})})
    head, at = {"place": {**head, "parts": listed}}, 0
    for k, v in slots.items():
        head[k] = {"at": at, "type": v.dtype.name, "size": [len(v)]}
        at += -(-v.nbytes // 4) * 4
    text = json.dumps(head, separators=(",", ":"), ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    body = b"".join(v.tobytes() + b"\0" * (-v.nbytes % 4) for v in slots.values())
    with open(path, "wb") as f:
        f.write(gzip.compress(struct.pack("<I", len(text)) + text + body, 9, mtime=0))


# ---- The pictures
def save(name, im, q=80):
    a = Image.fromarray(im[..., [2, 1, 0, 3]] if im.shape[2] == 4 else im[..., ::-1])
    a.save(f"{OUT}/{name}.webp", quality=q, method=6, alpha_quality=90)
    print(f"{name:10} {a.size} {os.path.getsize(f'{OUT}/{name}.webp') // 1000} KB")


def extend(im):
    """Beyond its rim the land goes on a little, so that no blue comes in there."""
    out = im.copy()
    rim = cv2.dilate(sky, np.ones((5, 5), np.uint8)) > 0
    far = cv2.distanceTransformWithLabels(rim.astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    lab = far[1]
    ys, xs = np.nonzero(~rim)
    table = np.zeros((lab.max() + 1, 3), np.uint8)
    table[lab[ys, xs]] = im[ys, xs]
    near = rim & (far[0] < 14)
    out[near] = table[lab[near]]
    return out


TOP = int(330 * K) // 4 * 4
END = int(720 * K) // 4 * 4
CROP = (TOP / H, END / H)
# On a phone one point of the painting is about one point of the screen at this size.
FULL = lambda im, k=0.85: cv2.resize(im, (round(im.shape[1] * k), round(im.shape[0] * k)), interpolation=cv2.INTER_AREA)
save("dry", FULL(extend(dry)), 78)
# It is seen only while it rains, for a few seconds.
save("wet", FULL(wet[TOP:END], 0.6), 70)
save("after", FULL(after[TOP:END]), 76)
# The bare land, and where something stands before it.
SMALL = (W * 55 // 100, H * 55 // 100)
save("bare", cv2.resize(extend(bare), SMALL, interpolation=cv2.INTER_AREA), 72)
save("stands", cv2.cvtColor(cv2.resize(grown & land, (W // 2, H // 2), interpolation=cv2.INTER_AREA), cv2.COLOR_GRAY2BGR), 60)
save("grown", cv2.resize(extend(bare_after), SMALL, interpolation=cv2.INTER_AREA)[round(TOP / H * SMALL[1]) :], 72)
# The clouds: how blue a point is says how much of the sky is seen through it.
c = picture("clouds").astype(np.float32)
b_, r_ = c[..., 0], c[..., 2]
a = 1 - np.clip((b_ - r_ - 46) / (236 - 46), 0, 1)
blue_ = np.median(c[:60, :200].reshape(-1, 3), 0)
full = np.clip((c - blue_ * (1 - a[..., None])) / np.maximum(a[..., None], 0.1), 0, 255)
# No blue light on their rim.
full[..., 0] = np.minimum(full[..., 0], full[..., 2] * 1.10 + 10)
a[a < 0.06] = 0
n, lab, stat, _ = cv2.connectedComponentsWithStats((a > 0.3).astype(np.uint8))
boxes = sorted([tuple(int(v) for v in t[:4]) for t in stat[1:] if t[4] > 8000], key=lambda t: (t[1] > H * 0.45, t[0]))
assert len(boxes) == 8, boxes
CLOUDS = [[round(v, 4) for v in ((x - 5) / W, (y - 5) / H, (x + w + 5) / W, (y + h + 5) / H)] for x, y, w, h in boxes]
solid = a > 0
fill = cv2.dilate(full * solid[..., None], np.ones((9, 9), np.uint8))
full = np.where(solid[..., None], full, fill)
save("cloud", cv2.resize(np.dstack([full, a * 255]).astype(np.uint8), (1152, round(1152 * H / W)), interpolation=cv2.INTER_AREA), 74)
# Only the sky, from five degrees under the horizon up to 57 over it. It hardly changes from side to side.
rows = []
for j in range(256):
    e = (1 - (j + 0.5) / 256) * 62 - 5
    y = int(np.clip((HORIZON - math.tan(math.radians(max(e, 0.3))) * FOCUS) * K, 2, H))
    rows.append(np.median(dry[max(0, y - 2) : y + 3, 20 : int(560 * K)].reshape(-1, 3), 0))
rows = cv2.GaussianBlur(np.array(rows, np.float32)[:, None], (1, 21), 5)
save("sky", np.clip(np.repeat(rows, 64, 1) + np.random.default_rng(1).normal(0, 0.7, (256, 64, 1)), 0, 255).astype(np.uint8), 92)
stops = lambda x, z, turn: {
    "boxes": [[x + s * 1.25, z, 0, 0.35, 0.5] for s in (-1, 1)],
    "solids": [[x, z, 0, 1.6, 0.4, 0, 3.2]],
}
head = dict(
    pictures=["dry", "wet", "after", "bare", "grown", "stands", "cloud", "sky", "paving", "bricks", "gate"],
    boxes={},
    cards=[],
    numbers=[],
    cables=[],
    lamps=[],
    lights=[],
    floor=dict(
        side=40,
        map="paving",
        dry=True,
        paint=f"if(u.y<{EDGE}||u.x<{LEFT - 0.3}||u.x>{RIGHT + 0.3}||u.y>{BACK + 0.2})discard;vec3 c=texture2D(map,u*vec2(.52,.463)+.13).rgb;c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.35)*vec3(1.,1.02,1.12);c*=.94+.1*vn(u*.7);",
    ),
    mood=dict(day=True, mist=[0.75, 0.85, 0.95], shade=[1.1, 1.1, 1.1], dark=[0.62, 0.6, 0.68], warm=[1, 1, 1], top=[0.1, 0.3, 0.7]),
    start=[0, 0.64, 0],
    walk=dict(
        room=[LEFT, 3.75, EDGE - 0.05, BACK],
        posts=[[4.5, -1.5, 1.0], [4.9, 0.2, 0.55]],
        boxes=[],
        solids=[],
    ),
    gates=[dict(to="countries", x=GATE[0], z=GATE[1], turn=GATE[2], stops=stops(*GATE))],
    hole=home["hole"],
    crop=CROP,
    clouds=CLOUDS,
    sheet=round(H / W, 5),
)
write(f"{OUT}/place.bin", head, parts)
print("place.bin", os.path.getsize(f"{OUT}/place.bin") // 1000, "KB; all", sum(os.path.getsize(f"{OUT}/{f}") for f in os.listdir(OUT)) // 1000, "KB")
if LOOK:
    a = dry.copy()
    for i, name in enumerate(ORDER):
        c = np.array([(60, 60, 255), (60, 255, 60), (255, 60, 60), (0, 220, 255), (255, 0, 255)][i % 5])
        a[masks[name] > 127] = (a[masks[name] > 127] * 0.5 + c * 0.5).astype(np.uint8)
    a[sky > 127] = (255, 255, 255)
    cv2.imwrite(f"{LOOK}/cuts.jpg", a)
