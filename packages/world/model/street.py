"""The street of roofs as a light model for a phone: built from the approved design's kit, with the sun painted on beforehand.

python street.py mesh        builds it and writes the visible faces to work/street.npz, and what Blender needs to work/street.blend
python street.py bake NAME SIZE SAMPLES   paints one map (near, ground, far): colour with light, light alone, and plain colour
python street.py sky         draws the sky with and without the neighbourhood behind it
The roofs and the statues are not here: they change with every question, so the game makes them.
"""
import sys, os, math, random, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get("STREET_WORK", HERE + "/work"); CITY = os.environ.get("CITY", HERE + "/../../../design/2026-12-29-first-screens/city")
sys.path.insert(0, CITY); os.chdir(CITY); os.makedirs(WORK, exist_ok=True)
import bpy
MODEL = HERE        # the city has a HERE of its own
import kit as K
from scenes3d import *
if not os.path.exists(K.TEX + "byebored.png"): from PIL import Image; Image.open(MODEL + "/pictures/byebored.webp").save(K.TEX + "byebored.png")      # the name on the wall
_out = K.Nodes.out
K.Nodes.out = lambda s, sh, fog=True: _out(s, sh, False)          # the game adds the haze by itself
LIGHT = dict(elev=27, rot=212, s=5.6, clouds=.75)                 # the sun of screen 8
EYES = [(x, y, z) for x in (-9, 0, 9, 20, 30, 40) for y in (-24, -12.5, -8) for z in (1.6, 3.2, 4.6)]
HOUSES = ((-6.6, 4.0, 2, 1), (0, 3.6, 1, 2), (7.0, 6.4, 3, 3))   # x, width, windows, seed
STANDS = (23.5, 30.0, 36.5)                                      # the statues' stands

def house(x, w, n, seed):
    Wm = (brick("#cbb694", "#b39b78", "#d8cdb9"), brick(), plaster("#e9e6df", .3))[seed - 1]
    b = Build("house"); b.push(x, 6.6, .12); r = random.Random(seed); H = 3.3; F = metal("#1b1f24", .35, 0.0); d = 4.2; bw = w / n; dr = n // 2 if n % 2 else 0
    for i in range(n + 1): b.box(Wm, (max(-w / 2 + .15, min(w / 2 - .15, -w / 2 + i * bw)), .2, H / 2), (.62 if 0 < i < n else .34, .4, H))
    b.box(Wm, (0, .194, H - .25), (w, .4, .5))        # a hair in front, or two faces on one plane paint each other black
    for i in range(n):
        q = -w / 2 + (i + .5) * bw; ww = bw - .5
        if i == dr:
            b.box(plain("#ffc21f" if seed != 2 else "#1b1f24", .4, coat=.4), (q, .26, 1.15), (min(ww, 1.1), .08, 2.3)); b.box(F, (q, .22, 2.55), (ww, .08, .5)); b.box(concrete(), (q, -.3, .06), (1.5, .8, .14))
            [b.box(F, (q + s * (ww / 2 + min(ww, 1.1) / 2) / 2, .26, 1.2), (max(.02, ww / 2 - min(ww, 1.1) / 2), .08, 2.6)) for s in (-1, 1)]
        else: b.box(Wm, (q, .19, .4), (bw - .03, .4, .8)); window(b, q, .8, ww, H - 1.3, .2, F, None, "loft", .7, r=r)
    for s in (-1, 1):
        with b.push(s * w / 2, d / 2, 0, s * math.pi / 2): b.box(Wm, (0, .2, H / 2), (d, .4, H))
    b.box(plain("#151210", .9), (0, d / 2 + .3, H / 2), (w - .9, d - 1.2, H - .3)); b.box(concrete("#c9c2b4"), (0, d / 2 - .08, H + .0), (w + .22, d + .3, .10))
    if seed == 2: b.pic(image("pi", "", .3), (0, .215, 1.18), 1.9, 1.75, sink=.005)
    b.done(0)
