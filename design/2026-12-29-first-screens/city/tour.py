"""python tour.py QUALITY SPP NAME-VIEW,...   Pictures from inside the whole world, one build for all of them. Quality 0 only says where the places are."""
import sys, json, math; sys.path.insert(0, ".")
import kit as K, world as W, lines
from scenes3d import V, rider
SIZE = dict(phone=(1560, 720), tall=(720, 1560), wide=(1920, 1200))
SH = {f"n_{n}": dict(home=n, views=dict(wide=W.SHOTS[n])) for n in W.SHOTS if n not in ("map", "square")}
SH["world"] = dict(home="square", views=dict(wide=W.SHOTS["square"], phone=V((2, -40, 6.6), (0, 20, 8), 42), tall=V((2, -40, 7.4), (0, 20, 10.5), 66)))
SH["login"] = dict(views=dict(wide=V((-14, -108, 42), (18, 10, 12), 48, (0, .02)), tall=V((-14.2, -108, 41.6), (-5, 10, 2), 60, (0, .10))))
SH["map"] = dict(elev=36, fog=0, views=dict(wide=V((2, -330, 250), (2, 0, 0), 45, (-.145, .01)), phone=V((2, -330, 250), (2, 6, 0), 45, (-.185, 0))))
SH["n_map"] = dict(elev=36, views=dict(wide=V((-8, -330, 215), (-8, 6, 0), 38)))
SH["door"] = dict(home="fractions", views=dict(wide=V((-3.2, -30, 2.7), (-11, 0, 5.4), 47, (-.17, 0)), phone=V((-3.2, -29, 2.6), (-11, 0, 4.7), 41, (-.21, 0))))
def marks(n):
    p = lambda k, x, y, z: (W.T.__setitem__(0, W.place(k)), W.at(x, y, z))[1]
    if n == "world": return dict(geometry=p("geometry", 1, 15, 21), fractions=p("fractions", -17, 2, 14), tower=p("times", 0, 0, 14), division=p("division", 0, 20, 26))
    if n == "map": return dict(geometry=p("geometry", 0, 15, 22), fractions=p("fractions", 0, 10, 20), tower=p("times", 0, 15, 30), division=p("division", 0, 20, 24), dna=p("dna", 0, 5, 27), words=p("words", 0, 16, 14), globe=p("earth", 0, 10, 38), next=p("next", 0, 2, 15), me=(0, 0, 9))
    return {}
if __name__ == "__main__":
    q, spp, L = float(sys.argv[1]), int(sys.argv[2]), [x.rsplit("-", 1) for x in sys.argv[3].split(",")]; K.reset(); K.FOG.update(density=.0002 if L[0][0].endswith("map") else .0010, start=90)
    if q: W.build()
    if q and any(n == "login" for n, _ in L): f = W.HM; rider((-15.5, -96, 37.6), math.pi * 1.04); rider((14, -70, 33), math.pi * .9, 1.0, "#ff4f7a")
    if q and any(n == "door" for n, _ in L): W.T[0] = W.place("fractions"); W.who("stand", -5.6, -21.5, math.pi * 1.06, sc=1.1); W.T[0] = (0, 0, 0, 0)
    for n, v in L:
        s = SH[n]; w, h = SIZE[v]; K.size(w, h, q or 1); a = W.cam(s.get("home"), s["views"][v]); json.dump({k: K.mark(p) for k, p in marks(n).items()}, open(f"shots/{n}-{v}.json", "w"))
        if q: W.light_(a, s.get("elev", 18)); K.shoot(f"shots/{n}-{v}.png", spp); K.size(w, h, min(.9, q * 1.34)); lines.passes(f"shots/{n}-{v}", 5)
