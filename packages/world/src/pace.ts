/** The longest step that the world takes at once, in seconds. A longer one would go through a wall. */
const STEP = 0.05;

/**
 * Moves the world on by the time that went by since the last picture. `step` gets whether it is the one that is drawn.
 *
 * For players a picture is one step: on a slow phone everything goes a little slower, and nothing jumps. A computer with
 * no graphics chip, such as the one that runs the browser tests, draws one or two pictures in a second, and a walk there
 * would take twenty times as long. So the tests ask for more steps in a picture, with `brainySteps`, and the world goes
 * as fast as it does for a player.
 */
export function steps(gone: number, step: (dt: number, drawn: boolean) => void) {
  const most = (globalThis as { brainySteps?: number }).brainySteps ?? 1;
  const many = Math.max(1, Math.min(most, Math.ceil(gone / STEP)));
  const dt = Math.max(0, Math.min(STEP, gone / many));
  for (let i = 1; i <= many; i++) step(dt, i === many);
}
