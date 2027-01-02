"""The ways of the journey as thin lines: python3 lines.py OUT.json FOUND.json...

FOUND is what net.py found on Natural Earth 5 (public domain): for each way its length and its points. Here they become few
points, in hundredths of a degree, each as the step from the one before, so that the Pacific isn't torn in the middle."""
import json, math, sys

NAMES = dict(portsaid="port-said", sf="san-francisco", ny="new-york", seydis="seydisfjordur", dar="dar-es-salaam")
WANTED = """ship haifa-portsaid, ship haifa-brindisi, ship portsaid-brindisi, ship portsaid-dar, ship portsaid-yokohama,
ship singapore-dar, ship dar-rio, ship singapore-yokohama, ship yokohama-sf, ship callao-yokohama, ship sf-halifax,
ship sf-ny, ship callao-sf, ship callao-ny, ship rio-callao, ship rio-brindisi, ship rio-ny, ship rio-reykjavik,
ship ny-reykjavik, ship halifax-reykjavik, ship hirtshals-seydis, rail sf-halifax, rail sf-ny, rail hirtshals-brindisi,
road sf-halifax, road hirtshals-brindisi, road seydis-reykjavik, road rio-callao"""
BY = dict(ship="ship", rail="train", road="car")
WIDE = 0.16


def unit(p):
    a, b = map(math.radians, p)
    return (math.cos(b) * math.sin(a), math.sin(b), math.cos(b) * math.cos(a))


def far(p, a, b):
    """How far a point is from the line between two others, in degrees."""
    u, v, w = unit(p), unit(a), unit(b)
    d = [y - x for x, y in zip(v, w)]
    t = sum((x - y) * z for x, y, z in zip(u, v, d)) / (sum(x * x for x in d) or 1)
    t = min(1, max(0, t))
    return math.degrees(math.dist(u, [x + y * t for x, y in zip(v, d)]))


def thin(points):
    if len(points) < 3:
        return points
    long = math.degrees(math.dist(unit(points[0]), unit(points[-1])))
    i, most = max(((i, far(p, points[0], points[-1])) for i, p in enumerate(points[1:-1], 1)), key=lambda x: x[1])
    # A long step would go under the ground of the globe.
    if most < WIDE and long < 2.6:
        return [points[0], points[-1]]
    if most < WIDE:
        i = len(points) // 2
    return thin(points[: i + 1])[:-1] + thin(points[i:])


found = {}
for f in sys.argv[2:]:
    found.update(json.load(open(f)))
out = {}
for way in (w.strip() for w in WANTED.replace("\n", " ").split(",")):
    kind, ends = way.split(" ")
    a, b = ends.split("-")
    points = thin([tuple(p) for p in found[way][1]])
    flat, was = [], (0, 0)
    for lon, lat in points:
        x, y = round(lon * 100), round(lat * 100)
        dx = x - was[0]
        if flat:
            dx = (dx + 18000) % 36000 - 18000
        flat += [dx, y - was[1]]
        was = (was[0] + dx, y)
    out[f"{BY[kind]} {NAMES.get(a, a)} {NAMES.get(b, b)}"] = flat
json.dump(out, open(sys.argv[1], "w"), separators=(",", ":"))
print({k: len(v) // 2 for k, v in out.items()})
