import { quiet } from "./ahead";

/** What the install of the Android app doesn't hold: apps/web/later.json says which files are in each part. */
export type Part =
  | "body"
  | "countries"
  | "english"
  | "languages"
  | "mine"
  | "mouths"
  | "music"
  | "news"
  | "physics"
  | "places"
  | "potions"
  | "race"
  | "sea"
  | "sketch"
  | "states"
  | "talks"
  | "vans"
  | `shelf_${Apart}`;
/** The shelves of the street of words that come one by one, each once somebody is about to get to it. */
export const apart = ["home", "clothes", "school", "city", "nature", "tools", "adventure"] as const;
type Apart = (typeof apart)[number];

/** The side of the Android app. In a browser there is none: there every file is a request away. */
interface Shelf {
  here(o: { part: Part }): Promise<{ here: boolean }>;
  /** Settles when the part is whole on this device, or can't come now. */
  bring(o: { part: Part }): Promise<void>;
  addListener(event: "share", on: (e: { part: Part; share: number }) => void): unknown;
}
type WithShelf = { Capacitor?: { Plugins?: { Later?: Shelf } } };
const shelf = () => (window as WithShelf).Capacitor?.Plugins?.Later;

/** Whether everything is a request away, so that nobody has to ask. */
export const allHere = () => !shelf();

export async function isHere(part: Part): Promise<boolean> {
  const it = shelf();
  // An answer that didn't come is no reason to stop: a file that is missing says so by itself.
  return it ? (await it.here({ part }).catch(() => ({ here: true }))).here : true;
}

let listening = false;
const shares = new Map<Part, Set<(share: number) => void>>();
const coming = new Map<Part, Promise<void>>();

/** Brings a part to this device. `onShare` gets from 0 to 1. Fails without a net, and may be asked again. */
export async function bring(part: Part, onShare?: (share: number) => void): Promise<void> {
  const it = shelf();
  if (!it) return;
  if (!listening) {
    listening = true;
    it.addListener("share", (e) => {
      for (const on of shares.get(e.part) ?? []) on(e.share);
    });
  }
  const ons = shares.get(part) ?? new Set();
  shares.set(part, ons);
  if (onShare) ons.add(onShare);
  const way = coming.get(part) ?? it.bring({ part }).finally(() => coming.delete(part));
  coming.set(part, way);
  try {
    await way;
  } finally {
    if (onShare) ons.delete(onShare);
  }
}

/** Brings parts one after another, while nothing is being built. What doesn't come now comes the next time. */
export async function bringQuietly(parts: readonly Part[]): Promise<void> {
  if (allHere()) return;
  for (const part of parts) await bringOne(part);
}
/** Brings one part while nothing is being built. False: it couldn't come now, and may be asked for again. */
export async function bringOne(part: Part): Promise<boolean> {
  if (allHere()) return true;
  await quiet();
  return bring(part).then(
    () => true,
    () => false,
  );
}
