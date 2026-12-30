"""Packs what street.py and hero.py made into packages/world/assets: one file of geometry, and the maps of each look.

python pack.py [near far ground decal sky mesh]      City maps are what Blender painted. Sketch maps are drawn here, from the same faces: lines on the edges, hatching in the shade.
"""
import json, math, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as N
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get("STREET_WORK", HERE + "/work"); OUT = HERE + "/../assets"; os.makedirs(OUT, exist_ok=True); Image.MAX_IMAGE_PIXELS = None
D = np.load(WORK + "/street.npz")
# width of a line and distance between hatching strokes, in metres; the far neighbourhood is drawn with a thicker pen
PEN = dict(near=(.034, .17), decal=(.03, .17), ground=(.045, .24), far=(.17, .85)); QUALITY = dict(near=80, far=78, ground=74, decal=84)

def finish(a):
    """The same finish as the design's pictures: a little more colour and contrast."""
    g = a.mean(-1, keepdims=True); a = np.clip(g + (a - g) * 1.22, 0, 1); return a * .55 + (a * a * (3 - 2 * a)) * .45
def size(name): return Image.open(f"{WORK}/{name}-color.png").size
def city(name):
    a = np.asarray(Image.open(f"{WORK}/{name}-color.png").convert("RGB"), np.float32) / 255 if False else read16(f"{WORK}/{name}-color.png")
    im = Image.fromarray((finish(a) * 255 + .5).astype(np.uint8))
    if name == "decal": al = np.load(WORK + "/decal-alpha.npy").astype(np.float32); im.putalpha(Image.fromarray((np.clip(al, 0, 1) * 255).astype(np.uint8)).resize(im.size, Image.BILINEAR))
    save(im, f"city-{name}", QUALITY[name])
def read16(p):
    import bpy
    im = bpy.data.images.load(p); im.colorspace_settings.name = "Non-Color"; a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); return np.clip(a.reshape(im.size[1], im.size[0], -1)[::-1, :, :3], 0, 1)
def save(im, n, q): im.save(f"{OUT}/{n}.webp", quality=q, method=6); print(n, im.size, os.path.getsize(f"{OUT}/{n}.webp") // 1024, "KB", flush=True)

def mesh(name):
    k = "map_" + name + "_"; V, L, T, U = (D[k + c] for c in "vltu"); mat = D[k + "m"][D[k + "mi"][D[k + "pt"]]]; return V, L, T, U, mat
def sketch(name):
    if name == "decal": return paint()
    V, L, T, U, mat = mesh(name); W, H = size(name); pen, gap = PEN[name]
    P = V[L[T]]; uv = U[T] * [W, H]; uv[..., 1] = H - uv[..., 1]; nrm = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); area = np.linalg.norm(nrm, axis=1); nrm /= np.maximum(area, 1e-12)[:, None]
    e1, e2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; ua = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]); dens = math.sqrt(np.median((ua / np.maximum(area, 1e-9))[area > np.percentile(area, 50)])); print(name, "texels a metre", round(dens))
    ids = Image.new("I", (W, H), 0); d = ImageDraw.Draw(ids)
    for i, q in enumerate(uv): d.polygon([tuple(c) for c in q], fill=i + 1)
    ids = np.asarray(ids); yy, xx = np.nonzero(ids); t = ids[yy, xx] - 1        # where on the street is this point of the map
    det = e1[t, 0] * e2[t, 1] - e1[t, 1] * e2[t, 0]; det = np.where(np.abs(det) < 1e-9, 1e-9, det); q = np.stack([xx + .5, yy + .5], 1) - uv[t, 0]; a = (q[:, 0] * e2[t, 1] - q[:, 1] * e2[t, 0]) / det; b = (e1[t, 0] * q[:, 1] - e1[t, 1] * q[:, 0]) / det
    p = P[t, 0] + a[:, None] * (P[t, 1] - P[t, 0]) + b[:, None] * (P[t, 2] - P[t, 0]); n = np.abs(nrm[t]); flat = n[:, 2] > .7; side = n[:, 0] > n[:, 1]; h = np.where(side, p[:, 1], p[:, 0]); v = np.where(flat, p[:, 1], p[:, 2])
    li = np.load(f"{WORK}/{name}-light.npy").astype(np.float32).mean(-1); li = np.asarray(Image.fromarray(N.gaussian_filter(li, 1.2)).resize((W, H), Image.BILINEAR)); s = li[yy, xx]; s = s / np.percentile(s, 80); rng = np.random.default_rng(4)
    wob = N.gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), 14); wob = (wob / wob.std())[yy, xx] * gap * .10
    def hatch(u, g, lo, hi): f = np.abs(((u + wob) / g) % 1 - .5) * g; return np.clip((pen * .36 - f) * dens + .5, 0, 1) * np.clip((hi - s) / (hi - lo), 0, 1)
    ink = np.zeros((H, W), np.float32); ink[yy, xx] = np.maximum(hatch((h + v) * .707, gap, .34, .44), hatch((h - v * .6) * .857, gap * 1.15, .12, .20)) * .85
    # Lines: every edge where the surface turns, ends, or changes its material
    key = np.unique(np.round(V, 3), axis=0, return_inverse=True)[1].reshape(-1)[L[T]]; edges = {}
    for i in range(len(T)):
        for j in range(3): a_, b_ = key[i, j], key[i, (j + 1) % 3]; edges.setdefault((min(a_, b_), max(a_, b_)), []).append((i, j))
    big = Image.new("L", (W * 2, H * 2), 0); dr = ImageDraw.Draw(big); w = max(2, round(pen * dens * 2)); r = w / 2
    for k, f in edges.items():
        if len(f) == 2 and nrm[f[0][0]] @ nrm[f[1][0]] > .86 and mat[f[0][0]] == mat[f[1][0]]: continue
        for i, j in f:
            p0, p1 = uv[i, j] * 2, uv[i, (j + 1) % 3] * 2; dr.line([tuple(p0), tuple(p1)], fill=255, width=w)
            for c in (p0, p1): dr.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=255)
    line = np.asarray(big.resize((W, H), Image.BOX), np.float32) / 255; vary = N.gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), 5); line = np.clip(line * (1 + .22 * vary / vary.std()), 0, 1)
    out = np.maximum(ink, line); m = ids > 0; ix = N.distance_transform_edt(~m, return_distances=False, return_indices=True); out = np.where(m, out, out[ix[0], ix[1]])
    save(Image.fromarray(((1 - out * .94) * 255 + .5).astype(np.uint8)), f"sketch-{name}", 72)

