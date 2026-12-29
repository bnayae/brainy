"""The world of the future: islands around a square with a fountain, all in one model."""
from future import *
import hero as HM
from city import crane
T = [(0, 0, 0, 0)]
def at(x, y, z=0.0): a = T[0]; c, s = math.cos(a[3]), math.sin(a[3]); return (a[0] + x * c - y * s, a[1] + x * s + y * c, a[2] + z)
def go(n, fn, x, y, z=0.0, rz=0.0, *a, bev=.012, sc=1.0, **k): b = Build(n); b.push(*T[0]); b.push(x, y, z, rz, sc=sc); fn(b, *a, **k); b.done(bev, 2 if bev else 1)
def put(pr, x, y, z=0.0, rz=0.0, sc=1.0): clone(pr, *at(x, y, z), rz + T[0][3], sc)
HERO = [True]
def who(pose, x, y, rz=0.0, z=0.0, sc=1.0): HERO[0] and HM.hero(pose, at(x, y, z), rz + T[0][3], sc)
def ground(n, pts, extra=None, z=0.0, mat=None): b = Build(n); b.push(*T[0]); land(b, pts, z, mat=mat); extra and extra(b); b.done(.02, 1); beach(n, pts)
def beach(n, pts, k=1.10): b = Build(n + "b"); b.push(*T[0]); c = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)); g_ = lambda k: [(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k) for x, y in pts]; b.slab(shallow("#1fa3b0"), g_(k * 1.05), -3, -2.0, group="flat"); b.slab(shallow("#3fc4c6"), g_(k), -3, -1.94, group="flat"); b.done(0)
def trees(): return [prototype(tree, seed=1, n=4200, h=7), prototype(tree, seed=4, n=4200, h=6, col=("#3f6a1e", "#9fb03c")), prototype(palm, 7, 2), prototype(palm, 5.5, 5)]
TR = []
def grove(pts, k=0):
    if not TR: TR.extend(trees())
    for i, (x, y, *s) in enumerate(pts): put(TR[(i + k) % 2] if k < 2 else TR[k], x, y, 0, i * 1.7, s[0] if s else 1.0)
def lamp(b, h=4.2, col="#fff0cf"): b.pipe(pearl(), [(0, 0, 0), (0, 0, h * .7), (.25, 0, h * .92), (.8, 0, h)], .06, n=8); b.cyl(light(col, 9), (.8, 0, h - .06), (.8, 0, h - .02), .28, n=20)

def rim(n, a, R0, R1, seed=1, trees_=True):
    b = Build("bed"); b.push(*T[0]); [beds(b, math.radians(p), math.radians(q), R0, R1, seed + i) for i, (p, q) in enumerate(a)]; b.done(.02, 1); r = random.Random(seed)
    trees_ and grove([(math.cos(math.radians(t)) * (R0 + R1) / 2, math.sin(math.radians(t)) * (R0 + R1) / 2, .8 + r.random() * .4) for p, q in a for t in range(int(p) + 6, int(q) - 3, 13)])
