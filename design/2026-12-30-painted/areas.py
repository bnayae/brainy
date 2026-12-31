"""What stands in each painted area. Only data: paint.py builds the model from it, pack.py writes what the page needs, and the page reads the rest.
A spot is (x, y, z, turn, size) and the front of a part looks to -y. Everything the page reads (cards, lights, shots) is in its own axes: x, height, z = -y."""
import math, os, sys
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../packages/world/model"))
from neon_lines import glow as neon_glow
Q, PI = math.pi / 2, math.pi
DOOR = {"count-house-24": 0, "count-house-12": 1.45, "count-house-16": 1.45, "count-house-18": 0, "count-house-28": 1.69, "count-house-20": 1.45, "table-house": .70, "city-white": 0}      # how far the painted door is from the middle of its house
HOUSE_PICTURES = dict(left=(1344, 1344), right=(2720, 1920), far=(2720, 1600), things=(2720, 1920), props=(2048, 1400))
STREET = dict(
    title="Byebored: painted street", name="הרחוב של לוח הכפל",
    parts=[
        ("table-house", "table", [(0, 27, 0, 0, 1)]),
        ("count-house-24", "left", [(-15.5, -7.2, 0, Q, 1)]), ("count-house-12", "left", [(-15.5, 6.4, 0, Q, 1), (15.5, -25.8, 0, -Q, 1)]), ("count-house-18", "far", [(-15.5, 20.4, 0, Q, 1), (-6.4, -30, 0, PI, 1)]),
        ("count-house-28", "right", [(15.5, -9.0, 0, -Q, 1)]), ("count-house-20", "right", [(15.5, 5.4, 0, -Q, 1), (8.9, -30, 0, PI, 1)]), ("count-house-16", "far", [(15.5, 17.2, 0, -Q, 1), (-15.5, -22.6, 0, Q, 1)]),
        ("sign-times", "things", [(-9.6, 12.6, 0, .55, .72)]), ("fruit-stand-1", "things", [(9.4, -1.2, 0, -.62, 1)]), ("fruit-stand-2", "things", [(10.6, 6.2, 0, -.72, 1)]),
        ("lamp", "things", [(-9.2, -3.2, 0, 0, 1), (9.0, 8.6, 0, 0, 1), (-9.0, 18.6, 0, 0, 1), (9.0, 20.6, 0, 0, 1)]),
        ("bench", "things", [(-11.6, 4.8, 0, Q, 1)]), ("planter", "things", [(12.0, -7.4, 0, -Q, 1)]), ("bin", "things", [(11.6, -4.0, 0, 0, 1)]), ("bollard", "things", [(s * 9.4, y, 0, 0, 1) for s in (-1, 1) for y in (-12, -9, -6)]),
    ],
    pictures=dict(HOUSE_PICTURES, table=(1752, 1400), floor=(2048, 1400), sky=(2720, 1920), paving=(2048, 1024), numbers=(2048, 1024)),
    cards=[["tree1", -11.4, -1.6, 7.0], ["tree2", 11.6, -13.4, 8.2], ["tree1", 11.9, 9.4, 6.6], ["cafe", -12.6, 10.4, 2.75], ["cafe", -12.6, 13.2, 2.75], ["cafe", -7.4, 10.4, 2.75], ["bush", 12.0, 7.4, 1.15, .45]],
    numbers=[[0, -14.45, 5.6, -.9], [1, -14.45, 5.6, -11.4], [2, -14.45, 5.6, -28.2], [3, 14.45, 5.6, .6], [4, 14.45, 5.6, -10.4], [5, 14.45, 5.6, -22.3]],
    cables=[[[-15.3, 18.6, 1.5], [15.3, 19.2, -1.5], 1.5, 24], [[-15.3, 9.6, -13.5], [15.3, 10.6, -15.5], 1.7, 22], [[-15.3, 13.5, 11], [15.3, 14.2, 8], 1.8, 20]],
    lights=[[9.4, 2.4, 1.0], [10.6, 2.4, -6.2]],
    floor=dict(kind="table", tile=6.0, x=0, z=-3.2, w=15.8 * .78),
    room=[-15.42, 15.42, -27.4, 29.95], posts=[], blocks=[[x, -26.88, 0, .4, .45] for x in (-14.3, -12.8, -7.4, -2, 3.4, 8.8, 14.2)],      # the piers of the arcade
    mood=dict(mist=[.30, .31, .52], shade=[.86, .87, 1.05], dark=[.50, .48, .68], warm=[1.16, 1.0, .80], top=[.10, .15, .36], key=[.95, .9, 1.0], under=[.52, .5, .74], rim=[1.5, .85, .4], rimDir=[.55, .3, -.75]),
    start=[1.2, 7, 0],
    shots=dict(
        front=dict(at=[-1.2, 2.05, 15], to=[.4, 9.4, -10], fov=62, size=[1920, 1080]), her=dict(at=[-1.2, 2.05, 15], to=[.4, 9.4, -10], fov=62, size=[1920, 1080], her=[1.6, 9.4, 2.7]),
        close=dict(at=[-1.9, 1.35, 6.0], to=[1.7, 2.35, -8], fov=40, size=[1920, 1080], her=[-1.15, 2.7, .25]), phone=dict(at=[-.6, 2.3, 13.2], to=[.2, 5.2, -8], fov=50, size=[1560, 720], her=[0, 8.2, 3.05], phone=True),
        side=dict(at=[-6.2, 1.9, 10.5], to=[9.5, 4.4, -4], fov=52, size=[1920, 1080], her=[-1.6, 6.6, 1.2]), back=dict(at=[7.2, 2, -6.6], to=[-13, 5.2, 6], fov=54, size=[1920, 1080])))
# The fountain square. The canal runs along the left side and ends in a small harbour, the tram stands on the right.
quay = [(x, -20 + 8 * i, 0, t, 1) for x, t in ((-16.6, -Q), (-24.6, Q)) for i in range(1, 13)] + [(-20.6, -20.4, 0, PI, 1)]
PLAZA = dict(
    title="Byebored: painted square", name="כיכר המזרקה",
    parts=[
        ("count-house-24", "left", [(-27.5, -16.4, 0, Q, 1), (-26.9, -24.4, 0, PI, 1), (12.6, 48, 0, 0, 1)]), ("count-house-12", "left", [(-27.5, -1.1, 0, Q, 1), (21.5, 43.05, 0, -Q, 1), (-10.4, 48, 0, 0, 1)]),
        ("count-house-16", "far", [(-27.5, 11.3, 0, Q, 1), (21.5, 30.65, 0, -Q, 1), (-30.9, 48, 0, 0, 1)]), ("count-house-18", "far", [(-27.5, 26.6, 0, Q, 1), (12.4, -24.4, 0, PI, 1)]),
        ("count-house-20", "right", [(-27.5, 41.9, 0, Q, 1), (21.5, -17.55, 0, -Q, 1)]), ("count-house-28", "right", [(21.5, 13.9, 0, -Q, 1), (-7.25, -24.4, 0, PI, 1)]),
        ("city-white", "corner", [(21.5, -4.0, 0, -Q, 1)]), ("city-corner", "corner", [(-.6, 30, 0, 0, 1)]),
        ("fountain-ring", "fountain", [(0, 2, 0, 0, 1)]),
        ("signpost", "signs", [(-7.4, -8.6, 0, 0, 1)]), ("board-fractions", "signs", [(-7.4, -8.72, 4.35, -.10, 1)]), ("board-geometry", "signs", [(-7.4, -8.72, 3.55, .12, 1)]), ("board-times", "signs", [(-7.4, -8.72, 2.77, -.04, 1)]), ("board-division", "signs", [(-7.4, -8.72, 2.0, .16, 1)]),
        ("puzzle-board", "signs", [(9.4, -9.6, 0, -.45, 1)]), ("depth-gauge", "signs", [(-24.32, 5.6, -.8, Q, 1)]),
        ("tram", "ride", [(13.2, 16, 0, 0, 1)]), ("bridge-stone", "ride", [(-20.6, 9, 0, 0, 1), (-20.6, 52, 0, 0, 1)]), ("boat", "ride", [(-20.4, -5.0, -.72, Q, 1), (-22.6, 24, -.72, Q, 1)]), ("boat-blue", "ride", [(-21.4, 2.0, -.72, Q, 1)]), ("quay", "ride", quay),
        ("lamp", "things", [(-10.4, -3.0, 0, Q, 1), (9.6, 9.6, 0, -Q, 1), (-10.4, 14.0, 0, Q, 1), (9.6, -6.4, 0, -Q, 1)]), ("bench", "things", [(-11.4, 1.4, 0, Q, 1), (10.6, 2.4, 0, -Q, 1)]), ("bin", "things", [(-11.4, -6.6, 0, 0, 1)]),
    ],
    pictures=dict(HOUSE_PICTURES, corner=(2030, 1600), fountain=(1910, 1200), signs=(2200, 1500), ride=(2400, 1600), sky=(2700, 1920), ring=(1910, 1240), bricks=(1740, 1100), numbers=(2048, 768), tower=(1024, 512)), files=dict(sky="sky-sunset", numbers="numbers-square"),
    cards=[["tree1", -13.4, -6.6, 6.6], ["tree2", -13.4, 12.4, 7.0], ["tree2", 9.8, -21, 6.8], ["tree1", 17.6, -4.4, 6.2], ["tree1", -13.4, -21, 6.8], ["cafe", 17.2, 13.0, 2.75], ["cafe", 17.2, 9.9, 2.75], ["cafe", 17.2, 6.8, 2.75], ["bush", 19.6, 1.0, 1.0], ["bush", 19.6, -14.6, 1.0]],
    numbers=[[0, 20.45, 5.4, -20.6], [1, 20.45, 5.4, -3.6], [2, 20.45, 5.4, 11.2]],
    cables=[[[21.4, 7.4, 11.4], [-7.4, 5.0, 8.6], 1.0, 20], [[-27.4, 7.4, -4], [-7.4, 5.0, 8.6], 1.1, 16], [[-27.4, 9.4, -18], [21.4, 9.8, -16], 1.6, 30]],
    lights=[[0, 1.0, 5.2], [17.4, 2.6, 9.4]], towers=[[-52, -110, 18, 62], [40, -108, 20, 74], [66, -92, 18, 52], [18, -140, 22, 92], [-20, -118, 13, 58]],
    floor=dict(kind="square", x=0, z=-2, rails=[12.5, 13.9], tram=[11.45, 14.95, -44], canal=[-24.6, -16.6, -96, 20.4]),
    water=dict(pool=[0, .68, -2, 4.75], canal=[-24.6, -16.6, -96, 20.4, -.8], fall=[0, 7.75, -1.56, 1.6]),
    room=[-27.42, 21.42, -47.9, 24.3], solids=[[-.6, -30, 0, 7.0, 3.5, 0, 30], [-.6, -30, 0, 3.5, 7.0, 0, 30], [-.6, -30, 0, 5.5, 5.5, 0, 30], [-.6, -38, 0, 7.6, 8.2, 0, 30], [-20.6, -6.88, 0, 4.2, .24, 0, 2.4], [-20.6, -11.12, 0, 4.2, .24, 0, 2.4]], posts=[[0, -2, 5.2], [-.6, -30, 7.7], [-7.4, 8.6, .16]], blocks=[[-20.6, -29.44, 0, 4.32, 18.56], [-20.6, 6.815, 0, 4.32, 13.935], [-.6, -38, 0, 7.55, 8.1]],
    ways=dict(rounds=[[0, -2, [[7.0, .18], [6.4, .36], [5.8, .54]]]], arches=[[-24.8, -16.4, -11.0, -7.0, 1.25, .14, 18]]),
    mood=dict(mist=[.52, .36, .50], shade=[.96, .84, 1.02], dark=[.56, .48, .70], warm=[1.18, 1.0, .78], top=[.13, .20, .46], tall=84, leaf=[1.18, 1.22, .74], key=[1.0, .90, .96], under=[.60, .49, .72], rim=[1.7, .95, .5], rimDir=[-.6, .3, -.6],
              sun=dict(dir=[-.80, .16, .44], colour=[1.30, .97, .70], wall=-27.5, roofs=[[7.3, 25.5, 19.1], [-5.1, 7.3, 15.8], [-17.5, -5.1, 19.3], [-35.7, -17.5, 15.8], [-48, -35.7, 22.4]])),
    start=[2.2, 14.5, 0],
    shots=dict(
        front=dict(at=[-3.4, 2.1, 20.5], to=[1.2, 7.4, -8], fov=66, size=[1920, 1080]), her=dict(at=[-3.4, 2.1, 20.5], to=[1.2, 7.4, -8], fov=66, size=[1920, 1080], her=[2.6, 13.6, 2.8]),
        close=dict(at=[-5.2, 1.4, 14.6], to=[-.6, 2.5, -2], fov=44, size=[1920, 1080], her=[-4.1, 11.3, .35]), phone=dict(at=[-1.4, 2.3, 17.6], to=[.6, 5.0, -4], fov=50, size=[1560, 720], her=[.2, 12.6, 3.0], phone=True),
        side=dict(at=[-14.6, 2.0, 5.4], to=[8, 5.0, -10], fov=56, size=[1920, 1080], her=[-11.6, 2.2, 1.9]), back=dict(at=[8.4, 2.2, -12], to=[-14, 5.0, 8], fov=58, size=[1920, 1080]), signs=dict(at=[-6.4, 3.0, 13.6], to=[-6.6, 3.4, 8], fov=52, size=[1560, 720], phone=True), bridge=dict(at=[-16.0, 3.4, -5.4], to=[-22, 2.2, -10.4], fov=54, size=[1560, 720], her=[-20.0, -9.0, 1.1], phone=True), steps=dict(at=[-4.4, 1.9, 8.6], to=[-1.6, 1.9, 2], fov=50, size=[1560, 720], her=[-2.8, 3.4, 2.6], phone=True), canal=dict(at=[-20.6, 3.2, 4], to=[-20.2, 3.4, -30], fov=58, size=[1560, 720], phone=True)))
