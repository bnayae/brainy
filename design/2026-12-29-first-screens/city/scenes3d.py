import sys
from city import *
import hero as HM
import world as W
def back(name, y, x=0.0, z=0.0, rz=0.0):
    """A neighbourhood of the world, behind the place where a task happens."""
    K.FOG.update(density=.0012, start=70); W.HERO[0] = False; W.T[0] = (x, y, z, rz); W.DO[name](); W.T[0] = (0, 0, 0, 0); s = Build("sea"); s.box(water(), (0, 0, -2.2), (6000, 6000, .2)); s.done(0)
def stage(mat=None, y0=-14, y1=8, w=46):
    """The terrace that the task stands on."""
    g = Build("stage"); g.box(concrete("#d3cbbd", 2.4), (0, (y0 + y1) / 2, -2.1), (w, y1 - y0, 4.0)); g.box(mat or W.paving(), (0, (y0 + y1) / 2, -.05), (w - .6, y1 - y0 - .6, .1)); [g.box(W.led("#35f0ff", 5), (0, y1 - .15, .03), (w - 1, .08, .04))]; g.done(.02)

def V(frm, to, fov, shift=(0, 0), focus=None, f=4.0): return {"from": frm, "to": to, "fov": fov, "shift": shift, "focus": focus, "f": f}
WALK = (.35, -8.6, .12)
def world_():
    world(); light_day(); hero("walk", WALK, math.pi * .97, 1.0)
    return dict(views=dict(wide=V((.5, -16.4, 2.5), (.2, 12, 5.3), 49, (0, 0)), phone=V((.5, -16.2, 2.5), (.2, 12, 4.1), 43), tall=V((.35, -16.2, 2.9), (.4, 12, 5.6), 72)),
        marks=dict(geometry=(-9.7, 13, 11.2), fractions=(14.8, 12.8, 4.9), tower=(10.9, 34, 19), division=(1, 90, 25)), marks_tall=dict(geometry=(-8.4, 18, 8.5), fractions=(7.4, 19, 6.5), tower=(10.9, 34, 24), division=(1, 90, 25)))

def rider(at, rz, sc=1.0, col="#ffc21f"):
    b = Build("dr"); b.push(*at, rz, sc=sc); drone(b, col); b.done(.02); f = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Scale(sc, 4) @ Vector((0, .10, -2.54)); hero("glide", f, rz, sc)
def login():
    K.DRY = True; world(close=False); light_day(elev=15, rot=214, clouds=.75, s=5.0); rider((-2.5, -13.5, 26.7), math.pi * 1.06); rider((9, 14, 27), math.pi * .9, 1.0, "#ff4f7a")
    return dict(views=dict(tall=V((-2.6, -23.4, 26.6), (-1.4, 20, 15.4), 58, (0, -.09)), wide=V((-1.2, -23.4, 27.4), (4.6, 20, 21.0), 50, (-.10, 0))))

def map_():
    K.FOG.update(density=.0008, start=170); K.DRY = True; world(close=False, south=True, skyline=False); K.sky(36, 218, .2, .13, 5.4, "#ffdcb4", 1.2)
    g = Build("isl"); r_ = lambda t, k: (1 + .07 * math.sin(t * 3 + 1) + .05 * math.sin(t * 5)) * k
    ring = lambda a, d: [(math.copysign(abs(math.cos(t)) ** .55, math.cos(t)) * a * r_(t, 1), 31 + math.copysign(abs(math.sin(t)) ** .55, math.sin(t)) * d * r_(t, 1)) for t in [6.2832 * i / 72 for i in range(72)]]
    g.slab(shallow("#0f7f8f"), ring(141, 122), -3, -2.02); g.slab(shallow("#35bfc0"), ring(124, 106), -3, -1.96); g.slab(sand(), ring(110, 93), -3, -1.0); g.slab(grass(), ring(101, 85), -3, -.45)
    for (x, y, w, d) in ((-26, 34, 9, 10), (26, 22.5, 26, 7), (-44, 24, 5, 26), (45, 43, 5, 60), (-26, 66, 5, 30), (26, 62, 5, 40), (-74, 40, 26, 70), (75, 40, 26, 70), (-35, -9, 30, 14), (36, -9, 30, 14), (0, -32, 150, 5)): g.box(grass(), (x, y, .1), (w, d, .3))
    for (cx, cy, k) in ((-74, 152, 1), (4, 166, 1), (84, 152, 1)):
        o = lambda q: [(cx + math.cos(t) * 24 * q, cy + math.sin(t) * 24 * .8 * q) for t in [6.2832 * i / 40 for i in range(40)]]; g.slab(shallow("#35bfc0"), o(1.45), -3, -1.96); g.slab(sand(), o(1.14), -3, -.8)
    for (x, y) in ((-74, 12), (75, 60)): g.slab(shallow("#1f9fae"), [(x + math.cos(t) * 8, y + math.sin(t) * 6) for t in [6.2832 * i / 30 for i in range(30)]], .1, .30)
    b2 = Build("cw"); [b2.box(awning("#ffffff", c_), (0, 0, 0), (1, 1, 1)) for c_ in ()]
    g.done(0); islet(-74, 152, "abc", 24); islet(4, 166, "books", 24); islet(84, 152, "globe", 24)
    P = [(0, -9, 6), (8, -4, 16), (22, 4, 26), (30, 18, 33), (24, 32, 44)]; r = lambda t: bez(P, t); s = Build("path")
    for i in range(1, 22):
        if not 8 < i < 13: s.cyl(light("#ffffff", 9), r(i / 22), Vector(r(i / 22)) + Vector((0, 0, .9)), .75, .5, n=16)
    s.cyl(light("#ffc21f", 7), (0, -9, .3), (0, -9, .5), 3.0, n=40); s.done(0); q = r(.47); rider((q[0], q[1], q[2] + 5), math.pi * .78, 5.0)
    tr = [prototype(tree, seed=1, n=3000), prototype(tree, seed=4, n=3000)]; rr = random.Random(9)
    for i in range(230):
        x, y = rr.choice([-8.2, 8.2, -44, 44, -27, 25.5, 66, -66, -80, 80, 72, -72, -92, 92, -86, 86]) + rr.random() * 3, -30 + rr.random() * 112
        if abs(x) < 60 and (y < -10 or y > 80): continue
        if abs(x) < 9 and y < 14: continue
        clone(tr[i % 2], x, y, .1, i, 1.1 + rr.random() * .5)
    for (cx, cy) in ((-74, 152), (4, 166), (84, 152)):
        for i in range(16): a = rr.random() * 6.28; clone(tr[i % 2], cx + math.cos(a) * 19, cy + math.sin(a) * 15, .3, i, 1.1)
    return dict(views=dict(wide=V((4, -106, 150), (4, 52, 0), 46, (-.15, .015)), phone=V((4, -112, 146), (4, 74, 0), 43, (-.19, 0))),
        marks=dict(geometry=(-15.6, 13, 17), fractions=(14.8, 13, 21), tower=(15.8, 38, 53), division=(-20, 87, 11), abc=(-74, 152, 14), books=(4, 166, 12), book=(4, 166, 12), globe=(84, 152, 23), me=(0, -9, 3)))
