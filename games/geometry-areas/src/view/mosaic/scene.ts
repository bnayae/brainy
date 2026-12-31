import { onFloor, SIZE } from "@brainy/world/mosaic";
import type { Sound } from "@brainy/world/street";
import { type Length, type Tile, wayPads, type Yard, type YardState } from "@brainy/world/yard";
import { type Cell, mosaic } from "../../logic";
import { type PlanOf, padsOf, wayAt, waysOf } from "../ways";

type Ground = mosaic.Ground;
const FLOOR = { w: (SIZE.x1 - SIZE.x0) * SIZE.unit, h: (SIZE.y1 - SIZE.y0) * SIZE.unit };
/** Where the light draws a shape that isn't a part of the fox: its middle, and its near side. */
const BESIDE = [12.5, 3] as const;

/** From the numbers of a figure to its place on the floor. A part of the fox is where it is, and one like it is in the middle. */
function placeOf(f: mosaic.Figure, ghost: boolean) {
  const dots = mosaic.cornersOf(f);
  const [xs, ys] = [dots.map((d) => d[0]), dots.map((d) => d[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [dx, dy] = ghost ? [Math.round(BESIDE[0] - (x0 + x1) / 2), BESIDE[1] - y0] : [0, 0];
  const move = ([x, y]: Tile): Tile => [x + dx, y + dy];
  const on = (dot: Tile) => onFloor(move(dot));
  const [a, b] = [on([x0, y0]), on([x1, y1])];
  return { move, on, dy, part: { x0: a[0], x1: b[0], y0: a[1], y1: b[1] } };
}
/** What doesn't change while the same figure is there. The same thing again means that nothing is written twice. */
const known = new WeakMap<mosaic.Figure, ReturnType<typeof still>>();
function still(g: Ground) {
  const { figure: f, ghost } = g;
  const { move, on, dy, part } = placeOf(f, ghost);
  const { moves } = f;
  return {
    on,
    part,
    lengths: g.lengths.map((l): Length => ({ ...l, from: on(l.from), to: on(l.to) })),
    shapes: f.forms.map((one) => mosaic.dotsOf(one).map(move)),
    moves: moves && { ...moves, turn: moves.turn && move(moves.turn), level: moves.level + dy },
    heights: g.heights.map(({ from, to, on: line }) => ({
      from: move(from),
      to: move(to),
      on: line && ([move(line[0]), move(line[1])] as const),
    })),
    near: { ...FLOOR, part },
    far: { ...FLOOR, part, far: true },
  };
}
const traces = new WeakMap<object, NonNullable<YardState["trace"]>["marks"]>();
function traceOf({ trace }: Ground, on: (dot: Tile) => Tile): YardState["trace"] {
  if (!trace) return null;
  const marks =
    traces.get(trace.marks) ??
    trace.marks.map((m) => ({
      ...m,
      lines: m.lines.map(({ from, to }) => ({ from: on(from), to: on(to) })),
    }));
  traces.set(trace.marks, marks);
  return { marks, again: trace.again };
}
/** What a way counts: the shape, and with it the twin when it speaks of both. */
const planOf =
  (f: mosaic.Figure): PlanOf =>
  ({ point }) => {
    const [form] = f.forms as [mosaic.Form];
    const own = mosaic.dotsOf(form);
    const twin = (point.joined && f.moves && mosaic.placed(own, f.moves, 1).twin) || undefined;
    const clip = point.whole && twin ? [own, twin] : [own];
    return { outline: own, twin, cells: point.cells ? around(clip.flat()) : [], clip };
  };
/** Every whole square that these corners reach. */
function around(dots: readonly Tile[]): Cell[] {
  const [xs, ys] = [dots.map((d) => d[0]), dots.map((d) => d[1])];
  const [x0, y0] = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys))];
  const [w, h] = [Math.ceil(Math.max(...xs)) - x0, Math.ceil(Math.max(...ys)) - y0];
  return Array.from({ length: w * h }, (_, i) => [x0 + (i % w), y0 + Math.floor(i / w)]);
}

/** At the end one chooses where to go on, in front of the middle of the fox and near enough to press it. */
const home = {
  ...FLOOR,
  part: placeOf(mosaic.figureOf({ use: "body", about: "body" } as mosaic.FoxItem), false).part,
};
/** Everything the mosaic is told to show, from what the game knows. */
export function stateOf(g: Ground, full = g.poured?.full ?? null): YardState {
  const have = known.get(g.figure) ?? still(g);
  known.set(g.figure, have);
  const { done, asked, also, ghost, joined, over, tall, all, whole, soon } = g;
  const { shapes, moves, heights } = have;
  return {
    id: g.id,
    floor: !all ? have.near : g.choices ? home : have.far,
    mosaic: { done, asked, also, shapes, moves, heights, ghost, joined, full, over, tall, all, whole, soon },
    tiles: "none",
    counted: [],
    shown: [],
    lit: [],
    spilled: [],
    lengths: all ? none : have.lengths,
    line: null,
    amount: g.amount,
    aiming: g.aiming,
    trace: traceOf(g, have.on),
    ways: waysOf(g, planOf(g.figure)),
    pads: padsOf(g) ?? g.spots.filter((s) => s === "aim"),
    next: g.next === "aim" ? "aim" : null,
  };
}
const none: Length[] = [];

/** The mosaic on the square, as the place where the game happens. */
export function mosaicScene(yard: Yard, sound: Sound): mosaic.Scene {
  let ground: Ground | null = null;
  /** The light falls in the middle of a tile, and here it knows its place exactly. */
  const fall = (dots: readonly Cell[]) => {
    const on = ground && known.get(ground.figure)?.on;
    return on ? dots.map((d) => on(d)).map(([x, y]): Tile => [x - 0.5, y - 0.5]) : [];
  };
  return {
    show(g) {
      ground = g;
      yard.show(stateOf(g));
    },
    quiet(on) {
      sound.quiet(on);
      if (on) yard.hush();
    },
    approach: (spot) => spot === "aim" && yard.approach("aim"),
    get at() {
      return yard.at === "aim" ? "aim" : null;
    },
    get within() {
      return yard.within === "aim" ? "aim" : null;
    },
    toWay: (i) => wayPads[i] && yard.approach(wayPads[i]),
    get way() {
      return wayAt(yard.within);
    },
    beckon: () => yard.beckon(),
    async perform() {
      // The twin turns, or the rows slide, by themselves once the game says so.
    },
    async pour({ lit, spilled, full, miss }) {
      if (!ground) return;
      yard.show(stateOf(ground, full));
      await yard.pour(fall(lit), fall(spilled), []);
      if (miss) await yard.wait(0.2);
    },
    celebrate: () => yard.celebrate(),
    steer: (x, y) => yard.setStick(x, y),
  };
}