def d_geometry():
    def pave(b):
        C = ["#ff6a4a", "#ffd04a", "#3fc0c4", "#8a5fe0", "#f4ecdc"]; r = random.Random(4); s = 4.4; hh = s * .866
        for j in range(-6, 3):
            for i in range(-6, 6):
                x, y = i * s + (j % 2) * s / 2, -14 + j * hh
                for t in (((x, y), (x + s, y), (x + s / 2, y + hh)), ((x + s, y), (x + s * 1.5, y + hh), (x + s / 2, y + hh))):
                    if all(math.hypot(*p) < 38 for p in t) and r.random() < .42: m = (sum(p[0] for p in t) / 3, sum(p[1] for p in t) / 3); b.face(paint(r.choice(C), .25), [(m[0] + (p[0] - m[0]) * .94, m[1] + (p[1] - m[1]) * .94, .012) for p in t], group="flat")
    ground("geo", ngon(0, 0, 46, 6, 0), pave, mat=tiles("#e9e2d4", "#d9d0bf", 1.4, 1.4)); rim("geo", ((-52, 48), (132, 232)), 34.5, 38.5, 3)
    go("hive", hive, -23, 6, 0, 0, 8.5, 27, 22, 1); go("hive2", hive, -36, -7, 0, 0, 4.6, 12, 16, 5); go("pyr", pyramid, 1, 15, 0, .12, 23, 18); go("t1", tipi, 21, -9, 0, .35, 4.8, 10.5); go("t2", tipi, 31, -2, 0, .1, 3.9, 8.4, ("#1f8f96", "#f4efe2", "#5b2a9e"), 2); go("t3", tipi, 25.5, 6, 0, -.2, 4.1, 9, ("#c43f74", "#2b2140", "#ffc21f"), 3)
    go("tw", twist, 33, 22, 0, 0, 4, 8.5, 46, 1.75); go("mob", mobius, 15, 35, 0, -.25, 11, 5.4); go("cube", tipcube, -13, 32, 0, .3, 8.5); go("dome", geodome, -30, 26, 0, 0, 7.5); go("s", sign_geometry, 2.5, -13, 0, .02)
    b = Build("pp"); b.push(*T[0]); [pool(b, ngon(x, y, 2.3, 6, 0), .1) for x, y in ((-13, -14), (-16.6, -16.1), (-13, -18.2))]; b.done(.02); go("j", lambda b: [jet(b, (x, y, .3), h) for x, y, h in ((-13, -14, 2.6), (-16.6, -16.1, 1.8), (-13, -18.2, 3.2))], 0, 0, bev=0)
    grove([(-9, -4, .8), (-28, -18, 1.0), (38, -14, .9), (12, 3, .7), (-38, 12, 1)]); who("walk", 5.2, -21, math.pi * .96, sc=1.25)
def d_fractions():
    def half(s): return [(s * 2.6, -43), *[(s * (2.6 + 43 * math.cos(t)), 43 * math.sin(t)) for t in [-math.pi / 2 + math.pi * i / 30 for i in range(1, 30)]], (s * 2.6, 43)][::s]
    M = tiles("#c98f6a", "#e0b48c", .8, .4, .5); ground("fr", half(1), mat=M); ground("fr2", half(-1), mat=M); rim("fr", ((-60, 80), (100, 240)), 36.5, 41, 7)
    for y in (-21, 24): go("br", bridge, 0, 0, 0, 0, (-4.5, y), (4.5, y), 4.0, .55)
    go("spl", split_house, -17, -3, 0, .16, 3.0, .085, 1); go("spl2", split_house, -31, 12, 0, .5, 2.0, -.05, 11, "#c9d3c4", 4.6, 7.5, 1); go("spl3", split_house, -12, 20, 0, .1, 2.4, .06, 21, "#d99a86", 5, 8, 3); go("qu", quarters, 14.5, 9, 0, -.12); go("th", thirds, 31, 5, 0, -.36); go("cl", clock_tower, 7.5, 32, 0, -.05); go("pie", pie, 13, -11, 0, 0, 6.2); go("s", sign_fractions, -9.5, -14.5, 0, .10, sc=.82)
    grove([(-26, -15, 1), (28, -10, .9), (-34, -4, .9), (24, -20, .8), (-24, 28, 1), (34, 24, 1)]); who("point", 6.2, -22.5, math.pi * .90, sc=1.25)
