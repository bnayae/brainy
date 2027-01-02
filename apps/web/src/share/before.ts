/**
 * The world as it was before the menu covered it, for whoever wants to show where they are. It is taken on the press that
 * opens the menu, stays in the memory of the device, and is thrown away with the next one. Only the world itself is in it:
 * no words, no buttons and nothing of whoever plays.
 */
let before: Promise<HTMLCanvasElement | undefined> | undefined;
export const worldBefore = () => before;

/** The longest side of the picture, in pixels. */
const LONG = 1400;
export function rememberWorld() {
  const all = [...document.querySelectorAll<HTMLCanvasElement>(".b-frame canvas")];
  const world = all.sort((a, b) => b.width * b.height - a.width * a.height)[0];
  // It is drawn anew for every picture and is gone right after, so it is copied in the very frame that drew it.
  before =
    world &&
    new Promise((done) =>
      requestAnimationFrame(() => {
        try {
          const k = Math.min(1, LONG / Math.max(world.width, world.height));
          const copy = document.createElement("canvas");
          copy.width = Math.round(world.width * k);
          copy.height = Math.round(world.height * k);
          copy.getContext("2d")?.drawImage(world, 0, 0, copy.width, copy.height);
          done(copy);
        } catch {
          done(undefined);
        }
      }),
    );
}
