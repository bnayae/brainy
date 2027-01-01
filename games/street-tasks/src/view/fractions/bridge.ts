import type { Act } from "@brainy/world/town";
import { alongBridge, type PlayOptions, Span } from "@brainy/world/town/plays";
import { bridge, type FractionsTask } from "../../logic";
import { words } from "./bridge-words";
import { circles } from "./circles";
import { plain } from "./say";
import type { Station } from "./station";

const HERE: Act = {
  name: "כאן",
  drawing:
    "M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11zM9.700 10a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0",
};
const PADS = [-2.3, 0, 2.3];

/** The bridge of the quarters, as a line of numbers that one walks on. */
export const bridgeStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<bridge.Bridge> => {
    const id = "bridge";
    const game = new bridge.Bridge({
      tasks: tasks.filter((t) => t.at === "bridge"),
      kept: bridge.keptOf(kept(id)),
      keep,
    });
    const span = new Span(o.stage);
    const at = PADS.map((x) => span.pad(x));
    const drawOf = circles();
    let shown: unknown = null;
    let me = 0;
    const show = () => {
      const s = game.state;
      if (shown === s) return;
      shown = s;
      const { task, miss } = s;
      span.marks(game.open ? task.marks : task.ask.of);
      const near = miss && bridge.near(task, miss.at);
      const clear = miss && near && Math.abs(near.n / near.of - miss.at) < 0.001;
      span.show(
        miss ? { at: miss.at, text: clear && near.n && near.n < near.of ? plain(near) : "?" } : null,
        game.open ? null : task.ask,
      );
    };
    return {
      id,
      title: "הגשר מ-0 עד 1",
      game,
      door: [-6.4, 5],
      name: [-6.4, 2.6, 5],
      side: 0,
      big: 0.8,
      holds: (x, z, on) =>
        on ? Math.abs(x) < 7.6 && Math.abs(z - 5) < 2.4 : Math.hypot(x + 6.4, z - 5) < 1.15,
      shot: (_at, upright) => span.shot(upright),
      doing: () => null,
      reasons: { at, draw: (r) => ({ draw: drawOf(r as bridge.Reason) }) },
      button: () => ({
        act: HERE,
        ready: game.open,
        press: () => {
          game.here(alongBridge(me));
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      words: () => words(game.state),
      step(dt, now, cam) {
        if (now) me = now[0];
        show();
        span.step(dt, cam, !!now);
      },
      tap: ([x, z]) => (game.open && Math.abs(x) < 5 && Math.abs(z - 5) < 3 ? [x, 5] : null),
      dispose: () => span.dispose(),
    };
  };
