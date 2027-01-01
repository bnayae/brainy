"""python street.py QUALITY SPP VIEW,...   The square of the times tables, tight enough to stand in: the plain blocks that a drawing is made on, and later the model that carries the drawing."""
import sys, os, json, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model"]; os.chdir(CITY)
import bpy, kit as K, world as W, parts as P
from kit import *
Q = math.pi / 2
def build():
    put = lambda n, x, y, z=0.0, a=0.0, k=1.0: P.place(n, x, y, z, a, k)
    put("table-house", 0, 27)
    put("floor-table", 0, 3.2, .03, 0, .78)
    for n, y in (("24", -7.2), ("12", 6.4), ("18", 20.4)): put("count-house-" + n, -15.5, y, 0, Q)
    for n, y in (("28", -9.0), ("20", 5.4), ("16", 17.2)): put("count-house-" + n, 15.5, y, 0, -Q)
    put("sign-times", -9.6, 12.6, 0, .55, .72); put("fruit-stand-1", 9.4, -1.2, 0, -.62); put("fruit-stand-2", 10.6, 6.2, 0, -.72)
    for x, y, a in ((-9.2, -3.2, 0), (9.0, 8.6, math.pi), (-9.0, 18.6, 0), (9.0, 20.6, math.pi)): put("lamp", x, y, 0, a)
    put("tree-2", -11.6, 1.6, 0, 1, .62); put("tree-grate", -11.6, 1.6, .02); put("tree-1", 11.2, 13.6, 0, 2, .62); put("tree-grate", 11.2, 13.6, .02)
    put("bench", -11.6, 4.8, 0, Q); put("scooter", -10.9, -1.6, 0, 1.2); put("bin", 11.6, -4.4)
    put("cafe-red", -13.0, -7.4, 0, 0); put("city-cream", -9, -26, 0, math.pi); put("city-teal", 7, -26, 0, math.pi); put("planter", 12.4, -6.4, 0, Q)
    for n, x, y, a in (("tower-glass-1", -30, 70, .2), ("tower-stone", 26, 62, -.1), ("tower-glass-2", 8, 95, .3), ("tower-twist", -13, 58, 0), ("city-loft", -27, 46, 0), ("city-red", 27, 46, 0)): put(n, x, y, 0, a)
    b = Build("ground"); b.box(tiles("#8c8a88", "#7d7b7a", 1.2, .6), (0, 20, -.05), (120, 140, .1)); [b.box(concrete("#6d6a68"), (s * 9.9, 0, .04), (.28, 34, .16)) for s in (-1, 1)]; b.done(0, 1)
SHOT = dict(drawing=dict(at=(-1.2, -15.0, 2.05), to=(.4, 10, 9.4), fov=62, size=(1920, 1080)), phone=dict(at=(-1.2, -15.0, 2.05), to=(.4, 10, 8.0), fov=52, size=(1560, 720)), side=dict(at=(-6.2, -10.5, 1.9), to=(9.5, 4, 4.4), fov=52, size=(1920, 1080)), back=dict(at=(7.2, 6.6, 2.0), to=(-13, -6, 5.2), fov=54, size=(1920, 1080)))
if __name__ == "__main__":
    q, spp, L = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split(","); K.reset(); K.FOG.update(density=.0016, start=40); build(); os.makedirs("shots/paint", exist_ok=True)
    for v in L:
        s = SHOT[v]; K.size(*s["size"], q); K.camera(s["at"], s["to"], s["fov"]); W.light_(0, 34, off=205, s=4.2, clouds=.6, st=.16, warm="#ffcf9c"); K.shoot(f"shots/paint/{v}.png", spp); print(v)