def bez(P, t):
    P = [Vector(p) for p in P]
    while len(P) > 1: P = [a.lerp(b, t) for a, b in zip(P, P[1:])]
    return P[0]

def door():
    world(filler=True); light_day(elev=25, rot=208, s=5.6); hero("stand", (15.2, 5.4, .12), math.pi * 1.06)
    b = Build("sg"); b.pic(image("posters", rough=.6, alpha=False), (18.05, 13.0, 1.55), 0.01, .01); b.done()
    s = Build("sc"); s.push(12.2, 10.7, .15, 1.9); scooter(s); s.done(.004)
    return dict(views=dict(wide=V((15.6, -.6, 1.75), (14.6, 13, 3.4), 47, (-.17, 0), (15.2, 5.4, 1.4), 5.6), phone=V((15.6, .4, 1.75), (14.6, 13, 2.7), 41, (-.21, 0), (15.2, 5.4, 1.4), 5.6)))

def court(art, wallc=None, paintf=None, h=7.5):
    """An inner yard with brick walls around it, where the tasks take place."""
    g = Build("yard"); g.box(concrete("#a39c91", 2.4), (0, 0, -.1), (60, 40, .2)); g.box(wallc or brick(), (0, 9, h / 2), (44, .5, h)); g.box(concrete("#c2baac"), (0, 8.95, h + .1), (44, .75, .22))
    for a in art: g.pic(image(a[0], "brick", a[5] if len(a) > 5 else .35), (a[1], 8.74, a[2]), a[3], a[4])
    if paintf: paintf(g)
    g.done(.015)
def skyline(y=60, n=9, seed=3, x0=-70, dx=17):
    r = random.Random(seed); ks = ["red", "cream", "loft", "white", "pale", "rose", "teal"]
    for i in range(n): b, _ = building("f", x0 + i * dx, y + r.random() * 18, 0, 13 + r.random() * 3, 11, 4 + r.randrange(6), ks[i % 7], shops=False, seed=i + 50, tank=i % 2 == 0); b.done(0)
    for i in range(7): tower("t", -130 + i * 42, y + 90 + r.random() * 50, 0, 18, 14, 50 + r.random() * 60, seed=i + 70, step=4.4).done(0)
def block(b, c, size, col, label, edge="#35f0ff", rot=0.0):
    """A big glossy piece with a number on it and light along its edges."""
    with b.push(*c, 0, 0, rot):
        w, d, h = size; b.box(plain(col, .22, coat=1.0), (0, 0, 0), size); b.box(plain("#16181d", .35, coat=.5), (0, -d / 2 - .012, 0), (w * .80, .03, h * .82)); b.pic(image(label, em=1.6, rough=.4), (0, -d / 2 - .03, 0), h * .74, h * .74, sink=.004)
        for sx in (-1, 1): b.box(light(edge, 5), (sx * (w * .40 + .012), -d / 2 - .012, 0), (.022, .036, h * .82))
def axe(b):
    """A heavy splitting axe with a cutting line of light."""
    b.cyl(plain("#1b1d22", .6), (0, 0, 0), (0, 0, .36), .030, .027, n=16); b.cyl(wood("#8a5a2c", "#c78f4e"), (0, 0, .34), (0, 0, 1.12), .024, .026, n=16); b.cyl(plain("#ffc21f", .4, coat=.4), (0, 0, .36), (0, 0, .42), .029, n=16)
    S = steel("#aeb6bd", .22); b.prism(S, [(-.09, 1.00), (.05, 1.00), (.20, .90), (.27, 1.0), (.27, 1.12), (.20, 1.22), (.05, 1.14), (-.09, 1.14)], -.028, .028); b.prism(light("#35f0ff", 9), [(.265, .95), (.285, 1.0), (.285, 1.12), (.265, 1.17)], -.012, .012)