# The place of shapes, on a golden afternoon. The three houses, the stands of the statues and the circles before them are where the game of the roofs puts them, and its camera's way (x -14..15 and 17..43, z -6..25) is kept free.
C = dict(red=[.78, .42, .36], yellow=[.86, .69, .38], teal=[.36, .63, .68], purple=[.49, .37, .62], cream=[.88, .85, .79], pink=[.76, .43, .51], deep=[.24, .50, .56])
COURT = [([(-14, -9), (-3, -9), (-8.5, 0)], "red"), ([(-3, -9), (4, -9), (.4, -3.2)], "yellow"), ([(4, -9), (15, -9), (9.5, .5)], "teal"), ([(-8.5, 0), (-3, -9), (.4, -3.2), (-1.5, 1.6)], "purple"), ([(.4, -3.2), (4, -9), (9.5, .5), (2, 1.6)], "cream"), ([(-15, 1.6), (-14, -9), (-8.5, 0), (-10, 1.6)], "deep"), ([(.4, -3.2), (2, 1.6), (-1.5, 1.6)], "teal"), ([(15, -9), (16, 1.6), (9.8, 1.6), (9.5, .5)], "pink"),
         ([(18.5, -8), (26, -8), (22, 0)], "teal"), ([(26, -8), (34, -8), (30, -1)], "red"), ([(34, -8), (41.5, -8), (38, 0)], "yellow"), ([(22, 0), (26, -8), (30, -1), (29, 1.6), (23, 1.6)], "cream"), ([(30, -1), (34, -8), (38, 0), (37, 1.6), (31, 1.6)], "purple")]
SPOTS = [(-6.6, -.6, "purple"), (0, -.6, "red"), (7.0, -.6, "teal"), (23.5, -2.4, "red"), (30, -2.4, "teal"), (36.5, -2.4, "purple")]
R3, RX = .12, (-6.6, 0, 7.0)
GEOMETRY = dict(
    title="Byebored: painted shapes", name="אזור הגאומטריה",
    parts=[(f"roof-house-{i + 1}", "homes", [(x, 6.6, R3, 0, 1)]) for i, x in enumerate(RX)] + [(f"roof-{i + 1}", "homes", [(x, 6.6, 3.47, 0, 1)]) for i, x in enumerate(RX)] + [(f"statue-{k}{i + 1}", "homes", [(x, 4.3, R3, 0, 1)]) for i, x in enumerate((23.5, 30, 36.5)) for k in ("", "stand-")] + [
        ("hive", "tall", [(-23, 15, 0, .32, 1)]), ("pyramid", "tall", [(13.5, 33, 0, 0, 1)]), ("loop", "tall", [(36, 30, 0, -.25, 1)]), ("cube", "tall", [(-7.5, 31, 0, .3, 1)]), ("tent-1", "tents", [(29, 15.5, R3, -.1, 1)]), ("tent-2", "tents", [(38.5, 13.5, R3, -.35, 1)]),
        ("art-wall", "marks", [(0, 14, R3, 0, 1)] + [(-28 + 26 * i, -24.2, 0, PI, 1) for i in range(4)]), ("shape-wall", "marks", [(-15 + 26 * i, -24.2, 0, PI, 1) for i in range(3)]), ("protractor", "marks", [(15.4, 7.4, R3, 0, 1)]), ("sign-shapes", "marks", [(-15.2, 4.4, R3, .30, 1)]), ("compass", "marks", [(-17.8, -4.4, 0, .1, 1)]),
        ("kite-1", "marks", [(9, 16, 15.5, .3, 1)]), ("kite-2", "marks", [(18, 6, 12.0, -.4, 1)]), ("ruler-bench", "play", [(-10.6, 3.6, R3, Q, 1), (19.4, 9.6, R3, 0, 1)]), ("kite-stall", "play", [(16.6, -4.0, 0, -.62, 1)]),
        ("count-house-24", "left", [(-34.5, -14, 0, Q, 1), (48, 31.9, 0, -Q, 1)]), ("count-house-12", "left", [(-34.5, 1.3, 0, Q, 1)]), ("count-house-16", "far", [(-34.5, 13.7, 0, Q, 1), (48, -16.9, 0, -Q, 1)]), ("count-house-18", "far", [(-34.5, 29, 0, Q, 1)]), ("count-house-20", "right", [(48, -4.5, 0, -Q, 1)]), ("count-house-28", "right", [(48, 12.25, 0, -Q, 1)]),
        ("lamp", "things", [(-13.2, 2.1, R3, 0, 1), (17.6, 9.4, R3, 0, 1), (20.4, 2.1, R3, 0, 1), (40.4, 2.1, R3, 0, 1)])],
    pictures=dict(HOUSE_PICTURES, homes=(2048, 1400), tall=(2400, 1600), tents=(1800, 1200), marks=(2400, 1700), play=(1700, 1100), ground=(2048, 1400), sky=(2720, 1920), tower=(1024, 512)), files=dict(sky="sky-day"), tone=dict(left=1, right=1, far=1, things=.6, props=.6, tower=.7),
    cards=[["tree1", -11.4, -11.6, 6.0, R3], ["tree2", 12.0, -12.4, 6.0, R3], ["tree1", 19.6, -14, 6.6, R3], ["tree2", 42, -5.4, 6.2, R3], ["tree1", -28.5, -4, 6.0, R3], ["tree2", 25, -22, 7.0, R3], ["tree1", 0, -20.4, 6.4, R3], ["tree1", -22, 27.5, 6.4], ["tree2", 3, 27.8, 7.0], ["tree1", 30, 27.4, 6.2]],
    numbers=[], cables=[], lights=[], towers=[[-30, -110, 18, 60], [52, -104, 20, 70], [-6, -124, 20, 78], [80, -84, 18, 50], [22, -92, 14, 62, 1.5], [-40, 96, 18, 50], [-8, 110, 20, 66], [24, 100, 16, 46], [58, 104, 22, 74]],
    floor=dict(kind="shapes", dry=True, size=[10.4, 7.8], edge=-1.43, rise=R3, hex=.95, stones=[[i * 1.6454 + (j % 2) * .8227, j * 1.425] for j, L in ((-2, (-1, -2)), (-1, (-1, -2, -3)), (0, (-1, -2)), (1, (-1, -2, -3)), (2, (-1, -2))) for i in L], slabs=dict(at=[.9, .9], count=[4, 3]), paint=dict(at=[.5, -3.6]),
               court=[-1.7, 9.1], fields=[[[[x, -y] for x, y in P_], C[c]] for P_, c in COURT], rings=[[.3, 5, 2.6, None]] + [[x, -y, .97, C[c]] for x, y, c in SPOTS], marks=[[x, -y, .5] for x, y, _ in SPOTS]),
    room=[-34.42, 47.92, -22.2, 23.9], posts=[[-23, -15, 9.9]], blocks=[], ways=dict(raised=[[-400, 400, -400, -1.43, R3]]),
    mood=dict(day=True, leaf=[1.75, 1.42, .50], mist=[.80, .85, .92], shade=[1.0, 1.0, 1.02], dark=[.84, .82, .92], warm=[1.0, 1.0, 1.0], top=[.22, .48, .84], key=[1.05, 1.0, .92], under=[.66, .62, .80], rim=[1.3, 1.1, .8], rimDir=[.6, .4, -.6], sun=dict(cast=True, dir=[-.46, .74, .60], middle=[6, 0, -6], wide=58, colour=[1.10, 1.03, .92], shade=[.76, .75, .92])),
    start=[1.2, 12, 0],
    shots=dict(front=dict(at=[9.4, 2.0, 14], to=[-.4, 6.0, -9], fov=70, size=[1920, 1080]), her=dict(at=[9.4, 2.0, 14], to=[-.4, 6.0, -9], fov=70, size=[1920, 1080], her=[5.6, 7.6, 2.8]), high=dict(at=[6, 40, 46], to=[6, 0, -10], fov=58, size=[1920, 1080]),
               phone=dict(at=[4, 2.3, 13], to=[1, 4.6, -8], fov=56, size=[1560, 720], her=[2.6, 8.4, 3.0], phone=True), game=dict(at=[0, 3.5, 14.4], to=[0, 3.0, -6.6], fov=42, size=[1920, 1080], her=[-1.5, 6, 3.1])))
