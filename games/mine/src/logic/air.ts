/**
 * The wind of the mine. Two shafts go up to the day, and two ways lead from one to the other: a short one, and a long one
 * past those who dig. Air over a fire is light and goes up, and other air comes down where there is no fire.
 */
export type Shaft = "near" | "far";
export interface Mine {
  /** Under which shaft the fire burns. */
  fire: Shaft | null;
  /** How big it is: 1 as always. */
  big?: number;
  /** The door of the short way is closed. */
  shut?: boolean;
}
/** How much wind there is over a fire as always, in parts, and how much easier the short way is for it. */
export interface Draught {
  whole: number;
  easy: number;
}
export interface Wind {
  /** Where fresh air comes down. Null: the air stands. */
  enters: Shaft | null;
  /** How many parts of it go each way. */
  short: number;
  crews: number;
}
export const other = (shaft: Shaft): Shaft => (shaft === "far" ? "near" : "far");

/** What is three times as easy takes three times as much. */
export function blows({ fire, big = 1, shut }: Mine, { whole, easy }: Draught): Wind {
  if (!fire) return { enters: null, short: 0, crews: 0 };
  const all = whole * big;
  const crews = shut ? all : all / (easy + 1);
  return { enters: other(fire), short: all - crews, crews };
}
