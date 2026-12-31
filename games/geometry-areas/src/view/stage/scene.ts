import type { Sound } from "@brainy/world/street";
import { wayPads, type Yard, type YardState } from "@brainy/world/yard";
import {
  type Cell,
  type Ground,
  missing,
  parts,
  ring,
  type Scene,
  type Spot,
  shapes,
  TEN,
  written,
} from "../../logic";

import { type PlanOf, padsOf, wayAt, waysOf } from "../ways";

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
    shape: outlineOf(g),
    tiles: help.tiles,
    counted: g.counted,
    shown: g.shown,
    lit: poured?.lit ?? [],
    spilled: poured?.spilled ?? [],
    lengths: help.lengths ? sidesOf(g) : [],
    line,
    amount: g.amount,
    aiming: g.aiming,
    trace: g.trace,
    ways: waysOf(g, g.shape ? planOf(g.shape) : undefined),
    pads: padsOf(g) ?? g.spots,
  };
}
/** What a way counts of this shape, and with it the twin when it speaks of both. */
const planOf =
  (shape: shapes.Shape): PlanOf =>
  ({ point, counts }) => {
    const { dots, moves } = shapes.laid(shape);
    const twin = point.joined ? shapes.moved(moves[0]) : undefined;
    const both = point.whole && twin;
    return {
      outline: dots,
      twin,
      cells: counts ?? (both ? [...shapes.touched(dots), ...shapes.touched(twin)] : (point.cells ?? [])),
      clip: counts ? undefined : both ? [dots, twin] : [dots],
    };
  };
/** A shape with sides that lean, with its twin or the part of it that moves. */
function outlineOf({ shape, joined, poured }: Ground): YardState["shape"] {
  if (!shape) return;
  const { dots, moves, height } = shapes.laid(shape);
  return {
    dots,
    moves,
    done: joined,
    full: poured?.full ?? 0,
    over: !!poured?.twin,
    height: shapes.upright(shape) ? undefined : height,
  };
}
/** The same floor has the same lengths, so the signs aren't made again with every step. */
const known = new WeakMap<object, ReturnType<typeof written>>();
const drawn = new WeakMap<object, Record<string, ReturnType<typeof written>>>();
function sidesOf({ floor, shape, joined, help }: Ground) {
  if (shape) {
    const mine = drawn.get(shape) ?? {};
    drawn.set(shape, mine);
    // A twin leaves the lengths as they are.
    const slid = shapes.laid(shape).moves[joined - 1]?.slide ? joined : 0;
    const name = `${help.all} ${slid}`;
    mine[name] ??= shapes.written(shape, help.all, slid);
    return mine[name];
  }
  const have = known.get(floor) ?? written(floor);
  known.set(floor, have);
  return have;
}

const spotAt = (pad: Yard["at"]) => (pad && !pad.startsWith("way") ? (pad as Spot) : null);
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
      return spotAt(yard.at);
    },
    get within() {
      return spotAt(yard.within);
    },
    toWay: (i) => wayPads[i] && yard.approach(wayPads[i]),
    get way() {
      return wayAt(yard.within);
    },
    beckon: () => yard.beckon(),
    async perform(move) {
      if (!ground) return;
      const { floor, split, counted, shape, joined } = ground;
      if (shape) {
        // Back again there is nothing to show. Else the ray goes along the side where it begins.
        const next = shapes.next(shape, joined);
        return next ? yard.sweep(next.edge.from, next.edge.to) : undefined;
      }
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
    async pour({ lit, spilled, around, miss, full, twin }) {
      if (!ground) return;
      const now = stateOf(ground);
      // How far the light will rise, and whether the twin gets it too.
      if (now.shape)
        yard.show({
          ...now,
          shape: { ...now.shape, will: full, over: !!twin, done: ground.joined || Number(!!twin) },
        });
      // The light goes to where the part of the shape is now.
      const part = ground.shape && shapes.laid(ground.shape).moves[ground.joined - 1];
      const on = part?.rest && full ? shapes.touched([...part.rest, ...shapes.moved(part)], full) : lit;
      await yard.pour(on, spilled, around ? ring(ground.floor, 1) : []);
      if (miss) await yard.wait(0.2);
    },
    celebrate: () => yard.celebrate(),
    steer: (x, y) => yard.setStick(x, y),
  };
}