DOOR.update({"roof-house-1": (-1.0, .72), "roof-house-2": (0, .72), "roof-house-3": (0, .72), "tent-1": (0, 3.95), "tent-2": (0, 3.95), "hive": (0, 10.0), "pyramid": (0, 10.9)})
# what a player and the camera run into, for the parts whose outline is not a box: in the part's own axes (x, height, z to the front). boxes [x, z, half width, half depth], posts [x, z, r], solids [x, z, half width, half depth, from, to]
ARC = [(math.cos(PI * (i + .5) / 14) * 3.83, math.sin(PI * (i + .5) / 14) * 3.83) for i in range(14)]
SHAPES = {**{f"roof-house-{i + 1}": dict(boxes=[[0, -2.05, w / 2, 2.2]], solids=[[0, -2.05, w / 2, 2.2, 0, 3.3], [0, -2.0, w / 2 + .3, 2.5, 3.3, h]]) for i, (w, h) in enumerate(((4.0, 6.7), (3.6, 6.7), (6.4, 5.4)))}, **{f"roof-{i}": {} for i in (1, 2, 3)}, **{f"kite-{i}": {} for i in (1, 2)}, **{f"statue-stand-{i}": dict(boxes=[[0, 0, 1.7, .85]], solids=[[0, 0, 1.3, .8, 0, .9]]) for i in (1, 2, 3)}, **{f"statue-{i}": dict(solids=[[0, 0, 1.7, .26, .9, 3.75]]) for i in (1, 2, 3)}, "kite-stall": dict(boxes=[[0, 0, 2.2, .75]], solids=[[0, 0, 2.1, .5, 0, 1.2], [0, -.1, 1.9, .06, 1.2, 2.7], [0, -.1, 2.35, .9, 2.75, 3.55]]), "loop": {}, "cube": {}, "pyramid": {}, "sign-shapes": dict(posts=[[(7.2 - i * 2.06) * .74, -.07, .08] for i in range(8)], solids=[[(7.2 - i * 2.06) * .74, 0, .78, .22, 1.25, 3.55] for i in range(8)]),
          "hive": dict(solids=[[0, 0, a, b, 0, 27] for a, b in ((9.3, 3.8), (3.8, 9.3), (7.1, 7.1), (8.6, 5.2), (5.2, 8.6))]), **{f"tent-{i}": dict(posts=[[0, 0, 4.05]], solids=[[0, 0, *(q, q / 2)[::e], k * 1.4, k * 1.4 + 1.4] for k in range(6) for q in [min(3.65, 4.5 * (1 - k * 1.4 / 8.4))] for e in (1, -1)]) for i in (1, 2)},
          "protractor": dict(boxes=[[s * 3.83, 0, .75, .55] for s in (-1, 1)], solids=[[x, 0, .72, .3, max(0, h - .75), h + .75] for x, h in ARC]), "compass": dict(posts=[[.02, 0, .12], [2.5, 0, .16]], solids=[[1.0 + s * (1.45 - k * .27) if s > 0 else 1.0 - (1.0 - k * .19), 0, .28, .2, k * 1.05, k * 1.05 + 1.05] for k in range(6) for s in (-1, 1)])}
# The place of fractions. What stands where is written once, here: layout.py draws the layout from these numbers and the page reads the same..
CH = {"canal-house-1": ("shore", 7.2), "canal-house-2": ("shore", 6.4), "canal-house-3": ("shore-low", 9.4), "canal-house-4": ("shore-low", 8.2)}
def shore(names, at, start, turn, gap=.25):
    """Houses side by side along a line. at: where their fronts stand; start: where the first one begins."""
    out, q = [], start
    for n in names: n = f"canal-house-{n}"; w = CH[n][1] + gap; m = q + w / 2; out.append((n, *((at, m) if abs(abs(turn) - Q) < .1 else (m, at)), 0, turn, 1)); q += w
    return out
SHORES = shore("314213", -27, -21, Q) + shore("231432", 27, -21, -Q) + shore("41", 30.5, -24.6, 0) + shore("13", 30.5, 8.0, 0) + shore("32", -23, -21.4, PI) + shore("14", -23, 5.4, PI)
CANAL, WATER = (-4.0, 4.0, -21.0), -.9                                          # its two banks, where it begins, and how low the water lies
HALVES = (-15.0, 9.0, .10); HOOK = (17.6, 13.0, 9.6, -.32); CRANE = (24.9, 20.1, 0, math.atan2(20.1 - HOOK[1] - 3.42, 24.9 - HOOK[0] - 1.13)); PIE = (14.2, -1.6)
BANK = [("half-house", "broken", [(*HALVES[:2], 0, HALVES[2] + t, 1) for t in (0, PI)]), ("loose-bricks", "walls", [(*HALVES[:2], 0, HALVES[2], 1)]), ("three-quarters", "quarters", [(14.6, 12.0, 0, -.10, 1)]), ("last-quarter", "quarters", [(*HOOK, 1)]), ("crane-yellow", "slices", [(*CRANE, 1)]), ("tower-slices", "slices", [(0, 30.5, 0, 0, 1)]),
        ("bridge-quarters", "bank", [(0, -5.0, 0, 0, 1)]), ("bridge-thirds", "bank", [(0, 17.5, 0, 0, 1)]), ("deck-quarters", "stones", [(0, -5.0, 0, 0, 1)]), ("deck-thirds", "stones", [(0, 17.5, 0, 0, 1)]), ("pie-square", "stones", [(*PIE, 0, 0, 1)]), ("pie-stall", "bank", [(-8.6, .4, 0, .16, 1)]), ("fill-tubes", "bank", [(7.6, 7.4, 0, -.12, 1)]), ("fraction-wall", "walls", [(23.6, -7.0, 0, -Q, 1), (-23.4, 21.0, 0, Q, 1)]), ("sign-broken", "walls", [(-18.6, .8, 0, .34, .86)]),
        ("boat", "bank", [(-.9, -12.6, WATER + .08, Q + .06, 1), (1.1, 5.6, WATER + .08, Q - .05, 1)]), ("bench", "things", [(-7.0, -11.0, 0, Q, 1), (7.0, 1.6, 0, -Q, 1)]), ("lamp", "things", [(-12.6, -12.4, 0, Q, 1), (5.4, 13.4, 0, -Q, 1), (-5.4, 13.4, 0, Q, 1), (22.4, -11.4, 0, -Q, 1)])]
BLOOM = [(-23.4, -5.0, .82), (12.4, -12.6, .85), (-8.4, 20.6, .95), (23.0, 5.6, .85), (8.4, 24.4, .9), (-23.0, -13.4, .9), (-23.4, 9.0, .8), (22.4, -17.0, .85)]
CUT = dict(cell=2.4, share=.17, seed=(12, 16), colours=("#c9472b", "#e8a12c", "#1f8f96", "#5b3fb0", "#c43f74"))
hexed = lambda c: [round(int(c[i:i + 2], 16) / 255, 3) for i in (1, 3, 5)]
FRACTIONS = dict(
    title="Byebored: painted fractions", name="אזור השברים",
    parts=[(n, CH[n][0], [q[1:] for q in SHORES if q[0] == n]) for n in CH] + BANK + [("quay", "walls", [(s * 4.0, -17 + 8 * i, 0, -s * Q, 1) for s in (1, -1) for i in range(12)] + [(0, CANAL[2], 0, PI, 1)])],
    pictures={"shore": (2400, 1600), "shore-low": (2400, 1600), "broken": (2400, 1600), "quarters": (2048, 1200), "slices": (2048, 1400), "bank": (2400, 1700), "walls": (2048, 1300), "stones": (2048, 1400), "things": (2048, 1200), "props": (2048, 1200), "sky": (2720, 1920), "tower": (1024, 512)}, files=dict(sky="sky-morning", props="bloom"), boxes=dict(tree1=[.0552, .0417, .4484, .6611, 1.1286], tree2=[.512, .0417, .9193, .6769, 1.1399]), tone=dict(things=.6, tower=.7),
    cards=[[f"tree{i % 2 + 1}", x, -y, round(7.6 * s, 2)] for i, (x, y, s) in enumerate(BLOOM)], numbers=[], cables=[], lights=[], towers=[[-34, -110, 18, 52], [46, -104, 20, 64], [-14, -134, 18, 72], [24, -128, 20, 56], [70, -84, 18, 46], [-40, 96, 18, 50], [-8, 110, 20, 60], [30, 100, 16, 46]],
    floor=dict(kind="cut", dry=True, still=True, edge=-999, rise=0, size=[24.0, 18.0], warm=dict(at=[3.6, -2.4], count=[6, 6]), pale=[3.6, -7.8], canal=[-4, 4, -96, 21], seed=CUT["seed"], share=CUT["share"], colours=[hexed(c) for c in CUT["colours"]]),
    water=dict(canal=[-4, 4, -96, 21, WATER], slices=[[PIE[0], .14, -PIE[1], 5.5, PI / 4, 3 * PI / 4]], jets=[[round(PIE[0] + math.cos(a) * r, 2), .14, round(-PIE[1] - math.sin(a) * r, 2), h, a] for a, r, h in ((.98, 3.9, 1.5), (1.32, 2.5, 1.1), (1.75, 4.2, 1.8), (2.05, 2.9, 1.2), (2.55, 4.0, 1.6), (2.85, 2.4, 1.0))]),
    room=[-26.92, 26.92, -30.42, 22.92], posts=[], blocks=[[0, (a + b) / 2, 0, 4.35, (b - a) / 2] for a, b in ((6.8, 21.35), (-15.7, 3.2), (-31, -19.3))],
    ways=dict(rounds=[[PIE[0], -PIE[1], [[6.35, .30], [5.55, .20]]]], arches=[[-4.8, 4.8, z - 1.8, z + 1.8, 1.15, .12, 48] for z in (5.0, -17.5)]),
    mood=dict(day=True, mist=[.93, .84, .80], shade=[1.0, 1.0, 1.02], dark=[.78, .73, .84], warm=[1.0, 1.0, 1.0], top=[.34, .58, .86], key=[1.06, 1.0, .94], under=[.70, .64, .78], rim=[1.3, 1.05, .8], rimDir=[-.6, .4, -.6], sun=dict(cast=True, dir=[.62, .50, .60], middle=[0, 0, -5], wide=62, colour=[1.22, 1.08, .88], shade=[.70, .66, .84])),
    start=[7.4, 13.4, 0],
    shots=dict(front=dict(at=[6.6, 2.2, 18.6], to=[.4, 6.4, -8], fov=68, size=[1920, 1080]), her=dict(at=[6.6, 2.2, 18.6], to=[.4, 6.4, -8], fov=68, size=[1920, 1080], her=[7.6, 11.4, 2.7]), high=dict(at=[4, 44, 52], to=[0, 0, -6], fov=54, size=[1920, 1080]),
               phone=dict(at=[7.2, 2.4, 17.4], to=[1.6, 4.4, -6], fov=54, size=[1560, 720], her=[6.6, 11.6, 2.8], phone=True)))
