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
    # the fountain square. A part that is met from two sides is pictured twice; a seventh number is its true size where the picture enlarges it
    "corner": (40.6, (1920, 1440), 0, 14.7, [("city-white", -9.4, 0, 0, 0, 1), ("city-corner", 8.6, 8, 0, 0, 1)]),
    "fountain": (19.6, (1920, 1440), 26, 3.6, [("fountain-ring", 0, 0, 0, 0, 1)]),
    "signs": (17.4, (1920, 1080), 0, 4.75, [("board-geometry", -.5, 0, 8.4, 0, 2, 1), ("board-fractions", .8, 0, 8.4, 0, 2, 1), ("board-division", -.5, 0, 6.1, 0, 2, 1), ("board-times", .8, 0, 6.0, 0, 2, 1), ("puzzle-board", 2.0, 0, .2, 0, 2.4, 1), ("depth-gauge", -3.2, 0, 2.9, 0, 1.2, 1), ("signpost", -6.4, 0, .1, 0, .9, 1)]),
    "ride": (28.0, (1920, 1080), 22, 3.0, [("tram", 2.6, 6, 0, Q, 1), ("tram", 10.6, 6, 0, 0, 1), ("bridge-stone", -8.6, -6.4, 1.75, 0, 1), ("boat", 1.6, -3.4, .2, 0, 1), ("boat-blue", 1.6, -7.6, .2, 0, 1), ("quay", 9.4, -6.6, 2, 0, 1)]),
    "round": (22.4, (1500, 1500), 90, 0, [("floor-round", 0, 0, 0, 0, 1)]),
    "bricks": (5.25, (1500, 1500), 90, 0, [("floor-bricks", 0, 0, 0, 0, 1)]),
}
def quay(b, n=8.0): K2 = concrete("#b9b1a4"); b.box(K2, (0, 0, .10), (n, .7, .32)); b.box(tiles("#9c8f82", "#7f7469", .6, .3, .5), (0, .1, -1.0), (n, .5, 1.9))
def floor_round(b):
    b.box(tiles("#a89f93", "#8d857a", .42, .21, .5), (0, 0, -.05), (30, 30, .1), group="flat"); L_ = lambda a, c: tiles(a, c, .5, .5)
    for R0, R1, a, c in ((7.6, 8.0, "#d8cfc0", "#c9bfae"), (9.8, 10.6, "#5f5a57", "#4c4846"), (10.6, 10.9, "#d8cfc0", "#c9bfae")): P.ring(b, L_(a, c), (0, 0), R0, R1, -.05, .012, 96)
    for i in range(12): a = math.tau * i / 12; b.box(L_("#d8cfc0", "#c9bfae"), (math.cos(a) * 8.9, math.sin(a) * 8.9, .004), (1.8, .34, .012), (0, 0, a))
P.PARTS.update({"quay": (quay, "thing", None), "floor-round": (floor_round, "thing", None), "floor-bricks": (lambda b: b.box(tiles("#a89f93", "#8d857a", .42, .21, .5), (0, 0, -.05), (12, 12, .1), group="flat"), "thing", None)})
surf_, P.fall, P.jet = P.surf, (lambda *a: None), (lambda *a, **k: None); P.surf = lambda b, m, *a, **k: m and surf_(b, m, *a, **k)      # the water moves, so it is not in a painting
P.blade = lambda *a, **k: None                                              # the round numbers hang on the houses as a thing of their own
def view(name):
    w, size, tilt, h, L = SHEETS[name]; c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); s = bpy.context.scene; s.collection.objects.link(o); s.camera = o; c.type = "ORTHO"; c.ortho_scale = max(w, w * size[1] / size[0]); c.clip_end = 400
    a = math.radians(tilt); d = Vector((0, -math.cos(a), math.sin(a))); o.location = Vector((0, 0, h)) + d * 90; o.rotation_euler = (math.radians(90 - tilt), 0, 0); return o
def build(name): [P.place(*q[:6]) for q in SHEETS[name][4]]
if __name__ == "__main__":
    q, spp = float(sys.argv[1]), int(sys.argv[2]); os.makedirs("shots/paint", exist_ok=True)
    for n in sys.argv[3].split(","):
        K.reset(); P._made.clear(); P._W.clear(); P._G.clear(); K.FOG.update(density=0, start=999); build(n); K.size(*SHEETS[n][1], q); view(n); b = Build("bg"); b.box(plain("#9a9a9a", 1), (0, 0, -.06), (200, 200, .1)); b.done(0, 1)
        W.light_(0, 58, off=205, s=2.6, clouds=.9, st=.30, warm="#ffe9cf"); K.shoot(f"shots/paint/sheet-{n}.png", spp); print(n)
