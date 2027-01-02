import type { Act } from "@brainy/world/town";
import { MixedPies, type Pies, type TableLook } from "@brainy/world/town/plays";
import { Clues, type FractionsTask, type flow, mixed } from "../../logic";
import { PIE } from "../drawings";
import { circles } from "./circles";
import { CLUES, shown as example, words } from "./mixed-words";
import { pointsOf } from "./points";
import { holds } from "./reach";
import type { Pads, Station } from "./station";

const PICK: Act = { name: "לבחור בתשובה הזאת", drawing: "M4.500 12.500l5 5L19.500 7" };
/** Something of the stall stands at the left, so the circles lie a little to the right. */
const PADS = [-1.42, 0.16, 1.74];
const LINE = 2.95;

/** The same long table: pies that are more than one, put together or taken away. */
export function mixedStation(
  tasks: readonly FractionsTask[],
  table: Pies,
  kept: flow.Kept,
  keep: (kept: flow.Kept) => void,
): Station<mixed.Mixed> {
  const game = new mixed.Mixed({ tasks: tasks.filter((t) => t.at === "mixed"), kept, keep });
  const { craft } = table;
  let pies: MixedPies | null = null;
  const at = PADS.map((x) => craft.spot(x, LINE));
  const drawOf = circles();
  let pads: Pads = { all: [], at };
  let made: unknown = null;
  const points = pointsOf(game, new Clues(mixed.cluesOf), CLUES, () => pads);

  const look = (): TableLook => {
    const { task, phase, did } = game.state;
    const { does, a, b } = task;
    const { of, a: p, b: q } = mixed.inSlices(task);
    const done = did.pick !== null;
    const carried = does === "add" && mixed.carries(task);
    const { n } = mixed.result(task);
    const { whole, rest } = mixed.wholeAndRest(n, of);
    const shines = carried && (phase === "why" || phase === "unsure");
    const slices = (p % of) + (q % of);
    const says = !done
      ? does === "add"
        ? [
            { text: mixed.mixed(a.n, a.of), x: -1.7 },
            { text: "+", x: 0 },
            { text: mixed.mixed(b.n, b.of), x: 1.65 },
          ]
        : [
            { text: mixed.mixed(a.n, a.of), x: -1.5 },
            { text: "−", x: -0.35 },
            { text: mixed.mixed(b.n, b.of), x: 0.8 },
          ]
      : shines
        ? [
            { text: "", x: 0 },
            { text: "", x: 0 },
            { text: `${slices}/${of} = ${mixed.mixed(slices, of)}`, x: 0.9 },
          ]
        : [
            // The whole ones under themselves, and the slices under themselves.
            { text: whole ? `${whole}` : "", x: -2.25 + (whole - 1) * 0.75 },
            { text: "", x: 0 },
            { text: rest ? `${rest}/${of}` : "", x: -2.25 + whole * 1.5 },
          ];
    return { does, a, b, common: of, done, says, shines };
  };
  return {
    id: "pies",
    title: "פשטידות על צלחות",
    drawing: PIE,
    game,
    door: craft.spot(0, LINE),
    name: craft.out([0, 3, -0.5]),
    side: 0,
    big: 0.76,
    holds: holds.pies,
    shot: (_at, upright) => {
      pies ??= new MixedPies(craft);
      return pies.shot(upright);
    },
    doing: () => pads,
    reasons: { at, draw: (r) => ({ draw: drawOf(r as mixed.Reason) }) },
    button: (here) => ({
      act: PICK,
      ready: game.can(here),
      press: () => {
        game.choose(here);
        return game.state.phase === "why" ? "right" : "place";
      },
    }),
    example,
    words: () => points.words() ?? words(game.state),
    more: points.more,
    step(dt, me, cam) {
      points.step(!!me);
      if (!pies) {
        pies = new MixedPies(craft);
        table.away(true);
      }
      const s = game.state;
      if (made !== s) {
        made = s;
        pads = {
          at,
          all: s.task.offers.map((text, i) => ({ draw: drawOf(text), off: s.did.tried.includes(i) })),
        };
        pies.show(look());
      }
      pies.step(dt, cam, !!me);
    },
    dispose() {},
  };
}
