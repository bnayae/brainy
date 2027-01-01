"""python pack.py RAW   Puts the paint on the forge and packs it for the app: packages/world/assets/town/forge.

RAW holds the painted sheets (talos, cave, hearth, shop), sky and floor. Each triangle takes its paint from the picture
that sees it best. What no picture sees takes it from its nearest neighbour of the same stuff.
"""
import gzip
import json
import math
import os
import struct
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

from place import AIM, BENCH, BORROW, FURNACE, LEFT, LIVE, PLATES, RIGHT, SHEETS, SPOTS, TALOS, ahead
from shapes import Rays, normals, open_sky, part, put, rgb, turned
from look import on_sheet, view
import tool

HERE = os.path.dirname(os.path.abspath(__file__))
WORLD = HERE + "/../../../packages/world/assets/town"
OUT = WORLD + "/forge"
RAW = sys.argv[1]
SIZE = {"talos": (2048, 1152, 80), "cave": (2048, 1536, 78), "hearth": (1600, 1200, 80), "shop": (1600, 1200, 80)}


class Sheet:
    """A painted picture, and what is seen at each of its points."""

    def __init__(s, name):
        s.name = name
        s.wide, (s.w, s.h), s.items = SHEETS[name]
        s.high = s.wide * s.h / s.w
        T, C, who = [], [], []
        for i, it in enumerate(s.items):
            t, c, _ = part(it[0])
            T.append(on_sheet(it, t))
            C.append(c)
            who += [i] * len(t)
        s.T, s.C, s.who = np.concatenate(T), np.concatenate(C), np.array(who)
        s.rays = Rays(s.T)
        x, y = np.meshgrid((np.arange(s.w) + 0.5) / s.w * s.wide - s.wide / 2, s.high - (np.arange(s.h) + 0.5) / s.h * s.high)
        o = np.stack([x.ravel(), y.ravel(), np.full(s.w * s.h, 60.0)], 1)
        ids, t = s.rays.hit(o, np.tile([0, 0, -1.0], (len(o), 1)))
        s.ids, s.depth = ids.reshape(s.h, s.w), (60 - t).reshape(s.h, s.w)
        s.item = np.where(s.ids >= 0, s.who[np.maximum(s.ids, 0)], -1)
        s.kind = np.where(s.ids[..., None] >= 0, s.C[np.maximum(s.ids, 0)], -1)

    def at(s, p):
        c = np.clip(((p[..., 0] + s.wide / 2) / s.wide * s.w).astype(int), 0, s.w - 1)
        r = np.clip(((s.high - p[..., 1]) / s.high * s.h).astype(int), 0, s.h - 1)
        return r, c

    def uv(s, p):
        return np.stack([p[..., 0] / s.wide + 0.5, p[..., 1] / s.high], -1)

    def paint(s):
        """Its picture, with the paint spread out over the grey around things."""
        w, h, q = SIZE[s.name]
        im = Image.open(f"{RAW}/{s.name}.png").convert("RGB").resize((w, h), Image.LANCZOS)
        a = np.asarray(im).astype(float)
        on = np.asarray(Image.fromarray((s.item >= 0).astype("uint8") * 255).resize((w, h), Image.BILINEAR)) > 127
        grey = np.median(a[~on], 0)
        plain = np.abs(a - grey).max(2) < 14
        # Paint is what lies on a thing and isn't the grey of the paper. Its rim is left out, where the two are mixed.
        good = binary_erosion(on & ~(plain & (distance_transform_edt(on) < 14)), iterations=2)
        frame = np.isin(s.item, [i for i, it in enumerate(s.items) if "frame" in it[0]])
        frame = np.asarray(Image.fromarray(frame.astype("uint8") * 255).resize((w, h), Image.NEAREST)) > 0
        # The same thing from two sides was painted twice, and not in quite the same light.
        item = np.asarray(Image.fromarray(s.item.astype("int32")).resize((w, h), Image.NEAREST))
        first = {}
        for i, it in enumerate(s.items):
            mine = good & (item == i)
            if "talos-" in it[0] or it[4] or not mine.any():
                continue
            tone = np.median(a[mine], 0)
            a[item == i] *= np.clip(first.setdefault(it[0], tone) / np.maximum(tone, 1), 0.7, 1.4)
        # The furnace is round, and its two pictures meet in the middle of its side: the shade that was painted down each of
        # them is taken out, so that there is no line there, and the shade of the place itself goes around it.
        for i, it in enumerate(s.items):
            if it[0] != "forge-furnace":
                continue
            mine = good & (item == i)
            l = a @ [0.3, 0.59, 0.11]
            # Rows of stones lie half a stone apart, so over a few of them only the shade is left.
            wide = lambda v: gaussian_filter(v, (w * 0.034, w * 0.009))
            mine &= l > 0.6 * np.median(l[mine])
            flat = np.median(l[mine]) / np.maximum(wide(l * mine) / np.maximum(wide(mine * 1.0), 1e-3), 1)
            a[item == i] *= np.clip(flat, 0.6, 1.9)[item == i][:, None]
            # Beside its door the stones of the two pictures lie side by side, so they get one colour.
            y, x = np.mgrid[0:h, 0:w]
            x, y = (x / w - 0.5) * s.wide - it[1], (1 - y / h) * s.high - it[2]
            stone = (good & (item == i)) & (y > 1.0) & (y < 3.6) & (np.abs(x) > 1.75)
            stone &= (a @ [0.3, 0.59, 0.11]) > 0.8 * np.median(a[stone] @ [0.3, 0.59, 0.11])
            tone = np.median(a[stone], 0)
            print("stones", it[3], tone.round())
            a[item == i] *= first.setdefault("stones", tone) / tone
        near = distance_transform_edt(~good, return_distances=False, return_indices=True)
        full = a[near[0], near[1]]
        soft = gaussian_filter(full, (3, 3, 0))
        far = np.clip((distance_transform_edt(~good) - 3) / 8, 0, 1)[..., None]
        full = full * (1 - far) + soft * far
        if s.name == "shop":
            px = lambda p: (round((p[0] + s.wide / 2) / s.wide * w), round((s.high - p[1] - GOLD["side"]) / s.high * h))
            (x0, y0), (x1, y1), n = px(GOLD["take"]), px(GOLD["put"]), round(GOLD["side"] / s.wide * w)
            full[y1 : y1 + n, x1 : x1 + n] = full[y0 : y0 + n, x0 : x0 + n] * GOLD["colour"]
            tool.paint(full)
        # Between the bars of the frames one sees through.
        away = np.abs(a - grey).max(2)
        frames = np.concatenate([np.clip(a, 0, 255), np.clip((away - 26) * 9, 0, 255)[..., None]], 2)
        # Gold in the evening isn't lemon yellow.
        r, g, b = full[..., 0], full[..., 1], full[..., 2]
        gold = np.clip((np.minimum(r, g) - b - 60) / 60, 0, 1) * np.clip((g - 0.62 * r) / 30, 0, 1)
        full = full * (1 - gold[..., None] * (1 - np.array([0.74, 0.62, 0.62])))
        return full.clip(0, 255).astype("uint8"), frames.astype("uint8"), q


