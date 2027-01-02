import { Towers as Blocks, type Heap, heap, hueOf, type PlayOptions } from "@brainy/world/town/plays";
import { type FractionsTask, type TowersTask, towers } from "../../logic";
import { TOWERS } from "../drawings";
import { BREAK } from "./acts";
import { circles } from "./circles";
import { holds, LINES } from "./reach";
import type { Pads, Station } from "./station";
import { shown as example, words } from "./towers-words";

const PADS = [-1.65, 0, 1.65];
const LINE = LINES.towers;

/** What stands there, and into what it is broken now. */
function towersNow(s: towers.State): [readonly Heap[], number | null] {
  const all = towers.rows(s.task);
  const way = towers.joined(s);
  const picked = s.task.offers[s.did.pick ?? -1] ?? null;
  const [a, b, c] = all;
  // Until the two are together each one has a place, and the third one waits at the side after that.
  if (!way || picked === way.of)
    return [
      c ? [heap(-1, a ?? c), heap(0, b ?? c), heap(1, c)] : [heap(-1, a ?? s.task.a), heap(1, b ?? s.task.b)],
      picked,
    ];
  const order = [...way.two].sort((i, k) => Math.abs(i - 1) - Math.abs(k - 1));
  const blocks = order.map((i) => {
    const f = all[i] ?? s.task.a;
    return { n: (f.n * way.of) / f.of, of: way.of, color: hueOf(f.of) };
  });
  return [[{ x: 0, blocks }, heap(way.last === 0 ? -1 : 1, all[way.last] ?? s.task.b)], picked];
}
/** Two first and then the third, beside what came out. */
function twoFirst(task: TowersTask): Heap | null {
  const way = towers.around(task);
  const last = way && towers.rows(task)[way.last];
  return way && last ? heap(1, way.sum, last) : null;
}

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
      const { does, offers } = s.task;
      blocks.show(...towersNow(s), does, s.phase === "done" ? twoFirst(s.task) : null);
      pads = { at, all: offers.map((of, i) => ({ draw: drawOf(`1/${of}`), off: s.did.tried.includes(i) })) };
    };
    const written = (r: towers.Reason) => {
      const sign = game.state.task.does === "add" ? "+" : "−";
      return `${r.n.join(sign)}/${r.kind === "loose" ? r.of.join(sign) : r.of}`;
    };
    show();
    return {
      id,
      title: "חלקים באותו גודל",
      drawing: TOWERS,
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 6.2, 0]),
      side: 0,
      big: 0.74,
      holds: holds.towers,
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
      example,
      words: () => words(game.state),
      step(dt, at, cam) {
        show();
        blocks.step(dt, cam, !!at);
      },
      dispose: () => blocks.dispose(),
    };
  };
