"""Makes things and packs a shelf of them for the game.

    python3 make.py food              every thing of the shelf, and its two files into the assets
    python3 make.py food cake soup    only these two anew, and the same two files

What comes from the library has to be fetched first (README.md). THINGS is the folder for what is on the way.
"""

import gzip, io, json, pickle, struct, sys, traceback
from multiprocessing import Pool
from made import *
from made2 import MADE2
from picks import PICKS

HERE = Path(__file__).parent
ASSETS = HERE.parents[1] / "assets/words"
SOURCES = json.loads((HERE / "sources.json").read_text())
SHELVES = json.loads((HERE / "shelves.json").read_text())
MADE.update(MADE2)


def bluebird(c, q, n):
    g = c.mean(1, keepdims=True)
    o = np.clip(g * 1.15, 0, 1) * hexc("#3f8fd0") * 1.2
    b = (
        (n @ np.array([-0.47, -0.15, 0.88]) > 0.3)
        & (q[:, 1] > 0.2)
        & (abs(q[:, 0] * 0.88 + q[:, 2] * 0.47) < 0.13)
        & (q[:, 1] < 0.72)
    )
    o[b] = (np.clip(g * 1.2, 0, 1) * hexc("#f2a25a") * 1.1)[b]
    k = (g[:, 0] < 0.42) | (c.max(1) - c.min(1) > 0.25)
    o[k] = c[k]
    return np.clip(o, 0, 1)


def steel(c, q, n):
    t = np.clip(0.5 + 0.45 * n[:, 1] + 0.25 * np.sin(q[:, 1] * 7 + q[:, 0] * 5), 0, 1)[:, None]
    return hexc("#7f95a6") * (1 - t) + hexc("#dfe9ef") * t


def dye(h):
    return lambda c, q, n: np.clip(c.mean(1, keepdims=True) * hexc(h) * 1.12, 0, 1)


def gold(c, q, n):
    o = c.copy()
    k = (c[:, 0] - c[:, 1] < 0.42) & (c.max(1) > 0.45)
    t = np.clip(0.55 + 0.5 * n[:, 1], 0, 1)[:, None]
    o[k] = (hexc("#b87a1e") * (1 - t) + hexc("#ffd35a") * t)[k]
    return o


def teal(c, q, n):
    """a drawing in black on white, as a cloth in one colour"""
    g = c.mean(1, keepdims=True)
    return hexc("#16323a") * (1 - g) + hexc("#3aa596") * g


def blue(c, q, n):
    """a cab that is nearly black, in a blue that one sees"""
    o = c.copy()
    o[c[:, 2] - c[:, 0] > 0.12] = hexc("#2f78cf")
    o[c.min(1) > 0.97] = hexc("#a9d3e6")
    return o


def oak(c, q, n):
    """grey wood made warm, and the white cloth as it was"""
    g = c.mean(1)
    o = c.copy()
    k = g < 0.66
    o[k] = np.clip(g[k][:, None] * 1.9 * hexc("#a8632c"), 0, 1)
    return o


TINTS = dict(gold=gold, steel=steel, bluebird=bluebird, teal=teal, blue=blue, oak=oak)


def tabby(p, c):
    """a ginger cat with stripes, in the colours of the street"""
    q = p / 0.0354
    x, y, z = q.T
    a, b, w = map(hexc, ("#d98a48", "#a8511f", "#f7ead2"))
    eye = (c[:, 0] > 0.4) & (c[:, 2] < 0.3) & (z > 0.3)
    dark = c.mean(1) < 0.07
    o = np.tile(a, (len(p), 1))
    s = np.sin(z * 34 + 4.5 * noise(q, 3, 2, 2) + abs(x) * 9)
    o[(s > 0.35) & (y > 0.34)] = b
    legs = y < 0.36
    s = np.sin(y * 52 + 3 * noise(q, 4, 3, 2))
    o[legs & (s > 0.5)] = b
    o[y < 0.085] = w
    o[(y < 0.47) & (y > 0.30) & (abs(x) < 0.075) & (z > -0.2) & (z < 0.45)] = w
    o[(z > 0.47) & (y < 0.52) & (y > 0.38)] = w
    o[(z > 0.555) & (abs(x) < 0.028) & (y > 0.47) & (y < 0.515)] = hexc("#c8615c")
    o[(y > 0.62) & (y < 0.72) & (z > 0.3) & (abs(np.sin(x * 62)) > 0.8) & (abs(x) < 0.085)] = b
    d = np.hypot(abs(x) - 0.052, (y - 0.555) * 1.25)
    head = z > 0.45
    o[head & (d < 0.036)] = hexc("#3a2018")
    eye = head & (d < 0.027)
    pupil = head & (abs(abs(x) - 0.05) < 0.007) & (d < 0.025)
    o[pupil] = hexc("#1c120e")
    eye &= ~pupil
    return o, eye


