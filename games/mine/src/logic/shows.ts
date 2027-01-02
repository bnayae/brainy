import { blows, type Mine, other } from "./air";
import type { Plan } from "./plan";
import type { Act, Id } from "./round";
import type { Tunnel } from "./song";

/** What the place shows for a choice. */
export type Show =
  | { what: "feather" }
  | { what: "wind"; of: Mine }
  /** One pushes the door, and the wind has to go the long way. */
  | { what: "door"; of: Mine }
  /** So many crews come to work, and each takes its part of the wind. */
  | { what: "crews"; many: number; feeds: number; each: number }
  | { what: "ride" }
  | { what: "take"; notes: number }
  /** The cage is carried to a tunnel, and she sings so many notes there. `gas`: it hides here. */
  | { what: "listen"; at: Tunnel; notes: number; gas: boolean }
  | { what: "seeds" }
  | { what: "sing" }
  /** Away from the gas, and then the oxygen. */
  | { what: "away"; notes: number }
  | { what: "breath" }
  /** Which of the three doors are closed, and whether the wind carries the gas out. */
  | { what: "wash"; shut: readonly Tunnel[]; clean: boolean; notes: number };

/** The mine as it is when one comes to a round of the first floor, and as it is after it. */
export function windOf({ fire }: Plan, id: Id, done: boolean): Mine {
  const lit: Mine = { fire };
  const shut: Mine = { fire, shut: true };
  const moved: Mine = { fire: other(fire), shut: true };
  switch (id) {
    case "enters":
      return done ? lit : { fire: null };
    case "turns":
      return lit;
    case "door":
      return done ? shut : lit;
    case "crews":
      return shut;
    case "moved":
      return done ? moved : shut;
    case "down":
      return moved;
    default:
      return { fire: null };
  }
}
/** Which doors are closed is written in a choice as the numbers of their tunnels. */
export const doorsOf = (shut: readonly Tunnel[]): Act => `shut ${shut.join("")}`.trim();
export const shutBy = (act: Act) => [...act.replace(/\D/g, "")].map(Number) as Tunnel[];
/** The gas goes when all of the wind comes through where it is. */
const cleans = ({ at }: Plan, shut: readonly Tunnel[]) => !shut.includes(at[2]) && shut.length === 2;
const notesAt = ({ at, songs }: Plan, t: Tunnel) => songs[at.indexOf(t) as 0 | 1 | 2];

export function shows(plan: Plan, id: Id, act: Act): Show {
  const { at, songs, whole, each } = plan;
  const listen = (t: Tunnel): Show => ({ what: "listen", at: t, notes: notesAt(plan, t), gas: t === at[2] });
  switch (id) {
    case "feather":
      return { what: "feather" };
    case "enters":
    case "turns":
    case "moved":
      return { what: "wind", of: windOf(plan, id, true) };
    case "door":
      return act === "door"
        ? { what: "door", of: windOf(plan, id, true) }
        : { what: "wind", of: { fire: plan.fire, big: 2 } };
    case "crews":
      return { what: "crews", many: Number(act), feeds: whole / each, each };
    case "down":
      return { what: "ride" };
    case "cage":
      return { what: "take", notes: songs[0] };
    case "listen":
      return listen(Number(act) as Tunnel);
    case "half":
      return listen(at[2]);
    case "tired":
      if (act === "away") return { what: "away", notes: songs[0] };
      // Whatever one offers her to eat or to drink, she turns away from it.
      return { what: act === "sing" ? "sing" : "seeds" };
    case "first":
      return { what: "breath" };
    case "wash": {
      const shut = shutBy(act);
      return { what: "wash", shut, clean: cleans(plan, shut), notes: songs[0] };
    }
  }
}
/** Whether it comes out as one thought. It is asked of the air and of the song, and isn't written anywhere. */
export function solves(plan: Plan, id: Id, act: Act): boolean {
  const wind = (done: boolean) => blows(windOf(plan, id, done), plan);
  switch (id) {
    case "enters":
      return wind(true).enters === (act === "fire" ? plan.fire : act === "other" ? other(plan.fire) : null);
    case "turns": {
      const { short, crews } = wind(true);
      return act === (short > crews ? "short" : short < crews ? "crews" : "same");
    }
    case "door":
      return blows(act === "door" ? windOf(plan, id, true) : { fire: plan.fire, big: 2 }, plan).short === 0;
    case "crews":
      return Number(act) * plan.each === wind(true).crews;
    case "moved": {
      const [was, now] = [wind(false).enters, wind(true).enters];
      return act === (!now ? "stops" : now === was ? "stays" : "turns");
    }
    case "half":
      return Number(act) === plan.songs[2];
    case "tired":
      return act === "away";
    case "first":
      return act === "breath";
    case "wash":
      return cleans(plan, shutBy(act));
    default:
      return true;
  }
}
