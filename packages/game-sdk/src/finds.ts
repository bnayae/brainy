import type { ComponentType } from "react";

/** A thing that was found, as a game shows it at the end of a round. */
export interface Found {
  id: string;
  /** "מצאת זר תלתן". */
  say: string;
  /** What the player did, in one sentence. Never luck, and never how fast. */
  did: string;
  /** What is told only the first time that something is found. */
  first?: string;
  /** The address of its picture. */
  picture: string;
}
/**
 * The things that are found in the area of a game. A game only says that something took an effort (`onMoment`), and the app
 * decides when that brings something, by a fixed order and never by a draw. It keeps them on this device.
 */
export interface Finds {
  /** How many of each thing are in the bag. It is never told while one plays. */
  readonly held: Readonly<Record<string, number>>;
  /** Found, and waits to be shown at the end of a round. Then `take` puts it into the bag. */
  readonly found: Found | null;
  take(): void;
  /** One thing becomes another one, always the same one. False when there is none. */
  swap(thing: string): boolean;
  /** The bag. The game shows it over itself, so that the way back leads to the same point. */
  Page: ComponentType<BagPage>;
  /** What was found, as it is seen at the end of a round. */
  Thing: ComponentType<FoundThing>;
}
export interface FoundThing {
  found: Found;
  /** Whoever plays, as a place on the screen, in pixels. Null where nobody is seen. */
  by: { beside(): readonly [x: number, y: number] } | null;
  /** Where the words of the end are in the page. It isn't put on them. */
  words: string;
  /** Opens the bag. */
  onPress(): void;
}
export interface BagPage {
  /** The thing that is open in it. */
  open: string | null;
  onOpen(id: string | null): void;
  onClose(): void;
  /** The thing that comes into it now, and from where on the screen: its middle and how high it is, in pixels. */
  comes?: { id: string; from?: readonly [x: number, y: number, high: number] };
  /** What can be given to somebody in this place, and how. */
  give?: { to: string; what: readonly string[]; go(id: string): void };
}
