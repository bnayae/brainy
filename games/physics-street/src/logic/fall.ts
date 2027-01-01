import type { Act, Id } from "./round";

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
  | { what: "drop" };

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

/** Is this the answer? */
export function solves(id: Id, act: Act): boolean {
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
    case "around":
      return flies(Number(act)) === "circles";
  }
}
export function shows(id: Id, act: Act): Show {
  if (id === "story") return { what: "story" };
  if (id === "next") return solves(id, act) ? { what: "next" } : { what: "mark", units: Number(act) };
  if (id === "around") return { what: "throw", speed: Number(act) };
  if (id === "float" || id === "same") return { what: "drop" };
  return { what: "fall" };
}
