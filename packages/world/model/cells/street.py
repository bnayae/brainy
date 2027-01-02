"""What the city of cells is built of: living cells that are rooms, the stones of its wall, and what stands along the street. python street.py [OUT]. In metres; each thing stands at its own zero, and its front looks to +z."""
import sys
from kit import *
F = Folk([("all", None, (0, 0, 0))]); LIGHT = nrm(V(-.45, .72, .50))
def add(thing, n, f, paint, box, h, tris, **k):
    if isinstance(f, dict): k["net"] = f["net"]; k["keep"] = True; f = f["f"]
    F.add(f"{thing}-{n}", f, paint, "all", box, h, tris, thing=thing, **k)
# ---- a room: a cell, 1.8 wide and high. Its light comes from inside.
def flesh(light="#d98a90", dark="#a9566e", warm="#eba05c", glow=.5, seed=0):
    def f(s):
        p = s.p; d = s.n @ LIGHT; s.base(light, dark, 1.5, .25); q = noise(p * 1.5 + seed, 7 + seed)
        s.over(warm, glow * ss(.30, .75, q + .25 * (p[:, 1] - .9))); s.shade(dark, ss(.25, -.7, d + .25 * (noise(p * 3, 5) - .5)), .62); s.shade("#6d3b62", ss(.0, .5, np.maximum(np.abs(p[:, 0]), np.abs(p[:, 1] - .9)) - .62), .55)
        s.over("#f6b8a6", .45 * ss(.55, .85, d + .2 * (noise(p * 4, 9) - .5))); s.over(dark, .4 * ss(.83, .87, noise(p * 9, 3 + seed)) * ss(.6, .2, d))
        # Where a room meets the next one it is dark, and the last sun lies on its swelling.
        e = np.maximum(np.abs(p[:, 0]) / .94, np.abs(p[:, 1] - .9) / .94); s.shade("#5b2c50", ss(.80, .99, e) * (p[:, 2] > -.5), .62); s.over("#ffd9b0", .55 * ss(.030, .014, np.abs(np.hypot((p[:, 0] - .02) / .80, (p[:, 1] - .88) / .80) - 1) * .8) * ss(-.2, -.6, np.arctan2(p[:, 1] - .88, p[:, 0])) * ss(-1.35, -.95, np.arctan2(p[:, 1] - .88, p[:, 0])) * (p[:, 2] > .1))
        # Strokes of light along the upper edge, as on something wet.
        for a, w in ((.0, .055), (.17, .03)): e = np.hypot((p[:, 0] + .12) / .62, (p[:, 1] - .92) / .68); an = np.arctan2(p[:, 1] - .92, p[:, 0] + .12); s.over("#ffe6d4", .85 * ss(w, w * .6, np.abs(e - 1 + a) * .62) * ss(1.62 + a, 1.72 + a, an) * ss(2.75 - a * 2, 2.6 - a * 2, an) * (p[:, 2] > .1))
        s.seams(.007)
    return f
W = .018
def room(thing, paint, seed, wide=.94, high=.94, deep=.66, hole=None):
    rng = np.random.default_rng(seed); o = rng.uniform(-.05, .05, 3); body = melt(.06, block((0, .9, 0), (wide, high, deep), 3.3), ball((o[0] * 3, .9 + o[1] * 3, .12), (.72, .70, .64))); add(thing, "cell", cut(body, ball((0, .94, .76), (*hole, .24))) if hole else body, paint, ((-1.05, -.15, -.8), (1.05, 1.95, .9)), .055, 560)
