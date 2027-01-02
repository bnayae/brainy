import { blows, type Mine, WHOLE } from "./air";
import type { Act, Id } from "./round";
import { NOTES, notes, type Tunnel } from "./song";

/** What the place shows for a choice. */
export type Show =
  | { what: "feather" }
  | { what: "wind"; of: Mine }
  /** One pushes the door, and the wind has to go the long way. */
  | { what: "door" }
  /** So many crews come to work, and each takes its part of the wind. */
  | { what: "crews"; many: number; feeds: number }
  | { what: "ride" }
  | { what: "take" }
  /** The cage is carried to a tunnel, and she sings so many notes there. */
  | { what: "listen"; at: Tunnel; notes: number }
  | { what: "seeds" }
  | { what: "sing" }
  /** Away from the gas, and then the oxygen. */
  | { what: "away" }
  | { what: "breath" }
  /** Which of the three doors are closed, and whether the wind carries the gas out. */
  | { what: "wash"; shut: readonly Tunnel[]; clean: boolean };

/** How much of the wind one crew needs. */
export const CREW = 3;
/** The mine as it is when one comes to a round of the first floor. */
export const mineAt: Partial<Record<Id, Mine>> = {
  turns: { fire: "far" },
  door: { fire: "far" },
  crews: { fire: "far", shut: true },
  moved: { fire: "far", shut: true },
  down: { fire: "near", shut: true },
};
const LIT: Mine = { fire: "far" };
const BLAZE: Mine = { fire: "far", big: 2 };
const MOVED: Mine = { fire: "near", shut: true };
const closed: Partial<Record<Act, readonly Tunnel[]>> = { none: [], pair: [0, 1], third: [2] };
/** The gas goes when all of the wind comes through where it is. */
const cleans = (shut: readonly Tunnel[]) => !shut.includes(2) && shut.length === 2;

export function shows(id: Id, act: Act): Show {
  switch (id) {
    case "feather":
      return { what: "feather" };
    case "enters":
    case "turns":
      return { what: "wind", of: LIT };
    case "door":
      return act === "door" ? { what: "door" } : { what: "wind", of: BLAZE };
    case "crews":
      return { what: "crews", many: Number(act), feeds: WHOLE / CREW };
    case "moved":
      return { what: "wind", of: MOVED };
    case "down":
      return { what: "ride" };
    case "cage":
      return { what: "take" };
    case "listen": {
      const at = act === "one" ? 0 : 1;
      return { what: "listen", at, notes: notes(at) };
    }
    case "half":
      return { what: "listen", at: 2, notes: notes(2) };
    case "tired":
      return { what: act as "seeds" | "away" | "sing" };
    case "first":
      return { what: "breath" };
    case "wash": {
      const shut = closed[act] ?? [];
      return { what: "wash", shut, clean: cleans(shut) };
    }
  }
}
/** Whether it comes out as one thought. It is asked of the air and of the song, and isn't written anywhere. */
export function solves(id: Id, act: Act): boolean {
  switch (id) {
    case "enters":
      return blows(LIT).enters === act;
    case "turns": {
      const { short, crews } = blows(LIT);
      return act === (short > crews ? "short" : short < crews ? "crews" : "same");
    }
    case "door": {
      const now = blows(act === "door" ? { ...LIT, shut: true } : BLAZE);
      return now.crews >= WHOLE;
    }
    case "crews":
      return Number(act) * CREW === blows({ ...LIT, shut: true }).crews;
    case "moved": {
      const [was, now] = [blows({ ...LIT, shut: true }).enters, blows(MOVED).enters];
      return act === (!now ? "stops" : now === was ? "stays" : "turns");
    }
    case "half":
      return Number(act) === notes(2);
    case "tired":
      return act === "away";
    case "first":
      return act === "breath";
    case "wash":
      return cleans(closed[act] ?? []);
    default:
      return true;
  }
}
/** What a place looks like once everything up to a round was done: for whoever comes back to the middle of it. */
export function showOf(id: Id, done: boolean) {
  const mine = mineAt[id] ?? { fire: null };
  const after: Mine = !done
    ? mine
    : id === "enters"
      ? LIT
      : id === "door"
        ? { ...LIT, shut: true }
        : id === "moved"
          ? MOVED
          : mine;
  return { mine: after, wind: blows(after), full: NOTES };
}