def paint_floor(g):
    for (P, c) in (([(-14, -9), (-3, -9), (-8.5, 0)], "#ff5a3c"), ([(-3, -9), (4, -9), (.4, -3.2)], "#ffc21f"), ([(4, -9), (15, -9), (9.5, .5)], "#19b5bd"), ([(-8.5, 0), (-3, -9), (.4, -3.2), (-1.5, 1.6)], "#5b2a9e"), ([(.4, -3.2), (4, -9), (9.5, .5), (2, 1.6)], "#f4efe4"), ([(-15, 1.6), (-14, -9), (-8.5, 0), (-10, 1.6)], "#0f7f88"), ([(15, -9), (16, 1.6), (9.8, 1.6), (9.5, .5)], "#d8347a"),
                   ([(18.5, -8), (26, -8), (22, 0)], "#19b5bd"), ([(26, -8), (34, -8), (30, -1)], "#ff5a3c"), ([(34, -8), (41.5, -8), (38, 0)], "#ffc21f"), ([(22, 0), (26, -8), (30, -1), (29, 1.4), (23, 1.4)], "#f4efe4"), ([(30, -1), (34, -8), (38, 0), (37, 1.4), (31, 1.4)], "#5b2a9e")):
        e = -9 if P[0][0] < 17 else -8
        for Q in (P, [(x, 2 * e - y) for x, y in P]): g.face(paint(c, .24), [(x, y, .006) for x, y in Q], Q, group="pic")        # and once more towards us, or a phone held upright shows only an empty road below
    # The edges and the lines of the circles are drawn by the game: court.py takes them out of the maps, and rooftops/court.json has the same sizes
def build():
    K.reset()
    g = Build("ground"); g.box(asphalt(-3.0), (15, -12.2, -.1), (90, 27.6, .2), skip="b"); g.box(tiles(), (15, 7.8, .06), (90, 12.4, .12), skip="b"); paint_floor(g); g.done(0)
    for h in HOUSES: house(*h)
    w = Build("near"); [(w.box(brick(), (-35 + i * 10, 14, 2.0), (10, .4, 4), off=(i * .003, 0)), w.box(concrete("#c2baac"), (-35 + i * 10, 14, 4.04), (10, .62, .16))) for i in range(11)]
    for (a, x, ww, hh) in (("pi", -3.4, 3.4, 3.1), ("sigma", 3.0, 4.6, 3.0), ("tags2", -11.5, 6, 2.6), ("tags1", 13.8, 5.4, 3.3), ("sigma", 30, 4.4, 2.9), ("tags2", 21.6, 5.4, 2.4), ("pi", 38.6, 3.2, 2.9), ("byebored", 44.4, 5.6, 2.43), ("tags1", -18.5, 5.0, 3.0)): w.pic(image(a, "brick", .35), (x, 13.8, 1.95), ww, hh)
    for x in (-13, 13.8):
        w.cyl(metal("#20252b", .4, .2), (x, 1.6, 0), (x, 1.6, 3.4), .09, n=10); w.cyl(metal("#20252b", .4, .2), (x, 1.6, 3.3), (x, .6, 3.5), .06, n=8); w.box(plain("#f3f3ef", .3, coat=.5), (x, .5, 3.7), (1.8, .06, 1.1)); w.pipe(plain("#ff5a1c", .4), [(x + math.cos(t) * .23, .2 + math.sin(t) * .23, 3.35) for t in [6.283 * i / 14 for i in range(15)]], .014, n=5)
    for x in STANDS: w.box(concrete("#d3cbbd"), (x, 4.6, .42), (2.3, 1.3, .62)); w.box(concrete("#ece6da"), (x, 4.6, .78), (2.6, 1.6, .12)); w.box(W.led("#35f0ff", 5), (x, 3.94, .45), (2.0, .04, .05))
    for x in (18.4, 41.8): w.box(wood(), (x, 3.4, .52), (2.2, .6, .1)); [w.box(metal("#20252b", .4, .2), (x + s * .8, 3.4, .29), (.1, .5, .36)) for s in (-1, 1)]
    w.done(0)
    t = [prototype(tree, seed=1, n=5000), prototype(tree, seed=8, h=6.6, n=5000, col=("#4a6a1e", "#a9a42c"))]
    for i, (x, y, q) in enumerate(((-10.8, 9, 1), (12.6, 10, 1.05), (-15, 5, .9), (17, 6, 1), (44.5, 6, 1.05), (26.6, 10.4, .8), (34, 10.6, .85))): clone(t[i % 2], x, y, .1, i, q)
    B, Bd = Build.done, W.b_done if hasattr(W, "b_done") else None
    Build.done = lambda s, bevel=.012, seg=2, coll=None: B(s, 0, seg, coll)        # no rounded edges far away
    W.TR.clear(); K_tree = [prototype(tree, seed=1, n=500, h=7), prototype(tree, seed=4, n=500, h=6, col=("#3f6a1e", "#9fb03c"))]; W.TR.extend(K_tree + [K_tree[0], K_tree[1]])
    n0 = set(bpy.data.objects); back("geometry", 66, 0); W.TR.clear(); Build.done = B
    for o in set(bpy.data.objects) - n0: o["far"] = 1
    light_day(**LIGHT)

