/** The longest step that the world takes at once, in seconds. A longer one would go through a wall. */
const STEP = 0.05;
/** So many steps in one picture at most: the world keeps to the clock down to seven pictures in a second. */
const MOST = 3;

/** `step` gets whether it is the one that is drawn. */
type Steps = (gone: number, step: (dt: number, drawn: boolean) => void) => void;

/**
 * Moves the world on by the time that went by since the last picture, for one place.
 *
 * On a slow phone one picture stands for several short steps, so a walk takes the same time as on any other phone, and
 * still nobody goes through a wall. One picture that came late, in the middle of quick ones, doesn't count for more than
 * they do: there the world waits for a moment, and nothing jumps.
 *
 * A computer with no graphics chip, such as the one that runs the browser tests, draws one or two pictures in a second.
 * There the tests say with `brainySteps` how many steps a picture may have.
 */
export function pacer(): Steps {
  let before = 0;
  return (gone, step) => {
    const asked = (globalThis as { brainySteps?: number }).brainySteps;
    const time = asked ? gone : Math.min(gone, Math.max(STEP, before * 1.5));
    before = gone;
    const many = Math.max(1, Math.min(asked || MOST, Math.ceil(time / STEP)));
    const dt = Math.max(0, Math.min(STEP, time / many));
    for (let i = 1; i <= many; i++) step(dt, i === many);
  };
}
