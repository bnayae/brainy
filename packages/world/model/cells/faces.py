"""The faces of the folk, as sheets: looks ahead, to one side, to the other, half closed, closed. python faces.py OUT. Only the lines and the eyes: the skin is that of the body."""
import sys
import numpy as np
from PIL import Image, ImageDraw
N, K = 384, 4
INK = (20, 16, 30, 255)
def bez(P, n=40):
    P = np.array(P, float); t = np.linspace(0, 1, n)[:, None]
    if len(P) == 3: return (1 - t) ** 2 * P[0] + 2 * t * (1 - t) * P[1] + t * t * P[2]
    return (1 - t) ** 3 * P[0] + 3 * t * (1 - t) ** 2 * P[1] + 3 * t * t * (1 - t) * P[2] + t ** 3 * P[3]
class Sheet:
    """Points are in radians from the middle of the face: to its left, which is right in the picture, and up. `wide`: how far the sheet reaches."""
    def __init__(s, wide): s.w = wide; s.im = Image.new("RGBA", (N * K, N * K), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im)
    def at(s, P): P = np.atleast_2d(np.array(P, float)); return [(float((x / s.w + 1) / 2 * N * K), float((1 - y / s.w) / 2 * N * K)) for x, y in P]
    def fill(s, P, c): s.d.polygon(s.at(P), fill=tuple(c)); return s
    def pen(s, P, w, c=INK, thin=.3):
        P = np.array(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, d[-1], 160); Q = s.at(np.c_[np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])]); R = w / s.w / 2 * N * K / 2
        for (x, y), u in zip(Q, t / d[-1]): r = R * (thin + (1 - thin) * min(1, 4 * min(u, 1 - u))); s.d.ellipse((x - r, y - r, x + r, y + r), fill=tuple(c))
        return s
    def oval(s, c, r, col, n=80): t = np.linspace(0, 2 * np.pi, n); return s.fill(np.c_[c[0] + r[0] * np.cos(t), c[1] + r[1] * np.sin(t)], col)
def sheet(draw, wide, out):
    o = Image.new("RGBA", (N * 5, N))
    for i, (look, shut) in enumerate(((0, 0), (1, 0), (-1, 0), (0, .55), (0, 1))): s = Sheet(wide); draw(s, look, shut); a = np.asarray(s.im.resize((N, N), Image.BOX)).astype(float); o.paste(Image.fromarray(a.astype("u1")), (i * N, 0))
    # The colour goes on under what is clear, so that no light line shows around it.
    a = np.asarray(o).copy(); m = a[..., 3] == 0; a[m, :3] = INK[:3]; Image.fromarray(a).save(out, quality=92, method=6, exact=True); print(out)
def patrol(s, look, shut):
    for sd in (-1, 1):
        c = np.array((sd * .345, .0)); r = np.array((.150, .172)) * [1, 1 - shut * .97]
        if shut < 1:
            s.oval(c, r + .016, INK); s.oval(c, r, (252, 252, 250, 255)); p = c + [look * .055 - sd * .012, -.018 * (1 - shut)]; s.oval(p, np.array((.070, .096)) * [1, 1 - shut * .5], INK); s.oval(p + [-.026, .036 * (1 - shut)], (.021, .027 * (1 - shut * .5)), (255, 255, 255, 255))
        s.pen(bez([c + [-.155, .02 - shut * .03], c + [0, .245 * (1 - shut) - .05 * shut], c + [.155, .02 - shut * .03]]), .030)
        s.pen(bez([(sd * .165, .265), (sd * .30, .305), (sd * .52, .375)]), .050, thin=.35)
        s.pen(bez([(sd * .24, -.235), (sd * .345, -.262), (sd * .44, -.235)]), .012)
    L, R, top = (-.36, -.345), (.40, -.385), (.02, -.475); up = bez([L, top, R]); low = bez([L, (-.14, -.80), (.20, -.84), R]); P = np.r_[up, low[::-1]]
    s.fill(P, (112, 28, 40, 255)); q = bez([(-.19, -.64), (.0, -.535), (.27, -.60)]); k = low[(low[:, 0] > -.19) & (low[:, 0] < .27)]; s.fill(np.r_[q, k[::-1]], (232, 112, 112, 255)); s.pen(up, .034).pen(low, .032, thin=.8); s.pen(bez([(-.41, -.31), (-.37, -.34), (-.345, -.39)]), .024).pen(bez([(.45, -.35), (.41, -.38), (.385, -.43)]), .024)
