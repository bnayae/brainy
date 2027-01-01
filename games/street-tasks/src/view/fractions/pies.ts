import type { Act } from "@brainy/world/town";
import { PLATES, type PlayOptions, Pies as Table } from "@brainy/world/town/plays";
import { type FractionsTask, pies } from "../../logic";
import { CHECK, tick } from "./acts";
import { circles } from "./circles";
import { words } from "./pies-words";
import type { Pads, Point, Station } from "./station";

const SLICE = "M12 19.500L4.500 7.500a14 14 0 0 1 15 0zM6.800 11a11 11 0 0 1 10.400 0";
const PUT: Act = { name: "להניח פרוסה", drawing: SLICE };
const BACK: Act = { name: "להחזיר פרוסה", drawing: `${SLICE}M4 20L20 4` };
const LINE = 2.45;

/** Before the stall: slices on plates, and each plate is one whole. */
export const piesStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<pies.Pies> => {
    const id = "pies";
    const game = new pies.Pies({
      tasks: tasks.filter((t) => t.at === "pies"),
      kept: pies.keptOf(kept(id)),
      keep,
    });
    const table = new Table(o.stage);
    const { craft } = table;
    const spots: readonly Point[] = PLATES.map((x) => craft.spot(x, LINE));
    const ready: readonly Point[] = [...spots, craft.spot(0, LINE + 1.75)];
    const drawOf = circles();
    let shown: unknown = null;
    let pads: Pads = { all: [], at: spots };
    /** On a plate that is full, or where there is too much, a slice goes back. */
    const back = (here: number) => {
      const { task, did, miss } = game.state;
      return (
        task.does === "order" && here < did.length && ((miss?.more ?? 0) > 0 || (did[here] ?? 0) === task.of)
      );
    };
    const show = () => {
      const s = game.state;
      if (shown === s) return;
      shown = s;
      const { task, did } = s;
      table.show(task.of, did, game.open ? pies.waiting(task, did) : 0, did.length);
      const order = task.does === "order";
      const plates = did.map(() => ({ draw: drawOf("+") }));
      pads = {
        at: order ? [...spots.slice(0, did.length), ready.at(-1) as Point] : spots,
        all: order && did.some((n) => n) ? [...plates, { draw: tick }] : plates,
      };
    };
    show();
    return {
      id,
      title: "פשטידות על צלחות",
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 3, -0.5]),
      side: 0,
      big: 0.72,
      holds(x, z, on) {
        const [a, b] = craft.in(x, z);
        return on ? Math.abs(a) < 4 && b > 0.8 && b < 6 : Math.hypot(a, b - LINE) < 1.1;
      },
      shot: (_at, upright) => table.shot(upright),
      doing: () => pads,
      reasons: { at: spots, draw: (r) => ({ draw: drawOf(r as pies.Reason) }) },
      button(here) {
        if (here >= game.state.did.length)
          return {
            act: CHECK,
            ready: game.ready,
            press: () => {
              game.send();
              return game.state.phase === "why" ? "right" : "place";
            },
          };
        if (back(here))
          return {
            act: BACK,
            ready: true,
            press: () => {
              game.take();
              return "place";
            },
          };
        return {
          act: PUT,
          ready: game.can(here),
          press: () => {
            game.put(here);
            return game.state.phase === "why" ? "right" : "throw";
          },
        };
      },
      words: () => words(game.state),
      step(dt, me, cam) {
        show();
        table.step(dt, cam, !!me);
      },
      dispose: () => table.dispose(),
    };
  };
