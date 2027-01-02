"""Packs the shapes of the world once more, with zopfli: the very same bytes inside, and a smaller file.

    python packages/world/model/tight.py            every .bin of packages/world/assets
    python packages/world/model/tight.py <files>    only these

Needs `zopfli` (Apache 2.0) from PyPI. The last step after a shape was built, and before its commit. A file that doesn't
get smaller stays as it is.
"""

import gzip
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from zopfli import gzip as zopfli

ASSETS = Path(__file__).parents[1] / "assets"


def tighten(path):
    was = path.read_bytes()
    inside = gzip.decompress(was)
    now = zopfli.compress(inside, numiterations=5)
    if len(now) >= len(was):
        return path, 0
    if gzip.decompress(now) != inside:
        raise SystemExit(f"{path} would not be the same")
    path.write_bytes(now)
    return path, len(was) - len(now)


if __name__ == "__main__":
    files = [Path(f) for f in sys.argv[1:]] or sorted(ASSETS.rglob("*.bin"))
    saved = 0
    with ProcessPoolExecutor(3) as pool:
        for path, less in pool.map(tighten, files):
            saved += less
            print(f"{path.name}: {less // 1000} KB less", flush=True)
    print(f"all together: {saved // 1000} KB less")
