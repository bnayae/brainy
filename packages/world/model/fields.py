"""The fields beside the city, taken from their own drawing: what stands still is the drawing itself, laid on simple shapes (src/fields/).

python fields.py FROM PROPS [meadow paving near beds plants]
FROM is fields-before (design/2026-12-30-painted/painted), and PROPS the sheet with the painted trees (assets/geometry/props.webp).
In metres, like the layout that was painted: x goes right, y away from us and z up. The front of the fields is y = 0.
meadow: the drawing without everything that stands in the middle, and wider on both sides. near: the barn, the bales and the fence, cut out.
paving: eight stones, to be laid again and again. beds: the earth from above and from the front. plants: trees from the sheet, and crops that are drawn here in the same hand.
"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as N, sparse as S
from scipy.sparse.linalg import cg
OUT = os.path.dirname(os.path.abspath(__file__)) + "/../assets/fields"; os.makedirs(OUT, exist_ok=True)
W, H, PAD = 2720, 1530, 560
# The camera of the drawing. src/fields/drawing.ts has it too.
EYE = np.array([0, -8.6, 7.6]); F = np.array([0, 8.6, 0]) - EYE; F /= np.linalg.norm(F); R = np.cross(F, [0, 0, 1]); R /= np.linalg.norm(R); U = np.cross(R, F); LENS = H / 2 / math.tan(math.radians(30))
def seen(p): d = np.asarray(p, float) - EYE; z = d @ F; return np.stack([W / 2 + LENS * (d @ R) / z, H / 2 - LENS * (d @ U) / z], -1)
def take(A, y, x): return np.stack([N.map_coordinates(A[..., c], [y, x], order=1, mode="nearest") for c in range(A.shape[-1])], -1)
def flat(A, at, w, h):
    """A flat piece of the world, straight from the front. `at` gives the place of every dot, from 0 to 1 to the right and down."""
    v, u = np.mgrid[:h, :w]; q = seen(at((u + .5) / w, (v + .5) / h)); return take(A, q[..., 1] - .5, q[..., 0] - .5)
def poly(*rings, w=W, grow=0):
    """Rings of points on the drawing at half its size."""
    m = Image.new("L", (w, H)); d = ImageDraw.Draw(m); [d.polygon([(x * 2, y * 2) for x, y in r], fill=255) for r in rings]; m = np.asarray(m) > 0; return N.binary_dilation(m, iterations=grow) if grow else m
def save(a, name, q=82):
    a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); Image.fromarray(a).save(f"{OUT}/{name}.webp", quality=q, method=6, alpha_quality=90); print(name, a.shape, os.path.getsize(f"{OUT}/{name}.webp") // 1024, "KB")

# ---- The drawing without what stands in the middle
def fill(A, M_, sy, sx):
    """Fills M_ with the picture at (sy, sx), and lets the colours run in from the edges. Two places that aren't neighbours there make no edge here."""
    h_, w_ = M_.shape; ys, xs = np.nonzero(M_); y0, y1, x0, x1 = max(0, ys.min() - 2), min(h_, ys.max() + 3), max(0, xs.min() - 2), min(w_, xs.max() + 3)
    M = M_[y0:y1, x0:x1]; Y, X = sy[y0:y1, x0:x1], sx[y0:y1, x0:x1]; src = take(A, Y, X); dst = A[y0:y1, x0:x1]; h, w = M.shape; n = int(M.sum()); idx = -np.ones((h, w), int); idx[M] = np.arange(n); D = np.zeros(n); B = np.zeros((n, 3)); I, J = [], []; yi, xi = np.nonzero(M)
    for a_, b_ in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        yj, xj = yi + a_, xi + b_; ok = (yj >= 0) & (yj < h) & (xj >= 0) & (xj < w); D += ok; q = np.nonzero(ok)[0]; a, b, c, d = yj[ok], xj[ok], yi[ok], xi[ok]
        B[q] += (src[c, d] - src[a, b]) * (np.abs(Y[c, d] - Y[a, b]) + np.abs(X[c, d] - X[a, b]) < 2.5)[:, None]; inn = M[a, b]; I.append(q[inn]); J.append(idx[a, b][inn]); B[q[~inn]] += dst[a[~inn], b[~inn]]
    L = S.csr_matrix((-np.ones(sum(map(len, I))), (np.concatenate(I), np.concatenate(J))), (n, n)) + S.diags(D); out = A.copy(); pre = S.diags(1 / D)
    for c in range(3): x, _ = cg(L, B[:, c], x0=src[M][:, c], rtol=2e-4, maxiter=2500, M=pre); t = out[y0:y1, x0:x1, c]; t[M] = np.clip(x, 0, 1)
    return out