def frame(c): return lambda s: (s.base(c, "#5a3a52", 6, .5), s.shade("#3d2540", ss(.2, -.6, s.n @ LIGHT), .6), s.over("#c79bb0", .6 * ss(.6, .9, s.n @ LIGHT)), s.seams(W))
def window(thing, r, lit, c, at=(0, .94, .71)):
    """A round window with a cross in it. Behind the glass there is a nucleus, and light."""
    at = V(*at); rx, ry = r; ring_ = lambda p: np.hypot((np.hypot((p[..., 0] - at[0]) / rx, (p[..., 1] - at[1]) / ry) - 1) * min(rx, ry), (p[..., 2] - at[2] - .02) * .8) - .062
    bars = join(rod(at + V(0, -ry, .03), at + V(0, ry, .03), .026), rod(at + V(-rx, .0, .03), at + V(rx, .0, .03), .026)); add(thing, "frame", melt(.01, ring_, bars), frame(c), (at - V(rx + .1, ry + .1, .14), at + V(rx + .1, ry + .1, .16)), .026, 560, glow=.25)
    def pane(s):
        q = s.p - at; a = q[:, 0] / rx; b = q[:, 1] / ry; r_ = np.hypot(a, b)
        if lit: s.base("#ffc93c", "#f5a52a", 3, .7); s.over("#fff0a8", ss(.9, .1, np.hypot(a + .15, b + .25))); s.over("#ffdf70", .6 * ss(.55, .7, noise(s.p * [3, 7, 3], 4))); n = np.hypot((q[:, 0] + .10) / .19, (q[:, 1] - .03) / .17); s.over("#a678cf", ss(1.02, .96, n)); s.over("#8655b3", ss(.95, .5, n + .5 * (q[:, 1] - .03) / .17 + .3)); s.over("#d8b6ee", ss(.32, .2, np.hypot((q[:, 0] + .16) / .19, (q[:, 1] - .09) / .17))); s.over("#8a5a2a", ss(.07, .03, np.abs(n - 1.02)))
        else: s.base("#55405f", "#33263f", 4, .8); s.over("#7c6a8c", .6 * ss(.55, .62, noise(np.c_[(a + b) * 3, (a - b) * .7, a * 0], 2)))
        s.over("#7a3f22" if lit else "#1d1428", .55 * ss(.80, .98, r_)); s.seams(.022)
    add(thing, "pane", ball(at - V(0, 0, .10), (rx * 1.06, ry * 1.06, .07)), pane, (at - V(rx + .1, ry + .1, .2), at + V(rx + .1, ry + .1, .12)), .036, 200, glow=1. if lit else 0.)
def kernel(c=(.02, .95), r=(.17, .25)):
    """A nucleus that is seen through the skin."""
    def f(s): q = np.hypot((s.p[:, 0] - c[0]) / r[0], (s.p[:, 1] - c[1]) / r[1]) + (s.p[:, 2] < 0) * 9; s.over("#b06a8c", .5 * ss(1.5, 1.05, q)); s.over("#8a5bb0", ss(1.03, .97, q)); s.over("#6a3f93", ss(.2, .9, q + (s.p[:, 0] - c[0]) * 2) * (q < 1) * .8); s.over("#c9a0e2", ss(.30, .18, np.hypot((s.p[:, 0] - c[0] + .05) / r[0], (s.p[:, 1] - c[1] - .09) / r[1]))); s.over("#4a2a63", ss(.085, .03, np.abs(q - 1)))
    return f
def both_(f, g): return lambda s: (f(s), g(s))
room("lit", flesh("#eba065", "#b9665a", "#f7b65a", .85, 1), 1, hole=(.50, .60)); window("lit", (.49, .59), True, "#8b5f78")
room("dark", flesh("#d48d99", "#a05c76", "#e5a184", .3, 2), 2, hole=(.36, .52)); window("dark", (.34, .50), False, "#7d5a78")
room("slit", flesh("#e7ae57", "#b27242", "#f7c263", .6, 3), 3, hole=(.19, .42))
def slit(s): q = np.hypot((s.p[:, 0]) / .17, (s.p[:, 1] - .94) / .40); s.base("#ffd24a", "#f7ab2c", 4, .6); s.over("#fff3ad", ss(.9, .2, q)); s.over("#7a3f22", .6 * ss(.7, 1, q)); s.seams(.02)
add("slit", "pane", ball((0, .94, .62), (.20, .43, .07)), slit, ((-.3, .5, .4), (.3, 1.5, .8)), .035, 200, glow=1.)
add("slit", "lip", melt(.02, lambda p: np.hypot((np.hypot(p[..., 0] / .18, (p[..., 1] - .94) / .41) - 1) * .18, (p[..., 2] - .74) * .8) - .040, ball((0, .48, .76), (.25, .050, .13))), frame("#a0704f"), ((-.35, .38, .5), (.35, 1.5, 1.)), .024, 520, glow=.2)
room("round", both_(flesh("#e59c97", "#b26678", "#f0ab7f", .6, 4), kernel((.02, .95), (.20, .28))), 4); room("plain", both_(flesh("#dc9189", "#aa606c", "#eda570", .55, 5), kernel((-.12, .85), (.15, .21))), 5, .96, .92, .60)
# The hairs of the roof: some cells have them, and they wave.
rng = np.random.default_rng(4); hr = []
for i in range(6):
    x = -.68 + i * .27 + rng.uniform(-.05, .05); z = rng.uniform(-.3, .3); h = rng.uniform(.55, 1.05); w = rng.uniform(.07, .13); q = rng.uniform(0, 6); t = np.linspace(0, 1, 7); hr.append(tube(curve([V(x + w * np.sin(q + u * 6) * u ** .6 + .22 * u * u * np.sign(np.sin(q)), -.14 - abs(x) * .28 + (h + .14 + abs(x) * .28) * u, z) for u in t], 3), np.interp(np.linspace(0, 1, 19), [0, 1], [.042, .015]), 5))
