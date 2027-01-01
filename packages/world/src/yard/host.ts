import type { Object3D, Vector3 } from "three";
import type { Player } from "../characters";
import type { View } from "./film";
import type { Tile } from "./ground";

/** Where the explorer is while somebody else leads them. */
export interface Led {
  x: number;
  z: number;
  /** Which way they look, and how fast they walk. */
  facing: number;
  speed: number;
}
/**
 * Something that happens between the explorer and whoever lives in a place. It leads the explorer and the camera, and it can
 * be left at every moment.
 */
export interface Visit {
  /** Goes on by this much. Null when it is over. */
  step(dt: number): Led | null;
  /** Where the camera is now, in a picture that is so wide for its height. */
  view(aspect: number): View;
  /** The explorer wants to go: it ends softly, and they are free at once. */
  leave(): void;
  /** What they hold at its end, from its foot to its top, and null when it was left. */
  readonly holds: readonly [foot: Vector3, top: Vector3] | null;
  dispose(): void;
}
/** Somebody who lives in a place, whom one can come to and give something. */
export interface Host {
  readonly group: Object3D;
  /** Where one stands beside them, in the world. */
  readonly at: Tile;
  /** The middle of them as they are seen, and how wide and high, in metres. */
  readonly seen: { at: readonly [x: number, y: number, z: number]; wide: number; high: number };
  /** Every frame: where the explorer is. */
  step(dt: number, who: { x: number; z: number }, calm: boolean): void;
  /** Gets something. `took` is said at the moment when it isn't in the hand any more. */
  give(what: string, who: Player, took: () => void): Visit;
  dispose(): void;
}
