# The mountain of what was understood

Paints the pictures in `apps/web/src/path/pictures/`. They are rendered once in Blender (`bpy`), and the app lays them under the numbers of each child (`apps/web/src/path/mountain.ts`).

`WORK=<folder> python mount.py` renders the rock, `back.py` the sky and the far mountains, and `sprites.py` the lanterns, the trees, the bag, the grass and every character, standing and sitting. `pack.py` then makes the files of the app. `kit.py` is what they share, and `first.py` is the first drawing, which `sprites.py` takes its parts from.

`WORK/tex/` holds the painted rock and the clouds of our own bay (`assets/town/bay`), and the maps of our own characters as the app poses them. Nothing in it was made by somebody else.

The rock repeats: after 14 steps it begins anew, higher. The numbers in `mount.json` have to be the same as `ROCK` in `apps/web/src/path/line.ts`.
