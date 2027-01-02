import type { Act, Task } from "@brainy/world/town";
import type { Clues } from "../../logic";
import type { AnyFlow, Pads, StateOf, Station, Words } from "./station";

/** What one pressed at the sides is read, and one goes on. */
const READ: Act = { name: "הבנתי, לשערים", drawing: "M4.500 12.500l5 5L19.500 7" };
/** One word, a drawing of a few lines, and what one reads when it is open. */
export interface Says<T> {
  name: string;
  drawing: string;
  says(task: T): Words;
}
/**
 * The points at the sides of a station, for whoever wants to find something out before they decide. They are there as long as
 * one looks for the answer. `pads`: the circles stay where they are, and one may go to them at once.
 */
export function pointsOf<G extends AnyFlow, Clue extends string>(
  game: G,
  clues: Clues<StateOf<G>["task"], Clue>,
  says: Readonly<Record<Clue, Says<StateOf<G>["task"]>>>,
  pads: () => Pads | null,
) {
  const finds = () => game.open && !game.state.shows;
  const open = () => finds() && !!clues.open;
  const more: NonNullable<Station<G>["more"]> = {
    get open() {
      return open();
    },
    pads,
    button: () => ({
      act: READ,
      ready: true,
      press() {
        clues.close();
        return "place";
      },
    }),
    press: (what) => clues.press(game.state.task, what),
    shows() {
      if (!finds()) return {};
      const { task, phase } = game.state;
      const points: NonNullable<Task["points"]> = clues
        .all(task, phase === "off")
        .map(({ id, open, seen, next }, i) => ({
          id,
          name: says[id].name,
          drawing: says[id].drawing,
          side: i % 2 ? ("right" as const) : ("left" as const),
          ...(open && { open: "last" as const }),
          seen,
          next,
        }));
      return { points };
    },
    asks: () => undefined,
    hint() {
      clues.close();
      game.hint();
    },
  };
  return {
    more,
    /** The one that is read now, and what it says. */
    get open(): Clue | null {
      return open() ? clues.open : null;
    },
    words: (): Words | null => (open() && clues.open ? says[clues.open].says(game.state.task) : null),
    /** In every picture. Whoever goes away or looks at an example comes back to the question itself. */
    step(there: boolean) {
      const { task, solved, shows } = game.state;
      if (!there || shows) clues.close();
      if (!shows) clues.begin(`${task.id} ${solved}`);
    },
  };
}
