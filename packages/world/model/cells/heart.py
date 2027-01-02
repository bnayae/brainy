"""The heart, at the end of the street: the palace of the city of cells. python heart.py [OUT]. One unit is about ten metres."""
import sys
from kit import *
F = Folk([("all", None, (0, 0, 0))]); LIGHT = nrm(V(-.45, .70, .55)); RED, DARK, FAT = "#c9462f", "#8f2b33", "#eda23a"
def add(n, f, paint, box, h, tris, **k): F.add(n, f, paint, "all", box, h, tris, **k)
def tone(s, c, d, hi, k=1.3, w=.022, seam=True): l = s.n @ LIGHT; s.base(c, d, k, .55); s.shade(d, ss(.25, -.6, l + .2 * (noise(s.p * 3, 2) - .5)), .7); s.over(hi, .7 * ss(.70, .84, l + .25 * (noise(s.p * [3, 7, 3], 3) - .5))); seam and s.seams(w)
bump = lambda p: .035 * (np.sin(p[..., 0] * 5.1 + p[..., 1] * 2.) * np.sin(p[..., 1] * 4.3 - p[..., 2] * 2))
muscle = melt(.16, ball((.02, 1.95, 0), (1.25, 1.45, 1.05)), ball((.16, 1.05, .05), (.98, 1.15, .90)), ball((.10, 2.85, -.05), (.98, .62, .80)))
main = lambda p: muscle(p) - bump(p)
def front(P): o = A([(x, y, 2.) for x, y in P], "f4"); return [tuple(q) for q in Folk.fall(main, o)]
def fall(f, o):
    o = A(o, float).copy()
    for _ in range(60): o[:, 2] -= np.clip(f(o.astype("f4")), -.2, .2) * .8
    return o
Folk.fall = staticmethod(fall)
def body(s):
    p = s.p; tone(s, RED, DARK, "#f08a62"); q = noise(p * [1.1, 1.3, 1.1], 12)
    s.over("#e8703e", .6 * ss(.48, .66, q)); s.over("#f29a5c", .45 * ss(.62, .72, noise(p * [2.4, 3.2, 2.4], 44))); fat = ss(.02, .10, noise(p * [2.2, 3.1, 2.2], 21) * .55 - np.abs(p[:, 1] - 3.05 - .25 * np.sin(p[:, 0] * 2)) * .8 + .08) ; fat = np.maximum(fat, ss(.02, .08, .16 - np.abs(p[:, 0] - .62 + (p[:, 1] - 2.2) * .18) + .25 * (noise(p * 4, 5) - .5)) * ss(1.2, 1.5, p[:, 1]) * (p[:, 2] > 0)); s.over(FAT, .9 * fat); s.over("#ffcf72", .7 * fat * ss(.6, .9, noise(p * 5, 6) * .5 + .5 * (s.n @ LIGHT))); s.over(INK, .5 * ss(.10, .0, np.abs(fat - .5)) )
    # Fibres of muscle, and the vessels that feed it: red beside blue.
    s.over(DARK, .45 * ss(.60, .66, noise(np.c_[p[:, 0] * 9 + p[:, 1] * 2.5, p[:, 1] * 1.6, p[:, 2] * 5], 30)) * (1 - fat)); tree = lambda x0, sd: [[(x0, 3.2), (x0 + .10, 2.7), (x0 + .05, 2.25), (x0 + .18, 1.75), (x0 + .10, 1.25)], [(x0 + .07, 2.45), (x0 - .22, 2.15), (x0 - .30, 1.85), (x0 - .52, 1.62)], [(x0 - .22, 2.15), (x0 - .42, 2.12), (x0 - .55, 2.0)], [(x0 + .07, 2.25), (x0 + .36, 2.05), (x0 + .45, 1.7)], [(x0 + .16, 1.8), (x0 - .05, 1.5), (x0 - .12, 1.2)], [(x0 + .30, 2.08), (x0 + .48, 2.1), (x0 + .60, 1.98)]]
    for x0, c, w in ((.50, "#e0523e", .050), (.70, "#5d6f9e", .046)):
        L = [front(curve([(x, y, 0) for x, y in l], 6)[:, :2]) for l in tree(x0, 1)]; s.pen(L, w + .024); s.pen(L, w, rgb(c)); s.pen([[(x - .02, y + .02, z + .01) for x, y, z in l] for l in L], .012, rgb("#ffb090" if c[1] == "e" else "#a9b8da"))
    s.pen([front([(x + .10 * np.sin(t * 5 + x), 2.7 - t, )for t in np.linspace(0, .6, 8)]) for x in (-.9, -.6)], .03, k=.7); s.seams(.02)
add("body", main, body, ((-1.5, -.2, -1.3), (1.6, 3.7, 1.3)), .075, 2600)
def auricle(s): tone(s, "#b96a7c", "#7c3d5b", "#eeb0b4"); s.pen([[(sd * .8 + .1, 3.9, .5), (sd * .8 - .05, 3.6, .5), (sd * .8 + .08, 3.3, .5)] for sd in (-1, 1)], .03, k=.7)
add("left", melt(.05, ball((-.78, 3.42, .12), (.40, .42, .42)), ball((-.95, 3.15, .2), (.30, .28, .32))), auricle, ((-1.5, 2.6, -.5), (-.1, 4, .8)), .05, 520); add("right", melt(.05, ball((.88, 3.32, .12), (.42, .52, .42)), ball((1.0, 2.95, .18), (.30, .32, .34))), auricle, ((.2, 2.3, -.5), (1.6, 4, .8)), .05, 520)
def tubes(c, d, hi, ends): 
    def f(s):
        tone(s, c, d, hi)
        for e, n, r in ends: q = s.p - V(*e); n = nrm(V(*n)); h = q @ n; m = np.linalg.norm(q - h[:, None] * n, axis=1); on = (s.n @ n > .8) * (np.abs(h) < .08); s.over("#4a1c2c" if c[1] in "cd" else "#2f3352", on * ss(r * .80, r * .72, m)); s.over(INK, on * ss(.022, .010, np.abs(m - r * .78)))
    return f