def d_times():
    ground("tm", [(-44, -34), (44, -34), (44, 34), (-44, 34)], mat=tiles("#c9d2dc", "#e6ebf0", 2.0, 2.0)); b = Build("gd"); b.push(*T[0]); [(b.box(grass(), (x, y, .1), (w_, d_, .24)), [leaves(b, (x + (q - 4.5) * w_ / 10, y + (k - .5) * d_ / 3, .2), (2.2, 2.0, 1.5), 170, random.Random(q + k * 10), [("#2d5a24", "#86ad3a"), ("#8a3a6a", "#e07ab0")][k % 2], .15) for q in range(10) for k in range(2)]) for x, y, w_, d_ in ((0, 31, 80, 4), (-41, -10, 4, 40), (41, -4, 4, 50))]; b.done(.02, 1)
    for i, (x, y, p, q, R) in enumerate(((22, 4, 6, 3, 4.6), (9.5, 14, 6, 5, 4.8), (-5, 21, 6, 7, 5.0), (-20, 25, 6, 9, 5.2), (31, 22, 8, 7, 6.4))): go("cob", cob, x, y, 0, i, p, q, R, seed=i)
    go("hill", square_hill, -26, 0, 0, .25, 6, 3.0, 2.5); go("s", sign_times, 0, -9, 0, 0, sc=.85)
    b = Build("gr"); b.push(*T[0]); C = ROW
    for j in range(4):
        for i in range(6): b.box(plain(C[j], .4, coat=.4), (17 + i * 3.1, -28 + j * 3.1, .3), (2.2, 2.2, .6)); leaves(b, (17 + i * 3.1, -28 + j * 3.1, .7), (2.0, 2.0, 1.6), 160, random.Random(i * 7 + j))
    for j in range(3):
        for i in range(5): x, y = -33 + i * 3.4, -27 + j * 3.4; pool(b, ngon(x, y, 1.35, 4, math.pi / 4), .06); jet(b, (x, y, .3), 1.2 + j * .9)
    b.done(.03); who("walk", 3.2, -19.5, math.pi * 1.04, sc=1.25)
def d_division():
    g_ = [(-46, -30), (46, -30), (50, 0), (40, 34), (-40, 34), (-50, 0)]
    ground("dv", [(-50, 14), (50, 14), (42, 36), (-42, 36)])
    xs = (-13.4, 0, 13.4)
    for i in range(4): x = (-27 + i * 13.4) + 6.9; ground(f"pier{i}", [(x - 2.1, -33), (x + 2.1, -33), (x + 2.1, 12), (x - 2.1, 12)] if 0 < i < 3 else ([(x - 14, -33), (x + 2.1, -33), (x + 2.1, 14), (x - 14, 14)] if i == 0 else [(x - 2.1, -33), (x + 14, -33), (x + 14, 14), (x - 2.1, 14)]))
    go("rw", river_wall, 0, 22, 0, 0, 40, 16); 
    for i, x in enumerate(xs): go("bt", skiff, x, -14 - i * 3, -1.9, math.pi / 2, ["#ff6a3c", "#ffc21f", "#8a4fe0"][i], sc=1.1); go("br", bridge, 0, 0, 0, 0, (x - 5, -4), (x + 5, -4), 2.6, 1.5)
    go("dm", geodome, -31, -4, 0, 0, 6, 4); go("dm2", geodome, 31, -4, 0, 0, 6, 6); go("s", sign_division, 0, 5.8, 1.6, 0, sc=1.12); go("cp", capsules, 33, 24, 0, -.3, 4, 5, 3); go("cp2", twist, -34, 24, 0, 0, 6, 6.5, 26, 1.2, 8)
    grove([(-26, -20, .8), (27, -21, .9), (-33, -18, .9), (33, -16, .8)], 2); who("stand", -6.7, -20, math.pi * .94, sc=1.25)
