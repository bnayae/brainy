"""The things of the race by ear, out of the groups of word models, packed for one small download.

    python3 packages/world/model/race/things.py <folder with the groups: city.bin, city.avif ...>

Most of them come from the groups that model/things made. The bowl and the three are made here. It needs numpy and Pillow with AVIF.
"""

import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parents[2] / "assets/race"
WANT = {
    "city": {"ship": "ship"},
    "animals": {"sheep": "sheep"},
    "first": {"cap": "cap", "cup": "cup", "ball": "ball", "pan": "pan", "tree": "tree"},
    "school": {"pen": "pen"},
    "clothes": {"bag": "bag"},
    "nature": {"ladybug": "bug"},
}
TILE, COLS = 256, 5


def groups(folder: Path) -> dict:
    found = {}
    for group, names in WANT.items():
        raw = gzip.decompress((folder / f"{group}.bin").read_bytes())
        long = struct.unpack("<I", raw[:4])[0]
        head = json.loads(raw[4 : 4 + long])
        at = 4 + long
        image = Image.open(folder / f"{group}.avif").convert("RGB")
        rows = -(-len(head) // COLS)

        def take(n: int, across: int, size: int) -> np.ndarray:
            nonlocal at
            b = np.frombuffer(raw, np.uint8, n * across * size, at).reshape(across * size, n)
            at += n * across * size
            kind = np.int16 if size == 2 else np.int8
            return np.cumsum(b.T.copy().reshape(-1).view(kind).reshape(n, across).astype(np.int64), 0).astype(kind)

        for i, h in enumerate(head):
            v, n, u, f = take(h["v"], 3, 2), take(h["v"], 3, 1), take(h["v"], 2, 2), take(h["f"] * 3, 1, 2)
            if h["id"] not in names:
                continue
            x, y = i % COLS, i // COLS
            uv = u.astype(np.uint16) / 65535
            found[names[h["id"]]] = {
                "v": v / 8191,
                "n": n / 127,
                "uv": np.stack([uv[:, 0] * COLS - x, uv[:, 1] * rows - y], 1),
                "f": f.astype(np.uint16).reshape(-1, 3),
                "img": image.crop((x * TILE, y * TILE, (x + 1) * TILE, (y + 1) * TILE)),
            }
    return found


def bowl() -> dict:
    """A bowl of glazed clay: a line turned around, outside and then inside."""
    line = [(0.0, 0.0), (0.17, 0.0), (0.18, 0.035), (0.20, 0.05), (0.31, 0.11), (0.41, 0.21), (0.47, 0.33), (0.495, 0.43),
            (0.497, 0.45), (0.475, 0.455), (0.462, 0.44), (0.44, 0.34), (0.38, 0.23), (0.28, 0.14), (0.14, 0.095), (0.0, 0.09)]  # fmt: skip
    p = np.array(line)
    far = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    far /= far[-1]
    d = np.gradient(p, axis=0)
    out = np.stack([d[:, 1], -d[:, 0]], 1)
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    N = 40
    v, n, uv, f = [], [], [], []
    for i in range(N + 1):
        a = 2 * np.pi * i / N
        for (r, y), (k, h), t in zip(p, out, far):
            v.append((r * np.cos(a), y, r * np.sin(a)))
            n.append((k * np.cos(a), h, k * np.sin(a)))
            uv.append((0.02 + 0.96 * i / N, 0.02 + 0.96 * t))
    m = len(p)
    for i in range(N):
        for j in range(m - 1):
            a, b, c, e = i * m + j, i * m + j + 1, (i + 1) * m + j, (i + 1) * m + j + 1
            f += [(a, b, c), (b, e, c)]
    im = Image.new("RGB", (TILE, TILE), "#1f7f8f")
    g = ImageDraw.Draw(im)
    rim = float(far[8])
    Y = lambda t: (0.02 + 0.96 * t) * TILE
    g.rectangle((0, Y(rim + 0.02), TILE, TILE), fill="#f0e2c4")
    g.rectangle((0, 0, TILE, Y(0.17)), fill="#b5683c")
    # A row of waves round it, and two thin lines.
    for t in (0.27, 0.43):
        g.rectangle((0, Y(t) - 2, TILE, Y(t) + 2), fill="#f0e2c4")
    X = np.arange(0, TILE + 1)
    g.line([(int(x), float(Y(0.35) + 6 * np.sin(2 * np.pi * 8 * (x / TILE - 0.02) / 0.96))) for x in X], fill="#f6b73c", width=5)
    g.rectangle((0, Y(rim - 0.03), TILE, Y(rim + 0.02)), fill="#f6b73c")
    shade = np.asarray(im).astype(float)
    t = np.clip((np.arange(TILE) / TILE - 0.02) / 0.96, 0, 1)
    dark = np.where(t < rim, 0.72 + 0.28 * t / rim, 1 - 0.42 * np.clip((t - rim) / (1 - rim), 0, 1))
    shade *= dark[:, None, None]
    im = Image.fromarray(shade.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    return {"v": np.array(v), "n": np.array(n), "uv": np.array(uv), "f": np.array(f, np.uint16), "img": im}


def three() -> dict:
    """The number 3, as a fat toy of painted wood: a round bar that goes along two arcs."""
    line = [(0.5 * 0.8 * np.cos(a), 0.68 + 0.4 * 0.8 * np.sin(a)) for a in np.radians(np.linspace(160, -80, 22))]
    line += [(0.5 * 0.96 * np.cos(a), 0.16 + 0.4 * 0.96 * np.sin(a)) for a in np.radians(np.linspace(80, -160, 24))]
    p = np.array(line)
    # The two arcs meet in a soft corner.
    for _ in range(2):
        p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
    far = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    far /= far[-1]
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.stack([d[:, 1], -d[:, 0]], 1)
    N, R = 14, 0.145
    # Round ends: the bar gets thin there, along half a ball.
    caps = [(0, -np.sin(b), np.cos(b)) for b in np.radians([90, 65, 40, 18])]
    rings = [(0, a, c) for _, a, c in caps] + [(i, 0.0, 1.0) for i in range(len(p))]
    rings += [(len(p) - 1, -a, c) for _, a, c in reversed(caps)]
    v, n, uv, f = [], [], [], []
    for i, along, thick in rings:
        for j in range(N + 1):
            t = 2 * np.pi * j / N
            out = np.r_[side[i] * np.cos(t), np.sin(t)] * thick + np.r_[d[i], 0] * along
            v.append(np.r_[p[i], 0] + out * R)
            n.append(out)
            uv.append((0.04 + 0.92 * j / N, 0.04 + 0.92 * (far[i] if thick == 1 else (0 if along < 0 else 1))))
    for i in range(len(rings) - 1):
        for j in range(N):
            a, b = i * (N + 1) + j, (i + 1) * (N + 1) + j
            f += [(a, b, a + 1), (a + 1, b, b + 1)]
    im = Image.new("RGB", (TILE, TILE), "#e8503a")
    g = ImageDraw.Draw(im)
    # Three stripes, so one can count them too.
    for t in (0.2, 0.5, 0.8):
        g.rectangle((0, (t - 0.045) * TILE, TILE, (t + 0.045) * TILE), fill="#ffd34d")
    return {"v": np.array(v), "n": np.array(n), "uv": np.array(uv), "f": np.array(f, np.uint16), "img": im}


def main(folder: Path) -> None:
    things = {**groups(folder), "bowl": bowl(), "three": three()}
    names = ["ship", "sheep", "cap", "cup", "bag", "bug", "ball", "bowl", "pen", "pan", "three", "tree"]
    rows = -(-len(names) // COLS)
    sheet = Image.new("RGB", (COLS * TILE, rows * TILE))
    head, blob = [], b""

    def planes(a: np.ndarray) -> bytes:
        return a.view(np.uint8).reshape(len(a), -1).T.tobytes()

    for i, name in enumerate(names):
        r = things[name]
        x, y = i % COLS, i // COLS
        sheet.paste(r["img"], (x * TILE, y * TILE))
        # In the order in which they are used, and only what changes from one to the next: that packs best.
        which, first = np.unique(r["f"].ravel(), return_index=True)
        k = which[np.argsort(first)]
        to = np.zeros(len(r["v"]), int)
        to[k] = np.arange(len(k))
        v, n, uv, f = r["v"][k], r["n"][k], r["uv"][k], to[r["f"]]
        p = np.round(v * 8191).astype(np.int16)
        q = np.round(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8)
        u = np.round(np.stack([(uv[:, 0] + x) / COLS, (uv[:, 1] + y) / rows], 1) * 65535).astype(np.uint16)

        def d(a: np.ndarray) -> np.ndarray:
            return np.diff(a.astype(np.int32), axis=0, prepend=np.zeros((1, a.shape[1]), np.int32))

        blob += planes(d(p).astype(np.int16)) + planes(d(q).astype(np.int8)) + planes(d(u).astype(np.int16))
        blob += planes(np.diff(f.ravel(), prepend=0).astype(np.int16).reshape(-1, 1))
        head.append({"id": name, "v": len(v), "f": len(f)})
    h = json.dumps(head, separators=(",", ":")).encode()
    h += b" " * (-len(h) % 4)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "things.bin").write_bytes(gzip.compress(struct.pack("<I", len(h)) + h + blob, 9))
    sheet.save(OUT / "things.avif", quality=65, speed=3)
    print([(p.name, p.stat().st_size) for p in OUT.iterdir()], sum(x["f"] for x in head), "triangles")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
