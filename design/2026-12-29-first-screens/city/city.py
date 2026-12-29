"""The city: one 3D place. Every screen is a camera somewhere in it."""
import kit as K
from kit import *
from hero import hero

def fraction_house(b, w=15, d=12, shut=None):
    """Three floors above the shops: two halves, three thirds, four quarters."""
    o = STYLES["loft"](); W, F, T = o["wall"], o["frame"], o["trim"]; gh, fh = 4.3, 3.9; r = random.Random(3); H = gh + fh * 3; cols = {2: "#ff7a2e", 3: "#ffc21f", 4: "#19b5bd"}
    shop(b, w, gh, {**o, "door": 2, "shut": shut or {}}, r=r)
    for f, n in enumerate((2, 3, 4)):
        z = gh + f * fh; m = .55; P = plain(cols[n], .35, coat=.5); wh = fh - .95
        b.box(W, (0, .2, z + .2), (w, .4, .4)); b.box(W, (0, .2, z + fh - .27), (w, .4, .55)); bw = (w - m * 2) / n
        for sx in (-1, 1): b.box(W, (sx * (w / 2 - m / 2), .2, z + .4 + wh / 2), (m, .4, wh))
        for i in range(n):
            x = -w / 2 + m + (i + .5) * bw
            for sx in (-1, 1): b.box(P, (x + sx * (bw / 2 - .11), .12, z + .4 + wh / 2), (.22, .44, wh))
            for zz in (z + .4 + .09, z + .4 + wh - .09): b.box(P, (x, .12, zz), (bw - .3, .44, .18))
            window(b, x, z + .58, bw - .44, wh - .36, .22, F, None, "loft", .45, r=r)
        b.box(T, (0, -.04, z), (w + .06, .2, .22))
    with b.push(w / 2, d / 2, 0, math.pi / 2): wall(b, d, 3, {**o, "gh": gh, "fh": fh, "noshop": True}, False, r)
    with b.push(-w / 2, d / 2, 0, -math.pi / 2): b.box(W, (0, .2, H / 2), (d, .4, H))
    with b.push(0, d, 0, math.pi): b.box(W, (0, .2, H / 2), (w, .4, H))
    b.box(plain("#151210", .9), (0, d / 2, gh + (H - gh) / 2), (w - 1.1, d - 1.1, H - gh - .4)); top = cornice(b, w, d, H, T); roof(b, w, d, top, r, True)
    return H
def times_tower(b, w=13, d=13, cols=6, rows=12, lit=None, fh=3.5):
    """A tower whose windows stand in clear rows: a multiplication table you can count."""
    C = plaster("#e9e6df", .3, .6); F = metal("#1d2226", .35, 0.0); gh = 5.0; H = gh + rows * fh; r = random.Random(8); bw = w / cols
    shop(b, w, gh, dict(wall=C, frame=F, trim=None), r=r)
    for (ww, t) in ((w, (0, 0, 0)), (d, (w / 2, d / 2, math.pi / 2)), (d, (-w / 2, d / 2, -math.pi / 2)), (w, (0, d, math.pi))):
        with b.push(t[0], t[1], 0, t[2]):
            for f in range(rows):
                z = gh + f * fh; b.box(C, (0, .2, z + .3), (ww, .5, .6))
                for i in range(cols):
                    x = -ww / 2 + (i + .5) * bw; on = None
                    if lit: on = lit(f, i)
                    window(b, x, z + .6, bw * .72, fh - .6, .3, F, None, "two", .3, cool=on, r=r)
                    if t[0] == 0 and t[1] == 0 and f % 3 == 2 and not lit: b.box(F, (x, -.12, z + .62), (bw * .72, .5, .05))
            for i in range(cols + 1):
                x = -ww / 2 + i * bw; b.box(C, (max(-ww / 2 + .15, min(ww / 2 - .15, x)), .12, gh + rows * fh / 2), (bw * .28 if 0 < i < cols else .5, .66, rows * fh))
            if t[1] != 0 or t[0] != 0: b.box(C, (0, .2, gh / 2), (ww, .4, gh))
    b.box(plain("#151210", .9), (0, d / 2, gh + (H - gh) / 2), (w - 1.2, d - 1.2, H - gh)); b.box(C, (0, d / 2, H + .5), (w + .5, d + .5, 1.0)); roof(b, w, d, H + .6, r)
    return H
