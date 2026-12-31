import { type Area, efforts } from "./things";

// What is in the bag, and when something is found. Only numbers and names, so all of it can be checked. Nothing here is
// drawn by luck: whoever makes the same efforts finds the same things.

export interface Bag {
  /** How many of each thing. */
  held: Record<string, number>;
  /** In each area: how many things were found, the efforts since the last one, and what waits to be shown. */
  areas: Record<string, { finds: number; efforts: number; waits?: { thing: string; effort: string } }>;
  /** The Sunday of the week, and how many things came into the bag since. */
  week?: { from: string; added: number };
}
export const empty: Bag = { held: {}, areas: {} };

/** The first thing comes with the first effort, and after it so many efforts are needed, over and over. */
const GAPS = [3, 2, 4] as const;
export const needs = (finds: number) => (finds ? (GAPS[(finds - 1) % GAPS.length] as number) : 1);

/** An effort in an area. While something waits to be shown nothing more is found, so there is one at most in a round. */
export function after(bag: Bag, name: string, { order }: Area, effort: string): Bag {
  const old = bag.areas[name] ?? { finds: 0, efforts: 0 };
  if (!efforts[effort] || old.waits) return bag;
  const now = old.efforts + 1;
  const area =
    now < needs(old.finds)
      ? { ...old, efforts: now }
      : {
          finds: old.finds + 1,
          efforts: 0,
          waits: { thing: order[old.finds % order.length] as string, effort },
        };
  return { ...bag, areas: { ...bag.areas, [name]: area } };
}

/** The Sunday that this day belongs to, in the time of the device. */
export function sundayOf(day: Date): string {
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate() - day.getDay());
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => `${n}`.padStart(2, "0")).join("-");
}
/** What waited was shown, and goes into the bag. */
export function take(bag: Bag, name: string, today = new Date()): Bag {
  const area = bag.areas[name];
  if (!area?.waits) return bag;
  const { waits, ...rest } = area;
  const from = sundayOf(today);
  return {
    held: { ...bag.held, [waits.thing]: (bag.held[waits.thing] ?? 0) + 1 },
    areas: { ...bag.areas, [name]: rest },
    week: { from, added: (bag.week?.from === from ? bag.week.added : 0) + 1 },
  };
}
/** One thing becomes another. In the week it is still one thing, so the number is what one sees in the bag. */
export function swap(bag: Bag, from: string, to: string): Bag {
  const many = bag.held[from] ?? 0;
  if (many < 1) return bag;
  return { ...bag, held: { ...bag.held, [from]: many - 1, [to]: (bag.held[to] ?? 0) + 1 } };
}
export const addedIn = (bag: Bag, today = new Date()) =>
  bag.week?.from === sundayOf(today) ? bag.week.added : 0;

const count = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
const isMap = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
/** What was kept, as far as it still makes sense. What isn't known any more is left out, and the rest stays. */
export function readBag(kept: unknown, known: Record<string, unknown>, names: Record<string, unknown>): Bag {
  if (!isMap(kept)) return empty;
  const held = isMap(kept.held)
    ? Object.fromEntries(Object.entries(kept.held).filter(([id, n]) => id in known && count(n)))
    : {};
  const areas: Bag["areas"] = {};
  for (const [name, a] of Object.entries(isMap(kept.areas) ? kept.areas : {})) {
    if (!(name in names) || !isMap(a) || !count(a.finds) || !count(a.efforts)) continue;
    const { thing, effort } = isMap(a.waits) ? a.waits : {};
    const waits =
      typeof thing === "string" && thing in known && typeof effort === "string" && efforts[effort]
        ? { waits: { thing, effort } }
        : {};
    areas[name] = { finds: a.finds, efforts: a.efforts, ...waits };
  }
  const w = kept.week;
  const week =
    isMap(w) && typeof w.from === "string" && count(w.added) ? { from: w.from, added: w.added } : undefined;
  return { held: held as Record<string, number>, areas, ...(week && { week }) };
}
