# The stands as they were painted

The owners chose one drawing of the fruit stand (`drawing.avif`). It was drawn over a picture of this very street, so one knows from where it looks (`cam.py`). It isn't built again: it is cut into layers, and each of them lies on a simple surface where that thing is. From where one plays one sees the drawing itself, and when the camera moves there is depth in it. Nothing here is somebody else's picture.

Run in this folder. It needs numpy, scipy and Pillow. What it makes on the way isn't kept in the repository.

```
sh make.sh ../../assets/town/times
```

| File | What |
| --- | --- |
| `drawing` | What the owners chose |
| `clean` | The same without what moves: no monkey, board, basket, circles or player |
| `nude` | The street as the game draws it without the stand. `ground.py` divides the drawing by it: that is the light of the stand on the stones |
| `van-green`, `van-red`, `van-blue` | The van alone, twice as large. The others have the same outline, so all of them share one shape |
| `board-parts`, `cloth-basket`, `fruit-parts` | What one works with |
| `pose-parts`, `monkey-parts` | The monkey as it hangs there, in parts, and its other faces and hands |

- In the game: `src/town/plays/stall.ts` (the van), `cutouts.ts` (what moves), `puppet.ts` (the monkey), `board.ts` (the board and its cloth).
- From the side and from behind one sees the van of `model/van`, which is made in full.
