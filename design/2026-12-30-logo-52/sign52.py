"""The store banner: the wordmark as a stone sign that stands in the square.   ../b/v/bin/python sign52.py QUALITY SPP OUT"""
import sys, json, bpy, math
import square as Q; from square import *
J = json.load(open(sys.argv[4] if len(sys.argv) > 4 else "shapes.json")); k = 17.5 / J["W"]; X0 = -8.75; BASE = 2.0
def sign(b):
    St = plain("#ffe9c9", .55, em=.2); Sd = concrete("#8f2f16"); Rd = concrete("#7e2a13"); pt = lambda p: (X0 + p[0] * k, BASE + (500 - p[1]) * k)
    for q in J["letters"]:
        P_ = [pt(p) for p in q]; ar = sum(P_[i][0] * P_[(i + 1) % len(P_)][1] - P_[(i + 1) % len(P_)][0] * P_[i][1] for i in range(len(P_))); P_ = P_ if ar > 0 else P_[::-1]; b.prism(Sd, P_, -.45, .75, group="b"); b.prism(St, P_, -.58, -.44, group="b")
    b.box(Rd, (0, .28, BASE / 2 - .02), (18.9, 1.35, BASE)); b.box(concrete("#5e5147"), (0, .28, .08), (19.7, 2.1, .16))
    b.cyl(metal("#3a2a22", .4, .2), (X0 + 1868 * k, .1, BASE + 3), (X0 + 1868 * k, .1, BASE + (500 + 60) * k), .06, n=12)
    b.box(light("#ffd9a0", 14), (0, -1.0, .19), (18.6, .05, .04))
def line_():
    c = bpy.data.curves.new("he", "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"; c.extrude = .09; c.bevel_depth = .008
    for g in J["hebrew"]:
        for q in g:
            q = q[:-1] if q[0] == q[-1] else q; s = c.splines.new("POLY"); s.points.add(len(q) - 1); s.use_cyclic_u = True
            for i, p in enumerate(q): s.points[i].co = (X0 + p[0] * k, BASE + (500 - p[1]) * k, 0, 1)
    o = bpy.data.objects.new("he", c); c.materials.append(plain("#ffe9c9", .55, em=.2)); o.location = (0, SY - .44, 0); o.rotation_euler = (math.pi / 2, 0, 0); bpy.context.scene.collection.objects.link(o)
SY = -10; DAY = (4, 158, 1.5, .042, "#ff9a5c")
if __name__ == "__main__":
    q, spp, out = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; K.reset(); K.FOG.update(density=.0022, start=45)
    Q.people = lambda: None; Q.arrows = lambda b: None; g0 = Q.go
    Q.go = lambda n, *a, **kw: None if n in ("sc", "bi", "bo", "ft") else g0(n, *a, **kw)
    build(); W.T[0] = (0, 0, 0, 0); b = Build("s52"); b.push(0, SY, 0, 0); sign(b); b.done(.035, 3); line_()
    K.size(1024, 500, q); W.cam(None, V((-1.8, -33, 2.2), (0, -2, 4.75), 32)); W.light_(0, DAY[0], off=DAY[1], s=DAY[2], clouds=.7, st=DAY[3], warm=DAY[4])
    for x in (-7, 0, 7):
        l = bpy.data.lights.new("spot", "AREA"); l.energy = 520; l.size = 3; l.color = (1, .82, .6); o = bpy.data.objects.new("spot", l); o.location = (x, SY - 11, 9); o.rotation_euler = (math.radians(63), 0, 0); l.spread = math.radians(70); bpy.context.scene.collection.objects.link(o)
    K.shoot(out, spp)