def boss(s, look, shut):
    for sd in (-1, 1):
        c = np.array((sd * .40, .03)); lid = lambda x: .20 * (1 - shut * 1.0) - .05 * shut - (1 - (x - c[0]) * sd / .24) * .055
        t = np.linspace(0, 2 * np.pi, 160); E = np.c_[c[0] + .235 * np.cos(t), c[1] + .215 * np.sin(t)]; top = .135 + (E[:, 0] - c[0]) * sd * .34 - shut * .30; E[:, 1] = np.minimum(E[:, 1], c[1] + top)
        if shut < 1:
            s.pen(np.r_[E, E[:1]], .046, thin=1); s.fill(E, (255, 250, 232, 255)); p = c + [look * .09 - sd * .055, -.018 - .05 * shut]; I = Image.new("L", s.im.size, 0); ImageDraw.Draw(I).polygon(s.at(E), fill=255); J = Sheet(s.w); J.oval(p, (.085, .108), INK); J.oval(p + [-.032, .038], (.026, .030), (255, 255, 255, 255)); m = np.minimum(np.asarray(I), np.asarray(J.im)[..., 3]); J.im.putalpha(Image.fromarray(m)); s.im.alpha_composite(J.im); s.d = ImageDraw.Draw(s.im)
        else: s.pen(bez([c + [-.24, -.04], c + [0, -.13], c + [.24, -.04]]), .050)
        y = -.13 * shut; B = np.r_[bez([(sd * .10, .115 + y), (sd * .36, .235 + y), (sd * .78, .395 + y)]), bez([(sd * .76, .45 + y), (sd * .42, .385 + y), (sd * .12, .265 + y)])]; s.fill(B, INK)
        s.pen(bez([c + [-.15 * sd, -.245], c + [.05 * sd, -.285], c + [.21 * sd, -.215]]), .018, (126, 70, 16, 255))
    s.pen(bez([(-.045, .17), (-.03, .10), (-.05, .05)]), .020).pen(bez([(.045, .17), (.03, .10), (.05, .05)]), .020)
    L, R = (-.50, -.335), (.56, -.235); up = bez([L, (-.14, -.43), (.22, -.40), R]); low = bez([L, (-.24, -.76), (.32, -.72), R]); s.fill(np.r_[up, low[::-1]], (255, 252, 240, 255)); q = bez([(-.40, -.475), (-.1, -.60), (.28, -.565), (.47, -.40)]); s.pen(q, .012, (150, 130, 120, 255))
    for t in (.16, .30, .44, .58, .72, .86): a, b = up[int(t * 39)], low[int(t * 39)]; s.pen([a, (a + b) / 2 + [.008, 0], b], .011, (150, 130, 120, 255))
    s.pen(up, .040, thin=.7).pen(low, .040, thin=.7); s.pen(bez([(-.585, -.27), (-.52, -.315), (-.48, -.40)]), .036).pen(bez([(.645, -.16), (.58, -.215), (.545, -.30)]), .036); s.pen(bez([(-.10, -.80), (.03, -.83), (.16, -.79)]), .018, (126, 70, 16, 255))
if __name__ == "__main__": o = sys.argv[1]; sheet(patrol, 1.0, o + "/patrol-face.webp"); sheet(boss, 1.0, o + "/boss-face.webp")