def d_dna():
    ground("dn", blob(0, 0, 42, 3, k=.12), mat=grass()); b = Build("path"); b.push(*T[0]); b.slab(paving(), blob(0, -20, 12, 5, k=.08, sq=1.5), -.05, .06); b.slab(paving(), blob(0, 4, 13, 8, k=.08), -.05, .07); [pool(b, blob(x, y, r_, s_, k=.12, sq=.8), .05) for x, y, r_, s_ in ((-17, -15, 6, 2), (17, -10, 7, 9))]
    for i, (x, y, r_) in enumerate(((-18, -16, 1.3), (-15.5, -13.5, .9), (-19.5, -12.8, .8), (15, -11, 1.5), (18.5, -8, 1.0), (19, -12.4, 1.2))): lily(b, (x, y), r_) if False else b.slab(plain("#3f8a3a", .5, coat=.3), [(x, y)] + [(x + math.cos(.25 + 5.8 * q / 26) * r_, y + math.sin(.25 + 5.8 * q / 26) * r_) for q in range(27)], .28, .34, group="flat")
    r = random.Random(4)
    for i in range(110):
        a, q = r.random() * 6.28, 15 + r.random() * 23
        if abs(math.cos(a) * q) < 13 and math.sin(a) < 0: continue
        leaves(b, (math.cos(a) * q, math.sin(a) * q, .1), (3.2, 3.2, 2.0), 150, r, [("#2d5a24", "#86ad3a"), ("#1f5a44", "#5fae7a"), ("#6a2a5a", "#c46a9a")][i % 3], .20)
    b.done(0); go("dna", dna_house, 0, 5, 0, .4)
    for i, (x, y, R, c, k) in enumerate(((-15, 2, 3.6, "#6fe0c0", "#ff5fb0"), (13, 1, 2.8, "#ffb0d8", "#ffc21f"), (-22, -4, 2.3, "#a9c8ff", "#8a4fe0"), (20, 6, 3.4, "#b6f08a", "#ff6a3c"))): go("ce", cell, x, y, 0, i, R, c, k)
    for i, (x, y, h, R, c) in enumerate(((-26, 16, 15, 7, "#8a4fe0"), (25, 20, 18, 8, "#ff6a3c"), (-12, 26, 11, 5, "#19b5bd"), (12, 28, 13, 6, "#ff4f8f"), (33, 4, 9, 4.6, "#ffc21f"), (-34, 2, 10, 5, "#4fbf67"))): go("mu", canopy, x, y, 0, 0, h, R, i, c)
    go("s", sign_dna, 0, -11.5, 0, 0, sc=.92); grove([(-31, -14, .9), (31, -16, 1.0), (-6, 34, 1), (4, 36, 1.1)]); who("walk", -3.4, -20, math.pi * 1.02, sc=1.25)
def d_words():
    ground("wd", blob(0, 0, 43, 11, k=.05), mat=tiles("#e2c391", "#cfa86e", 2.4, .5, .5)); rim("wd", ((-55, 82), (98, 235)), 35, 39, 11); go("lib", book_hall, 0, 16, 0, 0, 26, 14, 11)
    for i, (c, x, y, h, col, rz) in enumerate((("א", -21, 5, 13, "#ff6a3c", .30), ("B", 21, 4, 12, "#19b5bd", -.30), ("ש", -31, 21, 15, "#8a4fe0", .35), ("R", 31, 20, 17, "#ffc21f", -.35), ("?", 13, 34, 17, "#ff4f8f", -.1), ("é", -12, 34, 18, "#4fbf67", .1))): go("L", letter, x, y, 0, rz, c, h, 5, col, i)
    go("bk", books_stack, -13, -11, 0, .3, 5, 1); go("bk2", books_stack, 15, -13, 0, -.4, 4, 4); go("bk3", books_stack, 26, -10, 0, .2, 6, 3); go("s", sign_words, 0, -4, 0, 0); grove([(-27, -14, .9), (33, -2, .9), (-35, 4, .9), (6, -24, .7), (-20, -24, .8)]); who("walk", 2.2, -20, math.pi * .97, sc=1.25)
