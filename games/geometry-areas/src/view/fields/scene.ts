import type { Sound } from "@brainy/world/street";
import type { Length, Pad, Yard, YardState } from "@brainy/world/yard";
import { fields } from "../../logic";

type Field = fields.Field;
type Ground = fields.Ground;
type Spot = fields.Spot;

const pads: Record<Spot, Pad> = { aim: "aim", fold: "line", join: "split" };

/** Everything the fields are told to show, from what the game knows. */
export function stateOf(g: Ground): YardState {
  const { field, help, poured } = g;
  return {
    id: g.id,
    floor: floorOf(field),
    tiles: help.beds,
    counted: [],
    shown: g.shown,
    lit: poured?.grown.flat() ?? [],
    spilled: poured?.mud.flat() ?? [],
    lengths: lengthsOf(field),
    line: null,
    amount: g.amount,
    aiming: g.aiming,
    folded: g.folded,
    joined: g.joined,
    pads: g.spots.map((s) => pads[s]),
  };
}
const floorOf = ({ w, h, peak, down, across }: Field) => ({ w, h, field: { peak, down, across } });
/** The same field has the same lengths, so the signs aren't made again with every step. */
const known = new WeakMap<Field, Length[]>();
/** One side along us, and one that goes away on the outer side, where the other field isn't. */
function lengthsOf(field: Field): Length[] {
  const have = known.get(field);
  if (have) return have;
  const { w, h, peak } = field;
  const all: Length[] = [
    { from: [0, 0], to: [w, 0], long: w, face: "near" },
    peak === undefined
      ? { from: [w, 0], to: [w, h], long: h, face: "right" }
      : // A little further out than the beds, or the first tree would hide it.
        { from: [-0.4, 0], to: [-0.4, h], long: h, face: "left" },
  ];
  known.set(field, all);
  return all;
}

/** The fields, as the place where the game happens. */
export function fieldScene(yard: Yard, sound: Sound): fields.Scene {
  let ground: Ground | null = null;
  return {
    show(g) {
      ground = g;
      yard.show(stateOf(g));
    },
    quiet: (on) => sound.quiet(on),
    approach: (spot) => yard.approach(pads[spot]),
    get at() {
      const at = yard.at;
      return (Object.keys(pads) as Spot[]).find((s) => pads[s] === at) ?? null;
    },
    beckon: () => yard.beckon(),
    async perform(move) {
      if (!ground) return;
      const { field, folded, joined } = ground;
      // Back again there is nothing to show.
      if (folded || joined) return;
      const { down } = fields.roads(field);
      if (move === "fold") for (const { from, to } of fields.trees(field)) await yard.sweep(from, to);
      else {
        const x = (field.down ?? 0) + 0.5;
        const y = (field.across ?? 0) + 0.5;
        if (down.length) await yard.sweep([x, 0], [x, field.h]);
        if (field.across !== undefined) await yard.sweep([0, y], [field.w, y]);
      }
    },
    async pour({ grown, mud, around, miss }) {
      if (!ground) return;
      const { w, h } = ground.field;
      await yard.pour(grown.flat(), mud.flat(), around ? fence(w, h) : []);
      if (miss) await yard.wait(0.2);
    },
    celebrate: () => yard.celebrate(),
    steer: (x, y) => yard.setStick(x, y),
  };
}
/** Around the field, one bed after another. */
function fence(w: number, h: number): [x: number, y: number][] {
  const line = (n: number, at: (i: number) => [number, number]) => Array.from({ length: n }, (_, i) => at(i));
  return [
    ...line(w, (i) => [i, -1]),
    ...line(h, (i) => [w, i]),
    ...line(w, (i) => [w - 1 - i, h]),
    ...line(h, (i) => [-1, h - 1 - i]),
  ];
}