WILD = dict(palm=[0.0417, 0.4907, 0.2552, 0.95, 0.8264], fir=[0.2906, 0.4787, 0.4698, 0.9639, 0.6566], tree1=[0.5521, 0.4926, 0.7667, 0.9694, 0.8001], tree2=[0.7781, 0.4926, 0.9885, 0.9315, 0.8522], banana1=[0.0281, 0.0139, 0.2521, 0.4148, 0.9933], banana2=[0.274, 0.0139, 0.5036, 0.4148, 1.0182], fern1=[0.535, 0.013, 0.7645, 0.205, 2.125], fern2=[0.7655, 0.013, 0.998, 0.205, 2.1528])      # where each plant stands in the painting of the wild plants
DOOR.update({f"canal-house-{i}": 0 for i in (1, 2, 3, 4)}); DOOR.update({"three-quarters": [(-3.65, 0), (3.65, 0)], "tower-slices": [(-5.65, 0), (5.65, 0)]})
SHAPES.update({"half-house": dict(boxes=[[4.15, 0, 2.8, 4.2]], solids=[[4.1, 0, 2.8, 4.2, 0, 7], [4.7, 0, 3.0, 4.6, 7, 14.4]]), "loose-bricks": {}, "three-quarters": dict(boxes=[[0, -3.6, 5.3, 3.8]], solids=[[-2.6, -3.6, 2.7, 3.9, 0, 10.5], [2.6, -3.6, 2.7, 3.9, 0, 5.8]]), "last-quarter": dict(solids=[[0, -3.6, 2.7, 3.9, -.2, 5.4], [0, -3.6, 1.2, 1.8, 5.4, 8.6]]),
               "crane-yellow": dict(boxes=[[0, 0, 1.4, 1.4]], solids=[[0, 0, .8, .8, 0, 21]]), "tower-slices": {}, "pie-square": {}, "deck-quarters": {}, "deck-thirds": {}, "boat": {}, **{f"bridge-{k}": dict(posts=[[x, z, .5] for x in (-4.45, 4.45) for z in (-2.05, 2.05)], boxes=[[0, z, 4.8, .13] for z in (-1.8, 1.8)], solids=[[-3.0 + 1.2 * i, z, .6, .1, 0, 3.3 + 1.15 * math.sin(PI * (i + 1.5) / 8) ** .8] for i in range(6) for z in (-1.8, 1.8)] + [[x, z, .52, .12, .3, 1.5] for x in (-4.38, 4.38) for z in (-1.8, 1.8)]) for k in ("quarters", "thirds")}, "pie-stall": dict(boxes=[[0, 0, 2.55, .95]], solids=[[0, 0, 2.4, .8, 0, 1.6], [0, .15, 2.65, 1.15, 2.5, 3.5]]), "fill-tubes": dict(boxes=[[0, 0, 2.35, .8]], solids=[[0, 0, 2.3, .75, 0, 4.3]]),
               "fraction-wall": dict(boxes=[[0, -.1, 5.9, .5]], solids=[[0, 0, 5.8, .4, 0, 4.1]]), "sign-broken": dict(posts=[[x * .86, 0, .32] for x in (-3.0, 3.1)], solids=[[0, 0, 3.6, .3, 2.0, 5.5]])})
# The harbour of equal shares. Three canals come down from the dam, and between them two piers. The stores stand all round
WH = {"warehouse-1": ("stores", 12), "warehouse-2": ("stores", 10), "warehouse-3": ("stores-tall", 14)}
def stores(names, at, start, turn, gap=.3):
    out, q = [], start
    for n in names: n = f"warehouse-{n}"; w = WH[n][1] + gap; m = q + w / 2; out.append((n, *((at, m) if abs(abs(turn) - Q) < .1 else (m, at)), 0, turn, 1)); q += w
    return out
STORES = stores("3213", -28, -25.2, Q) + stores("1323", 28, -25.2, -Q) + stores("21322", -25.2, -28.8, PI) + stores("2", 26.6, -30.4, 0) + stores("2", 26.6, 20.1, 0)
FALLS, SEA = (-13, 0, 13), -.9; BARGES = [(-13.3, .6, SEA + .12, Q + .05), (.4, -6.2, SEA + .12, Q - .04), (12.6, -3.2, SEA + .12, Q + .02)]
HOOK = {"warehouse-1": 10.9, "warehouse-2": 7.4, "warehouse-3": 14.4}; LOADS = [(x - 1.8 * -math.sin(t), y - 1.8 * math.cos(t), HOOK[n], t, 1) for i, (n, x, y, _, t, _) in enumerate(STORES) if i % 4 != 3]
def on(boat, x, y, z): bx, by, bz, t = boat; return (bx + x * math.cos(t) - y * math.sin(t), by + x * math.sin(t) + y * math.cos(t), bz + z)
HARBOUR_PARTS = [("falls-wall", "dam", [(0, 26, 0, 0, 1)]), ("sign-crates", "stores-tall", [(-13, 11.4, 0, 0, 1)]), ("bridge-iron", "dock", [(x, 7.0, 0, 0, 1) for x in FALLS]), ("deck-iron", "setts", [(x, 7.0, 0, 0, 1) for x in FALLS]), ("barge", "dock", [(*q, 1) for q in BARGES]),
    ("barrel", "dock", [(*on(q, x, y, .585), i + x, 1) for i, q in enumerate(BARGES) for x in (-.75, .55) for y in (-.52, .52)] + [(7.4, -9.6, 0, 0, 1)]), ("hand-cart", "dock", [(-8.3, -7.6 + 2.8 * i, 0, Q + .05 * (i - 2), 1) for i in range(5)]), ("slate-17-5", "dock", [(-5.0, -10.0, 0, .30, 1)]), ("crate", "dock", [(-8.6, -10.2, 0, .3, 1), (-7.4, -10.4, 0, -.2, 1)] + [(*q[:4], 1.4) for q in LOADS]), ("marble-stall", "dock", [(20.6, -1.6, 0, -.9, 1)]),
    ("lamp", "things", [(-4.4, 12.6, 0, Q, 1), (8.8, 13.6, 0, -Q, 1), (-18.6, 13.4, 0, Q, 1), (21.4, -11.6, 0, -Q, 1)]), ("bench", "things", [(5.2, 14.6, 0, Q, 1), (-8.0, 18.0, 0, -Q, 1)]), ("bollard", "things", [(x + s * 2.4, -11.9, 0, 0, 1) for x in FALLS for s in (-1, 1)])]
HARBOUR = dict(
    title="Byebored: painted harbour", name="נמל החילוק",
    parts=[(n, WH[n][0], [q[1:] for q in STORES if q[0] == n]) for n in WH] + HARBOUR_PARTS + [("quay", "stores-tall", [(x + s * 3.5, -7 + 8 * i, 0, -s * Q, 1) for x in FALLS for s in (1, -1) for i in range(5)] + [(x, -11, 0, PI, 1) for x in FALLS])],
    pictures={"stores": (2400, 1600), "stores-tall": (2400, 1600), "dam": (2400, 1500), "dock": (2400, 1600), "setts": (1910, 1240), "things": (2048, 1200), "props": (2048, 1200), "sky": (2720, 1920), "tower": (1024, 512)}, files=dict(sky="sky-storm"), tone=dict(things=.5, tower=.5),
    cards=[["tree1", -24.6, 13.0, 6.4], ["tree2", 23.4, 13.4, 6.8], ["tree1", 23.6, -13.4, 6.4], ["tree2", -23.4, -14.6, 6.6]], numbers=[], cables=[], lights=[], towers=[[-38, -104, 18, 58], [40, -100, 20, 70], [2, -128, 20, 66], [74, -84, 18, 46], [-30, 104, 18, 50], [16, 112, 20, 64], [52, 100, 16, 46]],
    floor=dict(kind="dock", size=[13.0, 9.75], stones=dict(at=[-5.2, -4.55], rows=9, count=7, odd=0), canals=[[x - 3.5, x + 3.5] for x in FALLS], ends=[-30, 11], tracks=FALLS, split=[21.0, 14.0], stop=11.4),
    water=dict(canals=[[x - 3.5, x + 3.5, -30, 11, SEA] for x in FALLS], falls=[[x, 11.05, -24.65, 2.5, SEA] for x in FALLS]),
    room=[-27.92, 27.92, -24.4, 25.12], posts=[], blocks=[[x, (a + b) / 2, 0, 3.85, (b - a) / 2] for x in FALLS for a, b in ((-5.5, 11.35), (-27, -8.5))],
    ways=dict(arches=[[x - 4.3, x + 4.3, -8.5, -5.5, .75, .12, 18] for x in FALLS]),
    mood=dict(day=True, mist=[.70, .78, .80], shade=[.84, .86, .92], dark=[.45, .47, .58], warm=[1.08, 1.0, .88], top=[.30, .38, .50], key=[.98, 1.0, 1.02], under=[.60, .62, .74], rim=[1.4, 1.2, .85], rimDir=[-.6, .35, -.6], sun=dict(dir=[-.80, .40, .44], colour=[1.20, 1.08, .86], wall=-28.0, roofs=[[14.6, 25.2, 19.6], [4.3, 14.6, 13.0], [-8, 4.3, 19.0], [-26, -8, 22.6]])),
    start=[4.8, 19.6, 0],
    shots=dict(front=dict(at=[4.6, 2.7, 17.0], to=[2.6, 6.2, -8], fov=70, size=[1920, 1080]), her=dict(at=[4.6, 2.7, 17.0], to=[2.6, 6.2, -8], fov=70, size=[1920, 1080], her=[5.9, 9.6, 2.6]), high=dict(at=[2, 40, 52], to=[0, 0, -6], fov=54, size=[1920, 1080]),
               phone=dict(at=[5.0, 2.4, 22.6], to=[.4, 4.6, -6], fov=54, size=[1560, 720], her=[4.6, 16.6, 2.9], phone=True)))
DOOR.update({f"warehouse-{i}": 0 for i in (1, 2, 3)})
SHAPES.update({"falls-wall": dict(solids=[[x, .5, 1.1, .9, 0, 15.2] for x in (-19, -6.5, 6.5, 19)]), "bridge-iron": dict(boxes=[[0, z, 4.3, .12] for z in (-1.5, 1.5)], solids=[[-2.9 + 1.45 * i, z, .75, .1, 0, 3.2 + .75 * math.sin(PI * (i + 1) / 6) ** .8] for i in range(5) for z in (-1.5, 1.5)]), "deck-iron": {}, "barge": {}, "barrel": dict(posts=[[0, 0, .46]]), "crate": dict(boxes=[[0, 0, .42, .42]], solids=[[0, 0, .4, .4, 0, .8]]),
               "hand-cart": dict(boxes=[[-.2, 0, 1.25, .62]], solids=[[-.2, 0, 1.2, .55, 0, 2.15]]), "slate-17-5": dict(boxes=[[0, -.1, .95, .4]], solids=[[0, 0, .95, .3, 0, 1.95]]), "marble-stall": dict(boxes=[[0, 0, 2.55, .9]], solids=[[0, 0, 2.4, .75, 0, 1.8], [0, .12, 2.65, 1.1, 2.5, 3.5]]), "sign-crates": dict(boxes=[[x, 0, .6, .75] for x in (-4.7, 4.7)], solids=[[x, 0, .4, .5, 0, 5.8] for x in (-4.7, 4.7)] + [[0, 0, 5.5, .8, 3.2, 6.3]])})
# The living garden, at night. The path is the vein of a leaf: one stem, and pairs of branches that each lead to something. The things that live here are its lamps
GH = {"garden-house-1": 12.4, "garden-house-2": 15.4}
def row(names, at, start, turn):
    out, q = [], start
    for k in names: n = f"garden-house-{k}"; m = q + GH[n] / 2; out.append((n, *((at, m) if abs(abs(turn) - Q) < .1 else (m, at)), 0, turn, 1)); q += GH[n]
    return out