def d_earth():
    L = ((-24, 6, 14, 12, "ice", 11), (6, 22, 22, 13, "jungle", 12), (29, 2, 12, 10, "desert", 9), (-2, -6, 4, 9, "village", 7))
    for (x, y, z, R, k, s) in L: go("fl", floater, x, y, z, 0, R, k, s, bev=0)
    b = Build("rp"); b.push(*T[0]); rope(b, (-14, 1, 14.4), (-9, -3, 5.2)); rope(b, (6, -3, 5.0), (20, 0, 12.8)); rope(b, (27, 10, 13.2), (17, 19, 22.8)); b.done(0)
    b = Build("cl"); b.push(*T[0]); b.done(0); go("s", sign_earth, -2, -9.5, 4.3, 0, sc=1.5); who("cheer", 2.6, -11.5, .3, 4.5, sc=1.2); go("dr", lambda b: drone(b, "#ffc21f"), 12, -14, 13, .5, sc=1.3)
def ad(b, w=7, h=5, art="half"): pass
def d_square():
    R = 34; ground("sq", ngon(0, 0, R, 64)); go("f", fountain, 0, 0, .0, 0, 8.5); b = Build("rg"); b.push(*T[0]); ring(b, tiles("#3f7f8f", "#e8dcc6", .8, .8), (0, 0), 10.5, 11.6, -.05, .02); ring(b, tiles("#c8552f", "#f0c75a", .8, .8), (0, 0), 17.5, 18.3, -.05, .02)
    for i in range(12): a = TAU * i / 12; b.box(paint("#ffffff", .3), (math.cos(a) * 14.5, math.sin(a) * 14.5, .0), (4.4, .22, .02), (0, 0, a))
    for i in range(10): a = TAU * (i + .5) / 10; 
    b.done(.01); C = ["#ff6a3c", "#ffc21f", "#19b5bd", "#c43f74", "#8a4fe0", "#f4ecdc"]
    for i in range(7): a = math.radians(-24 + i * 14.5) ; go("st", stall, 25 * math.cos(a), 25 * math.sin(a) - 0, 0, a - math.pi / 2 + math.pi, C[i % 6], i)
    for i in range(5): a = math.radians(152 + i * 14.5); go("st", stall, 25.5 * math.cos(a), 25.5 * math.sin(a), 0, a + math.pi / 2, C[(i + 3) % 6], i + 9)
    go("ms", sign_market, 22.5, -13.4, 0, -.45); go("sp", signpost, -5.2, -13.5, 0, 0) if False else None
    for i in range(14): a = TAU * (i + .5) / 14; abs(math.degrees(a) - 270) > 20 and go("lm", lamp, 31.6 * math.cos(a), 31.6 * math.sin(a), 0, a + math.pi, bev=0)
    go("wall", art_wall, -13.5, 27.5, 0, .22, (("pi", 4.6, 4.2, "#1d2230"), ("brainy", 6.4, 5.0, "#f1ece0"))); go("wall", art_wall, 3.6, 29.6, 0, -.22, (("three4", 6.2, 4.6, "#f1ece0"), ("sigma", 5.2, 4.0, "#1d2230")))
    grove([(29.5 * math.cos(a), 29.5 * math.sin(a), .85) for a in [math.radians(q) for q in (62, 118, 232, 246, 296, 310)]], 2)
    who("walk", -1.5, -14.8, math.pi * .98, sc=1.4)
def art_wall(b, arts):
    """A folded wall for graffiti."""
    x = 0
    for i, (art, W, H, k) in enumerate(arts):
        with b.push(x, 0, 0, (.32 if i % 2 else -.32)): b.box(plaster(k, .3), (W / 2, .2, H / 2), (W, .4, H)); b.box(led("#35f0ff", 5), (W / 2, .2, H + .03), (W, .1, .05)); b.pic(image(art, "", .22), (W / 2, -.02, H / 2), W * .88, H * .84)
        x += W * math.cos(.32)
def d_next():
    """The next island is still empty."""
    ground("nx", blob(0, 0, 21, 23, k=.06), mat=grass()); go("q", letter, 0, 2, 0, math.pi, "?", 17, 5, "#f4ecdc", 3); grove([(-11, 6, 1), (-9, -8, .9), (9, -9, 1), (4, 13, 1.1)])
