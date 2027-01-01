import type * as T from "three";
import type { Kit } from "../../ways/kit";
import type { Stage } from "../live";

/** What a hint is told in every picture. */
export interface Now {
  /** Seconds since it came, and since the last picture. For whoever asked for less motion the time stands still. */
  t: number;
  dt: number;
  /** From 0, asleep, to 1, somebody is close. */
  near: number;
  /** Less motion: what moves is there at once, or it isn't. */
  calm: boolean;
  /** How many pixels high the picture is. */
  pixels: number;
  /** Where the player is. */
  who: { x: number; z: number };
}
/**
 * Something alive that grows out of what is in a street anyway, and under it stands where it leads. It is only a hint:
 * nobody is taken there without pressing it.
 */
export interface Hint {
  readonly group: T.Group;
  /** Its middle, how far its words hang under that, and how far it reaches to each side, in metres. */
  readonly at: T.Vector3;
  readonly low: number;
  readonly wide: number;
  /** From where one counts how near somebody is. Without it, from the middle. */
  readonly from?: readonly [x: number, z: number];
  /** From how near it begins to wake, and from where on it is fully awake, in metres. */
  readonly wakes: readonly [far: number, near: number];
  /** What stops one there: x, z, turn, half width, half depth, and how high it is. */
  readonly stops?: readonly [number, number, number, number, number, number];
  step(now: Now): void;
  /** What doesn't hang in its group. */
  dispose?(): void;
}
export interface HintOptions extends Stage {
  kit: Kit;
  /** A picture of the world, which comes after one can already walk. */
  picture(url: string): Promise<T.Texture>;
}
export type MakeHint = (o: HintOptions) => Hint | Promise<Hint>;
