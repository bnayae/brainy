"""The city of the future: every neighbourhood has an architecture of its own, taken from what is learned there."""
import kit as K
from kit import *
from city import ramp, drone, signpost, globe, sand, grass, shallow
import numpy as np
TAU = 2 * math.pi

# ---- Materials
def pearl(col="#eceef0", rough=.28): return metal(col, rough, .04, 0.0)
def gold(): return plain("#d9a441", .22, 1.0, coat=.4)
def led(col="#35f0ff", p=7): return light(col, p)
def bulb(col, p): return material('bulb', K._plain, col, .5, 0.0, 0.0, p, 0.0, .5)
def _fall(g):
    uv = g.uv(); mp = g.n("Mapping", Vector=uv); mp.inputs["Scale"].default_value = (2.6, .10, 1); n = g.noise(2.2, 7, .68, mp.outputs[0], .6)
    s = bsdf(g, Base_Color=g.ramp(n, (.3, "#6fc7d6"), (.62, "#f4fdff")), Roughness=.25, Alpha=g.ramp(n, (.26, .35), (.5, .96)), Normal=g.bump(n, .08)); g.set(s.inputs["Emission Color"], g.ramp(n, (.3, "#1b6f80"), (.7, "#dff8ff"))); s.inputs["Emission Strength"].default_value = .28; g.out(s.outputs[0])
def fall(): return material("fall", _fall)
def _cloth(g, a, b, c, lit):
    uv = g.uv(); sp = g.n("SeparateXYZ", Vector=uv); u, v = sp.outputs[0], sp.outputs[1]
    t = g.m("ABSOLUTE", g.m("SUBTRACT", g.m("FRACT", u), .5)); h = g.m("FRACT", g.m("ADD", g.m("MULTIPLY", v, .30), g.m("MULTIPLY", t, .34)))
    k = g.ramp(h, (0.0, a), (.34, b), (.44, c), (.52, a), (.70, "#f3e9d6"), (.78, c), mode="CONSTANT"); k = g.mix(g.ramp(g.noise(1.2, 5, .6, g.pos()), (.35, 0.0), (.8, .4)), k, "#8a7a66", "MULTIPLY")
    s = bsdf(g, Base_Color=k, Roughness=.8, Normal=g.bump(g.noise(90, 2, .5, g.pos()), .004)); tr = g.n("BsdfTranslucent", Color=k); x = g.n("MixShader"); x.inputs[0].default_value = lit; g.set(x.inputs[1], s.outputs[0]); g.set(x.inputs[2], tr.outputs[0]); g.out(x.outputs[0])
def zigzag(a="#d8542f", b="#1d2f45", c="#f0b429", lit=.45): return material("zigzag", _cloth, a, b, c, lit)
def _sail(g, a):
    s = bsdf(g, Base_Color=rgb(a), Roughness=.7, Sheen_Weight=.2); tr = g.n("BsdfTranslucent", Color=rgb(a)); x = g.n("MixShader"); x.inputs[0].default_value = .5; g.set(x.inputs[1], s.outputs[0]); g.set(x.inputs[2], tr.outputs[0]); g.out(x.outputs[0])
def sail(a): return material("sail", _sail, a)
def _jelly(g, a, p):
    f = g.n("LayerWeight", Blend=.35).outputs[1]; t = g.n("BsdfTransparent", Color=g.mix(.5, a, "#ffffff")); s = bsdf(g, Base_Color=rgb(a), Roughness=.08, Coat_Weight=1.0); s.inputs["Emission Color"].default_value = rgb(a); s.inputs["Emission Strength"].default_value = p; x = g.n("MixShader"); g.set(x.inputs[0], g.m("ADD", .22, g.m("MULTIPLY", f, .75))); g.set(x.inputs[1], t.outputs[0]); g.set(x.inputs[2], s.outputs[0]); g.out(x.outputs[0])
def jelly(a="#6fe0c0", p=.35): return material("jelly", _jelly, a, p)
def _rock(g):
    p = g.pos(); n = g.noise(.55, 9, .68, p); mp = g.n("Mapping", Vector=p); mp.inputs["Scale"].default_value = (.4, .4, 2.2); s_ = g.noise(1.0, 5, .6, mp.outputs[0])
    c = g.mix(s_, g.ramp(n, (.3, "#7a6a5c"), (.7, "#d8c4a6")), "#a98a6a", "SOFT_LIGHT"); s = bsdf(g, Base_Color=c, Roughness=.92, Normal=g.bump(g.m("ADD", n, g.m("MULTIPLY", s_, .5)), .35)); g.out(s.outputs[0])
def rock(): return material("rock", _rock)
def snow(): return plain("#f4f8fc", .75, sheen=.2)
def paving(): return tiles("#d8d0c3", "#c4baab", 1.2, 1.2)

# ---- Curved things
def surf(b, mat, f, nu, nv, group="r", win=None, skip=None, su=1.0, sv=1.0):
    P = [[f(i / nu, j / nv) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            if skip and skip(i / nu, j / nv): continue
            q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]; b.face(mat, q, [(i / nu * su, j / nv * sv), ((i + 1) / nu * su, j / nv * sv), ((i + 1) / nu * su, (j + 1) / nv * sv), (i / nu * su, (j + 1) / nv * sv)], win=win(i, j) if win else None, group=group)
    return P
def dark(r, t=(.02, .05, .07)): k = .5 + r.random() * 1.7; return tuple(x * k for x in t) + (0,)
def lit(r, p, t=(.02, .05, .07)): return (*r.choice(WARM), .5 + r.random() * .5) if r.random() < p else dark(r, t)
def shell(b, f, nu, nv, frame, r, p=.2, w=.07, tint=(.02, .06, .08), mat=None, bars=(1, 1), skip=None):
    """A curved glass skin with bars along its lines."""
    P = surf(b, mat or glass(), f, nu, nv, "flat", lambda i, j: lit(r, p, tint), skip)
    for i in range(nu + 1):
        if i % bars[0] == 0:
            for j in range(nv):
                if not (skip and (skip(min(i, nu - 1) / nu, j / nv))): b.cyl(frame, P[i][j], P[i][j + 1], w, n=6, caps=False)
    for j in range(nv + 1):
        if j % bars[1] == 0:
            for i in range(nu):
                if not (skip and skip(i / nu, min(j, nv - 1) / nv)): b.cyl(frame, P[i][j], P[i + 1][j], w, n=6, caps=False)
    return P
def disc(b, mat, c, R, n=48, z=0, group="flat"): P = [(c[0] + math.cos(t) * R, c[1] + math.sin(t) * R, z) for t in [TAU * i / n for i in range(n)]]; b.face(mat, P, [(p[0], p[1]) for p in P], group=group)
def ring(b, mat, c, R0, R1, z0, z1, n=56, group="b"):
    for i in range(n):
        a, d = TAU * i / n, TAU * (i + 1) / n; p = lambda R, t, z: (c[0] + math.cos(t) * R, c[1] + math.sin(t) * R, z)
        b.face(mat, [p(R0, a, z1), p(R1, a, z1), p(R1, d, z1), p(R0, d, z1)], [p(R0, a, 0)[:2], p(R1, a, 0)[:2], p(R1, d, 0)[:2], p(R0, d, 0)[:2]], group="rr")
        for R, s in ((R1, 1), (R0, -1)): q = [p(R, a, z0), p(R, d, z0), p(R, d, z1), p(R, a, z1)]; b.face(mat, q if s > 0 else q[::-1], [(R * a, z0), (R * d, z0), (R * d, z1), (R * a, z1)], group="r")
def leaves(b, c, rad, n, r, col=("#2d5a24", "#86ad3a"), s=.13):
    L = leaf(*col)
    c_ = lambda x: max(-1.25, min(1.25, x))
    for i in range(n): v = Vector((c_(r.gauss(0, .8)), c_(r.gauss(0, .8)), abs(c_(r.gauss(0, .7))))) * .45; K.one_leaf(b, L, (c[0] + v.x * rad[0], c[1] + v.y * rad[1], c[2] + v.z * rad[2]), s * (.7 + r.random() * .7), r)
def palm(b, h=7, seed=1):
    r = random.Random(seed); P = [Vector((math.sin(t * 1.3) * h * .10, 0, h * t)) for t in [i / 9 for i in range(10)]]
    for i, (p, q) in enumerate(zip(P, P[1:])): b.cyl(bark(), p, q, .19 - i * .009, .16 - i * .008, n=12, caps=False)
    L = leaf("#2f6a2a", "#7fae3e"); top = P[-1]
    for k in range(17):
        a = TAU * k / 17 + r.random() * .3; up = .9 - (k % 3) * .55; ln = 2.7 + r.random() * .6; pts = [top + Vector((math.cos(a) * ln * t, math.sin(a) * ln * t, up * t * 1.3 - 2.3 * t * t)) for t in [i / 9 for i in range(10)]]; side = Vector((-math.sin(a), math.cos(a), 0))
        for i in range(1, 9):
            for s in (-1, 1):
                p, q = pts[i], pts[i + 1]; w = .75 * math.sin(math.pi * min(1, i / 9 + .12)); e = side * s * w + Vector((0, 0, -.28 * w)); u = r.random(); b.face(L, [p, q, q + e * .9 + (q - p) * .8, p + e + (q - p) * .8], win=(u, u, u, 1), group="flat")

# ---- Geometry
def hive(b, R=8, H=25, k=22, seed=1, cols=("#e8a72c", "#f3d38a", "#f6efe0")):
    """A tower of six-sided cells, like a honeycomb."""
    r = random.Random(seed); n = int(H / 2.1); a = H / n / 1.5; rad = lambda z: R * math.sqrt(max(.05, 1 - ((min(z, H) / H - .22) / .83) ** 2)); inner = plain("#3a2510", .6)
    surf(b, inner, lambda u, v: (math.cos(u * TAU) * (rad(v * H) - .1), math.sin(u * TAU) * (rad(v * H) - .1), v * H), 48, 24)
    for j in range(n + 1):
        zc = j * 1.5 * a + a * .3
        for i in range(k):
            th = (i + .5 * (j % 2)) * TAU / k; d = .35 + r.random() * .75; hx = TAU / k / 2; M = metal(r.choice(cols), .3, .05)
            Q = [(0, 1), (-1, .5), (-1, -.5), (0, -1), (1, -.5), (1, .5)]
            def P(s, dep): return [(math.cos(th + x * hx * s) * (rad(max(0, zc + y * a * s)) + dep), math.sin(th + x * hx * s) * (rad(max(0, zc + y * a * s)) + dep), max(0, zc + y * a * s)) for x, y in Q]
            o0, o1, i1, i0 = P(.97, -.1), P(.97, d), P(.80, d), P(.78, d - .5)
            for m in range(6):
                q = (m + 1) % 6; b.face(M, [o1[m], o1[q], i1[q], i1[m]], group="flat"); b.face(M, [o0[q], o1[q], o1[m], o0[m]][::-1], group="flat"); b.face(M, [i1[m], i1[q], i0[q], i0[m]], group="flat")
            b.face(glass(), i0, win=lit(r, .42, (.05, .035, .012)), group="flat")
            if r.random() < .10: leaves(b, (math.cos(th) * (rad(zc) + d), math.sin(th) * (rad(zc) + d), zc - a * .62), (1.0, 1.0, .8), 60, r)
    z = n * 1.5 * a + a; surf(b, metal(cols[0], .3, .05), lambda u, v: (math.cos(u * TAU) * rad(H) * math.cos(v * 1.57), math.sin(u * TAU) * rad(H) * math.cos(v * 1.57), z + math.sin(v * 1.57) * 1.6), 40, 8); b.cyl(steel(), (0, 0, z + 1.4), (0, 0, z + 6), .07, .02, n=8)
def pyramid(b, s=22, h=17, seed=2, n=8, tint=(.015, .08, .10)):
    """A glass pyramid of small triangles, whose top floats."""
    r = random.Random(seed); G = gold(); c = [(-s / 2, -s / 2), (s / 2, -s / 2), (s / 2, s / 2), (-s / 2, s / 2)]; cut = .84
    for m in range(4):
        A, B = Vector((*c[m], 0)), Vector((*c[(m + 1) % 4], 0)); T = Vector((0, 0, h)); rows = int(n * cut)
        pt = lambda i, j: A.lerp(T, j / n) + (B - A) * (i / n)
        for j in range(rows):
            for i in range(n - j):
                p, q, t = pt(i, j), pt(i + 1, j), pt(i, j + 1); door = m == 0 and j == 0 and abs(i + .5 - n / 2) < 1.0
                b.face(glass(), [p, q, t], win=(1, .55, .22, 1) if door else lit(r, .16, tint), group="flat"); b.cyl(G, p, t, .07, n=6, caps=False); b.cyl(G, q, t, .07, n=6, caps=False); b.cyl(G, p, q, .07, n=6, caps=False)
                if i < n - j - 1: b.face(glass(), [q, pt(i + 1, j + 1), t], win=lit(r, .12, tint), group="flat")
    z = h * rows / n; k = s * (1 - rows / n) / 2; b.box(led("#ffe08a", 9), (0, 0, z + .12), (k * 1.7, k * 1.7, .12)); 
    for m in range(4): A, B = c[m], c[(m + 1) % 4]; q = k * .96 / (s / 2); b.face(G, [(A[0] * q, A[1] * q, z + 1.3), (B[0] * q, B[1] * q, z + 1.3), (0, 0, h + 1.5)], group="flat")
    b.face(G, [(x * k * .96 / (s / 2), y * k * .96 / (s / 2), z + 1.3) for x, y in c[::-1]], group="flat"); b.box(concrete("#d6cfc2"), (0, 0, -.05), (s + 1.6, s + 1.6, .5))
def tipi(b, r0=4.6, h=10, pal=("#d8542f", "#1d2f45", "#f0b429"), seed=1):
    """A great tent on poles, lit from inside."""
    n = 12; M = zigzag(*pal); W = wood("#5a3a22", "#a87548"); door = .055
    f = lambda u, v: (lambda t, q: (math.sin(t) * q, -math.cos(t) * q, v * h * .92))(u * TAU, r0 * (1 - v * .92) * (1 - .055 * abs(math.sin(u * n * math.pi))))
    surf(b, M, f, 96, 24, skip=lambda u, v: min(u, 1 - u) < door * (1 - v / .5) if v < .5 else False, su=n, sv=h * .33)
    for i in range(n): t = TAU * i / n; d = Vector((math.sin(t) * r0, -math.cos(t) * r0, 0)); e = Vector((0, 0, h)); b.cyl(W, d, d + (e - d) * 1.22, .09, .05, n=8)
    disc(b, wood(), (0, 0), r0 * .96, z=.06); b.cyl(light("#ffb35c", 26), (0, 0, .3), (0, 0, 1.2), .35, .2, n=16); b.box(plain("#7a2230", .9), (0, .4, .09), (r0, r0 * .8, .03))
def geodome(b, R=8, seed=3, inside=True, tint=(.02, .07, .07)):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=R); W = pearl(); r = random.Random(seed)
    for f in bm.faces:
        q = [v.co for v in f.verts]
        if min(p.z for p in q) < -.4: continue
        if r.random() < .78: b.face(clear(), q, group="flat")
        else: b.face(glass(), q, win=dark(r, tint), group="flat")
    for e in bm.edges:
        p, q = e.verts[0].co, e.verts[1].co
        if min(p.z, q.z) > -.4: b.cyl(W, p, q, .075, n=6, caps=False)
    bm.free(); ring(b, pearl(), (0, 0), R - .1, R + .5, -.1, .5)
    if inside: tree(b, R * .85, seed, 5000, R * .30); leaves(b, (0, 0, .1), (R * 1.1, R * 1.1, 1.2), 1200, r)
