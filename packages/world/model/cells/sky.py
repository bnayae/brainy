"""The warm evening over the city of cells, from one side to the other. Its clouds are those of the approved drawings, lifted off their sky and laid around.
python sky.py DRAWINGS OUT. DRAWINGS holds street-evening.png and street-evening-wide.png."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from kit import rgb
SRC, OUT = sys.argv[1:3]; W, H, TOP, LOW = 4096, 1024, 62., -4.; HALF = 90.  # from one side to the other. Behind one, the same again in a mirror
K = [(-4, "#f9bd74"), (5, "#f5a768"), (10, "#eb8f62"), (14.5, "#d57667"), (19, "#b56278"), (24, "#8c5688"), (30, "#684f8a"), (38, "#504883"), (50, "#433f78"), (62, "#3c3a70")]
el = TOP - (np.arange(H) + .5) / H * (TOP - LOW); G = np.stack([np.interp(el, [k for k, _ in K], [rgb(h)[i] for _, h in K]) for i in range(3)], -1); out = np.repeat(G[:, None], W, 1); PX = W / HALF / 2
def lifted(name, wide, line):
    """What a cloud adds to the sky behind it. line: where the houses begin, in a picture that is `wide` across."""
    im = Image.open(f"{SRC}/{name}").convert("RGB"); im = im.resize((wide, round(im.height * wide / im.width)), Image.LANCZOS); a = np.asarray(im).astype(float) / 255; m = Image.new("L", im.size, 0); ImageDraw.Draw(m).polygon([(0, 0)] + line + [(wide, 0)], fill=255); m = np.asarray(m) > 0; m = nd.binary_erosion(m, iterations=5, border_value=1); h = np.nonzero(m.any(1))[0].max() + 1; a, m = a[:h], m[:h]
    row = np.stack([[np.percentile(a[y][m[y]][:, i], 62) if m[y].sum() > 30 else np.nan for y in range(h)] for i in range(3)], -1); ok = ~np.isnan(row[:, 0]); row = np.stack([np.interp(np.arange(h), np.nonzero(ok)[0], row[ok, i]) for i in range(3)], -1); row = nd.gaussian_filter1d(row, 30, axis=0, mode="nearest")
    edge = np.minimum(nd.distance_transform_edt(np.pad(m, ((0, 1), (1, 1)), constant_values=0)[:-1, 1:-1]) / 60, 1); return (a - row[:, None]) * (edge ** 2 * (3 - 2 * edge))[..., None], row
TALL, ROW = lifted("street-evening.png", 1018, [(0, 112), (70, 112), (200, 225), (300, 340), (420, 440), (515, 380), (640, 385), (700, 505), (830, 500), (1017, 235)]); WIDE, _ = lifted("street-evening-wide.png", 1800, [(0, 0), (330, 0), (410, 20), (500, 105), (620, 180), (860, 250), (915, 222), (1005, 222), (1070, 290), (1150, 265), (1290, 275), (1400, 185), (1620, 0), (1799, 0)])
# The colours of the sky are those of the drawing, as far up as it goes.
up = 32.6 - np.arange(len(ROW)) / 1506 * 57.3; w = np.clip(np.minimum((el - up[-1]) / 2, (up[0] + 4 - el) / 5), 0, 1); G = G * (1 - w[:, None]) + w[:, None] * np.stack([np.interp(-el, -up, ROW[:, i]) for i in range(3)], -1); out = np.repeat(G[:, None], W, 1)
def soft(r, x0, x1, top=70, side=90):
    """One heap of clouds, which fades where the drawing ends."""
    r = r[:, x0:x1].copy(); n = np.arange(r.shape[1]); f = np.minimum(np.minimum(n, n[::-1]) / side, 1); g = np.minimum(np.arange(len(r)) / top, 1); q = f[None] * g[:, None]; return r * (q * q * (3 - 2 * q))[..., None]
def lay(r, az, top, size, flip=False, k=1.):
    """az: where its middle is, in degrees from straight ahead. top: how many degrees up its upper edge is. size: degrees from side to side."""
    r = r[:, ::-1] if flip else r; s = size * PX / r.shape[1]; q = nd.zoom(r, (s * (H / (TOP - LOW)) / PX, s, 1), order=3); x = np.arange(q.shape[1]) + int((az - size / 2 + HALF) * PX); y = np.arange(q.shape[0]) + int((TOP - top) / (TOP - LOW) * H); i, j = (y >= 0) & (y < H), (x >= 0) & (x < W); out[np.ix_(y[i], x[j])] += q[np.ix_(i, j)] * k
# As in the drawing in front of one, and others around.
A_, B_, C_, D_ = soft(TALL, 0, 470, 110, 70), soft(TALL, 590, 1018, 110, 70), soft(WIDE, 330, 830), soft(WIDE, 1010, 1640)
lay(soft(TALL, 0, 470, 90, 40), -10.1, 32.6, 17.3); lay(soft(TALL, 590, 1018, 90, 40), 10.8, 32.6, 15.7); lay(C_[:, ::-1], -27.5, 30, 21, k=.9)
for r, az, top, size, flip in ((A_, 27.5, 32.4, 19, True), (D_, 47, 29, 32, False), (C_, 71, 34, 28, True), (D_, -50, 30.5, 34, True), (C_, -76, 31, 30, False), (C_, 20, 43, 22, False), (D_, -22, 45, 26, True), (C_, -62, 44, 22, True), (D_, 58, 47, 28, False)): lay(r, az, top, size, flip, .9)
Image.fromarray((out.clip(0, 1) * 255 + .5).astype("u1")).save(OUT + "/sky.webp", quality=95, method=6); print("sky", os.path.getsize(OUT + "/sky.webp") // 1024, "KB")