def triangle_house(b, s=17, H=26, tint=(.02, .10, .13)):
    """A glass building on a triangle, like a wedge."""
    pts = [(0, 0), (s, s * .55), (-s * .1, s * 1.05)]; F = metal("#20272d", .3, 0.0); r = random.Random(4); fh = 3.4; n = int(H / fh)
    for i in range(3):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % 3]; L = math.hypot(x1 - x0, y1 - y0)
        with b.push((x0 + x1) / 2, (y0 + y1) / 2, 0, math.atan2(y1 - y0, x1 - x0)):
            k = round(L / 2)
            for f in range(n):
                for j in range(k):
                    q = -L / 2 + (j + .5) * L / k; z = f * fh; up = (f + j) % 2; c = tuple(t * (.5 + r.random() * 1.6) for t in tint) + (0,) if r.random() > .14 else (*WARM[1], .7); a = [(q - L / k / 2, 0, z), (q + L / k / 2, 0, z), (q + L / k / 2, 0, z + fh), (q - L / k / 2, 0, z + fh)]
                    c2 = tuple(t * (.5 + r.random() * 1.6) for t in tint) + (0,)
                    if up: b.face(glass(), [a[0], a[1], a[2]], win=c, group="flat"); b.face(glass(), [a[0], a[2], a[3]], win=c2, group="flat"); p, q2 = a[0], a[2]
                    else: b.face(glass(), [a[0], a[1], a[3]], win=c, group="flat"); b.face(glass(), [a[1], a[2], a[3]], win=c2, group="flat"); p, q2 = a[1], a[3]
                    b.cyl(F, p, q2, .06, n=6, caps=False)
                b.box(F, (0, 0, f * fh), (L, .16, .14))
            for j in range(k + 1): b.box(F, (-L / 2 + j * L / k, 0, H / 2), (.09, .18, n * fh))
    b.slab(F, pts, n * fh, n * fh + .7)
def ngon_tower(b, n, R, H, col="#d9cfe8", fh=3.4, seed=2):
    """A tower on a regular shape with `n` sides, with ribbon windows."""
    r = random.Random(seed); C = plaster(col, .3); F = metal("#22282e", .3, 0.0); L = 2 * R * math.sin(math.pi / n); ap = R * math.cos(math.pi / n)
    for i in range(n):
        a = 2 * math.pi * i / n
        with b.push(math.sin(a) * ap, -math.cos(a) * ap, 0, a):
            for f in range(int(H / fh)):
                z = f * fh; b.box(C, (0, .05, z + .55), (L + .1, .5, 1.1)); k = max(2, round(L / 1.6))
                for j in range(k): window(b, -L / 2 + (j + .5) * L / k, z + 1.1, L / k, fh - 1.1, .12, F, None, "x", .2, r=r)
    P = [(math.sin(2 * math.pi * (i + .5) / n) * R, -math.cos(2 * math.pi * (i + .5) / n) * R) for i in range(n)]; b.slab(C, P, int(H / fh) * fh, int(H / fh) * fh + 1.0)
