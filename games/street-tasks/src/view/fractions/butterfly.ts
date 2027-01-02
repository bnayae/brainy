import type { Act } from "@brainy/world/town";
import { CORNERS, Meadow, type PlayOptions } from "@brainy/world/town/plays";
import { butterfly, type FractionsTask } from "../../logic";
import { BUTTERFLY } from "../drawings";
import { shown as example, words } from "./butterfly-words";
import { circles } from "./circles";
import { holds, LINES } from "./reach";
import type { Pads, Station } from "./station";

const TAKE: Act = {
  name: "לקחת סרט",
  drawing:
    "M12 12c-2.500-4-7.500-5-8-2.500S8 13 12 12zM12 12c2.500-4 7.500-5 8-2.500S16 13 12 12zM12 12l-3.500 8M12 12l3.500 8",
};
const TIE: Act = {
  name: "לקשור כאן",
  drawing:
    "M5 6.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M14 17.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M9.300 8.300l5.400 7.400",
};
const PADS = [-1.75, 0, 1.75];
const LINE = LINES.butterfly;

/** Under the trees that bloom: the butterfly, a short way after one knows the common denominator. */
export const butterflyStation =
  (tasks: readonly FractionsTask[]) =>
  (
    o: PlayOptions,
    kept: (id: string) => unknown,
    keep: (kept: unknown) => void,
  ): Station<butterfly.Butterfly> => {
    const id = "butterfly";
    const game = new butterfly.Butterfly({
      tasks: tasks.filter((t) => t.at === "butterfly"),
      kept: butterfly.keptOf(kept(id)),
      keep,
    });
    const meadow = new Meadow(o.stage);
    const { craft } = meadow;
    const at = PADS.map((x) => craft.spot(x, LINE));
    const corners = CORNERS.map(([x, z]) => craft.spot(x, z));
    const drawOf = circles();
    let shown: unknown = null;
    let pads: Pads = { all: [], at: corners };
    const show = () => {
      const s = game.state;
      if (shown === s) return;
      const { task, did, miss } = s;
      const before = (shown as butterfly.State | null)?.task;
      shown = s;
      meadow.show(
        task.does === "add" ? "+" : "−",
        butterfly.numbers(task),
        Object.fromEntries(did.tied.map((t) => [t, `${butterfly.product(task, t)}`])),
        miss,
        !game.open,
      );
      if (before !== task)
        pads = { at: corners, all: butterfly.numbers(task).map((n) => ({ draw: drawOf(`${n}`) })) };
    };
    show();
    return {
      id,
      title: "קושרים פרפר",
      drawing: BUTTERFLY,
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 3.2, 0]),
      side: 0,
      big: 0.82,
      holds: holds.butterfly,
      shot: (_at, upright) => meadow.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        draw(r) {
          const { top, of } = r as butterfly.Reason;
          return { draw: drawOf(`${top}/${of}`) };
        },
      },
      button: (here) => ({
        act: game.state.did.held === null ? TAKE : TIE,
        ready: game.open && here >= 0,
        press: () => {
          const many = game.state.did.tied.length;
          game.touch(here as butterfly.Corner);
          return game.state.did.tied.length > many ? "right" : "throw";
        },
      }),
      example,
      words: () => words(game.state, game.wants),
      step(dt, me, cam) {
        show();
        meadow.step(dt, cam, me ? [me[0], me[1]] : null, game.open ? game.state.did.held : null);
      },
      dispose: () => meadow.dispose(),
    };
  };