def soup():
    """Every visible face of the scene, in world space, with its material and its old maps."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); parts = []
    for it in dg.object_instances:
        o = it.object
        if o.type != "MESH": continue
        me = o.to_mesh(); me.calc_loop_triangles(); n = len(me.vertices); M = np.array(it.matrix_world)
        co = np.empty(n * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        src = o.original; far = 1 if src.get("far") or (it.is_instance and it.parent and it.parent.original.get("far")) else 0; mat = me.materials[0].name if me.materials else ""
        L = [me.uv_layers.get(k) for k in ("uv", "m")]; win = me.color_attributes.get("win")
        for p in me.polygons:
            ls = list(p.loop_indices); vs = list(p.vertices)
            parts.append((co[vs], mat, far, [tuple(q.data[i].uv) for i in ls] if (q := L[0]) else None, [tuple(q.data[i].uv) for i in ls] if (q := L[1]) else None, [tuple(win.data[i].color) for i in ls] if win else None, src.name))
        o.to_mesh_clear()
    return parts
def visible(parts):
    from mathutils.bvhtree import BVHTree
    V, F = [], []
    for p in parts: i = len(V); V.extend(map(tuple, p[0])); F.append(tuple(range(i, i + len(p[0]))))
    tree_ = BVHTree.FromPolygons(V, F, epsilon=0); keep = []; eyes = [Vector(e) for e in EYES]
    for k, p in enumerate(parts):
        P = p[0]; c = P.mean(0); n = np.zeros(3)
        for i in range(len(P)): n += np.cross(P[i], P[(i + 1) % len(P)])
        L = np.linalg.norm(n)
        if L < 1e-9 or (p[2] and P[:, 2].max() < 3.2): continue        # the wall hides the far floor
        n = n / L; leaf_ = p[1].startswith("leaf"); size = math.sqrt(L / 2)
        pts = [c] + [c * .25 + q * .75 for q in P[:: max(1, len(P) // 6)]]
        if size > 2: pts += [c * (1 - a) + (P[i] * (1 - b_) + P[(i + 1) % len(P)] * b_) * a for i in range(len(P)) for a in (.35, .6, .9) for b_ in (0, .33, .66)]
        ok = False
        for e in eyes:
            ev = np.array(e)
            if not leaf_ and n @ (ev - c) <= .002 * np.linalg.norm(ev - c): continue
            for q in pts:
                t_ = Vector(q + (ev - q) * .0012 / max(.02, np.linalg.norm(ev - q)) * 2); d = e - t_; hit = tree_.ray_cast(t_, d.normalized(), d.length)
                if hit[0] is None or hit[2] == k: ok = True; break
            if ok: break
        if ok: keep.append(k)
    s_ = set(keep); return [parts[k] for k in keep], [q for k, q in enumerate(parts) if k not in s_]
def group(p):
    if p[1].startswith(("leaf", "bark")): return "leaf"          # painted by the corner, not by a map
    if p[1].startswith(("water", "shallow")): return "sea"
    if p[2]: return "far"
    if p[1].startswith("img_"): return "decal"                    # pictures on the walls, see-through around
    return "ground" if p[6].startswith("ground") else "near"
def join(name, parts):
    """One object with a fresh map called `atlas`, and the old maps for the design's materials."""
    V, F, A = [], [], {}; mats = sorted({p[1] for p in parts})
    for p in parts:
        idx = []
        for q in p[0]:
            k = tuple(np.round(q, 4)); 
            if k not in A: A[k] = len(V); V.append(k)
            idx.append(A[k])
        F.append(idx)
    ok = [i for i, f in enumerate(F) if len(set(f)) == len(f)]; parts = [parts[i] for i in ok]; F = [F[i] for i in ok]
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); [me.materials.append(bpy.data.materials[m]) for m in mats]; me.polygons.foreach_set("material_index", [mats.index(p[1]) for p in parts])
    u, m, w = me.uv_layers.new(name="uv"), me.uv_layers.new(name="m"), me.color_attributes.new("win", "FLOAT_COLOR", "CORNER")
    for k, layer in ((3, u), (4, m)): layer.data.foreach_set("uv", [c for p in parts for q in (p[k] or [(0, 0)] * len(p[0])) for c in q])
    w.data.foreach_set("color", [c for p in parts for q in (p[5] or [(0, 0, 0, 0)] * len(p[0])) for c in q])
    a = me.uv_layers.new(name="atlas"); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.uv_layers.active = a; a.active_render = False
    return o