def fractions():
    stage(W.tiles("#c98f6a", "#e0b48c", .8, .4, .5), y1=6); back("fractions", 51, 3); light_day(elev=26, rot=212, s=5.0, clouds=.75)
    a = Build("aw"); a.push(-13.6, 5.0, 0, .25); W.art_wall(a, (("three4", 5.6, 4.0, "#f1ece0"),)); a.pop(); a.push(8.4, 5.2, 0, -.2); W.art_wall(a, (("half", 5.6, 4.0, "#1d2230"),)); a.done(.01)
    b = Build("frame"); U, top = 2.05, 3.25; D = metal("#22272d", .35, .25); y = 1.9
    b.box(D, (0, y, top - .80), (U * 4 + .7, 1.0, .2)); b.box(D, (0, y, top + .80), (U * 4 + .7, 1.0, .16))
    for sx in (-1, 1): b.box(D, (sx * (U * 2 + .24), y, (top + .8) / 2), (.22, .8, top + .8)); b.cyl(D, (sx * (U * 2 + .24), y + .3, .1), (sx * (U * 2 + .24), y + 2, .1), .07); b.cyl(D, (sx * (U * 2 + .24), y + .2, 2.2), (sx * (U * 2 + .24), y + 2, .1), .06); b.box(plain("#ffc21f", .4), (sx * (U * 2 + .24), y - .41, .5), (.23, .02, .7))
    for i in range(4):
        x = -U * 1.5 + i * U; on = i < 1
        if i: b.box(D, (x - U / 2, y, top), (.06, .9, 1.44))
        b.box(plain("#101216", .5), (x, y + .42, top), (U - .08, .05, 1.42))
        if not on:
            for (cx, cz, w, h) in ((x, top + .62, U - .3, .035), (x, top - .62, U - .3, .035), (x - U / 2 + .16, top, .035, 1.24), (x + U / 2 - .16, top, .035, 1.24)): b.box(light("#35f0ff", 6), (cx, y - .30, cz), (w, .03, h))
    block(b, (-U * 1.5, y - .06, top), (U - .16, .78, 1.30), "#14a7ae", "l_q")
    y2 = -2.0
    for sx in (-1, 1): b.cyl(wood("#5a3a22", "#a87548"), (.55 + sx * 1.12, y2, 0), (.55 + sx * 1.12, y2, .62), .62, .56, n=32); b.cyl(plain("#d9a86a", .7), (.55 + sx * 1.12, y2, .62), (.55 + sx * 1.12, y2, .635), .54, n=32)
    for sx in (-1, 1): block(b, (.55 + sx * (U / 2 + .16), y2, 1.32), (U - .16, .78, 1.24), "#ff6a2a", "l_q", "#ffd21f", sx * -.075)
    r = random.Random(4)
    for i in range(34): a = r.random() * 6.28; q = .15 + r.random() * .8; s = .03 + r.random() * .07; b.box(light("#ffd9a0", 7) if i % 3 == 0 else plain("#ff6a2a", .3, coat=.8), (.55 + math.cos(a) * q * .7, y2 - .3 + math.sin(a) * .4, 1.9 + abs(math.sin(a * 2)) * q), (s, s, s * .6), (a, a * 2, a))
    for i, (x, yy, col) in enumerate(((-5.6, .9, "#ff5a3c"), (-5.2, .5, "#19b5bd"), (-5.9, .3, "#ffc21f"), (5.3, .8, "#ff4f9a"), (5.7, .4, "#35c46a"))): b.cyl(steel(), (x, yy, 0), (x, yy, .30), .105, n=24); b.cyl(plain(col, .35, coat=.4), (x, yy, .05), (x, yy, .24), .108, n=24); b.cyl(plain(col, .4), (x, yy, .30), (x, yy, .34), .05, n=14)
    for i in range(0): b.box(wood(), (-7.2 + i * .05, 5.6, .1 + i * .13), (2.4, 1.0, .12), (0, 0, .06 * (i % 3 - 1)))
    for x in (-8.4, 8.2): b.cyl(metal("#d8432e", .4, .5), (x, 4.6, 0), (x, 4.6, .9), .3, n=30); b.cyl(metal("#d8432e", .4, .5), (x, 4.6, .3), (x, 4.6, .34), .315, n=30); b.cyl(metal("#d8432e", .4, .5), (x, 4.6, .6), (x, 4.6, .64), .315, n=30)
    b.done(.03, 3); a = Build("axe"); a.push(-1.02, y2 - .62, 1.86, .12, 0, 1.12, 1.35); axe(a); a.done(.004)
    HM.POSES["chop"] = dict(HM.POSES["swing"], elR=(-.24, -.32, 1.40), haR=(-.10, -.50, 1.42), elL=(.24, -.30, 1.30), haL=(.10, -.44, 1.26)); hero("chop", (-1.75, y2 - .35, 0), math.pi * .62, 1.12)
    spot((-6, -7, 6), 3, "#7fdfff", 260, (0, 0, 2))
    return dict(views=dict(wide=V((.1, -12.2, 2.7), (.05, 0, 2.2), 42, (-.165, .02)), phone=V((.1, -10.6, 2.6), (.05, 0, 2.15), 39, (-.18, 0))), marks=dict(split=(.55, y2 - .4, -.05), place=(0, y, top + 1)))