DEEP = rgb("#5a2415")
SAMPLES = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, 1], [1, 2, 2], [2, 1, 2]], float)
SAMPLES /= SAMPLES.sum(1, keepdims=True)


# There is no gold bar in the paintings. It is the one of bronze, in the colour of gold, on an empty spot of its sheet.
# Its place on the sheet is nobody else's: the grip of the hammer once lay over it, and the gold was black.
GOLD = dict(take=(4.5, 4.33), put=(-1.01, 7.69), side=1.2, colour=(1.12, 0.98, 0.5))


def dress(name, sheets):
    """Where on which sheet each triangle of a part finds its paint."""
    if name == "smith-hammer":
        return "shop", tool.dress(SIZE["shop"])
    gold = name == "bar-gold"
    if gold:
        name = "bar-bronze"
    T, C, _ = part(name)
    n = normals(T)
    if name in BORROW:
        sheet, items = BORROW[name]
        s = sheets[sheet]
        best, uv = np.full(len(T), -9.0), np.zeros((len(T), 3, 2))
        for it in items:
            m, _ = view(it)
            q = on_sheet(it, T)
            f = np.abs((n @ m.T)[:, 2])
            r, c = s.at(np.einsum("kj,njd->nkd", SAMPLES, q))
            score = f + 2 * (s.item[r, c] >= 0).mean(1)
            better = score > best + 0.05
            best[better], uv[better] = score[better], s.uv(q)[better]
        if name == "cave-roof":
            # The shaft over the giant is the wall of the cave, wrapped around the hole. Its two ends meet behind whoever looks.
            tall = np.ptp(T[..., 1], 1) > 8
            foot = T[..., 1].min(1, keepdims=True)
            a = np.arctan2(T[..., 0] - 3.2, -(T[..., 2] + 15.8))
            a = np.where(a - a[:, :1] > math.pi, a - 2 * math.pi, np.where(a - a[:, :1] < -math.pi, a + 2 * math.pi, a))
            wall = np.stack([0.48 + a / (2 * math.pi) * 0.56, 0.02 + (T[..., 1] - foot) / 12 * 0.26], -1)
            uv[tall] = wall[tall]
        return sheet, uv
    sheet = next(k for k, v in SHEETS.items() if any(i[0] == name for i in v[2]))
    s = sheets[sheet]
    best, uv = np.zeros(len(T)), np.zeros((len(T), 3, 2))
    turnable = not name.startswith("talos")
    # Round things are taken for smooth, or their pictures meet in a ragged line.
    face = n
    if name in ("forge-furnace", "greek-column", "clay-jars"):
        out = T.mean(1) * [1, 0, 1]
        out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-6)
        side = np.abs(n[:, 1:2]) < 0.75
        face = np.where(side, out * 0.9 + n * 0.1, n)
    for i, it in enumerate(s.items):
        if it[0] != name or (gold and it[3]):
            continue
        m, _ = view(it)
        m = m / np.linalg.norm(m[0])
        q = on_sheet(it, T)
        f = (face @ m.T)[:, 2]
        p = np.einsum("kj,njd->nkd", SAMPLES, q)
        r, c = s.at(p)
        # The parts of the giant lie over each other on his picture, so what is on top may belong to another part.
        mine = np.abs(s.kind[r, c] - C[:, None]).max(2) < 0.02
        seen = (mine & (np.abs(s.depth[r, c] - p[..., 2]) < 0.09 * it[5])).mean(1)
        behind = mine.mean(1)
        score = np.where(f > 0.12, f * (0.15 + 0.85 * seen) * (behind > 0.5), 0)
        if name == "forge-furnace" and not it[3]:
            # Where its two pictures meet lies right beside the arch of the door, and not in the middle of the dome.
            score *= 0.8
        if turnable:
            score = np.maximum(score, np.where(f < -0.12, -f * 0.55 * (behind > 0.7), 0))
        else:
            score = np.maximum(score, np.where(f > 0.05, f * 0.1 * behind, 0))
        better = score > best
        best[better], uv[better] = score[better], s.uv(q)[better]
        if not turnable:
            continue
        # A side that isn't in any picture looks like the side that is: the part is turned until it fits.
        for k in (1, 2, 3):
            q = on_sheet(it, turned(T, k * math.pi / 2))
            f = np.abs((turned(n, k * math.pi / 2) @ m.T)[:, 2])
            r, c = s.at(np.einsum("kj,njd->nkd", SAMPLES, q))
            mine = (np.abs(s.kind[r, c] - C[:, None]).max(2) < 0.02) & (s.item[r, c] == i)
            score = np.where((f > 0.2) & (mine.mean(1) > 0.6), f * 0.32 * mine.mean(1), 0)
            better = score > best
            best[better], uv[better] = score[better], s.uv(q)[better]
    lost = best < 0.13
    if lost.any() and not lost.all():
        mid = T.mean(1)
        for k in np.unique(C[lost], axis=0):
            mine = (np.abs(C - k) < 1e-6).all(1)
            ok = mine & ~lost
            if name == "forge-furnace" and not ok.any():
                # The sides of its door are as dark as the back of it, which is in the picture.
                ok = (np.abs(C - DEEP) < 1e-6).all(1) & ~lost
            elif not ok.any():
                ok = ~lost
            _, near = cKDTree(np.hstack([mid[ok], n[ok] * 0.4])).query(np.hstack([mid, n * 0.4])[mine & lost])
            # Its neighbour's patch, but not bigger than that.
            uv[mine & lost] = uv[ok][near]
    if gold:
        uv = uv + (np.array(GOLD["put"]) - GOLD["take"]) / [s.wide, s.high]
    print(f"{name:22} {sheet:7} {len(T):6} triangles, {lost.mean():.0%} from a neighbour")
    return sheet, uv


