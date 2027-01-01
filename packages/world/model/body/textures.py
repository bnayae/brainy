"""The paintings of the hall of skeletons.    python packages/world/model/body/textures.py SHAPES TEXTURES

Runs after plate.py. The stones of the walls are cut out of the paving of the drawings, and the smooth stone out of the frames
of the forge. TEXTURES gets them as hall.py reads them, and the folder of the app gets what it loads.
"""
import sys

from PIL import Image

SHAPES, TEXTURES = sys.argv[1:3]
TOWN = "packages/world/assets/town/"
light = lambda picture, name, **more: picture.save(f"{TOWN}body/{name}.avif", speed=3, **{"quality": 60, **more})

blocks = Image.open("design/2026-12-30-painted/painted/setts.webp").convert("RGB").crop((30, 670, 2306, 1740))
slab = Image.open(f"{TOWN}forge/frames.avif").convert("RGB").crop((1659, 152, 1881, 340))
blocks.save(f"{TEXTURES}/blocks.png")
slab.save(f"{TEXTURES}/slab.png")
Image.open(f"{TOWN}forge/paving.avif").convert("RGB").save(f"{TEXTURES}/paving.png")
light(blocks.resize((1362, 640), Image.LANCZOS), "blocks")
light(slab, "slab", quality=75)
light(Image.open(f"{SHAPES}/plate.png").convert("RGB"), "plate", quality=58, subsampling="4:4:4", range="full")