add("hairs", "all", None, lambda s: (s.base("#a95b6c", "#7c3d57", 5, .6), s.over("#e39a94", .7 * ss(.3, .8, s.n @ LIGHT))), None, 0, 0, net=nets(hr), ink=.8)
# What feeds the houses climbs on them: a red one, and a blue one that goes back.
def vine(L, r): return nets([tube(curve([V(*q) for q in l], 5), np.linspace(r * a, r * b, 5 * (len(l) - 1) + 1), 7) for l, a, b in L])
for n, c, d, hi, L in (("vine-red", "#c8362f", "#861f30", "#ff8d72", [([(.06, -.1, .62), (.02, 1.3, .60), (.06, 2.6, .64), (.0, 3.9, .58), (-.04, 4.9, .62), (-.12, 5.7, .58), (-.10, 6.3, .25)], 1, .62), ([(.0, 3.9, .58), (.25, 4.25, .70), (.62, 4.42, .66), (1.0, 4.44, .30)], .6, .25), ([(-.04, 5.2, .62), (.22, 5.6, .70), (.55, 5.9, .66), (.85, 5.95, .25)], .5, .2), ([(-.10, 5.5, .60), (-.45, 5.75, .72), (-.85, 5.92, .30)], .45, .18), ([(-.0, 4.1, .58), (-.40, 4.35, .72), (-.9, 4.44, .25)], .4, .16)]), ("vine-blue", "#4f6ea6", "#2f3f6e", "#a9c4ea", [([(-.95, 7.5, .05), (-.75, 7.1, .50), (-.45, 6.6, .62), (.0, 6.35, .62), (.55, 6.25, .66), (.85, 5.7, .62), (.80, 4.9, .60), (.88, 4.3, .58), (.90, 3.9, .10)], .9, .55), ([(-.1, 6.38, .62), (-.35, 5.95, .70), (-.80, 5.75, .25)], .5, .2), ([(.85, 5.6, .62), (1.2, 5.45, .70), (1.55, 5.62, .20)], .45, .2)])):
    add(n, "all", None, lambda s, c=c, d=d, hi=hi: (s.base(c, d, 5, .5), s.shade(d, ss(.1, -.6, s.n @ LIGHT), .6), s.over(hi, .8 * ss(.72, .84, s.n @ LIGHT))), None, 0, 0, net=vine(L, .085), ink=.9)
# ---- a house of stone and wood below: a shop
def plaster(c, c2, lines=True):
    def f(s): s.base(c, c2, 2.2, .5); s.shade(c2, ss(.1, -.6, s.n @ LIGHT), .5); s.over("#fff0d8", .25 * ss(.6, .9, s.n @ LIGHT)); s.seams(.022)
    return f
add("shop", "wall", boxes(((0, 1.3, 0), (1.8, 1.3, .45)), soft=.05), plaster("#d9a05a", "#a8703f"), ((-2, -.1, -.6), (2, 2.8, .6)), .09, 260)
def lit_glass(s): s.base("#ffd25e", "#f3a636", 1.6, .7); s.over("#fff2b4", ss(.9, .1, np.hypot(s.p[:, 0] / 1.1, (s.p[:, 1] - 1.1) / .8))); s.over("#b56a2c", .7 * ss(.62, .66, noise(s.p * [3.2, 1.2, 3], 8)) * (s.p[:, 1] < 1.25)); s.seams(.03)
add("shop", "glass", boxes(((-.45, 1.15, .44), (1.05, .72, .05)), soft=.01), lit_glass, ((-1.6, .3, .3), (.7, 2, .55)), .045, 120, glow=1., keep=True)
def wood(c="#8a5a36", c2="#5b3822"):
    def f(s): s.base(c, c2, 4, .7); q = noise(s.p * [3, 14, 14], 6) if np.ptp(s.p[:, 0]) > np.ptp(s.p[:, 1]) else noise(s.p * [14, 3, 14], 6); s.over(c2, .6 * ss(.62, .68, q)); s.shade("#3a2218", ss(.1, -.7, s.n @ LIGHT), .6); s.over("#c98f5c", .5 * ss(.6, .9, s.n @ LIGHT)); s.seams(.018)
    return f