HOME = dict(square=(0, 0, 0), geometry=(-70, 88, 0), fractions=(66, 84, 0), division=(-3, 172, 0), dna=(-128, 2, 0), times=(128, 6, 0), words=(84, -104, 0), next=(2, -158, 0), earth=(-84, -100, 12))
DO = dict(square=d_square, geometry=d_geometry, fractions=d_fractions, division=d_division, dna=d_dna, times=d_times, words=d_words, next=d_next, earth=d_earth)
def place(n): x, y, z = HOME[n]; return (x, y, z, 0 if n == "square" else math.atan2(-x, y))
def build(only=None, links=True):
    import time
    for n in (only or HOME): t = time.time(); T[0] = place(n); DO[n](); print("built", n, round(time.time() - t, 1), flush=True)
    T[0] = (0, 0, 0, 0); s = Build("sea"); s.box(water(), (0, 0, -2.2), (9000, 9000, .2)); s.done(0)
    if links:
        l_ = Build("lag"); l_.slab(shallow("#1787a0"), ngon(0, 25, 1500, 80), -3, -2.07, group="flat"); l_.done(0)
        for i, (x, y, a) in enumerate(((-55, -48, .6), (48, -52, 2.2), (-20, -78, 1.2), (70, 48, .3), (-78, 42, 2.6), (30, 122, 1.0), (-48, 138, .2), (0, -130, 1.5), (-150, 70, .9))): go("bt", skiff, x, y, -1.9, a, ["#ff6a3c", "#ffc21f", "#8a4fe0", "#19b5bd"][i % 4], sc=1.5)
        b = Build("ln")
        for n, r1 in (("geometry", 40), ("fractions", 43), ("division", 33), ("dna", 40), ("times", 34), ("words", 42)):
            x, y, _ = HOME[n]; d = math.hypot(x, y); u = (x / d, y / d); k = 4.5 if n == "fractions" else (0 if n != "division" else 6.7); side = (-u[1] * k, u[0] * k); bridge(b, (u[0] * 32.5 + side[0], u[1] * 32.5 + side[1]), (u[0] * (d - r1) + side[0], u[1] * (d - r1) + side[1]), 5.0, 2.6, n=40, arch=(.06, .56))
        rail(b, [(math.cos(a) * r_, math.sin(a) * r_) for a, r_ in [(TAU * i / 14, 60 + 6 * math.sin(i * 2.4)) for i in range(14)]], 13); b.done(0)
def light_(heading, elev=18, off=222, s=4.9, clouds=.7, st=.125, warm="#ffb06a"):
    for o in [o for o in bpy.data.objects if o.name.startswith("sun")]: bpy.data.objects.remove(o)
    sky(elev, off + math.degrees(-heading), clouds, st, s, warm, 1.5)
def cam(n, c): T[0] = place(n) if n else (0, 0, 0, 0); camera(at(*c["from"]), at(*c["to"]), c["fov"], c.get("shift", (0, 0))); h = T[0][3]; T[0] = (0, 0, 0, 0); return h
V = lambda f, t, fov, sh=(0, 0): {"from": f, "to": t, "fov": fov, "shift": sh}
SHOTS = dict(square=V((2, -41, 7.5), (0, 20, 9.5), 48), geometry=V((3, -47, 6.4), (0, 10, 11), 46), fractions=V((1, -47, 7), (0, 8, 8.8), 46), division=V((-4, -45, 8.5), (0, 12, 8.5), 46), dna=V((0, -43, 6), (0, 6, 12.2), 47), times=V((-1, -44, 6.6), (0, 6, 9.8), 46), words=V((3, -44, 6.4), (0, 10, 9.4), 46), earth=V((3, -64, 8), (3, 0, 11.5), 46), map=V((0, -262, 205), (0, 14, 0), 42))
