"""The light on the face that speaks, made small: packages/world/assets/mouth/light.bin.

  python3 packages/world/model/mouth/light.py TABLES.webp

TABLES.webp is what bake.py of the 3D mouth worked out: for every position of the mouth, with the cheek closed and with it
clear (G), the light on every point, as the root of half of it. Soft light needs no more than every second point of a
sheet, and a position is written as what is different in it. src/mouth/light.ts puts it together again.
"""
import gzip, json, struct, sys
import numpy as np
from PIL import Image

NAMES = "rest restG easy easyG th thG s sG r0 r0G r rG sh shG ee eeG i iG e eG a aG p pG t tG n nG k kG".split()
# The sheets of points in the order of shape.ts: rows, columns, and whether the last column is next to the first one.
SHEETS = [(92, 128, 1), (84, 72, 1), (60, 56, 0), (64, 128, 1), (18, 20, 1), (260, 18, 1), (260, 18, 1)]
SHEETS += [(21, 24, 1)] * 28
STEP, FINE = 2, 2
POINTS = sum(r * c for r, c, _ in SHEETS)


def some(n, closed):
    at = list(range(0, n, STEP))
    return at if closed or at[-1] == n - 1 else [*at, n - 1]


def small(table):
    out, at = [], 0
    for r, c, closed in SHEETS:
        a = table[at : at + r * c * 3].reshape(r, c, 3)
        at += r * c * 3
        out.append(a[np.ix_(some(r, 0), some(c, closed))].transpose(2, 0, 1).reshape(-1))
    return np.round(np.concatenate(out) / FINE).astype(int)


tables = np.asarray(Image.open(sys.argv[1]).convert("RGB")).reshape(-1)[: len(NAMES) * POINTS * 3]
tables = dict(zip(NAMES, tables.reshape(len(NAMES), -1).astype(float)))
# The closed mouth is "easy", and the tongue on its way up to r isn't stopped at in any word.
kept = [n for n in NAMES if not n.startswith(("rest", "r0"))]
less = {n: small(tables[n]) for n in kept}
parts = []
for n in kept:
    of = less[n[:-1]] if n.endswith("G") else 0 if n == "easy" else less["easy"]
    parts.append(np.diff(less[n] - of, prepend=0))
data = (np.concatenate(parts) & 255).astype(np.uint8).tobytes()
head = {"names": kept, "sheets": SHEETS, "step": STEP, "fine": FINE}
head["light"] = {"at": 0, "type": "uint8", "size": [len(data)]}
text = json.dumps(head).encode()
text += b" " * (-len(text) % 4)
file = gzip.compress(struct.pack("<I", len(text)) + text + data, 9, mtime=0)
open("packages/world/assets/mouth/light.bin", "wb").write(file)
print(len(kept), POINTS, round(len(file) / 1000), "KB")
