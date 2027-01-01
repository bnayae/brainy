# Four directions for the street of the body

Drawings, not the app. Blender (bpy 5) draws them from what we already have: the bones, the heart, the brain and the vessels that
`packages/world/model/body/sources.mjs` takes from BodyParts3D (CC BY 4.0), the dog of dm_control (Apache 2.0), and the painted
sheets of `../2026-12-30-painted/painted`.

- `exp.py`: the shapes in their poses.
- `lib.py`: what the scenes share: wet painted stone, the plate of bronze, houses, the heart, the brain, neon, light in the air.
- `city.py`, `hall.py`, `inside.py`, `giant.py`: the four places. Each takes `p` (upright) or `w` (wide), a name, a scale and samples.
- `exp2.py`, `hall2.py`: the second round of the hall, in stone, bronze and bone. It takes `evening` or `night` at the end.
- `post.py`: lines of ink, strokes of paint, glow.

The folders inside the scripts are of the machine they were made on.
