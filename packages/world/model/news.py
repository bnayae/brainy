"""The pictures of the street's newspaper, in the flat inks of its press, from the photographs of news.mjs.

    python3 packages/world/model/news.py PHOTOS [eat,...]

Writes assets/words/news-*.avif, one for each thing that happens, and news.json beside the code: where each picture is.

A painting from the game doesn't survive being brought down to a few inks: its faces get blotches, and dark clothes become
one black mass. So each part is printed for itself. Skin has two tones and nothing else on it but eyes, brows, nose and
mouth. Dark clothes are lighter than the line of ink, and their light comes from the shape and not from the painting.
It needs numpy, opencv-python-headless and Pillow.
"""

import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[1]
ASSETS = HERE / "assets/words"
TABLE = HERE / "src/town/words/news.json"
TURNS = ("spill", "plant", "eat", "open", "write", "paint", "rain")
STATES = ("before", "midst", "after")
# So many dots has a metre in what is printed, and so wide is the line of ink around it.
METRE, LINE = 262, 2.6


def ink(h: str) -> np.ndarray:
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], np.float32)


INK = ink("#1f2229")
INKS = np.array(
    [
        ink(h)
        for h in (
            "#8f9197 #fbf1d8 #e9d3a4 #f0b83c #d9534a #a8352f #f2a3a0 #8a5a38 #c08a58 #2f9d97 #1f6f6c #7cc4bd #5d9a3e "
            "#d9924a #e6a75e #b9a58c #5b5f68 #3f6fb0 #3b3f8f #cfe2e6 #a9c6ce #b9bac0 #fffdf7"
        ).split()
    ]
)
SKIN, SKIN_DARK, WHITE = ink("#b06a3e"), ink("#86492b"), ink("#fdf8ea")
CLOTH = (ink("#3c4350"), ink("#566072"), ink("#6d788b"))
HAIR = (ink("#262a33"), ink("#454d5c"), ink("#7a4630"))
TEAL = (ink("#1b5250"), ink("#2a7f79"), ink("#4fa59d"))
CLOUD = (ink("#4a5675"), ink("#6b7a9d"), ink("#9aa8c6"))
LAB = cv2.cvtColor((INKS[None] / 255).astype(np.float32), cv2.COLOR_RGB2LAB)[0]


def nearest(c: np.ndarray) -> np.ndarray:
    lab = cv2.cvtColor(c, cv2.COLOR_RGB2LAB)
    weights = np.array([0.8, 1.25, 1.15], np.float32)
    best = np.full(c.shape[:2], 1e9, np.float32)
    which = np.zeros(c.shape[:2], np.uint8)
    for i, q in enumerate(LAB):
        d = (((lab - q) * weights) ** 2).sum(-1)
        nearer = d < best
        best[nearer] = d[nearer]
        which[nearer] = i
    return which


def blur(a: np.ndarray, r: float) -> np.ndarray:
    return cv2.GaussianBlur(a.astype(np.float32), (0, 0), r)


def vote(mask: np.ndarray, r: float) -> np.ndarray:
    """Whatever is small joins what is around it."""
    return blur(mask, r) > 0.5


def big(mask: np.ndarray, least: int) -> np.ndarray:
    _, label, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    keep = stats[:, 4] >= least
    keep[0] = False
    return keep[label]


def wider(mask: np.ndarray, by: int) -> np.ndarray:
    return cv2.dilate(mask.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * by + 1, 2 * by + 1))) > 0