HOMES = row("2121", -28, -27, Q) + row("1212", 28, -27, -Q) + row("212", -28.8, -21.6, PI) + row("121", 29.4, -20.1, 0)
VEIN = [[0, 22, 0, -14.2, 1.7]] + [[0, z, x, z - d, 1.05] for z, d in ((15.5, 3.5), (6.5, 4.5), (-3.5, 5)) for x in (-15, 15)]      # x, z to x, z, and how wide
MUSH = [("mushroom-1", -21.0, 3.2, 0, 0, 1), ("mushroom-1", 18.6, 14.2, 0, 2, 1), ("mushroom-2", 8.6, 13.6, 0, 1, 1), ("mushroom-2", -10.6, 15.2, 0, 4, 1), ("mushroom-3", 7.2, 21.4, 0, 3, 1), ("mushroom-3", -4.6, 9.4, 0, 5, 1), ("mushroom-2", 21.4, -10.4, 0, .6, 1), ("mushroom-3", -20.4, -14.6, 0, 2.2, 1)]
POOLS = [[-7.6, -13.0, 3.0], [14.6, 6.4, 2.6]]                                      # x, y, how wide
BIOLOGY = dict(
    title="Byebored: painted garden", name="הגן החי",
    parts=[(n, "garden", [q[1:] for q in HOMES if q[0] == n]) for n in GH] + [(f"mushroom-{i}", "caps", [q[1:] for q in MUSH if q[0] == f"mushroom-{i}"]) for i in (1, 2, 3)] + [("dna-tower", "helix", [(0, 19.4, 0, 0, 1)]), ("sign-grown", "cells", [(8.0, .6, 0, -.34, 1)]), ("round-cell", "cells", [(18.6, -2.4, 0, -.55, 1)]), ("leaf-cell", "cells", [(-17.4, 10.0, 0, .55, 1)]), ("microscope", "cells", [(10.6, -9.0, 0, -.55, 1)]), ("whale-ribs", "bones", [(-9.2, -1.2, 0, .12, 1)]), ("leaf-roof", "bones", [(17.6, -17.0, 0, -.7, 1), (-15.6, -19.4, 0, .5, 1), (-19.6, -4.4, 0, 1.2, .9)]), ("life-circle", "bones", [(0, .6, 0, 0, 1)]), ("bench", "things", [(17.2, -16.0, 0, -.7, 1), (-15.2, -18.6, 0, .5, 1)])],
    pictures={"helix": (2400, 1500), "cells": (2400, 1600), "bones": (2400, 1500), "caps": (2400, 1500), "garden": (2400, 1500), "turf": (1910, 1240), "things": (2048, 1024), "props": (2048, 1200), "sky": (2720, 1920), "tower": (1024, 512)}, files=dict(sky="sky-night", props="wild"), boxes=WILD, shine=dict(cells=[(.685, .055, .92, .14, (.80, 1.0, .50), .50)]),
    cards=[["tree1", -22.4, -23.0, 7.4], ["tree2", 23.0, -21.6, 7.8], ["tree1", 23.4, 3.6, 6.8], ["tree2", -23.8, 13.4, 7.2], ["tree1", 9.8, -25.0, 6.8], ["tree2", -11.6, -25.2, 7.0], ["tree1", 23.6, 22.0, 7.0], ["tree2", -23.0, 21.4, 7.2]] + [[f"fern{i % 2 + 1}", x, z, round(h * 1.2, 2)] for i, (x, z, h) in enumerate(((-5.0, -9.6, 1.2), (4.6, -13.0, 1.3), (-21.6, 9.4, 1.4), (21.4, 6.0, 1.2), (8.0, 19.8, 1.1), (-7.6, 19.0, 1.2), (3.6, 9.2, .9), (13.6, -17.0, 1.4), (-14.6, -15.4, 1.3), (19.6, -5.0, 1.2)))] + [["banana1", -23.6, -8.6, 5.2], ["banana2", 24.0, -9.6, 5.6], ["banana2", -8.6, 24.4, 5.0], ["banana1", 13.6, 24.8, 5.4], ["banana1", 24.2, 13.0, 4.6]], numbers=[], cables=[], lights=[],
    towers=[[-38, -104, 18, 58], [40, -100, 20, 70], [12, -128, 20, 66], [74, -84, 18, 46], [-30, 104, 18, 50], [16, 112, 20, 64], [52, 100, 16, 46]],
    glows=[[x, z_, -y, *c, r] for n, x, y, *_ in MUSH for z_, c, r in ((dict(zip(("mushroom-1", "mushroom-2", "mushroom-3"), (7.9, 5.6, 3.9)))[n], (.62, .42, .20), 5.4),)] + [[0, 19.7, -19.4, .16, .44, .38, 9.0], [18.6, 2.9, 2.4, .40, .16, .44, 4.6], [-17.4, 2.9, -12.4, .16, .36, .20, 5.0], [10.6, .8, 9.0, .5, .42, .24, 1.6]],
    flies=dict(count=90, area=[-22, 22, -22, 20], high=[.4, 3.4], colour=[.62, .95, .42]),
    floor=dict(kind="vein", size=[14.4, 8.1], veins=VEIN, court=[0, -.6, 5.4], pools=[[x, -y, r] for x, y, r in POOLS]),
    water=dict(canals=[], slices=[[x, .03, -y, r, 0, 2 * PI] for x, y, r in POOLS]),
    room=[-27.92, 27.92, -29.32, 28.72], posts=[[x, -y, r + .1] for x, y, r in POOLS], blocks=[],
    mood=dict(mist=[.10, .17, .30], shade=[.84, .92, 1.0], dark=[.60, .62, .82], warm=[1.12, 1.02, .86], top=[.03, .06, .17], key=[.72, .84, 1.06], under=[.40, .42, .70], rim=[.55, 1.1, .95], rimDir=[.5, .35, -.7], night=[.50, .60, .82], white=[1.75, 1.66, 1.36]),
    start=[2.2, 19.4, 0],
    shots=dict(front=dict(at=[3.4, 2.5, 21.0], to=[-.4, 7.2, -8], fov=68, size=[1920, 1080]), her=dict(at=[3.4, 2.5, 21.0], to=[-.4, 7.2, -8], fov=68, size=[1920, 1080], her=[2.2, 14.4, 2.7]), high=dict(at=[2, 40, 50], to=[0, 0, -6], fov=54, size=[1920, 1080]),
               phone=dict(at=[2.4, 2.4, 20.6], to=[.4, 5.0, -6], fov=54, size=[1560, 720], her=[1.6, 14.6, 2.9], phone=True)))
DOOR.update({"garden-house-1": 0, "garden-house-2": 0, "dna-tower": (0, 5.1), "round-cell": (0, 3.8), "leaf-cell": (-.1, .35)})
SHAPES.update({"dna-tower": dict(posts=[[0, 0, 5.05]], solids=[[0, 0, 3.6, 3.6, 0, 17], [0, 4.0, 1.0, 1.1, 0, 3.1], [0, 0, 4.9, 4.9, 17, 25]]), "round-cell": dict(posts=[[0, 0, 3.95]], solids=[[0, 0, 2.9, 2.9, 0, 6.2]]), "leaf-cell": dict(boxes=[[0, -2.8, 3.9, 3.0]], solids=[[0, -3.0, 3.5, 2.5, 0, 5.1]]), "sign-grown": dict(boxes=[[0, -.1, 5.6, .3]], solids=[[0, -.05, 5.5, .3, 0, 4.2]]), "microscope": dict(boxes=[[0, -.5, 1.4, 1.8]], posts=[[2.7, -.6, .2]], solids=[[0, -.9, .8, 1.5, 0, 6.7], [2.7, -.6, 1.45, .2, 1.4, 4.4]]), "life-circle": {}, "leaf-roof": dict(posts=[[0, 4.05, .2], [0, -.7, .2]], solids=[[0, 0, 2.2, 4.4, 4.2, 5.7]]),
               "whale-ribs": dict(posts=[[s * w, -y, .4] for s in (-1, 1) for y, w in [(-8.8, 1.1)] + [(-5.8 + i * 1.45, 1.41 * (.72 + .28 * math.sin(PI * (i + 1.2) / 10.4)) + .1) for i in range(9)]], solids=[[0, 0, .5, 6.0, 5.0, 7.2], [0, 9.0, 1.4, 2.6, 3.6, 6.0]]), **{f"mushroom-{i + 1}": dict(posts=[[0, 0, w]], solids=[[0, 0, w * .62, w * .62, 0, h], [0, 0, R * .82, R * .82, h - .4, h + R * .5]]) for i, (h, R, w) in enumerate(((8.6, 4.2, 1.0), (6.2, 3.1, 1.0), (4.4, 2.3, .95)))}})
# The street of words, on an afternoon in autumn. The shop signs of one side make a sentence in Hebrew, and those of the other side the same sentence in English
WH2 = {"word-house-1": 8.9, "word-house-2": 11.9}
def lane(names, at, start, turn):
    out, q = [], start
    for k in names: n = f"word-house-{k}"; m = q + WH2[n] / 2; out.append((n, *((at, m) if abs(abs(turn) - Q) < .1 else (m, at)), 0, turn, 1)); q += WH2[n]
    return out
