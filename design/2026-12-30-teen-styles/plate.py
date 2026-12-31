"""python plate.py portrait|wide QUALITY SPP    The fractions neighbourhood at golden hour, as a stage for a figure."""
import os, sys, math; C = os.environ.get("CITY", "../2026-12-29-first-screens/city"); sys.path.insert(0, C)
import kit as K, world as W, bpy
from kit import *
v, q, spp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); K.VIEW = "Khronos PBR Neutral"; K.reset(); K.FOG.update(color=(.98, .50, .34), density=.0032, start=30)
W.HERO[0] = False; go = W.go; W.go = lambda n, *a, **k: None if n == "s" else go(n, *a, **k); W.grove = lambda *a, **k: None; W.d_fractions()
s = Build("sea"); s.box(water(), (0, 0, -2.2), (6000, 6000, .2)); s.done(0); K.sky(9, 240, .6, .10, 4.6, "#ff9a4a", 2.0, night=.1)
if v == "wide": K.size(1024, 500, q); K.camera((-7, -39, 1.7), (-3.5, 0, 1.7), 38, (0, -.27))
else: K.size(800, 1000, q); K.camera((-15, -31, 1.6), (-15.5, 0, 1.6), 44, (0, -.27))
K.shoot(f"plate-{v}.png", spp, .05, "None", True)
