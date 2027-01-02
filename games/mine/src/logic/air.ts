/**
 * The wind of the mine. Two shafts go up to the day, and two ways lead from one to the other: a short one, and a long one
 * past those who dig. Air over a fire is light and goes up, and other air comes down where there is no fire.
 */
export interface Mine {
  /** Under which shaft the fire burns. */
  fire: "near" | "far" | null;
  /** How big it is: 1 as always. */
  big?: number;
  /** The door of the short way is closed. */
  shut?: boolean;
}
export interface Wind {
  /** Where fresh air comes down. Null: the air stands. */
  enters: "near" | "far" | null;
  /** How many parts of it go each way. */
  short: number;
  crews: number;
}
/** How many parts all of the wind is, over a fire as always. */
export const WHOLE = 12;
/** How easily air goes through each way. What is three times as easy takes three times as much. */
const EASY = { short: 3, crews: 1 };

export function blows({ fire, big = 1, shut }: Mine): Wind {
  if (!fire) return { enters: null, short: 0, crews: 0 };
  const all = WHOLE * big;
  const short = shut ? 0 : EASY.short;
  return {
    enters: fire === "far" ? "near" : "far",
    short: (all * short) / (short + EASY.crews),
    crews: (all * EASY.crews) / (short + EASY.crews),
  };
}