def unwrap(o, margin):
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin_method="FRACTION", margin=margin, rotate=True); bpy.ops.object.mode_set(mode="OBJECT")
def main_mesh():
    t = time.time(); build(); print("built", round(time.time() - t, 1), flush=True); P = soup(); print("faces", len(P), round(time.time() - t, 1), flush=True); P, hidden = visible(P); print("seen", len(P), round(time.time() - t, 1), flush=True)
    G = {}; [G.setdefault(group(p), []).append(p) for p in P]; print({k: len(v) for k, v in G.items()})
    old = [o for o in bpy.data.objects if o.type == "MESH"]
    join("rest", hidden + G.get("sea", [])); lf = join("leaf", G["leaf"]); lf.data.color_attributes.new("lit", "FLOAT_COLOR", "CORNER")
    [bpy.data.objects.remove(o) for o in old]        # what isn't seen stays only to cast shadows
    for n in ("near", "ground", "far", "decal"):
        o = join("map_" + n, G[n])
        if n == "ground":      # laid flat: x and y are the map
            me = o.data; a = me.uv_layers["atlas"].data
            for l in me.loops: v = me.vertices[l.vertex_index].co; a[l.index].uv = ((v.x + 30) / 90, (v.y + 26) / 40)
        else: unwrap(o, dict(near=.0010, far=.0013, decal=.004)[n])
        me = o.data; me.calc_loop_triangles(); print(n, "tris", len(me.loop_triangles), round(time.time() - t, 1), flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=WORK + "/street.blend", compress=True)
def finish(a, look=1.0):
    """The same finish as the design's pictures: a little more colour and contrast."""
    g = a.mean(-1, keepdims=True); a = np.clip(g + (a - g) * (1 + .22 * look), 0, 1); return a * (1 - .45 * look) + (a * a * (3 - 2 * a)) * .45 * look
def setup(spp):
    s = bpy.context.scene; s.render.engine = "CYCLES"; c = s.cycles; c.device = "CPU"; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.max_bounces = 4; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.transparent_max_bounces = 8
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.use_light_tree = True; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"
    if bpy.data.objects.get("map_decal"): bpy.data.objects["map_decal"].visible_shadow = False; bpy.data.objects["map_decal"].visible_diffuse = False
    if not s.camera: K.size(1560, 720); K.camera((4, -14.4, 3.2), (4, 6.6, 3.3), 38)
    return s
def show(im, path):
    """Saves a painted map the way the screen would show it."""
    s = bpy.context.scene; f = s.render.image_settings; f.file_format = "PNG"; f.color_mode = "RGB"; f.color_depth = "16"; im.save_render(path, scene=s)