def crane(b, H=24, L=34):
    """A harbour crane on legs, with a container on its ropes."""
    M = metal("#e2471f", .4, .5); D = metal("#2b2f34", .4, .3)
    for x in (-5, 5):
        for y in (0, 9): b.box(M, (x, y, H / 2), (.9, .9, H)); b.box(D, (x, y, .5), (1.6, 2.4, 1.0))
        b.box(M, (x, 4.5, H * .45), (.7, 9, .8)); b.box(M, (x, 4.5, H), (1.0, 11, 1.2)); b.cyl(M, (x, 0, H * .47), (x, 9, H - .5), .22, n=10)
    for y in (0, 9): b.box(M, (0, y, H), (10, .9, 1.2))
    for y in (2.6, 6.4):
        b.box(M, (-L * .18, y, H + 1.4), (L + 14, .5, .6)); b.box(M, (-L * .18, y, H + 3.4), (L + 14, .3, .3))
        for i in range(24): x = -L * .18 - (L + 14) / 2 + (L + 14) * i / 23; b.box(M, (x, y, H + 2.4), (.16, .16, 2)); 
        for i in range(23): x = -L * .18 - (L + 14) / 2 + (L + 14) * i / 23; b.cyl(M, (x, y, H + 1.6), (x + (L + 14) / 23, y, H + 3.3), .07, n=6, caps=False)
    for y in (2.6, 6.4): b.cyl(M, (0, y, H), (0, 4.5, H + 11), .3, n=10); b.cyl(D, (0, 4.5, H + 11), (-L * .18 - L * .55, y, H + 3.5), .08, n=6); b.cyl(D, (0, 4.5, H + 11), (L * .32, y, H + 3.5), .08, n=6)
    b.box(plain("#f2efe6", .4, coat=.4), (-9, 4.5, H - .4), (3, 3, 2.4)); b.box(plain("#10222b", .08, coat=1), (-10.52, 4.5, H - .2), (.05, 2.6, 1.3))
    for y in (3.4, 5.6): b.cyl(D, (-14, y, H + 1), (-14, y, 12.6), .035, n=6)
    b.box(plain("#ffc21f", .4), (-14, 4.5, 12.5), (5.6, 2.4, .3))
    with b.push(-14, 3.3, 9.8): container(b, "#0f8f98")
def ramp(b, w=6, R=2.2, pic=None):
    """A skate ramp."""
    P = [(0, 0)] + [(R - R * math.sin(t), R - R * math.cos(t)) for t in [math.pi / 2 * i / 14 for i in range(15)]][::-1]; P = [(R + 1.2, 0), (0, 0)]; arc = [(R * 1.0 - R * math.cos(t) * 1.0, 0) for t in (0,)]
    pts = [(-R, 0)] + [(-R + R * math.sin(t), R - R * math.cos(t)) for t in [math.pi / 2 * i / 14 for i in range(1, 15)]] + [(1.2, R), (1.2, 0)]
    b.prism(concrete("#b9b3a8"), pts, 0, w); b.cyl(steel(), (0, 0, R), (0, w, R), .04, n=14); b.box(metal("#26292d", .4, .2), (1.15, w / 2, R + .95), (.05, w, .05))
    for i in range(7): b.box(metal("#26292d", .4, .2), (1.15, w * i / 6, R + .48), (.05, .05, .96))
def signpost(b):
    M = metal("#1c2226", .4, .15); b.cyl(M, (0, 0, 0), (0, 0, 3.7), .06, n=18); b.cyl(plain("#ffc21f", .35, coat=.5), (0, 0, 3.7), (0, 0, 3.86), .1, .02, n=18)
    for n, x, z, w, a in (("s_math", .98, 3.3, 1.95, -.10), ("s_geo", -1.05, 2.74, 2.1, .10)):
        with b.push(0, 0, z, a): b.box(plain("#e8e8e4", .4), (x, 0, 0), (w + .04, .05, .47)); b.pic(image(n, rough=.35, alpha=False), (x, -.026, 0), w, .43, sink=.004)