def table():
    """A house of four floors with six windows each, in the evening. The top floor is the one that was just added."""
    sys.path.append(K.HERE + "/../../../packages/world/model"); import parts as P
    K.FOG.update(color=(.20, .22, .38)); stage(W.tiles("#c9d2dc", "#e6ebf0", 2.0, 2.0), y1=14, w=60); g = Build("gd"); g.box(W.tiles("#c9d2dc", "#e6ebf0", 2.0, 2.0), (0, 73, -.12), (500, 118, .2)); g.done(0); cw, fh, base, cols, rows = 2.3, 2.45, 4.6, 6, 4; w = cols * cw + 1; r = random.Random(5)
    b = Build("tw"); b.push(0, 7.0, 0); P.table_house(b, n=cols, m=rows, cw=cw, ch=fh, d=9, g0=base, head=False, on=lambda j, i: (1.0, .48 + r.random() * .06, .12, 1.7) if j < 3 else (.05, .78, 1.0, 2.6)); b.done(.012); top = base + rows * fh + .9
    n = Build("n"); [n.box(W.led("#8ff4ff", 9), (0, 8.2, top + 2.2), (3.4, .22, .34), (0, a, 0)) for a in (.785, -.785)]; [n.cyl(metal("#22282c", .4, .2), (x, 8.3, top), (x, 8.3, top + 1.4), .07, n=8) for x in (-.9, .9)]; n.done(.02)
    for k, x, y, a in (("count-house-24", -22, 30, .2), ("count-house-12", -34, 24, .5), ("count-house-20", 17, 32, -.15), ("count-house-28", 31, 27, -.4), ("tower-glass-1", -8, 62, 0), ("tower-stone", 14, 70, .2), ("tower-glass-2", 40, 66, 0), ("tree-1", -13, 12, 0), ("tree-2", 12.5, 13, 1), ("fruit-stand-1", 13.5, 5.2, -.5), ("jet-rows", -13.6, 3.6, .1)): P.place(k, x, y, 0, a)
    for x in (-9, 0, 9): spot((x, 4.6, 4.2), 1.2, "#ffbe7a", 130, (x, 2, 0))
    for x in (-10.5, 10.5): P.place("lamp", x, 3.5, 0, 0 if x < 0 else math.pi)
    hero("point", (-2.6, -5.9, 0), math.pi * .86, 1.12); spot((-6, -11, 5), 2.5, "#8fb6ff", 330, (-3, -1, 1)); K.sky(-1.5 + 4, 250, .9, .055, .35, "#ff8a5a", 2.0, night=.5)
    return dict(exposure=.35, views=dict(wide=V((.2, -16.4, 2.6), (0, 6, 7.1), 54, (-.18, .0)), phone=V((.2, -16.8, 2.5), (0, 6, 7.9), 49, (-.20, 0))), marks={f"f{r}": (w / 2 + .1, 6.8, base + r * fh + 1.4) for r in range(4)})

def hull(b, col, L=8.2, w=3.7, h=1.7):
    """A small working ship, with its bow away from us."""
    n = 18; rings = []
    for i in range(n + 1):
        t = i / n; y = L * t; k = 1 if t < .55 else math.sqrt(max(.0, 1 - ((t - .55) / .45) ** 2.2)); lift = .55 * max(0, t - .5) ** 1.6; rings.append((y, max(.02, w / 2 * k), lift))
    H = metal(col, .35, .35); R = metal("#7d2418", .5, .4); Wt = plain("#f2efe8", .35, coat=.5)
    for (z0, z1, k0, k1, m) in ((-.6, .15, .74, .86, R), (.15, 1.25, .86, 1.0, H), (1.25, 1.55, 1.0, 1.02, Wt)):
        for (y0, a0, l0), (y1, a1, l1) in zip(rings, rings[1:]):
            for s in (-1, 1): P = [(s * a0 * k0, y0, z0 + l0), (s * a1 * k0, y1, z0 + l1), (s * a1 * k1, y1, z1 + l1), (s * a0 * k1, y0, z1 + l0)]; b.face(m, P if s > 0 else P[::-1], group="r")
        b.face(m, [(-w / 2 * k0, 0, z0), (w / 2 * k0, 0, z0), (w / 2 * k1, 0, z1), (-w / 2 * k1, 0, z1)], group="r")
    for (y0, a0, l0), (y1, a1, l1) in zip(rings, rings[1:]): b.face(wood(), [(-a0, y0, 1.25 + l0), (a0, y0, 1.25 + l0), (a1, y1, 1.25 + l1), (-a1, y1, 1.25 + l1)], [(-a0, y0), (a0, y0), (a1, y1), (-a1, y1)], group="r")
    b.box(Wt, (0, L * .60, 2.35), (w * .56, 1.7, 2.2)); b.box(plain("#0f1b22", .06, coat=1), (0, L * .60 - .86, 2.85), (w * .48, .03, .62)); b.box(H, (0, L * .60, 3.5), (w * .64, 2.0, .14)); b.cyl(Wt, (0, L * .62, 3.5), (0, L * .62, 5.0), .05, n=10); b.box(light("#ff4a3c", 8), (0, L * .62, 5.02), (.1, .1, .1))
    for s in (-1, 1):
        for q in (.6, 2.0, 3.2): b.cyl(plain("#141414", .85), (s * (w / 2 + .10), q, .62), (s * (w / 2 + .22), q, .62), .30, n=24)
def ten(b, c, s=1.5, col="#ef6a1f"):
    with b.push(*c):
        M = metal(col, .4, .3); b.box(M, (0, 0, s / 2), (s - .08, s - .08, s - .06))
        for x in (-1, 1):
            for y in (-1, 1): b.box(M, (x * (s / 2 - .05), y * (s / 2 - .05), s / 2), (.1, .1, s))
            for z in (.05, s - .05): b.box(M, (x * (s / 2 - .05), 0, z), (.1, s, .1)); b.box(M, (0, x * (s / 2 - .05), z), (s, .1, .1))
        for i in range(9):
            if abs(i - 4) > 2: b.box(M, (-s / 2 + .2 + i * (s - .4) / 8, -s / 2 + .03, s / 2), (.07, .05, s - .2))
        b.pic(image("l_10", rough=.5), (0, -s / 2 + .025, s / 2), s * .72, s * .72)
