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
    room=[-27.42, 21.42, -47.9, 24.3], solids=[[-.6, -30, 0, 7.6, 7.6, 0, 30], [-.6, -38, 0, 7.6, 8.2, 0, 30], [-20.6, -6.88, 0, 4.2, .24, 0, 2.4], [-20.6, -11.12, 0, 4.2, .24, 0, 2.4]], posts=[[0, -2, 5.2], [-.6, -30, 7.7], [-7.4, 8.6, .16]], blocks=[[-20.6, -29.44, 0, 4.32, 18.56], [-20.6, 6.815, 0, 4.32, 13.935], [-.6, -38, 0, 7.55, 8.1]],
    ways=dict(rounds=[[0, -2, [[7.0, .18], [6.4, .36], [5.8, .54]]]], arches=[[-24.8, -16.4, -11.0, -7.0, 1.25, .12]]),
    mood=dict(mist=[.52, .36, .50], shade=[.96, .84, 1.02], dark=[.56, .48, .70], warm=[1.18, 1.0, .78], top=[.13, .20, .46], tall=84, leaf=[1.18, 1.22, .74], key=[1.0, .90, .96], under=[.60, .49, .72], rim=[1.7, .95, .5], rimDir=[-.6, .3, -.6],
              sun=dict(dir=[-.80, .16, .44], colour=[1.30, .97, .70], wall=-27.5, roofs=[[7.3, 25.5, 19.1], [-5.1, 7.3, 15.8], [-17.5, -5.1, 19.3], [-35.7, -17.5, 15.8], [-48, -35.7, 22.4]])),
    start=[2.2, 14.5, 0],
    shots=dict(
        front=dict(at=[-3.4, 2.1, 20.5], to=[1.2, 7.4, -8], fov=66, size=[1920, 1080]), her=dict(at=[-3.4, 2.1, 20.5], to=[1.2, 7.4, -8], fov=66, size=[1920, 1080], her=[2.6, 13.6, 2.8]),
        close=dict(at=[-5.2, 1.4, 14.6], to=[-.6, 2.5, -2], fov=44, size=[1920, 1080], her=[-4.1, 11.3, .35]), phone=dict(at=[-1.4, 2.3, 17.6], to=[.6, 5.0, -4], fov=50, size=[1560, 720], her=[.2, 12.6, 3.0], phone=True),
        side=dict(at=[-14.6, 2.0, 5.4], to=[8, 5.0, -10], fov=56, size=[1920, 1080], her=[-11.6, 2.2, 1.9]), back=dict(at=[8.4, 2.2, -12], to=[-14, 5.0, 8], fov=58, size=[1920, 1080]), signs=dict(at=[-6.4, 3.0, 13.6], to=[-6.6, 3.4, 8], fov=52, size=[1560, 720], phone=True), bridge=dict(at=[-16.0, 3.4, -5.4], to=[-22, 2.2, -10.4], fov=54, size=[1560, 720], her=[-20.0, -9.0, 1.1], phone=True), steps=dict(at=[-4.4, 1.9, 8.6], to=[-1.6, 1.9, 2], fov=50, size=[1560, 720], her=[-2.8, 3.4, 2.6], phone=True), canal=dict(at=[-20.6, 3.2, 4], to=[-20.2, 3.4, -30], fov=58, size=[1560, 720], phone=True)))
AREAS = dict(street=STREET, plaza=PLAZA)
