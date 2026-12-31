import type { Town } from "./town";

/**
 * A place that one has just gone out of by a way through, whose picture already shows the next one. It stays on the
 * screen until that one is ready, and then it melts away over it, so there is no loading screen between two streets.
 */
let last: { canvas: HTMLCanvasElement; town: Town } | null = null;
/** How long it melts: the same as in the look of `data-melts`. */
const MELTS = 380;

/** The picture of a place that one leaves goes on, over whatever comes until the next place takes it (`take`). */
export function carry(canvas: HTMLCanvasElement, town: Town) {
  last = { canvas, town };
  document.body.append(canvas);
}
/** Whether the picture of the place before covers this one, or this very canvas is it. */
export const carried = (canvas?: HTMLCanvasElement) => !!last && (!canvas || last.canvas === canvas);
/** The next place is here, and isn't ready yet: the picture lies over it, and under its buttons. */
export function take(holder?: HTMLElement | null) {
  if (last) holder?.append(last.canvas);
}
/** The next place is ready, or it can't be shown at all. */
export function pass() {
  const old = last;
  last = null;
  if (!old) return;
  const { canvas, town } = old;
  const melt = () => {
    canvas.dataset.melts = "";
    setTimeout(() => {
      town.dispose();
      canvas.remove();
    }, MELTS);
  };
  // Not before the new one was drawn: until then there is nothing under it.
  requestAnimationFrame(() => requestAnimationFrame(melt));
}
