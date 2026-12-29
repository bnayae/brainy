"""Finishes the pictures that Blender drew: a soft glow around lights, a little more contrast and color. Writes pictures/."""
import glob, json, os, sys
import numpy as np
from PIL import Image, ImageFilter
OUT = sys.argv[1] if len(sys.argv) > 1 else "pictures"; os.makedirs(OUT, exist_ok=True); places = {}
for f in sorted(glob.glob("shots/*.png")):
    n = os.path.basename(f)[:-4]
    if n.endswith("-ink"):
        im = Image.open(f); m = f[:-8] + ".png"; im = im.resize(Image.open(m).size, Image.LANCZOS); im.save(f"{OUT}/thing-{n[2:].split('-')[0]}-ink.webp" if n.startswith("t_") else f"{OUT}/{n}.webp", quality=88); continue
    if n.startswith("t_"):
        Image.open(f).save(f"{OUT}/thing-{n[2:].split('-')[0]}.webp", quality=92); continue
    im = Image.open(f).convert("RGB"); a = np.asarray(im, np.float32) / 255; W, H = im.size
    hot = np.clip((a.max(-1, keepdims=True) - .80) / .2, 0, 1) * a * np.clip((a.max(-1, keepdims=True) - a.min(-1, keepdims=True)) * 3 + .25, 0, 1); glow = 0
    for r, k in ((H / 160, .30), (H / 50, .22), (H / 18, .14)): glow = glow + k * np.asarray(Image.fromarray((hot * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
    a = 1 - (1 - a) * (1 - np.clip(glow, 0, 1)); g = a.mean(-1, keepdims=True); a = g + (a - g) * 1.22; a = np.clip(a, 0, 1); a = a * .55 + (a * a * (3 - 2 * a)) * .45
    y, x = np.mgrid[0:H, 0:W]; v = 1 - .16 * np.clip(np.hypot((x / W - .5) * 1.25, (y / H - .5) * 1.25) - .35, 0, 1)[..., None] * 1.6; a = a * v
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1.2, 45, 2)).save(f"{OUT}/{n}.webp", quality=90)
    if os.path.exists(f[:-4] + ".json"): places[n] = json.load(open(f[:-4] + ".json"))
json.dump(places, open(f"{OUT}/places.json", "w"), indent=1); m = Image.open("tex/brainy.png"); m = m.crop(m.getbbox()); m.thumbnail((1400, 1400)); m.save(f"{OUT}/logo.webp", quality=92)
