import type { Ask } from "./index";

/** Who listens to the button for running, such as a place of the world. */
export interface Runner {
  run(on: boolean): void;
  does(ask: Ask): void;
}
const asks: Record<string, Ask> = { Space: "tap", KeyC: "down", KeyF: "aside" };
const held = (e: KeyboardEvent) => e.code === "ShiftLeft" || e.code === "ShiftRight";
/** A button that has the focus is pressed with the space bar, as everywhere. */
const taken = (e: KeyboardEvent) =>
  e.code === "Space" && e.target instanceof Element && !!e.target.closest("button, a, input");

/**
 * The same as the button for running, from the keyboard: Shift is held to run, the space bar jumps (and climbs, and lets
 * go), C rolls and F is a somersault. True: the key meant one of them, and nothing else has to look at it.
 */
export function runs(who: Runner, e: KeyboardEvent): boolean {
  if (held(e)) {
    who.run(e.type === "keydown");
    return true;
  }
  const ask = asks[e.code];
  if (e.type !== "keydown" || !ask || taken(e)) return false;
  e.preventDefault();
  if (!e.repeat) who.does(ask);
  return true;
}
