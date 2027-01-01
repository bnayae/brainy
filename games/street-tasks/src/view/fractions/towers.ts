import { Towers as Blocks, type PlayOptions } from "@brainy/world/town/plays";
import { type FractionsTask, towers } from "../../logic";
import { BREAK } from "./acts";
import { circles } from "./circles";
import type { Pads, Station } from "./station";
import { words } from "./towers-words";

const PADS = [-1.65, 0, 1.65];
const LINE = 3.1;

/** Under the crane: parts of different sizes, and a size into which both of them break. */
export const towersStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<towers.Towers> => {
    const id = "towers";
    const game = new towers.Towers({
      tasks: tasks.filter((t) => t.at === "towers"),
      kept: towers.keptOf(kept(id)),
      keep,
    });
    const blocks = new Blocks(o.stage);
    const { craft } = blocks;
    const at = PADS.map((x) => craft.spot(x, LINE));
    const drawOf = circles();
    let shown: unknown = null;
    let pads: Pads = { all: [], at };
    const show = () => {
      const s = game.state;
      if (shown === s) return;
      shown = s;
      const { a, b, does, offers } = s.task;
      blocks.show(a, b, game.picked, does);
      pads = { at, all: offers.map((of, i) => ({ draw: drawOf(`1/${of}`), off: s.did.tried.includes(i) })) };
    };
    const written = (r: towers.Reason) => {
      const sign = game.state.task.does === "add" ? "+" : "−";
      return `${r.n.join(sign)}/${r.kind === "loose" ? r.of.join(sign) : r.of}`;
    };
    show();
    return {
      id,
      title: "מחפשים חלק שמתאים לשניהם",
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 6.2, 0]),
      side: 0,
      big: 0.74,
      holds(x, z, on) {
        const [a, b] = craft.in(x, z);
        return on ? Math.abs(a) < 3.6 && b > 0.9 && b < 4.9 : Math.hypot(a, b - LINE) < 1;
      },
      shot: (_at, upright) => blocks.shot(upright),
      doing: () => pads,
      reasons: { at, draw: (r) => ({ draw: drawOf(written(r as towers.Reason)) }) },
      button: (here) => ({
        act: BREAK,
        ready: game.can(here),
        press: () => {
          game.choose(here);
          return game.state.phase === "why" ? "right" : "throw";
        },
      }),
      words: () => words(game.state),
      step(dt, at, cam) {
        show();
        blocks.step(dt, cam, !!at);
      },
      dispose: () => blocks.dispose(),
    };
  };
