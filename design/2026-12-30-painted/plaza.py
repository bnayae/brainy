"""python plaza.py QUALITY SPP VIEW,...   The fountain square, tight enough to stand in: the plain blocks that its drawing is made on. The same houses as in the street of the times tables, so what is painted once serves again."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model", HERE + "/../2026-12-30-city"]; os.chdir(CITY)
import bpy, kit as K, world as W, parts as P, square as S
from kit import *
from math import tau as TAU
Q = math.pi / 2
# (part, x, y, z, turn, size). The canal runs along the left side, the tram along the right.
HOUSES = [("count-house-24", -27.5, -16.5, 0, Q, 1), ("count-house-12", -27.5, -3.0, 0, Q, 1), ("count-house-16", -27.5, 10.4, 0, Q, 1), ("count-house-18", -27.5, 25.0, 0, Q, 1),
          ("count-house-20", 21.5, -18.0, 0, -Q, 1), ("city-white", 21.5, -4.0, 0, -Q, 1), ("count-house-28", 21.5, 12.6, 0, -Q, 1), ("count-house-16", 21.5, 27.6, 0, -Q, 1),
          ("city-corner", -.6, 30, 0, 0, 1)]
THINGS = [("fountain-ring", 0, 2, 0, 0, 1), ("signpost", -7.4, -8.6, 0, 0, 1), ("tram", 13.2, 16, 0, 0, 1), ("bridge-stone", -20.6, 9, 0, 0, 1), ("boat", -20.4, -4.0, -1.45, Q, 1), ("boat-blue", -21.4, 2.4, -1.45, Q, 1), ("depth-gauge", -24.0, 6.4, .12, 0, 1), ("puzzle-board", 9.4, -9.6, 0, -.45, 1),
          ("lamp", -10.4, -3.0, 0, Q, 1), ("lamp", 9.6, 9.6, 0, -Q, 1), ("lamp", -10.4, 14.0, 0, Q, 1), ("lamp", 9.6, -6.4, 0, -Q, 1), ("bench", -11.0, 1.4, 0, Q, 1), ("bench", 9.0, 2.4, 0, -Q, 1), ("bin", -11.4, -6.6, 0, 0, 1), ("cafe-red", 17.2, -13.0, 0, Q, 1)]
BOARDS = [("board-fractions", 4.35, -.10), ("board-geometry", 3.55, .12), ("board-times", 2.77, -.04), ("board-division", 2.0, .16)]
def build():
    b = Build("q"); C = tiles("#a89f93", "#8d857a", .42, .21, .5); K2 = concrete("#b9b1a4"); D = tiles("#6f6a66", "#5d5955", .30, .15, .5)
    b.slab(C, [(-16.6, -60), (40, -60), (40, 170), (-16.6, 170)], -3, 0, group="flat"); b.slab(C, [(-60, -60), (-24.6, -60), (-24.6, 170), (-60, 170)], -3, 0, group="flat")
    for x in (-16.6, -24.6): b.box(K2, (x, 55, .10), (.7, 230, .32)); b.box(K2, (x + (.1 if x < -20 else -.1), 55, -1.4), (.5, 230, 2.8))
    b.box(shallow("#1f7f86"), (-20.6, 55, -1.55), (8, 230, .1), group="flat")
    for x in (12.5, 13.9): b.box(steel("#8a8d90"), (x, 55, .012), (.07, 230, .03))
    b.box(D, (13.2, 55, .004), (3.4, 230, .012)); [b.box(K2, (13.2 + s * 1.75, 55, .01), (.16, 230, .03)) for s in (-1, 1)]
    for R0, R1, a, c in ((7.6, 8.0, "#d8cfc0", "#c9bfae"), (9.8, 10.6, "#5f5a57", "#4c4846"), (10.6, 10.9, "#d8cfc0", "#c9bfae")): S.ring(b, tiles(a, c, .5, .5), (0, 2), R0, R1, -.05, .012, 96)
    for i in range(12): a = TAU * i / 12; b.box(tiles("#d8cfc0", "#c9bfae", .5, .5), (math.cos(a) * 8.9, 2 + math.sin(a) * 8.9, .004), (1.8, .34, .012), (0, 0, a))
    keep = P.blade; P.blade = lambda *a, **k: None; [P.made(h[0]) for h in HOUSES]; P.blade = keep      # here the numbers on the houses are a riddle of their own
    b.done(.02, 1); [P.place(*t) for t in HOUSES + THINGS]; [P.place(n, -7.4, -8.72, z, a) for n, z, a in BOARDS]
    for n, y in (("next", -8.6), ("13", 4.0), ("8", 20.6)): P.place("number-" + n, 21.5, y, 5.2, -Q)
    for i, (x, y, s) in enumerate(((-13.4, 6.6, .8), (-13.4, -12.4, .8), (9.8, 21, .8), (17.6, 5.0, .75), (-13.4, 21, .8))): P.place(("tree-1", "tree-2")[i % 2], x, y, 0, i * 1.7, s); P.place("tree-grate", x, y)
    b = Build("st"); S.strings(b, (21.4, -11.4, 7.4), (-9.0, -3.0, 6.4), 18, 1.1); S.strings(b, (-27.4, 4, 7.4), (9.6, 9.6, 6.4), 20, 1.2); b.done(0)
    S.go("tw", S.twist, -17, 92, 0, 0, 4, 9, 60, 1.75); S.go("cl", S.clock_tower, 15, 74, 0, -.05, 6, 26)
    for i, (x, y, w, H) in enumerate(((-52, 110, 18, 62), (40, 108, 20, 74), (62, 90, 18, 52), (22, 140, 22, 88))): S.tower("tw", x, y, 0, w, 14, H, seed=i + 4).done(0)
SHOT = dict(drawing=dict(at=(-3.4, -20.5, 2.1), to=(1.2, 8, 7.4), fov=66, size=(1920, 1080)), high=dict(at=(2, -44, 34), to=(-2, 6, 0), fov=52, size=(1920, 1080)))
if __name__ == "__main__":
    q, spp, L = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split(","); K.reset(); K.FOG.update(density=.0016, start=50); W.T[0] = (0, 0, 0, 0); build(); os.makedirs("shots/paint", exist_ok=True)
    for v in L: s = SHOT[v]; K.size(*s["size"], q); K.camera(s["at"], s["to"], s["fov"]); W.light_(0, 20, off=235, s=4.6, clouds=.6, st=.14, warm="#ffb070"); K.shoot(f"shots/paint/plaza-{v}.png", spp); print(v)
