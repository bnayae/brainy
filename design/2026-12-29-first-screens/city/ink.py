"""python ink.py NAME...   Turns the passes in shots/ into ink drawings in shots/NAME-ink.png."""
import sys, json, re
import numpy as np, OpenEXR
from PIL import Image
from scipy import ndimage as N
def load(p):
    f = OpenEXR.File(p, separate_channels=True); c = {k: q for i in range(len(f.parts)) for k, q in f.channels(i).items()}; g = lambda k: np.asarray(c[[x for x in c if re.search(k, x)][0]].pixels, np.float32); return c, g
import os
SOFT_ = ("leaf", "grass", "bark"); CALM_ = ("sand", "fall", "rock", "snow", "paving"); WET = ("water", "shallow")
def ink(n, seed=3):
    air = n.startswith(("map-", "n_map", "login")); SOFT, CALM = (("leaf", "bark"), CALM_ + ("grass",)) if air else (SOFT_, CALM_); q_ = .34 if air else 1      # from the air a tree is a small thing
    p = f"shots/{n}"; _, a = load(p + "-a.exr"); _, b = load(p + "-b.exr"); mats = {int(k): v for k, v in json.load(open(p + "-mat.json")).items()}; rnd = np.random.default_rng(seed)
    v = lambda g, k, c: np.nan_to_num(np.stack([g(rf"{k}\.{x}$") for x in c], -1), posinf=0, neginf=0)
    idx = np.rint(a(r"Index\.(X|V)$|IndexMA|Material Index")).astype(int); K = int(max(mats)) + 1; cls = lambda ns: np.isin(idx, [i for i, m in mats.items() if any(m.startswith(q) for q in ns)])
    H, W = idx.shape; k = H / 900; z = b(r"Depth\.(Z|V)$|\.Z$"); al = N.gaussian_filter(b(r"Combined\.A$"), .5); z = np.where((z > 1e6) | ~np.isfinite(z), 4000, z); nor = v(b, "Normal", "XYZ")
    col = np.clip(v(a, "Diffuse Color|DiffCol", "RGB") + .5 * v(a, "Glossy Color|GlossCol", "RGB") + np.clip(v(a, "Emission|Emit", "RGB"), 0, 1.5) * .6, 0, 2) ** .6
    d = lambda x, s: np.stack([N.gaussian_filter(x, s, order=(0, 1)), N.gaussian_filter(x, s, order=(1, 0))]); mag = lambda x, s: np.sqrt((d(x, s) ** 2).sum(0)); s = max(.6, .75 * k)
    en = np.sqrt(sum(mag(nor[..., i], s) ** 2 for i in range(3))) * s; iz = 1 / z; lap = np.abs(N.laplace(N.gaussian_filter(iz, s))) * .8 * z; ec = np.sqrt(sum(mag(col[..., i], s * 1.15) ** 2 for i in range(3))) * s; ea = mag(al, s) * s
    soft, calm, wet = (N.gaussian_filter(cls(q).astype(np.float32), s) for q in (SOFT, CALM, WET)); st = lambda x, lo, hi: np.clip((x - lo) / (hi - lo), 0, 1)
    en = en * (1 - .55 * calm); e = np.maximum.reduce([st(en, .16, .42), st(lap, .012, .04), st(ea, .12, .3) * 1.0, st(ec, .09, .22) * .85 * (1 - calm) * (1 - wet)])
    if air: wt = N.gaussian_filter(cls(("shallow", "water")).astype(np.float32), s); e = np.maximum(e, st(mag(wt, s) * s, .12, .3) * .9)
    lf = cls(SOFT).astype(np.float32); dn = N.gaussian_filter(lf, 3.2 * k * q_); rg = N.gaussian_filter((dn > .42).astype(np.float32), 1.0 * k * (.7 if air else 1)); sil = st(mag(rg, .7 * k) * k, .10, .24) * (.62 if air else 1); bits = st(N.gaussian_filter(rnd.standard_normal((H, W)).astype(np.float32), 3 * k) * 3 * k * 3.5, .7, 1.3); e = e * (1 - np.clip(soft * 1.6 + N.maximum_filter(lf, 3) * .8, 0, 1)) + np.clip(np.maximum(sil, st(lap, .02, .08) * bits * (rg > .5)), 0, 1)
    raw = np.maximum.reduce([en / .42, lap / .04, ea / .3, ec * (1 - calm) * (1 - wet) / .22]) + rnd.random((H, W)) * 1e-4; thin = e * (raw >= N.maximum_filter(raw, footprint=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], bool)) - 1e-6); dn2 = st(N.gaussian_filter(e, 8 * k), .40, .58); e = e * (1 - dn2) + dn2 * N.gaussian_filter(thin, .5) * 2.1      # where lines crowd, a finer pen
    e = np.clip(e, 0, 1)
    # A hand's line: a little wobble, drawn twice, and it fades with distance
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); wob = lambda q, am, sg: N.gaussian_filter(rnd.standard_normal((H, W)).astype(np.float32), sg * k) * sg * k * am * 3.4
    def warp(im, am): return N.map_coordinates(im, [yy + wob(0, am, 22) + wob(0, am * .3, 6), xx + wob(0, am, 22) + wob(0, am * .3, 6)], order=1, mode="nearest")
    far = np.clip(1.25 - np.log2(np.maximum(z, 1) / (np.percentile(z[al > .5], 40) if (al > .5).any() else 1)) * .22, .30, 1); near = N.maximum_filter(np.where(al > .5, far, 0), int(3 * k) | 1); near = np.where(near == 0, 1, near); e = e * N.gaussian_filter(near, s)
    line = np.maximum(warp(e, .75 * k), .55 * warp(e, 1.7 * k) ** 1.5)
    # Hatching where the sun does not reach
    sh = N.gaussian_filter(v(b, "Combined", "RGB").mean(-1), 2.2 * k) / np.maximum(N.gaussian_filter(al, 2.2 * k), .05); hi = np.percentile(sh[al > .5], 85) if (al > .5).any() else 1; sh = np.where(al > .5, sh / hi, 2)
    def hatch(an, gap, wd, lo, hi_): t = xx * np.sin(an) + yy * np.cos(an) + wob(0, 1.1 * k, 30); f = np.abs(((t / (gap * k)) % 1) - .5) * gap * k; ln = np.clip(wd * k + .5 - f, 0, 1); brk = N.gaussian_filter(rnd.standard_normal((H, W)).astype(np.float32), 5 * k); return ln * st(hi_ - sh + brk / brk.std() * .04, 0, .10)
    h = np.maximum(hatch(.72, 6.2, .42, 0, .50) * .85, hatch(-.80, 7, .40, 0, .26) * .8); h = warp(h, .5 * k) * near * (1 - .75 * soft) * (1 - .8 * wet) * (al > .5)
    if n.startswith(("n_times", "table")):                                 # here it matters which windows are lit, so the dark ones are filled
        em = a(r"Emission\.R$|Emit\.R$"); dk = N.gaussian_filter((cls(("glass",)) & (v(a, "(?:Emission|Emit)", "RGB").max(-1) < .4)).astype(np.float32), .6 * k); h = np.maximum(h, np.maximum(hatch(.72, 4.4, .8, 0, 9), hatch(-.80, 4.4, .6, 0, 9)) * dk)
    # A few short strokes on the water
    w = np.zeros((H, W), np.float32); wy, wx = np.nonzero(cls(WET) & (al > .5))
    if len(wy):
        for i in rnd.integers(0, len(wy), int(len(wy) / (2600 * k * k))):
            y, x = wy[i], wx[i]; L = int(min(46, 900 / z[y, x] + 5) * k); 
            for t in range(L):
                X = x + t
                if X < W and idx[y, X] == idx[y, x]: Y = int(y + 1.6 * k * np.sin(t / L * 3.1)); Y = min(H - 1, Y); w[Y, X] = .75; w[max(0, Y - 1), X] = max(w[max(0, Y - 1), X], .4)
    gm = np.isin(idx, [q for q, m in mats.items() if m.startswith("glyph")]).astype(np.float32) if n.split("-")[0] in ("world", "map", "login", "door") or n.startswith("n_") else 0 * al
    halo = np.clip(N.gaussian_filter(N.maximum_filter(gm, int(7 * k) | 1), .8 * k), 0, 1); line, h, w = line * (1 - halo), h * (1 - halo), w * (1 - halo); dots = N.gaussian_filter(gm, .5 * k) + N.gaussian_filter(cls(("bulb",)).astype(np.float32), .5 * k); out = np.clip(np.maximum.reduce([line * (1 - .0 * dots), h, w, dots]), 0, 1); g = Image.fromarray((np.clip(1 - out * .94, 0, 1) * 255).astype(np.uint8))
    if n.startswith("t_"): g = Image.merge("LA", (g, Image.fromarray((np.clip(np.maximum(N.gaussian_filter(N.binary_dilation(al > .4, iterations=2).astype(np.float32), .8), 0), 0, 1) * 255).astype(np.uint8))))
    g.save(f"shots/{n}-ink.png")
if __name__ == "__main__":
    import glob
    for n in sys.argv[1:] or sorted(f[6:-6] for f in glob.glob("shots/*-b.exr")): ink(n); print("ink", n)
