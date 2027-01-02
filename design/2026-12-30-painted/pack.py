"""python pack.py MODEL OUT   The paintings as the page loads them, large and small, and what stands in the area beside the parts."""
import sys, json, os, shutil
from PIL import Image
import numpy as np
from areas import AREAS, DOOR, SHAPES
def bleed(im, whole=False):
    """The plain ground of a sheet goes, and what stands on it grows over it: no pale line is left where a painted edge meets the edge of a part."""
    from scipy import ndimage as N
    a = np.asarray(im.convert("RGB")).astype(int); h, w, _ = a.shape; g = np.median(a[4:max(8, h // 40), w // 4:w * 3 // 4].reshape(-1, 3), 0); plain = np.abs(a - g).max(-1) < 15
    plain = N.binary_opening(plain, iterations=2); plain = N.binary_dilation(plain, iterations=3) | (a.max(-1) < 6); plain[:4] = plain[-4:] = True; plain[:, :4] = plain[:, -4:] = True
    if whole: L, _ = N.label(plain); plain = np.isin(L, np.unique(np.concatenate([L[0], L[-1], L[:, 0], L[:, -1]]))[1:])     # a pale tile inside a house is not ground: only what the edge of the sheet reaches
    i = N.distance_transform_edt(plain, return_distances=False, return_indices=True); return Image.fromarray(a[i[0], i[1]].astype("uint8"))
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); d = json.load(open(src + "/area.json")); A = AREAS[d["area"]]
for n, (a, b) in A["pictures"].items():
    im = Image.open(f"painted/{A.get('files', {}).get(n, n)}.webp")
    if n in A.get("bleed", ()): im = bleed(im, n == "elements")
    k = A.get("tone", {}).get(n, 0)                                               # a house that was painted at dusk, in an area where it is day: the blue goes, and the dark parts open
    if k: q = np.asarray(im.convert("RGB")).astype(float) / 255; t = (q * [1.26, 1.14, .93]) ** .84; g = t.mean(2, keepdims=True); t = g + (t - g) * 1.12; t = Image.fromarray(((q * (1 - k) + t * k).clip(0, 1) * 255).astype("uint8")); t.putalpha(im.getchannel("A")) if im.mode == "RGBA" else 0; im = t
    for x0, y0, x1, y1, c, least in A.get("shine", {}).get(n, []):                  # what gives light of its own at night: a sign, a glass roof
        q = np.asarray(im.convert("RGB")).astype(float) / 255; h, w_ = q.shape[:2]; box = np.zeros((h, w_, 1)); box[int(y0 * h):int(y1 * h), int(x0 * w_):int(x1 * w_)] = 1; l = q.mean(2, keepdims=True); m = box * np.clip((l - least) / .10, 0, 1) * (np.clip((q[..., 1:2] - np.maximum(q[..., :1], q[..., 2:3])) / .06, 0, 1) if c[0] < 1 else 1); im = Image.fromarray(((q * (1 - m) + np.array(c) * (.55 + .5 * l) * m).clip(0, 1) * 255).astype("uint8"))
    if n == "tower" and A["mood"].get("day"): q = np.asarray(im.convert("RGB")).astype(float); m = np.clip((q[..., 0] - q[..., 2] - 30) / 40, 0, 1)[..., None]; im = Image.fromarray((q * (1 - m) + (q.mean(2, keepdims=True) * [.80, .98, 1.16]) * m).clip(0, 255).astype("uint8"))      # by day no window is lit
    for w, e in ((a, ""), (b, "-s")): i = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS) if w != im.width else im; i.save(f"{out}/{n}{e}.webp", quality=86 if not e else 82, method=6)
d["pictures"] = list(A["pictures"]); d["boxes"] = dict(tree1=[.0673, .0605, .3114, .7784, .5998], tree2=[.3320, .0605, .6724, .9216, .7026], bush=[.0673, .42, .3114, .7784, 1.21], cafe=[.6952, .0605, .9051, .5987, .6888]) | A.get("boxes", {})
d.update({k: A[k] for k in ("cards", "numbers", "cables", "floor", "mood", "start", "shots", "water", "towers", "glows", "lit", "wakes", "neon", "flies", "leaves", "bow", "flats") if k in A})
d["lamps"] = [[round(float(v), 3) for v in (x + 1.45 * np.sin(t), 5.45, z + 1.45 * np.cos(t))] for p in d["parts"] if p["name"] == "lamp" for x, y, z, t, *_ in p["spots"]] if "water" in A else [[x, 5.45, z + 1.4] for p in d["parts"] if p["name"] == "lamp" for x, y, z, *_ in p["spots"]]; d["lights"] = A["lights"]; d["lamps"] = [] if A["mood"].get("day") else d["lamps"]      # by day no lamp is lit
# where a player may stand: up to the house fronts, and round everything that stands in the area. The rules that use it are in view/walk.js
raw = open(src + "/area.bin", "rb").read(); R = A["room"]
d["doors"] = [[round(float(v), 3) for v in (x + a * np.cos(t) + b * np.sin(t), z - a * np.sin(t) + b * np.cos(t), t)] for p in d["parts"] if p["name"] in DOOR for a, b in (DOOR[p["name"]] if isinstance(DOOR[p["name"]], list) else [DOOR[p["name"]] if isinstance(DOOR[p["name"]], tuple) else (DOOR[p["name"]], 0)]) for x, y, z, t, *_ in p["spots"]]
if d["area"] == "plaza": d["doors"].append([-.6, -22.3, 0])
d["doors"] = [q for q in d["doors"] if R[0] - .2 <= q[0] <= R[1] + .2 and R[2] - .2 <= q[1] <= R[3] + .2]           # the door of a house that only shows its corner is not in the area
walk = d["walk"] = dict(room=R, posts=A["posts"] + [[x, z, .28 if k.startswith("tree") else round(h * .2, 2) if k == "fir" else .5] for k, x, z, h, *_ in d["cards"]], boxes=list(A["blocks"]), solids=A.get("solids", []) + [q + [0, 5.4] for q in A["blocks"] if q[3] < 1], **A.get("ways", {}))
walk["solids"] += [[x, z, 0, h * .16, h * .16, 0, h * .6] for k, x, z, h, *_ in d["cards"] if k == "fir"]      # its branches reach the ground: the camera comes closer, so it never hides her
walk["solids"] += [[x, z, 0, h * .30, h * .30, h * .22, h] for k, x, z, h, *_ in d["cards"] if k.startswith("banana")]      # nobody is seen behind such leaves either
for k, x, z, h, *_ in d["cards"]:
    if k == "cafe": walk["solids"].append([x, z, 0, .4, .4, 0, h])                # behind a sunshade nobody would see her
def solid(a, spots, y0, y1):                                                 # what the camera may not stand in: the outline of a group of points, at every spot of the part
    if not len(a): return
    lo, hi = a.min(0), a.max(0)
    for x, y, z, t, *_ in spots: cx, cz, c, s = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2, np.cos(t), np.sin(t); walk["solids"].append([round(float(v), 3) for v in (x + cx * c + cz * s, z - cx * s + cz * c, t, (hi[0] - lo[0]) / 2, (hi[2] - lo[2]) / 2, y + (lo[1] if y0 is None else y0), y + (hi[1] if y1 is None else y1))])
for p in d["parts"]:
    for x, y, z, t, *_ in p["spots"]:
        H, c, s = SHAPES.get(p["name"], {}), np.cos(t), np.sin(t); at = lambda a, b: [round(float(x + a * c + b * s), 3), round(float(z - a * s + b * c), 3)]
        walk["posts"] += [at(a, b) + [r] for a, b, r in H.get("posts", [])]; walk["boxes"] += [at(a, b) + [t, u, v] for a, b, u, v in H.get("boxes", [])]; walk["solids"] += [at(a, b) + [t, u, v, round(y + e, 3), round(y + g, 3)] for a, b, u, v, e, g in H.get("solids", [])]
    a = np.frombuffer(raw, "f4", p["P"][1], p["P"][0]).reshape(-1, 3)
    if p["name"] in SHAPES: continue
    if p["name"] in DOOR:                                                       # awnings, from the wall to their edge
        q = a[(a[:, 2] > .55) & (a[:, 1] > 2.3) & (a[:, 1] < 6)]; q = np.concatenate([q, q * [1, 1, 0]]) if len(q) else q; solid(q, p["spots"], None, 3.8)
    elif p["name"].startswith(("fruit", "sign-times", "tram", "puzzle", "board", "statue", "art-wall", "shape-wall", "kite-stall")): solid(a[a[:, 1] < 1.5] if p["name"].startswith(("fruit", "kite-stall")) else a, p["spots"], None, None); p["name"].startswith(("fruit", "kite-stall")) and solid(a[a[:, 1] > 1.9], p["spots"], None, None)
    elif p["name"] == "fountain-ring": q = a[a[:, 1] > 2.2]; q = q[np.abs(q[:, 0]) < 5]; solid(q, p["spots"], .5, None)                                  # the ring and the falling water
    elif p["name"] in ("bench", "ruler-bench", "planter", "bin", "bollard", "bridge-stone"): solid(a if p["name"] != "bridge-stone" else a[:0], p["spots"], None, None)
for p in d["parts"]:
    if p["name"] in SHAPES or "house" in p["name"] or p["name"] in DOOR or p["name"].startswith("board-") or p["name"] in ("city-corner", "fountain-ring", "quay", "boat", "boat-blue", "bridge-stone", "signpost", "depth-gauge"): continue
    a = np.frombuffer(raw, "f4", p["P"][1], p["P"][0]).reshape(-1, 3); a = a[a[:, 1] < 1.4]; lo, hi = a.min(0), a.max(0)
    for x, y, z, t, *_ in p["spots"]:
        if p["name"] in ("lamp", "bollard", "bin"): walk["posts"].append([x, z, .16 if p["name"] == "lamp" and "water" in A else round(float(hi[0]), 2)])
        else: cx, cz, c, s = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2, np.cos(t), np.sin(t); walk["boxes"].append([round(float(v), 3) for v in (x + cx * c + cz * s, z - cx * s + cz * c, t, (hi[0] - lo[0]) / 2, (hi[2] - lo[2]) / 2)])
import solids; print("read off the shapes: %d to walk round, %d for the camera" % solids.add(walk, d["parts"], raw)); solids.ends(walk, d["parts"], raw)
house = next((q for q in d["parts"] if q["name"] == "element-house"), None)
if house:                                                                   # what a touch on an element says
    M = os.path.dirname(os.path.abspath(__file__)) + "/../../packages/world/model/"; he, hue = json.load(open(M + "../src/town/lab/table.json")), json.load(open(M + "element_colours.json"))
    d["wall"] = dict(spot=house["spots"][0][:4], words=[[k, *v, hue[k]] for k, v in he.items()])
json.dump(d, open(out + "/area.json", "w"), separators=(",", ":")); shutil.copy(src + "/area.bin", out)
print({f: os.path.getsize(f"{out}/{f}") // 1024 for f in sorted(os.listdir(out))})

for n in ("body", "hair", "skin"): Image.open(f"{out}/paint-{n}.png").save(f"{out}/paint-{n}.webp", quality=93, method=6)
if len(sys.argv) > 3:                                                           # the page may not fetch, so its files travel as text
    import base64, zlib; web = sys.argv[3]; os.makedirs(web, exist_ok=True); z = lambda x: x if x[:1] == b"\x78" else zlib.compress(x, 9)     # her file comes already compressed
    b = lambda f: base64.b64encode((z if f.endswith(".bin") else bytes)(open(f"{out}/{f}", "rb").read())).decode()
    G = "../../node_modules/@fontsource-variable/rubik/files/rubik-%s-wght-normal.woff2"; [shutil.copy(G % k, f"{out}/rubik-{k}.woff2") for k in ("hebrew", "latin")]
    for name, files in (("base", ["area.json", "area.bin", "fig.bin", "paint-body.webp", "paint-hair.webp", "paint-skin.webp", "rubik-hebrew.woff2", "rubik-latin.woff2"]), ("small", [f"{n}-s.webp" for n in A["pictures"]]), ("large", [f"{n}.webp" for n in A["pictures"]])):
        open(f"{web}/{name}.js", "w").write("Object.assign(globalThis.DATA??={}," + json.dumps({f: b(f) for f in files}) + ");\n"); print(name, os.path.getsize(f"{web}/{name}.js") // 1024, "KB")
    page = open("view/index.html").read().replace("TITLE", A["title"]).replace("NAME", A["name"]); open(f"{web}/index.html", "w").write(page)