def twist(b, n=4, s=8.5, H=42, turn=1.7, seed=4, fh=3.3, col="#eef0f2", tint=(.02, .05, .08), taper=.25):
    """A tower whose floors turn a little on each other."""
    r = random.Random(seed); k = int(H / fh); W = pearl(col); F = metal("#20272d", .3, 0.0)
    def P(j, q, sc=1.0): a = turn * j / k; R = s * (1 - taper * (j / k) ** 1.5) * sc; return [(math.cos(a + TAU * (i + .5) / n) * R, math.sin(a + TAU * (i + .5) / n) * R, q) for i in range(n)]
    for j in range(k):
        z = j * fh; b.slab(W, [p[:2] for p in P(j, 0, 1.09)], z + fh - .42, z + fh, group="b"); lo, hi = P(j, z), P(j, z + fh - .42); m = max(3, round(s * 1.41 / 1.7)) if n == 4 else 4
        for i in range(n):
            A, B, C, D = [Vector(x) for x in (lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i])]
            for t in range(m): p, q = A.lerp(B, t / m), A.lerp(B, (t + 1) / m); b.face(glass(), [p, q, D.lerp(C, (t + 1) / m), D.lerp(C, t / m)], win=lit(r, .22, tint), group="flat"); b.cyl(F, p, D.lerp(C, t / m), .05, n=5, caps=False)
        if j % 5 == 4: [leaves(b, (p[0] * .97, p[1] * .97, z + fh), (1.6, 1.6, 1.4), 70, r) for p in P(j, 0, 1.0)]
def mobius(b, R=11, w=5.2, seed=5, col="#f2f3f5"):
    """A building on a band with one side: walk along it and you come back upside down."""
    r = random.Random(seed); W = pearl(col)
    def f(u, v): t = u * TAU - math.pi / 2; q = (v - .5) * w; k = R + q * math.cos(u * math.pi); return (math.cos(t) * k, q * math.sin(u * math.pi), math.sin(t) * k + R + w * .5 - .6)
    shell(b, f, 72, 5, W, r, .3, .09, (.03, .04, .09), bars=(1, 1))
    for v in (0, 1): b.pipe(W, [f(i / 120, v) for i in range(121)], .34, n=12); 
    for v in (.055, .945): b.pipe(led("#c86bff", 7), [Vector(f(i / 120, v)) for i in range(121)], .07, n=6)
def tipcube(b, s=8, seed=6, col="#ff6a3c"):
    """A cube that stands on its corner."""
    r = random.Random(seed); b.cyl(pearl(), (0, 0, 0), (0, 0, 3.6), 1.5, .8, n=6); F = plain(col, .3, coat=.6)
    M0 = b.M.copy(); b.M = b.M @ Matrix.Translation((0, 0, 3.0 + s * .866)) @ Matrix.Rotation(math.atan(math.sqrt(.5)) , 4, "Y") @ Matrix.Rotation(math.pi / 4, 4, "X"); b.box(F, (0, 0, 0), (s, s, s))
    for ax in ("Z", "X"):
        for q in range(4):
            if ax == "X" and q % 2 == 0: continue
            M1 = b.M.copy(); b.M = b.M @ Matrix.Rotation(q * math.pi / 2, 4, ax)
            for i in range(3):
                for j in range(3): x, z = (i - 1) * s * .30, (j - 1) * s * .30; b.face(glass(), [(x - .9, -s / 2 - .05, z - .9), (x + .9, -s / 2 - .05, z - .9), (x + .9, -s / 2 - .05, z + .9), (x - .9, -s / 2 - .05, z + .9)], win=lit(r, .35), group="flat"); [b.box(pearl(), (x + sx * .95, -s / 2 - .06, z), (.12, .16, 2.0)) or b.box(pearl(), (x, -s / 2 - .06, z + sx * .95), (2.0, .16, .12)) for sx in (-1, 1)]
            b.M = M1
    b.M = M0