def light(T, rays, inside=None):
    """How open each corner lies, softly from one triangle to the next."""
    n = normals(T)
    mid = T.mean(1, keepdims=True)
    p = (T * 0.93 + mid * 0.07).reshape(-1, 3)
    N = np.repeat(n, 3, 0)
    if inside is not None:
        way = np.array(inside) - p
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        to = (way * N).sum(1)
        N[to < 0] *= -1
        a = open_sky(rays, p, N)
        # The thick edges of the mouths are seen from both sides.
        edge = np.abs(to) < 0.3
        a[edge] = np.maximum(a[edge], open_sky(rays, p[edge], -N[edge]))
    else:
        a = np.maximum(open_sky(rays, p, N), open_sky(rays, p, -N))
    # The same place seen from the same side has one shade.
    key = np.round(np.hstack([T.reshape(-1, 3) * 40, N * 1.2])).astype(int)
    _, w = np.unique(key, axis=0, return_inverse=True)
    w = w.ravel()
    return (np.bincount(w, a) / np.bincount(w))[w].reshape(-1, 3)


def pack(name, sheet, T, uv, shade, spots, live=False):
    P = np.round(T.reshape(-1, 3), 4)
    U = np.round(uv.reshape(-1, 2), 5)
    S = np.round(np.clip(shade.reshape(-1, 1), 0, 1) * 255)
    v, i = np.unique(np.hstack([P, U, np.round(S / 6) * 6]), axis=0, return_inverse=True)
    return dict(name=name, sheet=sheet, spots=spots, P=v[:, :3], U=v[:, 3:5], S=v[:, 5].astype("uint8"), I=i.ravel(), live=live)