LW, LE = lane("12121", -13, -25.2, Q), lane("21212", 13, -27.6, -Q)
LANES = LW + LE + lane("212", -28.6, -17.9, PI) + [("word-house-1", -18.6, 30.4, 0, 0, 1), ("word-house-1", 18.6, 30.4, 0, 0, 1)]
HE, EN = ("every", "word", "opens", "door", "new"), ("every", "word", "opens", "new", "door")
SIGNS = [(f"word-{k}-en", -13 + 2.24, q[2], 4.95, Q, 1) for k, q in zip(EN, LW)] + [(f"word-{k}-he", 13 - 2.24, q[2], 4.95, -Q, 1) for k, q in zip(HE, LE)]      # both begin at the south end: from right to left on one side, from left to right on the other
LANGUAGES = dict(
    title="Byebored: painted street of words", name="רחוב המילים",
    parts=[(n, "old", [q[1:] for q in LANES if q[0] == n]) for n in WH2] + [("book-hall", "library", [(0, 34.6, 0, 0, 1)]), ("printing-press", "print", [(-5.4, 13.4, 0, .45, 1)]), ("type-sign", "print", [(5.0, 12.6, 0, -.28, 1)]), ("type-heap", "print", [(-7.4, -4.6, 0, .5, 1), (8.2, 4.4, 0, -.7, 1)]), ("book-stall", "words", [(7.6, -5.0, 0, -.55, 1)]), ("comma-bench", "words", [(-6.8, 3.0, 0, 2.2, 1), (6.6, -14.2, 0, .6, 1)]), ("brackets", "words", [(-6.2, -13.4, 0, .4, 1)]), ("page-line-1", "words", [(0, 6.2, 9.0, 0, 1), (0, -19.0, 9.2, 0, 1)]), ("page-line-2", "words", [(0, -6.4, 9.4, 0, 1), (0, 20.0, 9.2, 0, 1)]), ("wow-post", "words", [(s * 9.6, y, 0, 0, 1) for s in (-1, 1) for y in (-20, -10.6, -1.2, 8.2, 17.6)])]
        + [(n, "words", [(x, y, z, t, k)]) for n, x, y, z, t, k in SIGNS] + [("lamp", "things", [(-8.6, 8.8, 0, 0, 1), (8.8, -9.6, 0, 0, 1), (-8.8, -9.0, 0, 0, 1), (9.0, 19.4, 0, 0, 1)])],
    pictures={"old": (2400, 1500), "print": (2400, 1500), "words": (2400, 1600), "library": (2400, 1300), "ladder": (1910, 1240), "lanes": (1910, 1240), "things": (2048, 1024), "props": (2048, 1200), "sky": (2720, 1920), "tower": (1024, 512)}, files=dict(sky="sky-autumn"), tone=dict(things=.6, tower=.7),
    cards=[["tree1", -8.6, -21.6, 7.4], ["tree2", 8.8, -21.8, 7.8], ["tree1", -8.4, 1.0, 6.6], ["tree2", 9.0, 9.6, 6.8], ["tree1", 8.2, 20.6, 6.8], ["tree2", -8.8, 20.0, 7.0]], numbers=[], cables=[], lights=[],
    towers=[[-34, -110, 18, 50], [42, -104, 20, 62], [12, -132, 20, 58], [74, -84, 18, 46], [-30, 104, 18, 50], [16, 112, 20, 60], [52, 100, 16, 46]],
    leaves=dict(count=110, area=[-11, 11, -26, 26], high=9.0, colours=[[.93, .50, .12], [.86, .28, .10], [.96, .74, .20]]),
    floor=dict(kind="lanes", dry=True, edge=-999, rise=0, size=[12.8, 7.2], panels=[[0, 9.6, 11.4, 6.6, 11.6, 6.767]]),
    room=[-13.0, 13.0, -27.2, 28.4], posts=[], blocks=[[s * 12.1, 27.4, 0, 1.3, 1.6] for s in (-1, 1)],
    mood=dict(day=True, leaf=[1.75, .80, .30], mist=[.95, .84, .68], shade=[1.0, 1.0, 1.0], dark=[.84, .78, .84], warm=[1.0, 1.0, 1.0], top=[.36, .56, .80], key=[1.10, 1.0, .86], under=[.68, .58, .66], rim=[1.5, 1.05, .55], rimDir=[-.6, .35, -.6], sun=dict(cast=True, dir=[-.52, .62, .52], middle=[0, 0, 0], wide=52, colour=[1.16, 1.02, .82], shade=[.76, .72, .86])),
    start=[-1.2, 18.4, 0],
    shots=dict(front=dict(at=[2.2, 2.4, 21.6], to=[-.2, 5.6, -8], fov=68, size=[1920, 1080]), her=dict(at=[2.2, 2.4, 21.6], to=[-.2, 5.6, -8], fov=68, size=[1920, 1080], her=[1.6, 14.4, 2.8]), high=dict(at=[2, 40, 50], to=[0, 0, -6], fov=54, size=[1920, 1080]),
               phone=dict(at=[1.6, 2.4, 20.6], to=[.2, 4.4, -6], fov=54, size=[1560, 720], her=[1.2, 14.4, 2.9], phone=True)))
DOOR.update({"word-house-1": 0, "word-house-2": -1.45, "book-hall": (0, 6.1)})
def piers(w, n): bw = w / n; return [[-w / 2 + i * bw, 1.9, bw * .14 * (1 if 0 < i < n else 1), .22] for i in range(n + 1)]
SHAPES.update({"word-house-1": dict(boxes=piers(8.6, 3), solids=[[a, b, c, d, 0, 3.8] for a, b, c, d in piers(8.6, 3)] + [[0, 1.0, 4.3, 1.3, 3.7, 4.6]]), "word-house-2": dict(boxes=piers(11.6, 4), solids=[[a, b, c, d, 0, 3.8] for a, b, c, d in piers(11.6, 4)] + [[0, 1.0, 5.8, 1.3, 3.7, 4.6]]),
    "book-hall": dict(solids=[[0, 0, 12.2, 6.8, 0, 8.4]], boxes=[[0, 0, 12.0, 6.0]]), "printing-press": dict(boxes=[[0, .7, 2.6, 4.3], [-3.0, 1.6, .45, .45]], solids=[[0, -.4, 2.6, 1.8, 0, 7.4], [0, 2.4, 1.7, 2.4, 0, 3.7]]), "type-sign": dict(boxes=[[0, -.2, 4.3, 1.15]], solids=[[0, -.2, 4.2, 1.0, 0, 7.0]]), "type-heap": dict(boxes=[[.2, .1, 2.0, .7]], solids=[[.2, .1, 2.0, .7, 0, 3.0]]), "book-stall": dict(boxes=[[0, 0, 2.55, .9]], solids=[[0, 0, 2.4, .75, 0, 2.4], [0, .15, 2.7, 1.05, 2.4, 3.4]]), "comma-bench": dict(boxes=[[.1, .2, 1.0, 1.5]]), "wow-post": dict(posts=[[0, 0, .2]]),
    "brackets": dict(boxes=[[s * x, z, .25, .55] for s in (-1, 1) for x, z in ((1.95, 0), (1.7, 1.1), (1.7, -1.1), (1.05, 2.0), (1.05, -2.0))] + [[s * 1.15, 0, .3, 1.3] for s in (-1, 1)], solids=[[s * x, z, .25, .6, 0, 1.9] for s in (-1, 1) for x, z in ((1.95, 0), (1.7, 1.1), (1.7, -1.1), (1.05, 2.0), (1.05, -2.0))]),
    "page-line-1": dict(solids=[[0, 0, 10.8, .3, -4.2, 0]]), "page-line-2": dict(solids=[[0, 0, 10.8, .3, -4.2, 0]]), **{f"word-{k}-{e}": {} for k in HE for e in ("he", "en")}})
# The street that is a line of longitude: every step north is a step to the pole. 21 metres south of the middle is the equator, and 21 metres north of it the pole
def lat(deg): return round(-21 + 42 * deg / 90, 2)
BAND = ("stilt-house", "mud-house", "beam-house", "log-house", "ice-station"); BACKS = ("jungle", "dune", "hill", "taiga", "ice"); WARM = ("stilt-house", "mud-house")
# what rises behind the houses is one painted cut-out for every climate: which piece, where it stands and which way it looks
BEHIND = [(k, s * (23.0 + .4 * (i % 2)), -20.5 + 10.2 * i, 0, -s * Q, 1) for s in (-1, 1) for i, k in enumerate(BACKS)] + [("jungle", x, -27.6 - .4 * (x == 0), 0, PI, 1) for x in (-12, 0, 12)] + [("ice", x, 27.0 + .4 * (x == 0), 0, 0, 1) for x in (-12, 0, 12)]
BACKBOX = dict(taiga=[.0047, .024, .3349, .541], ice=[.3349, .024, .6651, .541], jungle=[.6651, .024, .9953, .541], dune=[.0047, .56, .3349, .998], hill=[.6651, .56, .9953, .998])
COUNTRIES = dict(
    title="Byebored: painted meridian", name="הרחוב לקוטב",
    parts=[(n, "warm" if n in WARM else "cold", [(-14, -20 + 10 * i, 0, Q, 1), (14, -20 + 10 * i, 0, -Q, 1)]) for i, n in enumerate(BAND)]
        + [("globe", "travel", [(7.2, -6.4, 0, -.25, 1)]), ("departures", "travel", [(-6.8, -5.2, 0, .32, 1)]), ("balloon", "travel", [(7.0, 6.4, 0, .3, 1), (-7.6, 15.6, 0, 1.2, 1)]), ("sledge", "travel", [(-4.6, 9.4, 0, .5, 1), (5.4, 17.0, 0, -.9, 1)])] + [(f"lat-{d}", "travel", [(0, lat(d), 0, 0, 1)]) for d in (0, 15, 30, 45, 60, 75, 90)] + [(f"lat-sign-{d}", "travel", [(x, lat(e), 0, t, 1)]) for d, e, x, t in ((0, 0, 6.4, -.3), (23, 23.44, -4.4, .2), (66, 66.56, 4.6, -.2), (90, 90, -3.6, .2))],
    pictures={"warm": (2400, 1500), "cold": (2400, 1500), "backs": (2400, 1400), "travel": (2400, 1500), "climes": (1910, 1240), "props": (2048, 1200), "sky": (2720, 1920), "tower": (1024, 512)}, files=dict(sky="sky-day", props="wild"), boxes=WILD, tone=dict(tower=.7),
    cards=[["banana1", -6.6, 20.4, 5.2], ["palm", -9.4, 24.2, 8.4], ["banana2", 8.8, 19.0, 5.0], ["palm", 9.8, 14.9, 8.2], ["fern1", -4.6, 22.6, 1.35], ["fern2", -8.4, 17.6, 1.5], ["fern2", 5.0, 18.4, 1.15], ["fern1", 9.6, 23.4, 1.6], ["palm", -9.7, 15.0, 7.4], ["palm", 10.2, 3.9, 7.6], ["tree1", 9.8, -.6, 6.4], ["tree2", -9.8, -1.2, 6.6],
           ["fir", 9.9, -5.0, 7.4], ["fir", -9.6, -5.1, 6.6], ["fir", 9.4, -15.0, 6.0], ["fir", -10.0, -14.9, 7.2], ["fir", -7.6, -11.0, 3.8]], numbers=[], cables=[], lights=[], towers=[],
    flats=[["backs", *BACKBOX[k], round(x, 2), round(-y, 2), round(t, 4), 14.2, round((BACKBOX[k][3] - BACKBOX[k][1]) * 26.875, 2)] for k, x, y, _, t, _ in BEHIND],
    leaves=dict(count=170, area=[-14, 14, -27, -8], high=9.0, size=.032, colours=[[.98, .99, 1.0], [.90, .95, 1.0]]),
    floor=dict(kind="climes", dry=True, edge=-999, rise=0, size=[15.0, 7.5], zero=21, lines=[[21 - 42 * e / 90, k] for e, k in ((0, 0), (23.44, 1), (66.56, 1))], path=1.55),
    room=[-14.0, 14.0, -26.6, 27.2], posts=[], blocks=[],
    mood=dict(day=True, mist=[.86, .91, .95], shade=[1.0, 1.0, 1.0], dark=[.84, .84, .92], warm=[1.0, 1.0, 1.0], top=[.20, .44, .80], key=[1.04, 1.0, .95], under=[.66, .66, .78], rim=[1.2, 1.1, .95], rimDir=[-.6, .4, -.6], sun=dict(cast=True, dir=[.50, .72, .46], middle=[0, 0, 0], wide=52, colour=[1.10, 1.04, .95], shade=[.76, .78, .90])),
    start=[1.8, 19.4, 0],
    shots=dict(front=dict(at=[2.0, 2.7, 26.2], to=[-.1, 5.2, -8], fov=70, size=[1920, 1080]), her=dict(at=[2.0, 2.7, 26.2], to=[-.1, 5.2, -8], fov=70, size=[1920, 1080], her=[2.2, 17.6, 2.8]), high=dict(at=[2, 40, 50], to=[0, 0, -6], fov=54, size=[1920, 1080]),
               phone=dict(at=[1.6, 2.4, 21.6], to=[.2, 4.6, -6], fov=54, size=[1560, 720], her=[1.2, 15.4, 2.9], phone=True)))