def grass(seed, w=W, off=0):
    """For every place of the picture one in the clean part of the meadow, and larger the nearer it is."""
    r = np.random.default_rng(seed); a, b, c, d = 940, 524, 2040, 700; sy, sx = np.zeros((2, H, w)); y = 400
    while y < H:
        z = np.clip(.8 + (y - 520) / 900, .8, 1.7); y1 = min(H, y + int((d - b) * z)); x = -int(r.integers(0, 400))
        while x < w:
            n = int((c - a) * z * .9); p, q = max(0, x), min(w, x + n)
            if q > p: u = (np.arange(p, q) - x) / z; sx[y:y1, p:q] = a + off + ((c - a) - u - 1 if r.random() < .5 else u); sy[y:y1, p:q] = (b + (np.arange(y, y1) - y) / z)[:, None]
            x += n
        y = y1
    return sy, sx
def meadow(A):
    A = fill(A, poly([(262, 480), (292, 425), (385, 408), (378, 356), (982, 356), (1000, 410), (1075, 440), (1108, 462), (1112, 576), (1078, 560), (905, 580), (880, 576), (600, 580), (590, 566), (460, 575), (400, 565), (262, 570)],      # beds, water, signs
                     [(1000, 335), (1025, 332), (1070, 275), (1100, 228), (1215, 228), (1245, 340), (1236, 425), (1180, 440), (1310, 535), (1310, 608), (1258, 608), (1100, 460), (1000, 392)], [(355, 332), (360, 385), (275, 455), (200, 515), (95, 612), (40, 608), (50, 540), (120, 490), (195, 450), (330, 332)], grow=3), *grass(3))      # bales and fences
    sy, sx = grass(5)      # and then the shades that were theirs
    A = fill(A, poly([(235, 480), (270, 478), (270, 498), (235, 498)], [(330, 592), (365, 570), (450, 566), (455, 578), (370, 600)], [(790, 590), (810, 568), (890, 564), (892, 580), (815, 600)], [(955, 412), (985, 412), (985, 438), (955, 438)], [(360, 385), (395, 385), (395, 412), (360, 412)], [(1095, 480), (1180, 480), (1360, 520), (1360, 616), (1010, 616), (1010, 560), (1090, 560)], [(1190, 380), (1360, 400), (1360, 440), (1190, 440)], [(0, 590), (0, 560), (60, 560), (85, 610), (0, 616)], [(130, 590), (170, 560), (270, 540), (275, 560), (190, 592)], [(1350, 520), (1300, 570), (1300, 590), (1360, 560)]), sy, sx)
    yy, xx = np.mgrid[:H, :W]; far = yy < 408; back = lambda a, n: np.where((xx - a) % (2 * n) < n, (xx - a) % (2 * n), 2 * n - 1 - (xx - a) % (2 * n))      # behind the barn and the trees at the sides the far trees go on
    A = fill(A, poly([(84, 222), (192, 92), (345, 92), (460, 186), (462, 272), (384, 334), (146, 334), (112, 226)], grow=2), np.where(far, yy, sy), np.where(far, 940 + back(168, 300), sx))
    A = fill(A, poly([(1275, 196), (1360, 190), (1360, 425), (1275, 420)]), np.where(far, yy, sy), np.where(far, 2360 + back(2550, 120), sx)); A = fill(A, poly([(0, 250), (120, 300), (125, 400), (0, 415)]), sy, sx)
    w = W + 2 * PAD; x = np.arange(w) - PAD; x = np.where(x < 4, 8 - x, np.where(x > W - 5, 2 * W - 10 - x, x)); B = A[:, x]; M = np.zeros((H, w), bool); M[412:1234, :PAD - 2] = 1; M[412:1234, W + PAD - 6:] = 1; return np.concatenate([above(A)[:, x], fill(B, M, *grass(9, w, PAD))])
