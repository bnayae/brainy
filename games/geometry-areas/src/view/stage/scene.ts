import type { Sound } from "@brainy/world/street";
import type { Yard, YardState } from "@brainy/world/yard";
import { type Cell, type Ground, missing, parts, ring, type Scene, TEN, written } from "../../logic";

/** Everything the stage is told to show, from what the game knows. */
export function stateOf(g: Ground): YardState {
  const { floor, help, poured, split } = g;
  const [a, b] = (split && parts(floor, split)) || [];
  // The line goes along the side that both rectangles share.
  const line =
    a && b
      ? split === "down"
        ? { from: [Math.max(a.x, b.x), 0] as Cell, to: [Math.max(a.x, b.x), b.h] as Cell }
        : { from: [b.x, a.h] as Cell, to: [b.x + b.w, a.h] as Cell }
      : null;
  return {
    id: g.id,
    floor,
    tiles: help.tiles,
    counted: g.counted,
    shown: g.shown,
    lit: poured?.lit ?? [],
    spilled: poured?.spilled ?? [],
    lengths: help.lengths ? sidesOf(g) : [],
    line,
    amount: g.amount,
    aiming: g.aiming,
    pads: g.spots,
  };
}
/** The same floor has the same lengths, so the signs aren't made again with every step. */
const known = new WeakMap<Ground["floor"], ReturnType<typeof written>>();
function sidesOf({ floor }: Ground) {
  const have = known.get(floor) ?? written(floor);
  known.set(floor, have);
  return have;
}

/** The rock stage, as the place where the game happens. */
export function stageScene(yard: Yard, sound: Sound): Scene {
  let ground: Ground | null = null;
  return {
    show(g) {
      ground = g;
      yard.show(stateOf(g));
    },
    quiet(on) {
      sound.quiet(on);
      if (on) yard.hush();
    },
    approach: (spot) => yard.approach(spot),
    get at() {
      return yard.at;
    },
    beckon: () => yard.beckon(),
    async perform(move) {
      if (!ground) return;
      const { floor, split, counted } = ground;
      if (move === "split" && !floor.cut) {
        await yard.sweep([TEN, floor.h - 0.1], [TEN, 0.1]);
        return;
      }
      if (move === "line") {
        // Over the middle of the next row, or the first one again.
        const lines = counted.length / floor.w;
        const y = (lines >= floor.h ? 0 : lines) + 0.5;
        await yard.sweep([0.2, y], [floor.w - 0.2, y]);
        return;
      }
      const m = missing(floor);
      if (!m) return;
      if (split === "across") {
        const x = m.x ? m.x : m.w;
        await yard.sweep([x, m.y - 0.1], [x, 0.1]);
      } else {
        const from = m.x ? m.x : m.w;
        await yard.sweep([from, m.y], [m.x ? 0.1 : floor.w - 0.1, m.y]);
      }
    },
    async pour({ lit, spilled, around, miss }) {
      if (!ground) return;
      await yard.pour(lit, spilled, around ? ring(ground.floor, 1) : []);
      if (miss) await yard.wait(0.2);
    },
    celebrate: () => yard.celebrate(),
    steer: (x, y) => yard.setStick(x, y),
  };
}