DOOR.update({"stilt-house": (0, 3.4), "mud-house": (-1.2, 0), "beam-house": (0, 1.0), "log-house": 0, "ice-station": (0, 3.4)})
SHAPES.update({"stilt-house": dict(boxes=[[0, -3.2, 4.8, 4.4], [0, 2.1, 1.0, 1.0]], solids=[[0, -3.2, 4.7, 4.3, 2.1, 9.0], [0, 2.0, .95, 1.0, 0, 1.2]]), "mud-house": dict(boxes=[[3.4, -2.0, 1.4, 1.4]], solids=[[-1.2, -4, 3.6, 4.1, 0, 7.4], [3.4, -2.0, 1.4, 1.4, 0, 9.8]]), "beam-house": dict(boxes=[[0, .5, 1.1, .5]], solids=[[0, -4, 5.0, 4.0, 0, 10.8], [0, .2, 5.0, .4, 6.2, 10.8]]), "log-house": dict(boxes=[[3.6, .8, .95, .55]], solids=[[0, -3.8, 5.0, 3.8, 0, 10.0], [0, .4, 5.2, .5, 4.4, 10.0], [3.6, .8, .9, .5, 0, 1.2]]), "ice-station": dict(boxes=[[0, -2.6, 4.6, 3.4], [0, 2.1, .85, 1.0]], solids=[[0, -2.8, 4.6, 3.8, 2.1, 6.2], [0, 2.1, .8, .95, 0, 1.2]]),
    "globe": dict(posts=[[0, 0, 1.95]], solids=[[0, 0, 2.3, 2.3, 2.4, 7.2], [0, 0, 1.2, 1.2, 0, 2.4]]), "departures": dict(boxes=[[x, -.15, .3, .35] for x in (-4.2, 4.2)], solids=[[0, -.15, 4.7, .35, 2.3, 6.4]] + [[x, -.15, .2, .25, 0, 2.3] for x in (-4.2, 4.2)]), "balloon": dict(posts=[[0, 0, .55]], solids=[[0, 0, 1.0, 1.0, 2.5, 6.2], [0, 0, 3.4, 3.4, 6.2, 13.8]]), "sledge": dict(boxes=[[0, 0, .6, 1.45]]), **{f"lat-{d}": {} for d in (0, 15, 30, 45, 60, 75, 90)}, **{f"lat-sign-{d}": dict(posts=[[0, 0, .18]], solids=[[0, .1, 1.45, .15, 1.1, 2.4]]) for d in (0, 23, 66, 90)}})
# The street of chemistry, just after sunrise. Down its middle runs a ruler from sour to its opposite, one stone for every step: 21 metres south of the middle is 0, clean water is 7 in the middle, and 14 is by the door of the elements
WL = {"beaker-house": 9.0, "tube-house": 12.0, "still-house": 9.0, "potion-house": 9.4}
def labs(names, at, start, turn):
    out, q = [], start
    for n in names: m = q + WL[n] / 2; out.append((n, *((at, m) if abs(abs(turn) - Q) < .1 else (m, at)), 0, turn, 1)); q += WL[n]
    return out
BK, TB, ST, PT = "beaker-house", "tube-house", "still-house", "potion-house"
LABS = labs((ST, TB, BK, ST, TB), -14, -25.6, Q) + labs((TB, ST, PT, BK, TB), 14, -25.4, -Q) + labs((BK, TB, ST), -29.4, -15.0, PI)
PHC = ("#d7263d", "#e8432f", "#f26a21", "#f79320", "#fbb829", "#f7d938", "#c5d93a", "#5cb947", "#2fa56a", "#1f9a96", "#2580b8", "#2c5fae", "#3f449c", "#53338c", "#5c2478")
PHY = [round(-21 + 3 * n, 2) for n in range(15)]
SIGN = "sign-neon"
CHEMISTRY = dict(
    title="Byebored: painted chemistry", name="רחוב הכימיה",
    parts=[(n, "glassware" if n != PT else "potions", [q[1:] for q in LABS if q[0] == n]) for n in WL] + [("element-house", "elements", [(0, 28.4, 0, 0, 1)]), (SIGN, "names", [(-6.2, -10.8, 0, .34, 1)]), ("goggles-post", "lab", [(10.4, -12.6, 0, -.95, 1)]), ("atom-table", "atoms", [(7.0, -6.6, 0, -.42, 1)]), ("methane-statue", "atoms", [(-7.4, 3.4, 0, .3, 1)]), ("water-statue", "atoms", [(7.2, 5.6, 0, -.2, 1)]), ("co2-bench", "atoms", [(-5.2, 9.6, 0, .9, 1), (5.4, 14.2, 0, -.7, 1)]), ("mixer", "lab", [(-7.0, 15.4, 0, .42, 1)]), ("cauldron", "potions", [(8.4, -.6, 0, -.4, 1)])]
        + [("mol-caffeine", "molecules", [(-3.0, -5.6, 0, .25, 1)]), ("mol-orange", "molecules", [(3.9, -10.4, 0, -.30, 1)]), ("mol-ball", "tubes", [(-3.6, 6.2, 0, .3, 1)]), ("mol-vanilla", "molecules", [(4.4, 1.6, 0, -.3, 1)]), ("mol-sugar", "molecules", [(3.6, 22.8, 0, -.3, 1)]), ("mol-salt", "tubes", [(4.8, 9.6, 0, -.4, 1)]), ("water-line", "tubes", [(0, 2.6, 8.4, 0, 1), (0, -18.5, 9.2, PI, 1)])]
        + [("tube-organ", "tubes", [(-10.6, -.6, 0, Q, 1), (10.8, 14.8, 0, -Q, 1)]), ("tube-rack", "tubes", [(6.0, -14.6, 0, -.35, 1), (-9.4, 20.0, 0, .9, 1), (10.9, 5.6, 0, -Q, 1)]), ("flasks", "tubes", [(-9.6, -19.6, 0, .6, 1), (10.2, -3.6, 0, -.6, 1), (4.6, 18.4, 0, 0, 1)])]
        + [(f"ph-stand-{k}", "ruler", [(s * 2.3, PHY[n], 0, 0, 1)]) for k, n, s in (("lemon", 2, 1), ("tomato", 4, -1), ("water", 7, 1), ("egg", 8, -1), ("soap", 10, 1))] + [(f"crystals-{i + 1}", "ruler", L) for i, L in enumerate(([(10.4, -17.6, 0, .4, 1), (-9.8, 11.2, 0, 2.0, 1)], [(-11.6, -17.2, 0, 1.0, 1), (9.8, 19.6, 0, .2, 1)], [(10.4, -22.6, 0, 0, 1), (-3.6, 20.6, 0, 1.4, 1), (10.0, 10.4, 0, 2.2, 1)]))] + [(f"ph-{n}", "ruler", [(0, y, .01, 0, 1)]) for n, y in enumerate(PHY)] + [("glass-way", "lab", [(0, -8.0, 9.0, 0, 1), (0, 12.5, 9.6, PI, 1)]), ("lamp", "things", [(-9.8, -4.4, 0, 0, 1), (9.4, 2.6, 0, 0, 1), (-9.0, 7.4, 0, 0, 1)])],
    cards=[["tree1", -9.2, 22.6, 6.8], ["tree2", 9.4, 21.4, 7.0], ["tree2", -9.2, -21.6, 7.0]], glows=neon_glow("כימיה", -6.2, -10.8, .34), numbers=[], cables=[], lights=[],
    towers=[[-34, -110, 18, 56], [42, -104, 20, 64], [12, -132, 20, 60], [74, -84, 18, 46], [-30, 104, 18, 50], [16, 112, 20, 60], [52, 100, 16, 46]],
    pictures={"names": (1920, 940), "molecules": (2048, 1536), "tubes": (2048, 1536), "glassware": (2400, 1800), "elements": (2400, 1350), "potions": (2048, 1536), "lab": (2048, 1536), "atoms": (2048, 1536), "ruler": (2048, 1280), "hexes": (1910, 1075), "things": (2048, 1024), "props": (2048, 1200), "sky": (2720, 1920), "tower": (1024, 512)}, files=dict(sky="sky-dawn"), tone=dict(things=.7, tower=.7),
    floor=dict(kind="hexes", dry=True, edge=-999, rise=0, size=[12.4, 6.975], side=.62, stones=[17, 11], ruler=[1.35, 21.6], colours=[[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] for c in PHC]),
    room=[-14.0, 14.0, -28.2, 29.2], posts=[], blocks=[],
    mood=dict(day=True, leaf=[1.0, .95, .9], mist=[1.0, .80, .80], shade=[1.0, 1.0, 1.0], dark=[.82, .74, .88], warm=[1.0, 1.0, 1.0], top=[.36, .50, .80], key=[1.10, .98, .92], under=[.72, .60, .78], rim=[1.5, .95, .85], rimDir=[-.6, .30, -.6], sun=dict(cast=True, dir=[-.58, .50, .50], middle=[0, 0, 0], wide=54, colour=[1.20, 1.0, .88], shade=[.72, .66, .86])),
    start=[1.2, 24.0, 0],
    shots=dict(front=dict(at=[2.6, 2.8, 24.6], to=[-.1, 5.9, -8], fov=66, size=[1920, 1080]), her=dict(at=[2.6, 2.8, 24.6], to=[-.1, 5.9, -8], fov=66, size=[1920, 1080], her=[2.4, 17.4, 2.8]), high=dict(at=[2, 40, 50], to=[0, 0, -6], fov=54, size=[1920, 1080]),
               phone=dict(at=[2.2, 2.4, 24.4], to=[.2, 4.6, -6], fov=54, size=[1560, 720], her=[1.8, 18.0, 2.9], phone=True)))
