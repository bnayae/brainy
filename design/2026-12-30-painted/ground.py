"""python ground.py DRAWING OUT   The ground of the geometry area, taken from its own drawing: seen straight from above, without the shadows that fall on it there.
Three fields in one picture, as view/world.js reads them: six-sided stones on the left, square slabs above on the right, worn white paint below on the right."""
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1:3]; A = np.asarray(Image.open(src).convert("RGB")).astype(np.float32); H, W = A.shape[:2]; rng = np.random.default_rng(5)
at, to, fov = np.array((9.4, -14.0, 2.0)), np.array((-.4, 9, 6.0)), 70                                      # the camera of the drawing, from geometry.py
f = to - at; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1]); r /= np.linalg.norm(r); u = np.cross(r, f); k = H / 2 / np.tan(np.radians(fov) / 2)
def look(x, y):
    d = np.stack([x - at[0], y - at[1], np.full_like(x, -at[2])], -1); z = d @ f; a, b = np.clip(W / 2 + k * (d @ r) / z, 0, W - 2), np.clip(H / 2 - k * (d @ u) / z, 0, H - 2); i, j = a.astype(int), b.astype(int); a, b = (a - i)[..., None], (b - j)[..., None]
    return (A[j, i] * (1 - a) + A[j, i + 1] * a) * (1 - b) + (A[j + 1, i] * (1 - a) + A[j + 1, i + 1] * a) * b
def soft(a, s):
    k = np.exp(-np.arange(-int(3 * s), int(3 * s) + 1) ** 2 / (2 * s * s)); k /= k.sum(); n = len(k) // 2
    for ax in (0, 1):
        p = np.pad(a, [(n, n) if q == ax else (0, 0) for q in range(3)], mode="edge"); N = a.shape[ax] + 2 * n; F = np.fft.rfft(p, 2 * N, axis=ax); G = np.fft.rfft(k, 2 * N).reshape([-1 if q == ax else 1 for q in range(3)]); a = np.take(np.fft.irfft(F * G, 2 * N, axis=ax), np.arange(2 * n, 2 * n + a.shape[ax]), axis=ax)
    return a
TONE = np.array([203, 184, 158], np.float32)
def even(c, s, keep=.35):
    """the light and the shadows go, the brush, the cracks and the grain stay"""
    l = soft(c, s); return c / np.maximum(l, 8) * (l.mean((0, 1)) * 0 + TONE) * (1 - keep) + keep * TONE * (c.mean(2) / np.maximum(soft(c, s * 2.5).mean(2), 8))[..., None]
S = 224.6; w, h = 2336, 1752; X, Y = np.meshgrid((np.arange(w) + .5) / S - 5.2, 3.9 - (np.arange(h) + .5) / S); o = np.zeros((h, w, 3), np.float32)
R = .95; dx, dy = R * 3 ** .5, R * 1.5
# six-sided stones: the whole ones of the drawing, each used turned a few ways
CX = [(-.823, -9.975), (.823, -9.975), (2.468, -9.975), (4.113, -9.975), (5.759, -9.975)]; g = int(1.05 * S); gx, gy = np.meshgrid(np.arange(-g, g + 1) / S, np.arange(g, -g - 1, -1) / S)
st = []
for x, y in CX: st.append(even(look(gx + x, gy + y), 26))
n = 0
for j in range(-4, 5):
    for i in range(-5, 3):
        cx, cy = i * dx + (j % 2) * dx / 2, j * dy; ex, ey = X - cx, Y - cy; e = np.max([np.abs(ex * np.cos(t) + ey * np.sin(t)) for t in (0, np.pi / 3, -np.pi / 3)], 0); m = (e <= dx / 2 + .004) & (X < .25)
        if not m.any(): continue
        q, t = st[n % len(st)], np.pi / 3 * ((n * 5 + n // 7) % 6); n += 1; a, b = ex[m] * np.cos(t) + ey[m] * np.sin(t), -ex[m] * np.sin(t) + ey[m] * np.cos(t); a = a if n % 2 else -a
        o[m] = q[np.clip(np.round(g - b * S).astype(int), 0, 2 * g), np.clip(np.round(g + a * S).astype(int), 0, 2 * g)] * (.93 + .14 * rng.random()) * (1 + (rng.random(3) - .5) * .02); v = dx / 2 - e[m]; d = np.clip((v - .010 - .005 * np.sin(X[m] * 23 + Y[m] * 19)) / .008, 0, 1)[:, None]; o[m] = o[m] * d + np.array([70, 58, 54]) * (1 - d)
# worn paint: the pale field of the drawing. Only how bright it is counts, the colour comes from the page
a, b = np.meshgrid(np.arange(int(5.0 * S)) / S / 2.17, np.arange(int(3.9 * S)) / S / 1.5); q = even(look(5.95 + a, -5.6 - b), 45, .45); q = (q / q.mean((0, 1))).mean(2, keepdims=True) * np.array([222, 217, 206]); o[h - q.shape[0]:, w - q.shape[1]:] = q
# slabs: pieces of the same stones, paler and cooler, with an ink line around each
m = (X > .2) & (Y > 0)
for i in range(0, 6):
    for j in range(0, 5):
        p = m & (X >= i * .9) & (X < i * .9 + .9) & (Y >= j * .9) & (Y < j * .9 + .9)
        if not p.any(): continue
        q = st[(i * 2 + j * 3) % len(st)]; a, b = X[p] - i * .9 - .45, Y[p] - j * .9 - .45; t = np.pi / 2 * ((i + j * 2) % 4); a, b = a * np.cos(t) - b * np.sin(t), a * np.sin(t) + b * np.cos(t)
        v = q[np.round(g - b * S * 1.25).astype(int), np.round(g + a * S * 1.25).astype(int)] * (.95 + .10 * rng.random()); l = v.mean(1, keepdims=True); v = v * .6 + l * .4 * np.array([1.0, .99, .96]); v *= 1.06
        e = .45 - np.maximum(np.abs(X[p] - i * .9 - .45), np.abs(Y[p] - j * .9 - .45)); d = np.clip((e - .008 - .004 * np.sin(X[p] * 31 + Y[p] * 27)) / .007, 0, 1)[:, None]; hi = np.exp(-((e - .032) / .012) ** 2)[:, None]
        o[p] = (v * (1 + .10 * hi)) * d + np.array([74, 62, 60]) * (1 - d)
Image.fromarray(o.clip(0, 255).astype("uint8")).save(out, quality=92)
