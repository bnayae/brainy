"""python bricks.py RING OUT   The plain bricks of the square, cut out of the painted ring: ten bricks by sixteen rows (4.284 x 3.36 m), and every side goes on in the other."""
import sys, numpy as np
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert("RGB"), np.float32); H, W = a.shape[:2]; w = W / 11; Y = lambda q: round((11.015 - q) / 3.53 * H); t, b = Y(9.795), Y(8.115); X = lambda i: round(i * w)
s = np.concatenate([a[t:b, X(6):X(11)], a[t:b, :X(5)]], 1); h = (b - t) / 8; n = s.shape[1]
for j in range(8):                                                              # where the pale bar was cut out, half a brick from each side meets: let one run into the other
    y0, y1 = round(j * h), round((j + 1) * h); L, R = s[y0:y1, :8].mean((0, 1)), s[y0:y1, -8:].mean((0, 1))
    if np.abs(L - R).max() > 6 and s[y0 + 8:y1 - 8, :4].mean() > 95: m = round(w * .42); k = np.linspace(.5, 0, m)[None, :, None]; s[y0:y1, :m] += (R - L) * k; s[y0:y1, -m:] += (L - R) * k[:, ::-1]
o = np.concatenate([s, np.roll(s, round(5 * w), 1)], 0); o = Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).resize((1740, 1364), Image.LANCZOS); o.save(sys.argv[2], quality=93); print(o.size)