def read(place):
    b = gzip.open(f"{WORLD}/{place}/place.bin").read()
    n = struct.unpack("<I", b[:4])[0]
    h = json.loads(b[4 : 4 + n])
    k = {"uint8": np.uint8, "uint16": np.uint16, "uint32": np.uint32}
    get = lambda e: np.frombuffer(b, k[e["type"]], e["size"][0], 4 + n + e["at"])
    return h, get


def lent(place, name):
    """A part of another place, with its paint."""
    h, get = read(place)
    i = next(i for i, p in enumerate(h["place"]["parts"]) if p["name"] == name)
    p = h["place"]["parts"][i]
    real = lambda k, m: get(h[f"{k}{i}"]).reshape(-1, len(m[0])) * np.array(m[1]) + np.array(m[0])
    return dict(name=name, sheet=p["sheet"], P=real("P", p["at"]), U=real("U", p["on"]), S=get(h[f"S{i}"]), I=get(h[f"I{i}"]), live=False)


def write(path, place, parts):
    slots, listed = {}, []
    for i, p in enumerate(parts):
        on = []
        for k in ("P", "U"):
            lo, hi = p[k].min(0), p[k].max(0)
            step = np.where(hi > lo, (hi - lo) / 65535, 1)
            slots[f"{k}{i}"] = np.round((p[k] - lo) / step).astype("<u2").ravel()
            on.append([lo.tolist(), step.tolist()])
        slots[f"S{i}"] = p["S"].astype("uint8")
        slots[f"I{i}"] = p["I"].astype("<u4" if len(p["S"]) > 65535 else "<u2")
        listed.append({"name": p["name"], "sheet": p["sheet"], "spots": p["spots"], "at": on[0], "on": on[1], **({"live": True} if p["live"] else {})})
    head, at = {"place": {**place, "parts": listed}}, 0
    for k, v in slots.items():
        head[k] = {"at": at, "type": v.dtype.name, "size": [len(v)]}
        at += -(-v.nbytes // 4) * 4
    text = json.dumps(head, separators=(",", ":"), ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    body = b"".join(v.tobytes() + b"\0" * (-v.nbytes % 4) for v in slots.values())
    with open(path, "wb") as f:
        f.write(gzip.compress(struct.pack("<I", len(text)) + text + body, 9, mtime=0))


# ---- What stands in the way
GATE = (4.6, 19.8, math.pi)


def walk():
    fx, fz = FURNACE
    c = ahead(5.55)
    m = ahead(7.15)
    posts = [[x, z, 1.25] for x, zs in ((-8.5, LEFT), (8.5, RIGHT)) for z in zs]
    posts += [[fx, fz, 2.85]]
    posts += [[x, z, 0.5] for x, _, z, _ in SPOTS["bellows-stand"]]
    posts += [[x, z, 0.5] for x, _, z, _ in SPOTS["wheeled-table"] + SPOTS["cave-lamp"]]
    posts += [[x, z, 0.62] for x, _, z, _ in SPOTS["anvil"]]
    posts += [[x, z, 0.8] for x, _, z, _ in SPOTS["clay-jars"]]
    posts += [[x, z, 0.8] for x, _, z, _ in SPOTS["lifting-crane"]]
    boxes = [
        [*c, AIM, 0.45, 2.3],
        [*m, AIM, 0.95, 0.75],
        [BENCH[0], BENCH[1], BENCH[2], 2.3, 1.05],
        [6.75, 5.4, -math.pi / 2, 1.95, 0.55],
        [TALOS[0], TALOS[1] + 1.4, 0, 3.2, 5.2],
        *([x, z, t, 1.6, 1.2] for x, _, z, t in SPOTS["scaffold"]),
        [-12.5, 0, 0, 0.3, 14],
        [GATE[0] - 9, 21.6, 0, 6, 0.2],
    ]
    r = [round(v, 3) for v in (0, 0)]
    solids = [[x, z, 0, 0.8, 0.8, 0, 9.4] for x, zs in ((-8.5, LEFT), (8.5, RIGHT)) for z in zs]
    solids += [[fx, fz, AIM + a, 2.6, 1.1, 0, 3.4] for a in (0, math.pi / 3, -math.pi / 3)]
    solids += [[fx, fz, 0, 1.0, 1.0, 0, 5]]
    solids += [[6.75, 5.4, -math.pi / 2, 1.95, 0.5, 0, 3.4], [TALOS[0], TALOS[1], 0, 2.4, 1.4, 0, 12.4], [TALOS[0], TALOS[1] + 2.2, 0, 2.5, 3.0, 0, 5.8]]
    solids += [[BENCH[0], BENCH[1], BENCH[2], 2.2, 1.0, 0, 1.02]]
    solids += [[x, z, t, 1.5, 1.1, 0, 8.4] for x, _, z, t in SPOTS["scaffold"]]
    near = lambda v: [round(float(a), 3) for a in v]
    return dict(room=[-12.3, 11.4, -19.5, 21.2], posts=[near(p) for p in posts], boxes=[near(p) for p in boxes], solids=[near(p) for p in solids], ends=[])


def gate():
    """The way back: the same ring as everywhere, brought from the street of the multiplication table."""
    h, _ = read("times")
    g = h["place"]["gates"][0]
    dx, dz = GATE[0] - g["x"], GATE[1] - g["z"]
    move = lambda q: [round(q[0] + dx, 4), round(q[1] + dz, 4), *q[2:]]
    stops = {k: [move(q) for q in v] for k, v in g["stops"].items()}
    return {**g, "x": GATE[0], "z": GATE[1], "turn": GATE[2], "stops": stops}, h["place"]["hole"]


g2 = lambda v: f"{v:.4f}".rstrip("0") if "." in f"{v:.4f}" else str(v)
vec = lambda p: "vec2(" + ",".join(g2(float(v)) if "." in g2(float(v)) else g2(float(v)) + "." for v in p) + ")"


def floor():
    """Flagstones, and the light of the molten metal on the stones beside it."""
    a, b, m = ahead(3.1), ahead(6.6), ahead(7.15)
    door = ahead(3.4)
    return (
        "if(u.x<-12.75)discard;"
        # The painting is 14.4 metres wide here, and is turned over at its edges so that they meet.
        " vec2 q=u/vec2(14.4,-10.8)+.5;vec3 c=texture2D(map,1.-abs(1.-mod(q,2.))).rgb;c*=.92+.2*vn(u*.19+7.);"
        # It is darker beside and under what stands on it.
        " c*=mix(.2,1.06,smoothstep(.12,.8,texture2D(table,(u-vec2(-13.,-23.))/vec2(26.,47.)).r));"
        # The light of the metal, and of the open door.
        f" vec2 A={vec(a)},B={vec(b)}-A;float t=clamp(dot(u-A,B)/dot(B,B),0.,1.),far=length(u-A-B*t);"
        f" float g=exp(-far*1.5)*.55+exp(-length(u-{vec(m)})*1.1)*.5+exp(-length(u-{vec(door)})*.62)*.4;beam=c*vec3(1.9,.86,.28)*g;"
        # Daylight that falls through the hole in the roof.
        " float day=1.-smoothstep(1.5,5.4,length((u-vec2(3.2,-13.))*vec2(1.,.8)));beam+=c*vec3(.34,.42,.62)*day;"
    )


# What gives light: x, height, z, red, green, blue, and how far one sees its glow
hot = (1.0, 0.5, 0.17)
fx, fz = ahead(2.1)
GLOWS = [
    [round(fx, 3), 1.35, round(fz, 3), 1.9, 0.92, 0.3, 4.6],
    [round(ahead(4.6)[0], 3), 0.95, round(ahead(4.6)[1], 3), 0.8, 0.4, 0.13, 1.5],
    [round(ahead(7.15)[0], 3), 0.95, round(ahead(7.15)[1], 3), 0.9, 0.45, 0.15, 1.9],
    *([x, 1.95, z, 0.9, 0.5, 0.2, 1.7] for x, _, z, _ in SPOTS["cave-lamp"]),
]

MOOD = dict(
    mist=[0.27, 0.24, 0.36],
    shade=[0.86, 0.84, 1.0],
    dark=[0.4, 0.36, 0.52],
    warm=[1.12, 1.0, 0.82],
    top=[0.2, 0.22, 0.44],
    tall=84,
    turn=0.078,
    night=[0.62, 0.58, 0.7],
    round=[round(FURNACE[0], 3), round(FURNACE[1], 3), 3.0],
)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    sheets = {k: Sheet(k) for k in SHEETS}
    # Everything that stands still, for the shade between things
    still = [put(n, s)[0] for n, spots in SPOTS.items() if n not in LIVE for s in spots]
    still += [put(n, s)[0] for n, s in LIVE.items() if s and "plate" not in n]
    ground = np.array([[[-40, 0, -40], [-40, 0, 40], [40, 0, 40]], [[-40, 0, -40], [40, 0, 40], [40, 0, -40]]], float)
    world = Rays(np.concatenate([*still, ground]))
    parts = []
    for name in dict.fromkeys([*SPOTS, *LIVE]):
        live = name in LIVE
        spots = [list(s) for s in SPOTS.get(name, [])] or ([list(LIVE[name])] if LIVE.get(name) else [])
        sheet, uv = dress(name, sheets)
        T, _, _ = part(name)
        inside = (0, 5, 0) if name.startswith("cave-") and name != "cave-lamp" else None
        rays = world if spots and name not in ("bellows", "wheeled-table") else Rays(np.concatenate([T, ground - [0, 0.01, 0]]))
        at = spots[:1] if len(spots) == 1 or live else spots[:3]
        shade = np.mean([light(put(name, s)[0], rays, inside) for s in (at if rays is world else [(0, 0, 0, 0)])], 0)
        if "frame" in name:
            sheet = "frames"
        parts.append(pack(name, sheet, T, uv, shade, [[round(float(v), 4) for v in s] for s in spots], live))
    home, hole = gate()
    for n in ("gate", "sign-to-square"):
        parts.append({**lent("times", n), "spots": [[*(GATE[0], 0, GATE[1]), GATE[2]]]})
    place = dict(
        boxes={}, cards=[], numbers=[], cables=[], lamps=[], lights=[], mood=MOOD, glows=GLOWS,
        start=[1.6, 15.6, 0.12], walk=walk(), gates=[home], hole=hole,
        floor=dict(paint=floor(), map="paving", table="ground", side=70, dry=True),
    )
    write(OUT + "/place.bin", place, parts)
    for k, s in sheets.items():
        full, frames, q = s.paint()
        Image.fromarray(full).save(f"{OUT}/{k}.webp", quality=q, method=6)
        if k == "talos":
            w, h = SIZE[k][:2]
            Image.fromarray(frames).save(f"{OUT}/frames.webp", quality=q, method=6)
    # The sky: its horizon has to lie 5 of the 84 degrees over the foot of the picture.
    sky = np.asarray(Image.open(f"{RAW}/sky.png").convert("RGB")).astype(float)
    line = 0.7535 * 1440
    sky = sky[: int(line / (1 - 5 / 84))]
    # The blue of the evening comes lower down than it was painted, or one sees only the yellow of it from in here.
    up = np.clip(1 - np.arange(len(sky)) / line, 0, 1)
    rows = np.where(np.arange(len(sky)) < line, line * (1 - up**0.66), np.arange(len(sky)))
    lo = rows.astype(int).clip(0, len(sky) - 2)
    sky = sky[lo] + (sky[lo + 1] - sky[lo]) * (rows - lo).clip(0, 1)[:, None, None]
    Image.fromarray(sky.clip(0, 255).astype("uint8")).resize((1600, 760), Image.LANCZOS).save(OUT + "/sky.webp", quality=80, method=6)
    Image.open(f"{RAW}/floor.png").convert("RGB").resize((1024, 768), Image.LANCZOS).save(OUT + "/paving.webp", quality=74, method=6)
    # How open each point of the floor lies
    all_ = Rays(np.concatenate([put(n, s)[0] for n, spots in SPOTS.items() for s in spots]))
    x, z = np.meshgrid((np.arange(208) + 0.5) / 8 - 13, 24 - (np.arange(376) + 0.5) / 8)
    p = np.stack([x.ravel(), np.full(x.size, 0.02), z.ravel()], 1)
    up = np.tile([0, 1.0, 0], (x.size, 1))
    a = gaussian_filter(open_sky(all_, p, up, 40, 3.2).reshape(x.shape), 0.8)
    Image.fromarray((a * 255).clip(0, 255).astype("uint8")).save(OUT + "/ground.webp", quality=70, method=6)
    for n in ("gate", "boards"):
        with open(f"{WORLD}/times/{n}.webp", "rb") as i, open(f"{OUT}/{n}.webp", "wb") as o:
            o.write(i.read())
    print(sum(len(p["I"]) // 3 * max(1, len(p["spots"])) for p in parts), "triangles")
    print({f: os.path.getsize(f"{OUT}/{f}") // 1000 for f in sorted(os.listdir(OUT))}, sum(os.path.getsize(f"{OUT}/{f}") for f in os.listdir(OUT)) // 1000, "KB")
