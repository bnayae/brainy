"""The pictures of the ground of the body street.    python packages/world/model/body/pictures.py SHAPES

Runs after street.mjs. The plan is data, so nothing of it may be lost.
"""
import sys

import numpy as np
from PIL import Image

SHAPES, OUT = sys.argv[1], "packages/world/assets/town/body/"
plan = np.fromfile(f"{SHAPES}/plan.gray", np.uint8).reshape(2048, 1024)
Image.fromarray(plan).convert("RGB").save(f"{OUT}plan.webp", lossless=True, method=6, exact=True)
Image.open(f"{SHAPES}/plate.png").convert("RGB").save(f"{OUT}plate.avif", quality=58, speed=3, subsampling="4:4:4", range="full")
