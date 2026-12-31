"""Puts the small pictures that the ways through are painted with onto one sheet, so that a place asks for one file.

    python3 packages/world/model/ways.py

It reads packages/world/model/ways/NAME.webp, and writes packages/world/assets/ways/sheet.webp and src/ways/sheet.json:
where each picture lies on the sheet, as x, y, width and height. Every picture there is at most 1024 wide.
"""
import json
import pathlib

from PIL import Image

HERE = pathlib.Path(__file__).parent
WIDE = 1024
all = {f.stem: Image.open(f).convert("RGBA") for f in sorted((HERE / "ways").glob("*.webp"))}
boxes, y, row = {}, 0, []


def lay(row, y):
    x = 0
    for name in row:
        w, h = all[name].size
        boxes[name] = [x, y, w, h]
        x += w
    return y + max(all[name].size[1] for name in row)


# The highest first, side by side as long as there is room.
for name in sorted(all, key=lambda n: (-all[n].size[1], n)):
    if row and sum(all[n].size[0] for n in row) + all[name].size[0] > WIDE:
        y, row = lay(row, y), []
    row.append(name)
y = lay(row, y)
sheet = Image.new("RGBA", (WIDE, y))
for name, (x, top, _, _) in boxes.items():
    sheet.paste(all[name], (x, top))
sheet.save(HERE.parent / "assets/ways/sheet.webp", quality=84, method=6, exact=True)
(HERE.parent / "src/ways/sheet.json").write_text(json.dumps(dict(sorted(boxes.items())), indent=2) + "\n")
print(sheet.size, boxes)