FIRST = dict(
    apple=dict(faces=900),
    hat=dict(
        turn=(8, -20, 0),
        sat=0.9,
        tint=lambda c, q, n: np.where(
            (c.mean(1) > 0.25)[:, None], c.mean(1, keepdims=True) * np.array([1.62, 1.22, 0.74]), c
        ),
    ),
    bat=dict(faces=500, turn=(0, 0, 38)),
    pan=dict(turn=(38, 20, 0)),
    cap=dict(
        turn=(6, -38, 0), tint=lambda c, q, n: np.clip((c.mean(1, keepdims=True) / 0.27) ** 0.8 * hexc("#e0523f"), 0, 1)
    ),
    cup=dict(turn=(6, -12, 0)),
    ball=dict(faces=950, turn=(18, 10, -14)),
    bed=dict(turn=(0, 34, 0)),
    cat=dict(faces=1100, turn=(0, -42, 0), paint=tabby),
    dog=dict(turn=(0, -40, 0)),
)


def one(w):
    try:
        if w in MADE:
            (a, b, c, x), o = MADE[w]()
            o["exact"] = x
        else:
            shelf = next((s for s, all_ in PICKS.items() if w in all_), None)
            o = {"turn": (0, -28, 0), **PICKS[shelf][w]} if shelf else dict(FIRST[w])
            a, b, c = raw(SOURCES[w]["id"])
            paint = o.pop("paint", None)
            k = o.get("tint")
            o["tint"] = dye(k) if isinstance(k, str) and k[0] == "#" else TINTS.get(k, k) if isinstance(k, str) else k
            if paint:
                n, eye = paint(b, c)
                n[eye] = hexc("#d8e04e")
                c = n
        r = finish(a, b, c, **o)
        (WORK / f"out-{w}.pkl").write_bytes(pickle.dumps(r))
        return w, len(r["f"])
    except Exception:
        return w, traceback.format_exc()[-600:]


def pack(name, words):
    """Shapes in one file and their paintings in another. Numbers are packed in the order in which they are used, and only what changes from one to the next."""
    cols = 5
    S = 256
    rows = -(-len(words) // cols)
    painting = Image.new("RGB", (cols * S, rows * S))
    head = []
    blob = b""
    delta = lambda a: np.diff(a.astype(np.int32), axis=0, prepend=np.zeros((1, a.shape[1]), np.int32))
    planes = lambda a: (a.view(np.uint8).reshape(len(a), -1)).T.tobytes()
    for i, w in enumerate(words):
        r = pickle.loads((WORK / f"out-{w}.pkl").read_bytes())
        x, y = i % cols, i // cols
        painting.paste(r["img"], (x * S, y * S))
        v, n, uv, f = r["v"], r["n"], r["uv"], r["f"]
        used = np.unique(f.ravel(), return_index=True)
        k = used[0][np.argsort(used[1])]
        inv = np.empty(len(v), int)
        inv[k] = np.arange(len(k))
        v, n, uv, f = v[k], n[k], uv[k], inv[f]
        p = np.round(v * 8191).astype(np.int16)
        q = np.round(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8)
        u = np.round(np.stack([(uv[:, 0] + x) / cols, (uv[:, 1] + y) / rows], 1) * 65535).astype(np.uint16)
        blob += (
            planes(delta(p).astype(np.int16))
            + planes(delta(q).astype(np.int8))
            + planes(delta(u).astype(np.int16))
            + planes(np.diff(f.ravel(), prepend=0).astype(np.int16).reshape(-1, 1))
        )
        head.append(dict(id=w, v=len(v), f=len(f)))
    h = json.dumps(head, separators=(",", ":")).encode()
    h += b" " * (-len(h) % 4)
    (ASSETS / f"{name}.bin").write_bytes(gzip.compress(struct.pack("<I", len(h)) + h + blob, 9, mtime=0))
    painting.save(ASSETS / f"{name}.avif", quality=65, speed=3)


if __name__ == "__main__":
    name, *only = sys.argv[1:]
    WORK.mkdir(exist_ok=True)
    with Pool(3) as p:
        for r in p.imap_unordered(one, only or SHELVES[name]):
            print(*r, flush=True)
    pack(name, SHELVES[name])