def bake(name, W_, spp, file="street"):
    bpy.ops.wm.open_mainfile(filepath=f"{WORK}/{file}.blend"); s = setup(spp); o = bpy.data.objects["map_" + name]; H_ = W_ // 2 if name == "ground" else W_; t = time.time(); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
    o.data.uv_layers.active = o.data.uv_layers["atlas"]; b = s.render.bake; b.view_from = "ACTIVE_CAMERA"; b.margin = 6; b.margin_type = "EXTEND"
    def one(kind, w, h, n, **k):
        im = bpy.data.images.new(kind, w, h, float_buffer=True, alpha=False); im.colorspace_settings.name = "Linear Rec.709"; s.cycles.samples = n
        for m in o.data.materials:
            q = m.node_tree.nodes.get("bake") or m.node_tree.nodes.new("ShaderNodeTexImage"); q.name = "bake"; q.image = im; m.node_tree.nodes.active = q
        bpy.ops.object.bake(type=kind, **k); print(name, kind, w, round(time.time() - t, 1), flush=True); return im
    show(one("COMBINED", W_, H_, spp, pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "TRANSMISSION", "EMIT"} | (set() if name == "ground" else {"GLOSSY"})), f"{WORK}/{name}-color.png")
    if name == "decal":          # where the paint is
        for m in o.data.materials:
            nt = m.node_tree; b_ = next(q for q in nt.nodes if q.type == "BSDF_PRINCIPLED").inputs["Alpha"]; e = nt.nodes.new("ShaderNodeEmission"); out = next(q for q in nt.nodes if q.type == "OUTPUT_MATERIAL")
            if b_.is_linked: nt.links.new(b_.links[0].from_socket, e.inputs[0])
            nt.links.new(e.outputs[0], out.inputs[0])
        im = one("EMIT", W_, H_, 8); a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); np.save(f"{WORK}/decal-alpha.npy", a.reshape(H_, W_, -1)[::-1, :, 0].astype(np.float16)); return
    for kind, pf in (("light", {"DIRECT", "INDIRECT"}), ("plain", {"COLOR"})):
        im = one("DIFFUSE", W_ // 2, H_ // 2, spp if kind == "light" else 4, pass_filter=pf); a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); np.save(f"{WORK}/{name}-{kind}.npy", a.reshape(H_ // 2, W_ // 2, -1)[::-1, :, :3].astype(np.float16))
def leaves_():
    bpy.ops.wm.open_mainfile(filepath=WORK + "/street.blend"); s = setup(48); o = bpy.data.objects["leaf"]; bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); o.data.color_attributes.active_color = o.data.color_attributes["lit"]
    s.render.bake.target = "VERTEX_COLORS"; bpy.ops.object.bake(type="COMBINED", pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "GLOSSY", "TRANSMISSION", "EMIT"}); me = o.data; n = len(me.loops); a = np.empty(n * 4, np.float32); me.color_attributes["lit"].data.foreach_get("color", a)
    f = len(me.polygons); im = bpy.data.images.new("l", 512, f // 512 + 1, float_buffer=True); im.colorspace_settings.name = "Linear Rec.709"; st = np.array([p.loop_start for p in me.polygons]); c = np.zeros(((f // 512 + 1) * 512, 4), np.float32); c[:f] = np.add.reduceat(a.reshape(-1, 4), st) / np.array([p.loop_total for p in me.polygons])[:, None]; c[:, 3] = 1; im.pixels.foreach_set(c.ravel()); im.update(); show(im, WORK + "/leaf-color.png"); print("leaves", f)
def geometry_out(names=("map_near", "map_ground", "map_far", "map_decal", "leaf"), file="street"):
    """Vertices, maps and triangles of the finished objects, for pack.py."""
    bpy.ops.wm.open_mainfile(filepath=f"{WORK}/{file}.blend"); d = {}
    for n in names:
        me = bpy.data.objects[n].data; me.calc_loop_triangles(); V = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", V); L = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", L); T = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get("loops", T); u = np.empty(len(me.loops) * 2); me.uv_layers["atlas"].data.foreach_get("uv", u)
        pt = np.empty(len(me.loop_triangles), int); me.loop_triangles.foreach_get("polygon_index", pt); mi = np.empty(len(me.polygons), int); me.polygons.foreach_get("material_index", mi); ps = np.empty(len(me.polygons), int); me.polygons.foreach_get("loop_start", ps); pn = np.empty(len(me.polygons), int); me.polygons.foreach_get("loop_total", pn)
        d |= {n + "_v": V.reshape(-1, 3), n + "_l": L, n + "_t": T.reshape(-1, 3), n + "_u": u.reshape(-1, 2), n + "_pt": pt, n + "_mi": mi, n + "_ps": ps, n + "_pn": pn, n + "_m": np.array([m.name for m in me.materials])}
    np.savez(f"{WORK}/{file}.npz", **d)
def sky_():
    """The far end of the world as one wide picture: only sky, or sky with the neighbourhood for phones that can't carry it."""
    bpy.ops.wm.open_mainfile(filepath=WORK + "/street.blend"); s = setup(48); s.cycles.use_denoising = True; cam = bpy.data.cameras.new("p"); o = bpy.data.objects.new("p", cam); s.collection.objects.link(o); s.camera = o; o.location = (10, -11, 3.2); o.rotation_euler = (math.pi / 2, 0, 0)
    cam.type = "PANO"; cam.panorama_type = "EQUIRECTANGULAR"; cam.longitude_min, cam.longitude_max, cam.latitude_min, cam.latitude_max = [math.radians(q) for q in (-100, 100, -8, 60)]; s.render.resolution_x, s.render.resolution_y = 3000, 1020; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGB"; s.render.image_settings.color_depth = "8"
    for n in ("map_near", "map_ground", "map_decal", "leaf"): bpy.data.objects[n].hide_render = True
    s.render.filepath = WORK + "/sky-far.png"; bpy.ops.render.render(write_still=True); [setattr(bpy.data.objects[n], "hide_render", True) for n in ("map_far", "rest")]; s.render.filepath = WORK + "/sky-only.png"; bpy.ops.render.render(write_still=True)
if __name__ == "__main__":
    a = sys.argv[1:]
    dict(mesh=main_mesh, bake=lambda: bake(a[1], int(a[2]), int(a[3])), leaves=leaves_, out=geometry_out, sky=sky_)[a[0]]()
