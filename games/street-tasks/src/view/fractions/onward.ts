import type { Station } from "./station";

/**
 * Two stations at one place, one after the other: whoever solves what is hardest in the first one goes on to the second one,
 * and is there from then on. `passed`: they were there before. `pass`: they come there now.
 */
export function onward(
  first: Station,
  second: Station,
  { top, passed, pass }: { top: number; passed: boolean; pass(): void },
): Station {
  let on = passed ? second : first;
  /** The hardest was solved, and the next one comes from the second. */
  let knows = false;
  const look = () => {
    if (on === second) return;
    const { task, phase, missed, shows } = first.game.state;
    if (phase === "done" && !shows && task.level >= top && !missed) knows = true;
    else if (knows && phase !== "done") {
      on = second;
      pass();
    }
  };
  return {
    id: first.id,
    title: first.title,
    door: first.door,
    name: first.name,
    drawing: first.drawing,
    side: first.side,
    holds: first.holds,
    get game() {
      look();
      return on.game;
    },
    get big() {
      return on.big;
    },
    get reasons() {
      return on.reasons;
    },
    get more() {
      return on.more;
    },
    get after() {
      return on.after;
    },
    shot: (...a) => on.shot(...a),
    doing: () => on.doing(),
    button: (here) => on.button(here),
    words: (here) => on.words(here),
    example: (task) => on.example(task),
    step(...a) {
      look();
      on.step(...a);
    },
    tap: (to) => on.tap?.(to) ?? null,
    dispose() {
      first.dispose();
      second.dispose();
    },
  };
}
