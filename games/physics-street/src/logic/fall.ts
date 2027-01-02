import { type Load, rolls } from "./cart";
import type { Ride } from "./made";
import type { Act, Id } from "./round";
import { type Layer, LOWER, MARKS, slips, stops } from "./slope";

/** What is seen of it. Whoever shows it says when it is over. */
export type Show =
  /** The apple of the story, on the head. */
  | { what: "story" }
  /** All that hangs there falls, and stays in the air at five moments. */
  | { what: "fall" }
  /** The line that one drew for the next moment, and the apple waits. */
  | { what: "mark"; units: number }
  /** The apple goes on to its next moment. */
  | { what: "next" }
  | { what: "throw"; speed: number }
  /** What hangs over the water falls into it. */
  | { what: "drop" }
  /** The board rises until the box slides. `two`: an empty one and a full one beside each other. */
  | { what: "raise"; on: Layer; to: number; two?: true }
  /** It slides, and the board is lowered while it does. */
  | { what: "lower"; on: Layer; from: number; to: number }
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

/** How many grams there are in every cubic centimetre. An apple is .83 to .86, and ice .917. */
export const DENSE = { apple: 0.84, water: 1, ice: 0.917, copper: 8.96, iron: 7.87 } as const;
export const floats = (what: keyof typeof DENSE) => DENSE[what] < DENSE.water;

const PLAIN: Load = { stones: 0, big: true, wall: false };
/** Is this the answer? At the cart it depends on how the round came out. */
export function solves(id: Id, act: Act, ride?: Ride): boolean {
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
      return act === (floats("copper") ? "both" : "apple") && floats("apple");
    case "same":
      return act === (floats("ice") ? "floats" : "sinks");
    case "layer":
    case "grain": {
      const all =
        id === "layer" ? (["ice", "wood", "rubber"] as const) : (["smooth", "rough", "coarse"] as const);
      return all.every((on) => slips(on) <= slips(act as Layer));
    }
    case "tilt":
      return act === "mid" && Math.abs(MARKS.mid - slips("wood")) < 3;
    case "start":
      return act === (LOWER > stops("wood") ? "goes" : "stays");
    case "load":
      // What it weighs falls out of it (slope.ts).
      return act === "together";
    case "dare":
      return act === "rough";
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
      return flies(Number(act)) === "circles";
  }
}
export function shows(id: Id, act: Act, ride?: Ride): Show {
  if (id === "story") return { what: "story" };
  if (id === "next") return solves(id, act) ? { what: "next" } : { what: "mark", units: Number(act) };
  if (id === "around") return { what: "throw", speed: Number(act) };
  if (id === "float" || id === "same") return { what: "drop" };
  if (id === "layer" || id === "grain" || id === "dare")
    return { what: "raise", on: act as Layer, to: slips(act as Layer) };
  if (id === "tilt") return { what: "raise", on: "wood", to: slips("wood") };
  if (id === "load") return { what: "raise", on: "wood", to: slips("wood"), two: true };
  if (id === "start") return { what: "lower", on: "wood", from: slips("wood"), to: LOWER };
  if (ride) return { what: "puff", load: ride.now };
  return { what: "fall" };
}