def drone(b, col="#ffc21f"):
    """A flying board for one: four quiet fans and handles to hold."""
    C = plain(col, .3, coat=.8); D = plain("#15171b", .4, coat=.4)
    b.box(C, (0, 0, .06), (1.0, .5, .12)); b.box(D, (0, 0, -.02), (.7, .34, .1)); b.box(light("#35f0ff", 8), (0, -.255, .06), (.7, .01, .025)); b.box(light("#35f0ff", 8), (0, .255, .06), (.7, .01, .025))
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * 1.02, sy * .72, .08); b.cyl(D, (sx * .4, sy * .15, .06), c, .045, n=10)
            R = .46; pts = [(c[0] + math.cos(t) * R, c[1] + math.sin(t) * R, c[2]) for t in [2 * math.pi * i / 28 for i in range(29)]]; b.pipe(C, pts, .035, n=8); b.cyl(D, (c[0], c[1], c[2] - .1), (c[0], c[1], c[2] + .06), .075, n=16)
            for k in range(3): a = k * 2.094 + sx; b.box(D, (c[0] + math.cos(a) * .2, c[1] + math.sin(a) * .2, c[2] + .03), (.4, .06, .012), (.2, 0, a))
        b.cyl(D, (sx * .30, 0, 0), (sx * .30, 0, -.62), .014, n=8); b.cyl(D, (sx * .22, 0, -.62), (sx * .40, 0, -.62), .024, n=12)
def globe(b, R=9):
    M = metal("#cfd6da", .25, .1, 1.0); b.cyl(concrete(), (0, 0, 0), (0, 0, 2), 5, 4, n=40)
    for i in range(6):
        a = math.pi * i / 6; P = [(math.cos(a) * math.cos(t) * R, math.sin(a) * math.cos(t) * R, R + 3 + math.sin(t) * R) for t in [2 * math.pi * k / 40 for k in range(41)]]; b.pipe(M, P, .16, n=6)
    for z in (-.6, -.3, 0, .3, .6): q = math.sqrt(1 - z * z) * R; b.pipe(M, [(math.cos(t) * q, math.sin(t) * q, R + 3 + z * R) for t in [2 * math.pi * k / 40 for k in range(41)]], .16, n=6)
    G = plain("#2f9e6a", .4, coat=.4); r = random.Random(2)
    for k in range(7):
        a, t = r.random() * 6.28, (r.random() - .5) * 1.8; c = Vector((math.cos(a) * math.cos(t), math.sin(a) * math.cos(t), math.sin(t))); u = c.orthogonal().normalized(); v = c.cross(u); P = []
        for i in range(11): q = 6.283 * i / 11; s = .30 + r.random() * .22; p = (c + (u * math.cos(q) + v * math.sin(q)) * s).normalized() * (R + .1); P.append((p.x, p.y, p.z + R + 3))
        b.face(G, P, group="flat")
def books(b):
    for i, (c, x, y, z, w, d, h, a) in enumerate((("#c43f74", 0, 0, 0, 20, 14, 3, .1), ("#1c8f96", .5, .3, 3, 18, 13, 2.6, -.12), ("#f2a72c", -.4, 0, 5.6, 17, 12, 3.2, .22))):
        with b.push(x, y, z, a):
            C = plain(c, .4, coat=.4); b.box(C, (0, 0, .2), (w, d, .4)); b.box(C, (0, 0, h - .2), (w, d, .4)); b.box(C, (-w / 2 + .2, 0, h / 2), (.4, d, h)); b.box(plain("#efe6d2", .8), (.2, 0, h / 2), (w - .9, d - .6, h - .8))
            for k in range(5): b.box(light("#ffd9a0", 3), (-w * .3 + k * w * .15, -d / 2 + .28, h / 2), (.9, .02, 1.1))