def one(b, c, s=.70, rz=0.0, fresh=True):
    with b.push(*c, rz):
        W_ = wood("#8a5a2c", "#d29a58", .16) if fresh else wood("#6a4a30", "#a88056", .16); b.box(W_, (0, 0, s / 2), (s - .05, s - .05, s - .05)); T_ = wood("#7a4d26", "#c08a4c", .3)
        for x in (-1, 1):
            for z in (.05, s - .05): b.box(T_, (0, x * (s / 2 - .03), z), (s, .06, .1)); b.box(T_, (x * (s / 2 - .03), 0, z), (.06, s, .1))
            for y in (-1, 1): b.box(T_, (x * (s / 2 - .05), y * (s / 2 - .03), s / 2), (.1, .06, s))
        b.box(plain("#12303a", .5), (0, -s / 2 + .012, s / 2), (s * .56, .012, s * .56)); b.pic(image("l_1", rough=.5), (0, -s / 2 + .004, s / 2), s * .56, s * .56, sink=.006)
def division():
    w = Build("sea"); w.box(water(), (0, 400, -1.1), (3000, 1200, .2)); w.done(0)
    q = Build("quay"); q.box(concrete("#aaa296", 2.4), (0, -10, -1.0), (70, 20, 2)); q.box(concrete("#d0c8ba"), (0, -.25, .09), (70, .55, .22))
    for i in range(17): q.box(plain("#ffc21f" if i % 2 else "#17181b", .5), (-16 + i * 2 , -.25, .203), (2, .52, .012))
    for x in (-7.5, -2.5, 2.5, 7.5): q.cyl(metal("#2a2d30", .45, .4), (x, -.9, 0), (x, -.9, .42), .13, n=20); q.cyl(metal("#2a2d30", .45, .4), (x, -.9, .42), (x, -.9, .56), .22, .19, n=20)
    for i, x in enumerate((-5, 0, 5)):
        ten(q, (x - .82, 2.2, .78)); ten(q, (x + .82, 2.2, .78))
    for i in range(12): one(q, (-1.55 + (i % 6) * .82, -3.6 - (.02 if i % 2 else 0), .0 + (.70 if i >= 6 else 0)), rz=[.03, -.04, .02, .05, -.03, .0][i % 6], fresh=i >= 2)
    M = metal("#ef6a1f", .4, .3)                                                    # the ten that was opened
    with q.push(-4.9, -3.4, 0, .32): q.box(M, (0, 0, .05), (1.5, 1.5, .1)); q.box(M, (0, .72, .75), (1.5, .08, 1.5)); q.box(M, (-.72, 0, .75), (.08, 1.5, 1.5)); q.box(M, (1.02, -.62, .75), (.08, 1.4, 1.5), (0, 0, .7)); q.box(M, (.2, -1.5, .04), (1.5, 1.4, .07), (.04, 0, .1)); q.pic(image("l_10", rough=.5), (.2, -1.5, .08), 1.0, 1.0, "t")
    q.done(.014)
    for i, x in enumerate((-5, 0, 5)):
        b = Build("ship"); b.push(x, .75, -.45 + .03 * i, .0, 0, .012 * (i - 1)); hull(b, ["#0f7f88", "#6a3fb0", "#2059b0"][i]); b.done(.02)
    back("division", 78, 0, .9)
    hero("point", (-2.75, -5.6, 0), math.pi * .78, 1.12); light_day(elev=22, rot=222, s=5.4, clouds=.8)
    return dict(views=dict(wide=V((0, -17.0, 5.6), (0, 0, 2.3), 41, (-.17, .03)), phone=V((0, -15.4, 5.2), (0, 0, 2.0), 39, (-.21, 0))), marks=dict(b0=(-5, 2.2, 2.6), b1=(0, 2.2, 2.6), b2=(5, 2.2, 2.6), ones=(0, -3.6, 1.5)))