DOOR.update({"beaker-house": (0, .1), "tube-house": (0, .1), "still-house": (1.9, .1), "potion-house": (0, .1), "element-house": (0, .1)})
SHAPES.update({"element-house": dict(solids=[[0, .5, 10.4, .75, 3.3, 7.2]]), "still-house": dict(boxes=[[s * 4.1, 1.8, .2, .2] for s in (-1, 1)], solids=[[0, 1.0, 4.5, 1.05, 3.8, 9.4]]), "tube-house": dict(boxes=[[s * 5.64, .95, .18, .95] for s in (-1, 1)], solids=[[0, .95, 5.8, 1.0, 4.1, 11]]),
    SIGN: dict(boxes=[[0, 0, 5.9, .62]], solids=[[0, 0, 5.8, .45, 0, 5.8]]),
    **{f"mol-{k}": dict(posts=[[0, 0, .46]], solids=[[0, 0, 1.4, .12, 1.85, 2.9], [0, 0, 2.1, .7, 3.2, 7.2]]) for k in ("caffeine", "vanilla", "orange", "sugar")}, "mol-coffee": dict(posts=[[0, 0, 2.35]], solids=[[0, 0, 1.4, .2, .8, 1.9], [0, 0, 3.0, .9, 2.8, 8.6]]), "mol-ice-cream": dict(posts=[[0, 0, 2.35]], solids=[[0, 0, 1.4, .2, .8, 1.9], [-.8, 0, 3.0, .9, 2.8, 8.0]]), "mol-giant": dict(posts=[[0, 0, 2.35]], solids=[[0, 0, 1.4, .2, .8, 1.9], [0, 0, 4.6, 1.3, 3.4, 12.2]]), "mol-ball": dict(posts=[[0, 0, .46]], solids=[[0, 0, 1.25, .12, 1.85, 2.9], [0, 0, 1.3, 1.3, 3.2, 5.9]]), "mol-salt": dict(posts=[[0, 0, 1.35]], solids=[[0, 0, 1.1, 1.1, 0, 3.0]]),
    "tube-organ": dict(boxes=[[0, 0, 3.05, .56]], solids=[[0, 0, 3.0, .5, 0, 3.4]]), "tube-rack": dict(boxes=[[0, 0, 2.1, .54]], solids=[[0, 0, 2.0, .48, 0, 2.9]]), "flasks": dict(posts=[[0, 0, 1.78]], solids=[[0, 0, 1.3, 1.3, 0, 3.3]]), "water-line": dict(solids=[[0, 0, 9.0, .8, -3.0, -.6]]), "goggles-post": dict(boxes=[[0, -.05, 1.7, .25]], solids=[[0, 0, 1.7, .3, .9, 2.95]]), "atom-table": dict(boxes=[[0, 0, 3.2, 1.1]], solids=[[0, 0, 3.2, 1.1, 0, 1.9], [0, -1.0, 3.2, .1, 0, 3.0]]), "methane-statue": dict(posts=[[0, 0, 1.3]], solids=[[0, 0, 1.9, 1.7, 1.3, 5.1]]), "water-statue": dict(posts=[[0, 0, 3.25]], solids=[[0, 0, 2.4, 1.3, 1.8, 5.6]]),
    "co2-bench": dict(boxes=[[0, 0, 2.3, .65]], solids=[[0, 0, 2.3, .65, 0, 1.3]]), "mixer": dict(boxes=[[0, 0, 4.2, 1.5]], solids=[[0, 0, 4.2, 1.5, 0, 3.2], [-1.9, 0, 1.35, 1.35, 3.2, 7.3], [1.9, 0, 1.35, 1.35, 3.2, 7.3]]), "cauldron": dict(posts=[[0, 0, 1.42], [1.75, -.5, .55]], solids=[[0, 0, 1.1, 1.1, 0, 2.1], [0, 0, .7, .25, 2.1, 5.0]]), "glass-way": dict(solids=[[0, .4, 4.0, 1.2, 0, 1.6]]),
    **{f"ph-stand-{k}": dict(posts=[[0, 0, .86]], solids=[[0, 0, .6, .6, 0, 2.3]]) for k in ("lemon", "tomato", "water", "egg", "soap")}, **{f"ph-{n}": {} for n in range(15)}, "crystals-1": dict(posts=[[0, 0, 1.0]], solids=[[0, 0, .9, .7, 0, 2.3]]), "crystals-2": dict(posts=[[0, 0, 1.3]], solids=[[0, 0, 1.2, .9, 0, 2.7]]), "crystals-3": dict(posts=[[0, 0, .8]], solids=[[0, 0, .7, .6, 0, 1.7]])})
# Three ways to spread the street of chemistry over its ground, for the owners to choose from. In each of them one thing stands at each spot, with air around it, and the ruler from sour to its opposite is the way that leads from one to the next
def ruler_along(points, n=15):
    """The stones of the ruler at even steps along a line through these points."""
    L = [math.dist(a, b) for a, b in zip(points, points[1:])]; out = []
    for i in range(n):
        s = sum(L) * i / (n - 1); k = 0
        while k < len(L) - 1 and s > L[k]: s -= L[k]; k += 1
        t = min(1, s / L[k]); (x0, y0), (x1, y1) = points[k], points[k + 1]; out.append((round(x0 + (x1 - x0) * t, 2), round(y0 + (y1 - y0) * t, 2)))
    return out
def curve(points, n=8):
    """A soft line through the points."""
    P_ = [points[0], *points, points[-1]]; out = []
    for a, b, c, d in zip(P_, P_[1:], P_[2:], P_[3:]):
        out += [tuple(.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3) for e in (0, 1)) for t in [i / n for i in range(n)]]
    return out + [points[-1]]
def chemistry_option(name, houses, things, trail, taste, room, start, shots, cards, sign, towers=None):
    """`taste`: which of the things from home stand by the ruler, at which number and on which side of it."""
    parts = {}
    for n, *q in houses + things + [(SIGN, *sign[:2], 0, sign[2], 1)]: parts.setdefault(n, []).append(tuple(q))
    for i, (x, y) in enumerate(trail): parts[f"ph-{i}"] = [(x, y, .01, 0, 1)]
    for k, i, side in taste:
        (x0, y0), (x1, y1) = trail[max(0, i - 1)], trail[min(14, i + 1)]; d = math.dist((x0, y0), (x1, y1)); parts[f"ph-stand-{k}"] = [(round(trail[i][0] + (y1 - y0) / d * 2.4 * side, 2), round(trail[i][1] - (x1 - x0) / d * 2.4 * side, 2), 0, 0, 1)]
    sheet = {n: s for n, s, _ in CHEMISTRY["parts"]} | {"mol-coffee": "monuments", "mol-ice-cream": "monuments", "mol-giant": "giant"}
    P_ = {"names", *(sheet[n] for n in parts), "hexes", "things", "props", "sky", "tower"}
    return CHEMISTRY | dict(name=name, parts=[(n, sheet[n], L) for n, L in parts.items()], cards=cards, glows=neon_glow("כימיה", *sign), room=room, start=start, towers=towers or CHEMISTRY["towers"], layout=shots,
        pictures={k: v for k, v in (CHEMISTRY["pictures"] | dict(monuments=(2048, 1536), giant=(2048, 1152))).items() if k in P_}, floor=CHEMISTRY["floor"] | dict(trail=[list(q) for q in trail]))
_straight = [(0, y) for y in PHY]
CHEM_1 = chemistry_option("כימיה: שדרה", LABS + [("element-house", 0, 28.4, 0, 0, 1)],
    [("mol-ice-cream", 7.8, -9.5, 0, -.25, 1), ("atom-table", -8.4, .4, 0, .75, 1), ("cauldron", 8.8, 1.6, 0, -.5, 1), ("mixer", 8.6, 13.0, 0, -.75, 1), ("mol-coffee", -7.8, 13.4, 0, .25, 1), ("lamp", -10.6, -5.0, 0, 0, 1), ("lamp", 10.6, 7.6, 0, 0, 1)],
    _straight, (("lemon", 2, 1), ("water", 7, -1), ("soap", 11, 1)), [-14.0, 14.0, -28.2, 29.2], [1.2, 24.0, 0],
    dict(front=((2.2, -25.4, 2.8), (-.2, 8, 5.6), 64), inside=((3.6, -3.6, 2.3), (-4.4, 14, 5.0), 62), high=((2, -50, 44), (0, 3, 0), 52)), [["tree1", -10.6, 22.8, 6.8], ["tree2", 10.6, 22.6, 7.0]], (-7.2, -9.6, .34))
_ring = lambda a, r: (round(math.sin(math.radians(a)) * r, 2), round(math.cos(math.radians(a)) * r, 2))
def ring_houses(names, a, side, R=20.0):
    out = []
    for n in names: h = math.degrees(math.asin(WL[n] / 2 / R)); a += h; x, y = _ring(a * side, R); out.append((n, x, y, 0, round(-math.radians(a * side), 3), 1)); a += h
    return out
CHEM_2 = chemistry_option("כימיה: כיכר", ring_houses((BK, PT, TB, ST), 20, 1) + ring_houses((ST, BK), 86, -1) + [("element-house", *_ring(-53, 20.6), 0, .925, 1)],
    [("mol-giant", 0, 0, 0, 0, 1), ("cauldron", *_ring(60, 14.6), 0, -1.05, 1), ("atom-table", *_ring(-53, 13.6), 0, .925, 1), ("mixer", *_ring(112, 14.6), 0, -1.95, 1), ("tube-organ", *_ring(-100, 15.4), 0, 1.75, 1), ("lamp", *_ring(16, 16.0), 0, 0, 1), ("lamp", *_ring(-16, 16.0), 0, 0, 1)],
    [_ring(-158 + 316 * i / 14, 9.0) for i in range(15)], (("lemon", 2, -1), ("water", 7, -1), ("soap", 11, -1)), [-19.6, 19.6, -20.4, 26.0], [1.0, 23.0, 0],
    dict(front=((3.4, -26.6, 2.8), (-1.6, 2, 6.0), 68), inside=((-7.4, -8.6, 2.3), (4.4, 5.4, 6.0), 68), high=((2, -46, 44), (0, -2, 0), 52)), [["tree1", *_ring(-9, 21.0), 6.8], ["tree2", *_ring(8, 21.0), 7.0]], (-8.8, -11.6, .42), towers=[[x_, -y_, w_, h_] for a_, r_, w_, h_ in ((4, 96, 20, 58), (-14, 84, 16, 40), (22, 90, 18, 50), (44, 82, 20, 44), (76, 78, 18, 40), (104, 84, 20, 52), (134, 80, 18, 42), (-34, 100, 20, 60), (-98, 84, 18, 46), (-128, 80, 20, 40), (160, 100, 20, 56), (-160, 100, 18, 50)) for x_, y_ in [_ring(a_, r_)]])
CHEM_2["cards"] = [[k, x, -y, h] for k, x, y, h in CHEM_2["cards"]]
_bend = curve([(.5, -21.5), (1.0, -15.5), (5.6, -9.6), (6.6, -2.0), (1.6, 4.6), (-1.4, 11.5), (-3.2, 20.0), (-2.5, 31.0)])
CHEM_3 = chemistry_option("כימיה: רחוב מתפתל", labs((ST, TB), -11.5, -29.0, Q) + labs((BK,), 8.0, -29.0, -Q) + [(TB, 14.0, -18.4, 0, PI, 1), (PT, -6.6, -6.0, 0, 0, 1)] + labs((TB, ST), 20.0, -17.4, -Q) + [(BK, 15.4, 5.4, 0, 0, 1), (ST, -8.6, 11.6, 0, PI, 1)] + labs((TB, BK), -13.6, 13.4, Q) + labs((ST, TB), 8.4, 14.6, -Q) + [("element-house", -2.6, 35.0, 0, 0, 1)],
    [("mol-coffee", 13.4, -3.4, 0, -.35, 1), ("mol-ice-cream", 13.0, -12.4, 0, -.5, 1), ("mixer", -8.6, 24.0, 0, .8, 1), ("atom-table", 3.4, 25.4, 0, -.7, 1), ("cauldron", -3.0, -1.2, 0, 1.2, 1), ("tube-organ", 6.6, -23.4, 0, -Q, 1), ("lamp", 2.0, -7.6, 0, 0, 1), ("lamp", 3.6, 12.4, 0, 0, 1)],
    ruler_along(_bend), (("lemon", 1, 1), ("water", 7, -1), ("soap", 10, 1)), [-13.6, 20.0, -35.6, 29.0], [1.0, 25.6, 0],
    dict(front=((1.6, -27.4, 2.8), (-.6, 0, 5.2), 66), inside=((3.4, -11.6, 2.3), (13.6, -4.6, 4.8), 66), high=((6, -54, 52), (3, 4, 0), 52)), [["tree1", 17.0, 1.2, 6.8], ["tree2", -1.8, 2.6, 7.0], ["tree2", 5.8, 29.6, 7.0]], (-4.3, -13.2, .28))
CHEM_3["cards"] = [["tree1", 17.2, 15.6, 6.8], ["tree2", .6, -8.8, 6.6], ["tree2", 6.4, -31.0, 7.0]]
AREAS = {"chemistry-1": CHEM_1, "chemistry-2": CHEM_2, "chemistry-3": CHEM_3} | dict(chemistry=CHEMISTRY, street=STREET, plaza=PLAZA, geometry=GEOMETRY, fractions=FRACTIONS, harbour=HARBOUR, biology=BIOLOGY, languages=LANGUAGES, countries=COUNTRIES)