add("shop", "bars", boxes(*[((x, 1.15, .50), (.045, .80, .05)) for x in (-1.5, -.80, -.10, .60)], ((-.45, 1.92, .50), (1.12, .05, .06)), ((-.45, .38, .52), (1.15, .06, .09)), soft=.015), wood(), ((-1.7, .2, .35), (.8, 2.1, .7)), .035, 700); add("shop", "door", boxes(((1.22, 1.0, .44), (.40, 1.0, .05)), soft=.02), wood("#7a4a30", "#4f2d1e"), ((.7, -.1, .3), (1.8, 2.2, .6)), .05, 160)
def awning(c1, c2):
    def f(s): a = np.floor((s.p[:, 0] + 20) / .30) % 2; s.base(c1, c1, 3, 0); s.over(c2, a); s.shade("#5a2b3c", ss(.1, -.7, s.n @ LIGHT), .5); s.shade("#7a4a4a", noise(s.p * 2.5, 3), .22); s.over(INK, .9 * ss(.016, .009, np.abs(((s.p[:, 0] + 20) / .30) % 1 - .0) * .30)); s.over("#fff4dc", .3 * ss(.7, .95, s.n @ LIGHT)); s.seams(.02)
    return f
def cloth(w): return lambda p: np.maximum(np.maximum(np.abs(p[..., 1] - (2.62 - (p[..., 2] - .35) * .62 + .05 * np.sin((p[..., 2] - .35) * 3))) - .035, np.maximum(.35 - p[..., 2], p[..., 2] - 1.35 )), np.abs(p[..., 0]) - w) * .8
def frill(w): return lambda p: np.maximum(np.maximum(np.abs(p[..., 2] - 1.35) - .03, np.abs(p[..., 1] - 1.95) - (.10 + .06 * np.abs(np.cos(p[..., 0] * np.pi / .30)))), np.abs(p[..., 0]) - w) * .8
for n, a, b in (("awning-red", "#c8402f", "#f3dcb0"), ("awning-green", "#2f8a78", "#e9dcb4")): add(n, "cloth", melt(.01, cloth(1.5), frill(1.5)), awning(a, b), ((-1.65, 1.6, .2), (1.65, 2.8, 1.5)), .045, 760)
# ---- the balcony
B = [((0, .0, .55), (1.25, .055, .62))] + [((0, -.09, z), (1.25, .05, .05)) for z in (.15, 1.05)]
add("balcony", "floor", boxes(*B), wood("#9a6238", "#63391f"), ((-1.4, -.3, -.15), (1.4, .2, 1.3)), .035, 420)
add("balcony", "rail", boxes(*[((x, .48, 1.12), (.030, .46, .030)) for x in np.linspace(-1.2, 1.2, 9)], *[((sd * 1.2, .48, z), (.030, .46, .030)) for sd in (-1, 1) for z in (.1, .44, .78)], ((0, .95, 1.12), (1.26, .05, .055)), *[((sd * 1.2, .95, .55), (.055, .05, .62)) for sd in (-1, 1)], soft=.016), wood("#a36a3e", "#693d24"), ((-1.4, -.1, -.1), (1.4, 1.1, 1.3)), .030, 1500)
add("balcony", "legs", join(*[rod((sd * .9, -.10, 1.0), (sd * .9, -.95, .0), .055) for sd in (-1, 1)]), wood(), ((-1.1, -1.1, -.15), (1.1, .05, 1.2)), .035, 260, keep=True)
# ---- a door in a living wall, with the light of the house behind it
def arch(w, h): return lambda p: np.where(p[..., 1] < h - w, np.abs(p[..., 0]) - w, np.hypot(p[..., 0], p[..., 1] - (h - w)) - w)
def leaf(s): wood("#9a5c34", "#633720")(s); x = s.p[:, 0]; s.over(INK, .8 * ss(.014, .007, np.abs(((x + .02) / .17) % 1 - .5) * .17)); q = np.hypot(x / .17, (s.p[:, 1] - 1.28) / .20); s.over("#ffd45c", ss(1.02, .96, q)); s.over("#fff3ae", ss(.8, .2, q)); s.over(INK, ss(.10, .04, np.abs(q - 1))); s.over("#f0c860", ss(.045, .035, np.hypot(x - .26, s.p[:, 1] - .85)))
add("portal", "leaf", lambda p: np.maximum.reduce([arch(.40, 1.66)(p), np.abs(p[..., 2] - .03) - .04, -p[..., 1]]), leaf, ((-.5, -.05, -.1), (.5, 1.8, .2)), .030, 120, keep=True)
add("portal", "frame", lambda p: np.hypot(arch(.45, 1.72)(p), (p[..., 2] - .06) * .8) - .075, frame("#a8707c"), ((-.7, -.0, -.15), (.7, 1.95, .3)), .034, 420)
# ---- pipes: what the city lives on
def vessel(c, dark, shine, ring, every=1.):
    def f(s): p = s.p; d = s.n @ LIGHT; s.base(c, dark, 2.4, .5); s.shade(dark, ss(.2, -.6, d), .7); s.over(shine, .75 * ss(.78, .88, d + .1 * (noise(p * 4, 3) - .5))); s.seams(.02)
    return f