UP = 400
def above(A):
    """The drawing cuts the towers. Here each of them ends, a little higher or lower, and over them is sky."""
    top = np.median(A[4:12, 560:640], (0, 1)); out = np.ones((UP, W, 3)) * (top + (np.array([.42, .66, .90]) - top) * np.linspace(1, 0, UP)[:, None, None]); clouds = N.gaussian_filter(np.random.default_rng(2).standard_normal((UP, W)), (26, 90)); clouds = np.clip(clouds / clouds.std() - 1.1, 0, 1)[..., None] * .5; out += (1 - out) * clouds
    for a, b, h in ((654, 794, 150), (898, 1052, 236), (1160, 1256, 84), (1384, 1512, 190), (1594, 1722, 268), (1880, 2024, 124)): r = A[4:4 + 90, a:b]; r = np.concatenate([r, r[::-1]]); out[UP - h:, a:b] = r[(np.arange(h) - h) % len(r)]; out[UP - h - 5:UP - h, a - 3:b + 3] = (.24, .26, .32); out[UP - h:, [a - 2, a - 1, b, b + 1]] = (.24, .26, .32)
    return out

# ---- What stands in it
BARN = [(93, 216), (193, 97), (343, 98), (453, 186), (441, 194), (451, 268), (383, 326), (150, 326), (116, 222)]
BALES = [(1037, 347), (1050, 334), (1073, 331), (1072, 300), (1085, 285), (1112, 283), (1111, 250), (1125, 238), (1160, 237), (1200, 250), (1205, 280), (1195, 300), (1217, 316), (1216, 340), (1229, 365), (1223, 391), (1200, 399), (1150, 398), (1112, 396), (1070, 391)]
def near(P):
    """Cut out of the drawing, with their colours a little over the edge. The places are in src/fields/drawing.ts."""
    out = np.zeros((1024, 1024, 4))
    for ring, (x0, y0, x1, y1), (u, v) in ((BARN, (160, 170, 930, 690), (0, 0)), (BALES, (2050, 450, 2480, 820), (0, 530))):
        m = N.binary_erosion(poly(ring), iterations=2)[y0:y1, x0:x1]; i = N.distance_transform_edt(~m, return_distances=False, return_indices=True); c = P[y0:y1, x0:x1][i[0], i[1]]; out[v:v + y1 - y0, u:u + x1 - x0, :3] = c; out[v:v + y1 - y0, u:u + x1 - x0, 3] = 1
    f = flat(P, lambda u, w: np.stack([0 * u - 9.6, -.45 + u * 10, 1.12 - w * 1.2], -1), 1024, 123); r, g, b = np.moveaxis(f, -1, 0); a = N.gaussian_filter(np.clip((r - g * 1.03) * 14, 0, 1), .6); a *= N.binary_opening(a > .3, iterations=1).astype(float); i = N.distance_transform_edt(a < .8, return_distances=False, return_indices=True); out[901:, :, :3] = f[i[0], i[1]]; out[901:, :, 3] = a      # the fence, seen from the side
    return out
def flat_of(A, box, w, h): x0, y0, x1, y1 = box; v, u = np.mgrid[:h, :w]; return take(A, y0 + (v + .5) * (y1 - y0) / h - .5, x0 + (u + .5) * (x1 - x0) / w - .5)
def paving(P):
    """Six stones by six, of the eight that nothing lies on."""
    r = np.random.default_rng(4); n = 85; stones = [flat(P, lambda u, w: np.stack([x + .9 * u, y - .9 * w, 0 * u], -1), n, n) for y in (-.88, -1.78) for x in (-8.12, -7.22, -2.72, 1.79)]; out = np.zeros((6 * n, 6 * n, 3)); last = None
    for j in range(6):
        for i in range(6): k = [s for s in range(len(stones)) if s != last]; last = int(r.choice(k)); s = stones[last]; s = s[:, ::-1] if r.random() < .5 else s; m = s.mean((0, 1)); out[j * n:j * n + n, i * n:i * n + n] = m + (s - m) + (np.array([.655, .625, .575]) - m) * .7
    return np.asarray(Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS), float) / 255