def abc(b):
    c = bpy.data.curves
    for ch, x, col in (("A", -8, "#ff5a3c"), ("B", 0, "#ffc21f"), ("C", 8, "#2f7fe0")):
        q = c.new("t", "FONT"); q.body = ch; q.extrude = 1.3; q.bevel_depth = .12; q.size = 12; q.align_x = "CENTER"; o = bpy.data.objects.new("t", q); q.materials.append(plain(col, .35, coat=.6)); o.matrix_world = b.M @ Matrix.Translation((x, 0, .3)) @ Matrix.Rotation(math.pi / 2, 4, "X"); bpy.context.scene.collection.objects.link(o)
def islet(x, y, kind, R=19):
    b = Build("isle"); b.push(x, y, 0); r = random.Random(int(x * 7 + y)); P = [(math.cos(t) * R * (1 + .08 * math.sin(t * 3 + x)), math.sin(t) * R * .8 * (1 + .08 * math.cos(t * 2 + y))) for t in [6.283 * i / 30 for i in range(30)]]
    b.slab(concrete("#b8b0a2"), P, -4, .25); b.slab(grass(), [(a * .9, c * .9) for a, c in P], .25, .4); {"abc": abc, "books": books, "globe": globe}[kind](b); b.done(.05); return P
def _grass(g):
    p = g.pos(); n = g.noise(3, 6, .7, p); s = bsdf(g, Base_Color=g.ramp(n, (.3, "#2c4f1c"), (.7, "#6d8f33")), Roughness=.95, Normal=g.bump(g.noise(40, 4, .7, p), .05)); g.out(s.outputs[0])
def grass(): return material("grass", _grass)

def ground(b, far=True):
    """The plaza, the street to the harbour, its pavements and the sea around."""
    T = tiles(); A = asphalt()
    b.box(A, (0, 30, -.15), (180, 176, .3)); q = tiles("#b7a48c", "#94806a", .3, .15, .5)
    b.box(q, (0, -6, .06), (64, 31, .12)); b.box(tiles("#cfc7bb", "#c0b7aa", 1.2, 1.2), (0, -6, .066), (13, 31, .12))
    for sx in (-1, 1): b.box(T, (sx * 9.0, 41, .07), (5.4, 66, .15)); b.box(concrete("#c6c0b4"), (sx * 6.22, 41, .075), (.2, 66, .17))
    for sx in (-1, 1): b.box(T, (sx * 35, 11.2, .07), (46.6, 3.6, .15))
    for x in (0,): 
        for i in range(13): b.pic(paint(), (x, 14 + i * 4.6, 0), .16, 2.2, "t", sink=.006)
    crossing(b, 0, 10.6, 11, 2.6)
    # The quay
    b.box(concrete("#b1a99c", 2.0), (0, 91, -.1), (180, 34, .5)); b.box(concrete("#8f887c"), (0, 108.2, -1.5), (180, .6, 4))
    w = Build("sea"); w.box(water(), (0, 400, -2.2), (3000, 3000, .2)); w.done(0)