add("artery", "tube", lambda p: np.maximum(np.hypot(p[..., 0], p[..., 1]) - .46 - .05 * np.cos(p[..., 2] * 2 * np.pi / 1.6), np.abs(p[..., 2]) - .8), vessel("#cf3a31", "#8f2030", "#ff9a7d", None), ((-.6, -.6, -.95), (.6, .6, .95)), .055, 420)
add("artery", "ring", both(lambda p: np.hypot(np.hypot(p[..., 0], p[..., 1]) - .50, p[..., 2]) - .085), lambda s: (s.base("#6f4a73", "#47304f", 4, .6), s.over("#a987ae", .7 * ss(.6, .85, s.n @ LIGHT)), s.seams(.02)), ((-.7, -.7, -.15), (.7, .7, .15)), .04, 420)
# ---- the wall: stones that are cells too, each with its nucleus
def stone(seed, c="#e0a07c", d="#aa6858"):
    rng = np.random.default_rng(seed); k = V(rng.uniform(-.06, .06), rng.uniform(-.03, .03), 0)
    def f(s):
        p = s.p; l = s.n @ LIGHT; s.base(c, d, 2.6, .5); s.shade(d, ss(.15, -.5, l), .55); s.over("#f6cfae", .6 * ss(.62, .85, l + .2 * (noise(p * 6, seed) - .5))); s.over("#8b4f52", .5 * ss(.78, .82, noise(p * 11, seed + 3)))
        for z in (-1, 1): q = np.hypot((p[:, 0] - k[0]) / .125, (p[:, 1] - k[1]) / .078) + 9 * (s.n[:, 2] * z < .6); s.over("#a65a55", .8 * ss(1.05, .9, q)); s.over("#7c3d45", .8 * ss(.22, .08, np.abs(q - 1)) * (p[:, 1] < k[1] + .02)); s.over("#eab292", .5 * ss(.22, .08, np.abs(q - 1)) * (p[:, 1] > k[1] + .02))
        a = V(rng.uniform(-.3, .3), .17, 0); b = a + V(rng.uniform(-.1, .1), -rng.uniform(.06, .16), 0); s.pen([[a + V(0, 0, z * .2), (a + b) / 2 + V(.02, 0, z * .2), b + V(0, 0, z * .2)] for z in (-1, 1)], .012, k=.8)
    return f
SH = [(.56, .262), (.56, .262), (.52, .255), (.45, .262)]
for i, (w, h) in enumerate(SH): rng = np.random.default_rng(i); g = rng.uniform(-.02, .02, 6); add(f"stone{i}", "all", boxes(((0, 0, 0), (w, h, .36)), soft=.07), stone(i), ((-.7, -.4, -.5), (.7, .4, .5)), .030, 150)
add("cap", "all", melt(.03, block((0, .10, 0), (.55, .17, .42), 4.)), stone(9, "#e6ab8b", "#aa6a60"), ((-.65, -.15, -.55), (.65, .4, .55)), .035, 200)
def chipped(paint, N, D):
    """Ink along the edges where it broke, and a paler side where the light falls."""
    def f(s): paint(s); d = np.sort(s.p @ N.T - D, 1); e = d[:, -1] - d[:, -2]; s.over("#f3c6a4", .7 * ss(.055, .030, e) * ss(.1, .6, s.n @ LIGHT)); s.over(INK, ss(.016, .008, e))
    return f
