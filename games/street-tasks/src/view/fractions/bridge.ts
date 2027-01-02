import type { Act } from "@brainy/world/town";
import { alongBridge, onBridge, type PlayOptions, Span } from "@brainy/world/town/plays";
import { along, bridge, type FractionsTask, nextPart } from "../../logic";
import { BRIDGE } from "../drawings";
import { shown as example, words } from "./bridge-words";
import { holds, SHORE } from "./reach";
import { plain } from "./say";
import type { Station } from "./station";

const HERE: Act = {
  name: "כאן",
  drawing:
    "M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11zM9.700 10a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0",
};

/** Nobody jumps further than this, in metres. */
const MOST = 3.7;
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
    let shown = "";
    let me = 0;
    const show = () => {
      const s = game.state;
      const { task, miss } = s;
      const key = `${task.id}-${s.solved}-${s.phase}-${miss?.at}-${game.jumps}`;
      if (shown === key) return;
      shown = key;
      span.marks(game.open ? task.marks : task.ask.of);
      const near = miss && bridge.near(task, miss.at);
      const clear = miss && near && Math.abs(near.n / near.of - miss.at) < 0.001;
      span.show(
        miss ? { at: miss.at, text: clear && near.n && near.n < near.of ? plain(near) : "?" } : null,
        game.open ? null : { n: game.jumps ?? 0, of: task.ask.of },
      );
    };
    return {
      id,
      title: "הגשר מ-0 עד 1",
      drawing: BRIDGE,
      game,
      door: SHORE,
      name: [SHORE[0], 2.6, SHORE[1]],
      side: 0,
      holds: holds.bridge,
      shot: ([x], upright) => span.shot(upright, x),
      doing: () => null,
      reasons: null,
      button: () => ({
        act: HERE,
        ready: game.open,
        press: () => {
          game.here(alongBridge(me));
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      example,
      words: () => words(game.state, game.jumps),
      step(dt, now, cam) {
        if (now) {
          me = now[0];
          game.walk(alongBridge(me));
        }
        show();
        span.step(dt, cam, !!now);
      },
      // From one mark to the next, and once it was found from one part to the next: that is how one counts them. Where the
      // bridge has no marks one has to feel the place, so a jump there is only a jump.
      leaps([x, z], turn) {
        const way = along(turn);
        const { task } = game.state;
        if (!way || Math.abs(z - 5) > 1.7) return null;
        const to = nextPart(alongBridge(x), game.open ? task.marks : task.ask.of, way);
        const there = to === null ? null : onBridge(to);
        return there !== null && Math.abs(there - x) < MOST ? [there, z] : null;
      },
      tap: ([x, z]) => (Math.abs(x) < 5 && Math.abs(z - 5) < 3 ? [x, 5] : null),
      dispose: () => span.dispose(),
    };
  };