def paint():
    """The pictures on the walls, as their outlines."""
    W, H = size("decal"); c = read16(f"{WORK}/decal-color.png"); al = np.asarray(Image.fromarray(np.load(WORK + "/decal-alpha.npy").astype(np.float32)).resize((W, H), Image.BILINEAR)); c = c * al[..., None] + (1 - al[..., None]) * .8; k = W / 1024
    g = np.sqrt(sum(N.gaussian_gradient_magnitude(c[..., i], 1.3 * k) ** 2 for i in range(3))) * k; ink = np.clip(g / .06 - .4, 0, 1); im = Image.fromarray(((1 - ink * .94) * 255).astype(np.uint8)).convert("RGB")
    im.putalpha(Image.fromarray((np.clip(np.maximum(N.maximum_filter(al, 5) > .4, ink), 0, 1) * 255).astype(np.uint8))); save(im, "sketch-decal", 80)
def sky():
    for n in ("sky-far", "sky-only"):
        a = np.asarray(Image.open(f"{WORK}/{n}.png").convert("RGB"), np.float32) / 255
        if n == "sky-far": far = a
        else: g = np.sqrt(sum(N.gaussian_gradient_magnitude(far[..., i] - a[..., i], .9) ** 2 for i in range(3))); save(Image.fromarray(((1 - np.clip(g / .10 - .25, 0, 1) * .9) * 255).astype(np.uint8)), "sketch-sky-far", 72)
        save(Image.fromarray((finish(a) * 255).astype(np.uint8)), "city-" + n, 82)
def blob(parts):
    """Several arrays in one file: how long the list is, the list, and the numbers."""
    head, data, at = {}, [], 0
    for k, a in parts.items():
        if isinstance(a, (list, dict, int, float)): head[k] = a; continue
        b = a.tobytes(); head[k] = dict(at=at, type=a.dtype.name, size=list(a.shape)); b += b"\0" * (-len(b) % 4); data.append(b); at += len(b)
    j = json.dumps(head, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); return struct.pack("<I", len(j)) + j + b"".join(data)