# ---- Fractions
def tiled(b, x0, x1, y0, z0, y1, z1, col="#b5532f"):
    """A slope of clay tiles from the eave (y0, z0) up to the ridge (y1, z1)."""
    M = metal(col, .75, .3); L = math.hypot(y1 - y0, z1 - z0); n = max(1, round((x1 - x0) / .30)); a, c = Vector((0, y0, z0)), Vector((0, y1, z1)); up = Vector((0, -(z1 - z0), (y1 - y0))).normalized() * (1 if y1 > y0 else -1); m = int(L / .42)
    b.face(M, [(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], group="flat")
    for i in range(n):
        x = x0 + (i + .5) * (x1 - x0) / n
        for j in range(m): p, q = a.lerp(c, j / m), a.lerp(c, (j + 1.08) / m); b.cyl(M, (x, p.y + up.y * .05, p.z + up.z * .05), (x, q.y + up.y * .02, q.z + up.z * .02), .155, .13, n=8, caps=False)
def half_house(b, w=6.0, d=9.0, floors=2, wallc="#d8b487", seed=1, paper=("#5b8f8a", "#c9655a", "#d9a441")):
    """Half of an old house, open where it broke. The break is at x = 0 and the house goes to +x."""
    r = random.Random(seed); gh, fh = 3.7, 3.3; H = gh + fh * floors; W = plaster(wallc, .75); T = concrete("#e6dac2"); o = dict(wall=W, trim=T, frame=plain("#f1ece0", .5), win="two", ww=.44, wh=.58, bay=2.9, ac=0, gh=gh, fh=fh, noshop=True, lit=.35, band=True)
    G = plain("#2f6f5e", .6)
    with b.push(w / 2 + .15, 0, 0): wall(b, w - .3, floors, o, False, r)
    with b.push(w / 2 + .15, d, 0, math.pi): wall(b, w - .3, floors, o, False, r)
    with b.push(w, d / 2, 0, math.pi / 2): wall(b, d, floors, o, False, r)
    n = max(1, round((w - .3) / 2.9)); bw = (w - .3) / n
    for f in range(-1, floors):                                                  # shutters
        z = gh + f * fh + fh * .24
        for i in range(n):
            x = .3 + (i + .5) * bw
            for s in (-1, 1): b.box(G, (x + s * (bw * .22 + .34), -.07, z + fh * .29), (.58, .06, fh * .58)); [b.box(G, (x + s * (bw * .22 + .34), -.11, z + .2 + q * .2), (.5, .03, .05)) for q in range(int(fh * .58 / .2) - 1)]
    for f in range(floors + 1):                                                  # the floors, and the rooms on them
        z = 0.0 if f == 0 else gh + (f - 1) * fh; h = gh if f == 0 else fh
        b.box(wood("#5a3a22", "#a87548"), (w / 2 + .1, d / 2, z - .02), (w - .5, d - .5, .16)); b.box(plain(paper[f % 3], .85), (w - .45, d / 2, z + h / 2), (.05, d - .8, h - .2)); b.box(plain(paper[f % 3], .85), (w / 2, d - .45, z + h / 2), (w - .8, .05, h - .2)); b.box(plain(paper[f % 3], .85), (w / 2, .46, z + h / 2), (.02, .02, h - .2))
        for q in range(9): b.cyl(metal("#6b4a35", .6, .6), (.05, .8 + q * (d - 1.6) / 8, z - .04), (-.25 - r.random() * .5, .8 + q * (d - 1.6) / 8 + r.random() * .1, z - .08 - r.random() * .15), .02, n=6)
        b.cyl(plain("#1b1b1b", .5), (w * .5, d / 2, z + h - .1), (w * .5, d / 2, z + h - .8), .012, n=5); b.cyl(light("#ffc27a", 20), (w * .5, d / 2, z + h - 1.0), (w * .5, d / 2, z + h - .8), .24, .08, n=18)
        k = r.random(); C = plain(r.choice(["#c43f74", "#1c8f96", "#f2c23c", "#4a5fc0"]), .85, sheen=.3)
        b.box(C, (w * .62, d * .62, z + .42), (1.5, 2.2, .35), group="soft"); b.box(plain("#f2ede2", .8), (w * .62, d * .62 + .8, z + .66), (1.2, .5, .16), group="soft"); b.box(wood(), (w * .8, d * .22, z + 1.0), (.5, 1.3, 1.8)); b.box(plain("#e9dcc0", .6), (w - .5, d * .45, z + 1.9), (.05, 1.0, .8))
    # The broken edge
    for y0 in (.2, d - .2):
        z = 0
        while z < H: hh = .16 + r.random() * .34; q = r.random() * .75; b.box(W if r.random() < .6 else brick("#9a5a40", "#7a4030"), (.3 - q / 2, y0, z + hh / 2), (q + .1, .4, hh)); z += hh
    zr = H + d * .36; tiled(b, .0, w + .45, -.45, H - .1, d / 2, zr); tiled(b, .0, w + .45, d + .45, H - .1, d / 2, zr); b.box(T, (w / 2, 0, H - .1), (w, .5, .22)); b.box(T, (w / 2, d, H - .1), (w, .5, .22))
    b.face(W, [(w - .02, 0, H), (w - .02, d, H), (w - .02, d / 2, zr - .06)], [(0, H), (d, H), (d / 2, zr)], group="flat")
    for q in range(5): x = .1 + q * (w - .2) / 4; [b.cyl(wood(), (x, y, H), (x, d / 2, zr - .15), .07, n=6) for y in (0, d)]
    for s in (0, 1): b.box(brick("#9a5a40", "#7a4030"), (w * .7, d * .3 + s * 0, zr - .6), (.8, .8, 1.8))
def split_house(b, gap=2.6, lean=.085, seed=1, wallc="#d8b487", w=6.0, d=9.0, floors=2):
    with b.push(gap / 2, 0, 0, 0, 0, lean): half_house(b, w, d, floors, wallc, seed)
    with b.push(-gap / 2, d, 0, math.pi, 0, lean): half_house(b, w, d, floors, wallc, seed + 1)
    r = random.Random(seed + 5); P = []; Q = []
    for i in range(13): y = -3 + i * (d + 6) / 12; k = gap * .30 * (1 - abs(i / 6 - 1) ** 3) + .1; P.append((-k + (r.random() - .5) * .5, y)); Q.append((k + (r.random() - .5) * .5, y))
    b.face(plain("#0d1418", .8), [(x, y, .035) for x, y in P + Q[::-1]], group="flat"); b.pipe(led("#35f0ff", 14), [((p[0] + q[0]) / 2, p[1], .07) for p, q in zip(P, Q)], .09, n=6)
    for i in range(46): s = .10 + r.random() * .34; z = r.random() ** 1.5 * (3.7 + 3.3 * floors); b.box(r.choice([plaster(wallc, .75), brick("#9a5a40", "#7a4030"), wood()]), ((r.random() - .5) * (gap * .7 + z * .12), .5 + r.random() * (d - 1), z + .4), (s, s * .7, s * .5), (r.random() * 3, r.random() * 3, 0))
    for s in (-1, 1):                                                           # the bridge between the halves
        pass
    z = 3.7; b.box(wood(), (0, d * .5, z + .08), (gap + 1.4, 1.3, .1)); [b.pipe(steel(), [(-gap / 2 - .6, d * .5 + s * .6, z + 1.05), (gap / 2 + .6, d * .5 + s * .6, z + 1.05)], .025, n=6) for s in (-1, 1)]
def quarters(b, s=5.4, d=7.5, gap=.9, seed=3):
    """One house in four equal parts. The upper ones hover."""
    r = random.Random(seed)
    for (sx, up, col, dz, dx) in ((-1, 0, "#ff6a3c", 0, 0), (1, 0, "#ffc21f", 0, 0), (-1, 1, "#19b5bd", 1.0, -.15), (1, 1, "#8a4fe0", 2.6, .7)):
        x = sx * (s / 2 + gap / 2) + dx; z = up * s + dz; C = plain(col, .3, coat=.5); W = plaster("#f1eee6", .35)
        b.box(W, (x, d / 2, z + s / 2), (s, d, s)); b.box(C, (x - sx * (s / 2 + .02), d / 2, z + s / 2), (.12, d + .02, s + .02)); b.box(C, (x, d / 2, z + (s + .02 if not up else -.02)), (s + .02, d + .02, .12))
        for i in range(2):
            for j in range(2): q, t = x + (i - .5) * s * .46, z + s * (.30 + j * .42); b.box(C, (q, -.02, t), (1.7, .12, 1.7)); b.face(glass(), [(q - .72, -.10, t - .72), (q + .72, -.10, t - .72), (q + .72, -.10, t + .72), (q - .72, -.10, t + .72)], win=lit(r, .5), group="flat"); b.box(W, (q, -.09, t), (.07, .05, 1.44)); b.box(W, (q, -.09, t), (1.44, .05, .07))
        if up:
            h = s * .62; pts = [(x - s / 2, z + s), (x + s / 2, z + s), (x - sx * s / 2, z + s + h)]; b.prism(W, pts if sx > 0 else [pts[0], pts[1], pts[2]], 0, d); a = math.atan2(h, s) * sx; M = metal("#2b3440", .4, .1); L = math.hypot(s, h) + .5; b.box(M, (x + .1 * sx, d / 2, z + s + h / 2 + .16), (L, d + .7, .2), (0, a, 0)); b.box(C, (x - sx * (s / 2 + .02), d / 2, z + s + h / 2), (.12, d + .02, h))
            b.box(led(col, 6), (x, d / 2, z - .22), (s * .7, d * .7, .05))
        b.pic(image("l_q", em=1.2, rough=.4), (x + sx * s * .0, -.14, z + s * .53), .95, .95)
def thirds(b, w=11, d=9, seed=4):
    """A new building: a third of it is done, and light shows where the rest will be."""
    r = random.Random(seed); fh = 3.4; fl = 2; h = fh * fl; Cn = concrete("#b9b3a8"); S = metal("#c8451f", .5, .5)
    o = dict(wall=plaster("#eceae3", .3), trim=None, frame=metal("#1d2226", .35, 0.0), win="two", ww=.78, wh=.72, bay=2.75, ac=0, deep=.3, gh=fh, fh=fh, noshop=True, lit=.5, sill=.14)
    for (ww, M) in ((w, (0, 0, 0)), (d, (w / 2, d / 2, math.pi / 2)), (d, (-w / 2, d / 2, -math.pi / 2))):
        with b.push(M[0], M[1], 0, M[2]): wall(b, ww, fl - 1, o, False, r)
    for i in range(4): x = -w / 2 + (i + .5) * w / 4; b.box(plain(["#ff6a3c", "#ffc21f", "#19b5bd", "#8a4fe0"][i], .35, coat=.5), (x, -.35, fh + .16), (w / 4 - .5, .75, .12)); leaves(b, (x, -.45, fh + .25), (1.6, .5, .7), 60, r)
    b.box(plain("#151210", .9), (0, d / 2, h / 2), (w - 1, d - 1, h - .3)); b.box(Cn, (0, d / 2, h + .15), (w + .4, d + .4, .32))
    for k in range(1, 3):
        for f in range(fl):
            z = h * k + f * fh + .3
            for i in range(5):
                for y in (.3, d / 2, d - .3): b.box(Cn if k == 1 else S, (-w / 2 + .25 + i * (w - .5) / 4, y, z + fh / 2), (.36 if k == 1 else .2, .36 if k == 1 else .2, fh))
            if not (k == 2 and f == 1): b.box(Cn if k == 1 else steel(), (0, d / 2, z + fh - .1), (w, d, .24 if k == 1 else .08))
        z = h * k + .35; E = led("#35f0ff" if k == 1 else "#ff5fb0", 7); X, Y = w / 2 + .5, d + .5
        for zz in (z, z + h - .1): b.pipe(E, [(-X, -.5, zz), (X, -.5, zz), (X, Y, zz), (-X, Y, zz), (-X, -.5, zz)], .05, n=6)
        for (x, y) in ((-X, -.5), (X, -.5), (X, Y), (-X, Y)): b.cyl(E, (x, y, z), (x, y, z + h), .05, n=6)
    for i in range(6):                                                          # scaffolding
        x = -w / 2 - 1.3; y = i * d / 5; b.cyl(steel(), (x, y, 0), (x, y, h * 2.3), .035, n=6); b.cyl(steel(), (x + .9, y, 0), (x + .9, y, h * 2.3), .035, n=6)
    for f in range(7): b.box(wood(), (-w / 2 - .85, d / 2, 2.0 + f * 2.1), (.95, d, .05)); [b.pipe(steel(), [(-w / 2 - 1.3, 0, 2.0 + f * 2.1 + q), (-w / 2 - 1.3, d, 2.0 + f * 2.1 + q)], .025, n=5) for q in (.5, 1.0)]
    for (q, z, e) in (("l_t1", h * .5, 0), ): pass
    x, y = w / 2 + 3.4, d * .7; Y_ = metal("#f0b01c", .4, .4); Ht = h * 3 + 9                                 # the tower crane
    for zz in range(int(Ht / 1.6)):
        for (sx, sy) in ((-1, -1), (1, -1), (1, 1), (-1, 1)): b.box(Y_, (x + sx * .6, y + sy * .6, zz * 1.6 + .8), (.14, .14, 1.6))
        for (p, q) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): b.cyl(Y_, (x + p[0] * .6, y + p[1] * .6, zz * 1.6), (x + q[0] * .6, y + q[1] * .6, zz * 1.6 + 1.6), .045, n=5, caps=False); b.cyl(Y_, (x + p[0] * .6, y + p[1] * .6, zz * 1.6), (x + q[0] * .6, y + q[1] * .6, zz * 1.6), .045, n=5, caps=False)
    for i in range(26):
        q = x + 6 - i * 1.1; top = 1.3 if q < x + 1 else .9
        for sy in (-.5, .5): b.cyl(Y_, (q, y + sy, Ht), (q - 1.1, y + sy, Ht), .07, n=5, caps=False); b.cyl(Y_, (q, y + sy, Ht), (q - .55, y, Ht + top), .04, n=5, caps=False); b.cyl(Y_, (q - .55, y, Ht + top), (q - 1.1, y + sy, Ht), .04, n=5, caps=False)
        b.cyl(Y_, (q - .55, y, Ht + top), (q - 1.65, y, Ht + top), .06, n=5, caps=False)
    b.box(Cn, (x + 5, y, Ht - .8), (1.8, 1.2, 1.8)); b.box(plain("#f2efe6", .4), (x - 1.0, y - 1.0, Ht - .7), (1.3, 1.3, 1.6)); xx = x - 12; b.cyl(plain("#222222", .6), (xx, y, Ht), (xx, y, h * 2.5 + 3), .03, n=5); b.box(plain("#ff6a3c", .3, coat=.5), (xx, y, h * 2.5 + 2.4), (2.4, .4, 1.1))
