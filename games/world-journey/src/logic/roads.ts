import type { Place } from "./places";

/** How many kilometres each one goes in a day. Ours, and round, so that a child can count the days without a pen. */
export const speeds = { ship: 500, train: 1000, car: 500 } as const;
export type Vehicle = keyof typeof speeds;
export const vehicles = ["ship", "train", "car"] as const satisfies readonly Vehicle[];

export interface Road {
  by: Vehicle;
  ends: readonly [Place, Place];
  km: number;
  /**
   * `published`: the length is from a table or a page about this very way. `measured`: none was found, and it is what we
   * measured on the open map. Where each one was found is written in specs/2027-01-01-0937-journey.md.
   */
  length: "published" | "measured";
}

const road = (by: Vehicle, from: Place, to: Place, km: number, length: Road["length"]): Road => ({
  by,
  ends: [from, to],
  km,
  length,
});
/** What can pass where, and how long it is. Everything about the days is counted from here, and is written nowhere else. */
export const roads: readonly Road[] = [
  road("ship", "haifa", "port-said", 391, "published"),
  road("ship", "haifa", "brindisi", 1899, "measured"),
  road("ship", "port-said", "brindisi", 1760, "measured"),
  road("ship", "port-said", "dar-es-salaam", 5813, "measured"),
  road("ship", "port-said", "yokohama", 15531, "published"),
  road("ship", "dar-es-salaam", "singapore", 7567, "published"),
  road("ship", "dar-es-salaam", "rio", 10400, "measured"),
  road("ship", "singapore", "yokohama", 5736, "published"),
  road("ship", "yokohama", "san-francisco", 8638, "published"),
  road("ship", "yokohama", "callao", 16290, "published"),
  // Both through the Panama canal.
  road("ship", "san-francisco", "halifax", 10379, "published"),
  road("ship", "san-francisco", "new-york", 9775, "published"),
  road("ship", "callao", "san-francisco", 7630, "published"),
  road("ship", "callao", "new-york", 6256, "measured"),
  road("ship", "callao", "rio", 9378, "measured"),
  road("ship", "brindisi", "rio", 10236, "measured"),
  road("ship", "rio", "new-york", 8783, "measured"),
  road("ship", "rio", "reykjavik", 10167, "measured"),
  road("ship", "new-york", "reykjavik", 4590, "measured"),
  road("ship", "halifax", "reykjavik", 3693, "published"),
  road("ship", "hirtshals", "seydisfjordur", 1621, "published"),
  // The open map cuts the bends of a line, so these were made longer by what it cuts from lines with a known length.
  road("train", "san-francisco", "halifax", 6772, "measured"),
  road("train", "san-francisco", "new-york", 5554, "measured"),
  road("train", "hirtshals", "brindisi", 2764, "measured"),
  road("car", "san-francisco", "halifax", 7665, "measured"),
  road("car", "hirtshals", "brindisi", 3148, "measured"),
  road("car", "seydisfjordur", "reykjavik", 662, "published"),
  road("car", "callao", "rio", 6000, "published"),
];

const STEP = 500;
/** The length as the player sees it. */
export const shownKm = (r: Pick<Road, "km">) => Math.max(STEP, Math.round(r.km / STEP) * STEP);
/** Whole days. Who arrives in the middle of a day goes on in the morning. */
export const daysOf = (r: Pick<Road, "km" | "by">) => Math.ceil(shownKm(r) / speeds[r.by]);

/** All that leaves a place, with where it gets to. Every way goes in both directions. */
export const leaving = (from: Place) =>
  roads.flatMap((r) =>
    r.ends[0] === from ? [{ ...r, to: r.ends[1] }] : r.ends[1] === from ? [{ ...r, to: r.ends[0] }] : [],
  );

const far = new Map<Place, Map<Place, number>>();
/** The fewest days from one place to another, whatever goes there. */
export function fewestBetween(from: Place, to: Place): number {
  let known = far.get(to);
  if (!known) {
    known = new Map([[to, 0]]);
    const next: Place[] = [to];
    // Every place that got nearer is looked at again, until nothing gets nearer.
    for (let at = next.shift(); at; at = next.shift())
      for (const r of leaving(at)) {
        const days = (known.get(at) as number) + daysOf(r);
        if (days < (known.get(r.to) ?? Number.POSITIVE_INFINITY)) {
          known.set(r.to, days);
          next.push(r.to);
        }
      }
    far.set(to, known);
  }
  return known.get(from) ?? Number.POSITIVE_INFINITY;
}
