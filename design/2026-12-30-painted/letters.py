"""python letters.py   The painter may change a letter or a number. This keeps the painted glass of every element and puts back the letters of the sheet, which come from the list."""
import sys, os; import numpy as np; from PIL import Image; from scipy import ndimage as N
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H + "/../../packages/world/model")
D = H + "/../2026-12-29-first-screens/city/shots/paint/"; src = sys.argv[1]
P = np.asarray(Image.open(src).convert("RGB").resize((1920, 1080), Image.LANCZOS)).astype(float); S = np.asarray(Image.open(D + "sheet-elements.png").convert("RGB").resize((1920, 1080), Image.LANCZOS)).astype(float); O = P.copy()
def at(z):
    for row, (first, last) in enumerate(((1, 2), (3, 10), (11, 18), (19, 36), (37, 54), (55, 86), (87, 118)), 1):
        if not first <= z <= last: continue
        i = z - first
        if row == 1: return (1 if i == 0 else 18), row
        if row < 4: return (i + 1 if i < 2 else i + 11), row
        if row < 6: return i + 1, row
        return (i + 1, row) if i < 2 else (i + 1, row + 2) if i < 17 else (i - 13, row)
cw, ch, g1, K = 1.34, 1.52, 7.0, 1920 / 36
T = [at(z) for z in range(1, 119)] + [(3, 6), (3, 7)]
for c, r in T:
    x, z = ((c - 9.5) * cw, g1 + ch * (7 - r + .5)) if r < 8 else ((c - 10) * cw, g1 - .62 - (r - 8) * 1.42 - .28); h = ch if r < 8 else 1.34
    x0, x1 = (round((x + s * cw * .33 + 12.8) * K) for s in (-1, 1)); y0, y1 = (round(540 - (z + s * h * .33 - 9.6) * K) for s in (1, -1))
    s, p = S[y0:y1, x0:x1], P[y0:y1, x0:x1]; face = np.median(s.reshape(-1, 3), 0); far = np.abs(s - face).max(-1); m = np.clip(far / max(60, far.max() * .8), 0, 1)[..., None]
    pf = np.median(p.reshape(-1, 3), 0); clean = np.abs(p - pf).max(-1) < 22; w = N.gaussian_filter(clean.astype(float), 5) + 1e-3; glass = np.stack([N.gaussian_filter(p[..., k] * clean, 5) / w for k in range(3)], -1)
    ink = s[far > far.max() * .85].mean(0); O[y0:y1, x0:x1] = glass * (1 - m) + ink * m
Image.fromarray(O.clip(0, 255).astype("uint8")).save(H + "/painted/elements.webp", quality=93)