def pie(b, R=7, n=8, on=3, z=.02):
    """A round square in eight equal parts, three of them with water."""
    C = ["#ff6a3c", "#ffc21f", "#19b5bd", "#8a4fe0"]; r = random.Random(3)
    for i in range(n):
        a0, a1 = TAU * i / n, TAU * (i + 1) / n; P = [(0, 0)] + [(math.cos(a0 + (a1 - a0) * t / 8) * R, math.sin(a0 + (a1 - a0) * t / 8) * R) for t in range(9)]; am = (a0 + a1) / 2; o = (math.cos(am) * .12, math.sin(am) * .12); b.slab(tiles(C[i % 4], C[i % 4], .5, .25, .5) if i >= on else shallow("#35bfc0"), [(p[0] + o[0], p[1] + o[1]) for p in P], -.1, z + .06)
        if i < on:
            for k in range(7): a, q = a0 + .1 + r.random() * (a1 - a0 - .2), R * (.35 + r.random() * .55); jet(b, (math.cos(a) * q, math.sin(a) * q, .1), 1.6 + r.random() * 1.6)
    ring(b, concrete("#d8d0c2"), (0, 0), R + .15, R + .7, -.1, .32)

# ---- Water
def jet(b, p, h, r=.05):
    F = fall(); x, y, z = p; b.cyl(F, p, (x, y, z + h), r, r * 1.5, n=8, caps=False); rr = random.Random(int(x * 91 + y * 57 + h * 10))
    for i in range(9): a = rr.random() * 6.28; q = .05 + rr.random() * .28; b.cyl(F, (x + math.cos(a) * q, y + math.sin(a) * q, z + h * (.55 + rr.random() * .45)), (x + math.cos(a) * q * 1.3, y + math.sin(a) * q * 1.3, z + h * (.35 + rr.random() * .4)), .035, .02, n=5)