def small(V): lo, hi = V.min(0), V.max(0); s = float((hi - lo).max() / 65535); c = lo + 32768 * s; return np.clip(np.round((V - c) / s), -32768, 32767).astype(np.int16), dict(scale=s, move=[float(x) for x in c])
def y_up(V): return np.stack([V[..., 0], V[..., 2], -V[..., 1]], -1)
def geometry():
    out = {}
    for n in ("near", "ground", "far", "decal"):
        V, L, T, U, mat = mesh(n); K_ = np.concatenate([V[L], U], 1); u, inv = np.unique(np.round(K_, 5), axis=0, return_inverse=True); p, how = small(y_up(u[:, :3])); f = inv.reshape(-1)[T]
        out |= {n: how, n + "P": np.concatenate([p, np.zeros((len(p), 1), np.int16)], 1), n + "U": np.round(np.clip(u[:, 3:], 0, 1) * 65535).astype(np.uint16), n + "I": f.reshape(-1).astype(np.uint16 if len(u) < 65536 else np.uint32)}; print(n, len(u), len(f))
    V, L, ps, pn, mi, names = D["leaf_v"], D["leaf_l"], D["leaf_ps"], D["leaf_pn"], D["leaf_mi"], D["leaf_m"]; col = np.asarray(Image.open(WORK + "/leaf-color.png").convert("RGB"))[::-1].reshape(-1, 3)[: len(ps)]        # Blender counts rows from the bottom
    col = (finish(col[None].astype(np.float32) / 255)[0] * 255).astype(np.uint8)
    img = Image.open(WORK + "/leaf-color.png"); leaf = np.array([names[i].startswith("leaf") for i in mi]) & (pn == 4); rng = np.random.default_rng(2); q = np.nonzero(leaf)[0]; P = V[L[ps[q][:, None] + np.arange(4)]]; near = P[:, 0, 1] < 30
    keep = rng.random(len(q)) < np.where(near, .85, .8); q, P, near = q[keep], P[keep], near[keep]; c = P.mean(1, keepdims=True); P = c + (P - c) * np.where(near, 1.12, 1.15)[:, None, None]; o = rng.permutation(len(q)); P, cc = P[o], col[q[o]].astype(np.float32)
    mid = np.median(cc, 0); dark = np.clip(1 - cc.mean(1) / (mid.mean() * .62), 0, 1)[:, None]; cc = np.clip(cc * (1 - dark) + mid * .62 * dark, 0, 255).astype(np.uint8)        # no leaf is black
    p, how = small(y_up(P.reshape(-1, 3))); out |= dict(leaf=how, leafP=np.concatenate([p, np.zeros((len(p), 1), np.int16)], 1), leafC=np.concatenate([cc, np.full((len(cc), 1), 255, np.uint8)], 1)); print("leaves", len(P))
    B = [i for i in range(len(ps)) if not names[mi[i]].startswith("leaf")]; pts, idx, cs = [], [], []
    for i in B: k = len(pts); R = V[L[ps[i]: ps[i] + pn[i]]]; pts.extend(R); cs.extend([col[i]] * len(R)); idx.extend((k, k + j, k + j + 1) for j in range(1, len(R) - 1))
    p, how = small(y_up(np.array(pts))); out |= dict(bark=how, barkP=np.concatenate([p, np.zeros((len(p), 1), np.int16)], 1), barkC=np.concatenate([np.array(cs), np.full((len(cs), 1), 255)], 1).astype(np.uint8), barkI=np.array(idx).reshape(-1).astype(np.uint32)); print("bark", len(idx))
    open(OUT + "/street.bin", "wb").write(blob(out)); h = np.load(WORK + "/hero.npz"); vz = np.load(WORK + "/visor.npz"); V, F, w = h["v"], h["f"], h["w"]
    if np.einsum("ij,ij->", V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])) < 0: F = F[:, ::-1]; print("the explorer was inside out")
    N_ = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); [np.add.at(N_, F[:, i], fn) for i in range(3)]; N_ /= np.maximum(np.linalg.norm(N_, axis=1), 1e-9)[:, None]; o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww /= ww.sum(1, keepdims=True)
    srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055); p, how = small(y_up(V)); g = np.zeros(len(V)); g[:] = h["glow"]
    out = dict(hero=how, P=np.concatenate([p, np.zeros((len(p), 1), np.int16)], 1), N=np.concatenate([np.round(y_up(N_) * 127), np.zeros((len(p), 1))], 1).astype(np.int8), C=np.concatenate([np.round(np.clip(srgb(np.clip(h["c"], 0, 1)), 0, 1) * 255), g[:, None] * 255], 1).astype(np.uint8), J=o.astype(np.uint8), W=np.round(ww * 255).astype(np.uint8), I=F.reshape(-1).astype(np.uint16), joints={str(k): [float(x) for x in y_up(q)] for k, q in zip(h["names"], h["joints"])}, hands=[[float(x) for x in y_up(q)] for q in h["hands"]])
    f = vz["t"].reshape(-1); out |= dict(faceP=y_up(vz["v"][f]).astype(np.float32), faceU=vz["uv"].reshape(-1, 2).astype(np.float32)); open(OUT + "/hero.bin", "wb").write(blob(out)); print({n: os.path.getsize(f"{OUT}/{n}") // 1024 for n in ("street.bin", "hero.bin")})
if __name__ == "__main__":
    for a in sys.argv[1:] or ["mesh", "sky", "near", "far", "ground", "decal"]:
        if a == "mesh": geometry()
        elif a == "sky": sky()
        else: city(a); sketch(a)
