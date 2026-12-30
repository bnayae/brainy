"""python day.py SKY OUT   The painted sunset sky as a bright afternoon: the same clouds and the same far city, with the colours of the geometry drawing."""
import sys, numpy as np
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert("RGB").resize((2720, 1530), Image.LANCZOS); a = np.asarray(im).astype(np.float32) / 255; H, W = a.shape[:2]; st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); y = np.linspace(0, 1, H, dtype=np.float32)[:, None]
r = a[..., 0] / (a[..., 2] + .06); l = a @ np.array([.3, .59, .11], np.float32); row = np.percentile(r[:, ::8], 12, axis=1); row = np.convolve(np.pad(row, 60, mode="edge"), np.ones(121) / 121, "valid")[:, None]
cloud = st(.08, .34, r - row) * (1 - st(.64, .72, y)) + st(.30, .60, r - row) * 0; lm = np.percentile(l[:, ::8], 50, axis=1)[:, None]
g = np.array([[.16, .42, .78], [.24, .52, .86], [.45, .68, .90], [.72, .83, .90], [.93, .91, .85]], np.float32); p = [0, .28, .50, .64, .76]
sky = np.stack([np.interp(y[:, 0], p, g[:, c]) for c in range(3)], -1)[:, None] * (1 + .30 * (l - np.asarray(Image.fromarray((l * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(40))) / 255)[..., None])
t = st(.28, .62, l)[..., None]; c = np.array([.70, .75, .86]) * (1 - t) + np.array([1.0, .965, .885]) * t; c = c * (.90 + .22 * l[..., None]); o = sky * (1 - cloud[..., None]) + c * cloud[..., None]
# the city: from the first roofs down it is far, in light haze. The windows that were lit are only glass by day
dark = ((l < .46) & (y > .655)).astype(np.float32); run = np.stack([dark[i:i + 1] if i + 60 >= H else dark[i:i + 60].mean(0, keepdims=True) for i in range(H)])[:, 0]      # a roof, and not a cloud: it stays dark further down
line = np.array([np.argmax(v) if v.any() else H for v in ((dark > 0) & (run > .80)).T]); line = np.where(line < .70 * H, np.where((np.arange(W) > 960) & (np.arange(W) < 1900), line, int(.735 * H)), line); e = np.abs(np.arange(W) - W / 2) > W * .40; line = np.where(e, np.maximum(line, int(.78 * H)), line); line = np.minimum(line, np.roll(line, 1)); m = (np.arange(H)[:, None] >= line[None]).astype(np.uint8) * 255; m = np.asarray(Image.fromarray(m).filter(ImageFilter.GaussianBlur(1))) / 255.
far = np.clip((y - .66) / .3, 0, 1); q = np.clip(l * 2.0, 0, 1)[..., None]; city = np.array([.30, .40, .55]) * (1 - q) + np.array([.86, .88, .86]) * q; warm = st(.25, .5, a[..., 0] - a[..., 2])[..., None]; city = city * (1 - warm) + np.array([.62, .76, .86]) * warm
haze = np.array([.82, .86, .88]); k = (.62 - .30 * far)[..., None] ; city = city * (1 - k) + haze * k; o = o * (1 - m[..., None]) + city * m[..., None]
Image.fromarray((o.clip(0, 1) * 255).astype("uint8")).save(sys.argv[2], quality=92)
