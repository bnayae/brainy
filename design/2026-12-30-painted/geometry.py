"""python geometry.py QUALITY SPP VIEW,...   The place of shapes, tight enough to stand in: the plain blocks that its drawing is made on. The three houses with the roofs and the stands of the statues are where the game puts them."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model", HERE + "/../2026-12-30-city"]; os.chdir(CITY)
import random, bpy, kit as K, world as W, parts as P, square as S
from kit import *
Q, PI, TAU = math.pi / 2, math.pi, math.tau
# (part, x, y, z, turn, size)
HOUSES = [("hive", -23, 15, 0, .32, 1), ("pyramid", 13.5, 33, 0, 0, 1), ("loop", 36, 30, 0, -.25, 1), ("cube", -7.5, 31, 0, .3, 1), ("tent-1", 29, 15.5, 0, -.1, 1), ("tent-2", 38.5, 13.5, 0, -.35, .86),
          ("count-house-24", -34.5, -14, 0, Q, 1), ("count-house-12", -34.5, 1.3, 0, Q, 1), ("count-house-16", -34.5, 13.7, 0, Q, 1), ("count-house-18", -34.5, 29, 0, Q, 1), ("count-house-16", 48, -16.9, 0, -Q, 1), ("count-house-20", 48, -4.5, 0, -Q, 1), ("count-house-28", 48, 12.25, 0, -Q, 1), ("count-house-24", 48, 31.9, 0, -Q, 1)]
THINGS = [(f"roof-house-{i + 1}", x, 6.6, .12, 0, 1) for i, x in enumerate((-6.6, 0, 7.0))] + [(f"roof-{i + 1}", x, 6.6, 3.47, 0, 1) for i, x in enumerate((-6.6, 0, 7.0))] + [(f"statue-{k}{i + 1}", x, 4.3, .12, 0, 1) for i, x in enumerate((23.5, 30, 36.5)) for k in ("", "stand-")]
THINGS += [("art-wall", 0, 14, 0, 0, 1), ("protractor", 15.4, 7.4, .12, 0, 1), ("compass", -17.8, -4.4, 0, .1, 1), ("ruler-bench", -10.6, 3.6, .12, Q, 1), ("ruler-bench", 19.4, 9.6, .12, 0, .9), ("kite-stall", 16.6, -4.0, 0, -.62, 1), ("sign-shapes", -15.2, 4.4, .12, .30, .74)]
C = {"red": "#e8533a", "yellow": "#f0b92e", "teal": "#1fa3ab", "purple": "#5b35a0", "cream": "#f1eadb", "pink": "#d2457c", "deep": "#14727c"}
COURT = [([(-14, -9), (-3, -9), (-8.5, 0)], "red"), ([(-3, -9), (4, -9), (.4, -3.2)], "yellow"), ([(4, -9), (15, -9), (9.5, .5)], "teal"), ([(-8.5, 0), (-3, -9), (.4, -3.2), (-1.5, 1.6)], "purple"), ([(.4, -3.2), (4, -9), (9.5, .5), (2, 1.6)], "cream"), ([(-15, 1.6), (-14, -9), (-8.5, 0), (-10, 1.6)], "deep"), ([(.4, -3.2), (2, 1.6), (-1.5, 1.6)], "teal"), ([(15, -9), (16, 1.6), (9.8, 1.6), (9.5, .5)], "pink"),
         ([(18.5, -8), (26, -8), (22, 0)], "teal"), ([(26, -8), (34, -8), (30, -1)], "red"), ([(34, -8), (41.5, -8), (38, 0)], "yellow"), ([(22, 0), (26, -8), (30, -1), (29, 1.4), (23, 1.4)], "cream"), ([(30, -1), (34, -8), (38, 0), (37, 1.4), (31, 1.4)], "purple")]
SPOTS = [(-6.6, -.6, "purple"), (0, -.6, "red"), (7.0, -.6, "teal"), (23.5, -2.4, "red"), (30, -2.4, "teal"), (36.5, -2.4, "purple")]      # a circle in the paint of the floor before every roof and every statue
def ground(b):
    b.box(concrete("#8f867c"), (6, -14, -.13), (120, 31.2, .2), skip="b"); r = random.Random(3); H_ = [concrete(c) for c in ("#cfc4b2", "#c5b9a6", "#d8cdbb", "#bdb1a0")]; a = .95      # the floor is laid with six-sided stones, and no gap is left
    for j in range(-19, 3):
        for i in range(-28, 32):
            x, y = i * a * 1.732 + (j % 2) * a * .866, j * a * 1.5
            if y < 1.0 and -40 < x < 52: b.slab(r.choice(H_), [(x + math.cos(Q / 3 + TAU * k / 6) * a * .97, y + math.sin(Q / 3 + TAU * k / 6) * a * .97) for k in range(6)], -.08, 0, group="flat")
    T = tiles("#e3d9c8", "#d2c6b2", .9, .9); b.box(T, (6, 31.6, .06), (120, 60, .12), skip="b"); b.box(concrete("#d8d0c2"), (6, 1.55, .07), (120, .24, .16))
    for P_, c in COURT: b.face(paint(C[c], .18), [(x, y, .006) for x, y in P_], P_, group="pic")
    L = plain("#f4f2ea", .6); b.pipe(L, [(math.cos(t) * 2.6 + .3, math.sin(t) * 2.6 - 5, .0) for t in [TAU * i / 60 for i in range(61)]], .03, n=5)
    for x, y, c in SPOTS:
        S.ring(b, L, (x, y), .92, 1.02, .0, .02, 48); b.face(paint(C[c], .1), [(x + math.cos(TAU * i / 40) * .92, y + math.sin(TAU * i / 40) * .92, .012) for i in range(40)], group="pic"); t = [(x + math.cos(Q + TAU * i / 3) * .5, y + math.sin(Q + TAU * i / 3) * .5, .03) for i in range(4)]; b.pipe(L, t, .035, n=5)
    for i in range(9): b.box(paint("#f1eadb", .2), (-20 + i * .9, -19, .008), (.45, 4.2, .01))      # lines that never meet
def build():
    b = Build("q"); ground(b); keep = P.blade; P.blade = lambda *a, **k: None; [P.made(h[0]) for h in HOUSES]; P.blade = keep; b.done(.02, 1); [P.place(*t) for t in HOUSES + THINGS]
    for x, y, z, n, a in ((9, 16, 15.5, "kite-1", .3), (18, 6, 12.0, "kite-2", -.4)): P.place(n, x, y, z, a)
    for i, (x, y, s) in enumerate(((-11.4, 11.6, .85), (12.0, 12.4, .85), (19.6, 14, .95), (42, 5.4, .9), (-28.5, 4, .85), (25, 23, 1.0), (0, 21, .9))): P.place(("tree-1", "tree-2")[i % 2], x, y, .12, i * 1.7, s)
    for x, y, a in ((-13.2, 2.1, 0), (17.6, 9.4, 0), (20.4, 2.1, 0), (40.4, 2.1, 0)): P.place("lamp", x, y, .12, a)
    S.go("tw", S.twist, 22, 92, 0, 0, 4, 9, 62, 1.75)
    for i, (x, y, w, H) in enumerate(((-30, 110, 18, 60), (52, 104, 20, 70), (-6, 124, 20, 78), (80, 84, 18, 50))): S.tower("tw", x, y, 0, w, 14, H, seed=i + 4).done(0)
SHOT = dict(drawing=dict(at=(9.4, -14.0, 2.0), to=(-.4, 9, 6.0), fov=70, size=(1920, 1080)), high=dict(at=(6, -46, 40), to=(6, 10, 0), fov=58, size=(1920, 1080)), left=dict(at=(12, -15.5, 2.0), to=(0, 10, 7.0), fov=76, size=(1920, 1080)), right=dict(at=(-9, -13, 1.9), to=(20, 12, 6.4), fov=70, size=(1920, 1080)), game=dict(at=(0, -14.4, 3.5), to=(0, 6.6, 3.0), fov=42, size=(1920, 1080)))
if __name__ == "__main__":
    q, spp, L = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split(","); K.reset(); K.FOG.update(density=.0012, start=60); W.T[0] = (0, 0, 0, 0); build(); os.makedirs("shots/paint", exist_ok=True)
    for v in L: s = SHOT[v]; K.size(*s["size"], q); K.camera(s["at"], s["to"], s["fov"]); W.light_(0, 34, off=218, s=5.2, clouds=.6, st=.18, warm="#ffe0b0"); K.shoot(f"shots/paint/geometry-{v}.png", spp); print(v)