def beds(P):
    """Eight beds from above, and under them their fronts."""
    out = np.zeros((512 + 64, 1024, 3)); at = [(0, 1), (1, 1), (5, 1), (6, 1), (0, 3), (1, 4), (5, 3), (6, 3)]
    for i, (c, k) in enumerate(at): u, v = i % 4 * 256, i // 4 * 256; out[v:v + 256, u:u + 256] = flat(P, lambda a, b: np.stack([c + .06 + a * .88, k + .95 - b * .89, 0 * a + .26], -1), 256, 256)
    for i, c in enumerate((0, 1, 5, 6)): out[512:, i * 256:i * 256 + 256] = flat(P, lambda a, b: np.stack([c + .06 + a * .88, 0 * a + 1.05, .245 - b * .19], -1), 256, 64)
    return out

# ---- Crops, drawn four times as large as they are kept
INK = (58, 36, 14)
class Leaf:
    def __init__(s, w, h, k=4): s.k = k; s.i = Image.new("RGBA", (w * k, h * k)); s.d = ImageDraw.Draw(s.i); s.w, s.h = w, h
    def shape(s, pts, fill, ink=INK, wide=1.6): p = [(x * s.k, y * s.k) for x, y in pts]; s.d.polygon(p, fill=fill); s.d.line(p + p[:2], fill=ink, width=round(wide * s.k), joint="curve")
    def line(s, pts, fill, wide): p = [(x * s.k, y * s.k) for x, y in pts]; s.d.line(p, fill=fill, width=max(1, round(wide * s.k)), joint="curve"); [s.d.ellipse([x - wide * s.k / 2, y - wide * s.k / 2, x + wide * s.k / 2, y + wide * s.k / 2], fill=fill) for x, y in (p[0], p[-1])]
    def done(s): a = np.asarray(s.i.resize((s.w, s.h), Image.LANCZOS), float) / 255; return a
def petal(cx, cy, a, r0, r1, wide):
    c, s = math.cos(a), math.sin(a); t = np.linspace(0, 1, 9); o = np.sin(np.pi * t ** .8) * wide; r = r0 + (r1 - r0) * t; return [(cx + c * q - s * p, cy + s * q + c * p) for q, p in zip(r, o)] + [(cx + c * q + s * p, cy + s * q - c * p) for q, p in zip(r[::-1], o[::-1])]
