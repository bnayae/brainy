import type { Act } from "@brainy/world/town";
import { Boards as Planks, type PlayOptions } from "@brainy/world/town/plays";
import { boards, type FractionsTask } from "../../logic";
import { BOARDS } from "../drawings";
import { shown as example, words } from "./boards-words";
import { circles } from "./circles";
import { holds, LINES } from "./reach";
import type { Pads, Station } from "./station";

const LAY: Act = {
  name: "להניח קרשים",
  drawing: "M3.500 14.500l9-9 8 3-9 9zM3.500 14.500v3l8 3v-3M11.500 20.500l9-9v-3M7.700 10.300l8 3",
};
const PADS = [-1.7, 0, 1.7];
const LINE = LINES.boards;

/** A ditch and boards: how many of them it takes. */
export const boardsStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<boards.Boards> => {
    const id = "boards";
    const game = new boards.Boards({
      tasks: tasks.filter((t) => t.at === "boards"),
      kept: boards.keptOf(kept(id)),
      keep,
    });
    const planks = new Planks(o.stage);
    const { craft } = planks;
    const at = PADS.map((x) => craft.spot(x, LINE));
    const drawOf = circles();
    let shown: unknown = null;
    let pads: Pads = { all: [], at };
    const show = () => {
      const s = game.state;
      if (shown === s) return;
      shown = s;
      const { way, board, offers } = s.task;
      planks.show(way.n / way.of, board, game.picked, boards.wayOf(s.task), !game.open);
      pads = { at, all: offers.map((n, i) => ({ draw: drawOf(`${n}`), off: s.did.tried.includes(i) })) };
    };
    show();
    return {
      id,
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
      reasons: { at, draw: (r) => ({ draw: drawOf(r as boards.Reason) }) },
      button: (here) => ({
        act: LAY,
        ready: game.can(here),
        press: () => {
          game.choose(here);
          return game.state.phase === "why" ? "right" : "throw";
        },
      }),
      example,
      words: () => words(game.state),
      step(dt, me, cam) {
        show();
        planks.step(dt, cam, !!me);
      },
      dispose: () => planks.dispose(),
    };
  };
