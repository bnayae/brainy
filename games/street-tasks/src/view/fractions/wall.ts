import type { Act } from "@brainy/world/town";
import { type PlayOptions, WallBench } from "@brainy/world/town/plays";
import { type FractionsTask, wall } from "../../logic";
import { circles } from "./circles";
import type { Pads, Station } from "./station";
import { words } from "./wall-words";

const BREAK: Act = {
  name: "לשבור",
  drawing:
    "M4 9.500l5.500-5.500 4 4L8 13.500zM10.800 10.800L19.500 19.500M16 4.500l1.500-1.500M18.500 8l2-.500M12.500 3l-.300-.800",
};
const GLUE: Act = {
  name: "להדביק",
  drawing: "M3.500 8h7v8h-7zM13.500 8h7v8h-7zM12 4v2.500M12 17.500V20M10.500 12h3",
};
const COUNT: Act = { name: "להניח כאן", drawing: "M12 3.500v11M7.500 10.500L12 15l4.500-4.500M4.500 20h15" };
const acts = { break: BREAK, glue: GLUE, count: COUNT };
const PADS = [-1.55, 0, 1.55];
const LINE = 5.9;

/** What was done to both numbers, written out. */
const written = ({ kind, from, by, less }: wall.Reason) => {
  const sign = kind === "add" ? (less ? "−" : "+") : less ? ":" : "×";
  // What is taken away leaves the same bottom number, and only the way to it is wrong.
  const amount = kind === "add" ? (less ? from.of - from.of / by : from.of * by - from.of) : by;
  return `${from.n}${kind === "one" ? "" : `${sign}${amount}`}/${from.of}${sign}${amount}`;
};

/** The wall: one breaks bricks into smaller ones or glues them, and they stay as long as they were. */
export const wallStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<wall.Wall> => {
    const id = "wall";
    const game = new wall.Wall({
      tasks: tasks.filter((t) => t.at === "wall"),
      kept: wall.keptOf(kept(id)),
      keep,
    });
    const bench = new WallBench(o.stage);
    const { craft } = bench;
    const at = PADS.map((x) => craft.spot(x, LINE));
    const drawOf = circles();
    let shown: unknown = null;
    let pads: Pads = { all: [], at };
    const show = () => {
      const s = game.state;
      if (shown === s) return;
      shown = s;
      const { task, did, phase } = s;
      const pick = game.picked;
      const came = pick === null ? null : wall.pieces(task, pick);
      bench.show({
        given: task.from,
        slots: task.to,
        made: came ? came.now : null,
        ...(came ? { left: came.left } : {}),
        wrong: phase === "off",
        right: !game.open,
      });
      bench.call(game.open && s.hints > 1 ? task.to / task.from.of : 0, task.to);
      pads = {
        at,
        all: task.offers.map((n, i) => ({ draw: drawOf(`${n}`), off: did.tried.includes(i) })),
      };
    };
    show();
    return {
      id,
      title: "שוברים לבנים לחלקים שווים",
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 3.1, LINE - 3]),
      side: Math.PI / 2,
      big: 0.7,
      holds(x, z, on) {
        const [a, b] = craft.in(x, z);
        return on ? Math.abs(a) < 4 && b > 0.6 && b < 8.6 : Math.hypot(a, b - LINE) < 1.15;
      },
      shot: (_at, upright) => bench.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        draw: (r) => ({ draw: drawOf(written(r as wall.Reason)) }),
      },
      button: (here) => ({
        act: acts[game.state.task.does],
        ready: game.can(here),
        press: () => {
          game.choose(here);
          return game.state.phase === "why" ? "right" : "throw";
        },
      }),
      words: () => words(game.state),
      step(dt) {
        show();
        craft.step(dt);
      },
      dispose: () => craft.dispose(),
    };
  };
