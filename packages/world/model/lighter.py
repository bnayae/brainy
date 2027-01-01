"""Makes the paintings of the world lighter: WebP to AVIF, each at the lowest quality that still looks the same.

    python3 packages/world/model/lighter.py           what it would save, and nothing is changed
    python3 packages/world/model/lighter.py --write   changes the files, and their names wherever the code says them

Needs Pillow with AVIF, numpy and scipy. A picture that is AVIF already is left alone, so it may run again after new ones
came. Why and how much: docs/speed.md.
"""
import hashlib, io, os, re, subprocess, sys
from multiprocessing import Pool

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, uniform_filter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
ASSETS = "packages/world/assets/"
# These open also where there is no 3D, in a browser that may not know the format. And the order of the stones is data.
STAYS = re.compile(r"/(faces|maps|views)/|mosaic/order\.webp$")
# Words, numbers and fine lines: what is lost is seen here first.
FINE = re.compile(
    r"/(back|bank|boards|bones|cells|dock|elements|face|floor|ladder|map|marks|names|neon|numbers|print|quarters|shadow|"
    r"signs|slices|stands|table|things|travel|walls|words)\.webp$|/sketch-|/glow-|gate-shadow|ways/(sheet|to/(chemistry|languages))"
)
# How alike it has to be: on average, in the worst hundredth, and how far the brightness of a small patch may move.
LIKE = {"fine": (0.985, 0.93, 4.5), "soft": (0.97, 0.88, 6.0)}
# Less than this isn't worth a second squeeze.
WORTH = 0.9


def light(a):
    k = a[..., 3] / 255 if a.shape[-1] == 4 else 1
    return (a[..., :3] @ [0.299, 0.587, 0.114]) * k


def alike(x, y):
    g = lambda v: gaussian_filter(v, 1.5)
    mx, my = g(x), g(y)
    vx, vy, both = g(x * x) - mx * mx, g(y * y) - my * my, g(x * y) - mx * my
    s = (2 * mx * my + 6.5) * (2 * both + 58.5) / ((mx * mx + my * my + 6.5) * (vx + vy + 58.5))
    return s.mean(), np.percentile(s, 1), np.percentile(uniform_filter(np.abs(x - y), 16)[8::16, 8::16], 99)


def squeeze(job):
    paths, fine = job
    was = os.path.getsize(paths[0])
    im = Image.open(paths[0])
    im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
    x = light(np.asarray(im).astype(np.float32))
    mean, worst, patch = LIKE["fine" if fine else "soft"]
    for quality in range(45, 75, 5):
        b = io.BytesIO()
        im.save(b, "AVIF", quality=quality, speed=4, max_threads=1, subsampling="4:2:0", range="full")
        if b.tell() > was * WORTH:
            break
        a, w, p = alike(x, light(np.asarray(Image.open(b).convert(im.mode)).astype(np.float32)))
        if a >= mean and w >= worst and p <= patch:
            return paths, was, quality, b.getvalue()
    return paths, was, None, None


# A place says about how many bytes it is, for the line of its loading screen. These say it in one number for a folder.
SITES = {"yard/stage.ts": "stage/", "mosaic/site.ts": "mosaic/", "fields/site.ts": "fields/", "street/looks/city.ts": "geometry/"}


def weigh(saved):
    """Takes what was saved off the weights that the places say."""
    for f, folder in SITES.items():
        f = "packages/world/src/" + f
        less = sum(n for p, n in saved.items() if p.startswith(ASSETS + folder) and "/sketch-" not in p)
        turn(f, r"((?:weight =|size:) )(\d+(?:_\d+)+)", lambda m, _: less)
    for f in ("town/places.ts", "forge/place.ts", "rain/place.ts"):
        f = "packages/world/src/" + f

        def less(m, before):
            says = re.findall(r"new URL\(\"([^\"]+)\"", before)
            return sum(saved.get(os.path.normpath(os.path.join(os.path.dirname(f), s)), 0) for s in says)

        turn(f, r"(size: )(\d+(?:_\d+)+)", less)


def turn(f, pattern, less):
    text, new, at = open(f).read(), "", 0
    for m in re.finditer(pattern, text):
        weight = round((int(m[2].replace("_", "")) - less(m, text[at : m.start()])) / 10_000) * 10_000
        new += text[at : m.start()] + m[1] + f"{weight:_}"
        at = m.end()
    open(f, "w").write(new + text[at:])


def rename(done):
    """The code says a picture by its path from where it is said, or from the folder of the pictures."""
    files = subprocess.run(["git", "ls-files", "packages", "games", "apps/web"], capture_output=True, text=True)
    for f in files.stdout.split():
        if not f.endswith((".ts", ".tsx", ".css", ".json")):
            continue
        text = open(f).read()

        def to(m):
            says = m[0]
            near = os.path.normpath(os.path.join(os.path.dirname(f), says))
            there = {near, os.path.normpath(says), os.path.normpath(ASSETS + says)}
            return says[:-5] + ".avif" if there & done else says

        new = re.sub(r"[\w./-]+\.webp", to, text)
        if new != text:
            open(f, "w").write(new)


def main():
    os.chdir(ROOT)
    listed = subprocess.run(["git", "ls-files", ASSETS], capture_output=True, text=True).stdout.split()
    same = {}
    for p in listed:
        if p.endswith(".webp") and not STAYS.search(p) and os.path.getsize(p) > 6000:
            # Every street has a copy of some, and the app carries them once. So all the copies go the same way.
            same.setdefault(hashlib.md5(open(p, "rb").read()).hexdigest(), []).append(p)
    jobs = sorted(([ps, any(FINE.search(p) for p in ps)] for ps in same.values()), key=lambda j: -os.path.getsize(j[0][0]))
    saved, was, now = {}, 0, 0
    with Pool() as pool:
        for paths, size, quality, data in pool.imap_unordered(squeeze, jobs):
            was += size
            now += len(data) if data else size
            print(f"{size // 1000:5} {len(data) // 1000 if data else '-':>5} KB  {quality or ''}  {paths[0][len(ASSETS):]}", flush=True)
            if data and "--write" in sys.argv:
                for p in paths:
                    open(p[:-5] + ".avif", "wb").write(data)
                    os.remove(p)
                    saved[p] = size - len(data)
    # The weights go by the old names, so they come first.
    weigh(saved)
    rename(set(saved))
    print(f"{len(jobs)} pictures: {was // 1000} KB, and now {now // 1000} KB")


if __name__ == "__main__":
    main()