def cutoff(f, ends): return lambda p: np.maximum.reduce([f(p)] + [np.minimum((p - A(e, "f4")) @ A(nrm(V(*n)), "f4"), r * 1.6 - np.linalg.norm(p - A(e, "f4"), axis=-1)) for e, n, r in ends])
def ribs(f, axis=1, k=.0): return f
E1 = [((-.42, 5.62, -.02), (-.25, 1, 0), .15), ((-.02, 5.74, -.02), (0, 1, 0), .15), ((.36, 5.60, -.02), (.22, 1, 0), .15)]
aorta = melt(.05, way([(.0, 3.3, .0), (-.38, 3.9, .05), (-.42, 4.5, .04), (-.05, 4.98, .0), (.38, 4.72, -.05), (.50, 4.1, -.2)], [.34, .33, .32, .31, .30, .28], 4), *[rod(V(*e) * [.8, 1, 1] + V(0, -.75, 0), V(*e) + nrm(V(*n)) * .1, .16, .15) for e, n, r in E1])
add("aorta", cutoff(aorta, E1), tubes("#d2402f", "#8f2232", "#ff9a78", E1), ((-.95, 3, -.6), (1, 6, .5)), .055, 1500)
E2 = [((1.55, 4.30, .15), (1, .10, 0), .25)]; add("lung", cutoff(way([(.22, 3.1, .35), (.15, 3.65, .42), (.45, 4.05, .38), (.95, 4.24, .25), (1.7, 4.32, .14)], [.30, .30, .29, .27, .25], 4), E2), tubes("#6d7dac", "#3f4470", "#b9c6e6", E2), ((-.3, 2.9, -.2), (2.0, 4.8, .9)), .055, 900)
E3 = [((-.92, 5.05, -.1), (0, 1, 0), .24), ((-1.45, 4.25, -.05), (-1, 0, 0), .17)]; add("vein", cutoff(melt(.04, rod((-.85, 3.4, -.1), (-.92, 5.2, -.1), .25, .24), rod((-.88, 4.25, -.1), (-1.6, 4.25, -.05), .17)), E3), tubes("#6d7dac", "#3f4470", "#b9c6e6", E3), ((-1.8, 3.3, -.5), (-.5, 5.4, .3)), .05, 800)
E4 = [((1.62, 3.85, -.1), (1, .25, 0), .13), ((1.66, 3.42, -.1), (1, 0, 0), .13)]; add("small", cutoff(join(rod((1.0, 3.6, -.1), (1.75, 3.88, -.1), .14), rod((1.0, 3.35, -.1), (1.8, 3.42, -.1), .14)), E4), tubes("#d2402f", "#8f2232", "#ff9a78", E4), ((.8, 3, -.4), (1.9, 4.1, .2)), .045, 420)
# ---- the gate, and windows: somebody lives there
GZ = 1.16
def arch(w, h): return lambda p: np.where(p[..., 1] < h - w, np.abs(p[..., 0]) - w, np.hypot(p[..., 0], p[..., 1] - (h - w)) - w)
def glowing(s): t = s.p[:, 1]; s.base("#ffd057", "#ffb23e", 2, .5); s.over("#fff3b6", ss(.9, .1, np.hypot(s.p[:, 0] * 2.4, t - .25))); s.over("#f09a3a", .5 * ss(.6, .95, t)); s.seams(.02)
add("light", lambda p: np.maximum(arch(.36, .98)(p), np.abs(p[..., 2] - GZ + .03) - .05), glowing, ((-.5, -.05, .9), (.5, 1.1, 1.4)), .035, 140, glow=1., keep=True)
def masonry(s): tone(s, "#c98b78", "#8a5159", "#f0c0a0"); a = np.where(s.p[:, 1] < .62, s.p[:, 1] - .62, np.arctan2(s.p[:, 1] - .62, np.abs(s.p[:, 0])) * .42); s.over(INK, .9 * ss(.018, .010, np.abs((a / .145) % 1 - .5) * .145))
add("gate", lambda p: np.maximum(np.maximum(np.maximum(arch(.52, 1.14)(p), -arch(.36, .98)(p)), np.abs(p[..., 2] - GZ + .10) - .24), -p[..., 1]), masonry, ((-.7, -.05, .6), (.7, 1.3, 1.5)), .035, 700, keep=True)
for i, (x, y) in enumerate(((-.62, 1.62), (-.18, 2.28), (1.02, 2.62), (-.95, 2.25))):
    z = fall(main, [(x, y, 2.)])[0][2]; f = lambda p, x=x, y=y: arch(.075, .28)(p - A((x, y - .14, 0), "f4")); add(f"window{i}", lambda p, f=f, z=z, y=y: np.maximum.reduce([f(p), np.abs(p[..., 2] - z) - .05, A((y - .14) - p[..., 1])]), lambda s: (s.base("#ffe07a", "#ffb640", 5, .4), s.seams(.018)), ((x - .2, y - .25, z - .1), (x + .2, y + .25, z + .1)), .022, 60, glow=1., keep=True)
if __name__ == "__main__": F.build(1024, ao=.35, pad=3).save("heart", sys.argv[1] if len(sys.argv) > 1 else ".")
