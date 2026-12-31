"""python banner.py WHO QUALITY SPP    The city behind each character, without its sky: compose.py adds the sky and the logo."""
import sys, math; sys.path.insert(0, ".")
import kit as K, world as W, bpy
who, q, spp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); K.VIEW = "Khronos PBR Neutral"; K.reset()
SET = {"wave": dict(d=W.d_geometry, fog=(.95, .42, .36), sun=("#ff9a4a", 246, 12, 4.4), st=.11, night=.1, cam=(-6.5, -36), him=(-2.45, 6.5), rz=.20, pose="wave", rim=("#ff3f98", "#25d8ff"), exp=0.0),
       "lamp": dict(d=W.d_dna, fog=(.20, .10, .50), sun=("#8f6bff", 248, 16, 1.1), st=.030, night=.8, cam=(-5.0, -31), him=(2.75, 6.6), rz=-.22, pose="point", rim=("#ff9a1c", "#25d8ff"), exp=.25),
       "bee": dict(d=W.d_times, fog=(.36, .78, .95), sun=("#ffdf9a", 236, 34, 3.8), st=.085, night=0, cam=(2.5, -36), him=(-2.55, 6.7), rz=.18, pose="wave", rim=("#ff3fd0", "#fff0a0"), exp=0.0)}[who]
K.FOG.update(color=SET["fog"], density=.0028, start=34)
from cast import *
W.HERO[0] = False; go = W.go; W.go = lambda n, *a, **k: None if n == "s" else go(n, *a, **k); W.grove = lambda *a, **k: None; SET["d"]()
s = Build("sea"); s.box(water(), (0, 0, -2.2), (6000, 6000, .2)); s.done(0); c, rot, el, st = SET["sun"]; K.sky(el, rot, .6, SET["st"], st, c, 2.0, night=SET["night"])
cx, cy = SET["cam"]; dx, dy = SET["him"]; p = (cx + dx, cy + dy); put(CAST[who]("curious" if who == "lamp" else "happy", SET["pose"]), (p[0], p[1], 0), rz=SET["rz"], sc=1.0)
def L(x, y, z, size, col, w): K.spot((p[0] + x, p[1] + y, z), size, col, w, (p[0], p[1], 2.4))
L(-3.4, -4.6, 5.6, 3.0, "#fff1e2", 260); L(3.6, 2.2, 3.8, 2.0, SET["rim"][0], 420); L(-3.8, 2.2, 4.2, 2.0, SET["rim"][1], 360)
if who == "lamp":   # the garden at night: soft pools of colour
    for x, y, z, c, w in ((-15, -4, 7, "#35f0c0", 900), (13, -5, 7, "#ff4fb0", 1100), (0, -3, 9, "#7ad0ff", 2600), (-26, 10, 5, "#a45fff", 2200), (25, 14, 5, "#ff7a3c", 2600), (0, 14, 4, "#ff5fd0", 2400)): K.spot((x, y, z), 5, c, w, (x * .9, y + 9, z + 4 if y > -3 else 2))
K.size(1024, 500, q); K.camera((cx, cy, 1.75), (cx, cy + 10, 1.75), 40, (0, -.27), focus=(p[0], p[1], 2.4), f=5.6); K.shoot(f"shots/banner-{who}.png", spp, SET["exp"], "None", True)