def printed(photo: np.ndarray, faces: np.ndarray, mouths: list, metre: float) -> tuple[np.ndarray, np.ndarray]:
    """In flat inks, and where there is something."""
    alpha = photo[..., 3].astype(np.float32) / 255
    on = alpha > 0.5
    c = np.clip(photo[..., :3].astype(np.float32) / 255, 0, 1)
    value = c.max(2)
    full = (value - c.min(2)) / np.maximum(value, 0.02)
    normal = faces[..., :3].astype(np.float32) / 255 * 2 - 1
    light = blur(normal @ np.array([-0.45, 0.55, 0.7], np.float32), 3)
    soft = cv2.bilateralFilter(c, 9, 0.12, 7)
    bright = soft.max(2)
    strong = bright - soft.min(2)
    hue = cv2.cvtColor(soft, cv2.COLOR_RGB2HSV)[..., 0]

    # Somebody is where a mouth is, and their hair is around their face.
    head = np.zeros_like(on)
    person = np.zeros_like(on)
    for x, y in mouths:
        a, b = int(metre * 0.36), int(metre * 0.5)
        head[max(0, y - b) : y + int(metre * 0.04), max(0, x - a) : x + a] = True
        head[y : y + int(metre * 0.13), max(0, x - a) : x - int(metre * 0.085)] = True
        head[y : y + int(metre * 0.13), x + int(metre * 0.085) : x + a] = True
        person[max(0, y - b) :, max(0, x - int(metre * 0.5)) : x + int(metre * 0.5)] = True
    close = np.zeros_like(on)
    for x, y in mouths:
        cv2.ellipse(mask := close.astype(np.uint8), (x, y - int(metre * 0.06)), (int(metre * 0.13), int(metre * 0.19)), 0, 0, 360, 1, -1)
        close = mask > 0
    brown = (hue > 13.5) & (hue < 36)
    skin = on & person & brown & (bright > 0.27) & (bright < 0.74) & (strong / np.maximum(bright, 0.02) > 0.6)
    skin = big(vote(skin, 2), 1500)
    closed = cv2.morphologyEx(skin.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
    face = (closed > 0) & close
    dark = on & person & (bright < 0.25) & ~skin
    teal = on & person & ~skin & (hue > 135) & (hue < 200) & (strong > 0.045) & (bright < 0.55)
    teal = big(vote(teal, 4), 900)
    for x, y in mouths:
        # Below the jacket nobody wears it.
        teal[y + int(metre * 0.82) :, max(0, x - int(metre * 0.5)) : x + int(metre * 0.5)] = False
    near = blur(teal, 34)
    green = soft[..., 1] > soft[..., 0] * 1.02
    teal |= (dark & (near > 0.2)) | (on & person & ~skin & (near > 0.3) & (bright < 0.5) & (strong < 0.1) & green)
    hair = dark & head & ~teal
    cloth = dark & ~hair & ~teal

    o = INKS[nearest(np.clip(cv2.bilateralFilter(soft, 11, 0.1, 9) ** 0.72 * 1.25, 0, 1))]
    o = cv2.medianBlur(o.astype(np.uint8), 9).astype(np.float32)
    o[cloth] = CLOTH[0]
    o[cloth & vote(light > 0.72, 3)] = CLOTH[1]
    o[cloth & vote(light > 0.93, 3)] = CLOTH[2]
    o[teal] = TEAL[1]
    o[teal & vote(light < 0.55, 4)] = TEAL[0]
    o[teal & vote(light > 0.92, 4)] = TEAL[2]
    o[hair] = HAIR[0]
    o[hair & big(vote((light - blur(light, 16) > 0.05) & (light > 0.62), 1.6), 25)] = HAIR[1]
    o[hair & big(vote(bright > 0.17, 1.6), 30)] = HAIR[2]
    o[skin] = SKIN
    lit = blur(np.where(skin, value, 0), 9) / np.maximum(blur(skin, 9), 0.05)
    parts, label = cv2.connectedComponents(skin.astype(np.uint8))
    for i in range(1, parts):
        part = label == i
        o[part & vote(part & (lit < np.median(lit[part]) * 0.84), 5)] = SKIN_DARK
    spot = face & on & ~skin & (bright > 0.3) & (full > 0.45) & (hue < 36) & ~hair
    o[spot] = SKIN
    line = (value < 0.19) & face & on & ~hair
    o[line | (face & on & big((value < 0.17) & face, 12))] = INK
    o[face & on & (full < 0.38) & (value > 0.42)] = WHITE
    around = blur(value, 6)
    lines = (value < 0.10) & (around > value + 0.035)
    folds = cloth & (blur(value, 5) > value * 1.22 + 0.006)
    o[on & ~face & ~hair & (lines | big(folds, 60))] = INK
    return o, on


def crumbs(o: np.ndarray, on: np.ndarray, at: tuple, wide: float, high: float, many: int, size: float, rng) -> None:
    """Crumbs of the cake, each with its line."""
    colours = [(240, 184, 60), (233, 211, 164), (242, 163, 160), (139, 74, 44)]
    for _ in range(many):
        turn, far = rng.random() * 6.283, rng.random() ** 0.6
        x, y = at[0] + wide * far * np.cos(turn), at[1] + high * far * np.sin(turn)
        s, corners = size * (0.55 + rng.random()), rng.integers(5, 8)
        points = [
            (
                x + s * (0.7 + 0.5 * rng.random()) * np.cos(a),
                y + s * 0.62 * (0.7 + 0.5 * rng.random()) * np.sin(a),
            )
            for a in np.linspace(0, 6.283, corners, endpoint=False)
        ]
        shape = np.array(points, np.int32)
        cv2.fillPoly(o, [shape], colours[rng.choice(4, p=[0.45, 0.3, 0.15, 0.1])])
        cv2.polylines(o, [shape], True, INK.tolist(), max(2, int(size * 0.3)))
        cv2.fillPoly(mask := on.astype(np.uint8), [shape], 1)
        on |= mask > 0


def topmost(on: np.ndarray) -> np.ndarray:
    """The piece that is higher than all the others."""
    _, label, stats, _ = cv2.connectedComponentsWithStats(on.astype(np.uint8), connectivity=8)
    return label == 1 + int(np.argmin(np.where(stats[1:, 4] > 2000, stats[1:, 1], on.shape[0])))


def rain(o: np.ndarray, on: np.ndarray, metre: float, cloud: np.ndarray, rng) -> None:
    """Strokes of ink from the cloud down."""
    ys, xs = np.nonzero(cloud)
    left, right, top = xs.min(), xs.max(), ys.max()
    marks = np.zeros(on.shape, np.uint8)
    step = metre * 0.14
    for row in range(12):
        for column in range(int((right - left) / step)):
            x = left + (column + 0.5 * (row % 2) + 0.25 * rng.random()) * step - row * metre * 0.02
            y = top + metre * (0.02 + row * 0.13 + 0.05 * rng.random())
            cv2.line(marks, (int(x), int(y)), (int(x - metre * 0.02), int(y + metre * 0.09)), 1, int(metre * 0.016), cv2.LINE_8)
    free = (marks > 0) & ~on
    o[free] = ink("#3f6fb0")
    on |= free


def picture(folder: Path, name: str) -> tuple[np.ndarray, np.ndarray, float]:
    marks = json.loads((folder / f"{name}.json").read_text())
    metre = marks["metre"]
    photo = np.asarray(Image.open(folder / f"{name}.png").convert("RGBA"))
    faces = np.asarray(Image.open(folder / f"{name}-faces.png").convert("RGBA"))
    # Only where something is, because most of it is empty.
    ys, xs = np.nonzero(photo[..., 3] > 127)
    at = (slice(max(0, ys.min() - 40), ys.max() + 40), slice(max(0, xs.min() - 40), xs.max() + 40))
    mouths = [(x - at[1].start, y - at[0].start) for x, y in marks["mouths"]]
    o, on = np.zeros((*photo.shape[:2], 3), np.float32), np.zeros(photo.shape[:2], bool)
    o[at], on[at] = printed(photo[at], faces[at], mouths, metre)
    rng = np.random.default_rng(4)
    if name.startswith("eat") and name.endswith("after"):
        x, y = marks["plate"]
        crumbs(o, on, (x + 0.01 * metre, y), 0.2 * metre, 0.035 * metre, 18, 0.021 * metre, rng)
        for x, y in marks["mouths"]:
            crumbs(o, on, (x + 0.045 * metre, y + 0.005 * metre), 0.02 * metre, 0.014 * metre, 5, 0.0075 * metre, rng)
    if name in ("rain-it-before", "rain-it-midst"):
        rough = topmost(on)
        # Round, and not with corners like a stone.
        cloud = vote(rough, 0.045 * metre)
        on &= ~rough
        on |= cloud
        # It is dark, and it has its light from above.
        light = blur((faces[..., :3].astype(np.float32) / 255 * 2 - 1) @ np.array([-0.45, 0.55, 0.7], np.float32), 9)
        o[cloud] = CLOUD[0]
        for least, tone in zip((0.45, 0.85), CLOUD[1:]):
            o[cloud & vote(light > least, 0.03 * metre)] = tone
        if name == "rain-it-midst":
            rain(o, on, metre, cloud, rng)
    return o, on, metre


def small(o: np.ndarray, on: np.ndarray, box: tuple, k: float) -> Image.Image:
    """Cut out with its line around it, and brought to its size."""
    x0, y0, x1, y1 = box
    edge = wider(on, max(1, round(LINE / k)))
    colour = np.where(on[..., None], o, INK)[y0:y1, x0:x1].astype(np.float32)
    size = (round((x1 - x0) * k), round((y1 - y0) * k))
    colour = cv2.resize(colour, size, interpolation=cv2.INTER_AREA)
    alpha = cv2.resize(edge[y0:y1, x0:x1].astype(np.float32) * 255, size, interpolation=cv2.INTER_AREA)
    return Image.fromarray(np.dstack([colour, alpha]).clip(0, 255).round().astype(np.uint8), "RGBA")


def main(folder: Path, only: list[str]) -> None:
    table = json.loads(TABLE.read_text()) if TABLE.exists() else {}
    for turn in only:
        rows = []
        for who in ("it",) if turn == "rain" else ("she", "he", "they"):
            three = [picture(folder, f"{turn}-{who}-{state}") for state in STATES]
            metre = three[0][2]
            k = METRE / metre
            ys, xs = np.nonzero(wider(three[0][1] | three[1][1] | three[2][1], round(LINE / k) + 3))
            box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
            rows.append((who, [small(o, on, box, k) for o, on, _ in three]))
        wide = max(3 * r[0].width for _, r in rows)
        sheet = Image.new("RGBA", (wide, sum(r[0].height for _, r in rows)))
        y = 0
        table[turn] = {}
        for who, row in rows:
            for i, p in enumerate(row):
                sheet.paste(p, (i * p.width, y))
            # In its frame each of the three is as large as it can be, so the code knows where there is something in it.
            table[turn][who] = [y, row[0].width, row[0].height, *(list(p.getchannel("A").getbbox()) for p in row)]
            y += row[0].height
        to = ASSETS / f"news-{turn}.avif"
        sheet.save(to, quality=62, speed=3, subsampling="4:4:4")
        print(turn, sheet.size, to.stat().st_size)
    TABLE.write_text(json.dumps(table, indent=2) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2].split(",") if len(sys.argv) > 2 else list(TURNS))