def arc_jet(b, p, q, h, r=.06, n=14):
    p, q = Vector(p), Vector(q); P = [p.lerp(q, i / n) + Vector((0, 0, h * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
    for i in range(n): b.cyl(fall(), P[i], P[i + 1], r * (1 + i / n), r * (1 + (i + 1) / n), n=7, caps=False)
def fountain(b, R=7.5):
    """The heart of the city: a ball that floats on water."""
    S = concrete("#ddd6ca"); W = shallow("#35bfc0"); ring(b, S, (0, 0), R - .7, R, 0, .62); disc(b, W, (0, 0), R - .6, z=.44); ring(b, led("#35f0ff", 6), (0, 0), R - .74, R - .70, .30, .40)
    surf(b, S, lambda u, v: (math.cos(u * TAU) * (.7 + 3.0 * v ** 1.7), math.sin(u * TAU) * (.7 + 3.0 * v ** 1.7), .3 + v * 1.9), 48, 10); disc(b, W, (0, 0), 3.6, z=2.12)
    surf(b, fall(), lambda u, v: (math.cos(u * TAU) * (3.72 + .35 * v), math.sin(u * TAU) * (3.72 + .35 * v), 2.18 - v * 1.74), 72, 6, su=24, sv=2)
    for i in range(16): a = TAU * i / 16; arc_jet(b, (math.cos(a) * (R - 1), math.sin(a) * (R - 1), .45), (math.cos(a) * 3.0, math.sin(a) * 3.0, 2.1), 2.0)
    b.cyl(fall(), (0, 0, 2.1), (0, 0, 4.4), .55, .9, n=24, caps=False)
    c = (0, 0, 6.0); g_ = plain("#dfe6ee", .06, 1.0); surf(b, g_, lambda u, v: (math.cos(u * TAU) * math.sin(v * math.pi) * 1.75, math.sin(u * TAU) * math.sin(v * math.pi) * 1.75, c[2] - math.cos(v * math.pi) * 1.75), 48, 24)
    for (R_, t, col) in ((2.6, .35, "#ffc21f"), (3.1, -.5, "#35f0ff")): b.pipe(gold() if col == "#ffc21f" else led(col, 6), [(math.cos(a) * R_, math.sin(a) * R_ * math.cos(t), c[2] + math.sin(a) * R_ * math.sin(t)) for a in [TAU * i / 64 for i in range(65)]], .07, n=8)

# ---- The market
def stall(b, col, seed=1):
    """A market stall under a curved sail."""
    r = random.Random(seed); H = 3.1; s = 2.1; M = sail(col); hh = lambda u, v: H + (u - .5) * (v - .5) * 4 * .75
    surf(b, M, lambda u, v: ((u - .5) * 2 * s, (v - .5) * 2 * s, hh(u, v)), 16, 16)
    for u in (0, 1):
        for v in (0, 1): b.cyl(pearl(), ((u - .5) * 2 * s * .97, (v - .5) * 2 * s * .97, 0), ((u - .5) * 2 * s * .97, (v - .5) * 2 * s * .97, hh(u, v)), .05, n=10)
    b.box(wood(), (0, -.9, .45), (3.4, .9, .9)); C = ["#e2542f", "#f2c23c", "#6aa04a", "#c43f74", "#f08a24", "#5b2a9e"]
    for i in range(5):
        x = -1.35 + i * .68; b.box(wood("#8a5a2c", "#d29a58", .1), (x, -.95, 1.0), (.62, .8, .2), (.18, 0, 0)); k = plain(r.choice(C), .4, coat=.3)
        for q in range(16): bead(b, k, (x - .22 + (q % 4) * .15, -1.24 + (q // 4) * .17, 1.12 + (q // 4) * .03), .085)
    b.cyl(light("#ffc27a", 18), (0, 0, H - .75), (0, 0, H - .5), .13, .16, n=14); b.cyl(plain("#222222", .6), (0, 0, H - .5), (0, 0, H), .01, n=5)
    for i in range(3): b.box(plain(r.choice(C), .5), (-1.2 + i * 1.2, 1.2, .3), (.7, .6, .6))
def bead(b, m, c, r_, n=9, k=6): surf(b, m, lambda u, v: (c[0] + math.cos(u * TAU) * math.sin(v * math.pi) * r_, c[1] + math.sin(u * TAU) * math.sin(v * math.pi) * r_, c[2] - math.cos(v * math.pi) * r_), n, k)

# ---- The multiplication table: rows and columns
ROW = ["#ff6a3c", "#ffc21f", "#19b5bd", "#8a4fe0", "#ff4f8f", "#4fbf67", "#3f7fe0", "#f08a24", "#19b5bd", "#8a4fe0"]
def capsules(b, cols=6, rows=7, seed=1, s=2.7, h=2.4, d=3.4, on=None, base=3.2, plants=True, color=None):
    """Rooms in rows and columns. Count a row, count the rows, and you know how many."""
    r = random.Random(seed); D = metal("#1f242a", .4, .1); w = cols * s; W = pearl("#f2f1ed", .32)
    b.box(D, (0, d * .75, base + rows * h / 2), (w - .4, d * .9, rows * h)); b.box(glass() if False else concrete("#cfc8bb"), (0, d * .5, base - .15), (w + .8, d + .6, .4))
    for i in range(cols + 1): x = -w / 2 + i * s; b.box(concrete("#d9d3c8"), (x, .5, base / 2), (.4, .4, base))
    b.box(plain("#141a20", .1, coat=1), (0, d * .6, base / 2), (w - .6, d * .7, base - .3)); b.box(light("#ffc98a", 5), (0, d * .22, base - .5), (w - 1, .08, .12))
    for j in range(rows):
        c = color(j) if color else ROW[j % len(ROW)]; C = plain(c, .3, coat=.6)
        for i in range(cols):
            x = -w / 2 + (i + .5) * s; z = base + (j + .5) * h; o = (r.random() - .5) * .5; y = -.1 + o
            b.box(W, (x, y + d * .3, z), (s - .14, d * .72, h - .14), group="cap"); yf = y + d * .3 - d * .36
            b.cyl(C, (x, yf - .10, z), (x, yf + .12, z), .92, n=36); g_ = on(j, i) if on else None; P = [(x + math.cos(t) * .74, yf - .11, z + math.sin(t) * .74) for t in [TAU * q / 32 for q in range(32)]]; b.face(glass(), P, win=(*g_, 1.0) if g_ else lit(r, .4), group="flat")
            b.box(W, (x, yf - .12, z), (.05, .03, 1.46))
            if plants and r.random() < .16: b.box(C, (x, yf - .32, z - .92), (1.5, .45, .16)); leaves(b, (x, yf - .34, z - .86), (1.3, .4, .8), 70, r)
    b.box(W, (0, d * .5, base + rows * h + .1), (w + .3, d + .2, .3)); leaves(b, (0, d * .5, base + rows * h + .2), (w * .9, d, 1.2), 90 * cols, r)
    return base + rows * h

# ---- Long division: a river that is shared equally
def river_wall(b, w=38, h=15, n=3):
    """The river comes from above and falls into equal parts."""
    W = pearl("#e9ebec", .35); a = .62; R = w / 2 / math.sin(a); cy = -R * math.cos(a)
    def f(u, v): t = (u - .5) * 2 * a; q = R + 2.4 * (1 - v) ** 2; return (math.sin(t) * q, cy + math.cos(t) * q * 1.0 - 4.5 * (1 - v) ** 2 * 0 - 0, v * h)
    P = lambda t, q, z: (math.sin(t) * q, cy + math.cos(t) * q, z)
    surf(b, concrete("#e4dfd4", 2.4), lambda u, v: P((u - .5) * 2 * a, R - 3.2 * (1 - v) ** 1.8, v * h), 60, 14, su=w, sv=h)
    seg = 2 * a / n
    for i in range(n):
        c = -a + (i + .5) * seg; k = seg * .27
        for s in (-1, 1): b.box(W, P(c + s * (k + .02), R - .4, h + .6), (1.0, 3.6, 3.0), (0, 0, -(c + s * k)))
        g_ = lambda u, v, c=c, k=k: (lambda v2: P(c + (u - .5) * 2 * k, R - .5 - 2.6 * min(1, v2 * 1.6) ** .5 - 1.2 * v2, h + .35 - (h + .8) * v2 ** 1.6))(v)
        surf(b, fall(), g_, 26, 16, su=9, sv=5); q = P(c, R - 4.9, 0); disc(b, plain("#f3fbff", .8), q, 2.3, z=.06); r = random.Random(i)
        for m in range(40): t = r.random() * 6.28; e = r.random() * 2.8; bead(b, plain("#f3fbff", .7), (q[0] + math.cos(t) * e, q[1] + math.sin(t) * e, .1 + r.random() * .9), .10 + r.random() * .16, 7, 5)
        b.pic(image("n_div", em=3, rough=.4), (P(c, R - .2, h + 2.9)), 2.2, 2.2) if False else None
    surf(b, shallow("#35bfc0"), lambda u, v: P((u - .5) * 2 * a, R - .3 + v * 7, h + .4), 40, 3, "flat")
    for i in range(n + 1): t = -a + i * seg; p = P(t, R - .2, 0); H = h + 7; b.box(W, (p[0], p[1], H / 2), (2.0, 3.0, H), (0, 0, -t)); surf(b, W, lambda u, v, p=p, H=H: (p[0] + math.cos(u * TAU) * math.sin(v * 1.57 + 1.57) * 1.9, p[1] + math.sin(u * TAU) * math.sin(v * 1.57 + 1.57) * 1.9, H + math.sin(v * 1.57) * 2.4), 28, 8); b.box(led("#35f0ff", 6), (p[0], p[1] - 1.55, H * .5), (.10, .06, H * .8))
    b.pipe(steel(), [P((u / 40 - .5) * 2 * a, R - .1, h + 2.2) for u in range(41)], .05, n=6)

# ---- DNA
BASE = [("#ff5a4a", "#ffc21f"), ("#35c46a", "#3f8fff"), ("#ffc21f", "#ff5a4a"), ("#3f8fff", "#35c46a")]
def helix(b, R=3.6, H=17, turns=1.75, seed=1):
    """A double staircase. Every step is a pair, as in DNA."""
    r = random.Random(seed); n = int(H / .27); p = lambda t, s, z=0, q=1.0: (math.cos(t * turns * TAU + s) * R * q, math.sin(t * turns * TAU + s) * R * q, t * H + z)
    for s, col in ((0, "#f4f5f7"), (math.pi, "#f4f5f7")):
        M = plain(col, .2, coat=1.0); b.pipe(M, [p(i / 160, s, -.05) for i in range(161)], .30, n=14); b.pipe(led("#35f0ff" if s == 0 else "#ff5fb0", 7), [p(i / 160, s, .05, 1.09) for i in range(161)], .06, n=6); b.pipe(steel("#dfe4e8"), [p(i / 160, s, 1.05, 1.02) for i in range(161)], .045, n=8)
        for i in range(0, 161, 4): b.cyl(steel("#dfe4e8"), p(i / 160, s, .1, 1.02), p(i / 160, s, 1.05, 1.02), .02, n=5)
    for i in range(n):
        t = (i + .5) / n; c = BASE[r.randrange(4)] if i % 2 == 0 else c; a = t * turns * TAU; z = t * H
        for s, col in ((1, c[0]), (-1, c[1])): b.box(plain(col, .3, coat=.7), (math.cos(a) * s * R * .5, math.sin(a) * s * R * .5, z), (R - .1, .62, .09), (0, 0, a))
    b.cyl(pearl(), (0, 0, 0), (0, 0, H), .20, n=16)
def pod(b, R=(6.0, 5.4, 4.7), seed=2, skirt=True, tint=(.02, .07, .06)):
    """A house like a seed."""
    r = random.Random(seed); W = pearl("#f3f4f2", .25); f = lambda u, v: (math.cos(u * TAU) * math.sin(v * math.pi) * R[0] * (1 + .06 * math.cos(3 * u * TAU)), math.sin(u * TAU) * math.sin(v * math.pi) * R[1], -math.cos(v * math.pi) * R[2])
    surf(b, W, f, 60, 32, skip=lambda u, v: .42 < v < .66); g_ = lambda u, v: f(u, .40 + v * .28); shell(b, lambda u, v: tuple(x * .97 for x in g_(u, v)), 36, 3, W, r, .5, .06, tint, bars=(1, 3))
    for v in (.41, .67): b.pipe(W, [f(i / 72, v) for i in range(73)], .16, n=10)
    b.pipe(led("#7dffc0", 6), [f(i / 72, .395) for i in range(73)], .06, n=6)
    if skirt:
        ring(b, W, (0, 0), 3.0, R[0] + .9, -1.15, -.95); b.pipe(steel("#dfe4e8"), [(math.cos(t) * (R[0] + .8), math.sin(t) * (R[0] + .8), .0) for t in [TAU * i / 64 for i in range(65)]], .04, n=6); [b.cyl(steel("#dfe4e8"), (math.cos(t) * (R[0] + .8), math.sin(t) * (R[0] + .8), -1), (math.cos(t) * (R[0] + .8), math.sin(t) * (R[0] + .8), 0), .02, n=5) for t in [TAU * i / 40 for i in range(40)]]
    for i in range(7): a = r.random() * 6.28; leaves(b, (math.cos(a) * R[0] * .55, math.sin(a) * R[1] * .55, R[2] * .78), (2.4, 2.4, 1.3), 170, r)
def dna_house(b):
    H = 17.0; helix(b, 3.6, H)
    with b.push(0, 0, H + 1.1): pod(b)
    W = plain("#f1efe8", .3, coat=.5)
    for i in range(3): a = TAU * i / 3 + .5; P = [(math.cos(a) * q, math.sin(a) * q, z) for q, z in [(9.5 - 5.2 * (t ** .6), t * (H - 1.2)) for t in [k / 14 for k in range(15)]]]; [b.cyl(W, P[k], P[k + 1], .50 - .02 * k, .48 - .02 * k, n=14, caps=False) for k in range(14)]
def cell(b, R=3.4, col="#6fe0c0", core="#ff5fb0"):
    """A room like a living cell, with its lit core."""
    J = jelly(col); surf(b, J, lambda u, v: (math.cos(u * TAU) * math.sin(v * math.pi) * R, math.sin(u * TAU) * math.sin(v * math.pi) * R, R * .78 - math.cos(v * math.pi) * R * .86), 44, 26); bead(b, light(core, 3.2), (R * .15, -.1, R * .8), R * .30, 24, 16); r = random.Random(int(R * 100))
    for i in range(9): a, q = r.random() * 6.28, R * (.45 + r.random() * .3); bead(b, plain(r.choice(["#ffc21f", "#8a4fe0", "#ff6a3c", "#3f8fff"]), .3, coat=.6), (math.cos(a) * q, math.sin(a) * q, R * (.4 + r.random() * .8)), R * (.06 + r.random() * .06), 12, 8)
    ring(b, pearl(), (0, 0), R * .9, R * 1.02, -.1, .35)
def canopy(b, H=11, R=5.5, seed=1, col="#8a4fe0"):
    """A tree tower with a roof like a mushroom."""
    r = random.Random(seed); W = plain("#f1efe8", .35, coat=.4); st = lambda t: .55 + 1.1 * (1 - t) ** 3 + .9 * t ** 6
    surf(b, W, lambda u, v: (math.cos(u * TAU) * st(v), math.sin(u * TAU) * st(v), v * H), 28, 18); top = lambda u, v: (math.cos(u * TAU) * R * math.sin(v * 1.57), math.sin(u * TAU) * R * math.sin(v * 1.57), H + 2.3 * math.cos(v * 1.57) - .9)
    surf(b, plain(col, .35, coat=.5), top, 48, 12); surf(b, sail("#fff1d8"), lambda u, v: (lambda p: (p[0] * .97, p[1] * .97, H - .95 + .55 * (1 - v) + .10 * math.sin(u * TAU * 24) * v))(top(u, v)), 96, 6)
    for i in range(26): a, q = r.random() * 6.28, r.random() ** .6 * .9; p = top(a / TAU, q); bead(b, plain("#fff6e4", .4, coat=.5), (p[0], p[1], p[2] - .02), .18 + r.random() * .34, 12, 7)
    for i in range(20): a = TAU * i / 20; b.cyl(led("#ffd08a", 9), (math.cos(a) * R * .88, math.sin(a) * R * .88, H - 1.0), (math.cos(a) * R * .88, math.sin(a) * R * .88, H - 1.6 - .5 * (i % 3)), .035, n=5)
def lily(b, c, R, col="#3f8a3a"): n = 26; P = [(c[0], c[1])] + [(c[0] + math.cos(.25 + t) * R, c[1] + math.sin(.25 + t) * R) for t in [5.8 * i / n for i in range(n + 1)]]; b.slab(plain(col, .5, coat=.3), P, .0, .08, group="flat")

# ---- Languages: buildings that are letters
def letter(b, ch, h=13, depth=5, col="#ff6a3c", seed=1, face="#f3efe6"):
    from PIL import Image, ImageDraw, ImageFont
    font = K.HERE + "/fonts/" + ("heb.ttf" if "\u0590" < ch < "\u05ff" else "lat.ttf"); f = ImageFont.truetype(font, 200); im = Image.new("L", (300, 300)); ImageDraw.Draw(im).text((150, 220), ch, font=f, fill=255, anchor="ms"); x0, y0, x1, y1 = im.getbbox(); a = np.asarray(im) > 127; sc = h / (y1 - y0); W = (x1 - x0) * sc; r = random.Random(seed)
    q = bpy.data.curves.new("t", "FONT"); q.font = bpy.data.fonts.load(font, check_existing=True); q.body = ch; q.size = 1; q.extrude = depth / 2; q.bevel_depth = .010; q.resolution_u = 8; q.align_x = "CENTER"; o = bpy.data.objects.new("t", q); q.materials.append(plain(col, .35, coat=.5))
    q.align_x = "LEFT"; q.size = 1; bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); bb = [Vector(p) for p in o.bound_box]; lo = Vector([min(p[i] for p in bb) for i in range(3)]); hi = Vector([max(p[i] for p in bb) for i in range(3)]); fx, fy = W / (hi.x - lo.x), h / (hi.y - lo.y); o.matrix_world = b.M @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Diagonal((fx, fy, 1, 1)) @ Matrix.Translation((-(lo.x + hi.x) / 2, -lo.y, 0)); C = pearl(face); s = 1.02
    nx, nz = int(W / 1.35), int(h / 1.45)
    for i in range(nx):
        for j in range(nz):
            x, z = -W / 2 + (i + .5) * W / nx, (j + .5) * h / nz; px, py = int((x0 + x1) / 2 + x / sc), int(y1 - z / sc); m = int(.72 / sc)
            if 0 < py - m and py + m < 300 and a[py - m:py + m + 1, px - m:px + m + 1].all():
                for side in (-1, 1): y = side * (depth / 2 + .12); b.box(C, (x, y, z), (s + .16, .10, s + .16)); Q = [(x - s / 2, y + side * .06, z - s / 2), (x + s / 2, y + side * .06, z - s / 2), (x + s / 2, y + side * .06, z + s / 2), (x - s / 2, y + side * .06, z + s / 2)]; b.face(glass(), Q if side < 0 else Q[::-1], win=lit(r, .45), group="flat")
    return W
def book_hall(b, w=22, d=13, h=9):
    """A library under an open book."""
    r = random.Random(4); W = pearl("#f4f1e9", .4)
    for s in (-1, 1):
        f = lambda u, v, s=s: (s * u * w / 2, (v - .5) * d, h * .62 + 3.1 * math.sin(u * 2.5) * (1 - .25 * u) - .2)
        for k in range(5): surf(b, W if k else plain("#fbf8f0", .7), lambda u, v, k=k: (lambda p: (p[0] * (1 - k * .012), p[1], p[2] - k * .16))(f(u, v)), 30, 2)
        P = [f(i / 30, 0) for i in range(31)]; b.pipe(led("#ffc21f", 5), [(p[0], p[1] - .05, p[2] - .75) for p in P], .06, n=6)
        for k in range(8):
            z = h * .62 + .06
            for i in range(24): u = .10 + i * .034; p = f(u, .14 + k * .10); b.box(plain("#2b2f3a", .7), (p[0], p[1], p[2] + .03), (.42 if r.random() < .8 else .1, .34, .03)) if r.random() < .86 else None
        for i in range(8): x = s * (1.2 + i * 1.32); zt = f(abs(x) / (w / 2), 0)[2] - .8; b.box(metal("#1d2226", .35, 0.0), (x, -d / 2 + 1, zt / 2), (.12, .2, zt)); b.face(glass(), [(x - .66, -d / 2 + 1.1, 0), (x + .66, -d / 2 + 1.1, 0), (x + .66, -d / 2 + 1.1, zt), (x - .66, -d / 2 + 1.1, zt)], win=(1, .55, .22, .6), group="flat")
    b.box(plain("#c43f74", .4, coat=.4), (0, 0, h * .62 - .7), (w * .99, d * 1.02, .2)); b.box(plain("#151210", .9), (0, 1.2, 2.3), (w - 3, d - 3.4, 4.4))

# ---- Geography: lands that float
def floater(b, R=11, kind="jungle", seed=1):
    r = random.Random(seed); ph = [r.random() * 6 for _ in range(6)]; edge = lambda t: R * (1 + .10 * math.sin(3 * t + ph[0]) + .07 * math.sin(5 * t + ph[1]) + .04 * math.sin(9 * t + ph[2]))
    def under(u, v): t = u * TAU; q = (1 - v) ** .62 * (1 + .14 * math.sin(4 * t + 9 * v + ph[3]) * v + .10 * math.sin(11 * t + ph[4] + 14 * v) * v); return (math.cos(t) * edge(t) * q, math.sin(t) * edge(t) * q, -.4 - v ** 1.05 * R * 1.15 - .5 * math.sin(7 * t + 20 * v) * v * (1 - v) * 2)
    surf(b, rock(), under, 72, 26); top = dict(jungle=grass(), desert=sand(), ice=snow(), village=grass())[kind]
    hill = dict(jungle=1.2, desert=1.3, ice=2.0, village=.8)[kind]; ground = lambda x, y: hill * (.5 + .5 * math.sin(x * .45 + ph[5]) * math.cos(y * .5 + ph[2])) * max(0, 1 - (math.hypot(x, y) / R) ** 4)
    surf(b, top, lambda u, v: (lambda x, y: (x, y, ground(x, y) - .4 * v ** 8))(math.cos(u * TAU) * edge(u * TAU) * v, math.sin(u * TAU) * edge(u * TAU) * v), 72, 16)
    if kind == "jungle":
        for i in range(11): a, q = r.random() * 6.28, R * .8 * math.sqrt(r.random()); x, y = math.cos(a) * q, math.sin(a) * q; b.push(x, y, ground(x, y), r.random() * 6); (palm(b, 4 + r.random() * 3, i) if i % 3 == 0 else tree(b, 5 + r.random() * 2.5, i, 2600, 2.4, ("#1f5a24", "#6fa838"))); b.pop()
        leaves(b, (0, 0, .4), (R * 1.5, R * 1.5, 1.4), 2200, r)
    elif kind == "desert":
        with b.push(-R * .2, R * .15, .8): pyramid(b, 7, 5.4, 5, 5, (.10, .07, .02))
        for i in range(5): a = r.random() * 6.28; x, y = math.cos(a) * R * .65, math.sin(a) * R * .65; b.push(x, y, ground(x, y) - .1); palm(b, 3.5 + r.random() * 1.5, i + 20); b.pop()
        disc(b, shallow("#35bfc0"), (R * .35, -R * .3), 1.9, z=1.25)
    elif kind == "ice":
        for (x, y, h, s) in ((0, 1, R * 1.15, R * .52), (-R * .45, -R * .1, R * .62, R * .34), (R * .42, -R * .2, R * .5, R * .32)):
            m = lambda u, v, x=x, y=y, h=h, s=s: (lambda t, k: (x + math.cos(t) * s * (1 - v) * k, y + math.sin(t) * s * (1 - v) * k, h * v ** 1.15))(u * TAU, 1 + .16 * math.sin(5 * u * TAU + 3 * v) + .10 * math.sin(11 * u * TAU + 9 * v))
            surf(b, rock(), m, 44, 14, skip=lambda u, v: v > .5); surf(b, snow(), lambda u, v, m=m: (lambda p: (p[0], p[1], p[2] + .05))(m(u, .42 + v * .58)), 44, 10)
        for i in range(2): bead(b, snow(), (R * (.1 + i * .22), -R * .62, 1.5), 1.1, 20, 12); b.box(plain("#1b2730", .6), (R * (.1 + i * .22), -R * .62 - 1.05, 1.2), (.6, .3, .8))
    elif kind == "village":
        for i in range(6): a = i * 1.05; x, y = math.cos(a) * R * .52, math.sin(a) * R * .52; b.push(x, y, ground(x, y), a); surf(b, plaster(["#f3efe6", "#e9d3b0"][i % 2], .3), lambda u, v: (math.cos(u * TAU) * 1.5 * math.cos(v * 1.57), math.sin(u * TAU) * 1.5 * math.cos(v * 1.57), 1.6 * math.sin(v * 1.57) + .4), 24, 8); b.cyl(plaster("#f3efe6", .3), (0, 0, -.2), (0, 0, .45), 1.5, n=24); b.cyl(light("#ffc27a", 5), (1.38, 0, .7), (1.5, 0, .7), .42, n=18); b.pop()
        leaves(b, (0, 0, .3), (R * 1.4, R * 1.4, 1.0), 900, r); b.push(0, 0, .6); tree(b, 5.5, 5, 3500, 2.6); b.pop()
    a = ph[1]; x, y = math.cos(a) * edge(a), math.sin(a) * edge(a); t = Vector((-math.sin(a), math.cos(a), 0)); o = Vector((math.cos(a), math.sin(a), 0)); c = Vector((x, y, .1)); surf(b, fall(), lambda u, v: tuple(c + t * (u - .5) * 2.4 * (1 + v * .4) + o * (1.5 * v ** .5) + Vector((0, 0, -26 * v ** 1.4))), 12, 18, su=3, sv=5)
def rope(b, p, q, sag=1.6, n=26):
    p, q = Vector(p), Vector(q); P = [p.lerp(q, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]; d = (q - p).normalized(); s = Vector((-d.y, d.x, 0)).normalized()
    for k in (-1, 1): b.pipe(plain("#6b5236", .8), [x + s * k * .8 + Vector((0, 0, 1.0)) for x in P], .035, n=5); b.pipe(plain("#6b5236", .8), [x + s * k * .75 for x in P], .05, n=5)
    for i, x in enumerate(P): b.box(wood(), tuple(x), (.34, 1.6, .06), (0, 0, math.atan2(d.y, d.x))); [b.cyl(plain("#6b5236", .8), x + s * k * .78, x + s * k * .8 + Vector((0, 0, 1)), .018, n=4) for k in (-1, 1)]

# ---- Islands, bridges, the rail
def land(b, pts, z=0.0, green=.0, deep=4.0, mat=None):
    """An island: its beach or quay wall, and its floor."""
    c = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)); g_ = lambda k: [(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k) for x, y in pts]
    b.slab(concrete("#d3cbbd", 2.4), g_(1.0), -deep, z - .06); b.slab(mat or paving(), g_(.965), z - .1, z); 
def ngon(cx, cy, R, n, a=0.0): return [(cx + math.cos(a + TAU * i / n) * R, cy + math.sin(a + TAU * i / n) * R) for i in range(n)]
def blob(cx, cy, R, seed=1, n=60, k=.16, sq=1.0): r = random.Random(seed); p = [r.random() * 6 for _ in range(3)]; return [(cx + math.cos(t) * R * (1 + k * math.sin(2 * t + p[0]) + k * .6 * math.sin(3 * t + p[1]) + k * .3 * math.sin(5 * t + p[2])), cy + math.sin(t) * R * sq * (1 + k * math.sin(2 * t + p[0]) + k * .6 * math.sin(3 * t + p[1]) + k * .3 * math.sin(5 * t + p[2]))) for t in [TAU * i / n for i in range(n)]]
def bridge(b, p, q, w=3.2, rise=1.4, col="#eceef0", n=22, arch=(0, 1)):
    p, q = Vector((*p, 0)), Vector((*q, 0)); d = (q - p); L = d.length; d.normalize(); s = Vector((-d.y, d.x, 0)); P = [p.lerp(q, i / n) + Vector((0, 0, rise * 4 * (i / n) * (1 - i / n) + .02)) for i in range(n + 1)]; W = pearl(col)
    for x, y in zip(P, P[1:]):
        b.face(wood(), [x - s * w / 2, y - s * w / 2, y + s * w / 2, x + s * w / 2][::1], [(0, 0), (.6, 0), (.6, w), (0, w)], group="r")
        for k in (-1, 1): e = s * k * w / 2; b.cyl(W, x + e, y + e, .16, n=8, caps=False); b.cyl(steel("#dfe4e8"), x + e + Vector((0, 0, 1.05)), y + e + Vector((0, 0, 1.05)), .04, n=6, caps=False); b.cyl(steel("#dfe4e8"), x + e, x + e + Vector((0, 0, 1.05)), .025, n=5); b.cyl(led("#35f0ff", 5), x + e * 1.05 + Vector((0, 0, .14)), y + e * 1.05 + Vector((0, 0, .14)), .035, n=5, caps=False)
    A, Z = arch; up = lambda t: L * (Z - A) * .24 * 4 * t * (1 - t) - .4
    for k in (-1, 1):
        e = s * k * (w / 2 + .1); f = lambda t: p.lerp(q, A + (Z - A) * t); deck = lambda t: rise * 4 * t * (1 - t); b.pipe(W, [f(i / 30) + e + Vector((0, 0, deck(A + (Z - A) * i / 30) + up(i / 30))) for i in range(31)], .17, n=10)
        for i in range(3, 28, 2): g_ = f(i / 30) + e + Vector((0, 0, deck(A + (Z - A) * i / 30))); b.cyl(steel("#dfe4e8"), g_, g_ + Vector((0, 0, max(.1, up(i / 30)))), .02, n=4)
def rail(b, pts, z=9.0, pods=((.2, "#ff6a3c"), (.62, "#19b5bd"))):
    """A train on one rail, high above the water."""
    m = len(pts); cr = lambda p0, p1, p2, p3, t: 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3); V2 = [Vector((x, y, z)) for x, y in pts]; P = [cr(V2[(i - 1) % m], V2[i], V2[(i + 1) % m], V2[(i + 2) % m], t / 14) for i in range(m) for t in range(14)]; P.append(P[0]); W = pearl("#e6e9ec")
    b.pipe(W, P, .30, n=10); b.pipe(led("#35f0ff", 4), [p + Vector((0, 0, -.32)) for p in P], .05, n=5)
    for i in range(0, len(P) - 1, 9): p = P[i]; b.cyl(W, (p.x, p.y, -3), (p.x, p.y, z - .2), .34, .2, n=12); 
    for (t, col) in pods:
        for c in range(4):
            i = (int(t * len(P)) + c * 1) % (len(P) - 1); p, q = P[i], P[i + 1]; a = math.atan2(q.y - p.y, q.x - p.x); L = (q - p).length * .94
            with b.push(*((p + q) / 2 + Vector((0, 0, 1.55))), a): surf(b, plain(col, .25, coat=.8), lambda u, v: ((v - .5) * L, math.cos(u * TAU) * 1.15, math.sin(u * TAU) * 1.2), 24, 1); surf(b, plain("#0f1b22", .06, coat=1), lambda u, v: ((v - .5) * L * .9, math.cos(u * TAU) * 1.17, math.sin(u * TAU) * 1.22), 24, 1, skip=lambda u, v: not (.02 < u < .16 or .34 < u < .47)); [b.face(plain("#f3f3f0", .3), [(s * L / 2, math.cos(k) * 1.14, math.sin(k) * 1.19) for k in [TAU * m_ / 20 for m_ in range(20)]], group="flat") for s in (-1, 1)]
def skiff(b, col="#19b5bd"):
    """A small glass boat."""
    surf(b, plain(col, .25, coat=.8), lambda u, v: ((v - .5) * 5.2, math.cos(math.pi + u * math.pi) * 1.0 * math.sin(v * math.pi) ** .5, math.sin(math.pi + u * math.pi) * .6 * math.sin(v * math.pi) ** .4 + .45), 16, 22); surf(b, wood(), lambda u, v: ((v - .5) * 5.0, (u - .5) * 1.9 * math.sin(v * math.pi) ** .5, .42), 4, 22); surf(b, clear(), lambda u, v: ((v - .5) * 2.6 + .2, math.cos(u * math.pi) * .85, .42 + math.sin(u * math.pi) * 1.0 * math.sin(.35 + v * 2.4)), 16, 8, "flat")

# ---- Signs that look like what they say
def heb(s): return any("\u0590" < c < "\u05ff" for c in s)
def txt(b, s, at, h, mat, depth=.10, align="CENTER", rot=(0, 0, 0), bev=.012):
    """Raised lettering that faces -y. h is the size of the font."""
    q = bpy.data.curves.new("t", "FONT"); q.font = bpy.data.fonts.load(K.HERE + "/fonts/" + ("heb.ttf" if heb(s) else "lat.ttf"), check_existing=True); q.body = s[::-1] if heb(s) else s; q.size = h; q.extrude = depth / 2; q.bevel_depth = bev * h; q.align_x = align; q.align_y = "CENTER"
    o = bpy.data.objects.new("t", q); q.materials.append(mat); o.matrix_world = b.M @ Matrix.Translation(at) @ Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(math.pi / 2 + rot[0], 4, "X"); bpy.context.scene.collection.objects.link(o); return o
def width(s, h):
    from PIL import ImageFont
    return ImageFont.truetype(K.HERE + "/fonts/" + ("heb.ttf" if heb(s) else "lat.ttf"), 200).getlength(s) / 200 * h
def row(b, s, h, fn, gap=0.0):
    """Calls fn(letter, x, i) for each letter, from right to left in Hebrew."""
    W = width(s, h) + gap * (len(s) - 1); x = W / 2 if heb(s) else -W / 2; d = -1 if heb(s) else 1
    for i, c in enumerate(s): w = width(c, h); fn(c, x + d * w / 2, i); x += d * (w + gap)
WHITE = lambda p=2.2: light("#fff4dc", p)
def sign_fractions(b, w=8.4, h=3.5):
    """The board of the fractions is broken itself."""
    r = random.Random(7); B = metal("#c8451f", .4, .35); E = steel("#d8dde0"); zz = [(-.35 + (.55 if i % 2 else -.15) + (r.random() - .5) * .25 + i * .09, -h / 2 + h * i / 7) for i in range(8)]
    for s, (x, z, a) in ((-1, (-.42, 4.35, .13)), (1, (.62, 5.0, -.07))):
        with b.push(x, 0, z, 0, 0, a):
            P = zz + [(s * w / 2, h / 2), (s * w / 2, -h / 2)]; P = P if s < 0 else P[::-1]; P = P[::-1]; b.prism(B, P, -.12, .12); b.prism(plain("#f4ecdc", .5, coat=.2), [(p[0] * .97 + s * .06, p[1] * .93) for p in P], -.15, -.12)
            for t, zc, hh, col in (("שברים", .62, 1.75, "#c8451f"), ("פשוטים", -.86, 1.35, "#17323a")):
                row(b, t, hh, lambda c, xx, i: txt(b, c, (xx, -.18, zc), hh, plain(col, .35, coat=.5), .12, rot=(0, (.0 if abs(xx) > .8 else .16 * s), 0)) if (xx > zz[4 if zc > 0 else 2][0]) == (s > 0) else None, .05)
            for k in range(9): xx = s * w / 2 * .96; b.cyl(light("#ffd37a", 12), (xx, -.17, -h / 2 + .25 + k * (h - .5) / 8), (xx, -.24, -h / 2 + .25 + k * (h - .5) / 8), .075, n=10)
            b.cyl(E, (s * w * .36, .16, -7), (s * w * .36, .16, h / 2), .13, n=14)
    for i in range(30): q = .07 + r.random() * .22; z = 1.0 + r.random() * 5.2; b.box(plain(["#f4ecdc", "#c8451f"][i % 2], .5), (-.1 + (r.random() - .5) * 1.3 + (z - 4) * .1, -.2 - r.random() * .8, z), (q, .08, q * .7), (r.random() * 3, r.random() * 3, 0))
    b.pipe(led("#35f0ff", 14), [(p[0] + .1, .02, p[1] + 4.7) for p in zz], .035, n=6)
def poly(n, R, a=0.0): return [(math.cos(a + TAU * i / n) * R, math.sin(a + TAU * i / n) * R) for i in range(n)]
def sign_geometry(b):
    """Every letter stands on a shape of its own."""
    C = ["#ff5a3c", "#ffc21f", "#19b5bd", "#8a4fe0", "#ff4f8f", "#4fbf67", "#3f7fe0", "#f08a24"]; S = [poly(3, 1.35, math.pi / 2), poly(4, 1.12, math.pi / 4), poly(6, 1.02, 0), poly(40, .95), poly(5, 1.06, math.pi / 2), [(-1.1, -.75), (.75, -.75), (1.1, .75), (-.75, .75)], poly(8, 1.02, math.pi / 8), [(0, 1.3), (-.95, 0), (0, -1.3), (.95, 0)]]
    for i, c in enumerate("גאומטריה"):
        x = 7.2 - i * 2.06; z = 3.3 + math.sin(i * 1.15) * .55; b.cyl(steel("#d8dde0"), (x, .1, 0), (x, .1, z), .07, n=12)
        with b.push(x, 0, z, 0, 0, (.10 if i % 2 else -.08)): b.prism(plain(C[i], .25, coat=.9), S[i], -.24, .24); b.pipe(led("#ffffff", 5), [(p[0] * .93, -.26, p[1] * .93) for p in S[i] + S[i][:1]], .03, n=6)
        txt(b, c, (x, -.32, z - (.22 if i == 0 else 0)), 1.15, WHITE(1.4), .10)
def sign_times(b):
    """Rows and columns of bulbs. The lit ones write the name."""
    from PIL import Image, ImageDraw, ImageFont
    f = ImageFont.truetype(K.HERE + "/fonts/heb.ttf", 15); s = "לוח הכפל"[::-1]; im = Image.new("L", (90, 24)); from PIL import features; ImageDraw.Draw(im).text((2, 18), s if not features.check("raqm") else s[::-1], font=f, fill=255, anchor="ls"); im = im.crop(im.getbbox()); a = np.asarray(im) > 120; H, W = a.shape; k = .24; w, h = (W + 4) * k, (H + 4) * k; D = metal("#171b22", .4, .2); zc = 3.0 + h / 2
    b.box(D, (0, 0, zc), (w, .34, h)); [b.box(D, (sx * w * .38, .1, 1.6), (.26, .26, 3.2)) for sx in (-1, 1)]
    for j in range(H + 2):
        for i in range(W + 2): on = 0 < j <= H and 0 < i <= W and a[j - 1, i - 1]; x, z = (i - (W + 1) / 2) * k, zc + ((H + 1) / 2 - j) * k; b.cyl(bulb(ROW[j % 5], 7) if on else plain("#39404c", .3, coat=.8), (x, -.17, z), (x, -.25, z), .088, .07, n=8)
def sign_division(b, n=3, L=5.4):
    """One long board, shared into equal parts, with water that runs from each."""
    W = pearl("#f2f4f5"); word = ["חיל", "וק א", "רוך"]
    for i in range(n):
        x = (1 - i) * (L + .35); b.box(plain(["#19b5bd", "#3f7fe0", "#8a4fe0"][i], .25, coat=.9), (x, 0, 4.6), (L, .4, 2.0)); b.box(W, (x, .3, 2.3), (.3, .3, 4.6)); surf(b, fall(), lambda u, v, x=x: (x + (u - .5) * (L - .8), .05 + .25 * v ** 2, 3.6 - 3.5 * v), 12, 10, su=5, sv=2)
        row(b, word[i], 1.75, lambda c, xx, q, x=x: txt(b, c, (x + xx, -.25, 4.58), 1.75, WHITE(1.6), .12) if c != " " else None, .08); b.box(led("#35f0ff", 7), (x, -.21, 3.68), (L - .3, .03, .05))
def sign_dna(b):
    """The letters hang on a double thread."""
    L = 12.5; f = lambda t, s: (L * (t - .5), math.cos(t * 5.5 * math.pi + s) * .9, 4.4 + math.sin(t * 5.5 * math.pi + s) * 1.35)
    for s, c in ((0, "#19c98a"), (math.pi, "#ff5fb0")): b.pipe(plain(c, .2, coat=1), [f(i / 120, s) for i in range(121)], .17, n=12)
    r = random.Random(2)
    for i in range(46): t = (i + .5) / 46; p, q = Vector(f(t, 0)), Vector(f(t, math.pi)); m = (p + q) / 2; c = r.choice(BASE); b.cyl(plain(c[0], .3, coat=.8), p, m, .055, n=8); b.cyl(plain(c[1], .3, coat=.8), m, q, .055, n=8)
    for s in (-1, 1): b.cyl(pearl(), (s * L * .36, .1, 0), (s * L * .36, .1, 4.4), .12, n=12)
    row(b, "ביולוגיה", 2.0, lambda c, x, i: txt(b, c, (x, -1.25, 4.4 + math.sin(i * 1.3) * .16), 2.0, WHITE(2.0), .16), .14)
def bubble(b, w, h, tail=-1, col="#ffffff"): R = min(w, h) * .32; P = [(x + math.cos(a) * R, z + math.sin(a) * R) for x, z, a0 in ((w / 2 - R, h / 2 - R, 0), (-w / 2 + R, h / 2 - R, 90), (-w / 2 + R, -h / 2 + R, 180), (w / 2 - R, -h / 2 + R, 270)) for a in [math.radians(a0 + 15 * i) for i in range(7)]]; b.prism(plain(col, .3, coat=.6), P, -.2, .2); b.prism(plain(col, .3, coat=.6), [(tail * w * .12, -h / 2 + .1), (tail * w * .30, -h / 2 + .1), (tail * w * .36, -h / 2 - .75)], -.19, .19)
def sign_words(b):
    """A talk between speech bubbles."""
    for (x, z, w, h, t, c, s, k) in ((2.6, 5.4, 5.8, 2.7, "שפות", "#ff5a3c", 2.1, 1), (-3.0, 4.5, 4.0, 2.2, "Hello", "#19b5bd", 1.25, -1), (6.6, 3.5, 2.7, 1.7, "Hola", "#8a4fe0", .95, 1), (-6.2, 6.5, 2.9, 1.7, "Ciao", "#ffc21f", .95, -1)):
        with b.push(x, 0, z, 0, 0, .04 * k): bubble(b, w, h, k, c); b.pipe(led("#ffffff", 3), [], .02) if False else None
        txt(b, t, (x, -.27, z), s, WHITE(1.5), .12); b.cyl(steel("#d8dde0"), (x, .1, 0), (x, .1, z), .08, n=12)
def sign_earth(b):
    """The name goes around the globe."""
    with b.push(0, 0, 4.3): bead(b, shallow("#2a8fc0"), (0, 0, 0), 2.1, 48, 24); r = random.Random(5); [bead(b, grass(), (math.cos(a) * math.cos(e) * 1.72, math.sin(a) * math.cos(e) * 1.72, math.sin(e) * 1.72), .5 + r.random() * .28, 14, 9) for a, e in [(r.random() * 6.28, (r.random() - .5) * 2.2) for _ in range(15)]]
    s = "ארצות"; b.cyl(steel("#d8dde0"), (0, 0, 0), (0, 0, 2.2), .12, n=12); b.pipe(led("#ffc21f", 5), [(math.cos(t) * 3.2, math.sin(t) * 3.2, 4.3 - .95 + math.sin(t) * .3) for t in [TAU * i / 60 for i in range(61)]], .05, n=6)
    for i, c in enumerate(s): a = (2 - i) * .33; txt(b, c, (math.sin(a) * 3.5, -math.cos(a) * 3.5, 4.25), 1.7, plain("#ffc21f", .25, coat=.8), .14, rot=(0, 0, a))
def sign_market(b):
    """Lanterns with the letters of the market."""
    b.pipe(plain("#3a2a1c", .8), [(-4.6 + i * .4, 0, 6.1 - math.sin(i / 23 * math.pi) * .9) for i in range(24)], .04, n=6)
    for i, c in enumerate("השוק"): x = 3.0 - i * 2.0; z = 4.0 - .35 * math.sin((x + 4) / 8 * math.pi); C = ["#ff5a3c", "#ffc21f", "#19b5bd", "#c43f74"][i]; bead(b, light(C, 1.3), (x, 0, z), .92, 20, 14); b.cyl(plain("#2a1c14", .6), (x, 0, z + .86), (x, 0, z + 1.05), .35, .25, n=14); b.cyl(plain("#2a1c14", .6), (x, 0, z + 1.0), (x, 0, 5.5), .02, n=5); txt(b, c, (x, -1.0, z), 1.15, WHITE(3), .1)
    for s in (-1, 1): b.cyl(wood("#5a3a22", "#a87548"), (s * 4.6, 0, 0), (s * 4.6, 0, 6.3), .13, n=10)

# ---- Smaller parts
def clock_tower(b, w=5.2, h=20):
    """A clock tower cut into four equal slices that slid apart."""
    r = random.Random(3); W = plaster("#d8b487", .7); T = concrete("#e6dac2"); q = h / 4
    for i, (dx, dy, a) in enumerate(((0, 0, 0), (.9, .2, .10), (-.7, 0, -.13), (.5, .3, .16))):
        z = i * (q + .85)
        with b.push(dx, dy, z, a):
            b.box(W, (0, 0, q / 2), (w, w, q)); b.box(T, (0, 0, .12), (w + .4, w + .4, .24)); b.box(T, (0, 0, q - .12), (w + .4, w + .4, .24)); b.box(led(["#ff6a3c", "#ffc21f", "#19b5bd", "#8a4fe0"][i], 7), (0, 0, q + .1), (w * .8, w * .8, .08))
            if i == 3: b.cyl(plain("#fbf6ea", .4), (0, -w / 2 - .02, q / 2), (0, -w / 2 - .2, q / 2), 1.95, n=48); b.pipe(gold(), [(math.cos(t) * 1.95, -w / 2 - .2, q / 2 + math.sin(t) * 1.95) for t in [TAU * k / 48 for k in range(49)]], .12, n=8); [b.box(plain("#20262c", .5), (math.sin(TAU * k / 12) * 1.55, -w / 2 - .22, q / 2 + math.cos(TAU * k / 12) * 1.55), (.12, .04, .32), (0, TAU * k / 12, 0)) for k in range(12)]; b.box(plain("#20262c", .5), (.0, -w / 2 - .26, q / 2 + .55), (.13, .05, 1.2)); b.box(plain("#20262c", .5), (.42, -w / 2 - .26, q / 2), (.9, .05, .13)); tiled(b, -w / 2 - .4, w / 2 + .4, -w / 2 - .4, q, 0, q + 3.4); tiled(b, -w / 2 - .4, w / 2 + .4, w / 2 + .4, q, 0, q + 3.4); [b.face(W, [(s * w / 2, -w / 2, q), (s * w / 2, w / 2, q), (s * w / 2, 0, q + 3.0)], [(0, 0), (w, 0), (w / 2, 3)], group="flat") for s in (-1, 1)]
            else:
                for s in (-1, 1): b.box(plain("#1b2126", .2, coat=1), (s * 1.1, -w / 2 - .01, q / 2), (.9, .06, 2.2)); b.box(T, (s * 1.1, -w / 2 - .06, q / 2 - 1.2), (1.2, .2, .16))
def books_stack(b, n=5, seed=1):
    r = random.Random(seed); z = 0; C = ["#c43f74", "#19b5bd", "#ffc21f", "#5b2a9e", "#ff6a3c", "#2f6f5e"]
    for i in range(n): w, d, h = 7.5 - i * .5 + r.random(), 5.4 - i * .3, 1.0 + r.random() * .5; b.push(r.random() * .6, r.random() * .5, z, (r.random() - .5) * .5); c = plain(C[(i + seed) % 6], .35, coat=.6); b.box(plain("#f6efdf", .85), (0, 0, h / 2), (w - .3, d - .3, h - .24)); [b.box(c, (0, 0, q), (w, d, .14)) for q in (.07, h - .07)]; b.box(c, (-w / 2 + .07, 0, h / 2), (.16, d, h)); [b.box(gold(), (-w / 2 - .02, s * d * .3, h / 2), (.03, .2, h * .9)) for s in (-1, 1)]; b.pop(); z += h
    return z
def pool(b, pts, z=.05, col="#35bfc0"): c = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)); g_ = lambda k: [(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k) for x, y in pts]; b.slab(concrete("#ddd6ca"), g_(1.08), -.05, z + .22); b.slab(shallow(col), g_(1.0), 0, z + .235, group="flat")

def cob(b, per=6, rings=7, R=5.2, h=2.5, seed=1, base=2.6, bulge=.18, color=None):
    """A round tower of pods: the same number in every ring. Rings times pods is how many there are."""
    r = random.Random(seed); H = rings * h; prof = lambda j: R * (1 - bulge + bulge * 1.6 * math.sin(math.pi * (j + .7) / (rings + .4))); W = pearl("#f4f3ef", .3)
    b.cyl(metal("#1f242a", .4, .1), (0, 0, 0), (0, 0, base + H), R * .5, n=30)
    for i in range(per): a = TAU * i / per; b.cyl(W, (math.cos(a) * R * .85, math.sin(a) * R * .85, 0), (math.cos(a) * R * .55, math.sin(a) * R * .55, base + .3), .22, .34, n=12)
    ring(b, W, (0, 0), .3, R * .98, base - .28, base); b.pipe(led("#ffd08a", 6), [(math.cos(t) * R * .97, math.sin(t) * R * .97, base - .32) for t in [TAU * i / 48 for i in range(49)]], .05, n=6)
    for j in range(rings):
        q = prof(j); z = base + (j + .5) * h; C = plain((color or ROW)[j % len(color or ROW)], .25, coat=.8); wd = q * math.sin(math.pi / per)
        for i in range(per):
            a = TAU * (i + .5 * (j % 2)) / per; c, s_ = math.cos(a), math.sin(a); f = lambda u, v, k=1.0: (lambda x, y, z_: (c * (q * .60 + x) - s_ * y, s_ * (q * .60 + x) + c * y, z + z_))(q * .52 * math.sin(v * math.pi) ** .55 * k, math.cos(u * TAU) * wd * .95 * math.sin(v * math.pi / 2) ** .0 * 1, 0)
            rx, ry, rz = q * .50, wd * .93, h * .50; se = lambda t, p: math.copysign(abs(t) ** p, t)
            P = lambda u, v, k=1.0: (lambda e, w: (lambda x, y, z_: (c * (q * .55 + x) - s_ * y, s_ * (q * .55 + x) + c * y, z + z_))(se(math.cos(w), .9) * se(math.cos(e), .8) * rx * k, se(math.sin(w), .9) * se(math.cos(e), .8) * ry, se(math.sin(e), .8) * rz))((v - .5) * math.pi, u * TAU)
            surf(b, C, P, 28, 14); g_ = min(ry, rz) * .62; x0 = q * .55 + rx
            pt = lambda t, k, x: (c * (x0 + x) - s_ * math.cos(t) * g_ * k, s_ * (x0 + x) + c * math.cos(t) * g_ * k, z + math.sin(t) * g_ * k)
            b.pipe(W, [pt(TAU * m / 28, 1.06, .02) for m in range(29)], .12, n=8); b.face(glass(), [pt(TAU * m / 28, 1.0, .06) for m in range(28)], win=lit(r, .42), group="flat")
    z = base + H; surf(b, W, lambda u, v: (math.cos(u * TAU) * R * .62 * math.cos(v * 1.57), math.sin(u * TAU) * R * .62 * math.cos(v * 1.57), z - .3 + math.sin(v * 1.57) * 1.5), 36, 8); leaves(b, (0, 0, z + .7), (R * .9, R * .9, 1.2), 260, r); return z
def square_hill(b, n=6, s=2.7, h=2.3, seed=1):
    """A hill of rooms: 6 times 6, then 5 times 5, down to one."""
    r = random.Random(seed); W = pearl("#f1efe9", .3)
    for j in range(n):
        m = n - j; C = plain(ROW[j], .25, coat=.8); z = j * h
        for i in range(m):
            for k in range(m):
                if 0 < i < m - 1 and 0 < k < m - 1: continue
                x, y = (i - (m - 1) / 2) * s, (k - (m - 1) / 2) * s; b.box(C, (x, y, z + h / 2), (s - .12, s - .12, h - .1), group="cap")
                for (nx, ny) in ((0, -1), (-1, 0), (1, 0)):
                    if (ny and k == 0) or (nx < 0 and i == 0) or (nx > 0 and i == m - 1):
                        o = lambda t, q, e: (x + nx * (s / 2 - .06 + e) + (ny != 0) * math.cos(t) * q, y + ny * (s / 2 - .06 + e) + (nx != 0) * math.cos(t) * q, z + h / 2 + math.sin(t) * q)
                        P = [o(TAU * a / 24 * (1 if (ny < 0 or nx > 0) else -1), .66, .03) for a in range(24)]; b.face(glass(), P, win=lit(r, .4), group="flat"); b.pipe(W, [o(TAU * a / 24, .70, .02) for a in range(25)], .09, n=6)
        for q in range(m * 2): a = r.random(); e = m * s / 2 - .5; x, y = r.choice([(-e + 2 * e * a, -e), (-e, -e + 2 * e * a), (e, -e + 2 * e * a)]); leaves(b, (x, y, z + h - .1), (1.2, .9, .8), 26, r) if m > 1 else None
    b.cyl(steel(), (0, 0, n * h), (0, 0, n * h + 4), .06, .02, n=8)

def beds(b, a0, a1, R0, R1, seed=1, n=26, step=.09):
    """A curved lawn along the shore, with bushes."""
    r = random.Random(seed); A = [a0 + (a1 - a0) * i / n for i in range(n + 1)]; k = lambda i: 1 + .03 * math.sin(i * 1.3 + seed); P = [(math.cos(a) * R1, math.sin(a) * R1) for a in A] + [(math.cos(a) * R0 * k(i), math.sin(a) * R0 * k(i)) for i, a in reversed(list(enumerate(A)))]
    b.slab(concrete("#e4ddd0"), [(x * 1.0, y) for x, y in P], -.05, .16); c = lambda x, y, m: (x, y); mid = (R0 + R1) / 2; g_ = lambda x, y: (lambda d: (x / d * (mid + (d - mid) * .90), y / d * (mid + (d - mid) * .90)))(math.hypot(x, y)); b.slab(grass(), [g_(*p) for p in P], 0, .24)
    for i in range(int((a1 - a0) / step)): a, q = a0 + .04 + r.random() * (a1 - a0 - .08), R0 + (R1 - R0) * (.3 + r.random() * .4); leaves(b, (math.cos(a) * q, math.sin(a) * q, .2), (2.6, 2.6, 1.5), 210, r, [("#2d5a24", "#86ad3a"), ("#1f5a44", "#6fae6a"), ("#8a3a6a", "#e07ab0"), ("#c9862a", "#ffd04a")][r.randrange(4)], .15)
