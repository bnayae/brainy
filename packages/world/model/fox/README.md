# The fox of the mosaic

The drawing on the floor and the living fox are both made by code, out of rounded shapes and painted hair. Nothing here is somebody else's model.

Run in an empty work folder, with `PYTHONPATH` on this one. It needs numpy, scipy, scikit-image, Pillow and bpy (Blender as a package).

```
python tiles.py && python paint.py                # the floor: which stone belongs to which part, and its colours
python model.py 4600 && python coat.py 1024           # the body, and its coat
python put.py && python rig.py && python stone.py # locks of hair and eyes, joints, and the body out of stones
python pack.py                                    # packages/world/assets/mosaic
```

- `shape.py`: the 17 parts in whole units. The game has the same ones in `games/geometry-areas/src/logic/mosaic/fox.ts`.
- `body.py`, `flow.py`, `tufts.py`: the skin, which way the hair lies on it, and the locks that stand out of its edge.
- `order.webp` says of every stone to which part it belongs (red), when its turn comes (green), and how light it is (blue).
- How it moves is in `packages/world/src/mosaic/motion.ts` and `alive.ts`.