for i in range(3):
    rng = np.random.default_rng(20 + i); B = np.r_[np.eye(3), -np.eye(3)]; N = nrm(np.r_[B + rng.normal(size=(6, 3)) * .17, nrm(V(1, 1, .6) * rng.choice([-1, 1], 3))[None]]); D = np.r_[np.tile(rng.uniform([.30, .22, .22], [.40, .30, .30]), 2), .40]; add(f"rubble{i}", "all", lambda p, N=N.astype("f4"), D=D.astype("f4"): (p @ N.T - D).max(-1), chipped(stone(20 + i, "#d6957c", "#96585a"), N, D), ((-.6, -.6, -.6), (.6, .6, .6)), .035, 110)
# ---- along the street
def kerb(s): s.base("#b48a78", "#87605f", 2.5, .6); s.shade("#7b5157", ss(.1, -.5, s.n @ LIGHT), .6); s.over("#efcdaa", .5 * ss(.6, .85, s.n @ LIGHT)); s.pen([[(-.2, .13, .3), (-.1, .125, .1), (-.16, .125, -.15)]], .012, k=.7)
for i in range(2): add(f"kerb{i}", "all", boxes(((0, .0, 0), (.58 - i * .05, .13, .22)), soft=.035), kerb, ((-.7, -.2, -.3), (.7, .2, .3)), .04, 90)
def slab(s): s.base("#aa8073", "#80595b", 2., .6); s.over("#c69c86", .5 * ss(.55, .7, noise(s.p * 2.2, 5))); s.pen([[(.1, .05, .5), (.2, .05, .2), (.12, .05, -.1)]], .012, k=.7)
for i in range(2): add(f"slab{i}", "all", boxes(((0, 0, 0), (.58, .05, .66 - .08 * i)), soft=.02), slab, ((-.7, -.1, -.8), (.7, .1, .8)), .05, 70)
def crate(s): wood("#a06a3c", "#6b4226")(s); y = s.p[:, 1]; s.over(INK, .8 * ss(.016, .009, np.abs(((y + .02) / .155) % 1 - .5) * .155) * (np.abs(s.n[:, 1]) < .5))
add("crate", "box", boxes(((0, .03, 0), (.46, .03, .32)), ((0, .25, .32), (.48, .22, .025)), ((0, .25, -.32), (.48, .22, .025)), ((-.46, .25, 0), (.025, .22, .30)), ((.46, .25, 0), (.025, .22, .30))), crate, ((-.6, -.1, -.5), (.6, .6, .5)), .03, 260)
for n, c, d, seed in (("fruit-orange", "#f08a35", "#b8501f", 1), ("fruit-green", "#8cc04a", "#4f8433", 2)):
    rng = np.random.default_rng(seed); B = [ball((-.33 + .165 * i + (j % 2) * .06, .40 + rng.uniform(0, .05) + .07 * (j == 1), -.19 + .19 * j), .105) for i in range(5) for j in range(3)]
    def fruit(s, c=c, d=d): s.base(c, d, 8, .5); l = s.n @ LIGHT; s.shade(d, ss(.2, -.5, l), .6); s.over("#fff0c8", .9 * ss(.95, .97, l)); s.shade(INK, ss(.55, .0, s.ao), .7)
    add(n, "all", join(*B), fruit, ((-.5, .2, -.4), (.5, .7, .4)), .030, 760)
add("bulb", "all", ball((0, -.09, 0), (.055, .075, .055)), lambda s: (s.base("#ffe48a", "#ffc24a", 9, .4), s.over("#fffbe0", ss(.05, .0, np.abs(s.p[:, 1] + .09)))), ((-.1, -.2, -.1), (.1, 0, .1)), .025, 60, glow=1.)
if __name__ == "__main__": F.build(2048, ao=.30).save("street", sys.argv[1] if len(sys.argv) > 1 else ".")
