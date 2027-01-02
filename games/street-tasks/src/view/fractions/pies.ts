import type { Act } from "@brainy/world/town";
import { type PlayOptions, plateAt, Pies as Table } from "@brainy/world/town/plays";
import { type FractionsTask, type flow, mixed, pies } from "../../logic";
import { PIE } from "../drawings";
import { CHECK, tick } from "./acts";
import { circles } from "./circles";
import { mixedStation } from "./mixed";
import { onward } from "./onward";
import { shown as example, words } from "./pies-words";
import { holds, LINES } from "./reach";
import type { Pads, Point, Station } from "./station";

const SLICE =
  "M4 7.500c3-2.700 13-2.700 16 0L12 20.500zM5.300 9.600c2.800-1.700 10.600-1.700 13.400 0M10.700 13.200a1 1 0 1 0 2 0a1 1 0 1 0-2 0";
const PUT: Act = { name: "להניח פרוסה", drawing: SLICE };
const BACK: Act = { name: "להחזיר פרוסה", drawing: `${SLICE}M4 20L20 4` };
const LINE = LINES.pies;

/** Before the stall: slices on plates, and each plate is one whole. Whoever knows it goes on to sums with more than one. */
export const piesStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station => {
    const id = "pies";
    const was = kept(id);
    let one = pies.keptOf(was);
    const further = (was as { further?: unknown } | null)?.further;
    let two: flow.Kept | null = further ? mixed.keptOf(further) : null;
    const save = () => keep({ ...one, ...(two && { further: two }) });
    const game = new pies.Pies({
      tasks: tasks.filter((t) => t.at === "pies"),
      kept: one,
      keep(now) {
        one = now;
        save();
      },
    });
    const table = new Table(o.stage);
    const { craft } = table;
    const ready = craft.spot(0, LINE + 1.75);
    const spotsOf = new Map(
      [1, 2, 3].map((n) => [n, Array.from({ length: n }, (_, i): Point => craft.spot(plateAt(i, n), LINE))]),
    );
    const drawOf = circles();
    let shown: unknown = null;
    let pads: Pads = { all: [], at: [] };
    let at: readonly Point[] = [];
    let spots: readonly Point[] = [];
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
      const own = spotsOf.get(did.length) ?? [];
      // The circles stay the same ones as long as they lie where they lay.
      if (at !== own) spots = order ? [...own, ready] : own;
      at = own;
      const plates = did.map(() => ({ draw: drawOf("+") }));
      pads = {
        at: spots,
        all: order && did.some((n) => n) ? [...plates, { draw: tick }] : plates,
      };
    };
    if (!two) show();
    const first: Station<pies.Pies> = {
      id,
      title: "פשטידות על צלחות",
      drawing: PIE,
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 3, -0.5]),
      side: 0,
      big: 0.72,
      holds: holds.pies,
      shot: (_at, upright) => table.shot(upright),
      doing: () => pads,
      reasons: {
        at: [-1.75, 0, 1.75].map((x) => craft.spot(x, LINE)),
        draw: (r) => ({ draw: drawOf(r as pies.Reason) }),
      },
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
      example,
      words: () => words(game.state),
      step(dt, me, cam) {
        show();
        table.step(dt, cam, !!me);
      },
      dispose: () => table.dispose(),
    };
    const second = mixedStation(tasks, table, two ?? mixed.keptOf(null), (now) => {
      two = now;
      save();
    });
    return onward(first, second, {
      top: pies.LEVELS - 1,
      passed: !!two,
      pass() {
        two ??= mixed.keptOf(null);
        save();
      },
    });
  };