def sunflower(seed):
    r = np.random.default_rng(seed); L = Leaf(192, 384); x = lambda y: 96 + 7 * math.sin(y / 90 + seed); stem = [(x(y), y) for y in range(110, 385, 8)]; L.line(stem, (38, 74, 26), 13); L.line(stem, (104, 158, 58), 8.5); L.line([(a - 2, b) for a, b in stem], (150, 196, 84), 2.4)
    for y, s, n in ((190, 1, 62), (240, -1, 70), (300, 1, 66), (340, -1, 50)):
        a = (-.5 if s > 0 else math.pi + .5) + r.normal() * .12; p = petal(x(y), y, a, 0, n, 17); L.shape(p, (84, 146, 50), (34, 66, 24), 2); L.shape(petal(x(y), y, a - .06 * s, 4, n * .9, 7), (126, 184, 70), (126, 184, 70), .5); L.line([(x(y), y), (x(y) + math.cos(a) * n * .9, y + math.sin(a) * n * .9)], (52, 100, 36), 1.6)
    cx, cy = x(92), 88
    for ring, n, r1, col in ((0, 19, 84, (240, 160, 24)), (1, 19, 74, (255, 198, 38))):
        for i in range(n): a = 2 * math.pi * (i + ring * .5) / n + r.normal() * .05; q = r1 + r.normal() * 3; L.shape(petal(cx, cy, a, 26, q, 11.5), col, (150, 84, 10), 1.5); L.line([(cx + math.cos(a) * 36, cy + math.sin(a) * 36), (cx + math.cos(a) * q * .78, cy + math.sin(a) * q * .78)], (232, 142, 16) if ring else (206, 120, 12), 1.4)
    for q, c in ((37, INK), (34.5, (112, 62, 24)), (25, (78, 40, 18)), (15, (54, 28, 14))): k = L.k; L.d.ellipse([(cx - q) * k, (cy - q) * k, (cx + q) * k, (cy + q) * k], fill=c)
    for i in range(130): a, q = i * 2.39996, 3.0 * math.sqrt(i); L.d.ellipse([(cx + math.cos(a) * q - 1.2) * 4, (cy + math.sin(a) * q - 1.2) * 4, (cx + math.cos(a) * q + 1.2) * 4, (cy + math.sin(a) * q + 1.2) * 4], fill=(150, 92, 40) if q > 22 else (100, 56, 26))
    return L.done()
def young(seed):
    """A sunflower before it opens."""
    L = Leaf(96, 224); x = lambda y: 48 + 4 * math.sin(y / 60 + seed); stem = [(x(y), y) for y in range(44, 226, 8)]; L.line(stem, (38, 74, 26), 9); L.line(stem, (112, 168, 62), 5.5)
    for y, s, n in ((92, 1, 40), (118, -1, 44), (160, 1, 40), (184, -1, 34)): a = -.55 if s > 0 else math.pi + .55; L.shape(petal(x(y), y, a, 0, n, 12), (92, 156, 54), (34, 66, 24), 1.8); L.shape(petal(x(y), y, a - .06 * s, 3, n * .9, 5), (134, 192, 74), (134, 192, 74), .4)
    for a in range(-150, 0, 25): L.shape(petal(x(44), 40, math.radians(a), 2, 25, 6), (124, 182, 66), (34, 66, 24), 1.5)
    return L.done()
def wheat(seed):
    r = np.random.default_rng(seed); L = Leaf(256, 256)
    for i in np.argsort(r.random(20)):
        x0 = 14 + 228 * (i + .5) / 20 + r.normal() * 4; high = 150 + r.random() * 66; lean = r.normal() * 12 + (x0 - 128) * .10; at = lambda t: (x0 + lean * t * t, 256 - high * t); s = [at(t) for t in np.linspace(0, .74, 8)]; L.line(s, (122, 78, 22), 5.2); L.line(s, (214, 166, 66), 3.2)
        for k in range(8):
            t = .70 + .30 * k / 8; x, y = at(t); a = math.atan2(-high, 2 * lean * t)
            for side in (-1, 1): L.shape(petal(x, y, a + side * .5, 0, 17 - k * .7, 4.6), (246, 200, 84) if side < 0 else (222, 164, 52), (134, 84, 22), 1.3)
        x, y = at(1); a = math.atan2(-high, 2 * lean); L.shape(petal(x, y, a, -4, 15, 4), (250, 210, 100), (134, 84, 22), 1.2); [L.line([(x, y), (x + math.cos(a + e) * 24, y + math.sin(a + e) * 24)], (208, 158, 62), 1) for e in (-.22, 0, .22)]
    return L.done()
def butterfly(col, dark):
    L = Leaf(96, 96); [L.shape(petal(48, 52, math.radians(a), 2, n, w), col, dark, 2.2) for s in (0, 180) for a, n, w in ((s - (38 if not s else -38), 42, 17), (s + (34 if not s else -34), 30, 13))]; L.line([(48, 38), (48, 66)], dark, 4.5); [L.line([(48, 40), (48 + e, 26)], dark, 1.4) for e in (-7, 7)]; return L.done()
