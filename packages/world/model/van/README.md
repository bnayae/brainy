# The van that sells fruit

A van that was drawn from the side (`van.webp`), and from the front, behind and above (`ends.webp`). The shape is made by code along those drawings, and they are laid around it. `street.webp` is the drawing that the owners chose: the wood and the inside of what opens come from there. Nothing here is somebody else's model.

Run in this folder. It needs numpy, scipy and Pillow. What it makes on the way isn't kept in the repository.

```
python3 shape.py                                  # one shape of three parts, and one picture
python3 pack.py ../../assets/town/times           # van.bin and van.avif
```

- How it opens, its bulbs and what lies in it are in `src/town/plays/van.ts`. The green of the picture takes the colour of each van there.
