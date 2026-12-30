"""What stands in each painted area. Only data: paint.py builds the model from it, pack.py writes what the page needs, and the page reads the rest.
A spot is (x, y, z, turn, size) and the front of a part looks to -y. Everything the page reads (cards, lights, shots) is in its own axes: x, height, z = -y."""
import math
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
AREAS = dict(street=STREET, plaza=PLAZA, geometry=GEOMETRY)
