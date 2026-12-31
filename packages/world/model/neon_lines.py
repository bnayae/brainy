"""The lines of the signs of light, with nothing of Blender in it, so that the page can place their glow as well.

Every letter is drawn as the lines of its tubes, 200 units tall, in the words that `bend` knows:
M starts a tube, L goes straight, Q bends (the corner first, and then the end).
"""
import math

LETTERS = {
    "כ": (120, ["M0 200 L52 200 Q100 200 100 152 L100 48 Q100 0 52 0 L0 0"]),
    "י": (58, ["M0 200 L12 200 Q46 200 46 164 L46 104"]),
    # The leg goes over into the arch in one bend, and the short tube of the corner ends on it.
    "מ": (156, ["M0 0 Q2 78 34 140 Q62 200 98 200 Q140 200 140 152 L140 0 L74 0", "M2 200 L34 140"]),
    "ה": (124, ["M0 200 L62 200 Q104 200 104 158 L104 0", "M0 118 L0 0"]),
}
# A flask with flat shoulders: its lip, its outline, and the line of what is in it.
FLASK = ["M36 188 L108 188", "M50 188 L50 128 L4 32 Q-8 0 24 0 L120 0 Q152 0 140 32 L94 128 L94 188"]
LEVEL = "M22 66 L122 66"


def bend(line, step=9):
    """The points along a tube."""
    out, at = [], None
    words = line.split()
    while words:
        w = words.pop(0)
        k, x, y = w[0], float(w[1:]), float(words.pop(0))
        if k == "Q":
            ex, ey = float(words.pop(0)), float(words.pop(0))
            n = max(4, round((math.dist(at, (x, y)) + math.dist((x, y), (ex, ey))) / step / 2))
            out += [((1 - t) ** 2 * at[0] + 2 * t * (1 - t) * x + t * t * ex, (1 - t) ** 2 * at[1] + 2 * t * (1 - t) * y + t * t * ey) for t in [i / n for i in range(1, n + 1)]]
            x, y = ex, ey
        else:
            out.append((x, y))
        at = (x, y)
    return out


def width(word, gap=40):
    """How wide the flask and the word are together."""
    return sum(LETTERS[c][0] for c in word) + gap * (len(word) - 1) + 66 + 144


def glow(word, x, y, turn, up=2.47, unit=2.3 / 200, gap=40, every=34):
    """The haze around the tubes, on both sides of a sign that stands at (x, y): [x, height, -y, red, green, blue, size]."""
    out, c, s = [], math.cos(turn), math.sin(turn)
    for side in (-1, 1):
        at, lines = width(word, gap) / 2 - 144, []
        lines += [(at, line, (0.05, 0.30, 0.62)) for line in FLASK[1:]]
        at -= 66
        for letter in word:
            at -= LETTERS[letter][0]
            lines += [(at, line, (0.62, 0.10, 0.36)) for line in LETTERS[letter][1]]
            at -= gap
        for left, line, colour in lines:
            far, last = every / 2, None
            for p, q in ((u, w) for a, b in zip(bend(line), bend(line)[1:]) for u, w in [(a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8) for k in range(8)]):
                far += math.dist(last or (p, q), (p, q))
                last = (p, q)
                if far >= every:
                    far = 0
                    X, Y = (left + p) * unit * -side, 0.42 * side
                    out.append([round(v, 2) for v in (x + X * c - Y * s, up + q * unit, -(y + X * s + Y * c))] + [*colour, 1.15])
    return out


def lines(word, x, y, turn, up=2.47, unit=2.3 / 200, gap=40, out_=0.27):
    """The tubes themselves, on both sides of a sign at (x, y), as the page has them (y is up there): [red, green, blue, thickness, points], and the bubbles of the flask: [x, y, z, size]."""
    pink, blue = (1.0, 0.16, 0.56), (0.10, 0.60, 1.0)
    tubes, bubbles, c, s = [], [], math.cos(turn), math.sin(turn)
    for side in (-1, 1):
        put = lambda p, q, y_=out_: [round(v, 3) for v in (x + (p * unit * -side) * c - y_ * side * s, up + q * unit, -(y + (p * unit * -side) * s + y_ * side * c))]
        at = width(word, gap) / 2 - 144
        tubes += [[*blue, 0.115, [put(at + p, q) for p, q in bend(line, 12)]] for line in FLASK] + [[*blue, 0.07, [put(at + p, q) for p, q in bend(LEVEL)]]]
        bubbles += [[*put(at + p, q), r] for p, q, r in ((52, 30, 0.10), (92, 38, 0.13), (72, 98, 0.08), (74, 146, 0.10), (60, 222, 0.12), (92, 244, 0.16), (64, 268, 0.09))]
        at -= 66
        for letter in word:
            at -= LETTERS[letter][0]
            tubes += [[*pink, 0.13, [put(at + p, q) for p, q in bend(line, 12)]] for line in LETTERS[letter][1]]
            at -= gap
    return dict(tubes=tubes, bubbles=bubbles, out=[round(-s, 4), 0, round(-c, 4)], back=round(out_ - 0.112, 3))