def plants(props):
    out = np.zeros((512, 1536, 4)); T = np.asarray(Image.open(props).convert("RGBA"), float) / 255; h, w = T.shape[:2]; k = w / 1000
    for (x0, y0, x1, y1), u in (((68, 124, 308, 445), 0), ((334, 46, 670, 526), 400)):      # the trees of the city, in the green of the meadow. The iron at the foot of the first one stays behind
        t = T[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)].copy(); c, a = t[..., :3], t[..., 3]; g = c @ [.3, .6, .1]; leaf = np.clip((c[..., 1] - c[..., 0]) * 9, 0, 1)[..., None]; s = np.interp(g, [0, .2, .45, .75, 1], [0, .22, .5, .8, 1])[..., None]; green = np.clip(np.where(s < .5, s * 2 * np.array([.38, .60, .16]), np.array([.38, .60, .16]) + (s - .5) * 2 * np.array([.40, .32, .22])), 0, 1); t[..., :3] = c * (1 - leaf) + green * leaf
        z = 500 / t.shape[0]; i = Image.fromarray((np.clip(t, 0, 1) * 255).astype(np.uint8)).resize((round(t.shape[1] * z), 500), Image.LANCZOS); a = np.asarray(i, float) / 255; out[6:506, u + 2:u + 2 + a.shape[1]] = a[:, :392 if u else 396]
    put = lambda a, u, v: out.__setitem__((slice(v, v + a.shape[0]), slice(u, u + a.shape[1])), a); put(sunflower(1), 800, 0); put(sunflower(5), 992, 0); put(wheat(2), 1184, 0); put(wheat(7), 1184, 256); put(butterfly((250, 250, 246), (120, 110, 100)), 800, 400); put(butterfly((246, 150, 40), (70, 40, 20)), 900, 400); put(young(1), 1440, 0); put(young(4), 1440, 256)
    a = out[..., 3]; i = N.distance_transform_edt(a < .6, return_distances=False, return_indices=True); out[..., :3] = np.where((a < .6)[..., None], out[..., :3][i[0], i[1]], out[..., :3]); return out
# ---- The same, drawn in ink on paper
def ink(a, soft=1.0, much=1.0, hatch=True):
    """The edges of the drawing, and strokes where it is dark."""
    c = a[..., :3]; e = np.sqrt(sum(N.gaussian_gradient_magnitude(c[..., i], .9 * soft) ** 2 for i in range(3))); line = np.clip(e / (.075 / much) - .45, 0, 1); yy, xx = np.mgrid[:c.shape[0], :c.shape[1]]; dark = np.clip((.36 - c @ [.3, .6, .1]) / .2, 0, 1) if hatch else 0; line = np.maximum(line, (np.abs(((xx + yy) / 7) % 1 - .5) < .17) * dark * .75); g = 1 - np.clip(line, 0, 1) * .93; return np.dstack([g, g, g] + ([a[..., 3]] if a.shape[-1] == 4 else []))
def fade(m):
    """Far away and in the grass only a few lines."""
    y = np.linspace(0, 1, m.shape[0])[:, None, None]; return 1 - (1 - m) * np.interp(y, [0, .43, .47, .62, 1], [.62, .62, .30, .42, .6])
if __name__ == "__main__":
    P = np.asarray(Image.open(sys.argv[1]).convert("RGB"), float) / 255
    for a in sys.argv[3:] or ["meadow", "paving", "near", "beds", "plants"]:
        if a == "meadow": m = np.asarray(Image.fromarray((meadow(P)[:1236 + UP] * 255 + .5).astype(np.uint8)).resize((2560, 1090), Image.LANCZOS), float) / 255; save(m, "city-meadow", 80); save(fade(ink(m, 1.2, .8, False)), "sketch-meadow", 60)
        elif a == "plants": p = plants(sys.argv[2]); save(p, "city-plants", 84); save(ink(p, .8, .8), "sketch-plants", 74)
        else: p = dict(paving=paving, near=near, beds=beds)[a](P); save(p, "city-" + a); save(ink(p, 1.0, dict(paving=.7, near=1.1, beds=1.4)[a], a == "near"), "sketch-" + a, 72)
