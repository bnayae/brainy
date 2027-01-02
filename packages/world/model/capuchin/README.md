# The monkey at the fruit vans

A capuchin that was drawn once from the front, from the side and from behind (`body.webp`, `head.webp`), and with four faces (`faces.webp`). The shape is made by code out of the edges of those drawings (`*-m.png`), and the drawings are laid around it. Nothing here is somebody else's model.

Run in this folder. It needs numpy, scipy, scikit-image, Pillow, xatlas and fast-simplification. What it makes on the way isn't kept in the repository.

```
python3 shape.py                                  # the shape out of its edges
python3 build.py 640                              # locks of hair, 33 bones, and one picture of the whole coat
python3 pack.py ../../assets/town/times           # monkey.bin and monkey.avif
```

- How it is drawn is in `src/town/plays/capuchin.ts`, and how it moves in `monkey.ts` and `limbs.ts`.