def ball(b, c, r):
    n = 28; m = plain("#e8651a", .55)
    for i in range(n // 2):
        a0, a1 = math.pi * i / (n // 2) - math.pi / 2, math.pi * (i + 1) / (n // 2) - math.pi / 2; b.cyl(m, (c[0], c[1], c[2] + math.sin(a0) * r), (c[0], c[1], c[2] + math.sin(a1) * r), max(1e-3, math.cos(a0) * r), max(1e-3, math.cos(a1) * r), n=n, caps=False)
    k = plain("#17130f", .7)
    for R_ in ((1, 0, 0), (0, 1, 0), (0, 0, 1)): u = Vector(R_).orthogonal().normalized(); v = Vector(R_).cross(u); b.pipe(k, [Vector(c) + (u * math.cos(t) + v * math.sin(t)) * r * 1.003 for t in [6.2832 * i / 40 for i in range(41)]], r * .022, n=6)
def geometry():
    def pt(g):
        for (P, c) in (([(-14, -9), (-3, -9), (-8.5, 0)], "#ff5a3c"), ([(-3, -9), (4, -9), (.4, -3.2)], "#ffc21f"), ([(4, -9), (15, -9), (9.5, .5)], "#19b5bd"), ([(-8.5, 0), (-3, -9), (.4, -3.2), (-1.5, 1.6)], "#5b2a9e"), ([(.4, -3.2), (4, -9), (9.5, .5), (2, 1.6)], "#f4efe4"), ([(-15, 1.6), (-14, -9), (-8.5, 0), (-10, 1.6)], "#0f7f88"), ([(15, -9), (16, 1.6), (9.8, 1.6), (9.5, .5)], "#d8347a")): g.face(paint(c, .24), [(x, y, .006) for x, y in P], P, group="pic")
        for r0 in (2.6,): g.pipe(plain("#f4f2ea", .6), [(math.cos(t) * r0 + .3, math.sin(t) * r0 - 5, .0) for t in [6.283 * i / 60 for i in range(61)]], .03, n=5)
    g = Build("court"); g.box(asphalt(-3.0), (0, -2, -.1), (70, 34, .2)); g.box(tiles(), (0, 5.4, .06), (70, 7.6, .12)); pt(g); g.done(.01)
    def house(x, pts, w, Wm, roofc, cols, art=None, seed=1):
        b = Build("house"); b.push(x, 6.6, .12); r = random.Random(seed); H = 3.3; F = metal("#1b1f24", .35, 0.0); Rm = metal(roofc, .32, .08); o = dict(wall=Wm, frame=F, trim=None); d = 4.2
        n = cols; bw = w / n; dr = n // 2 if n % 2 else 0
        for i in range(n + 1): b.box(Wm, (max(-w / 2 + .15, min(w / 2 - .15, -w / 2 + i * bw)), .2, H / 2), (.62 if 0 < i < n else .34, .4, H))
        b.box(Wm, (0, .2, H - .25), (w, .4, .5))
        for i in range(n):
            q = -w / 2 + (i + .5) * bw; ww = bw - .5
            if i == dr: b.box(plain("#ffc21f" if seed != 2 else "#1b1f24", .4, coat=.4), (q, .26, 1.15), (min(ww, 1.1), .08, 2.3)); b.box(F, (q, .22, 2.55), (ww, .08, .5)); [b.box(F, (q + s * (ww / 2 + min(ww, 1.1) / 2) / 2, .26, 1.2), (max(.02, ww / 2 - min(ww, 1.1) / 2), .08, 2.6)) for s in (-1, 1)]; b.box(concrete(), (q, -.3, .06), (1.5, .8, .14))
            else: b.box(Wm, (q, .2, .4), (bw, .4, .8)); window(b, q, .8, ww, H - 1.3, .2, F, None, "loft", .7, r=r)
        for s in (-1, 1):
            with b.push(s * w / 2, d / 2, 0, s * math.pi / 2): b.box(Wm, (0, .2, H / 2), (d, .4, H))
        b.box(plain("#151210", .9), (0, d / 2 + .3, H / 2), (w - .9, d - 1.2, H - .3))
        b.prism(Wm if False else plaster("#f0ece2", .25), [(p, z + H) for p, z in pts], .08, d); b.prism(glass(), [(p * .0 + (pts[0][0] + pts[1][0] + pts[2][0]) / 3 + (p - (pts[0][0] + pts[1][0] + pts[2][0]) / 3) * .62, H + (pts[0][1] + pts[1][1] + pts[2][1]) / 3 + (z - (pts[0][1] + pts[1][1] + pts[2][1]) / 3) * .62) for p, z in pts], .04, .09, group="flat")
        for i in range(3):
            (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % 3]; L = math.hypot(x1 - x0, z1 - z0); a = math.atan2(z1 - z0, x1 - x0); up = i != 0; t = .22 if up else .16; k = .5 if up else .3
            nx, nz = math.sin(a), -math.cos(a); b.box(Rm, ((x0 + x1) / 2 + nx * t / 2, d / 2 - .1, H + (z0 + z1) / 2 + nz * t / 2), (L + t * 1.2, d + k, t), (0, -a, 0))
            if up:
                for j in range(int(L / .45) + 1): q = -L / 2 + j * .45; b.box(Rm, ((x0 + x1) / 2 + nx * (t + .02) + math.cos(a) * q, d / 2 - .1, H + (z0 + z1) / 2 + nz * (t + .02) + math.sin(a) * q), (.05, d + k, .07), (0, -a, 0))
            b.box(light("#35f0ff" if seed == 3 else "#fff1cf", 5 if seed == 3 else 2.4), ((x0 + x1) / 2 + nx * .02, -.17, H + (z0 + z1) / 2 + nz * .02), (L, .03, .045), (0, -a, 0))
        if art: b.pic(image(art, "", .3), (0, .215, 1.18), 1.9, 1.75, sink=.005)
        b.done(.012)
    house(-6.6, [(-2.0, 0), (2.0, 0), (-2.0, 3.3)], 4.0, brick("#cbb694", "#b39b78", "#d8cdb9"), "#1f5fc4", 2, seed=1)
    house(0, [(-1.75, 0), (1.75, 0), (0, 3.3)], 3.6, brick(), "#e2431f", 1, "pi", seed=2)
    house(7.0, [(-3.2, 0), (3.2, 0), (.2, 1.65)], 6.4, plaster("#e9e6df", .3), "#6a2fc0", 3, seed=3)
    w = Build("back"); w.box(brick(), (0, 14, 2.0), (70, .4, 4)); 
    for (a, x, ww, hh) in (("pi", -3.4, 3.4, 3.1), ("sigma", 3.0, 4.6, 3.0), ("tags2", -11.5, 6, 2.6), ("tags1", 13.8, 5.4, 3.3)): w.pic(image(a, "brick", .35), (x, 13.8, 1.95), ww, hh)
    for x in (-13, 13.8):
        w.cyl(metal("#20252b", .4, .2), (x, 1.6, 0), (x, 1.6, 3.4), .09); w.cyl(metal("#20252b", .4, .2), (x, 1.6, 3.3), (x, .6, 3.5), .06); w.box(plain("#f3f3ef", .3, coat=.5), (x, .5, 3.7), (1.8, .06, 1.1)); w.pipe(plain("#ff5a1c", .4), [(x + math.cos(t) * .23, .2 + math.sin(t) * .23, 3.35) for t in [6.283 * i / 20 for i in range(21)]], .012)
    w.done(.01); t = [prototype(tree, seed=1), prototype(tree, seed=8, h=6.6, col=("#4a6a1e", "#a9a42c"))]
    for i, (x, y, q) in enumerate(((-10.8, 9, 1), (12.6, 10, 1.05), (-15, 5, .9), (17, 6, 1))): clone(t[i % 2], x, y, .1, i, q)
    back("geometry", 66, 0); b = Build("ball"); ball(b, (2.62, -1.4, 2.30), .165); b.done(0); hero("throw", (2.15, -1.3, 0), math.pi * .92, 1.12); light_day(elev=27, rot=212, s=5.6, clouds=.75)
    return dict(views=dict(wide=V((.2, -14.4, 3.5), (.2, 6.6, 3.0), 42, (0, -.02)), phone=V((.2, -12.6, 3.2), (.2, 6.6, 3.3), 38, (-.04, -.078))), marks=dict(h0=(-6.6, 6.2, .1), h1=(0, 6.2, .1), h2=(7, 6.2, .1), ball=(2.62, -1.4, 2.30), roof=(7.1, 6.3, 4.05)))

def thing(b, n):
    """Things to collect. An example set."""
    G = plain("#ffb81c", .16, 1.0, coat=.5); D = plain("#17191f", .3, coat=.6); Y = light("#35f0ff", 5)
    if n == "cup":
        b.cyl(D, (0, 0, 0), (0, 0, .16), .36, .32, n=40); b.cyl(Y, (0, 0, .06), (0, 0, .09), .362, .355, n=40); b.cyl(G, (0, 0, .16), (0, 0, .24), .24, .12, n=40); b.cyl(G, (0, 0, .24), (0, 0, .52), .07, .09, n=24)
        for (z0, z1, a, c) in ((.52, .66, .10, .34), (.66, .92, .34, .43), (.92, 1.28, .43, .46), (1.28, 1.33, .49, .49)): b.cyl(G, (0, 0, z0), (0, 0, z1), a, c, n=48)
        for s in (-1, 1): b.pipe(G, [(s * (.42 + .22 * math.sin(t)), 0, .92 + .24 * math.cos(t)) for t in [math.pi * i / 16 for i in range(17)]], .042, n=12)
        b.pic(image("logo_b", rough=.3), (0, -.47, 1.0), .38, .38)
    elif n == "coin":
        with b.push(0, 0, .72, .35):
            b.cyl(G, (0, .07, 0), (0, -.07, 0), .64, n=64); b.pipe(G, [(math.cos(t) * .6, -.08, math.sin(t) * .6) for t in [6.2832 * i / 60 for i in range(61)]], .05, n=10); P = []
            for i in range(10): a = math.pi / 2 + i * math.pi / 5; q = .18 if i % 2 else .42; P.append((math.cos(a) * q, math.sin(a) * q))
            b.prism(plain("#ff7a1f", .25, .6, coat=.8), P, -.13, -.05)
    elif n == "card":
        with b.push(0, 0, .76, .25, -.06):
            b.box(plain("#1a1030", .2, coat=1), (0, 0, 0), (1.02, .05, 1.42)); b.pic(image("tiger", rough=.2, alpha=False), (0, -.026, .10), .90, .98); b.pic(image("pi", rough=.2), (0, -.03, -.50), .3, .27); [b.box(Y, (s * .49, -.027, 0), (.018, .012, 1.36)) for s in (-1, 1)]; [b.box(Y, (0, -.027, s * .69), (.96, .012, .018)) for s in (-1, 1)]
    elif n == "quarter":
        A = [math.pi / 4 + math.pi / 2 * i / 20 for i in range(21)]; P = [(0, 0)] + [(math.cos(a) * 1.35, math.sin(a) * 1.35) for a in A]
        with b.push(0, 0, .06, .22): b.prism(plain("#ff5a2a", .2, coat=1), P, -.2, .2); b.prism(D, [(p[0] * .82, .09 + p[1] * .84) for p in P], -.215, -.19); b.pic(image("l_q", em=1.8), (0, -.22, .80), .52, .52); b.pipe(Y, [(math.cos(a) * 1.23, -.215, math.sin(a) * 1.23) for a in A], .014, n=6)
    elif n == "triangle":
        with b.push(0, 0, .08, .30): b.prism(plain("#8a35ff", .12, .2, coat=1), [(-.74, 0), (.74, 0), (0, 1.28)], -.22, .22); b.prism(D, [(-.50, .14), (.50, .14), (0, 1.0)], -.235, -.2); b.pic(image("n_tri", em=5), (0, -.24, .42), .56, .56)
    elif n == "boat":
        with b.push(0, .3, .22, .5, 0, 0, .19): hull(b, "#0f7f88"); ten(b, (-.82, 1.5, 1.24)); ten(b, (.82, 1.5, 1.24))
    elif n == "tower":
        with b.push(0, -.35, .02, .35, 0, 0, .075): times_tower(b, 9, 9, 4, 4, lambda f, i: (1.0, .66, .30) if (f + i) % 2 else (.2, .95, 1))
    elif n == "compass":
        with b.push(0, 0, .74, .25):
            b.cyl(steel("#cfd5da", .2), (0, .08, 0), (0, -.08, 0), .64, n=64); b.cyl(D, (0, -.05, 0), (0, -.085, 0), .55, n=64)
            with b.push(0, 0, 0, 0, 0, .5): b.prism(plain("#ff3f2f", .25, coat=1), [(-.12, 0), (.12, 0), (0, .48)], -.12, -.09); b.prism(plain("#f4f4f0", .25, coat=1), [(.12, 0), (-.12, 0), (0, -.48)], -.12, -.09)
THINGS = ["cup", "coin", "quarter", "triangle", "card", "boat", "tower", "compass"]
def thing_scene(n):
    def f():
        K.sky(35, 215, .3, .16, 3.4, "#ffe2bd", 1.0); b = Build("t"); thing(b, n); b.done(.012, 3); spot((2.5, -2.5, 3), 1.4, "#9fe8ff", 90, (0, 0, .7)); spot((-2, 2.5, 2.5), 1.4, "#ff9ad8", 120, (0, 0, .7))
        return dict(clear=True, views=dict(thing=V((.55, -5.6, 1.75), (0, 0, .71), 17.5)))
    return f

def mine():
    """The hideout: a loft of your own above the street."""
    b = Build("loft"); W = brick("#7a3f2c", "#552a20", "#8d7f70"); b.box(wood("#4a3020", "#94663e", .18), (0, -5, -.05), (22, 24, .1)); b.box(W, (0, 4.4, 3.2), (22, .4, 6.4)); b.box(plain("#2a2624", .9), (0, 0, 6.3), (22, 14, .2))
    for i in range(7): b.box(metal("#1c1e22", .5, .3), (-9 + i * 3, 0, 6.05), (.2, 12, .34))
    M = metal("#1b1e22", .4, .15)
    for s in (-1, 1):
        for x in (1.5, 4.1): b.box(M, (s * x, 3.9, 2.45), (.07, .55, 4.9))
        for z in (.35, 1.85, 3.35, 4.85): b.box(wood("#6b4326", "#b98253", .3), (s * 2.8, 3.9, z), (2.7, .62, .08)); b.box(light("#ffb35c" if s < 0 else "#35f0ff", 7), (s * 2.8, 4.12, z - .06), (2.5, .03, .025))
    b.pic(image("n_mine", em=2.6, rough=.4), (0, 4.18, 4.62), 3.0, .8, sink=.03); b.pic(image("name", "brick", .3), (0, 4.19, 2.55), 0.01, .01)
    b.pic(image("pi", "brick", .3), (-6.4, 4.2, 2.9), 3.6, 3.3); b.pic(image("three4", "brick", .3), (6.8, 4.2, 2.9), 4.4, 3.0); b.pic(image("n_tri", em=3.5), (0, 4.18, 3.1), 1.5, 1.5, sink=.03)
    b.cyl(M, (0, 0, 0), (0, 0, .24), 1.55, 1.5, n=64); b.cyl(light("#35f0ff", 7), (0, 0, .10), (0, 0, .15), 1.552, 1.548, n=64); b.cyl(plain("#2b2f36", .35, coat=.4), (0, 0, .24), (0, 0, .27), 1.42, n=64)
    b.box(plain("#7a2230", .9), (0, -.6, .006), (6.6, 4.4, .02)); b.box(plain("#e8b34a", .9), (0, -.6, .008), (6.0, 3.8, .02)); b.box(plain("#1d5b62", .9), (0, -.6, .010), (5.6, 3.4, .02))
    # A sofa on one side, boards and a plant on the other
    S = plain("#26505a", .9, sheen=.4); b.box(S, (-5.6, 1.6, .42), (2.6, 1.2, .5), group="soft"); b.box(S, (-5.6, 2.1, .95), (2.6, .35, .9), group="soft"); [b.box(S, (-5.6 + s * 1.35, 1.6, .62), (.3, 1.25, .8), group="soft") for s in (-1, 1)]; b.box(plain("#ffc21f", .9, sheen=.4), (-5.0, 1.75, .92), (.55, .2, .5), (-.3, 0, .2), group="soft"); b.box(plain("#ff4f7a", .9, sheen=.4), (-6.2, 1.75, .92), (.55, .2, .5), (-.3, 0, -.2), group="soft")
    for i, c in enumerate(("#ff5a3c", "#19b5bd", "#ffc21f")): b.box(plain(c, .35, coat=.6), (5.2 + i * .5, 4.02 - .06 * i, .95), (.24, .03, 1.5), (-.12, .08 * (i - 1), 0))
    strings(b, (-9, 3.4, 5.7), (0, 3.2, 5.5), 14, .5); strings(b, (0, 3.2, 5.5), (9, 3.4, 5.7), 14, .5); b.done(.014)
    z = {0: .39, 1: 1.89, 2: 3.39}; 
    for (n, x, r, q) in (("cup", -3.45, 2, .80), ("coin", -2.15, 2, .72), ("quarter", 2.15, 2, .72), ("card", 3.4, 2, .74), ("triangle", -3.4, 1, .78), ("boat", -2.1, 1, .72), ("tower", 2.15, 1, .74), ("compass", 3.45, 1, .72), ("card", -3.3, 0, .74), ("cup", 2.2, 0, .78), ("triangle", 3.4, 0, .74), ("coin", -2.1, 0, .72)):
        t = Build("t"); t.push(x, 3.75, z[r], 0, sc=q); thing(t, n); t.done(.008)
    for i, (x, r_) in enumerate(((-8.4, 1), (8.6, 2))): p = Build("pl"); p.push(x, 2.6, 0); p.cyl(concrete("#cfc7ba"), (0, 0, 0), (0, 0, .6), .32, .4, n=30); tree(p, 2.6, seed=r_ + 10, n=1500, spread=1.9, col=("#24531f", "#5f8f2c")); p.done(0)
    hero("cheer", (0, 0, .27), .10, 1.08)
    spot((-6, -6, 5.2), 2.4, "#ffc48a", 420, (0, 0, 1.4)); spot((6.5, -4.5, 4.6), 2.0, "#7fe6ff", 330, (0, 0, 1.4)); spot((0, 2.4, 5.8), 1.6, "#ff7ad0", 160, (0, 0, 1)); spot((0, -7, 3.2), 3.0, "#ffe9cf", 150, (0, 2, 2)); K.sky(8, 215, .3, .05, .4)
    return dict(exposure=.1, views=dict(tall=V((0, -9.6, 2.9), (0, 2, 2.35), 72, (0, .245)), wide=V((0, -9.4, 2.7), (0, 2, 2.55), 40, (-.21, 0))))
scenes = dict(world=world_, login=login, map=map_, door=door, fractions=fractions, table=table, division=division, geometry=geometry, mine=mine, **{"t_" + n: thing_scene(n) for n in THINGS})
