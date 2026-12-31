"""The store banner: the name as a stone sign that stands in the middle of the city.   python sign.py QUALITY SPP OUT.png [shapes.json]"""
import sys, os, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + "/../2026-12-30-city"); J = json.load(open(sys.argv[4] if len(sys.argv) > 4 else HERE + "/shapes.json")); OUT_ = os.path.abspath(sys.argv[3])
import bpy, square as Q; from square import *
WIDE = 19.6; k = WIDE / J["W"]; X0 = -WIDE / 2; BASE = 2.12; SY = -10; DAY = (4, 158, 1.5, .042, "#ff9a5c"); at = lambda p: (X0 + p[0] * k, BASE + (500 - p[1]) * k)
def stone(shapes, mat, front, back, bev=.035):
    """Outlines with their holes, as one stone with soft edges."""
    c = bpy.data.curves.new("st", "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"; c.extrude = (back - front) / 2 - bev; c.bevel_depth = bev; c.bevel_resolution = 2; c.offset = -bev
    for q in shapes:
        q = q[:-1] if q[0] == q[-1] else q; s = c.splines.new("POLY"); s.points.add(len(q) - 1); s.use_cyclic_u = True
        for i, p in enumerate(q): s.points[i].co = (*at(p), 0, 1)
    o = bpy.data.objects.new("st", c); c.materials.append(mat); o.location = (0, SY + (front + back) / 2, 0); o.rotation_euler = (math.pi / 2, 0, 0); bpy.context.scene.collection.objects.link(o)
def sign():
    Cr = plain("#ffe9c9", .55, em=.2); Sd = concrete("#8f2f16"); Rd = concrete("#7e2a13")
    for L in J["letters"]: stone(L, Sd, -.45, .75, .02); stone(L, Cr, -.60, -.44)
    [stone(g, Cr, -.53, -.38, .008) for g in J["hebrew"]]
    b = Build("base"); b.push(0, SY, 0); b.box(Rd, (0, .28, BASE / 2 - .02), (WIDE + 1.3, 1.35, BASE)); b.box(concrete("#5e5147"), (0, .28, .08), (WIDE + 2.1, 2.1, .16)); b.box(light("#ffd9a0", 14), (0, -1.0, .19), (WIDE + 1, .05, .04)); b.done(.035, 3)
if __name__ == "__main__":
    q, spp = float(sys.argv[1]), int(sys.argv[2]); K.reset(); K.FOG.update(density=.0022, start=45); p0 = P.place
    Q.people = lambda: None; Q.arrows = lambda b: None; P.place = lambda n, *a, **kw: None if (n == "lamp" and a[:2] == (9.6, -12)) or n in ("scooter", "bin", "bollard", "fountain-ring", "signpost") or n.startswith(("board-", "number-", "puzzle")) else p0(n, *a, **kw)
    build(); W.T[0] = (0, 0, 0, 0); sign(); K.size(1024, 500, q); W.cam(None, V((-1.8, -33, 2.2), (0, -2, 4.42), 29.6)); W.light_(0, DAY[0], off=DAY[1], s=DAY[2], clouds=.7, st=DAY[3], warm=DAY[4])
    for x in (-7.6, 0, 7.6):                                               # three lamps on the ground in front of it
        l = bpy.data.lights.new("spot", "AREA"); l.energy = 540; l.size = 3; l.color = (1, .82, .6); o = bpy.data.objects.new("spot", l); o.location = (x, SY - 11, 9); o.rotation_euler = (math.radians(63), 0, 0); l.spread = math.radians(70); bpy.context.scene.collection.objects.link(o)
    K.shoot(OUT_, spp)
