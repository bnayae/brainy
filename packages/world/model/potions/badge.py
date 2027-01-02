"""python badge.py PICTURE   The badge of whoever can tell how the three potions work: the cauldron, in a ring of copper pipe.
PICTURE: the room as the game draws it, 1080 by 2340, upright, with a violet potion and nobody before it. Goes to
assets/town/potions/badge.avif. Needs what room.py needs."""
import sys; PICTURE = sys.argv[1]; sys.argv = [sys.argv[0], "base", "780", "1"]
from kit import *
from scipy import ndimage as nd
sys.argv = [sys.argv[0], "none"]
from plates import planes, look, ink, denoise

R0 = 1.4
ring((0, 0, 0), R0, .15, metal("#d9844a"), (0, 90), 160); ring((0, 0, .06), R0 - .17, .035, metal("#c89a45"), (0, 90), 160); ring((0, 0, .0), R0 + .16, .03, metal("#c89a45"), (0, 90), 160)
# the joints of the pipe
for a in range(6):
    t = a * np.pi / 3 + np.pi / 6; d = np.array((-np.sin(t), np.cos(t), 0)); m = np.array((R0 * np.cos(t), R0 * np.sin(t), 0))
    tube([m - d * .13, m + d * .13], .2, metal("#b8653a")); [tube([m + d * (s - .025), m + d * (s + .025)], .225, metal("#c89a45")) for s in (-.13, .13)]
for p, c, k in (((-3, 3.4, 5), "#ffe2bc", 70), ((3.4, 1.5, 4.5), "#ffc89a", 30), ((0, -3, 5), "#a070ff", 14)): point(p, c, k)
add({"type": "constant", "radiance": glow("#9a90c8", .6)})
finish(((0, 0, 9), (0, 0, 0), 20.9), 1080, 1080, 48, "/tmp/potions-badge", 5, None, 1, hide=True)
c, nn, dd, al = planes("badge"); K = 3.; c = denoise(np.minimum(c, 60), np.clip(al, 0, 1), nn); s, lum = look(c, K, exp=1.3, bloom=.2)
line = ink(nn, dd, lum, K)[..., None]; s = s * (1 - line) + np.array([.055, .04, .085]) * line
solid = nd.gaussian_filter(nd.grey_dilation((dd > 0).astype("f4"), size=(7, 7)), 1.)[..., None]; s = np.where((dd > 0)[..., None], s, np.array([.055, .04, .085]))
# what is seen through it
n = 1080; x, y, w = 216, 975, 860; room = np.asarray(Image.open(PICTURE).convert("RGB").crop((x, y, x + w, y + w)).resize((n, n), Image.LANCZOS)) / 255
yy, xx = np.mgrid[:n, :n]; far = np.hypot(xx - n / 2, yy - n / 2); edge = n / 2 * (R0 - .1) / (9 * np.tan(np.radians(20.9 / 2)))
inside = (far < edge)[..., None].astype(float); room = room * (1 - .45 * np.clip((far / edge - .8) / .2, 0, 1)[..., None])
a = np.dstack([s * solid + room * (1 - solid), np.maximum(solid, inside)[..., 0]])
im = Image.fromarray((a.clip(0, 1) * 255 + .5).astype("uint8"), "RGBA").resize((360, 360), Image.LANCZOS)
f = HERE + "/../../assets/town/potions/badge.avif"; im.save(f, quality=70, speed=4); print(im.size, os.path.getsize(f) // 1000, "KB")
b = Image.new("RGBA", (800, 400), (60, 50, 70, 255)); q = Image.open(f).convert("RGBA").resize((400, 400)); b.paste(q, (0, 0), q); o = Image.open("../../assets/town/sea/badge-2.avif").convert("RGBA").resize((400, 400)); b.paste(o, (400, 0), o); b.save("/tmp/badge.png")
