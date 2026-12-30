"""python sheets.py QUALITY SPP SHEET,...   Straight-on pictures of the parts, with no perspective, for painting. What is painted on them goes back onto the parts along the same straight lines (paint.py)."""
import sys, os, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model"]; os.chdir(CITY)
import bpy, kit as K, world as W, parts as P
from mathutils import Vector
from kit import *
Q = math.pi / 2
# sheet: (width in metres, picture size, tilt from straight ahead in degrees, middle height, [part, x, y, z, turn, scale])
SHEETS = {
    "table": (33.5, (1530, 2040), 0, 19.6, [("table-house", 0, 0, 0, 0, 1)]),
    "arcade": (31.6, (1920, 1080), 0, 8.4, [("table-house", 0, 0, 0, 0, 1)]),
    "left": (35.0, (1920, 1080), 0, 9.2, [("count-house-24", -5.9, 0, 0, 0, 1), ("count-house-12", 9.0, 0, 0, 0, 1)]),
    "right": (39.5, (1920, 1080), 0, 10.6, [("count-house-28", -6.6, 0, 0, 0, 1), ("count-house-20", 10.4, 0, 0, 0, 1)]),
    "far": (35.0, (1920, 1080), 0, 9.3, [("count-house-16", -8.8, 0, 0, 0, 1), ("count-house-18", 6.2, 0, 0, 0, 1)]),
    "south": (31.5, (1920, 1080), 0, 8.6, [("city-cream", -8.2, 0, 0, 0, 1), ("city-teal", 6.6, 0, 0, 0, 1)]),
    "things": (17.6, (1920, 1080), 28, 2.7, [("sign-times", -3.4, 5, 0, 0, .72), ("fruit-stand-1", 5.6, 5, 0, 0, 1), ("fruit-stand-2", -6.0, -1.6, 0, 0, 1), ("bench", -1.6, -1.6, 0, 0, 1), ("planter", 1.4, -1.6, 0, 0, 1), ("scooter", 3.6, -1.6, 0, 0, 1), ("bin", 5.2, -1.6, 0, 0, 1), ("bollard", 6.0, -1.6, 0, 0, 1), ("lamp", 8.0, -4.6, 0, 0, 1)]),
    "floor": (15.8, (1500, 1500), 90, 0, [("floor-table", 0, 0, 0, 0, 1)]),
}
P.blade = lambda *a, **k: None                                              # the round numbers hang on the houses as a thing of their own
def view(name):
    w, size, tilt, h, L = SHEETS[name]; c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); s = bpy.context.scene; s.collection.objects.link(o); s.camera = o; c.type = "ORTHO"; c.ortho_scale = max(w, w * size[1] / size[0]); c.clip_end = 400
    a = math.radians(tilt); d = Vector((0, -math.cos(a), math.sin(a))); o.location = Vector((0, 0, h)) + d * 90; o.rotation_euler = (math.radians(90 - tilt), 0, 0); return o
def build(name): [P.place(n, x, y, z, a, k) for n, x, y, z, a, k in SHEETS[name][4]]
if __name__ == "__main__":
    q, spp = float(sys.argv[1]), int(sys.argv[2]); os.makedirs("shots/paint", exist_ok=True)
    for n in sys.argv[3].split(","):
        K.reset(); P._made.clear(); P._W.clear(); P._G.clear(); K.FOG.update(density=0, start=999); build(n); K.size(*SHEETS[n][1], q); view(n); b = Build("bg"); b.box(plain("#9a9a9a", 1), (0, 0, -.06), (200, 200, .1)); b.done(0, 1)
        W.light_(0, 58, off=205, s=2.6, clouds=.9, st=.30, warm="#ffe9cf"); K.shoot(f"shots/paint/sheet-{n}.png", spp); print(n)
