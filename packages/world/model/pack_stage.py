"""Packs what stage.py made into packages/world/assets: one file of geometry, and the maps of each look.

python pack_stage.py [mesh near ground around]
The light of the show is kept apart, three groups of lamps in the three colours of one picture, so the game can turn each on.
"""
import os, sys, shutil
import numpy as np
from PIL import Image
from scipy import ndimage as N
MODEL = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get("STAGE_WORK", MODEL + "/work"); OUT = MODEL + "/../assets/stage"; TMP = WORK + "/pack"
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
D = np.load(WORK + "/stage.npz"); np.savez(TMP + "/street.npz", **{"map_" + k: D[k] for k in D.files})
os.environ["STREET_WORK"] = TMP; sys.path.insert(0, MODEL)
import pack as P
P.OUT = TMP; P.PEN = dict(near=(.020, .085), ground=(.04, .30))
# How bright the brightest of the show is, before it is squeezed into a picture.
MOST = dict(near=2.4, ground=1.6)
def keep(name, to): shutil.move(f"{TMP}/{name}.webp", f"{OUT}/{to}.webp"); print(to, os.path.getsize(f"{OUT}/{to}.webp") // 1024, "KB")
def geometry():
    out = {}
    for n in ("near", "ground"):
        V, L, T, U, mat = P.mesh(n); u, inv = np.unique(np.round(np.concatenate([V[L], U], 1), 5), axis=0, return_inverse=True); p, how = P.small(P.y_up(u[:, :3])); f = inv.reshape(-1)[T]
        out |= {n: how, n + "P": np.concatenate([p, np.zeros((len(p), 1), np.int16)], 1), n + "U": np.round(np.clip(u[:, 3:], 0, 1) * 65535).astype(np.uint16), n + "I": f.reshape(-1).astype(np.uint16 if len(u) < 65536 else np.uint32)}; print(n, len(u), "points", len(f), "triangles")
    # The last triangles are what the band plays on.
    pt = D["near_pt"]; out["kit"] = int((pt < pt.max() + 1 - int(D["kit_n"][0])).sum()) * 3; print("kit from", out["kit"] // 3)
    open(OUT + "/stage.bin", "wb").write(P.blob(out)); print(os.path.getsize(OUT + "/stage.bin") // 1024, "KB")
def maps(name):
    a = P.read16(f"{WORK}/{name}-house.png"); P.save(Image.fromarray((P.finish(a) * 255 + .5).astype(np.uint8)), "x", 80 if name == "near" else 78); keep("x", "city-" + name)
    g = np.stack([np.load(f"{WORK}/{name}-{k}.npy").astype(np.float32) @ np.array([.3, .55, .15], np.float32) for k in ("left", "right", "back")], -1); g = N.gaussian_filter(g, (.7, .7, 0))
    P.save(Image.fromarray((np.sqrt(np.clip(g / MOST[name], 0, 1)) * 255 + .5).astype(np.uint8)), "x", 76); keep("x", "glow-" + name)
    shutil.copy(f"{WORK}/{name}-house.png", f"{TMP}/{name}-color.png"); shutil.copy(f"{WORK}/{name}-shade.npy", f"{TMP}/{name}-light.npy"); (P.sketch if name == "near" else slabs)(name); keep("sketch-" + name, "sketch-" + name)
def slabs(name):
    """The ground as a drawing: slabs, a few cracks, and strokes of shade next to what stands on it."""
    W, H = 1536, 1991; k = W / 27; yy, xx = np.mgrid[:H, :W].astype(np.float32); x, y = xx / k - 13.5, 22 - yy / k; rng = np.random.default_rng(5); w = N.gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), 18); w = w / w.std() * .014
    d = np.minimum(np.abs((x + w) % 1 - .5), np.abs((y + w) % 1 - .5)); line = np.clip((d - .478) * k + .5, 0, 1); n = N.gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), (1.6, 7)); n /= n.std(); grain = np.clip(n - 2.6, 0, 1) * .7
    s = np.load(f"{TMP}/ground-light.npy").astype(np.float32).mean(-1); s = np.asarray(Image.fromarray(N.gaussian_filter(s, 5)).resize((W, H), Image.BILINEAR)); s = s / np.percentile(s, 70); hatch = np.clip((.02 - np.abs(((x + y + w) / .26) % 1 - .5) * .26) * k + .5, 0, 1) * np.clip((.62 - s) / .3, 0, 1) * .6
    P.save(Image.fromarray(((1 - np.maximum(np.maximum(line * .6, grain), hatch) * .94) * 255 + .5).astype(np.uint8)), "sketch-ground", 72)
def around():
    a = Image.open(WORK + "/around-city.png"); P.save(a, "x", 80); keep("x", "city-around")
    # Drawn: the edges of the houses, and only paper where the sky is.
    h = np.asarray(Image.open(WORK + "/houses.png").convert("RGBA"), np.float32) / 255; k = h.shape[1] / 3072; c = h[..., :3] * h[..., 3:] + (1 - h[..., 3:]); g = np.sqrt(sum(N.gaussian_gradient_magnitude(c[..., i], .8 * k) ** 2 for i in range(3))) * k
    ink = np.clip(g / .16 - .35, 0, 1); H = len(ink); lat = np.linspace(52, -62, H)[:, None]; ink *= np.clip((lat + 30) / 24, .12, 1); dark = np.clip(.16 - c.mean(-1), 0, .16) / .16; yy, xx = np.mgrid[:H, :h.shape[1]]; ink = np.maximum(ink, (np.abs(((xx + yy) / (9 * k)) % 1 - .5) < .16) * dark * .55 * (lat > -8))
    P.save(Image.fromarray(((1 - ink * .8) * 255 + .5).astype(np.uint8)), "x", 70); keep("x", "sketch-around")
if __name__ == "__main__":
    for a in sys.argv[1:] or ["mesh", "near", "ground", "around"]: dict(mesh=geometry, around=around).get(a, lambda: maps(a))()
