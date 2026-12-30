"""The gate from the street of roofs to the rock stage, painted with the light of the same street. It stands at x = 0, y = 0 on the ground and looks to -y.

python gate.py look [AT]     one picture of it in the street, to see how it looks (needs work/street.blend, from street.py mesh)
python gate.py mesh          builds it into work/gate.blend
python gate.py bake          paints its map
python gate.py shade with|without     the light on the pavement, with it and without it. Then: python pack.py gate
What moves is not here: the light behind the opening, the beams and the lit tiles of the sign are drawn by the game (src/street/gate.ts).
"""
import sys, math
from street import *
AT = (-10.4, 5.0, .12)        # its place in the street, for the light. rooftops/index.ts has the same
SIZE = 2048

def tower(b, x, h, M):
    """A box truss, as stages are built of."""
    s, r = .19, .026; C = [(x + i * s, j * s) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for (a, c) in C: b.cyl(M, (a, c, .03), (a, c, h), r, n=10)
    n = round(h / .40); q = (h - .1) / n
    for k in range(n):
        z0, z1 = .06 + k * q, .06 + (k + 1) * q
        for i in range(4):
            (a, c), (a2, c2) = C[i], C[(i + 1) % 4]; b.cyl(M, (a, c, z0 if k % 2 else z1), (a2, c2, z1 if k % 2 else z0), .013, n=6, caps=False)
    b.box(M, (x, 0, .03), (.62, .62, .05)); b.box(M, (x, 0, h + .02), (.46, .46, .04))
def beam(b, x0, x1, z, M):
    s, r = .19, .026; C = [(j * s, z + i * s) for i, j in ((-1, -1), (-1, 1), (1, 1), (1, -1))]
    for (c, h) in C: b.cyl(M, (x0, c, h), (x1, c, h), r, n=10)
    n = round((x1 - x0) / .40); q = (x1 - x0) / n
    for k in range(n):
        a0, a1 = x0 + k * q, x0 + (k + 1) * q
        for i in range(4):
            (c, h), (c2, h2) = C[i], C[(i + 1) % 4]; b.cyl(M, (a0 if k % 2 else a1, c, h), (a1 if k % 2 else a0, c2, h2), .013, n=6, caps=False)
def lamp(b, x, y, z, tilt, col, turn=0.0):
    """A stage projector on a yoke. The glass is lit, and the game adds the beam."""
    D = metal("#15171c", .38, .12); 
    with b.push(x, y, z, turn):
        b.box(D, (0, 0, -.03), (.1, .06, .1)); [b.box(D, (e * .17, 0, -.19), (.022, .05, .28)) for e in (-1, 1)]; b.box(D, (0, 0, -.06), (.36, .05, .022))
        with b.push(0, 0, -.27, 0, tilt):
            b.cyl(D, (0, .19, 0), (0, -.10, 0), .125, .145, n=18); b.cyl(D, (0, -.10, 0), (0, -.20, 0), .165, .172, n=18, caps=False); b.cyl(D, (0, .26, 0), (0, .19, 0), .07, .125, n=18)
            b.cyl(plain(col, .3, em=1.15), (0, -.150, 0), (0, -.152, 0), .150, n=18)
            for k in range(5): b.cyl(D, (0, .02 + k * .034, 0), (0, .034 + k * .034, 0), .142, n=18)
def speaker(b, x, y, w, h, turn):
    D, G = plain("#17181d", .75), metal("#0c0d10", .55, .05); E = plain("#d9d4c8", .5)
    with b.push(x, y, 0, turn):
        b.box(D, (0, 0, h / 2 + .06), (w, .46, h)); b.box(G, (0, -.236, h / 2 + .06), (w - .07, .015, h - .07)); r = w * .36
        for (z, q) in ((h * .30, r), (h * .74, r * .92)) if h > .8 else ((h * .5, r),):
            b.cyl(plain("#2b2d34", .6), (0, -.235, z + .06), (0, -.262, z + .06), q, q * .95, n=26, caps=False); b.cyl(plain("#16171c", .8), (0, -.262, z + .06), (0, -.2, z + .06), q * .84, q * .3, n=26, caps=False); b.cyl(plain("#33353d", .35, coat=.5), (0, -.205, z + .06), (0, -.235, z + .06), q * .3, q * .2, n=18)
        [b.box(metal("#9aa0a6", .3, .1, 1.0), (e * (w / 2 - .02), -.22, z), (.07, .05, .07)) for e in (-1, 1) for z in (.10, h + .02)]
        [b.cyl(plain("#0b0b0d", .9), (e * w * .36, 0, 0), (e * w * .36, 0, .06), .035, n=10) for e in (-1, 1)]
def case(b, x, y, w, d, h, turn, col="#22242b"):
    A = metal("#b9bec4", .3, .15, 1.0)
    with b.push(x, y, 0, turn):
        b.box(plain(col, .55, coat=.15), (0, 0, h / 2 + .09), (w, d, h)); [b.box(A, (i * w / 2, j * d / 2, h / 2 + .09), (.045, .045, h + .02)) for i in (-1, 1) for j in (-1, 1)]
        [b.box(A, (0, j * d / 2, z), (w + .02, .04, .04)) for j in (-1, 1) for z in (.10, h * .68, h + .08)]; [b.box(A, (i * w / 2, 0, z), (.04, d + .02, .04)) for i in (-1, 1) for z in (.10, h * .68, h + .08)]
        [b.box(A, (i * w * .28, -d / 2 - .012, h * .68), (.10, .03, .11)) for i in (-1, 1)]; [b.cyl(plain("#101114", .7), (i * w * .38, -d * .3 - .02, .045), (i * w * .38, -d * .3 + .02, .045), .045, n=14) for i in (-1, 1)]
def make(b):
    M = metal("#b3b8bf", .27, .06, 1.0); D = metal("#15171c", .45, .15); W2 = 1.52
    # a low platform with a metal floor and a line of light along its edge
    b.box(plain("#1b1c22", .6), (0, .25, .075), (2.62, 1.5, .13)); b.box(metal("#3a3e46", .42, .3, .6), (0, .25, .148), (2.66, 1.54, .02)); b.box(W.led("#ff4fd8", 5), (0, -.53, .085), (2.4, .015, .035)); b.box(metal("#8d9299", .3, .1, 1.0), (0, -.515, .146), (2.66, .03, .035))
    for x in (-W2, W2): tower(b, x, 3.72, M)
    beam(b, -W2 - .19, W2 + .19, 3.95, M); beam(b, -W2 - .19, W2 + .19, 3.17, M) if False else None
    # what hangs behind: black cloth in folds, with an opening in the middle
    for e in (-1, 1):
        n = 9
        for k in range(n): x = e * (.98 + k * .042); b.cyl(plain("#121118", .95, sheen=.4), (x, .30 + .03 * (k % 2), .12), (x, .30 + .03 * (k % 2), 3.72), .034, n=8, caps=False)
    b.box(plain("#121118", .95), (0, .34, 3.5), (2.7, .05, .5)); b.box(plain("#0d0c12", .95), (0, .95, 1.9), (2.7, .04, 3.7)); [b.box(plain("#0d0c12", .95), (e * 1.33, .62, 1.9), (.04, .66, 3.7)) for e in (-1, 1)]; b.box(plain("#0d0c12", .95), (0, .62, 3.74), (2.7, .7, .04))
    # the sign: a floor of tiles that light up
    b.box(D, (0, -.27, 3.95), (2.34, .12, .86)); b.box(metal("#c9cdd2", .3, .1, 1.0), (0, -.265, 3.95), (2.42, .09, .94)); b.box(plain("#0a0a10", .5), (0, -.334, 3.95), (2.26, .008, .78))
    c = ("#ff4fd8", "#35f0ff", "#ffe11f"); on = {(0, 0): 0, (1, 0): 0, (2, 0): 0, (3, 0): 0, (0, 1): 1, (1, 1): 1, (2, 1): 1}
    for i in range(6):
        for j in range(2): k = on.get((i, j)); b.box(plain("#1d1f2b", .35, coat=.6) if k is None else light(c[k], .75), (-.90 + i * .36, -.345, 3.77 + j * .36), (.315, .02, .315))
    for (x, col, t) in ((-1.05, "#ff4fd8", .16), (-.36, "#35f0ff", .05), (.36, "#ffe11f", -.05), (1.05, "#8a5bff", -.16)): lamp(b, x, -.05, 3.47, .95, col, t)
    for (x, col) in ((-W2, "#35f0ff"), (W2, "#ff4fd8")): lamp(b, x, -.33, 2.55, .75, col, -.2 if x > 0 else .2)
    speaker(b, 2.12, .02, .62, 1.12, -.16); speaker(b, 2.12, .05, .54, .5, -.16) if False else None
    with b.push(2.12, .05, 1.19): speaker(b, 0, 0, .56, .52, -.22)
    case(b, -2.12, .02, .66, .52, .56, .14); 
    with b.push(-2.12, .02, .65): case(b, 0, .02, .5, .42, .26, -.1, "#5a2320")
    # cables
    K_ = plain("#0c0c0f", .7)
    b.pipe(K_, [(1.9, -.25, .012), (1.62, -.52, .012), (1.1, -.68, .012), (.4, -.70, .012), (-.5, -.64, .012), (-1.3, -.60, .012), (-1.85, -.34, .012)], .014, n=6); b.pipe(K_, [(1.72, -.16, 3.8), (1.76, -.2, 2.6), (1.74, -.2, 1.2), (1.9, -.22, .3), (2.0, -.24, .1)], .011, n=6)
def add():
    n0 = set(bpy.data.objects); b = Build("gate")
    with b.push(*AT): make(b)
    b.done(0); return [o for o in bpy.data.objects if o not in n0]
def scene():
    """The finished street, only to throw its light and shadow on the gate."""
    K._m.clear(); bpy.ops.wm.open_mainfile(filepath=WORK + "/street.blend")
def look(path="/tmp/look/gate.png", spp=40, frm=None):
    scene(); add(); s = setup(spp); s.cycles.use_denoising = True; f = frm or (AT[0], -10.5, 2.6); K.size(1100, 900); K.camera(f, (AT[0], AT[1], 2.3), 21); s.render.filepath = path; s.render.image_settings.file_format = "PNG"; bpy.ops.render.render(write_still=True)
def mesh_():
    """The faces that can be seen, as one object with one map. The rest stays to throw its shadow."""
    scene(); add(); P = [p for p in soup() if p[6].startswith("gate")]; EYES[:] = [(AT[0] + x, y, z) for x in (-6, -3, 0, 3, 6, 12) for y in (-6, -12) for z in (1.5, 2.8, 4.6)]; seen, hidden = visible(P); print("faces", len(P), "seen", len(seen))
    for o in [o for o in bpy.data.objects if o.name.startswith("gate")]: bpy.data.objects.remove(o)
    join("rest_gate", hidden); o = join("map_gate", seen); unwrap(o, .0016); o.data.calc_loop_triangles(); print("tris", len(o.data.loop_triangles))
    s = bpy.context.scene; s.camera = None; K.size(1200, 900); K.camera((AT[0] + 1, -11, 2.8), (AT[0], AT[1], 2), 24); bpy.ops.wm.save_as_mainfile(filepath=WORK + "/gate.blend", compress=True)
FLOOR = (-16.4, 1.6, 12, 12)        # the piece of pavement that gets its shadow: x, y, width, depth
def shade(on):
    bpy.ops.wm.open_mainfile(filepath=WORK + "/gate.blend"); s = setup(48); x, y, w, d = FLOOR
    me = bpy.data.meshes.new("f"); me.from_pydata([(x, y, .124), (x + w, y, .124), (x + w, y + d, .124), (x, y + d, .124)], [], [(0, 1, 2, 3)]); me.uv_layers.new(name="uv").data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1]); m = bpy.data.materials.new("f"); m.use_nodes = True; me.materials.append(m); o = bpy.data.objects.new("f", me); s.collection.objects.link(o)
    if not on: [setattr(bpy.data.objects[n], "hide_render", True) for n in ("map_gate", "rest_gate")]
    im = bpy.data.images.new("f", 512, 512, float_buffer=True, alpha=False); im.colorspace_settings.name = "Linear Rec.709"; q = m.node_tree.nodes.new("ShaderNodeTexImage"); q.image = im; m.node_tree.nodes.active = q; bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}); a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); np.save(f"{WORK}/gate-shade-{'with' if on else 'without'}.npy", a.reshape(512, 512, -1)[::-1, :, :3].astype(np.float16)); print("shade", on)
if __name__ == "__main__":
    a = sys.argv[1:]
    dict(look=look, mesh=mesh_, bake=lambda: (bake("gate", SIZE, 24, "gate"), geometry_out(("map_gate",), "gate")), shade=lambda: shade(a[1] == "with"))[a[0]]()
