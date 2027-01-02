import type { Act } from "@brainy/world/town";
import { type Boards, barsInCircle, type Choice } from "@brainy/world/town/plays";
import { Clues, type FractionsTask, type flow, type RestTask, rest } from "../../logic";
import { BOARDS } from "../drawings";
import { circles } from "./circles";
import { pointsOf } from "./points";
import { holds, LINES } from "./reach";
import { CLUES, shown as example, words } from "./rest-words";
import type { Button, Pads, Station } from "./station";

export const LAY: Act = {
  name: "להניח קרשים",
  drawing: "M3.500 14.500l9-9 8 3-9 9zM3.500 14.500v3l8 3v-3M11.500 20.500l9-9v-3M7.700 10.300l8 3",
};
export const PADS = [-1.7, 0, 1.7];
const LINE = LINES.boards;

/** The same ditch and the same boards, and now a part of a board is over. */
export function restStation(
  tasks: readonly FractionsTask[],
  planks: Boards,
  kept: flow.Kept,
  {
    after,
    ...more
  }: Pick<flow.Options<RestTask>, "keep" | "first"> & { after(task: RestTask): Button | null },
): Station<rest.Rest> {
  const game = new rest.Rest({ tasks: tasks.filter((t) => t.at === "rest"), kept, ...more });
  const { craft } = planks;
  const at = PADS.map((x) => craft.spot(x, LINE));
  const drawOf = circles();
  /** So much of one board. */
  const bars = new Map<string, NonNullable<Choice["draw"]>>();
  const barOf = ({ n, of }: { n: number; of: number }) => {
    const key = `${n}/${of}`;
    const draw = bars.get(key) ?? barsInCircle([{ n, of, hue: "mine" }], 1);
    bars.set(key, draw);
    return draw;
  };
  let pads: Pads = { all: [], at };
  let made: unknown = null;
  const points = pointsOf(game, new Clues(rest.cluesOf), CLUES, () => pads);
  return {
    id: "boards",
    title: "כמה קרשים צריך?",
    drawing: BOARDS,
    game,
    door: craft.spot(0, LINE),
    name: craft.out([0, 2.8, 0]),
    side: -Math.PI / 2,
    big: 0.82,
    holds: holds.boards,
    shot: (_at, upright) => planks.shot(upright),
    doing: () => pads,
    reasons: {
      at,
      draw: (r) => ({ draw: typeof r === "string" ? drawOf(r) : barOf(r as { n: number; of: number }) }),
    },
    button: (here) => ({
      act: LAY,
      ready: game.can(here),
      press: () => {
        game.choose(here);
        return game.state.phase === "why" ? "right" : "throw";
      },
    }),
    example,
    after: () => after(game.state.task),
    words: () => points.words() ?? words(game.state),
    more: points.more,
    step(dt, me, cam) {
      points.step(!!me);
      const s = game.state;
      if (made !== s) {
        made = s;
        const { task, did } = s;
        const laid = did.pick === null ? null : rest.partIn(task.offers[did.pick] ?? "");
        const sum = `${rest.wayOf(task)} : ${task.board.n}/${task.board.of}`;
        planks.show(
          task.way.n / task.way.of,
          task.board,
          laid?.boards ?? null,
          `${sum} = ${game.open ? "?" : rest.answer(task)}`,
          !game.open,
          laid?.part ?? null,
        );
        pads = {
          at,
          all: task.offers.map((text, i) => ({ draw: drawOf(text), off: did.tried.includes(i) })),
        };
      }
      planks.step(dt, cam, !!me);
    },
    dispose() {},
  };
}
