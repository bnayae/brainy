"""python3 plumage.py FROM.png : the plumage of the birds as the small file of the app (assets/birds/plumage.avif)."""
import os
import sys

from PIL import Image

to = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../assets/birds/plumage.avif")
Image.open(sys.argv[1]).convert("RGBA").save(to, quality=68, subsampling="4:4:4", speed=2)
print(os.path.getsize(to))