PLACES = dict(geometry=(-14.5, 10, 14.6), fractions=(14.6, 10, 18.6), tower=(15.8, 34, 50), division=(-1, 86, 38))
def world(filler=True, close=True, south=False, skyline=True):
    g = Build("ground"); ground(g); g.done(.015, 1)
    # Fractions, at the corner on the right
    b = Build("frac"); b.push(14.8, 13, 0); H = fraction_house(b, shut={1: "half"}); awn(b, -6, 3.5, 2.8, ("#e8e2d5", "#e2542f")); awn(b, 4.6, 3.5, 5.6, ("#e8e2d5", "#e2542f"))
    b.pic(image("n_frac", em=7, rough=.4), (0, -.14, 3.85), 2.6, .76, sink=.02)
    with b.push(-7.5, 6, 0, -math.pi / 2): b.pic(image("three4", "brick", .5), (1.2, 0, 3.6), 9.5, 6.4); b.pic(image("tags1", "brick", .4), (-1, 0, 10), 9, 5.6)
    b.done()
    # Geometry, on the left: the tiger wall, and behind it buildings that are shapes
    b, H = building("tiger", -15.6, 13, 0, 14.4, 12, 3, "pale", shops=False, blank="f", seed=9, over=dict(gh=3.4, fh=3.4, lit=.2)); b.pic(image("tiger", "brick", .35, rough=.6), (0, 0, 6.9), 12.4, 12.4)
    with b.push(7.2, 6, 0, math.pi / 2): b.pic(image("sigma", "brick", .45), (0, 0, 2.6), 6.4, 4.1)
    b.done()
    b = Build("tri"); b.push(-31, 27, 0, .12); triangle_house(b, 18, 31); b.done(.01, 1)
    b = Build("hex"); b.push(-15.5, 43, 0, .3); ngon_tower(b, 6, 7.4, 38, "#c9b6e6"); b.done(.01, 1)
    b = Build("pent"); b.push(-33, 14, 0, .1); ngon_tower(b, 5, 6.6, 20, "#e88f6c", seed=6); b.done(.01, 1)
    # The multiplication tower, and its sign
    b = Build("times"); b.push(15.8, 34, 0); H = times_tower(b); 
    with b.push(0, .5, H + 1): b.box(metal("#20252a", .4, .1), (0, .25, 3.4), (.3, .3, 5)); b.pic(image("n_mult", em=9, rough=.4), (0, 0, 4.4), 6.4, 6.4, sink=.02)
    with b.push(-6.5, 6.5, 0, -math.pi / 2): b.pic(image("seven8", "wall", .4), (-1, -.2, 2.6), 10, 3.6)
    b.done()
    # The harbour
    c = Build("crane"); c.push(5, 90, 0); crane(c); c.done(.03, 1); r = random.Random(12); cols = ["#c8451f", "#0f7f88", "#e0a21c", "#2b4f8f", "#8f2f5c", "#d9d5ca", "#4f7f3a"]
    pr = [prototype(container, k, bevel=.012) for k in cols]
    for i, (x, y, n) in enumerate([(-13, 86, 3), (-13, 89, 2), (-19.4, 86, 4), (-19.4, 89, 3), (-26, 87, 2), (17, 84, 3), (17, 87, 4), (23.4, 85, 2), (30, 86, 3), (-33, 88, 4), (-6.6, 95, 1), (36, 88, 2)]):
        for k in range(n): clone(pr[r.randrange(7)], x + r.random() * .2, y, .16 + k * 2.56)
    if filler:
        P = []
        for i, (st, w, d, f) in enumerate((("red", 15, 12, 4), ("cream", 14, 12, 5), ("rose", 16, 12, 4), ("teal", 13, 12, 5), ("loft", 16, 12, 6), ("white", 15, 12, 7), ("glass", 14, 13, 10))):
            t = bpy.data.collections.new("f"); b, _ = building("f", 0, 0, 0, w, d, f, st, seed=20 + i, tank=i % 3 == 0, blank="", flat=False, awns=[(-w * .3, 3, ("#e8e2d5", ["#d8432e", "#1c8f96", "#e0a21c"][i % 3]))] if st not in ("glass", "white") else None); P.append(b.done(0, coll=t))
        for (k, x, y, a) in ((0, 15.8, 57, -1), (2, -15.8, 62, 1), (1, 16.2, 74, -1), (3, -15.8, 76, 1), (4, 34, 12, 0), (5, 36, 32, 0), (6, 36, 52, 0), (1, 52, 13, 0), (0, 54, 34, 0), (3, 36, 71, 0), (2, 55, 54, 0), (4, 56, 72, 0), (1, -52, 13, 0), (6, -52, 34, 0), (0, -36, 58, 0), (5, -53, 56, 0), (2, -36, 74, 0), (4, -54, 74, 0)):
            rz = {0: 0, 1: math.pi / 2, -1: -math.pi / 2}[a]; clone(P[k], x + (-6 if a == -1 else 6 if a == 1 else 0) , y, 0, rz)
        # South of the plaza, seen from the air and in the glass
        if south:
         for (k, x) in ((5, 0), (0, -18), (2, 18), (4, -36), (1, 36), (3, 53), (6, -53)): clone(P[k], x, -24, 0, math.pi)
         for (k, x) in ((1, 0), (3, -18), (4, 18), (6, 36), (0, -36), (2, 54), (5, -54)): clone(P[k], x, -40, 0, 0)
    # Far towers over the water
    r = random.Random(31)
    for i in range(16 if skyline else 0):
        x = -230 + i * 30 + r.random() * 12; tower("t", x, 250 + r.random() * 90, 0, 14 + r.random() * 8, 14, 40 + r.random() * 85, seed=i, step=4.5).done(0)
    if skyline: s = Build("shore"); s.box(concrete("#7f7a70"), (0, 330, -1), (640, 200, 2.6)); s.done(0)
    if not close: return
    lp = prototype(lamp_post); tr = [prototype(tree, seed=1), prototype(tree, seed=4, h=7.2, n=13000), prototype(tree, seed=8, h=5.6, col=("#5a6a1e", "#c79a2c"))]; gr = prototype(grate); bn = prototype(bench); bi = prototype(bin_); co = prototype(cone); bo = prototype(bollard); pl = prototype(planter)
    for y in (17, 31, 45, 59, 73): clone(lp, 6.8, y, .15, math.pi / 2); clone(lp, -6.8, y + 5, .15, -math.pi / 2)
    for i, y in enumerate((22, 36, 50, 64)): clone(tr[i % 3], 8.2, y, .15, i, 1.0); clone(gr, 8.2, y, .15); clone(tr[(i + 1) % 3], -8.2, y + 3, .15, i * 2, 1.0); clone(gr, -8.2, y + 3, .15)
    for i, (x, y, q) in enumerate(((24.5, 5.5, 1.0), (-24.4, 7.5, 1.0), (30, -2, 1), (-30, -3, 1), (13.8, -4.5, .95), (-14.6, -7.6, .9))): clone(tr[i % 3], x, y, .12, i * 1.7, q); clone(gr, x, y, .12)
    for x in (-5.4, -3.6, 3.6, 5.4): clone(bo, x, 8.9, .12)
    clone(bn, 9.6, 2.6, .12, -.4); clone(bi, 11.4, 3.2, .12); clone(pl, 5.7, 4.6, .12, .1); clone(pl, 9.4, 10.6, .15); clone(pl, 20.8, 10.4, .15); clone(lp, 6.3, 1.2, .12, math.pi * .75); clone(lp, -6.6, 6.3, .12, -math.pi * .8)
    s = Build("post"); s.push(-1.9, 4.2, .12); signpost(s); s.done(.006)
    s = Build("ramp"); s.push(-7.2, -3.4, .12, 0); ramp(s, 4.6, 1.5)
    with s.push(1.2, 2.3, 0, math.pi / 2): s.pic(image("brainy", "wall", .3), (0, 0, .74), 3.3, 1.5)
    s.done(.01)
    s = Build("sc"); s.push(4.6, -.6, .12, .9); scooter(s); s.pop(); s.push(5.3, -.2, .12, .75); scooter(s, "#ff4f7a"); s.done(.004)
    s = Build("str"); strings(s, (-7.4, 13, 10), (7.1, 12, 9.4), 16, .9); strings(s, (-7.4, 24, 9), (7.1, 26, 9.6), 14, .9); strings(s, (-7.4, 15, 8), (7.2, 22, 10.6), 14, .8); s.done(0)
    clone(co, 3.9, 13.6, 0); clone(co, 5.0, 14.4, 0)
def light_day(s=5.2, elev=23, rot=214, clouds=.6, **k): K.sky(elev, rot, clouds, .15, s, "#ffb873", 1.6, **k)
