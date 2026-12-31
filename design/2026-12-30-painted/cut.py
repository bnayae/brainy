"""python cut.py IN OUT [green]   Takes the flat magenta away from a painted sheet and lets the edge colours run on, so no pink rim is left. For pink trees the flat colour behind them is green."""
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as N
a = np.asarray(Image.open(sys.argv[1]).convert("RGB"), np.float32) / 255; G = len(sys.argv) > 3; key = (lambda c: c[..., 1] - np.maximum(c[..., 0], c[..., 2])) if G else (lambda c: np.minimum(c[..., 0], c[..., 2]) - c[..., 1]); m = key(a); al = np.clip((.52 - m) / .22, 0, 1)
hard = al > .97; i = N.distance_transform_edt(~N.binary_erosion(hard, iterations=1), return_distances=False, return_indices=True); c = np.where((al > .97)[..., None], a, a[i[0], i[1]]); mm = key(c); bad = mm > .22; j = N.distance_transform_edt(bad, return_distances=False, return_indices=True); c = c[j[0], j[1]]
m = np.maximum(0, key(c) - .05); c = c - (np.dstack([0 * m, m, 0 * m]) if G else np.dstack([m, 0 * m, m]))      # what is left of the magenta in thin lines
Image.fromarray((np.dstack([c, al]) * 255).astype(np.uint8)).save(sys.argv[2])
lab, n = N.label(N.binary_dilation(al > .5, iterations=9)); H, W = al.shape; box = []
for s in N.find_objects(lab):
    if (s[0].stop - s[0].start) > H * .3: box.append([s[1].start / W, 1 - s[0].stop / H, s[1].stop / W, 1 - s[0].start / H, (s[1].stop - s[1].start) / (s[0].stop - s[0].start)])
print(json.dumps(sorted(box)))
