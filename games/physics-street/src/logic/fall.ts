import { type Load, rolls } from "./cart";
import { fasterOf, heightOf, lastsOf, marked, type Trip } from "./leap";
import type { Board, Floats, Made, Sinks } from "./made";
import type { Act, Id } from "./round";
import { type Layer, LOWER, MARKS, slips, stops } from "./slope";

/** What is seen of it. Whoever shows it says when it is over. */
export type Show =
  /** The apple of the story, on the head. */
  | { what: "story" }
  /** All that hangs there falls, and stays in the air at five moments. */
  | { what: "fall" }
  /** The line that one drew for the next moment, and the apple waits. `units`: how many lines between the two. */
  | { what: "mark"; units: number }
  /** The apple goes on to its next moment. */
  | { what: "next" }
  | { what: "throw"; speed: number }
  /** What hangs over the water falls into it. */
  | { what: "drop" }
  /** The board rises until the box slides. `two`: an empty one and a full one beside each other. */
  | { what: "raise"; on: Layer; to: number; two?: true }
  /** It slides, and the board is lowered while it does. */
  | { what: "lower"; on: Layer; from: number; to: number; stops: boolean }
  /** One jumps in another world: so high, in metres, and for so many seconds. */
  | { what: "leap"; high: number; lasts: number }
  /** The mouth of the balloon opens. */
  | { what: "puff"; load: Load };

/** How far it falls in every equal piece of time, next to the first one: 1, 3, 5, 7. */
export const falls = (moment: number) => 2 * moment - 1;
/** Without air it doesn't matter what it weighs, so neither of them is first. */
export const landsFirst = (_one: number, _other: number) => "together" as const;
/** What a throw to the side from a high mountain does, in kilometres a second. */
export const AROUND = 7.9;
export const AWAY = 11.2;
export const flies = (speed: number) => (speed < AROUND ? "lands" : speed < AWAY ? "circles" : "leaves");

/**
 * How many grams there are in every cubic centimetre. An apple is .83 to .86, ice .917, and the wax of a candle about .9.
 */
export const DENSE: Record<Floats | Sinks | "water", number> = {
  ...{ apple: 0.84, water: 1, ice: 0.917, candle: 0.9 },
  ...{ coin: 8.96, iron: 7.87, gold: 19.3, aluminium: 2.7 },
};
export const floats = (what: keyof typeof DENSE) => DENSE[what] < DENSE.water;

const PLAIN: Load = { stones: 0, big: true, wall: false };
const BOARD: Board = { on: "wood" };
/** Is this the answer? It depends on how the round came out. */
export function solves(id: Id, act: Act, { ride, board, wet, throws }: Made = {}): boolean {
  const { on, ask, to = LOWER } = board ?? BOARD;
  const both = [ride?.before ?? PLAIN, ride?.now ?? PLAIN] as const;
  /** Which of the two gets further. */
  const wins = rolls(both[0]).far > rolls(both[1]).far ? both[0] : both[1];
  switch (id) {
    case "story":
      return act === "under";
    case "first":
    case "twins":
      return act === landsFirst(1, id === "first" ? 20 : 2);
    case "next":
      return Number(act) === falls(4);
    case "float":
      return act !== "both" && act === (wet?.floats ?? "apple") && floats(act as Floats);
    case "same":
      return act === (floats(wet?.asks ?? "ice") ? "floats" : "sinks");
    // Nowhere is the wrong place to go. What one marks there is right or not (leap.ts).
    case "leap":
      return true;
    case "layer":
    case "grain": {
      const all =
        id === "layer" ? (["ice", "wood", "rubber"] as const) : (["smooth", "rough", "coarse"] as const);
      const held = slips(act as Layer);
      return all.every((it) => (ask === "least" ? slips(it) >= held : slips(it) <= held));
    }
    case "tilt":
      return Math.abs(MARKS[act as keyof typeof MARKS] - slips(on)) < 3;
    case "start":
      return act === (to > stops(on) ? "goes" : "stays");
    case "load":
      // What it weighs falls out of it (slope.ts).
      return act === "together";
    case "dare":
      // Without a board of its own it is the mark of rough wood.
      return act === (board ? on : "rough");
    case "puff":
      // The air goes out of the mouth, and it pushes back.
      return act === (ride?.mouth === "left" ? "right" : "left");
    case "wall":
      return act === (rolls(both[0]).far === rolls(both[1]).far ? "equal" : wins.wall ? "walled" : "open");
    case "stones":
      return act === (wins.stones < Math.max(both[0].stones, both[1].stones) ? "light" : "heavy");
    case "size":
      return act === (wins.big ? "big" : "small");
    case "around":
      return flies(throws?.[act as keyof typeof throws] ?? Number(act)) === "circles";
  }
}
export const leaps = ({ world }: Trip): Show => ({
  what: "leap",
  high: heightOf(world),
  lasts: lastsOf(world) / fasterOf(world),
});
export { marked };
export function shows(id: Id, act: Act, { ride, board, throws }: Made = {}): Show {
  const { on, to = LOWER } = board ?? BOARD;
  if (id === "story") return { what: "story" };
  if (id === "next") return solves(id, act) ? { what: "next" } : { what: "mark", units: Number(act) };
  if (id === "around") return { what: "throw", speed: throws?.[act as keyof typeof throws] ?? Number(act) };
  if (id === "float" || id === "same") return { what: "drop" };
  if (id === "layer" || id === "grain" || id === "dare")
    return { what: "raise", on: act as Layer, to: slips(act as Layer) };
  if (id === "tilt") return { what: "raise", on, to: slips(on) };
  if (id === "load") return { what: "raise", on, to: slips(on), two: true };
  if (id === "start") return { what: "lower", on, from: slips(on), to, stops: to < stops(on) };
  if (ride) return { what: "puff", load: ride.now };
  return { what: "fall" };
}
